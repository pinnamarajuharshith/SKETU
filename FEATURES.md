# SKETU Capabilities & Product Roadmap

SKETU (`sketu.aetheriatechnologies.com`) is a blue-collar industrial recruitment and professional network platform built by Aetheria Technologies.

---

## Implemented in This Repository

### Frontend (`frontend/` — Vite + React)
- **Interactive UI Prototype** (`src/App.jsx`, `src/Pages.jsx`, `src/data.js`, `src/ui.jsx`, `src/styles.css`):
  - **Home Feed**: Industrial community posts, likes, comments, reposts, and promotional updates.
  - **Network**: Pending invitations (`Accept` / `Ignore`) and `People you may know` connection suggestions.
  - **Jobs**: Job listings and application flows.
  - **Messaging**: 1-on-1 chat threads between workers and plant supervisors/HR.
  - **Notifications**: Profile view alerts, Bayesian match alerts, and regional language alert status.
  - **Profile**: Worker summary, work experience timeline, and skills list.
  *(Currently powered by local client-side state in `src/data.js`, ready to be wired to Django REST APIs.)*

### Backend (`backend/` — Django 5.2 LTS)
- **22 Scheduled Indian Languages** (`backend/apps/jobs/models.py`): `SUPPORTED_INDIAN_LANGUAGES` and `validate_indian_language` covering all 22 Eighth Schedule language codes (`as`, `bn`, `brx`, `doi`, `gu`, `hi`, `kn`, `ks`, `kok`, `mai`, `ml`, `mni`, `mr`, `ne`, `or`, `pa`, `sa`, `sat`, `sd`, `ta`, `te`, `ur`).
- **Two-Stage Bayesian Worker-Job Matching** (`backend/apps/jobs/api.py`): `compute_stage1_prior` and `compute_stage2_posterior` bounded to `[0.0, 1.0]`.
- **Signed Telephony Availability Webhook** (`POST /api/jobs/telephony/webhook/`): Feature-flagged (`SKETU_ENABLE_TELEPHONY_WEBHOOK`), crash-contained (`try/except`), replay-protected (`X-SKETU-TIMESTAMP` `±300s`), and HMAC-SHA256 verified (`X-SKETU-SIGNATURE`).
- **Role, IDOR & KYC Hardening**: Employer-scoped match retrieval (`GET /api/jobs/<job_id>/matches/`), `require_verified_kyc=True` gating, mass-assignment protection, and daily wage bounds (`100`–`50000` INR).

---

## Features to Be Added (Product Roadmap)

### A. Profiles, Identity & Verification (`/profile`, `/worker`, `/factory`, `/business`, `/aadhaar-verification`)
- User registration, login, and role onboarding (`/login`, `/signup`, `/onboarding`).
- Live Aadhaar e-KYC verification flow (`/aadhaar-verification`) and Bayesian Reliability Trust Score (`P(show | history)`).
- Structured work experience timeline (past factories, tenure, shift history, supervisor/HR verification).
- Uploadable trade certificates (ITI, NCVT, welding, CNC, safety) with verified badges.
- Peer & supervisor skill endorsements, written recommendations, public shareable profile URLs, downloadable PDF industrial resume, and profile analytics ("Who viewed your profile", post impressions, search appearances).

### B. Social Feed, Content & Community (`/api/posts/`)
- Relational post authorship linked to real user/factory accounts (replacing static `src/data.js` / flat author fields).
- Rich reaction types (`Like`, `Celebrate`, `Support`, `Insightful`), threaded/nested comments, `@mentions`, quote reposts, and native image/video uploads.
- Hashtags, trade-specific channels/groups (`#CNC`, `#Welding`, `#ChakanMIDC`), and personalized feed ranking.

### C. Networking & Connections (`/mynetwork`)
- Persistent connection requests (send, accept, ignore, withdraw across 1st / 2nd / 3rd degree graph).
- "People You May Know" recommendations by factory, trade, and industrial cluster.
- Follow / Unfollow Factories, Supervisors, and Recruiters without connecting.

### D. Messaging & Real-Time Communication (`/messaging`)
- Real-time 1-on-1 and HR-to-worker chat threads (WebSocket/live updates) with unread counts, read receipts, typing indicators, and online status.
- Rich chat action cards (share job postings, schedule interviews, and send digital gate passes directly in chat).
- Voice notes and regional-language quick replies for low-literacy workers.

### E. Jobs, Hiring & Factory Operations (`/jobs`, `/jobs/applications`, `/factory/dashboard`, `/factory/labor/daily`)
- LinkedIn-style 2-pane job search with multi-filter bar (trade, shift, wage floor, commute corridor, permanent vs. contract) and 1-tap Easy Apply with saved profile/resume pre-fill.
- Full Applicant Tracking System (ATS) pipeline: `Applied → Shortlisted → Interview → Gate Pass Issued → Joined`.
- Public LinkedIn-style Factory / Company Pages (plant photos, safety/PPE ratings, active openings, verified employer badge, followers).
- Dynamic wage floor alerts (e.g., `< ₹750/day`) and transit-corridor geofencing (solving the 22 km commute drop-off), plus candidate wave matching and promotion tiers (`standard`, `featured`, `urgent_boost`).

### F. Offline Feature-Phone & Telephony Hub (`/api/telephony/*`)
- SMS Gateway (`KAAM`, `HAAN`, `STATUS`, `PAGAR` commands in 10+ languages) with multi-carrier redundant SMS fallback.
- USSD interactive menu (`*384*22#`) for button phones and missed-call auto-registration.
- Voice IVR with neural TTS multilingual greeting, interactive DTMF keypress detection (`1`, `2`, `3`) via SIP PBX / cloud telephony (Twilio/Exotel), and WebRTC browser-to-SIP agent audio.

### G. Support Center & Call Console (`/support`)
- Multi-state call banner (`idle`, `ringing`, `dialing`, `connected`) with confirm-before-connect incoming alert and issue selector (`job_inquiry`, `wage_dispute`, `verification`, `general_helpline`).
- Web Audio browser ringtone, WebRTC in-browser call audio, and playable call recording attachments.
- Ticket queue with status filters, inline editing, notes, agent assignment, 1-click call & SMS, `SupportAgent` roster CRUD, outbound dialer, instant SMS console, and automated voice calling campaigns.

### H. Learning, Notifications, Search & Monetization (`/learn`, `/notifications`, `/offline`, `/premium`, `/premium/checkout`)
- Unified Global Search Bar across workers, factories, jobs, and posts.
- Real-Time Notification Center (profile views, connection requests, job matches, application status updates).
- Structured Learning & Badges (`/learn`): Video/SOP courses (e.g., CNC setup, PPE safety) issuing verified profile badges.
- Full Premium / Recruiter Billing: Active subscription gates (InMail/direct recruiter credits, boosted job analytics, candidate search filters) wired to `/premium/checkout`.
