// Grim Frontier — interface: top bar, mission bar, tabs, panels, launch catalog, research, missions, menus.
import { SYS, BODIES, PARTS, BUILDINGS, BUILD_ORDER, bstats, PAD, HANGAR, TECH, HOME, VERSION, ROCKETS, PAYLOADS,
         PAYLOAD_ORDER, DESTS, DEST_ORDER, SOUNDING_SCI, OUTPOST, COMM_BONUS, OBS, PROJECTS, SCRAP_SHARE, BOOSTER_SCRAP, WORLDS, MOD_NAMES, modName, MOD_TEXT, COLONY, FREIGHT, EXO, EXO_ORDER, exoLine, ARK, SHIPYARD, COMPLEX, STATION_POWER, STATION_RING, milestone } from './data.js';
import * as O from './orbit.js';
import * as V from './vessel.js';
import * as St from './state.js';
import { G } from './state.js';
import { App } from './app.js';
import { drawRocket, partsHeight, fmtDist, ping, padX } from './render.js';
import * as Rn from './render.js';
import { drawArk, ARK_EXTENT } from './art.js';
import * as A2 from './art2.js';
import { sfx, audio, initAudio, music } from './audio.js';
import * as Report from './report.js';
import * as Keys from './keys.js';
import * as PL from './playlog.js';

const $ = id => document.getElementById(id);
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
// (an accidental double tap lands twice on the same button within a moment: only the first one counts, so a purchase
// is never made twice; deliberate repeated taps are slower than this)
function btn(label, cls, fn) { const b = el('button', 'btn ' + (cls || ''), label); b.addEventListener('click', e => { const t = performance.now(); if (b._t && t - b._t < 250) return; b._t = t; initAudio(); fn && fn(e); }); return b; }
const stat = (k, val) => `<div class="stat">${k}<b>${val}</b></div>`;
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
  s = Math.max(0, Math.round(s));
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${String(x).padStart(2, '0')}s` : `${x}s`;
}
const fmtV = v => `${Math.round(v).toLocaleString()} m/s`;
const perMin = r => `${fmt(r * 60)}/min`, perHour = r => `${fmt(r * 3600)}/h`;
function fmtCost(c) {
  const p = [];
  if (c.metal) p.push(`${fmt(c.metal)} metal`);
  if (c.fuel) p.push(`${fmt(c.fuel)} t fuel`);
  if (c.science) p.push(`${fmt(c.science)} science`);
  if (c.he3) p.push(`${fmt(c.he3)} He-3`);
  for (const e of EXO_ORDER) if (c[e]) p.push(`${fmt(c[e])} ${EXO[e].name.toLowerCase()}`);
  return p.join(' · ') || 'free';
}
function shortfall(c) {
  const r = G.S.res, out = [];
  if ((c.metal || 0) > r.metal) out.push(`${fmt(c.metal - r.metal)} metal`);
  if ((c.fuel || 0) > r.fuel) out.push(`${fmt(c.fuel - r.fuel)} t fuel`);
  if ((c.science || 0) > r.science) out.push(`${fmt(c.science - r.science)} science`);
  if ((c.he3 || 0) > (r.he3 || 0)) out.push(`${fmt(c.he3 - (r.he3 || 0))} He-3`);
  for (const e of EXO_ORDER) if ((c[e] || 0) > (G.S.exo[e] || 0)) out.push(`${fmt(c[e] - (G.S.exo[e] || 0))} ${EXO[e].name.toLowerCase()} (station hold)`);
  return out;
}
function waitTime(c) {
  const r = G.S.res, R = G.R; let t = 0;
  if ((c.metal || 0) > r.metal) t = Math.max(t, R.metal > 0 ? (c.metal - r.metal) / R.metal : Infinity);
  if ((c.fuel || 0) > r.fuel) t = Math.max(t, R.fuel > 0 ? (c.fuel - r.fuel) / R.fuel : Infinity);
  if ((c.science || 0) > r.science) t = Math.max(t, R.science > 0 ? (c.science - r.science) / R.science : Infinity);
  if ((c.he3 || 0) > (r.he3 || 0)) t = Math.max(t, R.he3 > 0 ? (c.he3 - (r.he3 || 0)) / R.he3 : Infinity);
  if (EXO_ORDER.some(e => (c[e] || 0) > (G.S.exo[e] || 0))) t = Infinity;          // (exotics come by freight: no steady rate to count on)
  return t;
}
function overCap(c) { return (c.metal || 0) > G.R.metalCap ? 'metal' : (c.fuel || 0) > G.R.fuelCap ? 'fuel' : null; }
function why(c) {
  const cap = overCap(c);
  if (cap) return `Needs more ${cap} storage. Upgrade a Storage Yard`;
  const s = shortfall(c);
  if (!s.length) return '';
  const t = waitTime(c);
  return `${s.join(', ')} short${isFinite(t) ? ` · ready in ${fmtT(t)}` : ''}`;
}

// ---------------------------------------------------------------- resource ledger (tap a resource in the top bar)
// what you have, where it comes from, and what it is needed for, so every resource's purpose is plain
export function openLedger(k) {
  const S = G.S, R = G.R, src = R.src || {}, rows = [], need = [];
  const per = k === 'metal' || k === 'fuel' ? perMin : perHour;
  const exo = EXO[k], name = RES_NAME[k] || k;
  const stock = exo ? St.holdGet(k) : k === 'colonists' ? St.totalColonists() : S.res[k] || 0;
  const cap = k === 'metal' ? R.metalCap : k === 'fuel' ? R.fuelCap : exo ? St.holdCap(k) : null;
  const add = (label, v) => { if (v > 1e-9) rows.push(stat(label, per(v))); };
  if (k === 'metal') { add('Terra mines', src.metal.base); add('Colonies', src.metal.outposts); add('Salvage crews', R.haul); }
  else if (k === 'fuel') { add('Terra refineries', src.fuel.base); add('Colonies', src.fuel.outposts); }
  else if (k === 'science') { add('Satellites', src.science.satellites); add('Stations', src.science.station); add('Colonies', src.science.outposts); }
  else if (k === 'he3') { add('Colonies', R.he3); need.push('Voyager (30) and Colossus (100) launches'); }
  else if (exo) { const W = WORLDS[exo.world], mod = W && Object.keys(W.mods).find(m => W.mods[m].exo && W.mods[m].exo[k]);
    rows.push(stat('Made at', BODIES[exo.world] ? BODIES[exo.world].name : '—'), stat('Made by', mod ? `${modName(mod, exo.world)} module` : '—'), stat('Comes home by', 'freighter or colony run')); }
  else if (k === 'colonists') rows.push(stat('Colonies', St.bases().length), stat('Comes from', `Growth in each colony's room${St.payloadUnlocked('transport') ? ' · Colonist Transports from Terra' : ''}`));
  // what it's needed for
  const open = TECH.filter(t => !S.tech[t.id] && St.techState(t) !== 'locked'), tc = t => St.techCost(t)[k] || 0;
  const rs = open.filter(t => tc(t) > 0);
  if (rs.length) need.push(`Research: ${rs.slice(0, 4).map(t => `${t.name} (${fmt(tc(t))})`).join(', ')}${rs.length > 4 ? ` and ${rs.length - 4} more` : ''}`);
  if (k === 'metal' || k === 'fuel') {
    // the cheapest base upgrade and the launch picked on the Launch tab, so "what is this for" has a number
    let best = null;
    S.plots.forEach(p => { if (p && p.l < St.maxLevel(p.b)) { const c = St.plotUpCost(p); if (c[k] && (!best || c[k] < best.c)) best = { c: c[k], name: `${BUILDINGS[p.b].name} to level ${p.l + 1}` }; } });
    if (best) need.push(`Next base upgrade: ${best.name}, ${fmt(best.c)}${k === 'fuel' ? ' t' : ''}`);
    const pk = S.pick || {}, rk = pk.payload && pk.dest && pk.dest !== 'sub' && St.payloadUnlocked(pk.payload) ? St.rocketFor(pk.payload, pk.dest) : null;
    if (rk) { const b = St.launchBill(rk, pk.payload, pk.dest); if (b[k]) need.push(`The launch you have picked (${PARTS[pk.payload].name}): ${fmt(b[k])}${k === 'fuel' ? ' t' : ''}`); }
    need.push(k === 'metal' ? 'Buildings, launches, freighters and the Launch Complex' : 'Every launch, freighter and lifter run; the Ark\'s propellant farm');
  }

  if (k === 'colonists') need.push('Crew for colony modules; with a Construction Dock, sleepers for the Ark ride up by freighter');
  const ark = St.arkStillNeeds(k === 'colonists' ? 'sleepers' : k);
  if (St.arkOpen() && ark > 0) need.push(`The Ark: ${fmt(ark)} more${k === 'science' ? ' (taken as the bridge is built)' : ' from the station hold'}${['metal', 'he3', 'fuel'].includes(k) ? ` · ${fmt(St.holdGet(k))} up there now` : ''}`);
  const body = `<div class="stats">${stat('You have', fmt(stock) + (cap && cap !== Infinity ? ` / ${fmt(cap)}` : ''))}${rows.join('')}</div>` +
    (need.length ? `<h4 class="sub">Needed for</h4><ul class="ledger">${need.map(x => `<li>${x}</li>`).join('')}</ul>` : '') +
    (exo ? `<p class="tip">${exo.name} is kept in the station hold (Exotics Vaults make room for more).</p>` : '');
  modal(name, body, [{ label: 'Close' }]);
}
// the second, slim row: the exotic materials in the station hold, the colonists, and the Ark (once they matter)
export function updateTop2() {
  const S = G.S, bar = $('top2'); if (!bar) return;
  const show = St.yardOpen() || EXO_ORDER.some(e => (S.exo[e] || 0) > 0);
  if (bar.hidden === show) bar.hidden = !show;
  if (!show) return;
  if (!bar.dataset.built) {
    bar.dataset.built = '1';
    const AB = { iridium: 'Ir', biomass: 'Bio', mhyd: 'MH', aerogel: 'Aer' };
    bar.innerHTML = EXO_ORDER.map(e => `<button class="r2" data-k="${e}" aria-label="${EXO[e].name}"><i style="background:${EXO[e].color}"></i><span>${AB[e]}</span><b></b></button>`).join('') + `<button class="r2" data-k="colonists"><span>Pop</span><b></b></button><button class="r2 ark" data-k="ark"><span>Ark</span><b></b></button>`;
    bar.querySelectorAll('.r2').forEach(b => b.onclick = () => { sfx.click(); if (b.dataset.k === 'ark') { setTab('goals'); return; } openLedger(b.dataset.k); });
  }
  for (const b of bar.querySelectorAll('.r2')) {
    const k = b.dataset.k, v = k === 'colonists' ? fmt(Math.floor(St.totalColonists())) : k === 'ark' ? (St.arkOpen() ? `${Math.round(St.arkProgress() * 100)}%` : '') : fmt(S.exo[k] || 0);
    const bb = b.querySelector('b'); if (bb.textContent !== v) bb.textContent = v;
    if (k === 'ark') b.hidden = !St.arkOpen();
  }
}

// ---------------------------------------------------------------- toast & modal
let toastTimer = 0;
// while missions catch up after time away, their toasts are collected for the welcome-back list instead of flashing by
let toastSink = null;
export function setToastSink(arr) { toastSink = arr; }
export function toast(msg, kind) {
  try { Report.log('toast', msg); } catch (e) {}
  if (toastSink) { toastSink.push(msg); return; }
  const t = $('toast'); t.textContent = msg; t.className = 'show ' + (kind || '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 3000);
}
export function modal(title, body, buttons, opts = {}) {
  const m = $('modal'); m.dataset.sticky = opts.sticky ? '1' : '';
  $('modal-title').textContent = title;
  const b = $('modal-body'); b.innerHTML = '';
  if (typeof body === 'string') b.innerHTML = body; else b.appendChild(body);
  const bw = $('modal-btns'); bw.innerHTML = '';
  for (const x of buttons || [{ label: 'OK' }]) bw.appendChild(btn(x.label, x.cls, () => { if (!x.keep) closeModal(); x.fn && x.fn(); }));
  m.hidden = false;
}
export const closeModal = () => { $('modal').hidden = true; };
// the back button / Escape: an open pop-up closes (unless it is one you must answer), else nothing; true if it closed one
export const modalOpen = () => !$('modal').hidden;
export function backOut() { const m = $('modal'); if (m.hidden) return false; if (m.dataset.sticky) return true; closeModal(); return true; }

// ---------------------------------------------------------------- top bar (numbers ease toward their value)
const shown = { metal: 0, fuel: 0, science: 0, he3: 0 }, lastRate = { metal: 0, fuel: 0, science: 0, he3: 0 };
let topInit = false;
// a one-shot animation class; 'fadein' is taken off again afterwards, or every later rebuild of the same page
// (the 10 s research refresh, a panel update) would replay it and flash the whole page
function pulse(node, cls = 'pulse') {
  node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls);
  if (cls === 'fadein') { clearTimeout(node._pulseT); node._pulseT = setTimeout(() => node.classList.remove(cls), 600); }
}
export function tickTop(dt) {
  const S = G.S;
  // a rocket waiting for your go (other than the one you are watching, whose own button pulses): the Fleet button blinks
  { const watched = App.tab === 'flight' ? S.active : null;
    const waiting = S.vessels.some(x => x.kind === 'ship' && !x.gone && x.id !== watched && ((x.mission && x.mission.gate) || x.stageReady));
    const fb = $('fleetbtn'); if (fb.classList.contains('waiting') !== waiting) fb.classList.toggle('waiting', waiting); }
  for (const k of ['metal', 'fuel', 'science', 'he3']) {
    const target = S.res[k] || 0;
    if (!topInit) shown[k] = target;
    const d = target - shown[k];
    shown[k] = Math.abs(d) < 0.05 ? target : shown[k] + d * Math.min(1, dt * 6);
    const id = { metal: 'r-metal', fuel: 'r-fuel', science: 'r-sci', he3: 'r-he3' }[k];
    const v = $(id).querySelector('.v'), s = fmt(shown[k]);
    if (v.textContent !== s) v.textContent = s;
    // a meaningful jump (reward, recovery) gets a soft glow
    if (topInit && d > Math.max(5, target * 0.04)) pulse($(id));
  }
  topInit = true;
}
export function updateTop() {
  const S = G.S, R = G.R;
  const set = (id, cap, rate, full, rateVal, key) => {
    const n = $(id);
    n.querySelector('.cap').textContent = cap;
    const r = n.querySelector('.rate');
    if (r.textContent !== rate) r.textContent = rate;
    n.classList.toggle('full', !!full);
    if (key) { if (topInit && lastRate[key] > 0 && rateVal > lastRate[key] * 1.02) pulse(r, 'up'); lastRate[key] = rateVal; }
  };
  set('r-metal', '/' + fmt(R.metalCap), '+' + perMin(R.metal), S.res.metal >= R.metalCap - 0.5, R.metal, 'metal');
  set('r-fuel', '/' + fmt(R.fuelCap), '+' + perMin(R.fuel), S.res.fuel >= R.fuelCap - 0.05, R.fuel, 'fuel');
  set('r-sci', '', '+' + perHour(R.science), false, R.science, 'science');
  const he = $('r-he3'), showHe = (S.res.he3 || 0) > 0 || (R.he3 || 0) > 0;
  if (he.hidden === showHe) he.hidden = !showHe;
  if (showHe) set('r-he3', '', '+' + perHour(R.he3 || 0), false, R.he3 || 0, 'he3');
  $('r-pw').querySelector('.v').textContent = fmt(R.supply);
  set('r-pw', '/' + fmt(R.demand), R.eff < 1 ? `${Math.round(R.eff * 100)}% output` : 'balanced', false);
  $('r-pw').classList.toggle('low', R.eff < 1);
  updateTop2();
  // mission bar
  const g = St.goalProgress(), gb = $('goalbar');
  gb.querySelector('.gt').textContent = g ? g.text : 'Program complete. Every world explored.';
  gb.querySelector('.gr').textContent = g ? fmtCost(g.reward) : '';
  const p = g && g.p ? g.p() : null;
  gb.querySelector('.gp i').style.width = p ? `${p[0] / p[1] * 100}%` : '0%';
  gb.querySelector('.gp').style.opacity = p ? 1 : 0;
}
// one mission done: its name and reward. Several at once (an old save's first load): one note for them all
export function goalDone(gs) {
  pulse($('goalbar'), 'done');
  if (gs.length === 1) { toast(`Mission complete: ${gs[0].text} · +${fmtCost(gs[0].reward)}`, 'good'); return; }
  const tot = {}; for (const g of gs) for (const k in g.reward) tot[k] = (tot[k] || 0) + g.reward[k];
  toast(`${gs.length} missions complete · +${fmtCost(tot)}`, 'good');
}

// ---------------------------------------------------------------- tabs
export function setTab(t) {
  try { Report.log('tab', t); } catch (e) {}
  if (t === 'goals' && App.tab !== 'goals') App.goalsFrom = App.tab;
  App.tab = t;
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === t);
  const page = $('page');
  if (t === 'launch' || t === 'tech' || t === 'goals') {
    page.hidden = false; page.innerHTML = ''; page.scrollTop = 0;
    if (t === 'launch') renderLaunch(page);
    if (t === 'tech') renderTech(page);
    if (t === 'goals') renderGoals(page);
    pulse(page, 'fadein');
    lastSig = pageSig();          // (or the first page tick drew it all again mid fade-in: the Launch tab flickered)
  } else { page.hidden = true; App.forceFrame = true; }      // (the view under it is drawn at once, not left showing its old picture)
  $('hud').hidden = t !== 'flight';
  $('fleetbtn').hidden = t !== 'flight' && t !== 'base';
  document.body.classList.toggle('tab-base', t === 'base');
  document.body.classList.toggle('tab-page', t === 'launch' || t === 'tech' || t === 'goals');
  panelKey = ''; refreshPanel();
}
export function refreshPage() {
  const page = $('page'); if (page.hidden) return;
  const y = page.scrollTop;
  if (App.tab === 'launch') renderLaunch(page);
  if (App.tab === 'tech') renderTech(page);
  if (App.tab === 'goals') renderGoals(page);
  page.scrollTop = y;
}

// ---------------------------------------------------------------- panel under the canvas
let panelKey = '', lastPanel = '', updaters = [];
function setPanel(key, build) {
  if (key === panelKey) { for (const u of updaters) u(); return; }
  // the same thing rebuilt (a new module, a freighter leaving) keeps its scroll; something new starts at the top
  const same = lastPanel.split('|').slice(0, 3).join('|') === key.split('|').slice(0, 3).join('|');
  panelKey = lastPanel = key; updaters = [];
  const p = $('panel'), keep = same ? p.scrollTop : 0;
  // scrolled down, the top edge fades out instead of slicing through a line of text (it looked cut off)
  if (!p._fadeHook) { p._fadeHook = true; p.addEventListener('scroll', () => p.classList.toggle('scrolled', p.scrollTop > 2), { passive: true }); }
  p.innerHTML = '';
  build(p);
  p.scrollTop = keep; p.classList.toggle('scrolled', p.scrollTop > 2);
  for (const u of updaters) u();
  if (!same) pulse(p, 'fadein');
}
export function invalidatePanel() { panelKey = ''; }
export function refreshPanel() {
  if (App.tab === 'base') return basePanel();
  if (App.tab === 'flight') return flightPanel();
  setPanel('none', () => {});
}
function head(p, title, sub, onClose) {
  const h = el('div', 'phead', `<h3>${title}</h3>${sub ? `<span class="k">${sub}</span>` : ''}`);
  if (onClose) { const x = el('button', 'x', '✕'); x.addEventListener('click', () => { sfx.click(); onClose(); }); h.appendChild(x); }
  p.appendChild(h);
}

// ---- base
function basePanel() {
  const S = G.S, i = App.baseSel;
  const cxi = 3 + S.plots.length;
  const slot = i === 0 ? { b: 'pad', l: S.pad } : i === 1 ? { b: 'hangar', l: S.hangar } : i === 2 ? { b: 'obs', l: S.obs } : i === cxi && St.complexOpen() ? { b: 'complex', l: S.complex.level } : i >= 3 && i < cxi ? S.plots[i - 3] : undefined;
  setPanel(`base|${i}|${slot ? slot.b + slot.l : 'x'}|${i === 2 ? S.survey.runs.length + '.' + Object.keys(S.survey.done).length : ''}|${slot && slot.b === 'salvage' ? S.wrecks.length : ''}|${slot && slot.b === 'complex' ? S.complex.routes.map(r => r.id + (r.t1 ? 1 : 0) + (r.paused ? 1 : 0)).join(',') + St.arkOpen() + S.holdLaunches + S.freighters.map(f => (f.t1 ? 1 : 0) + (f.auto ? 2 : 0) + (f.waiting || '')).join('') : ''}`, p => {
    if (i < 0) return overview(p);
    groupChips(p, i);
    if (i === 2) return observatory(p);
    if (slot && slot.b === 'complex') return complexCard(p);
    if (!slot) return i < 3 + S.plots.length ? buildMenu(p, i - 3) : overview(p);
    buildingCard(p, i, slot);
  });
}
// Terra's own standing, the way colonies have theirs: the space center grows in rank with the total of its buildings'
// levels (cosmetic: a sense of how far home has come, next to the colonies' tiers)
const HOME_RANKS = [[0, 'Launch Site'], [12, 'Test Range'], [30, 'Spaceport'], [60, 'Space Center'], [110, 'Cosmodrome'], [190, 'Star Port']];
function homeLevels() { const S = G.S; return (S.pad || 0) + (S.hangar || 0) + (S.obs || 0) + St.plotLevels() + (S.complex && S.complex.level || 0); }
function homeRank() {
  const n = homeLevels(); let i = 0; while (i < HOME_RANKS.length - 1 && n >= HOME_RANKS[i + 1][0]) i++;
  const next = HOME_RANKS[i + 1];
  return { n, i, name: HOME_RANKS[i][1], next, fill: next ? (n - HOME_RANKS[i][0]) / (next[0] - HOME_RANKS[i][0]) : 1 };
}
function homeRankBox() {
  const box = el('div', 'colony', `<div class="tier"><span class="k">Rank</span><b></b><small></small></div><div class="progress"><i></i></div>`);
  const up = () => { const r = homeRank(); box.querySelector('b').textContent = r.name; box.querySelector('small').textContent = r.next ? `${r.next[1]} at ${r.next[0]} building levels · ${r.n} now` : `Top rank · ${r.n} building levels`; box.querySelector('i').style.width = `${Math.round(r.fill * 100)}%`; };
  up(); updaters.push(up); return box;
}
function overview(p) {
  head(p, 'Space Center', 'Terra · homeworld');
  p.appendChild(homeRankBox());
  const box = el('div', 'ledger'); p.appendChild(box);
  p.appendChild(el('p', 'tip', 'Tap a building to upgrade it, or an empty plot to build. Swipe sideways to see the whole base. Production continues while you\'re away (up to 12 hours).'));
  updaters.push(() => {
    const R = G.R, src = R.src;
    const row = (k, v, cls) => `<div class="lrow2 ${cls || ''}"><span>${k}</span><b>${v}</b></div>`;
    box.innerHTML =
      row('Metal', perMin(R.metal), 'tot') + row('Base mines', perMin(src.metal.base)) + (src.metal.outposts ? row('Off-world bases', perMin(src.metal.outposts)) : '') +
      row('Fuel', `${fmt(R.fuel * 60)} t/min`, 'tot') +
      row('Science', perHour(R.science), 'tot') + row('Satellites', perHour(src.science.satellites)) +
      (R.track ? row('Tracking stations', `×${(1 + R.track * R.eff).toFixed(2)}`) : '') + (src.science.station ? row('Station', perHour(src.science.station)) : '') +
      (R.comms ? row('Comm network bonus', `+${Math.round((R.bonus - 1) * 100)}%`, 'tot') : '') +
      (G.S.wrecks.length ? row('Wreck scrap', R.haulCap > 0 ? `${fmt(R.scrap)} · hauling ${perMin(R.haulCap)}` : `${fmt(R.scrap)} · needs a Salvage Yard`, 'tot') : '');
  });
}
function effLine(q) {
  const type = q.b, s = St.plotOut(q), fx = G.R.fx || {};      // (every crew at its own level)
  if (type === 'mine') return `+${perMin(s.metal * G.R.bonus * (1 + fx.metal))} metal`;
  if (type === 'fuel') return `+${fmt(s.fuel * 60 * G.R.bonus * (1 + fx.fuel))} t fuel/min`;
  if (type === 'solar' || type === 'wind') return `+${fmt(s.power)} power`;
  if (type === 'track') return `+${Math.round(s.track * 100)}% satellite science`;
  if (type === 'store') return `${fmt(s.metalCap * (1 + fx.store))} metal · ${fmt(s.fuelCap * (1 + fx.store))} t fuel`;
  if (type === 'salvage') return `hauls ${perMin(s.haul * G.R.eff)} scrap`;
  return '';
}
function buildMenu(p, plot) {
  const type = St.plotType(plot), B = BUILDINGS[type];
  head(p, 'Empty plot', `zoned for ${B.name}`, () => { App.baseSel = -1; });
  p.appendChild(el('p', 'tip', B.desc));
  const st = el('div', 'stats'); p.appendChild(st);
  const b = btn(`Build ${B.name}<small></small>`, '', () => {
    const c = St.buildCost(type);
    if (!St.canAfford(c)) { sfx.no(); toast(why(c)); return; }
    St.pay(c); St.buildPlot(plot, type); Report.log('act', `build ${type} · ${fmtCost(c)}`); St.recalc(); St.save(); sfx.build(); buzz(15);
    App.flash = { i: plot + 3, t: performance.now() };
    invalidatePanel();
  });
  p.appendChild(b);
  const note = el('div', 'note'); p.appendChild(note);
  updaters.push(() => {
    const c = St.buildCost(type), s2 = bstats(type, 1);
    st.innerHTML = `<div class="stat wide">Output<b>${effLine({ b: type, l: 1, cl: [1] })}</b></div>` + (s2.power < 0 ? `<div class="stat wide">Power use<b>${-s2.power}</b></div>` : '');
    b.querySelector('small').textContent = fmtCost(c);
    b.disabled = !St.canAfford(c); note.textContent = why(c) || '';
  });
}
// ---- observatory: slow surveys on the wall clock
function observatory(p) {
  const S = G.S;
  head(p, 'Observatory', `Level ${S.obs}`, () => { App.baseSel = -1; });
  const runBox = el('div', 'runs'); p.appendChild(runBox);
  const list = el('div', 'plist'); p.appendChild(list);
  const runs = S.survey.runs.map(r => {
    const P = PROJECTS.find(x => x.id === r.id);
    const row = el('div', 'run', `<div><b>${P.name}</b><small>${P.text}</small></div><span class="rt"></span><div class="progress"><i></i></div>`);
    if (S.dev) { const f = btn('Finish', 'sm ghost', () => { r.end = Date.now(); }); row.appendChild(f); }
    runBox.appendChild(row); return { r, row };
  });
  if (!runs.length) runBox.appendChild(el('p', 'tip', 'Pick a survey. It runs on its own, even with the app closed.'));
  const slots = St.surveySlots();
  for (const P of St.surveyList(4)) {
    const c = el('div', 'tech open', `<div><b>${P.name}</b><small>${P.text}</small><small class="req">${fmtT(St.surveyTime(P))}</small></div>`);
    const b = btn(`${fmtCost(St.projectCost(P))}<small>start</small>`, '', () => {
      if (S.survey.runs.length >= slots) { sfx.no(); toast(slots > 1 ? 'Both telescopes are busy' : 'The telescope is busy'); return; }
      if (!St.canAfford(St.projectCost(P))) { sfx.no(); toast(why(St.projectCost(P))); return; }
      St.startSurvey(P); St.save(); sfx.build(); buzz(12); invalidatePanel();
    });
    c.appendChild(b); list.appendChild(c);
    updaters.push(() => { const ok = S.survey.runs.length < slots && St.canAfford(St.projectCost(P)); b.disabled = !ok; c.classList.toggle('dim', !ok); });
  }
  if (!St.surveyList(1).length && !runs.length) list.appendChild(el('p', 'tip', 'Every survey is complete.'));
  const max = OBS.max;
  const up = btn('Upgrade<small></small>', 'ghost', () => {
    const c = { metal: OBS.cost[S.obs] };
    if (S.obs >= max || !St.canAfford(c)) { sfx.no(); return; }
    St.pay(c); S.obs++; St.save(); sfx.build(); App.flash = { i: 2, t: performance.now() }; invalidatePanel();
  });
  p.appendChild(el('p', 'tip', `Each level makes surveys ${Math.round(OBS.speed * 100)}% faster. Level ${OBS.twoAt} adds a second telescope.`));
  p.appendChild(up);
  updaters.push(() => {
    const now = Date.now();
    for (const { r, row } of runs) {
      const f = Math.min(1, (now - r.start) / (r.end - r.start));
      row.querySelector('.progress i').style.width = `${f * 100}%`;
      row.querySelector('.rt').textContent = fmtT(Math.max(0, (r.end - now) / 1000));
    }
    if (S.obs >= max) { up.disabled = true; up.querySelector('small').textContent = 'max level'; return; }
    const c = { metal: OBS.cost[S.obs] }; up.querySelector('small').textContent = fmtCost(c); up.disabled = !St.canAfford(c);
  });
}
// where the crashed stages lie and how far the crews have got with each
const downrange = w => Math.abs(O.wrapPi(w.surf - Math.PI / 2)) * BODIES[HOME].R;
function salvageSites(p) {
  const S = G.S;
  p.appendChild(el('h4', 'sub', `Wreck sites <span>${S.wrecks.length ? `${S.wrecks.length} out there` : 'none'}</span>`));
  if (!S.wrecks.length) { p.appendChild(el('p', 'tip', 'Nothing to haul. When a spent stage deorbits and comes down on Terra it leaves a wreck site downrange, and your crews truck the scrap back here as metal. A wreck left alone just sits there.')); return; }
  const box = el('div', 'runs'); p.appendChild(box);
  const rows = S.wrecks.map((w, k) => {
    const r = el('div', 'run', `<div><b>Stage wreck</b><small>${fmt(downrange(w) / 1000)} km downrange${k === 0 ? ' · crews on site' : ' · waiting its turn'}</small></div><span class="rt"></span><div class="progress"><i></i></div>`);
    box.appendChild(r); return { w, r };
  });
  updaters.push(() => {
    for (const { w, r } of rows) {
      r.querySelector('.rt').textContent = `${fmt(w.max - Math.max(0, w.scrap))} / ${fmt(w.max)} hauled`;
      r.querySelector('.progress i').style.width = `${Math.round((1 - Math.max(0, w.scrap) / Math.max(1, w.max)) * 100)}%`;
    }
  });
}
// Solace: plots of one kind share a district, so the panel opens with a chip for each of them (28 Dec 2026)
function groupChips(p, i) {
  const g = Rn.baseGroup ? Rn.baseGroup(i) : [i]; if (g.length < 2) return;
  const S = G.S, seg = el('div', 'seg'); seg.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px'; p.appendChild(seg);
  g.forEach((j, n) => { const sl = S.plots[j - 3], type = St.plotType(j - 3), nm = BUILDINGS[type] ? BUILDINGS[type].name : 'Plot';
    seg.appendChild(btn(`${nm} ${n + 1}<small>${sl && sl.l > 0 ? 'Lv ' + sl.l : j - 3 < S.plots.length ? 'not built' : 'locked'}</small>`, 'chip' + (j === i ? ' on' : '') + (j - 3 < S.plots.length ? '' : ' ghost'),
      () => { if (j - 3 >= S.plots.length) return; App.baseSel = j; invalidatePanel(); })); });
}
function buildingCard(p, i, slot) {
  const S = G.S, type = slot.b;
  const name = type === 'pad' ? 'Launch Pad' : type === 'hangar' ? 'Assembly Hall' : BUILDINGS[type].name;
  const cw = type === 'store' ? 1 : St.crews(type);
  head(p, name, cw > 1 ? `${cw} crews · level ${slot.l}` : `Level ${slot.l}`, () => { App.baseSel = -1; });
  const desc = type === 'pad' ? 'Bigger pads take bigger rockets. Level 2 for the Workhorse, level 3 for the Voyager.'
    : type === 'hangar' ? 'Builds your rockets. Each level cuts rocket costs by 8%.' : BUILDINGS[type].desc;
  p.appendChild(el('p', 'tip', desc));
  const st = el('div', 'stats'); p.appendChild(st);
  const max = St.maxLevel(type);
  const up = btn('Upgrade<small></small>', '', () => {
    const isPlot = type !== 'pad' && type !== 'hangar', c = isPlot ? St.plotUpCost(S.plots[i - 3]) : St.upgradeCost(type, slot.l);
    if ((isPlot ? St.plotLow(S.plots[i - 3]) : slot.l) >= max) return;
    if (!St.canAfford(c)) { sfx.no(); toast(why(c)); return; }
    St.pay(c);
    if (type === 'pad') S.pad++; else if (type === 'hangar') S.hangar++; else St.plotUp(S.plots[i - 3]);
    Report.log('act', `upgrade ${type} to ${type === 'pad' ? S.pad : type === 'hangar' ? S.hangar : S.plots[i - 3].l} · ${fmtCost(c)}`);
    St.recalc(); St.save(); sfx.build(); buzz(15);
    App.flash = { i, t: performance.now() };
    invalidatePanel();
  });
  if (type === 'salvage') salvageSites(p);
  p.appendChild(up);
  const note = el('div', 'note'); p.appendChild(note);
  updaters.push(() => {
    const L = slot.l;
    let rows;
    const padTxt = ['Pathfinder', 'Pathfinder, Workhorse', 'Up to Voyager', 'All rockets', 'All rockets · Supply Pods carry double'];
    if (type === 'pad') rows = [['Launches', padTxt[L - 1], L < max ? padTxt[L] : '']];
    else if (type === 'hangar') rows = [['Rocket discount', `${Math.round((L - 1) * HANGAR.disc * 100)}%`, L < max ? `${Math.round(L * HANGAR.disc * 100)}%` : '']];
    else { const q = S.plots[i - 3]; rows = [['Output', effLine(q), effLine(St.plotNext(q))]]; const ms = 5 * (Math.floor(L / 5) + 1); if (type !== 'store') rows.push(['Milestone bonus', `+${Math.round((milestone(L) - 1) * 100)}%`, L < max ? `+${Math.round((milestone(ms) - 1) * 100)}% at level ${ms}` : '']); }
    const s = bstats(type, L);
    const po = type === 'pad' || type === 'hangar' ? null : St.plotOut(S.plots[i - 3]), pn = po && St.plotOut(St.plotNext(S.plots[i - 3]));
    if (po && po.power < 0) rows.push(['Power use', Math.round(-po.power), Math.round(-pn.power)]);
    const cls = po && type !== 'store' ? St.plotCrews(S.plots[i - 3]) : null, lag = cls && cls.some(x => x < L);
    if (cls && cls.length > 1) rows.push(['Crews', cls.map(x => x ? `Lv ${x}` : 'to build').join(' · '), '']);
    st.innerHTML = rows.map(([a, b, c]) => `<div class="stat wide">${a}<b>${b}${c !== '' && c !== b ? ` <span class="up">→ ${c}</span>` : ''}</b></div>`).join('');
    if ((po ? St.plotLow(S.plots[i - 3]) : L) >= max) { up.disabled = true; up.querySelector('small').textContent = 'max level'; note.textContent = ''; return; }
    const c = po ? St.plotUpCost(S.plots[i - 3]) : St.upgradeCost(type, L);
    up.firstChild.textContent = cls && cls.length > 1 ? (cls.some(x => x === 0) ? 'Build a crew' : 'Upgrade a crew') : 'Upgrade';
    up.querySelector('small').textContent = fmtCost(c);
    up.disabled = !St.canAfford(c);
    const w = why(c);
    note.className = overCap(c) ? 'note warn' : 'note';
    note.textContent = w || (G.R.eff < 1 && s.power < 0 ? `Low power: base running at ${Math.round(G.R.eff * 100)}%. Upgrade Solar Farms.` : '');
  });
}

// ---- flight
function flightPanel() {
  if (runFollow && App.cam.focus && App.cam.focus.type === 'run') return runPanel(runFollow);
  const v = St.active();
  if (!v) return setPanel('flight|none', fleetPanel);
  if (v.mission && v.mission.step !== 'done') return missionPanel(v);
  if (v.kind === 'ship') return shipPanel(v);
  assetPanel(v);
}
// following a freighter or lifter on the map: where it is in its flight plan, what it carries, when it gets there
function runPanel(f) {
  const isRoute = G.S.complex.routes.includes(f);
  setPanel(`flight|run|${f.id || f.name}|${f.t1 ? 1 : 0}`, p => {
    head(p, f.name, isRoute ? (f.kind === 'ark' ? 'Launch Complex · shipyard supply' : `Launch Complex · ${BODIES[f.world].name} run`) : `Freighter · ${WORLDS[f.world].name}`);
    const box = el('div', 'stats'); p.appendChild(box);
    const prog = el('div', 'progress'); prog.innerHTML = '<i></i>'; p.appendChild(prog);
    p.appendChild(el('p', 'tip', 'The camera rides along with it. Pinch to zoom; double-tap your own craft or pick another from Fleet to stop following.'));
    const row = el('div', 'row2');
    row.appendChild(btn('Fleet', 'ghost', openVessels));
    row.appendChild(btn('Stop following', '', () => { runFollow = null; App.cam.focus = null; setCamMode('map'); invalidatePanel(); }));
    p.appendChild(row);
    updaters.push(() => {
      const ph = f.t1 ? St.runPhase(f) : null, rs = App.runStates && App.runStates.find(x => x.run === f);
      const c = f.cargo ? (isRoute ? routeCargo(f) : cargoText(f.cargo)) : '';
      box.innerHTML = stat('Now', rs ? rs.st.label : f.t1 ? (isRoute ? routePhase(f) : phText(f, f.world)) : 'On the ground') + stat('Arrives in', f.t1 ? fmtT(Math.max(0, (f.t1 - Date.now()) / 1000)) : '—') +
        stat('Cargo', c || 'Empty hold') + stat('Runs flown', f.runs || 0);
      prog.firstChild.style.width = ph ? `${Math.min(100, ph.e / ph.D * 100)}%` : '0%';
    });
  });
}
function fleetPanel(p) {
  head(p, 'Mission control', '');
  const st = el('div', 'stats'); p.appendChild(st);
  const row = el('div', 'row2');
  row.appendChild(btn('Fleet', 'ghost', openVessels));
  row.appendChild(btn('Launch', '', () => setTab('launch')));
  p.appendChild(row);
  p.appendChild(el('p', 'tip', 'Pinch to zoom out to the whole solar system. Tap a planet to visit it.'));
  updaters.push(() => {
    const vs = G.S.vessels;
    st.innerHTML = stat('Satellites', vs.filter(v => v.kind === 'sat').length) + stat('Worlds', St.worldsWithSats()) +
      stat('Station modules', St.stations().reduce((n, s) => n + s.station.modules.length, 0)) + stat('Colonies', St.bases().length ? `${St.bases().length} · ${Math.floor(St.bases().reduce((n, b) => n + St.colonyPop(b), 0))} people` : '—');
  });
}
function missionPanel(v) {
  const m = v.mission;
  setPanel(`flight|mission|${v.id}|${m.step === 'failed'}|${m.gate === 'launch'}|${!!v.manual}`, p => {
    const pay = v.cargo ? PARTS[v.cargo].name : 'Sounding flight';
    head(p, `${pay} → ${DESTS[m.dest].short}`, v.name);
    if (m.step === 'failed') {
      p.appendChild(el('p', 'tip warn', `Mission failed: ${m.why || 'unknown'}.`));
      p.appendChild(btn('Scrap rocket', 'ghost', () => { St.removeVessel(v); St.save(); invalidatePanel(); }));
      return;
    }
    if (m.step === 'launch' && m.gate === 'launch' && v.bill) {
      // still on the pad: you can stand the launch down and get the rocket's cost back
      p.appendChild(btn('Scrub launch<small>roll it back, full refund</small>', 'ghost sm', () => {
        const b = v.bill, S = G.S; S.res.metal += b.metal || 0; S.res.fuel += b.fuel || 0; if (b.depot) St.depotAdd(b.depot);      // (a full refund, even past full storage: it was yours a moment ago)
        St.removeVessel(v); St.save(); toast('Launch scrubbed · rocket rolled back'); setTab('launch');
      }));
    }
    // (a long-distance flight that took propellant from the station depot says so where it waits for its window: the
    // depot is why the far worlds are in reach at all, and nothing in the flight showed it)
    const steps = V.missionSteps(m.dest, v.recover).map(s => s[0] === 'window' && v.bill && v.bill.depot >= 1 ? [s[0], `Topped up from Station Alpha's depot (${fmt(v.bill.depot)} t) · wait for the window`] : s);
    const tl = el('div', 'tl'); p.appendChild(tl);
    const rows = steps.map(([, label]) => { const r = el('div', 'tls', `<i></i><span>${label}</span><small></small>`); tl.appendChild(r); return r; });
    if (v.manual || (G.S.stats.missions || 0) < 4) p.appendChild(el('p', 'tip', v.manual ? 'You give the go for each step: press the orange button. The Flight Computer (research) flies them for you.' : 'Fully automatic. ◀ ▶ at the top changes the time speed.'));      // (a learning tip: gone after the first few flights)
    // (the old "The pad is free · Plan a launch" card is gone: it cluttered every flight, and the Launch tab's dot says
    // the same thing)
    updaters.push(() => {
      const vv = St.byId(v.id); if (!vv || !vv.mission) return;
      const UT = vv.clock != null ? vv.clock : G.S.ut, k = V.missionStep(vv, UT);      // (a mission flies on its own clock: see main.js)
      rows.forEach((r, i) => {
        const c = 'tls ' + (i < k ? 'done' : i === k ? 'cur' : '');
        if (r.className !== c) r.className = c;
        const t = i === k ? missionDetail(vv, UT) : '';
        const sm = r.querySelector('small'); if (sm.textContent !== t) sm.textContent = t;
      });
    });
  });
}
function missionDetail(v, UT) {
  const m = v.mission, i = V.orbitInfo(v, UT), alt = V.altitude(v, UT);
  if (v.stageReady) return 'press STAGE';
  if (m.gate) return m.gate === 'insert' ? `waiting for you · Ap in ${fmtT(Math.max(0, i.tAp))}` : 'waiting for you';
  if (m.step === 'launch' && m.t0 != null) return `T−${Math.max(0, Math.ceil(m.t0 - UT))}`;
  if (v.mode === 'landed') return 'ignition';
  if (m.step === 'insert') return `Ap in ${fmtT(Math.max(0, i.tAp))}`;
  if (m.dest === 'sub') return fmtDist(alt);
  if (v.auto === 'ascent') return v.coast ? `Ap ${fmtDist(i.ap)}` : `${fmtDist(alt)} · Ap ${fmtDist(Math.max(0, i.ap))}`;
  if (v.auto === 'circ') { if (!v.burning) return `in ${fmtT(v.circ.t - V.burnTime(v, v.circ.dv) / 2 - UT)}`; return i.escape ? 'braking' : `Pe ${fmtDist(i.pe)}`; }
  if (v.auto === 'node') return v.burning ? `${fmtV(V.burnRemaining(v))} left` : `in ${fmtT(v.node ? v.node.t - V.burnTime(v, Math.hypot(v.node.pro, v.node.rad)) / 2 - UT : 0)}`;
  if (m.step === 'window') return `in ${fmtT(m.windowT - UT)}`;
  if (m.step === 'return' || m.step === 'return_burn') return 'deorbit burn';
  if (m.step === 'return_coast') return v.pred && v.pred[0] && v.pred[0].end === 'hit' ? `entry in ${fmtT(v.pred[0].t1 - UT)}` : '';
  if (m.step === 'reentry') return v.landing ? 'landing burn' : fmtDist(alt);
  if (m.step === 'transfer_plan' || m.step === 'correct_plan') return 'computing';
  if (m.step === 'coast' && v.pred && v.pred[0] && v.pred[0].end) return fmtT(v.pred[0].t1 - UT);
  return '';
}
function shipPanel(v) {
  if (v.landedHome) return setPanel(`flight|home|${v.id}`, p => { head(p, v.name, 'Recovered'); p.appendChild(el('p', 'tip', 'Back on the ground. Crews are already hauling it in for refurbishment.')); });
  setPanel(`flight|ship|${v.id}`, p => {
    head(p, v.name, BODIES[v.body].name);
    p.appendChild(el('p', 'tip', 'This rocket has no mission. Scrap it to clear it from the fleet.'));
    p.appendChild(btn('Scrap', 'ghost', () => { St.removeVessel(v); St.save(); invalidatePanel(); }));
  });
}
// what each station module is, and what it feeds (so nothing up there is a mystery)
// (the shipyard hold opens with the first Construction Dock: until then a silo or tank only lets a docking take in more)
const DOCK_NOTE = ' <b>Not storing yet:</b> the shipyard hold opens once a Construction Dock is aboard (Exodus Initiative). Until then the metal and He-3 that freighters bring go on down to Terra\'s stores, and this module only lets each docking take in more.';
const MOD_INFO = new Proxy({
  core: ['Station Core', `Command and docking ports, crew for 2, and body-mounted panels that power ${STATION_POWER.core} modules. Everything else docks to it. Feeds: the labs (crew), the shipyard hold (${fmt(SHIPYARD.hold.metal)} metal, ${fmt(SHIPYARD.hold.he3)} He-3, ${fmt(SHIPYARD.hold.exo)} of each exotic, ${SHIPYARD.hold.sleepers} sleepers).`],
  lab: ['Lab Module', 'Runs experiments around the clock with a crew of 3, on power from the Solar Arrays. Each extra lab adds a little less, and an understaffed or underpowered lab only does part of its work. Feeds: science.'],
  array: ['Solar Array', `A wing pair of solar panels and a radiator. Feeds: power for ${STATION_POWER.array} more modules: labs, habitats, biospheres, airlocks, docks, the observatory and the ring's motors (up to 8 arrays: the first on the core's mast, the rest along a boom off the aft end).`],
  ring: ['Gravity Ring', `A habitat ring spun for gravity, on its own hub in the spine. Without one the station has room for ${STATION_RING.room} crew; each ring (up to two) makes room for ${STATION_RING.per} more. Feeds: crew room, and +${Math.round(STATION_RING.sci * 100)}% station science (a crew that can live up there).`],
  hab: ['Habitat Module', `Crew quarters for 4 (1 until Life Support), and cryo berths for ${SHIPYARD.per.hab} sleepers. Feeds: crew for the labs and the Construction Docks; room for sleepers in the hold.`],
  bio: ['Biosphere', `A hydroponic greenhouse under grow-lights. Feeds 4 more crew, +10% station science (fresher air for the experiments, up to two), and room for ${SHIPYARD.per.bio} sleepers.`],
  air: ['Airlock', `Where spacewalks start. Feeds: +15% station science, and +${Math.round(SHIPYARD.air * 100)}% building speed at the Construction Docks (up to two airlocks).`],
  obs: ['Observatory', 'A space telescope on a turning mount. Its science grows with every lab aboard. Feeds: science.'],
  depot: ['Fuel Depot', `Holds ${fmt(PARTS.mdepot.fuelCap)} t of propellant. Feeds: freighters refuel here, rockets bound beyond Terra orbit top up here, and the Ark's propellant farm and drive draw from it.`],
  silo: ['Metal Silo', `A big pressurised bulk store. Feeds: +${fmt(SHIPYARD.per.silo)} metal in the shipyard hold, and the station takes ${fmt(FREIGHT.store.silo)} more metal from every freighter that docks.`],
  he3t: ['He-3 Tank Module', `Cryogenic helium-3 tanks. Feeds: +${fmt(SHIPYARD.per.he3t)} He-3 in the shipyard hold (the Ark's drive burns it), and ${fmt(FREIGHT.store.he3t)} more He-3 taken from every freighter.`],
  vault: ['Exotics Vault', `A shielded hold for exotic materials. Feeds: +${fmt(SHIPYARD.per.vault)} of each exotic in the hold (late research and the Ark use them), and ${fmt(FREIGHT.store.vault)} more of each taken from every freighter.`],
  dock: ['Construction Dock', `A berth and work platform for the Ark, staffed by up to ${SHIPYARD.dockCrew} station crew. Feeds: the Ark's sections, built from the hold. With a dock aboard, freighters unload metal and He-3 into the hold, and Colonist Transports sent to the Ark bring its sleepers.`],
}, { get: (o, m) => (m === 'silo' || m === 'he3t') && o[m] && !St.shipyardOpen() ? [o[m][0], o[m][1] + DOCK_NOTE] : o[m] });
const baseInfo = w => new Proxy({}, { get: (_, m) => [modName(m, w) || m, (MOD_TEXT[m] || '') + exoLine(WORLDS[w] && WORLDS[w].mods[m])] });
const tierFill = v => { const p = St.colonyPop(v), T = COLONY.tiers, i = St.colonyTier(v); return i >= T.length - 1 ? 1 : (p - T[i][0]) / (T[i + 1][0] - T[i][0]); };
// ---- the colony's cargo yard and the freighters based there
const PH_TEXT = { liftoff: 'Lifting off', outbound: 'Climbing out to Terra', station: 'Unloading at the station', inbound: 'Flying back', landing: 'Landing', parked: 'On the pad' };
function phText(f, w) {
  const r = St.runPhase(f), orbital = WORLDS[w].where === 'orbit';
  if (r.ph === 'parked') return f.waiting ? `Waiting · ${f.waiting}` : orbital ? 'Docked at the refinery' : 'On the pad';
  if (orbital && r.ph === 'liftoff') return 'Undocking';
  if (orbital && r.ph === 'landing') return 'Docking';
  if (r.ph === 'outbound') return `Bound for ${St.homeStation() ? St.homeStation().name : 'Terra'}`;
  if (r.ph === 'inbound') return `Returning to ${BODIES[w].name}`;
  return PH_TEXT[r.ph];
}
const cargoText = c => [c.metal >= 1 ? `${fmt(c.metal)} metal` : '', c.he3 >= 0.05 ? `${fmt(c.he3)} He-3` : '', c.fuel >= 0.5 ? `${fmt(c.fuel)} t fuel` : '', ...EXO_ORDER.map(e => c[e] >= 0.05 ? `${fmt(c[e])} ${EXO[e].name.toLowerCase()}` : '')].filter(Boolean).join(' · ') || 'empty hold';
function logistics(p, v) {
  const w = v.body, fl = St.freighters(w), y = St.yard(v);
  p.appendChild(el('h4', 'sub', `Cargo yard <span>${FREIGHT.stockHours} h of surplus</span>`));
  const yd = el('div', 'yard'); p.appendChild(yd);
  const rows = {};
  for (const k of ['metal', 'he3', 'fuel', ...EXO_ORDER]) {
    const ex = EXO[k], r = el('div', 'yrow', `<span${ex ? ` style="color:${ex.color}"` : ''}>${ex ? ex.name : k === 'he3' ? 'He-3' : k[0].toUpperCase() + k.slice(1)}</span><div class="progress"><i class="${k}"${ex ? ` style="background:${ex.color}"` : ''}></i></div><b></b>`);
    yd.appendChild(r); rows[k] = r;
  }
  if (!fl.length) p.appendChild(el('p', 'tip', `The surplus waits here for a freighter. Launch a Cargo Freighter to ${WORLDS[w].where === 'orbit' ? 'the ' + WORLDS[w].name.replace(/^\S+ /, '').toLowerCase() : 'this colony'} to haul it up to your station.`));
  const fr = fl.map(f => {
    const row = el('div', 'run frow', `<div><b>${f.name}</b><small class="ph"></small></div><span class="rt"></span><div class="progress"><i></i></div>`);
    const go = btn('Start a run<small></small>', 'sm', () => {
      if (!St.startRun(f)) { sfx.no(); toast(St.runBlock(f) || 'Not now'); return; }
      St.save(); sfx.build(); buzz(15); toast(`${f.name} is loading cargo`, 'good'); invalidatePanel();
    });
    row.appendChild(go);
    if (G.S.tech.autoroute) {
      const tg = btn(f.auto ? 'Standing route: on' : 'Standing route: off', 'sm ghost' + (f.auto ? ' on' : ''), () => {
        f.auto = !f.auto; f.waiting = null; St.save(); sfx.click(); St.tickFreight(); invalidatePanel();
      });
      row.appendChild(tg);
    }
    p.appendChild(row);
    return { f, row, go };
  });
  updaters.push(() => {
    const c = St.yardCap(v), r = St.exportRate(v);
    for (const k of ['metal', 'he3', 'fuel', ...EXO_ORDER]) {
      const R0 = rows[k], val = y[k] || 0;
      R0.querySelector('i').style.width = `${Math.min(100, val / Math.max(1e-9, c[k]) * 100)}%`;
      R0.querySelector('b').textContent = `${fmt(val)}${k === 'fuel' ? ' t' : ''}${r[k] > 0 ? ` · +${k === 'metal' ? perMin(r[k]) : perHour(r[k])}` : ''}`;
      R0.style.display = r[k] > 0 || val > 0.01 ? '' : 'none';
    }
    const now = Date.now();
    for (const { f, row, go } of fr) {
      const ph = St.runPhase(f, now);
      row.querySelector('.ph').textContent = `${phText(f, w)}${f.t1 && f.cargo ? ' · ' + cargoText(f.cargo) : f.runs ? ` · ${f.runs} run${f.runs > 1 ? 's' : ''}` : ''}`;
      row.querySelector('.rt').textContent = f.t1 ? fmtT(Math.max(0, (f.t1 - now) / 1000)) : '';
      row.querySelector('.progress i').style.width = f.t1 ? `${Math.min(100, ph.e / ph.D * 100)}%` : '0%';
      const block = St.runBlock(f), fu = St.runFuel(f);
      go.style.display = f.t1 ? 'none' : '';
      go.disabled = !!block;
      go.querySelector('small').textContent = block || `burns ${fmt(fu.need)} t: ${[fu.local >= 0.05 ? `${fmt(fu.local)} here` : '', fu.depot >= 0.05 ? `${fmt(fu.depot)} depot` : '', fu.home >= 0.05 ? `${fmt(fu.home)} Terra` : ''].filter(Boolean).join(', ')}`;
    }
  });
}
function assetPanel(v) {
  if (v.kind === 'ark') return arkPanel(v);
  if (v.kind === 'outpost') v = St.worldBase(v.body) || v;
  const sel = App.selModule && App.selModule.id === v.id ? App.selModule.idx : -1;
  const nMods = v.station ? v.station.modules.length : v.base ? v.base.modules.length : 0;
  const nOut = nMods;
  const fk = v.kind === 'outpost' ? St.freighters(v.body).map(f => `${f.id}${f.t1 ? 1 : 0}${f.auto ? 1 : 0}${f.waiting ? 1 : 0}`).join(',') + '|' + St.yardOpen() + '|' + G.S.tech.autoroute : v.kind === 'station' ? St.depotCap() : '';
  setPanel(`flight|asset|${v.id}|${sel}|${nMods}|${nOut}|${fk}|${v.kind === "outpost" ? St.colonyTier(v) + "|" + St.localLeft(v) : ""}`, p => {
    const isBase = v.kind === 'outpost';
    const W = isBase && WORLDS[v.body];
    const kind = v.kind === 'sat' ? PARTS[v.sat.part].name : v.kind === 'station' ? `Space station · ${nMods} module${nMods > 1 ? 's' : ''}` : `${W && W.where === 'orbit' ? 'Orbital base' : 'Surface base'} · ${nOut} module${nOut > 1 ? 's' : ''}`;
    head(p, isBase ? (W ? W.name : v.name) : v.name, kind);
    let col = null;
    if (isBase) { col = el('div', 'colony', `<div class="tier"><span class="k">Colony</span><b></b><small></small></div><div class="progress"><i></i></div>`); p.appendChild(col); }
    const st = el('div', 'stats'); p.appendChild(st);
    if (v.kind === 'station' || isBase) {
      const INFO = isBase ? baseInfo(v.body) : MOD_INFO, mods = isBase ? v.base.modules : v.station.modules;
      const chips = el('div', 'chips mods');
      // one name per kind of module, with a count ("He-3 Extractor ×4"); tapping it again steps through each of them
      // in turn, then lets go (a long colony used to list the same name over and over)
      const kinds = [];
      mods.forEach((m, i) => { const key = isBase ? St.levelKind(m) : m, k = kinds.find(x => x.m === key); if (k) k.idx.push(i); else kinds.push({ m: key, idx: [i] }); });
      // a colony: one chip per building, with its level; tapping it selects the building, again lets go
      // the hub on a surface colony grows with its population, not with modules sent
      const surf = isBase, pop = (v.base && v.base.pop) || 0, hubLv = Rn.hubLevel(pop), nextPop = Rn.HUB_POP[hubLv];
      if (isBase) for (const kd of kinds) {
        const on = kd.idx.includes(sel), lv = kd.m === 'hub' ? hubLv : Math.min(COLONY.maxLevel, kd.idx.length);
        const c = el('button', `btn chip${on ? ' on' : ''}`, (INFO[kd.m] || [kd.m])[0] + (kd.m !== 'hub' || surf ? `<span class="n">Lv ${lv}</span>` : ''));
        c.onclick = () => { App.selModule = on ? null : { id: v.id, idx: kd.idx[0] }; if (App.cam.mode !== 'close') setCamMode('close'); invalidatePanel(); };
        chips.appendChild(c);
      }
      else for (const kd of kinds) {
        const at = kd.idx.indexOf(sel), n = kd.idx.length;
        const c = el('button', `btn chip${at >= 0 ? ' on' : ''}`, (INFO[kd.m] || [kd.m])[0].replace(' Module', '') + (n > 1 ? `<span class="n">${at >= 0 ? `${at + 1}/${n}` : n}</span>` : ''));
        c.onclick = () => { const nx = at < 0 ? kd.idx[0] : kd.idx[at + 1]; App.selModule = nx == null ? null : { id: v.id, idx: nx }; if (App.cam.mode !== 'close') setCamMode('close'); invalidatePanel(); };
        chips.appendChild(c);
      }
      p.appendChild(chips);
      if (sel >= 0 && isBase) { const m = St.levelKind(mods[sel]), lv = St.modLevel(v, m), MX = COLONY.maxLevel;
        const hubTip = !surf ? '' : nextPop == null ? ' The hub is at its full size.' : ` The hub grows with the colony: it expands to level ${hubLv + 1} at ${nextPop} colonists (now ${Math.floor(pop)}).`;
        p.appendChild(el('p', 'tip', `<b>${(INFO[m] || [m])[0]}${m !== 'hub' ? ` · level ${lv} of ${MX}` : surf ? ` · level ${hubLv} of ${Rn.HUB_POP.length}` : ''}.</b> ${(INFO[m] || ['', ''])[1]}${m === 'hub' ? hubTip : lv >= MX ? ' Fully upgraded.' : ` Send another ${(INFO[m] || [m])[0]} to upgrade it to level ${lv + 1}.`}`)); }
      else if (sel >= 0) { const m = mods[sel]; p.appendChild(el('p', 'tip', `<b>${(INFO[m] || [m])[0]}.</b> ${(INFO[m] || ['', ''])[1]}`)); }
      else p.appendChild(el('p', 'tip', isBase ? `Tap a building to inspect it. Each module you send upgrades its building a level, up to ${COLONY.maxLevel}, and the hub expands as the colony grows. Colonists move in over time, up to the room your habitats give them.` : 'Tap a module (here or on the station in close view) to inspect it. New modules dock and the station grows.'));
    }
    if (isBase && St.yardOpen()) logistics(p, v);
    // Station Alpha is the shipyard: its hold, and the crew at the Construction Docks
    if (v.kind === 'station' && v === St.homeStation() && (St.yardOpen() || St.arkOpen())) {
      p.appendChild(el('h4', 'sub', `Shipyard hold <span>${St.docks() ? `${St.docks()} Construction Dock${St.docks() > 1 ? 's' : ''}` : 'what the station holds'}</span>`));
      holdCard(p, true); crewControl(p);
    }
    if (isBase && St.colonyTier(v) >= 2) {
      // self-sufficient colonies build on site
      const left = St.localLeft(v);
      p.appendChild(el('h4', 'sub', `Build on site <span>${left ? `${left} left at this size` : 'grow the colony for more'}</span>`));
      const grid = el('div', 'chips local');
      for (const o of St.localOptions(v)) {
        if (!o.ok) continue;
        const can = left > 0 && St.canAfford(o.cost);
        const b = btn(`${modName(o.mod, v.body)}<small>${fmtCost(o.cost)}</small>`, 'chip' + (can ? '' : ' ghost'), () => {
          if (!St.buildLocal(v, o)) { sfx.no(); return; }
          Report.log('act', `local build ${o.mod} at ${v.body}`);
          sfx.goal(); buzz(20); toast(`${modName(o.mod, v.body)} built at the ${WORLDS[v.body].name}`, 'good'); invalidatePanel();
        });
        b.disabled = !can; grid.appendChild(b);
        updaters.push(() => { const ok = St.localLeft(v) > 0 && St.canAfford(o.cost); b.disabled = !ok; b.classList.toggle('ghost', !ok); });
      }
      p.appendChild(grid);
    }
    const row = el('div', 'row2');
    row.appendChild(btn('Fleet', 'ghost', openVessels));
    row.appendChild(btn('Launch more', '', () => setTab('launch')));
    p.appendChild(row);
    // settlers from Terra, once Lunar Habitation is researched and the colony has spare room
    // Station Alpha's people come up by Colonist Transport too (a few a day ride the crew rotation on their own)
    if (v.kind === 'station' && St.homeStation() === v && St.payloadUnlocked('transport')) {
      const cb = btn('Send crew', 'ghost', () => { G.S.pick = { dest: 'station', payload: 'transport' }; setTab('launch'); });
      p.appendChild(cb);
      updaters.push(() => { const room = St.stationCrewRoom(); cb.disabled = room < 1; cb.innerHTML = room < 1 ? 'Send crew<small>Every berth is taken: dock a Habitat for more</small>' : `Send crew<small>Colonist Transport · ${Math.min(St.stationCrewSeats(), room)} crew to work aboard</small>`; });
    }
    if (isBase && St.payloadUnlocked('transport') && WORLDS[v.body]) {
      const tb = btn('Send settlers', 'ghost', () => { G.S.pick = { dest: WORLDS[v.body].dest, payload: 'transport' }; setTab('launch'); });
      tb.style.cssText = 'width:100%;margin-top:8px'; p.appendChild(tb);
      updaters.push(() => { const room = St.colonyRoom(v.body); tb.disabled = room < 1; tb.innerHTML = room < 1 ? 'Send settlers<small>No spare room: launch a Habitat</small>' : `Send settlers<small>Colonist Transport · ${Math.min(room, St.transportSeats(v.body))} move in</small>`; });
    }
    updaters.push(() => {
      const UT = G.S.ut, B = BODIES[v.body], fx = G.R.fx || {};
      if (isBase) {
        const o = St.baseOutput(v), pop = St.colonyPop(v), cap = St.colonyCap(v), ti = St.colonyTier(v);
        let h = '';
        if (o.metal) h += stat('Metal', `+${perMin(o.metal * (1 + fx.metal))}`);
        if (o.fuel) h += stat('Fuel', `+${fmt(o.fuel * 60 * (1 + fx.fuel))} t/min`);
        if (o.sci) h += stat('Science', perHour(o.sci * (1 + (fx.space || 0))));
        if (o.he3) h += stat('He-3', perHour(o.he3));
        if (ti >= 2) h += stat('Self-sufficient', `+${Math.round(COLONY.selfBonus * 100)}%`);
        h += stat('Colonists', `${Math.floor(pop)} / ${cap}`);
        // working modules need crews: show how many posts are filled, or what to launch when nothing is working yet
        const need = v.base.modules.reduce((n, m) => n + ((COLONY.crew || {})[m] || 0), 0);
        if (need > 0) h += stat('Crew posts', `${Math.min(need, Math.floor(pop))} of ${need} filled`);
        if (!o.metal && !o.fuel && !o.sci && !o.he3 && !Object.keys(o.exo || {}).length) h += `<p class="tip" style="grid-column:1/-1;margin:4px 0 0">Nothing is being made yet: a hub only houses people. Launch working modules (a mine, an extractor, a lab) for the colonists to run.</p>`;
        st.innerHTML = h;
        const next = COLONY.tiers[ti + 1];
        col.querySelector('b').textContent = St.tierName(ti);
        col.querySelector('small').textContent = next ? (pop >= cap - 0.01 && cap < next[0] ? `${Math.floor(pop)} of ${next[0]} for ${next[1]}: launch habitats for room` : `Next: ${next[1]} · ${Math.floor(pop)} of ${next[0]} colonists`) : 'Fully grown';
        col.querySelector('i').style.width = `${Math.round(tierFill(v) * 100)}%`;
        return;
      }
      const i = V.orbitInfo(v, UT);
      let h = stat('Orbiting', B.name) + stat('Altitude', `${fmtDist(i.pe)} – ${fmtDist(i.ap)}`);
      const sm = 1 + (fx.space || 0);
      if (v.kind === 'sat' && PARTS[v.sat.part].comm) h += stat('Base bonus', `+${Math.round(COMM_BONUS * 100)}%`) + stat('Network', `${G.R.comms} / 10`);
      else if (v.kind === 'sat') h += stat('Science', perHour(St.vesselScience(v) * sm)) + stat('Coverage', v.share != null && v.share < 0.999 ? `${Math.round(v.share * 100)}% (overlap)` : '100%');
      else h += stat('Science', perHour(St.vesselScience(v) * sm)) + stat('Modules', v.station.modules.length) + (() => { const c = St.stationCrew(v.station.modules); const dk = St.homeStation() === v ? St.dockCrew() : 0, lab = Math.max(0, c.have - dk); return stat('Aboard', `${c.have} of ${c.cap} berths${c.have < c.cap ? ' · more coming up' : ''}`) + (c.need ? stat('Crew', `${Math.min(lab, c.need)} of ${c.need} lab posts${dk ? ` · ${dk} at the docks` : ''}`) : stat('Crew', `${c.have} aboard${dk ? ` · ${dk} at the docks` : ''}`)); })()
        // power, and the crew's room: what holds the labs back, with what to launch for it
        + (() => { const pw = St.stationPower(v.station.modules), c = St.stationCrew(v.station.modules);
          return stat('Power', pw.need > pw.have ? `<span class="c-wait">${pw.have} of ${pw.need}</span> · launch a Solar Array` : `${pw.need} of ${pw.have} in use`)
            + (c.berths > c.room ? stat('Crew room', `<span class="c-wait">${c.room} of ${c.berths} berths</span> · launch a Gravity Ring`) : ''); })() + (St.depotCap() && St.homeStation() === v ? stat('Fuel depot', `${fmt(St.depotFuel())} / ${fmt(St.depotCap())} t`) : '') + (G.S.tech.logistics && St.homeStation() === v ? (() => { const I = St.stationIntake(v); return stat('Takes per freighter', `${fmt(I.metal)} metal · ${fmt(I.he3)} He-3 · ${fmt(I.exo)} each exotic`); })() : '');
      st.innerHTML = h;
    });
  });
}

// ---------------------------------------------------------------- HUD over the flight view
export function updateHUD() {
  if (App.tab !== 'flight') { for (const id of ['hud-count', 'hud-stage']) { const c = $(id); if (c && !c.hidden) c.hidden = true; } return; }
  const v = St.active(), UT = G.S.ut;
  $('hud-name').textContent = runFollow && App.cam.focus && App.cam.focus.type === 'run' ? runFollow.name : v ? v.name : '';
  $('hud-name').hidden = !$('hud-name').textContent;
  $('hud-warp').textContent = (G.S.autoWarp ? 'AUTO ' : '') + (App.warpTo ? '»' : St.WARPS[App.warpEff != null ? App.warpEff : G.S.warp] + '×');
  // the arrows grey out at the ends of the range (slower at real time, faster at the top speed)
  { const up = $('hud-warp-up'), dn = $('hud-warp-dn'), uD = G.S.warp >= St.WARPS.length - 1, dD = G.S.warp <= 0 && !G.S.autoWarp;
    if (up.disabled !== uD) up.disabled = uD; if (dn.disabled !== dD) dn.disabled = dD; }
  $('hud-cam').textContent = App.cam.mode === 'close' ? 'MAP' : 'CLOSE';
  $('hud-cam').style.visibility = v || (runFollow && App.cam.focus && App.cam.focus.type === 'run') ? 'visible' : 'hidden';
  // other rockets held at a step until you give the go: a count on the Fleet button so they are never forgotten
  { const nW = G.S.vessels.filter(x => x !== v && x.kind === 'ship' && !x.gone && ((x.mission && x.mission.gate) || x.stageReady)).length, fb = $('fleetn');
    const t = nW ? `${nW} WAITING` : '', hr = document.querySelector('#hud .hrow');
    if (fb.textContent !== t || (hr && !hr.dataset.fw)) {
      fb.textContent = t; fb.classList.toggle('wait', nW > 0);
      // (the craft's name chip starts after the Fleet button, however wide its count makes it: a fixed spot let
      // "1 WAITING" run under the name; measured only when the count changes)
      const fw = $('fleetbtn').offsetWidth; if (hr && fw) { hr.dataset.fw = fw; hr.style.left = (12 + fw + 8) + 'px'; }
    } }
  const tel = $('hud-tel'), cnt = $('hud-count'), stg = $('hud-stage');
  // one action button: STAGE when a stage is spent, otherwise whatever step the mission is waiting on
  const gate = v && v.mission && v.mission.gate, ready = !!(v && (v.stageReady || gate));
  if (stg.hidden === ready) stg.hidden = !ready;
  if (ready) {
    const [lab, sub] = v.stageReady ? ['STAGE', 'tap to separate'] : V.GATES[gate] || [gate.toUpperCase(), ''];
    const html = `<span>${lab}</span><small>${sub}</small>`;
    if (stg.dataset.k !== lab) { stg.innerHTML = html; stg.dataset.k = lab; stg.classList.toggle('wide', lab.length > 7); }
  }
  const m = v && v.mission;
  const left = m && m.step === 'launch' && m.t0 != null ? m.t0 - UT : -1;
  const ctext = left > 0 ? `T−${Math.ceil(left)}` : '';
  cnt.hidden = !(left > 0); if (cnt.textContent !== ctext) { if (ctext && G.S.settings.sound) sfx.count(); cnt.textContent = ctext; }
  waitCard(v, UT);
  if (!v || v.kind !== 'ship') { if (tel.innerHTML) tel.innerHTML = ''; return; }
  const B = BODIES[v.body], i = V.orbitInfo(v, UT), alt = V.altitude(v, UT), s = V.vState(v, UT);
  const speed = v.mode === 'landed' ? 0 : alt < (B.atm ? B.atm.h : 0) ? V.surfaceSpeed(v, UT) : Math.hypot(s.vx, s.vy);
  const ap = i.landed ? '—' : i.escape ? 'escape' : fmtDist(i.ap), pe = i.landed ? '—' : fmtDist(i.pe);
  tel.innerHTML = `<span><i>ALT</i>${fmtDist(alt)}</span><span><i>SPEED</i>${fmt(speed)} m/s</span><span><i>AP</i>${ap}</span><span><i>PE</i>${pe}</span><span><i>Δv</i>${fmt(V.totalDv(v.parts))}</span>`;
}

// the time-warp card
const WAIT_TEXT = {
  window: m => `Waiting for the window to ${BODIES[DESTS[m.dest].body].name}`, phase_wait: () => 'Waiting to line up with the target',
  coast: m => `Cruising to ${BODIES[DESTS[m.dest].body] ? BODIES[DESTS[m.dest].body].name : DESTS[m.dest].short}`, correct_plan: () => 'Cruising · course check ahead',
  raise_coast: () => 'Coasting up to the higher orbit', land: () => 'Waiting to come round over the landing site', land_coast: () => 'Coasting down toward the surface',
  return_coast: () => 'Falling back toward Terra', return_burn: () => 'Coming round to the deorbit burn', reentry: () => 'Falling back into the air', return: () => 'Clearing the orbit', insert: () => 'Coasting up to apoapsis', insert_burn: () => 'Coasting up to apoapsis', raise_burn2: () => 'Coasting up to the higher orbit', transfer_burn: () => 'Coasting to the ejection burn', land_burn: () => 'Coasting to the deorbit burn', correct_burn: () => 'Cruising · course check ahead', transfer_plan: () => 'Coasting to the ejection burn', capture: () => 'Coasting to the capture burn',
};
function waitCard(v, UT) {
  const card = $('hud-wait'), w = App.warpInfo;
  const show = !!(w && v && v.id === w.id && v.mission && !v.mission.gate && !v.stageReady && (w.end - UT) / Math.max(1, App.rate) > 2.5);
  if (card.hidden === show) card.hidden = !show;
  if (!show) return;
  const m = v.mission, rem = Math.max(0, w.end - UT), real = rem / Math.max(1, App.rate);
  const txt = (WAIT_TEXT[m.step] || (() => 'Time warp'))(m);
  const [b, sm, bar] = [card.querySelector('b'), card.querySelector('small'), card.querySelector('.progress i')];
  if (b.textContent !== txt) b.textContent = txt;
  { const t = `${real < 1.5 ? '1 s' : fmtT(real)} · ${fmt(App.rate)}×`; if (sm.textContent !== t) sm.textContent = t; }      // (the real wait and the speed: the flight time it covers was noise)
  bar.style.width = `${Math.min(100, (UT - w.from) / Math.max(1, w.end - w.from) * 100)}%`;
  // mini system: for a launch window, the planets now and (ghosted) where they will be when it opens
  const cv = card.querySelector('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== 64 * dpr) { cv.width = cv.height = 64 * dpr; }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, 64, 64);
  const tgt = DESTS[m.dest] && DESTS[m.dest].body, here = v.body;
  const planet = tgt && BODIES[tgt] && BODIES[tgt].parent === 'sol' && BODIES[here].parent === 'sol' && (m.step === 'window');
  if (planet) {
    const aMax = Math.max(O.orbitFar(here), O.orbitFar(tgt)), k = 28 / aMax;
    g.fillStyle = '#f3e6c8'; g.beginPath(); g.arc(32, 32, 2.6, 0, Math.PI * 2); g.fill();
    for (const [id, col] of [[here, '#9fc7e8'], [tgt, BODIES[tgt].color || '#d9886a']]) {
      g.strokeStyle = 'rgba(236,231,220,0.16)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 72; i++) { const th = i / 72 * Math.PI * 2, rr = O.orbitR(id, th) * k; g[i ? 'lineTo' : 'moveTo'](32 - rr * Math.cos(th), 32 - rr * Math.sin(th)); } g.stroke();
      const p = O.bodyRel(id, UT), q = O.bodyRel(id, w.end);
      g.strokeStyle = col; g.globalAlpha = 0.6; g.beginPath(); g.arc(32 - q.x * k, 32 - q.y * k, 3, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = col; g.beginPath(); g.arc(32 - p.x * k, 32 - p.y * k, 2.6, 0, Math.PI * 2); g.fill();
    }
  } else {
    // otherwise: the orbit and the craft going round it
    const i = V.orbitInfo(v, UT), s = V.vState(v, UT), R = BODIES[here].R, rMax = i.escape ? s.r * 1.3 : Math.max(s.r, O.apoR(i.el)), k = 26 / rMax;
    g.fillStyle = BODIES[here].color || '#7fa0c8'; g.beginPath(); g.arc(32, 32, Math.max(3, R * k), 0, Math.PI * 2); g.fill();
    if (!i.escape) { g.strokeStyle = 'rgba(240,106,44,0.55)'; g.lineWidth = 1; g.beginPath(); for (let j = 0; j <= 64; j++) { const p = O.stateAt({ ...i.el }, i.el.t0 + O.period(i.el) * j / 64); j ? g.lineTo(32 - p.x * k, 32 - p.y * k) : g.moveTo(32 - p.x * k, 32 - p.y * k); } g.stroke(); }
    g.fillStyle = '#ece7dc'; g.beginPath(); g.arc(32 - s.x * k, 32 - s.y * k, 2.2, 0, Math.PI * 2); g.fill();
  }
}

// ---------------------------------------------------------------- camera helpers
// height of the readouts over the top of the flight view (the map fits below them)
export const mapTop = () => { const t = $('hud-tel'), cv = $('cv'); return t && cv && !$('hud').hidden ? Math.max(0, t.getBoundingClientRect().bottom - cv.getBoundingClientRect().top) : 0; };
export function setCamMode(mode) {
  const c = App.cam, v = St.active();
  // following a freighter only makes sense on the map: the close-up is always the selected craft, so going close
  // (or anywhere else) ends the follow and the panel and the picture agree again
  const following = runFollow && c.focus && c.focus.type === 'run';
  if (mode === 'close' && runFollow) { if (c.focus && c.focus.type === 'run') { c.mode = 'close'; c.snap = true; { const hc = document.getElementById('hud-cam'); if (hc) hc.textContent = 'MAP'; } return; } runFollow = null; invalidatePanel(); }
  if (mode === 'map' && c.mode === 'close') c.snap = true;       // a cut: easing from a close-up to the map flashes an empty frame
  // and the other way a cut too: easing in from the map made a climbing rocket look as if it raced across the sky
  if (mode === 'close' && c.mode === 'map') c.snap = true;
  c.mode = mode;
  if (mode === 'close') App.selModule = null;
  { const hc = document.getElementById('hud-cam'); if (hc) hc.textContent = mode === 'close' ? 'MAP' : 'CLOSE'; }      // (the button says so at once, not at the HUD's next refresh)
  if (mode === 'map' && !following) {
    const UT = G.S.ut;
    let r = 1e6, body = v ? v.body : HOME;
    if (v && v.mode !== 'landed') { const i = V.orbitInfo(v, UT); r = Math.max(V.vState(v, UT).r, i.escape ? BODIES[body].soi * 0.3 : O.apoR(i.el)); }
    r = Math.max(r, BODIES[body].R * (v && v.kind === 'outpost' ? 2.2 : 1.6));
    c.zoom = (App.H - mapTop()) * 0.44 / r;
    c.focus = { type: 'body', id: body };
    c.off = { x: 0, y: 0 };
  }
}
export function focusBody(id) {
  const c = App.cam, b = BODIES[id];
  c.mode = 'map';
  c.focus = { type: 'body', id };
  c.off = { x: 0, y: 0 };
  const kids = b.children.map(k => O.orbitFar(k));
  const r = id === 'sol' ? O.orbitFar('jovus') * 1.08 : kids.length ? Math.max(...kids) * 1.25 : b.R * 4;
  c.zoom = App.H * 0.42 / r;
}

// ---------------------------------------------------------------- fleet list & world cards
// ---------------------------------------------------------------- FLEET: the quick-jump board
// By default it shows what you manage: the Space Center, ships in flight, the station and the Ark, every colony with
// a one-glance overview, and the freighters and lifters on their runs. Satellites sit behind the "All" filter.
let fleetAll = false;
function jumpTo(v) {
  const S = G.S; S.active = v.id; closeModal(); setTab('flight'); runFollow = null; if (App.cam.focus && App.cam.focus.type === 'run') App.cam.focus = null;
  setCamMode(v.kind === 'ship' && (v.mode === 'flight' || v.mode === 'landed') ? 'close' : v.kind === 'sat' ? 'map' : 'close'); invalidatePanel();
  App.cam.noFade = true; App.cam.noFadeAt = performance.now(); App.cam.fadeAt = 0;       // (a craft the player picked: a straight cut to it, no fade through black)
}
function fleetRow(icon, title, sub, right, fn, on) {
  const row = el('button', 'vrow' + (on ? ' on' : ''), `<span class="vi ${icon}"></span><span class="vt"><b>${title}</b><small>${sub}</small></span><span class="vinc">${right || ''}</span>`);
  row.addEventListener('click', fn); return row;
}
function colonyTile(v) {
  const S = G.S, fx = G.R.fx || {}, W = WORLDS[v.body], o = St.baseOutput(v), pop = St.colonyPop(v), cap = St.colonyCap(v);
  const tile = el('button', 'ctile' + (v.id === S.active ? ' on' : ''));
  const out = [];
  if (o.metal > 0) out.push(`<span><i style="background:var(--metal,#ece7dc)"></i>${perMin(o.metal * (1 + (fx.metal || 0)))}</span>`);
  if (o.sci > 0) out.push(`<span><i style="background:#8fa8d0"></i>${perHour(o.sci * (1 + (fx.space || 0)))}</span>`);
  if (o.he3 > 0) out.push(`<span><i style="background:#9fc7b5"></i>${perHour(o.he3)}</span>`);
  if (o.fuel > 0) out.push(`<span><i style="background:#d8a44a"></i>${fmt(o.fuel * 60)} t/min</span>`);
  for (const e in o.exo) out.push(`<span><i style="background:${EXO[e].color}"></i>${fmt(o.exo[e] * 3600)} ${EXO[e].name.toLowerCase()}/h</span>`);
  // its growth: tier, and how far to the next one
  const ti = St.colonyTier(v), tiers = COLONY.tiers, next = tiers[ti + 1], tierFill = next ? Math.min(1, (pop - tiers[ti][0]) / (next[0] - tiers[ti][0])) : 1;
  const dk = Object.keys(DESTS).find(k => DESTS[k].body === v.body && /_(surface|base)$/.test(k)), coming = dk ? enrouteText(dk) : '';
  const posts = (v.base.modules || []).reduce((n, m) => n + ((COLONY.crew || {})[m] || 0), 0), filled = Math.min(posts, Math.floor(pop));
  const growTxt = `<div class="cyard"><span>${tiers[ti][1]}</span><div class="progress"><i style="width:${Math.round(tierFill * 100)}%"></i></div><small>${next ? `${Math.floor(pop)} of ${next[0]} for ${next[1]}${cap < next[0] ? ' · needs habitat room' : ''}` : 'Fully grown'}</small></div>`;
  // what it makes and what its yard holds, one short line a resource (the module list was a wall of text here: the
  // colony's own card has the buildings). A player cares about growth and storage at a glance
  const rows = [], yd = St.yardOpen() ? St.yard(v) : null, yc = yd ? St.yardCap(v) : null;
  const row = (col, name, rate, k) => { const f = yd && k ? Math.min(1, (yd[k] || 0) / Math.max(1, yc[k] || 1)) : null;
    rows.push(`<div class="cres"><i style="background:${col}"></i><span>${name}</span><b>${rate}</b>${f != null ? `<div class="progress"><i style="width:${Math.round(f * 100)}%;background:${col}"></i></div><small>${fmt(yd[k] || 0)} / ${fmt(yc[k])}</small>` : '<div></div><small></small>'}</div>`); };
  if (o.metal > 0) row('var(--metal,#ece7dc)', 'Metal', perMin(o.metal * (1 + (fx.metal || 0))), 'metal');
  if (o.fuel > 0) row('#d8a44a', 'Fuel', `${fmt(o.fuel * 60)} t/min`, 'fuel');
  if (o.he3 > 0) row('#9fc7b5', 'He-3', perHour(o.he3), 'he3');
  for (const e in o.exo) row(EXO[e].color, EXO[e].name, `${fmt(o.exo[e] * 3600)}/h`, e);
  if (o.sci > 0) row('#8fa8d0', 'Science', perHour(o.sci * (1 + (fx.space || 0))), null);
  const fr = S.freighters.find(f => f.world === v.body), rt = S.complex.routes.find(r => r.kind === 'fetch' && r.world === v.body);
  const who = !yd ? '' : fr ? `${fr.name} · ${phText(fr, fr.world).toLowerCase()}` : rt ? `${rt.name} · ${rt.t1 ? 'on a run' : 'on the pad'}` : 'No freighter assigned';
  tile.innerHTML = `<div class="ch"><span class="vi outpost"></span><b>${v.name}</b><small>${BODIES[v.body].name}${W && W.where === 'orbit' ? ' orbit' : ''}</small><em>${pop ? `${Math.floor(pop)} / ${cap} people` : 'automated'}</em></div>
    ${growTxt}${posts ? `<div class="cposts${filled < posts ? ' short' : ''}">Crew posts <b>${filled} of ${posts}</b>${filled < posts ? ' · send settlers' : ' filled'}</div>` : ''}<div class="cress">${rows.join('') || '<small>Nothing yet</small>'}</div>${who || coming ? `<div class="cmods">${who}${coming ? `${who ? '<br>' : ''}<b class="c-go">${coming}</b>` : ''}</div>` : ''}`;
  tile.addEventListener('click', () => jumpTo(v));
  return tile;
}
export function openVessels() {
  const S = G.S, box = el('div', 'fleet'), fx = G.R.fx || {};
  const sats = S.vessels.filter(v => v.kind === 'sat');
  const seg = el('div', 'seg');
  const draw = () => {
    box.innerHTML = ''; box.appendChild(seg);
    seg.innerHTML = '';
    for (const [k, label] of [[false, 'Overview'], [true, `All · ${S.vessels.length + S.freighters.length}`]]) {
      const b = btn(label, 'chip' + (fleetAll === k ? ' on' : ''), () => { fleetAll = k; draw(); }); seg.appendChild(b);
    }
    const sec = (title, n) => box.appendChild(el('h4', 'fsec', `${title}${n != null ? ` <span>${n}</span>` : ''}`));
    // home: the Space Center, the station, the Ark
    sec('Terra');
    { // the home tile, laid out like a colony's: rank, buildings, and what home makes
      const R = G.R, src = R.src || { metal: {}, science: {} }, r = homeRank(), t = el('button', 'ctile');
      const out = [`<span><i style="background:var(--metal,#ece7dc)"></i>${perMin(src.metal.base != null ? src.metal.base : R.metal || 0)}</span>`];
      if (R.fuel > 0) out.push(`<span><i style="background:#d8a44a"></i>${fmt(R.fuel * 60)} t/min</span>`);
      if (R.science > 0) out.push(`<span><i style="background:#8fa8d0"></i>${perHour(R.science)}</span>`);
      t.innerHTML = `<div class="ch"><span class="vi base"></span><b>Space Center</b><small>Terra · homeworld</small><em>${r.name}</em></div>
        <div class="cout">${out.join('')}</div><div class="cyard"><span>Rank</span><div class="progress"><i style="width:${Math.round(r.fill * 100)}%"></i></div><small>Pad ${S.pad} · Assembly ${S.hangar} · ${S.plots.filter(Boolean).length} buildings${r.next ? ` · ${r.next[1]} at ${r.next[0]} levels` : ''}</small></div>`;
      t.addEventListener('click', () => { closeModal(); setTab('base'); });
      const g = el('div', 'ctiles'); g.appendChild(t); box.appendChild(g);
    }
    // a station gets a tile like a colony's: its crew, what it makes, and how well its labs are staffed
    for (const v of S.vessels.filter(v => v.kind === 'station')) {
      const m = v.station.modules, c = k => m.filter(x => x === k).length, cr = St.stationCrew(m), R = G.R;
      const sci = St.vesselScience(v) * (1 + (fx.space || 0)) * (1 + (R.track || 0) * (R.eff ?? 1));
      const staffed = cr.need ? Math.min(1, cr.have / cr.need) : 1, t = el('button', 'ctile' + (v.id === S.active ? ' on' : ''));
      t.innerHTML = `<div class="ch"><span class="vi station"></span><b>${v.name}</b><small>${BODIES[v.body].name} orbit</small><em>${cr.have} / ${cr.cap} aboard</em></div>
        <div class="cout"><span><i style="background:#8fa8d0"></i>${perHour(sci)}</span></div>
        <div class="cyard"><span>Labs staffed</span><div class="progress"><i style="width:${Math.round(staffed * 100)}%"></i></div><small>${c('lab')} lab${c('lab') === 1 ? '' : 's'} · ${c('hab')} habitat${c('hab') === 1 ? '' : 's'}${c('bio') ? ` · ${c('bio')} biosphere${c('bio') > 1 ? 's' : ''}` : ''} · ${m.length} modules${cr.need > cr.have ? ` · needs ${cr.need - cr.have} more crew: ${cr.berths > cr.room ? 'launch a Gravity Ring' : 'add a habitat'}` : ''}${(() => { const pw = St.stationPower(m); return pw.need > pw.have ? ` · power for ${pw.have} of ${pw.need}: launch a Solar Array` : ''; })()}</small></div>${enrouteText('station') ? `<div class="cmods"><b class="c-go">${enrouteText('station')}</b></div>` : ''}`;
      t.addEventListener('click', () => jumpTo(v));
      const g = el('div', 'ctiles'); g.appendChild(t); box.appendChild(g);
    }
    for (const v of S.vessels.filter(v => v.kind === 'ark'))
      box.appendChild(fleetRow(v.kind, v.name, v.kind === 'ark' ? `${Math.round(St.arkProgress() * 100)}% built · ${St.arkBuilt()} of ${ARK.sections.length} sections` : `${v.station.modules.length} modules · ${BODIES[v.body].name} orbit`,
        v.kind === 'station' ? `+${perHour(St.vesselScience(v) * (1 + (fx.space || 0)))}` : '', () => jumpTo(v), v.id === S.active));
    // the colonies come next, each with its own tile like home's: every place you have built, at the top, before the
    // craft moving between them (they were listed below everything in flight)
    const cols = S.vessels.filter(v => v.kind === 'outpost');
    if (cols.length) { sec('Colonies', cols.length); const g = el('div', 'ctiles'); for (const v of cols) g.appendChild(colonyTile(v)); box.appendChild(g); }
    const ships = S.vessels.filter(v => v.kind === 'ship' && !v.scrap);      // (landers being scrapped belong to their colony now)
    if (ships.length) {
      sec('In flight', ships.length);
      for (const v of [...ships].sort((a, b) => !!(b.mission && b.mission.gate) - !!(a.mission && a.mission.gate))) box.appendChild(fleetRow('ship', v.name, v.mission ? `${DESTS[v.mission.dest].short}${v.mission.gate ? `<br><b class="c-wait">waiting for your go: ${((V.GATES[v.mission.gate] || [v.mission.gate])[0]).toLowerCase()}</b>` : ' · ' + ((V.GATES && V.GATES[v.mission.step] && V.GATES[v.mission.step][0].toLowerCase()) || v.mission.step.replace(/_/g, ' '))}` : 'Rocket', '', () => jumpTo(v), v.id === S.active));
    }
    const runs = [...S.freighters.map(f => ({ f, name: f.name, sub: `${BODIES[f.world].name} · ${phText(f, f.world)}`, n: f.runs, w: f.world })),
      ...S.complex.routes.map(r => ({ f: r, name: r.name, sub: `${r.kind === 'ark' ? 'Shipyard supply' : `Run to ${BODIES[r.world].name}`} · ${r.paused ? 'paused' : r.t1 ? routePhase(r).toLowerCase() : 'on the pad'}`, n: r.runs, w: r.world, cx: true }))];
    if (runs.length) {
      sec('Freighters and lifters', runs.length);
      for (const x of runs) {
        const row = fleetRow('freighter', x.name, x.sub, x.n ? `${x.n} run${x.n > 1 ? 's' : ''}` : '', () => {
          // in the air: follow the flight on the map. Parked there is no flight to follow (the map used to fall back
          // to Terra, and CLOSE then showed whatever craft was picked last): a freighter opens its colony, where it
          // stands on its pad, and a lifter the Space Center it flies from
          const home = runHome(x.f);
          if (!x.f.t1) { if (home) jumpTo(home); else { closeModal(); setTab('base'); } return; }
          if (home) G.S.active = home.id;          // (so CLOSE from the map goes to the colony it serves)
          closeModal(); setTab('flight'); followRun(x.f); });
        if (x.f.t1) { const ph = St.runPhase(x.f); row.appendChild(el('div', 'rprog', `<i style="width:${Math.min(100, ph.e / ph.D * 100)}%"></i>`)); }
        box.appendChild(row);
      }
    }
    if (fleetAll && sats.length) {
      sec('Satellites', sats.length);
      for (const v of sats) box.appendChild(fleetRow('sat', v.name, `${PARTS[v.sat.part].name} · ${BODIES[v.body].name}`, PARTS[v.sat.part].comm ? `+${Math.round(COMM_BONUS * 100)}% base` : `+${perHour(St.vesselScience(v) * (1 + (fx.space || 0)))}`, () => jumpTo(v), v.id === S.active));
    } else if (sats.length) box.appendChild(el('p', 'tip', `${sats.length} satellite${sats.length > 1 ? 's' : ''} hidden · tap All to see them`));
  };
  draw();
  modal('Fleet', box, [{ label: 'Close', cls: 'ghost' }]);
}
// the colony a freighter is based at (lifters fly from the Space Center: none)
function runHome(f) { return G.S.freighters.includes(f) ? G.S.vessels.find(v => v.kind === 'outpost' && v.body === f.world) || null : null; }
// watching a freighter or lifter: the map follows it along its flight
let runFollow = null;
// (centred on the freighter, at its own framing: a pan or pinch left over from looking at something else used to stay,
// so the camera rode along pointed at empty space)
export function followRun(f) { runFollow = f; App.cam.focus = { type: 'run', run: f }; setCamMode('map'); App.cam.focus = { type: 'run', run: f }; App.cam.off = { x: 0, y: 0 }; App.cam.runMul = 1; App.cam.snap = true; App.cam.noFade = true; App.cam.noFadeAt = performance.now(); }
export function followedRun() { return runFollow; }
// a freighter reached the station, or got home
const freightToastAt = {};
export function freightEvent(e, f, got, c) {
  const st = St.homeStation();
  if (e === 'unload') {
    const parts = [got.hold >= 1 ? `${fmt(got.hold)} metal to the hold` : '', got.metal >= 1 ? `+${fmt(got.metal)} metal` : '', got.holdHe3 >= 0.05 ? `${fmt(got.holdHe3)} He-3 to the hold` : '', got.he3 - (got.holdHe3 || 0) >= 0.05 ? `+${fmt(got.he3 - (got.holdHe3 || 0))} He-3${St.shipyardOpen() ? '' : ' to Terra'}` : '', got.sleepers >= 1 ? `${fmt(got.sleepers)} sleepers` : '', got.depot >= 0.5 ? `${fmt(got.depot)} t to the depot` : '', got.fuel >= 0.5 ? `+${fmt(got.fuel)} t fuel` : '', ...EXO_ORDER.map(e => got[e] >= 0.05 ? `+${fmt(got[e])} ${EXO[e].name.toLowerCase()}` : '')].filter(Boolean);
    const room = [got.noRoom >= 1 ? `${fmt(got.noRoom)} metal` : '', got.noRoomHe3 >= 0.05 ? `${fmt(got.noRoomHe3)} He-3` : '', got.noRoomExo >= 0.05 ? `${fmt(got.noRoomExo)} exotics` : ''].filter(Boolean);
    const lost = room.length ? ` · no room aboard for ${room.join(', ')}: dock storage modules · it rides back to the yard` : c && c.metal - got.metal - (got.hold || 0) > 1 ? ` · storage full: ${fmt(c.metal - got.metal - (got.hold || 0))} metal rides back to the yard` : '';
    const what = parts.length ? ' · ' + parts.join(' · ') : lost ? '' : ' · the yard was empty';
    // with several freighters on standing routes these would never stop: a plain delivery shows at most every 20 s,
    // and a "nothing came" (empty yard, storage full) one at most every 3 min
    const now = performance.now(), quiet = parts.length ? now - (freightToastAt.good || -1e9) < 20000 : now - (freightToastAt.none || -1e9) < 180000;
    if (!document.hidden && !quiet) { toast(`${f.name} docked at ${st ? st.name : 'the station'}${what}${lost}`, parts.length ? 'good' : undefined); freightToastAt[parts.length ? 'good' : 'none'] = now; if (lost) freightToastAt.none = now; }
    if (!quiet) sfx.arrive && sfx.arrive();
  }
  invalidatePanel();
}
export function bodyCard(id) {
  const b = BODIES[id], sats = St.sciSatsAt(id);
  const body = `${b.desc || ''}<div class="stats" style="margin-top:12px">${stat('Radius', fmtDist(b.R))}${stat('Gravity', `${(b.g / 9.81).toFixed(2)} g`)}
    ${stat('Atmosphere', b.atm ? `to ${fmtDist(b.atm.h)}` : 'none')}${stat('Science bonus', `${b.sci}×`)}${stat('Your satellites', sats)}${stat('Next one earns', `${Math.round(Math.pow(0.7, sats) * 100)}%`)}</div>`;
  modal(b.name, body, [{ label: 'Close' }]);
}

// ---------------------------------------------------------------- LAUNCH (pick a payload + destination; the rocket follows)
const PAYLOAD_TEXT = {
  sat1: () => 'Earns science wherever it orbits',
  comm1: () => `+${Math.round(COMM_BONUS * 100)}% to all base production`,
  sat2: () => '3× the science of a survey satellite',
  stcore: () => 'Founds your space station',
  mlab: () => 'The station\'s science · needs 3 crew',
  mhab: () => 'Crew quarters for 4 · staffs the labs',
  marray: () => { const st = St.homeStation(), pw = st && St.stationPower(st.station.modules); return `Powers ${STATION_POWER.array} more modules (labs, habitats, docks and the like)${pw ? ` · ${Math.min(pw.need, pw.have)} of ${pw.need} powered now` : ''}`; },
  mring: () => { const st = St.homeStation(), c = st && St.stationCrew(st.station.modules); return `Room for ${STATION_RING.per} more crew · +${Math.round(STATION_RING.sci * 100)}% station science${c ? ` · berths for ${c.berths}, room for ${c.room} now` : ''}`; },
  mbio: () => 'Greenhouse · 4 more crew, +10% station science, sleeper berths',
  mair: () => 'Spacewalks · +15% station science, faster Ark building',
  mobs: () => 'Space telescope · more science per lab',
  outpost: () => 'Founds your base on Selene: metal and a little fuel',
  lmine: () => 'More metal from the Selene base',
  lhab: () => '+15% to everything the Selene base makes',
  lhabx: () => 'Twice the room of a habitat · +15% to the base',
  lice: () => 'Rocket fuel from lunar ice',
  llab: () => 'Science from the Selene base',
  lhe3: () => 'Helium-3 from the Selene base',
  mdepot: () => `Holds ${fmt(PARTS.mdepot.fuelCap * St.holdMul())} t of propellant at the station · for freighters, launches and the Ark`,
  msilo: () => St.shipyardOpen() ? `+${fmt(SHIPYARD.per.silo * St.holdMul())} metal in the station hold · +${fmt(FREIGHT.store.silo)} per freighter` : `+${fmt(FREIGHT.store.silo)} metal taken in per freighter · stores metal once a Construction Dock is aboard`,
  mhe3t: () => St.shipyardOpen() ? `+${fmt(SHIPYARD.per.he3t * St.holdMul())} He-3 in the station hold · +${fmt(FREIGHT.store.he3t)} per freighter` : `+${fmt(FREIGHT.store.he3t)} He-3 taken in per freighter · stores He-3 once a Construction Dock is aboard`,
  mvault: () => `+${fmt(SHIPYARD.per.vault * St.holdMul())} of each exotic in the hold · +${fmt(FREIGHT.store.vault)} per freighter`,
  mdock: () => St.docks() ? `A second berth: room for ${SHIPYARD.dockCrew} more crew on the Ark` : 'Turns Station Alpha into the Ark\'s shipyard',
  freighter: () => 'Hauls this colony\'s cargo yard up to your station',
  transport: () => 'Settlers from Terra for a colony with spare room',
  arkpod: () => `${fmt(St.podCargo('arkpod'))} metal and ${fmt(St.podFuel('arkpod'))} t fuel into the shipyard hold`,
};
const payText = id => (PAYLOAD_TEXT[id] || (() => { const d = PARTS[id]; return d.world ? (d.mod === 'hub' ? `Founds the ${WORLDS[d.world].name}` : MOD_TEXT[d.mod] + exoLine(WORLDS[d.world].mods[d.mod])) : d.desc || ''; }))();
const baseSub = w => { const b = St.worldBase(w); return b ? `${St.tierName(St.colonyTier(b))} · ${b.base.modules.length} module${b.base.modules.length > 1 ? 's' : ''} · ${Math.floor(St.colonyPop(b))} people` : `Found the ${WORLDS[w].name}`; };
const DEST_SUB = {
  leo: () => 'Satellites, comms, the station core',
  station: () => { const st = St.stations(HOME)[0]; return st ? `${st.name} · ${st.station.modules.length} module${st.station.modules.length > 1 ? 's' : ''}` : 'Needs a Station Core first'; },
  selene: () => 'Satellites around the moon',
  selene_surface: () => baseSub('selene'),
  rubra_surface: () => baseSub('rubra'), ignis_surface: () => baseSub('ignis'), jovus_base: () => baseSub('jovus'), aurelia_base: () => baseSub('aurelia'),
  ark: () => St.arkVessel() ? `${St.arkBuilt()} of ${ARK.sections.length} sections · ${Math.round(St.arkProgress() * 100)}%` : 'Research the Exodus Initiative',
  aurelia: () => 'Cloudy inner planet', rubra: () => 'The red planet', ignis: () => 'Scorched, close to the sun', jovus: () => 'The gas giant',
};
// (Vesper's worlds are not Sol's: Nerea an ocean, Umbra frozen, Fornax molten, Halcyon ringed)
if (SYS === 'vesper') Object.assign(DEST_SUB, { selene: () => 'Satellites around Lantern', aurelia: () => 'Ocean world under a wet sky', rubra: () => 'Frozen world, far out', ignis: () => 'Molten world, close to Vesper', jovus: () => 'The ringed giant' });
// a cargo freighter only goes to a colony you have actually founded
// rockets flying to a destination right now, and a short line naming what they carry
const enroute = dk => G.S.vessels.filter(x => x.kind === 'ship' && !x.gone && x.mission && x.mission.dest === dk && !['done', 'failed'].includes(x.mission.step));
function enrouteText(dk) {
  const L = enroute(dk); if (!L.length) return '';
  const n = {}; for (const x of L) { const nm = x.cargo && PARTS[x.cargo] ? PARTS[x.cargo].name : 'Rocket'; n[nm] = (n[nm] || 0) + 1; }
  const k = Object.keys(n), part = k.slice(0, 2).map(m => (n[m] > 1 ? n[m] + '× ' : '') + m).join(', ');
  return part + (k.length > 2 ? ` +${L.length - k.slice(0, 2).reduce((a, m) => a + n[m], 0)}` : '') + ' on the way';
}
const needsColony = (id, dk) => !!(PAYLOADS[id].freighter || PAYLOADS[id].colony) && dk !== 'station' && dk !== 'ark';
const payFits = (id, dk) => PAYLOADS[id].dests.includes(dk) && St.payloadUnlocked(id) && !(needsColony(id, dk) && !St.worldBase(DESTS[dk].body));
// what a Colonist Transport would do at this colony: how many it seats, and how many there is room for
function transportText(dk) {
  if (dk === 'ark') { const n = St.stationSeats(), room = St.stationSleeperRoom(); return `${Math.min(n, room) || n} sleepers from Terra for the Ark's cryo hold · ${fmt(St.holdGet('sleepers'))} in the hold`; }
  if (dk === 'station') { const st = St.homeStation(), c = st && St.stationCrew(st.station.modules), n = Math.min(St.stationCrewSeats(), Math.max(1, St.stationCrewRoom())); return c ? `${n} crew move aboard to work · ${c.have} of ${c.cap} berths now` : payText('transport'); }
  const w = DESTS[dk] && DESTS[dk].body, b = w && St.worldBase(w); if (!b) return payText('transport');
  const seats = St.transportSeats(w), room = St.colonyRoom(w);
  return room >= seats ? `${seats} settlers move in · ${Math.floor(b.base.pop)} of ${St.colonyCap(b)} now` : `Room for ${room} of its ${seats} settlers · ${Math.floor(b.base.pop)} of ${St.colonyCap(b)} now`;
}
const destOpen = dk => St.destUnlocked(dk) && PAYLOAD_ORDER.some(id => payFits(id, dk));
const hasTechOf = P => !P.tech || G.S.tech[P.tech];
function payloadBlock(id) {
  const P = PAYLOADS[id];
  if (!hasTechOf(P)) return 'Research ' + TECH.find(t => t.id === P.tech).name;
  if (!St.payloadUnlocked(id)) return `Found the ${WORLDS[P.world || 'selene'].name} first`;
  if (id === 'mdock' && St.owned(id) >= St.payloadMax(id)) return G.S.tech.drydock ? 'Both berths are built' : 'Research Orbital Drydock for a second dock';
  if (P.base && PARTS[id].mod && St.modFull(P.world || 'selene', PARTS[id].mod)) return `${modName(St.levelKind(PARTS[id].mod), P.world)} is at level ${COLONY.maxLevel}${G.S.vessels.some(x => x.cargo && PARTS[x.cargo] && PARTS[x.cargo].mod && St.levelKind(PARTS[x.cargo].mod) === St.levelKind(PARTS[id].mod) && x.mission && !['done', 'failed'].includes(x.mission.step)) ? ' (counting ones on the way)' : ''}`;
  if (P.max && St.owned(id) >= P.max) return id === 'stcore' ? 'Your station is in orbit' : (id === 'outpost' || P.world) ? 'Your base is running' : 'Network complete';
  if (P.world && P.max && WORLDS[P.world].needSat && !G.S.vessels.some(x => x.kind === 'sat' && x.body === P.world)) return `Put a satellite around ${BODIES[P.world].name} first to scout a site`;
  if (PAYLOADS[id].dests.includes('station') && !St.stations().length) return 'Needs a Station Core in orbit';
  if (id === 'arkpod' && !St.arkVessel()) return 'No Ark in orbit yet';
  if (id === 'freighter' && !St.depotCap()) return 'Dock a Fuel Depot to your station first: freighters refuel there';
  return null;
}
function destBlock(pay, dk) {
  if (!PAYLOADS[pay].dests.includes(dk)) return 'Not for this payload';
  if (!St.destUnlocked(dk)) return 'Research ' + TECH.find(t => t.id === DESTS[dk].tech).name;
  if (pay === 'transport' && dk === 'ark') { if (!St.arkVessel()) return 'No Ark in orbit yet'; if (!St.shipyardOpen()) return 'Dock a Construction Dock first: its cryo hold takes the sleepers'; if (St.arkStillNeeds('sleepers') - St.holdGet('sleepers') < 1) return 'The Ark has all the sleepers it needs in the hold'; if (St.stationSleeperRoom() < 1) return 'No cryo berths free: dock a Habitat or Biosphere, or wait for the Ark to take them'; return null; }
  if (pay === 'transport' && dk === 'station') { if (!St.homeStation()) return 'Build Station Alpha first'; if (St.stationCrewRoom() < 1) return enroute(dk).some(x => x.cargo === 'transport') ? 'Full once the transport on its way docks: dock a Habitat for more berths' : 'Every berth is taken: dock a Habitat for more'; return null; }
  if (needsColony(pay, dk) && !St.worldBase(DESTS[dk].body)) return `Found the ${WORLDS[DESTS[dk].body].name} first`;
  if (pay === 'transport' && St.colonyRoom(DESTS[dk].body) < 1) return enroute(dk).some(x => x.cargo === 'transport') ? 'Full once the transport on its way lands: launch a Habitat for more room' : 'No spare room: launch a Habitat first';
  return null;
}
function yieldText(pay, dest) {
  const D = DESTS[dest];
  if (pay === 'transport') return transportText(dest);
  if ((pay === 'sat1' || pay === 'sat2') && D.body) {
    const n = St.sciSatsAt(D.body), k = Math.pow(0.7, n);
    return `+${fmt(St.SAT_RATE_H(pay, D.body) * k)}/h science at ${BODIES[D.body].name}${n ? ` · ${Math.round(k * 100)}% (overlaps ${n} already there)` : ''}`;
  }
  return payText(pay);
}
export function renderLaunch(page) {
  const S = G.S;
  page.innerHTML = '';
  page.appendChild(el('div', 'pg-head', `<h2>Launch</h2><span>Pad ${S.pad} · Hall ${S.hangar}</span>`));
  const flying = St.flying();
  if (flying) {
    const f = el('button', 'banner', `<span class="dotlive"></span><span><b>${flying.name}</b> is climbing to orbit · the pad frees up once it's there<span class="pad-eta"></span></span>`);
    f.addEventListener('click', () => { S.active = flying.id; setTab('flight'); });
    page.appendChild(f);
  }
  const sc = St.launchCost('sounding', null);
  // the very first mission is a sounding hop: make it the obvious thing on the page until it has flown
  const sndGoal = (St.goalProgress() || {}).text === 'Fly a sounding rocket';
  const snd = el('div', 'quick' + (sndGoal ? ' goal' : ''), `<div>${sndGoal ? '<i class="qtag">CURRENT MISSION</i>' : ''}<b>Sounding rocket</b><small>Quick hop to space · +${St.soundingSci()} science · ${fmtCost(sc)}</small></div>`);
  const sb = btn('Roll out', sndGoal ? 'sm hot' : 'sm', () => doLaunch('sounding', null, 'sub'));
  sb.disabled = !St.canAfford(sc) || !!flying;
  snd.appendChild(sb); page.appendChild(snd);

  // 1. where to
  page.appendChild(el('h3', '', 'Where to'));
  const dgrid = el('div', 'pgrid dests'); page.appendChild(dgrid);
  const shown = DEST_ORDER.filter(destOpen);
  const teaser = DEST_ORDER.find(dk => !destOpen(dk));
  if (!shown.includes(S.pick.dest)) S.pick.dest = shown[0] || 'leo';
  for (const dk of shown) {
    // rockets on their way there right now (so you can see a launch to that world is already in hand)
    // (named by what they carry: "Metal Silo on the way", "2× Mine, Habitat on the way")
    const enr = enrouteText(dk);
    // (the badge goes under the card's text: laid over the top corner it ran into longer names, "Rubra surface")
    const c = el('button', 'pcard' + (S.pick.dest === dk ? ' on' : ''), `<b>${DESTS[dk].short}</b><small>${DEST_SUB[dk]()}</small>${enr ? `<i class="enr">${enr}</i>` : ''}`);
    c.addEventListener('click', () => { S.pick.dest = dk; sfx.click(); refreshPage(); });
    dgrid.appendChild(c);
  }
  if (teaser) dgrid.appendChild(el('div', 'pcard locked', `<b>More destinations</b><small>Unlock with research</small>`));
  // 2. what to send there
  const dest0 = S.pick.dest;
  const opts = PAYLOAD_ORDER.filter(id => payFits(id, dest0));
  const blockAt = id => payloadBlock(id) || (id === 'transport' ? destBlock(id, dest0) : null);
  if (!opts.includes(S.pick.payload) || blockAt(S.pick.payload)) S.pick.payload = opts.find(id => !blockAt(id)) || opts[0];
  page.appendChild(el('h3', '', 'What to send'));
  const grid = el('div', 'pgrid'); page.appendChild(grid);
  for (const id of opts) {
    const d = PARTS[id], block = blockAt(id), own = St.ownedAt(id, dest0);      // (how many are already at this destination)
    const going = enroute(dest0).filter(x => x.cargo === id).length;                    // (and how many are flying there now)
    const c = el('button', 'pcard' + (S.pick.payload === id ? ' on' : '') + (block ? ' locked' : ''),
      `<b>${d.name}${own ? ` <span class="m">×${own}</span>` : ''}</b><small>${block || (id === 'transport' ? transportText(dest0) : payText(id))}</small>${going ? `<i class="enr">${going} on the way</i>` : ''}`);
    c.addEventListener('click', () => { if (block) { toast(block); return; } S.pick.payload = id; sfx.click(); refreshPage(); });
    grid.appendChild(c);
  }
  const pay = S.pick.payload;
  const dest = S.pick.dest, rk = pay ? St.rocketFor(pay, dest) : null;
  if (pay) page.appendChild(el('div', 'yield', yieldText(pay, dest)));
  page.appendChild(el('h3', '', 'Rocket'));
  const card = el('div', 'rcard'); page.appendChild(card);
  let reason = payloadBlock(pay) || destBlock(pay, dest);
  if (!rk) { card.innerHTML = '<p class="tip">No rocket can fly this.</p>'; reason = reason || 'No rocket'; }
  else {
    const R = ROCKETS[rk], stack = St.rocketStack(rk, pay), mp = V.makeParts(stack);
    const cv = el('canvas', 'rprev'); card.appendChild(cv);
    const needs = `Pad ${R.pad}${R.tech ? ' · ' + TECH.find(t => t.id === R.tech).name : ''}`;
    card.appendChild(el('div', 'rinfo', `<b>${R.name}</b><small>${R.desc}</small>
      <div class="stats">${stat('Mass', V.massOf(mp).toFixed(1) + ' t')}${stat('Delta-v', fmtV(V.totalDv(mp)))}${stat('Stages', V.groups(mp).length)}${stat('Requires', needs)}</div>`));
    requestAnimationFrame(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
      if (!W || !H) return;
      cv.width = W * dpr; cv.height = H * dpr;
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const hM = partsHeight(stack), k = Math.min((H - 12) / hM, 24);
      g.translate(W / 2, H - 6); drawRocket(g, stack, k, {});
    });
    if (!St.rocketUnlocked(rk)) reason = reason || (R.tech && !St.hasTech(R.tech) ? `Research ${TECH.find(t => t.id === R.tech).name}` : `Upgrade the Launch Pad to level ${R.pad}`);
  }
  if (flying && !reason) reason = flying.mode === 'landed' ? `${flying.name} is on the pad` : `Wait for ${flying.name} to reach orbit<span class="pad-eta"></span>`;
  const cost = rk ? St.launchBill(rk, pay, dest) : { metal: 0, fuel: 0, depot: 0 };
  const bar = el('div', 'lbar'); page.appendChild(bar);
  const w = !reason ? why(cost) : '';
  const dep = cost.depot >= 0.5 ? ` <span class="dep">+ ${fmt(cost.depot)} t from the depot</span>` : '';
  bar.appendChild(el('div', 'lcost', `<span class="k">Cost</span><b>${fmtCost(cost)}${dep}</b><small>${reason || w || 'Rolls out to the pad. You give the go there.'}</small>`));
  const lb = btn('Roll out', 'big', () => doLaunch(rk, pay, dest));
  lb.disabled = !!reason || !St.canAfford(cost);
  bar.appendChild(lb);
}
function doLaunch(rk, pay, dest) {
  const S = G.S, cost = dest === 'sub' ? St.launchCost(rk, pay) : St.launchBill(rk, pay, dest);
  if (!St.canAfford(cost) || St.flying()) { sfx.no(); return; }
  St.pay(cost); if (cost.depot) St.depotTake(cost.depot);
  const v = V.launchVessel(St.rocketStack(rk, pay), `${ROCKETS[rk].name} ${++S.count.rocket}`, S.ut);
  v.rocket = rk;
  v.payload = pay; v.cargo = pay; v.ascentAlt = ROCKETS[rk].ascentAlt; V.startMission(v, dest);
  if (pay === 'transport') v.seats = dest === 'ark' ? Math.min(St.stationSeats(), Math.max(1, St.stationSleeperRoom())) : dest === 'station' ? Math.min(St.stationCrewSeats(), Math.max(1, St.stationCrewRoom())) : St.transportSeats(DESTS[dest].body);
  v.autostage = St.hasTech('autostage'); v.manual = !v.autostage; v.fairing = !!pay;
  // each payload type has its own band of altitudes, so Terra's satellites spread out instead of sharing one orbit
  const BAND = { sat1: [90e3, 190e3], sat2: [130e3, 260e3], comm1: [220e3, 360e3], stcore: [160e3, 160e3] };
  if (dest === 'leo' && BAND[pay]) v.mission.orbitAlt = BAND[pay][0] + Math.random() * (BAND[pay][1] - BAND[pay][0]);
  v.recover = St.hasTech('reuse1') && DESTS[dest].body === HOME;
  v.bill = cost;
  // landing at a base that already exists: come down on its pad (a freighter on its own pad), not just anywhere
  const tb = DESTS[dest] && DESTS[dest].body, base = tb && dest.endsWith('_surface') ? St.worldBase(tb) : null;
  // each lander gets a pad of its own: not one a freighter stands on, nor one another incoming lander has claimed
  if (base && base.mode === 'landed') {
    const busy = new Set(St.freighters(tb).map((f, i) => i));
    for (const x of S.vessels) if (x.kind === 'ship' && x.mission && x.mission.padIdx != null && DESTS[x.mission.dest] && DESTS[x.mission.dest].body === tb && (x.scrap || !['done', 'failed'].includes(x.mission.step))) busy.add(x.mission.padIdx);     // (a lander still being scrapped keeps its pad)
    let idx = 0; while (busy.has(idx)) idx++;
    v.mission.padIdx = idx; v.mission.site = base.surf + padX(base, idx, St.yardOpen()) / BODIES[tb].R;     // (the colony's local +x runs the way the ground angle grows)
  }
  v.rocketCost = St.rocketMetal(rk);
  v.launchMetal = cost.metal - (pay && PARTS[pay] && PARTS[pay].cargo ? St.podCargo(pay) : 0);     // (what a landed stage's refund is a share of)
  // the big rockets' first stages come down downrange (their crews can't fly them home): scrap for the salvage crews
  if (rk === 'voyager' || rk === 'colossus') { const scrap = Math.round(v.rocketCost * BOOSTER_SCRAP), s = V.vState(v, S.ut); S.wrecks.push({ surf: O.wrapPi(Math.atan2(s.y, s.x) - O.rotAngle(HOME, S.ut) + 0.012 + Math.random() * 0.01), scrap, max: scrap, booster: true }); St.recalc(); }
  // (the new rocket takes the view: following a freighter's run stops, or the camera stayed on the freighter)
  runFollow = null; if (App.cam.focus && App.cam.focus.type === 'run') App.cam.focus = null;
  S.vessels.push(v); S.active = v.id; S.stats.launches++; St.countFlight(pay, dest); Report.log('act', `launch ${pay || 'sounding'} to ${dest} on ${rk} · ${fmtCost(cost)}`); S.warp = 0; App.warpTo = null;
  St.save(); sfx.build(); buzz(25);
  setTab('flight'); setCamMode('close'); App.cam.closeMul = 1; App.cam.snap = true; App.cam.autoMap = false;
}
// the mission autopilot reached the end of its profile
export function finishMission(v, how) {
  const S = G.S, UT = S.ut;
  if (how === 'sounding') { const n = St.soundingSci(); St.gain('science', n); toast(`Reached space · +${n} science`, 'good'); return; }
  if (how === 'recover') { S.stats.sounding++; St.removeVessel(v); toast('Sounding rocket recovered'); St.save(); invalidatePanel(); return; }
  let asset = null, freighter = null, settled = 0, settledOf = 0;
  if (how === 'deploy') {
    asset = V.deployPayload(v, UT, { stationName: St.names.station, satName: St.names.sat });
    if (asset) { S.vessels.push(asset); asset._born = performance.now(); }
  } else if (how === 'dock' && V.payloadIndex(v) >= 0 && v.parts[V.payloadIndex(v)].id === 'transport') {
    // a Colonist Transport docking: at the Ark its sleepers go into the cryo hold; at Station Alpha its people move aboard
    // to work (any it has no room for fly home)
    const n = v.seats || (v.mission.dest === 'ark' ? St.stationSeats() : St.stationCrewSeats());
    if (v.mission.dest === 'ark') { const st = St.homeStation(), left = st ? St.holdAdd('sleepers', n) : n; asset = St.arkVessel() || st;
      toast(left > 0 ? `${fmt(n - left)} sleepers into the cryo hold · ${fmt(left)} had no berth and fly home` : `${fmt(n)} sleepers into the Ark's cryo hold`, 'good'); }
    else { const got = St.boardStation(n); asset = St.homeStation(); S.stats.settlers = (S.stats.settlers || 0) + got;
      toast(got < n ? `${got} crew moved aboard Station Alpha · ${n - got} had no berth and fly home` : `${got} crew moved aboard Station Alpha`, 'good'); }
  } else if (how === 'dock' && v.mission.dest === 'ark') {
    const pi = V.payloadIndex(v), ark = St.arkVessel();
    if (ark && pi >= 0) { const id = v.parts[pi].id, amt = St.podCargo(id), left = St.holdAdd('metal', amt), fu = St.podFuel(id), fl = St.holdAdd('fuel', fu); if (left > 0) St.gain('metal', left); if (fl > 0) St.gain('fuel', fl); asset = ark; S.stats.docks++; toast(`Supply Pod unloaded into the shipyard hold · ${fmt(amt - left)} metal, ${fmt(fu - fl)} t fuel${left + fl > 0 ? ' (what had no room went home)' : ''}`, 'good'); }
  } else if (how === 'dock') {
    const st = St.stations(HOME)[0] || St.stations()[0];
    const pi = V.payloadIndex(v), d = pi >= 0 ? PARTS[v.parts[pi].id] : null;
    if (st && d) {
      st.station.modules.push(d.mod); S.stats.docks++; asset = st;
      // the module flies itself over from the rocket's nose to its berth (seen in the close-up)
      const a = V.vAbs(v, UT), b = V.vAbs(st, UT), nose = v.parts.reduce((h, p) => h + PARTS[p.id].h, 0) * Rn.VIS * 0.45;
      Rn.moduleArrival(st, st.station.modules.length - 1, a.x - b.x + Math.cos(v.heading) * nose, a.y - b.y + Math.sin(v.heading) * nose, v.heading);
    }
  } else if ((how === 'orbitbase' || how === 'land') && V.payloadIndex(v) >= 0 && v.parts[V.payloadIndex(v)].id === 'transport' && St.worldBase(v.body)) {
    asset = St.worldBase(v.body); const seats = v.seats || St.transportSeats(v.body); settled = St.landColonists(asset, seats); settledOf = seats;
    if (how === 'orbitbase') { const pi = V.payloadIndex(v); v.parts.splice(pi, 1); v.ver++; }
  } else if (how === 'orbitbase' && V.payloadIndex(v) >= 0 && v.parts[V.payloadIndex(v)].id === 'freighter') {
    const pi = V.payloadIndex(v); asset = St.worldBase(v.body); freighter = St.addFreighter(v.body);
    v.parts.splice(pi, 1); v.ver++;
  } else if (how === 'orbitbase') {
    const pi = V.payloadIndex(v), mod = pi >= 0 ? PARTS[v.parts[pi].id].mod : 'hab';
    asset = St.worldBase(v.body);
    if (!asset) {
      asset = V.newVessel('outpost', WORLDS[v.body].name, v.body);
      asset.el = Object.assign({}, v.el); asset.mode = 'rails'; asset.heading = v.heading;
      asset.base = { modules: ['hub'], pop: COLONY.arrive || 0, founded: Date.now() };
      S.vessels.push(asset);
    } else { asset.base.modules.push(mod === 'hub' ? 'hab' : mod); }
    if (pi >= 0) { v.parts.splice(pi, 1); v.ver++; }
    S.stats.outposts++;
  } else if (how === 'land' && V.payloadIndex(v) >= 0 && v.parts[V.payloadIndex(v)].id === 'freighter') {
    asset = St.worldBase(v.body); freighter = St.addFreighter(v.body);
  } else if (how === 'land') {
    // one base per world: the first lander founds it, later ones bring modules that plug into it
    const pi = V.payloadIndex(v), mod = pi >= 0 ? PARTS[v.parts[pi].id].mod : 'mine';
    asset = St.worldBase(v.body);
    if (!asset) {
      asset = V.newVessel('outpost', WORLDS[v.body] ? WORLDS[v.body].name : `${BODIES[v.body].name} Base`, v.body);
      const s = V.vState(v, UT);
      // the new colony is laid out beside the lander, not on top of it: the hub goes up a short way off and the
      // lander is left standing on what becomes the colony's landing pad
      asset.base = { modules: ['hub'], pop: COLONY.arrive || 0, founded: Date.now() };
      asset.mode = 'landed'; asset.surf = O.wrapPi(Math.atan2(s.y, s.x) - O.rotAngle(v.body, UT) - Rn.padX(asset, 0, St.yardOpen()) / BODIES[v.body].R);
      S.vessels.push(asset);
      // the hub comes off the lander: lowered from its bay, driven over to its plot on a crawler, then unfolded
      const fx = Rn.padX(asset, 0, St.yardOpen());
      asset._arrive = { idx: 0, at: performance.now(), fromX: fx, pad0: fx };
    } else {
      const pIdx = (v.mission && v.mission.padIdx) || 0, fx = Rn.padX(asset, pIdx, St.yardOpen());
      asset.base.modules.push(mod === 'hub' ? 'mine' : mod);
      asset._arrive = { idx: asset.base.modules.length - 1, at: performance.now(), fromX: fx, pad0: fx - pIdx * 24 };
    }
    S.stats.outposts++;
  }
  if (freighter && !St.byId(asset ? asset.id : -1)) asset = null;
  S.stats.missions++;
  // the spent stage stays behind and clears the orbit (or flies home); the payload is now its own asset
  const stays = (how === 'deploy' || how === 'dock' || how === 'orbitbase') && v.parts.some(p => PARTS[p.id].thrust);
  if (stays) {
    const pi = V.payloadIndex(v); if (pi >= 0 && how === 'dock') v.parts.splice(pi, 1);
    v.payload = null; v.assetId = asset ? asset.id : null; v.name += ' stage';
    // the stage drifts clear on its thrusters for a good while (backward and down, so what it released ends up well
    // above it, out of the way of its engine) before it turns round and, gently, burns for home
    // (12 s at a brisker 1.7x drift: about as far clear as before, sooner to the deorbit prompt)
    v.mission.step = 'return'; v.mission.wait = UT + 12; v.backOff = UT;
    if (v.mode === 'rails') { const s0 = V.vState(v, UT), r0 = Math.hypot(s0.x, s0.y) || 1, back = how === 'dock' ? 0.7 : 1.0, down = how === 'dock' ? 1.5 : 2.4;
      V.setOrbitState(v, { x: s0.x, y: s0.y, vx: s0.vx - Math.cos(v.heading) * back - s0.x / r0 * down, vy: s0.vy - Math.sin(v.heading) * back - s0.y / r0 * down }, UT); }     // (time to watch a new module fly over to its berth)
    if (asset) ping(asset.id);
    // docked a module while watching: the view goes straight over to the station (or the Ark), to see it berth there;
    // the spent stage flies itself home
    if (how === 'dock' && asset && S.active === v.id) { S.active = asset.id; App.cam.focus = { type: 'vessel', id: asset.id }; setCamMode('close'); App.cam.closeMul = 1; App.cam.snap = true; invalidatePanel(); }
  } else if (how === 'land' && S.active === v.id && asset) {
    // the lander stands on its pad; the view moves straight over to the colony (main.js, a moment after touchdown) to
    // watch the module come off, then robots scrap the lander (no crew needed) and its metal goes to the colony's yard.
    // Both waits run in real time like the cutting itself, so warp elsewhere can't skip them.
    const id = asset.id;
    v.scrap = { wait: Rn.ARRIVE_MS / 1000 + 1, look: 0.6, dur: 45, base: id };
    ping(id);
  } else {
    if (how === 'land' && asset) St.salvageLander(v, asset);       // (nobody watching: scrapped straight away)
    const was = S.active === v.id;
    St.removeVessel(v);
    if (asset) { if (was) S.active = asset.id; ping(asset.id); }
  }
  St.recalc(); St.save(); sfx.goal(); buzz(30);
  if (freighter) { toast(`${freighter.name} is based at the ${WORLDS[freighter.world].name}`, 'good'); invalidatePanel(); return; }
  if (settledOf) { toast(settled ? `${settled} settlers moved into the ${asset ? asset.name : 'colony'}${settled < settledOf ? ` · ${settledOf - settled} flew home: no room` : ''}` : 'No room left at the colony: the settlers flew home', settled ? 'good' : ''); invalidatePanel(); return; }
  const what = how === 'land' || how === 'orbitbase' ? (asset && asset.base && asset.base.modules.length > 1 ? 'has a new module' : 'is up and running') : how === 'dock' ? 'has a new module' : 'is operating';
  toast(asset ? `${asset.name} ${what}` : 'Mission complete', 'good');
  invalidatePanel();
}

export function surveyDone(p) {
  toast(`Survey complete: ${p.name}${p.fx.crew ? ` · one more crew for the ${BUILDINGS[p.fx.crew].name}` : ''}`, 'good');
  if (App.tab === 'base') { if (p.fx.crew) App.flash = { i: 3 + St.plotIndex(p.fx.crew), t: performance.now() }; else App.flash = { i: 2, t: performance.now() }; }
  invalidatePanel();
}
// the spent stage finished its trip: landed for reuse, burned up, or hit an airless world
export function stageReturned(v, how) {
  const S = G.S, wasActive = S.active === v.id;
  if (!St.byId(v.id)) return;
  v.mission.step = 'done';
  if (how === 'recovered') {
    const refund = Math.round((v.launchMetal || v.rocketCost || 0) * ((G.R.fx && G.R.fx.recover) || 0));
    if (refund > 0) St.gain('metal', refund);
    S.stats.recovered = (S.stats.recovered || 0) + 1;
    App.recoverPing = performance.now(); v.landedHome = true;
    toast(refund > 0 ? `Stage landed · +${fmt(refund)} metal recovered` : 'Stage landed', 'good'); sfx.done && sfx.done();
  } else if (v.body === HOME) {
    // it breaks up, but the pieces come down downrange: a wreck site for the salvage crews
    const scrap = Math.round((v.rocketCost || 40) * SCRAP_SHARE);
    const s = V.vState(v, G.S.ut);
    S.wrecks.push({ surf: O.wrapPi(Math.atan2(s.y, s.x) - O.rotAngle(v.body, G.S.ut) + 0.004 + Math.random() * 0.01), scrap, max: scrap });
    St.recalc();
    toast(G.R.haulCap > 0 ? `Stage came down downrange · ${fmt(scrap)} scrap for the salvage crews` : `Stage came down downrange · ${fmt(scrap)} scrap (a Salvage Yard can haul it in)`);
  } else {
    // entry or impact data at another world: the instruments already out there study it
    const sci = Math.max(10, Math.round(G.R.science * 900 * (BODIES[v.body].sci || 1) / 3));
    St.gain('science', sci);
    toast(how === 'impact' ? `Impact plume on ${BODIES[v.body].name} studied · +${fmt(sci)} science` : `Entry data from ${BODIES[v.body].name}'s air · +${fmt(sci)} science`, 'good');
  }
  const next = v.assetId && St.byId(v.assetId) ? v.assetId : null;
  const finish = () => {
    if (!St.byId(v.id)) return;
    St.removeVessel(v);
    if (wasActive && G.S.active == null && next) {
      G.S.active = next;
      // the payoff: a close look at the new satellite (or station) in its orbit
      const nv = St.byId(next); setCamMode(nv && (nv.kind === 'sat' || nv.kind === 'station') && nv.mode === 'rails' ? 'close' : 'map'); App.cam.closeMul = 1; App.cam.snap = true;
    }
    St.recalc(); St.save(); invalidatePanel();
  };
  // let a landed stage stand on the ground for a moment
  if (how === 'recovered' && wasActive && v.mode === 'landed') setTimeout(finish, 2600);
  // a stage breaking up in the air you are watching: stay on the falling, glowing pieces for a moment before moving on
  else if (wasActive && v.mode === 'flight') { v.gone = true; setTimeout(finish, 2300); }
  else finish();
}

// ---------------------------------------------------------------- RESEARCH
function renderTech(page) {
  const S = G.S;
  page.innerHTML = '';
  page.appendChild(el('div', 'pg-head', `<h2>Research</h2><span>${fmt(S.res.science)} sci · +${perHour(G.R.science)}</span>`));
  for (const [g, title] of [['program', 'Programs'], ['upgrade', 'Upgrades']]) {
    page.appendChild(el('h3', '', title));
    const all = TECH.filter(t => t.g === g), list = all.filter(St.techVisible).sort((a, b) => (St.techState(a) === 'done') - (St.techState(b) === 'done') || a.cost - b.cost);
    const hidden = all.length - list.length;
    // finished research folds away at the end of its group, so what you can still buy stays at the top
    const done = list.filter(t => St.techState(t) === 'done'), todo = list.filter(t => St.techState(t) !== 'done');
    const shown = techShowDone[g] ? list : list.filter(t => St.techState(t) !== 'done' || canUndoTech(t));      // (the one just researched stays while it can be undone)
    for (const t of shown) {
      const st = St.techState(t);
      const c = el('div', 'tech ' + st, `<div><b>${t.name}</b><small>${t.unlocks}</small>${st === 'locked' ? `<small class="req">After ${t.req.filter(r => !S.tech[r]).map(r => TECH.find(x => x.id === r).name).join(' and ')}</small>` : ''}</div>`);
      if (st === 'done' && canUndoTech(t)) {
        // a misclick can be taken back for 5 seconds, as long as nothing has been built on it yet; then the card closes up
        const u = btn('Undo<small>refund</small>', 'sm ghost', () => { if (!canUndoTech(t)) { toast('Too late to undo that one'); refreshPage(); return; } undoTech(t); sfx.click(); toast(`${t.name} undone · cost refunded`); refreshPage(); });
        c.appendChild(u);
      } else if (st === 'done') c.appendChild(el('span', 'tag', 'DONE'));
      else {
        const tc = St.techCost(t), can = st === 'open' && St.canAfford(tc);
        const wt = waitTime(tc);
        const eta = (st === 'open' && !can && isFinite(wt) ? fmtT(wt) : 'science') + (t.he3 ? ` · ${fmt(t.he3)} He-3` : '');
        const b = btn(`${fmt(t.cost)}<small>${eta}</small>`, can ? '' : 'ghost', () => {
          if (!can) { sfx.no(); return; }
          St.pay(tc); S.tech[t.id] = true; Report.log('act', `research ${t.id}`); S.lastTech = { id: t.id, at: Date.now(), cost: tc, auto: t.id === 'autoroute' ? S.freighters.map(f => [f.id, f.auto]) : null };
          St.recalc(); St.save(); sfx.goal(); buzz(25);
          toast(`Researched ${t.name}`, 'good'); refreshPage();
          setTimeout(() => { if (App.tab === 'tech') refreshPage(); }, UNDO_MS + 50);     // (the Undo button goes away on its own)
        });
        b.disabled = !can;
        c.appendChild(b);
      }
      page.appendChild(c);
    }
    if (hidden) page.appendChild(el('p', 'tip hidden-n', `${hidden} more ${g === 'program' ? 'program' : 'upgrade'}${hidden > 1 ? 's' : ''} to discover as your program grows.`));
    if (done.length) page.appendChild(btn(techShowDone[g] ? `Hide completed` : `Completed · ${done.length}`, 'ghost sm donefold', () => { techShowDone[g] = !techShowDone[g]; sfx.click(); refreshPage(); }));
  }
}
const techShowDone = { program: false, upgrade: false };
// undoing the last research (a misclick): only that one, within 5 seconds, and only while nothing depends on it (no later
// research needs it, and what it unlocked has not been used: no Ark sections started, no launch complex built...)
const UNDO_MS = 5000;
function canUndoTech(t) {
  const S = G.S, L = S.lastTech;
  if (!L || L.id !== t.id || Date.now() - L.at > UNDO_MS || !S.tech[t.id]) return false;
  if (TECH.some(x => S.tech[x.id] && x.req.includes(t.id))) return false;
  if (t.id === 'exodus' && (S.ark.sec > 0 || Object.keys(S.ark.got || {}).length)) return false;
  if (t.id === 'complex' && S.complex.level > 0) return false;
  if (t.id === 'logistics' && S.freighters.length) return false;
  // anything launched or on its way that needed it
  const uses = new Set(); for (const id in PAYLOADS) if (PAYLOADS[id].tech === t.id) uses.add(id);
  for (const id in PARTS) if (PARTS[id].tech === t.id) uses.add(id);
  if (S.vessels.some(v => (v.parts || []).some(p => uses.has(p.id)) || (v.sat && uses.has(v.sat.part)))) return false;
  return true;
}
function undoTech(t) {
  const S = G.S, L = S.lastTech; if (!canUndoTech(t)) return;
  delete S.tech[t.id];
  for (const k in L.cost) S.res[k] = (S.res[k] || 0) + (L.cost[k] || 0);
  if (t.id === 'autoroute' && L.auto) for (const [id, a] of L.auto) { const f = S.freighters.find(x => x.id === id); if (f) f.auto = a; }
  if (t.id === 'exodus') { const a = St.arkVessel(); if (a) St.removeVessel(a); }
  S.lastTech = null; St.recalc(); St.save();
}

// ---------------------------------------------------------------- MISSIONS (goals) + program overview
// ---------------------------------------------------------------- EXODUS: the long goal, shown from the very start
const RES_NAME = { metal: 'Metal', he3: 'He-3', science: 'Science', fuel: 'Fuel', colonists: 'Colonists', sleepers: 'Sleepers', ...Object.fromEntries(EXO_ORDER.map(e => [e, EXO[e].name])) };
const RES_COL = { metal: '#ece7dc', he3: '#9fc7b5', science: '#8fa8d0', fuel: '#d8a44a', colonists: '#f2c27a', sleepers: '#f2c27a', ...Object.fromEntries(EXO_ORDER.map(e => [e, EXO[e].color])) };
function arkState() {
  const N = St.arkNeeds(), prog = N ? Math.min(1, N.work / N.workNeed) : 1;
  // (stock: how far the departure stockpile has loaded into the depot cluster's bays, by what)
  const stock = {}; for (const k in ARK.depart) stock[k] = Math.min(1, (G.S.ark.dep[k] || 0) / ARK.depart[k]);
  const haul = (G.S.ark.haul || []).map(h => ({ k: h.k, u: h.t / ARK.haul.time }));
  const parked = St.haulOpen() ? St.tendersFree() : 0;
  return { order: ARK.sections.map(x => x.id), built: St.arkBuilt(), cur: G.S.ark.sec, prog, burn: 0, flash: G.S.ark.doneAt ? (Date.now() - G.S.ark.doneAt) / 2200 : 9, stock, haul, parked };
}
export { arkState };
function blueprint(box, mode) {
  const cv = el('canvas', 'blueprint'); box.appendChild(cv);
  const draw = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return false;
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // faint drafting grid
    g.strokeStyle = 'rgba(236,231,220,0.05)'; g.lineWidth = 1;
    for (let x = 0; x < W; x += 16) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke(); }
    for (let y = 0; y < H; y += 16) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
    const E = A2.ARK_BOX, k = Math.min((W - 24) / (E.right - E.left), (H - 16) / (E.bottom - E.top));
    g.translate(W / 2 - (E.right + E.left) / 2 * k, H / 2);
    const st = Object.assign(arkState(), { mode: 'blueprint', t: performance.now() / 1000 }, mode || {});
    if (!A2.ark(g, k, st)) drawArk(g, k, st);
    return true;
  };
  // drawn straight away when it is already on the page, so a refresh never shows a blank frame
  if (!draw()) requestAnimationFrame(draw);
}
function needRow(box, k, got, need, act) {
  const r = el('div', 'nrow', `<span style="color:${RES_COL[k] || '#ece7dc'}">${RES_NAME[k] || k}</span><div class="progress"><i style="width:${Math.min(100, got / need * 100)}%;background:${RES_COL[k] || '#ece7dc'}"></i></div><b>${fmt(got)} / ${fmt(need)}</b>`);
  if (act) r.appendChild(act);
  box.appendChild(r); return r;
}
function exodusCard(page) {
  const S = G.S, card = el('div', 'exodus'); page.appendChild(card);
  const pct = Math.round(St.arkProgress() * 100);
  card.appendChild(el('div', 'xhead', `<span class="k">Exodus</span><b>${S.ark.departed ? 'The Ark has left' : St.arkOpen() ? `${pct}%` : 'The long goal'}</b><small>${S.ark.departed ? 'Your people are on their way to the stars' : (SYS === 'vesper' ? 'Build Perpetua at Skydock and leave for the next star' : 'Build an ark in Terra orbit and leave the solar system')}</small>`));
  blueprint(card, St.arkOpen() ? null : { cur: -1 });
  if (S.ark.departed) return;
  if (!St.arkOpen()) {
    // what it will take, so the goal is visible from day one
    const W = (w, label) => `<li class="${St.worldBase(w) ? 'ok' : ''}">${label}</li>`;
    card.appendChild(el('p', 'tip', 'The Ark is built at Station Alpha, which becomes a shipyard: crews at its Construction Docks build the sections from the station hold. The keel needs only metal; each later section needs what a newer colony makes (Rubra\'s biomass and sleepers from Terra for the rings, Ignis iridium for the drive, Jovus metallic hydrogen for the tanks, Aurelia aerogel for the shield), so the Ark grows as the program does.'));
    card.appendChild(el('ul', 'xreq', W('rubra', 'Rubra Colony · biomass (to start)') + W('ignis', 'Ignis Foundry · iridium') + W('jovus', 'Jovus Refinery · metallic hydrogen') + W('aurelia', 'Aurelia Skyhook · aerogel') +
      `<li class="${S.complex.level ? 'ok' : ''}">Automated Launch Complex · lifts supplies to the station</li><li class="${S.tech.exodus ? 'ok' : ''}">Research the Exodus Initiative</li><li class="${St.docks() ? 'ok' : ''}">A Construction Dock at Station Alpha</li>`));
    return;
  }
  exodusBuild(card);
}
// the Ark's build: every section in order, the one at the docks now (its work, and what it draws from the hold), the
// crew on it, what holds it up, and the shipyard hold itself
const fmtH = h => h >= 48 ? `${(h / 24).toFixed(1)} d` : h >= 1 ? `${h.toFixed(1)} h` : `${Math.ceil(h * 60)} min`;
function exodusBuild(box) {
  const S = G.S, N = St.arkNeeds(), n = ARK.sections.length;
  // the six sections as a strip of tiles (built, building, to come): the list of every section's bill was a wall of
  // text. Tap a tile to see what it takes
  const strip = el('div', 'xstrip'); box.appendChild(strip);
  const info = el('p', 'tip xinfo'); info.hidden = true;
  ARK.sections.forEach((sec, i) => {
    const done = i < S.ark.sec, cur = i === S.ark.sec, lock = sec.tech && !S.tech[sec.tech];
    const t = el('button', `xt${done ? ' ok' : ''}${cur ? ' cur' : ''}${lock ? ' lock' : ''}`, `<i>${done ? '✓' : i + 1}</i><b>${sec.name}</b>`);
    t.addEventListener('click', () => {
      const mats = Object.keys(sec.need).map(k => `<span style="color:${RES_COL[k] || '#ece7dc'}">${fmt(sec.need[k])} ${RES_NAME[k] || k}</span>`).join(' · ');
      info.innerHTML = `<b>${sec.name}</b> · ${done ? 'built' : `${mats} · ${fmt(sec.work)} crew-hours${lock ? ` · <em>needs ${TECH.find(x => x.id === sec.tech).name}</em>` : ''}`}`;
      info.hidden = info.dataset.i === String(i) ? !info.hidden : false; info.dataset.i = i;
    });
    strip.appendChild(t);
  });
  box.appendChild(info);
  if (N) {
    const left = N.workNeed - N.work, rest = ARK.sections.slice(S.ark.sec + 1).reduce((a, x) => a + x.work, 0) + left;
    box.appendChild(el('div', 'xsec', `<b>Now: ${N.sec.name}</b><small>${N.sec.text}</small>`));
    const rows = el('div', 'needs'); box.appendChild(rows);
    rows.appendChild(el('div', 'nrow', `<span>Work</span><div class="progress"><i style="width:${Math.min(100, N.work / N.workNeed * 100)}%;background:#f06a2c"></i></div><b>${fmt(N.work)} / ${fmt(N.workNeed)} h</b>`));
    // research it takes (science comes from your stores, not the hold), then the materials, laid out as the chain
    for (const r of N.rows) if (r.k === 'science') needRow(rows, r.k, r.got, r.need);
    supplyChain(box, N);
    // the pace, in one line (it was two paragraphs)
    box.appendChild(el('p', `tip${N.why ? ' warn' : ''}`, N.why ? `${N.why}.` : `${fmt(N.rate)} crew-hours an hour${S.tech.crewrot ? '' : ' (half pace until Crew Rotation)'} · this section ${N.rate > 0 ? `in about ${fmtH(left / N.rate)}` : 'paused'} · the whole Ark ${N.rate > 0 ? `about ${fmtH(rest / N.rate)}` : ''} of play.`));
    crewControl(box);
    if (St.haulOpen()) haulCard(box);
  } else {
    // every section done: haul the last load for the crossing out to the depot cluster, then go
    box.appendChild(el('div', 'xsec', '<b>Ready for departure</b><small>Stock the depot cluster for the crossing: He-3 for the drive, propellant and the last sleepers. Tenders haul it out from the station depot, a bay at a time.</small>'));
    haulCard(box, true);
    if (S.ark.leaving) { box.appendChild(el('p', 'tip', 'The drive is lit. The Ark is leaving Terra orbit.')); return; }
    const go = btn('Launch the Exodus', 'big', () => { if (!St.arkCanDepart()) { sfx.no(); return; } closeModal(); leaveSol(startDeparture); });
    go.disabled = !St.arkCanDepart(); box.appendChild(go);
  }
  holdCard(box);
}
// how the materials reach the Ark, one line for each the section still takes: where they come from, the station hold
// they wait in (how full), and what goes into the Ark at the docks (how fast, at this pace). A player found the build's
// resource flow from station to Ark confusing: this lays the chain out left to right, with what is holding it up
const SRC = { metal: 'Shipyard runs · Supply Pods · freighters', he3: 'Supply Pods · Selene and Jovus freighters', fuel: 'Supply Pods · freighters, to the depot',
  sleepers: 'Colonist Transports from Terra to the Ark' };
function supplyChain(box, N) {
  const live = N.rows.filter(r => r.k !== 'science' && r.got < r.need);
  if (!live.length) return;
  const wrap = el('div', 'chain'); box.appendChild(wrap);
  wrap.appendChild(el('div', 'chain-h', '<span>Where it comes from</span><span>Station hold</span><span>Into the Ark</span>'));
  const lines = live.map(r => {
    const src = SRC[r.k] || (EXO[r.k] ? `${WORLDS[EXO[r.k].world].name} freighters` : '');
    const ln = el('div', 'chain-r', `<span class="src"><b style="color:${RES_COL[r.k] || (EXO[r.k] && EXO[r.k].color) || '#ece7dc'}">${RES_NAME[r.k] || (EXO[r.k] && EXO[r.k].name) || r.k}</b><small>${src}</small></span>`
      + '<span class="hold"><div class="progress"><i></i></div><small></small></span><span class="ark"><b></b><small></small></span>');
    wrap.appendChild(ln); return { r, ln };
  });
  // sleepers come up from Terra on Colonist Transports: a button straight to that launch
  if (live.some(r => r.k === 'sleepers')) { const sb = btn('Send sleepers from Terra', 'ghost', () => { G.S.pick = { payload: 'transport', dest: 'ark' }; setTab('launch'); }); const why = destBlock('transport', 'ark'); if (why) { sb.disabled = true; sb.innerHTML = `Send sleepers from Terra<small>${why}</small>`; } else sb.innerHTML = `Send sleepers from Terra<small>Colonist Transport to the Ark · ${St.stationSeats()} sleepers</small>`; box.appendChild(sb); }
  const tip = el('p', 'tip'); box.appendChild(tip);
  const fill = () => {
    const N2 = St.arkNeeds(); if (!N2) return;
    let short = null;
    for (const { r, ln } of lines) {
      const row = N2.rows.find(x => x.k === r.k) || r, cap = St.holdCap(r.k), hold = St.holdGet(r.k);
      const use = N2.rate > 0 && !N2.why ? N2.sec.need[r.k] / N2.workNeed * N2.rate : 0;
      const empty = hold < Math.max(1, use * 0.05) && row.got < row.need;
      if (empty && !short) short = r.k;
      ln.classList.toggle('dry', empty);
      ln.querySelector('.hold i').style.width = `${Math.min(100, hold / Math.max(1, cap) * 100)}%`;
      ln.querySelector('.hold small').textContent = `${fmt(hold)} / ${fmt(cap)}${use > 0 && hold >= 1 ? `\nlasts ${fmtH(hold / use)}` : ''}`;
      ln.querySelector('.ark b').textContent = `${fmt(row.got)} / ${fmt(row.need)}`;
      ln.querySelector('.ark small').textContent = row.got >= row.need ? 'all in' : empty ? 'waiting: hold empty' : use > 0 ? `${fmt(use)}/h going in` : 'paused';
    }
    tip.textContent = short ? `The ${(RES_NAME[short] || (EXO[short] && EXO[short].name) || short).toLowerCase()} in the hold has run out, so the crew waits. Bring more up and the work picks up again on its own.` : '';
    tip.hidden = !short;      // (only when something holds the build up: the standing explanation was more wall of text)
  };
  fill(); let at = 0; updaters.push(() => { const t = performance.now(); if (t - at > 1000) { at = t; fill(); } });
}
// the tenders hauling the departure load from the station depot to the Ark's depot cluster: a Haul button on each kind's
// row, the tenders out and when they're back, and (with Cargo Automation) Keep hauling
const HAUL_NAME = { he3: 'He-3', fuel: 'fuel', sleepers: 'sleepers' };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function haulCard(box, ready) {
  const S = G.S, T = ARK.haul.time;
  if (!ready) box.appendChild(el('div', 'xsec', '<b>Stock the depot cluster</b><small>The load for the crossing can go out now, while the last section goes up. Tenders haul it from the station depot to the Ark, a bay at a time.</small>'));
  const rows = el('div', 'needs'); box.appendChild(rows);
  const redo = () => { St.save(); invalidatePanel(); refreshPage(); };
  const go = el('div', 'row2'); go.style.gridTemplateColumns = '1fr 1fr 1fr';
  for (const r of St.arkDepartNeeds()) {
    const why = St.haulBlock(r.k), on = St.hauling(r.k);
    needRow(rows, r.k, r.got, r.need).appendChild(el('small', 'inhold', `hold ${fmt(r.hold)}${on >= 1 ? ` · ${fmt(on)} on the way` : ''}`));
    const b = btn(why === 'Aboard' ? `${HAUL_NAME[r.k]} aboard` : `Haul ${HAUL_NAME[r.k]}`, 'sm', () => { if (!St.startHaul(r.k)) { sfx.no(); return; } toast(`Tender away · ${fmt(S.ark.haul[S.ark.haul.length - 1].amt)} ${HAUL_NAME[r.k]} for the depot cluster`, 'good'); redo(); });
    b.disabled = !!why; if (why && why !== 'Aboard') b.title = why; go.appendChild(b);
  }
  box.appendChild(go);
  const n = St.tenders(), line = el('p', 'tip');
  const fill = () => { const H = S.ark.haul || [];
    line.textContent = `${n} tender${n > 1 ? 's' : ''}, one per Construction Dock` + (H.length ? ': ' + H.map(h => h.done ? `one on its way back (${mmss(T - h.t)})` : `${HAUL_NAME[h.k]} reaches the Ark in ${mmss(T / 2 - h.t)}`).join(' · ') : ', all at the station') + `. A run carries one bay's worth (a quarter of a load) and takes ${mmss(T)} there and back.`; };
  fill(); let at = 0; updaters.push(() => { const t = performance.now(); if (t - at > 1000) { at = t; fill(); } });
  box.appendChild(line);
  if (S.tech.autoroute) {
    const row = el('div', 'row2'); row.style.gridTemplateColumns = '1fr'; row.appendChild(btn(S.ark.autoHaul ? 'Keep hauling · on' : 'Keep hauling · off', S.ark.autoHaul ? '' : 'ghost', () => { S.ark.autoHaul = !S.ark.autoHaul; redo(); })); box.appendChild(row);
    box.appendChild(el('p', 'tip', 'Keep hauling: the tenders go out on their own whenever the hold has something the Ark still wants, even with the app closed.'));
  }
}
// crew at the Construction Docks (the rest staff the station's labs)
function crewControl(box) {
  const S = G.S, d = St.docks(); if (!d) return;
  const max = St.dockCrewMax(), cur = St.dockCrew(), row = el('div', 'nrow crew', `<span>Dock crew</span><b>${cur} of ${max}</b><small>${d} dock${d > 1 ? 's' : ''} · the rest staff the labs</small>`);
  const set = x => { S.ark.crew = Math.max(0, Math.min(max, x)); St.recalc(); St.save(); invalidatePanel(); refreshPage(); };
  const mi = btn('−', 'sm ghost', () => set(cur - 2)), pl = btn('+', 'sm ghost', () => set(cur + 2));
  mi.disabled = cur <= 0; pl.disabled = cur >= max; row.appendChild(mi); row.appendChild(pl); box.appendChild(row);
}
// the shipyard hold at Station Alpha: what is up there, out of how much, and where it comes from
function holdCard(box, live) {
  const S = G.S, wh = el('div', 'xwh'), st = St.homeStation(); box.appendChild(wh);
  const shut = k => (k === 'metal' || k === 'he3') && !St.shipyardOpen();      // (not taken in until a Construction Dock is aboard)
  const cell = (k, label, col) => { const cap = St.holdCap(k), got = St.holdGet(k), need = St.arkStillNeeds(k); return `<span class="xe${shut(k) ? ' off' : ''}"><i style="background:${col}"></i>${label} <b>${fmt(got)}</b><small>${shut(k) ? ' · goes to Terra for now' : `${cap === Infinity ? '' : ` / ${fmt(cap)}`}${need > 0 ? ` · Ark needs ${fmt(need)}` : ''}`}</small></span>`; };
  const fill = () => { wh.innerHTML = `<span class="k">Station hold${st ? '' : ' · no station yet'}</span>` + cell('metal', 'Metal', RES_COL.metal) + cell('he3', 'He-3', RES_COL.he3) + cell('fuel', 'Fuel', RES_COL.fuel) +
    EXO_ORDER.map(e => cell(e, EXO[e].name, EXO[e].color)).join('') + cell('sleepers', 'Sleepers', RES_COL.sleepers) +
    ((S.stats.rodeBack || 0) + (S.stats.rodeBackExo || 0) + (S.stats.rodeBackHe3 || 0) >= 1 ? `<span class="xe rb">Rode back for want of room <b>${[S.stats.rodeBack >= 1 ? `${fmt(S.stats.rodeBack)} metal` : '', S.stats.rodeBackHe3 >= 1 ? `${fmt(S.stats.rodeBackHe3)} He-3` : '', S.stats.rodeBackExo >= 1 ? `${fmt(S.stats.rodeBackExo)} exotics` : ''].filter(Boolean).join(' · ')}</b></span>` : '') +
    (st && !St.shipyardOpen() ? `<span class="xe note">Exotics come up here now. Metal and He-3 only once a Construction Dock is aboard (research the Exodus Initiative, then launch one): until then freighters take them on down to Terra's stores, the top bar.</span>` : '') +
    (st && EXO_ORDER.some(e => St.holdRoom(e) < 1) ? `<span class="xe warn">Vault full: ${EXO_ORDER.filter(e => St.holdRoom(e) < 1).map(e => EXO[e].name.toLowerCase()).join(', ')} now rides back. Dock an Exotics Vault for room.</span>` : ''); };
  fill(); if (live) { let at = 0; updaters.push(() => { const n = performance.now(); if (n - at > 1000) { at = n; fill(); } }); }
  if (live) return;
  const tips = [];
  if (!St.docks()) tips.push('Dock a Construction Dock at the station: freighters then unload metal and He-3 into the hold, and Colonist Transports from Terra bring sleepers for the Ark.');
  if (tips.length) box.appendChild(el('p', 'tip', tips.join(' ')));      // (the standing 'what lifts what' paragraph went: the chain above says where each comes from)
}
// departure is run by main (camera, the burn, the ending)
let departHook = null;
export function onDeparture(fn) { departHook = fn; }
function startDeparture() { if (departHook) departHook(); }
export function showEnding() {
  const S = G.S, pop = Math.floor(St.totalColonists());
  if (SYS === 'vesper') {
    // the end of both systems: Perpetua leaves Vesper. Sol's record comes along (carried over by the crossing)
    let sol = {}; try { sol = JSON.parse(localStorage.getItem('grimFrontier.solcarry' + Keys.SUFFIX) || '{}') || {}; } catch (e) { sol = {}; }
    modal('Perpetua', `${brand()}<p>Perpetua's engines burn blue past Halcyon's rings. Everyone you woke at Vesper rides inside her toward the next star, and behind her the worlds of Vesper keep their lights on.</p>
      <div class="stats" style="margin-top:12px">${stat('Launches here', S.stats.launches)}${stat('Launches at Sol', sol.launches || 0)}${stat('Colonies', St.bases().length)}${stat('People in the colonies', pop)}${stat('Research', `${TECH.filter(t => S.tech[t.id]).length} / ${TECH.length}`)}${stat('Missions flown', (S.stats.missions || 0) + (sol.missions || 0))}</div>
      <p class="tip">Thank you for playing Terminus.</p>`, [{ label: 'CLOSE', cls: 'ghost' }], { sticky: true });
    return;
  }
  modal('Exodus', `${brand()}<p>The Ark's fusion torch has burned out past the orbit of Jovus. Four hundred sleepers ride it toward another star, and the program that began with a sounding rocket on Terra goes with them.</p>
    <div class="stats" style="margin-top:12px">${stat('Launches', S.stats.launches)}${stat('Missions flown', S.stats.missions)}${stat('Colonies', St.bases().length)}${stat('People in the colonies', pop)}${stat('Research', `${TECH.filter(t => S.tech[t.id]).length} / ${TECH.length}`)}${stat('Cargo runs', (S.stats.runs || 0) + (S.stats.lifts || 0))}</div>
    <p class="tip">Your colonies carry on without you. The Ark is on its way to Vesper.</p>`, [{ label: 'FOLLOW THE ARK', fn: () => leaveSol(() => goVesper()) }], { sticky: true });
}
// screen 1: leaving Sol is one way. One clear warning, then the day-long crossing to Vesper
export function leaveSol(go) {
  if (SYS === 'vesper') { modal('Leaving Vesper', `<p>Perpetua lights her engines and leaves for the next star with everyone aboard her. Your colonies here keep their lights on.</p><p><b>There is no way back.</b></p>`,
    [{ label: 'NOT YET', cls: 'ghost' }, { label: 'LEAVE VESPER', fn: go }], { sticky: true }); return; }
  modal('Leaving Sol', `<p>The Ark leaves for Vesper with 400 sleepers, its six pieces and your flight record. The crossing takes <b>24 hours</b>, by the clock, with a few things to do on the way.</p><p><b>There is no way back.</b> Once you leave, Sol can't be opened or visited again. Your bases, research and stores stay behind.</p>`,
    [{ label: 'NOT YET', cls: 'ghost' }, { label: 'LEAVE SOL', fn: go }], { sticky: true });
}
// what carries over, then the crossing starts (24 hours by the clock); at its end Vesper opens: this same game, from its
// first launch, on Vesper's worlds. point 'arrival' skips the crossing (Developer)
export function goVesper(point) {
  if (globalThis.__noVesper) return;          // (tests that go on playing Sol after the Exodus)
  const S = G.S, carry = { launches: S.stats.launches, missions: S.stats.missions, colonies: St.bases().length, people: Math.floor(St.totalColonists()), research: TECH.filter(t => S.tech[t.id]).length };
  try {
    St.save(); G.noSave = true;
    localStorage.setItem(Keys.CROSS_KEY, JSON.stringify({ t0: Date.now(), dur: 24 * 3.6e6, carry }));
    if (point === 'arrival') { localStorage.setItem('grimFrontier.solcarry' + Keys.SUFFIX, JSON.stringify(carry)); localStorage.removeItem(Keys.CROSS_KEY); localStorage.removeItem(Keys.VES_KEY); Keys.setOpen('vesper'); }
    else Keys.setOpen('crossing');
    location.reload();
  } catch (e) { G.noSave = false; toast('Could not leave for Vesper: ' + e.message, 'bad'); }
}
// the Ark in orbit, tapped in the flight view
function arkPanel(v) {
  setPanel(`flight|ark|${v.id}|${G.S.ark.sec}|${G.S.ark.crew}|${Math.floor(Date.now() / 5000)}`, p => {
    head(p, 'The Ark', `${Math.round(St.arkProgress() * 100)}% built · ${St.arkBuilt()} of ${ARK.sections.length} sections`);
    exodusBuild(p);
    const row = el('div', 'row2');
    row.appendChild(btn('Fleet', 'ghost', openVessels));
    if (St.arkStillNeeds('metal') > 0) row.appendChild(btn('Send a Supply Pod', '', () => { G.S.pick = { dest: 'ark', payload: 'arkpod' }; setTab('launch'); }));
    p.appendChild(row);
  });
}

// ---------------------------------------------------------------- the Automated Launch Complex (base panel)
const routeLabel = r => r.kind === 'ark' ? 'Shipyard supply · lifts to the station hold' : `Colony run · ${WORLDS[r.world].name}`;
function routeCargo(r) { const c = r.cargo || {}; const p = []; if (c.metal >= 1) p.push(`${fmt(c.metal)} metal`); if (c.fuel >= 1) p.push(`${fmt(c.fuel)} t fuel`); if (c.he3 >= 0.05) p.push(`${fmt(c.he3)} He-3`); if (c.sleepers >= 1) p.push(`${fmt(c.sleepers)} sleepers`); for (const e of EXO_ORDER) if (c[e] >= 0.05) p.push(`${fmt(c[e])} ${EXO[e].name.toLowerCase()}`); return p.join(' · '); }
function routePhase(r) {
  if (!r.t1) return r.paused ? 'Paused' : r.waiting ? `Waiting · ${r.waiting}` : 'On the pad';
  const ph = St.runPhase(r), far = r.kind === 'ark' ? 'Station Alpha' : WORLDS[r.world].name;
  return ph.ph === 'liftoff' ? 'Lifting off' : ph.ph === 'outbound' ? `Climbing out to ${far}` : ph.ph === 'station' ? (r.kind === 'ark' ? 'Docked at the station, unloading into the hold' : `Loading at the ${far}`) : ph.ph === 'inbound' ? 'Coming home' : 'Landing';
}
function complexCard(p) {
  const S = G.S, L = S.complex.level;
  head(p, 'Launch Complex', L ? `Level ${L} · ${L} pad${L > 1 ? 's' : ''}` : 'Not built', () => { App.baseSel = -1; });
  p.appendChild(el('p', 'tip', 'An automated launch site down the coast. Each pad flies one standing route with a reusable lifter: shipyard supply runs lift metal, fuel and He-3 to the station hold for the Ark; colony runs fly out to a colony and bring its cargo yard home, exotic materials included.'));
  const up = St.complexUpCost();
  if (up) {
    const b = btn(`${L ? 'Add a pad' : 'Build the complex'}<small>${fmtCost(up)}</small>`, L ? 'ghost' : '', () => {
      if (!St.canAfford(up)) { sfx.no(); toast(why(up)); return; }
      St.pay(up); S.complex.level++; St.save(); sfx.build(); buzz(15); App.flash = { i: App.baseSel, t: performance.now() }; invalidatePanel();
    });
    p.appendChild(b); updaters.push(() => { b.disabled = !St.canAfford(up); });
  }
  if (!L) return;
  launchControl(p);
  p.appendChild(el('h4', 'sub', `Routes <span>${S.complex.routes.length} / ${L} pads in use</span>`));
  const rows = S.complex.routes.map(r => {
    const row = el('div', 'run frow', `<div><b>${r.name} · ${routeLabel(r)}</b><small class="ph"></small></div><span class="rt"></span><div class="progress"><i></i></div>`);
    const tg = btn(r.paused ? 'Resume' : 'Pause', 'sm ghost', () => { r.paused = !r.paused; r.waiting = null; St.save(); sfx.click(); invalidatePanel(); });
    const rm = btn('Retire', 'sm ghost', () => { if (r.t1) { toast('Wait until it lands'); sfx.no(); return; } S.complex.routes = S.complex.routes.filter(x => x !== r); St.save(); invalidatePanel(); });
    row.appendChild(tg); row.appendChild(rm); p.appendChild(row);
    return { r, row };
  });
  if (S.complex.routes.length < L) {
    p.appendChild(el('h4', 'sub', 'New route'));
    const grid = el('div', 'chips local'); p.appendChild(grid);
    const opts = [['ark', null, 'Shipyard supply', St.arkOpen() ? 'lifts metal, fuel and He-3 to the station hold' : 'needs the Exodus Initiative']];
    for (const w of ['selene', 'rubra', 'ignis', 'jovus', 'aurelia']) if (St.worldBase(w)) opts.push(['fetch', w, `Run to ${BODIES[w].name}`, `${fmtT(FREIGHT.time[w] * COMPLEX.fetchTime * (S.tech.complex2 ? 0.65 : 1))} round trip`]);
    for (const [kind, w, label, sub] of opts) {
      const ok = kind !== 'ark' || St.arkOpen();
      const b = btn(`${label}<small>${sub}</small>`, 'chip' + (ok ? '' : ' ghost'), () => { if (!ok) { sfx.no(); return; } St.addRoute(kind, w); St.tickComplex(); St.save(); sfx.build(); invalidatePanel(); });
      b.disabled = !ok; grid.appendChild(b);
    }
  }
  updaters.push(() => {
    const now = Date.now();
    for (const { r, row } of rows) {
      const ph = St.runPhase(r, now), c = routeCargo(r);
      row.querySelector('.ph').textContent = routePhase(r) + (c ? ' · ' + c : r.runs ? ` · ${r.runs} run${r.runs > 1 ? 's' : ''}` : '');
      row.querySelector('.rt').textContent = r.t1 ? fmtT(Math.max(0, (r.t1 - now) / 1000)) : '';
      row.querySelector('.progress i').style.width = r.t1 ? `${Math.min(100, ph.e / ph.D * 100)}%` : '0%';
    }
  });
}
// launch control: one switch that holds every automated launch (lifters and freighters on standing routes; a run
// already under way finishes), and each freighter's own standing route, all in one place
function launchControl(p) {
  const S = G.S;
  const hold = btn(S.holdLaunches ? 'Launches held · tap to resume<small>no lifter or freighter takes off by itself</small>' : 'Hold all launches<small>lifters and freighters stay on the ground until you resume</small>', S.holdLaunches ? 'on' : 'ghost', () => {
    S.holdLaunches = !S.holdLaunches; for (const x of [...S.freighters, ...S.complex.routes]) { x.waiting = null; x.tryAt = 0; }
    St.tickFreight(); St.tickComplex(); St.save(); sfx.click(); toast(S.holdLaunches ? 'Automated launches held' : 'Automated launches resumed'); invalidatePanel();
  });
  p.appendChild(hold);
  if (!S.freighters.length) return;
  p.appendChild(el('h4', 'sub', `Freighters <span>${S.tech.autoroute ? 'a standing route flies when its yard is full' : ''}</span>`));
  for (const f of S.freighters) {
    const row = el('div', 'run frow', `<div><b>${f.name} · ${BODIES[f.world].name}</b><small class="ph">${f.t1 ? 'Under way' : f.waiting ? 'Waiting · ' + f.waiting : 'On the pad'}</small></div>`);
    if (!f.t1) row.appendChild(btn('Fly now', 'sm', () => { if (!St.startRun(f)) { sfx.no(); toast(St.runBlock(f) || 'Not now'); return; } St.save(); sfx.build(); toast(`${f.name} is loading cargo`, 'good'); invalidatePanel(); }));
    if (S.tech.autoroute) row.appendChild(btn(f.auto ? 'Standing route: on' : 'Standing route: off', 'sm ghost' + (f.auto ? ' on' : ''), () => { f.auto = !f.auto; f.waiting = null; St.save(); sfx.click(); St.tickFreight(); invalidatePanel(); }));
    p.appendChild(row);
  }
}
export function complexEvent(e, r, x, y) {
  if (document.hidden) return;
  if (e === 'ark') { const p = []; if (x >= 1) p.push(`${fmt(x)} metal`); if (y && y.fuel >= 1) p.push(`${fmt(y.fuel)} t fuel`); if (y && y.he3 >= 1) p.push(`${fmt(y.he3)} He-3`); if (p.length) toast(`${r.name} unloaded at the station hold · ${p.join(' · ')}`, 'good'); }
  else if (e === 'home') { const c = routeCargo({ cargo: x }); toast(`${r.name} landed at the complex${c ? ' · ' + c : ' · the yard was empty'}`, 'good'); }
  sfx.arrive && sfx.arrive();
  invalidatePanel();
}

function renderGoals(page) {
  const S = G.S;
  page.innerHTML = '';
  const nDone = St.goalsDoneCount();
  page.appendChild(el('div', 'pg-grab'));
  page.appendChild(el('div', 'pg-head', `<h2>Missions</h2><span>${nDone} / ${St.GOALS.length}</span>`));
  // the next thing to do comes first; the long goal sits under it until the Ark is being built, then it leads
  const arkFirst = St.arkOpen() && !S.ark.departed;
  if (arkFirst) exodusCard(page);
  // the suggested one first, then the other open ones (any can be done in any order: each counts as soon as it's
  // achieved), then the last few done
  page.appendChild(el('div', 'progress', `<i style="width:${nDone / St.GOALS.length * 100}%"></i>`));
  const row = (g, i, st) => {
    const p = st !== 'done' && g.p ? g.p() : null;
    page.appendChild(el('div', 'goal ' + st, `<span class="gi">${st === 'done' ? '✓' : String(i + 1).padStart(2, '0')}</span><div><b>${g.text}</b>
      <small>${st === 'cur' ? 'Suggested · ' : ''}${st !== 'done' && g.hint ? g.hint + ' · ' : ''}${fmtCost(g.reward)}</small>${p ? `<div class="mini"><i style="width:${p[0] / p[1] * 100}%"></i></div>` : ''}</div>`));
  };
  const open = St.GOALS.map((g, i) => [g, i]).filter(([g]) => !St.goalDone(g));
  page.appendChild(el('h3', '', 'Open missions'));
  open.slice(0, 7).forEach(([g, i], k) => row(g, i, k === 0 ? 'cur' : 'todo'));
  if (open.length > 7) page.appendChild(el('p', 'tip', `+${open.length - 7} more after these`));
  const done = St.GOALS.map((g, i) => [g, i]).filter(([g]) => St.goalDone(g));
  if (done.length) { page.appendChild(el('h3', '', 'Done')); done.slice(-3).reverse().forEach(([g, i]) => row(g, i, 'done')); }
  if (!arkFirst) exodusCard(page);
  page.appendChild(el('h3', '', 'Program'));
  const vs = S.vessels;
  page.appendChild(el('div', 'stats', stat('Launches', S.stats.launches) + stat('Missions flown', S.stats.missions) +
    stat('Satellites', vs.filter(v => v.kind === 'sat').length) + stat('Worlds reached', St.worldsWithSats()) +
    stat('Station modules', St.stations().reduce((n, s) => n + s.station.modules.length, 0)) + stat('Colonies', St.bases().length ? `${St.bases().length} · ${Math.floor(St.bases().reduce((n, b) => n + St.colonyPop(b), 0))} people` : '—') +
    stat('Research', `${TECH.filter(t => S.tech[t.id]).length} / ${TECH.length}`) + stat('Comm network', `${G.R.comms} / 10`)));
}

// ---------------------------------------------------------------- menu, help, welcome
export const MARK = `<svg class="mark" viewBox="8 26 84 52" aria-hidden="true"><g transform="rotate(-20 50 52)"><path d="M12 52 A38 11 0 0 1 88 52" fill="none" stroke="#f06a2c" stroke-width="4" opacity="0.55"/></g><circle cx="50" cy="52" r="24" fill="#2a2c30"/><path d="M50 28 A24 24 0 0 0 50 76 A12 24 0 0 1 50 28 Z" fill="#ece7dc"/><g transform="rotate(-20 50 52)"><path d="M12 52 A38 11 0 0 0 88 52" fill="none" stroke="#f06a2c" stroke-width="4"/><circle cx="81.1" cy="58.3" r="4.4" fill="#f06a2c" stroke="#0d0e10" stroke-width="1.6"/></g></svg>`;
const brand = () => `<div class="brand">${MARK}<div><b>TERMINUS</b><small>Space program · est. Terra</small></div></div>`;
export function openMenu() {
  const S = G.S, wrap = el('div');
  wrap.insertAdjacentHTML('beforeend', brand());
  const row = (label, get, set) => {
    const r = el('div', 'mrow', `<span>${label}</span>`);
    const t = el('button', 'toggle' + (get() ? ' on' : ''), get() ? 'ON' : 'OFF');
    t.addEventListener('click', () => { set(!get()); t.className = 'toggle' + (get() ? ' on' : ''); t.textContent = get() ? 'ON' : 'OFF'; St.save(); });
    r.appendChild(t); wrap.appendChild(r);
  };
  row('Sound', () => S.settings.sound, x => { S.settings.sound = x; audio.enabled = x; music(S.settings.music && x); });
  row('Music', () => S.settings.music, x => { S.settings.music = x; initAudio(); music(x && S.settings.sound); });
  row('Vibration', () => S.settings.haptics, x => { S.settings.haptics = x; });
  row('Battery saver', () => !!S.settings.saver, x => { S.settings.saver = x; S.settings.saverAuto = false; window.dispatchEvent(new Event('resize')); toast(x ? 'Battery saver: fewer frames and pixels, a cooler phone' : 'Battery saver off'); });
  row('Report button', () => S.settings.reportBtn !== false, x => { S.settings.reportBtn = x; $('btn-report').hidden = !x; });
  row('Developer mode', () => S.dev, x => { S.dev = x; document.body.classList.toggle('dev', x); toast(x ? 'Developer mode: everything is free' : 'Developer mode off'); refreshPage(); invalidatePanel(); });
  { const f = el('div', 'row2'); f.appendChild(btn('Save to a file', 'ghost', () => { St.save(); Keys.exportFile(); })); f.appendChild(btn('Load a file', 'ghost', () => Keys.importFile(go => modal('Load this save?', 'It replaces the game on this device.', [{ label: 'Cancel', cls: 'ghost' }, { label: 'Load', fn: () => { G.noSave = true; go(); } }]), m => toast(m)))); wrap.appendChild(f); }
  if (S.dev && St.arkOpen() && !S.ark.departed) {
    // jump the Ark on, to test the later game: finish the section at the docks, or fill the station hold
    wrap.appendChild(el('h4', 'sub', `The Ark <span>${St.arkBuilt()} of ${ARK.sections.length} sections built</span>`));
    const r = el('div', 'row2');
    const fin = btn('Finish this section', 'ghost sm', () => { const sec = St.devFinishSection(); if (sec) { St.recalc(); St.save(); toast(`Developer: ${sec.name.toLowerCase()} finished`); closeModal(); refreshPage(); invalidatePanel(); } });
    fin.disabled = !St.arkSection(); r.appendChild(fin);
    r.appendChild(btn('Fill the station hold', 'ghost sm', () => { St.devFillHold(); St.save(); toast('Developer: station hold filled'); refreshPage(); invalidatePanel(); }));
    wrap.appendChild(r);
  }
  if (S.dev && SYS === 'sol') {
    wrap.appendChild(el('h4', 'sub', 'Go to Vesper <span>Sol is left behind</span>'));
    const r = el('div', 'row2'); r.style.gridTemplateColumns = '1fr 1fr';
    for (const [id, label] of [['trip', 'The crossing'], ['arrival', 'Arrive at Vesper']]) r.appendChild(btn(label, 'ghost sm', () => modal('Go to Vesper?', 'Sol is left behind for good: there is no way back.', [{ label: 'Cancel', cls: 'ghost' }, { label: 'GO', fn: () => goVesper(id) }])));
    wrap.appendChild(r);
  }
  wrap.appendChild(el('p', 'tip', `Terminus ${VERSION} · saved on this device, with three daily copies`));
  modal('Menu', wrap, [
    { label: 'How it works', cls: 'ghost', fn: showHelp },
    { label: 'Reports', cls: 'ghost', fn: Report.openReports },
    { label: 'Send play log', cls: 'ghost', fn: () => PL.send(false, toast) },
    { label: 'Resume' },
    { label: 'Reset progress', cls: 'danger', fn: () => modal('Reset everything?', 'This deletes your base, fleet and research and starts over. It can\'t be undone.', [
      { label: 'Cancel', cls: 'ghost' },
      { label: 'Reset', cls: 'danger', fn: () => St.resetAll() },
    ]) },
  ]);
}
export function showHelp() {
  modal('How it works', `<ol class="help">
    <li><b>Base.</b> Mines and fuel plants produce resources, even while you're away. Science comes from your satellites; Tracking Stations multiply it. Each plot is zoned for one kind of building.</li>
    <li><b>Observatory.</b> Start a survey and come back later: new plots, production boosts and finds on other worlds.</li>
    <li><b>Launch.</b> Pick a payload and a destination. The right rocket is chosen for you.</li>
    <li><b>Flight.</b> Roll a rocket out from the Launch tab, then press LAUNCH on the pad. Until you research the Flight Computer you give the go for every big step with the orange button: STAGE, orbit insertion, raising the orbit, the transfer burn, deploying and deorbiting the spent stage. Once a rocket reaches orbit the pad is free for the next launch.</li>
    <li><b>Spent stages.</b> They deorbit after delivering. On Terra the wreck comes down downrange and stays there as a wreck site (marked on the map). A Salvage Yard's crews truck it back as metal; with no wrecks out there the yard is idle. With Stage Recovery, stages land for reuse instead. Elsewhere, your satellites study the impact.</li>
    <li><b>Space.</b> Satellites earn science, comm satellites boost the base, and stations host labs. Satellites at the same world overlap, so spread out.</li>
    <li><b>Colonies.</b> Each world gets one base that grows module by module. Once a base reaches Colony size it is self-sufficient: it makes 20% more and can build modules on site, without a launch. Colonists move in over time, up to the room your habitats give them; a bigger colony makes more. Outposts become settlements, colonies and cities.</li>
    <li><b>Helium-3.</b> Terra runs out of road: the top research and upgrades need He-3, which only comes from Selene and beyond. Scout a world with a satellite before you found a base there.</li>
    <li><b>Supply lines.</b> A Fuel Depot at your station tops up every rocket bound beyond Terra orbit. With Lunar Logistics each colony stockpiles its surplus in a cargo yard, and a Cargo Freighter based there hauls it up to the station: extra metal and He-3, and colony fuel for the depot. Runs take real time; with Cargo Automation they keep flying while you're away.</li>
        <li><b>Research.</b> Programs open new rockets and worlds; upgrades multiply production.</li>
  </ol>`, [{ label: 'Got it' }]);
}
export function showWelcome() {
  // (Vesper: the same start, on a new world, after the crossing)
  if (SYS === 'vesper') { modal('Vesper', `${brand()}The Ark is home. Its sleepers wake under glass on <b>Solace</b>, a cold world of dunes and deep ice, with four more worlds and a ringed giant to fill.<br><br>
    It starts again from the beginning: a launch pad, a few domes and a sounding rocket. Glass does what metal did at Sol; the rest you'll know. At the end waits <b>Perpetua</b>, the next ship.<br><br>
    Start with a <b>sounding rocket</b> from the Launch tab.`, [{ label: 'Begin' }]); return; }
  modal('Welcome', `${brand()}A young space program on <b>Terra</b>, and a whole solar system to fill.<br><br>
    Build up the base, launch satellites and stations, settle the moon, and push out to the planets. Terra can only take you so far; the fuel of the future is out there. Every launch is automatic. Your job is to decide what flies next.<br><br>
    Start with a <b>sounding rocket</b> from the Launch tab.`, [{ label: 'Begin' }]);
}

// refresh an open page only when something the player can act on has changed
let lastSig = '';
function pageSig() {
  const S = G.S, t = App.tab;
  let sig = t + '|' + (St.flying() ? St.flying().id : '') + '|' + S.goal + '|' + St.goalsDoneCount();
  if (t === 'launch') {
    const rk = St.rocketFor(S.pick.payload, S.pick.dest);
    sig += '|' + (rk ? St.canAfford(St.launchCost(rk, S.pick.payload, S.pick.dest)) : '') + '|' + St.canAfford(St.launchCost('sounding', null)) + '|' + Math.floor(Date.now() / 15000);
  }
  if (t === 'goals') sig += '|' + S.ark.sec + '|' + S.ark.crew + '|' + Math.floor(Date.now() / 4000);
  if (t === 'tech') sig += '|' + TECH.map(x => St.canAfford(St.techCost(x)) ? 1 : 0).join('') + '|' + Math.floor(Date.now() / 10000);
  return sig;
}
// the climbing rocket's time to orbit, kept up to date on the Launch page without redrawing the page
function padEta() {
  const f = St.flying(), s = f && St.climbLeft(f);
  if (s == null) return '';
  const real = s / Math.max(1, App.rate || 1);
  return real < 60 ? ` · about ${Math.max(1, Math.round(real / 5) * 5)} s` : ` · about ${Math.round(real / 60)} min`;
}
export function pageTick() {
  if ($('page').hidden) { lastSig = ''; return; }
  if (App.tab === 'launch') { const t = padEta(); for (const e of document.querySelectorAll('#page .pad-eta')) if (e.textContent !== t) e.textContent = t; }
  const sig = pageSig();
  if (sig !== lastSig) { lastSig = sig; refreshPage(); }
}

// ---------------------------------------------------------------- swipe the Missions page down to put it away
// (it opens from a tap on the mission bar, easily made by accident): a drag down from its top, at the top of the
// page, slides it away and goes back to where you were
{
  const page = $('page');
  let drag = null;
  page.addEventListener('pointerdown', e => {
    if (App.tab !== 'goals' || e.button > 0 || page.scrollTop > 0) return;
    if (!e.target.closest('.pg-grab, .pg-head') || e.target.closest('button, a')) return;
    drag = { id: e.pointerId, y0: e.clientY, t0: performance.now(), dy: 0 };
  });
  page.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dy = Math.max(0, e.clientY - drag.y0);
    if (drag.dy > 6) { App.drawPage = true; page.style.transition = 'none'; page.style.transform = `translateY(${drag.dy}px)`; page.style.opacity = String(Math.max(0.3, 1 - drag.dy / 400)); }
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    const fast = d.dy > 40 && d.dy / Math.max(1, performance.now() - d.t0) > 0.6;
    const back = () => { page.style.transition = ''; page.style.transform = ''; page.style.opacity = ''; App.drawPage = false; };
    if (d.dy > 90 || fast) { page.style.transition = 'transform .16s ease-in, opacity .16s'; page.style.transform = 'translateY(40%)'; page.style.opacity = '0'; setTimeout(() => { back(); setTab(App.goalsFrom && App.goalsFrom !== 'goals' ? App.goalsFrom : 'base'); sfx.click(); }, 160); }
    else if (d.dy > 6) { page.style.transition = 'transform .18s ease-out, opacity .18s'; page.style.transform = ''; page.style.opacity = ''; setTimeout(back, 200); }
  };
  page.addEventListener('pointerup', end); page.addEventListener('pointercancel', end);
}
// ---------------------------------------------------------------- swipe a pop-up sheet down to close it
// from its title area (or the dimmed screen above it): the sheet follows the finger and closes past ~90 px or on a
// quick flick; less than that springs back. A sheet you must answer (sticky) doesn't move.
{
  const m = $('modal'), box = m.querySelector('.mbox');
  let drag = null;
  m.addEventListener('pointerdown', e => {
    if (m.dataset.sticky || e.button > 0) return;
    // (the grab strip and the title take the touch themselves - touch-action: none - so the browser doesn't turn the
    // drag into a scroll of the sheet and cancel it)
    const onTop = e.target === m || ((e.target.classList.contains('grab') || e.target.id === 'modal-title') && box.scrollTop <= 0);
    if (!onTop || e.target.closest('button, input, textarea, select, a')) return;
    drag = { id: e.pointerId, y0: e.clientY, t0: performance.now(), dy: 0 };
  });
  m.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dy = Math.max(0, e.clientY - drag.y0);
    if (drag.dy > 6) { box.style.transition = 'none'; box.style.transform = `translateY(${drag.dy}px)`; }
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    const fast = d.dy > 40 && d.dy / Math.max(1, performance.now() - d.t0) > 0.6;
    if (d.dy > 90 || fast) { box.style.transition = 'transform .16s ease-in'; box.style.transform = 'translateY(100%)'; setTimeout(() => { closeModal(); box.style.transition = ''; box.style.transform = ''; }, 160); }
    else if (d.dy > 6) { box.style.transition = 'transform .18s ease-out'; box.style.transform = ''; setTimeout(() => { box.style.transition = ''; }, 200); }
  };
  m.addEventListener('pointerup', end); m.addEventListener('pointercancel', end);
}
// (the Fleet button's width is measured for the name chip beside it: again once the fonts have loaded)
if (typeof document !== 'undefined' && document.fonts) document.fonts.ready.then(() => { const hr = document.querySelector('#hud .hrow'); if (hr) delete hr.dataset.fw; });
