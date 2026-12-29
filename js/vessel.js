// Grim Frontier — vessels: parts & staging, delta-v, atmospheric flight physics, on-rails orbits,
// maneuver nodes, autopilots, satellites, stations, docking and refuelling.
import { BODIES, PARTS, G0, HOME, LAUNCH_SITE, SYS } from './data.js';
// Solace's launch rail (Vesper): the sled lets go at the crest at RAIL_V (render.js draws it); the engines light there and
// the rocket leaves with the rail's upward speed, no clamp hold
const RAIL = SYS === 'vesper', RAIL_UP = 200 * Math.sin(0.44);     // (render.js: RAIL_V 128 m/s at 0.44 rad)
import * as O from './orbit.js';

export const hooks = { toast: () => {}, event: () => {}, sound: () => {}, dockRank: () => 0 };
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
// seconds of burn left in the stage that is firing (Infinity if it is the last one, or not firing)
export function stageSecondsLeft(v) {
  const st = activeStage(v, 0); if (st.last || st.F <= 0 || !v.thrusting) return Infinity;
  return st.fuel / Math.max(1e-6, st.F * Math.max(0.05, v.throttle || 1) / (st.isp * G0));
}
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
// height of the centre of mass above the bottom of the stack (m); ships pivot and fly about this point
export function comHeight(parts) {
  let y = 0, m = 0, my = 0;
  for (let i = parts.length - 1; i >= 0; i--) {
    const d = PARTS[parts[i].id], pm = d.mass + (parts[i].fuel || 0);
    my += pm * (y + d.h / 2); m += pm; y += d.h;
  }
  return m > 0 ? my / m : 0;
}
export function stage(v) {
  const gs = groups(v.parts);
  if (gs.length < 2) return false;
  const dropped = v.parts.slice(gs[0][0]);
  const comOld = v.comH ?? comHeight(v.parts);
  v.parts = v.parts.slice(0, gs[0][0]);
  if (v.mode === 'flight') {
    // the remaining stack's centre of mass sits higher up the old stack: move the reference point there
    const ux = Math.cos(v.heading), uy = Math.sin(v.heading), hD = dropped.reduce((h, p) => h + PARTS[p.id].h, 0);
    v.sepBottom = { x: v.pos.x - ux * comOld, y: v.pos.y - uy * comOld };
    v.comH = comHeight(v.parts);
    const sh = hD + v.comH - comOld;
    v.pos.x += ux * sh; v.pos.y += uy * sh;
    // the real sequence: engine cutoff, the stages part on their pushers and coast apart for a moment, then the
    // upper stage lights (not the instant it lets go)
    v.coastLeft = 3.2; v.igniteRamp = 0;
  } else v.comH = comHeight(v.parts);
  hooks.sound('stage', v);
  hooks.event('separate', v, dropped);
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
// how far a craft flying on its own clock is turned when drawn at the game clock UT (0 for everything else)
export function laneTurn(v, UT) { return v.clock != null && v.mode === 'flight' && UT !== v.clock && BODIES[v.body].rot ? O.wrapPi(O.rotAngle(v.body, UT) - O.rotAngle(v.body, v.clock)) : 0; }
export function vState(v, UT) {          // position/velocity relative to v.body
  if (v.mode === 'flight') {
    // a mission on its own clock (see main.js, laneStep), looked at from the game clock: turned with its world by the
    // difference between the two clocks, so a background launch or landing shows over the right piece of ground
    const d = laneTurn(v, UT);
    if (d) { const c = Math.cos(d), sn = Math.sin(d); return { x: v.pos.x * c - v.pos.y * sn, y: v.pos.x * sn + v.pos.y * c, vx: v.vel.x * c - v.vel.y * sn, vy: v.vel.x * sn + v.vel.y * c, r: Math.hypot(v.pos.x, v.pos.y) }; }
    return { x: v.pos.x, y: v.pos.y, vx: v.vel.x, vy: v.vel.y, r: Math.hypot(v.pos.x, v.pos.y) };
  }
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
  v.mode = 'rails'; v.pos = v.vel = null; v.ver++; v.pred = null; v.thrusting = false;
}
export function toFlight(v, UT) {
  const s = vState(v, UT);
  v.mode = 'flight'; v.pos = { x: s.x, y: s.y }; v.vel = { x: s.vx, y: s.vy }; v.ver++; v.pred = null;
}
export function setOrbitState(v, s, UT) {   // place on rails from a relative state
  v.thrusting = false;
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
    case 'cmd': return v.cmdHeading != null ? v.cmdHeading : up;
    default: return up + v.pitch;   // pitch tilts toward "east" (the way the planet spins, CCW)
  }
}
export function control(v, UT, dtReal) {
  missionPilot(v, UT);
  autopilot(v, UT);
  const target = targetHeading(v, UT);
  // ascent and landings turn slowly and smoothly; burns in space can swing faster
  const rate = v.mode === 'landed' ? 0 : v.gentle && !v.burning ? 0.16 : (v.auto === 'ascent' || v.sas === 'retro') ? 0.5 : 1.6;     // (after a delivery: an unhurried turn on the thrusters)
  const d = O.wrapPi(target - v.heading), maxTurn = rate * dtReal;
  v.heading += Math.abs(d) < maxTurn ? d : Math.sign(d) * maxTurn;
  if (v.mode === 'landed') v.heading = upAngle(v, UT);
}

// ---------------------------------------------------------------- physics step (only for v.mode === 'flight' or lift-off)
export function physStep(v, h, UT) {
  const b = BODIES[v.body];
  if (v.mode === 'landed') {
    if (v.throttle <= 0) return;
    // engines run up on the pad, held down by the clamps, before release
    if (v.holdUntil && UT < v.holdUntil) { v.thrusting = true; v.q = 0; return; }
    const st = activeStage(v, pressure(v.body, 0));
    const m = massOf(v.parts);
    if (st.F * v.throttle / m <= b.g * 1.001 || st.fuel <= 0) return;
    toFlight(v, UT);
    const ux = v.pos.x / b.R, uy = v.pos.y / b.R;
    v.comH = comHeight(v.parts);                    // from here on the position is the centre of mass
    v.pos.x += ux * (v.comH + 0.3); v.pos.y += uy * (v.comH + 0.3);
    if (RAIL && v.body === HOME && v.mission) { v.vel.x += ux * RAIL_UP; v.vel.y += uy * RAIL_UP; }   // (off the rail already moving up)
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
  if (v.landing === 'powered') {
    // lander: brake the sideways speed while holding a gentle descent, then set down
    const w = O.omega(v.body), svx = vx + w * y, svy = vy - w * x;
    const ux = x / r, uy = y / r, vr = svx * ux + svy * uy, hx = svx - vr * ux, hy = svy - vr * uy, vh = Math.hypot(hx, hy);
    const g = b.mu / (r * r), hAlt = alt - (v.comH || 0);
    let vdDes = Math.max(2.5, Math.min(hAlt > 2000 ? 90 : 45, (hAlt - 5) / 6));
    if (vh > 40) vdDes = Math.min(vdDes, 12);
    let axH, ayH;
    if (v.landSite != null) {
      // fly to the pad: along the ground, the speed we want falls off as the pad gets close; hold some height until we are nearly over it
      const tx = -uy, ty = ux, vt = svx * tx + svy * ty;
      const d = O.wrapPi(v.landSite - (Math.atan2(y, x) - O.rotAngle(v.body, UT))) * b.R;
      v.landErr = d;
      // (never asks for more along-ground speed than it already has, or a 300 m/s cruise: it brakes onto the pad, it
      // doesn't fly off after one far away)
      const vtDes = Math.sign(d) * Math.min(Math.sqrt(2 * 5 * Math.abs(d)), Math.abs(d) * 0.35 + 0.5 * Math.sqrt(Math.abs(d)), Math.max(Math.abs(vt), 300));
      const aT = Math.max(-18, Math.min(18, (vtDes - vt) * 0.7));
      axH = tx * aT; ayH = ty * aT;
      if (Math.abs(d) > 120) vdDes = Math.min(vdDes, hAlt > 600 ? vdDes : (hAlt - 120) / 5);   // can be negative: climb back up a little
    } else {
      const aH = vh > 0.3 ? Math.min(18, vh * 0.35 + 1.5) : 0;
      axH = -hx / (vh || 1) * aH; ayH = -hy / (vh || 1) * aH;
    }
    const aV = Math.max(0, Math.min(30, g + (-vr - vdDes) * 0.9));
    const axL = axH + ux * aV, ayL = ayH + uy * aV;
    ax += axL; ay += ayL;
    // steering: the body only leans a little and follows the thrust it wants slowly; the engines gimbal (up to ~7
    // degrees) for the quick corrections, instead of the whole ship swinging back and forth as it dials in
    const tA = Math.atan2(ayL, axL), upA = Math.atan2(uy, ux);
    v._tA = v._tA == null ? tA : v._tA + O.wrapPi(tA - v._tA) * Math.min(1, h * 0.6);
    v.cmdHeading = upA + Math.max(-0.3, Math.min(0.3, O.wrapPi(v._tA - upA)));
    v.gimbal = Math.max(-0.12, Math.min(0.12, O.wrapPi(tA - v.heading)));
    v.thrusting = true; v.throttle = Math.min(1, Math.hypot(axL, ayL) / 20);
  } else if (v.landing) {
    // scripted landing burn for recovered stages: bleed off the descent so it touches down gently
    const w = O.omega(v.body), svx = vx + w * y, svy = vy - w * x;
    const ux = x / r, uy = y / r, vd = -(svx * ux + svy * uy), vhx = svx - (svx * ux + svy * uy) * ux, vhy = svy - (svx * ux + svy * uy) * uy;
    const g = b.mu / (r * r);
    const hAlt = alt - (v.comH || 0);
    const need = vd > 2 ? Math.min(45, (vd * vd - 4) / (2 * Math.max(1, hAlt - 1)) + g) : g * 0.9;
    ax += ux * need; ay += uy * need;
    ax -= vhx * 0.4; ay -= vhy * 0.4;                      // kill sideways drift
    v.thrusting = need > g * 0.5; v.throttle = Math.min(1, need / 30);
  } else if (v.coastLeft > 0) {
    v.coastLeft -= h;                                     // parting from the spent stage: engine off
  } else if (v.throttle > 0) {
    const st = activeStage(v, P);
    if (st.F > 0 && st.fuel > 0) {
      // after a separation the new engine comes up to thrust over a couple of seconds rather than all at once
      if (v.igniteRamp != null) { v.igniteRamp += h; if (v.igniteRamp >= 2) v.igniteRamp = null; }
      const ramp = v.igniteRamp != null ? 0.15 + 0.85 * Math.min(1, v.igniteRamp / 2) : 1;
      const a = st.F * v.throttle * ramp / m;          // kN / t = m/s^2
      const tx = Math.cos(v.heading) * a, ty = Math.sin(v.heading) * a;
      ax += tx; ay += ty;
      drainStage(v, st.F * v.throttle * ramp / (st.isp * G0) * h);
      v.thrusting = true;
      if (v.burnPlan) v.burnPlan.done += a * h;
    }
  }
  vx += ax * h; vy += ay * h; x += vx * h; y += vy * h;
  v.pos.x = x; v.pos.y = y; v.vel.x = vx; v.vel.y = vy;
  const r2 = Math.hypot(x, y);
  const foot = (v.comH || 0) * Math.max(0, (Math.cos(v.heading) * x + Math.sin(v.heading) * y) / r2);   // engine end below the CoM
  if (r2 - foot <= b.R) {
    const w = O.omega(v.body), sv = Math.hypot(vx + w * y, vy - w * x);
    v.touch = sv;
    if (sv < 8) {
      v.mode = 'landed'; v.surf = O.wrapPi(Math.atan2(y, x) - O.rotAngle(v.body, UT)); v.throttle = 0; v.pos = v.vel = null;
      v.auto = null; v.landing = false; v.thrusting = false;
      if (v.mission && v.mission.step === 'reentry') hooks.event('mreturn', v, 'recovered');
      else if (v.mission && v.mission.step === 'land_descent') { v.mission.step = 'done'; hooks.event('mland', v); }
      else hooks.event('landed', v);
    } else if (v.mission && v.mission.step === 'reentry') {
      hooks.event('mreturn', v, 'impact');
    } else if (v.mission && v.mission.step === 'land_descent') {
      // came in a little fast: call it a hard landing rather than a loss
      v.mode = 'landed'; v.surf = O.wrapPi(Math.atan2(y, x) - O.rotAngle(v.body, UT)); v.pos = v.vel = null; v.landing = false; v.thrusting = false;
      v.mission.step = 'done'; hooks.event('mland', v);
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
  if (st.fuel <= 1e-6 && !st.last) {
    // without the Flight Computer the crew separates the stage: hold here until STAGE is pressed
    if (v.autostage) stage(v);
    else if (!v.stageReady) { v.stageReady = true; v.throttle = 0; hooks.event('stageready', v); }
    return true;
  }
  return false;
}
// ---- mission gates: before the Flight Computer, each big step waits for the player's go
// (the launch itself always does). Returns true while the mission should hold.
export const GATES = {
  launch: ['LAUNCH', 'start the countdown'], insert: ['ORBIT INSERTION', 'burn at the high point'], raise: ['RAISE ORBIT', 'two burns up to the target'],
  transfer: ['TRANSFER BURN', 'leave for the target'], deploy: ['DEPLOY', 'release the payload'], dock: ['DOCK', 'close in and berth'],
  land: ['BEGIN DESCENT', 'deorbit and land'], base: ['ASSEMBLE', 'join the refinery'], deorbit: ['DEORBIT STAGE', 'clear the orbit'],
};
function gate(v, key) {
  const m = v.mission; m.gates = m.gates || {};
  if (m.gates[key]) return false;
  // docking a new module to the station is always yours to call (the best moment of the build); everything else is
  // automatic unless the flight is flown by hand
  if (key !== 'launch' && !(key === 'dock' && m.dest === 'station') && !v.manual) { m.gates[key] = true; return false; }
  if (m.gate !== key) { m.gate = key; v.throttle = 0; hooks.event('gate', v, key); }
  return true;
}
export function passGate(v) {
  const m = v.mission; if (!m || !m.gate) return false;
  m.gates = m.gates || {}; m.gates[m.gate] = true; m.gate = null; return true;
}
function autopilot(v, UT) {
  if (!v.auto) return;
  const b = BODIES[v.body];
  if (v.auto === 'node') {
    if (!v.node) { v.auto = null; v.throttle = 0; return; }
    // a burn planned around one body is meaningless after crossing into another's sphere of influence
    if (v.node.body && v.node.body !== v.body) { v.throttle = 0; v.node = null; v.auto = null; v.burnPlan = null; v.burning = false; v.sas = 'pro'; return; }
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
    // the deorbit burn of a spent stage is unhurried: the engine comes up gently and stays at part throttle
    let cap = 1;
    if (v.mission && v.mission.step === 'return_burn') { if (v._deorbitAt == null) v._deorbitAt = UT; cap = 0.04 + 0.41 * Math.pow(Math.min(1, (UT - v._deorbitAt) / 12), 1.5); }     // (lights softly, builds over 12 s)
    v.throttle = aligned < 0.97 ? 0 : Math.min(cap, Math.max(0.02, left / (acc * 1.2)));
    return;
  }
  if (v.auto === 'ascent') return ascentPilot(v, UT);
  if (v.auto === 'circ') circPilot(v, UT);
}

// ---- ascent: a real gravity turn (nose stays close to the airflow) and then one continuous burn
// straight into a circular orbit, lofting as needed for low-thrust upper stages. No coast phase.
export function wantStage(v) {
  const st = activeStage(v, 0);
  return st.fuel <= 1e-6 && !st.last;
}
function ascentPilot(v, UT) {
  const b = BODIES[v.body];
  const s = vState(v, UT), r = s.r, alt = r - b.R;
  const ux = s.x / r, uy = s.y / r, hx = -uy, hy = ux;           // up, and "east" (the way the planet spins)
  const up = Math.atan2(uy, ux);
  const edge = b.atm ? b.atm.h : 0;
  const target = v.ascentAlt || (b.atm ? edge + 15e3 : 15e3);
  v.sas = 'cmd';
  if (v.mode === 'landed') { v.throttle = 1; v.cmdHeading = up; return; }
  // staging: the player presses STAGE (or the Flight Computer does it)
  if (wantStage(v)) {
    if (v.autostage) stage(v);
    else if (!v.stageReady) { v.stageReady = true; hooks.event('stageready', v); }
  }
  // (a payload going to orbit keeps its fairing until it is delivered: it opens there, slowly, to let it out)
  if (v.fairing && (!v.mission || v.mission.dest.endsWith('_surface') || v.mission.dest === 'sub') && alt > (b.atm ? edge * 0.72 : 8e3)) { v.fairing = false; hooks.event('fairing', v); hooks.sound('stage', v); }
  const st = activeStage(v, pressure(v.body, alt)), m = massOf(v.parts);
  const acc = st.fuel > 1e-6 ? st.F / m : 0;
  const vr = s.vx * ux + s.vy * uy, vh = s.vx * hx + s.vy * hy;
  const dirTo = g => Math.atan2(Math.cos(g) * hy + Math.sin(g) * uy, Math.cos(g) * hx + Math.sin(g) * ux);
  if (b.atm && alt < edge * 0.55) {
    // gravity turn, relative to the air: follow the surface velocity, leaning a few degrees toward the plan
    const w = O.omega(v.body), svx = s.vx + w * s.y, svy = s.vy - w * s.x;
    const svr = svx * ux + svy * uy, svh = svx * hx + svy * hy, sv = Math.hypot(svx, svy);
    if (sv < 45 || alt < 350) { v.cmdHeading = up; v.throttle = 1; return; }
    const turnEnd = edge * 0.62;
    let gDes = Math.PI / 2 * (1 - 0.96 * Math.sqrt(Math.min(1, Math.max(0, alt - 350) / turnEnd)));
    const apAlt = O.apoR(currentElements(v, UT)) - b.R;
    if (currentElements(v, UT).e < 1 && apAlt > target * 0.8) gDes = Math.min(gDes, 0.1 + 0.3 * Math.max(0, 1 - (apAlt - target * 0.8) / (target * 0.3)));
    const gAct = Math.atan2(svr, svh);
    const q = v.q || 0, aoa = q > 20000 ? 0.09 : q > 6000 ? 0.14 : 0.22;
    v.cmdHeading = dirTo(gAct + Math.max(-aoa, Math.min(aoa, gDes - gAct)));
    v.throttle = acc > 0 ? Math.min(1, 2.4 * G0 / acc) : 1;     // hold about 2.4 g, like a real booster
    return;
  }
  // closed-loop insertion: arrive at the target height with zero climb rate and circular speed
  const vc = Math.sqrt(b.mu / r), need = vc - vh;
  const el = currentElements(v, UT), pe = O.periR(el) - b.R;
  // cut the engine once the high point is set, coast up to it and circularize there (by hand before the Flight Computer)
  if (b.atm && el.e < 1 && alt > edge * 0.6 && O.apoR(el) - b.R >= target * 0.98 && pe < edge) {
    v.throttle = 0; v.auto = null; v.sas = 'pro'; v.cmdHeading = null; v.meco = true; hooks.sound('done', v);
    return;
  }
  const safe = edge + 4e3;
  const cap = acc > 0 ? Math.min(1, 2.4 * G0 / acc) : 1, accE = acc * cap;
  if (need <= 0.5) {
    // horizontal speed reached: trim any leftover climb or sink so the orbit comes out round
    if (Math.abs(vr) < 30 && pe > safe && alt > safe) {
      v.throttle = 0; v.auto = null; v.sas = 'pro'; v.cmdHeading = null;
      hooks.sound('done', v);
      return;
    }
    if (acc <= 0) { v.throttle = 0; return; }
    v.cmdHeading = dirTo(vr > 0 ? -Math.PI / 2 : Math.PI / 2);          // a short radial trim of the climb rate
    v.throttle = Math.min(cap, 0.3, Math.max(0.03, Math.abs(vr) / (acc * 4)));
    return;
  }
  if (acc <= 0) { v.throttle = 0; v.cmdHeading = dirTo(Math.atan2(vr, vh)); return; }   // waiting for staging
  const gEff = b.mu / (r * r) - vh * vh / r;
  const tgo = Math.max(12, need / accE);
  let vrDes = Math.max(-120, Math.min(350, (target - alt) / tgo));
  if (alt < edge + 3e3 && vr < 0) vrDes = Math.max(vrDes, 40);     // never sag back into the air
  const aUp = gEff + (vrDes - vr) / 6;
  // never pitch the nose down toward the planet with the engine lit: a few degrees below the horizon at most
  const lo = -0.1;
  let g = Math.asin(Math.max(lo, Math.min(0.9, aUp / accE)));
  if (b.atm && alt < edge) {                                   // still some air: don't stray far from the airflow
    const lim = 0.15 + 0.6 * Math.max(0, (alt - edge * 0.55) / (edge * 0.45));
    const gV = Math.atan2(vr, vh); g = gV + Math.max(-lim, Math.min(lim, g - gV));
  }
  v.cmdHeading = dirTo(g);
  v.throttle = Math.min(cap, Math.max(0.08, need / (acc * 0.8)));
}

// ---- capture from a hyperbolic arrival: brake against the velocity, tilting up/down to hold altitude,
// until the orbit is nearly circular.
function capturePilot(v, UT) {
  const b = BODIES[v.body], c = v.circ;
  const s = vState(v, UT), r = s.r, ux = s.x / r, uy = s.y / r;
  const sp = Math.hypot(s.vx, s.vy), vr = s.vx * ux + s.vy * uy;
  const st = activeStage(v, 0);
  const acc = st.F / massOf(v.parts) || 1;
  if (!v.burning) {
    v.throttle = 0; v.circHeading = Math.atan2(-s.vy, -s.vx);
    if (UT < c.t - burnTime(v, c.dv) / 2) return;
    v.burning = true;
    if (burnTime(v, c.dv) > 20) hooks.event('longburn', v);
  }
  const el = currentElements(v, UT);
  if (el.e < 0.06 || (el.e < 1 && O.apoR(el) < r * 1.15 && Math.abs(vr) < 15)) {
    v.throttle = 0; v.auto = null; v.burning = false; v.circ = null; v.sas = 'pro'; v.circHeading = null;
    // (a capture that leaves the low point in the air or the ground is put right at the high point: the play log showed
    // 'Capture burn ended low' a dozen times a session, every one of them fixed a moment later, so it reads as planned)
    hooks.toast(O.periR(el) > b.hitR ? 'Captured into orbit' : 'Captured · raising the low point next'); hooks.sound('done', v);
    return;
  }
  if (st.fuel <= 1e-6) { if (!autoStage(v)) { v.throttle = 0; v.auto = null; v.burning = false; v.circ = null; hooks.toast('Out of fuel'); } return; }
  const dx = -s.vx / sp, dy = -s.vy / sp;                        // retrograde
  const g = b.mu / (r * r);
  // tilt toward "up" to stop sinking (and down if climbing)
  const a = Math.max(-0.5, Math.min(1.0, Math.asin(Math.min(0.8, g / acc)) * (vr < 0 ? 1 : 0.3) - vr / 60));
  const nx = Math.cos(a) * dx + Math.sin(a) * ux, ny = Math.cos(a) * dy + Math.sin(a) * uy;
  v.circHeading = Math.atan2(ny, nx);
  v.throttle = 1;
}

// ---- closed-loop circularization (robust for low-thrust stages): hold the nose near horizontal,
// cancel vertical speed, and burn until horizontal speed equals circular speed.
export function startCirc(v, UT, where) {
  const el = currentElements(v, UT), b = BODIES[v.body];
  let t = where === 'ap' ? O.timeToAp(el, UT) : O.timeToPe(el, UT);
  if (!isFinite(t) && where === 'pe' && el.e >= 1) t = UT;          // already past the closest point on the way out: brake now
  if (!isFinite(t)) { hooks.toast('No apoapsis to circularize at'); v.auto = null; return false; }
  if (where === 'ap' && O.apoR(el) > b.soi) { hooks.toast('Apoapsis is outside this sphere of influence'); v.auto = null; return false; }
  const s = O.stateAt(el, t), vc = Math.sqrt(b.mu / s.r);
  const dv = Math.abs(vc - Math.hypot(s.vx, s.vy));
  // if we're already past the point (e.g. just after apoapsis), burn now
  const period = O.period(el);
  if (isFinite(period) && t - UT > period * 0.9) t = UT;
  v.circ = { t, dv, where, capture: el.e >= 1 };
  v.node = null; v.burnPlan = null; v.auto = 'circ'; v.sas = 'circ'; v.burning = false;
  return true;
}
function circPilot(v, UT) {
  const b = BODIES[v.body], c = v.circ;
  if (!c) { v.auto = null; return; }
  if (c.capture) return capturePilot(v, UT);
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
    hooks.sound('done', v);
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
function finishNode(v, UT, ok, quiet) {
  v.throttle = 0; v.node = null; v.auto = null; v.burnPlan = null; v.burning = false; v.sas = 'pro';
  if (ok && !quiet) hooks.toast('Burn complete');
  hooks.sound('done', v);
}

// ---------------------------------------------------------------- rails events (SOI changes, atmosphere)
// Returns 'destroyed' if the vessel should be removed.
export function railsUpdate(v, UT, isActive) {
  if (v.mode !== 'rails' || v.kind !== 'ship') return;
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
  if (v.mission && (v.mission.step === 'window' || v.mission.step === 'phase_wait')) t = Math.min(t, v.mission.windowT);
  if (v.mission && v.mission.step === 'raise_coast' && v.mode === 'rails') t = Math.min(t, O.timeToAp(v.el, UT) - 40);
  // coasting up to the high point after engine cutoff: the circularize burn starts before it, so no warp may skip it
  if (v.mission && v.mission.step === 'insert' && v.mode === 'rails' && v.el && v.el.e < 1) t = Math.min(t, O.timeToAp(v.el, UT) - 60);
  if (v.mission && v.mission.step === 'land_coast' && v.mission.landT != null) t = Math.min(t, v.mission.landT);
  if (v.auto === 'circ' && v.circ && !v.burning) { const bt = burnTime(v, v.circ.dv); t = Math.min(t, v.circ.t - (isFinite(bt) ? bt : 0) / 2 - 3); }
  if ((v.mission && v.mission.gate) || v.stageReady) t = Math.min(t, UT);       // waiting on the player: no warping past it
  // planning a burn (searching candidate burns over a few frames): an event now, so no warp runs on while it searches -
  // at 100,000x every candidate would be in the past before it was tried (a background flight to Selene failed
  // "could not line up the approach" this way while another flight's coast set the pace)
  if (v.mission && (v.mission.search || v.mission.lsearch || /_plan$/.test(v.mission.step))) t = Math.min(t, UT);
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
  // a gentle push apart you can watch; the bit of variety that spreads satellites out comes a little later (spreadSat)
  const kick = 1 + 0.18 / sp;
  // it leaves from the nose of the stage, clear of it (the drawings are twice the simulated size, hence the 2)
  const rest = v.parts.filter((p, j) => j !== i).reduce((h, p) => h + PARTS[p.id].h, 0), off = kind === 'sat' ? rest * 0.5 + 1.4 : 0;
  n.el = O.toElements(BODIES[v.body].mu, s.x + Math.cos(v.heading) * off, s.y + Math.sin(v.heading) * off, s.vx * kick, s.vy * kick, UT);
  if (kind === 'sat') { n.sat = { part: v.parts[i].id, sci: d.sci }; n.spread = Math.random() * 0.012; n.spreadAt = UT + 240; }
  else n.station = { modules: ['core'], fuel: 0, pw: 1, pop: 2 };      // (pop: the people aboard; more come up over time and by Colonist Transport)
  n.heading = v.heading;
  v.parts.splice(i, 1); v.ver++;
  hooks.sound('deploy', v);
  return n;
}
// a few minutes after release, a satellite trims into its own slightly different orbit (so they don't all share one)
export function spreadSat(n, UT) {
  if (!n.spread || UT < n.spreadAt || n.mode !== 'rails') return;
  const s = O.stateAt(n.el, UT), k = 1 + n.spread;
  n.el = O.toElements(BODIES[n.body].mu, s.x, s.y, s.vx * k, s.vy * k, UT);
  delete n.spread; delete n.spreadAt;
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
// The player only presses Launch. This flies the whole profile: ascent, circularize; for Selene a searched
// transfer burn; for planets a launch window, an ejection burn and course corrections; then capture and
// deploy / dock / land.
const BASE_STEPS = [['liftoff', 'Liftoff'], ['turn', 'Gravity turn'], ['insert', 'Orbit insertion']];
export function missionSteps(dest, recover) {
  if (dest === 'sub') return [['liftoff', 'Liftoff'], ['climb', 'Climb to space'], ['final', 'Recovery']];
  const ret = ['return', recover ? 'Fly the stage home' : 'Deorbit the stage'];
  if (dest === 'leo') return [...BASE_STEPS, ['raise', 'Raise orbit'], ['final', 'Deploy'], ret];
  if (dest === 'station') return [...BASE_STEPS, ['raise', 'Catch up with the station'], ['final', 'Dock'], ret];
  if (dest === 'ark') return [...BASE_STEPS, ['raise', 'Catch up with the Ark'], ['final', 'Dock and unload'], ret];
  if (dest === 'selene' || dest === 'selene_surface')
    return [...BASE_STEPS, ['xfer', 'Transfer burn'], ['cruise', 'Coast to Selene'], ['capture', 'Capture'], ...(dest === 'selene' ? [['final', 'Deploy'], ret] : [['land', 'Deorbit & land'], ['final', 'Set up at the base']])];
  const body = DEST_BODY[dest] || dest, name = BODIES[body].name;
  const tail = dest.endsWith('_surface') ? [['land', BODIES[body].atm ? 'Entry, descent & landing' : 'Deorbit & land'], ['final', 'Set up at the base']]
    : dest.endsWith('_base') ? [['final', dest === 'jovus_base' ? 'Assemble the refinery' : 'Assemble the skyhook'], ret] : [['final', 'Deploy'], ret];
  return [...BASE_STEPS, ['window', 'Wait for launch window'], ['xfer', 'Ejection burn'], ['cruise', `Cruise to ${name}`], ['capture', 'Capture'], ...tail];
}
export function startMission(v, dest) { v.mission = { dest, step: 'launch' }; }
function phaseKey(v, UT) {
  const m = v.mission;
  if (m.dest === 'sub') return v.mode === 'landed' ? 'liftoff' : m.space || m.step === 'done' ? 'final' : altitude(v, UT) < 2000 ? 'liftoff' : 'climb';
  switch (m.step) {
    case 'launch': return 'liftoff';
    case 'ascent': {
      const b = BODIES[v.body], alt = altitude(v, UT);
      if (alt < 1500) return 'liftoff';
      return b.atm && alt < b.atm.h * 0.55 ? 'turn' : 'insert';
    }
    case 'return': case 'return_burn': case 'return_coast': case 'reentry': return 'return';
    case 'raise': case 'raise_burn1': case 'raise_coast': case 'raise_burn2': case 'phase_wait': return 'raise';
    case 'land': case 'land_burn': case 'land_coast': case 'land_descent': return 'land';
    case 'insert': case 'insert_burn': return 'insert';
    case 'window': return 'window';
    case 'transfer_plan': case 'transfer_burn': return 'xfer';
    case 'correct_plan': case 'correct_burn': case 'coast': return 'cruise';
    case 'capture': return 'capture';
    default: return 'final';
  }
}
export function missionStep(v, UT) {
  const m = v.mission; if (!m) return -1;
  const steps = missionSteps(m.dest, v.recover);
  if (m.step === 'done') return steps.length;
  return steps.findIndex(s => s[0] === phaseKey(v, UT));
}
function fail(v, why) { v.mission.step = 'failed'; v.mission.why = why; v.auto = null; v.throttle = 0; v.node = null; hooks.event('mfailed', v, why); }
const targetBody = m => DEST_BODY[m.dest] || null;
const DEST_BODY = { selene: 'selene', selene_surface: 'selene', aurelia: 'aurelia', rubra: 'rubra', ignis: 'ignis', jovus: 'jovus', rubra_surface: 'rubra', ignis_surface: 'ignis', jovus_base: 'jovus', aurelia_base: 'aurelia' };
const wantPe = tb => BODIES[tb].atm ? BODIES[tb].atm.h + 150e3 : (BODIES[tb].parent === 'sol' ? 150e3 : 80e3);
const minPe = tb => (BODIES[tb].atm ? BODIES[tb].atm.h + 50e3 : BODIES[tb].parent === 'sol' ? 70e3 : 20e3);
// encounter with a safe periapsis -> {enc, pe, err}; otherwise how close we pass -> {enc:false, err: big + distance}
function scorePath(np, tb, approach = false) {
  if (!np || !np.length) return null;
  const P = np.find(p => p.body === tb);
  if (P) {
    const pe = O.periR(P.el) - BODIES[tb].R;
    if (pe >= minPe(tb)) return { enc: true, pe, err: Math.abs(pe - wantPe(tb)) };
    return approach ? { enc: false, err: 5e11 + (minPe(tb) - pe) } : null;
  }
  if (!approach) return null;
  const last = np[np.length - 1];
  const t1 = last.end ? last.t1 : last.t0 + Math.min(isFinite(O.period(last.el)) ? O.period(last.el) : 4e7, 4e7);
  const ca = O.closestApproach(np, t => O.bodyAbs(tb, t), np[0].t0, t1);
  return ca ? { enc: false, err: 1e12 + ca.d, d: ca.d } : null;
}
const okPe = (sc, tb) => sc && sc.enc && sc.err < Math.max(80e3, wantPe(tb) * 0.4);
// next departure window for a Hohmann transfer from Terra to a planet
export function launchWindow(UT, tb) {
  const A = BODIES[HOME], B = BODIES[tb], mu = BODIES.sol.mu;
  const rate = B.n - A.n, per = Math.abs(TAU / rate);
  if (!A.e && !B.e) {
    const tH = Math.PI * Math.sqrt(Math.pow((A.a + B.a) / 2, 3) / mu);
    const need = O.wrapPi(Math.PI - B.n * tH);
    const cur = O.wrapPi((B.phase + B.n * UT) - (A.phase + A.n * UT));
    let dt = (need - cur) / rate; dt = ((dt % per) + per) % per;
    return UT + dt;
  }
  // eccentric orbits (Vesper): a half-ellipse from where home is to the far side of the Sun, at the target's orbit there;
  // the window is when the target reaches that point as the transfer does. Found by stepping through a synodic period
  const miss = t => { const p = O.bodyRel(HOME, t), th = Math.atan2(p.y, p.x), r1 = Math.hypot(p.x, p.y), r2 = O.orbitR(tb, th + Math.PI);
    const q = O.bodyRel(tb, t + Math.PI * Math.sqrt(Math.pow((r1 + r2) / 2, 3) / mu)); return O.wrapPi(Math.atan2(q.y, q.x) - th - Math.PI); };
  const n = 720, st = per * 1.25 / n; let t0 = UT, m0 = miss(UT);
  for (let i = 1; i <= n; i++) { const t1 = UT + i * st, m1 = miss(t1);
    if (Math.sign(m1) !== Math.sign(m0) && Math.abs(m1 - m0) < 1) { let lo = t0, hi = t1, ml = m0; for (let k = 0; k < 40; k++) { const md = (lo + hi) / 2, mm = miss(md); if (Math.sign(mm) === Math.sign(ml)) { lo = md; ml = mm; } else hi = md; } return (lo + hi) / 2; }
    t0 = t1; m0 = m1; }
  return UT + per;
}
// the speed past home a transfer to tb needs if it leaves at t (a half-ellipse to the far side, eccentric orbits allowed)
function transferVinf(tb, t) {
  const muS = BODIES.sol.mu, p = O.bodyRel(HOME, t), r1 = Math.hypot(p.x, p.y), r2 = O.orbitR(tb, Math.atan2(p.y, p.x) + Math.PI);
  const vT = Math.sqrt(muS * (2 / r1 - 2 / (r1 + r2))), vA = Math.hypot(p.vx, p.vy);
  return Math.abs(vT - vA);
}
// in a stable orbit around Terra: on to the next part of the profile
function afterOrbit(v, UT, m, tb, planet) {
  const i = orbitInfo(v, UT);
  hooks.event('morbit', v);
  if (planet) { m.step = 'window'; m.windowT = launchWindow(UT, tb) - O.period(i.el) * 0.75; if (m.windowT < UT) m.windowT = UT; }
  else if (tb) { m.step = 'transfer_plan'; m.search = null; }
  else if (m.dest === 'station' || m.dest === 'ark') {
    const st = hooks.station && hooks.station(v.body, v);
    const r1 = vState(v, UT).r;
    if (st && st.mode !== 'landed' && O.periR(st.el) - r1 > 15e3) { m.step = 'phase_wait'; m.windowT = phaseWindow(v, st, UT); m.rStation = O.periR(st.el); m.stId = st.id; }
    else { m.step = 'final'; m.wait = UT + 20; }
  } else if (m.orbitAlt && BODIES[v.body].R + m.orbitAlt - vState(v, UT).r > 12e3) { m.step = 'raise'; m.wait = UT + 6; }
  else { m.step = 'final'; m.wait = UT + 3; }
}
// how far past the orbital entry point a lander travels before touching down (radians), where air carries it on
const LAND_LEAD = { rubra: -0.26, aurelia: -0.12 };
function missionPilot(v, UT) {
  const m = v.mission; if (!m || m.step === 'done' || m.step === 'failed') return;
  if (m.dest === 'sub') return soundingPilot(v, UT);
  const tb = targetBody(m), planet = tb && BODIES[tb].parent === 'sol';
  if ((v.auto === 'circ' || v.auto === 'node') && !v.burning) hooks.event('warp', v);
  switch (m.step) {
    case 'launch':
      // rolled out: wait for LAUNCH, then a short countdown so the camera is on the pad before ignition
      if (gate(v, 'launch')) { v.throttle = 0; return; }
      if (m.t0 == null) m.t0 = UT + 5;          // (a whole five: at 5.2 the count opened on T−6 and beeped twice in a fifth of a second)
      if (UT < m.t0) { v.throttle = 0; return; }
      if (v.mode === 'landed') { v.auto = 'ascent'; m.step = 'ascent'; v.holdUntil = UT + (RAIL && v.body === HOME ? 0.001 : 2.8); hooks.event('ignition', v); }
      return;
    case 'ascent': {
      if (v.auto === 'ascent' && vesselFuel(v) <= 1e-6) return fail(v, 'Ran out of fuel before reaching space');
      if (v.auto) return;
      const i = orbitInfo(v, UT);
      if (!i.stable && v.meco && !i.escape) { m.step = 'insert'; hooks.event('meco', v, null); return; }
      if (!i.stable) return fail(v, 'Could not reach a stable orbit');
      return afterOrbit(v, UT, m, tb, planet);
    }
    // ---- flown by hand: coasting up to the high point, waiting for the insertion burn
    case 'insert': {
      if (v.mode === 'rails' || v.mode === 'flight') {
        const i = orbitInfo(v, UT);
        if (i.stable) return afterOrbit(v, UT, m, tb, planet);
        if (gate(v, 'insert')) return;
        if (startCirc(v, UT, 'ap')) m.step = 'insert_burn'; else return fail(v, 'Could not reach a stable orbit');
      }
      return;
    }
    case 'insert_burn': {
      if (v.auto) return;
      const i = orbitInfo(v, UT);
      if (!i.stable) {
        if ((m.insFix || 0) < 2 && !i.escape && startCirc(v, UT, 'ap')) { m.insFix = (m.insFix || 0) + 1; return; }
        return fail(v, 'Could not reach a stable orbit');
      }
      return afterOrbit(v, UT, m, tb, planet);
    }
    // ---- raise to a higher orbit (or up to the station) with a two-burn transfer
    case 'phase_wait': {
      if (UT < m.windowT - 25) { hooks.event('warp', v); return; }
      m.step = 'raise'; m.wait = m.windowT; return;
    }
    case 'raise': {
      if (UT < (m.wait || 0) - 20 || v.mode !== 'rails') return;
      if (gate(v, 'raise')) return;
      const b = BODIES[v.body], s = vState(v, UT);
      const r2 = m.rStation || b.R + m.orbitAlt;
      const r1 = s.r, aT = (r1 + r2) / 2;
      const dv1 = Math.sqrt(b.mu / r1) * (Math.sqrt(2 * r2 / (r1 + r2)) - 1);
      v.node = { t: Math.max(UT + 3, m.wait || 0), pro: dv1, rad: 0 }; startNodeBurn(v, UT);
      m.tArrive = v.node.t + Math.PI * Math.sqrt(aT * aT * aT / b.mu);
      m.step = 'raise_burn1'; return;
    }
    case 'raise_burn1':
      if (v.auto) return;
      m.step = 'raise_coast'; return;
    case 'raise_coast': {
      if (v.mode !== 'rails') return;
      const tAp = O.timeToAp(v.el, UT);
      if (tAp - UT > 30) { hooks.event('warp', v); return; }
      const b = BODIES[v.body], ra = O.apoR(v.el), va = Math.sqrt(b.mu * (2 / ra - 1 / v.el.a));
      v.node = { t: tAp, pro: Math.sqrt(b.mu / ra) - va, rad: 0 }; startNodeBurn(v, UT);
      m.step = 'raise_burn2'; return;
    }
    case 'raise_burn2': {
      if (v.auto) return;
      const st = m.stId != null && hooks.station && hooks.station(v.body, v);
      if (st && st.mode === 'rails' && v.mode === 'flight') toRails(v, UT);
      if (st && st.mode === 'rails' && v.mode === 'rails') {
        // final approach (compressed): slot in 60 m behind the station on the same orbit
        const s2 = O.stateAt(st.el, UT), sp = Math.hypot(s2.vx, s2.vy);
        // (a little behind and below it, clear of its truss and wings, so the module can be seen flying up to its port)
        const r2 = Math.hypot(s2.x, s2.y), ux = s2.x / r2, uy = s2.y / r2;
        // (a craft already waiting there: this one takes the next place in the queue, further back and a little higher)
        m.qAt = UT; const rk = hooks.dockRank(v), qb = 14 + rk * 70, qd = 34 - rk * 14; v._qb = qb; v._qd = qd; v._qT = UT;
        setOrbitState(v, { x: s2.x - s2.vx / sp * qb - ux * qd, y: s2.y - s2.vy / sp * qb - uy * qd, vx: s2.vx, vy: s2.vy }, UT); m.dockT0 = UT;
        v.heading = Math.atan2(s2.vy, s2.vx);
      }
      m.step = 'final'; m.wait = UT + (m.dest === 'station' || m.dest === 'ark' ? 10 : 3);      // (closing in: 10 s, was 20; the whole dock dragged)
      return;
    }
    case 'window':
      if (UT >= m.windowT) { m.step = 'transfer_plan'; m.search = null; return; }
      hooks.event('warp', v);
      return;
    case 'transfer_plan': case 'correct_plan': {
      if (v.mode !== 'rails') return;
      const correcting = m.step === 'correct_plan';
      if (!correcting && !m.search && gate(v, 'transfer')) return;
      if (!m.search) {
        const el = currentElements(v, UT), per = O.period(el), cand = [];
        if (!correcting) {
          const mu = BODIES[v.body].mu, r0 = O.apoR(el);
          let dv;
          if (planet) {
            const A = BODIES[HOME], B = BODIES[tb], muS = BODIES.sol.mu;
            const vinf = A.e || B.e ? transferVinf(tb, UT) : Math.abs(Math.sqrt(muS / A.a) * (Math.sqrt(2 * B.a / (A.a + B.a)) - 1));
            dv = Math.sqrt(vinf * vinf + 2 * mu / r0) - Math.sqrt(mu / r0);
            for (let k = 0; k < 120; k++) for (const d of [-40, -15, 0, 15, 40, 80]) cand.push({ t: UT + 60 + 2 * per * k / 120, pro: dv + d, rad: 0 });
          } else {
            const r2 = BODIES[tb].a;
            dv = Math.sqrt(mu / r0) * (Math.sqrt(2 * r2 / (r0 + r2)) - 1);
            for (let k = 0; k < 90; k++) for (const d of [-6, 0, 8, 18]) cand.push({ t: UT + 90 + per * k / 90, pro: dv + d, rad: 0 });
          }
        } else {
          const day = 86400, inSol = v.body === 'sol';
          const have = scorePath(ensurePred(v, UT), tb, planet);
          const far = !have || !have.enc;
          const dts = inSol ? [1 * day, 6 * day, 20 * day] : [300, 900, 1800, 3600];
          const span = inSol ? (far ? 150 : 50) : 40, stp = inSol ? (far ? 6 : 2.5) : 2;
          for (const dt of dts) for (let pro = -span; pro <= span; pro += stp) for (const rad of [-24, -8, 0, 8, 24]) cand.push({ t: UT + dt, pro, rad });
        }
        m.search = { cand, i: 0, best: null, t0: UT };
      }
      const S = m.search, wPen = planet ? 4000 : 300;
      // (each candidate is scored from its own burn time: nodePred never reads the clock, so the answer is the same
      // however far the clock moved during the search - the governor holds it anyway)
      for (let n = 0; n < 10 && S.i < S.cand.length; n++, S.i++) {
        const c = S.cand[S.i];
        v.node = { t: c.t, pro: c.pro, rad: c.rad };
        const sc = scorePath(nodePred(v, UT), tb, planet);
        if (sc) { const score = sc.err + (correcting && sc.enc ? Math.hypot(c.pro, c.rad) * wPen : 0); if (!S.best || score < S.best.score) S.best = { ...c, score }; }
      }
      v.node = null;
      if (S.i < S.cand.length) return;
      if (!S.best) {
        if (!correcting && planet && !m.retried) { m.retried = true; m.step = 'window'; m.windowT = UT + O.period(currentElements(v, UT)) * 0.5; m.search = null; return; }
        return fail(v, correcting ? `Could not line up the approach to ${BODIES[tb].name}` : `No transfer to ${BODIES[tb].name} found`);
      }
      // the clock passed the chosen burn (a long catch-up after time away): plan again from here rather than burn late
      if (S.best.t < UT + 15) { m.search = null; if ((m.replans = (m.replans || 0) + 1) <= 3) return; return fail(v, correcting ? `Could not line up the approach to ${BODIES[tb].name}` : `No transfer to ${BODIES[tb].name} found`); }
      v.node = { t: S.best.t, pro: S.best.pro, rad: S.best.rad, body: v.body }; m.search = null; m.replans = 0;
      startNodeBurn(v, UT);
      m.step = correcting ? 'correct_burn' : 'transfer_burn';
      return;
    }
    case 'transfer_burn': case 'correct_burn': {
      if (v.auto) return;
      if (v.body === tb) { m.step = 'coast'; return; }               // already arrived: capture next
      if (vesselFuel(v) <= 1e-6) return fail(v, 'Out of fuel');
      const sc = scorePath(ensurePred(v, UT), tb);
      if (okPe(sc, tb) || (sc && sc.enc && (m.corrections || 0) >= 2)) { m.step = 'coast'; hooks.event('mcoast', v); return; }
      // still leaving Terra on an escape path: wait until we're in solar orbit to correct (much less sensitive)
      if (planet && v.body === HOME && orbitInfo(v, UT).escape) { m.step = 'coast'; hooks.event('mcoast', v); return; }
      m.corrections = (m.corrections || 0) + 1;
      if (m.corrections > 8) return fail(v, `Missed ${BODIES[tb].name}`);
      m.step = 'correct_plan'; m.search = null;
      return;
    }
    case 'coast':
      if (v.body === tb) { if (startCirc(v, UT, 'pe')) m.step = 'capture'; else fail(v, 'Capture failed'); return; }
      const csc = v.mode === 'rails' && !(planet && v.body === HOME) ? scorePath(ensurePred(v, UT), tb) : true;
      if (!csc || (csc !== true && !okPe(csc, tb) && v.body === 'sol' && (m.corrections || 0) < 3)) {
        m.corrections = (m.corrections || 0) + 1;
        if (m.corrections > 8) return fail(v, `Missed ${BODIES[tb].name}`);
        m.step = 'correct_plan'; m.search = null; return;
      }
      hooks.event('warp', v);
      return;
    case 'capture': {
      if (v.auto) return;
      const i = orbitInfo(v, UT);
      if (!i.stable) {
        // captured, but the low point dips into the air or the ground
        // going down anyway: fine with no pad to aim for, but a colony's pad needs a proper orbit first, from which the
        // landing search picks the deorbit time (falling straight out of the capture came down hundreds of km away)
        if (!i.escape && m.dest.endsWith('_surface') && m.site != null && (m.capFix || 0) < 2 && startCirc(v, UT, 'ap')) { m.capFix = (m.capFix || 0) + 1; return; }
        if (!i.escape && m.dest.endsWith('_surface')) { if (m.site != null) v.landSite = m.site; m.step = 'land_coast'; hooks.event('mreturning', v); return; }
        if (!i.escape && (m.capFix || 0) < 2 && startCirc(v, UT, 'ap')) { m.capFix = (m.capFix || 0) + 1; return; }      // raise it at the high point
        return fail(v, 'Capture burn failed');
      }
      hooks.event('morbit', v);
      if (m.dest.endsWith('_surface')) { m.step = 'land'; m.wait = UT + 8; }
      else { m.step = 'final'; m.wait = UT + 3; }
      return;
    }
    // ---- powered landing: deorbit onto a path that meets the ground, then brake and set down
    case 'land': {
      if (UT < m.wait || v.mode !== 'rails') return;
      if (gate(v, 'land')) return;
      const b = BODIES[v.body], s = vState(v, UT), sp = Math.hypot(s.vx, s.vy);
      const rp = b.R * 0.75, want = Math.sqrt(2 * b.mu * rp / (s.r * (s.r + rp)));
      if (m.site == null) { v.node = { t: UT + 3, pro: -(sp - want), rad: 0 }; startNodeBurn(v, UT); m.step = 'land_burn'; return; }
      // a base to come down at: search one orbit for the deorbit time that puts the touchdown on its pad. Everything it
      // depends on is fixed when the search starts (its start time, the braking size), so the answer doesn't depend on
      // how the clock moves while it runs
      if (!m.lsearch) m.lsearch = { i: 0, n: 160, per: O.period(v.el), best: null, t0: UT, dv: -(sp - want) };
      const L = m.lsearch, lead = LAND_LEAD[v.body] || 0;
      for (let k = 0; k < 16 && L.i < L.n; k++, L.i++) {
        const t = L.t0 + 20 + L.per * L.i / L.n;
        v.node = { t, pro: L.dv, rad: 0 };
        const np = nodePred(v, UT), P = np && np[0];
        if (!P || P.end !== 'hit') continue;
        const s1 = O.stateAt(P.el, P.t1), ang = Math.atan2(s1.y, s1.x) - O.rotAngle(v.body, P.t1) + lead;
        const err = Math.abs(O.wrapPi(ang - m.site));
        if (!L.best || err < L.best.err) L.best = { t, err };
      }
      v.node = null;
      if (L.i < L.n) return;
      if (L.best && L.best.t < UT + 10) { m.lsearch = null; return; }       // the clock passed the chosen time: search again from here
      v.node = { t: L.best ? L.best.t : UT + 3, pro: L.best ? L.dv : -(sp - want), rad: 0 }; m.lsearch = null;
      v.landSite = m.site;
      startNodeBurn(v, UT); m.step = 'land_burn';
      return;
    }
    case 'land_burn':
      if (v.auto) return;
      deorbitNow(v, UT); m.step = 'land_coast'; hooks.event('mreturning', v);
      return;
    case 'land_coast':
      // airless: if the deorbit burn left us flying high above the ground, coast on rails to the descent window (lighting
      // the landing engine up here would chase the pad from thousands of km away)
      if (v.mode === 'flight' && !BODIES[v.body].atm && altitude(v, UT) > 15000 && m.landT == null) { toRails(v, UT); return; }
      if (v.mode === 'rails' && !BODIES[v.body].atm) {
        // airless: light the engine early enough to kill the orbital speed before the ground
        if (m.landT == null) {
          ensurePred(v, UT);
          const P = v.pred && v.pred[0], b = BODIES[v.body];
          if (P && P.end === 'hit') { const sp = Math.sqrt(b.mu * (2 / b.hitR - 1 / P.el.a)); m.landT = P.t1 - sp / 9 - 10; }
        }
        if (m.landT != null && UT >= m.landT) { toFlight(v, UT); m.step = 'land_descent'; v.landing = 'powered'; hooks.event('mdescent', v); return; }
      }
      if (v.mode === 'flight') { m.step = 'land_descent'; if (!BODIES[v.body].atm) v.landing = 'powered'; hooks.event('mdescent', v); return; }
      hooks.event('warp', v);
      return;
    case 'land_descent': {
      v.auto = null;
      if (!v.landing) {
        // aerobraking: fall engines-first and let the air slow us, then light up for the landing
        v.sas = 'retro'; v.throttle = 0;
        const alt = altitude(v, UT);
        if (alt < 7000 || surfaceSpeed(v, UT) < 250) v.landing = 'powered';
        return;
      }
      v.sas = 'cmd';
      return;
    }
    case 'final':
      if (m.qAt == null) m.qAt = UT;                 // (its place in the queue at the station: when it got here)
      // a module for an orbital base (the Jovus Refinery, the Aurelia Skyhook) closes in on the base itself, as one for the
      // station does, instead of being added from wherever its capture orbit left it (compressed: it slots in behind)
      if (m.dest.endsWith('_base') && m.stId == null && v.mode === 'rails') {
        const bs = hooks.station && hooks.station(v.body, v);
        if (bs && bs !== v && bs.mode === 'rails' && bs.el) {
          m.stId = bs.id; m.qAt = UT; const rk = hooks.dockRank(v), qb = 14 + rk * 70, qd = 46 - rk * 14;      // (well below: clear of its hab ring) v._qb = qb; v._qd = qd; v._qT = UT;
          const s2 = O.stateAt(bs.el, UT), sp = Math.hypot(s2.vx, s2.vy), r2 = Math.hypot(s2.x, s2.y);
          setOrbitState(v, { x: s2.x - s2.vx / sp * qb - s2.x / r2 * qd, y: s2.y - s2.vy / sp * qb - s2.y / r2 * qd, vx: s2.vx, vy: s2.vy }, UT);
          v.heading = Math.atan2(s2.vy, s2.vx); m.dockT0 = UT; m.wait = Math.max(m.wait || 0, UT + 10);
        }
      }
      if (m.dockT0 != null && m.stId != null && v.mode === 'rails') {
        // close the last few metres to the docking port
        const st = hooks.station && hooks.station(v.body, v);
        if (st && st.mode === 'rails') {
          // station-keeping a little behind and below it (the module flies itself the rest of the way)
          // its place in the queue: only the first in line closes in and delivers; the others hold well clear, and each
          // eases forward into the next place when the one ahead has docked (never through it)
          const rk = hooks.dockRank(v), tb = 14 + rk * 70, td = (m.dest.endsWith('_base') ? 46 : 34) - rk * 14;
          if (v._qb == null) { v._qb = tb; v._qd = td; v._qT = UT; }
          const qk = Math.min(1, Math.max(0, UT - v._qT) * 0.25); v._qT = UT; v._qb += (tb - v._qb) * qk; v._qd += (td - v._qd) * qk;
          if (rk > 0) { m.dockT0 = UT; m.wait = Math.max(m.wait, UT + 20); }
          const f = Math.min(1, (UT - m.dockT0) / Math.max(1, m.wait - m.dockT0)), back = v._qb - 4 * f, down = v._qd - 6 * f;
          const s2 = O.stateAt(st.el, UT), sp = Math.hypot(s2.vx, s2.vy), r2 = Math.hypot(s2.x, s2.y);
          setOrbitState(v, { x: s2.x - s2.vx / sp * back - s2.x / r2 * down, y: s2.y - s2.vy / sp * back - s2.y / r2 * down, vx: s2.vx, vy: s2.vy }, UT);
          v.heading = Math.atan2(s2.vy, s2.vx);
        }
      }
      if (UT < m.wait) return;
      // the delivery, in real time and unhurried: the stage settles its attitude on its thrusters, the fairing splits
      // and the halves drift away, a pause, then the release (springs for a satellite; a module flies itself over)
      if (!m.seq) { m.seq = { t0: UT }; v.gentle = true; hooks.event('seq', v); }
      { const e = UT - m.seq.t0;
        if (e >= 3 && v.fairing) { v.fairing = false; hooks.event('fairingOpen', v); hooks.sound('fairing', v); }
        if (e < 8) return; }       // (a module waits until the fairing halves are well clear of its path)
      if (gate(v, m.dest === 'station' || m.dest === 'ark' ? 'dock' : m.dest.endsWith('_base') ? 'base' : 'deploy')) return;
      m.step = 'done';
      hooks.event(m.dest === 'station' || m.dest === 'ark' ? 'mdock' : m.dest.endsWith('_surface') ? 'mland' : m.dest.endsWith('_base') ? 'mbase' : 'mdeploy', v);
      return;
    // ---- after the payload is delivered, the spent stage clears the orbit
    case 'return': {
      if (v.mode !== 'rails' || UT < (m.wait || 0)) return;
      if (gate(v, 'deorbit')) return;
      // turn round on the thrusters first (slowly), then plan the burn
      if (v.gentle) {
        const s0 = vState(v, UT), retro = Math.atan2(-s0.vy, -s0.vx);
        v.sas = 'retro';
        if (Math.abs(O.wrapPi(retro - v.heading)) > 0.06) return;
        v.gentle = false;
      }
      const s = vState(v, UT), b = BODIES[v.body], sp = Math.hypot(s.vx, s.vy);
      const rp = b.atm ? b.R + b.atm.h * 0.3 : b.R * 0.6;            // aim the low point deep into the air (or the ground)
      const want = Math.sqrt(2 * b.mu * rp / (s.r * (s.r + rp)));
      const dv = Math.max(5, sp - want);
      v.node = { t: UT + 2.5, pro: -dv, rad: 0 };
      startNodeBurn(v, UT); m.step = 'return_burn';
      return;
    }
    case 'return_burn': {
      if (v.auto) return;
      deorbitNow(v, UT);
      m.step = 'return_coast';
      hooks.event('mreturning', v);
      return;
    }
    case 'return_coast':
      if (v.mode === 'flight') { m.step = 'reentry'; hooks.event('mreentry', v); return; }
      hooks.event('warp', v);
      return;
    case 'reentry': {
      if (v.mode !== 'flight') return;
      const b = BODIES[v.body], s = vState(v, UT), alt = s.r - b.R;
      v.sas = 'retro'; v.throttle = 0; v.auto = null;
      if (!b.atm) return;                                           // falls to the surface (impact handled by physics)
      if (!v.recover) {
        if (alt < b.atm.h * 0.45) { m.step = 'done'; hooks.event('mreturn', v, 'burnup'); }
        return;
      }
      // propulsive landing: fall engines-first, light the engine low down
      const w = O.omega(v.body), svx = s.vx + w * s.y, svy = s.vy - w * s.x;
      const vd = -(svx * s.x + svy * s.y) / s.r;
      if (!v.landing && alt < Math.max(400, vd * vd / (2 * 2.6 * b.g))) { v.landing = true; hooks.event('mlandingburn', v); }
      return;
    }
  }
}
// when to start the transfer up to a station so both arrive at the same point
function phaseWindow(v, st, UT) {
  const b = BODIES[v.body], s1 = vState(v, UT), s2 = O.stateAt(st.el, UT);
  const r1 = s1.r, r2 = O.periR(st.el), aT = (r1 + r2) / 2;
  const n1 = Math.sqrt(b.mu / (r1 * r1 * r1)), n2 = Math.sqrt(b.mu / (r2 * r2 * r2));
  const tH = Math.PI * Math.sqrt(aT * aT * aT / b.mu);
  const need = O.wrapPi(Math.PI - n2 * tH);                           // station lead angle at the burn
  const phi = Math.atan2(s2.y, s2.x) - Math.atan2(s1.y, s1.x);
  let t = (((phi - need) % O.TAU) + O.TAU) % O.TAU / (n1 - n2);
  if (t < 60) t += O.TAU / (n1 - n2);
  return UT + t;
}
// make sure a spent stage's orbit dips into the air (or the ground), even if the burn came up short
export function deorbitNow(v, UT) {
  if (v.mode !== 'rails') return;
  const b = BODIES[v.body];
  if (O.periR(v.el) < b.hitR - 1000 && v.el.e < 1) return;
  const s = O.stateAt(v.el, UT), rp = b.atm ? b.R + b.atm.h * 0.3 : b.R * 0.6;
  const sp = Math.hypot(s.vx, s.vy), want = Math.sqrt(2 * b.mu * rp / (s.r * (s.r + rp))), k = Math.min(1, want / sp);
  setOrbitState(v, { x: s.x, y: s.y, vx: s.vx * k, vy: s.vy * k }, UT);
}
function soundingPilot(v, UT) {
  const m = v.mission;
  v.sas = 'pitch'; v.pitch = 0;
  if (v.mode === 'landed' && m.step === 'launch') {
    if (gate(v, 'launch')) { v.throttle = 0; return; }
    if (m.t0 == null) m.t0 = UT + 5;          // (a whole five: at 5.2 the count opened on T−6 and beeped twice in a fifth of a second)
    v.throttle = UT < m.t0 ? 0 : 1;
    if (v.throttle && !v.holdUntil) { v.holdUntil = UT + (RAIL && v.body === HOME ? 0.001 : 1.8); hooks.event('ignition', v); }
    return;
  }
  if (v.mode === 'landed') return;
  m.step = 'up';
  const s = vState(v, UT), alt = s.r - BODIES[v.body].R, vr = (s.x * s.vx + s.y * s.vy) / s.r;
  const st = activeStage(v, 0);
  // a climb you can watch: hold about 2.7 g instead of the motor's full kick
  const acc = st.F / massOf(v.parts);
  if (st.fuel <= 1e-6) { autoStage(v); v.throttle = 0; } else v.throttle = acc > 0 ? Math.min(1, 2.7 * G0 / acc) : 1;
  if (!m.space && alt > 70e3) { m.space = true; hooks.event('msounding', v); }
  if (vr < 0 && alt < 25e3 && (m.space || st.fuel <= 1e-6)) { m.step = 'done'; hooks.event('mrecover', v); }
}

// ---------------------------------------------------------------- background burns
// A ship you are not watching does its planned burns as one instant kick at the burn's moment, on rails, using the
// propellant that burn would use (staging as needed). The flight you ARE watching never has to drop out of time warp
// or stutter because something elsewhere needs to fire its engines.
function spendDvAmt(v, dv) {
  let left = dv, guard = 0;
  while (left > 1e-3 && guard++ < 8) {
    const st = activeStage(v, 0); if (!(st.isp > 0) || st.fuel <= 1e-6) { if (!st.last && stage(v)) continue; break; }
    const m = massOf(v.parts), ve = st.isp * G0, need = m * (1 - Math.exp(-left / ve));
    if (need <= st.fuel) { drainStage(v, need); left = 0; break; }
    left -= ve * Math.log(m / (m - st.fuel)); drainStage(v, st.fuel);
    if (st.last || !stage(v)) break;
  }
  return dv - Math.max(0, left);                 // what was actually delivered
}
export function impulseBurn(v, UT) {
  if (v.mode !== 'rails' || !v.el) return false;
  const b = BODIES[v.body];
  if (v.auto === 'node' && v.node) {
    if (v.node.body && v.node.body !== v.body) { finishNode(v, UT, false, true); return true; }
    const t = Math.max(UT, v.node.t), s = O.stateAt(v.el, t), sp = Math.hypot(s.vx, s.vy), r = Math.hypot(s.x, s.y);
    const want = Math.hypot(v.node.pro, v.node.rad), got = spendDvAmt(v, want), f = want > 0 ? got / want : 0;
    const pro = v.node.pro * f, rad = v.node.rad * f;
    const st = { x: s.x, y: s.y, vx: s.vx + s.vx / sp * pro + s.x / r * rad, vy: s.vy + s.vy / sp * pro + s.y / r * rad };
    v.el = O.toElements(b.mu, st.x, st.y, st.vx, st.vy, t); v.pred = null; v.ver++;
    finishNode(v, t, f > 0.98, true);
    if (f <= 0.98) hooks.toast(`${v.name} ran out of fuel during its burn`);
    return true;
  }
  if (v.auto === 'circ' && v.circ && !v.circ.capture) {
    const t = Math.max(UT, v.circ.t), s = O.stateAt(v.el, t), r = Math.hypot(s.x, s.y);
    const dir = (s.x * s.vy - s.y * s.vx) >= 0 ? 1 : -1, hx = -s.y / r * dir, hy = s.x / r * dir, vc = Math.sqrt(b.mu / r);
    const nvx = hx * vc, nvy = hy * vc, want = Math.hypot(nvx - s.vx, nvy - s.vy), got = spendDvAmt(v, want), f = want > 0 ? got / want : 1;
    const st = { x: s.x, y: s.y, vx: s.vx + (nvx - s.vx) * f, vy: s.vy + (nvy - s.vy) * f };
    v.el = O.toElements(b.mu, st.x, st.y, st.vx, st.vy, t); v.pred = null; v.ver++;
    v.throttle = 0; v.auto = null; v.burning = false; v.circ = null; v.sas = 'pro'; v.circHeading = null;
    return true;
  }
  return false;
}
