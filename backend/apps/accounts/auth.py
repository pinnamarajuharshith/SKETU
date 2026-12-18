from datetime import timedelta
import hashlib
import secrets
import time
from typing import Iterable

from django.conf import settings
from django.core.cache import cache
from django.http import JsonResponse
from django.utils import timezone
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .models import Account, AuthToken

DEFAULT_TOKEN_TTL_SECONDS = 7 * 24 * 3600
DEFAULT_AUTH_RATE_LIMIT_MAX = 5
DEFAULT_SIGNUP_RATE_LIMIT_MAX = 10
DEFAULT_AUTH_RATE_LIMIT_WINDOW_SECONDS = 60


def get_token_ttl_seconds() -> int:
    ttl = getattr(settings, "SKETU_AUTH_TOKEN_TTL_SECONDS", DEFAULT_TOKEN_TTL_SECONDS)
    return max(60, int(ttl))


def get_auth_rate_limit_max() -> int:
    limit = getattr(settings, "SKETU_AUTH_RATE_LIMIT_MAX", DEFAULT_AUTH_RATE_LIMIT_MAX)
    return max(1, int(limit))


def get_signup_rate_limit_max() -> int:
    limit = getattr(
        settings, "SKETU_SIGNUP_RATE_LIMIT_MAX", DEFAULT_SIGNUP_RATE_LIMIT_MAX
    )
    return max(1, int(limit))


def get_auth_rate_limit_window() -> int:
    window = getattr(
        settings,
        "SKETU_AUTH_RATE_LIMIT_WINDOW_SECONDS",
        DEFAULT_AUTH_RATE_LIMIT_WINDOW_SECONDS,
    )
    return max(1, int(window))


def hash_token(raw_token: str) -> str:
    """Return the SHA-256 hex digest of a raw bearer token."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def issue_auth_token(user) -> tuple[str, AuthToken]:
    """Create and persist a new hashed bearer token for the user."""
    raw_token = f"skt_{secrets.token_urlsafe(32)}"
    expires_at = timezone.now() + timedelta(seconds=get_token_ttl_seconds())
    token_obj = AuthToken.objects.create(
        user=user,
        token_hash=hash_token(raw_token),
        token_prefix=raw_token[:12],
        expires_at=expires_at,
    )
    return raw_token, token_obj


def extract_bearer_token(request) -> str | None:
    """Extract raw bearer token from Authorization header, if present."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header:
        return None
    parts = auth_header.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    token = parts[1].strip()
    return token or None


def authenticate_token(raw_token: str) -> tuple[object | None, AuthToken | None]:
    """Validate a raw bearer token and return (user, token_obj) if valid."""
    if not raw_token:
        return None, None
    token_obj = (
        AuthToken.objects.select_related("user", "user__sketu_account")
        .filter(token_hash=hash_token(raw_token), revoked=False)
        .first()
    )
    if token_obj is None:
        return None, None
    if token_obj.expires_at <= timezone.now():
        return None, None
    if not token_obj.user.is_active:
        return None, None
    return token_obj.user, token_obj


def revoke_token(raw_token: str) -> None:
    """Revoke a bearer token so it can no longer authenticate requests."""
    if not raw_token:
        return
    AuthToken.objects.filter(token_hash=hash_token(raw_token), revoked=False).update(
        revoked=True
    )


class SketuBearerAuthentication(BaseAuthentication):
    """DRF authentication backend using hashed AuthToken bearer credentials."""

    keyword = "Bearer"

    def authenticate(self, request):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header:
            return None
        parts = auth_header.split(" ", 1)
        if parts[0].lower() != "bearer":
            return None
        raw_token = parts[1].strip() if len(parts) == 2 else ""
        if not raw_token:
            raise AuthenticationFailed("Invalid Authorization header format.")
        user, token_obj = authenticate_token(raw_token)
        if user is None:
            raise AuthenticationFailed("Invalid or expired authentication token.")
        return (user, token_obj)

    def authenticate_header(self, request):
        return self.keyword


def get_client_ip(request) -> str:
    """Return client IP from REMOTE_ADDR without trusting spoofable proxy headers."""
    addr = request.META.get("REMOTE_ADDR")
    if isinstance(addr, str) and addr.strip():
        return addr.strip()
    return "unknown"


def _rate_cache_key(bucket: str, key: str) -> str:
    digest = hashlib.sha256(f"{bucket}:{key}".encode("utf-8")).hexdigest()[:32]
    return f"sketu:rl:{bucket}:{digest}"


def is_rate_limited(bucket: str, key: str, limit: int, window: int) -> tuple[bool, int]:
    """Return whether the bucket/key has reached the attempt limit."""
    cache_key = _rate_cache_key(bucket, key)
    entry = cache.get(cache_key)
    if not entry:
        return False, 0
    count, expires_ts = entry
    remaining = max(1, int(expires_ts - time.time()))
    if count >= limit:
        return True, remaining
    return False, 0


def record_rate_limit_hit(bucket: str, key: str, window: int) -> int:
    """Increment the rate-limit counter for bucket/key and return the new count."""
    cache_key = _rate_cache_key(bucket, key)
    now = time.time()
    entry = cache.get(cache_key)
    if not entry or entry[1] <= now:
        expires_ts = now + window
        cache.set(cache_key, (1, expires_ts), timeout=window)
        return 1
    count, expires_ts = entry
    ttl = max(1, int(expires_ts - now))
    new_count = count + 1
    cache.set(cache_key, (new_count, expires_ts), timeout=ttl)
    return new_count


def clear_rate_limit(bucket: str, key: str) -> None:
    """Reset the rate-limit counter after a successful authentication."""
    cache.delete(_rate_cache_key(bucket, key))


def check_account_access(
    request,
    allowed_roles: Iterable[str] | None = None,
    require_onboarding: bool = False,
) -> tuple[Account | None, JsonResponse | None]:
    """Verify authenticated account, onboarding completion, and role permissions."""
    user = getattr(request, "user", None)
    if user is None or not user.is_authenticated:
        return None, JsonResponse(
            {"error": "Authentication credentials were not provided."}, status=401
        )

    account = getattr(user, "sketu_account", None)
    if account is None:
        return None, JsonResponse({"error": "Account profile not found."}, status=403)

    if require_onboarding and not account.onboarding_completed:
        return None, JsonResponse(
            {"error": "Role onboarding must be completed first."}, status=403
        )

    if allowed_roles is not None and account.role not in set(allowed_roles):
        return None, JsonResponse(
            {"error": "Forbidden for your account role."}, status=403
        )

    return account, None
