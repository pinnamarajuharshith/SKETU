## Summary
Describe what this PR changes and why.

Linked issue: `Closes #<issue-number>`

## Checklist
- [ ] **Feature scope**: Changes are focused and documented (update `FEATURES.md` if adding capabilities)
- [ ] **Data / schema impact**: Any Django model changes include migrations (`makemigrations --check --dry-run` passes)
- [ ] **Functional tests**: Added/updated `pytest` or `node --test` cases for new behavior
- [ ] **Security checks**: No hardcoded secrets, mass-assignment risks, or unvalidated inputs (`bandit` & `pip-audit` pass)
- [ ] **No `.env` or credentials**: Verified no `.env`, API keys, or webhook secrets are committed
