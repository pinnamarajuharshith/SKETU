import json
import re
from typing import Any

from django.contrib.auth import get_user_model, login as django_login, logout as django_logout
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.jobs.models import SUPPORTED_INDIAN_LANGUAGES, validate_indian_language

from .auth import (
    SketuBearerAuthentication,
    check_account_access,
    clear_rate_limit,
    extract_bearer_token,
    get_auth_rate_limit_max,
    get_auth_rate_limit_window,
    get_client_ip,
    get_signup_rate_limit_max,
    is_rate_limited,
    issue_auth_token,
    record_rate_limit_hit,
    revoke_token,
)
from .models import (
    EMPLOYER_ROLES,
    ROLE_BUSINESS,
    ROLE_FACTORY,
    ROLE_WORKER,
    Account,
    validate_account_role,
)

User = get_user_model()

MIN_PASSWORD_LENGTH = 8
MAX_PASSWORD_LENGTH = 128
PHONE_REGEX = re.compile(r"^\+?[0-9]{10,15}$")

SIGNUP_ALLOWED_FIELDS = frozenset(
    {
        "email",
        "phone",
        "password",
        "full_name",
        "preferred_language",
        "role",
        "organization_name",
        "city",
    }
)
LOGIN_ALLOWED_FIELDS = frozenset({"identifier", "email", "phone", "password"})
ONBOARDING_ALLOWED_FIELDS = frozenset(
    {
        "role",
        "full_name",
        "preferred_language",
        "phone",
        "organization_name",
        "city",
    }
)

INDIAN_LANGUAGE_LABELS = {
    "as": "Assamese",
    "bn": "Bengali",
    "brx": "Bodo",
    "doi": "Dogri",
    "gu": "Gujarati",
    "hi": "Hindi",
    "kn": "Kannada",
    "ks": "Kashmiri",
    "kok": "Konkani",
    "mai": "Maithili",
    "ml": "Malayalam",
    "mni": "Manipuri",
    "mr": "Marathi",
    "ne": "Nepali",
    "or": "Odia",
    "pa": "Punjabi",
    "sa": "Sanskrit",
    "sat": "Santali",
    "sd": "Sindhi",
    "ta": "Tamil",
    "te": "Telugu",
    "ur": "Urdu",
}

_DUMMY_PASSWORD_HASH = make_password("sketu-dummy-timing-guard-value")


def _parse_json_object(request) -> dict[str, Any]:
    raw_body = request.body
    if not raw_body:
        raise ValidationError("Request body must be a JSON object.")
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


def _require_non_empty_str(value: Any, field_name: str, max_length: int) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValidationError(f"{field_name} must be a non-empty string.")
    cleaned = value.strip()
    if len(cleaned) > max_length:
        raise ValidationError(f"{field_name} exceeds maximum length of {max_length}.")
    return cleaned


def _normalize_optional_email(value: Any) -> str:
    if value is None or value == "":
        return ""
    if not isinstance(value, str):
        raise ValidationError("email must be a string.")
    cleaned = value.strip().lower()
    if not cleaned:
        return ""
    validate_email(cleaned)
    return cleaned


def _normalize_optional_phone(value: Any) -> str | None:
    if value is None or value == "":
        return None
    if not isinstance(value, str):
        raise ValidationError("phone must be a string.")
    compact = re.sub(r"[\s\-()]+", "", value.strip())
    if not compact:
        return None
    if not PHONE_REGEX.match(compact):
        raise ValidationError(
            "phone must be a valid 10 to 15 digit number (optional leading +)."
        )
    if len(compact) == 10 and not compact.startswith("+"):
        compact = f"+91{compact}"
    return compact


def _serialize_account(account: Account) -> dict[str, Any]:
    return {
        "id": account.id,
        "user_id": account.user_id,
        "email": account.user.email or None,
        "phone": account.phone,
        "full_name": account.full_name,
        "role": account.role or None,
        "organization_name": account.organization_name,
        "city": account.city,
        "preferred_language": account.preferred_language,
        "onboarding_completed": account.onboarding_completed,
        "kyc_status": account.kyc_status,
    }


def _build_unique_username(email: str, phone: str | None) -> str:
    base = email if email else (phone or "sketu_user")
    candidate = base[:150]
    if not User.objects.filter(username=candidate).exists():
        return candidate
    suffix = 1
    while True:
        trimmed = f"{candidate[:140]}_{suffix}"
        if not User.objects.filter(username=trimmed).exists():
            return trimmed
        suffix += 1


def _find_user_by_identifier(identifier: str):
    cleaned = identifier.strip()
    if "@" in cleaned:
        return (
            User.objects.select_related("sketu_account")
            .filter(email__iexact=cleaned.lower())
            .first()
        )
    normalized_phone = _normalize_optional_phone(cleaned)
    if normalized_phone is None:
        return None
    account = (
        Account.objects.select_related("user")
        .filter(phone=normalized_phone)
        .first()
    )
    return account.user if account else None


def _rate_limit_response(retry_after: int) -> JsonResponse:
    response = JsonResponse(
        {"error": "Too many authentication attempts. Please try again later."},
        status=429,
    )
    response["Retry-After"] = str(retry_after)
    return response


class CsrfCookieView(APIView):
    """Issue a CSRF cookie for browser-based session clients."""

    authentication_classes = []
    permission_classes = [AllowAny]

    @method_decorator(ensure_csrf_cookie)
    def get(self, request):
        return JsonResponse({"csrfToken": get_token(request)}, status=200)


class SupportedLanguagesView(APIView):
    """Return the 22 Eighth Schedule Indian languages supported by SKETU."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        languages = [
            {"code": code, "name": INDIAN_LANGUAGE_LABELS.get(code, code)}
            for code in sorted(SUPPORTED_INDIAN_LANGUAGES)
        ]
        return JsonResponse({"languages": languages}, status=200)


class SignupView(APIView):
    """Register a new SKETU user account and issue session + bearer token."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            client_ip = get_client_ip(request)
            window = get_auth_rate_limit_window()
            limited, retry_after = is_rate_limited(
                "signup_ip", client_ip, get_signup_rate_limit_max(), window
            )
            if limited:
                return _rate_limit_response(retry_after)

            record_rate_limit_hit("signup_ip", client_ip, window)

            payload = _parse_json_object(request)
            _validate_allowlisted_keys(payload, SIGNUP_ALLOWED_FIELDS)

            email = _normalize_optional_email(payload.get("email"))
            phone = _normalize_optional_phone(payload.get("phone"))
            if not email and not phone:
                return JsonResponse(
                    {"error": "Either email or phone is required."}, status=400
                )

            full_name = _require_non_empty_str(
                payload.get("full_name"), "full_name", 120
            )

            password = payload.get("password")
            if not isinstance(password, str):
                return JsonResponse({"error": "password must be a string."}, status=400)
            if len(password) < MIN_PASSWORD_LENGTH or len(password) > MAX_PASSWORD_LENGTH:
                return JsonResponse(
                    {
                        "error": (
                            f"password must be between {MIN_PASSWORD_LENGTH} and "
                            f"{MAX_PASSWORD_LENGTH} characters."
                        )
                    },
                    status=400,
                )

            preferred_language = payload.get("preferred_language", "hi")
            validate_indian_language(preferred_language)

            role = payload.get("role", "")
            if role != "":
                validate_account_role(role)

            organization_name = ""
            if "organization_name" in payload and payload["organization_name"] != "":
                organization_name = _require_non_empty_str(
                    payload["organization_name"], "organization_name", 150
                )

            city = ""
            if "city" in payload and payload["city"] != "":
                city = _require_non_empty_str(payload["city"], "city", 100)

            if role in EMPLOYER_ROLES and not organization_name:
                return JsonResponse(
                    {
                        "error": (
                            "organization_name is required when registering as "
                            f"{role}."
                        )
                    },
                    status=400,
                )

            if email and User.objects.filter(email__iexact=email).exists():
                return JsonResponse(
                    {"error": "An account with this email already exists."}, status=409
                )
            if phone and Account.objects.filter(phone=phone).exists():
                return JsonResponse(
                    {"error": "An account with this phone number already exists."},
                    status=409,
                )

            with transaction.atomic():
                username = _build_unique_username(email, phone)
                user = User(username=username, email=email, first_name=full_name[:150])
                validate_password(password, user=user)
                user.set_password(password)
                user.save()

                onboarding_done = bool(role) and (
                    role == ROLE_WORKER or bool(organization_name)
                )
                account = Account.objects.create(
                    user=user,
                    phone=phone,
                    full_name=full_name,
                    role=role,
                    organization_name=organization_name,
                    city=city,
                    preferred_language=preferred_language,
                    onboarding_completed=onboarding_done,
                )

            django_login(request, user)
            raw_token, _ = issue_auth_token(user)
            return JsonResponse(
                {
                    "token": raw_token,
                    "user": _serialize_account(account),
                },
                status=201,
            )
        except ValidationError as exc:
            msg = "; ".join(exc.messages) if hasattr(exc, "messages") else str(exc)
            return JsonResponse({"error": msg}, status=400)
        except IntegrityError:
            return JsonResponse(
                {"error": "Account already exists with those details."}, status=409
            )
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)


class LoginView(APIView):
    """Authenticate an existing user with rate limiting and session/token issuance."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            client_ip = get_client_ip(request)
            limit = get_auth_rate_limit_max()
            window = get_auth_rate_limit_window()

            ip_limited, ip_retry = is_rate_limited("login_ip", client_ip, limit * 2, window)
            if ip_limited:
                return _rate_limit_response(ip_retry)

            payload = _parse_json_object(request)
            _validate_allowlisted_keys(payload, LOGIN_ALLOWED_FIELDS)

            raw_identifier = (
                payload.get("identifier")
                or payload.get("email")
                or payload.get("phone")
            )
            password = payload.get("password")

            if not isinstance(raw_identifier, str) or not raw_identifier.strip():
                return JsonResponse(
                    {"error": "identifier, email, or phone is required."}, status=400
                )
            if not isinstance(password, str) or not password:
                return JsonResponse({"error": "password is required."}, status=400)

            identifier_key = raw_identifier.strip().lower()
            acct_limited, acct_retry = is_rate_limited(
                "login_id", identifier_key, limit, window
            )
            if acct_limited:
                return _rate_limit_response(acct_retry)

            try:
                user = _find_user_by_identifier(raw_identifier)
            except ValidationError:
                user = None

            if user is None:
                check_password(password, _DUMMY_PASSWORD_HASH)
                record_rate_limit_hit("login_ip", client_ip, window)
                record_rate_limit_hit("login_id", identifier_key, window)
                return JsonResponse({"error": "Invalid credentials."}, status=401)

            if not user.is_active or not user.check_password(password):
                record_rate_limit_hit("login_ip", client_ip, window)
                record_rate_limit_hit("login_id", identifier_key, window)
                return JsonResponse({"error": "Invalid credentials."}, status=401)

            account = getattr(user, "sketu_account", None)
            if account is None:
                return JsonResponse({"error": "Account profile not found."}, status=403)

            clear_rate_limit("login_id", identifier_key)
            django_login(request, user)
            raw_token, _ = issue_auth_token(user)
            return JsonResponse(
                {
                    "token": raw_token,
                    "user": _serialize_account(account),
                },
                status=200,
            )
        except ValidationError as exc:
            msg = "; ".join(exc.messages) if hasattr(exc, "messages") else str(exc)
            return JsonResponse({"error": msg}, status=400)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)


class LogoutView(APIView):
    """Revoke bearer token and clear Django session for the current user."""

    authentication_classes = [SketuBearerAuthentication, SessionAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            raw_token = extract_bearer_token(request)
            if raw_token:
                revoke_token(raw_token)
            django_logout(request)
            return JsonResponse({"status": "logged_out"}, status=200)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)


class MeView(APIView):
    """Return the authenticated user's own account state."""

    authentication_classes = [SketuBearerAuthentication, SessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            account, err_resp = check_account_access(request)
            if err_resp is not None:
                return err_resp
            return JsonResponse({"user": _serialize_account(account)}, status=200)
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)


class OnboardingView(APIView):
    """Complete role-based onboarding for worker, factory, or business accounts."""

    authentication_classes = [SketuBearerAuthentication, SessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            account, err_resp = check_account_access(request)
            if err_resp is not None:
                return err_resp
            return JsonResponse(
                {
                    "user": _serialize_account(account),
                    "allowed_roles": [ROLE_WORKER, ROLE_FACTORY, ROLE_BUSINESS],
                    "onboarding_completed": account.onboarding_completed,
                },
                status=200,
            )
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)

    def post(self, request):
        try:
            account, err_resp = check_account_access(request)
            if err_resp is not None:
                return err_resp

            payload = _parse_json_object(request)
            _validate_allowlisted_keys(payload, ONBOARDING_ALLOWED_FIELDS)

            requested_role = payload.get("role", account.role)
            validate_account_role(requested_role)

            # Role enforcement: prevent privilege escalation or post-lock role switching
            if account.role and requested_role != account.role:
                return JsonResponse(
                    {
                        "error": (
                            f"Role is locked to {account.role!r} and cannot be "
                            "changed to another role."
                        )
                    },
                    status=403,
                )
            if account.onboarding_completed and requested_role != account.role:
                return JsonResponse(
                    {"error": "Role cannot be changed after onboarding is completed."},
                    status=403,
                )

            if "full_name" in payload:
                account.full_name = _require_non_empty_str(
                    payload["full_name"], "full_name", 120
                )

            if "preferred_language" in payload:
                validate_indian_language(payload["preferred_language"])
                account.preferred_language = payload["preferred_language"]

            if "phone" in payload:
                new_phone = _normalize_optional_phone(payload["phone"])
                if new_phone is not None:
                    conflict = (
                        Account.objects.filter(phone=new_phone)
                        .exclude(id=account.id)
                        .exists()
                    )
                    if conflict:
                        return JsonResponse(
                            {"error": "This phone number is already in use."},
                            status=409,
                        )
                account.phone = new_phone

            if "organization_name" in payload:
                org_raw = payload["organization_name"]
                if not isinstance(org_raw, str):
                    return JsonResponse(
                        {"error": "organization_name must be a string."}, status=400
                    )
                account.organization_name = org_raw.strip()[:150]

            if "city" in payload:
                city_raw = payload["city"]
                if not isinstance(city_raw, str):
                    return JsonResponse({"error": "city must be a string."}, status=400)
                account.city = city_raw.strip()[:100]

            if requested_role in EMPLOYER_ROLES and not account.organization_name:
                return JsonResponse(
                    {
                        "error": (
                            f"organization_name is required for {requested_role} "
                            "onboarding."
                        )
                    },
                    status=400,
                )

            account.role = requested_role
            account.onboarding_completed = True
            account.save()
            return JsonResponse({"user": _serialize_account(account)}, status=200)
        except ValidationError as exc:
            msg = "; ".join(exc.messages) if hasattr(exc, "messages") else str(exc)
            return JsonResponse({"error": msg}, status=400)
        except IntegrityError:
            return JsonResponse(
                {"error": "Account update conflicted with existing data."}, status=409
            )
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)


class RoleWorkspaceAccessView(APIView):
    """Verify role-scoped workspace access for worker vs employer roles."""

    authentication_classes = [SketuBearerAuthentication, SessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request, required_role: str):
        try:
            if required_role not in {ROLE_WORKER, ROLE_FACTORY, ROLE_BUSINESS}:
                return JsonResponse({"error": "Unknown workspace role."}, status=404)

            account, err_resp = check_account_access(
                request,
                allowed_roles={required_role},
                require_onboarding=True,
            )
            if err_resp is not None:
                return err_resp

            return JsonResponse(
                {
                    "status": "authorized",
                    "role": account.role,
                    "user_id": account.user_id,
                },
                status=200,
            )
        except Exception:
            return JsonResponse({"error": "Internal server error."}, status=500)
