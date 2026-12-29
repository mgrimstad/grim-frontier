// Grim Frontier — static game data: solar system, parts, buildings, research, missions.
// Scale is KSP-like (small planets) so orbits take minutes, not hours.
import { openSystem } from './keys.js';
export const VERSION = '0.36.0';
// which star system this game is: Sol, or Vesper (the same game on Vesper's worlds, after the Ark's crossing). Vesper
// keeps every rule, number and screen of Sol's and changes names, worlds and looks: see systems.js
export const SYS = openSystem() === 'vesper' ? 'vesper' : 'sol';
export const G0 = 9.80665;

// a = orbit radius around parent (m), phase = starting angle (rad), R = radius (m), mu = GM (m^3/s^2),
// rot = sidereal day (s), atm = {h: top of atmosphere (m), rho0: sea-level density (kg/m^3), H: scale height (m)}
// sci = science multiplier for satellites/stations here.
export const BODIES = {
  sol:     { name: 'Sol', parent: null, R: 261.6e6, mu: 1.1723328e18, kind: 'star', color: '#f3e6c8', sci: 0 },
  ignis:   { name: 'Ignis', parent: 'sol', a: 5.263e9, phase: 0.8, R: 250e3, mu: 1.686e11, rot: 1210000,
             color: '#857a6e', sci: 8, desc: 'A small scorched rock closest to Sol.' },
  aurelia: { name: 'Aurelia', parent: 'sol', a: 9.832e9, phase: 2.4, R: 700e3, mu: 8.1717e12, rot: 80500,
             atm: { h: 90e3, rho0: 6.0, H: 7000 }, color: '#c4ad7f', sci: 5, desc: 'Cloud-wrapped and crushing. Thick, hot atmosphere.' },
  terra:   { name: 'Terra', parent: 'sol', a: 13.6e9, phase: 0, R: 600e3, mu: 3.5316e12, rot: 21549.4,
             atm: { h: 70e3, rho0: 1.225, H: 5600 }, color: '#3a6894', sci: 1, home: true, desc: 'Home. Oceans, continents and your space center.' },
  selene:  { name: 'Selene', parent: 'terra', a: 12e6, phase: 1.7, R: 200e3, mu: 6.5138e10, rot: 138984,
             color: '#8a8a8a', sci: 3, desc: "Terra's grey moon. No atmosphere." },
  rubra:   { name: 'Rubra', parent: 'sol', a: 20.726e9, phase: 3.9, R: 320e3, mu: 3.0136e11, rot: 65517,
             atm: { h: 50e3, rho0: 0.085, H: 7500 }, color: '#a25a40', sci: 5, desc: 'The red planet. Thin, dusty air.' },
  jovus:   { name: 'Jovus', parent: 'sol', a: 68.773e9, phase: 5.1, R: 6000e3, mu: 2.82528e14, rot: 36000,
             atm: { h: 600e3, rho0: 7, H: 30000 }, color: '#b89870', sci: 10, gas: true, desc: 'A banded gas giant. Bring a lot of delta-v.' },
};
export const HOME = 'terra';
export const LAUNCH_SITE = Math.PI / 2;   // surface angle of the launch pad on Terra

// ---------------------------------------------------------------- parts
// mass = dry mass (t), fuel (t), thrust [sea level, vacuum] (kN), isp [sea level, vacuum] (s),
// w/h = diameter/height (m) for drawing, cost = metal.
export const PARTS = {
  probe:   { name: 'Probe Core', cat: 'control', mass: 0.1, cost: 3, w: 1.25, h: 0.7, desc: 'Guidance computer. Every rocket needs one on top.' },
  sat1:    { name: 'Survey Satellite', cat: 'payload', mass: 0.4, cost: 10, w: 1.25, h: 1.0, payload: 'sat', sci: 1, desc: 'Deploy in orbit to collect science around that world.' },
  sat2:    { name: 'Science Satellite', cat: 'payload', mass: 0.8, cost: 30, w: 1.25, h: 1.3, payload: 'sat', sci: 3, tech: 'science', desc: '3x the science of a survey satellite.' },
  stcore:  { name: 'Station Core', cat: 'payload', mass: 2.0, cost: 50, w: 1.25, h: 2.4, payload: 'station', tech: 'orbital', desc: 'Deploy in orbit to found a space station. Modules dock to it.' },
  comm1:   { name: 'Comm Satellite', cat: 'payload', mass: 0.5, cost: 25, w: 1.25, h: 1.1, payload: 'sat', sci: 0, comm: true, desc: 'Relays data for the base: +4% to all base production.' },
  outpost: { name: 'Lunar Base Hub', cat: 'payload', mass: 3.0, cost: 150, w: 1.25, h: 2.8, payload: 'module', mod: 'hub', desc: 'Lands on Selene and founds your base there. Everything else plugs into it.' },
  lmine:   { name: 'Regolith Mine', cat: 'payload', mass: 2.6, cost: 120, w: 1.25, h: 2.6, payload: 'module', mod: 'mine', desc: 'Joins the Selene base: digs metal out of the regolith.' },
  lhab:    { name: 'Lunar Habitat', cat: 'payload', mass: 2.4, cost: 110, w: 1.25, h: 2.5, payload: 'module', mod: 'hab', desc: 'Joins the Selene base: crews boost everything the base makes by 15%.' },
  lhabx:   { name: 'Expandable Habitat', cat: 'payload', mass: 3.2, cost: 200, w: 1.25, h: 2.6, payload: 'module', mod: 'habx', desc: 'Joins the Selene base: an inflatable habitat with twice the room, and +15% to everything the base makes.' },
  lice:    { name: 'Ice Extractor', cat: 'payload', mass: 2.4, cost: 140, w: 1.25, h: 2.6, payload: 'module', mod: 'ice', desc: 'Joins the Selene base: mines polar ice into rocket fuel.' },
  lhe3:    { name: 'He-3 Extractor', cat: 'payload', mass: 2.8, cost: 260, w: 1.25, h: 2.6, payload: 'module', mod: 'he3', desc: 'Joins the Selene base: sifts helium-3 out of the regolith. Fusion and nuclear research run on it.' },
  llab:    { name: 'Lunar Lab', cat: 'payload', mass: 2.2, cost: 160, w: 1.25, h: 2.4, payload: 'module', mod: 'lab', desc: 'Joins the Selene base: low-gravity science around the clock.' },
  mlab:    { name: 'Lab Module', cat: 'payload', mass: 2.5, cost: 70, w: 1.25, h: 2.6, payload: 'module', mod: 'lab', tech: 'orbital', desc: 'Dock to a station: steady science.' },
  mhab:    { name: 'Habitat Module', cat: 'payload', mass: 2.2, cost: 60, w: 1.25, h: 2.4, payload: 'module', mod: 'hab', tech: 'orbital', desc: 'Dock to a station: crew quarters for the labs.' },
  mbio:    { name: 'Biosphere Module', cat: 'payload', mass: 2.6, cost: 90, w: 1.25, h: 2.6, payload: 'module', mod: 'bio', tech: 'lifesup', desc: 'Dock to a station: hydroponic greenhouse. Feeds 4 more crew and +10% station science.' },
  mair:    { name: 'Airlock Module', cat: 'payload', mass: 1.6, cost: 80, w: 1.25, h: 2.2, payload: 'module', mod: 'air', tech: 'eva', desc: 'Dock to a station: spacewalks to service the outside experiments, +15% station science.' },
  mobs:    { name: 'Observatory Module', cat: 'payload', mass: 2.4, cost: 140, w: 1.25, h: 2.6, payload: 'module', mod: 'obs', tech: 'telescope', desc: 'Dock to a station: a space telescope. Science that grows with every lab aboard.' },
  marray:  { name: 'Solar Array', cat: 'payload', mass: 1.8, cost: 60, w: 1.25, h: 2.4, payload: 'module', mod: 'array', tech: 'orbital', desc: 'Dock to a station: a wing pair of solar panels and their radiators. Powers 5 more modules (labs, habitats, biospheres, airlocks, docks, the ring)' },
  mring:   { name: 'Gravity Ring', cat: 'payload', mass: 3.0, cost: 400, w: 1.25, h: 3.0, payload: 'module', mod: 'ring', tech: 'lifesup', desc: 'Dock to a station: a spun habitat ring with gravity. Room for 24 more crew aboard, and +10% station science.' },
  mdepot:  { name: 'Fuel Depot Module', cat: 'payload', mass: 1.5, cost: 400, w: 1.25, h: 2.6, payload: 'module', mod: 'depot', fuelCap: 20000, tech: 'depots', desc: 'Dock to a station: holds 20,000 t of propellant in the station hold. Ships bound beyond Terra orbit top up here, and freighters refuel here.' },
  msilo:   { name: 'Metal Silo', cat: 'payload', mass: 3.2, cost: 2400, w: 1.25, h: 3.0, payload: 'module', mod: 'silo', tech: 'logistics', desc: 'Dock to a station: a big pressurised bulk store. Each takes 50K more metal from every freighter that docks; once a Construction Dock is aboard it also stores metal for the Ark.' },
  mhe3t:   { name: 'He-3 Tank Module', cat: 'payload', mass: 3.0, cost: 3000, w: 1.25, h: 3.0, payload: 'module', mod: 'he3t', tech: 'logistics', desc: 'Dock to a station: cryogenic helium-3 tanks. Each takes 120 more He-3 from every freighter that docks; once a Construction Dock is aboard it also stores He-3 for the Ark (until then freighted He-3 goes to Terra).' },
  mvault:  { name: 'Exotics Vault', cat: 'payload', mass: 3.1, cost: 4000, w: 1.25, h: 3.0, payload: 'module', mod: 'vault', tech: 'logistics', desc: 'Dock to a station: a shielded hold for exotic materials. Each takes 250 more of each exotic from every freighter that docks.' },
  mdock:   { name: 'Construction Dock', cat: 'payload', mass: 3.2, cost: 6000, w: 1.25, h: 3.0, payload: 'module', mod: 'dock', tech: 'exodus', desc: 'Dock to a station: a berth and work platform for building the Ark. Station crew assigned to it build the sections from what is in the station hold.' },
  arkpod:  { name: 'Ark Supply Pod', cat: 'payload', mass: 3.0, cost: 600, cargo: 40000, fuelCargo: 20000, w: 1.25, h: 2.6, payload: 'module', mod: 'pod', tech: 'exodus', desc: 'A pressurised cargo can of structural metal (40K) and propellant (20,000 t) for the station hold, both doubled from a level 5 pad. Docks, unloads, and the empty can is scrapped into the build.' },
  transport: { name: 'Colonist Transport', cat: 'payload', mass: 2.6, cost: 2000, w: 1.25, h: 2.7, payload: 'transport', tech: 'lunarhab', desc: 'A crewed lander with settlers from Terra. They move straight into a colony\'s spare room, so a new or emptied colony fills in a day instead of growing slowly.' },
  freighter: { name: 'Cargo Freighter', cat: 'payload', mass: 3.0, cost: 900, w: 1.25, h: 2.8, payload: 'freighter', tech: 'logistics', desc: 'A reusable cargo lander. Based at a colony, it hauls the colony\'s surplus up to your station and flies back for more.' },
  tank_s:  { name: 'FT-100 Tank', cat: 'tank', mass: 0.125, fuel: 1, cost: 4, w: 1.25, h: 1.9, desc: 'Small fuel tank (1 t fuel).' },
  tank_m:  { name: 'FT-400 Tank', cat: 'tank', mass: 0.5, fuel: 4, cost: 12, w: 1.25, h: 3.75, tech: 'rocketry', desc: 'Long fuel tank (4 t fuel).' },
  tank_l:  { name: 'FT-1600 Tank', cat: 'tank', mass: 2, fuel: 16, cost: 40, w: 2.5, h: 3.75, tech: 'heavy', desc: 'Wide 2.5 m tank (16 t fuel).' },
  tank_xl: { name: 'FT-3200 Tank', cat: 'tank', mass: 4, fuel: 32, cost: 75, w: 2.5, h: 7.5, tech: 'heavylift', desc: 'Huge 2.5 m tank (32 t fuel).' },
  eng_ember:  { name: 'Ember', cat: 'engine', mass: 0.13, thrust: [17, 20], isp: [270, 320], cost: 6, w: 0.75, h: 0.7, desc: 'Tiny, efficient upper-stage engine.' },
  eng_hammer: { name: 'Hammer', cat: 'engine', mass: 1.25, thrust: [205, 240], isp: [265, 310], cost: 15, w: 1.25, h: 1.6, desc: 'Reliable lift-off engine.' },
  eng_wisp:   { name: 'Wisp', cat: 'engine', mass: 0.5, thrust: [15, 60], isp: [85, 345], cost: 14, w: 1.25, h: 1.1, tech: 'rocketry', desc: 'Vacuum engine. Weak in the air, great in space.' },
  eng_titan:  { name: 'Titan', cat: 'engine', mass: 6, thrust: [1380, 1500], isp: [285, 310], cost: 120, w: 2.5, h: 3, tech: 'heavy', desc: 'Massive 2.5 m lift engine.' },
  eng_comet:  { name: 'Comet', cat: 'engine', mass: 1.75, thrust: [64, 250], isp: [90, 350], cost: 60, w: 2.5, h: 1.5, tech: 'efficient', desc: 'Big vacuum engine for transfer stages.' },
  eng_atom:   { name: 'Atom', cat: 'engine', mass: 3, thrust: [14, 60], isp: [185, 800], cost: 220, w: 1.25, h: 4, tech: 'nuclear', desc: 'Nuclear engine. Low thrust, superb efficiency.' },
  dec_s:   { name: 'Stage Separator', cat: 'structure', mass: 0.05, cost: 2, w: 1.25, h: 0.3, decoupler: true, desc: 'Everything below drops off when you stage.' },
  dec_l:   { name: 'Large Separator', cat: 'structure', mass: 0.15, cost: 6, w: 2.5, h: 0.4, decoupler: true, tech: 'heavy', desc: '2.5 m stage separator.' },
  adapter: { name: 'Size Adapter', cat: 'structure', mass: 0.2, cost: 6, w: 2.5, wTop: 1.25, h: 1.0, tech: 'heavy', desc: 'Joins 1.25 m parts on top of 2.5 m parts.' },
};
// ---------------------------------------------------------------- pre-made rockets (no custom building)
// stack: parts top to bottom; 'PAYLOAD' is replaced by the chosen payload part.
// dests: destination -> heaviest payload (t) the rocket can take there.
export const ROCKETS = {
  sounding:   { name: 'Sounding Rocket', stack: ['probe', 'tank_s', 'tank_s', 'eng_hammer'], pad: 1,
                desc: 'Straight up and back down with upper-atmosphere data.', dests: { sub: 0 } },
  pathfinder: { name: 'Pathfinder', stack: ['probe', 'PAYLOAD', 'tank_s', 'tank_s', 'eng_ember', 'dec_s', 'tank_s', 'tank_s', 'tank_s', 'tank_s', 'eng_hammer'], pad: 1,
                desc: 'Light two-stage launcher for small satellites.', dests: { leo: 0.8 } },
  workhorse:  { name: 'Workhorse', stack: ['probe', 'PAYLOAD', 'tank_m', 'tank_m', 'eng_wisp', 'dec_s', 'adapter', 'tank_l', 'tank_l', 'eng_titan'], cost: 8, fuelCost: 2, pad: 2, tech: 'heavy',
                desc: 'Heavy two-stage launcher. Station modules, Selene, and the near planets.', dests: { leo: 3.2, station: 3.2, ark: 3.2, selene: 3.2, selene_surface: 3.2, rubra: 0.8, aurelia: 0.8 } },
  voyager:    { name: 'Voyager', stack: ['probe', 'PAYLOAD', 'tank_m', 'tank_m', 'tank_m', 'eng_atom', 'dec_s', 'adapter', 'tank_l', 'tank_l', 'tank_l', 'eng_titan'], cost: 40, fuelCost: 6, he3: 30, pad: 3, tech: 'nuclear', ascentAlt: 110e3,
                desc: 'Nuclear upper stage. Reaches every world in the system.', dests: { rubra: 0.8, ignis: 0.8, jovus: 0.8 } },
  colossus:   { name: 'Colossus', stack: ['probe', 'PAYLOAD', 'tank_m', 'tank_m', 'tank_m', 'eng_atom', 'dec_s', 'adapter', 'tank_l', 'eng_comet', 'dec_l', 'tank_xl', 'tank_xl', 'eng_titan'], cost: 60, fuelCost: 8, he3: 100, pad: 4, tech: 'colonial', ascentAlt: 110e3,
                desc: 'Three stages. Carries whole base modules to the planets.', dests: { rubra_surface: 3.2, ignis_surface: 3.2, jovus_base: 3.2, aurelia_base: 3.2 } },
};
export const ROCKET_ORDER = ['pathfinder', 'workhorse', 'voyager', 'colossus'];
export const DESTS = {
  sub:            { short: 'Suborbital' },
  leo:            { short: 'Terra orbit', body: 'terra' },
  station:        { short: 'Station', body: 'terra' },
  selene:         { short: 'Selene orbit', body: 'selene' },
  selene_surface: { short: 'Selene surface', body: 'selene' },
  aurelia:        { short: 'Aurelia', body: 'aurelia', tech: 'interplanetary' },
  rubra:          { short: 'Rubra', body: 'rubra', tech: 'interplanetary' },
  ignis:          { short: 'Ignis', body: 'ignis', tech: 'nuclear' },
  jovus:          { short: 'Jovus', body: 'jovus', tech: 'nuclear' },
  rubra_surface:  { short: 'Rubra surface', body: 'rubra', tech: 'colonial' },
  ignis_surface:  { short: 'Ignis surface', body: 'ignis', tech: 'foundry' },
  jovus_base:     { short: 'Jovus orbit base', body: 'jovus', tech: 'refinery' },
  aurelia_base:   { short: 'Aurelia orbit base', body: 'aurelia', tech: 'skyhook' },
  ark:            { short: 'The Ark', body: 'terra', tech: 'exodus' },
};
export const DEST_ORDER = ['leo', 'station', 'ark', 'selene', 'selene_surface', 'aurelia', 'aurelia_base', 'rubra', 'rubra_surface', 'ignis', 'ignis_surface', 'jovus', 'jovus_base'];
// payloads: where they may go, research needed, and how the price grows with each one you own
export const PAYLOADS = {
  sat1:    { dests: ['leo', 'selene', 'aurelia', 'rubra', 'ignis', 'jovus'], grow: 1.25 },
  comm1:   { dests: ['leo'], tech: 'comms', grow: 1.5, max: 10 },
  sat2:    { dests: ['leo', 'selene', 'aurelia', 'rubra', 'ignis', 'jovus'], tech: 'science', grow: 1.3 },
  stcore:  { dests: ['leo'], tech: 'orbital', max: 1 },
  mlab:    { dests: ['station'], tech: 'orbital', grow: 1.45 },
  mhab:    { dests: ['station'], tech: 'orbital', grow: 1.6 },
  outpost: { dests: ['selene_surface'], tech: 'lunar', max: 1 },
  lmine:   { dests: ['selene_surface'], tech: 'lunar', grow: 1.75, base: true },
  lhab:    { dests: ['selene_surface'], tech: 'lunarhab', grow: 1.85, base: true },
  lhabx:   { dests: ['selene_surface'], tech: 'lunarhab', grow: 1.85, base: true },
  lice:    { dests: ['selene_surface'], tech: 'lunarice', grow: 1.75, base: true },
  llab:    { dests: ['selene_surface'], tech: 'lunarlab', grow: 1.8, base: true },
  lhe3:    { dests: ['selene_surface'], tech: 'lunarhe3', grow: 1.8, base: true },
  marray:  { dests: ['station'], tech: 'orbital', max: 8, grow: 1.45 },      // (8 arrays of 5: more modules draw power now)
  mring:   { dests: ['station'], tech: 'lifesup', max: 2, grow: 3 },
  mdepot:  { dests: ['station'], tech: 'depots', grow: 1.9 },
  msilo:   { dests: ['station'], tech: 'logistics', max: 3, grow: 1.7 },
  mhe3t:   { dests: ['station'], tech: 'logistics', max: 3, grow: 1.7 },
  mvault:  { dests: ['station'], tech: 'logistics', max: 3, grow: 1.7 },
  mbio:    { dests: ['station'], tech: 'lifesup', grow: 1.7 },
  mair:    { dests: ['station'], tech: 'eva', max: 2, grow: 1.8 },
  mobs:    { dests: ['station'], tech: 'telescope', max: 2, grow: 2 },
  freighter: { dests: ['selene_surface', 'rubra_surface', 'ignis_surface', 'jovus_base', 'aurelia_base'], tech: 'logistics', grow: 1.6, freighter: true },
  // (goes to any colony you have founded; each one sent to a colony costs more than the last one there, so it speeds
  // a colony along rather than replacing growth)
  transport: { dests: ['selene_surface', 'rubra_surface', 'ignis_surface', 'jovus_base', 'aurelia_base', 'station', 'ark'], tech: 'lunarhab', grow: 1.35, colony: true },
  mdock:   { dests: ['station'], tech: 'exodus', max: 2, grow: 2.5 },
  arkpod:  { dests: ['ark'], tech: 'exodus' },
};
export const PAYLOAD_ORDER = ['sat1', 'comm1', 'sat2', 'stcore', 'mlab', 'mhab', 'marray', 'mring', 'mbio', 'mair', 'mobs', 'mdepot', 'msilo', 'mhe3t', 'mvault', 'mdock', 'arkpod', 'outpost', 'freighter', 'transport', 'lmine', 'lhab', 'lhabx', 'lice', 'llab', 'lhe3'];
export const SOUNDING_SCI = 8;

// ---------------------------------------------------------------- base buildings (on Terra)
export const PAD = { cost: [0, 150, 3000, 200000, 1500000], he3: [0, 0, 0, 200, 800], max: 5 };
export const HANGAR = { cost: [0, 300, 3000, 30000, 300000], max: 5, disc: 0.08 };    // per level: off rocket hardware and launch fuel
export const UPGRADE_GROW = { mine: 1.75, fuel: 1.75, track: 1.8, solar: 1.7, wind: 1.7, store: 1.6, salvage: 1.7 };
export const BUILDINGS = {
  mine:  { name: 'Metal Mine', cost: 30, grow: 1.55, desc: 'Digs metal for rockets and buildings.' },
  fuel:  { name: 'Fuel Plant', cost: 40, grow: 1.55, desc: 'Produces rocket fuel. Uses power.' },
  solar: { name: 'Solar Farm', cost: 25, grow: 1.5, desc: 'A solar tower: a field of mirrors aims sunlight at a receiver on a tower. Generates power for the base.' },
  wind:  { name: 'Wind Farm', cost: 30, grow: 1.5, desc: 'Turbines on the plot: power from the wind. Generates power for the base.' },
  track: { name: 'Tracking Station', cost: 80, grow: 1.6, desc: 'Dishes that download data from your satellites and stations: more science from everything you fly. Makes none by itself. Uses power.' },
  store: { name: 'Storage Yard', cost: 50, grow: 1.5, desc: 'Raises how much metal and fuel you can hold.' },
  salvage: { name: 'Salvage Yard', cost: 120, grow: 1.5, desc: 'Crews haul scrap back from rocket stages that come down downrange (every Voyager and Colossus first stage does) and turn it into metal.' },
};
// each plot takes one specific building (plots 9-12 are found by observatory surveys)
// one building of each kind (Mike, 29 Dec 2026): where there used to be two or three plots of a kind, there is one
// building with that many crews. Each crew works as one more building would and each level costs that many times as much
// (bstats and upgradeCost are per crew), so the economy keeps its pace with fewer buildings to tap.
export const PLOT_PLAN = ['mine', 'solar', 'fuel', 'track', 'store', 'wind', 'salvage'];
export const OLD_PLOT_PLAN = ['mine', 'solar', 'fuel', 'track', 'store', 'mine', 'wind', 'salvage', 'track', 'mine', 'fuel', 'track'];
export const CREWS = { mine: 2, track: 1, fuel: 1 };          // crews at the start; the old extra plots' surveys add the rest
export const crewsOf = (type, done) => (CREWS[type] || 1) + PROJECTS.filter(p => p.fx.crew === type && done && done[p.id]).length;
export const SCRAP_SHARE = 0.4;      // share of a rocket's metal left as scrap when its stage crashes on Terra
export const BOOSTER_SCRAP = 0.3;    // share of a Voyager's or Colossus's metal its first stage leaves downrange
export const BUILD_ORDER = ['mine', 'fuel', 'solar', 'track', 'store'];
// output doubles at levels 10, 25 and 50, and every 5th level is a milestone worth another +10% (so a tap late on
// still moves toward something you can feel: +5% each)
export const milestone = L => 1 + 0.05 * Math.floor(L / 5);
const mult = L => L * (L >= 10 ? 2 : 1) * (L >= 25 ? 2 : 1) * (L >= 50 ? 2 : 1) * milestone(L);
export function bstats(type, L) {
  const m = mult(L);
  switch (type) {
    case 'mine':  return { metal: 0.4 * m, power: -1 * L };
    case 'fuel':  return { fuel: 0.03 * m, power: -2 * L };
    case 'solar': case 'wind': return { power: 4 * m };
    // a tracking station multiplies satellite science: +7% per level, more from level 10
    case 'track': return { track: 0.035 * L * (L >= 10 ? 1.5 : 1) * milestone(L), power: -2 * L };
    case 'salvage': return { haul: 0.15 * m, power: -1 * L };
    case 'store': { const k = (Math.pow(1.45, L) - 1) / 0.45; return { metalCap: 400 * k, fuelCap: 40 * k }; }
  }
  return {};
}
export const BASE_CAP = { metal: 300, fuel: 30 };
export const PLOTS = 7;

// ---------------------------------------------------------------- observatory: slow surveys that run in real time
// One project at a time (two from level 3). Each finishes on the wall clock, even while the app is closed,
// and leaves a permanent perk. Higher levels work faster.
export const OBS = { cost: [0, 300, 3000, 30000, 300000], max: 5, speed: 0.15, twoAt: 3 };
const H = 3600;
export const PROJECTS = [
  { id: 'ridge',   name: 'Survey the east ridge', time: 150, cost: { metal: 25 }, fx: { crew: 'track' }, text: 'One more crew for the Tracking Station: it works as another one would. Costs what bringing a new one up to its level would.' },
  { id: 'ore1',    name: 'Prospect for ore', time: 600, cost: { science: 10 }, fx: { metal: 0.1 }, text: '+10% metal from mines.' },
  { id: 'upper',   name: 'Upper-air soundings', time: 900, cost: { science: 20 }, fx: { sounding: 1 }, text: 'Sounding rockets return twice the science.' },
  { id: 'selene',  name: 'Map Selene', time: 0.5 * H, cost: { science: 60 }, fx: { world: 'selene' }, text: 'Finds a lunar anomaly: +50% satellite science at Selene.' },
  { id: 'aquifer', name: 'Find an aquifer', time: 1 * H, cost: { science: 150 }, fx: { fuel: 0.15 }, text: '+15% fuel. Water makes propellant.' },
  { id: 'valley',  name: 'Survey the north valley', time: 1.5 * H, cost: { metal: 600 }, fx: { crew: 'mine' }, text: 'One more crew for the Metal Mine: it works as another one would. Costs what bringing a new one up to its level would.' },
  { id: 'sky1',    name: 'Catalogue the night sky', time: 2 * H, cost: { science: 500 }, fx: { space: 0.15 }, text: '+15% science from satellites.' },
  { id: 'rubra',   name: 'Map Rubra', time: 3 * H, cost: { science: 2000 }, fx: { world: 'rubra' }, text: 'Finds ancient riverbeds: +50% satellite science at Rubra.' },
  { id: 'aurelia', name: 'Radar-map Aurelia', time: 3 * H, cost: { science: 2500 }, fx: { world: 'aurelia' }, text: 'Sees through the clouds: +50% satellite science at Aurelia.' },
  { id: 'deep',    name: 'Deep crust scan', time: 4 * H, cost: { science: 6000 }, fx: { metal: 0.2 }, text: '+20% metal from mines and outposts.' },
  { id: 'coast',   name: 'Survey the coast', time: 5 * H, cost: { metal: 20000 }, fx: { crew: 'fuel' }, text: 'One more crew for the Fuel Plant: it works as another one would. Costs what bringing a new one up to its level would.' },
  { id: 'ignis',   name: 'Map Ignis', time: 6 * H, cost: { science: 20000 }, fx: { world: 'ignis' }, text: 'Finds polar ice in the shadows: +50% satellite science at Ignis.' },
  { id: 'jovus',   name: 'Study the Jovus storm', time: 8 * H, cost: { science: 60000 }, fx: { world: 'jovus' }, text: '+50% satellite science at Jovus.' },
  { id: 'comet',   name: 'Track a comet', time: 10 * H, cost: { science: 100000 }, fx: { science: 400000 }, text: 'A once-in-a-lifetime pass: +400K science when done.' },
  { id: 'islands', name: 'Survey the islands', time: 12 * H, cost: { metal: 1000000 }, fx: { crew: 'track' }, text: 'One more crew for the Tracking Station: it works as another one would. Costs what bringing a new one up to its level would.' },
];

// ---------------------------------------------------------------- research
// Programs unlock rockets/payloads/destinations; upgrades multiply production.
export const TECH = [
  { id: 'autostage', g: 'program', name: 'Flight Computer', cost: 250, req: [], unlocks: 'Rockets fly the whole mission on their own: staging, orbit insertion, orbit raises, transfers, deploys and deorbits. You only give the go for launch.' },
  { id: 'comms',   g: 'program', name: 'Communications', cost: 20, req: [], unlocks: 'Comm Satellite. Each one in Terra orbit adds +4% to base production (up to 10).' },
  { id: 'heavy',   g: 'program', name: 'Heavy Rocketry', cost: 80, req: [], unlocks: 'Workhorse heavy launcher (needs Launch Pad Lv 2).' },
  { id: 'orbital', g: 'program', name: 'Orbital Construction', cost: 1500, req: ['heavy'], unlocks: 'Station Core, Lab, Habitat and Solar Array modules.' },
  { id: 'science', g: 'program', name: 'Advanced Sensors', cost: 800, req: ['comms'], unlocks: 'Science Satellite: 3x the science of a survey satellite.' },
  { id: 'legs',    g: 'program', name: 'Landing Legs', cost: 4000, req: ['heavy'], unlocks: 'Deployable legs and throttleable engines: powered landings on airless worlds. Needed for Lunar Mining.' },
  { id: 'heatshield', g: 'program', name: 'Heat Shields', cost: 4800, req: ['heavy'], unlocks: 'Stages survive coming back through the air. Needed for Stage Recovery.' },
  { id: 'lifesup', g: 'program', name: 'Life Support', cost: 6400, req: ['orbital'], unlocks: 'Biosphere module (a hydroponic greenhouse), the Gravity Ring (room for a bigger crew), and habitats can hold a full crew of 4.' },
  { id: 'eva',     g: 'program', name: 'EVA Systems', cost: 11000, req: ['orbital'], unlocks: 'Airlock module: spacewalks to service the station\'s outside experiments.' },
  { id: 'telescope', g: 'program', name: 'Space Telescope', cost: 19000, req: ['orbital', 'science'], unlocks: 'Observatory module: science that grows with every lab aboard.' },
  { id: 'precision', g: 'program', name: 'Precision Landing', cost: 32000, req: ['legs', 'lunar'], unlocks: 'Landers put down on their own colony pads. Needed for the Colonial Program.' },
  { id: 'radshield', g: 'program', name: 'Radiation Shielding', cost: 96000, req: ['interplanetary'], unlocks: 'Crews survive the long crossings. Needed for the Colonial Program.' },
  { id: 'lunar',   g: 'program', name: 'Lunar Mining', cost: 8000, req: ['heavy', 'legs'], unlocks: 'Lunar Outpost: mines metal and ice on Selene.' },
  { id: 'interplanetary', g: 'program', name: 'Interplanetary Flight', cost: 40000, req: ['lunar', 'science'], unlocks: 'Workhorse missions to Aurelia and Rubra.' },
  { id: 'nuclear', g: 'program', name: 'Nuclear Propulsion', cost: 560000, he3: 20, req: ['interplanetary', 'lunarhe3'], unlocks: 'Voyager launcher (needs Launch Pad Lv 3): Ignis and Jovus. Fuelled by helium-3 from Selene.' },
  { id: 'lunarhe3', g: 'program', name: 'Helium-3 Mining', cost: 24000, req: ['lunar'], needBase: true, unlocks: 'He-3 Extractors for the Selene base. Helium-3 is what the outer system runs on.' },
  { id: 'colonial', g: 'program', name: 'Colonial Program', cost: 240000, he3: 60, req: ['interplanetary', 'lunarhe3', 'precision', 'radshield'], unlocks: 'The Colossus launcher (Pad Lv 4) and a permanent colony on Rubra. Needs a satellite there first.' },
  { id: 'foundry', g: 'program', name: 'Ignis Foundry', cost: 2400000, he3: 300, req: ['colonial', 'nuclear'], unlocks: 'A metal foundry on scorching Ignis. Needs a satellite there first.' },
  { id: 'refinery', g: 'program', name: 'Jovus Refinery', cost: 4000000, he3: 800, exo: { biomass: 300 }, req: ['foundry'], unlocks: 'An orbital refinery skimming helium-3 from Jovus. Needs a satellite there first.' },
  { id: 'drills1', g: 'upgrade', name: 'Automated Drills', cost: 40, req: [], fx: { metal: 0.25 }, unlocks: '+25% metal from mines.' },
  { id: 'refine1', g: 'upgrade', name: 'Cryogenic Refining', cost: 80, req: [], fx: { fuel: 0.25 }, unlocks: '+25% fuel from fuel plants.' },
  { id: 'labs1',   g: 'upgrade', name: 'Signal Processing', cost: 100, req: [], fx: { space: 0.25 }, unlocks: '+25% science from satellites.' },
  { id: 'store1',  g: 'upgrade', name: 'Pressure Vessels', cost: 150, req: [], fx: { store: 1 }, unlocks: 'Doubles metal and fuel storage.' },
  { id: 'data1',   g: 'upgrade', name: 'Data Compression', cost: 3200, req: ['comms'], fx: { space: 0.25 }, unlocks: '+25% science from satellites and stations.' },
  { id: 'reuse1',  g: 'upgrade', name: 'Stage Recovery', cost: 9600, req: ['heavy', 'heatshield'], fx: { recover: 0.3 }, unlocks: 'Upper stages fly home from Terra orbit and land. Each landing returns 30% of the launch\'s metal, payload included.' },
  { id: 'depots', g: 'program', name: 'Orbital Refuelling', cost: 14000, req: ['orbital', 'lunar'], unlocks: 'Fuel Depot modules for the station. Missions beyond Terra orbit top up there and need up to half as much fuel from the ground.' },
  { id: 'logistics', g: 'program', name: 'Lunar Logistics', cost: 64000, req: ['depots', 'lunarice'], needBase: true, unlocks: 'Cargo Freighters. Colonies stockpile their surplus in a cargo yard; a freighter based there hauls it up to your station: extra metal, He-3 and depot fuel.' },
  { id: 'autoroute', g: 'upgrade', name: 'Cargo Automation', cost: 240000, req: ['logistics'], unlocks: 'Standing routes: freighters fly run after run on their own, even while the app is closed.' },
  { id: 'bulk', g: 'upgrade', name: 'Bulk Freight', cost: 1400000, he3: 150, exo: { biomass: 200 }, req: ['autoroute', 'colonial'], unlocks: 'Freighters carry 2.5x the cargo and turn around 25% faster.' },
  { id: 'skyhook', g: 'program', name: 'Aurelia Skyhook', cost: 3500000, he3: 400, exo: { biomass: 300 }, req: ['refinery'], unlocks: 'An orbital base at Aurelia that trails scoops through the cloud tops: the feedstock for aerogel. Needs a satellite there first.' },
  { id: 'complex', g: 'program', name: 'Automated Launch Complex', cost: 480000, he3: 100, req: ['autoroute'], unlocks: 'A second launch site down the coast. Its reusable rockets fly standing routes on their own: shipyard supply runs that lift metal, fuel and He-3 to the station hold, or colony runs that bring a colony\'s cargo yard home.' },
  { id: 'exodus', g: 'program', name: 'Exodus Initiative', cost: 900000, he3: 300, req: ['colonial', 'complex'], unlocks: 'Begin the Ark: a ship to carry your people out of the solar system. Construction Docks at Station Alpha build it section by section from the station hold. The keel needs only metal; each later section needs what a newer colony makes, so the Ark grows as the program does.' },
  { id: 'fusion', g: 'program', name: 'Fusion Drive', cost: 2500000, he3: 1200, exo: { iridium: 800 }, req: ['exodus', 'foundry'], unlocks: 'The Ark\'s main engine: a helium-3 fusion torch shielded with Ignis iridium.' },
  { id: 'cryo', g: 'program', name: 'Cryosleep', cost: 1000000, he3: 600, exo: { biomass: 400 }, req: ['exodus'], unlocks: 'Colonists sleep through the crossing. Lets the Ark\'s habitat rings be built.' },
  { id: 'starnav', g: 'program', name: 'Interstellar Navigation', cost: 5000000, he3: 1500, exo: { mhyd: 1000, aerogel: 1000 }, req: ['fusion', 'cryo', 'starcharts'], unlocks: 'Charts the way out: the Ark\'s command and navigation section.' },
  { id: 'starcharts', g: 'program', name: 'Stellar Cartography', cost: 4000000, he3: 800, exo: { aerogel: 500 }, req: ['exodus', 'skyhook'], unlocks: 'Maps the nearby stars and picks where the Ark is going. Needed for Interstellar Navigation.' },
  { id: 'autoweld', g: 'upgrade', name: 'Automated Welding', cost: 4000000, he3: 1500, exo: { iridium: 1500 }, req: ['drones', 'fusion'], fx: { dock: 0.25 }, unlocks: '+25% more building speed at the Construction Docks.' },
  { id: 'crewrot', g: 'upgrade', name: 'Crew Rotation', cost: 4800000, he3: 1500, exo: { biomass: 3000 }, req: ['drydock', 'cryo'], unlocks: 'Shifts at the Construction Docks run round the clock: full building speed while the app is closed (half without it).' },
  { id: 'sleeperx', g: 'upgrade', name: 'Sleeper Transports', cost: 1200000, he3: 300, exo: { biomass: 600 }, req: ['cryo', 'bulk'], unlocks: 'Colonist Transports to the Ark carry twice as many sleepers.' },
  { id: 'compact', g: 'upgrade', name: 'Exotic Compaction', cost: 5000000, he3: 1200, exo: { aerogel: 800 }, req: ['skyhook', 'cryohold'], unlocks: 'Exotics Vaults hold half as much again of each exotic.' },
  { id: 'drydock', g: 'upgrade', name: 'Orbital Drydock', cost: 2000000, he3: 800, req: ['exodus'], unlocks: 'Room for a second Construction Dock at the station: twice the crew on the Ark.' },
  { id: 'drones', g: 'upgrade', name: 'Construction Drones', cost: 3000000, he3: 600, exo: { iridium: 600 }, req: ['exodus', 'eva'], fx: { dock: 0.5 }, unlocks: '+50% building speed at the Construction Docks.' },
  { id: 'cryohold', g: 'upgrade', name: 'Cryogenic Holds', cost: 1600000, he3: 400, exo: { biomass: 500 }, req: ['complex'], fx: { hold: 1 }, unlocks: 'Doubles everything the station hold can take, sleepers included.' },
  { id: 'tugs', g: 'upgrade', name: 'Heavy Lifters', cost: 2800000, he3: 600, req: ['complex2'], unlocks: 'Launch Complex supply runs carry 50% more.' },
  { id: 'complex2', g: 'upgrade', name: 'Rapid Turnaround', cost: 1900000, exo: { biomass: 400 }, req: ['complex'], unlocks: 'Launch Complex rockets turn around 35% faster.' },
  { id: 'exo1', g: 'upgrade', name: 'Exotic Extraction', cost: 1300000, he3: 300, exo: { iridium: 200 }, req: ['logistics', 'foundry'], fx: { exo: 0.5 }, unlocks: '+50% iridium, biomass, metallic hydrogen and aerogel from your colonies.' },
  { id: 'exo2', g: 'upgrade', name: 'Deep Extraction', cost: 4800000, he3: 1500, exo: { iridium: 500, mhyd: 500 }, req: ['exo1', 'exodus'], fx: { exo: 1 }, unlocks: '+100% exotic materials from your colonies.' },
  { id: 'lunarhab', g: 'program', name: 'Lunar Habitation', cost: 19000, req: ['lunar'], needBase: true, unlocks: 'Habitat modules for the Selene base: +15% base output each. Colonist Transports: settlers from Terra for any colony with room.' },
  { id: 'lunarice', g: 'program', name: 'Polar Ice Mining', cost: 29000, req: ['lunar'], needBase: true, unlocks: 'Ice Extractor modules: the Selene base makes rocket fuel.' },
  { id: 'lunarlab', g: 'program', name: 'Lunar Science', cost: 48000, req: ['lunarhab'], needBase: true, unlocks: 'Lunar Lab modules: science from the Selene base.' },
  { id: 'regolith', g: 'upgrade', name: 'Regolith Processing', cost: 96000, req: ['lunarice'], needBase: true, fx: { lunar: 0.4 }, unlocks: '+40% from everything at the Selene base.' },
  { id: 'drills2', g: 'upgrade', name: 'Deep Core Drilling', cost: 24000, req: ['drills1', 'lunar'], fx: { metal: 0.5 }, unlocks: '+50% metal from mines and outposts.' },
  { id: 'refine2', g: 'upgrade', name: 'Catalytic Cracking', cost: 48000, req: ['refine1'], fx: { fuel: 0.5 }, unlocks: '+50% fuel.' },
  { id: 'store2',  g: 'upgrade', name: 'Orbital Warehousing', cost: 64000, req: ['store1', 'orbital'], fx: { store: 2 }, unlocks: 'Triples storage.' },
  { id: 'labs2',   g: 'upgrade', name: 'Quantum Computing', cost: 96000, req: ['labs1'], fx: { space: 0.5 }, unlocks: '+50% science from satellites.' },
  { id: 'data2',   g: 'upgrade', name: 'Laser Relays', cost: 480000, req: ['data1', 'interplanetary'], fx: { space: 0.5 }, unlocks: '+50% science from satellites and stations.' },
  { id: 'reuse2',  g: 'upgrade', name: 'Rapid Reuse', cost: 640000, req: ['reuse1'], fx: { recover: 0.3 }, unlocks: 'Landed stages return 60% of the launch\'s metal, payload included.' },
  { id: 'drills3', g: 'upgrade', name: 'Asteroid Prospecting', cost: 2400000, he3: 1500, exo: { iridium: 600 }, req: ['drills2', 'nuclear'], fx: { metal: 1 }, unlocks: '+100% metal from mines and outposts.' },
];
// The pace of the game: research past the first few cheap steps costs more the further along it is (x1 up to 1,000
// science, rising to x2 for the last projects), and the Ark takes more to build, so the program grows over a couple of weeks of play rather
// than one. (Set once here, so every screen, goal and test reads the same price.)
// mid: research between 3K and 500K science (base price) costs this much more again, so fewer items land in the first
// two days and more of the program is left for later
export const PACE = { sci: 0.5, sciMax: 3.0, mid: 2.2, ark: 3, arkWork: 1, arkRare: 0.75, arkHe3: 2.5 };
for (const t of TECH) {
  if (t.cost <= 1000) continue;
  const k = Math.min(PACE.sciMax, 1 + PACE.sci * Math.log10(t.cost / 1000)) * (t.cost >= 3000 && t.cost <= 500000 ? PACE.mid : 1), nice = x => { const p = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; };
  t.cost = nice(t.cost * k);
  if (t.he3) t.he3 = nice(t.he3 * k);
}

// ---------------------------------------------------------------- space income
export const SAT_SCI = 0.03;                       // per second, x payload sci x body multiplier
// a station's science comes from its labs (crewed), a little from the core and the observatory; habitats and
// biospheres only hold and feed the crew that runs the labs (rebalanced: a station is the big step up from satellites)
export const STATION_SCI = { core: 0.05, lab: 0.6, obs: 0.3 };
// a station's crew: the core holds 2, each habitat 4 (with life support for more than one), each biosphere feeds 4 more;
// a lab needs 3 to run at full strength
export const STATION_CREW = { core: 2, hab: 4, bio: 4, lab: 3, habNoLife: 1 };
// a station's power: the core's own panels run 2 of the modules that draw it (labs, biospheres, observatories), each
// Solar Array module 4 more; short of power, those modules slow down to what there is. Crew: without a Gravity Ring
// the station has room for 14 aboard, each ring 24 more (and +10% station science: a crew that can live there)
export const STATION_POWER = { core: 2, array: 5, use: ['lab', 'bio', 'obs', 'hab', 'air', 'dock', 'ring'] };      // (habitats, airlocks, docks and the ring's motors draw power too: a player felt a station this size needed more panels)
export const STATION_RING = { room: 14, per: 24, sci: 0.1 };
export const OUTPOST = { metal: 1.2, fuel: 0.04 }; // legacy (per outpost)
// ---------------------------------------------------------------- world bases (one per world, grown module by module)
// per module and second; pop = how many colonists it houses; boost = +x to everything the base makes
export const WORLDS = {
  selene: { name: 'Selene Base', where: 'surface', dest: 'selene_surface', needSat: false,
            mods: { hub: { pop: 4 }, mine: { metal: 1.3 }, hab: { pop: 10, boost: 0.15 }, habx: { pop: 20, boost: 0.15 }, ice: { fuel: 0.08 }, lab: { sci: 0.09 }, he3: { he3: 0.004 } } },
  rubra:  { name: 'Rubra Colony', where: 'surface', dest: 'rubra_surface', needSat: true, tech: 'colonial', price: 3,
            mods: { hub: { pop: 8 }, mine: { metal: 2.2 }, hab: { pop: 24, boost: 0.15 }, habx: { pop: 48, boost: 0.15 }, ice: { fuel: 0.25 }, lab: { sci: 0.18 }, farm: { pop: 40, boost: 0.05, exo: { biomass: 0.0025 } } } },
  ignis:  { name: 'Ignis Foundry', where: 'surface', dest: 'ignis_surface', needSat: true, tech: 'foundry', price: 6,
            mods: { hub: { pop: 4 }, mine: { metal: 5, exo: { iridium: 0.0035 } }, hab: { pop: 12, boost: 0.15 }, habx: { pop: 24, boost: 0.15 }, solar: { boost: 0.25 }, he3: { he3: 0.012 }, lab: { sci: 0.24 } } },
  jovus:  { name: 'Jovus Refinery', where: 'orbit', dest: 'jovus_base', needSat: true, tech: 'refinery', price: 10,
            mods: { hub: { pop: 6 }, skimmer: { he3: 0.05, exo: { mhyd: 0.004 } }, hab: { pop: 16, boost: 0.15 }, habx: { pop: 32, boost: 0.15 }, lab: { sci: 0.36 }, depot: { fuel: 0.4 } } },
  aurelia: { name: 'Aurelia Skyhook', where: 'orbit', dest: 'aurelia_base', needSat: true, tech: 'skyhook', price: 7,
            mods: { hub: { pop: 6 }, skimmer: { exo: { aerogel: 0.004 } }, hab: { pop: 14, boost: 0.15 }, habx: { pop: 28, boost: 0.15 }, lab: { sci: 0.42 }, depot: { fuel: 0.3 } } },
};
// exotic materials: one from each outer world's colony, gathered in its cargo yard, needed only for the Ark
export const EXO = {
  iridium: { name: 'Iridium', world: 'ignis', color: '#b9b2cc', text: 'refined from Ignis ore' },
  biomass: { name: 'Biomass', world: 'rubra', color: '#a3b878', text: 'grown in Rubra greenhouses' },
  mhyd:    { name: 'Metallic hydrogen', world: 'jovus', color: '#bcd6e2', text: 'compressed from the Jovus clouds' },
  aerogel: { name: 'Aerogel', world: 'aurelia', color: '#dcbca4', text: 'spun from Aurelia\'s cloud tops' },
};
export const EXO_ORDER = ['iridium', 'biomass', 'mhyd', 'aerogel'];
// the Ark: built section by section in orbit around Terra. need: what each section takes (metal has to be lifted up there)
export const ARK = {
  alt: 320e3,
  // built in this order, each as its colony comes online: the keel from Terra's metal, the rings from Rubra's biomass
  // and the colonists, the drive from Ignis iridium, the tanks from Jovus, the shield from Aurelia, the bridge from science.
  // need: what each section is built from. Metal, He-3, fuel, the exotics and sleepers come out of the station hold;
  // science out of your own. work: crew-hours at the Construction Dock (the materials go in as the work goes on)
  sections: [
    { id: 'keel', name: 'Keel & spine', need: { metal: 2.4e6 }, work: 240, text: 'A long pressurised truss: everything else hangs from it.' },
    { id: 'rings', name: 'Habitat rings', tech: 'cryo', need: { metal: 3.4e6, biomass: 6000, sleepers: 300 }, work: 600, text: 'Two counter-rotating rings with gravity, farms and cryosleep halls. The first sleepers move in as they go up.' },
    { id: 'drive', name: 'Fusion drive', tech: 'fusion', need: { metal: 2.7e6, he3: 12000, iridium: 4500 }, work: 480, text: 'A helium-3 torch behind an iridium shadow shield, with radiators the size of fields.' },
    { id: 'tanks', name: 'Propellant farm', need: { metal: 2.25e6, mhyd: 5000, fuel: 400000 }, work: 360, text: 'A cluster of eight geodesic depot spheres on the spine: reaction mass for a crossing measured in centuries, and the bays that take the stockpile we leave with.' },
    { id: 'shield', name: 'Shield & life support', need: { metal: 2.25e6, aerogel: 4500 }, work: 400, text: 'An aerogel-and-water dust shield on the bow, and the systems that keep everyone breathing.' },
    { id: 'bridge', name: 'Command & navigation', tech: 'starnav', need: { metal: 1.35e6, science: 3e6 }, work: 300, text: 'The bridge, the long-range dish, and a star catalogue to steer by.' },
  ],
  // the last load before the crossing: fuel for the drive and the rest of the sleepers (no building work)
  depart: { he3: 12000, fuel: 300000, sleepers: 100 },
  // the tenders that haul that load from the station depot out to the Ark's depot cluster, one bay's cassette a trip (a
  // quarter of one kind's load), one tender per Construction Dock: time is the round trip in seconds, unloading at half
  haul: { time: 180, bays: 4 },
};
// (sleepers stay as they are: 400 people is the story, whatever the pace; He-3 and the exotics, which come by freight,
// count for more (He-3, which the colonies make by the hundred thousand, most of all), so the hold empties faster than
// the crews can work)
const arkK = k => k === 'sleepers' ? 1 : PACE.ark * (k === 'he3' ? PACE.arkHe3 : ['iridium', 'biomass', 'mhyd', 'aerogel'].includes(k) ? PACE.arkRare : 1);
for (const sec of ARK.sections) { for (const k in sec.need) sec.need[k] = Math.round(sec.need[k] * arkK(k)); sec.work *= PACE.arkWork; }
// (the departure load stays at the plain pace: it can only be loaded once the last section is built, so a big one is just waiting)
for (const k in ARK.depart) ARK.depart[k] = Math.round(ARK.depart[k] * (k === 'he3' ? PACE.ark : 1));
// the shipyard: what Station Alpha's hold takes on its own, and what each module adds (the Fuel Depot's fuelCap too);
// sleepers wait in cryo berths; crew at each Construction Dock builds; airlocks, Construction Drones speed it
export const SHIPYARD = {
  hold: { metal: 200000, he3: 1000, fuel: 20000, exo: 500, sleepers: 20 },
  per: { silo: 250000, he3t: 10000, vault: 2000, hab: 20, bio: 40 },
  dockCrew: 12, air: 0.25,
  away: 0.5,                       // the docks work at this pace while the app is closed (Crew Rotation: full pace)
  sleepersPerRun: 12,              // colonists a freighter carries up per run while the Ark wants sleepers
  keepPop: 0.5,                    // ...but never below this share of the colony's room
};
// the Automated Launch Complex: reusable rockets on standing routes (real-time runs, like freighters)
export const COMPLEX = {
  cost: [250000, 900000, 2500000, 5000000], he3: [100, 300, 800, 1500], max: 4,
  arkLift: 60000,                // metal a supply run lifts to the station hold
  liftFuel: 15000, liftHe3: 1500, // ...and fuel and He-3, when the hold has room for them
  power: 20,                     // Terra power each complex level draws
  arkTime: 480, arkFuel: 60,     // seconds per round trip, propellant per run
  fetchTime: 1.25, fetchFuel: 2, // colony runs: times a freighter's trip and fuel
  reserve: 0.5,                  // a supply run never takes your metal below this share of storage
  reserveMax: 200000,            // ...and never holds back more than this
};
// a colony module's name at a world (on Vesper, Nerea's skimmer is a sea pump: its harbour floats on the ocean)
export const modName = (m, w) => SYS === 'vesper' && m === 'skimmer' && w === 'aurelia' ? 'Sea Pump' : MOD_NAMES[m];
export const MOD_NAMES = { hub: 'Base Hub', mine: 'Mine', hab: 'Habitat', habx: 'Expandable Habitat', ice: 'Ice Extractor', lab: 'Lab', he3: 'He-3 Extractor', farm: 'Greenhouse', solar: 'Solar Field', skimmer: 'Gas Skimmer', depot: 'Fuel Depot' };
export const MOD_TEXT = {
  hub: 'Command, airlock, power. Founds the base; every other module plugs into it.', mine: 'Digs ore and turns it into metal.', hab: 'Room for colonists, and +15% to everything the base makes.', habx: 'An inflatable habitat: twice the room of a standard one, and +15% to everything the base makes.',
  ice: 'Melts ice and splits it into rocket fuel.', lab: 'Steady science from the surface.', he3: 'Sifts helium-3 out of the ground. Late research runs on it.',
  farm: 'Grows food: room for many more colonists.', solar: 'Sunlight this close to Sol is fierce: +25% to the whole base.', skimmer: 'Dips into the clouds and scoops helium-3.', depot: 'Stores and sells refined propellant: fuel.',
};
export const MOD_TECH = { lab: { selene: 'lunarlab' }, hab: { selene: 'lunarhab' }, habx: { selene: 'lunarhab' }, ice: { selene: 'lunarice' }, he3: { selene: 'lunarhe3' } };
// colonisation: colonists arrive and grow up to the housing the base has; more people, more output, and the base looks it
export const COLONY = { tiers: [[0, 'Outpost'], [10, 'Settlement'], [40, 'Colony'], [120, 'City']], perPop: 1 / 200, selfBonus: 0.2, localPerTier: 3,
  // how many colonists each working module needs to run at full strength (the hub and habitats just house people); the
  // lander that founds a colony brings its first couple of colonists down with the hub
  crew: { mine: 3, ice: 2, lab: 4, he3: 2, skimmer: 3, depot: 1, farm: 2, solar: 0 }, arrive: 2,
  // each kind of module is one building that levels up as more of that kind arrive, to this level (habitats and
  // expandable habitats count together as the Habitat)
  maxLevel: 5,
  // a Colonist Transport seats 10 settlers, or a tenth of the colony's room if that is more (a 280-room Rubra takes 28)
  transport: { seats: 10, share: 0.1, station: 40, stationGrow: 1.06, crew: 12, crewGrow: 1.12 } };      // (crew: people a transport brings to Station Alpha to work there)      // (station: sleepers a transport takes up to Station Alpha's cryo hold for the Ark, 2x with Sleeper Transports)
const MOD_TEXT_W = { aurelia: { skimmer: 'Trails a scoop through the upper clouds: carbon and silica, spun into aerogel.', hub: 'Command, docking and power for the skyhook.' } };
// (a module that gathers an exotic says so: nothing told you the Greenhouse is where biomass comes from)
export const exoLine = d => d && d.exo ? ` The only source of ${Object.keys(d.exo).map(k => EXO[k].name.toLowerCase()).join(' and ')}.` : '';
for (const w of ['rubra', 'ignis', 'jovus', 'aurelia']) {
  const W = WORLDS[w];
  for (const m in W.mods) {
    const id = `${w}_${m}`, hub = m === 'hub';
    PARTS[id] = { name: hub ? W.name.split(' ')[1] + ' Hub' : `${MOD_NAMES[m]}`, cat: 'payload', mass: hub ? 3.0 : m === 'habx' ? 3.2 : 2.8, cost: Math.round((hub ? 150 : 120) * W.price * (m === 'habx' ? 1.8 : 1)), w: 1.25, h: 2.6,
                  payload: 'module', mod: m, world: w, desc: `${hub ? `Founds the ${W.name}.` : `Joins the ${W.name}.`} ${(MOD_TEXT_W[w] || {})[m] || MOD_TEXT[m]}${exoLine(W.mods[m])}` };
    PAYLOADS[id] = hub ? { dests: [W.dest], tech: W.tech, max: 1, world: w } : { dests: [W.dest], tech: W.tech, grow: 1.7, base: true, world: w };
    PAYLOAD_ORDER.push(id);
  }
}
// the Selene base: per second, per module (each extra module of a kind adds a bit less)
export const LUNAR = { hub: { metal: 0.6, fuel: 0.02 }, mine: { metal: 1.3 }, ice: { fuel: 0.08 }, lab: { sci: 0.03 }, hab: 0.15, falloff: 0.82 };
// ---------------------------------------------------------------- logistics: cargo yards, freighters and the fuel depot
// A colony keeps sending home what it makes; on top of that it stockpiles a surplus (export share of its output)
// in a cargo yard, up to stockHours of it. A freighter based there carries the yard up to the station.
// Runs take real time (like surveys) so standing routes keep flying while the app is closed.
export const FREIGHT = {
  export: { metal: 1, fuel: 1, he3: 1 },
  stockHours: 8,
  hold: { metal: 60000, he3: 150, fuel: 120, exo: 250 },
  // what the station can take in from one docking: one ordinary hold on its own; the storage modules (Metal Silo,
  // He-3 Tank, Exotics Vault) each add this much, for Bulk Freight's bigger holds. What doesn't fit rides back down.
  intake: { metal: 60000, he3: 150, exo: 250 }, store: { silo: 50000, he3t: 120, vault: 250 },
  bulk: 2.5, bulkTime: 0.75,
  time: { selene: 420, rubra: 1500, ignis: 2100, jovus: 3000, aurelia: 1700 },   // real seconds for a round trip
  fuel: { selene: 6, rubra: 28, ignis: 40, jovus: 64, aurelia: 34 },              // propellant a round trip burns (t)
  reserve: 3,                                                           // round trips of fuel the yard keeps back for refuelling
  depotShare: 0.5,                                                      // most of a launch's fuel the depot can supply
  anim: 14,                                                             // seconds of liftoff / landing you can watch
  names: ['Kestrel', 'Heron', 'Osprey', 'Petrel', 'Tern', 'Albatross', 'Gannet', 'Shrike', 'Swift', 'Plover', 'Curlew', 'Skua'],
};
export const COMM_BONUS = 0.04, COMM_MAX = 10;
export const SAT_FALLOFF = 0.65;                  // each extra satellite at the same world earns 65% of the previous
export const LAB_FALLOFF = 0.85;                   // same for station labs

// ================================================================ Vesper
// Vesper is the same game as Sol: every rule, number, screen and mission, on a new star's worlds. Each world plays
// the part of one of Sol's (the game's ids stay the same: 'terra' is the home world in either system), with its own
// name, orbit, look and story; the materials keep their jobs under new names. What a player reads is renamed as it
// is shown (T, below, installed over the page by systems.js), so no text in the game needs a copy for each system.
//   Solace (home: cold dunes, deep ice, the domes)  · Lantern (its moon)  · Fornax (molten, nearest the star)
//   Nerea (an ocean world under a wet sky)          · Umbra (frozen)      · Halcyon (a ringed giant)
//   Glass does metal's job, star fuel He-3's; obsidian, ice moss, ring metal and kelp silk are the four exotics;
//   Skydock is the station, and Perpetua is built at it the way the Ark is built at Station Alpha.
export const VESPER_NAMES = { sol: 'Vesper', terra: 'Solace', selene: 'Lantern', ignis: 'Fornax', aurelia: 'Nerea', rubra: 'Umbra', jovus: 'Halcyon' };
const RENAME = SYS !== 'vesper' ? null : [
  ['Station Alpha', 'Skydock'], ['STATION ALPHA', 'SKYDOCK'], ['the Ark', 'Perpetua'], ['The Ark', 'Perpetua'], ['THE ARK', 'PERPETUA'], ['Ark', 'Perpetua'], ['ARK', 'PERPETUA'],
  ['Metal Mine', 'Glassworks'], ['Regolith Mine', 'Glass Furnace'], ['Metal Silo', 'Glass Silo'], ['Metallic hydrogen', 'Ring metal'], ['metallic hydrogen', 'ring metal'],
  ['Helium-3', 'Star fuel'], ['helium-3', 'star fuel'], ['He-3', 'Star fuel'], ['HE-3', 'STAR FUEL'], ['He3', 'Star fuel'],
  ['Iridium', 'Obsidian'], ['iridium', 'obsidian'], ['IRIDIUM', 'OBSIDIAN'], ['Biomass', 'Ice moss'], ['biomass', 'ice moss'], ['BIOMASS', 'ICE MOSS'], ['Aerogel', 'Kelp silk'], ['aerogel', 'kelp silk'], ['AEROGEL', 'KELP SILK'],
  ['Metal', 'Glass'], ['metal', 'glass'], ['METAL', 'GLASS'], ['solar system', 'Vesper system'],
  ['Launch Pad', 'Rail Gate'], ['launch pad', 'rail gate'], ['LAUNCH PAD', 'RAIL GATE'], ['Assembly Hall', 'Sled Yard'], ['Assembly', 'Sled Yard'], ['ASSEMBLY', 'SLED YARD'],
  ['Observatory', 'Mirror Array'], ['OBSERVATORY', 'MIRROR ARRAY'], ['Launch Complex', 'Roundhouse'], ['LAUNCH COMPLEX', 'ROUNDHOUSE'],      // (Solace's own four: see vesper/art/rail.js)
  ['Sounding Rocket', 'Flare'], ['Sounding rocket', 'Flare rocket'], ['sounding rocket', 'flare rocket'], ['SOUNDING ROCKET', 'FLARE'],
  ['Pathfinder', 'Glint'], ['PATHFINDER', 'GLINT'], ['Workhorse', 'Lumen'], ['WORKHORSE', 'LUMEN'], ['Voyager', 'Corona'], ['VOYAGER', 'CORONA'], ['Colossus', 'Zenith'], ['COLOSSUS', 'ZENITH'],
  ['Kestrel', 'Zephyr'], ['Heron', 'Mistral'], ['Osprey', 'Sirocco'], ['Petrel', 'Chinook'], ['Tern', 'Bora'], ['Albatross', 'Levant'], ['Gannet', 'Foehn'], ['Shrike', 'Gale'], ['Swift', 'Tramontane'], ['Plover', 'Harmattan'], ['Curlew', 'Squall'], ['Skua', 'Monsoon'],      // (freighters: Sol's birds become Vesper's winds)
  ['Aurelia Skyhook', 'Nerea Harbour'], ['AURELIA SKYHOOK', 'NEREA HARBOUR'], ['Jovus Refinery', 'Halcyon Skimmer'], ['JOVUS REFINERY', 'HALCYON SKIMMER'],
  ['Base Hub', 'Anchor'], ['Expandable Habitat', 'Expandable Quarters'], ['Greenhouse', 'Moss Garden'], ['Ice Extractor', 'Ice Well'], ['Gas Skimmer', 'Ring Scoop'], ['Solar Field', 'Sun Mirrors'],
  ['Terran', 'Solacian'], ['Lunar', 'Lantern'], ['lunar', 'Lantern'], ['LUNAR', 'LANTERN'],
  ...Object.entries(VESPER_NAMES).flatMap(([id, n]) => { const s = BODIES[id].name; return [[s, n], [s.toUpperCase(), n.toUpperCase()]]; }),
];
// renames a piece of text for the open system (Sol's text is left as it is)
const RENAME_RX = RENAME && new RegExp('\\b(' + RENAME.map(([a]) => a.replace(/[-.]/g, m => '\\' + m)).join('|') + ')\\b', 'g');
const RENAME_MAP = RENAME && new Map(RENAME);
export const T = !RENAME ? (s => s) : (s => typeof s === 'string' && s ? s.replace(RENAME_RX, m => RENAME_MAP.get(m) || m) : s);
if (SYS === 'vesper') {
  // the worlds: the same sizes, gravity, air and days as the Sol worlds whose parts they play (so every rocket, burn and
  // transfer works the same), on their own orbits and in their own colours. The planets' orbits are eccentric, each
  // tilted its own way (e, w: see orbit.js keplerRel), so the map reads as a different system from Sol's rings
  const W = {
    sol:     { color: '#f5c88e', desc: 'Vesper, an orange-white star: the Ark crossed 24 hours of dark to reach it.' },
    terra:   { a: 14.9e9, phase: 0.4, e: 0.07, w: 1.1, color: '#a7896a', desc: 'Home now. Cold dunes over deep ice, under a thin amber sky. The domes and the landing field.' },
    selene:  { a: 13.2e6, phase: 2.6, color: '#7d8a92', desc: "Solace's dark moon, frost in its craters. No air." },
    ignis:   { a: 5.9e9, phase: 1.3, e: 0.24, w: 2.5, color: '#3b2a26', desc: 'A molten world close to Vesper: black crust over glowing seams.' },
    aurelia: { a: 10.4e9, phase: 3.1, e: 0.13, w: 4.2, color: '#2f6f7a', desc: 'An ocean world under a heavy, wet sky. Nowhere to land: a skyhook fishes its seas.' },
    rubra:   { a: 22.4e9, phase: 4.6, e: 0.3, w: 0.2, color: '#c9d7de', desc: 'Frozen white plains and blue ice cliffs. Thin, cold air.' },
    jovus:   { a: 64.0e9, phase: 5.8, e: 0.17, w: 3.4, color: '#d8c49a', rings: true, desc: 'A ringed giant in cream and gold. Bring a lot of delta-v.' },
  };
  for (const id in W) Object.assign(BODIES[id], W[id], { name: VESPER_NAMES[id] });
  Object.assign(EXO.iridium, { color: '#8b7f9e' }); Object.assign(EXO.biomass, { color: '#9fc4a6' }); Object.assign(EXO.mhyd, { color: '#d9c48e' }); Object.assign(EXO.aerogel, { color: '#7fb7b0' });
  // the home base's buildings: the domed city's (same jobs and numbers)
  Object.assign(BUILDINGS.mine, { name: 'Glassworks', desc: 'Melts Solace sand into glass. Glass pays for rockets and buildings.' });
  Object.assign(BUILDINGS.fuel, { name: 'Cisterns', desc: 'Draws water from the deep ice and splits it into rocket fuel. Uses power.' });
  Object.assign(BUILDINGS.solar, { name: 'Hearth', desc: "The Ark's small reactor, now the city's power plant. Generates power for the base." });
  Object.assign(BUILDINGS.wind, { name: 'Grow Dome', desc: 'Crop racks and a wind mast under glass: power from the dune winds. Generates power for the base.' });
  Object.assign(BUILDINGS.track, { name: 'Beacon', desc: 'Flight control dishes that download data from your satellites and stations: more science from everything you fly. Makes none by itself. Uses power.' });
  Object.assign(BUILDINGS.store, { name: 'First Dome', desc: 'Homes, halls and stores under glass. Raises how much glass and fuel you can hold.' });
  Object.assign(BUILDINGS.salvage, { name: 'Workshop', desc: 'Crews haul back the stages that come down on the dunes (every Voyager and Colossus first stage does) and melt them down for glass.' });
  // Perpetua: built at Skydock section by section, from the same materials as the Ark (its look is the hull's stages)
  const P = { keel: ['The Yard', 'The dock belt itself, with a gold yard ring each side: everything else is built out from it.'],
    rings: ['Land and City', 'Green land on the inside of the hull, and the first blocks of homes. The first sleepers move in as it goes up.'],
    drive: ['Heart and Engine', 'The stern and its seven engines, fed with star fuel behind an obsidian shield.'],
    tanks: ['The Frame', 'Ribs and beams run out both ways from the belt, with the tanks of reaction mass between them.'],
    shield: ['The Glass', 'Thick hull, windows and the glass bow, lined with kelp silk against the dust.'],
    bridge: ['Sea and Sky', 'The light line comes on over the first water: the ship steers by its own sky.'] };
  for (const sec of ARK.sections) if (P[sec.id]) { sec.name = P[sec.id][0]; sec.text = P[sec.id][1]; }
  // Vesper's own names for the rockets, the freighters and the colony modules (Mike's picks, 27 Dec 2026)
  Object.assign(ROCKETS.sounding, { name: 'Flare' }); Object.assign(ROCKETS.pathfinder, { name: 'Glint' }); Object.assign(ROCKETS.workhorse, { name: 'Lumen' });
  Object.assign(ROCKETS.voyager, { name: 'Corona' }); Object.assign(ROCKETS.colossus, { name: 'Zenith' });
  FREIGHT.names = ['Zephyr', 'Mistral', 'Sirocco', 'Chinook', 'Bora', 'Levant', 'Foehn', 'Gale', 'Tramontane', 'Harmattan', 'Squall', 'Monsoon'];
  Object.assign(MOD_NAMES, { hub: 'Anchor', hab: 'Quarters', habx: 'Expandable Quarters', mine: 'Quarry', farm: 'Moss Garden', ice: 'Ice Well', lab: 'Study', solar: 'Sun Mirrors', skimmer: 'Ring Scoop', depot: 'Tank Farm' });
  for (const id in PARTS) { const p = PARTS[id]; if (p.world && p.mod) p.name = p.mod === 'hub' ? `${VESPER_NAMES[p.world]} Anchor` : modName(p.mod, p.world); }
}
