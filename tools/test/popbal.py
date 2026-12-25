# Balance probe for colonists: Sol's playtime bot with variants (colonies always full; Colonist Transports), against
# the plain game. Usage: python3 tools/test/popbal.py [variant ...]   variants: plain fullPop transport
import asyncio, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
from playthrough import PROF, ROOT
VARS = sys.argv[1:] or ['plain', 'fullPop', 'transport']
async def main():
  async with async_playwright() as p:
    b = await browser_launch(p)
    for var in VARS:
      for nm in ['casual', 'regular', 'hooked']:
        run = Run('pop'); ctx, pg = await page(b, run, det=True); await dismiss(pg)
        await pg.add_script_tag(path=os.path.join(ROOT, 'dev/tests/playtime.js'))
        pr = {k: v for k, v in PROF[nm].items() if k != 'stall'}; pr['maxDays'] = 120; pr['seed'] = 1
        if var != 'plain': pr[var] = True
        r = await pg.evaluate("(p) => window.__playtime(p)", pr)
        tr = [x['s'] for x in r['log'] if x['s'].startswith('transport')]
        pops = [x['s'] for x in r['log'] if x['s'].startswith('pop ')]
        print(f"{var:10} {nm:8} days {r['days']} launches {r['launches']} transports {len(tr)}", pops[-1] if pops else '', flush=True)
        await ctx.close()
    await b.close()
asyncio.run(main())
