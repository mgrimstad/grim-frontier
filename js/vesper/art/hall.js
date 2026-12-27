// Solace's base (Mike's pick, 27 Dec 2026): one great geodesic dome over an organic tiered city that climbs to the colony
// hall on the summit. Each building you build is a district of the city, marked by what it is (Glassworks stacks,
// Cisterns tanks, the Beacon's spire...), and grows as you upgrade it. The great dome follows real practice: hexagonal
// ETFE cushions on a double-layer steel frame (Eden Project), its weight on a continuous ring footing, banked regolith.
// Units: scene units, ground at y = 0, the dome's centre at x = 0, up negative. N = night 0..1.
import { shrub, broad } from './core.js';
const TAU = Math.PI * 2;
const H = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const WARM = [255, 210, 150];
function lin(c, x0, y0, x1, y1, st) { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, s]) => g.addColorStop(o, s)); return g; }
function rad(c, x, y, r, st) { const g = c.createRadialGradient(x, y, 0, x, y, r); st.forEach(([o, s]) => g.addColorStop(o, s)); return g; }
function box(c, x, y, w, h, f) { c.fillStyle = f; c.fillRect(x, y, w, h); }
function poly(c, p, f) { c.fillStyle = f; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); c.fill(); }
function line(c, p, s, w) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.stroke(); }

// the shape of the city and the dome (render.js keeps the same numbers for taps)
export const DOME_W = 520, DOME_H = 500, TIERS = 6, TH = 46, FLOOR = -4;
export const edge = (t, side) => 470 * Math.pow(1 - t / (TIERS + 0.4), 0.8) * (1 + (H(t * 7 + side * 3) - 0.5) * 0.3) * (t ? 1 : 1.02);
export const tierTop = t => FLOOR - (t + 1) * TH + 11;            // where buildings stand on terrace t

// the still parts of the scene (painted once into a bitmap): S = { districts: [{i, b, l, u, w, t}], summit: {l}, grow }
export function scene(c, S, N, t) {
  const D = v => rgb(v.map(q => q * (1 - N * 0.66)));
  const lit = (x, y, w, h, seed) => { const on = N ? H(seed) > 0.32 : H(seed) > 0.88; box(c, x, y, w, h, on ? rgb(WARM, N ? 0.9 : 0.6) : 'rgba(52,68,82,.9)'); };
  outside(c, D, N);
  backDome(c, N);
  c.fillStyle = N ? '#2a2622' : '#cdbfa8'; c.fillRect(-DOME_W + 30, FLOOR - 2, 2 * DOME_W - 60, 6);
  // terraces back to front: on each, the districts and the city between them, then the terrace's own face
  for (let tt = TIERS - 1; tt >= 0; tt--) {
    const ys = tierTop(tt), L = -edge(tt, -1), R = edge(tt, 1);
    if (tt === TIERS - 1) hall(c, D, N, S.summit, ys);
    else {
      const here = S.districts.filter(d => d.t === tt).sort((a, b) => a.u - b.u);
      let x = L + 4 + H(tt) * 10;
      for (const d of here) { filler(c, D, N, x, d.u - d.w / 2, ys, tt, S.grow); district(c, D, N, d, ys, t, lit); x = d.u + d.w / 2 + 3; }
      filler(c, D, N, x, R - 4, ys, tt, S.grow);
    }
    face(c, D, N, tt, L, R, lit);
  }
  frontDome(c, D, N);
}
// the low buildings that fill the terrace between districts; more and taller as the colony grows
function filler(c, D, N, x0, x1, ys, tt, grow) {
  let x = x0;
  while (x < x1 - 16) {
    const w = Math.min(x1 - x, 22 + H(x * 0.31 + tt) * 40), h = (14 + H(x * 0.7 + tt * 5) * 30) * (1 - tt / 9) * (0.55 + 0.45 * grow);
    if (w < 14) break;
    if (H(x * 2.1 + tt * 9) > 0.2 + (1 - grow) * 0.35) house(c, D, N, x, w, ys, h, Math.round(x * 3 + tt * 101));
    else broad(c, x + w / 2, ys, 24 + H(x) * 10, Math.round(x + tt), N);
    x += w + (H(x * 1.3 + tt) > 0.7 ? 12 + H(x) * 12 : 2);
  }
}
function house(c, D, N, x0, w, yb, h, seed, col) {
  col = col || [[218, 210, 196], [204, 194, 178], [228, 224, 216], [196, 200, 196]][Math.floor(H(seed) * 4)];
  c.fillStyle = lin(c, x0, 0, x0 + w, 0, [[0, D(col.map(v => Math.min(255, v * 1.05)))], [0.75, D(col)], [1, D(col.map(v => v * 0.72))]]);
  const r = H(seed * 3) > 0.6 ? Math.min(w / 2, h * 0.5) : H(seed * 3) > 0.3 ? 4 : 0;
  c.beginPath(); c.roundRect(x0, yb - h, w, h, [r, r, 0, 0]); c.fill();
  const n = Math.max(1, Math.floor(w / 9)), rows = Math.max(1, Math.floor((h - 5) / 9));
  for (let rr = 0; rr < rows; rr++) for (let q = 0; q < n; q++) { const on = N ? H(seed * 13 + rr * 5 + q) > 0.35 : H(seed * 13 + rr * 5 + q) > 0.85;
    c.fillStyle = on ? rgb(WARM, N ? 0.9 : 0.6) : 'rgba(54,70,84,.88)'; c.fillRect(x0 + 2 + q * (w - 4) / n, yb - h + 5 + rr * 9, Math.max(2, (w - 4) / n - 3), 4); }
  if (H(seed * 5) > 0.5) for (let x = x0 + 3; x < x0 + w - 3; x += 8) shrub(c, x, yb - h, 8, seed + x, N);
  if (H(seed * 9) > 0.75) box(c, x0 + w * 0.3, yb - h - 6, 9, 6, D([150, 152, 156]));
}
// a terrace's face: homes built into the step, a walk with railings, hanging plants on the lip, a stair
function face(c, D, N, tt, L, R, lit) {
  const yb = FLOOR - tt * TH, yt = yb - TH;
  c.fillStyle = lin(c, 0, yt, 0, yb, [[0, D([212, 202, 186])], [1, D([164, 154, 138])]]); c.beginPath(); c.roundRect(L, yt + 10, R - L, TH - 9, [16, 16, 0, 0]); c.fill();
  for (let x = L + 10, i = 0; x < R - 14; x += 11, i++) lit(x, yt + 18, 6, 10, i * 3 + tt * 71);
  box(c, L + 4, yt + 33, R - L - 8, 2, D([224, 218, 206]));
  c.strokeStyle = D([150, 152, 154]); c.lineWidth = 0.6; c.beginPath(); c.moveTo(L + 6, yt + 26); c.lineTo(R - 6, yt + 26); for (let x = L + 6; x < R - 6; x += 8) { c.moveTo(x, yt + 33); c.lineTo(x, yt + 26); } c.stroke();
  box(c, L - 2, yt + 8, R - L + 4, 3, D([230, 224, 212]));
  for (let x = L + 8; x < R - 8; x += 15) { c.fillStyle = rgb(mix([60, 86, 52], [90, 110, 62], H(x + tt)).map(v => v * (1 - N * 0.55))); c.beginPath(); c.ellipse(x, yt + 13, 6, 3 + H(x) * 5, 0, 0, TAU); c.fill(); }
  const sd = tt % 2 ? 1 : -1, sx = sd * edge(tt, sd) * 0.6; for (let q = 0; q < 6; q++) box(c, sx - q * 3 * sd, yt + 11 + q * 5, 12, 2, D([236, 230, 220]));
}
// ---- the districts: each building of the base, drawn as its patch of the city
const glowAt = (c, x, y, r, col, a) => { if (a < 0.01) return; c.fillStyle = rad(c, x, y, r, [[0, rgb(col, a)], [1, rgb(col, 0)]]); c.fillRect(x - r, y - r, 2 * r, 2 * r); };
// the parts that move (smoke, the crane, the beacon's light), drawn every frame over the painted scene
export function live(c, S, N, t) {
  for (const d of S.districts) { if (!d.b || d.l <= 0) continue;
    const ys = tierTop(d.t), k = Math.min(10, Math.max(1, d.l)), H0 = (16 + 2.4 * k) * (1 - d.t / 10), x0 = d.u - d.w / 2;
    if (d.b === 'mine') { const n = Math.min(5, 1 + Math.ceil(k / 2.5)); for (let i = 0; i < n; i++) { const sx = x0 + 14 + i * (d.w - 28) / Math.max(1, n - 1), sh = H0 * 0.9 + 22 + k * 2.5 + (i % 2) * 6;
      for (let q = 0; q < 3; q++) { const ph = (t * 0.22 + q / 3 + i * 0.3) % 1; c.fillStyle = `rgba(232,228,222,${0.22 * (1 - ph)})`; c.beginPath(); c.arc(sx + ph * 8, ys - sh - 6 - ph * 24, 4 + ph * 7, 0, TAU); c.fill(); } } }
    if (d.b === 'track') { const th = 50 + k * 8, on = Math.floor(t * 0.9) % 2 === 0; box(c, d.u - 1.5, ys - th - 29, 3, 3, on ? '#ff5a3c' : '#5a2016'); if (on) glowAt(c, d.u, ys - th - 28, 10, [255, 90, 60], 0.3 * Math.max(0.4, N)); }
  }
}
function district(c, D, N, d, ys, t, lit) {
  const { b, l, u, w } = d, x0 = u - w / 2, x1 = u + w / 2, k = Math.min(10, Math.max(1, l));
  if (!b || l <= 0) {                      // an open lot: a slab, the outline of a frame, a small crane
    box(c, x0 + 6, ys - 3, w - 12, 3, D([170, 160, 144]));
    c.strokeStyle = D([214, 210, 200]); c.globalAlpha = 0.6; c.setLineDash([2, 3]); c.lineWidth = 0.8; c.strokeRect(x0 + 12, ys - 30, w - 24, 27); c.setLineDash([]); c.globalAlpha = 1;
    line(c, [[x1 - 14, ys], [x1 - 14, ys - 40], [x0 + 20, ys - 38]], D([214, 170, 70]), 1.4);
    return;
  }
  const H0 = (16 + 2.4 * k) * (1 - d.t / 10);          // the district's buildings get taller with its level
  const seed = d.i * 37 + 5;
  const block = (xa, xb, h, col, s2) => house(c, D, N, xa, xb - xa, ys, h, seed + s2, col);
  if (b === 'mine') {                      // Glassworks: a long furnace hall with its stacks, glowing at the throat
    block(x0 + 4, x1 - 4, H0 * 0.9, [196, 186, 172], 1);
    const n = Math.min(5, 1 + Math.ceil(k / 2.5));
    for (let i = 0; i < n; i++) { const sx = x0 + 14 + i * (w - 28) / Math.max(1, n - 1), sh = H0 * 0.9 + 22 + k * 2.5 + (i % 2) * 6;
      c.fillStyle = lin(c, sx - 4, 0, sx + 4, 0, [[0, D([206, 200, 192])], [1, D([112, 110, 106])]]); c.fillRect(sx - 4, ys - sh, 8, sh); box(c, sx - 5, ys - sh, 10, 2.4, D([84, 84, 84]));
      glowAt(c, sx, ys - sh, 10, [255, 150, 70], 0.3 + 0.3 * N); }
    return;
  }
  if (b === 'fuel') {                      // Cisterns: a row of tall tanks, piped, beside a pump house
    block(x0 + 4, x0 + w * 0.32, H0 * 0.8, null, 2);
    const n = Math.min(6, 2 + Math.floor(k / 2)), r = Math.min(9, (w * 0.62) / n / 2 - 1.5);
    for (let i = 0; i < n; i++) { const tx = x0 + w * 0.36 + r + i * (2 * r + 3), th = 26 + k * 3 + (i % 2) * 6;
      c.fillStyle = lin(c, tx - r, 0, tx + r, 0, [[0, D([246, 242, 234])], [1, D([140, 138, 132])]]); c.fillRect(tx - r, ys - th, 2 * r, th);
      c.fillStyle = D([222, 218, 210]); c.beginPath(); c.ellipse(tx, ys - th, r, r * 0.3, 0, 0, TAU); c.fill(); box(c, tx - r, ys - th * 0.45, 2 * r, 1.6, '#f06a2c'); }
    line(c, [[x0 + w * 0.3, ys - 8], [x1 - 6, ys - 8]], D([130, 132, 136]), 1.6);
    return;
  }
  if (b === 'solar') {                     // Hearth: the reactor block with its glowing core, and sun mirrors on the roof round it
    block(x0 + 6, x1 - 6, H0 * 0.7, [210, 206, 198], 3);
    const ch = H0 * 0.7; box(c, u - 14, ys - ch - 18, 28, 18, D([170, 174, 178])); c.fillStyle = rgb(mix([255, 220, 160], [255, 150, 80], 0.3)); c.beginPath(); c.arc(u, ys - ch - 22, 6, 0, TAU); c.fill(); glowAt(c, u, ys - ch - 22, 26, [255, 210, 150], 0.35 + 0.2 * N);
    for (let x = x0 + 10; x < x1 - 8; x += 10) { if (Math.abs(x - u) < 20) continue; line(c, [[x, ys - ch], [x, ys - ch - 5]], D([110, 110, 106]), 0.8); poly(c, [[x - 4.5, ys - ch - 6], [x + 4.5, ys - ch - 8.4], [x + 4.5, ys - ch - 6], [x - 4.5, ys - ch - 3.6]], D([186, 210, 226])); }
    return;
  }
  if (b === 'wind') {                      // Grow Dome: farm terraces under a long glass vault, green inside
    const vh = 20 + k * 2.4, hw2 = w / 2 - 6;
    c.fillStyle = lin(c, 0, ys - vh, 0, ys, [[0, D([196, 230, 220])], [1, D([120, 160, 156])]]); c.beginPath(); c.ellipse(u, ys, hw2, vh, 0, Math.PI, 0); c.closePath(); c.fill();
    c.save(); c.beginPath(); c.ellipse(u, ys, hw2 - 1, vh - 1, 0, Math.PI, 0); c.closePath(); c.clip();
    for (let j = 0; j < 3; j++) { const y = ys - 3 - j * vh * 0.28; c.fillStyle = `rgba(${90 + j * 12},${168 + j * 10},86,${0.7 + 0.2 * N})`; c.fillRect(u - hw2, y - 3, 2 * hw2, 3); }
    if (N) glowAt(c, u, ys - vh * 0.4, hw2, [190, 255, 170], 0.18 * N); c.restore();
    c.strokeStyle = `rgba(255,255,255,${0.45 * (1 - N * 0.7)})`; c.lineWidth = 0.5; for (let f = -0.84; f <= 0.85; f += 0.14) { const x = u + f * hw2; c.beginPath(); c.moveTo(x, ys); c.lineTo(x, ys - vh * Math.sqrt(1 - f * f)); c.stroke(); }
    c.strokeStyle = D([226, 226, 222]); c.lineWidth = 1; c.beginPath(); c.ellipse(u, ys, hw2, vh, 0, Math.PI, 0); c.stroke();
    return;
  }
  if (b === 'track') {                     // Beacon: a slender tower rising out of the roofs, a lit band, a mast
    block(x0 + 6, x0 + w * 0.42, H0 * 0.7, null, 4); block(x0 + w * 0.6, x1 - 6, H0 * 0.6, null, 5);
    const th = 50 + k * 8, tw = 9; poly(c, [[u - tw, ys], [u + tw, ys], [u + tw * 0.6, ys - th], [u - tw * 0.6, ys - th]], lin(c, u - tw, 0, u + tw, 0, [[0, D([236, 232, 222])], [1, D([150, 146, 140])]]));
    for (let y = ys - 10; y > ys - th + 8; y -= 8) lit(u - 3, y, 6, 3, y);
    box(c, u - tw, ys - th - 4, 2 * tw, 4, N ? 'rgba(130,215,255,.95)' : D([110, 170, 200])); line(c, [[u, ys - th - 4], [u, ys - th - 26]], D([150, 150, 146]), 1.2);
    return;
  }
  if (b === 'salvage') {                   // Workshop: a big bay hall with a roll-up door and a jib crane over it
    block(x0 + 4, x1 - 4, H0, [200, 196, 188], 6);
    const dw = Math.min(26, w * 0.34), dh = Math.min(H0 - 4, 18); box(c, u - dw / 2, ys - dh, dw, dh, N ? rgb(WARM, 0.6) : D([86, 88, 92])); for (let y = ys - dh + 2; y < ys; y += 2) box(c, u - dw / 2, y, dw, 0.4, 'rgba(0,0,0,.2)');
    const cx = x0 + 12, ch = H0 + 20 + k * 2; line(c, [[cx, ys - H0], [cx, ys - ch]], D([214, 170, 70]), 2.2); line(c, [[cx - 6, ys - ch], [cx + w * 0.6, ys - ch + 2]], D([214, 170, 70]), 1.6);
    line(c, [[cx + w * 0.5, ys - ch + 2], [cx + w * 0.5, ys - H0 - 4]], D([70, 70, 70]), 0.5);
    return;
  }
  if (b === 'hangar') {                    // Sled Yard: a tall hangar with a slot door the height of a stage, a gantry over it
    const hh = H0 * 1.25 + 8; block(x0 + 4, x1 - 4, hh, [214, 208, 196], 7);
    const dw = 14, dh = hh - 8; box(c, u - dw / 2, ys - dh, dw, dh, N ? lin(c, 0, ys - dh, 0, ys, [[0, rgb(WARM, 0.4)], [1, rgb([120, 84, 50], 0.95)]]) : D([62, 66, 72]));
    box(c, u - dw * 0.35, ys - dh * 0.6, dw * 0.7, dh * 0.5, D([232, 230, 224])); box(c, u - dw * 0.35, ys - dh * 0.6, dw * 0.7, 1, '#f06a2c');
    box(c, x0 + 8, ys - hh - 10, w - 16, 2, D([228, 172, 70])); for (const xx of [x0 + 9, x1 - 9]) line(c, [[xx, ys - hh], [xx, ys - hh - 10]], D([104, 108, 116]), 1.2);
    return;
  }
  if (b === 'obs') {                       // Mirror Array: dishes on the roofs, the big one in the middle
    block(x0 + 6, x1 - 6, H0 * 0.75, null, 8);
    const dish = (x, y, r, a) => { line(c, [[x, y], [x, y - r]], D([130, 130, 126]), 1.6); c.save(); c.translate(x, y - r); c.rotate(a); c.fillStyle = D([244, 242, 236]); c.beginPath(); c.ellipse(0, 0, r, r * 0.32, 0, 0, TAU); c.fill(); c.fillStyle = D([180, 200, 214]); c.beginPath(); c.ellipse(0, -1, r * 0.8, r * 0.22, 0, 0, TAU); c.fill(); line(c, [[0, -r * 0.2], [0, -r * 0.75]], D([90, 94, 100]), 0.8); c.restore(); };
    const y = ys - H0 * 0.75; dish(u, y, 12 + k * 1.2, -0.55); if (k >= 3) dish(x0 + 18, y, 8, -0.4); if (k >= 6) dish(x1 - 18, y, 8.5, -0.7);
    return;
  }
  if (b === 'complex') {                   // Roundhouse: a curved shed with a bay door per lifter
    const hh = H0 + 4; c.fillStyle = lin(c, 0, ys - hh - 12, 0, ys, [[0, D([226, 220, 208])], [1, D([160, 152, 138])]]); c.beginPath(); c.moveTo(x0 + 4, ys); c.lineTo(x0 + 4, ys - hh); c.quadraticCurveTo(u, ys - hh - 18, x1 - 4, ys - hh); c.lineTo(x1 - 4, ys); c.fill();
    const n = Math.min(6, 2 + Math.floor(k / 2)), bw = (w - 12) / n, dh = Math.min(14, hh - 4);
    for (let i = 0; i < n; i++) { box(c, x0 + 7 + i * bw, ys - dh, bw - 2, dh, N ? rgb(WARM, 0.35 + 0.4 * N) : D([70, 72, 76])); box(c, x0 + 7 + i * bw, ys - dh - 1, bw - 2, 1, '#e8b04a'); }
    return;
  }
  block(x0 + 4, x1 - 4, H0, null, 9);
}
// the colony hall on the summit (the First Dome's place): an arched civic hall and the spire, bigger with its level
function hall(c, D, N, s, ys) {
  const k = s && s.l > 0 ? Math.min(12, s.l) : 0, hw = 50 + k * 3, hh = 30 + k * 2;
  if (!k) {                                 // not built yet: the slab and a frame going up
    box(c, -hw, ys - 3, 2 * hw, 3, D([170, 160, 144])); c.strokeStyle = D([214, 210, 200]); c.lineWidth = 1; c.strokeRect(-hw + 6, ys - hh, 2 * hw - 12, hh - 3);
    c.beginPath(); c.ellipse(0, ys - hh, hw - 6, 20, 0, Math.PI, 0); c.stroke(); line(c, [[hw - 6, ys], [hw - 6, ys - hh - 40], [-hw * 0.5, ys - hh - 38]], D([214, 170, 70]), 1.6); return;
  }
  box(c, -hw, ys - hh, 2 * hw, hh, lin(c, -hw, 0, hw, 0, [[0, D([238, 234, 224])], [1, D([170, 164, 152])]]));
  c.fillStyle = N ? rgb(WARM, 0.75) : D([110, 140, 158]); c.beginPath(); c.ellipse(0, ys - hh, hw, 18 + k, 0, Math.PI, 0); c.fill();
  c.strokeStyle = D([228, 228, 224]); c.lineWidth = 1.6; c.stroke();
  c.strokeStyle = `rgba(255,255,255,${0.35 * (1 - N * 0.7)})`; c.lineWidth = 0.5; for (let f = -0.8; f <= 0.81; f += 0.2) { c.beginPath(); c.moveTo(f * hw, ys - hh); c.lineTo(f * hw, ys - hh - (18 + k) * Math.sqrt(1 - f * f)); c.stroke(); }
  for (let x = -hw + 8; x < hw - 8; x += 11) box(c, x, ys - hh + 6, 6, hh - 12, N ? rgb(WARM, 0.85) : D([80, 100, 114]));
  box(c, -hw - 4, ys - 4, 2 * hw + 8, 4, D([224, 218, 206]));
  const sh = 70 + k * 6; box(c, -4, ys - hh - sh, 8, sh - 10, lin(c, -4, 0, 4, 0, [[0, D([236, 232, 222])], [1, D([150, 146, 140])]])); box(c, -9, ys - hh - sh - 6, 18, 7, D([110, 114, 120]));
  c.fillStyle = '#e0523a'; c.beginPath(); c.arc(0, ys - hh - sh - 11, 2.6, 0, TAU); c.fill();
  for (const dx of [-hw - 18, hw + 18]) broad(c, dx, ys, 30, Math.round(dx), N);
}
// ---- outside the dome: the power field and radiators to the right, a comms mast
function outside(c, D, N) {
  for (let r = 0; r < 3; r++) for (let x = 580 + r * 10; x < 760; x += 24) { const y = -2 - r * 9; line(c, [[x + 9, y], [x + 9, y - 6]], D([90, 92, 96]), 1.2); poly(c, [[x, y - 6], [x + 20, y - 6], [x + 22, y - 12], [x + 2, y - 12]], N ? '#1a2230' : lin(c, 0, y - 12, 0, y - 6, [[0, '#3c5874'], [1, '#22344a']])); }
  for (let k = 0; k < 4; k++) { const x = 600 + k * 38; line(c, [[x, -30], [x, 0]], D([120, 122, 126]), 1.4); box(c, x - 2, -64, 4, 34, D([236, 234, 228])); }
  const mx = 770, mh = 110; for (const s of [-1, 1]) line(c, [[mx + s * 4, 0], [mx + s * 1, -mh]], D([96, 100, 106]), 1); for (let y = 8; y < mh; y += 10) line(c, [[mx - 4 + y * 0.03, -y], [mx + 4 - y * 0.03, -y - 8]], D([96, 100, 106]), 0.6);
  c.fillStyle = '#e0523a'; c.beginPath(); c.arc(mx, -mh - 2, 2, 0, TAU); c.fill();
}
// the back face of the great dome, seen through the front: the inner triangle net of its double-layer frame
function backDome(c, N) {
  const w = DOME_W, h = DOME_H;
  c.save(); c.beginPath(); c.ellipse(0, 0, w, h, 0, Math.PI, 0); c.closePath(); c.clip();
  c.fillStyle = `rgba(${N ? '30,40,56' : '210,222,230'},${N ? 0.18 : 0.1})`; c.fillRect(-w, -h, 2 * w, h);
  c.strokeStyle = `rgba(${N ? '120,130,140' : '255,255,255'},${N ? 0.07 : 0.12})`; c.lineWidth = 0.6; c.beginPath();
  for (let r = 1; r < 18; r++) { const f = r / 18, y = -h * f, half = w * Math.sqrt(1 - f * f), f0 = (r - 1) / 18, h0 = w * Math.sqrt(1 - f0 * f0); c.moveTo(-half, y); c.lineTo(half, y); const n = Math.round(half / 30); for (let i = -n; i <= n; i++) { c.moveTo(half * i / n, y); c.lineTo(h0 * (i + 0.5) / n, -h * f0); } }
  c.stroke(); c.restore();
}
// the front of the great dome: hexagonal cushions, the steel ribs to a crown ring, the ring footing, regolith, airlocks
function frontDome(c, D, N) {
  const w = DOME_W, h = DOME_H;
  c.save(); c.beginPath(); c.ellipse(0, 0, w, h, 0, Math.PI, 0); c.closePath(); c.clip();
  c.fillStyle = lin(c, 0, -h, 0, 0, [[0, `rgba(210,226,236,${N ? 0.06 : 0.13})`], [1, `rgba(120,140,150,${N ? 0.08 : 0.13})`]]); c.fillRect(-w, -h, 2 * w, h);
  const P = (lon, lat) => [w * Math.cos(lat) * Math.sin(lon), -h * Math.sin(lat)], rows = 16;
  c.lineWidth = 0.9; c.strokeStyle = `rgba(${N ? '120,130,140' : '245,248,250'},${N ? 0.18 : 0.36})`;
  for (let r = 0; r < rows; r++) { const lat = (r + 0.5) / rows * Math.PI / 2, n = Math.max(1, Math.round(30 * Math.cos(lat))), dl = Math.PI / n, dL = Math.PI / 2 / rows;
    for (let k = 0; k < n; k++) { const lon = -Math.PI / 2 + (k + 0.5 + (r % 2) * 0.5) * dl; if (lon > Math.PI / 2) continue;
      c.beginPath(); for (let q = 0; q < 6; q++) { const a = q * Math.PI / 3 + Math.PI / 6, [x, y] = P(lon + Math.cos(a) * dl * 0.58, Math.max(0, Math.min(Math.PI / 2, lat + Math.sin(a) * dL * 0.66))); c[q ? 'lineTo' : 'moveTo'](x, y); } c.closePath();
      const sh = 0.5 + 0.5 * Math.sin(lon * 1.3 - 0.4) * Math.cos(lat); c.fillStyle = `rgba(${N ? '40,60,80' : '230,242,248'},${(N ? 0.03 : 0.04) + sh * (N ? 0.03 : 0.06)})`; c.fill(); c.stroke(); } }
  if (!N) { c.fillStyle = rad(c, -w * 0.55, -h * 0.62, w * 0.45, [[0, 'rgba(255,248,236,.2)'], [1, 'rgba(255,248,236,0)']]); c.fillRect(-w, -h, 2 * w, h); }
  else { c.fillStyle = rad(c, 0, -160, w, [[0, 'rgba(255,200,130,.14)'], [1, 'rgba(255,200,130,0)']]); c.fillRect(-w, -h, 2 * w, h); }
  c.restore();
  for (let k = 1; k < 12; k++) { const f = -1 + k / 6, rx = Math.abs(f) * w;
    c.strokeStyle = D([150, 154, 160]); c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, Math.max(0.01, rx), h, 0, f < 0 ? Math.PI : Math.PI * 1.5, f < 0 ? Math.PI * 1.5 : TAU); c.stroke();
    c.strokeStyle = `rgba(255,255,255,${N ? 0.1 : 0.22})`; c.lineWidth = 1; c.stroke(); }
  for (const f of [0.35, 0.62, 0.84]) { const y = -h * f, half = w * Math.sqrt(1 - f * f); line(c, [[-half, y], [half, y]], D([150, 154, 160]), 2.2); }
  c.strokeStyle = D([200, 202, 204]); c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, w, h, 0, Math.PI, 0); c.stroke(); c.strokeStyle = D([110, 114, 120]); c.lineWidth = 2; c.stroke();
  box(c, -30, -h - 8, 60, 10, D([170, 172, 176])); box(c, -1.5, -h - 34, 3, 26, D([140, 140, 136])); c.fillStyle = '#e0523a'; c.beginPath(); c.arc(0, -h - 36, 3, 0, TAU); c.fill();
  box(c, -w - 14, -18, 2 * w + 28, 18, lin(c, 0, -18, 0, 0, [[0, D([190, 184, 172])], [1, D([128, 122, 112])]]));
  for (let x = -w; x < w; x += 9) box(c, x, -12, 5, 3, N && H(x) > 0.3 ? rgb(WARM, 0.85) : 'rgba(40,52,62,.7)');
  box(c, -w - 14, -7, 2 * w + 28, 1.2, '#f06a2c');
  c.fillStyle = lin(c, 0, -26, 0, 4, [[0, N ? '#3a3029' : '#c9a57c'], [1, N ? '#221c17' : '#a07e58']]);
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * (w + 70), 4); c.quadraticCurveTo(s * (w + 20), -30, s * (w - 30), -18); c.lineTo(s * (w - 30), 4); c.fill(); }
  for (const s of [-1, 1]) { const ax = s > 0 ? w - 64 : -w - 6; box(c, ax, -46, 70, 46, lin(c, 0, -46, 0, 0, [[0, D([206, 200, 188])], [1, D([142, 136, 124])]])); box(c, ax + 20, -30, 30, 30, D([70, 74, 80])); box(c, ax + 22, -28, 26, 6, N ? rgb(WARM, 0.8) : D([96, 116, 128])); }
}
