# Grim Frontier: brand and art direction

The goal is a game that looks like a real space program seen in documentary footage, not a cartoon. There are two layers: the **interface** (flat and quiet) and the **world** (lit and believable). Both follow the rules below.

## Interface
- **Colours:** ink `#0d0e10`, bone `#ece7dc`, and one accent, signal orange `#f06a2c`. Orange marks what the player can act on or what is "ours": the selected item, the primary button, the current goal, the program mark.
- **Resource colours** are only used to code resources: fuel amber `#d8a44a`, science blue `#8fa8d0` and He-3 sage `#9fc7b5`. They are never used for decoration.
- **Type:** Barlow Condensed in caps for labels, Barlow for text, IBM Plex Mono for numbers.
- **Shapes:** square 3 px corners and hairline rules. No glows, no gradients on controls, no emoji.

## World
1. **One sun.** Every object has a lit side and a shaded side. At night, things become silhouettes with warm windows. Only real light sources glow, such as the flame core, windows, aviation lights and impacts. There are no halos around objects.
2. **Muted, natural colour.** Concrete, steel, soil and foil should look like the real materials. Man-made white is off-white, never pure white. Bright saturated colour is reserved for things that are bright in reality, such as flames and solar cells.
3. **The program's livery.** Off-white bodies, graphite or carbon interstages and collars, and a single thin orange stripe. This appears on rockets, the station core, base hubs and the Assembly building. It should never be more orange than that.
4. **Real proportions.**
   - Rockets are drawn at twice their simulated size (`VIS` in `render.js`), so launchers stand 30–85 m tall next to a 20–40 m pad, and the service tower is sized to the rocket.
   - The pad grows with its level.
   - Engines are nozzle clusters under a heat shield, not single cones.
   - Landing legs are carbon A-frames with pusher struts.
5. **Detail follows attention.** Hero objects get the most detail: the rocket, the station, the base you are looking at. Background layers lose contrast and fade toward the sky colour, such as the town, the hills and the far ridge. The space center must always read as the foreground.
6. **Everything has a ground.** Surfaces carry a topsoil band, faint strata, and things standing on them, such as trees, scrub, boulders, craters and outcrops. Smoke and flames never pass through the ground.
7. **Motion is eased.**
   - Attitude changes and the sky at the base are smoothed.
   - Anything that would strobe under time warp fades into its orbit line instead.
   - Growth is shown, not announced. The town, the colonies, the station's truss and wings, and the refinery ring all get visibly bigger as the program grows.

## Growth that should always be visible
- **Space Center:** buildings change shape with their level, and the town on the plain grows with your total building levels and with the colonists on other worlds.
- **Station:**
  - The spine lengthens with each module, and habitats hang from radial ports.
  - The truss and the number of solar wing pairs grow with the station, and two or more habitats add a spinning gravity ring.
  - A crew capsule docks once there are two modules.
- **Colonies:**
  - They grow from Outpost to Settlement, Colony and City, as the town around the modules fills in.
  - At Colony size they become self-sufficient. They make 20% more and can build modules on site without a launch.

## Supply lines
- **Freighters** wear the program livery: an off-white propellant section with the orange stripe, a carbon cargo bay with hinged doors, an avionics cap with a docking ring, and four carbon legs. Each one has its own pad beside its colony, lifts off with its engines lit and dust thrown off the pad, and settles back down on its legs.
- **Cargo yards** sit between a colony and its pads. They are shown, not announced: container stacks rise as metal builds up, He-3 canisters carry the sage band, and the propellant sphere grows with the fuel. A gantry crane works over the stacks.
- **At the station**, a freighter berths at the end of the spine while it unloads. On the map, a route is a faint dashed line that turns signal orange while a freighter flies it. The glyph is a small bone block with an orange stripe.
