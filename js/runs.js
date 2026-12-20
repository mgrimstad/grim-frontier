// Flight paths for the automated cargo runs (freighters and Launch Complex lifters).
// A run is timed on the wall clock (so it works while the app is closed), but while you watch it flies a real
// flight plan: lift-off, a parking orbit, an escape spiral out of the sphere of influence, a transfer arc, a capture
// spiral, and a rendezvous with the station (or a powered descent to the pad). Every point is built from the
// bodies' positions at the current game time, so the path always joins the planets where they are now.
import { BODIES, HOME, LAUNCH_SITE } from './data.js';
import * as O from './orbit.js';

const TAU = Math.PI * 2;
const ez = u => u * u * (3 - 2 * u);
const cl = u => Math.max(0, Math.min(1, u));
const wrap2 = a => { a %= TAU; return a <= 0 ? a + TAU : a; };     // (0, 2π]: always prograde

// the frame both ends share: Terra for Selene, the Sun between planets
function common(a, b) {
  const up = x => { const l = []; for (let c = x; c; c = BODIES[c].parent) l.push(c); return l; };
  const A = up(a), B = up(b);
  return A.find(x => B.includes(x)) || 'sol';
}
const parkR = body => BODIES[body].R * (BODIES[body].atm ? 1.18 : 1.25);
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const polar = (r, a) => ({ x: r * Math.cos(a), y: r * Math.sin(a) });

// end = { body, kind: 'surface' | 'orbit', pos?: absolute position of a station / orbital base / the Ark }
// Returns the plan for one leg: a list of segments in leg-fraction time, each a function u → absolute position.
function legPlan(from, to, UT, ascentFrac) {
  const segs = [], same = from.body === to.body;
  const C = same ? from.body : common(from.body, to.body);
  const oB = O.bodyAbs(from.body, UT), dB = O.bodyAbs(to.body, UT), cB = O.bodyAbs(C, UT);
  const rp0 = parkR(from.body), rp1 = parkR(to.body);
  // where the leg starts: on the surface below the parking orbit, or at the orbital base itself
  // (a run from a colony lifts off from the colony's own pad, not some other point on the world)
  const a0 = from.pos ? Math.atan2(from.pos.y - oB.y, from.pos.x - oB.x) : from.ang != null ? from.ang : Math.atan2(cB.y - oB.y, cB.x - oB.x) + 2.2;
  const r0s = from.pos ? Math.hypot(from.pos.x - oB.x, from.pos.y - oB.y) : BODIES[from.body].R;
  const A = from.kind === 'surface' ? Math.max(0.04, ascentFrac) : 0.03;
  const L = to.kind === 'surface' ? Math.max(0.04, ascentFrac) : 0.06;
  let t = 0;
  const seg = (dur, label, burn, f) => { segs.push({ t0: t, t1: t + dur, label, burn, f }); t += dur; };
  // 1. lift-off (or undock): up and over into the parking orbit
  const aUp = a0 + 0.9;
  seg(A, from.kind === 'surface' ? 'Lift-off' : 'Undocking', 1, u => add(oB, polar(r0s + (rp0 - r0s) * ez(u), a0 + (aUp - a0) * u)));
  // 2. a lap and a half in the parking orbit, waiting for the window
  const aPark = aUp + TAU * 1.5;
  seg(0.08, 'Parking orbit', 0, u => add(oB, polar(rp0, aUp + (aPark - aUp) * u)));
  if (same) {
    // a transfer inside one sphere of influence (up to the Ark, or down to the pad): an arc to the target's orbit
    const tp = to.pos || add(dB, polar(rp1, aPark + Math.PI));
    const r1 = Math.hypot(tp.x - dB.x, tp.y - dB.y), a1 = aPark + wrap2(Math.atan2(tp.y - dB.y, tp.x - dB.x) - aPark);
    const cruise = 1 - t - L - 0.04;
    seg(cruise, 'Transfer orbit', 0, u => add(oB, polar(rp0 + (r1 - rp0) * (1 - Math.cos(Math.PI * u)) / 2, aPark + (a1 - aPark) * u)));
    const pEnd = add(oB, polar(r1, a1));
    seg(0.04, 'Matching orbit', 1, u => ({ x: pEnd.x + (tp.x - pEnd.x) * ez(u), y: pEnd.y + (tp.y - pEnd.y) * ez(u) }));
  } else {
    // 3. escape spiral out to the edge of the sphere of influence
    // (a run between a moon and its own planet stays well inside the moon's orbit at the planet's end: Selene to Terra
    // used to swing out to the edge of Terra's whole sphere, three times as far as Selene, and loop back in)
    const moonR = O.bodyAbs(from.body, UT), apart = Math.hypot(moonR.x - dB.x, moonR.y - dB.y);
    const soiOf = (b, other) => Math.min(BODIES[b].soi, 60 * BODIES[b].R, b === C ? apart * 0.45 : Infinity) * 0.9;
    const soi0 = soiOf(from.body), aEsc = aPark + Math.PI * 1.2;
    seg(0.09, `Escaping ${BODIES[from.body].name}`, 1, u => add(oB, polar(rp0 + (soi0 - rp0) * u * u, aPark + (aEsc - aPark) * u)));
    // 5. (built first, so the transfer arc knows where to aim) capture spiral in from the edge of the target's sphere
    const soi1 = soiOf(to.body);
    const aCapEnd = to.pos ? Math.atan2(to.pos.y - dB.y, to.pos.x - dB.x) : Math.atan2(cB.y - dB.y, cB.x - dB.x) + 2.2;
    const aCap = aCapEnd - Math.PI * 1.2;
    // 4. the transfer arc between the two spheres, in the shared frame (a Hohmann-like half ellipse)
    const p0 = add(oB, polar(soi0, aEsc)), p1 = add(dB, polar(soi1, aCap));
    const q0 = { x: p0.x - cB.x, y: p0.y - cB.y }, q1 = { x: p1.x - cB.x, y: p1.y - cB.y };
    const R0 = Math.hypot(q0.x, q0.y), R1 = Math.hypot(q1.x, q1.y), th0 = Math.atan2(q0.y, q0.x);
    let dth = wrap2(Math.atan2(q1.y, q1.x) - th0); if (dth < 0.9) dth += TAU;
    const cruise = 1 - t - 0.09 - L - 0.05;
    seg(cruise, 'Transfer orbit', 0, u => {
      const w = u + Math.sin(TAU * u) * (R1 > R0 ? -0.06 : 0.06);    // quicker near the Sun, slower far out
      return add(cB, polar(R0 + (R1 - R0) * (1 - Math.cos(Math.PI * u)) / 2, th0 + dth * w));
    });
    seg(0.09, `Capture at ${BODIES[to.body].name}`, -1, u => add(dB, polar(soi1 + (rp1 - soi1) * (1 - (1 - u) * (1 - u)), aCap + (aCapEnd - aCap) * u)));
    const pCap = add(dB, polar(rp1, aCapEnd));
    const tp = to.pos || pCap;
    seg(0.05, to.pos ? 'Rendezvous' : 'Deorbit', to.pos ? 1 : -1, u => ({ x: pCap.x + (tp.x - pCap.x) * ez(u), y: pCap.y + (tp.y - pCap.y) * ez(u) }));
  }
  // 6. the last part: docking (a short creep) or a powered descent to the pad below
  const pLast = segs[segs.length - 1].f(1), aL = Math.atan2(pLast.y - dB.y, pLast.x - dB.x), rL = Math.hypot(pLast.x - dB.x, pLast.y - dB.y);
  // (and lands on the colony's pad: the descent sweeps round to it)
  const aLand = to.ang != null ? aL + (((to.ang - aL) % TAU) + TAU) % TAU : aL + 0.6;
  if (to.kind === 'surface') seg(1 - t, 'Landing', -1, u => add(dB, polar(rL + (BODIES[to.body].R - rL) * ez(u), aL + (aLand - aL) * u)));
  else seg(1 - t, 'Docking', 0, () => pLast);
  return { segs, C };
}

// home end of a run: the station for freighters, the pad for Launch Complex lifters, the Ark for Ark supply
function ends(run, ctx) {
  const UT = ctx.UT;
  const cb = run.world ? ctx.base(run.world) : null;
  const colony = run.world ? (cb ? { body: run.world, kind: cb.orbit ? 'orbit' : 'surface', pos: cb.orbit ? cb.pos : null, ang: cb.ang } : { body: run.world, kind: 'surface' }) : null;
  const pad = { body: HOME, kind: 'surface', ang: ctx.pad ? ctx.pad() : O.rotAngle(HOME, UT) + LAUNCH_SITE };
  if (run.kind === 'ark') { const a = ctx.ark(); return { out: [pad, { body: HOME, kind: 'orbit', pos: a }] }; }
  if (run.kind === 'fetch') return { out: [pad, colony] };
  // freighter: colony → station → colony
  const st = ctx.station();
  return { out: [colony, st ? { body: HOME, kind: 'orbit', pos: st } : { body: HOME, kind: 'orbit', pos: O.bodyAbs(HOME, UT) }] };
}

// where a run is right now, and its whole current leg as a path to draw.
// ph is St.runPhase(run): { ph, e, D, A, dock }
export function runState(run, ph, ctx) {
  if (!run.t1 || !ph) return null;
  const { out } = ends(run, ctx), [a, b] = out;
  if (!a || !b) return null;
  const legT = ph.D / 2 - ph.dock;
  const outbound = ph.e < ph.D / 2;
  if (ph.e >= legT && ph.e <= ph.D / 2 + ph.dock) {
    // docked (or on the ground) at the far end, loading or unloading
    const p = b.pos || O.bodyAbs(b.body, ctx.UT);
    return { pos: { x: p.x, y: p.y }, label: run.kind === 'ark' ? 'Docked at the Ark' : run.kind === 'fetch' ? `Loading at ${BODIES[b.body].name}` : 'Docked at the station', burn: 0, path: null, body: b.body, u: 0, view: BODIES[b.body].R * 2.6 };
  }
  const [from, to] = outbound ? [a, b] : [b, a];
  const u = cl(outbound ? ph.e / legT : (ph.e - ph.D / 2 - ph.dock) / legT);
  const plan = legPlan(from, to, ctx.UT, ph.A / legT);
  const s = plan.segs.find(x => u <= x.t1) || plan.segs[plan.segs.length - 1];
  const su = cl((u - s.t0) / Math.max(1e-9, s.t1 - s.t0));
  const pos = s.f(su), d = 1e-3, p2 = s.f(Math.min(1, su + d)), p1 = su + d > 1 ? s.f(su - d) : pos;
  const head = Math.atan2(p2.y - p1.y, p2.x - p1.x);
  // the path: sampled once per segment at a resolution that keeps the spirals round
  const path = [];
  for (const x of plan.segs) { const n = x.label === 'Transfer orbit' ? 90 : 40; for (let i = 0; i <= n; i++) path.push(x.f(i / n)); }
  // how far out the camera should sit to frame this part of the flight
  const near = s.label === 'Transfer orbit' ? null : (s.t0 < 0.5 ? from.body : to.body);
  // and where it should look: near a planet the planet stays put in the middle and the craft goes round it (the
  // camera riding on the craft swung the whole planet round the screen every lap: "circular movement"); it hands
  // over to riding along with the craft through the escape spiral, and back through the capture
  let view, center = pos;
  if (near) {
    const B = O.bodyAbs(near, ctx.UT), d = Math.hypot(pos.x - B.x, pos.y - B.y);
    const w = s.label.startsWith('Escaping') ? su * su : s.label.startsWith('Capture') ? (1 - su) * (1 - su) : 0;
    view = Math.max(BODIES[near].R * 2.4, d * 2.4) * (1 - w) + Math.max(BODIES[near].R * 2.2, d * 1.8) * w;
    center = { x: B.x + (pos.x - B.x) * w, y: B.y + (pos.y - B.y) * w };
  }
  else { const A0 = O.bodyAbs(from.body, ctx.UT), B1 = O.bodyAbs(to.body, ctx.UT); view = Math.hypot(A0.x - B1.x, A0.y - B1.y) * 0.75; }
  return { pos, head, label: s.label, burn: s.burn, path, body: near || plan.C, u, view, center, from: from.body, to: to.body };
}
