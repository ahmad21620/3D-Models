# VESPER

A local architectural lighting studio built with React, Three.js and custom shaders. The default preview uses http://127.0.0.1:4173/. Run `npm ci`, `npm run build` then `npm start` with Node 24. For editing use `npm run dev`. Keep the same host and port to see the same local designs.

## Using the studio

- Select the room name to switch interiors. Each room opens with a preset. Save a design to keep a copy in this browser. Undo reverses a room switch.
- Drag a handle along its mounting plane. Use the fixture name picker if handles overlap. Focus a handle and use arrows or Shift + arrows, or use Position and the ranges.
- Select Aim and drag the target or touch a surface below the light. The angle sliders offer the same adjustment. The wall fixture directs two opposite beams along its wall. Return to Light or Position to move the fixture again.
- Drag the room to turn or tilt it. The orbit control accepts arrows for rotation and Shift + Up or Down to tilt. Reset camera restores the original angle. Expand hides the inspector and product rail. Escape returns.
- Select an illustration to inspect the fixture. The plus control adds that model immediately. Each room takes up to 16 fixtures, subject to available mounting space. Off fixtures remain in the cost.
- Ctrl/Cmd + Z undoes room changes. Ctrl/Cmd + Shift + Z redoes them. Ctrl/Cmd + S saves a snapshot. Reuse an existing name to update that snapshot.
- Compare saved designs, the current layout or the original preset with a synchronized camera. Open either to resume editing.
- The bag represents the fixtures in the current room. Use the bag to change quantities, set a dollar budget or simulate a delivery order. No real payment, address transmission or shipping occurs. Use fictional contact details.

## Scope and testing

The preview uses WebGL 2, procedural furnishings, original generated artwork and material samples. Illumination and occlusion are artistic approximations. The design tool does not calculate certified illuminance or validate physical installation clearances. The camera travels between the two exposed faces of the model. The brief and reference images are in design/. Captures, motion samples and comparison pages are kept separately in evidence/.

The current room, budget, named designs and simulated receipts use localStorage. Undo and redo are session state. The browser's storage quota applies. Checkout fields are held in memory while navigating and cleared on completion.

Run `node tests/regression.mjs local` for the Studio verification checks. Run `npm test` with the preview server active and Edge installed. Tests use an isolated browser context with fictional details. `node tests/motion.mjs motion-local` records a pointer interaction and checks sheet motion, interrupted navigation and renderer fallback. On Windows, `tests/build.ps1` offers a fast alternative production build using esbuild.