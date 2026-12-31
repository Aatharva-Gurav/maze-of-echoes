# Multiplayer implementation report

Branch `feature/supabase-multiplayer`. Local implementation and tests complete. Deployment and live verification pending. See [setup and later edits](SUPABASE_SETUP.md).

## Finding

The browser constructed a WebSocket URL from the current host. Vite attached server/socket.js to the local HTTP server at /expedition. Its room map and 50 ms interval depended on that process staying alive. A Vercel static deployment has no such upgrade handler. Replacing localhost with a public hostname would leave that dependency intact. This diagnosis follows the code and [Vercel's WebSocket guidance](https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections). Production logs were unavailable.

## Changes by file

| Files | Responsibility |
| --- | --- |
| package.json, package-lock.json, .gitignore, .env.example | Supabase JS and Postgres.js, PGlite for tests, public and private settings |
| vite.config.js, api/expedition.js | Local API bridge and Vercel POST route, guest token claims, pooler TLS, transaction, lock timeout and response handling |
| server/cloud.js | Authenticated seat ownership, server clock, room lock, rate limits, command sequencing, queued inputs, compact private frames, lobby cleanup and topic rotation |
| server/checkpoint.js, src/game/systems/combat.js | Reconstruct seeded worlds, challenges, traps, ghosts and combat on cold starts. Preserve one-hit swing state |
| server/room.js | Restore original hunter spawns for remaining players on a portal reset |
| src/game/systems/campaign.js, tests/chase.test.js | Allow overlapping hunters to separate and skip unnecessary path searches for clear sightlines |
| src/game/systems/cloud.js, src/app/App.jsx, src/components/Rooms.jsx | Guest sign-in, invite flow, private Presence, Broadcast, snapshot recovery, input coalescing, bounded retry and online status |
| supabase/migrations/202612310001_maze.sql | Twelve tables with keys, constraints, indexes, RLS and private-channel membership policies |
| supabase/migrations/202612310002_projection.sql | Transactional projections for inventory, worlds, mission progress, enemies, bosses, treasure, scores and statistics |
| tests/cloud.test.js, tools/check-online.mjs | Embedded PostgreSQL tests and an optional authenticated deployment probe |
| README.md, docs/PRIVATE-ROOMS.md, SUPABASE_SETUP.md, IMPLEMENTATION_REPORT.md | Updated operating instructions and evidence |

The existing renderer, models, audio, movement and remote interpolation, puzzle logic, encounter rules and local socket test path remain in use. The only lobby visual change reports Presence. Hunters wake on leaving the start chamber or taking damage. The first four worlds have roaming hunters. Hollowwood has its guardian encounter. Enemies still respect closed doors, attack ranges, stagger and walls.

## Authority and persistence

The guest identity and invitation code establish membership. A session identifier rotates on resume. Commands use consecutive sequence numbers. Replayed numbers return current state without applying inputs twice. Per-account fixed windows allow 10 room access attempts per minute and 24 sync or leave requests per second. Failed guesses count. The API accepts bounded control inputs and uses the server's simulation to decide hits, pickups, position, deaths, mission eligibility, participant counts and crossings. Presence is cosmetic. Clients cannot publish authoritative frames.

Each transaction locks one room and uses database time. The room JSON checkpoint is the recovery source. Frame-rate client updates never go directly to SQL. Active rooms typically persist five simulation checkpoints per second. Inputs, heartbeats and request counters still cause writes on each poll. Reporting tables refresh on entry, completion, world and loot changes and at roughly five-second intervals on active ticks. Unique chest and score keys protect repeat projections. Leaving releases membership and rotates the topic for remaining players. A lobby disconnect becomes offline after 12 seconds of inactivity observed on a request. After two minutes another request can reclaim a vacant lobby seat. A started game keeps a disconnected seat until leave or expiry. Guest recovery depends on keeping that browser identity.

The simulation processes 50 ms substeps, at most ten per due request, then accepts queued controls for subsequent steps. No permanent loop, client host or Edge Function timer is required. Long gaps drop excess time. No requests means no AI advancement. The renderer interpolates remote poses. Authoritative HTTPS snapshots recover lost visual packets. Burst latency, delayed input, lock contention and rebuilding seeded worlds can be noticeable. This is a small private-room prototype without latency compensation or a competitive latency guarantee. Test regional latency before expanding. For heavier workloads consider server-stepped longer turns or slower co-op ticks on this architecture. Keep PvP disabled in any mode that cannot sustain authoritative decisions. Never delegate damage to a browser.

## Measurements and limits

The local fixture issued 20 sync calls across four identities in one controlled second. It recorded five pose broadcasts of 298, 285, 286, 287 and 286 JSON bytes, averaging 288.4 bytes before protocol overhead. The fixture models SQL, not WAN latency or actual billing. At continuous 5 Hz a four-player room generates about 72,000 HTTP requests per hour. Counting one send plus four deliveries gives approximately 25 Realtime messages per second, 90,000 per hour or 22.2 room-hours for a 2 million message allowance before Presence, lobby events and retries. Compare with [Realtime billing](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages) and [limits](https://supabase.com/docs/guides/realtime/limits). Four active connections and 25 messages per second consume about 2% of 200 concurrent connections and 25% of 100 messages per second. These are planning figures. Check current project limits and Vercel invocation, bandwidth, storage and database budgets separately. Full HTTPS state responses and database transaction costs can dominate.

## Evidence

- 68 local Node tests passed. Tests cover four local WebSocket clients, fifth-player refusal, pursuit, combat, respawns, loot, private missions, portals, participant locking, ghosts and all five worlds.
- PGlite executed both migrations with mock Auth users, topic and Broadcast functions. Four logical guests joined, synchronized and resumed. Tests exercised unauthorized reads and sends, invalid actions, replay, session replacement, expired lobby host, projected score deduplication and cold combat restore. PGlite serializes transactions. This does not exercise managed Supabase, real concurrent pool connections or token issuance.
- Vite built with empty and dummy cloud settings. The configured bundle contained the guest code and API reference. The dummy database secret was absent. The engine chunk exceeded the 500 kB advisory threshold.
- Local handler checks returned 405 for GET, 503 for absent configuration and 401 for missing or malformed bearer credentials. The optional hosted probe passed syntax checking only.
- No hosted migrations, Vercel environment changes, push, live guest or private channel tests, multi-network gameplay, production load test or billing measurement were performed. No connected project credentials were available. Guest creation abuse and automated play remain risks. Limit staging access, monitor anonymous signup and protect the API at the platform level before a wider launch.
