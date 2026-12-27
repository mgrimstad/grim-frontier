# Grim Frontier test: the screen-sizes bot. A report: Vesper's scenes looked stretched. Its canvas was drawn for one
# box and shown in another, half as tall, on every phone; no bot looked at the canvas's shape. This one opens the main
# screens of Sol (player saves) and of Vesper on five phone shapes and densities and checks:
#   * SHAPE    a canvas drawn at one shape and shown at another (stretched or squashed)
#   * SHARP    a canvas drawn at far fewer pixels than it shows (blurry), below the game's own density cap
#   * TOPBAR   the top row or the resource row wider than the screen (numbers cut off)
#   * TABS     a tab button off the screen
#   + the layout bot's checks (OVERFLOW, OVERLAP, OFFSCREEN, STUCK) on each screen
# Output: /tmp/gf-test/sizes/*.png for screens with problems, sizes.json. Usage: python3 tools/test/sizes.py [--quick]
import asyncio, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botkit import *
from layout import CHECK as LAYOUT_CHECK
OUT = '/tmp/gf-test/sizes'
SIZES = [('small android', 360, 740, 3), ('pixel', 412, 915, 2.625), ('tall iphone', 430, 932, 3), ('compact', 375, 667, 2), ('tablet', 820, 1180, 2)]
if '--quick' in sys.argv: SIZES = SIZES[:3]

CANVAS = """() => { const out = [];
  for (const c of document.querySelectorAll('canvas')) { const r = c.getBoundingClientRect(); if (r.width < 40 || r.height < 40 || !c.offsetParent) continue;
    const a = c.width / c.height, b = r.width / r.height, dens = c.width / r.width;
    out.push({ id: c.id || c.className || 'canvas', bw: c.width, bh: c.height, cw: Math.round(r.width), ch: Math.round(r.height), shape: Math.abs(a / b - 1), dens }); }
  const bad = [];
  for (const s of ['#top', '#top2']) { const e = document.querySelector(s); if (e && e.offsetParent && e.scrollWidth > e.clientWidth + 2) bad.push({ check: 'TOPBAR', el: s, by: e.scrollWidth - e.clientWidth }); }
  const vw = document.documentElement.clientWidth;
  for (const t of document.querySelectorAll('#tabs button, #tabs .tab')) { const r = t.getBoundingClientRect(); if (t.offsetParent && (r.right > vw + 1 || r.left < -1)) bad.push({ check: 'TABS', el: t.textContent.trim() }); }
  return { canvases: out, bad, dpr: devicePixelRatio }; }"""

SOL = ["__gf.UI.setTab('base');", "const S = __gf.G.S, st = S.vessels.find(v => v.kind === 'station' && !v.gone) || S.vessels.find(v => !v.gone); if (st) S.active = st.id; __gf.App.cam.focus = null; __gf.UI.setTab('flight');",
       "__gf.UI.setTab('launch');", "__gf.UI.setTab('goals');", "__gf.UI.setTab('flight'); __gf.UI.openVessels();"]
SOL_N = ['base', 'flight', 'launch', 'missions', 'fleet']
VES = ["__vf.U.sel = null; __vf.setTab('base');", "__vf.setTab('flight'); __vf.U.sel = 'halcyon'; __vf.refresh(true);", "__vf.setTab('flight'); __vf.U.sel = 'skydock'; __vf.refresh(true);",
       "__vf.setTab('flight'); __vf.U.sel = null; __vf.refresh(true);", "__vf.setTab('launch');"]
VES_N = ['city', 'halcyon', 'skydock', 'map', 'launch']

async def check(pg, run, report, where, shot):
  r = await pg.evaluate(CANVAS); probs = list(r['bad'])
  cap = min(1.75, r['dpr'])
  for c in r['canvases']:
    if c['shape'] > 0.03: probs.append({'check': 'SHAPE', 'el': f"canvas {c['id']}: drawn {c['bw']}x{c['bh']}, shown {c['cw']}x{c['ch']}", 'by': round(c['shape'] * 100)})
    elif c['dens'] < cap * 0.6 and c['dens'] < 1.0: probs.append({'check': 'SHARP', 'el': f"canvas {c['id']}: {c['dens']:.2f} pixels per point (cap {cap})"})
  try: probs += await pg.evaluate(LAYOUT_CHECK)
  except Exception as e: run.note(f'{where}: layout check failed {e}')
  seen = set()
  for p in probs:
    k = (p['check'], p['el'].split('"')[0])
    if k in seen: continue
    seen.add(k); sev = 'high' if p['check'] in ('SHAPE', 'TOPBAR', 'TABS', 'STUCK', 'OFFSCREEN') else 'low'
    run.find(sev, f"{where}: {p['check']} {p['el']}" + (f" ({p['by']})" if p.get('by') else '')); report.append(dict(where=where, **p))
  print(f"  {where:44s} {len(r['canvases'])} canvas(es) {', '.join(str(c['bw'])+'x'+str(c['bh'])+'/'+str(c['cw'])+'x'+str(c['ch']) for c in r['canvases'][:2])}  {len(probs)} problems", flush=True)
  if probs: await pg.screenshot(path=os.path.join(OUT, safe(where) + '.png'))
  return len(probs)

async def main():
  os.makedirs(OUT, exist_ok=True); run = Run('sizes'); report = []
  save = player_saves(1, late=False)[0]
  async with async_playwright() as p:
    b = await browser_launch(p)
    for nm, w, h, dpr in SIZES:
      ctx, pg, errs = await open_save(b, save, w, h, dpr, tag='sizes')
      for js, sn in zip(SOL, SOL_N):
        await pg.evaluate(CLOSE_MODAL); await pg.evaluate("(js) => { eval(js) }", js); await pg.evaluate("window.__step(20, 1000/30)"); await pg.wait_for_timeout(400)
        await check(pg, run, report, f'{nm} {w}x{h}: sol {sn}', True)
      if errs: run.find('high', f'{nm}: page errors', errs=errs[:3])
      await ctx.close()
      # Vesper, from its jump point (a fresh game sent there)
      ctx, pg, errs = await open_save(b, None, w, h, dpr, tag='sizes')
      await to_vesper(pg)
      for js, sn in zip(VES, VES_N):
        await pg.evaluate(CLOSE_MODAL); await pg.evaluate("(js) => { eval(js) }", js); await pg.evaluate("window.__step(20, 1000/30)"); await pg.wait_for_timeout(400)
        await check(pg, run, report, f'{nm} {w}x{h}: vesper {sn}', True)
      if nm == SIZES[0][0]:      # self test: a canvas squashed on purpose must be caught (measured at once: the game's resize watcher would mend it)
        r = await pg.evaluate("() => { const c = [...document.querySelectorAll('canvas')].find(c => c.offsetParent && c.getBoundingClientRect().height > 100); const h0 = c.style.height; c.style.height = (c.getBoundingClientRect().height / 2) + 'px'; const r = (" + CANVAS + ")(); c.style.height = h0; return r; }")
        if not any(c['shape'] > 0.03 for c in r['canvases']): run.find('high', 'self test: a squashed canvas was not caught (the check is broken)')
      if errs: run.find('high', f'{nm}: vesper page errors', errs=errs[:3])
      await ctx.close()
    await b.close()
  json.dump(report, open(os.path.join(OUT, 'sizes.json'), 'w'), indent=1)
  serious = len([r for r in report if r['check'] in ('SHAPE', 'TOPBAR', 'TABS', 'STUCK', 'OFFSCREEN')])
  finish(run, 'SIZES', f'{len(report)} problems ({serious} serious) on {len(SIZES)} screen sizes')
if __name__ == '__main__': asyncio.run(main())
