# Decisions log

Newest at the bottom. One entry per decision: **what**, **why**, **date**, **who**. Do not silently reverse these;
if you disagree, add a new entry that supersedes the old one and tell the team.

| Date | Decision | Why | Who |
|---|---|---|---|
| 2026-12-12 | Build the Android app with **Capacitor** wrapping `frontend/` (no Kotlin/Flutter/RN rewrite) | Reuses ~7.5k lines of React; fastest path for a hackathon; GPS, mic, push, tel: all have plugins | team |
| 2026-12-12 | Android project lives **in this repo** at `frontend/android/` | One codebase, no sync between repos | team |
| 2026-12-12 | Host backend + DB in the cloud (proposed: Render/Railway + Supabase, needs PostGIS + pgvector); teammates do not run the stack locally | Local setup of Postgres/PostGIS/pgvector/Python is too heavy for every laptop | proposed — confirm |
| 2026-12-12 | Build APKs in **GitHub Actions**; only one person needs Android Studio | Avoid every laptop needing the Android SDK + correct JDK (system Java 27 is too new for Gradle; use 17 or 21) | proposed — confirm |
| 2026-12-12 | Shared agent context lives in the repo: `AGENTS.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md` | Agents have no shared memory; git is the only thing everyone syncs | team |
| 2026-12-12 | `node_modules`, tsbuildinfo, generated vite config are NOT tracked in git | They were tracked and caused cross-OS conflicts | team |
