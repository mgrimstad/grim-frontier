// The Ark's crossing from Sol to Vesper: 24 hours by the clock, one way. The Ark flies itself; this screen shows it
// (the whole ship between the two stars, stars streaming past, a ROUTE chart), how far along it is, and when it
// arrives Vesper opens: Sol's own game, from its first launch, on Vesper's worlds.
import * as Keys from './keys.js';
import { drawTrip, trip, tripClamp, TRIP } from './vesper/trip.js';
import * as Report from './report.js';
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
let C = null; try { C = JSON.parse(localStorage.getItem(Keys.CROSS_KEY) || 'null'); } catch (e) { C = null; }
if (!C || !C.t0) { C = { t0: Date.now(), dur: TRIP.hours * 3.6e6, carry: {} }; try { localStorage.setItem(Keys.CROSS_KEY, JSON.stringify(C)); } catch (e) { /* full */ } }
const now = () => Date.now();
// the shell: no tabs, mission bar or resources on the crossing; a title where the resources go
for (const id of ['tabs', 'goalbar', 'top2', 'fleetbtn', 'hud']) { const e = $(id); if (e) e.style.display = 'none'; }
for (const e of document.querySelectorAll('#top .res')) e.style.visibility = 'hidden';
const title = document.createElement('div'); title.className = 'res'; title.style.cssText = 'position:absolute;left:14px;top:12px;'; title.innerHTML = '<div class="k">The crossing</div><div class="t"><b class="v">Sol → Vesper</b></div>'; $('top').style.position = 'relative'; $('top').appendChild(title);
// reports work on the crossing too (the flag); the menu has nothing to offer here
Report.install(); Report.hooks.situation = () => ({ system: 'crossing', u: (Date.now() - C.t0) / C.dur, zoom: trip.zoom, map: trip.map }); Report.hooks.save = () => localStorage.getItem(Keys.CROSS_KEY);
$('btn-report').addEventListener('click', () => Report.openReport()); $('btn-menu').style.visibility = 'hidden';
const panel = $('panel');
panel.innerHTML = `<div class="phead"><h3>The crossing</h3><span class="k" id="x-left"></span></div>
  <div class="stats"><div class="stat"><span class="k">Now</span><b id="x-hour"></b></div><div class="stat"><span class="k">The Ark is</span><b id="x-phase"></b></div></div>
  <div class="progress" style="margin:10px 0"><i id="x-bar"></i></div>
  <p class="tip">The Ark flies itself. Nothing here can go wrong, and nothing is lost by not looking in. Drag to look along the ship, pinch to zoom, and ROUTE shows the whole crossing.</p>
  <p class="tip">At Vesper you start again from the first launch: a new home on Solace, new worlds, new materials, the same work. Perpetua, the next ship, waits at the end.</p>
  ${Keys.SUFFIX ? '<button class="btn ghost" id="x-skip">Dev: arrive now</button>' : ''}`;
if ($('x-skip')) $('x-skip').onclick = () => arrive();
const fmtH = ms => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
function arrive() {
  try { localStorage.setItem('grimFrontier.solcarry' + Keys.SUFFIX, JSON.stringify(C.carry || {})); localStorage.removeItem(Keys.VES_KEY); localStorage.removeItem(Keys.CROSS_KEY); } catch (e) { /* blocked */ }
  Keys.setOpen('vesper'); location.reload();
}
// size, input (drag pans, pinch and wheel zoom, taps on ROUTE and FIT), and the loop at 20 frames a second
let W = 1, Hh = 1, dpr = 1;
function resize() { const r = cv.getBoundingClientRect(); dpr = Math.min(1.75, window.devicePixelRatio || 1); W = Math.max(1, r.width); Hh = Math.max(1, r.height); cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); }
window.addEventListener('resize', () => setTimeout(resize, 50)); resize();
const ptrs = new Map(); let drag = null, pinch = null;
cv.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: trip.zoom, p: trip.pan, mx: (a.x + b.x) / 2 - cv.getBoundingClientRect().left }; drag = null; return; }
  drag = { x: e.clientX, p: trip.pan, moved: false }; });
window.addEventListener('pointermove', e => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size >= 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, z = Math.max(1, Math.min(4, pinch.z * d / pinch.d)), cx = pinch.mx - W / 2; trip.pan = cx - (cx - pinch.p) * z / pinch.z; trip.zoom = z; tripClamp(W, Hh); return; }
  if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) drag.moved = true; if (drag.moved && !trip.map) { trip.pan = drag.p + dx; tripClamp(W, Hh); } });
const up = e => { ptrs.delete(e.pointerId); if (pinch) { if (ptrs.size < 2) pinch = null; drag = null; return true; } return false; };
window.addEventListener('pointercancel', e => { up(e); drag = null; });
window.addEventListener('pointerup', e => { if (up(e)) return; const d = drag; drag = null; if (!d || d.moved) return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const h = trip.hits.find(q => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1); if (h && h.id === 'map') trip.map = !trip.map; else if (h && h.id === 'fit') { trip.zoom = 1; trip.pan = 0; } });
cv.addEventListener('wheel', e => { if (trip.map) return; e.preventDefault(); const r = cv.getBoundingClientRect(), cx = e.clientX - r.left - W / 2, z0 = trip.zoom, z = Math.max(1, Math.min(4, z0 * Math.exp(-e.deltaY * 0.0015))); trip.pan = cx - (cx - trip.pan) * z / z0; trip.zoom = z; tripClamp(W, Hh); }, { passive: false });
let last = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (!globalThis.__DET && t - last < 48) return; last = t;
  const u = Math.min(1, Math.max(0, (now() - C.t0) / C.dur)), hr = u * 24;
  if (u >= 1) { arrive(); return; }
  $('x-left').textContent = `${fmtH(C.t0 + C.dur - now())} to Vesper`; $('x-hour').textContent = `HOUR ${Math.floor(hr)}`; $('x-bar').style.width = `${(u * 100).toFixed(1)}%`;
  $('x-phase').textContent = hr < TRIP.turn ? 'speeding up' : 'slowing down';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, Hh);
  drawTrip(ctx, W, Hh, dpr, { u }, t / 1000);
}
requestAnimationFrame(frame);
window.__cross = { C, arrive, trip };
