// v7 colonies: flat, clean, and planned like a real surface outpost. Each world has its own module set and its own
// power and industry, laid out the way NASA / ESA base studies do it: the reactor a few hundred metres out behind a
// berm with a cable run back; the pressurised core (hub, habs, lab, greenhouse) joined by tunnels; industry downwind;
// the landing pad well clear behind a blast wall, with the program's Cargo Freighter (the same ship as the launch
// complex) standing on it. Rovers, light masts, cable trays, tracks and containers make it lived in, not dirty.
import { C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, block, truss, radiator, dish, navLight, windows, stencil, stripe, pipe, cable, hash, night, bell, mark, solarArray, style, time, vapor, person, route, growRack } from '../kit.js';
import * as LA from '../../js/launchers.js';
import { WORLD2 } from './colony.js';

// module footprints (m). Pressurised modules are joined by tunnels; 'yard' modules stand apart with a gap.
const W7 = { tube: 20, drone: 10, hub: 16, hab: 13, habx: 12, tower: 9, lab: 11, farm: 16, garage: 14, mine: 15, ice: 12, he3: 15, isru: 15, foundry: 16, store: 11, comms: 7 };
const PRESS = new Set(['tube', 'hub', 'hab', 'habx', 'tower', 'lab', 'farm', 'garage']);
export const COLONY7 = {
  selene: { core: ['garage', 'hab', 'hub', 'habx', 'lab', 'tower'], yard: ['ice', 'he3', 'store', 'comms'], power: 'reactor', name: 'SELENE BASE' },
  rubra: { core: ['garage', 'farm', 'hab', 'hub', 'tower', 'lab', 'farm'], yard: ['isru', 'mine', 'store', 'comms'], power: 'solar', name: 'RUBRA COLONY' },
  ignis: { core: ['garage', 'hab', 'hub', 'lab'], yard: ['foundry', 'mine', 'he3', 'comms'], power: 'reactor', name: 'IGNIS FOUNDRY' },
};
// v10: each world gets its own kit and its own landscape. Selene: a polar base under a black sky with Terra hanging
// low, crater rims, knife-edge shadows from a sun on the horizon, ice dug from a shadowed crater. Rubra: a salmon sky,
// layered mesas, dust devils on the plain, a survey helicopter flying its loops. Ignis: a hot, young volcanic world;
// the crew live in a sealed lava tube, glowing fissures on the plain, an umbrella plume from a far vent.
export const COLONY10 = {
  selene: { core: ['garage', 'hab', 'hub', 'habx', 'lab', 'tower'], yard: ['ice', 'he3', 'store', 'comms'], power: 'reactor', name: 'SELENE BASE' },
  rubra: { core: ['garage', 'farm', 'hab', 'hub', 'tower', 'lab', 'farm'], yard: ['isru', 'mine', 'drone', 'store', 'comms'], power: 'solar', name: 'RUBRA COLONY' },
  ignis: { core: ['tube', 'garage', 'hub', 'lab'], yard: ['foundry', 'mine', 'he3', 'comms'], power: 'reactor', name: 'IGNIS FOUNDRY' },
};
const H10 = { tube: 9, drone: 2, hub: 10, hab: 6, habx: 8, tower: 13, lab: 6, farm: 5, garage: 5, ice: 9, he3: 5, isru: 9, mine: 6, foundry: 12, store: 4, comms: 18, reactor: 10, solar: 3 };
export function colonyLayout7(world) {
  const S = (style() >= 10 ? COLONY10 : COLONY7)[world] || COLONY7.selene, out = [];
  let x = 0;
  const power = S.power === 'reactor' ? 16 : 30;            // reactor field or solar field on the far left
  out.push({ m: S.power, x: x + power / 2, w: power }); x += power + 10;
  S.core.forEach((m, i) => { const w = W7[m]; out.push({ m, x: x + w / 2, w, press: true }); x += w + 3.5; });
  x += 6;
  S.yard.forEach(m => { const w = W7[m]; out.push({ m, x: x + w / 2, w }); x += w + 5; });
  const pad = { x: x + 14, w: 24 }; x += 28;
  return { mods: out, pad, width: x };
}
export function drawColony7(ctx, world, k, t) {
  if (style() >= 10) return drawColony10(ctx, world, k, t);
  const Wd = WORLD2[world] || WORLD2.selene, S = COLONY7[world] || COLONY7.selene, L = colonyLayout7(world), x0 = -L.width / 2;
  const span0 = x0 - 40, span1 = x0 + L.width + 40;
  // two far ridges for depth, the farther one paler
  for (const [far, a, h] of [[1, 0.35, 6], [0, 0.6, 3]]) {
    ctx.fillStyle = rgba(mix(Wd.berm, [46, 50, 58], far ? 0.7 : 0.5), a); ctx.beginPath(); ctx.moveTo(span0 * k, 0);
    for (let x = span0; x <= span1; x += 3) ctx.lineTo(x * k, (-h - Math.sin(x * (far ? 0.021 : 0.05) + far * 3) * h * 0.5 - Math.sin(x * 0.13 + far) * h * 0.18) * k);
    ctx.lineTo(span1 * k, 0); ctx.closePath(); ctx.fill();
  }
  if (world === 'ignis') {                                  // a distant volcanic vent with a faint glow
    const vx = x0 + L.width * 0.3; ctx.fillStyle = rgba(mix(Wd.berm, [46, 50, 58], 0.72), 0.5); ctx.beginPath(); ctx.moveTo((vx - 22) * k, 0); ctx.lineTo((vx - 3) * k, -11 * k); ctx.lineTo((vx + 3) * k, -11 * k); ctx.lineTo((vx + 25) * k, 0); ctx.fill();
    const gl = ctx.createRadialGradient(vx * k, -11 * k, 0, vx * k, -11 * k, 6 * k); gl.addColorStop(0, 'rgba(255,120,50,0.3)'); gl.addColorStop(1, 'rgba(255,120,50,0)'); ctx.fillStyle = gl; ctx.fillRect((vx - 6) * k, -17 * k, 12 * k, 8 * k);
  }
  // ground: lit lip, a darker band, scattered rocks, graded (smoothed) strip under the base
  const g = ctx.createLinearGradient(0, 0, 0, 7 * k); g.addColorStop(0, rgba(shade(Wd.ground, 1.1))); g.addColorStop(0.15, rgba(Wd.ground)); g.addColorStop(1, rgba(shade(Wd.ground, 0.55)));
  ctx.fillStyle = g; ctx.fillRect(span0 * k, 0, (span1 - span0) * k, 7 * k);
  ctx.fillStyle = rgba(shade(Wd.dust, 1.05), 0.55); ctx.fillRect(span0 * k, 0, (span1 - span0) * k, lw(k, 0.15));
  ctx.fillStyle = rgba(shade(Wd.ground, 1.18), 0.5); ctx.fillRect((x0 + 10) * k, 0, (L.width - 10) * k, lw(k, 0.35));
  if (detail(k) > 0.05) for (let i = 0; i < 70; i++) { const rx = span0 + 4 + hash(i * 3 + 1) * (span1 - span0 - 8), rs = 0.2 + Math.pow(hash(i * 7), 2) * 1.3; ctx.fillStyle = rgba(shade(Wd.berm, 0.6 + hash(i) * 0.5)); ctx.beginPath(); ctx.ellipse(rx * k, 0.05 * k, rs * k, rs * 0.5 * k, 0, Math.PI, 0); ctx.fill(); }
  // tunnels between neighbouring pressurised modules
  const mods = L.mods.map(p => ({ ...p, X: x0 + p.x }));
  mods.forEach((p, i) => { const a = mods[i - 1]; if (!a || !p.press || !a.press) return; const xa = a.X + a.w / 2 - 0.5, xb = p.X - p.w / 2 + 0.5;
    cylH(ctx, xa, -1.15, xb - xa, 1.9, shade(C.bone, 0.9), k, {}); ctx.fillStyle = rgba(C.graphite); for (const xx of [xa, xb - 0.25]) ctx.fillRect(xx * k, -2.15 * k, 0.25 * k, 2 * k); });
  // a cable tray from the power field to the hub, and rover tracks across the yard
  const hubX = mods.find(p => p.m === 'hub').X, pw = mods[0];
  ctx.fillStyle = rgba(C.graphite); for (let x = pw.X + pw.w / 2; x < hubX; x += 3) ctx.fillRect(x * k, -0.35 * k, lw(k, 0.12), 0.35 * k);
  ctx.fillStyle = rgba(shade(C.graphite, 1.2)); ctx.fillRect((pw.X + pw.w / 2) * k, -0.38 * k, (hubX - pw.X - pw.w / 2) * k, lw(k, 0.1));
  if (detail(k) > 0.2) { ctx.fillStyle = rgba(shade(Wd.ground, 0.78), 0.8); ctx.fillRect((x0 + 10) * k, 0.35 * k, (L.width - 6) * k, lw(k, 0.12)); ctx.fillRect((x0 + 10) * k, 0.75 * k, (L.width - 6) * k, lw(k, 0.12)); }
  if (world === 'selene') for (const dx of [2.5, 5.5, 8.5]) solarTower(ctx, pw.X + pw.w / 2 + dx - 1.5, k);   // polar sun: vertical masts
  // modules
  mods.forEach((p, i) => { ctx.save(); ctx.translate(p.X * k, 0); (M7[p.m] || M7.lab)(ctx, p.w, k, t, Wd, i, world, S); ctx.restore(); });
  // light masts between groups
  for (const x of [mods[1].X - mods[1].w / 2 - 5, hubX + 2, mods[mods.length - 1].X + mods[mods.length - 1].w / 2 + 3]) lightMast(ctx, x, k, t);
  // the landing pad, well clear, with a blast wall toward the base and the Cargo Freighter on it
  pad(ctx, x0 + L.pad.x, k, t, Wd);
  // a pressurised rover heading out along the tracks
  const yard0 = mods.find(p => !p.press && p !== mods[0]); rover(ctx, yard0.X - yard0.w / 2 - 4.5 + (style() >= 9 ? 0 : (t * 0.4) % 3), k, t, 1);
  if (style() >= 9) {
    // v9: a cargo run. The rover drives out to the freighter, the loader swings a crate onto its roof, it drives it back
    // to the garage and the crate goes inside. A two-person EVA walks out to the comms tower, works, walks back.
    const T = time(), gar = mods.find(p => p.m === 'garage'), gx = gar.X + gar.w / 2 + 2.5, px = x0 + L.pad.x - 5.5;
    const r = route(T, [{ x: gx, wait: 4 }, { x: px, wait: 6 }], 2.4);
    if (r.at < 0) for (let i = 0; i < 4; i++) { const ph = (T * 1.2 + i * 0.25) % 1, dx = r.x - r.dir * (3 + ph * 4); const g = ctx.createRadialGradient(dx * k, -0.6 * k, 0, dx * k, -0.6 * k, (0.6 + ph * 1.4) * k); g.addColorStop(0, rgba(Wd.dust, 0.35 * (1 - ph))); g.addColorStop(1, rgba(Wd.dust, 0)); ctx.fillStyle = g; ctx.fillRect((dx - 2) * k, -2.6 * k, 4 * k, 4 * k); }
    rover(ctx, r.x, k, t, r.dir);
    const fx = x0 + L.pad.x, onRoof = [r.x, -3.6], atShip = [fx + 1.5, -4.2];
    let crate = null;
    if (r.at === 1) { const f = Math.min(1, Math.max(0, (r.u - 0.15) / 0.6)), e = f * f * (3 - 2 * f); crate = f <= 0 ? atShip : [atShip[0] + (onRoof[0] - atShip[0]) * e, atShip[1] + (onRoof[1] - atShip[1]) * e - Math.sin(e * Math.PI) * 2.5]; }
    else if (r.at === 0) { crate = r.u < 0.5 ? [r.x - r.u * 3, -3.6 + r.u * 2] : null; }
    else if (r.leg === 1) crate = onRoof;
    if (crate) { ctx.fillStyle = rgba(C.bone); ctx.fillRect((crate[0] - 0.7) * k, (crate[1] - 0.6) * k, 1.4 * k, 1.2 * k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((crate[0] - 0.7) * k, (crate[1] - 0.15) * k, 1.4 * k, Math.max(0.6, 0.12 * k));
      if (r.at === 1) { ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo((fx + 4.9) * k, -5.1 * k); ctx.lineTo(crate[0] * k, (crate[1] - 0.6) * k); ctx.stroke(); } }
    const hub = mods.find(p => p.m === 'hub'), cm = mods.find(p => p.m === 'comms') || hub, a0 = hub.X + hub.w * 0.4 + 1.5, a1 = cm.X - 1.5;
    for (let i = 0; i < 2; i++) { const e = route(T, [{ x: a0, wait: 5 }, { x: a1 - i * 1.4, wait: 7 }], 1.4, i * 0.8); person(ctx, e.x, k, true, e.dir, e.at === 1); }
    for (const p of mods) { if (p.m === 'isru') vapor(ctx, p.X + p.w / 2 - 0.8, -10.4, k, 0.7, 3, 0.8, 4); if (p.m === 'foundry') vapor(ctx, p.X + 1.4, -12, k, 1, 5, 0.6, 5); }
  } else if (style() >= 8) {
    // v8: crews out on EVA, a second rover running to the pad and back with a dust plume, vents breathing
    const T = time(), p0 = x0 + L.pad.x - 24, p1 = mods.find(p => p.m === 'hub').X + 10, span = p0 - p1, u = (T * 1.6) % (span * 2), rx = u < span ? p1 + u : p0 - (u - span), dir = u < span ? 1 : -1;
    for (let i = 0; i < 4; i++) { const ph = (T * 1.2 + i * 0.25) % 1, dx = rx - dir * (3 + ph * 4); const g = ctx.createRadialGradient(dx * k, -0.6 * k, 0, dx * k, -0.6 * k, (0.6 + ph * 1.4) * k); g.addColorStop(0, rgba(Wd.dust, 0.35 * (1 - ph))); g.addColorStop(1, rgba(Wd.dust, 0)); ctx.fillStyle = g; ctx.fillRect((dx - 2) * k, -2.6 * k, 4 * k, 4 * k); }
    rover(ctx, rx, k, t, dir);
    const hub = mods.find(p => p.m === 'hub'); for (let i = 0; i < 2; i++) { const w = (T * 0.5 + i * 3) % 8; person(ctx, hub.X + hub.w / 2 + 1 + (w < 4 ? w : 8 - w) + i * 1.5, k, true, w < 4 ? 1 : -1); }
    person(ctx, x0 + L.pad.x + 6 + Math.sin(T * 0.3) * 1.5, k, true, Math.cos(T * 0.3) > 0 ? 1 : -1);
    for (const p of mods) { if (p.m === 'isru') vapor(ctx, p.X + p.w / 2 - 0.8, -10.4, k, 0.7, 3, 0.8, 4); if (p.m === 'foundry') vapor(ctx, p.X + 1.4, -12, k, 1, 5, 0.6, 5); if (p.m === 'mine' && world === 'rubra') vapor(ctx, p.X + p.w / 2 - 2.2, -6.6, k, 0.5, 8, 0.6, 3); }
  }
}

// ---------------------------------------------------------------- shared props
function skids(ctx, w, k) { ctx.fillStyle = rgba(C.steelD); for (const s of [-1, 1]) { ctx.fillRect((s * w * 0.32 - 0.25) * k, -1.1 * k, 0.5 * k, 1.1 * k); ctx.fillRect((s * w * 0.32 - 0.8) * k, -0.2 * k, 1.6 * k, 0.2 * k); } }
function lightMast(ctx, x, k, t) {
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.12) * k, -9 * k, 0.24 * k, 9 * k); ctx.fillRect((x - 0.9) * k, -9.2 * k, 1.8 * k, 0.35 * k);
  if (night() > 0.3) { const gl = ctx.createRadialGradient(x * k, -8.8 * k, 0, x * k, -8.8 * k, 5 * k); gl.addColorStop(0, 'rgba(255,236,200,0.35)'); gl.addColorStop(1, 'rgba(255,236,200,0)'); ctx.fillStyle = gl; ctx.fillRect((x - 5) * k, -13.8 * k, 10 * k, 10 * k); }
  ctx.fillStyle = night() > 0.3 ? 'rgba(255,240,210,0.95)' : rgba(C.glass); ctx.fillRect((x - 0.8) * k, -8.85 * k, 1.6 * k, Math.max(1, 0.12 * k));
}
function rover(ctx, x, k, t, dir = 1) {
  // a pressurised rover: a cab with a big window, six wheels on a bogie, a mast with a light
  ctx.save(); ctx.translate(x * k, 0); ctx.scale(dir, 1);
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-2.6 * k, -1.3 * k, 5.2 * k, 0.35 * k);
  for (const wx of [-2, 0, 2]) { ctx.fillStyle = rgba(C.carbon); ctx.beginPath(); ctx.arc(wx * k, -0.55 * k, 0.55 * k, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = rgba(C.steel); ctx.beginPath(); ctx.arc(wx * k, -0.55 * k, 0.2 * k, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(-2.7 * k, -1.3 * k); ctx.lineTo(-2.7 * k, -3 * k); ctx.lineTo(1.6 * k, -3 * k); ctx.lineTo(2.8 * k, -2 * k); ctx.lineTo(2.8 * k, -1.3 * k); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(-2.7 * k, -1.7 * k, 5.5 * k, 0.4 * k);
  ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.9) : rgba(C.glass); ctx.beginPath(); ctx.moveTo(1.2 * k, -2.85 * k); ctx.lineTo(1.65 * k, -2.85 * k); ctx.lineTo(2.6 * k, -2 * k); ctx.lineTo(1.2 * k, -2 * k); ctx.closePath(); ctx.fill();
  stripe(ctx, -2.7, -2.1, 3.9, 0.12, k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-2.1 * k, -4.2 * k, 0.12 * k, 1.2 * k); navLight(ctx, -2.04, -4.3, k, 'strobe', t, 0.7);
  ctx.restore();
}
function containers(ctx, x, k, n, seed) {
  const cols = [C.bone, shade(C.bone, 0.85), mix(C.graphite, C.steel, 0.4)];
  for (let i = 0; i < n; i++) { const cx = x + (i % 3) * 2.6, cy = -1.3 * (1 + Math.floor(i / 3)); block(ctx, cx, cy, 2.4, 1.3, cols[(i + seed) % 3], k);
    if (detail(k) > 0.4) { ctx.fillStyle = 'rgba(0,0,0,0.14)'; for (let r = 0.4; r < 2.4; r += 0.4) ctx.fillRect((cx + r) * k, cy * k, lw(k, 0.04), 1.3 * k); } }
}
function pad(ctx, x, k, t, Wd) {
  // sintered pad: a slab with a lit edge and markings, a blast wall on the base side, landing lights
  ctx.fillStyle = rgba(mix(C.concrete, Wd.ground, 0.35)); ctx.fillRect((x - 11) * k, -0.5 * k, 22 * k, 0.5 * k);
  ctx.fillStyle = rgba(shade(mix(C.concrete, Wd.ground, 0.35), 1.2)); ctx.fillRect((x - 11) * k, -0.5 * k, 22 * k, lw(k, 0.08));
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect((x - 5) * k, -0.5 * k, 10 * k, lw(k, 0.06));
  for (const s of [-1, 1]) { ctx.fillStyle = 'rgba(240,240,236,0.6)'; ctx.fillRect((x + s * 6.5 - 0.5) * k, -0.5 * k, 1 * k, lw(k, 0.08)); navLight(ctx, x + s * 10.6, -0.75, k, s < 0 ? 'red' : 'green', t, s); }
  // blast wall: stacked regolith blocks, stepped
  const wx = x - 14; ctx.fillStyle = rgba(shade(Wd.berm, 0.9));
  ctx.beginPath(); ctx.moveTo((wx - 2.4) * k, 0); ctx.lineTo((wx - 0.8) * k, -4.2 * k); ctx.lineTo((wx + 0.8) * k, -4.2 * k); ctx.lineTo((wx + 1.6) * k, 0); ctx.fill();
  if (detail(k) > 0.3) { ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = -1; y > -4.2; y -= 1) ctx.fillRect((wx - 2.4) * k, y * k, 4 * k, lw(k, 0.05)); }
  // the Cargo Freighter, exactly as on the launch complex
  const fk = 15.5 / LA.freighterHeight() * k;
  ctx.save(); ctx.translate(x * k, -0.5 * k); LA.drawFreighter(ctx, fk, { legs: 1, throttle: 0, time: t, night: night() > 0.3 }); ctx.restore();
  // a cargo loader beside it
  ctx.save(); ctx.translate((x + 8.5) * k, -0.5 * k); ctx.fillStyle = rgba(C.hazard); ctx.fillRect(-1.6 * k, -1.2 * k, 3.2 * k, 0.8 * k);
  ctx.fillStyle = rgba(C.carbon); for (const wx of [-1, 1]) { ctx.beginPath(); ctx.arc(wx * k, -0.35 * k, 0.35 * k, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.18); ctx.beginPath(); ctx.moveTo(-1 * k, -1.2 * k); ctx.lineTo(-2.6 * k, -4.6 * k); ctx.lineTo(-3.6 * k, -4.6 * k); ctx.stroke(); ctx.restore();
}

// ---------------------------------------------------------------- modules
const M7 = {
  hub(ctx, w, k, t, Wd, i, world, S) {
    skids(ctx, w, k);
    cylV(ctx, 0, -1, w * 0.78, 5.4, C.bone, k, { dome: 0.5, seg: 1.8 });
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-w * 0.39 * k, -1.4 * k, w * 0.78 * k, 0.4 * k);
    stripe(ctx, -w * 0.39, -3.9, w * 0.78, 0.25, k);
    windows(ctx, -w * 0.26, -5.4, 5, 1.6, k, 0.8, 0.5, 5);
    block(ctx, w * 0.36, -3.4, 2.4, 2.4, shade(C.bone, 0.92), k); ctx.fillStyle = rgba(C.glass); ctx.fillRect((w * 0.36 + 0.6) * k, -3 * k, 1.1 * k, 1.5 * k);   // airlock
    truss(ctx, -w * 0.28, -7.6, -w * 0.28, -15, 0.5, k, C.steelD); navLight(ctx, -w * 0.28, -15.4, k, 'red', t, i);
    radiator(ctx, w * 0.08, -9.6, 3.2, 1.8, k, { root: 'top' });
    mark(ctx, -w * 0.3, -2.7, 0.9, k); stencil(ctx, S.name, 0.4, -2.7, k, 0.62, [70, 70, 70], 0.8, 'center');
  },
  hab(ctx, w, k, t, Wd, i) {
    const L = w - 2.4, x0 = -w / 2 + 1.2, cy = -3.4, R = 2.3, dk = detail(k);
    // contact shadow on the ground, and the cradle legs with their own shade
    { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.6 * k); g.addColorStop(0, 'rgba(0,0,0,0.32)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.scale(1, 0.12); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, w * 0.6 * k, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    for (const s of [-1, 1]) {
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect((s * w * 0.3 - 0.9) * k, -1.3 * k, 1.8 * k, 1.3 * k);
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect((s * w * 0.3 + 0.35) * k, -1.3 * k, 0.55 * k, 1.3 * k);           // shaded side of each leg
      ctx.fillStyle = rgba(shade(C.steelD, 1.25)); ctx.fillRect((s * w * 0.3 - 0.9) * k, -1.3 * k, 1.8 * k, lw(k, 0.1));  // lit top edge
    }
    cylH(ctx, x0, cy, L, 4.6, C.bone, k, { seg: L / 4, stringers: true });
    // a glint along the crown, and the panel seams each with a thin shadow beside it
    if (dk > 0.1) { ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect((x0 + 0.4) * k, (cy - R * 0.72) * k, (L - 0.8) * k, lw(k, 0.22));
      for (let sx = x0 + L / 6; sx < x0 + L - 0.3; sx += L / 6) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(sx * k, (cy - R) * k, lw(k, 0.07), 2 * R * k); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect((sx + 0.08) * k, (cy - R) * k, lw(k, 0.05), 2 * R * k); } }
    // ambient occlusion: the underside of the hull darkens toward the ground it sits over
    { const g = ctx.createLinearGradient(0, (cy - R) * k, 0, (cy + R) * k); g.addColorStop(0.55, 'rgba(10,12,18,0)'); g.addColorStop(1, 'rgba(10,12,18,0.32)');
      ctx.fillStyle = g; ctx.fillRect(x0 * k, (cy - R) * k, L * k, 2 * R * k); }
    // end caps, shaded, with a recessed hatch ring on each
    for (const s of [-1, 1]) {
      const ex = s * (w / 2 - 1.2);
      ctx.fillStyle = rgba(shade(C.bone, 0.82)); ctx.beginPath(); ctx.ellipse(ex * k, cy * k, 1.2 * k, R * k, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(ex * k, (cy + 0.9) * k, 1.0 * k, 1.2 * k, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.fill();
    }
    // windows set into the hull: a dark recess, the lit pane, and a soft shadow under the row
    if (dk > 0.15) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect((-w * 0.32 - 0.15) * k, (-4.1 - 0.15) * k, (w * 0.64 + 0.3) * k, 0.75 * k); }
    windows(ctx, -w * 0.32, -4.1, 6, (w * 0.64) / 6, k, 0.55, 0.45, 9 + i);
    if (dk > 0.15) { ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(-w * 0.32 * k, (-4.1 + 0.48) * k, w * 0.64 * k, lw(k, 0.14)); }
    // the undercarriage: a steel deck beam the hull rests on, X-braced bays between the legs, and the life-support
    // plant slung underneath (water and oxygen tanks, a pump box) with its plumbing, each with its own shade
    if (dk > 0.1) {
      const y0 = -1.3, yb = -0.05, bx0 = x0 + 0.6, bx1 = x0 + L - 0.6;
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect(bx0 * k, (y0 - 0.25) * k, (bx1 - bx0) * k, 0.25 * k);
      ctx.fillStyle = rgba(shade(C.steelD, 1.3)); ctx.fillRect(bx0 * k, (y0 - 0.25) * k, (bx1 - bx0) * k, lw(k, 0.06));
      ctx.strokeStyle = rgba(shade(C.steelD, 0.85)); ctx.lineWidth = lw(k, 0.09); ctx.beginPath();
      const nb = Math.max(2, Math.round((bx1 - bx0) / 2.2)), bw = (bx1 - bx0) / nb;
      for (let b = 0; b < nb; b++) { const a = bx0 + b * bw; ctx.moveTo(a * k, y0 * k); ctx.lineTo((a + bw) * k, yb * k); ctx.moveTo((a + bw) * k, y0 * k); ctx.lineTo(a * k, yb * k); ctx.moveTo(a * k, y0 * k); ctx.lineTo(a * k, yb * k); }
      ctx.moveTo(bx1 * k, y0 * k); ctx.lineTo(bx1 * k, yb * k); ctx.moveTo(bx0 * k, yb * k); ctx.lineTo(bx1 * k, yb * k); ctx.stroke();
      if (dk > 0.15) {
        // two horizontal tanks (water, oxygen) and a pump box, sitting in the bays out of the legs' way
        const tk = [[-w * 0.12, [200, 206, 214]], [w * 0.1, [214, 222, 232]]];
        for (const [tx, col] of tk) { const tw = Math.min(2.2, bw * 0.8), th = 0.62;
          const g = ctx.createLinearGradient(0, (-0.75 - th / 2) * k, 0, (-0.75 + th / 2) * k); g.addColorStop(0, rgba(shade(col, 1.08))); g.addColorStop(0.45, rgba(col)); g.addColorStop(1, rgba(shade(col, 0.6)));
          ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect((tx - tw / 2) * k, (-0.75 - th / 2) * k, tw * k, th * k, th / 2 * k); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (const e of [-0.3, 0.3]) ctx.fillRect((tx + e * tw) * k, (-0.75 - th / 2) * k, lw(k, 0.07), th * k); }
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect((w * 0.28 - 0.5) * k, -0.95 * k, 1.1 * k, 0.95 * k);
        block(ctx, w * 0.28 - 0.6, -1.0, 1.0, 0.9, C.graphite, k);
        ctx.fillStyle = rgba(C.orange); ctx.fillRect((w * 0.28 - 0.5) * k, -0.85 * k, 0.25 * k, lw(k, 0.1));
        ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.07); ctx.beginPath(); ctx.moveTo((-w * 0.12) * k, -1.06 * k); ctx.lineTo((-w * 0.12) * k, -1.3 * k); ctx.moveTo((w * 0.1) * k, -1.06 * k); ctx.lineTo((w * 0.1) * k, -1.3 * k); ctx.moveTo(w * 0.1 * k, -0.75 * k); ctx.lineTo((w * 0.28 - 0.6) * k, -0.75 * k); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x0 * k, (y0 - 0.06) * k, L * k, lw(k, 0.1));        // the shadow line where the hull meets the deck beam
    }
    // the airlock porch on the outboard end, with handrails and the shadow it throws on the hull
    { const s = i % 2 ? -1 : 1, ax = s * (w / 2 - 0.2);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect((ax - (s > 0 ? 1.7 : -0.3)) * k, -3.1 * k, 1.4 * k, 2 * k);
      block(ctx, ax - (s > 0 ? 1.4 : 0), -3.3, 1.4, 2.0, shade(C.bone, 0.9), k);
      ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.95) : rgba(C.glass); ctx.fillRect((ax - (s > 0 ? 1.05 : -0.35)) * k, -2.9 * k, 0.7 * k, 1.2 * k);
      ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.07); ctx.beginPath(); for (const hx of [0.15, 1.25]) { const xx = ax - (s > 0 ? 1.4 : 0) + hx; ctx.moveTo(xx * k, -1.3 * k); ctx.lineTo(xx * k, -0.3 * k); } ctx.stroke();
      ctx.fillStyle = rgba(C.orange); ctx.fillRect((ax - (s > 0 ? 1.4 : 0)) * k, -3.3 * k, 1.4 * k, lw(k, 0.14)); }
    // a cable tray along the crown, then the radiator above it and the shadow it casts on the hull
    if (dk > 0.15) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x0 + 0.8) * k, (cy - R - 0.12) * k, (L - 1.6) * k, lw(k, 0.16));
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect((x0 + 0.8) * k, (cy - R + 0.05) * k, (L - 1.6) * k, lw(k, 0.12)); }
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(0.2 * k, (cy - R + 0.35) * k, 2.2 * k, 0.35 * k, 0, 0, Math.PI * 2); ctx.fill();
    radiator(ctx, -1.5, -7.6, 3, 1.9, k, { root: 'top' });
    // a mast light at the far end
    if (dk > 0.2) { const mx = (i % 2 ? 1 : -1) * (w / 2 - 2.4); ctx.fillStyle = rgba(C.steelD); ctx.fillRect((mx - 0.05) * k, (cy - R - 1.6) * k, 0.1 * k, 1.6 * k); navLight(ctx, mx, cy - R - 1.75, k, 'white', t, i); }
  },
  habx(ctx, w, k, t, Wd, i) {
    // an expandable (inflatable) habitat: soft hull with restraint straps, a rigid core ring at each end
    { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.6 * k); g.addColorStop(0, 'rgba(0,0,0,0.32)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.scale(1, 0.12); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, w * 0.6 * k, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    skids(ctx, w, k);
    const r = 3.3, cy = -1.1 - r;
    const g = ctx.createLinearGradient(0, (cy - r) * k, 0, (cy + r) * k); g.addColorStop(0, rgba(shade(C.bone, 0.92))); g.addColorStop(0.25, rgba(shade(C.bone, 1.04))); g.addColorStop(0.8, rgba(shade(C.bone, 0.66))); g.addColorStop(1, rgba(shade(C.bone, 0.55)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, cy * k, (w / 2 - 0.6) * k, r * k, 0, 0, Math.PI * 2); ctx.fill();
    if (detail(k) > 0.15) { ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = lw(k, 0.05);
      for (let s = -3; s <= 3; s++) { const xx = s * (w / 2 - 0.6) / 3.6; ctx.beginPath(); ctx.ellipse(0, cy * k, Math.abs(xx) * k + 0.01, r * k, 0, -Math.PI / 2, Math.PI / 2, xx < 0); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(0, cy * k, (w / 2 - 0.6) * k, r * 0.35 * k, 0, 0, Math.PI * 2); ctx.stroke(); }
    const rx = w / 2 - 0.6, dk = detail(k);
    if (dk > 0.08) {
      // the fabric bulges between the restraint straps: each gore lit on top and shaded beneath, a glint along the crown
      for (let s2 = -3; s2 < 3; s2++) { const xa = (s2 + 0.5) * rx / 3.2, wg = rx / 3.2 * 0.48 * Math.sqrt(Math.max(0.15, 1 - (xa / rx) ** 2));
        const hg = r * Math.sqrt(Math.max(0.1, 1 - (xa / rx) ** 2)) * 0.96;
        const g2 = ctx.createLinearGradient(0, (cy - hg) * k, 0, (cy + hg) * k); g2.addColorStop(0, 'rgba(255,255,255,0.14)'); g2.addColorStop(0.3, 'rgba(255,255,255,0.03)'); g2.addColorStop(0.65, 'rgba(0,0,0,0.05)'); g2.addColorStop(1, 'rgba(0,0,0,0.2)');
        ctx.fillStyle = g2; ctx.beginPath(); ctx.ellipse(xa * k, cy * k, wg * k, hg * k, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(-rx * 0.15 * k, (cy - r * 0.62) * k, rx * 0.55 * k, r * 0.08 * k, 0, 0, Math.PI * 2); ctx.fill();
      // the underside in shadow, and where the hull meets the rigid end rings
      { const g3 = ctx.createLinearGradient(0, cy * k, 0, (cy + r) * k); g3.addColorStop(0, 'rgba(10,12,18,0)'); g3.addColorStop(1, 'rgba(10,12,18,0.3)');
        ctx.save(); ctx.beginPath(); ctx.ellipse(0, cy * k, rx * k, r * k, 0, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = g3; ctx.fillRect(-rx * k, cy * k, 2 * rx * k, r * k);
        for (const s2 of [-1, 1]) { const g4 = ctx.createLinearGradient(s2 * rx * k, 0, s2 * (rx - 1.2) * k, 0); g4.addColorStop(0, 'rgba(0,0,0,0.28)'); g4.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g4; ctx.fillRect(Math.min(s2 * rx, s2 * (rx - 1.2)) * k, (cy - r) * k, 1.2 * k, 2 * r * k); }
        ctx.restore(); }
    }
    for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((s * (w / 2 - 0.6) - 0.35) * k, (cy - 1.2) * k, 0.7 * k, 2.4 * k);
      if (dk > 0.15) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = cy - 1; y <= cy + 1; y += 0.5) ctx.fillRect((s * (w / 2 - 0.6) - 0.05) * k, y * k, lw(k, 0.1), lw(k, 0.1)); } }
    // an airlock tunnel on one end with its hatch, a hull light and the module's name
    if (dk > 0.15) { const ex = (i % 2 ? -1 : 1) * (w / 2 - 0.25);
      block(ctx, ex - 0.6, cy - 0.9, 1.2, 1.8, shade(C.bone, 0.88), k); ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.95) : rgba(C.glass); ctx.fillRect((ex - 0.3) * k, (cy - 0.6) * k, 0.6 * k, 1 * k);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect((ex - 0.6) * k, (cy + 0.9) * k, 1.2 * k, lw(k, 0.15));
      stencil(ctx, 'EXP HAB ' + (i + 1), 0, cy + r * 0.55, k, 0.45, [100, 96, 86], 0.7, 'center'); }
    windows(ctx, -1.6, cy - 0.3, 3, 1.2, k, 0.5, 0.5, 21 + i);
  },
  tower(ctx, w, k, t, Wd, i) {
    // a vertical two-deck habitat on legs, the tallest pressurised module
    for (const s of [-1, 1]) { ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.3); ctx.beginPath(); ctx.moveTo(s * 2.2 * k, -2.4 * k); ctx.lineTo(s * 3.4 * k, 0); ctx.stroke(); }
    cylV(ctx, 0, -2, 6, 9.5, C.bone, k, { dome: 0.35, seg: 2.4 });
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-3 * k, -2.4 * k, 6 * k, 0.4 * k); ctx.fillRect(-3 * k, -6.9 * k, 6 * k, lw(k, 0.12));
    windows(ctx, -1.9, -5.4, 3, 1.4, k, 0.6, 0.5, 31 + i); windows(ctx, -1.9, -9.6, 3, 1.4, k, 0.6, 0.5, 33 + i);
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-3.4 * k, -2.4 * k, 0.3 * k, 2.4 * k);                         // ladder
    dish(ctx, 1.4, -13.2, 0.9, k, -0.8);
  },
  lab(ctx, w, k, t, Wd, i) {
    skids(ctx, w, k);
    cylH(ctx, -w / 2 + 0.8, -3, w - 1.6, 3.8, C.bone, k, { seg: 2.2, end: 'both' });
    ctx.fillStyle = rgba(C.sci, 0.9); ctx.fillRect((-w / 2 + 1) * k, -1.75 * k, (w - 2) * k, lw(k, 0.22));
    windows(ctx, -w * 0.3, -3.6, 3, 1.4, k, 0.65, 0.45, i);
    truss(ctx, -w * 0.32, -4.9, -w * 0.32, -8.6, 0.35, k, C.steel);
    // a weather / instrument mast and a sample glovebox on the end
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((w * 0.3) * k, -6.4 * k, 0.12 * k, 1.5 * k); ctx.fillRect((w * 0.3 - 0.6) * k, -6.5 * k, 1.2 * k, 0.1 * k);
    block(ctx, w / 2 - 0.9, -2.4, 1.4, 1.4, shade(C.bone, 0.85), k);
  },
  farm(ctx, w, k, t, Wd, i) {
    // a long greenhouse: a ribbed barrel vault with grow light glow, racks inside, a water tank at one end
    const h = 4.6, x0 = -w / 2 + 0.6, x1 = w / 2 - 2.4;
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect(x0 * k, -0.5 * k, (x1 - x0) * k, 0.5 * k);
    ctx.fillStyle = night() > 0.3 ? 'rgba(220,170,230,0.42)' : 'rgba(176,196,190,0.42)';
    ctx.beginPath(); ctx.moveTo(x0 * k, -0.5 * k); ctx.lineTo(x0 * k, -2.4 * k); ctx.quadraticCurveTo(x0 * k, -h * k, (x0 + 2) * k, -h * k); ctx.lineTo((x1 - 2) * k, -h * k); ctx.quadraticCurveTo(x1 * k, -h * k, x1 * k, -2.4 * k); ctx.lineTo(x1 * k, -0.5 * k); ctx.fill();
    // two tiers of crops: trellised tomatoes below, leafy greens or wheat on the upper racks, under LED bars
    growRack(ctx, x0 + 0.4, x1 - 0.4, -4.0, 1, 1.5, k, i * 7 + 3, time(), [i % 2 ? 'wheat' : 'lettuce']);
    growRack(ctx, x0 + 0.4, x1 - 0.4, -2.45, 1, 1.85, k, i * 7 + 4, time(), ['tomato']);
    ctx.strokeStyle = rgba(C.bone, 0.8); ctx.lineWidth = lw(k, 0.1); for (let x = x0 + 1.6; x < x1 - 0.5; x += 1.8) { ctx.beginPath(); ctx.moveTo(x * k, -0.5 * k); ctx.lineTo(x * k, -h * k); ctx.stroke(); }
    ctx.strokeStyle = rgba(C.bone, 0.9); ctx.lineWidth = lw(k, 0.14); ctx.beginPath(); ctx.moveTo(x0 * k, -2.4 * k); ctx.quadraticCurveTo(x0 * k, -h * k, (x0 + 2) * k, -h * k); ctx.lineTo((x1 - 2) * k, -h * k); ctx.quadraticCurveTo(x1 * k, -h * k, x1 * k, -2.4 * k); ctx.stroke();
    cylV(ctx, w / 2 - 1.2, 0, 2, 3.4, mix(C.bone, C.steel, 0.3), k, { dome: 0.4 });
    // grow-light glow inside, an airlock bulkhead at the near end, nutrient lines to the tank, a roof vent and a fan
    const gl = ctx.createLinearGradient(0, -h * k, 0, -0.5 * k); gl.addColorStop(0, night() > 0.3 ? 'rgba(230,140,230,0.28)' : 'rgba(255,255,255,0.08)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(x0 * k, -h * k, (x1 - x0) * k, (h - 0.5) * k);
    block(ctx, x0 - 1.4, -3.2, 1.4, 3.2, shade(C.bone, 0.9), k); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x0 - 1.1) * k, -2.4 * k, 0.8 * k, 2.4 * k);
    pipe(ctx, x1 - 0.2, -1.2, w / 2 - 2.2, -1.2, k, 0.14, C.sci); pipe(ctx, x1 - 0.2, -0.8, w / 2 - 2.2, -0.8, k, 0.12, C.steel);
    block(ctx, (x0 + x1) / 2 - 0.8, -h - 0.5, 1.6, 0.5, C.steelD, k);
    ctx.save(); ctx.translate(((x0 + x1) / 2) * k, (-h - 0.25) * k); ctx.rotate(time() * 3); ctx.fillStyle = rgba(C.steel); ctx.fillRect(-0.5 * k, -0.05 * k, 1 * k, 0.1 * k); ctx.restore();
    stencil(ctx, 'GREENHOUSE ' + (i + 1), x0 + 1, -0.15, k, 0.45, [200, 220, 200], 0.7, 'left');
  },
  garage(ctx, w, k, t, Wd, i) {
    // the rover garage: a low hangar with a suitport wall and a rover parked out front
    block(ctx, -w / 2 + 0.5, -4.2, w - 5.5, 4.2, shade(C.bone, 0.94), k);
    ctx.fillStyle = rgba(shade(C.bone, 0.7)); ctx.fillRect((-w / 2 + 0.5) * k, -4.5 * k, (w - 5.5) * k, 0.3 * k);
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((-w / 2 + 1.5) * k, -3.4 * k, 5 * k, 3.4 * k);                  // door
    if (detail(k) > 0.3) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; for (let y = -3.1; y < 0; y += 0.5) ctx.fillRect((-w / 2 + 1.5) * k, y * k, 5 * k, lw(k, 0.04)); }
    for (const s of [0, 1]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((w / 2 - 7.2 + s * 1.1) * k, -2.8 * k, 0.8 * k, 1.3 * k); }        // suitports
    (style() >= 10 ? rover10 : rover)(ctx, w / 2 - 2.6, k, t, -1);
  },
  ice(ctx, w, k, t, Wd, i) {
    truss(ctx, -w * 0.3, 0, -w * 0.3, -8, 0.6, k, C.steelD); ctx.fillStyle = rgba(C.steelD); ctx.fillRect((-w * 0.3 - 1) * k, -8.4 * k, 2 * k, 0.4 * k);
    skids(ctx, 6, k);
    cylV(ctx, w * 0.12, -1, 3.4, 4.8, mix(C.steel, C.bone, 0.35), k, { dome: 0.45 });
    ctx.fillStyle = rgba(C.sci, 0.85); ctx.fillRect((w * 0.12 - 1.7) * k, -3.6 * k, 3.4 * k, lw(k, 0.3));
    radiator(ctx, w * 0.3, -6, 2.4, 4.6, k);
    pipe(ctx, -w * 0.3, -1, w * 0.12 - 1.7, -1.4, k, 0.22, C.steel);
    // the drill: a string down the derrick with a turning cutter at the foot, a hopper chute, insulated lines with
    // frost bands, a smaller condensate tank, a vent and a floodlight on the derrick
    const dx = -w * 0.3, T = time();
    ctx.fillStyle = rgba(C.steel); ctx.fillRect((dx - 0.12) * k, -7.6 * k, 0.24 * k, 7.6 * k);
    ctx.save(); ctx.translate(dx * k, -0.2 * k); ctx.rotate(T * 2); ctx.fillStyle = rgba(C.hazard); ctx.fillRect(-0.45 * k, -0.12 * k, 0.9 * k, 0.24 * k); ctx.fillRect(-0.12 * k, -0.45 * k, 0.24 * k, 0.9 * k); ctx.restore();
    ctx.fillStyle = rgba(shade(C.steel, 0.8)); ctx.beginPath(); ctx.moveTo((dx + 0.6) * k, -3.6 * k); ctx.lineTo((dx + 2.2) * k, -3.6 * k); ctx.lineTo((dx + 1.6) * k, -2.4 * k); ctx.lineTo((dx + 1.0) * k, -2.4 * k); ctx.fill();
    if (detail(k) > 0.2) { ctx.fillStyle = 'rgba(225,236,248,0.7)'; for (let f = 0.15; f < 0.9; f += 0.2) { const x = dx + (w * 0.12 - 1.7 - dx) * f; ctx.fillRect(x * k, (-1.0 - 0.4 * f - 0.18) * k, 0.18 * k, 0.36 * k); } }
    cylV(ctx, w * 0.12 + 2.4, 0, 1.4, 2.6, mix(C.bone, C.steel, 0.2), k, { dome: 0.5 }); ctx.fillStyle = rgba(C.sci, 0.85); ctx.fillRect((w * 0.12 + 1.7) * k, -1.6 * k, 1.4 * k, lw(k, 0.18));
    vapor(ctx, w * 0.12, -6.2, k, 0.4, i, 0.5, 3);
    ctx.fillStyle = night() > 0.3 ? 'rgba(255,246,220,0.95)' : rgba([200, 200, 196]); ctx.fillRect((dx + 0.4) * k, -6.6 * k, 0.5 * k, 0.3 * k);
    stencil(ctx, 'H2O', w * 0.12, -2.4, k, 0.55, [70, 70, 70], 0.8, 'center');
  },
  he3(ctx, w, k, t, Wd, i) {
    // a regolith harvester crawling back and forth, a processing box and the He-3 dewars
    const u = (Math.sin(t * 0.15 + i) + 1) / 2, cx = -w * 0.22 + u * 2;
    block(ctx, cx - 3.4, -3.8, 6.8, 2.8, mix(C.graphite, C.steel, 0.3), k);
    ctx.fillStyle = rgba(C.carbon); ctx.fillRect((cx - 3.4) * k, -1 * k, 6.8 * k, 1 * k);
    if (detail(k) > 0.2) { ctx.fillStyle = 'rgba(255,255,255,0.08)'; for (let x = cx - 3.1; x < cx + 3.4; x += 0.7) ctx.fillRect(x * k, -1 * k, lw(k, 0.1), 1 * k); }
    truss(ctx, cx - 3.4, -2.6, cx - 5.8, -0.2, 0.7, k, C.hazard);
    block(ctx, w * 0.12, -4.6, 3.2, 4.6, shade(C.bone, 0.9), k);
    for (const dx of [w * 0.34, w * 0.46]) { cylV(ctx, dx, 0, 1.6, 3.6, mix(C.silver, C.bone, 0.3), k, { dome: 0.5 }); ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect((dx - 0.8) * k, -2.4 * k, 1.6 * k, lw(k, 0.26)); }
    // the harvester's bucket wheel turning at its front and a plume of fines behind; the plant's vents, window and
    // a cryo line with frost to the dewars; a small radiator
    const T = time(); ctx.save(); ctx.translate((cx - 5.8) * k, -0.4 * k); ctx.rotate(-T * 1.2);
    ctx.strokeStyle = rgba(C.hazard); ctx.lineWidth = lw(k, 0.18); ctx.beginPath(); ctx.arc(0, 0, 0.9 * k, 0, Math.PI * 2);
    for (let s2 = 0; s2 < 8; s2++) { const a = s2 * Math.PI / 4; ctx.moveTo(Math.cos(a) * 0.9 * k, Math.sin(a) * 0.9 * k); ctx.lineTo(Math.cos(a) * 1.15 * k, Math.sin(a) * 1.15 * k); } ctx.stroke(); ctx.restore();
    for (let q = 0; q < 6; q++) { const f = ((T * 0.6 + q / 6) % 1); ctx.fillStyle = rgba(shade(Wd.dust, 0.95), 0.25 * (1 - f)); ctx.beginPath(); ctx.ellipse((cx + 3.6 + f * 3) * k, (-0.4 - f * 1.4) * k, (0.4 + f) * k, (0.3 + f * 0.5) * k, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = rgba(C.graphite); for (const vx of [0.6, 1.4, 2.2]) ctx.fillRect((w * 0.12 + vx) * k, -4.9 * k, 0.4 * k, 0.3 * k);
    ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.85) : rgba(C.glass); ctx.fillRect((w * 0.12 + 0.5) * k, -3.6 * k, 1.2 * k, 0.6 * k);
    pipe(ctx, w * 0.12 + 3.2, -1.6, w * 0.34 - 0.8, -1.6, k, 0.18, C.steel);
    if (detail(k) > 0.2) { ctx.fillStyle = 'rgba(225,236,248,0.7)'; for (let x = w * 0.12 + 3.4; x < w * 0.34 - 0.9; x += 0.6) ctx.fillRect(x * k, -1.78 * k, 0.15 * k, 0.36 * k); }
    radiator(ctx, w * 0.12 + 0.4, -7.4, 2.4, 2.6, k, { root: 'bottom' });
    stencil(ctx, 'He-3', w * 0.4, -3.2, k, 0.5, [70, 70, 70], 0.8, 'center');
  },
  isru(ctx, w, k, t, Wd, i) {
    // methalox plant (Sabatier + electrolysis): a process skid, two tall tanks, a cold box, a vent
    block(ctx, -w / 2 + 0.5, -3.2, 5, 3.2, mix(C.graphite, C.steel, 0.35), k);
    ctx.fillStyle = rgba(C.fuel, 0.9); ctx.fillRect((-w / 2 + 0.5) * k, -2.6 * k, 5 * k, lw(k, 0.22));
    for (const [dx, col] of [[0.8, C.bone], [3.6, mix(C.bone, C.steel, 0.25)]]) { cylV(ctx, dx, 0, 2.4, 8.4, col, k, { dome: 0.5, seg: 2.1 }); ctx.fillStyle = rgba(C.fuel, 0.9); ctx.fillRect((dx - 1.2) * k, -6.4 * k, 2.4 * k, lw(k, 0.24)); }
    pipe(ctx, -w / 2 + 5.5, -2, 0.8 - 1.2, -2, k, 0.2, C.steel); pipe(ctx, 2, -7, 2.4, -7, k, 0.16, C.steel);
    radiator(ctx, 5.4, -6.2, 1.8, 5.4, k);
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((w / 2 - 0.9) * k, -10 * k, 0.24 * k, 10 * k); navLight(ctx, w / 2 - 0.78, -10.3, k, 'red', t, 2);
  },
  mine(ctx, w, k, t, Wd, i) {
    // an open regolith pit: an excavator with a bucket wheel, a hopper, a conveyor to a processor, a clean stockpile
    ctx.fillStyle = rgba(shade(Wd.ground, 0.6)); ctx.beginPath(); ctx.moveTo((-w / 2) * k, 0); ctx.lineTo((-w / 2 + 1.5) * k, 1.6 * k); ctx.lineTo((-w / 2 + 6) * k, 1.6 * k); ctx.lineTo((-w / 2 + 7.5) * k, 0); ctx.fill();
    const ex = -w / 2 + 3.8; block(ctx, ex - 1.6, -2.2, 3.2, 1.6, C.hazard, k); ctx.fillStyle = rgba(C.carbon); ctx.fillRect((ex - 1.8) * k, -0.7 * k, 3.6 * k, 0.7 * k);
    truss(ctx, ex + 1, -2, ex - 2.2, 0.6, 0.5, k, C.steelD);
    ctx.save(); ctx.translate((ex - 2.2) * k, 0.6 * k); ctx.rotate(t * 0.8); ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.18); ctx.beginPath(); ctx.arc(0, 0, 1 * k, 0, Math.PI * 2);
    for (let s = 0; s < 6; s++) { const a = s * Math.PI / 3; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k); } ctx.stroke(); ctx.restore();
    const sx = 1.2, h = 3.2; ctx.fillStyle = rgba(shade(Wd.dust, 0.92)); ctx.beginPath(); ctx.moveTo((sx - h / 0.7) * k, 0); ctx.lineTo((sx - 0.5) * k, -h * k); ctx.lineTo((sx + 0.5) * k, -h * k); ctx.lineTo((sx + h / 0.7) * k, 0); ctx.fill();
    ctx.fillStyle = rgba(shade(Wd.dust, 0.68)); ctx.beginPath(); ctx.moveTo(sx * k, -h * k); ctx.lineTo((sx + 0.5) * k, -h * k); ctx.lineTo((sx + h / 0.7) * k, 0); ctx.lineTo(sx * k, 0); ctx.fill();
    truss(ctx, sx, -h - 0.3, w / 2 - 3.8, -5.6, 0.5, k, C.steelD);
    block(ctx, w / 2 - 4.4, -6.4, 4.2, 6.4, mix(C.graphite, C.steel, 0.25), k); stripe(ctx, w / 2 - 4.4, -5.7, 4.2, 0.2, k); windows(ctx, w / 2 - 3.8, -4.3, 2, 1.6, k, 0.7, 0.5, i);
  },
  foundry(ctx, w, k, t, Wd, i) {
    // Ignis: a solar-furnace / arc smelter. A heliostat-lit furnace tower, a casting shed, ingots stacked, big radiators
    block(ctx, -w / 2 + 0.5, -4.6, 7, 4.6, mix(C.graphite, C.steel, 0.3), k);
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((-w / 2 + 0.5) * k, -5 * k, 7 * k, 0.4 * k);
    const fl = 0.75 + 0.25 * Math.sin(t * 3 + i); ctx.fillStyle = `rgba(255,${140 + 40 * fl | 0},70,${0.85 * fl})`; ctx.fillRect((-w / 2 + 2) * k, -2 * k, 2 * k, 1.2 * k);
    cylV(ctx, 1.4, 0, 2.6, 11, mix(C.graphite, C.steel, 0.45), k, { seg: 2.5 }); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(0 * k, -11.6 * k, 2.8 * k, 0.6 * k);
    const gl = ctx.createRadialGradient(1.4 * k, -11.8 * k, 0, 1.4 * k, -11.8 * k, 2.2 * k); gl.addColorStop(0, 'rgba(255,170,90,0.55)'); gl.addColorStop(1, 'rgba(255,170,90,0)'); ctx.fillStyle = gl; ctx.fillRect(-1 * k, -14 * k, 4.8 * k, 4.4 * k);
    for (const dx of [4.2, 6.2]) radiator(ctx, dx, -8, 1.6, 7.6, k);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - r; c++) { ctx.fillStyle = rgba(shade(C.steel, 0.9 + 0.08 * ((r + c) % 2))); ctx.fillRect((w / 2 - 4.6 + c * 1 + r * 0.5) * k, (-0.45 - r * 0.45) * k, 0.9 * k, 0.4 * k); }
  },
  store(ctx, w, k, t, Wd, i) { containers(ctx, -w / 2 + 0.6, k, 5, i); cylV(ctx, w / 2 - 1.4, 0, 2.2, 4.2, C.bone, k, { dome: 0.5 }); stripe(ctx, w / 2 - 2.5, -3, 2.2, 0.15, k); },
  comms(ctx, w, k, t, Wd, i) {
    // the long-range comms tower: a lattice mast, a big dish at its foot, a strobe at the top
    truss(ctx, 0, 0, 0, -18, 0.9, k, C.steelD); navLight(ctx, 0, -18.4, k, 'strobe', t, 1.1); navLight(ctx, 0, -12, k, 'red', t, 0.4);
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-1.6 * k, -0.6 * k, 3.2 * k, 0.6 * k);
    dish(ctx, 2.2, -3.6, 2.4, k, -0.9); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(1.6 * k, -2.4 * k, 0.6 * k, 2.4 * k);
  },
  reactor(ctx, w, k, t, Wd, i) {
    // a fission surface power unit set in a shallow pit behind a regolith berm, with its radiator umbrella above
    ctx.fillStyle = rgba(shade(Wd.berm, 0.92)); ctx.beginPath(); ctx.moveTo((-w / 2) * k, 0); ctx.lineTo((-w / 2 + 3) * k, -3 * k); ctx.lineTo((w / 2 - 3) * k, -3 * k); ctx.lineTo((w / 2) * k, 0); ctx.fill();
    ctx.fillStyle = rgba(shade(Wd.berm, 0.7)); ctx.fillRect((-w / 2 + 3) * k, -3 * k, (w - 6) * k, lw(k, 0.12));
    cylV(ctx, 0, -2.8, 1.4, 3.2, mix(C.steel, C.bone, 0.2), k, { dome: 0.4 });
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-0.15 * k, -9.4 * k, 0.3 * k, 3.4 * k);
    // radiator panels in a cone (seen side-on: a fan of panels)
    for (let s = -3; s <= 3; s++) { const a = s * 0.16; ctx.save(); ctx.translate(0, -9.2 * k); ctx.rotate(a); radiator(ctx, -0.45, 0, 0.9, 4.2, k, { root: 'top' }); ctx.restore(); }
    stencil(ctx, 'FSP-1', -w / 2 + 3.5, -1.6, k, 0.6, [70, 70, 70], 0.75); hazardSign(ctx, w / 2 - 2.5, k);
  },
  solar(ctx, w, k, t, Wd, i, world) {
    // Rubra: rows of tilted, tracking arrays on posts; Selene would use vertical masts (see solarTower)
    for (let x = -w / 2 + 1; x < w / 2 - 2; x += 4.2) {
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + 1.7) * k, -1.6 * k, 0.24 * k, 1.6 * k);
      ctx.save(); ctx.translate((x + 1.8) * k, -1.7 * k); ctx.rotate(-0.42);
      const g = ctx.createLinearGradient(-1.9 * k, 0, 1.9 * k, 0); g.addColorStop(0, rgba(mix(C.cell, [80, 100, 150], 0.35))); g.addColorStop(1, rgba(C.cell));
      ctx.fillStyle = g; ctx.fillRect(-1.9 * k, -0.18 * k, 3.8 * k, 0.36 * k); ctx.fillStyle = 'rgba(225,232,245,0.35)'; ctx.fillRect(-1.9 * k, -0.18 * k, 3.8 * k, lw(k, 0.05)); ctx.restore();
    }
    ctx.fillStyle = rgba(shade(C.bone, 0.9)); block(ctx, w / 2 - 2.4, -2.2, 2.2, 2.2, shade(C.bone, 0.9), k);   // inverter
    // a second, taller row behind on masts that track the sun through the day, a cable tray along the ground and
    // cooling fins on the inverter
    const tr = Math.sin(time() * 0.02 + i) * 0.25;
    for (let x = -w / 2 + 2.6; x < w / 2 - 3; x += 4.2) {
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.12) * k, -4.2 * k, 0.24 * k, 4.2 * k);
      ctx.save(); ctx.translate(x * k, -4.3 * k); ctx.rotate(-0.55 + tr);
      ctx.fillStyle = rgba(mix(C.cell, [70, 90, 140], 0.25)); ctx.fillRect(-1.7 * k, -0.15 * k, 3.4 * k, 0.3 * k);
      if (detail(k) > 0.2) { ctx.fillStyle = 'rgba(200,215,240,0.3)'; for (let c = -1.3; c < 1.7; c += 0.85) ctx.fillRect(c * k, -0.15 * k, lw(k, 0.04), 0.3 * k); }
      ctx.restore();
    }
    ctx.fillStyle = rgba(C.carbon); ctx.fillRect((-w / 2 + 1) * k, -0.25 * k, (w - 3.4) * k, 0.25 * k);
    ctx.fillStyle = rgba(C.steelD); for (let f = 0; f < 4; f++) ctx.fillRect((w / 2 - 2.3 + f * 0.5) * k, -2.6 * k, 0.15 * k, 0.4 * k);
  },
};
function hazardSign(ctx, x, k) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.06) * k, -2 * k, 0.12 * k, 2 * k); ctx.fillStyle = rgba(C.hazard); ctx.beginPath(); ctx.moveTo((x - 0.5) * k, -1.6 * k); ctx.lineTo(x * k, -2.5 * k); ctx.lineTo((x + 0.5) * k, -1.6 * k); ctx.fill(); }
// Selene's power alternative: tall vertical solar masts that track the low polar sun (used in the polar variant)
export function solarTower(ctx, x, k) { truss(ctx, x, 0, x, -14, 0.5, k, C.steelD); solarArray(ctx, x, -13.5, 9, 1.6, k, 1); }

// ---------------------------------------------------------------- v10 outposts
function drawColony10(ctx, world, k, t) {
  const Wd = WORLD2[world] || WORLD2.selene, S = COLONY10[world], L = colonyLayout7(world), x0 = -L.width / 2, T = time();
  const span0 = x0 - 40, span1 = x0 + L.width + 40;
  // ---- the sky's own furniture
  if (world === 'rubra') { const sg = ctx.createLinearGradient(0, -90 * k, 0, 0); sg.addColorStop(0, 'rgba(96,70,66,0.55)'); sg.addColorStop(0.6, 'rgba(176,122,92,0.55)'); sg.addColorStop(1, 'rgba(214,160,118,0.7)'); ctx.fillStyle = sg; ctx.fillRect(span0 * k, -90 * k, (span1 - span0) * k, 90 * k);
    const sx = x0 + L.width * 0.15, sy = -40, sun = ctx.createRadialGradient(sx * k, sy * k, 0, sx * k, sy * k, 10 * k); sun.addColorStop(0, 'rgba(240,240,255,0.9)'); sun.addColorStop(0.15, 'rgba(170,190,230,0.45)'); sun.addColorStop(1, 'rgba(170,190,230,0)'); ctx.fillStyle = sun; ctx.fillRect((sx - 10) * k, (sy - 10) * k, 20 * k, 20 * k); }
  if (world === 'selene') {                                   // Terra, low and blue, a gibbous phase lit from the left
    const ex = x0 + L.width * 0.74, ey = -34, er = 4;
    const eg = ctx.createRadialGradient((ex - er * 0.3) * k, (ey - er * 0.2) * k, 0, ex * k, ey * k, er * k); eg.addColorStop(0, '#9cc0e8'); eg.addColorStop(0.7, '#3f6fa8'); eg.addColorStop(1, '#22406a');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex * k, ey * k, er * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; for (const [a, b, c] of [[-1.5, -1.2, 1.6], [0.4, -2.2, 1.2], [-0.6, 1.3, 1.8]]) { ctx.beginPath(); ctx.ellipse((ex + a) * k, (ey + b) * k, c * k, c * 0.3 * k, 0.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.beginPath(); ctx.arc(ex * k, ey * k, er * k, -Math.PI / 2, Math.PI / 2); ctx.ellipse(ex * k, ey * k, er * 0.35 * k, er * k, 0, Math.PI / 2, -Math.PI / 2, true); ctx.fill();
    const hz = ctx.createRadialGradient(ex * k, ey * k, er * k, ex * k, ey * k, er * 1.3 * k); hz.addColorStop(0, 'rgba(120,170,255,0.25)'); hz.addColorStop(1, 'rgba(120,170,255,0)'); ctx.fillStyle = hz; ctx.fillRect((ex - er * 1.4) * k, (ey - er * 1.4) * k, er * 2.8 * k, er * 2.8 * k);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 40; i++) ctx.fillRect((span0 + hash(i * 3) * (span1 - span0)) * k, -(12 + hash(i * 7) * 48) * k, Math.max(1, 0.12 * k) * (hash(i) > 0.9 ? 2 : 1), Math.max(1, 0.12 * k));
  }
  if (world === 'ignis') {                                   // an umbrella plume from a far vent: a fountain of sulphur gas and dust
    const vx = x0 + L.width * 0.32, top = -44;
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI, ph = (T * 0.05 + hash(i)) % 1, r = 12 + ph * 6;
      ctx.fillStyle = `rgba(210,190,140,${0.05 * (1 - ph)})`; ctx.beginPath(); ctx.ellipse((vx + Math.cos(a) * r) * k, (top + 4 - Math.sin(a) * 6 + ph * 8) * k, 3 * k, 2 * k, 0, 0, Math.PI * 2); ctx.fill(); }
    const pg = ctx.createLinearGradient(0, top * k, 0, -11 * k); pg.addColorStop(0, 'rgba(220,200,150,0.07)'); pg.addColorStop(1, 'rgba(220,200,150,0)'); 
  }
  // ---- far terrain, per world
  const prof = (x, far) => {
    if (world === 'selene') { let h = 2; for (let c = 0; c < 9; c++) { const cx = span0 + (c + 0.5 + (hash(c * 5 + far) - 0.5) * 0.6) * (span1 - span0) / 9, cw = 14 + hash(c + far * 7) * 22, d = (x - cx) / cw;
        h += Math.exp(-((Math.abs(d) - 0.5) ** 2) * 9) * (1.6 + hash(c * 3) * 2.4) * (far ? 1.5 : 1) - (Math.abs(d) < 0.45 ? 0.6 * (1 - Math.abs(d) / 0.45) : 0); } return Math.max(0.6, h); }
    if (world === 'rubra') { let h = 1.5; for (let c = 0; c < 5; c++) { const cx = span0 + (c + 0.3 + hash(c * 9 + far) * 0.5) * (span1 - span0) / 5, cw = 18 + hash(c + far) * 26, d = Math.abs(x - cx) / cw;
        h = Math.max(h, (d < 0.5 ? 1 : d < 0.65 ? 1 - (d - 0.5) / 0.15 * 0.7 : 0.3 * Math.max(0, 1 - (d - 0.65) * 3)) * (5 + hash(c * 3 + far) * 5) * (far ? 0.95 : 0.6)); } return h; }
    let h = 2 + Math.abs(Math.sin(x * 0.07 + far * 2)) * 2.4 + Math.sin(x * 0.23 + far) * 0.6; const vx = x0 + L.width * 0.32; h = Math.max(h, 12 - Math.abs(x - vx) * 0.5); return h; };
  for (const [far, a] of [[1, 0.45], [0, 0.75]]) {
    ctx.fillStyle = rgba(mix(Wd.berm, world === 'rubra' ? [206, 140, 98] : [46, 50, 58], far ? 0.55 : 0.3), a); ctx.beginPath(); ctx.moveTo(span0 * k, 0);
    for (let x = span0; x <= span1; x += 1.5) ctx.lineTo(x * k, -prof(x, far) * k); ctx.lineTo(span1 * k, 0); ctx.closePath(); ctx.fill();
    if (world === 'rubra' && detail(k) > 0.15) { ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(80,40,25,0.16)'; for (let y = 2; y < 20; y += 1.6) ctx.fillRect(span0 * k, -y * k, (span1 - span0) * k, lw(k, 0.18)); ctx.restore(); }
  }
  if (world === 'ignis') { const vx = x0 + L.width * 0.32, gl = ctx.createRadialGradient(vx * k, -11 * k, 0, vx * k, -11 * k, 5 * k); gl.addColorStop(0, 'rgba(255,120,50,0.55)'); gl.addColorStop(1, 'rgba(255,120,50,0)'); ctx.fillStyle = gl; ctx.fillRect((vx - 5) * k, -16 * k, 10 * k, 10 * k); }
  if (world === 'rubra') for (let i = 0; i < 2; i++) {        // dust devils wandering across the far plain
    const dx = span0 + (((T * (1.2 + i * 0.5) + i * 70) % (span1 - span0)) + (span1 - span0)) % (span1 - span0), hgt = 14 + i * 6;
    for (let j = 0; j < 12; j++) { const f = j / 12, w2 = 0.6 + f * 2.2, wob = Math.sin(T * 3 + f * 6 + i) * 0.6 * f;
      ctx.fillStyle = `rgba(200,140,100,${0.09 * (1 - f * 0.6)})`; ctx.beginPath(); ctx.ellipse((dx + wob) * k, -f * hgt * k, w2 * k, 0.8 * k, 0, 0, Math.PI * 2); ctx.fill(); } }
  // ---- the ground: graded strip, per-world texture, shadows from a low sun on the left
  const g = ctx.createLinearGradient(0, 0, 0, 7 * k); g.addColorStop(0, rgba(shade(Wd.ground, 1.1))); g.addColorStop(0.15, rgba(Wd.ground)); g.addColorStop(1, rgba(shade(Wd.ground, 0.55)));
  ctx.fillStyle = g; ctx.fillRect(span0 * k, 0, (span1 - span0) * k, 7 * k);
  ctx.fillStyle = rgba(shade(Wd.dust, 1.05), 0.55); ctx.fillRect(span0 * k, 0, (span1 - span0) * k, lw(k, 0.15));
  if (world === 'ignis') { ctx.strokeStyle = 'rgba(255,130,50,0.75)'; ctx.lineWidth = Math.max(1, 0.12 * k); ctx.beginPath();          // glowing fissures and sulphur crusts
    for (let i = 0; i < 9; i++) { let x = span0 + hash(i * 13) * (span1 - span0), y = 0.6 + hash(i * 3) * 4; ctx.moveTo(x * k, y * k); for (let j = 0; j < 5; j++) { x += 1 + hash(i * 7 + j) * 3; y += (hash(i + j * 5) - 0.5) * 0.8; ctx.lineTo(x * k, Math.max(0.3, y) * k); } } ctx.stroke();
    ctx.fillStyle = 'rgba(214,196,90,0.35)'; for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.ellipse((span0 + hash(i * 17 + 2) * (span1 - span0)) * k, (0.4 + hash(i) * 3) * k, (1 + hash(i * 5) * 3) * k, 0.25 * k, 0, 0, Math.PI * 2); ctx.fill(); } }
  if (world === 'rubra' && detail(k) > 0.15) { ctx.strokeStyle = 'rgba(70,35,20,0.25)'; ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); for (let x = span0; x < span1; x += 1.3) { ctx.moveTo(x * k, 1.2 * k); ctx.quadraticCurveTo((x + 0.6) * k, 0.9 * k, (x + 1.2) * k, 1.2 * k); } ctx.stroke(); }
  if (world === 'selene' && detail(k) > 0.15) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (let i = 0; i < 12; i++) { const cx = span0 + hash(i * 19) * (span1 - span0), cw = 1.5 + hash(i) * 4; ctx.beginPath(); ctx.ellipse(cx * k, (1 + hash(i * 3) * 4) * k, cw * k, cw * 0.18 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect((cx - cw) * k, (1 + hash(i * 3) * 4 - cw * 0.18) * k, cw * 2 * k, lw(k, 0.06)); ctx.fillStyle = 'rgba(0,0,0,0.2)'; } }
  for (let i = 0; i < 70; i++) { const rx = span0 + 4 + hash(i * 3 + 1) * (span1 - span0 - 8), rs = 0.15 + Math.pow(hash(i * 7), 2) * 1.2, ang = world === 'rubra';
    ctx.fillStyle = rgba(shade(Wd.berm, 0.55 + hash(i) * 0.5)); ctx.beginPath(); if (ang) { ctx.moveTo((rx - rs) * k, 0); ctx.lineTo((rx - rs * 0.3) * k, -rs * 0.8 * k); ctx.lineTo((rx + rs * 0.6) * k, -rs * 0.5 * k); ctx.lineTo((rx + rs) * k, 0); } else ctx.ellipse(rx * k, 0.05 * k, rs * k, rs * 0.45 * k, 0, Math.PI, 0); ctx.fill();
    if (world === 'selene') { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect((rx + rs * 0.6) * k, -0.02 * k, rs * 3 * k, Math.max(1, rs * 0.25 * k)); } }
  const mods = L.mods.map(p => ({ ...p, X: x0 + p.x }));
  const shadowA = world === 'selene' ? 0.6 : world === 'rubra' ? 0.25 : 0.35, shadowL = world === 'selene' ? 2.4 : 0.9;
  for (const p of mods) { const h = H10[p.m] || 5; ctx.fillStyle = `rgba(0,0,0,${shadowA})`; ctx.beginPath(); ctx.moveTo((p.X - p.w * 0.35) * k, 0); ctx.lineTo((p.X + p.w * 0.4) * k, 0); ctx.lineTo((p.X + p.w * 0.4 + h * shadowL) * k, 0.9 * k); ctx.lineTo((p.X - p.w * 0.35 + h * shadowL * 0.4) * k, 0.9 * k); ctx.closePath(); ctx.fill(); }
  // ---- tunnels, cable trays, tracks
  mods.forEach((p, i) => { const a = mods[i - 1]; if (!a || !p.press || !a.press) return; const xa = a.X + a.w / 2 - 0.5, xb = p.X - p.w / 2 + 0.5;
    cylH(ctx, xa, -1.15, xb - xa, 1.9, shade(C.bone, 0.9), k, {}); ctx.fillStyle = rgba(C.graphite); for (const xx of [xa, xb - 0.25]) ctx.fillRect(xx * k, -2.15 * k, 0.25 * k, 2 * k);
    if (detail(k) > 0.4) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let xx = xa + 0.8; xx < xb - 0.5; xx += 1) ctx.fillRect(xx * k, -2.1 * k, lw(k, 0.05), 1.9 * k); } });
  const hub = mods.find(p => p.m === 'hub'), pw = mods[0];
  ctx.fillStyle = rgba(C.graphite); for (let x = pw.X + pw.w / 2; x < hub.X; x += 3) ctx.fillRect(x * k, -0.35 * k, lw(k, 0.12), 0.35 * k);
  ctx.fillStyle = rgba(shade(C.graphite, 1.2)); ctx.fillRect((pw.X + pw.w / 2) * k, -0.38 * k, (hub.X - pw.X - pw.w / 2) * k, lw(k, 0.1));
  if (detail(k) > 0.2) { ctx.fillStyle = rgba(shade(Wd.ground, 0.78), 0.8); ctx.fillRect((x0 + 10) * k, 0.35 * k, (L.width - 6) * k, lw(k, 0.12)); ctx.fillRect((x0 + 10) * k, 0.75 * k, (L.width - 6) * k, lw(k, 0.12)); }
  if (world === 'selene') for (const dx of [2.5, 5.5, 8.5]) solarTower(ctx, pw.X + pw.w / 2 + dx - 1.5, k);
  // ---- modules
  mods.forEach((p, i) => { ctx.save(); ctx.translate(p.X * k, 0); (M10[p.m] || M7[p.m] || M7.lab)(ctx, p.w, k, t, Wd, i, world, S); ctx.restore(); });
  for (const x of [mods[1].X - mods[1].w / 2 - 5, hub.X + 2, mods[mods.length - 1].X + mods[mods.length - 1].w / 2 + 3]) lightMast(ctx, x, k, t);
  pad(ctx, x0 + L.pad.x, k, t, Wd);
  // ---- the jobs: a cargo run between the freighter and the garage, an EVA pair out to the comms tower
  const gar = mods.find(p => p.m === 'garage'), gx = gar.X + gar.w / 2 + 2.5, px = x0 + L.pad.x - 5.5, r = route(T, [{ x: gx, wait: 4 }, { x: px, wait: 6 }], 2.4);
  if (r.at < 0 && world !== 'selene') for (let i = 0; i < 4; i++) { const ph = (T * 1.2 + i * 0.25) % 1, dx = r.x - r.dir * (3 + ph * 4); const dg = ctx.createRadialGradient(dx * k, -0.6 * k, 0, dx * k, -0.6 * k, (0.6 + ph * 1.4) * k); dg.addColorStop(0, rgba(Wd.dust, 0.35 * (1 - ph))); dg.addColorStop(1, rgba(Wd.dust, 0)); ctx.fillStyle = dg; ctx.fillRect((dx - 2) * k, -2.6 * k, 4 * k, 4 * k); }
  if (r.at < 0 && world === 'selene') { ctx.fillStyle = rgba(Wd.dust, 0.5); for (let i = 0; i < 6; i++) { const ph = (T * 1.5 + i / 6) % 1, dx = r.x - r.dir * (2.6 + ph * 2); ctx.fillRect(dx * k, (-0.4 - Math.sin(ph * Math.PI) * 1.2) * k, Math.max(1, 0.1 * k), Math.max(1, 0.1 * k)); } }   // airless: dust flies in clean arcs
  rover10(ctx, r.x, k, t, r.dir);
  const fx = x0 + L.pad.x, onRoof = [r.x, -3.7], atShip = [fx + 1.5, -4.2]; let crate = null;
  if (r.at === 1) { const f = Math.min(1, Math.max(0, (r.u - 0.15) / 0.6)), e = f * f * (3 - 2 * f); crate = f <= 0 ? atShip : [atShip[0] + (onRoof[0] - atShip[0]) * e, atShip[1] + (onRoof[1] - atShip[1]) * e - Math.sin(e * Math.PI) * 2.5]; }
  else if (r.at === 0) crate = r.u < 0.5 ? [r.x - r.u * 3, -3.7 + r.u * 2] : null; else if (r.leg === 1) crate = onRoof;
  if (crate) { ctx.fillStyle = rgba(C.bone); ctx.fillRect((crate[0] - 0.7) * k, (crate[1] - 0.6) * k, 1.4 * k, 1.2 * k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((crate[0] - 0.7) * k, (crate[1] - 0.15) * k, 1.4 * k, Math.max(0.6, 0.12 * k)); }
  const cm = mods.find(p => p.m === 'comms') || hub, a0 = hub.X + hub.w * 0.4 + 1.5, a1 = cm.X - 1.5;
  for (let i = 0; i < 2; i++) { const e = route(T, [{ x: a0, wait: 5 }, { x: a1 - i * 1.4, wait: 7 }], 1.4, i * 0.8); person(ctx, e.x, k, true, e.dir, e.at === 1); }
  for (const p of mods) { if (p.m === 'isru') vapor(ctx, p.X + p.w / 2 - 0.8, -10.4, k, 0.7, 3, 0.8, 4); if (p.m === 'foundry') vapor(ctx, p.X + 1.4, -12, k, 1, 5, 0.6, 5); }
}
// a more real rover: a cab on a chassis with six wire-mesh wheels on rocker arms, a solar deck, a dish, work lights
function rover10(ctx, x, k, t, dir = 1) {
  ctx.save(); ctx.translate(x * k, 0); ctx.scale(dir, 1);
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.16); ctx.beginPath(); ctx.moveTo(-2.1 * k, -0.6 * k); ctx.lineTo(-1 * k, -1.35 * k); ctx.lineTo(0, -0.6 * k); ctx.moveTo(0, -0.6 * k); ctx.lineTo(1 * k, -1.35 * k); ctx.lineTo(2.1 * k, -0.6 * k); ctx.stroke();
  for (const wx of [-2.1, 0, 2.1]) { ctx.fillStyle = rgba(C.carbon); ctx.beginPath(); ctx.arc(wx * k, -0.6 * k, 0.6 * k, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(170,174,180,0.75)'; ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); ctx.arc(wx * k, -0.6 * k, 0.52 * k, 0, Math.PI * 2); for (let s2 = 0; s2 < 6; s2++) { const a = s2 * Math.PI / 3 + x; ctx.moveTo(wx * k, -0.6 * k); ctx.lineTo((wx + Math.cos(a) * 0.52) * k, (-0.6 + Math.sin(a) * 0.52) * k); } ctx.stroke(); }
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-2.8 * k, -1.55 * k, 5.6 * k, 0.3 * k);
  const g = ctx.createLinearGradient(0, -3.2 * k, 0, -1.25 * k); g.addColorStop(0, rgba(shade(C.bone, 1.03))); g.addColorStop(1, rgba(shade(C.bone, 0.75)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-2.7 * k, -1.25 * k); ctx.lineTo(-2.7 * k, -3 * k); ctx.quadraticCurveTo(-2.7 * k, -3.2 * k, -2.4 * k, -3.2 * k); ctx.lineTo(1.4 * k, -3.2 * k); ctx.quadraticCurveTo(2.9 * k, -3 * k, 2.9 * k, -1.8 * k); ctx.lineTo(2.9 * k, -1.25 * k); ctx.closePath(); ctx.fill();
  ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.9) : rgba(C.glass); ctx.beginPath(); ctx.moveTo(1.2 * k, -3.05 * k); ctx.lineTo(1.6 * k, -3.05 * k); ctx.quadraticCurveTo(2.7 * k, -2.85 * k, 2.75 * k, -2.1 * k); ctx.lineTo(1.2 * k, -2.1 * k); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(C.glass); ctx.fillRect(-1.6 * k, -2.75 * k, 0.6 * k, 0.6 * k); ctx.fillRect(-0.6 * k, -2.75 * k, 0.6 * k, 0.6 * k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-2.9 * k, -2.6 * k, 0.25 * k, 1.1 * k);                                     // suitport hatch at the back
  stripe(ctx, -2.7, -1.9, 5.6, 0.12, k); ctx.fillStyle = rgba(C.cell); ctx.fillRect(-2.4 * k, -3.45 * k, 3 * k, 0.22 * k);    // solar deck
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-2.2 * k, -4.4 * k, 0.1 * k, 1 * k); navLight(ctx, -2.15, -4.5, k, 'strobe', t, 0.7);
  ctx.save(); ctx.translate(0.9 * k, -3.6 * k); ctx.rotate(-0.5); ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.ellipse(0, 0, 0.5 * k, 0.15 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.fillStyle = 'rgba(255,240,210,0.9)'; ctx.fillRect(2.75 * k, -1.7 * k, 0.15 * k, 0.2 * k);
  ctx.restore();
}
const M10 = {
  // Ignis: the crew live inside a lava tube. A rock ridge with the tube's mouth sealed by a pressure bulkhead and airlock.
  tube(ctx, w, k, t, Wd, i) {
    const h = 9; ctx.fillStyle = rgba(shade(Wd.berm, 0.85)); ctx.beginPath(); ctx.moveTo(-w / 2 * k, 0);
    for (let x = -w / 2; x <= w / 2; x += 1) ctx.lineTo(x * k, -(h * Math.sqrt(Math.max(0, 1 - (x / (w / 2)) ** 2)) + Math.sin(x * 1.7) * 0.5) * k); ctx.lineTo(w / 2 * k, 0); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.moveTo(0, 0); for (let x = 0; x <= w / 2; x += 1) ctx.lineTo(x * k, -(h * Math.sqrt(Math.max(0, 1 - (x / (w / 2)) ** 2)) + Math.sin(x * 1.7) * 0.5) * k); ctx.lineTo(w / 2 * k, 0); ctx.fill();
    // the mouth, the bulkhead with a lit airlock, a ring of floodlights, a radiator and a vent stack poking through
    ctx.fillStyle = '#0d0c0c'; ctx.beginPath(); ctx.ellipse(2 * k, 0, 4.6 * k, 5.2 * k, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = rgba(shade(C.bone, 0.88)); ctx.beginPath(); ctx.ellipse(2 * k, 0, 4 * k, 4.6 * k, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); for (let a = 0.3; a < Math.PI; a += 0.4) { ctx.moveTo(2 * k, 0); ctx.lineTo((2 + Math.cos(a) * 4) * k, -Math.sin(a) * 4.6 * k); } ctx.stroke();
    ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.9) : rgba(C.glass); ctx.fillRect(0.8 * k, -2.6 * k, 2.4 * k, 2.6 * k); ctx.fillStyle = rgba(C.orange); ctx.fillRect(0.8 * k, -2.9 * k, 2.4 * k, lw(k, 0.2));
    windows(ctx, -1.2, -3.6, 4, 1.4, k, 0.5, 0.4, 41);
    radiator(ctx, -w * 0.32, -h * 0.74 - 3, 1.6, 3, k, { root: 'bottom' }); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-1.6 * k, (-h - 2) * k, 0.4 * k, 2.4 * k); vapor(ctx, -1.4, -h - 2.2, k, 0.4, 9, 0.5, 3);
    stencil(ctx, 'LAVA TUBE 1', 2, 1.2, k, 0.55, [200, 190, 170], 0.8, 'center');
  },
  // Rubra: the survey helicopter's pad and hangar; it flies a loop out over the plain and comes back to charge
  drone(ctx, w, k, t, Wd, i) {
    ctx.fillStyle = rgba(shade(C.concrete, 0.9)); ctx.fillRect(-w / 2 * k, -0.3 * k, 6 * k, 0.3 * k); ctx.fillStyle = 'rgba(240,240,236,0.6)'; ctx.fillRect((-w / 2 + 2.6) * k, -0.32 * k, 0.8 * k, lw(k, 0.08));
    block(ctx, w / 2 - 3.4, -2.6, 3.2, 2.6, shade(C.bone, 0.92), k); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((w / 2 - 3) * k, -2 * k, 2.4 * k, 2 * k); stencil(ctx, 'SURVEY', w / 2 - 1.8, -2.25, k, 0.38, [80, 80, 80], 0.8, 'center');
    const T = time(), cyc = 40, u = ((T + 7) % cyc) / cyc, hx = -w / 2 + 3;
    let x = hx, y = -0.35, spin = 0;
    if (u > 0.1 && u < 0.9) { const f = (u - 0.1) / 0.8; spin = 1; y = -0.35 - Math.min(1, f * 8, (1 - f) * 8) * 14; x = hx + Math.sin(f * Math.PI * 2) * 26 * (f < 0.5 ? 1 : 1); }
    else if (u >= 0.9 || u <= 0.1) spin = u > 0.05 && u < 0.1 || u > 0.9 && u < 0.95 ? 1 : 0;
    ctx.save(); ctx.translate((x) * k, y * k);
    ctx.fillStyle = rgba(C.bone); ctx.fillRect(-0.5 * k, -0.8 * k, 1 * k, 0.6 * k); ctx.fillStyle = rgba(C.cell); ctx.fillRect(-0.7 * k, -1.85 * k, 1.4 * k, 0.15 * k);
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo(-0.5 * k, -0.2 * k); ctx.lineTo(-0.8 * k, 0); ctx.moveTo(0.5 * k, -0.2 * k); ctx.lineTo(0.8 * k, 0); ctx.moveTo(0, -0.8 * k); ctx.lineTo(0, -1.7 * k); ctx.stroke();
    for (const by of [-1.05, -1.35]) { const bl = spin ? 1.1 * Math.abs(Math.cos(T * 30 + by * 7)) : 1.1; ctx.fillStyle = spin ? 'rgba(60,64,70,0.6)' : rgba(C.graphite); ctx.fillRect(-bl * k, by * k, 2 * bl * k, Math.max(1, 0.06 * k)); }
    ctx.restore();
  },
};

// the game draws its own colony layout (modules where the player built them); this draws one module of it in the v10
// kit. Returns false for a module type this kit does not have, so the game can fall back to its own art.
export function colonyModule10(ctx, m, w, k, t, world, i) {
  const Wd = WORLD2[world] || WORLD2.selene, S = COLONY10[world] || COLONY10.selene, fn = M10[m] || M7[m];
  if (!fn) return false;
  const lo = UNDER[m], hi = OVER[m], d = detail(k) > 0.12;
  if (lo && d) lo(ctx, w, k, t, Wd, i, world, S);
  fn(ctx, w, k, t, Wd, i, world, S);
  if (hi && d) hi(ctx, w, k, t, Wd, i, world, S);
  return true;
}

// ---------------------------------------------------------------- the detail pass (v10.2)
// Every colony module gets the same care the habs got: grounding shadows under it, then panel seams, bolts, rails,
// ladders, lamps that light at night, cable runs, hazard striping and stencils over it, and a few moving parts.
const sh = (ctx, x0, x1, k, h = 0.45, a = 0.32) => { const g = ctx.createLinearGradient(0, 0, 0, h * k); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(((x0 + x1) / 2) * k, 0, ((x1 - x0) / 2 + 0.6) * k, h * k, 0, 0, Math.PI); ctx.fill(); };
const seamsV = (ctx, x0, x1, y0, y1, step, k, a = 0.16) => { ctx.fillStyle = `rgba(0,0,0,${a})`; for (let x = x0 + step; x < x1 - 0.1; x += step) ctx.fillRect(x * k, y0 * k, lw(k, 0.05), (y1 - y0) * k); };
const seamH = (ctx, x0, x1, y, k, a = 0.18) => { ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(x0 * k, y * k, (x1 - x0) * k, lw(k, 0.05)); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x0 * k, (y + 0.05) * k, (x1 - x0) * k, lw(k, 0.04)); };
const bolts = (ctx, x0, x1, y, k, step = 0.5) => { if (detail(k) < 0.35) return; ctx.fillStyle = 'rgba(60,62,66,0.75)'; for (let x = x0 + step / 2; x < x1; x += step) ctx.fillRect((x - 0.04) * k, (y - 0.04) * k, Math.max(0.8, 0.08 * k), Math.max(0.8, 0.08 * k)); };
const aoBand = (ctx, x0, x1, y, k, h = 0.5) => { const g = ctx.createLinearGradient(0, (y - h) * k, 0, y * k); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); ctx.fillStyle = g; ctx.fillRect(x0 * k, (y - h) * k, (x1 - x0) * k, h * k); };
const topLit = (ctx, x0, x1, y, k) => { ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x0 * k, y * k, (x1 - x0) * k, lw(k, 0.08)); };
const ladder = (ctx, x, y0, y1, k) => { ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); for (const dx of [-0.22, 0.22]) { ctx.moveTo((x + dx) * k, y0 * k); ctx.lineTo((x + dx) * k, y1 * k); } for (let y = Math.min(y0, y1) + 0.3; y < Math.max(y0, y1); y += 0.35) { ctx.moveTo((x - 0.22) * k, y * k); ctx.lineTo((x + 0.22) * k, y * k); } ctx.stroke(); };
const rail = (ctx, x0, x1, y, k) => { ctx.strokeStyle = rgba(C.hazard, 0.9); ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); ctx.moveTo(x0 * k, (y - 0.9) * k); ctx.lineTo(x1 * k, (y - 0.9) * k); ctx.moveTo(x0 * k, (y - 0.45) * k); ctx.lineTo(x1 * k, (y - 0.45) * k); for (let x = x0; x <= x1 + 0.01; x += Math.max(0.6, (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 1.2)))) { ctx.moveTo(x * k, y * k); ctx.lineTo(x * k, (y - 0.9) * k); } ctx.stroke(); };
const lamp = (ctx, x, y, k, dir = 1) => { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.18) * k, (y - 0.12) * k, 0.36 * k, 0.24 * k);
  if (night() > 0.3) { const g = ctx.createLinearGradient(0, y * k, 0, (y + 3.2) * k); g.addColorStop(0, 'rgba(255,232,190,0.4)'); g.addColorStop(1, 'rgba(255,232,190,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((x - 0.16) * k, y * k); ctx.lineTo((x + 0.16) * k, y * k); ctx.lineTo((x + 1.4 * dir + 0.8) * k, (y + 3.2) * k); ctx.lineTo((x + 1.4 * dir - 0.8) * k, (y + 3.2) * k); ctx.fill(); ctx.fillStyle = rgba(C.warm); ctx.fillRect((x - 0.14) * k, (y + 0.06) * k, 0.28 * k, 0.08 * k); } };
const hazard = (ctx, x, y, w, h, k) => { ctx.save(); ctx.beginPath(); ctx.rect(x * k, y * k, w * k, h * k); ctx.clip(); ctx.fillStyle = rgba(C.hazard); ctx.fillRect(x * k, y * k, w * k, h * k); ctx.fillStyle = rgba(C.carbon); for (let q = x - h; q < x + w; q += 0.5) { ctx.beginPath(); ctx.moveTo(q * k, (y + h) * k); ctx.lineTo((q + 0.25) * k, (y + h) * k); ctx.lineTo((q + 0.25 + h) * k, y * k); ctx.lineTo((q + h) * k, y * k); ctx.fill(); } ctx.restore(); };
const vents = (ctx, x, y, n, k) => { ctx.fillStyle = 'rgba(20,22,26,0.7)'; for (let j = 0; j < n; j++) ctx.fillRect(x * k, (y + j * 0.18) * k, 0.8 * k, lw(k, 0.07)); };
const cableRun = (ctx, x0, x1, k) => { ctx.strokeStyle = rgba(C.carbon); ctx.lineWidth = lw(k, 0.09); ctx.beginPath(); ctx.moveTo(x0 * k, -0.05 * k); ctx.lineTo(x1 * k, -0.05 * k); ctx.stroke(); ctx.fillStyle = rgba(C.steelD); for (let x = x0 + 0.8; x < x1; x += 1.6) ctx.fillRect((x - 0.08) * k, -0.18 * k, 0.16 * k, 0.18 * k); };
const beacon = (ctx, x, y, k, T, col = [255, 160, 40]) => { ctx.fillStyle = rgba(col, 0.9); ctx.fillRect((x - 0.15) * k, (y - 0.3) * k, 0.3 * k, 0.3 * k); const a = Math.max(0, Math.cos(T * 4)); if (a > 0.3) { const g = ctx.createRadialGradient(x * k, (y - 0.15) * k, 0, x * k, (y - 0.15) * k, 1.2 * k); g.addColorStop(0, rgba(col, 0.6 * a)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect((x - 1.2) * k, (y - 1.35) * k, 2.4 * k, 2.4 * k); } };

const UNDER = {
  hub: (ctx, w, k) => sh(ctx, -w * 0.4, w * 0.4 + 2.4, k, 0.6), tower: (ctx, w, k) => sh(ctx, -3.4, 3.4, k, 0.5), lab: (ctx, w, k) => sh(ctx, -w / 2 + 0.8, w / 2, k),
  garage: (ctx, w, k) => sh(ctx, -w / 2 + 0.5, w / 2, k, 0.4), ice: (ctx, w, k) => sh(ctx, -w * 0.35, w * 0.4, k), he3: (ctx, w, k) => sh(ctx, w * 0.1, w * 0.5, k),
  isru: (ctx, w, k) => sh(ctx, -w / 2 + 0.5, w / 2, k), mine: (ctx, w, k) => sh(ctx, w / 2 - 4.6, w / 2, k), foundry: (ctx, w, k) => sh(ctx, -w / 2 + 0.5, w / 2, k),
  store: (ctx, w, k) => sh(ctx, -w / 2 + 0.6, w / 2, k), comms: (ctx, w, k) => sh(ctx, -2, 4, k), solar: (ctx, w, k) => sh(ctx, w / 2 - 2.6, w / 2, k), drone: (ctx, w, k) => sh(ctx, w / 2 - 3.6, w / 2, k),
};

const OVER = {
  hub(ctx, w, k, t) {
    const x0 = -w * 0.39, x1 = w * 0.39, T = time();
    seamsV(ctx, x0, x1, -6.4, -1.4, 1.8, k); seamH(ctx, x0, x1, -5.0, k, 0.1); bolts(ctx, x0, x1, -1.6, k, 0.6); aoBand(ctx, x0, x1, -1.4, k, 0.9); topLit(ctx, x0, x1, -6.4, k);
    // window frames, a door canopy over the airlock with a lamp, steps down from it, a roof hatch with handrails
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let j = 0; j < 5; j++) ctx.fillRect((-w * 0.26 + j * 1.6 - 0.05) * k, (-5.4 + 0.5) * k, 0.9 * k, lw(k, 0.07));
    ctx.fillStyle = rgba(shade(C.bone, 0.7)); ctx.fillRect((w * 0.36 - 0.2) * k, -3.7 * k, 2.8 * k, 0.3 * k); lamp(ctx, w * 0.36 + 1.2, -3.4, k);
    ctx.fillStyle = rgba(C.steelD); for (let q = 0; q < 3; q++) ctx.fillRect((w * 0.36 + 2.4 + q * 0.35) * k, (-1 + q * 0.33) * k, 0.5 * k, lw(k, 0.08));
    rail(ctx, -2.4, 2.4, -9.2, k); block(ctx, -0.8, -10.0, 1.6, 0.7, C.steelD, k);
    // a ground cable to the next module, a weather mast and a slowly sweeping camera, and a nameplate badge
    cableRun(ctx, x1 + 2.4, w / 2, k); ctx.fillStyle = rgba(C.steel); ctx.fillRect((x1 - 1) * k, -8.4 * k, 0.1 * k, 1.6 * k);
    ctx.save(); ctx.translate((x1 - 0.95) * k, -8.4 * k); ctx.rotate(Math.sin(T * 0.4) * 0.6); ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-0.25 * k, -0.15 * k, 0.5 * k, 0.3 * k); ctx.restore();
    hazard(ctx, x0, -1.4, 0.8, 0.4, k); hazard(ctx, x1 - 0.8, -1.4, 0.8, 0.4, k);
  },
  tower(ctx, w, k, t) {
    // a walkway round the deck line with a rail, a ladder up the side, bands of bolts, bracing between the legs
    seamsV(ctx, -3, 3, -11.5, -2.4, 1.5, k, 0.12); bolts(ctx, -3, 3, -6.9, k, 0.5); bolts(ctx, -3, 3, -2.6, k, 0.5); aoBand(ctx, -3, 3, -2.4, k, 0.8);
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-3.6 * k, -7.0 * k, 7.2 * k, 0.18 * k); rail(ctx, -3.6, 3.6, -7.0, k);
    ladder(ctx, 3.3, -6.9, 0, k);
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo(-2.8 * k, -1.2 * k); ctx.lineTo(2.8 * k, -0.4 * k); ctx.moveTo(2.8 * k, -1.2 * k); ctx.lineTo(-2.8 * k, -0.4 * k); ctx.stroke();
    lamp(ctx, -2.2, -7.3, k, -1); navLight(ctx, 0, -12.4, k, 'red', t, 0.7);
    stencil(ctx, 'DECK 2', 0, -8.2, k, 0.4, [80, 80, 80], 0.75, 'center'); stencil(ctx, 'DECK 1', 0, -3.6, k, 0.4, [80, 80, 80], 0.75, 'center');
  },
  lab(ctx, w, k, t, Wd, i) {
    const x0 = -w / 2 + 0.8, x1 = w / 2 - 0.8, T = time();
    seamsV(ctx, x0 + 0.6, x1 - 0.6, -4.9, -1.1, 2.2, k); bolts(ctx, x0 + 0.6, x1 - 0.6, -4.7, k, 0.6); aoBand(ctx, x0, x1, -1.1, k, 1.1);
    // glovebox ports on the sample box, a rack of sample cases, a spinning anemometer on the mast, a lamp, a stencil
    ctx.fillStyle = rgba(C.carbon); for (const dx of [0.35, 0.85]) { ctx.beginPath(); ctx.arc((w / 2 - 0.9 + dx) * k, -1.7 * k, 0.17 * k, 0, Math.PI * 2); ctx.fill(); }
    for (let q = 0; q < 3; q++) block(ctx, x0 + 0.2 + q * 0.9, -0.7, 0.8, 0.7, q === 1 ? C.sci : shade(C.bone, 0.8), k);
    ctx.save(); ctx.translate((w * 0.3 + 0.06) * k, -6.6 * k); const c = Math.cos(T * 6);
    ctx.fillStyle = rgba(C.steel); ctx.fillRect(-0.7 * Math.abs(c) * k, -0.04 * k, 1.4 * Math.abs(c) * k, 0.08 * k); ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.arc(0.7 * c * k, 0, 0.12 * k, 0, Math.PI * 2); ctx.arc(-0.7 * c * k, 0, 0.12 * k, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    lamp(ctx, -w * 0.1, -5.1, k); stencil(ctx, 'SCIENCE ' + (i + 1), 0, -2.0, k, 0.42, [70, 80, 100], 0.8, 'center');
  },
  garage(ctx, w, k, t) {
    const x0 = -w / 2 + 0.5, x1 = w / 2 - 5, T = time();
    seamsV(ctx, x0, x1, -4.2, 0, 1.4, k, 0.12); aoBand(ctx, x0, x1, 0, k, 0.6); topLit(ctx, x0, x1, -4.5, k);
    ctx.fillStyle = 'rgba(160,180,200,0.35)'; for (let q = 0; q < 4; q++) ctx.fillRect((x0 + 1.25 + q * 1.2) * k, -3.0 * k, 0.9 * k, 0.35 * k);      // door windows
    hazard(ctx, x0 + 1.0, -3.65, 5.0, 0.25, k); lamp(ctx, x0 + 3.5, -4.0, k);
    // a charging post with its cable to the rover, a rooftop radiator, a tool rack
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x1 + 0.3) * k, -1.6 * k, 0.35 * k, 1.6 * k); ctx.fillStyle = 'rgba(120,230,150,0.9)'; ctx.fillRect((x1 + 0.38) * k, -1.4 * k, 0.18 * k, 0.12 * k);
    ctx.strokeStyle = rgba(C.carbon); ctx.lineWidth = lw(k, 0.07); ctx.beginPath(); ctx.moveTo((x1 + 0.5) * k, -1.1 * k); ctx.quadraticCurveTo((x1 + 1.4) * k, -0.1 * k, (w / 2 - 3.6) * k, -0.9 * k); ctx.stroke();
    radiator(ctx, x0 + 7, -6.4, 2.2, 1.8, k, { root: 'bottom' });
    stencil(ctx, 'ROVER BAY', x0 + 7.4, -3.75, k, 0.4, [80, 80, 80], 0.8, 'center');
  },
  mine(ctx, w, k, t, Wd, i) {
    const T = time(), sx = 1.2, h = 3.2, bx = w / 2 - 4.4;
    // ore riding up the conveyor, a rotating beacon on the excavator, its cab window and track treads
    const ax = sx, ay = -h - 0.3, bx2 = w / 2 - 3.8, by = -5.6;
    for (let q = 0; q < 5; q++) { const f = ((T * 0.12 + q / 5) % 1), x = ax + (bx2 - ax) * f, y = ay + (by - ay) * f; ctx.fillStyle = rgba(shade(Wd.dust, 0.75)); ctx.beginPath(); ctx.ellipse(x * k, (y - 0.25) * k, 0.3 * k, 0.18 * k, 0, 0, Math.PI * 2); ctx.fill(); }
    const ex = -w / 2 + 3.8; ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.8) : rgba(C.glass); ctx.fillRect((ex + 0.3) * k, -2.0 * k, 0.9 * k, 0.6 * k);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; for (let x = ex - 1.7; x < ex + 1.8; x += 0.4) ctx.fillRect(x * k, -0.7 * k, lw(k, 0.06), 0.7 * k);
    beacon(ctx, ex - 0.6, -2.2, k, T);
    // the processor: seams, vents, a ladder to its roof with a rail, an outfall chute, a lamp and a stencil
    seamsV(ctx, bx, bx + 4.2, -6.4, 0, 1.4, k, 0.14); aoBand(ctx, bx, bx + 4.2, 0, k, 0.8); vents(ctx, bx + 0.4, -2.6, 4, k);
    ladder(ctx, bx + 3.9, -6.4, 0, k); rail(ctx, bx + 0.2, bx + 4.0, -6.4, k); lamp(ctx, bx + 1.2, -5.9, k, -1);
    ctx.fillStyle = rgba(C.steelD); ctx.beginPath(); ctx.moveTo((bx + 0.2) * k, -1.4 * k); ctx.lineTo((bx - 1.0) * k, -0.4 * k); ctx.lineTo((bx - 0.6) * k, -0.4 * k); ctx.lineTo((bx + 0.2) * k, -1.0 * k); ctx.fill();
    stencil(ctx, 'REGOLITH', bx + 2.1, -3.3, k, 0.4, [200, 200, 200], 0.8, 'center');
  },
  ice(ctx, w, k, t) {
    const tx = w * 0.12;
    // tank: weld seams, a caged ladder, a top platform with rail, valve wheels; hazard band at the derrick foot
    seamH(ctx, tx - 1.7, tx + 1.7, -2.6, k); seamH(ctx, tx - 1.7, tx + 1.7, -4.4, k); aoBand(ctx, tx - 1.7, tx + 1.7, -1, k, 0.8);
    ladder(ctx, tx + 1.9, -5.8, 0, k); rail(ctx, tx - 1.2, tx + 1.2, -6.4, k);
    ctx.strokeStyle = rgba([200, 60, 50]); ctx.lineWidth = lw(k, 0.07); for (const vx of [tx - 2.2, -w * 0.3 + 1.6]) { ctx.beginPath(); ctx.arc(vx * k, -1.55 * k, 0.22 * k, 0, Math.PI * 2); ctx.stroke(); }
    hazard(ctx, -w * 0.3 - 1, -0.3, 2, 0.3, k); cableRun(ctx, tx + 2.4, w / 2, k);
  },
  he3(ctx, w, k, t, Wd, i) {
    const u = (Math.sin(t * 0.15 + i) + 1) / 2, cx = -w * 0.22 + u * 2, T = time(), px = w * 0.12;
    // harvester: track links, a cab with a lit window, a beacon, a hazard nose
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect((cx - 3.4) * k, -1.1 * k, 6.8 * k, lw(k, 0.1));
    for (const s2 of [-2.6, 2.6]) { ctx.fillStyle = rgba(C.steelD); ctx.beginPath(); ctx.arc((cx + s2) * k, -0.5 * k, 0.45 * k, 0, Math.PI * 2); ctx.fill(); }
    block(ctx, cx + 1.2, -5, 1.8, 1.2, shade(C.bone, 0.9), k); ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.85) : rgba(C.glass); ctx.fillRect((cx + 1.45) * k, -4.75 * k, 1.3 * k, 0.55 * k);
    beacon(ctx, cx + 2.1, -5, k, T + i); hazard(ctx, cx - 3.4, -3.9, 1.0, 0.3, k);
    // plant: seams, a ladder, a rail on the roof, a lamp; dewars: weld bands and a frost cap
    seamsV(ctx, px, px + 3.2, -4.6, 0, 1.1, k, 0.13); aoBand(ctx, px, px + 3.2, 0, k, 0.6); ladder(ctx, px - 0.25, -4.6, 0, k); rail(ctx, px, px + 3.2, -4.6, k); lamp(ctx, px + 2.4, -4.3, k);
    for (const dx of [w * 0.34, w * 0.46]) { seamH(ctx, dx - 0.8, dx + 0.8, -1.2, k); ctx.fillStyle = 'rgba(232,240,250,0.55)'; ctx.fillRect((dx - 0.8) * k, -3.6 * k, 1.6 * k, 0.25 * k); }
  },
  isru(ctx, w, k, t, Wd, i) {
    const T = time(), x0 = -w / 2 + 0.5;
    // the skid: seams, gauges and a control panel with blinking status lights; tanks: platforms, ladders, weld bands
    seamsV(ctx, x0, x0 + 5, -3.2, 0, 1.25, k, 0.15); aoBand(ctx, x0, x0 + 5, 0, k, 0.6);
    ctx.fillStyle = rgba(C.bone); for (const gx of [0.7, 1.5]) { ctx.beginPath(); ctx.arc((x0 + gx) * k, -1.4 * k, 0.26 * k, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = rgba(C.carbon); ctx.fillRect((x0 + 2.6) * k, -1.9 * k, 1.8 * k, 1 * k);
    for (let j = 0; j < 4; j++) { const on = ((T * 1.5 + j * 0.37) % 1) < 0.5; ctx.fillStyle = on ? 'rgba(120,230,150,0.95)' : 'rgba(60,80,70,0.8)'; ctx.fillRect((x0 + 2.8 + j * 0.4) * k, -1.7 * k, 0.2 * k, 0.14 * k); }
    for (const dx of [0.8, 3.6]) { seamH(ctx, dx - 1.2, dx + 1.2, -2.8, k); seamH(ctx, dx - 1.2, dx + 1.2, -5.2, k); bolts(ctx, dx - 1.2, dx + 1.2, -8.2, k, 0.4); }
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-0.6 * k, -8.6 * k, 5.6 * k, 0.16 * k); rail(ctx, -0.6, 5.0, -8.6, k); ladder(ctx, 2.2, -8.5, 0, k);
    stencil(ctx, 'CH4 · LOX', 2.2, -4.0, k, 0.42, [70, 70, 70], 0.8, 'center'); lamp(ctx, x0 + 1, -3.4, k);
    vapor(ctx, w / 2 - 0.78, -10.4, k, 0.3, i + 5, 0.4, 2);
  },
  foundry(ctx, w, k, t, Wd, i) {
    const x0 = -w / 2 + 0.5, T = time();
    // the shed: seams, a roll door, vents, a lamp; the tower: a ladder, platforms, heat shimmer at the top
    seamsV(ctx, x0, x0 + 7, -4.6, 0, 1.4, k, 0.15); aoBand(ctx, x0, x0 + 7, 0, k, 0.6); vents(ctx, x0 + 5.4, -3.9, 4, k);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect((x0 + 1.4) * k, -2.3 * k, 3.2 * k, 2.3 * k); ctx.fillStyle = 'rgba(255,255,255,0.06)'; for (let y = -2.1; y < 0; y += 0.35) ctx.fillRect((x0 + 1.4) * k, y * k, 3.2 * k, lw(k, 0.04));
    const fl = 0.75 + 0.25 * Math.sin(t * 3 + i); ctx.fillStyle = `rgba(255,${140 + 40 * fl | 0},70,${0.7 * fl})`; ctx.fillRect((x0 + 1.6) * k, -1.2 * k, 2.8 * k, 1.2 * k);   // the pour, seen through the door
    lamp(ctx, x0 + 3, -4.9, k); ladder(ctx, 2.9, -10.8, 0, k);
    for (const py of [-4, -8]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-0.2 * k, py * k, 3.6 * k, 0.15 * k); rail(ctx, -0.2, 3.4, py, k); }
    ctx.fillStyle = `rgba(255,200,150,${0.08 + 0.05 * Math.sin(T * 5)})`; ctx.beginPath(); ctx.ellipse(1.4 * k, -13.2 * k, 1.8 * k, 1.2 * k, 0, 0, Math.PI * 2); ctx.fill();
    stencil(ctx, 'SMELTER', x0 + 3.0, -3.3, k, 0.45, [200, 200, 200], 0.8, 'center');
  },
  store(ctx, w, k, t, Wd, i) {
    const T = time(), tx = w / 2 - 1.4;
    // a pallet rack, a little cargo robot shuttling crates along the front, the tank's ladder and bands
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); ctx.moveTo((-w / 2 + 0.3) * k, 0); ctx.lineTo((-w / 2 + 0.3) * k, -3.2 * k); ctx.stroke();
    const u = (Math.sin(T * 0.25 + i) + 1) / 2, rx = -w / 2 + 1 + u * (w - 4.6);
    block(ctx, rx - 0.5, -0.7, 1, 0.5, C.hazard, k); ctx.fillStyle = rgba(C.carbon); for (const dx of [-0.3, 0.3]) { ctx.beginPath(); ctx.arc((rx + dx) * k, -0.15 * k, 0.15 * k, 0, Math.PI * 2); ctx.fill(); }
    if (u > 0.1 && u < 0.9) block(ctx, rx - 0.4, -1.4, 0.8, 0.7, shade(C.bone, 0.85), k);
    beacon(ctx, rx, -0.7, k, T * 1.3, [255, 190, 60]);
    seamH(ctx, tx - 1.1, tx + 1.1, -1.6, k); ladder(ctx, tx + 1.3, -4, 0, k); bolts(ctx, tx - 1.1, tx + 1.1, -3.9, k, 0.4);
    stencil(ctx, 'DEPOT', tx, -2.4, k, 0.4, [70, 70, 70], 0.8, 'center');
  },
  comms(ctx, w, k, t) {
    // guy wires to ground anchors, panel antennas and a ladder on the mast, an equipment shelter with its AC unit,
    // the waveguide from the dish to the shelter
    ctx.strokeStyle = 'rgba(200,204,210,0.5)'; ctx.lineWidth = lw(k, 0.03); ctx.beginPath(); for (const s2 of [-1, 1]) { ctx.moveTo(0, -14 * k); ctx.lineTo(s2 * 6 * k, 0); ctx.moveTo(0, -8 * k); ctx.lineTo(s2 * 4.2 * k, 0); } ctx.stroke();
    ctx.fillStyle = rgba(C.steelD); for (const s2 of [-1, 1]) ctx.fillRect((s2 * 6 - 0.25) * k, -0.2 * k, 0.5 * k, 0.2 * k);
    for (const [py, s2] of [[-16, -1], [-16, 1], [-10, -1]]) block(ctx, s2 < 0 ? -0.95 : 0.45, py, 0.5, 1.4, shade(C.bone, 0.9), k);
    ladder(ctx, 0, -17.5, 0, k);
    block(ctx, -3.6, -2, 2.2, 2, shade(C.bone, 0.9), k); ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-3.1 * k, -1.5 * k, 0.7 * k, 1.5 * k);
    block(ctx, -1.6, -1, 0.8, 0.8, C.steel, k); vents(ctx, -1.5, -0.85, 3, k); lamp(ctx, -2.5, -2.1, k, -1);
    ctx.strokeStyle = rgba(C.carbon); ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); ctx.moveTo(1.9 * k, -2.4 * k); ctx.quadraticCurveTo(0.6 * k, -2.6 * k, -1.4 * k, -1.6 * k); ctx.stroke();
  },
  reactor(ctx, w, k, t, Wd) {
    const T = time();
    // a fence line with hazard signs, a power-conversion box with blinking lights, a cable trench back to the base,
    // the berm's texture
    if (detail(k) > 0.3) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let q = 0; q < 26; q++) { const x = -w / 2 + 3 + hash(q * 3.1) * (w - 6), y = -0.4 - hash(q * 7.7) * 2.4; ctx.beginPath(); ctx.ellipse(x * k, y * k, 0.25 * k, 0.12 * k, 0, 0, Math.PI * 2); ctx.fill(); } }
    block(ctx, w / 2 - 6, -4.2, 2.6, 1.6, C.steelD, k); vents(ctx, w / 2 - 5.7, -3.9, 3, k);
    for (let j = 0; j < 3; j++) { const on = ((T * 0.8 + j * 0.33) % 1) < 0.4; ctx.fillStyle = on ? 'rgba(255,190,80,0.95)' : 'rgba(90,70,40,0.8)'; ctx.fillRect((w / 2 - 4.2 + j * 0.3) * k, -3.5 * k, 0.18 * k, 0.14 * k); }
    ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); for (let x = -w / 2 + 0.8; x < w / 2 - 0.6; x += 1.2) { ctx.moveTo(x * k, 0); ctx.lineTo(x * k, -1.1 * k); } ctx.moveTo((-w / 2 + 0.8) * k, -1.0 * k); ctx.lineTo((w / 2 - 0.8) * k, -1.0 * k); ctx.moveTo((-w / 2 + 0.8) * k, -0.55 * k); ctx.lineTo((w / 2 - 0.8) * k, -0.55 * k); ctx.stroke();
    hazardSign(ctx, -w / 2 + 1.6, k); cableRun(ctx, -w / 2, w / 2, k);
  },
  solar(ctx, w, k, t, Wd, i) {
    const T = time();
    // footings under each post, a cleaning robot crawling along the front row brushing off dust, inverter details
    ctx.fillStyle = rgba(C.concrete || [150, 146, 138]); for (let x = -w / 2 + 1; x < w / 2 - 2; x += 4.2) ctx.fillRect((x + 1.45) * k, -0.2 * k, 0.75 * k, 0.2 * k);
    const nRows = Math.max(1, Math.floor((w - 3) / 4.2)), u = ((T * 0.03 + i * 0.3) % 1), row = Math.floor(u * nRows), f = (u * nRows) % 1, x = -w / 2 + 1 + row * 4.2 + 1.8 + (f - 0.5) * 3.2;
    ctx.save(); ctx.translate(x * k, -1.7 * k); ctx.rotate(-0.42); block(ctx, -0.35, -0.55, 0.7, 0.35, C.bone, k); ctx.fillStyle = rgba(C.orange); ctx.fillRect(-0.35 * k, -0.25 * k, 0.7 * k, lw(k, 0.06));
    ctx.fillStyle = 'rgba(220,210,190,0.35)'; ctx.fillRect(-0.5 * k, -0.2 * k, 0.15 * k, 0.15 * k); ctx.restore();
    const ix = w / 2 - 2.4; vents(ctx, ix + 0.3, -1.9, 4, k); ctx.fillStyle = 'rgba(120,230,150,0.9)'; ctx.fillRect((ix + 1.6) * k, -1.8 * k, 0.2 * k, 0.12 * k); hazard(ctx, ix, -0.3, 2.2, 0.3, k);
    stencil(ctx, 'ARRAY ' + (i + 1), ix + 1.1, -0.6, k, 0.3, [80, 80, 80], 0.8, 'center');
  },
  drone(ctx, w, k, t) {
    const T = time(), px = -w / 2 + 3;
    // the pad's H and ring, blinking edge lights, a charger cable, the hangar's seams and a lamp
    ctx.strokeStyle = 'rgba(240,240,236,0.55)'; ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.ellipse(px * k, -0.31 * k, 2.2 * k, 0.08 * k, 0, 0, Math.PI * 2); ctx.stroke();
    for (const dx of [-2.8, -1, 1, 2.8]) { const on = ((T * 1.2 + dx) % 1.2) < 0.3; ctx.fillStyle = on ? 'rgba(120,200,255,0.95)' : 'rgba(60,80,100,0.8)'; ctx.fillRect((px + dx - 0.1) * k, -0.42 * k, 0.2 * k, 0.12 * k); }
    seamsV(ctx, w / 2 - 3.4, w / 2 - 0.2, -2.6, 0, 0.8, k, 0.12); topLit(ctx, w / 2 - 3.4, w / 2 - 0.2, -2.6, k); lamp(ctx, w / 2 - 1.8, -2.5, k, -1);
    cableRun(ctx, px + 2.5, w / 2 - 3.4, k);
  },
};
