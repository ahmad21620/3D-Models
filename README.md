# VESPER / Obsidian

This branch is the local four-building edition. The original lighting studio is on main. Use Node 24, run `npm ci`, `npm run build` and `npm start`, then open [the village](http://127.0.0.1:4174/). The Vite build outputs to dist-obsidian. The separate legacy production bundle and Helsinki deployment are unchanged. Use `npm run dev` for live editing. Projects and receipts belong to the current browser and origin.

## Explore

- Drag the landscape or use left and right arrows with the model focused. Choose a building directly or by name. VESPER in the studio header returns to the village.
- Obsidian opens as a sectional model. Choose a floor by selecting the slab, dragging vertically on the building or using the floor list. Open the selection to see a furnished plan. Each area opens independently. Narrow screens provide a scrollable area list.
- Walk floor starts facing a staircase. Walk inside the editor starts in that area. Drag to look, use WASD to move, left and right to turn, up and down to walk or the on-screen pad to move. Approach the stairs from the hall, take the left flight to ascend or right to descend, cross the landing, then turn around and continue. Both cores serve all seven levels. Use Edit area to enter the current room's studio.
- The [seven plans](https://analysmoscow.businessclub.works/obsidian-3d/) informed the footprint, distribution of workstations and conference suites, diagonal wing, partial lower levels, circulation and top-floor setback. This is a conceptual redesign. Suite boundaries, furniture, landscape, stair and door details are interpreted. No original implementation, issue records or PDF files are required at runtime.

## Edit and save

Use the illustrated selector and light handles to edit brightness, temperature, position, direction and power. Open Technical Details for fixture specifications. Use the shelf to inspect and add products. Rotate and tilt the cutaway by dragging the model. In Aim mode, drag the target or adjust the sliders.

In the Obsidian editor, choose Furniture to add items, select a piece directly or by name, drag its handle or use the position controls, rotate, replace or remove it. Selectable finishes depend on the item. The shelf scrolls horizontally. Table lamps need an available support. Access to doorways is reserved. The geometric checks are approximate.

Obsidian saves, comparisons and fixture totals include the entire building. The comparison shows the current area in both projects and the full cost of each project. Set a fixture budget from the bag. Furniture edits carry no charge. The three original residential interiors retain their own room-scale lighting workflow, with shared residential designs and checkout. Ctrl/Cmd+Z undoes edits, Ctrl/Cmd+Shift+Z redoes them, Ctrl/Cmd+S opens Save. Undo history is for the current session. Local storage quotas apply.

Checkout is simulated. Use sample contact details. The application does not send an order or process payment. The 3D views require WebGL 2. Without WebGL, use the selection lists and editor controls. Lighting, construction and walking are visual approximations.

## Verification

With the preview running at port 4174 and Edge installed, use a fresh output directory name for each capture series. The scripts use isolated browser contexts.

- `npm test` exercises the retained residential lighting, shopping and design workflows.
- `node tests/atlas.mjs atlas-run` records motion from the village into the studio, walking and return.
- `node tests/building.mjs project-run` exercises furniture, lighting, saving, comparison, budget, checkout and stairs.
- `node tests/district.mjs district-run` visits all three residences and seven plans, checks all six fixture types and samples frame intervals.
- `node tests/landings.mjs stairs-run` tests the 320 px viewport and stair round trips using the visible map position.
- `node tests/accessible.mjs fallback-run` checks reduced motion, unavailable WebGL, named saves and restoration.
- `npx esbuild tests/geometry.js --platform=node --format=esm --bundle --outfile=dist-obsidian/geometry.mjs` followed by `node dist-obsidian/geometry.mjs` checks preset furnishing overlaps, reachable entries and both stair cores. Rebuild before distributing the preview to exclude the test bundle.
- [Design brief](design/obsidian/brief.md) and [selection record](design/obsidian/commit.md). Local evidence is excluded from Git.