# Obsidian and the village · Realism checklist

**Start with 13.** Work in numerical order, one item at a time. Mark a box only after its visual test and the relevant regression checks pass. Record the commit and evidence folder beside it. Keep captures and timings in ignored `evidence/`.

**Decision.** Rebuild the visual content and lighting in small, complete scenes. Keep Three.js and WebGL 2 for the first trials. Keep the floor plans, editor, navigation, saves, shopping and comparison behavior. Use real buildings, botanical specimens and measured surfaces as the visual standard. STRADA is one reference. Rain is out of scope. Leave existing weather controls intact.

**First milestone.** Make a short walk from a street tree across the curb and plaza into Obsidian's lift hall convincing. Also finish one furnished conference room looking back out through the glass. These two views test trees, grass, hardscape, glazing, office decoration and light together. Hold further rollout until they work at eye height, in motion and under more than one light condition.

| Order | Priority | Deliverable |
| --- | --- | --- |
| 01–04 | Foundation | Reproducible comparison, correct scale and one asset that survives editing |
| 05–10 | Highest · vegetation and interiors | A real branch structure, a furnished room, convincing leaves, materials, light and planted ground |
| 11–14 | Highest · entrance and interior design | A finished entrance walk, clear surfaces, stable edges and a decision on the renderer |
| 15–19 | Expand | Distinct room families, winter garden, planting, grounds and the other buildings |
| 20–22 | Water and atmosphere | Correct reflection geometry, depth, ripples and a coherent horizon |
| 23–25 | Acceptance | Full coverage, target GPU tests, editable sources and portable export |

## What the current build tells us

Audit of `feature/vesper-landscape` at `52e3b60`. Counts come from the default project, independent of anyone's saved design. The screenshots reviewed were the existing roadside, conference, lift hall and winter garden captures. This audit concerns the digital design.

| Observation | Consequence for the work |
| --- | --- |
| [Plant sprites](../../src/obsidian/sprays.js) build one 256² branch image and one grass image per call. The branch shader uses a sine of position for apparent sun, with shadow reception off. [Trees](../../src/obsidian/scenery.js) reuse those images across species and smaller plants. | More instances repeat the same leaf pattern. Keep spatial batching. Replace the plant sources, light response and distribution. |
| [Default furnishing](../../src/obsidian/plans.js) creates 567 task chairs and 357 desks. All 23 meeting rooms have the same table and six-chair pattern. [Presets](../../src/obsidian/project.js) assign the [Sola 60](../../src/model.js) to 230 of 253 lights. | A better chair will help hundreds of placements. Room composition and fixture use need separate design work. The winter garden's mirrored sofas and identical potted trees are particularly conspicuous. |
| A generated [chair](../../src/obsidian/objects.js) in Conference 1 has a measured mesh minimum of 3.5 mm. The [rug](../../src/obsidian/spatial.js) reaches 56.5 mm. The wheel bottoms intersect it by about **53 mm**. | Fix support heights before darkening shadows. Recheck moved items, desks, pots and table lamps. |
| The [top floor](../../src/obsidian/plans.js) uses a different diagonal from the one used to place its rooms. Rear wall centres in `6-16` and `6-17` are about **153 and 172 mm** off the facade line, measured perpendicular to it. [Room](../../src/obsidian/spatial.js) and [facade](../../src/obsidian/structure.js) mullions use separate spacing rules. | Check reveals, slab edges and doubled frames in section. These offsets are measured differences. Inspect the joins before calling any particular gap a rendering bug. |
| [Surface packing](../../src/obsidian/surfaces.js) stores four 512² monochrome fields and infers material identity from color. [Road, meadow](../../src/obsidian/landscape.js) and [water](../../src/obsidian/water.js) share a procedural noise source. | Recoloring should preserve material identity. Use independent surface measurements at the right physical scale. |
| [Walk lighting](../../src/obsidian/daylight.js) replaces part of the standard physical shader. Its sunlight is projected in room coordinates. [Bounce](../../src/obsidian/bounce.js) samples 48 floor patches into a 16 × 12 field. The [editor](../../src/obsidian/Room.jsx) uses a different light path. | One room can look plausible while the sun direction, material highlights or lamp response disagree across views. Compare the same objects under the same world light. |
| [Walk's exterior shadow](../../src/obsidian/districtWorld.js) spans 144 village units at 1024 pixels. With 0.51 village units per metre that is **about 28 cm per shadow texel** in the light's projection plane. | Fine leaf, curb and furniture shadows need local detail. Increasing the entire map's resolution is expensive. [Three.js shadow camera guidance](https://threejs.org/manual/pages/shadows.html) |
| The [water pass](../../src/obsidian/water.js) reflects the camera around zero. Lake and pool surfaces lie at −0.74 and +0.604. Surface sampling also flips Y. | Test perspective alignment separately for each elevation with known objects. More ripples would conceal the error from some angles. |

## 01–04 · Set up a fair comparison

- [x] **01 · Establish a visual target and a repeatable route.** Save exact poses, field of view, time, seed and viewport for the street tree, planter, entrance, lift hall `1-13`, Conference 1 `3-1`, North studio `3-0`, winter garden `2-10`, top diagonal, pier and pool. Capture a slow sidestep, a turn, a doorway crossing and a fast return. Include neutral daylight and grazing sunlight. Take stills during motion too.

  **Verified** · `f806527` · `evidence/realism/01/` · 11 fixed views, two dry presets and two diagnostic sun angles. All 56 repeated PNG pairs matched byte for byte on the HD 630. See `baseline/pairs/README.md` for photographic studies, `baseline/approach.webm` for the time-stepped route and `verified.json` for scope. Camera heights in the photographs are approximate. Input checks passed at 1366, 1280, 390 and 320 px.

  **Pass** when the current build can reproduce the same views twice. Pair each priority shot with a real photograph at similar height and lens. For Obsidian, start with the operator's project gallery and panorama links. Separate built photographs from marketing renders. Keep the existing seven-level interpretation. [Business Club's Obsidian project](https://bncb.ru/realized-projects/business-center-obsidian)

- [x] **02 · Measure time spent per frame.** Extend [the hardware test](../../tests/village-gpu.mjs) with dry walks through planting, glazing, a full office and a stair transition. Log CPU update time, draw calls, triangles, buffer size, sample count, frame intervals and long pauses. Time plant, room, shadow and reflection work separately with asynchronous GPU queries when supported. Discard disjoint samples. Otherwise use matched runs with one subsystem disabled and label those estimates. Check visible presentation in Chrome.

  **Verified** · `44405d3` · `evidence/realism/02/` · Measurement passed. Performance target missed. See `native/intervals.png`, `native/summary.json`, `transitions/` and `checks.json`. Chrome on the HD 630, 4x MSAA, three warm runs per route and resolution, cold entries, five-minute soak and separate asynchronous GPU timings. Warm arrival / office at 1366 reached 24.76-26.16 / 18.05-19.43 presented FPS. At 1920 they reached 14.45-15.55 / 11.62-11.71. The worst warm gap was 2049 ms on the stairs. The first draw after each floor change lost finish detail for a frame. Travel, portal, input and repeated camera checks passed.

  **Pass** when a baseline distinguishes CPU stalls, GPU work and dropped frames. The current test counts main framebuffer clears. It cannot prove how many frames reached the display. [Khronos WebGL 2 timing](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/) · [Chrome frame statistics](https://developer.chrome.com/docs/devtools/rendering/performance/)

- [x] **03 · Fix floor contacts, wall joins and window openings.** Set one metre convention for all new assets. Consolidate the district conversion used for drawing and [walking](../../src/obsidian/travel.js). At the 1.62 m Walk eye height the camera is only 0.826 village units above ground. Measure planter rims, street lights, door hardware and curb heights in that system. Derive finished floor, carpet, wheel, desk, lamp and shadow positions from their support surfaces. Give each wall, opening and glass plane a single owner. Fit reveals and edge trims to the actual shell without changing plan anchors or room IDs.

  **Verified** · `f17c747` · `evidence/realism/03/` · All 126 room floors and 21 furniture types checked. Maximum measured support error below 0.001 mm. Verified 85 windows, 117 glass spans, both cores, 12 stair round trips, editor gestures, save/reload and 69,497 portal rays. All 50 repeated camera comparisons and six first/cached frame pairs matched after corrections. See `final/`, `dimensions.json` and `verified.json`. The HD 630 short replay delivered 23.65 / 16.71 presented FPS at 1366 with 4x MSAA. The long floor rebuild remains open. A rail partly occludes one landing sign from below.

  **Pass** when furniture contacts its support to within a proposed 2 mm on flat surfaces, including after moving onto wood. Inspect the top diagonal and both stair cores in section. No exterior slivers through opaque walls, duplicate frames, coincident surfaces or changes to walkable routes.

- [x] **04 · Test one chair and one tree from model to browser.** Use a trial chair and tree in Blender or equivalent. Keep this first import small. Finish the artwork in 05–06. Keep source files, metre dimensions, pivots, UVs, editable finish slots, collision proxies, source URL and redistribution rights. Export glTF/GLB. Map assets to stable project IDs and reuse geometry across instances. Preserve selection and existing save semantics. Keep the old implementation selectable during the trial. The current [GLB export](../../tests/export-obsidian.mjs) is a useful baseline. It recreates materials by color and cannot serve as the editable source for the new work.

  **Verified** · `d82dca2` · `evidence/realism/04/` · The original chair and maple passed the import trial. `reference/` compares isolated WebGL and Cycles silhouettes, chair 99.46-99.62% overlap and tree 90.50-92.66%. `import/` verifies old and new named saves, editing, three fallbacks, matched map and Walk masks and 129 unchanged tree proxies. All 50 repeated camera comparisons and six first-frame pairs matched. See `verified.json`. Short HD 630 runs reached 25.64 / 17.60 FPS at 1366 with 4x MSAA. Worst stair gap 1383 ms. Leaf density and caster shadows need further work.

  **Pass** when an old save opens, a chair can be moved, rotated, recolored, undone, saved and reopened, and a tree has the same location and silhouette in map and Walk. Render the same cameras once offline in Cycles. If the offline image also looks artificial, fix the model, materials or arrangement first. If only the browser fails, compare lighting, filtering and shading. [glTF specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) · [Three.js loading](https://threejs.org/docs/pages/GLTFLoader.html) · [Instancing](https://threejs.org/docs/pages/InstancedMesh.html)

## 05–10 · Vegetation and the first furnished room

- [x] **05 · Build one street tree from roots to crown.** Choose a documented species. Study its trunk flare, fork angles, bark, leaf size and gaps in the canopy. Model the trunk, branch collars, taper and major forks in 3D. Follow branch direction with bark UVs. Attach twigs to branches and vary their response to available space. Model outer leaves where they break the skyline. Bake several twig clusters with color, opacity, normal and transmission information for the interior of the crown. Trim empty polygon area.

  **Verified** · `c2ef92f` · `evidence/realism/05/` · One field maple, 10.307 m tall. Four untextured crown and scaffold angles, bark from 0.976 m, sky and joined branches in `blended/`. All 911 shoot roots and 808 leaf stems checked on the GLB. The 97-frame pass, pause, reduced motion, phone layouts, unchanged map, travel, save and fallback checks passed. See `blended-motion/`, `attachments.json` and `verified.json`. Short HD 630 runs reached 23.14 / 18.41 FPS at 1366 with 4x MSAA. Worst stair gap 1549 ms. Slight bark stretching below one fork, dark backlit leaves and existing ground cover remain. The 6.46 MB close model is limited to this tree.

  **Pass** when the untextured tree still has a believable silhouette from four sides, the trunk is convincing from one metre, and looking up reveals connected branches and sky. A street honey-locust and a waterside river birch are candidate studies. [Morton Arboretum street tree](https://mortonarb.org/plant-and-protect/trees-and-plants/honey-locust/) · [River birch](https://mortonarb.org/plant-and-protect/trees-and-plants/river-birch/) · [SpeedTree cluster construction](https://docs.unity.com/en-us/speedtree-modeler/10/clusters)

- [x] **06 · Furnish Conference 1 as a real 4 × 6 m room.** Start with a dimensioned plan and two elevations. Resolve chair pullback, view of the display, glare, door access, table power and cable paths. Compare the current six seats with a smaller alternative inside the same room. Model seat cushions under tension, arm junctions, adjustment controls, caster forks, tabletop edge banding, recessed power and the screen's mount. Give glassware a rim and base. Vary use of the table and leave working space clear.

  **Verified** · `03957e5` · `evidence/realism/06/` · Compared three layouts and retained six seats. `verified.json` records 350 mm pullback, both routes from the door, 184 supported parts, all 18 seat edits, lamp persistence, legacy saves and Cycles comparisons. Reviewed 16 repeatable views in each light and `final/orbit.webm`. At 320 px a handle partially covers the selected seat. Quick HD 630 replay at 1366 x 768, 4x MSAA reached 21.38 / 16.84 FPS. The stair transition still stalled for 1.78 s. Performance is below the milestone target.

  **Pass** when the room works from the door, a seated eye, the window and beneath the table. Reject buried casters, unsupported hardware, identical place settings and unreachable seats. Preserve existing saved layouts. Use product specifications for proportion. [Chair dimensions](https://www.hermanmiller.com/en_us/products/seating/office-chairs/aeron-chair/specs/) · [Office settings in use](https://www.hermanmiller.com/en_us/research/categories/case-studies/mass-design-group/)

- [x] **07 · Make foliage respond to the scene.** Replace position-based brightness with sun direction, sky fill, crown occlusion and light transmitted through the back of a leaf. Give clusters shaped normals. Compare coverage-preserving mipmaps and alpha-to-coverage on the actual multisampled paths. Check the single-sample fallback. Anchor stems, bend branches with gusts and add smaller tip motion. Keep pause and reduced motion.

  **Verified** · `738b331` · `evidence/realism/07/` · `verified.json` records 12 repeatable light and live-glass views with no canvas alpha holes, 97 frames on foot, real GPU gust and root probes, motion settings, model fallback and all 129 collision discs. At 15 to 87 m, area stayed within 1.2% of the 2048-square reference on 4x MSAA and 1.8% with one sample. The single-sample edges are less stable. Shadows stay at rest. The quick HD 630 replay at 1366 x 768 delivered 21.45 / 17.46 FPS, with a 1.75 s stair pause. The performance target remains open.

  **Pass** when the same crown is recognisable front-lit, backlit and through glass. Rotate and approach slowly. Reject charcoal halos, sparkling pixels, sheets seen edge-on, synchronized swaying and missing foliage. Compare canopy coverage against a high-resolution reference downsampled to the test frame. [Leaf materials](https://docs.unity.com/en-us/speedtree-modeler/10/materials-and-maps) · [Coverage-preserving mipmaps](https://docs.unity.com/en-us/engine/6000.0/script-reference/unityeditor/textureimportersettings/mipmapspreservecoverage) · [Vegetation motion](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis)

- [x] **08 · Build a physical material library.** Use explicit finish IDs. Start with bark, soil, concrete, veneer, woven upholstery, powder-coated steel, brushed metal and glass. Set real repeat dimensions, grain orientation and edge construction. Store base color in sRGB, normal and roughness data as linear data. Keep directional light out of base color. Use millimetre-scale bevels appropriate to fabrication, larger radii on upholstery and true profiles on silhouettes. Bake fine seams and relief into maps.

  **Verified** · `a522430` · `evidence/realism/08/` · `swatch2/comparison.json` shows GLB round trip, eight test objects, neutral and grazing samples, desaturation, Walk and editor. `final/` contains 16 conference views. `verified.json` includes import, three-storey reuse, 24 pixel-identical stair comparisons, and HD 630 results at 1366x768 4x MSAA. The 12.24/12.28 FPS arrival/office replay misses the performance target. Room shading is still costly.

  **Pass** when the materials remain distinguishable in a neutral lighting test, at grazing angles and with color saturation reduced. Check the same samples in Walk, editor and GLB. A finish change must retain its grain, scale and physical behavior. [Khronos PBR](https://www.khronos.org/gltf/pbr) · [Color management](https://threejs.org/manual/pages/color-management.html) · [Blender bevels](https://docs.blender.org/manual/en/4.0/modeling/modifiers/generate/bevel.html)

- [x] **09 · Make one lighting system serve both sides of the window.** Compute a shared sun direction, sky, exposure and display transform per time preset. Diffuse daylight should enter through the actual openings. Test offline indirect lighting on the fixed shell using non-overlapping padded UVs. Exclude editable lights and furniture from fixed bakes. Sample local light probes for movable pieces and prefiltered surroundings for glossy surfaces. Keep direct lamp response live. Use the existing fixture dimensions and lumen ratings to set relative light output. Verify the spread of each type against the surface it should illuminate. Update a small local bounce estimate when a light changes. Reuse fixed data by zone and load only the active time set plus the next one needed.

  **Verified** · `41df348` · `evidence/realism/09/` · `sun2/comparison.json` compares nine Walk and Cycles cases. The four direct footprints overlap 88–99%, with no projected beam in five shaded or night cases. `fixtures2/` checks six emitters, budget, aim, color, dimming, reset and chair contact. Beam spreads are estimates. `corrected/` shows 26 matching occlusion comparisons after fixing a leaf through a wall. `verified.json` records the probe atlas, editor checks and 19.22/19.57 FPS Intel quick replay before the plant correction. Cold transitions remain slow.

  **Pass** when north, west and diagonal rooms receive sunlight consistent with their orientation. Compare noon, sunset and night in the browser and the offline render. Move a chair and switch a pendant off. No old shadow or light pool may remain. Test all six fixture types, aiming, dimming and color temperature. Preserve the budget. [Cycles baking](https://docs.blender.org/manual/en/latest/render/cycles/baking.html) · [Light probes for movable objects](https://docs.unity.com/en-us/engine/6000.6/manual/lighting-overview/direct-and-indirect-lighting/light-probes/light-probes) · [Three.js diffuse probes](https://threejs.org/docs/pages/LightProbe.html) · [Reflection filtering](https://threejs.org/docs/pages/PMREMGenerator.html)

- [x] **10 · Grow a complete verge.** Lay down a continuous grass and soil base with worn paths, tree shade and planting borders. Add irregular patches of different grasses, bent blades, low cover, dead thatch and leaf litter. Match the color at the roots to the underlying surface. Use actual blade geometry where the silhouette matters and trimmed clumps elsewhere. Keep a continuous ground layer to the horizon.

  **Verified** · `228b6c4` · `evidence/realism/10/` · `optimized/` covers 14 views at two sun angles, including curb height and the fifth floor. Disabling patch culling gave identical frames. The 30,596 placements use 162 buffers. `verge.json` checks 762,953 vertices with wind and four walks. Both 97-frame passes, 129 obstacles, mobile layouts, pause, import, editing and floor reuse passed. See `verified.json` and `optimized-walk/walk.webm`. Short HD 630 replays at fixed 4x MSAA recorded 18.15 / 20.97 FPS at 1366x768 and 9.42 / 11.49 at 1920x1080. The first 1366 stair visit stalled for 1.52 s. The performance target remains open.

  **Pass** when the verge reads as planted from standing height, low beside the curb and through a high window. No rectangular strips, bare rings around trunks, blades growing through paving or moving roots. Walk between trees with the same clearances. [Grass clumps and wind](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-7-rendering-countless-blades-waving-grass)

## 11–14 · Finish the entrance walk and decide how to scale

- [x] **11 · Design the entrance and lift hall as one arrival sequence.** Give the canopy real thickness, a drip edge, recessed light channels and aligned fixings. Detail the mounted Obsidian lettering, shadow gap, door hardware, threshold, recessed mat, glazing gaskets and base transitions. Place planters where soil depth, drainage and paths make sense. In the lift hall, replace the row of matching benches with a waiting area and a clear sightline to the existing circulation. Resolve ceiling service zones, air returns, lighting and access panels as one layout.

  **Verified** · `c0a7a4d` · `evidence/realism/11/` · `route.json` records 5616 steps from the plaza to Reception via the lift hall and back. `final/` contains 26 daylight and sunset views including the threshold, soffit, edge, sign and seating. `verified.json` records the build, controls at four sizes, layout and 24.69 / 29.70 FPS HD 630 quick replay. First staircase gap 1366 ms. Explicit layouts retained.

  **Pass** when someone entering can identify the entrance, lift hall and way toward reception. Check the sign at a shallow angle, the threshold looking down and the underside of the canopy. Lighting should reveal vertical surfaces and guide the route. [ERCO office lighting study](https://www.erco.com/en/designing-with-light/mediaassetpool/lighting-technology/lighting-analysis-work-6434/)

- [x] **12 · Finish the curb, concrete and asphalt together.** Model the actual joints, edges, curb returns and drainage where silhouettes change. Choose separate scanned surfaces for cast concrete, precast pavers and road aggregate. Add small roughness variation, construction bays, localized tire wear, repair edges, joint dirt and worn paint. Keep the aggregate correctly sized and avoid repeating stains. Use dry conditions.

  **Verified** · `ec6568e` · `evidence/realism/12/` · `final/` contains the 20 m dry walk and nine paired stationary checks. The footprint, 0.159 m kerb, 762,953 plant vertices, all seven levels and portal tests pass. `verified.json` records 31.07 / 28.21 FPS in a short HD 630 replay, with a 1433 ms first stair gap. The utility cut and drainage slots are material details.

  **Pass** when a 20 m walk reveals no obvious repeated patch, hovering paint, flickering seam or tile texture stretched across a curb. Compare pavement at arm's length and across the plaza.

- [ ] **13 · Diagnose every broken outline by cause.** Freeze wind and use the same slow pan for each comparison. Test a flat silhouette, then untextured depth, then the complete material. Fix intersecting or coplanar faces at the mesh. Widen or filter subpixel decorative seams. Use coverage-aware filtering for leaves, anisotropic sampling for oblique floors, and filtered normals or roughness adjustments for sparkling highlights. Fit a small, stable local sun shadow to the arrival zone and retain broad distant shade. Check contact underneath benches, pots and chair legs.

  **Pass** when railings, reveals, mullions and twigs keep continuous silhouettes at normal viewing size during a pan. Capture still and moving frames at the same pose. Verify actual sample counts and constant drawing-buffer dimensions. No motion-triggered blur. [Depth precision](https://learn.microsoft.com/en-us/windows/uwp/graphics-concepts/depth-buffers) · [Three.js alpha-to-coverage](https://threejs.org/docs/pages/Material.html) · [Texture filtering](https://threejs.org/docs/pages/Texture.html) · [Filament shading](https://google.github.io/filament/main/filament.html)

- [ ] **14 · Review the two finished scenes before multiplying them.** Compare current, replacement and offline reference at matched framing, exposure and output size. Review anonymous pairs in daylight and sunset, then the recorded walk. Judge botanical structure, contact, material scale, room use, believable light, edge stability and visibility separately.

  **Pass** when both scenes improve visibly, keep their functions and meet the performance test below. If the offline render is weak, return to 05, 06 or 08. If only real-time shading fails, isolate its most expensive pass. Consider a different renderer only after an equivalent small prototype with the same assets, camera, features and hardware demonstrates a measurable advantage. Keep the original working route until then.

## 15–19 · Expand the approved treatment

- [ ] **15 · Give Obsidian's public rooms individual purposes.** Start in Reception `1-5`, the auditorium `1-7` and the lobby café `1-0`. Design a staffed desk with accessible circulation, concealed storage, work lighting and wayfinding. Give the auditorium a presentation wall, sightlines and appropriate seating within its existing footprint. Give the café a service side, customer side, real equipment, storage and seating groups. Keep existing stair cores and floor elevations.

  **Pass** when each space is identifiable without its label and has clear entry, work and circulation areas. Check sightlines from the lobby and sitting height. Use the communal spaces in the [built project](https://bncb.ru/realized-projects/business-center-obsidian) for inspiration within our floor plan.

- [ ] **16 · Rebuild the winter garden as a planting design.** Use the actual light available in `2-10`. Group plants in layers with different leaf size, growth habit and maturity. Show soil, inner pots, planter rims and drainage. Arrange an asymmetric reading corner, a conversation group and a clear passage. Give sofas seat compression, seams and fitted cushions. Retain the editable furniture controls.

  **Pass** when it feels like an indoor garden from both stair approaches and from a seat. No mirrored halves, identical pots in a row, ceiling collisions or outdoor gusts indoors.

- [ ] **17 · Roll out room families with exceptions.** Start with North studio `3-0`, a narrow meeting room, the boardroom and a quiet lounge. Set out monitor arms, adjustable supports, cable trays, sockets, task light, acoustics, storage and localized signs of use. Vary density by activity. Use dimensioned alternatives for desk banks, huddle rooms and team sessions. Give parking, bike and service floors their own robust finishes, lighting and equipment. Keep default design changes separate from saved user arrangements and pricing.

  **Pass** when a contact sheet of all 126 areas shows intentional variation, sensible orientation and no automatic decoration placed in doors or aisles. Inspect repeated rooms side by side. Verify existing projects and all light costs before changing any presets.

- [ ] **18 · Extend planting and hardscape by habitat.** Place distinct tree families along the avenue, in sheltered beds, near the water and outside the homes. Build multiple silhouettes and ages per family. Preserve spacing for mature crowns. Vary soil exposure and underplanting according to shade and foot traffic. Spread the approved pavement, road markings, curb and concrete details through all routes.

  **Pass** when the same tree is visible approaching, passing, turning back and looking down from a high floor. Use projected size to simplify geometry gradually. Keep a visible representation at all ranges. Compare to a run with simplification disabled. [SpeedTree transitions](https://docs.unity.com/en-us/speedtree-modeler/10/level-of-detail)

- [ ] **19 · Unify glass, facades and views.** Keep the live [Walk panes](../../src/obsidian/curtainWall.js) and [editor projection](../../src/obsidian/editorVista.js). Check what is transmitted separately from what is reflected. Use local reflection captures for surrounding architecture where the horizon is insufficient. Replace repeated apartment imagery on the village's house fronts with room-appropriate depth and openings. Preserve the three residential editors.

  **Pass** when a sidestep reveals the right roads, plants, neighboring rooms and water through each tested opening. Walk outside and match window bays back to the plan. Reflections should grow at grazing angles without hiding the building interior head-on.

## 20–22 · Water and atmosphere

- [ ] **20 · Align the lake and pool.** Use a mirror per visible elevation. Reflect the camera about that surface, clip geometry on the wrong side and verify the included buildings, trunks, foliage and pier. Skip invisible passes. Start with flat water and test both perspective and overhead cameras.

  **Pass** when a vertical pole and its image meet at the waterline in each view with no sliding as the camera moves. Compare the projected endpoints with a reference mirrored model. [Three.js planar reflector](https://threejs.org/docs/pages/Reflector.html)

- [ ] **21 · Give the water depth and motion.** Build a shallow bottom and depth field. Combine broad directional undulation with smaller normal-map ripples. Use view-dependent Fresnel reflection, depth-dependent absorption and restrained refraction. Give the pool a visible tiled bottom and smaller waves. Start with a water index of refraction around 1.33, which implies about 2% reflection at normal incidence from air.

  **Pass** when the bottom is readable looking down in shallow water, distant water reflects the sky, and the shoreline, rocks and pier meet the water convincingly. Reject screen-locked glitter, opaque turquoise edges and identical pool and lake motion. [GPU Gems water simulation](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) · [Filament material properties](https://google.github.io/filament/Materials.html)

- [ ] **22 · Connect sky, distance and time of day.** Match horizon brightness, shadow direction, reflections and atmospheric contrast to the same lighting preset. Preserve detail in bright windows and shaded wood. Use distance-dependent haze where the scene needs depth. Check the dimmest stair landing and the brightest outdoor turn.

  **Pass** when entering or leaving the building produces no exposure jump or change of sun direction. Check sunrise, day, sunset and night from the same markers, including pause and reduced motion.

## 23–25 · Performance, preservation and release

- [ ] **23 · Reduce measured costs.** Batch repeated geometry by material and spatial cell. Track overdraw in foliage, shadow casters, draw submissions, texture memory, shader compilation, uploads and floor rebuilds. Compare compressed GLBs with the source at the target screen size. Trial KTX2 with UASTC for normals and packed occlusion, roughness and metalness. Compare ETC1S for color. Inspect leaf edges before committing to a codec. Preload before a view opens, retain a continuous visible representation and release unused resources.

  **Pass** when repeated floor changes stabilize in memory, no model appears abruptly and the chosen version improves measured cost without losing visible detail. [Khronos compression guide](https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/subpages/KTXArtistGuide_glTF-Transform.md) · [Three.js device support detection](https://threejs.org/docs/pages/KTX2Loader.html)

- [ ] **24 · Verify the whole application.** Repeat the route and timing protocol. Run the existing [regression suites](../../README.md#verification), [outdoor travel](../../tests/travel-world.mjs) and [portal checks](../../tests/portal-visibility.mjs). Include both stair cores, every plan, camera turns at windows, mobile controls, keyboard, fallback, reduced motion, undo, save/reload, comparison and checkout.

  **Pass** when the checks pass on the final build and the dry routes meet the agreed frame budget. Review real desktop and 390 px and 320 px layouts. A mobile viewport on the PC tests layout only.

- [ ] **25 · Preserve the building.** Keep editable models, texture sources, asset rights and a repeatable export recipe. Extend [the default GLB exporter](../../tests/export-obsidian.mjs) to preserve explicit materials, named objects and floor hierarchy. Separate fixed building fabric from furnishings. Define what the portable version omits, including live illumination, editing and animation.

  **Pass** when validation, an independent viewer and a Blender reimport confirm metre scale, seven levels, 126 areas, material assignments, controls for hiding floors in the source model, and visible fine detail. Check instancing support in the intended viewer. [Khronos validator](https://github.khronos.org/glTF-Validator/)

## Working test protocol

Run the affected views after each item. Repeat the full protocol at 02, 14 and 24. The numbers below are proposed targets. The prior [test](../../tests/village-gpu.mjs) recorded 52.7, 44.4 and 46.6 main framebuffer clears per second outdoors, in Conference 1 and at the stairs respectively on the Intel HD 630 at 1366 × 768. These are historical short samples from `evidence/village-performance.json`. Rebaseline with the new route before comparing.

1. Confirm the renderer string, browser version, power state, viewport, drawing buffer and actual sample count. Use 1366 × 768 on the HD 630 as the primary run. Keep the viewport's drawing buffer fixed during movement. Also report 1920 × 1080 separately.
2. Run each dry route three times after warm-up for at least 30 seconds. Add a cold first entry and a five-minute walk with repeated stair crossings. Record every run, including the worst. Compare identical camera paths, timing and weather.
3. Aim for at least **30 presented FPS** on each warm route with at least 95% of frame intervals at or below **40 ms**, and no recurring stalls over **100 ms**. Aim higher where the baseline allows. Report the worst location even if the average passes. If presentation data is unavailable, label the proxy and leave displayed FPS unverified.
4. Save matched stills, a short motion clip, timings and remaining defects in the evidence folder. Prefer fixing the expensive pass, redundant work or asset layout. Preserve sharpness, walkable area, actual views and object continuity throughout.

## Starter assets for the trials

See the [asset guide](assets/README.md) for the sources in use and their preparation. The remaining candidates still need evaluation. Derive browser versions at the size the camera can resolve. Keep a record of source and license for each adopted asset. The reference photographs and manufacturer examples above are visual studies only.

- **Trees and grass** — [Tree Small 02](https://polyhaven.com/a/tree_small_02), [Tree Bark 03](https://polyhaven.com/a/tree_bark_03), [Grass Medium 02](https://polyhaven.com/a/grass_medium_02) and [Leafy Grass](https://polyhaven.com/a/leafy_grass).
- **Ground and interiors** — [Concrete Pavement](https://polyhaven.com/a/concrete_pavement), [Rough Concrete](https://polyhaven.com/a/rough_concrete), [Asphalt 02](https://polyhaven.com/a/asphalt_02) and [Modern Arm Chair 01](https://polyhaven.com/a/modern_arm_chair_01).
- **Rights** — Poly Haven identifies its asset files as CC0. Check the website terms separately. [Poly Haven license](https://polyhaven.com/license)
