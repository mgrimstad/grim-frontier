# Grim Frontier test: the attachment bot. Reports kept finding parts drawn in space attached to nothing: girders
# hanging beside the skyhook's lower deck, the Ark's tenders under the depot, a tug berthed inside the Jovus ring. This
# bot draws every station, orbital base, the Ark and Skydock on their own (no background), twice at different times,
# and splits each picture into separate pieces (connected shapes). A piece that is apart from the main structure and
# stays put between the two pictures is a part floating free (a craft flying by moves, so it doesn't count):
#   * FLOAT   a static piece drawn apart from the structure
# Output: /tmp/gf-test/attach/<name>.png (the floating pieces outlined), attach.json. Usage: python3 tools/test/attach.py
import asyncio, os, sys, json, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botkit import *
OUT = '/tmp/gf-test/attach'

# draws one subject at time t on a transparent canvas, finds its connected pieces (alpha > 40, 8-neighbour), and
# returns them with their boxes; the canvas is kept for the picture
JS = r"""async ({ subj, t, W, H, adv }) => {
  if (adv) window.__step(adv, 1000 / 30);      // (the game clock moves too: the freighters at the pier fly by it, not by t)
  const R = await import('/js/render.js'), A2 = await import('/js/art2.js'), K = await import('/dev/kit.js');
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  K.setTime(t); K.setNight(0);
  g.save(); g.translate(W / 2, H / 2);
  try {
    if (subj.kind === 'station') { const v = { id: 'attach-' + subj.name, kind: 'station', body: subj.body || 'terra', name: 'Test', station: { modules: subj.mods, fuel: 0, pw: 1 } }; R.drawStation(g, v, subj.k, t, -1, [], W / 2, H / 2, 0); }
    else if (subj.kind === 'base') A2.orbitalBase(g, subj.body, subj.mods, subj.k, t, -1, [], W / 2, H / 2, 0, 0, false, 40);
    else if (subj.kind === 'ark') A2.ark(g, subj.k, { built: subj.built, cur: subj.built < 6 ? subj.built : -1, t });
    else if (subj.kind === 'selftest') { g.fillStyle = '#ccc'; g.fillRect(-200, -20, 400, 40); g.fillRect(260, -10, 30, 20); }      // (a part 60 px off the end: must be found)
    else if (subj.kind === 'skydock') { const S = await import('/js/vesper/art/space.js'); S.dockLevel(g, 0, 0, subj.k, subj.lv); }
  } catch (e) { g.restore(); return { err: String(e).slice(0, 200) }; }
  g.restore();
  // the mask, thickened by 2 px so hairline joins (a thin boom or cable drawn at a small scale) still join
  const d0 = g.getImageData(0, 0, W, H).data, n = W * H, m0 = new Uint8Array(n); for (let i = 0; i < n; i++) m0[i] = d0[i * 4 + 3] > 24 ? 1 : 0;
  let m = m0; for (let it = 0; it < 2; it++) { const m2 = new Uint8Array(n); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (m[i] || (x > 0 && m[i - 1]) || (x < W - 1 && m[i + 1]) || (y > 0 && m[i - W]) || (y < H - 1 && m[i + W])) m2[i] = 1; } m = m2; }
  const d = { length: 0 }, on = i => m[i] === 1, lab = new Int32Array(n).fill(-1), q = new Int32Array(n); const comps = [];
  for (let i = 0; i < n; i++) {
    if (lab[i] >= 0 || !on(i)) continue;
    const id = comps.length; let qh = 0, qt = 0; q[qt++] = i; lab[i] = id; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, area = 0;
    while (qh < qt) { const p = q[qh++], x = p % W, y = (p / W) | 0; area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (lab[j] < 0 && on(j)) { lab[j] = id; q[qt++] = j; } } }
    let solid = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (lab[y * W + x] === id && m0[y * W + x]) solid++;
    comps.push({ area: solid, fill: solid / ((x1 - x0 + 1) * (y1 - y0 + 1)), box: [x0, y0, x1, y1] });
  }
  window.__attachPic = c.toDataURL('image/png');
  return { comps };
}"""

def subjects(save_mods):
  S = [dict(name='self test', kind='selftest', k=1)]
  for i, m in enumerate(save_mods): S.append(dict(name=f'station from save {i + 1}', kind='station', mods=m, k=3.2))
  S += [dict(name='station small', kind='station', mods=['core', 'lab', 'hab', 'array'], k=5),
        dict(name='station mid', kind='station', mods=['core', 'lab', 'hab', 'array', 'ring', 'lab', 'hab', 'depot', 'array', 'bio', 'air'], k=4),
        dict(name='station big', kind='station', mods=['core'] + ['lab', 'hab', 'array'] * 6 + ['ring', 'ring', 'bio', 'bio', 'air', 'obs', 'depot', 'depot', 'silo', 'he3t', 'vault', 'dock', 'dock'], k=2.6)]
  for body in ('jovus', 'aurelia'):
    for lv, mods in [(1, ['hub']), (2, ['hub', 'hab', 'skimmer']), (3, ['hub', 'hab', 'skimmer', 'lab', 'depot', 'hab']),
                     (5, ['hub', 'skimmer', 'hab', 'depot', 'skimmer', 'lab', 'skimmer', 'hab', 'skimmer', 'hab', 'lab', 'hab', 'skimmer', 'lab', 'lab', 'hab', 'lab', 'depot'])]:
      S.append(dict(name=f'{body} base {lv}', kind='base', body=body, mods=mods, k=5))
  for b in (1, 3, 6): S.append(dict(name=f'ark {b} sections', kind='ark', built=b, k=1.1))
  for lv in (1, 3, 5): S.append(dict(name=f'skydock level {lv}', kind='skydock', lv=lv, k=1.2))
  return S

def floats(a, b):
  """Pieces apart from the largest, static between the two pictures, and not tiny (letters and lamps are tiny)."""
  if not a or not b: return []
  ma = max(a, key=lambda c: c['area']); main_area = ma['area']; out = []
  for c in a:
    if c is ma or c['area'] < max(60, main_area * 0.0015): continue
    if c['fill'] < 0.06: continue      # (a wireframe: the dashed outline of an Ark section still to build)
    cx, cy = (c['box'][0] + c['box'][2]) / 2, (c['box'][1] + c['box'][3]) / 2
    same = [d for d in b if abs((d['box'][0] + d['box'][2]) / 2 - cx) < 2 and abs((d['box'][1] + d['box'][3]) / 2 - cy) < 2 and abs(d['area'] - c['area']) < 0.2 * c['area'] + 8]
    if same: out.append(c)
  return out

async def main():
  os.makedirs(OUT, exist_ok=True); run = Run('attach'); report = []
  save = player_saves(1, late=False)[0]
  async with async_playwright() as p:
    b = await browser_launch(p)
    ctx, pg, errs = await open_save(b, save, tag='attach')
    mods = await pg.evaluate("() => __gf.G.S.vessels.filter(v => v.kind === 'station' && v.station).map(v => v.station.modules)")
    await pg.evaluate("() => { __gf.UI.setTab('flight'); window.__step(10, 1000/30); }")
    from PIL import Image, ImageDraw
    import io
    for s in subjects(mods):
      W, H = (1600, 900) if s['kind'] != 'ark' else (1800, 700)
      r1 = await pg.evaluate(JS, dict(subj=s, t=10.3, W=W, H=H, adv=0))
      pic = await pg.evaluate("() => window.__attachPic")
      r2 = await pg.evaluate(JS, dict(subj=s, t=37.7, W=W, H=H, adv=75))
      if r1.get('err') or r2.get('err'): run.find('high', f"{s['name']}: drawing failed: {r1.get('err') or r2.get('err')}"); continue
      fl = floats(r1['comps'], r2['comps'])
      print(f"  {s['name']:28s} {len(r1['comps']):4d} pieces, {len(fl)} floating", flush=True)
      if fl:
        for c in fl: run.find('med', f"{s['name']}: FLOAT piece {c['area']} px at {c['box']}"); report.append(dict(subject=s['name'], check='FLOAT', area=c['area'], box=c['box']))
        im = Image.open(io.BytesIO(base64.b64decode(pic.split(',')[1]))).convert('RGBA'); bg = Image.new('RGBA', im.size, (12, 13, 16, 255)); bg.alpha_composite(im); d = ImageDraw.Draw(bg)
        for c in fl: x0, y0, x1, y1 = c['box']; d.rectangle([x0 - 4, y0 - 4, x1 + 4, y1 + 4], outline=(255, 40, 200), width=3)
        bg.convert('RGB').save(os.path.join(OUT, safe(s['name']) + '.jpg'), quality=82)
    if errs: run.find('high', 'page errors', errs=errs[:3])
    await ctx.close(); await b.close()
  st = [r for r in report if r['subject'] == 'self test']; report = [r for r in report if r['subject'] != 'self test']
  run.findings = [f for f in run.findings if 'self test' not in str(f)]
  if not st: run.find('high', 'self test: the bot missed a part drawn apart on purpose (the check is broken)')
  json.dump(report, open(os.path.join(OUT, 'attach.json'), 'w'), indent=1)
  finish(run, 'ATTACH', f'{len(report)} floating pieces')
if __name__ == '__main__': asyncio.run(main())
