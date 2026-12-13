from django.core.exceptions import ValidationError
from django.db import models

SUPPORTED_INDIAN_LANGUAGES = frozenset(
    {
        "as",   # Assamese
        "bn",   # Bengali
        "brx",  # Bodo
        "doi",  # Dogri
        "gu",   # Gujarati
        "hi",   # Hindi
        "kn",   # Kannada
        "ks",   # Kashmiri
        "kok",  # Konkani
        "mai",  # Maithili
        "ml",   # Malayalam
        "mni",  # Manipuri
        "mr",   # Marathi
        "ne",   # Nepali
        "or",   # Odia
        "pa",   # Punjabi
        "sa",   # Sanskrit
        "sat",  # Santali
        "sd",   # Sindhi
        "ta",   # Tamil
        "te",   # Telugu
        "ur",   # Urdu
    }
)


def validate_indian_language(code: str) -> str:
    """Validate that the language code is one of the 22 supported Indian languages."""
    if not isinstance(code, str) or code not in SUPPORTED_INDIAN_LANGUAGES:
        raise ValidationError(f"Unsupported Indian language code: {code!r}")
    return code


class WorkerProfile(models.Model):
    KYC_STATUS_CHOICES = [
        ("unverified", "Unverified"),
        ("pending", "Pending"),
        ("verified", "Verified"),
        ("rejected", "Rejected"),
    ]

    phone = models.CharField(max_length=20, unique=True)
    full_name = models.CharField(max_length=120)
    preferred_language = models.CharField(
        max_length=10,
        default="hi",
        validators=[validate_indian_language],
    )
    daily_wage_expectation_inr = models.PositiveIntegerField(default=600)
    experience_years = models.FloatField(default=0.0)
    no_show_count = models.PositiveIntegerField(default=0)
    kyc_status = models.CharField(
        max_length=20,
        choices=KYC_STATUS_CHOICES,
        default="unverified",
    )
    is_available_now = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"{self.full_name} ({self.phone})"


class JobPosting(models.Model):
    employer_phone = models.CharField(max_length=20, db_index=True)
    title = models.CharField(max_length=150)
    language = models.CharField(
        max_length=10,
        default="hi",
        validators=[validate_indian_language],
    )
    min_daily_wage_inr = models.PositiveIntegerField(default=500)
    min_experience_years = models.FloatField(default=0.0)
    require_verified_kyc = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"{self.title} ({self.employer_phone})"
