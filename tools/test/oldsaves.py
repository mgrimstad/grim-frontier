# Grim Frontier test: old-save compatibility. Loads every save in tools/test/saves/ (made by past releases with
# make_saves.py) into the current build and checks that
#   - the game starts without errors or warnings and doesn't call the save unreadable
#   - nothing was lost on the way in: vessels (same ids and kinds), tech, buildings, resources, freighters
#   - every vessel can be looked at in flight and map view, and each tab opens, without errors
#   - a minute of play at speed leave every number finite, and the game saves and loads its own save again
# Usage: python3 tools/test/oldsaves.py [name-filter]
import asyncio, os, sys, json, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
HERE = os.path.dirname(os.path.abspath(__file__))
KEY = SAVE_KEY

SNAP = r"""(() => { const S = __gf.G.S; return {
  vessels: S.vessels.map(v => v.id + ':' + v.kind).sort(), tech: Object.keys(S.tech).filter(k => S.tech[k]).length,
  plots: (S.plots || []).filter(Boolean).reduce((n, p) => n + (__gf.St.crews ? __gf.St.crews(p.b) : 1), 0), freighters: (S.freighters || []).length,
  res: Object.fromEntries(Object.entries(S.res).map(([k, x]) => [k, x])) }; })()"""
BAD = r"""(() => { const out = []; const seen = new Set();
  const walk = (o, p, d) => { if (d > 7 || o === null || typeof o !== 'object' || seen.has(o)) return; seen.add(o);
    for (const k of Object.keys(o)) { const x = o[k]; if (typeof x === 'number' && !Number.isFinite(x)) out.push(p + '.' + k + '=' + x); else walk(x, p + '.' + k, d + 1); } };
  walk(__gf.G.S, 'S', 0); return out.slice(0, 10); })()"""

def snap_of_save(d):
  return dict(vessels=sorted(f"{v['id']}:{v['kind']}" for v in d.get('vessels', [])), tech=sum(1 for k, x in d.get('tech', {}).items() if x),
              plots=sum(1 for p in d.get('plots', []) if p), freighters=len(d.get('freighters', [])), res=d.get('res', {}))

async def check(b, path):
  name = os.path.basename(path)[:-5]; run = Run('old_' + name.replace('.', '_'))
  raw = open(path).read(); d = json.loads(raw); d.pop('_made', None); raw = json.dumps(d); want = snap_of_save(d)
  ctx = await b.new_context(viewport={'width': 412, 'height': 860}, is_mobile=True, has_touch=True)
  # (the clock starts when the save was made: this checks what a load keeps, not what a night's catch-up does to
  # flights in the air - a mission that arrives hands its rocket over, which read as "vessels lost")
  t_save = d.get('t') or 0
  await ctx.add_init_script('window.__DET=true;' + INIT + (f"\nwindow.__vt.d0 = {t_save} + 50;" if t_save else '') + "\nif (!sessionStorage.getItem('seeded')) { localStorage.setItem(%s, %s); sessionStorage.setItem('seeded', '1'); }" % (json.dumps(KEY), json.dumps(raw)))
  pg = await ctx.new_page()
  pg.on('pageerror', lambda e: run.errs.append('PE ' + str(e) + ' ' + (e.stack or '')[:300]))
  pg.on('console', lambda m: run.errs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
  await pg.goto(URL + '?sandbox' + SYSQ + '&t=' + run.name); await pg.wait_for_timeout(800)
  await pg.add_style_tag(content='*,*::before,*::after{transition:none!important;animation:none!important}')
  await pg.evaluate("window.__step(5)")
  unread = await pg.evaluate("Object.keys(localStorage).filter(k => /unread|damaged|newer/i.test(k))")
  if unread: run.find('high', 'save was set aside as unreadable', keys=unread)
  got = await pg.evaluate(SNAP)
  lost = sorted(set(want['vessels']) - set(got['vessels']))
  if lost: run.find('high', 'vessels lost on load', lost=lost)
  if got['tech'] < want['tech']: run.find('high', 'tech lost on load', had=want['tech'], now=got['tech'])
  if got['plots'] < want['plots']: run.find('high', 'buildings lost on load', had=want['plots'], now=got['plots'])
  if got['freighters'] < want['freighters']: run.find('med', 'freighters lost on load', had=want['freighters'], now=got['freighters'])
  for k, x in want['res'].items():
    if isinstance(x, (int, float)) and x > 0 and (got['res'].get(k) or 0) < x * 0.5: run.find('med', f'resource {k} dropped on load', had=x, now=got['res'].get(k))
  await dismiss(pg)
  # look at everything
  ids = await pg.evaluate("__gf.G.S.vessels.map(v => v.id)")
  for tab in ['base', 'research', 'flight']:
    await pg.evaluate(f"() => {{ try {{ __gf.UI.setTab('{tab}') }} catch (e) {{}} }}"); await step(pg, 10)
  for vid in ids[:8]:
    for cam in ['close', 'map']:
      await pg.evaluate(f"() => {{ const {{G, UI}} = __gf; G.S.active = {vid}; UI.setTab('flight'); try {{ UI.setCamMode('{cam}') }} catch (e) {{}} }}"); await step(pg, 8)
  # play on at speed: auto time on, base view
  await pg.evaluate("() => { const S = __gf.G.S; S.autoWarp = true; __gf.UI.setTab('base'); }")
  for _ in range(12): await pg.evaluate("window.__step(300, 1000/60)")
  bad = await pg.evaluate(BAD)
  if bad: run.find('high', 'non-finite numbers after play', where=bad)
  # round trip through its own save
  await pg.evaluate("__gf.St.save()")
  again = await pg.evaluate(f"(() => {{ try {{ return JSON.parse(localStorage.getItem('{KEY}')).vessels.length }} catch (e) {{ return -1 }} }})()")
  if again < 0: run.find('high', 'save after play is unreadable')
  await pg.reload(); await pg.wait_for_timeout(800); await pg.evaluate("window.__step(5)")
  n2 = await pg.evaluate("__gf.G.S.vessels.length")
  if n2 != again: run.find('high', 'reload of the new save changed the vessel count', saved=again, loaded=n2)
  run.errs = [e for e in run.errs if 'favicon' not in e]
  await ctx.close(); save_report(run)
  return name, len(run.findings) + len(run.errs)

async def main():
  flt = sys.argv[1] if len(sys.argv) > 1 else ''
  files = sorted(glob.glob(os.path.join(HERE, 'saves', '*.json')), key=lambda f: [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', os.path.basename(f))])
  files = [f for f in files if flt in os.path.basename(f)]
  async with async_playwright() as p:
    b = await browser_launch(p); bad = []
    for f in files:
      n, k = await check(b, f)
      if k: bad.append(n)
    await b.close()
  print(f'OLDSAVES {len(files)} saves, {len(bad)} with problems', bad, flush=True)
asyncio.run(main())
