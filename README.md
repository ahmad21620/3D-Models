# VESPER / Obsidian

This branch is the local four-building edition. The original lighting studio is on main. Use Node 24, run `npm ci`, `npm run build` and `npm start`, then open [the village](http://127.0.0.1:4174/). The Vite build outputs to dist-obsidian. The separate legacy production bundle and Helsinki deployment are unchanged. Use `npm run dev` for live editing. Projects and receipts belong to the current browser and origin.

## Explore

- Drag the landscape or use left and right arrows with the model focused. Choose a building directly or by name. In the room viewer, drag to tilt and orbit or use the arrow keys with the model focused. Reset returns to the original view.
- Obsidian opens as a sectional model. Choose a floor by selecting the slab, dragging vertically on the building or using the floor list. Open the selection to see a furnished plan. Each area opens independently. Narrow screens provide a scrollable area list.
- Walk floor starts facing a staircase. Walk from a room view starts in that area. Drag to look, use WASD to move, left and right to turn, up and down to walk or the on-screen pad to move. Approach the stairs from the hall, take the left flight to ascend or right to descend, cross the landing, then turn around and continue. Both cores serve all seven levels. Use View area to see the current room as a cutaway. Select the minimap header to expand it. Escape closes the expanded map before exiting Walk. North is up and the orange marker shows your heading.
- The [seven plans](https://analysmoscow.businessclub.works/obsidian-3d/) informed the footprint, distribution of workstations and conference suites, diagonal wing, partial lower levels, circulation and top-floor setback. This is a conceptual redesign. Suite boundaries, furniture, landscape, stair and door details are interpreted. No original implementation, issue records or PDF files are required at runtime.

## Viewing and saved layouts

Obsidian and all three homes open in viewing mode, including existing room links. The viewers read the saved draft and keep changes to time of day in memory. Furniture and light editing, shopping, save controls and their shortcuts stay unavailable. To build the authoring version, set `editingEnabled` in `src/viewMode.js` to true and rebuild. This source switch controls presentation only.

### Authoring build only

Use the illustrated selector and light handles to edit brightness, temperature, position, direction and power. Open Technical Details for fixture specifications. Use the shelf to inspect and add products. Rotate and tilt the cutaway by dragging the model. In Aim mode, drag the target or adjust the sliders.

In the Obsidian editor, choose Furniture to add items, select a piece directly or by name, drag its handle or use the position controls, rotate, replace or remove it. Selectable finishes depend on the item. The shelf scrolls horizontally. Table lamps need an available support. Access to doorways is reserved. The geometric checks are approximate.

Obsidian saves, comparisons and fixture totals include the entire building. The comparison shows the current area in both projects and the full cost of each project. Set a fixture budget from the bag. Furniture edits carry no charge. The three original residential interiors retain their own room-scale lighting workflow, with shared residential designs and checkout. Ctrl/Cmd+Z undoes edits, Ctrl/Cmd+Shift+Z redoes them, Ctrl/Cmd+S opens Save. Undo history is for the current session. Local storage quotas apply.

Checkout is simulated. Use sample contact details. The application does not send an order or process payment. The 3D views require WebGL 2. Without WebGL, use the selection lists and editor controls. Lighting, construction and walking are visual approximations.

## Obsidian lighting assets

Walk uses scanned material layers, per-room floor occlusion and local reflections. The lobby café retains its dedicated floor lightmap and glass captures. For the other rooms, moving a preset fixture or piece of furniture switches that room to live contact shadows, lighting volumes and the generic environment until the layout matches again. Exterior views through the glass always use the live scene.

After changing a preset, room order, geometry or lighting, start Vite on port 4174. Use Chrome with the detailed chair model available. Run these commands in order from the project root.

```sh
node design/obsidian/assets/building_bake.mjs --shadows
node design/obsidian/assets/building_bake.mjs --reflections
node tests/realism-building.mjs evidence/realism/rooms --fitted
```

The first pass projects the furniture onto each finished floor from hemisphere, window and ceiling samples. The second pass captures the lit rooms with recursive reflections disabled. Keep both WebP files and the probe centres in `public/finishes/building-*` together. The survey checks camera access and lighting coverage for every area, then moves and restores a fixture and desk. Run `node tests/realism-performance.mjs --building --1080p --output=evidence/realism/native` with a fresh output directory to measure presented frames on the Intel HD 630. Add `--profile` for separate GPU timings.

## Verification

With the preview running at port 4174 and Edge installed, use a fresh output directory name for each capture series. The scripts use isolated browser contexts.

- `npm test` exercises the default read-only rooms and homes against the running app. Use `npm run test:editor` with the authoring build for the retained residential lighting, shopping and design workflows. The building and district editing tests below also require that build.
- `node tests/realism-viewer.mjs evidence/realism/viewer` checks the default desktop and mobile viewers, gestures, keys and unchanged storage.
- `node tests/realism-wayfinding.mjs evidence/realism/maps` checks compact and expanded maps, Escape and the return to the plaza after visiting upper levels.
- `node tests/realism-mips.mjs` verifies linear-light filtering and reads back every mip level of the finish, grass and reflection arrays in Chrome.
- `node tests/realism-stair-motion.mjs evidence/realism/stairs` compares both cores and both directions with full projection at each floor transition.
- `node tests/atlas.mjs atlas-run` records motion from the village into the studio, walking and return.
- `node tests/building.mjs project-run` exercises furniture, lighting, saving, comparison, budget, checkout and stairs.
- `node tests/district.mjs district-run` visits all three residences and seven plans, checks all six fixture types and samples frame intervals.
- `node tests/realism-garage.mjs evidence/realism/entrances` runs both stairwells and the street ramp in both directions in Chrome. It checks clearance across the rendered openings and saves each camera view. Use `node tests/realism-ramp-view.mjs evidence/realism/ramp` for the angled view comparisons and `node tests/realism-performance.mjs --garage --1080p --output=evidence/realism/garage-native` for displayed frame timing.
- `node tests/landings.mjs stairs-run` tests the 320 px viewport and stair round trips using the visible map position.
- `node tests/accessible.mjs fallback-run` checks reduced motion, unavailable WebGL, named saves and restoration.
- `npx esbuild tests/geometry.js --platform=node --format=esm --bundle --outfile=dist-obsidian/geometry.mjs` followed by `node dist-obsidian/geometry.mjs` checks preset furnishing overlaps, reachable entries and both stair cores. Rebuild before distributing the preview to exclude the test bundle.
- [Design brief](design/obsidian/brief.md) and [selection record](design/obsidian/commit.md). Local evidence is excluded from Git.

### Walk lighting and planting

The midday preset sends light through the north windows from the east, and the lower sunset beam arrives from the west. Both scenes use the same sun. In Walk, the projected window frames shape the beam and the existing storey depth map supplies furniture shadows. The polished floor picks up the garden rails and lift hall lighting. Moving a rail in `gallery.js` or `arrival.js` also requires updating the reflection coordinates in `daylight.js`. The room probes and pavement reflections remain approximations of the original setting.

The café reuses the project’s lake print. Short grass uses a small grid around the viewer. Only cells in range and in view reach the draw buffer. The cell bounds include wind movement. Rain trajectories end at the first contact with Obsidian’s façade, setback or roof. The garden checks fit the actual curled mesh inside the planter footprint.

### District trees

The planting survey in `scenery.js` fixes the trees and walking clearances. Each tree then grows from its own position seed in `arbor.js`. The oaks, poplars, fruit trees, willows, courtyard olives and street trees differ in branching, leaf direction and crown width. The detailed field maple keeps its imported geometry. Broadleaf shoots use its four existing texture tiles. Generated shoots and a procedural trunk cover a failed model load.

Each folded spray starts at a joint on a tapered branch. Shade varies with the depth of the foliage, the height of the shoot and the angle of the sun. The wood and the shoot base sample the same gust. Walk filters contiguous branch groups for each camera, including water reflections, and restores the original order when the view changes. Keep the four linked shoot attributes together when editing `treeVisibility.js`.

### Walk rendering checks

Run `node tests/realism-planting.mjs`, `node tests/realism-streams.mjs`, `node tests/realism-visibility.mjs` and `node tests/realism-frame-budget.mjs` for instance order, texture alignment, wind clearance, buffer reuse and timing calculations. For camera checks, start a development server with `npm run dev -- --host 127.0.0.1 --port 5180 --strictPort`. The scripts instrument the development modules in a private Playwright context. Keep that server running and use a fresh output directory for each run.

```sh
export VESPER_URL=http://127.0.0.1:5180/
node tests/realism-site-batches.mjs evidence/realism/day
VESPER_TIME=2 node tests/realism-site-batches.mjs evidence/realism/sunset
node tests/realism-lighting-pair.mjs evidence/realism/day evidence/realism/sunset
node tests/realism-reflection-cull.mjs evidence/realism/water
```

The first two runs replay 20 cameras at 896 × 504 with wind and 4× MSAA. Each compares the optimized scene with a second pass that draws the full indoor, shell, plant and site batches within the existing room and cell selection and disables the floor test for visible water. Both passes use the same materials, lighting and geometry. Inspect the PNGs and `report.json` for pixel differences, triangle counts and draw calls. The garden views are 1 cm apart to catch floor projection errors. Set `VESPER_CHROMIUM` to a local Chromium executable for these image checks if Chrome is unavailable. Software rendering can verify the images. Triangle counts alone cannot establish frame rate.

The paired check rejects two runs with the same sun or mismatched cameras. On slow software renderers, `VESPER_READY_MS=270000` extends the startup timeout without changing the timing thresholds.

For tree changes, run `node tests/realism-arbor.mjs` to check attachments, street clearance, triangle order and complete restoration after culling. Set `VESPER_TREES=1` for the walk study or the three site comparison commands above to use 18 tree views at 1152 × 648. Include the same setting on both runs and the paired check.

For a visual baseline, run `node tests/realism-walk-study.mjs evidence/realism/before` and repeat in a fresh `after` directory with the same browser and updated server. The script captures 18 still views with the wind clock at zero. Set `VESPER_TIME=3` and `VESPER_WEATHER=2` for rain at night, or leave both unset for clear daylight. Use the [photoreal-browser-world skill](.agents/skills/photoreal-browser-world/SKILL.md) for the rendering workflow and portable comparison tools.

```sh
node .agents/skills/photoreal-browser-world/scripts/compare-views.mjs \
  evidence/realism/before evidence/realism/after \
  street entrance studio conference hall planter garden diagonal pier pool mullions grove cafe slope front near road lakeside
```

### Integrated GPU benchmark

Run this command on the physical test device with installed Chrome. Keep the benchmark in the foreground and close competing 3D views. Replace the example adapter with a distinctive substring of the intended WebGL renderer name. Repeat on each target GPU and record the power mode.

```sh
npm run benchmark:walk -- --768p --gpu="Intel(R) UHD Graphics 620"
```

The command starts a temporary loopback server and saves results under `evidence/realism/device-<timestamp>`. To reuse a running dev server set `VESPER_URL`. To name a fresh directory use `--output=...`. The adapter can also be supplied through `VESPER_GPU`. The legacy default is `HD Graphics 630`.

The benchmark warms up and measures the street entrance, office stairs, café, roof, ramp and pier. It rejects software adapters, loss of focus, missing detailed models, reduced drawing buffers and changes to 4× MSAA. Use `--1080p` for 1920 × 1080 or omit both resolution flags for both sizes. Use `--quick` only to check the setup.

Review `complete.json` and the per-route traces. Every measured route must average at least 30 displayed FPS and show at least 30 distinct presentations in every full sliding second. The pacing checks require a 95th-percentile interval of at most 40 ms and fewer than two gaps over 100 ms per route. Match the slowest window and longest gap timestamps to route samples before changing the renderer.
