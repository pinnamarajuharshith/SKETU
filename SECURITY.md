# Security Policy

## Supported Branches

| Branch | Supported | Notes |
| --- | --- | --- |
| `main` | Yes | Protected branch; all changes require PR + passing CI checks |

## Rules Against Committing Secrets

- **Never commit** `.env` files, API keys, database credentials, webhook signing secrets (`SKETU_WEBHOOK_SECRET`), or production `DJANGO_SECRET_KEY` values.
- Use environment variables locally and GitHub Actions / Vercel encrypted environment secrets in CI and hosting.
- Every pull request is automatically scanned by **Bandit**, **pip-audit**, and **SKETU CI Secret Scan**.

## Reporting a Vulnerability

If you discover a security vulnerability (authentication/IDOR bypass, webhook replay/signature issue, injection, or exposed secret):

1. **Do not** open a public issue with exploit details or live credentials.
2. Contact `@pinnamarajuharshith` directly via GitHub private vulnerability reporting or Aetheria Technologies internal security channels.
3. Include affected files/endpoints, reproduction steps, and any suggested fix or regression test.
