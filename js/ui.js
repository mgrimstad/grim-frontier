// Grim Frontier — DOM interface: top bar, tabs, panels, flight controls, maneuver planner,
// hangar (rocket builder), research, missions, menus.
import { OUTPOST } from './data.js';
import { BODIES, PARTS, BUILDINGS, BUILD_ORDER, bstats, PAD, HANGAR, TECH, HOME, VERSION, G0, ROCKETS, PAYLOADS, PAYLOAD_ORDER, DESTS, SOUNDING_SCI } from './data.js';
import * as O from './orbit.js';
import * as V from './vessel.js';
import * as St from './state.js';
import { G } from './state.js';
import { App } from './app.js';
import { drawRocket, partsHeight, fmtDist } from './render.js';
import { sfx, audio, initAudio } from './audio.js';

const $ = id => document.getElementById(id);
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function btn(label, cls, fn) { const b = el('button', 'btn ' + (cls || ''), label); b.addEventListener('click', e => { initAudio(); fn && fn(e); }); return b; }
let userActed = false;
document.addEventListener('pointerdown', () => { userActed = true; initAudio(); }, { capture: true });
export function buzz(ms) { if (userActed && G.S.settings.haptics && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }

// ---------------------------------------------------------------- formatting
export function fmt(n) {
  if (!isFinite(n)) return '∞';
  const a = Math.abs(n);
  if (a < 10 && a % 1 > 0.05) return n.toFixed(1);
  if (a < 1000) return String(Math.round(n));
  const u = ['K', 'M', 'B', 'T']; let i = -1, v = a;
  while (v >= 999.95 && i < u.length - 1) { v /= 1000; i++; }
  return (n < 0 ? '-' : '') + (v < 99.95 ? v.toFixed(1) : Math.round(v)) + u[i];
}
export function fmtT(s) {
  if (!isFinite(s)) return '—';
  const neg = s < 0; s = Math.abs(Math.round(s));
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  const out = d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${String(x).padStart(2, '0')}s` : `${x}s`;
  return (neg ? '-' : '') + out;
}
const fmtV = v => `${Math.round(v).toLocaleString()} m/s`;
function fmtCost(c) {
  const p = [];
  if (c.metal) p.push(`<span class="c-metal">${fmt(c.metal)} metal</span>`);
  if (c.fuel) p.push(`<span class="c-fuel">${fmt(c.fuel)} t fuel</span>`);
  if (c.science) p.push(`<span class="c-sci">${fmt(c.science)} sci</span>`);
  return p.join(' · ') || 'free';
}

// ---------------------------------------------------------------- toast & modal
let toastTimer = 0;
export function toast(msg, kind) {
  const t = $('toast'); t.textContent = msg; t.className = 'show ' + (kind || '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 2800);
}
export function modal(title, body, buttons) {
  const m = $('modal');
  $('modal-title').textContent = title;
  const b = $('modal-body'); b.innerHTML = '';
  if (typeof body === 'string') b.innerHTML = body; else b.appendChild(body);
  const bw = $('modal-btns'); bw.innerHTML = '';
  for (const x of buttons || [{ label: 'OK' }]) bw.appendChild(btn(x.label, x.cls, () => { if (!x.keep) m.hidden = true; x.fn && x.fn(); }));
  m.hidden = false;
}
export const closeModal = () => { $('modal').hidden = true; };

// ---------------------------------------------------------------- top bar & goal
export function updateTop() {
  const S = G.S, R = G.R;
  const set = (id, v, cap, rate, full) => {
    const n = $(id);
    n.querySelector('.v').textContent = v;
    n.querySelector('.cap').textContent = cap;
    n.querySelector('.rate').textContent = rate;
    n.classList.toggle('full', !!full);
  };
  set('r-metal', fmt(S.res.metal), '/' + fmt(R.metalCap), '+' + fmt(R.metal * 60) + '/m', S.res.metal >= R.metalCap - 0.5);
  set('r-fuel', fmt(S.res.fuel), '/' + fmt(R.fuelCap) + 't', '+' + fmt(R.fuel * 60) + '/m', S.res.fuel >= R.fuelCap - 0.05);
  set('r-sci', fmt(S.res.science), '', '+' + fmt(R.science * 3600) + '/h', false);
  set('r-pw', fmt(R.supply), '/' + fmt(R.demand), R.eff < 1 ? `${Math.round(R.eff * 100)}% speed` : 'power ok', false);
  $('r-pw').classList.toggle('low', R.eff < 1);
  const g = St.goalProgress();
  $('goalbar').querySelector('.gt').textContent = g ? g.text : 'All current missions complete. More coming soon!';
  $('goalbar').querySelector('.gr').innerHTML = g ? fmtCost(g.reward) : '';
}

// ---------------------------------------------------------------- tabs
const tabs = ['base', 'hangar', 'flight', 'tech', 'goals'];
export function setTab(t) {
  App.tab = t;
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === t);
  const page = $('page');
  if (t === 'hangar' || t === 'tech' || t === 'goals') {
    page.hidden = false; page.innerHTML = '';
    if (t === 'hangar') renderLaunch(page);
    if (t === 'tech') renderTech(page);
    if (t === 'goals') renderGoals(page);
  } else page.hidden = true;
  $('hud').hidden = t !== 'flight';
  panelKey = ''; refreshPanel();
}

// ---------------------------------------------------------------- panel (bottom area under the canvas)
let panelKey = '', updaters = [];
const stat = (k, val) => `<div class="stat">${k}<b>${val}</b></div>`;
function setPanel(key, build) {
  if (key === panelKey) { for (const u of updaters) u(); return; }
  panelKey = key; updaters = [];
  const p = $('panel'); p.innerHTML = ''; p.scrollTop = 0;
  build(p);
  for (const u of updaters) u();
}
export function invalidatePanel() { panelKey = ''; }
export function refreshPanel() {
  if (App.tab === 'base') return basePanel();
  if (App.tab === 'flight') return flightPanel();
  setPanel('none', () => {});
}

// ---- base
function basePanel() {
  const S = G.S, i = App.baseSel;
  const slot = i === 0 ? { b: 'pad', l: S.pad } : i === 1 ? { b: 'hangar', l: S.hangar } : i >= 2 ? S.plots[i - 2] : undefined;
  const key = `base|${i}|${slot ? slot.b + slot.l : 'x'}`;
  setPanel(key, p => {
    if (i < 0) {
      p.appendChild(el('h3', '', 'Space Center'));
      const info = el('div', 'stats');
      p.appendChild(info);
      p.appendChild(el('p', 'tip', 'Tap a building to upgrade it, or an empty plot to build. Everything keeps producing while you\'re away (up to 12 hours). Swipe sideways to see the whole base.'));
      updaters.push(() => {
        const R = G.R;
        info.innerHTML = `
          <div class="stat">Metal<b class="c-metal">+${fmt(R.metal * 60)}/min</b></div>
          <div class="stat">Fuel<b class="c-fuel">+${fmt(R.fuel * 60)} t/min</b></div>
          <div class="stat">Science (labs)<b class="c-sci">+${fmt(R.labSci * 3600)}/h</b></div>
          <div class="stat">Science (space)<b class="c-sci">+${fmt(R.spaceSci * 3600)}/h</b></div>`;
      });
      return;
    }
    if (!slot) return buildMenu(p, i - 2);
    buildingCard(p, i, slot);
  });
}
function buildMenu(p, plot) {
  p.appendChild(head('Build on this plot'));
  const grid = el('div', 'cards');
  for (const type of BUILD_ORDER) {
    const B = BUILDINGS[type];
    const b = el('button', 'card', `<div class="ct">${B.name}</div><div class="cd">${B.desc}</div><div class="cc"></div>`);
    const cc = b.querySelector('.cc');
    b.addEventListener('click', () => {
      const c = St.buildCost(type);
      if (!St.canAfford(c)) { sfx.no(); return; }
      St.pay(c); G.S.plots[plot] = { b: type, l: 1 }; St.recalc(); St.save(); sfx.build(); buzz(20);
      invalidatePanel();
    });
    grid.appendChild(b);
    updaters.push(() => { const c = St.buildCost(type); cc.innerHTML = fmtCost(c) + ' · ' + effLine(type, 1); b.disabled = !St.canAfford(c); });
  }
  p.appendChild(grid);
}
function effLine(type, L) {
  const s = bstats(type, L);
  if (type === 'mine') return `+${fmt(s.metal * 60)} metal/min`;
  if (type === 'fuel') return `+${fmt(s.fuel * 60)} t fuel/min`;
  if (type === 'solar') return `+${fmt(s.power)} power`;
  if (type === 'lab') return `+${fmt(s.science * 3600)} sci/h`;
  if (type === 'store') return `+${fmt(s.metalCap)} metal, +${fmt(s.fuelCap)} t fuel storage`;
  return '';
}
function head(title) {
  const h = el('div', 'phead', `<h3>${title}</h3>`);
  const x = el('button', 'x', '✕'); x.addEventListener('click', () => { App.baseSel = -1; sfx.click(); });
  h.appendChild(x); return h;
}
function buildingCard(p, i, slot) {
  const S = G.S, type = slot.b;
  const name = type === 'pad' ? 'Launch Pad' : type === 'hangar' ? 'Assembly Hall' : BUILDINGS[type].name;
  p.appendChild(head(`${name} · Lv ${slot.l}`));
  const desc = type === 'pad' ? 'Bigger pads can launch bigger rockets (the Workhorse needs Lv 2).' : type === 'hangar' ? 'Builds your rockets. Each level makes rocket parts 8% cheaper.' : BUILDINGS[type].desc;
  p.appendChild(el('p', 'tip', desc));
  const st = el('div', 'stats'); p.appendChild(st);
  const max = St.maxLevel(type);
  const up = btn('Upgrade<small></small>', '', () => {
    const c = St.upgradeCost(type, slot.l);
    if (!St.canAfford(c) || slot.l >= max) { sfx.no(); return; }
    St.pay(c);
    if (type === 'pad') S.pad++; else if (type === 'hangar') S.hangar++; else S.plots[i - 2].l++;
    St.recalc(); St.save(); sfx.build(); buzz(20); invalidatePanel();
  });
  p.appendChild(up);
  if (type === 'hangar' || type === 'pad') p.appendChild(btn('Go to Launch', 'ghost', () => setTab('hangar')));
  const note = el('div', 'note'); p.appendChild(note);
  updaters.push(() => {
    const L = slot.l;
    let rows = [];
    if (type === 'pad') rows = [['Rockets', L >= 2 ? 'Pathfinder, Workhorse' : 'Pathfinder', L < max ? (L + 1 >= 2 ? 'Pathfinder, Workhorse' : '') : '']];
    else if (type === 'hangar') rows = [['Rocket discount', `${(L - 1) * 8}%`, L < max ? `${L * 8}%` : '']];
    else rows = [['Output', effLine(type, L), effLine(type, L + 1)]];
    const s = bstats(type, L);
    if (s.power < 0) rows.push(['Power use', -s.power, -bstats(type, L + 1).power]);
    st.innerHTML = rows.map(([a, b, c]) => `<div class="stat">${a}<b>${b}${c !== '' ? ` <span class="up">→ ${c}</span>` : ''}</b></div>`).join('');
    if (L >= max) { up.disabled = true; up.querySelector('small').textContent = 'max level'; return; }
    const c = St.upgradeCost(type, L);
    up.querySelector('small').innerHTML = fmtCost(c);
    up.disabled = !St.canAfford(c);
    const over = (c.metal || 0) > G.R.metalCap;
    note.className = over ? 'note warn' : 'note';
    note.textContent = over ? 'Not enough storage for this upgrade. Build or upgrade a Storage Yard.' : (G.R.eff < 1 && s.power < 0 ? `Low power: base running at ${Math.round(G.R.eff * 100)}%. Build Solar Farms.` : '');
  });
}

// ---- flight
function flightPanel() {
  const S = G.S, v = St.active();
  if (!v) {
    return setPanel('flight|none', p => {
      p.appendChild(el('h3', '', 'No vessel selected'));
      p.appendChild(el('p', 'tip', 'Pick a payload in the Launch tab, or one of your satellites and stations. Pinch to zoom out to the whole solar system; tap a planet to look at it.'));
      const row = el('div', 'row2');
      row.appendChild(btn('Vessels', 'ghost', openVessels));
      row.appendChild(btn('Launch something', '', () => setTab('hangar')));
      p.appendChild(row);
    });
  }
  if (v.kind !== 'ship') return infoPanel(v);
  if (v.mission && v.mission.step !== 'done') return missionPanel(v);
  if (v.mode === 'docked') return dockedPanel(v);
  if (App.flightMode === 'node') return nodePanel(v);
  controlsPanel(v);
}

// ---- flight phases: each phase gets one clear panel
function flightPhase(v, UT) {
  if (v.mode === 'landed') return v.onPad ? 'pad' : 'landed';
  if (v.ascent) return 'ascent';
  if (v.auto === 'ascent') return 'autoascent';
  if (v.auto === 'circ') return 'circ';
  if (v.auto === 'node') return 'burn';
  const i = V.orbitInfo(v, UT), B = BODIES[v.body];
  if (i.stable || i.escape) return 'orbit';
  if (i.ap > (B.atm ? B.atm.h : 0) + 1000) return 'coast';
  return 'falling';
}

function title(p, kicker, name) { p.appendChild(el('div', 'ph-title', `<b>${kicker}</b><span class="k">${name || ''}</span>`)); }
function controlsPanel(v) {
  const ph = flightPhase(v, G.S.ut);
  setPanel(`flight|${ph}|${v.id}`, p => ({
    pad: padPanel, ascent: ascentPanel, autoascent: autoPanel, coast: coastPanel, circ: autoPanel, burn: autoPanel,
    orbit: orbitPanel, falling: fallingPanel, landed: landedPanel,
  })[ph](p, v));
}
function padPanel(p, v) {
  title(p, 'On the pad', v.name);
  const sl = V.analyze(v.parts, 1, BODIES[HOME].g), tot = V.totalDv(v.parts);
  p.appendChild(el('div', 'stats', stat('Mass', `${V.massOf(v.parts).toFixed(1)} t`) + stat('Delta-v', fmtV(tot)) +
    stat('Lift-off thrust', `${sl[0].twr.toFixed(2)} × weight`) + stat('Stages', sl.length)));
  if (sl[0].twr < 1) p.appendChild(el('p', 'tip warn', 'Too heavy to lift off. Recover it and add engine power in the Hangar.'));
  else p.appendChild(el('p', 'tip', 'After liftoff, drag the needle to stay inside the green band as it moves. Staging and engine cutoff are automatic. The better you track it, the more fuel you keep.'));
  p.appendChild(btn('Launch', 'big', () => { V.startAscent(v); buzz(30); }));
  const row = el('div', 'acts');
  if (St.hasTech('guidance')) row.appendChild(btn('Autopilot', 'ghost', () => { v.auto = 'ascent'; v.coast = false; toast('Autopilot: flying to orbit'); }));
  row.appendChild(btn('Recover', 'ghost', () => recover(v)));
  p.appendChild(row);
}
// quarter-circle attitude gauge: straight up (0°) to flat (90°, toward east)
const GP = { x: 22, y: 172, r: 150 };
const gpt = (a, r = GP.r) => [GP.x + r * Math.sin(a), GP.y - r * Math.cos(a)];
const arcPath = (a1, a2, r = GP.r) => { const [x1, y1] = gpt(a1, r), [x2, y2] = gpt(a2, r); return `M${GP.x},${GP.y} L${x1},${y1} A${r},${r} 0 0 1 ${x2},${y2} Z`; };
function ascentPanel(p, v) {
  const wrap = el('div', 'ascent');
  const ticks = [0, 15, 30, 45, 60, 75, 90].map(d => { const a = d * Math.PI / 180, [x1, y1] = gpt(a, GP.r), [x2, y2] = gpt(a, GP.r - (d % 45 ? 6 : 12)); return `<line class="tickm" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }).join('');
  const [ux, uy] = gpt(0, GP.r + 12), [fx, fy] = gpt(Math.PI / 2, GP.r + 14);
  const g = el('div', 'gauge', `<svg viewBox="0 0 190 190">
      <path class="track" d="M${GP.x},${GP.y - GP.r} A${GP.r},${GP.r} 0 0 1 ${GP.x + GP.r},${GP.y}"/>
      <line class="track" x1="${GP.x}" y1="${GP.y}" x2="${GP.x}" y2="${GP.y - GP.r}"/><line class="track" x1="${GP.x}" y1="${GP.y}" x2="${GP.x + GP.r}" y2="${GP.y}"/>
      ${ticks}<path class="band" d=""/><line class="needle" x1="${GP.x}" y1="${GP.y}" x2="${GP.x}" y2="${GP.y - GP.r}"/>
      <circle class="actual" r="3.5" cx="${GP.x}" cy="${GP.y - GP.r}"/>
      <text class="lab" x="${ux - 6}" y="${uy}">UP</text><text class="lab" x="${fx - 18}" y="${fy + 12}">FLAT</text>
    </svg>`);
  const band = g.querySelector('.band'), needle = g.querySelector('.needle'), act = g.querySelector('.actual');
  dragger(g, e => {
    const svg = g.querySelector('svg').getBoundingClientRect(), k = 190 / svg.width;
    const x = (e.clientX - svg.left) * k - GP.x, y = GP.y - (e.clientY - svg.top) * k;
    const a = Math.max(0, Math.min(Math.PI / 2, Math.atan2(x, y)));
    const vv = St.active(); if (vv) { vv.pitch = Math.round(a * 180 / Math.PI) * Math.PI / 180; vv.sas = 'pitch'; }
  });
  wrap.appendChild(g);
  const side = el('div', 'side');
  const verdict = el('div', 'verdict ok', 'On track');
  const pv = el('div', 'meter', '<span class="k">Pitch · target</span><div class="mv"><span class="ph-big pv">0°</span><small class="tg"></small></div>');
  const mAp = el('div', 'meter', '<span class="k">Apoapsis</span><div class="mv"><span class="a"></span><small>target 80 km</small></div><div class="bar"><i></i></div>');
  const mFuel = el('div', 'meter', '<span class="k">Stage fuel</span><div class="mv"><span class="a"></span><small class="s"></small></div><div class="bar"><i></i></div>');
  const cut = el('button', 'textbtn', 'Cut engine ✕');
  cut.addEventListener('click', () => { const vv = St.active(); if (vv) { vv.ascent = null; vv.throttle = 0; toast('Engine cut'); } });
  side.appendChild(verdict); side.appendChild(pv); side.appendChild(mAp); side.appendChild(mFuel); side.appendChild(cut);
  wrap.appendChild(side);
  p.appendChild(wrap);
  let wasOk = true;
  updaters.push(() => {
    const vv = St.active(); if (!vv || !vv.ascent) return;
    const UT = G.S.ut, alt = V.altitude(vv, UT);
    const ideal = V.idealPitch(vv.body, alt), actual = V.actualPitch(vv, UT);
    band.setAttribute('d', arcPath(Math.max(0, ideal - V.BAND), Math.min(Math.PI / 2, ideal + V.BAND)));
    const [nx, ny] = gpt(vv.pitch); needle.setAttribute('x2', nx); needle.setAttribute('y2', ny);
    const [ax, ay] = gpt(Math.max(0, Math.min(Math.PI / 2, actual)), GP.r - 20); act.setAttribute('cx', ax); act.setAttribute('cy', ay);
    pv.querySelector('.pv').textContent = `${Math.round(actual * 180 / Math.PI)}°`;
    pv.querySelector('.tg').textContent = `${Math.round(ideal * 180 / Math.PI)}°`;
    const off = actual - ideal, ok = Math.abs(off) <= V.BAND || alt < 300;
    verdict.className = 'verdict ' + (ok ? 'ok' : 'off');
    verdict.textContent = alt < 300 ? 'Climb straight up' : ok ? 'On track' : off > 0 ? 'Too flat. Pitch up' : 'Too steep. Tilt over';
    if (wasOk && !ok) buzz(12);
    wasOk = ok;
    const i = V.orbitInfo(vv, UT), ap = Math.max(0, i.ap);
    mAp.querySelector('.a').textContent = fmtDist(ap);
    mAp.querySelector('i').style.width = Math.min(100, ap / V.ASCENT_TARGET * 100) + '%';
    const st = V.analyze(vv.parts, 0)[0], n = V.groups(vv.parts).length;
    mFuel.querySelector('.a').textContent = st && st.cap ? Math.round(st.fuel / st.cap * 100) + '%' : '0%';
    mFuel.querySelector('.s').textContent = n > 1 ? `${n - 1} more stage${n > 2 ? 's' : ''}` : 'final stage';
    mFuel.querySelector('i').style.width = (st && st.cap ? st.fuel / st.cap * 100 : 0) + '%';
  });
}
function coastPanel(p, v) {
  title(p, 'Coasting to space', v.name);
  const big = el('div', 'ph-big', '—'); p.appendChild(big);
  p.appendChild(el('p', 'tip', 'You\'re climbing toward your highest point (apoapsis). Circularize there to stay in orbit instead of falling back.'));
  p.appendChild(btn('Circularize', 'big', () => { const vv = St.active(); if (V.startCirc(vv, G.S.ut, 'ap')) armWarp(vv); }));
  updaters.push(() => { const vv = St.active(); if (!vv) return; const i = V.orbitInfo(vv, G.S.ut); big.textContent = `Ap ${fmtDist(i.ap)} · in ${fmtT(i.tAp)}`; });
}
function autoPanel(p, v) {
  const label = { ascent: 'Autopilot ascent', circ: 'Circularizing', node: 'Executing burn' }[v.auto] || 'Autopilot';
  title(p, label, v.name);
  const big = el('div', 'ph-big', ''); p.appendChild(big);
  const sub = el('p', 'tip', ''); p.appendChild(sub);
  p.appendChild(btn('Cancel', 'ghost', () => { const vv = St.active(); vv.auto = null; vv.burning = false; vv.throttle = 0; vv.circ = null; vv.burnPlan = null; App.warpTo = null; toast('Autopilot off'); }));
  updaters.push(() => {
    const vv = St.active(); if (!vv) return; const UT = G.S.ut, i = V.orbitInfo(vv, UT);
    if (vv.auto === 'circ') { big.textContent = vv.burning ? 'Burning' : `T− ${fmtT(vv.circ.t - V.burnTime(vv, vv.circ.dv) / 2 - UT)}`; sub.textContent = `Apoapsis ${fmtDist(i.ap)} · periapsis ${fmtDist(i.pe)}`; }
    else if (vv.auto === 'node') { big.textContent = vv.burning ? `${fmtV(V.burnRemaining(vv))} left` : `T− ${fmtT(vv.node ? vv.node.t - V.burnTime(vv, Math.hypot(vv.node.pro, vv.node.rad)) / 2 - UT : 0)}`; sub.textContent = 'Time speeds up automatically until the burn.'; }
    else { big.textContent = fmtDist(V.altitude(vv, UT)); sub.textContent = vv.coast ? 'Coasting to space' : 'Gravity turn in progress'; }
  });
}
function orbitPanel(p, v) {
  const B = BODIES[v.body];
  title(p, `${V.orbitInfo(v, G.S.ut).escape ? 'Escaping' : 'In orbit'} · ${B.name}`, v.name);
  const st = el('div', 'stats'); p.appendChild(st);
  const acts = el('div', 'acts'); p.appendChild(acts);
  const bDeploy = btn('Deploy', '', () => deploy(St.active()));
  const bPlan = btn('Plan burn', 'ghost', () => openNode(St.active()));
  const bDock = btn('Dock', '', () => dock(St.active()));
  const bCirc = btn('Circularize', 'ghost', () => { const vv = St.active(); if (V.startCirc(vv, G.S.ut, 'ap')) armWarp(vv); });
  const bTarget = btn('Target', 'ghost', openTargets);
  const bList = btn('Vessels', 'ghost', openVessels);
  const bScrap = btn('Deorbit', 'ghost', () => { const vv = St.active(); St.removeVessel(vv); St.save(); invalidatePanel(); toast('Deorbited'); });
  for (const b of [bDeploy, bList, bScrap]) acts.appendChild(b);
  updaters.push(() => {
    const vv = St.active(); if (!vv) return;
    const i = V.orbitInfo(vv, G.S.ut);
    st.innerHTML = stat('Apoapsis', i.escape ? 'escape' : fmtDist(i.ap)) + stat('Periapsis', fmtDist(i.pe)) +
      stat('Period', fmtT(i.period)) + stat('Delta-v left', fmtV(V.totalDv(vv.parts)));
    const pi = V.payloadIndex(vv), pay = pi >= 0 ? PARTS[vv.parts[pi].id] : null;
    show(bDeploy, !!pay && pay.payload !== 'module');
    if (pay) bDeploy.textContent = pay.payload === 'station' ? 'Deploy station' : 'Deploy satellite';
    show(bDock, !!dockTarget(vv));
    show(bCirc, !i.escape && i.el && i.el.e > 0.02);
  });
}
function fallingPanel(p, v) {
  title(p, 'Sub-orbital', v.name);
  p.appendChild(el('p', 'tip', `Not enough speed to stay in space. ${v.name} will fall back to ${BODIES[v.body].name}.`));
  if (V.vesselFuel(v) > 0.01) p.appendChild(btn('Relight engine', '', () => {
    const vv = St.active(); vv.ascent = { target: V.ASCENT_TARGET, err: 0, time: 0 }; vv.throttle = 1; vv.sas = 'pitch';
    vv.pitch = Math.max(vv.pitch, V.idealPitch(vv.body, V.altitude(vv, G.S.ut)));
  }));
}
function landedPanel(p, v) {
  title(p, `Landed · ${BODIES[v.body].name}`, v.name);
  if (v.body === HOME) p.appendChild(btn('Recover', '', () => recover(v)));
}
function show(e, on) { e.style.display = on ? '' : 'none'; }
function dragger(elm, fn) {
  let id = null;
  elm.addEventListener('pointerdown', e => { id = e.pointerId; elm.setPointerCapture(id); fn(e); e.preventDefault(); });
  elm.addEventListener('pointermove', e => { if (e.pointerId === id) fn(e); });
  const end = e => { if (e.pointerId === id) id = null; };
  elm.addEventListener('pointerup', end); elm.addEventListener('pointercancel', end);
}
export function armWarp(v) {
  const t = V.nextEventTime(v, G.S.ut);
  if (isFinite(t) && t - G.S.ut > 5) App.warpTo = t;
}

// ---- maneuver node editor
function openNode(v) {
  if (!v) return;
  const UT = G.S.ut;
  if (!v.node) {
    const info = V.orbitInfo(v, UT);
    let t = UT + 60;
    if (!info.landed && !info.escape && isFinite(info.tAp) && info.tAp > 20) t = UT + info.tAp;
    v.node = { t, pro: 0, rad: 0 };
  }
  App.flightMode = 'node';
  if (App.cam.mode === 'close') setCamMode('map');
  invalidatePanel();
}
let step = 10;
function nodePanel(v) {
  setPanel(`flight|node|${v.id}`, p => {
    const h = el('div', 'phead', '<h3>Plan a burn</h3>');
    const x = el('button', 'x', '✕'); x.addEventListener('click', () => { App.flightMode = 'controls'; invalidatePanel(); });
    h.appendChild(x); p.appendChild(h);
    const info = el('div', 'ninfo'); p.appendChild(info);
    const res = el('div', 'nres'); p.appendChild(res);
    // time scrub
    const scrub = el('div', 'scrub', '◀ drag to slide the burn along the orbit ▶');
    let lastX = null;
    scrub.addEventListener('pointerdown', e => { lastX = e.clientX; scrub.setPointerCapture(e.pointerId); });
    scrub.addEventListener('pointermove', e => {
      if (lastX == null || !v.node) return;
      const dx = e.clientX - lastX; lastX = e.clientX;
      const el0 = V.currentElements(v, G.S.ut);
      const per = isFinite(O.period(el0)) ? O.period(el0) : 3600;
      v.node.t = Math.max(G.S.ut + 5, v.node.t + dx / scrub.clientWidth * per * 0.5);
    });
    scrub.addEventListener('pointerup', () => { lastX = null; });
    p.appendChild(scrub);
    const r1 = el('div', 'row4');
    const jump = where => {
      const el0 = V.currentElements(v, G.S.ut), UT = G.S.ut;
      if (where === 'ap') { const t = O.timeToAp(el0, UT); if (isFinite(t)) v.node.t = t; }
      if (where === 'pe') v.node.t = O.timeToPe(el0, UT);
      const per = O.period(el0);
      if (where === '+' && isFinite(per)) v.node.t += per;
      if (where === '-' && isFinite(per)) v.node.t = Math.max(UT + 5, v.node.t - per);
      sfx.click();
    };
    r1.appendChild(btn('@ Ap', 'sm', () => jump('ap'))); r1.appendChild(btn('@ Pe', 'sm', () => jump('pe')));
    r1.appendChild(btn('−1 orbit', 'sm', () => jump('-'))); r1.appendChild(btn('+1 orbit', 'sm', () => jump('+')));
    p.appendChild(r1);
    const dvRow = (label, key) => {
      const r = el('div', 'dvrow', `<span class="dl">${label}</span>`);
      const val = el('b', 'dvv');
      const minus = el('button', 'btn sm', '−'), plus = el('button', 'btn sm', '+');
      repeat(minus, () => { v.node[key] -= step; });
      repeat(plus, () => { v.node[key] += step; });
      r.appendChild(minus); r.appendChild(val); r.appendChild(plus);
      updaters.push(() => { if (v.node) val.textContent = `${v.node[key] >= 0 ? '+' : ''}${Math.round(v.node[key])} m/s`; });
      return r;
    };
    p.appendChild(dvRow('Prograde', 'pro'));
    p.appendChild(dvRow('Radial out', 'rad'));
    const steps = el('div', 'row4 steps', '<span class="dl">Step</span>');
    for (const s of [1, 10, 100]) {
      const b = btn(`${s}`, 'sm' + (s === step ? ' on' : ''), () => { step = s; for (const c of steps.querySelectorAll('button')) c.classList.toggle('on', c === b); });
      steps.appendChild(b);
    }
    p.appendChild(steps);
    const tgt = el('div', 'row2');
    const tb = btn('Target: none', 'ghost sm', openTargets);
    tgt.appendChild(tb);
    tgt.appendChild(btn('Circularize @ Pe', 'ghost sm', () => { if (V.startCirc(v, G.S.ut, 'pe')) { App.flightMode = 'controls'; invalidatePanel(); armWarp(v); } }));
    p.appendChild(tgt);
    const act = el('div', 'row2');
    act.appendChild(btn('Delete', 'danger', () => { v.node = null; App.flightMode = 'controls'; invalidatePanel(); }));
    act.appendChild(btn('Execute ▶', '', () => {
      if (!v.node || Math.hypot(v.node.pro, v.node.rad) < 0.5) { sfx.no(); return; }
      V.startNodeBurn(v, G.S.ut); armWarp(v); App.flightMode = 'controls'; invalidatePanel();
      toast('Autopilot will fly this burn. Time is warping to it.');
    }));
    p.appendChild(act);
    updaters.push(() => {
      if (!v.node) { App.flightMode = 'controls'; invalidatePanel(); return; }
      const UT = G.S.ut, n = v.node, dvt = Math.hypot(n.pro, n.rad);
      const bt = V.burnTime(v, dvt), have = V.totalDv(v.parts);
      info.innerHTML = `Δv <b>${fmtV(dvt)}</b> of ${fmtV(have)} · burn ${fmtT(bt)} · in <b>${fmtT(n.t - UT)}</b>`;
      info.classList.toggle('warn', dvt > have);
      const np = V.nodePred(v, UT);
      res.innerHTML = describePath(np, UT) + approachText();
      const t = G.S.target;
      tb.textContent = 'Target: ' + (t ? (t.type === 'body' ? BODIES[t.id].name : (St.byId(t.id) || {}).name || '—') : 'none');
    });
  });
}
function repeat(b, fn) {
  let timer = null, n = 0;
  const go = () => { fn(); n++; timer = setTimeout(go, n < 3 ? 260 : 70); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); sfx.click(); n = 0; go(); });
  const stop = () => { clearTimeout(timer); timer = null; };
  b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
}
export function describePath(patches, UT) {
  if (!patches || !patches.length) return '';
  const out = [];
  patches.forEach((P, k) => {
    const B = BODIES[P.body], el0 = P.el;
    const pe = O.periR(el0) - B.R, ap = O.apoR(el0) - B.R;
    if (k === 0) {
      if (el0.e < 1 && O.apoR(el0) < B.soi) out.push(`Orbit ${B.name}: Ap <b>${fmtDist(ap)}</b> · Pe <b>${fmtDist(pe)}</b>`);
      else if (B.kind !== 'star') out.push(`Escape trajectory · Pe <b>${fmtDist(pe)}</b>`);
      else out.push(`Orbit Sol`);
    } else if (B.kind === 'star') out.push(`→ Leaves ${BODIES[patches[k - 1].body].name} into orbit around Sol`);
    else if (P.body !== patches[k - 1].body && B.parent === patches[k - 1].body) out.push(`→ <span class="enc">Encounter ${B.name}</span> in ${fmtT(P.t0 - UT)} · Pe <b>${fmtDist(pe)}</b>`);
    else out.push(`→ Back to ${B.name}: Pe ${fmtDist(pe)}`);
    if (P.end === 'hit') out.push(B.atm ? `<span class="warn">Enters ${B.name}'s atmosphere</span>` : `<span class="warn">Hits the surface of ${B.name}</span>`);
  });
  return out.join('<br>');
}
function approachText() {
  const a = App.approach;
  if (!a) return '';
  return `<br>Closest approach to target: <b>${fmtDist(a.d)}</b> in ${fmtT(a.t - G.S.ut)}`;
}

// ---- satellites / stations
function infoPanel(v) {
  setPanel(`flight|info|${v.id}|${v.kind}`, p => {
    p.appendChild(el('h3', '', v.name));
    const st = el('div', 'stats'); p.appendChild(st);
    const row = el('div', 'row2');
    row.appendChild(btn('Vessels', 'ghost', openVessels));
    row.appendChild(btn('Launch more', '', () => setTab('hangar')));
    p.appendChild(row);
    if (v.kind === 'station') p.appendChild(el('p', 'tip', 'Add modules from the Launch tab: pick a Lab or Habitat module with the destination Station. The rocket docks automatically.'));
    updaters.push(() => {
      const UT = G.S.ut, i = V.orbitInfo(v, UT), B = BODIES[v.body];
      if (v.kind === 'outpost') { st.innerHTML = stat('Location', `${B.name} surface`) + stat('Metal', `+${fmt(OUTPOST.metal * 60)}/min`) + stat('Fuel', `+${fmt(OUTPOST.fuel * 60)} t/min`) + stat('Outposts', G.R.outposts); return; }
      let h = `<div class="stat">Orbiting<b>${B.name}</b></div>
        <div class="stat">Ap / Pe<b>${fmtDist(i.ap)} / ${fmtDist(i.pe)}</b></div>
        <div class="stat">Science<b class="c-sci">+${fmt(St.vesselScience(v) * 3600)}/h</b></div>`;
      if (v.kind === 'station') {
        h += `<div class="stat">Modules<b>${v.station.modules.join(', ')}</b></div>`;
        const cap = V.stationFuelCap(v);
        if (cap) h += `<div class="stat">Fuel depot<b class="c-fuel">${fmt(v.station.fuel)} / ${cap} t</b></div>`;
      } else h += `<div class="stat">Type<b>${PARTS[v.sat.part].name}</b></div>`;
      if (v.sat && PARTS[v.sat.part].comm) h = h.replace(/Science<b[^>]*>[^<]*<\/b>/, `Base bonus<b>+5%</b>`);
      st.innerHTML = h;
    });
  });
}

// ---- docking
const DOCK_RANGE = 25e3;
export function dockTarget(v) {
  if (!v || v.kind !== 'ship' || v.mode !== 'rails') return null;
  const t = G.S.target; if (!t || t.type !== 'vessel') return null;
  const st = St.byId(t.id); if (!st || st.kind !== 'station' || st.body !== v.body) return null;
  const UT = G.S.ut, a = V.vState(v, UT), b = V.vState(st, UT);
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  return d < DOCK_RANGE ? { st, d, rel: Math.hypot(a.vx - b.vx, a.vy - b.vy) } : null;
}
function dock(v) {
  const dt = dockTarget(v); if (!dt) return;
  const cost = dt.rel + 5 + dt.d / 1000;
  modal('Dock with ' + dt.st.name, `Match speed and dock? This uses about <b>${fmtV(cost)}</b> of delta-v.<br><br>Distance ${fmtDist(dt.d)}, relative speed ${fmtV(dt.rel)}.`, [
    { label: 'Cancel', cls: 'ghost' },
    { label: 'Dock', fn: () => {
      if (!V.spendDv(v, cost)) { toast('Not enough delta-v to dock'); sfx.no(); return; }
      v.mode = 'docked'; v.dockedTo = dt.st.id; v.el = dt.st.el; v.body = dt.st.body; v.throttle = 0; v.node = null; v.auto = null; v.pred = null; v.ver++;
      sfx.done(); buzz(40); toast(`Docked with ${dt.st.name}`); invalidatePanel(); St.save();
    } },
  ]);
}
function dockedPanel(v) {
  const st = St.byId(v.dockedTo);
  setPanel(`flight|docked|${v.id}|${v.parts.length}`, p => {
    p.appendChild(el('h3', '', `${v.name} · docked to ${st ? st.name : '?'}`));
    const info = el('div', 'stats'); p.appendChild(info);
    const grid = el('div', 'row2 wrap');
    const pi = V.payloadIndex(v), pay = pi >= 0 ? PARTS[v.parts[pi].id] : null;
    if (pay && pay.payload === 'module') grid.appendChild(btn(`Install ${pay.name}`, '', () => {
      st.station.modules.push(pay.mod); v.parts.splice(pi, 1); v.ver++;
      G.S.stats.docks++; St.recalc(); St.save(); sfx.deploy(); buzz(40); toast(`${pay.name} installed on ${st.name}`); invalidatePanel();
    }));
    grid.appendChild(btn('Refuel from station', 'ghost', () => {
      const cap = V.vesselFuelCap(v) - V.vesselFuel(v), amt = Math.min(cap, st.station.fuel);
      if (amt < 0.01) { toast(st.station.fuel < 0.01 ? 'The station depot is empty' : 'Tanks already full'); return; }
      fillTanks(v, amt); st.station.fuel -= amt; G.S.stats.refuels++; sfx.done(); toast(`Took on ${amt.toFixed(1)} t of fuel`); St.save();
    }));
    grid.appendChild(btn('Fuel → station', 'ghost', () => {
      const room = V.stationFuelCap(st) - st.station.fuel;
      if (room < 0.01) { toast(V.stationFuelCap(st) ? 'Depot is full' : 'This station has no Fuel Depot module'); return; }
      const amt = drainTanks(v, room); st.station.fuel += amt; sfx.done(); toast(`Transferred ${amt.toFixed(1)} t to the depot`); St.save();
    }));
    grid.appendChild(btn('Undock', '', () => {
      v.mode = 'rails'; v.dockedTo = null;
      const s = O.stateAt(st.el, G.S.ut), sp = Math.hypot(s.vx, s.vy);
      V.setOrbitState(v, { x: s.x, y: s.y, vx: s.vx * (1 + 1 / sp), vy: s.vy * (1 + 1 / sp) }, G.S.ut);
      toast('Undocked'); invalidatePanel();
    }));
    p.appendChild(grid);
    updaters.push(() => {
      const cap = st ? V.stationFuelCap(st) : 0;
      info.innerHTML = `<div class="stat">Ship fuel<b class="c-fuel">${V.vesselFuel(v).toFixed(1)} / ${V.vesselFuelCap(v).toFixed(1)} t</b></div>
        <div class="stat">Station depot<b class="c-fuel">${st ? st.station.fuel.toFixed(1) : 0} / ${cap} t</b></div>
        <div class="stat">Δv<b>${fmtV(V.totalDv(v.parts))}</b></div><div class="stat">Modules<b>${st ? st.station.modules.length : 0}</b></div>`;
    });
  });
}
function fillTanks(v, amt) {
  for (let i = v.parts.length - 1; i >= 0 && amt > 0; i--) {
    const p = v.parts[i], cap = PARTS[p.id].fuel || 0, room = cap - (p.fuel || 0);
    if (room > 0) { const a = Math.min(room, amt); p.fuel += a; amt -= a; }
  }
  v.ver++;
}
function drainTanks(v, max) {
  let got = 0;
  for (const p of v.parts) { if (got >= max) break; if (p.fuel) { const a = Math.min(p.fuel, max - got); p.fuel -= a; got += a; } }
  v.ver++; return got;
}

// ---- actions
function deploy(v) {
  const n = V.deployPayload(v, G.S.ut, { stationName: St.names.station, satName: St.names.sat });
  if (!n) return;
  G.S.vessels.push(n); St.recalc(); St.save(); buzz(40);
  toast(`${n.name} deployed! It now earns science around ${BODIES[n.body].name}.`, 'good');
  invalidatePanel();
}
function recover(v) {
  let metal = 0, fuel = 0;
  for (const p of v.parts) { metal += PARTS[p.id].cost; fuel += p.fuel || 0; }
  const frac = v.onPad ? 1 : 0.8;
  St.gain('metal', metal * frac); St.gain('fuel', fuel);
  St.removeVessel(v); St.save(); sfx.done();
  toast(`Recovered: +${fmt(metal * frac)} metal, +${fuel.toFixed(1)} t fuel`, 'good');
  invalidatePanel();
}

// ---------------------------------------------------------------- HUD over the flight canvas
export function updateHUD() {
  if (App.tab !== 'flight') return;
  const v = St.active(), UT = G.S.ut;
  $('hud-name').textContent = v ? v.name + ' ▾' : 'Vessels ▾';
  $('hud-warp').textContent = (App.warpTo ? 'AUTO ' : '') + St.WARPS[G.S.warp] + '×';
  $('hud-cam').textContent = App.cam.mode === 'close' ? 'MAP' : (v ? 'CLOSE' : 'MAP');
  const tel = $('hud-tel');
  if (!v || v.kind !== 'ship') { tel.innerHTML = ''; return; }
  const B = BODIES[v.body], i = V.orbitInfo(v, UT);
  const alt = V.altitude(v, UT);
  const s = V.vState(v, UT);
  const speed = alt < (B.atm ? B.atm.h : 0) ? V.surfaceSpeed(v, UT) : Math.hypot(s.vx, s.vy);
  const vr = (s.x * s.vx + s.y * s.vy) / s.r;
  let status = '';
  if (v.mode === 'landed') status = v.onPad ? 'Ready for launch' : `Landed on ${B.name}`;
  else if (v.ascent) status = 'Ascent · keep the nose in the green band';
  else if (v.auto === 'ascent') status = v.coast ? 'Autopilot: coasting to space' : 'Autopilot: gravity turn';
  else if (v.auto === 'circ') status = v.burning ? 'Autopilot: circularizing' : `Circularize burn in ${fmtT(v.circ.t - V.burnTime(v, v.circ.dv) / 2 - UT)}`;
  else if (v.auto === 'node') status = v.burning ? `Burning: ${fmtV(V.burnRemaining(v))} left` : `Burn in ${fmtT(v.node ? v.node.t - V.burnTime(v, Math.hypot(v.node.pro, v.node.rad)) / 2 - UT : 0)}`;
  else if (v.mode === 'rails') status = i.stable ? `In orbit around ${B.name}` : i.escape ? `Escaping ${B.name}` : `Sub-orbital: falling back to ${B.name}`;
  else status = `${B.name} · ${alt < (B.atm ? B.atm.h : 0) ? 'in atmosphere' : 'in space'}`;
  const ap = i.landed ? '—' : i.escape ? 'escape' : fmtDist(i.ap), pe = i.landed ? '—' : fmtDist(i.pe);
  tel.innerHTML = `<span><i>ALT</i>${fmtDist(alt)}</span><span><i>SPD</i>${Math.round(speed)} m/s</span><span><i>V/S</i>${Math.round(vr)}</span>
    <span><i>AP</i>${ap}</span><span><i>PE</i>${pe}</span>
    <div class="status">${status}</div>`;
}

// ---------------------------------------------------------------- camera helpers
export function setCamMode(mode) {
  const c = App.cam, v = St.active();
  c.mode = mode;
  if (mode === 'close') c.autoMap = false;
  if (mode === 'map') {
    const UT = G.S.ut;
    let r = 1e6, body = v ? v.body : HOME;
    if (v && v.mode !== 'landed') { const i = V.orbitInfo(v, UT); r = Math.max(V.vState(v, UT).r, i.escape ? BODIES[body].soi * 0.3 : O.apoR(i.el)); }
    r = Math.max(r, BODIES[body].R * 1.6);
    c.zoom = App.H * 0.42 / r;
    c.focus = { type: 'body', id: body };     // orbit view: the planet sits in the middle
    c.off = { x: 0, y: 0 };
  }
}
export function focusBody(id) {
  const c = App.cam, b = BODIES[id];
  c.mode = 'map';
  c.focus = { type: 'body', id };
  c.off = { x: 0, y: 0 };
  const kids = b.children.map(k => BODIES[k].a);
  const r = id === 'sol' ? BODIES.jovus.a * 1.1 : kids.length ? Math.max(...kids) * 1.25 : b.R * 4;
  c.zoom = App.H * 0.42 / r;
}

// ---------------------------------------------------------------- vessel list & targets
export function openVessels() {
  const S = G.S, list = el('div', 'vlist');
  if (!S.vessels.length) list.appendChild(el('p', '', 'No vessels yet. Build one in the Hangar.'));
  const cur = St.active();
  const locked = cur && cur.mode === 'flight';
  for (const v of S.vessels) {
    const i = V.orbitInfo(v, S.ut), B = BODIES[v.body];
    const where = v.mode === 'landed' ? `Landed on ${B.name}` : v.mode === 'docked' ? 'Docked' : v.mode === 'flight' ? `Flying near ${B.name}` : i.stable ? `Orbiting ${B.name} · ${fmtDist(i.ap)} × ${fmtDist(i.pe)}` : `${B.name} · ${i.escape ? 'escape' : 'sub-orbital'}`;
    const row = el('button', 'vrow' + (v.id === S.active ? ' on' : ''), `<span class="vi"></span><span><b>${v.name}</b><small>${where}</small></span>`);
    row.addEventListener('click', () => {
      if (locked && v.id !== cur.id) { toast('Finish this flight first (get to orbit or land)'); return; }
      S.active = v.id; App.flightMode = 'controls'; closeModal(); setTab('flight'); setCamMode(v.kind === 'ship' && (v.mode === 'flight' || v.mode === 'landed') ? 'close' : 'map'); invalidatePanel();
    });
    list.appendChild(row);
  }
  modal('Vessels', list, [{ label: 'Close', cls: 'ghost' }]);
}
function openTargets() {
  const S = G.S, list = el('div', 'vlist');
  const add = (label, sub, t) => {
    const r = el('button', 'vrow', `<span><b>${label}</b><small>${sub}</small></span>`);
    r.addEventListener('click', () => { S.target = t; closeModal(); invalidatePanel(); App.approach = null; });
    list.appendChild(r);
  };
  add('No target', '', null);
  for (const v of S.vessels) if (v.id !== S.active && v.mode !== 'landed') add(v.name, `around ${BODIES[v.body].name}`, { type: 'vessel', id: v.id });
  for (const id in BODIES) if (id !== 'sol' && id !== HOME) add(BODIES[id].name, BODIES[id].parent === 'sol' ? 'planet' : 'moon', { type: 'body', id });
  modal('Choose a target', list, [{ label: 'Close', cls: 'ghost' }]);
}
export function bodyCard(id) {
  const b = BODIES[id];
  const sats = St.satCount(id);
  const body = `${b.desc || ''}<br><br>Radius <b>${fmtDist(b.R)}</b> · surface gravity <b>${(b.g / 9.81).toFixed(2)} g</b>${b.atm ? ` · atmosphere to <b>${fmtDist(b.atm.h)}</b>` : ' · no atmosphere'}<br>
    ${b.parent ? `Sphere of influence <b>${fmtDist(b.soi)}</b><br>` : ''}Science bonus here: <b>${b.sci}×</b> · your satellites: <b>${sats}</b>`;
  modal(b.name, body, [
    { label: 'Set as target', cls: 'ghost', fn: () => { G.S.target = { type: 'body', id }; toast(`Target: ${b.name}`); } },
    { label: 'Close' },
  ]);
}

// ---------------------------------------------------------------- HANGAR
let hgSel = -1, hgCat = 'tank';
// ---------------------------------------------------------------- LAUNCH (buy a pre-made rocket + payload)
const PAYLOAD_TEXT = {
  sat1: () => `+${fmt(St.SAT_RATE_H('sat1', 'terra'))} sci/h at Terra · 3× at Selene`,
  comm1: () => '+5% to all base production (up to 10)',
  sat2: () => `+${fmt(St.SAT_RATE_H('sat2', 'terra'))} sci/h at Terra · 3× at Selene`,
  stcore: () => 'Founds your space station. Modules dock to it.',
  mlab: () => '+180 sci/h on the station',
  mhab: () => '+25% station science',
  outpost: () => '+72 metal/min and +2.4 t fuel/min from Selene',
};
function payloadBlock(id) {
  const P = PAYLOADS[id];
  if (!St.payloadUnlocked(id)) return 'Research: ' + TECH.find(t => t.id === P.tech).name;
  if (id === 'stcore' && St.stations().length) return 'You already have a station';
  if ((id === 'mlab' || id === 'mhab') && !St.stations().length) return 'Launch a Station Core first';
  return null;
}
function renderLaunch(page) {
  const S = G.S;
  page.innerHTML = '';
  page.appendChild(el('div', 'pg-head', `<h2>Launch</h2><span>Pad Lv ${S.pad}</span>`));
  // sounding rocket: the cheap science starter
  const snd = el('div', 'lrow', '');
  const sc = St.launchCost('sounding', null);
  snd.innerHTML = `<div><b>Sounding Rocket</b><small>Suborbital science flight · +${SOUNDING_SCI} science</small><small class="m">${fmt(sc.metal)} metal · ${fmt(sc.fuel)} t fuel</small></div>`;
  const sb = btn('Launch', 'sm', () => doLaunch('sounding', null, 'sub'));
  sb.disabled = !St.canAfford(sc) || !!busy();
  snd.appendChild(sb); page.appendChild(snd);

  page.appendChild(el('h3', '', 'Payload'));
  const list = el('div', 'plist2'); page.appendChild(list);
  for (const id of PAYLOAD_ORDER) {
    const d = PARTS[id], block = payloadBlock(id);
    const r = el('button', 'prow' + (S.pick.payload === id ? ' on' : '') + (block ? ' locked' : ''), `<span class="radio"></span><div><b>${d.name}</b><small>${block || PAYLOAD_TEXT[id]()}</small></div><span class="m">${d.mass} t</span>`);
    r.addEventListener('click', () => {
      if (block) { toast(block); sfx.no(); return; }
      S.pick.payload = id;
      if (!PAYLOADS[id].dests.includes(S.pick.dest)) S.pick.dest = PAYLOADS[id].dests[0];
      sfx.click(); renderLaunch(page);
    });
    list.appendChild(r);
  }
  const pay = S.pick.payload;
  page.appendChild(el('h3', '', 'Destination'));
  const chips = el('div', 'chips2'); page.appendChild(chips);
  for (const dk of ['leo', 'station', 'selene', 'selene_surface', 'planets']) {
    const D = DESTS[dk], ok = PAYLOADS[pay].dests.includes(dk);
    const c = el('button', 'chip2' + (S.pick.dest === dk ? ' on' : '') + (ok ? '' : ' off'), D.short);
    c.addEventListener('click', () => {
      if (D.locked) { toast(D.locked); return; }
      if (!ok) { toast(`${PARTS[pay].name} can't go there`); return; }
      S.pick.dest = dk; sfx.click(); renderLaunch(page);
    });
    chips.appendChild(c);
  }
  // rocket
  const dest = S.pick.dest, rk = St.rocketFor(pay, dest);
  page.appendChild(el('h3', '', 'Rocket'));
  const card = el('div', 'rcard'); page.appendChild(card);
  let reason = payloadBlock(pay);
  if (!rk) { card.innerHTML = '<p class="tip">No rocket can fly this yet.</p>'; reason = reason || 'No rocket'; }
  else {
    const R = ROCKETS[rk], stack = St.rocketStack(rk, pay), mp = V.makeParts(stack);
    const cv = el('canvas', 'rprev'); card.appendChild(cv);
    const info = el('div', 'rinfo', `<b>${R.name}</b><small>${R.desc}</small>
      <div class="stats">${stat('Mass', V.massOf(mp).toFixed(1) + ' t')}${stat('Delta-v', fmtV(V.totalDv(mp)))}${stat('Stages', V.groups(mp).length)}${stat('Needs', `Pad Lv ${R.pad}${R.tech ? ' · ' + TECH.find(t => t.id === R.tech).name : ''}`)}</div>`);
    card.appendChild(info);
    requestAnimationFrame(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const hM = partsHeight(stack), k = Math.min((H - 16) / hM, 26);
      g.translate(W / 2, H - 8); drawRocket(g, stack, k, {});
    });
    if (!St.rocketUnlocked(rk)) reason = reason || (R.tech && !St.hasTech(R.tech) ? `Research ${TECH.find(t => t.id === R.tech).name}` : `Upgrade the Launch Pad to Lv ${R.pad}`);
  }
  // cost & launch
  const bar = el('div', 'lbar'); page.appendChild(bar);
  const cost = rk ? St.launchCost(rk, pay) : { metal: 0, fuel: 0 };
  const short = [];
  if (cost.metal > S.res.metal) short.push(`${fmt(cost.metal - S.res.metal)} metal`);
  if (cost.fuel > S.res.fuel) short.push(`${fmt(cost.fuel - S.res.fuel)} t fuel`);
  if (!reason && cost.fuel > G.R.fuelCap) reason = `Needs ${fmt(cost.fuel)} t of fuel storage. Build a Storage Yard`;
  if (!reason && cost.metal > G.R.metalCap) reason = `Needs ${fmt(cost.metal)} metal storage. Build a Storage Yard`;
  if (!reason && busy()) reason = busy();
  bar.appendChild(el('div', 'lcost', `<span class="k">Total</span><b>${fmt(cost.metal)} metal · ${fmt(cost.fuel)} t fuel</b><small>${reason ? reason : short.length ? 'Short ' + short.join(', ') + '. The base keeps producing' : 'Ready'}</small>`));
  const lb = btn('Launch', 'big', () => doLaunch(rk, pay, dest));
  lb.disabled = !!reason || short.length > 0;
  bar.appendChild(lb);
  renderLaunch.page = page;
}
function busy() {
  const v = St.active();
  if (v && v.mission && v.mission.step !== 'done' && v.mission.step !== 'failed') return `${v.name} is still flying`;
  return null;
}
function doLaunch(rk, pay, dest) {
  const S = G.S, cost = St.launchCost(rk, pay);
  if (!St.canAfford(cost) || busy()) { sfx.no(); return; }
  St.pay(cost);
  const v = V.launchVessel(St.rocketStack(rk, pay), `${ROCKETS[rk].name} ${++S.count.rocket}`, S.ut);
  v.payload = pay; V.startMission(v, dest);
  S.vessels.push(v); S.active = v.id; S.stats.launches++;
  St.save(); sfx.build(); buzz(30);
  App.flightMode = 'controls';
  setTab('flight'); setCamMode('close'); App.cam.closeMul = 1;
}
// called by the mission autopilot when it reaches the end of the profile
export function finishMission(v, how) {
  const S = G.S, UT = S.ut;
  if (how === 'sounding') { St.gain('science', SOUNDING_SCI); toast(`Reached space · +${SOUNDING_SCI} science`, 'good'); return; }
  if (how === 'recover') { S.stats.sounding++; St.removeVessel(v); toast('Sounding rocket recovered'); St.save(); invalidatePanel(); return; }
  let asset = null;
  if (how === 'deploy') {
    asset = V.deployPayload(v, UT, { stationName: St.names.station, satName: St.names.sat });
    if (asset) S.vessels.push(asset);
  } else if (how === 'dock') {
    const st = St.stations('terra')[0] || St.stations()[0];
    const pi = V.payloadIndex(v), d = pi >= 0 ? PARTS[v.parts[pi].id] : null;
    if (st && d) { st.station.modules.push(d.mod); S.stats.docks++; asset = st; }
  } else if (how === 'land') {
    asset = V.newVessel('outpost', `Selene Outpost ${S.stats.outposts + 1}`, v.body);
    const s = V.vState(v, UT);
    asset.mode = 'landed'; asset.surf = O.wrapPi(Math.atan2(s.y, s.x) - O.rotAngle(v.body, UT));
    S.vessels.push(asset); S.stats.outposts++;
  }
  St.removeVessel(v);
  S.stats.missions++;
  if (asset) { S.active = asset.id; App.cam.focus = { type: 'body', id: asset.body }; }
  St.recalc(); St.save(); sfx.goal(); buzz(40);
  toast(asset ? `Mission complete: ${asset.name} is now ${how === 'land' ? 'mining' : 'operating'}` : 'Mission complete', 'good');
  invalidatePanel();
}

// ---- mission timeline in the flight panel
function missionPanel(v) {
  const m = v.mission;
  setPanel(`flight|mission|${v.id}|${m.step === 'failed'}`, p => {
    const pay = v.payload ? PARTS[v.payload].name : 'Sounding flight';
    p.appendChild(el('div', 'ph-title', `<b>${pay} → ${DESTS[m.dest].short}</b><span class="k">${v.name}</span>`));
    if (m.step === 'failed') {
      p.appendChild(el('p', 'tip warn', `Mission failed: ${m.why || 'unknown'}.`));
      p.appendChild(btn('Scrap rocket', 'ghost', () => { St.removeVessel(v); St.save(); invalidatePanel(); }));
      return;
    }
    const steps = V.MISSION_STEPS[m.dest];
    const tl = el('div', 'tl'); p.appendChild(tl);
    const rows = steps.map(s => { const r = el('div', 'tls', `<i></i><span>${s}</span><small></small>`); tl.appendChild(r); return r; });
    p.appendChild(el('p', 'tip', 'Fully automatic. Use ◀ ▶ at the top to speed time up.'));
    updaters.push(() => {
      const vv = St.byId(v.id); if (!vv || !vv.mission) return;
      const UT = G.S.ut, k = V.missionStep(vv, UT);
      rows.forEach((r, i) => { r.className = 'tls ' + (i < k ? 'done' : i === k ? 'cur' : ''); r.querySelector('small').textContent = i === k ? missionDetail(vv, UT) : ''; });
    });
  });
}
function missionDetail(v, UT) {
  const m = v.mission, i = V.orbitInfo(v, UT), alt = V.altitude(v, UT);
  if (v.mode === 'landed') return 'Ignition';
  if (m.dest === 'sub') return fmtDist(alt);
  if (v.auto === 'ascent') return v.coast ? `Ap ${fmtDist(i.ap)} · ${fmtDist(alt)}` : `${fmtDist(alt)} · Ap ${fmtDist(Math.max(0, i.ap))}`;
  if (v.auto === 'circ') return v.burning ? `Pe ${fmtDist(i.pe)}` : `in ${fmtT(v.circ.t - V.burnTime(v, v.circ.dv) / 2 - UT)}`;
  if (v.auto === 'node') return v.burning ? `${fmtV(V.burnRemaining(v))} left` : `in ${fmtT(v.node ? v.node.t - V.burnTime(v, Math.hypot(v.node.pro, v.node.rad)) / 2 - UT : 0)}`;
  if (m.step === 'transfer_plan' || m.step === 'correct_plan') return 'Computing trajectory';
  if (m.step === 'coast' && v.pred && v.pred[0]) return `arrive in ${fmtT(v.pred[0].t1 - UT)}`;
  if (m.step === 'final') return m.dest === 'station' ? 'Closing in' : '';
  return '';
}

// ---------------------------------------------------------------- TECH
function renderTech(page) {
  const S = G.S;
  page.innerHTML = '';
  page.appendChild(el('div', 'pg-head', `<h2>Research</h2><span class="c-sci">${fmt(S.res.science)} science · +${fmt(G.R.science * 3600)}/h</span>`));
  for (const t of TECH) {
    const st = St.techState(t);
    const c = el('div', 'tech ' + st, `<div><b>${t.name}</b><small>${t.unlocks}</small>${t.req.length ? `<small class="req">Requires: ${t.req.map(r => TECH.find(x => x.id === r).name).join(', ')}</small>` : ''}</div>`);
    if (st === 'done') c.appendChild(el('span', 'tag', '✓ Done'));
    else {
      const b = btn(`${fmt(t.cost)} sci`, st === 'open' ? '' : 'ghost', () => {
        if (st !== 'open' || S.res.science < t.cost) { sfx.no(); toast(st === 'open' ? 'Not enough science yet' : 'Research the requirements first'); return; }
        S.res.science -= t.cost; S.tech[t.id] = true; St.save(); sfx.goal(); buzz(40); toast(`Researched: ${t.name}`, 'good'); renderTech(page);
      });
      b.disabled = st !== 'open' || S.res.science < t.cost;
      c.appendChild(b);
    }
    page.appendChild(c);
  }
  page.appendChild(el('p', 'tip', 'Science comes from Research Labs at the base, satellites and space stations (more around distant worlds), and from completing missions.'));
}

// ---------------------------------------------------------------- GOALS
function renderGoals(page) {
  const S = G.S;
  page.innerHTML = '';
  page.appendChild(el('div', 'pg-head', `<h2>Missions</h2><span>${S.goal}/${St.GOALS.length} complete</span>`));
  St.GOALS.forEach((g, i) => {
    const st = i < S.goal ? 'done' : i === S.goal ? 'cur' : 'todo';
    if (i > S.goal + 3) return;
    page.appendChild(el('div', 'goal ' + st, `<span class="gi">${st === 'done' ? '✓' : i + 1}</span><div><b>${g.text}</b><small>Reward: ${fmtCost(g.reward)}</small></div>`));
  });
  if (S.goal + 4 < St.GOALS.length) page.appendChild(el('p', 'tip', `${St.GOALS.length - S.goal - 4} more missions after these…`));
  page.appendChild(el('h3', '', 'Records'));
  const soi = Object.keys(S.stats.soi).map(b => BODIES[b].name).join(', ') || '—';
  page.appendChild(el('div', 'stats', `<div class="stat">Launches<b>${S.stats.launches}</b></div><div class="stat">Highest (Terra)<b>${fmtDist(S.stats.maxAlt)}</b></div>
    <div class="stat">Worlds visited<b>${soi}</b></div><div class="stat">Modules docked<b>${S.stats.docks}</b></div>`));
}

// ---------------------------------------------------------------- menu & help
export function openMenu() {
  const S = G.S, wrap = el('div');
  const row = (label, get, set) => {
    const r = el('div', 'mrow', `<span>${label}</span>`);
    const t = el('button', 'toggle' + (get() ? ' on' : ''), get() ? 'ON' : 'OFF');
    t.addEventListener('click', () => { set(!get()); t.className = 'toggle' + (get() ? ' on' : ''); t.textContent = get() ? 'ON' : 'OFF'; St.save(); });
    r.appendChild(t); wrap.appendChild(r);
  };
  row('Sound', () => S.settings.sound, x => { S.settings.sound = x; audio.enabled = x; });
  row('Vibration', () => S.settings.haptics, x => { S.settings.haptics = x; });
  wrap.appendChild(el('p', 'tip', `Grim Frontier v${VERSION}. Progress saves automatically on this phone.`));
  modal('Menu', wrap, [
    { label: 'How to fly', cls: 'ghost', fn: showFlyHelp },
    { label: 'Resume' },
    { label: 'Reset progress', cls: 'danger', fn: () => modal('Reset everything?', 'This deletes your base, rockets and research and starts over. It can\'t be undone.', [
      { label: 'Cancel', cls: 'ghost' },
      { label: 'Yes, reset', cls: 'danger', fn: () => { localStorage.removeItem(St.SAVE_KEY); location.reload(); } },
    ]) },
  ]);
}
export function showFlyHelp() {
  modal('How it works', `<ol class="help">
    <li><b>Base</b>: mines, fuel plants and labs produce resources, even while you're away.</li>
    <li><b>Launch</b>: pick a payload and a destination. The right rocket is chosen for you. Pay with metal and fuel, then tap Launch.</li>
    <li>The flight is <b>automatic</b>: liftoff, gravity turn, coast, circularize, and for Selene a transfer and capture. Watch your orbit line form, and speed up time with the arrows.</li>
    <li>Every payload keeps working: satellites earn science, comm satellites boost the base, stations host labs, and outposts mine Selene.</li>
    <li>Spend science in <b>Research</b> on bigger rockets and new payloads.</li>
  </ol>`, [{ label: 'Got it' }]);
}
export function showWelcome() {
  modal('Grim Frontier', `You run a young space program on <b>Terra</b>.<br><br>
    <b>Base</b>: mines, fuel plants and labs produce resources, even while you're away.<br>
    <b>Launch</b>: buy a rocket and payload with those resources. The flight to orbit is automatic.<br>
    <b>Space</b>: every satellite, station module and outpost earns more resources.<br><br>
    Start with a <b>Sounding Rocket</b> for some quick science, then put a satellite in orbit.`, [{ label: 'Let\'s go' }]);
}
