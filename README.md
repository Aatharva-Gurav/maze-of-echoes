# Maze of Echoes

Phase 1 is a single-room movement prototype. It needs a modern desktop browser with WebGL 2 and a keyboard. The gateway is a local export of the [Higgsfield Archive Gateway scene](https://higgsfield.ai/3d-jutsu/735794f4-4cf0-4cea-b0df-70e3ca9f6fd6), revision 1. No API key or service connection is needed at runtime.

## Start locally

Open PowerShell in the project folder with Node.js and npm installed. Development used Node 26.15.0.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the Local URL printed by Vite. Use Ctrl+C to stop the server. On subsequent runs you only need the second command unless dependencies have changed.

For a production check run `npm.cmd run build`, then `npm.cmd run preview` and open the printed URL.

## Check the prototype

- Open Settings. Low, Balanced and High cap the render scale at 0.7, 1 and 1.5 respectively. Motion starts from the device's reduced-motion preference. Changes apply immediately and last until reload.
- Play switches to an elevated view. Move the gold crystal with WASD or arrows. The edge of the practice area stops movement. Escape or Back to menu returns you to the title.
- Try each of the four future features. Each opens an explanation and has no online behavior.
- Resize the window and repeat Play and Back. Check that the canvas still fits and that the browser console stays clear.

## How it fits together

React owns navigation and dialogs. App loads the engine once and forwards settings. The engine owns the camera, renderer, resize listener and animation loop. The shared Archive stays mounted between views. Movement listeners only exist during play. On unmount, the engine releases the GPU resources, renderer and listeners.

The hall uses instanced blocks. The portal uses a procedural shader. The model supplies the steps, rings and runes. The GLB node names Azure, Runes and Bronze control material overrides in archive.js. Keep those names if replacing the export.

Procedural mazes, accounts, network play, audio and progression are outside this prototype.
