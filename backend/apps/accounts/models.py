from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from apps.jobs.models import validate_indian_language

ROLE_WORKER = "worker"
ROLE_FACTORY = "factory"
ROLE_BUSINESS = "business"

ROLE_CHOICES = [
    (ROLE_WORKER, "Worker"),
    (ROLE_FACTORY, "Factory"),
    (ROLE_BUSINESS, "Business"),
]
VALID_ROLES = frozenset({ROLE_WORKER, ROLE_FACTORY, ROLE_BUSINESS})
EMPLOYER_ROLES = frozenset({ROLE_FACTORY, ROLE_BUSINESS})


def validate_account_role(role: str) -> str:
    """Validate that the account role is one of worker, factory, or business."""
    if not isinstance(role, str) or role not in VALID_ROLES:
        raise ValidationError(
            f"Invalid role: {role!r}. Must be one of: worker, factory, business."
        )
    return role


class Account(models.Model):
    """Role-bearing SKETU account linked 1-to-1 with Django's auth User."""

    KYC_STATUS_CHOICES = [
        ("unverified", "Unverified"),
        ("pending", "Pending"),
        ("verified", "Verified"),
        ("rejected", "Rejected"),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sketu_account",
    )
    phone = models.CharField(max_length=20, unique=True, null=True, blank=True)
    full_name = models.CharField(max_length=120)
    role = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
        blank=True,
        default="",
    )
    organization_name = models.CharField(max_length=150, blank=True, default="")
    city = models.CharField(max_length=100, blank=True, default="")
    preferred_language = models.CharField(
        max_length=10,
        default="hi",
        validators=[validate_indian_language],
    )
    onboarding_completed = models.BooleanField(default=False)
    kyc_status = models.CharField(
        max_length=20,
        choices=KYC_STATUS_CHOICES,
        default="unverified",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        role_label = self.role or "unassigned"
        return f"{self.full_name} ({role_label})"


class AuthToken(models.Model):
    """Hashed bearer token for stateless API authentication."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sketu_auth_tokens",
    )
    token_hash = models.CharField(max_length=64, unique=True, db_index=True)
    token_prefix = models.CharField(max_length=12)
    expires_at = models.DateTimeField()
    revoked = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Token({self.token_prefix}..., user_id={self.user_id})"
