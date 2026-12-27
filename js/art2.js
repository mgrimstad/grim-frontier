// Grim Frontier — the bridge from the game to the v10 art (dev/kit.js and dev/designs). The designs are drawn in
// metres; each call here picks the scale, switches the art kit to the v10 palette and finish for the length of the
// draw, sets its clock and its light, and puts everything back afterwards, so nothing else that shares the kit (the
// developer gallery) is touched. Every entry point is wrapped so that if a drawing ever throws, the game falls back to
// its previous art for that object instead of breaking the frame.
import * as K from '../dev/kit.js';
import { App } from './app.js';
import { drawBuilding3 } from '../dev/designs/buildings3.js';
import { drawBuilding2 } from '../dev/designs/buildings.js';
import { drawSolarTower, drawWindFarm } from '../dev/designs/power9.js';
import { drawModule2, MOD2, berth, drawSat2, drawPayload2, drawStore2 } from '../dev/designs/craft.js';
import { drawArk3, ARK_BOX } from '../dev/designs/ark3.js';
import { colonyModule10 } from '../dev/designs/colony7.js';
import { drawLevel, LVL_W } from '../dev/designs/colonylvl.js';
import { drawJovus3, jovusLayout3, drawSkyhook3, skyLayout, scoopXs, orbHubLevel, ORB_POP } from '../dev/designs/orbital3.js';
export { orbHubLevel, ORB_POP };
import { SYS } from './data.js';
// Vesper: the home base's buildings are the domed city's (Glassworks, Cisterns, Hearth...), loaded only there
let BLD = null, perpArt = null, VORB = null;
const DOME = { mine: 'glass', fuel: 'cist', solar: 'hearth', wind: 'grow', track: 'beacon', store: 'home', salvage: 'work',
  pad: 'gate', hangar: 'sled', obs: 'scope', complex: 'works' };      // (the last four: Vesper's own, rail.js)
if (SYS === 'vesper') { Promise.all([import('./vesper/art/city.js'), import('./vesper/art/rail.js')]).then(([m, r]) => { BLD = { ...m.BLD, ...r.RAIL_BLD }; }).catch(e => console.warn('dome art', e)); import('./vesper/art/perp.js').then(m => { perpArt = m; }).catch(e => console.warn('perpetua art', e)); import('./vesper/art/orbital.js').then(m => { VORB = m; }).catch(e => console.warn('vesper orbital art', e)); }

export { ARK_BOX, LVL_W };
let failed = new Set();                 // anything that threw once is not tried again this session
export const failedArt = () => [...failed];      // (for tests)
// (the canvas's own pixel scale, which is capped below the phone's: the phone's made every drawing pick less detail)
const dpr = () => (App && App.dpr) || (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
// A negative radius makes canvas ellipse() and arc() throw, and a throw switches that drawing to its old art for the rest
// of the session. Shapes that grow in as they are built pass through tiny and inset sizes, so clamp radii at zero
// (a zero-size shape draws nothing) rather than lose the drawing over one frame's arithmetic.
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.__gfSafe) {
  for (const P of [CanvasRenderingContext2D.prototype, typeof OffscreenCanvasRenderingContext2D !== 'undefined' && OffscreenCanvasRenderingContext2D.prototype, typeof Path2D !== 'undefined' && Path2D.prototype].filter(Boolean)) {
    const el = P.ellipse, ar = P.arc;
    if (el) P.ellipse = function (x, y, rx, ry, ...r) { return el.call(this, x, y, rx > 0 ? rx : 0, ry > 0 ? ry : 0, ...r); };
    if (ar) P.arc = function (x, y, rr, ...r) { return ar.call(this, x, y, rr > 0 ? rr : 0, ...r); };
  }
  CanvasRenderingContext2D.prototype.__gfSafe = true;
}
function run(key, ctx, t, night, bias, fn) {
  if (failed.has(key)) return false;
  const ps = K.style(); ctx.save();
  try {
    K.setStyle(10); K.setTime(t); K.setNight(night);
    const m = ctx.getTransform(); K.setDetailBias(Math.max(0.3, Math.hypot(m.a, m.b) / dpr()) * bias);
    fn(); return true;
  } catch (e) { failed.add(key); console.warn('art2 fallback', key, e); return false; }
  finally { ctx.restore(); K.setStyle(ps); K.setDetailBias(1); K.setNight(0); }
}

// ---------------------------------------------------------------- base buildings
// the base draws each plot at 140 units wide; the designs are 64 m wide plots, so 1 m = 1.875 units
export const BK = 2.1;
export function building(ctx, type, L, t, night, rocket, ghost, drawRocket, rocketH, towerH) {
  if (BLD && DOME[type] && BLD[DOME[type]]) return run('d:' + type, ctx, t, night, 1, () => {
    // (a dome building sized to its plot: the city drew them at its own scale; levels past the dome's top show its top)
    const B = BLD[DOME[type]], lv = Math.max(1, Math.min(type === 'track' ? 10 : 20, L || 1)), w = B.w(lv), sc = Math.min(0.75, 62 * BK / Math.max(1, 2 * w) * 1.15);
    ctx.save(); ctx.scale(sc, sc); B.draw(ctx, 0, 0, lv, night || 0, { t }); ctx.restore();
  });
  if (type === 'complex') return false;                 // the launch complex keeps its own art (its lifters fly)
  return run('b:' + type, ctx, t, night, 1.4, () => {
    if (type === 'solar') drawSolarTower(ctx, L, BK, t);
    else if (type === 'wind') drawWindFarm(ctx, L, BK, t);
    else if (type === 'pad') drawBuilding2(ctx, 'pad', L, BK, t, { rocketH: rocketH || 30, towerH, drawRocket: rocket && !ghost ? drawRocket : null });
    else drawBuilding3(ctx, type, L, BK, t, {});
  });
}

// ---------------------------------------------------------------- station modules and the joints between them
// the station's layout keeps its own module sizes (a little larger than the design modules); scale to fit
export const lights = K.lights;          // (lit windows collected while drawing: see kit windows)
const GAME_L = { core: 11.5, lab: 8.5, hab: 7, depot: 7.5, bio: 8, air: 5, obs: 7.5 };
export function stationModule(ctx, m, k, t, sel, seed, night) {
  const s = (GAME_L[m] || 8.5) / (MOD2[m] || MOD2.lab).L;
  return run((VORB ? 'vm:' : 'm:') + m, ctx, t, night, 1, () => {
    if (VORB) VORB.vStationModule(ctx, m, MOD2[m] || MOD2.lab, k * s, t, seed, night || 0); else drawModule2(ctx, m, k * s, t, seed);      // (Skydock's glass bubbles on Vesper)
    if (sel) { const d = MOD2[m] || MOD2.lab; ctx.strokeStyle = '#f06a2c'; ctx.lineWidth = 1.5; ctx.strokeRect(-d.L / 2 * k * s - 3, -d.D / 2 * k * s - 3, d.L * k * s + 6, d.D * k * s + 6); }
  });
}
export function berthAt(ctx, x, y, axis, gap, D, k, t, seed, night) {
  return run('berth', ctx, t, night, 1, () => berth(ctx, x, y, axis, gap, D, k, t, seed));
}

// ---------------------------------------------------------------- satellites (f = how far the wings have unfolded)
export function satellite(ctx, id, k, t, f, night) {
  if (VORB) return run('vs:' + id, ctx, t, night, 1, () => VORB.vSat(ctx, id, k, t, Math.max(0, Math.min(1, f)), night || 0));      // (Vesper's hex-and-sail satellites)
  return run('s:' + id, ctx, t, night, 1, () => drawSat2(ctx, id, k, t, Math.max(0, Math.min(1, f))));
}

// ---------------------------------------------------------------- the Ark
export function ark(ctx, k, st) {
  const t = st.t || 0;
  // Vesper: Perpetua takes the Ark's place, in the Ark's footprint, its hull grown stage by stage as its sections are built
  if (SYS === 'vesper' && perpArt) return run('perp', ctx, t, K.night(), 1, () => {
    const kp = (ARK_BOX.right - ARK_BOX.left) * k / 12.6, built = Math.max(0, Math.min(6, st.built || 0));
    ctx.save(); ctx.translate((ARK_BOX.left + 0.47 * (ARK_BOX.right - ARK_BOX.left)) * k, 0);
    if (st.mode === 'blueprint' || built < 6) { ctx.save(); ctx.globalAlpha *= st.mode === 'blueprint' ? 0.3 : 0.12; perpArt.perpSide(ctx, kp, { st: 6 }); ctx.restore(); }      // (the whole ship's outline, faint, so its shape always reads)
    if (built > 0) perpArt.perpSide(ctx, kp, { st: built });
    ctx.restore();
  });
  return run('ark', ctx, t, K.night(), 1, () => drawArk3(ctx, k, { order: st.order, built: st.built || 0, cur: st.cur ?? -1, prog: st.prog ?? 0, t, ghosts: st.mode === 'blueprint', engine: st.engine, rad: st.rad, stock: st.stock, haul: st.haul }));
}

// ---------------------------------------------------------------- colonies: modules, and each world's own sky and weather
export function colonyModule(ctx, m, w, k, t, world, i, night) {
  let ok = false;
  const done = run('c:' + m, ctx, t, night, 1, () => { ok = colonyModule10(ctx, m, w, k, t, world, i); });
  return done && ok;
}
// a colony building that has grown to a level (one per kind of module: each one sent upgrades it, 1..5)
export function colonyLevel(ctx, m, lvl, k, t, world, night) {
  let ok = false;
  const done = run('cl:' + m, ctx, t, night, 1, () => { ok = drawLevel(ctx, m, lvl, k, t, world) > 0; });
  return done && ok;
}
const H = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// sky things behind the colony (drawn after the sky gradient, before the horizon): Terra low over Selene, the far
// vent and its umbrella plume on Ignis, dust devils (and storms) on Rubra. Units: metres, ground at y = 0, k px/m.
export function colonyBack(ctx, L, k, t, world, night) {
  return run('cb:' + world, ctx, t, night, 1, () => {
    const x0 = L.left - 120, x1 = L.right + 160;
    if (world === 'selene') {
      // (Terra in the sky is drawn by the renderer now, from the planet's own textures: see skyGlobe)
    } else if (world === 'ignis') {
      // a far volcano past the colony: a broad dark cone, its crater glowing, lava threads down its flank, and an ash
      // column rising and spreading downwind into a flat-topped cloud. Soft puffs, each faded at its edge (the old
      // plume was a hoop of hard-edged ellipses and read as a glitch in the sky)
      const vx = L.left - 50, sh = 16, cw = 5;
      { const g = ctx.createLinearGradient(0, -sh * k, 0, 0); g.addColorStop(0, 'rgba(46,40,38,0.92)'); g.addColorStop(1, 'rgba(30,26,25,0.92)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((vx - 58) * k, 0);
        ctx.quadraticCurveTo((vx - 18) * k, -3 * k, (vx - cw) * k, -sh * k); ctx.lineTo((vx + cw) * k, -sh * k);
        ctx.quadraticCurveTo((vx + 20) * k, -3 * k, (vx + 62) * k, 0); ctx.closePath(); ctx.fill(); }
      // the crater's glow, flickering slowly, and lava threads down the flank
      { const fl = 0.8 + 0.2 * Math.sin(t * 1.3) * Math.sin(t * 0.37 + 1), gr = 7 * k;
        const gl = ctx.createRadialGradient(vx * k, -sh * k, 0, vx * k, -sh * k, gr); gl.addColorStop(0, `rgba(255,150,70,${0.6 * fl})`); gl.addColorStop(0.35, `rgba(255,110,40,${0.28 * fl})`); gl.addColorStop(1, 'rgba(255,90,30,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(vx * k, -sh * k, gr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(255,120,50,${0.55 * fl})`; ctx.lineWidth = Math.max(0.6, 0.12 * k); ctx.beginPath();
        for (const [d0, d1, len] of [[-2, -9, 10], [1.5, 7, 8]]) { ctx.moveTo((vx + d0) * k, -sh * k); ctx.quadraticCurveTo((vx + (d0 + d1) / 2) * k, -(sh - len * 0.5) * k, (vx + d1) * k, -(sh - len) * k); }
        ctx.stroke(); }
      // the ash column: puffs leave the crater, rise and drift downwind, then spread out flat at the top
      const N = 22, rise = 44;
      for (let i = 0; i < N; i++) {
        const f = ((t * 0.018 + i / N) % 1 + 1) % 1, up = Math.min(1, f / 0.7), spread = Math.max(0, (f - 0.6) / 0.4);
        const y = -sh - rise * (1 - Math.pow(1 - up, 1.6)), x = vx + f * 14 + spread * (H(i * 5) - 0.3) * 40, r = (2.5 + f * 9 + spread * 6) * k;
        const a = 0.22 * Math.min(1, f / 0.08) * (1 - Math.pow(f, 3)), lit = Math.max(0, 1 - f * 3.5);
        const c = [Math.round(70 + 120 * lit), Math.round(62 + 40 * lit), Math.round(58 + 10 * lit)];
        const pg = ctx.createRadialGradient(x * k, y * k, 0, x * k, y * k, r); pg.addColorStop(0, `rgba(${c},${a})`); pg.addColorStop(0.6, `rgba(${c},${a * 0.55})`); pg.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(x * k, y * k, r, 0, Math.PI * 2); ctx.fill();
      }
    } else if (world === 'rubra') {
      for (let i = 0; i < 2; i++) { const span = x1 - x0, dx = x0 + (((t * (1.2 + i * 0.5) + i * 90) % span) + span) % span, hgt = 18 + i * 8;
        for (let j = 0; j < 12; j++) { const f = j / 12, w2 = 0.8 + f * 2.8, wob = Math.sin(t * 3 + f * 6 + i) * 0.8 * f;
          ctx.fillStyle = `rgba(${SYS === 'vesper' ? '226,236,242' : '200,140,100'},${0.1 * (1 - f * 0.6)})`; ctx.beginPath(); ctx.ellipse((dx + wob) * k, -f * hgt * k, w2 * k, 1 * k, 0, 0, Math.PI * 2); ctx.fill(); } }
    }
  });
}
// weather in front of the colony: Rubra's dust storms (the sun dims, dust streams past), ash falling on Ignis, and on
// Selene at night the blue light of Terra on everything. Storms come and go on a slow cycle of their own.
export function rubraStorm(t) { const P = 420, kk = Math.floor(t / P), ph = (t % P) / P; if (H(kk * 3 + 1) > 0.4) return 0; return Math.max(0, Math.sin(ph * Math.PI) * 1.4 - 0.2); }
export function colonyFront(ctx, L, k, t, world, night) {
  return run('cf:' + world, ctx, t, night, 1, () => {
    const x0 = L.left - 120, x1 = L.right + 160;
    if (world === 'rubra') {
      const st = Math.min(1, rubraStorm(t)); if (st <= 0.01) return;
      // the dust in the air: across the whole view and thinning upward (it was a box with ends and a hard top, which
      // showed as a pale rectangle over the colony when zoomed out)
      { const dg = ctx.createLinearGradient(0, 2 * k, 0, -160 * k);
        const dc = SYS === 'vesper' ? '196,210,224' : '150,92,60';      // (on Umbra the storms are snow squalls)
        dg.addColorStop(0, `rgba(${dc},${0.35 * st})`); dg.addColorStop(0.6, `rgba(${dc},${0.3 * st})`); dg.addColorStop(1, `rgba(${dc},0)`);
        ctx.fillStyle = dg; { const a = Math.min(x0 * k, -6000), b = Math.max(x1 * k, 6000); ctx.fillRect(a, -160 * k, b - a, 162 * k); } }
      ctx.strokeStyle = `rgba(${SYS === 'vesper' ? '238,244,250' : '210,150,105'},${0.35 * st})`; ctx.lineWidth = Math.max(1, 0.12 * k);
      ctx.beginPath(); for (let i = 0; i < 70; i++) { const y = -H(i) * 40, sp = 30 + H(i + 9) * 30, x = x0 + (((t * sp + H(i * 3) * 999) % (x1 - x0)) + (x1 - x0)) % (x1 - x0); ctx.moveTo(x * k, y * k); ctx.lineTo((x + 4 + H(i) * 6) * k, (y + 0.3) * k); } ctx.stroke();
    } else if (world === 'ignis') {
      ctx.fillStyle = 'rgba(60,56,54,0.8)';
      for (let i = 0; i < 90; i++) { const sp = 1.5 + H(i) * 1.5, y = -60 + ((t * sp + H(i * 7) * 60) % 62), x = x0 + H(i * 3) * (x1 - x0) + Math.sin(t * 0.7 + i) * 1.5 + (y + 60) * 0.25;
        ctx.fillRect(x * k, y * k, Math.max(1, 0.18 * k), Math.max(1, 0.18 * k)); }
      ctx.strokeStyle = 'rgba(255,130,50,0.7)'; ctx.lineWidth = Math.max(1, 0.12 * k); ctx.beginPath();          // glowing fissures in the ground
      for (let i = 0; i < 8; i++) { let x = x0 + H(i * 13) * (x1 - x0), y = 0.8 + H(i * 3) * 3; ctx.moveTo(x * k, y * k); for (let j = 0; j < 5; j++) { x += 1 + H(i * 7 + j) * 3; y += (H(i + j * 5) - 0.5) * 0.8; ctx.lineTo(x * k, Math.max(0.4, y) * k); } }
      ctx.stroke();
    } else if (world === 'selene' && night > 0.3) {
      // earthshine: a soft blue glow low over the ground, fading up into the black sky (no hard edge)
      const eg = ctx.createLinearGradient(0, 4 * k, 0, -60 * k);
      eg.addColorStop(0, `rgba(110,150,220,${0.1 * night})`); eg.addColorStop(0.35, `rgba(110,150,220,${0.05 * night})`); eg.addColorStop(1, 'rgba(110,150,220,0)');
      ctx.fillStyle = eg; { const a = Math.min((x0 - 600) * k, -6000), b = Math.max((x1 + 600) * k, 6000); ctx.fillRect(a, -60 * k, b - a, 64 * k); }      // (past the screen's edges at any zoom)
    }
  });
}

// ---------------------------------------------------------------- the orbital colonies: Jovus refinery, Aurelia skyhook
// each returns the module tap targets in the base's own drawing frame (metres along x, y down), indexed like the
// game's module list, so selecting a module works exactly as before
// tap targets, by module index: every module of a kind points at its section (so tapping it selects the first of them)
function jovusPts(mods, pop) {
  const L = jovusLayout3(mods, pop), out = [];
  for (const p of L.mods) for (const j of p.idxs) out[j] = { x: p.x, y: p.m === 'hab' && p.lvl >= 3 ? 2 : 0, r: p.m === 'hub' ? 4 : Math.max(3.4, p.w * 0.42) };
  return out;
}
export const SKY_TIP = 60;
function skyPts(mods, pop) {
  const L = skyLayout(mods, pop), out = [];
  for (const p of L.mods) for (const j of p.idxs) out[j] = { x: p.x, y: 0, r: p.m === 'hub' ? 3.5 : Math.max(3, p.w * 0.42) };
  const sx = scoopXs(L.scoop); for (const j of L.scoopIdxs) out[j] = { x: (sx[0] + sx[sx.length - 1]) / 2, y: SKY_TIP, r: 6 + (sx[sx.length - 1] - sx[0]) / 2 };
  mods.forEach((m, j) => { if (!out[j]) out[j] = { x: 0, y: 0, r: 3 }; });
  return out;
}
export function orbitalBase(ctx, body, mods, k, t, selIdx, hits, sx, sy, ang, night, noDeck = false, pop = 0) {
  const sky = body === 'aurelia';
  const ok = run('ob:' + (sky ? 'sky' : 'jov') + (VORB ? 'v' : ''), ctx, t, night, 1, () => {
    // (on Vesper: Nerea's harbour and Halcyon's ring skimmer, at the same section positions: see vesper/art/orbital.js)
    if (VORB && sky) { const L = skyLayout(mods, pop); VORB.vSkyhook(ctx, L, k, t, night || 0, { tip: SKY_TIP, scoops: L.scoop }); }
    else if (VORB) VORB.vRefinery(ctx, jovusLayout3(mods, pop), k, t, night || 0);
    else if (sky) drawSkyhook3(ctx, mods, k, t, { tether: SKY_TIP, deck: !noDeck, pop }); else drawJovus3(ctx, mods, k, t, pop);
  });
  if (!ok) return false;
  const pts = sky ? skyPts(mods, pop) : jovusPts(mods, pop);
  pts.forEach((p, i) => {
    if (!p) return;
    if (i === selIdx) { ctx.strokeStyle = '#f06a2c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x * k, p.y * k, p.r * k + 3, 0, Math.PI * 2); ctx.stroke(); }
    if (hits) { const c = Math.cos(ang), sn = Math.sin(ang), lx = p.x * k, ly = p.y * k; hits.push({ type: 'module', id: hits.baseId, idx: i, sx: sx + lx * c - ly * sn, sy: sy + lx * sn + ly * c, r: Math.max(12, p.r * k) }); }
  });
  return true;
}

// ---------------------------------------------------------------- rockets: the program's markings on every stage
// (the vertical GRIM FRONTIER on the booster with the chevron below it, a small mark on upper stages), and the LOX
// boil-off venting from the booster while it stands fuelled on the pad
export function rocketSkin(ctx, s) {
  const { kind, wk, bottom, h, k } = s; if (wk < 5 || h < 12) return;
  ctx.save();
  const ink = s.livery === 'carbon' || (SYS === 'vesper' && (s.livery === 'carbon' || s.livery === 'steel')) ? 'rgba(236,231,220,0.8)' : 'rgba(46,48,54,0.82)';
  if (kind === 'booster') {
    const fs = Math.min(wk * 0.36, h * 0.05); if (fs >= 4) {
      ctx.translate(-wk * 0.12, bottom - h * 0.42); ctx.rotate(-Math.PI / 2);
      ctx.font = `600 ${fs}px 'GF Display', 'Barlow Condensed', sans-serif`; if ('letterSpacing' in ctx) ctx.letterSpacing = `${fs * 0.12}px`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink; ctx.fillText(SYS === 'vesper' ? 'VESPER' : 'TERMINUS', 0, 0);
    }
    ctx.restore(); ctx.save();
    const my = bottom - h * 0.1, mw = wk * 0.22; ctx.fillStyle = '#f06a2c';
    if (SYS === 'vesper') { ctx.strokeStyle = '#c9a24e'; ctx.lineWidth = Math.max(0.6, mw * 0.22); ctx.beginPath(); ctx.arc(0, my - mw * 0.5, mw * 0.5, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, my - mw * 0.5, mw * 0.18, 0, Math.PI * 2); ctx.fill(); }      // (Vesper's mark: a ring round a star)
    else { ctx.beginPath(); ctx.moveTo(-mw, my); ctx.lineTo(0, my - mw * 0.85); ctx.lineTo(mw, my); ctx.lineTo(mw * 0.62, my); ctx.lineTo(0, my - mw * 0.48); ctx.lineTo(-mw * 0.62, my); ctx.closePath(); ctx.fill(); }
  } else {
    const my = bottom - h * 0.35, mw = wk * 0.15; ctx.fillStyle = '#f06a2c';
    ctx.beginPath(); ctx.moveTo(-mw, my); ctx.lineTo(0, my - mw * 0.85); ctx.lineTo(mw, my); ctx.lineTo(mw * 0.62, my); ctx.lineTo(0, my - mw * 0.48); ctx.lineTo(-mw * 0.62, my); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
// payloads riding in the stack (shown when the fairing is off): the new stowed payloads, scaled into the game's part size
const DESIGN_H = { sat1: 3.4, sat2: 7.6, comm1: 4.6, stcore: 6.5, mlab: 6.1, mhab: 5.7, mdepot: 5.5, mbio: 5.9, mair: 3.9, mobs: 5.5, arkpod: 4.7, mdock: 6.0, freighter: 3.9, marray: 4.3, mring: 5.6 };
export function payload(ctx, id, hGame, k, t) {
  const dh = DESIGN_H[id] || 4.6, s = hGame / dh;
  return run('p:' + id, ctx, t, 0, 1, () => drawPayload2(ctx, id, k * s, t));
}

// a radiator panel in the current art (panelled, a coolant pulse along it, a root bar), going dark in a planet's shadow
export function radiator(ctx, x, y, w, h, k, o, t, night) { return run('radiator', ctx, t, night, 1, () => K.radiator(ctx, x, y, w, h, k, o)); }

// ---------------------------------------------------------------- station storage modules (big; along x, centred)
// Metal Silo, He-3 Tank and Exotics Vault: see drawStore2 in dev/designs/craft.js
export function storeModule(ctx, m, k, t, sel, seed, night, d) {
  return run('s:' + m, ctx, t, night, 1, () => {
    drawStore2(ctx, m, d.L, d.D, k, t, seed);
    if (sel) { ctx.strokeStyle = '#f06a2c'; ctx.lineWidth = 1.5; ctx.strokeRect(-d.L / 2 * k - 3, -d.D / 2 * k - 3, d.L * k + 6, d.D * k + 6); }
  });
}
