// Grim Frontier — proposed art kit (v2). One shared vocabulary for every man-made object in the game.
//
// LANGUAGE
//  · One sun, upper left. Cylinders: lit band at ~30% from the lit edge, terminator, cool rim bounce on the dark edge.
//  · Three materials do most of the work: BONE hull (off-white composite), GRAPHITE/CARBON structure, STEEL machinery.
//    Gold/silver foil (MLI) only on things that live in vacuum. Orange only as the single program stripe and on "ours".
//  · Every object reads in three tiers: silhouette (big, simple, recognisable at 20 px), primary forms (tanks, drums,
//    trusses, wings), and fine detail that appears only when there are pixels for it (panel lines, handrails, decals,
//    lights). detail(k) gates the fine tier so small drawings stay clean.
//  · Shared parts are drawn by the same functions everywhere (docking ring, RCS quad, truss, radiator, solar wing, dish,
//    nav lights), so a station, a refinery, a satellite and the Ark obviously come from the same program.
//  · Lights: red port / green starboard / white strobe, warm windows. Nothing else glows except real heat.
// Units: metres, k = pixels per metre, +y is down on screen (draw "up" as negative y).

import { T as rename } from '../js/data.js';
export const C = {
  bone: [226, 222, 212], boneD: [150, 148, 142], graphite: [52, 55, 61], carbon: [32, 34, 38], steel: [128, 134, 142],
  steelD: [78, 83, 90], gold: [190, 152, 78], silver: [184, 188, 192], cell: [24, 36, 66], radiator: [206, 204, 196],
  orange: [240, 106, 44], fuel: [216, 164, 74], he3: [159, 199, 181], sci: [143, 168, 208], warm: [255, 212, 150],
  glass: [22, 30, 42], rust: [120, 82, 60], concrete: [118, 116, 110], hazard: [214, 168, 52],
};
// v5 finish: the same objects in realistic, weathered materials (see setStyle / finish below)
const PAL3 = Object.fromEntries(Object.entries(C).map(([n, v]) => [n, v.slice()]));
const PAL5 = {
  bone: [198, 195, 186], boneD: [128, 126, 120], graphite: [40, 42, 46], carbon: [24, 25, 28], steel: [138, 142, 146],
  steelD: [70, 73, 78], gold: [158, 120, 60], silver: [164, 168, 172], cell: [14, 19, 32], radiator: [182, 182, 176],
  orange: [214, 94, 38], fuel: [200, 152, 72], he3: [146, 184, 168], sci: [132, 156, 194], warm: [255, 206, 140],
  glass: [16, 21, 29], rust: [104, 70, 50], concrete: [100, 98, 93], hazard: [188, 146, 46],
};
// v6: clean, modern, minimal. Crisp whites, one tight highlight, no wear, fewer fine marks.
const PAL6 = {
  bone: [236, 234, 229], boneD: [156, 156, 152], graphite: [44, 46, 51], carbon: [26, 27, 30], steel: [150, 155, 162],
  steelD: [84, 88, 95], gold: [192, 158, 92], silver: [196, 200, 204], cell: [17, 25, 45], radiator: [222, 222, 218],
  orange: [240, 106, 44], fuel: [216, 164, 74], he3: [159, 199, 181], sci: [143, 168, 208], warm: [255, 214, 156],
  glass: [18, 24, 34], rust: [120, 82, 60], concrete: [128, 128, 124], hazard: [214, 168, 52],
};
// v9: v6 clean palette with the foil gold pulled back to a quiet, aged Kapton
const PAL9 = { ...PAL6, gold: [158, 142, 110], silver: [188, 191, 194] };
let STYLE = 3, T = 12;
export function setTime(t) { T = t; }
export const time = () => T;
export function setStyle(n) { STYLE = n; const P = n >= 9 ? PAL9 : n >= 6 ? PAL6 : n >= 5 ? PAL5 : PAL3; for (const k in P) C[k] = P[k].slice(); }
export const style = () => STYLE;
// at night every surface colour sinks toward a cool, dim ambient (the base is lit by its lamps and the sky glow, not
// the sun); light sources keep their colour: warm windows (C.warm) and anything drawn with glow()
let NIGHT_F = 0;
const AMB = [20, 28, 46];
export const rgba = (c, a = 1) => NIGHT_F && c !== C.warm
  ? `rgba(${(c[0] + (AMB[0] - c[0]) * NIGHT_F) | 0},${(c[1] + (AMB[1] - c[1]) * NIGHT_F) | 0},${(c[2] + (AMB[2] - c[2]) * NIGHT_F) | 0},${a})`
  : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const glow = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const shade = (c, f) => c.map(x => Math.max(0, Math.min(255, x * f)));
export const hash = n => { let t = (n | 0) * 0x9E3779B1; t ^= t >>> 15; t = Math.imul(t, 0x85EBCA77); t ^= t >>> 13; t = Math.imul(t, 0xC2B2AE3D); t ^= t >>> 16; return (t >>> 0) / 4294967296; };
export const lw = (k, m) => Math.max(0.5, m * k);
// how much fine detail there is room for: 0 below ~1.5 px/m, 1 from ~6 px/m
let BIAS = 1;
export function setDetailBias(b) { BIAS = b; }
export const detail = k => Math.max(0, Math.min(1, (k * BIAS - 1.5) / 4.5));
let NIGHT = 0;
export function setNight(n) { NIGHT = n; NIGHT_F = Math.max(0, Math.min(1, n)) * 0.82; }
export const night = () => NIGHT;

// ---------------------------------------------------------------- surfaces
// horizontal cylinder from x to x+L, centred on y, diameter D (lit from above)
export function cylH(ctx, x, y, L, D, col, k, o = {}) {
  const r = D / 2, g = ctx.createLinearGradient(0, (y - r) * k, 0, (y + r) * k);
  g.addColorStop(0, rgba(shade(col, 0.82))); g.addColorStop(0.22, rgba(shade(col, 1.08))); g.addColorStop(0.5, rgba(col));
  g.addColorStop(0.82, rgba(shade(col, 0.58))); g.addColorStop(1, rgba(mix(shade(col, 0.5), [120, 140, 170], 0.18)));
  ctx.fillStyle = g; ctx.fillRect(x * k, (y - r) * k, L * k, D * k);
  const d = detail(k);
  if (d > 0 && o.seg) {                                   // panel seams around the hull
    ctx.fillStyle = `rgba(0,0,0,${0.1 * d})`;
    for (let s = x + o.seg; s < x + L - 0.1; s += o.seg) ctx.fillRect(s * k, (y - r) * k, lw(k, 0.04), D * k);
  }
  if (d > 0.3 && o.stringers) {                           // long stringers along the hull
    ctx.fillStyle = `rgba(255,255,255,${0.06 * d})`; ctx.fillRect(x * k, (y - r * 0.55) * k, L * k, lw(k, 0.05));
    ctx.fillStyle = `rgba(0,0,0,${0.08 * d})`; ctx.fillRect(x * k, (y + r * 0.45) * k, L * k, lw(k, 0.05));
  }
  if (STYLE >= 5) {
    // panel-to-panel tone drift (v5 only), a tight specular line, rivet rows on the seams (v5 only)
    if (STYLE === 5 && d > 0 && o.seg) for (let s = x, i = 0; s < x + L - 0.05; s += o.seg, i++) {
      const f = hash(i * 7 + Math.round(y * 13)) - 0.5; ctx.fillStyle = f > 0 ? `rgba(255,250,240,${f * 0.07 * d})` : `rgba(10,8,6,${-f * 0.12 * d})`;
      ctx.fillRect(s * k, (y - r) * k, Math.min(o.seg, x + L - s) * k, D * k);
    }
    const sp = ctx.createLinearGradient(0, (y - r) * k, 0, (y + r) * k);
    sp.addColorStop(0.12, 'rgba(255,255,255,0)'); sp.addColorStop(0.2, `rgba(255,255,255,${STYLE === 5 ? 0.16 : 0.2})`); sp.addColorStop(0.28, 'rgba(255,255,255,0)');
    sp.addColorStop(0.9, 'rgba(0,0,0,0)'); sp.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = sp; ctx.fillRect(x * k, (y - r) * k, L * k, D * k);
    if (STYLE === 5 && d > 0.7 && o.seg) { ctx.fillStyle = `rgba(0,0,0,${0.18 * d})`; const st = Math.max(0.25, 2.5 / k);
      for (let s = x + o.seg; s < x + L - 0.1; s += o.seg) for (let yy = y - r + st; yy < y + r; yy += st) ctx.fillRect(s * k + lw(k, 0.08), yy * k, lw(k, 0.035), lw(k, 0.035)); }
  }
  if (STYLE >= 8 && d > 0.35 && L > 1.5) {
    // v8 fine tier: a handrail with stanchions, access panels, a vent row, a small decal block
    const hy = y - r * 0.72, st = Math.max(1.2, L / Math.max(2, Math.round(L / 1.5)));
    ctx.fillStyle = `rgba(214,190,120,${0.55 * d})`; ctx.fillRect(x * k + lw(k, 0.2), hy * k, L * k - lw(k, 0.4), lw(k, 0.05));
    for (let s = x + st / 2; s < x + L; s += st) ctx.fillRect(s * k, hy * k, lw(k, 0.04), lw(k, 0.22));
    const ps = Math.round(x * 7 + y * 3);
    ctx.strokeStyle = `rgba(0,0,0,${0.16 * d})`; ctx.lineWidth = lw(k, 0.03);
    for (let i = 0; i < Math.max(1, Math.floor(L / 3)); i++) { const px = x + 0.4 + hash(ps + i * 5) * (L - 1.4), py = y - r * 0.2 + hash(ps + i * 9) * r * 0.6; ctx.strokeRect(px * k, py * k, 0.7 * k, 0.45 * k); }
    if (d > 0.6) { ctx.fillStyle = `rgba(0,0,0,${0.22 * d})`; const vx = x + L * (0.2 + hash(ps) * 0.5); for (let i = 0; i < 4; i++) ctx.fillRect((vx + i * 0.18) * k, (y + r * 0.42) * k, lw(k, 0.08), r * 0.22 * k); }
  }
  if (STYLE >= 9 && d > 0.55 && L > 2.5) {
    const ps = Math.round(x * 3 + y * 5), gx = x + L * (0.55 + hash(ps + 1) * 0.3), gy = y - r * 0.3;
    ctx.fillStyle = 'rgba(40,42,46,0.75)'; ctx.fillRect((gx - 0.22) * k, (gy - 0.22) * k, 0.44 * k, 0.44 * k);          // grapple fixture
    ctx.fillStyle = 'rgba(220,222,224,0.9)'; ctx.fillRect((gx - 0.05) * k, (gy - 0.05) * k, Math.max(1, 0.1 * k), Math.max(1, 0.1 * k));
    ctx.fillStyle = 'rgba(40,42,46,0.4)'; const tx = x + L * 0.12; for (let i = 0; i < 3; i++) ctx.fillRect(tx * k, (y + r * 0.1 + i * 0.16) * k, (0.5 + hash(ps + i) * 0.7) * k, Math.max(0.6, 0.06 * k));  // stencil lines
  }
  if (o.end) for (const ex of o.end === 'both' ? [x, x + L] : [o.end === 'left' ? x : x + L]) {
    ctx.fillStyle = rgba(shade(col, 0.62)); ctx.beginPath(); ctx.ellipse(ex * k, y * k, Math.max(0.6, r * 0.18 * k), r * k, 0, 0, Math.PI * 2); ctx.fill();
  }
}
// vertical cylinder standing on y (base), height H, diameter D (lit from the left)
export function cylV(ctx, x, y, D, H, col, k, o = {}) {
  const r = D / 2, g = ctx.createLinearGradient((x - r) * k, 0, (x + r) * k, 0);
  g.addColorStop(0, rgba(shade(col, 0.78))); g.addColorStop(0.24, rgba(shade(col, 1.08))); g.addColorStop(0.5, rgba(col));
  g.addColorStop(0.84, rgba(shade(col, 0.56))); g.addColorStop(1, rgba(mix(shade(col, 0.48), [120, 140, 170], 0.18)));
  ctx.fillStyle = g; ctx.fillRect((x - r) * k, (y - H) * k, D * k, H * k);
  const d = detail(k);
  if (d > 0 && o.seg) { ctx.fillStyle = `rgba(0,0,0,${0.11 * d})`; for (let s = o.seg; s < H - 0.1; s += o.seg) ctx.fillRect((x - r) * k, (y - s) * k, D * k, lw(k, 0.04)); }
  if (o.dome) { ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x * k, (y - H) * k, r * k, r * (o.dome === true ? 0.5 : o.dome) * k, 0, Math.PI, 0); ctx.fill(); }
  if (STYLE >= 5) {
    if (STYLE === 5 && d > 0 && o.seg) for (let s = 0, i = 0; s < H - 0.05; s += o.seg, i++) {
      const f = hash(i * 11 + Math.round(x * 17)) - 0.5; ctx.fillStyle = f > 0 ? `rgba(255,250,240,${f * 0.07 * d})` : `rgba(10,8,6,${-f * 0.12 * d})`;
      ctx.fillRect((x - r) * k, (y - Math.min(H, s + o.seg)) * k, D * k, Math.min(o.seg, H - s) * k);
    }
    const sp = ctx.createLinearGradient((x - r) * k, 0, (x + r) * k, 0);
    sp.addColorStop(0.14, 'rgba(255,255,255,0)'); sp.addColorStop(0.22, 'rgba(255,255,255,0.17)'); sp.addColorStop(0.3, 'rgba(255,255,255,0)');
    sp.addColorStop(0.88, 'rgba(0,0,0,0)'); sp.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = sp; ctx.fillRect((x - r) * k, (y - H) * k, D * k, H * k);
  }
  if (STYLE >= 8 && d > 0.35 && H > 2) {
    // v8 fine tier: a cable raceway with clamps, access panels, a few stencil marks
    const rx = x + r * 0.3, ps = Math.round(x * 5 + y * 11);
    ctx.fillStyle = `rgba(0,0,0,${0.12 * d})`; ctx.fillRect(rx * k, (y - H + 0.3) * k, Math.max(1, D * 0.05 * k), (H - 0.6) * k);
    ctx.fillStyle = `rgba(255,255,255,${0.12 * d})`; for (let s = 0.8; s < H - 0.4; s += 1.4) ctx.fillRect((rx - D * 0.02) * k, (y - s) * k, D * 0.09 * k, lw(k, 0.06));
    ctx.strokeStyle = `rgba(0,0,0,${0.15 * d})`; ctx.lineWidth = lw(k, 0.03);
    for (let i = 0; i < Math.max(1, Math.floor(H / 4)); i++) { const py = y - 0.6 - hash(ps + i * 3) * (H - 1.6), px = x - r * 0.65 + hash(ps + i * 7) * r * 0.5; ctx.strokeRect(px * k, py * k, D * 0.16 * k, 0.5 * k); }
  }
}
// sphere lit from the upper left, with a cool bounce on the shadowed rim
export function sphere(ctx, x, y, r, col, k) {
  const g = ctx.createRadialGradient((x - r * 0.38) * k, (y - r * 0.42) * k, r * 0.06 * k, (x - r * 0.08) * k, (y - r * 0.08) * k, r * 1.12 * k);
  g.addColorStop(0, rgba(shade(col, 1.12))); g.addColorStop(0.45, rgba(col)); g.addColorStop(0.85, rgba(shade(col, 0.55))); g.addColorStop(1, rgba(mix(shade(col, 0.45), [120, 140, 170], 0.25)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x * k, y * k, r * k, 0, Math.PI * 2); ctx.fill();
  if (STYLE >= 9 && r * k > 14) {                          // a caged ladder up the side and a small platform on top
    ctx.strokeStyle = 'rgba(70,74,80,0.65)'; ctx.lineWidth = lw(k, 0.05); ctx.beginPath();
    for (let a = 0.15; a < 1.35; a += 0.12) { const ax = x + Math.cos(-a) * r * 1.02, ay = y + Math.sin(-a) * r * 1.02 + r * 0.95; ctx.moveTo(ax * k, ay * k); ctx.lineTo((ax + 0.3) * k, ay * k); }
    ctx.stroke(); ctx.fillStyle = 'rgba(70,74,80,0.8)'; ctx.fillRect((x - r * 0.3) * k, (y - r - 0.12) * k, r * 0.6 * k, lw(k, 0.1));
    ctx.fillRect((x - r * 0.3) * k, (y - r - 0.7) * k, lw(k, 0.04), 0.6 * k); ctx.fillRect((x + r * 0.3) * k, (y - r - 0.7) * k, lw(k, 0.04), 0.6 * k); ctx.fillRect((x - r * 0.3) * k, (y - r - 0.7) * k, r * 0.6 * k, lw(k, 0.04));
  }
  if (STYLE >= 5) {
    const h = ctx.createRadialGradient((x - r * 0.42) * k, (y - r * 0.46) * k, 0, (x - r * 0.42) * k, (y - r * 0.46) * k, r * 0.28 * k);
    h.addColorStop(0, 'rgba(255,255,255,0.32)'); h.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x * k, y * k, r * k, 0, Math.PI * 2); ctx.fill();
    if (STYLE === 5 && detail(k) > 0.3) {                                 // weld seams: equator and two gores
      ctx.save(); ctx.beginPath(); ctx.arc(x * k, y * k, r * k, 0, Math.PI * 2); ctx.clip();
      ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = lw(k, 0.04);
      ctx.beginPath(); ctx.ellipse(x * k, y * k, r * k, r * 0.16 * k, 0, 0, Math.PI * 2);
      ctx.moveTo((x - r * 0.45) * k, (y - r) * k); ctx.quadraticCurveTo((x - r * 0.6) * k, y * k, (x - r * 0.45) * k, (y + r) * k);
      ctx.moveTo((x + r * 0.45) * k, (y - r) * k); ctx.quadraticCurveTo((x + r * 0.6) * k, y * k, (x + r * 0.45) * k, (y + r) * k); ctx.stroke(); ctx.restore();
    }
  }
}
// a flat-faced block with a lit top edge and a shadowed bottom
export function block(ctx, x, y, w, h, col, k) {
  ctx.fillStyle = rgba(col); ctx.fillRect(x * k, y * k, w * k, h * k);
  ctx.fillStyle = rgba(shade(col, 1.25), 0.7); ctx.fillRect(x * k, y * k, w * k, lw(k, 0.08));
  ctx.fillStyle = rgba(shade(col, 0.6), 0.8); ctx.fillRect(x * k, (y + h) * k - lw(k, 0.08), w * k, lw(k, 0.08));
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect((x + w) * k - lw(k, 0.1), y * k, lw(k, 0.1), h * k);
  if (STYLE >= 8 && w * k > 18 && h > 1.5) {
    const d = detail(k), ps = Math.round(x * 13 + y * 7);
    // louvre vent near the top, a door at the foot on wide ground blocks, roof railing, HVAC units with turning fans
    ctx.fillStyle = `rgba(0,0,0,${0.2 * d})`; const lx = x + w * (0.12 + hash(ps) * 0.5); for (let i = 0; i < 4; i++) ctx.fillRect(lx * k, (y + 0.35 + i * 0.16) * k, 0.9 * k, lw(k, 0.06));
    if (d > 0.3) { ctx.strokeStyle = `rgba(160,164,170,${0.5 * d})`; ctx.lineWidth = lw(k, 0.04); ctx.beginPath(); ctx.moveTo(x * k, (y - 0.5) * k); ctx.lineTo((x + w) * k, (y - 0.5) * k);
      for (let s = x; s <= x + w + 0.01; s += 1.2) { ctx.moveTo(s * k, y * k); ctx.lineTo(s * k, (y - 0.5) * k); } ctx.stroke(); }
    if (w > 4) for (let i = 0; i < (w > 9 ? 2 : 1); i++) {
      const ux = x + w * (0.25 + i * 0.45), uw = 1.3, uh = 0.7;
      ctx.fillStyle = rgba(shade(C.steel, 0.92)); ctx.fillRect(ux * k, (y - uh) * k, uw * k, uh * k);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(ux * k, (y - uh) * k, uw * k, lw(k, 0.05));
      if (d > 0.45) { const fx = (ux + uw / 2) * k, fy = (y - uh - 0.04) * k, fr = 0.42 * k, a = T * 6 + i;
        ctx.strokeStyle = 'rgba(30,32,36,0.7)'; ctx.lineWidth = lw(k, 0.06); ctx.beginPath();
        for (let b = 0; b < 3; b++) { const aa = a + b * 2.094; ctx.moveTo(fx - Math.cos(aa) * fr, fy); ctx.lineTo(fx + Math.cos(aa) * fr, fy - Math.abs(Math.sin(aa)) * fr * 0.18); } ctx.stroke(); }
    }
  }
  if (STYLE === 5 && w * k > 6) {                            // cladding joints and a drip line under the parapet
    const d = detail(k), pw = w > 6 ? 1.5 : w / 3;
    ctx.fillStyle = `rgba(0,0,0,${0.09 * d})`; for (let s = x + pw; s < x + w - 0.1; s += pw) ctx.fillRect(s * k, y * k, lw(k, 0.03), h * k);
    const g = ctx.createLinearGradient(0, y * k, 0, (y + Math.min(h, 1.6)) * k); g.addColorStop(0, 'rgba(20,16,12,0.22)'); g.addColorStop(1, 'rgba(20,16,12,0)');
    ctx.fillStyle = g; ctx.fillRect(x * k, (y + 0.08) * k, w * k, Math.min(h, 1.6) * k);
  }
}
// multi-layer insulation: crinkled foil facets
export function foil(ctx, x, y, w, h, k, seed = 1, gold = true) {
  const base = gold ? C.gold : C.silver;
  ctx.fillStyle = rgba(base); ctx.fillRect(x * k, y * k, w * k, h * k);
  const d = detail(k); if (d <= 0) return;
  const n = Math.max(3, Math.round(w * h * 1.2));
  ctx.save(); ctx.beginPath(); ctx.rect(x * k, y * k, w * k, h * k); ctx.clip();
  for (let i = 0; i < n; i++) {
    const px = x + hash(seed * 31 + i) * w, py = y + hash(seed * 17 + i * 3) * h, s = 0.25 + hash(seed + i * 7) * 0.6, f = STYLE >= 9 ? 0.9 + hash(seed * 5 + i) * 0.18 : 0.72 + hash(seed * 5 + i) * 0.5;
    ctx.fillStyle = rgba(shade(base, f), (STYLE >= 9 ? 0.4 : 0.55) * d);
    ctx.beginPath(); ctx.moveTo(px * k, py * k); ctx.lineTo((px + s) * k, (py + s * 0.3) * k); ctx.lineTo((px + s * 0.4) * k, (py + s) * k); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = rgba(shade(base, 0.6), 0.6); ctx.lineWidth = lw(k, 0.03); ctx.strokeRect(x * k, y * k, w * k, h * k);
}

// ---------------------------------------------------------------- structure
// a square box truss between two points, seen side-on: two chords, a zig-zag web, nodes at the bays
export function truss(ctx, x0, y0, x1, y1, w, k, col = C.steel) {
  const L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.01) return;
  const ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy * w / 2, ny = ux * w / 2, bay = Math.max(w, 0.8);
  ctx.strokeStyle = rgba(col); ctx.lineWidth = lw(k, w * 0.09);
  ctx.beginPath(); ctx.moveTo((x0 + nx) * k, (y0 + ny) * k); ctx.lineTo((x1 + nx) * k, (y1 + ny) * k); ctx.moveTo((x0 - nx) * k, (y0 - ny) * k); ctx.lineTo((x1 - nx) * k, (y1 - ny) * k); ctx.stroke();
  if (w * k < 2.2) return;
  ctx.strokeStyle = rgba(shade(col, 0.8)); ctx.lineWidth = lw(k, w * 0.045); ctx.beginPath();
  let s = 0, up = true;
  while (s < L - 0.01) { const s2 = Math.min(L, s + bay); const a = up ? 1 : -1;
    ctx.moveTo((x0 + ux * s + nx * a) * k, (y0 + uy * s + ny * a) * k); ctx.lineTo((x0 + ux * s2 - nx * a) * k, (y0 + uy * s2 - ny * a) * k);
    ctx.moveTo((x0 + ux * s2 + nx) * k, (y0 + uy * s2 + ny) * k); ctx.lineTo((x0 + ux * s2 - nx) * k, (y0 + uy * s2 - ny) * k); s = s2; up = !up; }
  ctx.stroke();
}
// off-white radiator panel, face-on, with coolant ribs and a manifold along its root
export function radiator(ctx, x, y, w, h, k, o = {}) {
  const g = ctx.createLinearGradient(x * k, 0, (x + w) * k, 0);
  g.addColorStop(0, rgba(shade(C.radiator, 1.02))); g.addColorStop(1, rgba(shade(C.radiator, 0.8)));
  ctx.fillStyle = g; ctx.fillRect(x * k, y * k, w * k, h * k);
  const d = detail(k);
  if (d > 0) {
    ctx.fillStyle = `rgba(80,84,90,${0.32 * d})`;
    const vert = h > w, n = Math.max(3, Math.round((vert ? w : h) / 0.5));
    for (let i = 1; i < n; i++) vert ? ctx.fillRect((x + i * w / n) * k, y * k, lw(k, 0.04), h * k) : ctx.fillRect(x * k, (y + i * h / n) * k, w * k, lw(k, 0.04));
  }
  if (STYLE >= 8 && d > 0.3) {                              // coolant pulse travelling down the panel
    const vert = h > w, ph = (((T * 0.25 + x * 0.1) % 1) + 1) % 1, sg = vert ? ctx.createLinearGradient(0, y * k, 0, (y + h) * k) : ctx.createLinearGradient(x * k, 0, (x + w) * k, 0);
    sg.addColorStop(Math.max(0, ph - 0.08), 'rgba(255,255,255,0)'); sg.addColorStop(ph, 'rgba(255,255,255,0.14)'); sg.addColorStop(Math.min(1, ph + 0.08), 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(x * k, y * k, w * k, h * k);
  }
  ctx.fillStyle = rgba(C.steelD); o.root === 'top' ? ctx.fillRect(x * k, y * k, w * k, lw(k, 0.25)) : ctx.fillRect(x * k, y * k, lw(k, 0.25), h * k);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = lw(k, 0.04); ctx.strokeRect(x * k, y * k, w * k, h * k);
}
// a roll-out solar wing: mast down the middle, two cell blankets, tension frame at the tip
export function solarWing(ctx, x, y, len, wid, k, dir = 1, horiz = false, unfold = 1) {
  const L = len * unfold;
  const sx = horiz ? dir : 0, sy = horiz ? 0 : dir;
  const ax = x * k, ay = y * k, ex = (x + sx * L) * k, ey = (y + sy * L) * k;
  // the blankets
  const px = horiz ? 0 : wid / 2, py = horiz ? wid / 2 : 0;
  ctx.save();
  const rx0 = Math.min(ax, ex) - px * k, ry0 = Math.min(ay, ey) - py * k, rw = Math.abs(ex - ax) + 2 * px * k, rh = Math.abs(ey - ay) + 2 * py * k;
  const g = ctx.createLinearGradient(rx0, ry0, rx0 + rw, ry0 + rh);
  g.addColorStop(0, rgba(mix(C.cell, [70, 90, 140], 0.25))); g.addColorStop(0.5, rgba(C.cell)); g.addColorStop(1, rgba(shade(C.cell, 0.7)));
  ctx.fillStyle = g; ctx.fillRect(rx0, ry0, rw, rh);
  const d = detail(k);
  if (d > 0) {
    ctx.fillStyle = `rgba(150,170,210,${0.18 * d})`;
    const cs = 0.55 * k;
    if (horiz) { for (let xx = rx0 + cs; xx < rx0 + rw; xx += cs) ctx.fillRect(xx, ry0, Math.max(0.4, k * 0.02), rh); ctx.fillRect(rx0, ry0 + rh / 2 - Math.max(0.5, k * 0.05), rw, Math.max(1, k * 0.1)); }
    else { for (let yy = ry0 + cs; yy < ry0 + rh; yy += cs) ctx.fillRect(rx0, yy, rw, Math.max(0.4, k * 0.02)); ctx.fillRect(rx0 + rw / 2 - Math.max(0.5, k * 0.05), ry0, Math.max(1, k * 0.1), rh); }
  }
  ctx.strokeStyle = rgba([196, 168, 108], 0.85); ctx.lineWidth = lw(k, 0.06); ctx.strokeRect(rx0, ry0, rw, rh);           // gold edge tape
  ctx.fillStyle = rgba(C.steelD); horiz ? ctx.fillRect(ex - (dir > 0 ? 0 : lw(k, 0.2)), ry0 - lw(k, 0.1), lw(k, 0.2), rh + lw(k, 0.2)) : ctx.fillRect(rx0 - lw(k, 0.1), ey - (dir > 0 ? 0 : lw(k, 0.2)), rw + lw(k, 0.2), lw(k, 0.2));
  ctx.restore();
}
// a parabolic dish seen three-quarter, aimed by ang (0 = facing right), with a quadripod and a feed
export function dish(ctx, x, y, r, k, ang = -0.6, col = C.bone) {
  if (STYLE >= 8) ang += Math.sin(T * 0.22 + x * 0.7 + y) * 0.16;          // tracking: dishes slew slowly
  ctx.save(); ctx.translate(x * k, y * k); ctx.rotate(ang);
  ctx.fillStyle = rgba(shade(col, 0.55)); ctx.beginPath(); ctx.ellipse(-r * 0.08 * k, 0, r * 0.32 * k, r * k, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(0, -r * k, 0, r * k); g.addColorStop(0, rgba(shade(col, 1.05))); g.addColorStop(0.6, rgba(shade(col, 0.85))); g.addColorStop(1, rgba(shade(col, 0.6)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.27 * k, r * 0.95 * k, 0, 0, Math.PI * 2); ctx.fill();
  if (detail(k) > 0.2) { ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = lw(k, 0.02); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.15 * k, r * 0.55 * k, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = rgba(shade(C.steel, 1.1)); ctx.lineWidth = lw(k, r * 0.035);
  ctx.beginPath(); ctx.moveTo(0, -r * 0.85 * k); ctx.lineTo(r * 0.9 * k, 0); ctx.lineTo(0, r * 0.85 * k); ctx.stroke();
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(r * 0.85 * k, -r * 0.07 * k, r * 0.18 * k, r * 0.14 * k);
  ctx.restore();
}
// docking ring (IDSS style), facing along ang
export function port(ctx, x, y, k, ang = 0, D = 1.6) {
  ctx.save(); ctx.translate(x * k, y * k); ctx.rotate(ang);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(0, -D / 2 * k, 0.5 * k, D * k);
  ctx.fillStyle = rgba(C.steel); ctx.fillRect(0.5 * k, -D * 0.42 * k, 0.25 * k, D * 0.84 * k);
  if (detail(k) > 0.4) { ctx.fillStyle = rgba(C.carbon); for (const s of [-1, 1]) ctx.fillRect(0.55 * k, s * D * 0.3 * k - 0.08 * k, 0.25 * k, 0.16 * k); }
  ctx.restore();
}
// four-nozzle RCS quad
export function rcs(ctx, x, y, k, ang = 0) {
  if (k < 2) return;
  ctx.save(); ctx.translate(x * k, y * k); ctx.rotate(ang);
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-0.25 * k, -0.25 * k, 0.5 * k, 0.5 * k);
  ctx.fillStyle = rgba(C.steelD); for (const [a, b] of [[0.25, -0.06], [-0.37, -0.06], [-0.06, 0.25], [-0.06, -0.37]]) ctx.fillRect(a * k, b * k, 0.12 * k, 0.12 * k);
  if (STYLE >= 8) {                                          // an occasional attitude-control puff
    const ph = (T * 0.5 + hash(Math.round(x * 31 + y * 17)) * 7) % 7; if (ph < 0.35) { const f = 1 - ph / 0.35, dir = hash(Math.round(x * 3 + y)) > 0.5 ? 1 : -1;
      const g = ctx.createRadialGradient(dir * 0.6 * k, 0, 0, dir * 0.6 * k, 0, 1.4 * k * (1.2 - f)); g.addColorStop(0, `rgba(240,244,250,${0.7 * f})`); g.addColorStop(1, 'rgba(240,244,250,0)');
      ctx.fillStyle = g; ctx.fillRect(-2 * k, -1.5 * k, 4 * k, 3 * k); } }
  ctx.restore();
}
// navigation light: port red, starboard green, white strobe
export function navLight(ctx, x, y, k, kind, t, ph = 0) {
  const on = kind === 'strobe' ? ((t + ph) % 1.4) < 0.08 : Math.sin(t * 2.2 + ph) > 0.2;
  const c = kind === 'red' ? [255, 90, 60] : kind === 'green' ? [80, 210, 120] : [255, 255, 250];
  const s = Math.max(1.4, 0.22 * k);
  ctx.fillStyle = on ? glow(c) : rgba(shade(c, 0.28)); ctx.fillRect(x * k - s / 2, y * k - s / 2, s, s);
}
// a strip of windows; lit warm at night, dark glass with a sky glint by day
// lit windows can be collected while drawing (game: a craft in a planet's shadow paints them again, glowing, after it
// has been darkened); each entry is the window's rectangle in the drawing's own units with the transform it was drawn under
export const lights = { list: null };
// any other lit glass (a cupola, a grow-light window band): recorded for the glow at night, in already-scaled units
export function lightRect(ctx, x, y, w, h, c = null) { if (lights.list && NIGHT > 0.3 && lights.list.length < 400) lights.list.push({ m: ctx.getTransform(), cv: ctx.canvas, x, y, w, h, c }); }
export function windows(ctx, x, y, n, step, k, w = 0.45, h = 0.3, seed = 1) {
  if (detail(k) <= 0.15) return;
  for (let i = 0; i < n; i++) {
    const lit = NIGHT > 0.3 ? (STYLE >= 8 ? hash(seed * 13 + i + Math.floor(T / 6 + hash(seed + i) * 5) * 101) < 0.78 : hash(seed * 13 + i) < 0.8) : false;
    // (a lit window glows a little past its frame, deep in the night)
    if (lit && NIGHT > 0.6 && w * k > 1.5) { const gx = Math.max(1, 0.12 * k); ctx.fillStyle = rgba(C.warm, 0.16 * Math.min(1, (NIGHT - 0.6) / 0.3)); ctx.fillRect((x + i * step) * k - gx, y * k - gx, w * k + 2 * gx, h * k + 2 * gx); }
    ctx.fillStyle = lit ? rgba(C.warm, 0.95) : rgba(C.glass);
    ctx.fillRect((x + i * step) * k, y * k, w * k, h * k);
    if (lit && lights.list && lights.list.length < 400) lights.list.push({ m: ctx.getTransform(), cv: ctx.canvas, x: (x + i * step) * k, y: y * k, w: w * k, h: h * k });
    if (!lit) { ctx.fillStyle = 'rgba(170,190,220,0.25)'; ctx.fillRect((x + i * step) * k, y * k, w * k, h * 0.3 * k); }
  }
}
// small stencilled caps text (serials, names); only when it would be legible
export function stencil(ctx, text, x, y, k, size, col = [40, 42, 46], a = 0.75, align = 'left', vertical = false) {
  text = rename(text);      // (in Vesper, the hull markings read in Vesper's names: see systems.js)
  // (shown from a smaller size than before and faded in as it grows, rather than popping in at one zoom)
  const px = size * k; if (px < 2.6) return;
  const fade = Math.min(1, (px - 2.6) / 2.2); a *= fade * fade * (3 - 2 * fade);
  ctx.save(); ctx.translate(x * k, y * k); if (vertical) ctx.rotate(-Math.PI / 2);
  ctx.font = `600 ${px}px 'GF Display', 'Barlow Condensed', sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px * 0.12}px`;
  ctx.fillStyle = rgba(col, a); ctx.fillText(text, 0, 0); ctx.restore();
}
// the program stripe: one thin orange band
export function stripe(ctx, x, y, w, h, k) { ctx.fillStyle = rgba(C.orange); ctx.fillRect(x * k, y * k, w * k, Math.max(1, h * k)); }
// small machinery clutter: boxes, a pipe, a valve
export function greeble(ctx, x, y, w, h, k, seed = 1, col = C.steelD) {
  if (detail(k) <= 0.25) return;
  const n = 2 + Math.floor(hash(seed) * 4);
  for (let i = 0; i < n; i++) {
    const bw = w * (0.12 + hash(seed + i * 3) * 0.25), bh = h * (0.3 + hash(seed + i * 5) * 0.7), bx = x + hash(seed + i * 7) * (w - bw);
    ctx.fillStyle = rgba(shade(col, 0.8 + hash(seed + i) * 0.5)); ctx.fillRect(bx * k, (y + h - bh) * k, bw * k, bh * k);
  }
  ctx.fillStyle = rgba(shade(col, 0.7)); ctx.fillRect(x * k, (y + h * 0.4) * k, w * k, lw(k, 0.06));
}
// a conduit / pipe run between two points
export function pipe(ctx, x0, y0, x1, y1, k, d = 0.2, col = C.steelD) {
  ctx.strokeStyle = rgba(col); ctx.lineWidth = lw(k, d); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0 * k, y0 * k); ctx.lineTo(x1 * k, y1 * k); ctx.stroke(); ctx.lineCap = 'butt';
}
// a thin cable / tether with a slight sag
export function cable(ctx, x0, y0, x1, y1, k, sag = 0.3, col = [60, 64, 70], w = 0.05) {
  ctx.strokeStyle = rgba(col); ctx.lineWidth = lw(k, w); ctx.beginPath(); ctx.moveTo(x0 * k, y0 * k);
  ctx.quadraticCurveTo((x0 + x1) / 2 * k, ((y0 + y1) / 2 + sag) * k, x1 * k, y1 * k); ctx.stroke();
}
// a ring (torus) seen nearly edge-on: back half, then front half drawn after what sits inside it
export function ring(ctx, x, y, rx, ry, thick, k, col, front, t = 0, spokes = 4, spin = 0, hubR = 0) {
  const a0 = front ? 0 : Math.PI;
  // spokes: girders from the hub drum's surface out to the rim, turning with the ring; the ones on the far side are
  // drawn with the far half (behind the drum), the near ones with the near half, so each passes behind and in front
  // of the drum as it goes round
  const spokeRun = (near) => { if (!spokes) return;
    for (let s = 0; s < spokes; s++) { const a = spin + s / spokes * Math.PI * 2, c = Math.cos(a); if ((c >= 0) !== near) continue;
      const hx = x + c * Math.min(rx, hubR) * 0.5, hy = y + Math.sin(a) * hubR, ex = x + c * rx * 0.97, ey = y + Math.sin(a) * (ry - thick * 0.45);
      truss(ctx, hx, hy, ex, ey, Math.max(0.5, thick * 0.38), k, near ? shade(col, 0.85) : shade(col, 0.45)); } };
  if (!front) spokeRun(false);
  ctx.strokeStyle = rgba(front ? col : shade(col, 0.55)); ctx.lineWidth = lw(k, thick);
  ctx.beginPath(); ctx.ellipse(x * k, y * k, rx * k, ry * k, 0, a0 - Math.PI / 2, a0 + Math.PI / 2); ctx.stroke();
  if (front && detail(k) > 0.1) {
    // segment joints and windows along the near side, sliding round as it spins
    for (let i = 0; i < 24; i++) {
      const a = spin + i / 24 * Math.PI * 2; if (Math.cos(a) <= 0.05) continue;
      const px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(px * k - lw(k, thick * 0.45), py * k - lw(k, 0.04), lw(k, thick * 0.9), lw(k, 0.08));
      if (i % 2 === 0) { ctx.fillStyle = NIGHT > 0.3 ? rgba(C.warm, 0.9 * Math.cos(a)) : rgba(C.glass, 0.8); ctx.fillRect(px * k - lw(k, thick * 0.2), py * k + lw(k, 0.1), lw(k, thick * 0.4), lw(k, thick * 0.25)); }
    }
  }
}
// the near spokes of a ring, drawn after its hub drum and before the near half of the ring (see ring)
export function ringSpokesNear(ctx, x, y, rx, ry, thick, k, col, spokes, spin, hubR) {
  for (let s = 0; s < spokes; s++) { const a = spin + s / spokes * Math.PI * 2, c = Math.cos(a); if (c < 0) continue;
    const hx = x + c * Math.min(rx, hubR) * 0.5, hy = y + Math.sin(a) * hubR, ex = x + c * rx * 0.97, ey = y + Math.sin(a) * (ry - thick * 0.45);
    truss(ctx, hx, hy, ex, ey, Math.max(0.5, thick * 0.38), k, shade(col, 0.85)); }
}
// a rocket engine bell, opening downward from y, throat width tw, exit width ew, length L
export function bell(ctx, x, y, tw, ew, L, k, hot = 0) {
  const g = ctx.createLinearGradient((x - ew / 2) * k, 0, (x + ew / 2) * k, 0);
  g.addColorStop(0, '#2a2c30'); g.addColorStop(0.3, '#8a8d92'); g.addColorStop(0.55, '#4d5056'); g.addColorStop(1, '#1d1f22');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((x - tw / 2) * k, y * k); ctx.quadraticCurveTo((x - tw / 2) * k, (y + L * 0.6) * k, (x - ew / 2) * k, (y + L) * k);
  ctx.lineTo((x + ew / 2) * k, (y + L) * k); ctx.quadraticCurveTo((x + tw / 2) * k, (y + L * 0.6) * k, (x + tw / 2) * k, y * k); ctx.closePath(); ctx.fill();
  if (detail(k) > 0.4) { ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = lw(k, 0.03); for (let i = 1; i < 4; i++) { const yy = y + L * i / 4, ww = tw + (ew - tw) * Math.pow(i / 4, 1.6); ctx.beginPath(); ctx.moveTo((x - ww / 2) * k, yy * k); ctx.lineTo((x + ww / 2) * k, yy * k); ctx.stroke(); } }
  if (STYLE === 5) {                                         // heat tint: straw and blue bands near the throat, soot at the lip
    const h = ctx.createLinearGradient(0, y * k, 0, (y + L) * k);
    h.addColorStop(0, 'rgba(150,110,60,0.35)'); h.addColorStop(0.18, 'rgba(70,80,130,0.28)'); h.addColorStop(0.4, 'rgba(0,0,0,0)'); h.addColorStop(0.92, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = h; ctx.beginPath(); ctx.moveTo((x - tw / 2) * k, y * k); ctx.quadraticCurveTo((x - tw / 2) * k, (y + L * 0.6) * k, (x - ew / 2) * k, (y + L) * k);
    ctx.lineTo((x + ew / 2) * k, (y + L) * k); ctx.quadraticCurveTo((x + tw / 2) * k, (y + L * 0.6) * k, (x + tw / 2) * k, y * k); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = hot ? `rgba(255,170,90,${0.6 * hot})` : '#0b0c0e'; ctx.beginPath(); ctx.ellipse(x * k, (y + L) * k, ew / 2 * k, Math.max(0.6, ew * 0.12 * k), 0, 0, Math.PI * 2); ctx.fill();
}
// a hazard band (yellow/black diagonal)
export function hazard(ctx, x, y, w, h, k) {
  ctx.save(); ctx.beginPath(); ctx.rect(x * k, y * k, w * k, h * k); ctx.clip();
  ctx.fillStyle = rgba(C.hazard, 0.9); ctx.fillRect(x * k, y * k, w * k, h * k); ctx.fillStyle = 'rgba(20,20,22,0.9)';
  for (let s = -h; s < w; s += h * 1.4) { ctx.beginPath(); ctx.moveTo((x + s) * k, (y + h) * k); ctx.lineTo((x + s + h * 0.7) * k, (y + h) * k); ctx.lineTo((x + s + h * 1.4) * k, y * k); ctx.lineTo((x + s + h * 0.7) * k, y * k); ctx.fill(); }
  ctx.restore();
}
// the station's classic solar array (the look we keep): a mast with a cell blanket on each side, a pale frame, a tip
// bar. Vertical by default (dir ±1 = down/up from y0); horiz = along x.
export function solarArray(ctx, x, y0, len, w, k, dir = 1, horiz = false) {
  ctx.save();
  if (horiz) { ctx.translate(x * k, y0 * k); ctx.rotate(-Math.PI / 2 * dir); ctx.translate(-x * k, -y0 * k); dir = 1; }
  const X = x * k, Y = y0 * k, L = len * k, Wd = w * k;
  ctx.fillStyle = '#8a8f96'; ctx.fillRect(X - k * 0.12, Y, k * 0.24, dir * L);
  for (const sd of [-1, 1]) {
    const x0 = sd < 0 ? X - Wd - 0.15 * k : X + 0.15 * k, ya = dir > 0 ? Y + 0.8 * k : Y - L, h = L - 0.8 * k;
    const g = ctx.createLinearGradient(x0, ya, x0 + Wd, ya + h);
    g.addColorStop(0, '#1a2338'); g.addColorStop(0.45, '#25324d'); g.addColorStop(0.55, '#2f3e5c'); g.addColorStop(1, '#141b2c');
    ctx.fillStyle = g; ctx.fillRect(x0, ya, Wd, h);
    ctx.fillStyle = 'rgba(160,180,215,0.14)';
    const cw = Math.max(2, 0.5 * k);
    for (let xx = x0 + cw; xx < x0 + Wd; xx += cw) ctx.fillRect(xx, ya, Math.max(0.3, k * 0.02), h);
    for (let yy = ya + cw; yy < ya + h; yy += cw) ctx.fillRect(x0, yy, Wd, Math.max(0.3, k * 0.02));
    if (STYLE >= 5) { const sg = ctx.createLinearGradient(x0, ya, x0 + Wd * 0.6, ya + h); sg.addColorStop(0, 'rgba(0,0,0,0.35)'); sg.addColorStop(0.48, 'rgba(120,150,200,0)'); sg.addColorStop(0.52, 'rgba(150,175,215,0.12)'); sg.addColorStop(0.56, 'rgba(120,150,200,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.2)'); ctx.fillStyle = sg; ctx.fillRect(x0, ya, Wd, h); }
    ctx.strokeStyle = STYLE >= 5 ? 'rgba(150,148,140,0.6)' : 'rgba(200,196,186,0.7)'; ctx.lineWidth = lw(k, 0.06); ctx.strokeRect(x0, ya, Wd, h);
  }
  ctx.fillStyle = '#b9b3a2'; ctx.fillRect(X - Wd - 0.15 * k, Y + dir * L - (dir > 0 ? Math.max(0.5, k * 0.25) : 0), 2 * Wd + 0.3 * k, Math.max(0.5, k * 0.25));
  ctx.restore();
}
// a habitat ring with depth (inner and outer edges, deck joints, windows on the near side); the far half first
// (front=false), the near half after whatever sits inside it (front=true). spin turns the joints and windows.
export function ringBand(ctx, x, y, rx, ry, th, k, spin, front, col = C.bone) {
  const a0 = front ? -Math.PI / 2 : Math.PI / 2, a1 = front ? Math.PI / 2 : Math.PI * 1.5;
  const c = front ? col : shade(col, 0.5);
  ctx.strokeStyle = rgba(c); ctx.lineWidth = lw(k, th);
  ctx.beginPath(); ctx.ellipse(x * k, y * k, rx * k, ry * k, 0, a0, a1); ctx.stroke();
  ctx.strokeStyle = rgba(shade(c, 0.62)); ctx.lineWidth = lw(k, th * 0.35);
  ctx.beginPath(); ctx.ellipse(x * k, y * k, (rx + th * 0.32) * k, (ry + th * 0.32) * k, 0, a0, a1); ctx.stroke();
  if (!front) return;
  ctx.strokeStyle = rgba(shade(col, 1.12), 0.8); ctx.lineWidth = lw(k, th * 0.12);
  ctx.beginPath(); ctx.ellipse(x * k, y * k, (rx - th * 0.4) * k, (ry - th * 0.4) * k, 0, a0, a1); ctx.stroke();
  for (let j = 0; j < 36; j++) {
    const a = spin + j / 36 * Math.PI * 2, cc = Math.cos(a); if (cc <= 0.08) continue;
    const px = x + cc * rx, py = y + Math.sin(a) * ry;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(px * k - lw(k, th * 0.5), py * k - lw(k, 0.15 * th / 8), lw(k, th), lw(k, 0.3 * th / 8));
    ctx.fillStyle = NIGHT > 0.3 ? rgba(C.warm, 0.9 * cc) : rgba(C.glass, 0.85);
    ctx.fillRect(px * k - lw(k, th * 0.18), py * k + lw(k, 0.6 * th / 8), lw(k, th * 0.36), lw(k, 1.2 * th / 8));
  }
}
// THE PROGRAM MARK: an orange chevron (an ascending arrow), centred at (x, y), s metres wide. Used once per hero object.
export function mark(ctx, x, y, s, k, col = C.orange) {
  if (s * k < 3) return;
  const h = s * 0.42, t = s * 0.2;
  ctx.fillStyle = rgba(col); ctx.beginPath();
  ctx.moveTo((x - s / 2) * k, (y + h / 2) * k); ctx.lineTo(x * k, (y - h / 2) * k); ctx.lineTo((x + s / 2) * k, (y + h / 2) * k);
  ctx.lineTo((x + s / 2 - t) * k, (y + h / 2) * k); ctx.lineTo(x * k, (y - h / 2 + t * 0.85) * k); ctx.lineTo((x - s / 2 + t) * k, (y + h / 2) * k); ctx.closePath(); ctx.fill();
}
// the mark with the program name beside it (for buildings, hulls big enough to carry lettering)
export function badge(ctx, x, y, s, k, text = 'TERMINUS', col = [60, 62, 66]) {
  mark(ctx, x, y, s, k);
  stencil(ctx, text, x + s * 0.75, y + s * 0.02, k, s * 0.42, col, 0.85, 'left');
}

// ---------------------------------------------------------------- v5 finish
// finish(ctx, draw, o) draws an object into its own layer, weathers that layer only (grain, mottling, staining, soot),
// then lays it down through a film grade (a little less saturation, a little more contrast). The same pass works on
// anything, including the game's own drawers, so every object picks up the same grit and the same grade.
//   o.mode: 'space' (grain + mottling, harder light), 'ground' (rain staining from the top, dirt at the foot),
//           'rocket' (soot rising from the engines, staining). o.seed varies the pattern. o.cache keeps the bbox.
const RNDCV = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const [r, gg, b, a] = f(i); im.data.set([r, gg, b, a], i * 4); } g.putImageData(im, 0, 0); return c; };
let GR = null, LAYER = null, MASK = null;
function grains() {
  if (GR) return GR;
  const rnd = i => hash(i * 2654435761 + 7);
  GR = {
    dark: RNDCV(192, 192, i => [8, 6, 4, Math.pow(rnd(i), 3) * 150]),
    light: RNDCV(192, 192, i => [255, 250, 240, Math.pow(rnd(i + 99991), 5) * 90]),
    blot: [0, 1, 2, 3].map(s => RNDCV(24, 24, i => [22, 18, 14, Math.pow(rnd(i * 3 + s * 7777), 2) * 255])),
  };
  return GR;
}
function bboxOf(c, W, H) {
  const step = 3, d = c.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (d[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < x0 ? null : { x: Math.max(0, x0 - step), y: Math.max(0, y0 - step), w: Math.min(W, x1 + step) - x0 + step, h: Math.min(H, y1 + step) - y0 + step };
}
export function finish(ctx, draw, o = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height, mode = o.mode || 'space', seed = o.seed || 1;
  if (!LAYER) LAYER = document.createElement('canvas');
  if (LAYER.width !== W || LAYER.height !== H) { LAYER.width = W; LAYER.height = H; }
  const c = LAYER.getContext('2d', { willReadFrequently: true });
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.filter = 'none'; c.clearRect(0, 0, W, H);
  c.setTransform(ctx.getTransform()); c.save(); draw(c); c.restore();
  c.setTransform(1, 0, 0, 1, 0, 0);
  let bb = o.cache && o.cache.W === W && o.cache.H === H ? o.cache.bb : null;
  if (!bb) { bb = bboxOf(c, W, H); if (o.cache) Object.assign(o.cache, { W, H, bb }); }
  if (bb && o.clean) {
    // v6: no wear at all; just the soft warm-key / cool-fill grade, cut back to the object
    if (!MASK) MASK = document.createElement('canvas');
    if (MASK.width !== W || MASK.height !== H) { MASK.width = W; MASK.height = H; }
    const m = MASK.getContext('2d'); m.clearRect(0, 0, W, H); m.drawImage(LAYER, 0, 0);
    const gr = c.createLinearGradient(bb.x, bb.y, bb.x + bb.w, bb.y + bb.h);
    gr.addColorStop(0, 'rgba(255,244,226,0.28)'); gr.addColorStop(0.5, 'rgba(128,128,128,0)'); gr.addColorStop(1, 'rgba(90,110,150,0.3)');
    c.globalCompositeOperation = 'soft-light'; c.fillStyle = gr; c.fillRect(bb.x, bb.y, bb.w, bb.h);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(MASK, 0, 0); c.globalCompositeOperation = 'source-over';
  } else if (bb) {
    const g = grains(), u = Math.max(1, W / 700);
    if (!MASK) MASK = document.createElement('canvas');
    if (MASK.width !== W || MASK.height !== H) { MASK.width = W; MASK.height = H; }
    const m = MASK.getContext('2d'); m.clearRect(0, 0, W, H); m.drawImage(LAYER, 0, 0);
    // the grade: warm key from the sun side, cool fill on the shadow side (soft light), then cut back to the object
    const gr = c.createLinearGradient(bb.x, bb.y, bb.x + bb.w, bb.y + bb.h);
    gr.addColorStop(0, mode === 'space' ? 'rgba(255,236,205,0.5)' : 'rgba(255,226,186,0.45)'); gr.addColorStop(0.5, 'rgba(128,128,128,0.0)'); gr.addColorStop(1, 'rgba(60,82,120,0.55)');
    c.globalCompositeOperation = 'soft-light'; c.fillStyle = gr; c.fillRect(bb.x, bb.y, bb.w, bb.h);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(MASK, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    // mottling: big soft blotches, the uneven tone of real panels and paint
    c.imageSmoothingEnabled = true; c.globalAlpha = mode === 'space' ? 0.1 : 0.11;
    c.drawImage(g.blot[seed % 4], bb.x, bb.y, bb.w, bb.h);
    c.globalAlpha = mode === 'space' ? 0.06 : 0.09; c.drawImage(g.blot[(seed + 1) % 4], bb.x - bb.w * 0.3, bb.y, bb.w * 2.2, bb.h * 2.2);
    // grain
    c.globalAlpha = 1; c.imageSmoothingEnabled = false;
    c.fillStyle = c.createPattern(g.dark, 'repeat'); c.globalAlpha = mode === 'space' ? 0.1 : 0.14; c.fillRect(bb.x, bb.y, bb.w, bb.h);
    c.fillStyle = c.createPattern(g.light, 'repeat'); c.globalAlpha = 0.12; c.fillRect(bb.x, bb.y, bb.w, bb.h);
    c.globalAlpha = 1;
    if (mode !== 'space') {
      // staining: thin streaks running down from ledges and seams
      const n = Math.round(bb.w / (5 * u));
      for (let i = 0; i < n; i++) {
        const r1 = hash(seed * 977 + i), r2 = hash(seed * 131 + i * 3), r3 = hash(seed * 71 + i * 7);
        const x = bb.x + r1 * bb.w, y0 = bb.y + r2 * bb.h * 0.75, len = bb.h * (0.04 + r3 * 0.3), a = 0.05 + hash(i * 13 + seed) * 0.12;
        const sg = c.createLinearGradient(0, y0, 0, y0 + len); sg.addColorStop(0, `rgba(26,20,14,${a})`); sg.addColorStop(1, 'rgba(26,20,14,0)');
        c.fillStyle = sg; c.fillRect(x, y0, u * (0.6 + r3 * 1.6), len);
      }
      // dirt at the foot
      const fh = bb.h * (mode === 'rocket' ? 0.34 : 0.14), fg = c.createLinearGradient(0, bb.y + bb.h, 0, bb.y + bb.h - fh);
      fg.addColorStop(0, mode === 'rocket' ? 'rgba(18,15,12,0.5)' : 'rgba(46,36,26,0.3)'); fg.addColorStop(1, 'rgba(18,15,12,0)');
      c.fillStyle = fg; c.fillRect(bb.x, bb.y + bb.h - fh, bb.w, fh);
      if (mode === 'rocket') for (let i = 0; i < n * 0.6; i++) {          // soot licks rising from the base
        const x = bb.x + hash(seed * 59 + i) * bb.w, len = bb.h * (0.1 + hash(seed * 37 + i * 5) * 0.45), y1 = bb.y + bb.h;
        const sg = c.createLinearGradient(0, y1, 0, y1 - len); sg.addColorStop(0, 'rgba(14,12,10,0.4)'); sg.addColorStop(1, 'rgba(14,12,10,0)');
        c.fillStyle = sg; c.fillRect(x, y1 - len, u * (1 + hash(i * 3 + seed) * 4), len);
      }
    } else {
      // hard space light: deepen the shadow side a touch
      const sg = c.createLinearGradient(bb.x, bb.y, bb.x + bb.w, bb.y + bb.h); sg.addColorStop(0, 'rgba(255,248,236,0.05)'); sg.addColorStop(0.55, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,10,0.16)');
      c.fillStyle = sg; c.fillRect(bb.x, bb.y, bb.w, bb.h);
    }
    c.globalCompositeOperation = 'source-over';
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = o.filter || (o.clean ? 'contrast(1.04)' : mode === 'space' ? 'saturate(0.78) contrast(1.12) brightness(0.97)' : 'saturate(0.8) contrast(1.07) brightness(0.98)');
  ctx.drawImage(LAYER, 0, 0); ctx.restore();
}

// ---------------------------------------------------------------- v8 moving parts
// vapour: soft puffs rising and drifting from a vent at (x, y); size in metres. Boil-off, steam, purge.
export function vapor(ctx, x, y, k, size = 1, seed = 1, drift = 0.6, n = 5) {
  for (let i = 0; i < n; i++) {
    const ph = ((T * 0.35 + i / n + hash(seed * 7 + i) * 0.3) % 1), r = size * (0.4 + ph * 1.6), a = 0.32 * (1 - ph) * Math.min(1, ph * 6);
    const px = x + drift * ph * size * 3 + Math.sin(T * 0.8 + i * 2 + seed) * 0.2 * size, py = y - ph * size * 4;
    const g = ctx.createRadialGradient(px * k, py * k, 0, px * k, py * k, r * k); g.addColorStop(0, `rgba(236,240,246,${a})`); g.addColorStop(1, 'rgba(236,240,246,0)');
    ctx.fillStyle = g; ctx.fillRect((px - r) * k, (py - r) * k, 2 * r * k, 2 * r * k);
  }
}
// a small service tug: a box bus, a ring of RCS, two little wings, a dish; flies about (caller moves it)
export function tug(ctx, x, y, k, ang = 0, s = 1) {
  ctx.save(); ctx.translate(x * k, y * k); ctx.rotate(ang); ctx.scale(s, s);
  ctx.fillStyle = rgba(C.cell); ctx.fillRect(-2.6 * k, -0.25 * k, 1.6 * k, 0.5 * k); ctx.fillRect(1 * k, -0.25 * k, 1.6 * k, 0.5 * k);
  ctx.fillStyle = rgba(C.bone); ctx.fillRect(-1 * k, -0.7 * k, 2 * k, 1.4 * k); ctx.fillStyle = rgba(C.gold); ctx.fillRect(-1 * k, 0.2 * k, 2 * k, 0.5 * k);
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(-1 * k, -0.15 * k, 2 * k, Math.max(0.6, 0.08 * k));
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-0.3 * k, -1.1 * k, 0.6 * k, 0.4 * k);
  const on = (T % 2.6) < 0.12; ctx.fillStyle = on ? 'rgba(255,255,250,1)' : 'rgba(90,90,90,1)'; ctx.fillRect(-0.08 * k, 0.75 * k, Math.max(1, 0.16 * k), Math.max(1, 0.16 * k));
  if ((T * 0.9) % 3 < 0.25) { const g = ctx.createRadialGradient(-1.4 * k, 0, 0, -1.4 * k, 0, 1.2 * k); g.addColorStop(0, 'rgba(240,244,250,0.6)'); g.addColorStop(1, 'rgba(240,244,250,0)'); ctx.fillStyle = g; ctx.fillRect(-2.6 * k, -1.2 * k, 2.4 * k, 2.4 * k); }
  ctx.restore();
}
// a small utility truck for aprons and roads
export function truck(ctx, x, k, dir = 1, col = [214, 168, 52]) {
  ctx.save(); ctx.translate(x * k, 0); ctx.scale(dir, 1);
  ctx.fillStyle = rgba(col); ctx.fillRect(-1.8 * k, -1.5 * k, 2.4 * k, 1.1 * k); ctx.fillStyle = rgba(shade(col, 0.85)); ctx.fillRect(0.6 * k, -1.9 * k, 1.2 * k, 1.5 * k);
  ctx.fillStyle = NIGHT > 0.3 ? 'rgba(255,236,200,0.95)' : rgba(C.glass); ctx.fillRect(1.05 * k, -1.75 * k, 0.65 * k, 0.55 * k);
  ctx.fillStyle = rgba(C.carbon); for (const wx of [-1.1, 1.2]) { ctx.beginPath(); ctx.arc(wx * k, -0.35 * k, 0.35 * k, 0, Math.PI * 2); ctx.fill(); }
  if ((T * 2) % 1 < 0.5) { ctx.fillStyle = 'rgba(255,170,40,0.95)'; ctx.fillRect(0.95 * k, -2.05 * k, Math.max(1, 0.2 * k), Math.max(1, 0.14 * k)); }
  if (NIGHT > 0.3) { const g = ctx.createLinearGradient(1.8 * k, 0, 5 * k, 0); g.addColorStop(0, 'rgba(255,236,200,0.35)'); g.addColorStop(1, 'rgba(255,236,200,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(1.8 * k, -0.9 * k); ctx.lineTo(5 * k, -1.4 * k); ctx.lineTo(5 * k, 0); ctx.lineTo(1.8 * k, -0.6 * k); ctx.fill(); }
  ctx.restore();
}
// a figure in a suit or coveralls, walking (2 m tall at most; only drawn when it would read)
export function person(ctx, x, k, suit = false, dir = 1, work = false) {
  if (k < 3) return;
  const st = work ? 0.12 : Math.sin(T * 5 + x) * 0.18;
  if (work) { ctx.save(); ctx.translate(x * k, 0); ctx.scale(dir, 1); ctx.strokeStyle = suit ? rgba(C.bone) : 'rgba(70,74,80,1)'; ctx.lineWidth = lw(k, 0.16);
    const a = Math.sin(T * 4 + x) * 0.25; ctx.beginPath(); ctx.moveTo(0, -1.4 * k); ctx.lineTo(Math.cos(-0.5 + a) * 0.6 * k, (-1.4 + Math.sin(-0.5 + a) * 0.6) * k); ctx.stroke(); ctx.restore(); } ctx.save(); ctx.translate(x * k, 0); ctx.scale(dir, 1);
  ctx.strokeStyle = suit ? rgba(C.bone) : 'rgba(70,74,80,1)'; ctx.lineWidth = lw(k, 0.22); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -0.95 * k); ctx.lineTo(st * k, 0); ctx.moveTo(0, -0.95 * k); ctx.lineTo(-st * k, 0); ctx.moveTo(0, -0.95 * k); ctx.lineTo(0, -1.55 * k); ctx.stroke();
  ctx.fillStyle = suit ? rgba(C.bone) : rgba(C.hazard); ctx.beginPath(); ctx.arc(0, -1.75 * k, 0.2 * k, 0, Math.PI * 2); ctx.fill();
  if (suit) { ctx.fillStyle = rgba(C.gold); ctx.fillRect(0.02 * k, -1.85 * k, 0.16 * k, 0.12 * k); ctx.fillStyle = rgba(C.bone); ctx.fillRect(-0.32 * k, -1.55 * k, 0.2 * k, 0.5 * k); }
  ctx.lineCap = 'butt'; ctx.restore();
}

// ---------------------------------------------------------------- v9 purposeful motion
// route: a vehicle (or a crew member) visiting stops in order and then returning, waiting at each stop.
// stops: [{x, wait}], speed m/s. Returns { x, dir, at (index of the stop it is waiting at, or -1), u (0..1 through the
// wait or the drive), leg (index of the stop it is driving away from) }.
export function route(t, stops, speed, off = 0) {
  const n = stops.length, legs = [];
  let tot = 0; for (let i = 0; i < n; i++) { const a = stops[i], b = stops[(i + 1) % n], d = Math.abs(b.x - a.x) / speed; legs.push({ a, b, w: a.wait, d }); tot += a.wait + d; }
  let u = (((t + off) % tot) + tot) % tot;
  for (let i = 0; i < n; i++) { const L = legs[i];
    if (u < L.w) return { x: L.a.x, dir: Math.sign(L.b.x - L.a.x) || 1, at: i, u: u / Math.max(0.001, L.w), leg: i };
    u -= L.w; if (u < L.d) { const f = u / L.d, e = f * f * (3 - 2 * f); return { x: L.a.x + (L.b.x - L.a.x) * e, dir: Math.sign(L.b.x - L.a.x) || 1, at: -1, u: f, leg: i }; }
    u -= L.d; }
  return { x: stops[0].x, dir: 1, at: 0, u: 0, leg: 0 };
}
// a work vehicle with a load: kind 'dump' (ore body that tips), 'tank' (tanker), 'flat' (flatbed with a stage), 'fork'
export function vehicle(ctx, x, k, dir, kind, load = 0, tip = 0) {
  ctx.save(); ctx.translate(x * k, 0); ctx.scale(dir, 1);
  const cab = kind === 'fork' ? [214, 168, 52] : [226, 222, 212];
  ctx.fillStyle = rgba(C.carbon); const wh = kind === 'fork' ? [-0.7, 0.7] : kind === 'flat' ? [-3.4, -2.2, 1.8] : [-1.6, 1.6];
  for (const wx of wh) { ctx.beginPath(); ctx.arc(wx * k, -0.42 * k, 0.42 * k, 0, Math.PI * 2); ctx.fill(); }
  if (kind === 'fork') {
    ctx.fillStyle = rgba(cab); ctx.fillRect(-1 * k, -1.5 * k, 2 * k, 0.9 * k); ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.12); ctx.strokeRect(-0.8 * k, -2.6 * k, 1.1 * k, 1.1 * k);
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(1 * k, -2.8 * k, 0.12 * k, 2.4 * k); const fy = -0.5 - load * 0.9; ctx.fillRect(1 * k, fy * k, 1.3 * k, 0.08 * k);
    if (load > 0) { ctx.fillStyle = rgba([186, 150, 98]); ctx.fillRect(1.05 * k, (fy - 1) * k, 1.2 * k, 1 * k); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(1.05 * k, (fy - 0.55) * k, 1.2 * k, lw(k, 0.05)); }
    ctx.restore(); return;
  }
  ctx.fillStyle = rgba(C.graphite); const L0 = kind === 'flat' ? -4.6 : -2.4, L1 = 1.4; ctx.fillRect(L0 * k, -1.05 * k, (L1 - L0) * k, 0.3 * k);
  ctx.fillStyle = rgba(cab); ctx.fillRect(1.3 * k, -2.3 * k, 1.5 * k, 1.5 * k); ctx.fillStyle = NIGHT > 0.3 ? 'rgba(255,236,200,0.95)' : rgba(C.glass); ctx.fillRect(1.9 * k, -2.15 * k, 0.75 * k, 0.6 * k);
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(1.3 * k, -1.2 * k, 1.5 * k, Math.max(0.6, 0.1 * k));
  if ((T * 2) % 1 < 0.5) { ctx.fillStyle = 'rgba(255,170,40,0.95)'; ctx.fillRect(1.7 * k, -2.45 * k, Math.max(1, 0.25 * k), Math.max(1, 0.15 * k)); }
  if (kind === 'dump') {
    ctx.save(); ctx.translate(-2.4 * k, -1.05 * k); ctx.rotate(-tip);
    ctx.fillStyle = rgba(cab); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(3.6 * k, 0); ctx.lineTo(3.8 * k, -1.5 * k); ctx.lineTo(-0.2 * k, -1.5 * k); ctx.closePath(); ctx.fill();
    if (load > 0) { ctx.fillStyle = rgba([120, 112, 100]); ctx.beginPath(); ctx.moveTo(0.1 * k, -1.5 * k); ctx.quadraticCurveTo(1.8 * k, (-1.5 - 1.1 * load) * k, 3.6 * k, -1.5 * k); ctx.fill(); }
    ctx.restore();
    if (tip > 0.3) { ctx.fillStyle = rgba([120, 112, 100], Math.min(1, (tip - 0.3) * 2)); ctx.beginPath(); ctx.moveTo(-5 * k, 0); ctx.quadraticCurveTo(-3.6 * k, -1.2 * tip * k, -2.4 * k, 0); ctx.fill(); }
  } else if (kind === 'tank') {
    cylH(ctx, -2.4, -1.9, 3.6, 1.7, C.bone, k, { end: 'both' }); ctx.fillStyle = rgba(C.fuel); ctx.fillRect(-2.4 * k, -2.05 * k, 3.6 * k, Math.max(0.6, 0.18 * k));
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-0.7 * k, -2.85 * k, 0.5 * k, 0.12 * k);
  } else if (kind === 'flat' && load > 0) {
    cylH(ctx, -4.4, -2.25, 5.4, 2.4, C.bone, k, { seg: 1.8 }); ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-4.4 * k, -3.45 * k, 0.8 * k, 2.4 * k); stripe(ctx, -3.6, -1.4, 4.6, 0.12, k);
  }
  ctx.restore();
}
// a hose from (x0,y0) to (x1,y1) with a sag
export function hose(ctx, x0, y0, x1, y1, k, col = [40, 42, 46]) { ctx.strokeStyle = rgba(col); ctx.lineWidth = lw(k, 0.12); ctx.beginPath(); ctx.moveTo(x0 * k, y0 * k); ctx.quadraticCurveTo((x0 + x1) / 2 * k, (Math.max(y0, y1) + 1) * k, x1 * k, y1 * k); ctx.stroke(); }
// a cargo pod for orbital resupply: a short pressurised can with a berthing ring and a grapple fixture
export function pod(ctx, x, y, k, ang = 0, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(x * k, y * k); ctx.rotate(ang);
  cylH(ctx, -1.3, 0, 2.6, 2, C.bone, k, { end: 'both', seg: 1.3 }); ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-1.5 * k, -0.8 * k, 0.3 * k, 1.6 * k);
  stripe(ctx, -1.3, 0.55, 2.6, 0.1, k); ctx.fillStyle = 'rgba(40,42,46,0.8)'; ctx.fillRect(0.2 * k, -0.6 * k, 0.4 * k, 0.4 * k);
  ctx.restore();
}

// dockRun: one resupply cycle for a tug. Flies in from `from`, slows to `near`, creeps to `dock`, holds, backs to `near`,
// leaves for `away`. Times (s): in 14, final 4, hold 10, back 3, out 9. Returns position, phase and phase progress.
export function dockRun(t, P) {
  const ph = [['in', 14], ['final', 4], ['hold', P.hold || 10], ['back', 3], ['out', 9]], tot = ph.reduce((a, p) => a + p[1], 0);
  let u = ((((t + (P.off || 0)) % tot) + tot) % tot); const ease = f => f * f * (3 - 2 * f), lerp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  for (const [name, d] of ph) { if (u < d) { const f = u / d; let p;
      if (name === 'in') p = lerp(P.from, P.near, ease(f)); else if (name === 'final') p = lerp(P.near, P.dock, f); else if (name === 'hold') p = P.dock; else if (name === 'back') p = lerp(P.dock, P.near, ease(f)); else p = lerp(P.near, P.away, ease(f) * ease(f));
      return { x: p[0], y: p[1], phase: name, u: f, fade: name === 'out' ? 1 - Math.max(0, (f - 0.7) / 0.3) : name === 'in' ? Math.min(1, f / 0.15) : 1 }; }
    u -= d; }
  return { x: P.from[0], y: P.from[1], phase: 'in', u: 0, fade: 0 };
}

// ---------------------------------------------------------------- hydroponics
// Plants as real crops, not blobs: leaves fanning from a stem, in three kinds (lettuce rosettes, wheat blades,
// trellised tomato vines with fruit), standing in white nutrient-film channels under LED light bars. `plant` draws one
// at (x, y) (y is its base) with height h; `growRack` draws shelves of them from yTop down, shelfH apart.
export function plant(ctx, x, y, h, k, kind, seed, T = 0) {
  const sw = Math.sin(T * 0.8 + seed * 1.7) * 0.06, g0 = mix([46, 120, 58], [104, 172, 78], hash(seed * 3 + 1)), g1 = shade(g0, 0.7);
  const leaf = (a, L, wdt, col) => { const tx = x + Math.cos(a) * L + sw * L, ty = y + Math.sin(a) * L, nx = -Math.sin(a) * wdt, ny = Math.cos(a) * wdt, mx = (x + tx) / 2, my = (y + ty) / 2;
    ctx.fillStyle = rgba(col); ctx.beginPath(); ctx.moveTo(x * k, y * k); ctx.quadraticCurveTo((mx + nx) * k, (my + ny) * k, tx * k, ty * k); ctx.quadraticCurveTo((mx - nx) * k, (my - ny) * k, x * k, y * k); ctx.fill(); };
  if (h * k < 2.2) { ctx.fillStyle = rgba(g0); ctx.beginPath(); ctx.moveTo((x - h * 0.45) * k, y * k); ctx.lineTo((x + sw * h) * k, (y - h) * k); ctx.lineTo((x + h * 0.45) * k, y * k); ctx.fill(); return; }   // too small for leaves: a tuft
  if (kind === 'wheat') {
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.16 + (hash(seed + i) - 0.5) * 0.1; leaf(a, h * (0.8 + hash(seed * 5 + i) * 0.25), h * 0.035, i % 2 ? g0 : g1); }
    ctx.fillStyle = rgba([206, 182, 104]); for (let i = 1; i < 4; i++) { const a = -Math.PI / 2 + (i - 2) * 0.16, L = h * 0.98; ctx.beginPath(); ctx.ellipse((x + Math.cos(a) * L + sw * h) * k, (y + Math.sin(a) * L) * k, h * 0.035 * k, h * 0.11 * k, a + Math.PI / 2, 0, Math.PI * 2); ctx.fill(); }   // ears
  } else if (kind === 'tomato') {
    ctx.strokeStyle = rgba([86, 120, 60]); ctx.lineWidth = lw(k, h * 0.025); ctx.beginPath(); ctx.moveTo(x * k, y * k); ctx.lineTo((x + sw * h) * k, (y - h) * k); ctx.stroke();   // vine up the trellis string
    for (let i = 0; i < 6; i++) { const yy = y - h * (0.15 + i * 0.15), s = i % 2 ? 1 : -1; const bx = x + sw * h * (i / 6);
      ctx.save(); ctx.translate(0, (yy - y) * k); leaf(-Math.PI / 2 + s * 1.05, h * 0.22, h * 0.07, i % 2 ? g0 : g1); ctx.restore();
      if (i % 2 === 0 && i > 0) { ctx.fillStyle = rgba(i === 2 ? [210, 64, 48] : [228, 128, 52]); ctx.beginPath(); ctx.arc((bx - s * h * 0.08) * k, (yy + h * 0.06) * k, Math.max(0.6, h * 0.045 * k), 0, Math.PI * 2); ctx.fill(); } }
  } else {                                                                           // lettuce / leafy greens: a rosette
    for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42, L = h * (i === 3 ? 0.95 : 0.6 + 0.25 * (1 - Math.abs(i - 3) / 3)); leaf(a, L, h * 0.16, [g1, g0, mix(g0, [170, 210, 110], 0.4)][i % 3]); }
  }
}
export function growRack(ctx, x0, x1, yTop, n, shelfH, k, seed, T = 0, kinds = ['lettuce', 'wheat', 'lettuce']) {
  for (let r = 0; r < n; r++) {
    const top = yTop + r * shelfH, base = top + shelfH - 0.08 * shelfH, kind = kinds[r % kinds.length], ph = kind === 'tomato' ? shelfH * 0.8 : shelfH * (kind === 'wheat' ? 0.62 : 0.42);
    // the LED bar under the shelf above, and the light it throws down onto the crop
    const lg = ctx.createLinearGradient(0, top * k, 0, base * k); lg.addColorStop(0, 'rgba(255,236,236,0.34)'); lg.addColorStop(1, 'rgba(255,236,236,0.03)');
    ctx.fillStyle = lg; ctx.fillRect(x0 * k, top * k, (x1 - x0) * k, (base - top) * k);
    ctx.fillStyle = rgba(shade([60, 62, 68], 1)); ctx.fillRect(x0 * k, top * k, (x1 - x0) * k, Math.max(1, 0.06 * shelfH * k));
    ctx.fillStyle = 'rgba(255,240,245,0.95)'; ctx.fillRect(x0 * k, (top + 0.06 * shelfH) * k, (x1 - x0) * k, Math.max(0.7, 0.035 * shelfH * k));
    // the crop in its channel
    const step = kind === 'tomato' ? shelfH * 0.55 : kind === 'wheat' ? shelfH * 0.16 : shelfH * 0.36, cnt = Math.max(2, Math.floor((x1 - x0 - step * 0.4) / step));
    for (let i = 0; i < cnt; i++) { const x = x0 + step * 0.5 + i * (x1 - x0 - step) / Math.max(1, cnt - 1);
      if (kind === 'tomato') { ctx.strokeStyle = 'rgba(220,220,210,0.45)'; ctx.lineWidth = Math.max(0.5, 0.01 * shelfH * k); ctx.beginPath(); ctx.moveTo(x * k, (top + 0.1 * shelfH) * k); ctx.lineTo(x * k, base * k); ctx.stroke(); }
      plant(ctx, x, base, ph * (0.85 + 0.3 * hash(seed * 13 + r * 7 + i)), k, kind, seed * 97 + r * 31 + i, T); }
    ctx.fillStyle = rgba([228, 230, 232]); ctx.fillRect(x0 * k, base * k, (x1 - x0) * k, Math.max(1, 0.08 * shelfH * k));     // the white nutrient channel
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0 * k, (base + 0.08 * shelfH) * k, (x1 - x0) * k, Math.max(0.5, 0.03 * shelfH * k));
    ctx.fillStyle = rgba([70, 150, 190], 0.9); ctx.fillRect((x1 - 0.12 * shelfH) * k, (base - 0.02 * shelfH) * k, 0.1 * shelfH * k, 0.12 * shelfH * k);   // the feed line
  }
}
