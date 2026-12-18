export const SUPPORTED_INDIAN_LANGUAGES = [
  { code: "as", name: "Assamese" },
  { code: "bn", name: "Bengali" },
  { code: "brx", name: "Bodo" },
  { code: "doi", name: "Dogri" },
  { code: "gu", name: "Gujarati" },
  { code: "hi", name: "Hindi" },
  { code: "kn", name: "Kannada" },
  { code: "ks", name: "Kashmiri" },
  { code: "kok", name: "Konkani" },
  { code: "mai", name: "Maithili" },
  { code: "ml", name: "Malayalam" },
  { code: "mni", name: "Manipuri" },
  { code: "mr", name: "Marathi" },
  { code: "ne", name: "Nepali" },
  { code: "or", name: "Odia" },
  { code: "pa", name: "Punjabi" },
  { code: "sa", name: "Sanskrit" },
  { code: "sat", name: "Santali" },
  { code: "sd", name: "Sindhi" },
  { code: "ta", name: "Tamil" },
  { code: "te", name: "Telugu" },
  { code: "ur", name: "Urdu" },
];

const LANGUAGE_CODE_SET = new Set(SUPPORTED_INDIAN_LANGUAGES.map((l) => l.code));

export const USER_ROLES = [
  {
    id: "worker",
    label: "Worker",
    subtitle: "Skilled trades, CNC/welding operators, electricians & shift crew",
    requiresOrg: false,
  },
  {
    id: "factory",
    label: "Factory",
    subtitle: "Manufacturing plants & EPC sites hiring KYC-verified teams",
    requiresOrg: true,
  },
  {
    id: "business",
    label: "Business",
    subtitle: "Industrial contractors, staffing partners & site suppliers",
    requiresOrg: true,
  },
];

const ROLE_ID_SET = new Set(USER_ROLES.map((r) => r.id));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{10,15}$/;

export function isSupportedIndianLanguage(code) {
  return typeof code === "string" && LANGUAGE_CODE_SET.has(code);
}

export function isValidRole(role) {
  return typeof role === "string" && ROLE_ID_SET.has(role);
}

export function getRoleMeta(role) {
  return USER_ROLES.find((item) => item.id === role) || null;
}

const ROLE_WORKSPACE_CONFIG = {
  worker: {
    navJobsLabel: "Jobs",
    heroEyebrow: "Worker Workspace",
    heroTitle: "Verified industrial hiring, without the noise.",
    heroSubtitle: "Direct-to-site openings, verified trade profiles, and 22-language support.",
    heroCta: "Explore open roles",
    stat1Label: "Profile viewers",
    stat2Label: "Post impressions",
    workspaceLabel: "Trade Readiness",
    profileAction: "Open to work",
    toolsHeading: "Skill checks",
    toolsItems: null,
  },
  factory: {
    navJobsLabel: "Plant Hiring",
    heroEyebrow: "Factory Operations",
    heroTitle: "Hire KYC-verified trade crews, direct to plant.",
    heroSubtitle: "Run two-stage Bayesian shift matching and dispatch verified workers with zero middlemen.",
    heroCta: "Manage plant openings",
    stat1Label: "Active plant shifts",
    stat2Label: "Verified applicants",
    workspaceLabel: "Plant Facility",
    profileAction: "Manage plant shifts",
    toolsHeading: "Plant Hiring Ops",
    toolsItems: [
      ["KYC Verification Gate", "Require verified workers", "#1f6e4a"],
      ["Bayesian Shift Wave", "Stage 1 & 2 matching", "#3d6b75"],
      ["22-Language Outreach", "Multilingual shift alerts", "#b85d3b"],
    ],
  },
  business: {
    navJobsLabel: "Contracts",
    heroEyebrow: "Business & Contractor Desk",
    heroTitle: "Mobilize vetted contractors & industrial teams.",
    heroSubtitle: "Coordinate site staffing, direct contractor payouts, and verified crew compliance.",
    heroCta: "Browse site contracts",
    stat1Label: "Active site contracts",
    stat2Label: "Partner crew reach",
    workspaceLabel: "Business Entity",
    profileAction: "Manage contracts",
    toolsHeading: "Contractor Ops",
    toolsItems: [
      ["Crew Compliance Check", "Verify Aadhaar & safety", "#1f6e4a"],
      ["Wage-Floor Guardrail", "Compare corridor rates", "#b85d3b"],
      ["Direct Payout Ledger", "Zero agency commission", "#3d6b75"],
    ],
  },
};

export function getRoleWorkspaceConfig(role) {
  return ROLE_WORKSPACE_CONFIG[role] || ROLE_WORKSPACE_CONFIG.worker;
}

export function getLanguageName(code) {
  const match = SUPPORTED_INDIAN_LANGUAGES.find((item) => item.code === code);
  return match ? match.name : code;
}

export function normalizePhone(raw) {
  if (typeof raw !== "string") return "";
  const compact = raw.trim().replace(/[\s\-()]+/g, "");
  if (!PHONE_RE.test(compact)) return "";
  if (compact.length === 10 && !compact.startsWith("+")) {
    return `+91${compact}`;
  }
  return compact;
}

export function validateAuthInput({
  mode = "login",
  identifier = "",
  password = "",
  fullName = "",
  preferredLanguage = "hi",
}) {
  if (typeof identifier !== "string" || !identifier.trim()) {
    return { ok: false, error: "Enter your email address or 10-digit mobile number." };
  }

  const trimmedId = identifier.trim();
  const isEmail = trimmedId.includes("@");
  let email = "";
  let phone = "";

  if (isEmail) {
    if (!EMAIL_RE.test(trimmedId)) {
      return { ok: false, error: "Enter a valid email address." };
    }
    email = trimmedId.toLowerCase();
  } else {
    phone = normalizePhone(trimmedId);
    if (!phone) {
      return { ok: false, error: "Enter a valid email or 10 to 15 digit phone number." };
    }
  }

  if (typeof password !== "string" || password.length < 8) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }
  if (password.length > 128) {
    return { ok: false, error: "Password must be 128 characters or fewer." };
  }

  if (mode === "signup") {
    if (typeof fullName !== "string" || !fullName.trim()) {
      return { ok: false, error: "Full name is required to create an account." };
    }
    if (!isSupportedIndianLanguage(preferredLanguage)) {
      return { ok: false, error: "Select one of the 22 supported Indian languages." };
    }
    const payload = {
      full_name: fullName.trim(),
      password,
      preferred_language: preferredLanguage,
    };
    if (email) payload.email = email;
    if (phone) payload.phone = phone;
    return { ok: true, payload };
  }

  return {
    ok: true,
    payload: {
      identifier: email || phone,
      password,
    },
  };
}

export function validateOnboardingInput({
  role = "",
  fullName = "",
  preferredLanguage = "hi",
  organizationName = "",
  city = "",
  phone = "",
}) {
  if (!isValidRole(role)) {
    return { ok: false, error: "Choose Worker, Factory, or Business to continue." };
  }
  if (typeof fullName !== "string" || !fullName.trim()) {
    return { ok: false, error: "Full name is required." };
  }
  if (!isSupportedIndianLanguage(preferredLanguage)) {
    return { ok: false, error: "Select a valid supported Indian language." };
  }

  const roleMeta = getRoleMeta(role);
  const cleanOrg = typeof organizationName === "string" ? organizationName.trim() : "";
  if (roleMeta?.requiresOrg && !cleanOrg) {
    return {
      ok: false,
      error: `Organization name is required for ${roleMeta.label.toLowerCase()} accounts.`,
    };
  }

  const payload = {
    role,
    full_name: fullName.trim(),
    preferred_language: preferredLanguage,
    organization_name: cleanOrg,
    city: typeof city === "string" ? city.trim() : "",
  };

  if (typeof phone === "string" && phone.trim()) {
    const normalized = normalizePhone(phone);
    if (!normalized) {
      return { ok: false, error: "Enter a valid 10 to 15 digit mobile number." };
    }
    payload.phone = normalized;
  }

  return { ok: true, payload };
}

function getApiBase() {
  try {
    return (import.meta.env?.VITE_API_BASE_URL || "").replace(/\/$/, "");
  } catch {
    return "";
  }
}

function readCookie(name) {
  if (typeof document === "undefined" || !document.cookie) return "";
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return "";
}

async function apiRequest(path, { method = "GET", body, token } = {}) {
  const url = `${getApiBase()}${path}`;
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (method !== "GET" && method !== "HEAD") {
    const csrf = readCookie("csrftoken");
    if (csrf) {
      headers["X-CSRFToken"] = csrf;
    }
  }

  try {
    const resp = await fetch(url, {
      method,
      headers,
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const contentType = resp.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return {
        ok: false,
        status: resp.status,
        unreachable: resp.status === 404 || resp.status >= 502,
        error: "Auth API is unavailable in static preview mode.",
      };
    }
    const data = await resp.json();
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        unreachable: false,
        error: data?.error || "Request failed.",
      };
    }
    return { ok: true, status: resp.status, data };
  } catch {
    return {
      ok: false,
      status: 0,
      unreachable: true,
      error: "Unable to reach authentication server.",
    };
  }
}

export function signupAccount(payload) {
  return apiRequest("/api/accounts/signup/", { method: "POST", body: payload });
}

export function loginAccount(payload) {
  return apiRequest("/api/accounts/login/", { method: "POST", body: payload });
}

export function submitOnboarding(payload, token) {
  return apiRequest("/api/accounts/onboarding/", {
    method: "POST",
    body: payload,
    token,
  });
}

export function fetchCurrentAccount(token) {
  return apiRequest("/api/accounts/me/", { method: "GET", token });
}

export function logoutAccount(token) {
  return apiRequest("/api/accounts/logout/", { method: "POST", token });
}
