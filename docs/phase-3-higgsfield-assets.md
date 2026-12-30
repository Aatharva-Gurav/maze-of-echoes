# Vaults of the Deep · modular asset guide

## Source and permissions

[Higgsfield 3D Jutsu revision 1](https://higgsfield.ai/3d-jutsu/d98b58ae-c906-4793-b763-29bc0a487fe4) is the original panel set. The repository keeps its editable intermediate export in tools/vault-source.glb. The design was modelled with hosted Blender Python. It does not incorporate the supplied reference pictures. The public directory contains only locally served game data.

The [Night Court](https://higgsfield.ai/3d-jutsu/5c686404-d262-4303-a585-68801c59e0cf) supplied the procedural base colour, normal and wear images, along with the Colonnade, Censer and Watcher. The [Archive Gateway](https://higgsfield.ai/3d-jutsu/735794f4-4cf0-4cea-b0df-70e3ca9f6fd6) supplied the rings and steps.

No Fab or Quixel Bridge library was connected and no third-party content is included. Higgsfield audio generation was unavailable at zero credits. The game keeps Phase 2's Web Audio effects. It uses the existing rune cue on pickup. No new recordings or music were added.

## Using the exports

For self-contained files, use `node tools/export-kit.js --portable <output-folder>` with a separate output directory. This embeds all three maps in each model. The game uses the more compact linked versions.

For the game exports, keep the modules folder together with the three PNG files one level above it. File paths inside the GLBs are relative. Moving only a GLB breaks its material links.

```text
schist.png          sRGB base colour
relief.png          linear tangent normal
wear.png            linear occlusion (R), roughness (G), metalness modulation (B)
modules/
  straight.glb      N S
  left.glb          S W
  right.glb         S E
  t-junction.glb    S E W
  crossroads.glb    N E S W
  dead-end.glb      S
  chamber.glb       18 × 18 m, one opening at each side centre
  great-hall.glb    30 × 18 m, one opening at each side centre
```

A player enters from the south looking north. +Y points up, north is −Z and east is +X. Each corridor tile covers 6 × 6 m. The pivot is the centre at finished floor elevation 0. The slab extends down 0.226 m. Walls are 0.44 m deep. The roof reaches Y=6. Each half-arch has a 4.2 m clear opening below its 3 m spring line. Keep junctions aligned at 6 m intervals and rotate only by multiples of 90 degrees. The corridor masks use north 1, east 2, south 4 and west 8. A closed side has a wall, an open passage has an arch and an internal room edge omits both.

Run `node tools/export-kit.js` from the repository root to rebuild the exports. The packer omits staging lights and cameras. It assigns the PBR maps, reuses mesh indices within a file and keeps only the required source buffers. The runtime loads straight.glb once because it contains the complete set of unique meshes. Both the runtime and exporter use src/game/world/modules.js. A room can have a different door arrangement each time. The two example room exports demonstrate the same components assembled with four doors.

## Art briefs for additional assets

These are future options, not extra runtime requirements. Model each prop independently, freeze transforms, centre the pivot on its ground contact, use metres and export GLB 2.0 without cameras, characters, backgrounds, logos or lettering. Provide a 1024 px tileable base colour map without directional lighting, tangent normal and packed ORM. Keep the hero prop below 8,000 triangles and repeating props below 1,500 if the silhouette permits.

- **Damaged wall.** A 5.12 m wide weathered basalt infill, 5.82 m tall and 0.44 m deep. Carved limestone courses with chipped inner edges and green mineral streaks. Keep a continuous rear surface behind the damage. Preserve flush side seams and the socket of Wall__Basalt.
- **Crystal shrine.** A cluster of smoky quartz with cyan fissures and tarnished bronze claws. Fit a 1.8 m square base, 3.4 m high. Separate the emissive vein from the rock material. No baked glow.
- **Archive door.** A sealed bronze relief inset with eroded astronomical markings, 3.9 m wide, 3 m high, 0.12 m thick. Use only on closed wall panels. Keep the player's route clear.
- **Debris.** Three broken limestone capitals, dark gravel, short moss strands and chipped mortar. Fit a 1.6 m square base and keep a clear outer silhouette without floating fragments.
- **Echo pickup sound.** A single clear mineral contact followed by a short airy resonant decay, 0.65 seconds, dry mono 48 kHz WAV, no music, speech or ambient bed. Trim leading silence. Verify in-game redistribution rights before committing any third-party audio.

For other sound briefs see README.md. Preserve license and attribution information with future external imports.
