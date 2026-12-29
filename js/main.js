// Grim Frontier — boot, main loop, camera, touch input.
import { BODIES, HOME, bstats, WORLDS, DESTS, LAUNCH_SITE } from './data.js';
import { runState } from './runs.js';
import * as D from './data.js';
import * as O from './orbit.js';
import * as V from './vessel.js';
import * as St from './state.js';
import { G } from './state.js';
import { App } from './app.js';
import * as Rn from './render.js';
import * as UI from './ui.js';
import * as Report from './report.js';
import * as PL from './playlog.js';
import { persist, openSystem } from './keys.js';
persist();
import { sfx, engine, audio, initAudio, music, rain } from './audio.js';

// Vesper open: that game runs instead, and none of Sol's code below ever starts (its imports are only definitions)
// on the Ark's crossing from Sol to Vesper, that screen runs instead and none of the game below starts (its imports are
// only definitions). Vesper itself is this same game on Vesper's worlds (data.js picks the system; systems.js renames)
if (openSystem() === 'crossing') { import('./crossing.js'); await new Promise(() => {}); }
import { installRenames } from './systems.js';
installRenames();
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');

// ---------------------------------------------------------------- boot
G.S = St.load();
// two copies of the game open at once (two tabs, or a tab and the installed app): whichever saved last would win and
// the other's progress would be lost, so when another copy saves, this one pauses and offers to pick up from there
window.addEventListener('storage', e => {
  if (e.key !== St.SAVE_KEY || e.newValue == null) return;
  St.pauseSaving(true); G.S.warp = 0;
  UI.modal('Open somewhere else', 'Terminus is running in another tab or window. This copy has paused so the two can\'t overwrite each other\'s progress.', [{ label: 'Continue here', fn: () => location.reload() }], { sticky: true });
});
// a save the device refuses (its storage is full) is not silent: the player is told once, and again if it recurs
// after saving has worked in between
// (29 Dec 2026: older saves' two or three plots of a kind became one building with crews; say so once)
if (G.S.mergeNote) { delete G.S.mergeNote; setTimeout(() => UI.toast('Your base now has one building of each kind: where you had two or three, it has that many crews, each at the level its building had.', 'good'), 1500); }
St.onSaveFail(() => UI.toast('Can\'t save: this device\'s storage is full. Free up some space to keep your progress.', 'warn'));
// the Android back button works like a native app's: it closes an open pop-up, then steps back to the Base tab; only
// from the Base tab with nothing open does it leave the game. Escape does the same on a keyboard.
try {
  history.replaceState({ gf: 0 }, ''); history.pushState({ gf: 1 }, '');
  window.addEventListener('popstate', () => {
    if (UI.backOut()) { history.pushState({ gf: 1 }, ''); return; }
    if (App.tab !== 'base') { UI.setTab('base'); history.pushState({ gf: 1 }, ''); return; }
    history.back();                                       // nothing to close: leave as the player asked
  });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !UI.backOut() && App.tab !== 'base' && App.tab !== 'flight') UI.setTab('base'); });
} catch (e) { /* no history API */ }
if (St.loadProblem) setTimeout(() => UI.modal('Save could not be read', St.loadProblem === 'newer'
  ? 'Your saved game is from a newer version of Terminus. A new game has started here; the saved game is kept as a copy.'
  : 'Your saved game looks damaged and could not be loaded. A new game has started; the damaged save is kept as a copy.', [{ label: 'OK' }]), 600);
audio.enabled = G.S.settings.sound;
St.recalc();

V.hooks.toast = m => UI.toast(m);
// a craft's own sounds (staging, a fairing, a burn ending...) only play while you are watching that craft; anything
// that happens elsewhere arrives as a notification with its own sound, so no sound ever comes out of nowhere
// the docking queue at a station (or the Ark): how many craft got there first and are still waiting or delivering
V.hooks.dockRank = v => { const m = v.mission; if (!m || m.stId == null) return 0;
  const key = x => x.mission.qAt ?? x.mission.dockT0 ?? 1e18, mk = key(v);
  // (a stage still drifting clear of the station after its delivery counts as ahead too, until it burns for home)
  return G.S.vessels.filter(x => x !== v && x.mission && (x.mission.step === 'final' || x.mission.step === 'return') && x.mission.stId === m.stId && x.body === v.body &&
    (key(x) < mk || (key(x) === mk && x.id < v.id))).length; };
V.hooks.sound = (n, v) => { if (!v || (App.tab === 'flight' && v.id === G.S.active)) sfx[n] && sfx[n](); };
// (what a delivery closes in on: the Ark, the station, or a planet's orbital base for a module going to it)
V.hooks.station = (body, v) => v && v.mission && v.mission.dest === 'ark' ? St.arkVessel() : v && v.mission && /_base$/.test(v.mission.dest) ? St.worldBase(body) : St.stations(body)[0];
// what the play log records about Sol every few minutes of play (see playlog.js)
PL.hooks.system = D.SYS;
PL.hooks.snapshot = () => {
  const S = G.S, R = G.R || {}, r0 = n => Math.round(n || 0), ark = St.arkVessel();
  return { ut: r0(S.ut), tab: App.tab, goal: S.goal, warp: S.warp, autoWarp: S.autoWarp, dev: !!S.dev,
    res: Object.fromEntries(Object.entries(S.res).map(([k, v]) => [k, r0(v)])),
    perMin: { metal: r0((R.metal || 0) * 60), fuel: +((R.fuel || 0) * 60).toFixed(1) }, perHour: { science: r0((R.science || 0) * 3600), he3: r0((R.he3 || 0) * 3600) },
    tech: Object.keys(S.tech).length, pad: S.pad, hangar: S.hangar, plots: S.plots.map(p => p ? p.b + p.l : null),
    stations: St.stations().map(x => x.station.modules.length), bases: St.bases().map(b => [b.body, b.base.modules.length, Math.floor(b.base.pop), St.colonyCap(b)]),
    freighters: S.freighters.length, flying: St.enRoute().length, vessels: S.vessels.length,
    ark: ark ? Math.round(St.arkProgress() * 100) : null, stats: S.stats };
};
Report.install();
// the battery saver comes on by itself when the battery runs low off the charger, and goes off again on the charger
// (only if it came on by itself: one turned on or off by hand stays as it was put)
if (navigator.getBattery) navigator.getBattery().then(b => {
  let tried = false;                   // (once a discharge: turned off by hand, it stays off)
  const check = () => {
    const st = G.S.settings;
    if (b.charging) tried = false;
    if (!b.charging && b.level <= 0.25 && !st.saver && !tried) { tried = true; st.saver = true; st.saverAuto = true; window.dispatchEvent(new Event('resize')); UI.toast('Battery low: battery saver on (turn it off in the menu)'); }
    else if (b.charging && st.saver && st.saverAuto) { st.saver = false; st.saverAuto = false; window.dispatchEvent(new Event('resize')); UI.toast('Charging: battery saver off'); }
  };
  b.addEventListener('levelchange', check); b.addEventListener('chargingchange', check); check();
}).catch(() => {});
$('btn-report').addEventListener('click', () => { sfx.click(); Report.openReport(); });
$('btn-report').hidden = G.S && G.S.settings && G.S.settings.reportBtn === false;
V.hooks.event = (e, v, x) => {
  // (not the asks for time warp: one every frame, they pushed everything else out of a report's log)
  if (e !== 'warp') try { Report.log('event', `${e} ${v && v.name || ''}${x != null && typeof x !== 'object' ? ' ' + x : ''}`); } catch (err) {}
  const S = G.S, isActive = v.id === S.active, hears = isActive && App.tab === 'flight';     // (no sound you can't see the cause of)
  if (e === 'crash') {
    sfx.boom(); UI.buzz(250);
    UI.toast(`${v.name} crashed into ${BODIES[v.body].name} at ${Math.round(x)} m/s`, 'bad');
    St.removeVessel(v); UI.invalidatePanel(); St.save();
  } else if (e === 'landed') {
    S.stats.landings++; if (hears) sfx.touchdown();
    if (isActive) UI.toast(`${v.name} touched down on ${BODIES[v.body].name}`, 'good');
    UI.invalidatePanel();
  } else if (e === 'soi') {
    S.stats.soi[x] = true;
    if (isActive) { UI.toast(x === 'sol' ? `Left ${BODIES[HOME].name}'s sphere of influence` : `Entered ${BODIES[x].name}'s sphere of influence`, 'good'); }
  } else if (e === 'liftoff') { if (v.body === HOME) v.liftUT = S.ut; }      // (the climb is timed: see St.climbLeft)
  else if (e === 'ignition') { if (hears) sfx.ignition(); }
  else if (e === 'separate') { if (!LANE) { Rn.addDebris(v, x, S.ut); Rn.sepPuff(v, S.ut); } v._sepAt = performance.now(); if (hears) { UI.buzz(20); sfx.sep(); } v.stageReady = false; App.stageWait = 0; }
  else if (e === 'stageready') {
    if (isActive) { App.stageWait = 0; if (S.warp > 0 && S.autoWarp) S.warp = 0; if (hears) { sfx.beep && sfx.beep(); UI.buzz(15); } }
  } else if (e === 'fairing') { Rn.addFairing(v, S.ut); }
  else if (e === 'fairingOpen') { Rn.addFairing(v, S.ut, true); }
  // a delivery starts: watch it up close, in real time
  else if (e === 'seq') { if (isActive && !App.cam.warpMap) { if (S.autoWarp) S.warp = 0; App.warpTo = null; UI.setCamMode('close'); App.cam.closeMul = 1; App.cam.snap = true; } }
  else if (e === 'mreturning') { if (isActive) UI.setCamMode('map'); }
  else if (e === 'mreentry' || e === 'mdescent') { if (isActive) { UI.setCamMode('close'); App.cam.closeMul = 1; } }
  else if (e === 'mreturn') { if (x !== 'recovered') Rn.breakup(v, S.ut, x); else if (hears) sfx.touchdown(); UI.stageReturned(v, x); }
  else if (e === 'meco') {
    if (isActive) { UI.toast(x == null ? 'Engine cutoff · coasting up to the high point' : `Engine cutoff · ascent accuracy ${x}%`, 'good'); UI.setCamMode('map'); }
  } else if (e === 'flameout') {
    if (isActive) UI.toast(`Out of fuel · accuracy ${x}%`, 'bad');
  }
  else if (e === 'gate') {
    if (isActive) { S.warp = 0; App.warpTo = null; UI.buzz(15); sfx.gate(); UI.invalidatePanel();
      // the moment of release is worth seeing up close: the payload, the opened fairing, the stage it rode on
      if (x === 'deploy') { UI.setCamMode('close'); App.cam.closeMul = 1; App.cam.snap = true; } }
    else UI.toast(`${v.name} is waiting for you: ${(V.GATES[x] || [x])[0].toLowerCase()}`);
  }
  else if (e === 'warp') {
    if (S.autoWarp && App.warpTo == null && isActive && App.tab === 'flight') { const t = nextEvent(); if (isFinite(t) && t - S.ut > 8) App.warpTo = t; }
    return;
  } else if (e === 'morbit') {
    if (v.body === HOME && v.bill && v.bill.depot >= 1 && v.mission && !/^(station|ark|leo)$/.test(v.mission.dest) && !v._toppedUp) { v._toppedUp = true; UI.toast(`${v.name} takes on ${UI.fmt(v.bill.depot)} t of propellant from Station Alpha's depot`, 'good'); }
    if (isActive) { UI.toast(`Orbit reached around ${BODIES[v.body].name}`, 'good'); UI.setCamMode('map'); }
  } else if (e === 'mcoast') { if (isActive) UI.setCamMode('map'); }
  else if (e === 'mdeploy') { if (isActive && !App.cam.warpMap) { UI.setCamMode('close'); App.cam.closeMul = 1; App.cam.snap = true; } UI.finishMission(v, 'deploy'); }
  else if (e === 'mdock') { if (hears) sfx.dock(); UI.finishMission(v, 'dock'); }
  else if (e === 'mland') { if (hears) sfx.touchdown(); UI.finishMission(v, 'land'); }
  else if (e === 'mbase') UI.finishMission(v, 'orbitbase');
  else if (e === 'msounding') UI.finishMission(v, 'sounding');
  else if (e === 'mrecover') UI.finishMission(v, 'recover');
  else if (e === 'mfailed') { S.stats.failed++; UI.toast(`Mission failed: ${x}`, 'bad'); UI.invalidatePanel(); }


};

function resize() {
  const r = cv.getBoundingClientRect();
  // (the canvas's pixels per CSS pixel: a phone's 2.2-3x screen drawn at full density cost far more GPU work, heat and
  // battery than it showed; 1.75x is sharp on a phone, and the battery saver draws at 1.25x)
  App.dpr = Math.min(window.devicePixelRatio || 1, G.S.settings.saver ? 1.25 : 1.75);
  App.W = Math.max(1, r.width); App.H = Math.max(1, r.height);
  { const tb = document.getElementById('tabs'); if (tb) document.documentElement.style.setProperty('--tabsH', tb.offsetHeight + 'px'); }
  const w = Math.round(App.W * App.dpr), h = Math.round(App.H * App.dpr);
  if (cv.width === w && cv.height === h) return;
  // resizing wipes the canvas, and the resize lands after this frame was drawn but before it is shown: keep the old
  // picture (unscaled, top-aligned) so a panel changing height never flashes a blank frame
  let keep = null;
  if (cv.width > 1 && cv.height > 1) { keep = document.createElement('canvas'); keep.width = cv.width; keep.height = cv.height; keep.getContext('2d').drawImage(cv, 0, 0); }
  cv.width = w; cv.height = h;
  if (keep) cv.getContext('2d').drawImage(keep, 0, 0);
}
window.addEventListener('resize', () => { resize(); UI.invalidatePanel(); });
// the canvas area changes height when the bottom panel changes: keep the backing store in sync (no stretching)
if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(cv);

// tabs, HUD buttons
// tapping Flight from another tab shows a flight in progress (a launch first, then the newest mission under way), not
// whatever craft happened to be looked at last; with nothing flying it opens the Fleet list to pick from
for (const b of document.querySelectorAll('#tabs button')) b.addEventListener('click', () => {
  initAudio(); sfx.click();
  { const m = $('modal'); if (!m.hidden && m.dataset.sticky !== '1') UI.closeModal(); }      // (a sheet open over the view goes when you change tabs)
  if (b.dataset.tab === 'flight' && App.tab !== 'flight') {
    const S = G.S, cur = St.active(), busy = St.enRoute().filter(v => v.kind === 'ship' && !v.gone);
    const pick = St.flying() || busy.slice().sort((a, b2) => (b2.launchUT || 0) - (a.launchUT || 0))[0];
    if (pick && !(cur && busy.includes(cur))) { S.active = pick.id; UI.setCamMode(pick.mode === 'flight' || pick.mode === 'landed' ? 'close' : App.cam.mode); }
    UI.setTab('flight');
    if (!busy.length && !(cur && cur.kind === 'ship' && cur.mission)) UI.openVessels();
    return;
  }
  UI.setTab(b.dataset.tab);
});
$('btn-menu').addEventListener('click', UI.openMenu);
for (const [id, k] of [['r-metal', 'metal'], ['r-fuel', 'fuel'], ['r-sci', 'science'], ['r-he3', 'he3']]) $(id).addEventListener('click', () => { sfx.click(); UI.openLedger(k); });
$('hud-name').addEventListener('click', UI.openVessels);
$('fleetbtn').addEventListener('click', () => { initAudio(); sfx.click(); UI.openVessels(); });
$('hud-warp-up').addEventListener('click', () => { const S = G.S; S.autoWarp = false; App.warpTo = null; if (S.warp < St.WARPS.length - 1) S.warp++; sfx.click(); });
$('hud-warp-dn').addEventListener('click', () => { const S = G.S; S.autoWarp = false; App.warpTo = null; if (S.warp > 0) S.warp--; sfx.click(); });
// tapping the speed readout toggles automatic time warp
$('hud-warp').addEventListener('click', () => { const S = G.S; S.autoWarp = !S.autoWarp; App.warpTo = null; if (!S.autoWarp) S.warp = 0; UI.toast(S.autoWarp ? 'Auto time warp on' : 'Auto time warp off · use ◀ ▶'); sfx.click(); });
// the player taking the camera while it shows the planets lining up for a launch window: it stays theirs for that wait
const leaveSys = () => { const c = App.cam, v = St.active(); if (c.sysWarp) { c.sysWarp = false; if (v && v.mission) c.sysSkip = v.id + ':' + (v.mission.t0 || 0); } };
$('hud-cam').addEventListener('click', () => {
  const v = St.active(), wasSys = App.cam.sysWarp; leaveSys();
  // (out of the planets-lining-up view: back to the craft's own map)
  if (wasSys) { App.cam.off = { x: 0, y: 0 }; UI.setCamMode('map'); App.cam.noFade = true; App.cam.noFadeAt = performance.now(); App.cam.fadeAt = 0; sfx.click(); return; }
  // following a freighter: CLOSE shows the freighter itself (not its colony), MAP goes back to following it on the map
  if (App.cam.focus && App.cam.focus.type === 'run' && UI.followedRun()) {
    App.cam.mode = App.cam.mode === 'close' || App.cam.runWarpMap ? 'map' : 'close'; App.cam.runWarpMap = false; App.cam.closeMul = 1; App.cam.snap = true;
    { const hc = document.getElementById('hud-cam'); if (hc) hc.textContent = App.cam.mode === 'close' ? 'MAP' : 'CLOSE'; }
    App.cam.noFade = true; App.cam.noFadeAt = performance.now(); App.cam.fadeAt = 0; sfx.click(); return;
  }
  if (App.cam.mode !== 'close' && v && !steadyKind(v) && (((v.mode === 'rails' || v.mode === 'docked') && (App.rate || 1) > 40) || predSpin(v) > 0.5)) { App.cam.warpMap = predSpin(v) > 0.5 ? 'spin' : true; UI.toast('Time is flying: the close-up comes back when it slows down'); sfx.click(); return; }
  if (App.cam.mode === 'close' || !v) { UI.setCamMode('map'); App.cam.warpMap = false; } else { UI.setCamMode('close'); App.cam.closeMul = 1; }
  App.cam.noFade = true; App.cam.noFadeAt = performance.now(); App.cam.fadeAt = 0;         // (a view the player asked for cuts straight over; the fade is for switches they didn't ask for)
  sfx.click();
});
$('hud-sys').addEventListener('click', () => { leaveSys(); UI.focusBody('sol'); App.cam.noFade = true; App.cam.noFadeAt = performance.now(); App.cam.fadeAt = 0; sfx.click(); });      // (asked for: a cut)
$('hud-focus').addEventListener('click', () => {
  const v = St.active(); leaveSys();
  if (v) { App.cam.focus = { type: 'vessel', id: v.id }; App.cam.off = { x: 0, y: 0 }; UI.setCamMode('map'); }
  else UI.focusBody(HOME);
  App.cam.noFade = true; App.cam.noFadeAt = performance.now(); App.cam.fadeAt = 0;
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
    if (pinchD > 0) { if (App.tab === 'base' && D.SYS === 'vesper') { const r = cv.getBoundingClientRect(); baseZoomAt(d / pinchD, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); } else zoomBy(d / pinchD); }
    pinchD = d; return;
  }
  if (!down) return;
  if (Math.hypot(cur.x - down.x, cur.y - down.y) > 8) down.moved = true;
  if (!down.moved) return;
  if (App.tab === 'base') {
    App.baseScrollTo = null; App.baseFling = 0;
    const ns = clampScroll(down.scroll - (cur.x - down.x)), nt = performance.now();
    // (how fast the finger is moving, so letting go can leave Solace's ring turning on)
    if (down.vt != null && nt > down.vt) down.vel = 0.6 * (down.vel || 0) + 0.4 * (ns - App.baseScroll) / ((nt - down.vt) / 1000);
    down.vt = nt; App.baseScroll = ns;
    if (D.SYS === 'vesper') { App.basePanY = Rn.hallClampY((App.basePanY || 0) + (cur.y - prev.y)); }
  }
  else if (App.tab === 'flight' && App.cam.mode === 'close' && St.active() && St.active().kind !== 'ship') {
    // stations, bases and the Ark: drag sideways to look along them
    const r = cv.getBoundingClientRect(), v = St.active();
    const [x1, y1] = Rn.s2w(prev.x - r.left, prev.y - r.top), [x2, y2] = Rn.s2w(cur.x - r.left, cur.y - r.top);
    const s0 = V.vState(v.kind === 'outpost' ? Rn.baseAnchor(v, G.S.vessels) : v, App.drawUT != null ? App.drawUT : G.S.ut), up = Math.atan2(s0.y, s0.x), hx = Math.cos(up - Math.PI / 2), hy = Math.sin(up - Math.PI / 2);
    const c = App.cam; if (c.panId !== v.id) { c.panId = v.id; c.pan = 0; }
    c.pan += (x1 - x2) * hx + (y1 - y2) * hy;
  }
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
  // let go of Solace's hall: it glides on with the swipe's speed and eases to a stop
  if (ptrs.size === 0 && down && down.moved && App.tab === 'base' && D.SYS === 'vesper') {
    const v = performance.now() - (down.vt || 0) < 120 ? down.vel || 0 : 0;
    if (Math.abs(v) > 120) App.baseFling = Math.max(-4000, Math.min(4000, v));
  }
  if (ptrs.size === 0) down = null;
};
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('wheel', e => { e.preventDefault(); if (App.tab === 'base' && D.SYS === 'vesper') { const r = cv.getBoundingClientRect(); baseZoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); } else zoomBy(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
// Solace's base: zoom in and out about a point on the screen (the whole great dome at 1, up to 4 times closer)
function baseZoomAt(f, px, py) {
  const z0 = App.baseZoom || 1, z1 = Math.max(1, Math.min(4, z0 * f)), k = z1 / z0; if (k === 1) return;
  const v = Rn.hallInfo(), W = App.W;
  App.baseZoom = z1; App.baseScrollTo = null; App.baseFling = 0;
  App.baseScroll = (px - W / 2 + App.baseScroll) * k - px + W / 2;
  const p0 = App.basePanY || 0; App.basePanY = py - v.gy - (py - v.gy - p0) * k;      // (keeps the point under the fingers still)
  Rn.hallInfoSet(v.S * k); App.baseScroll = clampScroll(App.baseScroll); App.basePanY = Rn.hallClampY(App.basePanY);
}
function zoomBy(f) {
  if (App.tab !== 'flight') return;
  const c = App.cam;
  // from roll-out to space the launch view keeps its framing whichever view is up, the countdown included
  if (launchZoomLock(St.active())) { if (!c.lockToldAt || performance.now() - c.lockToldAt > 8000) { c.lockToldAt = performance.now(); UI.toast('Zoom unlocks once the rocket reaches space'); } return; }
  c.userZoomAt = performance.now();
  if (c.mode === 'close') {
    // how far in you can zoom past the default framing: a little closer on a craft or a station (it already fills the
    // view), more on a colony (to see the people out on the surface)
    const v = St.active(), maxIn = !v ? 3 : v.kind === 'outpost' && v.mode === 'landed' ? 6 : v.kind === 'sat' ? 3.5 : 3;
    // and how far out: a rocket a long way (to watch a whole climb), anything else only until it is still clearly
    // itself on screen (past that a colony or a station was just a speck, and the colony's sky showed its edges)
    const maxOut = !v || v.kind === 'ship' ? 0.01 : 0.3;
    c.closeMul = Math.min(maxIn, Math.max(maxOut, c.closeMul * f));      // zooming out stays in the close view: the MAP button switches
  } else if (c.focus && c.focus.type === 'run') {
    c.runMul = Math.min(400, Math.max(0.002, (c.runMul || 1) * f));
  } else {
    // (the map is a schematic: zoomed in on a world it stops once the world a little overfills the screen, and on a craft
    // at a view some 20 km across; past that it was only a blurry close-up of the planet's surface with nothing on it,
    // which also leapt about as the world turned under any fast-forward)
    const fb = c.focus && c.focus.type === 'body' && BODIES[c.focus.id], maxZ = fb && fb.R ? 0.7 * Math.max(App.W, App.H) / fb.R : App.H / 20000;
    c.zoom = Math.max(1e-10, f > 1 ? Math.min(c.zoom * f, Math.max(maxZ, c.zoom)) : c.zoom * f);
    c.scale = c.zoom;
  }
}
// (the launch complex stands left of the pad, so with one built the base scrolls that much further left)
function clampScroll(s) { if (D.SYS === 'vesper') return Rn.hallClamp(s, App.W);      // (Solace's colony hall: from the ridge to its far end)
  const lo = St.complexOpen() ? Rn.baseSlotX(-1) - 90 * Rn.baseK : 0; return Math.max(lo, Math.min(Rn.baseSlotX(G.S.plots.length + 2) + 80 * Rn.baseK - App.W, s)); }
function tap(x, y) {
  initAudio();
  const now = performance.now(), dbl = now - lastTap < 300; lastTap = now;
  if (App.tab === 'base') {
    const rl = App.baseRail;
    if (rl && y < rl.y + 16) {                   // the overview rail: jump to the nearest building
      const it = rl.items.reduce((a, c) => Math.abs(c.x - x) < Math.abs(a.x - x) ? c : a, rl.items[0]);
      App.baseSel = it.i; App.baseScrollTo = clampScroll(Rn.baseSlotPos(it.i) - App.W / 2);
      sfx.click(); UI.buzz(6); return;
    }
    const h = (App.baseHits || []).find(h => x >= h.x0 && x <= h.x1 && (h.y0 == null || (y >= h.y0 && y <= h.y1)));
    App.baseSel = h && !(h.g || [h.i]).includes(App.baseSel) ? h.i : -1;      // (a shared district: tapping it again closes it)
    if (App.baseSel >= 0) App.baseScrollTo = clampScroll(Rn.baseSlotPos(App.baseSel) - App.W / 2);
    sfx.click(); UI.buzz(6); return;
  }
  if (App.tab !== 'flight') return;
  const S = G.S;
  if (dbl && St.active()) { App.cam.focus = { type: 'vessel', id: S.active }; App.cam.off = { x: 0, y: 0 }; return; }
  let best = null, bd = 1e9;
  for (const h of App.hits) {
    const d = Math.hypot(h.sx - x, h.sy - y);
    const pri = h.type === 'module' ? -4 : h.type === 'vessel' ? 0 : 6;          // prefer modules, then vessels
    if (d < h.r + 10 && d + pri < bd) { bd = d + pri; best = h; }
  }
  if (!best) { if (App.selModule) { App.selModule = null; UI.invalidatePanel(); } return; }
  sfx.click();
  if (best.type === 'module') {
    App.selModule = App.selModule && App.selModule.id === best.id && App.selModule.idx === best.idx ? null : { id: best.id, idx: best.idx };
    UI.invalidatePanel(); UI.buzz(6); return;
  }
  if (best.type === 'body') {
    const f = App.cam.focus;
    if (App.cam.mode === 'map' && f && f.type === 'body' && f.id === best.id) UI.bodyCard(best.id);
    else UI.focusBody(best.id);
    return;
  }
  const v = St.byId(best.id); if (!v || v.id === S.active || v.scrap) return;
  // tapping a vessel selects it; a rocket in flight keeps its place in the fleet list
  S.active = v.id; UI.invalidatePanel(); UI.buzz(8);
}

const smooth01 = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
// ---------------------------------------------------------------- camera
// ---------------------------------------------------------------- cargo runs in flight (computed once a frame)
let runStates = [];
// Under heavy time warp the ends of a run whip round: a station laps its planet, a colony's world spins. The run's path
// is built from where they are, so it whipped round with them (the followed freighter spun the whole view, and one
// docked at the station showed in four places at once). As the turning gets fast (the same pace at which the map pins
// an orbiting craft above its planet) each such angle eases over to a fixed one, straight up on the map.
const PIN_UP = Math.PI / 2;
function pinAng(a, per) {
  const w = isFinite(per) && per > 0 ? smooth01(((App.rate || 1) / Math.abs(per) - 0.04) / 0.16) : 0;
  return w > 0 ? a + O.wrapPi(PIN_UP - a) * w : a;
}
function pinOrbiter(x, UT) {
  const p = V.vAbs(x, UT); if (!x.el || x.mode !== 'rails') return p;
  const B = O.bodyAbs(x.body, UT), dx = p.x - B.x, dy = p.y - B.y, r = Math.hypot(dx, dy), a = pinAng(Math.atan2(dy, dx), O.period(x.el));
  return { x: B.x + r * Math.cos(a), y: B.y + r * Math.sin(a) };
}
function runCtx(UT) {
  return {
    UT,
    base: w => { const b = St.worldBase(w); if (!b) return null; const orbit = WORLDS[w] && WORLDS[w].where === 'orbit'; return { orbit, pos: orbit ? pinOrbiter(b, UT) : null, ang: !orbit && b.surf != null ? pinAng(O.rotAngle(w, UT) + b.surf, BODIES[w].rot) : null }; },
    station: () => { const st = St.homeStation(); return st ? pinOrbiter(st, UT) : null; },
    ark: () => { const a = St.arkVessel(); return a ? pinOrbiter(a, UT) : O.bodyAbs(HOME, UT); },
    pad: () => pinAng(O.rotAngle(HOME, UT) + LAUNCH_SITE, BODIES[HOME].rot),
  };
}
function computeRuns() {
  const UT = G.S.ut, cx = runCtx(UT), now = Date.now(), out = [], fol = UI.followedRun();
  for (const r of [...G.S.freighters, ...G.S.complex.routes]) {
    if (!r.t1) continue;
    let st = null; try { st = runState(r, St.runPhase(r, now), cx); } catch (e) { st = null; }
    if (st) out.push({ run: r, name: r.name, st, follow: r === fol });
  }
  runStates = out; App.runStates = out;
}
const STSIGN = -1;
// how fast a close view of x would turn, in radians per real second, at the clock's current rate (an orbiter laps its
// planet; a craft or base on the ground turns with it)
function predSpin(x) {
  let per = Infinity; const B = BODIES[x.body];
  if ((x.mode === 'rails' || x.mode === 'docked') && x.el && x.el.e < 1) per = O.period(x.el); else if (x.mode === 'landed' && B.rot) per = Math.abs(B.rot);
  return isFinite(per) && per > 0 ? (App.rate || 1) * O.TAU / per : 0;
}
// a station, colony or the Ark keeps its close-up however fast time flies: the view is drawn on a steady clock of its own
// that turns its orbit (or its world) at a calm pace, like the Space Center's sky, while the game runs at full speed
// underneath. The drawn moment is always within one orbit (or one day) of the real one, and once time slows it catches
// up and hands back to the real clock. (Handing over to the map made a station or colony impossible to look at while
// fast-forwarding.)
const steadyKind = x => !!x && (x.kind === 'station' || x.kind === 'outpost' || x.kind === 'ark');
const STEADY = { id: null, phi: 0, at: 0, on: false };
const STEADY_CAP = 0.12;     // (radians a second: a whole orbit or day in under a minute)
function steadyPer(x) {
  const B = BODIES[x.body];
  if ((x.mode === 'rails' || x.mode === 'docked') && x.el && x.el.e < 1) return O.period(x.el);
  if (x.mode === 'landed' && B.rot) return Math.abs(B.rot);
  return Infinity;
}
function steadyUT(x, dt) {
  const UT = G.S.ut; App.steadyRate = null;
  if (!steadyKind(x) || App.tab !== 'flight' || App.cam.mode !== 'close' || (App.cam.focus && App.cam.focus.type === 'run')) { STEADY.on = false; STEADY.id = null; return UT; }
  const per = steadyPer(x); if (!isFinite(per) || per <= 0) { STEADY.on = false; return UT; }
  const real = ((UT % per) + per) % per / per * O.TAU, spin = (App.rate || 1) * O.TAU / per;
  if (STEADY.id !== x.id) { STEADY.id = x.id; STEADY.phi = real; STEADY.on = false; }
  if (!STEADY.on && spin <= STEADY_CAP * 4) { STEADY.phi = real; return UT; }
  STEADY.on = true;
  const d = ((real - STEADY.phi) % O.TAU + O.TAU) % O.TAU;
  if (spin > STEADY_CAP) STEADY.phi += STEADY_CAP * Math.min(0.1, dt);
  else {      // time has slowed: back to the real moment, through a short fade (gliding round to it took many seconds)
    STEADY.on = false; STEADY.phi = real;
    if (d > 0.02 && O.TAU - d > 0.02) { App.cam.fadeAt = performance.now(); App.cam.snap = true; }
    return UT;
  }
  const lag = ((real - STEADY.phi) % O.TAU + O.TAU) % O.TAU;
  App.steadyRate = Math.min(App.rate || 1, STEADY_CAP / O.TAU * per);
  return UT - lag / O.TAU * per;
}
// The camera's hard limits, in one place, applied every frame after it has moved (whatever moved it): the view turns
// at most ~70 degrees a second and zooms at most ~55x a second; anything faster is a cut, and every cut (but the very
// first frame) fades, so the eye never sees the world jump or whirl
function limitCamera(c, rot0, scale0, dt, snapped) {
  const T = Math.max(dt, 1 / 120);
  // (a switch between the close view and the map is a plain cut, as it always was: fading through black there read as a
  // flicker; the fade is for a jump within the same view, which would otherwise look like the world leaping)
  const modeCut = c._fadeMode !== undefined && c._fadeMode !== c.mode; c._fadeMode = c.mode;
  const asked = c.noFade || performance.now() - (c.noFadeAt || -1e9) < 300;      // (a cut the player asked for: every check that would fade respects it for a moment)
  if (snapped && (asked || modeCut)) { c.noFade = false; return; }
  if (snapped) { if (rot0 !== undefined && c.lastCx != null && !(c.fadeAt && performance.now() - c.fadeAt < 400)) c.fadeAt = performance.now(); return; }
  const d = O.wrapPi(c.rot - rot0), mr = 1.2 * T; if (Math.abs(d) > mr) c.rot = rot0 + Math.sign(d) * mr;
  if (scale0 > 0 && c.scale > 0) { const z = Math.log(c.scale / scale0), mz = 4 * T; if (Math.abs(z) > mz) c.scale = scale0 * Math.exp(Math.sign(z) * mz); }
}
// the climb used to end in a long pull-back: the close-up turned to the map's way up and zoomed out to the whole planet
// (the planet showed sideways, then kept shrinking). It now stays on the rocket, as for any craft in space; the map is
// a tap on MAP away.
const ASCENT_PULLBACK = false;
// the steps of a climb off the ground (a sounding rocket's is 'up'): the pad framing and the zoom limits of the low climb
// apply to all of them
const CLIMB_STEPS = new Set(['launch', 'ascent', 'up']);
// no zooming at all from the pad until the rocket is out of the air (out of the low climb on an airless world): the
// launch view holds the framing it was built for, the scenery and the rocket in step (pinching through the climb
// pulled the town, hills and clouds about)
function launchZoomLock(v) {
  if (!v || v.kind !== 'ship' || !v.mission || !CLIMB_STEPS.has(v.mission.step) || (v.mode !== 'landed' && v.mode !== 'flight')) return false;
  const B = BODIES[v.body]; return V.altitude(v, G.S.ut) < Math.max(B.atm ? B.atm.h : 0, 5000);
}
function updateCamera(dt) {
  // test hook: hold the camera still so a test can compare the same view before and after something happens
  App.drawUT = null; App.steadyRate = null;
  if (globalThis.__camLock) { const L = typeof globalThis.__camLock === 'function' ? globalThis.__camLock(G.S.ut) : globalThis.__camLock; App.closeSpace = null; Rn.setView(L.cx, L.cy, L.scale, L.rot, App.W, App.H, 0); return; }
  const c = App.cam, v = St.active(), UT = App.drawUT = steadyUT(v, dt);
  let cx, cy, scale, rot, key;
  // at high time warp the close view would whip the planet round under the craft: show the calm orbit view instead,
  // and go back to the close-up by itself once time slows down again
  // (any craft in orbit: a ship, the station, a satellite, an orbital base or the Ark)
  const orbiting = x => x && (x.mode === 'rails' || x.mode === 'docked');

  // waiting for a launch window to another planet: pull right out to the planets themselves, so you watch them line up
  const m = v && v.kind === 'ship' && v.mission, tb = m && DESTS[m.dest] && DESTS[m.dest].body;
  const winWait = !!(m && m.step === 'window' && tb && BODIES[tb] && BODIES[tb].parent === 'sol' && BODIES[v.body].parent === 'sol' && (App.rate || 1) > 40);
  // framed a little high, so the planets sit above the waiting card at the bottom of the view
  const sysView = () => { c.mode = 'map'; c.focus = { type: 'body', id: 'sol' }; c.zoom = App.H * 0.42 / (Math.max(O.orbitFar(v.body), O.orbitFar(tb)) * 1.25); c.off = { x: 0, y: -App.H * 0.13 / c.zoom }; };
  // (it holds for the whole wait, not just while the clock is fast: missions flying in the background slow the clock
  // now and then, and each slowdown flipped the view back to the planet and then out again, over and over; and once
  // you leave it by hand it stays left for that wait)
  // (something put the close view up meanwhile: the wait's view is over, and the close view's own guard against
  // whirling under warp takes over at once)
  if (c.sysWarp && c.mode === 'close') { c.sysWarp = false; if (v && m) c.sysSkip = v.id + ':' + (m.t0 || 0); }
  const stillWaiting = !!(c.sysWarp && v && v.id === c.sysId && m && m.step === 'window');
  if (winWait && !c.sysWarp && !(c.sysSkip === v.id + ':' + (m.t0 || 0))) { c.sysWarp = true; c.sysId = v.id; c.sysBack = c.mode === 'close' || c.warpMap; c.warpMap = false; sysView(); }
  else if (c.sysWarp && !stillWaiting) {
    const back = c.sysBack && v && v.id === c.sysId; c.sysWarp = false;
    if (back) { UI.setCamMode('close'); c.closeMul = 1; } else if (v && v.id === c.sysId) UI.setCamMode('map');
  }
  if (c.sysWarp) { /* the system view holds until the window opens */ }
  // only for a real stretch of fast time (a few seconds or more ahead), never for a brief spike such as the jump
  // to the atmosphere edge before a reentry, which would flick the view to the map and straight back
  // (only for time warp on the craft you're watching or set by hand: missions flying in the background are held to a
  // calm pace for whatever you look at instead, see autoRate)
  // two reasons a close view hands over to the map while time flies, each with its own way back:
  //  · 'fast': a real stretch of fast time on the craft you're watching or set by hand (a few seconds or more ahead,
  //    never a brief spike such as the jump to the atmosphere edge); back when the clock slows below 6x
  //  · 'spin': the view itself would whirl (an orbiter lapping its planet, or a base turning with its world, faster than
  //    ~30 degrees a second) whatever sets the pace (your warp, auto warp, missions in the background); back when it
  //    would be calm again (< ~11 deg/s). A quarter-second spike doesn't flip it; the camera's turn is capped meanwhile.
  else if (c.focus && c.focus.type === 'run') { /* a followed freighter: its own close-up and map, see below */ }
  else if (c.mode === 'close' && steadyKind(v)) { c.warpMap = false; c.fastFor = 0; }
  else if (c.mode === 'close' && v && (orbiting(v) || v.mode === 'landed') && !(v.mission && v.mission.step === 'reentry')) {
    c.fastFor = predSpin(v) > 0.5 ? (c.fastFor || 0) + dt : 0;
    if (orbiting(v) && (App.rate || 1) > 40 && (!G.S.autoWarp || (v.kind === 'ship' && v.mission && controlled().includes(v))) && ((App.warpTo != null ? App.warpTo : nextEvent()) - UT) / (App.rate || 1) > 3) { c.warpMap = 'fast'; UI.setCamMode('map'); }
    else if (c.fastFor > 0.25) { c.fastFor = 0; c.warpMap = 'spin'; UI.setCamMode('map'); }
  }
  else if (c.warpMap) {
    const calm = !v || steadyKind(v) || !(orbiting(v) || v.mode === 'landed') || (c.warpMap === 'spin' ? predSpin(v) < 0.2 : (App.rate || 1) < 6 && predSpin(v) < 0.2);
    c.calmFor = calm ? (c.calmFor || 0) + dt : 0;
    // (a moment of calm first: a brief slowdown for something in the background no longer flicks the view in and out)
    if (c.calmFor > (c.warpMap === 'spin' ? 0.5 : 1.5)) { c.warpMap = false; c.calmFor = 0; if (c.mode === 'map' && v) UI.setCamMode('close'); }
  }
  const rs0path = rs => !!(rs && rs.st && rs.st.path);
// the close-up of a freighter (or lifter) you are following: the craft itself, big, with the world below it or the
  // stars around it; on the ground or berthed out of sight it hands back to the map
  let runClose = null; App.closeSubject = null;
  if (c.mode === 'close' && c.focus && c.focus.type === 'run') {
    const rs = runStates.find(x => x.run === c.focus.run);
    const near = rs && [rs.st.body, rs.st.from, rs.st.to].filter(b => b && BODIES[b] && BODIES[b].R)
      .map(b => { const P = O.bodyAbs(b, UT); return { b, P, d: Math.hypot(rs.st.pos.x - P.x, rs.st.pos.y - P.y) }; }).sort((p, q) => (p.d - BODIES[p.b].R) - (q.d - BODIES[q.b].R))[0];
    if (near && near.d > BODIES[near.b].R * 1.0005) runClose = { rs, near };
    else c.mode = 'map';
    // berthed at a station that laps its planet many times a second under heavy warp: like any craft's close-up, it
    // hands over to the map until time slows (the camera chasing the whirling station cut and spun 50 times in 2.5 s)
    const ds = runClose && !rs0path(rs) && /station/i.test(rs.st.label) ? St.homeStation() : null;
    if (ds && ds.el && (App.rate || 1) / O.period(ds.el) > 0.05) { runClose = null; c.mode = 'map'; c.runWarpMap = true; }
  } else if (c.runWarpMap && c.mode === 'map' && c.focus && c.focus.type === 'run') {
    const st = St.homeStation();
    if (!st || !st.el || (App.rate || 1) / O.period(st.el) < 0.02) { c.mode = 'close'; c.runWarpMap = false; }
  }
  if (!(c.focus && c.focus.type === 'run')) c.runWarpMap = false;
  if (runClose) {
    // (berthed at the station or the Ark it is drawn at its berth there: the close-up is of that, where it really is;
    // under warp the run's own position is the pinned one, off in empty space)
    const dockAt = !rs0path(runClose.rs) ? (/station/i.test(runClose.rs.st.label) ? St.homeStation() : /Ark/.test(runClose.rs.st.label) ? St.arkVessel() : null) : null;
    App.closeSubject = dockAt ? dockAt.id : null;          // (drawn even under warp, when other orbiters fade out)
    const { rs, near } = runClose, p = dockAt ? V.vAbs(dockAt, UT) : rs.st.pos, R = BODIES[near.b].R, up = Math.atan2(p.y - near.P.y, p.x - near.P.x), alt = Math.hypot(p.x - near.P.x, p.y - near.P.y) - R;
    c.closeMul = Math.max(0.4, Math.min(3, c.closeMul || 1));
    scale = App.H * 0.42 / (dockAt ? 60 : 20) * c.closeMul; rot = Math.PI / 2 - up; cx = p.x; cy = p.y;     // (berthed: wide enough to take in the station and it)
    App.closeSpace = alt > 3000 ? { body: near.b, alt, fade: 1 } : null; Rn.setSkyAnchor(null); c.pullF = 0;
    key = 'runclose' + rs.name;
  } else if (c.mode === 'close' && v) {
    const tv = v.kind === 'outpost' ? Rn.baseAnchor(v, G.S.vessels) : v;
    const s = V.vState(tv, UT), a = V.vAbs(tv, UT), up = Math.atan2(s.y, s.x);
    // a rocket on the pad is positioned by its base, in flight by its centre of mass: frame both by the centre of mass
    // so there is no jump at the moment the clamps let go
    const comOff = v.kind === 'ship' && v.mode === 'landed' ? V.comHeight(v.parts) + 0.3 : 0;
    a.x += Math.cos(up) * comOff; a.y += Math.sin(up) * comOff;
    const B = BODIES[v.body], alt = Math.max(0, s.r - B.R), size = Rn.vesselSize(v);
    const padAlt = v.kind === 'ship' ? Math.max(0, s.r + comOff - B.R - ((v.comH != null ? v.comH : V.comHeight(v.parts)) + 0.3)) : alt;
    const edge = B.atm ? B.atm.h : 30e3;
    // in the air, pull back with height so the ground falls away; in space, a real close-up of the craft
    // between "in the air" (pulled back, the ground falling away) and "in space" (a close-up of the craft) the framing
    // blends over a band of altitude, so there is never a sudden zoom
    const airF = v.kind !== 'ship' ? 0 : v.mode === 'landed' ? 1 : v.mode === 'flight' ? smooth01((edge * 0.7 - alt) / (edge * 0.3)) : 0;
    const inAir = airF > 0.5;
    // a tracking camera on the climb: it stays on the rocket (pulling back only a little), so the pad and the ground fall
    // away below it within seconds; the planet comes back into view as a curved horizon once the rocket is high up
    const hvAir = Math.max(size * 1.45, 14) * Math.pow(1 + alt / 5000, 0.33);
    const hvSpace = Math.max(size * (v.kind === 'ship' ? (v.mission && (v.mission.step === 'final' || v.mission.step === 'return') && (v.mission.dest === 'station' || v.mission.dest === 'ark') ? (v.mission.dest === 'station' ? 1.5 : 5) : v.mission && (v.mission.step === 'final' || v.mission.step === 'return') ? 1.6 : 2.4) : v.kind === 'ark' ? 0.56 : v.kind === 'station' ? 0.85 : v.kind === 'outpost' ? (v.mode === 'rails' ? 0.7 : 0.42) : 1.1), v.kind === 'sat' ? 3.7 : v.kind === 'outpost' ? 30 : 12);
    const hv = Math.exp(Math.log(hvSpace) + (Math.log(hvAir) - Math.log(hvSpace)) * airF);
    // on the ground at home, before and just after liftoff: no zooming far out (the base would shrink to nothing
    // next to the rocket) or far in
    if (v.kind === 'ship' && v.body === HOME && v.onPad !== false && padAlt < 400 && (v.mode === 'landed' || v.mode === 'flight')) c.closeMul = Math.min(4, Math.max(0.7, c.closeMul));
    // and in the low climb from any world, no zooming out past the scenery either (the rocket shrank to a speck over an
    // empty plain, the launch site and its hills gone)
    if (v.kind === 'ship' && v.mode === 'flight' && v.mission && CLIMB_STEPS.has(v.mission.step) && alt < edge * 0.5) c.closeMul = Math.max(alt < 3000 ? 0.7 : 0.5, c.closeMul);
    // and coming down to land, the same: the lander stays big enough to watch over the ground it is landing on (a player
    // zoomed out until it was a speck over an empty plain)
    if (v.kind === 'ship' && v.mode === 'flight' && v.mission && (v.mission.step === 'land_descent' || v.mission.step === 'land_burn') && alt < 20000) c.closeMul = Math.max(alt < 3000 ? 0.7 : 0.5, c.closeMul);
    if (launchZoomLock(v)) c.closeMul = 1;          // (and none at all until it is out of the air: see launchZoomLock)
    { const maxIn = v.kind === 'outpost' && v.mode === 'landed' ? 6 : v.kind === 'sat' ? 3.5 : 3; if (c.closeMul > maxIn) c.closeMul = maxIn; if ((v.kind === 'outpost' || v.kind === 'station') && c.closeMul < 0.3) c.closeMul = 0.3; }     // (the same limits as zooming by hand: a zoom left over from a rocket doesn't shrink a colony or station to a speck)
    scale = App.H * 0.42 / hv * c.closeMul;
    // on the pad at home the view uses the Base tab's own scale (the launch site's buildings are drawn at 0.55 of their
    // base size), so the pad, tower and rocket look the same size in both views; the tracking zoom takes over in the climb
    // (not only while it stands on the pad: the clamps letting go clears onPad, and the blend below then never ran, so
    // the view jumped in to the tracking zoom in the instant of liftoff)
    if (v.kind === 'ship' && v.body === HOME && (v.mode === 'landed' || v.mode === 'flight') && (v.onPad !== false || v.mode === 'flight') && padAlt < 400 && v.mission && CLIMB_STEPS.has(v.mission.step)) {
      const padScale = Math.max(Rn.baseK / 0.55, 56 / Math.max(1, size)) * c.closeMul, f = smooth01(padAlt / 400);
      scale = Math.exp(Math.log(padScale) + (Math.log(scale) - Math.log(padScale)) * f);
    }
    rot = Math.PI / 2 - up;
    // frame the rocket a little above centre on the pad, and let that offset fade out as it climbs (no jump at liftoff)
    const lift = v.kind === 'ship' && (v.mode === 'landed' || v.mode === 'flight') ? Math.min(size * 0.5, hv * 0.3) * Math.max(0, 1 - padAlt / (size * 4)) : v.kind === 'outpost' ? size * (v.mode === 'rails' ? 0 : 0.4 / Math.max(1, c.closeMul)) : 0;     // (zooming into a base keeps its ground where it was on screen)
    cx = a.x + Math.cos(up) * lift; cy = a.y + Math.sin(up) * lift;
    // on Solace's launch rail the rocket is drawn where the sled has it (see Rn.railPose): keep it in the frame
    const rlp = v.kind === 'ship' && Rn.railPose(v, UT);
    if (rlp) { cx += -Math.sin(up) * rlp.x + Math.cos(up) * rlp.y; cy += Math.cos(up) * rlp.x + Math.sin(up) * rlp.y; }
    // berthing at the station: frame the rocket and the station together (the module flies between them)
    if (v.kind === 'ship' && v.mission && v.mission.dest === 'station' && (v.mission.step === 'final' || v.mission.step === 'return')) {
      const st = St.stations(v.body)[0];
      // (only while both fit: a craft waiting its turn holds up to a few hundred metres back, and the midpoint then left it
      // off the screen at every zoom; past that the view eases over to centre on the craft)
      if (st) { const b2 = V.vAbs(st, UT), d = Math.hypot(b2.x - a.x, b2.y - a.y);
        if (d < 400) { const fit = App.H * 0.42 / ((d / 2 + size) * 1.15), f = Math.max(0, Math.min(1, (fit / scale - 0.7) / 0.3));
          cx += ((cx + b2.x) / 2 - cx) * f; cy += ((cy + b2.y) / 2 - cy) * f; } }
    }
    // landing at a colony: over the last stretch of the descent the view eases out to the colony's own framing, so the
    // lander is seen setting down on its pad, in the place the colony view will show it (no cut, no jump afterwards)
    if (v.kind === 'ship' && ((v._colFrame && v.mode === 'landed') || (v.mission && v.mission.site != null && v.mission.dest && v.mission.dest.endsWith('_surface') && v.landing === 'powered'))) {
      v._colFrame = true;      // (kept once it has touched down, after its mission is wrapped up)
      const base = G.S.vessels.find(x => x.kind === 'outpost' && x.body === v.body && x.mode === 'landed');
      // (only when it is coming down at the colony: framing a colony far round the curve with this craft's way up
      // showed the colony tilted)
      const ba = base && V.vAbs(base, UT);
      if (base && Math.hypot(ba.x - a.x, ba.y - a.y) < 5000) {
        const E = Rn.baseExtent(base), mid = Rn.baseMid(E, c.closeMul);
        const f = v.mode === 'landed' ? 1 : smooth01((1400 - alt) / 1200);
        const sCol = App.W / ((E.right - E.left) * 1.06) * Math.min(1.7, Math.max(1, (E.right - E.left) / 260));
        // (its end point is exactly the colony view's own framing, so handing the view to the colony changes nothing)
        const liftB = Rn.vesselSize(base) * 0.4 / Math.max(1, c.closeMul) + Math.max(0, alt) * 0.45;
        const ccx = ba.x + Math.cos(up - Math.PI / 2) * mid * Rn.BASE_DIR + Math.cos(up) * liftB, ccy = ba.y + Math.sin(up - Math.PI / 2) * mid * Rn.BASE_DIR + Math.sin(up) * liftB;
        // zoom out first, then slide over; the lander never leaves the middle of the view on the way
        const fS = v.mode === 'landed' ? 1 : smooth01((1500 - alt) / 600);
        scale = Math.exp(Math.log(scale) + (Math.log(v.mode === 'landed' ? sCol * c.closeMul : Math.min(scale, sCol * c.closeMul)) - Math.log(scale)) * fS);
        let dx2 = (ccx - cx) * f, dy2 = (ccy - cy) * f; const dl2 = Math.hypot(dx2, dy2) * scale, lim = 0.3 * Math.min(App.W, App.H);
        if (dl2 > lim && v.mode !== 'landed') { dx2 *= lim / dl2; dy2 *= lim / dl2; }
        cx += dx2; cy += dy2;
      }
    }
    // a surface base is framed on its whole site (modules, cargo yard and pads), not just the hub
    // (a long base opens a little closer in: drag sideways to look along it)
    if (v.kind === 'outpost' && tv.mode === 'landed') { const E = Rn.baseExtent(tv), mid = Rn.baseMid(E, c.closeMul); scale = App.W / ((E.right - E.left) * 1.06) * c.closeMul * Math.min(1.7, Math.max(1, (E.right - E.left) / 260)); cx += Math.cos(up - Math.PI / 2) * mid * Rn.BASE_DIR; cy += Math.sin(up - Math.PI / 2) * mid * Rn.BASE_DIR; }
    // a station is framed on its whole length (a ring at one end, the truss and wings at the other), not on its core
    if (v.kind === 'station') { scale = Math.min(scale, App.W * 0.94 / Rn.stationLen(v) * c.closeMul); const m = Rn.stationMid(v) * (D.SYS === 'vesper' ? Math.pow(Math.max(1, c.closeMul), -1.5) : 1); cx += Math.cos(up - Math.PI / 2) * m * STSIGN; cy += Math.sin(up - Math.PI / 2) * m * STSIGN; }
    // a sideways look along a station, base or the Ark (dragged with a finger), kept within the thing itself
    if (v.kind !== 'ship') {
      if (c.panId !== v.id) { c.panId = v.id; c.pan = 0; }
      const half = v.kind === 'outpost' && tv.mode === 'landed' ? (() => { const E = Rn.baseExtent(tv); return (E.right - E.left) / 2; })() : size * 0.6 + Rn.pierExtra(v);      // (a station's freight pier is in reach of the drag)
      const lim = Math.max(half * 0.5, half - App.W / 2 / scale * 0.6);
      c.pan = Math.max(-lim, Math.min(lim, c.pan || 0));
      cx += Math.cos(up - Math.PI / 2) * c.pan; cy += Math.sin(up - Math.PI / 2) * c.pan;
    }
    // zoomed out by hand, a close view stops before the planet would be drawn as the whole globe instead of the ground
    // close by (a different picture: the launch site, the grass and the sunset sky all went in one frame); further out
    // is the map's job
    { const s0 = scale; if (c.closeMul < 1 && B && B.R) scale = Math.max(scale, Math.min(scale / c.closeMul, 42000 / B.R));
      // (the zoom this view really has, limits included: the scenery behind the pad is drawn at it, eased like the
      // camera itself, so it grows and shrinks with the ground instead of sliding against it)
      c.zoomEff = c.closeMul * scale / s0; }
    // the upper climb: the close-up turns, step by step, into the map's own framing (zooming out, turning to the map's
    // way up, and sliding over to the planet's centre while the rocket stays in view), so the planet grows out of the
    // horizon instead of popping up all at once when the view hands over to the map
    Rn.setSkyAnchor(null); c.pullF = 0;
    if (ASCENT_PULLBACK && v.kind === 'ship' && v.mission && v.mission.step === 'ascent' && v.mode === 'flight' && !c.autoMap) {
      const pf = smooth01((alt - edge * 0.45) / (edge * 0.35));
      if (pf > 0) {
        Rn.setSkyAnchor({ x: a.x, y: a.y, f: pf });
        c.pullF = pf;                                                   // (the map's framing offset blends in too)
        const i = V.orbitInfo(v, UT), p = O.bodyAbs(v.body, UT);
        const r = Math.max(s.r, B.R * 1.6, i.escape ? B.soi * 0.3 : (isFinite(O.apoR(i.el)) ? O.apoR(i.el) : s.r));
        const ms = (App.H - UI.mapTop()) * 0.44 / r;
        scale = Math.exp(Math.log(scale) + (Math.log(Math.min(scale, ms)) - Math.log(scale)) * pf);
        const w = pf * Math.min(1, ms / scale);                          // (the rocket's offset on screen grows steadily)
        cx += (p.x - cx) * w; cy += (p.y - cy) * w;
        rot = rot + O.wrapPi(0 - rot) * pf;
      }
    }
    key = 'close' + v.id;
    // coming down to land: no stand-in planet far below (it showed as an outline in the upper air, then vanished); the
    // real ground simply comes into view on the way down
    const landingDown = v.kind === 'ship' && v.mission && /^land/.test(v.mission.step || '');
    App.closeSpace = landingDown ? null : alt > 9000 && v.kind === 'ship' ? { body: v.body, alt, fade: airF > 0 ? smooth01((alt - 9000) / 16000) : 1 } : !inAir && alt > 3000 ? { body: v.body, alt, fade: 1 } : null;
    // once the rocket is nearly out of the air, pull back to the far view where the orbit line takes shape
    // (the pull-back above has already brought the view to the map's own framing: a plain cut, no fade to black)
    if (ASCENT_PULLBACK && !c.autoMap && v.mission && v.mission.step === 'ascent' && alt > edge * 0.8) { c.autoMap = true; UI.setCamMode('map'); c.noFade = true; return updateCamera(dt); }
  } else {
    App.closeSpace = null; Rn.setSkyAnchor(null);
    if (c.mode === 'close') c.mode = 'map';
    // follow the active vessel into a new sphere of influence
    // (a cut, not a zoom: easing from a planet-sized view to a solar-system-sized one would fill the screen with the Sun)
    if (v && c.lastBody && v.body !== c.lastBody && c.focus && c.focus.type === 'body' && c.focus.id === c.lastBody) { UI.setCamMode('map'); c.snap = true; }
    // and re-frame the map as the mission moves on (after a capture the orbit is far smaller than the approach)
    const stepNow = v && v.mission ? v.mission.step : null;
    if (v && stepNow !== c.lastStep && c.focus && c.focus.type === 'body' && c.focus.id === v.body && v.body !== 'sol') UI.setCamMode('map');
    c.lastStep = stepNow;
    if (!c.focus) c.focus = v ? { type: 'vessel', id: v.id } : { type: 'body', id: HOME };
    let f = null;
    if (c.focus.type === 'vessel') { const fv = St.byId(c.focus.id); if (fv) f = V.vAbs(fv, UT); else c.focus = { type: 'body', id: HOME }; }
    let runView = null;
    if (c.focus.type === 'run') {
      // following a cargo run: the camera rides along and frames each part of the flight (planet close-ups for the
      // lift-off and the capture, the whole transfer between them)
      const rs = runStates.find(x => x.run === c.focus.run);
      if (rs) { f = rs.st.center || rs.st.pos; runView = rs.st.view; }
      else { const fr = c.focus.run; const far = fr && (fr.world || HOME); c.focus = { type: 'body', id: far && BODIES[far] ? (fr.t1 || G.S.freighters.includes(fr) ? far : HOME) : HOME }; c.zoom = App.H * 0.42 / (BODIES[c.focus.id].R * 3); }
    }
    if (!f) f = O.bodyAbs(c.focus.id, UT);
    cx = f.x + c.off.x; cy = f.y + c.off.y; scale = runView ? App.H * 0.42 / runView * (c.runMul || 1) : c.zoom; rot = 0;
    key = c.focus.type + (c.focus.id || (c.focus.run && c.focus.run.name));
  }
  c.lastBody = v ? v.body : null;
  // switching what the camera looks at: a small move glides; a big one (far across the screen, a big change of zoom,
  // or a turn of the view) cuts and fades in, so nothing streaks across the screen and the view never swings round
  // the same view whose framing suddenly changes a lot (a freighter's run going from a planet close-up to the whole
  // transfer, a ship changing sphere of influence, a mission step that frames differently...) is a cut too, unless it
  // is the player's own pinch or wheel
  const tNow = performance.now();
  // (a stage separation changes the framing too, but that is followed by easing, never a cut)
  const sepEase = v && sepRecent(v, 5000, tNow);
  if (c.lastKey === key && c.tgtScale > 0 && tNow - (c.userZoomAt || 0) > 400 && !sepEase &&
      (Math.abs(Math.log(scale / c.tgtScale)) > Math.log(2.5) || Math.abs(O.wrapPi(rot - (c.tgtRot || 0))) > 0.5)) { c.snap = true; if (!(c.noFade || tNow - (c.noFadeAt || -1e9) < 300)) c.fadeAt = tNow; }
  // the same view turning steadily (a colony carried round as its world spins, quickly under time warp): the camera
  // turns with it frame by frame instead of easing after it, so the ground never tilts and swings in view
  const dRot = c.lastKey === key && c.tgtRot != null ? O.wrapPi(rot - c.tgtRot) : 0;
  c.tgtScale = scale; c.tgtRot = rot;
  const keyMode = c._keyMode !== undefined && c._keyMode !== c.mode; c._keyMode = c.mode;     // (the view switched close <-> map)
  if (c.lastKey !== key && c.lastCx != null) {
    const sc0 = c.scale > 0 && isFinite(c.scale) ? c.scale : scale;
    const jump = Math.hypot((c.lastCx - cx) * sc0, (c.lastCy - cy) * sc0) / Math.max(1, App.W, App.H);
    const zr = Math.abs(Math.log(sc0 / scale)), dr = Math.abs(O.wrapPi(rot - (c.rot || 0)));
    if (jump > 0.35 || zr > Math.log(2.5) || dr > 0.3) { c.snap = true; if (!c.noFade && !keyMode && !(performance.now() - (c.noFadeAt || -1e9) < 300)) c.fadeAt = performance.now(); }
    else { c.lagX = (c.lastCx - cx); c.lagY = (c.lastCy - cy); }
  }
  if (c.lastCx == null) c.snap = true;          // the very first frame: start framed, not easing in from the default zoom
  c.lastKey = key;
  const snapped = !!c.snap;
  const rot0 = c.rot || 0, scale0 = c.scale;
  if (!snapped && Math.abs(dRot) < 0.5) c.rot += dRot;
  if (c.snap) { c.snap = false; c.scale = scale; c.rot = rot; c.lagX = c.lagY = 0; }
  const k = Math.min(1, dt * (sepEase ? 0.9 : 4));
  c.lagX = (c.lagX || 0) * (1 - k); c.lagY = (c.lagY || 0) * (1 - k);
  // never trail more than a couple of screens behind the target (long jumps would otherwise show empty space)
  const lagMax = 1.5 * Math.max(App.W, App.H) / Math.max(1e-30, c.scale || scale), lagNow = Math.hypot(c.lagX, c.lagY);
  if (lagNow > lagMax) { c.lagX *= lagMax / lagNow; c.lagY *= lagMax / lagNow; }
  if (!(c.scale > 0) || !isFinite(c.scale)) c.scale = scale;
  c.scale = Math.exp(Math.log(c.scale) + (Math.log(scale) - Math.log(c.scale)) * k);
  c.rot = c.rot + O.wrapPi(rot - c.rot) * k;
  { const zt = c.mode === 'close' && c.zoomEff > 0 ? c.zoomEff : 1; c.zoomVis = snapped || !(c.zoomVis > 0) ? zt : Math.exp(Math.log(c.zoomVis) + (Math.log(zt) - Math.log(c.zoomVis)) * k); }
  limitCamera(c, rot0, scale0, dt, snapped);
  c.lastCx = cx + c.lagX; c.lastCy = cy + c.lagY;
  // in the map, centre below the readouts at the top (name, time warp, altitude...) so orbit markers never sit under them
  if (!(App.hudBT > 0)) App.hudBT = 0;
  if ((App.hudBT -= dt) <= 0) { App.hudBT = 0.5; App.hudB = (() => { const t = document.getElementById('hud-tel'), cv = document.getElementById('cv'); if (!t || !cv || document.getElementById('hud').hidden) return 0; return Math.max(0, t.getBoundingClientRect().bottom - cv.getBoundingClientRect().top); })(); }
  const oyT = (c.mode === 'map' ? 1 : c.pullF || 0) * (App.hudB || 0) / 2;
  c.oy = c.oy == null || snapped ? oyT : c.oy + (oyT - c.oy) * k;
  Rn.setView(c.lastCx, c.lastCy, c.scale, c.rot, App.W, App.H, c.oy);
}

// ---------------------------------------------------------------- simulation step
// ================================================================ the time governor
// One place decides how fast the clock runs, once a frame (govern()); everything else reads its answer (App.gov):
// auto warp's pick, the cap on a speed picked by hand, how fast a fast-forward to the next event may go, and why.
// Two kinds of rule:
//  · correctness, for every flight whoever you're watching: never step past any flight's next event (a flight that is
//    planning a burn, waiting for your go or turning to burn reports an event "now", so the clock holds for it); at
//    most 10x while anything flies under physics (physics always steps in fixed 0.02 s of game time, so the clock's
//    speed changes how fast a burn plays out, never its result: the cap only bounds the work per frame)
//  · presentation, which only ever slows things: real time on the pad and the low climb, around staging and
//    separations, a delivery, a powered landing; gentle rates near a planet; and, watching something up close while
//    missions fly in the background, a pace that keeps that view calm
// After each step simulate() checks the first rule held (dev console warning if not; the test bots fail on it).
// Every rocket with a mission flies itself, watched or not: several missions can be under way at once.
const flyingAll = () => G.S.vessels.filter(x => x.kind === 'ship' && !x.gone && x.mode !== 'docked' && x.mission &&
  ((x.mission.step !== 'done' && x.mission.step !== 'failed') || (x.mode === 'flight')) && !(x !== St.active() && St.returning(x)));
// Each mission flies on a clock of its own (its "lane"). The craft you are watching sets the game clock (G.S.ut); every
// other mission carries its own time (x.clock) and is flown on at its own pace, so a launch you watch in real time no
// longer holds a Rubra cruise to real time, and a background launch no longer drags your view's clock down (the
// clock used to be slowed for whatever any rocket needed, and sped up and slowed down with each of them in turn).
// Picking a craft to watch moves the game clock to that craft's time. Craft on rails are drawn at the game clock (their
// orbits are exact at any time); a craft under power near a world is drawn turned with that world, so it stays over the
// right piece of ground (see V.vState).
let LANE = null, laneWatch = null;      // the background mission being flown right now (see laneStep), else null; and the craft being watched meanwhile
const controlled = () => LANE ? [LANE] : flyingAll().filter(x => x.clock == null);
// keep one rule: the watched craft (if it is a flying mission) has no clock of its own, every other flying mission has one
function syncLanes() {
  const S = G.S, a = St.active(), all = flyingAll();
  for (const x of all) if (x !== a && x.clock == null) { x.clock = S.ut; x.lane = { warp: 0, warpTo: null, rate: 1 }; }
  for (const x of S.vessels) if (x.clock != null && x !== a && !all.includes(x)) { delete x.clock; delete x.lane; }      // (its mission is over)
  if (a && a.clock != null) {
    const t = a.clock; delete a.clock; delete a.lane;
    if (Math.abs(t - S.ut) > 1) {
      S.ut = t; App.warpTo = null; App.warpInfo = null;
      if (App.tab === 'flight') { App.cam.snap = true; App.cam.fadeAt = performance.now(); }
    }
  }
}
// fly one background mission on by a frame, on its own clock: the same flight code as ever, run as if on the Base
// tab with auto warp (unwatched burns as kicks, coasts fast-forwarded to its next event, launches in real time)
function laneStep(x, realDt) {
  const S = G.S, L = x.lane || (x.lane = { warp: 0, warpTo: null, rate: 1 });
  const keep = { ut: S.ut, active: S.active, warp: S.warp, auto: S.autoWarp, warpTo: App.warpTo, rate: App.rate, gov: App.gov, eff: App.warpEff, tab: App.tab, info: App.warpInfo };
  S.ut = x.clock; S.active = null; S.warp = L.warp; S.autoWarp = true; App.warpTo = L.warpTo; App.rate = L.rate; App.tab = 'base';
  delete x.clock; LANE = x; laneWatch = keep.active;
  try { simulate(realDt); }
  catch (e) { console.error(e); }
  finally {
    LANE = null; laneWatch = null;
    if (St.byId(x.id)) { x.clock = S.ut; L.warp = S.warp; L.warpTo = App.warpTo; L.rate = App.rate; }
    S.ut = keep.ut; S.active = keep.active; S.warp = keep.warp; S.autoWarp = keep.auto; App.warpTo = keep.warpTo; App.rate = keep.rate; App.gov = keep.gov; App.warpEff = keep.eff; App.tab = keep.tab; App.warpInfo = keep.info;
  }
}
function nextEvent() {
  const S = G.S, v = St.active();
  let t = v ? V.nextEventTime(v, S.ut) : Infinity;
  // ships in the background: a gate (waiting for your go) holds that ship, not the clock
  for (const x of controlled()) if (x === v || !((x.mission && x.mission.gate) || x.stageReady)) t = Math.min(t, V.nextEventTime(x, S.ut));
  return t;
}
const isPowered = x => x.mode === 'flight' || (x.mode === 'landed' && x.throttle > 0);
// a stage dropped within the last ms milliseconds (never "in the future")
function sepRecent(x, ms, now = performance.now()) { const d = x && x._sepAt != null ? now - x._sepAt : -1; return d >= 0 && d < ms; }
function govern() {
  const S = G.S, v = St.active(), flying = controlled(), why = [], PH = St.PHYS_WARP_MAX, TOP = St.WARPS.length - 1;
  const g = { flying, event: nextEvent(), physics: flying.some(isPowered), why, autoIdx: 0, coast: false, capIdx: TOP, rateCap: 1e5 };
  // ---- the cap on a speed picked by hand: every flight's moments that must play out slowly
  for (const x of flying) {
    const m = x.mission, step = m && m.step; let c = TOP;
    if (step === 'transfer_plan' || step === 'correct_plan' || (m && (m.search || m.lsearch))) { c = 0; why.push(`${x.name}: planning`); }
    if (x === v && ((m && m.gate) || x.stageReady)) { c = 0; why.push(`${x.name}: waiting for you`); }
    if (x.gentle || (m && m.seq && S.ut - m.seq.t0 < 30)) { c = 0; why.push(`${x.name}: delivery`); }
    if (x.mode === 'landed' && (x.throttle > 0 || (step === 'launch' && m.t0 != null))) { c = 0; why.push(`${x.name}: lift-off`); }
    if (x.mode === 'flight') {
      const alt = V.altitude(x, S.ut);
      if (alt < 2500 || V.stageSecondsLeft(x) < 4 || sepRecent(x, 6500)) { c = 0; why.push(`${x.name}: low or staging`); }
      else c = Math.min(c, x.landing || step === 'final' ? 1 : (x.burning || x.throttle > 0 || x.auto === 'ascent') ? 2 : PH);
    }
    if (step === 'final' && (m.dest === 'station' || m.dest === 'ark')) c = Math.min(c, 1);
    g.capIdx = Math.min(g.capIdx, c);
  }
  // ---- fast-forward pace (game s per real s): gentle near a planet, fast between them, calm for a close view
  for (const x of [v, ...flying]) if (x && x.mission) {
    const far = V.altitude(x, S.ut) > BODIES[x.body].R * 4;
    g.rateCap = Math.min(g.rateCap, x.mission.dest === 'sub' ? 15 : x.body === 'sol' || x.mission.step === 'window' ? 2.5e5 : far ? 3000 : x.manual ? 120 : 600);
  }
  // a long wait never takes more than several seconds of yours: the pace eases as the event comes near
  if (v && v.mission && v.mode === 'rails' && !v.mission.gate && !v.stageReady && g.rateCap > 15 && !flying.some(x => x.mode === 'flight')) {
    const rem = Math.min(g.event, V.nextEventTime(v, S.ut)) - S.ut;
    if (isFinite(rem) && rem > 0) g.rateCap = Math.max(g.rateCap, Math.min(2.5e5, rem / 6));
  }
  // watching something else up close while missions fly in the background: their pace keeps that view calm (its orbit
  // or its world's turn no faster than ~2 degrees a second); it speeds up again as soon as you look away
  if (v && App.tab === 'flight' && App.cam.mode === 'close' && !(v.kind === 'ship' && v.mission && flying.includes(v))) {
    let per = Infinity;
    if ((v.mode === 'rails' || v.mode === 'docked') && v.el) per = O.period(v.el);
    else if (v.mode === 'landed' && BODIES[v.body].rot) per = Math.abs(BODIES[v.body].rot);
    if (isFinite(per) && per > 0) { g.rateCap = Math.min(g.rateCap, Math.max(8, per * 0.035 / O.TAU)); why.push('calm close view'); }
  }
  // following a freighter or lifter up close: the same calm pace, from an orbit at its height over the world below it
  // (near the station, under heavy warp the station and the freighter docking with it whirled round the planet and the
  // view swung about every second; the run itself keeps real time, so slowing the clock costs it nothing)
  if (App.tab === 'flight' && App.cam.mode === 'close' && App.cam.focus && App.cam.focus.type === 'run') {
    const rs = runStates.find(x => x.run === App.cam.focus.run);
    if (rs && rs.st && rs.st.pos) {
      let per = Infinity;
      for (const b of [rs.st.body, rs.st.from, rs.st.to]) {
        if (!b || !BODIES[b] || !BODIES[b].mu || !BODIES[b].R) continue;
        const P = O.bodyAbs(b, G.S.ut), d = Math.hypot(rs.st.pos.x - P.x, rs.st.pos.y - P.y);
        if (d < BODIES[b].R * 6) per = Math.min(per, O.TAU * Math.sqrt(d * d * d / BODIES[b].mu));
      }
      if (isFinite(per)) { g.rateCap = Math.min(g.rateCap, Math.max(8, per * 0.035 / O.TAU)); why.push('calm freighter view'); }
    }
  }
  // ---- auto warp's pick (S.warp index) and whether it fast-forwards to the next event
  if (v && v.gone) { g.autoIdx = 0; why.push('watching a stage break up'); }
  else {
    const onPad = v && v.kind === 'ship' && v.mission && v.mission.step === 'launch' && v.mission.t0 == null && v.mode === 'landed';
    if (!v || v.kind !== 'ship' || !v.mission || App.tab !== 'flight' || (onPad && flying.some(x => x !== v))) {
      // watching something else: missions in the background get on with it - their powered parts under physics (10x),
      // their coasts fast-forwarded to the next event at the pace above
      const bg = flying.filter(x => x.mission && !x.mission.gate && !x.stageReady);
      if (bg.length) { if (g.physics) { g.autoIdx = PH; why.push('background flight under physics'); } else g.coast = true; }
    } else {
      const m = v.mission, b = BODIES[v.body], edge = b.atm ? b.atm.h : 30e3, alt = V.altitude(v, S.ut); let w = 0;
      if (m.step === 'launch' || v.mode === 'landed' || v.stageReady || m.gate) w = 0;
      else if (v.landing) w = alt > 4000 ? 3 : alt > 400 ? 2 : 0;          // the high part of a powered descent is a long, slow drop
      else if (m.dest === 'sub') { w = v.mode !== 'flight' ? 0 : alt < 3e3 ? 0 : alt < 25e3 ? 1 : 2; if (v.mode === 'rails') g.coast = true; }   // a sounding hop: watch the climb, glide quickly over the top
      else if (v.mode === 'flight') {
        // the climb is the show: real time up through the clouds, then only gently faster (2x in the air, 4x above it)
        if (m.step === 'ascent') w = alt < 12000 ? 0 : alt < edge * 0.6 ? 1 : 2;
        else if (m.step === 'reentry') w = alt < 12e3 ? 1 : 3;
        else w = 2;                                                           // burns in space (4x)
        if (V.stageSecondsLeft(v) < 4 || sepRecent(v, 6500)) w = 0;   // staging in real time
      }
      else if (m.step === 'reentry') w = alt > edge ? 4 : 3;                 // falling into the air: a steady 10x, watched
      else if (v.gentle || (m.seq && S.ut - m.seq.t0 < 30)) w = 0;          // a delivery and the stage turning away from it
      else g.coast = true;
      if (flying.some(x => x !== v && x.mode === 'flight') && w === 0 && v.mode === 'rails') w = 3;
      g.autoIdx = w;
    }
  }
  // a rocket on the pad, counting down or in the first part of its climb always runs in real time, whatever else is
  // waiting and whichever craft you're looking at
  { const f = St.flying(); if (f && f.kind === 'ship' && flying.includes(f) && (f.mode === 'landed' || (f.mode === 'flight' && V.altitude(f, S.ut) < 2500))) { g.autoIdx = 0; g.coast = false; why.push(`${f.name}: launch in real time`); } }
  if (g.physics) { g.coast = false; g.autoIdx = Math.min(g.autoIdx, PH); }
  return (App.gov = g);
}
// the readers: auto warp's pick (setting S.warp / starting a fast-forward), the cap on a hand-picked speed, the pace
function autoWarp() {
  const S = G.S, g = App.gov;
  if (!S.autoWarp) return;
  S.warp = g.autoIdx;
  if (!g.coast) App.warpTo = null;
  else if (App.warpTo == null && isFinite(g.event) && g.event - S.ut > 8) App.warpTo = g.event;
}
function warpCap() { return App.gov ? App.gov.capIdx : St.WARPS.length - 1; }
function autoRate() { return App.gov ? App.gov.rateCap : 1e5; }
const smoothRain = r => Math.max(0, Math.min(1, (r - 0.05) / 0.6));
function simulate(realDt) {
  if (!LANE) {
    syncLanes();
    simulateOne(realDt);
    // then every background mission, each on its own clock
    for (const x of flyingAll()) if (x.clock != null && St.byId(x.id)) laneStep(x, realDt);
    return;
  }
  simulateOne(realDt);
}
function simulateOne(realDt) {
  govern(); autoWarp();
  // landers being scrapped at a colony: the robots work in real time (about 45 s of cutting however fast the clock
  // runs, so it can be watched under warp; paused when the game is); when they're done the metal is salvaged and the
  // lander is gone
  // (old saves carry a game-time start, t0; newer ones a real-time wait while the module comes off)
  const scrapDt = Math.min(realDt, realDt * (App.rate || 0), 0.25);
  if (!LANE) for (const x of G.S.vessels) if (x.scrap) {
    const sc = x.scrap;
    if (sc.look != null) { sc.look -= scrapDt; if (sc.look <= 0) delete sc.look; }    // let it settle on the pad for a moment
    // watching it: over to the colony's view (it can't be picked once it's being scrapped, so the view can't stay on it)
    if (sc.look == null && G.S.active === x.id) {
      const base = St.byId(sc.base) || St.worldBase(x.body);
      if (base) {
        G.S.active = base.id; if (App.tab === 'flight') { UI.setCamMode('close'); App.cam.closeMul = 1; App.cam.snap = true; }
        UI.invalidatePanel(); St.save();
      }
    }
    if (sc.wait != null) { sc.wait -= scrapDt; if (sc.wait > 0) continue; delete sc.wait; }
    else if (sc.t0 != null && G.S.ut < sc.t0) continue;
    sc.done = Math.min(sc.dur, (sc.done || 0) + scrapDt);
  }
  if (!LANE) for (const x of G.S.vessels.slice()) if (x.scrap && (x.scrap.done || 0) >= x.scrap.dur) {
    const base = St.byId(x.scrap.base) || St.worldBase(x.body), m = St.salvageLander(x, base);
    if (G.S.active === x.id && base) G.S.active = base.id;
    St.removeVessel(x); UI.toast(`${x.name} scrapped at the ${base ? base.name : BODIES[x.body].name}${m ? ` · +${m} metal ${St.yardOpen() ? 'in its yard' : 'salvaged'}` : ''}`, 'good'); UI.invalidatePanel(); St.save();
  }
  const S = G.S, v = St.active();
  // (not while it is in the close-up next to what you are watching: it would visibly jump)
  if (!LANE) for (const x of S.vessels) if (x.spread && S.ut >= x.spreadAt) {
    const near = App.cam.mode === 'close' && v && v.body === x.body && v.mode === 'rails' && (() => { const a = V.vAbs(v, S.ut), b = V.vAbs(x, S.ut); return Math.hypot(a.x - b.x, a.y - b.y) < 5e3; })();
    if (!near) V.spreadSat(x, S.ut);
  }
  const wPick = S.autoWarp ? S.warp : Math.min(S.warp, warpCap());          // (a hand-picked speed, held to what is safe right now)
  const ships = controlled();
  if (v && v.kind === 'ship' && v.mode !== 'docked' && !ships.includes(v)) ships.push(v);
  for (const x of ships) {
    V.control(x, S.ut, realDt);
    // a ship you are not watching makes its burns as instant kicks on rails, so your own flight keeps its time warp
    if (x.mode === 'rails' && x.throttle > 0 && (x !== v || App.tab !== 'flight') && V.impulseBurn(x, S.ut)) continue;     // (on the Base tab nothing is watched)
    if (x.mode === 'rails' && x.throttle > 0) V.toFlight(x, S.ut);
  }
  // (the event as it stands now, after the flights' controls ran: a mission that has just moved on to its next step this
  // frame has a new event, and checking against the old one reported skips that never happened)
  const powered = ships.filter(isPowered), evBefore = nextEvent(), ut0 = S.ut;
  let gameDt = null;
  if (powered.length) {
    // under physics time runs at most 10x; a speed you picked yourself is kept (it applies again once the burn is over)
    if (S.autoWarp && S.warp > St.PHYS_WARP_MAX) S.warp = St.PHYS_WARP_MAX;
    App.warpTo = null;
    App.warpEff = Math.min(wPick, St.PHYS_WARP_MAX);
    gameDt = realDt * St.WARPS[App.warpEff];
    const n = Math.max(1, Math.ceil(gameDt / 0.02)), h = gameDt / n;
    for (let i = 0; i < n; i++) {
      for (const x of powered) if (St.byId(x.id) && isPowered(x)) V.physStep(x, h, S.ut);
      S.ut += h;
      // controls run every few substeps; precise burns (and landings) every substep
      for (const x of ships) if (St.byId(x.id) && x.mode !== 'rails' && (i % 5 === 4 || (x.auto === 'node' && x.burning) || x.landing)) V.control(x, S.ut, i % 5 === 4 ? h * 5 : h);
      if (!powered.some(x => St.byId(x.id) && isPowered(x))) { S.ut += h * (n - i - 1); break; }
    }
  } else {
    App.warpEff = S.autoWarp ? null : wPick;
    if (App.warpTo != null) {
      const rem = Math.min(App.warpTo, nextEvent()) - S.ut;
      if (rem <= 0.3 || !ships.length) App.warpTo = null;
      else gameDt = Math.min(rem, Math.max(realDt, Math.min(rem * realDt * 2.5, autoRate() * realDt)));
    }
    if (gameDt == null) {
      gameDt = realDt * St.WARPS[wPick];
      const te = nextEvent();
      // stop warping at the event, but never slower than real time
      // (auto warp drops to real time at the event; a speed you set yourself carries on once the event has passed)
      if (S.ut + gameDt > te) { gameDt = Math.max(realDt, te - S.ut); if (S.warp > 0 && S.autoWarp) S.warp = 0; }
    }
    S.ut += gameDt;
    // the governor's first rule: no step past a flight's event (a step never runs slower than real time, so it may
    // land up to one real frame past an event that was already due)
    if (G.S.dev && ut0 <= evBefore && S.ut > evBefore + Math.max(realDt, 0.3) + 1e-6) console.warn(`time governor: stepped ${(S.ut - evBefore).toFixed(1)} s past an event (${App.gov.why.join('; ') || 'no reason'})`);
  }
  App.rate = (App.rate || 1) * 0.85 + 0.15 * (gameDt / Math.max(1e-3, realDt));
  // coasting above the atmosphere goes back "on rails"
  for (const x of ships) {
    if (St.byId(x.id) && x.mode === 'flight' && x.throttle === 0 && !x.landing) {
      const s = V.vState(x, S.ut);
      if (s.r > BODIES[x.body].hitR) V.toRails(x, S.ut);
    }
  }
  for (const x of S.vessels.slice()) {
    if (LANE ? x !== LANE && !St.returning(x) : x.clock != null && !St.returning(x)) continue;      // (each mission's own clock: see laneStep)
    if (LANE && x !== LANE && x.id === laneWatch) continue;
    if (x !== v && St.returning(x)) {
      // nobody is watching this stage: it comes down at once
      UI.stageReturned(x, x.recover ? 'recovered' : BODIES[x.body].atm ? 'burnup' : 'impact');
      continue;
    }
    if (x.mode === 'rails') {
      const flown = x === v || ships.includes(x);
      const r = V.railsUpdate(x, S.ut, flown);
      if (r === 'destroyed') {
        if (St.returning(x)) UI.stageReturned(x, x.recover ? 'recovered' : BODIES[x.body].atm ? 'burnup' : 'impact');
        else { UI.toast(`${x.name} entered the atmosphere of ${BODIES[x.body].name} and was lost`, 'bad'); St.removeVessel(x); }
      }
      if (r === 'flight' && x === v && S.autoWarp) S.warp = 0;
    } else if (x.mode === 'docked') {
      const st = St.byId(x.dockedTo);
      if (st) { x.el = st.el; x.body = st.body; } else { x.mode = 'rails'; x.pred = null; }
    }
  }
}

// the STAGE button: if nobody presses it for a while, the flight computer takes over
function stageTimer(dt) {
  const v = St.active();
  // only a stage burning out on the climb is urgent (in orbit it can wait as long as you like)
  if (!v || !v.stageReady || !(v.mission && v.mission.step === 'ascent' && v.mode === 'flight')) { App.stageWait = 0; return; }
  App.stageWait = (App.stageWait || 0) + dt;
  if (App.stageWait > 15) { doStage(v); UI.toast('Range safety staged for you'); }
}
function doStage(v) {
  if (!v.stageReady) return;
  v.stageReady = false; App.stageWait = 0;
  V.stage(v);
}
$('hud-stage').addEventListener('click', () => {
  initAudio(); const v = St.active(); if (!v) return;
  if (v.stageReady) { doStage(v); UI.buzz(25); return; }
  if (V.passGate(v)) { sfx.click(); UI.buzz(20); G.S.warp = 0; App.warpTo = null; UI.invalidatePanel(); UI.updateHUD(); }
});

// ---------------------------------------------------------------- bookkeeping
let slow = 0, approachT = 0;
function bookkeeping(dt) {
  // a climb is timed from liftoff to the moment the pad frees (the end of the ascent)
  for (const v of G.S.vessels) if (v.liftUT != null && v.mission && v.mission.step !== 'launch' && v.mission.step !== 'ascent') St.timeClimb(v);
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
      if (i.stable && !S.stats.orbit[v.body]) { S.stats.orbit[v.body] = true; if (v.id === S.active && v.body !== 'sol') UI.toast(`Orbit achieved around ${BODIES[v.body].name}!`, 'good'); }      // (not on leaving for another planet: that 'orbit of the Sun' is just the cruise)
    }
  }
  for (const p of St.tickSurveys()) { sfx.done(); UI.surveyDone(p); St.save(); }
  St.tickFreight(Date.now(), (e, f, got, c) => { UI.freightEvent(e, f, got, c); St.save(); });
  St.tickComplex(Date.now(), (e, r, x, y) => { UI.complexEvent(e, r, x, y); St.save(); });
  if (St.ensureArk(S.ut)) { UI.toast('The Ark\'s docking frame is in orbit · Missions tab for the build', 'good'); St.save(); }
  let hauled = null;          // (tender unloads: one toast for them all, after a night away too)
  for (const ev of (G.events || []).splice(0)) {
    if (ev.e === 'wreck') { /* (no toast: 44 in one evening's play log. The Salvage Yard card shows its wreck sites) */ }
    else if (ev.e === 'haul') (hauled = hauled || {})[ev.k] = (hauled[ev.k] || 0) + ev.amt;
    else if (ev.e === 'arkSection') { UI.toast(`The Ark's ${ev.sec.name.toLowerCase()} is complete`, 'good'); sfx.section && sfx.section(); St.save(); UI.invalidatePanel(); }
  }
  if (hauled) { UI.toast(`Unloaded at the Ark's depot cluster · ${Object.keys(hauled).map(k => `${UI.fmt(hauled[k])} ${{ he3: 'He-3', fuel: 'fuel', sleepers: 'sleepers' }[k]}`).join(' · ')}`, 'good'); St.save(); UI.invalidatePanel(); UI.refreshPage(); }
  St.recalc();
  St.checkGoals(gs => { sfx.goal(); UI.buzz(30); UI.goalDone(gs); St.save(); });
  UI.updateTop();
  UI.updateHUD();
  document.querySelector('#tabs [data-tab="base"]').classList.toggle('dot', S.survey.runs.length < St.surveySlots() && St.surveyList(1).some(p => St.canAfford(p.cost)));
  UI.refreshPanel();
  UI.pageTick();
}

// ---------------------------------------------------------------- offline catch-up (economy runs in real time)
let lastReal = Date.now();
// The sky runs on its own clock: at normal speeds it is the game clock, but when time flies faster than a day per
// ~24 s it becomes a steady time-lapse (the sun sweeps the sky smoothly instead of strobing or spiralling); when the
// warp ends it runs on, a little faster, to the right time of day and then locks back on.
let bSun = null, bSunAt = 0, skyUT = null, skyAt = 0, skyCut = false;
const SKY_CAP = 900;
let skyTab = null;
function skyClock(now, dt) {
  const UT = G.S.ut;
  if (skyUT != null && now === skyAt) return skyUT;
  if (skyUT == null || now - skyAt > 5000 || UT < skyUT) { skyUT = UT; skyCut = true; }
  // coming to the Base tab from another one, a sky well behind the game clock cuts straight to the time of day: the
  // view is changing anyway, and catching up in front of you looked like a sunset in fast-forward
  if (App.tab === 'base' && skyTab !== 'base' && UT - skyUT > 600) { skyUT = UT; skyCut = true; }
  skyTab = App.tab;
  skyAt = now;
  const behind = UT - skyUT;
  if (behind <= 0) return skyUT;
  // looking at the base while missions warp time in the background: the sky keeps an unhurried, real-time pace (no
  // sudden quick sunsets); it catches up with the game clock when you next look at a flight (a cut anyway)
  if (App.tab === 'base') {
    if ((App.rate || 1) > 1.01) { skyUT = Math.min(UT, skyUT + Math.min(0.1, dt) * 1.5); return skyUT; }
    // warp over: the sky catches up gradually, never faster than 15x;
    // whole days it is behind are skipped first (the same time of day, so nothing changes on screen), so it never
    // races through day and night to catch up
    const day = Math.abs(BODIES[HOME].rot);
    if (behind > day) skyUT += Math.floor(behind / day) * day;
    // (15x: a sunset takes the best part of a minute, as a sunset should look; it was 120x, a few seconds)
    skyUT = Math.min(UT, skyUT + Math.min(0.1, dt) * 15);
    return skyUT;
  }
  const fast = (App.rate || 1) > SKY_CAP;
  // back at a normal speed: go straight to the real time of day (baseSun eases the light over a moment). Running on
  // as a quick time-lapse looked like the sun racing round the sky during a countdown.
  if (!fast) { if (behind > 1800) skyCut = true; skyUT = UT; return skyUT; }
  const step = SKY_CAP * Math.min(0.1, dt);
  skyUT = behind <= step ? UT : skyUT + step;
  return skyUT;
}
function baseSun(now, dt) {
  const tgt = Rn.siteSun(skyClock(now, dt));
  // (a big jump of the sky clock, like coming to the base after a fast flight, is a clean cut to the new time of day,
  // never a sunset squeezed into a third of a second)
  if (!bSun || now - bSunAt > 500 || skyCut) { bSun = { ...tgt }; skyCut = false; }
  else { const a = 1 - Math.exp(-dt / 0.35); for (const k of ['elev', 'day', 'dusk', 'h', 'mElev', 'mH', 'mLit']) bSun[k] += (tgt[k] - bSun[k]) * a; bSun.rising = tgt.rising; }
  bSunAt = now;
  return bSun;
}
// missions in flight while the app was closed carry on as they would have with it open on the Base tab: each second
// away is a second of background flying (coasts warped on at the usual rates, unwatched burns as kicks or 10x physics).
// A first quick burst (~0.6 s) usually covers it all. A long trip can need more than that (planning a transfer to
// another planet alone takes about a second of work), so the rest carries on over the next frames behind a "catching
// up" note with a progress bar, at a steady frame rate, until every second away has been flown; then the
// welcome-back note lists what happened. (Before, whatever the burst didn't get through was simply lost: a ship on
// its way to Rubra sat at Terra all night.)
const CATCH_MS = 600, CATCH_FRAME_MS = 40, CATCH_MAX_MS = 30000;
let catchJob = null;
const catchLive = () => flyingAll().filter(x => !(x.mission && x.mission.gate) && !x.stageReady);
function startCatch(away) {
  const S = G.S;
  if (away > 60) for (const x of S.vessels) if (x.scrap) x.scrap.done = x.scrap.dur;   // the robots kept cutting while you were away
  if (away < 5 || !catchLive().length) { S.catchLeft = 0; return null; }
  return { away, left: away, spent: 0, log: [], before: flyingAll().map(x => ({ id: x.id, name: x.name, dest: x.mission.dest, step: x.mission.step, body: x.body })) };
}
// fly the job on for up to ms of real time; true when it is done (every second flown, nothing left flying, or out of time)
function runCatch(job, ms) {
  const S = G.S, tab = App.tab, aw = S.autoWarp, t0 = performance.now();
  UI.setToastSink(job.log); App.tab = 'base'; S.autoWarp = true;
  try {
    // coasting, a step can cover a lot of the time away at once (it warps to the next event anyway, at the same
    // rates); anything flown under physics goes a second at a time
    while (job.left > 0 && performance.now() - t0 < ms) {
      const powered = flyingAll().some(x => x.mode === 'flight' || (x.mode === 'landed' && x.throttle > 0) || (x.mode === 'rails' && x.throttle > 0));
      const dt = powered ? 1 : Math.min(job.left, 30);
      simulate(dt); job.left -= dt;
      if (!catchLive().length) { job.left = 0; break; }
    }
  } catch (e) { console.error(e); job.left = 0; }
  finally { UI.setToastSink(null); App.tab = tab; S.autoWarp = aw; S.warp = 0; App.warpTo = null; }
  job.spent += performance.now() - t0;
  if (job.spent > CATCH_MAX_MS) job.left = 0;
  S.catchLeft = Math.max(0, job.left);           // (closed again part-way: the rest is added to the next time away)
  return job.left <= 0;
}
// one line per flight that got somewhere: where it ended up, not every event on the way
function catchLines(job) {
  if (!job) return [];
  const where = id => BODIES[id] ? BODIES[id].name : id;
  const lines = [];
  for (const b0 of job.before) {
    const x = St.byId(b0.id), m = x && x.mission, dest = D.DESTS[b0.dest], to = dest ? dest.short : b0.dest;
    let st;
    if (!x || m.step === 'done' || St.RETURNING.has(m.step)) st = /_surface$/.test(b0.dest) ? 'landed' : 'arrived';
    else if (m.step === 'failed') st = 'failed';
    else if (m.step === b0.step && x.body === b0.body) continue;          // (no further along: not worth a line)
    else if (m.gate) st = 'waiting for your go';
    else if (['window', 'phase_wait'].includes(m.step)) st = 'waiting for its window';
    else if (x.body !== b0.body) st = `now at ${where(x.body)}`;
    else st = 'on its way';
    lines.push(`${b0.name} → ${to}: ${st}`);
  }
  return lines.length > 8 ? [...lines.slice(0, 7), `+${lines.length - 7} more flights`] : lines;
}
function catchUp(show) {
  const now = Date.now(), S = G.S, away = Math.min(St.OFFLINE_CAP, Math.max(0, (now - lastReal) / 1000));
  lastReal = now;
  if (catchJob) { catchJob.left += away; return; }          // (back again while still catching up: just more to fly)
  if (away < 2) return;
  const job = startCatch(Math.min(St.OFFLINE_CAP, away + (S.catchLeft || 0)));
  const before = { ...S.res };
  St.recalc(); St.econTick(away, St.awaySci(away), true);
  let runs = 0; St.tickFreight(now, e => { if (e === 'home') runs++; }); St.tickComplex(now, e => { if (e === 'home' || e === 'ark') runs++; });
  const d = k => S.res[k] - before[k], full = S.res.metal >= G.R.metalCap - 1 || S.res.fuel >= G.R.fuelCap - 0.1;
  const gained = d('metal') >= 1 || d('fuel') >= 0.1 || d('science') >= 1 || d('he3') > 0.05 || runs > 0;
  const line = (k, cls, unit, min) => d(k) >= min ? `<b class="${cls}">+${UI.fmt(d(k))}${unit}</b><br>` : '';
  const econ = `${line('metal', 'c-metal', ' metal', 1)}${line('fuel', 'c-fuel', ' t fuel', 0.1)}${line('science', 'c-sci', ' science', 1)}${d('he3') > 0.05 ? `<b class="c-he3">+${UI.fmt(d('he3'))} He-3</b>` : ''}${runs ? `<br><br>Freighters and lifters flew ${runs} cargo run${runs > 1 ? 's' : ''}.` : ''}
      ${full ? '<br><br>Storage filled up. Storage Yards let you bank more.' : ''}`;
  const welcome = () => {
    const flown = catchLines(job);
    const flownHtml = flown.length ? `<br><br>Flights while you were away:<br>${flown.map(x => `· ${x}`).join('<br>')}` : '';
    if (show && flown.length && (away <= 60 || !gained)) { UI.modal('Welcome back', `Away for <b>${UI.fmtT(away)}</b>.${flownHtml}`, [{ label: 'OK' }]); St.save(); return; }
    // nothing came in (storage was already full): a short nudge instead of a list of zeros, and only now and then
    if (show && away > 60 && !gained) { if (full && away > 1800) UI.toast('Storage was full while you were away: upgrade Storage Yards to bank more'); }
    else if (show && away > 60) {
      UI.modal('Welcome back', `Away for <b>${UI.fmtT(away)}</b>. Your program produced:<br><br>
      ${econ}${flownHtml}
      ${away > 3600 && d('science') >= 1 ? '<br><br><small>Science and He-3 pile up more slowly after the first hour away.</small>' : ''}${away >= St.OFFLINE_CAP ? '<br><small>Offline production maxes out at 12 hours.</small>' : ''}`, [{ label: 'Collect' }]);
    }
    St.save();
  };
  if (!job || runCatch(job, CATCH_MS)) { welcome(); return; }
  // more to fly than the first burst could do: carry on over the next frames behind a progress note
  job.welcome = welcome; catchJob = job;
  UI.modal('Welcome back', `Away for <b>${UI.fmtT(away)}</b>. Catching up your flights…<div class="catchbar"><i id="catch-fill"></i></div>`, [], { sticky: true });
  catchProgress();
}
function catchProgress() {
  const f = document.getElementById('catch-fill'), j = catchJob;
  if (f && j) f.style.width = `${Math.round(100 * Math.min(1, 1 - j.left / j.away))}%`;
}
// a frame while catching up: the flights fly on in the background instead of the usual step; done, the welcome note
function catchFrame(realDt) {
  const j = catchJob; j.left += realDt;
  if (!runCatch(j, CATCH_FRAME_MS)) { catchProgress(); return; }
  catchJob = null; if (document.getElementById('catch-fill')) UI.closeModal();
  App.cam.snap = true; App.cam.noFade = true; App.cam.noFadeAt = performance.now(); App.cam.fadeAt = 0;     // (a cut to where things are now)
  j.welcome();
}
document.addEventListener('visibilitychange', () => {
  try { Report.log('app', document.hidden ? 'closed' : `opened after ${Math.round((Date.now() - lastReal) / 1000)} s`); } catch (err) {}
  if (document.hidden) { St.save(); engine(0, 0); music(false); rain(0); }
  else { catchUp(true); last = performance.now(); if (G.S.settings.music && G.S.settings.sound) music(true); }
});
// sound (and the music) can only start after the first touch
document.addEventListener('pointerdown', () => { initAudio(); if (G.S.settings.music && G.S.settings.sound) music(true); }, { once: true, capture: true });
window.addEventListener('pagehide', St.save);
document.addEventListener('contextmenu', e => e.preventDefault());

// what each building makes in a few seconds, for the little "+n" floating above it
function baseYields() {
  const R = G.R, fx = R.fx || {}, k = 5 * R.eff * R.bonus;
  const out = [null, null, null];
  for (const p of G.S.plots) {
    if (!p) { out.push(null); continue; }
    const s = bstats(p.b, p.l);
    if (p.b === 'mine') out.push({ v: s.metal, t: UI.fmt(s.metal * k * (1 + fx.metal)), c: '232,236,242' });
    else if (p.b === 'fuel') out.push({ v: s.fuel, t: UI.fmt(s.fuel * k * (1 + fx.fuel)) + ' t', c: '216,164,74' });
    else if (p.b === 'salvage' && R.haul > 0) out.push({ v: 1, t: UI.fmt(R.haul * 5), c: '232,236,242' });
    else out.push(null);
  }
  return out;
}

// how full each colony's cargo yard is (0..1 per good), for the containers drawn beside its pads
function yardFills() {
  if (!St.yardOpen()) return {};
  const out = {};
  for (const b of St.bases()) { const c = St.yardCap(b), y = St.yard(b); out[b.body] = { metal: y.metal / c.metal, he3: y.he3 / c.he3, fuel: y.fuel / c.fuel }; }
  return out;
}
// ---------------------------------------------------------------- frame
let last = performance.now(), saveT = 0;
// ---------------------------------------------------------------- frame pacing (heat and battery)
// The game used to draw every frame the screen offered (60, or 90-120 on newer phones) whatever was on it, which kept
// a phone's processor and graphics flat out: warm, and the battery draining fast. Now it draws:
//  · 60 a second only while something moves fast: a finger on the screen (and a moment after), a rocket climbing or
//    landing in the close-up, a camera cut fading in, the base scrolling to a building
//  · 12 a second, without drawing at all, while a page (Launch, Research, Missions) covers the view
//  · 24 a second otherwise (the base, a station or colony, the map: their motion is slow; it was 30, and a player's
//    phone ran warm watching the station and colonies)
//  · with the battery saver on: 30 at most, 15 when nothing moves fast
App.touchAt = -1e9;
// (only a finger on the view itself: scrolling a panel or a page is the browser's own work and needs no redraws)
for (const ev of ['pointerdown', 'pointermove', 'wheel']) cv.addEventListener(ev, () => { App.touchAt = performance.now(); }, { capture: true, passive: true });
function frameGap(now) {
  const saver = G.S.settings.saver;
  if (App.tab !== 'base' && App.tab !== 'flight' && !App.drawPage) return 1000 / 12;
  const v = St.active(), c = App.cam;
  // (a ship in flight is smooth near the ground, where the scenery races past; out in space, on a long burn with the
  // stars still behind it, 30 frames look the same and cost half: long Colossus burns ran at 60 for minutes)
  const fast = now - App.touchAt < 1500 || App.baseScrollTo != null || !!App.baseFling || (App.tab === 'flight' && c.fadeAt) ||
    (App.tab === 'flight' && c.mode === 'close' && v && v.kind === 'ship' && ((v.mode === 'flight' && V.altitude(v, G.S.ut) < 70e3) || (v.mode === 'landed' && (v.thrusting || (v.mission && v.mission.t0 != null))))) ||
    (App.tab === 'base' && G.S.vessels.some(x => x.kind === 'ship' && x.body === HOME && (x.mode === 'flight' || x.thrusting) && x.mission && CLIMB_STEPS.has(x.mission.step)));
  return fast ? (saver ? 1000 / 30 : 1000 / 60) : (saver ? 1000 / 15 : 1000 / 24);
}
let lastFrame = -1e9;
function frame(now) {
  requestAnimationFrame(frame);           // keep the loop alive even if a frame throws
  // (a frame is skipped until its time has come; 2 ms of slack so a 60 Hz screen's frames aren't missed by jitter)
  if (!globalThis.__DET && !globalThis.__noPace && !App.forceFrame && now - lastFrame < frameGap(now) - 2) return;
  App.forceFrame = false;
  lastFrame = now;
  if (globalThis.__toff) now += globalThis.__toff;      // tests shift the scenery clock
  const realDt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  if (Date.now() - lastReal > 4000) catchUp(true);
  lastReal = Date.now();
  // what you are looking at, kept with the save, so the game opens where you left it
  { const vw = G.S.view || (G.S.view = {}); if (vw.tab !== App.tab || vw.active !== G.S.active || vw.cam !== App.cam.mode) { vw.tab = App.tab; vw.active = G.S.active; vw.cam = App.cam.mode; } }
  St.econTick(realDt);
  UI.tickTop(realDt);
  stageTimer(realDt);
  if (catchJob) catchFrame(realDt); else simulate(realDt);
  // what the warp is waiting for, for the HUD card shown while time flies by
  { const S = G.S, v = St.active(), end = App.warpTo != null ? App.warpTo : nextEvent();
    if (v && v.kind === 'ship' && v.mission && v.mode === 'rails' && isFinite(end) && App.rate > 25) {
      const w = App.warpInfo && App.warpInfo.id === v.id && App.warpInfo.step === v.mission.step ? App.warpInfo : { id: v.id, step: v.mission.step, from: S.ut };
      w.end = end; App.warpInfo = w;
    } else if (App.rate < 8) App.warpInfo = null; }
  bookkeeping(realDt);
  saveT += realDt; if (saveT > 5) { saveT = 0; St.save(); }
  const v = St.active();
  // the roar starts with the engines (held down on the pad for a moment), not at the release
  if (App.tab === 'flight' && v && v.kind === 'ship' && (v.mode === 'flight' || v.mode === 'landed') && v.thrusting) engine(v.mode === 'landed' && v.holdUntil ? Math.max(0.35, v.throttle * Math.min(1, 0.4 + (G.S.ut - (v.holdUntil - 2.8)) / 2.8 * 0.6)) : v.throttle, V.pressure(v.body, V.altitude(v, G.S.ut)) * 0.8 + 0.2);
  else engine(0, 0);
  // rain you can hear wherever you can see it: on the Base tab, and in the first few km of a launch from it
  // (once the rocket lifts off it fades out over the first ~1.2 km, a few seconds, rather than following it up)
  { const alt = App.tab === 'flight' && v && v.body === HOME && v.kind === 'ship' && App.cam.mode === 'close' ? (v.mode === 'landed' ? 0 : v.mode === 'flight' ? V.altitude(v, G.S.ut) : Infinity) : Infinity;
    const near = App.tab === 'base' ? 1 : Math.max(0, 1 - alt / 1200);
    const wx = near > 0 ? Rn.weatherNow() : null; rain(wx ? smoothRain(wx.rain) * near : 0, near < 1 ? 0.35 : 0.8); }
  if (v && App.tab === 'flight') V.ensurePred(v, G.S.ut);
  // a page (Launch, Research, Missions) covers the whole view: nothing to draw under it (unless it is being swiped away)
  if (App.tab !== 'base' && App.tab !== 'flight' && !App.drawPage) return;
  // draw (clear the whole backing store first: its size can be a pixel larger than the CSS box)
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(App.dpr, 0, 0, App.dpr, 0, 0);
  if (App.tab === 'base') {
    if (App.baseFling) {
      const s0 = App.baseScroll; App.baseScroll = clampScroll(App.baseScroll + App.baseFling * realDt); App.baseFling *= Math.exp(-realDt * 2.4);
      if (Math.abs(App.baseFling) < 30 || App.baseScroll === s0) App.baseFling = 0;
    }
    if (App.baseScrollTo != null) { App.baseScrollTo = clampScroll(App.baseScrollTo); const d = App.baseScrollTo - App.baseScroll; App.baseScroll += d * Math.min(1, realDt * 7); if (Math.abs(d) < 0.5) App.baseScrollTo = null; }
    const pv = G.S.vessels.find(x => x.onPad && x.mode === 'landed');
    // a rocket that has just left the pad keeps climbing away on the Base tab (the view stays on the base)
    let climb = null;
    { const UT = G.S.ut, cv2 = G.S.vessels.find(x => x.kind === 'ship' && x.body === HOME && x.mode === 'flight' && x.mission && (x.mission.step === 'ascent' || x.mission.step === 'up'));      // (a sounding rocket's climb is 'up')
      if (cv2) { const s = V.vState(cv2, UT), up = Math.atan2(s.y, s.x), alt = V.altitude(cv2, UT);
        const down = O.wrapPi(up - O.rotAngle(HOME, UT) - LAUNCH_SITE) * BODIES[HOME].R;
        if (alt < 40e3 && Math.abs(down) < 60e3) climb = { id: cv2.id, parts: cv2.parts, alt, down, tilt: O.wrapPi((cv2._dh != null ? cv2._dh : cv2.heading + V.laneTurn(cv2, UT)) - up), throttle: cv2.thrusting ? Math.max(0.3, cv2.throttle) : 0, P: V.pressure(HOME, alt), fairing: cv2.fairing, comH: cv2.comH || 0 }; } }
    const r = Rn.drawBase(ctx, App.W, App.H, {
      scroll: App.baseScroll, zoom: App.baseZoom || 1, panY: App.basePanY || 0, sel: App.baseSel, time: now / 1000, plots: G.S.plots, padLevel: G.S.pad, hangarLevel: G.S.hangar, obsLevel: G.S.obs,
      survey: G.S.survey.runs, crews: Object.fromEntries(['mine', 'fuel', 'track'].map(t => [t, St.crews(t)])), dpr: App.dpr, arkSky: St.arkVessel() ? St.arkBuilt() + 1 : 0, yields: baseYields(), sun: baseSun(now, realDt), town: { levels: St.plotLevels() + G.S.pad + G.S.hangar + G.S.obs, pop: St.bases().reduce((n, b) => n + St.colonyPop(b), 0) }, scrap: G.R.scrap || 0, sats: G.S.vessels.filter(x => x.kind === 'sat').length,
      complex: St.complexOpen() ? { level: G.S.complex.level, routes: G.S.complex.routes.map(r => St.runPhase(r)) } : null,
      climb, padParts: pv ? pv.parts : null, padLeft: pv && pv.mission && pv.mission.t0 != null ? pv.mission.t0 - G.S.ut : null, ghostParts: St.rocketStack(St.rocketFor(G.S.pick.payload, G.S.pick.dest) || 'pathfinder', G.S.pick.payload), eff: G.R.eff, flash: App.flash,
    });
    App.baseHits = r.hits; App.baseRail = r.rail;
  } else if (App.tab === 'flight') {
    computeRuns();
    updateCamera(realDt);
    App.hits = Rn.drawScene(ctx, App.W, App.H, App.dpr, {
      UT: App.drawUT != null ? App.drawUT : G.S.ut, vessels: G.S.vessels, active: v, mapMode: App.cam.mode === 'map', wrecks: G.S.wrecks, closeSpace: App.closeSpace, base: { plots: G.S.plots, hangar: G.S.hangar, obs: G.S.obs, pad: G.S.pad, survey: G.S.survey.runs }, selModule: App.selModule,
      nodePred: null, target: null, approach: null, realDt, rate: App.steadyRate || App.rate || 1, subject: App.closeSubject,
      freight: G.S.freighters.map(f => ({ world: f.world, name: f.name, r: St.runPhase(f) })), yards: yardFills(),
      ark: St.arkOpen() ? Object.assign(UI.arkState(), departFx(now), { lifters: arkLifters() }) : null,
      runs: App.steadyRate ? [] : runStates,      // (freighters fly on the real clock: on the steady one they'd be out of place)
      sysPair: App.cam.sysWarp && St.active() && St.active().mission ? [St.active().body, DESTS[St.active().mission.dest].body] : null,
      // (the scenery behind the pad is drawn at the scale the world really has on screen this frame, compared with the
      // Base tab's: pinching, the camera easing and its speed limit, and the climb's own pull-back all move the ground and
      // the town together; it used to follow the pinch alone and slid against the ground while the rest eased)
      zoom: App.tab === 'flight' && App.cam.mode === 'close' ? (v && v.body === HOME && App.cam.scale > 0 ? App.cam.scale / (Rn.baseK / 0.55) : App.cam.zoomVis > 0 ? App.cam.zoomVis : App.cam.closeMul) : 1,
      site: { sun: baseSun(now, realDt), sats: G.S.vessels.filter(x => x.kind === 'sat').length, arkSky: St.arkVessel() ? St.arkBuilt() + 1 : 0, town: { levels: St.plotLevels() + G.S.pad + G.S.hangar + G.S.obs, pop: St.bases().reduce((n, b) => n + St.colonyPop(b), 0) } },
    });
    if (D.SYS === 'vesper' && App.cam.mode === 'close') Rn.vesperBelow(ctx, App.W, App.H, App.dpr, v);      // (the city below Nerea's harbour and Halcyon's skimmer)
    if (Rn.takeVisSnap() && !(App.cam.fadeAt && performance.now() - App.cam.fadeAt < 400)) App.cam.fadeAt = performance.now();      // (a planet's turn put right at once: behind a fade)
    // the fade-in after a camera cut (see updateCamera)
    const fa = App.cam.fadeAt ? (performance.now() - App.cam.fadeAt) / 420 : 1;
    if (fa < 1) { ctx.save(); ctx.setTransform(App.dpr, 0, 0, App.dpr, 0, 0); ctx.fillStyle = `rgba(11,12,14,${(1 - fa) * (1 - fa)})`; ctx.fillRect(0, 0, App.W, App.H); ctx.restore(); }
    else App.cam.fadeAt = 0;
  }
}

// Launch Complex lifters at the Ark: climbing up from below to dock, unloading, then dropping away home
function arkLifters() {
  const out = [], ez = u => u * u * (3 - 2 * u);
  G.S.complex.routes.forEach((r, i) => {
    if (r.kind !== 'ark' || !r.t1) return;
    const p = St.runPhase(r), a0 = p.A, a1 = p.D / 2 - p.dock, b0 = p.D / 2 + p.dock, b1 = p.D - p.A;
    let y = null, burn = 0;
    if (p.ph === 'station') y = 0;
    else if (p.ph === 'outbound') { const u = (p.e - a0) / Math.max(1, a1 - a0); if (u > 0.85) { const f = (u - 0.85) / 0.15; y = (1 - ez(f)) * 600; burn = 1; } }
    else if (p.ph === 'inbound') { const u = (p.e - b0) / Math.max(1, b1 - b0); if (u < 0.15) { y = ez(u / 0.15) * 600; burn = -1; } }
    if (y != null) out.push({ slot: i, y, burn });
  });
  return out;
}
// ---------------------------------------------------------------- the Exodus departure
// The drive lights, the Ark climbs away from Terra on a long blue torch, and the program's story ends.
let depart = null;
function departFx(now) {
  if (!depart) return { burn: 0, slide: 0 };
  const e = (now - depart.t0) / 1000, burn = Math.min(1, e / 3), a = Math.max(0, e - 2.5);
  if (e > 16 && !depart.done) {
    depart.done = true;
    const ark = St.arkVessel(); G.S.ark.departed = true; G.S.ark.fuel = 0;
    if (ark) St.removeVessel(ark);
    G.S.active = null; St.save(); UI.setCamMode('map'); UI.invalidatePanel(); depart = null; if (D.SYS === 'vesper') UI.showEnding(); else UI.goVesper();
    return { burn: 0, slide: 0 };
  }
  // the camera pulls back as it goes, so the Ark shrinks away on its torch with Terra turning below
  App.cam.closeMul = 0.5 * Math.pow(0.8, a);
  return { burn, slide: a * a * 30 };
}
UI.onDeparture(() => {
  const ark = St.arkVessel(); if (!ark || !St.arkCanDepart()) return;
  G.S.active = ark.id; G.S.warp = 0; App.warpTo = null; UI.setTab('flight'); UI.setCamMode('close'); App.cam.closeMul = 0.5;
  depart = { t0: performance.now() }; G.S.ark.leaving = true; UI.invalidatePanel(); sfx.ignition && sfx.ignition(); engine(1, 0.3);
  setTimeout(() => sfx.section && sfx.section(), 3000);
  UI.toast('Exodus drive ignition', 'good');
});

// an Exodus interrupted by closing the app still happened
if (G.S.ark.leaving && !G.S.ark.departed) { G.S.ark.departed = true; const ark = St.arkVessel(); if (ark) St.removeVessel(ark); St.save(); setTimeout(() => UI.showEnding(), 800); }
resize();
document.body.classList.toggle('dev', !!G.S.dev);
lastReal = G.S.t || Date.now();
// opening the game: back where you left it (the same tab; in flight, the same craft and view), or at the space center
// when that can't be had (it used to open on whatever craft was last selected: often a satellite deployed long ago)
const VIEW_TABS = ['base', 'flight', 'launch', 'research', 'goals'];
{ const vw = G.S.view || {}, has = G.S.vessels.some(v => v.id === G.S.active);
  const tab = VIEW_TABS.includes(vw.tab) ? (vw.tab === 'flight' ? (has && vw.active === G.S.active ? 'flight' : 'base') : vw.tab) : 'base';
  UI.setTab(tab);
  if (App.tab === 'flight') UI.setCamMode(vw.cam === 'map' || vw.cam === 'close' ? vw.cam : St.active() && St.active().kind === 'ship' && St.active().mode !== 'rails' ? 'close' : 'map'); }
UI.updateTop();
{ const a0 = G.S.active; catchUp(true);
  // (and if the craft you were watching finished its flight while you were away, the space center rather than whatever
  // the selection moved on to)
  if (App.tab === 'flight' && G.S.active !== a0) UI.setTab('base'); }
if (!G.S.seen.welcome) { G.S.seen.welcome = true; UI.showWelcome(); St.save(); }
requestAnimationFrame(t => { last = t; frame(t); });

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e));
window.__gf = { G, St, V, O, App, UI, BODIES, Rn, D };
Rn.prewarmTextures();   // for testing
