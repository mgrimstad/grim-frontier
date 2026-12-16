# Grim Frontier test: slow-phone performance. Slows the CPU down (x4 by default, roughly a budget Android phone) and
# times frames in the heaviest scenes: the base, Station Alpha close up, a big colony, the Ark, the system map and a
# launch through the clouds. Compares each scene's median frame time with this machine's baseline in
# ~/.cache/gf-perf.json (made on the first run, or with --accept) and fails a scene that got more than 25% slower.
# Usage: python3 tools/test/perf.py [--accept]
import asyncio, os, sys, json, statistics
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
from t6 import rollout, GO
BASE = os.path.expanduser('~/.cache/gf-perf.json'); THROTTLE = float(os.environ.get('THROTTLE', '4'))
SLACK, FLOOR = 1.25, 2.0          # fail when median > baseline * SLACK + FLOOR ms

SCENES = {
  'base':    "() => { __gf.UI.setTab('base') }",
  'station': "() => { const {G,UI}=__gf; G.S.active = G.S.vessels.find(v => v.kind==='station').id; UI.setTab('flight'); UI.setCamMode('close') }",
  'colony':  "() => { const {G,UI}=__gf; G.S.active = G.S.vessels.find(v => v.kind==='outpost' && v.body==='selene').id; UI.setTab('flight'); UI.setCamMode('close') }",
  'ark':     "() => { const {G,UI,St}=__gf; const a = St.arkVessel(); G.S.active = a.id; UI.setTab('flight'); UI.setCamMode('close') }",
  'map':     "() => { const {G,UI}=__gf; G.S.active = G.S.vessels.find(v => v.kind==='station').id; UI.setTab('flight'); UI.setCamMode('map') }",
}
TIMER = """() => { window.__ft = []; let l = performance.now(); const f = () => { const n = performance.now(); __ft.push(n - l); l = n; if (__ft.length < 100000) requestAnimationFrame(f) }; requestAnimationFrame(f) }"""
READ = "(() => { const a = __ft.splice(0).slice(3).sort((x, y) => x - y); return [a[a.length >> 1], a[Math.floor(a.length * .95)], a.length] })()"

async def measure(pg, secs=4):
  await pg.evaluate("__ft.length = 0"); await pg.wait_for_timeout(secs * 1000)
  med, p95, n = await pg.evaluate(READ); return round(med, 1), round(p95, 1), n

async def main():
  accept = '--accept' in sys.argv; run = Run('perf'); res = {}
  base = json.load(open(BASE)) if os.path.exists(BASE) else {}
  async with async_playwright() as p:
    b = await browser_launch(p)
    ctx, pg = await page(b, run, dpr=2); await late(pg)
    cdp = await ctx.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': THROTTLE})
    await pg.evaluate(TIMER)
    for name, js in SCENES.items():
      await pg.evaluate(js); await pg.wait_for_timeout(1500)                 # let caches and art settle
      a = await measure(pg); c = await measure(pg)
      res[name] = min(a, c)                                                    # the quieter of two samples
    # a launch, timed during the climb through the weather
    try:
      await rollout(pg, 'leo', 'sat1'); await pg.evaluate(GO); await pg.wait_for_timeout(1500)
      res['launch'] = await measure(pg, 5)
    except Exception as e: run.find('med', 'launch scene could not start', err=str(e)[:120])
    await b.close()
  print(f'CPU x{THROTTLE:g}   scene: median / p95 ms (frames)   baseline median', flush=True)
  for name, (med, p95, n) in res.items():
    old = base.get(name); verdict = ''
    if old and not accept:
      if med > old * SLACK + FLOOR: verdict = 'SLOWER'; run.find('med', f'{name} frame time {med} ms vs baseline {old} ms')
      elif med < old * 0.8 - FLOOR: verdict = 'faster'
    print(f'  {name:8s} {med:6.1f} / {p95:6.1f}  ({n})   {old if old else "-"}  {verdict}', flush=True)
  if accept or not base:
    os.makedirs(os.path.dirname(BASE), exist_ok=True); json.dump({k: v[0] for k, v in res.items()}, open(BASE, 'w'), indent=1)
    print('baseline saved to', BASE)
  save_report(run)
asyncio.run(main())
