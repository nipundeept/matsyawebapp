# Progress board (source of truth for "what is the state of the project")

**Rule:** update this file in the same commit as your code. One line per task. Keep it short.
Status: `TODO` · `IN PROGRESS` · `BLOCKED` · `DONE (merged)`. Owners: fill in real names below.

## People / ownership
| Area | Owner | Agent used |
|---|---|---|
| A. Backend, data & deploy | _name_ | _e.g. Claude Code_ |
| B. Android / Capacitor & native | _name_ | |
| C. Frontend screens, i18n & UX | _name_ | |
| D. Safety flows, voice, demo & QA/CI | _name_ | |

## Current state of the product
- Backend (FastAPI + Postgres/PostGIS/pgvector, WhatsApp, voice/RAG, satellite ingestion): **built**, runs locally via Docker.
- Web frontend (React/Vite, 8 screens + auth/onboarding, kn/en/hi): **built**.
- Android app: **not started**.
- Hosted backend: **not deployed**.

## Tasks
| # | Task | Area | Owner | Branch | Status | Notes / what others must know |
|---|---|---|---|---|---|---|
| 1 | Shared agent context files, PR template, CI | D | | `chore/agent-context` | IN PROGRESS | merge this first |
| 2 | Deploy backend + DB to cloud, document URL | A | | | TODO | needs PostGIS + pgvector; single worker (APScheduler) |
| 3 | Add Capacitor + Android platform | B | | | TODO | JDK 17/21 + Android Studio on ONE machine |
| 4 | Configurable API base URL, CORS for Capacitor origins | A+B | | | TODO | origins: `https://localhost`, `capacitor://localhost` |
| 5 | Token storage -> Capacitor Preferences | B | | | TODO | touches `api.ts` and `AuthContext.tsx` |
| 6 | Native GPS, back button, permissions, safe-area | B | | | TODO | |
| 7 | Verify mic recording in Android WebView | B/D | | | TODO | riskiest screen; test early |
| 8 | Offline cache + "Last updated" banner | C | | | TODO | never compute status client-side |
| 9 | Bundle fonts/icons locally (no Google Fonts) | C | | | TODO | |
| 10 | Reliable SOS flow (confirm, status, cancel) | D | | | TODO | |
| 11 | Push notifications (FCM) | B | | | TODO | `google-services.json` is manual, never commit |
| 12 | GitHub Action to build debug APK | D | | | TODO | |
| 13 | Rate limits + spend caps on public backend | A | | | TODO | SOS/SMS/voice endpoints |
| 14 | Demo script + backup screen recording | D | | | TODO | |

## Open questions / blockers
- Which cloud host + DB provider? (check PostGIS + pgvector support, run migrations early)

## Changelog (newest first, one line each)
- 2026-12-12: untracked `node_modules` and generated files; added AGENTS.md, PROGRESS.md, DECISIONS.md, PR template, CI.
