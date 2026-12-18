from datetime import timedelta
import json

import pytest
from django.core.cache import cache
from django.urls import reverse
from django.utils import timezone

from apps.accounts.auth import hash_token
from apps.accounts.models import Account, AuthToken
from apps.jobs.models import SUPPORTED_INDIAN_LANGUAGES


@pytest.fixture(autouse=True)
def clear_rate_limit_cache():
    cache.clear()
    yield
    cache.clear()


def _auth_headers(token: str) -> dict[str, str]:
    return {"HTTP_AUTHORIZATION": f"Bearer {token}"}


@pytest.mark.django_db
def test_supported_languages_returns_all_22_codes(client):
    resp = client.get(reverse("accounts-languages"))
    assert resp.status_code == 200
    codes = {item["code"] for item in resp.json()["languages"]}
    assert codes == SUPPORTED_INDIAN_LANGUAGES
    assert len(codes) == 22


@pytest.mark.django_db
def test_csrf_cookie_endpoint_returns_token(client):
    resp = client.get(reverse("accounts-csrf"))
    assert resp.status_code == 200
    assert "csrfToken" in resp.json()
    assert resp.json()["csrfToken"]


@pytest.mark.django_db
def test_signup_with_email_issues_hashed_token_and_session(client):
    payload = {
        "email": "Suresh.Rao@Example.com",
        "password": "StrongPass#2026",
        "full_name": "Suresh Rao",
        "preferred_language": "te",
    }
    resp = client.post(
        reverse("accounts-signup"),
        data=json.dumps(payload),
        content_type="application/json",
    )
    assert resp.status_code == 201
    data = resp.json()
    raw_token = data["token"]
    assert raw_token.startswith("skt_")
    assert data["user"]["email"] == "suresh.rao@example.com"
    assert data["user"]["preferred_language"] == "te"
    assert data["user"]["onboarding_completed"] is False
    assert data["user"]["kyc_status"] == "unverified"

    # Raw token is never stored in plain text
    token_obj = AuthToken.objects.get(user_id=data["user"]["user_id"])
    assert token_obj.token_hash == hash_token(raw_token)
    assert token_obj.token_hash != raw_token

    # Both session and bearer token authenticate /me
    me_session = client.get(reverse("accounts-me"))
    assert me_session.status_code == 200
    assert me_session.json()["user"]["email"] == "suresh.rao@example.com"

    client.logout()
    me_bearer = client.get(reverse("accounts-me"), **_auth_headers(raw_token))
    assert me_bearer.status_code == 200
    assert me_bearer.json()["user"]["full_name"] == "Suresh Rao"


@pytest.mark.django_db
def test_signup_and_login_with_phone_and_logout_revokes_token(client):
    signup_resp = client.post(
        reverse("accounts-signup"),
        data=json.dumps(
            {
                "phone": "9876543210",
                "password": "WorkerPass#2026",
                "full_name": "Mahesh Yadav",
                "preferred_language": "hi",
                "role": "worker",
            }
        ),
        content_type="application/json",
    )
    assert signup_resp.status_code == 201
    assert signup_resp.json()["user"]["phone"] == "+919876543210"
    assert signup_resp.json()["user"]["onboarding_completed"] is True

    client.logout()
    login_resp = client.post(
        reverse("accounts-login"),
        data=json.dumps({"identifier": "+919876543210", "password": "WorkerPass#2026"}),
        content_type="application/json",
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["token"]
    assert login_resp.json()["user"]["role"] == "worker"

    logout_resp = client.post(
        reverse("accounts-logout"),
        **_auth_headers(token),
    )
    assert logout_resp.status_code == 200

    # Revoked token and cleared session must both be rejected
    me_after = client.get(reverse("accounts-me"), **_auth_headers(token))
    assert me_after.status_code == 401
    me_session_after = client.get(reverse("accounts-me"))
    assert me_session_after.status_code == 401


@pytest.mark.django_db
def test_expired_and_malformed_bearer_tokens_rejected(client):
    resp = client.post(
        reverse("accounts-signup"),
        data=json.dumps(
            {
                "email": "expired@example.com",
                "password": "StrongPass#2026",
                "full_name": "Expired Token User",
                "role": "worker",
            }
        ),
        content_type="application/json",
    )
    token = resp.json()["token"]
    client.logout()

    AuthToken.objects.filter(token_hash=hash_token(token)).update(
        expires_at=timezone.now() - timedelta(minutes=1)
    )
    assert client.get(reverse("accounts-me"), **_auth_headers(token)).status_code == 401
    assert (
        client.get(reverse("accounts-me"), HTTP_AUTHORIZATION="Bearer ").status_code
        == 401
    )
    assert (
        client.get(
            reverse("accounts-me"), HTTP_AUTHORIZATION="Bearer not-a-real-token"
        ).status_code
        == 401
    )


@pytest.mark.django_db
def test_invalid_credentials_return_uniform_401(client):
    client.post(
        reverse("accounts-signup"),
        data=json.dumps(
            {
                "email": "realuser@example.com",
                "password": "StrongPass#2026",
                "full_name": "Real User",
                "role": "worker",
            }
        ),
        content_type="application/json",
    )
    client.logout()

    wrong_pw = client.post(
        reverse("accounts-login"),
        data=json.dumps({"identifier": "realuser@example.com", "password": "WrongPassword1"}),
        content_type="application/json",
    )
    unknown_user = client.post(
        reverse("accounts-login"),
        data=json.dumps({"identifier": "nobody@example.com", "password": "WrongPassword1"}),
        content_type="application/json",
    )
    assert wrong_pw.status_code == 401
    assert unknown_user.status_code == 401
    assert wrong_pw.json() == unknown_user.json() == {"error": "Invalid credentials."}


@pytest.mark.django_db
@pytest.mark.parametrize(
    "bad_payload",
    [
        {"email": "a@example.com", "password": "short", "full_name": "Test"},
        {"email": "not-an-email", "password": "StrongPass#2026", "full_name": "Test"},
        {"phone": "123", "password": "StrongPass#2026", "full_name": "Test"},
        {"password": "StrongPass#2026", "full_name": "No Contact"},
        {
            "email": "lang@example.com",
            "password": "StrongPass#2026",
            "full_name": "Bad Lang",
            "preferred_language": "en",
        },
        {
            "email": "role@example.com",
            "password": "StrongPass#2026",
            "full_name": "Bad Role",
            "role": "admin",
        },
        {
            "email": "factory@example.com",
            "password": "StrongPass#2026",
            "full_name": "Missing Org",
            "role": "factory",
        },
        {
            "email": "type@example.com",
            "password": 12345678,
            "full_name": "Numeric Password",
        },
    ],
)
def test_signup_validation_rejects_invalid_inputs(client, bad_payload):
    resp = client.post(
        reverse("accounts-signup"),
        data=json.dumps(bad_payload),
        content_type="application/json",
    )
    assert resp.status_code == 400


@pytest.mark.django_db
def test_duplicate_signup_returns_409_and_malformed_json_returns_400(client):
    bad_json = client.post(
        reverse("accounts-signup"),
        data=b"{bad-json",
        content_type="application/json",
    )
    assert bad_json.status_code == 400

    first = client.post(
        reverse("accounts-signup"),
        data=json.dumps(
            {
                "email": "dup@example.com",
                "phone": "+919900001122",
                "password": "StrongPass#2026",
                "full_name": "First User",
            }
        ),
        content_type="application/json",
    )
    assert first.status_code == 201

    dup_email = client.post(
        reverse("accounts-signup"),
        data=json.dumps(
            {
                "email": "dup@example.com",
                "password": "StrongPass#2026",
                "full_name": "Dup Email",
            }
        ),
        content_type="application/json",
    )
    assert dup_email.status_code == 409

    dup_phone = client.post(
        reverse("accounts-signup"),
        data=json.dumps(
            {
                "phone": "9900001122",
                "password": "StrongPass#2026",
                "full_name": "Dup Phone",
            }
        ),
        content_type="application/json",
    )
    assert dup_phone.status_code == 409


@pytest.mark.django_db
def test_role_onboarding_and_role_immutability_and_workspace_enforcement(client):
    signup_resp = client.post(
        reverse("accounts-signup"),
        data=json.dumps(
            {
                "email": "factory.lead@example.com",
                "password": "FactoryPass#2026",
                "full_name": "Anita Deshmukh",
                "preferred_language": "mr",
            }
        ),
        content_type="application/json",
    )
    assert signup_resp.status_code == 201
    token = signup_resp.json()["token"]

    # Before onboarding, role workspaces must reject access
    pre_access = client.get(
        reverse("accounts-role-workspace", kwargs={"required_role": "factory"}),
        **_auth_headers(token),
    )
    assert pre_access.status_code == 403

    # Factory onboarding without organization_name fails
    missing_org = client.post(
        reverse("accounts-onboarding"),
        data=json.dumps({"role": "factory", "city": "Pune"}),
        content_type="application/json",
        **_auth_headers(token),
    )
    assert missing_org.status_code == 400

    # Complete factory onboarding
    complete = client.post(
        reverse("accounts-onboarding"),
        data=json.dumps(
            {
                "role": "factory",
                "organization_name": "Deccan Precision Works",
                "city": "Pune",
                "preferred_language": "hi",
            }
        ),
        content_type="application/json",
        **_auth_headers(token),
    )
    assert complete.status_code == 200
    assert complete.json()["user"]["role"] == "factory"
    assert complete.json()["user"]["onboarding_completed"] is True
    assert complete.json()["user"]["organization_name"] == "Deccan Precision Works"

    # Cannot switch roles after onboarding (prevents privilege/role escalation)
    role_switch = client.post(
        reverse("accounts-onboarding"),
        data=json.dumps({"role": "business"}),
        content_type="application/json",
        **_auth_headers(token),
    )
    assert role_switch.status_code == 403

    # Factory workspace allowed; worker and business workspaces blocked
    assert (
        client.get(
            reverse("accounts-role-workspace", kwargs={"required_role": "factory"}),
            **_auth_headers(token),
        ).status_code
        == 200
    )
    assert (
        client.get(
            reverse("accounts-role-workspace", kwargs={"required_role": "worker"}),
            **_auth_headers(token),
        ).status_code
        == 403
    )
    assert (
        client.get(
            reverse("accounts-role-workspace", kwargs={"required_role": "business"}),
            **_auth_headers(token),
        ).status_code
        == 403
    )


@pytest.mark.django_db
def test_business_onboarding_and_mass_assignment_blocked(client):
    signup_resp = client.post(
        reverse("accounts-signup"),
        data=json.dumps(
            {
                "email": "biz@example.com",
                "password": "BizPass#2026",
                "full_name": "Kiran Kumar",
                "kyc_status": "verified",
            }
        ),
        content_type="application/json",
    )
    assert signup_resp.status_code == 400

    valid_signup = client.post(
        reverse("accounts-signup"),
        data=json.dumps(
            {
                "email": "biz@example.com",
                "password": "BizPass#2026",
                "full_name": "Kiran Kumar",
            }
        ),
        content_type="application/json",
    )
    assert valid_signup.status_code == 201
    token = valid_signup.json()["token"]

    mass_assign = client.post(
        reverse("accounts-onboarding"),
        data=json.dumps(
            {
                "role": "business",
                "organization_name": "Sagittal Contractors",
                "kyc_status": "verified",
                "is_superuser": True,
            }
        ),
        content_type="application/json",
        **_auth_headers(token),
    )
    assert mass_assign.status_code == 400

    acct = Account.objects.get(user_id=valid_signup.json()["user"]["user_id"])
    assert acct.kyc_status == "unverified"
    assert acct.user.is_superuser is False

    onboard_ok = client.post(
        reverse("accounts-onboarding"),
        data=json.dumps(
            {
                "role": "business",
                "organization_name": "Sagittal Contractors",
                "city": "Hyderabad",
            }
        ),
        content_type="application/json",
        **_auth_headers(token),
    )
    assert onboard_ok.status_code == 200
    assert (
        client.get(
            reverse("accounts-role-workspace", kwargs={"required_role": "business"}),
            **_auth_headers(token),
        ).status_code
        == 200
    )


@pytest.mark.django_db
def test_login_rate_limiting_blocks_brute_force_and_resets_on_success(client, settings):
    settings.SKETU_AUTH_RATE_LIMIT_MAX = 3
    settings.SKETU_AUTH_RATE_LIMIT_WINDOW_SECONDS = 60

    client.post(
        reverse("accounts-signup"),
        data=json.dumps(
            {
                "email": "locked@example.com",
                "password": "CorrectPassword#2026",
                "full_name": "Rate Limited User",
                "role": "worker",
            }
        ),
        content_type="application/json",
    )
    client.logout()

    # 2 failures + 1 success should reset per-identifier counter
    for _ in range(2):
        r = client.post(
            reverse("accounts-login"),
            data=json.dumps({"identifier": "locked@example.com", "password": "BadPassword1"}),
            content_type="application/json",
        )
        assert r.status_code == 401

    ok = client.post(
        reverse("accounts-login"),
        data=json.dumps({"identifier": "locked@example.com", "password": "CorrectPassword#2026"}),
        content_type="application/json",
    )
    assert ok.status_code == 200

    # Now 3 consecutive failures trigger 429 on the 4th attempt
    for _ in range(3):
        r = client.post(
            reverse("accounts-login"),
            data=json.dumps({"identifier": "locked@example.com", "password": "BadPassword1"}),
            content_type="application/json",
        )
        assert r.status_code == 401

    throttled = client.post(
        reverse("accounts-login"),
        data=json.dumps({"identifier": "locked@example.com", "password": "CorrectPassword#2026"}),
        content_type="application/json",
    )
    assert throttled.status_code == 429
    assert "Retry-After" in throttled.headers


@pytest.mark.django_db
def test_signup_rate_limiting_blocks_abuse(client, settings):
    settings.SKETU_SIGNUP_RATE_LIMIT_MAX = 2
    settings.SKETU_AUTH_RATE_LIMIT_WINDOW_SECONDS = 60

    for idx in range(2):
        r = client.post(
            reverse("accounts-signup"),
            data=json.dumps(
                {
                    "email": f"spam{idx}@example.com",
                    "password": "StrongPass#2026",
                    "full_name": f"Spam {idx}",
                    "role": "worker",
                }
            ),
            content_type="application/json",
        )
        assert r.status_code == 201

    blocked = client.post(
        reverse("accounts-signup"),
        data=json.dumps(
            {
                "email": "spam3@example.com",
                "password": "StrongPass#2026",
                "full_name": "Spam 3",
                "role": "worker",
            }
        ),
        content_type="application/json",
    )
    assert blocked.status_code == 429
