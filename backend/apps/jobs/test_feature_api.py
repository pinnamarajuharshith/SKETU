import json
import time

import pytest
from django.conf import settings
from django.urls import reverse

from apps.jobs.api import compute_webhook_signature
from apps.jobs.models import JobPosting, WorkerProfile


@pytest.mark.django_db
def test_telephony_webhook_feature_flag_disabled(client, settings):
    settings.SKETU_ENABLE_TELEPHONY_WEBHOOK = False
    payload = json.dumps({"phone": "+919999000001", "is_available_now": True}).encode("utf-8")
    ts = str(int(time.time()))
    sig = compute_webhook_signature(settings.SECRET_KEY, ts, payload)

    response = client.post(
        reverse("telephony-webhook"),
        data=payload,
        content_type="application/json",
        HTTP_X_SKETU_TIMESTAMP=ts,
        HTTP_X_SKETU_SIGNATURE=sig,
    )
    assert response.status_code == 503
    assert "disabled" in response.json()["error"].lower()


@pytest.mark.django_db
def test_telephony_webhook_malformed_json_returns_400(client, settings):
    settings.SKETU_ENABLE_TELEPHONY_WEBHOOK = True
    raw_body = b"{not-valid-json"
    ts = str(int(time.time()))
    sig = compute_webhook_signature(settings.SECRET_KEY, ts, raw_body)

    response = client.post(
        reverse("telephony-webhook"),
        data=raw_body,
        content_type="application/json",
        HTTP_X_SKETU_TIMESTAMP=ts,
        HTTP_X_SKETU_SIGNATURE=sig,
    )
    assert response.status_code == 400
    assert "error" in response.json()


@pytest.mark.django_db
def test_employer_can_fetch_own_job_matches(client):
    WorkerProfile.objects.create(
        phone="+919999000010",
        full_name="Ramesh Kumar",
        preferred_language="hi",
        daily_wage_expectation_inr=700,
        experience_years=3.0,
        kyc_status="verified",
        is_available_now=True,
    )
    job = JobPosting.objects.create(
        employer_phone="+918888000001",
        title="CNC Operator",
        language="hi",
        min_daily_wage_inr=700,
        min_experience_years=2.0,
        require_verified_kyc=True,
    )

    response = client.get(
        reverse("job-matches", kwargs={"job_id": job.id}),
        HTTP_X_SKETU_ROLE="employer",
        HTTP_X_SKETU_EMPLOYER_PHONE="+918888000001",
    )
    assert response.status_code == 200
    data = response.json()
    assert data["job_id"] == job.id
    assert len(data["matches"]) == 1
    assert 0.0 <= data["matches"][0]["stage1_prior"] <= 1.0
    assert 0.0 <= data["matches"][0]["stage2_posterior"] <= 1.0
