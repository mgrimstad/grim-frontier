# Grim Frontier test: heat.py. How hard the game works the phone: CPU time per second of play (Chrome's own task,
# script and paint counters) on each screen, with a real late-game save, at the real frame pacing. Usage:
#   python3 heat.py <report.txt or save.json> [secs]
import os, asyncio, sys, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
KEY = 'grimFrontier.save.v3-sandbox'
src = sys.argv[1]; secs = float(sys.argv[2]) if len(sys.argv) > 2 else 8
d = json.load(open(src)); save = d['save'] if 'save' in d else json.dumps(d)
S0 = json.loads(save); S0['t'] = int(time.time() * 1000) - 60000; save = json.dumps(S0)
VIEWS = [
  ('base', "()=>__gf.UI.setTab('base')"),
  ('research', "()=>__gf.UI.setTab('tech')"),
  ('launch', "()=>__gf.UI.setTab('launch')"),
  ('station', "()=>{const s=__gf.St.stations()[0]; __gf.G.S.active=s.id; __gf.UI.setTab('flight'); __gf.App.cam.mode='close';}"),
  ('colony rubra', "()=>{const b=__gf.St.worldBase('rubra'); __gf.G.S.active=b.id; __gf.UI.setTab('flight'); __gf.App.cam.mode='close';}"),
  ('colony ignis', "()=>{const b=__gf.St.worldBase('ignis'); if(!b) return; __gf.G.S.active=b.id; __gf.UI.setTab('flight'); __gf.App.cam.mode='close';}"),
  ('map', "()=>{__gf.UI.setTab('flight'); __gf.App.cam.mode='far';}"),
]
async def main():
  run = Run('heat')
  async with async_playwright() as p:
    b = await browser_launch(p, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] if os.environ.get('GF_GPU') else [])
    ctx = await b.new_context(viewport={'width': 412, 'height': 860}, device_scale_factor=2.2, is_mobile=True, has_touch=True)
    await ctx.add_init_script(INIT + "\nif (!sessionStorage.getItem('seeded')) { localStorage.setItem(%s, %s); sessionStorage.setItem('seeded','1'); }" % (json.dumps(KEY), json.dumps(save)))
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: run.errs.append(str(e)))
    await pg.goto(URL + '?sandbox&t=heat'); await pg.wait_for_timeout(6000); await dismiss(pg)
    cdp = await ctx.new_cdp_session(pg); await cdp.send('Performance.enable')
    sv = await ev(pg, "()=>{const t=performance.now(); for(let i=0;i<5;i++) __gf.St.save(); return [(performance.now()-t)/5, (localStorage.getItem('%s')||'').length]}" % KEY)
    print('loaded', await ev(pg, "()=>[__gf.St.bases().length, __gf.G.S.vessels.length, __gf.St.stations()[0] && __gf.St.stations()[0].station.modules.length]"))
    print(f'save(): {sv[0]:.1f} ms each, {sv[1]/1e6:.2f} MB, every 5 s', flush=True)
    for name, js in VIEWS:
      await ev(pg, js); await pg.wait_for_timeout(2500)
      m0 = {x['name']: x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}
      f0 = await ev(pg, "()=>window.__fc||0")
      await ev(pg, "()=>{window.__fc=0; const f=()=>{window.__fc++; requestAnimationFrame(f)}; if(!window.__fcOn){window.__fcOn=1; requestAnimationFrame(f)}}")
      t0 = time.time(); await pg.wait_for_timeout(int(secs * 1000)); dt = time.time() - t0
      m1 = {x['name']: x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}
      busy = lambda k: (m1[k] - m0[k]) / dt * 100
      print(f"{name:14} cpu {busy('TaskDuration'):5.1f}%  script {busy('ScriptDuration'):5.1f}%  layout {busy('LayoutDuration'):4.1f}%  style {busy('RecalcStyleDuration'):4.1f}%  heap {m1['JSHeapUsedSize']/1e6:.0f} MB", flush=True)
    await b.close()
  print('errs', run.errs[:3])
asyncio.run(main())
