// Grim Frontier — canvas rendering: flight view, orbit/system map, planets, rockets, base panorama.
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
export const view = T;

// ---------------------------------------------------------------- helpers
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function fmtDist(m) {
  const a = Math.abs(m);
  if (!isFinite(m)) return '∞';
  if (a < 1e4) return `${Math.round(m)} m`;
  if (a < 1e7) return `${(m / 1e3).toFixed(a < 1e5 ? 1 : 0)} km`;
  if (a < 1e10) return `${(m / 1e6).toFixed(1)} Mm`;
  return `${(m / 1e9).toFixed(2)} Gm`;
}
const SKY = { terra: [110, 170, 240], aurelia: [230, 200, 130], rubra: [215, 150, 115], jovus: [210, 170, 120] };
const GROUND = { terra: '#4b8a3c', selene: '#8d8d8d', rubra: '#a8502c', aurelia: '#b39a5a', ignis: '#7a6e62', jovus: '#c89a60' };

// per-body surface features (blobs in the body-fixed frame)
const FEATURES = {};
for (const id in BODIES) {
  const r = mulberry(id.length * 97 + id.charCodeAt(0));
  const f = [];
  const n = id === 'terra' ? 11 : id === 'jovus' ? 0 : 9;
  for (let i = 0; i < n; i++) f.push({ a: r() * O.TAU, d: 0.15 + r() * 0.7, s: 0.12 + r() * (id === 'terra' ? 0.25 : 0.12), k: r() });
  FEATURES[id] = f;
}

// ---------------------------------------------------------------- stars
let starCanvas = null, starKey = '';
function stars(ctx, W, H, dpr) {
  const key = `${W}x${H}x${dpr}`;
  if (key !== starKey) {
    starKey = key; starCanvas = document.createElement('canvas');
    starCanvas.width = W * dpr; starCanvas.height = H * dpr;
    const g = starCanvas.getContext('2d'), r = mulberry(42);
    g.fillStyle = '#03050b'; g.fillRect(0, 0, starCanvas.width, starCanvas.height);
    for (let i = 0; i < 220; i++) {
      g.fillStyle = `rgba(${200 + r() * 55 | 0},${205 + r() * 50 | 0},255,${0.2 + r() * 0.7})`;
      const s = (r() < 0.92 ? 1 : 2) * dpr; g.fillRect(r() * starCanvas.width, r() * starCanvas.height, s, s);
    }
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(starCanvas, 0, 0); ctx.restore();
}

// ---------------------------------------------------------------- bodies
function drawBody(ctx, id, UT, hits, showLabel) {
  const b = BODIES[id], p = O.bodyAbs(id, UT);
  const [sx, sy] = w2s(p.x, p.y);
  const rpx = b.R * T.scale;
  const margin = rpx + (b.atm ? b.atm.h * T.scale * 1.5 : 0) + 20;
  hits.push({ type: 'body', id, sx, sy, r: Math.max(rpx, 14) });
  if (sx < -margin || sx > T.W + margin || sy < -margin || sy > T.H + margin) return;
  if (b.kind === 'star') {
    const glowR = Math.max(rpx * 3, 18);
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, glowR);
    g.addColorStop(0, '#fffbe8'); g.addColorStop(Math.min(0.99, Math.max(0.05, rpx / glowR)), '#ffd27a'); g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, glowR, 0, O.TAU); ctx.fill();
    if (showLabel && rpx < 30) label(ctx, b.name, sx, sy + Math.max(rpx, 8) + 12, '#ffd27a');
    return;
  }
  if (rpx > 40000) { drawGroundLocal(ctx, id, p, UT); return; }
  if (rpx < 2.5) {
    ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(sx, sy, 2.5, 0, O.TAU); ctx.fill();
    if (showLabel) label(ctx, b.name, sx, sy + 13, b.color);
    return;
  }
  // atmosphere glow
  if (b.atm) {
    const ar = (b.R + b.atm.h * 1.4) * T.scale;
    const sky = SKY[id] || [200, 200, 200];
    const g = ctx.createRadialGradient(sx, sy, rpx * 0.98, sx, sy, ar);
    g.addColorStop(0, `rgba(${sky},0.55)`); g.addColorStop(1, `rgba(${sky},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, ar, 0, O.TAU); ctx.fill();
  }
  ctx.save();
  ctx.beginPath(); ctx.arc(sx, sy, rpx, 0, O.TAU); ctx.clip();
  ctx.fillStyle = b.color; ctx.fillRect(sx - rpx, sy - rpx, rpx * 2, rpx * 2);
  const ra = O.rotAngle(id, UT);
  if (b.gas) {          // gas giant seen from the pole: concentric bands
    for (let i = 10; i >= 1; i--) {
      ctx.fillStyle = i % 2 ? 'rgba(120,70,30,0.25)' : 'rgba(255,235,200,0.18)';
      ctx.beginPath(); ctx.arc(sx, sy, rpx * i / 10, 0, O.TAU); ctx.fill();
    }
    const [ex, ey] = w2s(p.x + b.R * 0.6 * Math.cos(ra), p.y + b.R * 0.6 * Math.sin(ra));
    ctx.fillStyle = 'rgba(190,80,50,0.6)'; ctx.beginPath(); ctx.ellipse(ex, ey, rpx * 0.12, rpx * 0.08, 0, 0, O.TAU); ctx.fill();
  } else {
    for (const f of FEATURES[id]) {
      const [fx, fy] = w2s(p.x + b.R * f.d * Math.cos(f.a + ra), p.y + b.R * f.d * Math.sin(f.a + ra));
      const fr = rpx * f.s;
      if (id === 'terra') ctx.fillStyle = f.k < 0.7 ? '#3f7a39' : '#8a7a4a';
      else if (id === 'selene' || id === 'ignis') ctx.fillStyle = f.k < 0.5 ? 'rgba(60,60,60,0.35)' : 'rgba(255,255,255,0.08)';
      else if (id === 'rubra') ctx.fillStyle = 'rgba(90,30,15,0.35)';
      else ctx.fillStyle = 'rgba(255,250,230,0.25)';
      ctx.beginPath(); ctx.arc(fx, fy, fr, 0, O.TAU); ctx.fill();
    }
    if (id === 'terra' || id === 'rubra') {       // polar cap (we look down on the north pole)
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(sx, sy, rpx * 0.13, 0, O.TAU); ctx.fill();
    }
    if (id === 'terra') {                          // clouds drift a little faster than the ground
      for (const f of FEATURES[id]) {
        const [fx, fy] = w2s(p.x + b.R * (1 - f.d * 0.8) * Math.cos(f.a * 1.7 + ra * 1.3), p.y + b.R * (1 - f.d * 0.8) * Math.sin(f.a * 1.7 + ra * 1.3));
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(fx, fy, rpx * f.s * 0.6, 0, O.TAU); ctx.fill();
      }
    }
  }
  // night side
  const [sunx, suny] = w2s(0, 0);
  let ux = sunx - sx, uy = suny - sy; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  const g = ctx.createLinearGradient(sx + ux * rpx, sy + uy * rpx, sx - ux * rpx, sy - uy * rpx);
  g.addColorStop(0, 'rgba(0,0,10,0)'); g.addColorStop(0.45, 'rgba(0,0,10,0.05)'); g.addColorStop(1, 'rgba(0,0,10,0.72)');
  ctx.fillStyle = g; ctx.fillRect(sx - rpx, sy - rpx, rpx * 2, rpx * 2);
  ctx.restore();
  if (showLabel && rpx < 40) label(ctx, b.name, sx, sy + rpx + 13, '#cfd8ea');
}
function drawGroundLocal(ctx, id, p, UT) {
  const b = BODIES[id];
  const [wx, wy] = s2w(T.W / 2, T.H / 2);
  const phc = Math.atan2(wy - p.y, wx - p.x);
  const diag = Math.hypot(T.W, T.H) / T.scale;
  const span = Math.min(Math.PI, diag / b.R * 1.2 + 0.0005);
  const depth = diag * 2;
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = phc - span + 2 * span * i / 64;
    const [x, y] = w2s(p.x + b.R * Math.cos(a), p.y + b.R * Math.sin(a));
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  for (let i = 8; i >= 0; i--) {
    const a = phc - span + 2 * span * i / 8, rr = Math.max(0, b.R - depth);
    const [x, y] = w2s(p.x + rr * Math.cos(a), p.y + rr * Math.sin(a));
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = GROUND[id] || '#777'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.stroke();
}
function label(ctx, text, x, y, color) {
  ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(text, x + 1, y + 1);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}

// launch pad + space center silhouettes at the Terra launch site
function drawLaunchSite(ctx, UT) {
  if (T.scale < 0.15) return;
  const b = BODIES[HOME], p = O.bodyAbs(HOME, UT);
  const ang = LAUNCH_SITE + O.rotAngle(HOME, UT);
  const [sx, sy] = w2s(p.x + b.R * Math.cos(ang), p.y + b.R * Math.sin(ang));
  if (sx < -2000 || sx > T.W + 2000 || sy < -2000 || sy > T.H + 2000) return;
  const k = T.scale;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(screenAngle(ang));
  ctx.fillStyle = '#6b6f78'; ctx.fillRect(-22 * k, -3 * k, 44 * k, 3 * k);                // pad
  ctx.fillStyle = '#3d4250';
  ctx.fillRect(-16 * k, -38 * k, 3 * k, 35 * k);                                           // tower
  ctx.strokeStyle = '#3d4250'; ctx.lineWidth = Math.max(1, 0.6 * k);
  for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(-16 * k, -(5 + i * 5) * k); ctx.lineTo(-13 * k, -(8 + i * 5) * k); ctx.stroke(); }
  ctx.fillStyle = '#ff4040'; ctx.fillRect(-15.5 * k, -40 * k, 2 * k, 2 * k);
  // space center buildings
  ctx.fillStyle = '#8a8f99'; ctx.fillRect(70 * k, -32 * k, 50 * k, 32 * k);                  // hangar
  ctx.fillStyle = '#5c6270'; ctx.fillRect(84 * k, -20 * k, 22 * k, 20 * k);
  ctx.fillStyle = '#9aa0aa'; ctx.fillRect(-120 * k, -14 * k, 40 * k, 14 * k);
  ctx.beginPath(); ctx.arc(-60 * k, -6 * k, 8 * k, Math.PI, 0); ctx.fillStyle = '#c8ccd4'; ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- rockets
export const partsHeight = parts => parts.reduce((h, p) => h + PARTS[p.id || p].h, 0);
// Draws a stack upward from (0,0) = bottom centre. k = px per metre. Returns pixel height.
export function drawRocket(ctx, parts, k, opts = {}) {
  let y = 0;
  const ids = parts.map(p => p.id || p);
  for (let i = ids.length - 1; i >= 0; i--) {
    const d = PARTS[ids[i]], w = d.w * k, h = d.h * k, top = y - h, isTop = i === 0;
    ctx.save();
    if (opts.sel === i) { ctx.shadowColor = '#4fd1ff'; ctx.shadowBlur = 12; }
    switch (d.cat) {
      case 'engine': {
        if (ids[i] === 'eng_atom') {
          ctx.fillStyle = '#6a6f78'; ctx.fillRect(-w / 2, top, w, h * 0.7);
          ctx.fillStyle = '#e0c030'; ctx.fillRect(-w / 2, top + h * 0.3, w, h * 0.08);
          bell(ctx, w * 0.3, w * 0.75, top + h * 0.7, y);
        } else {
          ctx.fillStyle = '#4b505a'; ctx.fillRect(-w * 0.32, top, w * 0.64, h * 0.35);
          bell(ctx, w * 0.42, w, top + h * 0.35, y);
        }
        break;
      }
      case 'tank': {
        const big = d.w > 2;
        const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
        g.addColorStop(0, big ? '#9a5420' : '#8e959e'); g.addColorStop(0.45, big ? '#e3a465' : '#f4f6f8'); g.addColorStop(1, big ? '#8a4a1a' : '#7d848d');
        ctx.fillStyle = g; ctx.fillRect(-w / 2, top, w, h);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-w / 2, top, w, Math.max(1, h * 0.05)); ctx.fillRect(-w / 2, y - Math.max(1, h * 0.05), w, Math.max(1, h * 0.05));
        if (!big) { ctx.fillStyle = 'rgba(20,20,30,0.55)'; ctx.fillRect(-w / 2, top + h * 0.45, w, h * 0.1); }
        break;
      }
      case 'structure': {
        if (d.wTop) {
          const wt = d.wTop * k;
          ctx.fillStyle = '#9aa1ab'; ctx.beginPath(); ctx.moveTo(-w / 2, y); ctx.lineTo(w / 2, y); ctx.lineTo(wt / 2, top); ctx.lineTo(-wt / 2, top); ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = '#d9aa2a'; ctx.fillRect(-w / 2, top, w, h);
          ctx.fillStyle = '#222'; ctx.fillRect(-w / 2, top + h * 0.4, w, h * 0.2);
        }
        break;
      }
      case 'control': {
        if (isTop) {
          ctx.fillStyle = '#c9ced8'; ctx.beginPath(); ctx.moveTo(-w / 2, y); ctx.quadraticCurveTo(-w / 2, top, 0, top); ctx.quadraticCurveTo(w / 2, top, w / 2, y); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#4fd1ff'; ctx.beginPath(); ctx.arc(0, y - h * 0.45, Math.max(1, w * 0.08), 0, O.TAU); ctx.fill();
        } else {
          ctx.fillStyle = '#b8bec8'; ctx.fillRect(-w / 2, top, w, h);
          ctx.fillStyle = '#c9a23a'; ctx.fillRect(-w / 2, top + h * 0.4, w, h * 0.2);
        }
        break;
      }
      case 'payload': {
        if (d.payload === 'sat') {
          ctx.fillStyle = '#d8a93a'; ctx.fillRect(-w * 0.4, top, w * 0.8, h);
          ctx.fillStyle = '#1f3f8a'; ctx.fillRect(-w * 0.36, top + h * 0.12, w * 0.32, h * 0.76); ctx.fillRect(w * 0.04, top + h * 0.12, w * 0.32, h * 0.76);
          if (d.sci > 1) { ctx.fillStyle = '#fff'; ctx.fillRect(-w * 0.05, top - h * 0.15, w * 0.1, h * 0.15); }
        } else {
          const band = { station: '#8a93a3', lab: '#3a7bd5', hab: '#3fae6a', depot: '#e08a2a' }[d.mod || d.payload];
          ctx.fillStyle = '#eef1f5'; ctx.fillRect(-w / 2, top, w, h);
          ctx.fillStyle = band; ctx.fillRect(-w / 2, top + h * 0.15, w, h * 0.12); ctx.fillRect(-w / 2, top + h * 0.73, w, h * 0.12);
          ctx.fillStyle = '#26324a';
          for (let j = 0; j < 3; j++) ctx.fillRect(-w * 0.32 + j * w * 0.24, top + h * 0.4, w * 0.14, h * 0.18);
        }
        break;
      }
    }
    ctx.restore();
    y = top;
  }
  if (opts.throttle > 0 && ids.length) {
    const bw = PARTS[ids[ids.length - 1]].w * k;
    const P = opts.P ?? 1;
    const L = (bw * 2.5 + 4 * k) * (0.5 + opts.throttle) * (1 + (1 - P) * 1.2) * (0.9 + Math.random() * 0.2);
    const spread = bw * (0.5 + (1 - P) * 0.9);
    const g = ctx.createLinearGradient(0, 0, 0, L);
    g.addColorStop(0, 'rgba(255,255,240,0.95)'); g.addColorStop(0.25, 'rgba(255,210,90,0.9)'); g.addColorStop(0.7, 'rgba(255,120,40,0.5)'); g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-bw * 0.38, 0); ctx.quadraticCurveTo(-spread, L * 0.5, 0, L); ctx.quadraticCurveTo(spread, L * 0.5, bw * 0.38, 0); ctx.closePath(); ctx.fill();
  }
  return -y;
}
function bell(ctx, wt, wb, yt, yb) {
  const g = ctx.createLinearGradient(-wb / 2, 0, wb / 2, 0);
  g.addColorStop(0, '#2c2f36'); g.addColorStop(0.5, '#9aa0aa'); g.addColorStop(1, '#2c2f36');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-wt / 2, yt); ctx.lineTo(wt / 2, yt); ctx.lineTo(wb / 2, yb); ctx.lineTo(-wb / 2, yb); ctx.closePath(); ctx.fill();
}

function drawVessel(ctx, v, UT, isActive, mapMode, hits) {
  const a = V.vAbs(v, UT);
  const [sx, sy] = w2s(a.x, a.y);
  hits.push({ type: 'vessel', id: v.id, sx, sy, r: 16 });
  if (sx < -300 || sx > T.W + 300 || sy < -300 || sy > T.H + 300) return;
  if (v.mode === 'docked') return;
  const k = T.scale;
  if (v.kind === 'ship') {
    const hM = partsHeight(v.parts) || 1;
    const hpx = hM * k;
    if (hpx > 10 || (isActive && !mapMode)) {
      // in the close flight view, never let the active rocket shrink below a readable size
      const kk = (isActive && !mapMode) ? Math.max(k, 56 / hM) : k;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(screenAngle(v.heading));
      const P = V.pressure(v.body, V.altitude(v, UT));
      drawRocket(ctx, v.parts, kk, { throttle: v.thrusting || (v.mode === 'flight' && v.throttle > 0 && V.activeStage(v, P).fuel > 0) ? v.throttle : 0, P });
      ctx.restore();
    } else icon(ctx, sx, sy, screenAngle(v.heading), isActive ? '#4fd1ff' : '#9fb3d1', v.throttle > 0 && v.mode === 'flight');
  } else if (v.kind === 'sat') {
    const s = Math.max(4, 1.5 * k);
    ctx.save(); ctx.translate(sx, sy);
    ctx.fillStyle = '#1f3f8a'; ctx.fillRect(-s * 2.2, -s * 0.35, s * 1.6, s * 0.7); ctx.fillRect(s * 0.6, -s * 0.35, s * 1.6, s * 0.7);
    ctx.fillStyle = '#e0b040'; ctx.fillRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1);
    ctx.restore();
  } else if (v.kind === 'station') {
    const mods = v.station.modules;
    const s = Math.max(4, 2.4 * k);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(screenAngle(v.heading || 0) + Math.PI / 2);
    const colors = { core: '#8a93a3', lab: '#3a7bd5', hab: '#3fae6a', depot: '#e08a2a' };
    const total = mods.length * s * 1.1;
    mods.forEach((m, i) => {
      const x = -total / 2 + i * s * 1.1;
      ctx.fillStyle = '#eef1f5'; ctx.fillRect(x, -s * 0.4, s, s * 0.8);
      ctx.fillStyle = colors[m]; ctx.fillRect(x + s * 0.1, -s * 0.4, s * 0.2, s * 0.8);
    });
    ctx.fillStyle = '#1f3f8a'; ctx.fillRect(-s * 0.3, -s * 2, s * 0.6, s * 1.5); ctx.fillRect(-s * 0.3, s * 0.5, s * 0.6, s * 1.5);
    ctx.restore();
  }
  if (mapMode) {
    // only label vessels when their orbit is big enough on screen to tell them apart from the planet
    const b = O.bodyAbs(v.body, UT), [bx, by] = w2s(b.x, b.y);
    if (Math.hypot(sx - bx, sy - by) > 28) label(ctx, v.name, sx, sy + (v.kind === 'ship' ? -16 : 16), isActive ? '#4fd1ff' : '#9fb3d1');
  }
}
function icon(ctx, x, y, ang, color, burning) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  if (burning) { ctx.fillStyle = 'rgba(255,160,60,0.9)'; ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(0, 14 + Math.random() * 4); ctx.lineTo(3, 6); ctx.fill(); }
  ctx.fillStyle = color; ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 4); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- trajectories
const PATCH_COLORS = ['#4fd1ff', '#ffb347', '#c792ff', '#7dfc9a'];
export function drawPatches(ctx, patches, UT, o = {}) {
  if (!patches) return;
  ctx.save();
  ctx.lineWidth = o.width || 1.6;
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
    // markers (skip when the whole orbit is a few pixels across)
    if (o.markers !== false && (el.e >= 1 || O.apoR(el) * T.scale > 30)) {
      const B = BODIES[P.body];
      const showAp = el.e < 1 && O.apoR(el) < B.soi;
      const mark = (nu, text) => {
        // is this anomaly on the drawn arc?
        let n2 = nu; while (n2 < nuS) n2 += O.TAU;
        if (el.e < 1 ? n2 > nuE + 1e-6 : (nu < nuS || nu > nuE)) return;
        const s = O.stateFromNu(el, nu), [x, y] = w2s(ref.x + s.x, ref.y + s.y);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, O.TAU); ctx.fill();
        ctx.font = '600 10px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(text, x + 7, y + 1); ctx.fillStyle = col; ctx.fillText(text, x + 6, y);
      };
      if (k === 0 || P.body !== patches[0].body) {
        mark(0, `Pe ${fmtDist(O.periR(el) - B.R)}`);
        if (showAp) mark(Math.PI, `Ap ${fmtDist(O.apoR(el) - B.R)}`);
      }
      if (k > 0 && P.body !== patches[k - 1].body && B.kind !== 'star') {   // ghost of the body at encounter time
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.setLineDash([3, 4]);
        const [bx, by] = w2s(ref.x, ref.y);
        ctx.beginPath(); ctx.arc(bx, by, Math.max(3, B.R * T.scale), 0, O.TAU); ctx.stroke();
        ctx.setLineDash(o.dash || []);
      }
      if (P.end === 'hit') {
        const s = O.stateAt(el, P.t1), [x, y] = w2s(ref.x + s.x, ref.y + s.y);
        ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y + 5); ctx.moveTo(x + 5, y - 5); ctx.lineTo(x - 5, y + 5); ctx.stroke();
        ctx.lineWidth = o.width || 1.6;
      }
    }
  });
  ctx.restore();
}

// ---------------------------------------------------------------- the whole map / flight scene
export function drawScene(ctx, W, H, dpr, sc) {
  const { UT, vessels, active, mapMode, nodePred, target, approach } = sc;
  stars(ctx, W, H, dpr);
  const hits = [];
  // sky when close to a body with an atmosphere
  const [cwx, cwy] = s2w(W / 2, H / 2);
  for (const id in BODIES) {
    const b = BODIES[id]; if (!b.atm) continue;
    const p = O.bodyAbs(id, UT);
    const alt = Math.hypot(cwx - p.x, cwy - p.y) - b.R;
    if (alt < b.atm.h * 1.5 && b.R * T.scale > 300) {
      const a = Math.pow(Math.max(0, 1 - alt / (b.atm.h * 1.1)), 1.6) * 0.95;
      const c = SKY[id];
      const [gx, gy] = w2s(p.x, p.y);
      const up = Math.atan2(H / 2 - gy, W / 2 - gx);
      const g = ctx.createLinearGradient(W / 2 - Math.cos(up) * H, H / 2 - Math.sin(up) * H, W / 2 + Math.cos(up) * H, H / 2 + Math.sin(up) * H);
      g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c.map(x => x * 0.35 | 0)},${a * 0.6})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }
  // body orbits
  ctx.lineWidth = 1;
  for (const id in BODIES) {
    const b = BODIES[id]; if (!b.parent) continue;
    const pp = O.bodyAbs(b.parent, UT), [px, py] = w2s(pp.x, pp.y), r = b.a * T.scale;
    if (r < 4 || r > 2e5) continue;
    ctx.strokeStyle = 'rgba(140,160,200,0.22)'; ctx.beginPath(); ctx.arc(px, py, r, 0, O.TAU); ctx.stroke();
  }
  // spheres of influence (faint) when the body is reasonably sized on screen
  for (const id in BODIES) {
    const b = BODIES[id]; if (!b.parent) continue;
    const r = b.soi * T.scale; if (r < 25 || r > 4e4) continue;
    const p = O.bodyAbs(id, UT), [x, y] = w2s(p.x, p.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.arc(x, y, r, 0, O.TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  for (const id in BODIES) drawBody(ctx, id, UT, hits, mapMode || T.scale < 1e-4);
  drawLaunchSite(ctx, UT);
  // trajectories
  if (mapMode || (active && T.scale < 0.05)) {
    for (const v of vessels) {
      if (v === active || v.mode === 'landed' || v.mode === 'docked' || !v.pred) continue;
      drawPatches(ctx, v.pred.slice(0, 1), UT, { color: v.kind === 'station' ? '#c792ff' : '#7a8aa8', alpha: 0.35, width: 1, markers: false });
    }
    if (active && active.pred) drawPatches(ctx, active.pred, UT, {});
    if (active && nodePred) {
      drawPatches(ctx, nodePred, UT, { dash: [6, 5], color: '#ffb347', from: active.node.t });
      const f = V.nodeFrame(active, active.node.t);
      if (f) {
        const ref = O.bodyAbs(f.body, UT), [x, y] = w2s(ref.x + f.s.x, ref.y + f.s.y);
        ctx.fillStyle = '#ffb347'; ctx.strokeStyle = '#000';
        ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 7, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    if (approach) {
      for (const [p, c] of [[approach.a, '#ffb347'], [approach.b, '#c792ff']]) {
        const [x, y] = w2s(p.x, p.y);
        ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 6, 0, O.TAU); ctx.stroke();
      }
    }
  }
  // vessels
  for (const v of vessels) if (v !== active) drawVessel(ctx, v, UT, false, mapMode, hits);
  if (active) drawVessel(ctx, active, UT, true, mapMode, hits);
  if (target && target.type === 'vessel') {
    const tv = vessels.find(v => v.id === target.id);
    if (tv) { const a = V.vAbs(tv, UT), [x, y] = w2s(a.x, a.y); ctx.strokeStyle = '#c792ff'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 10, y - 10, 20, 20); }
  }
  return hits;
}

// ---------------------------------------------------------------- base panorama (side view of the space center)
export const BASE_SLOT_W = 140;
export let baseK = 1;                       // scale of the base scene (bigger on tall screens)
export function baseSlotX(i) { return (90 + i * BASE_SLOT_W) * baseK; }
export function drawBase(ctx, W, H, o) {
  const { scroll, sel, time, plots, padLevel, hangarLevel, padParts, ghostParts, eff } = o;
  baseK = Math.max(1, Math.min(1.7, H / 330));
  const K = baseK, SW = BASE_SLOT_W * K;
  const gy = Math.round(H * 0.74);
  const sky = ctx.createLinearGradient(0, 0, 0, gy);
  sky.addColorStop(0, '#0d2147'); sky.addColorStop(0.6, '#3d78bd'); sky.addColorStop(1, '#9cc8ee');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, gy);
  // sun & clouds
  ctx.fillStyle = 'rgba(255,240,200,0.9)'; ctx.beginPath(); ctx.arc(W * 0.8, H * 0.12, 18, 0, O.TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 6; i++) {
    const x = ((i * 233 + time * (6 + i)) % (W + 300)) - 150 - scroll * 0.1, y = 40 + (i * 37) % (gy * 0.4);
    ctx.beginPath(); ctx.ellipse(x, y, 40 + i * 6, 10 + i % 3 * 3, 0, 0, O.TAU); ctx.fill();
  }
  // mountains (parallax)
  const ridge = (par, color, amp, base, seed) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, gy);
    for (let x = 0; x <= W + 20; x += 20) {
      const wx = x + scroll * par;
      const h = Math.sin(wx * 0.006 + seed) * amp + Math.sin(wx * 0.017 + seed * 2) * amp * 0.4;
      ctx.lineTo(x, gy - base - h);
    }
    ctx.lineTo(W, gy); ctx.closePath(); ctx.fill();
  };
  ridge(0.15, '#5c7fa8', 30, 70, 1); ridge(0.35, '#4a6b52', 18, 30, 3);
  // ground
  const gg = ctx.createLinearGradient(0, gy, 0, H);
  gg.addColorStop(0, '#4f8f3f'); gg.addColorStop(0.08, '#3d7232'); gg.addColorStop(0.1, '#6b5638'); gg.addColorStop(1, '#3a2e20');
  ctx.fillStyle = gg; ctx.fillRect(0, gy, W, H - gy);
  const slots = [{ b: 'pad', l: padLevel }, { b: 'hangar', l: hangarLevel }, ...plots];
  const hits = [];
  slots.forEach((p, i) => {
    const x = baseSlotX(i) - scroll;
    hits.push({ i, x0: x - SW / 2, x1: x + SW / 2 });
    if (x < -SW || x > W + SW) return;
    ctx.save(); ctx.translate(x, gy);
    if (sel === i) {
      ctx.fillStyle = 'rgba(79,209,255,0.12)'; ctx.fillRect(-SW / 2 + 4, -gy + 50, SW - 8, gy - 50 + 30);
      ctx.strokeStyle = 'rgba(79,209,255,0.8)'; ctx.lineWidth = 2; ctx.strokeRect(-SW / 2 + 4, -gy + 50, SW - 8, gy - 50 + 30);
    }
    ctx.scale(K, K);
    if (!p) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 1.5;
      ctx.strokeRect(-45, -50, 90, 50); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '300 26px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', 0, -25);
    } else drawBuilding(ctx, p.b, p.l, time, eff, p.b === 'pad' ? (padParts || ghostParts) : null, !padParts);
    ctx.restore();
    // label
    if (p) {
      const name = { pad: 'Launch Pad', hangar: 'Hangar', mine: 'Mine', fuel: 'Fuel Plant', solar: 'Solar Farm', lab: 'Lab', store: 'Storage' }[p.b];
      ctx.font = '600 11px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#e8eef8';
      ctx.fillText(`${name} · Lv ${p.l}`, x, gy + 20);
    }
  });
  return { hits, gy };
}
function drawBuilding(ctx, type, L, t, eff, rocket, ghost) {
  const lv = Math.min(L, 10);
  switch (type) {
    case 'pad': {
      ctx.fillStyle = '#7d828c'; ctx.fillRect(-55, -8, 110, 8);
      ctx.fillStyle = '#5a5f69'; ctx.fillRect(-30, -12, 60, 4);
      const th = 90 + lv * 22;
      ctx.fillStyle = '#3d4250'; ctx.fillRect(-48, -th, 6, th - 8);
      ctx.strokeStyle = '#3d4250'; ctx.lineWidth = 1.5;
      for (let y = 16; y < th - 8; y += 12) { ctx.beginPath(); ctx.moveTo(-48, -y); ctx.lineTo(-42, -y - 10); ctx.stroke(); }
      ctx.fillStyle = Math.sin(t * 3) > 0 ? '#ff4040' : '#601010'; ctx.fillRect(-47, -th - 4, 4, 4);
      if (rocket && rocket.length) {
        const hM = partsHeight(rocket), maxPx = th + 10;
        const k = Math.min(9, maxPx / hM);
        ctx.save(); ctx.translate(0, -12); ctx.globalAlpha = ghost ? 0.35 : 1;
        drawRocket(ctx, rocket, k, {}); ctx.restore();
      }
      break;
    }
    case 'hangar': {
      const h = 70 + lv * 14, w = 100;
      ctx.fillStyle = '#9aa0aa'; ctx.fillRect(-w / 2, -h, w, h);
      ctx.fillStyle = '#7d838d'; ctx.fillRect(-w / 2, -h, w, 8);
      ctx.fillStyle = '#4b505a'; ctx.fillRect(-22, -h + 22, 44, h - 22);
      ctx.strokeStyle = '#3a3e46'; for (let y = -h + 30; y < 0; y += 8) { ctx.beginPath(); ctx.moveTo(-22, y); ctx.lineTo(22, y); ctx.stroke(); }
      ctx.fillStyle = '#4fd1ff'; ctx.font = '700 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('GRIM', 0, -h + 14);
      break;
    }
    case 'mine': {
      ctx.fillStyle = '#6b5a44'; ctx.beginPath(); ctx.moveTo(-50, 0); ctx.lineTo(-30, -18 - lv * 2); ctx.lineTo(-10, 0); ctx.fill();
      ctx.strokeStyle = '#555c66'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18, -60 - lv * 4); ctx.lineTo(36, 0); ctx.stroke();
      ctx.save(); ctx.translate(18, -60 - lv * 4); ctx.rotate(t * 2 * eff);
      ctx.strokeStyle = '#c9a23a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 12, 0, O.TAU); ctx.stroke();
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = '#8f949c'; for (let i = 0; i < Math.min(5, lv); i++) { ctx.beginPath(); ctx.arc(-40 + i * 9, -4, 5, 0, O.TAU); ctx.fill(); }
      break;
    }
    case 'fuel': {
      const n = Math.min(3, 1 + Math.floor(lv / 3));
      for (let i = 0; i < n; i++) {
        const x = -34 + i * 30, r = 14 + Math.min(lv, 6);
        ctx.fillStyle = '#e8ecf2'; ctx.beginPath(); ctx.arc(x, -r - 6, r, 0, O.TAU); ctx.fill();
        ctx.fillStyle = '#c0c6d0'; ctx.fillRect(x - 3, -6, 6, 6);
        ctx.fillStyle = '#e08a2a'; ctx.fillRect(x - r, -r - 8, r * 2, 4);
      }
      ctx.fillStyle = '#555c66'; ctx.fillRect(40, -70, 5, 70);
      if (eff > 0) { ctx.fillStyle = `rgba(255,${150 + Math.random() * 60 | 0},50,0.9)`; ctx.beginPath(); ctx.ellipse(42.5, -76, 3, 6 + Math.random() * 3, 0, 0, O.TAU); ctx.fill(); }
      break;
    }
    case 'solar': {
      const n = Math.min(6, 1 + lv);
      for (let i = 0; i < n; i++) {
        const x = -55 + (i % 3) * 38, y = -8 - Math.floor(i / 3) * 26;
        ctx.fillStyle = '#555c66'; ctx.fillRect(x + 14, y, 3, 8);
        ctx.save(); ctx.translate(x + 15, y); ctx.transform(1, 0, -0.4, 1, 0, 0);
        ctx.fillStyle = '#244a96'; ctx.fillRect(-16, -16, 32, 16);
        ctx.strokeStyle = 'rgba(180,220,255,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(-16, -16, 32, 16);
        ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, 0); ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'lab': {
      const r = 24 + lv * 2;
      ctx.fillStyle = '#d8dde6'; ctx.fillRect(-45, -30, 90, 30);
      ctx.beginPath(); ctx.arc(0, -30, r, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#26324a'; ctx.fillRect(-4, -30 - r, 8, r * 0.6);
      ctx.save(); ctx.translate(0, -30 - r * 0.4); ctx.rotate(-0.6 + Math.sin(t * 0.3) * 0.3);
      ctx.fillStyle = '#9aa0aa'; ctx.fillRect(-3, -r * 0.9, 6, r * 0.9); ctx.restore();
      ctx.fillStyle = '#3a7bd5'; for (let i = 0; i < 4; i++) ctx.fillRect(-38 + i * 20, -20, 10, 8);
      break;
    }
    case 'store': {
      const n = Math.min(4, 1 + Math.floor(lv / 2));
      for (let i = 0; i < n; i++) {
        const x = -48 + i * 26, h = 36 + lv * 3;
        ctx.fillStyle = '#c9ced8'; ctx.fillRect(x, -h, 20, h);
        ctx.beginPath(); ctx.arc(x + 10, -h, 10, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#9aa0aa'; ctx.fillRect(x, -h * 0.5, 20, 3);
      }
      break;
    }
  }
  if (L > 1 || type === 'pad' || type === 'hangar') {
    ctx.fillStyle = L >= 10 ? '#7a5cff' : '#1b6aa0';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(36, -22, 22, 16, 4) : ctx.rect(36, -22, 22, 16); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(L, 47, -14);
  }
}
