# Five Worlds

Choose Play, a difficulty and Start Expedition. One seed determines five separate mazes. The sequence is Forgotten Archive → Drowned Kingdom → Ashen Labyrinth → Frozen Citadel → Hollowwood. Each maze has its own layout, atmosphere, rune sequence, traps and optional rewards. Selected city, vegetation and hall models dress the existing maze architecture.

Read the tablet and solve the entrance altar. Once you leave the starting chamber, hunters follow you around corners. Wardens defend the exit and pursue you when provoked. The red marks on the map track surviving foes. Defeat all of them before stepping into the exit. Collect any optional treasure first. A crossing immediately replaces the local checkpoint, clears the old level and restores health, stamina and tonics. There is no return portal. Start a new campaign to visit the first world again.

Use left click to attack, right click to guard, Space to dodge, R to heal, 1–3 for equipment and M for the map. Escape pauses combat. Respawn and Restart World reset just the current maze. Continue Expedition restores the saved location, inventory, living enemies and prior world totals. Older single-maze saves begin in the Archive. If browser storage fails, keep the session open.

Hollowwood ends in the exit chamber with the Guardian of Echoes. Dodge its wide slam or guard with enough stamina. Below half health it pursues faster and recovers sooner. Defeat it and walk into the last portal to complete the campaign.

## Checks

Run node --test tests/*.test.js and npm.cmd run build. Campaign tests cover 36 seeds over three difficulties, five layouts per seed, blocked exits, checkpoints, navigation and combat. An accelerated Chromium run moved directly between encounters, solved the entrance seals through test hooks, defeated foes using the combat controller, saved and continued in world three and reached the completion screen. This skips a real-time full traversal. Playtesting on target hardware and tuning each climate remain useful.
