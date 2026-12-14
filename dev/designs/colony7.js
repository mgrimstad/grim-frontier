// v7 colonies: flat, clean, and planned like a real surface outpost. Each world has its own module set and its own
// power and industry, laid out the way NASA / ESA base studies do it: the reactor a few hundred metres out behind a
// berm with a cable run back; the pressurised core (hub, habs, lab, greenhouse) joined by tunnels; industry downwind;
// the landing pad well clear behind a blast wall, with the program's Cargo Freighter (the same ship as the launch
// complex) standing on it. Rovers, light masts, cable trays, tracks and containers make it lived in, not dirty.
import { C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, block, truss, radiator, dish, navLight, windows, stencil, stripe, pipe, cable, hash, night, bell, mark, solarArray, style, time, vapor, person, route } from '../kit.js';
import * as LA from '../../js/launchers.js';
import { WORLD2 } from './colony.js';

// module footprints (m). Pressurised modules are joined by tunnels; 'yard' modules stand apart with a gap.
const W7 = { hub: 16, hab: 13, habx: 12, tower: 9, lab: 11, farm: 16, garage: 14, mine: 15, ice: 12, he3: 15, isru: 15, foundry: 16, store: 11, comms: 7 };
const PRESS = new Set(['hub', 'hab', 'habx', 'tower', 'lab', 'farm', 'garage']);
export const COLONY7 = {
  selene: { core: ['garage', 'hab', 'hub', 'habx', 'lab', 'tower'], yard: ['ice', 'he3', 'store', 'comms'], power: 'reactor', name: 'SELENE BASE' },
  rubra: { core: ['garage', 'farm', 'hab', 'hub', 'tower', 'lab', 'farm'], yard: ['isru', 'mine', 'store', 'comms'], power: 'solar', name: 'RUBRA COLONY' },
  ignis: { core: ['garage', 'hab', 'hub', 'lab'], yard: ['foundry', 'mine', 'he3', 'comms'], power: 'reactor', name: 'IGNIS FOUNDRY' },
};
export function colonyLayout7(world) {
  const S = COLONY7[world] || COLONY7.selene, out = [];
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
    for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((s * w * 0.3 - 0.9) * k, -1.3 * k, 1.8 * k, 1.3 * k); }
    cylH(ctx, -w / 2 + 1.2, -3.4, w - 2.4, 4.6, C.bone, k, { seg: (w - 2.4) / 4, stringers: true });
    for (const s of [-1, 1]) { ctx.fillStyle = rgba(shade(C.bone, 0.82)); ctx.beginPath(); ctx.ellipse(s * (w / 2 - 1.2) * k, -3.4 * k, 1.2 * k, 2.3 * k, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.fill(); }
    windows(ctx, -w * 0.32, -4.1, 6, (w * 0.64) / 6, k, 0.55, 0.45, 9 + i);
    radiator(ctx, -1.5, -7.6, 3, 1.9, k, { root: 'top' });
  },
  habx(ctx, w, k, t, Wd, i) {
    // an expandable (inflatable) habitat: soft hull with restraint straps, a rigid core ring at each end
    skids(ctx, w, k);
    const r = 3.3, cy = -1.1 - r;
    const g = ctx.createLinearGradient(0, (cy - r) * k, 0, (cy + r) * k); g.addColorStop(0, rgba(shade(C.bone, 0.92))); g.addColorStop(0.25, rgba(shade(C.bone, 1.04))); g.addColorStop(0.8, rgba(shade(C.bone, 0.66))); g.addColorStop(1, rgba(shade(C.bone, 0.55)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, cy * k, (w / 2 - 0.6) * k, r * k, 0, 0, Math.PI * 2); ctx.fill();
    if (detail(k) > 0.15) { ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = lw(k, 0.05);
      for (let s = -3; s <= 3; s++) { const xx = s * (w / 2 - 0.6) / 3.6; ctx.beginPath(); ctx.ellipse(0, cy * k, Math.abs(xx) * k + 0.01, r * k, 0, -Math.PI / 2, Math.PI / 2, xx < 0); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(0, cy * k, (w / 2 - 0.6) * k, r * 0.35 * k, 0, 0, Math.PI * 2); ctx.stroke(); }
    for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((s * (w / 2 - 0.6) - 0.35) * k, (cy - 1.2) * k, 0.7 * k, 2.4 * k); }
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
    ctx.fillStyle = rgba([70, 112, 64], 0.9); for (const yy of [-1.2, -2.6]) for (let x = x0 + 0.6; x < x1 - 0.6; x += 0.9) { ctx.beginPath(); ctx.ellipse(x * k, yy * k, 0.42 * k, 0.4 * k, 0, Math.PI, 0); ctx.fill(); }
    ctx.fillStyle = rgba(C.steelD); for (const yy of [-1.2, -2.6]) ctx.fillRect((x0 + 0.3) * k, yy * k, (x1 - x0 - 0.6) * k, lw(k, 0.1));
    ctx.strokeStyle = rgba(C.bone, 0.8); ctx.lineWidth = lw(k, 0.1); for (let x = x0 + 1.6; x < x1 - 0.5; x += 1.8) { ctx.beginPath(); ctx.moveTo(x * k, -0.5 * k); ctx.lineTo(x * k, -h * k); ctx.stroke(); }
    ctx.strokeStyle = rgba(C.bone, 0.9); ctx.lineWidth = lw(k, 0.14); ctx.beginPath(); ctx.moveTo(x0 * k, -2.4 * k); ctx.quadraticCurveTo(x0 * k, -h * k, (x0 + 2) * k, -h * k); ctx.lineTo((x1 - 2) * k, -h * k); ctx.quadraticCurveTo(x1 * k, -h * k, x1 * k, -2.4 * k); ctx.stroke();
    cylV(ctx, w / 2 - 1.2, 0, 2, 3.4, mix(C.bone, C.steel, 0.3), k, { dome: 0.4 });
  },
  garage(ctx, w, k, t, Wd, i) {
    // the rover garage: a low hangar with a suitport wall and a rover parked out front
    block(ctx, -w / 2 + 0.5, -4.2, w - 5.5, 4.2, shade(C.bone, 0.94), k);
    ctx.fillStyle = rgba(shade(C.bone, 0.7)); ctx.fillRect((-w / 2 + 0.5) * k, -4.5 * k, (w - 5.5) * k, 0.3 * k);
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((-w / 2 + 1.5) * k, -3.4 * k, 5 * k, 3.4 * k);                  // door
    if (detail(k) > 0.3) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; for (let y = -3.1; y < 0; y += 0.5) ctx.fillRect((-w / 2 + 1.5) * k, y * k, 5 * k, lw(k, 0.04)); }
    for (const s of [0, 1]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((w / 2 - 7.2 + s * 1.1) * k, -2.8 * k, 0.8 * k, 1.3 * k); }        // suitports
    rover(ctx, w / 2 - 2.6, k, t, -1);
  },
  ice(ctx, w, k, t, Wd, i) {
    truss(ctx, -w * 0.3, 0, -w * 0.3, -8, 0.6, k, C.steelD); ctx.fillStyle = rgba(C.steelD); ctx.fillRect((-w * 0.3 - 1) * k, -8.4 * k, 2 * k, 0.4 * k);
    skids(ctx, 6, k);
    cylV(ctx, w * 0.12, -1, 3.4, 4.8, mix(C.steel, C.bone, 0.35), k, { dome: 0.45 });
    ctx.fillStyle = rgba(C.sci, 0.85); ctx.fillRect((w * 0.12 - 1.7) * k, -3.6 * k, 3.4 * k, lw(k, 0.3));
    radiator(ctx, w * 0.3, -6, 2.4, 4.6, k);
    pipe(ctx, -w * 0.3, -1, w * 0.12 - 1.7, -1.4, k, 0.22, C.steel);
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
  },
};
function hazardSign(ctx, x, k) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.06) * k, -2 * k, 0.12 * k, 2 * k); ctx.fillStyle = rgba(C.hazard); ctx.beginPath(); ctx.moveTo((x - 0.5) * k, -1.6 * k); ctx.lineTo(x * k, -2.5 * k); ctx.lineTo((x + 0.5) * k, -1.6 * k); ctx.fill(); }
// Selene's power alternative: tall vertical solar masts that track the low polar sun (used in the polar variant)
export function solarTower(ctx, x, k) { truss(ctx, x, 0, x, -14, 0.5, k, C.steelD); solarArray(ctx, x, -13.5, 9, 1.6, k, 1); }
