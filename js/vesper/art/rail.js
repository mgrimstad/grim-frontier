// Vesper art: the four buildings Solace used to borrow from Sol. The launch pad became the Rail Gate (sleds load here
// and run out up the ridge), the assembly building the Sled Yard, the observatory the Mirror Array and the launch
// complex the Roundhouse. Same units as city.js: ground at g, x the middle, about 1 unit = 1 px at scale 1.
import { box, poly, ln, at, gdome, mast, lattice, piperun } from './core.js';
import { lin, rad, rg, TAU } from './lib.js';

const sh = (N, k = 0.66) => v => rg(v.map(q => q * (1 - N * k)));          // darker with the night
const WARM = [255, 214, 150], COIL = [130, 215, 255];
const lamp = (c, x, y, r, N, col = WARM) => {                                // a light and its pool after dark
  if (N < 0.15) { box(c, x - r * 0.45, y - r * 0.45, r * 0.9, r * 0.9, 'rgba(250,246,236,.9)'); return; }
  c.fillStyle = rad(c, x, y, 0, r * 6, [[0, rg(col, 0.3 * N)], [1, rg(col, 0)]]); c.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
  box(c, x - r * 0.5, y - r * 0.5, r, r, rg(col, 0.95));
};
const blink = (c, x, y, t, N, ph = 0) => { const on = Math.floor(t * 0.9 + ph) % 2 === 0; box(c, x - 1.2, y - 1.2, 2.4, 2.4, on ? '#ff5a3c' : '#5a2016'); if (on && N > 0.2) { c.fillStyle = rad(c, x, y, 0, 8, [[0, rg([255, 90, 60], 0.35 * N)], [1, rg([255, 90, 60], 0)]]); c.fillRect(x - 8, y - 8, 16, 16); } };
// a strip of windows: dark glass by day, warm and uneven at night
function windows(c, x0, y, w, h, n, N, seed = 1) {
  const gw = w / n;
  for (let i = 0; i < n; i++) {
    const lit = N > 0.2 && Math.sin(i * 12.9898 + seed * 78.233) * 43758.5 % 1 > -0.35;
    box(c, x0 + i * gw + gw * 0.15, y, gw * 0.7, h, lit ? rg(WARM, 0.55 + 0.4 * N) : sh(N)([70, 86, 96]));
  }
}
// a barrel-vault shed: sand-white skin, ribs, a glass ridge strip and a big sliding door on its face
function vault(c, x, g, w, h, N, o = {}) {
  const G = sh(N), x0 = x - w / 2, ribs = o.ribs || 8;
  c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x + 3, g + 1, w * 0.56, 3, 0, 0, TAU); c.fill();
  c.fillStyle = lin(c, 0, g - h, 0, g, [[0, G([240, 233, 218])], [0.5, G([218, 208, 190])], [1, G([166, 154, 136])]]);
  c.beginPath(); c.moveTo(x0, g); c.lineTo(x0, g - h * 0.45); c.quadraticCurveTo(x0 + w * 0.02, g - h, x0 + w * 0.14, g - h);
  c.lineTo(x0 + w * 0.86, g - h); c.quadraticCurveTo(x0 + w * 0.98, g - h, x0 + w, g - h * 0.45); c.lineTo(x0 + w, g); c.closePath(); c.fill();
  c.fillStyle = lin(c, x0, 0, x0 + w, 0, [[0, 'rgba(255,255,255,.12)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.16)']]); c.fill();
  for (let i = 1; i < ribs; i++) { const xx = x0 + w * i / ribs; ln(c, [[xx, g - h * 0.99], [xx, g]], 'rgba(90,80,66,.2)', 1); }
  box(c, x0 + w * 0.14, g - h * 0.985, w * 0.72, h * 0.07, N > 0.3 ? rg(WARM, 0.45 + 0.4 * N) : G([150, 182, 196]));
  box(c, x0, g - h * 0.13, w, h * 0.035, '#f06a2c');
  box(c, x0, g - 2, w, 2, G([120, 110, 96]));
  if (o.door) {
    const dw = o.door * w, dx = o.doorX != null ? o.doorX : x - dw / 2, dh = h * (o.doorH || 0.7);
    box(c, dx - 1.5, g - dh - 2, dw + 3, dh + 2, G([120, 116, 108]));
    box(c, dx, g - dh, dw, dh, N > 0.2 ? lin(c, 0, g - dh, 0, g, [[0, rg(WARM, 0.6 * N)], [1, rg([120, 84, 50], 0.95)]]) : G([62, 64, 68]));
    if (!(N > 0.2)) for (let i = 1; i < 4; i++) ln(c, [[dx + dw * i / 4, g - dh], [dx + dw * i / 4, g]], 'rgba(0,0,0,.2)', 1);
    box(c, dx, g - dh, dw, 1.6, '#e8b04a');
  }
  if (o.vents) for (let i = 0; i < o.vents; i++) { const vx = x0 + w * (0.25 + i * 0.2); box(c, vx - 3, g - h - 3, 6, 3.5, G([150, 146, 138])); box(c, vx - 3.5, g - h - 4, 7, 1.2, G([110, 106, 100])); }
}
// magnetic track lying flat on the ground in front of a building, running toward you: two rails, ties and coil plates
function groundTrack(c, x0, x1, g, w, N, t, o = {}) {
  const G = sh(N), n = Math.max(2, Math.floor((x1 - x0) / 9)), dy = o.dy || 0;
  poly(c, [[x0, g + dy - w * 0.6], [x1, g - w * 0.6], [x1, g + w * 0.6], [x0, g + dy + w * 0.6]], G([150, 138, 120]));
  for (let i = 0; i <= n; i++) { const f = i / n, x = x0 + (x1 - x0) * f, y = g + dy * (1 - f), glow = Math.max(0, Math.sin((f * 2 - t * 1.4) * TAU));
    box(c, x - 0.6, y - w * 0.55, 1.2, w * 1.1, G([96, 92, 86]));
    box(c, x - 1, y - w * 0.18, 2, w * 0.36, N > 0.2 ? rg(COIL, 0.4 + 0.5 * glow * N) : G([90, 140, 166])); }
  for (const s of [-0.38, 0.38]) ln(c, [[x0, g + dy + w * s], [x1, g + w * s]], G([200, 204, 210]), 1);
}
// a sled: a low cradle on mag-lev skids, with its pusher block and a stripe
function sled(c, x, g, k, N, ang = 0) {
  const G = sh(N);
  at(c, x, g, () => {
    c.rotate(ang);
    box(c, -17 * k, -2.6 * k, 34 * k, 2.6 * k, G([62, 66, 74]));
    for (const s of [-12, 0, 12]) box(c, (s - 2.5) * k, -0.6 * k, 5 * k, 0.8 * k, N > 0.2 ? rg(COIL, 0.8) : G([90, 140, 166]));
    poly(c, [[-15 * k, -2.6 * k], [-12 * k, -8 * k], [11 * k, -8 * k], [15 * k, -2.6 * k]], G([222, 216, 204]));
    box(c, -12 * k, -9.4 * k, 23 * k, 1.4 * k, '#f06a2c');
    box(c, -17 * k, -9 * k, 4 * k, 6.4 * k, G([96, 100, 108]));
    for (const s of [-1, 1]) { box(c, s * 6 * k - 2 * k, -14 * k, 4 * k, 5 * k, G([156, 156, 150])); box(c, s * 6 * k - 3 * k, -14.8 * k, 6 * k, 1.2 * k, G([110, 110, 108])); }
  });
}
// squat capacitor drums that store the throw for each run, with a band that brightens as they charge
function drums(c, x0, g, n, N, t) {
  const G = sh(N);
  for (let i = 0; i < n; i++) {
    const x = x0 + i * 14, h = 22, ch = 0.5 + 0.5 * Math.sin(t * 0.7 + i);
    box(c, x - 7.5, g - 2, 15, 2, G([120, 116, 108]));
    c.fillStyle = lin(c, x - 6, 0, x + 6, 0, [[0, G([234, 230, 222])], [0.45, G([212, 208, 200])], [1, G([138, 134, 128])]]); c.fillRect(x - 6, g - h, 12, h - 2);
    c.fillStyle = G([196, 192, 184]); c.beginPath(); c.ellipse(x, g - h, 6, 2, 0, 0, TAU); c.fill();
    box(c, x - 1, g - h - 4, 2, 4, G([120, 120, 118])); box(c, x - 2.5, g - h - 5, 5, 1.4, G([200, 120, 70]));
    for (const f of [0.35, 0.62]) box(c, x - 6, g - h * f, 12, 2, N > 0.2 ? rg(COIL, 0.4 + 0.5 * ch) : rg([80, 140, 170], 0.7 + 0.3 * ch));
  }
  if (n > 1) ln(c, [[x0, g - h0(22)], [x0 + (n - 1) * 14, g - h0(22)]], G([60, 62, 68]), 0.8);
}
const h0 = h => h + 3;

export const RAIL_BLD = {
  // ---- the Rail Gate (launch pad): sleds are loaded here and sent out on the track up the ridge
  gate: {
    w: L => 100 + Math.min(10, L) * 3, h: L => 70 + Math.min(10, L) * 4,
    draw(c, x, g, L, N, o) {
      const lv = Math.min(10, Math.max(1, L)), t = o.t || 0, G = sh(N), w = 120 + lv * 5, h = 44 + lv * 2.5;
      const sx = x - w * 0.08;                                   // the shed's middle
      // concrete apron
      poly(c, [[x - w * 0.78, g + 3], [x + w * 0.82, g + 3], [x + w * 0.76, g - 3], [x - w * 0.72, g - 3]], G([182, 168, 146]));
      for (let i = 1; i < 6; i++) ln(c, [[x - w * 0.72 + i * w * 0.25, g - 3], [x - w * 0.78 + i * w * 0.27, g + 3]], 'rgba(0,0,0,.08)', 0.8);
      // a second, smaller shed behind once the gate has grown
      if (lv >= 6) vault(c, sx + w * 0.22, g - 3, w * 0.5, h * 0.7, N, { ribs: 5 });
      vault(c, sx, g, w * 0.74, h, N, { ribs: 7, door: 0.3, doorX: sx + w * 0.37 * 0.2, doorH: 0.72, vents: Math.min(3, 1 + Math.floor(lv / 4)) });
      // inside the open door, a sled waits (seen lit at night)
      if (N > 0.2) at(c, sx + w * 0.37 * 0.2 + w * 0.11, g - 2, () => { c.globalAlpha = 0.55; sled(c, 0, 0, 0.6, N); });
      // the track stub out of the door; the main track goes off up the ridge
      groundTrack(c, sx + w * 0.23, x + w * 0.74, g + 1, 6, N, t);
      sled(c, x + w * 0.58, g, 0.95, N);
      drums(c, x - w * 0.68, g, Math.min(5, 1 + Math.floor(lv / 2)), N, t);
      // feeder cable from the drums to the shed, on little posts
      for (let i = 0; i < 3; i++) box(c, x - w * 0.6 + i * 8, g - 10, 1, 10, G([88, 92, 100]));
      // the control cab on legs at the shed's left end, looking up the track
      const cx = sx - w * 0.3, top = g - h * 1.25;
      for (const s of [-1, 1]) ln(c, [[cx + s * 6, g], [cx + s * 5, top + 10]], G([88, 92, 100]), 1.6);
      ln(c, [[cx - 6, g - 4], [cx + 5, top + 14], [cx + 6, g - 4]], G([88, 92, 100]), 0.6);
      poly(c, [[cx - 14, top], [cx + 14, top], [cx + 12, top + 11], [cx - 12, top + 11]], G([230, 224, 212]));
      windows(c, cx - 12, top + 2.5, 24, 5, 4, N, 3);
      box(c, cx - 15, top - 1.5, 30, 1.8, G([120, 116, 108]));
      mast(c, cx + 9, top - 1.5, 16 + lv * 1.5, N);
      if (lv >= 3) { ln(c, [[x + w * 0.8, g], [x + w * 0.8, g - h * 1.1]], G([96, 100, 108]), 1.2); lamp(c, x + w * 0.8 - 2, g - h * 1.1, 1.6, N); }
      blink(c, sx - w * 0.37 + 3, g - h * 0.45 - 2, t, N);
    } },
  // ---- the Sled Yard (assembly): a tall rotunda where stages are stacked lying down, with a gantry crane outside
  sled: {
    w: L => 110, h: L => 96 + Math.min(10, L) * 9,
    draw(c, x, g, L, N, o) {
      const lv = Math.min(10, Math.max(1, L)), t = o.t || 0, G = sh(N), R = 42 + lv * 3, hh = 40 + lv * 9;
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x + 4, g + 1, R * 1.5, 3.5, 0, 0, TAU); c.fill();
      // the low annex on the left (offices and the stage store)
      const ax = x - R - 34;
      box(c, ax, g - 26, 36, 26, lin(c, ax, 0, ax + 36, 0, [[0, G([226, 220, 206])], [1, G([176, 168, 152])]]));
      windows(c, ax + 3, g - 21, 30, 5, 5, N, 5); windows(c, ax + 3, g - 12, 30, 5, 5, N, 9);
      box(c, ax - 1, g - 27.5, 38, 2, G([120, 116, 108]));
      piperun(c, ax + 34, x - R, g, N, 2, 18);
      // the drum: ribbed panels, window bands, a walkway ring where the dome sits
      c.fillStyle = lin(c, x - R, 0, x + R, 0, [[0, G([224, 218, 204])], [0.4, G([242, 236, 224])], [1, G([146, 138, 124])]]);
      c.fillRect(x - R, g - hh, R * 2, hh);
      for (let i = -3; i <= 3; i++) ln(c, [[x + i * R / 3.5, g - hh], [x + i * R / 3.5, g]], 'rgba(90,80,66,.12)', 1);
      for (let r2 = 1; r2 < Math.min(6, 2 + Math.floor(lv / 2)); r2++) { const y = g - hh * r2 / Math.min(6, 2 + Math.floor(lv / 2)); windows(c, x - R + 3, y - 2, R * 0.55, 3.5, 4, N, r2); windows(c, x + R * 0.42, y - 2, R * 0.55, 3.5, 4, N, r2 + 7); }
      gdome(c, x, g - hh, R, { f: 4, N, seed: 9, solar: 0, mast: 0, annex: 0, walk: 0 });
      box(c, x - R - 3, g - hh - 1, R * 2 + 6, 2.4, G([110, 106, 100]));
      for (let i = -R - 2; i <= R + 2; i += 5) box(c, x + i, g - hh - 4.5, 0.7, 3.5, G([110, 106, 100]));
      box(c, x - R - 3, g - hh - 4.8, R * 2 + 6, 0.8, G([110, 106, 100]));
      // the tall slot door, a stage inside lying in its cradle
      const dw = R * 0.52, dh = hh * 0.9;
      box(c, x - dw / 2 - 2, g - dh - 2, dw + 4, dh + 2, G([118, 114, 106]));
      box(c, x - dw / 2, g - dh, dw, dh, N > 0.2 ? lin(c, 0, g - dh, 0, g, [[0, rg(WARM, 0.45 * N)], [1, rg([120, 84, 50], 0.95)]]) : lin(c, 0, g - dh, 0, g, [[0, G([40, 42, 46])], [1, G([70, 72, 76])]]));
      for (let i = 1; i < 6; i++) ln(c, [[x - dw / 2, g - dh * i / 6], [x - dw / 2 + 3, g - dh * i / 6]], 'rgba(255,255,255,.2)', 0.8);
      box(c, x - dw * 0.42, g - hh * 0.3, dw * 0.84, hh * 0.1, G([232, 230, 224])); box(c, x - dw * 0.42, g - hh * 0.3 + hh * 0.045, dw * 0.84, 1.2, '#f06a2c');
      box(c, x - dw * 0.46, g - hh * 0.2, dw * 0.92, 2, G([96, 100, 108]));
      box(c, x - R, g - hh * 0.11, R * 2, 2, '#f06a2c');
      // spurs: track coming out of the door toward you, then the gantry crane on its own rails
      groundTrack(c, x - dw * 0.4, x + dw * 0.4, g + 2, 5, N, t);
      const gw = R * 1.5, gh = hh * 0.62, gx = x + R + 6;
      lattice(c, gx, g, gh, 6, N, [104, 108, 116]); lattice(c, gx + gw * 0.5, g, gh, 6, N, [104, 108, 116]);
      box(c, gx - 4, g - gh - 4, gw * 0.5 + 8, 4, G([228, 172, 70])); box(c, gx - 4, g - gh, gw * 0.5 + 8, 0.8, G([150, 110, 50]));
      const tx = gx + (0.5 + 0.5 * Math.sin(t * 0.25)) * gw * 0.42, hy = g - gh * (0.5 + 0.12 * Math.sin(t * 0.4));
      box(c, tx - 3, g - gh - 1, 6, 4, G([70, 74, 82])); ln(c, [[tx, g - gh + 3], [tx, hy]], G([60, 64, 70]), 0.7);
      box(c, tx - 7, hy, 14, 4, G([210, 206, 196])); box(c, tx - 7, hy + 1.6, 14, 0.8, '#f06a2c');
      blink(c, gx + gw * 0.25, g - gh - 6, t, N);
      blink(c, x, g - hh - R * 0.78 - 4, t, N, 0.5);
    } },
  // ---- the Mirror Array (observatory): a big dish on a turning yoke, more dishes and a lab dome as it grows
  scope: {
    w: L => 100, h: L => 92 + Math.min(10, L) * 3,
    draw(c, x, g, L, N, o) {
      const lv = Math.min(10, Math.max(1, L)), t = o.t || 0, G = sh(N);
      c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.ellipse(x + 4, g + 1, 60, 3.5, 0, 0, TAU); c.fill();
      // a dish on a pedestal: turret, yoke arms, back truss, the bowl with its panels, the feed on three legs
      const dish = (dx, r, a, big) => {
        const px = x + dx, py = g - r * 1.15;
        poly(c, [[px - r * 0.36, g], [px - r * 0.2, py + r * 0.34], [px + r * 0.2, py + r * 0.34], [px + r * 0.36, g]], lin(c, px - r * 0.36, 0, px + r * 0.36, 0, [[0, G([216, 208, 194])], [1, G([150, 142, 130])]]));
        box(c, px - r * 0.26, py + r * 0.24, r * 0.52, r * 0.14, G([120, 118, 114]));
        if (big) windows(c, px - r * 0.14, g - r * 0.5, r * 0.28, r * 0.08, 2, N, 4);
        at(c, px, py, () => {
          c.rotate(a);
          for (const s of [-1, 1]) poly(c, [[s * r * 0.12, r * 0.36], [s * r * 0.5, r * 0.02], [s * r * 0.44, -r * 0.04], [s * r * 0.06, r * 0.3]], G([140, 140, 136]));
          c.fillStyle = G([96, 100, 106]); c.beginPath(); c.ellipse(0, r * 0.07, r * 0.86, r * 0.24, 0, 0, TAU); c.fill();
          c.fillStyle = lin(c, -r, 0, r, 0, [[0, G([248, 246, 240])], [0.5, G([222, 226, 228])], [1, G([150, 156, 162])]]);
          c.beginPath(); c.ellipse(0, 0, r, r * 0.33, 0, 0, TAU); c.fill();
          c.fillStyle = N > 0.3 ? rg([120, 180, 240], 0.3) : G([176, 196, 210]); c.beginPath(); c.ellipse(0, -r * 0.03, r * 0.86, r * 0.25, 0, 0, TAU); c.fill();
          c.strokeStyle = 'rgba(80,90,100,.25)'; c.lineWidth = 0.6;
          for (let k = 0; k < 8; k++) { const b = k / 8 * TAU; c.beginPath(); c.moveTo(0, -r * 0.03); c.lineTo(Math.cos(b) * r * 0.86, -r * 0.03 + Math.sin(b) * r * 0.25); c.stroke(); }
          c.beginPath(); c.ellipse(0, -r * 0.03, r * 0.5, r * 0.145, 0, 0, TAU); c.stroke();
          c.strokeStyle = G([250, 250, 246]); c.lineWidth = 1; c.beginPath(); c.ellipse(0, 0, r, r * 0.33, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
          for (const s of [-1, 0, 1]) ln(c, [[s * r * 0.72, -r * (s ? 0.08 : 0.24)], [0, -r * 0.7]], G([96, 100, 108]), 0.9);
          box(c, -2.6, -r * 0.76, 5.2, 4.5, G([70, 74, 82])); box(c, -1.6, -r * 0.76 + 4.5, 3.2, 1.4, G([200, 200, 196]));
        });
        if (N > 0.4) blink(c, px, py - r * 0.8, t, N, dx * 0.01);
      };
      // the control house: a low building with a glass band, and once grown, a small lab dome beside it
      box(c, x - 40, g - 15, 80, 15, lin(c, x - 40, 0, x + 40, 0, [[0, G([226, 218, 202])], [1, G([176, 166, 150])]]));
      windows(c, x - 38, g - 11, 76, 4, 10, N, 2);
      box(c, x - 41, g - 16.5, 82, 2, G([118, 114, 106])); box(c, x - 40, g - 3.5, 80, 1.2, '#f06a2c');
      if (lv >= 4) gdome(c, x - 30, g - 15, 13, { f: 3, N, seed: 3, solar: 0, mast: 0, annex: 0, walk: 0 });
      const slew = Math.sin(t * 0.05) * 0.08;
      if (lv >= 3) dish(-46, 15, -0.45 + slew, false);
      if (lv >= 6) dish(46, 17, -0.5 - slew, false);
      dish(4, 30 + lv * 1.6, -0.46 + slew, true);
      // the cable trench out to the outlying dishes
      if (lv >= 3) ln(c, [[x - 46, g + 2], [x + (lv >= 6 ? 46 : 0), g + 2]], G([110, 100, 86]), 1.2);
    } },
  // ---- the Roundhouse (launch complex): a curved shed of bays round a turntable, a track out to each bay
  works: {
    w: L => 112, h: L => 64,
    draw(c, x, g, L, N, o) {
      const lv = Math.min(10, Math.max(1, L)), t = o.t || 0, G = sh(N), n = Math.min(7, 3 + Math.floor(lv / 2));
      const cy = g + 2, RX = 84, RY = 20, a0 = Math.PI * 1.1, a1 = Math.PI * 1.9;
      const E = (a, s = 1) => [x + Math.cos(a) * RX * s, cy + Math.sin(a) * RY * s];
      // the apron: packed sand, a little lighter than the plain, with the shadow of the shed
      c.fillStyle = G([196, 178, 148]); c.beginPath(); c.ellipse(x, cy, RX * 1.12, RY * 1.6, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.ellipse(x, cy - RY * 0.7, RX * 1.02, RY * 0.6, 0, Math.PI, TAU); c.fill();
      // tracks from the turntable to each bay, drawn first (the shed stands over their far ends)
      const bayA = i => a0 + (a1 - a0) * (i + 0.5) / n;
      for (let i = 0; i < n; i++) { const [px, py] = E(bayA(i), 1), [qx, qy] = E(bayA(i), 0.3);
        ln(c, [[qx, qy], [px, py]], G([110, 104, 96]), 3.2); ln(c, [[qx, qy - 0.8], [px, py - 0.8]], G([206, 208, 212]), 0.6);
        const f = (t * 0.6 + i * 0.37) % 1; if (N > 0.2) box(c, qx + (px - qx) * f - 1, qy + (py - qy) * f - 1.5, 2, 1.5, rg(COIL, 0.8 * N)); }
      // the bays: one curved building, the middle ones farthest away, so it is drawn from the middle out
      const order = [...Array(n).keys()].sort((p, q) => Math.abs(q - (n - 1) / 2) - Math.abs(p - (n - 1) / 2));
      for (const i of order) {
        const b0 = a0 + (a1 - a0) * i / n, b1 = a0 + (a1 - a0) * (i + 1) / n, [x0, y0] = E(b0), [x1, y1] = E(b1);
        const hh = 30 + 6 * Math.sin((b0 + b1) / 2 - Math.PI), rf = 9;
        // the roof slopes back away from the turntable
        const [r0x, r0y] = E(b0, 1.12), [r1x, r1y] = E(b1, 1.12);
        poly(c, [[x0, y0 - hh], [x1, y1 - hh], [r1x, r1y - hh - rf], [r0x, r0y - hh - rf]], G([150, 140, 124]));
        poly(c, [[x0, y0], [x1, y1], [x1, y1 - hh], [x0, y0 - hh]], lin(c, x0, 0, x1, 0, [[0, G([232, 224, 208])], [1, G([206, 196, 178])]]));
        ln(c, [[x0, y0], [x0, y0 - hh]], G([150, 140, 124]), 1.4);
        const m = (k, f) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - hh * f], dw0 = 0.2, dw1 = 0.8;
        poly(c, [m(dw0, 0), m(dw1, 0), m(dw1, 0.72), m(dw0, 0.72)], N > 0.2 ? rg(WARM, 0.35 + 0.45 * N) : G([66, 68, 72]));
        poly(c, [m(dw0, 0.72), m(dw1, 0.72), m(dw1, 0.76), m(dw0, 0.76)], '#e8b04a');
        poly(c, [m(0, 0.12), m(1, 0.12), m(1, 0.16), m(0, 0.16)], '#f06a2c');
        windows(c, Math.min(m(0.15, 0.9)[0], m(0.85, 0.9)[0]), Math.min(m(0.15, 0.9)[1], m(0.85, 0.9)[1]), Math.abs(m(0.85, 0)[0] - m(0.15, 0)[0]), 2.6, 3, N, i);
      }
      // the turntable: a pit with a turning bridge, and a lifter sled riding out to its bay now and then
      c.fillStyle = G([110, 100, 88]); c.beginPath(); c.ellipse(x, cy + 2, 26, 7, 0, 0, TAU); c.fill();
      c.fillStyle = G([86, 78, 70]); c.beginPath(); c.ellipse(x, cy + 2.6, 23, 5.6, 0, 0, TAU); c.fill();
      const sp = t * 0.12, bx = Math.cos(sp) * 24, by = Math.sin(sp) * 6;
      ln(c, [[x - bx, cy + 2 - by], [x + bx, cy + 2 + by]], G([170, 166, 160]), 3.6); ln(c, [[x - bx, cy + 1.2 - by], [x + bx, cy + 1.2 + by]], G([214, 216, 220]), 0.7);
      at(c, x, cy + 1, () => sled(c, 0, 0, 0.42, N, Math.atan2(by, bx)));
      piperun(c, x + RX * 0.8, x + RX * 1.1, g, N, 2, 8);
      lamp(c, x - RX * 1.02, g - 34, 1.4, N); lamp(c, x + RX * 1.02, g - 34, 1.4, N);
      for (const s of [-1, 1]) ln(c, [[x + s * RX * 1.02, g + 2], [x + s * RX * 1.02, g - 34]], G([96, 100, 108]), 1);
    } },
};
