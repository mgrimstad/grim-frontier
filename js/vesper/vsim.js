// Vesper's economy and timers. Pure: no DOM, no drawing, so the playtime bot runs the same code in Node.
// Time: V.clk is the game clock in ms. It only moves forward (a phone clock set back never lengthens a wait); every
// timer (flights, Haulers, proofs, the trip, expeditions, weather, Cut the cord) is a start and end on that clock.
// Production stops once storage is full while away (3 hours, up to 6 with Cisterns); timers keep running.
import * as D from './vdata.js';
const H = 3.6e6, M = 6e4;
export const hrs = ms => ms / H;
// ---------------------------------------------------------------- a new game, made when the Ark leaves Sol
export function newGame(carry = {}, wall = Date.now(), dev = false) {
  const V = {
    v: 1, sys: 'vesper', clk: 0, wall, since: 0, dev: !!dev, seq: 1,
    res: { glass: 0, science: 0, ring: 0, fuel: 0 }, awake: 0, down: 0,
    L: { home: 0, glass: 0, grow: 0, cist: 0, hearth: 0, field: 0, beacon: 0, work: 0, park: 0 },
    arkQ: D.ARK_PIECES.slice(), tech: {}, worlds: {}, scouts: 0, haulers: [], mirrors: 1, dock: 1, flights: [],
    bars: { seas: 0, air: 0, life: 0 }, down2: null, opened: false, town: 0, rained: false,
    stage: 0, parts: 0, inside: {}, cord: null, left: null,
    exp: { done: [], cur: null }, wx: { cur: null, next: null, cracks: 0, crackT: 0, after: 0 },
    trip: { t0: 0, dur: (dev ? D.TRIP.devMin * M : D.TRIP.hours * H), surveys: {}, cur: null, burns: {}, site: null },
    arrived: false, missions: {}, seen: {}, log: [],
    stats: { launches: 0, families: { lifters: 0, cargo: 0, scouts: 0, tugs: 0 }, sol: carry, sleepers: carry.sleepers || 400 },
    settings: Object.assign({ sound: true, music: true, haptics: true }, carry.settings || {}),
  };
  for (const p of D.INSIDE.order) V.inside[p] = 0;
  return V;
}
// what arriving gives: Skydock and the mirror in orbit, the Glassworks, Grow Dome and one pad on the ground, first glass
export function arrive(V) {
  if (V.arrived) return;
  V.arrived = true; V.arrivedAt = V.clk;
  Object.assign(V.L, { glass: 1, grow: 1, field: 1 });
  V.res.glass = D.START.glass; V.awake = D.START.awake; V.down = D.START.awake;
  V.res.science += Object.values(V.trip.surveys).filter(s => s.done).length * D.TRIP.sci;
  const t = V.clk; V.wx.next = { dust: t + rnd(V, ...D.WEATHER.dust) * H, meteor: t + rnd(V, ...D.WEATHER.meteor) * H, light: t + D.WEATHER.light[0] * H };
  note(V, 'arrive');
}
const rnd = (V, a, b) => { V.seq = (V.seq * 9301 + 49297) % 233280; return a + (b - a) * V.seq / 233280; };
const note = (V, s) => { V.log.push([Math.round(V.clk / M), s]); if (V.log.length > 300) V.log.splice(0, 100); };
// ---------------------------------------------------------------- research effects
export function fx(V) {
  if (V._fx && V._fxN === V._techN) return V._fx;
  const f = {};
  for (const r of D.RESEARCH) if (V.tech[r.id]) for (const k in r.fx) f[k] = D.ADD_FX.has(k) ? (f[k] || 0) + r.fx[k] : Math.max(f[k] || 0, r.fx[k]);
  V._fx = f; V._fxN = V._techN; return f;
}
const touch = V => { V._techN = (V._techN || 0) + 1; };
export const techCount = V => D.RESEARCH.filter(r => V.tech[r.id]).length;
// ---------------------------------------------------------------- what things are worth
const cities = V => D.ORDER.filter(w => V.worlds[w]);
export const founded = cities;
export const rankOf = w => w ? w.lv.reduce((a, b) => a + b, 0) : 0;
export function rankName(n) { let r = ''; for (const [m, s] of D.RANKS) if (n >= m) r = s; return r || 'Landing'; }
export const nextRank = n => D.RANKS.find(([m]) => n < m) || null;
export function capOf(V, k) {
  const f = fx(V), B = D.BUILD[k], cap = f.cap || 5;
  if (B.basic) return Math.min(B.max, cap);
  if (k === 'field') return f.pads || 1;
  if (k === 'beacon') return f.beacon || 3;
  return Math.min(B.max, Math.floor(cap / 2));
}
export function capResearch(V, k) {           // the research that raises a building's limit next
  const f = fx(V), B = D.BUILD[k];
  if (B.basic || B.half) { const c = f.cap || 5; return c >= 20 ? null : c < 10 ? 'Glass Frames' : c < 15 ? 'Taller Domes' : 'Grand Domes'; }
  if (k === 'field') { const p = f.pads || 1; return p >= 4 ? null : ['Second Pad', 'Third Pad', 'Fourth Pad'][p - 1]; }
  if (k === 'beacon') { const b = f.beacon || 3; return b >= 10 ? null : b < 5 ? 'Flight Deck' : 'Busy Skies'; }
  return null;
}
export function buildCost(V, k) {
  const B = D.BUILD[k], l = V.L[k];
  return B.cost * Math.pow(B.growth, B.half ? l : l - 1) * (1 - D.BUILD.work.cheaper * V.L.work);
}
export const shipCost = (V, g) => g * (1 - (fx(V).ship || 0));
const placeCap = (V, w) => { const W = V.worlds[w]; return W.cap || D.PLACES.start; };
export function placeCost(V, w, i) {
  const lv = V.worlds[w].lv[i], g = D.WORLDS[w].place * Math.pow(D.PLACES.growth, lv);
  return { glass: g, ring: lv + 1 >= D.PLACES.ringFrom ? g * D.PLACES.ringShare : 0, fuel: 0 };
}
export const placeMax = (V, w) => placeCap(V, w);
// ---------------------------------------------------------------- rates (an hour)
export function homes(V) {
  let h = D.BUILD.home.homes * V.L.home + D.NEW_TOWN.homes * V.town;
  for (const w of cities(V)) h += D.PLACES.homes * V.worlds[w].lv[0];
  for (let s = 0; s < V.stage; s++) h += D.PERPETUA[s].homes;
  return h + made(V, 'homes');
}
export function made(V, k) {
  const f = fx(V); let n = 0;
  for (const p of D.INSIDE.order) { const m = D.INSIDE.makes[p][k]; if (m) n += m * V.inside[p] * (p === 'Air works' || p === 'Water works' ? 1 + (f.algae || 0) : p === 'Fields' ? 1 + (f.sunline || 0) : 1); }
  return n;
}
export const aboardPct = V => Object.fromEntries(D.INSIDE.keys.map(k => [k, Math.min(1, made(V, k) / D.INSIDE.full)]));
export function weatherNow(V) {
  const c = V.wx.cur, f = fx(V), r = { power: 1, glass: 1, all: 1 };
  if (c && c.k === 'dust' && V.clk < c.t1) r.power = f.watch ? 1 : f.shutters ? 0.875 : 0.75;
  if (V.wx.after > V.clk) r.glass = 1.25;
  if (c && c.k === 'light' && V.clk < c.t1) r.all = 1.25;
  return r;
}
export function haulTripH(V, w) {
  const f = fx(V); let t = D.WORLDS[w].trip / 60;
  if (V.dock > 1) t /= 1.15; if (V.dock > 2) t *= 0.75; return t * (1 - (f.fast || 0));
}
export const loads = V => fx(V).loads || 1;
const inService = (V, w) => V.haulers.filter(h => h.w === w && !h.waiting && h.t1 != null).length;
export function crewNeed(V) { return D.BUILD.glass.crew * V.L.glass + D.BUILD.grow.crew * V.L.grow + D.PLACES.crew * cities(V).reduce((n, w) => n + rankOf(V.worlds[w]), 0); }
export function rates(V) {
  const f = fx(V), wx = weatherNow(V), B = D.BUILD;
  const boost = (1 + B.park.boost * (1 + (f.park || 0)) * V.L.park) * (1 + D.EXPEDITIONS.boost * V.exp.done.length) * wx.all;
  const use = (B.glass.power * V.L.glass + B.grow.power * V.L.grow + B.cist.power * V.L.cist) * (1 - (f.power || 0));
  const make = B.hearth.makes * V.L.hearth * (1 + 0.03 * V.mirrors) * wx.power;
  const pw = use > 0 ? Math.max(0.25, Math.min(1, make / use)) : 1;     // (never below 25%: the Ark's cells carry the city until the Hearth is lit)
  const need = crewNeed(V), crew = need > 0 ? Math.min(1, 0.25 + 0.75 * V.awake / need) : 1;
  const world = {};
  for (const w of cities(V)) {
    const W = D.WORLDS[w], q = V.worlds[w].lv, city = rankOf(V.worlds[w]) >= 18 ? 1.05 : 1;
    const madeW = W.rate * q[1] * Math.pow(1.15, Math.max(0, q[1] - 1)) * boost * crew * (1 + (V.worlds[w].out || 0)) * (1 + (w !== 'umbra' ? D.PLACES.helper * q[3] : 0)) * city;
    const can = inService(V, w) * loads(V) * W.globe / haulTripH(V, w);
    world[w] = { made: madeW, carried: Math.min(madeW, can), can };
  }
  const c = w => world[w] ? world[w].carried : 0;
  let sci = 0; const sc = Math.max(0, V.scouts - (V.exp.cur ? 1 : 0));
  for (let i = 0; i < sc; i++) sci += D.SHIPS.scout.science * Math.pow(D.SHIPS.scout.deep, Math.min(i, 8));
  sci *= (1 + (f.sci || 0)) * (1 + 0.06 * (V.worlds.umbra ? V.worlds.umbra.lv[3] : 0)) * wx.all;
  const glass = B.glass.glass * V.L.glass * Math.pow(B.glass.scale, Math.max(0, V.L.glass - 1)) * boost * pw * crew * (1 + (f.glass || 0)) * wx.glass;
  const food = B.grow.feeds * V.L.grow * Math.pow(1.05, V.L.grow) * boost * pw * (1 + (f.food || 0)) + c('nerea') + made(V, 'food');
  const water = B.cist.feeds * V.L.cist * Math.pow(1.05, V.L.cist) * boost * pw * (1 + (f.water || 0)) +
    (V.worlds.umbra && V.haulers.some(h => h.w === 'umbra') ? D.WORLDS.umbra.water * V.worlds.umbra.lv[2] : 0) + made(V, 'water');
  return { glass: glass + c('fornax'), glassSolace: glass, glassFornax: c('fornax'), ring: c('halcyon'), fuel: c('umbra'), science: sci, food, water, power: { make, use, pw }, crew, boost, world };
}
export const holdHours = V => D.STORAGE.base + D.STORAGE.perCist * V.L.cist;
// what holds people back: null, 'homes', 'food', 'water'
export function growthBlock(V) {
  const r = rates(V), h = homes(V);
  if (V.awake < D.START.sleepers && V.awake >= V.down) return V.down >= D.START.sleepers ? null : 'sleepers';
  const m = Math.min(h, r.food, r.water); if (V.awake < m) return null;
  return h <= r.food && h <= r.water ? 'homes' : r.food <= r.water ? 'food' : 'water';
}
export function growthPerHour(V) {
  const f = fx(V), r = rates(V), room = Math.min(homes(V), r.food, r.water, V.awake < D.START.sleepers ? V.down : 1e12);
  if (room <= V.awake) return 0;
  return V.awake < D.START.sleepers ? D.WAKE.perHourPerDome * V.L.home * (1 + (f.wake || 0)) : D.WAKE.births * V.awake * (1 + (f.birth || 0));
}
// ---------------------------------------------------------------- research
export function resAct(V, a) { return D.RESEARCH.filter(r => r.act === a && V.tech[r.id]).length; }
export function resPrice(V, r) {
  if (r.act < 4) return D.RES_PRICE.first * Math.pow(D.RES_PRICE.growth, D.RESEARCH.filter(q => q.act < 4 && V.tech[q.id]).length);
  const [a, g] = r.act === 4 ? D.RES_PRICE.act4 : D.RES_PRICE.act5;
  return a * Math.pow(g, resAct(V, r.act));
}
export function resWhy(V, r) {         // null if it can be bought (science aside)
  if (V.tech[r.id]) return 'done';
  if (r.act > 1 && resAct(V, r.act - 1) < 6) return `opens after 6 of ${D.ACTS[r.act - 2]}`;
  if (r.act === 4) { const n = resAct(V, 4), need = n < 5 ? 3 : 4; if (cities(V).length < need) return `needs ${need} worlds settled`; }
  if (r.act === 5) { if (V.dock < 4) return 'needs the Slipway'; if (resAct(V, 5) >= 3 + 3 * V.stage) return `opens with the next stage of Perpetua`; }
  return null;
}
export function buyResearch(V, id) {
  const r = D.RESEARCH.find(q => q.id === id); if (!r || resWhy(V, r)) return false;
  const p = resPrice(V, r); if (V.res.science < p && !V.dev) return false;
  if (!V.dev) V.res.science -= p; V.tech[id] = V.clk; touch(V); note(V, r.name); return true;
}
export function worldResPrice(V, w) { const W = V.worlds[w]; return D.WORLDS[w].first * Math.pow(D.WORLD_RES_GROWTH, W.wr); }
export function buyWorldResearch(V, w) {
  const W = V.worlds[w]; if (!W || W.wr >= 6) return false;
  const p = worldResPrice(V, w); if (V.res.science < p && !V.dev) return false;
  if (!V.dev) V.res.science -= p; const [, , F] = D.WORLDS[w].wr[W.wr]; W.wr++;
  if (F.cap) W.cap = F.cap; if (F.out) W.out = (W.out || 0) + F.out; if (F.open) W.canOpen = (W.canOpen || []).concat(F.open);
  note(V, D.WORLDS[w].wr[W.wr - 1][0]); return true;
}
// ---------------------------------------------------------------- paying
export function canPay(V, c) { return V.dev || (V.res.glass >= (c.glass || 0) - 1e-6 && V.res.ring >= (c.ring || 0) - 1e-6 && V.res.fuel >= (c.fuel || 0) - 1e-6); }
function pay(V, c) { if (!canPay(V, c)) return false; if (!V.dev) { V.res.glass -= c.glass || 0; V.res.ring -= c.ring || 0; V.res.fuel -= c.fuel || 0; } return true; }
export function build(V, k) {
  if (V.L[k] >= capOf(V, k) || (k === 'home' && V.L.home === 0)) return false;
  if (!pay(V, { glass: buildCost(V, k) })) return false;
  V.L[k]++; note(V, `${D.BUILD[k].name} ${V.L[k]}`); return true;
}
export function buildPlace(V, w, i) {
  const W = V.worlds[w]; if (!W || !W.lv[i] || W.lv[i] >= placeCap(V, w)) return false;
  if (!pay(V, placeCost(V, w, i))) return false;
  W.lv[i]++; note(V, `${D.WORLDS[w].names[i]} ${W.lv[i]}`); return true;
}
export function townCost(V) { return D.NEW_TOWN.cost * Math.pow(D.NEW_TOWN.growth, V.town); }
export function buildTown(V) { if (!V.opened || !fx(V).town || V.town >= D.NEW_TOWN.levels) return false; if (!pay(V, { glass: townCost(V) })) return false; V.town++; note(V, 'New Town ' + V.town); return true; }
// ---------------------------------------------------------------- pads and launches
export const padMs = V => D.SHIPS.drop.padMin * M * (1 - (fx(V).padfast || 0));
export const padsBusy = V => V.flights.filter(x => x.pad).length;
export const padFree = V => padsBusy(V) < V.L.field;
export const padFreeIn = V => { const t = V.flights.filter(x => x.pad).map(x => x.t1).sort((a, b) => a - b)[0]; return t == null ? 0 : Math.max(0, t - V.clk); };
const inAir = (V, k, w) => V.flights.filter(x => x.k === k && (w == null || x.w === w)).length;
export const scoutMax = V => Math.min(D.SHIPS.scout.max, (fx(V).scouts || 1) + 2 * cities(V).length);
export const haulMax = V => Math.min(D.SHIPS.hauler.max, D.BUILD.beacon.base + D.BUILD.beacon.per * V.L.beacon);
export const haulCount = V => V.haulers.length + inAir(V, 'hauler');
export const mirrorMax = V => Math.min(D.SHIPS.mirror.max, Math.max(1, 2 * (V.worlds.fornax ? V.worlds.fornax.lv[2] : 0)));
export const partsInAir = V => inAir(V, 'part');
export const partsUp = V => V.parts + partsInAir(V);
// every launch the game offers, with its cost and, if it can't go, why (first reason that applies)
export function launchList(V) {
  const L = [], f = fx(V), add = (o) => { o.why = o.why || null; L.push(o); };
  const free = padFree(V), padWhy = free ? null : `pad free in ${fmtMin(padFreeIn(V))}`;
  const st = (c, extra) => extra || padWhy || moneyWhy(V, c);
  if (V.arkQ.length) { const k = V.arkQ[0]; add({ key: 'ark', where: 'solace', fam: 'lifters', name: `${D.BUILD[k].name} from the Ark`, cost: {}, why: inAir(V, 'ark') ? 'flying' : padWhy }); }
  else if (V.down + inAir(V, 'sleep') * D.SHIPS.drop.sleepers < D.START.sleepers) add({ key: 'sleep', where: 'solace', fam: 'lifters', name: `${D.SHIPS.drop.sleepers} sleepers from the Ark`, cost: {}, why: padWhy });
  { const n = V.scouts + inAir(V, 'scout'), c = { glass: shipCost(V, D.SHIPS.scout.cost * Math.pow(D.SHIPS.scout.growth, n)) };
    add({ key: 'scout', where: 'orbit', fam: 'scouts', name: 'Scout', cost: c, why: n >= D.SHIPS.scout.max ? 'MAX' : n >= scoutMax(V) ? (f.scouts ? 'needs another world settled' : 'needs Scout Surveys') : st(c) }); }
  { const n = V.mirrors + inAir(V, 'mirror'), c = { glass: shipCost(V, D.SHIPS.mirror.cost * Math.pow(D.SHIPS.mirror.growth, n)) };
    if (n < D.SHIPS.mirror.max) add({ key: 'mirror', where: 'orbit', fam: 'tugs', name: 'Sun mirror', cost: c, why: n >= mirrorMax(V) ? (V.worlds.fornax && V.worlds.fornax.lv[2] ? 'needs a higher Mirror Foundry' : 'needs the Mirror Foundry on Fornax') : st(c) }); }
  if (V.dock < 5) { const S = D.SKYDOCK[V.dock], c = { glass: shipCost(V, S.glass), ring: S.ring, fuel: S.fuel };
    add({ key: 'dock', where: 'skydock', fam: 'lifters', name: `Skydock: ${S.name}`, cost: c, why: inAir(V, 'dock') ? 'flying' : !V.worlds[S.needs] ? `needs ${D.WORLDS[S.needs].name} settled` : st(c) }); }
  for (const w of D.ORDER) {
    const W = D.WORLDS[w], have = V.worlds[w];
    if (!have) {
      const c = { glass: shipCost(V, W.cost) }, need = D.RESEARCH.find(r => r.fx.world === W.research);
      add({ key: 'found', w, where: w, fam: 'lifters', name: `Found the ${W.name} colony`, cost: c,
        why: inAir(V, 'found', w) ? 'flying' : (f.world || 0) < W.research ? `needs ${need.name}` : D.ORDER.indexOf(w) > cities(V).length ? `settle ${D.WORLDS[D.ORDER[D.ORDER.indexOf(w) - 1]].name} first` : V.awake < W.people ? `needs ${fmtN(W.people)} people, ${fmtN(V.awake)} now` : st(c) });
      continue;
    }
    for (const i of [3, 2]) if (!have.lv[i]) { const c = { glass: shipCost(V, W.place) }, opener = W.wr[i === 3 ? 0 : 2][0];
      add({ key: 'open', w, i, where: w, fam: 'lifters', name: `Open the ${W.names[i]}`, cost: c, why: inAir(V, 'open', w) && V.flights.some(x => x.k === 'open' && x.w === w && x.i === i) ? 'flying' : !(have.canOpen || []).includes(i) ? `needs ${opener}` : st(c) }); }
    if (f.haul) { const n = haulCount(V), c = { glass: shipCost(V, D.SHIPS.hauler.cost * Math.pow(D.SHIPS.hauler.growth, n)) }, mine = V.haulers.filter(h => h.w === w).length + inAir(V, 'hauler', w);
      add({ key: 'hauler', w, where: w, fam: 'cargo', name: `Hauler for ${W.name}`, cost: c, why: mine >= D.SHIPS.hauler.perWorld ? 'MAX' : n >= haulMax(V) ? (V.L.beacon >= capOf(V, 'beacon') ? `needs ${capResearch(V, 'beacon') || 'a higher Beacon'}` : 'needs a higher Beacon') : st(c) }); }
  }
  if (V.dock >= 4 && V.stage < 6) { const why = partWhy(V), c = partCost(V); add({ key: 'part', where: 'perpetua', fam: 'lifters', name: `${D.PERPETUA[V.stage].name}: part ${Math.min(D.PERPETUA[V.stage].parts, partsUp(V) + 1)} of ${D.PERPETUA[V.stage].parts}`, cost: c, why: why[0] || padWhy || moneyWhy(V, c) }); }
  for (const p of D.INSIDE.order) if (V.stage >= D.INSIDE.after[p]) { const lv = V.inside[p] + inAir(V, 'inside') * 0 + V.flights.filter(x => x.k === 'inside' && x.p === p).length, mx = V.stage >= 6 ? D.INSIDE.levels : D.INSIDE.need, c = { glass: shipCost(V, D.INSIDE.cost * Math.pow(D.INSIDE.growth, lv) * (1 - (f.live || 0))) };
    add({ key: 'inside', p, where: 'perpetua', fam: 'lifters', name: `${p}, level ${lv + 1}`, cost: c, why: lv >= D.INSIDE.levels ? 'MAX' : lv >= mx ? 'level 5 opens when Heart and Engine is done' : st(c) }); }
  return L;
}
export function moneyWhy(V, c) {
  if (V.dev) return null;
  const r = rates(V);
  for (const k of ['glass', 'ring', 'fuel']) { const need = (c[k] || 0) - V.res[k]; if (need > 0.5) {
    const per = k === 'glass' ? r.glass : k === 'ring' ? r.ring : r.fuel;
    if (per <= 0) return `needs ${D.RES_NAME[k]}, from ${k === 'ring' ? 'Halcyon' : k === 'fuel' ? 'Umbra' : 'the Glassworks'}`;
    return `${fmtN(need)} more ${D.RES_NAME[k]}, about ${fmtMin(need / per * H)}`; } }
  return null;
}
export function launch(V, key, arg = {}) {
  const it = launchList(V).find(x => x.key === key && (x.w == null || x.w === arg.w) && (x.i == null || x.i === arg.i) && (x.p == null || x.p === arg.p));
  if (!it || it.why) return null;
  if (!pay(V, it.cost)) return null;
  const fl = { id: V.seq++, k: key, w: it.w, i: it.i, p: it.p, t0: V.clk, t1: V.clk + padMs(V), pad: true, name: it.name };
  if (key === 'ark') fl.piece = V.arkQ[0];
  if (key === 'part') fl.stage = V.stage;
  V.flights.push(fl); V.stats.launches++; V.stats.families[it.fam]++; note(V, 'launch ' + it.name);
  V.firstKinds = V.firstKinds || {}; fl.first = !V.firstKinds[key]; V.firstKinds[key] = 1;
  return fl;
}
function land(V, x) {
  const k = x.k;
  if (k === 'ark') { V.L[x.piece] = Math.max(V.L[x.piece], 1); V.arkQ = V.arkQ.filter(p => p !== x.piece); }
  else if (k === 'sleep') V.down = Math.min(D.START.sleepers, V.down + D.SHIPS.drop.sleepers);
  else if (k === 'scout') V.scouts++;
  else if (k === 'mirror') V.mirrors++;
  else if (k === 'dock') V.dock++;
  else if (k === 'found') V.worlds[x.w] = { lv: [1, 1, 0, 0], wr: 0, cap: D.PLACES.start, canOpen: [], out: 0, proof: null, foundedAt: V.clk };
  else if (k === 'open') V.worlds[x.w].lv[x.i] = Math.max(1, V.worlds[x.w].lv[x.i]);
  else if (k === 'hauler') V.haulers.push({ id: x.id, w: x.w, t0: V.clk, t1: V.clk + haulTripH(V, x.w) * H, waiting: false, trips: 0 });
  else if (k === 'part') { V.parts++; if (V.parts >= D.PERPETUA[V.stage].parts) { V.parts = 0; V.stage++; note(V, 'stage ' + V.stage); } }
  else if (k === 'inside') V.inside[x.p]++;
  V.landed = (V.landed || []).concat([{ k, name: x.name, at: V.clk }]).slice(-20);
}
// ---------------------------------------------------------------- Perpetua
export function partCost(V) {
  const P = D.PERPETUA[Math.min(V.stage, 5)], f = fx(V), up = partsUp(V), free = P.free || 0;
  if (up < free) return { glass: 0, ring: P.ring / P.parts, fuel: P.fuel / P.parts };
  return { glass: shipCost(V, P.glass / (P.parts - free)) * (1 - (f.part || 0)), ring: P.ring / P.parts, fuel: P.fuel / P.parts };
}
// everything the next part needs: [reason or null, list of {text, ok, go}]
export function partNeeds(V) {
  const s = Math.min(V.stage, 5), P = D.PERPETUA[s], f = fx(V), L = [];
  L.push({ text: P.dock === 5 ? 'Skydock: Great Yard' : 'Skydock: Slipway', ok: V.dock >= P.dock, go: 'skydock' });
  if (s >= 1) { const r = D.RESEARCH.find(q => q.fx.stage === s + 1); L.push({ text: `Research ${r.name}`, ok: (f.stage || 0) >= s + 1, go: 'research' }); }
  if (P.proof) L.push({ text: `${D.WORLDS[P.proof].proof.name} on ${D.WORLDS[P.proof].name}`, ok: !!(V.worlds[P.proof] && V.worlds[P.proof].proof === 'done'), go: P.proof, prog: proofProgress(V, P.proof) });
  if (s >= 2) L.push({ text: 'The glass down on Solace', ok: V.opened, go: 'sky' });
  return L;
}
export function partWhy(V) {
  if (V.stage >= 6) return ['finished'];
  const P = D.PERPETUA[V.stage], miss = partNeeds(V).find(n => !n.ok);
  if (miss) return [miss.text.startsWith('Research') ? `needs ${miss.text.slice(9)}` : `waiting for ${miss.text.replace(/^Skydock: /, 'the ')}`];
  if (partsUp(V) >= P.parts) return ['flying'];
  if (partsInAir(V) >= D.LANES[V.dock - 1]) return [`${D.LANES[V.dock - 1]} parts already in the air`];
  return [null];
}
// ---------------------------------------------------------------- proofs, the sky, expeditions, the cord
export function proofWhy(V, w) {
  const W = V.worlds[w], P = D.WORLDS[w].proof; if (!W) return 'not settled';
  if (W.proof === 'done') return 'done'; if (W.proof) return 'running';
  if (W.wr < 6) return `needs ${P.name} research`;
  if (rankOf(W) < 13) return `needs Colony rank, ${rankOf(W)} of 13 levels`;
  return moneyWhy(V, P);
}
export function proofProgress(V, w) { const W = V.worlds[w]; return W && W.proof && W.proof.t1 ? Math.min(1, (V.clk - W.proof.t0) / (W.proof.t1 - W.proof.t0)) : W && W.proof === 'done' ? 1 : 0; }
export function startProof(V, w) { if (proofWhy(V, w)) return false; if (!pay(V, D.WORLDS[w].proof)) return false; V.worlds[w].proof = { t0: V.clk, t1: V.clk + D.PROOF_HOURS * H }; note(V, 'proof ' + w); return true; }
export function bars(V) {
  const o = { warmth: Math.min(1, V.mirrors / D.SHIPS.mirror.max) };
  for (const k of ['seas', 'air', 'life']) o[k] = Math.min(1, V.bars[k] / D.BARS.need);
  return o;
}
export function barRate(V, k) {         // fraction a hour
  if (k === 'warmth') return 0; const w = D.BARS.from[k], W = V.worlds[w];
  if (!W || !W.lv[2] || !V.haulers.some(h => h.w === w)) return 0;
  return D.BARS.perHour * W.lv[2] * (1 + (fx(V).bars || 0)) / D.BARS.need;
}
export function skyStage(V) {
  if (V.opened) return 'Open sky'; if (V.down2) return 'Glass coming down';
  const b = bars(V), lo = Math.min(...Object.values(b));
  return lo >= 1 ? 'Ready to open' : lo >= 0.6 ? 'Green' : lo >= 0.25 ? 'Thaw' : 'Under glass';
}
export function glassDownWhy(V) {
  if (V.opened || V.down2) return V.opened ? 'done' : 'running';
  if (!fx(V).lift) return 'needs Glass Down';
  if (Math.min(...Object.values(bars(V))) < 1) return 'all four bars must be full';
  return null;
}
export function startGlassDown(V) { if (glassDownWhy(V)) return false; V.down2 = { t0: V.clk, t1: V.clk + D.BARS.glassDownHours * H }; note(V, 'glass down'); return true; }
export function expList(V) {
  return D.EXPEDITIONS.list.map(([w, name, line], i) => ({ i, w, name, line, done: V.exp.done.includes(i), open: w === 'solace' || !!V.worlds[w] }));
}
export function expWhy(V, i) {
  if (!fx(V).exp) return 'needs Field Trips'; if (V.exp.done.includes(i)) return 'done';
  if (V.exp.cur) return V.exp.cur.i === i ? 'out now' : 'one at a time';
  const e = D.EXPEDITIONS.list[i]; if (e[0] !== 'solace' && !V.worlds[e[0]]) return `${D.WORLDS[e[0]].name} not settled`;
  if (V.scouts < 1) return 'needs a Scout'; return null;
}
export function startExp(V, i) { if (expWhy(V, i)) return false; V.exp.cur = { i, t0: V.clk, t1: V.clk + D.EXPEDITIONS.hours * H }; note(V, 'expedition ' + i); return true; }
export function cordNeeds(V) {
  const p = aboardPct(V), f = fx(V);
  return [{ text: 'Heart and Engine finished', ok: V.stage >= 6, go: 'perpetua' }, ...D.INSIDE.keys.map(k => ({ text: `${k[0].toUpperCase() + k.slice(1)} aboard ${Math.round(p[k] * 100)}%`, ok: p[k] >= 1, go: 'aboard' })),
    { text: 'Research Closed Loops', ok: !!f.cord, go: 'research' }, { text: `${fmtN(D.PEOPLE.aboard + D.PEOPLE.staying)} people, ${fmtN(V.awake)} now`, ok: V.awake >= D.PEOPLE.aboard + D.PEOPLE.staying, go: 'city' }];
}
export function startCord(V) { if (V.cord || cordNeeds(V).some(n => !n.ok)) return false; V.cord = { t0: V.clk, t1: V.clk + D.CORD_HOURS * H }; note(V, 'cord'); return true; }
export const cordDone = V => !!(V.cord && V.clk >= V.cord.t1);
export function leaveWhy(V) { if (!cordDone(V)) return 'Cut the cord first'; if (!fx(V).charts) return 'needs Star Charts'; return V.left ? 'gone' : null; }
export function leave(V) { if (leaveWhy(V)) return false; V.left = V.clk; note(V, 'left'); return true; }
// ---------------------------------------------------------------- Haulers
export function sendHauler(V, id) { const h = V.haulers.find(x => x.id === id); if (!h || !h.waiting) return false; h.waiting = false; h.t0 = V.clk; h.t1 = V.clk + haulTripH(V, h.w) * H; return true; }
export function sendAll(V) { let n = 0; for (const h of V.haulers) if (h.waiting && sendHauler(V, h.id)) n++; return n; }
// ---------------------------------------------------------------- the trip
export const tripLeft = V => Math.max(0, V.trip.t0 + V.trip.dur - V.clk);
export const tripHour = V => (V.clk - V.trip.t0) / V.trip.dur * D.TRIP.hours;
export function surveyWhy(V, w) {
  const s = V.trip.surveys[w]; if (s && s.done) return 'done'; if (V.trip.cur) return V.trip.cur === w ? 'looking' : 'one at a time';
  if (tripHour(V) < D.TRIP.surveyFrom) return `from hour ${D.TRIP.surveyFrom}`; return null;
}
export function startSurvey(V, w) { if (surveyWhy(V, w)) return false; const d = V.trip.dur / D.TRIP.hours * D.TRIP.surveyHours; V.trip.surveys[w] = { t0: V.clk, t1: Math.min(V.clk + d, V.trip.t0 + V.trip.dur) }; V.trip.cur = w; return true; }
export function burnDue(V) { const h = tripHour(V); for (const b of D.TRIP.burns) if (h >= b - 0.5 && !V.trip.burns[b]) return b; return null; }
export function approveBurn(V, b) { if (V.trip.burns[b]) return false; V.trip.burns[b] = 'ok'; return true; }
export function pickSite(V, s) { if (V.arrived || !(V.trip.surveys.solace && V.trip.surveys.solace.done)) return false; V.trip.site = s; return true; }
// ---------------------------------------------------------------- weather
function weather(V, active) {
  const W = V.wx, t = V.clk, f = fx(V);
  if (W.cur && t >= W.cur.t1) { if (W.cur.k === 'dust') W.after = W.cur.t1 + 12 * H; W.cur = null; }
  if (W.cracks && t >= W.crackT) W.cracks = 0;
  if (W.cur || t - V.arrivedAt < D.WEATHER.free * H) return;
  const N = W.next;
  if (t >= N.light) { W.cur = { k: 'light', t0: t, t1: t + (4 + (f.watch ? 2 : 0)) * H }; N.light = t + rnd(V, ...D.WEATHER.light) * H; return; }
  if (t >= N.meteor) { W.cur = { k: 'meteor', t0: t, t1: t + 0.5 * H }; W.cracks = 3 + Math.floor(rnd(V, 0, 3.99)); W.crackT = t + 6 * H;
    if (V.worlds.halcyon) V.res.ring += rates(V).ring * 20 / 60 + 1; N.meteor = t + rnd(V, ...D.WEATHER.meteor) * H; return; }
  const green = Math.min(...Object.values(bars(V))) >= 0.6 || V.opened;
  if (t >= N.dust) { if (green) N.dust = Infinity; else if (active) { W.cur = { k: 'dust', t0: t, t1: t + 3 * H }; N.dust = t + rnd(V, ...D.WEATHER.dust) * H; } }
}
export function repairAll(V) { const W = V.wx; if (!W.cracks) return 0; const n = W.cracks, g = rates(V).glassSolace * 5 / 60 * n; V.res.glass += g; W.cracks = 0; return g; }
export function nextWeather(V) { const N = V.wx.next; if (!N) return null; const L = Object.entries(N).filter(([, t]) => isFinite(t)).sort((a, b) => a[1] - b[1]); return L.length ? { k: L[0][0], t: Math.max(L[0][1], V.arrivedAt + D.WEATHER.free * H) } : null; }
// ---------------------------------------------------------------- missions
const sumL = V => Object.values(V.L).reduce((a, b) => a + b, 0);
export function missionCheck(V, id) {
  const W = V.worlds, rk = w => W[w] ? rankOf(W[w]) : 0, pd = w => !!(W[w] && W[w].proof === 'done');
  switch (id) {
    case 'wake': return V.arrived; case 'dock': return V.arrived; case 'dome': return V.L.home > 0; case 'hearth': return V.L.hearth > 0;
    case 'g500': return (V.stats.glassMade || 0) >= 500; case 'harvest': return V.L.grow >= 2; case 'scout': return V.scouts >= 1; case 'p50': return V.awake >= 50;
    case 'alldown': return V.down >= 400; case 'pad2': return V.L.field >= 2; case 'p200': return V.awake >= 200; case 'g5k': return (V.stats.glassMade || 0) >= 5000;
    case 'hauler': return V.haulers.length >= 1; case 'exp1': return V.exp.done.length >= 1; case 'p400': return V.awake >= 400; case 'depot': return V.dock >= 2;
    case 'route': return !!fx(V).route && V.haulers.length > 0; case 'p600': return V.awake >= 600; case 'mir2': return V.mirrors >= 2; case 'h5': return V.haulers.length >= 5;
    case 'park5': return V.L.park >= 5; case 'fuelfarm': return V.dock >= 3; case 'worlds4': return cities(V).length >= 4; case 'p1500': return V.awake >= 1500; case 'slip': return V.dock >= 4;
    case 'mir10': return V.mirrors >= 10; case 'rain': return V.rained; case 'bars': return Math.min(...Object.values(bars(V))) >= 1; case 'down': return V.opened; case 'town': return V.town >= 1;
    case 'p2500': return V.awake >= 2500; case 'exp10': return V.exp.done.length >= 10; case 'yard': return V.dock >= 5;
    case 'st1': return V.stage >= 1; case 'st2': return V.stage >= 2; case 'st3': return V.stage >= 3; case 'inside1': return Object.values(V.inside).some(x => x > 0);
    case 'st4': return V.stage >= 4; case 'st5': return V.stage >= 5; case 'p10k': return V.awake >= 10000; case 'st6': return V.stage >= 6; case 'p45k': return V.awake >= 45000;
    case 'cord': return cordDone(V); case 'leave': return !!V.left;
    case 'f1': return !!W.fornax; case 'f2': return !!(W.fornax && W.fornax.lv[3]); case 'f3': return rk('fornax') >= 7; case 'f4': return V.mirrors >= 2; case 'f5': return rk('fornax') >= 13; case 'f6': return pd('fornax'); case 'f7': return rk('fornax') >= 18;
    case 'n1': return !!W.nerea; case 'n2': return !!(W.nerea && W.nerea.lv[3]); case 'n3': return !!(W.nerea && rates(V).world.nerea && rates(V).world.nerea.carried >= 1000); case 'n4': return !!(W.nerea && W.nerea.lv[2]); case 'n5': return rk('nerea') >= 13; case 'n6': return pd('nerea'); case 'n7': return rk('nerea') >= 18;
    case 'h1': return !!W.halcyon; case 'h2': return !!(W.halcyon && W.halcyon.lv[3]); case 'h3': return (V.stats.ringMade || 0) >= 5000; case 'h4': return !!(W.halcyon && W.halcyon.lv[2]); case 'h5c': return rk('halcyon') >= 13; case 'h6': return pd('halcyon'); case 'h7': return rk('halcyon') >= 18;
    case 'u1': return !!W.umbra; case 'u2': return !!(W.umbra && W.umbra.lv[3]); case 'u3': return (V.stats.fuelMade || 0) >= 500; case 'u4': return !!(W.umbra && W.umbra.lv[2]); case 'u5': return rk('umbra') >= 13; case 'u6': return pd('umbra'); case 'u7': return rk('umbra') >= 18;
  }
  return false;
}
export function missionProgress(V, id) {
  const p = { g500: [V.stats.glassMade, 500], g5k: [V.stats.glassMade, 5000], p50: [V.awake, 50], p200: [V.awake, 200], p400: [V.awake, 400], p600: [V.awake, 600], p1500: [V.awake, 1500], p2500: [V.awake, 2500], p10k: [V.awake, 1e4], p45k: [V.awake, 45000],
    alldown: [V.down, 400], h5: [V.haulers.length, 5], park5: [V.L.park, 5], worlds4: [cities(V).length, 4], mir10: [V.mirrors, 10], mir2: [V.mirrors, 2], exp10: [V.exp.done.length, 10], h3: [V.stats.ringMade, 5000], u3: [V.stats.fuelMade, 500] }[id];
  return p ? Math.min(1, (p[0] || 0) / p[1]) : null;
}
export function missionReward(V, id) {
  const r = rates(V), h = D.BIG_MISSIONS.has(id) ? 1 : 0.5, g = D.MISSIONS.find(m => m[0] === id)[1];
  const sci = D.ORDER.includes(g) || ['scout', 'exp1', 'exp10'].includes(id);
  return sci ? { science: Math.max(30, Math.round(r.science * h)) } : { glass: Math.max(50, Math.round(r.glass * h)) };
}
// the three on show: the next main one (suggested) and up to two from the worlds
export function missionsShown(V) {
  const open = D.MISSIONS.filter(m => !V.missions[m[0]]);
  const main = open.find(m => !D.ORDER.includes(m[1]));
  const worlds = open.filter(m => D.ORDER.includes(m[1]) && (m[0].endsWith('1') || V.worlds[m[1]])).filter((m, i, a) => a.findIndex(x => x[1] === m[1]) === i).slice(0, 2);
  return [main, ...worlds].filter(Boolean);
}
function missions(V, out) {
  for (const [id] of D.MISSIONS) if (!V.missions[id] && missionCheck(V, id)) {
    const rw = missionReward(V, id); V.missions[id] = V.clk; for (const k in rw) V.res[k] += rw[k];
    out.push({ ev: 'mission', id, reward: rw });
  }
}
// ---------------------------------------------------------------- the clock
// advance the game by dt ms. active: the app is open (production never stops); otherwise it stops when storage is full
export function tick(V, dt, active = true) {
  const out = [];
  if (!(dt > 0)) return out;
  const end = V.clk + dt;
  // step through timers in order so nothing is applied late
  while (V.clk < end) {
    const t = V.clk, nextT = Math.min(end, nextEvent(V, end));
    step(V, nextT - t, active, out);
    V.clk = nextT; events(V, out, active);
  }
  return out;
}
function nextEvent(V, end) {
  let n = end;
  for (const x of V.flights) if (x.t1 < n) n = x.t1;
  for (const h of V.haulers) if (!h.waiting && h.t1 < n) n = h.t1;
  return Math.max(V.clk + 1, Math.min(n, V.clk + 10 * M));        // (at most 10 minutes a step, so growth stays smooth)
}
function step(V, dt, active, out) {
  if (!V.arrived) return;
  const dtH = dt / H; if (active) V.since = 0; else V.since += dtH;
  const live = Math.max(0, Math.min(dtH, holdHours(V) - (V.since - dtH)));
  const r = rates(V);
  if (live > 0) {
    V.res.glass += r.glass * live; V.res.science += r.science * live; V.res.ring += r.ring * live; V.res.fuel += r.fuel * live;
    V.stats.glassMade = (V.stats.glassMade || 0) + r.glass * live; V.stats.ringMade = (V.stats.ringMade || 0) + r.ring * live; V.stats.fuelMade = (V.stats.fuelMade || 0) + r.fuel * live;
    if (!active) V.awayGot = V.awayGot || null;
  }
  const g = growthPerHour(V);
  if (g > 0) { const room = Math.min(homes(V), r.food, r.water, V.awake < D.START.sleepers ? V.down : 1e12); V.awake = Math.min(room, V.awake + g * dtH); }
  for (const k of ['seas', 'air', 'life']) V.bars[k] = Math.min(D.BARS.need, V.bars[k] + barRate(V, k) * D.BARS.need * dtH);
}
function events(V, out, active) {
  const t = V.clk;
  // the trip
  if (!V.arrived) {
    const s = V.trip.cur && V.trip.surveys[V.trip.cur]; if (s && t >= s.t1) { s.done = true; V.trip.cur = null; out.push({ ev: 'survey' }); }
    for (const b of D.TRIP.burns) if (!V.trip.burns[b] && tripHour(V) >= b + 0.5) V.trip.burns[b] = 'auto';
    if (t >= V.trip.t0 + V.trip.dur) { arrive(V); out.push({ ev: 'arrive' }); }
    return;
  }
  for (const x of V.flights.slice()) if (t >= x.t1) { V.flights.splice(V.flights.indexOf(x), 1); land(V, x); out.push({ ev: 'landed', k: x.k, name: x.name }); }
  for (const h of V.haulers) if (!h.waiting && t >= h.t1) { h.trips++; if (fx(V).route) { h.t0 = t; h.t1 = t + haulTripH(V, h.w) * H; } else { h.waiting = true; out.push({ ev: 'haulhome', w: h.w }); } }
  for (const w of cities(V)) { const W = V.worlds[w]; if (W.proof && W.proof.t1 && t >= W.proof.t1) { W.proof = 'done'; out.push({ ev: 'proof', w }); } }
  if (V.exp.cur && t >= V.exp.cur.t1) { V.exp.done.push(V.exp.cur.i); out.push({ ev: 'exp', i: V.exp.cur.i }); V.exp.cur = null; }
  if (V.down2 && t >= V.down2.t1) { V.down2 = null; V.opened = true; out.push({ ev: 'opened' }); }
  if (!V.rained && V.bars.seas >= D.BARS.need / 2 && V.bars.life >= D.BARS.need / 2) { V.rained = true; out.push({ ev: 'rain' }); }
  weather(V, active);
  // Parts Line: while you're away, half the pads keep lifting Perpetua parts while there is glass
  if (!active && fx(V).line) for (let n = 0; n < 4 && padsBusy(V) < Math.floor(V.L.field / 2); n++) if (!launch(V, 'part')) break;
  missions(V, out);
}
// ---------------------------------------------------------------- formatting shared with the UI
export function fmtN(n) { n = Math.floor(n || 0); if (Math.abs(n) < 1e4) return n.toLocaleString('en-US'); if (Math.abs(n) < 1e6) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K'; return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M'; }
export function fmtMin(ms) { const m = Math.ceil(ms / M); if (m < 60) return `${Math.max(1, m)} min`; const h = Math.floor(m / 60); if (h < 48) return m % 60 && h < 10 ? `${h} h ${m % 60} min` : `${h} h`; return `${Math.round(h / 24)} days`; }
// ---------------------------------------------------------------- the save
export function repair(V) {
  const f = newGame(V.stats && V.stats.sol || {}, V.wall || Date.now());
  for (const k of Object.keys(f)) if (V[k] === undefined || (typeof f[k] === 'object' && f[k] !== null && (typeof V[k] !== 'object' || V[k] === null) && k !== 'trip')) V[k] = f[k];
  for (const k of ['res', 'L', 'bars', 'stats', 'settings', 'exp', 'wx', 'trip', 'inside']) V[k] = Object.assign({}, f[k], V[k]);
  for (const k in V.res) if (!isFinite(V.res[k]) || V.res[k] < 0) V.res[k] = 0;
  for (const k in V.L) V.L[k] = Math.max(0, Math.min(D.BUILD[k] ? D.BUILD[k].max : 20, Math.floor(V.L[k]) || 0));
  if (!isFinite(V.clk) || V.clk < 0) V.clk = 0; if (!isFinite(V.awake)) V.awake = 0;
  if (!Array.isArray(V.flights)) V.flights = []; V.flights = V.flights.filter(x => x && isFinite(x.t1));
  if (!Array.isArray(V.haulers)) V.haulers = []; V.haulers = V.haulers.filter(h => h && D.WORLDS[h.w]);
  if (!Array.isArray(V.arkQ)) V.arkQ = []; if (!Array.isArray(V.exp.done)) V.exp.done = [];
  for (const w in V.worlds) { const W = V.worlds[w]; if (!D.WORLDS[w] || !W || !Array.isArray(W.lv)) { delete V.worlds[w]; continue; } W.lv = [0, 1, 2, 3].map(i => Math.max(0, Math.min(5, W.lv[i] | 0))); if (!Array.isArray(W.canOpen)) W.canOpen = []; }
  V.stage = Math.max(0, Math.min(6, V.stage | 0)); V.dock = Math.max(1, Math.min(5, V.dock | 0));
  delete V._fx; touch(V);
  return V;
}
