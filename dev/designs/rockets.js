// Proposed: the launcher family. References: Falcon 9 / Heavy (raceways, grid fins, carbon interstage, legs), New
// Glenn and Starship (frost bands, heat shields), Saturn V (roll pattern on the sounding rocket), Ariane 6 (fairing
// separation lines and acoustic vents). The language: one family resemblance — off-white tanks, graphite interstage
// and engine section, a single orange stripe under the interstage, the program mark low on the booster, a cable raceway
// down the side, grid fins and carbon legs on everything that flies home. Proportions slender (12–15:1).
import { C, rgba, mix, shade, lw, detail, cylV, block, bell, stencil, stripe, navLight, hash, night, style, vapor } from '../kit.js';

export const FAMILY = {
  sounding:   { name: 'Sounding Rocket', stages: [{ D: 1.1, H: 10.5, eng: 1, fins: true }], nose: { D: 1.1, H: 3.4 } },
  pathfinder: { name: 'Pathfinder', stages: [{ D: 1.9, H: 15.5, eng: 3, legs: true, grid: true }, { D: 1.9, H: 5.2, eng: 1, inter: 2.2 }], fairing: { D: 2.6, H: 4.4 } },
  workhorse:  { name: 'Workhorse', stages: [{ D: 3.7, H: 40, eng: 9, legs: true, grid: true }, { D: 3.7, H: 12, eng: 1, inter: 5 }], fairing: { D: 5.2, H: 12 } },
  voyager:    { name: 'Voyager', stages: [{ D: 3.7, H: 40, eng: 9, legs: true, grid: true, side: true }, { D: 3.7, H: 11, eng: 1, inter: 5, nuclear: true }], fairing: { D: 5.2, H: 10 } },
  colossus:   { name: 'Colossus', stages: [{ D: 6, H: 52, eng: 21, legs: true, grid: true }, { D: 6, H: 18, eng: 3, inter: 6 }], fairing: { D: 7.4, H: 16 } },
};
export function familyHeight(id) { const f = FAMILY[id]; return f.stages.reduce((h, s) => h + s.H + (s.inter || 0), 0) + (f.fairing ? f.fairing.H : f.nose.H) + 2.4; }

// draws standing on y = 0 (the engine exits), k px/m; o.fuelled adds frost bands
export function drawLauncher2(ctx, id, k, t, o = {}) {
  const F = FAMILY[id]; let y = 0;
  F.stages.forEach((s, i) => {
    const booster = i === 0, hidden = !booster && s.inter, engH = hidden ? 0 : Math.max(1.1, s.D * (booster ? 0.55 : 0.75));
    // engines: a cluster under a heat shield (booster) or a single vacuum bell (upper)
    if (booster) {
      const n = Math.min(5, s.eng), ew = s.D / n * 0.92;
      for (let e = 0; e < n; e++) bell(ctx, -s.D / 2 + ew * 0.54 + e * (s.D - ew * 1.08) / Math.max(1, n - 1), y - engH, ew * 0.42, ew, engH, k);
      if (s.eng > n) stencil(ctx, `${s.eng}×`, s.D / 2 + 0.6, y - engH / 2, k, 0.6, [150, 150, 150], 0.6);
    } else if (!s.inter) { bell(ctx, 0, y - engH, s.D * 0.25, s.D * 0.55, engH, k); }
    y -= engH;
    // thrust section: graphite skirt with the heat shield lip, legs folded against it
    const skirt = hidden ? 0 : s.D * 0.38;
    if (skirt) { cylV(ctx, 0, y, s.D, skirt, C.graphite, k, {}); ctx.fillStyle = rgba(C.carbon); ctx.fillRect(-s.D / 2 * k, (y - 0.12) * k, s.D * k, 0.12 * k); }
    if (s.legs) for (const sd of [-1, 1]) { ctx.fillStyle = rgba(C.carbon); ctx.beginPath(); ctx.moveTo(sd * s.D / 2 * k, (y + engH * 0.6) * k); ctx.lineTo(sd * (s.D / 2 + 0.22) * k, (y + engH * 0.4) * k); ctx.lineTo(sd * (s.D / 2 + 0.16) * k, (y - s.D * 1.6) * k); ctx.lineTo(sd * s.D / 2 * k, (y - s.D * 1.7) * k); ctx.closePath(); ctx.fill(); }
    if (s.fins) for (const sd of [-1, 1]) { ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.moveTo(sd * s.D / 2 * k, y * k); ctx.lineTo(sd * (s.D / 2 + s.D * 0.8) * k, (y + 0.3) * k); ctx.lineTo(sd * s.D / 2 * k, (y - s.D * 1.8) * k); ctx.fill(); }
    y -= skirt;
    // the tank body: off-white, weld rings, raceway, frost band over the LOX tank when fuelled
    const H = s.H - skirt;
    cylV(ctx, 0, y, s.D, H, C.bone, k, { seg: Math.max(2.4, s.D * 1.1) });
    ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.fillRect((s.D * 0.22) * k, (y - H) * k, Math.max(1, s.D * 0.06 * k), H * k);    // raceway
    if (style() >= 8) vapor(ctx, s.D * 0.52, y - H * (booster ? 0.62 : 0.85), k, Math.max(0.5, s.D * 0.32), i * 5 + id.length, 1, 5);   // LOX boil-off venting
    if (o.fuelled) { const fy = y - H * 0.18, fh = H * 0.34; const g = ctx.createLinearGradient(0, (fy - fh) * k, 0, fy * k); g.addColorStop(0, 'rgba(240,244,250,0)'); g.addColorStop(0.3, 'rgba(240,244,250,0.35)'); g.addColorStop(1, 'rgba(240,244,250,0.12)'); ctx.fillStyle = g; ctx.fillRect(-s.D / 2 * k, (fy - fh) * k, s.D * k, fh * k); }
    if (booster) {
      stencil(ctx, 'GRIM FRONTIER', -s.D * 0.12, y - H * 0.3, k, Math.min(1.2, s.D * 0.28), [60, 62, 66], 0.85, 'center', true);
      ctx.fillStyle = rgba(C.orange); const my = y - H * 0.08; ctx.beginPath(); ctx.moveTo((-s.D * 0.2) * k, my * k); ctx.lineTo(0, (my - s.D * 0.18) * k); ctx.lineTo((s.D * 0.2) * k, my * k); ctx.lineTo((s.D * 0.13) * k, my * k); ctx.lineTo(0, (my - s.D * 0.1) * k); ctx.lineTo((-s.D * 0.13) * k, my * k); ctx.fill();
    }
    if (s.side) for (const sd of [-1, 1]) { ctx.save(); ctx.translate(sd * (s.D * 0.5 + 0.8) * k, 0); cylV(ctx, 0, y + skirt, 1.6, H * 0.55, C.bone, k, { seg: 3 }); ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(-0.8 * k, (y + skirt - H * 0.55) * k); ctx.lineTo(0, (y + skirt - H * 0.55 - 1.2) * k); ctx.lineTo(0.8 * k, (y + skirt - H * 0.55) * k); ctx.fill(); bell(ctx, 0, y + skirt, 0.4, 1, 0.9, k); ctx.restore(); }
    y -= H;
    // the stage top: grid fins on the booster, a carbon interstage hiding the upper engine, the stripe below it
    if (s.grid) for (const sd of [-1, 1]) { const gw = s.D * 0.42; ctx.fillStyle = rgba(C.graphite); ctx.fillRect((sd > 0 ? s.D / 2 : -s.D / 2 - gw) * k, (y + 0.6) * k, gw * k, s.D * 0.22 * k); if (detail(k) > 0.3) { ctx.fillStyle = 'rgba(255,255,255,0.12)'; for (let q = 1; q < 4; q++) ctx.fillRect((sd > 0 ? s.D / 2 + q * gw / 4 : -s.D / 2 - gw + q * gw / 4) * k, (y + 0.6) * k, lw(k, 0.04), s.D * 0.22 * k); } }
    const nx = F.stages[i + 1];
    if (nx && nx.inter) { stripe(ctx, -s.D / 2, y + 0.4, s.D, Math.max(0.12, s.D * 0.05), k); cylV(ctx, 0, y, s.D, nx.inter, C.carbon, k, { seg: nx.inter / 2 }); y -= nx.inter; }
  });
  // fairing or nose
  const top = F.fairing || F.nose, D = top.D, Hn = top.H;
  if (F.fairing) {
    // a boat-tail to the wider fairing, the barrel, an ogive with a separation line and acoustic vents
    const d0 = F.stages[F.stages.length - 1].D;
    if (D > d0) { ctx.fillStyle = rgba(shade(C.bone, 0.9)); ctx.beginPath(); ctx.moveTo(-d0 / 2 * k, y * k); ctx.lineTo(-D / 2 * k, (y - D * 0.3) * k); ctx.lineTo(D / 2 * k, (y - D * 0.3) * k); ctx.lineTo(d0 / 2 * k, y * k); ctx.fill(); }
    const barrel = Hn * 0.5; cylV(ctx, 0, y - D * 0.3, D, barrel, C.bone, k, {});
    const g = ctx.createLinearGradient(-D / 2 * k, 0, D / 2 * k, 0); g.addColorStop(0, rgba(shade(C.bone, 0.8))); g.addColorStop(0.28, rgba(shade(C.bone, 1.06))); g.addColorStop(1, rgba(shade(C.bone, 0.55)));
    const ty = y - D * 0.3 - barrel, oh = Hn - D * 0.3 - barrel;
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-D / 2 * k, ty * k); ctx.bezierCurveTo(-D / 2 * k, (ty - oh * 0.55) * k, -D * 0.12 * k, (ty - oh) * k, 0, (ty - oh) * k); ctx.bezierCurveTo(D * 0.12 * k, (ty - oh) * k, D / 2 * k, (ty - oh * 0.55) * k, D / 2 * k, ty * k); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-0.02 * D * k, (ty - oh * 0.98) * k, Math.max(0.8, 0.04 * D * k), (oh + barrel) * k);              // separation line
    if (detail(k) > 0.25) for (const vy of [ty + barrel * 0.3, ty + barrel * 0.6]) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(D * 0.25 * k, vy * k, D * 0.08 * k, D * 0.03 * k); }
    stencil(ctx, 'GF', -D * 0.22, ty + barrel * 0.5, k, D * 0.16, [80, 80, 80], 0.7, 'center', true);
  } else {
    // sounding rocket: a roll-pattern nose (black and white checks, like the V-2 and early Redstones)
    ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(-D / 2 * k, y * k); ctx.quadraticCurveTo(-D / 2 * k, (y - Hn * 0.7) * k, 0, (y - Hn) * k); ctx.quadraticCurveTo(D / 2 * k, (y - Hn * 0.7) * k, D / 2 * k, y * k); ctx.fill();
    ctx.fillStyle = rgba(C.carbon); ctx.beginPath(); ctx.moveTo(0, y * k); ctx.lineTo(D / 2 * k, y * k); ctx.quadraticCurveTo(D / 2 * k, (y - Hn * 0.4) * k, D * 0.36 * k, (y - Hn * 0.5) * k); ctx.lineTo(0, (y - Hn * 0.5) * k); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.moveTo(0, y * k); ctx.lineTo(D / 2 * k, y * k); ctx.quadraticCurveTo(D / 2 * k, (y - Hn * 0.7) * k, 0, (y - Hn) * k); ctx.fill();
  }
}
