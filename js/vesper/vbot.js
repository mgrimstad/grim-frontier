// A sensible player, for the playtime bot (tools/test/vbot.mjs) and the Developer jump points. Plays through vsim.js's
// own actions, so it can only do what a player can. opts: { noExp, noCommons, fewHaulers }
import * as D from './vdata.js';
import * as S from './vsim.js';
export const PROFILES = {      // [first day sessions], [daily sessions]: [hour, minutes]
  hooked: [[[16, 60], [20, 60]], [[7, 10], [9, 8], [11, 8], [12.5, 15], [15, 8], [17.5, 10], [20, 30], [22.5, 15]]],
  regular: [[[18, 50], [21.5, 20]], [[7.5, 8], [10.5, 6], [12.5, 12], [18, 10], [21.5, 20]]],
  casual: [[[19, 35]], [[8, 6], [12.5, 8], [21, 12]]],
  twice: [[[19, 30]], [[8, 10], [20, 15]]],
  once: [[[19, 30]], [[20, 15]]],
};
// one decision; returns true if it did something
export function act(V, o = {}) {
  const f = S.fx(V), r = S.rates(V);
  if (S.sendAll(V)) return true;
  // research: first open one in list order that can be paid for
  for (const q of D.RESEARCH) if (!V.tech[q.id] && !S.resWhy(V, q)) { if (V.res.science >= S.resPrice(V, q)) return S.buyResearch(V, q.id); break; }
  if (!o.noExp && !V.exp.cur) for (const e of S.expList(V)) if (!S.expWhy(V, e.i)) return S.startExp(V, e.i);
  for (const w of S.founded(V)) {
    if (V.worlds[w].wr < 6 && V.res.science >= S.worldResPrice(V, w)) return S.buyWorldResearch(V, w);
    if (!S.proofWhy(V, w)) return S.startProof(V, w);
  }
  if (!S.glassDownWhy(V)) return S.startGlassDown(V);
  if (!V.cord && S.startCord(V)) return true;
  if (S.cordDone(V) && !V.left && S.leave(V)) return true;
  const L = S.launchList(V), ok = k => L.filter(x => x.key === k && !x.why);
  if (S.padFree(V)) {
    if (ok('ark').length) return !!S.launch(V, 'ark');
    if (ok('sleep').length && V.down - V.awake < 20 && S.homes(V) > V.awake) return !!S.launch(V, 'sleep');
    if (ok('scout').length) return !!S.launch(V, 'scout');
    if (ok('dock').length && V.flights.filter(x => x.pad).length < V.L.field) return !!S.launch(V, 'dock');
    const fd = ok('found')[0]; if (fd) return !!S.launch(V, 'found', { w: fd.w });
    const op = ok('open')[0]; if (op) return !!S.launch(V, 'open', { w: op.w, i: op.i });
    if (ok('mirror').length) return !!S.launch(V, 'mirror');
    if (ok('part').length) return !!S.launch(V, 'part');
  }
  if (f.haul) {
    const need = S.founded(V).filter(w => { const x = r.world[w]; const mine = V.haulers.filter(h => h.w === w).length; return x && x.carried < x.made * 0.97 && mine < (o.fewHaulers ? 1 : 3); });
    if (need.length) { const w = need.sort((a, b) => V.haulers.filter(h => h.w === a).length - V.haulers.filter(h => h.w === b).length)[0];
      if (L.find(x => x.key === 'hauler' && x.w === w && !x.why)) return !!S.launch(V, 'hauler', { w }); }
  }
  // save up for something big and close
  let tgt = 0; const fd = L.find(x => x.key === 'found' && x.why && /more glass/.test(x.why)); if (fd) tgt = fd.cost.glass;
  else { const p = L.find(x => x.key === 'part' && (!x.why || /more glass/.test(x.why))); if (p) tgt = p.cost.glass; }
  const save = tgt && (tgt - V.res.glass) / Math.max(1, r.glass) < 8;
  const opts = [], ppl = V.awake, homes = S.homes(V);
  for (const k of D.BUILD_ORDER) {
    if (V.L[k] >= S.capOf(V, k) || (k === 'home' && !V.L.home) || (o.noCommons && (k === 'park' || k === 'work'))) continue;
    const pw = r.power, need = L.some(x => x.key === 'hauler' && x.why && /Beacon/.test(x.why));
    const w = { home: homes - ppl < 25 ? 2.2 : 0.5, grow: r.food < ppl * 1.15 + 8 ? 3 : 0.4, cist: r.water < ppl * 1.15 + 8 ? 3 : 0.6,
      hearth: pw.make < (D.BUILD.glass.power * (V.L.glass + 1) + D.BUILD.grow.power * (V.L.grow + 1) + 2 * V.L.cist + 2) * (1 - (f.power || 0)) ? 3 : 0.2,
      glass: 1.5, park: 0.9, work: 0.6, field: 4, beacon: need ? 2.5 : 0.4 }[k];
    const c = S.buildCost(V, k); opts.push([c / w, c, () => S.build(V, k)]);
  }
  for (const w of S.founded(V)) for (let i = 0; i < 4; i++) { const W = V.worlds[w]; if (!W.lv[i] || W.lv[i] >= S.placeMax(V, w)) continue;
    const c = S.placeCost(V, w, i); if (V.res.ring >= c.ring) opts.push([c.glass / [1, 1.4, 1.5, 0.8][i], c.glass, () => S.buildPlace(V, w, i)]); }
  if (f.town && V.opened && V.town < D.NEW_TOWN.levels) { const c = S.townCost(V); opts.push([c / (homes - ppl < 400 ? 2 : 0.5), c, () => S.buildTown(V)]); }
  if (S.padFree(V)) for (const x of L) if (x.key === 'inside' && !x.why) opts.push([x.cost.glass / 1.2, x.cost.glass, () => !!S.launch(V, 'inside', { p: x.p })]);
  opts.sort((a, b) => a[0] - b[0]);
  for (const [, c, fn] of opts.slice(0, 5)) if (V.res.glass >= c && !(save && c > 0.25 * tgt)) return fn();
  return false;
}
// play from wherever V is until the test says stop (or maxDays). sessions: a profile; returns milestones in days
export function play(V, prof = 'regular', o = {}, maxDays = 60, until = null) {
  const [first, daily] = PROFILES[prof], DT = 0.1 * 3.6e6, H = 3.6e6;
  const t0 = V.clk, mile = {}, log = []; let quiet = 0, lastDid = t0, gap = 0, gapAt = 0, things = [];
  const dayOf = t => (t - t0) / 864e5;
  const mark = (k) => { if (!(k in mile)) mile[k] = +dayOf(V.clk).toFixed(1); };
  const startH = first[0][0];
  while (V.clk - t0 < maxDays * 864e5) {
    const h = (startH + (V.clk - t0) / H) % 24, ses = V.clk - t0 < (24 - startH) * H ? first : daily;
    const on = ses.some(([a, m]) => h >= a && h < a + m / 60 + 0.05);
    const out = S.tick(V, DT, on);
    for (const e of out) if (e.ev === 'mission') mark('m:' + e.id);
    if (on) { for (let i = 0; i < 300; i++) { if (!act(V, o)) break; const d = Math.floor(dayOf(V.clk)); things[d] = (things[d] || 0) + 1; if (!V.cord && V.clk - lastDid > gap) { gap = V.clk - lastDid; gapAt = dayOf(lastDid); } lastDid = V.clk; } }
    for (const w of D.ORDER) if (V.worlds[w]) mark(w);
    for (const w of D.ORDER) if (V.worlds[w] && V.worlds[w].proof === 'done') mark('proof ' + w);
    if (V.dock >= 4) mark('Slipway'); if (V.opened) mark('open sky'); for (let s = 1; s <= V.stage; s++) mark(D.PERPETUA[s - 1].name);
    if (V.cord) mark('cord'); if (V.left) { mark('LEAVE'); break; }
    if (until && until(V)) break;
  }
  return { mile, days: mile.LEAVE, launches: V.stats.launches, gapDays: +(gap / 864e5).toFixed(2), gapAt: +gapAt.toFixed(1), things, tech: S.techCount(V) + S.founded(V).reduce((n, w) => n + V.worlds[w].wr, 0), people: Math.floor(V.awake) };
}
// Developer jump points: a game played by the bot up to the point, at normal costs
export const JUMPS = [
  ['arrival', 'Arrival', V => true],
  ['worlds', 'Four worlds', V => S.founded(V).length >= 4],
  ['sky', 'Open sky', V => V.opened],
  ['perpetua', 'Perpetua', V => V.dock >= 4 && V.stage >= 1],
  ['last', 'Last stage', V => V.stage >= 5],
];
export function jump(id, carry, wall) {
  const V = S.newGame(carry, wall); V.trip.dur = 1; S.tick(V, 2, true);
  const J = JUMPS.find(j => j[0] === id); if (id !== 'arrival') play(V, 'hooked', {}, 60, J[2]);
  V.wall = wall; return V;
}
