# Character animation

The Sentinel and Guardian rest in a neutral A-pose, with 15 joints and one rigid joint influence per vertex. This keeps separate armour sections rigid. Both use authored quaternion tracks and in-place motion. The root does not travel. Drive actual movement with a controller. The hands and cloth have no independent finger or cloth simulation. Check plate overlap and foot placement before cinematic use.

Use the HandR bone for grip-origin weapons. The Training Hall sword uses local Euler rotation (1.37, 0, 0.09). Scale the standalone greatsword by 1.86 for the Guardian. Keep it at unit scale for the player. Use AnimationMixer and crossfade after stopping the previous action. Hold the last Defeat frame with LoopOnce and clampWhenFinished. The Guardian's extra clips are animation studies for future encounters. They do not create spell effects or AI. See EXPORTS.md for all names.
