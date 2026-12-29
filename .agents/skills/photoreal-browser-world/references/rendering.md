# Rendering decisions for an integrated GPU

## Build a coherent place

Begin with a measured plan. Pick the most important sight line into the building and one from a seat looking out. Block the main mass, negative spaces, silhouette, ground contact, entrances, stairs and facing façades at full scale. Check the views in a neutral material. A believable route has a foreground frame, a subject, depth beyond it and a place to walk next. Preserve a clear route around furnishings.

Generate modules from a single opening schedule. The same sill, jambs, transom and head should govern collision where appropriate, mullions, visible sky, light projection, portal culling and reflections. If one scene uses a miniature district, convert positions, clip distances and occluders at a single documented boundary. Store the forward and inverse transforms and test round trips.

Use a seed per persistent object. Pick a constrained palette of timber, stone, metal, painted plaster and fabric. Set grain direction per part. Preserve the texture origin under rotation and batching. Resolve narrow silhouettes in geometry and millimetre relief in filtered normals. Add edge radii only where highlights will resolve them. Avoid uniform dirt. Put wear at handles, nosings and drainage paths. Test for hovering feet, repeated stains, light leaks and impossible reflections by moving the eye sideways.

## Light and material response

Work in linear space for lighting. Decode color maps from sRGB. Treat packed depths, normals and roughness as data. Apply exposure and tone mapping once. Inspect bright windows and dark furniture in the same frame. Check for crushed shadows, pure white walls, clipped sky and unstable specular dots.

Use one sun vector and sky model across the room, landscape, reflection and shadow passes. Bake low-frequency visibility from openings and emitters. Reuse it as the light color changes. Cache direct shadows for static geometry. Preserve off-camera casters during rebuilds. Invalidate the affected cache when the sun, geometry or openings change. Project light through the actual opening. A solar radius of about 0.00465 radians gives a first estimate of penumbra width in metres from the distance to the blocker. Include the projected footprint for oblique rays. Keep warm floor return, cool sky fill and short contact shadows distinct. Use roughness to widen reflected openings. Check mirror rays from both sides of the glass.

For water, render the reflected scene only for a visible sheet. Clip against the physical surface, bound the scissor with a guard wider than the largest UV displacement and restore all state in a finally block. Use a separate visibility set for the reflected camera. Blend transmitted bed and reflected sky by Fresnel. Fade distant detail below the pixel footprint. Validate at both banks, low sun, rain, a moving view and a return visit.

Check rain from a dark room looking across the window, from under the entrance canopy and from an open terrace. A depth test against the camera cannot stop a rain streak on the indoor side of the glass. With constant wind, precompute each trajectory’s first intersection with static building volumes. Clip both ends at the impact point. Keep the impact data and visible trajectory synchronized if the wind direction changes.

## Vegetation

Construct a branching scaffold before adding leaves. Anchor the heel of each leaf at its petiole. Vary fork angle, taper, clump size and crown density with species and growth position. Use broad clusters of related color and a small range of leaf age. Keep visible sky gaps. Carry contact shade and litter down to the trunk, leave paths and drains open, and blend root tones into the sampled ground.

Use one wind field evaluated in stable rest space. Scale displacement from zero at the root and match displacements across joins. For every cell, conservatively bound its largest rotated shape plus maximum motion on each axis. Test reverse views and strong gusts. Sample canopy exposure from an existing shadow field where it pays for itself. Filter cutout coverage across mips, using alpha-to-coverage only for multisample targets. Provide a single-sample path for reflections.

For near grass, keep a reproducible field of small cells around the viewer. Rebuild records only at cell crossings and compact visible cells into a single draw. Reject cells outside the tip fade distance before running per-blade vertex work. Check a camera facing away from the grass, then turn back in place. Measure submitted vertices, CPU time and upload size as well as draw count.

## Frame budget and regression loop

At 30 FPS the entire display interval is 33.33 ms. The CPU and GPU overlap. Measure them independently instead of adding their durations. Warm shaders, textures and reflection targets before timed movement. Keep startup and peak memory as separate costs. Count full frame draw calls and triangles including depth, glass, reflection and offscreen work. Use disjoint timer queries when available and discard invalid samples. A software GPU can validate images and counts only.

| Finding | Experiment | Required check |
| --- | --- | --- |
| CPU stalls during turns | Cache world bounds, static wall coverage and unchanged visibility masks. Reuse typed arrays. | Rotate in place, enter a stair, return to a previous pose. Check allocations. |
| Excess vertex work | Reject cells first. Compact partly visible opaque batches in original order. | Move across cuts in both directions. Check source identity, full restore and exact RGB equality. |
| Expensive distant fragments | Move slowly varying math to vertices, precompute light transport or reject hidden fragments early. | Inspect silhouette, grazing reflections and adjacent frames under motion. |
| Texture pressure | Reuse immutable samplers and compatible array layers with the same UV orientation and mip policy. | Verify native detail, color space and disposal. Estimate bytes per mip chain separately from measured memory. |
| Spikes entering rooms | Prewarm unique programs and the first visible cache for the next route. | Record cold load and the longest gap over multiple visits. |
| Missing pixels at an opening | Draw a conservative superset, then isolate the visibility test by layer. | Test an offset eye, scissor edges, mirror, shaft and a full shadow refresh. |

Count displayed presentations in a half-open sliding second. Extract the browser display feedback between the route marks from one isolated foreground Chrome process. Keep original traces. Confirm the adapter, drawing buffer, MSAA, focus and detailed assets before accepting a result. Record the worst interval, p95 gap and stalls alongside the mean. Never translate a percentage of triangles saved into an FPS estimate.
