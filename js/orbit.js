// Grim Frontier — 2D orbital mechanics: Kepler orbits on rails, spheres of influence (patched conics),
// encounter prediction and closest approach.
import { BODIES } from './data.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function wrapPi(a) { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; }

// ---- derived body data
for (const id in BODIES) { const b = BODIES[id]; b.id = id; b.children = []; }
for (const id in BODIES) {
  const b = BODIES[id];
  if (b.parent) {
    const p = BODIES[b.parent];
    p.children.push(id);
    b.n = Math.sqrt(p.mu / (b.a * b.a * b.a));
    b.soi = b.a * Math.pow(b.mu / p.mu, 0.4);
    b.period = TAU / b.n;
  } else b.soi = Infinity;
  b.hitR = b.R + (b.atm ? b.atm.h : 2000);        // where on-rails flight hands over to physics
  b.g = b.mu / (b.R * b.R);
}

export function bodyRel(id, t) {
  const b = BODIES[id];
  if (!b.parent) return { x: 0, y: 0, vx: 0, vy: 0 };
  if (b.e) return keplerRel(b, t);
  const ang = b.phase + b.n * t, c = Math.cos(ang), s = Math.sin(ang);
  return { x: b.a * c, y: b.a * s, vx: -b.a * b.n * s, vy: b.a * b.n * c };
}
// Vesper's worlds ride eccentric orbits (Mike, 29 Dec 2026: "use different orbits than we have with Sol. Should look like a
// different solar system"; picked C · Eccentric orbits). e: eccentricity, w: the periapsis direction. The mean anomaly is
// phase + n t - w, so each world stays near where its old circular orbit had it (within about 2e radians)
function keplerRel(b, t) {
  const e = b.e, M = wrapPi(b.phase + b.n * t - b.w);
  let E = e < 0.8 ? M : Math.PI; for (let i = 0; i < 8; i++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-12) break; }
  const cE = Math.cos(E), sE = Math.sin(E), q = Math.sqrt(1 - e * e), den = 1 - e * cE;
  const px = b.a * (cE - e), py = b.a * q * sE, pvx = -b.a * b.n * sE / den, pvy = b.a * b.n * q * cE / den;
  const cw = Math.cos(b.w), sw = Math.sin(b.w);
  return { x: px * cw - py * sw, y: px * sw + py * cw, vx: pvx * cw - pvy * sw, vy: pvx * sw + pvy * cw };
}
// a body's orbit as a conic: its distance from its parent toward polar angle th, and its farthest
export const orbitR = (id, th) => { const b = BODIES[id]; return b.e ? b.a * (1 - b.e * b.e) / (1 + b.e * Math.cos(th - b.w)) : b.a; };
export const orbitFar = id => { const b = BODIES[id]; return b.a * (1 + (b.e || 0)); };
export function bodyAbs(id, t) {
  let x = 0, y = 0, vx = 0, vy = 0, cur = id;
  while (cur) { const r = bodyRel(cur, t); x += r.x; y += r.y; vx += r.vx; vy += r.vy; cur = BODIES[cur].parent; }
  return { x, y, vx, vy };
}
export const rotAngle = (id, t) => BODIES[id].rot ? (TAU * t / BODIES[id].rot) % TAU : 0;
export const omega = id => BODIES[id].rot ? TAU / BODIES[id].rot : 0;

// ---- Kepler
function nuToM(e, nu) {
  if (e < 1) {
    const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
    return E - e * Math.sin(E);
  }
  const k = clamp(Math.sqrt((e - 1) / (e + 1)) * Math.tan(nu / 2), -0.9999999999, 0.9999999999);
  const F = 2 * Math.atanh(k);
  return e * Math.sinh(F) - F;
}
function MtoNu(e, M) {
  if (e < 1) {
    M = wrapPi(M);
    let E = e < 0.8 ? M : (M >= 0 ? Math.PI : -Math.PI);
    for (let i = 0; i < 60; i++) {
      const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= d; if (Math.abs(d) < 1e-13) break;
    }
    return 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
  }
  let F = Math.asinh(M / e);
  for (let i = 0; i < 80; i++) {
    const d = (e * Math.sinh(F) - F - M) / (e * Math.cosh(F) - 1);
    F -= d; if (Math.abs(d) < 1e-13) break;
  }
  return 2 * Math.atan(Math.sqrt((e + 1) / (e - 1)) * Math.tanh(F / 2));
}

// Orbit elements from a state vector (relative to the body). dir = +1 counter-clockwise, -1 clockwise.
export function toElements(mu, x, y, vx, vy, t) {
  const r = Math.hypot(x, y), v2 = vx * vx + vy * vy;
  let h = x * vy - y * vx;
  const dir = h >= 0 ? 1 : -1;
  const rv = x * vx + y * vy, k = v2 - mu / r;
  const ex = (k * x - rv * vx) / mu, ey = (k * y - rv * vy) / mu;
  let e = Math.hypot(ex, ey);
  if (Math.abs(e - 1) < 1e-7) e = (v2 / 2 - mu / r) >= 0 ? 1 + 1e-7 : 1 - 1e-7;   // dodge the parabola
  const p = Math.max(h * h / mu, 1);
  const a = p / (1 - e * e);
  const w = e > 1e-10 ? Math.atan2(ey, ex) : Math.atan2(y, x);
  const nu = wrapPi(dir * (Math.atan2(y, x) - w));
  return { mu, a, e, p, w, dir, n: Math.sqrt(mu / Math.abs(a * a * a)), M0: nuToM(e, nu), t0: t };
}
export const nuAt = (el, t) => MtoNu(el.e, el.M0 + el.n * (t - el.t0));
export function stateFromNu(el, nu) {
  const { e, p, w, dir, mu } = el;
  const cn = Math.cos(nu), r = p / (1 + e * cn);
  const th = w + dir * nu, c = Math.cos(th), s = Math.sin(th);
  const k = Math.sqrt(mu / p), vr = k * e * Math.sin(nu), vt = k * (1 + e * cn);
  return { x: r * c, y: r * s, vx: vr * c - dir * vt * s, vy: vr * s + dir * vt * c, r };
}
export const stateAt = (el, t) => stateFromNu(el, nuAt(el, t));
// first time >= t at which the true anomaly equals nu
export function timeToNu(el, nu, t) {
  const Mt = nuToM(el.e, nu);
  if (el.e < 1) {
    const Mc = el.M0 + el.n * (t - el.t0);
    let d = (Mt - Mc) % TAU; if (d < 0) d += TAU;
    return t + d / el.n;
  }
  const tt = el.t0 + (Mt - el.M0) / el.n;
  return tt >= t - 1e-6 ? tt : Infinity;
}
export const period = el => el.e < 1 ? TAU / el.n : Infinity;
export const periR = el => el.p / (1 + el.e);
export const apoR = el => el.e < 1 ? el.p / (1 - el.e) : Infinity;
export const timeToPe = (el, t) => timeToNu(el, 0, t);
export const timeToAp = (el, t) => el.e < 1 ? timeToNu(el, Math.PI, t) : Infinity;

// ---- patched-conic prediction
// Returns patches [{body, el, t0, t1, end: 'escape'|'encounter'|'hit'|null}] following the trajectory
// through SOI changes. opts.hitR overrides the "hit" radius (e.g. surface instead of atmosphere top).
export function predict(body, el, t0, opts = {}) {
  const patches = [];
  let b = body, e = el, t = t0, from = opts.from || null;
  const maxP = opts.max || 4;
  for (let k = 0; k < maxP; k++) {
    const B = BODIES[b];
    let tEnd = Infinity, end = null, next = null;
    if (B.kind !== 'star') {
      const hitR = (k === 0 && opts.hitR) ? opts.hitR : B.hitR;
      if (periR(e) < hitR) {
        const c = (e.p / hitR - 1) / e.e;
        if (Math.abs(c) <= 1) { const th = timeToNu(e, -Math.acos(c), t); if (th < tEnd) { tEnd = th; end = 'hit'; } }
        else if (c < -1) { tEnd = t; end = 'hit'; }      // entirely below the line
      }
    }
    if (B.parent && (e.e >= 1 || apoR(e) > B.soi)) {
      const c = clamp((e.p / B.soi - 1) / e.e, -1, 1);
      const tx = timeToNu(e, Math.acos(c), t);
      if (tx < tEnd) { tEnd = tx; end = 'escape'; }
    }
    const span = e.e < 1 ? period(e) : (opts.span || 4e7);
    const horizon = Math.min(tEnd, t + span);
    const enc = findEncounter(b, e, t, horizon, from);
    if (enc && enc.t < tEnd) { tEnd = enc.t; end = 'encounter'; next = enc.child; }
    const P = { body: b, el: e, t0: t, t1: end ? tEnd : t + span, end, next };
    patches.push(P);
    if (end === 'escape') {
      const s = stateAt(e, tEnd), bp = bodyRel(b, tEnd), parent = B.parent;
      e = toElements(BODIES[parent].mu, s.x + bp.x, s.y + bp.y, s.vx + bp.vx, s.vy + bp.vy, tEnd);
      from = b; b = parent; t = tEnd; continue;
    }
    if (end === 'encounter') {
      const s = stateAt(e, tEnd), cp = bodyRel(next, tEnd);
      e = toElements(BODIES[next].mu, s.x - cp.x, s.y - cp.y, s.vx - cp.vx, s.vy - cp.vy, tEnd);
      from = null; b = next; t = tEnd; continue;
    }
    break;
  }
  return patches;
}

function findEncounter(b, el, t0, t1, from) {
  const kids = BODIES[b].children;
  if (!kids.length || !(t1 > t0) || !isFinite(t1)) return null;
  const N = 360, dt = (t1 - t0) / N;
  let best = null;
  for (const c of kids) {
    const soi = BODIES[c].soi;
    const dist = t => { const s = stateAt(el, t), p = bodyRel(c, t); return Math.hypot(s.x - p.x, s.y - p.y); };
    let armed = c !== from;
    let d0 = dist(t0), dPrev = d0, dPrev2 = Infinity;
    if (armed && d0 < soi) continue;      // already inside (shouldn't happen)
    for (let i = 1; i <= N; i++) {
      const t = t0 + dt * i, d = dist(t);
      if (!armed) { if (d > soi * 1.05) armed = true; dPrev2 = dPrev; dPrev = d; continue; }
      let hitT = null;
      if (d < soi) hitT = bisectIn(dist, soi, t - dt, t);
      else if (dPrev < dPrev2 && dPrev < d) {          // passed a local minimum: was it inside?
        const tm = golden(dist, t - 2 * dt, t);
        if (dist(tm) < soi) hitT = bisectIn(dist, soi, t - 2 * dt, tm);
      }
      if (hitT != null) { if (!best || hitT < best.t) best = { t: hitT, child: c }; break; }
      dPrev2 = dPrev; dPrev = d;
    }
  }
  return best;
}
function bisectIn(f, lim, lo, hi) {      // f(lo) >= lim, f(hi) < lim -> crossing time
  for (let j = 0; j < 50; j++) { const m = (lo + hi) / 2; if (f(m) < lim) hi = m; else lo = m; }
  return hi;
}
function golden(f, a, b) {
  const g = 0.6180339887;
  let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
  for (let i = 0; i < 40; i++) {
    if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); }
    else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); }
  }
  return (a + b) / 2;
}

// absolute (heliocentric) position along a predicted path at time t
export function pathAbs(patches, t) {
  for (const P of patches) {
    if (t <= P.t1 || P === patches[patches.length - 1]) {
      const s = stateAt(P.el, t), b = bodyAbs(P.body, t);
      return { x: s.x + b.x, y: s.y + b.y, vx: s.vx + b.vx, vy: s.vy + b.vy };
    }
  }
  return null;
}
// closest approach between a predicted path and a target (fn t -> abs pos) over [t0, t1]
export function closestApproach(patches, targetAbs, t0, t1) {
  if (!patches.length || !(t1 > t0)) return null;
  const N = 400, dt = (t1 - t0) / N;
  const f = t => { const a = pathAbs(patches, t), b = targetAbs(t); return Math.hypot(a.x - b.x, a.y - b.y); };
  let bi = 0, bd = Infinity;
  for (let i = 0; i <= N; i++) { const d = f(t0 + dt * i); if (d < bd) { bd = d; bi = i; } }
  const tm = golden(f, t0 + dt * Math.max(0, bi - 1), t0 + dt * Math.min(N, bi + 1));
  return { t: tm, d: f(tm) };
}
