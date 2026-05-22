# Project Progress — aibeam-backend

## Current State
Phase: 2 — Storage & Deploy Prep
Last completed step: SQLite persistence with better-sqlite3; Node engine bumped to >=20; pushed to GitHub
Next action: Deploy to Railway — connect GitHub repo, set env vars (PORT, API_SECRET, FRONTEND_URL, CORS_ORIGIN)
Last updated: 2026-05-22

## Phase Completion
✅ Phase 1 — Initial Express MVC (routes, controller, in-memory store)
✅ Phase 2 — SQLite Persistence (better-sqlite3, 24h TTL, data/ gitignored)
⬜ Phase 3 — Cloud Deploy (Railway, production env vars)

## Files Modified This Session
- src/models/ReportStore.js (replaced Map with better-sqlite3 SQLite)
- package.json (added better-sqlite3 dep, bumped engine to >=20)
- package-lock.json (updated)
- .gitignore (added data/)
- .env (API_SECRET set to shared random secret)

## Decisions Made
- SQLite over in-memory Map — survives restarts, no data loss on crash
- `data/` gitignored — DB file must not be committed; Railway provides persistent disk
- Node >=20 required — better-sqlite3 v12.x native module build fails on Node 18
