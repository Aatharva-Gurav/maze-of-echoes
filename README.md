# Maze of Echoes · Night Court

Phase 2 is a first-person exploration level for a desktop browser with WebGL 2. It runs locally with no accounts, keys, remote asset requests or gameplay services.

## Run it

Open PowerShell in the repository. Development used Node 26.15.0.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the Local URL that Vite prints. After the initial install, only the second command is needed. Press Ctrl+C in that terminal to stop Vite. Run `npm.cmd run build` followed by `npm.cmd run preview` for the production build. Run `node --test tests/level.test.js tests/movement.test.js` to test the level without a browser.

## First visit

1. Select Play. The browser may request permission to capture your mouse. Mouse movement turns the camera. Drag or use the left and right arrows if lock is unavailable.
2. Move with WASD, hold Shift to sprint and press Escape to pause. Resume requests pointer lock again.
3. The blue gateway behind the statues marks the entrance. Walk forward to the bronze circle. Turn right through the arch and follow the passage around the left bend. Approach the central steps beneath the teal gateway.
4. Choose Explore again or Back to menu. The other four menu features remain previews.

Graphics quality changes the render scale cap, cached directional shadow map and particle count. Low uses 0.68, no shadows and 180 particles. Medium uses 1, 1024 and 480. High uses 1.5, 2048 and 900. Device pixel ratio can cap resolution further. Motion starts from your system preference. Mute, volume, sensitivity, motion and graphics quality are stored locally under archive-settings when browser storage is available.

## How it fits together

- React in src/app/App.jsx owns navigation and preferences. src/components/Panel.jsx handles dialogs.
- src/game/core/engine.js owns one renderer, animation loop and camera. Menu framing and the first-person pose share the same world. The game stops moving on pause or loss of focus.
- src/game/physics/level.js defines floor areas, wall segments, pillars, braziers, arch supports and both gateways. Measurements are metres. A 32 cm player radius stays outside boxes and discs. Movement is split into steps up to 10 cm. Only X and Z change, keeping eyes 1.65 m high. The gate steps are solid, with the exit trigger just in front.
- src/game/controls/movement.js handles mouse capture and keyboard input. No physics library is needed for this flat walkable surface.
- src/game/scenes/archive.js loads local assets and sets up materials and lights. hall.js places repeated meshes in batches. atmosphere.js provides particles and glow. portal.js animates clouds in a shader.
- src/game/audio/sound.js makes nonmusical sound effects locally after a button press. Each continuous source is created once. Master gain handles mute and volume. The sound context closes on disposal.

## Asset record

- public/gateway.glb is the original [Higgsfield Archive Gateway](https://higgsfield.ai/3d-jutsu/735794f4-4cf0-4cea-b0df-70e3ca9f6fd6), revision 1. Its Azure and Runes parts use animated emission.
- public/court.glb is the original [Higgsfield Night Court kit](https://higgsfield.ai/3d-jutsu/5c686404-d262-4303-a585-68801c59e0cf), revision 2. The game reads Colonnade, Censer and Watcher from the file. Camera and lights in the export are ignored.
- schist.png (sRGB base colour), relief.png (linear tangent normal) and wear.png (linear red occlusion and green roughness) are matching 768 px procedural images from the Night Court hosted project, operation stone-maps. Bronze uses a separate metalness factor. Reference images were used for direction only. No Fab or Bridge content is bundled.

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

The current build uses synthesized wind, proximity hum, fire noise, steps and short feedback effects. It has no recorded room echoes, separate music, network play, procedural maze, accounts or progression.
