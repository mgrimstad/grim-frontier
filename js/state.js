// Grim Frontier — game state, idle economy, research, missions (goals), catalog pricing, save/load.
import { SYS, BODIES, BUILDINGS, bstats, BASE_CAP, PLOTS, PAD, HANGAR, TECH, PARTS, SAT_SCI, STATION_SCI, HOME,
         ROCKETS, ROCKET_ORDER, PAYLOADS, DESTS, OUTPOST, LUNAR, WORLDS, COLONY, FREIGHT, EXO, EXO_ORDER, ARK, SHIPYARD, COMPLEX, DESTS as DESTS_, COMM_BONUS, COMM_MAX, SAT_FALLOFF, LAB_FALLOFF, STATION_SCI as STSCI, STATION_CREW, STATION_POWER, STATION_RING, UPGRADE_GROW, OBS, PROJECTS, SOUNDING_SCI, PLOT_PLAN, OLD_PLOT_PLAN, crewsOf } from './data.js';
import * as V from './vessel.js';
import * as O from './orbit.js';

// ?sandbox in the address keeps a separate save, for testing without touching the real game
import * as Keys from './keys.js';
export const SAVE_KEY = SYS === 'vesper' ? Keys.VES_KEY : Keys.SOL_KEY;      // (each star system keeps its own game)
export const OFFLINE_CAP = 12 * 3600;
export const WARPS = [1, 2, 4, 10, 50, 100, 1000, 10000, 100000];
export const PHYS_WARP_MAX = 3;          // index into WARPS (10x) while flying under physics
export const G = { S: null, R: {} };

export function freshState() {
  const plots = Array.from({ length: PLOTS }, () => null);
  plots[0] = { b: 'mine', l: 1, cl: [1, 0] }; plots[1] = { b: 'solar', l: 1 }; plots[2] = { b: 'fuel', l: 1 };
  return {
    v: 3, t: Date.now(), ut: 0, warp: 0, oneEach: true,
    res: { metal: 120, fuel: 20, science: 0, he3: 0 },
    plots, pad: 1, hangar: 1, obs: 1, tech: {}, survey: { runs: [], done: {} }, dev: false, wrecks: [], autoWarp: true,
    pick: { payload: 'sat1', dest: 'leo' },
    vessels: [], active: null, nextId: 1, count: { rocket: 0, sat: 0, station: 0 },
    goal: 0, goalsDone: {}, stats: { launches: 0, sounding: 0, missions: 0, docks: 0, outposts: 0, failed: 0, maxAlt: 0, soi: {}, orbit: {}, landings: 0 },
    settings: { sound: true, haptics: true, music: true }, seen: {},
    freighters: [], fcount: 0, holdLaunches: false, goalVer: 2,
    exo: { iridium: 0, biomass: 0, mhyd: 0, aerogel: 0 }, ark: { sec: 0, got: {}, work: 0, dep: {}, ov: 2, haul: [], autoHaul: false }, hold: { metal: 0, he3: 0, sleepers: 0 }, complex: { level: 0, routes: [] },
  };
}
export function resetAll() {
  G.noSave = true;
  Keys.clearAll();                       // every key: Sol, Vesper, the daily copies
  location.reload();
}
// a save that can't be read is never silently thrown away: it is kept under a backup key (the newest one wins) and
// the game says so, instead of the next autosave writing a fresh game over it
export let loadProblem = null;
function keepUnreadable(raw, why) {
  try { localStorage.setItem(SAVE_KEY + '.unreadable', raw); } catch (e) { /* storage blocked or full */ }
  loadProblem = why; console.info('save kept as backup:', why);
}
export function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      let d = null;
      try { d = JSON.parse(raw); } catch (e) { keepUnreadable(raw, 'damaged'); return freshState(); }
      if (!d || typeof d !== 'object' || d.v !== 3) { if (!(d && typeof d === 'object' && Object.keys(d).length === 0)) keepUnreadable(raw, d && d.v > 3 ? 'newer' : 'damaged'); return freshState(); }
      {
        const f = freshState();
        // fields of the wrong shape fall back to a fresh value rather than crashing the game later
        for (const k of ['vessels', 'plots', 'freighters', 'wrecks']) if (k in d && !Array.isArray(d[k])) delete d[k];
        for (const k of ['res', 'tech', 'stats', 'settings', 'survey', 'count', 'seen']) if (k in d && (d[k] === null || typeof d[k] !== 'object' || Array.isArray(d[k]))) delete d[k];
        if (d.vessels) d.vessels = d.vessels.filter(v => v && typeof v === 'object' && BODIES[v.body] && ['ship', 'sat', 'station', 'outpost', 'ark'].includes(v.kind));
        if (d.vessels) for (const v of d.vessels) for (const k of PAGE_CLOCK) delete v[k];          // (older saves kept them)
        if (d.plots) d.plots = d.plots.map(p => p && typeof p === 'object' && (BUILDINGS[p.b] || p.b === 'lab') && Number.isFinite(p.l) && p.l >= 1 ? p : null);
        const S = Object.assign(f, d, { stats: Object.assign(f.stats, d.stats), settings: Object.assign(f.settings, d.settings), res: Object.assign(f.res, d.res),
                                        survey: Object.assign(f.survey, d.survey) });
        V.setNextId(S.nextId || 1);
        if (!d.freighters) S.freighters = [];
        // a resource that ever went NaN would stay NaN forever: put it back to zero
        for (const k in S.res) if (!Number.isFinite(S.res[k])) S.res[k] = 0;
        // research labs became tracking stations (science comes from satellites now): same plot, same level
        for (const p of S.plots) if (p && p.b === 'lab') p.b = 'track';
        if (S.plots[10] && S.plots[10].b === 'solar') S.plots[10].b = 'wind';      // the second power plot became a wind farm
        if (!d.oneEach) mergePlots(S);          // (a fresh state says oneEach, so ask the save itself)
        S.exo = Object.assign({ iridium: 0, biomass: 0, mhyd: 0, aerogel: 0 }, d.exo || {});
        S.ark = Object.assign({ sec: 0, got: {} }, d.ark || {}); S.complex = Object.assign({ level: 0, routes: [] }, d.complex || {});
        // goal list v2 added logistics goals in the middle: keep the player on the same goal they were on
        if ((d.goalVer || 1) < 2) { const old = GOALS.filter(g => !g.v2); const g = old[S.goal]; S.goal = g ? GOALS.indexOf(g) : GOALS.length; S.goalVer = 2; }
        // missions used to go strictly in order: a save from then has every one before its current goal done (and
        // those were paid for already). (Checked on the saved data: the new game's empty list is merged in above.)
        if (!d.goalsDone || typeof d.goalsDone !== 'object' || Array.isArray(d.goalsDone)) { S.goalsDone = {}; const n = Math.max(0, Math.min(GOALS.length, Math.round(+S.goal || 0))); for (let i = 0; i < n; i++) S.goalsDone[GOALS[i].text] = 1; }
        // older saves: several separate outposts become one Selene base (hub + mines)
        const outs = S.vessels.filter(v => v.kind === 'outpost' && !v.base);
        if (outs.length) {
          const keep = outs[0];
          keep.base = { modules: ['hub', ...outs.slice(1).map(() => 'mine')] }; keep.name = `${BODIES[keep.body].name} Base`;
          S.vessels = S.vessels.filter(v => !outs.includes(v) || v === keep);
          if (outs.some(v => v.id === S.active)) S.active = keep.id;
        }
        repair(S);
        return S;
      }
    }
  } catch (e) { console.warn('load failed', e); if (raw) keepUnreadable(raw, 'damaged'); }
  return freshState();
}
// a save damaged field by field (a write cut off by a crash, an old build, a bad edit) is repaired, not trusted: every
// number that drives the game is made finite, every list holds only things the game knows, and a vessel whose orbit
// was lost is put back on a safe circular orbit of its own world rather than deleted
const fin = (x, d = 0) => Number.isFinite(x) ? x : d;
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
export function repair(S) {
  const f = freshState(), now = Date.now();
  S.ut = Math.max(0, fin(S.ut)); S.t = fin(S.t, now);
  for (const k in S.res) S.res[k] = Math.max(0, fin(+S.res[k]));
  for (const k in S.exo) S.exo[k] = Math.max(0, fin(+S.exo[k]));
  S.warp = Math.min(WARPS.length - 1, Math.max(0, Math.round(fin(S.warp)))); S.autoWarp = S.autoWarp !== false;
  S.goal = Math.max(0, Math.min(GOALS.length, Math.round(fin(S.goal))));
  // (missions used to go strictly in order: a save from then has every one before S.goal done)
  if (!S.goalsDone || typeof S.goalsDone !== 'object' || Array.isArray(S.goalsDone)) { S.goalsDone = {}; for (let i = 0; i < Math.min(S.goal, GOALS.length); i++) S.goalsDone[GOALS[i].text] = 1; }
  for (const k of ['pad', 'hangar', 'obs']) S[k] = Math.max(1, Math.round(fin(S[k], 1)));
  if (!isObj(S.pick) || (S.pick.payload && !PARTS[S.pick.payload]) || !DESTS[S.pick.dest]) S.pick = f.pick;
  if (!isObj(S.ark)) S.ark = f.ark; S.ark.sec = Math.max(0, Math.min(ARK.sections.length, Math.round(fin(S.ark.sec)))); if (!isObj(S.ark.got)) S.ark.got = {};
  for (const k in S.ark.got) S.ark.got[k] = Math.max(0, fin(+S.ark.got[k]));
  S.ark.work = Math.max(0, fin(S.ark.work)); if (!isObj(S.ark.dep)) S.ark.dep = {};
  // (before v0.17 the sections were built keel, drive, tanks, rings, shield, bridge: keep what was built that still
  // leads the new order, keel, rings, drive, tanks, shield, bridge)
  if (S.ark.ov !== 2) { const old = ['keel', 'drive', 'tanks', 'rings', 'shield', 'bridge'].slice(0, S.ark.sec), n = ARK.sections.findIndex(x => !old.includes(x.id)); if (n >= 0 && n < S.ark.sec) { S.ark.sec = n; S.ark.got = {}; S.ark.work = 0; } S.ark.ov = 2; }
  if (S.ark.fuel > 0) { S.ark.dep.he3 = (S.ark.dep.he3 || 0) + fin(S.ark.fuel); S.ark.fuel = 0; }       // (He-3 committed for the crossing before v0.16)
  S.ark.haul = Array.isArray(S.ark.haul) ? S.ark.haul.filter(h => isObj(h) && ARK.depart[h.k]).map(h => ({ k: h.k, amt: Math.max(0, fin(+h.amt)), t: Math.max(0, fin(+h.t)), done: !!h.done })) : [];
  S.ark.autoHaul = !!S.ark.autoHaul;
  if (S.ark.crew != null) S.ark.crew = Math.max(0, Math.round(fin(S.ark.crew)));
  if (!isObj(S.hold)) S.hold = f.hold; for (const k of ['metal', 'he3', 'sleepers']) S.hold[k] = Math.max(0, fin(+S.hold[k]));
  if (!isObj(S.complex)) S.complex = f.complex; S.complex.level = Math.max(0, Math.round(fin(S.complex.level)));
  const okT = r => { if (!Number.isFinite(r.t0) || !Number.isFinite(r.t1)) { r.t0 = null; r.t1 = null; } };
  S.complex.routes = (Array.isArray(S.complex.routes) ? S.complex.routes : []).filter(r => isObj(r) && (r.kind === 'ark' || (r.kind === 'fetch' && FREIGHT.fuel[r.world])));
  S.complex.routes.forEach(okT); S.holdLaunches = !!S.holdLaunches;
  S.freighters = (S.freighters || []).filter(fr => isObj(fr) && FREIGHT.fuel[fr.world]);
  S.freighters.forEach(fr => { okT(fr); if (typeof fr.id !== 'string') fr.id = 'f' + Math.floor(Math.random() * 1e9); if (typeof fr.name !== 'string') fr.name = 'Freighter'; fr.auto = !!fr.auto; fr.runs = fin(fr.runs); });
  for (const v of S.vessels) {
    const B = BODIES[v.body];
    const circle = () => { const r = B.R * 1.15 + 100e3, s = Math.sqrt(B.mu / r); v.el = O.toElements(B.mu, r, 0, 0, s, S.ut); v.mode = 'rails'; delete v.pos; delete v.vel; };
    const elOk = el => isObj(el) && ['a', 'e', 'p', 'w', 'n', 'M0', 't0', 'mu'].every(k => Number.isFinite(el[k])) && el.e >= 0;
    if (v.mode === 'flight') { if (!(isObj(v.pos) && isObj(v.vel) && [v.pos.x, v.pos.y, v.vel.x, v.vel.y].every(Number.isFinite))) circle(); }
    else if (v.mode === 'landed') v.surf = fin(v.surf);
    else if (v.mode === 'rails' || v.mode === 'docked') { if (!elOk(v.el)) circle(); }
    else if (v.kind === 'outpost' && !v.el) { v.mode = 'landed'; v.surf = fin(v.surf); }
    else circle();
    if (v.base) { if (!Array.isArray(v.base.modules)) v.base.modules = ['hub']; v.base.modules = v.base.modules.filter(m => typeof m === 'string'); v.base.pop = Math.max(0, fin(v.base.pop)); }
    if (v.station) { if (!Array.isArray(v.station.modules)) v.station.modules = ['core']; v.station.modules = v.station.modules.filter(m => typeof m === 'string'); v.station.fuel = Math.max(0, fin(v.station.fuel));
      // (v0.18: the solar wings and the gravity ring came with the station on their own; now they are modules you
      // launch. A station from before keeps what it had: a ring where the second habitat came (a second at the fifth),
      // and the arrays its labs need)
      if (!v.station.pw) {
        const m = v.station.modules;
        if (!m.includes('ring')) { let h = 0; for (let i = 0; i < m.length; i++) if (m[i] === 'hab' && (++h === 2 || h === 5)) m.splice(++i, 0, 'ring'); }
        const use = STATION_POWER.use.reduce((n, k) => n + m.filter(x => x === k).length, 0), want = Math.min(6, Math.ceil(Math.max(0, use - STATION_POWER.core) / STATION_POWER.array));
        for (let i = m.filter(x => x === 'array').length; i < want; i++) m.push('array');
        v.station.pw = 1;
      } }
  }
  if (S.active != null && !S.vessels.some(v => v.id === S.active)) S.active = null;
  return S;
}
// (the last ones are times on this page's own clock, performance.now(), which starts again from zero when the app is
// reopened: saved, a stage drop "18 minutes in the future" held a background burn at real time for that long)
const PAGE_CLOCK = ['_sepAt', '_rkAt', '_iaAt', '_iaFrom', '_legAt', '_rcsAt', '_rcsPrev', '_rcsRate', '_thrAt', '_thrV', '_rcsSnd'];
const SKIP = new Set(['pred', 'nodePredCache', 'nodeKey', 'predUT', 'search', '_born', 'gone', '_arrive', ...PAGE_CLOCK]);
// another tab took over the game: this one stops writing so it can't overwrite that tab's progress
let savingPaused = false;
export function pauseSaving(v) { savingPaused = !!v; }
export function save() {
  if (savingPaused) return;
  if (G.noSave) return;                  // a reset is under way: never write the old game back
  const S = G.S; S.t = Date.now(); S.nextId = V.getNextId();
  try { const raw = JSON.stringify(S, (k, v) => SKIP.has(k) ? undefined : v); localStorage.setItem(SAVE_KEY, raw); saveWarned = false;
    const day = new Date().toDateString(); if (day !== dailyAt) { dailyAt = day; Keys.daily('sol', raw); } }
  catch (e) { if (!saveWarned && saveFailHook) { saveWarned = true; try { saveFailHook(e); } catch (e2) { /* the hook itself failed */ } } }
}
let saveFailHook = null, saveWarned = false, dailyAt = '';
// flights counted by family, carried to the next star: Lifters (people, modules, landers, Ark parts), Cargo (freighters,
// supply pods), Scouts (satellites and probes, sounding rockets), Tugs (tugs and tenders)
export function flightFamily(pay, dest) {
  const P = PARTS[pay];
  if (dest === 'sub' || (P && P.payload === 'sat')) return 'scouts';
  if (P && (P.payload === 'freighter' || P.cargo)) return 'cargo';
  if (P && /tug|tender/i.test(pay)) return 'tugs';
  return 'lifters';
}
export function countFlight(pay, dest) { const S = G.S, f = S.stats.families || (S.stats.families = { lifters: 0, cargo: 0, scouts: 0, tugs: 0 }); f[flightFamily(pay, dest)]++;
  if (pay === 'transport') { const b = dest === 'station' || dest === 'ark' ? null : DESTS[dest] && worldBase(DESTS[dest].body); S.stats.transports = (S.stats.transports || 0) + 1; if (b) b.base.sent = (b.base.sent || 0) + 1; if (dest === 'ark') S.stats.sleeperRuns = (S.stats.sleeperRuns || 0) + 1; if (dest === 'station') S.stats.crewRuns = (S.stats.crewRuns || 0) + 1; } }
// ---- Colonist Transports: settlers from Terra moving straight into a colony's spare room
const flyingTo = (pay, world) => G.S.vessels.filter(x => x.cargo === pay && x.mission && !['done', 'failed'].includes(x.mission.step) && DESTS[x.mission.dest] && DESTS[x.mission.dest].body === world);
export function transportSeats(world) { const b = worldBase(world), T = COLONY.transport; return Math.max(T.seats, Math.round((b ? colonyCap(b) : 0) * T.share)); }
// to Station Alpha: sleepers from Terra for the Ark's cryo hold (they used to be taken from the colonies, which a player
// didn't want: the colonies keep their people now)
export const stationSeats = () => Math.round(COLONY.transport.station * (G.S.tech.sleeperx ? 2 : 1));
export function stationSleeperRoom() {
  if (!shipyardOpen() || !homeStation()) return 0;
  const coming = G.S.vessels.filter(x => x.cargo === 'transport' && x.mission && x.mission.dest === 'ark' && !['done', 'failed'].includes(x.mission.step)).reduce((n, x) => n + (x.seats || stationSeats()), 0);
  return Math.max(0, Math.floor(Math.min(holdRoom('sleepers'), arkStillNeeds('sleepers') - holdGet('sleepers')) - coming + 1e-6));      // (+1e-6: 9.9999 sleepers still wanted is 10)
}
// room a transport can still fill: the colony's room, less its people and the seats already on their way
export function colonyRoom(world) {
  const b = worldBase(world); if (!b) return 0;
  return Math.max(0, Math.floor(colonyCap(b) - b.base.pop - flyingTo('transport', world).reduce((n, x) => n + (x.seats || transportSeats(world)), 0)));
}
// a transport landed: its settlers move in (as many as there is room for: the rest fly home with the lander's crew)
export function landColonists(b, seats) {
  const n = Math.max(0, Math.min(seats, Math.floor(colonyCap(b) - b.base.pop + 1e-6)));
  b.base.pop += n; G.S.stats.settlers = (G.S.stats.settlers || 0) + n; return n;
}
export function onSaveFail(fn) { saveFailHook = fn; }

// ---------------------------------------------------------------- research effects
export function techFx() {
  const fx = { metal: 0, fuel: 0, lab: 0, space: 0, store: 0, recover: 0, lunar: 0, exo: 0, hold: 0, dock: 0 };
  for (const t of TECH) if (t.fx && G.S.tech[t.id]) for (const k in t.fx) fx[k] = (fx[k] || 0) + t.fx[k];
  for (const p of PROJECTS) if (G.S.survey.done[p.id]) for (const k of ['metal', 'fuel', 'space']) if (p.fx[k]) fx[k] += p.fx[k];
  return fx;
}

// ---------------------------------------------------------------- economy
export function recalc() {
  const S = G.S, fx = techFx();
  let supply = 0, demand = 0, metal = 0, fuel = 0, track = 0, metalCap = 0, fuelCap = 0, haul = 0;
  for (const p of S.plots) {
    if (!p) continue;
    const s = plotOut(p);         // (each crew works as one more building would, at its own level)
    haul += s.haul || 0;
    if (s.power > 0) supply += s.power; else if (s.power < 0) demand -= s.power;
    metal += s.metal || 0; fuel += s.fuel || 0; track += s.track || 0;
    metalCap += s.metalCap || 0; fuelCap += s.fuelCap || 0;
  }
  demand += COMPLEX.power * ((S.complex && S.complex.level) || 0);           // the Launch Complex's pads and lifters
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
    // all science starts in space: tracking stations on the ground multiply what the satellites send down
    science: { satellites: sats * sm * (1 + track * eff), station: station * sm * (1 + track * eff), outposts: lunarS * sm },     // (tracking dishes download the station's data too)
  };
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const scrap = S.wrecks.reduce((n, w) => n + w.scrap, 0);
  G.R = { supply, demand, eff, bonus, comms, track, outposts, fx, src, haul: scrap > 0 ? haul * eff : 0, haulCap: haul * eff, scrap,
          metal: sum(src.metal), fuel: sum(src.fuel), science: sum(src.science), he3,
          metalCap: (BASE_CAP.metal + metalCap) * store, fuelCap: (BASE_CAP.fuel + fuelCap) * store };
}
// a station's science: labs only run at full strength with the crew to staff them (habitat room, and biospheres to feed
// more), the observatory gains with every lab aboard, and airlocks (spacewalks to service the outside experiments) and
// biospheres lift everything
// (the crew aboard is capped by the room the Gravity Rings give: berths beyond it stand empty)
// a station's people, like a colony's: its habitats give berths (the ring the room to live in them), and people fill
// them, a few at a time from Terra on the crew rotation and a whole cabin at once by Colonist Transport. Crew staff the
// labs and the Construction Docks (a player wanted to send colonists up to work at Station Alpha, as at the colonies)
export function stationCrew(m, pop) {
  const c = k => m.filter(x => x === k).length, life = !!G.S.tech.lifesup;
  const berths = STATION_CREW.core + c('hab') * (life ? STATION_CREW.hab : STATION_CREW.habNoLife) + c('bio') * STATION_CREW.bio;
  const room = STATION_RING.room + Math.min(2, c('ring')) * STATION_RING.per, cap = Math.min(berths, room);
  if (pop === undefined) { const st = G.S.vessels.find(v => v.kind === 'station' && v.station && v.station.modules === m); pop = st ? stationPop(st) : cap; }
  return { have: Math.min(cap, Math.floor(pop + 1e-6)), berths, room, cap, pop, need: c('lab') * STATION_CREW.lab };
}
// (a station from before this rule keeps the crew it had: its people start at what its berths held)
export function stationPop(st) { if (st.station.pop == null) { const m = st.station.modules, cr = stationCrew(m, Infinity); st.station.pop = cr.cap; } return st.station.pop; }
const STATION_FILL_H = 3;           // the crew rotation fills empty berths: about two thirds of them in this many hours
function growStations(dt) {
  for (const v of G.S.vessels) {
    if (v.kind !== 'station' || !v.station) continue;
    const cap = stationCrew(v.station.modules, Infinity).cap, p = stationPop(v);
    v.station.pop = p >= cap ? cap : p + (cap - p) * (1 - Math.exp(-dt / (STATION_FILL_H * 3600)));
  }
}
export const stationCrewSeats = () => COLONY.transport.crew;
export function stationCrewRoom() {
  const st = homeStation(); if (!st) return 0;
  const cr = stationCrew(st.station.modules), coming = G.S.vessels.filter(x => x.cargo === 'transport' && x.mission && x.mission.dest === 'station' && !['done', 'failed'].includes(x.mission.step)).reduce((n, x) => n + (x.seats || stationCrewSeats()), 0);
  return Math.max(0, Math.floor(cr.cap - stationPop(st) - coming + 1e-6));
}
export function boardStation(n) { const st = homeStation(); if (!st) return 0; const cap = stationCrew(st.station.modules, Infinity).cap, p = stationPop(st), k = Math.max(0, Math.min(n, Math.floor(cap - p + 1e-6))); st.station.pop = p + k; return k; }
// power: what the core and the Solar Arrays supply, against the modules that draw it
export function stationPower(m) {
  const c = k => m.filter(x => x === k).length;
  const have = STATION_POWER.core + c('array') * STATION_POWER.array, need = STATION_POWER.use.reduce((n, k) => n + c(k), 0);
  return { have, need, f: need > have ? have / need : 1 };
}
export function stationSci(m, away = 0) {
  const c = k => m.filter(x => x === k).length, labs = c('lab'), cr = stationCrew(m), pw = stationPower(m).f;
  const run = labs ? Math.min(labs, Math.max(0, cr.have - away) / STATION_CREW.lab) : 0;   // labs' worth that can be staffed (crew at the docks aren't in the labs)
  const labSum = (1 - Math.pow(LAB_FALLOFF, run)) / (1 - LAB_FALLOFF);
  const obs = Math.min(2, c('obs')) * STSCI.obs * (1 + 0.5 * labs);
  // (labs and the observatory run at the power there is; the rings give a crew that can live there)
  return (STSCI.core + (STSCI.lab * labSum + obs) * pw) * (1 + 0.15 * Math.min(2, c('air'))) * (1 + 0.1 * Math.min(2, c('bio'))) * (1 + STATION_RING.sci * Math.min(2, c('ring')));   // (biospheres: crew, and fresher air for the experiments)
}
export function vesselScience(v) {
  if (v.mode === 'flight') return 0;
  const mult = BODIES[v.body].sci || 0;
  if (v.kind === 'sat' && v.sat) return SAT_SCI * (v.sat.sci || (PARTS[v.sat.part] && PARTS[v.sat.part].sci) || 0) * worldSci(v.body) * (v.share ?? 1);
  if (v.kind === 'station' && v.station) {
    const m = v.station.modules;
    return stationSci(m, v === homeStation() ? dockCrew() : 0) * mult;
  }
  return 0;
}
// what a world base makes per second (before research multipliers on metal/fuel)
// what a world base makes per second (before research multipliers on metal/fuel)
export function baseOutput(v, fx = (G.R && G.R.fx) || {}) {
  const W = WORLDS[v.body]; if (!W) return { metal: 0, fuel: 0, sci: 0, he3: 0 };
  const mods = v.base ? v.base.modules : ['hub'];
  const out = { metal: 0, fuel: 0, sci: 0, he3: 0, exo: {} }, seen = {};
  let boost = 0;
  // working modules need colonists: output scales with how many of their posts are filled
  const need = mods.reduce((n, m) => n + ((COLONY.crew || {})[m] || 0), 0), staffed = need > 0 ? Math.min(1, colonyPop(v) / need) : 1;
  for (const m of mods) {
    const d = W.mods[m]; if (!d) continue;
    const n = seen[m] = (seen[m] || 0) + 1, k = Math.pow(LUNAR.falloff, n - 1) * ((COLONY.crew || {})[m] ? staffed : 1);      // each extra of a kind adds a bit less
    out.metal += (d.metal || 0) * k; out.fuel += (d.fuel || 0) * k; out.he3 += (d.he3 || 0) * k;
    out.sci += (d.sci || 0) * k * worldSci(v.body);
    if (d.exo) for (const e in d.exo) out.exo[e] = (out.exo[e] || 0) + d.exo[e] * k;
    boost += d.boost || 0;
  }
  const lunarFx = v.body === 'selene' ? (fx.lunar || 0) : 0;
  const mul = (1 + boost) * (1 + lunarFx) * (1 + colonyPop(v) * COLONY.perPop) * (colonyTier(v) >= 2 ? 1 + COLONY.selfBonus : 1);
  for (const k in out) if (k !== 'exo') out[k] *= mul;
  for (const e in out.exo) out.exo[e] *= mul * (1 + (fx.exo || 0));
  return out;
}
// ---- colonisation
export const colonyCap = v => { const W = WORLDS[v.body]; return W ? (v.base ? v.base.modules : ['hub']).reduce((n, m) => n + ((W.mods[m] || {}).pop || 0), 0) : 0; };
export const colonyPop = v => (v.base && v.base.pop) || 0;
export function colonyTier(v) { const p = colonyPop(v); let t = 0; COLONY.tiers.forEach(([n], i) => { if (p >= n) t = i; }); return t; }
export const tierName = i => COLONY.tiers[i][1];
// a colony that has grown big enough builds for itself: modules made on site, no launch needed
const SELENE_IDS = { mine: 'lmine', hab: 'lhab', habx: 'lhabx', ice: 'lice', lab: 'llab', he3: 'lhe3' };
export const modulePayload = (world, mod) => world === 'selene' ? SELENE_IDS[mod] : `${world}_${mod}`;
export const localLeft = v => Math.max(0, (colonyTier(v) - 1) * COLONY.localPerTier - ((v.base && v.base.local) || 0));
export function localOptions(v) {
  const W = WORLDS[v.body]; if (!W || colonyTier(v) < 2) return [];
  return Object.keys(W.mods).filter(m => m !== 'hub').map(m => {
    const id = modulePayload(v.body, m); if (!id || !PAYLOADS[id]) return null;
    const rk = rocketFor(id, W.dest), c = rk ? launchCost(rk, id) : { metal: PARTS[id].cost * 20 };
    return { mod: m, id, cost: { metal: Math.round(c.metal || 0), fuel: Math.round(c.fuel || 0), he3: m === 'he3' || m === 'skimmer' ? 10 : 0 }, ok: payloadUnlocked(id) && !modFull(v.body, m) };
  }).filter(Boolean);
}
export function buildLocal(v, opt) {
  if (!localLeft(v) || !canAfford(opt.cost) || modFull(v.body, opt.mod)) return false;
  pay(opt.cost); v.base.modules.push(opt.mod); v.base.local = (v.base.local || 0) + 1; recalc(); save(); return true;
}
// colonists arrive slowly and grow toward the housing the base has (per real hour)
function growColonies(dt) {
  growStations(dt);
  for (const v of G.S.vessels) {
    if (v.kind !== 'outpost' || !v.base) continue;
    const cap = colonyCap(v), p = v.base.pop || 0;
    if (p >= cap) { v.base.pop = Math.min(p, cap); continue; }
    v.base.pop = Math.min(cap, p + (0.35 + 0.05 * p) * (1 - p / cap) * dt / 3600);
  }
}
export const worldBase = body => G.S.vessels.find(v => v.kind === 'outpost' && v.body === body) || null;
// ---- colony buildings: one per kind of module, levelled up by each module of that kind, to COLONY.maxLevel
export const levelKind = m => m === 'habx' ? 'hab' : m;
// how many modules of a kind a colony has, counting ones on their way there (so a full building can't be overfilled)
export function modLevelCount(world, mod) {
  const b = worldBase(world), kd = levelKind(mod);
  let n = b && b.base ? b.base.modules.filter(m => levelKind(m) === kd).length : 0;
  for (const v of G.S.vessels) {
    const P = v.cargo && PARTS[v.cargo];
    if (P && P.payload === 'module' && P.mod && (P.world || (PAYLOADS[v.cargo] && PAYLOADS[v.cargo].base ? 'selene' : null)) === world && levelKind(P.mod) === kd && v.mission && !['done', 'failed'].includes(v.mission.step)) n++;
  }
  return n;
}
export const modLevel = (v, mod) => Math.min(COLONY.maxLevel, v && v.base ? v.base.modules.filter(m => levelKind(m) === levelKind(mod)).length : 0);
export const modFull = (world, mod) => mod !== 'hub' && modLevelCount(world, mod) >= COLONY.maxLevel;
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
// science and helium-3 made while the app is closed: the first hour pays in full, the next three at half, and after
// that a quarter (the labs' data piles up faster than the program can use it). A night away still leaves a few new
// projects to research in the morning, not a whole page of them. Metal and fuel stop at the storage caps anyway.
export function awaySci(away) { const h = 3600; return Math.min(away, h) + 0.5 * Math.min(Math.max(0, away - h), 3 * h) + 0.25 * Math.max(0, away - 4 * h); }
export function econTick(dt, sciDt = dt, away = false) {
  gain('metal', G.R.metal * dt); gain('fuel', G.R.fuel * dt); gain('science', G.R.science * sciDt); gain('he3', (G.R.he3 || 0) * sciDt);
  stockTick(dt);
  growColonies(dt);
  arkTick(away && !G.S.tech.crewrot ? dt * SHIPYARD.away : dt);
  haulTick(dt);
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
// (costs can include exotic materials too: they come out of the station's hold, G.S.exo)
export function canAfford(c) { if (G.S.dev) return true; const r = G.S.res, x = G.S.exo; return RES.every(k => (c[k] || 0) <= (r[k] || 0) + 1e-9) && EXO_ORDER.every(k => (c[k] || 0) <= (x[k] || 0) + 1e-9); }
export function pay(c) { if (G.S.dev) return; const r = G.S.res, x = G.S.exo; for (const k of RES) r[k] = (r[k] || 0) - (c[k] || 0); for (const k of EXO_ORDER) if (c[k]) x[k] = Math.max(0, (x[k] || 0) - c[k]); }
export const techCost = t => Object.assign(t.he3 ? { science: t.cost, he3: t.he3 } : { science: t.cost }, t.exo || {});

// ---------------------------------------------------------------- buildings
export const count = type => G.S.plots.reduce((n, p) => n + (p && p.b === type ? 1 : 0), 0);
export const maxBuildingLevel = type => G.S.plots.reduce((m, p) => p && p.b === type ? Math.max(m, p.l) : m, 0);
export const plotType = i => PLOT_PLAN[i] || 'track';
export const plotIndex = type => PLOT_PLAN.indexOf(type);
export const crews = type => PLOT_PLAN.includes(type) ? crewsOf(type, G.S.survey.done) : 1;
// A building's crews (one building of each kind, 29 Dec 2026): each crew keeps its own level, exactly as the two or
// three separate buildings did, so the economy keeps its pace. The building's level is its best crew's; a crew added
// by a survey starts unbuilt (0) and the Upgrade button brings it up before the building goes on.
export function plotCrews(p) {
  if (!p) return [];
  const w = p.b === 'store' ? 1 : crews(p.b);
  if (!Array.isArray(p.cl)) p.cl = Array.from({ length: w }, () => p.l);
  while (p.cl.length < w) p.cl.push(0);
  return p.cl;
}
// what a building makes and uses: every crew at its own level
export function plotOut(p, cl = plotCrews(p)) {
  if (p.b === 'store') return bstats(p.b, p.l);
  const out = {};
  for (const L of cl) if (L > 0) { const s = bstats(p.b, L); for (const k in s) out[k] = (out[k] || 0) + s[k]; }
  return out;
}
// each Upgrade raises the crew that is furthest behind by one level (a crew still to be built gets built), exactly as
// upgrading the lowest of the old separate buildings did; the building's level is its best crew's
const lowest = cl => cl.reduce((m, L, i) => L < cl[m] ? i : m, 0);
export function plotUpCost(p) {
  const cl = plotCrews(p), i = lowest(cl), L = cl[i], b = BUILDINGS[p.b];
  if (p.b === 'store') return upgradeCost1(p.b, p.l);
  return L === 0 ? { metal: Math.round(b.cost * Math.pow(b.grow, i)) } : upgradeCost1(p.b, L);
}
export function plotUp(p) {
  if (p.b === 'store') { p.l++; return; }
  const cl = plotCrews(p), i = lowest(cl); cl[i]++; p.l = Math.max(...cl);
}
export const plotLow = p => p.b === 'store' ? p.l : Math.min(...plotCrews(p));
export const plotNext = p => { const q = { b: p.b, l: p.l, cl: plotCrews(p).slice() }; plotUp(q); return q; };
// building levels on the base, every crew's counted (ranks and the town's size go by this, as before)
export const plotLevels = () => G.S.plots.reduce((a, q) => a + (q ? (q.b === 'store' ? q.l : plotCrews(q).reduce((n, L) => n + L, 0)) : 0), 0);
// an older save's two or three plots of a kind become one building whose crews keep those plots' levels exactly
// (an empty plot is a crew still to be built)
export function mergePlots(S) {
  const done = S.survey && S.survey.done || {}, old = S.plots || [], out = [];
  for (const type of PLOT_PLAN) {
    const cl = old.map((p, i) => OLD_PLOT_PLAN[i] === type && i < old.length ? (p && p.b === type ? p.l : 0) : null).filter(x => x != null);
    if (!cl.some(L => L > 0)) { out.push(null); continue; }
    while (cl.length < (type === 'store' ? 1 : crewsOf(type, done))) cl.push(0);
    cl.sort((a, b) => b - a);
    out.push(type === 'store' ? { b: type, l: cl[0] } : { b: type, l: cl[0], cl });
  }
  S.plots = out; S.oneEach = true; S.mergeNote = true;
}
export function buildCost(type) { const b = BUILDINGS[type]; return { metal: b.cost }; }      // (its first crew: the others are brought up through Upgrade)
export function upgradeCost(type, L) {
  const c = upgradeCost1(type, L); if (type === 'pad' || type === 'hangar') return c;
  const w = crews(type); if (w > 1) for (const k in c) c[k] *= w;          // (every crew's share)
  return c;
}
// one crew's share of a level (what a single building's level cost before crews)
export function upgradeCost1(type, L) {
  if (type === 'pad') return PAD.he3[L] ? { metal: PAD.cost[L], he3: PAD.he3[L] } : { metal: PAD.cost[L] };
  if (type === 'hangar') return { metal: HANGAR.cost[L] };
  // (storage past level 20 grows its price only as fast as its own capacity, so a yard can always pay for its next
  // level: with the plain curve it eventually cost more than storage could ever hold, a dead end)
  const g = UPGRADE_GROW[type], c = { metal: Math.round(BUILDINGS[type].cost * (type === 'store' && L > 20 ? Math.pow(g, 20) * Math.pow(1.45, L - 20) : Math.pow(g, L))) };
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
// how long until the rocket climbing now reaches orbit and frees the pad, in game seconds (null: can't tell yet).
// Each rocket's last climbs are timed (stats.climbT, eased toward each new one); before any is timed, a typical climb
// (measured in the test browser, game seconds from liftoff to the end of the ascent)
const CLIMB_GUESS = { pathfinder: 205, workhorse: 86, voyager: 114, colossus: 241 };
export function climbLeft(v) {
  if (!v || !v.mission || v.mission.step !== 'ascent' || v.liftUT == null) return null;
  const S = G.S, el = S.ut - v.liftUT, T = (S.stats.climbT && S.stats.climbT[v.rocket]) || CLIMB_GUESS[v.rocket];
  return T ? Math.max(1, T - el) : null;
}
export function timeClimb(v) {
  if (v.liftUT == null || v.body !== HOME) return;
  const S = G.S, dt = S.ut - v.liftUT, c = S.stats.climbT || (S.stats.climbT = {});
  if (dt > 10 && dt < 3600) c[v.rocket] = c[v.rocket] ? c[v.rocket] * 0.5 + dt * 0.5 : dt;
  delete v.liftUT;
}
export const enRoute = () => G.S.vessels.filter(v => v.mission && v.mission.step !== 'done' && v.mission.step !== 'failed' && !RETURNING.has(v.mission.step));

// ---------------------------------------------------------------- catalog & pricing
export function owned(payload) {
  const S = G.S;
  if (PARTS[payload] && PARTS[payload].payload === 'module' && PAYLOADS[payload] && PAYLOADS[payload].dests.includes('station') && payload !== 'mdepot') return stations().reduce((n, s) => n + s.station.modules.filter(m => m === PARTS[payload].mod).length, 0);
  if (payload === 'stcore') return stations().length;
  if (payload === 'mdepot') return stations().reduce((n, s) => n + s.station.modules.filter(m => m === 'depot').length, 0);
  if (payload === 'freighter') return S.freighters.length;
  if (payload === 'outpost') return S.vessels.filter(v => v.kind === 'outpost').length;
  if (PAYLOADS[payload].base) { const b = worldBase(PARTS[payload].world || 'selene'); return b && b.base ? b.base.modules.filter(m => m === PARTS[payload].mod).length : 0; }
  if (PARTS[payload].world && PARTS[payload].mod === 'hub') return worldBase(PARTS[payload].world) ? 1 : 0;
  return S.vessels.filter(v => v.kind === 'sat' && v.sat.part === payload).length;
}
// how many of a payload are already at one destination (satellites: those orbiting that world; freighters: that world's;
// anything else as owned)
export function ownedAt(payload, dest) {
  const b = DESTS[dest] && DESTS[dest].body;
  if (payload === 'freighter') return G.S.freighters.filter(f => f.world === b).length;      // (each world's own freighters)
  if (payload === 'transport') return 0;                                                     // (its people join the colony)
  if (payload === 'outpost') return worldBase(b) ? 1 : 0;                                    // (the Lunar Base Hub: is there a base there)
  if (b && !PAYLOADS[payload].base && !(PARTS[payload].payload === 'module') && !['stcore', 'freighter', 'outpost'].includes(payload) && !(PARTS[payload].world && PARTS[payload].mod === 'hub'))
    return G.S.vessels.filter(v => v.kind === 'sat' && v.sat.part === payload && v.body === b).length;
  return owned(payload);
}
// (a second Construction Dock needs the Orbital Drydock research)
export const payloadMax = id => id === 'mdock' ? (G.S.tech.drydock ? 2 : 1) : PAYLOADS[id].max;
// (a Colonist Transport is priced by its colony: each one sent there costs more than the last, so it kick-starts a new
// colony cheaply but can't stand in for growth everywhere)
export const transportsTo = world => { const b = worldBase(world); return (b && b.base.sent) || 0; };
export function payloadPrice(id, dest) {
  if (id !== 'transport') return Math.round(PARTS[id].cost * Math.pow(PAYLOADS[id].grow || 1, owned(id)));
  if (dest === 'ark') return Math.round(PARTS[id].cost * 2 * Math.pow(COLONY.transport.stationGrow, G.S.stats.sleeperRuns || 0));      // (a bigger cabin of sleepers, a little dearer each time)
  if (dest === 'station') return Math.round(PARTS[id].cost * Math.pow(COLONY.transport.crewGrow, G.S.stats.crewRuns || 0));      // (crew for the station)      // (a bigger cabin of sleepers, a little dearer each time)
  const w = DESTS[dest] && DESTS[dest].body;           // (and, like a colony's modules, dearer on the far worlds)
  return Math.round(PARTS[id].cost * ((WORLDS[w] && WORLDS[w].price) || 1) * Math.pow(PAYLOADS[id].grow, transportsTo(w)));
}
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
// the bigger rockets cost far more to fly than the sum of their parts (their ground crews, range time, the nuclear stage's
// handling...): at a few hundred metal they cost seconds of a late program's income, and flying one meant nothing
const rocketMul = rocket => (ROCKETS[rocket] && ROCKETS[rocket].cost) || 1;
export const rocketMetal = rocket => Math.round(rocketStack(rocket, null).reduce((s, id) => s + PARTS[id].cost, 0) * rocketDiscount() * rocketMul(rocket));
// a lander scrapped at a colony: about a third of its metal is salvaged, into the colony's cargo yard if there is one
// (for a freighter to bring home), otherwise straight into stores
export function salvageLander(v, base) {
  const m = Math.round((v.rocketCost || 0) * 0.33); if (m <= 0) return 0;
  if (yardOpen() && base && base.base) { const y = yard(base), cap = yardCap(base).metal; y.metal = Math.min(cap, y.metal + m); }
  else gain('metal', m);
  return m;
}
export function launchCost(rocket, payload, dest) {
  const ids = rocketStack(rocket, null), d = rocketDiscount();
  return {
    metal: Math.round(ids.reduce((s, id) => s + PARTS[id].cost, 0) * d * rocketMul(rocket) + (payload ? payloadPrice(payload, dest) : 0) + (payload && PARTS[payload] && PARTS[payload].cargo ? podCargo(payload) : 0)),   // a Supply Pod's metal comes out of your stores
    // (the Assembly Hall trims the propellant bill too; a Supply Pod's propellant cargo comes out of your stores)
    fuel: ids.reduce((s, id) => s + (PARTS[id].fuel || 0), 0) * ((ROCKETS[rocket] && ROCKETS[rocket].fuelCost) || 1) * d + (payload ? podFuel(payload) : 0),
    // the nuclear and heavy stages burn helium-3 in their reactors and kick stages
    he3: (ROCKETS[rocket] && ROCKETS[rocket].he3) || 0,
  };
}
export const SAT_RATE_H = (part, body) => SAT_SCI * PARTS[part].sci * worldSci(body) * 3600 * (1 + (G.R.fx ? G.R.fx.space : 0)) * (1 + (G.R.track || 0) * (G.R.eff ?? 1));

// ---------------------------------------------------------------- logistics
// cargo yards: what a base stockpiles for export (per second), and how much the yard holds
export const yardOpen = () => !!G.S.tech.logistics;
export function exportRate(v) {
  const o = baseOutput(v), fx = (G.R && G.R.fx) || {}, E = FREIGHT.export;
  const r = { metal: o.metal * (1 + (fx.metal || 0)) * E.metal, fuel: o.fuel * (1 + (fx.fuel || 0)) * E.fuel, he3: o.he3 * E.he3 };
  for (const e of EXO_ORDER) r[e] = o.exo[e] || 0;          // exotics only ever leave a colony by freight
  return r;
}
export const YARD_KEYS = ['metal', 'fuel', 'he3', ...EXO_ORDER];
export function yardCap(v) {
  const r = exportRate(v), h = FREIGHT.stockHours * 3600;
  const c = { metal: Math.max(2000, r.metal * h), fuel: Math.max(30, r.fuel * h), he3: Math.max(5, r.he3 * h) };
  for (const e of EXO_ORDER) c[e] = Math.max(10, r[e] * h);
  return c;
}
export const yard = v => { const y = v.base.stock = v.base.stock || { metal: 0, fuel: 0, he3: 0 }; for (const e of EXO_ORDER) if (y[e] == null) y[e] = 0; return y; };
function stockTick(dt) {
  if (!yardOpen()) return;
  for (const v of G.S.vessels) {
    if (v.kind !== 'outpost' || !v.base) continue;
    const r = exportRate(v), c = yardCap(v), y = yard(v);
    for (const k of YARD_KEYS) if (r[k] > 0) y[k] = Math.min(c[k], (y[k] || 0) + r[k] * dt);
  }
}
// the station's fuel depot
export const homeStation = () => stations(HOME)[0] || null;
export function depotCap() { const st = homeStation(); return st ? st.station.modules.filter(m => m === 'depot').length * PARTS.mdepot.fuelCap * holdMul() : 0; }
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
  const c = launchCost(rocket, payload, dest);
  const dep = beyondHome(dest) ? Math.min(depotFuel(), c.fuel * FREIGHT.depotShare) : 0;
  return { metal: c.metal, fuel: c.fuel - dep, depot: dep, he3: c.he3 };
}
// freighters: { id, name, world, t0, t1 (ms wall clock, null when parked), auto, cargo, runs, total }
export const freighters = world => G.S.freighters.filter(f => !world || f.world === world);
export const freightHold = () => { const k = G.S.tech.bulk ? FREIGHT.bulk : 1; return { metal: FREIGHT.hold.metal * k, he3: FREIGHT.hold.he3 * k, fuel: FREIGHT.hold.fuel * k, exo: FREIGHT.hold.exo * k }; };
// (each comm satellite over Terra trims 2% off every freighter and lifter trip: better tracking, tighter windows)
export const commTrim = () => 1 - 0.02 * Math.min(COMM_MAX, (G.R && G.R.comms) || 0);
export const runTime = world => FREIGHT.time[world] * (G.S.tech.bulk ? FREIGHT.bulkTime : 1) * commTrim() * (G.S.dev ? 0.1 : 1);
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
// a standing route waits at its colony until there is a full load: the yard full (or a whole hold's worth of
// something in it). Flying off with a part-load every time made freighters fly constantly; a run you start by hand
// goes whatever the yard holds.
export function yardFull(f) {
  const b = worldBase(f.world); if (!b || !b.base) return false;
  const y = yard(b), c = yardCap(b), r = exportRate(b), hold = freightHold(), H = k => k === 'metal' ? hold.metal : k === 'he3' ? hold.he3 : hold.exo;
  // (an exotic the station hold has no room for doesn't count: it would only ride back, and kept the yard 'full' for ever)
  const ks = ['metal', 'he3', ...EXO_ORDER].filter(k => (r[k] > 0 || (y[k] || 0) > 0) && !(EXO[k] && holdRoom(k) < 1));
  // a whole hold's worth of anything
  if (ks.some(k => (y[k] || 0) >= H(k) * 0.95)) return true;
  // or the yard is full of what the colony mainly exports: a yard that can only hold a sliver of something (a few
  // He-3 at a colony that makes hardly any) doesn't count, or it sent the freighter off for every few units of it
  const main = ks.filter(k => c[k] >= H(k) * 0.2), use = main.length ? main : ks;
  return use.length > 0 && use.some(k => (y[k] || 0) >= c[k] * 0.95);
}
const autoBlock = f => runBlock(f) || (yardFull(f) ? null : 'Waiting for a full yard');
export function startRun(f, at = Date.now()) {
  if (runBlock(f)) return false;
  const b = worldBase(f.world), y = yard(b), fu = runFuel(f), hold = freightHold();
  y.fuel -= fu.local; depotTake(fu.depot); if (!G.S.dev) G.S.res.fuel -= fu.home;
  // load the hold: metal and helium-3, plus spare fuel beyond what the colony keeps for refuelling
  const spare = Math.max(0, y.fuel - FREIGHT.fuel[f.world] * FREIGHT.reserve);
  f.cargo = { metal: Math.min(y.metal, hold.metal), he3: Math.min(y.he3, hold.he3), fuel: Math.min(spare, hold.fuel) };
  y.metal -= f.cargo.metal; y.he3 -= f.cargo.he3; y.fuel -= f.cargo.fuel;
  for (const e of EXO_ORDER) if (y[e] > 0) { f.cargo[e] = Math.min(y[e], hold.exo); y[e] -= f.cargo[e]; }
  const sl = boardSleepers(b, SHIPYARD.sleepersPerRun * (G.S.tech.bulk ? FREIGHT.bulk : 1) * (G.S.tech.sleeperx ? 2 : 1)); if (sl > 0) f.cargo.sleepers = sl;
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
// what the home station takes in from one docking (storage modules raise it); exotics: each kind separately
export function stationIntake(st = homeStation()) {
  const I = FREIGHT.intake, P = FREIGHT.store, m = st ? st.station.modules : [], n = k => m.filter(x => x === k).length;
  return { metal: I.metal + n('silo') * P.silo, he3: I.he3 + n('he3t') * P.he3t, exo: I.exo + n('vault') * P.vault };
}
// deliveries at the station, and the end of each run (wall clock, so it all catches up after time away)
export function tickFreight(now = Date.now(), on = () => {}) {
  for (const f of G.S.freighters) {
    let guard = 0;
    while (f.t1 && guard++ < 400) {
      const D = (f.t1 - f.t0) / 1000, arrive = f.t0 + (D / 2 - Math.min(40, D * 0.08)) * 1000;
      if (!f.unloaded && now >= arrive) {
        f.unloaded = true;
        const c = f.cargo || {}, got = { metal: 0, he3: 0, fuel: 0 }, I = stationIntake();
        // (what the station has no room to take in stays aboard and rides back down to the yard)
        f.back = {};
        // with a Construction Dock aboard, metal and He-3 go into the shipyard's hold first; the rest down to Terra's stores
        const yardOn = shipyardOpen();
        if (c.metal) {
          const take = Math.min(c.metal, I.metal), toHold = yardOn ? take - holdAdd('metal', take) : 0, before = G.S.res.metal;
          gain('metal', take - toHold); got.hold = toHold; got.metal = G.S.res.metal - before;
          f.left = Math.max(0, c.metal - toHold - got.metal); got.noRoom = Math.max(0, c.metal - take);
          G.S.stats.rodeBack = (G.S.stats.rodeBack || 0) + f.left;
        }
        if (c.he3) { const take = Math.min(c.he3, I.he3), toHold = yardOn ? take - holdAdd('he3', take) : 0; gain('he3', take - toHold); got.he3 = take; got.holdHe3 = toHold; if (c.he3 > take) { f.back.he3 = c.he3 - take; got.noRoomHe3 = f.back.he3; } }
        if (c.fuel) { const left = depotAdd(c.fuel); got.depot = c.fuel - left; if (left > 0) { const b0 = G.S.res.fuel; gain('fuel', left); got.fuel = G.S.res.fuel - b0; } }
        if (c.sleepers) { const left = holdAdd('sleepers', c.sleepers); got.sleepers = c.sleepers - left; if (left > 0) f.back.sleepers = left; }
        f.total = f.total || { metal: 0, he3: 0, fuel: 0 };
        f.total.metal += c.metal || 0; f.total.he3 += c.he3 || 0; f.total.fuel += c.fuel || 0;
        G.S.stats.cargoHe3 = (G.S.stats.cargoHe3 || 0) + (c.he3 || 0);
        G.S.stats.cargoHe3 -= f.back.he3 || 0;
        for (const e of EXO_ORDER) if (c[e]) { const lim = Math.min(c[e], I.exo), take = lim - holdAdd(e, lim); got[e] = take; G.S.stats.exo = (G.S.stats.exo || 0) + take; if (c[e] > take) { f.back[e] = c[e] - take; got.noRoomExo = (got.noRoomExo || 0) + f.back[e]; } }
        G.S.stats.rodeBackHe3 = (G.S.stats.rodeBackHe3 || 0) + (f.back.he3 || 0);
        G.S.stats.rodeBackExo = (G.S.stats.rodeBackExo || 0) + EXO_ORDER.reduce((n, e) => n + (f.back[e] || 0), 0);
        on('unload', f, got, c);
      }
      if (now < f.t1) break;
      const end = f.t1;
      // whatever didn't fit in storage at home rode back down to the yard
      if (f.left > 0) { const b = worldBase(f.world); if (b) yard(b).metal = Math.min(yardCap(b).metal, yard(b).metal + f.left); f.left = 0; }
      if (f.back) { const b = worldBase(f.world); if (b) { const y = yard(b), cp = yardCap(b); for (const k in f.back) if (k === 'sleepers') b.base.pop += f.back[k]; else y[k] = Math.min(cp[k] || Infinity, (y[k] || 0) + f.back[k]); } f.back = null; }
      f.t0 = null; f.t1 = null; f.cargo = null; f.runs = (f.runs || 0) + 1; G.S.stats.runs = (G.S.stats.runs || 0) + 1;
      on('home', f);
      // a standing route goes straight back out (if it can't, it waits at the colony and tries again)
      if (f.auto && G.S.tech.autoroute && !G.S.holdLaunches) { if (autoBlock(f) || !startRun(f, end)) { f.waiting = autoBlock(f); break; } f.waiting = null; }
      else break;
    }
    if (!f.t1 && f.auto && G.S.tech.autoroute && !G.S.holdLaunches && now - (f.tryAt || 0) > 5000) { f.tryAt = now; if (!autoBlock(f) && startRun(f, now)) f.waiting = null; else f.waiting = autoBlock(f); }
    if (!f.t1 && G.S.holdLaunches) f.waiting = 'All launches held';
  }
}
export function addFreighter(world) {
  const S = G.S, n = S.fcount = (S.fcount || 0) + 1;
  const f = { id: 'f' + n + '_' + Math.floor(Math.random() * 1e6), name: `Freighter ${FREIGHT.names[(n - 1) % FREIGHT.names.length]}`, world, t0: null, t1: null, auto: !!S.tech.autoroute, runs: 0 };
  S.freighters.push(f); return f;
}

// ---------------------------------------------------------------- the shipyard: Station Alpha's hold
// What the Ark is built from waits in the station's hold: metal, He-3 and sleepers here, fuel in the Fuel Depots, the
// exotic materials in G.S.exo (the hold's vaults). Freighters fill it (once a Construction Dock is aboard), the Launch
// Complex's supply runs and Supply Pods lift to it from Terra, and the dock crews build from it.
const nMod = k => { const st = homeStation(); return st ? st.station.modules.filter(m => m === k).length : 0; };
export const holdMul = () => 1 + ((G.R && G.R.fx && G.R.fx.hold) || 0);
export const docks = () => nMod('dock');
export const shipyardOpen = () => docks() > 0;
export const HOLD_KEYS = ['metal', 'he3', 'fuel', ...EXO_ORDER, 'sleepers'];
export function holdCap(k) {
  const H = SHIPYARD.hold, P = SHIPYARD.per, m = holdMul();
  if (k === 'fuel') return depotCap();
  if (k === 'metal') return (H.metal + nMod('silo') * P.silo) * m;
  if (k === 'he3') return (H.he3 + nMod('he3t') * P.he3t) * m;
  if (k === 'sleepers') return homeStation() ? (H.sleepers + nMod('hab') * P.hab + nMod('bio') * P.bio) * m : 0;
  if (EXO[k]) return homeStation() ? (H.exo + nMod('vault') * P.vault * (G.S.tech.compact ? 1.5 : 1)) * m : Infinity;
  return 0;
}
export function holdGet(k) { return k === 'fuel' ? depotFuel() : k === 'science' ? (G.S.res.science || 0) : EXO[k] ? (G.S.exo[k] || 0) : (G.S.hold[k] || 0); }
export const holdRoom = k => Math.max(0, holdCap(k) - holdGet(k));
// put into the hold; returns what didn't fit
export function holdAdd(k, amt) {
  if (!(amt > 0)) return 0;
  if (k === 'fuel') return depotAdd(amt);
  const put = Math.min(amt, holdRoom(k));
  if (EXO[k]) G.S.exo[k] = (G.S.exo[k] || 0) + put; else G.S.hold[k] = (G.S.hold[k] || 0) + put;
  return amt - put;
}
function holdTake(k, amt) {
  if (!(amt > 0)) return 0;
  if (k === 'fuel') return depotTake(amt);
  if (k === 'science') { const t = Math.min(amt, G.S.res.science || 0); G.S.res.science -= t; return t; }
  const o = EXO[k] ? G.S.exo : G.S.hold, t = Math.min(amt, o[k] || 0); o[k] = (o[k] || 0) - t; return t;
}
// what the Ark still wants of something, all sections to come and the crossing included
export function arkStillNeeds(k) {
  if (G.S.ark.departed) return 0;
  if (!arkOpen()) return ARK.sections.reduce((n, sec) => n + (sec.need[k] || 0), 0) + (ARK.depart[k] || 0);     // (stocking ahead, before the Exodus)
  let n = 0;
  ARK.sections.forEach((sec, i) => { if (i >= G.S.ark.sec && sec.need[k]) n += sec.need[k] - (i === G.S.ark.sec ? (G.S.ark.got[k] || 0) : 0); });
  if (ARK.depart[k]) n += ARK.depart[k] - (G.S.ark.dep[k] || 0) - hauling(k);
  return Math.max(0, n);
}
// Construction Docks: station crew assigned there build the Ark (the rest staff the labs)
export function dockCrew() {
  const st = homeStation(), d = docks(); if (!st || !d) return 0;
  // (until you set it, the docks take the crew the labs don't need: docking one never empties the labs by surprise)
  const c = stationCrew(st.station.modules), want = G.S.ark.crew == null ? c.have - c.need : G.S.ark.crew;
  return Math.max(0, Math.min(d * SHIPYARD.dockCrew, c.have, want));
}
export const dockCrewMax = () => { const st = homeStation(); return st ? Math.min(docks() * SHIPYARD.dockCrew, stationCrew(st.station.modules).have) : 0; };
// crew-hours of work per hour: airlocks (spacewalks) and Construction Drones speed every hand
export const buildRate = () => dockCrew() * (1 + SHIPYARD.air * Math.min(2, nMod('air'))) * (1 + ((G.R.fx && G.R.fx.dock) || 0)) * (homeStation() ? stationPower(homeStation().station.modules).f : 1) * (G.S.dev ? 20 : 1);      // (short of power, the docks slow down like the labs)
// colonists board a freighter for the hold's cryo berths while the Ark wants sleepers (a colony keeps half its room)
export function boardSleepers(b, max) {
  return 0;      // (sleepers now come from Terra on Colonist Transports to the station: the colonies keep their people)
  // eslint-disable-next-line no-unreachable
  if (!shipyardOpen() || !b || !b.base) return 0;
  const want = arkStillNeeds('sleepers') - holdGet('sleepers') - G.S.freighters.reduce((n, f) => n + ((f.t1 && f.cargo && !f.unloaded && f.cargo.sleepers) || 0), 0);
  const spare = Math.floor(colonyPop(b) - colonyCap(b) * SHIPYARD.keepPop);
  const n = Math.max(0, Math.min(max, want, spare, Math.floor(holdRoom('sleepers'))));
  if (n > 0) b.base.pop -= n;
  return n;
}

// ---------------------------------------------------------------- the Ark
export const arkOpen = () => !!G.S.tech.exodus;
export const arkVessel = () => G.S.vessels.find(v => v.kind === 'ark') || null;
export const arkSection = () => ARK.sections[G.S.ark.sec] || null;          // null once every section is built
export const arkBuilt = () => Math.min(G.S.ark.sec, ARK.sections.length);
export const totalColonists = () => bases().reduce((n, b) => n + colonyPop(b), 0);
export const sleepersAboard = () => ARK.sections.slice(0, G.S.ark.sec).reduce((n, s) => n + (s.need.sleepers || 0), 0) + (G.S.ark.got.sleepers || 0) + (G.S.ark.dep.sleepers || 0);
// the current section: what it is built from (put in so far, and waiting in the hold), its work, and what holds it up
export function arkNeeds() {
  const sec = arkSection(); if (!sec) return null;
  const got = G.S.ark.got, rows = [];
  for (const k in sec.need) rows.push({ k, need: sec.need[k], got: Math.min(sec.need[k], got[k] || 0), hold: holdGet(k) });
  return { sec, rows, tech: !sec.tech || !!G.S.tech[sec.tech], work: G.S.ark.work, workNeed: sec.work, rate: buildRate(), why: arkWhy() };
}
// why the build isn't moving (null if it is)
export function arkWhy() {
  const sec = arkSection(); if (!sec) return null;
  if (!arkVessel()) return 'No Ark in orbit yet';
  if (sec.tech && !G.S.tech[sec.tech]) return `Needs ${TECH.find(t => t.id === sec.tech).name} research`;
  if (!docks()) return 'Needs a Construction Dock at the station';
  if (dockCrew() <= 0) return 'No crew at the docks: dock Habitats or Biospheres for more, or move crew from the labs (station panel)';
  return G.S.ark.short ? `Waiting for ${G.S.ark.short} in the hold` : null;
}
export function arkProgress() {
  const n = ARK.sections.length, sec = arkSection();
  if (!sec) { const D = ARK.depart, ks = Object.keys(D); return (n + ks.reduce((a, k) => a + Math.min(1, (G.S.ark.dep[k] || 0) / D[k]), 0) / ks.length * 0.999) / (n + 1); }
  return (G.S.ark.sec + Math.min(1, G.S.ark.work / sec.work) * 0.999) / (n + 1);
}
// the docks at work (in econTick, so it carries on while you're away): materials go in as the work goes on
function arkTick(dt) {
  const S = G.S; if (!arkOpen() || S.ark.departed || !arkVessel()) return;
  const sec = arkSection(), got = S.ark.got;
  if (!sec) return;
  S.ark.short = null;
  if ((sec.tech && !S.tech[sec.tech]) || dockCrew() <= 0) return;
  let dw = Math.min(buildRate() * dt / 3600, sec.work - S.ark.work);
  for (const k in sec.need) {
    const per = sec.need[k] / sec.work, owed = per * (S.ark.work + dw) - (got[k] || 0), have = holdGet(k);
    if (owed > have + 1e-9) { dw = Math.max(0, Math.min(dw, ((got[k] || 0) + have) / per - S.ark.work)); S.ark.short = S.ark.short || (k === 'science' ? 'science' : RES_NAME[k] || k); }
  }
  if (dw <= 0) return;
  for (const k in sec.need) {
    const target = Math.min(sec.need[k], sec.need[k] / sec.work * (S.ark.work + dw)), take = target - (got[k] || 0);
    if (take > 0) got[k] = (got[k] || 0) + holdTake(k, take);
  }
  S.ark.work += dw;
  if (S.ark.work >= sec.work - 1e-6 && Object.keys(sec.need).every(k => (got[k] || 0) >= sec.need[k] - 1e-3)) {
    S.ark.sec++; S.ark.got = {}; S.ark.work = 0; S.ark.short = null; S.ark.doneAt = Date.now(); S.stats.arkSections = S.ark.sec;
    (G.events = G.events || []).push({ e: 'arkSection', sec });
  }
}
const RES_NAME = { metal: 'metal', he3: 'He-3', fuel: 'fuel', sleepers: 'sleepers', iridium: 'iridium', biomass: 'biomass', mhyd: 'metallic hydrogen', aerogel: 'aerogel' };
// the Ark appears in orbit (a bare docking frame at first) once the Exodus Initiative is researched
export function ensureArk(UT) {
  if (!arkOpen() || G.S.ark.departed || arkVessel()) return null;
  const B = BODIES[HOME], r = B.R + ARK.alt, ph = 2.4;
  const v = V.newVessel('ark', 'The Ark', HOME);
  V.setOrbitState(v, { x: r * Math.cos(ph), y: r * Math.sin(ph), vx: -Math.sqrt(B.mu / r) * Math.sin(ph), vy: Math.sqrt(B.mu / r) * Math.cos(ph) }, UT);
  v.mode = 'rails'; v.heading = ph + Math.PI / 2;
  G.S.vessels.push(v); return v;
}
// ---------------------------------------------------------------- hauling the departure load
// The last load for the crossing (He-3, propellant, the last sleepers) waits in the station depot until you haul it out
// to the Ark's depot cluster: tenders based at the Construction Docks (one each) fly a bay's cassette a trip, a quarter of one
// kind's load, and unload at the far end. It opens while the last section is being built. With Cargo Automation you can
// leave them to it ("Keep hauling"), and they carry on while the app is closed.
export const hauling = k => (G.S.ark.haul || []).reduce((n, h) => n + (h.k === k && !h.done ? h.amt : 0), 0);
export const haulOpen = () => arkOpen() && !G.S.ark.departed && !!arkVessel() && docks() > 0 && G.S.ark.sec >= ARK.sections.length - 1;
export const tenders = () => docks();
export const tendersFree = () => Math.max(0, tenders() - (G.S.ark.haul || []).length);
export const haulLoad = k => Math.min(Math.ceil(ARK.depart[k] / ARK.haul.bays), Math.max(0, ARK.depart[k] - (G.S.ark.dep[k] || 0) - hauling(k)), holdGet(k));
export function haulBlock(k) {
  if (!haulOpen()) return G.S.ark.sec < ARK.sections.length - 1 ? 'Opens with the last section' : 'Needs a Construction Dock';
  if ((G.S.ark.dep[k] || 0) + hauling(k) >= ARK.depart[k] - 1e-6) return (G.S.ark.dep[k] || 0) >= ARK.depart[k] - 1e-6 ? 'Aboard' : 'On its way';
  if (!tendersFree()) return 'Every tender is out';
  if (!(haulLoad(k) >= 1)) return 'Nothing in the hold';
  return null;
}
export function startHaul(k) {
  if (haulBlock(k)) return false;
  const amt = holdTake(k, haulLoad(k)); if (!(amt > 0)) return false;
  G.S.ark.haul.push({ k, amt, t: 0, done: false }); return true;
}
// the kind the depot most needs, for "Keep hauling": the one with the most of its load still to go that the hold has some of
const nextHaul = () => Object.keys(ARK.depart).filter(k => !haulBlock(k)).sort((a, b) => (ARK.depart[b] - (G.S.ark.dep[b] || 0) - hauling(b)) / ARK.depart[b] - (ARK.depart[a] - (G.S.ark.dep[a] || 0) - hauling(a)) / ARK.depart[a])[0];
function haulTick(dt) {
  const S = G.S; if (!S.ark || !Array.isArray(S.ark.haul)) return;
  const T = ARK.haul.time; let left = dt, guard = 0;
  while (guard++ < 200) {
    if (S.ark.autoHaul && S.tech.autoroute) { let k; while (tendersFree() && (k = nextHaul())) startHaul(k); }
    if (!S.ark.haul.length || left <= 0) break;
    const step = Math.min(left, ...S.ark.haul.map(h => h.done ? T - h.t : T / 2 - h.t).map(x => Math.max(x, 1e-6)));
    for (const h of S.ark.haul) {
      h.t += step;
      if (!h.done && h.t >= T / 2 - 1e-9) { h.done = true; S.ark.dep[h.k] = Math.min(ARK.depart[h.k], (S.ark.dep[h.k] || 0) + h.amt); (G.events = G.events || []).push({ e: 'haul', k: h.k, amt: h.amt }); }
    }
    S.ark.haul = S.ark.haul.filter(h => h.t < T - 1e-9);
    left -= step;
  }
}
// the crossing itself: the last load goes aboard by tender (above) once every section is built
export const arkDepartNeeds = () => Object.keys(ARK.depart).map(k => ({ k, need: ARK.depart[k], got: Math.min(ARK.depart[k], G.S.ark.dep[k] || 0), hold: holdGet(k) }));
export const arkCanDepart = () => !arkSection() && arkDepartNeeds().every(r => r.got >= r.need - 1e-6) && !G.S.ark.departed && !G.S.ark.leaving;

// ---------------------------------------------------------------- the Automated Launch Complex
export const complexOpen = () => !!G.S.tech.complex;
export const complexSlots = () => G.S.complex.level;
export const complexUpCost = () => { const L = G.S.complex.level; return L >= COMPLEX.max ? null : { metal: COMPLEX.cost[L], he3: COMPLEX.he3[L] }; };
const cxSpeed = () => (G.S.tech.complex2 ? 0.65 : 1) * commTrim() / Math.max(0.25, (G.R && G.R.eff) ?? 1) * (G.S.dev ? 0.1 : 1);   // (short of power, the lifters wait)
export function routeTime(r) { return (r.kind === 'ark' ? COMPLEX.arkTime : FREIGHT.time[r.world] * COMPLEX.fetchTime) * cxSpeed(); }
export function routeFuel(r) { return r.kind === 'ark' ? COMPLEX.arkFuel : FREIGHT.fuel[r.world] * COMPLEX.fetchFuel; }
export function routeBlock(r) {
  if (r.t1) return 'Under way';
  if (r.paused) return 'Paused';
  if (r.kind === 'ark') {
    if (!homeStation() || !(nMod('silo') + nMod('he3t') + nMod('depot'))) return 'Needs storage modules at the station (a Silo, He-3 Tank or Fuel Depot)';
    const L = supplyLoad();
    if (!(L.metal >= 1000 || L.fuel >= 500 || L.he3 >= 50)) return L.wanted ? 'Waiting for stock above the reserve' : 'The hold has all the Ark needs for now';
  } else {
    const b = worldBase(r.world); if (!b) return 'Its colony is gone';
    if (!yardOpen()) return 'Needs Lunar Logistics';
  }
  if (!G.S.dev && G.S.res.fuel < routeFuel(r)) return `Needs ${Math.ceil(routeFuel(r))} t fuel`;
  return null;
}
// a shipyard supply run lifts metal, fuel and He-3 from Terra's stores to the station hold: only what the hold has
// room for and the Ark still wants (less what's already on the way), and never your metal below half your storage (but
// never holding back more than 200K), fuel below half its tanks, or He-3 below 10,000 (research wants it too)
const inFlight = k => G.S.complex.routes.reduce((n, r) => n + (r.kind === 'ark' && r.t1 && !r.done ? (r.cargo && r.cargo[k]) || 0 : 0), 0);
export const liftMul = () => (G.S.tech.bulk ? 1.5 : 1) * (G.S.tech.tugs ? 1.5 : 1);
export function supplyLoad() {
  const R = G.S.res, out = { wanted: false };
  const one = (k, max, reserve) => {
    const want = Math.max(0, Math.min(holdRoom(k), arkStillNeeds(k) - holdGet(k)) - inFlight(k));
    if (want > 1e-6) out.wanted = true;
    out[k] = Math.max(0, Math.min(max * liftMul(), want, (R[k] || 0) - reserve));
  };
  one('metal', COMPLEX.arkLift, Math.min((G.R.metalCap || 0) * COMPLEX.reserve, COMPLEX.reserveMax));
  one('fuel', COMPLEX.liftFuel, (G.R.fuelCap || 0) * 0.5);
  one('he3', COMPLEX.liftHe3, 10000);
  return out;
}
export const arkLift = () => supplyLoad().metal;
// a Supply Pod's metal (a level 5 pad stacks two)
export const podCargo = id => (PARTS[id].cargo || 0) * (G.S.pad >= 5 ? 2 : 1);
export const podFuel = id => (PARTS[id].fuelCargo || 0) * (G.S.pad >= 5 ? 2 : 1);
export function startRoute(r, at = Date.now()) {
  if (routeBlock(r)) return false;
  if (!G.S.dev) G.S.res.fuel -= routeFuel(r);
  r.cargo = {};
  if (r.kind === 'ark') { const L = supplyLoad(); for (const k of ['metal', 'fuel', 'he3']) { r.cargo[k] = L[k]; G.S.res[k] -= L[k]; } }
  r.t0 = at; r.t1 = at + routeTime(r) * 1000; r.done = false;
  return true;
}
export function addRoute(kind, world) {
  const S = G.S; if (S.complex.routes.length >= complexSlots()) return null;
  const n = S.complex.n = (S.complex.n || 0) + 1;
  const r = { id: 'r' + n, kind, world: world || null, t0: null, t1: null, runs: 0, name: `Lifter ${n}` };
  S.complex.routes.push(r); return r;
}
// the halfway point: a supply run docks at the Ark; a colony run loads up at the colony. The end: home, unloaded.
export function tickComplex(now = Date.now(), on = () => {}) {
  for (const r of G.S.complex.routes) {
    let guard = 0;
    while (r.t1 && guard++ < 400) {
      const half = r.t0 + (r.t1 - r.t0) / 2;
      if (!r.done && now >= half) {
        r.done = true;
        if (r.kind === 'ark') { const c = r.cargo || {}, put = {}; for (const k of ['metal', 'fuel', 'he3']) { const left = holdAdd(k, c[k] || 0); put[k] = (c[k] || 0) - left; if (left > 0) gain(k, left); } on('ark', r, put.metal, put); r.cargo = {}; }
        else {
          const b = worldBase(r.world);
          if (b) {
            const y = yard(b), hold = freightHold();
            r.cargo = { metal: Math.min(y.metal, hold.metal * 1.5), he3: Math.min(y.he3, hold.he3 * 1.5) };
            y.metal -= r.cargo.metal; y.he3 -= r.cargo.he3;
            for (const e of EXO_ORDER) if (y[e] > 0) { r.cargo[e] = Math.min(y[e], hold.exo * 1.5); y[e] -= r.cargo[e]; }
            const sl = boardSleepers(b, SHIPYARD.sleepersPerRun * 1.5 * (G.S.tech.sleeperx ? 2 : 1)); if (sl > 0) r.cargo.sleepers = sl;
          }
        }
      }
      if (now < r.t1) break;
      const end = r.t1;
      if (r.kind !== 'ark' && r.cargo) {
        // (a colony run lands at the Complex on Terra: with a dock aboard the station, its metal and He-3 go up to the hold
        // on the same lifter; exotics and sleepers always do)
        const c = r.cargo, yardOn = shipyardOpen();
        gain('metal', yardOn ? holdAdd('metal', c.metal || 0) : c.metal || 0); gain('he3', yardOn ? holdAdd('he3', c.he3 || 0) : c.he3 || 0);
        for (const e of EXO_ORDER) if (c[e]) { const left = holdAdd(e, c[e]), b = worldBase(r.world); G.S.stats.exo = (G.S.stats.exo || 0) + c[e] - left; if (left > 0 && b) yard(b)[e] += left; }
        if (c.sleepers) { const left = holdAdd('sleepers', c.sleepers), b = worldBase(r.world); if (left > 0 && b) b.base.pop += left; }
        G.S.stats.cargoHe3 = (G.S.stats.cargoHe3 || 0) + (c.he3 || 0);
        on('home', r, c);
      }
      r.t0 = null; r.t1 = null; r.cargo = null; r.runs = (r.runs || 0) + 1; G.S.stats.lifts = (G.S.stats.lifts || 0) + 1;
      if (G.S.holdLaunches || !startRoute(r, end)) { r.waiting = G.S.holdLaunches ? 'All launches held' : routeBlock(r); break; }
      r.waiting = null;
    }
    if (!r.t1 && G.S.holdLaunches) r.waiting = 'All launches held';
    else if (!r.t1 && !r.paused && now - (r.tryAt || 0) > 5000) { r.tryAt = now; if (startRoute(r, now)) r.waiting = null; else r.waiting = routeBlock(r); }
  }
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
export const projectCost = p => p.cost;
// build an empty plot: its first crew at level 1, any others still to be brought up
export function buildPlot(i, type) { const w = type === 'store' ? 1 : crews(type); G.S.plots[i] = type === 'store' ? { b: type, l: 1 } : { b: type, l: 1, cl: Array.from({ length: w }, (_, k) => k ? 0 : 1) }; }
export function startSurvey(p) {
  const S = G.S, cost = projectCost(p);
  if (S.survey.runs.length >= surveySlots() || !canAfford(cost)) return false;
  pay(cost);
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
    if (p.fx.crew) { const q = S.plots.find(x => x && x.b === p.fx.crew); if (q) plotCrews(q); }      // (one more crew, to be brought up)
    if (p.fx.science) gain('science', p.fx.science);
    out.push(p);
  }
  if (out.length) recalc();
  return out;
}

// ---------------------------------------------------------------- goals
const n = (cur, target) => [Math.min(cur, target), target];
const arkHas = (S, id) => ARK.sections.findIndex(x => x.id === id) < S.ark.sec;      // (a section is built)
export const GOALS = [
  { text: 'Fly a sounding rocket', hint: 'Launch tab', check: S => S.stats.sounding >= 1, reward: { metal: 40 } },
  { text: 'Put a Survey Satellite into Terra orbit', hint: 'Launch tab', check: () => satsAt('terra', 'sat1') >= 1, reward: { science: 10 } },
  { text: 'Build a Tracking Station', hint: 'Base tab: tap an empty plot. It boosts your satellites', check: () => count('track') >= 1, reward: { metal: 60 } },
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
  { text: 'Have 6 Comm Satellites', check: () => satsAt('terra', 'comm1') >= 6, p: () => n(satsAt('terra', 'comm1'), 6), reward: { science: 600 } },
  { text: 'Grow the Selene base to 4 modules', check: () => { const b = worldBase('selene'); return !!b && b.base.modules.length >= 4; }, p: () => n(worldBase('selene') ? worldBase('selene').base.modules.length : 0, 4), reward: { science: 1000 } },
  { text: 'Research Orbital Refuelling', v2: true, check: S => S.tech.depots, reward: { metal: 3000 } },
  { text: 'Dock a Fuel Depot to your station', v2: true, hint: 'Launch: Station · Fuel Depot Module', check: () => depotCap() > 0, reward: { fuel: 60 } },
  { text: 'Upgrade the Launch Pad to level 3', check: S => S.pad >= 3, reward: { science: 1000 } },
  { text: 'Research Nuclear Propulsion', hint: 'Needs helium-3: research Helium-3 Mining, then Launch: Selene surface · He-3 Extractor', check: S => S.tech.nuclear, reward: { metal: 5000 } },
  { text: 'Put a satellite around Jovus', check: () => satsAt('jovus') >= 1, reward: { science: 5000 } },
  { text: 'Satellites at all six worlds', check: () => worldsWithSats() >= 6, p: () => n(worldsWithSats(), 6), reward: { metal: 20000 } },
  { text: 'Reach 10,000 science per hour', check: () => G.R.science * 3600 >= 10000, p: () => n(Math.floor(G.R.science * 3600), 10000), reward: { metal: 50000 } },
  { text: 'Mine helium-3 on Selene', hint: 'Research Helium-3 Mining, then launch an He-3 Extractor', check: S => S.res.he3 > 0.5, reward: { science: 5000 } },
  { text: 'Research Lunar Logistics', v2: true, check: S => S.tech.logistics, reward: { metal: 20000 } },
  { text: 'Base a Cargo Freighter at Selene', v2: true, hint: 'Launch: Selene surface · Cargo Freighter', check: S => S.freighters.some(f => f.world === 'selene'), reward: { science: 15000 } },
  { text: 'Fly 3 cargo runs', v2: true, hint: 'Flight: tap the Selene base, then Start a run', check: S => (S.stats.runs || 0) >= 3, p: () => n(G.S.stats.runs || 0, 3), reward: { science: 25000 } },
  { text: 'Set up a standing route', v2: true, hint: 'Research Cargo Automation', check: S => S.tech.autoroute && S.freighters.some(f => f.auto), reward: { metal: 200000 } },
  { text: 'Grow a base into a Settlement', hint: 'Colonists arrive in real time: about a day for the first 10. Habitats give them room', check: () => bases().some(b => colonyTier(b) >= 1), reward: { science: 10000 } },
  { text: 'Found the Rubra Colony', hint: 'Colonial Program · Colossus · a satellite at Rubra first', check: () => !!worldBase('rubra'), reward: { science: 60000 } },
  { text: 'Grow a base into a Colony', check: () => bases().some(b => colonyTier(b) >= 2), reward: { science: 100000 } },
  { text: 'Found the Ignis Foundry', check: () => !!worldBase('ignis'), reward: { science: 200000 } },
  { text: 'Found the Jovus Refinery', check: () => !!worldBase('jovus'), reward: { science: 400000 } },
  { text: 'Haul 500 He-3 home by freighter', v2: true, check: S => (S.stats.cargoHe3 || 0) >= 500, p: () => n(Math.floor(G.S.stats.cargoHe3 || 0), 500), reward: { science: 500000 } },
  { text: 'Grow a base into a City', check: () => bases().some(b => colonyTier(b) >= 3), reward: { science: 600000 } },
  { text: 'Research Asteroid Prospecting', check: S => S.tech.drills3, reward: { science: 20000 } },
  { text: 'Build the Automated Launch Complex', hint: 'Research it, then tap the site at the far end of the base', check: S => S.complex.level >= 1, reward: { science: 200000 } },
  { text: 'Found the Aurelia Skyhook', hint: 'Aurelia Skyhook research · a satellite at Aurelia first', check: () => !!worldBase('aurelia'), reward: { science: 600000 } },
  { text: 'Bring home every exotic material', hint: 'Freighters or Launch Complex colony runs', check: S => EXO_ORDER.every(e => (S.exo[e] || 0) > 0 || (S.ark.sec > 0 && ARK.sections.slice(0, S.ark.sec).some(x => x.need[e]))), p: () => n(EXO_ORDER.filter(e => (G.S.exo[e] || 0) > 0).length, 4), reward: { he3: 400 } },
  { text: 'Research the Exodus Initiative', check: S => S.tech.exodus, reward: { metal: 500000 } },
  { text: 'Lay the Ark\'s keel', hint: 'Missions tab: the Exodus card', check: S => arkHas(S, 'keel'), reward: { science: 800000 } },
  { text: 'Spin up the habitat rings', check: S => arkHas(S, 'rings'), reward: { science: 2000000 } },
  { text: 'Light the Ark\'s fusion drive', check: S => arkHas(S, 'drive'), reward: { he3: 800 } },
  { text: 'Complete the Ark', check: S => S.ark.sec >= ARK.sections.length, reward: { he3: 2000 } },
  { text: 'Launch the Exodus', check: S => !!S.ark.departed, reward: { science: 1 } },
];
// Missions are open: each one counts (and pays) the moment it is achieved, in any order. The list's order is a
// suggestion: S.goal is the first one not done yet, the "suggested mission" on the bar. (They used to go strictly in
// order: you could do several later ones first, and then they all closed at once when the one holding them did.)
export const goalDone = g => !!(G.S.goalsDone && G.S.goalsDone[g.text]);
export const goalProgress = () => GOALS[G.S.goal] || null;
export const goalsDoneCount = () => GOALS.filter(goalDone).length;
export function checkGoals(onDone) {
  const S = G.S, got = [];
  if (!S.goalsDone) S.goalsDone = {};
  for (const g of GOALS) {
    if (S.goalsDone[g.text]) continue;
    let ok = false; try { ok = g.check(S); } catch (e) { ok = false; }
    if (!ok) continue;
    S.goalsDone[g.text] = 1;
    for (const k in g.reward) gain(k, g.reward[k]);
    got.push(g);
  }
  let i = 0; while (i < GOALS.length && S.goalsDone[GOALS[i].text]) i++;
  S.goal = i;
  if (got.length) onDone(got);
}

// ---------------------------------------------------------------- naming
const GREEK = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta'];
export const names = {
  sat: body => `${BODIES[body].name} Sat ${++G.S.count.sat}`,
  station: () => `Station ${GREEK[G.S.count.station++ % GREEK.length]}`,
};
// Developer: jump the Ark on (a player testing the later game asked for it). Finishes the section at the docks as if
// built (its research needs aside), so the next one starts; the events and toasts run as usual
export function devFinishSection() {
  const S = G.S, sec = arkSection(); if (!sec) return null;
  S.ark.sec++; S.ark.got = {}; S.ark.work = 0; S.ark.short = null; S.ark.doneAt = Date.now(); S.stats.arkSections = S.ark.sec;
  (G.events = G.events || []).push({ e: 'arkSection', sec }); return sec;
}
// Developer: fill the station hold to its room (and the depot), to test the build and the haul without the supply runs
export function devFillHold() { for (const k of HOLD_KEYS) { const room = holdRoom(k); if (room > 0 && isFinite(room)) holdAdd(k, room); } }
