// The Ark's crossing from Sol to Vesper, drawn: the whole Ark between two stars, stars streaming past, a ROUTE chart.
// (What is left of the old separate Vesper game: Vesper itself is now Sol's own game on Vesper's worlds.)
import { bg, drawArk3, H, TAU } from './art/lib.js';
import { sun } from './art/geo.js';
import { plume } from './art/perp.js';
export const TRIP = { hours: 24, devMin: 2, burns: [6, 18], turn: 12 };
const D = { TRIP };
// pictures painted once and kept (the backdrop, the Ark at each zoom step)
const CACHE = new Map(), LAST = new Map();
function pic(key, w, h, dpr, draw, slot) {
  let c = CACHE.get(key); if (c) { if (slot) LAST.set(slot, c); return c; }
  c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr));
  const g = c.getContext('2d'); g.scale(dpr, dpr); try { draw(g, w, h); } catch (e) { console.warn('crossing art', key, e); }
  c._w = w; c._h = h; CACHE.set(key, c); if (slot) LAST.set(slot, c); if (CACHE.size > 40) CACHE.delete(CACHE.keys().next().value);
  return c;
}
const blit = (ctx, c, x, y) => ctx.drawImage(c, x, y, c._w, c._h);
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
  blit(ctx, pic(`tbg|${W | 0}|${Hh | 0}`, W, Hh, dpr, (c, w, h) => bg(c, w, h, 71), 'tbg'), 0, 0);
  const u = Math.min(1, Math.max(0, V.u)), hr = u * 24, v = tripV(u);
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
  const img = pic(`tark|${kq.toFixed(4)}|${dpr}`, pw, ph, dpr, g => { g.translate(pad - ARK_X0 * kq, ph / 2); drawArk3(g, kq, { built: 6, cur: -1, t: 3 }); }, 'tark');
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
