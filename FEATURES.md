# SKETU Capabilities & Product Roadmap

SKETU (`sketu.aetheriatechnologies.com`) is a blue-collar industrial recruitment and professional network platform built by Aetheria Technologies.

---

## Implemented Foundation (This Repository)

- **22 Scheduled Indian Languages** (`backend/apps/jobs/models.py`): `SUPPORTED_INDIAN_LANGUAGES` and `validate_indian_language` covering all 22 Eighth Schedule language codes (`as`, `bn`, `brx`, `doi`, `gu`, `hi`, `kn`, `ks`, `kok`, `mai`, `ml`, `mni`, `mr`, `ne`, `or`, `pa`, `sa`, `sat`, `sd`, `ta`, `te`, `ur`).
- **Two-Stage Bayesian Worker-Job Matching** (`backend/apps/jobs/api.py`):
  - `compute_stage1_prior`: Evaluates wage alignment, experience fit, and `no_show_count` reliability, bounded to `[0.0, 1.0]`.
  - `compute_stage2_posterior`: Updates prior with `is_available_now`, language match, and `kyc_status`, bounded to `[0.0, 1.0]`.
- **Signed Telephony Availability Webhook** (`POST /api/jobs/telephony/webhook/`):
  - Feature-flagged via `SKETU_ENABLE_TELEPHONY_WEBHOOK` with per-request `try/except` crash containment.
  - Replay/clock-skew protection (`X-SKETU-TIMESTAMP`, `±300s`) and constant-time HMAC-SHA256 verification (`X-SKETU-SIGNATURE`).
  - Strict JSON boolean type checking and allowlisted field updates.
- **Role, IDOR & KYC Hardening**:
  - Employer-scoped match retrieval (`GET /api/jobs/<job_id>/matches/`) blocking worker headers and cross-employer IDOR/BOLA (`403`).
  - Mandatory `kyc_status == "verified"` gating when `require_verified_kyc=True`.
  - Mass-assignment protection and wage bounds (`100`–`50000` INR/day) on `POST /api/jobs/workers/<phone>/`.
- **Next.js 16 App Shell** (`frontend/`): TypeScript strict-mode App Router shell with unit tests (`node --test`).

---

## Full Platform Feature Specification (Modules A–H)

### A. Profiles, Identity & Verification (`/profile`, `/worker`, `/factory`, `/business`, `/aadhaar-verification`)
- Registration, login, role onboarding (`/login`, `/signup`, `/onboarding`), and Aadhaar verification.
- Bayesian Reliability Trust Score (`P(show | history)`).
- Structured work experience timeline (past factories, tenure, shift history, supervisor/HR verification).
- Uploadable trade certificates (ITI, NCVT, welding, CNC, safety) with verified badges.
- Peer & supervisor skill endorsements, written recommendations, public shareable profile URLs, downloadable PDF industrial resume, and profile analytics.

### B. Social Feed, Content & Community (`/api/posts/`)
- Community feed (`FeedPost`) with relational authorship linked to real user/factory accounts.
- Rich reaction types (`Like`, `Celebrate`, `Support`, `Insightful`), threaded/nested comments, `@mentions`, quote reposts, and native video uploads.
- Hashtags, trade-specific channels/groups (`#CNC`, `#Welding`, `#ChakanMIDC`), and personalized feed ranking.

### C. Networking & Connections (`/mynetwork`)
- Send, accept, ignore, and withdraw connection requests (1st / 2nd / 3rd degree graph).
- "People You May Know" recommendations by factory, trade, and industrial cluster.
- Follow / Unfollow Factories, Supervisors, and Recruiters.

### D. Messaging & Real-Time Communication (`/messaging`)
- Real-time 1-on-1 and HR-to-worker chat threads with unread counts, read receipts, typing indicators, and online status.
- Rich action cards in chat (share job postings, schedule interviews, and send digital gate passes).
- Voice notes and regional-language quick replies for low-literacy workers.

### E. Jobs, Hiring & Factory Operations (`/jobs`, `/jobs/applications`, `/factory/dashboard`, `/factory/labor/daily`)
- 2-pane job board with multi-filter bar (trade, shift, wage floor, commute corridor, permanent vs. contract) and 1-tap Easy Apply.
- Full Applicant Tracking System (ATS) pipeline: `Applied → Shortlisted → Interview → Gate Pass Issued → Joined`.
- Public Factory / Company Pages (plant photos, safety/PPE ratings, active openings, verified employer badge, followers).
- Dynamic wage floor alerts and transit-corridor geofencing (solving the 22 km drop-off), plus candidate wave matching and promotion tiers (`standard`, `featured`, `urgent_boost`).

### F. Offline Feature-Phone & Telephony Hub (`/api/telephony/*`)
- SMS Gateway (`KAAM`, `HAAN`, `STATUS`, `PAGAR` commands in 10+ Indian languages) with multi-carrier redundant SMS fallback.
- USSD interactive menu (`*384*22#`) for button phones and missed-call auto-registration.
- Voice IVR with neural TTS multilingual greeting, DTMF keypress detection via SIP PBX / cloud telephony (Twilio/Exotel), and WebRTC browser-to-SIP agent audio.

### G. Support Center & Call Console (`/support`)
- Multi-state call banner (`idle`, `ringing`, `dialing`, `connected`), incoming alert with issue selector (`job_inquiry`, `wage_dispute`, `verification`, `general_helpline`), and Web Audio ringtone.
- Ticket queue with status filters, inline editing, notes, agent assignment, 1-click call & SMS, and playable call recording attachments.
- Support Team Roster (`SupportAgent` CRUD), outbound dialer, instant SMS console, and automated voice campaigns.

### H. Learning, Notifications, Search & Monetization (`/learn`, `/notifications`, `/offline`, `/premium`, `/premium/checkout`)
- Unified Global Search Bar across workers, factories, jobs, and posts.
- Real-time Notification Center (profile views, connection requests, job matches, application updates).
- Skill & Safety Learning (`/learn`): Video/SOP courses (e.g., CNC setup, PPE safety) awarding verified profile badges.
- Premium / Recruiter Billing: Subscription gates (InMail credits, boosted job analytics, candidate search filters) wired to `/premium/checkout`.
