# Grim Frontier

An idle space-program game for phones. Grow a space center on Terra, buy pre-made rockets and payloads, and launch them: each flight is fully automatic (with real orbital mechanics under the hood). Every satellite, station module and lunar outpost becomes a source of resources, and everything keeps producing while you're away. Missions reach Selene and all four planets, with launch windows, course corrections and capture flown automatically.

Launches have a countdown, a hold-down on the pad and a STAGE button (until the Flight Computer is researched). Once a rocket is in orbit the pad is free again, so several missions can fly at once. Spent stages deorbit: on Terra their wreckage becomes scrap for a Salvage Yard, or with Stage Recovery they land for reuse; at other worlds your instruments study the impact. Time warp is automatic by default (tap the speed readout to switch it off). Satellites, the station and the Selene base can all be viewed close up; station and base modules are tappable. There is one station and one Selene base, and both grow module by module: modules sent to the station wait in a low orbit for the right moment, transfer up and dock; Selene landers deorbit, brake and land. Research reveals itself as your program grows. The Observatory runs slow real-time surveys for new building plots and permanent boosts. Each plot is zoned for one kind of building. Developer mode (menu) makes everything free for testing.

**Colonies (v0.8).** Each world gets one base: Selene, the Rubra Colony, the Ignis Foundry (surface) and the Jovus Refinery (in orbit). Colonists move in over time, up to the room the habitats give them, and the base grows visibly from Outpost to Settlement, Colony and City; more people means more output. Terra runs out of road: late research, the biggest pads and building levels past 20 need helium-3, which only comes from Selene, Ignis and Jovus. Founding a planetary base needs a scout satellite there first.

**Look.** One brand language throughout: ink, bone and a single signal orange; Barlow Condensed for labels, Barlow for text, IBM Plex Mono for numbers (all SIL OFL, bundled in `fonts/`).

Balance is checked with a simulated greedy player (`tools/balance.mjs` in the dev workspace): the full program takes it about 4–5 days of continuous play, which is a few weeks for a person.

**Play / install:** https://mgrimstad.github.io/grim-frontier/ (Chrome on Android → ⋮ → Install app)

## Code map
- `js/data.js`: solar system, parts, buildings, research, numbers to tune
- `js/orbit.js`: Kepler orbits, spheres of influence, encounter and closest-approach prediction
- `js/vessel.js`: staging and delta-v, atmospheric flight physics, maneuver nodes, autopilots, payloads, docking
- `js/state.js`: save/load, idle economy, research, missions
- `js/render.js`: canvas drawing (flight view, map, planets, rockets, base)
- `js/ui.js`: panels, launch page, observatory, research, missions, menu
- `js/audio.js`: synthesized engine sound, UI blips and generative ambient music
- `js/main.js`: main loop, camera, touch input
- `sw.js`: offline cache (network-first; bump `CACHE` when files change)

Plain JavaScript modules, no build step. Progress is saved in the browser (`localStorage`).
