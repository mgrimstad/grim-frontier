// Grim Frontier — developer design gallery. Not part of the game: it draws every rocket, payload, satellite, station,
// colony, Ark stage and base building with the game's own drawing code, side by side, so designs can be compared for
// scale, consistency and quality. Open dev/gallery.html from the site (or a local server).
import { PARTS, ROCKETS, ROCKET_ORDER, BUILDINGS, PAD, HANGAR, OBS, WORLDS } from '../js/data.js';
import * as Rn from '../js/render.js';
Rn.useLegacyArt(true);          // the gallery's 'now' cards keep the previous in-game art as the v1 reference
import * as A from '../js/art.js';
import * as LA from '../js/launchers.js';

const $ = id => document.getElementById(id);
const main = $('main'), nav = $('nav');
const cards = [];             // { canvas, draw(ctx, W, H, t) }
const dpr = Math.min(2, window.devicePixelRatio || 1);
const opt = () => ({ anim: $('anim').checked, light: $('light').checked, night: $('night').checked, fair: $('fair').checked, scale: +$('scale').value });

function section(id, title, text) {
  const s = document.createElement('section'); s.id = id;
  s.innerHTML = `<h2>${title}</h2><p>${text}</p><div class="grid"></div>`;
  main.appendChild(s);
  const a = document.createElement('a'); a.href = '#' + id; a.textContent = title; nav.appendChild(a);
  return s.querySelector('.grid');
}
function card(grid, name, info, W, H, draw, wide) {
  const c = document.createElement('div'); c.className = 'card' + (wide ? ' wide' : '');
  const cv = document.createElement('canvas');
  cv.style.width = wide ? '100%' : W + 'px'; cv.style.height = H + 'px';
  c.style.width = wide ? '100%' : W + 2 + 'px';
  c.appendChild(cv);
  const cap = document.createElement('div'); cap.className = 'cap'; cap.innerHTML = `<b>${name}</b><span>${info || ''}</span>`;
  c.appendChild(cap); grid.appendChild(c);
  cards.push({ el: c, cv, H, draw, wide, W });
}
// a person for scale (1.8 m) and a scale bar
function person(ctx, x, k) {
  const h = 1.8 * k;
  ctx.fillStyle = '#f06a2c';
  ctx.beginPath(); ctx.arc(x, -h + 0.12 * k, Math.max(1, 0.12 * k), 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - Math.max(0.5, 0.18 * k), -h + 0.25 * k, Math.max(1, 0.36 * k), h - 0.25 * k);
}
function scaleBar(ctx, x, y, k, label = true) {
  const m = k * 10 > 160 ? 5 : k * 10 < 40 ? (k * 50 < 160 ? 50 : 20) : 10;
  ctx.fillStyle = 'rgba(236,231,220,0.7)'; ctx.fillRect(x, y, m * k, 1.5);
  for (let i = 0; i <= m; i += m / 5) ctx.fillRect(x + i * k, y - 3, 1, 4);
  if (label) { ctx.font = "11px 'GF Mono', monospace"; ctx.fillText(`${m} m`, x + m * k + 6, y + 4); }
}
function ground(ctx, W, gy) { ctx.fillStyle = 'rgba(236,231,220,0.14)'; ctx.fillRect(0, gy, W, 1); }
const stack = (rk, pay) => ROCKETS[rk].stack.flatMap(p => p === 'PAYLOAD' ? (pay ? [pay] : []) : [p]);
const rocketH = (rk, pay) => Rn.partsHeight(stack(rk, pay), rk) * Rn.VIS;
const fakeStation = (mods, id) => ({ id: 'gal' + id, kind: 'station', body: 'gallery', station: { modules: mods } });

// ---------------------------------------------------------------- 1. everything at one scale
{
  const g = section('lineup', 'Line-up · one scale', 'Every craft at the same true scale (metres), standing on one line, with a 1.8 m person in orange. This is the view for checking that sizes agree: a satellite should fit its fairing, a module should match the payload that carries it, a freighter should sit sensibly next to a lifter.');
  card(g, 'All craft', 'true metres · drag the scale slider', 0, 480, (ctx, W, H, t, o) => {
    const k = o.scale, gy = H - 40;
    ground(ctx, W, gy);
    let x = 30;
    let li = 0;
    const put = (w, f, name) => { const cx = x + w * k / 2; ctx.save(); ctx.translate(cx, gy); f(); ctx.restore(); label(ctx, name, cx, gy + 14 + (li++ % 2) * 13); x += w * k + 26; };
    put(2, () => person(ctx, 0, k), 'person');
    for (const [rk, pay] of [['sounding', null], ['pathfinder', 'sat1'], ['workhorse', 'mlab'], ['voyager', 'sat2'], ['colossus', 'rubra_hub']]) {
      if (!ROCKETS[rk]) continue;
      const info = LA.modelFor(stack(rk, pay), rk), w = info ? info.M.w * Rn.VIS * 1.8 : 6;
      put(Math.max(6, w), () => Rn.drawRocket(ctx, stack(rk, pay), k * Rn.VIS, { rocket: rk, fairing: o.fair }), ROCKETS[rk].name);
    }
    put(8, () => LA.drawFreighter(ctx, k * Rn.VIS * 0.95, { legs: 1, time: t }), 'Freighter');
    // payloads in orbit: satellites and modules, hung above the line at their own size
    for (const id of ['sat1', 'sat2', 'comm1']) put(PARTS[id].comm ? 12 : 9, () => { ctx.translate(0, -6 * k); Rn.drawSat(ctx, id, k, t); }, PARTS[id].name);
    for (const m of ['core', 'lab', 'hab', 'depot']) {
      const d = A.STATION_MOD[m], s = Rn.STATION_VIS;
      put(d.L * s + 1, () => { ctx.translate(0, -(d.D * s / 2 + 1) * k); A.stationModule(ctx, m, k * s, t, false, 1); }, 'module ' + m);
    }
    scaleBar(ctx, 30, 24, k);
  }, true);
}

// ---------------------------------------------------------------- 2. rockets
{
  const g = section('rockets', 'Rockets', 'Each launcher with the payloads it flies. Fairings toggle at the top. Heights are the drawn (in-game) heights.');
  const MAXH = Math.max(...['sounding', ...ROCKET_ORDER].filter(r => ROCKETS[r]).map(r => rocketH(r, r === 'colossus' ? 'rubra_hub' : 'mlab')));
  const sets = { sounding: [null], pathfinder: ['sat1', 'comm1', null], workhorse: ['mlab', 'mhab', 'stcore', 'lhab', 'freighter'], voyager: ['sat2', 'sat1'], colossus: ['rubra_hub', 'arkpod', 'outpost'] };
  for (const rk of ['sounding', ...ROCKET_ORDER]) {
    if (!ROCKETS[rk]) continue;
    for (const pay of sets[rk] || [null]) {
      if (pay && !PARTS[pay]) continue;
      const h = rocketH(rk, pay);
      card(g, ROCKETS[rk].name + (pay ? ' + ' + PARTS[pay].name : ''), `${h.toFixed(0)} m tall`, 170, 440, (ctx, W, H, t, o) => {
        const k = (H - 40) / MAXH, gy = H - 20;      // one scale for every rocket card, so they compare
        ground(ctx, W, gy);
        ctx.save(); ctx.translate(W / 2, gy); Rn.drawRocket(ctx, stack(rk, pay), k * Rn.VIS, { rocket: rk, fairing: o.fair }); ctx.restore();
        ctx.save(); ctx.translate(16, gy); person(ctx, 0, k); ctx.restore();
      });
    }
  }
}

// ---------------------------------------------------------------- 2b. payloads as they ride in the stack
{
  const g = section('payloads', 'Payloads in the stack', 'Each payload as it sits on top of a rocket (fairing off), at one scale, next to the satellite or module it becomes in space.');
  const ids = Object.keys(PARTS).filter(id => PARTS[id].cat === 'payload');
  for (const id of ids) card(g, PARTS[id].name, id, 150, 190, (ctx, W, H, t) => {
    const k = 9, gy = H - 18; ground(ctx, W, gy);
    ctx.save(); ctx.translate(W / 2, gy); Rn.drawRocket(ctx, [id], k * Rn.VIS, {}); ctx.restore();
    ctx.save(); ctx.translate(14, gy); person(ctx, 0, k); ctx.restore();
  });
}

// ---------------------------------------------------------------- 3. satellites
{
  const g = section('sats', 'Satellites', 'Each satellite folded (as released from the rocket), half open and fully deployed, at one scale.');
  for (const id of ['sat1', 'sat2', 'comm1']) {
    for (const [f, nm] of [[0, 'folded'], [0.5, 'opening'], [1, 'deployed']]) {
      card(g, PARTS[id].name, nm, 220, 170, (ctx, W, H, t) => {
        const k = 12; ctx.save(); ctx.translate(W / 2, H / 2); A.setUnfold(f); Rn.drawSat(ctx, id, k, t); A.setUnfold(1); ctx.restore();
        scaleBar(ctx, 10, H - 12, k);
      });
    }
  }
}

// ---------------------------------------------------------------- 4. stations
{
  const g = section('stations', 'Stations', 'The station as it grows: core only, an early station, a mid-game station and a big late one. Drawn at in-game scale.');
  const sets = [['core'], ['core', 'lab', 'hab', 'depot'], ['core', 'lab', 'hab', 'depot', 'lab', 'hab', 'depot', 'lab'], ['core', 'lab', 'hab', 'depot', 'lab', 'hab', 'depot', 'lab', 'hab', 'depot', 'lab', 'hab', 'lab', 'depot']];
  sets.forEach((mods, i) => card(g, `Station · ${mods.length} module${mods.length > 1 ? 's' : ''}`, mods.join(' '), i < 2 ? 420 : 860, 300, (ctx, W, H, t) => {
    const L = Rn.stationLayout(mods), span = (L.right - L.left + 40) * Rn.STATION_VIS, k = Math.min(9, W / span * 0.9);
    ctx.save(); ctx.translate(W / 2, H / 2 + 10); Rn.drawStation(ctx, fakeStation(mods, i), k, t, -1, null, 0, 0, 0); ctx.restore();
    scaleBar(ctx, 10, H - 12, k);
  }));
  for (const m of ['core', 'lab', 'hab', 'depot']) card(g, 'Module · ' + m, `${A.STATION_MOD[m].L} × ${A.STATION_MOD[m].D} m (nominal)`, 200, 140, (ctx, W, H, t) => {
    const k = 14; ctx.save(); ctx.translate(W / 2, H / 2); A.stationModule(ctx, m, k * Rn.STATION_VIS, t, false, 1); ctx.restore();
  });
}

// ---------------------------------------------------------------- 5. colonies and orbital bases
{
  const g = section('colonies', 'Colonies & orbital bases', 'Each world\'s base with a starter set and a full set of modules, on its own ground. Orbital bases (Jovus refinery, Aurelia skyhook) below.');
  const full = { selene: ['hub', 'mine', 'hab', 'ice', 'lab', 'he3', 'mine', 'hab'], rubra: ['hub', 'mine', 'hab', 'farm', 'ice', 'lab', 'hab', 'farm'], ignis: ['hub', 'mine', 'solar', 'he3', 'hab', 'mine', 'lab'] };
  for (const w of ['selene', 'rubra', 'ignis']) {
    for (const mods of [['hub'], ['hub', 'mine', 'hab'], full[w]]) {
      card(g, `${WORLDS[w].name} · ${mods.length} module${mods.length > 1 ? 's' : ''}`, mods.join(' '), mods.length > 3 ? 860 : 420, 240, (ctx, W, H, t, o) => {
        const L = Rn.baseLayout(mods), span = (L.right - L.left) + 50, k = Math.min(8, W / span * 0.9), gy = H - 40;
        const AW = A.WORLD_ART[w] || A.WORLD_ART.selene;
        ctx.fillStyle = AW && AW.ground ? AW.ground : '#3a3530'; ctx.fillRect(0, gy, W, H - gy);
        ctx.save(); ctx.translate(W / 2 - (L.left + L.right) / 2 * k, gy); Rn.drawLunarBase(ctx, mods, k, t, -1, null, 0, 0, 0, { world: w, pop: 30 }); ctx.restore();
        scaleBar(ctx, 10, 16, k);
      });
    }
  }
  for (const [w, mods] of [['jovus', ['hub', 'skimmer', 'hab']], ['jovus', ['hub', 'skimmer', 'hab', 'lab', 'depot', 'skimmer', 'hab']], ['aurelia', ['hub', 'skimmer', 'hab', 'lab', 'depot']]]) {
    card(g, `${WORLDS[w].name} · ${mods.length} modules`, mods.join(' '), 560, 260, (ctx, W, H, t) => {
      const span = 14 + mods.length * 8 + 40, k = Math.min(8, W / span * 0.8);
      ctx.save(); ctx.translate(W / 2, H / 2); Rn.drawOrbitalBase(ctx, mods, k, t, -1, null, 0, 0, 0, 40); ctx.restore();
      scaleBar(ctx, 10, H - 12, k);
    });
  }
}

// ---------------------------------------------------------------- 6. the Ark
{
  const g = section('ark', 'Exodus Ark', 'The blueprint, part-built, and complete.');
  for (const [built, nm, mode] of [[0, 'blueprint', 'blueprint'], [3, 'half built', null], [6, 'complete', null]]) {
    card(g, 'Ark · ' + nm, '', 860, 300, (ctx, W, H, t) => {
      const E = A.ARK_EXTENT, k = Math.min(W / (E.right - E.left) * 0.92, H / (E.bottom - E.top) * 0.9);
      ctx.save(); ctx.translate(W / 2 - (E.left + E.right) / 2 * k, H / 2); A.drawArk(ctx, k, { built, cur: built < 6 ? built : -1, t, mode, prog: 0.4 }); ctx.restore();
      scaleBar(ctx, 10, H - 12, k);
    });
  }
}

// ---------------------------------------------------------------- 7. base buildings
{
  const g = section('buildings', 'Base buildings', 'Every building on the Terra base at levels 1, 5, 10 and 25 (pad, hall, observatory and launch complex at each of their levels). Drawn in base units, on the base ground line.');
  const types = [['pad', [1, 2, 3, 4, 5]], ['hangar', [1, 2, 3, 4, 5]], ['obs', [1, 2, 3, 4, 5]], ...Object.keys(BUILDINGS).map(b => [b, [1, 5, 10, 25]]), ['complex', [0, 1, 2, 3, 4]]];
  for (const [type, levels] of types) {
    for (const L of levels) {
      card(g, `${(BUILDINGS[type] && BUILDINGS[type].name) || { pad: 'Launch Pad', hangar: 'Assembly Hall', obs: 'Observatory', complex: 'Launch Complex' }[type]}`, `level ${L}`, 260, 330, (ctx, W, H, t, o) => {
        const gy = H - 30, K = 1.05;
        ctx.fillStyle = o.night ? '#0b0d10' : '#2a2f34'; ctx.fillRect(0, gy, W, H - gy);
        ctx.save(); ctx.translate(W / 2, gy); ctx.scale(K, K);
        Rn.drawBuilding(ctx, type, L, t, 1, type === 'pad' ? stack('pathfinder', 'sat1') : null, false, null);
        ctx.restore();
      });
    }
  }
}

// ---------------------------------------------------------------- drawing
function label(ctx, text, x, y) {
  ctx.font = "10px 'GF Mono', monospace"; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(236,231,220,0.6)';
  ctx.fillText(text, x, y); ctx.textAlign = 'left';
}
function render() {
  const o = opt(), t = o.anim ? performance.now() / 1000 : 12;
  $('scaleV').textContent = o.scale + ' px/m';
  document.body.classList.toggle('light', o.light);
  Rn.setBaseLight(o.night ? 0.05 : 1);
  for (const c of cards) {
    const W = c.wide ? c.el.clientWidth : c.W, H = c.H;
    if (c.cv.width !== Math.round(W * dpr)) { c.cv.width = Math.round(W * dpr); c.cv.height = Math.round(H * dpr); }
    const ctx = c.cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    try { c.draw(ctx, W, H, t, o); c.el.classList.remove('err'); }
    catch (e) { c.el.classList.add('err'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#ff6b5b'; ctx.font = '11px monospace'; ctx.fillText(String(e.message || e).slice(0, 60), 8, 18); console.error(e); }
  }
}
let raf = 0;
function loop() { render(); if ($('anim').checked) raf = requestAnimationFrame(loop); }
for (const id of ['anim', 'light', 'night', 'fair', 'scale']) $(id).addEventListener('input', () => { cancelAnimationFrame(raf); loop(); });
window.addEventListener('resize', render);
document.fonts && document.fonts.ready.then(render);
render();
