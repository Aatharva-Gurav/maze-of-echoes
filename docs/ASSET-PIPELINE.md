# Reliquary kit

Each delivery folder contains independent GLBs and their shared PNG/JPEG maps. Keep the images alongside each GLB. The source repository uses relative paths to deduplicate maps between sets. Use GLTFLoader and preserve sRGB only for colour. Maps are tiled, not unique lightmap unwraps. Alloy, bark and the four-cell foliage atlas are 1024². The existing Archive stone set supplies schist, wear and relief. Material factors tune roughness and metalness. Light the models in the destination scene.

## Assembly

Use metres, +Y up, front toward +Z. Place buildings on 6 m centres, with clearance for eaves and ornament. City alleys and bridges meet at Z ±3 m, the corner connects +Z to +X. Arches have a 4.2 m throat. Buildings are exterior shells. Supply water at runtime 0.15 m above the court, and add rain separately. No weather is embedded.

For the hall, load each unique GLB once and clone it for every matching id in assembly.json, applying position and Y rotation in radians. The hall spans 24 × 36 m. Its outer piers leave the middle clear. Floors and piers use ground origins. The stair origin is the upper landing, the roof uses the building datum, and banners and ivy hang from the top. The last portal is a frame. Place a runtime surface at local Y 4.28. Collision notes and socket positions in extras are authoring hints. The assembly is a layout study, not a watertight level with colliders.

Each forest asset has a companion -lod1 mesh. Instance by material and switch with distance and a fade. Lower tiers have simplified randomized silhouettes and may pop on a hard switch.

## Rebuild

Run from the repository root with the project's installed dependencies.

- Run node tools/forge/rig.js followed by the path to revision 3 of the private armoury GLB. This extracts the characters and equipment and adds skinning and clips.
- Run node tools/forge/forest.js, then node tools/forge/city.js and node tools/forge/layout.js for the environment exports. The city script also builds the hall.
- Run node tools/forge/audit.js with an optional new output directory to inventory the meshes and make portable folders. The Guardian package includes the greatsword also present in the training kit.

These are original procedural models for game testing. Remaining art work includes more organic foliage clusters, sharper sculpted damage, hand-painted wear masks and a deformation review at extreme poses.
