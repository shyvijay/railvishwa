# Phase 1 architecture

- **app/**: metadata, page and responsive styles.
- **components/Journey.tsx**: dashboard, controls, renderer lifecycle and state.
- **engine/railway/route.ts**: illustrative route metadata, range validation and segment classification. Replace with an independently licensed geographic provider in Phase 2.
- **engine/status/**: timetable, clock (Now or Replay), estimated position and speed, and daylight. Status does not depend on the renderer. A live source must supply a `LiveReport` with its observation time; without a fresh one the interface says timetable estimate, never live.
- **engine/scene.ts**: Babylon.js WebGPU initialization with WebGL fallback, camera presets, lighting and cleanup.
- **engine/terrain/world.ts**: bounded rolling procedural chunks and two graphics presets.
- **engine/train/coach.ts**: original procedural coach and rolling stock. Later replace with licensed or custom GLB assets.

## Review checklist
- Start, pause, seek, restart and verify arrival stops.
- Change all three camera modes and day/night.
- Change quality repeatedly and check for sustained rendering.
- At 375px width and desktop, verify controls remain visible and keyboard operable.
- On browsers with/without WebGPU, verify renderer selection and readable fallback.
- Ensure simulation label is always prominent outside fullscreen.
- No production deployment or merge before review.

## Next phases
Actual rail alignment and DEM, terrain tile streaming, detailed GLB rolling stock, station/tunnel modelling, verified live train data adapter, weather, audio and device benchmarking.

## Phase 1.1 regression coverage
- Terrain triangle winding is checked for upward-facing normals.
- Seam height agrees between neighboring chunks; placement uses mesh triangle interpolation.
- Chunk slot ownership uses modulo indexing and only repopulates newly entering chunks.
- Thin instances batch sleepers and trees; static rolling stock meshes are merged by material.
- Explicit seek sequence separates UI position display from the simulation clock.
- Visual review still required with the actual browser renderer, in all camera modes.

## Phase 1.2 cinematic modules
`cinematic/procedural.ts` provides seeded 3D noise, domain warping, a constrained collapse grid for vegetation, a slope/elevation snow mask, and periodic dual-phase flow advection. `atmosphere.ts` builds and caches lighting-specific sky textures from approximate scattering and sampled volumetric density. `water.ts` creates an illustrative stream and updates a shared flow texture at bounded frequency. `cloth.ts` simulates a pinned curtain on the Cinematic preset. `scene.ts` applies lighting and moves the aerial camera farther back with a narrower field of view for telephoto perspective. Geographic features remain illustrative.

## Phase 2 geographic modules

- `railway/geography.ts`: projected local coordinates, source-qualified segments, distance/chainage conversion, interpolated terrain and smoothed non-surveyed rail height, local relative poses.
- `terrain/geoworld.ts`: fixed 250 m square terrain tile pool and 120 m rail chunk pool; mesh-aligned vegetation and curved track rendering. Only mapped sections activate the geographic world; other sections retain the procedural visual engine.
- `train/coach.ts`: per-coach relative position and yaw; cab camera follows the locomotive. No measured suspension, track superelevation or certified rolling stock.
- `components/RouteMap.tsx`: solid mapped lines and dashed approximate connectors, with simulated train marker.
- `scripts/geo-processing/`: offline data preparation, no public service calls during playback. See data provenance for partial coverage.
