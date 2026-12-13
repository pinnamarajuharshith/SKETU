import hashlib
import hmac
import json
import math
import os
import time
from typing import Any

from django.conf import settings
from django.core.exceptions import ValidationError
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .models import (
    SUPPORTED_INDIAN_LANGUAGES,
    JobPosting,
    WorkerProfile,
    validate_indian_language,
)

MAX_CLOCK_SKEW_SECONDS = 300
MIN_DAILY_WAGE_INR = 100
MAX_DAILY_WAGE_INR = 50000
WORKER_UPDATE_ALLOWED_FIELDS = frozenset(
    {
        "full_name",
        "preferred_language",
        "daily_wage_expectation_inr",
        "experience_years",
        "is_available_now",
    }
)


def is_telephony_webhook_enabled() -> bool:
    """Return whether the telephony webhook feature flag is enabled."""
    flag = getattr(settings, "SKETU_ENABLE_TELEPHONY_WEBHOOK", None)
    if flag is not None:
        return bool(flag)
    return os.environ.get("SKETU_ENABLE_TELEPHONY_WEBHOOK", "True") == "True"


def _clamp_probability(value: float) -> float:
    if not math.isfinite(value):
        return 0.0
    return max(0.0, min(1.0, float(value)))


def compute_stage1_prior(worker: WorkerProfile, job: JobPosting) -> float:
    """Compute bounded Stage 1 prior match probability in [0.0, 1.0]."""
    job_wage = max(float(job.min_daily_wage_inr or 0), 0.0)
    worker_wage = max(float(worker.daily_wage_expectation_inr or 0), 0.0)

    if job_wage <= 0.0:
        wage_score = 1.0 if worker_wage <= 0.0 else 0.5
    elif worker_wage <= job_wage:
        wage_score = 1.0
    else:
        wage_score = job_wage / worker_wage

    min_exp = max(float(job.min_experience_years or 0.0), 0.0)
    worker_exp = max(float(worker.experience_years or 0.0), 0.0)
    if min_exp <= 0.0:
        exp_score = 1.0
    else:
        exp_score = min(1.0, worker_exp / min_exp)

    no_shows = max(int(worker.no_show_count or 0), 0)
    reliability_score = math.exp(-0.35 * min(no_shows, 100))

    prior = 0.4 * wage_score + 0.35 * exp_score + 0.25 * reliability_score
    return _clamp_probability(prior)


def compute_stage2_posterior(
    prior: float,
    worker: WorkerProfile,
    job: JobPosting,
) -> float:
    """Update Stage 1 prior with live signals into a Stage 2 posterior in [0.0, 1.0]."""
    bounded_prior = _clamp_probability(prior)
    eps = 1e-6
    p = max(eps, min(1.0 - eps, bounded_prior))
    odds = p / (1.0 - p)

    # Likelihood multipliers
    if worker.is_available_now:
        odds *= 1.6
    else:
        odds *= 0.6

    if worker.preferred_language == job.language:
        odds *= 1.35
    else:
        odds *= 0.85

    if worker.kyc_status == "verified":
        odds *= 1.4
    else:
        odds *= 0.5

    no_shows = max(int(worker.no_show_count or 0), 0)
    if no_shows > 0:
        odds *= math.exp(-0.25 * min(no_shows, 100))

    if not math.isfinite(odds):
        return 1.0
    posterior = odds / (1.0 + odds)
    return _clamp_probability(posterior)


def compute_webhook_signature(secret: str, timestamp: int | str, raw_body: bytes) -> str:
    """Compute expected HMAC-SHA256 hex signature for a webhook payload."""
    msg = f"{timestamp}.".encode("utf-8") + raw_body
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def verify_webhook_request(request) -> tuple[bool, str, int]:
    """Verify timestamp replay window and HMAC-SHA256 signature."""
    ts_header = request.headers.get("X-SKETU-TIMESTAMP")
    sig_header = request.headers.get("X-SKETU-SIGNATURE")

    if not ts_header or not sig_header:
        return False, "Missing signature or timestamp header.", 401

    try:
        timestamp = int(ts_header)
    except (TypeError, ValueError):
        return False, "Invalid X-SKETU-TIMESTAMP header.", 401

    now = int(time.time())
    if abs(now - timestamp) > MAX_CLOCK_SKEW_SECONDS:
        return False, "Webhook timestamp outside allowed replay window.", 401

    secret = getattr(settings, "SKETU_WEBHOOK_SECRET", settings.SECRET_KEY)
    expected_sig = compute_webhook_signature(secret, timestamp, request.body)
    if not hmac.compare_digest(expected_sig, sig_header):
        return False, "Invalid X-SKETU-SIGNATURE header.", 403

    return True, "", 200


def _parse_json_body(request) -> dict[str, Any]:
    try:
        payload = json.loads(request.body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValidationError("Malformed JSON payload.") from exc
    if not isinstance(payload, dict):
        raise ValidationError("JSON payload must be an object.")
    return payload


@csrf_exempt
@require_POST
def telephony_webhook(request):
    """Receive signed telephony availability updates with crash containment."""
    if not is_telephony_webhook_enabled():
        return JsonResponse({"error": "Telephony webhook is disabled."}, status=503)

    try:
        ok, error_msg, status_code = verify_webhook_request(request)
        if not ok:
            return JsonResponse({"error": error_msg}, status=status_code)

        payload = _parse_json_body(request)
        allowed_keys = {"phone", "is_available_now"}
        extra_keys = set(payload.keys()) - allowed_keys
        if extra_keys:
            return JsonResponse(
                {"error": f"Unexpected fields: {sorted(extra_keys)}"},
                status=400,
            )

        phone = payload.get("phone")
        is_available_now = payload.get("is_available_now")

        if not isinstance(phone, str) or not phone.strip():
            return JsonResponse({"error": "Invalid phone number."}, status=400)
        if not isinstance(is_available_now, bool):
            return JsonResponse(
                {"error": "is_available_now must be a JSON boolean."},
                status=400,
            )

        worker = WorkerProfile.objects.filter(phone=phone).first()
        if worker is None:
            return JsonResponse({"error": "Worker not found."}, status=404)

        worker.is_available_now = is_available_now
        worker.save(update_fields=["is_available_now", "updated_at"])

        return JsonResponse(
            {
                "status": "updated",
                "phone": worker.phone,
                "is_available_now": worker.is_available_now,
            },
            status=200,
        )
    except ValidationError as exc:
        return JsonResponse({"error": str(exc)}, status=400)
    except Exception:
        return JsonResponse({"error": "Internal server error."}, status=500)


@csrf_exempt
@require_POST
def update_worker_profile(request, phone: str):
    """Update allowlisted worker profile fields with strict type and range checks."""
    try:
        payload = _parse_json_body(request)
        extra_keys = set(payload.keys()) - WORKER_UPDATE_ALLOWED_FIELDS
        if extra_keys:
            return JsonResponse(
                {"error": f"Forbidden or unlisted fields: {sorted(extra_keys)}"},
                status=400,
            )

        worker = WorkerProfile.objects.filter(phone=phone).first()
        if worker is None:
            return JsonResponse({"error": "Worker not found."}, status=404)

        if "preferred_language" in payload:
            validate_indian_language(payload["preferred_language"])
            worker.preferred_language = payload["preferred_language"]

        if "daily_wage_expectation_inr" in payload:
            wage = payload["daily_wage_expectation_inr"]
            if isinstance(wage, bool) or not isinstance(wage, int):
                return JsonResponse(
                    {"error": "daily_wage_expectation_inr must be an integer."},
                    status=400,
                )
            if wage < MIN_DAILY_WAGE_INR or wage > MAX_DAILY_WAGE_INR:
                return JsonResponse(
                    {
                        "error": (
                            f"daily_wage_expectation_inr must be between "
                            f"{MIN_DAILY_WAGE_INR} and {MAX_DAILY_WAGE_INR}."
                        )
                    },
                    status=400,
                )
            worker.daily_wage_expectation_inr = wage

        if "is_available_now" in payload:
            avail = payload["is_available_now"]
            if not isinstance(avail, bool):
                return JsonResponse(
                    {"error": "is_available_now must be a JSON boolean."},
                    status=400,
                )
            worker.is_available_now = avail

        if "experience_years" in payload:
            exp = payload["experience_years"]
            if isinstance(exp, bool) or not isinstance(exp, (int, float)):
                return JsonResponse(
                    {"error": "experience_years must be a number."},
                    status=400,
                )
            if exp < 0 or exp > 60 or not math.isfinite(exp):
                return JsonResponse(
                    {"error": "experience_years out of range."},
                    status=400,
                )
            worker.experience_years = float(exp)

        if "full_name" in payload:
            name = payload["full_name"]
            if not isinstance(name, str) or not name.strip():
                return JsonResponse({"error": "Invalid full_name."}, status=400)
            worker.full_name = name.strip()

        worker.save()
        return JsonResponse(
            {
                "phone": worker.phone,
                "preferred_language": worker.preferred_language,
                "daily_wage_expectation_inr": worker.daily_wage_expectation_inr,
                "is_available_now": worker.is_available_now,
            },
            status=200,
        )
    except ValidationError as exc:
        return JsonResponse({"error": str(exc)}, status=400)
    except Exception:
        return JsonResponse({"error": "Internal server error."}, status=500)


@require_GET
def list_job_matches(request, job_id: int):
    """Return ranked worker matches for an employer's job posting."""
    try:
        role = request.headers.get("X-SKETU-ROLE")
        worker_header = request.headers.get("X-SKETU-WORKER-PHONE")
        employer_phone = request.headers.get("X-SKETU-EMPLOYER-PHONE")

        if worker_header or role != "employer" or not employer_phone:
            return JsonResponse({"error": "Forbidden."}, status=403)

        job = JobPosting.objects.filter(id=job_id).first()
        if job is None:
            return JsonResponse({"error": "Job not found."}, status=404)

        if job.employer_phone != employer_phone:
            return JsonResponse({"error": "Forbidden."}, status=403)

        workers = WorkerProfile.objects.all()
        if job.require_verified_kyc:
            workers = workers.filter(kyc_status="verified")

        matches = []
        for worker in workers:
            prior = compute_stage1_prior(worker, job)
            posterior = compute_stage2_posterior(prior, worker, job)
            matches.append(
                {
                    "worker_id": worker.id,
                    "phone": worker.phone,
                    "full_name": worker.full_name,
                    "kyc_status": worker.kyc_status,
                    "stage1_prior": round(prior, 6),
                    "stage2_posterior": round(posterior, 6),
                }
            )

        matches.sort(key=lambda item: item["stage2_posterior"], reverse=True)
        return JsonResponse({"job_id": job.id, "matches": matches}, status=200)
    except Exception:
        return JsonResponse({"error": "Internal server error."}, status=500)
