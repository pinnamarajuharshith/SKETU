## Production Safety & Security Rules (Mandatory for AI Agents)

1. **Never Touch Production or `main` Directly**:
   - Always branch off `origin/main` (`feat/<task-id>-<short-slug>`). Never push to `main`, never force-push, and never run `vercel --prod` or alter live Vercel/Cloudflare/GitHub Ruleset settings unless explicitly asked.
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
