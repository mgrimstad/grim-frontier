# Grim Frontier test: the long-session memory bot. A report said the phone got hot after a long session; a page that
# keeps adding listeners, nodes or cached pictures gets slower and hotter the longer it runs. This bot plays the
# latest save for a long stretch (switching tabs, opening sheets, warping), takes the page's memory after a full
# clean-up at each round, and checks the trend:
#   * HEAP     the script heap still growing in the second half (over 25% from the half-way mark)
#   * NODES    the page's element count still growing (more than 30% up)
#   * LISTEN   event listeners still growing (more than 30% up)
# Output: memory.json in /tmp/gf-test/memory. Usage: python3 tools/test/memory.py [--rounds N]
import asyncio, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botkit import *
OUT = '/tmp/gf-test/memory'
ROUNDS = int(sys.argv[sys.argv.index('--rounds') + 1]) if '--rounds' in sys.argv else 16
ROUND = ["__gf.UI.setTab('base')", "__gf.UI.setTab('flight'); __gf.UI.setCamMode('close')", "__gf.UI.setTab('flight'); __gf.UI.openVessels()",
         "__gf.UI.setTab('launch')", "__gf.UI.setTab('tech')", "__gf.UI.setTab('goals')", "__gf.UI.setTab('base'); __gf.App.baseSel = 1", "__gf.UI.setTab('flight')"]

async def metrics(cdp):
  await cdp.send('HeapProfiler.collectGarbage'); await asyncio.sleep(0.2); await cdp.send('HeapProfiler.collectGarbage')
  m = {x['name']: x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}
  return dict(heap=m.get('JSHeapUsedSize', 0) / 1e6, nodes=m.get('Nodes', 0), listen=m.get('JSEventListeners', 0))

async def main():
  os.makedirs(OUT, exist_ok=True); run = Run('memory'); series = []
  async with async_playwright() as p:
    b = await browser_launch(p)
    ctx, pg, errs = await open_save(b, player_saves(1, late=False)[0], tag='memory')
    cdp = await ctx.new_cdp_session(pg); await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable')
    await pg.evaluate("() => { __gf.G.S.autoWarp = true; }")
    for r in range(ROUNDS):
      for js in ROUND:
        await pg.evaluate(CLOSE_MODAL); await pg.evaluate("(js) => { eval(js) }", js); await pg.evaluate("window.__step(60, 1000/30)")
      m = await metrics(cdp); series.append(m)
      print(f"  round {r + 1:2d}: heap {m['heap']:6.1f} MB  nodes {m['nodes']:6.0f}  listeners {m['listen']:5.0f}", flush=True)
    if errs: run.find('high', 'page errors', errs=errs[:3])
    await ctx.close(); await b.close()
  half = series[len(series) // 2]; end = series[-1]
  for key, lim, chk in (('heap', 0.25, 'HEAP'), ('nodes', 0.30, 'NODES'), ('listen', 0.30, 'LISTEN')):
    # (the middle of the run against the last three rounds' lowest: a sawtooth from the clean-up timing isn't growth)
    last = min(s[key] for s in series[-3:])
    if half[key] > 0 and last > half[key] * (1 + lim): run.find('med', f"{chk} grew {half[key]:.1f} → {last:.1f} in the second half ({(last / half[key] - 1):.0%})")
  json.dump(series, open(os.path.join(OUT, 'memory.json'), 'w'), indent=1)
  finish(run, 'MEMORY', f"heap {series[0]['heap']:.1f} → {end['heap']:.1f} MB, nodes {series[0]['nodes']:.0f} → {end['nodes']:.0f}, listeners {series[0]['listen']:.0f} → {end['listen']:.0f} over {ROUNDS} rounds")
if __name__ == '__main__': asyncio.run(main())
