<p align="center">
  <img src=".github/assets/sketu-logo.png" alt="Sketu." width="300" />
</p>

<h3 align="center">Blue-Collar Industrial Recruitment &amp; Workforce Network</h3>

<p align="center">
  Built by <strong>Aetheria Technologies</strong> ·
  <a href="https://sketu.vercel.app">Live Preview</a> ·
  <a href="https://sketu.aetheriatechnologies.com">Production Domain</a> ·
  <a href="FEATURES.md">Full Feature Roadmap</a> ·
  <a href="SECURITY.md">Security Policy</a>
</p>

---

## Overview

**SKETU** is an industrial hiring and workforce networking platform designed for blue-collar trades, plant supervisors, and manufacturing employers across India. It combines a LinkedIn-style professional network (profiles, feeds, connections, messaging, and job boards) with **22-language support** and **offline-ready telephony** (SMS, USSD, missed-call intake, and IVR) so every worker—whether on a smartphone or a basic feature phone—can be verified, matched, and hired without middlemen.

---

## Architecture & Tech Stack

| Layer | Stack | Location |
| --- | --- | --- |
| **Frontend** | Vite 5 + React 18, responsive CSS | [`frontend/`](frontend/) |
| **Backend** | Django 5.2 LTS, Django REST Framework, PostgreSQL / SQLite | [`backend/`](backend/) |
| **Matching & Safety** | Two-Stage Bayesian matching (`[0.0, 1.0]`), 22-language validation, HMAC-SHA256 webhook verification | [`backend/apps/jobs/`](backend/apps/jobs/) |
| **CI / Security** | GitHub Actions (`pytest`, `bandit`, `pip-audit`, `makemigrations --check`, `Secret Scan`, `CodeQL`, `Dependency Review`, `Dependabot`) | [`.github/workflows/`](.github/workflows/) |
| **Hosting** | Vercel (auto-preview on PRs, production on `main`) | `sketu.vercel.app` |

---

## Core Capabilities & Roadmap

### Already Implemented in This Repository
- **22 Scheduled Indian Languages**: Input validation across all 22 Eighth Schedule language codes (`as`, `bn`, `brx`, `doi`, `gu`, `hi`, `kn`, `ks`, `kok`, `mai`, `ml`, `mni`, `mr`, `ne`, `or`, `pa`, `sa`, `sat`, `sd`, `ta`, `te`, `ur`).
- **Two-Stage Bayesian Matching**: `compute_stage1_prior` (wage, experience, `no_show_count`) and `compute_stage2_posterior` (availability, language match, KYC status).
- **Hardened Telephony Webhook** (`POST /api/jobs/telephony/webhook/`): Feature-flagged (`SKETU_ENABLE_TELEPHONY_WEBHOOK`), crash-contained, `±300s` replay-protected (`X-SKETU-TIMESTAMP`), and HMAC-SHA256 signed (`X-SKETU-SIGNATURE`).
- **Role, IDOR & KYC Gating**: Employer-scoped match endpoints (`GET /api/jobs/<job_id>/matches/`), mandatory `kyc_status == "verified"` filtering, strict JSON boolean checks, and mass-assignment allowlisting.
- **Interactive Frontend Prototype**: Feed, Network/Invitations, Jobs, Messaging, Notifications, and Worker Profile UI.

### Roadmap Modules (Features to Be Added)
See **[FEATURES.md](FEATURES.md)** for the complete breakdown across Modules **A–H**:
- **A. Profiles & Verification**: Work history timelines, ITI/NCVT/safety certificates, peer/supervisor endorsements, PDF resumes.
- **B. Social Feed & Community**: Relational authorship, reactions, threaded comments, `@mentions`, trade channels (`#CNC`, `#Welding`).
- **C. Networking & Connections**: 1st/2nd/3rd-degree graph, factory/supervisor follows, cluster recommendations.
- **D. Real-Time Messaging**: Live 1-on-1 & HR chat, interview/gate-pass action cards, voice notes.
- **E. Jobs, ATS & Factory Pages**: 2-pane filtered job board, 1-tap Easy Apply, full hiring pipeline, dynamic wage floor alerts, transit-corridor geofencing.
- **F. Offline Telephony Hub**: 10-language SMS (`KAAM`, `HAAN`, `STATUS`, `PAGAR`), USSD (`*384*22#`), missed-call registration, multilingual IVR + WebRTC.
- **G. Support Call Console**: Multi-state call console, ticket queue, `SupportAgent` roster, outbound campaigns.
- **H. Search, Notifications, Learning & Billing**: Global search, live notifications, `/learn` safety badges, `/premium/checkout`.

---

## Local Development Quick Start

### 1. Backend (`backend/`)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py check
python -m pytest -v
python manage.py runserver
```

### 2. Frontend (`frontend/`)
```bash
cd frontend
npm ci
npm test
npm run dev
```

---

## Update & Contribution Guidelines

`main` is protected by the **`protect-main`** ruleset. Direct pushes and force pushes are blocked—every change must go through a Pull Request.

1. **Branch from latest `main`**:
   ```bash
   git fetch origin main
   git checkout -b feat/<short-topic> origin/main
   ```
2. **Link an Issue**: Reference the matching **SKETU Roadmap** issue in your PR description using `Closes #<issue-number>`.
3. **Keep Tests & Docs Updated**:
   - Add `pytest` tests in `backend/` and `node --test` cases in `frontend/tests/` for new behavior.
   - Update [FEATURES.md](FEATURES.md) when adding or completing a capability.
   - If you change Django models, generate and commit migrations (`python manage.py makemigrations`).
4. **Security & Secrets**:
   - **Never commit** `.env` files, API keys, database URLs, or signing secrets (`SKETU_WEBHOOK_SECRET`, `DJANGO_SECRET_KEY`). See [SECURITY.md](SECURITY.md).
5. **Pass All Required Checks**:
   - `Functional & Security Tests (GitHub Runner)` (`bandit`, `pip-audit`, `manage.py check --deploy`, `makemigrations --check --dry-run`, `pytest`)
   - `Next.js 16 Build, Test & Typecheck` (`npm ci`, `npm test`, `npm run build`)
   - `Secret Scan`, `Dependency Review`, `CodeQL (python & javascript-typescript)`, and `Vercel`
6. **Merge**: PRs require **linear history** (**Squash and merge**). Merging to `main` automatically deploys to production on Vercel.
