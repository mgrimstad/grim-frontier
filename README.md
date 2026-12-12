# Grim Frontier

A 2D space-program game for phones: grow a space center on Terra, build rockets part by part, fly real orbits (patched conics like KSP), deploy satellites, assemble a space station over multiple launches, refuel there, and head out to Selene and the planets. The base and your satellites keep producing while you're away.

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
