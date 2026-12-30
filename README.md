# Maze of Echoes · Vaults of the Deep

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
3. The starting gateway is behind you. Find the teal exit portal. Golden Echo Shards are optional and collected automatically when approached.
4. The map faces north. M switches between the corner map and the expanded map without pausing. Unseen tiles stay hidden. The explored percentage counts discovered walkable tiles, including nearby paths. The timer counts active play. Escape pauses and releases the mouse.
5. On completion, replay the same layout, roll a different seed at the same difficulty, enter training or return home. Only preferences persist across reloads.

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

## Training Hall

Select Play → Training Hall. Walk to the bronze circle in front of the blue gateway. Turn right through the arch and follow the passage around the left bend. Approach the steps beneath the teal gateway. This is the original Phase 2 course.

## Preferences and scope

Graphics quality changes the render scale cap and particle count. The Training Hall also uses a cached directional shadow map. Low uses 0.68, no directional shadows and 180 particles. Medium uses 1, 1024 and 480. High uses 1.5, 2048 and 900. Device pixel ratio can cap resolution further. Motion starts from the system setting. Mute, volume, mouse sensitivity and graphics preferences are saved locally when browser storage is available.

The existing audio engine starts on a button press and uses synthesized sounds. Multiplayer, daily challenges, leaderboards and profile remain previews. There is no persistent progress or online play.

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
