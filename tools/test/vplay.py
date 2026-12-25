# Vesper long-session and explorer bot: a new game from Sol's ending, through the trip, played by the playtime bot in
# the real page all the way to Leave Vesper. Every half day of play it visits every view, page and sheet, and checks:
# no console errors, nothing off screen or cut, the next step is always named (mission bar, a reason on every greyed
# button), and the frame stays quick.
#   python3 tools/test/vplay.py [profile] [--quick]     profile: regular (default), hooked, casual
# Pass line: VPLAY: 0 problems
import asyncio, sys, os, time
from playwright.async_api import async_playwright
from h import URL, Run, page
OUT = '/tmp/gf-test/vplay'; os.makedirs(OUT, exist_ok=True)
PROF = ([a for a in sys.argv[1:] if not a.startswith('-')] or ['regular'])[0]
QUICK = '--quick' in sys.argv
CHECK = r"""async () => { const {V,S,U,setTab,refresh} = __vf, bad = [], W = innerWidth, u = await import('/js/vesper/vui.js');
  const wait = () => new Promise(r => setTimeout(r, 60));
  const lay = (at) => { for (const e of document.querySelectorAll('#panel *, #page *, #top *, #top2 *, #goalbar *, #modal *')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('[hidden]') || getComputedStyle(e).display === 'none') continue;
      if (r.right > W + 1 || r.left < -1) bad.push(at + ' off screen: ' + (e.className || e.tagName) + ' ' + (e.textContent || '').trim().slice(0, 30));
      if (e.classList.contains('btn') && e.classList.contains('why') && !e.querySelector('small')) bad.push(at + ' greyed with no reason: ' + e.textContent.trim().slice(0, 30)); } };
  const views = [['base', null], ['base', 'home'], ['base', 'field'], ['flight', null], ['flight', 'fornax'], ['flight', 'nerea'], ['flight', 'halcyon'], ['flight', 'umbra'], ['flight', 'skydock'], ['flight', 'perpetua'], ['flight', 'aboard'], ['flight', 'exp'], ['launch', null], ['tech', null], ['goals', null]];
  for (const [t, s] of views) { U.sel = s; setTab(t); refresh(true); await wait(); lay(t + ':' + (s || '')); }
  for (const m of ['openFleet', 'openSky', 'missingSheet', 'openMenu']) { u[m](); await wait(); lay(m); document.getElementById('modal').hidden = true; }
  U.sel = null; setTab('base');
  if (!V.left && !document.querySelector('#goalbar .gt').textContent.trim()) bad.push('no mission named');
  if (V.dock >= 4 && V.stage < 6) { const why = S.partWhy(V)[0], need = S.partNeeds(V).filter(n => !n.ok); if (why && why !== 'flying' && !/in the air/.test(why) && !need.length) bad.push('a part is held back with nothing named: ' + why); }
  return [...new Set(bad)].slice(0, 10); }"""
async def main():
  run = Run('vplay_' + PROF)
  async with async_playwright() as p:
    b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    ctx, pg = await page(b, run)
    await pg.wait_for_function('window.__gf', timeout=30000)
    # leave Sol the way a player does at the end: the sheet, then Vesper opens on the trip
    await pg.evaluate("async () => { const u = await import('/js/ui.js'); u.leaveSol(() => u.goVesper()); }")
    await pg.wait_for_timeout(300)
    btns = await pg.evaluate("[...document.querySelectorAll('#modal-btns .btn')].map(b => b.textContent)")
    if btns != ['NOT YET', 'LEAVE SOL']: run.find('flow', f'leaving sheet buttons {btns}')
    await pg.evaluate("[...document.querySelectorAll('#modal-btns .btn')][1].click()")
    await pg.wait_for_function('window.__vf', timeout=60000); await pg.wait_for_timeout(1500)
    if await pg.evaluate("__vf.V.arrived"): run.find('flow', 'arrived without the trip')
    if await pg.evaluate("getComputedStyle(document.getElementById('tabs')).display") != 'none': run.find('flow', 'tabs shown during the trip')
    await pg.screenshot(path=f'{OUT}/trip.png')
    # the trip: survey Solace, approve a burn, land
    await pg.evaluate("() => { const {V,S}=__vf; V.clk = V.trip.t0 + V.trip.dur*3.2/24; S.startSurvey(V,'solace'); }")
    await pg.evaluate("() => __vf.tick(__vf.V.trip.dur*2.1/24)")
    await pg.evaluate("() => { const {V,S}=__vf; S.pickSite(V,'canyon'); V.clk = V.trip.t0 + V.trip.dur*6/24; S.approveBurn(V,6); __vf.tick(V.trip.dur*0.8); }")
    await pg.wait_for_timeout(800)
    if not await pg.evaluate("__vf.V.arrived"): run.find('flow', 'the trip did not end')
    sci = await pg.evaluate("__vf.V.res.science")
    if sci < 50: run.find('flow', f'survey science missing ({sci})')
    if await pg.evaluate("getComputedStyle(document.getElementById('tabs')).display") == 'none': run.find('flow', 'tabs still hidden after landing')
    await pg.evaluate("() => { document.getElementById('modal').hidden = true; }")
    # play: half a day at a time by the bot, then look at everything
    t0 = time.time(); days = 0; slow = 0
    for i in range(140):
      r = await pg.evaluate("""async (prof) => { const {V} = __vf, B = await import('/js/vesper/vbot.js'); const c0 = V.clk;
        B.play(V, prof, {}, 0.5, null); return { day: V.clk / 864e5, left: !!V.left, stage: V.stage, worlds: Object.keys(V.worlds).length, people: Math.floor(V.awake) }; }""", PROF)
      days = r['day']
      t1 = time.time(); await pg.wait_for_timeout(250)
      fr = await pg.evaluate("() => new Promise(res => { const t = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t))); })")
      if fr > 400: slow += 1
      if not QUICK or i % 6 == 0:
        for x in await pg.evaluate(CHECK): run.find('check', x, day=round(days, 1))
      if i % 10 == 0: await pg.screenshot(path=f'{OUT}/{PROF}_{i:03d}.png'); run.note(f"day {days:.1f}: {r}")
      if r['left']: break
    await pg.evaluate("() => __vf.setTab('flight')"); await pg.evaluate("() => { __vf.U.sel = 'perpetua'; __vf.refresh(true); }"); await pg.wait_for_timeout(500)
    await pg.screenshot(path=f'{OUT}/{PROF}_end.png')
    left = await pg.evaluate("!!__vf.V.left")
    if not left: run.find('flow', f'did not leave Vesper by day {days:.1f}')
    run.note(f'{PROF}: left={left} at day {days:.1f}; {slow} slow frames; {time.time()-t0:.0f} s')
    errs = [e for e in run.errs if 'favicon' not in e]
    for e in errs[:10]: run.find('error', e[:300])
    await ctx.close(); await b.close()
  print(f'VPLAY: {len(run.findings)} problems')
asyncio.run(main())
