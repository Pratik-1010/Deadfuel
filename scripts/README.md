# Cinder Pass

Follow the tyre ruts and paired stakes across the sand. Pass between the numbered banners in order. A crossed stake warns of a loose or rutted line on that side. Two sets of double pennants mark a blind crest. Line up before using nitro. The steel span at Rustwater is the only built driving surface.

| Route | What to look for | Driving choice |
| --- | --- | --- |
| Start to 02 · Refinery Graveyard | Leaning pylons, loading tanks and a stripped hauler | Pass on the baked centre before the first tongue of loose sand |
| 02 to 04 · Crimson Narrows | A fan of scree, a sandstone arch and the first blind crest | Keep clear of the inside rock fan and straighten before the jump |
| 04 to 06 · Widow's Descent | Rutted clay, an overturned tanker and the windpump below | Brake before the downhill turn and leave room for wind at the bottom |
| 06 to 08 · Dust Basin | Water camp, drifting dunes and a wall of dust | Swap sides between the two sand drifts |
| 08 to 09 · Rustwater Crossing | A steel truss beside the collapsed span | Two cars fit on the deck. The rails cost armour |
| 09 to finish · Last Convoy | Burnt tankers, abandoned salvage cranes and the second crest | Leave room for loose rock on the left and the ruts beyond gate 10 |

## Playing locally

Use `npm run dev` for the development server. For a self-contained build run `npm run standalone` and open `.vite/DEADFUEL.html` in a desktop browser with WebGL 2. Rebuild after source changes. This does not replace the normal Vite build.

Press Enter on Race. Drive with WASD, hold Shift for nitro, use Space for the handbrake, Escape to pause and R to restart.

## Reproducing the checks

Run `npm test`, `npm run build` and `npm run baseline` from the project root. The baseline uses a 60 Hz physics world and a clear grid for the AI test. The acceleration, braking and one-second turn probes use the controller's neutral surface defaults for comparison with the original build. The two crest probes use the actual terrain. The race probe uses live grip, drag, wind, obstacles and rivals. It requires all three rivals to pass every gate for three laps in under 300 seconds without automatic recovery.

With `npm run dev`, open `/scripts/course.html` for the chase-camera survey. Drag the position slider or use arrow keys. Move the weather slider to inspect blowing sand at a fixed position. Cyan lines show nominal AI lanes, yellow lines trace the surface and pink outlines show solid collision shapes. This page runs separately from the game.

The browser checks use Playwright and its Chromium browser (tested with Playwright 1.62.1). If needed, run `npm install --no-save --package-lock=false playwright@1.62.1` and `npx playwright install chromium`. They are optional test tools. Use a new output folder for each comparison. Both scripts start and close their own loopback servers.

- After building, run `npm run playtest -- .vite/reference --timings --scan`. This exercises the production garage, pause, countdown, throttle, nitro, lap start and reset. The separate development survey saves frames at every gate and selected approaches. `--timings` adds three 1080p starts. `--scan` checks draw and triangle counts at every sample with the player car alone.
- Run `npm run lap -- .vite/driver --twice --full-hd --no-shots` for two timed laps at 1080p in the development build. The script reads car telemetry from the served module and drives with keyboard input. It checks gate order, lap timing, the HUD and restart. `--no-shots` disables mid-lap screenshots to avoid blocking steering.
- Run `npm run lap -- .vite/traffic --traffic --record --no-shots` for one 720p WebM recording. `--traffic` raises the target speed from 21 to 23.75 m/s to follow the pack. Recording affects frame times. Use a separate run for measurements.

- Add `--overtake --no-shots` to the lap command to take a faster line through the pack and use nitro on three straights. The test requires full armour, a peak above 120 km/h and a finish ahead of all three rivals with zero rival recoveries.

## Phase checks

Each row passed the production build, Node tests, browser checks and the three-lap AI probe. No rival required recovery in these clear-grid runs. The frame counts include the inspection overlay.

| Phase | Change under test | Node tests | Survey frames |
| --- | --- | ---: | ---: |
| 0 | Original course and repeatable measurements | 40 | 22 |
| 1 | Shared terrain, signed elevation and grades | 43 | 22 |
| 2 | Cliff placement, arch clearance and mountain rim | 44 | 23 |
| 3 | Surface handling, suspension and dust | 48 | 23 |
| 4 | Steel deck, guardrails, piers and dry riverbed | 52 | 23 |
| 4 follow-up | Removed paving and used tyre ruts for guidance | 52 | 23 |
| 5 | Convoy wreckage and settlement | 54 | 28 |
| 6 | Sky, shadows, drifting sand and rival trails | 56 | 30 |
| 7 | Warning markers, passing lines, crosswind and missed-gate recovery | 63 | 37 |
| Final | Moving sand front, animated pennants, sign wear and startup | 64 | 37 |

## Original course at 3847bc3

| Measurement | Reference |
| --- | --- |
| 0–100 km/h, normal / boost | 3.100 / 1.467 s |
| Stop from 100 / 129.6 / 180 km/h | 22.458 / 37.813 / 73.111 m |
| Full right from 100 km/h for 1 s | 7.912 m right, 30.406 m forward |
| East and west crest, 8 / 30 m/s | 0 / 1.467 s airborne |
| Three laps, 21 / 48 / 63 | 233.233 / 237.617 / 250.150 s |

On the RTX 4060 Laptop at 1920 × 1080, the original launch measured 6.1 ms median and 6.2 ms p95 between animation callbacks across three 3-second samples. These intervals include browser scheduling. Compare on the same adapter with the same viewport. They do not establish full-lap or GPU timings.

Target p95 ≤16.7 ms at 1080p on the dedicated GPU. Investigate survey views above 200 draws or 1.4 million triangles including shadow passes. Keep geometry and texture counts bounded across repeated laps, with a working target of 500 geometries and 64 textures. Check the actual visual evidence and rerun with traffic before accepting changes.
