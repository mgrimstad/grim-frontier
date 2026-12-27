// Vesper's screens, in Sol's shell: the same top bar, mission bar, tabs, panel, pages, sheets and buttons
// (claude/vesper-screens.md). Vesper changes what is in them, not how they look.
import * as D from './vdata.js';
import * as S from './vsim.js';
import { modal, closeModal, toast, MARK } from '../ui.js';
import { sfx, initAudio } from '../audio.js';
import * as Keys from '../keys.js';
import { VERSION } from '../data.js';
import * as Report from '../report.js';
import * as PL from '../playlog.js';
export const U = { V: null, tab: 'base', sel: null, place: null, chip: 'vesper', save: () => {}, redraw: 0, hint: null };
const $ = id => document.getElementById(id);
export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
export function btn(label, cls, fn) { const b = el('button', 'btn ' + (cls || ''), label); b.addEventListener('click', e => { const t = performance.now(); if (b._t && t - b._t < 250) return; b._t = t; initAudio(); fn && fn(e); }); return b; }
const { fmtN: N, fmtMin: Tm } = S;
const H = 3.6e6;
export const buzz = ms => { try { if (U.V.settings.haptics && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
const costText = c => [c.glass ? `${N(c.glass)} glass` : '', c.ring ? `${N(c.ring)} ring metal` : '', c.fuel ? `${N(c.fuel)} star fuel` : ''].filter(Boolean).join(' · ') || 'free';
// a button that does something, or says why not (greyed, with the reason as its second line; tapping says it again)
function act(label, why, cost, fn, cls = '', go) {
  if (why) cls = cls.replace('big', 'ghost');
  const b = btn(`${label}<small>${why ? (why === 'MAX' ? 'MAX LEVEL' : why) : costText(cost || {})}</small>`, cls + (why ? ' why' : ''), () => {
    if (why) { sfx.no && sfx.no(); toast(why === 'MAX' ? 'At its highest level' : why[0].toUpperCase() + why.slice(1)); if (go) go(); return; }
    if (fn() !== false) { try { Report.log('act', `${label.replace(/<[^>]+>/g, '')} · ${costText(cost || {})}`); } catch (e) {} sfx.build && sfx.build(); buzz(15); U.save(); refresh(true); }
  });
  if (why) b.classList.add('off');
  return b;
}
// ---------------------------------------------------------------- the shell
export function setupShell() {
  $('top').querySelectorAll('.res').forEach(e => e.remove());
  const slot = (id, k) => `<div class="res" id="${id}"><div class="k">${k}</div><div class="t"><b class="v">0</b><small class="cap"></small></div><div class="rate"></div></div>`;
  $('top').insertAdjacentHTML('afterbegin', slot('v-glass', 'Glass') + slot('v-sci', 'Science') + slot('v-ppl', 'People') + slot('v-pw', 'Power'));
  $('top2').hidden = false;
  $('top2').innerHTML = ['food', 'water', 'ring', 'fuel', 'perp'].map(k => `<button class="r2" id="v2-${k}"${k === 'food' || k === 'water' ? '' : ' hidden'}><i style="background:${D.COLORS[k] || '#ee6a2c'}"></i><span>${{ food: 'Food', water: 'Water', ring: 'Ring', fuel: 'Fuel', perp: 'Perpetua' }[k]}</span><b></b></button>`).join('');
  for (const [id, k] of [['v-glass', 'glass'], ['v-sci', 'science'], ['v-ppl', 'people'], ['v-pw', 'power'], ['v2-food', 'food'], ['v2-water', 'water'], ['v2-ring', 'ring'], ['v2-fuel', 'fuel']]) $(id).addEventListener('click', () => ledger(k));
  $('v2-perp').addEventListener('click', () => setTab('goals'));
  const tb = document.querySelector('#tabs button[data-tab="base"]'); tb.lastChild.textContent = 'City';
  document.querySelectorAll('#tabs button').forEach(b => { const n = b.cloneNode(true); b.replaceWith(n); n.addEventListener('click', () => { sfx.click && sfx.click(); setTab(n.dataset.tab); }); });
  { const f = $('fleetbtn'), n = f.cloneNode(true); f.replaceWith(n); n.addEventListener('click', () => { sfx.click && sfx.click(); openFleet(); }); }
  { const m = $('btn-menu'), n = m.cloneNode(true); m.replaceWith(n); n.addEventListener('click', () => { sfx.click && sfx.click(); openMenu(); }); }
  { const r = $('btn-report'), n = r.cloneNode(true); r.replaceWith(n); n.addEventListener('click', () => { sfx.click && sfx.click(); Report.openReport(); }); n.hidden = U.V.settings.reportBtn === false; }
  $('goalbar').addEventListener('click', () => setTab('goals'));
  $('hud').hidden = true;
  if (!document.getElementById('vesper-css')) document.head.insertAdjacentHTML('beforeend', `<style id="vesper-css">
    .btn.why{opacity:.62} .btn.why small{color:#f0b89a;opacity:1} .pips{display:inline-flex;gap:3px;margin-left:6px;vertical-align:middle} .pips i{width:7px;height:7px;border:1px solid rgba(236,231,220,.45);display:inline-block} .pips i.on{background:#ece7dc;border-color:#ece7dc}
    .vrow2{display:flex;gap:10px;align-items:center;border-top:1px solid var(--line);padding:10px 0} .vrow2>div{flex:1;min-width:0} .vrow2 b{font-size:14px;font-weight:500} .vrow2 small{display:block;color:var(--dim);font-size:12px;line-height:1.35;margin-top:2px} .vrow2 .btn{width:118px;flex:none;min-height:40px;font-size:12px}
    .need{display:flex;gap:8px;align-items:center;padding:7px 0;border-top:1px solid var(--line);font-size:13px} .need i{width:14px;height:14px;border:1px solid rgba(236,231,220,.4);flex:none} .need.ok i{background:#7fb06a;border-color:#7fb06a} .need span{flex:1} .need .btn{width:auto;min-height:30px;padding:0 10px;font-size:11px}
    .bar4{display:grid;grid-template-columns:70px 1fr 64px;gap:6px 10px;align-items:center;font-size:12px;margin:4px 0} .bar4 .progress{margin:0}
    .trip{padding-top:4px} .hintline{position:absolute;left:12px;right:12px;bottom:10px;background:rgba(13,14,16,.88);border:1px solid rgba(240,106,44,.6);padding:8px 10px;font-size:12.5px;line-height:1.4;z-index:4;pointer-events:auto} .hintline b{color:#f06a2c;font-weight:600}
  </style>`);
}
export function setTab(t) {
  U.tab = t; try { Report.log('tab', t); } catch (e) {}
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === t);
  const page = $('page');
  if (t === 'launch' || t === 'tech' || t === 'goals') { page.hidden = false; renderPage(true); } else page.hidden = true;
  $('fleetbtn').hidden = t !== 'flight' && t !== 'base';
  document.body.classList.toggle('tab-base', t === 'base'); document.body.classList.toggle('tab-page', !page.hidden);
  panelKey = ''; refresh(true);
}
let panelKey = '', pageKey = '', ups = [];
export function refresh(force) { if (force) { panelKey = ''; pageKey = ''; } renderPanel(); if (!$('page').hidden) renderPage(); }
function setPanel(key, build) {
  if (key === panelKey) { for (const u of ups) u(); return; }
  const p = $('panel'), keep = panelKey.split('|')[0] === key.split('|')[0] ? p.scrollTop : 0; panelKey = key; ups = [];
  p.innerHTML = ''; build(p); p.scrollTop = keep; for (const u of ups) u();
}
const head = (p, title, sub, onClose) => { const h = el('div', 'phead', `<h3>${title}</h3>${sub ? `<span class="k">${sub}</span>` : ''}`); if (onClose) { const x = el('button', 'x', '✕'); x.addEventListener('click', () => { sfx.click && sfx.click(); onClose(); }); h.appendChild(x); } p.appendChild(h); };
const tip = (p, t, cls = '') => p.appendChild(el('p', 'tip ' + cls, t));
const pips = (n, of = 5) => `<span class="pips">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const prog = (u, col = '#f06a2c') => `<div class="progress"><i style="width:${Math.round(Math.min(1, Math.max(0, u)) * 100)}%;background:${col}"></i></div>`;
// ---------------------------------------------------------------- top bar and mission bar
const shown = { glass: 0, science: 0 };
export function tickTop() {
  const V = U.V; if (!V.arrived) return;
  const r = S.rates(V), g = S.growthPerHour(V), blk = S.growthBlock(V);
  for (const k of ['glass', 'science']) shown[k] += (V.res[k] - shown[k]) * 0.25;
  const set = (id, v, sub, cls) => { const e = $(id); if (!e) return; e.querySelector('.v').textContent = v; e.querySelector('.rate').textContent = sub; e.classList.toggle('low', !!cls); };
  set('v-glass', N(shown.glass), `+${N(r.glass)}/h`);
  set('v-sci', N(shown.science), `+${N(r.science)}/h`);
  set('v-ppl', N(V.awake), blk && g === 0 ? (blk === 'sleepers' ? 'bring sleepers' : `no ${blk}`) : `+${g >= 10 ? N(g) : g.toFixed(1)}/h`, blk && g === 0 && blk !== 'sleepers');
  set('v-pw', `${Math.round(r.power.make)}`, r.power.pw >= 1 ? 'balanced' : `${Math.round(r.power.pw * 100)}% output`, r.power.pw < 1);
  const r2 = (k, v, low, show = true) => { const e = $('v2-' + k); e.hidden = !show; e.querySelector('b').textContent = v; e.classList.toggle('low', !!low); e.querySelector('b').style.color = low ? '#e0523a' : ''; };
  r2('food', N(r.food), r.food < V.awake); r2('water', N(r.water), r.water < V.awake);
  r2('ring', N(V.res.ring), false, (V.stats.ringMade || 0) > 0); r2('fuel', N(V.res.fuel), false, (V.stats.fuelMade || 0) > 0);
  r2('perp', `${Math.round(perpPct(V) * 100)}%`, false, V.dock >= 4);
  // the mission bar: the suggested one
  const m = S.missionsShown(V)[0], gb = $('goalbar');
  if (m) { const rw = S.missionReward(V, m[0]), p = S.missionProgress(V, m[0]); gb.querySelector('.gt').textContent = m[2]; gb.querySelector('.gr').textContent = rw.glass ? `+${N(rw.glass)} glass` : `+${N(rw.science)} science`; gb.querySelector('.gp i').style.width = `${Math.round((p || 0) * 100)}%`; }
  // dots on tabs: a free pad with something to pay for, research to buy, something on the map waiting for a tap
  const dot = (t, on) => { const b = document.querySelector(`#tabs button[data-tab="${t}"]`); if (b) b.classList.toggle('dot', !!on); };
  dot('launch', S.padFree(V) && S.launchList(V).some(x => !x.why && x.key !== 'hauler' && x.key !== 'inside'));
  dot('tech', D.RESEARCH.some(q => !V.tech[q.id] && !S.resWhy(V, q) && V.res.science >= S.resPrice(V, q)) || S.founded(V).some(w => V.worlds[w].wr < 6 && V.res.science >= S.worldResPrice(V, w)));
  dot('flight', S.founded(V).some(w => !S.proofWhy(V, w)) || (S.fx(V).exp && !V.exp.cur && S.expList(V).some(e => !S.expWhy(V, e.i))) || (!V.cord && S.cordNeeds(V).every(n => n.ok)) || (S.cordDone(V) && !V.left));
  const fb = $('fleetbtn'), wait = V.haulers.filter(h => h.waiting).length, home = V.flights.length;
  $('fleetn').textContent = wait ? `${wait} WAITING` : home ? `${home} UP` : ''; $('fleetn').className = wait ? 'wait' : ''; fb.classList.toggle('waiting', !!wait);
}
export const perpPct = V => (D.PERPETUA.slice(0, V.stage).reduce((n, p) => n + p.parts, 0) + V.parts) / D.PERPETUA.reduce((n, p) => n + p.parts, 0);
function ledger(k) {
  const V = U.V, r = S.rates(V), w = el('div');
  const row = (a, b) => w.appendChild(el('div', 'lrow2', `<span>${a}</span><b>${b}</b>`));
  if (k === 'glass') { row('In store', N(V.res.glass)); row('Glassworks', `${N(r.glassSolace)} an hour`); if (V.worlds.fornax) row('Fornax, by Hauler', `${N(r.glassFornax)} an hour`); row('Needed by', 'buildings, launches, Perpetua'); }
  if (k === 'science') { row('In store', N(V.res.science)); row('Scouts', `${V.scouts} in orbit, ${N(r.science)} an hour`); if (V.exp.cur) row('Expedition', 'one Scout is out'); row('Needed by', 'research'); }
  if (k === 'people') { row('Awake', N(V.awake)); row('Homes', N(S.homes(V))); row('Food for', N(r.food)); row('Water for', N(r.water)); row('Sleepers still aboard the Ark', N(D.START.sleepers - V.down)); row('Growth', `${S.growthPerHour(V).toFixed(1)} an hour`); }
  if (k === 'power') { row('Made', Math.round(r.power.make)); row('Used', Math.round(r.power.use)); row('Hearth', `${V.L.hearth} level${V.L.hearth === 1 ? '' : 's'}, 8 each`); row('Sun mirrors', `${V.mirrors}, +3% each`); if (r.power.pw < 1) w.appendChild(el('p', 'tip warn', 'Short of power, the Glassworks, Grow Dome and Cisterns slow down together. Raise the Hearth.')); }
  if (k === 'food' || k === 'water') { row(`${k === 'food' ? 'Food' : 'Water'} for`, `${N(r[k])} people`); row('People', N(V.awake)); row('From', k === 'food' ? `Grow Dome${V.worlds.nerea ? ', Nerea by Hauler' : ''}` : `Cisterns${V.worlds.umbra && V.worlds.umbra.lv[2] ? ', Umbra\'s Melt Shaft' : ''}`); w.appendChild(el('p', 'tip', `Not a pile: this is how many people it can support. Below the number of people, growth stops. Nobody goes hungry.`)); }
  if (k === 'ring' || k === 'fuel') { row('In store', N(V.res[k])); row('By Hauler', `${N(r[k])} an hour`); row('From', k === 'ring' ? 'Halcyon\'s Ring Miner' : 'Umbra\'s Deep Drill'); }
  modal({ glass: 'Glass', science: 'Science', people: 'People', power: 'Power', food: 'Food', water: 'Water', ring: 'Ring metal', fuel: 'Star fuel' }[k], w, [{ label: 'Close' }]);
}
// ---------------------------------------------------------------- panels (City and Flight)
export function renderPanel() {
  const V = U.V;
  if (!V.arrived) return tripPanel();
  if (U.tab === 'base') return U.sel === 'mirrors' ? mirrorsCard() : U.sel ? buildingCard(U.sel) : cityOverview();
  if (U.tab === 'flight') { const s = U.sel; if (D.WORLDS[s]) return colonyPanel(s); if (s === 'skydock') return skydockPanel(); if (s === 'perpetua') return perpetuaPanel(); if (s === 'aboard') return aboardPanel(); if (s === 'exp') return expPanel(); if (s === 'solace') { U.sel = null; setTab('base'); return; } return mapPanel(); }
  setPanel('none', () => {});
}
const minute = () => Math.floor(U.V.clk / 6e4);
function cityOverview() {
  const V = U.V, r = S.rates(V), b = S.bars(V);
  setPanel(`city|${minute()}|${V.mirrors}|${V.L.home}|${V.opened}|${V.wx.cracks}|${(V.wx.cur || {}).k}`, p => {
    head(p, 'Solace', `${S.skyStage(V)} · ${N(V.awake)} people`);
    if (V.arkQ.length) { const it = S.launchList(V).find(x => x.key === 'ark'); if (it) { p.appendChild(act(it.name.toUpperCase().replace(' FROM THE ARK', ''), it.why, {}, () => doLaunch(it), 'big')); tip(p, `Skydock holds what the Ark brought: ${V.arkQ.map(k => D.BUILD[k].name).join(', ')}. Each lands free, one Dropship flight at a time.`); } }
    p.appendChild(el('div', 'stats', [['Homes', `${N(S.homes(V))}`], ['Food for', N(r.food)], ['Water for', N(r.water)], ['Power', r.power.pw >= 1 ? 'balanced' : `${Math.round(r.power.pw * 100)}% output`], ['Runs while away', `${S.holdHours(V).toFixed(1)} h`], ['Next weather', weatherLine(V)]].map(([a, x]) => `<div class="stat"><span class="k">${a}</span><b>${x}</b></div>`).join('')));
    weatherCard(p);
    const blk = S.growthBlock(V); if (blk && blk !== 'sleepers' && S.growthPerHour(V) === 0) tip(p, `Growth has stopped: <b>no ${blk}</b>. Raise the ${blk === 'homes' ? 'First Dome' : blk === 'food' ? 'Grow Dome' : 'Cisterns'}.`, 'warn');
    if (V.down < D.START.sleepers && V.awake >= V.down - 1) tip(p, `Everyone landed is awake. ${D.START.sleepers - V.down} sleepers are still aboard the Ark: bring the next 25 down from the Launch tab.`);
    if (S.fx(V).lift || Math.max(...Object.values(b)) > 0) { const r2 = el('div', 'row2'); r2.appendChild(btn('Open the sky', 'ghost', openSky)); r2.appendChild(btn('Missions', 'ghost', () => setTab('goals'))); p.appendChild(r2); }
    if (V.mirrors) p.appendChild(btn(`Sun mirrors · ${V.mirrors} of 10 in orbit`, 'ghost', () => { U.sel = 'mirrors'; refresh(true); }));
    tip(p, 'Tap a building to raise it. Swipe to see the whole city.');
  });
}
function weatherLine(V) {
  const c = V.wx.cur; if (c && V.clk < c.t1) return { dust: 'Dust storm now', meteor: 'Meteor shower', light: 'Ring light now' }[c.k];
  const n = S.nextWeather(V); if (!n) return 'clear';
  const dt = n.t - V.clk; if (!S.fx(V).airtest && dt > 24 * H) return 'clear for now';
  return `${{ dust: 'Dust storm', meteor: 'Meteors', light: 'Ring light' }[n.k]} in ${Tm(Math.max(0, dt))}`;
}
function weatherCard(p) {
  const V = U.V, c = V.wx.cur, f = S.fx(V);
  if (c && c.k === 'dust' && V.clk < c.t1) { p.appendChild(el('div', 'xsec', `<b>Dust storm, ${Tm(c.t1 - V.clk)} left</b><small>Power ${f.watch ? 'holds (Weather Watch)' : f.shutters ? '12% down (Storm Shutters)' : '25% down'}. After it: 12 hours of +25% glass from the clean sand.${f.shutters ? '' : ' Storm Shutters halve the cost.'}</small>`)); }
  if (V.wx.after > V.clk) p.appendChild(el('div', 'xsec', `<b>Clean sand</b><small>+25% glass from Solace for ${Tm(V.wx.after - V.clk)}.</small>`));
  if (c && c.k === 'light' && V.clk < c.t1) p.appendChild(el('div', 'xsec', `<b>Ring light</b><small>Halcyon's rings light the night: +25% on everything for ${Tm(c.t1 - V.clk)}.</small>`));
  if (V.wx.cracks) { const x = el('div', 'xsec', `<b>${V.wx.cracks} cracked panels</b><small>They mend by themselves in ${Tm(V.wx.crackT - V.clk)}. Nothing slows down. The repair car can go round now for a small bonus.</small>`); p.appendChild(x); const r = el('div', 'row2'); r.style.gridTemplateColumns = '1fr'; r.appendChild(btn('Repair all', '', () => { const g = S.repairAll(V); toast(`Panels repaired · +${N(g)} glass`, 'good'); U.save(); refresh(true); })); p.appendChild(r); }
}
function buildingCard(k) {
  const V = U.V, B = D.BUILD[k], L = V.L[k], cap = S.capOf(V, k), r = S.rates(V);
  setPanel(`bld|${k}|${L}|${cap}|${minute()}`, p => {
    head(p, B.name, L ? `Level ${L} of ${B.max}` : 'Not landed yet', () => { U.sel = null; refresh(true); });
    tip(p, B.desc);
    const now = what(k, L), next = what(k, L + 1);
    if (now || next) p.appendChild(el('div', 'nrow', `<span>Now</span><b>${now || '—'}</b><b>${L < B.max ? `next: ${next}` : ''}</b>`));
    const limit = S.capResearch(V, k);
    if (!L && k !== 'field') { if (V.arkQ.includes(k)) { tip(p, 'Waiting on Skydock: the Ark brought it. Land it from the Launch tab, free.'); p.appendChild(btn('Go to Launch', 'ghost', () => setTab('launch'))); } return; }
    const why = L >= B.max ? 'MAX' : L >= cap ? `needs ${limit}` : S.moneyWhy(V, { glass: S.buildCost(V, k) });
    const b = act(`Raise to level ${L + 1}`, why, { glass: S.buildCost(V, k) }, () => S.build(V, k), '', why && why.startsWith('needs') ? () => setTab('tech') : null);
    p.appendChild(b); ups.push(() => { const w2 = L >= B.max ? 'MAX' : L >= cap ? `needs ${limit}` : S.moneyWhy(V, { glass: S.buildCost(V, k) }); if (!!w2 !== b.classList.contains('why')) panelKey = ''; });
    if (L >= cap && limit) tip(p, `Its limit is level ${cap}. ${limit} raises it.`);
    const blk = S.growthBlock(V); if (blk && S.growthPerHour(V) === 0 && ((blk === 'homes' && k === 'home') || (blk === 'food' && k === 'grow') || (blk === 'water' && k === 'cist'))) tip(p, `This is what holds growth back: no ${blk}.`, 'warn');
    if (k === 'hearth' && r.power.pw < 1) tip(p, 'Power is short: every building runs slower until the Hearth catches up.', 'warn');
    if (k === 'beacon') tip(p, `${S.haulCount(V)} of ${S.haulMax(V)} Haulers flying.`);
    if (k === 'field') tip(p, `${V.L.field} pad${V.L.field > 1 ? 's' : ''}: ${V.L.field} launch${V.L.field > 1 ? 'es' : ''} at a time. ${S.padsBusy(V)} in use.`);
  });
}
function mirrorsCard() {
  const V = U.V;
  setPanel(`mir|${V.mirrors}|${minute()}`, p => {
    head(p, 'Sun Mirrors', `${V.mirrors} of 10 in orbit`, () => { U.sel = null; refresh(true); });
    tip(p, `Each mirror adds 3% power and 10% of the Warmth bar. The first is the Ark's old shield; the rest are cast by Fornax's Mirror Foundry (2 for each of its levels) and set in place by a Tug.`);
    p.appendChild(el('div', 'nrow', `<span>Warmth</span>${prog(V.mirrors / 10, '#e8c070')}<b>${V.mirrors * 10}%</b>`));
    const it = S.launchList(V).find(x => x.key === 'mirror'); if (it) p.appendChild(act('Launch a mirror', it.why, it.cost, () => doLaunch(it), 'big', it.why && /Foundry/.test(it.why) ? () => goTo('fornax') : null));
  });
}
function what(k, L) {
  if (L <= 0) return ''; const V = U.V, B = D.BUILD[k];
  if (k === 'home') return `${N(B.homes * L)} homes`;
  if (k === 'glass') return `${N(B.glass * L * Math.pow(B.scale, L - 1))} glass/h`;
  if (k === 'grow' || k === 'cist') return `${k === 'grow' ? 'food' : 'water'} for ${N(B.feeds * L * Math.pow(1.05, L))}`;
  if (k === 'hearth') return `${B.makes * L} power`;
  if (k === 'field') return `${L} pad${L > 1 ? 's' : ''}`;
  if (k === 'beacon') return `${B.base + B.per * L} Haulers`;
  if (k === 'work') return `upgrades ${Math.round(B.cheaper * L * 100)}% cheaper`;
  if (k === 'park') return `+${Math.round(B.boost * L * 100 * (1 + (S.fx(V).park || 0)))}% everything`;
  return '';
}
// ---------------------------------------------------------------- Open the sky (screen 21) and Taking the glass down (22)
export function openSky() {
  const V = U.V, b = S.bars(V), w = el('div');
  w.appendChild(el('p', 'tip', `Stage: <b>${S.skyStage(V)}</b>. Thaw at 25%, Green at 60%, then all four full and Glass Down researched: the cranes take the glass off and Solace has an open sky.`));
  const from = { warmth: `Sun mirrors: ${V.mirrors} of 10`, seas: 'Umbra, Melt Shaft', air: 'Halcyon, Air Siphon', life: 'Nerea, Reef Lab' };
  for (const k of D.BARS.keys) { const rt = S.barRate(V, k), left = rt > 0 ? (1 - b[k]) / rt * H : 0; w.appendChild(el('div', 'bar4', `<span>${D.BARS.names[k]}</span>${prog(b[k], '#8fc0d8')}<b>${Math.round(b[k] * 100)}%</b>`)); w.appendChild(el('small', 'tip', `${from[k]}${b[k] >= 1 ? ' · full' : rt > 0 ? ` · full in ${Tm(left)}` : k === 'warmth' ? '' : ' · not filling yet: open the building and give the world a Hauler'}`)); }
  const lo = D.BARS.keys.slice().sort((a, c) => b[a] - b[c])[0];
  const why = S.glassDownWhy(V);
  modal('Open the sky', w, [
    { label: `Raise the lowest: ${D.BARS.names[lo]}`, cls: 'ghost', fn: () => { if (lo === 'warmth') { setTab('launch'); } else { setTab('flight'); U.sel = D.BARS.from[lo]; refresh(true); } } },
    why === 'running' ? { label: 'Glass coming down', cls: 'ghost' } : V.opened ? { label: 'Close' } : { label: why ? `Take the glass down · ${why}` : 'Take the glass down', cls: why ? 'ghost' : '', fn: () => { if (why) { toast(why[0].toUpperCase() + why.slice(1)); return; } glassDownSheet(); } },
  ]);
}
function glassDownSheet() {
  modal('Taking the glass down', `<p>Cranes lower the dome panels over 2 hours and Dropships carry them up to Skydock. It doesn't use your pads, and nothing flies off by itself.</p><p>The First Dome, Grow Dome and Commons will stand in the open; the Hearth, Glassworks, Workshop and Cisterns keep their glass. The panels pay for the first 4 of The Glass's 12 parts on Perpetua.</p>`, [
    { label: 'Not now', cls: 'ghost' }, { label: 'Start', fn: () => { if (S.startGlassDown(U.V)) { toast('The cranes are at work', 'good'); U.save(); refresh(true); } } }]);
}
// ---------------------------------------------------------------- Launch (screen 7)
function renderPage(force) {
  const V = U.V, page = $('page'), t = U.tab;
  const key = `${t}|${U.chip}|${minute()}|${V.flights.length}|${S.techCount(V)}|${Math.floor(V.res.glass / 50)}|${Math.floor(V.res.science / 20)}|${S.founded(V).map(w => V.worlds[w].wr).join('')}|${Object.keys(V.missions).length}`;
  if (!force && key === pageKey) return; pageKey = key;
  const y = page.scrollTop; page.innerHTML = '';
  if (t === 'launch') launchPage(page); if (t === 'tech') techPage(page); if (t === 'goals') goalsPage(page);
  page.scrollTop = force ? 0 : y;
}
const WHERE = { solace: 'Solace', orbit: 'Solace orbit', skydock: 'Skydock', fornax: 'Fornax', nerea: 'Nerea', halcyon: 'Halcyon', umbra: 'Umbra', perpetua: 'Perpetua' };
function launchPage(page) {
  const V = U.V, L = S.launchList(V);
  page.appendChild(el('div', 'pg-head', `<h2>Launch</h2><span>${V.L.field} pad${V.L.field > 1 ? 's' : ''} · ${S.padsBusy(V)} in use</span>`));
  const pads = el('div', 'stats'); for (let i = 0; i < V.L.field; i++) { const f = V.flights.filter(x => x.pad)[i]; pads.insertAdjacentHTML('beforeend', `<div class="stat"><span class="k">Pad ${i + 1}</span><b>${f ? `${f.name}, ${Tm(f.t1 - V.clk)}` : 'free'}</b></div>`); } page.appendChild(pads);
  for (const w of Object.keys(WHERE)) {
    const items = L.filter(x => x.where === w && x.why !== 'MAX'); if (!items.length) continue;
    page.appendChild(el('h3', '', WHERE[w]));
    for (const it of items) {
      const r = el('div', 'vrow2', `<div><b>${it.name}</b><small>${launchLine(it)}</small></div>`);
      r.appendChild(act('LAUNCH', it.why, it.cost, () => doLaunch(it), 'big', it.why && /needs [A-Z]/.test(it.why) ? () => setTab('tech') : null)); page.appendChild(r);
    }
  }
  page.appendChild(el('p', 'tip', 'One button and it flies. A launch leaves you where you are: Fleet follows it.'));
}
function launchLine(it) {
  const V = U.V;
  return { ark: 'Lands from Skydock, free', sleep: `${D.START.sleepers - V.down} still asleep aboard the Ark. Free`, scout: `Science from orbit. ${V.scouts} up`, mirror: 'A Tug sets it in orbit: +3% power, 10% of Warmth', dock: D.SKYDOCK[V.dock] ? D.SKYDOCK[V.dock].does : '', found: it.w ? `${D.WORLDS[it.w].tag}: ${D.WORLDS[it.w].give}` : '', open: it.w ? (it.i === 3 ? D.WORLDS[it.w].wr[0][1] : D.WORLDS[it.w].wr[2][1]) : '', hauler: it.w ? `Cargo between ${D.WORLDS[it.w].name} and Solace` : '', part: 'A Dropship lifts it to the dock belt', inside: 'A level of work inside Perpetua' }[it.key] || '';
}
export function doLaunch(it) {
  const V = U.V, f = S.launch(V, it.key, { w: it.w, i: it.i, p: it.p });
  if (!f) { toast('Could not launch'); return false; }
  try { Report.log('act', `launch ${it.key}${it.w ? ' to ' + it.w : ''} · ${it.name}`); } catch (e) {}
  toast(`${it.name}: on its way${f.first ? '' : ' · Fleet follows it'}`, 'good'); sfx.ignition && sfx.ignition(); buzz(25);
  if (f.first && it.where === 'solace') { U.sel = null; setTab('base'); }
  U.save(); refresh(true); return true;
}
// ---------------------------------------------------------------- Research (screen 10)
function techPage(page) {
  const V = U.V;
  page.appendChild(el('div', 'pg-head', `<h2>Research</h2><span>${N(V.res.science)} science · +${N(S.rates(V).science)}/h</span>`));
  const chips = el('div', 'chips'); for (const c of ['vesper', ...S.founded(V)]) { const b = btn(c === 'vesper' ? 'Vesper' : D.WORLDS[c].name, 'chip' + (U.chip === c ? ' on' : ''), () => { U.chip = c; renderPage(true); }); chips.appendChild(b); } page.appendChild(chips);
  if (U.chip !== 'vesper' && V.worlds[U.chip]) return worldTech(page, U.chip);
  const sci = S.rates(V).science;
  for (let a = 1; a <= 5; a++) {
    const list = D.RESEARCH.filter(q => q.act === a), done = list.filter(q => V.tech[q.id]).length;
    page.appendChild(el('h3', '', `${D.ACTS[a - 1]} <span style="opacity:.6">${done} of ${list.length}</span>`));
    for (const q of list) {
      if (V.tech[q.id]) continue;
      const why = S.resWhy(V, q), price = S.resPrice(V, q), short = price - V.res.science;
      const r = el('div', 'tech' + (why ? ' dim' : ''), `<div><b>${q.name}</b><small>${q.path} · ${q.does}</small>${why ? `<small class="req">${why}</small>` : short > 0 ? `<small class="req">about ${sci > 0 ? Tm(short / sci * H) : 'never: launch a Scout'}</small>` : ''}</div>`);
      r.appendChild(act(N(price), why || (short > 0 ? `${N(short)} more` : null), {}, () => { if (S.buyResearch(V, q.id)) toast(`${q.name}: done`, 'good'); }));
      page.appendChild(r);
    }
    if (done === list.length) page.lastChild.insertAdjacentHTML('afterend', '<p class="tip">All done.</p>');
  }
}
function worldTech(page, w) {
  const V = U.V, W = V.worlds[w], Wd = D.WORLDS[w];
  page.appendChild(el('h3', '', `${Wd.name} <span style="opacity:.6">${W.wr} of 6</span>`));
  Wd.wr.forEach(([name, does], i) => {
    const done = i < W.wr, next = i === W.wr, price = S.worldResPrice(V, w), short = price - V.res.science;
    const r = el('div', 'tech' + (!done && !next ? ' dim' : ''), `<div><b>${name}</b><small>${does}</small></div>`);
    if (done) r.appendChild(el('span', 'k', 'DONE')); else r.appendChild(act(next ? N(price) : '—', next ? (short > 0 ? `${N(short)} more` : null) : 'in order', {}, () => S.buyWorldResearch(V, w)));
    page.appendChild(r);
  });
}
// ---------------------------------------------------------------- Missions (screen 11)
function goalsPage(page) {
  const V = U.V;
  page.appendChild(el('div', 'pg-head', `<h2>Missions</h2><span>${Object.keys(V.missions).length} of ${D.MISSIONS.length}</span>`));
  if (V.dock >= 4) { const c = el('div', 'xsec', `<b>Perpetua · ${V.stage >= 6 ? 'built' : D.PERPETUA[V.stage].name}</b><small>${Math.round(perpPct(V) * 100)}% · ${S.partsUp(V)} of ${V.stage < 6 ? D.PERPETUA[V.stage].parts : 0} parts up</small>`); page.appendChild(c); const r = el('div', 'row2'); r.appendChild(btn("SEE WHAT'S MISSING", 'ghost', missingSheet)); r.appendChild(btn('Perpetua', '', () => { setTab('flight'); U.sel = 'perpetua'; refresh(true); })); page.appendChild(r); }
  const shown = S.missionsShown(V);
  page.appendChild(el('h3', '', 'Suggested'));
  shown.forEach((m, i) => { const rw = S.missionReward(V, m[0]), p = S.missionProgress(V, m[0]); page.appendChild(el('div', 'goal', `<b>${m[2]}</b><small>${i ? (D.WORLDS[m[1]] || {}).name || m[1] : 'Suggested'} · ${rw.glass ? `+${N(rw.glass)} glass` : `+${N(rw.science)} science`}</small>${p != null ? prog(p) : ''}`)); });
  const open = D.MISSIONS.filter(m => !V.missions[m[0]] && !shown.includes(m)).slice(0, 8);
  if (open.length) { page.appendChild(el('h3', '', 'Also open')); for (const m of open) page.appendChild(el('div', 'goal', `<b>${m[2]}</b><small>${D.WORLDS[m[1]] ? D.WORLDS[m[1]].name : m[1]}</small>`)); }
  const done = D.MISSIONS.filter(m => V.missions[m[0]]);
  if (done.length) { page.appendChild(el('h3', '', `Done <span style="opacity:.6">${done.length}</span>`)); for (const m of done.slice(-4).reverse()) page.appendChild(el('div', 'goal done', `<b>${m[2]}</b>`)); }
  page.appendChild(el('h3', '', 'Program'));
  page.appendChild(el('div', 'stats', [['Launches', V.stats.launches], ['Lifters', V.stats.families.lifters], ['Cargo', V.stats.families.cargo], ['Scouts', V.stats.families.scouts], ['Tugs', V.stats.families.tugs], ['From Sol', `${N((V.stats.sol || {}).launches || 0)} launches`]].map(([a, x]) => `<div class="stat"><span class="k">${a}</span><b>${x}</b></div>`).join('')));
}
// ---------------------------------------------------------------- What's missing (screen 23)
export function missingSheet() {
  const V = U.V, w = el('div');
  if (V.stage >= 6) { w.appendChild(el('p', 'tip', 'Perpetua is built. Next: every place inside at level 4, then Cut the cord.')); for (const n of S.cordNeeds(V)) needRow(w, n); }
  else {
    const P = D.PERPETUA[V.stage], c = S.partCost(V);
    w.appendChild(el('p', 'tip', `<b>${P.name}</b>: ${P.look}. ${S.partsUp(V)} of ${P.parts} parts up. Each part: ${costText(c)}.`));
    for (const n of S.partNeeds(V)) needRow(w, n);
    needRow(w, { text: `A free pad${S.padFree(V) ? '' : `, in ${Tm(S.padFreeIn(V))}`}`, ok: S.padFree(V), go: 'launch' });
    for (const k of ['glass', 'ring', 'fuel']) if (c[k] > 0) needRow(w, { text: `${N(c[k])} ${D.RES_NAME[k]} for the next part (${N(V.res[k])} in store)`, ok: V.res[k] >= c[k], go: k === 'glass' ? 'city' : k === 'ring' ? 'halcyon' : 'umbra' });
  }
  modal("What's missing", w, [{ label: 'Close' }]);
}
function needRow(w, n) {
  const r = el('div', 'need' + (n.ok ? ' ok' : ''), `<i></i><span>${n.text}${n.prog != null && !n.ok && n.prog > 0 ? ` · ${Math.round(n.prog * 100)}%` : ''}</span>`);
  if (!n.ok && n.go) r.appendChild(btn('GO', 'ghost sm', () => { closeModal(); goTo(n.go); }));
  w.appendChild(r);
}
export function goTo(g) {
  if (g === 'research') return setTab('tech'); if (g === 'launch') return setTab('launch'); if (g === 'city') { U.sel = null; return setTab('base'); }
  if (g === 'sky') { setTab('base'); return openSky(); }
  setTab('flight'); U.sel = g === 'aboard' ? 'aboard' : g; refresh(true);
}
// ---------------------------------------------------------------- Flight: the map (screen 8), a colony (14), Skydock (17), Perpetua (24), Life aboard (25)
function mapPanel() {
  const V = U.V;
  setPanel(`map|${minute()}|${S.founded(V).length}|${V.dock}|${V.stage}`, p => {
    head(p, 'Vesper', `${S.founded(V).length} of 4 worlds settled`);
    const row = (title, sub, go) => { const r = el('div', 'vrow2', `<div><b>${title}</b><small>${sub}</small></div>`); r.appendChild(btn('Open', 'ghost', go)); p.appendChild(r); };
    for (const w of D.ORDER) { const W = V.worlds[w], Wd = D.WORLDS[w]; row(Wd.name, W ? `${S.rankName(S.rankOf(W))} · ${V.haulers.filter(h => h.w === w).length} Hauler${V.haulers.filter(h => h.w === w).length === 1 ? '' : 's'}${W.proof && W.proof !== 'done' ? ' · proof running' : ''}` : `${Wd.give}. ${foundWhy(w)}`, () => { U.sel = w; refresh(true); }); }
    row('Skydock', `Level ${V.dock}: ${D.SKYDOCK[V.dock - 1].name}`, () => { U.sel = 'skydock'; refresh(true); });
    if (V.dock >= 4) row('Perpetua', `${V.stage >= 6 ? 'Built' : D.PERPETUA[V.stage].name} · ${Math.round(perpPct(V) * 100)}%`, () => { U.sel = 'perpetua'; refresh(true); });
    if (S.fx(V).exp) row('Expeditions', `${V.exp.done.length} of 10${V.exp.cur ? ` · one out, ${Tm(V.exp.cur.t1 - V.clk)} left` : ''}`, () => { U.sel = 'exp'; refresh(true); });
  });
}
function foundWhy(w) { const it = S.launchList(U.V).find(x => x.key === 'found' && x.w === w); return it ? (it.why ? it.why[0].toUpperCase() + it.why.slice(1) : 'Ready to found') : ''; }
function colonyPanel(w) {
  const V = U.V, W = V.worlds[w], Wd = D.WORLDS[w];
  setPanel(`col|${w}|${W ? W.lv.join('') + W.wr + (W.proof && W.proof.t1 ? 'r' : W.proof || '') : 'x'}|${minute()}|${Math.floor(V.res.glass / 500)}`, p => {
    if (!W) { head(p, Wd.name, Wd.tag, () => { U.sel = null; refresh(true); }); tip(p, `${Wd.give}.`); const it = S.launchList(V).find(x => x.key === 'found' && x.w === w); p.appendChild(el('div', 'stats', `<div class="stat"><span class="k">People needed</span><b>${N(Wd.people)}, ${N(V.awake)} now</b></div><div class="stat"><span class="k">Founding</span><b>${costText(it ? it.cost : {})}</b></div>`)); if (it) p.appendChild(act(`Found the ${Wd.name} colony`, it.why, it.cost, () => doLaunch(it), 'big', it.why && /needs [A-Z]/.test(it.why) ? () => setTab('tech') : null)); return; }
    const rk = S.rankOf(W), nx = S.nextRank(rk);
    head(p, Wd.name, `${S.rankName(rk)} · ${rk} levels${nx ? `, ${nx[0] - rk} to ${nx[1]}` : ''}`, () => { U.sel = null; refresh(true); });
    Wd.names.forEach((name, i) => {
      const lv = W.lv[i], r = el('div', 'vrow2', `<div><b>${name}${lv ? pips(lv) : ''}</b><small>${i === 2 ? Wd.wr[2][1].replace(/^Opens the [^:]+: ?/, '') || 'Special' : D.PLACE_TEXT[i]}</small></div>`);
      if (!lv) { const it = S.launchList(V).find(x => x.key === 'open' && x.w === w && x.i === i); if (it) r.appendChild(act('Open', it.why, it.cost, () => doLaunch(it), '', it.why && /needs/.test(it.why) ? () => { setTab('tech'); U.chip = w; renderPage(true); } : null)); }
      else { const cap = S.placeMax(V, w), c = S.placeCost(V, w, i), why = lv >= 5 ? 'MAX' : lv >= cap ? `needs ${Wd.wr[cap < 3 ? 1 : 4][0]}` : S.moneyWhy(V, c); r.appendChild(act(lv >= 5 ? 'Top level' : `Level ${lv + 1}`, why, c, () => S.buildPlace(V, w, i))); }
      p.appendChild(r);
    });
    const hs = V.haulers.filter(h => h.w === w).length, rr = S.rates(V).world[w];
    tip(p, `Makes ${N(rr.made)} ${Wd.out === 'glass' ? 'glass' : Wd.out === 'food' ? 'food' : D.RES_NAME[Wd.out]} an hour; ${hs} Hauler${hs === 1 ? '' : 's'} bring${hs === 1 ? 's' : ''} home ${N(rr.carried)}.${hs < 3 && rr.carried < rr.made * .97 ? ' Another Hauler would carry more.' : ''}`);
    const it = S.launchList(V).find(x => x.key === 'hauler' && x.w === w); if (it && it.why !== 'MAX') p.appendChild(act('Add a Hauler', it.why, it.cost, () => doLaunch(it)));
    if (W.wr < 6) { const [n, d] = Wd.wr[W.wr], price = S.worldResPrice(V, w); const r = el('div', 'vrow2', `<div><b>Next research here: ${n}</b><small>${d}</small></div>`); r.appendChild(act(N(price), V.res.science < price ? `${N(price - V.res.science)} more science` : null, {}, () => S.buyWorldResearch(V, w))); p.appendChild(r); }
    proofCard(p, w);
  });
}
function proofCard(p, w) {
  const V = U.V, W = V.worlds[w], P = D.WORLDS[w].proof, why = S.proofWhy(V, w);
  if (W.wr < 5 && !W.proof) return;
  const box = el('div', 'xsec', `<b>The proof: ${P.name}</b><small>${P.what}. 12 hours, can't fail. Opens ${D.PERPETUA[P.opens - 1].name} on Perpetua.</small>`); p.appendChild(box);
  if (W.proof === 'done') { tip(p, 'Proven.'); return; }
  if (W.proof) { const u = S.proofProgress(V, w); p.appendChild(el('div', 'nrow', `<span>Running</span>${prog(u)}<b>${Tm(W.proof.t1 - V.clk)} left</b>`)); return; }
  for (const n of [{ text: `Research ${P.name}`, ok: W.wr >= 6 }, { text: `Colony rank, ${S.rankOf(W)} of 13 levels`, ok: S.rankOf(W) >= 13 }, { text: costText(P), ok: S.canPay(V, P) }]) needRow(p, n);
  p.appendChild(act(`Start the ${P.name}`, why, P, () => S.startProof(V, w), 'big'));
}
function skydockPanel() {
  const V = U.V;
  setPanel(`sd|${V.dock}|${minute()}`, p => {
    head(p, 'Skydock', `Level ${V.dock}: ${D.SKYDOCK[V.dock - 1].name}`, () => { U.sel = null; refresh(true); });
    tip(p, D.SKYDOCK[V.dock - 1].does + '.');
    if (V.dock >= 5) { tip(p, 'Fully built.'); return; }
    const nx = D.SKYDOCK[V.dock], it = S.launchList(V).find(x => x.key === 'dock');
    p.appendChild(el('div', 'xsec', `<b>Next: ${nx.name}</b><small>${nx.does}</small>`));
    needRow(p, { text: `${D.WORLDS[nx.needs].name} settled`, ok: !!V.worlds[nx.needs], go: nx.needs });
    for (const k of ['glass', 'ring', 'fuel']) if (it && it.cost[k]) needRow(p, { text: `${N(it.cost[k])} ${D.RES_NAME[k]} (${N(V.res[k])} in store)`, ok: V.res[k] >= it.cost[k], go: k === 'glass' ? 'city' : k === 'ring' ? 'halcyon' : 'umbra' });
    if (it) p.appendChild(act(`Launch the ${nx.name}`, it.why, it.cost, () => doLaunch(it), 'big'));
  });
}
function perpetuaPanel() {
  const V = U.V;
  setPanel(`pp|${V.stage}|${V.parts}|${V.flights.length}|${minute()}|${!!V.cord}`, p => {
    head(p, 'Perpetua', V.stage >= 6 ? 'Built' : `Stage ${V.stage + 1}: ${D.PERPETUA[V.stage].name}`, () => { U.sel = null; refresh(true); });
    if (V.stage < 6) {
      const P = D.PERPETUA[V.stage], it = S.launchList(V).find(x => x.key === 'part');
      p.appendChild(el('div', 'nrow', `<span>Parts up</span>${prog(V.parts / P.parts)}<b>${V.parts} of ${P.parts}${S.partsInAir(V) ? `, ${S.partsInAir(V)} in the air` : ''}</b>`));
      tip(p, P.look + '.');
      if (it) p.appendChild(act('LIFT PART', it.why, it.cost, () => doLaunch(it), 'big', () => missingSheet()));
      const r = el('div', 'row2'); r.appendChild(btn("What's missing", 'ghost', missingSheet)); if (V.stage >= 1) r.appendChild(btn('Life aboard', 'ghost', () => { U.sel = 'aboard'; refresh(true); })); p.appendChild(r);
    } else cordCard(p);
    tip(p, 'About 11 km long and 4 km wide. The hull turns inside the dock belt; the belt stands still so ships can dock.');
  });
}
function aboardPanel() {
  const V = U.V, pc = S.aboardPct(V);
  setPanel(`ab|${Object.values(V.inside).join('')}|${V.flights.length}|${minute()}`, p => {
    head(p, 'Life aboard', `${Math.round(Math.min(...Object.values(pc)) * 100)}% ready`, () => { U.sel = 'perpetua'; refresh(true); });
    for (const k of D.INSIDE.keys) p.appendChild(el('div', 'bar4', `<span>${k[0].toUpperCase() + k.slice(1)}</span>${prog(pc[k], '#a3b878')}<b>${Math.round(pc[k] * 100)}%</b>`));
    for (const pl of D.INSIDE.order) {
      const lv = V.inside[pl], m = Object.entries(D.INSIDE.makes[pl]).map(([k, n]) => `${k} ${N(n)}`).join(', '), r = el('div', 'vrow2', `<div><b>${pl}${pips(lv)}</b><small>Each level: ${m}${V.stage < D.INSIDE.after[pl] ? ` · opens after ${D.PERPETUA[D.INSIDE.after[pl] - 1].name}` : ''}</small></div>`);
      const it = S.launchList(V).find(x => x.key === 'inside' && x.p === pl); if (it) r.appendChild(act(`Level ${lv + 1}`, it.why, it.cost, () => doLaunch(it)));
      p.appendChild(r);
    }
    tip(p, '40,000 of each is 100%, reached with every place at level 4. Level 5 opens when Heart and Engine is done.');
  });
}
function cordCard(p) {
  const V = U.V;
  if (V.left) { tip(p, 'Perpetua has left Vesper.'); return; }
  if (S.cordDone(V)) { const why = S.leaveWhy(V); p.appendChild(el('div', 'xsec', '<b>The cord is cut</b><small>Perpetua has run alone for 24 hours. Everything holds.</small>')); p.appendChild(act('LEAVE VESPER', why, {}, () => { leaveSheet(); return false; }, 'big', () => setTab('tech'))); return; }
  if (V.cord) { const u = (V.clk - V.cord.t0) / (V.cord.t1 - V.cord.t0); p.appendChild(el('div', 'xsec', `<b>Cut the cord</b><small>Perpetua runs on her own: no cargo in, nothing out. ${Tm((V.clk - V.cord.t0))} alone so far. It can't fail.</small>`)); p.appendChild(el('div', 'nrow', `<span>Alone</span>${prog(u)}<b>${Tm(V.cord.t1 - V.clk)} left</b>`)); for (const k of D.INSIDE.keys) p.appendChild(el('div', 'need ok', `<i></i><span>${k[0].toUpperCase() + k.slice(1)} 100%</span>`)); return; }
  p.appendChild(el('div', 'xsec', '<b>Cut the cord</b><small>24 hours with nothing in or out, to prove she can live on her own. 40,000 go; 5,000 stay to look after the five worlds.</small>'));
  const ns = S.cordNeeds(V); for (const n of ns) needRow(p, n);
  p.appendChild(act('CUT THE CORD', ns.some(n => !n.ok) ? 'not ready: see the list' : null, {}, () => S.startCord(V), 'big'));
}
function expPanel() {
  const V = U.V;
  setPanel(`ex|${V.exp.done.length}|${V.exp.cur ? V.exp.cur.i : -1}|${minute()}`, p => {
    head(p, 'Expeditions', `${V.exp.done.length} of 10 · one at a time, 8 hours each`, () => { U.sel = null; refresh(true); });
    tip(p, 'A Scout goes to look closely at one place. Each one found adds 3% to everything for good. Its science pauses while it is out.');
    for (const e of S.expList(V)) {
      if (!e.open && !e.done) continue;
      const cur = V.exp.cur && V.exp.cur.i === e.i, r = el('div', 'vrow2', `<div><b>${e.name}</b><small>${e.w === 'solace' ? 'Solace' : D.WORLDS[e.w].name} · ${e.line}</small></div>`);
      if (e.done) r.appendChild(el('span', 'k', 'FOUND')); else if (cur) r.appendChild(el('span', 'k', `${Tm(V.exp.cur.t1 - V.clk)} LEFT`)); else r.appendChild(act('SEND', S.expWhy(V, e.i), {}, () => S.startExp(V, e.i)));
      p.appendChild(r);
    }
  });
}
// an expedition back: its picture and its line
export async function expFound(i) {
  const [w, name, line] = D.EXPEDITIONS.list[i], box = el('div'), cv = document.createElement('canvas'), W = 340, Hh = 150;
  cv.width = W * 2; cv.height = Hh * 2; cv.style.cssText = `width:100%;max-width:${W}px;height:auto;display:block;margin:0 auto 10px`;
  box.appendChild(cv); box.appendChild(el('p', 'tip', `${line}. Everything made on every world +3%, for good.`));
  modal(name, box, [{ label: 'OK' }]);
  try { const A = await import('./art/lib.js'), c = cv.getContext('2d'); c.scale(2, 2); A.bg(c, W, Hh, i * 7 + 3); if (w === 'halcyon') A.rings(c, W * .62, Hh * .55, 46, false); A.put(c, w, W * .62, Hh * .55, w === 'solace' ? 60 : 46, 1); if (w === 'halcyon') A.rings(c, W * .62, Hh * .55, 46, true);
    c.strokeStyle = '#f06a2c'; c.lineWidth = 2; c.beginPath(); c.arc(W * .62 + (A.H(i) - .5) * 40, Hh * .55 + (A.H(i * 3) - .5) * 30, 9, 0, Math.PI * 2); c.stroke(); } catch (e) {}
}
// ---------------------------------------------------------------- Fleet (screen 9)
export function openFleet() {
  const V = U.V, w = el('div', 'fleet');
  w.appendChild(el('h4', 'sub', `On the pads <span>${S.padsBusy(V)} of ${V.L.field}</span>`));
  for (const f of V.flights) w.appendChild(el('div', 'nrow', `<span>${f.k === 'part' ? 'Part' : f.k === 'hauler' ? 'Hauler' : 'Dropship'}</span>${prog((V.clk - f.t0) / (f.t1 - f.t0))}<b>${f.name}, ${Tm(f.t1 - V.clk)}</b>`));
  if (!V.flights.length) w.appendChild(el('p', 'tip', 'Nothing flying from Solace.'));
  w.appendChild(el('h4', 'sub', `Haulers <span>${V.haulers.length} of ${S.haulMax(V)} slots</span>`));
  for (const h of V.haulers) { const r = el('div', 'nrow', `<span>${D.WORLDS[h.w].name}</span>${prog(h.waiting ? 1 : (V.clk - h.t0) / (h.t1 - h.t0), h.waiting ? '#f06a2c' : '#ece7dc')}<b>${h.waiting ? 'home, waiting' : `back in ${Tm(h.t1 - V.clk)}`}</b>`); if (h.waiting) r.appendChild(btn('SEND', 'sm', () => { S.sendHauler(V, h.id); U.save(); closeModal(); openFleet(); })); w.appendChild(r); }
  if (V.haulers.length && !S.fx(V).route) w.appendChild(el('p', 'tip', 'Until Standing Routes, each Hauler waits at home for you to send it out again.'));
  const need = S.founded(V).map(x => [x, S.rates(V).world[x]]).filter(([x, r]) => r && r.carried < r.made * 0.97).sort((a, b) => (b[1].made - b[1].carried) - (a[1].made - a[1].carried))[0];
  const bs = [];
  if (V.haulers.some(h => h.waiting)) bs.push({ label: 'Send all', fn: () => { const n = S.sendAll(V); toast(`${n} Hauler${n > 1 ? 's' : ''} sent`, 'good'); U.save(); } });
  if (need) { const it = S.launchList(V).find(x => x.key === 'hauler' && x.w === need[0]); if (it && !it.why) bs.push({ label: `Add a Hauler · ${D.WORLDS[need[0]].name}`, cls: 'ghost', fn: () => doLaunch(it) }); }
  w.appendChild(el('h4', 'sub', `Scouts <span>${V.scouts} in orbit</span>`));
  if (V.exp.cur) w.appendChild(el('p', 'tip', `One is out on ${D.EXPEDITIONS.list[V.exp.cur.i][1]}, back in ${Tm(V.exp.cur.t1 - V.clk)}.`));
  w.appendChild(el('h4', 'sub', 'Places'));
  w.appendChild(el('p', 'tip', `${S.founded(V).map(x => `${D.WORLDS[x].name} (${S.rankName(S.rankOf(V.worlds[x]))})`).join(' · ') || 'No worlds settled yet.'}${V.dock >= 4 ? ` · Perpetua ${Math.round(perpPct(V) * 100)}%` : ''}`));
  bs.push({ label: 'Close' });
  modal('Fleet', w, bs);
}
// ---------------------------------------------------------------- the trip (screens 2 and 3)
function tripPanel() {
  const V = U.V, left = S.tripLeft(V), hr = S.tripHour(V);
  setPanel(`trip|${minute()}|${Object.keys(V.trip.surveys).length}|${V.trip.cur}|${JSON.stringify(V.trip.burns)}|${V.trip.site}`, p => {
    head(p, 'The crossing', `${Tm(left)} to Vesper`);
    p.appendChild(el('div', 'nrow', `<span>Hour ${Math.min(24, Math.floor(hr))}</span>${prog(hr / 24)}<b>${hr >= 12 ? 'braking' : 'speeding up'}</b>`));
    tip(p, 'The Ark flies itself. Nothing here can go wrong, and nothing is lost by not looking in. There are three things you can do on the way.');
    // 1 survey the worlds
    p.appendChild(el('h4', 'sub', `Survey the worlds <span>${Object.values(V.trip.surveys).filter(s => s.done).length} of 5 · 50 science each</span>`));
    for (const w of D.TRIP.worlds) { const s = V.trip.surveys[w], name = w === 'solace' ? 'Solace' : D.WORLDS[w].name, r = el('div', 'vrow2', `<div><b>${name}</b><small>${s && s.done ? 'Data in' : s ? `Telescope on it, ${Tm(s.t1 - V.clk)} left` : 'About 2 hours of looking'}</small></div>`); if (!s) r.appendChild(act('LOOK', S.surveyWhy(V, w), {}, () => S.startSurvey(V, w))); p.appendChild(r); }
    // 2 course corrections
    p.appendChild(el('h4', 'sub', 'Course corrections <span>hours 6 and 18</span>'));
    for (const b of D.TRIP.burns) { const st = V.trip.burns[b], due = S.burnDue(V) === b, r = el('div', 'vrow2', `<div><b>Burn at hour ${b}</b><small>${st === 'ok' ? 'Approved and flown' : st === 'auto' ? 'The Ark did it by itself' : due ? 'Numbers in: 0.3 m/s, 41 seconds on two engines' : 'Not yet'}</small></div>`); if (due) r.appendChild(act('APPROVE', null, {}, () => S.approveBurn(V, b), 'big')); p.appendChild(r); }
    // 3 landing site
    p.appendChild(el('h4', 'sub', 'Landing site'));
    if (!(V.trip.surveys.solace && V.trip.surveys.solace.done)) tip(p, 'Survey Solace first to choose where the city stands. The open plain if you never pick.');
    else { const r = el('div', 'row2'); r.style.gridTemplateColumns = '1fr 1fr 1fr'; for (const s of D.TRIP.sites) r.appendChild(btn(D.SITE_NAMES[s], (V.trip.site || 'plain') === s ? '' : 'ghost', () => { S.pickSite(V, s); U.save(); refresh(true); })); p.appendChild(r); tip(p, 'Only the view behind the city changes. It can be changed until landing.'); }
  });
}
export function shellForTrip(on) {
  for (const id of ['tabs', 'goalbar', 'top2', 'fleetbtn']) $(id).style.display = on ? 'none' : '';
  // (the resource cells keep their room on the crossing, only unseen: hidden, they let the flag and menu buttons slide
  // over to the left and jump back on arrival; the buttons stay where they always are)
  for (const id of ['v-glass', 'v-sci', 'v-ppl', 'v-pw']) { const e = $(id); if (e) { e.hidden = false; e.style.visibility = on ? 'hidden' : ''; } }
}
// ---------------------------------------------------------------- leaving (screens 1 and 27)
export function leaveSheet() {
  modal('Leaving Vesper', `<p>Perpetua lights her seven engines and leaves for the next star with 40,000 aboard. Five thousand stay to keep the five worlds going.</p><p><b>There is no way back.</b> Vesper can't be opened again once she has gone. Everything aboard her goes with her: she becomes the heart of the next home.</p>`, [
    { label: 'NOT YET', cls: 'ghost' }, { label: 'LEAVE VESPER', fn: () => { if (S.leave(U.V)) { U.save(); ending(); } } }], { sticky: true });
}
export function ending() {
  const V = U.V;
  modal('Perpetua', `<div class="brand">${MARK}<div><b>TERMINUS</b><small>Vesper · ${N(V.awake)} people</small></div></div><p>Perpetua's engines burn blue past Halcyon's rings. Forty thousand people live inside her, on land that turns under its own sun. Behind her the five worlds of Vesper keep their lights on.</p>
    <div class="stats">${[['Launches here', V.stats.launches], ['From Sol', (V.stats.sol || {}).launches || 0], ['Research', S.techCount(V)], ['Expeditions', V.exp.done.length]].map(([a, x]) => `<div class="stat"><span class="k">${a}</span><b>${x}</b></div>`).join('')}</div>
    <p class="tip">She is kept whole in your save: the core of the next home.</p>`, [{ label: 'OK' }], { sticky: true });
}
// ---------------------------------------------------------------- welcome back (screen 12)
export function welcomeBack(away, before, out) {
  const V = U.V; if (!V.arrived || away < 10 * 6e4) return;
  const w = el('div'), full = Math.min(away, S.holdHours(V) * H);
  w.appendChild(el('p', 'tip', `Away ${Tm(away)}.${away > full + 6e4 ? ` Stores filled after ${Tm(full)}: things stopped there.` : ''}`));
  const got = k => V.res[k] - before[k]; const lines = [];
  for (const k of ['glass', 'science', 'ring', 'fuel']) if (got(k) >= 1) lines.push(`+${N(got(k))} ${D.RES_NAME[k]}`);
  if (V.awake - before.awake >= 1) lines.push(`+${N(V.awake - before.awake)} people`);
  if (lines.length) w.appendChild(el('div', 'stats', lines.map(l => `<div class="stat"><b>${l}</b></div>`).join('')));
  const done = out.filter(e => e.ev !== 'mission').map(e => e.ev === 'landed' ? `${e.name}: arrived` : e.ev === 'proof' ? `${D.WORLDS[e.w].proof.name}: done` : e.ev === 'exp' ? `${D.EXPEDITIONS.list[e.i][1]}: found` : e.ev === 'haulhome' ? `Hauler home from ${D.WORLDS[e.w].name}` : e.ev === 'opened' ? 'The sky is open' : e.ev === 'rain' ? 'First rain' : null).filter(Boolean);
  const ms = out.filter(e => e.ev === 'mission').map(e => D.MISSIONS.find(m => m[0] === e.id)[2]);
  if (done.length) w.appendChild(el('p', 'tip', [...new Set(done)].slice(0, 8).join(' · ')));
  if (ms.length) w.appendChild(el('p', 'tip', `Missions done: ${ms.slice(0, 6).join(' · ')}`));
  const bs = []; if (V.haulers.some(h => h.waiting)) bs.push({ label: 'Send the Haulers', fn: () => { S.sendAll(V); U.save(); } });
  if (S.padFree(V)) bs.push({ label: 'Launch', cls: 'ghost', fn: () => setTab('launch') });
  bs.push({ label: 'Continue' });
  modal('Welcome back', w, bs);
}
// ---------------------------------------------------------------- hints, each shown once, never two at once, never over a sheet
const HINTS = [
  ['dome', V => V.arrived && V.L.home === 0, 'Skydock holds the First Dome. Land it from the <b>Launch</b> tab: it is free.'],
  ['glass', V => V.L.home > 0 && V.res.glass >= 100, '<b>Glass</b> pays for almost everything here. The Glassworks makes it.'],
  ['power', V => V.arrived && S.rates(V).power.pw < 1, '<b>Power is short.</b> Everything slows together until the Hearth is raised.'],
  ['homes', V => S.growthBlock(V) === 'homes' && S.growthPerHour(V) === 0, '<b>No homes</b>: nobody else can wake or be born until the First Dome grows.'],
  ['food', V => ['food', 'water'].includes(S.growthBlock(V)) && S.growthPerHour(V) === 0, '<b>Food or water is short.</b> Raise the Grow Dome or the Cisterns.'],
  ['pad2', V => V.L.field >= 2, 'Two pads: two launches at the same time.'],
  ['scout', V => V.scouts >= 1, 'A <b>Scout</b> in orbit makes science. More Scouts, more research.'],
  ['hauler', V => V.haulers.length >= 1, 'A <b>Hauler</b> brings a world\'s goods home. Without Standing Routes it waits for you: tap Fleet to send it.'],
  ['routes', V => !!S.fx(V).route, '<b>Standing Routes</b>: Haulers now go back out by themselves.'],
  ['weather', V => !!V.wx.cur, 'Weather on Solace never takes anything away for good.'],
  ['bar', V => Object.values(S.bars(V)).some(x => x > 0.05 && x < 1), 'The four <b>sky bars</b> fill from the worlds. When all are full the glass can come down.'],
  ['rank', V => S.founded(V).some(w => S.rankOf(V.worlds[w]) >= 7), 'A colony grows in <b>rank</b> as its four buildings rise.'],
  ['proof', V => S.founded(V).some(w => V.worlds[w].wr >= 6), 'A <b>proof</b> is ready: 12 hours that open a stage of Perpetua.'],
  ['slip', V => V.dock >= 4, 'The <b>Slipway</b> is up. Perpetua can be started: Flight, then Perpetua.'],
  ['aboard', V => V.stage >= 1, '<b>Life aboard</b>: six places inside Perpetua, raised one flight at a time.'],
  ['cord', V => V.stage >= 6, '<b>Cut the cord</b> when everything aboard reaches 100%.'],
];
let hintAt = 0;
export function hints() {
  const V = U.V, now = performance.now(); if (now - hintAt < 4000 || !$('modal').hidden) return;
  const cur = document.querySelector('.hintline');
  if (cur) { if (now - cur._t > 9000) cur.remove(); return; }
  for (const [id, test, text] of HINTS) if (!V.seen[id] && test(V)) { V.seen[id] = 1; hintAt = now; const h = el('div', 'hintline', text); h._t = now; h.addEventListener('click', () => h.remove()); $('main').appendChild(h); return; }
}
// ---------------------------------------------------------------- the menu (screen 13)
export function openMenu() {
  const V = U.V, wrap = el('div');
  wrap.insertAdjacentHTML('beforeend', `<div class="brand">${MARK}<div><b>TERMINUS</b><small>Vesper</small></div></div>`);
  const row = (label, get, set) => { const r = el('div', 'mrow', `<span>${label}</span>`); const t = el('button', 'toggle' + (get() ? ' on' : ''), get() ? 'ON' : 'OFF'); t.addEventListener('click', () => { set(!get()); t.className = 'toggle' + (get() ? ' on' : ''); t.textContent = get() ? 'ON' : 'OFF'; U.save(); }); r.appendChild(t); wrap.appendChild(r); };
  row('Sound', () => V.settings.sound, x => { V.settings.sound = x; U.onSound && U.onSound(); });
  row('Music', () => V.settings.music, x => { V.settings.music = x; U.onSound && U.onSound(); });
  row('Vibration', () => V.settings.haptics, x => { V.settings.haptics = x; });
  row('Battery saver', () => !!V.settings.saver, x => { V.settings.saver = x; window.dispatchEvent(new Event('resize')); });
  row('Report button', () => V.settings.reportBtn !== false, x => { V.settings.reportBtn = x; $('btn-report').hidden = !x; });
  row('Developer mode', () => V.dev, x => { V.dev = x; if (x && !V.arrived) V.trip.dur = Math.min(V.trip.dur, V.clk - V.trip.t0 + D.TRIP.devMin * 6e4); document.body.classList.toggle('dev', x); toast(x ? 'Developer mode: everything is free' : 'Developer mode off'); refresh(true); });
  const f = el('div', 'row2'); f.appendChild(btn('Save to a file', 'ghost', () => { U.save(); Keys.exportFile(); })); f.appendChild(btn('Load a file', 'ghost', () => Keys.importFile(go => modal('Load this save?', 'It replaces the game on this device.', [{ label: 'Cancel', cls: 'ghost' }, { label: 'Load', fn: go }]), m => toast(m)))); wrap.appendChild(f);
  if (V.dev) devJumps(wrap);
  wrap.appendChild(el('p', 'tip', `Terminus ${VERSION} · Vesper · saved on this device, with three daily copies`));
  modal('Menu', wrap, [{ label: 'How it works', cls: 'ghost', fn: help }, { label: 'Reports', cls: 'ghost', fn: Report.openReports }, { label: 'Send play log', cls: 'ghost', fn: () => PL.send(false, toast) }, { label: 'Resume' },
    { label: 'Reset progress', cls: 'danger', fn: () => modal('Reset everything?', 'This deletes Vesper and starts a new game in Sol. It can\'t be undone.', [{ label: 'Cancel', cls: 'ghost' }, { label: 'Reset', cls: 'danger', fn: () => { U.noSave = true; Keys.clearAll(); location.reload(); } }]) }]);
}
// Developer: Go to Vesper, at a jump point, at normal costs (shared with Sol's menu)
export function devJumps(wrap, carry) {
  wrap.appendChild(el('h4', 'sub', 'Go to Vesper <span>played by the bot to the point, normal costs</span>'));
  const r = el('div', 'row2'); r.style.gridTemplateColumns = '1fr 1fr 1fr';
  for (const [id, label] of [['trip', 'The trip'], ['arrival', 'Arrival'], ['worlds', 'Four worlds'], ['sky', 'Open sky'], ['perpetua', 'Perpetua'], ['last', 'Last stage']]) r.appendChild(btn(label, 'ghost sm', () => U.jump(id, carry)));
  wrap.appendChild(r);
}
function help() {
  modal('How it works', `<ol class="help"><li><b>Glass</b> pays for almost everything. The Glassworks makes it; Fornax sends more by Hauler.</li><li><b>People</b> wake from the Ark, then families grow. They need homes, food and water: each shows how many people it can support.</li><li><b>Launch</b>: nothing leaves or reaches Solace without a ship. One button, and it flies.</li><li><b>Scouts</b> make science. <b>Haulers</b> bring the worlds' goods home.</li><li><b>Four worlds</b>, each with four buildings, its own research and a proof that opens a stage of Perpetua.</li><li><b>Open the sky</b>: fill the four bars, then take the glass down.</li><li><b>Perpetua</b>: 72 parts in six stages, six places inside, then Cut the cord and leave.</li><li>Things keep running for 3 hours while you're away, up to 6 with Cisterns.</li></ol>`, [{ label: 'Got it' }]);
}
