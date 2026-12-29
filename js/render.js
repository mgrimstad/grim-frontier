// Grim Frontier — canvas rendering: flight view (sky, clouds, smoke), orbit/system map, textured planets,
// rockets with fairings and plumes, effects, and the base panorama.
import { SYS, T as rename, BODIES, PARTS, HOME, LAUNCH_SITE, ROCKETS, PLOT_PLAN } from './data.js';
const VES = SYS === 'vesper';          // (Vesper: the same game on Vesper's worlds, with its own looks: see data.js)
import * as O from './orbit.js';
import * as V from './vessel.js';
import * as A from './art.js';
import * as LA from './launchers.js';
import * as A2 from './art2.js';
import * as K from '../dev/kit.js';
import { drawGeoSphere, depotLights, bayCassette, bayAt, drawTender, DEPOT_R, DEPOT_NECK } from './depot.js';
// the developer gallery shows the old art as 'v1': it switches the new art off while it draws
let legacyArt = false;
export function useLegacyArt(v) { legacyArt = !!v; }
import { sfx } from './audio.js';

// ---------------------------------------------------------------- view transform
// World is y-up. The screen is mirrored horizontally so that "east" (the way planets spin) is to the right
// when the local "up" points up the screen.
const T = { cx: 0, cy: 0, c: 1, s: 0, scale: 1, rot: 0, W: 1, H: 1 };
// oy: the map is centred a little lower than the canvas middle, so orbits clear the readouts along the top
export function setView(cx, cy, scale, rot, W, H, oy = 0) {
  T.cx = cx; T.cy = cy; T.scale = scale; T.rot = rot; T.c = Math.cos(rot); T.s = Math.sin(rot); T.W = W; T.H = H; T.oy = oy;
}
export function w2s(x, y) {
  const dx = x - T.cx, dy = y - T.cy;
  const rx = dx * T.c - dy * T.s, ry = dx * T.s + dy * T.c;
  return [T.W / 2 - rx * T.scale, T.H / 2 + T.oy - ry * T.scale];
}
export function s2w(sx, sy) {
  const rx = (T.W / 2 - sx) / T.scale, ry = (T.H / 2 + T.oy - sy) / T.scale;
  return [T.cx + rx * T.c + ry * T.s, T.cy - rx * T.s + ry * T.c];
}
// canvas rotation that turns "up the screen" into world angle a
export const viewScale = () => T.scale;          // (for tests: the view's zoom)
export function screenAngle(a) {
  const rx = Math.cos(a + T.rot), ry = Math.sin(a + T.rot);
  return Math.atan2(-rx, ry);
}
// screen-space direction of a world direction (unit vector in pixels)
function sdir(a) { return [-Math.cos(a + T.rot), -Math.sin(a + T.rot)]; }
export const view = T;

// ---------------------------------------------------------------- helpers
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = n => { let t = (n | 0) * 0x9E3779B1; t ^= t >>> 15; t = Math.imul(t, 0x85EBCA77); t ^= t >>> 13; t = Math.imul(t, 0xC2B2AE3D); t ^= t >>> 16; return (t >>> 0) / 4294967296; };
const mix = (a, b, t) => a + (b - a) * t;
const mixC = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export function fmtDist(m) {
  const a = Math.abs(m);
  if (!isFinite(m)) return '∞';
  if (a < 1e4) return `${Math.round(m)} m`;
  if (a < 1e7) return `${(m / 1e3).toFixed(a < 1e5 ? 1 : 0)} km`;
  if (a < 1e10) return `${(m / 1e6).toFixed(1)} Mm`;
  return `${(m / 1e9).toFixed(2)} Gm`;
}
const SKY = { terra: [62, 104, 150], aurelia: [176, 150, 100], rubra: [170, 120, 95], jovus: [150, 125, 95] };
// day zenith, day horizon, sunset horizon, night zenith, night horizon
const SKYDEF = {
  terra:   [[56, 102, 158], [164, 190, 214], [236, 144, 92], [5, 8, 16], [16, 26, 46]],      // (a softer, hazier blue than a postcard sky)
  aurelia: [[150, 128, 84], [222, 196, 140], [240, 170, 90], [14, 10, 6], [40, 30, 18]],
  rubra:   [[120, 92, 80], [214, 170, 130], [110, 150, 200], [8, 6, 6], [30, 20, 18]],
  jovus:   [[120, 100, 80], [200, 175, 140], [230, 150, 90], [8, 7, 6], [30, 26, 20]],
};
const GROUND = { terra: [[60, 72, 54], [26, 31, 25]], selene: [[96, 96, 96], [40, 40, 40]], rubra: [[120, 66, 46], [46, 24, 18]],
                 aurelia: [[120, 104, 70], [46, 40, 28]], ignis: [[82, 72, 62], [34, 30, 26]], jovus: [[110, 90, 60], [40, 34, 24]] };
// Vesper's skies and grounds, for the same roles: Solace's thin amber air over cold dunes, Nerea's wet teal haze,
// Umbra's pale frozen sky, Halcyon's cream (see the Vesper section of data.js)
if (VES) {
  Object.assign(SKY, { terra: [184, 146, 108], aurelia: [92, 156, 166], rubra: [176, 200, 218], jovus: [206, 186, 146] });
  Object.assign(SKYDEF, { terra: [[64, 70, 96], [214, 176, 130], [240, 128, 78], [5, 6, 12], [24, 20, 30]],
    aurelia: [[60, 110, 122], [176, 206, 206], [230, 160, 110], [4, 10, 14], [14, 30, 36]],
    rubra: [[108, 138, 170], [214, 226, 232], [150, 180, 230], [6, 8, 12], [22, 28, 40]],
    jovus: [[160, 140, 100], [230, 214, 180], [236, 170, 100], [8, 7, 6], [30, 26, 20]] });
  Object.assign(GROUND, { terra: [[150, 118, 86], [62, 48, 38]], selene: [[84, 92, 100], [34, 38, 44]], rubra: [[200, 214, 222], [70, 86, 100]],
    aurelia: [[40, 90, 100], [14, 34, 40]], ignis: [[48, 36, 32], [20, 16, 14]], jovus: [[200, 180, 140], [70, 62, 48]] });
}

// sun elevation at a world point above a body: +1 overhead, 0 horizon, -1 midnight
function sunElev(bodyId, wx, wy, UT) {
  const p = O.bodyAbs(bodyId, UT);
  const ux = wx - p.x, uy = wy - p.y, ul = Math.hypot(ux, uy) || 1;
  const sx = -wx, sy = -wy, sl = Math.hypot(sx, sy) || 1;
  return (ux * sx + uy * sy) / (ul * sl);
}

// ---------------------------------------------------------------- noise + procedural planet textures
function makeNoise(seed) {
  const r = mulberry(seed), P = new Uint8Array(512), G = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; G[i] = r(); }
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const v = (x, y) => G[P[(P[x & 255] + y) & 255]];
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
    return mix(mix(v(xi, yi), v(xi + 1, yi), u), mix(v(xi, yi + 1), v(xi + 1, yi + 1), u), w);
  };
  return (x, y, oct = 5) => { let a = 0, f = 1, amp = 0.5, n = 0; for (let i = 0; i < oct; i++) { a += amp * n2(x * f, y * f); n += amp; f *= 2.03; amp *= 0.5; } return a / n; };
}
const TEX = {}, SAMP = {};
// One colour function per world, sampled on a disc (u, v in -1..1). The base texture samples it once; close to the
// surface a sharp patch of just the visible region is sampled from the same function, so the ground never pixelates.
function samplerFor(id) {
  if (SAMP[id]) return SAMP[id];
  const nz = makeNoise(id.length * 131 + id.charCodeAt(0) * 7), nz2 = makeNoise(id.charCodeAt(1) * 53 + 11);
  const craters = [];
  if (id === 'selene' || id === 'ignis') { const r = mulberry(id.length * 17); for (let i = 0; i < 70; i++) craters.push([r() * 2 - 1, r() * 2 - 1, 0.015 + Math.pow(r(), 3) * 0.16]); }
  const spot = [0.42, -0.18];
  const col = (u, v, fine = 0) => {
    const rr = Math.hypot(u, v);
    let c;
    // the shapes (where land and sea are) always come from the same octaves, so a sharper patch never moves a coastline;
    // the extra octave of a close-up only adds texture on top
    const n = nz(u * 3 + 10, v * 3 + 10, 5), m = nz2(u * 7, v * 7, 4);
    const nf = fine ? nz(u * 3 + 10, v * 3 + 10, 5 + fine) - n : 0;
    let land = 0;
    if (VES) { c = vesperSurface(id, u, v, rr, n, m, nf, fine, nz, nz2, craters); land = c[3] || 0; }
    else if (id === 'terra') {
      // the space center stands on a continent: the launch site maps to (0, -1) on this disc, so the ground rises
      // gently there (the noise still draws the coastline, it just never puts the site in the sea)
      const ds = Math.hypot(u, v + 0.95);
      land = n + (m - 0.5) * 0.18 - 0.04 * smooth(0.7, 1, rr) + 0.26 * (1 - smooth(0.1, 0.42, ds));
      if (land > 0.53) {
        const h = smooth(0.53, 0.75, land + nf * 0.5), dry = nz2(u * 2 + 3, v * 2 - 2, 3 + fine);
        c = mixC(mixC([52, 84, 50], [126, 116, 74], smooth(0.45, 0.7, dry)), [150, 140, 120], h * 0.55);
        c = mixC(c, [190, 180, 140], smooth(0.545, 0.53, land) * 0.4);                 // soft beaches
      } else {
        const deep = smooth(0.53, 0.3, land);
        c = mixC([34, 92, 140], [10, 34, 70], deep);
        c = mixC(c, [60, 130, 150], smooth(0.5, 0.53, land) * 0.5);                    // shallows
        // open water is never one flat colour: faint swells and darker current lines, finer the closer you look
        if (fine) { const sw = nz2(u * 40 + 1, v * 40 - 3, 2 + fine); c = mixC(c, sw > 0.5 ? [70, 128, 168] : [8, 28, 58], Math.abs(sw - 0.5) * 0.35); }
      }
    } else if (id === 'selene' || id === 'ignis') {
      const base = id === 'selene' ? [150, 150, 152] : [104, 92, 80];
      const mare = smooth(0.5, 0.62, nz(u * 1.6 + 4, v * 1.6 - 2, 4));
      c = mixC(base, id === 'selene' ? [82, 84, 88] : [60, 50, 44], mare * 0.8);
      c = mixC(c, [0, 0, 0], (0.5 - m) * 0.25);
      for (const [cx2, cy2, cr] of craters) {
        if (Math.abs(u - cx2) > cr * 1.15 || Math.abs(v - cy2) > cr * 1.15) continue;
        const dd = Math.hypot(u - cx2, v - cy2) / cr;
        if (dd < 1.15) {
          const lit = ((u - cx2) * -0.7 + (v - cy2) * -0.7) / cr;
          c = dd < 0.85 ? mixC(c, [0, 0, 0], (0.18 - lit * 0.12) * smooth(0.85, 0.7, dd))
                        : mixC(c, [255, 255, 255], (0.16 + lit * 0.1) * smooth(1.15, 0.95, dd));
        }
      }
      if (id === 'ignis') c = mixC(c, [180, 120, 70], smooth(0.62, 0.8, m) * 0.4);
    } else if (id === 'rubra') {
      c = mixC([182, 98, 62], [92, 46, 34], smooth(0.48, 0.66, n));
      c = mixC(c, [210, 150, 110], smooth(0.6, 0.8, m) * 0.35);
      const can = Math.abs(nz2(u * 2.2 - 5, v * 2.2 + 1, 4) - 0.5);
      c = mixC(c, [60, 28, 20], smooth(0.016, 0.006, can) * 0.6);
    } else if (id === 'aurelia') {
      // (the swirl winds once round: a fraction of a turn left a seam where the angle jumps from +π to −π, a straight
      // line from the middle of the planet to its edge)
      const sw = rr * 9 + nz(u * 2.5, v * 2.5, 4) * 3.2 + Math.atan2(v, u);
      c = mixC([196, 170, 116], [238, 220, 170], (0.5 + 0.5 * Math.sin(sw)) * 0.8 + (m - 0.5) * 0.4);
    } else if (id === 'jovus') {
      const turb = nz(u * 4 + 2, v * 4 - 3, 5);
      c = mixC([158, 112, 76], [236, 214, 178], 0.5 + 0.5 * Math.sin(rr * 13 + turb * 2.6));
      c = mixC(c, [120, 80, 60], smooth(0.55, 0.7, nz2(u * 9, v * 9, 3)) * 0.35);
      const sd = Math.hypot((u - spot[0]) / 0.13, (v - spot[1]) / 0.08);
      if (sd < 1) c = mixC(c, [190, 92, 64], (1 - sd) * 0.9);
    } else c = [128, 128, 128];
    const limb = 1 - 0.38 * Math.pow(Math.min(1, rr), 3);
    return [c[0] * limb, c[1] * limb, c[2] * limb, land];
  };
  // (cloud shapes from fixed octaves too; a close-up only roughens their edges a little)
  const cloud = (u, v, fine = 0) => { const x = u * 4 + 50 + Math.sin(v * 3) * 0.6, y = v * 4 - 20, b = nz2(x, y, 5);
    return smooth(0.5, 0.75, fine ? b + (nz2(x, y, 5 + fine) - b) * 0.5 : b); };
  // (Vesper's worlds: Solace's sky is thin and Halcyon's bands carry their own; Nerea's storms are the clouds over its sea)
  const cloudV = VES ? (u, v, fine) => cloud(u, v, fine) * (id === 'terra' ? 0.35 : id === 'aurelia' ? 1 : 0) : cloud;
  return (SAMP[id] = { col, cloud: cloudV });
}
// Vesper's worlds, painted for the globe: same roles as Sol's (the ids), their own surfaces
function vesperSurface(id, u, v, rr, n, m, nf, fine, nz, nz2, craters) {
  let c, land = 0;
  if (id === 'terra') {            // Solace: amber dunes, dark rock shelves, white ice fields toward the poles, the domes' lights at the site
    const dune = 0.5 + 0.5 * Math.sin((u * 18 + nz(u * 2, v * 2, 3) * 6) + v * 4);
    c = mixC([168, 132, 96], [196, 162, 118], dune * 0.6 + (m - 0.5) * 0.5);
    c = mixC(c, [92, 74, 62], smooth(0.56, 0.7, n + nf * 0.4) * 0.8);
    const ice = smooth(0.62, 0.86, Math.abs(v) + (n - 0.5) * 0.35); c = mixC(c, [226, 232, 236], ice);
    land = 0.5 + 0.3 * (1 - smooth(0.05, 0.25, Math.hypot(u, v + 0.95)));          // (lights only round the domes)
  } else if (id === 'selene') {    // Lantern: dark blue-grey, frost in the craters
    c = mixC([96, 104, 112], [58, 64, 72], smooth(0.5, 0.62, nz(u * 1.6 + 4, v * 1.6 - 2, 4)) * 0.8);
    for (const [cx2, cy2, cr] of craters) { if (Math.abs(u - cx2) > cr * 1.15 || Math.abs(v - cy2) > cr * 1.15) continue; const dd = Math.hypot(u - cx2, v - cy2) / cr;
      if (dd < 0.85) c = mixC(c, [210, 222, 230], 0.35 * smooth(0.85, 0.3, dd)); else if (dd < 1.15) c = mixC(c, [255, 255, 255], 0.14 * smooth(1.15, 0.95, dd)); }
  } else if (id === 'ignis') {     // Fornax: black crust split by glowing seams
    c = mixC([52, 40, 36], [30, 24, 22], smooth(0.4, 0.7, n));
    const seam = Math.abs(nz2(u * 3 + 2, v * 3 - 1, 4) - 0.5), seam2 = Math.abs(nz(u * 6 - 3, v * 6 + 5, 3) - 0.5);
    c = mixC(c, [255, 132, 48], smooth(0.035, 0.008, seam) * 0.95); c = mixC(c, [220, 90, 40], smooth(0.02, 0.005, seam2) * 0.6);
    c = mixC(c, [120, 60, 40], smooth(0.62, 0.8, m) * 0.35);
  } else if (id === 'aurelia') {   // Nerea: a deep teal ocean, shallows over drowned shelves, swirling storm bands
    c = mixC([18, 70, 88], [8, 38, 56], smooth(0.45, 0.65, n));
    c = mixC(c, [52, 132, 140], smooth(0.62, 0.72, n + (m - 0.5) * 0.3) * 0.6);
    const sw = rr * 7 + nz(u * 2.2, v * 2.2, 4) * 3 + Math.atan2(v, u);
    c = mixC(c, [228, 236, 238], smooth(0.55, 0.9, 0.5 + 0.5 * Math.sin(sw)) * 0.35);
  } else if (id === 'rubra') {     // Umbra: white plains, blue ice cliffs, crevasse lines
    c = mixC([214, 224, 230], [168, 190, 206], smooth(0.45, 0.68, n));
    c = mixC(c, [110, 150, 186], smooth(0.62, 0.78, m) * 0.45);
    const cr = Math.abs(nz2(u * 2.6 - 5, v * 2.6 + 1, 4) - 0.5); c = mixC(c, [70, 100, 140], smooth(0.016, 0.005, cr) * 0.7);
  } else if (id === 'jovus') {     // Halcyon: cream and gold bands, soft and wide
    const turb = nz(u * 3 + 2, v * 3 - 3, 5);
    c = mixC([196, 168, 120], [242, 230, 204], 0.5 + 0.5 * Math.sin(v * 16 + turb * 2.2));
    c = mixC(c, [168, 136, 92], smooth(0.58, 0.72, nz2(u * 8, v * 8, 3)) * 0.3);
  } else c = [128, 128, 128];
  return [c[0], c[1], c[2], land];
}
// build the planet textures in the background after start-up, one world at a time, so the first look at a planet
// never stalls a frame
export function prewarmTextures() {
  const ids = ['terra', 'selene', 'rubra', 'aurelia', 'ignis', 'jovus'];
  const next = () => { const id = ids.shift(); if (!id) return; const t = performance.now(); texFor(id); App_texMs[id] = Math.round(performance.now() - t); setTimeout(next, 120); };
  setTimeout(next, 600);
}
export const App_texMs = {};
function texFor(id) {
  if (TEX[id]) return TEX[id];
  const N = id === 'terra' ? 1024 : id === 'jovus' ? 512 : 384, c = N / 2;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'), img = g.createImageData(N, N), d = img.data, S = samplerFor(id);
  let lights = null, ld = null, clouds = null, cd = null;
  if (id === 'terra') { lights = g.createImageData(N, N); ld = lights.data; clouds = g.createImageData(N, N); cd = clouds.data; }
  if (VES && id === 'aurelia') { clouds = g.createImageData(N, N); cd = clouds.data; }      // (Nerea's storms over its sea)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x - c) / c, v = (y - c) / c, rr = Math.hypot(u, v), i = (y * N + x) * 4;
    if (rr > 1.06) { d[i + 3] = 0; continue; }
    const col = S.col(u, v);
    d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    if (ld && col[3] > 0.53) { const h = smooth(0.53, 0.75, col[3]); if (hash(x * 7919 + y * 104729) < 0.06 * (1 - h)) { ld[i] = 255; ld[i + 1] = 200; ld[i + 2] = 120; ld[i + 3] = 120 + hash(x + y * 31) * 135; } }
    if (cd) { cd[i] = 250; cd[i + 1] = 252; cd[i + 2] = 255; cd[i + 3] = S.cloud(u, v) * 235; }
  }
  g.putImageData(img, 0, 0);
  const out = { cv, N };
  const toCanvas = im => { const k = document.createElement('canvas'); k.width = k.height = N; k.getContext('2d').putImageData(im, 0, 0); return k; };
  if (lights) out.lights = toCanvas(lights);
  if (clouds) out.clouds = toCanvas(clouds);
  TEX[id] = out;
  return out;
}
// A sharp patch of the visible part of a world (and of its cloud layer), re-sampled only when the view has moved on.
// a planet seen whole spins on a visual clock: at high time warp its real turn per frame is so large the surface
// strobes (city lights flashing on and off); instead it turns at a steady, visible pace and eases back when time slows
const VROT = {};
function visRot(id, UT) {
  const real = O.rotAngle(id, UT), now = performance.now(), b = BODIES[id], s = VROT[id];
  if (!s || now - s.at > 1000 || !b.rot) { VROT[id] = { a: real, at: now }; return real; }
  const dt = Math.min(0.1, (now - s.at) / 1000); if (dt <= 0) return s.a;
  s.at = now;
  const spin = O.TAU / b.rot * (sc_rate || 1), CAP = 0.35;
  if (spin > CAP) { s.a += CAP * dt; return s.a; }
  // time has slowed: back to the real turn at once, behind a short fade (gliding round to it spun the planet under a
  // station for seconds, which a player found ugly)
  const d = ((real - s.a) % O.TAU + O.TAU) % O.TAU;
  if (d > 0.01 && O.TAU - d > 0.01) visSnap = true;
  s.a = real;
  return s.a;
}
let visSnap = false;
export function takeVisSnap() { const v = visSnap; visSnap = false; return v; }
const PATCH = {};
function surfacePatch(id, layer, u0, v0, u1, v1, res) {
  const key = id + layer, P = PATCH[key], now = performance.now();
  const span = Math.max(u1 - u0, v1 - v0);
  const covers = P && P.u0 <= u0 && P.v0 <= v0 && P.u1 >= u1 && P.v1 >= v1;
  if (covers && P.span < span * 2.2) return P;
  // a patch that still covers the view but is a little coarse can wait a moment; one that does not cover the view,
  // or is far too coarse (left over from another zoom level, like the map), is never drawn: resample now
  if (covers && P.span < span * 8 && now - P.at < 250) return P;
  // pad the region so small moves stay inside it
  const pad = span * 0.25; u0 -= pad; v0 -= pad; u1 += pad; v1 += pad;
  const W = Math.max(8, Math.min(320, Math.round(res * (u1 - u0) / Math.max(u1 - u0, v1 - v0)))), H = Math.max(8, Math.min(320, Math.round(res * (v1 - v0) / Math.max(u1 - u0, v1 - v0))));
  const cv = P && P.cv.width === W && P.cv.height === H ? P.cv : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = cv.getContext('2d'), img = g.createImageData(W, H), d = img.data, S = samplerFor(id);
  const fine = span < 0.08 ? 2 : 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = u0 + (u1 - u0) * (x + 0.5) / W, v = v0 + (v1 - v0) * (y + 0.5) / H, i = (y * W + x) * 4;
    if (layer === 'clouds') { d[i] = 250; d[i + 1] = 252; d[i + 2] = 255; d[i + 3] = S.cloud(u, v, fine) * 235; }
    else { const c = S.col(u, v, fine); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
  }
  g.putImageData(img, 0, 0);
  return (PATCH[key] = { cv, u0, v0, u1, v1, span: Math.max(u1 - u0, v1 - v0), at: now, layer, id, fine });
}
// The quick patch above is soft when the planet fills the screen (a climb, orbit insertion). A sharper version, with
// 2.4x the samples and one more octave of detail, is built a few rows per frame within a small time budget (so it never
// stutters) and swapped in when done.
function refinePatch(P, budgetMs) {
  if (!P || P.hi) return;
  const t0 = performance.now(), S = samplerFor(P.id);
  if (!P.job) {
    const W2 = Math.round(P.cv.width * 2.4), H2 = Math.round(P.cv.height * 2.4), c2 = Object.assign(document.createElement('canvas'), { width: W2, height: H2 });
    P.job = { c2, W2, H2, y: 0, img: c2.getContext('2d').createImageData(W2, H2) };
  }
  const J = P.job, d = J.img.data, fine = P.fine + 1, clouds = P.layer === 'clouds';
  while (J.y < J.H2 && performance.now() - t0 < budgetMs) {
    const y = J.y++, v = P.v0 + (P.v1 - P.v0) * (y + 0.5) / J.H2;
    for (let x = 0; x < J.W2; x++) {
      const u = P.u0 + (P.u1 - P.u0) * (x + 0.5) / J.W2, i = (y * J.W2 + x) * 4;
      if (clouds) { d[i] = 250; d[i + 1] = 252; d[i + 2] = 255; d[i + 3] = S.cloud(u, v, fine) * 235; }
      else { const c = S.col(u, v, fine); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
    }
  }
  if (J.y >= J.H2) { J.c2.getContext('2d').putImageData(J.img, 0, 0); P.cv = J.c2; P.job = null; P.hi = true; }
}

// ---------------------------------------------------------------- stars
let starCanvas = null, starKey = '', starDrift = 0, starDriftAt = 0, starDriftOn = 0;     // (drift: px of sideways star movement)
function stars(ctx, W, H, dpr, alpha) {
  const key = `${W}x${H}x${dpr}`;
  if (key !== starKey) {
    starKey = key; starCanvas = document.createElement('canvas');
    starCanvas.width = W * dpr; starCanvas.height = H * dpr;
    const g = starCanvas.getContext('2d'), r = mulberry(42);
    for (let i = 0; i < 220; i++) {
      const a = 0.06 + Math.pow(r(), 2.2) * 0.6, x = r() * starCanvas.width, y = r() * starCanvas.height;
      const warm = r();
      g.fillStyle = warm < 0.15 ? `rgba(255,220,190,${a})` : warm > 0.85 ? `rgba(200,215,255,${a})` : `rgba(255,255,255,${a})`;
      const s = (r() < 0.93 ? 1 : 1.7) * dpr; g.fillRect(x, y, s, s);
    }
    // a faint band of the galaxy
    const gr = g.createLinearGradient(0, starCanvas.height * 0.2, starCanvas.width, starCanvas.height * 0.8);
    gr.addColorStop(0, 'rgba(120,130,170,0)'); gr.addColorStop(0.5, 'rgba(120,130,170,0.05)'); gr.addColorStop(1, 'rgba(120,130,170,0)');
    g.fillStyle = gr; g.fillRect(0, 0, starCanvas.width, starCanvas.height);
  }
  if (alpha <= 0.01) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha;
  // drifting: the field slides sideways and wraps round, with a very slight arc as if turning about the pole
  const cw = starCanvas.width, ox = ((starDrift * dpr) % cw + cw) % cw;
  if (ox < 0.5) ctx.drawImage(starCanvas, 0, 0);
  else { const oy = Math.sin(starDrift / 900) * 6 * dpr; ctx.drawImage(starCanvas, ox, oy); ctx.drawImage(starCanvas, ox - cw, oy); if (Math.abs(oy) > 0.5) { ctx.drawImage(starCanvas, ox, oy - starCanvas.height * Math.sign(oy)); ctx.drawImage(starCanvas, ox - cw, oy - starCanvas.height * Math.sign(oy)); } }
  ctx.restore();
}

// ---------------------------------------------------------------- sky (close to a world with air)
// Returns {id, a (how much sky), day, elev} for the camera, or null in space.
// while the climb's close-up pulls back into the map, the camera's centre slides toward the planet's middle: the sky
// (and the launch site's scenery) then go by the rocket's own height, and the sky fades out as the view widens
let skyAnchor = null, fadeCv = null;
function fadeLayer(w, h) { if (!fadeCv) fadeCv = document.createElement('canvas'); if (fadeCv.width !== w || fadeCv.height !== h) { fadeCv.width = w; fadeCv.height = h; } return fadeCv; }
export function setSkyAnchor(a) { skyAnchor = a; }
function skyState(UT) {
  const [cwx, cwy] = skyAnchor ? [skyAnchor.x, skyAnchor.y] : s2w(T.W / 2, T.H / 2);
  for (const id in SKYDEF) {
    const b = BODIES[id], p = O.bodyAbs(id, UT);
    const alt = Math.hypot(cwx - p.x, cwy - p.y) - b.R;
    if (alt < b.atm.h * 1.3 && b.R * T.scale > 300) {
      const a = Math.pow(Math.max(0, 1 - alt / (b.atm.h * 1.05)), 1.4) * (skyAnchor ? 1 - skyAnchor.f : 1);
      const elev = sunElev(id, cwx, cwy, UT);
      return { id, a, alt, elev, day: smooth(-0.22, 0.18, elev), dusk: Math.max(0, 1 - Math.abs(elev) / 0.3), p };
    }
  }
  return null;
}
function drawSky(ctx, W, H, dpr, sky, UT) {
  skySunAt = skyMoonAt = null;          // (set again below only if they are in this sky this frame)
  ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, W, H);
  if (!sky) { stars(ctx, W, H, dpr, 1); return; }
  const C = SKYDEF[sky.id], { a, day, dusk } = sky;
  const zen = mixC(C[3], C[0], day), hor = mixC(mixC(C[4], C[1], day), C[2], dusk * 0.75);
  const moonUp = sky.id === HOME;
  // gradient from overhead down to the horizon
  const [gx, gy] = w2s(sky.p.x, sky.p.y);
  let ux = W / 2 - gx, uy = H / 2 - gy; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  const b = BODIES[sky.id], horDist = (ul - b.R * T.scale);   // px from screen centre down to the horizon
  const hx = W / 2 - ux * horDist, hy = H / 2 - uy * horDist;
  const span = Math.max(H * 0.9, 200);
  const g = ctx.createLinearGradient(hx + ux * span, hy + uy * span, hx, hy);
  g.addColorStop(0, rgba(zen, a)); g.addColorStop(0.7, rgba(mixC(zen, hor, 0.6), a)); g.addColorStop(1, rgba(hor, a));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  stars(ctx, W, H, dpr, Math.max(0, 1 - a * (0.25 + day * 0.75)) * (1 - day * a));
  // the sun, when it is up
  if (sky.elev > -0.12 && a > 0.05) {
    // placed by its height above the horizon and its side, the way the launch site's landscape places it, so the one sun
    // stays put as the rocket climbs out of the landscape (it used to slide up toward the middle of the screen: a low
    // sun is far away and doesn't rise because you do)
    const sd = Math.atan2(-T.cy, -T.cx), [dx, dy] = sdir(sd), rx = -uy, ry = ux;           // (right, with up = (ux, uy))
    const h = Math.max(-1, Math.min(1, dx * rx + dy * ry)), gS = H * 0.74, down = gS - Math.max(-0.1, sky.elev) * gS * 0.9 - H / 2;
    const px = W / 2 + rx * W * 0.45 * h - ux * down, py = H / 2 + ry * W * 0.45 * h - uy * down;
    skySunAt = { x: px, y: py };
    const sg = ctx.createRadialGradient(px, py, 0, px, py, 140);
    const warm = mixC([255, 250, 235], [255, 170, 90], dusk), sa = a * (1 - siteF);
    sg.addColorStop(0, rgba(warm, 0.9 * sa)); sg.addColorStop(0.08, rgba(warm, 0.55 * sa)); sg.addColorStop(1, rgba(warm, 0));
    if (siteF <= 0.001) { ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(px, py, 140, 0, O.TAU); ctx.fill(); }      // (the landscape draws the one sun while it shows)
  }
  // Selene, where it really is (seen from the middle of the screen), when it is above the horizon
  if (moonUp && a > 0.05) {
    const m = O.bodyAbs('selene', UT), up = Math.atan2(T.cy - sky.p.y, T.cx - sky.p.x), ma = Math.atan2(m.y - T.cy, m.x - T.cx);
    if (Math.cos(ma - up) > 0.02) {
      const [dx, dy] = sdir(ma), [sdx, sdy] = sdir(Math.atan2(-T.cy, -T.cx)), R0 = Math.min(W, H) * 0.42;
      const lit = (1 - Math.cos(ma - Math.atan2(-T.cy, -T.cx))) / 2;
      ctx.globalAlpha = Math.min(1, a * 1.2) * (1 - siteF);
      skyMoonAt = { x: W / 2 + dx * R0, y: Math.max(118, H / 2 + dy * R0) };
      if (siteF <= 0.001) skyMoon(ctx, skyMoonAt.x, skyMoonAt.y, 9, lit, sdx, sdy, day);     // kept clear of the telemetry (and drawn by the landscape while it shows)
      ctx.globalAlpha = 1;
    }
  }
}

// ---------------------------------------------------------------- clouds (body-fixed, so you fly through them)
// cumulus sprites: soft lumpy tops lit from above, a flat greyer base, feathered edges; one per shape and light key
const cloudCache = new Map();
// clouds: each shape is a density field (layered noise inside a cumulus envelope: billowed top, flat base, ragged
// edges) lit by marching toward the sun, so tops glow and the undersides and inner folds fall into shade. The two
// masks are made once per shape; colouring them for the time of day is a cheap tint.
const cloudMasks = new Map();
function cloudMask(variant) {
  let m = cloudMasks.get(variant); if (m) return m;
  const W = 256, H = 150, base = 118, r = mulberry(1000 + variant * 77);
  // value noise with a few octaves
  const G = 32, grid = new Float32Array(G * G); for (let i = 0; i < grid.length; i++) grid[i] = r();
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const g = (a, b) => grid[((b & (G - 1)) * G) + (a & (G - 1))];
    const a0 = g(xi, yi) + (g(xi + 1, yi) - g(xi, yi)) * sx, a1 = g(xi, yi + 1) + (g(xi + 1, yi + 1) - g(xi, yi + 1)) * sx; return a0 + (a1 - a0) * sy; };
  const fbm = (x, y) => { let v = 0, a = 0.5, f = 1; for (let o = 0; o < 5; o++) { v += vn(x * f, y * f) * a; a *= 0.5; f *= 2.03; } return v; };
  const kind = variant % 3;          // 0 heaped cumulus, 1 a long flat bank, 2 a taller tower
  const topH = kind === 1 ? 46 : kind === 2 ? 104 : 80, ox = r() * 20, oy = r() * 20;
  // the outline of the top: a dome broken into a few rounded heads
  const heads = []; const nh = kind === 1 ? 6 : 3 + Math.floor(r() * 3);
  for (let i = 0; i < nh; i++) heads.push({ u: 0.18 + 0.64 * (i + r() * 0.8) / nh, h: 0.55 + r() * 0.45, w: 0.1 + r() * 0.1 });
  const top = u => { let t = 0; for (const k of heads) t = Math.max(t, k.h * Math.sqrt(Math.max(0, 1 - ((u - k.u) / (k.w * 1.6)) ** 2))); return t * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.35; };
  const den = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, hgt = (base - y) / topH, n = fbm(x / 26 + ox, y / 22 + oy);
    const tp = top(u) * (0.8 + 0.4 * n);
    let d = (tp - hgt) * 4 + (n - 0.5) * 2.2;
    if (hgt < 0) d -= (-hgt) * (14 + n * 14);          // the flat base, a little ragged
    const edge = Math.min(u, 1 - u); d -= Math.max(0, 0.1 - edge) * 22;
    den[y * W + x] = Math.max(0, Math.min(1, d));
  }
  // light from the upper left: optical depth along a short march toward the sun
  const lit = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (den[i] <= 0) continue;
    let tau = 0;
    for (let s = 1; s <= 7; s++) { const xx = x - s * 3, yy = y - s * 4; if (xx < 0 || yy < 0) break; tau += den[yy * W + xx]; }
    lit[i] = Math.min(1, Math.exp(-tau * 0.32) * (0.6 + 0.55 * Math.max(0, Math.min(1, (base - y) / topH))));
  }
  const mk = f => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H);
    for (let i = 0; i < W * H; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = Math.round(f(i) * 255); }
    g.putImageData(im, 0, 0); return c; };
  m = { body: mk(i => Math.min(1, den[i] * 1.3)), light: mk(i => Math.min(1, den[i] * 1.3) * lit[i]), W, H };
  cloudMasks.set(variant, m); return m;
}
function cloudSprite(variant, lit, shade) {
  const key = `${variant}|${lit}|${shade}`;
  let c = cloudCache.get(key);
  if (c) return c;
  if (cloudCache.size > 120) cloudCache.clear();
  const M = cloudMask(variant);
  c = document.createElement('canvas'); c.width = M.W; c.height = M.H;
  const g = c.getContext('2d');
  const tint = (mask, col, a) => { const t = document.createElement('canvas'); t.width = M.W; t.height = M.H; const tg = t.getContext('2d');
    tg.drawImage(mask, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = `rgb(${col})`; tg.fillRect(0, 0, M.W, M.H); g.globalAlpha = a; g.drawImage(t, 0, 0); g.globalAlpha = 1; };
  tint(M.body, shade, 1);
  tint(M.light, lit, 1);
  cloudCache.set(key, c);
  return c;
}
// a tileable strip of cloud texture for the upper deck: lumpy billows along the top, a ragged base, lighter on top and
// shaded underneath; cached by its light
const deckCache = new Map();
function deckTexture(lit, shade) {
  const key = lit + '|' + shade; if (deckCache.has(key)) return deckCache.get(key);
  const W = 512, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 170; i++) {
    const x = hash(i * 3 + 1) * W, yy = H * (0.25 + hash(i * 5 + 2) * 0.6), r = 10 + hash(i * 7 + 3) * 26;
    const col = pass ? lit : shade, oy = pass ? -r * 0.25 : r * 0.2;
    for (const dx of [-W, 0, W]) { const gr = g.createRadialGradient(x + dx, yy + oy, 0, x + dx, yy + oy, r);
      gr.addColorStop(0, `rgba(${col},${pass ? 0.5 : 0.35})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x + dx - r, yy + oy - r, 2 * r, 2 * r); }
  }
  // feathered top and bottom, so the layer never shows a hard edge
  g.globalCompositeOperation = 'destination-in'; const fm = g.createLinearGradient(0, 0, 0, H);
  fm.addColorStop(0, 'rgba(0,0,0,0)'); fm.addColorStop(0.25, 'rgba(0,0,0,1)'); fm.addColorStop(0.75, 'rgba(0,0,0,1)'); fm.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fm; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  deckCache.set(key, c); if (deckCache.size > 40) deckCache.delete(deckCache.keys().next().value);
  return c;
}
const deckFog = new Map();          // each cloud layer's fog as the camera passes through it, eased in real time (see deck)
function drawClouds(ctx, UT, sky, front) {
  if (!sky || sky.id !== 'terra' || T.scale < 0.0015 || siteF > 0.98) return;
  // (clouds ride the wind: the whole field drifts slowly east, so what lies over the pad changes from launch to launch)
  const b = BODIES.terra, p = sky.p, ra = O.rotAngle('terra', UT) + ((UT * 9) % (b.R * O.TAU)) / b.R;
  const [wx, wy] = s2w(T.W / 2, T.H / 2);
  const phc = Math.atan2(wy - p.y, wx - p.x);
  const diag = Math.hypot(T.W, T.H) / T.scale;
  const step = 2600 / b.R;
  const span = Math.min(0.6, diag / b.R * 0.75 + step * 2);
  const i0 = Math.floor((phc - ra - span) / step), i1 = Math.ceil((phc - ra + span) / step);
  if (i1 - i0 > 400) return;
  const { day, dusk } = sky;
  const q = v => Math.round(v * 8) / 8;                                   // quantised light, so the sprites cache
  const dq = q(day), kq = q(dusk);
  const lit = mixC(mixC([70, 80, 104], [252, 252, 255], dq), [255, 200, 156], kq * 0.6).join(',');
  const shade = mixC(mixC([34, 40, 56], [178, 190, 208], dq), [156, 116, 124], kq * 0.5).join(',');
  // the weather over the site sets how much cloud there is (and how dark it is), low and high
  const wxn = weatherNow(), cov = wxn.cloud, wet = wxn.rain || 0;
  const litW = mixC(lit.split(',').map(Number), [118, 124, 136], q(Math.min(0.7, wet * 0.6 + smooth(0.6, 1, cov) * 0.25))).map(Math.round).join(',');
  const shW = mixC(shade.split(',').map(Number), [44, 48, 58], q(Math.min(0.7, wet * 0.6 + smooth(0.6, 1, cov) * 0.3))).map(Math.round).join(',');
  // the upper deck: one continuous layer of cloud, not separate puffs. Thin cirrus on a fair day, a thick grey stratus
  // deck (the top of the storm) when it rains. From below it is a soft, textured ceiling; climbing into it the view goes
  // to fog with streamers racing past; above, it lies below as a cloud floor. Drawn in the local frame (flat up close)
  // a continuous layer of cloud between heights hb and hb + thick (soft textured underside, fog inside, a floor above)
  const ux = Math.cos(phc), uy = Math.sin(phc), rc = Math.hypot(wx - p.x, wy - p.y), hc = rc - b.R;       // the view's centre: its height
  const deck = (hb, thick, dens, fade, seedOff) => {
    if (fade <= 0 || dens <= 0.01) return;
    const [bx, by] = w2s(p.x + ux * (b.R + hb), p.y + uy * (b.R + hb)), [tx2, ty2] = w2s(p.x + ux * (b.R + hb + thick), p.y + uy * (b.R + hb + thick));
    let upx = tx2 - bx, upy = ty2 - by; const thPx = Math.hypot(upx, upy); upx /= thPx || 1; upy /= thPx || 1;
    const inside = hc > hb && hc < hb + thick, D = Math.hypot(T.W, T.H) + thPx * 0.6;
    const dist = (T.W / 2 - bx) * upx + (T.H / 2 - by) * upy;
    // inside the layer the fog comes and goes over about a quarter of a second of real time, not with the height alone:
    // under time warp a craft crosses the layer's soft edge in a frame and the whole sky flashed grey and back
    let ease = 1, fogD = 0;
    if (front) {
      const now = performance.now(), st = deckFog.get(seedOff) || { e: 0, d: 0, t: now }, dt = Math.min(0.1, Math.max(0, (now - st.t) / 1000));
      if (inside) st.d = Math.min(1, Math.min(hc - hb, hb + thick - hc) / (thick * 0.25));
      st.e += ((inside ? 1 : 0) - st.e) * Math.min(1, dt / 0.22); st.t = now; deckFog.set(seedOff, st);
      if (!inside && Math.abs(hc - hb - thick / 2) > thick * 3) st.e = 0;      // (far from the layer: nothing left to fade)
      ease = st.e; fogD = st.d;
    }
    if (!(front ? ease > 0.01 : (dist > -D && dist < thPx + D))) return;
    const tex = deckTexture(litW, shW), tileM = 5200, tw = tileM * T.scale, off = ((O.wrapPi(phc - ra) * b.R * T.scale + seedOff * tw) % tw + tw) % tw;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(upy, upx) + Math.PI / 2);
    const a0 = dens * fade * (front ? 0.55 * ease : 1), g = ctx.createLinearGradient(0, 0, 0, -thPx), lc = litW, sc = shW;
    g.addColorStop(0, `rgba(${sc},0)`); g.addColorStop(0.12, `rgba(${sc},${0.55 * a0})`); g.addColorStop(0.45, `rgba(${lc},${0.62 * a0})`); g.addColorStop(0.85, `rgba(${lc},${0.4 * a0})`); g.addColorStop(1, `rgba(${lc},0)`);
    const x0 = -D * 1.2, x1 = D * 1.2;
    ctx.fillStyle = g; ctx.fillRect(x0, -thPx, x1 - x0, thPx);
    if (thPx > 2) { ctx.globalAlpha = Math.min(1, a0 * 1.1); const th2 = Math.max(thPx * 1.35, 8);
      for (let x = x0 - ((x0 + off) % tw + tw) % tw - tw; x < x1; x += tw) ctx.drawImage(tex, x, -thPx - th2 * 0.12, tw, th2); ctx.globalAlpha = 1; }
    ctx.restore();
    if (front) { ctx.globalAlpha = 1; ctx.fillStyle = `rgba(${lc},${0.32 * dens * fogD * ease * fade})`; ctx.fillRect(0, 0, T.W, T.H); }
    ctx.globalAlpha = 1;
  };
  // the upper deck: thin cirrus on a fair day, a thick grey stratus deck (the top of the storm) when it rains
  deck(9500 + (1 - cov) * 600, wet > 0.2 ? 2600 + wet * 900 : 700 + smooth(0.3, 1, cov) * 1500, Math.min(0.95, 0.16 + 0.62 * smooth(0.3, 0.9, cov) + 0.2 * wet), 1 - smooth(26e3, 48e3, sky.alt), 0);
  // the low layer: broken stratocumulus at a couple of km when the sky is fairly cloudy, a solid grey deck in rain (one
  // continuous layer like the one above it, never separate puffs)
  deck(1300 + (1 - cov) * 700 - wet * 400, 500 + cov * 900 + wet * 700, Math.min(0.9, smooth(0.35, 0.95, cov) * 0.7 + wet * 0.3), 1 - smooth(18e3, 40e3, sky.alt), 0.37);
  ctx.globalAlpha = 1;
}
// inside or right next to a cloud: puffs on a grid in the cloud's own frame, denser toward its middle
function cloudWisps(ctx, i, b, p, ang, alt, wid, ht, wx, wy, fade, day) {
  if (!puffW) { puffW = puffSprite(false); puffF = puffSprite(true); puffD = puffSprite('dark'); }
  const rc = Math.hypot(wx - p.x, wy - p.y), ac = Math.atan2(wy - p.y, wx - p.x);
  const uC = O.wrapPi(ac - ang) * (b.R + alt), hC = rc - (b.R + alt);
  const e = Math.max(T.W, T.H) / T.scale * 0.75, G = Math.max(45, e / 6);
  const hMid = ht * 0.25, hR = ht * 0.62, uR = wid / 2;
  const ux = Math.cos(ang), uy = Math.sin(ang), tx = -uy, ty = ux;
  const gu0 = Math.floor((uC - e) / G), gu1 = Math.ceil((uC + e) / G), gh0 = Math.floor((hC - e) / G), gh1 = Math.ceil((hC + e) / G);
  if ((gu1 - gu0) * (gh1 - gh0) > 900) return;
  for (let gu = gu0; gu <= gu1; gu++) for (let gh = gh0; gh <= gh1; gh++) {
    const hs = hash(i * 7919 + gu * 131 + gh * 977);
    const u = (gu + hash(gu * 17 + gh * 3 + i)) * G, h = (gh + hash(gh * 29 + gu * 7 + i)) * G;
    const q = (u / uR) * (u / uR) + ((h - hMid) / hR) * ((h - hMid) / hR);
    if (q > 1 || hs > 0.75 * (1 - q * 0.6)) continue;
    const rad = G * (0.7 + hash(gu * 5 + gh * 11 + i * 3) * 0.9) * (1 - q * 0.35);
    const wxp = p.x + ux * (b.R + alt + h) + tx * u, wyp = p.y + uy * (b.R + alt + h) + ty * u;
    const [x, y] = w2s(wxp, wyp), rp = rad * T.scale;
    if (x < -rp || x > T.W + rp || y < -rp || y > T.H + rp) continue;
    const a = fade * (0.32 + 0.28 * (1 - q));
    ctx.globalAlpha = a * (0.4 + 0.6 * day); ctx.drawImage(puffW, x - rp, y - rp * 0.8, rp * 2, rp * 1.6);
    if (day < 0.9) { ctx.globalAlpha = a * (1 - day) * 0.7; ctx.drawImage(puffD, x - rp, y - rp * 0.8, rp * 2, rp * 1.6); }
  }
}

// ---------------------------------------------------------------- bodies
function drawBody(ctx, id, UT, hits, showLabel, sky) {
  const b = BODIES[id], p = O.bodyAbs(id, UT);
  const [sx, sy] = w2s(p.x, p.y);
  if (showLabel && b.parent && b.parent !== 'sol') { const pp = O.bodyAbs(b.parent, UT), [qx, qy] = w2s(pp.x, pp.y); if (Math.hypot(sx - qx, sy - qy) < 26) showLabel = false; }
  const rpx = b.R * T.scale;
  const margin = rpx + (b.atm ? b.atm.h * T.scale * 1.5 : 0) + 20;
  hits.push({ type: 'body', id, sx, sy, r: Math.max(rpx, 14) });
  if (b.kind === 'star') {
    if (sx < -400 || sx > T.W + 400 || sy < -400 || sy > T.H + 400) return;
    const core = Math.max(rpx, 3.5);
    for (const [R, a] of [[core * 9 + 60, 0.05], [core * 4 + 18, 0.12], [core * 1.8 + 4, 0.35]]) {
      const g = ctx.createRadialGradient(sx, sy, core * 0.6, sx, sy, R);
      g.addColorStop(0, `rgba(255,236,200,${a})`); g.addColorStop(1, 'rgba(255,220,170,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, R, 0, O.TAU); ctx.fill();
    }
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, core);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, VES ? '#ffe2b8' : '#fff4dc'); g.addColorStop(1, VES ? '#f4b878' : '#f6dcae');      // (Vesper burns a warmer orange-white)
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, core, 0, O.TAU); ctx.fill();
    if (showLabel && rpx < 30) bodyLabel(id, b.name, sx, sy + Math.max(rpx, 8) + 16);
    return;
  }
  if (sx < -margin || sx > T.W + margin || sy < -margin || sy > T.H + margin) return;
  if (rpx > (skyAnchor ? 2e7 : 40000)) { drawGroundLocal(ctx, id, p, UT, sky); return; }      // (pulling back from the climb: the textured globe all the way, no flat stand-in first)
  if (rpx < 2.5) {
    ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(sx, sy, 2.5, 0, O.TAU); ctx.fill();
    if (showLabel) bodyLabel(id, b.name, sx, sy + 14);
    return;
  }
  const [sunx, suny] = w2s(0, 0);
  let ux = sunx - sx, uy = suny - sy; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  // atmosphere: a soft haze beyond the edge, brightest on the day side, a faint rim on the night side
  // (not from inside that air: up close in the climb its outer edge and the night side's dark paint lay across the sky
  // as a hard, dark second horizon above the real one)
  const haloA = sky && sky.id === id ? 1 - smooth(0, 0.15, sky.a) : 1;
  if (b.atm && rpx > 3 && haloA > 0.01) {
    const c = SKY[id] || [200, 200, 200];
    const th = Math.max(3, Math.min(rpx * 0.05, b.atm.h * T.scale * 2.2));
    const g = ctx.createRadialGradient(sx, sy, rpx * 0.995, sx, sy, rpx + th);
    g.addColorStop(0, rgba(mixC(c, [255, 255, 255], 0.25), 0.42)); g.addColorStop(0.25, rgba(c, 0.22)); g.addColorStop(0.6, rgba(c, 0.07)); g.addColorStop(1, rgba(c, 0));
    const ring = () => { ctx.beginPath(); ctx.arc(sx, sy, rpx + th, 0, O.TAU); ctx.arc(sx, sy, rpx * 0.995, 0, O.TAU, true); };
    ctx.save(); ctx.globalAlpha *= haloA; ctx.fillStyle = g; ring(); ctx.fill();
    // fade it out over the night side (painted over with the colour of space)
    // (not on the stand-in planet far below a craft: the paint ends in a hard edge at the ring's outside, which lay
    // across the sky in the climb as a dark second horizon)
    if (inBackdrop) { ctx.restore(); } else {
    const ng = ctx.createLinearGradient(sx + ux * (rpx + th), sy + uy * (rpx + th), sx - ux * (rpx + th), sy - uy * (rpx + th));
    ng.addColorStop(0.35, 'rgba(6,8,12,0)'); ng.addColorStop(0.62, 'rgba(6,8,12,0.75)'); ng.addColorStop(1, 'rgba(6,8,12,0.88)');
    ctx.fillStyle = ng; ring(); ctx.fill();
    ctx.restore(); }
  }
  if (b.rings && rpx > 3) planetRings(ctx, sx, sy, rpx, false);
  if (rpx < 5) {
    ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(sx, sy, rpx, 0, O.TAU); ctx.fill();
  } else {
    const tex = texFor(id), ra = rpx < 1500 ? visRot(id, UT) : O.rotAngle(id, UT), half = tex.N / 2;
    ctx.save(); ctx.imageSmoothingEnabled = true; if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    ctx.beginPath(); ctx.arc(sx, sy, rpx, 0, O.TAU); ctx.clip();
    const place = (img, extra = 0, layer = null) => {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(T.rot + ra + extra + Math.PI); ctx.scale(rpx / half, -rpx / half);
      let P = null;
      // magnified: sharpen the part of the disc that is on screen
      if (layer && rpx / half > 1.3) {
        const inv = ctx.getTransform().inverse(), dpr = sc_dpr;
        let u0 = 9, v0 = 9, u1 = -9, v1 = -9;
        for (const [qx, qy] of [[0, 0], [T.W, 0], [0, T.H], [T.W, T.H]]) {
          const pt = inv.transformPoint(new DOMPoint(qx * dpr, qy * dpr));
          u0 = Math.min(u0, pt.x / half); u1 = Math.max(u1, pt.x / half); v0 = Math.min(v0, pt.y / half); v1 = Math.max(v1, pt.y / half);
        }
        u0 = Math.max(-1.02, u0); v0 = Math.max(-1.02, v0); u1 = Math.min(1.02, u1); v1 = Math.min(1.02, v1);
        if (u1 > u0 && v1 > v0 && Math.max(u1 - u0, v1 - v0) * half < 200) { P = surfacePatch(id, layer, u0, v0, u1, v1, 200); refinePatch(P, layer === 'clouds' ? 1.5 : 2.5); }   // only when sharper than the texture
        void dpr;
      }
      // the whole-planet texture is only drawn where the sharp patch does not cover the screen: magnified, one texel of
      // it fills the view (a cloud texel turns the whole planet white)
      if (!P) ctx.drawImage(img, -half, -half, tex.N, tex.N);
      else ctx.drawImage(P.cv, P.u0 * half, P.v0 * half, (P.u1 - P.u0) * half, (P.v1 - P.v0) * half);
      ctx.restore();
    };
    place(tex.cv, 0, 'base');
    if (tex.clouds) { ctx.globalAlpha = 0.85; place(tex.clouds, UT * 2e-5, 'clouds'); ctx.globalAlpha = 1; }
    // night side
    const g = ctx.createLinearGradient(sx + ux * rpx, sy + uy * rpx, sx - ux * rpx, sy - uy * rpx);
    g.addColorStop(0, 'rgba(255,248,235,0.06)'); g.addColorStop(0.42, 'rgba(0,0,0,0)'); g.addColorStop(0.56, 'rgba(2,4,10,0.72)'); g.addColorStop(1, 'rgba(2,4,10,0.9)');
    ctx.fillStyle = g; ctx.fillRect(sx - rpx, sy - rpx, rpx * 2, rpx * 2);
    // city lights on the night side of home
    if (tex.lights && rpx > 18 && rpx < 900) {
      // drawn into a small offscreen canvas (the lights are soft points anyway) and scaled up: at full size this was
      // the most expensive thing in a station close-up
      const N0 = Math.ceil(rpx * 2 + 2), q = Math.min(1, 380 / N0), n = Math.max(8, Math.ceil(N0 * q)), r2 = rpx * q;
      const lc = lightCanvas(n), lg = lc.getContext('2d');
      lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, n, n);
      // (from a softened copy when the texture is shrunk: single-pixel cities, resampled at a slightly different turn
      // every frame, blinked on and off like fireflies)
      const lsrc = r2 / half < 1.6 ? softLights(tex) : tex.lights;
      lg.imageSmoothingEnabled = true; if ('imageSmoothingQuality' in lg) lg.imageSmoothingQuality = 'high';
      // (and turned in steps of half a pixel at the rim: between steps the lights are drawn exactly the same, so they
      // hold still instead of shimmering as the planet creeps round)
      const stp = 0.5 / Math.max(8, r2), rq = Math.round((T.rot + ra + Math.PI) / stp) * stp;
      lg.save(); lg.translate(n / 2, n / 2); lg.rotate(rq); lg.scale(r2 / half, -r2 / half); lg.drawImage(lsrc, -half, -half, tex.N, tex.N); lg.restore();
      lg.globalCompositeOperation = 'destination-in';
      const m = lg.createLinearGradient(n / 2 + ux * r2, n / 2 + uy * r2, n / 2 - ux * r2, n / 2 - uy * r2);
      m.addColorStop(0.5, 'rgba(0,0,0,0)'); m.addColorStop(0.62, 'rgba(0,0,0,0.9)'); m.addColorStop(1, 'rgba(0,0,0,1)');
      lg.fillStyle = m; lg.fillRect(0, 0, n, n);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85;
      ctx.drawImage(lc, 0, 0, n, n, sx - N0 / 2, sy - N0 / 2, N0, N0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    ctx.restore();
    // an airless world seen up close: no haze, but the ground still falls away over the horizon, so the edge darkens
    // toward the limb inside and is feathered a little outside instead of being a hard cut-out against space
    if (!b.atm && rpx > 60) {
      const w = Math.max(3, Math.min(rpx * 0.012, 46));
      const lg = ctx.createRadialGradient(sx, sy, rpx - w * 2.2, sx, sy, rpx);
      lg.addColorStop(0, 'rgba(6,8,12,0)'); lg.addColorStop(0.55, 'rgba(6,8,12,0.22)'); lg.addColorStop(0.85, 'rgba(6,8,12,0.55)'); lg.addColorStop(1, 'rgba(6,8,12,0.82)');
      ctx.save(); ctx.beginPath(); ctx.arc(sx, sy, rpx, 0, O.TAU); ctx.clip(); ctx.fillStyle = lg; ctx.fillRect(sx - rpx, sy - rpx, rpx * 2, rpx * 2); ctx.restore();
      const c = b.color && b.color[0] === '#' ? [parseInt(b.color.slice(1, 3), 16), parseInt(b.color.slice(3, 5), 16), parseInt(b.color.slice(5, 7), 16)] : [150, 150, 150];
      const og = ctx.createRadialGradient(sx, sy, rpx - 0.5, sx, sy, rpx + w * 0.7);
      og.addColorStop(0, rgba(mixC(c, [6, 8, 12], 0.75), 0.5)); og.addColorStop(1, rgba(mixC(c, [6, 8, 12], 0.75), 0));
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(sx, sy, rpx + w * 0.7, 0, O.TAU); ctx.arc(sx, sy, rpx - 0.5, 0, O.TAU, true); ctx.fill();
    }
    // inside the edge: the air thickens toward the limb, a soft blue band brighter on the day side
    if (b.atm && rpx > 6) {
      const c = SKY[id] || [200, 200, 200], th = Math.max(2, Math.min(rpx * 0.03, b.atm.h * T.scale * 1.4));
      const lg = ctx.createRadialGradient(sx, sy, rpx - th, sx, sy, rpx);
      lg.addColorStop(0, rgba(c, 0)); lg.addColorStop(0.7, rgba(mixC(c, [255, 255, 255], 0.2), 0.18)); lg.addColorStop(1, rgba(mixC(c, [255, 255, 255], 0.35), 0.38));
      ctx.save(); ctx.beginPath(); ctx.arc(sx, sy, rpx, 0, O.TAU); ctx.clip();
      ctx.fillStyle = lg; ctx.fillRect(sx - rpx, sy - rpx, rpx * 2, rpx * 2);
      // and darken it again on the night side
      const ng = ctx.createLinearGradient(sx + ux * rpx, sy + uy * rpx, sx - ux * rpx, sy - uy * rpx);
      ng.addColorStop(0.45, 'rgba(2,4,10,0)'); ng.addColorStop(0.7, 'rgba(2,4,10,0.55)');
      ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = ng; ctx.fillRect(sx - rpx, sy - rpx, rpx * 2, rpx * 2);
      ctx.restore();
    }
  }
  if (b.rings && rpx > 3) planetRings(ctx, sx, sy, rpx, true);
  if (showLabel && rpx < 40) bodyLabel(id, b.name, sx, sy + rpx + 14);
}
// a ringed giant's rings (Halcyon's), seen a little from above: many thin bands with a gap, the half behind the planet
// drawn before it and the near half after, so the planet sits inside them
function planetRings(ctx, sx, sy, rpx, front) {
  const tilt = 0.26, rot = -0.32;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(rot);
  ctx.beginPath(); if (front) ctx.rect(-rpx * 3, 0, rpx * 6, rpx * 3); else ctx.rect(-rpx * 3, -rpx * 3, rpx * 6, rpx * 3); ctx.clip();
  const n = Math.max(8, Math.min(40, Math.round(rpx / 3)));
  for (let i = 0; i < n; i++) {
    const f = i / n, r = rpx * (1.3 + f * 1.0); if (f > 0.58 && f < 0.64) continue;      // (the gap)
    const h = hash(i * 5 + 2), c = mixC([150, 138, 112], [236, 222, 190], h);
    ctx.strokeStyle = rgba(c, 0.18 + 0.5 * h); ctx.lineWidth = Math.max(0.6, rpx * 1.0 / n * 1.05);
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * tilt, 0, 0, O.TAU); ctx.stroke();
  }
  ctx.restore();
}
let lightCv = null;
function lightCanvas(n) {
  if (!lightCv || lightCv.width < n) { lightCv = document.createElement('canvas'); lightCv.width = lightCv.height = Math.max(n, 256); }
  return lightCv;
}
// rolling terrain height (m) at a surface angle in the body frame; flat around the launch site
function terrainH(id, a, sc = 0) {
  if (id === 'jovus') return 0;
  const k = a * 900;
  const n = Math.sin(k * 0.013) * 0.5 + Math.sin(k * 0.031 + 1.3) * 0.3 + Math.sin(k * 0.077 + 2.1) * 0.2;
  // distant hills only show in wide views; close-ups of bases sit on flat ground
  let h = Math.max(0, n) * (id === 'terra' ? 1700 : 1100) * (1 - smooth(0.004, 0.03, sc));
  if (id === HOME) {
    const d = Math.abs(O.wrapPi(a - LAUNCH_SITE)); h *= smooth(0.008, 0.05, d);
    // the pad stands on a raised concrete hardstand; the land around it sits a few metres lower
    const dm = d * BODIES[HOME].R;
    if (dm < 900) h -= PAD_DROP * (1 - smooth(500, 900, dm));
  }
  return h;
}
function drawGroundLocal(ctx, id, p, UT, sky) {
  const b = BODIES[id], ra = O.rotAngle(id, UT);
  const [wx, wy] = s2w(T.W / 2, T.H / 2);
  const phc = Math.atan2(wy - p.y, wx - p.x);
  const diag = Math.hypot(T.W, T.H) / T.scale;
  const span = Math.min(Math.PI, diag / b.R * 1.2 + 0.0005);
  const depth = diag * 2;
  const day = sky ? sky.day : (sunElev(id, wx, wy, UT) > 0 ? 1 : 0.15);
  const C = GROUND[id] || [[60, 60, 60], [30, 30, 30]];
  let top = mixC(mixC(C[0], [0, 0, 0], 0.75), C[0], day), bot = mixC(mixC(C[1], [0, 0, 0], 0.7), C[1], day);
  if (id === HOME && siteF > 0) { const bd = sky ? sky.day : day; top = mixC(top, mixC([18, 21, 26], [70, 76, 70], bd), siteF); bot = mixC(bot, mixC([11, 13, 16], [52, 58, 52], bd), siteF); }
  const pts = [];
  const N = 120;
  for (let i = 0; i <= N; i++) {
    const a = phc - span + 2 * span * i / N;
    const h = T.scale > 2e-4 ? terrainH(id, a - ra, T.scale) : 0;
    pts.push(w2s(p.x + (b.R + h) * Math.cos(a), p.y + (b.R + h) * Math.sin(a)));
  }
  const gpath = new Path2D();
  pts.forEach(([x, y], i) => i ? gpath.lineTo(x, y) : gpath.moveTo(x, y));
  for (let i = 8; i >= 0; i--) {
    const a = phc - span + 2 * span * i / 8, rr = Math.max(0, b.R - depth);
    const [x, y] = w2s(p.x + rr * Math.cos(a), p.y + rr * Math.sin(a));
    gpath.lineTo(x, y);
  }
  gpath.closePath();
  if (sc_active ? sc_active.body === id : id === HOME) { groundClip = gpath; groundClipBody = id; }
  ctx.beginPath();
  const [gx, gy] = w2s(p.x, p.y), [hx, hy] = w2s(p.x + b.R * Math.cos(phc), p.y + b.R * Math.sin(phc));
  const gr = ctx.createLinearGradient(hx, hy, hx + (gx - hx) * Math.min(1, 900 / Math.hypot(gx - hx, gy - hy)), hy + (gy - hy) * Math.min(1, 900 / Math.hypot(gx - hx, gy - hy)));
  gr.addColorStop(0, rgba(top, 1)); gr.addColorStop(1, rgba(bot, 1));
  ctx.fillStyle = gr; ctx.fill(gpath);
  // haze along the horizon
  if (sky) {
    const C2 = SKYDEF[sky.id], hz = mixC(mixC(C2[4], C2[1], sky.day), C2[2], sky.dusk * 0.6);
    ctx.save(); ctx.clip(gpath);
    const hg = ctx.createLinearGradient(hx, hy, hx + (gx - hx) * 0.002, hy + (gy - hy) * 0.002);
    ctx.lineWidth = 10; ctx.strokeStyle = rgba(hz, 0.25 * sky.a);
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.restore(); void hg;
  }
  // topsoil: a lighter band right at the surface (grass on Terra, dust elsewhere) fading into the ground
  if (T.scale > 0.002 && id !== 'jovus') {
    ctx.save(); ctx.clip(gpath);
    const tint = id === 'terra' ? mixC(mixC([20, 30, 18], [92, 122, 66], day), mixC([20, 26, 22], [84, 96, 78], day), siteF) : mixC(top, [255, 240, 220], 0.12 * day);
    for (const [wpx, al] of [[Math.min(6, Math.max(2, 1.2 * T.scale)), 0.7], [Math.min(18, Math.max(6, 6 * T.scale)), 0.22], [Math.min(60, Math.max(16, 30 * T.scale)), 0.1]]) {
      ctx.lineWidth = wpx * 2; ctx.strokeStyle = rgba(tint, al);
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    }
    // soil and rock strata below: faint bands that follow the surface
    if (T.scale > 0.05) {
      const N2 = 60;
      for (const [dep, al, dark] of [[3, 0.16, 1], [8, 0.1, 0], [16, 0.18, 1], [30, 0.09, 0], [55, 0.16, 1], [90, 0.1, 0]]) {
        if (dep * T.scale > T.H * 1.2) break;
        ctx.beginPath();
        for (let i = 0; i <= N2; i++) {
          const a = phc - span + 2 * span * i / N2, hh = terrainH(id, a - ra, T.scale) - dep - Math.sin((a - ra) * b.R * 0.02 + dep) * dep * 0.15;
          const [x, y] = w2s(p.x + (b.R + hh) * Math.cos(a), p.y + (b.R + hh) * Math.sin(a));
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.lineWidth = Math.min(3, Math.max(0.8, dep * 0.08 * T.scale)); ctx.strokeStyle = dark ? `rgba(0,0,0,${al * 1.2})` : rgba(mixC(top, [255, 255, 255], 0.2), al * 0.8);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
  if (T.scale > 0.004 && id !== 'jovus') groundDetail(ctx, id, p, UT, phc - ra, span, day, top);
}
// what stands on the ground in a close view: trees and scrub on Terra, boulders, craters and outcrops elsewhere.
// Seeded by position on the surface, so everything stays put as the camera moves.
const FEATURE_SKIP = [];
let siteF = 0, skySunAt = null, skyMoonAt = null;
let groundClip = null, groundClipBody = null, sc_active = null, sc_rate = 1, sc_dpr = 1, sc_subject = null;   // (sc_subject: what a close-up is of, when that isn't the selected craft)
function groundDetail(ctx, id, p, UT, aMid, span, day, top) {
  const b = BODIES[id], ra = O.rotAngle(id, UT);
  const near = mixC(top, [0, 0, 0], 0.35), lit = mixC(top, [255, 240, 220], 0.18 + 0.2 * day);
  const skip = FEATURE_SKIP.filter(f => f.body === id);
  const levels = id === 'terra' ? [[3, 1], [14, 2], [60, 3]] : [[4, 1], [22, 2], [90, 3]];
  ctx.save();
  for (const [sp, lv] of levels) {
    if (sp * T.scale < 4 || sp * T.scale > 900) continue;
    const j0 = Math.floor((aMid - span) * b.R / sp), j1 = Math.ceil((aMid + span) * b.R / sp);
    if (j1 - j0 > 500) continue;
    for (let j = j0; j <= j1; j++) {
      const seed = j * 7 + lv * 1013 + id.length * 37, r0 = hash(seed);
      if (r0 > (lv === 1 ? 0.5 : lv === 2 ? (id === 'terra' ? 0.55 : 0.35) : (id === 'terra' ? 0.45 : 0.25))) continue;
      const a = (j + hash(seed + 1)) * sp / b.R;
      if (id === HOME && Math.abs(O.wrapPi(a - LAUNCH_SITE)) * b.R < 420) continue;          // keep the space center clear
      if (skip.some(f => Math.abs(O.wrapPi(a - f.a)) * b.R < f.w)) continue;
      const h = terrainH(id, a, T.scale), wa = a + ra;
      const [x, y] = w2s(p.x + (b.R + h) * Math.cos(wa), p.y + (b.R + h) * Math.sin(wa));
      if (x < -200 || x > T.W + 200 || y < -200 || y > T.H + 200) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(screenAngle(wa)); ctx.scale(T.scale, T.scale);
      const r1 = hash(seed + 2), r2 = hash(seed + 3), z = lv === 1 ? 1 : lv === 2 ? 3 : 8;
      if (id === 'terra') terraFeature(ctx, lv, r1, r2, z, day);
      else rockFeature(ctx, id, lv, r1, r2, z, near, lit, day);
      ctx.restore();
    }
  }
  ctx.restore();
}
function terraFeature(ctx, lv, r1, r2, z, day) {
  const g0 = mixC([12, 18, 14], [46, 72, 44], day), g1 = mixC([18, 26, 18], [70, 100, 58], day), trunk = mixC([16, 12, 10], [70, 52, 38], day);
  if (lv === 1) {
    // grass tufts and low scrub
    ctx.strokeStyle = rgba(g1, 0.9); ctx.lineWidth = 0.12; ctx.beginPath();
    for (let q = 0; q < 5; q++) { const x = (q - 2) * 0.25 + r1 * 0.3; ctx.moveTo(x, 0); ctx.lineTo(x + (r2 - 0.5) * 0.4, -0.5 - r1 * 0.5); }
    ctx.stroke();
    if (r2 < 0.3) { ctx.fillStyle = rgba(g0, 1); ctx.beginPath(); ctx.ellipse(0, 0, 0.9 + r1, 0.7 + r1 * 0.5, 0, Math.PI, 0); ctx.fill(); }
    return;
  }
  const n = lv === 2 ? 1 : 3 + Math.floor(r1 * 4);
  for (let q = 0; q < n; q++) {
    const dx = n === 1 ? 0 : (q - n / 2) * (5 + r2 * 4), s = (lv === 2 ? 0.8 : 1.1) * (0.75 + hash(q * 13 + r1 * 1e4) * 0.6);
    if (r2 < 0.55 || lv === 3) {
      // conifer: a narrow stack of tiers
      const H = 11 * s, W = 3.2 * s;
      ctx.fillStyle = rgba(trunk, 1); ctx.fillRect(dx - 0.25 * s, -1.5 * s, 0.5 * s, 1.5 * s);
      ctx.fillStyle = rgba(mixC(g0, g1, 0.3 + hash(q + r2 * 99) * 0.3), 1); ctx.beginPath();
      for (let t = 0; t < 3; t++) { const yb = -1.2 * s - t * H * 0.26, yt = yb - H * 0.42, ww = W * (1 - t * 0.24); ctx.moveTo(dx - ww / 2, yb); ctx.lineTo(dx, yt); ctx.lineTo(dx + ww / 2, yb); }
      ctx.fill();
    } else {
      // broadleaf
      ctx.fillStyle = rgba(trunk, 1); ctx.fillRect(dx - 0.3 * s, -3.2 * s, 0.6 * s, 3.2 * s);
      ctx.fillStyle = rgba(g1, 1); ctx.beginPath(); ctx.ellipse(dx, -5 * s, 2.8 * s, 2.3 * s, 0, 0, O.TAU); ctx.ellipse(dx + 1.6 * s, -4.2 * s, 1.8 * s, 1.5 * s, 0, 0, O.TAU); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(dx + 0.6 * s, -4.2 * s, 2.6 * s, 1.4 * s, 0, 0, Math.PI); ctx.fill();
    }
  }
}
function rockFeature(ctx, id, lv, r1, r2, z, near, lit, day) {
  const sh = mixC(near, [0, 0, 0], 0.4);
  if (lv === 1 || r2 < 0.45) {
    // boulder: lumpy, lit on top, with a shadow to one side
    const R = (0.4 + r1 * 1.1) * z * 0.8;
    ctx.fillStyle = rgba(sh, 0.5); ctx.beginPath(); ctx.ellipse(R * 0.6, 0, R * 1.6, R * 0.22, 0, 0, O.TAU); ctx.fill();
    ctx.fillStyle = rgba(near, 1); ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(-R * 0.8, -R * 0.55); ctx.lineTo(-R * 0.2, -R * (0.8 + r2 * 0.3)); ctx.lineTo(R * 0.5, -R * 0.7); ctx.lineTo(R, -R * 0.15); ctx.lineTo(R, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(lit, 0.8); ctx.beginPath(); ctx.moveTo(-R * 0.8, -R * 0.55); ctx.lineTo(-R * 0.2, -R * (0.8 + r2 * 0.3)); ctx.lineTo(R * 0.5, -R * 0.7); ctx.lineTo(R * 0.2, -R * 0.55); ctx.closePath(); ctx.fill();
    return;
  }
  if (r2 < 0.75 && id !== 'rubra') {
    // a small crater: raised rim, dark bowl
    const R = (2 + r1 * 4) * z;
    ctx.fillStyle = rgba(lit, 0.55); ctx.beginPath(); ctx.ellipse(-R, 0, R * 0.25, R * 0.09, 0, Math.PI, 0); ctx.ellipse(R, 0, R * 0.25, R * 0.09, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = rgba(sh, 0.55); ctx.beginPath(); ctx.ellipse(0, 0.02 * R, R * 0.85, R * 0.08, 0, 0, O.TAU); ctx.fill();
    return;
  }
  // an outcrop or (on Rubra) a wind-cut ridge
  const W = (3 + r1 * 5) * z, H = W * (id === 'rubra' ? 0.35 : 0.5);
  ctx.fillStyle = rgba(near, 1); ctx.beginPath(); ctx.moveTo(-W / 2, 0);
  if (id === 'rubra') { ctx.quadraticCurveTo(-W * 0.2, -H * 1.6, W * 0.15, -H); ctx.lineTo(W * 0.5, 0); }
  else { ctx.lineTo(-W * 0.35, -H * 0.7); ctx.lineTo(-W * 0.1, -H); ctx.lineTo(W * 0.2, -H * 0.8); ctx.lineTo(W * 0.45, -H * 0.3); ctx.lineTo(W / 2, 0); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(lit, 0.5); ctx.fillRect(-W * 0.35, -H * 0.72, W * 0.5, Math.max(0.15, H * 0.06));
  ctx.fillStyle = rgba(sh, 0.35); for (let q = 1; q < 3; q++) ctx.fillRect(-W * 0.4, -H * q * 0.25, W * 0.8, Math.max(0.1, H * 0.03));     // strata
}
let placedLabels = [], pendingLabels = [];
function bodyLabel(id, text, x, y) { pendingLabels.push({ p: id === 'sol' ? 0 : BODIES[id].parent === 'sol' ? 2 : 1, text, x, y }); }
function flushBodyLabels(ctx) { pendingLabels.sort((a, b) => b.p - a.p).forEach(l => label(ctx, l.text, l.x, l.y)); pendingLabels = []; }
// a label that would overlap one already placed is skipped, with hysteresis: one that is showing keeps showing until
// the overlap is real (4 px), one that is hidden comes back only once it is clearly clear (6 px). Without it two labels
// riding side by side (the ship's name beside a creeping 'AP 412 KM' during an insertion burn) blink on and off
// frame to frame as they shuffle across the edge. Keyed by the text with its numbers taken out.
const labelShown = new Map();
// and in time: a label that shows or hides holds that for at least half a second. Spacing alone wasn't enough under
// time warp, where labels slide past each other fast and the SPACE CENTER name blinked on and off frame by frame (the
// flicker bot's finding)
const labelHold = new Map();
function holdVis(key, want) {
  const now = performance.now(), st = labelHold.get(key);
  if (!st) { if (labelHold.size > 400) labelHold.clear(); labelHold.set(key, { on: want, t: now }); return want; }
  if (want !== st.on && now - st.t > 500) { st.on = want; st.t = now; }
  return st.on;
}
function label(ctx, text, x, y, color) {
  text = rename(text);      // (craft names on the map in Vesper's words: 'Station Alpha' reads Skydock)
  const w = text.length * 8 + 14, h = 16, key = text.replace(/[\d.,]+/g, '#');
  const was = labelShown.get(key), m = was === true ? -4 : was === false ? 6 : 0;   // a label seen for the first time: the plain test
  const hit = placedLabels.some(r => Math.abs(r.x - x) < (r.w + w) / 2 + m && Math.abs(r.y - y) < h + m);
  if (labelShown.size > 400) labelShown.clear();
  labelShown.set(key, !hit);
  if (!holdVis('l:' + key, !hit)) return;
  drawLabel(ctx, text, x, y, w, color);
}
// a label with places to fall back to (above a ship, else below it): it keeps the place it had while that stays usable
// (the same 4 px tolerance), and moves only to a place that is clear (3 px); hidden only when none is
const labelSlot = new Map();
function labelAt(ctx, text, spots, color) {
  const w = text.length * 8 + 14, h = 16, free = (x, y, m) => !placedLabels.some(r => Math.abs(r.x - x) < (r.w + w) / 2 + m && Math.abs(r.y - y) < h + m);
  let i = labelSlot.get(text);
  if (i == null || !spots[i] || !free(spots[i][0], spots[i][1], -4)) i = spots.findIndex(([x, y]) => free(x, y, 3));
  if (labelSlot.size > 400) labelSlot.clear();
  labelSlot.set(text, i < 0 ? null : i);
  if (!holdVis('a:' + text, i >= 0)) return;
  if (i < 0) { i = labelHold.get('a:' + text).last; if (i == null || !spots[i]) return; } else labelHold.get('a:' + text).last = i;
  drawLabel(ctx, text, spots[i][0], spots[i][1], w, color);
}
function drawLabel(ctx, text, x, y, w, color) {
  placedLabels.push({ x, y, w });
  ctx.save();
  ctx.font = "600 11px 'GF Display', 'Barlow Condensed', sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.6px';
  ctx.fillStyle = color || 'rgba(236,231,220,0.6)'; ctx.fillText(text.toUpperCase(), x, y);
  ctx.restore();
}

// launch complex at the Terra launch site (true scale: 1 unit = 1 m; deck top at 0, surrounding ground at +12)
function siteFrame(ctx, UT) {
  if (T.scale < 0.02) return false;
  const b = BODIES[HOME], p = O.bodyAbs(HOME, UT);
  const ang = LAUNCH_SITE + O.rotAngle(HOME, UT);
  const [sx, sy] = w2s(p.x + b.R * Math.cos(ang), p.y + b.R * Math.sin(ang));
  const m = (VES ? 1000 : 400) * T.scale;       // (Solace's rail runs 700 m back from the pad: the ridge vanished while the camera sat on the sled at its foot)
  if (sx < -m || sx > T.W + m || sy < -m || sy > T.H + m) return false;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(screenAngle(ang)); ctx.scale(T.scale, T.scale);
  // (fading out over the last stretch of zooming out, not vanishing in one frame: zooming out low in a climb took the pad,
  // the town and the ground strip away all at once, and the scene behind jumped)
  ctx.globalAlpha *= smooth(0.02, 0.04, T.scale);
  return true;
}
function siteCols(sky) {
  const day = sky ? sky.day : 0.3;
  return { day, dark: rgba(mixC([16, 18, 22], [74, 78, 86], day), 1), mid: rgba(mixC([30, 33, 38], [128, 132, 138], day), 1),
           lite: rgba(mixC([52, 56, 62], [196, 198, 200], day), 1), conc: mixC([40, 42, 46], [170, 168, 162], day) };
}
let siteBase = null;
const towerCache = {};

function padTowerRocketH(pad) {
  if (towerCache[pad] != null) return towerCache[pad];
  let h = 30;
  for (const id in ROCKETS) { const R = ROCKETS[id]; if ((R.pad || 1) > (pad || 1)) continue; try { h = Math.max(h, partsHeight(R.stack.map(x => x === 'PAYLOAD' ? 'sat1' : x), id) * VIS); } catch (e) { /* keep the default */ } }
  return (towerCache[pad] = h);
}
// ---- Vesper's launch rail. Site frame, metres: x along the ground (+ toward the town), y up. A sled carries the rocket
// up a magnetic track on the ridge in the last three seconds of the count and lets go at the crest; the rocket sails on,
// swings upright and lights its engines a moment later. The physics still stands it on the launch point and holds it
// there while the engines run up, so this is how the drawing places the rocket: an offset from where it physically is,
// eased away over the first few hundred metres of the climb.
// Solace's rail launch (redone 27 Dec 2026 after Mike's "too slow, pauses in midair, smoke messed up"): in the last
// seconds of the count the sled runs the rocket up the rail, accelerating all the way, and lets go at the crest at
// RAIL_V. The engines light right there and the physics lifts off at once with the rail's upward speed (vessel.js adds
// it at lift-off), so there is no coasting to a stop and no restart. What is drawn on top of the physics: the crest's
// height (blended out over the first 600 m) and the rail's sideways run, which eases out over the pad.
export const RAIL_V = 200, RAIL_L = 500;     // (a 500 m track, 29 Dec 2026: the sled runs it in exactly the 5 s count at 4 g)
const RAIL_A = 0.44, RAIL_TAU = 1.3, RAIL_UP = RAIL_V * Math.sin(0.44), RAIL_PITCH = 1.9;   // (RAIL_PITCH: by then it has pitched halfway up, s)
function railGeom() {
  const L = RAIL_L, RUN = 2 * L / RAIL_V;
  const cx = -RAIL_V * Math.cos(RAIL_A) * RAIL_TAU, cy = L * Math.sin(RAIL_A);
  return { L, V0: RAIL_V, RUN, cx, cy, fx: cx - L * Math.cos(RAIL_A) };
}
const RAIL_RUN = 3;    // (the base view's countdown fraction; the flight view uses railGeom().RUN)
// after the crest (t seconds past T−0): how far on it has run sideways, how much of the rail's tilt is left, how lit
function railThrow(t, hold, G) {
  return { a: G.V0 * Math.cos(RAIL_A) * RAIL_TAU * (1 - Math.exp(-Math.max(0, t) / RAIL_TAU)), u: 0,
           r: Math.exp(-Math.max(0, t) / 0.9), dark: t < 0, lit: smooth(0, 0.3, t) };
}
export function railPose(v, UT) {
  if (!VES || v.body !== HOME || !v.mission || v.kind !== 'ship') return null;
  const m = v.mission, G = railGeom(), tilt = Math.PI / 2 - RAIL_A;
  if (v.mode === 'landed') {
    if (!v.onPad) return null;
    const H = railLift(v), lx = -Math.sin(RAIL_A) * H, ly = Math.cos(RAIL_A) * H;
    if (m.t0 == null) return { x: G.fx + lx, y: ly, r: tilt, dark: true, lit: 0, run: 0 };
    const t = UT - m.t0;
    if (t < 0) { const f = Math.max(0, 1 + t / G.RUN), d = G.L * f * f; return { x: G.fx + d * Math.cos(RAIL_A) + lx, y: d * Math.sin(RAIL_A) + ly, r: tilt, dark: true, lit: 0, run: f > 0 ? 2 * G.L * f / G.RUN : 0 }; }
    const e = 1;                    // (the lift above the rail stays and leaves with the rest of the offset: easing it out
                                    // on its own slid the rocket sideways off its smoke, report r1798579955485)
    return { x: G.cx + RAIL_V * Math.cos(RAIL_A) * t + lx * e, y: G.cy + RAIL_UP * t + ly * e, r: tilt, dark: false, lit: smooth(0, 0.3, t), run: 0 };
  }
  if (v.mode !== 'flight' || m.t0 == null || UT - m.t0 > 300 || !(m.step === 'ascent' || m.step === 'up')) return null;
  const alt = V.altitude(v, UT); if (alt > 1400) return null;
  // it flies the way it points: sideways speed = climb speed x tan(tilt), the tilt easing off as it pitches up (gently
  // at first, no turn in the instant it leaves the rail), so it leaves along the rail at the rail's speed and curves up
  // into the climb. The climb speed is taken as a straight rise from the rail's 25.6 m/s to what the physics has now.
  const t = UT - m.t0, s = V.vState(v, UT), rr = Math.hypot(s.x, s.y), vr = (s.x * s.vx + s.y * s.vy) / rr;
  const acc = t > 0.15 ? Math.max(2, (vr - RAIL_UP) / t) : 8, th = t2 => tilt / (1 + (t2 / RAIL_PITCH) ** 2);
  let X = 0; const n = 24, dt2 = t / n;
  for (let i = 0; i < n; i++) { const tm = (i + 0.5) * dt2; X += (RAIL_UP + acc * tm) * Math.tan(th(tm)) * dt2; }
  const k = 1 - smooth(0, 900, alt);
  const H = railLift(v);
  return { x: (G.cx + X - Math.sin(RAIL_A) * H) * k, y: (G.cy + Math.cos(RAIL_A) * H) * k, r: th(t), dark: false, lit: smooth(0, 0.3, t), run: 0 };
}
// the rocket rides on the sled's saddles, its axis this far (m) above the rail bed; and its drawn radius
const railRad = v => { let h = 40; try { h = partsHeight(v.parts) * VIS; } catch (e) { /* keep 40 */ } return Math.max(1.2, h / 18); };
const railLift = v => 3.3 + railRad(v);
// The sled (Mike, 29 Dec 2026, "more like an actual sled"; picked the rocket sled): a low chassis riding the twin rails
// on slipper shoes, cradle saddles with clamp arms round the rocket, a pack of solid boosters at the back that fire as it
// runs (their flames and the sparks off the shoes grow with its speed), a wedge nose and hazard striping. Drawn along +x
// from the rocket's base, up is -y; len: its length, rr: the rocket's radius, run: speed (m/s) while running
function railSled(ctx, len, rr, run, dk, steel, night, UT) {
  const k = Math.max(0, Math.min(1, run / RAIL_V)), hz = (x0, w, y0, h) => { ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip(); ctx.fillStyle = '#e8b830'; ctx.fillRect(x0, y0, w, h); ctx.fillStyle = '#1d1f24';
    for (let x = x0 - h; x < x0 + w; x += h * 2) { ctx.beginPath(); ctx.moveTo(x, y0 + h); ctx.lineTo(x + h, y0); ctx.lineTo(x + h * 1.8, y0); ctx.lineTo(x + h * 0.8, y0 + h); ctx.fill(); } ctx.restore(); };
  const ch = 1.6, cy = -0.6 - ch;                 // chassis top
  // slipper shoes on the rails, sparks streaming back off them at speed
  for (const f of [0.04, 0.3, 0.62, 0.9]) { ctx.fillStyle = dk([24, 26, 30], [58, 62, 70]); ctx.fillRect(len * f - 1.6, -0.9, 3.2, 0.9); ctx.fillStyle = dk([80, 70, 50], [200, 170, 110]); ctx.fillRect(len * f - 1.6, -0.25, 3.2, 0.25); }
  if (k > 0.05) for (let i = 0; i < 18; i++) { const f = [0.04, 0.3, 0.62, 0.9][i % 4], h = Math.sin(i * 12.9898 + Math.floor(UT * 20) * 3.1) * 0.5 + 0.5, l = 2 + 10 * k * h;
    ctx.strokeStyle = `rgba(255,${190 + 60 * h | 0},120,${0.4 + 0.5 * h})`; ctx.lineWidth = 0.25; ctx.beginPath(); ctx.moveTo(len * f - 1.6, -0.1); ctx.lineTo(len * f - 1.6 - l, -0.1 - h * 1.4); ctx.stroke(); }
  // the chassis: a deep box girder with hazard striping down its side
  const g = ctx.createLinearGradient(0, cy, 0, -0.6); g.addColorStop(0, dk([60, 62, 68], [170, 174, 180])); g.addColorStop(1, dk([24, 26, 30], [70, 74, 82]));
  ctx.fillStyle = g; ctx.fillRect(-1, cy, len + 1, ch); hz(len * 0.1, len * 0.75, cy + ch * 0.55, ch * 0.35);
  ctx.fillStyle = dk([90, 92, 98], [220, 222, 226]); ctx.fillRect(-1, cy, len + 1, 0.25);
  // wedge nose
  ctx.fillStyle = dk([40, 42, 46], [150, 154, 160]); ctx.beginPath(); ctx.moveTo(len, cy); ctx.lineTo(len + 5, -0.6); ctx.lineTo(len, -0.6); ctx.fill();
  // cradle saddles with clamp arms round the rocket
  for (const f of [0.12, 0.5, 0.86]) { const x = len * f;
    ctx.fillStyle = dk([50, 52, 58], [120, 124, 132]); ctx.beginPath(); ctx.moveTo(x - 2.2, cy); ctx.lineTo(x - 1.4, cy - rr * 0.9); ctx.lineTo(x + 1.4, cy - rr * 0.9); ctx.lineTo(x + 2.2, cy); ctx.fill();
    ctx.strokeStyle = '#e8b830'; ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(x - 1.1, cy - rr * 0.7); ctx.quadraticCurveTo(x - 1.6, cy - rr * 2.1, x, cy - rr * 2.3); ctx.stroke();
    ctx.fillStyle = steel; ctx.fillRect(x - 0.4, cy - rr * 2.45, 0.8, 0.5); }
  // the booster pack at the back: two solid motors, nozzles, and their flames while it runs
  for (const yy of [cy + 0.2, cy - 1.6]) { const bg = ctx.createLinearGradient(0, yy - 0.8, 0, yy + 0.8); bg.addColorStop(0, dk([60, 58, 54], [238, 234, 226])); bg.addColorStop(1, dk([30, 30, 30], [150, 146, 140]));
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-7, yy - 0.8, 7, 1.6, 0.6); ctx.fill(); ctx.fillStyle = '#f06a2c'; ctx.fillRect(-3.2, yy - 0.8, 0.4, 1.6);
    ctx.fillStyle = dk([20, 22, 26], [50, 54, 60]); ctx.beginPath(); ctx.moveTo(-7, yy - 0.55); ctx.lineTo(-8.4, yy - 0.8); ctx.lineTo(-8.4, yy + 0.8); ctx.lineTo(-7, yy + 0.55); ctx.fill();
    if (k > 0.02) { const fl = 6 + 26 * k * (0.9 + 0.1 * Math.sin(UT * 60 + yy)), fg = ctx.createLinearGradient(-8.4, 0, -8.4 - fl, 0);
      fg.addColorStop(0, 'rgba(255,250,230,1)'); fg.addColorStop(0.25, 'rgba(255,190,90,0.95)'); fg.addColorStop(1, 'rgba(255,110,40,0)'); ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(-8.4, yy - 0.7); ctx.quadraticCurveTo(-8.4 - fl * 0.4, yy - 1.3, -8.4 - fl, yy); ctx.quadraticCurveTo(-8.4 - fl * 0.4, yy + 1.3, -8.4, yy + 0.7); ctx.fill();
      const gl = ctx.createRadialGradient(-9, yy, 0, -9, yy, 8 + 10 * k); gl.addColorStop(0, `rgba(255,170,90,${0.35 * k + 0.25 * night})`); gl.addColorStop(1, 'rgba(255,170,90,0)'); ctx.fillStyle = gl; ctx.fillRect(-27, yy - 18, 36, 36); } }
  // running lights along the chassis
  for (const f of [0.02, 0.98]) { const on = Math.floor(UT * 2 + f * 3) % 2 === 0; ctx.fillStyle = on ? (f < 0.5 ? '#ff5a3c' : '#4bff7a') : '#2a2a2a'; ctx.fillRect(len * f - 0.4, cy - 0.6, 0.8, 0.6); }
}
// a comet on a long, thin loop through Vesper's system (decoration on the map only: nothing can fly to it), its dashed path
// and a tail that points away from the star and grows as it falls in
const COMET = { a: 38e9, e: 0.86, w: 2.1, P: 0 };
function mapComet(ctx, UT, w2s, sky) {
  const mu = BODIES.sol.mu, n = Math.sqrt(mu / COMET.a ** 3), e = COMET.e, M = O.wrapPi(1.9 + n * UT);
  let E = M; for (let i = 0; i < 30; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2)), rOf = th => COMET.a * (1 - e * e) / (1 + e * Math.cos(th - COMET.w));
  const al = sky ? 1 - sky.a : 1; if (al <= 0) return;
  ctx.save(); ctx.setLineDash([3, 5]); ctx.strokeStyle = `rgba(180,220,255,${0.13 * al})`; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i <= 240; i++) { const th = COMET.w + (i / 240 * 2 - 1) * Math.PI, r = rOf(th), [x, y] = w2s(r * Math.cos(th), r * Math.sin(th)); ctx[i ? 'lineTo' : 'moveTo'](x, y); }
  ctx.stroke(); ctx.setLineDash([]);
  const th = nu + COMET.w, r = rOf(th), [cx, cy] = w2s(r * Math.cos(th), r * Math.sin(th)), [sx, sy] = w2s(0, 0);
  const dx = cx - sx, dy = cy - sy, d = Math.hypot(dx, dy) || 1, L = Math.min(60, 10 + 26e9 / r * 6);
  const g = ctx.createLinearGradient(cx, cy, cx + dx / d * L, cy + dy / d * L); g.addColorStop(0, `rgba(200,235,255,${0.7 * al})`); g.addColorStop(1, 'rgba(200,235,255,0)');
  ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + dx / d * L, cy + dy / d * L); ctx.stroke();
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + dx / d * L * 0.7 - dy / d * 6, cy + dy / d * L * 0.7 + dx / d * 6); ctx.stroke();
  ctx.fillStyle = `rgba(235,248,255,${al})`; ctx.beginPath(); ctx.arc(cx, cy, 2, 0, O.TAU); ctx.fill();
  ctx.restore();
}
// the sled on the Base tab's ridge: at (x, y), the track running at angle a (as a rocket's rotation), k px per sim metre
function baseSled(ctx, x, y, a, k, hM, run, back, dc, night, time) {
  const L2 = hM * VIS * 0.82, r2 = hM * VIS / 18, u = k / VIS;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a - Math.PI / 2); ctx.scale(u, u);
  if (Math.cos(a - Math.PI / 2) < 0) ctx.scale(1, -1);                 // (its belly toward the bottom of the screen)
  ctx.translate(back ? -L2 : 0, 2.4 + r2); railSled(ctx, L2, r2, run, dc, dc([40, 44, 50], [92, 96, 104]), night, time); ctx.restore();
}
// the ridge, the track up it, the sled and the gate it starts from (drawn in place of Sol's tower and water tower)
// The ridge's ground in detail: sediment layers following the dune, a lit spine and a shaded back slope, wind
// ripples, gullies, a service road, the cable trench beside the track and gravel on the plain. All of it is placed
// from fixed hashes, so it never shimmers.
function ridgeDetail(ctx, G, top, sand, dk, night, X0, X1) {
  const surf = x => x < G.fx ? Math.max(0, 6 * (1 - Math.pow((G.fx - x) / 70, 2))) : top(x) + 4 * Math.sin(Math.PI * Math.min(1, (x - G.fx) / (G.cx - G.fx)));
  const A = X0 - 40, B = X1, wob = (x, k) => 1.6 * Math.sin(x * 0.045 + k * 3.1) + 0.8 * Math.sin(x * 0.13 + k * 7.7);
  // sediment layers: darker bands at set depths below the surface, wavering a little
  for (let k = 0; k < 6; k++) {
    const f0 = 0.88 - k * 0.15, f1 = f0 - 0.05 - 0.03 * hash(k * 11);
    ctx.beginPath();
    for (let x = A; x <= B; x += 4) ctx.lineTo(x, -surf(x) * f0 + wob(x, k));
    for (let x = B; x >= A; x -= 4) ctx.lineTo(x, -surf(x) * f1 + wob(x, k + 0.5));
    ctx.closePath(); ctx.fillStyle = sand(k % 2 ? 0.86 : 0.93); ctx.fill();
    ctx.strokeStyle = sand(1.12); ctx.lineWidth = 0.25; ctx.beginPath();
    for (let x = A; x <= B; x += 4) ctx.lineTo(x, -surf(x) * f0 + wob(x, k)); ctx.stroke();
  }
  // the back slope falls into shadow, the spine catches the light
  { const g = ctx.createLinearGradient(G.cx, 0, B, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, 'rgba(10,6,4,0.22)'); g.addColorStop(1, 'rgba(10,6,4,0.34)');
    ctx.beginPath(); ctx.moveTo(G.cx, 0); for (let x = G.cx; x <= B; x += 2) ctx.lineTo(x, -surf(x)); ctx.lineTo(B, PAD_DROP); ctx.lineTo(G.cx, PAD_DROP); ctx.closePath(); ctx.fillStyle = g; ctx.fill(); }
  ctx.strokeStyle = sand(1.3); ctx.lineWidth = 0.7; ctx.beginPath();
  for (let x = A; x <= G.cx; x += 2) ctx.lineTo(x, -surf(x) + 0.35); ctx.stroke();
  // gullies worn down the back slope: tapering dark runnels with a lit edge, fanning out where they reach the foot
  for (let i = 0; i < 7; i++) { const x0 = G.cx + 6 + i * 10 + hash(i * 5) * 6, y0 = -surf(x0) + 1.5, len = 0.14 + hash(i * 9) * 0.22;
    const x1 = x0 + 8 + hash(i) * 8, y1 = y0 * (1 - len), w = 0.9 + hash(i * 3) * 0.9;
    ctx.fillStyle = sand(0.62); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + 2, (y0 + y1) / 2, x1 - w, y1); ctx.lineTo(x1 + w, y1); ctx.quadraticCurveTo(x0 + 3, (y0 + y1) / 2, x0 + 0.3, y0); ctx.fill();
    ctx.strokeStyle = sand(1.14); ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(x0 + 0.3, y0); ctx.quadraticCurveTo(x0 + 3, (y0 + y1) / 2, x1 + w, y1); ctx.stroke();
    ctx.fillStyle = sand(0.78); ctx.beginPath(); ctx.ellipse(x1, y1 + 0.6, w * 3, 0.6, 0, 0, O.TAU); ctx.fill(); }
  // wind ripples: short arcs over the whole flank with a lit lip above each
  for (let i = 0; i < 70; i++) {
    const x = G.fx - 30 + (G.cx + 40 - G.fx) * hash(i * 13 + 2), sx = surf(x); if (sx < 3) continue;
    const y = -sx * (0.12 + 0.8 * hash(i * 17 + 5)), l = 4 + hash(i * 7) * 9;
    ctx.strokeStyle = sand(0.74); ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(x - l, y + 0.8); ctx.quadraticCurveTo(x, y - 0.9, x + l, y + 1.1); ctx.stroke();
    ctx.strokeStyle = sand(1.2); ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(x - l * 0.8, y + 0.2); ctx.quadraticCurveTo(x, y - 1.4, x + l * 0.7, y + 0.4); ctx.stroke();
  }
  // the service road: from the plain it switches back twice up the near face to the crest
  { const pts = [[G.fx + 10, -0.5], [G.fx + 150, -surf(G.fx + 150) * 0.32], [G.fx + 60, -surf(G.fx + 60) * 0.55 - 8], [G.cx - 30, -surf(G.cx - 30) * 0.7], [G.cx - 70, -surf(G.cx - 70) * 0.88], [G.cx - 4, -G.cy + 1]];
    const road = (w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); };
    road(2.6, sand(0.66)); road(1.8, sand(1.16)); ctx.setLineDash([1.2, 1.6]); road(0.25, sand(0.74)); ctx.setLineDash([]);
    // a rover parked on the second bend
    const [rx, ry] = pts[2]; ctx.fillStyle = dk([44, 42, 44], [214, 210, 200]); ctx.fillRect(rx + 2, ry - 2.6, 5, 1.8);
    ctx.fillStyle = '#f06a2c'; ctx.fillRect(rx + 2, ry - 1.2, 5, 0.3); ctx.fillStyle = dk([20, 20, 22], [50, 50, 54]);
    for (const w of [0, 1]) { ctx.beginPath(); ctx.arc(rx + 3 + w * 3, ry - 0.6, 0.65, 0, O.TAU); ctx.fill(); } }
  // the cable trench beside the track, with a junction box every 40 m (lit at night)
  { const ca = Math.cos(RAIL_A), sa = Math.sin(RAIL_A), at = d => [G.fx + d * ca + 2.4 * sa, -(d * sa) + 2.4 * ca];
    ctx.strokeStyle = sand(0.58); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(...at(4)); ctx.lineTo(...at(G.L)); ctx.stroke();
    for (let d = 20; d < G.L; d += 40) { const [x, y] = at(d); ctx.fillStyle = dk([40, 42, 46], [150, 154, 160]); ctx.fillRect(x - 0.9, y - 1.6, 1.8, 1.6);
      if (night > 0.3) { ctx.fillStyle = `rgba(130,215,255,${0.5 + 0.4 * night})`; ctx.fillRect(x - 0.2, y - 1.3, 0.4, 0.4); } } }
  // gravel and small stones on the plain round the foot
  for (let i = 0; i < 120; i++) { const x = A - 160 + (B - A + 300) * hash(i * 29 + 7); if (surf(x) > 1 && x > G.fx - 60 && x < B - 10) continue;
    const y = PAD_DROP * hash(i * 31) - 0.3, r = 0.25 + hash(i * 3 + 1) * 0.6;
    ctx.fillStyle = sand(0.55 + hash(i) * 0.25); ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r, 0, 0, O.TAU); ctx.fill(); }
}
// Rocks and boulders on the ridge and at its feet: each with a shadow, a face and a lit top.
function ridgeRocks(ctx, G, top, sand, X0, X1) {
  const rock = (x, y, r, i) => {
    ctx.fillStyle = 'rgba(10,6,4,0.28)'; ctx.beginPath(); ctx.ellipse(x + r * 0.5, y + 0.2, r * 1.5, r * 0.35, 0, 0, O.TAU); ctx.fill();
    ctx.fillStyle = sand(0.5 + hash(i * 3) * 0.12); ctx.beginPath(); ctx.moveTo(x - r, y);
    for (let k = 0; k <= 6; k++) { const a = Math.PI + k / 6 * Math.PI, rr = r * (0.7 + 0.45 * hash(i * 7 + k)); ctx.lineTo(x + Math.cos(a) * rr * 1.2, y + Math.sin(a) * rr * 0.9); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = sand(0.82); ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.6, r * 0.55, r * 0.22, -0.2, 0, O.TAU); ctx.fill(); };
  for (let i = 0; i < 26; i++) { const x = G.fx + (X1 - 6 - G.fx) * hash(i * 3 + 1), t = top(x); if (t < 4) continue;
    rock(x, -t * (0.08 + hash(i * 7) * 0.7), 0.8 + hash(i) * 1.8, i); }
  // boulder fields at both feet of the dune
  for (let i = 0; i < 14; i++) { const left = i < 8, x = left ? G.fx - 50 + hash(i * 41) * 40 : X1 - 30 + hash(i * 43) * 50;
    rock(x, PAD_DROP * (0.3 + hash(i * 5) * 0.6), 1 + hash(i * 9) * 2.6, i + 50); }
}
function railSite(ctx, UT, C) {
  const G = railGeom(), dk = (a, b, al = 1) => rgba(mixC(a, b, C.day), al), night = 1 - C.day;
  const sand = b => dk([40 * b, 33 * b, 30 * b], [214 * b, 180 * b, 136 * b].map(q => Math.min(255, q)));
  const ca = Math.cos(RAIL_A), sa = Math.sin(RAIL_A), X0 = G.fx - 30, X1 = G.cx + 140, FAR = 130;   // (FAR: the back slope, so the 213 m crest is a dune and not a cliff)
  // the ridge: a long dune whose spine carries the track, steep on the far side of the crest
  const top = x => x <= G.fx ? 0 : x <= G.cx ? (x - G.fx) * sa / ca : Math.max(0, G.cy * (1 - Math.pow((x - G.cx) / FAR, 2)));
  ctx.beginPath(); ctx.moveTo(X0 - 40, PAD_DROP);
  for (let x = X0 - 40; x <= X1; x += 2) { const y = x < G.fx ? Math.max(0, 6 * (1 - Math.pow((G.fx - x) / 70, 2))) : top(x) + 4 * Math.sin(Math.PI * Math.min(1, (x - G.fx) / (G.cx - G.fx))); ctx.lineTo(x, -y); }
  ctx.lineTo(X1, PAD_DROP); ctx.closePath();
  const g = ctx.createLinearGradient(0, -G.cy, 0, PAD_DROP); g.addColorStop(0, sand(1.08)); g.addColorStop(1, sand(0.82));
  ctx.fillStyle = g; ctx.fill();
  ridgeDetail(ctx, G, top, sand, dk, night, X0, X1);
  // the track: a raised bed, two rails, pylons down into the sand and coil rings that light in a wave toward the crest
  const along = d => [G.fx + d * ca, -(d * sa) - 1.6];
  const steel = dk([30, 32, 38], [88, 94, 102]), rail = dk([90, 96, 104], [214, 218, 222]);
  const [ax, ay] = along(-6), [bx, by] = along(G.L + 2);
  ctx.strokeStyle = steel; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.strokeStyle = rail; ctx.lineWidth = 0.45; ctx.beginPath(); ctx.moveTo(ax, ay - 0.9); ctx.lineTo(bx, by - 0.9); ctx.stroke();
  for (let d = 0; d <= G.L; d += 6) { const [x, y] = along(d); ctx.fillStyle = steel; ctx.fillRect(x - 0.3, y, 0.6, 2.4);
    const w = 0.4 + 0.6 * Math.max(0, Math.sin((d / G.L * 3 - UT * 1.6) * O.TAU));
    ctx.fillStyle = night > 0.25 ? `rgba(130,215,255,${0.35 + 0.6 * w * night})` : dk([60, 90, 110], [96, 150, 178]); ctx.fillRect(x - 0.5, y - 1.8, 1, 1.8); }
  // the crest: the throwing lip on two short towers with red lights, and the braking run beyond it that stops the empty sled
  ctx.save(); ctx.translate(G.cx, -G.cy - 1.6); ctx.scale(2, 2); ctx.translate(-G.cx, G.cy + 1.6);   // (the crest works at twice size, to match the long track)
  { const bx = G.cx + 9, by = -G.cy + 3;
    ctx.strokeStyle = steel; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(G.cx, -G.cy - 1.6); ctx.lineTo(bx, by - 1.6); ctx.stroke();
    ctx.fillStyle = dk([40, 40, 44], [206, 202, 194]); ctx.fillRect(G.cx - 6, -G.cy - 2.6, 12, 1.2);
    for (const s2 of [-1, 1]) { const tx = G.cx + s2 * 5.5; ctx.fillStyle = steel; ctx.fillRect(tx - 0.35, -G.cy - 9, 0.7, 7);
      const on = Math.floor(UT * 0.9 + (s2 > 0 ? 0.5 : 0)) % 2 === 0; ctx.fillStyle = on ? '#ff5a3c' : '#4a1a12'; ctx.fillRect(tx - 0.5, -G.cy - 10, 1, 1);
      if (on && night > 0.25) { const lg = ctx.createRadialGradient(tx, -G.cy - 9.5, 0, tx, -G.cy - 9.5, 6); lg.addColorStop(0, `rgba(255,90,60,${0.35 * night})`); lg.addColorStop(1, 'rgba(255,90,60,0)'); ctx.fillStyle = lg; ctx.fillRect(tx - 6, -G.cy - 15.5, 12, 12); } }
    // floodlights on the crest light the run at night
    if (night > 0.3) { const lg = ctx.createRadialGradient(G.cx - 4, -G.cy - 6, 0, G.cx - 4, -G.cy - 6, 40); lg.addColorStop(0, `rgba(255,230,190,${0.14 * night})`); lg.addColorStop(1, 'rgba(255,230,190,0)'); ctx.fillStyle = lg; ctx.fillRect(G.cx - 44, -G.cy - 46, 80, 80); }
  }
  ctx.restore();
  ridgeRocks(ctx, G, top, sand, X0, X1);
  // the sled itself: on the track under the rocket, and after the throw braking to a stop at the crest
  const pv = sc_vessels ? sc_vessels.find(x => x.onPad && x.mode === 'landed' && x.body === HOME) : null, pose = pv && railPose(pv, UT);
  const sd = !pose ? 0 : pose.dark && pose.r > Math.PI / 2 - RAIL_A - 1e-3 ? Math.max(0, (pose.x - G.fx) / ca) : G.L;
  { const pr = pv && pv.parts && pv.parts.length ? pv.parts : null, len = pr ? Math.max(18, partsHeight(pr) * VIS * 0.82) : 30, rr = pr ? railRad(pv) : 2.5;
    const run = pose && pose.dark ? pose.run || 0 : 0, d0 = pose && pose.dark ? sd : Math.max(0, G.L - len);
    const [x, y] = along(d0); ctx.save(); ctx.translate(x, y); ctx.rotate(-RAIL_A); railSled(ctx, len, rr, run, dk, steel, night, UT); ctx.restore(); }
  // the Rail Gate at the foot: a barrel-vault shed the sleds come out of, with its capacitor drums
  { const x0 = G.fx - 36, w = 28, h = 11;
    ctx.fillStyle = dk([40, 36, 34], [226, 218, 202]); ctx.beginPath(); ctx.moveTo(x0, PAD_DROP); ctx.lineTo(x0, -h * 0.5); ctx.quadraticCurveTo(x0, -h, x0 + 4, -h); ctx.lineTo(x0 + w - 4, -h); ctx.quadraticCurveTo(x0 + w, -h, x0 + w, -h * 0.5); ctx.lineTo(x0 + w, PAD_DROP); ctx.fill();
    ctx.fillStyle = night > 0.3 ? `rgba(255,214,150,${0.5 + 0.4 * night})` : dk([60, 70, 80], [150, 182, 196]); ctx.fillRect(x0 + 4, -h + 0.4, w - 8, 1);
    ctx.fillStyle = '#f06a2c'; ctx.fillRect(x0, -1.6, w, 0.5);
    for (let i = 0; i < 3; i++) { const x = x0 - 6 - i * 4.5; ctx.fillStyle = dk([40, 40, 44], [214, 210, 202]); ctx.fillRect(x - 1.6, -6, 3.2, 6 + PAD_DROP); ctx.fillStyle = night > 0.25 ? 'rgba(120,210,255,0.8)' : dk([60, 100, 120], [90, 150, 180]); ctx.fillRect(x - 1.6, -4, 3.2, 0.6); }
    // the control cab on legs at the shed's end, looking up the track, with its mast
    const cx = x0 + w + 3; ctx.fillStyle = steel; ctx.fillRect(cx - 2.2, -14, 0.5, 14); ctx.fillRect(cx + 1.7, -14, 0.5, 14);
    ctx.fillStyle = dk([40, 36, 34], [228, 222, 210]); ctx.fillRect(cx - 3.5, -18, 7, 4);
    ctx.fillStyle = night > 0.3 ? `rgba(255,214,150,${0.6 + 0.3 * night})` : dk([50, 60, 70], [90, 120, 136]); ctx.fillRect(cx - 3, -17.2, 6, 1.6);
    ctx.fillStyle = steel; ctx.fillRect(cx + 2, -26, 0.4, 8);
  }
}
function drawLaunchSite(ctx, UT, sky) {
  if (!siteFrame(ctx, UT)) return;
  const C = siteCols(sky);
  // the rest of your space center, on the low ground beside the pad: the same buildings as on the Base tab
  if (siteBase) {
    const u = 0.55, list = [{ b: 'hangar', l: siteBase.hangar }, { b: 'obs', l: siteBase.obs }, ...siteBase.plots];
    // (the buildings take their daylight from the site's own sun: they used the Base tab's last value, so a night
    // look seen there last stayed on the Assembly building through a daytime launch)
    baseSunS = siteSun(UT); baseDay = baseSunS.day;
    list.forEach((p2, i) => {
      if (!p2) return;
      ctx.save(); ctx.translate(padGeom().foot + 70 + i * 80, PAD_DROP); ctx.scale(u, u);
      drawBuilding(ctx, p2.b, p2.l, performance.now() / 1000, 1, null, true, siteBase.survey);
      ctx.restore();
    });
  }
  if (VES) { railSite(ctx, UT, C); ctx.restore(); return; }       // (Solace launches off a rail up a ridge: no tower here)
  // the deluge water tower: an off-white sphere on four tubular legs with X-bracing, a ring girder and catwalk at the
  // equator, a central riser and the feed line running along the ground to the pad. Same palette as the rest of the site.
  // (drawn at 0.55, like the base's other buildings here, so it matches the water tower on the Base tab)
  { const wx = -padGeom().foot - 30, R = 8.5, cy = -36, top = cy - R, legY = cy + R * 0.55;
    ctx.save(); ctx.translate(wx, PAD_DROP); ctx.scale(0.55, 0.55); ctx.translate(-wx, -PAD_DROP);
    const dk = (a, b) => rgba(mixC(a, b, C.day), 1);
    const steel = dk([26, 28, 32], [92, 98, 106]), steelLt = dk([40, 42, 46], [150, 156, 162]), steelDk = dk([16, 18, 21], [58, 62, 68]);
    // feed line to the pad, on low supports
    ctx.fillStyle = steelDk; ctx.fillRect(wx, PAD_DROP - 1.6, -wx - padGeom().D + 2, 1.1);
    for (let x = wx + 6; x < -padGeom().D - 2; x += 7) ctx.fillRect(x, PAD_DROP - 1.6, 0.5, 1.6);
    // back legs (in shadow), then the riser, then the front legs
    const legs = [[-R * 0.55, R * 0.42], [R * 0.55, R * 0.42]], foot = PAD_DROP;
    ctx.fillStyle = steelDk;
    for (const [a] of [[-R * 0.32], [R * 0.32]]) ctx.fillRect(wx + a - 0.35, legY, 0.7, foot - legY);
    ctx.fillStyle = steel; ctx.fillRect(wx - 0.6, legY, 1.2, foot - legY);                               // riser
    // X-bracing between the front legs, in three bays
    ctx.strokeStyle = steel; ctx.lineWidth = 0.28; ctx.beginPath();
    const bays = 3, span = foot - legY;
    for (let k = 0; k < bays; k++) {
      const y0 = legY + span * k / bays, y1 = legY + span * (k + 1) / bays;
      const xl0 = wx + legs[0][0] - (legs[0][1] * k / bays), xr0 = wx + legs[1][0] + (legs[1][1] * k / bays);
      const xl1 = wx + legs[0][0] - (legs[0][1] * (k + 1) / bays), xr1 = wx + legs[1][0] + (legs[1][1] * (k + 1) / bays);
      ctx.moveTo(xl0, y0); ctx.lineTo(xr1, y1); ctx.moveTo(xr0, y0); ctx.lineTo(xl1, y1);
      ctx.moveTo(xl1, y1); ctx.lineTo(xr1, y1);
    }
    ctx.stroke();
    // front legs: splayed tubes, lit on the left
    for (const [a, spl] of legs) {
      const g = ctx.createLinearGradient(wx + a - 0.6, 0, wx + a + 0.6, 0); g.addColorStop(0, steelLt); g.addColorStop(1, steelDk);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(wx + a - 0.55, legY); ctx.lineTo(wx + a + 0.55, legY);
      ctx.lineTo(wx + a + Math.sign(a) * spl + 0.6, foot); ctx.lineTo(wx + a + Math.sign(a) * spl - 0.6, foot); ctx.closePath(); ctx.fill();
      ctx.fillStyle = steelDk; ctx.fillRect(wx + a + Math.sign(a) * spl - 1.1, foot - 0.6, 2.2, 0.6);               // footing
    }
    // the sphere: off-white, shaded away from the light, darker at night
    const sg = ctx.createRadialGradient(wx - R * 0.38, cy - R * 0.42, R * 0.08, wx, cy, R);
    const body = mixC([40, 42, 46], [226, 224, 216], C.day);
    sg.addColorStop(0, rgba(mixC(body, [255, 255, 255], 0.35), 1)); sg.addColorStop(0.5, rgba(body, 1));
    sg.addColorStop(0.88, rgba(mixC(body, [0, 0, 0], 0.45), 1)); sg.addColorStop(1, rgba(mixC(body, [0, 0, 0], 0.62), 1));
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(wx, cy, R, 0, O.TAU); ctx.fill();
    // weld seams and the program stripe
    ctx.save(); ctx.beginPath(); ctx.arc(wx, cy, R, 0, O.TAU); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 0.15;
    for (const f of [-0.55, 0.55]) { ctx.beginPath(); ctx.ellipse(wx, cy + f * R, R * Math.sqrt(1 - f * f), R * 0.12, 0, 0, O.TAU); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(wx, cy, R * 0.25, R, 0, 0, O.TAU); ctx.stroke();
    ctx.fillStyle = '#f06a2c'; ctx.fillRect(wx - R, cy - R * 0.36, 2 * R, 0.42);
    ctx.restore();
    // equator ring girder with a catwalk rail
    ctx.fillStyle = steel; ctx.fillRect(wx - R - 0.8, cy - 0.35, 2 * R + 1.6, 0.7);
    ctx.strokeStyle = steelLt; ctx.lineWidth = 0.14; ctx.beginPath(); ctx.moveTo(wx - R - 0.8, cy - 1.3); ctx.lineTo(wx + R + 0.8, cy - 1.3);
    for (let x = wx - R - 0.8; x <= wx + R + 0.9; x += 1.4) { ctx.moveTo(x, cy - 1.3); ctx.lineTo(x, cy - 0.35); } ctx.stroke();
    // access ladder up one leg, vent and aviation light on top
    ctx.strokeStyle = steelLt; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.moveTo(wx - R * 0.55 - 0.9, legY); ctx.lineTo(wx - R * 0.55 - 0.9 - R * 0.42, foot); ctx.stroke();
    ctx.fillStyle = steel; ctx.fillRect(wx - 0.4, top - 1.2, 0.8, 1.3);
    ctx.fillStyle = (Math.floor(UT * 0.9) % 2) ? '#ff5a3c' : '#4a1a12'; ctx.fillRect(wx - 0.35, top - 1.8, 0.7, 0.6);
    ctx.restore();
    // the feed line still runs all the way to the pad
    ctx.fillStyle = steelDk; ctx.fillRect(wx, PAD_DROP - 1.2, -wx - padGeom().D + 2, 0.8);
    for (let x = wx + 6; x < -padGeom().D - 2; x += 7) ctx.fillRect(x, PAD_DROP - 1.2, 0.5, 1.2);
  }
  // fixed service tower sized to the rocket on the pad; its umbilical arms reach the vehicle and swing clear at T-3
  const pv = sc_vessels ? sc_vessels.find(x => x.onPad && x.mode === 'landed' && x.body === HOME) : null;
  // (a fixed structure: its height comes from the pad's level, the tallest rocket that pad can launch, never from
  // whatever happens to stand on it, so it does not jump when a rocket lifts off or a different one rolls out)
  const rh = padTowerRocketH(siteBase ? siteBase.pad : 1), th = Math.min(160, Math.max(24, rh + 8));
  if (globalThis.__probe) globalThis.__probe.push({ k: 'tower', UT, v: th });      // test hook: fixed scenery must keep its size
  let retract = 1;
  if (pv) { const m = pv.mission, left = m && m.t0 != null ? m.t0 - UT : 99; retract = smooth(3.2, 0.6, left); }
  const steel = rgba(mixC([30, 34, 40], [66, 72, 80], C.day), 1), steelD = rgba(mixC([18, 20, 24], [40, 44, 50], C.day), 1);
  const X0 = -19, X1 = -13;                      // tower footprint
  ctx.fillStyle = steelD; ctx.fillRect(X0 + 1.4, -th, X1 - X0 - 2.8, th);                 // elevator shaft behind the lattice
  ctx.fillStyle = steel; ctx.fillRect(X0, -th, 0.9, th); ctx.fillRect(X1 - 0.9, -th, 0.9, th);
  ctx.strokeStyle = steel; ctx.lineWidth = 0.35;
  ctx.beginPath();
  for (let y = 0; y < th; y += 6) { ctx.moveTo(X0, -y); ctx.lineTo(X1, -y - 6); ctx.moveTo(X1, -y); ctx.lineTo(X0, -y - 6); }
  ctx.stroke();
  // service floors every 6 m, with work lights at night
  for (let y = 6; y < th; y += 6) {
    ctx.fillStyle = steel; ctx.fillRect(X0 - 0.6, -y, X1 - X0 + 1.2, 0.5);
    if (C.day < 0.6 && (y / 6) % 2 === 0) { ctx.fillStyle = 'rgba(255,214,160,0.85)'; ctx.fillRect(X1 - 0.6, -y + 0.6, 0.5, 0.4); }
  }
  // hammerhead crane on the roof
  ctx.fillStyle = steel; ctx.fillRect(X0 - 2, -th - 1.2, X1 - X0 + 9, 1.2); ctx.fillRect(X0 + 3.5, -th - 5, 0.8, 5);
  ctx.strokeStyle = steel; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(X0 + 3.9, -th - 5); ctx.lineTo(X1 + 6.5, -th - 1.2); ctx.moveTo(X0 + 3.9, -th - 5); ctx.lineTo(X0 - 2, -th - 1.2); ctx.stroke();
  ctx.fillStyle = (Math.floor(UT * 1.2) % 2) ? '#ff5a3c' : '#4a1a12'; ctx.fillRect(X0 + 3.6, -th - 6, 0.7, 0.7);
  // umbilical arms: one to the booster, one to the upper stage, the crew-access arm near the top. They let go one after
  // another: the crew arm swings clear first, the upper-stage arm at T-2, the booster's "T-0" arm as the rocket lifts.
  // Each one's carrier plate pops off the vehicle with a burst of vapor, then the truss swings back (side-on it
  // foreshortens toward the tower) and settles against its stop with a little bounce.
  const pinfo = pv ? LA.modelFor(pv.parts.map(p => p.id), pv.rocket) : null;
  const halfW = hgt => pinfo ? (pinfo.M.fairing && hgt > rh - pinfo.M.fairing.h * VIS ? pinfo.M.fairing.w : pinfo.M.w) * VIS / 2 : 1.2;
  const arms = [0.3, 0.66, 0.9].map(f => Math.min(th - 4, rh * f));
  const left = pv && pv.mission && pv.mission.t0 != null ? pv.mission.t0 - UT : 99;
  const WIN = [[-0.1, -1.5], [2.6, 1.1], [5.2, 3.6]];          // [starts, done] in seconds before ignition, per arm
  const tNow = performance.now() / 1000;
  arms.forEach((ay, j) => {
    const [t1, t2] = WIN[j], f = pv ? Math.max(0, Math.min(1, (t1 - left) / (t1 - t2))) : 1;
    const plate = Math.min(1, f / 0.18), swing = Math.max(0, (f - 0.18) / 0.82);
    const since = t2 - left;                                   // seconds since this arm reached its stop
    const settle = f >= 1 && since < 3 ? Math.exp(-since * 2.2) * Math.sin(since * 9) * 0.07 : 0;
    const ang = Math.min(1, swing * swing * (3 - 2 * swing) + settle) * Math.PI / 2 * 0.94;
    const full = -halfW(ay) - X1 - 0.2, reach = Math.max(0.8, (full - plate * 0.5) * Math.cos(ang));
    const crew = j === 2, H0 = crew ? 1.8 : 1.1, shade = 1 - 0.35 * Math.sin(ang);     // turning away, it falls into shadow
    ctx.save(); ctx.translate(X1, -ay);
    // the truss: top and bottom chords with a zig-zag web, a walkway grating along the top
    const col = crew ? mixC([50, 50, 50], [150, 148, 142], C.day) : mixC([30, 34, 40], [66, 72, 80], C.day);
    ctx.fillStyle = rgba(col.map(c => c * shade), 1);
    ctx.fillRect(0, -H0 / 2 - 0.2, reach, 0.32); ctx.fillRect(0, H0 / 2 - 0.12, reach, 0.28);
    ctx.strokeStyle = rgba(col.map(c => c * shade * 0.8), 1); ctx.lineWidth = 0.16;
    ctx.beginPath(); for (let x = 0, up = true; x < reach - 0.2; x += 0.9, up = !up) { ctx.moveTo(x, up ? -H0 / 2 : H0 / 2); ctx.lineTo(Math.min(reach, x + 0.9), up ? H0 / 2 : -H0 / 2); } ctx.stroke();
    ctx.fillStyle = rgba(col.map(c => c * shade), 1); ctx.fillRect(0, -H0 / 2 - 0.2, 0.5, H0 + 0.4);          // hinge post
    if (crew) {
      // covered walkway with a lit strip, and the white room at the end where the crew boards
      ctx.fillStyle = rgba(mixC([40, 40, 42], [200, 198, 190], C.day).map(c => c * shade), 1); ctx.fillRect(0, -H0 / 2 - 1.1, reach, 0.9);
      if (C.day < 0.6) { ctx.fillStyle = 'rgba(255,220,170,0.7)'; ctx.fillRect(0.4, -H0 / 2 - 0.8, reach - 0.8, 0.2); }
      if (reach > 2) { ctx.fillStyle = rgba(mixC([60, 60, 62], [236, 234, 228], C.day).map(c => c * shade), 1); ctx.fillRect(reach - 1.6, -H0 / 2 - 1.4, 1.6, H0 + 1.5); }
    } else {
      // the bundle of hoses and cables, sagging under the arm and swaying a little in the wind, down to the plate
      ctx.strokeStyle = 'rgba(18,18,20,0.92)'; ctx.lineWidth = 0.22;
      for (let q = 0; q < 3; q++) {
        const sway = Math.sin(tNow * 1.3 + q + j) * 0.12 * (1 + swing * 2), sag = 0.5 + q * 0.22 + swing * 0.9;
        ctx.beginPath(); ctx.moveTo(0.6 + q * 0.4, H0 / 2); ctx.quadraticCurveTo(reach * 0.55 + sway, H0 / 2 + sag, reach - 0.3, 0.2 + q * 0.12); ctx.stroke();
      }
      // the carrier plate: snug against the stage, then popped off
      ctx.fillStyle = rgba(mixC([46, 48, 52], [120, 124, 128], C.day), 1); ctx.fillRect(reach - 0.35, -0.9, 0.35, 1.8);
    }
    ctx.restore();
    // vapor: the upper-stage arm vents boil-off while it is connected; every plate lets go in a burst
    const px0 = X1 + full, py0 = -ay, burst = !crew && f > 0 && f < 0.5 ? 1 - f / 0.5 : 0, vent = j === 1 && f === 0 && pv ? 0.55 : 0;
    if (burst > 0 || vent > 0) {
      for (let q = 0; q < 9; q++) {
        const ph2 = (tNow * 0.55 + q / 9) % 1, a = (vent * (1 - ph2) * 0.5 + burst * 0.7 * (1 - ph2)) ;
        const r = 0.4 + ph2 * (burst > 0 ? 3.2 : 2.2), dx = -ph2 * 2.5 + Math.sin(q * 2.1) * 0.8 + (burst > 0 ? -ph2 * 3 : 0), dy = ph2 * (burst > 0 ? 1.5 : 3.2);
        const g = ctx.createRadialGradient(px0 + dx, py0 + dy, 0, px0 + dx, py0 + dy, r);
        g.addColorStop(0, `rgba(240,244,250,${a})`); g.addColorStop(1, 'rgba(240,244,250,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px0 + dx, py0 + dy, r, 0, O.TAU); ctx.fill();
      }
    }
  });
  // lightning masts with catenary wire
  // (no free-standing lightning masts: at this scale they read as stray lines)
  ctx.restore();
}
// the concrete hardstand, drawn over the rocket's lower end: the flame dives into the trench and the
// exhaust leaves through tunnels on both flanks
// the pad grows with its level: a small deck for the first rockets, a broad hardstand for the heavy lifters
const PAD_DROP = 4;
function padGeom() { const L = Math.max(1, (siteBase && siteBase.pad) || 1); const D = 16 + 6 * L; return { D, foot: D + 16, tun: D + 7 }; }
function drawPadFront(ctx, UT, sky, v) {
  if (!siteFrame(ctx, UT)) return;
  const C = siteCols(sky), P = padGeom(), D = P.D;
  if (VES) {                                     // a small packed-sand landing apron at the launch point; the rocket leaves from the ridge
    ctx.fillStyle = rgba(mixC([30, 26, 24], [176, 150, 116], C.day), 1); ctx.fillRect(-14, 0, 28, PAD_DROP);
    ctx.fillStyle = 'rgba(240,106,44,0.8)'; ctx.fillRect(-10, 0, 20, 0.4);
    ctx.restore(); return;
  }
  const firing = v && v.thrusting && v.body === HOME && V.altitude(v, UT) < 60;
  const conc = mixC([26, 28, 32], [96, 96, 92], C.day);
  // the near face of the hardstand: weathered concrete, scorched toward the trench
  const g = ctx.createLinearGradient(0, 0, 0, PAD_DROP);
  g.addColorStop(0, rgba(mixC(conc, [255, 255, 255], 0.06), 1)); g.addColorStop(1, rgba(mixC(conc, [0, 0, 0], 0.5), 1));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-D, 0); ctx.lineTo(D, 0); ctx.lineTo(P.foot, PAD_DROP); ctx.lineTo(-P.foot, PAD_DROP); ctx.closePath(); ctx.fill();
  const sg = ctx.createLinearGradient(-D, 0, D, 0);
  sg.addColorStop(0, 'rgba(10,10,12,0)'); sg.addColorStop(0.5, 'rgba(10,10,12,0.45)'); sg.addColorStop(1, 'rgba(10,10,12,0)');
  ctx.fillStyle = sg; ctx.fillRect(-D, 0, 2 * D, PAD_DROP);
  // expansion joints and a curb along the deck edge
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let x = -D + 6; x < D; x += 6) ctx.fillRect(x, 0, 0.15, PAD_DROP);
  ctx.fillStyle = rgba(mixC(conc, [255, 255, 255], 0.18), 1); ctx.fillRect(-D, 0, 2 * D, 0.35);
  ctx.fillStyle = rgba(mixC(conc, [0, 0, 0], 0.25), 1); ctx.fillRect(-D, 0.35, 2 * D, 0.9);
  // the launch mount over the trench: a steel table on four legs; the rocket stands on its hold-downs
  const steel = rgba(mixC([24, 26, 30], [86, 90, 96], C.day), 1);
  ctx.fillStyle = '#08090b'; ctx.fillRect(-3, 0.4, 6, PAD_DROP - 0.4);
  ctx.fillStyle = steel; ctx.fillRect(-3.6, -1.1, 7.2, 0.7); ctx.fillRect(-3.4, -0.4, 0.8, 3.2); ctx.fillRect(2.6, -0.4, 0.8, 3.2);
  ctx.fillRect(-2.7, -1.8, 0.5, 0.7); ctx.fillRect(2.2, -1.8, 0.5, 0.7);
  if (firing) { ctx.fillStyle = `rgba(255,160,80,${0.4 + Math.random() * 0.2})`; ctx.fillRect(-2.6, 1.2, 5.2, 1.4); }
  // floodlights: at night, big lamps on the deck edge light the rocket on the mount, and keep it in their beams as it
  // climbs: they turn to follow it, stay lit on the ground as the pad drops out of view, and fade as it gets far off
  // (they used to switch off 8 s after liftoff, still in plain view, and only ever aimed 42 m up)
  { const alt = v && v.body === HOME ? V.altitude(v, UT) : Infinity;
    if (v && alt < 3000 && C.day < 0.45 && !(v.mission && v.mission.step === 'done')) {
      const nite = Math.min(1, (0.45 - C.day) / 0.25), far = 1 - smooth(500, 2600, alt);
      // where the rocket is in this pad's own frame (the frame is metres about the mount)
      const a = V.vAbs(v, UT), [sx, sy] = w2s(a.x, a.y), m0 = ctx.getTransform(), mi = m0.inverse(), dp = sc_dpr || 1;     // (the canvas's own pixel scale: it is capped below the phone's, and using the phone's aimed the beams off to the side)
      // (its height in this frame's units: metres drawn at VIS, through the screen scale)
      let hm = 40; try { hm = partsHeight(v.parts) * VIS; } catch (e) { /* keep 40 */ }
      const rp = mi.transformPoint({ x: sx * dp, y: sy * dp }), rh = Math.max(6, hm * T.scale * dp / (Math.hypot(m0.a, m0.b) || 1));
      const tx0 = rp.x, ty0 = rp.y - rh * 0.45 * Math.max(0.3, 1 - alt / 900), half0 = rh * 0.42 + 4;
      // the beams reach no higher than the top of the service tower: past that they still turn after the rocket, but end
      // there (a pad lamp lighting a rocket kilometres up looked like a searchlight)
      const thM = Math.min(160, Math.max(24, padTowerRocketH(siteBase ? siteBase.pad : 1) + 8));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const sd of [-1, 1]) {
        const lx = sd * (D - 2.5), ly = -2.2, cut = ty0 < -thM ? (ly + thM) / (ly - ty0) : 1;
        const tx = lx + (tx0 - lx) * cut, ty = ly + (ty0 - ly) * cut, half = half0 * Math.max(0.35, cut);
        const g = ctx.createLinearGradient(lx, ly, tx, ty);
        g.addColorStop(0, `rgba(255,240,210,${0.3 * nite * far})`); g.addColorStop(0.7, `rgba(255,240,210,${0.12 * nite * far})`); g.addColorStop(1, 'rgba(255,240,210,0)');
        // a cone from the lamp opening out to the rocket's width
        const dx = tx - lx, dy = ty - ly, dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl, ex = tx + dx / dl * half, ey = ty + dy / dl * half;
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(lx - nx * 0.8, ly - ny * 0.8); ctx.lineTo(ex - nx * half, ey - ny * half); ctx.lineTo(ex + nx * half, ey + ny * half); ctx.lineTo(lx + nx * 0.8, ly + ny * 0.8); ctx.closePath(); ctx.fill();
        // the lamp's own glare
        const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 4); lg.addColorStop(0, `rgba(255,246,224,${0.55 * nite})`); lg.addColorStop(1, 'rgba(255,246,224,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 4, 0, O.TAU); ctx.fill();
      }
      ctx.restore();
      // the lamp housings: a bank of three heads on a short stand, tilted at the rocket
      for (const sd of [-1, 1]) {
        const lx = sd * (D - 2.5), ang = Math.atan2(ty0 - -2.2, tx0 - lx);
        ctx.fillStyle = '#2a2e34'; ctx.fillRect(lx - 0.25, -1.6, 0.5, 1.6);
        ctx.save(); ctx.translate(lx, -2.2); ctx.rotate(ang);
        ctx.fillStyle = '#2a2e34'; ctx.fillRect(-0.9, -1.4, 1.5, 2.8);
        ctx.fillStyle = `rgba(255,246,224,${0.95 * nite})`; for (const o of [-0.9, 0, 0.9]) ctx.fillRect(0.55, o - 0.38, 0.22, 0.76);
        ctx.restore();
      }
    } }
  // sound-suppression deluge: from T-4 the deck floods, water fans up from the rainbirds on both sides of the mount
  { const m = v && v.mission, left = m && m.t0 != null ? m.t0 - UT : 99, on = v && v.body === HOME && left < 4 && left > -12 && V.altitude(v, UT) < 400;
    if (on) {
      const fade = Math.min(1, (4 - left) / 1.2) * Math.min(1, (left + 12) / 3), tN = performance.now() / 1000;
      // each rainbird throws a fan of water: droplets streaming out along arcs, with mist where they land
      for (const sd of [-1, 1]) for (let q = 0; q < 4; q++) {
        const x0 = sd * (4.4 + q * 1.1), hgt = 2.6 + q * 0.5 + Math.sin(tN * 3 + q) * 0.3, run = 4 + q * 0.8;
        for (let n = 0; n < 26; n++) {
          const u = (tN * 1.4 + n / 26 + q * 0.13) % 1, spread = (hash(n * 7 + q) - 0.5) * 0.5;
          const x = x0 + sd * run * u * (1 + spread * 0.3), y = -1 - hgt * 4 * u * (1 - u) * (1 + spread);
          ctx.fillStyle = `rgba(230,238,248,${0.55 * fade * (1 - u * 0.5)})`; ctx.fillRect(x - 0.09, y - 0.09, 0.18, 0.18);
        }
        const mx = x0 + sd * run, mg = ctx.createRadialGradient(mx, -0.8, 0, mx, -0.8, 2.2);
        mg.addColorStop(0, `rgba(235,242,250,${0.28 * fade})`); mg.addColorStop(1, 'rgba(235,242,250,0)');
        ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, -0.8, 2.2, 0, O.TAU); ctx.fill();
      }
      ctx.fillStyle = `rgba(200,215,230,${0.22 * fade})`; ctx.fillRect(-D, -0.25, 2 * D, 0.3);          // water sheeting across the deck
    } }
  // exhaust tunnels open on both slopes
  for (const sd of [-1, 1]) {
    // a low flame-duct outlet in the slope
    const x0 = sd * P.tun, w = 7, top = 1.6;
    ctx.fillStyle = rgba(mixC(conc, [0, 0, 0], 0.3), 1); ctx.fillRect(x0 - w / 2 - 0.6, top - 0.4, w + 1.2, PAD_DROP - top + 0.4);
    ctx.fillStyle = '#060708'; ctx.fillRect(x0 - w / 2, top, w, PAD_DROP - top);
    if (firing) { ctx.fillStyle = `rgba(255,150,70,${0.3 + Math.random() * 0.15})`; ctx.fillRect(x0 - w / 2 + 0.6, top + 1, w - 1.2, PAD_DROP - top - 1); }
  }
  // deck lamps (no halos) and a perimeter fence at the foot of the slope
  for (const x of [-D + 2, D - 2]) {
    ctx.fillStyle = steel; ctx.fillRect(x - 0.12, -7, 0.24, 7); ctx.fillRect(x - 1, -7, 1.2, 0.3);
    ctx.fillStyle = C.day < 0.6 ? 'rgba(255,214,160,0.95)' : rgba(mixC(conc, [255, 255, 255], 0.4), 1); ctx.fillRect(x - 0.9, -6.75, 0.7, 0.25);
  }
  ctx.strokeStyle = rgba(mixC([24, 26, 30], [110, 114, 118], C.day), 0.7); ctx.lineWidth = 0.12;
  ctx.beginPath(); for (const sd of [-1, 1]) { for (let x = P.foot + 4; x < P.foot + 50; x += 2.5) { ctx.moveTo(sd * x, PAD_DROP); ctx.lineTo(sd * x, PAD_DROP - 1.8); } ctx.moveTo(sd * (P.foot + 4), PAD_DROP - 1.6); ctx.lineTo(sd * (P.foot + 50), PAD_DROP - 1.6); } ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- rockets
// Drawn proportions: real launchers are slender (12-15 times as tall as wide) with short engines tucked under the stage,
// so tanks are drawn taller and engines shorter than the simulated parts. Everything visual measures with these.
const VF = { tank: 1.55, engine: 0.6 };
export const ph = id => PARTS[id].h * (VF[PARTS[id].cat] || 1);
const rawHeight = parts => parts.reduce((h, p) => h + ph(p.id || p), 0);
export const partsHeight = (parts, hint) => {
  const ids = parts.map(p => p.id || p), info = LA.modelFor(ids, hint);
  if (!info) return rawHeight(ids);
  return LA.modelHeight(info, true, rawHeight(ids.filter(id => PARTS[id].cat === 'payload')));
};
const fairingRange = ids => { const pi = ids.findIndex(id => PARTS[id].payload); return pi < 0 ? -1 : pi; };
// Draws a stack upward from (0,0) = bottom centre. k = px per metre. Returns pixel height.
// Drawn like a real launcher rather than a pile of parts: runs of tanks become one continuous stage body,
// an upper engine sitting on a separator hides inside a carbon interstage, lift engines sit in a thrust
// section with a cluster of bells, and a landing stage carries legs that fold down.
const WHITE = [234, 232, 226], CARBON = [38, 40, 45];
function stageBody(ctx, w, top, h, k, o) {
  cyl(ctx, -w / 2, top, w, h, o.color || WHITE);
  // faint weld lines and a cable raceway down one side
  ctx.fillStyle = 'rgba(0,0,0,0.07)';
  for (let y = top + 3.2 * k; y < top + h - k; y += 3.2 * k) ctx.fillRect(-w / 2, y, w, Math.max(0.4, k * 0.03));
  ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(w * 0.28, top + h * 0.04, Math.max(0.5, w * 0.05), h * 0.92);
  if (o.livery) {
    // graphite collar at the top of the booster with a thin signal stripe under it, a small serial at the base
    const bh = Math.min(h * 0.16, w * 0.9);
    cyl(ctx, -w / 2, top, w, bh, CARBON);
    ctx.fillStyle = '#f06a2c'; ctx.fillRect(-w / 2, top + bh + Math.max(0.6, k * 0.2), w, Math.max(0.6, k * 0.12));
    if (h > 20 * k / Math.max(1, k) && k > 3) { ctx.fillStyle = 'rgba(28,30,34,0.55)'; ctx.fillRect(-w * 0.18, top + h - 2.2 * k, w * 0.12, k * 0.9); ctx.fillRect(-w * 0.02, top + h - 2.2 * k, w * 0.2, k * 0.9); }
  }
  if (o.soot) {
    const g = ctx.createLinearGradient(0, top + h * 0.5, 0, top + h);
    g.addColorStop(0, 'rgba(40,36,32,0)'); g.addColorStop(1, `rgba(40,36,32,${0.45 * o.soot})`);
    ctx.fillStyle = g; ctx.fillRect(-w / 2, top + h * 0.5, w, h * 0.5);
  }
}
function interstage(ctx, w, top, h, k) {
  cyl(ctx, -w / 2, top, w, h, CARBON);
  ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let j = 1; j < 8; j++) ctx.fillRect(-w / 2 + w * j / 8, top, Math.max(0.4, w * 0.006), h);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-w / 2, top + h - Math.max(0.6, k * 0.12), w, Math.max(0.6, k * 0.12));
}
function gridFins(ctx, w, y, k, out) {
  const fw = w * 0.32, fh = w * 0.22;
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(sd * w / 2, y); ctx.rotate(sd * (out ? 0 : 1.25));
    ctx.fillStyle = '#4a4e55'; ctx.fillRect(sd < 0 ? -fw : 0, -fh / 2, fw, fh);
    ctx.strokeStyle = 'rgba(15,16,18,0.8)'; ctx.lineWidth = Math.max(0.4, k * 0.04);
    ctx.beginPath(); for (let j = 1; j < 4; j++) { const x = (sd < 0 ? -fw : 0) + fw * j / 4; ctx.moveTo(x, -fh / 2); ctx.lineTo(x, fh / 2); } ctx.stroke();
    ctx.restore();
  }
}
// legs: four on the stage, two seen side-on. 0 = folded flat against the body, 1 = down and locked
function legs(ctx, w, bottom, k, f, len) {
  // four carbon legs hinged at the base of the stage (two seen edge-on at the sides, one facing us). Folded, they lie
  // flat up the body; deployed, they swing down to about 30 degrees off vertical and a telescoping strut locks them.
  const L = len, lw = Math.max(1.2, w * 0.16), psi = f * (Math.PI - 0.55);
  const panel = (hx, hy, dx, dy, wid, shade) => {
    const nx = -dy, ny = dx, fx = hx + dx * L, fy = hy + dy * L;
    ctx.fillStyle = shade; ctx.beginPath();
    ctx.moveTo(hx + nx * wid * 0.6, hy + ny * wid * 0.6); ctx.lineTo(fx + nx * wid * 0.32, fy + ny * wid * 0.32);
    ctx.lineTo(fx - nx * wid * 0.32, fy - ny * wid * 0.32); ctx.lineTo(hx - nx * wid * 0.6, hy - ny * wid * 0.6); ctx.closePath(); ctx.fill();
    return [fx, fy];
  };
  // the leg facing us: seen end-on as it swings, then straight down
  const fl = L * Math.abs(Math.cos(psi)) * (psi > Math.PI / 2 ? 1 : -1);
  if (Math.abs(fl) > lw * 0.5) {
    ctx.fillStyle = '#1d1f23'; ctx.fillRect(-lw * 0.45, Math.min(bottom, bottom - (-fl)), lw * 0.9, Math.abs(fl));
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(-lw * 0.45, Math.min(bottom, bottom + fl), lw * 0.18, Math.abs(fl));
    if (psi > Math.PI / 2 && f > 0.8) { ctx.fillStyle = '#2b2d31'; ctx.beginPath(); ctx.ellipse(0, bottom + fl, lw * 0.9, lw * 0.28, 0, 0, O.TAU); ctx.fill(); }
  }
  for (const sd of [-1, 1]) {
    const hx = sd * (w / 2 + lw * 0.25), hy = bottom;
    const dx = sd * Math.sin(psi), dy = -Math.cos(psi);
    if (f > 0.03) {
      // telescoping pusher strut from the body down to the leg
      const sx0 = sd * w * 0.5, sy0 = bottom - L * 0.34, ex = hx + dx * L * 0.42, ey = hy + dy * L * 0.42;
      ctx.strokeStyle = '#6e7178'; ctx.lineWidth = Math.max(0.6, w * 0.05); ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = '#a9acb2'; ctx.lineWidth = Math.max(0.4, w * 0.03); ctx.beginPath(); ctx.moveTo(sx0 + (ex - sx0) * 0.5, sy0 + (ey - sy0) * 0.5); ctx.lineTo(ex, ey); ctx.stroke();
    }
    const [fx, fy] = panel(hx, hy, dx, dy, lw, '#1d1f23');
    // a light edge where the sun catches the carbon
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = Math.max(0.3, lw * 0.15);
    ctx.beginPath(); ctx.moveTo(hx - sd * lw * 0.3, hy); ctx.lineTo(fx - sd * lw * 0.16, fy); ctx.stroke();
    if (f > 0.8) { ctx.fillStyle = '#2b2d31'; ctx.beginPath(); ctx.ellipse(fx, fy, lw * 0.95, lw * 0.3, 0, 0, O.TAU); ctx.fill(); }   // foot pad
    ctx.fillStyle = '#3a3c41'; ctx.fillRect(hx - lw * 0.35, hy - lw * 0.35, lw * 0.7, lw * 0.7);                                      // hinge
  }
}
// rocket nozzles: sea-level bells are regeneratively cooled (fine tube texture, copper-dark throat, bright lip);
// vacuum nozzles have a short cooled section and a long thin radiative extension with stiffening rings
function nozzle(ctx, wt, wb, yt, yb, fire, vac) {
  const H = yb - yt;
  const path = () => { ctx.beginPath(); ctx.moveTo(-wt / 2, yt); ctx.lineTo(wt / 2, yt);
    ctx.bezierCurveTo(wt * 0.62, yt + H * 0.45, wb * 0.47, yb - H * 0.18, wb / 2, yb); ctx.lineTo(-wb / 2, yb);
    ctx.bezierCurveTo(-wb * 0.47, yb - H * 0.18, -wt * 0.62, yt + H * 0.45, -wt / 2, yt); ctx.closePath(); };
  const g = ctx.createLinearGradient(-wb / 2, 0, wb / 2, 0);
  if (vac) { g.addColorStop(0, '#16171a'); g.addColorStop(0.32, '#55575c'); g.addColorStop(0.5, '#8c8f94'); g.addColorStop(0.66, '#55575c'); g.addColorStop(1, '#141518'); }
  else { g.addColorStop(0, '#0f1012'); g.addColorStop(0.35, '#3e4146'); g.addColorStop(0.52, '#62656b'); g.addColorStop(0.7, '#36383d'); g.addColorStop(1, '#0d0e10'); }
  path(); ctx.fillStyle = g; ctx.fill();
  ctx.save(); path(); ctx.clip();
  // throat: darker and warm-tinted metal
  const tg = ctx.createLinearGradient(0, yt, 0, yt + H * 0.35); tg.addColorStop(0, vac ? 'rgba(80,52,36,0.55)' : 'rgba(96,58,38,0.6)'); tg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = tg; ctx.fillRect(-wb / 2, yt, wb, H * 0.35);
  if (!vac) {
    // cooling tubes: fine lines following the bell
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = Math.max(0.3, wb * 0.012);
    ctx.beginPath(); for (let q = -5; q <= 5; q++) { const f = q / 5.5; ctx.moveTo(f * wt / 2, yt); ctx.quadraticCurveTo(f * wt * 0.7, yt + H * 0.5, f * wb / 2, yb); } ctx.stroke();
  } else {
    // radiative extension: lighter, with two stiffener rings
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-wb / 2, yt + H * 0.28, wb, Math.max(0.5, H * 0.02)); ctx.fillRect(-wb / 2, yt + H * 0.62, wb, Math.max(0.5, H * 0.02));
  }
  if (fire) { const fg = ctx.createLinearGradient(0, yt, 0, yb); fg.addColorStop(0, 'rgba(255,170,90,0.45)'); fg.addColorStop(1, 'rgba(255,120,60,0.05)'); ctx.fillStyle = fg; ctx.fillRect(-wb / 2, yt, wb, H); }
  ctx.restore();
  ctx.fillStyle = vac ? 'rgba(200,200,204,0.5)' : 'rgba(170,172,176,0.55)'; ctx.fillRect(-wb / 2, yb - Math.max(0.4, H * 0.025), wb, Math.max(0.4, H * 0.025));   // lip
}
// what sits above a bell: turbopump, a gas-generator exhaust pipe, feed lines, the gimbal block
function powerhead(ctx, w, yt, yb, k) {
  const h = yb - yt;
  cyl(ctx, -w * 0.18, yt, w * 0.36, h, [64, 66, 71]);
  ctx.fillStyle = '#2a2c30'; ctx.fillRect(-w * 0.32, yt + h * 0.3, w * 0.2, h * 0.45);                      // turbopump
  ctx.strokeStyle = '#7d8086'; ctx.lineWidth = Math.max(0.4, w * 0.04);
  ctx.beginPath(); ctx.moveTo(-w * 0.22, yt + h * 0.6); ctx.quadraticCurveTo(-w * 0.42, yt + h * 0.9, -w * 0.4, yb + h * 0.9); ctx.stroke();   // turbine exhaust
  ctx.strokeStyle = '#a0937a'; ctx.lineWidth = Math.max(0.3, w * 0.025);
  ctx.beginPath(); ctx.moveTo(w * 0.15, yt); ctx.quadraticCurveTo(w * 0.32, yt + h * 0.4, w * 0.14, yb); ctx.stroke();                         // feed line
}
export function drawRocket(ctx, parts, k, opts = {}) {
  const ids0 = parts.map(p => p.id || p), info = opts.raw ? null : LA.modelFor(ids0, opts.rocket);
  // a payload on its own (separated from its rocket): the new stowed payload art
  if (!info && !legacyArt && !opts.raw && ids0.length && ids0.every(id => PARTS[id].cat === 'payload')) {
    let y = 0, ok = true;
    for (let i = ids0.length - 1; i >= 0; i--) { ctx.save(); ctx.translate(0, -y); ok = A2.payload(ctx, ids0[i], ph(ids0[i]), k, performance.now() / 1000); ctx.restore(); if (!ok) break; y += ph(ids0[i]) * k; }
    if (ok) return y;
  }
  if (info) {
    const pay = ids0.filter(id => PARTS[id].cat === 'payload');
    LA.setSkin(legacyArt ? null : A2.rocketSkin);
    const newPay = g => { let y = 0; for (const id of pay) { const h = ph(id) * k; g.save(); g.translate(0, -y); const ok = A2.payload(g, id, ph(id), k, performance.now() / 1000); g.restore(); if (!ok) return -1; y += h; } return y; };
    const hpx = LA.drawLauncher(ctx, info, k, opts, g => { if (!pay.length) return 0; if (!legacyArt) { const h = newPay(g); if (h >= 0) return h; } return drawRocket(g, pay, k, { raw: true }); });
    const bw = info.M.w * k * 0.9;
    if (opts.throttle > 0) {
      const src = LA.plumeSources(info, k), hM = opts.hM || hpx / k;
      // several bells: a flame from each, a little shorter, so they read as separate engines that merge further down
      const lift = LA.lastLegLift ? LA.lastLegLift() : 0;     // (on deployed legs the engines sit higher: the flame stays on them)
      for (const p of src) { ctx.save(); ctx.translate(p.x, -lift); if (opts.gimbal) ctx.rotate(opts.gimbal); drawPlume(ctx, p.w, opts.throttle, opts.P ?? 1, k, src.length > 1 ? hM * 0.8 : hM); ctx.restore(); }
    }
    if (opts.heat > 0.02) drawHeat(ctx, bw, hpx, opts.heat);
    return hpx;
  }
  let y = 0;
  const ids = parts.map(p => p.id || p), n = ids.length;
  const fr = opts.fairing ? fairingRange(ids) : -1;
  const below = i => (i + 1 < n ? ids[i + 1] : null);
  const firstDec = ids.findIndex(id => PARTS[id].decoupler);
  for (let i = n - 1; i >= 0; i--) {
    if (fr >= 0 && i <= fr) {
      const hM = ids.slice(0, fr + 1).reduce((h, id) => h + ph(id), 0) + 0.5;
      const w = Math.max(...ids.slice(0, fr + 1).map(id => PARTS[id].w)) * 1.14 * k;
      drawFairing(ctx, w, hM * k, y);
      y -= hM * k;
      break;
    }
    const id = ids[i], d = PARTS[id], w = d.w * k, isTop = i === 0, isBottom = i === n - 1;
    if (d.cat === 'tank') {
      // swallow the whole run of tanks of this width into one body
      let j = i, hM = 0;
      while (j >= 0 && PARTS[ids[j]].cat === 'tank' && PARTS[ids[j]].w === d.w && !(fr >= 0 && j <= fr)) { hM += ph(ids[j]); j--; }
      const h = hM * k, top = y - h;
      const booster = firstDec >= 0 && i > firstDec;               // below the first separator: the first stage
      stageBody(ctx, w, top, h, k, { livery: booster, soot: booster && opts.soot ? opts.soot : 0 });
      if (opts.sel != null && opts.sel >= j + 1 && opts.sel <= i) { ctx.fillStyle = '#f06a2c'; ctx.fillRect(-w / 2 - 2, top, 2, h); }
      // grid fins on a recoverable booster, near the top
      if (booster && opts.fins != null && PARTS[ids[n - 1]].cat === 'engine') gridFins(ctx, w, top + w * 0.5, k, opts.fins);
      // the lowest body carries the legs
      if (opts.legs != null && i === n - 2) legs(ctx, w, y, k, opts.legs, Math.min(h * 0.55, w * 3.0));
      y = top; i = j + 1;
      continue;
    }
    const h = ph(id) * k, top = y - h;
    ctx.save();
    switch (d.cat) {
      case 'engine': {
        const fire = opts.throttle > 0 && isBottom;
        const bl = below(i);
        if (bl && PARTS[bl].decoupler) {
          // an upper engine on a separator is hidden inside the interstage
          const dw = PARTS[bl].w * k, under = i + 2 < n ? PARTS[ids[i + 2]] : null;
          const iw = under ? (under.wTop || under.w) * k : dw;
          interstage(ctx, Math.max(iw, w * 0.9), top, h, k);
          ctx.restore(); y = top;
          continue;
        }
        if (id === 'eng_atom') {
          cyl(ctx, -w * 0.36, top, w * 0.72, h * 0.55, [58, 60, 66]);
          ctx.fillStyle = '#9fc7b5'; ctx.fillRect(-w * 0.36, top + h * 0.18, w * 0.72, Math.max(0.8, h * 0.025));
          // radiator panels folded along the reactor
          for (const sd of [-1, 1]) { ctx.fillStyle = '#d8d6d0'; ctx.fillRect(sd < 0 ? -w * 0.95 : w * 0.36, top + h * 0.04, w * 0.59, h * 0.4); ctx.fillStyle = 'rgba(0,0,0,0.15)'; for (let q = 1; q < 6; q++) ctx.fillRect(sd < 0 ? -w * 0.95 : w * 0.36, top + h * (0.04 + q * 0.066), w * 0.59, Math.max(0.3, h * 0.006)); }
          nozzle(ctx, w * 0.26, w * 0.66, top + h * 0.55, y, fire, true);
        } else if (id === 'eng_wisp' || id === 'eng_comet' || id === 'eng_ember') {
          // vacuum engine: small powerhead and a long, thin-walled radiative extension
          powerhead(ctx, w, top, top + h * 0.28, k);
          nozzle(ctx, w * 0.28, w * 0.98, top + h * 0.26, y, fire, true);
        } else {
          // lift engine. Under a booster: a thrust section with a heat shield and a cluster of bells.
          const skirt = h * (isBottom && n > 2 ? 0.36 : 0.3), bw0 = w;
          if (isBottom && n > 2) {
            cyl(ctx, -bw0 / 2, top, bw0, skirt, [42, 44, 48]);
            ctx.fillStyle = '#1a1b1e'; ctx.fillRect(-bw0 / 2, top + skirt - Math.max(0.6, k * 0.18), bw0, Math.max(0.6, k * 0.18));   // heat shield
            // a booster carries a cluster: we see a back row (set higher, in shadow) and a front row
            const big = d.w > 2, nw = bw0 / (big ? 3.2 : 2.9);
            const back = big ? [-0.5, 0.5] : [-0.55, 0.55], front = big ? [-1, 0, 1] : [0];
            for (const q of back) { ctx.save(); ctx.translate(q * nw * 1.02, 0); nozzle(ctx, nw * 0.4, nw * 0.92, top + skirt, y - nw * 0.25, fire, false); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-nw * 0.5, top + skirt, nw, y - nw * 0.25 - top - skirt); ctx.restore(); }
            for (const q of front) { ctx.save(); ctx.translate(q * nw * 1.02, 0); nozzle(ctx, nw * 0.42, big ? nw * 0.98 : nw * 1.15, top + skirt, y, fire, false); ctx.restore(); }
          } else {
            powerhead(ctx, w, top, top + skirt, k);
            nozzle(ctx, w * 0.36, w * 0.84, top + skirt, y, fire, false);
          }
        }
        break;
      }
      case 'structure': {
        if (d.wTop && isTop) {
          // a spent booster: its interstage is an open carbon cylinder at full width
          interstage(ctx, w, top, h * 1.4, k); ctx.restore(); y = top - h * 0.4; continue;
        }
        if (d.wTop) {
          // tapered interstage between a wide stage and a narrow one
          const wt = d.wTop * k;
          const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
          g.addColorStop(0, 'rgb(20,21,24)'); g.addColorStop(0.42, 'rgb(70,73,80)'); g.addColorStop(1, 'rgb(18,19,22)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w / 2, y); ctx.lineTo(w / 2, y); ctx.lineTo(wt / 2, top); ctx.lineTo(-wt / 2, top); ctx.closePath(); ctx.fill();
        } else {
          interstage(ctx, w, top, h, k);
          ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-w / 2, top + h * 0.45, w, Math.max(0.4, h * 0.08));
        }
        break;
      }
      case 'control': {
        if (isTop) {
          // ogive nose
          const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
          g.addColorStop(0, '#77746e'); g.addColorStop(0.4, '#f2f0ea'); g.addColorStop(1, '#5f5d58');
          const hh = Math.max(h, w * 1.6), tt = y - hh;
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w / 2, y); ctx.bezierCurveTo(-w / 2, tt + hh * 0.35, -w * 0.12, tt, 0, tt); ctx.bezierCurveTo(w * 0.12, tt, w / 2, tt + hh * 0.35, w / 2, y); ctx.closePath(); ctx.fill();
          ctx.restore(); y = tt; continue;
        }
        cyl(ctx, -w / 2, top, w, h, [210, 208, 202]);
        ctx.fillStyle = '#1c1f24'; ctx.fillRect(-w / 2, top + h * 0.4, w, h * 0.2);
        break;
      }
      case 'payload': {
        if (d.payload === 'sat') {
          cyl(ctx, -w * 0.38, top + h * 0.08, w * 0.76, h * 0.84, d.comm ? [190, 194, 200] : [196, 162, 92]);
          ctx.fillStyle = '#16203a'; ctx.fillRect(-w * 0.46, top + h * 0.15, w * 0.1, h * 0.7); ctx.fillRect(w * 0.36, top + h * 0.15, w * 0.1, h * 0.7);
          if (d.sci > 1) { ctx.fillStyle = '#e9eaec'; ctx.beginPath(); ctx.ellipse(0, top + h * 0.06, w * 0.22, h * 0.07, 0, 0, O.TAU); ctx.fill(); }
          if (d.comm) { ctx.strokeStyle = '#e9eaec'; ctx.lineWidth = Math.max(0.6, k * 0.06); ctx.beginPath(); ctx.moveTo(0, top + h * 0.08); ctx.lineTo(0, top - h * 0.12); ctx.stroke(); }
        } else {
          const band = { station: '#5b6068', lab: '#8fa8d0', hab: '#ece7dc', depot: '#d8a44a', hub: '#f06a2c', he3: '#9fc7b5', skimmer: '#9fc7b5', transport: '#6fa8dc' }[d.mod || d.payload] || '#8f949b';
          cyl(ctx, -w / 2, top, w, h, [226, 224, 218]);
          ctx.fillStyle = band; ctx.fillRect(-w / 2, top + h * 0.15, w, Math.max(0.8, h * 0.05));
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-w / 2, top + h * 0.5, w, Math.max(0.4, h * 0.02));
          // a Colonist Transport has a row of lit cabin windows
          if (d.payload === 'transport') { ctx.fillStyle = '#ffd88a'; const ws = Math.max(0.6, w * 0.1); for (let j = -1; j <= 1; j++) ctx.fillRect(j * w * 0.26 - ws / 2, top + h * 0.3, ws, Math.max(0.6, h * 0.08)); }
        }
        break;
      }
    }
    if (opts.sel === i) { ctx.fillStyle = '#f06a2c'; ctx.fillRect(-w / 2 - 2, top, 2, h); }
    ctx.restore();
    y = top;
  }
  if (opts.throttle > 0 && n) drawPlume(ctx, PARTS[ids[n - 1]].w * k, opts.throttle, opts.P ?? 1, k, opts.hM || partsHeight(ids));
  if (opts.heat > 0.02) drawHeat(ctx, PARTS[ids[n - 1]].w * k, -y, opts.heat);
  return -y;
}
// cylinder with soft side lighting
function cyl(ctx, x, y, w, h, c) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  const dk = mixC(c, [0, 0, 0], 0.55), md = mixC(c, [0, 0, 0], 0.12), hi = mixC(c, [255, 255, 255], 0.35);
  g.addColorStop(0, rgba(dk, 1)); g.addColorStop(0.28, rgba(md, 1)); g.addColorStop(0.42, rgba(hi, 1)); g.addColorStop(0.62, rgba(c, 1)); g.addColorStop(1, rgba(dk, 1));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
function cylShade(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(0.35, 'rgba(0,0,0,0)'); g.addColorStop(0.75, 'rgba(0,0,0,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
function bell(ctx, wt, wb, yt, yb, fire) {
  const g = ctx.createLinearGradient(-wb / 2, 0, wb / 2, 0);
  g.addColorStop(0, '#15171a'); g.addColorStop(0.35, '#6b7077'); g.addColorStop(0.5, '#9aa0a8'); g.addColorStop(1, '#16181b');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-wt / 2, yt); ctx.lineTo(wt / 2, yt);
  ctx.quadraticCurveTo(wb * 0.36, yt + (yb - yt) * 0.55, wb / 2, yb); ctx.lineTo(-wb / 2, yb);
  ctx.quadraticCurveTo(-wb * 0.36, yt + (yb - yt) * 0.55, -wt / 2, yt); ctx.closePath(); ctx.fill();
  if (fire) {
    const fg = ctx.createLinearGradient(0, yt, 0, yb);
    fg.addColorStop(0, 'rgba(255,150,60,0.7)'); fg.addColorStop(1, 'rgba(255,90,30,0.05)');
    ctx.fillStyle = fg; ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-wb / 2, yb - Math.max(0.5, (yb - yt) * 0.05), wb, Math.max(0.5, (yb - yt) * 0.05));
}
function drawFairing(ctx, w, h, y) {
  const top = y - h, cylH = h * 0.62;
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, '#7d8188'); g.addColorStop(0.3, '#e7e9ec'); g.addColorStop(0.42, '#ffffff'); g.addColorStop(0.7, '#d6d9dd'); g.addColorStop(1, '#6a6e75');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-w / 2, y); ctx.lineTo(-w / 2, y - cylH);
  ctx.bezierCurveTo(-w / 2, top + h * 0.12, -w * 0.12, top, 0, top);
  ctx.bezierCurveTo(w * 0.12, top, w / 2, top + h * 0.12, w / 2, y - cylH);
  ctx.lineTo(w / 2, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-Math.max(0.4, w * 0.012), top + h * 0.05, Math.max(0.8, w * 0.024), h * 0.95);
  ctx.fillStyle = 'rgba(20,22,26,0.85)'; ctx.fillRect(-w / 2, y - Math.max(0.8, h * 0.03), w, Math.max(0.8, h * 0.03));
  ctx.fillStyle = '#f06a2c'; ctx.fillRect(-w / 2, y - h * 0.2, w, Math.max(0.7, h * 0.035));        // the brand band
}
// Rocket exhaust. In thick air: a white-hot core at the nozzle with shock diamonds, then a long flame that cools from
// yellow-white through orange to a dull red as it mixes with the air, its edges torn by turbulence (soft blobs along
// the axis that wobble and flicker). Higher up the flame swells and pales; in vacuum it is a wide, faint, bluish bell.
const plumeN = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) + (hash(i + 1) - hash(i)) * u; };
function drawPlume(ctx, bw, thr, P, k, hM) {
  const t = performance.now() / 1000, vac = 1 - P, th = Math.max(0.15, thr);
  const fl = 0.93 + (plumeN(t * 23) - 0.5) * 0.12;
  const L = Math.max(bw * 5, hM * k * 0.85) * (0.4 + th * 0.65) * (1 + vac * 0.55) * fl;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // the flame only exists downstream of the nozzle exit: nothing of it is drawn over the bells or the stage
  ctx.save(); ctx.beginPath(); ctx.rect(-L * 8 - bw * 10, -Math.max(0.6, bw * 0.1), L * 16 + bw * 20, L * 4 + bw * 20); ctx.clip();
  // the air around it glows with the light of the flame (only in air)
  if (P > 0.05) {
    const hr = Math.min(L * 0.42, bw * 4), hy = L * 0.2, hg = ctx.createRadialGradient(0, hy, 0, 0, hy, hr);     // (around the hot upper flame; the clip keeps it off the rocket)
    hg.addColorStop(0, `rgba(255,170,90,${0.12 * P * th})`); hg.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, hy, hr, 0, O.TAU); ctx.fill();
  }
  // the turbulent flame
  const hot = [255, 248, 228], mid = mixC([255, 190, 92], [215, 226, 255], vac), cool = mixC([250, 108, 36], [140, 165, 235], vac), end = mixC([170, 52, 24], [100, 120, 200], vac);
  const N = 16;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), y = f * L * 0.92;
    const wob = (plumeN(t * 11 + i * 1.73) - 0.5) * bw * (f < 0.12 ? 0 : 0.12 + f * 0.5), pulse = 0.82 + plumeN(t * 17 + i * 3.1) * 0.36;
    const w = bw * (0.5 + f * (0.8 + vac * 1.9)) * (f < 0.12 ? 1 : pulse), h = Math.max(w * (1.6 + f * 0.6), L / N * 1.6);
    const col = f < 0.18 ? mixC(hot, mid, f / 0.18) : f < 0.55 ? mixC(mid, cool, (f - 0.18) / 0.37) : mixC(cool, end, (f - 0.55) / 0.45);
    const al = Math.min(1, Math.pow(1 - f, 1.1) * (0.95 - vac * 0.7) * (0.55 + th * 0.45) * (0.85 + pulse * 0.15));
    if (al < 0.01) continue;
    const g = ctx.createRadialGradient(wob, y, 0, wob, y, h);
    // near the nozzle the flame is a solid column the width of the bell; further down it softens and spreads
    const hard = 1 - smooth(0.05, 0.35, f);
    g.addColorStop(0, rgba(col, al)); g.addColorStop(0.45 + hard * 0.4, rgba(col, al * (0.45 + hard * 0.45))); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.save(); ctx.translate(wob, y); ctx.scale(w / h, 1); ctx.translate(-wob, -y);
    ctx.beginPath(); ctx.arc(wob, y, h, 0, O.TAU); ctx.fill(); ctx.restore();
  }
  // vacuum: the wide, faint expansion bell
  if (vac > 0.4) {
    const vl = L * 1.05, vg = ctx.createLinearGradient(0, 0, 0, vl), va = (vac - 0.4) / 0.6;
    vg.addColorStop(0, `rgba(205,220,255,${0.26 * va})`); vg.addColorStop(0.5, `rgba(170,190,255,${0.09 * va})`); vg.addColorStop(1, 'rgba(150,175,255,0)');
    ctx.fillStyle = vg; ctx.beginPath(); ctx.moveTo(-bw * 0.42, 0); ctx.quadraticCurveTo(-bw * 2.6, vl * 0.35, -bw * 3.4, vl); ctx.lineTo(bw * 3.4, vl); ctx.quadraticCurveTo(bw * 2.6, vl * 0.35, bw * 0.42, 0); ctx.closePath(); ctx.fill();
  }
  // white-hot core right at the nozzle
  const cl = bw * (1.1 + P * 1.4) * (0.7 + th * 0.4) * (1 - vac * 0.35);
  const cg = ctx.createLinearGradient(0, 0, 0, cl);
  cg.addColorStop(0, 'rgba(255,255,250,0.95)'); cg.addColorStop(0.6, 'rgba(255,240,200,0.55)'); cg.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(-bw * 0.5, 0); ctx.bezierCurveTo(-bw * 0.48, cl * 0.3, -bw * 0.3, cl * 0.7, 0, cl); ctx.bezierCurveTo(bw * 0.3, cl * 0.7, bw * 0.48, cl * 0.3, bw * 0.5, 0); ctx.closePath(); ctx.fill();
  // the exit plane: a bright disc exactly the bell's width, so the flame starts at the nozzle lip
  ctx.fillStyle = 'rgba(255,252,240,0.9)'; ctx.beginPath(); ctx.ellipse(0, 0, bw * 0.5, Math.max(0.6, bw * 0.1), 0, 0, O.TAU); ctx.fill();
  ctx.restore();
  // heat shimmer round the exhaust in thick air (at the pad and low down)
  if (P > 0.85 && thr > 0.05) shimmer(ctx, -bw * 1.4, L * 0.1, bw * 2.8, L * 0.9, 1.2 / Math.max(0.2, Math.hypot(ctx.getTransform().a, ctx.getTransform().b)), t);
  // shock diamonds: a few bright knots in the core, fading as the air thins
  if (P > 0.3) {
    for (let j = 1; j <= 4; j++) {
      const yy = j * bw * 0.62 * (1 + vac), s2 = bw * 0.15 * (1 - j * 0.16), a2 = 0.55 * (P - 0.3) / 0.7 * (1 - j * 0.18);
      const dg = ctx.createRadialGradient(0, yy, 0, 0, yy, s2 * 2.2); dg.addColorStop(0, `rgba(255,252,236,${a2})`); dg.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(0, yy, s2 * 1.4, s2 * 2.2, 0, 0, O.TAU); ctx.fill();
    }
  }
  ctx.restore();
}
// a cold-gas jet: a short white plume blowing sideways from the hull, quick to fade
function rcsJet(ctx, x, y, side, L) {
  ctx.save();
  const g = ctx.createLinearGradient(x, y, x + side * L, y);
  g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(0.35, 'rgba(230,236,245,0.45)'); g.addColorStop(1, 'rgba(220,228,240,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y - L * 0.06); ctx.lineTo(x + side * L, y - L * 0.28); ctx.lineTo(x + side * L, y + L * 0.28); ctx.lineTo(x, y + L * 0.06); ctx.closePath(); ctx.fill();
  ctx.restore();
}
// re-entry plasma around the leading (engine) end, streaming back past the body
function drawHeat(ctx, bw, hpx, heat) {
  const t = performance.now() / 1000;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const a = Math.min(1, heat);
  const g = ctx.createRadialGradient(0, bw * 0.3, 0, 0, bw * 0.3, bw * 2.4);
  g.addColorStop(0, `rgba(255,236,210,${0.8 * a})`); g.addColorStop(0.3, `rgba(255,140,90,${0.5 * a})`); g.addColorStop(1, 'rgba(255,80,120,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, bw * 0.3, bw * 2.4, 0, O.TAU); ctx.fill();
  const L = hpx * 1.9 + bw * 4, f = 0.9 + Math.sin(t * 40) * 0.1;
  const sg = ctx.createLinearGradient(0, 0, 0, -L);
  sg.addColorStop(0, `rgba(255,160,110,${0.45 * a})`); sg.addColorStop(1, 'rgba(255,90,160,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(-bw * 0.9 * f, 0); ctx.quadraticCurveTo(-bw * 1.4, -L * 0.5, 0, -L); ctx.quadraticCurveTo(bw * 1.4, -L * 0.5, bw * 0.9 * f, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Rockets are drawn VIS times their simulated size: the simulation keeps its small, well-tuned parts, while what you
// see has real launcher proportions (the Pathfinder stands ~30 m, the Colossus ~85 m).
export const VIS = 2;
export const BASE_DIR = -1;     // which way local +x runs along the ground (for framing)
// rocket draw scale (px per simulated metre): true scale, but never smaller than readable in the close flight view
function rocketK(v, isActive, mapMode) {
  const hM = partsHeight(v.parts) || 1;
  // (true scale beside a station or the Ark, so the rocket, the module it brought and the station all match)
  const besideBig = v.mission && (v.mission.dest === 'station' || v.mission.dest === 'ark') && (v.mission.step === 'final' || v.mission.step === 'return');
  if (!(isActive && !mapMode && !besideBig)) return T.scale;
  // the drawing keeps a minimum size on screen; when the stack gets shorter (a stage drops away) that size eases over a
  // couple of seconds instead of jumping, so the upper stage never visibly snaps bigger at separation
  const tgt = 56 / (hM * VIS), now = performance.now();
  if (v._rkAt !== now) { const dt = v._rkAt ? Math.min(0.1, (now - v._rkAt) / 1000) : 1; v._rk = v._rk == null || !isFinite(v._rk) ? tgt : v._rk + (tgt - v._rk) * Math.min(1, dt * 0.9); v._rkAt = now; }
  // pulling back from the climb into the map: the drawing shrinks with the view, down to about the map marker's size by
  // the hand-over, so a big rocket (the Colossus) doesn't hang huge over a small planet and then vanish into a dot
  const pull = skyAnchor ? smooth(0, 1, skyAnchor.f) : 0;
  return Math.max(T.scale, v._rk * (1 - 0.75 * pull));
}
// how far the drawing's centre of mass sits above the simulated one: none on the ground (the base stays on the pad), full in the air
const comLift = (v, UT) => v.mode === 'landed' ? 0 : smooth(0, 150, V.altitude(v, UT) - (v.comH || 0));
// how far above the drawn rocket's base its pivot sits: the simulated value on the pad, the drawing's own balance point in the air
const visCom = (v, UT) => { const f = comLift(v, UT); return (v.comH || 0) * (1 - f) + partsHeight(v.parts, v.rocket) * VIS * 0.4 * f; };
function heatOf(v, UT) {
  if (v.mode !== 'flight') return 0;
  const b = BODIES[v.body]; if (!b.atm) return 0;
  const s = V.vState(v, UT), alt = s.r - b.R, rho = b.atm.rho0 * V.pressure(v.body, alt);
  const w = O.omega(v.body), sp = Math.hypot(s.vx + w * s.y, s.vy - w * s.x);
  // only on the way down: climbing out there's no plasma, and the glow belongs on the leading (engine-first) end
  const vr = (s.x * s.vx + s.y * s.vy) / s.r;
  if (vr >= 0 || v.thrusting && !v.landing) return 0;
  // (a shallow entry from orbit still glows: it is the speed through the air that heats it, not the angle)
  return Math.min(1, 0.45 + -vr / Math.max(1, sp) * 4) * Math.min(1.2, Math.max(0, (rho * sp * sp * sp) / 1.5e7 - 0.05));
}
// what the eye sees turns smoothly: autopilot attitude flips, staging kicks and warp steps are eased out
function easeAng(v, key, target) {
  const now = performance.now(), tk = key + 't', dt = Math.min(0.1, Math.max(0, (now - (v[tk] || now)) / 1000));
  v[tk] = now;
  if (v[key] == null || !isFinite(v[key]) || dt === 0 && v[key] == null) { v[key] = target; return target; }
  const d = O.wrapPi(target - v[key]), step = d * Math.min(1, dt * 5), cap = 2.4 * dt;
  v[key] = O.wrapPi(v[key] + Math.max(-cap, Math.min(cap, step)));
  if (Math.abs(d) < 1e-4) v[key] = target;
  return v[key];
}
// the map arrow follows the velocity (or the heading while the engine burns) exactly, so it turns with the orbit even
// under heavy time warp; only when it switches between the two does it blend across, over a fraction of a second
function iconAngle(v, fire, target) {
  const now = performance.now();
  if (v._iaFire !== fire || v._ia == null) { if (v._ia != null) { v._iaFrom = v._ia; v._iaAt = now; } v._iaFire = fire; }
  let a = target;
  if (v._iaFrom != null) {
    const f = Math.min(1, (now - v._iaAt) / 450), e = f * f * (3 - 2 * f);
    a = O.wrapPi(target + O.wrapPi(v._iaFrom - target) * (1 - e));
    if (f >= 1) v._iaFrom = null;
  }
  v._ia = a; return a;
}
// in a far map view, a craft whose whole orbit is a few pixels across is just a dot whirling round its planet: leave it
// out (the planet stands for it) rather than draw a glyph spinning at time-warp speed
function tinyOrbit(v, UT) {
  if (v.body === 'sol' || v.mode === 'flight') return false;
  const r = v.mode === 'landed' ? BODIES[v.body].R : V.vState(v, UT).r;
  return r * T.scale < 14;
}
function drawVessel(ctx, v, UT, isActive, mapMode, hits) {
  if (v.gone) return;      // broken up: only its pieces are drawn now
  if (mapMode && tinyOrbit(v, UT)) return;
  let a = V.vAbs(v, UT);
  // on the map, something standing on a world turns with the world as it is drawn: under heavy warp the globe turns
  // on its steady visual clock (visRot), and a colony at the real angle raced round it on its own
  if (mapMode && v.mode === 'landed' && BODIES[v.body].R * T.scale < 1500) {
    const b = BODIES[v.body], p = O.bodyAbs(v.body, UT), u = visRot(v.body, UT) + v.surf, r = Math.hypot(a.x - p.x, a.y - p.y);
    a = { x: p.x + r * Math.cos(u), y: p.y + r * Math.sin(u) };
  }
  const [sx, sy] = w2s(a.x, a.y);
  // under heavy warp on the map an orbiter is shown waiting above its planet (see below): its tap target goes there
  // too (it stayed on the real, whirling position, where nothing was drawn)
  let pin = 0, px = sx, py = sy;
  if (mapMode && v.mode === 'rails' && v.el && v.el.e < 1) { const per = O.period(v.el); pin = isFinite(per) && per > 0 ? smooth(0.04, 0.2, sc_rate / per) : 0; }
  if (pin > 0.03) { const pb = O.bodyAbs(v.body, UT), [bx, by] = w2s(pb.x, pb.y), rr = Math.max(4, BODIES[v.body].R * T.scale); px = bx; py = by - rr - 9; }
  if (!v.scrap) hits.push({ type: 'vessel', id: v.id, sx: pin > 0.5 ? px : sx, sy: pin > 0.5 ? py : sy, r: 16 });      // (a lander being scrapped can't be picked: it's the colony's now)
  // (big things reach far from their centre point: zoomed in on a station, its core can be well off screen while the rest
  // of it fills the view, so the margin grows with its size on screen)
  // (on Solace's rail the rocket is drawn up to 450 m from where its physics stands: it was culled until the sled had run halfway)
  const rlC = !mapMode && v.kind === 'ship' && railPose(v, UT), cullM = reachOf(v) + (rlC ? Math.hypot(rlC.x, rlC.y) * T.scale : 0);
  if (sx < -cullM || sx > T.W + cullM || sy < -cullM || sy > T.H + cullM) return;
  if (v.mode === 'docked') return;
  const k = T.scale;
  // the map is a clean schematic: small glyphs for everything that is not the active craft, grouped where they overlap
  if (mapMode && v.kind !== 'ship') {
    // under heavy warp an orbiter laps its planet several times a second: its marker would jump about at random, so
    // it fades away and the orbit line stands for it until time slows
    // (the one you're following stays in sight: waiting just above the planet, like a pinned ship; it used to vanish)
    if (isActive && pin > 0.03) { ctx.globalAlpha = pin; mapGlyph(ctx, v, px, py, pin >= 0.5); ctx.globalAlpha = 1; }
    if (v.mode === 'rails' && v.el) { const per = O.period(v.el), rps = isFinite(per) && per > 0 ? sc_rate / per : 0, al = 1 - smooth(0.04, 0.2, rps); if (al < 0.03) return; ctx.globalAlpha = al; }
    mapGlyph(ctx, v, sx, sy, isActive && pin < 0.5); ctx.globalAlpha = 1; return;
  }
  if (v.kind === 'ship') {
    const hM = partsHeight(v.parts) || 1;
    if (hM * VIS * k > 10 || (isActive && !mapMode)) {
      // (a lander left standing at a colony is drawn true to scale beside it, not at the flight view's double size: it
      // towered over the whole colony)
      const kk = rocketK(v, isActive, mapMode) * (!isActive && !mapMode && v.mode === 'landed' && v.body !== HOME ? 1 / VIS : 1);
      // on the pad and right after liftoff the rocket stands exactly as it is; after that its attitude is eased
      // (standing on a world it points straight up from where it stands, worked out each frame: a lander left at a colony
      // isn't steered any more, and its stored heading stayed put while the world turned under it, tipping it over)
      const hd = v.mode === 'landed' ? (v._dh = (sv => Math.atan2(sv.y, sv.x))(V.vState(v, UT))) : easeAng(v, '_dh', v.heading + V.laneTurn(v, UT));
      ctx.save();
      // near the ground the exhaust disappears into the trench / ground instead of drawing over it
      if (groundClip && !mapMode && v.body === groundClipBody && V.altitude(v, UT) < 400) { const cp = new Path2D(); cp.rect(-10, -10, T.W + 20, T.H + 20); cp.addPath(groundClip); ctx.clip(cp, 'evenodd'); }
      ctx.translate(sx, sy); ctx.rotate(screenAngle(hd));
      const rl = !mapMode && railPose(v, UT);
      // on Solace's rail and just off it the rocket turns about its base, as it lay on the sled (turning it about its
      // centre of mass once it was flying made it leap sideways in the instant it left the rail)
      if (rl) { ctx.translate(rl.x * T.scale, -rl.y * T.scale); if (v.mode !== 'landed') ctx.translate(0, visCom(v, UT) * kk); ctx.rotate(rl.r); }
      const P = V.pressure(v.body, V.altitude(v, UT));
      const burning = (v.mode === 'flight' || v.mode === 'landed') && (v.thrusting || v.landing);
      const ramp = v.mode === 'landed' && v.holdUntil ? Math.max(0.25, Math.min(1, (UT - (v.holdUntil - 2.8)) / 1.6)) : 1;
      if (v.mode !== 'landed' && !rl) ctx.translate(0, visCom(v, UT) * kk);     // the position is the centre of mass
      // landing legs swing down for the last stretch of a powered landing and stay down on the ground
      const nowMs = performance.now(), ldt = Math.min(0.1, (nowMs - (v._legAt || nowMs)) / 1000); v._legAt = nowMs;
      const wantLegs = (v.landing && V.altitude(v, UT) < 3000) || (v.mode === 'landed' && v._legs > 0);
      if (wantLegs) v._legs = Math.min(1, (v._legs || 0) + ldt * 0.6); else if (v.mode !== 'landed') v._legs = 0;
      const back = !!(v.landing || (v.mission && /^return|reentry/.test(v.mission.step || '')));
      // (no separate smoke column: the trail itself leaves along the flame's axis, and two read as two trails)
      // being scrapped at a colony: robots cut it down from the top; only what is left below the cut is drawn
      const scrapP = v.scrap ? Math.max(0, Math.min(1, (v.scrap.done || 0) / v.scrap.dur)) : 0, hEst = partsHeight(v.parts, v.rocket) * kk * VIS;
      if (v.scrap) { ctx.save(); ctx.beginPath(); ctx.rect(-hEst, -hEst * (1 - scrapP * 0.93), hEst * 2, hEst * 2); ctx.clip(); }
      // (the flame dies away over a few tenths of a second when the engine cuts, at touchdown say, instead of vanishing
      // between one frame and the next)
      const thr0 = burning && !(rl && rl.dark) ? Math.max(0.3, v.throttle) * ramp * (rl && rl.lit != null ? Math.max(0.15, rl.lit) : 1) : 0, thrDt = Math.max(0, Math.min(0.1, (nowMs - (v._thrAt || nowMs)) / 1000)); v._thrAt = nowMs;
      // (a stamp from an earlier page clock, in an old save, gave a negative step that grew the flame without end: two
      // solid white bars thousands of metres long behind a coasting lander. The flame never exceeds full throttle.)
      const thrOld = Math.min(1.2, v._thrV || 0);
      v._thrV = thr0 >= thrOld ? thr0 : Math.max(thr0, thrOld - thrDt * 3.5);
      const hpx = drawRocket(ctx, v.parts, kk * VIS, { rocket: v.rocket, throttle: v._thrV, P, fairing: v.fairing, heat: heatOf(v, UT), hM,
        gimbal: v.landing === 'powered' && v.gimbal ? O.wrapPi(screenAngle(v.heading + v.gimbal) - screenAngle(v.heading)) : 0,
        legs: v._legs > 0 ? smooth(0, 1, v._legs) : null, fins: back && V.altitude(v, UT) < 80e3 ? true : null, soot: back ? 0.8 : 0 });
      if (v.scrap) { ctx.restore(); scrapWork(ctx, v, kk, hEst, scrapP, UT); }
      // the attitude thrusters sit on the upper stage's own structure: a pair just under the fairing (or payload adapter)
      // and a pair at the bottom of its tank, above the engines; never on the fairing that falls away or on an engine
      const an = LA.modelFor(v.parts.map(p => p.id), v.rocket) ? LA.lastAnchors() : null;
      const wpxA = (LA.modelFor(v.parts.map(p => p.id), v.rocket) || { M: { w: 1.25 } }).M.w * kk * VIS;
      const rcsTop = an && an.stTop != null ? an.stTop + wpxA * 0.35 - an.lift : -hpx * 0.72;
      // (where the fairing sits, for the halves to start from exactly there when it opens)
      if (an && an.stTop != null && v.fairing) v._fbOff = -an.stTop / (kk * VIS) - visCom(v, UT) / VIS;
      const rcsBot = an && an.bodyBot != null ? Math.max(an.bodyBot - wpxA * 0.3, rcsTop + wpxA * 0.4) - an.lift : -hpx * 0.3;
      // attitude thrusters: turning in space with the main engine off fires a nose jet and a tail jet on opposite sides
      const nowR = performance.now(), dtR = Math.max(1e-3, (nowR - (v._rcsAt || nowR)) / 1000) || 0.016;
      // measured against the local horizon, so simply following the orbit round (or time warp) doesn't fire them
      const sv0 = V.vState(v, UT), rel = O.wrapPi(hd - Math.atan2(sv0.y, sv0.x));
      const rate = v._rcsPrev == null || sc_rate > 4 ? 0 : O.wrapPi(rel - v._rcsPrev) / Math.min(0.1, dtR);
      v._rcsPrev = rel; v._rcsAt = nowR;
      v._rcsRate = (v._rcsRate || 0) * 0.7 + rate * 0.3;
      if (v.backOff != null && UT - v.backOff < 10 && UT >= v.backOff && hpx > 6 && sc_rate <= 1.01 && (UT - v.backOff < 4 || Math.sin((UT - v.backOff) * 1.3) > 0.6)) {      // (a long push, then trimming pulses)
        // backing away from what it just released: the nose thrusters fire forward in short pulses
        const info = LA.modelFor(v.parts.map(p => p.id), v.rocket), wpx = (info ? info.M.w : 1.25) * kk * VIS, e = UT - v.backOff;
        if (Math.sin(e * 9) > -0.2) for (const side of [-1, 1]) {
          const x = side * wpx / 2, y = rcsTop, L2 = Math.max(4, wpx * 1.2) * (0.8 + Math.random() * 0.2);
          const g = ctx.createLinearGradient(x, y, x + side * L2 * 0.3, y - L2); g.addColorStop(0, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(225,232,245,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - L2 * 0.05, y); ctx.lineTo(x + side * L2 * 0.3 - L2 * 0.22, y - L2); ctx.lineTo(x + side * L2 * 0.3 + L2 * 0.22, y - L2); ctx.lineTo(x + L2 * 0.05, y); ctx.closePath(); ctx.fill();
        }
      }
      // settling its attitude before a delivery: a few short pulses from the quads
      if (v.mission && v.mission.seq && UT - v.mission.seq.t0 < 3 && hpx > 6 && sc_rate <= 1.01) {
        const info = LA.modelFor(v.parts.map(p => p.id), v.rocket), wpx = (info ? info.M.w : 1.25) * kk * VIS, e = UT - v.mission.seq.t0;
        const pulse = (Math.floor(e * 2.2) % 2 === 0) ? 1 : -1;
        if (Math.sin(e * 13) > 0.3) for (const [yy, side] of [[rcsTop, -pulse], [rcsBot, pulse]]) rcsJet(ctx, side * wpx / 2, yy, side, Math.max(3, wpx * 0.8));
      }
      if (!burning && v.mode !== 'landed' && P < 0.01 && Math.abs(v._rcsRate) > 0.04 && hpx > 6) {
        const info = LA.modelFor(v.parts.map(p => p.id), v.rocket), wpx = (info ? info.M.w : 1.25) * kk * VIS;
        const sd = Math.sign(v._rcsRate), str = Math.min(1, Math.abs(v._rcsRate) / 0.4), fl = 0.75 + Math.random() * 0.25;
        for (const [yy, side] of [[rcsTop, -sd], [rcsBot, sd]]) rcsJet(ctx, side * wpx / 2, yy, side, Math.max(3, wpx * 1.1) * str * fl);
        if (isActive && nowR - (v._rcsSnd || 0) > 420) { v._rcsSnd = nowR; sfx.rcs(); }
      }
      ctx.restore();
    } else {
      // on the map the arrow shows where the craft is going (its heading only while the engine burns)
      const st = V.vState(v, UT), fire = v.mode === 'flight' && v.thrusting;
      // under heavy warp, a craft circling its planet many times a second whipped round it like a spinning top: it
      // fades from its orbit and is shown waiting just above the planet instead, pointing up, still (the orbit line
      // stays drawn)
      let pin = 0;
      if (v.mode === 'rails' && v.el && v.el.e < 1) { const per = O.period(v.el); pin = isFinite(per) && per > 0 ? smooth(0.04, 0.2, sc_rate / per) : 0; }
      // zoomed out to the whole system, the craft round a planet are a pile of arrows on a dot (a player found Terra
      // messy with them all turning there): the ones you aren't following become one quiet count beside the planet
      if (!isActive && v.body !== 'sol' && BODIES[v.body].R * T.scale < 8) {
        const pb = O.bodyAbs(v.body, UT), [bx, by] = w2s(pb.x, pb.y), g = shipPiles.find(q => q.b === v.body);
        if (g) g.n++; else shipPiles.push({ b: v.body, x: bx, y: by, n: 1 });
        return;
      }
      if (pin < 0.97) { ctx.globalAlpha = 1 - pin; icon(ctx, sx, sy, screenAngle(iconAngle(v, fire, fire ? v.heading : Math.atan2(st.vy, st.vx))), isActive ? '#ffffff' : '#8b9099', fire); ctx.globalAlpha = 1; }
      if (pin > 0.03) {
        const pb = O.bodyAbs(v.body, UT), [bx, by] = w2s(pb.x, pb.y), rr = Math.max(4, BODIES[v.body].R * T.scale);
        ctx.globalAlpha = pin; icon(ctx, bx, by - rr - 9, -Math.PI / 2, isActive ? '#ffffff' : '#8b9099', false); ctx.globalAlpha = 1;
      }
    }
  } else if (v.kind === 'ark') {
    const st = V.vState(v, UT), up = Math.atan2(st.y, st.x), t = performance.now() / 1000;
    if ((!isActive || mapMode) && !(v.id === sc_subject && !mapMode) && v.mode === 'rails' && v.el) {      // whipping round under heavy warp: fade into the orbit line
      const per = O.period(v.el), rps = isFinite(per) && per > 0 ? sc_rate / per : 0, al = 1 - smooth(0.04, 0.2, rps);
      if (al < 0.03) return;
      ctx.globalAlpha = al;
    }
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(screenAngle(up));
    const ao = Object.assign({ built: 0, cur: 0, prog: 0, t, mode: 'orbit' }, sc_ark || {});
    ctx.translate(((ao.slide || 0) + 88) * k, 0);        // centre the hull on the screen (the 220 m mirror drive makes it long at the stern)
    if (k * 955 > 46) {
      // drawn into a layer, then shaded by the sun across the hull: the side facing it a little bright, the far side in
      // deep shade (as the station's modules are), so the whole ship has form instead of lying flat
      const cv = ctx.canvas, tm = ctx.getTransform();
      if (!legacyArt && isActive && !mapMode && cv.width * cv.height < 1.2e7) {
        sunShaded(ctx, sx, sy, 140 * k, g => { if (!A2.ark(g, k, ao)) A.drawArk(g, k, ao); });
      } else if (legacyArt || !A2.ark(ctx, k, ao)) A.drawArk(ctx, k, ao);
    }
    else { ctx.strokeStyle = '#d6d0c2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke(); ctx.fillStyle = '#f06a2c'; ctx.fillRect(7, -3, 2, 6); }
    ctx.restore();
  } else if (v.kind === 'sat' || v.kind === 'station' || v.kind === 'outpost') {
    const st = V.vState(v, UT), up = Math.atan2(st.y, st.x), t = performance.now() / 1000;
    // under heavy time warp an orbiter would whip round its planet several times a second: let it fade into its orbit line
    if ((!isActive || mapMode) && !(v.id === sc_subject && !mapMode) && v.mode === 'rails' && v.el) {
      const per = O.period(v.el), rps = isFinite(per) && per > 0 ? sc_rate / per : 0;
      const al = 1 - smooth(0.04, 0.2, rps);
      if (al < 0.03) return;
      ctx.globalAlpha = al;
    }
    if (v.kind === 'outpost') {
      const anc = baseAnchor(v, sc_vessels);
      if (anc === v && v.mode === 'rails') {
        const mods = v.base ? v.base.modules : ['hub'];
        const sa = screenAngle(up), deck = !legacyArt && isActive && !mapMode && v.body === 'aurelia';      // (the art always trails its scoop)
        if (deck) skyhookDeck(ctx, v, sx, sy, sa, k, t);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(sa);
        if (k * (40 + mods.length * 8) > 40) {
          const ob = c2 => drawOrbitalBase(c2, mods, k, t, isActive && sc_sel && sc_sel.id === v.id ? sc_sel.idx : -1, isActive && !mapMode ? Object.assign(hits, { baseId: v.id }) : null, sx, sy, sa, (v.base && v.base.pop) || 0, v.body, deck);
          // up close it is shaded by the sun across its whole length, like the station's modules and the Ark
          if (!legacyArt && isActive && !mapMode && ctx.canvas.width * ctx.canvas.height < 1.2e7) sunShaded(ctx, sx, sy, (30 + mods.length * 4) * k, ob); else ob(ctx);
        }
        else { ctx.strokeStyle = '#c7ccd3'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 0, 2, 6, 0, 0, O.TAU); ctx.stroke(); ctx.fillStyle = '#f06a2c'; ctx.fillRect(-4, -1, 8, 2); }
        // the Aurelia Skyhook trails its scoop on a long tether down toward the cloud tops (what makes it a skyhook)
        if (legacyArt && v.body === 'aurelia' && v.base && v.base.modules.includes('skimmer') && k * 700 > 30 && !(isActive && !mapMode)) skyhookTether(ctx, k, t);
        ctx.restore();
      } else if (anc === v) {      // other outposts are part of the same base
        const mods = v.base ? v.base.modules : ['hub'], n = mods.length;
        const ang = (mapMode && BODIES[v.body].R * T.scale < 1500 ? visRot(v.body, UT) : O.rotAngle(v.body, UT)) + v.surf, sa = screenAngle(ang);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(sa);
        // (the colony you are watching is drawn in full at any zoom: a big one, zoomed out, used to turn into the map's
        // one-dome marker)
        if (k * 40 > 24 || (isActive && !mapMode)) { const hh = isActive && !mapMode ? Object.assign(hits, { baseId: v.id }) : null; drawLunarBase(ctx, mods, k, t, isActive && sc_sel && sc_sel.id === v.id ? sc_sel.idx : -1, hh, sx, sy, sa, { world: v.body, pop: (v.base && v.base.pop) || 0, night: 1 - visDay(v, UT), calm: 1 - smooth(0.04, 0.15, O.TAU / (BODIES[v.body].rot || 1e12) * (sc_rate || 1)), arrive: v._arrive }); }
        else { const s = 4 + Math.min(4, n); const g = ctx.createLinearGradient(-s, 0, s, 0); g.addColorStop(0, '#8d9198'); g.addColorStop(0.4, '#f2f3f5'); g.addColorStop(1, '#7a7e85'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#f06a2c'; ctx.fillRect(-1, -s - 3, 2, 3); }
        ctx.restore();
      }
    } else if (v.kind === 'sat') {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(screenAngle(up));
      if (k * 9 * SAT_SCALE > 22) { A.setUnfold(v._born ? (performance.now() - v._born - 900) / 7000 : 1); drawSat(ctx, v.sat.part, k, t); A.setUnfold(1); }
      else {
        const s = 4, comm = PARTS[v.sat.part].comm;
        ctx.fillStyle = 'rgba(70,96,170,0.9)'; ctx.fillRect(-s * 2.3, -s * 0.18, s * 1.7, s * 0.36); ctx.fillRect(s * 0.6, -s * 0.18, s * 1.7, s * 0.36);
        ctx.fillStyle = comm ? '#d7dbe2' : '#bfae88'; ctx.fillRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1);
      }
      ctx.restore();
    } else {
      ctx.save(); ctx.translate(sx, sy); const ang = screenAngle(up); ctx.rotate(ang);
      const L = stationLayout(v.station.modules), span = (L.right - L.left) + 10;
      if (k * span > 40) drawStation(ctx, v, k, t, isActive && sc_sel && sc_sel.id === v.id ? sc_sel.idx : -1, isActive && !mapMode ? hits : null, sx, sy, ang);
      else {
        const s = 4, mods = v.station.modules, colors = { core: '#5b6068', lab: '#7f93c9', hab: '#7fb39a', depot: '#c9a46a', array: '#3e5a96', ring: '#d9d4c6' };
        const total = mods.length * s * 1.1;
        ctx.fillStyle = 'rgba(70,96,170,0.85)'; ctx.fillRect(-s * 0.2, -s * 2.4, s * 0.4, s * 1.9); ctx.fillRect(-s * 0.2, s * 0.5, s * 0.4, s * 1.9);
        mods.forEach((m, i) => { const x = -total / 2 + i * s * 1.1; ctx.fillStyle = '#d9dce0'; ctx.fillRect(x, -s * 0.4, s, s * 0.8); ctx.fillStyle = colors[m]; ctx.fillRect(x + s * 0.1, -s * 0.4, s * 0.2, s * 0.8); });
      }
      ctx.restore();
    }
  }
  if (mapMode) {
    const b = O.bodyAbs(v.body, UT), [bx, by] = w2s(b.x, b.y);
    const lx = pin > 0.5 ? px : sx, ly = pin > 0.5 ? py : sy;          // (pinned above its planet under warp: named there)
    if (isActive && Math.hypot(lx - bx, ly - by) > 28) { const d = v.kind === 'ship' ? -20 : 20; { const hw = v.name.length * 4 + 7 + 14; labelAt(ctx, v.name, [[lx, ly + d], [lx, ly - d], [lx + hw, ly], [lx - hw, ly]], 'rgba(236,231,220,0.9)'); } }      // (beside it when above and below are taken)
  }  ctx.globalAlpha = 1;
}
// how far into its planet's shadow a point is (0 in sunlight, 1 in full night), for anything in space that isn't the
// craft you're flying, which gets the full treatment below: other craft near it, dropped stages, fairing halves
function shadowAt(body, ax, ay, UT) {
  const b = BODIES[body], bp = O.bodyAbs(body, UT), rx = ax - bp.x, ry = ay - bp.y, sl = Math.hypot(bp.x, bp.y) || 1;
  if (Math.hypot(rx, ry) < b.R + 70e3) return 0;                     // (in the air the sky's own light does it)
  const dxs = -bp.x / sl, dys = -bp.y / sl, along = rx * dxs + ry * dys, perp = Math.abs(rx * dys - ry * dxs);
  return along < 0 ? smooth(b.R * 1.02, b.R * 0.97, perp) : 0;
}
// a craft standing on another world at night goes dark with the colony round it, as far as the colony's own buildings
// do (a lander on Selene's pad stood bright white in the night beside the dark base). Terra's pad has its own lights.
function groundNight(v, UT, mapMode) {
  if (mapMode || v.kind !== 'ship' || v.body === HOME || !(v.mode === 'landed' || (v.mode === 'flight' && V.altitude(v, UT) < 3000))) return 0;
  return (1 - visDay(v, UT)) * 0.75;
}
// something drawn darker (a craft in a planet's shadow, a lander in a colony's night, the station's fixed-colour parts
// at night) without ctx.filter: Chrome runs a filter as a full-canvas pass for every fill and stroke drawn under it, so
// a station drawn darkened that way cost some 80 ms a frame (the slow, glitchy station at night). It is drawn into a
// layer instead, darkened there with one fill toward a night colour, and put down in one go (a layer per nesting depth)
// how far a craft's drawing can reach from its centre on screen (also what decides it is off screen altogether)
function reachOf(v) { return v.kind === 'ship' ? 400 : Math.max(400, (v.kind === 'station' ? stationReach(v) : v.kind === 'ark' ? 1240 : vesselSize(v) * 2.5) * T.scale); }
// a craft drawn darkened: a craft wholly off screen needs no layer at all (every craft in the planet's shadow used to
// cost a whole-screen layer each frame, seen or not)
function darkCraft(ctx, f, v, UT, draw) {
  if (!(f > 0.01)) return draw(ctx);
  const a = V.vAbs(v, UT), [sx, sy] = w2s(a.x, a.y), m = reachOf(v);
  if (sx < -m || sx > T.W + m || sy < -m || sy > T.H + m) return draw(ctx);
  return darkened(ctx, f, draw);
}
const DARK = []; let darkDepth = 0;
function darkened(ctx, f, draw, tint = '4,6,14') {
  if (!(f > 0.01)) return draw(ctx);
  const W = ctx.canvas.width, H = ctx.canvas.height;
  let cv = DARK[darkDepth]; if (!cv) cv = DARK[darkDepth] = document.createElement('canvas');
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.clearRect(0, 0, W, H);
  g.save(); g.setTransform(ctx.getTransform()); darkDepth++;
  try { draw(g); } finally { darkDepth--; g.restore(); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
  g.fillStyle = `rgba(${tint},${Math.min(1, f).toFixed(3)})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = 'none'; ctx.drawImage(cv, 0, 0); ctx.restore();
}
// In space the craft is lit by the real sun: drawn into a layer, then shaded away from the sun, and darkened
// when it passes through the planet's shadow (its windows and lights still read).
let litCv = null, vesselNight = 0;          // (how far into the planet's shadow the craft being drawn is)
function litVessel(ctx, v, UT, hits, dpr) {
  const W = Math.round(T.W * dpr), H = Math.round(T.H * dpr);
  if (!litCv || litCv.width !== W || litCv.height !== H) { litCv = document.createElement('canvas'); litCv.width = W; litCv.height = H; }
  const g = litCv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const a = V.vAbs(v, UT), [sx, sy] = w2s(a.x, a.y), [qx, qy] = w2s(0, 0);
  // in the planet's shadow? (worked out first: the modules are drawn for the night, hulls dimmed and windows lit)
  const b = BODIES[v.body], bp = O.bodyAbs(v.body, UT), rx = a.x - bp.x, ry = a.y - bp.y, sl = Math.hypot(bp.x, bp.y) || 1;
  const dxs = -bp.x / sl, dys = -bp.y / sl, along = rx * dxs + ry * dys, perp = Math.abs(rx * dys - ry * dxs);
  const shade = along < 0 ? smooth(b.R * 1.02, b.R * 0.97, perp) : 0;
  // (night in orbit is never pitch black: the planet's night side still glows and the station has its own lights, so
  // the hulls go most of the way to their night colours, not all of it: a player found it unreadably black)
  vesselNight = shade * 0.78; A2.lights.list = shade > 0.3 ? [] : null;
  // an orbital colony and the Ark are drawn with the kit's night colours too, so their windows light up and register
  // as lights (they had no night art: in the shadow they only faded to grey, with no lights at all)
  const kn = v.kind === 'outpost' || v.kind === 'ark' ? vesselNight : 0, kn0 = K.night(); if (kn) K.setNight(kn);
  try { drawVessel(g, v, UT, true, false, hits); } finally { vesselNight = 0; if (kn) K.setNight(kn0); }
  const lit = A2.lights.list; A2.lights.list = null;
  let ux = qx - sx, uy = qy - sy; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  const R = Math.max(40, Math.min(Math.max(T.W, T.H), vesselSize(v) * T.scale * (v.kind === 'ship' ? 1 : 1.3)));
  g.globalCompositeOperation = 'source-atop';
  const lg = g.createLinearGradient(sx + ux * R, sy + uy * R, sx - ux * R, sy - uy * R);
  lg.addColorStop(0, 'rgba(255,246,230,0.08)'); lg.addColorStop(0.45, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(4,6,14,0.5)');
  g.fillStyle = lg; g.fillRect(0, 0, T.W, T.H);
  // the shadow itself (lighter than before: the modules dim their own hulls for the night, and the lit windows have to read)
  // (a station's modules dim their own hulls for the night, so its overlay is light; a satellite, a ship, an orbital
  // base's ring and radiators, the Ark have no night art of their own and were left a pale grey in the dark: the night
  // bot's finding)
  if (shade > 0) { g.fillStyle = `rgba(4,6,14,${(v.kind === 'station' || kn ? 0.36 : 0.74) * shade})`; g.fillRect(0, 0, T.W, T.H);
    // planetshine: a faint cool light from the planet's night side (city lights, airglow, moonlight off the clouds) on
    // the side of the craft facing it, so its shape still reads in the shadow
    const pg2 = g.createLinearGradient(sx + ux * R, sy + uy * R, sx - ux * R * 0.6, sy - uy * R * 0.6);
    pg2.addColorStop(0, `rgba(96,122,170,${0.2 * shade})`); pg2.addColorStop(0.5, `rgba(80,100,146,${0.09 * shade})`); pg2.addColorStop(1, 'rgba(70,90,130,0)');
    g.fillStyle = pg2; g.fillRect(0, 0, T.W, T.H); }
  g.globalCompositeOperation = 'source-over';
  // and the lit windows glow out of the dark again, with a soft spill of light round each
  if (lit && lit.length) {
    const on = smooth(0.3, 0.8, shade); g.save(); g.globalCompositeOperation = 'lighter';
    for (const w of lit) {
      if (w.cv !== litCv) continue;
      g.setTransform(w.m); const c = w.c || [255, 190, 120], big = w.w * w.h > 40, sp = big ? Math.min(w.w, w.h) * 0.4 : Math.max(w.w, w.h) * 0.9;
      g.fillStyle = `rgba(${c},${(big ? 0.06 : 0.10) * on})`; g.fillRect(w.x - sp, w.y - sp, w.w + 2 * sp, w.h + 2 * sp);
      g.fillStyle = `rgba(${c},${(big ? 0.22 : 0.55) * on})`; g.fillRect(w.x, w.y, w.w, w.h);
    }
    g.restore();
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(litCv, 0, 0); ctx.restore();
}
let mapGlyphs = [], shipPiles = [];
function mapGlyph(ctx, v, x, y, on) {
  const near = !on && mapGlyphs.find(g => Math.hypot(g.x - x, g.y - y) < 9);
  if (near) { near.n++; return; }
  mapGlyphs.push({ x, y, n: 0 });
  ctx.save(); ctx.translate(x, y);
  const c = on ? '#f06a2c' : 'rgba(236,231,220,0.85)';
  ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = 1.2;
  if (v.kind === 'sat') { ctx.rotate(Math.PI / 4); ctx.fillRect(-2.2, -2.2, 4.4, 4.4); }
  else if (v.kind === 'station') {
    // a little station: the truss across, a big solar wing pair at each end and the pressurised modules in the middle
    // (it was a square with a dot)
    ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke();
    for (const x of [-7, 7]) { ctx.fillRect(x - 1.4, -5.6, 2.8, 4.6); ctx.fillRect(x - 1.4, 1, 2.8, 4.6); }
    ctx.beginPath(); ctx.moveTo(-2.6, 0); ctx.lineTo(2.6, 0); ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
  }
  else if (v.kind === 'ark') { ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke(); ctx.fillStyle = '#f06a2c'; ctx.fillRect(4, -3, 2, 6); }
  else if (v.kind === 'outpost') { ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(4, 3); ctx.lineTo(-4, 3); ctx.closePath(); ctx.stroke(); ctx.fillStyle = '#f06a2c'; ctx.fillRect(-1, -0.5, 2, 2); }
  ctx.restore();
  if (on) label(ctx, v.name, x, y + 14, 'rgba(236,231,220,0.9)');
}
// freighters between worlds: a faint supply line and a moving glyph (runs are timed, not flown, so this is a schematic)
// cargo runs in flight: each one's flight plan for the current leg (faint behind it, dashed orange ahead), and the
// craft itself with its engine lit on the burns. The one you are following is drawn brighter and labelled.
// a polyline cut to the screen (plus a margin): segments far off-screen are left out and long ones are trimmed, so the
// canvas never strokes (or dashes) paths millions of pixels long, which made the map crawl at a few frames a second
function clippedPath(ctx, pts) {
  const m = 60, x0 = -m, y0 = -m, x1 = T.W + m, y1 = T.H + m;
  ctx.beginPath();
  let open = false;
  for (let i = 1; i < pts.length; i++) {
    let [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    // Liang-Barsky clip of the segment to the rectangle
    const dx = bx - ax, dy = by - ay; let t0 = 0, t1 = 1, ok = true;
    for (const [pp, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
      if (pp === 0) { if (q < 0) { ok = false; break; } continue; }
      const r = q / pp;
      if (pp < 0) { if (r > t1) { ok = false; break; } if (r > t0) t0 = r; } else { if (r < t0) { ok = false; break; } if (r < t1) t1 = r; }
    }
    if (!ok) { open = false; continue; }
    const sx = ax + dx * t0, sy = ay + dy * t0, ex = ax + dx * t1, ey = ay + dy * t1;
    if (!open || t0 > 0) ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey); open = t1 >= 1;
  }
}
function drawFreightMap(ctx, UT) {
  for (const R0 of sc_runs) {
    const st = R0.st; if (!st) continue;
    const [px, py] = w2s(st.pos.x, st.pos.y);
    if (st.path) {
      const pts = st.path.map(p => w2s(p.x, p.y));
      // the screen size of the whole leg: skip drawing when it is a speck or far off-screen
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const vis = x1 > -50 && x0 < T.W + 50 && y1 > -50 && y0 < T.H + 50 && (x1 - x0 + y1 - y0) > 6;
      R0.span = x1 - x0 + y1 - y0;
      if (vis) {
        // split at the craft: what it has flown, and what is still ahead
        let k = 0, bd = 1e18; for (let i = 0; i < pts.length; i++) { const d = (pts[i][0] - px) ** 2 + (pts[i][1] - py) ** 2; if (d < bd) { bd = d; k = i; } }
        ctx.save(); ctx.lineWidth = R0.follow ? 1.4 : 1;
        ctx.strokeStyle = R0.follow ? 'rgba(236,231,220,0.35)' : 'rgba(236,231,220,0.12)';
        clippedPath(ctx, pts.slice(0, k + 1)); ctx.stroke();
        ctx.strokeStyle = R0.follow ? 'rgba(240,106,44,0.85)' : 'rgba(240,106,44,0.32)'; ctx.setLineDash([4, 5]);
        // (the dashes keep their places along the path: started afresh at the moving craft each frame they crawled
        // and shimmered along the whole line)
        { let L = 0; for (let i = 1; i <= k; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); ctx.lineDashOffset = L + Math.hypot(px - pts[k][0], py - pts[k][1]); }
        clippedPath(ctx, [[px, py], ...pts.slice(k + 1)]); ctx.stroke();
        ctx.restore();
      }
    }
    if (px < -40 || px > T.W + 40 || py < -40 || py > T.H + 40) continue;
    const [hx, hy] = w2s(st.pos.x + Math.cos(st.head || 0), st.pos.y + Math.sin(st.head || 0));
    const ang = Math.atan2(hy - py, hx - px) + Math.PI / 2;
    // engines point backwards along the path on a prograde burn, forwards on a braking burn
    icon(ctx, px, py, st.burn < 0 ? ang + Math.PI : ang, R0.follow ? '#ece7dc' : 'rgba(236,231,220,0.8)', !!st.burn);
    if (R0.follow) { label(ctx, `${R0.name} · ${st.label}`, px, py + 16, '#f06a2c'); }
    else if (st.path && R0.span > 160) label(ctx, R0.name.replace('Freighter ', ''), px, py + 13, 'rgba(236,231,220,0.5)');
  }
}
// the close-up of a followed freighter: the craft itself, nose along its way, engines lit on a burn (pointing ahead on
// a braking burn); berthed at the station it is drawn by the station, at its berth
function drawRunClose(ctx) {
  const R0 = sc_runs.find(x => x.follow); if (!R0 || !R0.st || !R0.st.path) return;
  const st = R0.st, [px, py] = w2s(st.pos.x, st.pos.y);
  const [hx, hy] = w2s(st.pos.x + Math.cos(st.head || 0), st.pos.y + Math.sin(st.head || 0));
  const fk = T.scale * VIS * 0.95, H = LA.freighterHeight() * fk, fire = !!st.burn, t = performance.now() / 1000;
  if (H < 4) return;
  ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(hy - py, hx - px) + Math.PI / 2 + (st.burn < 0 ? Math.PI : 0));
  ctx.translate(0, H / 2);                               // (centred on the craft, not its engine bell)
  if (fire) drawPlume(ctx, LA.FREIGHTER.w * fk * 0.75, 0.8, 0, fk, LA.freighterHeight());
  LA.drawFreighter(ctx, fk, { legs: 0, throttle: fire ? 1 : 0, time: t });
  ctx.restore();
}
function drawGlyphCounts(ctx) {
  ctx.save(); ctx.font = "500 9px 'GF Mono', monospace"; ctx.textBaseline = 'middle';
  for (const g of mapGlyphs) if (g.n) { ctx.fillStyle = 'rgba(236,231,220,0.55)'; ctx.fillText(`+${g.n}`, g.x + 6, g.y - 5); }
  // (the piles of craft round a far-zoomed planet: a small arrow and a count, low and to the right of it)
  for (const g of shipPiles) { icon(ctx, g.x + 9, g.y + 9, -Math.PI / 4, '#8b9099', false); ctx.fillStyle = 'rgba(236,231,220,0.6)'; ctx.fillText(`${g.n}`, g.x + 16, g.y + 13); }
  ctx.restore();
}
function icon(ctx, x, y, ang, color, burning) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  if (burning) { ctx.fillStyle = 'rgba(255,160,60,0.9)'; ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(0, 14 + Math.random() * 4); ctx.lineTo(3, 6); ctx.fill(); }
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(4.5, 6); ctx.lineTo(0, 3.5); ctx.lineTo(-4.5, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- trajectories
const PATCH_COLORS = ['rgba(236,231,220,0.9)', '#f06a2c', '#8fa8d0', '#d8a44a'];
// a part of a predicted path that has just appeared (an encounter found, a new sphere of influence) fades in, rather
// than popping up or sweeping across the map
const PATCH_SEEN = new Map();
export function drawPatches(ctx, patches, UT, o = {}) {
  if (!patches) return;
  const now = performance.now();
  ctx.save();
  ctx.lineWidth = o.width || 1.1;
  if (o.dash) ctx.setLineDash(o.dash);
  // the path inside a moon's sphere of influence (and anything after it) stays hidden until the craft is actually in
  // there; then it is the first patch, and fades in as a new one
  const encAt = patches.findIndex((P, k) => k > 0 && P.body !== patches[0].body && BODIES[P.body].parent === patches[0].body);
  patches.forEach((P, k) => {
    if (encAt > 0 && k >= encAt) return;
    const el = P.el;
    const tS = k === 0 ? Math.max(P.t0, o.from ?? UT) : P.t0;
    let nuS = O.nuAt(el, tS), nuE;
    if (P.end) nuE = O.nuAt(el, P.t1);
    else if (el.e < 1) nuE = nuS + O.TAU;
    else nuE = O.nuAt(el, P.t1);
    if (el.e < 1 && nuE <= nuS) nuE += O.TAU;
    // the path around a moon you are heading for is drawn round the moon where it is now (as the map shows it), not
    // where it will be at the encounter: that spot keeps moving as time passes and the path would sweep across the map
    const enc = k > 0 && P.body !== patches[0].body && BODIES[P.body].parent === patches[0].body;
    const ref = O.bodyAbs(P.body, k === 0 || enc ? UT : P.t0);
    const col = o.color || PATCH_COLORS[k % PATCH_COLORS.length];
    let fa = 1;
    if (o.fadeKey != null) {
      const key = o.fadeKey + ':' + k + ':' + P.body, s0 = PATCH_SEEN.get(key);
      const first = !s0 || now - s0.last > 600 ? now : s0.first;
      PATCH_SEEN.set(key, { first, last: now });
      fa = smooth(0, 700, now - first);
      if (PATCH_SEEN.size > 200) for (const [kk, vv] of PATCH_SEEN) if (now - vv.last > 5000) PATCH_SEEN.delete(kk);
    }
    if (fa <= 0.001) return;
    ctx.strokeStyle = col; ctx.globalAlpha = (o.alpha ?? (k === 0 ? 0.95 : 0.8)) * fa;
    ctx.beginPath();
    const N = 180;
    let started = false;
    for (let i = 0; i <= N; i++) {
      const nu = nuS + (nuE - nuS) * i / N;
      if (el.e >= 1 && Math.abs(Math.cos(nu) * el.e + 1) < 1e-3) continue;
      const s = O.stateFromNu(el, nu);
      if (!isFinite(s.x) || s.r < 0) continue;
      const [x, y] = w2s(ref.x + s.x, ref.y + s.y);
      if (Math.abs(x) > 1e6 || Math.abs(y) > 1e6) { started = false; continue; }
      started ? ctx.lineTo(x, y) : ctx.moveTo(x, y); started = true;
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    // (no apsis markers for a path round a world whose whole neighbourhood is a few pixels across: from the system view
    // Terra's escape leg is a speck, and its 'Pe' label would sit on top of the planets' names)
    if (o.markers !== false && (el.e >= 1 || O.apoR(el) * T.scale > 30) && (P.body === 'sol' || !BODIES[P.body].soi || BODIES[P.body].soi * T.scale > 40)) {
      const B = BODIES[P.body];
      const showAp = el.e < 1 && O.apoR(el) < B.soi;
      // near circular the apsides are ill-defined (they race round the orbit and swap as e -> 0 during a circularize burn):
      // fade the markers out instead of letting them flicker about
      const eA = el.e < 1 ? smooth(0.004, 0.015, el.e) : 1;
      // where the path meets the ground (the impact mark), so an apsis label next to it can sit on the other side
      // (not drawn while it sits right by the craft, early in a climb: there it says nothing yet and only crowds the name)
      const s0 = O.stateAt(el, tS), [x0, y0] = w2s(ref.x + s0.x, ref.y + s0.y);
      let hitXY = P.end === 'hit' ? (() => { const s = O.stateAt(el, P.t1); return w2s(ref.x + s.x, ref.y + s.y); })() : null;
      if (hitXY && k === 0 && Math.hypot(hitXY[0] - x0, hitXY[1] - y0) < 40) hitXY = null;
      const mark = (nu, text) => {
        if (eA <= 0.01) return;
        // (a point a hair behind the path's start still counts: burning right at the apsis, it sits on that edge every frame)
        // (the angle is brought into the same lap as the path's start, which flips between +pi and -pi when the ship
        // sits right at apoapsis: otherwise the marker counted as a lap away on every other frame and flickered)
        let n2 = nu; while (n2 < nuS - 0.06) n2 += O.TAU; while (n2 - O.TAU >= nuS - 0.06) n2 -= O.TAU;
        if (el.e < 1 ? n2 > nuE + 1e-6 : (nu < nuS - 0.06 || nu > nuE)) return;
        const s = O.stateFromNu(el, nu), [x, y] = w2s(ref.x + s.x, ref.y + s.y);
        ctx.globalAlpha = fa * eA; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, O.TAU); ctx.fill();
        ctx.font = "500 10px 'GF Mono', ui-monospace, monospace"; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        // the label goes right of its dot, or left if the impact mark or another label (a planet's name, a craft's) is
        // there; with no room either side only the dot is drawn
        // (with the same hysteresis as names: it keeps the side it had while that stays usable, so a readout creeping
        // along beside a craft's name doesn't swap sides or blink, and push the name about with it, frame to frame)
        const tw = text.length * 6.4, key = 'apsis:' + text.replace(/[\d.,]+/g, '#'), was = labelSlot.get(key);
        const free = (cx0, m) => !placedLabels.some(r => Math.abs(r.x - cx0) < (r.w + tw) / 2 + m && Math.abs(r.y - y) < 13 + m);
        const hitR = hitXY && Math.abs(hitXY[1] - y) < 12 && hitXY[0] > x - 4 && hitXY[0] < x + 14 + tw;
        const ok = sd => sd > 0 ? !hitR && free(x + 7 + tw / 2, was === 1 ? -1 : 2) : free(x - 7 - tw / 2, was === -1 ? -1 : 2);      // (holding on allows a pixel, never text on text)
        // right is home; a readout that has been pushed aside or hidden comes back there once it is clearly clear
        const side = was === -1 && ok(-1) && !(ok(1) && free(x + 7 + tw / 2, 6)) ? -1 : ok(1) ? 1 : ok(-1) ? -1 : 0;
        labelSlot.set(key, side);
        if (side) {
          ctx.textAlign = side > 0 ? 'left' : 'right';
          ctx.fillStyle = 'rgba(236,231,220,0.75)'; ctx.fillText(rename(text).toUpperCase(), x + 7 * side, y);
          placedLabels.push({ x: x + side * (7 + tw / 2), y, w: tw + 8 });       // vessel names keep clear of it
        }
      };
      if (k === 0 || P.body !== patches[0].body) {
        mark(0, `Pe ${fmtDist(O.periR(el) - B.R)}`);
        if (showAp) mark(Math.PI, `Ap ${fmtDist(O.apoR(el) - B.R)}`);
      }
      if (k > 0 && P.body !== patches[k - 1].body && B.kind !== 'star' && !enc) {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.setLineDash([3, 4]);
        const [bx, by] = w2s(ref.x, ref.y);
        ctx.beginPath(); ctx.arc(bx, by, Math.max(3, B.R * T.scale), 0, O.TAU); ctx.stroke();
        ctx.setLineDash(o.dash || []);
      }
      if (hitXY) {
        const [x, y] = hitXY;
        ctx.strokeStyle = '#ff7a45'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y + 5); ctx.moveTo(x + 5, y - 5); ctx.lineTo(x - 5, y + 5); ctx.stroke();
        placedLabels.push({ x, y, w: 12 });                                       // (names keep clear of the impact mark too)
        ctx.lineWidth = o.width || 1.1;
      }
    }
  });
  ctx.restore();
}

// ---------------------------------------------------------------- the whole map / flight scene
export function drawScene(ctx, W, H, dpr, sc) {
  mPoolI = 0;
  shimmerBudget = 3;
  const { UT, vessels, active, mapMode } = sc;
  const sky = mapMode ? null : skyState(UT);
  colDay = sky ? sky.day : 0.6;
  placedLabels = [];
  // low over the space center, the landscape behind the pad is the base's own: the same sky, sun, weather, hills and
  // town. It fades out as the camera climbs, handing over to the flight sky.
  siteF = 0; let siteDraw = null;
  if (!mapMode && !skyAnchor && sky && sky.id === HOME && active && sc.site) {
    const p = O.bodyAbs(HOME, UT), dx = T.cx - p.x, dy = T.cy - p.y, r = Math.hypot(dx, dy), camAlt = r - BODIES[HOME].R;
    siteF = Math.max(0, Math.min(1, (2600 - camAlt) / 1600));
    if (siteF > 0) {
      const [, gy] = w2s(p.x + dx / r * BODIES[HOME].R, p.y + dy / r * BODIES[HOME].R);
      // sideways movement along the ground scrolls the hills with parallax, the same way the base street does
      const site = O.rotAngle(HOME, UT) + LAUNCH_SITE, tang = O.wrapPi(Math.atan2(dy, dx) - site) * BODIES[HOME].R;     // (wrapped: the planet's turn angle keeps growing)
      // (with the ground far below the screen it is held a little way below it, far enough that even the highest
      // clouds, which sit higher on screen the more the view is zoomed in, stay out of sight: held at a fixed depth they
      // swung into view when a small rocket's close-up, zoomed in a long way, came back down)
      const zz = Math.max(0.06, Math.min(4, sc.zoom || 1));
      siteDraw = { gy: Math.max(40, Math.min(H * (2 + 0.8 * zz), gy)), scroll: 700 - tang * T.scale };
    }
  }
  // on another world's surface the stars drift very slowly across the sky, as that world turns. It runs on real time
  // (eased in and out), never on the game clock, so time warp can't send the stars whirling
  { const on = !mapMode && active && active.body !== HOME && (active.mode === 'landed' || (active.kind === 'outpost' && active.mode !== 'rails')) ? 1 : 0, nowS = performance.now() / 1000;
    const dtS = Math.min(0.1, Math.max(0, nowS - (starDriftAt || nowS))); starDriftAt = nowS;
    starDriftOn += (on - starDriftOn) * Math.min(1, dtS * 0.5); starDrift += dtS * 0.35 * starDriftOn; if (!on && starDriftOn < 0.02) { starDriftOn = 0; starDrift = 0; }      // (off a colony: one draw of the star field, not two)
    globalThis.__starDrift = starDrift; }
  drawSky(ctx, W, H, dpr, sky, UT);
  // under a heavy overcast (the upper deck closed over a storm) the sky is grey all the way up to it
  if (sky && sky.id === 'terra' && sky.alt < 13000) {
    const w = weatherNow(), oc = smooth(0.55, 0.95, w.cloud) * 0.6 + (w.rain || 0) * 0.3, a = Math.min(0.75, oc) * (1 - smooth(9000, 13000, sky.alt));
    if (a > 0.01) { ctx.fillStyle = `rgba(${sky.day > 0.5 ? '120,128,140' : '20,24,32'},${a})`; ctx.fillRect(0, 0, W, H); }
  }
  if (siteDraw) {
    ctx.save(); ctx.globalAlpha = siteF;
    // zoomed out over the pad, the town and hills behind it shrink with everything else (drawn at their own fixed size
    // they towered over a rocket that had shrunk away), and thin out as the view pulls back
    // It is drawn 1/z as big in every direction about the middle of the ground line, so after shrinking it still
    // reaches every edge (its own sky included: drawn short, its top edge showed as a line across the sky), and it
    // slides by the same distance on screen as the ground does (its slide was shrunk too, so it drifted against the
    // ground as you zoomed).
    // (at exactly the world's own zoom, so the town, hills and clouds never slide against the ground; the cached sky
    // behind them is made at a rounded size and stretched to fit, so a zoom that changes every frame doesn't redraw it)
    // (zoomed in, it grows the same way, drawn at a finer pixel scale so it stays sharp)
    const z = Math.max(0.06, Math.min(4, sc.zoom || 1)), gy = siteDraw.gy;
    let scW = W, scH = H, scG = gy, scS = siteDraw.scroll;
    if (z !== 1) {
      ctx.translate(W / 2, gy); ctx.scale(z, z); ctx.translate(-W / (2 * z), -gy / z);
      scW = W / z; scH = H / z; scG = gy / z; scS = 700 - (700 - siteDraw.scroll) / z - (W / (2 * z) - W / 2);
      ctx.globalAlpha = siteF * (0.35 + 0.65 * smooth(0.15, 0.6, z));
    }
    // (the sun and Selene are as far off as anything gets: they keep their size on screen at any zoom, and slide to the
    // flight sky's sun in screen terms, which in the scaled drawing is 1/z as far from the corner)
    const toZ = q => q ? { x: q.x / z, y: q.y / z } : q;
    siteScenery(ctx, scW, scH, scG, scS, performance.now() / 1000, sc.site.sun, Object.assign({ flight: true, blend: siteF, sunTo: toZ(skySunAt), moonTo: toZ(skyMoonAt), z, scroll0: siteDraw.scroll }, sc.site), dpr * Math.max(1, Math.round(z * 4) / 4), weatherNow());
    ctx.restore();
  }
  const hits = [];
  // body orbits
  ctx.lineWidth = 1;
  for (const id in BODIES) {
    const b = BODIES[id]; if (!b.parent) continue;
    const pp = O.bodyAbs(b.parent, UT), [px, py] = w2s(pp.x, pp.y), r = b.a * T.scale;
    if (r < 4 || r > 2e5) continue;
    const fade = r > 3000 ? Math.max(0, 1 - (r - 3000) / 20000) : 1;
    if (fade <= 0) continue;
    // waiting for a launch window: the two orbits that matter stand out
    const hot = sc.sysPair && sc.sysPair.includes(id);
    ctx.strokeStyle = hot ? 'rgba(240,106,44,0.45)' : `rgba(255,255,255,${0.1 * fade * (sky ? 1 - sky.a : 1)})`; ctx.lineWidth = hot ? 1.4 : 1; ctx.beginPath();
    if (!b.e) ctx.arc(px, py, r, 0, O.TAU);
    else { const NS = r > 600 ? 360 : 144; for (let i = 0; i <= NS; i++) { const th = i / NS * O.TAU, rr = O.orbitR(id, th), [sx, sy] = w2s(pp.x + rr * Math.cos(th), pp.y + rr * Math.sin(th)); ctx[i ? 'lineTo' : 'moveTo'](sx, sy); } }   // (Vesper's eccentric orbits)
    ctx.stroke(); ctx.lineWidth = 1;
  }
  if (VES && mapMode) mapComet(ctx, UT, w2s, sky);
  if (mapMode) for (const id in BODIES) {
    const b = BODIES[id]; if (!b.parent) continue;
    const r = b.soi * T.scale; if (r < 25 || r > 4e4) continue;
    const p = O.bodyAbs(id, UT), [x, y] = w2s(p.x, p.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.arc(x, y, r, 0, O.TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  // pulling back from the climb into the map: the close-up's own clouds, smoke and trail fade away as the view widens
  const pullA = skyAnchor ? 1 - smooth(0, 0.55, skyAnchor.f) : 1;
  // (they set their own alpha as they draw, so while fading they go through a layer that is faded as a whole)
  const faded = fn => { if (pullA >= 0.999) return fn(ctx); if (pullA <= 0.01) return;
    const L = fadeLayer(ctx.canvas.width, ctx.canvas.height), lc = L.getContext('2d'); lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, L.width, L.height); lc.setTransform(ctx.getTransform());
    fn(lc); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = pullA; ctx.drawImage(L, 0, 0); ctx.restore(); };
  faded(c => drawClouds(c, UT, sky, false));
  backdropGeo = null;
  if (sc.closeSpace && !mapMode) {
    // the backdrop planet (drawn smaller, to stand for a world far below) only once the real one's edge has left the
    // screen: with both on screen their two horizons showed as hard bands across the sky in the climb
    const cb = O.bodyAbs(sc.closeSpace.body, UT), [bx, by] = w2s(cb.x, cb.y), rr = BODIES[sc.closeSpace.body].R * T.scale;
    const gap = Math.hypot(bx - W / 2, by - H / 2) - rr - Math.hypot(W, H) / 2, vis = smooth(0, H * 0.6, gap);
    // (and only as the sky thins: in the blue of the upper air there is no planet-from-space to see yet)
    const a = (sc.closeSpace.fade ?? 1) * vis * (sky && sky.id === sc.closeSpace.body ? 1 - smooth(0.04, 0.3, sky.a) : 1);
    if (a > 0.005) { ctx.globalAlpha = a; drawBackdrop(ctx, sc.closeSpace, UT, []); ctx.globalAlpha = 1; }
    // (where that stand-in planet sits on screen, for anything drawn against its edge: the skyhook's cloud deck)
    backdropGeo = a > 0.5 ? (() => { const sv = { ...T }; setView(T.cx, T.cy, T.H * 0.3 / Math.max(sc.closeSpace.alt, 15e3), T.rot, T.W, T.H, T.oy); const [x, y] = w2s(cb.x, cb.y), r = BODIES[sc.closeSpace.body].R * T.scale; setView(sv.cx, sv.cy, sv.scale, sv.rot, sv.W, sv.H, sv.oy); return { body: sc.closeSpace.body, x, y, r }; })() : null;
  }
  sc_vessels = vessels; sc_UT = UT; sc_active = active; sc_rate = sc.rate || 1; sc_dpr = dpr || 1; groundClip = null; sc_freight = sc.freight || []; sc_yards = sc.yards || {}; sc_ark = sc.ark || null; sc_runs = sc.runs || []; sc_subject = sc.subject || null;
  FEATURE_SKIP.length = 0;
  for (const v of vessels) if (v.kind === 'outpost' && v.mode === 'landed') { const pop = (v.base && v.base.pop) || 0, Lb = baseLayout(v.base ? v.base.modules : ['hub'], pop); FEATURE_SKIP.push({ body: v.body, a: v.surf, w: Math.max(-Lb.left, Lb.right) + 30 + (pop >= 1 ? Math.min(56, pop / 2.2) * 2.7 : 0) }); }
  for (const id in BODIES) drawBody(ctx, id, UT, hits, mapMode || T.scale < 1e-4, sky);
  flushBodyLabels(ctx);
  drawLaunchSite(ctx, UT, sky);
  if (sc.wrecks && T.scale > 0.01) drawWrecks(ctx, UT, sc.wrecks, sky);
  // orbit lines only in the far (map) view
  if (mapMode) {
    for (const v of vessels) {
      if (v === active || v.mode !== 'rails' || !v.el || tinyOrbit(v, UT)) continue;
      const per = O.period(v.el);
      const P = v.kind === 'ship' && v.pred ? v.pred[0] : { body: v.body, el: v.el, t0: UT, t1: UT + (isFinite(per) ? per : 1e6), end: null };
      drawPatches(ctx, [P], UT, { color: '#8b9099', alpha: v.kind === 'ship' ? 0.35 : 0.16, width: 1, markers: false });
    }
    if (active && active.pred && active.mode !== 'landed') drawPatches(ctx, active.pred, UT, { markers: true, fadeKey: active.id });
    drawSiteMark(ctx, UT, active && active.kind === 'ship' && active.mode !== 'landed' ? w2s(...(a => [a.x, a.y])(V.vAbs(active, UT))) : null);
  }
  sc_vessels = vessels; sc_sel = sc.selModule; siteBase = sc.base || null;
  updateSmoke(active, UT, sc.realDt || 0, sky);
  faded(c => drawSmoke(c, UT, active, mapMode, sky, false));
  drawDebris(ctx, UT, active, mapMode);
  mapGlyphs = []; shipPiles = [];
  // (other craft in space go dark in the planet's shadow too, like the one you're flying: a freighter at the station, a
  // satellite near it; they were left lit in the night)
  // a colony's backdrop (its sky band, far crater rims, the town behind it) is drawn with the colony, so anything
  // standing on the ground by it must come after it: landed colonies first, and when you're watching one, the craft
  // landed on that world after it (a lander on Selene's pad was half hidden behind the far hills)
  const landedOutpost = q => q.kind === 'outpost' && q.mode === 'landed';
  const deferLanded = active && landedOutpost(active) && !mapMode ? active.body : null;
  const late = [];
  const order = vessels.filter(q => q !== active && landedOutpost(q)).concat(vessels.filter(q => q !== active && !landedOutpost(q)));
  for (const v of order) {
    if (deferLanded && v.mode === 'landed' && v.body === deferLanded && v.kind !== 'outpost') { late.push(v); continue; }
    const sh = !mapMode && v.kind !== 'outpost' && v.mode !== 'landed' ? (() => { const a = V.vAbs(v, UT); return shadowAt(v.body, a.x, a.y, UT); })() : groundNight(v, UT, mapMode);
    darkCraft(ctx, 0.8 * sh * (v.kind === 'station' ? 0.69 : 1), v, UT, c => drawVessel(c, v, UT, false, mapMode, hits));
  }
  if (mapMode) { drawWreckMarks(ctx, UT, sc.wrecks); drawGlyphCounts(ctx); }
  if (active) {
    const inSpace = !mapMode && active.kind !== 'outpost' ? (active.mode === 'rails' || V.altitude(active, UT) > 70e3) : (!mapMode && active.kind === 'outpost' && active.mode === 'rails');
    if (legacyArt && inSpace && active.kind === 'outpost' && active.body === 'aurelia' && active.base && active.base.modules.includes('skimmer')) {      // (the current art draws its own tether and scoop)
      // the skyhook's tether reaches far outside the lit close-up of the base, so it is drawn straight onto the scene
      const s0 = V.vState(active, UT), a0 = V.vAbs(active, UT), [tx, ty] = w2s(a0.x, a0.y);
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(screenAngle(Math.atan2(s0.y, s0.x))); skyhookTether(ctx, T.scale, performance.now() / 1000); ctx.restore();
    }
    const gn = inSpace ? 0 : groundNight(active, UT, mapMode);
    if (inSpace) litVessel(ctx, active, UT, hits, dpr);
    else darkened(ctx, 0.8 * gn, c => drawVessel(c, active, UT, true, mapMode, hits));
    for (const v of late) darkCraft(ctx, 0.8 * groundNight(v, UT, mapMode), v, UT, c => drawVessel(c, v, UT, false, mapMode, hits));
    drawDebris(ctx, UT, active, mapMode, true);                // fairing halves in front of the craft
  }
  // cargo runs last on the map, so their labels only take the space the craft you are flying left free
  if (mapMode) drawFreightMap(ctx, UT);
  if (!mapMode) drawRunClose(ctx);
  if (!mapMode) drawPadFront(ctx, UT, sky, active);
  faded(c => drawSmoke(c, UT, active, mapMode, sky, true));
  drawSparks(ctx, UT, active, mapMode);
  faded(c => drawClouds(c, UT, sky, true));
  // the same weather as the space center while a rocket is low over Terra (on the pad, and the first few km)
  if (!mapMode && active && active.body === HOME && active.kind === 'ship') {
    const alt = V.altitude(active, UT), wx = baseWx = weatherNow();
    if (alt < 9500 && wx.rain > 0.01) { const f = 1 - smooth(5000, 9500, alt), t = performance.now() / 1000; ctx.save(); ctx.globalAlpha = f; baseRain(ctx, W, H, H + 40, t, wx, siteSun(UT)); ctx.restore(); }
  }
  drawPings(ctx, UT, vessels);
  return hits;
}

// on the map: a small cross where each wreck lies, with how much scrap is left
// on the map: where the space center is on Terra (turning with the planet as it is drawn), a small orange marker on
// the surface with a short tick outward, and its name once the planet is big enough on screen
function drawSiteMark(ctx, UT, craft) {
  const b = BODIES[HOME], rpx = b.R * T.scale;
  if (rpx < 5 || rpx > 40000) return;
  const p = O.bodyAbs(HOME, UT), ra = rpx < 1500 ? visRot(HOME, UT) : O.rotAngle(HOME, UT), u = LAUNCH_SITE + ra;
  const [x, y] = w2s(p.x + b.R * Math.cos(u), p.y + b.R * Math.sin(u)), [cx, cy] = w2s(p.x, p.y);
  if (x < -20 || x > T.W + 20 || y < -20 || y > T.H + 20) return;
  let nx = x - cx, ny = y - cy; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
  const tl = Math.min(10, 4 + rpx * 0.05), tx = x + nx * tl, ty = y + ny * tl;
  ctx.save();
  ctx.strokeStyle = 'rgba(240,106,44,0.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.fillStyle = '#f06a2c'; ctx.strokeStyle = 'rgba(10,12,16,0.85)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(tx, ty - 3.2); ctx.lineTo(tx + 3.2, ty); ctx.lineTo(tx, ty + 3.2); ctx.lineTo(tx - 3.2, ty); ctx.closePath(); ctx.fill(); ctx.stroke();
  // (its name steps aside while the craft you're watching flies right over it: the craft's own name matters more there)
  if (rpx > 22) {
    ctx.font = "500 9px 'GF Mono', ui-monospace, monospace"; ctx.textBaseline = 'middle';
    // (the side it's on holds until the mark is clearly round the other way: it flipped sides frame by frame under warp)
    const was = labelHold.get('sc-side'), right = was ? (was.r ? nx >= -0.45 : nx >= 0.05) : nx >= -0.2;
    labelHold.set('sc-side', { r: right, on: true, t: 0 }); ctx.textAlign = right ? 'left' : 'right';
    const lx = tx + (right ? 6 : -6), ly = ty + ny * 2;
    if (holdVis('spacecenter', !(craft && Math.hypot(craft[0] - x, craft[1] - y) < 70) && !placedLabels.some(r => Math.abs(r.x - lx) < (r.w + 80) / 2 && Math.abs(r.y - ly) < 12))) {
      ctx.fillStyle = 'rgba(236,231,220,0.8)'; ctx.fillText('SPACE CENTER', lx, ly);
      placedLabels.push({ x: lx + (right ? 36 : -36), y: ly, w: 76 });
    }
  }
  ctx.restore();
}
function drawWreckMarks(ctx, UT, wrecks) {
  if (!wrecks || !wrecks.length) return;
  const b = BODIES[HOME], p = O.bodyAbs(HOME, UT), ra = O.rotAngle(HOME, UT);
  if (b.R * T.scale < 30) return;
  for (const w of wrecks) {
    const ang = w.surf + ra, [x, y] = w2s(p.x + b.R * Math.cos(ang), p.y + b.R * Math.sin(ang));
    ctx.strokeStyle = 'rgba(240,106,44,0.9)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3); ctx.stroke();
    label(ctx, `Wreck · ${Math.max(0, Math.round(w.scrap))}`, x, y + 12, 'rgba(240,106,44,0.75)');
  }
}
function drawWrecks(ctx, UT, wrecks, sky) {
  const b = BODIES[HOME], p = O.bodyAbs(HOME, UT), ra = O.rotAngle(HOME, UT), day = sky ? sky.day : 0.3;
  for (const w of wrecks) {
    const ang = w.surf + ra, [sx, sy] = w2s(p.x + b.R * Math.cos(ang), p.y + b.R * Math.sin(ang));
    if (sx < -200 || sx > T.W + 200 || sy < -200 || sy > T.H + 200) continue;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(screenAngle(ang)); const k = Math.max(T.scale, 0.04); ctx.scale(k, k);
    ctx.fillStyle = rgba(mixC([30, 30, 32], [120, 120, 124], day), 1);
    ctx.save(); ctx.rotate(0.5); ctx.fillRect(-6, -3, 12, 3); ctx.restore();
    ctx.fillRect(8, -2, 5, 2); ctx.fillRect(-16, -1.5, 4, 1.5);
    ctx.fillStyle = 'rgba(120,120,130,0.25)'; ctx.beginPath(); ctx.ellipse(0, -10 - Math.sin(UT * 0.5) * 2, 8, 5, 0, 0, O.TAU); ctx.fill();
    ctx.restore();
  }
}

let backdropGeo = null;
let sc_vessels = [], sc_sel = null, sc_freight = [], sc_yards = {}, sc_ark = null, sc_runs = [], sc_UT = 0;
// ---------------------------------------------------------------- effects
// pings: soft rings when a new asset comes online
const pings = [];
export function ping(id) { pings.push({ id, t: performance.now() }); }
function drawPings(ctx, UT, vessels) {
  const now = performance.now();
  for (let i = pings.length - 1; i >= 0; i--) {
    const p = pings[i], age = (now - p.t) / 1800;
    if (age > 1) { pings.splice(i, 1); continue; }
    const v = vessels.find(x => x.id === p.id); if (!v) continue;
    const a = V.vAbs(v, UT), [x, y] = w2s(a.x, a.y);
    for (const k of [0, 0.35]) {
      const q = age - k; if (q < 0 || q > 0.65) continue;
      const e = q / 0.65;
      ctx.strokeStyle = `rgba(240,106,44,${0.7 * (1 - e)})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, y, 6 + e * 34, 0, O.TAU); ctx.stroke();
    }
  }
}
// Effects near the active rocket are drawn at the rocket's (possibly enlarged) scale: positions relative to the
// rocket are stretched by the same factor, so dropped stages and fairings line up with the drawing.
// The stretch fades with distance, so things far from the rocket (smoke near the ground, a stage falling away) sit
// where they really are.
const railStretch = (v, UT) => smooth(300, 1400, V.altitude(v, UT));
// how far behind the centre of mass, in world metres, to lay smoke so it lands on the drawn nozzle while on the rail's pose
function railBack(v, UT, base) { const f = rocketK(v, true, false) * VIS / T.scale, w = railStretch(v, UT); return base / VIS * f / (1 + (f - 1) * w); }
function relScreen(active, UT, wx, wy) {
  const a = V.vAbs(active, UT);
  // (off Solace's rail the rocket is drawn moved by the crest's offset: stretch about where it is drawn, or the trail
  // and smoke near it were pushed out sideways by the stretch, a long way from the rocket)
  const rl = VES && active.kind === 'ship' && railPose(active, UT);
  { if (rl) { const bp = O.bodyAbs(active.body, UT), dx = a.x - bp.x, dy = a.y - bp.y, rr = Math.hypot(dx, dy) || 1, ux = dx / rr, uy = dy / rr;
      a.x += ux * rl.y - uy * rl.x; a.y += uy * rl.y + ux * rl.x; } }
  const [x0, y0] = w2s(a.x, a.y), [x1, y1] = w2s(wx, wy);
  const f = rocketK(active, true, false) * VIS / T.scale, d = Math.hypot(wx - a.x, wy - a.y);
  // monotonic: the stretched offset keeps growing with distance, so a trail never folds back on itself
  // (off the rail the stretch reaches only half a rocket back: it pushed the curving trail out sideways, off the path flown)
  // (off Solace's rail there is no stretch at all until 300 m up, growing to the usual by 1400 m: the smoke is laid where
  // the drawn nozzle is (railBack), so stretching it as well put the puffs off to one side of the rocket's path)
  const lam = (partsHeight(active.parts) || 10) * VIS * 3, q = d / lam, w = rl ? railStretch(active, UT) : 1;
  const fe = 1 + (f - 1) * w * (q < 1e-6 ? 1 : (1 - Math.exp(-q)) / q);
  return [x0 + (x1 - x0) * fe, y0 + (y1 - y0) * fe, f, fe];
}
let arkLayer = null;
// draw something big (the Ark, an orbital colony) into a layer, then shade the layer by the sun across its whole
// extent: the side facing the sun a little bright, the far side in deep shade, so it has form instead of lying flat.
// R: its half-size in screen px; (sx, sy): its centre on screen
function sunShaded(ctx, sx, sy, R0, draw) {
  const cv = ctx.canvas, tm = ctx.getTransform();
  if (!arkLayer) arkLayer = document.createElement('canvas');
  if (arkLayer.width !== cv.width || arkLayer.height !== cv.height) { arkLayer.width = cv.width; arkLayer.height = cv.height; }
  const g = arkLayer.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cv.width, cv.height);
  g.setTransform(tm); g.globalAlpha = ctx.globalAlpha;
  draw(g);
  const [ux, uy] = w2s(0, 0); let dx = ux - sx, dy = uy - sy; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  const ds = Math.hypot(tm.a, tm.b) || 1, R = R0 * ds, cx = tm.e, cy = tm.f;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 1;
  const sg = g.createLinearGradient(cx + dx * R, cy + dy * R, cx - dx * R, cy - dy * R);
  sg.addColorStop(0, 'rgba(255,244,226,0.10)'); sg.addColorStop(0.42, 'rgba(0,0,0,0)'); sg.addColorStop(0.62, 'rgba(4,6,12,0.22)'); sg.addColorStop(1, 'rgba(4,6,12,0.5)');
  g.fillStyle = sg; g.fillRect(0, 0, cv.width, cv.height);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(arkLayer, 0, 0); ctx.restore();
}
const debris = [];
export function addDebris(v, parts, UT) {
  if (v.mode !== 'flight' || !parts.length) return;
  const s = V.vState(v, UT), hD = partsHeight(parts);
  const ux = Math.cos(v.heading), uy = Math.sin(v.heading);
  // the dropped stage keeps the old bottom of the stack
  // placed by what is drawn, not by the simulated parts: its top meets the drawn bottom of the stage that carries on
  // (the craft is drawn with its base comH/VIS below its centre of mass), so they part from touching, with no jump
  const back = (v.comH || 0) / VIS + hD, bx = s.x - ux * back, by = s.y - uy * back;
  debris.push({ kind: 'stage', parts: parts.map(p => p.id), body: v.body, owner: v.id, x: bx, y: by, vx: s.vx - ux * 2.4, vy: s.vy - uy * 2.4,      // (pushed straight back off the joint; it only starts to tumble once it is well clear)
               
                heading: v.heading, spin: (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.08), ut: UT, t0: UT, born: performance.now(), life: 12, h: hD });
}
// separation: a small burst of smoke from the pyro bolts and the cold-gas pushers, ringing the joint between stages
// robotic scrapping at a colony (no crew needed): a tracked robot beside the pad reaches its cutting arm up to the cut
// line and works across it in a shower of sparks; cut sections drop to the pad and a little hauler drives each away
function scrapWork(ctx, v, kk, hEst, p, UT) {
  if (p <= 0 || p >= 1) return;
  const t = performance.now() / 1000, cutY = -hEst * (1 - p * 0.93), w = Math.max(6, hEst * 0.09), u = Math.max(1, hEst / 90);
  // the robot: a tracked base to the side, an elbowed arm up to the cut, a cutting head sweeping across it
  const bx = w * 1.6, sweep = Math.sin(t * 1.7) * w * 0.45;
  ctx.fillStyle = '#2c2f35'; ctx.fillRect(bx - 5 * u, -2.6 * u, 10 * u, 2.6 * u);
  ctx.fillStyle = '#f06a2c'; ctx.fillRect(bx - 4.4 * u, -5.4 * u, 8.8 * u, 2.9 * u);
  ctx.fillStyle = '#1a1c20'; for (const dx of [-3.4, 0, 3.4]) { ctx.beginPath(); ctx.arc((bx + dx * u), -1.2 * u, 1.1 * u, 0, O.TAU); ctx.fill(); }
  const sx0 = bx, sy0 = -5.4 * u, hx = sweep, hy = cutY, ex = (sx0 + hx) / 2 + w * 0.9, ey = (sy0 + hy) / 2;
  ctx.strokeStyle = '#d8d4c8'; ctx.lineWidth = Math.max(1.2, 1.3 * u); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(ex, ey); ctx.lineTo(hx + w * 0.55, hy); ctx.stroke(); ctx.lineCap = 'butt';
  ctx.fillStyle = '#f06a2c'; ctx.beginPath(); ctx.arc(ex, ey, Math.max(1.2, 1.2 * u), 0, O.TAU); ctx.fill();
  // the cut: a glowing seam and sparks spraying off it
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, w * 0.9); g.addColorStop(0, 'rgba(255,220,150,0.9)'); g.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, w * 0.9, 0, O.TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,120,0.9)'; ctx.lineWidth = Math.max(0.6, 0.35 * u);
  for (let i = 0; i < 10; i++) { const a = -Math.PI * (0.1 + 0.8 * hash(i * 7 + Math.floor(t * 12))), L = w * (0.4 + hash(i * 3 + Math.floor(t * 12)) * 1.1);
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(a) * L * (hash(i) < 0.5 ? -1 : 1), hy - Math.sin(a) * L * -0.6 + L * 0.5); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(255,180,90,0.9)'; ctx.fillRect(-w * 0.55, hy - Math.max(0.6, 0.25 * u), w * 1.1, Math.max(1, 0.5 * u));
  // the hauler carrying the last cut section away across the pad, then back for the next
  const cyc = ((t * 0.12) % 1), hxv = -w * 1.2 - cyc * hEst * 0.8, fade = Math.min(1, (1 - cyc) * 4, cyc * 8);
  ctx.globalAlpha *= fade; ctx.fillStyle = '#2c2f35'; ctx.fillRect(hxv - 4 * u, -2.2 * u, 8 * u, 2.2 * u);
  ctx.fillStyle = '#c9c6bc'; ctx.fillRect(hxv - 3.4 * u, -5.4 * u, 6.8 * u, 3.2 * u); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(hxv - 3.4 * u, -3.4 * u, 6.8 * u, 0.6 * u);
  ctx.globalAlpha /= fade || 1;
}
export function sepPuff(v, UT) {
  if (v.mode !== 'flight') return;
  const s = V.vState(v, UT), b = BODIES[v.body], ra = O.rotAngle(v.body, UT), now = performance.now();
  const ux = Math.cos(v.heading), uy = Math.sin(v.heading), back = (v.comH || 0) + 0.2, x = s.x - ux * back, y = s.y - uy * back;
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1, sp = 0.6 + Math.random() * 1.4, px = x - uy * side * 0.6, py = y + ux * side * 0.6;
    smoke.push({ body: v.body, born: now, floor: 0, a: Math.atan2(py, px) - ra, r: Math.hypot(px, py), life: 2.5 + Math.random() * 2,
                 s0: 0.6, s1: 3 + Math.random() * 3, da: (-uy * side * sp) / b.R, dr: ux * side * sp * 0 - 0.4, slow: 0.8, sep: true });
  }
}
export function addFairing(v, UT, open) {
  if (v.mode !== 'flight' && !(open && v.mode === 'rails')) return;
  const s = V.vState(v, UT), ids = v.parts.map(p => p.id), fr = fairingRange(ids);
  if (fr < 0) return;
  const hF = ids.slice(0, fr + 1).reduce((h, id) => h + ph(id), 0) + 0.5, below = partsHeight(v.parts) - hF + 0.5 - (v.comH || 0);
  const ux = Math.cos(v.heading), uy = Math.sin(v.heading), rx = -uy, ry = ux;
  for (const side of [-1, 1]) {
    // in space, at a delivery, the way real ones come off: the seam lets go, the two halves swing outward together on
    // hinges at their base (a clamshell) while still riding with the stage, then release from the hinges and drift
    // clear, tumbling slowly; in the climb they are pushed off sideways and fall away
    const sp = open ? (v.mission && v.mission.dest === 'station' ? 1.4 : 0.6) : 2.5, fw = open ? 0.15 : -1;      // (faster apart when a module has to fly out past them)
    const info = LA.modelFor(ids, v.rocket), MF = info && info.M.fairing, off = MF && v._fbOff != null ? v._fbOff : below;
    const d = { kind: 'fairing', side, w: MF ? MF.w : 1.25 * 1.14, h: MF ? MF.h : hF, liv: MF ? info.M.livery : null, bw: MF ? info.M.w : null, body: v.body, owner: v.id,
                x: s.x + ux * off + rx * side * (MF ? 0.02 : 0.3), y: s.y + uy * off + ry * side * (MF ? 0.02 : 0.3),
                vx: s.vx, vy: s.vy, heading: v.heading, spin: side * -0.5, ut: UT, born: performance.now(), life: open ? 45 : 9 };
    // (next to the station they drift back behind the stage, not sideways into the station or the module's path)
    const toSt = v.mission && v.mission.dest === 'station', lat = toSt ? 0.35 : sp, fwd = toSt ? -1.1 : fw;
    if (open) { d.spin = side * 0.3; d.hinge = { until: UT + 1.8, kx: rx * side * lat + ux * fwd, ky: ry * side * lat + uy * fwd, spin: side * 0.1 }; }
    else { d.vx += rx * side * sp + ux * fw; d.vy += ry * side * sp + uy * fw; }
    debris.push(d);
  }
}
const sparks = [];
export function breakup(v, UT, how) {
  if (v.mode !== 'flight' && v.mode !== 'landed') return;
  const s = V.vState(v, UT), ids = v.parts.map(p => p.id);
  for (let i = 0; i < Math.min(ids.length, 6); i++) {
    const a = Math.random() * O.TAU, sp = 4 + Math.random() * 10;
    debris.push({ kind: 'stage', parts: [ids[i]], body: v.body, owner: -1, x: s.x, y: s.y, vx: s.vx + Math.cos(a) * sp, vy: s.vy + Math.sin(a) * sp,
                  heading: v.heading + (Math.random() - 0.5), spin: (Math.random() - 0.5) * 2, ut: UT, born: performance.now(), life: 5, h: PARTS[ids[i]].h, hot: how === 'burnup' });
  }
  sparks.push({ body: v.body, x: s.x, y: s.y, vx: s.vx, vy: s.vy, ut: UT, born: performance.now(), how });
}
function stepBody(d, UT) {
  const b = BODIES[d.body];
  let dt = UT - d.ut; d.ut = UT;
  const steps = Math.min(200, Math.ceil(Math.max(0, dt) / 0.05));
  for (let k = 0; k < steps; k++) {
    const h = dt / steps, r = Math.hypot(d.x, d.y), alt = r - b.R;
    let ax = -b.mu * d.x / (r * r * r), ay = -b.mu * d.y / (r * r * r);
    const P = V.pressure(d.body, Math.max(0, alt));
    if (P > 0) { const w = O.omega(d.body), avx = d.vx + w * d.y, avy = d.vy - w * d.x, sv = Math.hypot(avx, avy), kk = (d.kind === 'fairing' ? 0.02 : d.hot ? 0.0012 : 0.004) * P * sv * (d.kind === 'stage' && d.t0 != null ? 0.05 + 0.95 * smooth(1.5, 7, UT - d.t0) : 1); ax -= kk * avx; ay -= kk * avy; }      // (a dropped stage parts slowly first, then the air takes it)
    d.vx += ax * h; d.vy += ay * h; d.x += d.vx * h; d.y += d.vy * h;
    if (d.heading != null) d.heading += (d.spin || 0) * h * (d.kind === 'stage' && d.t0 != null ? smooth(3.5, 7, UT - d.t0) : 1);
    if (d.hinge && d.ut - dt + (k + 1) * h >= d.hinge.until) { d.vx += d.hinge.kx; d.vy += d.hinge.ky; d.spin = d.hinge.spin; d.hinge = null; }
  }
}
// two passes: the back one moves every piece and draws spent stages behind the craft; the front one draws the fairing
// halves (which peel off toward the viewer) over the rocket and its payload
function drawDebris(ctx, UT, active, mapMode, front = false) {
  const now = performance.now();
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i], b = BODIES[d.body];
    if (!front) stepBody(d, UT);
    const age = (now - d.born) / 1000;
    if (!front && (age > d.life || Math.hypot(d.x, d.y) < b.R)) { debris.splice(i, 1); continue; }
    if (mapMode || (d.kind === 'fairing') !== front) continue;
    const bp = O.bodyAbs(d.body, UT);
    const near = active && active.kind === 'ship' && (d.owner === active.id || d.owner === -1) && active.body === d.body;
    // rotate about the piece's middle
    const hM = d.kind === 'fairing' ? d.h : d.h, ux = Math.cos(d.heading), uy = Math.sin(d.heading);
    const cxw = bp.x + d.x + ux * hM / 2, cyw = bp.y + d.y + uy * hM / 2;
    let x, y, k;
    if (near) { const r = relScreen(active, UT, cxw, cyw); x = r[0]; y = r[1]; k = T.scale * r[2]; }
    else {
      // (seen from another craft, the station say, the pieces go with the rocket they came off, which is drawn VIS
      // times life size like every rocket: at life size about their true spot they came out half the rocket's size)
      const ow = d.owner >= 0 ? sc_vessels.find(q => q.id === d.owner && q.body === d.body && q.kind === 'ship') : null;
      [x, y] = w2s(cxw, cyw); k = T.scale;
      if (ow) { const oa = V.vAbs(ow, UT), [ox, oy] = w2s(oa.x, oa.y); x = ox + (x - ox) * VIS; y = oy + (y - oy) * VIS; k = T.scale * VIS; }
    }
    if (x < -300 || x > T.W + 300 || y < -300 || y > T.H + 300) continue;
    const fade = Math.max(0, Math.min(1, (d.life - age) / 2.5));
    // (fairing halves and spent stages in the planet's shadow go dark with the craft they left; they were drawn lit)
    ctx.save(); ctx.globalAlpha = fade;
    darkened(ctx, 0.8 * shadowAt(d.body, cxw, cyw, UT), c => {
      c.translate(x, y); c.rotate(screenAngle(d.heading)); c.translate(0, hM * k / 2);
      if (d.kind === 'fairing') {
        const w = d.w * k, h = d.h * k;
        if (d.liv) LA.fairingHalf(c, d.liv, w, h, k, d.side, d.bw ? d.bw * k : w);
        else { c.beginPath(); c.rect(d.side < 0 ? -w / 2 - 1 : 0, -h - 2, w / 2 + 1, h + 4); c.clip(); drawFairing(c, w, h, 0); }
      } else drawRocket(c, d.parts, k, { heat: d.hot ? 0.8 * fade : 0 });
    });
    ctx.restore();
  }
}
function drawSparks(ctx, UT, active, mapMode) {
  const now = performance.now();
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i], age = (now - s.born) / 1000;
    if (age > 1.6) { sparks.splice(i, 1); continue; }
    if (mapMode) continue;
    stepBody(s, UT);
    const bp = O.bodyAbs(s.body, UT);
    let x, y;
    if (active && active.body === s.body) [x, y] = relScreen(active, UT, bp.x + s.x, bp.y + s.y); else [x, y] = w2s(bp.x + s.x, bp.y + s.y);
    const e = age / 1.6, R = 20 + e * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    const c = s.how === 'impact' ? [210, 190, 160] : [255, 190, 120];
    g.addColorStop(0, rgba(c, 0.85 * (1 - e))); g.addColorStop(1, rgba(c, 0));
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, O.TAU); ctx.fill(); ctx.restore();
  }
}

// exhaust smoke: puffs left in the air (they turn with the planet), sized relative to the rocket drawing
export const smoke = [];
// the climb trail: a continuous ribbon of points, widening and fading with age
export const trail = [];
let trailSeg = 0, trailLayer = null;
let smokeV = null, smokeAcc = 0;
let puffW = null, puffF = null, puffD = null, puffWs = null;
const pw = i => (puffWs || (puffWs = [puffW, puffSprite(false, 1), puffSprite(false, 2)]))[(i % 3 + 3) % 3];
// a lumpy, lit-from-above billow
// a billow of smoke: a lumpy ball of noise, lit from above (bright crown, grey underside), soft at the edge
function puffSprite(warm, variant = 0) {
  const N = 96, c = document.createElement('canvas'); c.width = c.height = N;
  if (warm === true) {
    // fresh exhaust lit by the flame: a soft warm glow, not a solid lump
    const g0 = c.getContext('2d'), gr = g0.createRadialGradient(48, 50, 4, 48, 50, 46);
    gr.addColorStop(0, 'rgba(255,214,150,0.85)'); gr.addColorStop(0.45, 'rgba(255,160,80,0.35)'); gr.addColorStop(1, 'rgba(240,120,60,0)');
    g0.fillStyle = gr; g0.fillRect(0, 0, N, N); return c;
  }
  const g = c.getContext('2d'), im = g.createImageData(N, N), r = mulberry((warm === 'dark' ? 3 : warm ? 5 : 7) + variant * 101);
  const col = warm === 'dark' ? [62, 66, 76] : warm ? [255, 196, 128] : [252, 252, 250];
  const shade = warm === 'dark' ? [30, 32, 38] : warm ? [214, 120, 64] : [150, 156, 168];
  const lobes = []; for (let i = 0; i < 9; i++) { const a = r() * O.TAU, d = r() * 0.3; lobes.push({ x: 0.5 + Math.cos(a) * d, y: 0.52 + Math.sin(a) * d * 0.8, R: 0.16 + r() * 0.16 }); }
  const G = 16, grid = new Float32Array(G * G); for (let i = 0; i < grid.length; i++) grid[i] = r();
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), q = (a, b) => grid[((b & 15) * 16) + (a & 15)];
    const a0 = q(xi, yi) + (q(xi + 1, yi) - q(xi, yi)) * sx, a1 = q(xi, yi + 1) + (q(xi + 1, yi + 1) - q(xi, yi + 1)) * sx; return a0 + (a1 - a0) * sy; };
  const den = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N; let d = 0;
    for (const l of lobes) d = Math.max(d, 1 - Math.hypot(u - l.x, v - l.y) / l.R);
    const n = vn(u * 5, v * 5) * 0.7 + vn(u * 11, v * 11) * 0.3;
    den[y * N + x] = Math.max(0, Math.min(1, d * 2.1 + (n - 0.5) * 0.75 * Math.min(1, d * 3)));
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, d = den[i]; if (d <= 0) continue;
    let tau = 0; for (let s = 1; s <= 6; s++) { const xx = x - s * 2, yy = y - s * 3; if (xx < 0 || yy < 0) break; tau += den[yy * N + xx]; }
    const L = Math.exp(-tau * 0.45), cc = mixC(shade, col, Math.min(1, 0.25 + L * 0.9));
    im.data[i * 4] = cc[0]; im.data[i * 4 + 1] = cc[1]; im.data[i * 4 + 2] = cc[2]; im.data[i * 4 + 3] = Math.round(Math.min(1, d * 1.25) * 245);
  }
  g.putImageData(im, 0, 0);
  return c;
}
let padAcc = 0, steamAcc = 0, trailLast = null;
function updateSmoke(v, UT, dt, sky) {
  if (!v || v.kind !== 'ship') { smoke.length = 0; return; }
  if (smokeV !== v.id) { smoke.length = 0; trail.length = 0; smokeV = v.id; }
  const b = BODIES[v.body];
  const firing = v.thrusting && (v.mode === 'flight' || v.mode === 'landed');
  // Solace's rail: as the sled runs the rocket up, a plume of sand and a few sparks blow off the rail behind it
  const rl0 = VES && b.atm && railPose(v, UT);
  if (rl0 && rl0.dark && rl0.run > 4) {
    const s0 = V.vState(v, UT), ra0 = O.rotAngle(v.body, UT), a0 = Math.atan2(s0.y, s0.x) - ra0 + rl0.x / b.R, r0 = Math.hypot(s0.x, s0.y) + rl0.y, now0 = performance.now();
    padAcc += dt * Math.min(60, rl0.run * 1.2);
    while (padAcc >= 1) { padAcc -= 1; if (smoke.length < 1400) smoke.push({ body: v.body, born: now0, floor: b.R - PAD_DROP, ground: true, a: a0 - (2 + Math.random() * 6) / b.R, r: r0 + 0.5, life: 2 + Math.random() * 2.5,
      s0: 1.5, s1: 5 + Math.random() * 7, da: -(4 + Math.random() * 10) / b.R, dr: 0.6 + Math.random() * 1.6, slow: 0.5 }); }
  }
  if (!b.atm || !(firing || v.landing)) return;
  const s = V.vState(v, UT), alt = s.r - b.R, P = V.pressure(v.body, alt);
  if (P < 0.02) return;
  const ra = O.rotAngle(v.body, UT), now = performance.now();
  const bottom = v.mode === 'landed' ? 0 : alt - (v.comH || 0);
  const bw = PARTS[v.parts[v.parts.length - 1].id].w * VIS, hM = partsHeight(v.parts) * VIS;
  const hd = v._dh != null ? v._dh : v.heading, ux = Math.cos(hd), uy = Math.sin(hd);
  const atSite = v.body === HOME && Math.abs(O.wrapPi(Math.atan2(s.y, s.x) - ra - LAUNCH_SITE)) * b.R < 120;
  const I = Math.max(0, 1 - bottom / 55) * Math.min(1, v.throttle || 1);
  const floor = b.R - (atSite || v.body === HOME && Math.abs(O.wrapPi(Math.atan2(s.y, s.x) - ra - LAUNCH_SITE)) * b.R < 900 ? PAD_DROP : 0);
  const push = o => { if (smoke.length < 1400) smoke.push(Object.assign({ body: v.body, born: now, floor }, o)); };
  const rl = VES && railPose(v, UT);
  if (rl) {
    // off Solace's rail: no trench and no ground cloud. At the crest, where the engines light, a burst of smoke that
    // billows out and hangs over the ridge; the trail itself is laid from the nozzle below (see the trail)
    const t = v.mission && v.mission.t0 != null ? UT - v.mission.t0 : 9;
    if (t >= 0 && t < 1.4) {
      const back = railBack(v, UT, visCom(v, UT) + bw * 0.6), ang = Math.atan2(s.y, s.x) - ra, R0 = Math.hypot(s.x, s.y);
      const na = ang + rl.x / b.R, nr = R0 - back + rl.y;
      padAcc += dt * 90 * (1 - t / 1.4);
      while (padAcc >= 1) { padAcc -= 1; const sd = Math.random() < 0.5 ? -1 : 1;
        push({ ground: true, a: na + sd * Math.random() * 3 / b.R, r: nr - Math.random() * 4, life: 6 + Math.random() * 6, s0: bw * 1.5, s1: bw * (7 + Math.random() * 8),
               da: sd * (6 + Math.random() * 18) / b.R, dr: -1.5 + Math.random() * 3.5, slow: 0.35 }); }
    }
  } else if (atSite && I > 0) {
    // exhaust forced through the flame trench comes out of the tunnels on both flanks
    padAcc += dt * 70 * I;
    while (padAcc >= 1) {
      padAcc -= 1;
      const sd = Math.random() < 0.5 ? -1 : 1, tall = Math.random() < 0.35;
      // most of it rolls out low along the ground; some boils up into big towers either side of the pad
      push({ ground: true, a: LAUNCH_SITE + sd * (padGeom().tun + 3) / b.R, r: b.R - PAD_DROP + 1.5, life: 8 + Math.random() * 7,
             s0: 4, s1: (tall ? 26 : 16) + Math.random() * 18, da: sd * (34 + Math.random() * (tall ? 30 : 60)) / b.R, dr: tall ? 2.5 + Math.random() * 3.5 : 0.6 + Math.random() * 1.6, slow: 0.3 });
    }
    // steam from the deluge water around the deck
    steamAcc += dt * 14 * I;
    while (steamAcc >= 1) {
      steamAcc -= 1;
      const sd = Math.random() < 0.5 ? -1 : 1;
      push({ ground: true, a: LAUNCH_SITE + sd * (4 + Math.random() * 8) / b.R, r: b.R + 0.3, life: 2.5 + Math.random() * 2,
             s0: 1.2, s1: 3 + Math.random() * 3, da: sd * (3 + Math.random() * 5) / b.R, dr: 0.4 + Math.random() * 0.8, slow: 0.6 });
    }
  } else if (!atSite && bottom < 70 && (v.landing || firing)) {
    // landing away from the pad: the exhaust splashes off the ground
    padAcc += dt * 40 * Math.max(0, 1 - bottom / 70);
    while (padAcc >= 1) {
      padAcc -= 1; const sd = Math.random() < 0.5 ? -1 : 1;
      push({ ground: true, a: Math.atan2(s.y, s.x) - ra, r: b.R + 1, life: 5 + Math.random() * 4, s0: bw * 2, s1: bw * (6 + Math.random() * 6),
             da: sd * (8 + Math.random() * 22) / b.R, dr: 0.5 + Math.random() * 2, slow: 0.4 });
    }
  }
  // the trail behind the climbing rocket starts as soon as it clears the deck
  // laid down by distance travelled, not by time, so it stays one continuous column at any speed or warp
  if ((rl ? rl.lit > 0.05 : v.mode === 'flight' && bottom > 3) && !v.landing && firing) {
    const back = rl ? railBack(v, UT, visCom(v, UT) + bw * 0.6) : (visCom(v, UT) + bw * 0.6) / VIS, x = s.x - ux * back, y = s.y - uy * back;
    // on the rail's pose: the nozzle is where the drawn rocket's tail is (moved by the crest's offset and turned by its tilt)
    const a = Math.atan2(y, x) - ra + (rl ? rl.x / b.R : 0), r = Math.hypot(x, y) + (rl ? rl.y : 0);
    const L = trailLast && trailLast.id === v.id ? trailLast : null;
    const sp = Math.hypot(s.vx, s.vy), gap = Math.max(bw * 0.25, sp * 0.03);
    if (!L) trailSeg++;
    if (!L || Math.hypot((a - L.a) * b.R, r - L.r) >= gap) {
      if (trail.length > 900) trail.splice(0, trail.length - 900);
      trail.push({ body: v.body, seg: trailSeg, a, r, born: now, life: 70 + Math.random() * 20, bw, P, w: 0.8 + Math.random() * 0.45,
                   da: (Math.random() * 0.8 + 0.6) * (1.5 + 2.5 * P) / b.R, dr: (Math.random() - 0.3) * 0.8 });       // the wind carries it off downrange
      trailLast = { id: v.id, a, r };
    }
  } else trailLast = null;
  void sky; void hM;
}
function drawSmoke(ctx, UT, active, mapMode, sky, groundPass) {
  if (!smoke.length && !trail.length) return;
  if (!puffW) { puffW = puffSprite(false); puffF = puffSprite(true); puffD = puffSprite('dark'); }
  const now = performance.now();
  const day = sky ? sky.day : 0.2;
  const base = mixC([70, 76, 90], [214, 218, 224], day);
  for (let i = smoke.length - 1; i >= 0; i--) if ((now - smoke[i].born) / 1000 > smoke[i].life) smoke.splice(i, 1);
  for (let i = trail.length - 1; i >= 0; i--) if ((now - trail[i].born) / 1000 > trail[i].life) trail.splice(i, 1);
  if (mapMode || !active || !(smoke.length || trail.length)) return;
  const k = rocketK(active, true, false), sb = (smoke[0] || trail[0]).body, ra = O.rotAngle(sb, UT), bp = O.bodyAbs(sb, UT);
  ctx.save();
  // smoke never shows below the ground line
  if (groundClip) { const cp = new Path2D(); cp.rect(-10, -10, T.W + 20, T.H + 20); cp.addPath(groundClip); ctx.clip(cp, 'evenodd'); }
  if (!groundPass && trail.length > 1 && trail[0].body === active.body) drawTrail(ctx, UT, active, day);
  for (const p of smoke) {
    const age = (now - p.born) / 1000, e = age / p.life;
    const tt = p.slow ? (1 - Math.exp(-p.slow * age)) / p.slow : age;     // billows slow down as they spread
    const a = p.a + ra + p.da * tt, r = p.r + p.dr * age;
    // anything low by the pad is drawn in front of the concrete
    const front = p.ground || (p.floor && r < p.floor + 30 && age > 0.4);
    if (front !== groundPass) continue;
    const wx = bp.x + r * Math.cos(a), wy = bp.y + r * Math.sin(a);
    const [x, y] = p.ground ? w2s(wx, wy) : relScreen(active, UT, wx, wy);
    const size = (p.s0 + (p.s1 - p.s0) * Math.sqrt(e)) * (p.ground ? T.scale : k);
    // billows roll along the ground, never sink into it
    if (p.floor) { const minR = p.floor + size / T.scale * 0.42; if (r < minR) { const [x2, y2] = p.ground ? w2s(bp.x + minR * Math.cos(a), bp.y + minR * Math.sin(a)) : relScreen(active, UT, bp.x + minR * Math.cos(a), bp.y + minR * Math.sin(a)); drawPuff(ctx, x2, y2, size, age, e, p, day); continue; } }
    drawPuff(ctx, x, y, size, age, e, p, day);
  }
  ctx.restore();
}
function drawTrail(ctx, UT, active, day) {
  if (!puffW) { puffW = puffSprite(false); puffF = puffSprite(true); puffD = puffSprite('dark'); }
  const now = performance.now(), ra = O.rotAngle(active.body, UT), bp = O.bodyAbs(active.body, UT);
  // where each trail point is on screen now, how wide and how dense
  const pts = [];
  // close behind the rocket the column leaves along the flame's axis (the rocket points a little ahead of its path in
  // the turn, and it is drawn larger than life), bending onto the real path further back
  const av = V.vAbs(active, UT), hd = active._dh != null ? active._dh : active.heading;
  // (off Solace's rail the rocket is drawn moved by the crest's offset: the column leaves from there, not from the physics)
  { const rl = VES && railPose(active, UT); if (rl) { const bpp = O.bodyAbs(active.body, UT), dx = av.x - bpp.x, dy = av.y - bpp.y, rr = Math.hypot(dx, dy) || 1, ux = dx / rr, uy = dy / rr;
      av.x += ux * rl.y - uy * rl.x; av.y += uy * rl.y + ux * rl.x; } }
  const [rx0, ry0] = w2s(av.x, av.y);
  const [rx1, ry1] = w2s(av.x - Math.cos(hd), av.y - Math.sin(hd)); let bx = rx1 - rx0, by = ry1 - ry0; const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
  // (on and just off the rail the drawn rocket turns about its base, not its centre: bend the trail about the drawn nozzle,
  // or bending it about the centre swung it out beside the flame, report r1798579955485)
  let px0 = rx0, py0 = ry0;
  { const rl = VES && railPose(active, UT); if (rl && rl.r && active.mode === 'flight') { const dB = visCom(active, UT) * rocketK(active, true, false); px0 = rx0 + bx * dB; py0 = ry0 + by * dB; } }
  { const rl = VES && railPose(active, UT); if (rl && rl.r) { const c = Math.cos(rl.r), sn = Math.sin(rl.r), nx = bx * c - by * sn; by = bx * sn + by * c; bx = nx; } }   // (along the drawn rocket's tilt off the rail)
  const lamS = (partsHeight(active.parts) || 10) * VIS * 2.5 * rocketK(active, true, false);
  for (const p of trail) {
    const age = (now - p.born) / 1000, e = Math.min(1, age / p.life);
    const aa = p.a + ra + p.da * age, rr = p.r + p.dr * age;
    let [x, y, fm, fe] = relScreen(active, UT, bp.x + rr * Math.cos(aa), bp.y + rr * Math.sin(aa));
    { const dx = x - px0, dy = y - py0, dl = Math.hypot(dx, dy);
      if (dl > 0.5 && active.mode === 'flight') {
        const wgt = Math.exp(-dl / Math.max(20, lamS)), ang = Math.atan2(bx * dy - by * dx, bx * dx + by * dy) * wgt, c = Math.cos(-ang), sn = Math.sin(-ang);
        x = px0 + dx * c - dy * sn; y = py0 + dx * sn + dy * c;
      } }
    // width in the rocket's own (visual) metres: about an engine skirt at the nozzle, many times that once it has spread
    // the column broadens slowly in thick air and balloons out once the air thins (high up the exhaust expands into a
    // vast, faint plume); it lingers for a minute or more like a real booster's trail
    const wv = p.bw * (0.7 + (7 + (1 - p.P) * 34) * Math.pow(e, 0.6)) * p.w;
    pts.push({ x, y, w: Math.max(3, wv / VIS * T.scale * Math.max(fe, fm * 0.55)), al: 0.42 * Math.pow(1 - e, 1.15) * Math.min(1, p.P * 2.2 + 0.38) * Math.min(1, age / 0.12), /* (a mostly see-through trail) */ seg: p.seg, id: p.born, P: p.P });
  }
  // lay soft billows densely along the path between points (spacing set on screen, so it never shows gaps or steps)
  let budget = 0;
  for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; if (a.seg === b.seg) budget += Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, 0.32 * (a.w + b.w) / 2); }
  const stretch = Math.max(1, budget / 1800);
  const night = 1 - day;
  // the side of the column away from the sun is in shade; at twilight, high exhaust still in sunlight glows
  let shx = 0, shy = 0; if (skySunAt) { const d0 = Math.hypot(skySunAt.x - T.W / 2, skySunAt.y - T.H / 2) || 1; shx = -(skySunAt.x - T.W / 2) / d0; shy = -(skySunAt.y - T.H / 2) / d0; } else shy = 1;
  const tw = smooth(0.2, 0.7, night);
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k];
    if (a.seg !== b.seg) continue;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d > T.W * 2) continue;
    const n = Math.max(1, Math.ceil(d / Math.max(1, 0.32 * (a.w + b.w) / 2) / stretch));
    for (let j = 0; j < n; j++) {
      const f = j / n, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f, w = a.w + (b.w - a.w) * f, al = a.al + (b.al - a.al) * f;
      if (al < 0.01 || x < -w || x > T.W + w || y < -w || y > T.H + w) continue;
      const hsh = hash(Math.floor(a.id) * 13 + j * 7), sz = w * (0.62 + hsh * 0.3);
      const ox = (hash(j * 31 + Math.floor(a.id)) - 0.5) * w * 0.25, oy = (hsh - 0.5) * w * 0.25;
      ctx.globalAlpha = Math.min(1, al * 0.44 * Math.min(1.6, stretch) * (0.4 + 0.6 * day));
      ctx.drawImage(pw(j + Math.floor(a.id)), x + ox - sz, y + oy - sz, sz * 2, sz * 2);
      if (day > 0.2) { ctx.globalAlpha = al * 0.16 * day; ctx.drawImage(puffD, x + ox + shx * sz * 0.22 - sz * 0.9, y + oy + shy * sz * 0.22 - sz * 0.9, sz * 1.8, sz * 1.8); }
      if (night > 0.1) { ctx.globalAlpha = al * 0.2 * night; ctx.drawImage(puffD, x + ox - sz, y + oy - sz, sz * 2, sz * 2); }
      const hi = 1 - Math.min(1, (a.P || 0) * 6);
      if (tw > 0.02 && hi > 0.05) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.22 * tw * hi; ctx.drawImage(puffW, x + ox - sz * 1.3, y + oy - sz * 1.3, sz * 2.6, sz * 2.6); ctx.globalCompositeOperation = 'source-over'; }
    }
  }
  ctx.globalAlpha = 1;
}
// the exhaust column right behind a climbing rocket, drawn at the rocket's own (magnified) scale so it reads like a
// tracking camera's view: billows stream back from the flame's tail, widening and thinning, shaded on the side away
// from the sun; dense in thick air, fading out as the air thins. (The long trail behind it is laid in the world.)
let colDay = 0.6;
function exhaustColumn(ctx, v, kk, P, dayIn, thr = 1, landing = false) {
  // (all its alpha changes stay inside: the rocket is drawn right after it)
  ctx.save(); try { exhaustColumn0(ctx, v, kk, P, dayIn, thr, landing); } finally { ctx.restore(); }
}
function exhaustColumn0(ctx, v, kk, P, dayIn, thr = 1, landing = false) {
  if (!puffW) { puffW = puffSprite(false); puffF = puffSprite(true); puffD = puffSprite('dark'); }
  const info = LA.modelFor(v.parts.map(p => p.id), v.rocket), bw = (info ? info.M.w : 1.25) * kk * VIS, hM = partsHeight(v.parts) * kk * VIS;
  const th = Math.max(0.15, thr), flameL = Math.max(bw * 5, hM * 0.85) * (0.4 + th * 0.65) * (1 + (1 - P) * 0.55);
  // it starts where the flame (at this throttle) ends, and a landing burn leaves only a short, thin wake
  const t = performance.now() / 1000, day = dayIn, start = flameL * 0.72, len = hM * 3.2 * (0.5 + 0.5 * Math.min(1, P * 2)) * (landing ? 0.45 : 1);
  const sp = Math.max(bw * 0.28, 1.5), N = Math.min(120, Math.ceil(len / sp)), flow = (t * hM * 0.9) % sp;
  const dens = Math.min(1, 0.25 + P * 1.4) * (landing ? 0.6 : 1);
  for (let i = N - 1; i >= 0; i--) {
    const s0 = i * sp + flow, f = s0 / len; if (f > 1) continue;
    const y = start + s0, w = bw * (0.7 + f * 2.6) * (0.85 + hash(i * 7 + Math.floor((t * hM * 0.9) / sp)) * 0.3);
    const x = (hash(i * 13 + Math.floor((t * hM * 0.9) / sp)) - 0.5) * w * 0.14;
    const a = dens * Math.pow(1 - f, 1.4) * Math.min(1, f * 6 + 0.2);
    if (a < 0.01) continue;
    ctx.globalAlpha = a * 0.34 * (0.4 + 0.6 * day); ctx.drawImage(puffW, x - w, y - w, w * 2, w * 2);
    if (day > 0.2) { ctx.globalAlpha = a * 0.18 * day; ctx.drawImage(puffD, x + w * 0.2 - w * 0.9, y + w * 0.1 - w * 0.9, w * 1.8, w * 1.8); }
    if (day < 0.8) { ctx.globalAlpha = a * 0.3 * (1 - day); ctx.drawImage(puffD, x - w, y - w, w * 2, w * 2); }
  }
  // the flame lights the near end of the column
  if (landing) return;
  ctx.save(); ctx.beginPath(); ctx.rect(-bw * 20, 0, bw * 40, start + len + bw * 20); ctx.clip();
  const lg = ctx.createRadialGradient(0, start, 0, 0, start, bw * 3); lg.addColorStop(0, `rgba(255,190,120,${0.35 * P})`); lg.addColorStop(1, 'rgba(255,170,100,0)');
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = lg; ctx.fillRect(-bw * 3, start - bw * 3, bw * 6, bw * 6); ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}
function drawPuff(ctx, x, y, size, age, e, p, day) {
  {
    if (x < -size || x > T.W + size || y < -size || y > T.H + size) return;
    const al = p.trail ? 0.34 * Math.pow(1 - e, 1.6) * (p.thin ?? 1) * (age < 0.15 ? age / 0.15 : 1)
      : Math.max(0, Math.min(1, (1 - e) * 1.4) * (p.slow ? 0.85 : 0.6)) * (age < 0.25 ? age / 0.25 : 1);
    ctx.globalAlpha = al * (0.25 + 0.75 * day); ctx.drawImage(pw(Math.floor(p.born)), x - size, y - size, size * 2, size * 2);
    if (day < 0.9) { ctx.globalAlpha = al * (1 - day) * 0.8; ctx.drawImage(puffD, x - size, y - size, size * 2, size * 2); }
    if (age < 0.6 && !p.trail) { ctx.globalAlpha = (1 - age / 0.6) * 0.5; ctx.drawImage(puffF, x - size * 0.8, y - size * 0.8, size * 1.6, size * 1.6); }
  }
}

// ---------------------------------------------------------------- base panorama (side view of the space center)
export const BASE_SLOT_W = 140;
export let baseK = 1;                       // scale of the base scene (bigger on tall screens)
export function baseSlotX(i) { return (90 + i * BASE_SLOT_W) * baseK; }
// where a slot is drawn: the launch complex keeps its slot number (last) for taps and its panel, but stands just left
// of the main pad, down the coast, rather than after every other building (baseSlots: the last drawn layout)
let baseSlots = [];
export function baseSlotPos(i) {
  if (VES) { const L = hallLay(baseSlots)[i]; return L ? L.u * hallView.S + hallView.W / 2 : 0; }   // (Solace: along the colony hall)
  return baseSlots[i] && baseSlots[i].b === 'complex' ? baseSlotX(-1) : baseSlotX(i);
}
// ---- Solace's base is a ring of plots round a field, with the launch ridge in the middle (swipe to turn it)
export const RING_N = 16;
const RING_STEP = O.TAU / RING_N;
const ring = { cx: 0, cy: 0, sx: 300, sy: 100, hz: 0, W: 400, last: 0 };
// the scroll that puts the nearest ring place at the front (a turned ring comes to rest facing a building)
export function ringSnap(sc) { const st = RING_STEP * ring.sx; return Math.round(sc / st) * st; }
const ringPos = i => baseSlots[i] && baseSlots[i].b === 'complex' ? RING_N - 1 : i;
export function baseLeftX() { if (VES) return CITY.U0 * hallView.S + hallView.W / 2;
  return baseSlots.some(p => p && p.b === 'complex') ? baseSlotX(-1) : baseSlotX(0); }
export function baseRightX() { if (VES) return CITY.U1 * hallView.S + hallView.W / 2;
  let m = baseSlotX(0); baseSlots.forEach((p, i) => { m = Math.max(m, baseSlotPos(i)); }); return m; }
const BASE_NAMES = { pad: 'Launch Pad', hangar: 'Assembly', obs: 'Observatory', mine: 'Mine', fuel: 'Fuel Plant', solar: 'Solar Farm', wind: 'Wind Farm', track: 'Tracking', store: 'Storage', salvage: 'Salvage', complex: 'Launch Complex' };
if (VES) Object.assign(BASE_NAMES, { pad: 'Rail Gate', hangar: 'Sled Yard', obs: 'Mirror Array', complex: 'Roundhouse', mine: 'Glassworks', fuel: 'Cisterns', solar: 'Hearth', wind: 'Grow Dome', track: 'Beacon', store: 'First Dome', salvage: 'Workshop' });
let baseBg = null, baseBgKey = '';
// the sun as seen from the launch site right now (the base and the flight view share one clock)
// daylight at a surface vessel (0 night .. 1 day)
// a colony's daylight as you see it: under time warp its real day can last only seconds, so what's shown follows it at
// an unhurried pace (a dusk takes a few seconds at least) instead of strobing between day and night
const VDAY = {};
function visDay(v, UT) {
  const real = surfDay(v, UT), now = performance.now(), s = VDAY[v.id];
  if (!s || now - s.at > 1000) { VDAY[v.id] = { d: real, at: now }; return real; }
  const dt = Math.min(0.1, (now - s.at) / 1000); s.at = now;
  s.d += Math.max(-0.25 * dt, Math.min(0.25 * dt, real - s.d));
  return s.d;
}
function surfDay(v, UT) { const st = V.vState(v, UT), p = O.bodyAbs(v.body, UT); return smooth(-0.15, 0.15, sunElev(v.body, p.x + st.x, p.y + st.y, UT)); }
// the sky over the launch site, shared by the Base tab and the flight view: the sun's height and which side it is on,
// and where Selene stands and how much of it is lit (h: + toward the right of the screen, as the flight view sees it)
export function siteSun(UT) {
  if (globalThis.__siteSun) return globalThis.__siteSun;          // (a test can fix the time of day)
  const b = BODIES[HOME], p = O.bodyAbs(HOME, UT), u = LAUNCH_SITE + O.rotAngle(HOME, UT);
  const wx = p.x + b.R * Math.cos(u), wy = p.y + b.R * Math.sin(u);
  const e = sunElev(HOME, wx, wy, UT), sa = Math.atan2(-wy, -wx);
  const m = O.bodyAbs('selene', UT), ma = Math.atan2(m.y - wy, m.x - wx);
  const u2 = LAUNCH_SITE + O.rotAngle(HOME, UT + 120), p2 = O.bodyAbs(HOME, UT + 120), rising = sunElev(HOME, p2.x + b.R * Math.cos(u2), p2.y + b.R * Math.sin(u2), UT + 120) > e;
  return { elev: e, rising, day: smooth(-0.22, 0.18, e), dusk: Math.max(0, 1 - Math.abs(e) / 0.3), h: Math.sin(sa - u),
           mElev: Math.cos(ma - u), mH: Math.sin(ma - u), mLit: (1 - Math.cos(ma - sa)) / 2 };
}
// one sky palette for Terra, wherever it is drawn
export function terraSkyCols(day, dusk) {
  const C = SKYDEF.terra;
  return { zen: mixC(C[3], C[0], day), hor: mixC(mixC(C[4], C[1], day), C[2], dusk * 0.75) };
}
// Selene in the sky: a disc lit on the sun's side, the rest in earthshine
function skyMoon(ctx, x, y, r, lit, sdx, sdy, day) {
  const mg = ctx.createRadialGradient(x, y, 0, x, y, r * 4); mg.addColorStop(0, `rgba(230,226,215,${0.14 * (1 - day * 0.7)})`); mg.addColorStop(1, 'rgba(230,226,215,0)');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, O.TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, O.TAU); ctx.clip();
  // by day the unlit side disappears into the blue and the lit part is a pale, washed-out shape (as the real one looks)
  ctx.fillStyle = `rgba(40,44,52,${(0.55 + 0.35 * (1 - day)) * (1 - day * 0.92)})`; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  // the lit part: a disc shifted toward the sun; fully over the moon when full, off it when new
  const sl = Math.hypot(sdx, sdy) || 1, off = 2 * r * (1 - lit);
  ctx.fillStyle = `rgba(232,232,236,${1 - day * 0.62})`; ctx.beginPath(); ctx.arc(x + sdx / sl * off, y + sdy / sl * off, r, 0, O.TAU); ctx.fill();
  ctx.restore();
}
function baseBackdrop(W, gy, dpr, sun, H) {
  const qd = Math.round(sun.day * 24), qk = Math.round(sun.dusk * 24), qh = Math.round((sun.h || 0) * 12), qc = Math.round(weatherNow().cloud * 8);
  const key = `${W}|${gy}|${dpr}|${qd}|${qk}|${qh}|${H}|${qc}`;
  if (baseBgKey === key) return baseBg;
  baseBgKey = key;
  const day = qd / 24, dusk = qk / 24, sx = W * (0.5 + 0.45 * Math.max(-1, Math.min(1, qh / 12)));
  baseBg = document.createElement('canvas'); baseBg.width = W * dpr; baseBg.height = gy * dpr;
  const g = baseBg.getContext('2d'); g.scale(dpr, dpr);
  // the same palette and gradient as the flight view's sky, so stepping onto the pad changes nothing
  const { zen, hor } = terraSkyCols(day, dusk);
  const span = Math.max(H * 0.9, 200), sky = g.createLinearGradient(0, gy - span, 0, gy);
  sky.addColorStop(0, rgba(zen, 1)); sky.addColorStop(0.7, rgba(mixC(zen, hor, 0.6), 1)); sky.addColorStop(1, rgba(hor, 1));
  g.fillStyle = sky; g.fillRect(0, 0, W, gy);
  if (dusk > 0) {
    // sunrise and sunset: gold low at the sun, rose and then violet bands higher up across the whole sky (the belt of
    // Venus), all muted when cloud covers the sky
    const cov = 1 - 0.7 * smooth(0.45, 0.95, qc / 8), dk = dusk * cov;
    const band = g.createLinearGradient(0, gy - span, 0, gy);
    band.addColorStop(0, 'rgba(90,70,130,0)'); band.addColorStop(0.45, `rgba(120,86,140,${0.18 * dk})`); band.addColorStop(0.78, `rgba(214,120,120,${0.22 * dk})`); band.addColorStop(1, `rgba(246,170,100,${0.3 * dk})`);
    g.fillStyle = band; g.fillRect(0, 0, W, gy);
    const glow = g.createRadialGradient(sx, gy, 0, sx, gy, W * 0.95);
    glow.addColorStop(0, `rgba(250,176,96,${0.5 * dk})`); glow.addColorStop(0.18, `rgba(240,140,80,${0.32 * dk})`); glow.addColorStop(0.45, `rgba(180,90,100,${0.12 * dk})`); glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, gy);
  }
  const r = mulberry(9), sa = 1 - day;
  if (sa > 0.02) for (let i = 0; i < 90; i++) { const y = r() * gy * 0.7; g.fillStyle = `rgba(255,255,255,${sa * (0.08 + r() * 0.4) * (1 - y / (gy * 0.7))})`; g.fillRect(r() * W, y, r() < 0.9 ? 1 : 1.5, r() < 0.9 ? 1 : 1.5); }
  return baseBg;
}
// ---------------------------------------------------------------- weather over the Terra space center
// Slow, deterministic weather from the wall clock (the same for everyone on the same minute, and continuous across
// visits): clear spells, building cloud, and now and then a passing shower. The wind drives clouds, rain and smoke.
export function weatherNow(tSec = Date.now() / 1000) {
  if (globalThis.__wx) return globalThis.__wx;          // a test can fix the weather
  if (VES) { const n = Math.sin(tSec / 419) + Math.sin(tSec / 173 + 1.3) * 0.55; return { cloud: Math.max(0, Math.min(0.45, 0.2 + n * 0.18)), rain: 0, wind: 4 + 3 * (0.5 + 0.5 * Math.sin(tSec / 251 + 2)) }; }      // (Solace: thin, dry air: high wisps, dust on the wind, no rain)
  const n = Math.sin(tSec / 419) + Math.sin(tSec / 173 + 1.3) * 0.55 + Math.sin(tSec / 61 + 4.1) * 0.2;
  const cloud = Math.max(0, Math.min(1, 0.42 + n * 0.42));
  const rain = Math.max(0, Math.min(1, (cloud - 0.8) / 0.14));
  // px/s at base scale, always to the right (kept gentle: even the windiest spell drifts the clouds along slowly)
  const wind = 3 + 3 * (0.5 + 0.5 * Math.sin(tSec / 251 + 2)) + rain * 2;
  return { cloud, rain, wind };
}
let wxCache = null;
function baseClouds(ctx, W, gy, time, sun, wx, scroll, front) {
  const rn = wx.rain || 0, n = front ? Math.round(wx.cloud * 4 + rn * 3) : Math.round(2 + wx.cloud * 8 + rn * 6);     // rain packs the sky
  // the light on them: white by day, rose at dusk, grey-blue at night, greyer as the sky closes in
  const q = v => Math.round(v / 12) * 12;
  const dayL = mixC(mixC([70, 80, 100], [255, 252, 246], sun.day), [255, 176, 140], sun.dusk * 0.7);
  const L = mixC(dayL, mixC([52, 58, 70], [150, 156, 166], sun.day), Math.min(1, wx.cloud * 0.6 + rn * 0.35)).map(q), S = mixC(L, [40, 46, 58], 0.45 + wx.cloud * 0.25).map(q);
  for (let i = 0; i < n; i++) {
    const sd = i * 13 + (front ? 101 : 0), sp = (front ? 1.25 : 1) * (0.5 + hash(sd) * 0.6) * wx.wind * 0.45;      // (a player found the clouds in fast motion: about half the old drift)
    // three shapes: flat banks, ordinary heaps, and now and then a tall towering one
    const shp = hash(sd + 9), asp = front ? 0.58 : shp < 0.35 ? 0.3 : shp > 0.88 ? 0.95 : 0.58;
    const w = (front ? 260 : (shp < 0.35 ? 220 : 150) + hash(sd + 1) * 130) * (0.7 + wx.cloud * 0.6 + rn * 0.3), h = w * asp;
    const span = W + w * 2 + 400, x = ((hash(sd + 2) * span + time * sp - scroll * (front ? 0.08 : 0.03)) % span + span) % span - w;
    const y = (front ? SY(gy, 0.02) : SY(gy, 0.04 + hash(sd + 3) * 0.32)) - h * 0.55;
    ctx.globalAlpha = Math.min(1, (front ? 0.55 + rn * 0.25 : 0.85) * Math.min(1, 0.35 + wx.cloud));
    ctx.drawImage(cloudSprite(sd % 7, L.join(','), S.join(',')), x, y, w, h);
  }
  ctx.globalAlpha = 1;
}
// birds now and then (not in the rain or at night), of a few kinds: a V of geese, a loose flock of small birds that
// bound along, a pair of gulls, a hawk circling on a thermal. Far ones are smaller and paler.
function bird(ctx, x, y, s, flap, glide) {
  const up = glide ? 0.35 : flap;
  ctx.beginPath(); ctx.moveTo(x - s, y - up * s * 0.5); ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.35 - up * s * 0.18, x, y);
  ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.35 - up * s * 0.18, x + s, y - up * s * 0.5); ctx.stroke();
}
// a wingbeat: a quick downstroke and a slower recovery (not a sine), each bird on its own rhythm; the body lifts a
// little on each downstroke instead of the whole flock bobbing together
function wingbeat(time, freq, ph) { const p = ((time * freq + ph) % 1 + 1) % 1; return p < 0.38 ? 1 - 2 * smooth(0, 0.38, p) : -1 + 2 * smooth(0.38, 1, p); }
function baseBirds(ctx, W, gy, time, sun, wx) {
  if (sun.day < 0.35 || wx.rain > 0.2) return;
  const P = 55, k = Math.floor(time / P), h = q => hash(k * 11 + q);
  if (h(1) < 0.3) return;
  const kind = h(2) < 0.3 ? 'geese' : h(2) < 0.6 ? 'small' : h(2) < 0.82 ? 'gulls' : 'hawk';
  const far = 0.55 + h(3) * 0.45;                            // 1 near, ~0.55 far
  const dir = h(4) < 0.5 ? 1 : -1, y0 = SY(gy, 0.14 + h(5) * 0.3);
  const shade = sun.day > 0.6 ? 34 : 22;
  ctx.strokeStyle = `rgba(${shade},${shade + 4},${shade + 10},${0.45 + far * 0.35})`; ctx.lineCap = 'round';
  const dur = { geese: 30, small: 16, gulls: 24, hawk: 48 }[kind], f = (time % P) / dur;
  if (f > 1) { ctx.lineCap = 'butt'; return; }
  const cross = x0 => dir > 0 ? -40 + f * (W + 80) - x0 : W + 40 - f * (W + 80) + x0;
  if (kind === 'geese') {
    const n = 5 + Math.floor(h(6) * 8); ctx.lineWidth = 1.2 * far;
    for (let i = 0; i < n; i++) {
      const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
      const hb = hash(k * 41 + i), fl = wingbeat(time, 0.85 + hb * 0.25, hb * 5);
      const bx = cross(row * 14 * far) + Math.sin(time * 0.13 + hb * 6) * 2, by = y0 + row * 6.5 * far * side + Math.sin(time * 0.17 + hb * 9) * 1.2 + fl * 0.35 * far;
      bird(ctx, bx, by, 4.6 * far, fl, false);
    }
  } else if (kind === 'small') {
    const n = 6 + Math.floor(h(6) * 10); ctx.lineWidth = 0.9 * far;
    for (let i = 0; i < n; i++) {
      // each one bounds: a few quick flaps up, a dip with wings folded
      const hb = hash(k * 31 + i), bnd = (time * 1.6 + hb * 7) % 1;
      const bx = cross(hb * 60 * far) + Math.sin(time * 0.4 + hb * 9) * 5, by = y0 + (hash(k * 37 + i) - 0.5) * 26 * far + (bnd < 0.55 ? -smooth(0, 0.55, bnd) : -1 + smooth(0.55, 1, bnd)) * 2.2 * far;
      bird(ctx, bx, by, 2.2 * far, bnd < 0.55 ? wingbeat(time, 3.2 + hb, hb * 3) : -0.6, false);
    }
  } else if (kind === 'gulls') {
    ctx.lineWidth = 1.2 * far;
    for (let i = 0; i < 2; i++) {
      const cyc = (time * (0.16 + i * 0.03) + i * 0.37) % 1;             // a few slow beats, then a long glide
      const bx = cross(i * 26 * far) + Math.sin(time * 0.11 + i * 3) * 10, by = y0 + i * 9 + Math.sin(time * 0.09 + i) * 5;
      bird(ctx, bx, by, 5.4 * far, cyc < 0.3 ? wingbeat(time, 1.1 + i * 0.15, i * 0.4) : 0, cyc >= 0.3);
    }
  } else {
    // a hawk riding a thermal: slow wide circles drifting with the wind, hardly a wingbeat
    ctx.lineWidth = 1.3 * far;
    const cx = W * (0.2 + h(7) * 0.6) + f * wx.wind * 18 * dir, a = time * 0.5 * dir, rr = 26 * far;
    const bx = cx + Math.cos(a) * rr, by = y0 - f * 20 + Math.sin(a) * rr * 0.35;
    ctx.globalAlpha = Math.min(1, Math.sin(f * Math.PI) * 3);
    bird(ctx, bx, by, 6.2 * far, Math.sin(time * 4) * (Math.sin(time * 0.3) > 0.9 ? 1 : 0), true);
    ctx.globalAlpha = 1;
  }
  ctx.lineCap = 'butt';
}
// sky heights: in the base view a sky object sits at a fraction f of the way down to the horizon. In the flight view the
// horizon drops as the camera climbs, so the same object must keep its height ABOVE THE HORIZON (move with the ground),
// not stay a fraction of the screen (which left the cirrus and jets hanging still while the rocket climbed past them).
let skyRef = 0, sunPx = null, turbAng = 0, turbT = null;
const SY = (gy, f) => skyRef ? gy - skyRef * (1 - f) : gy * f;
// heat shimmer: re-draws a small patch of what is already on the canvas in thin horizontal bands, each nudged sideways
// by a travelling wave, so hot air above a flame or an engine wobbles the scene behind it. (x, y, w, h) is in the
// caller's coordinates; the patch is copied out first so no band reads pixels another band has already moved. A small
// budget per frame keeps it cheap on a phone, and any failure (odd transform, zero size) just skips the effect.
let shimmerBudget = 0, shimCv = null;
function shimmer(ctx, x, y, w, h, amp, t) {
  if (shimmerBudget <= 0 || !(w > 0) || !(h > 0)) return; shimmerBudget--;
  const cv = ctx.canvas, m = ctx.getTransform();
  const xs = [], ys = []; for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { xs.push(m.a * px + m.c * py + m.e); ys.push(m.b * px + m.d * py + m.f); }
  const X0 = Math.max(0, Math.floor(Math.min(...xs))), X1 = Math.min(cv.width, Math.ceil(Math.max(...xs))), Y0 = Math.max(0, Math.floor(Math.min(...ys))), Y1 = Math.min(cv.height, Math.ceil(Math.max(...ys)));
  const PW = X1 - X0, PH = Y1 - Y0; if (!(PW >= 6 && PH >= 6) || PW > 900 || PH > 900) return;
  if (!shimCv) shimCv = document.createElement('canvas');
  if (shimCv.width < PW || shimCv.height < PH) { shimCv.width = Math.max(shimCv.width, PW); shimCv.height = Math.max(shimCv.height, PH); }
  const sc = shimCv.getContext('2d'); sc.clearRect(0, 0, PW, PH); sc.drawImage(cv, X0, Y0, PW, PH, 0, 0, PW, PH);
  const A = Math.min(3, Math.max(0, amp * Math.hypot(m.a, m.b))), bands = Math.min(28, Math.max(6, Math.round(PH / 4))), bh = PH / bands;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  for (let i = 0; i < bands; i++) { const f = i / bands, off = Math.sin(t * 11 + i * 0.9) * A * Math.sin(f * Math.PI);
    const sy = Math.floor(i * bh), sh = Math.min(PH - sy, Math.ceil(bh) + 1); if (sh > 0) ctx.drawImage(shimCv, 0, sy, PW, sh, X0 + off, Y0 + sy, PW, sh); }
  ctx.restore();
}
// shooting stars on clear nights: one now and then, a short bright streak with a fading tail
function baseMeteors(ctx, W, gy, time, sun, wx) {
  if (sun.day > 0.25 || wx.cloud > 0.6) return;
  const P = 9, kk = Math.floor(time / P), f = (time % P) / 0.7, force = (globalThis.__atmo || {}).meteor; if (f > 1 || (!force && hash(kk * 5 + 1) > 0.55)) return;
  const x0 = W * (0.1 + hash(kk * 5 + 2) * 0.8), y0 = SY(gy, 0.05 + hash(kk * 5 + 3) * 0.3), dir = hash(kk * 5 + 4) < 0.5 ? -1 : 1, len = 60 + hash(kk) * 70;
  const hx = x0 + dir * len * f, hy = y0 + len * 0.45 * f, a = Math.max(0, (1 - f) * (1 - sun.day * 3));
  const g = ctx.createLinearGradient(hx, hy, hx - dir * 40, hy - 18); g.addColorStop(0, `rgba(255,255,250,${0.9 * a})`); g.addColorStop(1, 'rgba(255,255,250,0)');
  ctx.strokeStyle = g; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - dir * 40, hy - 18); ctx.stroke();
}
// an aurora on some clear nights: soft green curtains with a violet fringe, rippling slowly above the far hills
function baseAurora(ctx, W, gy, time, sun, wx) {
  if (sun.day > 0.2 || wx.cloud > 0.55) return;
  const force = (globalThis.__atmo || {}).aurora, P = 900, kk = Math.floor(time / P), ph = force ? 0.5 : (time % P) / P; if (!force && hash(kk * 3 + 7) > 0.35) return;
  const amt = Math.sin(ph * Math.PI) * (1 - sun.day * 5) * (1 - wx.cloud); if (amt < 0.03) return;
  const base = SY(gy, 0.62), top = SY(gy, 0.18);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let x = 0; x < W; x += 6) {
    const r = Math.sin(x * 0.012 + time * 0.07) * 0.5 + Math.sin(x * 0.031 - time * 0.11) * 0.3 + Math.sin(x * 0.005 + kk) * 0.4;
    const a = Math.max(0, r + 0.25) * 0.16 * amt; if (a < 0.004) continue;
    const yt = top + (Math.sin(x * 0.02 + time * 0.2) + 1) * (base - top) * 0.12, g = ctx.createLinearGradient(0, yt, 0, base);
    g.addColorStop(0, `rgba(170,110,220,${a * 0.5})`); g.addColorStop(0.25, `rgba(90,255,170,${a})`); g.addColorStop(1, 'rgba(90,255,170,0)');
    ctx.fillStyle = g; ctx.fillRect(x, yt, 6, base - yt);
  }
  ctx.restore();
}
// storms: inside heavy rain the cloud lights up now and then, and sometimes a bolt finds the far hills. Gentle on
// purpose: a dim flash, never a full-screen white strobe.
function baseLightning(ctx, W, gy, H, time, wx) {
  if (wx.rain < 0.35) return;
  const P = 6.5, kk = Math.floor(time / P), force = (globalThis.__atmo || {}).bolt, f = force ? 0.05 : time % P; if ((!force && hash(kk * 9 + 1) > 0.25 + wx.rain * 0.5) || f > 0.6) return;
  const flick = f < 0.08 ? 1 : f < 0.16 ? 0.3 : f < 0.24 ? 0.8 : Math.max(0, 1 - (f - 0.24) / 0.36);
  ctx.fillStyle = `rgba(210,220,255,${0.16 * flick * wx.rain})`; ctx.fillRect(0, 0, W, gy);
  if ((force || hash(kk * 9 + 2) < 0.55) && f < 0.3) {
    const y0 = SY(gy, 0.12), yb = gy - 70 - hash(kk) * 20; if (yb <= y0) return;
    let x = W * (0.15 + hash(kk * 9 + 3) * 0.7), y = y0;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let i = 0; i < 10; i++) { x += (hash(kk * 31 + i) - 0.5) * 22; y += (yb - y0) / 10; ctx.lineTo(x, y); }
    ctx.strokeStyle = `rgba(170,190,255,${0.25 * flick})`; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = `rgba(240,244,255,${0.9 * flick})`; ctx.lineWidth = 1.4; ctx.stroke();
  }
}
// morning ground fog: pale banks lying low between the hills at dawn, thinning as the sun climbs, gone in wind or rain
let fogCv = null;
function baseFog(ctx, W, gy, time, sun, wx) {
  if (!sun.rising || sun.elev == null || sun.elev < -0.2 || sun.elev > 0.35) return;
  const amt = Math.min(1, (sun.elev + 0.2) / 0.12) * Math.min(1, (0.35 - sun.elev) / 0.2) * Math.max(0, 1 - wx.wind / 22) * (1 - wx.rain);
  if (!(amt >= 0.03)) return;
  if (!fogCv) { fogCv = document.createElement('canvas'); fogCv.width = 256; fogCv.height = 48; const g = fogCv.getContext('2d'); g.filter = 'blur(6px)';
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(20 + i * 27, 30 + Math.sin(i * 1.7) * 4, 36, 9 + (i % 3) * 3, 0, 0, Math.PI * 2); g.fill(); }
    g.filter = 'none'; }
  const lit = mixC([150, 160, 176], [236, 232, 226], sun.day);
  ctx.save(); ctx.globalAlpha *= 0.8 * amt * (0.3 + 0.7 * sun.day);
  for (let j = 0; j < 2; j++) { const y = gy - 52 + j * 26, w = 520, sp = (time * (3 + j * 2)) % w;
    for (let x = -sp - w * (j * 0.5); x < W; x += w) ctx.drawImage(fogCv, x, y, w, 70); }
  ctx.restore();
  ctx.fillStyle = rgba(lit, 0.12 * amt); ctx.fillRect(0, gy - 30, W, 30);
}
// a jet crossing high up every so often, leaving a contrail that lingers, spreads and drifts with the wind
function baseJets(ctx, W, gy, time, sun, wx) {
  const P = 95, k = Math.floor(time / P), dur = 45, f = (time % P) / dur;
  if (hash(k * 7 + 1) < 0.25 || wx.cloud > 0.85) return;
  const dir = hash(k * 7 + 2) < 0.5 ? 1 : -1, y = SY(gy, 0.08 + hash(k * 7 + 3) * 0.22), climb = (hash(k * 7 + 4) - 0.5) * 30;
  const span = W + 160, fx = Math.min(f, 1), x = dir > 0 ? -80 + fx * span : W + 80 - fx * span, yj = y + climb * fx;
  const lit = mixC([150, 156, 170], [250, 250, 252], sun.day), trail = Math.min(span, (time % P) / dur * span);
  // contrail: a thin bright line near the jet, wider and fainter with age, gone after a while
  const age = Math.max(0, (time % P) - dur), fadeAll = Math.max(0, 1 - age / 40);
  if (fadeAll <= 0) return;
  // one continuous trail: bright and thin at the jet, wider, softer and fainter toward its old end, bent by the wind
  const tx = x - dir * trail, drift = wx.wind * 2, tA = 0.5 * fadeAll * (0.6 + sun.day * 0.4);
  const path = () => { ctx.beginPath(); ctx.moveTo(x, yj); ctx.quadraticCurveTo(x - dir * trail * 0.5 + drift * 0.5, yj - climb * (trail / span) * 0.5 + 1, tx + drift, yj - climb * (trail / span) + 2); };
  ctx.lineCap = 'round';
  for (const [wdt, al] of [[5, 0.25], [2.2, 0.55], [0.9, 1]]) {
    const g = ctx.createLinearGradient(x, 0, tx, 0);
    g.addColorStop(0, rgba(lit, 0)); g.addColorStop(0.015, rgba(lit, tA * al)); g.addColorStop(0.5, rgba(lit, tA * al * 0.55)); g.addColorStop(1, rgba(lit, 0));
    ctx.strokeStyle = g; ctx.lineWidth = wdt * (1 + age / 30); path(); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  if (f <= 1) {
    ctx.fillStyle = rgba(sun.day > 0.4 ? [70, 76, 86] : [30, 32, 38], 0.9); ctx.fillRect(x - 2, yj - 0.5, 4, 1); ctx.fillRect(x - 0.5 * dir, yj - 1.5, 1, 3);
    if (sun.day > 0.4 && Math.sin(time * 0.8 + k) > 0.7) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(x, yj - 0.5, 1, 1); }     // a glint of sun
    if (sun.day < 0.6 && (time % 1.2) < 0.12) { ctx.fillStyle = '#ff5a3c'; ctx.fillRect(x - 2.5, yj - 0.5, 1.2, 1.2); }
  }
}
// high, thin cirrus: soft, fibrous veils far above the cumulus, coming and going on their own slow cycle. Each veil is a
// pre-blurred sprite (a hazy body plus fine combed strands), tinted to the light and stretched along the wind.
const cirrusCache = new Map();
function cirrusSprite(variant, col) {
  const key = variant + '|' + col;
  let c = cirrusCache.get(key); if (c) return c;
  if (cirrusCache.size > 40) cirrusCache.clear();
  const W = 512, H = 110; c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), r = mulberry(400 + variant * 31), C = col.split(',').map(Number);
  // the hazy body: a few wide, very soft lens shapes
  g.filter = 'blur(10px)';
  for (let i = 0; i < 4; i++) {
    const x = 90 + r() * 330, y = 45 + (r() - 0.5) * 22, rx = 70 + r() * 90, ry = 6 + r() * 8;
    g.fillStyle = rgba(C, 0.22); g.beginPath(); g.ellipse(x, y, rx, ry, (r() - 0.5) * 0.12, 0, O.TAU); g.fill();
  }
  // fine strands combed out by the wind, each fading at both ends, with a hook curling up at the trailing end
  g.filter = 'blur(1.6px)'; g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x0 = 40 + r() * 200, len = 150 + r() * 230, y0 = 30 + r() * 40, bend = (r() - 0.5) * 14, hook = r() < 0.4 ? -(6 + r() * 10) : 0;
    const gr = g.createLinearGradient(x0, 0, x0 + len, 0);
    const a = 0.18 + r() * 0.3;
    gr.addColorStop(0, rgba(C, 0)); gr.addColorStop(0.2, rgba(C, a)); gr.addColorStop(0.75, rgba(C, a * 0.8)); gr.addColorStop(1, rgba(C, 0));
    g.strokeStyle = gr; g.lineWidth = 0.8 + r() * 1.8;
    g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + len * 0.35, y0 + bend, x0 + len * 0.7, y0 - bend * 0.5, x0 + len, y0 + hook); g.stroke();
  }
  g.filter = 'none';
  cirrusCache.set(key, c);
  return c;
}
function baseCirrus(ctx, W, gy, time, sun, wx) {
  const amt = Math.max(0, Math.sin(time / 330 + 0.7) * 0.6 + 0.25) * (1 - wx.rain) * (1 - Math.max(0, wx.cloud - 0.6) * 2);
  if (amt < 0.05) return;
  const q = v => Math.round(v / 16) * 16;
  const lit = mixC(mixC([96, 106, 128], [255, 253, 250], sun.day), [255, 186, 156], sun.dusk * 0.8).map(q).join(',');
  for (let i = 0; i < 4; i++) {
    const sd = i * 19 + 5, w = 260 + hash(sd) * 220, h = w * 0.2, span = W + w * 2;
    const x = ((hash(sd + 1) * span + time * wx.wind * 0.22) % span + span) % span - w, y = SY(gy, 0.03 + hash(sd + 2) * 0.16);
    ctx.globalAlpha = amt * (0.55 + hash(sd + 3) * 0.35);
    ctx.drawImage(cirrusSprite(i % 3, lit), x, y, w, h);
  }
  ctx.globalAlpha = 1;
}
// rain: slanted streaks in two depths, splashes on the ground, and a grey veil
function baseRain(ctx, W, H, gy, time, wx, sun) {
  if (wx.rain <= 0.01) return;
  const r = wx.rain, slant = 0.18 + wx.wind * 0.012;
  ctx.fillStyle = `rgba(${sun.day > 0.5 ? '120,128,140' : '30,34,42'},${0.18 * r})`; ctx.fillRect(0, 0, W, H);
  for (const [n, len, sp, a, wdt] of [[90, 12, 250, 0.22, 0.8], [60, 20, 360, 0.35, 1.1]]) {      // (slower, longer streaks: at the idle frame rate the old ones jumped a long way each frame and read as fast motion)
    ctx.strokeStyle = `rgba(200,210,224,${a * r})`; ctx.lineWidth = wdt; ctx.beginPath();
    for (let i = 0; i < n * r; i++) {
      const sx = hash(i * 7 + len), ph = (time * sp / H + hash(i * 3 + len)) % 1;
      const y = ph * (gy + 30) - 20, x = ((sx * (W + 80) + y * slant + time * wx.wind * 0.45) % (W + 80)) - 40;
      ctx.moveTo(x, y); ctx.lineTo(x + len * slant, y + len);
    }
    ctx.stroke();
  }
  // splashes along the ground
  ctx.fillStyle = `rgba(210,220,232,${0.35 * r})`;
  for (let i = 0; i < 40 * r; i++) { const ph = (time * 3 + hash(i * 11)) % 1; if (ph > 0.25) continue; const x = hash(i * 13 + Math.floor(time * 3 + hash(i * 11))) * W; ctx.fillRect(x - ph * 6, gy + 2 + hash(i) * (H - gy) * 0.6, 1 + ph * 12, 0.8); }
}
// The landscape around the space center: sky, sun and Selene, weather, the far ridge and its wind turbines, the town,
// the near hills with trees and a power line, and the ground. Drawn by the base view, and by the flight view behind the
// pad, so stepping from one to the other is the same place under the same sky.
function siteScenery(ctx, W, H, gy, scroll, time, sun, o, dpr, wx) {
  // (the clouds' heights over the ground are scaled with the zoom like everything else on the ground: kept at a fixed
  // distance on screen, they slid up and down against the hills and the pad as you pinched)
  skyRef = o.flight ? Math.round(H * (o.z || 1) * 0.74) : 0;
  // the weather (clouds, cirrus, fog, rain, lightning, the aurora and meteors) is drawn in screen terms, unscaled, in the
  // launch view: those layers wrap round the width of the view, and with the view's width in the zoomed drawing changing
  // with the zoom, every cloud raced sideways as the camera zoomed (a pinch, or the climb's own pull-back)
  const zS = o.flight && o.z ? o.z : 1;
  const inSky = fn => { if (zS === 1) return fn(W, gy, scroll, H);
    ctx.save(); ctx.scale(1 / zS, 1 / zS); fn(W * zS, gy * zS, o.scroll0 != null ? o.scroll0 : scroll * zS, H * zS); ctx.restore(); };
  if (o.flight) {
    // the flight view's horizon moves every frame as the camera climbs: draw one cached sky, anchored to the horizon
    const Wq = Math.ceil(W / 24) * 24, Hq = Math.ceil(H / 24) * 24, bg = baseBackdrop(Wq, Hq, dpr || 1, sun, Hq);
    if (gy > H) { ctx.fillStyle = rgba(terraSkyCols(Math.round(sun.day * 24) / 24, Math.round(sun.dusk * 24) / 24).zen, 1); ctx.fillRect(0, 0, W, gy - H + 1); }
    ctx.drawImage(bg, 0, gy - H, W, H);
  } else ctx.drawImage(baseBackdrop(W, gy, dpr || 1, sun, H), 0, 0, W, gy);
  // an overcast sky greys over
  if (wx.cloud > 0.45) { ctx.fillStyle = `rgba(${sun.day > 0.5 ? '138,146,158' : '22,26,34'},${Math.min(0.75, (wx.cloud - 0.45) * 0.9 + (wx.rain || 0) * 0.22)})`; ctx.fillRect(0, 0, W, gy); }
  // behind heavy cloud and rain the sun and moon are only a faint glow (back to full as the flight view climbs out)
  const veil = 1 - Math.min(0.85, Math.max(0, wx.cloud - 0.5) * 1.2 + (wx.rain || 0) * 0.45), veilA = o.flight && o.blend != null ? veil + (1 - veil) * (1 - o.blend) : veil;
  // the sun and Selene where they really are in the sky over the site (the same places the flight view shows them)
  if (sun.elev > -0.12 && sun.h != null) {
    const gS = o.flight ? Math.min(gy, H * 0.74) : gy;
    let px = W * (0.5 + 0.45 * sun.h), py = gS - Math.max(-0.1, sun.elev) * gS * 0.9;
    // in the flight view, slide toward where the flight sky puts the sun as this landscape fades out
    if (o.sunTo) { const f = o.blend; px = o.sunTo.x + (px - o.sunTo.x) * f; py = o.sunTo.y + (py - o.sunTo.y) * f; }
    const sr = 140 / (o.z || 1), warm = mixC([255, 250, 235], [255, 170, 90], sun.dusk), sg = ctx.createRadialGradient(px, py, 0, px, py, sr);
    sg.addColorStop(0, rgba(warm, 0.9)); sg.addColorStop(0.08, rgba(warm, 0.55)); sg.addColorStop(1, rgba(warm, 0));
    const ga = ctx.globalAlpha; ctx.globalAlpha = (o.flight && o.sunTo ? 1 : ga) * veilA;          // one sun, sliding to its place in the flight sky
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(px, py, sr, 0, O.TAU); ctx.fill(); ctx.globalAlpha = ga;
    sunPx = [px, py];
  } else sunPx = null;
  if (sun.mElev != null && sun.mElev > 0.02) {
    const gS = o.flight ? Math.min(gy, H * 0.74) : gy;
    let mx = W * (0.5 + 0.45 * sun.mH), my = gS - sun.mElev * gS * 0.9;
    if (o.moonTo) { const f = o.blend; mx = o.moonTo.x + (mx - o.moonTo.x) * f; my = o.moonTo.y + (my - o.moonTo.y) * f; }
    const ga = ctx.globalAlpha; ctx.globalAlpha = (o.flight && o.moonTo ? 1 : ga) * veilA;
    skyMoon(ctx, mx, my, 9 / (o.z || 1), sun.mLit, sun.h || 0, -(sun.elev || 0), sun.day); ctx.globalAlpha = ga;
  }
  const ridge = (par, top, bot, amp, base, seed, snow) => {
    const g = ctx.createLinearGradient(0, gy - base - amp * 1.4, 0, gy);
    g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, gy);
    const pts = [];
    for (let x = 0; x <= W + 16; x += 8) {
      const wx = x + scroll * par;
      const h = Math.sin(wx * 0.006 + seed) * amp + Math.sin(wx * 0.017 + seed * 2) * amp * 0.45 + Math.sin(wx * 0.041 + seed * 3) * amp * 0.12;
      pts.push([x, gy - base - h]); ctx.lineTo(x, gy - base - h);
    }
    ctx.lineTo(W, gy); ctx.closePath(); ctx.fill();
    if (snow) { ctx.strokeStyle = 'rgba(220,200,190,0.12)'; ctx.lineWidth = 1; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
  };
  inSky((W, gy) => { baseAurora(ctx, W, gy, time, sun, wx); baseMeteors(ctx, W, gy, time, sun, wx); baseCirrus(ctx, W, gy, time, sun, wx); });
  // far mountains, faded almost into the sky by the haze, with a little snow on the highest peaks
  { const hz = mixC(terraSkyCols(sun.day, sun.dusk).hor, [70, 84, 104], 0.35 + 0.25 * sun.day), top = rgba(mixC(hz, [255, 255, 255], 0.04), 0.55 + 0.2 * (1 - sun.day));
    const peakY = x => { const wx2 = x + scroll * 0.05; const t1 = Math.abs(((wx2 * 0.0042 + 0.3) % 1 + 1) % 1 - 0.5) * 2, t2 = Math.abs(((wx2 * 0.0109 + 0.7) % 1 + 1) % 1 - 0.5) * 2;
      return gy - 96 - (1 - t1) * 46 - (1 - t2) * 16 - Math.sin(wx2 * 0.05) * 2; };
    ctx.fillStyle = top; ctx.beginPath(); ctx.moveTo(0, gy);
    for (let x = 0; x <= W + 6; x += 6) ctx.lineTo(x, peakY(x));
    ctx.lineTo(W, gy); ctx.closePath(); ctx.fill();
    // snow above the snow line: the same outline, clipped, fading out downward
    ctx.save(); ctx.beginPath(); ctx.moveTo(0, gy); for (let x = 0; x <= W + 6; x += 6) ctx.lineTo(x, peakY(x)); ctx.lineTo(W, gy); ctx.closePath(); ctx.clip();
    const sg = ctx.createLinearGradient(0, gy - 160, 0, gy - 128); sg.addColorStop(0, rgba(mixC(hz, [255, 252, 248], 0.6), 0.32 * (0.4 + sun.day * 0.6))); sg.addColorStop(1, rgba(hz, 0));
    ctx.fillStyle = sg; ctx.fillRect(0, gy - 165, W, 40); ctx.restore(); }
  inSky((W, gy, sc, H) => { baseClouds(ctx, W, gy, time, sun, wx, sc, false); baseLightning(ctx, W, gy, H, time, wx); baseJets(ctx, W, gy, time, sun, wx); });
  // your satellites drift across the sky
  const nS = Math.min(14, o.sats || 0);
  for (let i = 0; i < nS; i++) {
    const sp = 0.012 + hash(i * 7) * 0.02, f = (time * sp + hash(i * 3)) % 1;
    const x = -20 + f * (W + 40), y = SY(gy, 0.12 + hash(i * 11) * 0.4) - Math.sin(f * Math.PI) * 18;
    ctx.fillStyle = `rgba(255,255,255,${0.55 * Math.sin(f * Math.PI)})`; ctx.fillRect(x, y, 1.5, 1.5);
  }
  // the Ark: a bright, slightly long point crossing the sky every couple of minutes, brighter as it grows
  if (o.arkSky) {
    const f = (time / 140) % 1, x = -30 + f * (W + 60), y = SY(gy, 0.2) - Math.sin(f * Math.PI) * (skyRef || gy) * 0.12, a = Math.sin(f * Math.PI) * (0.35 + 0.1 * o.arkSky) * (1 - sun.day * 0.6);
    ctx.fillStyle = `rgba(255,248,232,${a})`; ctx.fillRect(x - 1.5 - o.arkSky * 0.3, y - 0.8, 3 + o.arkSky * 0.6, 1.6);
    if ((time % 1.6) < 0.08) { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(x + 2, y - 1, 2, 2); }
  }
  const dc = (n, d2) => rgba(mixC(n, d2, sun.day), 1);
  const ridgeY = (x, par, amp, base, seed) => { const wx = x + scroll * par; return gy - base - (Math.sin(wx * 0.006 + seed) * amp + Math.sin(wx * 0.017 + seed * 2) * amp * 0.45 + Math.sin(wx * 0.041 + seed * 3) * amp * 0.12); };
  if (VES) ridge(0.12, dc([40, 32, 36], [176, 136, 102]), dc([30, 24, 28], [146, 110, 82]), 34, 78, 1, true);      // (Solace: dune ridges)
  else ridge(0.12, dc([28, 36, 49], [96, 116, 140]), dc([20, 26, 35], [74, 92, 112]), 34, 78, 1, true);
  // wind turbines along the far ridge (on Solace, the domes' wind masts: the same, in the dune wind)
  { const tc = dc([34, 42, 56], [120, 138, 160]);
    if (turbT == null || time < turbT || time - turbT > 1) turbT = time; turbAng += (time - turbT) * wx.wind * 0.07; turbT = time;
    for (let i = 0; i < 9; i++) {
      const wx0 = 260 + i * 410 + hash(i * 5) * 120, x = ((wx0 - scroll * 0.12) % 3700 + 3700) % 3700 - 200; if (x < -30 || x > W + 30) continue;
      const yb = ridgeY(x, 0.12, 34, 78, 1), hh = 26 + hash(i) * 6;
      ctx.fillStyle = tc; ctx.fillRect(x - 0.6, yb - hh, 1.2, hh);
      ctx.save(); ctx.translate(x, yb - hh); ctx.rotate(turbAng + i);
      for (let q = 0; q < 3; q++) { ctx.rotate(O.TAU / 3); ctx.fillRect(-0.5, 0, 1, 11); }
      ctx.restore();
      if (Math.sin(time * 1.3 + i) > 0.8 && sun.day < 0.6) { ctx.fillStyle = '#ff5a3c'; ctx.fillRect(x - 1, yb - hh - 1, 2, 2); }
    } }
  // the town sits on the plain behind the near hills, so the hills cut off its base and it stays in the distance
  if (VES) domeSkyline(ctx, W, gy, scroll, time, sun, o.town || { levels: 0, pop: 0 });
  else townSkyline(ctx, W, gy, scroll, time, sun, o.town || { levels: 0, pop: 0 });
  if (VES) ridge(0.3, dc([30, 24, 24], [128, 96, 70]), dc([22, 18, 18], [104, 78, 58]), 20, 34, 3, false);
  else ridge(0.3, dc([18, 24, 32], [58, 74, 70]), dc([14, 18, 24], [44, 56, 52]), 20, 34, 3, false);
  // on the near hills: stands of trees (on Solace, dark rock outcrops)
  if (VES) { const tc = dc([16, 12, 12], [84, 62, 48]);
    for (let ix = Math.floor((scroll * 0.3) / 13), x = ix * 13 - (scroll * 0.3); x < W + 13; ix++, x += 13) { const wx = ix, r = hash(wx * 3 + 11); if (r > 0.3) continue;
      const yb = ridgeY(x, 0.3, 20, 34, 3), h = 3 + hash(wx * 7) * 5; ctx.fillStyle = tc; ctx.beginPath(); ctx.moveTo(x - h, yb + 2); ctx.lineTo(x - h * 0.3, yb - h); ctx.lineTo(x + h * 0.5, yb - h * 0.7); ctx.lineTo(x + h, yb + 2); ctx.fill(); } }
  else { const tc = dc([10, 14, 18], [40, 54, 46]), pc = dc([20, 26, 32], [70, 82, 84]), gust = wx.wind / 12;
    for (let ix = Math.floor((scroll * 0.3) / 9), x = ix * 9 - (scroll * 0.3); x < W + 9; ix++, x += 9) {
      const wx = ix, r = hash(wx * 3 + 11);
      if (r > 0.42) continue;
      const yb = ridgeY(x, 0.3, 20, 34, 3), h = 5 + hash(wx * 7) * 7;
      const sway = (Math.sin(time * 1.7 + wx * 0.9) * 0.6 + 0.6) * gust * h * 0.07;
      ctx.fillStyle = tc; ctx.beginPath(); ctx.moveTo(x - h * 0.32, yb + 2); ctx.lineTo(x + sway, yb - h); ctx.lineTo(x + h * 0.32, yb + 2); ctx.fill();
    } }
  inSky((W, gy) => baseFog(ctx, W, gy, time, sun, wx));
  // ground with a faint reflection of the sky glow
  const gg = ctx.createLinearGradient(0, gy, 0, H);
  if (VES) { gg.addColorStop(0, dc([26, 20, 20], [150, 116, 86])); gg.addColorStop(0.2, dc([18, 14, 14], [120, 92, 68])); gg.addColorStop(1, dc([10, 8, 8], [80, 60, 46])); }      // (Solace's sand)
  else { gg.addColorStop(0, dc([18, 21, 26], [70, 76, 70])); gg.addColorStop(0.2, dc([11, 13, 16], [52, 58, 52])); gg.addColorStop(1, dc([7, 8, 10], [36, 40, 36])); }
  ctx.fillStyle = gg; ctx.fillRect(0, gy, W, H - gy);
  ctx.fillStyle = 'rgba(255,190,150,0.16)'; ctx.fillRect(0, gy, W, 1);
}
export function drawBase(ctx, W, H, o) {
  if (VES) return drawHallBase(ctx, W, H, o);
  bPoolI = 0;
  shimmerBudget = 3;
  const { scroll, sel, time, plots, padLevel, hangarLevel, obsLevel, padParts, ghostParts, eff, flash, survey, dpr } = o;
  baseScrap = o.scrap || 0; baseCx = o.complex || null;
  baseK = Math.max(1, Math.min(1.7, H / 330));
  const K = baseK, SW = BASE_SLOT_W * K;
  const gy = Math.round(H * 0.74);
  const sun = o.sun || { day: 0, dusk: 1 };
  baseDay = sun.day; baseSunS = sun;
  const wx = baseWx = o.weather || weatherNow();
  siteScenery(ctx, W, H, gy, scroll, time, sun, o, dpr, wx);
  const dc = (n, d2) => rgba(mixC(n, d2, sun.day), 1);
  // ground texture: mown verge, tyre tracks, a drainage ditch, scrub and rocks in the near foreground
  { const near = VES ? dc([10, 8, 8], [70, 52, 40]) : dc([6, 8, 10], [30, 36, 30]), grass = VES ? dc([26, 20, 18], [160, 128, 96]) : dc([20, 26, 22], [84, 96, 78]);
    for (let ix = Math.floor((scroll) / 3), x = ix * 3 - (scroll); x < W; ix++, x += 3) { const wx = ix; if (hash(wx) < 0.6) { ctx.fillStyle = rgba(grass, 0.35); ctx.fillRect(x, gy + 1, 1, 1 + hash(wx * 3) * 2); } }
    ctx.fillStyle = rgba(near, 0.5); ctx.fillRect(0, gy + 36 * K, W, 2);
    for (let ix = Math.floor((scroll * 1.3) / 23), x = ix * 23 - (scroll * 1.3); x < W + 23; ix++, x += 23) {
      const wx = ix, r = hash(wx * 13 + 5); if (r > 0.45) continue;
      const yb = H - 2, h = 6 + hash(wx * 17) * 14;
      ctx.fillStyle = rgba(near, 0.95);
      if (r < 0.2) { ctx.beginPath(); ctx.ellipse(x, yb, h * 0.9, h * 0.45, 0, Math.PI, 0); ctx.fill(); }
      else { ctx.beginPath(); for (let q = 0; q < 6; q++) { const bx = x + (q - 3) * 1.6; ctx.moveTo(bx, yb); ctx.lineTo(bx + (hash(wx + q) - 0.5) * 6, yb - h * (0.5 + hash(wx * 3 + q) * 0.5)); } ctx.strokeStyle = rgba(near, 0.95); ctx.lineWidth = 1.2; ctx.stroke(); }
    } }
  // service road with small lights
  ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(0, gy + 4, W, 3);
  for (let ix = Math.floor((scroll * 1) / 60), x = ix * 60 - (scroll * 1); x < W; ix++, x += 60) { ctx.fillStyle = 'rgba(255,200,140,0.5)'; ctx.fillRect(x, gy + 5, 2, 1); }
  // traffic on the service road: a few cars and vans each way; headlights and tail lights after dark
  { const span = 2400, nite = 1 - sun.day;
    for (let i = 0; i < 5; i++) {
      const dir = i % 2 ? -1 : 1, sp = 22 + hash(i * 7) * 14, wx0 = ((hash(i * 3) * span + dir * time * sp) % span + span) % span, x = wx0 - (scroll % span) - 200;
      const xx = ((x % span) + span) % span - 200; if (xx < -40 || xx > W + 40) continue;
      const y = gy + (dir > 0 ? 6.5 : 4.2), L2 = (4.5 + hash(i) * 2) * Math.min(1.4, K);
      ctx.fillStyle = rgba(mixC([16, 18, 22], [70, 74, 80], sun.day), 0.95); ctx.fillRect(xx - L2 / 2, y - 1.6, L2, 1.6);
      if (nite > 0.35) {
        const hx = xx + dir * L2 / 2, g = ctx.createLinearGradient(hx, 0, hx + dir * 26, 0); g.addColorStop(0, `rgba(255,240,205,${0.35 * nite})`); g.addColorStop(1, 'rgba(255,240,205,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(hx, y - 1.2); ctx.lineTo(hx + dir * 26, y - 3); ctx.lineTo(hx + dir * 26, y + 1.5); ctx.lineTo(hx, y - 0.4); ctx.fill();
        ctx.fillStyle = 'rgba(255,246,220,0.95)'; ctx.fillRect(hx - (dir > 0 ? 0.8 : 0), y - 1.2, 0.8, 0.7);
        ctx.fillStyle = 'rgba(255,60,40,0.9)'; ctx.fillRect(xx - dir * L2 / 2 - (dir > 0 ? 0 : 0.7), y - 1.2, 0.7, 0.6);
      }
    } }
  // cloud shadows: soft dark patches drifting over the ground with the wind on a sunny, broken-cloud day
  { const amt = sun.day * smooth(0.2, 0.45, wx.cloud) * (1 - smooth(0.7, 0.92, wx.cloud)) * smooth(0.04, 0.15, sun.elev || 0);
    if (amt > 0.02) {
      const span = W + 900, n = 4;
      for (let i = 0; i < n; i++) {
        const w = (160 + hash(i * 31 + 7) * 220) * K, sp = wx.wind * 0.45 * (0.6 + hash(i * 5) * 0.3);
        const x = ((hash(i * 11 + 2) * span + time * sp - scroll) % span + span) % span - 450;
        const g = ctx.createRadialGradient(x, gy + 14 * K, 0, x, gy + 14 * K, w / 2);
        g.addColorStop(0, `rgba(10,14,24,${0.16 * amt})`); g.addColorStop(0.6, `rgba(10,14,24,${0.1 * amt})`); g.addColorStop(1, 'rgba(10,14,24,0)');
        ctx.save(); ctx.beginPath(); ctx.rect(0, gy, W, H - gy); ctx.clip(); ctx.translate(x, gy + 14 * K); ctx.scale(1, 0.16); ctx.translate(-x, -(gy + 14 * K));
        ctx.fillStyle = g; ctx.fillRect(x - w / 2, gy + 14 * K - w / 2, w, w); ctx.restore();
      }
    } }
  const slots = [{ b: 'pad', l: padLevel }, { b: 'hangar', l: hangarLevel }, { b: 'obs', l: obsLevel }, ...plots];
  if (baseCx) slots.push({ b: 'complex', l: baseCx.level });
  baseSlots = slots;
  const hits = [];
  // lamp posts along the service road, between the buildings
  for (let i = -1; i < slots.length - 1; i++) {
    if (i < 0 && !baseCx) continue;
    const x = baseSlotX(i) + BASE_SLOT_W * K / 2 - scroll;
    if (x < -60 || x > W + 60) continue;
    const top = gy - 46 * K, base = gy;
    ctx.fillStyle = '#1a1f27'; ctx.fillRect(x, top, 1.5 * K, base - top);
    ctx.fillRect(x - 6 * K, top, 9 * K, 2 * K);
    const lg = ctx.createRadialGradient(x - 4 * K, top + 3 * K, 0, x - 4 * K, top + 3 * K, 60 * K);
    lg.addColorStop(0, `rgba(255,205,140,${0.22 * (1 - baseDay)})`); lg.addColorStop(1, 'rgba(255,205,140,0)');
    ctx.fillStyle = lg; ctx.fillRect(x - 64 * K, top - 56 * K, 120 * K, 120 * K);
    ctx.fillStyle = '#ffd9a0'; ctx.fillRect(x - 5 * K, top + 2 * K, 3 * K, 1.2 * K);
  }

  const span0 = baseLeftX() - scroll, span1 = baseRightX() - scroll;
  slots.forEach((p, i) => {
    const x = baseSlotPos(i) - scroll;
    hits.push({ i, x0: x - SW / 2, x1: x + SW / 2 });
    if (x < -SW || x > W + SW) return;
    ctx.save(); ctx.translate(x, gy);
    if (sel === i) {
      const sg = ctx.createLinearGradient(0, -gy + 30, 0, 30);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(255,255,255,0.05)');
      ctx.fillStyle = sg; ctx.fillRect(-SW / 2 + 6, -gy + 30, SW - 12, gy);
      ctx.fillStyle = '#f06a2c'; ctx.fillRect(-SW / 2 + 14, 34, SW - 28, 2);
    }
    if (flash && flash.i === i) {
      const f = (performance.now() - flash.t) / 1400;
      if (f < 1) { const e = 1 - Math.pow(1 - Math.min(1, f * 2), 3); ctx.fillStyle = `rgba(240,106,44,${1 - f})`; ctx.fillRect(-SW / 2 * e + 0, 6, SW * e, 2); }
    }
    ctx.scale(K, K);
    if (!p) {
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(-30, -10); ctx.lineTo(42, -10); ctx.lineTo(30, 0); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '200 20px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', 0, -28);
    } else { shadeOn = true; drawBuilding(ctx, p.b, p.l, time, eff, p.b === 'pad' ? (padParts || (o.climb ? null : ghostParts)) : null, !padParts, survey); shadeOn = false; }
    if (p && p.b === 'pad' && o.climb) baseClimb(ctx, o.climb);
    ctx.restore();
    // a quiet "+n" drifts up from producing buildings now and then
    const y = o.yields && o.yields[i];
    if (y && y.v > 0) {
      const per = 5, ph = ((time + i * 1.37) % per) / per;
      if (ph < 0.5) {
        const e = ph / 0.5;
        ctx.save(); ctx.font = "500 10px 'GF Mono', monospace"; ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(${y.c},${0.55 * Math.sin(e * Math.PI)})`;
        ctx.fillText(`+${y.t}`, x + 18 * K, gy - (95 + e * 26) * K); ctx.restore();
      }
    }
    if (p) {
      ctx.save(); ctx.font = "600 11.5px 'GF Display', sans-serif"; ctx.textAlign = 'center'; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.8px';
      ctx.fillStyle = sel === i ? '#ece7dc' : 'rgba(236,231,220,0.55)'; ctx.fillText(BASE_NAMES[p.b].toUpperCase(), x, gy + 21);
      ctx.fillStyle = sel === i ? '#f06a2c' : 'rgba(236,231,220,0.3)'; ctx.font = "500 9.5px 'GF Mono', monospace"; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.fillText(p.l > 0 ? `LV ${String(p.l).padStart(2, '0')}` : 'NOT BUILT', x, gy + 33); ctx.restore();
    }
  });
  // traffic on the service road: ore trucks and a crawler
  for (let j = 0; j < 3; j++) {
    const spd = (j === 2 ? 6 : 22 + j * 9) * K, len = span1 - span0 + 200 * K;
    let f = ((time * spd + j * 400 * K) % (2 * len)), dir = 1;
    if (f > len) { f = 2 * len - f; dir = -1; }
    const x = span0 - 100 * K + f, y = gy + 6;
    if (x < -40 || x > W + 40) continue;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * K, K);
    if (j === 2) { ctx.fillStyle = '#2a313b'; ctx.fillRect(-14, -7, 28, 5); ctx.fillStyle = '#14181e'; ctx.fillRect(-15, -2, 30, 3); }
    else { ctx.fillStyle = '#2f3742'; ctx.fillRect(-7, -6, 10, 5); ctx.fillStyle = '#3b4350'; ctx.fillRect(3, -6, 4, 5); ctx.fillStyle = '#0d1014'; ctx.fillRect(-6, -1.5, 3, 2); ctx.fillRect(3, -1.5, 3, 2); }
    const hg = ctx.createLinearGradient(8, 0, 30, 0); hg.addColorStop(0, 'rgba(255,230,180,0.35)'); hg.addColorStop(1, 'rgba(255,230,180,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(7, -4); ctx.lineTo(30, -7); ctx.lineTo(30, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (!VES) baseBirds(ctx, W, gy, time, sun, wx);      // (no birds on Solace)
  baseClouds(ctx, W, gy, time, sun, wx, scroll, true);
  baseRain(ctx, W, H, gy, time, wx, sun);
  // overview rail: where everything is, and where you are looking
  const rx0 = 16, rx1 = W - 16, ry = 14, total = span1 + scroll - (span0 + scroll) || 1;
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(rx0, ry, rx1 - rx0, 1);
  const rail = [];
  slots.forEach((p2, i) => {
    const fx = rx0 + (rx1 - rx0) * ((baseSlotPos(i) - baseLeftX()) / total);
    rail.push({ i, x: fx });
    ctx.fillStyle = sel === i ? '#f06a2c' : p2 ? 'rgba(236,231,220,0.55)' : 'rgba(236,231,220,0.2)';
    ctx.fillRect(fx - 1, ry - 2, 2, 5);
  });
  const v0 = rx0 + (rx1 - rx0) * ((scroll + 0 - (baseLeftX() - 90 * K)) / (total + 180 * K));
  const vw = (rx1 - rx0) * (W / (total + 180 * K));
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.strokeRect(Math.max(rx0 - 2, v0), ry - 5, Math.min(vw, rx1 - rx0), 11);
  return { hits, gy, rail: { y: ry, x0: rx0, x1: rx1, items: rail } };
}
// ---------------------------------------------------------------- Solace: the ring base
// The plots stand round a ring road, seen from a little above, with the launch ridge in the field in the middle: the
// Rail Gate's track runs from the ring up the ridge to the crest the sleds throw their rockets from. A sideways swipe
// turns the ring (the scroll is the distance turned at the front, so the building under your finger follows it).
const ringS = Z => 0.42 + 0.5 * (Z + 1) / 2;                         // size at a depth across the ring (Z = 1 at the front)
function ringPt(X, Z, h = 0) {
  const s = ringS(Z) * baseK;
  return { x: ring.cx + X * ring.sx, y: ring.cy + Z * ring.sy - h * s, s, d: (Z + 1) / 2 };
}
function drawRingBase(ctx, W, H, o) {
  bPoolI = 0; shimmerBudget = 3;
  const { scroll, sel, time, plots, padLevel, hangarLevel, obsLevel, padParts, ghostParts, eff, flash, survey, dpr } = o;
  baseScrap = o.scrap || 0; baseCx = o.complex || null;
  baseK = Math.max(1, Math.min(1.7, H / 330));
  const K = baseK, sun = o.sun || { day: 0, dusk: 1 }, night = 1 - sun.day;
  baseDay = sun.day; baseSunS = sun;
  const wx = baseWx = o.weather || weatherNow();
  Object.assign(ring, { W, last: scroll, cx: W / 2, cy: Math.round(H * 0.6), sx: Math.max(340, W * 1.0), sy: H * 0.14, hz: Math.round(H * 0.42) });
  const hz = ring.hz, spin = scroll / ring.sx;
  const slots = [{ b: 'pad', l: padLevel }, { b: 'hangar', l: hangarLevel }, { b: 'obs', l: obsLevel }, ...plots];
  if (baseCx) slots.push({ b: 'complex', l: baseCx.level });
  baseSlots = slots;
  const at = j => Math.PI / 2 - j * RING_STEP + spin;                  // where ring place j is now (π/2 = the front)
  siteScenery(ctx, W, H, hz, scroll * 0.5, time, sun, o, dpr, wx);
  const dc = (n, d2, a = 1) => rgba(mixC(n, d2, sun.day), a);
  // the plain, from the horizon down to your feet
  { const g = ctx.createLinearGradient(0, hz, 0, H);
    g.addColorStop(0, dc([40, 32, 30], [204, 172, 132])); g.addColorStop(0.3, dc([30, 25, 24], [188, 154, 114])); g.addColorStop(1, dc([16, 13, 13], [146, 114, 82]));
    ctx.fillStyle = g; ctx.fillRect(0, hz, W, H - hz);
    const hb = ctx.createLinearGradient(0, hz - 16, 0, hz + 12);             // (a haze where the plain meets the far dunes, not a ruled line)
    hb.addColorStop(0, dc([40, 32, 30], [204, 172, 132], 0)); hb.addColorStop(0.6, dc([40, 32, 30], [204, 172, 132], 0.45)); hb.addColorStop(1, dc([40, 32, 30], [204, 172, 132], 0));
    ctx.fillStyle = hb; ctx.fillRect(0, hz - 16, W, 28); }
  // wind ripples and stones lying about the plain; they turn with the ring, so the turning reads even on bare sand
  for (let k = 0; k < 140; k++) {
    const r = 0.15 + hash(k * 7 + 1) * 1.9, a = hash(k * 13 + 3) * O.TAU + spin, X = Math.cos(a) * r, Z = Math.sin(a) * r;
    if (Math.abs(Z) > 1.9 || (r > 0.78 && r < 1.12)) continue;
    const p = ringPt(X, Z); if (p.y < hz + 2 || p.y > H || p.x < -10 || p.x > W + 10) continue;
    const l = (6 + hash(k) * 10) * p.s;
    if (hash(k * 5) < 0.75) { ctx.strokeStyle = dc([10, 8, 8], [120, 90, 62], 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x - l, p.y); ctx.quadraticCurveTo(p.x, p.y - l * 0.18, p.x + l, p.y); ctx.stroke(); }
    else { ctx.fillStyle = dc([14, 12, 12], [96, 78, 62], 0.85); ctx.beginPath(); ctx.ellipse(p.x, p.y, l * 0.3, l * 0.16, 0, Math.PI, 0); ctx.fill(); }
  }
  // the field inside the ring (packed sand), the ring road with its dashes, and paths out to each plot
  const ell = (r, h = 0) => { ctx.beginPath(); ctx.ellipse(ring.cx, ring.cy - h, r * ring.sx, r * ring.sy, 0, 0, O.TAU); };
  ell(0.66); ctx.fillStyle = dc([46, 38, 34], [214, 190, 152], 0.55); ctx.fill();
  for (let j = 0; j < RING_N; j++) {
    const a = at(j), p0 = ringPt(Math.cos(a) * 0.66, Math.sin(a) * 0.66), p1 = ringPt(Math.cos(a) * 0.84, Math.sin(a) * 0.84);
    ctx.strokeStyle = dc([46, 38, 34], [214, 190, 152], 0.5); ctx.lineWidth = 5 * p0.s; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(ring.cx, ring.cy, 0.92 * ring.sx, 0.92 * ring.sy, 0, 0, O.TAU); ctx.ellipse(ring.cx, ring.cy, 0.8 * ring.sx, 0.8 * ring.sy, 0, 0, O.TAU, true);
  ctx.fillStyle = dc([22, 22, 26], [108, 100, 92]); ctx.fill();
  ctx.strokeStyle = dc([60, 56, 52], [232, 222, 204], 0.55); ctx.lineWidth = 1.2; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -scroll * 0.86;
  ell(0.86); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  // the landing circle, across the field from the ridge
  { const a = at(0) + Math.PI, X = Math.cos(a) * 0.4, Z = Math.sin(a) * 0.4, p = ringPt(X, Z);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, ring.sy / ring.sx);
    const r = 0.13 * ring.sx; ctx.fillStyle = dc([34, 32, 32], [180, 170, 156]); ctx.beginPath(); ctx.arc(0, 0, r, 0, O.TAU); ctx.fill();
    ctx.strokeStyle = dc([90, 84, 78], [246, 240, 228]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, O.TAU); ctx.stroke();
    ctx.strokeStyle = '#f06a2c'; ctx.lineWidth = 3; for (let q = 0; q < 8; q++) { const b = q * O.TAU / 8 + spin; ctx.beginPath(); ctx.arc(0, 0, r * 0.92, b, b + 0.22); ctx.stroke(); }
    ctx.restore();
    if (night > 0.3) for (let q = 0; q < 8; q++) { const b = q * O.TAU / 8 + spin * 0, pp = ringPt(X + Math.cos(b) * 0.13, Z + Math.sin(b) * 0.13); ctx.fillStyle = `rgba(255,170,90,${0.8 * night})`; ctx.fillRect(pp.x - 1, pp.y - 1, 2, 2); }
  }
  // ---- everything standing up, drawn back to front
  const items = [];
  for (let j = 0; j < RING_N; j++) { const a = at(j); items.push({ Z: Math.sin(a), k: 'slot', j, a }); }
  for (let j = 0; j < RING_N; j++) { const a = at(j + 0.5); items.push({ Z: Math.sin(a) * 0.95, k: 'lamp', a }); }
  for (let q = 0; q < 3; q++) { const a = spin + hash(q * 9) * O.TAU + time * (q % 2 ? -0.018 : 0.012) * (1 + q * 0.3); items.push({ Z: Math.sin(a) * 0.86, k: 'crawler', a, q }); }
  items.push({ Z: 0, k: 'ridge' });
  items.sort((p, q) => p.Z - q.Z);
  const hits = [], bySlot = {};
  slots.forEach((p, i) => { bySlot[ringPos(i)] = i; });
  let hazed = false;
  for (const it of items) {
    if (!hazed && it.Z >= -0.05) {                       // a little haze over the far side of the ring
      hazed = true;
      const g = ctx.createLinearGradient(0, hz, 0, ring.cy); g.addColorStop(0, dc([20, 22, 30], [214, 196, 176], 0.22)); g.addColorStop(1, dc([20, 22, 30], [214, 196, 176], 0));
      ctx.fillStyle = g; ctx.fillRect(0, hz - 140 * K, W, ring.cy - hz + 140 * K);
    }
    if (it.k === 'ridge') { ringRidge(ctx, o, time, night, dc); continue; }
    const X = Math.cos(it.a), Z = Math.sin(it.a);
    if (it.k === 'lamp') {
      const p = ringPt(X * 0.95, Z * 0.95); if (p.x < -40 || p.x > W + 40) continue;
      const h = 16 * p.s;
      ctx.fillStyle = dc([20, 20, 24], [96, 92, 88]); ctx.fillRect(p.x - 0.8, p.y - h, 1.6, h);
      ctx.fillStyle = night > 0.25 ? `rgba(180,230,255,${0.6 + 0.4 * night})` : dc([60, 60, 66], [236, 232, 222]); ctx.beginPath(); ctx.arc(p.x, p.y - h, 1.8 * p.s, 0, O.TAU); ctx.fill();
      if (night > 0.25) { const lg = ctx.createRadialGradient(p.x, p.y - h, 0, p.x, p.y - h, 26 * p.s); lg.addColorStop(0, `rgba(170,220,255,${0.25 * night})`); lg.addColorStop(1, 'rgba(170,220,255,0)'); ctx.fillStyle = lg; ctx.fillRect(p.x - 26 * p.s, p.y - h - 26 * p.s, 52 * p.s, 52 * p.s); }
      continue;
    }
    if (it.k === 'crawler') {
      const p = ringPt(X * 0.86, Z * 0.86); if (p.x < -40 || p.x > W + 40) continue;
      const dir = (it.q % 2 ? -1 : 1) * (Z > 0 ? 1 : -1), l = 9 * p.s;
      ctx.fillStyle = dc([22, 22, 26], [210, 204, 192]); ctx.beginPath(); ctx.roundRect(p.x - l, p.y - l * 0.62, l * 2, l * 0.5, l * 0.2); ctx.fill();
      ctx.fillStyle = dc([10, 10, 12], [70, 66, 62]); ctx.fillRect(p.x - l, p.y - l * 0.16, l * 2, l * 0.2);
      ctx.fillStyle = '#f06a2c'; ctx.fillRect(p.x - l, p.y - l * 0.5, l * 2, Math.max(1, l * 0.08));
      if (night > 0.3) { ctx.fillStyle = 'rgba(255,240,205,0.9)'; ctx.fillRect(p.x + dir * l - 1, p.y - l * 0.5, 2, 1.5); }
      continue;
    }
    // a plot
    const i = bySlot[it.j], p = i != null ? slots[i] : undefined, pt = ringPt(X, Z);
    if (pt.x < -90 * pt.s || pt.x > W + 90 * pt.s) continue;
    ctx.save(); ctx.translate(pt.x, pt.y);
    if (i != null && sel === i) {
      ctx.fillStyle = 'rgba(240,106,44,0.16)'; ctx.beginPath(); ctx.ellipse(0, 3 * pt.s, 72 * pt.s, 12 * pt.s, 0, 0, O.TAU); ctx.fill();
      ctx.fillStyle = '#f06a2c'; ctx.fillRect(-46 * pt.s, 16 * pt.s, 92 * pt.s, 2);
    }
    if (i != null && flash && flash.i === i) {
      const f = (performance.now() - flash.t) / 1400;
      if (f < 1) { const e = 1 - Math.pow(1 - Math.min(1, f * 2), 3); ctx.fillStyle = `rgba(240,106,44,${1 - f})`; ctx.fillRect(-60 * pt.s * e, 10 * pt.s, 120 * pt.s * e, 2); }
    }
    ctx.scale(pt.s, pt.s);
    if (i == null) {                                    // land not opened yet: a staked-out lot
      ctx.strokeStyle = dc([60, 52, 46], [150, 120, 92], 0.6); ctx.setLineDash([2, 5]); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(0, 0, 46, 9, 0, 0, O.TAU); ctx.stroke(); ctx.setLineDash([]);
      for (const sx of [-46, 46]) { ctx.fillStyle = dc([40, 34, 30], [120, 96, 70]); ctx.fillRect(sx - 1, -7, 2, 7); }
    } else if (!p) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(0, 0, 46, 9, 0, 0, O.TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = '200 22px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', 0, -24);
    } else if (o.noCache) { shadeOn = true; drawBuilding(ctx, p.b, p.l, time, eff, null, true, survey); shadeOn = false; }
    else ringSprite(ctx, p, pt, time, eff, survey, sun, pt.d > 0.62 ? 10 : 2, i);
    ctx.restore();
    if (i == null) continue;
    hits.push({ i, x0: pt.x - 64 * pt.s, x1: pt.x + 64 * pt.s, y0: pt.y - 150 * pt.s, y1: pt.y + 30 * pt.s, d: pt.d });
    const y = o.yields && o.yields[i];
    if (y && y.v > 0 && pt.d > 0.5) {
      const ph = ((time + i * 1.37) % 5) / 5;
      if (ph < 0.5) { const e = ph / 0.5; ctx.save(); ctx.font = "500 10px 'GF Mono', monospace"; ctx.textAlign = 'center'; ctx.fillStyle = `rgba(${y.c},${0.55 * Math.sin(e * Math.PI)})`; ctx.fillText(`+${y.t}`, pt.x + 18 * pt.s, pt.y - (95 + e * 26) * pt.s); ctx.restore(); }
    }
    const la = sel === i ? 1 : smooth(0.66, 0.86, pt.d);
    if (p && la > 0.02) {
      ctx.save(); ctx.globalAlpha = la; ctx.font = "600 11.5px 'GF Display', sans-serif"; ctx.textAlign = 'center'; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.8px';
      const ly = pt.y + 30 * pt.s;
      ctx.fillStyle = sel === i ? '#ece7dc' : 'rgba(236,231,220,0.6)'; ctx.fillText(BASE_NAMES[p.b].toUpperCase(), pt.x, ly);
      ctx.fillStyle = sel === i ? '#f06a2c' : 'rgba(236,231,220,0.35)'; ctx.font = "500 9.5px 'GF Mono', monospace"; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      ctx.fillText(p.l > 0 ? `LV ${String(p.l).padStart(2, '0')}` : 'NOT BUILT', pt.x, ly + 13);
      ctx.restore();
    }
  }
  baseClouds(ctx, W, hz, time, sun, wx, scroll * 0.5, true);
  baseRain(ctx, W, H, hz, time, wx, sun);
  // the dial along the top: every plot round the ring, the front in the middle, and the stretch you can see
  const rx0 = 16, rx1 = W - 16, ry = 14, rail = [];
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(rx0, ry, rx1 - rx0, 1);
  slots.forEach((p2, i) => {
    const f = (((ringPos(i) * RING_STEP - spin + Math.PI) % O.TAU) + O.TAU) % O.TAU / O.TAU, fx = rx0 + (rx1 - rx0) * f;
    rail.push({ i, x: fx });
    ctx.fillStyle = sel === i ? '#f06a2c' : p2 ? 'rgba(236,231,220,0.55)' : 'rgba(236,231,220,0.2)'; ctx.fillRect(fx - 1, ry - 2, 2, 5);
  });
  const vw = (rx1 - rx0) * (2 * Math.asin(Math.min(1, W / 2 / ring.sx)) / O.TAU);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.strokeRect((rx0 + rx1) / 2 - vw / 2, ry - 5, vw, 11);
  hits.sort((p, q) => q.d - p.d);
  return { hits, gy: ring.cy + ring.sy, rail: { y: ry, x0: rx0, x1: rx1, items: rail } };
}
// ---------------------------------------------------------------- Solace: the tiered city under the great dome
// Mike's pick (27 Dec 2026): one great geodesic dome over an organic tiered city climbing to the colony hall on the
// summit (the First Dome's place). Every building is a district of the city on one of the terraces, and grows with its
// level. The Rail Gate stands outside at the left, at the foot of the ridge its track climbs. The whole dome fits the
// view; pinch to zoom in and drag to look round (main.js keeps the zoom and the pans; the art is in vesper/art/hall.js).
let VHALL = null;
if (VES) import('./vesper/art/hall.js').then(m => { VHALL = m; }).catch(e => console.warn('vesper hall art', e));
const HALL_L = 0, HALL_RH = 74;                                         // (hallRidge's height)
const CITY = { W: 520, H: 500, TH: 46, FLOOR: -4, U0: -880, U1: 800, GATE: -620 };
const cityTop = t => CITY.FLOOR - (t + 1) * CITY.TH + 11;
// each slot's district: where on which terrace (0 is the lowest; 5 is the summit), and how wide
const CITY_AT = { 1: [-380, 0, 150], 3: [-190, 0, 150], 15: [0, 0, 150], 8: [190, 0, 150], 9: [380, 0, 150],
  2: [-320, 1, 130], 4: [-160, 1, 130], 14: [0, 1, 120], 10: [160, 1, 130], 11: [320, 1, 130],
  5: [-380, 2, 110], 6: [-30, 2, 120], 12: [130, 2, 120], 13: [300, 2, 120], 7: [-190, 5, 150] };   // (rows 0 front, 1, 2 back; 5 the summit)
const hallView = { S: 1, W: 412, gy: 300, H: 600 };
// One place per kind of building (Mike, 28 Dec 2026: "fewer buildings", same kinds merged): every plot of a kind shares
// its kind's district, drawn once (as big as its best level) with one pin; tapping it opens the first and the panel
// switches between them. [u, row, width]
const CITY_KIND = { hangar: [-385, 0, 150], mine: [-160, 0, 250], complex: [80, 0, 150], fuel: [300, 0, 210],
  obs: [-330, 1, 130], solar: [-175, 1, 130], track: [55, 1, 230], wind: [290, 1, 140], salvage: [190, 2, 160] };
const slotKind = (slots, i) => i === 1 ? 'hangar' : i === 2 ? 'obs' : slots[i] && slots[i].b === 'complex' ? 'complex' : i >= 3 ? PLOT_PLAN[i - 3] || 'track' : null;
function hallLay(slots) {
  const out = [], lead = {};
  slots.forEach((p, i) => {
    if (i === 0) { out[i] = { i, u: CITY.GATE, t: -1, w: 130 }; return; }
    if (i === 7) { const a = CITY_AT[7]; out[i] = { i, u: a[0], t: a[1], w: a[2], g: [7], lead: 7 }; return; }      // (the colony hall on the summit)
    const kd = slotKind(slots, i), a = CITY_KIND[kd]; if (!a) return;
    if (lead[kd] == null) lead[kd] = i;
    const L0 = out[lead[kd]] || { g: [] };
    out[i] = { i, u: a[0], t: a[1], w: a[2], kind: kd, lead: lead[kd], g: L0.g };
    if (i === lead[kd]) out[i].g = [i]; else out[i].g.push(i);
  });
  return out;
}
// the slots that share slot i's district (just [i] off Solace or when it has its own)
export function baseGroup(i) { if (!VES) return [i]; const L = hallLay(baseSlots)[i]; return L && L.g ? L.g.slice() : [i]; }
const hallS = (W, z) => W / (2 * CITY.W + 120) * (z || 1);
export function hallClamp(s, W) {
  const S = hallView.S, lo = W / 2 + (CITY.U0 - 40) * S, hi = (CITY.U1 + 40) * S - W / 2;
  return lo > hi ? 0 : Math.max(lo, Math.min(hi, s));
}
export function hallClampY(p) { const v = hallView; return Math.max(0, Math.min(Math.max(0, (CITY.H + 60) * v.S - (v.gy - 80)), p)); }
export const hallInfo = () => ({ ...hallView });
export const hallInfoSet = S => { hallView.S = S; };
const hallCache = { cv: null, key: '' };
// a district's pin: a dark disc with an orange ring and a small symbol for what it is
function basePin(ctx, x, y, R, b, built) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = b ? 'rgba(12,14,18,0.82)' : 'rgba(12,14,18,0.45)'; ctx.beginPath(); ctx.arc(0, 0, R, 0, O.TAU); ctx.fill();
  ctx.strokeStyle = b ? (built ? '#f06a2c' : 'rgba(240,106,44,0.55)') : 'rgba(236,231,220,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  const c = b ? (built ? '#ece7dc' : 'rgba(236,231,220,0.6)') : 'rgba(236,231,220,0.6)', s = R / 10;
  ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineCap = 'round'; ctx.lineWidth = 1.6 * s;
  const L = (...p) => { ctx.beginPath(); for (let k = 0; k < p.length; k += 2) ctx[k ? 'lineTo' : 'moveTo'](p[k] * s, p[k + 1] * s); ctx.stroke(); };
  const Rr = (x0, y0, w, h) => ctx.fillRect(x0 * s, y0 * s, w * s, h * s);
  switch (b) {
    case 'mine': Rr(-6, -5, 3, 11); Rr(-1.5, -6.5, 3, 12.5); Rr(3, -4, 3, 10); break;                                     // furnace stacks
    case 'fuel': for (const dx of [-6, -1.5, 3]) { ctx.beginPath(); ctx.roundRect((dx) * s, -6 * s, 3.2 * s, 12 * s, 1.2 * s); ctx.fill(); } break;   // tanks
    case 'solar': ctx.beginPath(); ctx.arc(0, 0, 2.8 * s, 0, O.TAU); ctx.fill(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; L(Math.cos(a) * 4.6, Math.sin(a) * 4.6, Math.cos(a) * 6.8, Math.sin(a) * 6.8); } break;   // the Hearth's sun
    case 'wind': ctx.fillStyle = '#9fd28a'; ctx.beginPath(); ctx.ellipse(0, -1.5 * s, 4.6 * s, 4.2 * s, 0, 0, O.TAU); ctx.fill(); L(0, 1, 0, 6.5); break;   // a growing plant
    case 'track': ctx.beginPath(); ctx.moveTo(-3.6 * s, 6.5 * s); ctx.lineTo(3.6 * s, 6.5 * s); ctx.lineTo(1.4 * s, -4.5 * s); ctx.lineTo(-1.4 * s, -4.5 * s); ctx.fill(); ctx.fillStyle = '#ff5a3c'; ctx.beginPath(); ctx.arc(0, -6.6 * s, 1.5 * s, 0, O.TAU); ctx.fill(); break;   // the Beacon's tower
    case 'salvage': L(-5, 6.5, -5, -5.5, 6, -5.5); ctx.lineWidth = 1 * s; L(4, -5.5, 4, 1); break;                        // crane
    case 'hangar': ctx.lineWidth = 1.4 * s; ctx.strokeRect(-6 * s, -5.5 * s, 12 * s, 12 * s); Rr(-1.4, -2.5, 2.8, 9); break;   // hangar with its tall door
    case 'obs': ctx.beginPath(); ctx.ellipse(0, -1.5 * s, 6.4 * s, 2.6 * s, -0.5, 0, O.TAU); ctx.fill(); L(0, 0.5, 0, 6.5); break;   // dish
    case 'store': ctx.beginPath(); ctx.arc(0, 4 * s, 6.6 * s, Math.PI, 0); ctx.fill(); Rr(-7, 4, 14, 1.6); break;       // the hall's dome
    case 'complex': ctx.lineWidth = 1.8 * s; ctx.beginPath(); ctx.arc(0, 5 * s, 6.4 * s, Math.PI, 0); ctx.stroke(); Rr(-3, 1.5, 2, 4); Rr(1, 1.5, 2, 4); break;   // the Roundhouse's shed
    case 'pad': ctx.lineWidth = 2 * s; L(-6, 5.5, 5, -5.5); ctx.lineWidth = 1 * s; L(-6.5, 6.5, 6.5, 6.5); break;          // the rail up the ridge
    default: ctx.lineWidth = 1.6 * s; L(-4, 0, 4, 0); L(0, -4, 0, 4);                                                     // open lot
  }
  ctx.restore();
}
function drawHallBase(ctx, W, H, o) {
  bPoolI = 0; shimmerBudget = 3;
  const { scroll, sel, time, plots, padLevel, hangarLevel, obsLevel, flash, dpr, eff, survey } = o;
  baseScrap = o.scrap || 0; baseCx = o.complex || null;
  baseK = Math.max(1, Math.min(1.7, H / 330));
  const S = hallS(W, o.zoom), gy0 = Math.round(H * 0.74);
  Object.assign(hallView, { S, W, H, gy: gy0 });
  const panY = hallClampY(o.panY || 0), gy = gy0 + panY, sun = o.sun || { day: 0, dusk: 1 }, N = 1 - sun.day;
  baseDay = sun.day; baseSunS = sun;
  const wx = baseWx = o.weather || weatherNow();
  const slots = [{ b: 'pad', l: padLevel }, { b: 'hangar', l: hangarLevel }, { b: 'obs', l: obsLevel }, ...plots];
  if (baseCx) slots.push({ b: 'complex', l: baseCx.level });
  baseSlots = slots;
  const X = u => W / 2 + u * S - scroll, Y = v => gy + v * S;
  siteScenery(ctx, W, H, gy, scroll * 0.35, time, sun, o, dpr, wx);
  baseClouds(ctx, W, gy, time, sun, wx, scroll * 0.35, true);
  baseRain(ctx, W, H, gy, time, wx, sun);
  const dc = (n, d2, a = 1) => rgba(mixC(n, d2, sun.day), a);
  { const g = ctx.createLinearGradient(0, gy, 0, H); g.addColorStop(0, dc([34, 28, 26], [204, 174, 134])); g.addColorStop(1, dc([16, 13, 13], [150, 118, 86]));
    ctx.fillStyle = g; ctx.fillRect(0, gy, W, Math.max(0, H - gy));
    ctx.fillStyle = dc([30, 26, 24], [180, 142, 102]); ctx.fillRect(0, gy + 2 * Math.max(1, S * 3), W, Math.max(2, 6 * S));
    for (let ix = Math.floor((scroll * 1.15) / 19), x = ix * 19 - (scroll * 1.15); x < W + 19; ix++, x += 19) { const k = ix, y = gy + 14 + hash(k * 7) * Math.max(4, H - gy - 18), l = (5 + hash(k) * 12) * 0.6;
      if (y > H) continue; ctx.strokeStyle = dc([10, 8, 8], [130, 98, 66], 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - l, y); ctx.quadraticCurveTo(x, y - l * 0.2, x + l, y); ctx.stroke(); } }
  const L = hallLay(slots);
  // the ridge and the Rail Gate outside the dome
  hallRidge(ctx, o, time, N, dc, X(CITY.GATE - 65), gy, S, W);
  { const q = L[0], p = slots[0]; ctx.save(); ctx.translate(X(q.u), gy); ctx.scale(S, S);
    if (o.noCache) { shadeOn = true; drawBuilding(ctx, p.b, p.l, time, eff, null, true, survey); shadeOn = false; } else ringSprite(ctx, p, null, time, eff, survey, sun, 4, 0);
    ctx.restore(); }
  // the city and the great dome: painted into one bitmap, repainted only when something changes
  const S2 = VHALL ? { districts: [], summit: { l: slots[7] ? slots[7].l : 0 }, grow: 0 } : null;
  if (S2) {
    let lv = 0; slots.forEach((p, i) => { if (p) lv += p.l || 0; const q = L[i]; if (!q || i === 0 || i === 7 || q.lead !== i) return;
      const ms = q.g.map(j => slots[j]).filter(m => m && m.l > 0), best = ms.reduce((a, m) => m.l > a.l ? m : a, { l: 0 });
      S2.districts.push({ i, b: ms.length ? best.b : null, l: best.l, n: ms.length, u: q.u, w: q.w, t: q.t }); });
    S2.grow = Math.min(1, lv / 90);
    const m = ctx.getTransform(), k = m.a * S, q = Math.pow(1.12, Math.ceil(Math.log(k) / Math.log(1.12)));
    const key = S2.districts.map(d => d.b + d.l).join(',') + '|' + S2.summit.l + '|' + Math.round(N * 12) + '|' + Math.round(S2.grow * 10);
    const U0 = -600, U1 = 800, V0 = -580, V1 = 30;
    if (!hallCache.cv) hallCache.cv = document.createElement('canvas');
    const e = hallCache;
    if (e.key !== key || e.q !== q) {
      const cw = Math.ceil((U1 - U0) * q), ch = Math.ceil((V1 - V0) * q);
      if (e.cv.width !== cw || e.cv.height !== ch) { e.cv.width = cw; e.cv.height = ch; }
      const g = e.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch); g.setTransform(q, 0, 0, q, -U0 * q, -V0 * q);
      try { VHALL.scene(g, S2, N, time); } catch (err) { console.warn('hall scene', err); }
      Object.assign(e, { key, q, U0, V0, cw, ch });
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f); const r = m.a * S / e.q;
    ctx.drawImage(e.cv, 0, 0, e.cw, e.ch, (X(e.U0)) * m.a, (Y(e.V0)) * m.a, e.cw * r, e.ch * r); ctx.restore();
    ctx.save(); ctx.translate(X(0), Y(0)); ctx.scale(S, S); VHALL.live(ctx, S2, N, time); ctx.restore();
  }
  // taps, selection, labels and yields
  const hits = [], tags = [], showAll = (o.zoom || 1) >= 1.8;
  slots.forEach((p, i) => {
    const q = L[i]; if (!q) return;
    if (i === 15 && !p) return;
    if (q.lead != null && q.lead !== i) return;          // (a plot sharing its kind's district: the district's first plot speaks for it)
    const g = q.g || [i], ins = g.includes(sel), built = g.filter(j => slots[j] && slots[j].l > 0), pick = built.length ? built[0] : g[0];
    if (g.length > 1) p = slots[built.length ? built.reduce((a, j) => slots[j].l > slots[a].l ? j : a, built[0]) : g[0]];
    const ys = q.t < 0 ? 0 : VHALL ? VHALL.groundAt(q.u, q.t) : cityTop(q.t), top = q.t < 0 ? 90 : q.t === 5 ? 140 : 80, bot = q.t < 0 ? 4 : q.t === 5 ? 6 : CITY.TH - 12;
    const x0 = X(q.u - q.w / 2), x1 = X(q.u + q.w / 2), y0 = Y(ys - top), y1 = Y(ys + bot);
    hits.push({ i: pick, g, x0, x1, y0, y1, t: q.t });
    if (x1 < -20 || x0 > W + 20) return;
    if (ins) { ctx.strokeStyle = 'rgba(240,106,44,0.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x0 + 2, y0, x1 - x0 - 4, y1 - y0, 6); ctx.stroke(); ctx.fillStyle = 'rgba(240,106,44,0.08)'; ctx.fill(); }
    if (flash && g.includes(flash.i)) { const f = (performance.now() - flash.t) / 1400; if (f < 1) { ctx.strokeStyle = `rgba(240,106,44,${1 - f})`; ctx.lineWidth = 2; ctx.strokeRect(x0 + 2, y0, x1 - x0 - 4, y1 - y0); } }
    if (showAll && (!p || (p.l <= 0 && i !== 0))) { ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = `200 ${Math.round(14 + 8 * Math.min(1, S))}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', (x0 + x1) / 2, Y(ys - 40)); ctx.textBaseline = 'alphabetic'; }
    const y = o.yields && (g.map(j => o.yields[j]).find(v => v && v.v > 0));
    if (y && y.v > 0) { const ph = ((time + i * 1.37) % 5) / 5;
      if (ph < 0.5) { const e = ph / 0.5; ctx.save(); ctx.font = "500 10px 'GF Mono', monospace"; ctx.textAlign = 'center'; ctx.fillStyle = `rgba(${y.c},${0.6 * Math.sin(e * Math.PI)})`; ctx.fillText(`+${y.t}`, (x0 + x1) / 2, y0 - e * 16); ctx.restore(); } }
    // zoomed out, every district wears a small name tag over its roofs, so you can see what is where and tap it
    // (open lots get a faint "+ BUILD" tag); they're placed after the loop so none covers another
    const cw = p && o.crews && o.crews[p.b] || 1;
    if (!showAll && !ins) tags.push({ i, pick, g, p, n: cw, x: (x0 + x1) / 2, y: Math.max(30, y0 + Math.min(26, (y1 - y0) * 0.25)), t: q.t });
    if (p && (ins || showAll)) {
      const lx = (x0 + x1) / 2, ly = y1 + 12;
      ctx.save(); ctx.font = "600 10.5px 'GF Display', sans-serif"; ctx.textAlign = 'center'; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
      const t1 = BASE_NAMES[p.b].toUpperCase() + (cw > 1 ? ` ×${cw}` : ''), t2 = p.l > 0 ? `LV ${String(p.l).padStart(2, '0')}` : 'NOT BUILT', tw = Math.max(ctx.measureText(t1).width, ctx.measureText(t2).width * 0.8, 50) + 12;
      ctx.fillStyle = 'rgba(12,14,18,0.72)'; ctx.beginPath(); ctx.roundRect(lx - tw / 2, ly - 11, tw, 26, 4); ctx.fill();
      ctx.fillStyle = ins ? '#ece7dc' : 'rgba(236,231,220,0.8)'; ctx.fillText(t1, lx, ly);
      ctx.fillStyle = ins ? '#f06a2c' : 'rgba(236,231,220,0.45)'; ctx.font = "500 9px 'GF Mono', monospace"; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.fillText(t2, lx, ly + 11);
      ctx.restore();
    }
  });
  // the pins (Mike's pick, 27 Dec 2026): a small round symbol over each district, so you can tell what is where at a
  // glance and tap it; tapping shows its name and level. Built districts first, front rows first; a pin that would cover
  // another moves up with a short line back. Open lots get a faint "+".
  // (28 Dec: a wider berth between pins, and a built district's pin is never dropped: it keeps climbing until clear)
  { const R = 9.5, placed = [], gapP = 12, hitAt = (x, y) => placed.some(r => Math.hypot(r.x - x, r.y - y) < 2 * R + gapP);
    tags.sort((a, b) => (!!b.p - !!a.p) || (a.t - b.t));
    for (const g of tags) {
      if (g.x < -20 || g.x > W + 20) continue;
      let x = Math.max(R + 3, Math.min(W - R - 3, g.x)), y = g.y + 4, n = 0;
      while (hitAt(x, y) && n < (g.p ? 8 : 2)) { y -= 2 * R + 6; n++; }
      if (hitAt(x, y) || (!g.p && n > 0)) continue;
      placed.push({ x, y });
      // (each pin is a tap target of its own, ahead of the buildings: the Grow Dome behind the Workshop was hard to hit,
      // report r1798579890963)
      hits.push({ i: g.pick, g: g.g, x0: x - R - 5, x1: x + R + 5, y0: y - R - 5, y1: y + R + 5, t: -99 });
      if (Math.abs(y - g.y - 4) > 2) { ctx.strokeStyle = 'rgba(236,231,220,0.4)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, y + R); ctx.lineTo(g.x, g.y + 4 + R); ctx.stroke(); }
      basePin(ctx, x, y, R, g.p ? g.p.b : null, g.p ? g.p.l > 0 : false);
      if (g.n > 1) { ctx.save(); ctx.fillStyle = '#f06a2c'; ctx.beginPath(); ctx.arc(x + R * 0.8, y - R * 0.8, 6, 0, O.TAU); ctx.fill(); ctx.fillStyle = '#0c0e12'; ctx.font = "700 8.5px 'GF Mono', monospace"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(g.n), x + R * 0.8, y - R * 0.8 + 0.5); ctx.restore(); }
    }
  }
  hits.sort((a, b) => a.t - b.t);                    // (the lower terraces stand in front)
  // the overview along the top: where everything is, and the stretch you can see
  const rx0 = 16, rx1 = W - 16, ry = 14, rail = [], span = CITY.U1 - CITY.U0;
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(rx0, ry, rx1 - rx0, 1);
  slots.forEach((p2, i) => { const q = L[i]; if (!q || (i === 15 && !p2) || (q.lead != null && q.lead !== i)) return; const fx = rx0 + (rx1 - rx0) * (q.u - CITY.U0) / span; rail.push({ i, x: fx });
    ctx.fillStyle = (q.g || [i]).includes(sel) ? '#f06a2c' : p2 ? 'rgba(236,231,220,0.55)' : 'rgba(236,231,220,0.2)'; ctx.fillRect(fx - 1, ry - 2 - (q.t > 0 ? q.t : 0), 2, 5); });
  const v0 = (scroll - W / 2) / S, v1 = v0 + W / S;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.strokeRect(rx0 + (rx1 - rx0) * Math.max(0, (v0 - CITY.U0) / span), ry - 5, (rx1 - rx0) * Math.min(1, (v1 - v0) / span), 11);
  return { hits, gy, rail: { y: ry, x0: rx0, x1: rx1, items: rail } };
}
// the ridge beyond the Rail Gate: a long dune rising to the left to a crest, the track up its spine from the gate's door
function hallRidge(ctx, o, time, night, dc, x0, gy, K, W) {
  const NU = 22, RL = 160, top = gy - 7 * K, sand = (b, a2 = 1) => dc([46 * b, 38 * b, 33 * b].map(v => Math.min(255, v)), [236 * b, 204 * b, 158 * b].map(v => Math.min(255, v)), a2);
  const at = u => { const f = Math.max(0, Math.min(1, u)); return { x: x0 - (8 + f * RL) * K, y: top - HALL_RH * K * f * f * (3 - 2 * f) }; };
  if (x0 + 20 * K < -40 && o.climb == null) return;
  // the dune: the far back slope, then the long ramp side, shaded across its face
  { const cr = at(1), xb = cr.x - 70 * K;
    ctx.fillStyle = sand(0.92); ctx.beginPath(); ctx.moveTo(x0 + 30 * K, gy + 2);
    for (let k = 0; k <= 30; k++) { const p = at(k / 30); ctx.lineTo(p.x, p.y - 3 * K); }
    ctx.quadraticCurveTo(cr.x - 30 * K, cr.y - 6 * K, xb, gy + 2); ctx.closePath(); ctx.fill();
    const g = ctx.createLinearGradient(0, cr.y, 0, gy); g.addColorStop(0, sand(1.06, 0.6)); g.addColorStop(1, sand(0.85, 0.2)); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = sand(0.82, 0.5); ctx.lineWidth = 0.7;
    for (let k = 1; k < 9; k++) { const p = at(k / 9 + 0.03); ctx.beginPath(); ctx.moveTo(p.x - 10 * K, p.y + 8 * K + k); ctx.quadraticCurveTo(p.x, p.y + 4 * K + k, p.x + 12 * K, p.y + 10 * K + k); ctx.stroke(); } }
  // the track on its bed, coils lighting in a wave toward the crest
  const T = []; for (let k = 0; k <= NU; k++) { const p = at(k / NU); T.push({ x: p.x, y: p.y - 2 * K, s: K }); }
  ctx.lineCap = 'round';
  ctx.strokeStyle = dc([40, 40, 44], [150, 138, 120]); ctx.lineWidth = 5 * K; ctx.beginPath(); ctx.moveTo(x0 + 6 * K, top - 2 * K); T.forEach(p => ctx.lineTo(p.x, p.y)); ctx.stroke();
  ctx.strokeStyle = dc([40, 44, 50], [92, 96, 104]); ctx.lineWidth = 3 * K; ctx.stroke();
  ctx.strokeStyle = dc([120, 124, 130], [226, 228, 232]); ctx.lineWidth = 1; ctx.stroke(); ctx.lineCap = 'butt';
  for (let k = 1; k <= NU; k++) { const p = T[k], g = 0.4 + 0.6 * Math.max(0, Math.sin((k / NU * 3 - time * 1.6) * O.TAU)); ctx.fillStyle = night > 0.25 ? `rgba(130,215,255,${0.3 + 0.6 * g * night})` : dc([60, 90, 110], [120, 190, 220], 0.5 + 0.4 * g); ctx.fillRect(p.x - 1, p.y - 1, 2, 2); }
  // the crest: the lip on two short towers with red lights
  const C = T[NU];
  for (const dx of [-5, 5]) { const qx = C.x + dx * K, qy = C.y + 2 * K; ctx.fillStyle = dc([30, 32, 36], [176, 172, 164]); ctx.fillRect(qx - 1, qy - 14 * K, 2, 14 * K);
    const on = Math.floor(time * 0.9 + (dx > 0 ? 0.5 : 0)) % 2 === 0; ctx.fillStyle = on ? '#ff5a3c' : '#4a1a12'; ctx.fillRect(qx - 1.2, qy - 16 * K, 2.4, 2.4);
    if (on && night > 0.25) { const lg = ctx.createRadialGradient(qx, qy - 15 * K, 0, qx, qy - 15 * K, 12); lg.addColorStop(0, `rgba(255,90,60,${0.35 * night})`); lg.addColorStop(1, 'rgba(255,90,60,0)'); ctx.fillStyle = lg; ctx.fillRect(qx - 12, qy - 27 * K, 24, 24); } }
  // the rocket: on its sled, running up in the last seconds of the count, thrown off the crest, then the climb
  const G = railGeom(), mpx = s2 => s2 / 0.55;
  const along = f => { const q = Math.max(0, Math.min(NU, f * NU)), k = Math.min(NU - 1, Math.floor(q)), e = q - k; return { x: T[k].x + (T[k + 1].x - T[k].x) * e, y: T[k].y + (T[k + 1].y - T[k].y) * e, s: K }; };
  const dirC = (() => { const p = along(0.85), dx = C.x - p.x, dy = C.y - p.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; })();
  const railAng = Math.atan2(dirC.x, -dirC.y);
  const throwAt = t => { const q = railThrow(t, 2.8, G), k = mpx(K); return { x: C.x + Math.sign(dirC.x) * q.a * k * 0.3, y: C.y - q.u * k, r: railAng * q.r, lit: q.lit }; };
  if (o.climb) {
    const E = throwAt(2.8), f = 1 - smooth(0, 350, o.climb.alt);
    ctx.save(); ctx.translate(C.x + (E.x - C.x) * f, C.y + (E.y - C.y) * f + 5.2 * A2.BK * K); ctx.scale(K, K); baseClimb(ctx, o.climb, true); ctx.restore();
    return;
  }
  const parts = o.padParts || o.ghostParts; if (!parts || !parts.length) return;
  const hM = partsHeight(parts), len = Math.hypot(C.x - T[1].x, C.y - T[1].y);
  let bx, by, ang, thr = 0;
  if (o.padParts && o.padLeft != null && o.padLeft < 0) { const q = throwAt(Math.min(2.8, -o.padLeft)); bx = q.x; by = q.y; ang = q.r; thr = q.lit; }
  else {
    const run = o.padParts && o.padLeft != null ? Math.max(0, Math.min(1, 1 - o.padLeft / G.RUN)) : 0, b = along(0.3 + 0.7 * run * run), nxt = along(Math.min(1, 0.3 + 0.7 * run * run + 0.15));
    bx = b.x; by = b.y; ang = Math.atan2(nxt.x - b.x, -(nxt.y - b.y));
  }
  const k = Math.min(VIS * mpx(K), len * 0.9 / Math.max(1e-6, hM));
  // the rocket sled under it (the same sled as on the launch site), its boosters firing while it runs; parked at the crest after the throw
  { const thrown = o.padParts && o.padLeft != null && o.padLeft < 0, run = o.padParts && o.padLeft != null ? Math.max(0, Math.min(1, 1 - o.padLeft / G.RUN)) : 0;
    if (thrown) baseSled(ctx, C.x, C.y, railAng, k, hM, 0, true, dc, night, time); else baseSled(ctx, bx, by, ang, k, hM, run > 0 && run < 1 ? 2 * RAIL_L * run / G.RUN : 0, false, dc, night, time); }
  ctx.save(); ctx.globalAlpha = o.padParts ? 1 : 0.55; ctx.translate(bx, by); ctx.rotate(ang);
  ctx.translate(0, -2 * K); drawRocket(ctx, parts, k, { fairing: parts.some(p => PARTS[p.id || p].payload), throttle: thr });
  ctx.restore();
}
// the ring shows many buildings at once: each is painted into a bitmap at a size rounded to a few percent and redrawn
// a few times a second for its slow movements (ten times for the near ones, twice for the far), not drawn in full every frame
const ringCache = new Map();
function ringSprite(ctx, p, pt, time, eff, survey, sun, hz, i) {
  const m = ctx.getTransform(), k = m.a, q = Math.pow(1.04, Math.round(Math.log(k) / Math.log(1.04)));
  const key = p.b + '|' + p.l + '|' + q.toFixed(4) + '|' + Math.round(sun.day * 12) + '|' + Math.floor(time * hz) + '|' + (baseWx ? Math.round((baseWx.cloud || 0) * 4) : 0);
  const slot = i;                                  // (one bitmap per plot: two plots alike would otherwise fight over one)
  let e = ringCache.get(slot);
  if (!e || e.key !== key) {
    const X = 150, TOP = 340, W = Math.ceil(2 * X * q), H = Math.ceil((TOP + 40) * q);
    if (!e) { e = { cv: document.createElement('canvas') }; ringCache.set(slot, e); if (ringCache.size > 40) ringCache.delete(ringCache.keys().next().value); }
    if (e.cv.width < W || e.cv.height < H) { e.cv.width = Math.max(e.cv.width, W); e.cv.height = Math.max(e.cv.height, H); }
    const g = e.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.cv.width, e.cv.height);
    g.setTransform(q, 0, 0, q, X * q, TOP * q);
    const pi = bPoolI; shadeOn = true; drawBuilding(g, p.b, p.l, time, eff, null, true, survey); shadeOn = false; bPoolI = pi;
    Object.assign(e, { key, q, X, TOP, W, H });
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f); const r = k / e.q;
  ctx.drawImage(e.cv, 0, 0, e.W, e.H, -e.X * e.q * r, -e.TOP * e.q * r, e.W * r, e.H * r); ctx.restore();
}
// the launch ridge: a long dune running in from the Rail Gate to a crest in the middle of the field, with the track up
// its spine and the rocket on its sled at the bottom (and, while it counts down, running up to the crest)
const RIDGE_H = 64;
function ringRidge(ctx, o, time, night, dc) {
  const a = Math.PI / 2 + ring.last / ring.sx, ux = Math.cos(a), uz = Math.sin(a), nx = -uz, nz = ux;
  // the spine: from the foot by the Rail Gate up to the crest in the middle, then down the steep far side
  const S = [], NU = 22;
  for (let k = 0; k <= NU; k++) { const u = k / NU, r = 0.78 * (1 - u); S.push({ X: ux * r, Z: uz * r, h: RIDGE_H * u * u * (3 - 2 * u), w: 0.11 + 0.17 * u }); }
  for (let k = 1; k <= 7; k++) { const v = k / 7, r = -0.3 * v; S.push({ X: ux * r, Z: uz * r, h: RIDGE_H * Math.pow(1 - v, 1.6) * (1 + 0.6 * v), w: 0.28 - 0.06 * v }); }
  const sand = (b, a2 = 1) => dc([46 * b, 38 * b, 33 * b].map(v => Math.min(255, v)), [236 * b, 204 * b, 158 * b].map(v => Math.min(255, v)), a2);
  // its soft shadow on the plain, toward the side away from the sun
  { const sd = (baseSunS && baseSunS.h || 0.3) >= 0 ? -1 : 1, base = [];
    for (const s of S) base.push(ringPt(s.X + nx * s.w * 1.25, s.Z + nz * s.w * 1.25));
    for (let k = S.length - 1; k >= 0; k--) { const s = S[k], off = 0.05 + 0.25 * s.h / RIDGE_H; base.push(ringPt(s.X - nx * s.w * 1.25 + sd * off, s.Z - nz * s.w * 1.25)); }
    ctx.fillStyle = `rgba(30,20,14,${0.16 * baseDay + 0.05})`; ctx.beginPath(); base.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y)); ctx.closePath(); ctx.fill(); }
  // a rounded cross-section in strips down each flank. Each strip is one long band (ramp and far side apart), drawn so
  // nearer surfaces cover farther ones: the far flank from its foot up, then the near flank from its spine down
  const F = [0, 0.2, 0.4, 0.58, 0.74, 0.87, 0.96, 1], pt = (s, sd, f) => ringPt(s.X + nx * s.w * f * sd, s.Z + nz * s.w * f * sd, s.h * Math.pow(Math.cos(f * Math.PI / 2), 1.3));
  const sunX = (baseSunS && baseSunS.h || 0.3) >= 0 ? 1 : -1, near = nz >= 0 ? 1 : -1;
  const band = (k0, k1, sd, m, tail) => {
    const f0 = F[m], f1 = F[m + 1], slope = Math.sin((f0 + f1) / 2 * Math.PI / 2), lit = 1.03 + 0.1 * nx * sd * sunX * slope - 0.07 * slope * slope - (tail ? 0.05 : 0);
    ctx.fillStyle = sand(lit); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.8; ctx.beginPath();
    for (let k = k0; k <= k1; k++) { const p = pt(S[k], sd, f0); ctx[k === k0 ? 'moveTo' : 'lineTo'](p.x, p.y); }
    for (let k = k1; k >= k0; k--) { const p = pt(S[k], sd, f1); ctx.lineTo(p.x, p.y); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  };
  const part = (k0, k1, tail) => {
    for (let m = F.length - 2; m >= 0; m--) band(k0, k1, -near, m, tail);
    for (let m = 0; m < F.length - 1; m++) band(k0, k1, near, m, tail);
  };
  if (S[S.length - 1].Z < S[0].Z) { part(NU, S.length - 1, true); part(0, NU, false); } else { part(0, NU, false); part(NU, S.length - 1, true); }
  // wind ripples across the flank that faces you
  { const sd = nz >= 0 ? 1 : -1; ctx.strokeStyle = sand(0.84, 0.55); ctx.lineWidth = 0.7;
    for (let k = 3; k < NU; k += 2) { const s = S[k]; ctx.beginPath(); for (let m = 1; m <= 8; m++) { const f = 0.12 + m * 0.1, p = pt(s, sd, Math.min(1, f)); ctx[m > 1 ? 'lineTo' : 'moveTo'](p.x, p.y + Math.sin(m * 1.7 + k) * 0.8); } ctx.stroke(); } }
  // the track up the spine on its bed, coils lighting in a wave toward the crest; it starts at the Rail Gate's door
  const T = S.slice(0, NU + 1).map(s => ringPt(s.X, s.Z, s.h + 2));
  { const g0 = ringPt(ux * 0.97, uz * 0.97); ctx.strokeStyle = dc([40, 44, 50], [92, 96, 104]); ctx.lineWidth = 3 * g0.s; ctx.beginPath(); ctx.moveTo(g0.x, g0.y); ctx.lineTo(T[0].x, T[0].y); ctx.stroke(); }
  ctx.lineCap = 'round';
  ctx.strokeStyle = dc([40, 40, 44], [150, 138, 120]); ctx.lineWidth = 5 * T[NU >> 1].s; ctx.beginPath(); T.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y)); ctx.stroke();
  ctx.strokeStyle = dc([40, 44, 50], [92, 96, 104]); ctx.lineWidth = 3 * T[NU >> 1].s; ctx.stroke();
  ctx.strokeStyle = dc([120, 124, 130], [226, 228, 232]); ctx.lineWidth = 1; ctx.stroke(); ctx.lineCap = 'butt';
  for (let k = 1; k <= NU; k++) { const p = T[k], g = 0.4 + 0.6 * Math.max(0, Math.sin((k / NU * 3 - time * 1.6) * O.TAU)); ctx.fillStyle = night > 0.25 ? `rgba(130,215,255,${0.3 + 0.6 * g * night})` : dc([60, 90, 110], [90, 150, 180]); ctx.fillRect(p.x - 1.4 * p.s, p.y - 1.4 * p.s, 2.8 * p.s, 2.8 * p.s); }
  // the crest: the throwing lip on two short towers with red lights, and the braking run that stops the empty sled
  const C = T[NU], Cn = ringPt(S[NU + 2].X, S[NU + 2].Z, S[NU + 2].h + 2);
  ctx.strokeStyle = dc([40, 44, 50], [92, 96, 104]); ctx.lineWidth = 2.4 * C.s; ctx.beginPath(); ctx.moveTo(C.x, C.y); ctx.lineTo(Cn.x, Cn.y); ctx.stroke();
  for (const s of [-1, 1]) { const q = ringPt(S[NU].X + nx * 0.05 * s, S[NU].Z + nz * 0.05 * s, S[NU].h); ctx.fillStyle = dc([30, 32, 36], [176, 172, 164]); ctx.fillRect(q.x - 1, q.y - 12 * q.s, 2, 12 * q.s);
    const on = Math.floor(time * 0.9 + (s > 0 ? 0.5 : 0)) % 2 === 0; ctx.fillStyle = on ? '#ff5a3c' : '#4a1a12'; ctx.fillRect(q.x - 1.2, q.y - 14 * q.s, 2.4, 2.4);
    if (on && night > 0.25) { const lg = ctx.createRadialGradient(q.x, q.y - 13 * q.s, 0, q.x, q.y - 13 * q.s, 12); lg.addColorStop(0, `rgba(255,90,60,${0.35 * night})`); lg.addColorStop(1, 'rgba(255,90,60,0)'); ctx.fillStyle = lg; ctx.fillRect(q.x - 12, q.y - 13 * q.s - 12, 24, 24); } }
  // the rocket's place: on its sled, running up in the last seconds of the count, thrown off the crest, then the climb
  const G = railGeom(), mpx = s2 => s2 / 0.55;                          // (screen px per metre at a ring size)
  const along = f => { const q = Math.max(0, Math.min(NU, f * NU)), k = Math.min(NU - 1, Math.floor(q)), e = q - k; return { x: T[k].x + (T[k + 1].x - T[k].x) * e, y: T[k].y + (T[k + 1].y - T[k].y) * e, s: T[k].s }; };
  const dirC = (() => { const p = along(0.85), dx = C.x - p.x, dy = C.y - p.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; })();
  const railAng = Math.atan2(dirC.x, -dirC.y);
  // (where a throw t seconds old has carried it, in screen terms from the crest; the climb picks up from its end)
  const throwAt = t => { const q = railThrow(t, 2.8, G), k = mpx(C.s), hz2 = Math.hypot(dirC.x, 0.5 * dirC.y) || 1;
    return { x: C.x + dirC.x / hz2 * q.a * k * 0.5, y: C.y - q.u * k, r: railAng * q.r, lit: q.lit }; };
  if (o.climb) {
    const E = throwAt(2.8), f = 1 - smooth(0, 350, o.climb.alt);
    const sc = C.s; ctx.save(); ctx.translate(C.x + (E.x - C.x) * f, C.y + (E.y - C.y) * f + 5.2 * A2.BK * sc); ctx.scale(sc, sc); baseClimb(ctx, o.climb, true); ctx.restore();
    return;
  }
  const parts = o.padParts || o.ghostParts; if (!parts || !parts.length) return;
  const hM = partsHeight(parts), len = Math.hypot(C.x - T[1].x, C.y - T[1].y);
  let bx, by, ang, sc = C.s, thr = 0;
  // the rocket sled under it (the same sled as on the launch site), its boosters firing while it runs
  const sled = (x, y, a, s2, run, back) => baseSled(ctx, x, y, a, Math.min(VIS * mpx(s2), len * 0.9 / Math.max(1e-6, hM)), hM, run, back, dc, night, time);
  if (o.padParts && o.padLeft != null && o.padLeft < 0) {                // thrown: sailing up off the crest
    const q = throwAt(Math.min(2.8, -o.padLeft)); bx = q.x; by = q.y; ang = q.r; thr = q.lit;
    sled(C.x, C.y, railAng, C.s, 0, true);
  } else {
    const run = o.padParts && o.padLeft != null ? Math.max(0, Math.min(1, 1 - o.padLeft / G.RUN)) : 0, b = along(0.3 + 0.7 * run * run), nxt = along(Math.min(1, 0.3 + 0.7 * run * run + 0.15));
    bx = b.x; by = b.y; sc = b.s; ang = Math.atan2(nxt.x - b.x, -(nxt.y - b.y));
    sled(bx, by, ang, sc, run > 0 && run < 1 ? 2 * RAIL_L * run / G.RUN : 0, false);
  }
  const k = Math.min(VIS * mpx(sc), len * 0.9 / Math.max(1e-6, hM));
  ctx.save(); ctx.globalAlpha = o.padParts ? 1 : 0.55; ctx.translate(bx, by); ctx.rotate(ang);
  ctx.translate(0, -2 * sc); drawRocket(ctx, parts, k, { fairing: parts.some(p => PARTS[p.id || p].payload), throttle: thr });
  ctx.restore();
}
let baseSunS = null;
let baseScrap = 0, baseDay = 0, baseCx = null, baseWx = { cloud: 0, rain: 0, wind: 8 };
// (the developer gallery sets the light directly)
export function setBaseLight(day) { baseDay = day; }
// the town that grows up around the space center: more buildings, taller blocks and more lights as the program grows
// Solace's city behind the space center: glass domes of every size on the plain, lit from inside at night, with halls
// and masts between them; more of them as the base grows (the domed city the player keeps from the old Vesper)
function domeSkyline(ctx, W, gy, scroll, time, sun, town) {
  const grow = Math.min(1, (town.levels || 0) / 140 + (town.pop || 0) / 600), n = Math.ceil(8 + grow * 60), par = 0.45, night = 1 - sun.day, spanW = 2600;
  const far = mixC([38, 32, 38], [170, 140, 112], sun.day), glass = mixC([30, 34, 44], [200, 210, 214], sun.day), rim = mixC([60, 60, 70], [236, 236, 230], sun.day);
  for (let i = 0; i < n; i++) {
    const s2 = i * 17 + 5; if (hash(s2) > 0.62) continue;
    const wx = hash(s2 + 1) * spanW - 300, x = ((wx - scroll * par) % spanW + spanW) % spanW - 300; if (x < -80 || x > W + 80) continue;
    const r = 6 + hash(s2 + 2) * 18 * (0.6 + grow * 0.6), y = gy - 26 - hash(s2 + 3) * 4;
    ctx.fillStyle = rgba(far, 1); ctx.fillRect(x - r * 1.1, y - 1, r * 2.2, 3);
    const g = ctx.createLinearGradient(x - r, y - r, x + r * 0.6, y); g.addColorStop(0, rgba(mixC(glass, [255, 255, 255], 0.25 * sun.day), 0.9)); g.addColorStop(1, rgba(mixC(glass, far, 0.5), 0.9));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = rgba(rim, 0.35); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(x, y, r * 0.98, Math.PI * 1.08, Math.PI * 1.55); ctx.stroke();
    if (night > 0.2) { const lg = ctx.createRadialGradient(x, y - r * 0.2, 0, x, y - r * 0.2, r); lg.addColorStop(0, `rgba(255,206,140,${0.55 * night})`); lg.addColorStop(1, 'rgba(255,190,120,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.fill(); }
    if (hash(s2 + 4) < 0.3) { ctx.fillStyle = rgba(far, 1); ctx.fillRect(x + r * 0.9, y - r * 0.5, r * 0.9, r * 0.5); if (night > 0.3) { ctx.fillStyle = `rgba(255,214,150,${0.7 * night})`; ctx.fillRect(x + r * 1.0, y - r * 0.3, r * 0.6, 1); } }
    if (hash(s2 + 5) < 0.12) { ctx.fillStyle = rgba(far, 1); ctx.fillRect(x - 0.5, y - r - 10, 1, 10); if ((time + i) % 2 < 0.2) { ctx.fillStyle = '#ff5a3c'; ctx.fillRect(x - 1, y - r - 11, 2, 2); } }
  }
}
function townSkyline(ctx, W, gy, scroll, time, sun, town) {
  const grow = Math.min(1, (town.levels || 0) / 140 + (town.pop || 0) / 600);
  const nf = 6 + grow * 90, n = Math.ceil(nf);
  const par = 0.45, night = 1 - sun.day;
  // hazy, like the far ridge: the town reads as distance and never competes with the space center
  const far = mixC([30, 38, 52], [112, 132, 156], sun.day), mid = mixC([26, 33, 45], [100, 118, 138], sun.day), edge = mixC([44, 52, 66], [150, 166, 184], sun.day);
  const spanW = 2600;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const s = i * 13 + pass * 7001;
      if (hash(s) > 0.5 + pass * 0.15) continue;
      const wx = hash(s + 1) * spanW - 300, x = ((wx - scroll * (par + pass * 0.1)) % spanW + spanW) % spanW - 300;
      if (x < -60 || x > W + 60) continue;
      const tall = grow > 0.5 && i > n * 0.6 && hash(s + 2) > 0.8, w = (tall ? 9 : 14 + hash(s + 3) * 16) * (1 - pass * 0.2);
      const rise = Math.min(1, Math.max(0.15, nf - i));          // the newest building is still rising
      const h = (tall ? 30 + hash(s + 4) * 22 * grow : 10 + hash(s + 4) * (8 + 18 * grow)) * baseK * rise;
      const base = gy - 34 + pass * 22 - (pass ? 0 : 6);
      ctx.fillStyle = rgba(pass ? mid : far, 1);
      ctx.fillRect(x, base - h, w, gy - (base - h));
      ctx.fillStyle = rgba(edge, 0.6); ctx.fillRect(x, base - h, Math.max(1, w * 0.12), gy - (base - h));
      if (tall) { ctx.fillRect(x + w / 2 - 0.5, base - h - 6, 1, 6); if (Math.sin(time * 2 + i) > 0.6) { ctx.fillStyle = '#ff5a3c'; ctx.fillRect(x + w / 2 - 1, base - h - 7, 2, 2); } }
      if (night > 0.25) {
        ctx.fillStyle = `rgba(242,194,122,${0.42 * night})`;
        for (let r = 3; r < h - 2; r += 4) for (let c = 2; c < w - 2; c += 3) if (hash(s * 31 + r * 7 + c) < 0.28) ctx.fillRect(x + c, base - h + r, 1, 1.2);
      }
    }
  }
  // tower cranes while the town is still filling in
  if (grow > 0.05 && grow < 0.95) for (let j = 0; j < 2; j++) {
    const x = ((900 + j * 1100 - scroll * par) % spanW + spanW) % spanW - 300; if (x < -60 || x > W + 60) continue;
    const ch = 52 + j * 10, c = rgba(far, 1);
    // (the mast runs all the way down to the ground: it used to stop in mid-air, and where the near hills dip it showed
    // as a floating grey "T" with a blinking light)
    ctx.fillStyle = c; ctx.fillRect(x, gy - 40 - ch, 1.5, ch + 40); ctx.fillRect(x - 10, gy - 40 - ch, 34, 1.5);
    ctx.fillRect(x - 10, gy - 40 - ch + 1.5, 4, 3);                 // counterweight on the short arm
    ctx.fillStyle = '#ff5a3c'; if (Math.sin(time * 1.7 + j) > 0.5) ctx.fillRect(x + 23, gy - 41 - ch, 2, 2);
  }
}
// ---- building models (units: px at baseK = 1, ground at y = 0, light from the low sun on the left)
const COL = { body: '#20262f', face: '#29303a', edge: '#4a5563', rim: 'rgba(255,196,150,0.35)', dark: '#14181e', glass: '#f2c27a', metal: '#8f98a4' };
// a box with a lit left edge and a darker right side for a little depth
function block(ctx, x, y, w, h, c = COL.face, depth = 6) {
  ctx.fillStyle = COL.dark; ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w + depth, y - depth * 0.5); ctx.lineTo(x + w + depth, y - h - depth * 0.5); ctx.lineTo(x + w, y - h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#323a46'; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + depth, y - h - depth * 0.5); ctx.lineTo(x + w + depth, y - h - depth * 0.5); ctx.lineTo(x + w, y - h); ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#343c48'); g.addColorStop(0.15, c); g.addColorStop(1, COL.body);
  ctx.fillStyle = g; ctx.fillRect(x, y - h, w, h);
  ctx.fillStyle = COL.rim; ctx.fillRect(x, y - h, 1, h);
}
function windows(ctx, x, y, cols, rows, dx, dy, t, seed) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const on = hash(seed * 97 + r * 13 + c) < 0.62;
    ctx.fillStyle = on ? `rgba(242,194,122,${0.55 + 0.35 * hash(seed + r * 7 + c * 3)})` : 'rgba(20,24,30,0.9)';
    ctx.fillRect(x + c * dx, y + r * dy, 3, 2);
  }
  void t;
}
function beacon(ctx, x, y, t, ph = 0) {
  const on = Math.sin(t * 2.6 + ph) > 0.6;
  ctx.fillStyle = on ? '#ff5a3c' : '#40160e'; ctx.fillRect(x - 1, y - 1, 2, 2);

}
function lattice(ctx, x, y, w, h, step = 10, col = '#3c4552') {
  ctx.fillStyle = col; ctx.fillRect(x, y - h, 2, h); ctx.fillRect(x + w - 2, y - h, 2, h);
  ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath();
  for (let yy = 0; yy < h - 2; yy += step) { ctx.moveTo(x + 1, y - yy); ctx.lineTo(x + w - 1, y - yy - step); ctx.moveTo(x + w - 1, y - yy); ctx.lineTo(x + 1, y - yy - step); }
  ctx.stroke();
  ctx.fillStyle = COL.rim; ctx.fillRect(x, y - h, 1, h);
}
function sphereTank(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#eef0f2'); g.addColorStop(0.5, '#a9b0b9'); g.addColorStop(1, '#3a414b');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, O.TAU); ctx.fill();
}
// a Horton sphere, the way real propellant spheres stand: a ring of columns meeting it at the equator with cross
// bracing between them, welded plate seams, an equator girder, a stair winding up to a railed top platform.
// (x, ground at y 0)
function hortonSphere(ctx, x, r, t) {
  const cy = -r * 1.8, lw = Math.max(0.8, r * 0.09);
  const leg = (lx, dark) => {
    const g = ctx.createLinearGradient(lx - lw, 0, lx + lw, 0);
    g.addColorStop(0, dark ? '#2c333c' : '#4c5561'); g.addColorStop(0.45, dark ? '#4a525d' : '#a6aeb8'); g.addColorStop(1, dark ? '#20262d' : '#3a424d');
    ctx.fillStyle = g; ctx.fillRect(lx - lw, cy, lw * 2, -cy);
    ctx.fillStyle = dark ? '#262c33' : '#59626d'; ctx.fillRect(lx - lw * 1.6, -lw * 0.9, lw * 3.2, lw * 0.9);     // footing
  };
  const brace = (a, b, dark) => {
    const y0 = cy + r * 0.62, y1 = -lw * 2;
    ctx.strokeStyle = dark ? 'rgba(40,46,54,0.9)' : 'rgba(120,128,138,0.95)'; ctx.lineWidth = Math.max(0.5, r * 0.035);
    ctx.beginPath(); ctx.moveTo(a, y0); ctx.lineTo(b, y1); ctx.moveTo(b, y0); ctx.lineTo(a, y1); ctx.stroke();
  };
  // the columns round the back, seen between the front ones
  for (const f of [-0.62, 0, 0.62]) leg(x + f * r, true);
  brace(x - 0.62 * r, x, true); brace(x, x + 0.62 * r, true);
  // a pipe down from the bottom to the manifold on the ground
  ctx.fillStyle = '#3c4552'; ctx.fillRect(x - r * 0.07, cy + r * 0.9, r * 0.14, -cy - r * 0.9);
  ctx.fillStyle = '#59626d'; ctx.fillRect(x - r * 0.16, cy + r * 0.98, r * 0.32, r * 0.08);
  // the shell: lit from the upper left, a cool sky-reflection band along the bottom
  const g = ctx.createRadialGradient(x - r * 0.38, cy - r * 0.42, r * 0.05, x - r * 0.1, cy - r * 0.1, r * 1.15);
  g.addColorStop(0, '#f7f8f9'); g.addColorStop(0.35, '#dde1e5'); g.addColorStop(0.75, '#9aa2ac'); g.addColorStop(1, '#4f5761');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, cy, r, 0, O.TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, cy, r, 0, O.TAU); ctx.clip();
  const bg = ctx.createLinearGradient(0, cy + r * 0.4, 0, cy + r); bg.addColorStop(0, 'rgba(120,140,170,0)'); bg.addColorStop(1, 'rgba(120,140,170,0.22)');
  ctx.fillStyle = bg; ctx.fillRect(x - r, cy, r * 2, r);
  // welded plate seams: rings of latitude and a few meridians
  ctx.strokeStyle = 'rgba(60,68,78,0.32)'; ctx.lineWidth = Math.max(0.4, r * 0.025);
  for (const la of [-0.68, -0.34, 0.34, 0.68]) { const yy = cy + la * r, hw = Math.sqrt(1 - la * la) * r; ctx.beginPath(); ctx.ellipse(x, yy, hw, hw * 0.12, 0, 0, Math.PI); ctx.stroke(); }
  for (const m of [0.38, 0.75]) { ctx.beginPath(); ctx.ellipse(x, cy, r * m, r, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, cy, r * m, r, 0, Math.PI / 2, Math.PI * 1.5); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(x, cy - r); ctx.lineTo(x, cy + r); ctx.stroke();
  // the propellant band round the middle
  ctx.fillStyle = 'rgba(216,164,74,0.85)'; ctx.beginPath(); ctx.ellipse(x, cy, r, r * 0.12, 0, 0, Math.PI); ctx.lineTo(x - r, cy - r * 0.07); ctx.ellipse(x, cy - r * 0.07, r, r * 0.12, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
  ctx.restore();
  // equator girder where the columns meet the shell
  ctx.strokeStyle = '#4a535f'; ctx.lineWidth = Math.max(0.6, r * 0.05); ctx.beginPath(); ctx.ellipse(x, cy + r * 0.04, r * 1.01, r * 0.13, 0, 0, Math.PI); ctx.stroke();
  // the front columns and their bracing
  for (const f of [-0.97, -0.34, 0.34, 0.97]) leg(x + f * r, false);
  brace(x - 0.97 * r, x - 0.34 * r, false); brace(x - 0.34 * r, x + 0.34 * r, false); brace(x + 0.34 * r, x + 0.97 * r, false);
  // the stair winding up the right side to the top
  ctx.strokeStyle = 'rgba(70,78,88,0.9)'; ctx.lineWidth = Math.max(0.5, r * 0.04);
  ctx.beginPath(); ctx.moveTo(x + r * 1.0, cy); ctx.bezierCurveTo(x + r * 1.08, cy - r * 0.5, x + r * 0.7, cy - r * 0.95, x + r * 0.12, cy - r * 1.02); ctx.stroke();
  ctx.lineWidth = Math.max(0.4, r * 0.025); ctx.beginPath(); ctx.moveTo(x + r * 1.06, cy); ctx.bezierCurveTo(x + r * 1.14, cy - r * 0.55, x + r * 0.74, cy - r * 1.03, x + r * 0.12, cy - r * 1.1); ctx.stroke();
  // top platform with a railing, relief valves
  ctx.fillStyle = '#4a535f'; ctx.fillRect(x - r * 0.26, cy - r * 1.04, r * 0.52, r * 0.06);
  ctx.strokeStyle = 'rgba(160,170,184,0.6)'; ctx.lineWidth = Math.max(0.4, r * 0.02); ctx.strokeRect(x - r * 0.26, cy - r * 1.2, r * 0.52, r * 0.16);
  ctx.fillStyle = '#5d6672'; ctx.fillRect(x - r * 0.12, cy - r * 1.14, r * 0.06, r * 0.1); ctx.fillRect(x + r * 0.05, cy - r * 1.14, r * 0.06, r * 0.1);
  if (baseDay < 0.6 && Math.sin(t * 2.2 + x) > 0) { ctx.fillStyle = '#ff5a3c'; ctx.fillRect(x - r * 0.03, cy - r * 1.28, Math.max(1.2, r * 0.07), Math.max(1.2, r * 0.07)); }
}
function silo(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#6c747f'); g.addColorStop(0.3, '#c7ccd3'); g.addColorStop(1, '#3b424c');
  ctx.fillStyle = g; ctx.fillRect(x, y - h, w, h);
  ctx.beginPath(); ctx.ellipse(x + w / 2, y - h, w / 2, w * 0.28, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let yy = h * 0.25; yy < h; yy += h * 0.25) ctx.fillRect(x, y - yy, w, 1);
}
// a gas flare: a wind-bent teardrop flame with a hot core, flicker, glow and a wisp of heat haze
function flare(ctx, x, y, t, s) {
  const f = 1 + Math.sin(t * 9.3) * 0.12 + Math.sin(t * 23.7) * 0.07 + Math.sin(t * 41) * 0.04;
  const lean = Math.sin(t * 0.7) * 1.2 + 0.6 + baseWx.wind * 0.32, h = 15 * s * f, w = 3.8 * s;
  const gl = ctx.createRadialGradient(x, y - h * 0.4, 0, x, y - h * 0.4, 26 * s);
  gl.addColorStop(0, 'rgba(255,170,90,0.42)'); gl.addColorStop(1, 'rgba(255,110,50,0)');
  ctx.fillStyle = gl; ctx.fillRect(x - 28 * s, y - h * 0.4 - 28 * s, 56 * s, 56 * s);
  const tongue = (W, H, col) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - W, y);
    ctx.bezierCurveTo(x - W * 1.1, y - H * 0.45, x + lean * 0.4 - W * 0.4, y - H * 0.8, x + lean, y - H);
    ctx.bezierCurveTo(x + lean * 0.5 + W * 0.5, y - H * 0.7, x + W * 1.1, y - H * 0.4, x + W, y); ctx.closePath(); ctx.fill();
  };
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  tongue(w, h, 'rgba(255,110,40,0.55)');
  tongue(w * 0.7, h * 0.72, 'rgba(255,170,70,0.75)');
  tongue(w * 0.38, h * 0.42, 'rgba(255,240,200,0.95)');
  ctx.restore();
  // a thin grey trail of smoke off the top, bent over by the wind (from a steady point: the flame flickers, the smoke doesn't jump with it)
  billow(ctx, x + 3, y - 15 * s - 2, t, { n: 7, rise: 46, grow: 14, r0: 2.5, life: 0.4, alpha: 0.32, dark: true, seed: 3 });
  shimmer(ctx, x - 9 * s + lean * 0.5, y - h - 22 * s, 18 * s, 20 * s, 0.9, t);
}
// rising smoke or steam: soft sprite puffs that rise, swell, bend downwind and fade
function billow(ctx, x, y, t, o) {
  if (!puffW) { puffW = puffSprite(false); puffF = puffSprite(true); puffD = puffSprite('dark'); }
  const spr = o.dark ? puffD : puffW, wind = baseWx.wind * (1 + baseWx.rain * 0.3);
  const N = o.n * 2;
  for (let i = 0; i < N; i++) {
    const h1 = hash(o.seed * 31 + i * 7), h2 = hash(o.seed * 17 + i * 13), h3 = hash(o.seed + i * 3);
    const ph = (t * o.life + i / N + h1 * 0.04) % 1;
    // each puff wanders a little on its own and swells at its own rate, so the column reads as one rolling mass
    const up = o.rise * Math.pow(ph, 0.75), drift = ph * ph * wind * 6 + (h2 - 0.5) * (o.r0 + o.grow * ph) * 0.9 + Math.sin(t * 0.6 + i * 1.7) * 3 * ph;
    const r = (o.r0 + o.grow * ph) * (0.7 + h3 * 0.6), a = o.alpha * 0.6 * Math.sin(Math.min(1, ph * 5) * Math.PI / 2) * Math.pow(1 - ph, 1.4) * (1 - baseWx.rain * 0.4);
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x + drift, y - up); ctx.rotate(h1 * 6.28 + t * 0.1 * (h2 - 0.5));
    ctx.drawImage(spr, -r, -r * 0.8, r * 2, r * 1.6); ctx.restore();
  }
  ctx.globalAlpha = 1;
}
// small rooftop plant: HVAC boxes and a vent, so blocks read as real buildings
function roofKit(ctx, x, y, w, seed) {
  ctx.fillStyle = '#323a45';
  for (let i = 0; i < 3; i++) if (hash(seed + i) < 0.7) { const bw = 5 + hash(seed + i * 3) * 6; ctx.fillRect(x + 4 + i * (w - 8) / 3, y - 4, bw, 4); }
  ctx.fillStyle = '#3c4552'; ctx.fillRect(x + w - 8, y - 9, 1.5, 9);
  ctx.strokeStyle = 'rgba(160,170,184,0.35)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x + w, y - 3); ctx.stroke();   // railing
}
// sunlight on the building itself: it is drawn into a layer, then the side facing the sun is warmed a touch (more at
// dusk) and the far side falls into shade, only on the building's own pixels. Faint under cloud, off at night (the
// art kit darkens everything at night by itself). Only where the view is not rotated (the Base tab).
// (a layer per building, from a pool, for the same reason as the station's modules: see mPool)
const bPool = []; let bPoolI = 0, bLayer = null;
function litBuilding(ctx, type, draw) {
  const sun = baseSunS, m = ctx.getTransform();
  const wx = baseWx || { cloud: 0, rain: 0 };
  const str = sun && sun.day ? sun.day * (1 - 0.75 * smooth(0.45, 0.9, wx.cloud)) * smooth(0.0, 0.1, sun.elev || 0) : 0;
  const nite = sun ? 1 - (sun.day || 0) : 0;
  if ((str < 0.03 && nite < 0.15) || Math.abs(m.b) > 1e-6 || Math.abs(m.c) > 1e-6 || !shadeOn) return draw(ctx);
  const sx = m.a, top = type === 'pad' ? 330 : 190, X = 78, W = Math.ceil(2 * X * sx), H = Math.ceil((top + 14) * sx);
  if (W < 4 || H < 4 || W * H > 4e6) return draw(ctx);
  bLayer = bPool[bPoolI] || (bPool[bPoolI] = document.createElement('canvas')); bPoolI = (bPoolI + 1) % 24;
  if (bLayer.width < W || bLayer.height < H) { bLayer.width = Math.max(bLayer.width, W); bLayer.height = Math.max(bLayer.height, H); }
  const g = bLayer.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
  g.setTransform(sx, 0, 0, m.d, X * sx, top * m.d);
  const ok = draw(g);
  if (!ok) return false;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
  if (nite >= 0.15) {
    // night: lit from below by the yard lamps at either side of the plot, falling into darkness higher up, with a
    // slow flicker of passing vehicles' light at the foot; the upper floors and the roof are near black
    const gy0 = top * m.d, up = Math.min(gy0, 90 * m.d);
    const dk = g.createLinearGradient(0, gy0, 0, gy0 - up);
    dk.addColorStop(0, `rgba(4,7,14,${0.1 * nite})`); dk.addColorStop(0.35, `rgba(4,7,14,${0.42 * nite})`); dk.addColorStop(1, `rgba(4,7,14,${0.62 * nite})`);
    g.fillStyle = dk; g.fillRect(0, 0, W, gy0);
    g.globalCompositeOperation = 'source-atop';
    for (const [lx, ph] of [[-70, 0], [70, 1.7]]) {
      const px = (lx + X) * sx, r = 70 * sx, fl = 0.85 + 0.15 * Math.sin(performance.now() / 1000 * 0.7 + ph);
      const lp = g.createRadialGradient(px, gy0 - 30 * m.d, 0, px, gy0 - 30 * m.d, r);
      lp.addColorStop(0, `rgba(255,190,120,${0.22 * nite * fl})`); lp.addColorStop(0.5, `rgba(255,170,100,${0.08 * nite * fl})`); lp.addColorStop(1, 'rgba(255,170,100,0)');
      g.fillStyle = lp; g.fillRect(0, 0, W, H);
    }
    g.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e - X * sx, m.f - top * m.d); ctx.drawImage(bLayer, 0, 0, W, H, 0, 0, W, H); ctx.restore();
    return true;
  }
  const dir = (sun.h || 0) >= 0 ? 1 : -1, dusk = sun.dusk || 0, side = Math.min(1, 0.35 + Math.abs(sun.h || 0));
  const lg = g.createLinearGradient(dir > 0 ? W : 0, 0, dir > 0 ? 0 : W, 0);
  lg.addColorStop(0, `rgba(255,${Math.round(214 - 50 * dusk)},${Math.round(170 - 70 * dusk)},${(0.07 + 0.18 * dusk) * str})`);
  lg.addColorStop(0.4, 'rgba(255,220,180,0)');
  lg.addColorStop(0.55, 'rgba(14,20,36,0)');
  lg.addColorStop(1, `rgba(14,20,36,${(0.3 + 0.18 * dusk) * str * side})`);
  g.fillStyle = lg; g.fillRect(0, 0, W, H);
  // a little darker where walls meet the ground
  const og = g.createLinearGradient(0, top * m.d - 9 * m.d, 0, top * m.d);
  og.addColorStop(0, 'rgba(0,0,0,0)'); og.addColorStop(1, `rgba(0,0,0,${0.14 * str})`);
  g.fillStyle = og; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e - X * sx, m.f - top * m.d); ctx.drawImage(bLayer, 0, 0, W, H, 0, 0, W, H); ctx.restore();
  return true;
}
let shadeOn = false;
// the Base tab while a rocket climbs away from the pad: drawn at the pad's own scale (the launch site shows this base
// at 0.55; 1 m of flight is 1/0.55 base units), rising and pitching over as it really does, with the column of
// exhaust it leaves; the view stays on the base, so in a few seconds it is gone off the top of the screen
const climbTrail = [], climbGround = [];
function baseClimb(ctx, c, thrown) {          // (thrown: off Solace's rail, high above the ground, so no billow off a deck)
  const U = 1 / 0.55, deck = 5.2 * A2.BK, now = performance.now(), wind = ((baseWx && baseWx.wind) || 5) * 0.35;
  const ab = Math.max(0, c.alt - c.comH - 0.3), x = c.down * U, y = -deck - ab * U;
  if (!climbTrail.length || climbTrail[climbTrail.length - 1].id !== c.id) { climbTrail.length = 0; climbGround.length = 0; }
  const L = climbTrail[climbTrail.length - 1];
  // the trail: many faint puffs close together, so they merge into a soft column that widens, drifts and thins (no
  // single puff stands out as a bead, and it never reads as a solid tube)
  if (c.throttle > 0 && (!L || Math.hypot(L.x - x, L.y - y) > 2.2)) climbTrail.push({ id: c.id, x, y, t: now, i: climbTrail.length });
  // at liftoff the exhaust hits the deck and billows out sideways both ways, low and wide, then drifts and thins
  if (!thrown && c.throttle > 0 && ab < 60 && (!climbGround.length || now - climbGround[climbGround.length - 1].t > 90))
    for (const sd of [-1, 1]) climbGround.push({ x: x + sd * 4, y: -deck + 2, vx: sd * (18 + Math.random() * 16), t: now, i: climbGround.length });
  while (climbTrail.length > 600 || (climbTrail.length && now - climbTrail[0].t > 32000)) climbTrail.shift();
  while (climbGround.length > 120 || (climbGround.length && now - climbGround[0].t > 14000)) climbGround.shift();
  if (!puffW) { puffW = puffSprite(false); puffF = puffSprite(true); puffD = puffSprite('dark'); }
  const lit = 0.4 + 0.6 * baseDay;
  const puff = (img, px, py, r, a) => { ctx.globalAlpha = a; ctx.drawImage(img, px - r, py - r * 0.85, r * 2, r * 1.7); };
  for (const q of climbGround) {
    const age = (now - q.t) / 1000, k = 1 - Math.exp(-age * 0.9), px = q.x + q.vx * k * 2.2 + wind * age, r = 8 + 26 * k, a = 0.3 * Math.max(0, 1 - age / 14) * Math.min(1, age * 3);
    if (a < 0.01) continue;
    puff(pw(q.i), px, q.y - r * 0.35 - age * 0.8, r, a * lit);
    if (baseDay < 0.9) puff(puffD, px, q.y - r * 0.35 - age * 0.8, r, a * (1 - baseDay) * 0.5);
  }
  for (const q of climbTrail) {
    const age = (now - q.t) / 1000, r = 4 + Math.min(34, age * 3.2), a = 0.14 * Math.max(0, 1 - age / 32) * Math.min(1, age * 5);
    if (a < 0.01) continue;
    const px = q.x + wind * age;                                          // carried off by the wind as it ages
    puff(pw(q.i), px, q.y, r, a * lit);
    if (baseDay < 0.9) puff(puffD, px, q.y, r, a * (1 - baseDay) * 0.55);
    if (age < 0.6) puff(puffF, q.x, q.y, r * 0.9, 0.25 * (1 - age / 0.6));     // still glowing from the flame
  }
  ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(x, y); ctx.rotate(c.tilt);
  drawRocket(ctx, c.parts, VIS * U, { throttle: c.throttle, P: c.P, fairing: c.fairing });
  ctx.restore();
}
// a soft shadow cast along the ground away from the sun, longer when the sun is low, gone under an overcast sky and
// at night: the buildings sit on the ground instead of floating in front of it (kept faint on purpose)
const SHADOW_H = { pad: 30, hangar: 60, obs: 16, mine: 32, fuel: 20, store: 22, solar: 9, wind: 45, track: 12, salvage: 12, complex: 40 };
function castShadow(ctx, type, L) {
  const sun = baseSunS; if (!sun || sun.elev == null || sun.elev < 0.03 || !sun.day) return;
  const wx = baseWx || { cloud: 0, rain: 0 };
  const a = 0.28 * sun.day * (1 - smooth(0.45, 0.85, wx.cloud)) * (1 - (wx.rain || 0)) * smooth(0.03, 0.12, sun.elev);
  if (a < 0.01) return;
  const hM = type === 'hangar' ? Math.min(90, 30 + Math.min(L, 10) * 6) : (SHADOW_H[type] || 18);
  const dir = (sun.h || 0) >= 0 ? -1 : 1, len = Math.min(110, hM * A2.BK * 0.5 * Math.min(4, (0.25 + Math.abs(sun.h || 0)) / Math.max(0.1, sun.elev)));
  const x0 = dir < 0 ? -52 : 52, x1 = x0 + dir * len, d = 5.5;
  const g = ctx.createLinearGradient(dir < 0 ? 52 : -52, 0, x1, 0);
  g.addColorStop(0, `rgba(8,12,20,${a})`); g.addColorStop(Math.min(0.95, 104 / (104 + len)), `rgba(8,12,20,${a})`); g.addColorStop(1, 'rgba(8,12,20,0)');
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(-x0, 0); ctx.lineTo(x1, 0); ctx.lineTo(x1 - dir * 6, d); ctx.lineTo(-x0, d); ctx.closePath(); ctx.fill();
}
const padArm = { h: null, target: 0, at: 0 };
export function drawBuilding(ctx, type, L, t, eff, rocket, ghost, survey) {
  const lv = Math.min(L, 10);
  // contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(4, 1, 62, 3.2, 0, 0, O.TAU); ctx.fill();
  if (!legacyArt) {
    // the pad, its tower and the rocket on it are drawn at the launch site's own scale (the flight view shows this base
    // at 0.55 of its size, and the art works in metres of BK units), so the Base tab and the launch view match
    const SITE = 0.55 * A2.BK, has = rocket && rocket.length, hM = has ? partsHeight(rocket) * VIS / SITE : 0;
    const dr = has ? (c, k) => drawRocket(c, rocket, k * VIS / SITE, { fairing: rocket.some(p => PARTS[p.id || p].payload) }) : null;
    const towerArt = type === 'pad' ? Math.min(160, Math.max(24, padTowerRocketH(L) + 8)) / SITE - 8 : undefined;
    // the arms stay set for the last rocket while the pad is empty, and swing smoothly to a new rocket's height (they
    // dropped to a small rocket's height the moment one left, then jumped up when the next stood there)
    let armH = hM;
    if (type === 'pad' && !ghost) {
      const now = performance.now(), dt = Math.min(0.1, Math.max(0, (now - (padArm.at || now)) / 1000)); padArm.at = now;
      if (hM > 0) padArm.target = hM;
      if (padArm.h == null) padArm.h = padArm.target || 30;
      if (padArm.target) padArm.h += (padArm.target - padArm.h) * Math.min(1, dt * 2.2);
      armH = padArm.h;
    }
    if (litBuilding(ctx, type, c => A2.building(c, type, L, t, 1 - baseDay, has ? rocket : null, ghost, dr, armH, towerArt))) { castShadow(ctx, type, L); return; }
  }
  switch (type) {
    case 'pad': {
      // concrete deck and flame trench
      block(ctx, -58, 0, 116, 9, '#2f3640', 8);
      ctx.fillStyle = '#0b0d10'; ctx.fillRect(-14, -9, 28, 9);
      ctx.fillStyle = '#3a434f'; ctx.fillRect(-30, -13, 60, 4);
      const th = 92 + lv * 22;
      // fixed service tower in weathered steel, floors every level, hammerhead crane, umbilical arms
      ctx.fillStyle = '#1a1f26'; ctx.fillRect(-49, -th, 10, th - 9);
      lattice(ctx, -52, -9, 16, th - 9, 10, '#4a535f');
      for (let y = -19; y > -th; y -= 10) { ctx.fillStyle = '#4a535f'; ctx.fillRect(-53, y, 18, 1.2); }
      ctx.fillStyle = '#4a535f'; ctx.fillRect(-58, -th - 3, 40, 3); ctx.fillRect(-46, -th - 14, 2, 11);
      ctx.strokeStyle = '#4a535f'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-45, -th - 14); ctx.lineTo(-20, -th - 3); ctx.moveTo(-45, -th - 14); ctx.lineTo(-58, -th - 3); ctx.stroke();
      beacon(ctx, -45, -th - 17, t);
      const armR = rocket && rocket.length && !ghost ? 1 : 0.35;
      for (const f of [0.38, 0.66, 0.9]) { ctx.fillStyle = f > 0.8 ? '#cfcbc3' : '#4a535f'; ctx.fillRect(-36, -th * f, 30 * armR, f > 0.8 ? 3 : 2); }
      // lightning masts
      ctx.fillStyle = '#2c333d'; ctx.fillRect(48, -th - 20, 2, th + 11); ctx.fillRect(-70, -th - 10, 2, th + 1);
      beacon(ctx, 49, -th - 22, t, 1.7);
      if (rocket && rocket.length && !ghost) {
        const hM = partsHeight(rocket), k = Math.min(9, (th + 10) / hM);
        ctx.save(); ctx.translate(0, -13); ctx.globalAlpha = ghost ? 0.3 : 1;
        drawRocket(ctx, rocket, k, { fairing: !ghost && rocket.some(p => PARTS[p.id || p].payload) });
        ctx.restore();
        if (!ghost) {   // venting
          const a = 0.18 + Math.sin(t * 1.7) * 0.06;
          ctx.fillStyle = `rgba(230,236,244,${a})`; ctx.beginPath(); ctx.ellipse(8 + Math.sin(t) * 3, -th * 0.55, 9, 5, 0, 0, O.TAU); ctx.fill();
        }
      }
      break;
    }
    case 'hangar': {
      const h = 78 + lv * 16, w = 96;
      block(ctx, -w / 2, 0, w, h, COL.face, 10);
      // tall door panels
      ctx.fillStyle = '#161a20'; ctx.fillRect(-20, -h + 18, 40, h - 18);
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = -20; x < 20; x += 8) ctx.fillRect(x, -h + 18, 1, h - 18);
      const lit = ctx.createLinearGradient(0, -h + 18, 0, 0); lit.addColorStop(0, 'rgba(242,194,122,0)'); lit.addColorStop(1, 'rgba(242,194,122,0.18)');
      ctx.fillStyle = lit; ctx.fillRect(-20, -h + 18, 40, h - 18);
      // a stripe, window bands and a roof antenna
      ctx.fillStyle = '#f06a2c'; ctx.fillRect(-w / 2, -h + 8, w, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let x = -w / 2 + 4; x < w / 2; x += 6) if (x < -22 || x > 22) ctx.fillRect(x, -h + 12, 0.8, h - 12);     // cladding ribs
      // the program mark on the facade
      ctx.save(); ctx.translate(-w / 2 + 8, -h + 14); ctx.strokeStyle = '#ece7dc'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(8, 14, 9, Math.PI * 1.16, Math.PI * 1.84); ctx.stroke();
      ctx.strokeStyle = '#f06a2c'; ctx.beginPath(); ctx.moveTo(5, 10); ctx.quadraticCurveTo(8, 4, 12, 3); ctx.stroke(); ctx.fillStyle = '#f06a2c'; ctx.fillRect(11.5, 1.5, 2.4, 2.4); ctx.restore();
      roofKit(ctx, -w / 2, -h, w, 41);
      windows(ctx, -w / 2 + 6, -h + 36, 3, Math.floor((h - 44) / 9), 7, 9, t, 3);
      windows(ctx, 26, -h + 22, 2, Math.floor((h - 30) / 9), 7, 9, t, 7);
      ctx.fillStyle = '#3c4552'; ctx.fillRect(30, -h - 22, 2, 22); beacon(ctx, 31, -h - 24, t, 0.9);
      break;
    }
    case 'obs': {
      // base building, a drum, a ribbed aluminium dome; the shutter opens on a truss telescope that tracks during surveys
      block(ctx, -44, 0, 88, 22, COL.face, 7);
      roofKit(ctx, 26, -22, 18, 61);
      windows(ctx, -38, -16, 8, 1, 10, 0, t, 11);
      const busy = survey && survey.length > 0;
      const r = 30 + lv * 2.5, cy = -26;
      block(ctx, -r * 0.92, -22, r * 1.84, 4, '#2f3742', 3);                                   // drum
      ctx.fillStyle = '#4a5563'; ctx.fillRect(-r * 0.98, -22.6, r * 1.96, 1.2);                // catwalk
      const g = ctx.createLinearGradient(-r, 0, r, 0);
      g.addColorStop(0, '#5a636e'); g.addColorStop(0.3, '#e2e5e8'); g.addColorStop(0.55, '#c2c8cf'); g.addColorStop(1, '#3e4650');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, cy, r, Math.PI, 0); ctx.closePath(); ctx.fill();
      // panel ribs
      ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 0.6; ctx.beginPath();
      for (let q = 1; q < 6; q++) { const a2 = Math.PI + q * Math.PI / 6; ctx.moveTo(0, cy - r * 0.0); ctx.lineTo(Math.cos(a2) * r, cy + Math.sin(a2) * r); }
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, cy, r * 0.6, Math.PI, 0); ctx.stroke();
      const ang = busy ? -0.3 + Math.sin(t * 0.06) * 0.3 : -0.42, open = busy ? 1 : 0.55;
      ctx.save(); ctx.beginPath(); ctx.arc(0, cy, r, Math.PI, 0); ctx.clip();
      ctx.translate(0, cy); ctx.rotate(ang);
      ctx.fillStyle = '#0a0d12'; ctx.fillRect(-5 * open - 1, -r - 2, 10 * open + 2, r);
      // the telescope: a Serrurier truss with a mirror cell and the secondary cage
      const tl = r * 0.82;
      ctx.strokeStyle = '#8e97a3'; ctx.lineWidth = 0.7; ctx.beginPath();
      ctx.moveTo(-3.6, -4); ctx.lineTo(-2.6, -tl); ctx.moveTo(3.6, -4); ctx.lineTo(2.6, -tl); ctx.moveTo(-3.6, -4); ctx.lineTo(2.6, -tl * 0.55); ctx.moveTo(3.6, -4); ctx.lineTo(-2.6, -tl * 0.55);
      ctx.moveTo(-2.6, -tl * 0.55); ctx.lineTo(2.6, -tl); ctx.moveTo(2.6, -tl * 0.55); ctx.lineTo(-2.6, -tl); ctx.stroke();
      ctx.fillStyle = '#c7ccd3'; ctx.fillRect(-3.2, -tl - 1.4, 6.4, 1.6); ctx.fillStyle = '#3a414b'; ctx.fillRect(-4.2, -5, 8.4, 3.2);
      ctx.restore();
      ctx.fillStyle = '#2a3038'; ctx.fillRect(-5, cy - 2, 10, 4);                              // fork mount base
      ctx.fillStyle = busy ? '#f06a2c' : '#3a434f'; ctx.fillRect(36, -20, 2, 2);
      // a second, small dome for the guide scope
      const r2 = 8 + lv * 0.4, gx2 = -32;
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx2, -22, r2, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#0a0d12'; ctx.fillRect(gx2 - 1, -22 - r2, 2, r2 * 0.7);
      break;
    }
    case 'mine': {
      // grows in stages: a single shaft, then a mill, a second shaft and haul trucks, a bucket-wheel excavator, a concentrator
      const st = L >= 25 ? 4 : L >= 15 ? 3 : L >= 8 ? 2 : L >= 3 ? 1 : 0;
      const heap = (hx, hh, w2) => { const g = ctx.createLinearGradient(hx - w2, 0, hx + w2, 0); g.addColorStop(0, '#5a4c3c'); g.addColorStop(0.4, '#7a6650'); g.addColorStop(1, '#2a241e'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(hx - w2, 0); ctx.quadraticCurveTo(hx - w2 * 0.1, -hh * 1.5, hx + w2, 0); ctx.fill(); };
      const headframe = (x, hh, ph) => {
        lattice(ctx, x, 0, 20, hh, 10);
        ctx.strokeStyle = '#4a5563'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 10, 0); ctx.lineTo(x + 10, -hh * 0.85); ctx.stroke();      // back leg
        ctx.save(); ctx.translate(x + 10, -hh); ctx.rotate(t * 1.6 * eff + ph);
        ctx.strokeStyle = '#a3abb6'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 9, 0, O.TAU); ctx.stroke();
        for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke(); }
        ctx.restore(); beacon(ctx, x + 10, -hh - 12, t, ph);
      };
      if (st >= 3) {
        // bucket-wheel excavator working the far side
        const bx = -44, by = -34;
        ctx.fillStyle = '#262c35'; ctx.fillRect(bx + 6, -16, 34, 12); ctx.fillStyle = '#14181e'; ctx.fillRect(bx + 4, -5, 40, 5);
        ctx.strokeStyle = '#3c4552'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx + 20, -16); ctx.lineTo(bx - 2, by); ctx.moveTo(bx + 30, -16); ctx.lineTo(bx + 34, by - 14); ctx.lineTo(bx - 2, by); ctx.stroke();
        ctx.save(); ctx.translate(bx - 4, by); ctx.rotate(-t * 0.8 * eff);
        ctx.strokeStyle = '#8a6a2c'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 10, 0, O.TAU); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.stroke();
        ctx.fillStyle = '#6e5424'; for (let q = 0; q < 10; q++) { ctx.rotate(O.TAU / 10); ctx.fillRect(9, -2, 4, 4); }
        ctx.restore();
      }
      heap(-46, 12 + lv, 15); if (st >= 1) heap(-30, 16 + lv, 14); if (st >= 2) heap(-58, 10 + lv * 0.8, 12);
      // conveyor up from the heaps
      ctx.strokeStyle = '#3c4552'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-26, -6); ctx.lineTo(-2, -36 - st * 6); ctx.stroke();
      if (eff > 0) { ctx.fillStyle = '#8a7356'; for (let q = 0; q < 5; q++) { const u = (t * 0.25 * eff + q / 5) % 1; ctx.fillRect(-2 - u * 24 - 1, -36 - st * 6 + u * (30 + st * 6) - 2, 2.4, 1.6); } }
      const hh = 64 + lv * 5;
      headframe(4, hh, 0);
      if (st >= 2) headframe(-22, hh * 0.75, 1.3);
      // the mill: grows from a shed to a concentrator hall with stacks
      const mh = [18, 30, 38, 46, 60][st], mw = [22, 30, 34, 40, 46][st];
      block(ctx, 28, 0, mw, mh, COL.face, 6); windows(ctx, 32, -mh + 8, Math.floor(mw / 8), Math.floor((mh - 10) / 8), 8, 8, t, 21);
      ctx.fillStyle = '#d8a44a'; ctx.fillRect(28, -mh + 3, mw, 1.2);
      if (st >= 4) { for (const x of [34, 50]) { ctx.fillStyle = '#323a46'; ctx.fillRect(x, -mh - 34, 5, 34); ctx.fillStyle = '#ff5a3c'; if (Math.sin(t * 2 + x) > 0.6) ctx.fillRect(x + 1.5, -mh - 37, 2, 2); } }
      if (st >= 2) {
        // a haul truck shuttling between heaps and the mill
        const u = (Math.sin(t * 0.25 * eff) + 1) / 2, x = -52 + u * 70;
        ctx.fillStyle = '#c99a3a'; ctx.fillRect(x - 7, -9, 10, 5); ctx.fillStyle = '#2a2d32'; ctx.fillRect(x + 3, -10, 5, 6); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x - 4, -2, 2.4, 0, O.TAU); ctx.arc(x + 5, -2, 2.4, 0, O.TAU); ctx.fill();
      }
      break;
    }
    case 'fuel': {
      // a propellant plant that grows into a refinery: spheres, bullet tanks, distillation columns, a cooling tower, a tank farm
      const st = L >= 25 ? 4 : L >= 15 ? 3 : L >= 8 ? 2 : L >= 3 ? 1 : 0;
      ctx.strokeStyle = '#4a535f'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-60, -10); ctx.lineTo(48, -10); ctx.moveTo(-60, -14); ctx.lineTo(48, -14); ctx.stroke();
      ctx.fillStyle = '#d8a44a'; for (let x = -50; x < 44; x += 22) ctx.fillRect(x, -15.5, 2, 2.6);
      if (st >= 3) {
        // hyperbolic cooling tower with a slow plume
        const cx = -40, ch = 70, g = ctx.createLinearGradient(cx - 18, 0, cx + 18, 0); g.addColorStop(0, '#3a414b'); g.addColorStop(0.3, '#8f97a2'); g.addColorStop(1, '#262c35');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - 20, 0); ctx.quadraticCurveTo(cx - 8, -ch * 0.6, cx - 13, -ch); ctx.lineTo(cx + 13, -ch); ctx.quadraticCurveTo(cx + 8, -ch * 0.6, cx + 20, 0); ctx.closePath(); ctx.fill();
        // a thick column of white steam, rolling up and leaning off downwind
        billow(ctx, cx, -ch + 2, t, { n: 12, rise: 70, grow: 30, r0: 12, life: 0.07, alpha: 0.55, dark: false, seed: 11 });
      }
      const n = Math.min(3, 1 + Math.floor(lv / 3));
      for (let i = 0; i < n; i++) {
        const x = -38 + i * 26 + (st >= 3 ? 30 : 0), r = 11 + Math.min(lv, 6);
        if (st >= 3 && i > 1) continue;
        hortonSphere(ctx, x, r * 0.8, t + i);
      }
      if (st >= 1) { for (const y of [-6, -16]) { const g = ctx.createLinearGradient(0, y - 8, 0, y); g.addColorStop(0, '#dfe2e6'); g.addColorStop(1, '#5d6570'); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-60, y - 8, 30, 8, 4) : ctx.rect(-60, y - 8, 30, 8); ctx.fill(); } }
      if (st >= 2) {
        // distillation columns with platforms and ladders
        for (const [x, h] of st >= 4 ? [[18, 96], [30, 120]] : [[24, 92]]) {
          silo(ctx, x - 5, 0, 10, h);
          ctx.fillStyle = '#4a535f'; for (let y = 18; y < h; y += 18) ctx.fillRect(x - 8, -y, 16, 1.2);
          ctx.fillRect(x + 5, -h, 1, h);
          if (baseDay < 0.6) { ctx.fillStyle = 'rgba(255,214,160,0.9)'; for (let y = 18; y < h; y += 18) ctx.fillRect(x - 7, -y - 2, 1.4, 1.2); }
        }
      }
      // flare stack(s)
      const fx = 46, fh = 82 + st * 12;
      ctx.fillStyle = '#3c4552'; ctx.fillRect(fx - 2, -fh, 4, fh); ctx.fillStyle = '#5a6370'; ctx.fillRect(fx - 3.5, -fh - 2, 7, 3);
      ctx.fillStyle = '#4a535f'; for (let y = -fh + 6; y < -4; y += 6) ctx.fillRect(fx + 2, y, 2, 0.8);
      if (eff > 0) flare(ctx, fx, -fh - 2, t, 0.7 + 0.3 * Math.min(1, eff));
      break;
    }
    case 'solar': {
      // rows of tilted panels: a back row (smaller, darker) and a front row; more and bigger panels with levels
      const n = Math.min(8, 2 + lv), sz = 1 + Math.min(0.35, lv * 0.03);
      const rows = [[], []];
      for (let i = 0; i < n; i++) rows[i < 4 ? 1 : 0].push(i);
      rows.forEach((row, ri) => {
        const back = ri === 0, sc = back ? 0.78 : 1, y = back ? -16 : -2, x0 = back ? -46 : -58;
        row.forEach((i, j) => {
          const x = x0 + j * (back ? 26 : 30);
          ctx.save(); ctx.translate(x + 13, y); ctx.scale(sc * sz, sc * sz);
          ctx.fillStyle = '#2c333d'; ctx.fillRect(-1, -6, 2, 8);
          ctx.translate(0, -6); ctx.transform(1, 0, -0.55, 1, 0, 0);
          const g = ctx.createLinearGradient(0, -12, 0, 0);
          g.addColorStop(0, back ? '#24345a' : '#2f4778'); g.addColorStop(0.5, back ? '#111b33' : '#16243f'); g.addColorStop(1, '#0b1222');
          ctx.fillStyle = g; ctx.fillRect(-14, -12, 28, 12);
          ctx.strokeStyle = 'rgba(160,190,240,0.16)'; ctx.lineWidth = 0.6;
          ctx.beginPath(); for (let k = -14; k <= 14; k += 7) { ctx.moveTo(k, -12); ctx.lineTo(k, 0); } ctx.moveTo(-14, -6); ctx.lineTo(14, -6); ctx.stroke();
          ctx.fillStyle = 'rgba(255,200,160,0.22)'; ctx.fillRect(-14, -12, 28, 0.8);
          ctx.restore();
        });
      });
      // inverter hut and cable run
      block(ctx, 46, 0, 12, 9, COL.face, 3); ctx.fillStyle = '#f06a2c'; ctx.fillRect(49, -6, 1.5, 1.5);
      break;
    }
    case 'track': {
      // tracking station: a low operations block and big dishes on az-el mounts, slewing to follow satellites across the sky
      block(ctx, -58, 0, 40, 20, COL.face, 5);                                        // cleanroom annex
      ctx.fillStyle = '#1a1f26'; ctx.fillRect(-52, -14, 14, 14); ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let y = -13; y < 0; y += 2) ctx.fillRect(-52, y, 14, 0.5);
      ctx.fillStyle = '#8fa8d0'; ctx.fillRect(-58, -20, 40, 1.4);
      const bh = 26 + lv * 1.2;
      block(ctx, -20, 0, 50, bh, COL.face, 7);
      // curtain wall: dark glass with mullions, lit floors behind it
      const gw = ctx.createLinearGradient(0, -bh + 2, 0, -4); gw.addColorStop(0, '#2b3a4c'); gw.addColorStop(1, '#151c25');
      ctx.fillStyle = gw; ctx.fillRect(-16, -bh + 4, 42, bh - 8);
      ctx.fillStyle = `rgba(242,194,122,${0.12 + 0.5 * (1 - baseDay)})`; for (let y = -bh + 6; y < -8; y += 11) ctx.fillRect(-16, y, 42, 7);
      ctx.fillStyle = 'rgba(200,214,230,0.18)'; for (let x = -16; x <= 26; x += 6) ctx.fillRect(x, -bh + 4, 0.7, bh - 8); for (let y = -bh + 4 + 11; y < -6; y += 11) ctx.fillRect(-16, y - 1, 42, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.moveTo(-16, -bh + 4); ctx.lineTo(-4, -bh + 4); ctx.lineTo(-16, -bh * 0.4); ctx.fill();   // sky reflection
      roofKit(ctx, -20, -bh, 50, 51);
      // radio telescope(s): one dish per few levels
      const nd = Math.min(3, 1 + Math.floor(lv / 4));
      for (let j = 0; j < nd; j++) {
        // dishes track in step, the way a station hands a satellite from one antenna to the next
        const dx = 44 + j * 26, R = 15 + lv * 0.7 - j * 2, ph = 30 + j * 4, el = -0.65 + Math.sin(t * 0.09 + j * 0.25) * 0.35;
        ctx.fillStyle = '#323a45'; ctx.fillRect(dx - 3.5, -ph + 4, 7, ph - 4); ctx.fillRect(dx - 7, -3, 14, 3);  // pedestal
        ctx.fillStyle = '#3c4552'; ctx.fillRect(dx - 5, -ph, 10, 5);                                             // yoke
        ctx.save(); ctx.translate(dx, -ph); ctx.rotate(el);
        // the dish in three-quarter view: we see its concave face as a tilted ellipse, with a quadripod to the feed
        const dg = ctx.createLinearGradient(-R * 0.3, -R, R * 0.3, R); dg.addColorStop(0, '#eef0f2'); dg.addColorStop(0.55, '#b9c0c8'); dg.addColorStop(1, '#6d7681');
        ctx.fillStyle = '#4a5260'; ctx.beginPath(); ctx.ellipse(R * 0.06, 0, R * 0.34, R, 0, 0, O.TAU); ctx.fill();          // rim / back
        ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(-R * 0.02, 0, R * 0.3, R * 0.96, 0, 0, O.TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(80,90,100,0.35)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.ellipse(-R * 0.02, 0, R * 0.17, R * 0.55, 0, 0, O.TAU); ctx.stroke();
        ctx.strokeStyle = '#d4d8dd'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-R * 0.1, -R * 0.9); ctx.lineTo(-R * 0.95, 0); ctx.lineTo(-R * 0.1, R * 0.9); ctx.moveTo(-R * 0.25, 0); ctx.lineTo(-R * 0.95, 0); ctx.stroke();
        ctx.fillStyle = '#c7ccd3'; ctx.fillRect(-R * 1.02, -R * 0.08, R * 0.12, R * 0.16);
        ctx.restore();
      }
      beacon(ctx, 44, -30 - 18 - lv * 0.7, t, 3.1);
      break;
    }
    case 'complex': {
      // the automated launch complex: one landing pad per level, each with its reusable lifter, a control blockhouse and
      // a propellant farm. Lifters climb away and come back down on their own as the routes run.
      const n = L, pads = n ? [[0], [-30, 30], [-40, 0, 40], [-45, -15, 15, 45]][n - 1] : [];
      if (!n) {
        // a cleared site, survey stakes and a sign: build me
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1;
        for (const x of [-30, 30]) { ctx.beginPath(); ctx.ellipse(x, -2, 18, 3, 0, 0, O.TAU); ctx.stroke(); }
        ctx.setLineDash([]);
        for (const x of [-52, -10, 10, 52]) { ctx.fillStyle = '#c9a46a'; ctx.fillRect(x, -9, 1.2, 9); ctx.fillStyle = '#f06a2c'; ctx.fillRect(x, -9, 3, 2); }
        ctx.fillStyle = '#2a313b'; ctx.fillRect(-14, -26, 28, 12); ctx.fillRect(-1, -14, 2, 14);
        ctx.fillStyle = '#f06a2c'; ctx.fillRect(-14, -26, 28, 1.5);
        break;
      }
      // propellant farm and the blockhouse behind the pads
      // the lifters' propellant: two Horton spheres on their columns, like the fuel plant's (they were plain shaded balls
      // hanging in the air, lit up white at night)
      hortonSphere(ctx, -54, 7, t); hortonSphere(ctx, -40, 5.6, t + 1);
      block(ctx, 34, 0, 26, 14, COL.face, 4);
      ctx.fillStyle = '#14181e'; ctx.fillRect(38, -9, 18, 3);
      ctx.fillStyle = baseDay < 0.5 ? 'rgba(255,214,160,0.85)' : 'rgba(170,190,210,0.35)'; for (let x = 39; x < 55; x += 4) ctx.fillRect(x, -8.5, 2, 2);
      ctx.fillStyle = '#f06a2c'; ctx.fillRect(34, -14, 26, 1.2);
      lattice(ctx, 52, -14, 4, 40, 8); beacon(ctx, 54, -56, t, 2.2);
      const routes = (baseCx && baseCx.routes) || [];
      pads.forEach((px, j) => {
        // pad: a low concrete disc with a painted ring
        ctx.fillStyle = '#2f3640'; ctx.beginPath(); ctx.ellipse(px, -1.5, 13, 2.6, 0, 0, O.TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(240,106,44,0.55)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.ellipse(px, -2, 8, 1.5, 0, 0, O.TAU); ctx.stroke();
        const r = routes[j];
        // where its lifter is: parked, rising, gone, or on the way back down
        let alt = 0, show = true, fire = false, legs = 1;
        if (r && r.ph) {
          // (climbs clear off the top of the screen by the end of the lift-off, like a colony's freighter)
          const top = Math.max(60, Math.min(20000, upExit(ctx, px, -3) + LA.freighterHeight() * 7.2 * 1.4));
          // (the legs swing down well above the pad: standing on them lifts the lifter about 9 units, and swinging them out
          // over the last 5 units of the descent lifted it faster than it was coming down, a little bounce at touchdown)
          if (r.ph === 'liftoff') { alt = freighterAlt(r, top); fire = r.e > 1.2; legs = smooth(90, 25, alt); }
          else if (r.ph === 'landing') { alt = freighterAlt(r, top); fire = alt > 0.05; legs = smooth(90, 25, alt); }
          else if (r.ph !== 'parked') show = false;
        }
        if (!show) return;
        const fk = 7.2;
        if (fire && alt < 30) {
          if (!puffW) { puffW = puffSprite(false); puffF = puffSprite(true); puffD = puffSprite('dark'); }
          const s0 = 1 - alt / 30;
          for (let q = 0; q < 6; q++) { const u = ((t * 0.8 + q / 6) % 1), sd = q % 2 ? 1 : -1, x = px + sd * (3 + u * 16), sz = 3 + u * 6; ctx.globalAlpha = 0.45 * s0 * (1 - u); ctx.drawImage(puffW, x - sz, -sz * 0.7 - 1, sz * 2, sz * 1.4); }
          ctx.globalAlpha = 1;
        }
        // standing on its legs lifts the lifter; folding them away in the climb lowered it again just as it rose, a stutter
        // in the lift-off. The fold is made up for, so the climb (and the landing) is one smooth motion
        const F0 = LA.FREIGHTER, liftOf = lg => Math.max(0, -F0.eng * fk - Math.cos(lg * (Math.PI - 0.62)) * F0.legL * fk), comp = liftOf(1) - liftOf(legs);
        ctx.save(); ctx.translate(px, -3 - alt - comp);
        LA.drawFreighter(ctx, fk, { legs, throttle: fire ? 1 : 0, time: t, night: baseDay < 0.5 });
        if (fire) { const F = LA.FREIGHTER, psi = legs * (Math.PI - 0.62), lift = Math.max(0, -F.eng * fk - Math.cos(psi) * F.legL * fk); ctx.translate(0, -lift); drawPlume(ctx, F.w * fk * 0.75, 0.8, 0, fk, LA.freighterHeight()); }
        ctx.restore();
      });
      break;
    }
    case 'salvage': {
      // a fenced yard: scrap heaps (they shrink as the crews work), a crane with a swinging hook
      ctx.strokeStyle = 'rgba(120,135,155,0.35)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); for (let x = -58; x <= 58; x += 6) { ctx.moveTo(x, 0); ctx.lineTo(x, -12); } ctx.moveTo(-58, -12); ctx.lineTo(58, -12); ctx.stroke();
      const piles = Math.min(4, Math.ceil(baseScrap / 60));
      for (let i = 0; i < piles; i++) {
        const hx = -40 + i * 20, hh = 10 + Math.min(14, baseScrap / 40) - i * 2;
        ctx.fillStyle = '#3a3633'; ctx.beginPath(); ctx.moveTo(hx - 12, 0); ctx.lineTo(hx - 4, -hh); ctx.lineTo(hx + 3, -hh * 0.7); ctx.lineTo(hx + 12, 0); ctx.fill();
        ctx.fillStyle = '#8f98a4'; ctx.fillRect(hx - 5, -hh * 0.6, 7, 1.5); ctx.fillStyle = '#b9a477'; ctx.fillRect(hx + 1, -hh * 0.35, 4, 2);
      }
      lattice(ctx, 30, 0, 10, 70 + lv * 3, 10);
      const ch = 70 + lv * 3;
      ctx.fillStyle = '#3c4552'; ctx.fillRect(-30, -ch - 3, 72, 3);
      const sw = Math.sin(t * 0.9) * 0.12, hx = -20 + Math.sin(t * 0.3) * 18;
      ctx.strokeStyle = '#8f98a4'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(hx, -ch); ctx.lineTo(hx + Math.sin(sw) * 30, -ch + 30); ctx.stroke();
      ctx.fillStyle = '#c9a46a'; ctx.fillRect(hx + Math.sin(sw) * 30 - 2, -ch + 30, 4, 3);
      beacon(ctx, 35, -ch - 6, t, 0.4);
      // haul trucks shuttling out to the wreck sites and back while there is scrap to bring in
      if (baseScrap > 0) for (let j = 0; j < 2; j++) {
        const u = (t * 0.05 + j * 0.5) % 1, out = u < 0.5, f = out ? u * 2 : (1 - u) * 2, x = 50 + f * 90;
        ctx.fillStyle = '#c9a46a'; ctx.fillRect(x - 6, -4.5, 8, 3.2); ctx.fillStyle = '#2a2d32'; ctx.fillRect(x + 2, -5.5, 3.5, 4.2);
        if (!out) { ctx.fillStyle = '#5a554e'; ctx.fillRect(x - 5.5, -6.2, 7, 1.8); }                   // loaded on the way back
        ctx.fillStyle = '#121315'; ctx.beginPath(); ctx.arc(x - 4, -1, 1.3, 0, O.TAU); ctx.arc(x + 3.5, -1, 1.3, 0, O.TAU); ctx.fill();
        if (baseDay < 0.5) { ctx.fillStyle = 'rgba(255,220,160,0.9)'; ctx.fillRect(out ? x + 5.5 : x - 6.5, -3.5, 1, 1); }
      }
      break;
    }
    case 'store': {
      // a depot that grows into a logistics hub: warehouse, silos, container stacks, a gantry crane, huge spherical tanks
      const st = L >= 25 ? 4 : L >= 15 ? 3 : L >= 8 ? 2 : L >= 3 ? 1 : 0;
      if (st >= 4) { sphereTank(ctx, -36, -34, 30); ctx.fillStyle = '#3c4552'; for (const x of [-60, -48, -24, -12]) ctx.fillRect(x, -14, 2, 14); ctx.fillStyle = '#d8a44a'; ctx.fillRect(-60, -34, 48, 1); }
      block(ctx, -58, 0, 40, 18 + st * 3, COL.face, 5);
      roofKit(ctx, -58, -18 - st * 3, 40, 71);
      ctx.fillStyle = '#14181e'; ctx.fillRect(-48, -12, 16, 12);
      ctx.fillStyle = '#d8a44a'; ctx.fillRect(-48, -13.5, 16, 1.2);
      const ns = [1, 3, 3, 4, 4][st];
      for (let i = 0; i < ns; i++) silo(ctx, -12 + i * 17, 0, 14, 34 + lv * 3 + (i % 2) * 6);
      ctx.fillStyle = '#3c4552'; ctx.fillRect(-14, -34 - lv * 3, ns * 17, 1.2);
      if (st >= 2) {
        // container stacks in muted colours
        const cols = ['#5b4a3a', '#3e4a5a', '#5a5a52', '#6a4c32', '#3e5048'];
        for (let i = 0; i < 6 + st * 2; i++) { const cx = 54 + (i % 4) * 9 - 6, cy = -6 - Math.floor(i / 4) * 6; ctx.fillStyle = cols[i % 5]; ctx.fillRect(cx, cy, 8.5, 5.6); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(cx + 8, cy, 0.6, 5.6); }
      }
      if (st >= 3) {
        // gantry crane over the yard, trolley moving
        ctx.fillStyle = '#3c4552'; ctx.fillRect(44, -44, 3, 44); ctx.fillRect(88, -44, 3, 44); ctx.fillRect(40, -46, 54, 3);
        const tx = 52 + (Math.sin(t * 0.3) + 1) * 15; ctx.fillStyle = '#c99a3a'; ctx.fillRect(tx, -45, 8, 4);
        ctx.strokeStyle = '#8f98a4'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(tx + 4, -41); ctx.lineTo(tx + 4, -26); ctx.stroke(); ctx.fillStyle = '#5b4a3a'; ctx.fillRect(tx, -26, 8.5, 5);
        beacon(ctx, 66, -49, t, 0.5);
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- spacecraft models (metres; +y = away from the planet)
// Station: a pressurised spine (core in the middle, labs and depots added end to end), habitats on radial ports,
// an integrated truss above it that lengthens with the station and carries pairs of roll-out solar wings and
// radiators, a robotic arm, a visiting capsule at the end port, and once there are two habitats a spinning
// gravity ring around the core. Every module you add makes the whole thing visibly bigger.
const MOD = A.STATION_MOD;
export const RING_HUB = 12;
// the big modules (Metal Silo, He-3 Tank, Exotics Vault, Construction Dock) all go in the yard (the depot), apart from where the
// crew live and work (the docks hung from a keel among the habitats and ran into them)
const STORE_MODS = new Set(['silo', 'he3t', 'vault', 'dock']);
const YARD_MODS = STORE_MODS;
const SPINE_MAX = 6;
// Skydock's sphere (Vesper): its radius in layout units; the modules run off its forward side, the arrays off its aft side
export const SKY_R = 24;
const BOOM_X0 = 15;             // the nearest a wing pair on the aft boom comes to the core (its mast's wings reach 11.6)
export const boomPair = (left, j) => Math.min(left - 0.8 - 3.4, -BOOM_X0) - (j - 1) * 4.6;     // the j-th pair on it (from 1)
// the ring's hub sits no nearer the core than two labs would put it, clear of the core's solar mast and its wings
const RING_MIN = MOD.core.L / 2 + 2 * (0.8 + MOD.lab.L) + 0.8 + RING_HUB / 2;
// how far the ring's tube reaches either side of its plane, for n rings
const ringHalf = n => 3.4 + (n - 1) * 0.6 + 1.6;
export function stationLayout(mods) {
  // (each placed module keeps i, its place in the station's module list: the yard's are placed last, and the Solar
  // Arrays and the Gravity Ring aren't in this list at all, so the list's order isn't the modules')
  const out = [{ m: mods[0] || 'core', x: 0, y: 0, rot: 0, i: 0 }];
  // the Gravity Ring module turns on its own hub, a spun drum in the spine on the forward side, at least two labs' length
  // out from the core: past the modules already there, or on a connecting tunnel when there aren't two yet. Modules
  // that come later go on past it (a second ring module adds a second ring on the same hub). Nothing ever moves
  let ringN = 0, ringX = 0, arrays = 0, ringI = -1, tunnel = null;
  let right = VES ? SKY_R - 0.4 : MOD.core.L / 2, left = VES ? -SKY_R : -MOD.core.L / 2, side = 0;
  const chain = [{ x: 0, D: VES ? 2 * SKY_R : MOD.core.D, L: MOD.core.L, m: 'core' }], used = new Set();
  // what hangs below or stands above the spine, each a column; no two in the same direction close enough to touch
  // (habitats under two short neighbouring modules did)
  const cols = { '-1': [], '1': [] }, COLW = 3.1;
  const colFree = (x, dir) => cols[dir].every(c => Math.abs(c - x) >= 2 * COLW + 0.4);
  const towers = [], yard = []; let spineN = 0;
  for (let i = 1; i < mods.length; i++) {
    const m = mods[i], d = MOD[m] || MOD.lab;
    if (m === 'array') { arrays++; continue; }
    if (m === 'ring') {
      ringN = Math.min(2, ringN + 1);
      if (ringN === 1) { ringI = i; ringX = Math.max(right + 0.8 + RING_HUB / 2, RING_MIN); if (ringX - RING_HUB / 2 - 0.8 - right > 0.3) tunnel = [right + 0.8, ringX - RING_HUB / 2 - 0.8]; right = ringX + RING_HUB / 2; }
      continue;
    }
    if (YARD_MODS.has(m)) { yard.push([m, i]); continue; }
    if (m === 'hab') {
      // habitats hang off the nadir (lower) radial ports: core first, then the nearest spine modules (the upper ports
      // face the core's solar mast)
      const h = chain.find(c => !used.has(`${c.x}|-1`) && c.m !== 'obs' && colFree(c.x, -1));      // (the observatory's telescope hangs under it)
      if (h) { used.add(`${h.x}|-1`); cols['-1'].push(h.x); out.push({ m, x: h.x, y: -(h.D / 2 + 0.8 + d.L / 2), rot: Math.PI / 2, i }); continue; }
    }
    // past six modules along the spine, the station grows downward instead: towers of up to three modules hanging from
    // the far modules' lower ports, every other one, so it reads as a structure and not one long line
    if (spineN >= SPINE_MAX && m !== 'obs') {
      let tw = towers.length && towers[towers.length - 1].n < 3 ? towers[towers.length - 1] : null;
      if (!tw) {
        const last = towers.length ? towers[towers.length - 1].x : null, fwd = Math.max(...chain.map(c => c.x));
        // (they take turns hanging down and standing up; none standing up near the core, where its solar mast's wings
        // spread, nor near the forward end, beside the depot)
        for (const dir of VES ? [-1] : towers.length % 2 ? [1, -1] : [-1, 1]) {      // (on Skydock everything hangs below: nothing stands up)
          const h = [...chain].reverse().find(c => c.m !== 'core' && c.m !== 'obs' && !used.has(`${c.x}|${dir}`) && (last == null || Math.abs(c.x - last) > 10) && colFree(c.x, dir) && (dir < 0 || (Math.abs(c.x) > 16 && c.x < fwd - 7)));
          if (h) { used.add(`${h.x}|${dir}`); cols[dir].push(h.x); tw = { x: h.x, y: dir * h.D / 2, n: 0, dir }; towers.push(tw); break; }
        }
      }
      if (tw) { out.push({ m, x: tw.x, y: tw.y + tw.dir * (0.8 + d.L / 2), rot: Math.PI / 2, up: tw.dir > 0, i }); tw.y += tw.dir * (0.8 + d.L); tw.n++; continue; }
    }
    spineN++;
    // (on Skydock the spine runs off the sphere's forward side only)
    if (VES || side++ % 2 === 0) { const x = right + 0.8 + d.L / 2; out.push({ m, x, y: 0, rot: 0, i }); chain.push({ x, D: d.D, L: d.L, m }); right = x + d.L / 2; }
    else { const x = left - 0.8 - d.L / 2; out.push({ m, x, y: 0, rot: 0, i }); chain.push({ x, D: d.D, L: d.L, m }); left = x - d.L / 2; }
  }
  // the yard: a geodesic depot sphere on the spine past its forward end, its aft port berthed to the last module there.
  // Each store fills a bay in it (a Construction Dock is an open hangar bay), in the order they came; the crew capsule
  // docks at its forward port. (The stores are placed at their bays, marked depot, so a store flies in to its own bay
  // and can be tapped there; they are not drawn as modules.) When the spine grows forward under it, it slides out.
  let depot = null;
  if (yard.length) {
    // (never nearer the core than its solar mast's wings reach: on a short spine the aft neck runs longer to clear them)
    const x0 = right, x = Math.max(right + 0.8 + DEPOT_NECK + DEPOT_R, 13.2 + DEPOT_R);
    yard.forEach(([m, i], j) => { const b = bayAt(j); out.push({ m, x: x + b.x * DEPOT_R, y: b.y * DEPOT_R, rot: 0, depot: true, bay: j, i }); });
    depot = { x, x0, n: yard.length, aft: x - DEPOT_R - x0 - 0.8 };
    right = x + DEPOT_R + DEPOT_NECK;
  }
  const upXs = towers.filter(w => w.dir > 0).map(w => w.x);
  // Solar Arrays: the first on a mast standing up from the core, its wing pair turned flat; the rest along a boom off the
  // aft end of the spine, a wing pair each
  arrays = Math.min(8, arrays);      // (up to 8 Solar Arrays since v0.29.7: all of them drawn)
  // (the first pair on the boom clear of the core mast's flat wings: the boom runs bare that far when the aft side is short)
  // (on Skydock there is no mast on the core: every pair is on the boom off the sphere's aft side)
  const b0 = Math.min(left - 0.8 - 3.4, -BOOM_X0), boomN = VES ? arrays + 1 : arrays, boom = boomN > 1 ? (left - 0.8) - (b0 - (boomN - 2) * 4.6) + 1 : 0;
  return { mods: out, left, right, arrays, boom, ring: ringN, ringX, ringI, tunnel, upXs, depot, yard0: depot ? depot.x0 : right };
}
// a station's drawn extent along its spine: the end of the solar boom, to the docked capsule (past the depot, if any)
function stationEnds(L, n) { return [L.left - 0.8 - L.boom - 1, L.right + (n >= 2 ? 10 : 2)]; }
// (the freight pier past the aft end, when there are freighters, counts for what is on screen, not for the framing: a
// small station framed with its pier was left a speck in the middle)
export function pierExtra(v) { return v.kind === 'station' && v.body === HOME && sc_freight.length ? (pierLen() + 4) * STATION_VIS : 0; }
function stationReach(v) { return stationLen(v) + (v.body === HOME && sc_freight.length ? (pierLen() + 6) * STATION_VIS * 2 : 0); }
// a station's drawn extent along its spine, in layout units (ring edge or truss end, to the far end of the truss)
function stationSpan(v) { return stationEnds(stationLayout(v.station.modules), v.station.modules.length); }
// how far the middle of a station's drawing is from its core, in world units along the spine (for framing it)
export function stationMid(v) { const E = stationSpan(v); return (E[0] + E[1]) / 2 * STATION_VIS; }
export function stationLen(v) { const E = stationSpan(v); return (E[1] - E[0] + 6) * STATION_VIS; }
export function vesselSize(v) {
  if (v.kind === 'ship') return (partsHeight(v.parts) || 8) * VIS;
  if (v.kind === 'ark') return 955;
  if (v.kind === 'sat') return (PARTS[v.sat.part].comm ? 10 : PARTS[v.sat.part].sci > 1 ? 8 : 5.5) * SAT_SCALE;
  if (v.kind === 'station') { const E = stationSpan(v); return Math.max(30, E[1] - E[0] + 8) * 0.55 * STATION_VIS; }
  if (v.kind === 'outpost') {
    if (v.mode === 'rails') return 30 + (v.base ? v.base.modules.length : 1) * 5;
    const E = baseExtent(v), pop = (v.base && v.base.pop) || 0;
    return Math.max(30, (E.right - E.left + 14 + (pop > 40 ? 30 : 0)) * 0.5);
  }
  return 10;
}
const lwk = (k, v) => Math.max(0.4, v * k);
function drawModule(ctx, m, k, sel, t, seed) {
  if (STORE_MODS.has(m) && A2.storeModule(ctx, m, k, t, sel, seed, vesselNight, MOD[m])) return;
  if (legacyArt || !A2.stationModule(ctx, m, k, t, sel, seed, vesselNight)) A.stationModule(ctx, m, k, t, sel, seed);
}
// a girder between two points (screen px): two chords with a zig-zag web between them, w px wide
function girder(ctx, x0, y0, x1, y1, w, col, web) {
  const L = Math.hypot(x1 - x0, y1 - y0); if (L < 1) return;
  const ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy * w / 2, ny = ux * w / 2;
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.5, w * 0.18); ctx.beginPath();
  ctx.moveTo(x0 + nx, y0 + ny); ctx.lineTo(x1 + nx, y1 + ny); ctx.moveTo(x0 - nx, y0 - ny); ctx.lineTo(x1 - nx, y1 - ny); ctx.stroke();
  if (w < 2) return;
  ctx.strokeStyle = web; ctx.lineWidth = Math.max(0.4, w * 0.09); ctx.beginPath();
  for (let d = 0, up = 1; d < L - 0.5; d += w * 1.1, up = -up) { const d2 = Math.min(L, d + w * 1.1); ctx.moveTo(x0 + ux * d + nx * up, y0 + uy * d + ny * up); ctx.lineTo(x0 + ux * d2 - nx * up, y0 + uy * d2 - ny * up); }
  ctx.stroke();
}
// a roll-out solar wing: mast, two long blankets of cells with a pale edge, seen face-on as it tracks the sun
function solarWing(ctx, x, y0, len, w, k, dir) {
  ctx.fillStyle = '#8a8f96'; ctx.fillRect(x - k * 0.12, y0, k * 0.24, dir * len * k);
  for (const sd of [-1, 1]) {
    const x0 = sd < 0 ? x - (w + 0.15) * k : x + 0.15 * k, ya = dir > 0 ? y0 + 0.8 * k : y0 - len * k;
    A.solarBlanket(ctx, x0, ya, w * k, (len - 0.8) * k, k);
  }
  ctx.fillStyle = '#b9b3a2'; ctx.fillRect(x - (w + 0.15) * k, y0 + dir * len * k - (dir > 0 ? Math.max(0.5, k * 0.25) : 0), (2 * w + 0.3) * k, Math.max(0.5, k * 0.25));
}
// stations are drawn at 0.62 of their nominal size, so a module matches the rocket payload that brought it up
export const STATION_VIS = 0.62;
// a module that has just been docked: it slides out of the rocket and thrusts its way over to its berth
const arrivals = new Map();
export function moduleArrival(st, idx, ox, oy, heading) { arrivals.set(st.id, { idx, born: performance.now(), ox, oy, heading }); }
const ARRIVE_S = 7;
export function drawStation(ctx, v, k, t, selIdx, hits, sx, sy, ang) {
  k *= STATION_VIS;
  drawStation0(ctx, v, k, t, selIdx, hits, sx, sy, ang);
  if (v.body !== HOME || !sc_freight.length) return;
  freightPier(ctx, v, k, t);
}
// the freight and fuel pier at Station Alpha's aft end, carrying on from the tip of the solar boom: a truss with berths
// above and below it, where the colony freighters dock to unload into the hold and take on propellant from the depot. While one is
// berthed its cargo rides the pier's rail into the station and fuel pulses down the hose into it; floodlights, berth
// lights and a tug or two working the traffic make it read as the busy hub it is (it was freighters floating off the
// station's ends)
const PIER_BERTHS = 4, PIER_STEP = 9;
function pierX(L, n) { return stationEnds(L, n)[0]; }      // (it carries on from the tip of the aft solar boom, outward)
function pierLen() { return 8 + Math.ceil(PIER_BERTHS / 2) * PIER_STEP; }
function freightPier(ctx, v, k, t) {
  const L = stationLayout(v.station.modules), nf = Math.max(0, Math.min(1, vesselNight)), lit = nf > 0.35;
  // (drawn outward from the boom tip: mirrored, so the pier's own drawing runs from 0 out to its length)
  // (the structure and the freighters go to the night as the station does; its lights don't)
  const draw = (g, pass) => { g.save(); g.translate(pierX(L, v.station.modules.length) * k, 0); g.scale(-1, 1); try { pierBody(g, 0, pierLen(), k, t, lit, pass); } finally { g.restore(); } };
  darkened(ctx, Math.min(0.9, nf * 1.15), g => draw(g, 'body'), '20,28,46');
  draw(ctx, 'lights');
}
function pierBody(ctx, x0, x1, k, t, lit, pass) {
  const body = pass === 'body';
  if (!body) return pierLights(ctx, x0, x1, k, t, lit);
  // the pier: a box truss along the station's axis, a pressurised walkway on top of it, a beacon at the tip
  girder(ctx, x0 * k, 0, x1 * k, 0, lwk(k, 2), '#8d929a', '#6a6f77');
  ctx.fillStyle = '#c9c5ba'; ctx.fillRect(x0 * k, -1.35 * k, (x1 - x0) * k, 0.5 * k);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = x0 + 2; x < x1; x += 2.2) ctx.fillRect(x * k, -1.35 * k, lwk(k, 0.08), 0.5 * k);
  ctx.fillStyle = '#5c6067'; ctx.fillRect((x0 - 0.4) * k, -1.6 * k, 0.8 * k, 3.2 * k); ctx.fillRect((x1 - 0.4) * k, -1.6 * k, 0.8 * k, 3.2 * k);
  // the cargo rail along the pier's underside, and the depot's fuel main along its top
  ctx.fillStyle = '#4a4f57'; ctx.fillRect(x0 * k, 1.05 * k, (x1 - x0) * k, lwk(k, 0.22));
  ctx.fillStyle = '#b07a2e'; ctx.fillRect(x0 * k, -0.95 * k, (x1 - x0) * k, lwk(k, 0.18));
  if (k * 0.7 > 5) { ctx.save(); ctx.translate((x0 + x1) / 2 * k, -1.1 * k); ctx.scale(-1, 1); ctx.font = `600 ${Math.round(k * 0.7)}px 'GF Display','Barlow Condensed',sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(46,48,54,0.8)'; ctx.fillText('FREIGHT · FUEL', 0, 0); ctx.restore(); }
  // a tug or two shuttling along the pier (the traffic never quite stops)
  for (let j = 0; j < 2; j++) { const u = ((t * 0.035 + j * 0.5) % 1), f = u < 0.5 ? u * 2 : 2 - u * 2, e = f * f * (3 - 2 * f);
    K.tug(ctx, x0 + 2 + e * (x1 - x0 - 4), (j ? -5.2 : 5.2), k, 0, 0.8); }
  // berths: a clamp arm up and down from the pier at each, lit when free at night
  const here = sc_freight.filter(x => x.r.ph === 'station');
  for (let b = 0; b < PIER_BERTHS; b++) {
    const bx = x0 + 8 + Math.floor(b / 2) * PIER_STEP, s = b % 2 ? -1 : 1;
    ctx.fillStyle = '#7d828a'; ctx.fillRect((bx - 0.35) * k, Math.min(s * 1.1, s * 2.4) * k, 0.7 * k, 1.3 * k);
    ctx.fillStyle = '#5c6067'; ctx.fillRect((bx - 0.9) * k, (s * 2.4 - 0.2) * k, 1.8 * k, 0.4 * k);
  }
  // the freighters: fly in from out of the dark, turn nose-in on their RCS, glide the last stretch to a berth, hold
  // while they unload and fuel up, back off, turn away and burn out again (they used to pop in a few metres off the
  // berth and vanish the same way)
  here.slice(0, PIER_BERTHS).forEach((x, b) => {
    const fk = k * VIS * 0.95, H = LA.freighterHeight() * fk, r = x.r, W2 = LA.FREIGHTER.w * fk / 2;
    const u = r.e - (r.D / 2 - r.dock), U = 2 * r.dock, tA = Math.min(7, r.dock * 0.3), tS = Math.min(6, r.dock * 0.3);
    const bx = x0 + 8 + Math.floor(b / 2) * PIER_STEP, s = b % 2 ? -1 : 1, thB = s > 0 ? 0 : Math.PI;
    const cen = dd => [bx * k, s * ((2.6 + dd) * k + H / 2)];
    // the curve in: from well out along the pier and away from it, round to the start of the straight run in
    const P1 = cen(6), P0 = [P1[0] + 46 * k, P1[1] + s * 40 * k], C = [P1[0] + 4 * k, P1[1] + s * 22 * k];
    const bez = f => [(1 - f) * (1 - f) * P0[0] + 2 * (1 - f) * f * C[0] + f * f * P1[0], (1 - f) * (1 - f) * P0[1] + 2 * (1 - f) * f * C[1] + f * f * P1[1]];
    const vel = f => [2 * (1 - f) * (C[0] - P0[0]) + 2 * f * (P1[0] - C[0]), 2 * (1 - f) * (C[1] - P0[1]) + 2 * f * (P1[1] - C[1])];
    const hd = v2 => Math.atan2(v2[0], -v2[1]);                                    // (0: nose up the screen)
    const turn = (a0, a1, f) => a0 + O.wrapPi(a1 - a0) * f;
    let d = 0, cx, cy, th = thB, fire = 0, rcs = 0, al = 1;
    if (u < tA) { const f = Math.max(0, u / tA), fe = 1 - (1 - f) * (1 - f), w = smooth(0.45, 0.9, f); [cx, cy] = bez(fe); th = turn(hd(vel(fe)), thB, w); fire = f < 0.35 ? 1 : 0; rcs = w > 0.02 && w < 0.98 ? 1 : 0; al = Math.min(1, f / 0.15); d = 6; }
    else if (u > U - tA) { const f = Math.min(1, (u - (U - tA)) / tA), fe = f * f, w = smooth(0.05, 0.45, f); [cx, cy] = bez(1 - fe); const vv = vel(1 - fe); th = turn(thB, hd([-vv[0], -vv[1]]), w); fire = f > 0.45 ? 1 : 0; rcs = w > 0.02 && w < 0.98 ? 1 : 0; al = Math.min(1, (1 - f) / 0.15); d = 6; }
    else { d = u < tA + tS ? 6 * (1 - (u - tA) / tS) : u > U - tA - tS ? 6 * (u - (U - tA - tS)) / tS : 0; [cx, cy] = cen(d); }
    ctx.save(); ctx.globalAlpha *= Math.max(0, al); ctx.translate(cx, cy); ctx.rotate(th); ctx.translate(0, H / 2);
    if (fire) drawPlume(ctx, LA.FREIGHTER.w * fk * 0.75, 0.8, 0, fk, LA.freighterHeight());
    LA.drawFreighter(ctx, fk, { legs: 0, throttle: fire, time: t });
    // RCS: short white puffs from the nose and tail quads while it turns
    if (rcs) for (const [qx, qy] of [[-W2, -H * 0.86], [W2, -H * 0.18]]) { const ph = (t * 6 + qx) % 1; ctx.fillStyle = `rgba(236,240,246,${0.55 * (1 - ph)})`; ctx.beginPath(); ctx.arc(qx + Math.sign(qx) * ph * W2 * 1.2, qy, Math.max(0.8, W2 * (0.25 + ph * 0.5)), 0, O.TAU); ctx.fill(); }
    ctx.restore();
    if (d > 0.05) return;
    // berthed: fuel pulses down the hose from the main into it, and its cargo rides the rail into the station
    const hx = bx + 0.75, hy0 = s > 0 ? -0.95 : -0.95, hy1 = s * 2.7;
    ctx.strokeStyle = 'rgba(176,122,46,0.9)'; ctx.lineWidth = lwk(k, 0.16); ctx.beginPath(); ctx.moveTo(hx * k, hy0 * k); ctx.lineTo(hx * k, hy1 * k); ctx.stroke();
    for (let q = 0; q < 2; q++) { const f = ((t * 0.12 + q * 0.5 + b * 0.21) % 1); K.pod(ctx, bx - f * (bx - x0 + 2), 1.85, k * 0.45, 0, Math.min(1, (1 - f) * 4, f * 6)); }
  });
}
// the pier's lights, drawn over its darkened structure: the tip beacon, a light at each berth (green and blinking when a
// freighter is in, warm when free at night), floodlights on the berthed ones at night, and the fuel pulsing down the hoses
function pierLights(ctx, x0, x1, k, t, lit) {
  beacon(ctx, (x1 + 0.6) * k, 0, t, 1.3);
  const here = sc_freight.filter(x => x.r.ph === 'station');
  for (let b = 0; b < PIER_BERTHS; b++) {
    const bx = x0 + 8 + Math.floor(b / 2) * PIER_STEP, s = b % 2 ? -1 : 1, occupied = b < here.length;
    if (lit || occupied) { const on = (t * 1.3 + b * 0.37) % 2 < 1.6; ctx.fillStyle = occupied ? (on ? 'rgba(120,230,150,0.95)' : 'rgba(60,120,80,0.8)') : 'rgba(255,214,140,0.8)'; ctx.fillRect((bx + 1.1) * k, (s * 2.3 - 0.15) * k, lwk(k, 0.3), lwk(k, 0.3)); }
    if (lit && occupied) { const g = ctx.createLinearGradient(0, s * 1.2 * k, 0, s * 12 * k); g.addColorStop(0, 'rgba(255,236,200,0.16)'); g.addColorStop(1, 'rgba(255,236,200,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((bx - 0.6) * k, s * 1.2 * k); ctx.lineTo((bx - 4.5) * k, s * 12 * k); ctx.lineTo((bx + 4.5) * k, s * 12 * k); ctx.lineTo((bx + 0.6) * k, s * 1.2 * k); ctx.fill(); }
  }
  here.slice(0, PIER_BERTHS).forEach((x, b) => {
    const r = x.r, u = r.e - (r.D / 2 - r.dock), d = Math.max(0, 6 - u) * 1.2 + Math.max(0, u - 2 * r.dock + 6) * 1.2; if (d > 0.05) return;
    const bx = x0 + 8 + Math.floor(b / 2) * PIER_STEP, s = b % 2 ? -1 : 1, hx = bx + 0.75, hy0 = -0.95, hy1 = s * 2.7;
    ctx.fillStyle = 'rgba(255,200,110,0.95)'; for (let q = 0; q < 3; q++) { const f = ((t * 0.9 + q / 3) % 1); ctx.fillRect((hx - 0.12) * k, (hy0 + (hy1 - hy0) * f - 0.12) * k, lwk(k, 0.24), lwk(k, 0.24)); }
  });
}
// a station growing: nothing pops in. When its layout changes the truss extends to its new length, new solar wings
// unfold, a new gravity ring is built (the hub drum goes up, then the ring is closed segment by segment, welded as it
// goes, with the robotic arm working at the hub), and the crew capsule at the forward port backs off on its thrusters
// to clear the way for an arriving module, waits for it to berth, then flies in and docks at the new end
const GROW = new Map();
function stationGrowth(v, T) {
  const now = performance.now(), ez = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  let s = GROW.get(v.id);
  if (!s) { s = { to: T, from: { tl: T.tl, tr: T.tr, left: T.left, y0: T.y0, rx0: T.rx0, rpx: T.rpx }, t0: -1e9, ringFrom: T.ring, ringT0: -1e9, arrFrom: T.arrays, arrT0: -1e9, capFrom: T.cap, capT0: -1e9 }; GROW.set(v.id, s); }
  const capAt = () => { const u = (now - s.capT0) / 1000, out = Math.max(s.capFrom, s.to.cap) + 8;
    if (u < 3.5) return [s.capFrom + (out - s.capFrom) * ez(u / 3.5), 1];
    if (u < 11) return [out, 0];
    if (u < 16) return [out + (s.to.cap - out) * ez((u - 11) / 5), 1];
    return [s.to.cap, 0]; };
  const lerp = (k, u) => s.from[k] + (s.to[k] - s.from[k]) * u;
  if (T.tl !== s.to.tl || T.tr !== s.to.tr || T.left !== s.to.left || T.y0 !== s.to.y0 || T.rx0 !== s.to.rx0 || T.rpx !== s.to.rpx || T.arrays !== s.to.arrays || T.ring !== s.to.ring || T.cap !== s.to.cap) {
    const p = ez((now - s.t0) / 8000), pb = ez((now - s.t0) / 3500);
    const c = { tl: lerp('tl', pb), tr: lerp('tr', p), left: lerp('left', pb), y0: lerp('y0', p), rx0: lerp('rx0', p), rpx: lerp('rpx', p) };
    // (a yard appearing for the first time has nothing to slide from)
    if (s.to.rx0 == null) { c.rx0 = T.rx0; c.rpx = T.rpx; }
    if (T.ring > s.to.ring) { s.ringFrom = s.to.ring; s.ringT0 = now; }
    if (T.arrays > s.to.arrays) { s.arrFrom = s.to.arrays; s.arrT0 = now; }
    if (T.cap !== s.to.cap) { s.capFrom = capAt()[0]; s.capT0 = now; }
    s.from = c; s.to = T; s.t0 = now;
  }
  // (the solar boom moves out to a new aft end quickly, before the module bound there arrives)
  const p = ez((now - s.t0) / 8000), pb = ez((now - s.t0) / 3500), rb = Math.max(0, Math.min(1, (now - s.ringT0) / 24000)), [cap, capMove] = capAt();
  // (the depot slides out when the spine grows forward under it)
  return { tl: lerp('tl', pb), tr: lerp('tr', p), left: lerp('left', pb), y0: lerp('y0', p), rx0: lerp('rx0', p), rpx: lerp('rpx', p),
    ringFrom: s.ringFrom, ringDrum: s.ringFrom === 0 && T.ring ? ez(rb / 0.18) : 1, ringPart: Math.max(0, Math.min(1, (rb - 0.18) / 0.82)), building: rb < 1,
    wingFrom: s.arrFrom, wingU: ez((now - s.arrT0 - 3000) / 6000), cap, capMove };
}
// the Ark's tenders at the station depot: each lives in its own Construction Dock, an open hangar bay in the depot
// sphere (one tender per dock). It sits deep in the floodlit bay while a cassette is loaded, backs out of it (growing as
// it comes toward us), turns and burns away toward the Ark; coming home it flies up to the bay's mouth and sinks back in.
// (They used to hang on a truss rack under the sphere; the report asked for the docks to be hangars they fly in and out
// of.) h.u: 0..1 through the round trip. docks: the dock bays' centres in px, with their sphere coordinates
const TKIND = { he3: 'he3t', fuel: 'fuel', sleepers: 'cryo' };
const T_IN = 0.27;                                        // (a tender's size inside its bay: deep in the hangar)
function depotTenders(ctx, Xp, k, t, A, nc, docks) {     // (Xp: the depot's centre in px; k: px per depot unit)
  const X = Xp / k;
  const R = DEPOT_R, cr = 4, ease = f => f * f * (3 - 2 * f), seg = (u, a, b) => Math.max(0, Math.min(1, (u - a) / (b - a)));
  // a tender's berth: its dock bay's centre (a spare tender with no dock of its own waits off the sphere's lower edge)
  const bay = i => docks[i] ? [docks[i].x / k, docks[i].y / k] : [X - 6 + i * 7, R + 7];
  const mouth = i => { const [x, y] = bay(i), dx = x - X, dy = y, l = Math.hypot(dx, dy) || 1; return [x + dx / l * 5, y + dy / l * 5]; };       // (just out in front of the bay)
  const away = [X + 150, 110];
  const list = (A.haul || []).map((h, i) => ({ h, i }));
  const total = list.length + (A.parked || 0);
  const draw = (i, p, s, kind, o, ang = 0, flip = false, inBay = false) => {
    ctx.save();
    if (inBay && docks[i]) {      // (inside the bay: clipped to its mouth, foreshortened as the sphere turns it, in the bay's warm light)
      const d = docks[i], rot = Math.atan2(d.y, d.x - Xp), z = Math.max(0.35, d.z || 1), rr = R * 0.16 * k;
      ctx.beginPath(); ctx.ellipse(d.x, d.y, rr * z, rr, rot, 0, 7); ctx.clip();
    }
    ctx.globalAlpha *= o.a == null ? 1 : o.a; ctx.translate(p[0] * k, p[1] * k); if (flip) ctx.scale(-1, 1); ctx.rotate(ang); ctx.scale(s, s);
    drawTender(ctx, cr * k, kind, t + i, { burn: o.burn || 0, cas: o.cas == null ? 1 : o.cas, nc });
    ctx.restore();
    if (inBay && docks[i]) { const d = docks[i], g = ctx.createRadialGradient(d.x, d.y - R * 0.05 * k, 0, d.x, d.y, R * 0.17 * k); g.addColorStop(0, 'rgba(255,206,140,0.16)'); g.addColorStop(1, 'rgba(20,22,28,0.35)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d.x, d.y, R * 0.17 * k, 0, 7); ctx.fill(); }
  };
  for (let i = list.length; i < total; i++) draw(i, bay(i), T_IN, null, {}, 0, false, true);
  for (const { h, i } of list) {
    const u = h.u, b = bay(i), m = mouth(i), kind = TKIND[h.k];
    if (u < 0.08) draw(i, b, T_IN, kind, { cas: ease(seg(u, 0.01, 0.07)) }, 0, false, true);                    // loading in the bay
    else if (u < 0.12) { const e = ease(seg(u, 0.08, 0.12)); draw(i, [b[0] + (m[0] - b[0]) * e, b[1] + (m[1] - b[1]) * e], T_IN + (0.62 - T_IN) * e, kind, {}, 0, false, e < 0.35); }      // backing out of it
    else if (u < 0.22) { const e = ease(seg(u, 0.12, 0.22)); draw(i, [m[0] + (away[0] - m[0]) * e * e, m[1] + (away[1] - m[1]) * e * e], 0.62 + 0.38 * e, kind, { burn: e, a: 1 - seg(u, 0.18, 0.22) }, Math.atan2(away[1] - m[1], away[0] - m[0]) * Math.min(1, e * 2)); }
    else if (u < 0.78) continue;
    else if (u < 0.92) { const e = ease(seg(u, 0.78, 0.92)), flip = e < 0.85; draw(i, [away[0] + (m[0] - away[0]) * e, away[1] + (m[1] - away[1]) * e], 1 - 0.38 * e, null, { burn: 1 - e, a: seg(u, 0.78, 0.81) }, flip ? Math.atan2(m[1] - away[1], away[0] - m[0]) * (1 - e) : 0, flip); }
    else if (u < 0.97) { const e = ease(seg(u, 0.92, 0.97)); draw(i, [m[0] + (b[0] - m[0]) * e, m[1] + (b[1] - m[1]) * e], 0.62 + (T_IN - 0.62) * e, null, {}, 0, false, e > 0.65); }   // sinking back into the bay
    else draw(i, b, T_IN, null, {}, 0, false, true);
  }
}
// Skydock: a wheel round its glass hub, turning slowly, the modules on its spokes (Mike's pick, 27 Dec 2026). The rim is a
// bare frame until a Gravity Ring is built; then it is a pressurised tube with lit windows (it is the station's ring)
// Skydock's frame from the original Vesper art (Mike's pick, 27 Dec 2026): the lattice spine running past both ends, the
// tank clusters on struts above and below the core, and the gold building hoops of the yard at the far ends, more of them
// as the station grows. Drawn behind the modules and the wheel.
function skyFrame(ctx, L, k, t, nf) {
  const NA = [20, 28, 46], nc = (c, a = 1) => `rgba(${c.map((x, j) => Math.round(x + (NA[j] - x) * nf)).join(',')},${a})`;
  const x0 = (L.left - 10) * k, x1 = (L.right + 10) * k, hh = 1.6 * k, span = L.right - L.left;
  // the spine: two chords and a zigzag web
  ctx.strokeStyle = nc([150, 154, 162]); ctx.lineWidth = lwk(k, 0.35); ctx.beginPath();
  ctx.moveTo(x0, -hh); ctx.lineTo(x1, -hh); ctx.moveTo(x0, hh); ctx.lineTo(x1, hh);
  for (let x = x0, i = 0; x < x1; x += 3.2 * k, i++) { ctx.moveTo(x, i % 2 ? -hh : hh); ctx.lineTo(x + 3.2 * k, i % 2 ? hh : -hh); }
  ctx.stroke();
  for (const xe of [x0, x1]) { ctx.fillStyle = nc([200, 198, 190]); ctx.fillRect(xe - 0.5 * k, -hh * 1.6, 1 * k, hh * 3.2); ctx.fillStyle = '#f06a2c'; ctx.fillRect(xe - 0.5 * k, -hh * 1.6, 1 * k, 0.4 * k); }
  // tank clusters above and below the core, on struts (once the station has grown past its first modules)
  if (span > 30) for (const sgn of [-1, 1]) for (let i = 0; i < 3; i++) {
    const tx = (-9 + i * 9) * k, ty = sgn * 13 * k, r = 2.6 * k;
    ctx.strokeStyle = nc([120, 124, 132]); ctx.lineWidth = lwk(k, 0.4); ctx.beginPath(); ctx.moveTo(tx, sgn * 2 * k); ctx.lineTo(tx, ty - sgn * r); ctx.stroke();
    const g = ctx.createRadialGradient(tx - r * 0.35, ty - r * 0.35, r * 0.1, tx, ty, r); g.addColorStop(0, nc([250, 248, 242])); g.addColorStop(1, nc([150, 148, 142]));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, r, 0, O.TAU); ctx.fill(); ctx.fillStyle = '#f06a2c'; ctx.fillRect(tx - r, ty - 0.15 * k, 2 * r, 0.3 * k);
  }
  // the yard's building hoops: gold rings seen nearly edge-on, at the ends of the spine
  const hoops = span > 90 ? [L.left - 6, L.left + span * 0.22, L.right - span * 0.22, L.right + 6] : span > 45 ? [L.left - 6, L.right + 6] : [];
  for (const hx of hoops) { const ry = Math.min(40, Math.max(20, span * 0.22)) * k;
    ctx.strokeStyle = nc([214, 168, 70]); ctx.lineWidth = lwk(k, 0.7); ctx.beginPath(); ctx.ellipse(hx * k, 0, Math.max(1, 2.4 * k), ry, 0, 0, O.TAU); ctx.stroke();
    ctx.strokeStyle = nc([150, 112, 40], 0.8); ctx.lineWidth = lwk(k, 0.3); ctx.beginPath(); ctx.ellipse(hx * k - 0.6 * k, 0, Math.max(1, 2.4 * k), ry * 0.97, 0, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = nc([170, 150, 110], 0.7); ctx.lineWidth = lwk(k, 0.25); ctx.beginPath(); ctx.moveTo(hx * k, -ry); ctx.lineTo(hx * k, -hh); ctx.moveTo(hx * k, ry); ctx.lineTo(hx * k, hh); ctx.stroke();
  }
}
function skyWheel(ctx, L, k, t, nf) {
  const R = Math.min(44, Math.max(-L.left, L.depot ? L.depot.x0 : L.right, 16) + 3), Ry = R * 0.9,      // (round the spine, not out to the depot sphere)
    spin = t * 0.03, press = L.ring > 0, NA = [20, 28, 46];
  const nc = (c, a = 1) => `rgba(${c.map((x, j) => Math.round(x + (NA[j] - x) * nf)).join(',')},${a})`;
  for (let i = 0; i < 6; i++) { const a = spin + i * O.TAU / 6, x = Math.cos(a) * R * k, y = Math.sin(a) * Ry * k;
    girder(ctx, Math.cos(a) * 2.4 * k, Math.sin(a) * 2.2 * k, x, y, lwk(k, 0.9), nc([170, 172, 178]), nc([120, 124, 132])); }
  const tw = press ? 2.8 : 1.0;
  ctx.strokeStyle = nc(press ? [226, 222, 210] : [170, 172, 178]); ctx.lineWidth = lwk(k, tw); ctx.beginPath(); ctx.ellipse(0, 0, R * k, Ry * k, 0, 0, O.TAU); ctx.stroke();
  ctx.strokeStyle = nc([120, 116, 108], 0.5); ctx.lineWidth = lwk(k, tw * 0.3); ctx.beginPath(); ctx.ellipse(0, 0, (R - tw * 0.3) * k, (Ry - tw * 0.3) * k, 0, 0, O.TAU); ctx.stroke();
  for (let i = 0; i < 48; i++) { const a = spin + i * O.TAU / 48, x = Math.cos(a) * R * k, y = Math.sin(a) * Ry * k;
    if (press && i % 2) { ctx.fillStyle = `rgba(255,214,150,${0.55 + 0.4 * nf})`; ctx.fillRect(x - lwk(k, 0.3), y - lwk(k, 0.3), lwk(k, 0.6), lwk(k, 0.6)); }
    else if (i % 4 === 0) { ctx.fillStyle = nc([90, 92, 98]); ctx.fillRect(x - lwk(k, 0.4), y - lwk(k, 0.4), lwk(k, 0.8), lwk(k, 0.8)); } }
  if (press) { ctx.strokeStyle = 'rgba(201,162,78,0.7)'; ctx.lineWidth = lwk(k, 0.35); ctx.beginPath(); ctx.ellipse(0, 0, (R + tw * 0.45) * k, (Ry + tw * 0.45) * k, 0, 0, O.TAU); ctx.stroke(); }
}
function drawStation0(ctx, v, k, t, selIdx, hits, sx, sy, ang) {
  const L = stationLayout(v.station.modules), mods = v.station.modules;
  const ty = -MOD.core.D / 2 - 5.5;
  // a station just released from its rocket unfolds: the truss extends from the core, then the wings and radiators
  const uf = v._born ? Math.max(0, Math.min(1, (performance.now() - v._born - 1500) / 10000)) : 1, ez = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const uT = ez(uf / 0.45), uW = ez((uf - 0.4) / 0.45), uR = ez((uf - 0.7) / 0.3);
  // ring geometry: a pressurised tube a crew can walk through (about as thick as a module) on a radius big enough
  // for spin gravity, seen nearly edge-on
  const TUBE = 3.2, ringR = L.ring ? 30 + (L.ring - 1) * 4.2 : 0, ringRx = L.ring ? 3.4 + (L.ring - 1) * 0.6 : 0;
  const [tlT, trT] = stationEnds(L, mods.length);
  // (the capsule docks at the forward port: past the ring's plane when the ring's hub is the last thing there)
  const capX = L.ring && L.ringX + RING_HUB / 2 >= L.right - 0.01 ? L.right + 1.4 : L.right;
  const grow = stationGrowth(v, { tl: tlT, tr: trT, left: L.left, y0: L.yard0, rx0: null, rpx: null, arrays: L.arrays, ring: L.ring, cap: capX });
  const yardOff = grow.y0 - L.yard0;
  if (Math.abs(yardOff) > 1e-3) for (const p of L.mods) if (p.depot) p.x += yardOff;       // (L is this frame's own)
  const tl = grow.tl * uT, tr = grow.tr * uT;
  // (the band either side of the ring's plane that nothing reaches into)
  const ringLo = L.ring ? L.ringX - ringRx - TUBE / 2 - 1 : 1e9, ringHi = L.ring ? L.ringX + ringRx + TUBE / 2 + 1 : -1e9;
  // gravity ring on its hub: the ring (a pressurised tube with windows) turns about the station's long axis, on spokes
  // from a spun drum between two bearing collars. Seen nearly edge-on; it stays inside the truss's reach
  const rX = (L.ringX || 0) * k, spinA = t * 0.12;
  // (its colours go to the night like the modules' hulls do: it used to stay fully lit in the planet's shadow while the
  // rest of the station went dark; the sunlit highlight goes altogether)
  const nf = Math.max(0, Math.min(1, vesselNight)) * 0.82, NA = [20, 28, 46];
  // the parts drawn in fixed colours (the ring's hub drum and collars, the truss and its pylons, the robotic arm) are
  // dimmed as a whole in the planet's shadow, as the crew capsule is (the hub stayed lit at night)
  // (through a darkened layer, not ctx.filter: see darkened. The parts' drawing uses this function's ctx, so it is
  // pointed at the layer while they draw)
  const dimmed = fn => { if (nf <= 0.01) return fn(); const c0 = ctx; darkened(c0, nf * 0.9, g => { ctx = g; try { fn(); } finally { ctx = c0; } }, '20,28,46'); };
  const nc = (c, a = 1) => `rgba(${c.map((x, j) => Math.round(x + (NA[j] - x) * nf)).join(',')},${a})`;
  const ring = (front) => {
    if (!L.ring) return;
    for (let q = 0; q < L.ring; q++) {
      const ry = ringR + q * 4.2 - (L.ring - 1) * 4.2, rx = ringRx - (L.ring - 1 - q) * 0.6, a0 = front ? 0 : Math.PI, tube = TUBE;
      // (a ring being built is drawn up to the segment placed so far, going round from the top)
      const part = q >= grow.ringFrom ? grow.ringPart : 1; if (part <= 0) continue;
      const thMax = -Math.PI / 2 + part * O.TAU, aS = a0 - Math.PI / 2, aE = Math.min(a0 + Math.PI / 2, thMax);
      if (aE <= aS) continue;
      // the tube, shaded as a solid cylinder: its body, a darker band along the inner side (facing the hub, out of the
      // light), and a lit band along the outer side; the far half is in the shade of the near one
      const arc = (dy, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = lwk(k, w); ctx.beginPath(); ctx.ellipse(rX, 0, rx * k, Math.max(0.1, ry + dy) * k, 0, aS, aE); ctx.stroke(); };
      // spokes: four girders from the drum's surface to the rim, turning with the ring, drawn before the tube so the tube
      // always covers their ends (no girder ever shows over the ring), with a shade that blends with the angle so
      // nothing flips as a girder swings through edge-on
      const spokes = () => { if (part >= 1) for (let sp = 0; sp < 4; sp++) { const a = spinA + sp * O.TAU / 4, c = Math.cos(a); if ((c >= 0) !== front) continue;
        const hR = MOD.core.D * 0.41, hx = rX + c * 0.9 * k, hy = Math.sin(a) * hR * k, ex = rX + c * rx * 0.97 * k, ey = Math.sin(a) * (ry - tube * 0.5) * k;
        const f = Math.min(1, Math.max(0, (c + 0.35) / 0.7)), sm = f * f * (3 - 2 * f), m2 = (A, B) => nc(A.map((v, j) => Math.round(v + (B[j] - v) * sm)));
        girder(ctx, hx, hy, ex, ey, lwk(k, 1.1), m2([90, 95, 102], [163, 169, 178]), m2([67, 71, 77], [123, 129, 138])); } };
      spokes();
      arc(0, tube, front ? nc([212, 207, 194]) : nc([95, 92, 85]));
      arc(-tube * 0.3, tube * 0.4, front ? 'rgba(60,58,54,0.42)' : 'rgba(20,20,22,0.45)');
      arc(-tube * 0.44, tube * 0.12, 'rgba(10,10,12,0.35)');
      if (nf < 0.75) arc(tube * 0.24, tube * 0.26, front ? nc([246, 243, 234], 0.75 * (1 - nf / 0.75)) : nc([150, 146, 136], 0.35 * (1 - nf / 0.75)));
      // the end being welded: a bright flicker and sparks where the next segment goes on
      if (part < 1 && thMax >= aS && thMax <= a0 + Math.PI / 2) {
        const wx = rX + Math.cos(thMax) * rx * k, wy = Math.sin(thMax) * ry * k, fl = 0.5 + 0.5 * Math.sin(t * 37);
        const g = ctx.createRadialGradient(wx, wy, 0, wx, wy, lwk(k, 2.2)); g.addColorStop(0, `rgba(255,236,200,${0.85 * fl})`); g.addColorStop(1, 'rgba(255,170,90,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(wx, wy, lwk(k, 2.2), 0, O.TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,214,120,0.95)'; for (let q2 = 0; q2 < 5; q2++) { const a = hash(Math.floor(t * 14) * 7 + q2) * O.TAU, r = (0.4 + hash(Math.floor(t * 14) * 3 + q2) * 1.4) * k; ctx.fillRect(wx + Math.cos(a) * r, wy + Math.sin(a) * r, lwk(k, 0.12), lwk(k, 0.12)); }
      }
      // spokes: four girders from the drum's surface to the rim, turning with the ring; the far ones go with the far
      // half (behind the drum), the near ones with the near half, so each passes behind and then in front of the drum
      if (front && part >= 1) {
        // segment joints and lit windows along the visible half, moving round with the spin
        for (let sg = 0; sg < 24; sg++) { const a = spinA + sg * O.TAU / 24, c = Math.cos(a); if (c < 0.1) continue;
          const x = rX + c * rx * k, y = Math.sin(a) * ry * k;
          ctx.fillStyle = 'rgba(40,42,46,0.6)'; ctx.fillRect(x - lwk(k, 0.38), y - lwk(k, 0.05), lwk(k, 0.76), lwk(k, 0.1));
          if (sg % 2) { ctx.fillStyle = 'rgba(242,194,122,0.85)'; ctx.fillRect(x - lwk(k, 0.12), y + lwk(k, 0.12), lwk(k, 0.24), lwk(k, 0.18)); } }
      }
    }
  };
  // the hub: two fixed bearing collars and the spun drum between them (its panel lines slide past as it turns)
  const hub = () => {
    if (!L.ring) return;
    const gw = grow.ringDrum, w = RING_HUB * k * gw, x0 = (L.ringX - RING_HUB / 2) * k, D = MOD.core.D * 0.82 * k;
    if (gw <= 0.01) return;
    cyl(ctx, x0, -D / 2, w, D, [196, 194, 188]);
    ctx.save(); ctx.beginPath(); ctx.rect(x0, -D / 2, w, D); ctx.clip();
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < 8; i++) { const yy = ((Math.sin(spinA + i * O.TAU / 8) + 1) / 2) * D - D / 2; ctx.fillRect(x0 + 0.9 * k, yy - lwk(k, 0.04), w - 1.8 * k, lwk(k, 0.08)); }
    ctx.restore();
    if (selIdx === L.ringI) { ctx.strokeStyle = '#f06a2c'; ctx.lineWidth = 1.5; ctx.strokeRect(x0 - 3, -MOD.core.D * 0.5 * k - 3, w + 6, MOD.core.D * k + 6); }
    for (const cx of [x0, x0 + w - 0.8 * k]) { cyl(ctx, cx, -MOD.core.D * 0.5 * k, 0.8 * k, MOD.core.D * k, [92, 98, 106]); ctx.fillStyle = '#f06a2c'; ctx.fillRect(cx + 0.3 * k, -MOD.core.D * 0.5 * k, lwk(k, 0.15), MOD.core.D * k); }
    // where the spokes meet the drum, and either side of the ring's plane, the drum sits in the ring's shade
    { const g = ctx.createLinearGradient(rX - 2.4 * k, 0, rX + 2.4 * k, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(rX - 2.4 * k, -D / 2, 4.8 * k, D); }
  };
  ring(false);
  // Skydock: the armoured glass sphere with the hangar in it, in place of a core module (skydock.js). It fills in as the
  // station grows: a frame, then armour, glass, the hangar floor, the ship, the galleries, the pods and fins
  if (VES && VSKY) { const n = mods.filter(m => m !== 'array').length; VSKY.draw(ctx, SKY_R * k * (0.6 + 0.4 * uT), Math.max(0, Math.min(1, (n - 1) / 12)), Math.max(0, Math.min(1, vesselNight)), t); }
  dimmed(hub);
  // no truss: the station is its modules. Solar Array modules: the first on a lattice mast standing up from the core,
  // its wing pair turned flat across the top; the rest a wing pair each along a boom off the spine's aft end, with a
  // radiator standing up between each pair and the one before. Radiators also stand at the ends of the tall towers
  const cr = MOD.core.D / 2, nA = L.arrays, gl = grow.left, arrI = mods.reduce((a, m, i) => (m === 'array' && a.length < 6 ? a.push(i) : 0, a), []);
  const boomG = (x0, y0, x1, y1) => girder(ctx, x0 * k, y0 * k, x1 * k, y1 * k, lwk(k, 0.9), '#969ca4', '#6e747c');
  const uWi = i => (i >= grow.wingFrom ? uW * grow.wingU : uW);            // (a newly docked array unfolds)
  const selBox = (x, y, w, h) => { ctx.strokeStyle = '#f06a2c'; ctx.lineWidth = 1.5; ctx.strokeRect(x * k - 3, y * k - 3, w * k + 6, h * k + 6); };
  // a ring docked before there were two modules forward of the core rides out on a connecting tunnel
  if (L.tunnel && grow.ringDrum > 0.02) dimmed(() => { const [a, b] = L.tunnel, D = 2.6;
    cyl(ctx, a * k, -D / 2 * k, (b - a) * k, D * k, [200, 198, 190]);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (let x = a + 2; x < b - 1; x += 3) ctx.fillRect(x * k - lwk(k, 0.06), -D / 2 * k, lwk(k, 0.12), D * k);
    ctx.fillStyle = '#5d636b'; for (const x of [a, b - 0.5]) ctx.fillRect(x * k, -(D / 2 + 0.3) * k, 0.5 * k, (D + 0.6) * k); });
  // the core's mast
  if (nA >= 1 && !VES) {
    const mt = -cr - 7 * uT, u = uWi(0);
    dimmed(() => { boomG(0, -cr, 0, mt); ctx.fillStyle = '#4a4f57'; ctx.fillRect(-0.8 * k, (mt - 0.6) * k, 1.6 * k, 1.4 * k); });
    if (u > 0.02) for (const sd of [-1, 1]) { ctx.save(); ctx.translate(0, (mt + 0.1) * k); ctx.rotate(sd * Math.PI / 2); solarWing(ctx, 0, 0.6 * k, 11 * u, 1.9, k, 1); ctx.restore(); }
    if (selIdx === arrI[0]) selBox(-12, mt - 1.2, 24, 2.6);
    if (hits) { const c = Math.cos(ang), s = Math.sin(ang), lx = 0, ly = (mt + 0.1) * k; hits.push({ type: 'module', id: v.id, idx: arrI[0], sx: sx + lx * c - ly * s, sy: sy + lx * s + ly * c, r: Math.max(10, 5 * k) }); }
  }
  // the aft boom
  if (nA >= (VES ? 1 : 2)) {
    const x0 = gl - 0.8, x1 = x0 - L.boom, jo = VES ? 1 : 0;      // (jo: on Skydock the boom's pairs start with the first array)
    // (the boom and every rotary joint on it in one darkened pass)
    dimmed(() => { boomG(x0 + 0.4, 0, x0 + (x1 - x0) * uT, 0); ctx.fillStyle = '#5d636b'; ctx.fillRect((x0 - 0.2) * k, -1.1 * k, 0.8 * k, 2.2 * k);
      ctx.fillStyle = '#4a4f57'; for (let j = 1 - jo; j < nA; j++) ctx.fillRect((boomPair(gl, j + jo) - 0.8) * k, -0.9 * k, 1.6 * k, 1.8 * k); });
    for (let j = 1 - jo; j < nA; j++) {
      const bx = boomPair(gl, j + jo), u = uWi(j);
      // a radiator standing up between this pair and the boom's root or the pair before
      // (no radiator between the wing pairs any more: it overlapped the wings, and a player couldn't tell what it was)
      if (u > 0.02) { solarWing(ctx, bx * k, -0.9 * k, 13 * u, 2.1, k, -1); solarWing(ctx, bx * k, 0.9 * k, 13 * u, 2.1, k, 1); }
      if (selIdx === arrI[j]) selBox(bx - 1.3, -14.2, 2.6, 28.4);
      if (hits) { const c = Math.cos(ang), s = Math.sin(ang), lx = bx * k, ly = 0; hits.push({ type: 'module', id: v.id, idx: arrI[j], sx: sx + lx * c - ly * s, sy: sy + lx * s + ly * c, r: Math.max(10, 4 * k) }); }
    }
  }
  if (hits && L.ring && grow.ringDrum > 0.5) { const c = Math.cos(ang), s = Math.sin(ang), lx = L.ringX * k, ly = 0; hits.push({ type: 'module', id: v.id, idx: L.ringI, sx: sx + lx * c - ly * s, sy: sy + lx * s + ly * c, r: Math.max(10, 5 * k) }); }
  // radiators at the ends of the tall towers, edge-on panels
  if (uR > 0.02 && !legacyArt) {
    const ends = {};
    for (const p of L.mods) if (Math.abs(p.rot) > 1 && !p.yard) { const d = MOD[p.m] || MOD.lab, y = p.y > 0 ? p.y + d.L / 2 : p.y - d.L / 2; if (!ends[p.x] || Math.abs(y) > Math.abs(ends[p.x].y)) ends[p.x] = { x: p.x, y }; }
    for (const key in ends) { const e = ends[key]; if (Math.abs(e.y) < 12) continue; const dir = e.y > 0 ? 1 : -1, yy = -e.y - dir * 0.6, h = 6.5 * uR;
      A2.radiator(ctx, e.x - 1.2, dir > 0 ? yy - h : yy, 2.4, h, k, { root: dir > 0 ? 'bottom' : 'top' }, t, vesselNight); }
  }
  // the robotic arm rides a rail along the tops of the spine's modules and works above them, in a stretch of the rail
  // clear of the core's solar mast, the ring and anything standing up. Every motion is a smooth function of time, its
  // end always stays on the same side of its base (so the elbow never flips over), and the elbow bends up, away from
  // the modules: nothing jumps and nothing cuts through the station
  const arr = arrivals.get(v.id), arrU = arr ? (performance.now() - arr.born) / 1000 / ARRIVE_S : 1;
  if (arr && arrU >= 1) arrivals.delete(v.id);
  // a module flying in: where it is at time u of its arrival, in this drawing's px, and its turn
  const arrMod = arr && arrU < 1 ? L.mods.find(p => p.i === arr.idx) || null : null;
  // the depot (the storage yard): the sphere, its stores in their bays (one flying in is still out until it berths; a
  // couple of empty bays wait for the next), the station's berthing adapter to its aft port, then its lights over any
  // night darkening. With the first store it is built out from the station's end as that store comes in
  if (L.depot && !legacyArt) {
    const D = L.depot, X = (D.x + yardOff) * k, arrD = arrMod && arrMod.depot ? arrMod : null, bays = [];
    const tend = !!(sc_ark && (sc_ark.haul || sc_ark.parked));
    for (const p of L.mods) if (p.depot) bays[p.bay] = arrD === p && arrU < 0.97 ? null : p.m === 'dock' && tend ? 'dock-' : p.m;
    bays.push(null, null);
    const sel = L.mods.find(p => p.depot && p.i === selIdx), reveal = arrD && D.n === 1 ? smooth(0, 0.6, arrU) : 1;
    let lamps = [];
    // (not through dimmed: the sphere's colours already go to the night through nc, and dimming it again on top left it
    // a black disc at night)
    lamps = drawGeoSphere(ctx, X, DEPOT_R * k * uT, { t, nc, bays, sel: sel ? sel.bay : -1, reveal, neckAft: D.aft });
    if (reveal > 0.15) A2.berthAt(ctx, D.x0 + yardOff + 0.4, 0, 'h', 0.8, MOD.core.D * 0.8, k, t, 7, vesselNight);
    depotLights(ctx, lamps);
    if (tend && reveal >= 1) {
      // (the dock bays' centres, in this drawing's px: a bay is a cell on the sphere, x along the spine, y up)
      const docks = L.mods.filter(p => p.depot && p.m === 'dock').sort((a, b) => a.bay - b.bay).map(p => { const c = bayAt(p.bay); return { x: X + c.x * DEPOT_R * k * uT, y: -c.y * DEPOT_R * k * uT, z: Math.sqrt(Math.max(0, 1 - c.x * c.x - c.y * c.y)) }; });
      depotTenders(ctx, X, k * uT, t, sc_ark, nc, docks);
    }
    if (hits) for (const p of L.mods) if (p.depot) { const c = Math.cos(ang), s = Math.sin(ang), lx = p.x * k, ly = -p.y * k; hits.push({ type: 'module', id: v.id, idx: p.i, sx: sx + lx * c - ly * s, sy: sy + lx * s + ly * c, r: Math.max(10, 3.6 * k) }); }
  }
  const arrPath = u => {
    const p = arrMod, [ax, ay] = w2s(T.cx, T.cy), [bx, by] = w2s(T.cx + arr.ox, T.cy + arr.oy), [hx, hy] = w2s(T.cx + Math.cos(arr.heading), T.cy + Math.sin(arr.heading));
    const c0 = Math.cos(-ang), s0 = Math.sin(-ang), dx = bx - ax, dy = by - ay;
    const fx = dx * c0 - dy * s0, fy = dx * s0 + dy * c0, hr = Math.atan2(hy - ay, hx - ax) - ang;
    const tx = p.x * k, ty2 = -p.y * k, tr = -p.rot;
    // ease out of the rocket, coast across, brake and creep the last metre in
    const xx = Math.min(1, Math.max(0, (u - 0.12) / 0.8)), ee = u < 0.12 ? 0.04 * (u / 0.12) : 0.04 + 0.96 * xx * xx * (3 - 2 * xx);
    const mx = fx + (tx - fx) * 0.5, my = Math.min(fy, ty2) - 6 * k;          // swing a little wide of the station on the way
    const qx = (1 - ee) * (1 - ee) * fx + 2 * (1 - ee) * ee * mx + ee * ee * tx, qy = (1 - ee) * (1 - ee) * fy + 2 * (1 - ee) * ee * my + ee * ee * ty2;
    let rr = hr + Math.PI / 2; const dr = O.wrapPi(tr - rr); rr += dr * Math.min(1, Math.max(0, (u - 0.15) / 0.6));
    return { qx, qy, rr };
  };
  let armHolds = false;
  if (uf >= 1 && mods.length >= 2) { const gapTop = -cr - 0.7;
    // the rail's stretch: the spine's length, less the mast's wings, the ring and the towers standing up
    let iv = [[L.left + 1, L.right - 1]];
    const cut = (a, b) => { iv = iv.flatMap(([p, q]) => b <= p || a >= q ? [[p, q]] : [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([x, y]) => y - x > 0.5)); };
    if (VES) cut(-SKY_R - 2, SKY_R + 2); else if (nA >= 1) cut(-13, 13); else cut(-2, 2);
    if (L.ring) cut(ringLo - 1, ringHi + 1);
    if (L.depot) cut(L.depot.x0 + yardOff, 1e9);          // (not over the depot)
    for (const ux of L.upXs) cut(ux - 4.5, ux + 4.5);
    let [z0, z1] = iv.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a), [0, 0]);
    const atRing = L.ring && (grow.building || grow.ringDrum < 1) && ringLo - 8 > 13;
    if (z1 - z0 >= 8 || atRing) {
      if (z1 - z0 >= 8) { ctx.fillStyle = '#3e434a'; ctx.fillRect(z0 * k, (gapTop + 0.35) * k, (z1 - z0) * k, lwk(k, 0.16));
        for (let x = z0 + 1; x < z1; x += 4) ctx.fillRect(x * k - lwk(k, 0.08), (gapTop + 0.35) * k, lwk(k, 0.16), (-1.2 - gapTop - 0.35) * k); }      // (posts down onto the modules or the ring's tunnel)
      const Lb = 5.6;
      let ax = z0 + (0.5 + 0.5 * Math.sin(t * 0.045)) * Math.max(0, z1 - z0 - 7.5);
      let ex = ax + 2.2 + (0.5 + 0.5 * Math.sin(t * 0.13 + 1)) * 4.2, ey = gapTop - 1.2 - (0.5 + 0.5 * Math.sin(t * 0.11)) * 3;
      // (building a ring: the arm works at the hub's near collar from the core's side of it)
      if (atRing) { ax = ringLo - 7.5; ex = L.ringX - RING_HUB / 2 + 0.6 + Math.sin(t * 0.4) * 0.4; ey = -cr * 0.82 - 0.6 + Math.sin(t * 0.3) * 0.4; }
      // a new module flying in: the arm takes hold of it on its way past and berths it. Its base slides along the rail
      // to beside the berth, its hand meets the module's grapple fixture (the side facing up) and stays on it to the
      // end; the hand-over is eased both ways, so nothing jumps
      if (arrMod && !atRing && z1 - z0 >= 8) {
        const a0 = Math.max(z0, Math.min(z1 - 7.5, arrMod.x - 6.5)), cap = smooth(0.18, 0.42, arrU), rel = 1 - smooth(0.94, 1, arrU);
        const P = arrPath(Math.max(arrU, 0.42)), gx = P.qx / k, gy = P.qy / k - (MOD[arrMod.m] || MOD.lab).D / 2 * Math.abs(Math.cos(P.rr - (-arrMod.rot))) - 0.4;
        const w = cap * rel;
        ax += (a0 - ax) * smooth(0.05, 0.3, arrU) * (1 - smooth(0.96, 1, arrU)); ex += (Math.max(ax + 0.6, gx) - ex) * w; ey += (Math.min(gapTop - 0.6, gy) - ey) * w;
        armHolds = w > 0.5;
      }
      let dx = ex - ax, dy = ey - gapTop, d = Math.hypot(dx, dy); const dm = 2 * Lb * 0.97; if (d > dm) { dx *= dm / d; dy *= dm / d; d = dm; }
      const mx = ax + dx / 2, my = gapTop + dy / 2, h = Math.sqrt(Math.max(0, Lb * Lb - d * d / 4));
      const sg = dx >= 0 ? 1 : -1, ex1 = mx + sg * dy / d * h, ey1 = my - sg * dx / d * h;      // the elbow, always up toward the truss
      const x0 = ax * k, y0 = gapTop * k, x1 = ex1 * k, y1 = ey1 * k, x2 = (ax + dx) * k, y2 = (gapTop + dy) * k;
      const endAng = Math.atan2(-(y2 - y1), x2 - x1);
      if (legacyArt) { ctx.strokeStyle = '#ece8de'; ctx.lineWidth = lwk(k, 0.4); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
      else dimmed(() => robotArm(ctx, x0, y0, x1, y1, x2, y2, k, t, endAng));
    }
  }
  // the docking adapters between modules (not for one still flying in)
  if (!legacyArt) L.mods.forEach((p, i) => {
    if (i === 0 || p.depot || (arr && arrU < 1 && p.i === arr.idx)) return;
    const d = MOD[p.m] || MOD.lab, gap = 0.8;
    if (Math.abs(p.rot) < 0.1) { const s2 = Math.sign(p.x) || 1; A2.berthAt(ctx, p.x - s2 * (d.L / 2 + gap / 2), 0, 'h', gap, Math.min(d.D, MOD.core.D), k, t, i, vesselNight); }
    else { const s2 = Math.sign(p.y) || 1; A2.berthAt(ctx, p.x, -(p.y - s2 * (d.L / 2 + gap / 2)), 'v', gap, MOD.core.D * 0.9, k, t, i, vesselNight); }
  });
  // (and the ring's hub has its own, on the core's side)
  if (!legacyArt && L.ring && grow.ringDrum > 0.02) A2.berthAt(ctx, L.ringX - RING_HUB / 2 - 0.4, 0, 'h', 0.8, MOD.core.D * 0.8, k, t, L.ringI, vesselNight);
  L.mods.forEach((p, i) => {
    // a store bound for the depot comes in as its bay cassette, and slides into its bay at the end
    if (p.depot) {
      if (arr && arrU < 1 && p.i === arr.idx) { const { qx, qy, rr } = arrPath(arrU), e = smooth(0.88, 1, arrU);
        ctx.save(); ctx.translate(qx, qy); ctx.rotate(rr * (1 - e)); ctx.globalAlpha *= 1 - smooth(0.93, 1, arrU); bayCassette(ctx, p.m, 4.2 * k * (1 - 0.3 * e), t); ctx.restore(); }
      return;
    }
    if (arr && arrU < 1 && p.i === arr.idx) {
      const { qx, qy, rr } = arrPath(arrU);
      ctx.save(); ctx.translate(qx, qy); ctx.rotate(rr);
      drawModule(ctx, p.m, k, false, t, p.i + 1);
      // RCS: short white puffs from the corners while it accelerates, turns and brakes
      const d = MOD[p.m] || MOD.lab, burn = (arrU > 0.12 && arrU < 0.3) || (arrU > 0.7 && arrU < 0.95 && !armHolds);      // (no braking burns while the arm has it)
      if (burn) {
        ctx.fillStyle = 'rgba(235,240,250,0.8)';
        for (const [cx2, cy2, dx2, dy2] of [[-d.L / 2, -d.D / 2, -1, -1], [-d.L / 2, d.D / 2, -1, 1], [d.L / 2, -d.D / 2, 1, -1], [d.L / 2, d.D / 2, 1, 1]]) {
          if (Math.sin(t * 30 + cx2 * 3 + cy2) < 0) continue;
          ctx.beginPath(); ctx.arc((cx2 + dx2 * 0.5) * k, (cy2 + dy2 * 0.5) * k, Math.max(0.8, 0.35 * k), 0, O.TAU); ctx.fill();
          ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc((cx2 + dx2 * 1.2) * k, (cy2 + dy2 * 1.2) * k, Math.max(1, 0.6 * k), 0, O.TAU); ctx.fill(); ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
      return;
    }
    // (Skydock's core is the sphere, drawn above; it keeps its tap, as big as the sphere)
    if (VES && p.i === 0 && VSKY) {
      if (selIdx === 0) { ctx.strokeStyle = '#f06a2c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, SKY_R * k * 1.04, 0, O.TAU); ctx.stroke(); }
      if (hits) hits.push({ type: 'module', id: v.id, idx: 0, sx, sy, r: Math.max(12, SKY_R * k * 0.8) });
      return;
    }
    ctx.save(); ctx.translate(p.x * k, -p.y * k); ctx.rotate(-p.rot);
    sunModule(ctx, p, k, c => drawModule(c, p.m, k, selIdx === p.i, t, p.i + 1), sx, sy, ang);
    ctx.restore();
    if (hits) {
      const c = Math.cos(ang), s = Math.sin(ang), lx = p.x * k, ly = -p.y * k;
      hits.push({ type: 'module', id: v.id, idx: p.i, sx: sx + lx * c - ly * s, sy: sy + lx * s + ly * c, r: Math.max(10, (MOD[p.m] || MOD.lab).L * k * 0.45) });
    }
  });
  ring(true);
  // a crew capsule docked at the forward port: docking adapter and ring, the capsule nose-in (windows, hatch,
  // RCS quads, the heat shield's dark rim), and its service trunk with body-mounted solar cells and radiator fins
  if (mods.length >= 2) {
    const cx = (grow.cap - 0.15) * k;
    // (its colours are its own, not the station's palette: in the planet's shadow it is dimmed as a whole)
    dimmed(() => crewCapsule(ctx, cx, k, t));
    if (grow.capMove && Math.sin(t * 9) > -0.2) {             // its thrusters firing as it backs off or comes in
      ctx.fillStyle = 'rgba(235,240,250,0.75)';
      for (const yy of [-1.9, 1.9]) { ctx.beginPath(); ctx.arc(cx + 3.6 * k, yy * k, lwk(k, 0.45), 0, O.TAU); ctx.fill(); }
    }
  }
  if (!VES) stationLife(ctx, L, k, t, arr && arrU < 1 ? arr.idx : -1);      // (no figures on Vesper: Mike wants no visible humanoids there)
  // nav lights: the tip of the solar boom and the far end
  const on = Math.sin(t * 3) > 0.7;
  ctx.fillStyle = on ? '#ff5a3c' : '#3a1510'; ctx.fillRect(tl * k - 2, -1.2 * k - 1, 2.5, 2.5);
  ctx.fillStyle = on ? '#4fbf6e' : '#103a1c'; ctx.fillRect(tr * k, -1.2 * k - 1, 2.5, 2.5);
}
// life around the station: crews out on spacewalks at different modules, each on its own schedule (up to three at
// once, now here, now there), crawling hand over hand along a module's handrail clipped on by a short tether, stopping
// to work with their helmet lights on, then going back in; and a small inspection drone drifting slowly round the
// whole station, its light blinking. (Spacewalks used to happen only at the airlock.) In the planet's shadow the
// suits go dark like the hulls, the helmet lights stay on.
function stationLife(ctx, L, k, t, arriving = -1) {
  // (the suit is the airlock's own spacewalker's size, so every crew member out on the hull is the same size; and no
  // walk on a module whose rails reach out to the gravity ring, where a suit was drawn over the ring)
  const z = 0.47;
  const clearOfRing = p => { if (!L.ring) return true; const d = MOD[p.m], c = Math.abs(Math.cos(p.rot)), sn = Math.abs(Math.sin(p.rot));
    return Math.abs(p.x - L.ringX) - (c * 0.45 * d.L + sn * (d.D / 2 + z * 3.2)) > 5.5; };
  const mods = L.mods.filter(p => p.m !== 'air' && MOD[p.m] && clearOfRing(p)); if (!mods.length || k < 0.9) return;
  const nf = Math.max(0, Math.min(1, vesselNight)) * 0.8, sc = c => `rgb(${c.map(x => Math.round(x * (1 - nf) + 22 * nf)).join(',')})`;
  for (let j = 0; j < Math.min(3, 1 + Math.floor(mods.length / 4)); j++) {
    const P = 74 + j * 29, cyc = Math.floor((t + j * 41) / P), ph = ((t + j * 41) % P) / P;
    if (ph > 0.62) continue;                                                  // inside between walks
    const p = mods[Math.floor(hash(cyc * 13 + j * 7) * mods.length)], d = MOD[p.m], side = hash(cyc * 5 + j) < 0.5 ? -1 : 1;
    if (p.depot || (arriving >= 0 && p.i === arriving)) continue;      // (none on a module still flying in to dock: a suit rode in on it)
    // out of the airlock and back in: the crew member comes up from behind the module and goes back behind it (the
    // module hides them; they used to fade in and out in plain view)
    const u = ph / 0.62, emerge = Math.min(1, u / 0.06, (1 - u) / 0.06);
    // along the rail from one end toward the other, with a stop in the middle to work
    const s0 = hash(cyc * 3 + j * 11) < 0.5 ? -1 : 1, prog = u < 0.4 ? u / 0.4 * 0.5 : u < 0.62 ? 0.5 : 0.5 + (u - 0.62) / 0.38 * 0.45;
    const along = s0 * (-0.4 + prog * 0.8) * d.L, ry = side * (d.D / 2 + 0.2 - (1 - emerge) * (z * 2.9 + 0.4)), working = u >= 0.4 && u < 0.62;
    const bob = working || emerge < 1 ? 0 : Math.sin(t * 2.6 + j) * 0.06;    // hand over hand
    ctx.save(); ctx.translate(p.x * k, -p.y * k); ctx.rotate(-p.rot);
    if (emerge < 1) { ctx.beginPath(); ctx.rect(-1e4, -1e4, 2e4, 2e4); ctx.rect(-d.L / 2 * k, -d.D / 2 * k, d.L * k, d.D * k); ctx.clip('evenodd'); }
    // the tether, clipped to the rail a few metres back
    const cx0 = along - s0 * 2.2;
    ctx.strokeStyle = `rgba(225,225,218,${0.6 * (1 - nf * 0.6)})`; ctx.lineWidth = Math.max(0.5, 0.04 * k); ctx.beginPath();
    ctx.moveTo(cx0 * k, side * d.D / 2 * k); ctx.quadraticCurveTo((cx0 + along) / 2 * k, (ry + side * 0.5) * k, along * k, (ry + bob) * k); ctx.stroke();
    // the suit: on its back to the hull, head toward the way it's going
    ctx.translate(along * k, (ry + bob) * k); ctx.rotate(side < 0 ? 0 : Math.PI); ctx.scale(s0, 1);
    if (z * 2.7 * k < 5) {
      // seen from far off: a small white figure and its helmet light, so the crews still show as life on the station
      const px = Math.max(1.2, z * k);
      ctx.fillStyle = sc([236, 235, 230]); ctx.fillRect(-px * 0.7, -px * 2.6, px * 1.4, px * 2.2);
      ctx.fillStyle = 'rgba(255,248,226,0.95)'; ctx.fillRect(px * 0.3, -px * 3.2, px * 0.9, px * 0.7);
      ctx.restore(); continue;
    }
    ctx.fillStyle = sc([236, 235, 230]); ctx.fillRect(-z * 0.55 * k, -z * 1.9 * k, z * 1.1 * k, z * 1.5 * k);
    ctx.fillStyle = sc([212, 210, 204]); ctx.fillRect(-z * 0.95 * k, -z * 1.85 * k, z * 0.4 * k, z * 1.2 * k);
    ctx.fillStyle = sc([236, 235, 230]); ctx.beginPath(); ctx.arc(0, -z * 2.25 * k, z * 0.48 * k, 0, O.TAU); ctx.fill();
    ctx.fillStyle = 'rgba(214,164,60,0.95)'; ctx.beginPath(); ctx.arc(z * 0.12 * k, -z * 2.25 * k, z * 0.3 * k, -1.2, 1.2); ctx.fill();
    ctx.strokeStyle = sc([236, 235, 230]); ctx.lineWidth = Math.max(0.6, z * 0.3 * k); ctx.lineCap = 'round'; ctx.beginPath();
    const reach = working ? Math.sin(t * 3.1 + j) * 0.35 : Math.sin(t * 2.6 + j) * 0.25;
    ctx.moveTo(z * 0.4 * k, -z * 1.6 * k); ctx.lineTo(z * 1.15 * k, (-z * 1.0 + reach * z) * k);
    ctx.moveTo(-z * 0.2 * k, -z * 0.45 * k); ctx.lineTo(-z * 0.35 * k, z * 0.3 * k); ctx.moveTo(z * 0.2 * k, -z * 0.45 * k); ctx.lineTo(z * 0.4 * k, z * 0.25 * k); ctx.stroke(); ctx.lineCap = 'butt';
    // helmet light, and while working a little glow at the hands
    ctx.fillStyle = 'rgba(255,250,230,0.95)'; ctx.fillRect(z * 0.3 * k, -z * 2.3 * k, z * 0.18 * k, z * 0.12 * k);
    if (nf > 0.25) { const hg = ctx.createRadialGradient(z * 0.5 * k, -z * 2.2 * k, 0, z * 0.5 * k, -z * 2.2 * k, z * 3 * k); hg.addColorStop(0, `rgba(255,246,220,${0.35 * nf})`); hg.addColorStop(1, 'rgba(255,246,220,0)'); ctx.fillStyle = hg; ctx.fillRect(-z * 3 * k, -z * 5.5 * k, z * 7 * k, z * 7 * k); }
    if (working && Math.sin(t * 7 + j * 3) > 0.6) { ctx.fillStyle = 'rgba(200,225,255,0.85)'; ctx.beginPath(); ctx.arc(z * 1.2 * k, (-z * 1.0 + reach * z) * k, Math.max(0.6, z * 0.18 * k), 0, O.TAU); ctx.fill(); }
    ctx.restore();
  }
  // the inspection drone: round the station on a slow, tilted loop, now in front, now behind the far end
  const xs = L.mods.map(p => p.x), x0 = Math.min(...xs), x1 = Math.max(...xs), mid = (x0 + x1) / 2, rx = (x1 - x0) / 2 + 6, ryy = 9;
  const a = t * O.TAU / 150, dx = mid + Math.cos(a) * rx, dy = Math.sin(a) * ryy - 2;
  ctx.save(); ctx.translate(dx * k, dy * k);
  const ds = Math.max(1.2, 0.55 * k);
  ctx.fillStyle = sc([120, 126, 134]); ctx.fillRect(-ds / 2, -ds / 2, ds, ds);
  ctx.fillStyle = sc([60, 66, 74]); ctx.fillRect(-ds * 0.9, -ds * 0.12, ds * 1.8, ds * 0.24);              // its little solar wings
  if (Math.sin(t * 4) > 0.75) { ctx.fillStyle = 'rgba(120,255,170,0.95)'; ctx.fillRect(-ds * 0.15, -ds * 0.85, ds * 0.3, ds * 0.3); }
  ctx.restore();
}
// sunlight on a station module in space: no air to soften it, so the side away from the sun falls into deep shade
// and the lit side catches a hard highlight. The module is drawn into a layer and shaded on its own pixels only.
// (each module of a frame gets a layer of its own, from a pool: one layer drawn, put down, cleared and drawn again for
// every module made a phone's graphics wait on each module in turn before it could reuse the layer)
const mPool = []; let mPoolI = 0, mLayer = null;
const SUN_EXTRA = { obs: 6 };
function sunModule(ctx, p, k, draw, sx, sy, ang) {
  const tm = ctx.getTransform(), ds = Math.hypot(tm.a, tm.b) || 1;      // device pixels per drawing unit (sharp layer)
  // (room around the hull for what sticks out of it: the observatory's telescope hangs well below on its yoke, and was
  // cut off at the edge of the layer)
  const d = MOD[p.m] || MOD.lab, out = SUN_EXTRA[p.m] || 0, Wu = (d.L + 3) * k, Hu = (d.D + 5 + 2 * out) * k, Wl = Math.ceil(Wu * ds), Hl = Math.ceil(Hu * ds);
  if (legacyArt || Wl * Hl > 4e6 || Wl < 6) return draw(ctx);
  mLayer = mPool[mPoolI] || (mPool[mPoolI] = document.createElement('canvas')); mPoolI = (mPoolI + 1) % 64;
  if (mLayer.width < Wl || mLayer.height < Hl) { mLayer.width = Math.max(mLayer.width, Wl); mLayer.height = Math.max(mLayer.height, Hl); }
  const g = mLayer.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, Wl, Hl);
  g.setTransform(ds, 0, 0, ds, Wl / 2, Hl / 2);
  let ok = true; const L0 = A2.lights.list ? A2.lights.list.length : 0;
  try { draw(g); } catch (e) { ok = false; }
  if (!ok) return draw(ctx);
  // where the sun is, in the module's own frame
  const [ux, uy] = w2s(0, 0); let dx = ux - sx, dy = uy - sy; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  const a = -(ang - p.rot), lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
  const cx = Wl / 2, cy = Hl / 2, R2 = Math.hypot(Wl, Hl) / 2;
  const sg = g.createLinearGradient(cx + lx * R2, cy + ly * R2, cx - lx * R2, cy - ly * R2);
  sg.addColorStop(0, 'rgba(255,250,236,0.10)'); sg.addColorStop(0.42, 'rgba(255,250,236,0)'); sg.addColorStop(0.55, 'rgba(4,6,12,0)'); sg.addColorStop(1, 'rgba(4,6,12,0.55)');
  g.fillStyle = sg; g.fillRect(0, 0, Wl, Hl);
  g.globalCompositeOperation = 'source-over';
  ctx.drawImage(mLayer, 0, 0, Wl, Hl, -Wu / 2, -Hu / 2, Wu, Hu);
  // lit windows drawn into the layer: carried over to where the layer landed
  const Ls = A2.lights.list;
  if (Ls && Ls.length > L0) {
    const put = ctx.getTransform().translate(-Wu / 2, -Hu / 2).scale(Wu / Wl, Hu / Hl);
    for (let i = L0; i < Ls.length; i++) if (Ls[i].cv === mLayer) { Ls[i].m = put.multiply(Ls[i].m); Ls[i].cv = ctx.canvas; }
  }
}
function crewCapsule(ctx, x0, k, t) {
  const m = v => v * k, lw = w => Math.max(0.5, w * k);
  // adapter: a short grey cylinder narrowing to the docking ring
  const ag = ctx.createLinearGradient(0, -m(1.1), 0, m(1.1)); ag.addColorStop(0, '#b9bcc0'); ag.addColorStop(0.35, '#e4e5e6'); ag.addColorStop(1, '#6d7178');
  ctx.fillStyle = ag; ctx.beginPath(); ctx.moveTo(x0, -m(1.1)); ctx.lineTo(x0 + m(0.9), -m(0.85)); ctx.lineTo(x0 + m(0.9), m(0.85)); ctx.lineTo(x0, m(1.1)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4b4f56'; ctx.fillRect(x0 + m(0.9), -m(0.95), m(0.28), m(1.9));                               // docking ring
  ctx.fillStyle = '#2c3036'; for (const y of [-0.8, -0.3, 0.3, 0.8]) ctx.fillRect(x0 + m(0.92), m(y) - lw(0.06), m(0.22), lw(0.12));   // latches
  // capsule: a truncated cone, narrow end at the port
  const c0 = x0 + m(1.18), c1 = c0 + m(2.7), r0 = 0.82, r1 = 1.95;
  const cg = ctx.createLinearGradient(0, -m(r1), 0, m(r1)); cg.addColorStop(0, '#d9d6cf'); cg.addColorStop(0.3, '#f7f5f0'); cg.addColorStop(0.62, '#dedbd3'); cg.addColorStop(1, '#8b8981');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(c0, -m(r0)); ctx.lineTo(c1, -m(r1)); ctx.lineTo(c1, m(r1)); ctx.lineTo(c0, m(r0)); ctx.closePath(); ctx.fill();
  if (k > 2.5) {
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = lw(0.04); ctx.beginPath();
    for (const f of [0.33, 0.66]) { const x = c0 + (c1 - c0) * f, r = r0 + (r1 - r0) * f; ctx.moveTo(x, -m(r)); ctx.lineTo(x, m(r)); }
    ctx.moveTo(c0 + (c1 - c0) * 0.2, -m(r0 + (r1 - r0) * 0.2) * 0.2); ctx.lineTo(c1 - m(0.2), -m(r1) * 0.2); ctx.stroke();
    // windows and the side hatch
    ctx.fillStyle = '#1b2232'; for (const [f, y] of [[0.4, -0.5], [0.55, -0.62], [0.4, 0.45]]) ctx.fillRect(c0 + (c1 - c0) * f, m(y) - lw(0.14), m(0.22), m(0.26));
    ctx.fillStyle = 'rgba(160,190,230,0.35)'; ctx.fillRect(c0 + (c1 - c0) * 0.4, m(-0.5) - lw(0.14), m(0.22), m(0.07));
    ctx.strokeStyle = 'rgba(40,42,46,0.55)'; ctx.lineWidth = lw(0.05); ctx.strokeRect(c0 + (c1 - c0) * 0.62, -m(0.55), m(0.6), m(1.1));
    // RCS quads near the nose, top and bottom, puffing now and then
    for (const sd of [-1, 1]) {
      const qx = c0 + m(0.55), qy = sd * m(r0 + 0.28 * 0.55 * (r1 - r0) + 0.05);
      ctx.fillStyle = '#3a3e45'; ctx.fillRect(qx - m(0.16), qy - (sd > 0 ? 0 : m(0.22)), m(0.32), m(0.22));
      const fire = Math.sin(t * 1.7 + sd * 2) > 0.985;
      if (fire) { const pg = ctx.createRadialGradient(qx, qy + sd * m(0.4), 0, qx, qy + sd * m(0.4), m(0.6)); pg.addColorStop(0, 'rgba(235,240,255,0.55)'); pg.addColorStop(1, 'rgba(235,240,255,0)'); ctx.fillStyle = pg; ctx.fillRect(qx - m(0.6), qy + sd * m(0.4) - m(0.6), m(1.2), m(1.2)); }
    }
  }
  // heat shield rim
  ctx.fillStyle = '#2a2724'; ctx.fillRect(c1, -m(r1 + 0.04), m(0.28), m(2 * r1 + 0.08));
  // trunk: a cylinder half covered in solar cells, two radiator fins
  const tx0 = c1 + m(0.28), tL = m(2.5), tr = 1.85;
  cyl(ctx, tx0, -m(tr), tL, m(2 * tr), [214, 212, 206]);
  ctx.fillStyle = '#18233d'; ctx.fillRect(tx0 + m(0.1), -m(tr) + lw(0.1), tL - m(0.2), m(tr) * 0.95);
  if (k > 2.5) { ctx.strokeStyle = 'rgba(120,150,210,0.35)'; ctx.lineWidth = lw(0.03); ctx.beginPath(); for (let x = 0.5; x < 2.4; x += 0.45) { ctx.moveTo(tx0 + m(x), -m(tr)); ctx.lineTo(tx0 + m(x), -m(tr) + m(tr) * 0.95); } ctx.stroke(); }
  ctx.fillStyle = '#e6e4de'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(tx0 + tL * 0.55, sd * m(tr)); ctx.lineTo(tx0 + tL, sd * m(tr)); ctx.lineTo(tx0 + tL, sd * m(tr + 0.7)); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = '#4a4e55'; ctx.fillRect(tx0 + tL - lw(0.1), -m(tr), lw(0.2), m(2 * tr));
}
// the station's robotic arm (after Canadarm2): a mobile base riding the truss rail, two long white booms with a dark
// band at each end, three joint housings (shoulder, elbow, wrist), a latching end effector with its camera and light,
// and a cable bundle along each boom. Coordinates in px (already scaled), k px per metre.
function robotArm(ctx, x0, y0, x1, y1, x2, y2, k, t, endAng) {
  const tube = (ax, ay, bx, by, w) => {
    const L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
    const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2); g.addColorStop(0, '#f6f3ec'); g.addColorStop(0.5, '#dcd8ce'); g.addColorStop(1, '#8e8a82');
    ctx.fillStyle = g; ctx.fillRect(0, -w / 2, L, w);
    ctx.fillStyle = '#3a3e44'; ctx.fillRect(0, -w / 2, Math.min(L * 0.08, w * 1.4), w); ctx.fillRect(L - Math.min(L * 0.08, w * 1.4), -w / 2, Math.min(L * 0.08, w * 1.4), w);
    ctx.fillStyle = 'rgba(30,32,36,0.55)'; ctx.fillRect(L * 0.1, w * 0.22, L * 0.8, Math.max(0.5, w * 0.14));                 // cable bundle
    if (k > 3) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let q = 0.25; q < 0.8; q += 0.25) ctx.fillRect(L * q, -w / 2, Math.max(0.5, w * 0.08), w); }
    ctx.restore();
  };
  const joint = (x, y, r) => { const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r); g.addColorStop(0, '#9aa0a8'); g.addColorStop(1, '#3c4148');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, O.TAU); ctx.fill(); ctx.fillStyle = '#f06a2c'; ctx.fillRect(x - r * 0.15, y - r * 0.15, r * 0.3, r * 0.3); };
  // mobile base on the rail: a box cart with wheels clamped to the truss
  ctx.fillStyle = '#4a4f57'; ctx.fillRect(x0 - k * 1.2, y0 - k * 0.2, k * 2.4, k * 0.8);
  ctx.fillStyle = '#2b2f35'; for (const dx of [-0.9, 0.9]) ctx.fillRect(x0 + dx * k - k * 0.2, y0 - k * 0.35, k * 0.4, k * 0.2);
  tube(x0, y0, x1, y1, Math.max(1.2, k * 0.42)); tube(x1, y1, x2, y2, Math.max(1.1, k * 0.38));
  joint(x0, y0 + k * 0.3, Math.max(1.2, k * 0.5)); joint(x1, y1, Math.max(1.2, k * 0.55));
  // wrist and the end effector: a short cylinder with a snare opening, a camera and a light on the side
  ctx.save(); ctx.translate(x2, y2); ctx.rotate(-endAng);
  ctx.fillStyle = '#8e939a'; ctx.fillRect(-k * 0.35, -k * 0.35, k * 0.7, k * 0.7);
  ctx.fillStyle = '#e8e4da'; ctx.fillRect(k * 0.3, -k * 0.4, k * 1.1, k * 0.8); ctx.fillStyle = '#16181b'; ctx.fillRect(k * 1.3, -k * 0.28, k * 0.14, k * 0.56);
  ctx.fillStyle = '#2b2f35'; ctx.fillRect(k * 0.5, -k * 0.75, k * 0.45, k * 0.35);
  ctx.fillStyle = (t % 3) < 2.6 ? 'rgba(255,246,220,0.95)' : 'rgba(120,120,120,0.8)'; ctx.fillRect(k * 0.88, -k * 0.7, k * 0.12, k * 0.25);
  ctx.restore();
}
// drawn at 0.8: a satellite has to have fitted inside the fairing of the rocket it rode up on
// satellites are drawn to the same scale as the rockets that carry them: the bus fits inside the fairing it rode up in
// (the drawings are in metres for a ~1.9 m bus; the payload bay is about 1.25 m across in the simulation)
const SAT_SCALE = 0.62;
export function drawSat(ctx, part, k, t) { if (legacyArt || !A2.satellite(ctx, part, k * SAT_SCALE, t, A.getUnfold ? A.getUnfold() : 1, 0)) A.satellite(ctx, part, PARTS[part], k * 0.8 * SAT_SCALE, t); }
// a colony: the hub in the middle and one building per kind of module out to both sides. Each module of a kind that
// arrives upgrades its building a level (1..5) instead of adding another down the line (habitats and expandable
// habitats are one Habitat), so a colony grows up rather than sprawling along the ground.
const LMOD_W = A.COLONY_W;
export const LEVEL_MAX = 5;
export const levelKind = m => m === 'habx' ? 'hab' : m;
// the hub grows with the colony's population rather than with modules sent: Outpost, 10, 25, Colony (40), City (120)
export const HUB_POP = [0, 10, 25, 40, 120];
export const hubLevel = pop => HUB_POP.reduce((l, n, i) => pop >= n ? i + 1 : l, 1);
export function baseLayout(mods, pop = 0) {
  const groups = [];
  mods.forEach((m, i) => { if (i === 0 && m === 'hub') return; const kd = levelKind(m); let g = groups.find(x => x.m === kd); if (!g) groups.push(g = { m: kd, idxs: [] }); g.idxs.push(i); });
  const hl = hubLevel(pop), hw = !legacyArt && A2.LVL_W.hub ? A2.LVL_W.hub[hl - 1] : LMOD_W.hub;
  const out = [{ m: 'hub', x: 0, w: hw, lvl: hl, i: 0, idxs: [0] }];
  let right = hw / 2, left = -hw / 2;
  groups.forEach((g, j) => {
    const lvl = Math.min(LEVEL_MAX, g.idxs.length), w = !legacyArt && A2.LVL_W[g.m] ? A2.LVL_W[g.m][lvl - 1] : (LMOD_W[g.m] || 12), gap = 5;
    const p = { m: g.m, lvl, w, i: g.idxs[0], idxs: g.idxs };
    if (j % 2 === 0) { p.x = right + gap + w / 2; right += gap + w; } else { p.x = left - gap - w / 2; left -= gap + w; }
    out.push(p);
  });
  return { mods: out, left, right };
}
// colonists: a town that fills in behind the modules as the base grows (seeded, so it never reshuffles)
const TOWN = { selene: [[78, 80, 86], [150, 152, 156]], rubra: [[92, 60, 48], [176, 128, 104]], ignis: [[64, 56, 52], [132, 118, 104]] };
function colonyLayer(ctx, L, k, t, pop, world, night) {
  if (pop < 1) return;
  const [dark, light] = TOWN[world] || TOWN.selene, span = L.right - L.left;
  const n = Math.min(56, Math.floor(pop / 2.2) + 1), tier = pop >= 120 ? 3 : pop >= 40 ? 2 : pop >= 10 ? 1 : 0;
  const lit = 0.35 + 0.65 * night;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, slot = Math.floor(i / 2);
    // fills outward from the hub, then a second row further back
    const x = side * (span / 2 * 0.3 + 6 + slot * 5.2 + hash(i * 31) * 3);
    const tall = tier >= 3 && hash(i * 17) > 0.72, mid = tier >= 2 && hash(i * 5) > 0.5;
    const h = tall ? 14 + hash(i * 41) * 14 : mid ? 6 + hash(i * 43) * 5 : 2.6 + hash(i * 47) * 2.4;
    const w = tall ? 3.2 : mid ? 4.2 : 3.4 + hash(i * 53) * 2;
    const c = mixC(dark, light, 0.25 + hash(i * 59) * 0.35);
    ctx.fillStyle = `rgb(${c})`;
    if (!mid && !tall && world !== 'ignis') { ctx.beginPath(); ctx.ellipse(x * k, 0, w * 0.6 * k, h * 0.8 * k, 0, Math.PI, 0); ctx.fill(); }   // small domes
    else ctx.fillRect((x - w / 2) * k, -h * k, w * k, h * k);
    // lit windows, more of them at night
    if (k > 3) {
      ctx.fillStyle = `rgba(242,194,122,${0.8 * lit})`;
      const rows = Math.floor(h / 1.6);
      for (let r = 0; r < rows; r++) for (let q = 0; q < 2; q++) if (hash(i * 97 + r * 7 + q) < 0.35 + 0.4 * night) ctx.fillRect((x - w / 2 + 0.6 + q * (w - 1.8)) * k, (-h + 0.8 + r * 1.6) * k, 0.6 * k, 0.5 * k);
    }
    if (tall) { ctx.fillStyle = Math.sin(t * 2 + i) > 0.5 ? '#ff5a3c' : '#3a1410'; ctx.fillRect((x - 0.3) * k, (-h - 0.8) * k, 0.6 * k, 0.6 * k); }
  }
  // a city gets a tether mast; a colony gets a road with traffic
  if (tier >= 2) {
    const cars = Math.min(8, Math.floor(pop / 15));
    for (let j = 0; j < cars; j++) {
      const u = (t * (0.01 + hash(j) * 0.012) + hash(j * 3)) % 1, x = (L.left - 40 + u * (span + 80)) * (j % 2 ? 1 : -1);
      ctx.fillStyle = j % 2 ? 'rgba(242,194,122,0.9)' : 'rgba(240,106,44,0.9)'; ctx.fillRect(x * k, -0.5 * k, 1.2 * k, 0.4 * k);
    }
  }
  if (tier >= 3) {
    ctx.strokeStyle = 'rgba(236,231,220,0.55)'; ctx.lineWidth = Math.max(0.6, 0.2 * k);
    const mx = L.left - 24;
    ctx.beginPath(); ctx.moveTo((mx - 3) * k, 0); ctx.lineTo(mx * k, -36 * k); ctx.lineTo((mx + 3) * k, 0); ctx.stroke();
    ctx.fillStyle = Math.sin(t * 1.6) > 0 ? '#ff5a3c' : '#3a1410'; ctx.fillRect((mx - 0.5) * k, -37 * k, 1 * k, 1 * k);
  }
}
// a freighter on its colony pad: parked, lifting off (engines lit, dust thrown out) or settling back down
const FR_VIS = VIS * 0.95;
// the climb is paced to the whole lift-off phase and ends just off the top of the screen, wherever that is: it climbs
// clear out of view as the phase ends (it used to stop at a fixed height, mid-sky on a tall screen, and vanish there)
function freighterAlt(r, top) {
  const A = Math.max(4, r.A || 24), span = A - 3.5;
  if (r.ph === 'liftoff') { const u = Math.min(1, Math.max(0, (r.e - 2.5) / span)); return top * u * u; }
  if (r.ph === 'landing') { const u = Math.min(1, Math.max(0, (r.D - r.e - 1.5) / span)); return top * u * u; }
  return 0;
}
// how far straight up (local -y, in the current drawing units) from (x, y) the edge of the screen is
function upExit(ctx, x, y) {
  const m = ctx.getTransform(), X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f, ux = -m.c, uy = -m.d, W = ctx.canvas.width, H = ctx.canvas.height;
  let t = Infinity;
  if (uy < -1e-9) t = Math.min(t, -Y / uy); else if (uy > 1e-9) t = Math.min(t, (H - Y) / uy);
  if (ux < -1e-9) t = Math.min(t, -X / ux); else if (ux > 1e-9) t = Math.min(t, (W - X) / ux);
  return isFinite(t) && t > 0 ? t : 0;
}
function padFreighter(ctx, px, k, r, t, night) {
  if (r.ph !== 'parked' && r.ph !== 'liftoff' && r.ph !== 'landing') return;
  const top = Math.max(40, Math.min(6000, upExit(ctx, px * k, -0.4 * k) / Math.max(0.01, k) + LA.freighterHeight() * FR_VIS * 1.4)), alt = freighterAlt(r, top), firing = (r.ph === 'liftoff' && r.e > 1.2) || (r.ph === 'landing' && alt > 0.05);
  const legs = r.ph === 'parked' ? 1 : smooth(9, 2, alt);
  // dust thrown off the pad
  if (firing && alt < 60) {
    if (!puffW) { puffW = puffSprite(false); puffF = puffSprite(true); puffD = puffSprite('dark'); }
    const s = 1 - alt / 60;
    for (let j = 0; j < 7; j++) {
      const u = ((t * 0.7 + j / 7) % 1), sd = j % 2 ? 1 : -1, x = px + sd * (3 + u * 18), sz = (2 + u * 5) * k;
      ctx.globalAlpha = 0.5 * s * (1 - u); ctx.drawImage(puffW, x * k - sz, -sz * 0.7 - 0.5 * k, sz * 2, sz * 1.4);
    }
    ctx.globalAlpha = 1;
  }
  ctx.save(); ctx.beginPath(); ctx.rect(px * k - 4000, -8000, 8000, 8000 - 0.4 * k); ctx.clip();      // the exhaust never shows through the pad
  ctx.translate(px * k, (-0.4 - alt) * k);
  const fk = k * FR_VIS;
  { const F0 = LA.FREIGHTER, liftOf = lg => Math.max(0, -F0.eng * fk - Math.cos(lg * (Math.PI - 0.62)) * F0.legL * fk); ctx.translate(0, -(liftOf(1) - liftOf(legs))); }      // (the legs folding away no longer pull it back down mid-climb)
  LA.drawFreighter(ctx, fk, { legs, throttle: firing ? 1 : 0, time: t, night: night > 0.5 });
  if (firing) {
    const F = LA.FREIGHTER, psi = legs * (Math.PI - 0.62), lift = Math.max(0, -F.eng * fk - Math.cos(psi) * F.legL * fk);
    ctx.translate(0, -lift); drawPlume(ctx, F.w * fk * 0.75, 0.8, 0, fk, LA.freighterHeight());
  }
  ctx.restore();
}
// stacked containers, cryo canisters and a propellant sphere that fill up with the yard
function cargoYard(ctx, x0, k, yd, t) {
  const cols = [[176, 104, 62], [92, 98, 108], [150, 152, 150], [70, 84, 104]];
  const n = Math.round(Math.min(1, yd.metal) * 12);
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 4), col = i % 4, w = 4.6, h = 2.1;
    const x = x0 + col * (w + 0.3) - row * 0.8 + (row % 2) * 1.2, y = -row * h;
    const c = cols[(i * 7 + row) % cols.length];
    const g = ctx.createLinearGradient(0, (y - h) * k, 0, y * k); g.addColorStop(0, A.rgba(A.mixC(c, [255, 255, 255], 0.15))); g.addColorStop(1, A.rgba(A.mixC(c, [0, 0, 0], 0.35)));
    ctx.fillStyle = g; ctx.fillRect(x * k, (y - h) * k, w * k, h * k);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let q = 1; q < 6; q++) ctx.fillRect((x + w * q / 6) * k, (y - h) * k, Math.max(0.3, 0.05 * k), h * k);
  }
  // helium-3 canisters (the sage band) and a fuel sphere
  const nh = Math.round(Math.min(1, yd.he3) * 4);
  for (let i = 0; i < nh; i++) { const x = x0 + 19 + i * 1.5; A.vcyl(ctx, x * k, -3.2 * k, 1.1 * k, 3.2 * k, [208, 210, 212]); ctx.fillStyle = '#9fc7b5'; ctx.fillRect(x * k, -2.2 * k, 1.1 * k, Math.max(0.5, 0.25 * k)); }
  if (yd.fuel > 0.02) {
    const r = 1.6 + 1.2 * Math.min(1, yd.fuel);
    ctx.fillStyle = '#4a4d52'; ctx.fillRect((x0 - 3.2 - 0.15) * k, -r * k, 0.3 * k, r * k);
    A.sphere(ctx, (x0 - 3.2) * k, -r * 1.55 * k, r * k, [216, 212, 202]);
    ctx.fillStyle = '#d8a44a'; ctx.fillRect((x0 - 3.2 - r) * k, -r * 1.55 * k, r * 2 * k, Math.max(0.5, 0.22 * k));
  }
  // gantry crane over the stacks
  ctx.strokeStyle = '#6f747c'; ctx.lineWidth = Math.max(0.5, 0.25 * k);
  ctx.beginPath(); ctx.moveTo((x0 - 1) * k, 0); ctx.lineTo((x0 - 1) * k, -8 * k); ctx.lineTo((x0 + 19) * k, -8 * k); ctx.lineTo((x0 + 19) * k, 0); ctx.stroke();
  const u = (Math.sin(t * 0.25) * 0.5 + 0.5) * 16;
  ctx.fillStyle = '#f06a2c'; ctx.fillRect((x0 + u) * k, -8.3 * k, 1.6 * k, 0.6 * k);
  ctx.strokeStyle = 'rgba(160,164,170,0.7)'; ctx.lineWidth = Math.max(0.3, 0.06 * k); ctx.beginPath(); ctx.moveTo((x0 + u + 0.8) * k, -7.7 * k); ctx.lineTo((x0 + u + 0.8) * k, -6.6 * k); ctx.stroke();
}
// a module coming off a lander: [0, 2] s the lander settles; [2, 4.2] it is lowered from the bay; [4.2, 10] a crawler drives
// it over to its plot; [10, 12] it unfolds to full size, kicking up a little dust
export const ARRIVE_MS = 12000;
function arrivalPose(arr, i, x1) {
  if (!arr || arr.idx !== i) return null;
  const u = (performance.now() - arr.at) / 1000; if (u >= ARRIVE_MS / 1000 || u < 0) return null;
  const ez = q => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
  const low = ez((u - 2) / 2.2), drive = ez((u - 4.2) / 5.8), open = ez((u - 10) / 2);
  return { u, x: arr.fromX + (x1 - arr.fromX) * drive, y: -6.5 * (1 - low), s: 0.62 + 0.38 * open, cart: u >= 3.6 && u < 11, cartA: 1 - ez((u - 10.3) / 0.7), driving: u > 4.2 && u < 10, open, hidden: u < 2 };
}
// the city-lights texture, blurred a little and brightened to match: every city covers more than one pixel, so it
// stays steady however the texture is turned and shrunk (made once per texture)
function softLights(tex) {
  if (tex.lightsSoft) return tex.lightsSoft;
  const c = document.createElement('canvas'); c.width = c.height = tex.N; const g = c.getContext('2d');
  g.filter = 'blur(1.4px)'; g.drawImage(tex.lights, 0, 0); g.filter = 'none';
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.9; g.drawImage(c, 0, 0); g.globalAlpha = 1;
  return (tex.lightsSoft = c);
}
// a planet seen in another world's sky: its own surface, clouds and city lights (the same textures the map and the
// flight view use), lit from where the sun really is, with a night side and a thin glow of atmosphere at the limb.
// (cx, cy, r in the context's own units; 'from' is the world the sky belongs to.) It replaced a hand-drawn blue disc
// with three white ovals, which looked like a cartoon next to everything else.
function skyGlobe(ctx, id, cx, cy, r, from) {
  if (r < 1.5) return;
  const UT = sc_UT, b = BODIES[id], tex = texFor(id), half = tex.N / 2, ra = visRot(id, UT);
  // which way the sun is, in this context's own frame (the colony scene is turned to its world's surface)
  const pb = O.bodyAbs(id, UT), [ax, ay] = w2s(pb.x, pb.y), [bx, by] = w2s(0, 0);
  let vx = bx - ax, vy = by - ay; const m = ctx.getTransform(), det = m.a * m.d - m.b * m.c || 1;
  let ux = (m.d * vx - m.c * vy) / det, uy = (-m.b * vx + m.a * vy) / det; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  if (!Number.isFinite(ux) || !Number.isFinite(uy)) { ux = 1; uy = 0; }      // (no view to take the sun's way from yet: drawn on its own)
  ctx.save();
  // the atmosphere's glow just past the limb, on the day side
  if (b.atm) { const g = ctx.createRadialGradient(cx, cy, r * 0.98, cx, cy, r * 1.22); g.addColorStop(0, 'rgba(150,195,255,0.45)'); g.addColorStop(1, 'rgba(120,170,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 1.22, 0, O.TAU); ctx.fill(); }
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, O.TAU); ctx.clip();
  ctx.imageSmoothingEnabled = true;
  const place = (img, extra = 0) => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(ra + extra); ctx.scale(r / half, r / half); ctx.drawImage(img, -half, -half, tex.N, tex.N); ctx.restore(); };
  place(tex.cv);
  if (tex.clouds) { ctx.globalAlpha = 0.85; place(tex.clouds, UT * 2e-5); ctx.globalAlpha = 1; }
  // the night side, with a soft terminator
  const ng = ctx.createLinearGradient(cx + ux * r, cy + uy * r, cx - ux * r, cy - uy * r);
  ng.addColorStop(0, 'rgba(255,248,235,0.08)'); ng.addColorStop(0.44, 'rgba(0,0,0,0)'); ng.addColorStop(0.58, 'rgba(3,5,12,0.8)'); ng.addColorStop(1, 'rgba(3,5,12,0.94)');
  ctx.fillStyle = ng; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  // its cities on the night side
  if (tex.lights && r > 4) {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7;
    ctx.save(); ctx.beginPath();
    // (only past the terminator: a half-plane on the far side from the sun)
    const px = -uy, py = ux, d = r * 0.12;
    ctx.moveTo(cx - ux * d + px * r * 2, cy - uy * d + py * r * 2); ctx.lineTo(cx - ux * d - px * r * 2, cy - uy * d - py * r * 2);
    ctx.lineTo(cx - ux * r * 2 - px * r * 2, cy - uy * r * 2 - py * r * 2); ctx.lineTo(cx - ux * r * 2 + px * r * 2, cy - uy * r * 2 + py * r * 2); ctx.closePath(); ctx.clip();
    place(softLights(tex)); ctx.restore();
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  // the limb darkens a little (it's a ball, not a disc), and a thin bright rim of air on the lit side
  const lg = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r); lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,10,0.35)');
  ctx.fillStyle = lg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
  if (b.atm) { ctx.save(); ctx.strokeStyle = 'rgba(170,210,255,0.5)'; ctx.lineWidth = Math.max(0.6, r * 0.05); ctx.beginPath();
    const a0 = Math.atan2(uy, ux); ctx.arc(cx, cy, r * 0.99, a0 - 1.2, a0 + 1.2); ctx.stroke(); ctx.restore(); }
  void from;
}
// Vesper's colonies have their own buildings (vesper/art/colony.js): Lantern under mounds, Umbra in an ice cliff, Fornax on stilts
let VCOL = null;
if (VES) import('./vesper/art/colony.js').then(m => { VCOL = m; }).catch(e => console.warn('vesper colony art', e));
// the original Vesper scenes painted onto the surface colonies (Lantern, Fornax, Umbra), growing with the colony's rank
let VSKY = null;
if (VES) import('./vesper/art/skydock.js').then(m => { VSKY = m; }).catch(e => console.warn('skydock art', e));
let VCOL2 = null;
export function vesperBelow(ctx, W, H, dpr, v) { if (!VCOL2 || !v || v.kind !== 'outpost' || !VCOL2.hasBelow(v.body)) return null; return VCOL2.card(ctx, v.body, (v.base && v.base.pop) || 0, W, H, dpr); }
if (VES) import('./vesper/art/colony2.js').then(m => { VCOL2 = m; }).catch(e => console.warn('vesper colony scenes', e));
export function drawLunarBase(ctx, mods, k, t, selIdx = -1, hits = null, sx = 0, sy = 0, ang = 0, opt = {}) {
  const L = baseLayout(mods, opt.pop || 0), world = opt.world || 'selene', AW = A.WORLD_ART[world] || A.WORLD_ART.selene;
  const VC = VCOL && VCOL.hasColony(world) ? VCOL : null, N0 = opt.night || 0;
  // the sky over the colony: Rubra's dusty air glows ochre at the horizon; airless worlds get only a faint band of light
  // (it reaches well past the screen's edges at any zoom: a fixed 700 m either side showed as a pale box with hard
  // sides once you zoomed out)
  { const x0 = Math.min((L.left - 700) * k, -6000), x1 = Math.max((L.right + 700) * k, 6000), H = (world === 'rubra' ? 420 : 90) * k;
    const sg = ctx.createLinearGradient(0, 0, 0, -H);
    if (world === 'rubra' && VES) { const nn = 1 - 0.75 * (opt.night || 0); sg.addColorStop(0, `rgba(200,218,232,${0.6 * nn})`); sg.addColorStop(0.25, `rgba(150,180,206,${0.36 * nn})`); sg.addColorStop(0.7, `rgba(70,90,120,${0.12 * nn})`); sg.addColorStop(1, 'rgba(40,50,70,0)'); }      // (Umbra's cold, pale air)
    else if (world === 'rubra') { sg.addColorStop(0, 'rgba(206,140,98,0.62)'); sg.addColorStop(0.25, 'rgba(150,92,66,0.38)'); sg.addColorStop(0.7, 'rgba(70,40,34,0.12)'); sg.addColorStop(1, 'rgba(40,24,22,0)'); }
    else if (world === 'ignis') { sg.addColorStop(0, 'rgba(255,214,170,0.10)'); sg.addColorStop(1, 'rgba(255,214,170,0)'); }
    else { sg.addColorStop(0, 'rgba(200,204,214,0.07)'); sg.addColorStop(1, 'rgba(200,204,214,0)'); }
    ctx.fillStyle = sg; ctx.fillRect(x0, -H, x1 - x0, H); }
  if (!legacyArt && !(VC && world === 'rubra')) A2.colonyBack(ctx, L, k, t, world, opt.night || 0);
  // the planet a moon's colony sees hanging in its sky (Terra over Selene): the real globe, as the map draws it
  if (!legacyArt && BODIES[world] && BODIES[world].parent && BODIES[world].parent !== 'sol') skyGlobe(ctx, BODIES[world].parent, (L.right + 40) * k, -70 * k, 7 * k, world);
  if (k > 1.2) A.colonyHorizon(ctx, L, k, world, opt.night || 0);
  if (VC) VC.vBack(ctx, L, k, t, world, N0);
  if (VC) VC.vTown(ctx, L, k, t, opt.pop || 0, world, N0); else A.colonyTown(ctx, L, k, t, opt.pop || 0, world, opt.night || 0);
  // the ground the colony has worked: rover tracks out to the pad and the mine, scattered rocks, disturbed soil
  { const dk = A.rgba(AW.soilD, 0.55), lt = A.rgba(A.mixC(AW.soil, [255, 255, 255], 0.15), 0.5);
    for (let q = 0; q < 2; q++) { ctx.fillStyle = dk; ctx.fillRect((L.left - 40) * k, (0.35 + q * 0.5) * k, (L.right - L.left + 110) * k, Math.max(0.6, 0.12 * k)); }
    for (let i = 0; i < 40; i++) {
      const x = L.left - 60 + hash(i * 19 + 3) * (L.right - L.left + 140), r = (0.15 + hash(i * 23) * 0.5);
      ctx.fillStyle = hash(i * 7) > 0.5 ? dk : lt; ctx.beginPath(); ctx.ellipse(x * k, (0.2 + hash(i * 5) * 1.6) * k, r * 1.6 * k, r * 0.5 * k, 0, 0, O.TAU); ctx.fill();
    } }
  // graded apron and a pressurised walkway linking the modules
  ctx.fillStyle = A.rgba(A.mixC(A.mixC(AW.soil, [255, 255, 255], 0.08), [12, 14, 20], 0.6 * (opt.night || 0)), 0.9); ctx.fillRect((L.left - 6) * k, -0.25 * k, (L.right - L.left + 12) * k, 0.5 * k);
  // (it goes dark at night with the modules it links: it stood out pale along the whole colony)
  if (!(VC && VC.vWalk(ctx, L, k, world, N0))) {
    A.hcyl(ctx, L.left * k, -2 * k, (L.right - L.left) * k, 1.4 * k, A.mixC(A.mixC(AW.metal, [0, 0, 0], 0.2), [20, 24, 34], 0.72 * (opt.night || 0)), 0.05);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = L.left + 3; x < L.right; x += 3) ctx.fillRect(x * k, -2 * k, Math.max(0.4, 0.06 * k), 1.4 * k);
  }
  // the cargo yard and the landing pads, beyond the right end: one pad per freighter based here
  const fl = sc_freight.filter(x => x.world === world), claimed = (sc_vessels || []).reduce((m, x) => x.kind === 'ship' && x.mission && x.mission.padIdx != null && x.body === world ? Math.max(m, x.mission.padIdx + 1) : m, 0);
  const nPads = Math.max(1, fl.length, claimed);      // (a pad for every incoming lander too)
  const yd = sc_yards[world];
  const yx = L.right + 8;
  if (yd) cargoYard(ctx, yx, k, yd, t);
  let pad0 = L.right + (yd ? 34 : 16);
  // while a module comes off a lander the pads stay where they were (the lander is standing on one), then ease over
  if (opt.arrive) { const u = (performance.now() - opt.arrive.at) / 1000; if (u >= 0 && u < ARRIVE_MS / 1000 + 1.5) pad0 = opt.arrive.pad0 + (pad0 - opt.arrive.pad0) * smooth(ARRIVE_MS / 1000, ARRIVE_MS / 1000 + 1.5, u); }
  // freighters stand on the pads no lander is standing on (a lander that brought a new freighter stood on its pad while
  // it was unloaded, and the freighter lifted off right through it)
  const lpads = new Set((sc_vessels || []).filter(x => x.kind === 'ship' && x.body === world && x.mode === 'landed' && x.mission && x.mission.padIdx != null).map(x => x.mission.padIdx));
  const fpad = []; for (let i = 0, j = 0; j < fl.length; i++) if (!lpads.has(i)) fpad[i] = fl[j++];
  const nAll = Math.max(nPads, fpad.length);
  for (let i = 0; i < nAll; i++) {
    const px = pad0 + i * 24;
    ctx.fillStyle = '#4e5056'; ctx.fillRect((px - 9) * k, -0.4 * k, 18 * k, 0.4 * k);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(px * k, -0.42 * k, 5 * k, 0.12 * k, 0, 0, O.TAU); ctx.fill();   // scorched centre
    ctx.fillStyle = '#f06a2c'; ctx.fillRect((px - 9) * k, -0.42 * k, 1 * k, 0.1 * k); ctx.fillRect((px + 8) * k, -0.42 * k, 1 * k, 0.1 * k);
    const it = fpad[i];
    if (it) padFreighter(ctx, px, k, it.r, t, opt.night || 0);
    // (no parked prop rockets: the only rockets at a colony are real landers, so one never reads as a duplicate)
  }
  // where the sun is, seen from the colony (in its own frame: x along the ground, y down)
  let cSun = null;
  { const [ux, uy] = w2s(0, 0), dx = ux - sx, dy = uy - sy, dl = Math.hypot(dx, dy) || 1, c = Math.cos(ang), sn = Math.sin(ang);
    const h = (dx * c + dy * sn) / dl, e = -(-dx * sn + dy * c) / dl, a = (world === 'rubra' ? 0.22 : 0.34) * (1 - (opt.night || 0)) * smooth(0.02, 0.12, e) * (opt.calm ?? 1);     // (no shadows swinging round under fast warp)
    if (a > 0.01) cSun = { h, e, a }; }
  L.mods.forEach((p) => {
    // a module arriving: the first of its kind rides in on the crawler and unfolds into its building; one that upgrades
    // a building rides in as a crate, and the building grows to its new level once it is unloaded
    const aIdx = opt.arrive && p.idxs.includes(opt.arrive.idx) ? opt.arrive.idx : -1, upg = aIdx >= 0 && aIdx !== p.idxs[0];
    const ap = aIdx >= 0 ? arrivalPose(opt.arrive, aIdx, p.x) : null;
    const before = upg ? Math.min(LEVEL_MAX, p.idxs.indexOf(aIdx)) : p.lvl;
    const lvl = upg && ap && ap.open < 0.5 ? before : p.lvl;
    if (ap && ap.hidden && !upg) return;
    if (ap) {
      // the crawler: a low flatbed on two bogies, with its own little shadow, and dust kicked up behind it as it drives
      const W = upg ? 6 : p.w * 0.62;
      ctx.save(); ctx.translate(ap.x * k, 0); ctx.globalAlpha = ap.cart ? ap.cartA : 0;
      if (ap.cart) {
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, (W / 2 + 1) * k, 0.25 * k, 0, 0, O.TAU); ctx.fill();
        ctx.fillStyle = '#3a3d43'; ctx.fillRect((-W / 2 - 0.6) * k, -1.1 * k, (W + 1.2) * k, 0.45 * k);
        ctx.fillStyle = '#f06a2c'; ctx.fillRect((-W / 2 - 0.6) * k, -1.15 * k, (W + 1.2) * k, Math.max(0.6, 0.08 * k));
        for (const bx of [-W / 2 + 0.6, W / 2 - 0.6]) for (let w2 = -1; w2 <= 1; w2 += 2) {
          const wx = bx + w2 * 0.55, rot = ap.driving ? (ap.x * 2) : 0;
          ctx.fillStyle = '#1d1f23'; ctx.beginPath(); ctx.arc(wx * k, -0.42 * k, 0.42 * k, 0, O.TAU); ctx.fill();
          ctx.strokeStyle = '#6a6f77'; ctx.lineWidth = Math.max(0.5, 0.08 * k); ctx.beginPath(); ctx.moveTo(wx * k, -0.42 * k); ctx.lineTo((wx + Math.cos(rot) * 0.3) * k, (-0.42 + Math.sin(rot) * 0.3) * k); ctx.stroke();
        }
        if (upg && ap.open < 0.5) {      // the upgrade's crate, strapped down, until it is unloaded
          ctx.fillStyle = '#c9c4b8'; ctx.fillRect(-2.4 * k, -3.6 * k, 4.8 * k, 2.5 * k); ctx.fillStyle = '#f06a2c'; ctx.fillRect(-2.4 * k, -2.6 * k, 4.8 * k, Math.max(0.6, 0.2 * k));
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (const sx2 of [-1.2, 1.2]) ctx.fillRect(sx2 * k, -3.6 * k, Math.max(0.5, 0.12 * k), 2.5 * k);
        }
        if (ap.driving) {
          const dir = Math.sign(p.x - opt.arrive.fromX) || 1;
          for (let q = 0; q < 5; q++) { const ph = ((t * 1.6 + q * 0.2) % 1), dx = -dir * (W / 2 + 0.5 + ph * 4), r = (0.4 + ph * 1.6);
            ctx.fillStyle = `rgba(150,140,130,${0.22 * (1 - ph)})`; ctx.beginPath(); ctx.arc(dx * k, (-0.4 - ph * 0.8) * k, r * k, 0, O.TAU); ctx.fill(); }
        }
      }
      ctx.restore();
      // unfolding (or growing a level): a ring of dust settling round its feet
      if (ap.open > 0 && ap.open < 1) { const W2 = p.w;
        ctx.fillStyle = `rgba(150,140,130,${0.25 * (1 - ap.open)})`; ctx.beginPath(); ctx.ellipse(p.x * k, -0.3 * k, (W2 / 2 + 3 * ap.open) * k, (0.6 + ap.open) * k, 0, Math.PI, 0); ctx.fill(); }
    }
    const moving = ap && !upg;
    ctx.save(); ctx.translate((moving ? ap.x : p.x) * k, (moving ? ap.y - (ap.cart ? 1.15 * ap.cartA : 0) : 0) * k);
    if (moving) ctx.scale(ap.s, ap.s);
    const drawn = (VC && VC.vModule(ctx, p.m, p.m === 'hub' ? p.lvl : lvl, p.w, k, t, world, N0)) || !legacyArt && (p.m === 'hub' ? (A2.colonyLevel(ctx, 'hub', p.lvl, k, t, world, opt.night || 0) || A2.colonyModule(ctx, 'hub', p.w, k, t, world, 0, opt.night || 0)) : (A2.colonyLevel(ctx, p.m, lvl, k, t, world, opt.night || 0) || A2.colonyModule(ctx, p.m, p.w, k, t, world, p.i, opt.night || 0)));
    if (!drawn) A.colonyModule(ctx, p.m, k, t, p.i, world);
    if (cSun && !moving) {       // its shadow along the ground, away from the sun (crisper on airless worlds, soft on Rubra)
      const w = p.w, len = Math.min(w * 2.2, w * 0.55 * Math.min(4, (0.25 + Math.abs(cSun.h)) / Math.max(0.1, cSun.e))), dir = cSun.h >= 0 ? -1 : 1;
      const xa = -dir * w / 2, xb = dir * (w / 2 + len), g = ctx.createLinearGradient(xa * k, 0, xb * k, 0);
      g.addColorStop(0, `rgba(0,0,0,${cSun.a})`); g.addColorStop(w / (w + len), `rgba(0,0,0,${cSun.a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(xa * k, 0); ctx.lineTo(xb * k, 0); ctx.lineTo((xb - dir * 1.5) * k, 1.2 * k); ctx.lineTo(xa * k, 1.2 * k); ctx.closePath(); ctx.fill();
    }
    if (p.idxs.includes(selIdx)) { const w = p.w * k; ctx.fillStyle = '#f06a2c'; ctx.fillRect(-w / 2, 0.6 * k, w, Math.max(1.5, 0.4 * k)); }
    ctx.restore();
    if (hits) {
      const c = Math.cos(ang), sn = Math.sin(ang), lx = p.x * k, ly = -4 * k;
      hits.push({ type: 'module', id: hits.baseId, idx: p.i, sx: sx + lx * c - ly * sn, sy: sy + lx * sn + ly * c, r: Math.max(12, p.w * k * 0.5) });
    }
  });
  const scene = VCOL2 && VCOL2.draw(ctx, world, opt.pop || 0, L, k, N0);
  if (!scene) colonyNightLights(ctx, L, k, opt.night || 0);
  if (k > 1.5 && !VES) moonwalks(ctx, L, k, t, world, opt.pop || 0, opt.night || 0, opt.arrive);      // (none on Vesper: no visible humanoids)
  if (VC && !scene) VC.vFront(ctx, L, k, t, world, N0);
  if (!legacyArt && !scene) A2.colonyFront(ctx, L, k, t, world, opt.night || 0);
}
// after dark the colony keeps its floodlights on: warm pools of light on the ground in front of each module
function colonyNightLights(ctx, L, k, night) {
  if (night < 0.05) return;
  for (const p of L.mods) {
    const w = p.w || LMOD_W[p.m] || 12, g = ctx.createRadialGradient(p.x * k, 0, 0, p.x * k, 0, w * 0.75 * k);
    g.addColorStop(0, `rgba(255,214,150,${0.34 * night})`); g.addColorStop(0.5, `rgba(255,200,130,${0.13 * night})`); g.addColorStop(1, 'rgba(255,200,130,0)');
    ctx.save(); ctx.scale(1, 0.26); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x * k, 0, w * 0.75 * k, 0, O.TAU); ctx.fill(); ctx.restore();
  }
}
// moonwalks: now and then colonists in suits come out of the hub's airlock, bound over to one of the modules (a long,
// floaty low-gravity lope on Selene, a heavier step on Rubra), work there a while (kneeling, a tool sparking) and walk
// back, leaving bootprints that fade. More of them go out as the colony grows; a colony with nobody in it has none.
// Runs on real time, never the game clock, so time warp can't send them racing about.
function moonwalks(ctx, L, k, t, world, pop, night, arrive) {
  if (pop < 1) return;
  const others = L.mods.filter(p => p.m !== 'hub'); if (!others.length) return;
  const n = Math.min(4, 1 + Math.floor(pop / 10)), lowG = world !== 'rubra';
  const crewed = L.mods.filter(p => ['hub', 'hab', 'habx', 'lab', 'tower', 'farm'].includes(p.m));
  for (let j = 0; j < n; j++) {
    const P = 52 + j * 19, seed = j * 37.3 + 11, cyc = Math.floor((t + seed) / P), u = (t + seed) - cyc * P;
    const tg = others[Math.floor(hash(cyc * 7 + j * 13) * others.length)];
    if (arrive && tg.idxs && tg.idxs[0] === arrive.idx) continue;            // (not out to a building that is still arriving)
    // out of the airlock of the nearest crewed module (not the one being worked on), so walks happen all over the colony
    const src = crewed.filter(p => p !== tg).reduce((a, p) => !a || Math.abs(p.x - tg.x) < Math.abs(a.x - tg.x) ? p : a, null) || L.mods[0];
    const x0 = src.x + Math.sign(tg.x - src.x || 1) * (src.w || 12) * 0.36;
    const x1 = tg.x + (tg.x > x0 ? -1 : 1) * ((tg.w || 12) * 0.3) + (hash(cyc + j) - 0.5) * 2;
    const dist = Math.abs(x1 - x0), spd = lowG ? 1.6 : 1.3, tw = dist / spd, work = 9 + hash(cyc * 3 + j) * 8;
    const out = 2.5, total = out + tw + work + tw + 2.5;
    if (u > total) continue;                                              // indoors for the rest of the cycle
    const ez = q => Math.max(0, Math.min(1, q));
    let x, phase, dir = Math.sign(x1 - x0) || 1, walking = false, kneel = 0;
    if (u < out) { x = x0; phase = 'hatch'; }
    else if (u < out + tw) { x = x0 + (x1 - x0) * ez((u - out) / tw); walking = true; }
    else if (u < out + tw + work) { x = x1; phase = 'work'; kneel = Math.min(1, (u - out - tw) / 1.2, (out + tw + work - u) / 1.2); }
    else if (u < out + tw + work + tw) { x = x1 + (x0 - x1) * ez((u - out - tw - work) / tw); walking = true; dir = -dir; }
    else { x = x0; phase = 'hatch'; }
    const fade = Math.min(1, u / 1.2, (total - u) / 1.2);                 // stepping out of / back into the airlock
    // bootprints: from the hatch out to the farthest point reached this trip, darker where the walker passed lately
    const far = u < out + tw ? x : x1, ps = Math.sign(far - x0) || 1;
    for (let q = 0.8; q < Math.abs(far - x0); q += 0.75) {
      const px = x0 + ps * q, age = 1 - q / Math.max(1, Math.abs(far - x0));
      ctx.fillStyle = `rgba(0,0,0,${(0.1 + 0.12 * (1 - age)) * Math.min(1, (total - u) / 6 + 0.25)})`;
      ctx.fillRect((px - 0.12) * k, (0.35 + ((q / 0.75) % 2) * 0.22) * k, 0.24 * k, Math.max(0.5, 0.1 * k));
    }
    // the hop: a floaty arc each stride on Selene, a small bob on Rubra
    const st = (t + seed) * (lowG ? 1.25 : 1.9), hop = walking ? Math.abs(Math.sin(st * Math.PI)) * (lowG ? 0.45 : 0.1) : 0;
    const s = 0.62, y = 0.45 - hop + kneel * 0.32 * s;
    ctx.save(); ctx.translate(x * k, y * k); ctx.scale(dir, 1); ctx.globalAlpha = fade;
    if (night > 0.2) {                                                    // the helmet lamp, a cone over the ground ahead
      const g = ctx.createLinearGradient(0, 0, 4.5 * k, 0); g.addColorStop(0, `rgba(255,246,220,${0.28 * night})`); g.addColorStop(1, 'rgba(255,246,220,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(s * 0.3 * k, -s * 2.25 * k); ctx.lineTo(4.5 * k, -0.1 * k + hop * k); ctx.lineTo(4.5 * k, 0.5 * k + hop * k); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, (hop - kneel * 0.32 * s + 0.05) * k, s * 0.7 * k, s * 0.12 * k, 0, 0, O.TAU); ctx.fill();   // its shadow
    const suit = '#ecebe6', suitD = '#c9c7c0', sw = walking ? Math.sin(st * Math.PI * 2) * 0.5 : 0;
    ctx.strokeStyle = suit; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(0.8, s * 0.36 * k);
    ctx.beginPath();                                                      // legs (bent when kneeling)
    if (kneel > 0.5) { ctx.moveTo(-s * 0.15 * k, -s * 0.5 * k); ctx.lineTo(s * 0.45 * k, -s * 0.1 * k); ctx.lineTo(s * 0.1 * k, 0); ctx.moveTo(s * 0.15 * k, -s * 0.5 * k); ctx.lineTo(-s * 0.4 * k, 0); }
    else { ctx.moveTo(-s * 0.12 * k, -s * 0.55 * k); ctx.lineTo((-s * 0.12 + sw * s * 0.6) * k, 0); ctx.moveTo(s * 0.12 * k, -s * 0.55 * k); ctx.lineTo((s * 0.12 - sw * s * 0.6) * k, 0); }
    ctx.stroke();
    ctx.fillStyle = suitD; ctx.fillRect(-s * 0.95 * k, -s * 1.95 * k, s * 0.42 * k, s * 1.2 * k);          // life-support pack
    ctx.fillStyle = suit; ctx.fillRect(-s * 0.55 * k, -s * 2.0 * k, s * 1.1 * k, s * 1.5 * k);              // torso
    ctx.fillStyle = '#f06a2c'; ctx.fillRect(-s * 0.55 * k, -s * 1.35 * k, s * 1.1 * k, Math.max(0.5, s * 0.1 * k));
    ctx.fillStyle = suit; ctx.beginPath(); ctx.arc(0, -s * 2.38 * k, s * 0.5 * k, 0, O.TAU); ctx.fill();     // helmet, gold visor
    ctx.fillStyle = 'rgba(214,164,60,0.95)'; ctx.beginPath(); ctx.arc(s * 0.14 * k, -s * 2.38 * k, s * 0.32 * k, -1.2, 1.2); ctx.fill();
    ctx.strokeStyle = suit; ctx.lineWidth = Math.max(0.7, s * 0.28 * k); ctx.beginPath();                  // arms: swinging, or reaching in to work
    const reach = phase === 'work' ? Math.sin(t * 2.3 + j) * 0.25 : -sw * 0.5;
    ctx.moveTo(s * 0.3 * k, -s * 1.75 * k); ctx.lineTo((s * 0.75 + (phase === 'work' ? 0.35 : 0)) * k, (-s * 1.05 + reach * s) * k); ctx.stroke();
    ctx.lineCap = 'butt';
    if (phase === 'work' && kneel > 0.8 && Math.sin(t * 9 + j * 3) > 0.6) {     // a tool sparking now and then
      ctx.fillStyle = 'rgba(255,214,120,0.95)'; for (let q = 0; q < 4; q++) { const a = hash(Math.floor(t * 12) + q) * 2.4 - 1.9, r = 0.25 + hash(Math.floor(t * 12) * 3 + q) * 0.5; ctx.fillRect((s * 1.1 + Math.cos(a) * r) * k, (-s * 1.0 + Math.sin(a) * r) * k, Math.max(0.6, 0.06 * k), Math.max(0.6, 0.06 * k)); }
    }
    ctx.fillStyle = 'rgba(255,250,230,0.95)'; ctx.fillRect(s * 0.32 * k, -s * 2.45 * k, s * 0.2 * k, s * 0.13 * k);   // helmet light
    ctx.restore();
  }
}
function lunarModule(ctx, m, k, t, i, world = 'selene') {
  const metal = (x0, w, h, c0, c1) => { const g = ctx.createLinearGradient(0, -h * k, 0, 0); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fillRect(x0 * k, -h * k, w * k, h * k); };
  const dome = (x0, r, lit) => {
    const g = ctx.createRadialGradient((x0 - r * 0.35) * k, -r * 0.55 * k, r * 0.1 * k, x0 * k, 0, r * k);
    g.addColorStop(0, '#f4f5f7'); g.addColorStop(0.6, '#a9aeb5'); g.addColorStop(1, '#4b5058');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x0 * k, 0, r * k, Math.PI, 0); ctx.fill(); ctx.shadowBlur = 0;
    if (lit) { ctx.fillStyle = 'rgba(242,194,122,0.85)'; for (let j = -1; j <= 1; j++) ctx.fillRect((x0 + j * r * 0.35 - 0.4) * k, -r * 0.42 * k, 0.8 * k, 0.5 * k); }
  };
  switch (m) {
    case 'hub':
      dome(0, 7.5, true);
      ctx.fillStyle = '#5b6068'; ctx.fillRect(-0.2 * k, -11.5 * k, 0.4 * k, 4 * k);
      ctx.fillStyle = Math.sin(t * 2.4) > 0.6 ? '#ff5a3c' : '#40160e'; ctx.fillRect(-0.4 * k, -11.9 * k, 0.8 * k, 0.8 * k);
      ctx.fillStyle = '#e9eaec'; ctx.beginPath(); ctx.ellipse(3 * k, -8.2 * k, 1.6 * k, 0.6 * k, -0.5, 0, O.TAU); ctx.fill();
      ctx.fillStyle = '#f06a2c'; ctx.fillRect(-7.5 * k, -1.2 * k, 15 * k, Math.max(0.6, 0.18 * k));
      break;
    case 'hab':
      metal(-7, 14, 4.2, '#eef0f2', '#6f747c'); ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.fillStyle = '#d9dce0'; ctx.ellipse(-7 * k, -2.1 * k, 1 * k, 2.1 * k, 0, 0, O.TAU); ctx.ellipse(7 * k, -2.1 * k, 1 * k, 2.1 * k, 0, 0, O.TAU); ctx.fill();
      ctx.fillStyle = `rgba(242,194,122,${0.75 + Math.sin(t * 0.6 + i) * 0.1})`; for (let j = 0; j < 5; j++) ctx.fillRect((-5.5 + j * 2.5) * k, -3 * k, 1 * k, 0.7 * k);
      ctx.fillStyle = 'rgba(90,85,75,0.9)'; ctx.fillRect(-7.5 * k, -0.9 * k, 15 * k, 0.9 * k);      // regolith banked against it
      break;
    case 'mine': {
      ctx.strokeStyle = '#8f98a4'; ctx.lineWidth = Math.max(0.6, 0.3 * k);
      ctx.beginPath(); ctx.moveTo(-4 * k, 0); ctx.lineTo(-1 * k, -11 * k); ctx.lineTo(2 * k, 0); ctx.moveTo(-3 * k, -4 * k); ctx.lineTo(1.3 * k, -4 * k); ctx.stroke();
      ctx.fillStyle = '#c9a46a'; ctx.fillRect(-2 * k, (-10 + Math.abs(Math.sin(t * 1.4 + i)) * 6) * k, 2 * k, 1.4 * k);
      ctx.fillStyle = '#4a4036'; ctx.beginPath(); ctx.moveTo(1 * k, 0); ctx.quadraticCurveTo(4.5 * k, -4 * k, 6.5 * k, 0); ctx.fill();
      metal(-6.5, 3, 3, '#a9aeb5', '#4b5058');
      break;
    }
    case 'ice': {
      for (const x of [-3, 2.5]) { const r = 2.6; const g = ctx.createRadialGradient((x - 1) * k, -r * 1.3 * k, 0.3 * k, x * k, -r * k, r * k); g.addColorStop(0, '#f6fbff'); g.addColorStop(1, '#5a6a7a'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x * k, -r * k, r * k, 0, O.TAU); ctx.fill(); }
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#5b6068'; ctx.fillRect(5 * k, -7 * k, 0.6 * k, 7 * k);
      const ph = (t * 0.4 + i) % 1; ctx.fillStyle = `rgba(220,235,255,${0.25 * (1 - ph)})`; ctx.beginPath(); ctx.arc(5.3 * k, (-7.5 - ph * 5) * k, (0.8 + ph * 2) * k, 0, O.TAU); ctx.fill();
      break;
    }
    case 'lab':
      dome(0, 5.2, true);
      ctx.save(); ctx.translate(3.5 * k, -6 * k); ctx.rotate(-0.6 + Math.sin(t * 0.2 + i) * 0.3);
      ctx.fillStyle = '#e9eaec'; ctx.beginPath(); ctx.ellipse(0, 0, 2.2 * k, 0.8 * k, 0, Math.PI, 0); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#8fa8d0'; ctx.fillRect(-5.2 * k, -1.2 * k, 10.4 * k, Math.max(0.6, 0.18 * k));
      break;
    case 'he3': {
      // sifting plant: hopper, a conveyor, a squat processing block with the He-3 stripe
      metal(-6, 7, 4.6, '#d4d6da', '#5b6068');
      ctx.fillStyle = '#9fc7b5'; ctx.fillRect(-6 * k, -2.2 * k, 7 * k, Math.max(0.6, 0.3 * k));
      ctx.fillStyle = '#5b6068'; ctx.beginPath(); ctx.moveTo(2 * k, -6 * k); ctx.lineTo(6 * k, -6 * k); ctx.lineTo(5 * k, -3.4 * k); ctx.lineTo(3 * k, -3.4 * k); ctx.fill();
      ctx.strokeStyle = '#8f98a4'; ctx.lineWidth = Math.max(0.5, 0.2 * k); ctx.beginPath(); ctx.moveTo(1 * k, -4.4 * k); ctx.lineTo(6.5 * k, -1 * k); ctx.stroke();
      const u = (t * 0.3 + i * 0.37) % 1; ctx.fillStyle = '#4a4036'; ctx.fillRect((1 + u * 5) * k, (-4.6 + u * 3.3) * k, 0.8 * k, 0.5 * k);
      ctx.fillStyle = '#e9eaec'; ctx.fillRect(-4.8 * k, -7.4 * k, 1 * k, 2.8 * k); ctx.fillRect(-2.6 * k, -6.6 * k, 1 * k, 2 * k);
      break;
    }
    case 'farm': {
      // greenhouse: a long arched tunnel with growing beds
      ctx.fillStyle = 'rgba(214,228,220,0.35)'; ctx.beginPath(); ctx.moveTo(-9 * k, 0); ctx.lineTo(-9 * k, -2.8 * k); ctx.quadraticCurveTo(0, -7.2 * k, 9 * k, -2.8 * k); ctx.lineTo(9 * k, 0); ctx.fill();
      ctx.fillStyle = '#5f8a4e'; for (let j = 0; j < 6; j++) ctx.fillRect((-8 + j * 2.8) * k, -1.6 * k, 2 * k, 1.1 * k);
      ctx.fillStyle = 'rgba(240,235,220,0.5)'; for (let j = -2; j <= 2; j++) ctx.fillRect((j * 3.6 - 0.1) * k, (-5.2 + Math.abs(j) * 0.9) * k, 0.2 * k, (5.2 - Math.abs(j) * 0.9) * k);
      ctx.strokeStyle = '#d9dce0'; ctx.lineWidth = Math.max(0.5, 0.15 * k); ctx.beginPath(); ctx.moveTo(-9 * k, -2.8 * k); ctx.quadraticCurveTo(0, -7.2 * k, 9 * k, -2.8 * k); ctx.stroke();
      break;
    }
    case 'solar': {
      for (let j = 0; j < 4; j++) {
        const x = -6 + j * 4;
        ctx.fillStyle = '#5b6068'; ctx.fillRect((x - 0.15) * k, -2.4 * k, 0.3 * k, 2.4 * k);
        ctx.save(); ctx.translate(x * k, -2.6 * k); ctx.rotate(-0.5);
        ctx.fillStyle = '#26324a'; ctx.fillRect(-1.9 * k, -0.3 * k, 3.8 * k, 0.6 * k);
        ctx.fillStyle = 'rgba(236,231,220,0.35)'; ctx.fillRect(-1.9 * k, -0.3 * k, 3.8 * k, Math.max(0.4, 0.1 * k));
        ctx.restore();
      }
      break;
    }
  }
}
// the Jovus refinery: a truss spine with modules hung along it, a turning habitat ring, a reactor on a long boom
// (sunlight is weak out here) with big radiators, and skimmer booms trailing down toward the clouds
// the Aurelia Skyhook up close: the cloud tops its scoop skims, as the top of the planet itself. A band of banded haze
// that follows the planet's curve across the whole view, its top at the scoop's height (it was a small lens of cloud
// floating under the scoop, well above the planet's real edge). Drawn in screen space, before the base.
function skyhookDeck(ctx, v, sx, sy, sa, k, t) {
  // (against the planet as it is drawn: the stand-in one, smaller and further down, once the real one is far below)
  const W = T.W, H = T.H, bg = backdropGeo && backdropGeo.body === v.body ? backdropGeo : null, p = O.bodyAbs(v.body, sc_UT);
  const [cx, cy] = bg ? [bg.x, bg.y] : w2s(p.x, p.y), Rp = bg ? bg.r : BODIES[v.body].R * T.scale;
  // the scoop: SKY_TIP below the hub, along the base's own "down"
  const dn = (A2.SKY_TIP + 3.4) * k, px = sx - Math.sin(sa) * dn, py = sy + Math.cos(sa) * dn;
  // (its height over the planet's centre, counted along the tether: zoomed in, the scoop can hang down past the middle
  // of the small stand-in planet)
  const rS = Math.hypot(sx - cx, sy - cy) - dn;
  // the deck's top is the planet's edge (or the scoop's height, if the scoop hangs above it), and it reaches well down
  // past the scoop, thinning out over the planet below
  const r0 = Math.max(Rp, rS + 2 * k), rIn = Math.max(1, Math.min(rS - 40 * k, r0 - Math.max(70 * k, H * 0.6)));
  if (!(r0 > 10)) return;
  const a0 = Math.atan2(H / 2 - cy, W / 2 - cx), hs = Math.min(Math.PI, Math.hypot(W, H) * 1.3 / r0 + 0.02), N = 120;
  const top = r0 + 1.5 * k, span = top - rIn, f = q => Math.max(0, Math.min(1, 1 - q / span));
  const edge = a => top + (Math.sin(a * r0 / k * 0.35 + t * 0.6) * 0.5 + Math.sin(a * r0 / k * 0.9 - t) * 0.25) * k;
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, rIn, cx, cy, top);
  g.addColorStop(0, `rgba(${VES ? '30,90,120' : '196,166,124'},0)`);      // (under Nerea's harbour: the open ocean, not Aurelia's gold cloud)
  g.addColorStop(f(Math.min(span * 0.85, r0 - rS + 30 * k)), `rgba(${VES ? '36,104,136' : '200,170,128'},0.7)`);
  g.addColorStop(f(Math.min(span * 0.4, 10 * k)), `rgba(${VES ? '70,140,168' : '216,192,152'},0.85)`);
  g.addColorStop(f(2.5 * k), `rgba(${VES ? '150,200,214' : '228,208,172'},0.55)`);
  g.addColorStop(1, `rgba(${VES ? '226,238,240' : '228,208,172'},0)`);
  ctx.fillStyle = g; ctx.beginPath();
  for (let i = 0; i <= N; i++) { const a = a0 - hs + 2 * hs * i / N, r = edge(a); i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  for (let i = N; i >= 0; i--) { const a = a0 - hs + 2 * hs * i / N; ctx.lineTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn); }
  ctx.closePath(); ctx.fill();
  // soft bands in the cloud tops, drifting slowly along the curve
  ctx.lineWidth = Math.max(1, 1.4 * k);
  for (let j = 1; j <= 7; j++) {
    const rr = r0 - j * j * 1.4 * k; if (rr < rIn + span * 0.2) break;
    ctx.strokeStyle = `rgba(${j % 2 ? (VES ? '236,244,246' : '240,224,194') : (VES ? '20,70,96' : '168,136,98')},${0.18 / Math.sqrt(j)})`; ctx.beginPath();
    for (let i = 0; i <= N; i++) { const a = a0 - hs + 2 * hs * i / N, w = Math.sin(a * rr / k * 0.12 + j * 1.7 + t * 0.15 * (j % 2 ? 1 : -1)) * 0.6 * k, x = cx + Math.cos(a) * (rr + w), y = cy + Math.sin(a) * (rr + w);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  }
  // where the scoop bites in: a brighter churn of cloud round it
  const cg = ctx.createRadialGradient(px, py, 0, px, py, 14 * k); cg.addColorStop(0, `rgba(${VES ? '244,250,252' : '246,232,206'},0.35)`); cg.addColorStop(1, `rgba(${VES ? '244,250,252' : '246,232,206'},0)`);
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(px, py, 14 * k, 0, O.TAU); ctx.fill();
  ctx.restore();
}
function skyhookTether(ctx, k, t) {
  const L = 900, sw = Math.sin(t * 0.35) * 0.04;                 // a slow pendulum swing
  ctx.save(); ctx.rotate(sw);
  ctx.strokeStyle = 'rgba(220,214,200,0.75)'; ctx.lineWidth = Math.max(0.8, 1.2 * k);
  ctx.beginPath(); ctx.moveTo(0, 12 * k); ctx.lineTo(0, L * k); ctx.stroke();
  // marker beads along the tether
  ctx.fillStyle = '#f06a2c'; for (let y = 120; y < L; y += 160) ctx.fillRect(-Math.max(1, 2 * k), y * k, Math.max(2, 4 * k), Math.max(1, 2 * k));
  // the scoop: a funnel with its mouth facing along the orbit, glowing faintly where it bites into the haze
  ctx.translate(0, L * k);
  const S = Math.max(4, 22 * k);
  ctx.fillStyle = '#c9c4b8'; ctx.beginPath(); ctx.moveTo(-S * 0.3, -S * 0.3); ctx.lineTo(S * 0.9, -S * 0.7); ctx.lineTo(S * 0.9, S * 0.7); ctx.lineTo(-S * 0.3, S * 0.3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(220,188,164,0.9)'; ctx.fillRect(S * 0.82, -S * 0.7, S * 0.12, S * 1.4);
  const g = ctx.createRadialGradient(S, 0, 0, S, 0, S * 2.2); g.addColorStop(0, `rgba(255,190,140,${0.35 + 0.1 * Math.sin(t * 3)})`); g.addColorStop(1, 'rgba(255,190,140,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(S, 0, S * 2.2, 0, O.TAU); ctx.fill();
  ctx.restore();
}
export function drawOrbitalBase(ctx, mods, k, t, selIdx = -1, hits = null, sx = 0, sy = 0, ang = 0, pop = 0, body = 'jovus', noDeck = false) {
  if (legacyArt || !A2.orbitalBase(ctx, body, mods, k, t, selIdx, hits, sx, sy, ang, K.night(), noDeck, pop)) A.refinery(ctx, mods, k, t, selIdx, hits, sx, sy, ang, pop);
  // tankers berthed below the spine; they drift out on departure and in on arrival
  sc_freight.filter(x => x.world === 'jovus').forEach((x, i) => {
    const r = x.r; if (r.ph !== 'parked' && r.ph !== 'liftoff' && r.ph !== 'landing') return;
    const d = r.ph === 'liftoff' ? Math.pow(Math.max(0, r.e - 2), 2) * 0.8 : r.ph === 'landing' ? Math.pow(Math.max(0, r.D - r.e - 2), 2) * 0.8 : 0;
    const fk = k * VIS * 0.95;
    const H = LA.freighterHeight() * fk;
    const half = (14 + mods.length * 8) / 2, px = (half - 7 - i * 11) * k;
    // its docking port: a short pressurised collar down from the spine, flanged at both ends, that the freighter's nose
    // mates with (it hung below the spine with a gap, as if floating free)
    const cw = 1.5 * k, y0 = 1.5 * k, y1 = 4.15 * k;
    const cg = ctx.createLinearGradient(px - cw / 2, 0, px + cw / 2, 0); cg.addColorStop(0, '#8e9299'); cg.addColorStop(0.45, '#d9d6cd'); cg.addColorStop(1, '#6d7178');
    ctx.fillStyle = cg; ctx.fillRect(px - cw / 2, y0, cw, y1 - y0);
    ctx.fillStyle = '#5c6067'; ctx.fillRect(px - cw * 0.7, y0, cw * 1.4, Math.max(1, 0.32 * k)); ctx.fillRect(px - cw * 0.7, y1 - Math.max(1, 0.32 * k), cw * 1.4, Math.max(1, 0.32 * k));
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let q = 1; q < 3; q++) ctx.fillRect(px - cw / 2, y0 + (y1 - y0) * q / 3, cw, Math.max(0.5, 0.08 * k));
    ctx.save(); ctx.translate(px, (4 + d) * k + H);
    LA.drawFreighter(ctx, fk, { legs: 0, time: t });
    ctx.restore();
  });
}
// where landing pad i sits along the ground from a base's hub (local metres; + is toward increasing surface angle)
export function padX(base, i, yard) { const L = baseLayout(base.base ? base.base.modules : ['hub'], (base.base && base.base.pop) || 0); return L.right + (yard ? 34 : 16) + i * 24; }
// the stretch of ground a surface base covers, cargo yard and freighter pads included (local metres along the surface)
export function baseExtent(v) {
  const L = baseLayout(v.base ? v.base.modules : ['hub'], (v.base && v.base.pop) || 0);
  const nf = sc_freight.filter(x => x.world === v.body).length, yd = !!sc_yards[v.body];
  const right = L.right + (yd ? 34 : 16) + Math.max(0, nf - 1) * 24 + 30;
  return { left: L.left - 4, right, modL: L.left, modR: L.right };
}
// the point a colony view centres on: the whole site (modules, cargo yard and pads) at the usual zoom, sliding over
// to the modules themselves as you zoom in (zoomed right in it used to sit on the cargo crane, the habitats off-screen)
export function baseMid(E, closeMul) {
  const f = Math.max(0, Math.min(1, (closeMul - 1) / 1.5)), q = f * f * (3 - 2 * f);
  return (E.left + E.right) / 2 + ((E.modL + E.modR) / 2 - (E.left + E.right) / 2) * q;
}
export function baseAnchor(v, vessels) {
  return vessels.filter(x => x.kind === 'outpost' && x.body === v.body).sort((a, b) => a.id - b.id)[0] || v;
}
// close-up in space: the world below drawn on its own (much smaller) scale, so it reads as a horizon
let inBackdrop = false;
function drawBackdrop(ctx, cs, UT, hitsIgnored) {
  inBackdrop = true; try { drawBackdrop0(ctx, cs, UT, hitsIgnored); } finally { inBackdrop = false; }
}
function drawBackdrop0(ctx, cs, UT, hitsIgnored) {
  const saved = { ...T };
  const sB = T.H * 0.3 / Math.max(cs.alt, 15e3);
  setView(T.cx, T.cy, sB, T.rot, T.W, T.H, T.oy);
  drawBody(ctx, cs.body, UT, hitsIgnored, false, null);
  const b = BODIES[cs.body];
  if (b.parent && b.parent !== 'sol') drawBody(ctx, b.parent, UT, hitsIgnored, false, null);
  for (const k of b.children || []) drawBody(ctx, k, UT, hitsIgnored, false, null);
  setView(saved.cx, saved.cy, saved.scale, saved.rot, saved.W, saved.H, saved.oy);
}
