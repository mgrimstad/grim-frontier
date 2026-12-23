# Grim Frontier test: the station's layout. Builds stations from hundreds of random module orders, every step of each,
# and checks the layout geometry (tools/test/stationgeo.js): nothing overlaps (modules, the ring and its hub, the core's
# solar mast and its wings, the aft boom's wing pairs and radiators, tower radiators, the yard's rack and pylon, the
# docked capsule), and nothing already docked moves when the next module comes (the yard may: it slides out forward
# with the spine). Fast: layouts only, no drawing.
# Usage: python3 tools/test/stationgeo.py [orders, default 300] [seed, default 1]
import asyncio, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
POOL = ['lab'] * 6 + ['hab'] * 5 + ['bio', 'air', 'obs', 'depot', 'array', 'array', 'array', 'ring', 'silo', 'he3t', 'vault', 'dock']
CAPS = {'array': 6, 'ring': 2, 'air': 2, 'obs': 2, 'silo': 3, 'he3t': 3, 'vault': 3, 'dock': 2, 'bio': 3}
def orders(n, seed):
  R = random.Random(seed); out = []
  for _ in range(n):
    m = ['core']; cnt = {}
    for _ in range(R.randint(1, 34)):
      x = R.choice(POOL)
      if cnt.get(x, 0) >= CAPS.get(x, 99): continue
      cnt[x] = cnt.get(x, 0) + 1; m.append(x)
    out.append(m)
  return out
async def main():
  n = int(sys.argv[1]) if len(sys.argv) > 1 else 300; seed = int(sys.argv[2]) if len(sys.argv) > 2 else 1
  run = Run('stationgeo')
  async with async_playwright() as p:
    b = await browser_launch(p); ctx, pg = await page(b, run, det=True); await dismiss(pg)
    await pg.add_script_tag(path=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stationgeo.js'))
    O = orders(n, seed); steps = [o[:k] for o in O for k in range(1, len(o) + 1)]
    bad = await pg.evaluate("(o) => window.__geo(o)", steps)
    for x in bad[:12]: run.find('med', 'overlap: ' + ', '.join(x['bad'][:4]), order=x['mods'])
    mv = await pg.evaluate("(o) => window.__moves(o)", O)
    moves = {k: v for k, v in mv.items() if not k.startswith(('yard ', 'rack '))}
    for k, v in moves.items(): run.find('med', k, order=v)
    if run.errs: print('errors:', run.errs[:5])
    print(f'STATIONGEO: {len(steps)} layouts, {len(bad)} with overlaps, {len(moves)} kinds of module moving, {len(run.errs)} errors')
    await b.close()
asyncio.run(main())
