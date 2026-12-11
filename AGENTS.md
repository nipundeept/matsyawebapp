# AGENTS.md — Shared rules for every AI agent and human on this repo

This repo is worked on by **4 people, each using their own AI agent**. Agents do NOT share memory.
The only shared memory is this git repo. Follow this file exactly.

## Project in one paragraph
**Matsya Coastal Safety**: voice-first, multilingual (kn default, en, hi) marine safety app for small-scale
fishermen on the Karnataka / West Coast. FastAPI backend (`backend/`, Postgres + PostGIS + pgvector,
WhatsApp + Twilio + voice/RAG) and a React 18 + Vite + TypeScript + Tailwind + Leaflet frontend (`frontend/`).
We are adding an **Android app by wrapping the frontend with Capacitor** (no native rewrite).
Deeper docs: `docs/ARCHITECTURE.md`, `docs/FEATURES.md`, `docs/SAFETY_PRINCIPLES.md`.

## START of every session (mandatory)
1. `git fetch && git status` — know which branch you are on and whether `main` moved.
2. Read `docs/PROGRESS.md` (what is done / in progress / blocked / who owns what).
3. Read `docs/DECISIONS.md` (choices already made — do not re-litigate them).
4. Rebase or merge `origin/main` into your branch before starting new work.

## END of every task (mandatory)
1. Update `docs/PROGRESS.md` **in the same commit as the code** (one line per task, status + owner).
2. If you made a non-obvious choice, add an entry to `docs/DECISIONS.md` (what, why, date).
3. If you changed a **shared contract** (see below), say so in the PR description.
4. Run the checks below and fix failures before opening a PR.

## Shared contracts (never change silently)
- REST API under `/api/v1` (`backend/openapi.yaml`, frontend client in `frontend/src/services/api.ts`)
- DB schema / Alembic migrations (`backend/alembic/versions/`) — never edit an existing migration, add a new one
- Env variables (`.env.example`, `frontend/.env.example`)
- Safety rules and statuses: GO / CAUTION / NO_GO / NO_DATA are computed ONLY by the backend. The frontend
  must never compute or soften them. Always show source, `is_official` and `last_updated`.

## Ownership areas (4 people — fill in names in docs/PROGRESS.md)
| Area | Paths | Owner |
|---|---|---|
| A. Backend, data & deploy | `backend/`, `docker-compose.yml`, hosting config | TBD |
| B. Android / Capacitor & native | `frontend/android/`, `frontend/capacitor.config.ts`, storage/GPS/push helpers | TBD |
| C. Frontend screens, i18n & UX | `frontend/src/pages`, `components`, `context/translations.ts` | TBD |
| D. Safety flows, voice, demo & QA/CI | SOS + voice pages, `DemoContext`, `.github/`, `docs/` | TBD |
If you must edit a file in someone else's area, keep the change minimal and mention it in the PR.

## Git workflow
- **Never commit to `main`.** One branch per task: `feat/<short-name>`, `fix/<short-name>`, `chore/<short-name>`.
- Small commits, small PRs, merge often. Long-lived branches create conflicts.
- Open a PR into `main` using the PR template. Merge only when CI is green. Do not force-push shared branches.
- Never commit: `.env`, keys, `google-services.json`, keystores, `node_modules`, build output, `*.apk`.
  Only `.env.example` files are committed. Never put secrets in the frontend or the APK.

## How to run and verify
```bash
# Backend (needs the DB: `docker compose up -d --wait db`)
cd backend && ../.venv/bin/python -m ruff check . --ignore E501 && ../.venv/bin/python -m pytest

# Frontend
cd frontend && npm ci && npm run build        # must pass (tsc -b && vite build)
npm run dev                                    # http://localhost:5173
```
Whole stack via Docker only: `docker compose up -d --build` (db :5432, backend :8000).
Prefer pointing the frontend at the **hosted backend** (`VITE_API_BASE_URL`) instead of running the stack locally.

## Code conventions
- Make minimal, focused changes. Do not refactor or restyle unrelated code.
- Keep Kannada-first i18n (add strings for kn, en, hi in `translations.ts`), high contrast, touch targets >= 48px.
- Backend: vertical slices under `backend/app/<feature>/`; keep the deterministic safety rules free of LLM calls.
- Frontend: TypeScript strict; API calls go through `frontend/src/services/api.ts`.
- If something is ambiguous or blocked (missing key, SDK, hosting), stop and ask the human instead of guessing.
