# SKETU — Phase 1 & Phase 2 Implementation Update

This document summarizes everything implemented, combined, fixed, and verified on **`feat/phase-1-2`** (**Phase 1 + Phase 2**) for a single Pull Request targeting `main`.

---

## Combined Branch Overview

- **Branch**: `feat/phase-1-2` (combines `feat/task-01-auth-role-onboarding` + `feat/task-06-community-peer-feed` on top of `origin/main` PR #29).
- **Completed Tasks Checked Off in `TASKS.md`**:
  - `[x]` **TASK-01**: Auth & Role-Based Onboarding (Phase 1)
  - `[x]` **TASK-06**: Community Peer Feed & Rich Interactions (Phase 2)

---

## Phase 1 — Auth, Role Onboarding & Role-Separated Workspaces (`TASK-01`)

### Backend (`backend/apps/accounts/`)
- **Models & Migrations**: `Account` (`worker` / `factory` / `business`, `organization_name`, `city`, 22-language `preferred_language`, `onboarding_completed`, server-controlled `kyc_status`) and `AuthToken` (SHA-256 `token_hash`, `expires_at`, `revoked`).
- **Endpoints (`/api/accounts/`)**: `/csrf/`, `/languages/`, `/signup/`, `/login/`, `/logout/`, `/me/`, `/onboarding/`, and `/workspace/<required_role>/`.
- **Security**:
  - Real backend verification only—unknown accounts and wrong passwords return `401 Invalid credentials.` with dummy-hash timing protection.
  - Rate limiting (`429` + `Retry-After`).
  - Role immutability after onboarding (`403` on role switch) and strict JSON allowlisting (anti-mass-assignment).

### Frontend (`frontend/src/`)
- `AuthFlow.jsx` & `auth.js`: Email/mobile signup & login, 22-language selector, and 2-step `OnboardingPage` (`Worker`, `Factory`, `Business`).
- **No Demo Shortcuts**: Removed `"Try instant demo"`, `"Continue as Demo User"`, and fake client-side login fallback.
- **Role-Separated Views**:
  - **Worker**: `Jobs` tab, `Worker Workspace` hero, `Trade Readiness` sidebar, `Skill checks`, `Open to work` profile.
  - **Factory**: `Plant Hiring` tab, `Factory Operations` hero, `Plant Facility` sidebar, `Plant Hiring Ops`, plant shift publishing & wave dispatch.
  - **Business**: `Contracts` tab, `Business & Contractor Desk` hero, `Business Entity` sidebar, `Contractor Ops`, contractor mandate publishing & wave dispatch, employer-scoped `Messages`/`Alerts`/`Profile`.

---

## Phase 2 — Community Peer Feed & Rich Interactions (`TASK-06`)

### Backend (`backend/apps/social/`)
- **Models & Migrations**: `FeedPost`, `PostReaction` (`like`, `celebrate`, `support`, `insightful`), nested `PostComment`, and `PostRepost` / quote reposts.
- **Endpoints (`/api/social/`)**: `/posts/`, `/posts/<post_id>/`, `/react/`, `/comments/`, `/comments/<comment_id>/`, and `/repost/`.
- **Security**: Author-only `PATCH`/`DELETE` ownership checks (`403`), XSS/HTML escaping without double-escaping on edit, `http`/`https`-only media URL validation, cross-post comment guard, and bounded pagination (`1`–`50`).

### Frontend (`frontend/src/`)
- `SocialFeed.jsx` & `social.js`: Integrated into `Home` alongside the Phase 1 role-tailored hero/sidebars.
- Supports 22-language composer, photo/video URLs, `#CNC`/`#Welding`/`#Safety` trade hashtag filtering, `@mentions`, 4 reactions, nested comment replies (`commentsLoaded` fix), quote reposts, author edit/delete, and Bearer + session auth headers.

---

## Database & Supabase Setup

- Added `backend/config/wsgi.py` so `manage.py runserver` runs cleanly alongside Vite.
- Added `backend/supabase_schema.sql` containing idempotent `public.*` PostgreSQL DDL for Django core auth/sessions, `jobs`, `accounts`, and `social`.
- To apply in Supabase:
  1. Run `backend/supabase_schema.sql` in the **Supabase SQL Editor**.
  2. Set `DATABASE_URL` in your hosting environment / untracked `.env`.
  3. Run `python manage.py migrate --fake-initial` once so `django_migrations` tracks the initial schemas.

---

## Remaining Roadmap Tasks (`TASKS.md`)
- **Phase 1**: `TASK-02` (Worker/Factory profile endpoints), `TASK-03` (Aadhaar e-KYC & Trust Score), `TASK-04` (Work Experience & Certifications), `TASK-05` (Public Profiles & PDF Resumes).
- **Phase 2**: `TASK-07` (Social Graph & Connections), `TASK-08` (Real-Time Messaging), `TASK-09` (Global Search, Notifications & Learning Badges).
