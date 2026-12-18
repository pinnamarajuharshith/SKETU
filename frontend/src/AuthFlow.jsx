import { useState } from "react";
import {
  SUPPORTED_INDIAN_LANGUAGES,
  USER_ROLES,
  getRoleMeta,
  loginAccount,
  signupAccount,
  submitOnboarding,
  validateAuthInput,
  validateOnboardingInput,
} from "./auth.js";
import { me as defaultMe } from "./data.js";
import { Ic } from "./ui.jsx";

export function normalizeUserForUi(apiUser) {
  const role = apiUser.role || null;
  const roleMeta = getRoleMeta(role);
  const fullName = apiUser.full_name || apiUser.name || "Sketu Member";
  const subtitleParts = [
    roleMeta ? roleMeta.label : "Member",
    apiUser.organization_name || null,
    apiUser.city || null,
  ].filter(Boolean);

  return {
    ...defaultMe,
    ...apiUser,
    name: fullName,
    full_name: fullName,
    title: apiUser.title || subtitleParts.join(" · "),
  };
}

export function AuthPage({ initialMode = "login", onBack, onSuccess, dark, setDark }) {
  const [mode, setMode] = useState(initialMode);
  const [fullName, setFullName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("hi");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const check = validateAuthInput({
      mode,
      identifier,
      password,
      fullName,
      preferredLanguage,
    });
    if (!check.ok) {
      setErr(check.error);
      return;
    }

    setErr("");
    setBusy(true);
    const res =
      mode === "signup"
        ? await signupAccount(check.payload)
        : await loginAccount(check.payload);
    setBusy(false);

    if (res.ok) {
      onSuccess({
        user: normalizeUserForUi(res.data.user),
        token: res.data.token,
      });
      return;
    }

    setErr(res.error || "Authentication failed.");
  };

  return (
    <>
      <header className="nav">
        <div className="nav-in">
          <div className="logo" onClick={onBack}>
            Sketu<i className="logo-dot" />
          </div>
          <div style={{ marginLeft: "auto", display: "flex", gap: 10, alignItems: "center" }}>
            <button
              className="icon-pill"
              onClick={() => setDark(!dark)}
              aria-label="Toggle theme"
            >
              <Ic n={dark ? "sun" : "moon"} s={16} />
            </button>
            <button className="btn-o" onClick={onBack}>
              Back to home
            </button>
          </div>
        </div>
      </header>

      <main className="wrap">
        <div className="auth-wrap">
          <div className="stage-tabs" style={{ marginBottom: 18 }}>
            <button
              type="button"
              className={mode === "login" ? "on" : ""}
              onClick={() => {
                setMode("login");
                setErr("");
              }}
            >
              Log in
            </button>
            <button
              type="button"
              className={mode === "signup" ? "on" : ""}
              onClick={() => {
                setMode("signup");
                setErr("");
              }}
            >
              Create account
            </button>
          </div>
          <h2>{mode === "login" ? "Welcome back." : "Join Sketu."}</h2>
          <p className="muted sm">
            {mode === "login"
              ? "Sign in with your email or mobile number."
              : "Create your account, then select Worker, Factory, or Business role."}
          </p>

          <form onSubmit={submit}>
            {mode === "signup" && (
              <>
                <label className="fld">
                  Full name
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Suresh Rao"
                    autoComplete="name"
                  />
                </label>
                <label className="fld">
                  Preferred language (22 Indian languages)
                  <select
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value)}
                  >
                    {SUPPORTED_INDIAN_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.name} ({lang.code})
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <label className="fld">
              Email or mobile number
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@domain.com or +919876543210"
                autoComplete="username"
              />
            </label>
            <label className="fld">
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
              />
            </label>
            {err && (
              <p className="sm errt" role="alert">
                {err}
              </p>
            )}
            <button
              type="submit"
              className="btn full gap"
              disabled={busy}
              style={{ marginTop: 18 }}
            >
              {busy
                ? "Please wait..."
                : mode === "login"
                  ? "Sign in"
                  : "Continue to role setup"}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}

export function OnboardingPage({
  user,
  token,
  onComplete,
  onLogout,
  dark,
  setDark,
}) {
  const [role, setRole] = useState(user.role || "worker");
  const [fullName, setFullName] = useState(user.full_name || user.name || "");
  const [preferredLanguage, setPreferredLanguage] = useState(
    user.preferred_language || "hi"
  );
  const [organizationName, setOrganizationName] = useState(
    user.organization_name || ""
  );
  const [city, setCity] = useState(user.city || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedRoleMeta = getRoleMeta(role);

  const submit = async (e) => {
    e.preventDefault();
    const check = validateOnboardingInput({
      role,
      fullName,
      preferredLanguage,
      organizationName,
      city,
      phone,
    });
    if (!check.ok) {
      setErr(check.error);
      return;
    }

    setErr("");
    setBusy(true);
    const res = await submitOnboarding(check.payload, token);
    setBusy(false);

    if (res.ok) {
      onComplete(normalizeUserForUi(res.data.user));
      return;
    }

    setErr(res.error || "Unable to complete onboarding.");
  };

  return (
    <>
      <header className="nav">
        <div className="nav-in">
          <div className="logo">
            Sketu<i className="logo-dot" />
          </div>
          <div style={{ marginLeft: "auto", display: "flex", gap: 10, alignItems: "center" }}>
            <button
              className="icon-pill"
              onClick={() => setDark(!dark)}
              aria-label="Toggle theme"
            >
              <Ic n={dark ? "sun" : "moon"} s={16} />
            </button>
            <button className="btn-o" onClick={onLogout}>
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="wrap">
        <div className="auth-wrap" style={{ maxWidth: 560 }}>
          <p className="eyebrow">Step 2 of 2 · Role Onboarding</p>
          <h2>How will you use Sketu?</h2>
          <p className="muted sm">
            Role selection locks your workspace permissions once completed.
          </p>

          <form onSubmit={submit}>
            <div className="role-grid" role="radiogroup" aria-label="Account role">
              {USER_ROLES.map((item) => {
                const lockedOut = Boolean(user.role) && user.role !== item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={role === item.id}
                    disabled={lockedOut}
                    className={role === item.id ? "role-card on" : "role-card"}
                    onClick={() => {
                      setRole(item.id);
                      setErr("");
                    }}
                  >
                    <strong>{item.label}</strong>
                    <span className="muted xs">{item.subtitle}</span>
                  </button>
                );
              })}
            </div>

            <label className="fld">
              Full name
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
              />
            </label>

            {selectedRoleMeta?.requiresOrg && (
              <label className="fld">
                {selectedRoleMeta.label} / Organization name
                <input
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="e.g. Deccan Precision Works"
                />
              </label>
            )}

            <div className="row" style={{ gap: 12 }}>
              <label className="fld grow">
                Preferred language
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                >
                  {SUPPORTED_INDIAN_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name} ({lang.code})
                    </option>
                  ))}
                </select>
              </label>

              <label className="fld grow">
                City / Industrial hub
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Hyderabad"
                />
              </label>
            </div>

            {!user.phone && (
              <label className="fld">
                Mobile number (optional)
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919876543210"
                />
              </label>
            )}

            {err && (
              <p className="sm errt" role="alert">
                {err}
              </p>
            )}

            <button
              type="submit"
              className="btn full gap"
              disabled={busy}
              style={{ marginTop: 18 }}
            >
              {busy ? "Saving..." : `Complete ${selectedRoleMeta?.label || ""} onboarding`}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}
