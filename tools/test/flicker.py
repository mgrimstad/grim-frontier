# Grim Frontier test: the flicker bot. Several player reports were things that look fine in a still but are wrong in
# motion: planet city lights flickering "like fireflies", a freighter shown in four places at once, a sunset racing.
# This bot films short runs of consecutive frames (30 a second) in each kind of view and measures:
#   * FLICKER  (to look at, not a failure: a slow pan or a label nudged a pixel also flips pixels) pixels that flip bright-dark-bright (or dark-bright-dark) from one frame to the next: shimmer, sparkle,
#              something drawn on alternate frames. Reported as flipping pixels per frame, with a heat map
#   * GHOST    a name label drawn in two places in one frame, or hopping across the screen frame after frame (a
#              craft that is "everywhere at once" under time warp)
# Views: the base, each station / colony / orbital base close up, the map following each freighter in flight, the
# planets close at heavy warp; at 1x and under heavy time warp. Weather is held fixed (no rain) so falling rain
# doesn't count. A rocket's flame flickers on purpose: views with an engine burning are skipped.
# Output: /tmp/gf-test/flicker/<save>_<view>.jpg (first frame | heat map of flips) for each flagged view, flicker.json
# Usage: python3 tools/test/flicker.py [save-substring ...] [--limit PX]
import asyncio, os, sys, json, glob, io
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = '/tmp/gf-test/flicker'
KEY = 'grimFrontier.save.v3-sandbox'
if '--url' in sys.argv: URL = sys.argv[sys.argv.index('--url') + 1]          # (another copy of the game, e.g. an older release)
W, H = 412, 860
N, DT = 14, 1000 / 30
LIMIT = float(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else 150.0

HOOK = r"""(() => { if (window.__lbl) return; const P = CanvasRenderingContext2D.prototype, o = P.fillText; window.__lbl = [];
  P.fillText = function (t, x, y, ...a) { if (this.canvas && this.canvas.id === 'cv' && typeof t === 'string' && t.length >= 3 && (window.__names || []).some(n => t.toUpperCase().includes(n))) {
      const m = this.getTransform(), d = window.devicePixelRatio || 1; __lbl.push([t, (m.a * x + m.c * y + m.e) / d, (m.b * x + m.d * y + m.f) / d]); }
    return o.call(this, t, x, y, ...a); }; })()"""

VIEWS = """(() => { const {G, St} = __gf, S = G.S, out = [{ name: 'base', js: "__gf.UI.setTab('base')", warp: 0 }];
  for (const v of S.vessels) if (!v.gone && ['station', 'outpost', 'ark'].includes(v.kind)) for (const w of [0, 7])
    out.push({ name: v.name + (w ? ' warp' : ''), id: v.id, mode: 'close', warp: w });
  for (const f of [...S.freighters, ...S.complex.routes]) if (f.t1) for (const w of [0, 7, 8]) out.push({ name: f.name + ' map' + (w ? ' w' + w : ''), run: f.name, mode: 'map', warp: w });
  for (const b of ['terra', 'selene', 'rubra']) { const v = S.vessels.find(x => !x.gone && x.body === b && x.kind !== 'ship'); if (v) out.push({ name: b + ' map w7', id: v.id, mode: 'map', warp: 7 }); }
  return out; })()"""

SETUP = """({ view }) => { const {G, UI, App} = __gf, S = G.S; globalThis.__wx = { cloud: 0.35, rain: 0, wind: 4 };
  S.autoWarp = false; S.warp = 0; document.getElementById('modal').hidden = true;
  if (view.js) { eval(view.js); }
  else { UI.setTab('flight');
    if (view.run) { const r = [...S.freighters, ...S.complex.routes].find(x => x.name === view.run); if (!r || !r.t1) return 'gone'; UI.followRun(r); }
    else { S.active = view.id; App.cam.focus = null; }
    UI.setCamMode(view.mode); }
  window.__step(45, 1000 / 30); S.warp = view.warp; window.__step(20, 1000 / 30);
  const v = S.vessels.find(x => x.id === S.active);
  return S.vessels.some(x => x.thrusting && !x.gone) && view.mode === 'close' && v && v.kind === 'ship' ? 'engine' : 'ok'; }"""

def shift(a, b):
  """the whole-picture shift from a to b (phase correlation), whole pixels"""
  A, B = np.fft.fft2(a), np.fft.fft2(b); R = A.conj() * B; R /= np.abs(R) + 1e-9
  c = np.abs(np.fft.ifft2(R)); y, x = np.unravel_index(np.argmax(c), c.shape)
  if y > a.shape[0] // 2: y -= a.shape[0]
  if x > a.shape[1] // 2: x -= a.shape[1]
  return y, x

def flips(frames):
  L = np.stack([np.asarray(f.convert('L'), dtype=np.int16) for f in frames])
  # (a camera that pans with what it follows moves everything a little each frame: undo the pan first, so only
  # what flickers in place counts and not every dashed line or text sliding past)
  cy = cx = 0
  for i in range(1, len(L)):
    dy, dx = shift(L[i - 1].astype(np.float32), L[i].astype(np.float32)); cy += dy; cx += dx
    if cy or cx: L[i] = np.roll(L[i], (-cy, -cx), axis=(0, 1))
  d = np.diff(L, axis=0)
  up, dn = d > 35, d < -35
  f = (up[:-1] & dn[1:]) | (dn[:-1] & up[1:])          # a flip: up then straight back down, or down then up
  # (only pixels that flip again and again count: anything thin that moves flips each pixel it crosses once, a
  # shimmer or a thing drawn on alternate frames flips the same pixels over and over)
  heat = f.sum(axis=0)
  return heat * (heat >= 3), int((heat >= 3).sum())

def ghosts(lbl):
  """labels drawn twice in a frame, far apart, or hopping between frames; lbl: per frame [[text, x, y]...]"""
  out = []
  two = {}
  for fr in lbl:
    by = {}
    for t, x, y in fr: by.setdefault(t, []).append((x, y))
    for t, ps in by.items():
      if len(ps) > 1 and max(abs(a[0] - b[0]) + abs(a[1] - b[1]) for a in ps for b in ps) > 40: two[t] = two.get(t, 0) + 1
  for t, n in two.items():
    if n >= 3: out.append(f'"{t}" drawn in two places at once in {n} frames')
  hops = {}
  for a, b in zip(lbl, lbl[1:]):
    pa = {t: (x, y) for t, x, y in a}; pb = {t: (x, y) for t, x, y in b}
    for t in pa.keys() & pb.keys():
      if abs(pa[t][0] - pb[t][0]) + abs(pa[t][1] - pb[t][1]) > 60: hops[t] = hops.get(t, 0) + 1
  for t, n in hops.items():
    if n >= 4: out.append(f'"{t}" hopped over 60 px between frames {n} times')
  return out

async def main():
  args = [a for a in sys.argv[1:] if not a.startswith('--') and not a.startswith('http') and not a.replace('.', '').isdigit()]
  os.makedirs(OUT, exist_ok=True)
  saves = sorted(glob.glob(os.path.join(HERE, 'saves', 'player_*.json')))[-2:] + sorted(glob.glob(os.path.join(HERE, 'saves', '*_late*.json')))[-1:]
  if args: saves = [s for s in glob.glob(os.path.join(HERE, 'saves', '*.json')) if any(a in s for a in args)]
  run = Run('flicker'); report = []
  async with async_playwright() as p:
    b = await browser_launch(p)
    for sv in saves:
      name = os.path.basename(sv)[:-5]; data = open(sv).read(); t_save = (json.loads(data) or {}).get('t') or 0
      ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1)
      await ctx.add_init_script('window.__DET=true;' + INIT + f"\nwindow.__vt.d0 = {t_save} + 60000;" + "\nif (!sessionStorage.getItem('seeded')) { localStorage.setItem(%s, %s); sessionStorage.setItem('seeded', '1'); }" % (json.dumps(KEY), json.dumps(data)))
      pg = await ctx.new_page(); errs = []
      pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
      await pg.goto(URL + '?sandbox&t=flicker'); await pg.wait_for_timeout(800); await pg.evaluate("window.__step(5)"); await dismiss(pg)
      await pg.evaluate(HOOK)
      # (only the names of craft and freighters are tracked: other text repeats on purpose, like each building's level)
      await pg.evaluate("(() => { const S = __gf.G.S; window.__names = [...S.vessels.map(v => v.name), ...S.freighters.map(f => f.name), ...S.complex.routes.map(r => r.name)].filter(Boolean).map(n => n.toUpperCase()); })()")
      views = await pg.evaluate(VIEWS)
      print(f'== {name}: {len(views)} views', flush=True)
      for vw in views:
        st = await pg.evaluate(SETUP, dict(view=vw))
        if st != 'ok': continue
        cvr = await pg.evaluate("(() => { const r = document.getElementById('cv').getBoundingClientRect(); return [r.left, r.top, r.width, r.height] })()")
        clip = dict(x=cvr[0], y=cvr[1], width=cvr[2], height=cvr[3])
        frames, lbl = [], []
        for i in range(N):
          await pg.evaluate("window.__lbl.length = 0; window.__step(1, %f)" % DT)
          lbl.append(await pg.evaluate("window.__lbl.slice()"))
          frames.append(Image.open(io.BytesIO(await pg.screenshot(clip=clip))).convert('RGB'))
        heat, per = flips(frames)
        g = ghosts(lbl)
        line = f"{vw['name']:28s} {per:7.1f} pixels flickering" + (f"   {'; '.join(g)}" if g else '')
        print('  ' + line, flush=True)
        bad = per > LIMIT or g
        if per > LIMIT: run.find('low', f"{name}: {vw['name']}: {per:.0f} pixels flicker (flip 3+ times in 14 frames)"); report.append(dict(save=name, view=vw['name'], check='FLICKER', px=round(per, 1)))
        for x in g: run.find('high', f"{name}: {vw['name']}: {x}"); report.append(dict(save=name, view=vw['name'], check='GHOST', msg=x))
        if bad:
          hm = np.clip(heat * 90, 0, 255).astype(np.uint8); hi = Image.fromarray(np.stack([hm, hm // 3, hm // 6], -1))
          sh = Image.new('RGB', (frames[0].width * 2, frames[0].height)); sh.paste(frames[0], (0, 0)); sh.paste(hi, (frames[0].width, 0))
          fn = os.path.join(OUT, f"{name}_{''.join(ch if ch.isalnum() else '_' for ch in vw['name'])}")
          sh.save(fn + '.jpg', quality=80)
          # and a close look at where it flickers most: 8 frames in a row, enlarged
          if heat.any():
            ys, xs = np.nonzero(heat); cy, cx = int(np.median(ys)), int(np.median(xs))
            x0, y0 = max(0, min(frames[0].width - 160, cx - 80)), max(0, min(frames[0].height - 100, cy - 50))
            zs = [f.crop((x0, y0, x0 + 160, y0 + 100)).resize((320, 200), Image.NEAREST) for f in frames[:8]]
            zz = Image.new('RGB', (320 * 4, 400)); [zz.paste(z, ((i % 4) * 320, (i // 4) * 200)) for i, z in enumerate(zs)]; zz.save(fn + '_zoom.jpg', quality=85)
      if errs: run.find('high', f'{name}: page errors', errs=errs[:3])
      await ctx.close()
    await b.close()
  json.dump(report, open(os.path.join(OUT, 'flicker.json'), 'w'), indent=1)
  print(f"FLICKER: {len([r for r in report if r['check'] == 'GHOST'])} ghosts, {len([r for r in report if r['check'] == 'FLICKER'])} views to look at, in {len(saves)} saves", flush=True)
  save_report(run)
if __name__ == '__main__': asyncio.run(main())
