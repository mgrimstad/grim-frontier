// Solace's base as one colony (Mike's pick, 27 Dec 2026): the buildings' domes fused into one cluster round the First
// Dome, on one plinth, under one tall glass canopy. This file has the parts that aren't buildings: the plinth, the
// First Dome's frame before it is built, an open plot's footing, and the canopy.
// Units: the base scene's (about a metre each at baseK 1), ground at y = 0, up negative; N = night 0..1.
import { gdome, IN, horton, mast as cmast } from './core.js';
const TAU = Math.PI * 2;
const H = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const dim = (c, N, f = 0.74) => mix(c, [16, 18, 26], N * f);
const WARM = [255, 210, 140], GLASS = [150, 192, 212], PEARL = [238, 232, 220], SAND = [196, 168, 128];
function lin(c, x0, y0, x1, y1, st) { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, s]) => g.addColorStop(o, s)); return g; }
function box(c, x, y, w, h, f) { c.fillStyle = f; c.fillRect(x, y, w, h); }
function poly(c, p, f) { c.fillStyle = f; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); c.fill(); }
function line(c, p, s, w) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.stroke(); }
function glow(c, x, y, r, col, a) { if (a < 0.01) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgb(col, a)); g.addColorStop(1, rgb(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
function lit(c, x, y, w, h, N, seed) { const on = N > 0.15 && H(seed) > 0.2; box(c, x, y, w, h, on ? rgb(WARM, 0.62 + 0.35 * N) : rgb(dim([92, 112, 126], N))); if (!on) box(c, x, y, w * 0.25, h, 'rgba(255,255,255,0.16)'); }
function blink(c, x, y, t, N, ph = 0) { const on = Math.floor(t * 0.9 + ph) % 2 === 0; box(c, x - 1, y - 1, 2, 2, on ? '#ff5a3c' : '#5a2016'); if (on) glow(c, x, y, 7, [255, 90, 60], 0.3 * Math.max(0.3, N)); }

// ---- the First Dome before it is built: its ring wall and a frame of ribs going up, with a crane
export function greatDome(c, R, lvl, N, t) {
  const wall = 10 + Math.min(10, lvl) * 0.8, cy = -wall;
  box(c, -R - 6, -wall, 2 * R + 12, wall, lin(c, 0, -wall, 0, 0, [[0, rgb(dim(PEARL, N))], [1, rgb(dim(mix(PEARL, [120, 110, 96], 0.45), N))]]));
  for (let x = -R + 4, i = 0; x < R - 6; x += 7, i++) lit(c, x, -wall + 3, 4, 3.2, N, i + 50);
  box(c, -R - 6, -3, 2 * R + 12, 1.4, '#f06a2c');
  {
    c.strokeStyle = rgb(dim([200, 200, 204], N)); c.lineWidth = 1;
    for (const f of [1, 0.72, 0.38, 0]) { c.beginPath(); c.ellipse(0, cy, Math.max(0.01, R * f), R, 0, Math.PI, 0); c.stroke(); }
    for (const f of [0.35, 0.7]) { const r2 = R * Math.sqrt(1 - f * f); c.beginPath(); c.moveTo(-r2, cy - R * f); c.lineTo(r2, cy - R * f); c.stroke(); }
    const kx = R * 0.9; c.strokeStyle = rgb(dim([214, 170, 70], N)); c.lineWidth = 1.6; c.beginPath(); c.moveTo(kx, -wall); c.lineTo(kx, cy - R - 14); c.lineTo(kx - R * 0.9, cy - R - 10); c.stroke();
    c.lineWidth = 0.5; c.beginPath(); c.moveTo(kx - R * 0.6, cy - R - 11); c.lineTo(kx - R * 0.6, cy - R * 0.8); c.stroke(); blink(c, kx, cy - R - 15, t, N);
    return cy - R;
  }
}
// an open plot: a foundation slab and the outline of what will stand there
export function footing(c, x0, x1, N) {
  box(c, x0, -4, x1 - x0, 4, rgb(dim([170, 160, 144], N)));
  c.strokeStyle = rgb(dim([214, 210, 200], N), 0.55); c.setLineDash([2, 3]); c.lineWidth = 0.8;
  c.beginPath(); c.ellipse((x0 + x1) / 2, -4, (x1 - x0) / 2, (x1 - x0) * 0.42, 0, Math.PI, 0); c.stroke(); c.setLineDash([]);
}
// the plinth the colony stands on: a lit gallery along its face and the hall's one strip of orange
export function plinth(c, x0, x1, N, h = 12) {
  box(c, x0, -h, x1 - x0, h, lin(c, 0, -h, 0, 0, [[0, rgb(dim([214, 206, 192], N))], [1, rgb(dim([140, 132, 118], N))]]));
  box(c, x0, -h, x1 - x0, 1.6, rgb(dim([96, 98, 104], N)));
  box(c, x0, -h * 0.58, x1 - x0, 1.2, '#f06a2c');
  if (h > 8) for (let x = x0 + 5, i = 0; x < x1 - 5; x += 8, i++) lit(c, x, -h * 0.45, 4, 3, N, i + 900);
  c.fillStyle = 'rgba(10,12,16,0.22)'; c.beginPath(); c.ellipse((x0 + x1) / 2, 1, (x1 - x0) / 2 + 10, 3, 0, 0, TAU); c.fill();
}
// the great canopy, drawn in screen terms (it is far bigger than the view): faint glass, a geodesic lattice, a bright rim,
// a ring wall at its feet. x0, x1 its feet on screen, gy its base line, hgt its height in px; only what is on screen is drawn
export function canopy(c, x0, x1, gy, hgt, K, N, W, t) {
  const m = (x0 + x1) / 2, w = (x1 - x0) / 2;
  if (x1 < -10 || x0 > W + 10) return;
  c.save(); c.beginPath(); c.ellipse(m, gy, w, hgt, 0, Math.PI, 0); c.closePath(); c.clip();
  const vx0 = Math.max(x0, -4), vx1 = Math.min(x1, W + 4), top = Math.max(gy - hgt, -10);
  c.fillStyle = `rgba(200,224,236,${N ? 0.07 : 0.14})`; c.fillRect(vx0, top, vx1 - vx0, gy - top);
  const g2 = c.createLinearGradient(0, top, 0, gy); g2.addColorStop(0, `rgba(255,255,255,${N ? 0.02 : 0.06})`); g2.addColorStop(1, `rgba(60,90,110,${N ? 0.08 : 0.12})`); c.fillStyle = g2; c.fillRect(vx0, top, vx1 - vx0, gy - top);
  if (N > 0.15) { const lg = c.createLinearGradient(0, gy - 200 * K, 0, gy); lg.addColorStop(0, 'rgba(255,205,140,0)'); lg.addColorStop(1, `rgba(255,205,140,${0.14 * N})`); c.fillStyle = lg; c.fillRect(vx0, gy - 200 * K, vx1 - vx0, 200 * K); }
  // the lattice: rings of triangles, the rows closer together toward the crown as the glass curves away
  c.strokeStyle = `rgba(255,255,255,${N ? 0.13 : 0.26})`; c.lineWidth = 0.8;
  const rows = 22, cell = 46 * K;
  for (let r = 1; r < rows; r++) {
    const f = r / rows, f0 = (r - 1) / rows, y = gy - hgt * f, y0 = gy - hgt * f0; if (y0 < -20) break;
    const half = w * Math.sqrt(1 - f * f), half0 = w * Math.sqrt(1 - f0 * f0);
    c.beginPath(); c.moveTo(Math.max(m - half, vx0), y); c.lineTo(Math.min(m + half, vx1), y);
    const n = Math.max(3, Math.round(half / cell));
    for (let i = -n; i <= n; i++) { const xa = m + half * i / n, xb = m + half0 * (i + (r % 2 ? 0.5 : -0.5)) / n; if (Math.max(xa, xb) < -20 || Math.min(xa, xb) > W + 20) continue; c.moveTo(xa, y); c.lineTo(xb, y0); }
    c.stroke();
  }
  c.restore();
  // the rim and a glint along it, the ring wall at its feet with a lock door at each end
  c.strokeStyle = rgb(dim([236, 236, 232], N * 0.6)); c.lineWidth = 2.6 * Math.min(1.4, K);
  c.beginPath(); c.ellipse(m, gy, w, hgt, 0, Math.PI, 0); c.stroke();
  c.strokeStyle = `rgba(255,255,255,${0.4 * (1 - N * 0.7)})`; c.lineWidth = 1; c.beginPath(); c.ellipse(m, gy, w - 4 * K, hgt - 4 * K, 0, Math.PI * 1.02, Math.PI * 1.2); c.stroke();
  for (const [xe, s] of [[x0, 1], [x1, -1]]) { if (xe < -40 || xe > W + 40) continue;
    box(c, xe - (s > 0 ? 0 : 22 * K), gy - 22 * K, 22 * K, 22 * K, rgb(dim([206, 200, 188], N)));
    box(c, xe + (s > 0 ? 6 : -16) * K, gy - 16 * K, 10 * K, 16 * K, N > 0.2 ? rgb(WARM, 0.5 + 0.4 * N) : rgb(dim([70, 74, 80], N)));
    box(c, xe - (s > 0 ? 0 : 22 * K), gy - 23 * K, 22 * K, 1.6 * K, '#f06a2c'); }
  if (m > -10 && m < W + 10 && gy - hgt > 6) { box(c, m - 2, gy - hgt - 22, 4, 22, rgb(dim([150, 150, 146], N))); blink(c, m, gy - hgt - 24, t, N); }
}
// ---- each building as a glass dome of the cluster, drawn with the domed city's own painter (gdome, its insides), with
// what marks it out standing beside or over it. R: its radius in scene units; ground at y = 0
const stack = (c, x, h, N) => { box(c, x - 4, -h, 8, h, lin(c, x - 4, 0, x + 4, 0, [[0, rgb(dim([206, 200, 192], N))], [1, rgb(dim([112, 110, 106], N))]])); box(c, x - 5, -h, 10, 2.4, rgb(dim([84, 84, 84], N))); glow(c, x, -h, 10, [255, 150, 70], 0.3 + 0.25 * N); };
const smoke = (c, x, h, t) => { for (let q = 0; q < 3; q++) { const ph = (t * 0.22 + q / 3 + x * 0.01) % 1; c.fillStyle = `rgba(232,228,222,${0.26 * (1 - ph)})`; c.beginPath(); c.arc(x + ph * 8, -h - 6 - ph * 26, 4 + ph * 7, 0, TAU); c.fill(); } };
const tank = (c, x, r, h, N) => { box(c, x - r, -h, 2 * r, h, lin(c, x - r, 0, x + r, 0, [[0, rgb(dim([246, 242, 234], N))], [1, rgb(dim([140, 138, 132], N))]])); c.fillStyle = rgb(dim([222, 218, 210], N)); c.beginPath(); c.ellipse(x, -h, r, r * 0.3, 0, 0, TAU); c.fill(); box(c, x - r, -h * 0.45, 2 * r, 1.6, '#f06a2c'); };
const dishOn = (c, x, y, r, a, N, t) => { line(c, [[x, y], [x, y - r]], rgb(dim([130, 130, 126], N)), 1.6); c.save(); c.translate(x, y - r); c.rotate(a + Math.sin(t * 0.05 + x) * 0.05); c.fillStyle = rgb(dim([244, 242, 236], N)); c.beginPath(); c.ellipse(0, 0, r, r * 0.32, 0, 0, TAU); c.fill(); c.fillStyle = rgb(dim([180, 200, 214], N)); c.beginPath(); c.ellipse(0, -1, r * 0.8, r * 0.22, 0, 0, TAU); c.fill(); line(c, [[0, -r * 0.2], [0, -r * 0.75]], rgb(dim([90, 94, 100], N)), 0.8); c.restore(); };
const mirrorsOn = (c, x0, x1, y, N) => { for (let x = x0; x < x1; x += 10) { line(c, [[x, y], [x, y - 5]], rgb(dim([110, 110, 106], N)), 0.8); poly(c, [[x - 4.5, y - 6], [x + 4.5, y - 8.4], [x + 4.5, y - 6], [x - 4.5, y - 3.6]], rgb(dim([186, 210, 226], N))); } };
export function cdome(c, b, lvl, R, N, t, seed) {
  const top = -R * 0.84, o = { N, f: R > 100 ? 8 : R > 60 ? 6 : 5, seed, annex: 0, mast: 0, walk: R > 90 ? 1 : 0 };
  const T = Math.min(5, 1 + Math.floor(Math.max(0, lvl - 1) / 2));
  if (b === 'mine') { for (let i = 0; i < Math.min(4, 1 + Math.ceil(lvl / 3)); i++) stack(c, -R * 0.45 + i * 13, R * 1.15 + i % 2 * 8, N); gdome(c, 0, 0, R, { ...o, tint: 'fornax', inside: IN.furnace(N, T) }); for (let i = 0; i < Math.min(4, 1 + Math.ceil(lvl / 3)); i++) smoke(c, -R * 0.45 + i * 13, R * 1.15 + i % 2 * 8, t); return; }
  if (b === 'fuel') { const n = Math.min(4, 1 + Math.ceil(lvl / 3)); gdome(c, -R * 0.35, 0, R * 0.8, { ...o, inside: IN.reactor(N) }); for (let i = 0; i < n; i++) tank(c, R * 0.25 + i * 13, 6, 30 + lvl * 2 + (i % 2) * 6, N); return; }
  if (b === 'solar') { gdome(c, 0, 0, R, { ...o, inside: IN.reactor(N) }); mirrorsOn(c, -R * 0.9, R * 0.9, 0, N); return; }
  if (b === 'wind') { gdome(c, 0, 0, R, { ...o, inside: IN.grow(N, 2, Math.min(5, 2 + Math.floor(lvl / 3))) }); return; }
  if (b === 'track') { gdome(c, 0, 0, R, { ...o, inside: IN.hall(N) }); cmast(c, 0, top - R * 0.06, 34 + lvl * 4, N); return; }
  if (b === 'obs') { gdome(c, 0, 0, R, { ...o, inside: IN.hall(N) }); dishOn(c, R * 0.2, top + 2, 12 + lvl, -0.55, N, t); if (lvl >= 4) dishOn(c, -R * 0.55, top * 0.6, 8, -0.4, N, t); return; }
  if (b === 'salvage') { gdome(c, 0, 0, R, { ...o, inside: IN.hall(N) }); const cx = R * 0.7, h = R * 1.15; line(c, [[cx, 0], [cx, -h]], rgb(dim([214, 170, 70], N)), 2.2); const sw = Math.sin(t * 0.3) * 0.25; line(c, [[cx + 6, -h], [cx - Math.cos(sw) * R * 0.9, -h + Math.sin(sw) * 4]], rgb(dim([214, 170, 70], N)), 1.6); return; }
  if (b === 'store') { gdome(c, 0, 0, R, { ...o, f: 8, mast: 1, inside: IN.homes(T, N, 2) }); return; }
  gdome(c, 0, 0, R, { ...o, inside: IN.hall(N) });                  // (Sled Yard, Roundhouse)
}
