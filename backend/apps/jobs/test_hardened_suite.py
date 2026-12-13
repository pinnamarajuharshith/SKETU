import json
import math
import time

import pytest
from django.core.exceptions import ValidationError
from django.urls import reverse

from apps.jobs.api import (
    compute_stage1_prior,
    compute_stage2_posterior,
    compute_webhook_signature,
)
from apps.jobs.models import (
    SUPPORTED_INDIAN_LANGUAGES,
    JobPosting,
    WorkerProfile,
    validate_indian_language,
)


def test_all_22_indian_languages_supported():
    assert len(SUPPORTED_INDIAN_LANGUAGES) == 22
    for code in SUPPORTED_INDIAN_LANGUAGES:
        assert validate_indian_language(code) == code


@pytest.mark.parametrize("bad_code", ["", "en", "xx", "fr", "123", None])
def test_invalid_indian_languages_raise_validation_error(bad_code):
    with pytest.raises(ValidationError):
        validate_indian_language(bad_code)


@pytest.mark.parametrize(
    "wage,no_shows,min_exp",
    [
        (0, 0, 0.0),
        (0, 1000, 50.0),
        (1, 500, 100.0),
        (100000, 0, 0.0),
    ],
)
def test_bayesian_matching_invariants_on_extreme_inputs(wage, no_shows, min_exp):
    worker = WorkerProfile(
        phone="+919900000001",
        full_name="Extreme Case Worker",
        preferred_language="hi",
        daily_wage_expectation_inr=700,
        experience_years=2.0,
        no_show_count=no_shows,
        kyc_status="verified",
        is_available_now=True,
    )
    job = JobPosting(
        employer_phone="+918800000001",
        title="Welder",
        language="hi",
        min_daily_wage_inr=wage,
        min_experience_years=min_exp,
        require_verified_kyc=True,
    )

    prior = compute_stage1_prior(worker, job)
    posterior = compute_stage2_posterior(prior, worker, job)

    assert math.isfinite(prior)
    assert 0.0 <= prior <= 1.0
    assert math.isfinite(posterior)
    assert 0.0 <= posterior <= 1.0


@pytest.mark.django_db
def test_valid_signed_webhook_updates_only_target_worker(client, settings):
    settings.SKETU_ENABLE_TELEPHONY_WEBHOOK = True
    target = WorkerProfile.objects.create(
        phone="+919911111111",
        full_name="Target Worker",
        is_available_now=False,
    )
    other = WorkerProfile.objects.create(
        phone="+919922222222",
        full_name="Other Worker",
        is_available_now=False,
    )

    payload = json.dumps({"phone": target.phone, "is_available_now": True}).encode("utf-8")
    ts = str(int(time.time()))
    sig = compute_webhook_signature(settings.SECRET_KEY, ts, payload)

    response = client.post(
        reverse("telephony-webhook"),
        data=payload,
        content_type="application/json",
        HTTP_X_SKETU_TIMESTAMP=ts,
        HTTP_X_SKETU_SIGNATURE=sig,
    )
    assert response.status_code == 200

    target.refresh_from_db()
    other.refresh_from_db()
    assert target.is_available_now is True
    assert other.is_available_now is False


@pytest.mark.django_db
@pytest.mark.parametrize(
    "ts_offset,forged_sig,expected_status",
    [
        (-301, False, 401),       # Stale (>300s old)
        (301, False, 401),        # Future (>300s ahead)
        ("not-an-int", False, 401),
        (0, True, 403),           # Forged signature
    ],
)
def test_webhook_replay_clock_skew_and_signature_rejection(
    client, settings, ts_offset, forged_sig, expected_status
):
    settings.SKETU_ENABLE_TELEPHONY_WEBHOOK = True
    WorkerProfile.objects.create(
        phone="+919933333333",
        full_name="Replay Test Worker",
        is_available_now=False,
    )
    payload = json.dumps({"phone": "+919933333333", "is_available_now": True}).encode("utf-8")
    ts = (
        ts_offset
        if isinstance(ts_offset, str)
        else str(int(time.time()) + ts_offset)
    )
    sig = (
        "0" * 64
        if forged_sig
        else compute_webhook_signature(settings.SECRET_KEY, ts, payload)
    )

    response = client.post(
        reverse("telephony-webhook"),
        data=payload,
        content_type="application/json",
        HTTP_X_SKETU_TIMESTAMP=ts,
        HTTP_X_SKETU_SIGNATURE=sig,
    )
    assert response.status_code == expected_status


@pytest.mark.django_db
def test_cross_role_and_idor_bola_blocked_on_job_matches(client):
    job = JobPosting.objects.create(
        employer_phone="+918811111111",
        title="Fitter",
        language="hi",
        min_daily_wage_inr=650,
    )

    # Worker phone header must be rejected
    worker_resp = client.get(
        reverse("job-matches", kwargs={"job_id": job.id}),
        HTTP_X_SKETU_ROLE="employer",
        HTTP_X_SKETU_EMPLOYER_PHONE="+918811111111",
        HTTP_X_SKETU_WORKER_PHONE="+919911111111",
    )
    assert worker_resp.status_code == 403

    # Different employer must be rejected
    other_employer_resp = client.get(
        reverse("job-matches", kwargs={"job_id": job.id}),
        HTTP_X_SKETU_ROLE="employer",
        HTTP_X_SKETU_EMPLOYER_PHONE="+918822222222",
    )
    assert other_employer_resp.status_code == 403


@pytest.mark.django_db
def test_kyc_status_gating_excludes_non_verified_workers(client):
    verified = WorkerProfile.objects.create(
        phone="+919944444401",
        full_name="Verified Worker",
        kyc_status="verified",
    )
    for idx, status in enumerate(["unverified", "pending", "rejected"], start=2):
        WorkerProfile.objects.create(
            phone=f"+91994444440{idx}",
            full_name=f"{status.title()} Worker",
            kyc_status=status,
        )

    job = JobPosting.objects.create(
        employer_phone="+918833333333",
        title="Electrician",
        require_verified_kyc=True,
    )

    response = client.get(
        reverse("job-matches", kwargs={"job_id": job.id}),
        HTTP_X_SKETU_ROLE="employer",
        HTTP_X_SKETU_EMPLOYER_PHONE="+918833333333",
    )
    assert response.status_code == 200
    phones = [item["phone"] for item in response.json()["matches"]]
    assert phones == [verified.phone]


@pytest.mark.django_db
def test_type_confusion_and_mass_assignment_blocked(client, settings):
    settings.SKETU_ENABLE_TELEPHONY_WEBHOOK = True
    worker = WorkerProfile.objects.create(
        phone="+919955555555",
        full_name="Hardened Worker",
        kyc_status="unverified",
        daily_wage_expectation_inr=600,
        is_available_now=True,
    )

    # 1. String boolean "false" rejected on telephony webhook
    bad_bool_payload = json.dumps(
        {"phone": worker.phone, "is_available_now": "false"}
    ).encode("utf-8")
    ts = str(int(time.time()))
    sig = compute_webhook_signature(settings.SECRET_KEY, ts, bad_bool_payload)
    webhook_resp = client.post(
        reverse("telephony-webhook"),
        data=bad_bool_payload,
        content_type="application/json",
        HTTP_X_SKETU_TIMESTAMP=ts,
        HTTP_X_SKETU_SIGNATURE=sig,
    )
    assert webhook_resp.status_code == 400

    # 2. String boolean "false" rejected on worker profile update
    resp_bool = client.post(
        reverse("worker-update", kwargs={"phone": worker.phone}),
        data=json.dumps({"is_available_now": "false"}),
        content_type="application/json",
    )
    assert resp_bool.status_code == 400

    # 3. Out-of-range wage rejected
    resp_wage = client.post(
        reverse("worker-update", kwargs={"phone": worker.phone}),
        data=json.dumps({"daily_wage_expectation_inr": 9999999}),
        content_type="application/json",
    )
    assert resp_wage.status_code == 400

    # 4. Mass assignment of read-only/unlisted fields blocked
    resp_mass = client.post(
        reverse("worker-update", kwargs={"phone": worker.phone}),
        data=json.dumps({"kyc_status": "verified", "no_show_count": 0}),
        content_type="application/json",
    )
    assert resp_mass.status_code == 400
    worker.refresh_from_db()
    assert worker.kyc_status == "unverified"
