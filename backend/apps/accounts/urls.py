from django.urls import path

from .api import (
    CsrfCookieView,
    LoginView,
    LogoutView,
    MeView,
    OnboardingView,
    RoleWorkspaceAccessView,
    SignupView,
    SupportedLanguagesView,
)

urlpatterns = [
    path("csrf/", CsrfCookieView.as_view(), name="accounts-csrf"),
    path("languages/", SupportedLanguagesView.as_view(), name="accounts-languages"),
    path("signup/", SignupView.as_view(), name="accounts-signup"),
    path("login/", LoginView.as_view(), name="accounts-login"),
    path("logout/", LogoutView.as_view(), name="accounts-logout"),
    path("me/", MeView.as_view(), name="accounts-me"),
    path("onboarding/", OnboardingView.as_view(), name="accounts-onboarding"),
    path(
        "workspace/<str:required_role>/",
        RoleWorkspaceAccessView.as_view(),
        name="accounts-role-workspace",
    ),
]
