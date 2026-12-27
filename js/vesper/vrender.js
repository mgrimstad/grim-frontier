// Vesper drawing: every picture is painted once off screen (per level, day or night, size) and kept; a frame only
// composites them and moves trucks, ships, lights and weather. New pictures are painted a few at a time, and the old
// one is shown until the new one is ready, so a level-up never stalls a frame. No ctx.filter anywhere.
import * as D from './vdata.js';
import * as S from './vsim.js';
import { BLD, STREET, backdrop, ground } from './art/city.js';
import { world } from './art/ranks.js';
import { skydock, dockLevel, hauler, scout, tug } from './art/space.js';
import { perpSide, inner, plume } from './art/perp.js';
import { put, rings, bg, stars, drawArk3, H, TAU, lin, rad } from './art/lib.js';
import { rocket, flame, veh, K, night } from './art/core.js';
import { sun } from './art/geo.js';

// ---------------------------------------------------------------- the picture cache
const CACHE = new Map(), LAST = new Map(); let budget = 0;
export const stats = { painted: 0, ms: 0 };
export function beginFrame() { budget = performance.now() + 9; }
// key: what is drawn; slot: which spot shows it (the old picture stays there until the new one is ready)
function pic(key, w, h, dpr, draw, slot, must) {
  let c = CACHE.get(key);
  if (c) { CACHE.delete(key); CACHE.set(key, c); if (slot) LAST.set(slot, c); return c; }
  if (!must && performance.now() > budget && slot && LAST.has(slot)) return LAST.get(slot);
  const t0 = performance.now();
  c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr));
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  try { draw(g, w, h); } catch (e) { console.warn('vesper art', key, e); }
  c._w = w; c._h = h; CACHE.set(key, c); if (slot) LAST.set(slot, c);
  if (CACHE.size > 90) CACHE.delete(CACHE.keys().next().value);
  const dt = performance.now() - t0; stats.painted++; stats.ms += dt; (stats.slow = stats.slow || []).push([key.split('|').slice(0, 3).join('|'), Math.round(dt)]); stats.slow.sort((a, b) => b[1] - a[1]); stats.slow.length = Math.min(stats.slow.length, 8);
  return c;
}
const blit = (ctx, c, x, y, a = 1) => { if (!c || a <= 0) return; const o = ctx.globalAlpha; ctx.globalAlpha = o * a; ctx.drawImage(c, x, y, c._w, c._h); ctx.globalAlpha = o; };
export function clearCache() { CACHE.clear(); LAST.clear(); }
// ---------------------------------------------------------------- Solace's day: one turn every 2 hours, looks only
export function nightOf(V, sys = 'solace') {
  if (sys === 'fornax') return 0; if (sys === 'umbra') return 0.35;
  const p = ((V.clk / 3.6e6) % D.DAY_HOURS) / D.DAY_HOURS;          // 0 dawn .. .5 dusk .. 1
  const e = x => Math.max(0, Math.min(1, x));
  return e((p - 0.46) / 0.06) * e((1.0 - p) / 0.06) + 0;
}
export function skyIndex(V) { if (V.opened) return 4; if (V.down2) return 3; const st = S.skyStage(V); return st === 'Green' || st === 'Ready to open' ? 2 : st === 'Thaw' ? 1 : 0; }
// ---------------------------------------------------------------- Solace, the city
export const city = { scroll: null };
function cityLayout(V, k) {
  const L = [], gap = 26; let x = 40;
  for (const b of STREET) { const lv = b === 'field' ? Math.max(1, V.L.field) : Math.max(1, V.L[b]), hw = BLD[b].w(lv); x += hw; L.push({ b, x, hw, lv, real: V.L[b] }); x += hw + gap; }
  return { L, width: x + 20 };
}
export function drawCity(ctx, W, Hh, dpr, V, o = {}) {
  const k = Math.min(1.25, Math.max(0.55, Hh / 430)), g = Hh * 0.72, gw = g / k, N = nightOf(V), si = skyIndex(V), site = V.trip.site || 'plain';
  const lay = cityLayout(V, k), worldW = lay.width * k;
  if (city.scroll == null) city.scroll = Math.max(0, (lay.L.find(q => q.b === 'home').x * k) - W / 2);
  else if (city.k && city.k !== k) city.scroll = (city.scroll + W / 2) * k / city.k - W / 2;   // (the view changed height: keep the same spot in the middle)
  city.k = k;
  city.scroll = Math.max(0, Math.min(Math.max(0, worldW - W), city.scroll)); const sx = city.scroll;
  // the land behind: day and night pictures, crossfaded (parallax: it moves at a third of the speed)
  const bw = W + 200, bk = `bg|${si}|${site}|${bw | 0}|${Hh | 0}`;
  const dayBg = pic(bk + '|0', bw, Hh, dpr, (c, w, h) => backdrop(c, w, h, g, si, 0, site), 'bg0', true);
  const off = -((sx / 3) % 200);
  blit(ctx, dayBg, off, 0, 1);
  if (N > 0.01) blit(ctx, pic(bk + '|1', bw, Hh, dpr, (c, w, h) => backdrop(c, w, h, g, si, 1, site), 'bg1', true), off, 0, N);
  // the ground, then the buildings, each its own picture
  const gk = `gr|${si}|${Math.ceil(worldW / 400)}|${Hh | 0}`, grW = Math.min(4096, worldW + 400);
  const gr0 = pic(gk + '|0', grW / 2, Hh - g + 10, dpr, (c, w, h) => { c.save(); c.translate(0, -g + 10); ground(c, w, Hh, g, si, 0); c.restore(); }, 'gr0', true);
  for (let x = -((sx * 1) % (grW / 2)); x < W; x += grW / 2 - 1) blit(ctx, gr0, x, g - 10, 1);
  if (N > 0.01) { const gr1 = pic(gk + '|1', grW / 2, Hh - g + 10, dpr, (c, w, h) => { c.save(); c.translate(0, -g + 10); ground(c, w, Hh, g, si, 1); c.restore(); }, 'gr1', true); for (let x = -((sx * 1) % (grW / 2)); x < W; x += grW / 2 - 1) blit(ctx, gr1, x, g - 10, N); }
  const hits = [], open = V.opened, down = V.down2 ? Math.min(1, (V.clk - V.down2.t0) / (V.down2.t1 - V.down2.t0)) : 0;
  ctx.save(); ctx.translate(-sx, 0);
  for (const q of lay.L) {
    const x = q.x * k; if (x + q.hw * k < sx - 20 || x - q.hw * k > sx + W + 20) { hits.push({ b: q.b, x0: x - q.hw * k - sx, x1: x + q.hw * k - sx }); continue; }
    const B = BLD[q.b], ht = B.h(q.lv) * 1.45 + 30, wd = q.hw * 2 + 60, opn = open && ['home', 'grow', 'park'].includes(q.b), gs = down && ['home', 'grow', 'park'].includes(q.b) ? Math.round(down * 6) : 0;
    const key = `b|${q.b}|${q.lv}|${q.real ? 1 : 0}|${opn ? 1 : 0}|${gs}|${q.b === 'home' ? V.town : 0}|${k.toFixed(2)}`;
    const draw = n => (c) => { c.scale(k, k); if (!q.real && q.b !== 'field') { plot(c, wd / 2, ht, q.hw); return; } night(n, () => B.draw(c, wd / 2, ht, q.lv, n, { open: opn, town: V.town, gone: gs ? (nn, h) => nn[1] > 1 - gs / 3 + (h - .5) * .2 : null })); };
    const day = pic(key + '|0', wd * k, (ht + 14) * k, dpr, draw(0), q.b + '0');
    blit(ctx, day, x - wd / 2 * k, g - ht * k, 1);
    if (N > 0.01) blit(ctx, pic(key + '|1', wd * k, (ht + 14) * k, dpr, draw(1), q.b + '1'), x - wd / 2 * k, g - ht * k, N);
    if (o.sel === q.b) { ctx.strokeStyle = 'rgba(240,106,44,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - q.hw * k, g + 14); ctx.lineTo(x + q.hw * k, g + 14); ctx.stroke(); }
    hits.push({ b: q.b, x0: x - q.hw * k - sx, x1: x + q.hw * k - sx, top: g - B.h(q.lv) * k * 1.2 });
    if (q.b === 'field') padTraffic(ctx, V, x, g, k, q.lv, N, dpr);
    if (q.b === 'home' && down) crane(ctx, x + q.hw * k * 0.7, g, k, down, o.time || 0, N);
  }
  ctx.restore();
  // trucks on the road
  for (let i = 0; i < 3; i++) { const t = (o.time || 0) * 14 + i * 400, x = ((t % (worldW + 200)) - 100) - sx; if (x > -60 && x < W + 60) veh(ctx, x, g + 7, 5 * k, i % 2 ? 'dump' : 'truck', 1, 1, N); }
  weatherFx(ctx, W, Hh, g, V, o.time || 0, N);
  return { hits, g, k };
}
function plot(c, x, ht, hw) { c.strokeStyle = 'rgba(236,231,220,.35)'; c.setLineDash([6, 6]); c.lineWidth = 1.5; c.strokeRect(x - hw * .8, ht - 30, hw * 1.6, 30); c.setLineDash([]); c.fillStyle = 'rgba(240,106,44,.8)'; c.fillRect(x - hw * .8, ht - 2, hw * 1.6, 2); }
// rockets on the pads and climbing go dark at night like everything round them (each a small cached picture, shaded
// on its own pixels only)
function padRocket(ctx, dpr, x, y, k, fire, N) {
  const Nb = Math.round(N * 8) / 8, w = 14 * k, h = 52 * k;
  const c = pic(`rk|${k.toFixed(2)}|${fire ? 1 : 0}|${Nb}`, w, h, dpr, g => { rocket(g, w / 2, 50 * k, k, 'voyager', { fire }); if (Nb > 0) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(8,12,22,${.72 * Nb})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; } }, null, true);
  blit(ctx, c, x - w / 2, y - 50 * k, 1);
}
function padTraffic(ctx, V, x, g, k, n, N = 0, dpr = 1) {
  const busy = V.flights.filter(f => f.pad).sort((a, b) => a.t0 - b.t0), x0 = x - (n - 1) * 29 * k;
  for (let i = 0; i < n; i++) {
    const f = busy[i], px = x0 + i * 58 * k;
    if (!f) { padRocket(ctx, dpr, px, g - 5.5 * k, 2.1 * k, 0, N); continue; }
    const u = (V.clk - f.t0) / Math.max(1, f.t1 - f.t0), up = Math.max(0, u - 0.12), y = g - 5.5 * k - up * up * 2600 * k;
    if (y > -60) { padRocket(ctx, dpr, px, y, 2.1 * k, up > 0, N * Math.max(0, 1 - up * 3)); if (up > 0) flame(ctx, px, y, 30 * k + up * 30, 4 * k); }
  }
}
const dim = (hex, N) => { const n = parseInt(hex.slice(1), 16), f = 1 - .72 * N, m = (v, t) => Math.round(v * f + t * (1 - f)); return `rgb(${m(n >> 16, 10)},${m((n >> 8) & 255, 14)},${m(n & 255, 24)})`; };
function crane(ctx, x, g, k, u, t, N = 0) {
  ctx.strokeStyle = dim('#c89a34', N); ctx.lineWidth = 2.2 * k; ctx.beginPath(); ctx.moveTo(x, g - 30 * k); ctx.lineTo(x - 70 * k, g - 280 * k); ctx.stroke();
  ctx.fillStyle = dim('#3a3f46', N); ctx.fillRect(x - 24 * k, g - 17 * k, 48 * k, 11 * k); ctx.fillStyle = dim('#c89a34', N); ctx.fillRect(x - 14 * k, g - 34 * k, 30 * k, 18 * k);
  const py = g - 280 * k + (Math.sin(t * 0.6) * .5 + .5) * 120 * k; ctx.strokeStyle = dim('#2a2d32', N); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 70 * k, g - 280 * k); ctx.lineTo(x - 70 * k, py); ctx.stroke();
  ctx.fillStyle = `rgba(196,216,222,${.75 - .45 * N})`; ctx.beginPath(); ctx.moveTo(x - 85 * k, py); ctx.lineTo(x - 55 * k, py); ctx.lineTo(x - 70 * k, py + 25 * k); ctx.fill();
  if (N > .3 && (t % 1.4) < .15) { ctx.fillStyle = 'rgba(255,70,50,.9)'; ctx.beginPath(); ctx.arc(x - 70 * k, g - 282 * k, 2.2 * k, 0, TAU); ctx.fill(); }
}
function weatherFx(ctx, W, Hh, g, V, t, N) {
  const c = V.wx.cur, now = V.clk;
  if (c && c.k === 'dust' && now < c.t1) { ctx.fillStyle = 'rgba(164,118,80,.34)'; ctx.fillRect(0, 0, W, Hh); for (let i = 0; i < 120; i++) { const x = (H(i * 9) * W + t * 60 * (1 + H(i))) % W, y = H(i * 4) * Hh; ctx.strokeStyle = 'rgba(236,206,166,.28)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8 + H(i) * 22, y - 1.5); ctx.stroke(); } }
  if (c && c.k === 'meteor' && now < c.t1) for (let i = 0; i < 5; i++) { const p = ((t * 0.7 + H(i * 3) * 5) % 3) / 3, x = W * (0.2 + H(i * 7) * 0.7) - p * 120, y = 10 + H(i * 5) * g * 0.3 + p * 80; ctx.strokeStyle = 'rgba(255,240,220,.9)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40, y - 25); ctx.stroke(); }
  if (c && c.k === 'light' && now < c.t1) { ctx.fillStyle = 'rgba(255,236,196,.08)'; ctx.fillRect(0, 0, W, Hh); }
  if (V.rained && !V.opened && V.bars.seas < D.BARS.need && (now / 3.6e6) % 6 < 1) for (let i = 0; i < 160; i++) { const x = (H(i * 9) * (W + 30) + t * 30) % (W + 30), y = (H(i * 4) * Hh + t * 400 * (0.6 + H(i))) % Hh; ctx.strokeStyle = `rgba(214,226,232,${0.12 + 0.3 * H(i * 7)})`; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 14); ctx.stroke(); }
  if (V.opened && N < 0.5) for (let i = 0; i < 9; i++) { const x = ((t * (12 + i) + H(i * 5) * W * 3) % (W + 80)) - 40, y = g * (0.25 + 0.3 * H(i * 3)) + Math.sin(t * 2 + i) * 4, f = Math.sin(t * 9 + i * 2) * 3; ctx.strokeStyle = 'rgba(30,30,34,.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 5, y - f); ctx.lineTo(x, y); ctx.lineTo(x + 5, y - f); ctx.stroke(); }
  if (V.wx.cracks) { ctx.fillStyle = 'rgba(240,106,44,.9)'; ctx.font = '600 11px "Barlow Condensed", sans-serif'; }
}
// ---------------------------------------------------------------- a colony at its rank
export function drawWorld(ctx, W, Hh, dpr, V, w) {
  const Wd = V.worlds[w], rank = Wd ? S.rankOf(Wd) : 0, v = rank >= 18 ? 4 : rank >= 13 ? 3 : rank >= 7 ? 2 : 1;
  const pw = Math.max(W, Hh * 1.45), ph = Hh, key = `w|${w}|${v}|${pw | 0}|${ph | 0}|${Wd ? 1 : 0}`;
  const p = pic(key, pw, ph, dpr, (c, ww, hh) => { if (Wd) world(c, w, ww, hh, v); else { bg(c, ww, hh, 7); put(c, w, ww / 2, hh / 2, hh * 0.3, 0.6); } }, 'world', true);
  blit(ctx, p, (W - pw) / 2, 0, 1);
  // Halcyon and Nerea keep Solace's clock: at night everything goes dark but the lit windows (Fornax glows all day and
  // night; Umbra is drawn dim already)
  const N = Wd && (w === 'halcyon' || w === 'nerea') ? nightOf(V) : 0;
  if (N > 0.01) blit(ctx, pic(key + '|n', pw, ph, dpr, c => nightPic(c, p), 'worldN', true), (W - pw) / 2, 0, N);
}
// the night version of a day picture, made once: shade every pixel toward a deep blue night, but keep warm lit windows
// (and the lamps' glow) bright, with a little spill round them
function nightPic(c, day) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(day, 0, 0); const cw = c.canvas.width, ch = c.canvas.height;
  const im = c.getImageData(0, 0, cw, ch), d = im.data, lit = new Uint8Array(cw * ch);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    const r = d[i], g = d[i + 1], b = d[i + 2], warm = r > 200 && g > 150 && b < 175 && r - b > 55;
    if (warm) { lit[j] = 1; continue; }
    const l = (r * .3 + g * .55 + b * .15) / 255, k = .19 + .16 * l;
    d[i] = r * k * .62 + 6; d[i + 1] = g * k * .74 + 9; d[i + 2] = b * k * 1.05 + 18;
  }
  c.putImageData(im, 0, 0);
  // spill: a soft warm glow round each run of lit pixels (sampled, so it stays cheap)
  c.globalCompositeOperation = 'lighter'; const st = Math.max(2, Math.round(cw / 260));
  for (let y = 0; y < ch; y += st) for (let x = 0; x < cw; x += st) if (lit[y * cw + x]) { c.fillStyle = 'rgba(255,190,120,.035)'; c.fillRect(x - st * 2, y - st * 2, st * 5, st * 5); }
  c.globalCompositeOperation = 'source-over';
}
export function drawSkydock(ctx, W, Hh, dpr, V, t = 0) {
  const sc = Math.min(W / 1000, Hh / (V.dock > 3 ? 560 : 330));
  const p = pic(`sd|${V.dock}|${W | 0}|${Hh | 0}`, W, Hh, dpr, (c, w, h) => { bg(c, w, h, 80 + V.dock); put(c, 'solace', -w * .1, h + w * .55, w * .8, .8, .55, -.75, .4); dockLevel(c, w / 2, h * .47, sc, V.dock); }, 'sd', true);
  blit(ctx, p, 0, 0, 1);
  // life round the dock: a Tug working its way past, and the berth strobes
  const cx = W / 2, cy = Hh * .47, u = ((t / 70) % 1), x = -0.15 * W + u * 1.3 * W, y = cy - 150 * sc + Math.sin(t * .35) * 10 * sc;
  ctx.save(); ctx.translate(x, y); tug(ctx, 0, 0, 2.4 * sc); ctx.restore();
  const on = (t % 1.6) < .12, on2 = ((t + .8) % 1.6) < .12, sr = Math.max(1.2, 3 * sc * 2);
  for (const [dx, dy, o, col] of [[-352, -26, on, '255,80,60'], [352, -26, on2, '120,255,140'], [0, -60, on, '255,250,240']]) if (o) { const X = cx + dx * sc, Y = cy + dy * sc; ctx.fillStyle = `rgba(${col},.95)`; ctx.beginPath(); ctx.arc(X, Y, sr, 0, TAU); ctx.fill(); ctx.fillStyle = `rgba(${col},.18)`; ctx.beginPath(); ctx.arc(X, Y, sr * 4, 0, TAU); ctx.fill(); }
}
// ---------------------------------------------------------------- Perpetua from the side, with Skydock or the Ark beside her for scale
export function drawPerpetua(ctx, W, Hh, dpr, V, t = 0) {
  const st = V.stage, k = Math.min(W / 12.4, Hh / 6.2);
  const back = pic(`pbg|${W | 0}|${Hh | 0}`, W, Hh, dpr, (c, w, h) => { bg(c, w, h, 21); put(c, 'solace2', w * .2, h * 2.1, h * 1.3, .28, .55, -.75, .4); }, 'pbg', true);
  blit(ctx, back, 0, 0, 1);
  const ship = pic(`ps|${st}|${k.toFixed(1)}`, 12.6 * k, 6.0 * k, dpr, (c, w, h) => { c.translate(w * 0.47, h / 2); perpSide(c, k, { st }); }, 'ps', false);
  const go = V.left ? Math.min(60, (V.clk - V.left) / 6e4) : 0, sxp = go * go * 0.4;
  if (go > 0) { ctx.save(); ctx.translate(W / 2 + sxp, Hh / 2); ctx.scale(k, k); const L = 2.9 * Math.min(1, go / 2); for (const [y, r] of [[-1.18, .30], [1.18, .30], [-.62, .36], [.62, .36]]) plume(ctx, -5.98, y, r * .92, L); plume(ctx, -6.12, 0, .41, L * 1.15); ctx.restore(); }
  blit(ctx, ship, W / 2 - 12.6 * k * 0.47 + sxp, Hh / 2 - 3.0 * k, 1);
  // parts in the air: Dropships climbing to the belt
  for (const f of V.flights.filter(x => x.k === 'part' || x.k === 'inside')) { const u = (V.clk - f.t0) / Math.max(1, f.t1 - f.t0), x = W / 2 + (H(f.id) - .5) * 1.4 * k, y = Hh - u * (Hh / 2 - 2.6 * k); ctx.save(); ctx.translate(x, y); rocket(ctx, 0, 0, 0.9, 'voyager', { bottom: 1, fire: 1 }); flame(ctx, 0, 2, 12, 2); ctx.restore(); }
  // a known thing for scale: the Ark, which is 1.4 km
  ctx.save(); ctx.translate(W * 0.12, Hh * 0.9); drawArk3(ctx, k * 1.4 / 780 * 1.2, { built: 6, cur: -1, t: 3 }); ctx.restore();
  ctx.fillStyle = 'rgba(236,231,220,.6)'; ctx.font = '500 10px "IBM Plex Mono", monospace'; ctx.fillText('the Ark, for scale', W * 0.12 - 40, Hh * 0.9 + 22);
  if (V.left || (V.cord && st >= 6)) { /* engines lit at the end */ }
}
export function drawAboard(ctx, W, Hh, dpr, V) {
  const st = Math.max(3, V.stage);
  blit(ctx, pic(`ab|${st}|${W | 0}|${Hh | 0}`, W, Hh, dpr, (c, w, h) => { c.fillStyle = '#0a1017'; c.fillRect(0, 0, w, h); inner(c, { near: [w / 2, h * .3, w * .95, h * 1.05], far: [w / 2, h * .32, w * .09, h * .1], st, det: 1.2, pw: 2.7, sunNear: [0, -h * .4] }); }, 'ab', true), 0, 0, 1);
}
// ---------------------------------------------------------------- the Vesper map: Solace, Skydock, four worlds, Perpetua, ships on their routes
const ORB = { solace: [0.0, 0.0], fornax: [0.30, 0.12], nerea: [0.27, 0.52], halcyon: [0.30, 0.86], umbra: [0.73, 0.82] };
export function mapPos(W, Hh) {
  const P = {}, cx = W * 0.5, cy = Hh * 0.52, R = Math.min(W, Hh) * 0.42;
  P.solace = [cx, cy];
  D.ORDER.forEach((w, i) => { const a = -2.4 + i * 1.25; P[w] = [cx + Math.cos(a) * R * (0.62 + i * 0.12), cy + Math.sin(a) * R * (0.5 + i * 0.1)]; });
  P.skydock = [cx + R * 0.42, cy - R * 0.02]; P.perpetua = [cx - R * 0.22, cy - R * 0.25];
  return P;
}
export function drawMap(ctx, W, Hh, dpr, V, t, sel) {
  blit(ctx, pic(`mbg|${W | 0}|${Hh | 0}`, W, Hh, dpr, (c, w, h) => bg(c, w, h, 41), 'mbg', true), 0, 0, 1);
  const P = mapPos(W, Hh), hits = [], r = Math.min(W, Hh);
  ctx.strokeStyle = 'rgba(236,231,220,.12)'; ctx.lineWidth = 1;
  for (const w of D.ORDER) { const [x, y] = P[w]; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(P.solace[0], P.solace[1]); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); }
  const planet = (name, x, y, R, label, key, dim) => {
    ctx.save(); ctx.globalAlpha = dim ? 0.45 : 1;
    if (name === 'halcyon') rings(ctx, x, y, R, false); put(ctx, name, x, y, R, 1); if (name === 'halcyon') rings(ctx, x, y, R, true);
    ctx.restore(); ctx.fillStyle = sel === key ? '#f06a2c' : 'rgba(236,231,220,.85)'; ctx.font = '600 11px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label.toUpperCase(), x, y + R + 13);
    hits.push({ key, x, y, r: Math.max(R + 8, 24) });
  };
  planet('solace', P.solace[0], P.solace[1], r * 0.09, 'Solace', 'solace');
  for (const w of D.ORDER) { const Wd = V.worlds[w], sub = Wd ? ` · ${S.rankName(S.rankOf(Wd))}` : ''; planet(w, P[w][0], P[w][1], r * (w === 'halcyon' ? 0.065 : 0.055), D.WORLDS[w].name + sub, w, !Wd); }
  // Skydock and Perpetua
  { const [x, y] = P.skydock; ctx.save(); ctx.translate(x, y); skydock(ctx, 0, 0, r * 0.00022); ctx.restore(); ctx.fillStyle = sel === 'skydock' ? '#f06a2c' : 'rgba(236,231,220,.85)'; ctx.font = '600 10px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('SKYDOCK', x, y + 16); hits.push({ key: 'skydock', x, y, r: 22 }); }
  if (V.dock >= 4) { const [x, y] = P.perpetua, k = r * 0.012; const sp = pic(`mp|${V.stage}|${k.toFixed(1)}`, 13 * k, 6 * k, dpr, (c, w, h) => { c.translate(w * .47, h / 2); perpSide(c, k, { st: V.stage }); }, 'mp', false); blit(ctx, sp, x - 6.1 * k, y - 3 * k, 1); ctx.fillStyle = sel === 'perpetua' ? '#f06a2c' : 'rgba(236,231,220,.85)'; ctx.font = '600 10px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('PERPETUA', x, y + 3 * k + 12); hits.push({ key: 'perpetua', x, y, r: Math.max(26, 4 * k) }); }
  // Haulers on their routes, Scouts round Solace
  for (const h of V.haulers) { const [x1, y1] = P[h.w], [x0, y0] = P.solace; let u = h.waiting ? 0 : Math.min(1, (V.clk - h.t0) / Math.max(1, h.t1 - h.t0)); u = u < .5 ? u * 2 : 2 - u * 2; const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; ctx.fillStyle = h.waiting ? '#f06a2c' : '#ece7dc'; ctx.fillRect(x - 2, y - 1, 4, 2); }
  for (let i = 0; i < V.scouts; i++) { const a = t * 0.3 + i * TAU / Math.max(1, V.scouts), R = r * 0.11; ctx.fillStyle = '#8fa8d0'; ctx.fillRect(P.solace[0] + Math.cos(a) * R - 1.5, P.solace[1] + Math.sin(a) * R * 0.5 - 1.5, 3, 3); }
  ctx.textAlign = 'left';
  return hits;
}
// ---------------------------------------------------------------- the trip: Sol behind shrinking, Vesper ahead growing, the Ark between
// The whole Ark fits the view at first (it used to run off the left edge: the engines never showed). Drag to pan, pinch
// or scroll to zoom in up to 4×. Stars stream past at the speed the Ark is making (faster to the turn, slower after it),
// so the crossing reads as a journey. The ROUTE button swaps to a chart of the whole crossing: Sol, Vesper and where the
// Ark is between them. The Ark itself is painted once per zoom step and kept (it was redrawn whole every frame, which
// kept the phone warm on a screen where nothing else moves).
export const trip = { zoom: 1, pan: 0, map: false, hits: [] };
const ARK_X0 = -790, ARK_X1 = 392, ARK_H = 136;          // (the finished Ark's drawn extent at k = 1, the drive included)
const tripFit = (W, Hh) => Math.min(W * 0.92 / (ARK_X1 - ARK_X0), Hh * 0.62 / (2 * ARK_H));
export function tripClamp(W, Hh) {
  trip.zoom = Math.max(1, Math.min(4, trip.zoom));
  const half = (ARK_X1 - ARK_X0) * tripFit(W, Hh) * trip.zoom / 2, lim = Math.max(0, half - W * 0.42);
  trip.pan = Math.max(-lim, Math.min(lim, trip.pan));
}
const tripV = u => u < 0.5 ? u * 2 : (1 - u) * 2;         // the Ark's speed through the crossing, 0..1 (top speed at the turn)
export function drawTrip(ctx, W, Hh, dpr, V, t) {
  blit(ctx, pic(`tbg|${W | 0}|${Hh | 0}`, W, Hh, dpr, (c, w, h) => bg(c, w, h, 71), 'tbg', true), 0, 0, 1);
  const u = Math.min(1, Math.max(0, (V.clk - V.trip.t0) / V.trip.dur)), hr = u * 24, v = tripV(u);
  trip.hits = [];
  if (trip.map) { tripMap(ctx, W, Hh, V, u, t); tripButtons(ctx, W, Hh); return; }
  // stars streaming back toward Sol, three depths, longer streaks the faster she goes
  { const sp = 6 + 90 * v;
    for (let i = 0; i < 70; i++) {
      const d = 0.25 + 0.75 * H(i * 3.7), x = ((H(i * 7.1) * W - t * sp * d * d) % W + W) % W, y = H(i * 2.3) * Hh * 0.9, len = Math.max(0.8, v * 10 * d * d);
      ctx.fillStyle = `rgba(236,231,220,${0.18 + 0.5 * d})`; ctx.fillRect(x, y, len, d > 0.8 ? 1.4 : 1);
    } }
  sun(ctx, W * 0.06, Hh * 0.3, Math.max(1.5, 14 * (1 - u) + 1.5));          // Sol, behind
  sun(ctx, W * 0.94, Hh * 0.3, 1.5 + 16 * u);                               // Vesper, ahead
  const turned = hr >= D.TRIP.turn, burn = D.TRIP.burns.some(b => Math.abs(hr - b) < 0.25) || Math.abs(hr - D.TRIP.turn) < 0.25;
  tripClamp(W, Hh);
  const k = tripFit(W, Hh) * trip.zoom, mid = (ARK_X0 + ARK_X1) / 2;
  // (the Ark's picture, painted at a zoom step of 6% and shown at the exact zoom: pinching doesn't repaint every frame)
  const kq = Math.pow(1.06, Math.round(Math.log(k) / Math.log(1.06))), pad = 30, pw = (ARK_X1 - ARK_X0) * kq + pad * 2, ph = 2 * ARK_H * kq + pad * 2;
  const img = pic(`tark|${kq.toFixed(4)}|${dpr}`, pw, ph, dpr, g => { g.translate(pad - ARK_X0 * kq, ph / 2); drawArk3(g, kq, { built: 6, cur: -1, t: 3 }); }, 'tark', !LAST.has('tark'));
  const sc = k / (img._k || kq); img._k = img._k || kq;
  ctx.save(); ctx.translate(W * 0.5 + trip.pan, Hh * 0.5); if (turned) ctx.scale(-1, 1); ctx.translate(-mid * k, 0);
  if (turned || burn) { ctx.save(); ctx.translate(-300 * k, 0); plume(ctx, 0, 0, 22 * k, (burn ? 200 : 120) * k * (turned ? 1 : 0.6)); ctx.restore(); }
  ctx.drawImage(img, (ARK_X0 - pad / (img._k)) * k, -(ARK_H + pad / img._k) * k, img._w * sc, img._h * sc);
  ctx.restore();
  // the track: 0 h leave, 6 h correction, 12 h turn, 18 h correction, 24 h arrive
  const y = Hh - 22, x0 = 24, x1 = W - 24;
  ctx.strokeStyle = 'rgba(236,231,220,.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  ctx.strokeStyle = '#f06a2c'; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + (x1 - x0) * u, y); ctx.stroke();
  ctx.font = '500 9px "IBM Plex Mono", monospace'; ctx.fillStyle = 'rgba(236,231,220,.7)'; ctx.textAlign = 'center';
  for (const [h, l] of [[0, 'SOL'], [6, 'BURN'], [12, 'TURN'], [18, 'BURN'], [24, 'VESPER']]) { const x = x0 + (x1 - x0) * h / 24; ctx.fillRect(x - 1, y - 4, 2, 8); ctx.fillText(l, x, y - 8); }
  ctx.textAlign = 'left';
  tripButtons(ctx, W, Hh);
}
// the buttons over the trip view: ROUTE / SHIP, and a fit button once zoomed or panned
function tripButtons(ctx, W, Hh) {
  const btn = (x, label, id) => { const w = label.length * 7.2 + 18, h = 26, y = 12; ctx.fillStyle = 'rgba(10,12,16,0.72)'; ctx.fillRect(x - w, y, w, h); ctx.strokeStyle = 'rgba(236,231,220,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(x - w + 0.5, y + 0.5, w - 1, h - 1);
    ctx.font = '600 11px "IBM Plex Mono", monospace'; ctx.fillStyle = '#ece7dc'; ctx.textAlign = 'center'; ctx.fillText(label, x - w / 2, y + 17); ctx.textAlign = 'left'; trip.hits.push({ id, x0: x - w, x1: x, y0: y, y1: y + h }); return x - w - 8; };
  let x = btn(W - 12, trip.map ? 'SHIP' : 'ROUTE', 'map');
  if (!trip.map && (trip.zoom > 1.01 || Math.abs(trip.pan) > 2)) btn(x, 'FIT', 'fit');
}
// the route: a chart of the crossing. Sol on the left, Vesper on the right, the path between them with the burns and
// the turn marked, and the Ark where she is now, with the hour and how far is left
function tripMap(ctx, W, Hh, V, u, t) {
  const x0 = W * 0.12, x1 = W * 0.88, y = Hh * 0.5, arc = Hh * 0.16, P = f => [x0 + (x1 - x0) * f, y - Math.sin(f * Math.PI) * arc];
  ctx.strokeStyle = 'rgba(236,231,220,0.28)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]); ctx.beginPath(); for (let i = 0; i <= 60; i++) { const [x, yy] = P(i / 60); i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); } ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = '#f06a2c'; ctx.lineWidth = 2.5; ctx.beginPath(); for (let i = 0; i <= 60; i++) { const f = u * i / 60, [x, yy] = P(f); i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); } ctx.stroke();
  ctx.font = '500 9px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
  for (const [h, l] of [[6, 'BURN'], [12, 'TURN'], [18, 'BURN']]) { const [x, yy] = P(h / 24); ctx.fillStyle = 'rgba(236,231,220,0.7)'; ctx.beginPath(); ctx.arc(x, yy, 2.5, 0, TAU); ctx.fill(); ctx.fillText(l, x, yy - 9); }
  sun(ctx, x0, y, 9); sun(ctx, x1, y, 11);
  ctx.font = '600 11px "IBM Plex Mono", monospace'; ctx.fillStyle = '#ece7dc'; ctx.fillText('SOL', x0, y + 26); ctx.fillText('VESPER', x1, y + 28);
  // the Ark: a marker pointing the way she flies (after the turn, engines first), pulsing
  { const [x, yy] = P(u), [xa, ya] = P(Math.min(1, u + 0.01)), a = Math.atan2(ya - yy, xa - x), p = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.fillStyle = `rgba(240,106,44,${0.25 * p})`; ctx.beginPath(); ctx.arc(x, yy, 11, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(x, yy); ctx.rotate(a); ctx.fillStyle = '#f06a2c'; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -4.5); ctx.lineTo(-3, 0); ctx.lineTo(-5, 4.5); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#ece7dc'; ctx.fillText('THE ARK', x, yy + 24); }
  const hr = u * 24, phase = hr < D.TRIP.turn ? 'speeding up' : hr < 23.5 ? 'slowing down' : 'arriving';
  ctx.fillStyle = 'rgba(236,231,220,0.75)'; ctx.font = '500 10px "IBM Plex Mono", monospace';
  ctx.fillText(`HOUR ${Math.floor(hr)} OF 24 · ${Math.round(u * 100)}% OF THE WAY · ${phase.toUpperCase()}`, W / 2, Hh - 22);
  ctx.textAlign = 'left';
}
export { put };
