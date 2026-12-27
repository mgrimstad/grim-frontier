// Vesper: boot, the clock, saving, input and the frame loop. Sol's shell (index.html, style.css) is reused as it is.
import * as Keys from '../keys.js';
import * as D from './vdata.js';
import * as S from './vsim.js';
import * as R from './vrender.js';
import { U, setupShell, setTab, refresh, tickTop, renderPanel, welcomeBack, hints, shellForTrip, openSky, ending, expFound } from './vui.js';
import { jump } from './vbot.js';
import { toast, modal, backOut } from '../ui.js';
import * as Report from '../report.js';
import * as PL from '../playlog.js';
import { initAudio, audio, music, sfx, place, placeVolume } from '../audio.js';
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
// ---------------------------------------------------------------- the save
let V = null, problem = null;
try { const raw = localStorage.getItem(Keys.VES_KEY); if (raw) V = JSON.parse(raw); } catch (e) { problem = 'damaged'; try { localStorage.setItem(Keys.VES_KEY + '.unreadable', localStorage.getItem(Keys.VES_KEY)); } catch (e2) {} }
if (!V || V.sys !== 'vesper') { if (V) problem = 'damaged'; V = S.newGame({}, Date.now()); }
S.repair(V); U.V = V;
let paused = false;
U.save = () => { if (paused || U.noSave) return; V.wall = Date.now(); try { const raw = JSON.stringify(V, (k, v) => k[0] === '_' ? undefined : v); localStorage.setItem(Keys.VES_KEY, raw); const d = new Date().toDateString(); if (d !== U.dailyAt) { U.dailyAt = d; Keys.daily('vesper', raw); } } catch (e) { if (!U.warned) { U.warned = 1; toast('Can\'t save: this device\'s storage is full.', 'warn'); } } };
U.jump = (id, carry) => { const W = id === 'trip' ? Object.assign(S.newGame(carry || V.stats.sol || {}, Date.now(), false)) : jump(id, carry || V.stats.sol || {}, Date.now()); W.dev = false; W.settings = V.settings; U.noSave = true; try { localStorage.setItem(Keys.VES_KEY, JSON.stringify(W, (k, v) => k[0] === '_' ? undefined : v)); } catch (e) {} Keys.setOpen('vesper'); location.reload(); };
Keys.persist();
window.addEventListener('storage', e => { if (e.key !== Keys.VES_KEY || e.newValue == null) return; paused = true; modal('Open somewhere else', 'Terminus is running in another tab or window. This copy has paused so the two can\'t overwrite each other\'s progress.', [{ label: 'Continue here', fn: () => location.reload() }], { sticky: true }); });
if (problem) setTimeout(() => modal('Save could not be read', 'The Vesper save looks damaged. A copy is kept on this device.', [{ label: 'OK' }]), 600);
// ---------------------------------------------------------------- the clock: away time first (timers run on, production stops when stores are full)
function catchUp() {
  const now = Date.now(), away = Math.max(0, now - (V.wall || now));
  V.wall = now; if (away < 2000) return;
  const before = { glass: V.res.glass, science: V.res.science, ring: V.res.ring, fuel: V.res.fuel, awake: V.awake }, out = [];
  let left = away; while (left > 0) { const d = Math.min(left, 15 * 6e4); out.push(...S.tick(V, d, false)); left -= d; }
  V.since = 0; U.save();
  if (V.arrived) setTimeout(() => welcomeBack(away, before, out), 300);
}
catchUp();
// ---------------------------------------------------------------- the shell
setupShell();
document.body.classList.toggle('dev', !!V.dev);
// what the play log records about Vesper every few minutes of play (see playlog.js)
PL.hooks.system = 'vesper';
PL.hooks.snapshot = () => { const V = U.V; return { tab: U.tab, clk: Math.round(V.clk), arrived: V.arrived, stage: V.stage, opened: V.opened, town: V.town, dev: V.dev,
  res: Object.fromEntries(Object.entries(V.res).map(([k, x]) => [k, Math.round(x)])), awake: V.awake, down: V.down, L: V.L, tech: Object.keys(V.tech).length,
  worlds: Object.fromEntries(Object.entries(V.worlds).map(([w, W]) => [w, { wr: W.wr, proof: !!W.proof }])), scouts: V.scouts, haulers: V.haulers.length, flights: V.flights.length,
  parts: V.parts, bars: V.bars, inside: V.inside, stats: { launches: V.stats.launches, families: V.stats.families } }; };
Report.install(); Report.hooks.situation = () => ({ system: 'vesper', tab: U.tab, sel: U.sel, arrived: V.arrived, clk: V.clk, stage: V.stage, modalOpen: !$('modal').hidden });
Report.hooks.save = () => { U.save(); return localStorage.getItem(Keys.VES_KEY); };
audio.enabled = V.settings.sound !== false; U.onSound = () => { audio.enabled = V.settings.sound; placeVolume(V.settings.music); };
document.addEventListener('pointerdown', () => initAudio(), { once: true });
try { history.replaceState({ gf: 0 }, ''); history.pushState({ gf: 1 }, ''); window.addEventListener('popstate', () => { if (backOut()) { history.pushState({ gf: 1 }, ''); return; } if (U.sel) { U.sel = null; refresh(true); history.pushState({ gf: 1 }, ''); return; } if (U.tab !== 'base') { setTab('base'); history.pushState({ gf: 1 }, ''); return; } history.back(); }); } catch (e) {}
// the backing store follows the canvas's own box (not #main's): the bottom panel covers part of #main, and sizing to
// #main drew every scene twice as tall as it was shown, squashed. Same rule and density cap as Sol's resize.
function resize() {
  const r = cv.getBoundingClientRect(), dpr = Math.min(V.settings.saver ? 1.25 : 1.75, window.devicePixelRatio || 1);
  U.W = Math.max(1, r.width); U.H = Math.max(1, r.height); U.dpr = dpr;
  const w = Math.round(U.W * dpr), h = Math.round(U.H * dpr); if (cv.width === w && cv.height === h) return;
  let keep = null; if (cv.width > 1 && cv.height > 1) { keep = document.createElement('canvas'); keep.width = cv.width; keep.height = cv.height; keep.getContext('2d').drawImage(cv, 0, 0); }
  cv.width = w; cv.height = h; if (keep) cv.getContext('2d').drawImage(keep, 0, 0);
}
window.addEventListener('resize', () => setTimeout(resize, 50));
if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(cv);
// ---------------------------------------------------------------- input: tap a building, a world; drag the city sideways
let drag = null; const ptrs = new Map(); let pinch = null;
cv.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2 && view() === 'trip') { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: R.trip.zoom, p: R.trip.pan, mx: (a.x + b.x) / 2 - cv.getBoundingClientRect().left }; drag = null; return; }
  drag = { x: e.clientX, y: e.clientY, s: R.city.scroll || 0, p: R.trip.pan, moved: false, t: performance.now() }; U.touchAt = performance.now(); });
window.addEventListener('pointermove', e => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size >= 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, z = Math.max(1, Math.min(4, pinch.z * d / pinch.d)), cx = pinch.mx - U.W / 2;
    R.trip.pan = cx - (cx - pinch.p) * z / pinch.z; R.trip.zoom = z; R.tripClamp(U.W, U.H); U.touchAt = performance.now(); return; }
  if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) drag.moved = true;
  if (drag.moved && view() === 'city') R.city.scroll = drag.s - dx;
  if (drag.moved && view() === 'trip' && !R.trip.map) { R.trip.pan = drag.p + dx; R.tripClamp(U.W, U.H); }
  U.touchAt = performance.now(); });
const ptrUp = e => { ptrs.delete(e.pointerId); if (pinch) { if (ptrs.size < 2) pinch = null; drag = null; return true; } return false; };
window.addEventListener('pointercancel', e => { ptrUp(e); drag = null; });
window.addEventListener('pointerup', e => { if (ptrUp(e)) return; const d = drag; drag = null; if (!d || d.moved) return; const r = cv.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top); });
// (on the crossing a mouse wheel or trackpad zooms the Ark, about the pointer)
cv.addEventListener('wheel', e => { if (view() !== 'trip' || R.trip.map) return; e.preventDefault(); const r = cv.getBoundingClientRect(), cx = e.clientX - r.left - U.W / 2, z0 = R.trip.zoom, z = Math.max(1, Math.min(4, z0 * Math.exp(-e.deltaY * 0.0015)));
  R.trip.pan = cx - (cx - R.trip.pan) * z / z0; R.trip.zoom = z; R.tripClamp(U.W, U.H); U.touchAt = performance.now(); }, { passive: false });
function tap(x, y) {
  const v = view();
  if (v === 'trip') { const h = R.trip.hits.find(q => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1);
    if (h && h.id === 'map') { R.trip.map = !R.trip.map; sfx.click && sfx.click(); }
    else if (h && h.id === 'fit') { R.trip.zoom = 1; R.trip.pan = 0; sfx.click && sfx.click(); }
    U.touchAt = performance.now(); return; }
  if (v === 'city' && U.hits) { const h = U.hits.find(q => x >= q.x0 && x <= q.x1 && (q.top == null || y >= q.top - 20)); U.sel = h ? (U.sel === h.b ? null : h.b) : null; sfx.click && sfx.click(); refresh(true); return; }
  if (v === 'map' && U.mapHits) { const h = U.mapHits.find(q => Math.hypot(x - q.x, y - q.y) < q.r); if (h) { U.sel = h.key; sfx.click && sfx.click(); refresh(true); } }
}
export function view() {
  if (!V.arrived) return 'trip';
  if (U.tab === 'base') return 'city';
  if (U.tab === 'flight') return D.WORLDS[U.sel] ? 'world' : U.sel === 'skydock' ? 'skydock' : U.sel === 'perpetua' ? 'perpetua' : U.sel === 'aboard' ? 'aboard' : 'map';
  return 'page';
}
// ---------------------------------------------------------------- the loop
let last = performance.now(), lastFrame = 0, saveT = 0, lastWall = Date.now(), slow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const fast = now - (U.touchAt || 0) < 1500 || V.flights.length > 0;
  const gap = V.settings.saver ? (fast ? 33 : 66) : (fast ? 16 : V.arrived ? 33 : 50);      // (the crossing idles at 20 a second: little moves on it)
  if (!globalThis.__DET && now - lastFrame < gap - 2) return; lastFrame = now;
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now;
  if (Date.now() - lastWall > 4000) catchUp(); lastWall = Date.now();
  const out = S.tick(V, dt * 1000 * (globalThis.__vspeed || 1), true);
  for (const e of out) {
    if (e.ev === 'mission') { const m = D.MISSIONS.find(q => q[0] === e.id); toast(`Mission done: ${m[2]} · ${e.reward.glass ? `+${S.fmtN(e.reward.glass)} glass` : `+${S.fmtN(e.reward.science)} science`}`, 'good'); }
    else if (e.ev === 'landed' && e.k !== 'part') toast(`${e.name}: arrived`, 'good');
    else if (e.ev === 'proof') toast(`${D.WORLDS[e.w].proof.name}: proven`, 'good');
    else if (e.ev === 'exp') { if ($('modal').hidden) expFound(e.i); else toast(`${D.EXPEDITIONS.list[e.i][1]}: found. +3% to everything`, 'good'); }
    else if (e.ev === 'opened') toast('The glass is down. Solace has an open sky.', 'good');
    else if (e.ev === 'rain') toast('First rain on Solace', 'good');
    else if (e.ev === 'haulhome') { if (!U.haulToast) { U.haulToast = 1; toast(`A Hauler is home from ${D.WORLDS[e.w].name}: send it from Fleet`); } }
    else if (e.ev === 'survey') toast('Survey data in: +50 science on arrival', 'good');
    if (e.ev !== 'mission') refresh(true);
  }
  if (U.onTrip && V.arrived) { U.onTrip = false; shellForTrip(false); setTab('base'); toast('Vesper. Skydock is in orbit, with the First Dome loaded.', 'good'); U.save(); }
  if (V.left && !U.ended) { U.ended = 1; }
  saveT += dt; if (saveT > 5) { saveT = 0; U.save(); }
  tickTop(); renderPanel(); hints();
  if (Math.floor(now / 1000) !== U.sec) { U.sec = Math.floor(now / 1000); refresh(false); }
  const v = view();
  { const pl = v === 'trip' ? 'trip' : v === 'world' ? U.sel : v === 'perpetua' || v === 'aboard' ? 'perpetua' : V.opened ? 'birds' : 'solace'; if (pl !== U.place && V.settings.music !== false) { if (place(pl) !== false) U.place = pl; } }
  if (v === 'page') return;
  R.beginFrame();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(U.dpr, 0, 0, U.dpr, 0, 0);
  const t = now / 1000, W = U.W, Hh = U.H;
  if (v === 'trip') R.drawTrip(ctx, W, Hh, U.dpr, V, t);
  else if (v === 'city') { const r = R.drawCity(ctx, W, Hh, U.dpr, V, { sel: U.sel, time: t }); U.hits = r.hits; }
  else if (v === 'map') U.mapHits = R.drawMap(ctx, W, Hh, U.dpr, V, t, U.sel);
  else if (v === 'world') R.drawWorld(ctx, W, Hh, U.dpr, V, U.sel);
  else if (v === 'skydock') R.drawSkydock(ctx, W, Hh, U.dpr, V, t);
  else if (v === 'perpetua') R.drawPerpetua(ctx, W, Hh, U.dpr, V, t);
  else if (v === 'aboard') R.drawAboard(ctx, W, Hh, U.dpr, V);
}
resize();
setTab('base'); if (!V.arrived) { shellForTrip(true); U.onTrip = true; }
if (V.left) setTimeout(ending, 500);
requestAnimationFrame(t => { last = t; frame(t); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__vf = { V, S, D, R, U, setTab, refresh, view, Keys, tick: (ms, active = true) => S.tick(V, ms, active) };
