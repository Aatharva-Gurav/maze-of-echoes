# Maze of Echoes · Five Worlds

See [Expedition graphics](docs/RENDERING.md) for quality presets, motion controls, lighting and asset credits.

Choose **Play → Choose difficulty → Start Expedition** for the [five-world campaign](docs/CAMPAIGN.md), or use the Training Hall to practice [combat](docs/COMBAT-SYSTEM.md). See the [asset guide](docs/ASSET-PIPELINE.md) and [export inventory](docs/EXPORTS.md). The older phase notes below describe earlier releases.

A local first-person exploration game for a desktop browser with WebGL 2. Start an expedition or revisit the handcrafted Night Court in the Training Hall. There are no online services or accounts. No API key is required.

## Run it

Open PowerShell in the repository. Development used Node 26.15.0.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the Local URL printed by Vite. After the initial install only the second command is needed. Press Ctrl+C in that terminal to stop Vite. Run `npm.cmd run build` followed by `npm.cmd run preview` for the production build. Run `node --test tests/*.test.js` for the automated checks.

## First expedition

1. Choose Play and pick Beginner, Standard or Expert. Leave Maze seed blank to roll a new layout or enter a number between 0 and 4294967295. Standard seed 847291 is a good example. The same difficulty and seed reproduce the dungeon in this version.
2. Start Expedition. Allow mouse capture when asked. Move with WASD, sprint with Shift and turn with the mouse. Drag or use left/right arrows if mouse capture is unavailable.
3. Move left to the standing stone, look at its glowing face and press E. Read the sequence. Step away and aim at the altar. Press E and select the matching symbols. A wrong choice clears the sequence. Continue to watch the locks turn and doors lift. The destination is the teal portal. Collect optional gold Echo Shards by approaching them.
4. The map faces north. M switches between the corner map and the expanded map without pausing. Unseen tiles stay hidden. The explored percentage counts discovered walkable tiles, including nearby paths. The timer counts active play. Escape pauses and releases the mouse.
5. Read the tablets in the great Guardian Hall and the first Crystal room. Walk across the Guardian plates in order, stepping clear between presses. Aim at each lever and press E in the Crystal room. Use E on the unlocked chests. The Guardian also unlocks a secret room. Expert adds another secret connected to the levers.
6. Amber warnings signal a trap. Keep to the edge, back off or wait until the hazard retracts. A spike or dart hit returns you to the last safe point with a five-second penalty. Green mist slows movement until you leave it.
7. Escape → Save Expedition writes a single browser-local slot. Stable progress also saves automatically after important changes, roughly every 15 seconds of active play and on return home. Use Play → Continue Expedition on the same browser, machine and exact site address. Delete save removes that slot. Starting over replaces it. Finishing clears it. You can replay, generate another seed, enter training or return home.
8. Each puzzle scores 150, each chest 250 and each Echo Shard 100. Each full percent explored adds one point. Optional objectives count the two side puzzles, individual shards and opened chests.

| Difficulty | Grid | Rooms | Extra connections | Secret rooms | Shards |
| --- | --- | --- | --- | --- | --- |
| Beginner | 17 × 17 | 5 | 6 | 1 | 3 |
| Standard | 25 × 25 | 8 | 10 | 1 | 5 |
| Expert | 33 × 33 | 12 | 16 | 2 | 8 |

## How the dungeon works

- src/game/generation creates the layout with a seeded random stream. Kruskal's algorithm connects odd grid points after joining each room's internal cells. Spare edges make loops. A secret room gets one approach. A breadth-first search visits every reachable tile before rendering.
- src/game/physics/dungeon.js derives collision from the same openings and placements as the scene. A 32 cm radius moves in steps no longer than 10 cm. Walkable surfaces are flat. The exit triggers at the steps. The original training collision remains in level.js.
- src/game/world streams the nearest five connected tile steps, filters them against the camera view and draws repeated pieces in batches. It shares materials with the Training Hall and disposes of run-specific instances and effects on reset.
- src/game/systems/expedition.js owns timer, discovery and shard state. src/game/map/minimap.js caches discovered tile artwork. The moving arrow is drawn separately.
- src/pages/Expedition.jsx provides setup, HUD and results. src/game/core/engine.js switches the camera and controls between the two environments in a single loop.
- See [kit exports and art briefs](docs/phase-3-higgsfield-assets.md) for panel origins, connections, PBR maps and the Higgsfield source. Rebuild with `node tools/export-kit.js`.

## How the mechanisms work

- The entrance always contains the mandatory tablet and altar. The solution is shuffled from the same numbered seed on an independent random stream. Doorways get collision boxes that release as the slabs clear the player. The exit checks the seal separately.
- src/game/systems/interaction.js checks the viewing direction, a 3.6 m range and line of sight against solid footprints. src/game/systems/seals.js lays out the puzzles, vaults and levers. src/components/Mechanism.jsx displays the tablet and altar.
- src/game/systems/hazards.js places traps on straight passages away from room thresholds. src/game/world/mechanisms.js and hazards.js draw the mechanisms using the shared scene clock. Warnings last 2.1, 1.52 or 1.14 seconds. The altar uses three, four or five symbols by difficulty.
- src/game/systems/save.js rebuilds the maze and validates the saved pose, checkpoint, fog of war, rewards, puzzle progress and trap phases. Restoring an opening door or chest shows its final position. Invalid saves are ignored. The browser must allow site storage.
- [Fivefold Seal art record](docs/phase-4-higgsfield-assets.md) describes the local model, maps and optional future sound and prop briefs.

## Training Hall

Select Play → Training Hall. Walk to the bronze circle in front of the blue gateway. Turn right through the arch and follow the passage around the left bend. Approach the steps beneath the teal gateway. This is the original Phase 2 course.

## Preferences and scope

Graphics quality changes the render scale cap and particle count. The Training Hall also uses a cached directional shadow map. Low uses 0.68, no directional shadows and 180 particles. Medium uses 1, 1024 and 480. High uses 1.5, 2048 and 900. Device pixel ratio can cap resolution further. Motion starts from the system setting. Mute, volume, mouse sensitivity and graphics preferences are saved locally when browser storage is available.

The audio engine starts on a button press and synthesizes ambience and gameplay cues. Solo saves stay in this browser. See [Supabase setup](SUPABASE_SETUP.md) for private multiplayer, deployment and post-release edits. Profile and leaderboard data are backend records without a public browser view.

## Optional recorded sound replacements

These are production briefs for Higgsfield, not references to files that ship. No music, speech or recognizable melodies. Export mono 48 kHz WAV masters for positional effects and stereo for ambience. Trim initial silence and encode compact local playback copies before integration. Avoid clipping and normalize variations together.

| Cue | Sound design prompt |
| --- | --- |
| Archive | 24 s seamless loop. Vast deserted limestone cloister, quiet air pressure, infrequent fine dust, far diffused reflections. |
| Wind | 15 s seamless soft crosswind through narrow broken arches, no sharp whistles. |
| Echo | 6 s distant pebble hitting stone once, long receding masonry reflections fading to silence. |
| Hum | 12 s seamless close magical gateway, low unstable resonance, soft electrical air, no rhythm. |
| Footsteps | Four separate 0.5 s boot strikes on gritty wet limestone, different heel weights, dry close microphone. |
| Fire | 10 s seamless charcoal brazier, low hiss, occasional tiny ember pops, no gusts. |
| Rune | 0.7 s tiny mineral resonance with an airy sparkling tail. |
| Exit | 1.5 s soft rushing air gathering into a deep spatial impact, short reverb. |
| Interface | Two separate 0.15 s restrained bronze latch clicks, light selection and heavier confirmation. |

The current build uses synthesized wind, proximity hum, fire noise, steps and short feedback effects. It has no recorded room echoes or separate music.
