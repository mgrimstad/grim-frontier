// Grim Frontier — game state, idle economy, research, missions, save/load.
import { BODIES, BUILDINGS, bstats, BASE_CAP, PLOTS, PAD, HANGAR, TECH, PARTS, DESIGNS, SAT_SCI, STATION_SCI, HOME } from './data.js';
import * as V from './vessel.js';
import * as O from './orbit.js';

export const SAVE_KEY = 'grimFrontier.save.v1';
export const OFFLINE_CAP = 12 * 3600;
export const WARPS = [1, 2, 4, 10, 50, 100, 1000, 10000, 100000];
export const PHYS_WARP_MAX = 2;          // index into WARPS (4x) while under physics
export const G = { S: null, R: {}, listeners: [] };

export function freshState() {
  const plots = Array.from({ length: PLOTS }, () => null);
  plots[0] = { b: 'mine', l: 1 }; plots[1] = { b: 'solar', l: 1 }; plots[2] = { b: 'fuel', l: 1 };
  return {
    v: 1, t: Date.now(), ut: 0, warp: 0,
    res: { metal: 120, fuel: 20, science: 0 },
    plots, pad: 1, hangar: 1, tech: {},
    design: DESIGNS[0].parts.slice(), designs: DESIGNS.map(d => ({ name: d.name, parts: d.parts.slice() })),
    vessels: [], active: null, nextId: 1, count: { rocket: 0, sat: 0, station: 0 },
    goal: 0, stats: { launches: 0, maxAlt: 0, soi: {}, orbit: {}, docks: 0, refuels: 0, landings: 0 },
    settings: { sound: true, haptics: true }, seen: {},
  };
}
export function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && d.v === 1) {
        const f = freshState();
        const S = Object.assign(f, d, { stats: Object.assign(f.stats, d.stats), settings: Object.assign(f.settings, d.settings), res: Object.assign(f.res, d.res) });
        V.setNextId(S.nextId || 1);
        return S;
      }
    }
  } catch (e) { console.warn('load failed', e); }
  return freshState();
}
const SKIP = new Set(['pred', 'nodePredCache', 'nodeKey', 'predUT']);
export function save() {
  const S = G.S; S.t = Date.now(); S.nextId = V.getNextId();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S, (k, v) => SKIP.has(k) ? undefined : v)); } catch (e) { /* storage blocked */ }
}

// ---------------------------------------------------------------- economy
export function recalc() {
  const S = G.S;
  let supply = 0, demand = 0, metal = 0, fuel = 0, sci = 0, metalCap = BASE_CAP.metal, fuelCap = BASE_CAP.fuel;
  for (const p of S.plots) {
    if (!p) continue;
    const s = bstats(p.b, p.l);
    if (s.power > 0) supply += s.power; else if (s.power < 0) demand -= s.power;
    metal += s.metal || 0; fuel += s.fuel || 0; sci += s.science || 0;
    metalCap += s.metalCap || 0; fuelCap += s.fuelCap || 0;
  }
  const eff = demand > 0 ? Math.min(1, supply / demand) : 1;
  let space = 0;
  for (const v of S.vessels) space += vesselScience(v);
  G.R = { supply, demand, eff, metal: metal * eff, fuel: fuel * eff, labSci: sci * eff, spaceSci: space,
          science: sci * eff + space, metalCap, fuelCap };
}
export function vesselScience(v) {
  if (v.mode === 'landed' || v.mode === 'flight') return 0;
  const mult = BODIES[v.body].sci || 0;
  if (v.kind === 'sat' && v.sat) return SAT_SCI * v.sat.sci * mult;
  if (v.kind === 'station' && v.station) {
    const m = v.station.modules;
    const labs = m.filter(x => x === 'lab').length, habs = m.filter(x => x === 'hab').length;
    return (STATION_SCI.core + STATION_SCI.lab * labs) * mult * (1 + 0.25 * habs);
  }
  return 0;
}
export function gain(res, amt) {
  const S = G.S, cap = res === 'metal' ? G.R.metalCap : res === 'fuel' ? G.R.fuelCap : Infinity;
  S.res[res] = Math.max(S.res[res], Math.min(cap, S.res[res] + amt));
}
export function econTick(dt) {
  gain('metal', G.R.metal * dt); gain('fuel', G.R.fuel * dt); gain('science', G.R.science * dt);
}
export function canAfford(c) { const r = G.S.res; return (c.metal || 0) <= r.metal + 1e-9 && (c.fuel || 0) <= r.fuel + 1e-9 && (c.science || 0) <= r.science + 1e-9; }
export function pay(c) { const r = G.S.res; r.metal -= c.metal || 0; r.fuel -= c.fuel || 0; r.science -= c.science || 0; }

// ---------------------------------------------------------------- buildings
export const count = type => G.S.plots.reduce((n, p) => n + (p && p.b === type ? 1 : 0), 0);
export function buildCost(type) { const b = BUILDINGS[type]; return { metal: Math.round(b.cost * Math.pow(b.grow, count(type))) }; }
export function upgradeCost(type, L) {
  if (type === 'pad') return { metal: PAD.cost[L] };
  if (type === 'hangar') return { metal: HANGAR.cost[L] };
  return { metal: Math.round(BUILDINGS[type].cost * Math.pow(1.6, L)) };
}
export const maxLevel = type => type === 'pad' ? PAD.mass.length - 1 : type === 'hangar' ? HANGAR.parts.length - 1 : 99;

// ---------------------------------------------------------------- research
export const hasTech = id => !id || !!G.S.tech[id];
export const partUnlocked = id => hasTech(PARTS[id].tech) && (PARTS[id].w < 2 || G.S.hangar >= 2);
export function techState(t) {
  if (G.S.tech[t.id]) return 'done';
  return t.req.every(r => G.S.tech[r]) ? 'open' : 'locked';
}

// ---------------------------------------------------------------- vessels
export const vessels = () => G.S.vessels;
export const active = () => G.S.vessels.find(v => v.id === G.S.active) || null;
export const byId = id => G.S.vessels.find(v => v.id === id) || null;
export function removeVessel(v) {
  const S = G.S;
  S.vessels = S.vessels.filter(x => x !== v);
  for (const d of S.vessels) if (d.dockedTo === v.id) { d.dockedTo = null; d.mode = 'rails'; d.pred = null; }
  if (S.active === v.id) S.active = null;
  if (S.target && S.target.type === 'vessel' && S.target.id === v.id) S.target = null;
  recalc();
}
export const satCount = body => G.S.vessels.filter(v => v.kind === 'sat' && v.body === body && v.mode === 'rails').length;
export const stations = body => G.S.vessels.filter(v => v.kind === 'station' && (!body || v.body === body));
export function padVessel() { return G.S.vessels.find(v => v.onPad && v.mode === 'landed') || null; }

// ---------------------------------------------------------------- goals
const PLANETS = ['ignis', 'aurelia', 'rubra', 'jovus'];
export const GOALS = [
  { text: 'Launch a rocket (Hangar tab → Launch)', check: S => S.stats.launches >= 1, reward: { science: 5 } },
  { text: 'Reach 10 km altitude', check: S => S.stats.maxAlt >= 10e3, reward: { science: 10, metal: 50 } },
  { text: 'Reach space: 70 km', check: S => S.stats.maxAlt >= 70e3, reward: { science: 20 } },
  { text: 'Research a technology (Tech tab)', check: S => Object.keys(S.tech).length >= 1, reward: { metal: 100 } },
  { text: 'Build a Research Lab at the base', check: () => count('lab') >= 1, reward: { metal: 60 } },
  { text: 'Get into orbit around Terra', check: S => S.stats.orbit.terra, reward: { science: 40 } },
  { text: 'Deploy a satellite in Terra orbit', check: () => satCount('terra') >= 1, reward: { science: 30 } },
  { text: 'Upgrade the Launch Pad to level 2', check: S => S.pad >= 2, reward: { science: 30 } },
  { text: 'Have 3 satellites orbiting Terra', check: () => satCount('terra') >= 3, reward: { science: 60 } },
  { text: 'Research Orbital Construction', check: S => S.tech.orbital, reward: { metal: 200 } },
  { text: 'Found a space station in Terra orbit', check: () => stations('terra').length >= 1, reward: { science: 80 } },
  { text: 'Dock a module to your station', check: S => S.stats.docks >= 1, reward: { science: 100 } },
  { text: "Fly into Selene's sphere of influence", check: S => S.stats.soi.selene, reward: { science: 100 } },
  { text: 'Get into orbit around Selene', check: S => S.stats.orbit.selene, reward: { science: 150 } },
  { text: 'Deploy a satellite around Selene', check: () => satCount('selene') >= 1, reward: { science: 150 } },
  { text: 'Grow a station to 4 modules', check: () => stations().some(s => s.station.modules.length >= 4), reward: { science: 200 } },
  { text: 'Refuel a ship at your station', check: S => S.stats.refuels >= 1, reward: { science: 250 } },
  { text: "Escape Terra's sphere of influence", check: S => S.stats.soi.sol, reward: { science: 300 } },
  { text: "Reach another planet's sphere of influence", check: S => PLANETS.some(b => S.stats.soi[b]), reward: { science: 500 } },
  { text: 'Get into orbit around another planet', check: S => PLANETS.some(b => S.stats.orbit[b]), reward: { science: 800 } },
  { text: 'Deploy a satellite at another planet', check: () => PLANETS.some(b => satCount(b) >= 1), reward: { science: 1000 } },
  { text: 'Have satellites at 4 different worlds', check: () => new Set(G.S.vessels.filter(v => v.kind === 'sat').map(v => v.body)).size >= 4, reward: { science: 1500 } },
];
export function goalProgress() { const g = GOALS[G.S.goal]; return g ? g : null; }
export function checkGoals(onDone) {
  const S = G.S; let guard = 0;
  while (GOALS[S.goal] && GOALS[S.goal].check(S) && guard++ < 5) {
    const g = GOALS[S.goal];
    for (const k in g.reward) gain(k, g.reward[k]);
    S.goal++;
    onDone(g);
  }
}

// ---------------------------------------------------------------- naming
const GREEK = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta'];
export const names = {
  rocket: () => `Rocket ${++G.S.count.rocket}`,
  sat: body => `${BODIES[body].name} Sat ${++G.S.count.sat}`,
  station: () => `Station ${GREEK[G.S.count.station++ % GREEK.length]}`,
};
