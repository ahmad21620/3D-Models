# Obsidian project recipe

Work from the checkout root. The priority is the Walk scene in `src/obsidian`. Preserve the existing editor and saved layouts. Start a Vite dev server on port 5180, set `VESPER_URL=http://127.0.0.1:5180/` and use a fresh output directory for each run. The browser test hooks use private Vite transforms and must stay out of production.

## Where to make changes

| Concern | Files and key invariant |
| --- | --- |
| Scene handoff | `Walk.jsx`, `districtWorld.js`, `site.js`. Site units are 0.51 per metre. Apply the storey rise and site datum once. Keep the two projections depth-compatible. |
| Room surfaces | `model.js`, `surfaces.js`, `daylight.js`. Preserve finish IDs, metric grain, UV orientation and physical light openings. Use a tessellated panel for large near-eye surfaces. |
| Dynamic visibility | `spatialBatches.js`, `wallOcclusion.js`, `slabVisibility.js`, `visibleRooms.js`. Keep source indices and original instance order. Allow disagreement only by drawing a conservative superset. Ignore the angular depth test on stairs and outside its height interval. |
| Glazing and water | `curtainWall.js`, `siteGlass.js`, `water.js`, `waterSurface.js`, `atmosphere.js`. Share mullion divisions and weather. Keep mirror visibility independent. |
| Trees | `arbor.js`, `treeWood.js`, `sprays.js`, `treeVisibility.js`. Start smaller branches on parent joints. Align the first opaque texel with the twig, keep bend zero at the attachment and use the same atlas quadrant for cast shadows. |
| Verges | `sprays.js`, `foliage.js`, `sward.js`, `lawn.js`, `plantVisibility.js`, `turf.js`. Preserve the seeded layout. Keep the full source records even when few instances are visible. Recheck envelopes when changing shapes or gusts. |
| Indoor plants | `winter.js`, `leafBlade.js`. Match the central heel at (0, −0.5, 0) to the end of each stem. Keep indoor leaves still. |
| Rain | `rainShelter.js`, `landscape.js`. Clip each falling line at the first contact with the actual building. Both the line and the impact calculation must use the same wind slope and site datum. |
| Table settings | `cafeDetails.js`, `objects.js`, `Room.jsx`. Anchor details to the edited table ID. Suppress the setting when a lamp occupies the surface. Test undo and saved layouts. |

## Validation sequence

Use the repository's lockfile and installed Node toolchain. Pick an available Chromium executable with `VESPER_CHROMIUM` for the batch, reflection and hardware scripts, or leave it unset for installed Chrome.

```sh
npm run build
node tests/realism-streams.mjs
node tests/realism-visibility.mjs
node tests/realism-planting.mjs
node tests/realism-arbor.mjs
node tests/realism-frame-budget.mjs
node tests/realism-contacts.mjs
node tests/realism-occlusion.mjs
node tests/realism-access.mjs
node tests/realism-site-batches.mjs evidence/realism/day
VESPER_TIME=2 node tests/realism-site-batches.mjs evidence/realism/sunset
node tests/realism-lighting-pair.mjs evidence/realism/day evidence/realism/sunset
VESPER_TIME=3 VESPER_WEATHER=2 node tests/realism-walk-study.mjs evidence/realism/rain
node tests/realism-reflection-cull.mjs evidence/realism/mirrors
```

For tree changes, set `VESPER_TREES=1` on the walk study, site comparisons and paired check. These use the separate 18-camera tree route at 1152 × 648. Compare silhouettes from both sides of the street, branch connections from below, pavement shadows, the orchard through the glass and distant trees from the pier. Check the imported maple and its generated fallback independently. Keep the layout random stream separate from each tree's growth so new forks cannot relocate later trees.

For a lighting study, record the old and new solar vectors separately. The strict performance comparison requires identical sun and weather. Review the café wall, north studio floor, conference wall and the opposite diagonal glazing together before accepting a new angle. Check both morning and evening for shifts in which rooms receive sun. Compare the latest accepted walkthrough with the revision from the same camera. Include at least one full-size render to catch aliasing and visible card edges.

Audit the winter garden floor and ceiling after a 1 cm step, door edges when crossing into the lobby, diagonal window views and the waterline from the pier. For a shader change also inspect the road, shaded grass, glazed tower and café. Keep the full and optimized images if any RGB value differs. Avoid comparison thresholds that hide a missing sample.

For a real adapter use `VESPER_GPU` with its exact distinguishing name, run `node tests/realism-performance.mjs --integrated --768p --output=evidence/realism/device-a`, then repeat at `--1080p` in a new directory. Repeat on a second hardware family. Review each route in `complete.json`, including failures. Confirm browser focus and inspect the scene checks for the detailed maple, chairs and WebGL errors. Use the supplied frame checker on measured route files, omitting warmups and profiles. A headless software renderer is suitable for the camera comparisons only.

## Visibility baseline before the lighting revision

The baseline was revision `0fb76ca`. The updated Walk used the same noon camera matrices, 896 × 504 drawing buffer, four samples and zero wind time in Chromium. The table counts complete scene submissions including auxiliary draws. Use these measurements to choose the next experiment. They are specific to this geometry, projection and software renderer.

| Camera set | Original triangles | Updated triangles | Draw calls |
| --- | ---: | ---: | ---: |
| 11 fixed cameras | 5,995,310 | 4,199,216 | 2,193 → 2,124 |
| 18 cameras including the wider district | 10,601,316 | 7,876,676 | 3,699 → 3,613 |
| Winter garden | 499,798 | 468,046 | 210 → 226 |
| Grove | 1,816,772 | 1,567,802 | 563 → 558 |
| Pier | 245,030 | 34,180 | 51 → 41 |

These sets overlap. The grove alone still submits more than 1.5 million triangles. Profile that camera on the actual device before changing trees. Compare the cost of the cutout layers, close blades, distant office furniture and shadow receivers. The largest percentage saving came from the lakeside, where conservative water and mirror tests excluded work outside the visible footprint.

The original garden floor projected a single triangle across the planters at one eye position. Dividing the wide panel in local coordinates preserved grain and stabilized the view. A later test found five changed ceiling pixels and another found one changed façade pixel. Keeping the mezzanine overhang and partially clipped side runs in the depth test protected those samples. This is why exact image tests, small steps and the full reference path matter.

Additional visibility buffers have a real cost. Unique backing arrays for instanced attributes in the scene grew from 46,327,868 to 48,423,848 bytes. Reusing uniform colors and packing representable IDs into 16 bits saved 966,656 bytes compared with the intermediate build. This count excludes non-instanced geometry, interleaved ground cover, driver allocations and the CPU copies used to restore original records. Measure peak resident memory separately.

## Lighting and planting revision

The revised 18 daylight views submitted 7,778,051 triangles and 3,651 draw calls. The café went from 241,096 to 257,559 triangles and from 111 to 119 calls. The studio went from 442,374 to 434,268 triangles with 147 calls in both versions. These are geometry counts for two different lighting designs. The additional shader work still needs device timing.

An isolated comparison at the revised sun angle saved 57,680 triangles across the same 18 views by rejecting invisible grass cells. All 18 decoded images matched. The improvement was easiest to identify on the pier, where most grass was behind the viewer. Include a camera looking away from the subject when evaluating vertex cost.

For a new project, calibrate the wall and plant bounds to the new physical geometry. Recompute the size of the wind envelope, the height of each solid and the list of floor openings. Never copy a fixed visibility threshold without checking these assumptions against the new mesh.
