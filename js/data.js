// Grim Frontier — static game data: solar system, parts, buildings, research, missions.
// Scale is KSP-like (small planets) so orbits take minutes, not hours.
export const VERSION = '0.3.0';
export const G0 = 9.80665;

// a = orbit radius around parent (m), phase = starting angle (rad), R = radius (m), mu = GM (m^3/s^2),
// rot = sidereal day (s), atm = {h: top of atmosphere (m), rho0: sea-level density (kg/m^3), H: scale height (m)}
// sci = science multiplier for satellites/stations here.
export const BODIES = {
  sol:     { name: 'Sol', parent: null, R: 261.6e6, mu: 1.1723328e18, kind: 'star', color: '#f3e6c8', sci: 0 },
  ignis:   { name: 'Ignis', parent: 'sol', a: 5.263e9, phase: 0.8, R: 250e3, mu: 1.686e11, rot: 1210000,
             color: '#857a6e', sci: 6, desc: 'A small scorched rock closest to Sol.' },
  aurelia: { name: 'Aurelia', parent: 'sol', a: 9.832e9, phase: 2.4, R: 700e3, mu: 8.1717e12, rot: 80500,
             atm: { h: 90e3, rho0: 6.0, H: 7000 }, color: '#c4ad7f', sci: 5, desc: 'Cloud-wrapped and crushing. Thick, hot atmosphere.' },
  terra:   { name: 'Terra', parent: 'sol', a: 13.6e9, phase: 0, R: 600e3, mu: 3.5316e12, rot: 21549.4,
             atm: { h: 70e3, rho0: 1.225, H: 5600 }, color: '#3a6894', sci: 1, home: true, desc: 'Home. Oceans, continents and your space center.' },
  selene:  { name: 'Selene', parent: 'terra', a: 12e6, phase: 1.7, R: 200e3, mu: 6.5138e10, rot: 138984,
             color: '#8a8a8a', sci: 3, desc: "Terra's grey moon. No atmosphere." },
  rubra:   { name: 'Rubra', parent: 'sol', a: 20.726e9, phase: 3.9, R: 320e3, mu: 3.0136e11, rot: 65517,
             atm: { h: 50e3, rho0: 0.085, H: 7500 }, color: '#a25a40', sci: 5, desc: 'The red planet. Thin, dusty air.' },
  jovus:   { name: 'Jovus', parent: 'sol', a: 68.773e9, phase: 5.1, R: 6000e3, mu: 2.82528e14, rot: 36000,
             atm: { h: 600e3, rho0: 7, H: 30000 }, color: '#b89870', sci: 8, gas: true, desc: 'A banded gas giant. Bring a lot of delta-v.' },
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
  comm1:   { name: 'Comm Satellite', cat: 'payload', mass: 0.5, cost: 25, w: 1.25, h: 1.1, payload: 'sat', sci: 0, comm: true, desc: 'Relays data for the base: +5% to all base production.' },
  outpost: { name: 'Lunar Outpost', cat: 'payload', mass: 3.0, cost: 150, w: 1.25, h: 2.8, payload: 'module', mod: 'outpost', desc: 'Lands on Selene and mines metal and ice.' },
  mlab:    { name: 'Lab Module', cat: 'payload', mass: 2.5, cost: 70, w: 1.25, h: 2.6, payload: 'module', mod: 'lab', tech: 'orbital', desc: 'Dock to a station: steady science.' },
  mhab:    { name: 'Habitat Module', cat: 'payload', mass: 2.2, cost: 60, w: 1.25, h: 2.4, payload: 'module', mod: 'hab', tech: 'orbital', desc: 'Dock to a station: +25% station science.' },
  mdepot:  { name: 'Fuel Depot Module', cat: 'payload', mass: 1.5, cost: 60, w: 1.25, h: 2.6, payload: 'module', mod: 'depot', fuelCap: 20, tech: 'depots', desc: 'Dock to a station: stores 20 t of fuel for refuelling ships.' },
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
export const PART_CATS = [['control', 'Control'], ['payload', 'Payload'], ['tank', 'Tanks'], ['engine', 'Engines'], ['structure', 'Structure']];

// ---------------------------------------------------------------- pre-made rockets (no custom building)
// stack: parts top to bottom; 'PAYLOAD' is replaced by the chosen payload part.
export const ROCKETS = {
  sounding:   { name: 'Sounding Rocket', stack: ['probe', 'tank_s', 'tank_s', 'eng_hammer'], pad: 1,
                desc: 'Straight up and back down. Brings back upper-atmosphere data.', dests: ['sub'], maxPayload: 0 },
  pathfinder: { name: 'Pathfinder', stack: ['probe', 'PAYLOAD', 'tank_s', 'tank_s', 'eng_ember', 'dec_s', 'tank_s', 'tank_s', 'tank_s', 'tank_s', 'eng_hammer'], pad: 1,
                desc: 'Light two-stage launcher. Small satellites to Terra orbit.', dests: ['leo'], maxPayload: 0.8 },
  workhorse:  { name: 'Workhorse', stack: ['probe', 'PAYLOAD', 'tank_m', 'tank_m', 'eng_wisp', 'dec_s', 'adapter', 'tank_l', 'tank_l', 'eng_titan'], pad: 2, tech: 'heavy',
                desc: 'Heavy two-stage launcher. Station modules, and missions to Selene.', dests: ['leo', 'station', 'selene', 'selene_surface'], maxPayload: 3.2 },
};
export const ROCKET_ORDER = ['pathfinder', 'workhorse'];
export const DESTS = {
  sub:            { name: 'Suborbital hop', short: 'Suborbital' },
  leo:            { name: 'Terra orbit (90 km)', short: 'Terra orbit', body: 'terra' },
  station:        { name: 'Dock at station', short: 'Station', body: 'terra' },
  selene:         { name: 'Selene orbit (100 km)', short: 'Selene orbit', body: 'selene' },
  selene_surface: { name: 'Selene surface', short: 'Selene surface', body: 'selene' },
  planets:        { name: 'Other planets', short: 'Planets', locked: 'Interplanetary missions arrive in a coming update' },
};
// what you can buy to put on top of a rocket, where it may go, and what it unlocks with
export const PAYLOADS = {
  sat1:    { dests: ['leo', 'selene'] },
  comm1:   { dests: ['leo'], tech: 'comms' },
  sat2:    { dests: ['leo', 'selene'], tech: 'science' },
  stcore:  { dests: ['leo'], tech: 'orbital', unique: true },
  mlab:    { dests: ['station'], tech: 'orbital' },
  mhab:    { dests: ['station'], tech: 'orbital' },
  outpost: { dests: ['selene_surface'], tech: 'lunar' },
};
export const PAYLOAD_ORDER = ['sat1', 'comm1', 'sat2', 'stcore', 'mlab', 'mhab', 'outpost'];
export const SOUNDING_SCI = 8;

// ---------------------------------------------------------------- base buildings (on Terra)
export const PAD = { mass: [0, 20, 80, 300, 1000, 5000], cost: [0, 150, 900, 5000, 25000] };
export const HANGAR = { parts: [0, 12, 25, 50, 100, 250], cost: [0, 120, 700, 4000, 20000] };
export const BUILDINGS = {
  mine:  { name: 'Metal Mine', cost: 30, grow: 1.5, desc: 'Digs metal for rocket parts.' },
  fuel:  { name: 'Fuel Plant', cost: 40, grow: 1.5, desc: 'Produces rocket fuel. Needs power.' },
  solar: { name: 'Solar Farm', cost: 25, grow: 1.45, desc: 'Generates power for the base.' },
  lab:   { name: 'Research Lab', cost: 80, grow: 1.6, desc: 'Generates science for research. Needs power.' },
  store: { name: 'Storage Yard', cost: 50, grow: 1.5, desc: 'Raises how much metal and fuel you can store.' },
};
export const BUILD_ORDER = ['mine', 'fuel', 'solar', 'lab', 'store'];
const mult = L => L * (L >= 10 ? 2 : 1) * (L >= 25 ? 2 : 1);
export function bstats(type, L) {
  const m = mult(L);
  switch (type) {
    case 'mine':  return { metal: 0.4 * m, power: -1 * L };
    case 'fuel':  return { fuel: 0.03 * m, power: -2 * L };
    case 'solar': return { power: 4 * m };
    case 'lab':   return { science: 0.02 * m, power: -2 * L };
    case 'store': return { metalCap: 400 * L, fuelCap: 40 * L };
  }
  return {};
}
export const BASE_CAP = { metal: 300, fuel: 30 };
export const PLOTS = 8;

// ---------------------------------------------------------------- research
export const TECH = [
  { id: 'comms',   name: 'Communications', cost: 20, req: [], unlocks: 'Comm Satellite: each one in Terra orbit adds +5% to base production (up to 10)' },
  { id: 'heavy',   name: 'Heavy Rocketry', cost: 60, req: [], unlocks: 'Workhorse heavy launcher (needs Launch Pad Lv 2)' },
  { id: 'orbital', name: 'Orbital Construction', cost: 120, req: ['heavy'], unlocks: 'Station Core, Lab and Habitat modules' },
  { id: 'science', name: 'Advanced Sensors', cost: 150, req: ['comms'], unlocks: 'Science Satellite (3x the science of a survey satellite)' },
  { id: 'lunar',   name: 'Lunar Mining', cost: 300, req: ['heavy'], unlocks: 'Lunar Outpost: mines metal and ice on Selene' },
  { id: 'interplanetary', name: 'Interplanetary Flight', cost: 1500, req: ['lunar', 'orbital'], unlocks: 'Missions to Aurelia, Rubra, Ignis and Jovus (coming soon)', soon: true },
];

// ---------------------------------------------------------------- satellites & station science (per second)
export const SAT_SCI = 0.01;        // x part sci x body sci
export const STATION_SCI = { core: 0.01, lab: 0.05 };
export const OUTPOST = { metal: 1.2, fuel: 0.04 };   // per second per outpost
export const COMM_BONUS = 0.05, COMM_MAX = 10;
