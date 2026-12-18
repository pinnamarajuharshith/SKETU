# Sketu Platform — Feature List

SKETU (`sketu.aetheriatechnologies.com`) is a blue-collar industrial recruitment and workforce network built by **Aetheria Technologies**.

See **[TASKS.md](TASKS.md)** for the AI-agent implementation task breakdown, acceptance criteria, and CI/security guardrails.

---

## Implemented Foundation (This Repository)

- **22 Scheduled Indian Languages** (`backend/apps/jobs/models.py`): `SUPPORTED_INDIAN_LANGUAGES` and `validate_indian_language` covering all 22 Eighth Schedule language codes (`as`, `bn`, `brx`, `doi`, `gu`, `hi`, `kn`, `ks`, `kok`, `mai`, `ml`, `mni`, `mr`, `ne`, `or`, `pa`, `sa`, `sat`, `sd`, `ta`, `te`, `ur`).
- **Two-Stage Bayesian Worker-Job Matching** (`backend/apps/jobs/api.py`): `compute_stage1_prior` and `compute_stage2_posterior` bounded to `[0.0, 1.0]`.
- **Signed Telephony Availability Webhook** (`POST /api/jobs/telephony/webhook/`): Feature-flagged (`SKETU_ENABLE_TELEPHONY_WEBHOOK`), crash-contained (`try/except`), `±300s` replay-protected (`X-SKETU-TIMESTAMP`), and HMAC-SHA256 verified (`X-SKETU-SIGNATURE`).
- **Role, IDOR & KYC Hardening**: Employer-scoped match retrieval (`GET /api/jobs/<job_id>/matches/`), `require_verified_kyc=True` gating, mass-assignment allowlisting, and daily wage bounds (`100`–`50000` INR).
- **Auth & Role-Based Onboarding (`TASK-01`)**: Rate-limited signup/login (`backend/apps/accounts/`), hashed Bearer token & Django session auth, immutable `worker`/`factory`/`business` role onboarding across 22 Indian languages, and React auth/onboarding flow (`frontend/src/AuthFlow.jsx`, `frontend/src/auth.js`).
- **Community Peer Feed & Rich Interactions (`TASK-06`)**: Relational `FeedPost`, `PostReaction` (`Like`, `Celebrate`, `Support`, `Insightful`), nested `PostComment`, `PostRepost` / quote reposts, `#hashtag` & `@mention` extraction, XSS escaping, pagination, and interactive `SocialFeed` UI (`backend/apps/social/`, `frontend/src/SocialFeed.jsx`).
- **Interactive Frontend Prototype** (`frontend/` — Vite + React): Home Feed, Network/Invitations, Jobs, Messaging, Notifications, and Worker Profile UI.

---

## 1. Profiles, Identity & Verification
- **User Registration & Onboarding**: Account signup, login, and role-based onboarding for workers, factories, and businesses.
- **Worker & Factory Profiles**: Dedicated profile pages for industrial workers and manufacturing companies.
- **Aadhaar Identity Verification**: Built-in Aadhaar verification flow for trusted worker profiles.
- **Reliability Trust Score**: Attendance-based reliability score tracking shift show-up history to unlock priority job waves.
- **Structured Work Experience Timeline**: Past factory employment history, shift types, tenure dates, and supervisor verification.
- **Trade Certifications & Badges**: Uploadable ITI, NCVT, welding, CNC, and safety certificates displayed as verified badges.
- **Skill Endorsements & Recommendations**: Peer and supervisor endorsements on trade skills plus written recommendations.
- **Shareable Public Profiles & PDF Resumes**: Public profile links and one-click downloadable industrial resumes.
- **Profile Analytics**: Insights showing who viewed your profile, post impressions, and search appearances.

## 2. Social Feed, Networking & Messaging
- **Community Peer Feed**: Industrial social feed supporting text, images, and native video posts with verification badges.
- **Rich Feed Interactions**: Multi-reaction types (`Like`, `Celebrate`, `Support`, `Insightful`), nested comment replies, user mentions, reposts, quote reposts, and trade hashtags.
- **Social Graph & Connections**: Send, accept, ignore, and withdraw connection requests (1st, 2nd, and 3rd degree connections), "People You May Know" suggestions, and Follow/Unfollow for factories and supervisors.
- **Real-Time Messaging**: Live 1-on-1 and HR-to-worker chat threads with read receipts, typing indicators, online status, voice notes, and in-chat job, interview, and gate-pass cards.
- **Global Search**: Unified search across workers, factories, jobs, and community posts.
- **Real-Time Notification Center**: Instant alerts for connection requests, profile views, job matches, and application updates.
- **Learning & Skill Badges**: Structured safety, SOP, and trade courses that award verified completion badges on worker profiles.

## 3. Jobs, Hiring & Factory Operations
- **Job Listings**: Post and browse industrial jobs with required skills, shift type (`Day`, `Night`, `Rotating`), salary range, location, vacancies, employment type (`Permanent`, `Contract`, `Apprentice`, `Daily Shift`), benefits, and promotion tiers.
- **Two-Pane Job Search & Filters**: Filter jobs by trade, shift, wage floor, commute corridor, and permanent vs. contract roles.
- **One-Tap Easy Apply & Saved Jobs**: Bookmark jobs, manage resumes, and submit instant applications pre-filled from the worker's verified profile.
- **Personalized Worker Job Feed**: Ranks job recommendations based on worker trades, location coordinates, and expected daily wage.
- **Candidate Wave Matching**: Matches qualified workers to factory shifts by trade, experience, certifications, and location, and calculates recommended dispatch wave sizes.
- **Full Applicant Tracking Pipeline**: Live application status tracking (`Applied → Shortlisted → Interview → Gate Pass Issued → Joined`) with automated updates.
- **Factory & Daily Labor Dashboards**: Dedicated employer views for managing factory hiring and daily shift labor.
- **Public Factory / Company Pages**: Company pages featuring plant photos, safety ratings, active openings, and follower counts.
- **Wage-Floor & Commute Guardrails**: Alerts warning employers when offered wages fall below market rates, plus transit-corridor geofencing.

## 4. Premium & Monetization
- **Job Promotion Tiers**: Standard, featured, and urgent-boost tiers for job listings.
- **Premium Subscriptions & Checkout**: Upgrade and checkout flows for recruiter plans, direct messaging credits, advanced candidate search filters, and boosted-job analytics.
