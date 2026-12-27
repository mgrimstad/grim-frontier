# Grim Frontier test: Sol → the crossing → Vesper. Leaving Sol starts the Ark's crossing (24 hours by the clock); at its
# end Vesper opens as the same game from its first launch, on Vesper's worlds, with Sol's record kept for the ending.
#   * FLOW   a step of the hand-over didn't happen (crossing not open, Vesper not open, not a fresh game, record lost)
#   * ERR    a page error on the way
# Usage: python3 tools/test/crossing.py
import asyncio, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botkit import *

async def main():
  run = Run('crossing')
  async with async_playwright() as p:
    b = await browser_launch(p)
    ctx = await b.new_context(viewport={'width': 412, 'height': 860}); pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await ctx.add_init_script("try { if (!sessionStorage.getItem('c0')) { for (const k of Object.keys(localStorage)) if (k.includes('-sandbox')) localStorage.removeItem(k); sessionStorage.setItem('c0', '1'); } } catch (e) {}")
    await pg.goto(URL + '?sandbox&t=crossing'); await pg.wait_for_timeout(1500)
    sysn = await pg.evaluate("(async () => (await import('/js/data.js')).SYS)()")
    if sysn != 'sol': run.find('high', f'FLOW: a new game opened on {sysn}, not Sol')
    await pg.evaluate("() => { __gf.G.S.stats.launches = 37; __gf.UI.goVesper('trip'); }"); await pg.wait_for_timeout(2500)
    on = await pg.evaluate("() => !!window.__cross")
    if not on: run.find('high', 'FLOW: leaving Sol did not open the crossing')
    else:
      u = await pg.evaluate("() => (Date.now() - __cross.C.t0) / __cross.C.dur")
      if not (0 <= u < 0.01): run.find('med', f'FLOW: the crossing did not start now (at {u:.3f})')
      await pg.evaluate("() => __cross.arrive()"); await pg.wait_for_timeout(2500)
    st = await pg.evaluate("(async () => { const D = await import('/js/data.js'); return { sys: D.SYS, launches: __gf.G.S.stats.launches, home: D.BODIES.terra.name, carry: JSON.parse(localStorage.getItem('grimFrontier.solcarry-sandbox') || '{}') }; })()")
    print('  arrived:', st, flush=True)
    if st['sys'] != 'vesper': run.find('high', 'FLOW: Vesper did not open at the end of the crossing')
    if st['launches'] != 0: run.find('high', f"FLOW: Vesper did not start fresh ({st['launches']} launches)")
    if st['home'] != 'Solace': run.find('high', 'FLOW: the home world is not Solace')
    if (st['carry'] or {}).get('launches') != 37: run.find('med', "FLOW: Sol's record was not kept for the ending")
    txt = await pg.evaluate("() => document.body.innerText")
    for w in ['Terra', 'Station Alpha', ' Metal', 'He-3']:
      if w in txt: run.find('med', f'FLOW: Sol wording "{w.strip()}" on the Vesper screen')
    for e in errs[:3]: run.find('high', f'ERR {e}')
    await b.close()
  finish(run, 'CROSSING', f'{len(run.findings)} problems')
if __name__ == '__main__': asyncio.run(main())
