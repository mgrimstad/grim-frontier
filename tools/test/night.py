# Grim Frontier test: the night bot. Player reports kept finding parts that stayed bright in a planet's shadow: the
# station's gravity ring, its radiators, the crew capsule. This bot looks at every station, orbital base, satellite
# and the Ark close up twice, once in full sun and once deep in the shadow, and compares the plain bright hull
# colours (near-white and near-grey, unsaturated: window light and lamps are warm or coloured, so they don't count):
#   * LIT    a big patch of bright plain hull still there at night (a part that isn't shaded for the night)
# Output: /tmp/gf-test/night/<save>_<craft>.jpg (day | night | the bright patches marked) for each flagged craft,
# night.json. Usage: python3 tools/test/night.py [save-substring ...] [--url URL]
import asyncio, os, sys, json, glob, io
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = '/tmp/gf-test/night'
KEY = 'grimFrontier.save.v3-sandbox'
if '--url' in sys.argv: URL = sys.argv[sys.argv.index('--url') + 1]
W, H = 412, 860

CRAFT = """(() => __gf.G.S.vessels.filter(v => !v.gone && v.mode === 'rails' && v.el && v.el.e < 1 && ['station', 'outpost', 'sat', 'ark'].includes(v.kind) && __gf.BODIES[v.body].parent === 'sol' || (v.kind === 'station' && !v.gone) || (v.kind === 'ark' && !v.gone)).map(v => ({ id: v.id, name: v.name, kind: v.kind })))()"""

# put the craft in full sun (shade 0) or deep shadow (shade 1), by stepping its orbit; the shadow test is the
# renderer's own (the planet's cylinder of shadow, away from the sun)
PLACE = """({ id, want }) => { const {G, St, UI, App, V, O, BODIES} = __gf, S = G.S; S.autoWarp = false; S.warp = 0;
  const v = S.vessels.find(x => x.id === id); if (!v || !v.el) return null;
  const shade = () => { const a = V.vAbs(v, S.ut), b = BODIES[v.body], bp = O.bodyAbs(v.body, S.ut), rx = a.x - bp.x, ry = a.y - bp.y, sl = Math.hypot(bp.x, bp.y) || 1;
    const dx = -bp.x / sl, dy = -bp.y / sl, along = rx * dx + ry * dy, perp = Math.abs(rx * dy - ry * dx); return along < 0 && perp < b.R * 0.97 ? 1 : along > 0 ? 0 : 0.5; };
  const per = O.period(v.el); let n = 0;
  while (shade() !== want && n++ < 96) S.ut += per / 96;
  if (shade() !== want) return null;
  S.active = id; App.cam.focus = null; UI.setTab('flight'); UI.setCamMode('close'); App.cam.closeMul = 1.6;
  document.getElementById('modal').hidden = true;
  window.__step(40, 1000 / 30);
  const hs = (App.hits || []).filter(h => h.id === id && (h.type === 'vessel' || h.type === 'module'));
  const r = document.getElementById('cv').getBoundingClientRect();
  return { hits: hs.map(h => [h.sx, h.sy, h.r]), cv: [r.left, r.top, r.width, r.height], mode: App.cam.mode }; }"""

def plain_bright(im):
  a = np.asarray(im.convert('RGB'), dtype=np.int16); mx, mn = a.max(-1), a.min(-1)
  return (mx > 72) & (mx - mn < 40)                  # pale and colourless: hull in the light (lit at night, a shaded hull is near black)

async def main():
  args = [a for a in sys.argv[1:] if not a.startswith('--') and not a.startswith('http')]
  os.makedirs(OUT, exist_ok=True)
  saves = sorted(glob.glob(os.path.join(HERE, 'saves', 'player_*.json')))[-2:] + sorted(glob.glob(os.path.join(HERE, 'saves', '*_late*.json')))[-1:]
  if args: saves = [s for s in glob.glob(os.path.join(HERE, 'saves', '*.json')) if any(a in s for a in args)]
  run = Run('night'); report = []
  async with async_playwright() as p:
    b = await browser_launch(p)
    for sv in saves:
      name = os.path.basename(sv)[:-5]; data = open(sv).read(); t_save = (json.loads(data) or {}).get('t') or 0
      ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1)
      await ctx.add_init_script('window.__DET=true;' + INIT + f"\nwindow.__vt.d0 = {t_save} + 60000;" + "\nif (!sessionStorage.getItem('seeded')) { localStorage.setItem(%s, %s); sessionStorage.setItem('seeded', '1'); }" % (json.dumps(KEY), json.dumps(data)))
      pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
      await pg.goto(URL + '?sandbox&t=night'); await pg.wait_for_timeout(800); await pg.evaluate("window.__step(5)"); await dismiss(pg)
      crafts = await pg.evaluate(CRAFT)
      # (one of each kind of satellite is enough; every station, base and the Ark)
      seen, todo = set(), []
      for c in crafts:
        if c['kind'] == 'sat':
          if 'sat' in seen: continue
          seen.add('sat')
        todo.append(c)
      print(f'== {name}: {len(todo)} craft', flush=True)
      for c in todo:
        shots = {}
        for want in (0, 1):
          r = await pg.evaluate(PLACE, dict(id=c['id'], want=want))
          if not r or r['mode'] != 'close' or not r['hits']: break
          x0, y0, w, hh = r['cv']
          img = Image.open(io.BytesIO(await pg.screenshot(clip=dict(x=x0, y=y0, width=w, height=hh)))).convert('RGB')
          # the craft's area: around its tap targets (plus a margin for parts reaching past them)
          xs = [hx - x0 for hx, hy, rr in r['hits']]; ys = [hy - y0 for hx, hy, rr in r['hits']]; m = max(rr for _, _, rr in r['hits']) + 30
          box = (max(0, int(min(xs) - m)), max(0, int(min(ys) - m)), min(int(w), int(max(xs) + m)), min(int(hh), int(max(ys) + m)))
          # (the buttons over the picture are white too: blanked)
          rects = await pg.evaluate("() => [...document.querySelectorAll('#hud button, #hud-tel, #hud .hw')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })")
          a = np.asarray(img).copy()
          for l, t, rr_, bb in rects: a[max(0, int(t - y0) - 3):max(0, int(bb - y0) + 3), max(0, int(l - x0) - 3):max(0, int(rr_ - x0) + 3)] = 0
          img = Image.fromarray(a)
          # (a planet in the frame isn't the craft: the skyhook's tether reaches down to Aurelia, whose pale limb counted.
          # The backdrop planet is drawn larger than life, so it's found in the picture: the run of rows up from the
          # bottom where most of the row is lit; the box stops above it)
          g = np.asarray(img.convert('L').crop(box)); fr = (g > 40).mean(1); cut = len(fr) if c['kind'] == 'outpost' else 0      # (only the orbital colonies: a station's own rows over a sunlit planet would be cut too)
          while cut > 0 and fr[cut - 1] > 0.3: cut -= 1
          if cut < len(fr) and cut > 0:
            j = cut
            while j > 0 and fr[j - 1] > 0.12: j -= 1      # (and its glow above the limb)
            box = (box[0], box[1], box[2], box[1] + max(1, j - 4))
          shots[want] = (img, box)
        if len(shots) < 2: continue
        (dimg, dbox), (nimg, nbox) = shots[0], shots[1]
        dm = plain_bright(dimg.crop(dbox)); nm = plain_bright(nimg.crop(nbox))
        dn, nn = int(dm.sum()), int(nm.sum())
        ratio = nn / max(1, dn)
        print(f"  {c['name']:20s} bright plain hull: day {dn:6d} px, night {nn:6d} px ({ratio:.0%})", flush=True)
        flag = nn > 300 and ratio > 0.25
        if flag:
          run.find('med', f"{name}: {c['name']} ({c['kind']}): {nn} px of bright plain hull at night ({ratio:.0%} of what shows in the sun)")
          report.append(dict(save=name, craft=c['name'], kind=c['kind'], check='LIT', night=nn, day=dn))
        if flag or '--all' in sys.argv:
          mk = nimg.copy(); d = ImageDraw.Draw(mk); ys, xs = np.nonzero(nm)
          for y, x in zip(ys[::7], xs[::7]): d.point((x + nbox[0], y + nbox[1]), fill=(255, 40, 200))
          sh = Image.new('RGB', (dimg.width * 3, dimg.height)); sh.paste(dimg, (0, 0)); sh.paste(nimg, (dimg.width, 0)); sh.paste(mk, (dimg.width * 2, 0))
          sh.save(os.path.join(OUT, f"{name}_{''.join(ch if ch.isalnum() else '_' for ch in c['name'])}.jpg"), quality=80)
      if errs: run.find('high', f'{name}: page errors', errs=errs[:3])
      await ctx.close()
    await b.close()
  json.dump(report, open(os.path.join(OUT, 'night.json'), 'w'), indent=1)
  print(f'NIGHT: {len(report)} lit at night in {len(saves)} saves', flush=True)
  save_report(run)
if __name__ == '__main__': asyncio.run(main())
