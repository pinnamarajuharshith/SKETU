from django.conf import settings
from django.db import models

from apps.jobs.models import validate_indian_language

MEDIA_TYPE_NONE = "none"
MEDIA_TYPE_IMAGE = "image"
MEDIA_TYPE_VIDEO = "video"
MEDIA_TYPE_CHOICES = [
    (MEDIA_TYPE_NONE, "None"),
    (MEDIA_TYPE_IMAGE, "Image"),
    (MEDIA_TYPE_VIDEO, "Video"),
]
VALID_MEDIA_TYPES = frozenset({MEDIA_TYPE_NONE, MEDIA_TYPE_IMAGE, MEDIA_TYPE_VIDEO})

REACTION_LIKE = "like"
REACTION_CELEBRATE = "celebrate"
REACTION_SUPPORT = "support"
REACTION_INSIGHTFUL = "insightful"
REACTION_CHOICES = [
    (REACTION_LIKE, "Like"),
    (REACTION_CELEBRATE, "Celebrate"),
    (REACTION_SUPPORT, "Support"),
    (REACTION_INSIGHTFUL, "Insightful"),
]
VALID_REACTIONS = frozenset(
    {REACTION_LIKE, REACTION_CELEBRATE, REACTION_SUPPORT, REACTION_INSIGHTFUL}
)


class FeedPost(models.Model):
    """Relational community feed post with media, hashtags, mentions, and quote reposts."""

    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="feed_posts",
    )
    author_name = models.CharField(max_length=120)
    author_title = models.CharField(max_length=150, blank=True, default="")
    has_verification_badge = models.BooleanField(default=False)
    text = models.TextField(max_length=2000, blank=True, default="")
    media_type = models.CharField(
        max_length=16,
        choices=MEDIA_TYPE_CHOICES,
        default=MEDIA_TYPE_NONE,
    )
    media_url = models.URLField(max_length=500, blank=True, default="")
    media_caption = models.CharField(max_length=200, blank=True, default="")
    language = models.CharField(
        max_length=10,
        default="hi",
        validators=[validate_indian_language],
    )
    hashtags = models.JSONField(default=list, blank=True)
    mentions = models.JSONField(default=list, blank=True)
    quoted_post = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="quote_reposts",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"FeedPost({self.id}, author_id={self.author_id})"


class PostReaction(models.Model):
    """Per-user reaction (Like, Celebrate, Support, Insightful) on a FeedPost."""

    post = models.ForeignKey(
        FeedPost,
        on_delete=models.CASCADE,
        related_name="reactions",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="post_reactions",
    )
    reaction_type = models.CharField(max_length=20, choices=REACTION_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["post", "user"],
                name="unique_user_post_reaction",
            )
        ]


class PostComment(models.Model):
    """Nested comment or reply on a FeedPost."""

    post = models.ForeignKey(
        FeedPost,
        on_delete=models.CASCADE,
        related_name="comments",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="post_comments",
    )
    author_name = models.CharField(max_length=120)
    parent = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="replies",
    )
    text = models.TextField(max_length=1000)
    mentions = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["created_at", "id"]


class PostRepost(models.Model):
    """User repost record on a FeedPost."""

    post = models.ForeignKey(
        FeedPost,
        on_delete=models.CASCADE,
        related_name="reposts",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="post_reposts",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["post", "user"],
                name="unique_user_post_repost",
            )
        ]
