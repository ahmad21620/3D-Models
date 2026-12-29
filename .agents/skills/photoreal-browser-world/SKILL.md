---
name: photoreal-browser-world
description: Build or optimize a browser-based architectural walkthrough with detailed interiors, connected streets, convincing vegetation, daylight and water. Use for explorable WebGL worlds, Three.js rendering, integrated GPU frame pacing and visual regression testing.
---

# Build a detailed, walkable browser world

Deliver a working route, a visual comparison and a reproducible performance test in one iteration. Keep the requested subject central. For Obsidian, read [the project recipe](references/obsidian.md). For new scenes, read [the rendering guide](references/rendering.md).

## Set the constraints before modeling

- Record the subject, routes, scale, time of day, visual references, controls, weakest target device and screen sizes. When unspecified, use metres, Y up, 1.62 m eye height, 73° vertical field of view, a deterministic seed and 1366 × 768 with 4× MSAA. Also test 1920 × 1080 when practical. Preserve an existing app’s camera and accessibility choices.
- Check the project’s licenses. Prefer original procedural work and verified CC0 assets for unrestricted commercial use. Record author, source, license, proof and edits for each imported asset. Treat an unknown license as unresolved. Keep a working procedural fallback.
- Save a repeatable camera route with an approach, a doorway crossing in both directions, a dark interior looking out, near foliage, a long vista and a reflective surface. Include looking up, looking down and a return to the same pose. For each, save exact coordinates, heading, pitch, time, weather and light direction.
- Capture the existing build before altering it. If building from scratch, establish a first complete scene with every visible material and volume before measuring optimization.

## Construct and refine

1. Build the actual street-to-room path first. Share one coordinate system, room outlines, opening intervals and elevation data between architecture, collision, lighting, minimap, portals and occlusion tests. Walk the route before detailing it.
2. Model the silhouette, human-scale features, bevels, contact points and believable wear in that order. Resolve close-range surfaces in metric UVs. Break repetition with stable variations keyed to the original object. Keep hero details in the real scene and visible in relevant reflections.
3. Match sky, sun, glass, indirect light and ground contact. Add depth to vegetation, keep its roots planted and bind branch tips to shared wind. Use time and weather as shared inputs. Revisit the same cameras at noon, low sun and night.
4. Measure submission cost, shaded pixel cost, memory, uploads, loading and displayed frames separately. Work on the expensive pass at the worst pose. Use the guide for safe visibility bounds. Repeat measurements after each change. Avoid changing detail or render scale during movement.
5. Freeze seeds, projection, buffer, light and clock for paired tests. Compare optimized output against the same art with the new optimization disabled. For pure visibility edits require exact decoded RGB equality. For intended art changes inspect before and after visually. Test a tiny step across each near-plane risk, a rapid turn, a full restoration and a shadow refresh. Check console, WebGL, route completion, input and cleanup in production.
6. Verify hardware. Default to at least 30 displayed frames in every full rolling second on a weaker integrated GPU. Check multiple vendors or generations before generalizing. Count distinct Chrome display presentations during active movement, with a single foreground page. Reject software rendering, fallback geometry, hidden windows and reduced buffers. Keep cold load and warm movement separate.
7. Report verified gains and regressions by view. Supply small offline comparison files and the commands that reproduce the measurements. Identify missing hardware evidence and any remaining visual issues. Treat this workflow as a starting point for a new world, never a promise that an arbitrary scene reaches a particular frame rate.

## Included tools

Node.js 20+ works without npm dependencies. Run these commands from the skill folder.

- `node scripts/compare-views.mjs before after street hall` compares matching `street.json` and `hall.json` in both folders. Each file needs `error: 0`, `errors: []` and a `state` object with `position`, `yaw`, `pitch`, `fov`, `seconds`, `buffer`, `samples`, `gpu` and `totals` containing `calls` and `triangles`. Preserve seed, weather, key, floor, preset and sun metadata where available. Reset renderer statistics once before all passes. Keep screenshots alongside these files.
- `node scripts/frame-budget.mjs route.json` checks ordered `present` timestamps in milliseconds relative to the start mark and `duration` in milliseconds, optionally inside `trace`. The timing threshold also requires mean FPS ≥30, p95 gap ≤40 ms and fewer than two gaps over 100 ms. A failed gate exits nonzero. Timing-only mode does not certify the device.
- Add `--gpu="adapter substring"` to require `errors: []` and `before` and `after` samples containing `gpu`, `visible: "visible"`, `focus: true`, `samples: 4`, `error: 0` and matching `buffer` and `viewport` arrays. Confirm the adapter is integrated independently. Match the benchmark viewport to the agreed resolution.
