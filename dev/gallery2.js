// Grim Frontier — v2 design proposals, side by side with what is in the game today. Developer page, not part of the game.
import { PARTS, ROCKETS, BUILDINGS } from '../js/data.js';
import * as Rn from '../js/render.js';
Rn.useLegacyArt(true);          // the gallery's 'now' cards keep the previous in-game art as the v1 reference
import * as A from '../js/art.js';
import * as A2 from '../js/art2.js';
import { ENGINES, MIRROR_RADS } from './designs/arkengines.js';
import * as LA from '../js/launchers.js';
import * as K from './kit.js';
import { drawArk2, ARK_BOX } from './designs/ark.js';
import { drawArk3 } from './designs/ark3.js';
import { drawJovus3, jovusExtent3, drawSkyhook3, skyhookExtent3 } from './designs/orbital3.js';
import { drawStation3, stationExtent3 } from './designs/station3.js';
import { drawBuilding3, V3_TYPES } from './designs/buildings3.js';
import { drawColony3, colonyLayout3 } from './designs/colony3.js';
import { drawColony7, colonyLayout7, COLONY7 } from './designs/colony7.js';
import { drawSolarTower, drawWindFarm } from './designs/power9.js';
import { drawSat2, drawModule2, MOD2, drawStation2, stationExtent2, drawPayload2, drawFreighter2 } from './designs/craft.js';
import { drawBuilding2 } from './designs/buildings.js';
import { drawColony2, colonyLayout2, WORLD2 } from './designs/colony.js';
import { drawLauncher2, familyHeight, FAMILY } from './designs/rockets.js';
import { drawJovus2, jovusExtent, drawSkyhook2, skyhookExtent } from './designs/orbital.js';

const $ = id => document.getElementById(id);
const main = $('main'), nav = $('nav');
const cards = [];
const dpr = Math.min(2, window.devicePixelRatio || 1);
const opt = () => ({ anim: $('anim').checked, light: $('light').checked, night: $('night').checked, fair: $('fair').checked, zoom: +$('scale').value });
export const REG = { section, card, pair, cards };

function section(id, title, text) {
  const s = document.createElement('section'); s.id = id;
  s.innerHTML = `<h2>${title}</h2><p>${text}</p><div class="grid"></div>`;
  main.appendChild(s);
  const a = document.createElement('a'); a.href = '#' + id; a.textContent = title; nav.appendChild(a);
  return s.querySelector('.grid');
}
function card(grid, name, info, W, H, draw, tag) {
  const c = document.createElement('div'); c.className = 'card' + (W === 0 ? ' wide' : '');
  const cv = document.createElement('canvas'); cv.style.width = W ? W + 'px' : '100%'; cv.style.height = H + 'px';
  c.style.width = W ? W + 2 + 'px' : '100%';
  c.appendChild(cv);
  const cap = document.createElement('div'); cap.className = 'cap';
  const vt = tag || 'v2', lbl = vt === 'now' ? 'v1' : vt;
  cap.innerHTML = `<b>${vt !== 'all' ? `<i class="tag ${vt}">${lbl}</i> ` : ''}${name}</b><span>${info || ''}</span>`;
  c.appendChild(cap); grid.appendChild(c);
  const ver = tag || 'v2'; c.dataset.key = name + '|' + (info || ''); c.dataset.ver = ver;
  cards.push({ el: c, cv, H, W, draw, name, info, tag: ver });
}
// a current/proposed pair, same size
function pair(grid, name, W, H, cur, prop, info = '', v3, v3tag = 'v3') {
  if (cur) card(grid, name, info, W, H, cur, 'now');
  card(grid, name, info, W, H, prop, 'v2');
  if (v3) card(grid, name, info, W, H, v3, v3tag);
}
// "latest only": in each group of versions of the same thing, keep only the newest
const RANK = { now: 0, v2: 2, v3: 3, v4: 4, v5: 5, v6: 6, v7: 7, v8: 8, v9: 9, v10: 10 };
// version filter: latest / all / v1 (now) / v2 / v3 / v4
function applyLatest() {
  const mode = $('show') ? $('show').value : 'latest', best = {};
  for (const c of cards) { const k = c.el.dataset.key, r = RANK[c.el.dataset.ver] ?? 1; best[k] = Math.max(best[k] ?? -1, r); }
  for (const c of cards) {
    const v = c.el.dataset.ver, r = RANK[v] ?? 1;
    let show = true;
    if (v === 'all') show = true;
    else if (v === 'game') show = mode === 'latest' || mode === 'all' || mode === 'game';
    else if (mode === 'game') show = false;
    else if (mode === 'latest') show = r >= best[c.el.dataset.key];
    else if (mode !== 'all') show = (mode === 'v1' ? v === 'now' : v === mode);
    c.el.style.display = show ? '' : 'none';
  }
  for (const sec of document.querySelectorAll('section')) {
    const any = [...sec.querySelectorAll('.card')].some(e => e.style.display !== 'none');
    sec.style.display = any ? '' : 'none';
  }
  try { const u = new URL(location); u.searchParams.set('show', mode); history.replaceState(null, '', u); } catch (e) {}
}
function scaleBar(ctx, x, y, k) {
  const opts = [1, 2, 5, 10, 20, 50, 100], m = opts.find(v => v * k > 50) || 100;
  ctx.fillStyle = 'rgba(236,231,220,0.6)'; ctx.fillRect(x, y, m * k, 1.5);
  ctx.font = "10px 'GF Mono', monospace"; ctx.fillText(`${m} m`, x + m * k + 6, y + 4);
}
export { scaleBar };

// ---------------------------------------------------------------- in the game now
// Every card here is drawn by the game's own drawing code (js/render.js and js/art2.js), exactly as it appears in play,
// so this section can never drift from the game. The sections below are design studies: their newest version is not
// always the one the game uses (the station's structure, for one, is drawn by the game itself).
{
  const g = section('ingame', 'In the game now', 'Drawn with the game\'s own code, exactly as you see it in play. Everything further down is a design study: its newest version is not always what the game uses.');
  const ROCKS = Object.keys(ROCKETS), stackOf = (rk, pay) => ROCKETS[rk].stack.flatMap(p => p === 'PAYLOAD' ? (pay ? [pay] : []) : [p]);
  card(g, 'Space station', 'core, labs, habitats, biosphere, airlock, observatory, depot · ring, truss, arm, capsule', 0, 360, (ctx, W, H, t, o) => {
    const v = { id: 'gal-st', kind: 'station', body: 'jovus', station: { modules: ['core', 'lab', 'hab', 'hab', 'lab', 'bio', 'air', 'obs', 'depot'] } };
    const k = W / 150 * o.zoom; ctx.save(); ctx.translate(W * 0.56, H * 0.5); Rn.drawStation(ctx, v, k, t, -1, null, 0, 0, 0); ctx.restore();
  }, 'game');
  card(g, 'Space station · ring close-up', 'spokes pass behind the drum and in front of it as the ring turns', 680, 420, (ctx, W, H, t, o) => {
    const v = { id: 'gal-st2', kind: 'station', body: 'jovus', station: { modules: ['core', 'lab', 'hab', 'hab', 'lab', 'bio', 'air', 'obs', 'depot'] } };
    const k = 9 * o.zoom; ctx.save(); ctx.translate(W * 0.5 + 34 * k * 0.62, H * 0.5); Rn.drawStation(ctx, v, k, t, -1, null, 0, 0, 0); ctx.restore();
  }, 'game');
  for (const m of ['core', 'lab', 'hab', 'bio', 'air', 'obs', 'depot']) card(g, `Station module · ${m}`, '', 260, 210, (ctx, W, H, t, o) => {
    const k = Math.min(26, (W - 40) / (m === 'core' ? 11.5 : 9)) * o.zoom; ctx.save(); ctx.translate(W / 2, H / 2 + 6); A2.stationModule(ctx, m, k, t, false, 3, o.night ? 1 : 0); ctx.restore();
  }, 'game');
  card(g, 'The Ark · complete', 'all six sections', 0, 380, (ctx, W, H, t, o) => {
    const k = W / 860 * o.zoom; ctx.save(); ctx.translate(W * 0.53, H / 2); A2.ark(ctx, k, { built: 6, t }); ctx.restore();
  }, 'game');
  card(g, 'The Ark · rings close-up', 'the far half and spokes pass behind the hull', 680, 420, (ctx, W, H, t, o) => {
    const k = 2.0 * o.zoom; ctx.save(); ctx.translate(W / 2 - 45 * k, H / 2); A2.ark(ctx, k, { built: 6, t }); ctx.restore();
  }, 'game');
  for (const [nm, wx, kk, note] of [['bridge & cargo', 218, 3.6, 'lander shuttle, cargo arm, sensor bar, laser link home'], ['drive', -372, 3, 'Daedalus-style pulsed fusion: pellet injector, igniters, chamber on shock absorbers, field coil'], ['habitat rings', 60, 2.2, 'counter-rotating rings, lift cars on the spokes, bearing drums'], ['tank farm & power', -170, 2.4, 'inspection drone, tracking solar wings'], ['bow shield', 330, 2.6, 'dust strikes flashing on the Whipple plates']])
    card(g, `The Ark · ${nm}`, note, 680, 420, (ctx, W, H, t, o) => { const k = kk * o.zoom; ctx.save(); ctx.translate(W / 2 - wx * k, H / 2); A2.ark(ctx, k, { built: 6, t }); ctx.restore(); }, 'game');
  card(g, 'Jovus Refinery', 'hub, skimmer, habitat, lab, depot', 680, 320, (ctx, W, H, t, o) => {
    const k = 9 * o.zoom; ctx.save(); ctx.translate(W * 0.62, H * 0.52); A2.orbitalBase(ctx, 'jovus', ['hub', 'skimmer', 'hab', 'lab', 'depot'], k, t, -1, null, 0, 0, 0, 0); ctx.restore();
  }, 'game');
  card(g, 'Aurelia Skyhook', 'hub, skimmer, habitat, lab, depot', 680, 320, (ctx, W, H, t, o) => {
    const k = 6 * o.zoom; ctx.save(); ctx.translate(W * 0.5, H * 0.42); A2.orbitalBase(ctx, 'aurelia', ['hub', 'skimmer', 'hab', 'lab', 'depot'], k, t, -1, null, 0, 0, 0, 0); ctx.restore();
  }, 'game');
  const colMods = { selene: ['hub', 'mine', 'hab', 'ice', 'lab', 'he3', 'habx'], rubra: ['hub', 'mine', 'hab', 'farm', 'ice', 'lab', 'habx'], ignis: ['hub', 'mine', 'solar', 'he3', 'hab', 'lab'] };
  for (const w of ['selene', 'rubra', 'ignis']) card(g, `${w[0].toUpperCase() + w.slice(1)} colony`, colMods[w].join(' '), 0, 280, (ctx, W, H, t, o) => {
    const mods = colMods[w], L = Rn.baseLayout(mods), span = (L.right - L.left) + 40, k = Math.min(9, W / span * 0.95) * o.zoom, gy = H - 40;
    const AW = A.WORLD_ART[w] || A.WORLD_ART.selene; ctx.fillStyle = AW && AW.ground ? AW.ground : '#3a3530'; ctx.fillRect(0, gy, W, H - gy);
    ctx.save(); ctx.translate(W / 2 - (L.left + L.right) / 2 * k, gy); Rn.drawLunarBase(ctx, mods, k, t, -1, null, 0, 0, 0, { world: w, pop: 30, night: o.night ? 1 : 0 }); ctx.restore(); scaleBar(ctx, 10, 16, k);
  }, 'game');
  for (const id of ['sat1', 'sat2', 'comm1']) card(g, `Satellite · ${PARTS[id].name}`, 'deployed', 220, 180, (ctx, W, H, t, o) => {
    ctx.save(); ctx.translate(W / 2, H / 2); A2.satellite(ctx, id, 26 * o.zoom, t, 1, o.night ? 1 : 0); ctx.restore();
  }, 'game');
  card(g, 'Launchers', ROCKS.join(' · '), 0, 520, (ctx, W, H, t, o) => {
    const hs = ROCKS.map(id => Rn.partsHeight(stackOf(id, 'sat1'), id)), maxH = Math.max(...hs), k = (H - 40) / maxH * o.zoom, gy = H - 20;
    ctx.fillStyle = 'rgba(236,231,220,0.12)'; ctx.fillRect(0, gy, W, 1);
    ROCKS.forEach((id, i) => { ctx.save(); ctx.translate(W * (i + 0.5) / ROCKS.length, gy); Rn.drawRocket(ctx, stackOf(id, 'sat1'), k * Rn.VIS, { rocket: id, fairing: o.fair }); ctx.restore(); });
  }, 'game');
}

// ---------------------------------------------------------------- Ark engine options (pick one)
{
  const g = section('arkeng', 'Ark engine options', 'Six very different main engines for the Ark, each at true scale (the ship is ~800 m long). The game uses option 3, the magnetic mirror.');
  ['orion', 'torch', 'mirror', 'ion', 'antimatter', 'fission'].forEach((id, i) => {
    const E = ENGINES[id];
    card(g, `Option ${i + 1} · ${E.name} · whole ship`, E.blurb, 0, 300, (ctx, W, H, t, o) => { const k = W / 1050 * o.zoom; ctx.save(); ctx.translate(W - 390 * k - 10, H / 2); A2.ark(ctx, k, { built: 6, t, engine: id }); ctx.restore(); }, 'game');
    card(g, `Option ${i + 1} · ${E.name} · close-up`, 'running, as it would look under way', 0, 440, (ctx, W, H, t, o) => { const k = W / 640 * o.zoom; ctx.save(); ctx.translate(W / 2 + 470 * k, H / 2); A2.ark(ctx, k, { built: 6, t, engine: id }); ctx.restore(); }, 'game');
  });
}

// ---------------------------------------------------------------- radiator options for the magnetic-mirror drive
{
  const g = section('arkrad', 'Ark radiator options (magnetic mirror)', 'Six ways to shed the fusion reactor\'s waste heat. The game uses 1, panels, until one is picked.');
  Object.entries(MIRROR_RADS).forEach(([id, R], i) => {
    card(g, `Radiators ${i + 1} · ${R.name}`, R.blurb, 0, 460, (ctx, W, H, t, o) => {
      const k1 = W / 1050 * o.zoom; ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H * 0.34); ctx.clip(); ctx.translate(W - 390 * k1 - 10, H * 0.17); A2.ark(ctx, k1, { built: 6, t, engine: 'mirror', rad: id }); ctx.restore();
      const k2 = W / 500 * o.zoom; ctx.save(); ctx.beginPath(); ctx.rect(0, H * 0.34, W, H * 0.66); ctx.clip(); ctx.translate(W / 2 + 440 * k2, H * 0.67); A2.ark(ctx, k2, { built: 6, t, engine: 'mirror', rad: id }); ctx.restore(); }, 'game');
  });
}

// ---------------------------------------------------------------- design language
{
  const g = section('language', 'Design language', 'One vocabulary for everything the program builds. ONE SUN upper left: every cylinder has a lit band, a terminator and a cool rim bounce. THREE MATERIALS do most of the work: bone composite (pressurised and hero hardware), graphite/carbon (structure, interstages, engine sections), steel (machinery). Gold and silver foil only on things that live in vacuum. ONE ORANGE STRIPE per object, the program chevron on hero buildings and boosters. RESOURCE BANDS only where they mean the resource (amber fuel, sage He-3, science blue). THREE TIERS OF DETAIL: silhouette, primary forms, and fine detail (seams, handrails, stencils, lights) that appears only when there are pixels for it. SHARED PARTS: the same docking ring, RCS quad, truss, radiator, solar wing, dish and nav lights everywhere, so a satellite, the station, the refinery and the Ark obviously come from the same program. LIGHTS: red port, green starboard, white strobe, warm windows; nothing else glows except real heat.');
  card(g, 'Branding', 'the mark · the name · the stripe · serials', 0, 190, function brand(ctx, W, H, t, o) {
    const k = 22; ctx.save(); ctx.translate(20, 0);
    K.mark(ctx, 2, 3.2, 3, k);
    K.stencil(ctx, 'GRIM FRONTIER', 4.4, 3.2, k, 1.6, [236, 231, 220], 0.95, 'left');
    ctx.fillStyle = 'rgba(236,231,220,0.55)'; ctx.font = "11px 'GF Mono', monospace";
    ctx.fillText('THE MARK: an ascending chevron in signal orange. Once per hero object (booster, station core, colony hub, refinery, skyhook, Ark, hero buildings).', 0, 6.2 * k);
    ctx.fillText('THE NAME: Barlow Condensed caps, letter-spaced, graphite on light hulls, bone on dark. Beside the mark or alone, never inside it.', 0, 6.95 * k);
    ctx.fillText('THE STRIPE: one thin orange band per object, under the interstage, along a hull or a roofline. Never two, never wide.', 0, 7.7 * k);
    ctx.fillText('SERIALS: GF-xx stencils for craft and facilities (GF-04 Jovus, GF-LC1 Launch Complex). Resource colours only for resources.', 0, 8.45 * k);
    K.cylH(ctx, 32, 2.8, 14, 2.6, K.C.bone, k, { seg: 3.5 }); K.stripe(ctx, 32, 3.6, 14, 0.12, k); K.mark(ctx, 34, 2.4, 0.9, k); K.stencil(ctx, 'GF STATION', 35, 2.4, k, 0.5, [70, 70, 70], 0.85);
    K.block(ctx, 48, 0.9, 9, 4, K.C.graphite, k); ctx.fillStyle = K.rgba(K.C.orange); ctx.fillRect(48 * k, 0.9 * k, 9 * k, 0.25 * k); K.mark(ctx, 49.4, 3.4, 1.1, k); K.stencil(ctx, 'GF-LC1', 50.4, 3.4, k, 0.6, [190, 186, 176], 0.85);
    ctx.restore();
  }, 'all');
  card(g, 'Finish', 'left: v4 · middle: v5 gritty (dropped) · right: v6 clean and minimal', 0, 230, (ctx, W, H, t, o) => {
    const k = 9, demo = c => {
      K.cylV(c, 4, 15, 3.6, 13, K.C.bone, k, { seg: 2.2, dome: 0.4 }); K.stripe(c, 2.2, 6.4, 3.6, 0.15, k); K.mark(c, 4, 9, 1.6, k);
      K.bell(c, 4, 15, 1, 2.4, 1.8, k); K.sphere(c, 10.5, 12.5, 2.6, K.C.bone, k); K.block(c, 14.5, 7, 9, 8, K.C.concrete, k);
      K.windows(c, 15.5, 9, 6, 1.3, k); K.cylH(c, 25, 11, 12, 3, K.C.bone, k, { seg: 2, end: 'both' }); K.solarArray(c, 41, 2, 13, 2.2, k, 1);
    };
    const w3 = W / 3;
    ctx.save(); ctx.translate(14, 0); K.setStyle(3); demo(ctx); ctx.restore();
    ctx.save(); ctx.translate(w3 + 14, 0); K.setStyle(5); try { K.finish(ctx, demo, { mode: 'rocket', seed: 3 }); } finally { K.setStyle(3); } ctx.restore();
    ctx.save(); ctx.translate(2 * w3 + 14, 0); K.setStyle(6); try { K.finish(ctx, demo, { clean: true }); } finally { K.setStyle(3); } ctx.restore();
    ctx.fillStyle = 'rgba(236,231,220,0.12)'; ctx.fillRect(w3, 10, 1, H - 20); ctx.fillRect(2 * w3, 10, 1, H - 20);
  }, 'all');
  card(g, 'Palette', 'materials and signal colours', 0, 150, (ctx, W, H) => {
    const sw = [['bone', K.C.bone], ['graphite', K.C.graphite], ['carbon', K.C.carbon], ['steel', K.C.steel], ['steel dark', K.C.steelD], ['gold foil', K.C.gold], ['silver foil', K.C.silver], ['solar cell', K.C.cell], ['radiator', K.C.radiator], ['concrete', K.C.concrete], ['orange · ours', K.C.orange], ['fuel', K.C.fuel], ['He-3', K.C.he3], ['science', K.C.sci], ['window', K.C.warm], ['hazard', K.C.hazard]];
    const w = Math.min(110, (W - 20) / sw.length);
    sw.forEach(([n, c], i) => { ctx.fillStyle = K.rgba(c); ctx.fillRect(10 + i * w, 14, w - 6, 80); ctx.fillStyle = 'rgba(236,231,220,0.7)'; ctx.font = "10px 'GF Mono', monospace"; ctx.fillText(n, 10 + i * w, 110); });
  }, 'all');
  card(g, 'Shared components', 'cylinder · sphere · foil · truss · radiator · solar wing · dish · docking ring · RCS · nav lights · windows · stencil · stripe · bell · hazard', 0, 230, (ctx, W, H, t, o) => {
    const k = 14 * o.zoom; let x = 1.5; const y = 7.5; ctx.save(); ctx.translate(10, 0);
    const lab = (txt, xx) => { ctx.fillStyle = 'rgba(236,231,220,0.6)'; ctx.font = "10px 'GF Mono', monospace"; ctx.fillText(txt, xx * k, 14.4 * k); };
    K.cylV(ctx, x, 12, 2.2, 8, K.C.bone, k, { seg: 2, dome: 0.4 }); lab('cylinder', x - 1); x += 3.4;
    K.sphere(ctx, x + 1, 9, 1.8, K.C.bone, k); lab('sphere', x - 0.2); x += 4.4;
    K.foil(ctx, x, 5, 2.4, 6, k, 3, true); K.foil(ctx, x + 2.6, 5, 1.2, 6, k, 5, false); lab('foil', x); x += 4.8;
    K.truss(ctx, x, 12, x + 6, 4, 1, k, K.C.steel); lab('truss', x); x += 7;
    K.radiator(ctx, x, 4, 2.4, 7.5, k); lab('radiator', x - 0.2); x += 3.6;
    K.solarWing(ctx, x, 8, 7, 2, k, 1, true); lab('solar wing', x); x += 8.4;
    K.dish(ctx, x + 1.5, 8, 2.2, k, -0.6); lab('dish', x); x += 5;
    K.port(ctx, x, 8, k, 0, 2); lab('port', x - 0.4); x += 2.6;
    K.rcs(ctx, x + 0.5, 8, k); lab('RCS', x - 0.1); x += 2.4;
    K.navLight(ctx, x, 6, k, 'red', 0.5); K.navLight(ctx, x + 1, 6, k, 'green', 0.5); K.navLight(ctx, x + 2, 6, k, 'strobe', 0.01); lab('lights', x - 0.2); x += 3.6;
    K.block(ctx, x, 5, 4, 3.4, K.C.bone, k); K.windows(ctx, x + 0.4, 6, 4, 0.9, k, 0.5, 0.4, 3); K.stripe(ctx, x, 7.5, 4, 0.15, k); K.stencil(ctx, 'GF-01', x + 0.4, 9.6, k, 0.6, [200, 196, 186], 0.8); lab('windows · stripe', x - 0.4); x += 5;
    K.bell(ctx, x + 1, 5, 0.6, 1.8, 3, k); lab('bell', x + 0.2); x += 3.2;
    K.hazard(ctx, x, 7, 4, 0.8, k); lab('hazard', x);
    ctx.restore();
  }, 'all');
}

// ---------------------------------------------------------------- the Ark
{
  const g = section('ark', 'Exodus Ark', 'Lineage: Venture Star (Avatar), Discovery One (2001), Endurance (Interstellar). One long tensioned spine; the fusion drive aft behind a shadow shield; four great radiator wings; a He-3/deuterium tank farm in silver foil; two counter-rotating cryo rings around a crew drum; colony-kit cargo frames; the command hull with its deep-space dish; a layered Whipple dust shield on the bow. Build order and ghost outlines show the whole ship from day one.');
  const E = ARK_BOX;
  const fit = (W, H) => Math.min(W / (E.right - E.left) * 0.94, H / (E.bottom - E.top) * 0.92);
  for (const [built, cur, nm] of [[0, 0, 'keel going up'], [3, 3, 'rings under construction'], [6, -1, 'complete']]) {
    pair(g, 'Ark · ' + nm, 680, 280, (ctx, W, H, t) => {
      const k = fit(W, H); ctx.save(); ctx.translate(W / 2 - (-440 + 340) / 2 * k, H / 2); A.drawArk(ctx, k, { built, cur: cur < 0 ? -1 : cur, t, prog: 0.5 }); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
    }, (ctx, W, H, t, o) => {
      const k = fit(W, H) * o.zoom; ctx.save(); ctx.translate(W / 2 - (E.left + E.right) / 2 * k, H / 2); drawArk2(ctx, k, { built, cur, prog: 0.5, t }); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
    }, '', (ctx, W, H, t, o) => {
      const k = fit(W, H) * o.zoom; ctx.save(); ctx.translate(W / 2 - (E.left + E.right) / 2 * k, H / 2); drawArk3(ctx, k, { built, cur, prog: 0.5, t }); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
    });
  }
  // close-ups at hero distance
  for (const [nm, cx, span] of [['drive and radiators', -330, 240], ['tank farm', -140, 170], ['cryo rings', 45, 220], ['command hull and shield', 284, 190]]) {
    card(g, 'Ark close-up · ' + nm, '', 520, 300, (ctx, W, H, t, o) => {
      const k = W / span * o.zoom; ctx.save(); ctx.translate(W / 2 - cx * k, H / 2); drawArk2(ctx, k, { built: 6, cur: -1, t }); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
    }, 'v2');
    card(g, 'Ark close-up · ' + nm, '', 520, 300, (ctx, W, H, t, o) => {
      const k = W / span * o.zoom; ctx.save(); ctx.translate(W / 2 - cx * k, H / 2); drawArk3(ctx, k, { built: 6, cur: -1, t }); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
    }, 'v3');
  }
}

// ---------------------------------------------------------------- orbital colonies
{
  const g = section('orbital', 'Jovus refinery & Aurelia skyhook', 'Two different places, two different machines (today both share one drawing). JOVUS: heavy industry in a radiation belt; a magnetic shield torus round the crew drum, skimmer lifting-bodies in cradles under the spine, distillation columns, sage He-3 and amber fuel spheres, splayed radiator fans; darker, weathered. AURELIA: a tether station over a cloud world; tether into the cloud tops with a scoop kite at the tip, ballast up-tether, gold sunshade on the sunward side, climbers riding the tether.');
  for (const mods of [['hub', 'skimmer', 'hab'], ['hub', 'skimmer', 'hab', 'lab', 'depot', 'skimmer', 'hab']]) {
    pair(g, `Jovus refinery · ${mods.length} modules`, 560, 300, (ctx, W, H, t) => {
      const span = 14 + mods.length * 8 + 40, k = Math.min(8, W / span * 0.8); ctx.save(); ctx.translate(W / 2, H / 2); Rn.drawOrbitalBase(ctx, mods, k, t, -1, null, 0, 0, 0, 40); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
    }, (ctx, W, H, t, o) => {
      const E = jovusExtent(mods), k = Math.min(W / (E.right - E.left), H / (E.bottom - E.top)) * 0.9 * o.zoom;
      ctx.save(); ctx.translate(W / 2 - (E.left + E.right) / 2 * k, H / 2 - (E.top + E.bottom) / 2 * k); drawJovus2(ctx, mods, k, t); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
    }, mods.join(' '), (ctx, W, H, t, o) => {
      const E = jovusExtent3(mods), k = Math.min(W / (E.right - E.left), H / (E.bottom - E.top)) * 0.92 * o.zoom;
      ctx.save(); ctx.translate(W / 2 - (E.left + E.right) / 2 * k, H / 2 - (E.top + E.bottom) / 2 * k); drawJovus3(ctx, mods, k, t); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
    });
  }
  const am = ['hub', 'skimmer', 'hab', 'lab', 'depot'];
  pair(g, 'Aurelia skyhook · 5 modules', 420, 560, (ctx, W, H, t) => {
    const span = 14 + am.length * 8 + 40, k = Math.min(8, W / span * 0.8); ctx.save(); ctx.translate(W / 2, H / 3); Rn.drawOrbitalBase(ctx, am, k, t, -1, null, 0, 0, 0, 40); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
  }, (ctx, W, H, t, o) => {
    const E = skyhookExtent(am), k = Math.min(W / (E.right - E.left), H / (E.bottom - E.top)) * 0.92 * o.zoom;
    ctx.save(); ctx.translate(W / 2, H / 2 - (E.top + E.bottom) / 2 * k); drawSkyhook2(ctx, am, k, t); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
  }, am.join(' '), (ctx, W, H, t, o) => {
    const E = skyhookExtent3(am, 120), k = Math.min(W / (E.right - E.left), H / (E.bottom - E.top)) * 0.92 * o.zoom;
    ctx.save(); ctx.translate(W / 2, H / 2 - (E.top + E.bottom) / 2 * k); drawSkyhook3(ctx, am, k, t, { tether: 120 }); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
  });
  card(g, 'Aurelia skyhook · hub close-up', '', 420, 560, (ctx, W, H, t, o) => {
    const k = W / 70 * o.zoom; ctx.save(); ctx.translate(W / 2, H / 2); drawSkyhook2(ctx, am, k, t); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
  }, 'v2');
  card(g, 'Aurelia skyhook · hub close-up', '', 420, 560, (ctx, W, H, t, o) => {
    const k = W / 50 * o.zoom; ctx.save(); ctx.translate(W / 2, H * 0.35); drawSkyhook3(ctx, am, k, t, { tether: 40 }); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
  }, 'v3');
}

// ---------------------------------------------------------------- satellites
{
  const g = section('sats', 'Satellites', 'Each bird is a real class of spacecraft. SURVEY: an Earth-observation bus in gold and silver foil, nadir camera, one three-panel wing. SCIENCE: a space telescope with a sunshade and an aperture door that swings open. COMM: a geostationary bus with mirror-tile radiators, two long wings and two big gold mesh reflectors that swing out. Shown stowed (as released), opening and deployed, at one scale (each fits the fairing it rode in).');
  for (const id of ['sat1', 'sat2', 'comm1']) {
    card(g, PARTS[id].name, 'now · deployed', 220, 220, (ctx, W, H, t) => { const k = 13; ctx.save(); ctx.translate(W / 2, H / 2); Rn.drawSat(ctx, id, k, t); ctx.restore(); scaleBar(ctx, 10, H - 12, k); }, 'now');
    for (const [f, nm] of [[0, 'stowed'], [0.5, 'opening'], [1, 'deployed']]) card(g, PARTS[id].name, nm, 220, 220, (ctx, W, H, t, o) => { const k = 13 * o.zoom; ctx.save(); ctx.translate(W / 2, H / 2); drawSat2(ctx, id, k, t, f); ctx.restore(); scaleBar(ctx, 10, H - 12, k); }, 'v2');
  }
}

// ---------------------------------------------------------------- station
{
  const g = section('station', 'Station', 'Modules share one hull language: bone hull, quilted micrometeoroid blankets, gold handrails, graphite berthing rings, one resource band where it means something (science blue on the lab, amber on the depot). The habitat is an inflatable (it flies up folded and swells to 4 m). Truss, radiators and solar wings grow with the station; two habitats add a spinning ring; a crew capsule docks at the forward port; Canadarm walks the truss.');
  for (const m of ['core', 'lab', 'hab', 'depot']) {
    card(g, 'Module · ' + m, 'now', 220, 150, (ctx, W, H, t) => { const k = 26; ctx.save(); ctx.translate(W / 2, H / 2); A.stationModule(ctx, m, k * Rn.STATION_VIS, t, false, 1); ctx.restore(); }, 'now');
    card(g, 'Module · ' + m, `${MOD2[m].L} × ${MOD2[m].D} m`, 220, 150, (ctx, W, H, t, o) => { const k = 26 * o.zoom; ctx.save(); ctx.translate(W / 2, H / 2); drawModule2(ctx, m, k, t, 1); ctx.restore(); }, 'v2');
  }
  const sets = [['core', 'lab'], ['core', 'lab', 'hab', 'depot'], ['core', 'lab', 'hab', 'depot', 'lab', 'hab', 'depot', 'lab'], ['core', 'lab', 'hab', 'depot', 'lab', 'hab', 'depot', 'lab', 'hab', 'depot', 'lab', 'hab', 'lab', 'depot']];
  sets.forEach((mods, i) => pair(g, `Station · ${mods.length} modules`, 680, 300, (ctx, W, H, t) => {
    const L = Rn.stationLayout(mods), span = (L.right - L.left + 40) * Rn.STATION_VIS, k = Math.min(9, W / span * 0.9);
    ctx.save(); ctx.translate(W / 2, H / 2 + 10); Rn.drawStation(ctx, { id: 'n' + i, kind: 'station', body: 'gal', station: { modules: mods } }, k, t, -1, null, 0, 0, 0); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
  }, (ctx, W, H, t, o) => {
    const E = stationExtent2(mods), k = Math.min(W / (E.right - E.left), H / (E.bottom - E.top)) * 0.9 * o.zoom;
    ctx.save(); ctx.translate(W / 2 - (E.left + E.right) / 2 * k, H / 2 - (E.top + E.bottom) / 2 * k); drawStation2(ctx, mods, k, t); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
  }, '', (ctx, W, H, t, o) => {
    const E = stationExtent3(mods), k = Math.min(W / (E.right - E.left), H / (E.bottom - E.top)) * 0.9 * o.zoom;
    ctx.save(); ctx.translate(W / 2 - (E.left + E.right) / 2 * k, H / 2 - (E.top + E.bottom) / 2 * k); drawStation3(ctx, mods, k, t); ctx.restore(); scaleBar(ctx, 10, H - 12, k);
  }));
}

// ---------------------------------------------------------------- payloads and freighter
{
  const g = section('payloads', 'Payloads in the stack', 'With the fairing off you see the real thing, stowed on its adapter: the satellite with its wings folded, the station module on its berthing ring with a grapple fixture for the arm, the surface module tucked on a descent frame with its legs folded, so every launch looks like what it carries.');
  const ids = Object.keys(PARTS).filter(id => PARTS[id].cat === 'payload');
  for (const id of ids) card(g, PARTS[id].name, id, 140, 200, (ctx, W, H, t, o) => {
    const k = 22 * o.zoom, gy = H - 16; ctx.fillStyle = 'rgba(236,231,220,0.12)'; ctx.fillRect(0, gy, W, 1);
    ctx.save(); ctx.translate(W / 2, gy); drawPayload2(ctx, id, k, t); ctx.restore();
  }, 'v2');
  pair(g, 'Cargo freighter', 260, 300, (ctx, W, H, t) => { const k = 18; ctx.fillStyle = 'rgba(236,231,220,0.12)'; ctx.fillRect(0, H - 20, W, 1); ctx.save(); ctx.translate(W / 2, H - 20); LA.drawFreighter(ctx, k * Rn.VIS * 0.95 / 2, { legs: 1, time: t }); ctx.restore(); }, (ctx, W, H, t, o) => {
    const k = 18 * o.zoom; ctx.fillStyle = 'rgba(236,231,220,0.12)'; ctx.fillRect(0, H - 20, W, 1); ctx.save(); ctx.translate(W / 2, H - 20); drawFreighter2(ctx, k, t); ctx.restore(); scaleBar(ctx, 10, 14, k);
  });
}

// ---------------------------------------------------------------- base buildings
{
  const g = section('buildings', 'Base buildings', 'Each building is now a believable facility drawn in metres: the Assembly Hall as a VAB with high-bay doors open on a stage inside; the pad with deluge water tower, lightning masts and propellant spheres; a dome observatory with a turning slit; a mine with headframes and spinning sheave wheels, hoist house, conveyor and mill; the fuel plant with Horton spheres, columns and a guyed flare; single-axis solar trackers following the sun with a substation; a Deep-Space-Network dish on a wheel-and-track mount; a tank farm in its bund; a boneyard of recovered stages under a magnet crane; landing pads with standing lifters. Concrete aprons and fences ground every plot.');
  const stack = (rk, pay) => ROCKETS[rk].stack.flatMap(p => p === 'PAYLOAD' ? (pay ? [pay] : []) : [p]);
  const NAMES = { pad: 'Launch Pad', hangar: 'Assembly Hall', obs: 'Observatory', complex: 'Launch Complex' };
  const types = [['pad', [1, 3, 5]], ['hangar', [1, 3, 5]], ['obs', [1, 3, 5]], ['mine', [1, 10, 25]], ['fuel', [1, 10, 25]], ['solar', [1, 10, 25]], ['track', [1, 10, 25]], ['store', [1, 10, 25]], ['salvage', [1, 10, 25]], ['complex', [1, 2, 4]]];
  for (const [type, levels] of types) for (const L of levels) {
    const name = (BUILDINGS[type] && BUILDINGS[type].name) || NAMES[type];
    pair(g, name, 270, 340, (ctx, W, H, t, o) => {
      const gy = H - 30; ctx.fillStyle = o.night ? '#0b0d10' : '#2a2f34'; ctx.fillRect(0, gy, W, H - gy);
      ctx.save(); ctx.translate(W / 2, gy); ctx.scale(1.05, 1.05); Rn.drawBuilding(ctx, type, L, t, 1, type === 'pad' ? stack('pathfinder', 'sat1') : null, false, null); ctx.restore();
    }, (ctx, W, H, t, o) => {
      const gy = H - 30; ctx.fillStyle = o.night ? '#0b0d10' : '#2a2f34'; ctx.fillRect(0, gy, W, H - gy);
      const rk = L >= 4 ? 'workhorse' : 'pathfinder', st = stack(rk, rk === 'workhorse' ? 'mlab' : 'sat1'), rh = Rn.partsHeight(st, rk) * Rn.VIS;
      const tall = type === 'pad' ? rh + 22 : type === 'hangar' ? 36 + L * 9 : 50;
      const k = Math.min(W / 66, (gy - 12) / tall) * o.zoom;
      K.setDetailBias(1.8);
      ctx.save(); ctx.translate(W / 2, gy); drawBuilding2(ctx, type, L, k, t, { rocketH: rh, drawRocket: (c, kk) => Rn.drawRocket(c, st, kk * Rn.VIS, { rocket: rk }) }); ctx.restore();
      K.setDetailBias(1);
      scaleBar(ctx, 10, 14, k);
    }, 'level ' + L, V3_TYPES.includes(type) ? (ctx, W, H, t, o) => {
      const gy = H - 30; ctx.fillStyle = o.night ? '#0b0d10' : '#2a2f34'; ctx.fillRect(0, gy, W, H - gy);
      const k = Math.min(W / 66, (gy - 12) / 50) * o.zoom;
      K.setDetailBias(1.8); ctx.save(); ctx.translate(W / 2, gy); drawBuilding3(ctx, type, L, k, t); ctx.restore(); K.setDetailBias(1);
      scaleBar(ctx, 10, 14, k);
    } : null, type === 'complex' ? 'v4' : 'v3');
  }
  // v9 power: A. a solar tower replaces the solar farm; B. a wind farm as the alternative
  const v9 = (draw) => (ctx, W, H, t, o) => {
    const gy = H - 30; ctx.fillStyle = o.night ? '#0b0d10' : '#2a2f34'; ctx.fillRect(0, gy, W, H - gy);
    const k = Math.min(W / 66, (gy - 12) / 58) * o.zoom, ps = K.style(); K.setStyle(9); K.setTime(t); K.setDetailBias(1.8);
    try { K.finish(ctx, c => { c.save(); c.translate(W / 2, gy); draw(c, k, t); c.restore(); }, { clean: true }); } finally { K.setStyle(ps); K.setDetailBias(1); }
    scaleBar(ctx, 10, 14, k);
  };
  for (const L of [1, 10, 25]) { card(g, BUILDINGS.solar.name, 'level ' + L, 270, 340, v9((c, k, t) => drawSolarTower(c, L, k, t)), 'v9'); cards[cards.length - 1].explicit = true; }
  for (const L of [1, 10, 25]) card(g, 'Wind Farm · option B', 'level ' + L, 270, 340, v9((c, k, t) => drawWindFarm(c, L, k, t)), 'v9');
}

// ---------------------------------------------------------------- rockets
{
  const g = section('rockets', 'Launchers', 'One family resemblance: off-white tanks with weld rings and a cable raceway, graphite thrust section and carbon interstage, the stripe under the interstage, the program mark and a vertical GRIM FRONTIER low on the booster, grid fins and carbon legs on everything that flies home, an ogive fairing with its separation line and acoustic vents. The sounding rocket keeps a classic roll-pattern nose. Frost bands appear while fuelled. All at one scale.');
  const stack = (rk, pay) => ROCKETS[rk].stack.flatMap(p => p === 'PAYLOAD' ? (pay ? [pay] : []) : [p]);
  const ids = ['sounding', 'pathfinder', 'workhorse', 'voyager', 'colossus'];
  const maxH = Math.max(...ids.map(familyHeight), 90);
  for (const id of ids) {
    const pay = { pathfinder: 'sat1', workhorse: 'mlab', voyager: 'sat2', colossus: 'rubra_hub' }[id];
    pair(g, FAMILY[id].name, 170, 520, (ctx, W, H, t, o) => { const k = (H - 40) / maxH, gy = H - 20; ctx.fillStyle = 'rgba(236,231,220,0.12)'; ctx.fillRect(0, gy, W, 1); ctx.save(); ctx.translate(W / 2, gy); Rn.drawRocket(ctx, stack(id, pay), k * Rn.VIS, { rocket: id, fairing: true }); ctx.restore(); },
      (ctx, W, H, t, o) => { const k = (H - 40) / maxH * o.zoom, gy = H - 20; ctx.fillStyle = 'rgba(236,231,220,0.12)'; ctx.fillRect(0, gy, W, 1); ctx.save(); ctx.translate(W / 2, gy); drawLauncher2(ctx, id, k, t, { fuelled: o.fair }); ctx.restore(); }, `${familyHeight(id).toFixed(0)} m`);
  }
  for (const id of ['pathfinder', 'workhorse']) card(g, FAMILY[id].name + ' · close-up', 'booster top and interstage', 340, 520, (ctx, W, H, t, o) => {
    const k = 14 * o.zoom * (id === 'workhorse' ? 0.6 : 1); ctx.save(); ctx.translate(W / 2, H + familyHeight(id) * 0.35 * k); drawLauncher2(ctx, id, k, t, { fuelled: true }); ctx.restore();
  }, 'v2');
}

// ---------------------------------------------------------------- colonies
{
  const g = section('colonies', 'Surface colonies', 'One module set dressed for each world: pressurised modules in the program\'s bone composite, half buried under berms of local regolith bags for radiation shielding, joined by pressurised tunnels; industry in graphite steel with its resource band; the hub with the stripe and comms mast. Selene grey, Rubra rust, Ignis basalt.');
  const full = { selene: ['hub', 'mine', 'hab', 'ice', 'lab', 'he3', 'hab'], rubra: ['hub', 'mine', 'hab', 'farm', 'ice', 'lab', 'hab'], ignis: ['hub', 'mine', 'solar', 'he3', 'hab', 'lab'] };
  for (const w of ['selene', 'rubra', 'ignis']) {
    const mods = full[w];
    pair(g, `${w[0].toUpperCase() + w.slice(1)} · ${mods.length} modules`, 680, 260, (ctx, W, H, t) => {
      const L = Rn.baseLayout(mods), span = (L.right - L.left) + 50, k = Math.min(8, W / span * 0.9), gy = H - 40;
      const AW = A.WORLD_ART[w] || A.WORLD_ART.selene; ctx.fillStyle = AW && AW.ground ? AW.ground : '#3a3530'; ctx.fillRect(0, gy, W, H - gy);
      ctx.save(); ctx.translate(W / 2 - (L.left + L.right) / 2 * k, gy); Rn.drawLunarBase(ctx, mods, k, t, -1, null, 0, 0, 0, { world: w, pop: 30 }); ctx.restore(); scaleBar(ctx, 10, 16, k);
    }, (ctx, W, H, t, o) => {
      const L = colonyLayout2(mods), k = W / (L.width + 20) * o.zoom, gy = H - 40;
      if (WORLD2[w].sky) { const sg = ctx.createLinearGradient(0, 0, 0, gy); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, K.rgba(WORLD2[w].sky, 0.35)); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, gy); }
      ctx.save(); ctx.translate(W / 2, gy); drawColony2(ctx, mods, k, t, w); ctx.restore(); scaleBar(ctx, 10, 16, k);
    }, mods.join(' '), (ctx, W, H, t, o) => {
      const L = colonyLayout3(mods), k = W / (L.width + 10) * o.zoom, gy = H - 40;
      if (WORLD2[w].sky) { const sg = ctx.createLinearGradient(0, 0, 0, gy); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, K.rgba(WORLD2[w].sky, 0.35)); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, gy); }
      ctx.save(); ctx.translate(W / 2, gy); drawColony3(ctx, mods, k, t, w); ctx.restore(); scaleBar(ctx, 10, 16, k);
    });
  }
  card(g, 'Rubra · close-up', 'hub, habitat, greenhouse', 680, 300, (ctx, W, H, t, o) => {
    const mods = ['hub', 'hab', 'farm', 'lab']; const L = colonyLayout2(mods), k = W / (L.width + 6) * o.zoom, gy = H - 30;
    ctx.save(); ctx.translate(W / 2, gy); drawColony2(ctx, mods, k, t, 'rubra'); ctx.restore(); scaleBar(ctx, 10, 16, k);
  }, 'v2');
  card(g, 'Rubra · close-up', 'hub, habitat, greenhouse', 680, 300, (ctx, W, H, t, o) => {
    const mods = ['hub', 'hab', 'farm', 'lab']; const L = colonyLayout3(mods), k = W / (L.width - 8) * o.zoom, gy = H - 30;
    const sg = ctx.createLinearGradient(0, 0, 0, gy); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, K.rgba(WORLD2.rubra.sky, 0.35)); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, gy);
    ctx.save(); ctx.translate(W / 2 + 8 * k, gy); drawColony3(ctx, mods, k, t, 'rubra'); ctx.restore(); scaleBar(ctx, 10, 16, k);
  }, 'v3');
  // v7: a fuller, planned outpost per world, drawn clean (v6 finish); replaces each world's earlier card
  const clean = (draw, cache) => (ctx, W, H, t, o) => { const ps = K.style(), tg = Math.max(6, ps); K.setStyle(tg); K.setDetailBias(tg >= 8 ? 1.15 : 0.8);
    try { K.finish(ctx, c2 => draw(c2, W, H, t, o), { clean: true, cache }); } finally { K.setStyle(ps); K.setDetailBias(1); } };
  const sky = (ctx, w, W, gy) => { if (WORLD2[w].sky) { const sg = ctx.createLinearGradient(0, 0, 0, gy); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, K.rgba(WORLD2[w].sky, 0.35)); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, gy); } };
  const grid = g.querySelector('.grid');
  for (const w of ['selene', 'rubra', 'ignis']) {
    const S = COLONY7[w], mods = full[w], oldKey = `${w[0].toUpperCase() + w.slice(1)} · ${mods.length} modules|${mods.join(' ')}`;
    const n0 = cards.length;
    card(g, `${w[0].toUpperCase() + w.slice(1)} · outpost`, [S.power, ...S.core, ...S.yard, 'pad'].join(' '), 0, 300, clean((ctx, W, H, t, o) => {
      const L = colonyLayout7(w), k = W / (L.width + 8) * o.zoom, gy = H - 34;
      sky(ctx, w, W, gy); ctx.save(); ctx.translate(W / 2, gy); drawColony7(ctx, w, k, t); ctx.restore(); scaleBar(ctx, 10, 16, k);
    }, {}), 'v7');
    cards[n0].el.dataset.key = oldKey;
    const old = cards.find(c => c.el.dataset.key === oldKey && c !== cards[n0]); if (old) old.el.after(cards[n0].el);
  }
  // v10: the outposts redrawn per world (own landscapes, sky objects, shadows, a lava tube, a survey helicopter)
  const clean10 = (draw, cache) => (ctx, W, H, t, o) => { const ps = K.style(); K.setStyle(10); K.setTime(t); K.setDetailBias(1.2);
    try { K.finish(ctx, c2 => draw(c2, W, H, t, o), { clean: true, cache }); } finally { K.setStyle(ps); K.setDetailBias(1); } };
  for (const w of ['selene', 'rubra', 'ignis']) {
    const mods = full[w], oldKey = `${w[0].toUpperCase() + w.slice(1)} · ${mods.length} modules|${mods.join(' ')}`;
    card(g, `${w[0].toUpperCase() + w.slice(1)} · outpost`, 'own landscape, sky, shadows and kit', 0, 330, clean10((ctx, W, H, t, o) => {
      const L = colonyLayout7(w), k = W / (L.width + 8) * o.zoom, gy = H - 34;
      sky(ctx, w, W, gy); ctx.save(); ctx.translate(W / 2, gy); drawColony7(ctx, w, k, t); ctx.restore(); scaleBar(ctx, 10, 16, k);
    }, {}), 'v10');
    cards[cards.length - 1].el.dataset.key = oldKey; cards[cards.length - 1].explicit = true;
  }
  for (const [w, nm, f0, f1] of [['selene', 'Selene · polar base', 0, 0.45], ['rubra', 'Rubra · yard and survey pad', 0.5, 0.85], ['ignis', 'Ignis · the lava tube', 0.08, 0.45], ['rubra', 'Rubra · landing pad', 0.84, 1]]) {
    card(g, nm, 'v10 close-up', 680, 340, clean10((ctx, W, H, t, o) => {
      const L = colonyLayout7(w), x0 = -L.width / 2, a = x0 + L.width * f0, b = x0 + L.width * f1, k = W / (b - a) * o.zoom, gy = H - 34;
      sky(ctx, w, W, gy); ctx.save(); ctx.translate(W / 2 - (a + b) / 2 * k, gy); drawColony7(ctx, w, k, t); ctx.restore(); scaleBar(ctx, 10, 16, k);
    }, {}), 'v10');
  }
  // close-ups at a readable scale
  for (const [w, nm, info, f0, f1] of [['selene', 'Selene · close-up', 'reactor, solar masts, garage, habs', 0, 0.42], ['rubra', 'Rubra · close-up', 'hub, habitat, greenhouse', 0.12, 0.5], ['rubra', 'Rubra · landing pad', 'the Cargo Freighter, same ship as the launch complex', 0.84, 1], ['ignis', 'Ignis · close-up', 'foundry, mine, He-3', 0.5, 0.82]]) {
    const n0 = cards.length;
    card(g, nm, info, 680, 320, clean((ctx, W, H, t, o) => {
      const L = colonyLayout7(w), x0 = -L.width / 2, a = x0 + L.width * f0, b = x0 + L.width * f1, k = W / (b - a) * o.zoom, gy = H - 34;
      sky(ctx, w, W, gy); ctx.save(); ctx.translate(W / 2 - (a + b) / 2 * k, gy); drawColony7(ctx, w, k, t); ctx.restore(); scaleBar(ctx, 10, 16, k);
    }, {}), 'v7');
    if (nm === 'Rubra · close-up') { const old = cards.filter(c => c.el.dataset.key === cards[n0].el.dataset.key && c !== cards[n0]).pop(); if (old) old.el.after(cards[n0].el); }
  }
  // the two habitats in the game today: the standard one (contact shadow, shaded underside, recessed windows, shielding
  // bags, airlock porch, cable tray, mast light) and the Expandable Habitat (twice the room), by day and by night
  for (const [w, nm] of [['selene', 'Selene'], ['rubra', 'Rubra']]) card(g, `Habitats · ${nm}`, 'hab · habx (Expandable) · day and night', 680, 300, (ctx, W, H, t, o) => {
    const k = 13 * o.zoom, gy = [H * 0.47, H - 14];
    const AW = A.WORLD_ART[w] || A.WORLD_ART.selene;
    [0, 1].forEach(n => { ctx.fillStyle = AW && AW.ground ? AW.ground : '#3a3530'; ctx.fillRect(0, gy[n], W, 8);
      [['hab', 15, W * 0.28], ['habx', 17, W * 0.72]].forEach(([m, mw, x], i) => { ctx.save(); ctx.translate(x, gy[n]); A2.colonyModule(ctx, m, mw, k, t, w, i, n); ctx.restore(); }); });
    scaleBar(ctx, 10, 16, k);
  }, 'v10');
}

// ---------------------------------------------------------------- drawing loop
// ---------------------------------------------------------------- v5: every design, finished in real materials
// v5 takes the newest version of each design and draws it with the v5 palette and the shared finish pass, so the
// whole program gets one material language at once (and the pass is the same one the game can use).
const MODE = { ark: 'space', orbital: 'space', sats: 'space', station: 'space', payloads: 'space', rockets: 'rocket', buildings: 'ground', colonies: 'ground' };
{
  const best = {};
  const has9 = new Set(cards.filter(c => c.tag === 'v9').map(c => c.el.dataset.key));
  for (const c of cards) { if (c.tag === 'all' || c.tag === 'v9' || c.tag === 'v10') continue; const k = c.el.dataset.key, r = RANK[c.tag] ?? 1; if (!best[k] || r > best[k].r) best[k] = { c, r }; }
  let seed = 1;
  for (const k in best) {
    const b = best[k].c, sec = b.el.closest('section').id, mode = MODE[sec] || 'space', cache = {}, sd = seed++;
    // v8: clean finish, more fine detail, and everything that should move, moves (kit time drives it)
    const n8 = cards.length, cache8 = {};
    card(b.el.parentNode, b.name, b.info, b.W, b.H, (ctx, W, H, t, o) => {
      const ps = K.style(); K.setStyle(8); K.setTime(t); K.setDetailBias(1.15);
      try { if (b.tag === 'v7') b.draw(ctx, W, H, t, o); else K.finish(ctx, c2 => b.draw(c2, W, H, t, o), { mode, clean: true, cache: cache8 }); }
      finally { K.setStyle(ps); K.setDetailBias(1); }
    }, 'v8');
    b.el.after(cards[n8].el); cards[n8].el.dataset.key = k;
    // v9: muted foil gold, another tier of detail, and motion with a job to do (deliveries, docking, refuelling, EVAs)
    let n9 = -1;
    if (!has9.has(k)) { n9 = cards.length; const cache9 = {};
      card(b.el.parentNode, b.name, b.info, b.W, b.H, (ctx, W, H, t, o) => {
        const ps = K.style(); K.setStyle(9); K.setTime(t); K.setDetailBias(1.2);
        try { if (b.tag === 'v7') b.draw(ctx, W, H, t, o); else K.finish(ctx, c2 => b.draw(c2, W, H, t, o), { mode, clean: true, cache: cache9 }); }
        finally { K.setStyle(ps); K.setDetailBias(1); }
      }, 'v9');
      cards[n8].el.after(cards[n9].el); cards[n9].el.dataset.key = k; }
    if (best[k].r >= 7) continue;                     // v7 is drawn clean already: no v5 / v6 for it
    const n0 = cards.length;
    card(b.el.parentNode, b.name, b.info, b.W, b.H, (ctx, W, H, t, o) => {
      const ps = K.style(); K.setStyle(5);
      try { K.finish(ctx, c2 => b.draw(c2, W, H, t, o), { mode, seed: sd, cache }); } finally { K.setStyle(ps); }
    }, 'v5');
    b.el.after(cards[n0].el);
    // v6: the same design, clean and minimal: crisp whites, one highlight, fewer fine marks, no wear
    const cache6 = {};
    card(b.el.parentNode, b.name, b.info, b.W, b.H, (ctx, W, H, t, o) => {
      const ps = K.style(); K.setStyle(6); K.setDetailBias(0.8);
      try { K.finish(ctx, c2 => b.draw(c2, W, H, t, o), { mode, clean: true, cache: cache6 }); } finally { K.setStyle(ps); K.setDetailBias(1); }
    }, 'v6');
    cards[n0].el.after(cards[n0 + 1].el); cards[n0].el.dataset.key = k; cards[n0 + 1].el.dataset.key = k;
    cards[n0 + 1].el.after(cards[n8].el);
    if (n9 >= 0) cards[n8].el.after(cards[n9].el);
  }
}
const io = new IntersectionObserver(es => { for (const e of es) { const c = cards.find(c => c.el === e.target); if (c) c.vis = e.isIntersecting; } if (!$('anim').checked) render(); }, { rootMargin: '200px' });
for (const c of cards) io.observe(c.el);
for (const c of cards.filter(c => c.explicit)) { const prev = cards.filter(d => d !== c && (d.tag === 'v8' || d.tag === 'v9') && d.el.dataset.key === c.el.dataset.key).pop(); if (prev) prev.el.after(c.el); }
function render() {
  const o = opt(), t = o.anim ? performance.now() / 1000 : 12;
  $('scaleV').textContent = '×' + o.zoom;
  document.body.classList.toggle('light', o.light);
  Rn.setBaseLight(o.night ? 0.05 : 1); K.setNight(o.night ? 1 : 0);
  for (const c of cards) {
    if (c.el.style.display === 'none') continue;
    if (o.anim && c.vis === false) continue;
    const W = c.W || c.el.clientWidth, H = c.H;
    if (c.cv.width !== Math.round(W * dpr)) { c.cv.width = Math.round(W * dpr); c.cv.height = Math.round(H * dpr); }
    const ctx = c.cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    try { c.draw(ctx, W, H, t, o); c.el.classList.remove('err'); }
    catch (e) { c.el.classList.add('err'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#ff6b5b'; ctx.font = '11px monospace'; ctx.fillText(String(e.message || e).slice(0, 70), 8, 18); console.error(e); }
  }
}
let raf = 0;
function loop() { render(); if ($('anim').checked) raf = requestAnimationFrame(loop); }
for (const id of ['anim', 'light', 'night', 'fair', 'scale']) $(id).addEventListener('input', () => { cancelAnimationFrame(raf); loop(); });
{ const q = new URLSearchParams(location.search).get('show'); if (q && [...$('show').options].some(o => o.value === q)) $('show').value = q; }
$('show').addEventListener('input', () => { applyLatest(); render(); });
window.addEventListener('resize', render);
export function start() { $('anim').checked = new URLSearchParams(location.search).get('anim') !== '0'; applyLatest(); document.fonts && document.fonts.ready.then(render); loop(); }
setTimeout(start, 0);
