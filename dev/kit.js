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

export const C = {
  bone: [226, 222, 212], boneD: [150, 148, 142], graphite: [52, 55, 61], carbon: [32, 34, 38], steel: [128, 134, 142],
  steelD: [78, 83, 90], gold: [190, 152, 78], silver: [184, 188, 192], cell: [24, 36, 66], radiator: [206, 204, 196],
  orange: [240, 106, 44], fuel: [216, 164, 74], he3: [159, 199, 181], sci: [143, 168, 208], warm: [255, 212, 150],
  glass: [22, 30, 42], rust: [120, 82, 60], concrete: [118, 116, 110], hazard: [214, 168, 52],
};
export const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const shade = (c, f) => c.map(x => Math.max(0, Math.min(255, x * f)));
export const hash = n => { let t = (n | 0) * 0x9E3779B1; t ^= t >>> 15; t = Math.imul(t, 0x85EBCA77); t ^= t >>> 13; t = Math.imul(t, 0xC2B2AE3D); t ^= t >>> 16; return (t >>> 0) / 4294967296; };
export const lw = (k, m) => Math.max(0.5, m * k);
// how much fine detail there is room for: 0 below ~1.5 px/m, 1 from ~6 px/m
let BIAS = 1;
export function setDetailBias(b) { BIAS = b; }
export const detail = k => Math.max(0, Math.min(1, (k * BIAS - 1.5) / 4.5));
let NIGHT = 0;
export function setNight(n) { NIGHT = n; }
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
}
// sphere lit from the upper left, with a cool bounce on the shadowed rim
export function sphere(ctx, x, y, r, col, k) {
  const g = ctx.createRadialGradient((x - r * 0.38) * k, (y - r * 0.42) * k, r * 0.06 * k, (x - r * 0.08) * k, (y - r * 0.08) * k, r * 1.12 * k);
  g.addColorStop(0, rgba(shade(col, 1.12))); g.addColorStop(0.45, rgba(col)); g.addColorStop(0.85, rgba(shade(col, 0.55))); g.addColorStop(1, rgba(mix(shade(col, 0.45), [120, 140, 170], 0.25)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x * k, y * k, r * k, 0, Math.PI * 2); ctx.fill();
}
// a flat-faced block with a lit top edge and a shadowed bottom
export function block(ctx, x, y, w, h, col, k) {
  ctx.fillStyle = rgba(col); ctx.fillRect(x * k, y * k, w * k, h * k);
  ctx.fillStyle = rgba(shade(col, 1.25), 0.7); ctx.fillRect(x * k, y * k, w * k, lw(k, 0.08));
  ctx.fillStyle = rgba(shade(col, 0.6), 0.8); ctx.fillRect(x * k, (y + h) * k - lw(k, 0.08), w * k, lw(k, 0.08));
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect((x + w) * k - lw(k, 0.1), y * k, lw(k, 0.1), h * k);
}
// multi-layer insulation: crinkled foil facets
export function foil(ctx, x, y, w, h, k, seed = 1, gold = true) {
  const base = gold ? C.gold : C.silver;
  ctx.fillStyle = rgba(base); ctx.fillRect(x * k, y * k, w * k, h * k);
  const d = detail(k); if (d <= 0) return;
  const n = Math.max(3, Math.round(w * h * 1.2));
  ctx.save(); ctx.beginPath(); ctx.rect(x * k, y * k, w * k, h * k); ctx.clip();
  for (let i = 0; i < n; i++) {
    const px = x + hash(seed * 31 + i) * w, py = y + hash(seed * 17 + i * 3) * h, s = 0.25 + hash(seed + i * 7) * 0.6, f = 0.72 + hash(seed * 5 + i) * 0.5;
    ctx.fillStyle = rgba(shade(base, f), 0.55 * d);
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
  ctx.restore();
}
// navigation light: port red, starboard green, white strobe
export function navLight(ctx, x, y, k, kind, t, ph = 0) {
  const on = kind === 'strobe' ? ((t + ph) % 1.4) < 0.08 : Math.sin(t * 2.2 + ph) > 0.2;
  const c = kind === 'red' ? [255, 90, 60] : kind === 'green' ? [80, 210, 120] : [255, 255, 250];
  const s = Math.max(1.4, 0.22 * k);
  ctx.fillStyle = on ? rgba(c) : rgba(shade(c, 0.28)); ctx.fillRect(x * k - s / 2, y * k - s / 2, s, s);
}
// a strip of windows; lit warm at night, dark glass with a sky glint by day
export function windows(ctx, x, y, n, step, k, w = 0.45, h = 0.3, seed = 1) {
  if (detail(k) <= 0.15) return;
  for (let i = 0; i < n; i++) {
    const lit = NIGHT > 0.3 ? hash(seed * 13 + i) < 0.8 : false;
    ctx.fillStyle = lit ? rgba(C.warm, 0.95) : rgba(C.glass);
    ctx.fillRect((x + i * step) * k, y * k, w * k, h * k);
    if (!lit) { ctx.fillStyle = 'rgba(170,190,220,0.25)'; ctx.fillRect((x + i * step) * k, y * k, w * k, h * 0.3 * k); }
  }
}
// small stencilled caps text (serials, names); only when it would be legible
export function stencil(ctx, text, x, y, k, size, col = [40, 42, 46], a = 0.75, align = 'left', vertical = false) {
  const px = size * k; if (px < 5) return;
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
export function ring(ctx, x, y, rx, ry, thick, k, col, front, t = 0, spokes = 4, spin = 0) {
  const a0 = front ? 0 : Math.PI;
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
  if (front && spokes) {
    ctx.strokeStyle = rgba(shade(col, 0.75)); ctx.lineWidth = lw(k, thick * 0.25); ctx.beginPath();
    for (let s = 0; s < spokes; s++) { const a = spin + s / spokes * Math.PI * 2; if (Math.cos(a) < 0) continue; ctx.moveTo(x * k, y * k); ctx.lineTo((x + Math.cos(a) * rx) * k, (y + Math.sin(a) * ry) * k); }
    ctx.stroke();
  }
}
// a rocket engine bell, opening downward from y, throat width tw, exit width ew, length L
export function bell(ctx, x, y, tw, ew, L, k, hot = 0) {
  const g = ctx.createLinearGradient((x - ew / 2) * k, 0, (x + ew / 2) * k, 0);
  g.addColorStop(0, '#2a2c30'); g.addColorStop(0.3, '#8a8d92'); g.addColorStop(0.55, '#4d5056'); g.addColorStop(1, '#1d1f22');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((x - tw / 2) * k, y * k); ctx.quadraticCurveTo((x - tw / 2) * k, (y + L * 0.6) * k, (x - ew / 2) * k, (y + L) * k);
  ctx.lineTo((x + ew / 2) * k, (y + L) * k); ctx.quadraticCurveTo((x + tw / 2) * k, (y + L * 0.6) * k, (x + tw / 2) * k, y * k); ctx.closePath(); ctx.fill();
  if (detail(k) > 0.4) { ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = lw(k, 0.03); for (let i = 1; i < 4; i++) { const yy = y + L * i / 4, ww = tw + (ew - tw) * Math.pow(i / 4, 1.6); ctx.beginPath(); ctx.moveTo((x - ww / 2) * k, yy * k); ctx.lineTo((x + ww / 2) * k, yy * k); ctx.stroke(); } }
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
    ctx.strokeStyle = 'rgba(200,196,186,0.7)'; ctx.lineWidth = lw(k, 0.06); ctx.strokeRect(x0, ya, Wd, h);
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
export function badge(ctx, x, y, s, k, text = 'GRIM FRONTIER', col = [60, 62, 66]) {
  mark(ctx, x, y, s, k);
  stencil(ctx, text, x + s * 0.75, y + s * 0.02, k, s * 0.42, col, 0.85, 'left');
}
