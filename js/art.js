// Grim Frontier: detailed hardware art (station modules, satellites, the refinery, colony buildings).
// Everything here follows BRAND.md: one sun up and to the left, muted materials, real details
// (panels, seams, handrails, grapple fixtures, berthing rings), and a cool bounce of planet-light from below.
import { SYS } from './data.js';
const TAU = Math.PI * 2;
export const hash = n => { let t = (n | 0) * 0x9E3779B1; t ^= t >>> 15; t = Math.imul(t, 0x85EBCA77); t ^= t >>> 13; t = Math.imul(t, 0xC2B2AE3D); t ^= t >>> 16; return (t >>> 0) / 4294967296; };
export const mixC = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
export const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const LW = (k, v) => Math.max(0.35, v * k);
const SHINE = [120, 160, 220];          // planet-light bouncing up onto the underside

// a horizontal cylinder (axis along x) lit from above: highlight, body, core shadow, then a cool bounce at the bottom
export function hcyl(ctx, x, y, w, h, c, shine = 0.22) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, rgba(mixC(c, [0, 0, 0], 0.15)));
  g.addColorStop(0.12, rgba(mixC(c, [255, 255, 255], 0.35)));
  g.addColorStop(0.3, rgba(c));
  g.addColorStop(0.7, rgba(mixC(c, [0, 0, 0], 0.42)));
  g.addColorStop(0.9, rgba(mixC(c, [0, 0, 0], 0.62)));
  g.addColorStop(1, rgba(mixC(mixC(c, [0, 0, 0], 0.5), SHINE, shine)));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
// the same for a vertical cylinder (axis along y), sun from the left
export function vcyl(ctx, x, y, w, h, c) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, rgba(mixC(c, [0, 0, 0], 0.3))); g.addColorStop(0.18, rgba(mixC(c, [255, 255, 255], 0.3)));
  g.addColorStop(0.4, rgba(c)); g.addColorStop(0.82, rgba(mixC(c, [0, 0, 0], 0.5))); g.addColorStop(1, rgba(mixC(c, [0, 0, 0], 0.62)));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
// a sphere lit from the upper left
export function sphere(ctx, x, y, r, c) {
  const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.08, x, y, r);
  g.addColorStop(0, rgba(mixC(c, [255, 255, 255], 0.45))); g.addColorStop(0.45, rgba(c)); g.addColorStop(0.85, rgba(mixC(c, [0, 0, 0], 0.55))); g.addColorStop(1, rgba(mixC(mixC(c, [0, 0, 0], 0.4), SHINE, 0.2)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
// blanket panels over a cylinder: each panel a slightly different white, with a hairline bevel
function panels(ctx, x, y, w, h, cols, rows, seed, k) {
  const pw = w / cols, ph = h / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const v = hash(seed + i * 31 + j * 7) - 0.5;
    ctx.fillStyle = v > 0 ? `rgba(255,255,255,${v * 0.12})` : `rgba(0,0,0,${-v * 0.12})`;
    ctx.fillRect(x + i * pw, y + j * ph, pw, ph);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let i = 1; i < cols; i++) ctx.fillRect(x + i * pw - LW(k, 0.03), y, LW(k, 0.05), h);
  for (let j = 1; j < rows; j++) ctx.fillRect(x, y + j * ph - LW(k, 0.03), w, LW(k, 0.05));
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 1; i < cols; i++) ctx.fillRect(x + i * pw + LW(k, 0.03), y, LW(k, 0.03), h);
}
// EVA handrail: yellow tube on standoffs
function handrail(ctx, x0, x1, y, k) {
  ctx.strokeStyle = '#c99a3a'; ctx.lineWidth = LW(k, 0.06);
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y);
  for (let x = x0; x <= x1; x += Math.max(4, k * 1.2)) { ctx.moveTo(x, y); ctx.lineTo(x, y + LW(k, 0.15)); }
  ctx.stroke();
}
function grapple(ctx, x, y, k) {
  ctx.fillStyle = '#3a3d42'; ctx.fillRect(x - 0.35 * k, y - 0.35 * k, 0.7 * k, 0.7 * k);
  ctx.fillStyle = '#c8c6bf'; ctx.fillRect(x - 0.08 * k, y - 0.55 * k, 0.16 * k, 0.35 * k);
}
// berthing ring at a module end: dark ring with bolt heads
function berth(ctx, x, D, k, dir) {
  ctx.fillStyle = '#2a2c30'; ctx.fillRect(x - (dir > 0 ? 0 : 0.5 * k), -D * 0.3, 0.5 * k, D * 0.6);
  ctx.fillStyle = '#8f9399'; for (let j = 0; j < 5; j++) ctx.fillRect(x + (dir > 0 ? 0.15 : -0.35) * k, -D * 0.26 + j * D * 0.13, 0.2 * k, 0.12 * k);
}
// end cone: a frustum with radial stiffeners, aluminium grey
function endcone(ctx, x, D, len, k, dir) {
  const r0 = D / 2, r1 = D * 0.32, x1 = x + dir * len;
  const g = ctx.createLinearGradient(0, -r0, 0, r0);
  g.addColorStop(0, '#9aa0a6'); g.addColorStop(0.2, '#d4d6d6'); g.addColorStop(0.6, '#7d8186'); g.addColorStop(1, '#3e4248');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, -r0); ctx.lineTo(x1, -r1); ctx.lineTo(x1, r1); ctx.lineTo(x, r0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = LW(k, 0.04);
  ctx.beginPath(); for (let j = -2; j <= 2; j++) { ctx.moveTo(x, j * r0 * 0.4); ctx.lineTo(x1, j * r1 * 0.4); } ctx.stroke();
}

// ---------------------------------------------------------------- station modules (drawn centred, axis along x)
export const STATION_MOD = {
  core:  { L: 11.5, D: 5.75, c: [222, 219, 211] },
  lab:   { L: 8.5, D: 4.2, c: [216, 215, 210] },
  hab:   { L: 7, D: 6.2, c: [214, 204, 182] },
  depot: { L: 7.5, D: 4, c: [196, 190, 176] },
  bio:   { L: 8, D: 4.4, c: [214, 222, 206] },
  air:   { L: 5, D: 3.6, c: [216, 215, 210] },
  obs:   { L: 7.5, D: 4, c: [216, 215, 210] },
  silo:  { L: 14, D: 9, c: [210, 206, 196] },
  he3t:  { L: 14, D: 8.6, c: [214, 214, 208] },
  vault: { L: 12, D: 8.6, c: [150, 156, 164] },
  dock:  { L: 16, D: 9, c: [210, 206, 196] },
};
export function stationModule(ctx, m, k, t, sel, seed = 1) {
  const d = STATION_MOD[m] || STATION_MOD.lab, L = d.L * k, D = d.D * k;
  ctx.save();
  if (m === 'depot') {
    // propellant depot: two spherical tanks in a box truss, a transfer line, the fuel band
    ctx.strokeStyle = '#7d828a'; ctx.lineWidth = LW(k, 0.14);
    const hx = L / 2, hy = D * 0.46;
    ctx.beginPath(); ctx.rect(-hx, -hy, 2 * hx, 2 * hy);
    for (let x = -hx; x < hx - 1; x += hx / 2) { ctx.moveTo(x, -hy); ctx.lineTo(x + hx / 2, hy); ctx.moveTo(x, hy); ctx.lineTo(x + hx / 2, -hy); }
    ctx.stroke();
    for (const x of [-L * 0.24, L * 0.24]) sphere(ctx, x, 0, D * 0.44, [214, 208, 194]);
    ctx.strokeStyle = '#a7aaae'; ctx.lineWidth = LW(k, 0.12); ctx.beginPath(); ctx.moveTo(-L * 0.24, D * 0.44); ctx.quadraticCurveTo(0, D * 0.6, L * 0.24, D * 0.44); ctx.stroke();
    ctx.fillStyle = '#d8a44a'; ctx.fillRect(-LW(k, 0.15), -hy, LW(k, 0.3), 2 * hy);
    berth(ctx, -hx, D * 0.9, k, -1); berth(ctx, hx, D * 0.9, k, 1);
  } else if (m === 'hab') {
    // expandable habitat: soft-goods shell with a quilted outer layer, restraint straps, rigid core ends, windows
    const rr = D * 0.48, c = d.c;
    ctx.beginPath(); ctx.moveTo(-L / 2 + rr, -D / 2); ctx.lineTo(L / 2 - rr, -D / 2); ctx.quadraticCurveTo(L / 2, -D / 2, L / 2, 0); ctx.quadraticCurveTo(L / 2, D / 2, L / 2 - rr, D / 2);
    ctx.lineTo(-L / 2 + rr, D / 2); ctx.quadraticCurveTo(-L / 2, D / 2, -L / 2, 0); ctx.quadraticCurveTo(-L / 2, -D / 2, -L / 2 + rr, -D / 2); ctx.closePath();
    ctx.save(); ctx.clip();
    hcyl(ctx, -L / 2, -D / 2, L, D, c, 0.25);
    // quilting: soft diamond pattern
    ctx.strokeStyle = 'rgba(80,70,52,0.16)'; ctx.lineWidth = LW(k, 0.04);
    ctx.beginPath(); for (let x = -L / 2 - D; x < L / 2; x += 0.9 * k) { ctx.moveTo(x, -D / 2); ctx.lineTo(x + D, D / 2); ctx.moveTo(x + D, -D / 2); ctx.lineTo(x, D / 2); } ctx.stroke();
    // straps
    ctx.strokeStyle = 'rgba(70,62,46,0.45)'; ctx.lineWidth = LW(k, 0.1);
    ctx.beginPath(); for (let q = 1; q < 5; q++) { const x = -L / 2 + L * q / 5; ctx.moveTo(x, -D / 2); ctx.quadraticCurveTo(x + 0.25 * k, 0, x, D / 2); } ctx.stroke();
    ctx.restore();
    // rigid end bulkheads and berthing rings
    for (const sd of [-1, 1]) { ctx.fillStyle = '#9ea2a6'; ctx.fillRect(sd * L / 2 - (sd > 0 ? 0.6 * k : 0), -D * 0.24, 0.6 * k, D * 0.48); berth(ctx, sd * (L / 2 + (sd > 0 ? 0 : 0)), D * 0.7, k, sd); }
    // two windows with warm light behind
    for (const x of [-L * 0.12, L * 0.12]) { ctx.fillStyle = '#1b1f26'; ctx.beginPath(); ctx.arc(x, -D * 0.05, 0.45 * k, 0, TAU); ctx.fill(); ctx.fillStyle = `rgba(242,194,122,${0.55 + Math.sin(t * 0.6 + x) * 0.08})`; ctx.beginPath(); ctx.arc(x, -D * 0.05, 0.3 * k, 0, TAU); ctx.fill(); }
  } else {
    // rigid aluminium module: cylinder with blanket panels, end cones, berthing rings, rails, a grapple fixture
    const cone = 1.1 * k, x0 = -L / 2 + cone, x1 = L / 2 - cone;
    endcone(ctx, x0, D, cone, k, -1); endcone(ctx, x1, D, cone, k, 1);
    berth(ctx, -L / 2, D, k, -1); berth(ctx, L / 2, D, k, 1);
    hcyl(ctx, x0, -D / 2, x1 - x0, D, d.c);
    ctx.save(); ctx.beginPath(); ctx.rect(x0, -D / 2, x1 - x0, D); ctx.clip();
    panels(ctx, x0, -D / 2, x1 - x0, D, Math.max(3, Math.round(d.L / 1.3)), 3, seed * 97 + (m === 'core' ? 5 : 11), k);
    ctx.restore();
    handrail(ctx, x0 + 0.4 * k, x1 - 0.4 * k, -D * 0.36, k);
    handrail(ctx, x0 + 0.4 * k, x1 - 0.4 * k, D * 0.3, k);
    grapple(ctx, x0 + (x1 - x0) * 0.62, -D / 2, k);
    if (m === 'core') {
      // node: two radial berthing ports (up and down) and a cupola looking at the planet
      for (const sd of [-1, 1]) { ctx.fillStyle = '#2a2c30'; ctx.fillRect(-0.9 * k, sd > 0 ? D / 2 : -D / 2 - 0.4 * k, 1.8 * k, 0.4 * k); }
      ctx.fillStyle = '#c9c6bd'; ctx.beginPath(); ctx.moveTo(-1.3 * k + L * 0.22, D / 2); ctx.lineTo(1.3 * k + L * 0.22, D / 2); ctx.lineTo(0.8 * k + L * 0.22, D / 2 + 0.9 * k); ctx.lineTo(-0.8 * k + L * 0.22, D / 2 + 0.9 * k); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#26303e'; ctx.fillRect(-0.7 * k + L * 0.22, D / 2 + 0.9 * k, 1.4 * k, 0.28 * k);
      ctx.fillStyle = '#f06a2c'; ctx.fillRect(x0 + 0.8 * k, -D / 2 + D * 0.18, 0.18 * k, D * 0.24);       // the program mark: one small stripe
    }
    if (m === 'lab') {
      // exposed science platform with experiment boxes and its own small arm
      ctx.fillStyle = '#6e737a'; ctx.fillRect(-L * 0.3, D / 2, L * 0.6, 0.25 * k);
      for (let q = 0; q < 5; q++) { const c = hash(seed * 13 + q) > 0.5 ? [196, 190, 170] : [168, 174, 182]; ctx.fillStyle = rgba(c); ctx.fillRect(-L * 0.28 + q * L * 0.115, D / 2 + 0.25 * k, L * 0.09, (0.6 + hash(seed + q) * 0.5) * k); }
      ctx.strokeStyle = '#d8d4ca'; ctx.lineWidth = LW(k, 0.18); ctx.beginPath(); ctx.moveTo(L * 0.3, D / 2); ctx.lineTo(L * 0.42, D / 2 + 1.3 * k); ctx.lineTo(L * 0.3, D / 2 + 2 * k); ctx.stroke();
      ctx.fillStyle = '#8fa8d0'; ctx.fillRect(x0 + 0.8 * k, -D / 2 + D * 0.18, 0.18 * k, D * 0.24);
    }
  }
  if (sel) { ctx.fillStyle = '#f06a2c'; ctx.fillRect(-L / 2, D / 2 + 0.7 * k, L, Math.max(1.5, k * 0.25)); }
  ctx.restore();
}

// ---------------------------------------------------------------- solar arrays and radiators
// a roll-out array blanket: dark cells in a fine grid, a pale frame, a slightly lighter mast
export function solarBlanket(ctx, x, y, w, h, k) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#1a2338'); g.addColorStop(0.45, '#25324d'); g.addColorStop(0.55, '#2f3e5c'); g.addColorStop(1, '#141b2c');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(160,180,215,0.14)';
  const cw = Math.max(2, 0.5 * k), ch = Math.max(2, 0.5 * k);
  for (let xx = x + cw; xx < x + w; xx += cw) ctx.fillRect(xx, y, Math.max(0.3, k * 0.02), h);
  for (let yy = y + ch; yy < y + h; yy += ch) ctx.fillRect(x, yy, w, Math.max(0.3, k * 0.02));
  ctx.strokeStyle = 'rgba(200,196,186,0.7)'; ctx.lineWidth = LW(k, 0.06); ctx.strokeRect(x, y, w, h);
}
export function radiator(ctx, x, y, w, h, k) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#d9d8d2'); g.addColorStop(1, '#9c9b96');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let yy = y + 0.9 * k; yy < y + h; yy += 0.9 * k) ctx.fillRect(x, yy, w, LW(k, 0.04));
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + w - LW(k, 0.1), y, LW(k, 0.1), h);
}

// ---------------------------------------------------------------- satellites (drawn centred, +y toward the planet)
// Drawn in a three-quarter view so they have volume: every box shows a front, a top and a side face. Materials are what
// real spacecraft wear: silvered and black insulation blankets with a crinkle, white optical-mirror radiators,
// blue-black cells behind cover glass, aluminium honeycomb edges, and one small orange program mark.
const DX = 0.5, DY = -0.32;                         // depth direction for the three-quarter view (per metre of depth)
function box3(ctx, x, y, w, h, d, k, front, top, side) {
  const ox = d * DX * k, oy = d * DY * k;
  ctx.fillStyle = top; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ox, y + oy); ctx.lineTo(x + w + ox, y + oy); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = side; ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w + ox, y + oy); ctx.lineTo(x + w + ox, y + h + oy); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
  if (typeof front === 'function') front(x, y, w, h); else { ctx.fillStyle = front; ctx.fillRect(x, y, w, h); }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = Math.max(0.4, k * 0.03);
  ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w + ox, y + oy); ctx.stroke();
}
// insulation blanket: a base gradient with crinkle highlights and taped seams
function blanket(ctx, x, y, w, h, k, seed, kind) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  if (kind === 'black') { g.addColorStop(0, '#2c2e33'); g.addColorStop(0.5, '#1d1f23'); g.addColorStop(1, '#121316'); }
  else if (kind === 'gold') { g.addColorStop(0, '#c4b28c'); g.addColorStop(0.45, '#8a7a58'); g.addColorStop(0.6, '#b0a078'); g.addColorStop(1, '#564a34'); }
  else { g.addColorStop(0, '#e2e3e1'); g.addColorStop(0.4, '#a9acaf'); g.addColorStop(0.62, '#d0d2d1'); g.addColorStop(1, '#6d7175'); }
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const n = Math.min(160, Math.max(10, Math.round(w * h / (k * k) * 14)));
  for (let i = 0; i < n; i++) {
    const px = x + hash(seed + i) * w, py = y + hash(seed + i * 3 + 1) * h, L = (0.06 + hash(seed + i * 5) * 0.16) * k, a = hash(seed + i * 7) * Math.PI;
    ctx.strokeStyle = kind === 'black' ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(0.3, k * 0.025);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.moveTo(px + 0.05 * k, py + 0.05 * k); ctx.lineTo(px + Math.cos(a) * L + 0.05 * k, py + Math.sin(a) * L + 0.05 * k); ctx.stroke();
  }
  ctx.fillStyle = kind === 'black' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.14)';
  ctx.fillRect(x + w * 0.5, y, Math.max(0.4, k * 0.04), h);
  ctx.restore();
}
// optical solar reflectors: a grid of small mirror tiles that catch the sky
function osr(ctx, x, y, w, h, k) {
  ctx.fillStyle = '#c9cdd2'; ctx.fillRect(x, y, w, h);
  const s = Math.max(2, 0.35 * k);
  for (let yy = y; yy < y + h; yy += s) for (let xx = x; xx < x + w; xx += s) {
    const v = hash(Math.round(xx * 3 + yy * 7));
    ctx.fillStyle = v > 0.93 ? 'rgba(170,196,232,0.35)' : `rgba(255,255,255,${0.08 + v * 0.18})`;
    ctx.fillRect(xx + 0.4, yy + 0.4, s - 0.8, s - 0.8);
  }
}
// a solar wing: yoke, hinges, and panels drawn in slight perspective with cell strings and a sweep of reflected sun
// how far a satellite's wings are open (a freshly released one unfolds them over a couple of seconds)
let unfold = 1;
export function getUnfold() { return unfold; }
export function setUnfold(f) { unfold = Math.max(0, Math.min(1, f)); }
function wing(ctx, x0, y0, dir, panels, pw, ph, k, t, seed) {
  pw *= 0.75;                       // panels kept in proportion with the rockets that carry them
  const gap = 0.12 * k, yoke = 0.9 * k * (0.35 + 0.65 * unfold);
  // folded, the panels lie stacked against the bus; they fan out one after another as the wing opens
  const open = i => Math.max(0, Math.min(1, unfold * panels - i * 0.6));
  ctx.strokeStyle = '#8b9097'; ctx.lineWidth = Math.max(0.6, 0.09 * k);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + dir * yoke, y0 - ph * 0.32 * k); ctx.moveTo(x0, y0); ctx.lineTo(x0 + dir * yoke, y0 + ph * 0.32 * k); ctx.stroke();
  for (let i = 0; i < panels; i++) {
    const px = x0 + dir * (yoke + i * (pw * k + gap) * open(i)), x = dir > 0 ? px : px - pw * k, y = y0 - ph * k / 2, skew = 0.12 * ph * k;
    ctx.save(); ctx.beginPath(); ctx.moveTo(x, y + skew); ctx.lineTo(x + pw * k, y); ctx.lineTo(x + pw * k, y + ph * k); ctx.lineTo(x, y + ph * k + skew); ctx.closePath(); ctx.clip();
    const g = ctx.createLinearGradient(x, y, x + pw * k, y + ph * k); g.addColorStop(0, '#1c2a46'); g.addColorStop(1, '#0d1322'); ctx.fillStyle = g; ctx.fillRect(x, y, pw * k, ph * k + skew);
    // cell strings
    ctx.fillStyle = 'rgba(150,172,210,0.16)';
    const cw = pw * k / Math.max(3, Math.round(pw * 2.2)), ch = ph * k / Math.max(4, Math.round(ph * 2.6));
    for (let xx = x + cw; xx < x + pw * k; xx += cw) ctx.fillRect(xx, y, Math.max(0.3, k * 0.02), ph * k + skew);
    for (let yy = y + ch; yy < y + ph * k + skew; yy += ch) ctx.fillRect(x, yy, pw * k, Math.max(0.3, k * 0.015));
    // a soft band of reflected sun sweeping slowly across the cover glass
    const ph2 = (t * 0.05 + i * 0.13 + seed * 0.07) % 1.6 - 0.3;
    const sg = ctx.createLinearGradient(x, y, x + pw * k, y + ph * k);
    const cl = v => Math.min(1, Math.max(0, v));
    sg.addColorStop(cl(ph2 - 0.15), 'rgba(190,210,240,0)'); sg.addColorStop(cl(ph2), 'rgba(190,210,240,0.22)'); sg.addColorStop(cl(ph2 + 0.15), 'rgba(190,210,240,0)');
    ctx.fillStyle = sg; ctx.fillRect(x, y, pw * k, ph * k + skew);
    ctx.restore();
    ctx.strokeStyle = 'rgba(190,186,176,0.85)'; ctx.lineWidth = Math.max(0.4, k * 0.04);
    ctx.beginPath(); ctx.moveTo(x, y + skew); ctx.lineTo(x + pw * k, y); ctx.lineTo(x + pw * k, y + ph * k); ctx.lineTo(x, y + ph * k + skew); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#5d6168'; ctx.fillRect(dir > 0 ? x - gap : x + pw * k, y0 - 0.12 * k, gap, 0.24 * k);      // hinge
  }
}
function dish(ctx, x, y, r, k, rot, gold) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const g = ctx.createLinearGradient(-r, -r * 0.4, r, r * 0.4);
  if (gold) { g.addColorStop(0, '#62584a'); g.addColorStop(0.4, '#cbbf9f'); g.addColorStop(1, '#524a3c'); } else { g.addColorStop(0, '#8d9095'); g.addColorStop(0.4, '#f1f0ec'); g.addColorStop(1, '#73777c'); }
  ctx.fillStyle = '#2a2c30'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.36, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -r * 0.03, r * 0.94, r * 0.32, 0, 0, TAU); ctx.fill();
  if (gold) { ctx.strokeStyle = 'rgba(70,56,28,0.55)'; ctx.lineWidth = Math.max(0.3, k * 0.02); ctx.beginPath(); for (let q = 0; q < 8; q++) { const a = q * TAU / 8; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.32); } ctx.stroke(); }
  ctx.strokeStyle = '#a9adb3'; ctx.lineWidth = Math.max(0.4, k * 0.04); ctx.beginPath(); ctx.moveTo(-r * 0.6, 0); ctx.lineTo(0, -r * 0.9); ctx.lineTo(r * 0.6, 0); ctx.stroke();
  ctx.fillStyle = '#d6d6d2'; ctx.fillRect(-0.1 * k, -r * 0.95, 0.2 * k, 0.15 * k);
  ctx.restore();
}
// a vertical hexagonal prism seen from slightly above: three faces (lit, front, shaded) and the top cap
function hexPrism(ctx, cx, y, R, H, k, kinds, seed, topCol = '#c9cbcc') {
  const xs = [cx - R, cx - R * 0.5, cx + R * 0.5, cx + R], tY = R * 0.28;
  ctx.fillStyle = topCol; ctx.beginPath();
  ctx.moveTo(xs[0], y); ctx.lineTo(xs[1], y - tY); ctx.lineTo(xs[2], y - tY); ctx.lineTo(xs[3], y); ctx.lineTo(xs[2], y + tY * 0.2); ctx.lineTo(xs[1], y + tY * 0.2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = Math.max(0.4, k * 0.03); ctx.beginPath(); ctx.moveTo(xs[0], y); ctx.lineTo(xs[1], y - tY); ctx.lineTo(xs[2], y - tY); ctx.stroke();
  const faces = [[xs[0], xs[1], 0.12], [xs[1], xs[2], 0], [xs[2], xs[3], -0.4]];
  faces.forEach(([a, b, light], i) => {
    blanket(ctx, a, y + (i === 0 || i === 2 ? 0 : tY * 0.2), b - a, H - (i === 1 ? tY * 0.2 : 0), k, seed + i * 13, kinds[i]);
    ctx.fillStyle = light > 0 ? `rgba(255,255,255,${light})` : `rgba(0,0,0,${-light})`; ctx.fillRect(a, y, b - a, H);
  });
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (const x of [xs[1], xs[2]]) ctx.fillRect(x - Math.max(0.3, k * 0.02), y, Math.max(0.6, k * 0.04), H);
}
function thrusters(ctx, x, y, k) { ctx.fillStyle = '#4a4d52'; for (const dx of [-0.2, 0.2]) { ctx.beginPath(); ctx.moveTo(x + dx * k - 0.06 * k, y); ctx.lineTo(x + dx * k + 0.06 * k, y); ctx.lineTo(x + dx * k + 0.11 * k, y + 0.2 * k); ctx.lineTo(x + dx * k - 0.11 * k, y + 0.2 * k); ctx.fill(); } }
export function satellite(ctx, part, d, k, t) {
  const seed = part.length * 17;
  if (d.comm) {
    // geostationary-class comm bird: big bus with mirror radiators north and south, two long wings, two deployed reflectors
    const B = 1.6, H = 2.6, D = 1.8;
    wing(ctx, (B + D * DX) * k, -0.1 * k, 1, 4, 1.9, 2.3, k, t, 3);
    box3(ctx, -B * k, -H / 2 * k, 2 * B * k, H * k, D, k, (x, y, w, h) => { blanket(ctx, x, y, w, h * 0.35, k, seed, 'silver'); osr(ctx, x, y + h * 0.35, w, h * 0.5, k); blanket(ctx, x, y + h * 0.85, w, h * 0.15, k, seed + 9, 'black'); }, '#b9bcbf', '#6b6f74');
    wing(ctx, -B * k, -0.1 * k, -1, 4, 1.9, 2.3, k, t, 5);
    dish(ctx, -B * 0.7 * k - 1.6 * k, (H / 2 + 1.6) * k, 2.2 * k, k, 0.45, true);
    dish(ctx, B * 0.9 * k + 1.8 * k, (H / 2 + 1.3) * k, 2.0 * k, k, -0.4, true);
    ctx.strokeStyle = '#8b9097'; ctx.lineWidth = Math.max(0.5, 0.07 * k); ctx.beginPath(); ctx.moveTo(-B * k, H / 2 * k); ctx.lineTo(-B * 0.7 * k - 1.6 * k, (H / 2 + 1.6) * k); ctx.moveTo(B * k, H / 2 * k); ctx.lineTo(B * 0.9 * k + 1.8 * k, (H / 2 + 1.3) * k); ctx.stroke();
    ctx.fillStyle = '#d4d3cd'; for (let q = -1; q <= 1; q++) ctx.fillRect(q * 0.5 * k - 0.15 * k, H / 2 * k, 0.3 * k, 0.5 * k);     // feed horns
    ctx.strokeStyle = '#d9dbde'; ctx.lineWidth = Math.max(0.4, k * 0.03); ctx.beginPath(); ctx.moveTo(0.3 * k, -H / 2 * k); ctx.lineTo(0.3 * k, (-H / 2 - 1) * k); ctx.stroke();
    ctx.fillStyle = '#f06a2c'; ctx.fillRect(-B * k + 0.2 * k, -H / 2 * k + 0.25 * k, 0.12 * k, 0.55 * k);
    thrusters(ctx, -B * 0.6 * k, H / 2 * k, k); thrusters(ctx, B * 0.6 * k, H / 2 * k, k);
  } else if (d.sci > 1) {
    // science bird: a space telescope. A long tube with its aperture door open and a curved sunshade along the sunward side,
    // a hexagonal service bus at its base carrying the wings, a high-gain dish on a boom
    const R = 1.1, TL = 4.6, B = 1.55;
    wing(ctx, (B * 0.9) * k, 1.4 * k, 1, 3, 1.7, 2, k, t, 7);
    hexPrism(ctx, 0, 0.6 * k, B * k, 1.8 * k, k, ['gold', 'black', 'black'], seed + 3, '#a49674');
    wing(ctx, -B * 0.9 * k, 1.4 * k, -1, 3, 1.7, 2, k, t, 9);
    // tube
    const g = ctx.createLinearGradient(-R * k, 0, R * k, 0); g.addColorStop(0, '#6f7378'); g.addColorStop(0.28, '#e6e6e2'); g.addColorStop(0.6, '#b4b7b9'); g.addColorStop(1, '#4b4f54');
    ctx.fillStyle = g; ctx.fillRect(-R * k, (0.5 - TL) * k, 2 * R * k, TL * k);
    ctx.save(); ctx.globalAlpha = 0.6; blanket(ctx, -R * k, (0.5 - TL) * k, 2 * R * k, TL * k, k, seed + 21, 'silver'); ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let q = 1; q < 4; q++) ctx.fillRect(-R * k, (0.5 - TL + q * TL / 4) * k, 2 * R * k, Math.max(0.4, 0.05 * k));
    // the curved sunshade on the lit side
    ctx.fillStyle = '#d7d4cb'; ctx.beginPath(); ctx.moveTo(-R * k, (0.3 - TL * 0.2) * k); ctx.quadraticCurveTo(-R * 1.6 * k, (0.5 - TL * 0.6) * k, -R * 1.25 * k, (0.5 - TL - 0.5) * k); ctx.lineTo(-R * k, (0.5 - TL) * k); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = Math.max(0.4, k * 0.03); ctx.stroke();
    // aperture ring and the open door
    ctx.fillStyle = '#2b2d31'; ctx.fillRect(-R * 1.05 * k, (0.5 - TL - 0.18) * k, 2.1 * R * k, 0.28 * k);
    ctx.fillStyle = '#0c0d0f'; ctx.beginPath(); ctx.ellipse(0, (0.5 - TL - 0.18) * k, R * k, 0.3 * k, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(R * k, (0.5 - TL - 0.18) * k); ctx.rotate(-1.0); ctx.fillStyle = '#cfd0cd'; ctx.beginPath(); ctx.ellipse(R * k, 0, R * k, 0.25 * k, 0, 0, TAU); ctx.fill(); ctx.restore();
    // dish on a boom, star trackers, the mark
    ctx.strokeStyle = '#8b9097'; ctx.lineWidth = Math.max(0.5, 0.06 * k); ctx.beginPath(); ctx.moveTo(-B * 0.6 * k, 2.3 * k); ctx.lineTo(-B * k - 1.1 * k, 3.4 * k); ctx.stroke();
    dish(ctx, -B * k - 1.2 * k, 3.6 * k, 0.9 * k, k, 2.6, false);
    ctx.fillStyle = '#16181b'; ctx.fillRect(B * 0.3 * k, 2.4 * k, 0.32 * k, 0.4 * k); ctx.fillRect(B * 0.6 * k, 2.4 * k, 0.32 * k, 0.4 * k);
    ctx.fillStyle = '#f06a2c'; ctx.fillRect(-R * k + 0.2 * k, (0.5 - TL * 0.35) * k, 0.12 * k, 0.6 * k);
  } else {
    // survey bird: a hexagonal bus in silver and black blankets, a three-panel wing on a boom, a camera turret looking down
    const R = 1.1, H = 1.7;
    wing(ctx, R * k, -0.1 * k, 1, 3, 1.5, 1.8, k, t, 1);
    hexPrism(ctx, 0, -H / 2 * k, R * k, H * k, k, ['silver', 'silver', 'black'], seed, '#e6e5e0');
    // launch adapter ring at the base, the camera with its baffle, a sun sensor
    ctx.fillStyle = '#3a3d42'; ctx.beginPath(); ctx.ellipse(0, H / 2 * k + 0.1 * k, R * 0.7 * k, 0.18 * k, 0, 0, TAU); ctx.fill();
    const cg = ctx.createLinearGradient(-0.45 * k, 0, 0.45 * k, 0); cg.addColorStop(0, '#2f3236'); cg.addColorStop(0.35, '#a5a9ae'); cg.addColorStop(1, '#232528');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(0, (H / 2 + 0.25) * k, 0.45 * k, 0.13 * k, 0, 0, TAU); ctx.fill(); ctx.fillRect(-0.45 * k, (H / 2 + 0.25) * k, 0.9 * k, 0.9 * k);
    ctx.fillStyle = '#111215'; ctx.beginPath(); ctx.moveTo(-0.45 * k, (H / 2 + 1.15) * k); ctx.lineTo(-0.7 * k, (H / 2 + 1.5) * k); ctx.lineTo(0.7 * k, (H / 2 + 1.5) * k); ctx.lineTo(0.45 * k, (H / 2 + 1.15) * k); ctx.fill();
    ctx.fillStyle = 'rgba(90,120,180,0.55)'; ctx.beginPath(); ctx.ellipse(0, (H / 2 + 1.48) * k, 0.5 * k, 0.08 * k, 0, 0, TAU); ctx.fill();
    // whip antenna, star trackers with sunshades on the shaded face
    ctx.strokeStyle = '#d9dbde'; ctx.lineWidth = Math.max(0.35, k * 0.025); ctx.beginPath(); ctx.moveTo(-0.4 * k, (-H / 2 - 0.25) * k); ctx.lineTo(-0.7 * k, (-H / 2 - 1.3) * k); ctx.stroke();
    for (const dy of [-0.4, 0.1]) { ctx.fillStyle = '#16181b'; ctx.fillRect(R * 0.62 * k, dy * k, 0.28 * k, 0.3 * k); ctx.fillStyle = '#2d3035'; ctx.beginPath(); ctx.moveTo(R * 0.62 * k + 0.28 * k, dy * k); ctx.lineTo(R * 0.62 * k + 0.55 * k, (dy - 0.1) * k); ctx.lineTo(R * 0.62 * k + 0.55 * k, (dy + 0.4) * k); ctx.lineTo(R * 0.62 * k + 0.28 * k, (dy + 0.3) * k); ctx.fill(); }
    ctx.fillStyle = '#f06a2c'; ctx.fillRect(-R * 0.85 * k, -H / 2 * k + 0.25 * k, 0.1 * k, 0.45 * k);
    thrusters(ctx, -R * 0.5 * k, H / 2 * k, k);
  }
  // nav strobe
  if (Math.sin(t * 2.3 + seed) > 0.9) { ctx.fillStyle = '#ff5a3c'; ctx.fillRect(-0.1 * k - 1, -0.1 * k - 1, 2, 2); }
}

// ---------------------------------------------------------------- colonies (side view, ground at y = 0, metres * k)
// Each world has its own ground and building material. Pressurised buildings are shielded under regolith berms;
// what shows is aluminium, glass, lit windows and working machinery.
export const WORLD_ART = {
  selene: { soil: [112, 112, 114], soilD: [58, 58, 62], metal: [214, 212, 206], accent: '#f06a2c', sky: null },
  rubra:  { soil: [134, 76, 54], soilD: [70, 38, 28], metal: [206, 198, 184], accent: '#f06a2c', sky: [150, 96, 72] },
  ignis:  { soil: [74, 66, 60], soilD: [36, 32, 30], metal: [196, 196, 192], accent: '#f06a2c', sky: null },
};
// Vesper's worlds in the same roles: Lantern's dark frosted ground, Umbra's snow and blue ice, Fornax's black crust
if (SYS === 'vesper') Object.assign(WORLD_ART, {
  selene: { soil: [84, 92, 100], soilD: [40, 44, 52], metal: [214, 212, 206], accent: '#f06a2c', sky: null },
  rubra:  { soil: [206, 218, 226], soilD: [120, 146, 170], metal: [206, 198, 184], accent: '#f06a2c', sky: [168, 192, 212] },
  ignis:  { soil: [50, 40, 36], soilD: [24, 20, 18], metal: [196, 196, 192], accent: '#f06a2c', sky: null } });
const W_ = w => WORLD_ART[w] || WORLD_ART.selene;
// a regolith berm heaped over a building: a soft mound in the world's soil colour, lit from the left
function berm(ctx, x0, x1, h, k, w) {
  const A = W_(w), g = ctx.createLinearGradient(x0 * k, -h * k, x1 * k, 0);
  g.addColorStop(0, rgba(mixC(A.soil, [255, 255, 255], 0.12))); g.addColorStop(0.6, rgba(A.soil)); g.addColorStop(1, rgba(A.soilD));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 * k, 0);
  ctx.bezierCurveTo((x0 + (x1 - x0) * 0.15) * k, -h * k, (x0 + (x1 - x0) * 0.85) * k, -h * k, x1 * k, 0); ctx.closePath(); ctx.fill();
  // a few stones on the slope
  ctx.fillStyle = rgba(A.soilD, 0.6);
  for (let i = 0; i < 4; i++) { const u = hash(Math.round(x0 * 13) + i), x = x0 + (x1 - x0) * (0.2 + u * 0.6); ctx.fillRect(x * k, -h * (0.3 + hash(i + Math.round(x1)) * 0.4) * k, 0.4 * k, 0.25 * k); }
}
function windowsRow(ctx, x0, x1, y, k, t, seed, on = 0.7) {
  for (let x = x0; x < x1; x += 1.1) {
    const lit = hash(seed + Math.round(x * 7)) < on;
    ctx.fillStyle = lit ? `rgba(242,194,122,${0.75 + Math.sin(t * 0.4 + x) * 0.06})` : '#1b1f26';
    ctx.fillRect(x * k, y * k, 0.55 * k, 0.4 * k);
  }
}
function mast(ctx, x, h, k, t, ph = 0) {
  ctx.strokeStyle = '#6b7078'; ctx.lineWidth = LW(k, 0.12);
  ctx.beginPath(); ctx.moveTo((x - 0.3) * k, 0); ctx.lineTo(x * k, -h * k); ctx.lineTo((x + 0.3) * k, 0); ctx.stroke();
  ctx.fillStyle = Math.sin(t * 2.2 + ph) > 0.6 ? '#ff5a3c' : '#40160e'; ctx.fillRect((x - 0.25) * k, (-h - 0.5) * k, 0.5 * k, 0.5 * k);
}
export const COLONY_W = { hub: 18, mine: 15, hab: 15, habx: 17, ice: 12, lab: 13, he3: 15, farm: 20, solar: 17 };
export function colonyModule(ctx, m, k, t, i, w) {
  const A = W_(w), metal = A.metal;
  switch (m) {
    case 'hub': {
      // command dome on a ring wall, a comms mast and dish, a lit band of windows, the program stripe
      berm(ctx, -9, 9, 2.2, k, w);
      vcyl(ctx, -7 * k, -2.6 * k, 14 * k, 2.6 * k, mixC(metal, [0, 0, 0], 0.15));
      windowsRow(ctx, -6.2, 6.2, -1.9, k, t, 11, 0.85);
      const r = 6.6;
      const g = ctx.createRadialGradient(-r * 0.4 * k, (-2.6 - r * 0.6) * k, r * 0.1 * k, 0, -2.6 * k, r * k);
      g.addColorStop(0, rgba(mixC(metal, [255, 255, 255], 0.5))); g.addColorStop(0.5, rgba(metal)); g.addColorStop(1, rgba(mixC(metal, [0, 0, 0], 0.55)));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -2.6 * k, r * k, Math.PI, 0); ctx.fill();
      // geodesic facets
      ctx.strokeStyle = 'rgba(0,0,0,0.14)'; ctx.lineWidth = LW(k, 0.05); ctx.beginPath();
      for (let q = 1; q < 7; q++) { const a = Math.PI + q * Math.PI / 7; ctx.moveTo(0, -2.6 * k); ctx.lineTo(Math.cos(a) * r * k, (-2.6 + Math.sin(a) * r) * k); }
      for (const rr of [0.45, 0.75]) { ctx.moveTo(-r * rr * k, -2.6 * k); ctx.arc(0, -2.6 * k, r * rr * k, Math.PI, 0); }
      ctx.stroke();
      ctx.fillStyle = A.accent; ctx.fillRect(-7 * k, -2.75 * k, 14 * k, LW(k, 0.18));
      mast(ctx, 3.2, 12, k, t);
      ctx.save(); ctx.translate(-3.5 * k, -8.6 * k); ctx.rotate(-0.5 + Math.sin(t * 0.1) * 0.15);
      ctx.fillStyle = '#d9dbdc'; ctx.beginPath(); ctx.ellipse(0, 0, 1.8 * k, 0.6 * k, 0, Math.PI, 0); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#5d636b'; ctx.fillRect(-3.6 * k, -8.6 * k, 0.2 * k, 2 * k);
      break;
    }
    case 'hab': {
      // a habitat capsule half buried under regolith, its window strip and airlock left open to view
      hcyl(ctx, -7 * k, -4.2 * k, 14 * k, 4.2 * k, metal, 0.05);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let q = 1; q < 6; q++) ctx.fillRect((-7 + q * 14 / 6) * k, -4.2 * k, LW(k, 0.05), 4.2 * k);
      windowsRow(ctx, -5.5, 5.5, -3.3, k, t, 21 + i, 0.8);
      berm(ctx, -8.5, 8.5, 2.6, k, w);
      ctx.fillStyle = '#4a4f57'; ctx.fillRect(6.6 * k, -3 * k, 1.6 * k, 3 * k); ctx.fillStyle = '#ffd9a0'; ctx.fillRect(7 * k, -2.6 * k, 0.4 * k, 0.3 * k);
      break;
    }
    case 'farm': {
      // hydroponics: two vaulted glass halls, racks of plants under magenta grow lights
      for (const [x0, len] of [[-10, 9.5], [0.5, 9.5]]) {
        const hh = 4.6;
        ctx.save(); ctx.beginPath(); ctx.moveTo(x0 * k, 0); ctx.lineTo(x0 * k, -1.2 * k); ctx.quadraticCurveTo((x0 + len / 2) * k, (-hh * 1.6) * k, (x0 + len) * k, -1.2 * k); ctx.lineTo((x0 + len) * k, 0); ctx.closePath(); ctx.clip();
        const gg = ctx.createLinearGradient(0, -hh * k, 0, 0); gg.addColorStop(0, 'rgba(150,170,190,0.35)'); gg.addColorStop(1, 'rgba(40,46,56,0.6)');
        ctx.fillStyle = gg; ctx.fillRect(x0 * k, -hh * 1.6 * k, len * k, hh * 1.6 * k);
        ctx.fillStyle = `rgba(214,96,190,${0.22 + 0.04 * Math.sin(t * 0.5 + i)})`; ctx.fillRect(x0 * k, -hh * 1.6 * k, len * k, hh * 1.6 * k);        // grow light
        for (let r = 0; r < 3; r++) for (let x = x0 + 0.4; x < x0 + len - 0.6; x += 0.7) {
          const hgt = 0.35 + hash(Math.round(x * 13) + r * 5 + i) * 0.4;
          ctx.fillStyle = r === 1 ? '#4f8a45' : '#5f9a4e'; ctx.beginPath(); ctx.ellipse(x * k, (-0.6 - r * 1.25) * k, 0.32 * k, hgt * k, 0, Math.PI, 0); ctx.fill();
        }
        ctx.fillStyle = '#6e737a'; for (let r = 0; r < 3; r++) ctx.fillRect(x0 * k, (-0.55 - r * 1.25) * k, len * k, LW(k, 0.1));
        ctx.restore();
        // glazing bars and a highlight on the glass
        ctx.strokeStyle = 'rgba(220,226,232,0.55)'; ctx.lineWidth = LW(k, 0.07); ctx.beginPath();
        ctx.moveTo(x0 * k, 0); ctx.lineTo(x0 * k, -1.2 * k); ctx.quadraticCurveTo((x0 + len / 2) * k, (-hh * 1.6) * k, (x0 + len) * k, -1.2 * k); ctx.lineTo((x0 + len) * k, 0);
        for (let q = 1; q < 6; q++) { const x = x0 + len * q / 6, yy = -1.2 - (1 - Math.pow((q / 6 - 0.5) * 2, 2)) * (hh * 0.8 - 1.2 + 1.2); ctx.moveTo(x * k, 0); ctx.lineTo(x * k, yy * k); }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = LW(k, 0.2); ctx.beginPath(); ctx.moveTo((x0 + 1) * k, -2 * k); ctx.quadraticCurveTo((x0 + 2.2) * k, -3.6 * k, (x0 + 3.8) * k, -4.1 * k); ctx.stroke();
      }
      ctx.fillStyle = rgba(mixC(A.soil, [0, 0, 0], 0.2)); ctx.fillRect(-10.4 * k, -0.4 * k, 21.2 * k, 0.4 * k);
      break;
    }
    case 'mine': {
      if (w === 'ignis') { foundry(ctx, k, t, i, A); break; }
      // open pit with an excavator, a conveyor up to the processing shed, an ore heap
      ctx.fillStyle = rgba(A.soilD); ctx.beginPath(); ctx.moveTo(-7.5 * k, 0); ctx.lineTo(-5.5 * k, 1.6 * k); ctx.lineTo(-1.5 * k, 1.6 * k); ctx.lineTo(0.5 * k, 0); ctx.fill();
      ctx.save(); ctx.translate(-3.5 * k, -0.2 * k);
      ctx.fillStyle = '#c99a3a'; ctx.fillRect(-1.4 * k, -1.4 * k, 2.6 * k, 1.2 * k); ctx.fillStyle = '#2a2d32'; ctx.fillRect(-1.6 * k, -0.25 * k, 3 * k, 0.5 * k);
      const a = -0.9 + Math.sin(t * 0.7 + i) * 0.35;
      ctx.strokeStyle = '#b48a34'; ctx.lineWidth = LW(k, 0.3); ctx.beginPath(); ctx.moveTo(0.6 * k, -1.2 * k); ctx.lineTo((0.6 + Math.cos(a) * 3) * k, (-1.2 + Math.sin(a) * 3) * k); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#6b7078'; ctx.lineWidth = LW(k, 0.18); ctx.beginPath(); ctx.moveTo(0, -0.3 * k); ctx.lineTo(4 * k, -4 * k); ctx.stroke();
      for (let q = 0; q < 4; q++) { const u = (t * 0.2 + q / 4 + i * 0.3) % 1; ctx.fillStyle = rgba(A.soilD); ctx.fillRect((u * 4) * k, (-0.3 - u * 3.7 - 0.35) * k, 0.45 * k, 0.3 * k); }
      vcyl(ctx, 3.5 * k, -5.5 * k, 4 * k, 5.5 * k, mixC(metal, [0, 0, 0], 0.25));
      ctx.fillStyle = '#1b1f26'; ctx.fillRect(4.2 * k, -2.4 * k, 1.4 * k, 2.4 * k);
      ctx.fillStyle = A.accent; ctx.fillRect(3.5 * k, -5.5 * k, 4 * k, LW(k, 0.15));
      ctx.fillStyle = rgba(A.soil); ctx.beginPath(); ctx.moveTo(-7.5 * k, 0); ctx.quadraticCurveTo(-9 * k, -2.6 * k, -10.5 * k, 0); ctx.fill();
      break;
    }
    case 'ice': {
      // drill derrick over the ice, insulated spheres, a vent breathing a little vapour
      ctx.strokeStyle = '#7d828a'; ctx.lineWidth = LW(k, 0.12); ctx.beginPath();
      ctx.moveTo(-4.5 * k, 0); ctx.lineTo(-3 * k, -9 * k); ctx.lineTo(-1.5 * k, 0);
      for (let y = 1.5; y < 9; y += 1.5) { const f = y / 9, xa = -4.5 + 1.5 * f, xb = -1.5 - 1.5 * f; ctx.moveTo(xa * k, -y * k); ctx.lineTo(xb * k, -y * k); }
      ctx.stroke();
      ctx.fillStyle = '#c99a3a'; ctx.fillRect(-3.4 * k, (-6 + Math.sin(t * 0.8 + i) * 1.5) * k, 0.8 * k, 0.6 * k);
      sphere(ctx, 1.6 * k, -2.1 * k, 2.1 * k, mixC(metal, [190, 205, 220], 0.3)); sphere(ctx, 5 * k, -1.6 * k, 1.6 * k, mixC(metal, [190, 205, 220], 0.3));
      ctx.fillStyle = '#5d636b'; ctx.fillRect(0.6 * k, -0.4 * k, 5 * k, 0.4 * k);
      const ph = (t * 0.35 + i) % 1; ctx.fillStyle = `rgba(225,235,245,${0.28 * (1 - ph)})`; ctx.beginPath(); ctx.arc(5.8 * k, (-4 - ph * 5) * k, (0.6 + ph * 2) * k, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6b7078'; ctx.fillRect(5.6 * k, -4 * k, 0.4 * k, 4 * k);
      break;
    }
    case 'lab': {
      // research dome and an instrument mast with a small telescope
      berm(ctx, -6.5, 6.5, 1.4, k, w);
      const r = 4.4, g = ctx.createRadialGradient(-r * 0.4 * k, (-r * 0.6) * k, r * 0.1 * k, 0, 0, r * k);
      g.addColorStop(0, '#f2f1ec'); g.addColorStop(0.55, '#b9bcbf'); g.addColorStop(1, '#4a4f56');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * k, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#1b1f26'; ctx.fillRect(-0.4 * k, -r * k, 0.8 * k, r * 0.55 * k);
      windowsRow(ctx, -3, 2.6, -1.4, k, t, 41 + i, 0.8);
      ctx.fillStyle = '#8fa8d0'; ctx.fillRect(-r * k, -0.5 * k, 2 * r * k, LW(k, 0.15));
      ctx.fillStyle = '#5d636b'; ctx.fillRect(4.8 * k, -6 * k, 0.25 * k, 6 * k);
      ctx.save(); ctx.translate(4.9 * k, -6.2 * k); ctx.rotate(-0.8 + Math.sin(t * 0.12 + i) * 0.3); vcyl(ctx, -0.4 * k, -2.2 * k, 0.8 * k, 2.2 * k, [210, 210, 206]); ctx.restore();
      break;
    }
    case 'he3': {
      // regolith kiln: a long rotating drum on rollers, hopper, conveyor, gas tanks with the He-3 band
      ctx.fillStyle = '#4a4f57'; ctx.fillRect(-6 * k, -1.6 * k, 0.5 * k, 1.6 * k); ctx.fillRect(2 * k, -2.4 * k, 0.5 * k, 2.4 * k);
      ctx.save(); ctx.translate(-2 * k, -2.6 * k); ctx.rotate(-0.08);
      hcyl(ctx, -5 * k, -1.2 * k, 10 * k, 2.4 * k, [150, 146, 138], 0.1);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; const sp = (t * 1.2 + i) % 1.4; for (let x = -5 + sp; x < 5; x += 1.4) ctx.fillRect(x * k, -1.2 * k, LW(k, 0.12), 2.4 * k);
      ctx.restore();
      ctx.fillStyle = '#5d636b'; ctx.beginPath(); ctx.moveTo(-8.2 * k, -6 * k); ctx.lineTo(-5.6 * k, -6 * k); ctx.lineTo(-6.4 * k, -3.6 * k); ctx.lineTo(-7.4 * k, -3.6 * k); ctx.fill();
      for (const x of [4.4, 6.4]) { vcyl(ctx, (x - 0.8) * k, -4 * k, 1.6 * k, 4 * k, metal); ctx.fillStyle = '#9fc7b5'; ctx.fillRect((x - 0.8) * k, -3 * k, 1.6 * k, LW(k, 0.25)); }
      break;
    }
    case 'solar': {
      // tracking arrays (and on Ignis, a reflective sunshade canopy over the walkway)
      for (let q = 0; q < 4; q++) {
        const x = -6.5 + q * 4.3; ctx.fillStyle = '#5d636b'; ctx.fillRect((x - 0.15) * k, -3 * k, 0.3 * k, 3 * k);
        ctx.save(); ctx.translate(x * k, -3.2 * k); ctx.rotate(-0.45 + Math.sin(t * 0.02) * 0.05);
        solarBlanket(ctx, -2 * k, -0.35 * k, 4 * k, 0.7 * k, k); ctx.restore();
      }
      if (w === 'ignis') { ctx.fillStyle = 'rgba(230,226,214,0.9)'; ctx.fillRect(-8.5 * k, -6.4 * k, 17 * k, 0.3 * k); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-8.5 * k, -6.1 * k, 17 * k, 0.2 * k); for (const x of [-8, 8]) { ctx.fillStyle = '#5d636b'; ctx.fillRect(x * k, -6.1 * k, 0.25 * k, 6.1 * k); } }
      break;
    }
  }
}
// Ignis: a foundry. Sunshade roof, a furnace hall with a glowing mouth, a casting line pouring slabs, heat radiators.
function foundry(ctx, k, t, i, A) {
  vcyl(ctx, -7 * k, -6 * k, 9 * k, 6 * k, [120, 118, 114]);
  ctx.fillStyle = '#2a2c30'; ctx.fillRect(-7.4 * k, -6.4 * k, 9.8 * k, 0.5 * k);
  const fl = 0.75 + Math.sin(t * 9 + i) * 0.08 + Math.sin(t * 5.3) * 0.06;
  ctx.fillStyle = `rgba(255,${Math.round(130 * fl)},40,${fl})`; ctx.fillRect(-4.8 * k, -2.8 * k, 2.4 * k, 2.8 * k);
  ctx.fillStyle = 'rgba(255,214,150,0.9)'; ctx.fillRect(-4.3 * k, -0.7 * k, 1.4 * k, 0.7 * k);
  // the pour: a glowing channel to slab moulds cooling from orange to dark
  ctx.fillStyle = `rgba(255,140,40,${0.85 * fl})`; ctx.fillRect(-2.4 * k, -0.35 * k, 5 * k, 0.3 * k);
  for (let q = 0; q < 4; q++) { const c = mixC([255, 150, 60], [70, 66, 62], q / 3); ctx.fillStyle = rgba(c); ctx.fillRect((2.8 + q * 1.4) * k, -0.6 * k, 1.1 * k, 0.6 * k); }
  // stacked heat radiators and the tall exhaust tower
  for (let q = 0; q < 3; q++) { ctx.fillStyle = '#d6d4cc'; ctx.fillRect((-6 + q * 2.6) * k, -11 * k, 1.8 * k, 5 * k); ctx.fillStyle = 'rgba(255,120,50,0.25)'; ctx.fillRect((-6 + q * 2.6) * k, -7 * k, 1.8 * k, 1 * k); }
  vcyl(ctx, 3 * k, -13 * k, 1.4 * k, 13 * k, [110, 108, 104]);
  ctx.fillStyle = A.accent; ctx.fillRect(3 * k, -12 * k, 1.4 * k, LW(k, 0.2));
}
// distant horizon behind a colony: crater rims or mesas, low contrast, then the town grows in front of it
export function colonyHorizon(ctx, L, k, w, night = 0) {
  // (it goes to the night with the colony: Umbra's pale ice cliffs stood bright white in the dark)
  const A = W_(w), c = mixC(A.sky ? mixC(A.soilD, A.sky, 0.45) : mixC(A.soilD, [10, 10, 12], 0.2), NIGHT_HULL, 0.7 * night);
  const x0 = (L.left - 260), x1 = (L.right + 260);
  ctx.fillStyle = rgba(c, 0.85); ctx.beginPath(); ctx.moveTo(x0 * k, 0);
  for (let x = x0; x <= x1; x += 6) {
    const n = Math.sin(x * 0.021 + w.length) * 0.5 + Math.sin(x * 0.053 + 1) * 0.3 + Math.sin(x * 0.11) * 0.12;
    const h = w === 'rubra' ? (n > 0.2 ? 22 : 10 + n * 8) : 9 + n * 7;      // mesas on Rubra, rolling crater rims elsewhere
    ctx.lineTo(x * k, -h * k);
  }
  ctx.lineTo(x1 * k, 0); ctx.closePath(); ctx.fill();
}
// the town that grows around a colony: one building at a time as colonists arrive, each first a frame under construction
const NIGHT_HULL = [20, 24, 34];      // (what a plain hull goes to in the dark)
export function colonyTown(ctx, L, k, t, pop, w, night) {
  if (pop < 0.5) return;
  const A = W_(w), span = L.right - L.left;
  const n = Math.min(60, Math.floor(pop / 2.2) + 1);
  const lit = 0.3 + 0.7 * night;
  for (let i = n - 1; i >= 0; i--) {
    const thr = i * 2.2, grow = Math.min(1, Math.max(0, (pop - thr) / 2.2));       // the newest building is still going up
    const side = i % 2 ? 1 : -1, slot = Math.floor(i / 2);
    // the town fills in behind the base first, then spreads out past its ends
    const x = side * (2 + slot * 4.6 + hash(i * 31) * 2.5);
    const kind = pop >= 120 && hash(i * 17) > 0.7 ? 'tower' : pop >= 40 && hash(i * 5) > 0.45 ? 'block' : pop >= 10 && hash(i * 9) > 0.4 ? 'hall' : 'dome';
    const sz0 = kind === 'dome' || kind === 'hall' ? 1.6 : 1;
    const sz = (0.8 + hash(i * 43) * 0.5) * sz0;
    const base = mixC(mixC(mixC(A.metal, A.soilD, 0.35 + hash(i * 59) * 0.25), A.sky || [20, 22, 26], 0.25), NIGHT_HULL, 0.72 * night);      // a little haze: it sits behind the base (and goes dark at night, as the base does; only its windows stay lit)
    ctx.save(); ctx.translate(x * k, 0);
    if (grow < 1) {
      // scaffold: a frame the height of what it will be, filling in
      const H = kind === 'tower' ? 18 * sz : kind === 'block' ? 9 * sz : 4 * sz;
      ctx.strokeStyle = 'rgba(160,166,174,0.6)'; ctx.lineWidth = LW(k, 0.06); ctx.strokeRect(-1.8 * k, -H * k, 3.6 * k, H * k);
      ctx.beginPath(); ctx.moveTo(-1.8 * k, 0); ctx.lineTo(1.8 * k, -H * grow * k); ctx.stroke();
      ctx.fillStyle = rgba(base); ctx.fillRect(-1.8 * k, -H * grow * k, 3.6 * k, H * grow * k);
      ctx.fillStyle = '#6b7078'; ctx.fillRect(2.4 * k, -(H + 3) * k, 0.2 * k, (H + 3) * k); ctx.fillRect(-1 * k, -(H + 3) * k, 3.6 * k, 0.2 * k);   // crane
      ctx.restore(); continue;
    }
    if (kind === 'dome') {
      const r = 2.2 * sz; const g = ctx.createRadialGradient(-r * 0.4 * k, -r * 0.6 * k, 0.1 * k, 0, 0, r * k);
      g.addColorStop(0, rgba(mixC(base, [255, 255, 255], 0.35 * (1 - night)))); g.addColorStop(1, rgba(mixC(base, [0, 0, 0], 0.5)));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * k, Math.PI, 0); ctx.fill();
      berm(ctx, -r - 0.6, r + 0.6, r * 0.45, k, w);
      if (k > 2.5) { ctx.fillStyle = `rgba(242,194,122,${0.7 * lit})`; ctx.fillRect(-0.3 * k, -r * 0.55 * k, 0.6 * k, 0.4 * k); }
    } else if (kind === 'hall') {
      const L2 = 5 * sz, H = 3 * sz;
      hcyl(ctx, -L2 / 2 * k, -H * k, L2 * k, H * k, base, 0.05);
      if (k > 2.5) windowsRow(ctx, -L2 / 2 + 0.5, L2 / 2 - 0.5, -H * 0.7, k, t, i * 7, 0.4 + 0.5 * night);
      berm(ctx, -L2 / 2 - 0.8, L2 / 2 + 0.8, H * 0.45, k, w);
    } else {
      // stacked pressure modules: a block or, in a city, a tall spine with a beacon
      const H = (kind === 'tower' ? 20 + hash(i * 3) * 16 : 8 + hash(i * 3) * 6) * sz, Wd = kind === 'tower' ? 3.4 : 4.8;
      vcyl(ctx, -Wd / 2 * k, -H * k, Wd * k, H * k, base);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 3; y < H; y += 3) ctx.fillRect(-Wd / 2 * k, -y * k, Wd * k, LW(k, 0.08));
      if (k > 2) for (let y = 1.4; y < H - 0.6; y += 1.5) for (let c = 0; c < 2; c++) if (hash(i * 97 + Math.round(y * 3) + c) < 0.3 + 0.5 * night) { ctx.fillStyle = `rgba(242,194,122,${0.8 * lit})`; ctx.fillRect((-Wd / 2 + 0.6 + c * (Wd - 1.8)) * k, -y * k, 0.6 * k, 0.45 * k); }
      if (kind === 'tower') { ctx.fillStyle = Math.sin(t * 2 + i) > 0.5 ? '#ff5a3c' : '#3a1410'; ctx.fillRect(-0.3 * k, (-H - 0.8) * k, 0.6 * k, 0.6 * k); ctx.fillStyle = A.accent; ctx.fillRect(-Wd / 2 * k, (-H + 1) * k, Wd * k, LW(k, 0.15)); }
      berm(ctx, -Wd / 2 - 1, Wd / 2 + 1, 1.2, k, w);
    }
    ctx.restore();
  }
  // tube walkways tie the town to the base, rovers on the road
  ctx.fillStyle = rgba(mixC(mixC(A.metal, [0, 0, 0], 0.35), NIGHT_HULL, 0.72 * night)); ctx.fillRect((L.left - Math.min(150, n * 1.4)) * k, -1 * k, (span + Math.min(300, n * 2.8)) * k, 0.7 * k);
  const cars = Math.min(6, Math.floor(pop / 18));
  for (let j = 0; j < cars; j++) {
    const u = (t * (0.008 + hash(j) * 0.01) + hash(j * 3)) % 1, x = (L.left - 60 + u * (span + 120)) * (j % 2 ? 1 : -1);
    ctx.fillStyle = rgba(mixC([201, 199, 192], NIGHT_HULL, 0.72 * night)); ctx.fillRect((x - 1) * k, -1.2 * k, 2 * k, 0.8 * k); ctx.fillStyle = '#ffd9a0'; ctx.fillRect((x + 0.9) * k, -1 * k, 0.25 * k, 0.25 * k);
  }
}

// ---------------------------------------------------------------- the Jovus refinery (orbital, +y toward the planet)
// An industrial platform: a long truss spine; fractionating columns and cryo spheres for processing; skimmer booms trailing
// scoops into the cloud tops; a reactor on a boom behind its shadow shield with wide radiators (sunlight is weak out here);
// a spinning habitat ring that fills with lights as the crew grows; a tanker docked to take on helium-3.
export function refinery(ctx, mods, k, t, selIdx, hits, sx, sy, ang, pop) {
  const n = mods.length, pitch = 8, len = 14 + n * pitch, L0 = -len / 2;
  const P = x => x * k;
  // reactor boom, shadow shield and reactor
  ctx.strokeStyle = '#7d828a'; ctx.lineWidth = LW(k, 0.14); ctx.beginPath();
  ctx.moveTo(P(L0), P(-0.7)); ctx.lineTo(P(L0 - 22), P(-0.7)); ctx.moveTo(P(L0), P(0.7)); ctx.lineTo(P(L0 - 22), P(0.7));
  for (let x = 0; x < 22; x += 1.4) { ctx.moveTo(P(L0 - x), P(-0.7)); ctx.lineTo(P(L0 - x - 1.4), P(0.7)); }
  ctx.stroke();
  for (const sd of [-1, 1]) for (let q = 0; q < 3; q++) radiator(ctx, P(L0 - 19 + q * 4.4), sd < 0 ? P(-8.5) : P(1.3), P(3.8), P(7.2), k);
  ctx.fillStyle = '#34373c'; ctx.beginPath(); ctx.moveTo(P(L0 - 22), P(-3)); ctx.lineTo(P(L0 - 23), P(-3)); ctx.lineTo(P(L0 - 24.5), 0); ctx.lineTo(P(L0 - 23), P(3)); ctx.lineTo(P(L0 - 22), P(3)); ctx.closePath(); ctx.fill();
  vcyl(ctx, P(L0 - 28), P(-1.6), P(3.4), P(3.2), [128, 124, 116]);
  ctx.fillStyle = '#9fc7b5'; ctx.fillRect(P(L0 - 28), P(-0.1), P(3.4), LW(k, 0.25));
  // spine: a deep box truss with cable trays
  ctx.strokeStyle = '#8b919a'; ctx.lineWidth = LW(k, 0.16); ctx.beginPath();
  ctx.moveTo(P(L0), P(-1.2)); ctx.lineTo(P(-L0), P(-1.2)); ctx.moveTo(P(L0), P(1.2)); ctx.lineTo(P(-L0), P(1.2));
  for (let x = L0; x < -L0 - 0.1; x += 2.4) { ctx.moveTo(P(x), P(-1.2)); ctx.lineTo(P(x + 2.4), P(1.2)); ctx.moveTo(P(x + 2.4), P(-1.2)); ctx.lineTo(P(x + 2.4), P(1.2)); }
  ctx.stroke();
  ctx.fillStyle = '#4a4e55'; ctx.fillRect(P(L0), P(-0.25), P(len), P(0.5));
  // habitat ring around the hub (back half first)
  const hubX = L0 + 6, ry = 11 + Math.min(10, pop / 10), rx = 2.8;
  const ringHalf = front => {
    ctx.save(); ctx.translate(P(hubX), 0);
    ctx.strokeStyle = front ? '#cfc9bb' : '#5d5a52'; ctx.lineWidth = LW(k, 1.8);
    ctx.beginPath(); ctx.ellipse(0, 0, P(rx), P(ry), 0, front ? -Math.PI / 2 : Math.PI / 2, front ? Math.PI / 2 : Math.PI * 1.5); ctx.stroke();
    if (front) {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = LW(k, 0.08);
      for (let s = 0; s < 16; s++) { const a = t * 0.12 + s * TAU / 16; if (Math.cos(a) < 0) continue; const x = Math.cos(a) * rx, y = Math.sin(a) * ry; ctx.beginPath(); ctx.moveTo(P(x - 0.8), P(y)); ctx.lineTo(P(x + 0.8), P(y)); ctx.stroke(); }
      ctx.strokeStyle = '#8b919a'; ctx.lineWidth = LW(k, 0.2); ctx.beginPath();
      for (let s = 0; s < 4; s++) { const a = t * 0.12 + s * TAU / 4; if (Math.cos(a) < 0) continue; ctx.moveTo(0, 0); ctx.lineTo(P(Math.cos(a) * rx), P(Math.sin(a) * ry)); }
      ctx.stroke();
      const nl = Math.min(28, 6 + pop / 2);
      for (let s = 0; s < nl; s++) { const a = t * 0.12 + s * TAU / 28; if (Math.cos(a) < 0.15) continue; ctx.fillStyle = 'rgba(242,194,122,0.9)'; ctx.fillRect(P(Math.cos(a) * rx) - LW(k, 0.2), P(Math.sin(a) * ry) - LW(k, 0.15), LW(k, 0.4), LW(k, 0.3)); }
    }
    ctx.restore();
  };
  ringHalf(false);
  mods.forEach((m, i) => {
    const x = P(L0 + 6 + i * pitch);
    ctx.save(); ctx.translate(x, 0);
    if (m === 'hub') {
      ctx.rotate(Math.PI / 2); stationModule(ctx, 'core', k * 0.9, t, false, 3); ctx.rotate(-Math.PI / 2);
    } else if (m === 'skimmer') {
      // tether boom down to a scoop skimming the cloud tops; gas climbs the line
      ctx.strokeStyle = '#8b919a'; ctx.lineWidth = LW(k, 0.14); ctx.beginPath();
      ctx.moveTo(P(-0.6), P(1.2)); ctx.lineTo(P(-0.3), P(20)); ctx.moveTo(P(0.6), P(1.2)); ctx.lineTo(P(0.3), P(20));
      for (let y = 1.2; y < 20; y += 1.8) { ctx.moveTo(P(-0.6 + y * 0.015), P(y)); ctx.lineTo(P(0.6 - y * 0.015), P(y + 1.8)); }
      ctx.stroke();
      ctx.fillStyle = '#4a4e55'; ctx.beginPath(); ctx.moveTo(P(-2.6), P(20)); ctx.lineTo(P(2.6), P(20)); ctx.lineTo(P(1.2), P(23.5)); ctx.lineTo(P(-1.2), P(23.5)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,170,110,0.35)'; ctx.fillRect(P(-1.2), P(23.2), P(2.4), P(0.4));          // friction glow at the intake lip
      const ph = (t * 0.5 + i * 0.3) % 1; ctx.fillStyle = 'rgba(159,199,181,0.9)'; ctx.fillRect(P(-0.12), P(20 - ph * 18), P(0.24), P(0.8));
      vcyl(ctx, P(-1.8), P(-2.2), P(3.6), P(3.4), [204, 206, 206]);
      ctx.fillStyle = '#9fc7b5'; ctx.fillRect(P(-1.8), P(-2.2), P(3.6), LW(k, 0.3));
    } else if (m === 'depot') {
      // cryogenic storage: a cluster of spheres in a frame
      for (const [dx, dy, r] of [[-1.8, -3.2, 1.9], [1.8, -3.2, 1.9], [0, -6.4, 1.7]]) sphere(ctx, P(dx), P(dy), P(r), [216, 210, 196]);
      ctx.fillStyle = '#d8a44a'; ctx.fillRect(P(-3.6), P(-1.4), P(7.2), LW(k, 0.3));
    } else if (m === 'lab') {
      stationModule(ctx, 'lab', k * 0.8, t, false, 9 + i);
    } else {
      // processing: a fractionating column with insulated piping, or a crew habitat
      if (m === 'hab') { stationModule(ctx, 'hab', k * 0.8, t, false, 7 + i); }
      else stationModule(ctx, 'lab', k * 0.8, t, false, 9 + i);
    }
    // every second slot carries a fractionating column above the spine
    if (i % 2 === 1 && m !== 'depot') {
      vcyl(ctx, P(-0.9), P(-12), P(1.8), P(9.6), [196, 194, 188]);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = -11; y < -2.5; y += 1.6) ctx.fillRect(P(-0.9), P(y), P(1.8), LW(k, 0.06));
      ctx.strokeStyle = '#a49576'; ctx.lineWidth = LW(k, 0.12); ctx.beginPath(); ctx.moveTo(P(0.9), P(-10)); ctx.quadraticCurveTo(P(2.4), P(-6), P(0.9), P(-3)); ctx.stroke();
    }
    if (selIdx === i) { ctx.fillStyle = '#f06a2c'; ctx.fillRect(P(-3), P(3.4), P(6), Math.max(1.5, 0.3 * k)); }
    ctx.restore();
    if (hits) { const cc = Math.cos(ang), sn = Math.sin(ang); hits.push({ type: 'module', id: hits.baseId, idx: i, sx: sx + x * cc, sy: sy + x * sn, r: Math.max(12, 3.5 * k) }); }
  });
  ringHalf(true);
  // a tanker docked at the far end, its tanks filling with helium-3
  if (n >= 3) {
    const x = P(-L0 + 1);
    ctx.fillStyle = '#2a2c30'; ctx.fillRect(x, P(-0.6), P(0.8), P(1.2));
    for (let q = 0; q < 3; q++) sphere(ctx, x + P(2.4 + q * 3), 0, P(1.4), [212, 206, 192]);
    ctx.fillStyle = '#7d828a'; ctx.fillRect(x + P(0.8), P(-0.2), P(9), P(0.4));
    vcyl(ctx, x + P(9.6), P(-1.2), P(2.4), P(2.4), [206, 204, 198]);
    nozzleMini(ctx, x + P(12), 0, k);
  }
  if (Math.sin(t * 2.4) > 0.7) { ctx.fillStyle = '#4fbf6e'; ctx.fillRect(P(-L0), P(-1.4), LW(k, 0.5), LW(k, 0.5)); ctx.fillStyle = '#ff5a3c'; ctx.fillRect(P(L0 - 28), P(-0.2), LW(k, 0.5), LW(k, 0.5)); }
}
function nozzleMini(ctx, x, y, k) {
  ctx.fillStyle = '#3a3c40'; ctx.beginPath(); ctx.moveTo(x, y - 0.5 * k); ctx.lineTo(x + 1.6 * k, y - 1 * k); ctx.lineTo(x + 1.6 * k, y + 1 * k); ctx.lineTo(x, y + 0.5 * k); ctx.closePath(); ctx.fill();
}

// ---------------------------------------------------------------- the Ark
// ~750 m long, nose toward +x. Sections in build order: keel, drive, tanks, rings, shield, bridge.
// st: { built, cur, prog (0..1 of the current section), mode: 'orbit' | 'blueprint', t, burn (0..1) }
export const ARK_EXTENT = { left: -440, right: 340, top: -120, bottom: 120 };
const ARK_SPAN = { keel: [-320, 300], drive: [-440, -200], tanks: [-190, -40], rings: [-10, 110], shield: [298, 340], bridge: [150, 296] };
export function arkSpan(id) { return ARK_SPAN[id]; }
export function drawArk(ctx, k, st) {
  const order = ['keel', 'drive', 'tanks', 'rings', 'shield', 'bridge'];
  const t = st.t || 0, P = x => x * k;
  const draw = { keel, drive, tanks, rings, shield, bridge };
  // a bare docking frame before the keel: the place the build starts from
  if (st.built === 0 && st.mode !== 'blueprint') frame(ctx, k);
  order.forEach((id, i) => {
    const j = st.order ? st.order.indexOf(id) : i, state = j < st.built ? 'done' : j === st.cur ? 'build' : 'ghost';
    if (state === 'ghost' && st.mode !== 'blueprint') return;
    const [x0, x1] = ARK_SPAN[id];
    if (state === 'done') {
      draw[id](ctx, k, t, st);
      // the moment a section is finished: a sweep of light along it, fading out
      if (i === st.built - 1 && st.flash < 1 && st.mode !== 'blueprint') {
        // a band of light sweeps along the new section: the section drawn again, added on top, inside a moving window
        const f = st.flash, sx = x0 + (x1 - x0 + 80) * Math.min(1, f * 1.4) - 40;
        ctx.save(); ctx.beginPath(); ctx.rect(P(sx - 40), P(-140), P(50), P(280)); ctx.clip();
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.75 * (1 - f);
        draw[id](ctx, k, t, st); ctx.restore();
      }
      return;
    }
    if (state === 'build') {
      // scaffold over the whole footprint, and the finished part revealed from the keel outward
      ctx.save(); ctx.beginPath();
      const xb = x0 + (x1 - x0) * (st.prog || 0);
      ctx.rect(P(x0) - 2, P(-140), P(xb - x0) + 2, P(280)); ctx.clip();
      draw[id](ctx, k, t, st);
      ctx.restore();
      scaffold(ctx, k, id, st.prog || 0);
      return;
    }
    ghost(ctx, k, id);
  });
  if (st.mode !== 'blueprint') arkLife(ctx, k, st, order);
  if (st.burn > 0) {
    const L = (900 + (st.slide || 0) * 0.6) * st.burn, g = ctx.createLinearGradient(P(-440), 0, P(-440 - L), 0);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.08, 'rgba(200,220,255,0.75)'); g.addColorStop(0.5, 'rgba(140,170,255,0.25)'); g.addColorStop(1, 'rgba(120,150,255,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(P(-436), P(-26)); ctx.quadraticCurveTo(P(-440 - L * 0.4), P(-60), P(-440 - L), 0); ctx.quadraticCurveTo(P(-440 - L * 0.4), P(60), P(-436), P(26)); ctx.closePath(); ctx.fill(); ctx.restore();
  }
}
const STEEL = [176, 180, 186], BONE = [226, 224, 216], GRAPH = [52, 55, 60];
function truss(ctx, k, x0, x1, y, h, col) {
  const P = v => v * k;
  ctx.strokeStyle = rgba(col); ctx.lineWidth = Math.max(0.6, 0.9 * k);
  ctx.beginPath(); ctx.moveTo(P(x0), P(y - h / 2)); ctx.lineTo(P(x1), P(y - h / 2)); ctx.moveTo(P(x0), P(y + h / 2)); ctx.lineTo(P(x1), P(y + h / 2)); ctx.stroke();
  ctx.lineWidth = Math.max(0.4, 0.5 * k); ctx.beginPath();
  for (let x = x0, f = 0; x < x1; x += h, f ^= 1) { ctx.moveTo(P(x), P(y - h / 2)); ctx.lineTo(P(Math.min(x1, x + h)), P(y + h / 2)); ctx.moveTo(P(x), P(y - h / 2)); ctx.lineTo(P(x), P(y + h / 2)); }
  ctx.stroke();
}
function frame(ctx, k) {
  const P = v => v * k;
  truss(ctx, k, -40, 40, 0, 12, GRAPH);
  hcyl(ctx, P(-14), P(-8), P(28), P(16), BONE);
  ctx.fillStyle = '#f06a2c'; ctx.fillRect(P(-14), P(-8), P(28), Math.max(0.6, P(0.8)));
  for (const sd of [-1, 1]) { ctx.fillStyle = '#26324a'; ctx.fillRect(P(-6), sd < 0 ? P(-44) : P(10), P(12), P(34)); }
}
// ---- the Ark's sections. Detail is sized for the scale it is seen at (the whole 780 m ship across a phone):
// nothing smaller than a few metres, and the big shapes carry the read.
const LIT = 'rgba(242,194,122,0.9)';
const P_ = k => v => v * k;
function seams(ctx, k, x0, x1, y0, y1, step, a = 0.16) {
  const P = P_(k); ctx.fillStyle = `rgba(0,0,0,${a})`;
  for (let x = x0 + step; x < x1; x += step) ctx.fillRect(P(x), P(y0), Math.max(0.5, P(0.6)), P(y1 - y0));
}
function keel(ctx, k, t) {
  const P = P_(k);
  // two long girders braced to each other, with the pressurised spine tunnel running between them
  truss(ctx, k, -320, 300, -11, 6, GRAPH); truss(ctx, k, -320, 300, 11, 6, GRAPH);
  ctx.strokeStyle = rgba(mixC(GRAPH, [255, 255, 255], 0.15)); ctx.lineWidth = Math.max(0.5, P(1)); ctx.beginPath();
  for (let x = -320; x < 300; x += 24) { ctx.moveTo(P(x), P(-8)); ctx.lineTo(P(x + 12), P(8)); ctx.moveTo(P(x + 12), P(8)); ctx.lineTo(P(x + 24), P(-8)); }
  ctx.stroke();
  hcyl(ctx, P(-320), P(-5), P(620), P(10), BONE, 0.3);
  seams(ctx, k, -320, 300, -5, 5, 20);
  // utility pods and conduits along the spine, alternating sides
  for (let i = 0; i < 12; i++) {
    const x = -300 + i * 52, sd = i % 2 ? 1 : -1;
    if (x > -200 && x < -150) continue;
    hcyl(ctx, P(x), P(sd < 0 ? -19 : 11), P(26), P(8), mixC(BONE, [0, 0, 0], 0.12));
    ctx.fillStyle = '#2a2d32'; ctx.fillRect(P(x + 3), P(sd < 0 ? -15 : 14), P(20), Math.max(0.6, P(1)));
  }
  // the programme's stripe, and the docking collar amidships with its lights
  ctx.fillStyle = '#f06a2c'; for (let x = -290; x < 300; x += 120) ctx.fillRect(P(x), P(-5), P(4), P(10));
  ctx.fillStyle = '#3c4048'; ctx.fillRect(P(-6), P(-12), P(12), P(24));
  ctx.fillStyle = '#d8dadf'; ctx.fillRect(P(-4), P(-14), P(8), P(3)); ctx.fillRect(P(-4), P(11), P(8), P(3));
  const blink = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.fillStyle = `rgba(255,210,150,${0.5 + 0.5 * blink})`; ctx.fillRect(P(-1), P(14), Math.max(1, P(2)), Math.max(1, P(2)));
}
function drive(ctx, k, t, st) {
  const P = P_(k), hot = st && st.burn > 0 ? st.burn : 0;
  // radiator wings: four long fins each side, splayed slightly, glowing dull red when the reactor runs hot
  for (const sd of [-1, 1]) for (let j = 0; j < 4; j++) {
    const x = -296 + j * 24, y0 = sd < 0 ? -128 : 16, h = 112, sp = j * 3;
    const g = ctx.createLinearGradient(0, P(y0), 0, P(y0 + h));
    const c0 = sd < 0 ? ['#eceef0', '#b2b6bc'] : ['#c9ccd1', '#8d9197'];
    g.addColorStop(0, c0[0]); g.addColorStop(1, c0[1]);
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(P(x), P(sd < 0 ? y0 + h : y0)); ctx.lineTo(P(x - sp), P(sd < 0 ? y0 : y0 + h)); ctx.lineTo(P(x + 20 - sp), P(sd < 0 ? y0 : y0 + h)); ctx.lineTo(P(x + 20), P(sd < 0 ? y0 + h : y0)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.13)'; for (let y = 8; y < h; y += 9) ctx.fillRect(P(x - sp * y / h), P(y0 + (sd < 0 ? h - y : y)), P(20), Math.max(0.4, P(0.6)));
    if (hot > 0) { ctx.fillStyle = `rgba(255,90,40,${0.25 * hot})`; ctx.fill(); }
  }
  // the reactor: twin containment spheres behind an iridium shadow shield, with the coolant loop between
  ctx.fillStyle = '#4c4a56'; ctx.beginPath(); ctx.ellipse(P(-312), 0, P(7), P(44), 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(185,178,204,0.7)'; ctx.fillRect(P(-317), P(-40), P(2), P(80));
  for (const y of [-20, 20]) sphere(ctx, P(-346), P(y), P(18), [168, 164, 158]);
  ctx.strokeStyle = '#6f747c'; ctx.lineWidth = Math.max(0.6, P(2.5)); ctx.beginPath(); ctx.ellipse(P(-346), 0, P(24), P(36), 0, -1.2, 1.2); ctx.stroke();
  // magnetic nozzle: superconducting coils, idling with a faint blue glow, around the throat
  const idle = 0.35 + 0.25 * Math.sin(t * 1.7);
  for (let j = 0; j < 4; j++) {
    const x = -370 - j * 16, ry = 22 + j * 8;
    ctx.strokeStyle = '#5d6168'; ctx.lineWidth = Math.max(0.8, P(3)); ctx.beginPath(); ctx.ellipse(P(x), 0, P(4), P(ry), 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = `rgba(140,190,255,${(idle + hot) * 0.5})`; ctx.lineWidth = Math.max(0.5, P(1)); ctx.beginPath(); ctx.ellipse(P(x), 0, P(4), P(ry), 0, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, P(-50), 0, P(50)); g.addColorStop(0, '#2a2c30'); g.addColorStop(0.28, '#9a9ea4'); g.addColorStop(0.45, '#d4d8dc'); g.addColorStop(1, '#17191c');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(P(-364), P(-14)); ctx.bezierCurveTo(P(-400), P(-20), P(-420), P(-36), P(-440), P(-50)); ctx.lineTo(P(-440), P(50)); ctx.bezierCurveTo(P(-420), P(36), P(-400), P(20), P(-364), P(14)); ctx.closePath(); ctx.fill();
  // the inside of the bell, glowing when lit
  const gi = ctx.createRadialGradient(P(-440), 0, 0, P(-440), 0, P(48));
  gi.addColorStop(0, `rgba(200,225,255,${0.25 + hot * 0.7})`); gi.addColorStop(1, 'rgba(120,160,255,0)');
  ctx.fillStyle = gi; ctx.beginPath(); ctx.ellipse(P(-440), 0, P(6), P(48), 0, 0, TAU); ctx.fill();
}
function tanks(ctx, k) {
  const P = P_(k);
  // ring frames carrying two rows of spheres; the metallic-hydrogen band marks what is inside
  for (let j = 0; j < 5; j++) { const x = -175 + j * 32; ctx.fillStyle = '#41454c'; ctx.fillRect(P(x - 1.5), P(-44), P(3), P(88)); }
  ctx.fillStyle = '#4a4e55'; ctx.fillRect(P(-192), P(-44), P(150), P(2.5)); ctx.fillRect(P(-192), P(41.5), P(150), P(2.5));
  for (let j = 0; j < 5; j++) for (const sd of [-1, 1]) {
    const x = -175 + j * 32, y = sd * 25;
    sphere(ctx, P(x), P(y), P(15.5), BONE);
    ctx.fillStyle = 'rgba(188,214,226,0.95)'; ctx.fillRect(P(x - 15.5), P(y - 1.5), P(31), Math.max(0.8, P(3)));
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(P(x - 0.5), P(y - 15), Math.max(0.4, P(1)), P(30));
  }
  // feed lines into the spine
  ctx.strokeStyle = '#6a6e75'; ctx.lineWidth = Math.max(0.5, P(1.6)); ctx.beginPath();
  for (let j = 0; j < 5; j++) { const x = -175 + j * 32; ctx.moveTo(P(x), P(-10)); ctx.lineTo(P(x), P(-5)); ctx.moveTo(P(x), P(10)); ctx.lineTo(P(x), P(5)); }
  ctx.stroke();
}
function rings(ctx, k, t, st) {
  const P = P_(k);
  for (const [cx, dir] of [[20, 1], [80, -1]]) {
    const RY = 108, RX = 15, sp = t * 0.25 * dir;
    // spokes, turning with the ring (seen edge-on they swing between the hub and the rim)
    ctx.strokeStyle = '#7d828a'; ctx.lineWidth = Math.max(0.6, P(2.2));
    ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = sp + i * Math.PI / 2; ctx.moveTo(P(cx), 0); ctx.lineTo(P(cx + Math.cos(a) * RX), P(Math.sin(a) * RY)); } ctx.stroke();
    // the far half of the rim, in shadow, then the near half lit
    ctx.lineWidth = Math.max(1.4, P(11));
    ctx.strokeStyle = '#5f5b52'; ctx.beginPath(); ctx.ellipse(P(cx), 0, P(RX), P(RY), 0, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    const g = ctx.createLinearGradient(0, P(-RY), 0, P(RY)); g.addColorStop(0, '#f0ebde'); g.addColorStop(0.5, '#cfc8b8'); g.addColorStop(1, '#8a8478');
    ctx.strokeStyle = g; ctx.beginPath(); ctx.ellipse(P(cx), 0, P(RX), P(RY), 0, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    // rim segments and lit windows sliding round with the spin
    for (let w = 0; w < 24; w++) {
      const a = (w / 24) * TAU + sp, c = Math.cos(a); if (c < 0.05) continue;
      const y = Math.sin(a) * RY, x = cx + c * RX;
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(P(x) - Math.max(1, P(5)), P(y), Math.max(2, P(10)), Math.max(0.5, P(0.7)));
      if (w % 2) { ctx.fillStyle = LIT; ctx.fillRect(P(x) - Math.max(0.6, P(1.2)), P(y) - Math.max(0.6, P(2)), Math.max(1.2, P(2.4)), Math.max(1.2, P(4))); }
    }
    // hub with its bearing ring
    hcyl(ctx, P(cx - 10), P(-9), P(20), P(18), BONE, 0.3);
    ctx.fillStyle = '#f06a2c'; ctx.fillRect(P(cx - 10), P(-1), P(20), Math.max(0.6, P(1.2)));
  }
}
function bridge(ctx, k, t) {
  const P = P_(k);
  // the command hull: a long panelled cylinder with a band of lit windows and the ship's name
  hcyl(ctx, P(160), P(-18), P(134), P(36), BONE, 0.3);
  seams(ctx, k, 160, 294, -18, 18, 16, 0.12);
  ctx.fillStyle = '#f06a2c'; ctx.fillRect(P(160), P(-11), P(134), Math.max(0.7, P(1.4)));
  ctx.fillStyle = LIT; for (let x = 170; x < 286; x += 7) ctx.fillRect(P(x), P(-5), Math.max(0.8, P(3)), Math.max(0.8, P(2.2)));
  if (P(9) >= 6) {
    ctx.save(); ctx.fillStyle = 'rgba(30,32,36,0.85)'; ctx.font = `600 ${P(9)}px 'GF Display', sans-serif`; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${P(3)}px`; ctx.fillText('EXODUS', P(176), P(8)); ctx.restore();
  }
  // the long-range dish and a whip antenna array on the dorsal mast
  ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = Math.max(0.5, P(2)); ctx.beginPath(); ctx.moveTo(P(222), P(-18)); ctx.lineTo(P(214), P(-70));
  for (const x of [244, 252, 260]) { ctx.moveTo(P(x), P(-18)); ctx.lineTo(P(x), P(-40 - (x - 244))); }
  ctx.stroke();
  ctx.save(); ctx.translate(P(214), P(-74)); ctx.rotate(-0.5 + Math.sin(t * 0.1) * 0.05);
  const dg = ctx.createLinearGradient(-P(30), 0, P(30), 0); dg.addColorStop(0, '#f2f3f4'); dg.addColorStop(1, '#a7abb1');
  ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(0, 0, P(30), P(9), 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#5d6168'; ctx.fillRect(-Math.max(0.5, P(1)), -P(14), Math.max(1, P(2)), P(14)); ctx.restore();
  // a ventral shuttle bay
  ctx.fillStyle = '#2a2d32'; ctx.fillRect(P(200), P(14), P(40), P(5));
}
function shield(ctx, k) {
  const P = P_(k);
  const g = ctx.createLinearGradient(P(296), 0, P(344), 0); g.addColorStop(0, '#8f8d86'); g.addColorStop(0.45, '#ebe8df'); g.addColorStop(1, '#a9a69d');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(P(296), P(-82)); ctx.quadraticCurveTo(P(356), 0, P(296), P(82)); ctx.closePath(); ctx.fill();
  // ablative tiles: aerogel blocks laid in courses over the dome
  ctx.strokeStyle = 'rgba(0,0,0,0.14)'; ctx.lineWidth = Math.max(0.4, P(0.6)); ctx.beginPath();
  for (let y = -72; y <= 72; y += 12) { const xe = 296 + 30 * (1 - (y / 82) ** 2); ctx.moveTo(P(298), P(y)); ctx.lineTo(P(xe), P(y)); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(220,188,164,0.6)'; ctx.beginPath(); ctx.moveTo(P(300), P(-64)); ctx.quadraticCurveTo(P(342), 0, P(300), P(64)); ctx.lineTo(P(305), P(64)); ctx.quadraticCurveTo(P(336), 0, P(305), P(-64)); ctx.fill();
  ctx.fillStyle = '#f06a2c'; ctx.fillRect(P(318), P(-52), Math.max(0.7, P(1.4)), P(104));
}
// a section under construction: orange outline of its footprint and a lattice of scaffolding
function scaffold(ctx, k, id, prog) {
  const P = v => v * k, [x0, x1] = ARK_SPAN[id], y0 = id === 'keel' ? -12 : id === 'drive' ? -112 : id === 'tanks' ? -44 : id === 'rings' ? -112 : id === 'shield' ? -80 : -74;
  const y1 = -y0;
  ctx.strokeStyle = 'rgba(240,106,44,0.85)'; ctx.lineWidth = Math.max(0.6, P(1)); ctx.setLineDash([Math.max(2, P(6)), Math.max(2, P(5))]);
  ctx.strokeRect(P(x0), P(y0), P(x1 - x0), P(y1 - y0)); ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(236,231,220,0.22)'; ctx.lineWidth = Math.max(0.4, P(0.5)); ctx.beginPath();
  for (let x = x0; x <= x1; x += 20) { ctx.moveTo(P(x), P(y0)); ctx.lineTo(P(x), P(y1)); }
  for (let y = y0; y <= y1; y += 20) { ctx.moveTo(P(x0), P(y)); ctx.lineTo(P(x1), P(y)); }
  ctx.stroke();
  // the build front
  const xb = x0 + (x1 - x0) * prog;
  ctx.fillStyle = 'rgba(240,106,44,0.9)'; ctx.fillRect(P(xb) - 1, P(y0), 2, P(y1 - y0));
}
function ghost(ctx, k, id) {
  const P = v => v * k, [x0, x1] = ARK_SPAN[id];
  ctx.strokeStyle = 'rgba(236,231,220,0.28)'; ctx.lineWidth = 1;
  ctx.beginPath();
  if (id === 'keel') { ctx.rect(P(x0), P(-7), P(x1 - x0), P(14)); }
  else if (id === 'drive') { ctx.rect(P(-290), P(-112), P(90), P(98)); ctx.rect(P(-290), P(14), P(90), P(98)); ctx.moveTo(P(-365), P(-14)); ctx.lineTo(P(-440), P(-46)); ctx.lineTo(P(-440), P(46)); ctx.lineTo(P(-365), P(14)); ctx.moveTo(P(-328), P(-18)); ctx.arc(P(-345), P(-18), P(17), 0, TAU); ctx.moveTo(P(-328), P(18)); ctx.arc(P(-345), P(18), P(17), 0, TAU); }
  else if (id === 'tanks') { for (let j = 0; j < 5; j++) for (const sd of [-1, 1]) { const x = -175 + j * 32; ctx.moveTo(P(x + 15), P(sd * 26)); ctx.arc(P(x), P(sd * 26), P(15), 0, TAU); } }
  else if (id === 'rings') { for (const cx of [20, 80]) { ctx.moveTo(P(cx + 14), 0); ctx.ellipse(P(cx), 0, P(14), P(108), 0, 0, TAU); } }
  else if (id === 'shield') { ctx.moveTo(P(298), P(-78)); ctx.quadraticCurveTo(P(352), 0, P(298), P(78)); ctx.closePath(); }
  else if (id === 'bridge') { ctx.rect(P(160), P(-16), P(130), P(32)); ctx.moveTo(P(240), P(-70)); ctx.ellipse(P(214), P(-70), P(26), P(8), -0.5, Math.PI, 0); }
  ctx.stroke();
}

// signs of life on the Ark: navigation lights, the work crews (drones and welding sparks at the build front),
// and cargo cans from the Launch Complex docked at the frame while they unload
const H01 = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function arkLife(ctx, k, st, order) {
  const t = st.t || 0, P = v => v * k, px = Math.max(1.4, P(3.2));
  const dot = (x, y, c, a, r = px) => { ctx.globalAlpha = a; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(P(x), P(y), r, 0, TAU); ctx.fill(); };
  ctx.save();
  // cargo cans docked under the spine, unloading (drawn larger than life so they read at this distance)
  for (const L of st.lifters || []) {
    // nose up toward the docking port; the engines (at the planet side) fire on the way up, a short retro on the way out
    const x = -60 + (L.slot % 4) * 40, y = 10 + L.y, w = 16, h = 34;
    ctx.save(); ctx.translate(P(x), P(y));
    if (L.burn && L.y > 4) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, P(h), 0, P(h + 40)); g.addColorStop(0, 'rgba(255,240,220,0.95)'); g.addColorStop(0.3, 'rgba(255,170,90,0.6)'); g.addColorStop(1, 'rgba(255,120,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(P(-5), P(h)); ctx.lineTo(0, P(h + 40 + Math.sin(t * 40) * 3)); ctx.lineTo(P(5), P(h)); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    const g2 = ctx.createLinearGradient(P(-w / 2), 0, P(w / 2), 0); g2.addColorStop(0, '#f4f2ec'); g2.addColorStop(0.6, '#d8d5cc'); g2.addColorStop(1, '#8f8c85');
    ctx.fillStyle = g2; ctx.fillRect(P(-w / 2), 0, P(w), P(h));
    ctx.fillStyle = '#f06a2c'; ctx.fillRect(P(-w / 2), P(h * 0.3), P(w), Math.max(0.8, P(1.6)));
    ctx.fillStyle = '#26282c'; ctx.fillRect(P(-w / 2), P(h - 5), P(w), P(5)); ctx.fillRect(P(-3), P(-3), P(6), P(3));
    ctx.restore();
  }
  // the work crew: drones circling the section being built, and sparks along its build front
  const cur = order[st.cur];
  if (cur && st.burn <= 0) {
    const [x0, x1] = arkSpan(cur), xb = x0 + (x1 - x0) * (st.prog || 0);
    for (let i = 0; i < 7; i++) {
      const ph = t * (0.12 + H01(i) * 0.1) + H01(i + 9) * TAU, cx = (x0 + x1) / 2, rx = (x1 - x0) / 2 + 20, ry = 50 + H01(i + 3) * 70;
      const x = cx + Math.cos(ph) * rx, y = Math.sin(ph * (i % 2 ? 1 : -1)) * ry;
      dot(x, y, '#ece7dc', 0.75);
      if (Math.sin(t * 3 + i * 2.1) > 0.7) dot(x, y, '#f06a2c', 0.9, px * 1.6);
    }
    if ((st.prog || 0) > 0.01) for (let i = 0; i < 6; i++) {
      const f = Math.sin(t * (9 + i * 3.7) + i * 4.1); if (f < 0.35) continue;
      const y = (H01(i + Math.floor(t * 2)) - 0.5) * (cur === 'keel' ? 12 : 120);
      ctx.globalCompositeOperation = 'lighter';
      dot(xb, y, '#cfe4ff', f, px * (1 + f));
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  // navigation lights: red to port, green to starboard, white strobes fore and aft
  if (st.built > 0) {
    const ends = st.built >= order.length ? [-440, 340] : [-320, 300];
    dot(0, -9, '#ff4a3a', 0.55 + 0.45 * Math.sin(t * 2)); dot(0, 9, '#5ee08a', 0.55 + 0.45 * Math.sin(t * 2));
    const fl = (t % 1.6) < 0.08 ? 1 : 0;
    if (fl) { for (const x of ends) dot(x, 0, '#ffffff', 1, px * 2.2); }
  }
  ctx.globalAlpha = 1; ctx.restore();
}
