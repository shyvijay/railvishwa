# Phase 1 architecture

- **app/**: metadata, page and responsive styles.
- **components/Journey.tsx**: dashboard, controls, renderer lifecycle and state.
- **engine/railway/route.ts**: illustrative route metadata, range validation and segment classification. Replace with an independently licensed geographic provider in Phase 2.
- **engine/status/**: timetable, clock (Now or Replay), estimated position and speed, and daylight. Status does not depend on the renderer. A live source must supply a `LiveReport` with its observation time; without a fresh one the interface says timetable estimate, never live.
- **engine/scene.ts**: WebGL2 engine, cameras, light and exposure, sky, shadows, finishing effects and cleanup.
- **engine/world/**: everything outside the train.
  - `world.ts` keeps the train at the origin and moves the world past it, relative to a nearby anchor so distances of 60 km keep their precision.
  - `land.ts` gives height, distance to the line, town density and forest for any point. `terrain.ts` builds tiles from it, finer near the train, a few milliseconds per frame.
  - `sky.ts` computes scattering for the sun's elevation, including below the horizon. `look.ts` plugs ground colouring, haze and headlight into Babylon's standard material.
  - `plants.ts`, `track.ts`, `places.ts` place instanced trees, grass, track, stations and buildings, repeatably for each map cell. `textures.ts` paints the textures.
  - `public/world/ghats.bin` is the packed Bhor Ghat relief, made by `scripts/geo-processing/bake_heights.ts`. Without it the view falls back to generated hills.
- **engine/train/coach.ts**: the coach and cab interiors, and a plain outside used by the film and if the model file cannot load.
- **engine/train/model.ts**: loads `public/models/train.glb.gz` (locomotive, coach, saloon, seats, cab, suburban cars and people, about 1.6 MB, built with Blender by `scripts/models/build_train.py`), gives it paint, steel, glass and lettering, and places the coaches. Balanced draws 5 coaches, Cinematic 9. The cab's speedometer and screen follow the estimated speed; its other dials are fixed.
- **engine/sound.ts**: horns, running sound and wheel clacks from real recordings (`public/sounds`, credits there); the rest made in the browser from noise and tones, which also stand in if a recording does not load. Starts only when the listener turns it on.
- **engine/world/traffic.ts**: suburban trains as scenery. Positions are a pure function of the clock, so seeking a replay always shows the same trains. Tests check that no two share a track.
- **engine/world/crowd.ts** and **people.ts**: people as scenery. `crowd.ts` decides where they stand, sit and walk, as plain numbers that tests check. `people.ts` draws detailed figures near the viewer and simple ones farther away.
- **engine/world/overpasses.ts**: road flyovers with traffic and public footbridges. `underOverpass` keeps trees, homes, walls and buildings clear of them.
- **engine/world/birds.ts**: flocks by place (egrets over fields, kites over the ghats, pigeons and crows in town), gone after dark.
- **engine/world/traffic.ts**: local trains. `localTrack(n, m)` in `corridor.ts` numbers the suburban tracks; `settle` picks the offset that keeps slow and fast trains apart where they share rails.
- **engine/railway/structures.ts** and **engine/world/works.ts**: tunnels and bridges. `structures.ts` reads their places from the map data; `land.ts` closes the hill over a tunnel and drops the ground under a bridge; `works.ts` builds portals, lining, viaducts, girders and creeks. Inside a tunnel the shared look (`look.ts`) fades daylight behind the portals and adds wall lamps. The Overhead camera leads the engine through tunnels ; at a bridge of 30 m or more it cuts to a side view (`world/sideshot.ts`), standing where the ground leaves the deck in clear sight.
- **engine/world/passing.ts**: oncoming trains on the second track as scenery, also a pure function of the clock.
- **engine/world/stationplan.ts** and **furniture.ts**: what stands on a platform. The plan is pure numbers, tested so nothing blocks the walkways, benches, name boards or masts; `furniture.ts` builds the meshes. Platform clocks show the simulation time and train boards show the timetabled time, only at timetabled stops.
- **engine/world/kit.ts** and **csmt.ts**: a small shape builder, and the CSMT terminus built with it. Sizes are read off photographs. Its clock keeps the simulation time, the line ends at buffers there, and Overhead cuts to the street corner for the arrival.
- **Weathering** is painted in `look.ts`, not modelled: grass blades take the colour of the ground beneath them (`grassTone`), the stone bed carries rust and oil (its vertex alpha marks each track's centre line), trains carry dust and soot, and each facade bay gets its own curtains, balcony, air conditioner or shop. Town streets follow the plot rows that `places.ts` leaves empty; `street` in `land.ts` and the ground shader use the same grid.
- **engine/world/city.ts**: the wall and small homes beside the line in towns (`edgesBetween`), and street lamps and parked vehicles on the street grid (`onStreets`). Both are pure functions of position. They are worked out in small pieces over several frames and drawn as one instanced mesh per kind. The pools of light on the road are painted by the ground shader on the same 32 m spacing.
- **engine/world/fog.ts**: the optional fog, the headlight beam and the glow around lamps. `fogAt` gives the thickness along the line; `FOG_GLSL` is shared by every surface and the sky, so both fade to the same colour. The beam is summed along each line of sight, with no extra geometry, and all glows are one additive mesh. Tunnel stretches and the rooms of the viewer's own train do not count as foggy air.
- **engine/world/trackside.ts**: signals, kilometre posts, boards, huts, level crossings, power lines, cattle and haystacks. `itemsBetween` lists them as a pure function of position, which tests walk along the whole route; each kind is one instanced mesh. Signals react to the train.
- **engine/world/corridor.ts**: how many tracks run beside the train and where; terrain, plants, towns, track and stations all follow it.

## Review checklist
- Start, pause, seek, restart and verify arrival stops.
- Change all three camera modes and day/night.
- Change quality repeatedly and check for sustained rendering.
- At 375px width and desktop, verify controls remain visible and keyboard operable.
- Without WebGL2, verify the status still works and the message is readable.
- Ensure simulation label is always prominent outside fullscreen.
- No production deployment or merge before review.

## Next phases
Mapped track for the remaining sections, bridges and tunnels, verified live train data adapter, weather and device benchmarking.

## Tests
`tests/world.test.ts` checks that the line never doubles back or exceeds the ruling grade, the ground stays under both tracks, tile edges match, the sky behaves from noon to night, and the world does not pile up meshes. They run without a GPU, so look at all three views before release.

`cinematic/cloth.ts` moves the curtain on Cinematic. `cinematic/procedural.ts` holds noise and domain warping used by the film.

## Phase 2 geographic modules

- `railway/geography.ts`: projected local coordinates, source-qualified segments, distance/chainage conversion, one smoothed centre line with a continuous, non-surveyed height, local relative poses.
- `train/coach.ts`: per-coach relative position and yaw; cab camera follows the locomotive. No measured suspension, track superelevation or certified rolling stock.
- `components/RouteMap.tsx`: solid mapped lines and dashed approximate connectors, with simulated train marker.
- `scripts/geo-processing/`: offline data preparation, no public service calls during playback. See data provenance for partial coverage.

## Several trains

- `src/engine/railway/trains.ts` lists the trains with their halts. `choice.ts` fetches the chosen line from `public/routes/<number>.json` before anything else loads (`components/Boot.tsx`); `active.ts` then tells every module which train and line it is. Choosing another train loads the page again. Without a choice, everything reads the built-in Deccan Queen line.
- `world/relief.ts` reads the packed heights in `public/routes/<number>.bin`; `world/stations.ts` decides which stations get platforms.
- A train the other way (`back`) uses the same file: `turned()` in `choice.ts` reverses the line, and `active.ts` works out the city, ghats and terminus from the line's own start and then mirrors them. Every train names its `pair`.
- `railway/search.ts` orders and searches the list for `components/Picker.tsx`.
- Times past midnight keep counting beyond 24 h. `service()` in `status/timetable.ts` picks the run to show: yesterday's if it is still on its way, today's, or the next one.
- To add a train: add it to `trains.ts` and to the list in `scripts/geo-processing/build_lines.py`, fetch the map with `fetch_overture.py`, build the line, then run the tests. `tests/line-check.ts` checks any one line: grades, curves, ground under the track, station order, speeds and running days.
- The Vande Bharat trainset is built by `build_train.py vande` into its own file, so the other trains do not download it.
