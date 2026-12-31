# Maze of Echoes — Production Multiplayer Fix Report

**Branch:** `fix/production-multiplayer`  
**Base commit (`main`):** `7061a66e2dd94a011787e9fede0243b0e33a4a01`  
**Date:** 2026-12-31  
**Verdict:** `FIXED IN CODE — PRODUCTION VERIFICATION PENDING`

> Production verification could not be executed from this environment because no `.env.local`, Supabase credentials, Vercel deployment credentials, `vercel`/`supabase` CLI, or outbound network access are present. All code changes retain the required Vercel + Vercel Functions + Supabase Auth + Supabase Realtime + Supabase PostgreSQL + Vite architecture.

---

## 1. Root Causes with Evidence

### Proven Code Bugs

1. **Silent error discarding and generic UI failure (`src/game/systems/cloud.js:76-94` on `main`)**
   - HTTP `5xx` and `429` responses threw `Error('Retry')`, discarding status codes and backend JSON errors.
   - `await response.json()` ran before verifying `response.ok` or `content-type`, so HTML errors (e.g., Vercel `FUNCTION_INVOCATION_FAILED`, HTTP `404`, or HTTP `200` SPA fallback) threw `SyntaxError` and were masked.
   - `catch { if (++failures > 4 || retry?.type === 'create') return stop('Multiplayer unavailable. Check the connection and server settings.') }` swallowed every error class and aborted `create` immediately with no actionable diagnostics.
   - No single `refreshSession()` retry existed on HTTP `401`, `db.realtime.setAuth()` was called without explicitly passing the fresh token, and `broadcast` frames did not guard `Array.isArray(payload?.poses)`.

2. **Suspected JWT issuer trailing-slash mismatch and auth validation gaps (`api/expedition.js:23-27` on `main`)**
   - **Exact reproduction result:** In Node.js `v26.15.0`, `new URL('/auth/v1', 'https://abcdefghij.supabase.co').href` returns `'https://abcdefghij.supabase.co/auth/v1'` (**without** a trailing slash). With a trailing slash on the base URL (`'https://abcdefghij.supabase.co/'`), it also returns `'https://abcdefghij.supabase.co/auth/v1'`.
   - **Confirmed edge-case bugs found:**
     - Subpath/proxy Supabase URLs (e.g., `https://proxy.example.com/supabase`) were stripped by `new URL('/auth/v1', url).href` to `https://proxy.example.com/auth/v1`.
     - Trailing slashes or surrounding whitespace in env vars or a single trailing slash in `claims.iss` were not normalized cleanly.
     - `@supabase/auth-js` `validateExp()` rejects missing/expired `exp`, but `api/expedition.js` did not validate `nbf` or UUID formatting on `sub`, nor distinguish Auth/JWKS network outages (`503 auth_unavailable`) from invalid tokens (`401`).
     - `api/expedition.js` did not validate `VITE_SUPABASE_URL` scheme or cache clients safely per config.

3. **Unnecessary and unguarded `realtime.send()` in room creation/lobby transactions (`server/cloud.js:152-154` on `main`)**
   - `select realtime.send($1::text::jsonb, 'frame', $2, true)` executed whenever `changed === true`, including on `create`, `join`, `ready`, and `leave` when `room.started === false` and `poses` was `[]`.
   - Any failure in `realtime.send()` inside the PostgreSQL transaction aborted and rolled back the entire room creation/join/tick request with HTTP `503`, even though Broadcast is only a best-effort visual fast path.

4. **Missing Vercel bundle guarantee & cold-start/opaque server errors (`api/expedition.js:9-12, 36-39` on `main`)**
   - No `vercel.json` existed to explicitly guarantee `server/supabase-ca.crt` is included via `includeFiles` in the serverless function bundle.
   - `readFileSync(new URL('../server/supabase-ca.crt', import.meta.url), 'utf8')` ran at top-level import time; if tracing failed on Vercel, the function crashed before returning JSON.
   - All server/database errors collapsed into `503 { error: 'Multiplayer temporarily unavailable' }` with no safe error category code, making missing migrations (`42P01`/`42883`/`3F000`), bad DB password (`28P01`), TLS errors, timeouts, and lock contention indistinguishable.
   - No `statement_timeout` was set alongside `lock_timeout`.

5. **Unbounded keyboard `yaw` disconnects players (`src/game/controls/movement.js:89`, `server/cloud.js:18`)**
   - In non-pointer-lock fallback mode, `player.yaw += turn * dt * 1.65` grows without modulo wrapping. After turning past `100` radians, `server/cloud.js` rejected the input with HTTP `400`, causing `cloudSocket()` to disconnect the player.

6. **Minor state/storage/parity issues**
   - `server/cloud.js` kept stale deleted rows inside the in-memory `sessions` array during lobby cleanup and swept the reconnecting `uid` during `hello`.
   - `App.jsx` and `Rooms.jsx` accessed `sessionStorage` without `try/catch`, which can throw in restricted browser storage modes or with corrupted JSON.
   - `vite.config.js` lacked `/api/health` parity and collapsed handler exceptions into `400 Invalid request`.

### Unverified Deployment Configuration Risks (Cannot be confirmed from this environment)

1. Missing, mis-scoped (Preview vs Production), or stale Vercel environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_GAME_HZ`, `GAME_DATABASE_URL`, `GAME_HZ`), or unencoded special characters in the pooler password.
2. SQL migrations (`202612310001_maze.sql`, `202612310002_projection.sql`) not yet applied on the live Supabase project.
3. Anonymous sign-ins disabled under **Supabase → Authentication → Sign In / Providers**.
4. Supabase Realtime private channel / **Allow public access** settings or paused project.
5. Vercel project root directory / branch / Node.js runtime / Functions list missing `/api/expedition` or a dashboard/proxy rewrite intercepting `/api/*`.

---

## 2. Changed Files and Explanation

| File | Change |
| --- | --- |
| `server/auth.js` | New strict JWT verification module: URL/issuer normalization (preserves subpath, strips trailing slashes, rejects non-HTTPS remote URLs/query/hash/creds), strict Bearer JWT extraction, claim validation (`sub` UUID, `role`, `aud`, `iss`, `exp`, `nbf`), `getClaims()` integration, and `401` vs `503 auth_unavailable` distinction. |
| `server/errors.js` | New safe error classifier mapping config, CA, Auth, PostgreSQL, TLS, lock-timeout, statement-timeout, and network error codes to non-secret `{ status, code, retryable, error }` payloads. |
| `server/db.js` | Shared lazy Supabase Root 2021 CA loader (`rejectUnauthorized: true`, never disables TLS verification), database URI validator, and `postgres` pool cache (`prepare: false`, `max: 2`, `idle_timeout: 15`, `connect_timeout: 6`). |
| `vercel.json` | Declares `functions["api/*.js"].includeFiles: "server/supabase-ca.crt"` so the CA certificate is always bundled on Vercel. |
| `api/expedition.js` | Uses `server/auth.js`, `server/db.js`, and `server/errors.js`; enforces `POST`, JSON `Content-Type`, plain-object body, 4096-byte cap, `lock_timeout='1500ms'`, `statement_timeout='5000ms'`, and structured safe errors. |
| `api/health.js` | New safe `GET /api/health` diagnostics endpoint returning only readiness booleans and safe error category codes (no credentials, URLs, keys, tokens, or user data). |
| `server/cloud.js` | Skips `realtime.send()` unless `room.started && poses.length > 0`, guards Broadcast inside `SAVEPOINT frame` so Broadcast failure cannot roll back authoritative room state, filters deleted lobby sessions, skips reconnecting `uid` in offline sweep, and normalizes finite `yaw` to `[-π, π]`. |
| `src/game/systems/cloud.js` | Preserves `cloudSocket()` and `connect()` interface; adds `classifyAuthError`, `classifyResponseError`, and `classifyTransportError`; checks `content-type` before JSON parsing; detects HTML/SPA fallback; retries once after `refreshSession()` on HTTP `401`; bounds retries with backoff and `Retry-After`; fails fast on non-retryable config/schema/auth/TLS errors and unknown-outcome `create` timeouts; passes fresh JWT to `db.realtime.setAuth()`; guards `payload.poses`; logs safe dev-only diagnostics without secrets. |
| `src/game/systems/online.js` | Wraps transmitted `yaw` to `[-π, π]` on `move` and `use`. |
| `src/app/App.jsx` | Wraps `sessionStorage` writes/removals in `try/catch` and clears stale `roomError` when starting a new `create`/`join`/`resume`. |
| `src/components/Rooms.jsx` | Wraps `sessionStorage` read/parse in `try/catch` and validates `{ code, token }` shape. |
| `vite.config.js` | Adds local `/api/health` middleware parity, UTF-8 byte-length cap, and separates body parse errors from handler errors. |
| `tools/check-online.mjs` | Validates env vars upfront, probes `/api/health`, `GET` `405`, missing-auth `401`, asserts JSON `content-type`, logs HTTP status + sanitized error bodies, tests 4 players + **5th player rejection (`400`)**, Presence, Broadcast, `resume`, and stale session rejection (`400`). |
| `tests/auth.test.js` | Regression tests for original issuer comparison, normalized issuer, Bearer parsing, claims validation, real ES256 `getClaims()` verification, `api/expedition.js`, `api/health.js`, CA cert loading, and `classifyServerError`. |
| `tests/cloud-errors.test.js` | Regression tests for frontend error classifiers, lobby skipping `realtime.send()`, failed Broadcast savepoint recovery, and large finite `yaw` normalization. |

---

## 3. Authentication Fix

- Verified that `new URL('/auth/v1', 'https://abcdefghij.supabase.co').href` produces `'https://abcdefghij.supabase.co/auth/v1'` (no trailing slash) in Node.js, while subpath URLs are corrupted by `new URL('/auth/v1', url)`.
- Replaced inline checks in `api/expedition.js` with `server/auth.js`:
  - Uses `@supabase/supabase-js` `auth.getClaims(token)` (supports asymmetric ES256/RS256 JWKS verification and symmetric `getUser()` fallback).
  - Strictly validates `sub` (UUID), `role === 'authenticated'` (allows Supabase anonymous users with `is_anonymous: true`), `aud === 'authenticated'`, normalized `iss` (origin + optional subpath + `/auth/v1`, accepting at most a single trailing slash on `claims.iss`), `exp > now`, and `nbf <= now`.
  - Distinguishes Auth service failures (`503 auth_unavailable`, retryable) from invalid/expired credentials (`401`).

---

## 4. API and Database Fix

- `api/expedition.js` runs strictly as a Node.js Vercel Function with verified TLS (`rejectUnauthorized: true` + bundled Supabase Root 2021 CA via `server/db.js` and `vercel.json` `includeFiles`).
- Sets both `lock_timeout='1500ms'` and `statement_timeout='5000ms'` per transaction (compatible with Supavisor transaction pooler port `6543` with `prepare: false`).
- `server/cloud.js` no longer fails lobby operations if `realtime.send()` is unavailable and wraps active-game `realtime.send()` in a PostgreSQL `SAVEPOINT`.
- Added `GET /api/health` to report non-secret config, CA certificate, DB reachability, migration readiness (`maze.rooms`, `maze.room_members`, `maze.player_sessions`, `maze.rate_limits`, `maze.allowed`, `maze.project`), and `realtime.send` existence.
- Both existing SQL migrations (`202612310001_maze.sql`, `202612310002_projection.sql`) execute cleanly in PGlite and were audited without modifying or resetting production tables.

---

## 5. Deployment Settings Checklist

### Vercel Dashboard
- **Git Branch / Root Directory:** Repository root containing `package.json`, `vercel.json`, `api/`, and `server/`.
- **Framework Preset:** Vite · **Build Command:** `npm run build` · **Output Directory:** `dist` · **Node.js Runtime:** 24.x.
- **Environment Variables (set for both Production and Preview, then Redeploy):**
  - `VITE_SUPABASE_URL` — `https://<PROJECT_REF>.supabase.co`
  - `VITE_SUPABASE_PUBLISHABLE_KEY` — `sb_publishable_...`
  - `VITE_GAME_HZ` — `5`
  - `GAME_HZ` — `5`
  - `GAME_DATABASE_URL` (Sensitive, server-only) — Transaction pooler URI (port `6543`) with percent-encoded password.
- **Verify Functions tab:** Confirm both `/api/expedition` and `/api/health` appear in the deployment.
- **Verify logs:** Check Vercel Functions logs for sanitized codes (e.g., `db_schema_missing`, `db_auth_failed`, `db_tls_error`, `auth_unavailable`).

### Supabase Dashboard
- **SQL Migrations:** Run `supabase/migrations/202612310001_maze.sql` then `supabase/migrations/202612310002_projection.sql` once in order via SQL Editor (verify 12 tables in schema `maze` with RLS enabled).
- **Anonymous Auth:** Enable **Authentication → Sign In / Providers → Allow anonymous sign-ins**.
- **Realtime:** Disable **Allow public access** for this game project so private channel RLS policies on `realtime.messages` govern access.
- **Connection URI:** Copy **Connect → Transaction pooler** URI (port `6543`), percent-encode special password characters, and keep TLS verification enabled.

---

## 6. Test Results

| Check | Result |
| --- | --- |
| `node --check tools/check-online.mjs` | PASS |
| `node --test tests/*.test.js` | **PASS — 76/76 tests** (68 existing + 8 new regression tests) |
| `npm run build` (default) | PASS (`dist/` built in 8.99s; existing advisory warning on `engine` chunk > 500 kB) |
| `npm run build` (dummy cloud env vars) | PASS (0 occurrences of `SUPER_SECRET_SENTINEL` or `GAME_DATABASE_URL` in `dist/assets/*.js`; `/api/expedition` present) |
| `npm ci` | NOT RUN (sandbox has no network; skipped to avoid deleting `node_modules` without registry access) |
| Live `tools/check-online.mjs` against Vercel Preview / Production | PENDING (no credentials or network access in this environment) |

---

## 7. Production Verification Results

Not yet run. Once deployed to a Vercel Preview or Production URL with Supabase configured, run:

```powershell
# 1. Verify safe server diagnostics (expect HTTP 200 and ok: true)
curl https://<YOUR_DEPLOYMENT_URL>/api/health

# 2. Verify full 4-player + 5th-player-rejected cloud probe
node --env-file=.env.local tools/check-online.mjs https://<YOUR_DEPLOYMENT_URL>
```

Confirm in manual testing across separate browser profiles/networks: room creation, join by code, 4-player cap (5th rejected), ready/start, movement sync, enemy/boss pursuit, combat/respawn, loot sync, portal/mission progression, disconnect/reconnect, session restore, and private Realtime Presence/Broadcast.

---

## 8. Remaining Blockers

- Live Supabase project credentials and Vercel deployment access were not available in this session.
- Production/Preview environment variables, applied SQL migrations, anonymous sign-in toggle, Realtime private-channel settings, and live Vercel Functions logs must be verified against the real deployment.

---

## 9. Safe Rollback Instructions

- **Code rollback:** Revert this branch/PR or redeploy the previous working deployment in **Vercel → Deployments → … → Promote to Production**.
- **Database rollback:** No destructive SQL migrations were added or altered. Existing player/room tables remain compatible.
- **Do not merge to `main`** until `/api/health`, `tools/check-online.mjs`, and manual multi-browser verification pass on a Preview deployment.
