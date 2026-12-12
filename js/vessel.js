// Grim Frontier — vessels: parts & staging, delta-v, atmospheric flight physics, on-rails orbits,
// maneuver nodes, autopilots, satellites, stations, docking and refuelling.
import { BODIES, PARTS, G0, HOME, LAUNCH_SITE } from './data.js';
import * as O from './orbit.js';

export const hooks = { toast: () => {}, event: () => {}, sound: () => {} };
const TAU = O.TAU;

// ---------------------------------------------------------------- parts & stages
export const makeParts = ids => ids.map(id => ({ id, fuel: PARTS[id].fuel || 0 }));
// Groups from the bottom up: [start, end) index ranges. groups[0] is the stage that is currently firing.
export function groups(parts) {
  const out = []; let end = parts.length;
  for (let i = parts.length - 1; i > 0; i--) if (PARTS[parts[i].id].decoupler) { out.push([i, end]); end = i; }
  out.push([0, end]);
  return out.filter(g => g[1] > g[0]);
}
export function massOf(parts, a = 0, b = parts.length) {
  let m = 0; for (let i = a; i < b; i++) m += PARTS[parts[i].id].mass + (parts[i].fuel || 0); return m;
}
const lerp = (vac, sl, P) => vac + (sl - vac) * P;
function groupEngines(parts, a, b, P) {
  let F = 0, den = 0, fuel = 0, cap = 0;
  for (let i = a; i < b; i++) {
    const d = PARTS[parts[i].id];
    fuel += parts[i].fuel || 0; cap += d.fuel || 0;
    if (d.thrust) { const f = lerp(d.thrust[1], d.thrust[0], P), isp = lerp(d.isp[1], d.isp[0], P); F += f; den += f / isp; }
  }
  return { F, isp: F > 0 ? F / den : 0, fuel, cap };
}
// per-stage delta-v (bottom stage first). P = atmospheric pressure fraction (1 = sea level, 0 = vacuum).
export function analyze(parts, P = 0, g = 9.81) {
  const gs = groups(parts), out = [];
  for (const [a, b] of gs) {
    const m0 = massOf(parts, 0, b);
    const e = groupEngines(parts, a, b, P);
    const dv = (e.F > 0 && e.fuel > 0) ? e.isp * G0 * Math.log(m0 / (m0 - e.fuel)) : 0;
    out.push({ dv, twr: e.F / (m0 * g), F: e.F, isp: e.isp, fuel: e.fuel, cap: e.cap, mass: m0, burn: e.F > 0 ? e.fuel * e.isp * G0 / e.F : 0 });
  }
  return out;
}
export const totalDv = (parts, P = 0) => analyze(parts, P).reduce((s, x) => s + x.dv, 0);
export function activeStage(v, P = 0) {
  const gs = groups(v.parts); const [a, b] = gs[0];
  return Object.assign(groupEngines(v.parts, a, b, P), { a, b, last: gs.length === 1 });
}
function drainStage(v, dm) {
  const st = activeStage(v); if (st.fuel <= 0) return;
  const k = Math.max(0, 1 - dm / st.fuel);
  for (let i = st.a; i < st.b; i++) if (v.parts[i].fuel) v.parts[i].fuel *= k;
  if (st.fuel - dm <= 1e-6) for (let i = st.a; i < st.b; i++) if (v.parts[i].fuel) v.parts[i].fuel = 0;
}
export function stage(v) {
  const gs = groups(v.parts);
  if (gs.length < 2) return false;
  v.parts = v.parts.slice(0, gs[0][0]);
  hooks.sound('stage');
  return true;
}
const width = v => v.parts.reduce((w, p) => Math.max(w, PARTS[p.id].w), 0.5);
const cdA = v => { const w = width(v); return 0.35 * Math.PI * w * w / 4; };
export const payloadIndex = v => v.parts.findIndex(p => PARTS[p.id].payload);
export const hasProbe = v => v.parts.some(p => p.id === 'probe');

// ---------------------------------------------------------------- state helpers
export function pressure(body, alt) {
  const a = BODIES[body].atm; if (!a || alt >= a.h) return 0;
  return Math.exp(-alt / a.H);
}
export function vState(v, UT) {          // position/velocity relative to v.body
  if (v.mode === 'flight') return { x: v.pos.x, y: v.pos.y, vx: v.vel.x, vy: v.vel.y, r: Math.hypot(v.pos.x, v.pos.y) };
  if (v.mode === 'rails' || v.mode === 'docked') return O.stateAt(v.el, UT);
  const b = BODIES[v.body], ang = v.surf + O.rotAngle(v.body, UT), w = O.omega(v.body);
  const x = b.R * Math.cos(ang), y = b.R * Math.sin(ang);
  return { x, y, vx: -w * y, vy: w * x, r: b.R };
}
export function vAbs(v, UT) {
  const s = vState(v, UT), b = O.bodyAbs(v.body, UT);
  return { x: s.x + b.x, y: s.y + b.y, vx: s.vx + b.vx, vy: s.vy + b.vy };
}
export function altitude(v, UT) { return vState(v, UT).r - BODIES[v.body].R; }
export function currentElements(v, UT) {
  if (v.mode === 'rails' || v.mode === 'docked') return v.el;
  const s = vState(v, UT); return O.toElements(BODIES[v.body].mu, s.x, s.y, s.vx, s.vy, UT);
}
export function surfaceSpeed(v, UT) {
  const s = vState(v, UT), w = O.omega(v.body);
  return Math.hypot(s.vx + w * s.y, s.vy - w * s.x);
}

// ---------------------------------------------------------------- creation
let nextId = 1;
export function setNextId(n) { nextId = n; }
export function getNextId() { return nextId; }
export function newVessel(kind, name, body) {
  return { id: nextId++, kind, name, body, mode: 'rails', parts: [], heading: 0, throttle: 0, sas: 'pitch', pitch: 0,
           node: null, auto: null, el: null, pos: null, vel: null, surf: 0, pred: null, predKey: '', ver: 0 };
}
export function launchVessel(partIds, name, UT) {
  const v = newVessel('ship', name, HOME);
  v.parts = makeParts(partIds);
  v.mode = 'landed'; v.surf = LAUNCH_SITE; v.onPad = true; v.launchUT = UT; v.maxAlt = 0;
  v.heading = LAUNCH_SITE + O.rotAngle(HOME, UT);
  return v;
}

// ---------------------------------------------------------------- mode switches
export function toRails(v, UT) {
  const s = vState(v, UT);
  v.el = O.toElements(BODIES[v.body].mu, s.x, s.y, s.vx, s.vy, UT);
  v.mode = 'rails'; v.pos = v.vel = null; v.ver++; v.pred = null;
}
export function toFlight(v, UT) {
  const s = vState(v, UT);
  v.mode = 'flight'; v.pos = { x: s.x, y: s.y }; v.vel = { x: s.vx, y: s.vy }; v.ver++; v.pred = null;
}
export function setOrbitState(v, s, UT) {   // place on rails from a relative state
  v.el = O.toElements(BODIES[v.body].mu, s.x, s.y, s.vx, s.vy, UT);
  v.mode = 'rails'; v.pos = v.vel = null; v.ver++; v.pred = null;
}

// ---------------------------------------------------------------- prediction (cached)
export function ensurePred(v, UT) {
  if (v.mode === 'landed') { v.pred = null; return null; }
  if (v.mode === 'flight') {
    if (!v.pred || UT - (v.predUT || 0) > 0.25 || UT < (v.predUT || 0)) {
      const s = vState(v, UT);
      const el = O.toElements(BODIES[v.body].mu, s.x, s.y, s.vx, s.vy, UT);
      const inAtm = s.r < BODIES[v.body].hitR;
      v.pred = O.predict(v.body, el, UT, { hitR: inAtm ? BODIES[v.body].R : undefined, max: 3 });
      v.predUT = UT;
    }
    return v.pred;
  }
  if (!v.pred) { v.pred = O.predict(v.body, v.el, UT); }
  return v.pred;
}

// post-node trajectory
export function nodeFrame(v, t) {             // state at node time and prograde/radial unit vectors
  const pred = ensurePred(v, t < 0 ? 0 : t);
  let P = null;
  if (pred) for (const q of pred) { if (t <= q.t1 || q === pred[pred.length - 1]) { P = q; break; } }
  if (!P) return null;
  const s = O.stateAt(P.el, t), sp = Math.hypot(s.vx, s.vy);
  const px = s.vx / sp, py = s.vy / sp;
  let rx = s.x - (s.x * px + s.y * py) * px, ry = s.y - (s.x * px + s.y * py) * py;
  const rl = Math.hypot(rx, ry) || 1; rx /= rl; ry /= rl;
  return { body: P.body, s, px, py, rx, ry };
}
export function nodePred(v, UT) {
  const n = v.node; if (!n) return null;
  const key = `${v.ver}|${n.t}|${n.pro}|${n.rad}|${v.body}|${v.pred ? v.pred.length : 0}`;
  if (v.nodeKey === key && v.nodePredCache) return v.nodePredCache;
  const f = nodeFrame(v, n.t); if (!f) return null;
  const dvx = n.pro * f.px + n.rad * f.rx, dvy = n.pro * f.py + n.rad * f.ry;
  const el = O.toElements(BODIES[f.body].mu, f.s.x, f.s.y, f.s.vx + dvx, f.s.vy + dvy, n.t);
  v.nodePredCache = O.predict(f.body, el, n.t);
  v.nodeKey = key;
  return v.nodePredCache;
}
export function burnTime(v, dv) {
  const st = activeStage(v, 0);
  if (st.F <= 0) return Infinity;
  const m0 = massOf(v.parts), m1 = m0 * Math.exp(-dv / (st.isp * G0));
  return (m0 - m1) * st.isp * G0 / st.F;
}
export function circularizeNode(v, UT, where) {
  const el = currentElements(v, UT);
  let t;
  if (where === 'ap') { if (el.e >= 1 || O.apoR(el) > BODIES[v.body].soi) return false; t = O.timeToAp(el, UT); }
  else t = O.timeToPe(el, UT);
  if (!isFinite(t)) return false;
  if (t - UT < 5) t += O.period(el) || 0;
  const s = O.stateAt(el, t), vc = Math.sqrt(BODIES[v.body].mu / s.r);
  v.node = { t, pro: vc - Math.hypot(s.vx, s.vy), rad: 0 };
  return true;
}

// ---------------------------------------------------------------- flight control (per frame, before physics)
function upAngle(v, UT) { const s = vState(v, UT); return Math.atan2(s.y, s.x); }
function targetHeading(v, UT) {
  const s = vState(v, UT), up = Math.atan2(s.y, s.x);
  const inAtm = BODIES[v.body].atm && s.r < BODIES[v.body].hitR;
  let vx = s.vx, vy = s.vy;
  if (inAtm) { const w = O.omega(v.body); vx += w * s.y; vy -= w * s.x; }
  const pro = Math.hypot(vx, vy) > 1 ? Math.atan2(vy, vx) : up;
  switch (v.sas) {
    case 'pro': return pro;
    case 'retro': return pro + Math.PI;
    case 'radial': return up;
    case 'node': {
      // burn direction is held relative to the current orbital velocity (like holding "prograde"),
      // so long burns stay accurate
      const n = v.burnPlan || v.node; if (!n) return v.heading;
      const sp = Math.hypot(s.vx, s.vy) || 1, px = s.vx / sp, py = s.vy / sp;
      let rx = s.x - (s.x * px + s.y * py) * px, ry = s.y - (s.x * px + s.y * py) * py;
      const rl = Math.hypot(rx, ry) || 1; rx /= rl; ry /= rl;
      return Math.atan2(n.pro * py + n.rad * ry, n.pro * px + n.rad * rx);
    }
    case 'circ': return v.circHeading != null ? v.circHeading : pro;
    default: return up + v.pitch;   // pitch tilts toward "east" (the way the planet spins, CCW)
  }
}
// ---- guided ascent: the player steers pitch; the game handles throttle, staging and engine cutoff.
export const ASCENT_TARGET = 80e3;
export const BAND = 5 * Math.PI / 180;            // +/- tolerance shown as the target band
export function idealPitch(body, alt) {
  const b = BODIES[body], turnEnd = b.atm ? b.atm.h * 0.65 : 30e3;
  return Math.min(Math.PI / 2 * 0.98, Math.PI / 2 * Math.sqrt(Math.max(0, alt - 300) / turnEnd));
}
export function actualPitch(v, UT) { const s = vState(v, UT); return O.wrapPi(v.heading - Math.atan2(s.y, s.x)); }
export function startAscent(v) {
  v.ascent = { target: ASCENT_TARGET, err: 0, time: 0 };
  v.throttle = 1; v.sas = 'pitch'; v.pitch = 0; v.auto = null;
}
function guidedAscent(v, UT, dt) {
  const a = v.ascent; if (!a) return;
  if (v.mode === 'landed') { v.throttle = 1; return; }
  if (v.mode !== 'flight') { v.ascent = null; return; }
  const b = BODIES[v.body], s = vState(v, UT), alt = s.r - b.R;
  // staging is automatic
  let st = activeStage(v, 0);
  if (st.fuel <= 1e-6) {
    if (!st.last && stage(v)) { hooks.event('staged', v); st = activeStage(v, 0); }
    if (st.fuel <= 1e-6) { v.ascent = null; v.throttle = 0; hooks.event('flameout', v, score(a)); return; }
  }
  v.throttle = 1;
  // accuracy: time-weighted pitch error (only counts once the turn has started)
  if (alt > 300) {
    const err = Math.abs(actualPitch(v, UT) - idealPitch(v.body, alt));
    a.err += Math.max(0, err - BAND * 0.5) * dt; a.time += dt;
  }
  const el = currentElements(v, UT), ap = O.apoR(el) - b.R;
  if (ap >= a.target || el.e >= 1) {
    v.throttle = 0; v.ascent = null; v.sas = 'pro';
    hooks.event('meco', v, score(a));
  }
}
const score = a => a.time > 0 ? Math.max(0, Math.round(100 - a.err / a.time * 180 / Math.PI * 4)) : 100;

export function control(v, UT, dtReal) {
  guidedAscent(v, UT, dtReal);
  missionPilot(v, UT);
  autopilot(v, UT);
  const target = targetHeading(v, UT);
  const d = O.wrapPi(target - v.heading), maxTurn = (v.mode === 'landed' ? 0 : 1.6) * dtReal;
  v.heading += Math.abs(d) < maxTurn ? d : Math.sign(d) * maxTurn;
  if (v.mode === 'landed') v.heading = upAngle(v, UT);
}

// ---------------------------------------------------------------- physics step (only for v.mode === 'flight' or lift-off)
export function physStep(v, h, UT) {
  const b = BODIES[v.body];
  if (v.mode === 'landed') {
    if (v.throttle <= 0) return;
    const st = activeStage(v, pressure(v.body, 0));
    const m = massOf(v.parts);
    if (st.F * v.throttle / m <= b.g * 1.001 || st.fuel <= 0) return;
    toFlight(v, UT);
    const ux = v.pos.x / b.R, uy = v.pos.y / b.R;
    v.pos.x += ux * 0.5; v.pos.y += uy * 0.5;
    v.onPad = false; hooks.event('liftoff', v);
  }
  if (v.mode !== 'flight') return;
  let { x, y } = v.pos, vx = v.vel.x, vy = v.vel.y;
  const r = Math.hypot(x, y), alt = r - b.R;
  let ax = -b.mu * x / (r * r * r), ay = -b.mu * y / (r * r * r);
  const m = massOf(v.parts);
  const P = pressure(v.body, alt);
  if (P > 0) {
    const rho = b.atm.rho0 * P, w = O.omega(v.body);
    const avx = vx + w * y, avy = vy - w * x, s = Math.hypot(avx, avy);
    const k = 0.5 * rho * s * cdA(v) / (m * 1000);
    ax -= k * avx; ay -= k * avy;
    v.q = 0.5 * rho * s * s;      // dynamic pressure, for effects
  } else v.q = 0;
  v.thrusting = false;
  if (v.throttle > 0) {
    const st = activeStage(v, P);
    if (st.F > 0 && st.fuel > 0) {
      const a = st.F * v.throttle / m;          // kN / t = m/s^2
      const tx = Math.cos(v.heading) * a, ty = Math.sin(v.heading) * a;
      ax += tx; ay += ty;
      drainStage(v, st.F * v.throttle / (st.isp * G0) * h);
      v.thrusting = true;
      if (v.burnPlan) v.burnPlan.done += a * h;
    }
  }
  vx += ax * h; vy += ay * h; x += vx * h; y += vy * h;
  v.pos.x = x; v.pos.y = y; v.vel.x = vx; v.vel.y = vy;
  const r2 = Math.hypot(x, y);
  if (r2 <= b.R) {
    const w = O.omega(v.body), sv = Math.hypot(vx + w * y, vy - w * x);
    if (sv < 8) {
      v.mode = 'landed'; v.surf = O.wrapPi(Math.atan2(y, x) - O.rotAngle(v.body, UT)); v.throttle = 0; v.pos = v.vel = null;
      v.auto = null; hooks.event('landed', v);
    } else {
      hooks.event('crash', v, sv);
    }
    return;
  }
  if (v.body === HOME) v.maxAlt = Math.max(v.maxAlt || 0, r2 - b.R);
  // left the sphere of influence while under power
  if (b.parent && r2 > b.soi) { toRails(v, UT); }
}

// ---------------------------------------------------------------- autopilots
export function startNodeBurn(v, UT) {
  if (!v.node) return;
  v.burnPlan = { pro: v.node.pro, rad: v.node.rad, total: Math.hypot(v.node.pro, v.node.rad), done: 0 };
  // for mostly-prograde/retrograde burns, stop on the planned orbital energy (orbit size) instead of
  // raw delta-v: finite burns spread around the node otherwise over- or undershoot
  const np = nodePred(v, UT);
  if (np && np[0] && Math.abs(v.node.pro) > 2 * Math.abs(v.node.rad)) {
    const el = np[0].el; v.burnPlan.targetE = -el.mu / (2 * el.a); v.burnPlan.body = np[0].body;
  }
  v.auto = 'node'; v.sas = 'node'; v.burning = false;
}
export const burnRemaining = v => v.burnPlan ? Math.max(0, v.burnPlan.total - v.burnPlan.done) : 0;
function autoStage(v) {
  const st = activeStage(v, 0);
  if (st.fuel <= 1e-6 && !st.last) { stage(v); return true; }
  return false;
}
function autopilot(v, UT) {
  if (!v.auto) return;
  const b = BODIES[v.body];
  if (v.auto === 'node') {
    if (!v.node) { v.auto = null; v.throttle = 0; return; }
    if (!v.burnPlan) { startNodeBurn(v, UT); return; }
    v.sas = 'node';
    const rem = burnRemaining(v);
    const bt = burnTime(v, rem);
    const tStart = v.node.t - burnTime(v, v.burnPlan.total) / 2;
    if (UT < tStart && !v.burning) { v.throttle = 0; return; }
    if (!v.burning) { v.burning = true; if (bt > 20) hooks.event('longburn', v); }
    let left = rem;
    const bp = v.burnPlan;
    if (bp.targetE != null && bp.body === v.body) {
      const s = vState(v, UT), E = (s.vx * s.vx + s.vy * s.vy) / 2 - b.mu / s.r;
      const sp = Math.hypot(s.vx, s.vy);
      left = (bp.targetE - E) / sp * Math.sign(bp.pro);       // dE = v·dv  ->  remaining dv along the motion
      if (left < 0.05 || bp.done > bp.total * 1.5) { finishNode(v, UT, true); return; }
    } else if (rem < 0.1) { finishNode(v, UT, true); return; }
    const st = activeStage(v, 0);
    if (st.fuel <= 1e-6) { if (!autoStage(v)) { finishNode(v, UT, false); hooks.toast('Out of fuel: burn incomplete'); } return; }
    const acc = st.F / massOf(v.parts);
    const aligned = Math.cos(O.wrapPi(targetHeading(v, UT) - v.heading));
    v.throttle = aligned < 0.97 ? 0 : Math.min(1, Math.max(0.02, left / (acc * 1.2)));
    return;
  }
  if (v.auto === 'ascent') {
    const s = vState(v, UT), alt = s.r - b.R;
    const target = (b.atm ? b.atm.h : 10e3) + 10e3;
    v.sas = 'pitch';
    if (v.mode === 'landed') { v.throttle = 1; v.pitch = 0; return; }
    autoStage(v);
    const el = currentElements(v, UT);
    const ap = O.apoR(el) - b.R;
    const edge = b.atm ? b.atm.h : 0;
    if (ap >= target) v.coast = true;
    if (v.coast && ap < edge + 3000 && alt < edge) v.coast = false;   // drag pulled the apoapsis down: boost again
    if (!v.coast) {
      const turnEnd = b.atm ? b.atm.h * 0.65 : 30e3;
      v.pitch = Math.min(Math.PI / 2 * 0.98, Math.PI / 2 * Math.sqrt(Math.max(0, alt - 300) / turnEnd));
      v.throttle = 1;
    } else {
      v.throttle = 0; v.sas = 'pro';
      if (alt > (b.atm ? b.atm.h : 0) + 100 && v.mode === 'rails') {
        v.coast = false;
        startCirc(v, UT, 'ap');
        if (v.auto === 'circ') hooks.toast('Coasting to apoapsis, then circularizing');
      }
    }
    return;
  }
  if (v.auto === 'circ') circPilot(v, UT);
}

// ---- closed-loop circularization (robust for low-thrust stages): hold the nose near horizontal,
// cancel vertical speed, and burn until horizontal speed equals circular speed.
export function startCirc(v, UT, where) {
  const el = currentElements(v, UT), b = BODIES[v.body];
  let t = where === 'ap' ? O.timeToAp(el, UT) : O.timeToPe(el, UT);
  if (!isFinite(t)) { hooks.toast('No apoapsis to circularize at'); v.auto = null; return false; }
  if (where === 'ap' && O.apoR(el) > b.soi) { hooks.toast('Apoapsis is outside this sphere of influence'); v.auto = null; return false; }
  const s = O.stateAt(el, t), vc = Math.sqrt(b.mu / s.r);
  const dv = Math.abs(vc - Math.hypot(s.vx, s.vy));
  // if we're already past the point (e.g. just after apoapsis), burn now
  const period = O.period(el);
  if (isFinite(period) && t - UT > period * 0.9) t = UT;
  v.circ = { t, dv, where };
  v.node = null; v.burnPlan = null; v.auto = 'circ'; v.sas = 'circ'; v.burning = false;
  return true;
}
function circPilot(v, UT) {
  const b = BODIES[v.body], c = v.circ;
  if (!c) { v.auto = null; return; }
  const s = vState(v, UT), r = s.r;
  const ux = s.x / r, uy = s.y / r;
  const vr = s.vx * ux + s.vy * uy;                    // vertical speed
  const dir = (s.x * s.vy - s.y * s.vx) >= 0 ? 1 : -1;  // which way we orbit
  const hx = -uy * dir, hy = ux * dir;                 // horizontal, along the motion
  const vh = s.vx * hx + s.vy * hy;
  const vc = Math.sqrt(b.mu / r);
  const need = vc - vh;                                // + speed up, - slow down
  const bt = burnTime(v, Math.abs(need));
  if (!v.burning) {
    v.throttle = 0;
    const horiz = Math.atan2(hy, hx) + (need < 0 ? Math.PI : 0);
    v.circHeading = horiz;
    if (UT < c.t - bt / 2) return;
    v.burning = true;
    if (bt > 20) hooks.event('longburn', v);
  }
  if (Math.abs(need) < 0.5 || (need < 0) !== (c.sign ?? (need < 0))) {
    // done (or overshot)
    v.throttle = 0; v.auto = null; v.burning = false; v.circ = null; v.sas = 'pro'; v.circHeading = null;
    const el = currentElements(v, UT);
    hooks.toast(O.periR(el) > b.hitR ? 'Orbit circularized' : 'Burn ended, but the orbit is still too low');
    hooks.sound('done');
    return;
  }
  c.sign = c.sign ?? (need < 0);
  const st = activeStage(v, 0);
  if (st.fuel <= 1e-6) { if (!autoStage(v)) { v.throttle = 0; v.auto = null; v.burning = false; v.circ = null; hooks.toast('Out of fuel'); } return; }
  const m = massOf(v.parts), acc = st.F / m;
  const g = b.mu / (r * r) - vh * vh / r;              // net downward pull not yet balanced by speed
  const up = Math.asin(Math.max(-0.8, Math.min(0.8, g / acc))) + Math.max(-0.35, Math.min(0.35, -vr / 40));
  const sg = need < 0 ? -1 : 1;                        // forward or backward along the horizon
  const nx = Math.cos(up) * sg * hx + Math.sin(up) * ux, ny = Math.cos(up) * sg * hy + Math.sin(up) * uy;
  v.circHeading = Math.atan2(ny, nx);
  v.throttle = Math.min(1, Math.max(0.05, Math.abs(need) / (acc * 1.5)));
}
function finishNode(v, UT, ok) {
  v.throttle = 0; v.node = null; v.auto = null; v.burnPlan = null; v.burning = false; v.sas = 'pro';
  if (ok) hooks.toast('Burn complete');
  hooks.sound('done');
}

// ---------------------------------------------------------------- rails events (SOI changes, atmosphere)
// Returns 'destroyed' if the vessel should be removed.
export function railsUpdate(v, UT, isActive) {
  if (v.mode !== 'rails') return;
  let pred = ensurePred(v, UT), guard = 0;
  while (pred && pred.length && guard++ < 6) {
    const p0 = pred[0];
    if (!p0.end) { if (UT > p0.t1) { v.pred = O.predict(v.body, v.el, UT); pred = v.pred; continue; } break; }
    if (UT < p0.t1) break;
    if (p0.end === 'hit') {
      if (isActive) {
        // hand over to the physics simulation at the atmosphere edge
        v.el = p0.el; const s = O.stateAt(p0.el, Math.min(UT, p0.t1));
        v.mode = 'flight'; v.pos = { x: s.x, y: s.y }; v.vel = { x: s.vx, y: s.vy }; v.pred = null; v.ver++;
        return 'flight';
      }
      return 'destroyed';
    }
    const p1 = pred[1];
    if (!p1) { v.pred = O.predict(v.body, v.el, p0.t1); pred = v.pred; continue; }
    const from = v.body;
    v.body = p1.body; v.el = p1.el; v.ver++;
    v.pred = pred.slice(1);
    if (v.pred.length < 2) v.pred = O.predict(v.body, v.el, p1.t0, { from: p0.end === 'escape' ? from : null });
    pred = v.pred;
    hooks.event('soi', v, v.body);
  }
}
// the next time something happens to this vessel (for clamping time warp)
export function nextEventTime(v, UT) {
  let t = Infinity;
  if (v.mode === 'rails' && v.pred && v.pred[0] && v.pred[0].end) t = v.pred[0].t1;
  if (v.node) { const bt = burnTime(v, Math.hypot(v.node.pro, v.node.rad)); t = Math.min(t, v.node.t - (isFinite(bt) ? bt : 0) / 2 - 3); }
  if (v.auto === 'circ' && v.circ && !v.burning) { const bt = burnTime(v, v.circ.dv); t = Math.min(t, v.circ.t - (isFinite(bt) ? bt : 0) / 2 - 3); }
  return t;
}

// ---------------------------------------------------------------- orbit status helpers
export function orbitInfo(v, UT) {
  const b = BODIES[v.body];
  if (v.mode === 'landed') return { landed: true };
  const el = currentElements(v, UT);
  const pe = O.periR(el) - b.R, ap = O.apoR(el) - b.R;
  const escape = el.e >= 1 || O.apoR(el) > b.soi;
  const stable = !escape && O.periR(el) > b.hitR;
  return { el, pe, ap, escape, stable, period: escape ? Infinity : O.period(el),
           tAp: escape ? Infinity : O.timeToAp(el, UT) - UT, tPe: O.timeToPe(el, UT) - UT };
}

// ---------------------------------------------------------------- payloads
export function deployPayload(v, UT, ctx) {
  const i = payloadIndex(v); if (i < 0) return null;
  const d = PARTS[v.parts[i].id];
  if (d.payload === 'module') return null;
  if (v.mode !== 'rails') return null;
  const info = orbitInfo(v, UT);
  if (!info.stable) { hooks.toast('Get into a stable orbit first'); return null; }
  const kind = d.payload === 'station' ? 'station' : 'sat';
  const name = kind === 'station' ? ctx.stationName() : ctx.satName(v.body);
  const n = newVessel(kind, name, v.body);
  n.el = Object.assign({}, v.el); n.mode = 'rails';
  // give it a tiny separation so it drifts apart visually
  const s = O.stateAt(v.el, UT), sp = Math.hypot(s.vx, s.vy);
  n.el = O.toElements(BODIES[v.body].mu, s.x, s.y, s.vx * (1 + 0.3 / sp), s.vy * (1 + 0.3 / sp), UT);
  if (kind === 'sat') n.sat = { part: v.parts[i].id, sci: d.sci };
  else n.station = { modules: ['core'], fuel: 0 };
  n.heading = v.heading;
  v.parts.splice(i, 1); v.ver++;
  hooks.sound('deploy');
  return n;
}
export function stationFuelCap(st) { return st.station.modules.filter(m => m === 'depot').length * PARTS.mdepot.fuelCap; }
export function vesselFuel(v) { return v.parts.reduce((s, p) => s + (p.fuel || 0), 0); }
export function vesselFuelCap(v) { return v.parts.reduce((s, p) => s + (PARTS[p.id].fuel || 0), 0); }
// pay delta-v from the current stage(s); returns true if possible
export function spendDv(v, dv) {
  let need = dv, guard = 0;
  while (need > 0.01 && guard++ < 10) {
    const st = activeStage(v, 0);
    if (st.F <= 0 || st.fuel <= 1e-6) { if (st.last || !stage(v)) return false; continue; }
    const m0 = massOf(v.parts);
    const can = st.isp * G0 * Math.log(m0 / (m0 - st.fuel));
    if (can >= need) { const m1 = m0 * Math.exp(-need / (st.isp * G0)); drainStage(v, m0 - m1); need = 0; }
    else { drainStage(v, st.fuel); need -= can; }
  }
  return need <= 0.01;
}

// ---------------------------------------------------------------- automatic missions
// The player only presses Launch. This flies the whole profile: ascent, circularize, and for Selene a
// searched transfer burn, an optional correction, coast, capture, then deploy / dock / land.
export const MISSION_STEPS = {
  sub: ['Liftoff', 'Climb to space', 'Recovery'],
  leo: ['Liftoff', 'Gravity turn', 'Coast to space', 'Circularize', 'Deploy satellite'],
  station: ['Liftoff', 'Gravity turn', 'Coast to space', 'Circularize', 'Rendezvous & dock'],
  selene: ['Liftoff', 'Gravity turn', 'Coast to space', 'Circularize', 'Transfer burn', 'Coast to Selene', 'Capture', 'Deploy'],
  selene_surface: ['Liftoff', 'Gravity turn', 'Coast to space', 'Circularize', 'Transfer burn', 'Coast to Selene', 'Capture', 'Land outpost'],
};
export function startMission(v, dest) { v.mission = { dest, step: 'launch' }; }
export function missionStep(v, UT) {
  const m = v.mission; if (!m) return -1;
  const steps = MISSION_STEPS[m.dest];
  if (m.step === 'done') return steps.length;
  if (m.dest === 'sub') return v.mode === 'landed' ? 0 : m.space ? 2 : (altitude(v, UT) < 2000 ? 0 : 1);
  switch (m.step) {
    case 'launch': return 0;
    case 'ascent':
      if (v.auto === 'ascent') return altitude(v, UT) < 1500 ? 0 : v.coast ? 2 : 1;
      if (v.auto === 'circ') return v.burning ? 3 : 2;
      return 3;
    case 'transfer_plan': case 'transfer_burn': return 4;
    case 'correct_plan': case 'correct_burn': case 'coast': return 5;
    case 'capture': return 6;
    default: return steps.length - 1;
  }
}
function fail(v, why) { v.mission.step = 'failed'; v.mission.why = why; v.auto = null; v.throttle = 0; hooks.event('mfailed', v, why); }
function targetBody(m) { return m.dest === 'selene' || m.dest === 'selene_surface' ? 'selene' : null; }
function scorePath(np, tb, want) {
  const P = np && np.find(p => p.body === tb); if (!P) return null;
  const pe = O.periR(P.el) - BODIES[tb].R;
  if (pe < 15e3) return null;
  return { pe, err: Math.abs(pe - want) };
}
function missionPilot(v, UT) {
  const m = v.mission; if (!m || m.step === 'done' || m.step === 'failed') return;
  if (m.dest === 'sub') return soundingPilot(v, UT);
  const tb = targetBody(m);
  // ask the game to speed time up whenever we're just waiting
  if ((v.auto === 'circ' || v.auto === 'node') && !v.burning) hooks.event('warp', v);
  switch (m.step) {
    case 'launch':
      if (v.mode === 'landed') { v.auto = 'ascent'; v.coast = false; m.step = 'ascent'; }
      return;
    case 'ascent': {
      if (v.auto === 'ascent' && !v.coast && vesselFuel(v) <= 1e-6) return fail(v, 'Ran out of fuel before reaching space');
      if (v.auto) return;
      const i = orbitInfo(v, UT);
      if (!i.stable) return fail(v, 'Could not reach a stable orbit');
      hooks.event('morbit', v);
      if (tb) { m.step = 'transfer_plan'; m.search = null; }
      else { m.step = 'final'; m.wait = UT + (m.dest === 'station' ? 45 : 3); }
      return;
    }
    case 'transfer_plan': case 'correct_plan': {
      if (v.mode !== 'rails') return;
      const correcting = m.step === 'correct_plan';
      if (!m.search) {
        const el = currentElements(v, UT), per = O.period(el), cand = [];
        if (!correcting) {
          const r1 = O.apoR(el), r2 = BODIES[tb].a, mu = BODIES[v.body].mu;
          const h = Math.sqrt(mu / r1) * (Math.sqrt(2 * r2 / (r1 + r2)) - 1);
          for (let k = 0; k < 90; k++) for (const d of [-6, 0, 8, 18]) cand.push({ t: UT + 90 + per * k / 90, pro: h + d, rad: 0 });
        } else {
          for (const dt of [300, 900, 1800, 3600]) for (let pro = -40; pro <= 40; pro += 2) for (const rad of [-20, -8, 0, 8, 20]) cand.push({ t: UT + dt, pro, rad });
        }
        m.search = { cand, i: 0, best: null };
      }
      const S = m.search;
      for (let n = 0; n < 10 && S.i < S.cand.length; n++, S.i++) {
        const c = S.cand[S.i];
        v.node = { t: c.t, pro: c.pro, rad: c.rad };
        const sc = scorePath(nodePred(v, UT), tb, 80e3);
        if (sc) { const score = sc.err + (correcting ? Math.hypot(c.pro, c.rad) * 300 : 0); if (!S.best || score < S.best.score) S.best = { ...c, score }; }
      }
      v.node = null;
      if (S.i < S.cand.length) return;
      if (!S.best) return fail(v, correcting ? 'Could not line up the approach to ' + BODIES[tb].name : 'No transfer to ' + BODIES[tb].name + ' found');
      v.node = { t: S.best.t, pro: S.best.pro, rad: S.best.rad }; m.search = null;
      startNodeBurn(v, UT);
      m.step = correcting ? 'correct_burn' : 'transfer_burn';
      return;
    }
    case 'transfer_burn': case 'correct_burn': {
      if (v.auto) return;
      if (vesselFuel(v) <= 1e-6) return fail(v, 'Out of fuel');
      const sc = scorePath(ensurePred(v, UT), tb, 80e3);
      if (sc && sc.pe < 400e3) { m.step = 'coast'; hooks.event('mcoast', v); return; }
      m.corrections = (m.corrections || 0) + 1;
      if (m.corrections > 2) return fail(v, 'Missed ' + BODIES[tb].name);
      m.step = 'correct_plan'; m.search = null;
      return;
    }
    case 'coast':
      if (v.body === tb) { if (startCirc(v, UT, 'pe')) m.step = 'capture'; else fail(v, 'Capture failed'); return; }
      if (v.mode === 'rails' && !scorePath(ensurePred(v, UT), tb, 80e3)) { m.step = 'correct_plan'; m.search = null; return; }
      hooks.event('warp', v);
      return;
    case 'capture': {
      if (v.auto) return;
      const i = orbitInfo(v, UT);
      if (!i.stable) return fail(v, 'Capture burn failed');
      hooks.event('morbit', v);
      m.step = 'final'; m.wait = UT + 3;
      return;
    }
    case 'final':
      if (UT < m.wait) return;
      m.step = 'done';
      hooks.event(m.dest === 'station' ? 'mdock' : m.dest === 'selene_surface' ? 'mland' : 'mdeploy', v);
      return;
  }
}
function soundingPilot(v, UT) {
  const m = v.mission;
  v.sas = 'pitch'; v.pitch = 0;
  if (v.mode === 'landed' && m.step === 'launch') { v.throttle = 1; return; }
  if (v.mode === 'landed') return;
  m.step = 'up';
  const s = vState(v, UT), alt = s.r - BODIES[v.body].R, vr = (s.x * s.vx + s.y * s.vy) / s.r;
  const st = activeStage(v, 0);
  if (st.fuel <= 1e-6) { autoStage(v); v.throttle = 0; } else v.throttle = 1;
  if (!m.space && alt > 70e3) { m.space = true; hooks.event('msounding', v); }
  if (vr < 0 && alt < 25e3 && (m.space || st.fuel <= 1e-6)) { m.step = 'done'; hooks.event('mrecover', v); }
}
