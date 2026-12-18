# SKETU — AI Coding Agent Task File

This file defines the ordered engineering tasks for AI coding agents implementing the full **SKETU** platform ([FEATURES.md](FEATURES.md)).

## Global Guardrails (Mandatory for Every Task)
1. **Branching & PRs**: Never commit directly to `main`. Create a feature branch off `origin/main` (`feat/<task-id>-<slug>`), link the matching GitHub issue (`Closes #<issue-number>`), and open a PR.
2. **Required CI Checks**: Every PR must pass:
   - `Functional & Security Tests (GitHub Runner)`: `bandit -r apps -ll`, `pip-audit -r requirements.txt`, `python manage.py check --deploy`, `python manage.py makemigrations --check --dry-run`, `python -m pytest -v`
   - `Next.js 16 Build, Test & Typecheck`: `npm ci`, `npm test`, `npm run build`
   - `Secret Scan`, `Dependency Review`, `CodeQL (python & javascript-typescript)`, `Vercel`
3. **Security & Data Invariants**:
   - Never commit `.env` files, API keys, or secrets (see [SECURITY.md](SECURITY.md)).
   - Enforce `SUPPORTED_INDIAN_LANGUAGES` (22 codes) on all user-facing text/language selectors.
   - Enforce strict role/ownership checks (prevent IDOR/BOLA), `require_verified_kyc` gating, strict JSON type checks, and allowlisted serializers/fields.
   - Every Django model change must include committed migrations (`makemigrations --check --dry-run` must pass).

---

## Phase 1 — Profiles, Identity & Verification (`backend/apps/accounts/`, `frontend/src/`)

- [ ] **TASK-01: Auth & Role-Based Onboarding**
  - **Scope**: Signup, login, and role onboarding (`worker`, `factory`, `business`) with session/token auth.
  - **Tests**: Unit + API tests for valid/invalid credentials, role enforcement, and rate-limited auth.
- [ ] **TASK-02: Worker & Factory Profiles**
  - **Scope**: Dedicated Worker and Factory profile models, REST endpoints, and UI views (`/profile`, `/worker`, `/factory`, `/business`).
  - **Tests**: Cross-role write protection (IDOR) and profile serialization tests.
- [ ] **TASK-03: Aadhaar e-KYC & Reliability Trust Score**
  - **Scope**: Aadhaar verification workflow (`/aadhaar-verification`) updating `kyc_status` (`unverified`, `pending`, `verified`, `rejected`) and shift-history Reliability Trust Score (`P(show | history)`).
  - **Tests**: KYC gating tests ensuring non-verified workers are excluded from verified-only job waves.
- [ ] **TASK-04: Work Experience Timeline, Certifications & Endorsements**
  - **Scope**: Structured factory tenure (factory, trade, shift, dates, supervisor verification), ITI/NCVT/welding/CNC/safety certificate uploads, and peer/supervisor endorsements + recommendations.
  - **Tests**: File size/MIME validation and supervisor-verification authorization tests.
- [ ] **TASK-05: Shareable Public Profiles, PDF Resumes & Profile Analytics**
  - **Scope**: Public profile slug URLs, downloadable PDF industrial resume generator, and analytics counters (profile views, post impressions, search appearances).
  - **Tests**: Public vs. private field redaction tests and PDF endpoint response checks.

---

## Phase 2 — Social Feed, Networking & Messaging (`backend/apps/social/`, `frontend/src/`)

- [ ] **TASK-06: Community Peer Feed & Rich Interactions**
  - **Scope**: Relational `FeedPost` model (text, image, video, verification badge), reactions (`Like`, `Celebrate`, `Support`, `Insightful`), nested comments, `@mentions`, reposts/quote reposts, and trade hashtags (`#CNC`, `#Welding`).
  - **Tests**: Author ownership checks on edit/delete, XSS/HTML escaping, and pagination tests.
- [ ] **TASK-07: Social Graph & Connections**
  - **Scope**: Connection requests (`send`, `accept`, `ignore`, `withdraw`), 1st/2nd/3rd degree graph queries, "People You May Know", and Follow/Unfollow for factories and supervisors.
  - **Tests**: Duplicate/self-connection prevention and state-transition tests.
- [ ] **TASK-08: Real-Time Messaging**
  - **Scope**: 1-on-1 and HR-to-worker threads with read receipts, typing indicators, online status, voice notes, and in-chat action cards (job, interview, digital gate pass).
  - **Tests**: Thread participant authorization (only sender/recipient can read/post).
- [ ] **TASK-09: Global Search, Notifications & Learning Badges**
  - **Scope**: Unified search across workers, factories, jobs, and posts; real-time Notification Center; `/learn` safety/SOP/trade courses awarding verified profile badges.
  - **Tests**: Search query sanitization, notification ownership, and badge-award idempotency tests.

---

## Phase 3 — Jobs, Hiring & Factory Operations (`backend/apps/jobs/`, `frontend/src/`)

- [ ] **TASK-10: Job Listings & Two-Pane Filtered Search**
  - **Scope**: Full `JobPosting` fields (skills, shift `Day`/`Night`/`Rotating`, salary range, location, vacancies, employment type `Permanent`/`Contract`/`Apprentice`/`Daily Shift`, benefits, promotion tier) and 2-pane filter UI (trade, shift, wage floor, commute corridor, permanent vs. contract).
  - **Tests**: Filter accuracy and wage/input validation tests.
- [ ] **TASK-11: One-Tap Easy Apply, Saved Jobs & Personalized Worker Feed**
  - **Scope**: Bookmark jobs, manage resumes, 1-tap Easy Apply pre-filled from verified profile, and personalized worker job feed ranking by trade, coordinates, and expected daily wage.
  - **Tests**: Duplicate application prevention and ranking invariant tests.
- [ ] **TASK-12: Candidate Wave Matching & Full ATS Pipeline**
  - **Scope**: Wire Two-Stage Bayesian matching (`compute_stage1_prior`, `compute_stage2_posterior`) to wave sizing, plus ATS status pipeline (`Applied → Shortlisted → Interview → Gate Pass Issued → Joined`) with automated notifications.
  - **Tests**: Extreme-input `[0.0, 1.0]` probability invariants and employer-only ATS transition authorization.
- [ ] **TASK-13: Factory Dashboards, Public Company Pages & Wage/Commute Guardrails**
  - **Scope**: Factory & daily labor dashboards, public company pages (plant photos, safety ratings, active openings, followers), market wage-floor alerts, and transit-corridor geofencing.
  - **Tests**: Geofence distance calculation and employer-scoped dashboard access tests.

---

## Phase 4 — Premium & Monetization (`backend/apps/billing/`, `frontend/src/`)

- [ ] **TASK-14: Job Promotion Tiers & Premium Checkout**
  - **Scope**: `standard`, `featured`, and `urgent_boost` job tiers, recruiter subscription plans, direct messaging credits, advanced candidate search filters, boosted-job analytics, and `/premium/checkout` flow.
  - **Tests**: Server-side entitlement checks (never trust client-supplied tier/credit fields) and webhook signature verification.
