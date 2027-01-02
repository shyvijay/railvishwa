# RailVishwa

A train status site you can ride. It shows where the train is, its next stop and when it is due, from the coach window, the cab, overhead or an FPV drone. Thirteen pairs of trains so far: eleven up (towards Mumbai) and down (away from it), and two far from Maharashtra that cross India's best-known railway bridges. Search the list at the top of the page by number, name or station, in English or Marathi, or open `/?train=<number>`:

| Train | Down | Days | Up | Days |
|---|---|---|---|---|
| Deccan Queen, Mumbai CSMT – Pune | 12123 | daily | 12124 | daily |
| Solapur Vande Bharat, Mumbai CSMT – Solapur | 22225 | not Wed | 22226 | not Thu |
| Tutari Express, Dadar – Sawantwadi Road | 11003 | daily | 11004 | daily |
| Mumbai Dhule Express, Mumbai CSMT – Dhule | 11011 | daily | 11012 | daily |
| Pune Nagpur Express, Pune – Nagpur | 12135 | Tue, Thu, Sun | 12136 | Mon, Wed, Sat |
| Mumbai Bidar Express, Mumbai CSMT – Bidar | 22143 | Wed, Fri, Sat | 22144 | Thu, Sat, Sun |
| Mahalaxmi Express, Mumbai CSMT – Kolhapur | 17411 | daily | 17412 | daily |
| Koyna Express, Mumbai CSMT – Kolhapur | 11029 | daily | 11030 | daily |
| Pune Hubballi Vande Bharat, Pune – Belagavi – SSS Hubballi | 20670 | Mon, Thu, Sat | 20669 | Sun, Wed, Fri |
| Nandigram Express, Mumbai CSMT – Jalna – Ballarshah | 11001 | daily | 11002 | daily |
| Sambhajinagar Nanded Vande Bharat, Mumbai CSMT – Jalna – Nanded | 20706 | not Thu | 20705 | not Wed |
| Kashmir Vande Bharat, Jammu Tawi – Katra – Srinagar (Anji Khad and Chenab bridges) | 26401 | not Tue | 26402 | not Tue |
| Rameswaram Passenger, Madurai – Rameswaram (Pamban Bridge) | 56711 | daily | 56712 | daily |

**The newer lines.** Track, stations, tunnels, bridges and river crossings come from OpenStreetMap through Overture Maps, and the hills from SRTM heights (48 m apart near the line, 192 m further out). Timetables were compared across public timetable sites on 2026-12-31 and 2027-01-02 and are not an official feed. Where the sites disagree, give no time, or give one no train could keep, the page says the time is not confirmed. Some smaller halts of the Koyna Express are left out for the same reason. Simplified: every line is drawn with two tracks, although parts are single; the driver's cab in the Vande Bharat is the locomotive's; which stations have which buildings is generated; the Vande Bharat model follows the general shape and is not a measured copy.

**Now** follows Indian time and the published timetable. **Replay** runs the same journey on a clock you control. No live feed is connected: position and speed between stops are estimates, and delay reads "Not known".

- `src/engine/status/timetable.ts`: stops and times, with sources. Check them when the timetable changes.
- `src/engine/status/status.ts`: turns a time into position, speed, next stop and phase. `statusAt` also accepts a `LiveReport` (delay, observation time, source); reports older than ten minutes are ignored.
- `src/engine/status/daylight.ts`: where the real sun is.

**Scenic places** (`src/engine/railway/scenic.ts`, data from `scripts/geo-processing/build_scenic.py`). Rivers, lakes, creeks and their shorelines, and the positions and names of hill forts, peaks and waterfalls, come from the map (Overture Maps, from OpenStreetMap). A board names what the train crosses or passes, and each route lists its places with a ride to each. Not real: the shapes of fort walls and waterfalls, the height of the water, and the small unnamed streams that fall beside the line in the Ghats, which are placed by a pattern on steep slopes.

**The Deccan Queen** (12124) runs on the same mapped line as its return train. Only if that file cannot be loaded does the site fall back to the older, approximate track.

**The three great bridges** (`src/engine/world/landmarks.ts`) stand where the map has them and are drawn from published sizes: the Chenab arch (1,315 m long, 467 m span), Anji Khad (473 m on 96 cables from one pylon 193 m tall) and the new Pamban bridge (99 spans of 18.3 m, a 72.5 m lift span, 34 m towers). Not surveyed: the thickness and bracing of the steel, the shape of the piers, the exact places of the foundations. The valleys come from SRTM heights: the Chenab lies 333 m below the deck here (published: 322 m above the water, 359 m above its bed); Anji Khad comes out 150 to 180 m deep, where sources give 196 m and 331 m. The decks carry two tracks here; really one is laid. The Pamban lift span always stays down. Beside it stands the 1914 bridge with a gap for its rolling lift span, whose removal began in 2026. Sources: Press Information Bureau, Konkan Railway's description of the line, Wikipedia. Near Rameswaram all ground at sea level is drawn as sea.

Timetable notes for these two pairs: 26402 may also stop at Udhampur (one site says so, others do not). Some halts of 56711 and 56712 are marked as not confirmed, because their listed times would need an impossible speed over the mapped distance. The passenger train is drawn with 11 blue coaches behind a WAP-4; the railway also uses diesels. Station boards there show Hindi and English, or Tamil, Hindi and English.

## The view

Everything is drawn in the browser with WebGL2 and Babylon.js. Textures, plants and buildings are generated by code, and the locomotive and coaches are an original model built by a script (`scripts/models/build_train.py`), so there is nothing to license. The train follows the general shape of a WAP-4 locomotive and LHB coaches, in red with a cream band and red and grey. It is not a measured copy, and the real Deccan Queen may run with other engines and colours.

- **Real:** the track between Kamshet and Bhor Ghat and between Kalyan and Dadar (OpenStreetMap), heights beside that track (SRTM), where each tunnel and bridge on the mapped track begins and ends (OpenStreetMap), station order, sun position.
- **Streets, yards and road traffic** are generated (`roads.ts`, `yard.ts`, `streetlife.ts`): the street grid, the road beside the line, and the taxi ranks, buses, stalls and crowds outside the larger stations. They are not surveyed streets or real traffic.
- **Generated:** road flyovers and public footbridges over the line (placed by a pattern in towns and villages, not at real sites; on the real lines some roads cross on the level, but here every road that crosses the line does so on a bridge), birds, clouds and the moon (always at one height, not its true position); the look of the tunnels and bridges (stone portals, arches, girders, the depth of each valley; one short tunnel near Mumbra is left out), hills beyond the height samples, trees, fields, towns with their streets, shop fronts, street lamps, parked vehicles, boundary walls and trackside homes, station layouts and buildings (Mumbai CSMT is simplified from photographs), stalls, benches, footbridges, signals, boards, power lines, cattle (kilometre posts count from Mumbai using the app's illustrative distances), the extra tracks (six from Kalyan, eight around Dadar, four at Mumbai CSMT; the exact layout is simplified), the local trains between Kalyan and Mumbai CSMT (a repeating pattern, not real services or positions), the people on the platforms, in the trains and in the doorways of the locals (most in the rush hours), some sounds (crowd, brakes, birds, motors, station chime), and the straight connectors where no mapped track is loaded. The climb is held to 1 in 37. Trains that come the other way (expresses, coal trains, and locals between Karjat and Kalyan) are also a repeating pattern, more frequent than in reality.
- **FPV** is a first-person view from a small drone that flies itself (`src/engine/world/drone.ts`). It flies one figure after another round the whole train: a **circle** round the engine, low **in front** of it, **high above** the full length, **behind the tail**, a **chase** over the roofs, a climbing **spiral**, a **lap** along the side and a **corkscrew** from the tail forward. **Once per flight, and never again until FPV is chosen anew,** it goes inside the first coach: in by the front door, along the aisle facing the passengers, and out by the rear door. **It never enters a Vande Bharat**, whose doors are locked while it runs. **Over bridges of 45 m or more it keeps circling the train**, round and above it, from just before the engine reaches the bridge until 80% of the train has passed it, and then follows the train over its roofs: wide round the Chenab bridge, round the whole of the Anji Khad bridge outside its cables, and above the lift towers at Pamban. It never swoops: before a tunnel it hangs back until it has come down between the tracks, and then catches up. Only seven bridges of 45 to 120 m squeezed between tunnels on the Jammu–Srinagar line have no room for that. Before tunnels and overpasses it slips between the two tracks, and over stations it climbs. The high figures pass over road and foot bridges instead. There is no visit inside shortly before a bridge or where something crosses the line, so on a short or busy stretch there may be none. The flight is invented and cannot be steered. Real trains run with their doors shut; here two doors of one coach are drawn open for the drone (`src/engine/train/through.ts`), and the vestibules are simplified. With the device's reduced-motion setting on, the drone keeps level behind the engine instead.
- **Export video** makes a film of a part of the journey or all of it, with sound (`src/engine/film/`). It first asks where to start (the time on the page, or any stop), how long the video should be (15 seconds to 10 minutes, your own length, or up to the last station), the view (Window, Cab, Overhead, Telephoto or FPV), the speed, the picture shape, and whether to show station names, time and speed. Light, fog and graphics follow the page. Every frame is drawn in turn on the viewer's own device, so the film is even on slow devices too; nothing is uploaded. It can take longer than the film lasts, and it can be stopped early and kept. The file is an MP4 (H.264) where the browser can write one, otherwise WebM; where the browser has no AAC encoder the sound is Opus, which some players do not support. It needs a browser with WebCodecs. Films use only the public-domain recordings, because the CC BY-SA ones would pass their licence on to the film, and each frame carries the map credit and says that it is a simulation.
- **Station label:** the yellow board over the view names the station where the train stands, arrives, leaves or runs through (`src/engine/status/station.ts`). Like the position, it is worked out from the timetable.
- **Water** under bridges reflects the train, the bridge and the banks (`src/engine/world/mirror.ts`): the scene is drawn a second time, from below the surface, only in the outside views and only near such a bridge. Its level is an estimate. Bridges shorter than 45 m get no side view.
- **Vande Bharat** trains are an original model in the orange and grey livery, not a survey; which trainset runs each service is not checked.
- **Replay speed:** at 1× the timetable runs five times as fast as real time (2× is ten times), because true speed looks too slow on a screen. The speed shown stays the train's own. "Now" always keeps real time.
- **Train length:** each train is drawn with as many coaches as the press, Wikipedia and booking sites report (8 to 22). Those sources often differ by one or two coaches, and the railway changes them. All coaches of a train look alike; real ones vary by class.
- **Speeds are estimates**, worked out so that each train keeps its published times. The Mumbai-Solapur and Mumbai-Nanded Vande Bharats reach 130 km/h beyond Pune and Igatpuri; the Pune-Hubballi one is held to 110 km/h, because no source confirmed 130 on that line. Sleepers blur as the train gathers speed: 0.6 m apart, they would otherwise seem to stand still on a 60 Hz screen.
- **Local trains** between Kalyan and Mumbai are scenery driven by the clock, not a timetable. Where there are six tracks they follow one rule: slow locals on tracks 1 and 3, fast locals on 2 and 4, expresses on 5 and 6 (track 1 is the one farthest from your train). This is a simplification: the real lines switch tracks and order in places.
- **Fog:** an effect the viewer switches on, off by default and labelled in the view. It never reports the real weather. Fog is thickest in the ghats and thinner in stations and the city; headlights, signals and lamps glow through it, and tunnels stay clear.
- **Graphics:** Cinematic is the default, with finer shadows, more plants, detailed buildings, longer views and bloom. It needs a good graphics chip. Balanced is for phones and older computers, and lowers sharpness by itself if frames are slow.
- **Announcements:** with the sound on, each stop is announced before the train gets there, in two languages: those of the states at the two ends of the line, or that of the state and English when both ends are in one state (`src/engine/railway/languages.ts`). So trains inside Maharashtra use Marathi and English, Mumbai-Bidar Marathi and Kannada, Jammu-Srinagar Hindi and English, and Madurai-Rameswaram Tamil and English. The rule also knows Punjabi, for which there is no train yet. The voices are computer voices made with [AI4Bharat Indic-TTS](https://github.com/AI4Bharat/Indic-TTS) (MIT licence, © 2023 AI4Bhārat), not recordings, and the words are this site's own. After adding a train, run `scripts/voices/` again to make the missing ones; a test reports any that are missing.

## Phase 1 background

Browser-based virtual railway journey, starting with Deccan Queen (12124), Pune–Mumbai. This is an explicitly simulated prototype, not live GPS, CCTV, or an accurate geographic reconstruction. Route reference locations and distances are illustrative and do not represent a verified timetable.

## Run locally

Node.js 22+ and npm. Run `npm ci`, `npm run dev`, then open http://localhost:3000. No API keys or paid assets required.

`npm test` runs simulation unit tests; `npm run typecheck` checks TypeScript; `npm run build` creates the deployable Next.js build.

## Features

Four views (coach window, cab, overhead, FPV drone), replay with seek and 1× or 2× speed, light from the real sun or a fixed time of day, two graphics settings, and a layout for desktop and phone. There is optional sound, off until you turn it on: horns, running sound and wheel clacks are real recordings, credited in [public/sounds/credits.html](public/sounds/credits.html). There is no weather or live tracking. Speed on real phones has not been measured.

See [architecture](docs/architecture.md) for module boundaries and review checks.

### Phase 2 — Geospatial corridor (partial coverage)

- Approximately 79.8 km of connected OpenStreetMap railway graph geometry: Kamshet–Lonavala–Khandala–part of Bhor Ghat, Kalyan–Thane–Dadar. Other sections use station-anchored approximate connectors.
- 1,750 SRTM elevation samples across 250 cross-sections and seven lateral offsets; rendered heights are interpolated, not a 30 m resolution terrain raster.
- A source-labelled corridor map, simulated position and surface elevation, and coach/cab alignment to curved track.
- The railway graph path is not an authoritative operational track or verified train itinerary. Distances remain illustrative demo chainage. Bridges and tunnels stand where the map tags them, but their shapes are generated, not surveyed. Terrain is cut visually around the track; grades are not surveyed.
- Attribution: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0; [SRTM NASA/USGS via OpenTopoData](https://www.opentopodata.org/datasets/srtm/). See [data provenance](src/engine/railway/data/README.md). No runtime network or paid services required.
