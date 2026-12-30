# Fivefold Seal · Phase 4 asset record

[Private Higgsfield 3D Jutsu project](https://higgsfield.ai/3d-jutsu/97f351b1-c7c7-4436-8075-b8f850a76145), revision 2. I built this original multi-part mechanism with Blender Python on the free hosted service. The images supplied for this phase informed the visual direction. The game contains no copies of those images.

## Altar delivery

The brief was a weathered limestone and basalt plinth on an octagonal and circular foundation, five articulated raised plates with different cyan sigils around a floating crystal, dark cut channels, stepped carved edges, bronze claws and pins, repeated relief details and a luminous central well. Keep the mechanism freestanding at human scale, with no scenery, labels, characters or UI.

- The game loads `public/altar.glb`. It has no camera, environment or lights. It links to schist.png for sRGB colour, relief.png for tangent-space normals and wear.png for occlusion and roughness in the same folder. These procedural texture images were built in the [Night Court Higgsfield project](https://higgsfield.ai/3d-jutsu/5c686404-d262-4303-a585-68801c59e0cf). Material factors control bronze metalness and tint. The portable GLB delivered separately embeds the same three maps.
- Place Altar at floor centre, Y up, front facing +Z, one unit per metre. Overall width is 2.52 m. The original hosting project has inspection lights, a camera and simple materials. The downloadable game export includes the PBR maps applied after export. The patina and chips come primarily from the maps. The rune channels use layered geometry.
- Crystal rotates around its centre. Plate_Crown, Plate_Eye, Plate_Spire, Plate_Tide and Plate_Hourglass move independently. Maintain the plate centres at 1.05 m when at rest. Matching line coordinates live in src/game/systems/seals.js.
- Other props are built in Three.js using shared materials and geometry. No additional downloads are needed. I found no Fab or Quixel Bridge connector or local export library. The game uses no new marketplace content.

## Optional future art briefs

For each asset, deliver optimized Y-up GLB with named moving nodes, metre scale, centre base origins and PBR colour, normal and roughness maps at 1K or below. Use recessed cyan grooves, dark chipped limestone, bronze and minimal emissive accents. Exclude background, text and lighting. Fit the existing 6 m modules with 4.2 m clear openings.

| Prop | Direction and fit |
| --- | --- |
| Rune stones | Five separate octagonal seals, 0.81 m wide, beveled corners and cut brass rims. Repeat the five authored symbols exactly. |
| Floor plates | 1.7 m square basalt tiles on thin bronze frames, 8 cm travel, single engraved central sigil and illuminated perimeter ring. |
| Lever | 0.86 m base, bronze grip and two toothed gears, pivot across X at 1.23 m, stone glyph tablet on front. |
| Door | Heavy 4.24 m wide and 4.7 m high lifting slab. Concentric segmented bronze lock rotates around Z. Include a 3.18 m wide descending vault variant. |
| Spikes | 2.8 × 2.15 m flush iron grille with 7 × 5 recessed sockets, movable spike rack and oxidized warning inlays. |
| Dart wall | Recessed 2.4 m wide panel, five narrow brass-lined apertures between 0.77 and 1.33 m above stone floor, separate glowing sensor strip. |
| Chest | 1.48 × 0.88 m black stone coffer, dome lid hinged at rear, three bronze straps, turquoise cabochon, latch and worn geometric filigree. |
| Tablet | Freestanding 1.72 m high stone stele, flanked by bronze uprights, luminous spire sigil, no baked words. |
| Chamber | Small shrine 3.76 × 3.42 m, back and side walls, open front with 3.04 m clear throat, carved lintel, 4.2 m high, no integral treasure or door. |

## Optional sound briefs

Higgsfield reported zero credits. The current sound effects use Web Audio synthesis. No new recordings, stock tracks or music were imported. For replacements request dry, mono 48 kHz WAV masters with natural short stone reflections, no speech or music and no leading silence. Encode small local copies for the browser.

| Event | Prompt |
| --- | --- |
| Rune | 0.55 s resonant crystal tap with a faint glass tail |
| Correct, wrong, solved | Three separate responses, a clear 0.5 s chime, muted 0.45 s stone knock and 1.3 s rising airy resonance |
| Door | 2 s heavy grinding slab, dust and a soft stop |
| Lever and plate | Two separate 0.4 s dry bronze ratchet and stone detent clicks |
| Warning | 0.6 s spring tension creak with a distinct transient |
| Spikes and darts | Separate short metal rack thrust and five simultaneous compressed air jets |
| Mist | 2 s hollow cold air wash with a slow release |
| Chest and reward | Separate 0.7 s hinge creak and short crystalline ping |
| Hit | 0.65 s muffled impact with a fading low wind echo |
