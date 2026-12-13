from django.db import migrations, models
import apps.jobs.models


class Migration(migrations.Migration):

    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="JobPosting",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("employer_phone", models.CharField(db_index=True, max_length=20)),
                ("title", models.CharField(max_length=150)),
                (
                    "language",
                    models.CharField(
                        default="hi",
                        max_length=10,
                        validators=[apps.jobs.models.validate_indian_language],
                    ),
                ),
                ("min_daily_wage_inr", models.PositiveIntegerField(default=500)),
                ("min_experience_years", models.FloatField(default=0.0)),
                ("require_verified_kyc", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
        ),
        migrations.CreateModel(
            name="WorkerProfile",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("phone", models.CharField(max_length=20, unique=True)),
                ("full_name", models.CharField(max_length=120)),
                (
                    "preferred_language",
                    models.CharField(
                        default="hi",
                        max_length=10,
                        validators=[apps.jobs.models.validate_indian_language],
                    ),
                ),
                (
                    "daily_wage_expectation_inr",
                    models.PositiveIntegerField(default=600),
                ),
                ("experience_years", models.FloatField(default=0.0)),
                ("no_show_count", models.PositiveIntegerField(default=0)),
                (
                    "kyc_status",
                    models.CharField(
                        choices=[
                            ("unverified", "Unverified"),
                            ("pending", "Pending"),
                            ("verified", "Verified"),
                            ("rejected", "Rejected"),
                        ],
                        default="unverified",
                        max_length=20,
                    ),
                ),
                ("is_available_now", models.BooleanField(default=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
        ),
    ]
