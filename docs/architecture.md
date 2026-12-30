# Phase 1 architecture

- **app/**: metadata, page and responsive styles.
- **components/Journey.tsx**: dashboard, controls, renderer lifecycle and state.
- **engine/railway/route.ts**: illustrative route metadata, range validation and segment classification. Replace with an independently licensed geographic provider in Phase 2.
- **engine/simulation/clock.ts**: deterministic speed and progression; separate from rendering. Live data integration must add a timestamped source and freshness indicator, never reinterpret this simulation as GPS.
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
