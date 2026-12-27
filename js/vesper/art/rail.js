// Vesper art: the four buildings Solace used to borrow from Sol. The launch pad became the Rail Gate (sleds load here
// and run out up the ridge), the assembly building the Sled Yard, the observatory the Mirror Array and the launch
// complex the Roundhouse. Same units as city.js: ground at g, x the middle, about 1 unit = 1 px at scale 1.
import { box, poly, ln, at, gdome, mast, lattice, piperun } from './core.js';
import { lin, rad, rg, mix, H, TAU } from './lib.js';

const sh = (N, k = 0.66) => v => rg(v.map(q => q * (1 - N * k)));          // darker with the night
const lamp = (c, x, y, r, N, col = [255, 214, 150]) => {                      // a warm light and its pool after dark
  if (N < 0.15) { box(c, x - r * 0.4, y - r * 0.4, r * 0.8, r * 0.8, 'rgba(250,246,236,.9)'); return; }
  c.fillStyle = rad(c, x, y, 0, r * 6, [[0, rg(col, 0.32 * N)], [1, rg(col, 0)]]); c.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
  box(c, x - r * 0.5, y - r * 0.5, r, r, rg(col, 0.95));
};
// a barrel-vault shed: sand-white skin, ribs, a glass ridge strip, end wall with a door (lit inside at night)
function vault(c, x, g, w, h, N, o = {}) {
  const G = sh(N), x0 = x - w / 2;
  c.fillStyle = lin(c, 0, g - h, 0, g, [[0, G([236, 228, 212])], [0.55, G([214, 204, 186])], [1, G([168, 156, 138])]]);
  c.beginPath(); c.moveTo(x0, g); c.lineTo(x0, g - h * 0.45); c.quadraticCurveTo(x0 + w * 0.02, g - h, x0 + w * 0.14, g - h);
  c.lineTo(x0 + w * 0.86, g - h); c.quadraticCurveTo(x0 + w * 0.98, g - h, x0 + w, g - h * 0.45); c.lineTo(x0 + w, g); c.closePath(); c.fill();
  for (let i = 1; i < (o.ribs || 8); i++) { const xx = x0 + w * i / (o.ribs || 8); ln(c, [[xx, g - h * 0.98], [xx, g]], 'rgba(90,80,66,.22)', 1.2); }
  box(c, x0 + w * 0.14, g - h * 0.97, w * 0.72, h * 0.07, N > 0.3 ? rg([255, 214, 150], 0.5 + 0.4 * N) : G([150, 182, 196]));
  box(c, x0, g - h * 0.12, w, h * 0.04, '#f06a2c');
  if (o.door) {
    const dw = o.door * w, dx = o.doorX != null ? o.doorX : x - dw / 2;
    box(c, dx, g - h * 0.7, dw, h * 0.7, N > 0.2 ? lin(c, 0, g - h * 0.7, 0, g, [[0, rg([255, 210, 140], 0.55 * N)], [1, rg([120, 84, 50], 0.9)]]) : G([58, 60, 64]));
    for (let i = 1; i < 5; i++) ln(c, [[dx, g - h * 0.7 * i / 5], [dx + dw, g - h * 0.7 * i / 5]], 'rgba(0,0,0,.18)', 1);
  }
}
// a short run of magnetic track: two rails on a low bed with glowing coil rings
function track(c, x0, y0, x1, y1, N, t, o = {}) {
  const G = sh(N), d = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / d, uy = (y1 - y0) / d, nx = -uy, ny = ux;
  poly(c, [[x0 + nx * 5, y0 + ny * 5], [x1 + nx * 5, y1 + ny * 5], [x1 - nx * 1, y1 - ny * 1], [x0 - nx * 1, y0 - ny * 1]], G([120, 112, 100]));
  ln(c, [[x0 + nx * 3.6, y0 + ny * 3.6], [x1 + nx * 3.6, y1 + ny * 3.6]], G([70, 74, 82]), 1.6);
  ln(c, [[x0 + nx * 1, y0 + ny * 1], [x1 + nx * 1, y1 + ny * 1]], G([196, 200, 206]), 1.4);
  const n = Math.floor(d / (o.step || 14)), ph = ((t || 0) * 1.6) % 1;
  for (let i = 0; i <= n; i++) {
    const f = i / Math.max(1, n), px = x0 + (x1 - x0) * f, py = y0 + (y1 - y0) * f, glow = 0.35 + 0.65 * Math.max(0, Math.sin((f * 3 - ph) * TAU));
    c.strokeStyle = N > 0.2 ? rg([120, 210, 255], 0.35 + 0.5 * glow * N) : G([86, 132, 158]); c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(px + nx * 2.4, py + ny * 2.4, 1.6, 4.2, Math.atan2(uy, ux), 0, TAU); c.stroke();
  }
}
// a sled: a low cradle with skids (carried empty here; the rocket rides it on the ridge)
function sled(c, x, g, k, N, ang = 0) {
  const G = sh(N);
  at(c, x, g, () => {
    c.rotate(ang);
    box(c, -16 * k, -3 * k, 32 * k, 3 * k, G([62, 66, 74]));
    poly(c, [[-14 * k, -3 * k], [-10 * k, -9 * k], [10 * k, -9 * k], [14 * k, -3 * k]], G([214, 208, 196]));
    box(c, -10 * k, -10.5 * k, 20 * k, 1.6 * k, '#f06a2c');
    for (const s of [-1, 1]) box(c, s * 6 * k - 2.5 * k, -16 * k, 5 * k, 6 * k, G([150, 150, 146]));
  });
}
// squat capacitor drums that store the throw for each run, with a band that brightens as they charge
function drums(c, x0, g, n, N, t) {
  const G = sh(N);
  for (let i = 0; i < n; i++) {
    const x = x0 + i * 15, h = 22, ch = 0.5 + 0.5 * Math.sin(t * 0.7 + i);
    c.fillStyle = lin(c, x - 6, 0, x + 6, 0, [[0, G([232, 228, 220])], [0.5, G([206, 202, 194])], [1, G([140, 136, 130])]]); c.fillRect(x - 6, g - h, 12, h);
    c.fillStyle = G([188, 184, 176]); c.beginPath(); c.ellipse(x, g - h, 6, 2, 0, 0, TAU); c.fill();
    box(c, x - 6, g - h * 0.62, 12, 2.4, N > 0.2 ? rg([120, 210, 255], 0.4 + 0.5 * ch) : rg([80, 140, 170], 0.7 + 0.3 * ch));
  }
}

export const RAIL_BLD = {
  // ---- the Rail Gate (launch pad): where a rocket is laid on its sled and sent out along the track to the ridge
  gate: {
    w: L => 96 + Math.min(10, L) * 3, h: L => 64 + Math.min(10, L) * 4,
    draw(c, x, g, L, N, o) {
      const lv = Math.min(10, Math.max(1, L)), t = o.t || 0, G = sh(N), w = 120 + lv * 6, h = 46 + lv * 3;
      // apron and the track heading out of the shed toward the ridge (off to the right, rising)
      poly(c, [[x - w * 0.7, g + 2], [x + w * 0.85, g + 2], [x + w * 0.8, g - 3], [x - w * 0.66, g - 3]], G([186, 172, 150]));
      track(c, x + w * 0.27, g - 1, x + w * 0.62, g + 4, N, t, { step: 9 });          // (the stub out of the door: the main track runs off up the ridge)
      vault(c, x - w * 0.12, g, w * 0.78, h, N, { ribs: 7, door: 0.22, doorX: x - w * 0.12 + w * 0.78 * 0.5 - w * 0.78 * 0.22 });
      sled(c, x + w * 0.46, g + 2, 1.1, N, 0.14);
      drums(c, x - w * 0.62, g, Math.min(5, 1 + Math.floor(lv / 2)), N, t);
      // the control cab on stilts, looking up the track
      const cx = x + w * 0.2;
      for (const s of [-1, 1]) ln(c, [[cx + s * 7, g], [cx + s * 7, g - h * 1.05]], G([88, 92, 100]), 1.6);
      box(c, cx - 13, g - h * 1.3, 26, 12, G([226, 220, 208]));
      box(c, cx - 11, g - h * 1.3 + 3, 22, 5, N > 0.2 ? rg([255, 214, 150], 0.85) : G([86, 116, 132]));
      mast(c, cx + 8, g - h * 1.3, 18 + lv * 1.5, N);
      if (lv >= 4) lamp(c, x - w * 0.5, g - h * 0.95, 1.6, N);
    } },
  // ---- the Sled Yard (assembly): a tall rotunda where stages are stacked lying down, with a gantry crane over the spurs
  sled: {
    w: L => 104, h: L => 92 + Math.min(10, L) * 9,
    draw(c, x, g, L, N, o) {
      const lv = Math.min(10, Math.max(1, L)), t = o.t || 0, G = sh(N), R = 44 + lv * 3, hh = 40 + lv * 9;
      // spurs fanning out in front, with parked sleds on the longer ones
      for (let i = 0; i < Math.min(4, 1 + Math.floor(lv / 3)); i++) {
        const dx = (i - 1.5) * 26;
        track(c, x + dx * 0.4, g - 1, x + dx * 1.7, g + 6, N, t, { step: 10 });
      }
      // the drum of the rotunda, then its glass cap
      c.fillStyle = lin(c, x - R, 0, x + R, 0, [[0, G([226, 220, 206])], [0.45, G([240, 234, 222])], [1, G([150, 142, 128])]]);
      c.fillRect(x - R, g - hh, R * 2, hh);
      for (let i = 1; i < 6; i++) ln(c, [[x - R, g - hh * i / 6], [x + R, g - hh * i / 6]], 'rgba(90,80,66,.18)', 1);
      for (let i = -3; i <= 3; i++) ln(c, [[x + i * R / 3.5, g - hh], [x + i * R / 3.5, g]], 'rgba(90,80,66,.12)', 1);
      gdome(c, x, g - hh, R, { f: 4, N, seed: 9, solar: 0, mast: 0, annex: 0, walk: 0 });
      // the tall slot door, half open, with a stage inside lying in its cradle
      const dw = R * 0.5;
      box(c, x - dw / 2, g - hh * 0.92, dw, hh * 0.92, N > 0.2 ? lin(c, 0, g - hh, 0, g, [[0, rg([255, 214, 150], 0.4 * N)], [1, rg([120, 84, 50], 0.95)]]) : G([54, 56, 60]));
      box(c, x - dw * 0.42, g - hh * 0.3, dw * 0.84, hh * 0.12, G([232, 230, 224]));
      box(c, x - dw * 0.42, g - hh * 0.3 + hh * 0.05, dw * 0.84, 1.4, '#f06a2c');
      box(c, x - R, g - hh * 0.12, R * 2, 2.2, '#f06a2c');
      // the gantry crane: two legs on rails and a beam, its trolley drifting along
      const gw = R * 1.5, gh = hh * 0.62, gx = x + R * 0.9;
      lattice(c, gx, g, gh, 6, N, [104, 108, 116]); lattice(c, gx + gw * 0.5, g, gh, 6, N, [104, 108, 116]);
      box(c, gx - 4, g - gh - 4, gw * 0.5 + 8, 4, G([228, 172, 70]));
      const tx = gx + (0.5 + 0.5 * Math.sin(t * 0.25)) * gw * 0.42; box(c, tx - 3, g - gh - 1, 6, 4, G([70, 74, 82])); ln(c, [[tx, g - gh + 3], [tx, g - gh * 0.45]], G([60, 64, 70]), 0.8);
      lamp(c, gx + gw * 0.25, g - gh - 6, 1.4, N, [255, 90, 60]);
    } },
  // ---- the Mirror Array (observatory): a big tilted dish on a turntable plinth, more dishes as it grows
  scope: {
    w: L => 96, h: L => 82 + Math.min(10, L) * 3,
    draw(c, x, g, L, N, o) {
      const lv = Math.min(10, Math.max(1, L)), t = o.t || 0, G = sh(N);
      const dish = (dx, r, a) => {
        const px = x + dx, py = g - r * 1.05;
        poly(c, [[px - r * 0.42, g], [px - r * 0.18, py + r * 0.3], [px + r * 0.18, py + r * 0.3], [px + r * 0.42, g]], G([200, 192, 178]));
        at(c, px, py, () => {
          c.rotate(a);
          c.fillStyle = lin(c, -r, 0, r, 0, [[0, G([248, 244, 236])], [0.5, G([214, 220, 224])], [1, G([140, 146, 152])]]);
          c.beginPath(); c.ellipse(0, 0, r, r * 0.34, 0, 0, TAU); c.fill();
          c.fillStyle = N > 0.3 ? rg([120, 190, 255], 0.35) : G([170, 190, 204]); c.beginPath(); c.ellipse(0, -r * 0.03, r * 0.84, r * 0.25, 0, 0, TAU); c.fill();
          for (const s of [-1, 1]) ln(c, [[s * r * 0.7, -r * 0.05], [0, -r * 0.62]], G([96, 100, 108]), 1);
          box(c, -2, -r * 0.68, 4, 4, G([70, 74, 82]));
        });
      };
      // the drum-shaped control house with a glass band, then the dishes, biggest in the middle
      box(c, x - 46, g - 14, 92, 14, G([212, 204, 188])); box(c, x - 46, g - 10, 92, 3, N > 0.2 ? rg([255, 214, 150], 0.8) : G([110, 140, 156]));
      const sway = Math.sin(t * 0.05) * 0.06;
      if (lv >= 3) dish(-36, 16, -0.4 + sway);
      if (lv >= 6) dish(36, 18, -0.55 - sway);
      dish(0, 30 + lv * 1.6, -0.48 + sway);
      lamp(c, x, g - 70 - lv * 3, 1.3, N, [255, 90, 60]);
    } },
  // ---- the Roundhouse (launch complex): a half-ring of bays round a turntable, a track for every lifter
  works: {
    w: L => 110, h: L => 70,
    draw(c, x, g, L, N, o) {
      const lv = Math.min(10, Math.max(1, L)), t = o.t || 0, G = sh(N), n = Math.min(7, 3 + Math.floor(lv / 2));
      // the bays: a curved row of sheds, each with its own door
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, ang = Math.PI * (0.1 + 0.8 * f), bx = x - Math.cos(ang) * 78, by = g - Math.sin(ang) * 14 - 6;
        vault(c, bx, by, 26, 30 + Math.sin(ang) * 8, N, { ribs: 3, door: 0.5 });
      }
      // the turntable in front with tracks running out to each bay
      c.fillStyle = G([150, 140, 124]); c.beginPath(); c.ellipse(x, g + 8, 30, 7, 0, 0, TAU); c.fill();
      const spin = t * 0.1;
      track(c, x - 28 * Math.cos(spin), g + 8 - 3 * Math.sin(spin), x + 28 * Math.cos(spin), g + 8 + 3 * Math.sin(spin), N, t, { step: 9 });
      c.strokeStyle = G([96, 92, 86]); c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, g + 8, 30, 7, 0, 0, TAU); c.stroke();
      piperun(c, x + 60, x + 100, g, N, 2, 8);
      lamp(c, x - 86, g - 40, 1.4, N);
      lamp(c, x + 86, g - 40, 1.4, N);
    } },
};
