# Discovery Log — aibeam-backend

## 2026-05-22 Phase 2 ReportStore
**What:** better-sqlite3 v12.x engine field specifies `20.x || 22.x || ...` — Node 18 not listed
**Why it matters:** Railway/Render build would fail compiling native module if Node 18 is selected
**Fix / Technique:** Bumped `package.json` engines to `>=20.0.0` before deploy

## 2026-05-22 Phase 2 ReportStore
**What:** `crypto.randomUUID()` is available as a global in Node 18+ without requiring `import crypto`
**Why it matters:** No explicit require needed — keeps ReportStore.js clean
**Fix / Technique:** Used `crypto.randomUUID()` directly (global since Node 19; also available via the built-in global crypto in Node 18)
