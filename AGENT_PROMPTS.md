# SKETU — AI Agent Prompts

Quick-start prompts for AI coding agents working on **SKETU**.

- **GitHub Repository**: https://github.com/pinnamarajuharshith/SKETU
- **Roadmap Board**: https://github.com/users/pinnamarajuharshith/projects/1/views/1
- **Live Site**: https://sketu.aetheriatechnologies.com
- **Local Workspace**: `C:\Users\DELL\Desktop\SKETU`

---

## Production Safety & Security Rules (Mandatory for AI Agents)

1. **Never Touch Production or `main` Directly**:
   - Always branch off `origin/main` (`feat/<task-id>-<slug>`). Never push to `main`, never force-push, and never run `vercel --prod` or alter live Vercel/Cloudflare/GitHub Ruleset settings unless explicitly asked.
2. **Database & Migration Safety**:
   - Never run destructive migrations (`DropModel`, `RemoveField`, data-wiping `AlterField`) or run commands against production databases.
   - Keep schema changes additive and backward-compatible, and verify `python manage.py makemigrations --check --dry-run`.
3. **Secrets & Environment Isolation**:
   - Never commit `.env` files, API keys, `DJANGO_SECRET_KEY`, or `SKETU_WEBHOOK_SECRET` (see `SECURITY.md`). Read secrets only from environment variables.
4. **Feature Flags & Crash Containment**:
   - Gate new external integrations/webhooks behind feature flags (e.g., `SKETU_ENABLE_TELEPHONY_WEBHOOK`) and wrap request handlers in `try/except` so malformed inputs return clean `400`/`500` JSON responses.
5. **Authorization & Input Hardening**:
   - Enforce strict role/ownership checks (prevent IDOR/BOLA), `require_verified_kyc` gating, strict JSON type checking, allowlisted fields (no mass assignment), and `SUPPORTED_INDIAN_LANGUAGES` (22 codes).
6. **Zero-Regression Gate**:
   - Do not weaken or skip existing tests. All CI/security checks (`pytest`, `bandit -r apps -ll`, `pip-audit`, `manage.py check --deploy`, `npm test`, `npm run build`, `Secret Scan`, `CodeQL`) must pass.

---

## 1. Full-Stack Feature Builder (Pick One Task)

```text
Repository (GitHub): https://github.com/pinnamarajuharshith/SKETU
Roadmap Board: https://github.com/users/pinnamarajuharshith/projects/1/views/1
Live Site: https://sketu.aetheriatechnologies.com
Local Path (if working locally): C:\Users\DELL\Desktop\SKETU

Read `FEATURES.md`, `TASKS.md`, and `SECURITY.md` in `SKETU`.

Pick ONE unchecked task (`TASK-01` through `TASK-14`) from `TASKS.md` and build it end-to-end:

1. Create a clean feature branch off `origin/main` (`feat/<task-id>-<short-slug>`).
2. Implement the backend (`backend/apps/...`, Django models + migrations + REST endpoints) and/or frontend (`frontend/src/...`, Vite + React UI) for ONLY that one task—keep scope focused and do not touch unrelated modules.
3. Enforce all SKETU security and data invariants:
   - Validate language inputs against `SUPPORTED_INDIAN_LANGUAGES` (22 codes).
   - Enforce role/ownership checks (no IDOR/BOLA), `require_verified_kyc` gating where applicable, strict JSON type validation, and allowlisted fields.
   - Never commit `.env` files, API keys, or secrets.
4. Add unit, API, and security tests (`pytest` in `backend/` and `node --test` in `frontend/tests/`).
5. Verify everything passes before opening a PR:
   - `python manage.py check --deploy`
   - `python manage.py makemigrations --check --dry-run`
   - `python -m bandit -r apps -ll`
   - `python -m pytest -v`
   - `npm test` and `npm run build` in `frontend/`
6. Mark the completed task as `[x]` in `TASKS.md`, commit, push, and open a Pull Request targeting `main` (linking the matching GitHub issue with `Closes #<issue-number>`).
```

---

## 2. Focused Backend-Only or Frontend-Only Task

```text
Repository (GitHub): https://github.com/pinnamarajuharshith/SKETU
Local Path: C:\Users\DELL\Desktop\SKETU

Read `FEATURES.md`, `TASKS.md`, and `SECURITY.md`.
Pick ONE small unchecked item from `TASKS.md` (backend API OR frontend UI), branch off `origin/main`, implement it with full unit/security tests (`pytest` or `node --test`), verify CI checks pass, check off the task in `TASKS.md`, and open a Pull Request to `main` with `Closes #<issue-number>`.
```
