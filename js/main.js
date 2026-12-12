// Grim Frontier — boot, main loop, camera, touch input.
import { BODIES, HOME } from './data.js';
import * as O from './orbit.js';
import * as V from './vessel.js';
import * as St from './state.js';
import { G } from './state.js';
import { App } from './app.js';
import * as Rn from './render.js';
import * as UI from './ui.js';
import { sfx, engine, audio, initAudio } from './audio.js';

const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');

// ---------------------------------------------------------------- boot
G.S = St.load();
audio.enabled = G.S.settings.sound;
St.recalc();

V.hooks.toast = m => UI.toast(m);
V.hooks.sound = n => sfx[n] && sfx[n]();
V.hooks.event = (e, v, x) => {
  const S = G.S, isActive = v.id === S.active;
  if (e === 'crash') {
    sfx.boom(); UI.buzz(250);
    UI.toast(`${v.name} crashed into ${BODIES[v.body].name} at ${Math.round(x)} m/s`, 'bad');
    St.removeVessel(v); UI.invalidatePanel(); St.save();
  } else if (e === 'landed') {
    S.stats.landings++;
    if (isActive) UI.toast(`${v.name} touched down on ${BODIES[v.body].name}`, 'good');
    UI.invalidatePanel();
  } else if (e === 'soi') {
    S.stats.soi[x] = true;
    if (isActive) { UI.toast(x === 'sol' ? `Left ${BODIES[HOME].name}'s sphere of influence` : `Entered ${BODIES[x].name}'s sphere of influence`, 'good'); }
  } else if (e === 'liftoff') { if (isActive) UI.toast('Liftoff!'); }
  else if (e === 'meco') {
    if (isActive) { UI.toast(`Engine cutoff · ascent accuracy ${x}%`, 'good'); UI.setCamMode('map'); }
  } else if (e === 'flameout') {
    if (isActive) UI.toast(`Out of fuel · accuracy ${x}%`, 'bad');
  } else if (e === 'staged') {
    if (isActive) { UI.toast('Stage separation'); UI.buzz(40); }
  }
  else if (e === 'warp') {
    if (isActive && App.warpTo == null) { const t = V.nextEventTime(v, S.ut); if (isFinite(t) && t - S.ut > 8) App.warpTo = t; }
    return;
  } else if (e === 'morbit') {
    if (isActive) { UI.toast(`Orbit reached around ${BODIES[v.body].name}`, 'good'); UI.setCamMode('map'); }
  } else if (e === 'mcoast') { if (isActive) UI.setCamMode('map'); }
  else if (e === 'mdeploy') UI.finishMission(v, 'deploy');
  else if (e === 'mdock') UI.finishMission(v, 'dock');
  else if (e === 'mland') UI.finishMission(v, 'land');
  else if (e === 'msounding') UI.finishMission(v, 'sounding');
  else if (e === 'mrecover') UI.finishMission(v, 'recover');
  else if (e === 'mfailed') { UI.toast(`Mission failed: ${x}`, 'bad'); UI.invalidatePanel(); }
  else if (e === 'longburn') { if (isActive && S.warp < 2) S.warp = 2; }
};

function resize() {
  const r = cv.getBoundingClientRect();
  App.dpr = Math.min(window.devicePixelRatio || 1, 2);
  App.W = Math.max(1, r.width); App.H = Math.max(1, r.height);
  cv.width = Math.round(App.W * App.dpr); cv.height = Math.round(App.H * App.dpr);
}
window.addEventListener('resize', () => { resize(); UI.invalidatePanel(); });
// the canvas area changes height when the bottom panel changes: keep the backing store in sync (no stretching)
if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(cv);

// tabs, HUD buttons
for (const b of document.querySelectorAll('#tabs button')) b.addEventListener('click', () => { initAudio(); sfx.click(); UI.setTab(b.dataset.tab); });
$('btn-menu').addEventListener('click', UI.openMenu);
$('hud-name').addEventListener('click', UI.openVessels);
$('hud-warp-up').addEventListener('click', () => { const S = G.S; App.warpTo = null; if (S.warp < St.WARPS.length - 1) S.warp++; sfx.click(); });
$('hud-warp-dn').addEventListener('click', () => { const S = G.S; App.warpTo = null; if (S.warp > 0) S.warp--; sfx.click(); });
$('hud-cam').addEventListener('click', () => {
  const v = St.active();
  if (App.cam.mode === 'close' || !v) UI.setCamMode('map'); else { UI.setCamMode('close'); App.cam.closeMul = 1; }
  sfx.click();
});
$('hud-sys').addEventListener('click', () => { UI.focusBody('sol'); sfx.click(); });
$('hud-focus').addEventListener('click', () => {
  const v = St.active();
  if (v) { App.cam.focus = { type: 'vessel', id: v.id }; App.cam.off = { x: 0, y: 0 }; UI.setCamMode('map'); }
  else UI.focusBody(HOME);
  sfx.click();
});
$('goalbar').addEventListener('click', () => UI.setTab('goals'));

// ---------------------------------------------------------------- input on the canvas
const ptrs = new Map();
let down = null, pinchD = 0, lastTap = 0;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) down = { x: e.clientX, y: e.clientY, moved: false, scroll: App.baseScroll };
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinchD = Math.hypot(a.x - b.x, a.y - b.y); if (down) down.moved = true; }
});
cv.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  const prev = ptrs.get(e.pointerId);
  const cur = { x: e.clientX, y: e.clientY };
  ptrs.set(e.pointerId, cur);
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchD > 0) zoomBy(d / pinchD);
    pinchD = d; return;
  }
  if (!down) return;
  if (Math.hypot(cur.x - down.x, cur.y - down.y) > 8) down.moved = true;
  if (!down.moved) return;
  if (App.tab === 'base') App.baseScroll = clampScroll(down.scroll - (cur.x - down.x));
  else if (App.tab === 'flight' && App.cam.mode === 'map') {
    const r = cv.getBoundingClientRect();
    const [x1, y1] = Rn.s2w(prev.x - r.left, prev.y - r.top), [x2, y2] = Rn.s2w(cur.x - r.left, cur.y - r.top);
    App.cam.off.x += x1 - x2; App.cam.off.y += y1 - y2;
  }
});
const endPtr = e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinchD = 0;
  if (ptrs.size === 0 && down && !down.moved) {
    const r = cv.getBoundingClientRect();
    tap(e.clientX - r.left, e.clientY - r.top);
  }
  if (ptrs.size === 0) down = null;
};
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
function zoomBy(f) {
  if (App.tab !== 'flight') return;
  const c = App.cam;
  if (c.mode === 'close') {
    c.closeMul = Math.min(20, Math.max(0.02, c.closeMul * f));
    if (c.closeMul < 0.03) { UI.setCamMode('map'); }
  } else {
    c.zoom = Math.min(50, Math.max(1e-10, c.zoom * f));
    c.scale = c.zoom;
  }
}
function clampScroll(s) { return Math.max(0, Math.min(Rn.baseSlotX(9) + 80 - App.W, s)); }
function tap(x, y) {
  initAudio();
  const now = performance.now(), dbl = now - lastTap < 300; lastTap = now;
  if (App.tab === 'base') {
    const h = (App.baseHits || []).find(h => x >= h.x0 && x <= h.x1);
    App.baseSel = h && h.i !== App.baseSel ? h.i : -1;
    sfx.click(); UI.buzz(6); return;
  }
  if (App.tab !== 'flight') return;
  const S = G.S;
  if (dbl && St.active()) { App.cam.focus = { type: 'vessel', id: S.active }; App.cam.off = { x: 0, y: 0 }; return; }
  let best = null, bd = 1e9;
  for (const h of App.hits) {
    const d = Math.hypot(h.sx - x, h.sy - y);
    const pri = h.type === 'vessel' ? 0 : 6;          // prefer vessels when overlapping
    if (d < h.r + 10 && d + pri < bd) { bd = d + pri; best = h; }
  }
  if (!best) return;
  sfx.click();
  if (best.type === 'body') {
    const f = App.cam.focus;
    if (App.cam.mode === 'map' && f && f.type === 'body' && f.id === best.id) UI.bodyCard(best.id);
    else UI.focusBody(best.id);
    return;
  }
  const v = St.byId(best.id); if (!v) return;
  if (v.id === S.active) return;
  const cur = St.active();
  const btns = [{ label: 'Close', cls: 'ghost' }];
  if (cur && cur.kind === 'ship') btns.unshift({ label: 'Set as target', cls: 'ghost', fn: () => { S.target = { type: 'vessel', id: v.id }; UI.toast(`Target: ${v.name}`); } });
  btns.unshift({ label: 'Switch to it', fn: () => {
    if (cur && cur.mode === 'flight') { UI.toast('Finish this flight first (get to orbit or land)'); return; }
    S.active = v.id; App.flightMode = 'controls'; App.cam.focus = { type: 'vessel', id: v.id }; App.cam.off = { x: 0, y: 0 }; UI.invalidatePanel();
  } });
  UI.modal(v.name, `${v.kind === 'sat' ? 'Satellite' : v.kind === 'station' ? 'Space station' : 'Rocket'} around ${BODIES[v.body].name}.`, btns);
}

// ---------------------------------------------------------------- camera
function updateCamera(dt) {
  const c = App.cam, v = St.active(), UT = G.S.ut;
  let cx, cy, scale, rot, key;
  if (c.mode === 'close' && v && v.kind === 'ship') {
    const s = V.vState(v, UT), a = V.vAbs(v, UT), up = Math.atan2(s.y, s.x);
    const alt = Math.max(0, s.r - BODIES[v.body].R), hM = Rn.partsHeight(v.parts) || 8;
    const hv = Math.max(hM * 1.4, 14) + alt * 1.15 + Math.pow(Math.min(alt, 120e3) / 80e3, 1.6) * 650e3;
    scale = App.H * 0.42 / hv * c.closeMul;
    rot = Math.PI / 2 - up;
    const lift = Math.min(hM * 0.5, hv * 0.3);
    cx = a.x + Math.cos(up) * lift; cy = a.y + Math.sin(up) * lift;
    key = 'close' + v.id;
    if (alt > 350e3 && !c.autoMap) { c.autoMap = true; UI.setCamMode('map'); }
  } else {
    if (c.mode === 'close') c.mode = 'map';
    // follow the active vessel into a new sphere of influence
    if (v && c.lastBody && v.body !== c.lastBody && c.focus && c.focus.type === 'body' && c.focus.id === c.lastBody) UI.setCamMode('map');
    if (!c.focus) c.focus = v ? { type: 'vessel', id: v.id } : { type: 'body', id: HOME };
    let f = null;
    if (c.focus.type === 'vessel') { const fv = St.byId(c.focus.id); if (fv) f = V.vAbs(fv, UT); else c.focus = { type: 'body', id: HOME }; }
    if (!f) f = O.bodyAbs(c.focus.id, UT);
    cx = f.x + c.off.x; cy = f.y + c.off.y; scale = c.zoom; rot = 0;
    key = c.focus.type + c.focus.id;
  }
  c.lastBody = v ? v.body : null;
  if (c.lastKey !== key && c.lastCx != null) { c.lagX = (c.lastCx - cx); c.lagY = (c.lastCy - cy); }
  c.lastKey = key;
  const k = Math.min(1, dt * 5);
  c.lagX = (c.lagX || 0) * (1 - k); c.lagY = (c.lagY || 0) * (1 - k);
  if (!(c.scale > 0) || !isFinite(c.scale)) c.scale = scale;
  c.scale = Math.exp(Math.log(c.scale) + (Math.log(scale) - Math.log(c.scale)) * k);
  c.rot = c.rot + O.wrapPi(rot - c.rot) * k;
  c.lastCx = cx + c.lagX; c.lastCy = cy + c.lagY;
  Rn.setView(c.lastCx, c.lastCy, c.scale, c.rot, App.W, App.H);
}

// ---------------------------------------------------------------- simulation step
function simulate(realDt) {
  const S = G.S, v = St.active();
  if (v && v.kind === 'ship' && v.mode !== 'docked') V.control(v, S.ut, realDt);
  if (v && v.mode === 'rails' && v.throttle > 0) V.toFlight(v, S.ut);
  const powered = v && v.kind === 'ship' && (v.mode === 'flight' || (v.mode === 'landed' && v.throttle > 0));
  let gameDt = null;
  if (powered) {
    if (S.warp > St.PHYS_WARP_MAX) S.warp = St.PHYS_WARP_MAX;
    App.warpTo = null;
    gameDt = realDt * St.WARPS[S.warp];
    const n = Math.max(1, Math.ceil(gameDt / 0.02)), h = gameDt / n;
    for (let i = 0; i < n; i++) {
      V.physStep(v, h, S.ut); S.ut += h;
      if (!St.byId(v.id) || v.mode !== 'flight') { S.ut += h * (n - i - 1); break; }
      if (i % 5 === 4) V.control(v, S.ut, h * 5);
    }
  } else {
    if (App.warpTo != null) {
      const rem = App.warpTo - S.ut;
      if (rem <= 0.3 || !v) App.warpTo = null;
      else gameDt = Math.min(rem, Math.max(realDt, rem * realDt * 4));
    }
    if (gameDt == null) {
      gameDt = realDt * St.WARPS[S.warp];
      if (v) {
        const te = V.nextEventTime(v, S.ut);
        // stop warping at the event, but never slower than real time
        if (S.ut + gameDt > te) { gameDt = Math.max(realDt, te - S.ut); if (S.warp > 0) S.warp = 0; }
      }
    }
    S.ut += gameDt;
  }
  // coasting above the atmosphere goes back "on rails"
  if (v && St.byId(v.id) && v.mode === 'flight' && v.throttle === 0) {
    const s = V.vState(v, S.ut);
    if (s.r > BODIES[v.body].hitR) V.toRails(v, S.ut);
  }
  for (const x of S.vessels.slice()) {
    if (x.mode === 'rails') {
      const r = V.railsUpdate(x, S.ut, x === v);
      if (r === 'destroyed') { UI.toast(`${x.name} entered the atmosphere of ${BODIES[x.body].name} and was lost`, 'bad'); St.removeVessel(x); }
      if (r === 'flight' && x === v) S.warp = 0;
    } else if (x.mode === 'docked') {
      const st = St.byId(x.dockedTo);
      if (st) { x.el = st.el; x.body = st.body; } else { x.mode = 'rails'; x.pred = null; }
    }
  }
}

// ---------------------------------------------------------------- bookkeeping
let slow = 0, approachT = 0;
function bookkeeping(dt) {
  const S = G.S;
  slow += dt;
  if (slow < 0.25) return;
  slow = 0;
  for (const v of S.vessels) {
    if (v.kind !== 'ship') continue;
    if (v.body === HOME && v.maxAlt) S.stats.maxAlt = Math.max(S.stats.maxAlt, v.maxAlt);
    if (v.mode === 'rails') {
      if (v.body === HOME) S.stats.maxAlt = Math.max(S.stats.maxAlt, V.altitude(v, S.ut));
      const i = V.orbitInfo(v, S.ut);
      if (i.stable && !S.stats.orbit[v.body]) { S.stats.orbit[v.body] = true; if (v.id === S.active) UI.toast(`Orbit achieved around ${BODIES[v.body].name}!`, 'good'); }
    }
  }
  St.recalc();
  St.checkGoals(g => { sfx.goal(); UI.buzz(40); UI.toast(`Mission complete: ${g.text}`, 'good'); St.save(); if (App.tab === 'goals') UI.setTab('goals'); });
  UI.updateTop();
  UI.updateHUD();
  UI.refreshPanel();
  // closest approach to the target
  approachT += 0.25;
  const v = St.active(), t = S.target;
  if (approachT >= 0.75) {
    approachT = 0; App.approach = null;
    if (App.tab === 'flight' && v && v.kind === 'ship' && t && v.mode !== 'landed') {
      const pts = v.node ? V.nodePred(v, S.ut) : V.ensurePred(v, S.ut);
      let fn = null;
      if (t.type === 'body') fn = tt => O.bodyAbs(t.id, tt);
      else { const tv = St.byId(t.id); if (tv && (tv.mode === 'rails' || tv.mode === 'docked')) fn = tt => { const s = O.stateAt(tv.el, tt), b = O.bodyAbs(tv.body, tt); return { x: s.x + b.x, y: s.y + b.y }; }; }
      if (pts && pts.length && fn) {
        const from = v.node ? v.node.t : S.ut;
        const last = pts[pts.length - 1];
        const per = O.period(pts[0].el);
        const to = Math.max(from + 60, Math.min(last.end ? last.t1 : from + (isFinite(per) ? per * 1.5 : 3e7), from + (isFinite(per) ? per * 3 : 3e7)));
        const ca = O.closestApproach(pts, fn, from, to);
        if (ca) App.approach = { t: ca.t, d: ca.d, a: O.pathAbs(pts, ca.t), b: fn(ca.t) };
      }
    }
  }
}

// ---------------------------------------------------------------- offline catch-up (economy runs in real time)
let lastReal = Date.now();
function catchUp(show) {
  const now = Date.now(), away = Math.min(St.OFFLINE_CAP, Math.max(0, (now - lastReal) / 1000));
  lastReal = now;
  if (away < 2) return;
  const S = G.S, before = { ...S.res };
  St.recalc(); St.econTick(away);
  if (show && away > 60) {
    const d = k => S.res[k] - before[k];
    UI.modal('Welcome back', `Away for <b>${UI.fmtT(away)}</b>. Your program produced:<br><br>
      <b class="c-metal">+${UI.fmt(d('metal'))} metal</b><br><b class="c-fuel">+${UI.fmt(d('fuel'))} t fuel</b><br><b class="c-sci">+${UI.fmt(d('science'))} science</b>
      ${(S.res.metal >= G.R.metalCap - 1 || S.res.fuel >= G.R.fuelCap - 0.1) ? '<br><br>Storage filled up. Storage Yards let you bank more.' : ''}
      ${away >= St.OFFLINE_CAP ? '<br><br><small>Offline production maxes out at 12 hours.</small>' : ''}`, [{ label: 'Collect' }]);
  }
  St.save();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { St.save(); engine(0, 0); }
  else { catchUp(true); last = performance.now(); }
});
window.addEventListener('pagehide', St.save);
document.addEventListener('contextmenu', e => e.preventDefault());

// ---------------------------------------------------------------- frame
let last = performance.now(), saveT = 0;
function frame(now) {
  const realDt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  if (Date.now() - lastReal > 4000) catchUp(true);
  lastReal = Date.now();
  St.econTick(realDt);
  simulate(realDt);
  bookkeeping(realDt);
  saveT += realDt; if (saveT > 5) { saveT = 0; St.save(); }
  const v = St.active();
  if (App.tab === 'flight' && v && v.kind === 'ship' && v.mode === 'flight' && v.thrusting) engine(v.throttle, V.pressure(v.body, V.altitude(v, G.S.ut)) * 0.8 + 0.2);
  else engine(0, 0);
  if (v && App.tab === 'flight') V.ensurePred(v, G.S.ut);
  // draw
  ctx.setTransform(App.dpr, 0, 0, App.dpr, 0, 0);
  if (App.tab === 'base') {
    const pv = St.padVessel();
    const r = Rn.drawBase(ctx, App.W, App.H, {
      scroll: App.baseScroll, sel: App.baseSel, time: now / 1000, plots: G.S.plots, padLevel: G.S.pad, hangarLevel: G.S.hangar,
      padParts: pv ? pv.parts : null, ghostParts: G.S.design, eff: G.R.eff,
    });
    App.baseHits = r.hits;
  } else if (App.tab === 'flight') {
    updateCamera(realDt);
    App.hits = Rn.drawScene(ctx, App.W, App.H, App.dpr, {
      UT: G.S.ut, vessels: G.S.vessels, active: v, mapMode: App.cam.mode === 'map',
      nodePred: v && v.node ? V.nodePred(v, G.S.ut) : null, target: G.S.target, approach: App.approach,
    });
  }
  requestAnimationFrame(frame);
}

resize();
lastReal = G.S.t || Date.now();
UI.setTab(G.S.vessels.some(v => v.id === G.S.active) ? 'flight' : 'base');
if (App.tab === 'flight') UI.setCamMode(St.active() && St.active().mode !== 'rails' ? 'close' : 'map');
UI.updateTop();
catchUp(true);
if (!G.S.seen.welcome) { G.S.seen.welcome = true; UI.showWelcome(); St.save(); }
requestAnimationFrame(t => { last = t; frame(t); });

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e));
window.__gf = { G, St, V, O, App, UI };   // for testing
