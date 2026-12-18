from html import unescape
import json
import math
import re
from typing import Any
from urllib.parse import urlparse

from django.core.exceptions import ValidationError
from django.core.validators import URLValidator
from django.db.models import Count
from django.http import JsonResponse
from django.utils.html import escape
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.jobs.models import validate_indian_language

from .models import (
    MEDIA_TYPE_NONE,
    REACTION_CELEBRATE,
    REACTION_INSIGHTFUL,
    REACTION_LIKE,
    REACTION_SUPPORT,
    VALID_MEDIA_TYPES,
    VALID_REACTIONS,
    FeedPost,
    PostComment,
    PostReaction,
    PostRepost,
)

try:
    from apps.accounts.auth import SketuBearerAuthentication
except ImportError:  # pragma: no cover - optional until TASK-01 is merged
    SketuBearerAuthentication = None


def _auth_classes():
    if SketuBearerAuthentication is not None:
        return [SketuBearerAuthentication, SessionAuthentication]
    return [SessionAuthentication]


POST_CREATE_ALLOWED_FIELDS = frozenset(
    {
        "text",
        "media_type",
        "media_url",
        "media_caption",
        "language",
        "quoted_post_id",
    }
)
POST_UPDATE_ALLOWED_FIELDS = frozenset(
    {"text", "media_type", "media_url", "media_caption", "language"}
)
COMMENT_CREATE_ALLOWED_FIELDS = frozenset({"text", "parent_id"})
REACTION_ALLOWED_FIELDS = frozenset({"reaction_type"})
REPOST_ALLOWED_FIELDS = frozenset({"text", "language"})

HASHTAG_RE = re.compile(r"(?<!\w)#([A-Za-z][A-Za-z0-9_]{1,39})")
MENTION_RE = re.compile(r"(?<!\w)@([A-Za-z0-9_.-]{2,40})")
SAFE_URL_VALIDATOR = URLValidator(schemes=["http", "https"])

DEFAULT_PAGE_SIZE = 10
MAX_PAGE_SIZE = 50


def _parse_json_object(request) -> dict[str, Any]:
    raw_body = request.body
    if not raw_body:
        return {}
    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValidationError("Malformed JSON payload.") from exc
    if not isinstance(payload, dict):
        raise ValidationError("JSON payload must be an object.")
    return payload


def _validate_allowlisted_keys(payload: dict[str, Any], allowed: frozenset[str]) -> None:
    extra_keys = set(payload.keys()) - allowed
    if extra_keys:
        raise ValidationError(f"Unexpected or forbidden fields: {sorted(extra_keys)}")


def sanitize_plain_text(raw: str) -> str:
    """Escape HTML special characters once to neutralize stored XSS payloads."""
    return escape(unescape(raw.strip()))


def extract_hashtags(raw_text: str) -> list[str]:
    """Extract deduplicated trade hashtags (#CNC, #Welding) from raw text."""
    seen: set[str] = set()
    tags: list[str] = []
    for match in HASHTAG_RE.finditer(raw_text):
        tag = f"#{match.group(1)}"
        key = tag.lower()
        if key not in seen:
            seen.add(key)
            tags.append(tag)
    return tags


def extract_mentions(raw_text: str) -> list[str]:
    """Extract deduplicated @mentions from raw text."""
    seen: set[str] = set()
    mentions: list[str] = []
    for match in MENTION_RE.finditer(raw_text):
        mention = f"@{match.group(1)}"
        key = mention.lower()
        if key not in seen:
            seen.add(key)
            mentions.append(mention)
    return mentions


def validate_safe_media_url(raw_url: Any) -> str:
    """Allow only http/https media URLs and reject javascript:/data: XSS schemes."""
    if raw_url is None or raw_url == "":
        return ""
    if not isinstance(raw_url, str):
        raise ValidationError("media_url must be a string.")
    cleaned = raw_url.strip()
    if not cleaned:
        return ""
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in {"http", "https"}:
        raise ValidationError("media_url must use http or https.")
    SAFE_URL_VALIDATOR(cleaned)
    if len(cleaned) > 500:
        raise ValidationError("media_url exceeds 500 characters.")
    return cleaned


def _author_display_meta(user) -> tuple[str, str, bool]:
    account = getattr(user, "sketu_account", None)
    if account is not None:
        name = account.full_name or user.username
        parts = [
            account.role.title() if account.role else None,
            account.organization_name or None,
            account.city or None,
        ]
        title = " · ".join(p for p in parts if p)
        verified = account.kyc_status == "verified"
        return name[:120], title[:150], verified
    full_name = f"{user.first_name} {user.last_name}".strip() or user.username
    return full_name[:120], "Sketu Member", bool(getattr(user, "is_staff", False))


def _reaction_summary(post: FeedPost, user_id: int | None) -> tuple[dict[str, int], str | None]:
    counts = {
        REACTION_LIKE: 0,
        REACTION_CELEBRATE: 0,
        REACTION_SUPPORT: 0,
        REACTION_INSIGHTFUL: 0,
    }
    for row in post.reactions.values("reaction_type").annotate(total=Count("id")):
        r_type = row["reaction_type"]
        if r_type in counts:
            counts[r_type] = row["total"]

    user_reaction = None
    if user_id:
        own = post.reactions.filter(user_id=user_id).values_list("reaction_type", flat=True).first()
        user_reaction = own
    return counts, user_reaction


def _serialize_post(post: FeedPost, user_id: int | None, include_quote: bool = True) -> dict[str, Any]:
    reactions, user_reaction = _reaction_summary(post, user_id)
    user_reposted = bool(user_id and post.reposts.filter(user_id=user_id).exists())
    quoted_data = None
    if include_quote and post.quoted_post is not None:
        quoted_data = _serialize_post(post.quoted_post, user_id, include_quote=False)

    return {
        "id": post.id,
        "author_id": post.author_id,
        "author_name": post.author_name,
        "author_title": post.author_title,
        "has_verification_badge": post.has_verification_badge,
        "text": post.text,
        "media_type": post.media_type,
        "media_url": post.media_url,
        "media_caption": post.media_caption,
        "language": post.language,
        "hashtags": post.hashtags,
        "mentions": post.mentions,
        "reactions": reactions,
        "total_reactions": sum(reactions.values()),
        "user_reaction": user_reaction,
        "comments_count": post.comments.count(),
        "reposts_count": post.reposts.count() + post.quote_reposts.count(),
        "user_reposted": user_reposted,
        "quoted_post": quoted_data,
        "can_edit": bool(user_id and post.author_id == user_id),
        "created_at": post.created_at.isoformat(),
        "updated_at": post.updated_at.isoformat(),
    }


def _serialize_comment(comment: PostComment, user_id: int | None) -> dict[str, Any]:
    replies = [
        {
            "id": reply.id,
            "post_id": reply.post_id,
            "parent_id": reply.parent_id,
            "author_id": reply.author_id,
            "author_name": reply.author_name,
            "text": reply.text,
            "mentions": reply.mentions,
            "can_delete": bool(user_id and reply.author_id == user_id),
            "created_at": reply.created_at.isoformat(),
        }
        for reply in comment.replies.all().order_by("created_at", "id")
    ]
    return {
        "id": comment.id,
        "post_id": comment.post_id,
        "parent_id": comment.parent_id,
        "author_id": comment.author_id,
        "author_name": comment.author_name,
        "text": comment.text,
        "mentions": comment.mentions,
        "can_delete": bool(user_id and comment.author_id == user_id),
        "replies": replies,
        "created_at": comment.created_at.isoformat(),
    }


def _parse_pagination(request, default_size: int = DEFAULT_PAGE_SIZE) -> tuple[int, int]:
    raw_page = request.GET.get("page", "1")
    raw_size = request.GET.get("page_size", str(default_size))
    try:
        page = int(raw_page)
        page_size = int(raw_size)
    except (TypeError, ValueError) as exc:
        raise ValidationError("page and page_size must be integers.") from exc
    if page < 1:
        raise ValidationError("page must be >= 1.")
    if page_size < 1 or page_size > MAX_PAGE_SIZE:
        raise ValidationError(f"page_size must be between 1 and {MAX_PAGE_SIZE}.")
    return page, page_size


class FeedPostListCreateView(APIView):
    """List paginated community feed posts or create a new FeedPost."""

    authentication_classes = _auth_classes()

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated()]
        return [AllowAny()]

    def get(self, request):
        try:
            page, page_size = _parse_pagination(request, DEFAULT_PAGE_SIZE)
            qs = FeedPost.objects.select_related("author", "quoted_post").prefetch_related(
                "reactions", "comments", "reposts", "quote_reposts"
            )

            language = request.GET.get("language")
            if language:
                validate_indian_language(language)
                qs = qs.filter(language=language)

            q = (request.GET.get("q") or "").strip().lower()
            hashtag = (request.GET.get("hashtag") or "").strip()
            mention = (request.GET.get("mention") or "").strip()
            sort = request.GET.get("sort", "recent")

            posts_all = list(qs)
            if hashtag:
                norm_tag = hashtag if hashtag.startswith("#") else f"#{hashtag}"
                target_tag = norm_tag.lower()
                posts_all = [
                    p
                    for p in posts_all
                    if any(t.lower() == target_tag for t in (p.hashtags or []))
                ]
            if mention:
                norm_m = mention if mention.startswith("@") else f"@{mention}"
                target_m = norm_m.lower()
                posts_all = [
                    p
                    for p in posts_all
                    if any(m.lower() == target_m for m in (p.mentions or []))
                ]
            if q:
                posts_all = [
                    p
                    for p in posts_all
                    if q in p.text.lower()
                    or q in p.author_name.lower()
                    or any(q in t.lower() for t in (p.hashtags or []))
                ]

            if sort == "top":
                posts_all.sort(
                    key=lambda p: (
                        p.reactions.count() + p.comments.count() + p.reposts.count(),
                        p.created_at,
                    ),
                    reverse=True,
                )

            total_count = len(posts_all)
            total_pages = max(1, math.ceil(total_count / page_size))
            start = (page - 1) * page_size
            end = start + page_size
            page_items = posts_all[start:end]

            user_id = request.user.id if request.user.is_authenticated else None
            return JsonResponse(
                {
                    "posts": [_serialize_post(p, user_id) for p in page_items],
                    "page": page,
                    "page_size": page_size,
                    "total_count": total_count,
                    "total_pages": total_pages,
                    "has_next": page < total_pages,
                    "has_previous": page > 1,
                },
                status=200,
            )
        except ValidationError as exc:
            msg = "; ".join(exc.messages) if hasattr(exc, "messages") else str(exc)
            return JsonResponse({"error": msg}, status=400)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)

    def post(self, request):
        try:
            payload = _parse_json_object(request)
            _validate_allowlisted_keys(payload, POST_CREATE_ALLOWED_FIELDS)

            raw_text = payload.get("text", "")
            if not isinstance(raw_text, str):
                return JsonResponse({"error": "text must be a string."}, status=400)

            media_type = payload.get("media_type", MEDIA_TYPE_NONE)
            if not isinstance(media_type, str) or media_type not in VALID_MEDIA_TYPES:
                return JsonResponse(
                    {"error": "media_type must be none, image, or video."}, status=400
                )

            media_url = validate_safe_media_url(payload.get("media_url", ""))
            if media_type != MEDIA_TYPE_NONE and not media_url:
                return JsonResponse(
                    {"error": "media_url is required for image or video posts."},
                    status=400,
                )

            raw_caption = payload.get("media_caption", "")
            if not isinstance(raw_caption, str):
                return JsonResponse(
                    {"error": "media_caption must be a string."}, status=400
                )
            if len(raw_caption.strip()) > 200:
                return JsonResponse(
                    {"error": "media_caption exceeds 200 characters."}, status=400
                )

            language = payload.get("language", "hi")
            validate_indian_language(language)

            quoted_post = None
            if "quoted_post_id" in payload and payload["quoted_post_id"] is not None:
                qid = payload["quoted_post_id"]
                if isinstance(qid, bool) or not isinstance(qid, int):
                    return JsonResponse(
                        {"error": "quoted_post_id must be an integer."}, status=400
                    )
                quoted_post = FeedPost.objects.filter(id=qid).first()
                if quoted_post is None:
                    return JsonResponse(
                        {"error": "Quoted post not found."}, status=404
                    )

            if not raw_text.strip() and quoted_post is None and not media_url:
                return JsonResponse(
                    {"error": "Post must include text, media, or a quoted post."},
                    status=400,
                )
            if len(raw_text.strip()) > 2000:
                return JsonResponse(
                    {"error": "text exceeds 2000 characters."}, status=400
                )

            hashtags = extract_hashtags(raw_text)
            mentions = extract_mentions(raw_text)
            safe_text = sanitize_plain_text(raw_text) if raw_text.strip() else ""
            safe_caption = sanitize_plain_text(raw_caption) if raw_caption.strip() else ""
            author_name, author_title, verified = _author_display_meta(request.user)

            post = FeedPost.objects.create(
                author=request.user,
                author_name=author_name,
                author_title=author_title,
                has_verification_badge=verified,
                text=safe_text,
                media_type=media_type,
                media_url=media_url,
                media_caption=safe_caption,
                language=language,
                hashtags=hashtags,
                mentions=mentions,
                quoted_post=quoted_post,
            )
            return JsonResponse(
                {"post": _serialize_post(post, request.user.id)}, status=201
            )
        except ValidationError as exc:
            msg = "; ".join(exc.messages) if hasattr(exc, "messages") else str(exc)
            return JsonResponse({"error": msg}, status=400)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)


class FeedPostDetailView(APIView):
    """Retrieve, edit (author-only), or delete (author-only) a FeedPost."""

    authentication_classes = _auth_classes()

    def get_permissions(self):
        if self.request.method in {"PATCH", "DELETE"}:
            return [IsAuthenticated()]
        return [AllowAny()]

    def get(self, request, post_id: int):
        try:
            post = FeedPost.objects.select_related("author", "quoted_post").filter(
                id=post_id
            ).first()
            if post is None:
                return JsonResponse({"error": "Post not found."}, status=404)
            user_id = request.user.id if request.user.is_authenticated else None
            return JsonResponse({"post": _serialize_post(post, user_id)}, status=200)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)

    def patch(self, request, post_id: int):
        try:
            post = FeedPost.objects.filter(id=post_id).first()
            if post is None:
                return JsonResponse({"error": "Post not found."}, status=404)
            if post.author_id != request.user.id:
                return JsonResponse(
                    {"error": "Forbidden: only the author can edit this post."},
                    status=403,
                )

            payload = _parse_json_object(request)
            _validate_allowlisted_keys(payload, POST_UPDATE_ALLOWED_FIELDS)

            if "text" in payload:
                raw_text = payload["text"]
                if not isinstance(raw_text, str):
                    return JsonResponse({"error": "text must be a string."}, status=400)
                if len(raw_text.strip()) > 2000:
                    return JsonResponse(
                        {"error": "text exceeds 2000 characters."}, status=400
                    )
                post.hashtags = extract_hashtags(raw_text)
                post.mentions = extract_mentions(raw_text)
                post.text = sanitize_plain_text(raw_text) if raw_text.strip() else ""

            if "media_type" in payload:
                m_type = payload["media_type"]
                if not isinstance(m_type, str) or m_type not in VALID_MEDIA_TYPES:
                    return JsonResponse(
                        {"error": "media_type must be none, image, or video."},
                        status=400,
                    )
                post.media_type = m_type

            if "media_url" in payload:
                post.media_url = validate_safe_media_url(payload["media_url"])

            if post.media_type != MEDIA_TYPE_NONE and not post.media_url:
                return JsonResponse(
                    {"error": "media_url is required for image or video posts."},
                    status=400,
                )

            if "media_caption" in payload:
                raw_caption = payload["media_caption"]
                if not isinstance(raw_caption, str):
                    return JsonResponse(
                        {"error": "media_caption must be a string."}, status=400
                    )
                if len(raw_caption.strip()) > 200:
                    return JsonResponse(
                        {"error": "media_caption exceeds 200 characters."}, status=400
                    )
                post.media_caption = (
                    sanitize_plain_text(raw_caption) if raw_caption.strip() else ""
                )

            if "language" in payload:
                validate_indian_language(payload["language"])
                post.language = payload["language"]

            if not post.text and post.quoted_post_id is None and not post.media_url:
                return JsonResponse(
                    {"error": "Post cannot be empty."}, status=400
                )

            post.save()
            return JsonResponse(
                {"post": _serialize_post(post, request.user.id)}, status=200
            )
        except ValidationError as exc:
            msg = "; ".join(exc.messages) if hasattr(exc, "messages") else str(exc)
            return JsonResponse({"error": msg}, status=400)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)

    def delete(self, request, post_id: int):
        try:
            post = FeedPost.objects.filter(id=post_id).first()
            if post is None:
                return JsonResponse({"error": "Post not found."}, status=404)
            if post.author_id != request.user.id:
                return JsonResponse(
                    {"error": "Forbidden: only the author can delete this post."},
                    status=403,
                )
            post.delete()
            return JsonResponse({"status": "deleted", "post_id": post_id}, status=200)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)


class PostReactionView(APIView):
    """Toggle or switch reactions (like, celebrate, support, insightful)."""

    authentication_classes = _auth_classes()
    permission_classes = [IsAuthenticated]

    def post(self, request, post_id: int):
        try:
            post = FeedPost.objects.filter(id=post_id).first()
            if post is None:
                return JsonResponse({"error": "Post not found."}, status=404)

            payload = _parse_json_object(request)
            _validate_allowlisted_keys(payload, REACTION_ALLOWED_FIELDS)

            reaction_type = payload.get("reaction_type")
            if not isinstance(reaction_type, str) or reaction_type not in VALID_REACTIONS:
                return JsonResponse(
                    {
                        "error": (
                            "reaction_type must be one of: like, celebrate, support, "
                            "insightful."
                        )
                    },
                    status=400,
                )

            existing = PostReaction.objects.filter(post=post, user=request.user).first()
            if existing is not None:
                if existing.reaction_type == reaction_type:
                    existing.delete()
                else:
                    existing.reaction_type = reaction_type
                    existing.save(update_fields=["reaction_type"])
            else:
                PostReaction.objects.create(
                    post=post, user=request.user, reaction_type=reaction_type
                )

            reactions, user_reaction = _reaction_summary(post, request.user.id)
            return JsonResponse(
                {
                    "post_id": post.id,
                    "reactions": reactions,
                    "total_reactions": sum(reactions.values()),
                    "user_reaction": user_reaction,
                },
                status=200,
            )
        except ValidationError as exc:
            msg = "; ".join(exc.messages) if hasattr(exc, "messages") else str(exc)
            return JsonResponse({"error": msg}, status=400)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)


class PostCommentListCreateView(APIView):
    """List paginated nested comments or create a comment/reply on a FeedPost."""

    authentication_classes = _auth_classes()

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated()]
        return [AllowAny()]

    def get(self, request, post_id: int):
        try:
            post = FeedPost.objects.filter(id=post_id).first()
            if post is None:
                return JsonResponse({"error": "Post not found."}, status=404)

            page, page_size = _parse_pagination(request, default_size=20)
            top_comments = list(
                PostComment.objects.filter(post=post, parent__isnull=True)
                .prefetch_related("replies")
                .order_by("created_at", "id")
            )
            total_count = len(top_comments)
            total_pages = max(1, math.ceil(total_count / page_size))
            start = (page - 1) * page_size
            end = start + page_size

            user_id = request.user.id if request.user.is_authenticated else None
            return JsonResponse(
                {
                    "post_id": post.id,
                    "comments": [
                        _serialize_comment(c, user_id) for c in top_comments[start:end]
                    ],
                    "page": page,
                    "page_size": page_size,
                    "total_count": total_count,
                    "total_pages": total_pages,
                    "has_next": page < total_pages,
                },
                status=200,
            )
        except ValidationError as exc:
            msg = "; ".join(exc.messages) if hasattr(exc, "messages") else str(exc)
            return JsonResponse({"error": msg}, status=400)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)

    def post(self, request, post_id: int):
        try:
            post = FeedPost.objects.filter(id=post_id).first()
            if post is None:
                return JsonResponse({"error": "Post not found."}, status=404)

            payload = _parse_json_object(request)
            _validate_allowlisted_keys(payload, COMMENT_CREATE_ALLOWED_FIELDS)

            raw_text = payload.get("text")
            if not isinstance(raw_text, str) or not raw_text.strip():
                return JsonResponse(
                    {"error": "text must be a non-empty string."}, status=400
                )
            if len(raw_text.strip()) > 1000:
                return JsonResponse(
                    {"error": "text exceeds 1000 characters."}, status=400
                )

            parent_comment = None
            if "parent_id" in payload and payload["parent_id"] is not None:
                parent_id = payload["parent_id"]
                if isinstance(parent_id, bool) or not isinstance(parent_id, int):
                    return JsonResponse(
                        {"error": "parent_id must be an integer."}, status=400
                    )
                parent_comment = PostComment.objects.filter(
                    id=parent_id, post=post
                ).first()
                if parent_comment is None:
                    return JsonResponse(
                        {"error": "Parent comment not found on this post."},
                        status=400,
                    )

            mentions = extract_mentions(raw_text)
            safe_text = sanitize_plain_text(raw_text)
            author_name, _, _ = _author_display_meta(request.user)

            comment = PostComment.objects.create(
                post=post,
                author=request.user,
                author_name=author_name,
                parent=parent_comment,
                text=safe_text,
                mentions=mentions,
            )
            return JsonResponse(
                {"comment": _serialize_comment(comment, request.user.id)}, status=201
            )
        except ValidationError as exc:
            msg = "; ".join(exc.messages) if hasattr(exc, "messages") else str(exc)
            return JsonResponse({"error": msg}, status=400)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)


class PostCommentDeleteView(APIView):
    """Allow only the comment author to delete their comment."""

    authentication_classes = _auth_classes()
    permission_classes = [IsAuthenticated]

    def delete(self, request, post_id: int, comment_id: int):
        try:
            comment = PostComment.objects.filter(id=comment_id, post_id=post_id).first()
            if comment is None:
                return JsonResponse({"error": "Comment not found."}, status=404)
            if comment.author_id != request.user.id:
                return JsonResponse(
                    {"error": "Forbidden: only the author can delete this comment."},
                    status=403,
                )
            comment.delete()
            return JsonResponse(
                {"status": "deleted", "comment_id": comment_id}, status=200
            )
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)


class PostRepostView(APIView):
    """Toggle a repost or create a quote repost referencing the target post."""

    authentication_classes = _auth_classes()
    permission_classes = [IsAuthenticated]

    def post(self, request, post_id: int):
        try:
            post = FeedPost.objects.filter(id=post_id).first()
            if post is None:
                return JsonResponse({"error": "Post not found."}, status=404)

            payload = _parse_json_object(request)
            _validate_allowlisted_keys(payload, REPOST_ALLOWED_FIELDS)

            quote_text = payload.get("text", "")
            if quote_text is not None and not isinstance(quote_text, str):
                return JsonResponse({"error": "text must be a string."}, status=400)

            if isinstance(quote_text, str) and quote_text.strip():
                if len(quote_text.strip()) > 2000:
                    return JsonResponse(
                        {"error": "text exceeds 2000 characters."}, status=400
                    )
                language = payload.get("language", "hi")
                validate_indian_language(language)
                author_name, author_title, verified = _author_display_meta(request.user)
                quote_post = FeedPost.objects.create(
                    author=request.user,
                    author_name=author_name,
                    author_title=author_title,
                    has_verification_badge=verified,
                    text=sanitize_plain_text(quote_text),
                    language=language,
                    hashtags=extract_hashtags(quote_text),
                    mentions=extract_mentions(quote_text),
                    quoted_post=post,
                )
                return JsonResponse(
                    {
                        "mode": "quote",
                        "post": _serialize_post(quote_post, request.user.id),
                    },
                    status=201,
                )

            existing = PostRepost.objects.filter(post=post, user=request.user).first()
            if existing is not None:
                existing.delete()
                user_reposted = False
            else:
                PostRepost.objects.create(post=post, user=request.user)
                user_reposted = True

            return JsonResponse(
                {
                    "mode": "repost",
                    "post_id": post.id,
                    "user_reposted": user_reposted,
                    "reposts_count": post.reposts.count() + post.quote_reposts.count(),
                },
                status=200,
            )
        except ValidationError as exc:
            msg = "; ".join(exc.messages) if hasattr(exc, "messages") else str(exc)
            return JsonResponse({"error": msg}, status=400)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)
