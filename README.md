# Grim Frontier

An idle space-program game for phones. Grow a space center on Terra, buy pre-made rockets and payloads, and launch them: each flight is fully automatic (with real orbital mechanics under the hood). Every satellite, station module and lunar outpost becomes a source of resources, and everything keeps producing while you're away. Missions reach Selene and all four planets, with launch windows, course corrections and capture flown automatically.

Balance is checked with a simulated greedy player (`tools/balance.mjs` in the dev workspace): the full program takes it about 4–5 days of continuous play, which is a few weeks for a person.

**Play / install:** https://mgrimstad.github.io/grim-frontier/ (Chrome on Android → ⋮ → Install app)

## Code map
- `js/data.js`: solar system, parts, buildings, research, numbers to tune
- `js/orbit.js`: Kepler orbits, spheres of influence, encounter and closest-approach prediction
- `js/vessel.js`: staging and delta-v, atmospheric flight physics, maneuver nodes, autopilots, payloads, docking
- `js/state.js`: save/load, idle economy, research, missions
- `js/render.js`: canvas drawing (flight view, map, planets, rockets, base)
- `js/ui.js`: panels, flight controls, burn planner, hangar, tech, missions
- `js/main.js`: main loop, camera, touch input
- `sw.js`: offline cache (network-first; bump `CACHE` when files change)

Plain JavaScript modules, no build step. Progress is saved in the browser (`localStorage`).
