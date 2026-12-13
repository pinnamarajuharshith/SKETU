# SKETU Capabilities & Architecture

SKETU (`sketu.aetheriatechnologies.com`) is a blue-collar industrial recruitment platform built by Aetheria Technologies.

## Core Capabilities

- **22 Scheduled Indian Languages**: Input validation across all 22 Eighth Schedule Indian language codes (`as`, `bn`, `brx`, `doi`, `gu`, `hi`, `kn`, `ks`, `kok`, `mai`, `ml`, `mni`, `mr`, `ne`, `or`, `pa`, `sa`, `sat`, `sd`, `ta`, `te`, `ur`).
- **Two-Stage Bayesian Worker-Job Matching**:
  - **Stage 1 Prior** (`compute_stage1_prior`): Evaluates wage alignment, experience fit, and reliability (`no_show_count`) with bounded `[0.0, 1.0]` outputs.
  - **Stage 2 Posterior** (`compute_stage2_posterior`): Updates prior probability with live availability (`is_available_now`), language match, and KYC verification signals.
- **Telephony Availability Webhook**:
  - Guarded by `SKETU_ENABLE_TELEPHONY_WEBHOOK` feature flag and per-request crash-containment `try/except`.
  - Replay and clock-skew protection via `X-SKETU-TIMESTAMP` (`±300s` window) and constant-time HMAC-SHA256 verification via `X-SKETU-SIGNATURE`.
- **Role & KYC Hardening**:
  - Strict employer ownership checks (preventing cross-role and IDOR/BOLA access to job matches).
  - Mandatory KYC gating (`kyc_status == "verified"`) when `require_verified_kyc=True`.
  - Strict boolean type checking and mass-assignment allowlisting on worker updates.
