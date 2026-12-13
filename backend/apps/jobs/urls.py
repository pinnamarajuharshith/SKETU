from django.urls import path

from .api import list_job_matches, telephony_webhook, update_worker_profile

urlpatterns = [
    path("telephony/webhook/", telephony_webhook, name="telephony-webhook"),
    path("workers/<str:phone>/", update_worker_profile, name="worker-update"),
    path("<int:job_id>/matches/", list_job_matches, name="job-matches"),
]
