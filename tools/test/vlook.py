# Vesper look-around bot: opens a Vesper jump point and visits every view and screen, taking a picture of each and
# collecting console errors, the time each picture took to paint, and layout problems (text overflowing its box).
#   python3 tools/test/vlook.py [point ...]     points: trip arrival worlds sky perpetua last (default: all)
# Pass line: VLOOK: 0 problems
import asyncio, sys, os, json
from playwright.async_api import async_playwright
from h import URL, Run, page
OUT = '/tmp/gf-test/vlook'; os.makedirs(OUT, exist_ok=True)
POINTS = [a for a in sys.argv[1:] if not a.startswith('-')] or ['trip', 'arrival', 'worlds', 'sky', 'perpetua', 'last']
LAYOUT = r"""() => { const bad = []; const W = innerWidth;
  for (const e of document.querySelectorAll('#panel *, #page *, #top *, #top2 *, #goalbar *, #modal *')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('[hidden]')) continue;
    if (r.right > W + 1 || r.left < -1) bad.push('off screen: ' + (e.id || e.className || e.tagName) + ' ' + (e.textContent || '').trim().slice(0, 40));
    if ((e.classList.contains('btn')) && e.scrollWidth > e.clientWidth + 2) bad.push('text cut: ' + (e.textContent || '').trim().slice(0, 50)); }
  return [...new Set(bad)].slice(0, 12); }"""
async def shot(pg, run, name):
  await pg.wait_for_timeout(400)
  await pg.screenshot(path=f'{OUT}/{name}.png')
  for b in await pg.evaluate(LAYOUT): run.find('layout', b, at=name)
async def visit(browser, point):
  run = Run('vlook_' + point)
  ctx, pg = await page(browser, run)
  await pg.wait_for_function('window.__gf', timeout=30000)
  await pg.evaluate("async (p) => { const m = await import('/js/vesper/go.js'); m.goVesper(p, {launches: 120}); }", point)
  await pg.reload(); await pg.wait_for_function('window.__vf', timeout=60000); await pg.wait_for_timeout(1500)
  await pg.evaluate("() => { const m = document.getElementById('modal'); if (!m.hidden && !m.dataset.sticky) m.hidden = true; }")
  arrived = await pg.evaluate('__vf.V.arrived')
  if not arrived:
    await shot(pg, run, f'{point}_trip')
    await pg.evaluate("() => { const {V,S}=__vf; V.clk = V.trip.t0 + V.trip.dur * 0.2; S.startSurvey(V,'solace'); __vf.refresh(true); }"); await shot(pg, run, f'{point}_trip_survey')
    await pg.evaluate("() => { const {V}=__vf; V.clk = V.trip.t0 + V.trip.dur*0.6; }"); await shot(pg, run, f'{point}_trip_turned')
    await pg.evaluate("() => { const {V}=__vf; V.clk = V.trip.t0 + V.trip.dur + 1; }"); await pg.wait_for_timeout(800)
  await pg.evaluate("() => { const m = document.getElementById('modal'); m.hidden = true; }")
  t0 = await pg.evaluate('performance.now()')
  await shot(pg, run, f'{point}_city')
  for b in ['home', 'glass', 'field']:
    await pg.evaluate("(b) => { __vf.U.sel = b; __vf.refresh(true); }", b); await shot(pg, run, f'{point}_b_{b}')
  await pg.evaluate("() => { __vf.U.sel = null; __vf.setTab('launch'); }"); await shot(pg, run, f'{point}_launch')
  await pg.evaluate("() => __vf.setTab('tech')"); await shot(pg, run, f'{point}_tech')
  await pg.evaluate("() => __vf.setTab('goals')"); await shot(pg, run, f'{point}_goals')
  await pg.evaluate("() => __vf.setTab('flight')"); await shot(pg, run, f'{point}_map')
  for s in ['fornax', 'nerea', 'halcyon', 'umbra', 'skydock', 'perpetua', 'aboard', 'exp']:
    await pg.evaluate("(s) => { __vf.U.sel = s; __vf.refresh(true); }", s); await shot(pg, run, f'{point}_f_{s}')
  for m in ['openFleet', 'openMenu', 'openSky', 'missingSheet']:
    await pg.evaluate("async (m) => { const u = await import('/js/vesper/vui.js'); u[m](); }", m); await shot(pg, run, f'{point}_m_{m}')
    await pg.evaluate("() => { document.getElementById('modal').hidden = true; }")
  # night: the city at Solace's midnight must be darker than at noon, and not black (lit windows, glowing domes)
  await pg.evaluate("() => { __vf.U.sel = null; __vf.setTab('base'); __vf.V.clk = Math.floor(__vf.V.clk / 7.2e6) * 7.2e6 + 0.25 * 7.2e6; }"); await pg.wait_for_timeout(700); await pg.screenshot(path=f'{OUT}/{point}_noon.png')
  await pg.evaluate("() => { __vf.V.clk += 0.5 * 7.2e6; }"); await pg.wait_for_timeout(900); await pg.screenshot(path=f'{OUT}/{point}_night.png')
  from PIL import Image, ImageStat
  def lum(n): im = Image.open(f'{OUT}/{point}_{n}.png').convert('L').crop((0, 130, 412, 470)); return ImageStat.Stat(im).mean[0]
  d, n = lum('noon'), lum('night')
  run.note(f'{point}: brightness noon {d:.0f}, night {n:.0f}')
  if not (n < d - 8): run.find('night', f'night not darker than day ({n:.0f} vs {d:.0f})')
  if n < 6: run.find('night', f'night is black ({n:.0f})')
  # frame time on the city once everything is painted
  ft = await pg.evaluate("() => new Promise(res => { let n = 0, t0 = performance.now(); const f = () => { if (++n < 30) requestAnimationFrame(f); else res((performance.now() - t0) / 30); }; requestAnimationFrame(f); })")
  run.note(f'{point}: city frame {ft:.1f} ms')
  if ft > 70: run.find('perf', f'city frame {ft:.0f} ms')
  st = await pg.evaluate('__vf.R.stats')
  run.note(f"{point}: painted {st['painted']} pictures in {st['ms']:.0f} ms; slowest {st.get('slow')}")
  errs = [e for e in run.errs if 'favicon' not in e]
  for e in errs[:8]: run.find('error', e[:300])
  await ctx.close()
  return run
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    runs = [await visit(b, pt) for pt in POINTS]
    await b.close()
  n = sum(len(r.findings) for r in runs)
  print(f'VLOOK: {n} problems')
asyncio.run(main())
