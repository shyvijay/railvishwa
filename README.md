# RailVishwa · Phase 1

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
