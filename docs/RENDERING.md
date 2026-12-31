# Expedition graphics

All five campaign mazes use the same rendering path in solo play and private rooms. The menu and Training Hall keep their own lighting.

- **Medium** uses a 1024² sun shadow map and full-resolution postprocessing at up to 1× device scale. **High** raises shadows to 2048² and the pixel ratio limit to 1.5×.
- **Low** keeps textured materials, generated terrain and the outdoor sky. It bypasses shadow maps, planar reflections, ambient occlusion and film effects to reduce GPU work.
- Turn off **Ambient motion** to stop motion blur, grain animation and ambient particle movement. The HUD and held weapon always render outside the postprocessing chain.

## Implementation

- Four octaves of value noise vary the foundation outside walkable cells. Wrapped height samples produce normal and roughness maps for outdoor surfaces. The Archive uses the existing relief and wear maps.
- The Drowned Kingdom and Frozen Citadel share a mirrored camera per world. Surface normals distort the reflection. Roughness controls blur, and reflections grow stronger at shallow angles.
- Snow, ice and Hollowwood foliage use a directional rim-light approximation of subsurface scattering. Motes, rain, sparks, flakes and pollen reuse a bounded point pool.
- The composer renders a depth and normal prepass for GTAO, fades occlusion with distance, and integrates sun shadows and local lights through low fog in 30 half-resolution steps per ray. Camera reprojection uses up to 16 colour samples with depth rejection. Highlight glow, split toning, vignette, lens shift and grain feed the final ACES and sRGB output.
- The player camera is the source of motion vectors. Independently moving enemies do not emit their own velocity buffers.

## Sources

[Belfast Sunset Pure Sky](https://polyhaven.com/a/belfast_sunset_puresky) from Poly Haven, [CC0](https://polyhaven.com/license), is cached as `public/terrain/belfast.hdr`. Three.js generates the filtered lighting environment. The procedural sky remains available if the file cannot load.

The WebGL GTAO pass and two shaders in `src/game/render/gtao` come from Three.js r180 with imports adapted for this project's r188 renderer. See the included MIT license. The game uses a single Three.js runtime.
