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