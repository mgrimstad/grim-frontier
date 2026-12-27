# Grim Frontier test: the motion bot. Reports have caught things that jump instead of moving: freighters popping in a
# few metres off their berth, the map's view snapping round (visRot), a lifter's legs folding in one frame. A still
# shot can't show that. This bot films the busy scenes frame by frame on the game's own clock and measures how much of
# the picture changes from each frame to the next:
#   * POP      one frame changes far more than the frames round it (something appeared, vanished or jumped)
# Output: /tmp/gf-test/motion/<scene>_<frame>.jpg (the frame before | the frame | the change) for each pop,
#         motion.json. Usage: python3 tools/test/motion.py
import asyncio, os, sys, json, base64, io, statistics
from PIL import Image, ImageChops
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botkit import *
OUT = '/tmp/gf-test/motion'
FRAMES = 360

# the change between this frame and the last (mean over a 240-wide copy, 0..255), and the frame itself when asked
GRAB = """(keep) => { const c = [...document.querySelectorAll('canvas')].filter(c => c.offsetParent).sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const w = 240, h = Math.round(240 * c.height / c.width), s = window.__ms || (window.__ms = document.createElement('canvas'));
  if (s.width !== w || s.height !== h) { s.width = w; s.height = h; window.__mprev = null; }
  const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data;
  let sum = 0; const p = window.__mprev; if (p) for (let i = 0; i < d.length; i += 4) sum += Math.abs(d[i] - p[i]) + Math.abs(d[i + 1] - p[i + 1]) + Math.abs(d[i + 2] - p[i + 2]);
  window.__mprev = d.slice(); const diff = p ? sum / (w * h * 3) : 0;
  return { diff, pic: keep ? c.toDataURL('image/jpeg', 0.7) : null }; }"""

SCENES = [
  ('base with lifters', "__gf.UI.setTab('base'); __gf.App.baseSel = -1; __gf.G.S.autoWarp = false;", 1),
  ('station and pier', "const S = __gf.G.S, st = S.vessels.find(v => v.kind === 'station' && !v.gone); S.active = st.id; __gf.App.cam.focus = null; __gf.UI.setTab('flight'); __gf.UI.setCamMode('close'); S.autoWarp = false;", 1),
  ('rubra colony', "const S = __gf.G.S, c = S.vessels.find(v => v.kind === 'outpost' && v.body === 'rubra' && !v.gone); if (c) { S.active = c.id; __gf.App.cam.focus = null; __gf.UI.setTab('flight'); __gf.UI.setCamMode('close'); } S.autoWarp = false;", 1),
  ('map while warping', "__gf.UI.setTab('flight'); __gf.UI.setCamMode('map'); __gf.G.S.autoWarp = true;", 1),
]

async def film(pg, name, js, run, report):
  await pg.evaluate(CLOSE_MODAL); await pg.evaluate("(js) => { eval(js) }", js); await pg.evaluate("() => { window.__step(30, 1000/30); window.__mprev = null; }")
  diffs = []; pics = {}
  for f in range(FRAMES):
    await pg.evaluate("() => window.__step(1, 1000/30)")
    if name == 'self test' and f == FRAMES // 2:      # a box drawn into one frame only: must be found
      await pg.evaluate("() => { const c = [...document.querySelectorAll('canvas')].filter(c => c.offsetParent).sort((a, b) => b.width * b.height - a.width * a.height)[0]; const g = c.getContext('2d'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(c.width * 0.4, c.height * 0.4, c.width * 0.12, c.width * 0.12); g.restore(); }")
    r = await pg.evaluate(GRAB, False); diffs.append(r['diff'])
  # pops: well above the frames round them, and big enough to see
  pops = []
  for i in range(2, len(diffs)):
    near = diffs[max(1, i - 8):i] + diffs[i + 1:i + 9]; med = statistics.median(near) if near else 0
    if diffs[i] > max(0.8, 6 * med): pops.append(i)
  # (the same pop twice in a row is one event)
  ev = [p for j, p in enumerate(pops) if j == 0 or p - pops[j - 1] > 2]
  print(f"  {name:22s} mean change {statistics.mean(diffs[1:]):5.2f}  max {max(diffs):5.2f}  pops {len(ev)}", flush=True)
  return diffs, ev

async def main():
  os.makedirs(OUT, exist_ok=True); run = Run('motion'); report = []
  async with async_playwright() as p:
    b = await browser_launch(p)
    for save in player_saves(1, late=False):
      ctx, pg, errs = await open_save(b, save, tag='motion')
      for name, js, _ in SCENES:
        diffs, ev = await film(pg, name, js, run, report)
        for f in ev[:4]:
          run.find('med', f'{name}: POP at frame {f} (change {diffs[f]:.1f}, round it {statistics.median(diffs[max(1, f - 8):f] or [0]):.2f})')
          report.append(dict(scene=name, check='POP', frame=f, change=round(diffs[f], 2)))
        if len(ev) > 4: run.find('med', f'{name}: {len(ev) - 4} more pops')
      # self test, last (the box stays on a canvas that isn't redrawn every frame)
      _, ev = await film(pg, 'self test', "__gf.UI.setTab('flight'); __gf.UI.setCamMode('map'); __gf.G.S.autoWarp = true;", run, report)
      if not ev: run.find('high', 'self test: a box shown for one frame was not caught (the check is broken)')
      if errs: run.find('high', 'page errors', errs=errs[:3])
      await ctx.close()
    await b.close()
  json.dump(report, open(os.path.join(OUT, 'motion.json'), 'w'), indent=1)
  finish(run, 'MOTION', f'{len(report)} pops in {len(SCENES)} scenes')
if __name__ == '__main__': asyncio.run(main())
