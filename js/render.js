// Grim Frontier — canvas rendering: flight view (sky, clouds, smoke), orbit/system map, textured planets,
// rockets with fairings and plumes, effects, and the base panorama.
import { BODIES, PARTS, HOME, LAUNCH_SITE } from './data.js';
import * as O from './orbit.js';
import * as V from './vessel.js';

// ---------------------------------------------------------------- view transform
// World is y-up. The screen is mirrored horizontally so that "east" (the way planets spin) is to the right
// when the local "up" points up the screen.
const T = { cx: 0, cy: 0, c: 1, s: 0, scale: 1, rot: 0, W: 1, H: 1 };
export function setView(cx, cy, scale, rot, W, H) {
  T.cx = cx; T.cy = cy; T.scale = scale; T.rot = rot; T.c = Math.cos(rot); T.s = Math.sin(rot); T.W = W; T.H = H;
}
export function w2s(x, y) {
  const dx = x - T.cx, dy = y - T.cy;
  const rx = dx * T.c - dy * T.s, ry = dx * T.s + dy * T.c;
  return [T.W / 2 - rx * T.scale, T.H / 2 - ry * T.scale];
}
export function s2w(sx, sy) {
  const rx = (T.W / 2 - sx) / T.scale, ry = (T.H / 2 - sy) / T.scale;
  return [T.cx + rx * T.c + ry * T.s, T.cy - rx * T.s + ry * T.c];
}
// canvas rotation that turns "up the screen" into world angle a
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
  terra:   [[38, 98, 182], [150, 192, 232], [244, 146, 84], [5, 8, 16], [16, 26, 46]],
  aurelia: [[150, 128, 84], [222, 196, 140], [240, 170, 90], [14, 10, 6], [40, 30, 18]],
  rubra:   [[120, 92, 80], [214, 170, 130], [110, 150, 200], [8, 6, 6], [30, 20, 18]],
  jovus:   [[120, 100, 80], [200, 175, 140], [230, 150, 90], [8, 7, 6], [30, 26, 20]],
};
const GROUND = { terra: [[44, 60, 40], [20, 26, 20]], selene: [[96, 96, 96], [40, 40, 40]], rubra: [[120, 66, 46], [46, 24, 18]],
                 aurelia: [[120, 104, 70], [46, 40, 28]], ignis: [[82, 72, 62], [34, 30, 26]], jovus: [[110, 90, 60], [40, 34, 24]] };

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
const TEX = {};
function texFor(id) {
  if (TEX[id]) return TEX[id];
  const N = id === 'terra' || id === 'jovus' ? 512 : 256, c = N / 2;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'), img = g.createImageData(N, N), d = img.data;
  const nz = makeNoise(id.length * 131 + id.charCodeAt(0) * 7), nz2 = makeNoise(id.charCodeAt(1) * 53 + 11);
  let lights = null, ld = null, clouds = null, cd = null;
  if (id === 'terra') {
    lights = g.createImageData(N, N); ld = lights.data;
    clouds = g.createImageData(N, N); cd = clouds.data;
  }
  const craters = [];
  if (id === 'selene' || id === 'ignis') { const r = mulberry(id.length * 17); for (let i = 0; i < 70; i++) craters.push([r() * 2 - 1, r() * 2 - 1, 0.015 + Math.pow(r(), 3) * 0.16]); }
  const spot = [0.42, -0.18];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x - c) / c, v = (y - c) / c, rr = Math.hypot(u, v), i = (y * N + x) * 4;
    if (rr > 1.06) { d[i + 3] = 0; continue; }
    let col;
    const n = nz(u * 3 + 10, v * 3 + 10), m = nz2(u * 7, v * 7, 4);
    if (id === 'terra') {
      const land = n + (m - 0.5) * 0.18 - 0.04 * (rr > 0.85 ? 1 : 0);
      const capE = 0.1 + (m - 0.5) * 0.08 + (n - 0.5) * 0.05;
      const cap = rr < capE;
      if (cap) col = mixC([232, 238, 244], [200, 214, 226], smooth(capE - 0.03, capE, rr));
      else if (land > 0.53) {
        const h = smooth(0.53, 0.75, land), dry = nz2(u * 2 + 3, v * 2 - 2, 3);
        col = mixC(mixC([52, 84, 50], [126, 116, 74], smooth(0.45, 0.7, dry)), [150, 140, 120], h * 0.55);
        if (land < 0.545) col = mixC(col, [190, 180, 140], 0.35);           // beaches
        if (hash(x * 7919 + y * 104729) < 0.06 * (1 - h) && ld) { ld[i] = 255; ld[i + 1] = 200; ld[i + 2] = 120; ld[i + 3] = 120 + hash(x + y * 31) * 135; }
      } else {
        const deep = smooth(0.53, 0.3, land);
        col = mixC([34, 92, 140], [10, 34, 70], deep);
      }
      if (cd) {
        const cl = nz2(u * 4 + 50 + Math.sin(v * 3) * 0.6, v * 4 - 20, 5);
        const a = smooth(0.5, 0.75, cl) * 235;
        cd[i] = 250; cd[i + 1] = 252; cd[i + 2] = 255; cd[i + 3] = a;
      }
    } else if (id === 'selene' || id === 'ignis') {
      const base = id === 'selene' ? [150, 150, 152] : [104, 92, 80];
      const mare = smooth(0.5, 0.62, nz(u * 1.6 + 4, v * 1.6 - 2, 4));
      col = mixC(base, id === 'selene' ? [82, 84, 88] : [60, 50, 44], mare * 0.8);
      col = mixC(col, [0, 0, 0], (0.5 - m) * 0.25);
      for (const [cx2, cy2, cr] of craters) {
        const dd = Math.hypot(u - cx2, v - cy2) / cr;
        if (dd < 1.15) {
          const lit = ((u - cx2) * -0.7 + (v - cy2) * -0.7) / cr;      // fake rim lighting
          if (dd < 0.85) col = mixC(col, [0, 0, 0], 0.18 - lit * 0.12);
          else col = mixC(col, [255, 255, 255], 0.16 + lit * 0.1);
        }
      }
      if (id === 'ignis') col = mixC(col, [180, 120, 70], smooth(0.62, 0.8, m) * 0.4);
    } else if (id === 'rubra') {
      const dark = smooth(0.48, 0.66, n);
      col = mixC([182, 98, 62], [92, 46, 34], dark);
      col = mixC(col, [210, 150, 110], smooth(0.6, 0.8, m) * 0.35);
      const can = Math.abs(nz2(u * 2.2 - 5, v * 2.2 + 1, 4) - 0.5);
      if (can < 0.012) col = mixC(col, [60, 28, 20], 0.6);
      if (rr < 0.12 + (m - 0.5) * 0.1) col = [236, 226, 220];
    } else if (id === 'aurelia') {
      const sw = rr * 9 + nz(u * 2.5, v * 2.5, 4) * 3.2 + Math.atan2(v, u) * 0.6;
      const b = 0.5 + 0.5 * Math.sin(sw);
      col = mixC([196, 170, 116], [238, 220, 170], b * 0.8 + (m - 0.5) * 0.4);
    } else if (id === 'jovus') {
      const turb = nz(u * 4 + 2, v * 4 - 3, 5);
      const k = rr * 13 + turb * 2.6;
      const band = 0.5 + 0.5 * Math.sin(k);
      col = mixC([158, 112, 76], [236, 214, 178], band);
      col = mixC(col, [120, 80, 60], smooth(0.55, 0.7, nz2(u * 9, v * 9, 3)) * 0.35);
      const sd = Math.hypot((u - spot[0]) / 0.13, (v - spot[1]) / 0.08);
      if (sd < 1) col = mixC(col, [190, 92, 64], (1 - sd) * 0.9);
    } else col = [128, 128, 128];
    // limb darkening (a sphere seen from above)
    const limb = 1 - 0.38 * Math.pow(Math.min(1, rr), 3);
    d[i] = col[0] * limb; d[i + 1] = col[1] * limb; d[i + 2] = col[2] * limb; d[i + 3] = 255;      // the disc edge comes from the clip
  }
  g.putImageData(img, 0, 0);
  const out = { cv, N };
  const toCanvas = im => { const k = document.createElement('canvas'); k.width = k.height = N; k.getContext('2d').putImageData(im, 0, 0); return k; };
  if (lights) out.lights = toCanvas(lights);
  if (clouds) out.clouds = toCanvas(clouds);
  TEX[id] = out;
  return out;
}

// ---------------------------------------------------------------- stars
let starCanvas = null, starKey = '';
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
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha; ctx.drawImage(starCanvas, 0, 0); ctx.restore();
}

// ---------------------------------------------------------------- sky (close to a world with air)
// Returns {id, a (how much sky), day, elev} for the camera, or null in space.
function skyState(UT) {
  const [cwx, cwy] = s2w(T.W / 2, T.H / 2);
  for (const id in SKYDEF) {
    const b = BODIES[id], p = O.bodyAbs(id, UT);
    const alt = Math.hypot(cwx - p.x, cwy - p.y) - b.R;
    if (alt < b.atm.h * 1.3 && b.R * T.scale > 300) {
      const a = Math.pow(Math.max(0, 1 - alt / (b.atm.h * 1.05)), 1.4);
      const elev = sunElev(id, cwx, cwy, UT);
      return { id, a, alt, elev, day: smooth(-0.22, 0.18, elev), dusk: Math.max(0, 1 - Math.abs(elev) / 0.3), p };
    }
  }
  return null;
}
function drawSky(ctx, W, H, dpr, sky, UT) {
  ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, W, H);
  if (!sky) { stars(ctx, W, H, dpr, 1); return; }
  const C = SKYDEF[sky.id], { a, day, dusk } = sky;
  const zen = mixC(C[3], C[0], day), hor = mixC(mixC(C[4], C[1], day), C[2], dusk * 0.75);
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
    const [sx0, sy0] = w2s(T.cx, T.cy);
    const sd = Math.atan2(-T.cy + 0, -T.cx + 0);
    const [dx, dy] = sdir(sd);
    const px = sx0 + dx * Math.min(W, H) * 0.42, py = sy0 + dy * Math.min(W, H) * 0.42;
    const sg = ctx.createRadialGradient(px, py, 0, px, py, 140);
    const warm = mixC([255, 250, 235], [255, 170, 90], dusk);
    sg.addColorStop(0, rgba(warm, 0.9 * a)); sg.addColorStop(0.08, rgba(warm, 0.55 * a)); sg.addColorStop(1, rgba(warm, 0));
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(px, py, 140, 0, O.TAU); ctx.fill();
  }
}

// ---------------------------------------------------------------- clouds (body-fixed, so you fly through them)
function drawClouds(ctx, UT, sky, front) {
  if (!sky || sky.id !== 'terra' || T.scale < 0.0015) return;
  const b = BODIES.terra, p = sky.p, ra = O.rotAngle('terra', UT);
  const [wx, wy] = s2w(T.W / 2, T.H / 2);
  const phc = Math.atan2(wy - p.y, wx - p.x);
  const diag = Math.hypot(T.W, T.H) / T.scale;
  const step = 2600 / b.R;
  const span = Math.min(0.6, diag / b.R * 0.75 + step * 2);
  const i0 = Math.floor((phc - ra - span) / step), i1 = Math.ceil((phc - ra + span) / step);
  if (i1 - i0 > 400) return;
  const { day, dusk } = sky;
  const lit = mixC(mixC([60, 70, 92], [250, 252, 255], day), [255, 196, 150], dusk * 0.6);
  const shade = mixC(mixC([30, 36, 52], [176, 188, 206], day), [150, 110, 120], dusk * 0.5);
  const fadeAlt = 1 - smooth(18e3, 40e3, sky.alt);
  if (fadeAlt <= 0) return;
  for (let i = i0; i <= i1; i++) {
    const h0 = hash(i * 3 + 1);
    if (h0 > 0.55) continue;
    const layerFront = hash(i * 13 + 7) < 0.3;
    if (layerFront !== !!front) continue;
    const ang = (i + hash(i * 5 + 2)) * step + ra;
    const alt = 1800 + hash(i * 7 + 3) * 5200, wid = 1400 + hash(i * 11 + 5) * 4200, ht = 260 + hash(i * 17 + 9) * 700;
    const rr = b.R + alt, cx = p.x + rr * Math.cos(ang), cy = p.y + rr * Math.sin(ang);
    const [sx, sy] = w2s(cx, cy), wpx = wid * T.scale;
    if (sx < -wpx || sx > T.W + wpx || sy < -wpx || sy > T.H + wpx) continue;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(screenAngle(ang));
    const hp = ht * T.scale, alpha = (front ? 0.55 : 0.85) * fadeAlt;
    const n = 5 + ((hash(i * 23) * 4) | 0);
    for (let k = 0; k < n; k++) {
      const fx = (hash(i * 31 + k) - 0.5) * wpx, fy = -hash(i * 37 + k) * hp * 0.8, fr = (0.25 + hash(i * 41 + k) * 0.35) * wpx * 0.5;
      ctx.fillStyle = rgba(shade, alpha * 0.9); ctx.beginPath(); ctx.ellipse(fx, fy + fr * 0.12, fr, fr * 0.42, 0, 0, O.TAU); ctx.fill();
      ctx.fillStyle = rgba(lit, alpha * 0.85); ctx.beginPath(); ctx.ellipse(fx - fr * 0.05, fy - fr * 0.06, fr * 0.9, fr * 0.36, 0, 0, O.TAU); ctx.fill();
    }
    ctx.restore();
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
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#fff4dc'); g.addColorStop(1, '#f6dcae');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, core, 0, O.TAU); ctx.fill();
    if (showLabel && rpx < 30) label(ctx, b.name, sx, sy + Math.max(rpx, 8) + 16);
    return;
  }
  if (sx < -margin || sx > T.W + margin || sy < -margin || sy > T.H + margin) return;
  if (rpx > 40000) { drawGroundLocal(ctx, id, p, UT, sky); return; }
  if (rpx < 2.5) {
    ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(sx, sy, 2.5, 0, O.TAU); ctx.fill();
    if (showLabel) label(ctx, b.name, sx, sy + 14);
    return;
  }
  const [sunx, suny] = w2s(0, 0);
  let ux = sunx - sx, uy = suny - sy; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  // atmosphere: soft halo, brighter toward the sun
  if (b.atm && rpx > 3) {
    const c = SKY[id] || [200, 200, 200];
    const ar = rpx + Math.max(2, b.atm.h * T.scale * 1.6);
    const g = ctx.createRadialGradient(sx, sy, rpx * 0.98, sx, sy, ar);
    g.addColorStop(0, rgba(c, 0.32)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, ar, 0, O.TAU); ctx.fill();
  }
  if (rpx < 5) {
    ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(sx, sy, rpx, 0, O.TAU); ctx.fill();
  } else {
    const tex = texFor(id), ra = O.rotAngle(id, UT), half = tex.N / 2;
    ctx.save(); ctx.imageSmoothingEnabled = true; if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    ctx.beginPath(); ctx.arc(sx, sy, rpx, 0, O.TAU); ctx.clip();
    const place = (img, extra = 0) => {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(T.rot + ra + extra + Math.PI); ctx.scale(rpx / half, -rpx / half);
      ctx.drawImage(img, -half, -half, tex.N, tex.N); ctx.restore();
    };
    place(tex.cv);
    if (tex.clouds) { ctx.globalAlpha = 0.85; place(tex.clouds, UT * 2e-5); ctx.globalAlpha = 1; }
    // night side
    const g = ctx.createLinearGradient(sx + ux * rpx, sy + uy * rpx, sx - ux * rpx, sy - uy * rpx);
    g.addColorStop(0, 'rgba(255,248,235,0.06)'); g.addColorStop(0.42, 'rgba(0,0,0,0)'); g.addColorStop(0.56, 'rgba(2,4,10,0.72)'); g.addColorStop(1, 'rgba(2,4,10,0.9)');
    ctx.fillStyle = g; ctx.fillRect(sx - rpx, sy - rpx, rpx * 2, rpx * 2);
    // city lights on the night side of home
    if (tex.lights && rpx > 18 && rpx < 900) {
      const n = Math.ceil(rpx * 2 + 2);
      const lc = lightCanvas(n), lg = lc.getContext('2d');
      lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, n, n);
      lg.save(); lg.translate(n / 2, n / 2); lg.rotate(T.rot + ra + Math.PI); lg.scale(rpx / half, -rpx / half); lg.drawImage(tex.lights, -half, -half, tex.N, tex.N); lg.restore();
      lg.globalCompositeOperation = 'destination-in';
      const m = lg.createLinearGradient(n / 2 + ux * rpx, n / 2 + uy * rpx, n / 2 - ux * rpx, n / 2 - uy * rpx);
      m.addColorStop(0.5, 'rgba(0,0,0,0)'); m.addColorStop(0.62, 'rgba(0,0,0,0.9)'); m.addColorStop(1, 'rgba(0,0,0,1)');
      lg.fillStyle = m; lg.fillRect(0, 0, n, n);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85;
      ctx.drawImage(lc, 0, 0, n, n, sx - n / 2, sy - n / 2, n, n);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    ctx.restore();
    // a thin bright rim of air on the day side
    if (b.atm && rpx > 6) {
      const c = SKY[id] || [200, 200, 200];
      const rg = ctx.createLinearGradient(sx + ux * rpx, sy + uy * rpx, sx - ux * rpx, sy - uy * rpx);
      rg.addColorStop(0, rgba(mixC(c, [255, 255, 255], 0.4), 0.85)); rg.addColorStop(0.55, rgba(c, 0.25)); rg.addColorStop(1, rgba(c, 0.05));
      ctx.strokeStyle = rg; ctx.lineWidth = Math.max(1, Math.min(6, b.atm.h * T.scale * 0.5));
      ctx.beginPath(); ctx.arc(sx, sy, rpx + ctx.lineWidth * 0.4, 0, O.TAU); ctx.stroke();
    }
  }
  if (showLabel && rpx < 40) label(ctx, b.name, sx, sy + rpx + 14);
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
    // the pad stands on a raised concrete hardstand; the land around it sits 12 m lower
    const dm = d * BODIES[HOME].R;
    if (dm < 900) h -= 12 * (1 - smooth(500, 900, dm));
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
  const top = mixC(mixC(C[0], [0, 0, 0], 0.75), C[0], day), bot = mixC(mixC(C[1], [0, 0, 0], 0.7), C[1], day);
  const pts = [];
  const N = 120;
  for (let i = 0; i <= N; i++) {
    const a = phc - span + 2 * span * i / N;
    const h = T.scale > 2e-4 ? terrainH(id, a - ra, T.scale) : 0;
    pts.push(w2s(p.x + (b.R + h) * Math.cos(a), p.y + (b.R + h) * Math.sin(a)));
  }
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  for (let i = 8; i >= 0; i--) {
    const a = phc - span + 2 * span * i / 8, rr = Math.max(0, b.R - depth);
    const [x, y] = w2s(p.x + rr * Math.cos(a), p.y + rr * Math.sin(a));
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  const [gx, gy] = w2s(p.x, p.y), [hx, hy] = w2s(p.x + b.R * Math.cos(phc), p.y + b.R * Math.sin(phc));
  const gr = ctx.createLinearGradient(hx, hy, hx + (gx - hx) * Math.min(1, 900 / Math.hypot(gx - hx, gy - hy)), hy + (gy - hy) * Math.min(1, 900 / Math.hypot(gx - hx, gy - hy)));
  gr.addColorStop(0, rgba(top, 1)); gr.addColorStop(1, rgba(bot, 1));
  ctx.fillStyle = gr; ctx.fill();
  // haze along the horizon
  if (sky) {
    const C2 = SKYDEF[sky.id], hz = mixC(mixC(C2[4], C2[1], sky.day), C2[2], sky.dusk * 0.6);
    ctx.save(); ctx.clip();
    const hg = ctx.createLinearGradient(hx, hy, hx + (gx - hx) * 0.002, hy + (gy - hy) * 0.002);
    ctx.lineWidth = 10; ctx.strokeStyle = rgba(hz, 0.25 * sky.a);
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.restore(); void hg;
  }
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
}
function label(ctx, text, x, y, color) {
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
  const m = 400 * T.scale;
  if (sx < -m || sx > T.W + m || sy < -m || sy > T.H + m) return false;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(screenAngle(ang)); ctx.scale(T.scale, T.scale);
  return true;
}
function siteCols(sky) {
  const day = sky ? sky.day : 0.3;
  return { day, dark: rgba(mixC([16, 18, 22], [74, 78, 86], day), 1), mid: rgba(mixC([30, 33, 38], [128, 132, 138], day), 1),
           lite: rgba(mixC([52, 56, 62], [196, 198, 200], day), 1), conc: mixC([40, 42, 46], [170, 168, 162], day) };
}
let siteBase = null;
function drawLaunchSite(ctx, UT, sky) {
  if (!siteFrame(ctx, UT)) return;
  const C = siteCols(sky);
  // the rest of your space center, on the low ground beside the pad: the same buildings as on the Base tab
  if (siteBase) {
    const u = 0.55, list = [{ b: 'hangar', l: siteBase.hangar }, { b: 'obs', l: siteBase.obs }, ...siteBase.plots];
    list.forEach((p2, i) => {
      if (!p2) return;
      ctx.save(); ctx.translate(95 + i * 80, 12); ctx.scale(u, u);
      drawBuilding(ctx, p2.b, p2.l, performance.now() / 1000, 1, null, true, siteBase.survey);
      ctx.restore();
    });
  }
  // water tower that feeds the deluge system
  ctx.fillStyle = C.mid; ctx.fillRect(-84, -26, 1.2, 38); ctx.fillRect(-74, -26, 1.2, 38);
  ctx.fillStyle = C.lite; ctx.beginPath(); ctx.ellipse(-78.4, -30, 8, 6, 0, 0, O.TAU); ctx.fill();
  // fixed service tower with swing arms and crane
  const th = 52;
  const tw = rgba(mixC([70, 34, 18], [196, 92, 44], C.day), 1);
  ctx.strokeStyle = tw; ctx.lineWidth = 0.45;
  ctx.fillStyle = tw; ctx.fillRect(-21, -th, 1, th); ctx.fillRect(-14.5, -th, 1, th);
  ctx.beginPath(); for (let y = 0; y < th - 3; y += 4) { ctx.moveTo(-20.5, -y); ctx.lineTo(-14, -y - 4); ctx.moveTo(-14, -y); ctx.lineTo(-20.5, -y - 4); } ctx.stroke();
  ctx.fillStyle = tw; ctx.fillRect(-24, -th - 2, 14, 2); ctx.fillRect(-14, -th * 0.74, 9.5, 0.9); ctx.fillRect(-14, -th * 0.46, 9, 0.9);
  ctx.fillStyle = (Math.floor(UT * 1.2) % 2) ? '#ff5a3c' : '#4a1a12'; ctx.fillRect(-18.5, -th - 4, 1.6, 1.6);
  // lightning masts with catenary wire
  ctx.fillStyle = C.mid; ctx.fillRect(30, -72, 0.7, 72); ctx.fillRect(-42, -72, 0.7, 72);
  ctx.strokeStyle = 'rgba(150,160,170,0.35)'; ctx.lineWidth = 0.25; ctx.beginPath(); ctx.moveTo(-41.6, -72); ctx.quadraticCurveTo(-6, -60, 30.3, -72); ctx.stroke();
  ctx.restore();
}
// the concrete hardstand, drawn over the rocket's lower end: the flame dives into the trench and the
// exhaust leaves through tunnels on both flanks
function drawPadFront(ctx, UT, sky, v) {
  if (!siteFrame(ctx, UT)) return;
  const C = siteCols(sky);
  const firing = v && v.thrusting && v.body === HOME && V.altitude(v, UT) < 60;
  const g = ctx.createLinearGradient(0, 0, 0, 12);
  g.addColorStop(0, rgba(mixC(C.conc, [255, 255, 255], 0.12), 1)); g.addColorStop(1, rgba(mixC(C.conc, [0, 0, 0], 0.45), 1));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-36, 0); ctx.lineTo(-2.4, 0); ctx.lineTo(-2.4, 2); ctx.lineTo(2.4, 2); ctx.lineTo(2.4, 0); ctx.lineTo(36, 0); ctx.lineTo(76, 12); ctx.lineTo(-76, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(mixC(C.conc, [255, 255, 255], 0.3), 1); ctx.fillRect(-36, 0, 33.6, 0.4); ctx.fillRect(2.4, 0, 33.6, 0.4);
  // flame trench opening under the rocket
  ctx.fillStyle = '#07080a'; ctx.fillRect(-2.4, 0, 4.8, 2);
  // tunnel mouths on both slopes
  for (const sd of [-1, 1]) {
    const x0 = sd * 46, w = 11, top = 4.2;
    ctx.fillStyle = '#060708'; ctx.beginPath(); ctx.moveTo(x0 - w / 2, 12); ctx.lineTo(x0 - w / 2, top + 2); ctx.quadraticCurveTo(x0, top - 1.5, x0 + w / 2, top + 2); ctx.lineTo(x0 + w / 2, 12); ctx.fill();
    if (firing) {
      const gl = ctx.createRadialGradient(x0, 9, 0, x0, 9, 14);
      gl.addColorStop(0, `rgba(255,170,90,${0.55 + Math.random() * 0.15})`); gl.addColorStop(1, 'rgba(255,120,50,0)');
      ctx.fillStyle = gl; ctx.fillRect(x0 - 14, -5, 28, 18);
    }
  }
  if (firing) {
    const gl = ctx.createRadialGradient(0, 1, 0, 0, 1, 7);
    gl.addColorStop(0, 'rgba(255,220,160,0.9)'); gl.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gl; ctx.fillRect(-7, -6, 14, 14); ctx.globalCompositeOperation = 'source-over';
  }
  // hold-down clamps and deck lights
  ctx.fillStyle = C.mid; ctx.fillRect(-2.6, -1.2, 0.6, 1.2); ctx.fillRect(2, -1.2, 0.6, 1.2);
  if (C.day < 0.7) { ctx.fillStyle = 'rgba(255,214,160,0.9)'; for (const x of [-30, -20, 20, 30]) ctx.fillRect(x, -0.6, 0.8, 0.5); }
  ctx.restore();
}

// ---------------------------------------------------------------- rockets
export const partsHeight = parts => parts.reduce((h, p) => h + PARTS[p.id || p].h, 0);
const fairingRange = ids => { const pi = ids.findIndex(id => PARTS[id].payload); return pi < 0 ? -1 : pi; };
// Draws a stack upward from (0,0) = bottom centre. k = px per metre. Returns pixel height.
export function drawRocket(ctx, parts, k, opts = {}) {
  let y = 0;
  const ids = parts.map(p => p.id || p);
  const fr = opts.fairing ? fairingRange(ids) : -1;
  for (let i = ids.length - 1; i >= 0; i--) {
    if (fr >= 0 && i <= fr) {
      const hM = ids.slice(0, fr + 1).reduce((h, id) => h + PARTS[id].h, 0) + 0.5;
      const w = Math.max(...ids.slice(0, fr + 1).map(id => PARTS[id].w)) * 1.14 * k;
      drawFairing(ctx, w, hM * k, y);
      y -= hM * k;
      break;
    }
    const d = PARTS[ids[i]], w = d.w * k, h = d.h * k, top = y - h, isTop = i === 0;
    ctx.save();
    if (opts.sel === i) { ctx.shadowColor = '#f06a2c'; ctx.shadowBlur = 6; }
    switch (d.cat) {
      case 'engine': {
        const fire = opts.throttle > 0 && i === ids.length - 1;
        if (ids[i] === 'eng_atom') {
          cyl(ctx, -w * 0.4, top, w * 0.8, h * 0.62, [70, 74, 82]);
          ctx.fillStyle = '#d8b46a'; ctx.fillRect(-w * 0.4, top + h * 0.22, w * 0.8, Math.max(1, h * 0.035));
          bell(ctx, w * 0.3, w * 0.78, top + h * 0.62, y, fire);
        } else {
          cyl(ctx, -w * 0.3, top, w * 0.6, h * 0.34, [52, 56, 64]);
          ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-w * 0.3, top + h * 0.3, w * 0.6, h * 0.04);
          bell(ctx, w * 0.4, w * 0.98, top + h * 0.34, y, fire);
        }
        break;
      }
      case 'tank': {
        const big = d.w > 2;
        cyl(ctx, -w / 2, top, w, h, big ? [222, 218, 208] : [236, 238, 241]);
        const lw = Math.max(0.6, h * 0.025);
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(-w / 2, y - lw, w, lw); ctx.fillRect(-w / 2, top, w, lw * 0.7);
        if (big) {
          ctx.fillStyle = 'rgba(24,26,30,0.9)'; ctx.fillRect(-w / 2, top + h * 0.05, w, h * 0.06);
          ctx.fillStyle = '#f06a2c'; ctx.fillRect(-w / 2, top + h * 0.12, w, Math.max(0.6, h * 0.018));
          ctx.fillStyle = 'rgba(0,0,0,0.06)'; for (let j = 1; j < 6; j++) ctx.fillRect(-w / 2 + w * j / 6, top, Math.max(0.5, w * 0.008), h);
        } else {
          // black and white roll pattern near the top
          const bh = Math.max(1, h * 0.12);
          ctx.fillStyle = 'rgba(20,22,26,0.88)'; ctx.fillRect(-w / 2, top + h * 0.08, w / 2, bh); ctx.fillRect(0, top + h * 0.08 + bh, w / 2, bh);
          cylShade(ctx, -w / 2, top, w, h);
        }
        break;
      }
      case 'structure': {
        if (d.wTop) {
          const wt = d.wTop * k;
          const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
          g.addColorStop(0, '#6a6e75'); g.addColorStop(0.4, '#dfe1e4'); g.addColorStop(1, '#5a5e65');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w / 2, y); ctx.lineTo(w / 2, y); ctx.lineTo(wt / 2, top); ctx.lineTo(-wt / 2, top); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(20,22,26,0.8)'; ctx.fillRect(-w / 2, y - Math.max(1, h * 0.12), w, Math.max(1, h * 0.12));
        } else {
          cyl(ctx, -w / 2, top, w, h, [34, 37, 43]);
          ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(-w / 2, top + h * 0.45, w, Math.max(0.6, h * 0.1));
        }
        break;
      }
      case 'control': {
        if (isTop) {
          const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
          g.addColorStop(0, '#8a8e95'); g.addColorStop(0.38, '#f4f5f6'); g.addColorStop(1, '#6f737a');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w / 2, y); ctx.bezierCurveTo(-w / 2, top + h * 0.3, -w * 0.18, top, 0, top); ctx.bezierCurveTo(w * 0.18, top, w / 2, top + h * 0.3, w / 2, y); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#1c1f24'; ctx.fillRect(-w / 2, y - Math.max(0.8, h * 0.08), w, Math.max(0.8, h * 0.08));
        } else {
          cyl(ctx, -w / 2, top, w, h, [210, 212, 216]);
          ctx.fillStyle = '#1c1f24'; ctx.fillRect(-w / 2, top + h * 0.4, w, h * 0.2);
        }
        break;
      }
      case 'payload': {
        if (d.payload === 'sat') {
          cyl(ctx, -w * 0.38, top + h * 0.08, w * 0.76, h * 0.84, d.comm ? [190, 196, 206] : [204, 168, 92]);
          ctx.fillStyle = '#16203a'; ctx.fillRect(-w * 0.46, top + h * 0.15, w * 0.1, h * 0.7); ctx.fillRect(w * 0.36, top + h * 0.15, w * 0.1, h * 0.7);
          ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(-w * 0.46, top + h * 0.15, w * 0.1, Math.max(0.5, h * 0.02));
          if (d.sci > 1) { ctx.fillStyle = '#e9eaec'; ctx.beginPath(); ctx.ellipse(0, top + h * 0.06, w * 0.22, h * 0.07, 0, 0, O.TAU); ctx.fill(); }
          if (d.comm) { ctx.strokeStyle = '#e9eaec'; ctx.lineWidth = Math.max(0.6, k * 0.06); ctx.beginPath(); ctx.moveTo(0, top + h * 0.08); ctx.lineTo(0, top - h * 0.12); ctx.stroke(); }
        } else {
          const band = { station: '#5b6068', lab: '#7f93c9', hab: '#7fb39a', depot: '#c9a46a', outpost: '#c9a46a' }[d.mod || d.payload];
          cyl(ctx, -w / 2, top, w, h, [232, 234, 236]);
          ctx.fillStyle = band; ctx.fillRect(-w / 2, top + h * 0.15, w, h * 0.06); ctx.fillRect(-w / 2, top + h * 0.79, w, h * 0.06);
          ctx.fillStyle = '#1c1f24';
          for (let j = 0; j < 3; j++) ctx.fillRect(-w * 0.32 + j * w * 0.24, top + h * 0.4, w * 0.14, h * 0.18);
        }
        break;
      }
    }
    ctx.restore();
    y = top;
  }
  if (opts.throttle > 0 && ids.length) drawPlume(ctx, PARTS[ids[ids.length - 1]].w * k, opts.throttle, opts.P ?? 1, k, opts.hM || partsHeight(ids));
  if (opts.heat > 0.02) drawHeat(ctx, PARTS[ids[ids.length - 1]].w * k, -y, opts.heat);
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
function drawPlume(ctx, bw, thr, P, k, hM) {
  const t = performance.now() / 1000, fl = 0.92 + Math.sin(t * 47) * 0.04 + Math.sin(t * 31) * 0.04;
  const vac = 1 - P;
  const L = Math.max(bw * 4.5, hM * k * 0.8) * (0.45 + thr * 0.6) * (1 + vac * 1.2) * fl;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // outer flame: narrow at sea level, a wide soft bloom in vacuum
  const spread = bw * (0.55 + vac * 1.9);
  const og = ctx.createLinearGradient(0, 0, 0, L);
  og.addColorStop(0, `rgba(255,214,150,${0.75 - vac * 0.35})`); og.addColorStop(0.35, `rgba(255,140,60,${0.45 - vac * 0.2})`); og.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = og; ctx.beginPath(); ctx.moveTo(-bw * 0.42, 0); ctx.quadraticCurveTo(-spread, L * 0.45, 0, L); ctx.quadraticCurveTo(spread, L * 0.45, bw * 0.42, 0); ctx.closePath(); ctx.fill();
  if (vac > 0.5) {
    const vg = ctx.createLinearGradient(0, 0, 0, L * 0.9);
    vg.addColorStop(0, 'rgba(190,210,255,0.22)'); vg.addColorStop(1, 'rgba(160,190,255,0)');
    ctx.fillStyle = vg; ctx.beginPath(); ctx.moveTo(-bw * 0.45, 0); ctx.lineTo(-spread * 1.3, L * 0.9); ctx.lineTo(spread * 1.3, L * 0.9); ctx.lineTo(bw * 0.45, 0); ctx.closePath(); ctx.fill();
  }
  // bright core
  const cl = L * (0.32 + P * 0.18);
  const cg = ctx.createLinearGradient(0, 0, 0, cl);
  cg.addColorStop(0, 'rgba(255,255,245,0.95)'); cg.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(-bw * 0.3, 0); ctx.quadraticCurveTo(-bw * 0.22, cl * 0.6, 0, cl); ctx.quadraticCurveTo(bw * 0.22, cl * 0.6, bw * 0.3, 0); ctx.closePath(); ctx.fill();
  // shock diamonds in thick air
  if (P > 0.25) {
    ctx.fillStyle = `rgba(255,250,230,${0.5 * P})`;
    for (let j = 1; j <= 4; j++) { const yy = j * bw * 0.85, s = bw * 0.16 * (1 - j * 0.15); ctx.beginPath(); ctx.ellipse(0, yy, s, s * 1.7, 0, 0, O.TAU); ctx.fill(); }
  }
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

// rocket draw scale: true scale, but never smaller than readable in the close flight view
function rocketK(v, isActive, mapMode) {
  const hM = partsHeight(v.parts) || 1;
  return (isActive && !mapMode) ? Math.max(T.scale, 56 / hM) : T.scale;
}
function heatOf(v, UT) {
  if (v.mode !== 'flight') return 0;
  const b = BODIES[v.body]; if (!b.atm) return 0;
  const s = V.vState(v, UT), alt = s.r - b.R, rho = b.atm.rho0 * V.pressure(v.body, alt);
  const w = O.omega(v.body), sp = Math.hypot(s.vx + w * s.y, s.vy - w * s.x);
  return Math.min(1.2, Math.max(0, (rho * sp * sp * sp) / 1.5e7 - 0.05));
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
function drawVessel(ctx, v, UT, isActive, mapMode, hits) {
  const a = V.vAbs(v, UT);
  const [sx, sy] = w2s(a.x, a.y);
  hits.push({ type: 'vessel', id: v.id, sx, sy, r: 16 });
  if (sx < -400 || sx > T.W + 400 || sy < -400 || sy > T.H + 400) return;
  if (v.mode === 'docked') return;
  const k = T.scale;
  if (v.kind === 'ship') {
    const hM = partsHeight(v.parts) || 1;
    if (hM * k > 10 || (isActive && !mapMode)) {
      const kk = rocketK(v, isActive, mapMode);
      // on the pad and right after liftoff the rocket stands exactly as it is; after that its attitude is eased
      const hd = v.mode === 'landed' ? (v._dh = v.heading) : easeAng(v, '_dh', v.heading);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(screenAngle(hd));
      const P = V.pressure(v.body, V.altitude(v, UT));
      const burning = (v.mode === 'flight' || v.mode === 'landed') && (v.thrusting || v.landing);
      const ramp = v.mode === 'landed' && v.holdUntil ? Math.max(0.25, Math.min(1, (UT - (v.holdUntil - 2.8)) / 1.6)) : 1;
      if (v.mode !== 'landed') ctx.translate(0, (v.comH || 0) * kk);     // the position is the centre of mass
      drawRocket(ctx, v.parts, kk, { throttle: burning ? Math.max(0.3, v.throttle) * ramp : 0, P, fairing: v.fairing, heat: heatOf(v, UT), hM });
      ctx.restore();
    } else {
      // on the map the arrow shows where the craft is going (its heading only while the engine burns)
      const st = V.vState(v, UT), fire = v.mode === 'flight' && v.thrusting;
      icon(ctx, sx, sy, screenAngle(easeAng(v, '_ia', fire ? v.heading : Math.atan2(st.vy, st.vx))), isActive ? '#ffffff' : '#8b9099', fire);
    }
  } else if (v.kind === 'sat' || v.kind === 'station' || v.kind === 'outpost') {
    const st = V.vState(v, UT), up = Math.atan2(st.y, st.x), t = performance.now() / 1000;
    if (v.kind === 'outpost') {
      const anc = baseAnchor(v, sc_vessels);
      if (anc === v && v.mode === 'rails') {
        const mods = v.base ? v.base.modules : ['hub'];
        ctx.save(); ctx.translate(sx, sy); const sa = screenAngle(up); ctx.rotate(sa);
        if (k * (10 + mods.length * 7) > 40) drawOrbitalBase(ctx, mods, k, t, isActive && sc_sel && sc_sel.id === v.id ? sc_sel.idx : -1, isActive && !mapMode ? Object.assign(hits, { baseId: v.id }) : null, sx, sy, sa, (v.base && v.base.pop) || 0);
        else { ctx.strokeStyle = '#c7ccd3'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 0, 2, 6, 0, 0, O.TAU); ctx.stroke(); ctx.fillStyle = '#f06a2c'; ctx.fillRect(-4, -1, 8, 2); }
        ctx.restore();
      } else if (anc === v) {      // other outposts are part of the same base
        const mods = v.base ? v.base.modules : ['hub'], n = mods.length;
        const ang = O.rotAngle(v.body, UT) + v.surf, sa = screenAngle(ang);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(sa);
        if (k * 40 > 24) { const hh = isActive && !mapMode ? Object.assign(hits, { baseId: v.id }) : null; drawLunarBase(ctx, mods, k, t, isActive && sc_sel && sc_sel.id === v.id ? sc_sel.idx : -1, hh, sx, sy, sa, { world: v.body, pop: (v.base && v.base.pop) || 0, night: 1 - surfDay(v, UT) }); }
        else { const s = 4 + Math.min(4, n); const g = ctx.createLinearGradient(-s, 0, s, 0); g.addColorStop(0, '#8d9198'); g.addColorStop(0.4, '#f2f3f5'); g.addColorStop(1, '#7a7e85'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#f06a2c'; ctx.fillRect(-1, -s - 3, 2, 3); }
        ctx.restore();
      }
    } else if (v.kind === 'sat') {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(screenAngle(up));
      if (k * 9 > 22) drawSat(ctx, v.sat.part, k, t);
      else {
        const s = 4, comm = PARTS[v.sat.part].comm;
        ctx.fillStyle = 'rgba(70,96,170,0.9)'; ctx.fillRect(-s * 2.3, -s * 0.18, s * 1.7, s * 0.36); ctx.fillRect(s * 0.6, -s * 0.18, s * 1.7, s * 0.36);
        ctx.fillStyle = comm ? '#d7dbe2' : '#d4ae62'; ctx.fillRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1);
      }
      ctx.restore();
    } else {
      ctx.save(); ctx.translate(sx, sy); const ang = screenAngle(up); ctx.rotate(ang);
      const L = stationLayout(v.station.modules), span = (L.right - L.left) + 10;
      if (k * span > 40) drawStation(ctx, v, k, t, isActive && sc_sel && sc_sel.id === v.id ? sc_sel.idx : -1, isActive && !mapMode ? hits : null, sx, sy, ang);
      else {
        const s = 4, mods = v.station.modules, colors = { core: '#5b6068', lab: '#7f93c9', hab: '#7fb39a', depot: '#c9a46a' };
        const total = mods.length * s * 1.1;
        ctx.fillStyle = 'rgba(70,96,170,0.85)'; ctx.fillRect(-s * 0.2, -s * 2.4, s * 0.4, s * 1.9); ctx.fillRect(-s * 0.2, s * 0.5, s * 0.4, s * 1.9);
        mods.forEach((m, i) => { const x = -total / 2 + i * s * 1.1; ctx.fillStyle = '#d9dce0'; ctx.fillRect(x, -s * 0.4, s, s * 0.8); ctx.fillStyle = colors[m]; ctx.fillRect(x + s * 0.1, -s * 0.4, s * 0.2, s * 0.8); });
      }
      ctx.restore();
    }
  }
  if (mapMode) {
    const b = O.bodyAbs(v.body, UT), [bx, by] = w2s(b.x, b.y);
    if (Math.hypot(sx - bx, sy - by) > 28) label(ctx, v.name, sx, sy + (v.kind === 'ship' ? -16 : 16), isActive ? 'rgba(255,255,255,0.9)' : undefined);
  }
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
export function drawPatches(ctx, patches, UT, o = {}) {
  if (!patches) return;
  ctx.save();
  ctx.lineWidth = o.width || 1.1;
  if (o.dash) ctx.setLineDash(o.dash);
  patches.forEach((P, k) => {
    const el = P.el;
    const tS = k === 0 ? Math.max(P.t0, o.from ?? UT) : P.t0;
    let nuS = O.nuAt(el, tS), nuE;
    if (P.end) nuE = O.nuAt(el, P.t1);
    else if (el.e < 1) nuE = nuS + O.TAU;
    else nuE = O.nuAt(el, P.t1);
    if (el.e < 1 && nuE <= nuS) nuE += O.TAU;
    const ref = O.bodyAbs(P.body, k === 0 ? UT : P.t0);
    const col = o.color || PATCH_COLORS[k % PATCH_COLORS.length];
    ctx.strokeStyle = col; ctx.globalAlpha = o.alpha ?? (k === 0 ? 0.95 : 0.8);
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
    if (o.markers !== false && (el.e >= 1 || O.apoR(el) * T.scale > 30)) {
      const B = BODIES[P.body];
      const showAp = el.e < 1 && O.apoR(el) < B.soi;
      const mark = (nu, text) => {
        let n2 = nu; while (n2 < nuS) n2 += O.TAU;
        if (el.e < 1 ? n2 > nuE + 1e-6 : (nu < nuS || nu > nuE)) return;
        const s = O.stateFromNu(el, nu), [x, y] = w2s(ref.x + s.x, ref.y + s.y);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, O.TAU); ctx.fill();
        ctx.font = "500 10px 'GF Mono', ui-monospace, monospace"; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(236,231,220,0.75)'; ctx.fillText(text.toUpperCase(), x + 7, y);
      };
      if (k === 0 || P.body !== patches[0].body) {
        mark(0, `Pe ${fmtDist(O.periR(el) - B.R)}`);
        if (showAp) mark(Math.PI, `Ap ${fmtDist(O.apoR(el) - B.R)}`);
      }
      if (k > 0 && P.body !== patches[k - 1].body && B.kind !== 'star') {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.setLineDash([3, 4]);
        const [bx, by] = w2s(ref.x, ref.y);
        ctx.beginPath(); ctx.arc(bx, by, Math.max(3, B.R * T.scale), 0, O.TAU); ctx.stroke();
        ctx.setLineDash(o.dash || []);
      }
      if (P.end === 'hit') {
        const s = O.stateAt(el, P.t1), [x, y] = w2s(ref.x + s.x, ref.y + s.y);
        ctx.strokeStyle = '#ff7a45'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y + 5); ctx.moveTo(x + 5, y - 5); ctx.lineTo(x - 5, y + 5); ctx.stroke();
        ctx.lineWidth = o.width || 1.1;
      }
    }
  });
  ctx.restore();
}

// ---------------------------------------------------------------- the whole map / flight scene
export function drawScene(ctx, W, H, dpr, sc) {
  const { UT, vessels, active, mapMode } = sc;
  const sky = mapMode ? null : skyState(UT);
  drawSky(ctx, W, H, dpr, sky, UT);
  const hits = [];
  // body orbits
  ctx.lineWidth = 1;
  for (const id in BODIES) {
    const b = BODIES[id]; if (!b.parent) continue;
    const pp = O.bodyAbs(b.parent, UT), [px, py] = w2s(pp.x, pp.y), r = b.a * T.scale;
    if (r < 4 || r > 2e5) continue;
    const fade = r > 3000 ? Math.max(0, 1 - (r - 3000) / 20000) : 1;
    if (fade <= 0) continue;
    ctx.strokeStyle = `rgba(255,255,255,${0.1 * fade * (sky ? 1 - sky.a : 1)})`; ctx.beginPath(); ctx.arc(px, py, r, 0, O.TAU); ctx.stroke();
  }
  if (mapMode) for (const id in BODIES) {
    const b = BODIES[id]; if (!b.parent) continue;
    const r = b.soi * T.scale; if (r < 25 || r > 4e4) continue;
    const p = O.bodyAbs(id, UT), [x, y] = w2s(p.x, p.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.arc(x, y, r, 0, O.TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  drawClouds(ctx, UT, sky, false);
  if (sc.closeSpace && !mapMode) drawBackdrop(ctx, sc.closeSpace, UT, []);
  for (const id in BODIES) drawBody(ctx, id, UT, hits, mapMode || T.scale < 1e-4, sky);
  drawLaunchSite(ctx, UT, sky);
  if (sc.wrecks && T.scale > 0.01) drawWrecks(ctx, UT, sc.wrecks, sky);
  // orbit lines only in the far (map) view
  if (mapMode) {
    for (const v of vessels) {
      if (v === active || v.mode !== 'rails' || !v.el) continue;
      const per = O.period(v.el);
      const P = v.kind === 'ship' && v.pred ? v.pred[0] : { body: v.body, el: v.el, t0: UT, t1: UT + (isFinite(per) ? per : 1e6), end: null };
      drawPatches(ctx, [P], UT, { color: '#8b9099', alpha: v.kind === 'ship' ? 0.35 : 0.16, width: 1, markers: false });
    }
    if (active && active.pred && active.mode !== 'landed') drawPatches(ctx, active.pred, UT, { markers: true });
  }
  sc_vessels = vessels; sc_sel = sc.selModule; siteBase = sc.base || null;
  updateSmoke(active, UT, sc.realDt || 0, sky);
  drawSmoke(ctx, UT, active, mapMode, sky, false);
  drawDebris(ctx, UT, active, mapMode);
  for (const v of vessels) if (v !== active) drawVessel(ctx, v, UT, false, mapMode, hits);
  if (active) drawVessel(ctx, active, UT, true, mapMode, hits);
  if (!mapMode) drawPadFront(ctx, UT, sky, active);
  drawSmoke(ctx, UT, active, mapMode, sky, true);
  drawSparks(ctx, UT, active, mapMode);
  drawClouds(ctx, UT, sky, true);
  drawPings(ctx, UT, vessels);
  return hits;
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

let sc_vessels = [], sc_sel = null;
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
function relScreen(active, UT, wx, wy) {
  const a = V.vAbs(active, UT), [x0, y0] = w2s(a.x, a.y), [x1, y1] = w2s(wx, wy);
  const f = rocketK(active, true, false) / T.scale;
  return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, f];
}
const debris = [];
export function addDebris(v, parts, UT) {
  if (v.mode !== 'flight' || !parts.length) return;
  const s = V.vState(v, UT), hD = partsHeight(parts);
  const ux = Math.cos(v.heading), uy = Math.sin(v.heading);
  // the dropped stage keeps the old bottom of the stack
  const bx = v.sepBottom ? v.sepBottom.x : s.x - ux * hD, by = v.sepBottom ? v.sepBottom.y : s.y - uy * hD;
  debris.push({ kind: 'stage', parts: parts.map(p => p.id), body: v.body, owner: v.id, x: bx, y: by, vx: s.vx - ux * 3, vy: s.vy - uy * 3,
                heading: v.heading, spin: (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.08), ut: UT, born: performance.now(), life: 12, h: hD });
}
export function addFairing(v, UT) {
  if (v.mode !== 'flight') return;
  const s = V.vState(v, UT), ids = v.parts.map(p => p.id), fr = fairingRange(ids);
  if (fr < 0) return;
  const hF = ids.slice(0, fr + 1).reduce((h, id) => h + PARTS[id].h, 0) + 0.5, below = partsHeight(v.parts) - hF + 0.5 - (v.comH || 0);
  const ux = Math.cos(v.heading), uy = Math.sin(v.heading), rx = -uy, ry = ux;
  for (const side of [-1, 1]) {
    debris.push({ kind: 'fairing', side, w: 1.25 * 1.14, h: hF, body: v.body, owner: v.id, x: s.x + ux * below + rx * side * 0.3, y: s.y + uy * below + ry * side * 0.3,
                  vx: s.vx + rx * side * 2.5 - ux * 1, vy: s.vy + ry * side * 2.5 - uy * 1, heading: v.heading, spin: side * -0.5, ut: UT, born: performance.now(), life: 9 });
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
    if (P > 0) { const w = O.omega(d.body), avx = d.vx + w * d.y, avy = d.vy - w * d.x, sv = Math.hypot(avx, avy), kk = (d.kind === 'fairing' ? 0.02 : 0.004) * P * sv; ax -= kk * avx; ay -= kk * avy; }
    d.vx += ax * h; d.vy += ay * h; d.x += d.vx * h; d.y += d.vy * h;
    if (d.heading != null) d.heading += (d.spin || 0) * h;
  }
}
function drawDebris(ctx, UT, active, mapMode) {
  const now = performance.now();
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i], b = BODIES[d.body];
    stepBody(d, UT);
    const age = (now - d.born) / 1000;
    if (age > d.life || Math.hypot(d.x, d.y) < b.R) { debris.splice(i, 1); continue; }
    if (mapMode) continue;
    const bp = O.bodyAbs(d.body, UT);
    const near = active && active.kind === 'ship' && (d.owner === active.id || d.owner === -1) && active.body === d.body;
    // rotate about the piece's middle
    const hM = d.kind === 'fairing' ? d.h : d.h, ux = Math.cos(d.heading), uy = Math.sin(d.heading);
    const cxw = bp.x + d.x + ux * hM / 2, cyw = bp.y + d.y + uy * hM / 2;
    let x, y, k;
    if (near) { const r = relScreen(active, UT, cxw, cyw); x = r[0]; y = r[1]; k = T.scale * r[2]; }
    else { [x, y] = w2s(cxw, cyw); k = T.scale; }
    if (x < -300 || x > T.W + 300 || y < -300 || y > T.H + 300) continue;
    const fade = Math.max(0, Math.min(1, (d.life - age) / 2.5));
    ctx.save(); ctx.globalAlpha = fade;
    ctx.translate(x, y); ctx.rotate(screenAngle(d.heading)); ctx.translate(0, hM * k / 2);
    if (d.kind === 'fairing') {
      const w = d.w * k, h = d.h * k;
      ctx.beginPath(); ctx.rect(d.side < 0 ? -w / 2 - 1 : 0, -h - 2, w / 2 + 1, h + 4); ctx.clip();
      drawFairing(ctx, w, h, 0);
    } else drawRocket(ctx, d.parts, k, { heat: d.hot ? 0.8 * fade : 0 });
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
const smoke = [];
let smokeV = null, smokeAcc = 0;
let puffW = null, puffF = null, puffD = null;
// a lumpy, lit-from-above billow
function puffSprite(warm) {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d');
  const col = warm === 'dark' ? [58, 62, 72] : warm ? [255, 190, 120] : [255, 255, 255];
  const shade = warm === 'dark' ? [30, 32, 38] : warm ? [220, 130, 70] : [176, 182, 192];
  const r = mulberry(warm === 'dark' ? 3 : warm ? 5 : 7);
  for (let i = 0; i < 7; i++) {
    const x = 48 + (r() - 0.5) * 40, y = 50 + (r() - 0.5) * 30, R = 14 + r() * 16;
    const gr = g.createRadialGradient(x - R * 0.3, y - R * 0.4, R * 0.1, x, y, R);
    gr.addColorStop(0, rgba(col, 0.95)); gr.addColorStop(0.7, rgba(mixC(col, shade, 0.6), 0.75)); gr.addColorStop(1, rgba(shade, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, O.TAU); g.fill();
  }
  return c;
}
let padAcc = 0, steamAcc = 0, trailLast = null;
function updateSmoke(v, UT, dt, sky) {
  if (!v || v.kind !== 'ship') { smoke.length = 0; return; }
  if (smokeV !== v.id) { smoke.length = 0; smokeV = v.id; }
  const b = BODIES[v.body];
  const firing = v.thrusting && (v.mode === 'flight' || v.mode === 'landed');
  if (!b.atm || !(firing || v.landing)) return;
  const s = V.vState(v, UT), alt = s.r - b.R, P = V.pressure(v.body, alt);
  if (P < 0.02) return;
  const ra = O.rotAngle(v.body, UT), now = performance.now();
  const bottom = v.mode === 'landed' ? 0 : alt - (v.comH || 0);
  const bw = PARTS[v.parts[v.parts.length - 1].id].w, hM = partsHeight(v.parts);
  const hd = v._dh != null ? v._dh : v.heading, ux = Math.cos(hd), uy = Math.sin(hd);
  const atSite = v.body === HOME && Math.abs(O.wrapPi(Math.atan2(s.y, s.x) - ra - LAUNCH_SITE)) * b.R < 120;
  const I = Math.max(0, 1 - bottom / 55) * Math.min(1, v.throttle || 1);
  const push = o => { if (smoke.length < 600) smoke.push(Object.assign({ body: v.body, born: now }, o)); };
  if (atSite && I > 0) {
    // exhaust forced through the flame trench comes out of the tunnels on both flanks
    padAcc += dt * 46 * I;
    while (padAcc >= 1) {
      padAcc -= 1;
      const sd = Math.random() < 0.5 ? -1 : 1;
      push({ ground: true, a: LAUNCH_SITE + sd * 47 / b.R, r: b.R - 7 - Math.random() * 2, life: 7 + Math.random() * 6,
             s0: 4, s1: 14 + Math.random() * 16, da: sd * (22 + Math.random() * 30) / b.R, dr: 0.8 + Math.random() * 2.5, slow: 0.32 });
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
  if (v.mode === 'flight' && bottom > 3 && !v.landing && firing) {
    const back = (v.comH || 0) + bw * 1.2, x = s.x - ux * back, y = s.y - uy * back;
    const a = Math.atan2(y, x) - ra, r = Math.hypot(x, y);
    const L = trailLast && trailLast.id === v.id ? trailLast : null;
    if (L) {
      const dx = (a - L.a) * b.R, dz = r - L.r, dist = Math.hypot(dx, dz), gap = bw * 0.7 * (1 + alt / 4000);
      const n = Math.min(24, Math.floor(dist / gap));
      for (let j = 1; j <= n; j++) {
        const f = j / n, pa = L.a + (a - L.a) * f, pr = L.r + (r - L.r) * f;
        push({ ground: false, a: pa + (Math.random() - 0.5) * bw * 0.4 / b.R, r: pr, life: 6 + Math.random() * 3,
               s0: bw * 0.8, s1: bw * (2.6 + Math.random() * 1.6) * (1 + (1 - P) * 2), da: (Math.random() - 0.5) * 1.2 / b.R, dr: 0.2, slow: 0, trail: true });
      }
      if (n > 0 || dist > gap * 40) trailLast = { id: v.id, a, r };
    } else trailLast = { id: v.id, a, r };
  } else trailLast = null;
  void sky; void hM;
}
function drawSmoke(ctx, UT, active, mapMode, sky, groundPass) {
  if (!smoke.length) return;
  if (!puffW) { puffW = puffSprite(false); puffF = puffSprite(true); puffD = puffSprite('dark'); }
  const now = performance.now();
  const day = sky ? sky.day : 0.2;
  const base = mixC([70, 76, 90], [214, 218, 224], day);
  for (let i = smoke.length - 1; i >= 0; i--) if ((now - smoke[i].born) / 1000 > smoke[i].life) smoke.splice(i, 1);
  if (mapMode || !active || !smoke.length) return;
  const k = rocketK(active, true, false), ra = O.rotAngle(smoke[0].body, UT), bp = O.bodyAbs(smoke[0].body, UT);
  ctx.save();
  for (const p of smoke) {
    if (!!p.ground !== groundPass) continue;
    const age = (now - p.born) / 1000, e = age / p.life;
    const tt = p.slow ? (1 - Math.exp(-p.slow * age)) / p.slow : age;     // billows slow down as they spread
    const a = p.a + ra + p.da * tt, r = p.r + p.dr * age;
    const wx = bp.x + r * Math.cos(a), wy = bp.y + r * Math.sin(a);
    const [x, y] = p.ground ? w2s(wx, wy) : relScreen(active, UT, wx, wy);
    const size = (p.s0 + (p.s1 - p.s0) * Math.sqrt(e)) * (p.ground ? T.scale : k);
    if (x < -size || x > T.W + size || y < -size || y > T.H + size) continue;
    const al = Math.max(0, Math.min(1, (1 - e) * 1.4) * (p.trail ? 0.42 : p.slow ? 0.85 : 0.6)) * (age < 0.25 ? age / 0.25 : 1);
    ctx.globalAlpha = al * (0.25 + 0.75 * day); ctx.drawImage(puffW, x - size, y - size, size * 2, size * 2);
    if (day < 0.9) { ctx.globalAlpha = al * (1 - day) * 0.8; ctx.drawImage(puffD, x - size, y - size, size * 2, size * 2); }
    if (age < 0.6 && !p.trail) { ctx.globalAlpha = (1 - age / 0.6) * 0.5; ctx.drawImage(puffF, x - size * 0.8, y - size * 0.8, size * 1.6, size * 1.6); }
  }
  // tint: the sprite is white, dim it for night
  ctx.restore();
  void base;
}

// ---------------------------------------------------------------- base panorama (side view of the space center)
export const BASE_SLOT_W = 140;
export let baseK = 1;                       // scale of the base scene (bigger on tall screens)
export function baseSlotX(i) { return (90 + i * BASE_SLOT_W) * baseK; }
const BASE_NAMES = { pad: 'Launch Pad', hangar: 'Assembly', obs: 'Observatory', mine: 'Mine', fuel: 'Fuel Plant', solar: 'Solar Farm', lab: 'Lab', store: 'Storage' };
let baseBg = null, baseBgKey = '';
// the sun as seen from the launch site right now (the base and the flight view share one clock)
// daylight at a surface vessel (0 night .. 1 day)
function surfDay(v, UT) { const st = V.vState(v, UT), p = O.bodyAbs(v.body, UT); return smooth(-0.15, 0.15, sunElev(v.body, p.x + st.x, p.y + st.y, UT)); }
export function siteSun(UT) {
  const b = BODIES[HOME], p = O.bodyAbs(HOME, UT), a = LAUNCH_SITE + O.rotAngle(HOME, UT);
  const e = sunElev(HOME, p.x + b.R * Math.cos(a), p.y + b.R * Math.sin(a), UT);
  return { elev: e, day: smooth(-0.22, 0.18, e), dusk: Math.max(0, 1 - Math.abs(e) / 0.3) };
}
function baseBackdrop(W, gy, dpr, sun) {
  const qd = Math.round(sun.day * 16), qk = Math.round(sun.dusk * 16);
  const key = `${W}|${gy}|${dpr}|${qd}|${qk}`;
  if (baseBgKey === key) return baseBg;
  baseBgKey = key;
  const day = qd / 16, dusk = qk / 16;
  baseBg = document.createElement('canvas'); baseBg.width = W * dpr; baseBg.height = gy * dpr;
  const g = baseBg.getContext('2d'); g.scale(dpr, dpr);
  const N = [[5, 7, 11], [11, 17, 26], [26, 36, 51], [42, 47, 60]], D = [[42, 93, 156], [79, 134, 196], [143, 184, 224], [195, 214, 230]];
  const sky = g.createLinearGradient(0, 0, 0, gy);
  [0, 0.45, 0.8, 1].forEach((st, i) => sky.addColorStop(st, rgba(mixC(N[i], D[i], day), 1)));
  g.fillStyle = sky; g.fillRect(0, 0, W, gy);
  if (dusk > 0) {
    const glow = g.createRadialGradient(W * 0.2, gy, 0, W * 0.2, gy, W * 0.95);
    glow.addColorStop(0, `rgba(240,140,80,${0.45 * dusk})`); glow.addColorStop(0.4, `rgba(180,90,90,${0.14 * dusk})`); glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, gy);
  }
  const r = mulberry(9), sa = 1 - day;
  if (sa > 0.02) for (let i = 0; i < 90; i++) { const y = r() * gy * 0.7; g.fillStyle = `rgba(255,255,255,${sa * (0.08 + r() * 0.4) * (1 - y / (gy * 0.7))})`; g.fillRect(r() * W, y, r() < 0.9 ? 1 : 1.5, r() < 0.9 ? 1 : 1.5); }
  return baseBg;
}
export function drawBase(ctx, W, H, o) {
  const { scroll, sel, time, plots, padLevel, hangarLevel, obsLevel, padParts, ghostParts, eff, flash, survey, dpr } = o;
  baseScrap = o.scrap || 0;
  baseK = Math.max(1, Math.min(1.7, H / 330));
  const K = baseK, SW = BASE_SLOT_W * K;
  const gy = Math.round(H * 0.74);
  const sun = o.sun || { day: 0, dusk: 1 };
  baseDay = sun.day;
  ctx.drawImage(baseBackdrop(W, gy, dpr || 1, sun), 0, 0, W, gy);
  // Selene, low in the sky
  const mx = W * 0.8 - scroll * 0.02, my = H * 0.14;
  const mg = ctx.createRadialGradient(mx, my, 0, mx, my, 40); mg.addColorStop(0, 'rgba(230,226,215,0.16)'); mg.addColorStop(1, 'rgba(230,226,215,0)');
  ctx.globalAlpha = Math.max(0.25, 1 - sun.day * 0.75);
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 40, 0, O.TAU); ctx.fill();
  ctx.fillStyle = '#e6e2d6'; ctx.beginPath(); ctx.arc(mx, my, 10, 0, O.TAU); ctx.fill();
  ctx.fillStyle = rgba(mixC([8, 11, 17], [79, 134, 196], sun.day), 0.92); ctx.beginPath(); ctx.arc(mx + 4.5, my - 2, 9.5, 0, O.TAU); ctx.fill();
  ctx.globalAlpha = 1;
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
  // your satellites drift across the sky
  const nS = Math.min(14, o.sats || 0);
  for (let i = 0; i < nS; i++) {
    const sp = 0.012 + hash(i * 7) * 0.02, f = (time * sp + hash(i * 3)) % 1;
    const x = -20 + f * (W + 40), y = gy * (0.12 + hash(i * 11) * 0.4) - Math.sin(f * Math.PI) * 18;
    ctx.fillStyle = `rgba(255,255,255,${0.55 * Math.sin(f * Math.PI)})`; ctx.fillRect(x, y, 1.5, 1.5);
  }
  const dc = (n, d2) => rgba(mixC(n, d2, sun.day), 1);
  ridge(0.12, dc([28, 36, 49], [96, 116, 140]), dc([20, 26, 35], [74, 92, 112]), 34, 78, 1, true);
  ridge(0.3, dc([18, 24, 32], [58, 74, 70]), dc([14, 18, 24], [44, 56, 52]), 20, 34, 3, false);
  // ground with a faint reflection of the sky glow
  const gg = ctx.createLinearGradient(0, gy, 0, H);
  gg.addColorStop(0, dc([18, 21, 26], [70, 76, 70])); gg.addColorStop(0.2, dc([11, 13, 16], [52, 58, 52])); gg.addColorStop(1, dc([7, 8, 10], [36, 40, 36]));
  ctx.fillStyle = gg; ctx.fillRect(0, gy, W, H - gy);
  ctx.fillStyle = 'rgba(255,190,150,0.16)'; ctx.fillRect(0, gy, W, 1);
  // service road with small lights
  ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(0, gy + 4, W, 3);
  for (let x = -((scroll * 1) % 60); x < W; x += 60) { ctx.fillStyle = 'rgba(255,200,140,0.5)'; ctx.fillRect(x, gy + 5, 2, 1); }
  const slots = [{ b: 'pad', l: padLevel }, { b: 'hangar', l: hangarLevel }, { b: 'obs', l: obsLevel }, ...plots];
  const hits = [];
  // lamp posts along the service road, between the buildings
  for (let i = 0; i < slots.length - 1; i++) {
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

  // pipes and power lines tie the base together
  const span0 = baseSlotX(0) - scroll, span1 = baseSlotX(slots.length - 1) - scroll;
  ctx.strokeStyle = 'rgba(120,135,155,0.22)'; ctx.lineWidth = 1;
  for (let x = Math.max(-40, span0 - 60 * K); x < Math.min(W + 40, span1 + 60 * K); x += 70 * K) {
    ctx.fillStyle = '#1b2028'; ctx.fillRect(x, gy - 34 * K, 1.5, 34 * K);
    ctx.beginPath(); ctx.moveTo(x, gy - 33 * K); ctx.quadraticCurveTo(x + 35 * K, gy - 27 * K, x + 70 * K, gy - 33 * K); ctx.stroke();
  }
  slots.forEach((p, i) => {
    const x = baseSlotX(i) - scroll;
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
    } else drawBuilding(ctx, p.b, p.l, time, eff, p.b === 'pad' ? (padParts || ghostParts) : null, !padParts, survey);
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
      ctx.fillStyle = sel === i ? '#f06a2c' : 'rgba(236,231,220,0.3)'; ctx.font = "500 9.5px 'GF Mono', monospace"; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.fillText(`LV ${String(p.l).padStart(2, '0')}`, x, gy + 33); ctx.restore();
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
  // overview rail: where everything is, and where you are looking
  const rx0 = 16, rx1 = W - 16, ry = 14, total = span1 + scroll - (span0 + scroll) || 1;
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(rx0, ry, rx1 - rx0, 1);
  const rail = [];
  slots.forEach((p2, i) => {
    const fx = rx0 + (rx1 - rx0) * ((baseSlotX(i) - baseSlotX(0)) / total);
    rail.push({ i, x: fx });
    ctx.fillStyle = sel === i ? '#f06a2c' : p2 ? 'rgba(236,231,220,0.55)' : 'rgba(236,231,220,0.2)';
    ctx.fillRect(fx - 1, ry - 2, 2, 5);
  });
  const v0 = rx0 + (rx1 - rx0) * ((scroll + 0 - (baseSlotX(0) - 90 * K)) / (total + 180 * K));
  const vw = (rx1 - rx0) * (W / (total + 180 * K));
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.strokeRect(Math.max(rx0 - 2, v0), ry - 5, Math.min(vw, rx1 - rx0), 11);
  return { hits, gy, rail: { y: ry, x0: rx0, x1: rx1, items: rail } };
}
let baseScrap = 0, baseDay = 0;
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
  const lean = Math.sin(t * 0.7) * 2.5 + 3, h = 15 * s * f, w = 3.8 * s;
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
  // heat haze / smoke above
  for (let i = 0; i < 3; i++) {
    const ph = ((t * 0.35 + i / 3) % 1);
    ctx.fillStyle = `rgba(120,120,130,${0.12 * (1 - ph)})`;
    ctx.beginPath(); ctx.arc(x + lean + ph * 10, y - h - 4 - ph * 26, 3 + ph * 7, 0, O.TAU); ctx.fill();
  }
}
function drawBuilding(ctx, type, L, t, eff, rocket, ghost, survey) {
  const lv = Math.min(L, 10);
  switch (type) {
    case 'pad': {
      // concrete deck and flame trench
      block(ctx, -58, 0, 116, 9, '#2f3640', 8);
      ctx.fillStyle = '#0b0d10'; ctx.fillRect(-14, -9, 28, 9);
      ctx.fillStyle = '#3a434f'; ctx.fillRect(-30, -13, 60, 4);
      const th = 92 + lv * 22;
      lattice(ctx, -50, -9, 12, th - 9, 10, '#a24c26');      // launch towers are painted signal orange
      ctx.fillStyle = '#a24c26'; ctx.fillRect(-54, -th - 2, 26, 3);                    // crane jib
      ctx.fillRect(-38, -th * 0.62, 22, 2); ctx.fillRect(-38, -th * 0.36, 20, 2);        // swing arms
      beacon(ctx, -44, -th - 6, t);
      // lightning masts
      ctx.fillStyle = '#2c333d'; ctx.fillRect(48, -th - 20, 2, th + 11); ctx.fillRect(-64, -th - 10, 2, th + 1);
      beacon(ctx, 49, -th - 22, t, 1.7);
      if (rocket && rocket.length) {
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
      windows(ctx, -w / 2 + 6, -h + 22, 3, Math.floor((h - 30) / 9), 7, 9, t, 3);
      windows(ctx, 26, -h + 22, 2, Math.floor((h - 30) / 9), 7, 9, t, 7);
      ctx.fillStyle = '#3c4552'; ctx.fillRect(30, -h - 22, 2, 22); beacon(ctx, 31, -h - 24, t, 0.9);
      break;
    }
    case 'obs': {
      // base building + rotating dome with a slit; the telescope tracks while a survey runs
      block(ctx, -44, 0, 88, 22, COL.face, 7);
      windows(ctx, -38, -16, 8, 1, 10, 0, t, 11);
      const busy = survey && survey.length > 0;
      const r = 30 + lv * 2.5, cy = -22;
      const g = ctx.createRadialGradient(-r * 0.4, cy - r * 0.5, r * 0.1, 0, cy, r);
      g.addColorStop(0, '#f2f4f6'); g.addColorStop(0.55, '#b4bac2'); g.addColorStop(1, '#4a525d');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, cy, r, Math.PI, 0); ctx.closePath(); ctx.fill();
      const ang = busy ? -0.35 + Math.sin(t * 0.08) * 0.35 : -0.5;
      ctx.save(); ctx.beginPath(); ctx.arc(0, cy, r, Math.PI, 0); ctx.clip();
      ctx.translate(0, cy); ctx.rotate(ang);
      ctx.fillStyle = '#0c0f14'; ctx.fillRect(-5, -r - 2, 10, r);
      ctx.restore();
      ctx.save(); ctx.translate(0, cy - 4); ctx.rotate(ang);
      ctx.fillStyle = '#5d6672'; ctx.fillRect(-3, -r * 0.95, 6, r * 0.8);
      ctx.restore();
      ctx.fillStyle = busy ? '#f06a2c' : '#3a434f'; ctx.fillRect(36, -20, 2, 2);
      break;
    }
    case 'mine': {
      // ore heaps, conveyor and a headframe with a turning wheel
      for (let i = 0; i < Math.min(4, 1 + Math.floor(lv / 2)); i++) {
        const hx = -52 + i * 14, hh = 12 + i * 3 + lv;
        const g = ctx.createLinearGradient(hx - 12, 0, hx + 12, 0); g.addColorStop(0, '#4a4036'); g.addColorStop(0.4, '#6d5d4a'); g.addColorStop(1, '#2a241e');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(hx - 14, 0); ctx.quadraticCurveTo(hx, -hh * 1.4, hx + 14, 0); ctx.fill();
      }
      ctx.strokeStyle = '#3c4552'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(6, -38 - lv * 2); ctx.stroke();
      const hh = 64 + lv * 5;
      lattice(ctx, 10, 0, 22, hh, 11);
      ctx.save(); ctx.translate(21, -hh); ctx.rotate(t * 1.6 * eff);
      ctx.strokeStyle = '#a3abb6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 11, 0, O.TAU); ctx.stroke();
      for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.stroke(); }
      ctx.restore();
      block(ctx, 34, 0, 22, 20, COL.face, 5); windows(ctx, 38, -14, 2, 1, 8, 0, t, 21);
      beacon(ctx, 21, -hh - 14, t, 2.2);
      break;
    }
    case 'fuel': {
      const n = Math.min(3, 1 + Math.floor(lv / 3));
      ctx.strokeStyle = '#3c4552'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-56, -6); ctx.lineTo(40, -6); ctx.stroke();
      for (let i = 0; i < n; i++) {
        const x = -38 + i * 28, r = 12 + Math.min(lv, 6);
        ctx.fillStyle = '#3c4552'; ctx.fillRect(x - r * 0.6, -r, 2, r); ctx.fillRect(x + r * 0.6 - 2, -r, 2, r);
        sphereTank(ctx, x, -r - r * 0.9, r);
      }
      // flare stack
      ctx.fillStyle = '#3c4552'; ctx.fillRect(44, -82, 4, 82);
      ctx.fillStyle = '#5a6370'; ctx.fillRect(42.5, -84, 7, 3);
      if (eff > 0) flare(ctx, 46, -84, t, 0.7 + 0.3 * Math.min(1, eff));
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
    case 'lab': {
      block(ctx, -46, 0, 70, 30, COL.face, 7);
      windows(ctx, -40, -24, 8, 2, 8, 8, t, 31);
      const r = 18 + lv * 1.5;
      const g = ctx.createRadialGradient(-12 - r * 0.4, -30 - r * 0.5, r * 0.1, -12, -30, r);
      g.addColorStop(0, '#eef0f2'); g.addColorStop(0.6, '#a2a9b2'); g.addColorStop(1, '#454d58');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(-12, -30, r, Math.PI, 0); ctx.fill();
      // radio dish slowly scanning
      ctx.fillStyle = '#3c4552'; ctx.fillRect(38, -34, 3, 34);
      ctx.save(); ctx.translate(39.5, -38); ctx.rotate(-0.7 + Math.sin(t * 0.25) * 0.35);
      ctx.fillStyle = '#c7ccd3'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 5, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#c7ccd3'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -12); ctx.stroke();
      ctx.restore();
      beacon(ctx, -12, -30 - r - 3, t, 3.1);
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
      break;
    }
    case 'store': {
      const n = Math.min(4, 1 + Math.floor(lv / 2));
      block(ctx, -58, 0, 40, 18, COL.face, 5);
      ctx.fillStyle = '#14181e'; ctx.fillRect(-48, -12, 16, 12);
      for (let i = 0; i < n; i++) silo(ctx, -12 + i * 18, 0, 15, 34 + lv * 3 + (i % 2) * 6);
      break;
    }
  }
}

// ---------------------------------------------------------------- spacecraft models (metres; +y = away from the planet)
// Station layout: the core in the middle, modules grow out along the axis and onto radial ports.
const MOD = { core: { L: 8, D: 4.2, c: [222, 218, 208], band: '#f06a2c' }, lab: { L: 7, D: 4, c: [232, 228, 218], band: '#8fa8d0' },
              hab: { L: 7.5, D: 4.6, c: [236, 231, 220], band: '#ece7dc' }, depot: { L: 6, D: 3.6, c: [210, 204, 190], band: '#d8a44a' } };
export function stationLayout(mods) {
  const out = [{ m: mods[0] || 'core', x: 0, y: 0, rot: 0 }];
  let right = MOD.core.L / 2, left = -MOD.core.L / 2;
  const ports = [];            // radial attach points already used
  const chain = [];            // axis modules (for radial ports later)
  for (let i = 1; i < mods.length; i++) {
    const m = mods[i], d = MOD[m] || MOD.lab, k = (i - 1) % 6;
    if (k === 2 || k === 5) {
      // a radial port: up first, then down, on the core then on the chain
      const hosts = [{ x: 0, D: MOD.core.D }, ...chain];
      let placed = false;
      for (const h of hosts) for (const dir of [1, -1]) {
        const key = `${h.x}|${dir}`;
        if (placed || ports.includes(key)) continue;
        ports.push(key); placed = true;
        out.push({ m, x: h.x, y: dir * (h.D / 2 + 0.6 + d.L / 2), rot: Math.PI / 2 });
      }
      if (placed) continue;
    }
    if (k % 2 === 0) { const x = right + 0.6 + d.L / 2; out.push({ m, x, y: 0, rot: 0 }); chain.push({ x, D: d.D }); right = x + d.L / 2; }
    else { const x = left - 0.6 - d.L / 2; out.push({ m, x, y: 0, rot: 0 }); chain.push({ x, D: d.D }); left = x - d.L / 2; }
  }
  const arrays = Math.min(8, 1 + Math.floor(mods.length / 2));
  return { mods: out, left, right, arrays };
}
export function vesselSize(v) {
  if (v.kind === 'ship') return partsHeight(v.parts) || 8;
  if (v.kind === 'sat') return 9;
  if (v.kind === 'station') { const L = stationLayout(v.station.modules); return Math.max(26, (L.right - L.left) + 2 * (4 + Math.floor((L.arrays - 1) / 2) * 4.5 + 2)) * 0.55; }
  if (v.kind === 'outpost') {
    if (v.mode === 'rails') return 18 + (v.base ? v.base.modules.length : 1) * 4;
    const L = baseLayout(v.base ? v.base.modules : ['hub']), pop = (v.base && v.base.pop) || 0;
    return Math.max(30, (L.right - L.left + 34 + (pop > 40 ? 30 : 0)) * 0.5);
  }
  return 10;
}
function drawModule(ctx, m, k, sel, t) {
  const d = MOD[m] || MOD.lab, L = d.L * k, D = d.D * k;
  ctx.save();
  if (sel) { ctx.shadowColor = '#f06a2c'; ctx.shadowBlur = 8; }
  const g = ctx.createLinearGradient(0, -D / 2, 0, D / 2);
  g.addColorStop(0, rgba(mixC(d.c, [255, 255, 255], 0.5), 1)); g.addColorStop(0.35, rgba(d.c, 1)); g.addColorStop(1, rgba(mixC(d.c, [0, 0, 0], 0.55), 1));
  ctx.fillStyle = g;
  if (m === 'depot') {
    // two spherical tanks in a frame
    ctx.fillRect(-L / 2, -D * 0.08, L, D * 0.16);
    for (const x of [-L * 0.25, L * 0.25]) { const r = D * 0.48; const sg = ctx.createRadialGradient(x - r * 0.3, -r * 0.35, r * 0.1, x, 0, r); sg.addColorStop(0, '#f4efe4'); sg.addColorStop(0.6, '#c9b58e'); sg.addColorStop(1, '#5c5140'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, 0, r, 0, O.TAU); ctx.fill(); }
  } else {
    const rr = Math.min(D * 0.3, L * 0.12);
    ctx.beginPath(); ctx.moveTo(-L / 2 + rr, -D / 2); ctx.lineTo(L / 2 - rr, -D / 2); ctx.quadraticCurveTo(L / 2, -D / 2, L / 2, -D / 2 + rr); ctx.lineTo(L / 2, D / 2 - rr);
    ctx.quadraticCurveTo(L / 2, D / 2, L / 2 - rr, D / 2); ctx.lineTo(-L / 2 + rr, D / 2); ctx.quadraticCurveTo(-L / 2, D / 2, -L / 2, D / 2 - rr); ctx.lineTo(-L / 2, -D / 2 + rr); ctx.quadraticCurveTo(-L / 2, -D / 2, -L / 2 + rr, -D / 2); ctx.fill();
    ctx.shadowBlur = 0;
    // panel seams and a coloured band
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 1; i < 4; i++) ctx.fillRect(-L / 2 + L * i / 4, -D / 2, Math.max(0.5, k * 0.06), D);
    ctx.fillStyle = d.band; ctx.fillRect(-L * 0.36, -D / 2, L * 0.07, D);
    if (m === 'hab') { ctx.fillStyle = `rgba(242,194,122,${0.7 + Math.sin(t * 0.7) * 0.1})`; for (let i = 0; i < 4; i++) ctx.fillRect(-L * 0.15 + i * L * 0.12, -D * 0.12, L * 0.05, D * 0.12); }
    if (m === 'lab') { ctx.fillStyle = '#1c2230'; ctx.fillRect(-L * 0.1, -D * 0.5 - k * 0.6, L * 0.3, k * 0.6); ctx.fillStyle = '#f06a2c'; ctx.fillRect(L * 0.32, -D * 0.1, k * 0.25, k * 0.25); }
    if (m === 'core') { ctx.fillStyle = '#1c1f24'; ctx.fillRect(-L * 0.08, -D * 0.2, L * 0.16, D * 0.4); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(-L * 0.08, -D * 0.2, L * 0.16, Math.max(0.6, k * 0.08)); }
  }
  ctx.restore();
}
function solarWing(ctx, x, y0, len, w, k, dir) {
  ctx.fillStyle = '#5b6068'; ctx.fillRect(x - k * 0.15, y0, k * 0.3, dir * len * k);
  const g = ctx.createLinearGradient(x - w * k / 2, 0, x + w * k / 2, 0);
  g.addColorStop(0, '#1b2a4c'); g.addColorStop(0.5, '#3a5590'); g.addColorStop(1, '#16223e');
  ctx.fillStyle = g;
  const segs = Math.max(2, Math.round(len / 3));
  for (let i = 0; i < segs; i++) {
    const a = y0 + dir * (1.2 + i * (len - 1.2) / segs) * k, b2 = dir * ((len - 1.2) / segs - 0.25) * k;
    ctx.fillRect(x - w * k / 2, Math.min(a, a + b2), w * k, Math.abs(b2));
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x - w * k / 2, y0 + dir * 1.2 * k, Math.max(0.5, k * 0.05), dir * (len - 1.2) * k);
}
export function drawStation(ctx, v, k, t, selIdx, hits, sx, sy, ang) {
  const L = stationLayout(v.station.modules);
  // main truss above the stack, solar wings and radiators hang off it
  const span = L.right - L.left, ty = -MOD.core.D / 2 - 3.2;
  ctx.fillStyle = '#6a7079'; ctx.fillRect(L.left * k, ty * k - k * 0.35, span * k, k * 0.7);
  ctx.strokeStyle = 'rgba(160,168,180,0.5)'; ctx.lineWidth = Math.max(0.5, k * 0.08);
  ctx.beginPath(); for (let x = L.left; x < L.right; x += 1.6) { ctx.moveTo(x * k, ty * k - k * 0.35); ctx.lineTo((x + 0.8) * k, ty * k + k * 0.35); } ctx.stroke();
  ctx.fillStyle = '#5b6068'; ctx.fillRect(-k * 0.3, ty * k, k * 0.6, (MOD.core.D / 2 - ty) * k * 0.6);
  for (let i = 0; i < L.arrays; i++) {
    const side = i % 2 ? -1 : 1, n = Math.floor(i / 2);
    const x = side * (span / 2 + 2 + n * 4.5) - 0 + (L.right + L.left) / 2;
    ctx.fillStyle = '#6a7079'; ctx.fillRect(Math.min(x, (L.right + L.left) / 2 + side * span / 2) * k, ty * k - k * 0.25, Math.abs(x - ((L.right + L.left) / 2 + side * span / 2)) * k + k * 0.3, k * 0.5);
    solarWing(ctx, x * k, ty * k, 12 + Math.min(4, n), 2.6, k, -1);
    solarWing(ctx, x * k, ty * k, 12 + Math.min(4, n), 2.6, k, 1);
  }
  // radiators (white, edge-on) on the truss
  if (v.station.modules.length >= 3) { ctx.fillStyle = 'rgba(235,238,242,0.9)'; ctx.fillRect(L.left * k * 0.6 - k, ty * k - 7 * k, k * 0.5, 6.5 * k); ctx.fillRect(L.right * k * 0.6, ty * k - 7 * k, k * 0.5, 6.5 * k); }
  L.mods.forEach((p, i) => {
    // docking ring between modules
    ctx.save(); ctx.translate(p.x * k, -p.y * k); ctx.rotate(-p.rot);
    drawModule(ctx, p.m, k, selIdx === i, t);
    ctx.restore();
    if (hits) {
      // screen position of this module for tapping
      const c = Math.cos(ang), s = Math.sin(ang), lx = p.x * k, ly = -p.y * k;
      hits.push({ type: 'module', id: v.id, idx: i, sx: sx + lx * c - ly * s, sy: sy + lx * s + ly * c, r: Math.max(10, (MOD[p.m] || MOD.lab).L * k * 0.45) });
    }
  });
  // blinking nav lights at the ends
  const on = Math.sin(t * 3) > 0.7;
  ctx.fillStyle = on ? '#ff5a3c' : '#3a1510'; ctx.fillRect(L.left * k - 2, -1, 2.5, 2.5);
  ctx.fillStyle = on ? '#4fbf6e' : '#103a1c'; ctx.fillRect(L.right * k, -1, 2.5, 2.5);
}
export function drawSat(ctx, part, k, t) {
  const d = PARTS[part];
  if (d.comm) {
    // body
    cyl(ctx, -1.1 * k, -1.2 * k, 2.2 * k, 2.4 * k, [196, 202, 212]);
    // two long panels sideways
    for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 1.1 * k, 0); ctx.rotate(-s * Math.PI / 2); solarWing(ctx, 0, 0, 7, 1.7, k, 1); ctx.restore(); }
    // big dish facing the planet, feed horn
    ctx.fillStyle = '#e9eaec'; ctx.beginPath(); ctx.ellipse(0, 2.1 * k, 1.9 * k, 0.75 * k, 0, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#c7ccd3'; ctx.lineWidth = Math.max(0.5, k * 0.08); ctx.beginPath(); ctx.moveTo(-1.2 * k, 2.2 * k); ctx.lineTo(0, 3.3 * k); ctx.lineTo(1.2 * k, 2.2 * k); ctx.stroke();
    ctx.fillStyle = '#c9a46a'; ctx.fillRect(-0.2 * k, 1.2 * k, 0.4 * k, 0.9 * k);
    ctx.strokeStyle = '#e9eaec'; ctx.beginPath(); ctx.moveTo(0.6 * k, -1.2 * k); ctx.lineTo(0.6 * k, -2.6 * k); ctx.stroke();
  } else {
    const big = d.sci > 1, B = big ? 1.5 : 1.1;
    for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * B * k, 0); ctx.rotate(-s * Math.PI / 2); solarWing(ctx, 0, 0, big ? 7.5 : 5, big ? 2 : 1.5, k, 1); ctx.restore(); }
    // gold-foil bus
    const g = ctx.createLinearGradient(-B * k, -B * k, B * k, B * k);
    g.addColorStop(0, '#f3d79a'); g.addColorStop(0.45, '#c79b45'); g.addColorStop(0.6, '#e6c27a'); g.addColorStop(1, '#7c5a22');
    ctx.fillStyle = g; ctx.fillRect(-B * k, -B * k, 2 * B * k, 2 * B * k);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(-B * k, -0.1 * k, 2 * B * k, 0.2 * k);
    // instruments look down at the planet
    ctx.fillStyle = '#2a2e35'; ctx.fillRect(-0.45 * k, B * k, 0.9 * k, 0.9 * k);
    ctx.fillStyle = '#5d7bd6'; ctx.beginPath(); ctx.arc(0, (B + 0.95) * k, 0.3 * k, 0, O.TAU); ctx.fill();
    if (big) {
      ctx.strokeStyle = '#c7ccd3'; ctx.lineWidth = Math.max(0.5, k * 0.08); ctx.beginPath(); ctx.moveTo(B * k * 0.6, -B * k); ctx.lineTo(B * k * 1.6, -B * k * 2.6); ctx.stroke();
      ctx.fillStyle = '#e9eaec'; ctx.beginPath(); ctx.arc(B * k * 1.6, -B * k * 2.6, 0.35 * k, 0, O.TAU); ctx.fill();
      ctx.fillStyle = '#e9eaec'; ctx.beginPath(); ctx.ellipse(-0.6 * k, -B * k, 0.9 * k, 0.35 * k, 0, Math.PI, 0); ctx.fill();
    } else { ctx.strokeStyle = '#e9eaec'; ctx.lineWidth = Math.max(0.5, k * 0.06); ctx.beginPath(); ctx.moveTo(0, -B * k); ctx.lineTo(0, -2.2 * k); ctx.stroke(); }
  }
  if (Math.sin(t * 2.3 + part.length) > 0.85) { ctx.fillStyle = '#ff5a3c'; ctx.fillRect(-0.15 * k - 1, -0.15 * k - 1, 2, 2); }
}
// the Selene base: one connected complex around the hub; every module launched plugs in with a tunnel
const LMOD_W = { hub: 16, mine: 13, hab: 15, ice: 12, lab: 12, he3: 13, farm: 18, solar: 16, skimmer: 14, depot: 12 };
export function baseLayout(mods) {
  const out = [{ m: 'hub', x: 0 }];
  let right = LMOD_W.hub / 2, left = -LMOD_W.hub / 2;
  mods.slice(1).forEach((m, i) => {
    const w = LMOD_W[m] || 12, gap = 4;
    if (i % 2 === 0) { out.push({ m, x: right + gap + w / 2 }); right += gap + w; }
    else { out.push({ m, x: left - gap - w / 2 }); left -= gap + w; }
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
export function drawLunarBase(ctx, mods, k, t, selIdx = -1, hits = null, sx = 0, sy = 0, ang = 0, opt = {}) {
  const L = baseLayout(mods), world = opt.world || 'selene';
  colonyLayer(ctx, L, k, t, opt.pop || 0, world, opt.night || 0);
  // boulders and small craters around the site
  for (let i = 0; i < 14; i++) {
    const x = (L.left - 30 + hash(i * 7) * (L.right - L.left + 60)) * k, r = (0.4 + hash(i * 13) * 1.4) * k;
    if (hash(i * 3) < 0.5) { ctx.fillStyle = world === 'rubra' ? '#7a4a38' : world === 'ignis' ? '#4e4640' : '#7d7f84'; ctx.beginPath(); ctx.ellipse(x, -r * 0.3, r, r * 0.6, 0, Math.PI, 0); ctx.fill(); }
    else { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(x, 0.1 * k, r * 2.5, r * 0.35, 0, 0, O.TAU); ctx.fill(); }
  }
  // regolith apron, tunnels between modules, a landing pad beyond the right end
  ctx.fillStyle = 'rgba(230,230,230,0.07)'; ctx.fillRect((L.left - 6) * k, -0.25 * k, (L.right - L.left + 12) * k, 0.5 * k);
  ctx.fillStyle = '#8c9098'; ctx.fillRect(L.left * k, -2.2 * k, (L.right - L.left) * k, 1.6 * k);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(L.left * k, -2.2 * k, (L.right - L.left) * k, Math.max(0.5, 0.15 * k));
  const px = L.right + 14;
  ctx.fillStyle = '#5e6066'; ctx.fillRect((px - 7) * k, -0.5 * k, 14 * k, 0.5 * k);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = Math.max(0.5, 0.12 * k); ctx.beginPath(); ctx.arc(px * k, -0.5 * k, 3.5 * k, Math.PI, 0); ctx.stroke();
  L.mods.forEach((p, i) => {
    ctx.save(); ctx.translate(p.x * k, 0);
    lunarModule(ctx, p.m, k, t, i, world);
    if (selIdx === i) { const w = (LMOD_W[p.m] || 12) * k; ctx.fillStyle = '#f06a2c'; ctx.fillRect(-w / 2, 0.6 * k, w, Math.max(1.5, 0.4 * k)); }
    ctx.restore();
    if (hits) {
      const c = Math.cos(ang), sn = Math.sin(ang), lx = p.x * k, ly = -4 * k;
      hits.push({ type: 'module', id: hits.baseId, idx: i, sx: sx + lx * c - ly * sn, sy: sy + lx * sn + ly * c, r: Math.max(12, (LMOD_W[p.m] || 12) * k * 0.5) });
    }
  });
  // a rover trundling along the base
  const span = L.right - L.left + 20, rx = (L.left - 10 + ((Math.sin(t * 0.05) + 1) / 2) * span) * k;
  ctx.fillStyle = '#c7ccd3'; ctx.fillRect(rx - 1.6 * k, -1.7 * k, 3.2 * k, 1 * k);
  ctx.fillStyle = '#2a2e35'; ctx.beginPath(); ctx.arc(rx - 1 * k, -0.45 * k, 0.45 * k, 0, O.TAU); ctx.arc(rx + 1 * k, -0.45 * k, 0.45 * k, 0, O.TAU); ctx.fill();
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
// the Jovus refinery: a ring with a spine and modules strung along it, skimmer booms reaching down to the clouds
export function drawOrbitalBase(ctx, mods, k, t, selIdx = -1, hits = null, sx = 0, sy = 0, ang = 0, pop = 0) {
  const n = mods.length, len = 10 + n * 7;
  ctx.fillStyle = '#5b6068'; ctx.fillRect(-len / 2 * k, -0.5 * k, len * k, 1 * k);
  // the ring turns slowly: drawn as an ellipse seen edge-on
  const ry = 9 + Math.min(10, pop / 12);
  ctx.strokeStyle = '#c7ccd3'; ctx.lineWidth = Math.max(0.8, 0.9 * k);
  ctx.beginPath(); ctx.ellipse(0, 0, 2.4 * k, ry * k, 0, 0, O.TAU); ctx.stroke();
  ctx.fillStyle = `rgba(242,194,122,${0.5 + 0.3 * Math.sin(t * 0.5)})`;
  for (let j = 0; j < Math.min(14, 3 + pop / 6); j++) { const a = t * 0.15 + j * O.TAU / 14; ctx.fillRect((Math.cos(a) * 2.4 - 0.3) * k, (Math.sin(a) * ry - 0.3) * k, 0.6 * k, 0.6 * k); }
  mods.forEach((m, i) => {
    const x = (-len / 2 + 6 + i * 7) * k, c = { hub: '#e9eaec', skimmer: '#9fc7b5', hab: '#ece7dc', lab: '#8fa8d0', depot: '#d8a44a' }[m] || '#d9dce0';
    if (m === 'hub') { ctx.fillStyle = '#e9eaec'; ctx.fillRect(x - 1.8 * k, -1.8 * k, 3.6 * k, 3.6 * k); ctx.fillStyle = '#f06a2c'; ctx.fillRect(x - 1.8 * k, -0.3 * k, 3.6 * k, 0.6 * k); }
    else if (m === 'skimmer') {
      ctx.strokeStyle = '#8f98a4'; ctx.lineWidth = Math.max(0.5, 0.25 * k);
      ctx.beginPath(); ctx.moveTo(x, 1 * k); ctx.lineTo(x, 9 * k); ctx.stroke();
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 1.4 * k, 9 * k); ctx.lineTo(x + 1.4 * k, 9 * k); ctx.lineTo(x, 11.5 * k); ctx.fill();
      ctx.fillStyle = '#d9dce0'; ctx.fillRect(x - 1.4 * k, -1.2 * k, 2.8 * k, 2.4 * k);
    } else {
      ctx.fillStyle = '#d9dce0'; ctx.fillRect(x - 2.2 * k, -1.5 * k, 4.4 * k, 3 * k);
      ctx.fillStyle = c; ctx.fillRect(x - 2.2 * k, -1.5 * k, 0.8 * k, 3 * k);
      if (m === 'depot') { ctx.fillStyle = '#c9ccd1'; ctx.beginPath(); ctx.arc(x, -2.6 * k, 1.3 * k, 0, O.TAU); ctx.fill(); }
    }
    if (selIdx === i) { ctx.fillStyle = '#f06a2c'; ctx.fillRect(x - 2.4 * k, 2.2 * k, 4.8 * k, Math.max(1.5, 0.35 * k)); }
    if (hits) { const cc = Math.cos(ang), sn = Math.sin(ang); hits.push({ type: 'module', id: hits.baseId, idx: i, sx: sx + x * cc, sy: sy + x * sn, r: Math.max(12, 3.5 * k) }); }
  });
  // radiators
  ctx.fillStyle = '#3a3f47'; ctx.fillRect((len / 2 + 0.5) * k, -4 * k, 1.2 * k, 8 * k);
  if (Math.sin(t * 2.4) > 0.7) { ctx.fillStyle = '#4fbf6e'; ctx.fillRect((len / 2 + 1.7) * k, -0.3 * k, 0.6 * k, 0.6 * k); }
}
// all outposts on a world are drawn as one base around the first one
export function baseAnchor(v, vessels) {
  return vessels.filter(x => x.kind === 'outpost' && x.body === v.body).sort((a, b) => a.id - b.id)[0] || v;
}
// close-up in space: the world below drawn on its own (much smaller) scale, so it reads as a horizon
function drawBackdrop(ctx, cs, UT, hitsIgnored) {
  const saved = { ...T };
  const sB = T.H * 0.3 / Math.max(cs.alt, 15e3);
  setView(T.cx, T.cy, sB, T.rot, T.W, T.H);
  drawBody(ctx, cs.body, UT, hitsIgnored, false, null);
  const b = BODIES[cs.body];
  if (b.parent && b.parent !== 'sol') drawBody(ctx, b.parent, UT, hitsIgnored, false, null);
  for (const k of b.children || []) drawBody(ctx, k, UT, hitsIgnored, false, null);
  setView(saved.cx, saved.cy, saved.scale, saved.rot, saved.W, saved.H);
}
