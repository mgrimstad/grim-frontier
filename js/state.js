// Grim Frontier — game state, idle economy, research, missions (goals), catalog pricing, save/load.
import { BODIES, BUILDINGS, bstats, BASE_CAP, PLOTS, PAD, HANGAR, TECH, PARTS, SAT_SCI, STATION_SCI, HOME,
         ROCKETS, ROCKET_ORDER, PAYLOADS, DESTS, OUTPOST, LUNAR, WORLDS, COLONY, FREIGHT, DESTS as DESTS_, COMM_BONUS, COMM_MAX, SAT_FALLOFF, LAB_FALLOFF, UPGRADE_GROW, OBS, PROJECTS, SOUNDING_SCI, PLOT_PLAN } from './data.js';
import * as V from './vessel.js';

export const SAVE_KEY = 'grimFrontier.save.v3';
export const OFFLINE_CAP = 12 * 3600;
export const WARPS = [1, 2, 4, 10, 50, 100, 1000, 10000, 100000];
export const PHYS_WARP_MAX = 3;          // index into WARPS (10x) while flying under physics
export const G = { S: null, R: {} };

export function freshState() {
  const plots = Array.from({ length: PLOTS }, () => null);
  plots[0] = { b: 'mine', l: 1 }; plots[1] = { b: 'solar', l: 1 }; plots[2] = { b: 'fuel', l: 1 };
  return {
    v: 3, t: Date.now(), ut: 0, warp: 0,
    res: { metal: 120, fuel: 20, science: 0, he3: 0 },
    plots, pad: 1, hangar: 1, obs: 1, tech: {}, survey: { runs: [], done: {} }, dev: false, wrecks: [], autoWarp: true,
    pick: { payload: 'sat1', dest: 'leo' },
    vessels: [], active: null, nextId: 1, count: { rocket: 0, sat: 0, station: 0 },
    goal: 0, stats: { launches: 0, sounding: 0, missions: 0, docks: 0, outposts: 0, failed: 0, maxAlt: 0, soi: {}, orbit: {}, landings: 0 },
    settings: { sound: true, haptics: true, music: true }, seen: {},
    freighters: [], fcount: 0, goalVer: 2,
  };
}
export function resetAll() {
  G.noSave = true;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* blocked */ }
  location.reload();
}
export function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && d.v === 3) {
        const f = freshState();
        const S = Object.assign(f, d, { stats: Object.assign(f.stats, d.stats), settings: Object.assign(f.settings, d.settings), res: Object.assign(f.res, d.res),
                                        survey: Object.assign(f.survey, d.survey) });
        V.setNextId(S.nextId || 1);
        if (!d.freighters) S.freighters = [];
        // goal list v2 added logistics goals in the middle: keep the player on the same goal they were on
        if ((d.goalVer || 1) < 2) { const old = GOALS.filter(g => !g.v2); const g = old[S.goal]; S.goal = g ? GOALS.indexOf(g) : GOALS.length; S.goalVer = 2; }
        // older saves: several separate outposts become one Selene base (hub + mines)
        const outs = S.vessels.filter(v => v.kind === 'outpost' && !v.base);
        if (outs.length) {
          const keep = outs[0];
          keep.base = { modules: ['hub', ...outs.slice(1).map(() => 'mine')] }; keep.name = `${BODIES[keep.body].name} Base`;
          S.vessels = S.vessels.filter(v => !outs.includes(v) || v === keep);
          if (outs.some(v => v.id === S.active)) S.active = keep.id;
        }
        return S;
      }
    }
  } catch (e) { console.warn('load failed', e); }
  return freshState();
}
const SKIP = new Set(['pred', 'nodePredCache', 'nodeKey', 'predUT', 'search']);
export function save() {
  if (G.noSave) return;                  // a reset is under way: never write the old game back
  const S = G.S; S.t = Date.now(); S.nextId = V.getNextId();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S, (k, v) => SKIP.has(k) ? undefined : v)); } catch (e) { /* storage blocked */ }
}

// ---------------------------------------------------------------- research effects
export function techFx() {
  const fx = { metal: 0, fuel: 0, lab: 0, space: 0, store: 0, recover: 0, lunar: 0 };
  for (const t of TECH) if (t.fx && G.S.tech[t.id]) for (const k in t.fx) fx[k] += t.fx[k];
  for (const p of PROJECTS) if (G.S.survey.done[p.id]) for (const k of ['metal', 'fuel', 'lab']) if (p.fx[k]) fx[k] += p.fx[k];
  return fx;
}

// ---------------------------------------------------------------- economy
export function recalc() {
  const S = G.S, fx = techFx();
  let supply = 0, demand = 0, metal = 0, fuel = 0, sci = 0, metalCap = 0, fuelCap = 0, haul = 0;
  for (const p of S.plots) {
    if (!p) continue;
    const s = bstats(p.b, p.l);
    haul += s.haul || 0;
    if (s.power > 0) supply += s.power; else if (s.power < 0) demand -= s.power;
    metal += s.metal || 0; fuel += s.fuel || 0; sci += s.science || 0;
    metalCap += s.metalCap || 0; fuelCap += s.fuelCap || 0;
  }
  const eff = demand > 0 ? Math.min(1, supply / demand) : 1;
  let sats = 0, station = 0, comms = 0, outposts = 0, lunarM = 0, lunarF = 0, lunarS = 0, he3 = 0;
  const perBody = {};
  for (const v of S.vessels) {
    if (v.kind === 'sat' && v.sat) { (perBody[v.body] = perBody[v.body] || []).push(v); if (PARTS[v.sat.part].comm && v.body === HOME) comms++; }
    if (v.kind === 'station') station += vesselScience(v);
    if (v.kind === 'outpost') { const o = baseOutput(v, fx); outposts += v.base ? v.base.modules.length : 1; lunarM += o.metal; lunarF += o.fuel; lunarS += o.sci; he3 += o.he3; }
  }
  // satellites at the same world overlap: best first, each next one earns SAT_FALLOFF of the previous
  for (const b in perBody) {
    const list = perBody[b].map(v => ({ v, s: SAT_SCI * v.sat.sci * worldSci(b) })).sort((a, c) => c.s - a.s);
    list.forEach((x, i) => { const k = Math.pow(SAT_FALLOFF, i); x.v.share = k; sats += x.s * k; });
  }
  const bonus = 1 + COMM_BONUS * Math.min(COMM_MAX, comms);
  const sm = 1 + fx.space, store = 1 + fx.store;
  const src = {
    metal: { base: metal * eff * bonus * (1 + fx.metal), outposts: lunarM * (1 + fx.metal) },
    fuel: { base: fuel * eff * bonus * (1 + fx.fuel), outposts: lunarF * (1 + fx.fuel) },
    science: { labs: sci * eff * bonus * (1 + fx.lab), satellites: sats * sm, station: station * sm, outposts: lunarS * sm },
  };
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const scrap = S.wrecks.reduce((n, w) => n + w.scrap, 0);
  G.R = { supply, demand, eff, bonus, comms, outposts, fx, src, haul: scrap > 0 ? haul * eff : 0, haulCap: haul * eff, scrap,
          metal: sum(src.metal), fuel: sum(src.fuel), science: sum(src.science), he3,
          metalCap: (BASE_CAP.metal + metalCap) * store, fuelCap: (BASE_CAP.fuel + fuelCap) * store };
}
export function vesselScience(v) {
  if (v.mode === 'flight') return 0;
  const mult = BODIES[v.body].sci || 0;
  if (v.kind === 'sat' && v.sat) return SAT_SCI * v.sat.sci * worldSci(v.body) * (v.share ?? 1);
  if (v.kind === 'station' && v.station) {
    const m = v.station.modules;
    const labs = m.filter(x => x === 'lab').length, habs = m.filter(x => x === 'hab').length;
    const labSum = (1 - Math.pow(LAB_FALLOFF, labs)) / (1 - LAB_FALLOFF);
    return (STATION_SCI.core + STATION_SCI.lab * labSum) * mult * (1 + 0.15 * habs);
  }
  return 0;
}
// what a world base makes per second (before research multipliers on metal/fuel)
// what a world base makes per second (before research multipliers on metal/fuel)
export function baseOutput(v, fx = (G.R && G.R.fx) || {}) {
  const W = WORLDS[v.body]; if (!W) return { metal: 0, fuel: 0, sci: 0, he3: 0 };
  const mods = v.base ? v.base.modules : ['hub'];
  const out = { metal: 0, fuel: 0, sci: 0, he3: 0 }, seen = {};
  let boost = 0;
  for (const m of mods) {
    const d = W.mods[m]; if (!d) continue;
    const n = seen[m] = (seen[m] || 0) + 1, k = Math.pow(LUNAR.falloff, n - 1);      // each extra of a kind adds a bit less
    out.metal += (d.metal || 0) * k; out.fuel += (d.fuel || 0) * k; out.he3 += (d.he3 || 0) * k;
    out.sci += (d.sci || 0) * k * worldSci(v.body);
    boost += d.boost || 0;
  }
  const lunarFx = v.body === 'selene' ? (fx.lunar || 0) : 0;
  const mul = (1 + boost) * (1 + lunarFx) * (1 + colonyPop(v) * COLONY.perPop) * (colonyTier(v) >= 2 ? 1 + COLONY.selfBonus : 1);
  for (const k in out) out[k] *= mul;
  return out;
}
// ---- colonisation
export const colonyCap = v => { const W = WORLDS[v.body]; return W ? (v.base ? v.base.modules : ['hub']).reduce((n, m) => n + ((W.mods[m] || {}).pop || 0), 0) : 0; };
export const colonyPop = v => (v.base && v.base.pop) || 0;
export function colonyTier(v) { const p = colonyPop(v); let t = 0; COLONY.tiers.forEach(([n], i) => { if (p >= n) t = i; }); return t; }
export const tierName = i => COLONY.tiers[i][1];
// a colony that has grown big enough builds for itself: modules made on site, no launch needed
const SELENE_IDS = { mine: 'lmine', hab: 'lhab', ice: 'lice', lab: 'llab', he3: 'lhe3' };
export const modulePayload = (world, mod) => world === 'selene' ? SELENE_IDS[mod] : `${world}_${mod}`;
export const localLeft = v => Math.max(0, (colonyTier(v) - 1) * COLONY.localPerTier - ((v.base && v.base.local) || 0));
export function localOptions(v) {
  const W = WORLDS[v.body]; if (!W || colonyTier(v) < 2) return [];
  return Object.keys(W.mods).filter(m => m !== 'hub').map(m => {
    const id = modulePayload(v.body, m); if (!id || !PAYLOADS[id]) return null;
    const rk = rocketFor(id, W.dest), c = rk ? launchCost(rk, id) : { metal: PARTS[id].cost * 20 };
    return { mod: m, id, cost: { metal: Math.round(c.metal || 0), fuel: Math.round(c.fuel || 0), he3: m === 'he3' || m === 'skimmer' ? 10 : 0 }, ok: payloadUnlocked(id) };
  }).filter(Boolean);
}
export function buildLocal(v, opt) {
  if (!localLeft(v) || !canAfford(opt.cost)) return false;
  pay(opt.cost); v.base.modules.push(opt.mod); v.base.local = (v.base.local || 0) + 1; recalc(); save(); return true;
}
// colonists arrive slowly and grow toward the housing the base has (per real hour)
function growColonies(dt) {
  for (const v of G.S.vessels) {
    if (v.kind !== 'outpost' || !v.base) continue;
    const cap = colonyCap(v), p = v.base.pop || 0;
    if (p >= cap) { v.base.pop = Math.min(p, cap); continue; }
    v.base.pop = Math.min(cap, p + (0.35 + 0.05 * p) * (1 - p / cap) * dt / 3600);
  }
}
export const worldBase = body => G.S.vessels.find(v => v.kind === 'outpost' && v.body === body) || null;
export const bases = () => G.S.vessels.filter(v => v.kind === 'outpost');
// a world's science multiplier, raised by observatory surveys
export function worldSci(b) {
  const p = PROJECTS.find(x => x.fx.world === b);
  return (BODIES[b].sci || 0) * (p && G.S.survey.done[p.id] ? 1.5 : 1);
}
export const soundingSci = () => SOUNDING_SCI * (G.S.survey.done.upper ? 2 : 1);
export function gain(res, amt) {
  const S = G.S, cap = res === 'metal' ? G.R.metalCap : res === 'fuel' ? G.R.fuelCap : Infinity;
  S.res[res] = Math.max(S.res[res], Math.min(cap, S.res[res] + amt));
}
export function econTick(dt) {
  gain('metal', G.R.metal * dt); gain('fuel', G.R.fuel * dt); gain('science', G.R.science * dt); gain('he3', (G.R.he3 || 0) * dt);
  stockTick(dt);
  growColonies(dt);
  // salvage crews work through the wreck sites, oldest first
  const W = G.S.wrecks;
  if (W.length && G.R.haulCap > 0) {
    let take = G.R.haulCap * dt;
    while (take > 0 && W.length) {
      const w = W[0], t = Math.min(take, w.scrap);
      w.scrap -= t; take -= t; gain('metal', t);
      if (w.scrap <= 0.01) { W.shift(); recalc(); (G.events = G.events || []).push({ e: 'wreck', max: w.max }); }
    }
    G.R.scrap = W.reduce((n, w) => n + w.scrap, 0);
  }
}
export const RES = ['metal', 'fuel', 'science', 'he3'];
export function canAfford(c) { if (G.S.dev) return true; const r = G.S.res; return RES.every(k => (c[k] || 0) <= (r[k] || 0) + 1e-9); }
export function pay(c) { if (G.S.dev) return; const r = G.S.res; for (const k of RES) r[k] = (r[k] || 0) - (c[k] || 0); }
export const techCost = t => t.he3 ? { science: t.cost, he3: t.he3 } : { science: t.cost };

// ---------------------------------------------------------------- buildings
export const count = type => G.S.plots.reduce((n, p) => n + (p && p.b === type ? 1 : 0), 0);
export const maxBuildingLevel = type => G.S.plots.reduce((m, p) => p && p.b === type ? Math.max(m, p.l) : m, 0);
export const plotType = i => PLOT_PLAN[i] || 'lab';
export function buildCost(type) { const b = BUILDINGS[type]; return { metal: Math.round(b.cost * Math.pow(b.grow, count(type))) }; }
export function upgradeCost(type, L) {
  if (type === 'pad') return PAD.he3[L] ? { metal: PAD.cost[L], he3: PAD.he3[L] } : { metal: PAD.cost[L] };
  if (type === 'hangar') return { metal: HANGAR.cost[L] };
  const c = { metal: Math.round(BUILDINGS[type].cost * Math.pow(UPGRADE_GROW[type], L)) };
  // Terra alone runs out of road: past level 20, buildings need helium-3 from off-world
  if (L >= 20) c.he3 = Math.ceil(2 * Math.pow(1.3, L - 20));
  return c;
}
export const maxLevel = type => type === 'pad' ? PAD.max : type === 'hangar' ? HANGAR.max : 99;

// ---------------------------------------------------------------- research
export const hasTech = id => !id || !!G.S.tech[id];
export function techState(t) {
  if (G.S.tech[t.id]) return 'done';
  return t.req.every(r => G.S.tech[r]) && (!t.needBase || worldBase('selene')) && (!t.he3 || G.S.res.he3 > 0 || (G.R && G.R.he3 > 0) || G.S.dev) ? 'open' : 'locked';
}
// research reveals itself step by step: only what you could research now (or have done) is shown
export const techVisible = t => techState(t) !== 'locked';

// ---------------------------------------------------------------- vessels
export const active = () => G.S.vessels.find(v => v.id === G.S.active) || null;
export const byId = id => G.S.vessels.find(v => v.id === id) || null;
export function removeVessel(v) {
  const S = G.S;
  S.vessels = S.vessels.filter(x => x !== v);
  if (S.active === v.id) S.active = null;
  recalc();
}
export const satsAt = (body, part) => G.S.vessels.filter(v => v.kind === 'sat' && v.body === body && (!part || v.sat.part === part)).length;
export const sciSatsAt = body => G.S.vessels.filter(v => v.kind === 'sat' && v.body === body && PARTS[v.sat.part].sci > 0).length;
export const stations = body => G.S.vessels.filter(v => v.kind === 'station' && (!body || v.body === body));
export const worldsWithSats = () => new Set(G.S.vessels.filter(v => v.kind === 'sat').map(v => v.body)).size;
export const RETURNING = new Set(['return', 'return_burn', 'return_coast', 'reentry']);
export const returning = v => !!(v.mission && RETURNING.has(v.mission.step));
// the rocket currently on the pad or climbing to orbit (only one at a time; once it is in orbit the pad is free)
export function flying() {
  return G.S.vessels.find(v => v.mission && (v.mission.step === 'launch' || v.mission.step === 'ascent')) || null;
}
export const enRoute = () => G.S.vessels.filter(v => v.mission && v.mission.step !== 'done' && v.mission.step !== 'failed' && !RETURNING.has(v.mission.step));

// ---------------------------------------------------------------- catalog & pricing
export function owned(payload) {
  const S = G.S;
  if (payload === 'mlab' || payload === 'mhab') return stations().reduce((n, s) => n + s.station.modules.filter(m => m === PARTS[payload].mod).length, 0);
  if (payload === 'stcore') return stations().length;
  if (payload === 'mdepot') return stations().reduce((n, s) => n + s.station.modules.filter(m => m === 'depot').length, 0);
  if (payload === 'freighter') return S.freighters.length;
  if (payload === 'outpost') return S.vessels.filter(v => v.kind === 'outpost').length;
  if (PAYLOADS[payload].base) { const b = worldBase(PARTS[payload].world || 'selene'); return b && b.base ? b.base.modules.filter(m => m === PARTS[payload].mod).length : 0; }
  if (PARTS[payload].world && PARTS[payload].mod === 'hub') return worldBase(PARTS[payload].world) ? 1 : 0;
  return S.vessels.filter(v => v.kind === 'sat' && v.sat.part === payload).length;
}
export const payloadPrice = id => Math.round(PARTS[id].cost * Math.pow(PAYLOADS[id].grow || 1, owned(id)));
export const payloadUnlocked = id => hasTech(PAYLOADS[id].tech) && (!PAYLOADS[id].base || !!worldBase(PAYLOADS[id].world || 'selene'));
export const destUnlocked = id => hasTech(DESTS[id].tech);
export const rocketUnlocked = id => hasTech(ROCKETS[id].tech) && G.S.pad >= ROCKETS[id].pad;
export function rocketStack(rocket, payload) {
  return ROCKETS[rocket].stack.flatMap(p => p === 'PAYLOAD' ? (payload ? [payload] : []) : [p]);
}
// cheapest rocket that can take this payload to this destination (whether unlocked or not)
export function rocketFor(payload, dest) {
  if (dest === 'sub') return 'sounding';
  const m = payload ? PARTS[payload].mass : 0;
  return ROCKET_ORDER.find(r => ROCKETS[r].dests[dest] != null && ROCKETS[r].dests[dest] >= m) || null;
}
export function rocketDiscount() { return 1 - HANGAR.disc * (G.S.hangar - 1); }
export const rocketMetal = rocket => Math.round(rocketStack(rocket, null).reduce((s, id) => s + PARTS[id].cost, 0) * rocketDiscount());
export function launchCost(rocket, payload) {
  const ids = rocketStack(rocket, null), d = rocketDiscount();
  return {
    metal: Math.round(ids.reduce((s, id) => s + PARTS[id].cost, 0) * d + (payload ? payloadPrice(payload) : 0)),
    fuel: ids.reduce((s, id) => s + (PARTS[id].fuel || 0), 0),
  };
}
export const SAT_RATE_H = (part, body) => SAT_SCI * PARTS[part].sci * worldSci(body) * 3600 * (1 + (G.R.fx ? G.R.fx.space : 0));

// ---------------------------------------------------------------- logistics
// cargo yards: what a base stockpiles for export (per second), and how much the yard holds
export const yardOpen = () => !!G.S.tech.logistics;
export function exportRate(v) {
  const o = baseOutput(v), fx = (G.R && G.R.fx) || {}, E = FREIGHT.export;
  return { metal: o.metal * (1 + (fx.metal || 0)) * E.metal, fuel: o.fuel * (1 + (fx.fuel || 0)) * E.fuel, he3: o.he3 * E.he3 };
}
export function yardCap(v) {
  const r = exportRate(v), h = FREIGHT.stockHours * 3600;
  return { metal: Math.max(2000, r.metal * h), fuel: Math.max(30, r.fuel * h), he3: Math.max(5, r.he3 * h) };
}
export const yard = v => (v.base.stock = v.base.stock || { metal: 0, fuel: 0, he3: 0 });
function stockTick(dt) {
  if (!yardOpen()) return;
  for (const v of G.S.vessels) {
    if (v.kind !== 'outpost' || !v.base) continue;
    const r = exportRate(v), c = yardCap(v), y = yard(v);
    for (const k of ['metal', 'fuel', 'he3']) y[k] = Math.min(c[k], (y[k] || 0) + r[k] * dt);
  }
}
// the station's fuel depot
export const homeStation = () => stations(HOME)[0] || null;
export function depotCap() { const st = homeStation(); return st ? st.station.modules.filter(m => m === 'depot').length * PARTS.mdepot.fuelCap : 0; }
export function depotFuel() { const st = homeStation(); return st ? Math.min(depotCap(), st.station.fuel || 0) : 0; }
export function depotAdd(t) {
  const st = homeStation(), cap = depotCap(); if (!st || cap <= 0) return t;
  const put = Math.max(0, Math.min(t, cap - (st.station.fuel || 0)));
  st.station.fuel = (st.station.fuel || 0) + put; return t - put;            // returns what didn't fit
}
export function depotTake(t) { const st = homeStation(); if (!st) return 0; const got = Math.min(t, depotFuel()); st.station.fuel = depotFuel() - got; return got; }
// a launch headed beyond Terra orbit tops up at the depot: up to half its fuel comes from there
export const beyondHome = dest => !!(DESTS_[dest] && DESTS_[dest].body && DESTS_[dest].body !== HOME);
export function launchBill(rocket, payload, dest) {
  const c = launchCost(rocket, payload);
  const dep = beyondHome(dest) ? Math.min(depotFuel(), c.fuel * FREIGHT.depotShare) : 0;
  return { metal: c.metal, fuel: c.fuel - dep, depot: dep };
}
// freighters: { id, name, world, t0, t1 (ms wall clock, null when parked), auto, cargo, runs, total }
export const freighters = world => G.S.freighters.filter(f => !world || f.world === world);
export const freightHold = () => { const k = G.S.tech.bulk ? FREIGHT.bulk : 1; return { metal: FREIGHT.hold.metal * k, he3: FREIGHT.hold.he3 * k, fuel: FREIGHT.hold.fuel * k }; };
export const runTime = world => FREIGHT.time[world] * (G.S.tech.bulk ? FREIGHT.bulkTime : 1) * (G.S.dev ? 0.1 : 1);
// what a run burns, and where it comes from: the colony's yard first (it refuels there), then the depot, then Terra
export function runFuel(f) {
  const need = FREIGHT.fuel[f.world], b = worldBase(f.world), y = b ? yard(b) : { fuel: 0 };
  const local = Math.min(need, y.fuel || 0), dep = Math.min(need - local, depotFuel()), home = need - local - dep;
  return { need, local, depot: dep, home };
}
// why a freighter can't start a run right now (null if it can)
export function runBlock(f) {
  if (f.t1) return 'Under way';
  if (!homeStation()) return 'Needs a space station to deliver to';
  if (!depotCap()) return 'Needs a Fuel Depot at the station';
  const b = worldBase(f.world); if (!b) return 'Its colony is gone';
  const fu = runFuel(f);
  if (fu.home > 0 && G.S.res.fuel < fu.home - 1e-6 && !G.S.dev) return `Needs ${Math.ceil(fu.home)} t fuel`;
  return null;
}
export function startRun(f, at = Date.now()) {
  if (runBlock(f)) return false;
  const b = worldBase(f.world), y = yard(b), fu = runFuel(f), hold = freightHold();
  y.fuel -= fu.local; depotTake(fu.depot); if (!G.S.dev) G.S.res.fuel -= fu.home;
  // load the hold: metal and helium-3, plus spare fuel beyond what the colony keeps for refuelling
  const spare = Math.max(0, y.fuel - FREIGHT.fuel[f.world] * FREIGHT.reserve);
  f.cargo = { metal: Math.min(y.metal, hold.metal), he3: Math.min(y.he3, hold.he3), fuel: Math.min(spare, hold.fuel) };
  y.metal -= f.cargo.metal; y.he3 -= f.cargo.he3; y.fuel -= f.cargo.fuel;
  f.t0 = at; f.t1 = at + runTime(f.world) * 1000; f.unloaded = false;
  return true;
}
// where a run stands: liftoff, outbound, at the station, inbound, landing
export function runPhase(f, now = Date.now()) {
  if (!f.t1) return { ph: 'parked', e: 0, D: 0 };
  const e = (now - f.t0) / 1000, D = (f.t1 - f.t0) / 1000, A = Math.min(FREIGHT.anim, D * 0.1), dock = Math.min(40, D * 0.08);
  const ph = e < A ? 'liftoff' : e < D / 2 - dock ? 'outbound' : e < D / 2 + dock ? 'station' : e < D - A ? 'inbound' : 'landing';
  return { ph, e, D, A, dock };
}
// deliveries at the station, and the end of each run (wall clock, so it all catches up after time away)
export function tickFreight(now = Date.now(), on = () => {}) {
  for (const f of G.S.freighters) {
    let guard = 0;
    while (f.t1 && guard++ < 400) {
      const D = (f.t1 - f.t0) / 1000, arrive = f.t0 + (D / 2 - Math.min(40, D * 0.08)) * 1000;
      if (!f.unloaded && now >= arrive) {
        f.unloaded = true;
        const c = f.cargo || {}, got = { metal: 0, he3: 0, fuel: 0 };
        if (c.metal) { const before = G.S.res.metal; gain('metal', c.metal); got.metal = G.S.res.metal - before; f.left = Math.max(0, c.metal - got.metal); }
        if (c.he3) { gain('he3', c.he3); got.he3 = c.he3; }
        if (c.fuel) { const left = depotAdd(c.fuel); got.depot = c.fuel - left; if (left > 0) { const b0 = G.S.res.fuel; gain('fuel', left); got.fuel = G.S.res.fuel - b0; } }
        f.total = f.total || { metal: 0, he3: 0, fuel: 0 };
        f.total.metal += c.metal || 0; f.total.he3 += c.he3 || 0; f.total.fuel += c.fuel || 0;
        G.S.stats.cargoHe3 = (G.S.stats.cargoHe3 || 0) + (c.he3 || 0);
        on('unload', f, got, c);
      }
      if (now < f.t1) break;
      const end = f.t1;
      // whatever didn't fit in storage at home rode back down to the yard
      if (f.left > 0) { const b = worldBase(f.world); if (b) yard(b).metal = Math.min(yardCap(b).metal, yard(b).metal + f.left); f.left = 0; }
      f.t0 = null; f.t1 = null; f.cargo = null; f.runs = (f.runs || 0) + 1; G.S.stats.runs = (G.S.stats.runs || 0) + 1;
      on('home', f);
      // a standing route goes straight back out (if it can't, it waits at the colony and tries again)
      if (f.auto && G.S.tech.autoroute) { if (!startRun(f, end)) { f.waiting = runBlock(f); break; } f.waiting = null; }
      else break;
    }
    if (!f.t1 && f.auto && G.S.tech.autoroute && now - (f.tryAt || 0) > 5000) { f.tryAt = now; if (startRun(f, now)) f.waiting = null; else f.waiting = runBlock(f); }
  }
}
export function addFreighter(world) {
  const S = G.S, n = S.fcount = (S.fcount || 0) + 1;
  const f = { id: 'f' + n + '_' + Math.floor(Math.random() * 1e6), name: `Freighter ${FREIGHT.names[(n - 1) % FREIGHT.names.length]}`, world, t0: null, t1: null, auto: !!S.tech.autoroute, runs: 0 };
  S.freighters.push(f); return f;
}

// ---------------------------------------------------------------- observatory
export const surveySlots = () => G.S.obs >= OBS.twoAt ? 2 : 1;
export const surveyTime = p => p.time * Math.max(0.3, 1 - OBS.speed * (G.S.obs - 1));
// the next few projects not yet done or running, in order
export function surveyList(n = 4) {
  const S = G.S, out = [];
  for (const p of PROJECTS) {
    if (S.survey.done[p.id] || S.survey.runs.some(r => r.id === p.id)) continue;
    out.push(p); if (out.length >= n) break;
  }
  return out;
}
export function startSurvey(p) {
  const S = G.S;
  if (S.survey.runs.length >= surveySlots() || !canAfford(p.cost)) return false;
  pay(p.cost);
  const now = Date.now();
  S.survey.runs.push({ id: p.id, start: now, end: now + surveyTime(p) * 1000 });
  return true;
}
// finish any surveys whose time is up; returns the finished projects
export function tickSurveys(now = Date.now()) {
  const S = G.S, out = [];
  for (const r of S.survey.runs.slice()) {
    if (now < r.end) continue;
    const p = PROJECTS.find(x => x.id === r.id);
    S.survey.runs = S.survey.runs.filter(x => x !== r);
    if (!p) continue;
    S.survey.done[p.id] = true;
    if (p.fx.plots) S.plots.push(null);
    if (p.fx.science) gain('science', p.fx.science);
    out.push(p);
  }
  if (out.length) recalc();
  return out;
}

// ---------------------------------------------------------------- goals
const n = (cur, target) => [Math.min(cur, target), target];
export const GOALS = [
  { text: 'Fly a sounding rocket', hint: 'Launch tab', check: S => S.stats.sounding >= 1, reward: { metal: 40 } },
  { text: 'Put a Survey Satellite into Terra orbit', hint: 'Launch tab', check: () => satsAt('terra', 'sat1') >= 1, reward: { science: 10 } },
  { text: 'Build a Research Lab', hint: 'Base tab: tap an empty plot', check: () => count('lab') >= 1, reward: { metal: 60 } },
  { text: 'Finish an observatory survey', hint: 'Base tab: tap the Observatory', check: S => Object.keys(S.survey.done).length >= 1, reward: { metal: 60 } },
  { text: 'Research Automated Drills', hint: 'Research tab', check: S => S.tech.drills1, reward: { metal: 80 } },
  { text: 'Research Communications', check: S => S.tech.comms, reward: { metal: 80 } },
  { text: 'Launch a Comm Satellite', check: () => satsAt('terra', 'comm1') >= 1, reward: { science: 20 } },
  { text: 'Have 4 satellites around Terra', check: () => satsAt('terra') >= 4, p: () => n(satsAt('terra'), 4), reward: { science: 40 } },
  { text: 'Upgrade a Metal Mine to level 5', check: () => maxBuildingLevel('mine') >= 5, p: () => n(maxBuildingLevel('mine'), 5), reward: { fuel: 15 } },
  { text: 'Upgrade the Launch Pad to level 2', hint: 'Base tab: tap the pad', check: S => S.pad >= 2, reward: { science: 30 } },
  { text: 'Research Heavy Rocketry', check: S => S.tech.heavy, reward: { metal: 200 } },
  { text: 'Build a Storage Yard', hint: 'The Workhorse needs 40 t of fuel', check: () => count('store') >= 1, reward: { fuel: 20 } },
  { text: 'Put a satellite into orbit around Selene', check: () => satsAt('selene') >= 1, reward: { science: 80 } },
  { text: 'Research Orbital Construction', check: S => S.tech.orbital, reward: { metal: 300 } },
  { text: 'Found a space station', check: () => stations().length >= 1, reward: { science: 80 } },
  { text: 'Dock 2 modules to your station', check: S => S.stats.docks >= 2, p: () => n(G.S.stats.docks, 2), reward: { science: 150 } },
  { text: 'Research Lunar Mining', check: S => S.tech.lunar, reward: { metal: 400 } },
  { text: 'Found a base on Selene', hint: 'Launch: Selene surface · Lunar Base Hub', check: () => !!worldBase('selene'), reward: { science: 200 } },
  { text: 'Reach 500 science per hour', check: () => G.R.science * 3600 >= 500, p: () => n(Math.floor(G.R.science * 3600), 500), reward: { metal: 1500 } },
  { text: 'Research Interplanetary Flight', check: S => S.tech.interplanetary, reward: { science: 300 } },
  { text: 'Put a satellite around Aurelia or Rubra', check: () => satsAt('aurelia') + satsAt('rubra') >= 1, reward: { science: 800 } },
  { text: 'Have 10 Comm Satellites', check: () => satsAt('terra', 'comm1') >= 10, p: () => n(satsAt('terra', 'comm1'), 10), reward: { science: 600 } },
  { text: 'Grow the Selene base to 4 modules', check: () => { const b = worldBase('selene'); return !!b && b.base.modules.length >= 4; }, p: () => n(worldBase('selene') ? worldBase('selene').base.modules.length : 0, 4), reward: { science: 1000 } },
  { text: 'Research Orbital Refuelling', v2: true, check: S => S.tech.depots, reward: { metal: 3000 } },
  { text: 'Dock a Fuel Depot to your station', v2: true, hint: 'Launch: Station · Fuel Depot Module', check: () => depotCap() > 0, reward: { fuel: 60 } },
  { text: 'Upgrade the Launch Pad to level 3', check: S => S.pad >= 3, reward: { science: 1000 } },
  { text: 'Research Nuclear Propulsion', check: S => S.tech.nuclear, reward: { metal: 5000 } },
  { text: 'Put a satellite around Jovus', check: () => satsAt('jovus') >= 1, reward: { science: 5000 } },
  { text: 'Satellites at all six worlds', check: () => worldsWithSats() >= 6, p: () => n(worldsWithSats(), 6), reward: { metal: 20000 } },
  { text: 'Reach 10,000 science per hour', check: () => G.R.science * 3600 >= 10000, p: () => n(Math.floor(G.R.science * 3600), 10000), reward: { metal: 50000 } },
  { text: 'Mine helium-3 on Selene', hint: 'Research Helium-3 Mining, then launch an He-3 Extractor', check: S => S.res.he3 > 0.5, reward: { science: 5000 } },
  { text: 'Research Lunar Logistics', v2: true, check: S => S.tech.logistics, reward: { metal: 20000 } },
  { text: 'Base a Cargo Freighter at Selene', v2: true, hint: 'Launch: Selene surface · Cargo Freighter', check: S => S.freighters.some(f => f.world === 'selene'), reward: { science: 15000 } },
  { text: 'Fly 3 cargo runs', v2: true, hint: 'Flight: tap the Selene base, then Start a run', check: S => (S.stats.runs || 0) >= 3, p: () => n(G.S.stats.runs || 0, 3), reward: { science: 25000 } },
  { text: 'Set up a standing route', v2: true, hint: 'Research Cargo Automation', check: S => S.tech.autoroute && S.freighters.some(f => f.auto), reward: { metal: 200000 } },
  { text: 'Grow a base into a Settlement', hint: 'Bases attract colonists over time; habitats give them room', check: () => bases().some(b => colonyTier(b) >= 1), reward: { science: 10000 } },
  { text: 'Found the Rubra Colony', hint: 'Colonial Program · Colossus · a satellite at Rubra first', check: () => !!worldBase('rubra'), reward: { science: 60000 } },
  { text: 'Grow a base into a Colony', check: () => bases().some(b => colonyTier(b) >= 2), reward: { science: 100000 } },
  { text: 'Found the Ignis Foundry', check: () => !!worldBase('ignis'), reward: { science: 200000 } },
  { text: 'Found the Jovus Refinery', check: () => !!worldBase('jovus'), reward: { science: 400000 } },
  { text: 'Haul 500 He-3 home by freighter', v2: true, check: S => (S.stats.cargoHe3 || 0) >= 500, p: () => n(Math.floor(G.S.stats.cargoHe3 || 0), 500), reward: { science: 500000 } },
  { text: 'Grow a base into a City', check: () => bases().some(b => colonyTier(b) >= 3), reward: { science: 600000 } },
  { text: 'Research Asteroid Prospecting', check: S => S.tech.drills3, reward: { science: 20000 } },
];
export const goalProgress = () => GOALS[G.S.goal] || null;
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
  sat: body => `${BODIES[body].name} Sat ${++G.S.count.sat}`,
  station: () => `Station ${GREEK[G.S.count.station++ % GREEK.length]}`,
};
