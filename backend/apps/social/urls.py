from django.urls import path

from .api import (
    FeedPostDetailView,
    FeedPostListCreateView,
    PostCommentDeleteView,
    PostCommentListCreateView,
    PostReactionView,
    PostRepostView,
)

urlpatterns = [
    path("posts/", FeedPostListCreateView.as_view(), name="social-post-list"),
    path("posts/<int:post_id>/", FeedPostDetailView.as_view(), name="social-post-detail"),
    path("posts/<int:post_id>/react/", PostReactionView.as_view(), name="social-post-react"),
    path(
        "posts/<int:post_id>/comments/",
        PostCommentListCreateView.as_view(),
        name="social-post-comments",
    ),
    path(
        "posts/<int:post_id>/comments/<int:comment_id>/",
        PostCommentDeleteView.as_view(),
        name="social-post-comment-delete",
    ),
    path("posts/<int:post_id>/repost/", PostRepostView.as_view(), name="social-post-repost"),
]
