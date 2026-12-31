# Maze of Echoes • world assets

The [Higgsfield bestiary](https://higgsfield.ai/3d-jutsu/4392470b-d5e8-48bb-9430-3ae6da4480d5) contains three original Blender models in revision 1. Download the gallery GLB from the project and run `node tools/forge/fauna.js path/to/forge.glb` at the repository root. This replaces the three game GLBs in public/combat and links the shared alloy and stone maps. Keep those relative paths intact. The game animates rigid groups by name in sparring.js.

| World | Model | Animation groups |
| --- | --- | --- |
| Drowned Kingdom | tide.glb | Hull, Leg0–7, Claw0 and Claw2 |
| Ashen Labyrinth | ash.glb | Core and Ring |
| Frozen Citadel | frost.glb | Mask, Wing0 and Wing2 |

The same project produced the four seamless texture images in public/terrain through the ground-surfaces operation. The outdoor kits reuse the city, forest and hall library. The archive knight and forest guardian retain their original skeletons. Footsteps, ambience and attack cues use the game's Web Audio synthesizer. No marketplace files or new external audio are included.
