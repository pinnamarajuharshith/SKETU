import json

import pytest
from django.contrib.auth import get_user_model
from django.urls import reverse

from apps.social.models import FeedPost, PostComment

User = get_user_model()


def _create_user(username: str, is_staff: bool = False):
    user = User.objects.create_user(
        username=username,
        email=f"{username}@example.com",
        password="SocialTest#2026",
        first_name=username.title(),
    )
    if is_staff:
        user.is_staff = True
        user.save(update_fields=["is_staff"])
    return user


@pytest.mark.django_db
def test_create_feed_post_extracts_hashtags_mentions_and_media(client):
    author = _create_user("ramesh", is_staff=True)
    client.force_login(author)

    resp = client.post(
        reverse("social-post-list"),
        data=json.dumps(
            {
                "text": "Completed 5-axis #CNC and #Welding shift with @suresh_rao today!",
                "media_type": "image",
                "media_url": "https://cdn.example.com/cnc-cell.jpg",
                "media_caption": "Shopfloor precision check",
                "language": "te",
            }
        ),
        content_type="application/json",
    )
    assert resp.status_code == 201
    post = resp.json()["post"]
    assert post["author_id"] == author.id
    assert post["has_verification_badge"] is True
    assert post["language"] == "te"
    assert post["hashtags"] == ["#CNC", "#Welding"]
    assert post["mentions"] == ["@suresh_rao"]
    assert post["media_type"] == "image"
    assert post["media_url"] == "https://cdn.example.com/cnc-cell.jpg"


@pytest.mark.django_db
def test_author_ownership_enforced_on_edit_and_delete(client):
    author = _create_user("author1")
    other = _create_user("attacker")

    client.force_login(author)
    create_resp = client.post(
        reverse("social-post-list"),
        data=json.dumps({"text": "Original #CNC post", "language": "hi"}),
        content_type="application/json",
    )
    assert create_resp.status_code == 201
    post_id = create_resp.json()["post"]["id"]

    # Unauthenticated edit/delete blocked
    client.logout()
    assert (
        client.patch(
            reverse("social-post-detail", kwargs={"post_id": post_id}),
            data=json.dumps({"text": "Anon edit"}),
            content_type="application/json",
        ).status_code
        in {401, 403}
    )
    assert (
        client.delete(
            reverse("social-post-detail", kwargs={"post_id": post_id})
        ).status_code
        in {401, 403}
    )

    # Another authenticated user cannot edit or delete (IDOR blocked)
    client.force_login(other)
    other_patch = client.patch(
        reverse("social-post-detail", kwargs={"post_id": post_id}),
        data=json.dumps({"text": "Hijacked"}),
        content_type="application/json",
    )
    assert other_patch.status_code == 403
    other_delete = client.delete(
        reverse("social-post-detail", kwargs={"post_id": post_id})
    )
    assert other_delete.status_code == 403

    # Original author can edit and delete
    client.force_login(author)
    own_patch = client.patch(
        reverse("social-post-detail", kwargs={"post_id": post_id}),
        data=json.dumps({"text": "Updated &lt;script&gt; #Welding post"}),
        content_type="application/json",
    )
    assert own_patch.status_code == 200
    assert own_patch.json()["post"]["hashtags"] == ["#Welding"]
    assert "&amp;lt;" not in own_patch.json()["post"]["text"]

    own_delete = client.delete(
        reverse("social-post-detail", kwargs={"post_id": post_id})
    )
    assert own_delete.status_code == 200
    assert not FeedPost.objects.filter(id=post_id).exists()


@pytest.mark.django_db
def test_xss_html_escaping_and_unsafe_media_url_blocked(client):
    user = _create_user("xss_tester")
    client.force_login(user)

    # Unsafe javascript: and data: URLs must be rejected
    for bad_url in ["javascript:alert(1)", "data:text/html,<script>alert(1)</script>"]:
        bad_media = client.post(
            reverse("social-post-list"),
            data=json.dumps(
                {
                    "text": "Video demo",
                    "media_type": "video",
                    "media_url": bad_url,
                    "language": "hi",
                }
            ),
            content_type="application/json",
        )
        assert bad_media.status_code == 400

    # HTML / script tags in post text and caption must be escaped
    xss_payload = '<script>alert("xss")</script><img src=x onerror=alert(1)> #Safety'
    post_resp = client.post(
        reverse("social-post-list"),
        data=json.dumps(
            {
                "text": xss_payload,
                "media_caption": "<b>unsafe</b>",
                "language": "hi",
            }
        ),
        content_type="application/json",
    )
    assert post_resp.status_code == 201
    post_data = post_resp.json()["post"]
    assert "<script>" not in post_data["text"]
    assert "<img" not in post_data["text"]
    assert "&lt;script&gt;" in post_data["text"]
    assert "<b>" not in post_data["media_caption"]
    assert "&lt;b&gt;" in post_data["media_caption"]

    # HTML / script tags in comments must also be escaped
    comment_resp = client.post(
        reverse("social-post-comments", kwargs={"post_id": post_data["id"]}),
        data=json.dumps({"text": '<svg onload="alert(1)"> @ramesh'}),
        content_type="application/json",
    )
    assert comment_resp.status_code == 201
    comment_text = comment_resp.json()["comment"]["text"]
    assert "<svg" not in comment_text
    assert "&lt;svg" in comment_text


@pytest.mark.django_db
def test_reactions_nested_comments_and_reposts_flow(client):
    author = _create_user("worker_a")
    peer = _create_user("worker_b")

    client.force_login(author)
    post_id = client.post(
        reverse("social-post-list"),
        data=json.dumps({"text": "New TIG shift open #Welding", "language": "ta"}),
        content_type="application/json",
    ).json()["post"]["id"]

    # Multi-reaction switching and toggling
    client.force_login(peer)
    r1 = client.post(
        reverse("social-post-react", kwargs={"post_id": post_id}),
        data=json.dumps({"reaction_type": "celebrate"}),
        content_type="application/json",
    )
    assert r1.status_code == 200
    assert r1.json()["reactions"]["celebrate"] == 1
    assert r1.json()["user_reaction"] == "celebrate"

    r2 = client.post(
        reverse("social-post-react", kwargs={"post_id": post_id}),
        data=json.dumps({"reaction_type": "insightful"}),
        content_type="application/json",
    )
    assert r2.json()["reactions"]["celebrate"] == 0
    assert r2.json()["reactions"]["insightful"] == 1

    r3 = client.post(
        reverse("social-post-react", kwargs={"post_id": post_id}),
        data=json.dumps({"reaction_type": "insightful"}),
        content_type="application/json",
    )
    assert r3.json()["user_reaction"] is None
    assert r3.json()["total_reactions"] == 0

    # Invalid reaction type rejected
    bad_react = client.post(
        reverse("social-post-react", kwargs={"post_id": post_id}),
        data=json.dumps({"reaction_type": "angry"}),
        content_type="application/json",
    )
    assert bad_react.status_code == 400

    # Nested comment & reply + author-only comment deletion
    c_parent = client.post(
        reverse("social-post-comments", kwargs={"post_id": post_id}),
        data=json.dumps({"text": "Great update @worker_a"}),
        content_type="application/json",
    )
    assert c_parent.status_code == 201
    parent_id = c_parent.json()["comment"]["id"]

    client.force_login(author)
    c_reply = client.post(
        reverse("social-post-comments", kwargs={"post_id": post_id}),
        data=json.dumps({"text": "Thanks @worker_b!", "parent_id": parent_id}),
        content_type="application/json",
    )
    assert c_reply.status_code == 201

    comments_list = client.get(
        reverse("social-post-comments", kwargs={"post_id": post_id})
    )
    assert comments_list.status_code == 200
    assert len(comments_list.json()["comments"]) == 1
    assert len(comments_list.json()["comments"][0]["replies"]) == 1

    # Author cannot delete peer's parent comment
    del_forbidden = client.delete(
        reverse(
            "social-post-comment-delete",
            kwargs={"post_id": post_id, "comment_id": parent_id},
        )
    )
    assert del_forbidden.status_code == 403

    # Repost & quote repost
    repost_resp = client.post(
        reverse("social-post-repost", kwargs={"post_id": post_id}),
        data=json.dumps({}),
        content_type="application/json",
    )
    assert repost_resp.status_code == 200
    assert repost_resp.json()["user_reposted"] is True

    quote_resp = client.post(
        reverse("social-post-repost", kwargs={"post_id": post_id}),
        data=json.dumps({"text": "Sharing for our #Welding unit", "language": "hi"}),
        content_type="application/json",
    )
    assert quote_resp.status_code == 201
    assert quote_resp.json()["post"]["quoted_post"]["id"] == post_id


@pytest.mark.django_db
def test_cross_post_parent_comment_and_mass_assignment_rejected(client):
    user = _create_user("integrity_user")
    client.force_login(user)

    p1 = FeedPost.objects.create(author=user, author_name="User", text="Post 1", language="hi")
    p2 = FeedPost.objects.create(author=user, author_name="User", text="Post 2", language="hi")
    c_on_p1 = PostComment.objects.create(post=p1, author=user, author_name="User", text="C1")

    cross_reply = client.post(
        reverse("social-post-comments", kwargs={"post_id": p2.id}),
        data=json.dumps({"text": "Cross post reply", "parent_id": c_on_p1.id}),
        content_type="application/json",
    )
    assert cross_reply.status_code == 400

    mass_assign = client.post(
        reverse("social-post-list"),
        data=json.dumps(
            {
                "text": "Badge spoof",
                "language": "hi",
                "has_verification_badge": True,
            }
        ),
        content_type="application/json",
    )
    assert mass_assign.status_code == 400


@pytest.mark.django_db
def test_feed_pagination_and_hashtag_filtering(client):
    user = _create_user("paginator")
    client.force_login(user)

    for idx in range(5):
        tag = "#CNC" if idx % 2 == 0 else "#Welding"
        r = client.post(
            reverse("social-post-list"),
            data=json.dumps({"text": f"Shift update {idx} {tag}", "language": "hi"}),
            content_type="application/json",
        )
        assert r.status_code == 201

    page1 = client.get(reverse("social-post-list"), {"page": 1, "page_size": 2})
    assert page1.status_code == 200
    d1 = page1.json()
    assert len(d1["posts"]) == 2
    assert d1["total_count"] == 5
    assert d1["total_pages"] == 3
    assert d1["has_next"] is True
    assert d1["has_previous"] is False

    page3 = client.get(reverse("social-post-list"), {"page": 3, "page_size": 2})
    assert page3.status_code == 200
    d3 = page3.json()
    assert len(d3["posts"]) == 1
    assert d3["has_next"] is False
    assert d3["has_previous"] is True

    # Hashtag filter
    cnc_only = client.get(reverse("social-post-list"), {"hashtag": "CNC"})
    assert cnc_only.status_code == 200
    assert cnc_only.json()["total_count"] == 3

    # Invalid pagination bounds
    assert (
        client.get(reverse("social-post-list"), {"page": 0}).status_code == 400
    )
    assert (
        client.get(reverse("social-post-list"), {"page_size": 100}).status_code == 400
    )
