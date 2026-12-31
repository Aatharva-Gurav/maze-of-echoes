# Private expeditions

Choose a preferred [Wayfarer](https://higgsfield.ai/3d-jutsu/77c68fde-32d1-47a2-a4d8-64c6919cee62) on the menu. If another player already has that character, the room assigns a free one. First person shows the matching bracer. Other players see the full model. All four share the same combat rules.

Select **Multiplayer** or **Play → Private rooms**. The host enters a name, chooses the rules, creates a room and shares its code. Guests choose **Join** and enter a name and the code. Everyone, including the host, presses **Ready**. The host starts the expedition. A party of one can also test a room.

Run `npm ci`, `npm run build`, then `npm run preview` on the host. For friends on the same trusted network, use `npm run preview -- --host 0.0.0.0` and open the printed Network address on each device. A localhost link only works on the host. Copy the code manually if clipboard access is unavailable. This is a local preview build. No public hosting, matchmaking or account service is included. Serving dist as static files alone omits the room server.

## Rules

| Host setting | Default | Alternatives |
| --- | --- | --- |
| Mode | Competitive | Cooperative disables player damage |
| Players including host | 4 | 1–4 |
| Difficulty | Standard | Beginner, Expert |
| PvP loss | 30% of carried gold, rounded down | 0–100% |
| Spawn shield | 5 seconds, ends on attack | 1–15 seconds |
| Ghosts | Normal (medium), 55 seconds | Low 95 seconds, High 27 seconds, Off |
| Portal reset | On | Off keeps a cleared gate open for eligible players |
| Participant scaling | On | Off spawns one guardian |
| Campaign seed | Random | Unsigned 32-bit integer |

The server simulates movement, attacks, enemy pursuit, trap checks, encounters and loot at 20 steps per second. Input expires after six steps. A shared WebSocket transport uses the existing Node-compatible combat and maze systems. The small private sessions use ws directly, avoiding a second state framework alongside the existing simulation. Peers receive world-local snapshots and the renderer smooths movement. There is no latency compensation for distant hosts.

Press E while facing an object. Tablets give the sequence and reading direction. Wrong sequences reveal additional hints. After solving the seal, look for the stone with three carvings. Stand just south of it, aim at the symbol specified on the tablet and press E. Press E again to open the revealed chest. The first player receives 250 gold. Others can still recover their own optional item. A player kill drops gold at the victim's feet. Walk over it to collect it. Defeated players return to the current entrance after three seconds. Keys and discoveries survive death. The world continues while menus are open.

## Progress

The [Higgsfield instruments](https://higgsfield.ai/3d-jutsu/0d2fd7bc-5804-45fe-bd57-e5244731d279) identify each entrance puzzle. The party shares the puzzle board. Every player must personally enter the active rings in order.

| World | Altar | Field mission |
| --- | --- | --- |
| Archive | Read the tablet and recall the runes | Solve the floor stones and bind the record |
| Kingdom | Connect the pipe elbows | Set the Crystal chamber levers and release the sluice |
| Labyrinth | Measure four litres of coolant | Vent the forge, cool the kiln and cross a trapped passage if present |
| Citadel | Transfer the ice rings by size | Light three beacons ending near the exit |
| Hollowwood | Restore the root network | Water the roots, break the floor seal and plant the heartseed in the northwest secret chamber |

Collectibles, vault rewards and ghosts never lock a portal. Each world starts at its own altar. Linked puzzles and opened doors are shared. Gold-lit discoveries use proximity pickup and occupy the seeded shard locations. Search branch ends and secret rooms. Floor stones and bronze levers open the hidden compartments. Entering the far chamber after qualifying starts a five-second window. Each eligible player counts once. Late arrivals can help without increasing the count. Defeat the remaining hunters and all guardians to open the portal. Each crossing advances one player permanently. With reset enabled the previous chamber requires a fresh encounter. Only the last crossing records that player's escape.

The [Higgsfield Veilbound project](https://higgsfield.ai/3d-jutsu/124ef74a-12f7-46a2-9d51-5b6c2e53e6ea) revision 1 supplies five original meshes in public/veil.glb. The Scribe, Siren, Pyre, Rime and Thorn each rotate through four roles. A wandering spirit hints, a shadow hunts isolated players, a fallen warrior guards a vault and a false guide misdirects with footsteps and a message. The first attempt occurs halfway through the interval after the rune seal opens. A world has at most one ghost at a time. A failed placement retries after three seconds.

## Scope and recovery

Rooms are in memory on one server. Reopen Multiplayer and use **Reconnect** in the same tab within two minutes after losing the connection. Leaving explicitly releases the seat. Server restarts clear rooms. Solo saves remain separate. Solo uses the same ghost roles at Normal frequency. Transient ghosts reset when a solo save reloads. Room missions, gold and encounter scaling apply to private expeditions only. The final room uses the existing Hollowwood arena. A dedicated Grand Town Hall, persistent multiplayer accounts, full ghost character animation and WAN playtesting remain future work.

Run `node --test tests/*.test.js` and `npm run build`. tests/socket.test.js opens an ephemeral local port. tests/rooms.test.js uses controlled simulation positions and state to exercise progression, loot and encounters without waiting for full runs.
