// Orbital colony buildings by level (1..5): on the Jovus refinery and the Aurelia skyhook every module sent of a kind
// grows that kind's section of the station instead of adding another copy. Each function draws its section centred on
// the station's spine (y = 0), returns its length, and keeps clear of the truss above (y < -5).
import { C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, truss, radiator, dish, port, navLight, windows, stencil, pipe, block, hash, time, vapor, foil, rcs, solarArray } from '../kit.js';
import { drawModule2, MOD2 } from './craft.js';

const at = (ctx, x, y, k, fn) => { ctx.save(); ctx.translate(x * k, y * k); fn(); ctx.restore(); };
const can = (ctx, m, x, k, t, seed) => at(ctx, x, 0, k, () => drawModule2(ctx, m, k, t, seed));
// a pressurised tunnel between two sections: a short ribbed cylinder with berthing rings at both ends
export function collar(ctx, x0, x1, d, k) {
  if (x1 - x0 < 0.05) return;
  const len = x1 - x0;
  cylH(ctx, x0, 0, len, d, mix(C.bone, C.steel, 0.4), k, { seg: len > 2 ? 0.8 : 0.3 });
  ctx.fillStyle = rgba(C.graphite); for (const x of [x0, x1 - 0.12]) ctx.fillRect(x * k, -d / 2 * k, 0.12 * k, d * k);
  if (len > 2 && detail(k) > 0.15) { // a long tunnel: berthing rings at both ends, a yellow handrail run, an EVA hatch, a work light
    ctx.fillStyle = rgba(shade(C.steel, 0.8)); for (const x of [x0 + 0.12, x1 - 0.42]) ctx.fillRect(x * k, (-d / 2 - 0.12) * k, 0.3 * k, (d + 0.24) * k);
    ctx.strokeStyle = rgba(C.hazard, 0.9); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo((x0 + 0.6) * k, (-d / 2 - 0.25) * k); ctx.lineTo((x1 - 0.6) * k, (-d / 2 - 0.25) * k);
    for (let x = x0 + 0.6; x <= x1 - 0.6 + 0.01; x += Math.max(0.8, (len - 1.2) / Math.max(1, Math.round((len - 1.2) / 1.2)))) { ctx.moveTo(x * k, (-d / 2 - 0.25) * k); ctx.lineTo(x * k, (-d / 2) * k); } ctx.stroke();
    const hx = x0 + len * 0.5; ctx.fillStyle = rgba(shade(C.bone, 0.75)); ctx.beginPath(); ctx.arc(hx * k, 0, d * 0.28 * k, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(C.graphite); ctx.lineWidth = lw(k, 0.06); ctx.stroke(); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((hx - d * 0.04) * k, -d * 0.2 * k, d * 0.08 * k, d * 0.4 * k);
    navLight(ctx, x0 + 0.5, d / 2 + 0.15, k, 'white', time(), x0);
  }
}
// a node: a short fat cylinder with berthing ports on its faces (they join the sections; ports point down for things
// that hang below)
function node(ctx, x, k, down = false, up = false) {
  cylH(ctx, x - 1.3, 0, 2.6, 3.2, mix(C.bone, C.steel, 0.2), k, { seg: 1.3, end: 'both' });
  if (down) port(ctx, x, 1.6, k, Math.PI / 2, 1.3);
  if (up) port(ctx, x, -1.6, k, -Math.PI / 2, 1.3);
}
// an inflatable (expandable) habitat: a ribbed soft hull, woven straps, a band of small round windows
// the habitat hung under each crew node: the inflatable bubble, or (proposals) a soft-goods drum, a telescoping
// rigid hab, or a rigid module berthed upright
let INFL = 'drum';            // (Mike's pick: the soft-goods drum)
export const setInfl = v => { INFL = v || 'drum'; };
function inflatable(ctx, x, y, rx, ry, k, t, seed) {
  if (INFL === 'drum') return drumHab(ctx, x, y, rx, ry, k, t, seed);
  if (INFL === 'telescope') return telescopeHab(ctx, x, y, rx, ry, k, t, seed);
  if (INFL === 'rigid') return rigidHab(ctx, x, y, rx, ry, k, t, seed);
  return bubble(ctx, x, y, rx, ry, k, t, seed);
}
// a soft-goods expandable with flat ends: rigid bulkhead rings top and bottom (the core it unfolded from), the woven
// shell between them pulled taut by hoop and longeron straps, a band of square windows, an orange belt, MMOD blankets
function drumHab(ctx, x, y, rx, ry, k, t, seed) {
  const w = rx * 1.7, h = ry * 1.75, x0 = x - w / 2, y0 = y - h / 2, cr = 0.7;
  const g = ctx.createLinearGradient(x0 * k, 0, (x0 + w) * k, 0);
  g.addColorStop(0, rgba(shade(C.bone, 0.74))); g.addColorStop(0.28, rgba(shade(C.bone, 1.06))); g.addColorStop(0.62, rgba(shade(C.bone, 0.9))); g.addColorStop(1, rgba(shade(C.bone, 0.56)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x0 * k, (y0 + 0.5) * k, w * k, (h - 1) * k, cr * k); ctx.fill();
  // the quilted blanket: shallow pillows between the straps
  ctx.save(); ctx.beginPath(); ctx.roundRect(x0 * k, (y0 + 0.5) * k, w * k, (h - 1) * k, cr * k); ctx.clip();
  const nh = 4, nv = 7;
  for (let j = 0; j < nh; j++) for (let i = 0; i < nv; i++) { const cx = x0 + w * (i + 0.5) / nv, cy = y0 + 0.5 + (h - 1) * (j + 0.5) / nh;
    const pg = ctx.createRadialGradient((cx - 0.15) * k, (cy - 0.2) * k, 0, cx * k, cy * k, w / nv * 0.7 * k); pg.addColorStop(0, 'rgba(255,255,255,0.10)'); pg.addColorStop(1, 'rgba(0,0,0,0.07)');
    ctx.fillStyle = pg; ctx.fillRect((cx - w / nv / 2) * k, (cy - (h - 1) / nh / 2) * k, w / nv * k, (h - 1) / nh * k); }
  ctx.strokeStyle = 'rgba(70,64,56,0.45)'; ctx.lineWidth = lw(k, 0.09);
  for (let j = 1; j < nh; j++) { const yy = y0 + 0.5 + (h - 1) * j / nh; ctx.beginPath(); ctx.moveTo(x0 * k, yy * k); ctx.lineTo((x0 + w) * k, yy * k); ctx.stroke(); }
  for (let i = 1; i < nv; i++) { const xx = x0 + w * i / nv; ctx.beginPath(); ctx.moveTo(xx * k, (y0 + 0.5) * k); ctx.lineTo(xx * k, (y0 + h - 0.5) * k); ctx.stroke(); }
  ctx.restore();
  // windows in the second band, a couple dark
  const wy = y0 + 0.5 + (h - 1) * 0.33; for (let i = 0; i < nv; i++) { if (i === 0 || i === nv - 1) continue; const cx = x0 + w * (i + 0.5) / nv;
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((cx - 0.42) * k, (wy - 0.38) * k, 0.84 * k, 0.76 * k);
    ctx.fillStyle = hash(i * 7 + seed) < 0.75 ? 'rgba(255,214,150,0.92)' : rgba(C.glass); ctx.fillRect((cx - 0.3) * k, (wy - 0.26) * k, 0.6 * k, 0.52 * k); }
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(x0 * k, (y0 + 0.5 + (h - 1) * 0.62) * k, w * k, Math.max(1, 0.18 * k));
  // the bulkhead rings, top and bottom, with bolt heads; a port and a lamp on the bottom
  for (const yy of [y0, y0 + h - 0.6]) { const bg = ctx.createLinearGradient(x0 * k, 0, (x0 + w) * k, 0); bg.addColorStop(0, rgba(shade(C.steel, 0.7))); bg.addColorStop(0.3, rgba(shade(C.steel, 1.15))); bg.addColorStop(1, rgba(shade(C.steel, 0.5)));
    ctx.fillStyle = bg; ctx.fillRect((x0 - 0.15) * k, yy * k, (w + 0.3) * k, 0.6 * k); ctx.fillStyle = rgba(C.graphite); for (let i = 0; i <= 8; i++) ctx.fillRect((x0 + w * i / 8 - 0.06) * k, (yy + 0.22) * k, 0.12 * k, 0.16 * k); }
  port(ctx, x, y0 + h, k, Math.PI / 2, 1.1); navLight(ctx, x0 + 0.4, y0 + h, k, 'white', time(), seed);
  stencil(ctx, 'EXP-' + (seed / 13 + 1 | 0), x0 + 0.5, y0 + 1.5, k, 0.36, [80, 76, 68], 0.8, 'left');
}
// a telescoping rigid hab: three nested aluminium sections slid out downward, each a little narrower, with seal rings,
// a window row per deck and a docking ring at the end
function telescopeHab(ctx, x, y, rx, ry, k, t, seed) {
  const h = ry * 1.75, y0 = y - h / 2, secs = [rx * 1.6, rx * 1.36, rx * 1.12], sh = h / 3;
  secs.forEach((w, i) => { const yy = y0 + i * sh;
    cylV(ctx, x, yy + sh, w, sh, i === 1 ? mix(C.bone, C.steel, 0.15) : C.bone, k, { seg: sh / 2 });
    ctx.fillStyle = rgba(shade(C.steel, 0.8)); ctx.fillRect((x - w / 2 - 0.12) * k, (yy + sh - 0.32) * k, (w + 0.24) * k, 0.32 * k);          // seal ring at its lower lip
    const n = Math.max(2, Math.floor(w / 1.3)); for (let q = 0; q < n; q++) { const wx = x - w / 2 + 0.55 + q * (w - 1.1) / (n - 1) - 0.25;
      ctx.fillStyle = hash(q * 5 + i * 11 + seed) < 0.75 ? 'rgba(255,214,150,0.92)' : rgba(C.glass); ctx.fillRect(wx * k, (yy + sh * 0.38) * k, 0.5 * k, 0.4 * k); }
    if (i === 0) { ctx.fillStyle = rgba(C.orange); ctx.fillRect((x - w / 2) * k, (yy + sh * 0.78) * k, w * k, Math.max(1, 0.14 * k)); }
    stencil(ctx, `DECK ${i + 1}`, x + w / 2 - 0.3, yy + sh * 0.25, k, 0.3, [80, 76, 68], 0.8, 'right'); });
  rcs(ctx, x - secs[0] / 2, y0 + 0.6, k, Math.PI); rcs(ctx, x + secs[0] / 2, y0 + 0.6, k, 0);
  port(ctx, x, y0 + h, k, Math.PI / 2, 1);
}
// a rigid module berthed upright: an ordinary hab can stood on end, with a radiator panel and handrails
function rigidHab(ctx, x, y, rx, ry, k, t, seed) {
  const h = ry * 1.85, y0 = y - h / 2, d = MOD2.hab;
  at(ctx, x, y, k, () => { ctx.rotate(Math.PI / 2); const s = h / d.L; ctx.scale(s, 1); drawModule2(ctx, 'hab', k, t, 30 + seed); });
  radiator(ctx, x + d.D / 2 + 0.2, y - 1.6, 1.4, 3.2, k, { root: 'left' });
  port(ctx, x, y0 + h, k, Math.PI / 2, 1);
}
function bubble(ctx, x, y, rx, ry, k, t, seed) {
  const g = ctx.createRadialGradient((x - rx * 0.3) * k, (y - ry * 0.4) * k, 0, x * k, y * k, rx * 1.15 * k);
  g.addColorStop(0, rgba(shade(C.bone, 1.08))); g.addColorStop(0.7, rgba(shade(C.bone, 0.84))); g.addColorStop(1, rgba(shade(C.bone, 0.58)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x * k, y * k, rx * k, ry * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(x * k, y * k, rx * k, ry * k, 0, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = 'rgba(60,56,50,0.22)'; ctx.lineWidth = lw(k, 0.07);
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.ellipse(x * k, y * k, rx * i / 6 * k, ry * k, 0, 0, Math.PI * 2); ctx.stroke(); }
  for (let j = -2; j <= 2; j++) { const yy = y + ry * j / 3; ctx.beginPath(); ctx.moveTo((x - rx) * k, yy * k); ctx.lineTo((x + rx) * k, yy * k); ctx.stroke(); }
  ctx.restore();
  const n = Math.max(3, Math.round(rx * 1.4)); for (let i = 0; i < n; i++) { const a = -0.75 + 1.5 * i / (n - 1), px = x + Math.sin(a) * rx * 0.8;
    ctx.fillStyle = hash(i * 7 + seed) < 0.7 ? 'rgba(255,214,150,0.92)' : rgba(C.glass); ctx.beginPath(); ctx.arc(px * k, (y - ry * 0.15) * k, Math.max(0.6, 0.28 * k), 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = rgba(C.orange); ctx.fillRect((x - rx * 0.92) * k, (y + ry * 0.35) * k, rx * 1.84 * k, Math.max(1, 0.16 * k));
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = lw(k, 0.14); ctx.beginPath(); ctx.ellipse(x * k, y * k, (rx - 0.2) * k, (ry - 0.2) * k, 0, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
}
// a stand-off strut from the spine down to something hanging below it
function strut(ctx, x, y0, y1, k) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.35) * k, y0 * k, 0.7 * k, (y1 - y0) * k); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect((x - 0.35) * k, y0 * k, 0.15 * k, (y1 - y0) * k); }

// ---- HABITATS: one module; two; a node with an inflatable hung under it; a second node and inflatable; a lower deck
const HAB_W = [6.4, 12.4, 17.6, 25.4, 31];
function hab(ctx, k, t, L) {
  const W = HAB_W[L - 1], x0 = -W / 2, hl = MOD2.hab.L;
  if (L === 1) { can(ctx, 'hab', 0, k, t, 7); return W; }
  // the spine of sections, left to right
  const parts = L === 2 ? ['hab', 'hab'] : L === 3 ? ['hab', 'node', 'hab'] : ['hab', 'node', 'hab', 'node', 'hab'];
  const wOf = p => p === 'node' ? 2.6 : hl, gap = 0.6, total = parts.reduce((s, p) => s + wOf(p), 0) + gap * (parts.length - 1);
  let x = -total / 2; const nodes = [];
  parts.forEach((p, i) => { const w = wOf(p); if (i) collar(ctx, x - gap, x, 1.7, k); if (p === 'node') { node(ctx, x + w / 2, k, true, L >= 5 && nodes.length === 0); nodes.push(x + w / 2); } else can(ctx, 'hab', x + w / 2, k, t, 7 + i); x += w + gap; });
  // inflatables hang under the nodes on short tunnels
  nodes.forEach((nx, i) => { const rx = L >= 4 ? 4.2 : 3.6, ry = rx * 0.68, y = 2.4 + ry + 0.6; cylV(ctx, nx, 2.4 + 0.7, 1.3, 0.8, mix(C.bone, C.steel, 0.4), k); inflatable(ctx, nx, y, rx, ry, k, t, i * 13); });
  if (L >= 5) { // the lower residential deck: a second row of cans below the inflatables, joined at the ends by trusses
    const dy = 12.6, dx = total / 2 - hl / 2;      // (under the end cans of the row above, so the trusses come down from them: they hung beside the row, attached to nothing)
    for (const s of [-1, 1]) { truss(ctx, s * dx, 1.4, s * dx, dy - 2, 0.6, k, C.steelD); at(ctx, s * dx, dy, k, () => drawModule2(ctx, 'hab', k, t, s > 0 ? 21 : 22)); }
    cylH(ctx, -dx + hl / 2, dy, 2 * dx - hl, 1.6, mix(C.bone, C.steel, 0.4), k, { seg: 0.8 });
    stencil(ctx, 'LOWER DECK', 0, dy + 2.4, k, 0.5, [190, 190, 186], 0.7, 'center');
    // a cupola on top of the first node, looking down at the planet from above the spine
  }
  stencil(ctx, L >= 4 ? 'CREW QUARTERS' : 'HAB', 0, -2.9, k, 0.5, [190, 190, 186], 0.7, 'center');
  return W;
}
// ---- LABS: one module; an airlock and an exposed pallet; a second lab and an arm; a telescope; a big dish and a second scope
const LAB_W = [6.6, 10.8, 17.2, 21, 25];
function telescope(ctx, x, y, len, d, ang, k) {
  // a survey telescope: the tube's aft end in gold foil with the instrument bay, baffle rings along it, star trackers
  // and a solar wing on top, the aperture door hinged open at the front, its sunshade lip
  at(ctx, x, y, k, () => { ctx.rotate(ang);
    cylH(ctx, 0, 0, len, d, C.bone, k, { seg: len / 4, end: 'right' });
    foil(ctx, 0, -d / 2, len * 0.22, d, k, 7, true);
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect(0, -d / 2 * k, 0.4 * k, d * k); ctx.fillRect(len * 0.22 * k, -d / 2 * k, 0.18 * k, d * k);
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (let f = 0.34; f < 0.95; f += 0.12) ctx.fillRect(len * f * k, -d / 2 * k, lw(k, 0.08), d * k);       // baffle rings
    ctx.fillStyle = rgba(C.orange); ctx.fillRect(len * 0.3 * k, -d / 2 * k, 0.25 * k, d * k);
    for (const fx of [0.08, 0.15]) block(ctx, len * fx, -d / 2 - 0.45, 0.5, 0.45, C.graphite, k);                                          // star trackers
    ctx.fillStyle = rgba(C.glass); for (const fx of [0.08, 0.15]) ctx.fillRect((len * fx + 0.12) * k, (-d / 2 - 0.38) * k, 0.26 * k, 0.16 * k);
    solarArray(ctx, len * 0.5, -d / 2, 2.6, 0.9, k, -1);                                                                                     // its own solar wing
    // the aperture: a dark mouth with the door hinged up and back from the top lip
    ctx.fillStyle = '#0a0b0d'; ctx.fillRect((len - 0.12) * k, (-d / 2 + 0.12) * k, 0.24 * k, (d - 0.24) * k);
    ctx.save(); ctx.translate(len * k, -d / 2 * k); ctx.rotate(-1.15); ctx.fillStyle = rgba(mix(C.silver, C.bone, 0.4)); ctx.fillRect(0, -0.12 * k, d * 1.05 * k, 0.24 * k);
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(0, -0.12 * k, d * 1.05 * k, lw(k, 0.05)); ctx.restore();
    rcs(ctx, len * 0.04, d / 2, k, Math.PI / 2); });
}
function pallet(ctx, x, w, y, k) {
  truss(ctx, x - w / 2, y, x + w / 2, y, 0.4, k, C.steelD);
  for (let i = 0; i < Math.floor(w / 1.2); i++) { const bx = x - w / 2 + 0.2 + i * 1.2, bh = 0.6 + hash(i * 3 + x) * 0.6; block(ctx, bx, y - 0.2 - bh, 0.9, bh, i % 3 === 1 ? C.graphite : mix(C.silver, C.bone, 0.5), k); }
}
function arm(ctx, x, y, k, t) { // a two-boom robotic arm with an end effector, slowly working
  const a1 = -1.1 + Math.sin(t * 0.15) * 0.15, a2 = 1.5 + Math.sin(t * 0.21) * 0.2, l = 3.2;
  const x1 = x + Math.cos(a1) * l, y1 = y + Math.sin(a1) * l, x2 = x1 + Math.cos(a1 + a2) * l, y2 = y1 + Math.sin(a1 + a2) * l;
  ctx.strokeStyle = rgba(C.bone); ctx.lineWidth = lw(k, 0.32); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x * k, y * k); ctx.lineTo(x1 * k, y1 * k); ctx.lineTo(x2 * k, y2 * k); ctx.stroke(); ctx.lineCap = 'butt';
  for (const [px, py] of [[x, y], [x1, y1]]) { ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.arc(px * k, py * k, 0.3 * k, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = rgba(C.orange); ctx.fillRect((x2 - 0.25) * k, (y2 - 0.25) * k, 0.5 * k, 0.5 * k);
}
function lab(ctx, k, t, L) {
  const W = LAB_W[L - 1], ll = MOD2.lab.L, al = MOD2.air.L, gap = 0.6;
  if (L === 1) { can(ctx, 'lab', 0, k, t, 3); return W; }
  const parts = L === 2 ? ['air', 'lab'] : ['lab', 'air', 'lab'];
  const total = parts.reduce((s, p) => s + MOD2[p].L, 0) + gap * (parts.length - 1); let x = -total / 2; const xs = [];
  parts.forEach((p, i) => { const w = MOD2[p].L; if (i) collar(ctx, x - gap, x, 1.5, k); can(ctx, p === 'lab' && i === 2 ? 'bio' : p, x + w / 2, k, t, 3 + i); xs.push(x + w / 2); x += w + gap; });
  pallet(ctx, xs[xs.length - 1], ll * 0.8, -1.5, k);                                   // an exposed-experiment pallet on top
  if (L >= 3) arm(ctx, xs[0] - ll * 0.2, 1.4, k, t);
  if (L >= 4) { strut(ctx, -2.6, 1.3, 3.5, k); strut(ctx, 2.6, 1.3, 3.5, k); telescope(ctx, -5, 4.6, 9.4, 2, 0, k); stencil(ctx, 'DEEP FIELD SCOPE', -0.6, 6.4, k, 0.45, [190, 190, 186], 0.7, 'center'); }   // a survey telescope slung beneath
  if (L >= 5) { const dx = xs[2] + 1.4; strut(ctx, dx, 1.3, 8, k); dish(ctx, dx, 9.4, 3, k, 0.9); pallet(ctx, xs[0], ll * 0.8, -1.5, k); }   // the big dish below the far end, a second pallet
  stencil(ctx, L >= 4 ? 'SCIENCE WING' : 'LAB', 0, -3.6, k, 0.5, [190, 190, 186], 0.7, 'center');
  return W;
}
// ---- HE-3 TANKS: an open cage of sage-banded spheres that grows longer, then gains a second tier below and a big tank
const DEP_W = [6.4, 9.4, 12.4, 15.4, 18.6];
function cage(ctx, cols, y, k, rows = 2, ox = 0) {
  const w = cols * 3, x0 = ox - w / 2;
  if (y === 0) cylH(ctx, x0, 0, w, 1.3, mix(C.steel, C.bone, 0.3), k, { seg: 1.5 });       // the transfer spine through the middle, behind the tanks
  truss(ctx, x0, y - 2.3, x0 + w, y - 2.3, 0.35, k, C.steel); truss(ctx, x0, y + 2.3, x0 + w, y + 2.3, 0.35, k, C.steel);
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) { const dx = x0 + 1.5 + c * 3, dy = y + (r ? 1.1 : -1); sphere(ctx, dx, dy, 1.25, mix(C.silver, C.bone, 0.3), k); ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect((dx - 1.25) * k, (dy - 0.06) * k, 2.5 * k, Math.max(1, 0.14 * k)); }
  for (const x of [x0, x0 + w - 0.3]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect(x * k, (y - 2.3) * k, 0.3 * k, 4.6 * k); }
}
function depot(ctx, k, t, L) {
  const W = DEP_W[L - 1], cols = [2, 3, 4, 5, 5][L - 1], ox = L >= 5 ? -1.8 : 0;      // (at 5 the cage moves over for the big tank at its end)
  cage(ctx, cols, 0, k, 2, ox);
  if (L >= 4) { const c2 = 4; strut(ctx, ox - c2 * 1.5 + 0.6, 2.4, 3.6, k); strut(ctx, ox + c2 * 1.5 - 0.6, 2.4, 3.6, k); cage(ctx, c2, 6, k, 2, ox); pipe(ctx, ox + c2 * 1.5 - 0.4, 2.3, ox + c2 * 1.5 - 0.4, 3.7, k, 0.18, C.he3); }
  if (L >= 5) { // a big pressure tank berthed on the cage's end, with a transfer line
    const tx = ox + 7.5; collar(ctx, tx, tx + 0.3, 1.6, k); cylH(ctx, tx + 0.3, 0, 3.2, 3.6, mix(C.silver, C.bone, 0.25), k, { seg: 1.6, end: 'both' }); ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect((tx + 0.3) * k, -0.08 * k, 3.2 * k, Math.max(1, 0.16 * k));
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (const f of [0.33, 0.66]) ctx.fillRect((tx + 0.3 + 3.2 * f) * k, -1.8 * k, lw(k, 0.07), 3.6 * k);       // weld seams
    block(ctx, tx + 1.2, -2.3, 1.2, 0.5, C.graphite, k); ctx.fillStyle = rgba(C.orange); ctx.beginPath(); ctx.arc((tx + 1.8) * k, -2.5 * k, 0.16 * k, 0, Math.PI * 2); ctx.fill();   // relief valve manifold
    stencil(ctx, 'HE-3 · 4,000 L', tx + 1.9, 1.1, k, 0.34, [60, 66, 60], 0.75, 'center');
    pipe(ctx, tx - 0.4, 0.9, tx + 0.4, 0.9, k, 0.16, C.he3);
  }
  stencil(ctx, L >= 4 ? 'HE-3 TANK FARM' : 'HE-3', ox, (L >= 4 ? 9.2 : 3.2), k, 0.55, [190, 196, 190], 0.7, 'center');
  return W;
}
// ---- SKIMMERS: a docking node with skimmer craft berthed beneath on arms; more craft, a fuel truss, a hangar frame
export function skimmerCraft(ctx, x, k, seed, drop = 4.4) {
  // the docking arm holding the skimmer: an elbowed boom from the node down to a clamp on its back
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.35); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo((x - 1.6) * k, 1.1 * k); ctx.lineTo((x - 2.4) * k, (drop - 1.8) * k); ctx.lineTo((x - 0.6) * k, (drop - 0.8) * k); ctx.stroke(); ctx.lineCap = 'butt';
  ctx.fillStyle = rgba(C.orange); ctx.beginPath(); ctx.arc((x - 2.4) * k, (drop - 1.8) * k, 0.28 * k, 0, Math.PI * 2); ctx.fill();
  pipe(ctx, x + 0.8, 1.2, x + 0.8, drop - 0.7, k, 0.18, C.he3);
  ctx.save(); ctx.translate(x * k, drop * k);
  const Ls = 8;
  ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(-Ls / 2 * k, 0); ctx.quadraticCurveTo(-Ls * 0.2 * k, -1.6 * k, Ls / 2 * k, -0.5 * k); ctx.lineTo(Ls / 2 * k, 0.3 * k); ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(0, 0, 0, 1.5 * k); g.addColorStop(0, '#3a3836'); g.addColorStop(1, '#161514');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-Ls / 2 * k, 0); ctx.lineTo(Ls / 2 * k, 0.3 * k); ctx.quadraticCurveTo(Ls * 0.1 * k, 1.5 * k, -Ls / 2 * k, 0.5 * k); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0b0c0d'; ctx.fillRect(-Ls / 2 * k, -0.25 * k, 0.6 * k, 0.7 * k);
  ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect(-0.8 * k, -0.8 * k, 3 * k, Math.max(1, 0.14 * k));
  ctx.fillStyle = rgba(C.glass); ctx.fillRect((Ls / 2 - 1.6) * k, -0.65 * k, 0.8 * k, 0.3 * k);
  stencil(ctx, `SK-${seed}`, 1, -0.25, k, 0.45, [60, 60, 60], 0.8, 'center');
  ctx.restore();
}
const SKM_W = [7, 9.4, 18, 19.4, 27];
function skimmer(ctx, k, t, L) {
  const W = SKM_W[L - 1], n = [1, 1, 2, 2, 3][L - 1], len = W - 0.6;
  const weather = c => mix(c, [150, 140, 126], 0.18);
  const xs = n === 1 ? [0] : n === 2 ? [-4.4, 4.4] : [-8.6, 0, 8.6];
  if (L >= 4) { // the hangar frame: a box truss round the berths, flood lamps at its corners lighting the bay
    const x0 = -W / 2 + 0.3, x1 = W / 2 - 0.3, fy = 7.2;
    ctx.fillStyle = 'rgba(255,236,200,0.05)'; ctx.fillRect(x0 * k, 1.3 * k, (x1 - x0) * k, (fy - 1.3) * k);
    for (const x of [x0, x1]) truss(ctx, x, 1.2, x, fy, 0.75, k, C.steel); truss(ctx, x0, fy, x1, fy, 0.75, k, C.steel);
    for (const x of [x0, x1]) { block(ctx, x - 0.5, fy - 0.5, 1, 1, C.graphite, k); navLight(ctx, x, fy + 0.2, k, 'white', time(), x); }
    stencil(ctx, 'BAY CLEAR', x0 + 0.8, fy + 1, k, 0.42, [190, 190, 186], 0.6, 'left');
  }
  // the node, one module per berth: ring frames between them, a handrail run, windows
  cylH(ctx, -len / 2, 0, len, 2.4, weather(C.bone), k, { seg: 1.6, end: 'both' });
  ctx.fillStyle = rgba(shade(C.steel, 0.75)); for (let i = 1; i < n; i++) { const x = (xs[i - 1] + xs[i]) / 2; ctx.fillRect((x - 0.18) * k, -1.32 * k, 0.36 * k, 2.64 * k); }
  windows(ctx, -len / 2 + 0.8, -0.45, Math.floor(len / 1.4), 1.4, k, 0.45, 0.3, 9);
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(-len / 2 * k, 0.55 * k, len * k, Math.max(1, 0.12 * k));
  if (detail(k) > 0.2) { ctx.strokeStyle = rgba(C.hazard, 0.85); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo((-len / 2 + 0.5) * k, -1.45 * k); ctx.lineTo((len / 2 - 0.5) * k, -1.45 * k); ctx.stroke(); }
  xs.forEach((x, i) => {
    // each berth: a docking port, a flood lamp over it throwing a soft cone onto the skimmer, the craft on its arm
    const cone = ctx.createLinearGradient(0, 1.3 * k, 0, 4.6 * k); cone.addColorStop(0, 'rgba(255,236,200,0.16)'); cone.addColorStop(1, 'rgba(255,236,200,0)');
    ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo((x + 1.6) * k, 1.3 * k); ctx.lineTo((x + 2.2) * k, 1.3 * k); ctx.lineTo((x + 4.2) * k, 4.6 * k); ctx.lineTo((x - 2.2) * k, 4.6 * k); ctx.closePath(); ctx.fill();
    port(ctx, x, 1.2, k, Math.PI / 2, 1.1); skimmerCraft(ctx, x, k, i + 1);
    block(ctx, x + 1.6, 1.1, 0.6, 0.35, C.graphite, k); ctx.fillStyle = 'rgba(255,240,210,0.95)'; ctx.fillRect((x + 1.68) * k, 1.38 * k, 0.44 * k, 0.1 * k);
    stencil(ctx, `BERTH ${i + 1}`, x - 2.2, 0.15, k, 0.36, [70, 66, 60], 0.7, 'center');
  });
  if (L >= 2) pipe(ctx, -len / 2 + 0.4, -1.3, len / 2 - 0.4, -1.3, k, 0.16, C.he3);            // the He-3 transfer main along the top
  stencil(ctx, L >= 4 ? 'SKIMMER HANGAR' : 'SKIMMER DOCK', 0, -2.1, k, 0.5, [70, 66, 60], 0.75, 'center');
  return W;
}
// ---- the refinery's processing module (Jovus only): more and taller fractionation columns as the skimmers grow
const COL_W = [6.4, 8, 10.4, 12, 14.4];
function column(ctx, k, t, L) {
  const W = COL_W[L - 1], weather = c => mix(c, [150, 140, 126], 0.18), n = [3, 4, 5, 6, 7][L - 1];
  const D = 2.6 + (L >= 3 ? 0.4 : 0);
  cylH(ctx, -W / 2, 0, W, D, weather(shade(C.steel, 1.2)), k, { seg: 1.6, end: 'both' });
  const cols = []; for (let i = 0; i < n; i++) { const dx = -W / 2 + W * (i + 0.5) / n, h = Math.min(8.3, 4.4 + ((i * 7 + 3) % 5) * 0.75 + (i === Math.floor(n / 2) ? 1.4 : 0)), d = 0.8 + ((i * 3) % 3) * 0.15; cols.push({ dx, h, d }); }
  // crossover lines between neighbouring columns, behind them
  for (let i = 1; i < n; i++) { const a = cols[i - 1], b = cols[i], y = -1.3 - Math.min(a.h, b.h) * 0.55; pipe(ctx, a.dx, y, b.dx, y, k, 0.13, C.steelD); if (i % 2) pipe(ctx, a.dx, y + 1.6, b.dx, y + 1.6, k, 0.1, mix(C.steel, C.orange, 0.25)); }
  for (const c of cols) {
    const top = -1.3 - c.h;
    cylV(ctx, c.dx, -1.3, c.d, c.h, mix(C.steel, C.bone, 0.45), k, { seg: 1.5, dome: 0.4 });
    if (detail(k) > 0.2) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = -1.3 - 0.9; y > top + 0.4; y -= 0.9) ctx.fillRect((c.dx - c.d / 2) * k, y * k, c.d * k, lw(k, 0.06));      // insulation bands
      ctx.fillStyle = rgba(C.hazard, 0.85); ctx.fillRect((c.dx - c.d / 2) * k, -2 * k, c.d * k, 0.18 * k);
      // a service platform ringing it part way up, with its rail
      const py = -1.3 - c.h * 0.62, pw = c.d + 0.9; ctx.fillStyle = rgba(C.graphite); ctx.fillRect((c.dx - pw / 2) * k, py * k, pw * k, 0.16 * k);
      ctx.strokeStyle = rgba(C.hazard, 0.8); ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); ctx.moveTo((c.dx - pw / 2) * k, (py - 0.5) * k); ctx.lineTo((c.dx + pw / 2) * k, (py - 0.5) * k);
      for (const s of [-1, 1]) { ctx.moveTo((c.dx + s * pw / 2) * k, (py - 0.5) * k); ctx.lineTo((c.dx + s * pw / 2) * k, py * k); } ctx.stroke();
      // the vapour line out of the top and its valve
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect((c.dx - 0.08) * k, (top - c.d * 0.2 - 0.6) * k, 0.16 * k, 0.6 * k); ctx.fillStyle = rgba(C.orange); ctx.beginPath(); ctx.arc(c.dx * k, (top - c.d * 0.2 - 0.6) * k, 0.14 * k, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = rgba(C.hazard, 0.85); ctx.fillRect(-W / 2 * k, (D / 2 - 0.3) * k, W * k, Math.max(1, 0.18 * k));
  stencil(ctx, 'FRACTIONATION', -W / 2 + 0.6, 0.3, k, 0.42, [70, 66, 60], 0.7, 'left');
  if (L >= 3) for (let i = 0; i < L - 1; i++) { const dx = -W / 2 + 1.2 + i * 2.6;           // condensate drums underneath, banded, with a valve wheel
    pipe(ctx, dx, D / 2, dx, D / 2 + 0.6, k, 0.14, C.steelD); cylV(ctx, dx, D / 2 + 2.6, 1.1, 2, mix(C.silver, C.bone, 0.3), k, { dome: 0.5 });
    ctx.fillStyle = rgba(C.he3, 0.85); ctx.fillRect((dx - 0.55) * k, (D / 2 + 1.5) * k, 1.1 * k, Math.max(1, 0.12 * k));
    ctx.strokeStyle = rgba(C.orange); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.arc((dx + 0.75) * k, (D / 2 + 1.1) * k, 0.2 * k, 0, Math.PI * 2); ctx.stroke(); }
  return W;
}
export function columnVents(L) { const W = COL_W[L - 1], n = [3, 4, 5, 6, 7][L - 1], i = Math.floor(n / 2); return [{ x: -W / 2 + W * (i + 0.5) / n }]; }
// ---- the hub's additions as the colony grows (drawn around a hub at the origin; nothing straight below, where a
// skyhook's tether runs): a dish, a docked crew capsule, radiators, a second port and capsule, a big dish
// a crew capsule seen from the side, nose up, docked by its nose: the docking adapter, a conical crew cabin with its
// windows and RCS, the heat shield, then its trunk below with solar cells and fins
function capsule(ctx, x, y, k, t) {
  at(ctx, x, y, k, () => {
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-0.45 * k, 0, 0.9 * k, 0.35 * k);
    const g = ctx.createLinearGradient(-1.2 * k, 0, 1.2 * k, 0); g.addColorStop(0, rgba(shade(C.bone, 1.06))); g.addColorStop(0.6, rgba(shade(C.bone, 0.86))); g.addColorStop(1, rgba(shade(C.bone, 0.6)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-0.55 * k, 0.35 * k); ctx.lineTo(0.55 * k, 0.35 * k); ctx.lineTo(1.2 * k, 2.1 * k); ctx.lineTo(-1.2 * k, 2.1 * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (const f of [0.45, 0.75]) { const w = 0.55 + (1.2 - 0.55) * f; ctx.fillRect(-w * k, (0.35 + 1.75 * f) * k, 2 * w * k, lw(k, 0.05)); }
    ctx.fillStyle = 'rgba(255,214,150,0.9)'; for (const wx of [-0.45, 0.1]) ctx.fillRect(wx * k, 0.95 * k, 0.3 * k, 0.24 * k);
    ctx.fillStyle = rgba(C.orange); ctx.fillRect(-1.05 * k, 1.75 * k, 2.1 * k, Math.max(1, 0.1 * k));
    rcs(ctx, -0.95, 1.5, k, Math.PI); rcs(ctx, 0.95, 1.5, k, 0);
    ctx.fillStyle = rgba(C.carbon); ctx.fillRect(-1.25 * k, 2.1 * k, 2.5 * k, 0.28 * k);                       // heat shield edge
    cylV(ctx, 0, 3.9, 2.2, 1.5, mix(C.bone, C.steel, 0.2), k, {});                                              // the trunk
    ctx.fillStyle = '#1d2740'; ctx.fillRect(-1.1 * k, 2.6 * k, 1.1 * k, 1.1 * k); ctx.fillStyle = 'rgba(160,180,215,0.25)'; ctx.fillRect(-1.1 * k, 3.1 * k, 1.1 * k, lw(k, 0.04));
    ctx.fillStyle = rgba(shade(C.bone, 0.8)); for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 1.1 * k, 3.4 * k); ctx.lineTo(s * 1.6 * k, 4.1 * k); ctx.lineTo(s * 1.1 * k, 3.9 * k); ctx.closePath(); ctx.fill(); }
    stencil(ctx, 'CREW', 0.55, 3.25, k, 0.32, [80, 80, 80], 0.8, 'center');
  });
}
export function hubExtras(ctx, L, k, t, r = 3.6) {
  // all of it kept within the hub's own width, so it never reaches into the sections beside it
  if (L >= 2) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((r * 0.55 - 0.12) * k, (r * 0.5) * k, 0.24 * k, 2.6 * k); dish(ctx, r * 0.55, r * 0.5 + 3, L >= 5 ? 2.1 : 1.4, k, 0.7); }
  if (L >= 3) { const cx = -r * 0.55; port(ctx, cx, r * 0.5, k, Math.PI / 2, 1.1); capsule(ctx, cx, r * 0.5 + 0.7, k, t); }   // a crew capsule docked nose-up
  if (L >= 4) for (const s of [-1, 1]) radiator(ctx, s * r * 0.5 - 0.6, -r - 2.6, 1.2, 2.4, k, { root: 'bottom' });
  if (L >= 5) navLight(ctx, -r * 0.55, r * 0.5 + 4, k, 'strobe', t, 0.2);
}

export const ORB_LVL = { hab, lab, depot, skimmer, column };
export const ORB_W = { hab: HAB_W, lab: LAB_W, depot: DEP_W, skimmer: SKM_W, column: COL_W };
// how far each section's own hull reaches along the spine (from its middle); the rest of its slot is bridged by end
// tunnels, so it always meets the joints to its neighbours (sections berth end to end with nothing else holding them)
export const HALF = { hab: [2.6, 5.5, 7.1, 11.6, 11.6], lab: [2.8, 4.8, 7.9, 7.9, 7.9], depot: [3, 4.5, 6, 7.5, 9.1], skimmer: SKM_W.map(w => (w - 0.6) / 2), column: COL_W.map(w => w / 2) };
export function drawOrbLevel(ctx, m, L, k, t) {
  const f = ORB_LVL[m]; if (!f) return 0; L = Math.max(1, Math.min(5, L));
  const W = ORB_W[m][L - 1], hl = HALF[m][L - 1];
  if (W / 2 - hl > 0.05) { collar(ctx, -W / 2, -hl, 1.7, k); collar(ctx, hl, W / 2, 1.7, k); }
  return f(ctx, k, t, L);
}
// how far a section reaches below the spine (for framing and the skyhook's tether), by kind and level
export function orbDrop(m, L) { return m === 'hab' ? (L >= 5 ? 15 : L >= 3 ? 8.6 : 2.2) : m === 'lab' ? (L >= 5 ? 12.6 : L >= 4 ? 7 : 2) : m === 'depot' ? (L >= 4 ? 10 : 3.4) : m === 'skimmer' ? 7 : 4.2; }
