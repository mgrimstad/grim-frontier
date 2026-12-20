// Grim Frontier — the bridge from the game to the v10 art (dev/kit.js and dev/designs). The designs are drawn in
// metres; each call here picks the scale, switches the art kit to the v10 palette and finish for the length of the
// draw, sets its clock and its light, and puts everything back afterwards, so nothing else that shares the kit (the
// developer gallery) is touched. Every entry point is wrapped so that if a drawing ever throws, the game falls back to
// its previous art for that object instead of breaking the frame.
import * as K from '../dev/kit.js';
import { drawBuilding3 } from '../dev/designs/buildings3.js';
import { drawBuilding2 } from '../dev/designs/buildings.js';
import { drawSolarTower, drawWindFarm } from '../dev/designs/power9.js';
import { drawModule2, MOD2, berth, drawSat2, drawPayload2 } from '../dev/designs/craft.js';
import { drawArk3, ARK_BOX } from '../dev/designs/ark3.js';
import { colonyModule10 } from '../dev/designs/colony7.js';
import { drawJovus3, jovusLayout3, drawSkyhook3 } from '../dev/designs/orbital3.js';

export { ARK_BOX };
let failed = new Set();                 // anything that threw once is not tried again this session
export const failedArt = () => [...failed];      // (for tests)
const dpr = () => (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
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
  return run('m:' + m, ctx, t, night, 1, () => {
    drawModule2(ctx, m, k * s, t, seed);
    if (sel) { const d = MOD2[m] || MOD2.lab; ctx.strokeStyle = '#f06a2c'; ctx.lineWidth = 1.5; ctx.strokeRect(-d.L / 2 * k * s - 3, -d.D / 2 * k * s - 3, d.L * k * s + 6, d.D * k * s + 6); }
  });
}
export function berthAt(ctx, x, y, axis, gap, D, k, t, seed, night) {
  return run('berth', ctx, t, night, 1, () => berth(ctx, x, y, axis, gap, D, k, t, seed));
}

// ---------------------------------------------------------------- satellites (f = how far the wings have unfolded)
export function satellite(ctx, id, k, t, f, night) {
  return run('s:' + id, ctx, t, night, 1, () => drawSat2(ctx, id, k, t, Math.max(0, Math.min(1, f))));
}

// ---------------------------------------------------------------- the Ark
export function ark(ctx, k, st) {
  const t = st.t || 0;
  return run('ark', ctx, t, 0, 1, () => drawArk3(ctx, k, { built: st.built || 0, cur: st.cur ?? -1, prog: st.prog ?? 0, t, ghosts: st.mode === 'blueprint', engine: st.engine, rad: st.rad }));
}

// ---------------------------------------------------------------- colonies: modules, and each world's own sky and weather
export function colonyModule(ctx, m, w, k, t, world, i, night) {
  let ok = false;
  const done = run('c:' + m, ctx, t, night, 1, () => { ok = colonyModule10(ctx, m, w, k, t, world, i); });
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
      const vx = L.left - 50, top = -60;
      ctx.fillStyle = 'rgba(40,36,36,0.7)'; ctx.beginPath(); ctx.moveTo((vx - 40) * k, 0); ctx.lineTo((vx - 4) * k, -16 * k); ctx.lineTo((vx + 4) * k, -16 * k); ctx.lineTo((vx + 44) * k, 0); ctx.fill();
      const gl = ctx.createRadialGradient(vx * k, -16 * k, 0, vx * k, -16 * k, 8 * k); gl.addColorStop(0, 'rgba(255,120,50,0.55)'); gl.addColorStop(1, 'rgba(255,120,50,0)'); ctx.fillStyle = gl; ctx.fillRect((vx - 8) * k, -24 * k, 16 * k, 16 * k);
      for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI, ph = (t * 0.05 + H(i)) % 1, r = 16 + ph * 8;
        ctx.fillStyle = `rgba(210,190,140,${0.06 * (1 - ph)})`; ctx.beginPath(); ctx.ellipse((vx + Math.cos(a) * r) * k, (top + 6 - Math.sin(a) * 8 + ph * 10) * k, 4 * k, 2.6 * k, 0, 0, Math.PI * 2); ctx.fill(); }
    } else if (world === 'rubra') {
      for (let i = 0; i < 2; i++) { const span = x1 - x0, dx = x0 + (((t * (1.2 + i * 0.5) + i * 90) % span) + span) % span, hgt = 18 + i * 8;
        for (let j = 0; j < 12; j++) { const f = j / 12, w2 = 0.8 + f * 2.8, wob = Math.sin(t * 3 + f * 6 + i) * 0.8 * f;
          ctx.fillStyle = `rgba(200,140,100,${0.1 * (1 - f * 0.6)})`; ctx.beginPath(); ctx.ellipse((dx + wob) * k, -f * hgt * k, w2 * k, 1 * k, 0, 0, Math.PI * 2); ctx.fill(); } }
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
        dg.addColorStop(0, `rgba(150,92,60,${0.35 * st})`); dg.addColorStop(0.6, `rgba(150,92,60,${0.3 * st})`); dg.addColorStop(1, 'rgba(150,92,60,0)');
        ctx.fillStyle = dg; { const a = Math.min(x0 * k, -6000), b = Math.max(x1 * k, 6000); ctx.fillRect(a, -160 * k, b - a, 162 * k); } }
      ctx.strokeStyle = `rgba(210,150,105,${0.35 * st})`; ctx.lineWidth = Math.max(1, 0.12 * k);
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
function jovusPts(mods) {
  const L = jovusLayout3(mods), out = []; let j = 0;
  for (const p of L.mods) { if (p.m === 'column') continue; out[j] = { x: p.x, y: 0, r: (p.m === 'hub' ? 4 : 3.4) }; j++; }
  return out;
}
const SKY_TIP = 60;
function skyPts(mods) {
  const out = [], side = []; mods.forEach((m, j) => { if (m === 'hab' || m === 'lab') side.push(j); });
  const nSide = side.length;
  mods.forEach((m, j) => {
    if (m === 'hub') out[j] = { x: 0, y: 0, r: 3.5 };
    else if (m === 'skimmer') out[j] = { x: 0, y: SKY_TIP, r: 6 };
    else if (m === 'depot') out[j] = { x: -(4.2 + Math.ceil(nSide / 2) * 6.6 + 3), y: 0, r: 3 };
    else if (m === 'hab' || m === 'lab') { const i = side.indexOf(j), sd = i % 2 ? -1 : 1, n = Math.floor(i / 2); out[j] = { x: sd * (4.2 + n * 6.6 + (MOD2[m] || MOD2.lab).L / 2), y: 0, r: 3 }; }
    else out[j] = { x: 0, y: 0, r: 3 };
  });
  return out;
}
export function orbitalBase(ctx, body, mods, k, t, selIdx, hits, sx, sy, ang, night) {
  const sky = body === 'aurelia';
  const ok = run('ob:' + (sky ? 'sky' : 'jov'), ctx, t, night, 1, () => {
    if (sky) drawSkyhook3(ctx, mods, k, t, { tether: SKY_TIP }); else drawJovus3(ctx, mods, k, t);
  });
  if (!ok) return false;
  const pts = sky ? skyPts(mods) : jovusPts(mods);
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
  const ink = s.livery === 'carbon' ? 'rgba(236,231,220,0.8)' : 'rgba(46,48,54,0.82)';
  if (kind === 'booster') {
    const fs = Math.min(wk * 0.36, h * 0.05); if (fs >= 4) {
      ctx.translate(-wk * 0.12, bottom - h * 0.42); ctx.rotate(-Math.PI / 2);
      ctx.font = `600 ${fs}px 'GF Display', 'Barlow Condensed', sans-serif`; if ('letterSpacing' in ctx) ctx.letterSpacing = `${fs * 0.12}px`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink; ctx.fillText('GRIM FRONTIER', 0, 0);
    }
    ctx.restore(); ctx.save();
    const my = bottom - h * 0.1, mw = wk * 0.22; ctx.fillStyle = '#f06a2c';
    ctx.beginPath(); ctx.moveTo(-mw, my); ctx.lineTo(0, my - mw * 0.85); ctx.lineTo(mw, my); ctx.lineTo(mw * 0.62, my); ctx.lineTo(0, my - mw * 0.48); ctx.lineTo(-mw * 0.62, my); ctx.closePath(); ctx.fill();
  } else {
    const my = bottom - h * 0.35, mw = wk * 0.15; ctx.fillStyle = '#f06a2c';
    ctx.beginPath(); ctx.moveTo(-mw, my); ctx.lineTo(0, my - mw * 0.85); ctx.lineTo(mw, my); ctx.lineTo(mw * 0.62, my); ctx.lineTo(0, my - mw * 0.48); ctx.lineTo(-mw * 0.62, my); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
// payloads riding in the stack (shown when the fairing is off): the new stowed payloads, scaled into the game's part size
const DESIGN_H = { sat1: 3.4, sat2: 7.6, comm1: 4.6, stcore: 6.5, mlab: 6.1, mhab: 5.7, mdepot: 5.5, mbio: 5.9, mair: 3.9, mobs: 5.5, arkpod: 4.7, freighter: 3.9 };
export function payload(ctx, id, hGame, k, t) {
  const dh = DESIGN_H[id] || 4.6, s = hGame / dh;
  return run('p:' + id, ctx, t, 0, 1, () => drawPayload2(ctx, id, k * s, t));
}

// a radiator panel in the current art (panelled, a coolant pulse along it, a root bar), going dark in a planet's shadow
export function radiator(ctx, x, y, w, h, k, o, t, night) { return run('radiator', ctx, t, night, 1, () => K.radiator(ctx, x, y, w, h, k, o)); }

// ---------------------------------------------------------------- station storage modules (big; along x, centred)
// Metal Silo: a fat pressurised drum with ribbed bands, berthing collars and a cargo hatch; He-3 Tank: a frame
// carrying three cryogenic spheres (the Ark's sage band) on a manifold; Exotics Vault: an armoured box with a rack of
// coloured canisters behind a window. Each has a berthing collar at both ends and a name stencil.
export function storeModule(ctx, m, k, t, sel, seed, night, d) {
  return run('s:' + m, ctx, t, night, 1, () => {
    const C = K.C, L = d.L, D = d.D, x0 = -L / 2;
    const collar = x => { K.block(ctx, x - 0.4, -D * 0.32, 0.8, D * 0.64, C.steelD, k); };
    if (m === 'silo') {
      K.cylH(ctx, x0 + 0.6, 0, L - 1.2, D, [212, 208, 198], k, { seg: 6 });
      ctx.fillStyle = K.rgba([150, 146, 138], 0.9);
      for (let i = 1; i < 6; i++) ctx.fillRect((x0 + 0.6 + i * (L - 1.2) / 6 - 0.12) * k, -D / 2 * k, Math.max(1, 0.24 * k), D * k);      // ribs
      K.foil(ctx, x0 + 1.4, -D * 0.38, L * 0.32, D * 0.26, k, seed, false);
      K.block(ctx, x0 + L * 0.52, -D * 0.36, L * 0.3, D * 0.5, [190, 186, 176], k);                                         // the cargo hatch
      ctx.strokeStyle = K.rgba([90, 92, 96], 0.6); ctx.lineWidth = K.lw(k, 0.06); ctx.strokeRect((x0 + L * 0.52 + 0.3) * k, (-D * 0.36 + 0.3) * k, (L * 0.3 - 0.6) * k, (D * 0.5 - 0.6) * k);
      K.stencil(ctx, 'METAL', x0 + L * 0.53, D * 0.3, k, 0.7, [70, 72, 76], 0.8, 'left');
      K.stripe(ctx, x0 + 0.8, D * 0.4, L - 1.6, 0.18, k);
    } else if (m === 'he3t') {
      K.truss(ctx, x0 + 0.5, -D / 2 + 0.6, x0 + L - 0.5, -D / 2 + 0.6, 1, k, C.steel);
      K.truss(ctx, x0 + 0.5, D / 2 - 0.6, x0 + L - 0.5, D / 2 - 0.6, 1, k, C.steel);
      K.pipe(ctx, x0 + 0.5, 0, x0 + L - 0.5, 0, k, 0.5, C.steelD);
      const r = Math.min(D / 2 - 0.4, (L - 1.6) / 6);
      for (let i = 0; i < 3; i++) {
        const x = x0 + 0.8 + r + i * (2 * r + 0.0) + (L - 1.6 - 6 * r) / 2 + 0.01;
        K.sphere(ctx, x, 0, r, K.mix(C.silver, C.bone, 0.35), k);
        ctx.fillStyle = K.rgba(C.he3, 0.9); ctx.beginPath(); ctx.ellipse(x * k, 0, r * k, r * 0.2 * k, 0, 0, Math.PI); ctx.lineTo((x - r) * k, -0.7 * k); ctx.ellipse(x * k, -0.7 * k, r * k, r * 0.2 * k, 0, Math.PI, 0, true); ctx.fill();
        if (K.detail(k) > 0.05) K.stencil(ctx, 'He-3', x, r * 0.55, k, 0.55, [70, 72, 76], 0.75, 'center');
      }
      // a frost glint now and then where the cold lines run
      if (Math.sin(t * 0.7 + seed) > 0.9) { ctx.fillStyle = 'rgba(220,240,255,0.5)'; ctx.fillRect((x0 + L * 0.3) * k, -0.2 * k, L * 0.4 * k, Math.max(1, 0.2 * k)); }
    } else {
      K.block(ctx, x0 + 0.6, -D / 2, L - 1.2, D, [148, 154, 162], k);
      ctx.fillStyle = K.rgba([110, 116, 124], 0.9);
      for (let i = 1; i < 5; i++) ctx.fillRect((x0 + 0.6 + i * (L - 1.2) / 5) * k - 0.5, -D / 2 * k, 1, D * k);                  // armour plates
      // the window onto the canister rack: exotic materials in their colours
      const wx = x0 + L * 0.2, ww = L * 0.6, wy = -D * 0.28, wh = D * 0.5;
      ctx.fillStyle = 'rgba(14,16,22,0.95)'; ctx.fillRect(wx * k, wy * k, ww * k, wh * k);
      const cols = [[196, 170, 255], [120, 210, 140], [150, 210, 255], [255, 190, 140]];
      for (let i = 0; i < 8; i++) { const c = cols[i % 4]; ctx.fillStyle = K.glow(c, 0.75 + 0.2 * Math.sin(t * 1.3 + i)); ctx.fillRect((wx + 0.3 + i * (ww - 0.6) / 8) * k, (wy + 0.4) * k, ((ww - 0.6) / 8 - 0.25) * k, (wh - 0.8) * k); }
      K.stencil(ctx, 'EXOTICS', x0 + 0.9, D * 0.36, k, 0.6, [40, 42, 46], 0.8, 'left');
      K.stripe(ctx, x0 + 0.8, -D * 0.42, L - 1.6, 0.18, k);
    }
    collar(x0 + 0.4); collar(x0 + L - 0.4);
    if (sel) { ctx.strokeStyle = '#f06a2c'; ctx.lineWidth = 1.5; ctx.strokeRect(-L / 2 * k - 3, -D / 2 * k - 3, L * k + 6, D * k + 6); }
  });
}
