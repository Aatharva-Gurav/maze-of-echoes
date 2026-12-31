# Maze of Echoes online rooms

Use a fresh Supabase project for the first test. Use a separate project for production if possible. The deployed website needs the API folder alongside the Vite app. The browser connects to your own Vercel domain for game decisions and to Supabase for identity and private messages.

## 1. Create the database

1. Sign in to [Supabase](https://supabase.com/dashboard), click **New project**, choose the organization, enter a name, generate a strong database password and save it in a password manager. Select a region near your Vercel Functions region and create the project.
2. Once ready, open **SQL Editor → New query**. Open [migration 1](supabase/migrations/202612310001_maze.sql) in the repository, copy its entire contents including BEGIN and COMMIT, paste and click **Run**. Wait for success.
3. In a fresh query repeat with [migration 2](supabase/migrations/202612310002_projection.sql). Run each file exactly once per project, in order. If a query fails, keep the error and check which objects exist before retrying. Do not drop an existing game schema.
4. Run this check as the dashboard administrator. Expect 12 rows with RLS enabled.

```sql
select tablename, rowsecurity from pg_tables
where schemaname='maze' order by tablename;
```

Keep maze outside the exposed Data API schemas. No client should have direct table grants. The function uses a backend PostgreSQL connection. The only browser-accessible membership predicate checks the signed-in user's own access.

If an earlier copy failed with 42501 “must be owner of table messages”, open a new SQL Editor query as postgres and run `select to_regnamespace('maze');`. A NULL result means you can run the corrected first migration in full, followed by the second. If maze exists, check the table count above and inspect applied policies before retrying. [Supabase manages RLS on realtime.messages](https://supabase.com/kb/troubleshooting/realtime-must-be-owner-of-table-messages). Keep the four policies and avoid changing table ownership.

## 2. Enable identity and messaging

1. Open **Authentication → Sign In / Providers**, enable **Allow anonymous sign-ins**, and save. Keep new signups enabled. A new browser profile gets a guest account when it first opens a room. Clearing site data loses that identity. Review [anonymous sign-in limits](https://supabase.com/docs/guides/auth/auth-anonymous) before public traffic. Enabling CAPTCHA requires adding a client token flow first.
2. In the project Realtime settings turn **Allow public access** off for this game project. If sharing a project, check other apps before making this project-wide change. The migration sets [private channel policies](https://supabase.com/docs/guides/realtime/authorization) on realtime.messages. Leave all gameplay tables out of Postgres Changes. [Database Broadcast](https://supabase.com/docs/guides/realtime/broadcast) sends poses. Presence supplies lobby status.
3. From the project **Connect** dialog or **Settings → API Keys**, copy the HTTPS project URL and publishable key. In **Connect → Transaction pooler**, copy the PostgreSQL URI with port 6543, replacing the password placeholder locally. Percent-encode special characters in the password component only. Keep certificate verification enabled. Never put this URI, a secret key or service-role key in browser variables, chat, screenshots or Git.

## 3. Configure local development

Install Node.js 24 LTS and open PowerShell in the repository. Use a current Node with built-in WebSocket support for the online check.

```powershell
git switch feature/supabase-multiplayer
npm.cmd ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
notepad .env.local
```

Replace the examples with your own values and save. Use the same two rate values between 2 and 10.

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
VITE_GAME_HZ=5
GAME_HZ=5
GAME_DATABASE_URL=postgresql://postgres.YOUR_PROJECT_REF:ENCODED_PASSWORD@YOUR_POOLER_HOST:6543/postgres
```

Only the first three are public. Get the exact pooler hostname from Connect. The plain database password alone will not work. Restart the dev server after edits.

```powershell
npm.cmd run dev
```

Use the printed URL. With neither Supabase value present, development uses the original in-memory socket. To test the cloud path, confirm POST requests to /api/expedition in browser developer tools. A production build always requires Supabase for online rooms. Solo play remains available.

## 4. Deploy the repository

1. Open the existing Vercel project. Confirm the connected Git repository, production branch (normally main) and root folder containing package.json and api. Choose Vite, build command `npm run build`, output `dist`, Node.js 24 and a Functions region close to the database. Ensure no catch-all rewrite swallows /api/expedition.
2. Under **Settings → Environment Variables** create the five names above with their values for Preview and Production. Use matching project credentials for each target. Mark GAME_DATABASE_URL sensitive. Do not expose production credentials to untrusted preview code. No service-role key is needed.
3. Push the reviewed feature branch from the local repository after committing the changes. Open a pull request against main and wait for the Preview deployment. Deploy the repository, never just dist.
4. Open the Preview URL and run the checks below. Confirm the Functions list contains /api/expedition. Merge only after validation. Verify the production URL again. [Vercel variable changes](https://vercel.com/docs/environment-variables) require a new deployment. If using the dashboard, choose **Deployments → … → Redeploy** after updating them.

Use these commands for step 3. In GitHub select **Compare & pull request** with main as the base branch.

```powershell
git status
git push -u origin feature/supabase-multiplayer
```

## 5. Test the connection

Run the local regression suite and production build first.

```powershell
node --test tests/*.test.js
npm.cmd run build
```

With the configured dev server running, open a second terminal. For a deployed staging test replace the URL with your own trusted preview origin. The script sends guest tokens to that origin. It creates four anonymous users and releases the seats on exit. The Auth users remain. Use only matching test credentials. Vercel deployment protection may require testing through a signed-in browser instead.

```powershell
node --env-file=.env.local tools/check-online.mjs http://localhost:5173
```

For a manual test use four different browser profiles or devices. Tabs in the same profile share the same guest. Include at least one device on a separate network.

1. Open **Multiplayer → Host**, enter a name and create a competitive room. Share **Copy link** privately. Have three guests join. Verify four names and reject a fifth guest. Have everyone press Ready and the host start.
2. Walk out of the starting chamber before solving the altar. Check pursuit around corners, remote movements and attacks. Compare enemy health from two devices. Solve the seal and wait for ghosts. Test blocking, death, respawn shield and one gold drop. Repeat with Cooperative mode and verify no PvP damage.
3. Search the same concealed vault twice. Check one gold reward and individual key recovery. Verify missions block entry, boss count locks after five seconds, optional shards can be left behind and crossing resets enemies for remaining players when enabled. Check all five worlds and individual completion.
4. Disconnect one device, keep the others moving, wait 15 seconds, reconnect in the same profile and use **Reconnect** if needed. Confirm the same inventory and a single character. An explicit Leave releases the seat. A new guest cannot enter a started expedition.

## 6. Monitor and troubleshoot

Check Vercel Functions logs for API status and latency. In Supabase monitor Realtime reports, Organization Usage, Auth logs, database connections, storage and egress. See [implementation report](IMPLEMENTATION_REPORT.md) for estimates. To inspect activity without displaying tokens use the SQL Editor.

```sql
select count(*) as active_rooms from maze.rooms where expires_at>now();
select count(*) as guests from maze.player_profiles;
select count(*) as scores from maze.leaderboards;
```

Rooms expire after 24 hours. Schedule the following query daily in Supabase Cron or run manually to remove expired room data. It cascades to dependent gameplay records. Completed leaderboard and profile records remain.

```sql
delete from maze.rooms where expires_at <= now();
```

| Symptom | Check |
| --- | --- |
| 404 or HTML at the API | Verify root folder, Functions list and rewrite rules. A direct browser GET should return 405 on an accessible deployment. |
| Configuration missing | Set both public Supabase values before building and the backend connection URI at runtime. Redeploy. |
| Guest error or 401 | Check anonymous sign-ins, correct project and publishable key, auth rate limits and preview access. Preserve site data if recovering a seat. |
| 400 | Check code, membership, occupied seats and an older tab using a replaced session. |
| 429 | Stop rapid joins and retries. Wait one minute for the access window. |
| 503 | Check Vercel logs, pooler URI, password encoding, TLS trust, project availability, migrations and region latency. |
| Players move but no live Presence | Check private channel policies, Realtime limits and browser WebSocket access. HTTPS snapshots can mask a broken channel. |
| Delayed motion | Check API latency against the 200 ms target. Reduce both rate settings together if saturated, then rebuild. |

## 7. Make edits after publishing

Start from the deployed branch after merge. Use a new branch for each change.

```powershell
git switch main
git pull --ff-only
git switch -c edit/hunter-tuning
npm.cmd run dev
```

Edit the source and save to preview. Change hunter speeds and routing in src/game/systems/campaign.js, multiplayer targeting in server/room.js, room defaults in src/game/systems/private.js, menus in src/components and src/pages, and styles in src/styles. See [rendering](docs/RENDERING.md) for graphics. Restart Vite for backend changes. Never edit generated dist files. Preserve saved format compatibility or add a version conversion in server/checkpoint.js. Use new numbered SQL migrations for schema changes, test them on staging and apply backward-compatible additions before releasing dependent code.

For example, after editing hunter behavior, stop Vite with Ctrl+C and run the following. Stage only files you changed intentionally.

```powershell
node --test tests/*.test.js
npm.cmd run build
git add -- src/game/systems/campaign.js tests/chase.test.js
git diff --cached
git commit -m "Tune hunter pursuit"
git push -u origin edit/hunter-tuning
```

Review the Vercel preview, merge the pull request and retest production. To undo a bad release, restore the previous working deployment in Vercel and revert the change in Git. A deployment rollback does not undo database changes.
