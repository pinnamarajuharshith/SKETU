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
