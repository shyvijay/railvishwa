# RailVishwa film

A 38-second 1080p film rendered entirely from code (WebGL2 in headless Chromium).

Act 1 uses the project's real Pune–Mumbai track (OpenStreetMap) and elevation (SRTM).
Act 2 is an invented Alpine valley, titled in the film as a concept.
The village layout, trees and houses are generated, not surveyed.

| Technique | Where |
| --- | --- |
| Wave function collapse | `wfc.js`, the village assembling itself |
| Domain warping | `ghats.ts`, `alpine.js` (terrain), cloud shader |
| Slope-based snow | `S.terrain` in `shaders.js` (Alpine only; no snow in the Ghats) |
| Flow maps | `flowMap` in `alpine.js`, `S.water` |
| Verlet cloth | `cloth.js`, the coach curtain |
| Atmospheric scattering | `sky.js`, `aerial()` |
| Volumetric clouds | `S.cloud` |
| Blue hour, telephoto compression, alpenglow | shots `river`, `tele`, `glow` in `shots.js` |

```bash
for p in ghats alpine train; do npx tsx film/bake.ts $p & done; wait   # world data into film/baked/
./film/render-all.sh 4                                                  # frames into out/film/ (resumable)
python3 film/audio.py out/film.wav                                      # needs numpy and scipy
ffmpeg -framerate 24 -i out/film/%05d.jpg -i out/film.wav -c:v libx264 -crf 16 -pix_fmt yuv420p -c:a aac -b:a 256k -shortest out/railvishwa-film.mp4
```

Needs Playwright with Chromium, and ffmpeg. Mukta font: SIL OFL (`assets/MUKTA-LICENSE.txt`).
