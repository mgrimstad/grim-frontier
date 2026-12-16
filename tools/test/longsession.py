# Grim Frontier test: long session (memory leaks). Plays a late-game save for a long stretch on the test clock,
# switching vessels, tabs, camera views and time speed and launching now and then, the way someone leaving the game
# open all evening would. After each round it forces garbage collection and records the JS heap, the DOM node count,
# canvases and event listeners. Fails on sustained growth: the last quarter of the session well above the second
# quarter (the first quarter is warm-up while caches fill).
# Usage: python3 tools/test/longsession.py [rounds]          (default 150 rounds of 20 s each on the test clock)
#        LEAKTEST=1 plants a small leak (a few KB a frame) to check that the bot notices one
import asyncio, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
from t6 import rollout, GO
HEAP_MB, NODES, CANVAS, LISTEN = 8, 300, 3, 200     # allowed growth, last quarter vs second quarter

async def main():
  rounds = int(sys.argv[1]) if len(sys.argv) > 1 else 150; run = Run('longsession')
  async with async_playwright() as p:
    b = await browser_launch(p)
    ctx, pg = await page(b, run, det=True); await late(pg)
    cdp = await ctx.new_cdp_session(pg); await cdp.send('Performance.enable')
    async def sample():
      await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage')
      m = {x['name']: x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}
      can = await pg.evaluate("document.querySelectorAll('canvas').length")
      return dict(heap=round(m['JSHeapUsedSize'] / 1e6, 2), nodes=int(m['Nodes']), listeners=int(m['JSEventListeners']), canvas=can)
    if os.environ.get('LEAKTEST'): await pg.evaluate("() => { window.__leak = []; const f = () => { __leak.push(new Array(500).fill(Math.random())); requestAnimationFrame(f) }; requestAnimationFrame(f) }")
    ids = await pg.evaluate("__gf.G.S.vessels.map(v => v.id)")
    tabs = ['flight', 'flight', 'base', 'research', 'flight', 'launch']; cams = ['close', 'map']
    hist = []
    for k in range(rounds):
      vid = ids[k % len(ids)]
      await pg.evaluate(f"""() => {{ const {{G, UI}} = __gf; const S = G.S;
        if (S.vessels.some(v => v.id === {vid})) S.active = {vid};
        try {{ UI.setTab('{tabs[k % len(tabs)]}'); UI.setCamMode('{cams[k % 2]}') }} catch (e) {{}}
        S.autoWarp = {'true' if k % 3 else 'false'}; if (!S.autoWarp) S.warp = {k % 5}; }}""")
      if k % 12 == 5:
        try: await rollout(pg, ['leo', 'selene', 'station'][k // 12 % 3], 'sat1'); await pg.evaluate(GO)
        except Exception as e: run.note('launch skipped: ' + str(e)[:80])
      if k % 7 == 3: await dismiss(pg)
      for _ in range(4): await pg.evaluate("window.__step(300, 1000/60)")
      s = await sample(); hist.append(s)
      if k % 10 == 0 or k == rounds - 1: print(k, s, flush=True)
    await b.close()
  q = max(1, rounds // 4); mid = hist[q:2 * q]; end = hist[-q:]
  avg = lambda xs, key: sum(x[key] for x in xs) / len(xs)
  for key, lim in [('heap', HEAP_MB), ('nodes', NODES), ('canvas', CANVAS), ('listeners', LISTEN)]:
    a, z = avg(mid, key), avg(end, key)
    # sustained growth: the end above the middle by more than the limit, and still rising through the last quarter
    rising = end[-1][key] >= end[0][key]
    if z - a > lim and rising: run.find('high', f'{key} keeps growing: {a:.1f} -> {z:.1f}')
    else: run.note(f'{key}: {a:.1f} -> {z:.1f}')
  # and the heap still climbing through the second half (a straight-line fit, MB per round)
  half = hist[len(hist) // 2:]; n = len(half); xs = range(n); mx = (n - 1) / 2; my = avg(half, 'heap')
  slope = sum((x - mx) * (h['heap'] - my) for x, h in zip(xs, half)) / max(1e-9, sum((x - mx) ** 2 for x in xs))
  if slope > 0.04: run.find('high', f'heap still climbing at {slope:.3f} MB per round in the second half')
  else: run.note(f'heap trend in the second half: {slope:+.3f} MB per round')
  json.dump(hist, open('/tmp/gf-test/longsession_hist.json', 'w'))
  save_report(run)
asyncio.run(main())
