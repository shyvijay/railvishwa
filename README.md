# RailVishwa

A train status site you can ride. It shows where the train is, its next stop and when it is due, from the coach window, the cab or overhead. First train: Deccan Queen (12124), Pune–Mumbai.

**Now** follows Indian time and the published timetable. **Replay** runs the same journey on a clock you control. No live feed is connected: position and speed between stops are estimates, and delay reads "Not known".

- `src/engine/status/timetable.ts`: stops and times, with sources. Check them when the timetable changes.
- `src/engine/status/status.ts`: turns a time into position, speed, next stop and phase. `statusAt` also accepts a `LiveReport` (delay, observation time, source); reports older than ten minutes are ignored.
- `src/engine/status/daylight.ts`: picks the light from the real sun.

## Phase 1 background

Browser-based virtual railway journey, starting with Deccan Queen (12124), Pune–Mumbai. This is an explicitly simulated prototype, not live GPS, CCTV, or an accurate geographic reconstruction. Route reference locations and distances are illustrative and do not represent a verified timetable.

## Run locally

Node.js 22+ and npm. Run `npm ci`, `npm run dev`, then open http://localhost:3000. No API keys or paid assets required.

`npm test` runs simulation unit tests; `npm run typecheck` checks TypeScript; `npm run build` creates the deployable Next.js build.

## Features

Three cameras (passenger window, locomotive-front view, aerial), pause/restart/seek, 1–10× playback, day/night, adaptive quality preset, responsive desktop/mobile UI, and WebGPU with WebGL fallback. Procedural scenery and original procedural train meshes have no external asset dependencies.

## Phase 1 limitations

Linear track and approximate landscape, simplified coach geometry, no station models or real terrain datasets; no actual GPS, train search, weather, audio, or live tracking. Night lighting is stylized. GPU/mobile performance has not been benchmarked. Phase 2 replaces illustrative routes with licensed geographic geometry.

See [architecture](docs/architecture.md) for module boundaries and review checks.

### Phase 1.1 visual corrections

Upward-facing terrain triangles, continuous heightfield seams, mesh-aligned vegetation placement, GPU-instanced concrete sleepers/trees/rocks, a bounded tile ring, improved coach and instrumented cab, procedural surface textures, atmospheric sky and bounded shadow maps. Models remain original procedural approximations, not photogrammetry or a verified Deccan Queen asset. CPU/NullEngine tests do not establish GPU FPS or visual approval.

### Phase 1.2 cinematic rendering

- Domain-warped procedural terrain and seeded wave-function-collapse vegetation zones.
- Approximate single-scattering sky colors plus ray-integrated 3D cloud density baked into a sky texture (4 or 8 samples; not dynamic real-time volumetric clouds).
- Day, Golden hour (warm ridge highlights), Blue hour and Night lighting.
- Optional longer focal-length aerial camera with increased camera distance.
- Dual-phase animated procedural flow texture on an illustrative stream, not a geographically mapped river.
- High/Cinematic preset animates a pinned Verlet curtain; Balanced keeps it static.
- An elevation/slope snow mask is available for future alpine routes, explicitly disabled on Deccan Queen.

No live GPS, real terrain source, video export, or external paid resources are included. The view is a real-time simulation, not prerecorded video.

### Phase 2 — Geospatial corridor (partial coverage)

- Approximately 79.8 km of connected OpenStreetMap railway graph geometry: Kamshet–Lonavala–Khandala–part of Bhor Ghat, Kalyan–Thane–Dadar. Other sections use station-anchored approximate connectors and retain procedural scenery.
- 1,750 SRTM elevation samples across 250 cross-sections and seven lateral offsets; rendered heights are interpolated, not a 30 m resolution terrain raster.
- A source-labelled corridor map, simulated position and surface elevation, fixed-size terrain tile and rail chunk pools, and coach/cab alignment to curved track.
- The railway graph path is not an authoritative operational track or verified train itinerary. Distances remain illustrative demo chainage. Bridge and tunnel tags are preserved, but their structures have not been reconstructed. Terrain is cut visually around the track; grades are not surveyed.
- Attribution: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0; [SRTM NASA/USGS via OpenTopoData](https://www.opentopodata.org/datasets/srtm/). See [data provenance](src/engine/railway/data/README.md). No runtime network or paid services required.
