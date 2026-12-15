# speed and stability (10)
import asyncio, sys, json, time
sys.path.insert(0,'/tmp/gft'); from h import *
async def main():
  run=Run('t10')
  async with async_playwright() as p:
    b=await browser_launch(p)
    # very long game clock
    for ut in [3.2e8, 3.2e9]:
      ctx,pg=await page(b, run, det=True); await late(pg)
      await ev(pg, f"() => {{ const S=__gf.G.S; const dt={ut}-S.ut; S.ut={ut}; for (const v of S.vessels) if (v.el && v.el.t0 != null) v.el.t0 += dt; }}")
      for n in ['Grim Station','selene','Survey 1']:
        await ev(pg, f"() => {{ const {{G,UI}}=__gf; G.S.active=G.S.vessels.find(v=>v.name==={json.dumps(n)}).id; UI.setTab('flight'); UI.setCamMode('close'); __gf.App.cam.snap=true; }}")
        e=await step(pg, 60)
        if e: run.find('stability', f'ut={ut:g} {n}: {e}')
        await pg.screenshot(path=f'/tmp/gft/out/longut_{ut:g}_{n.replace(" ","")}.png')
      # fly a mission at this date
      await ev(pg, "()=>{__gf.G.S.autoWarp=true; __gf.G.S.pick={dest:'leo',payload:'sat1'}; __gf.UI.setTab('launch');}"); await step(pg,2)
      await ev(pg, "(()=>{const b=[...document.querySelectorAll('#page button')].filter(e=>e.offsetParent&&/ROLL OUT/.test(e.innerText)&&e.className.includes('big')); b[b.length-1].click()})()")
      await ev(pg, "()=>__gf.UI.setTab('flight')"); await step(pg, 20); await ev(pg, "document.getElementById('hud-stage').click()")
      steps=[]
      for i in range(150):
        await ev(pg, "window.__step(10, 100)")
        s=await ev(pg, "(()=>{const v=__gf.G.S.vessels.find(v=>v.kind==='ship'); return v? v.mission.step : 'none'})()")
        if not steps or steps[-1]!=s: steps.append(s)
        if s in ('none','done','failed'): break
      run.note(f'ut={ut:g} mission steps: {steps}')
      if 'failed' in steps or (steps[-1] not in ('none','done')): run.find('stability', f'a mission at game time {ut:g} s does not finish', steps=steps)
      if run.errs: run.find('stability', f'errors at ut={ut:g}', errs=run.errs[:3]); run.errs.clear()
      await ctx.close()
    # startup time (real clock, cold and warm)
    for k in range(2):
      ctx = await b.new_context(viewport={'width':412,'height':860}); pg=await ctx.new_page()
      t0=time.time(); await pg.goto(URL+'?sandbox&t=start'); 
      await pg.wait_for_function("window.__gf && document.getElementById('cv').width>1", timeout=20000)
      t1=time.time()
      await pg.reload(); t2=time.time(); await pg.wait_for_function("window.__gf && document.getElementById('cv').width>1", timeout=20000); t3=time.time()
      run.note(f'startup cold {t1-t0:.2f}s, reload {t3-t2:.2f}s')
      if t1-t0>5: run.find('speed', f'cold start takes {t1-t0:.1f}s')
      await ctx.close()
    # offline: service worker caches everything; with the network gone the game still loads and runs
    ctx = await b.new_context(viewport={'width':412,'height':860}); pg=await ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL+'?sandbox&t=off'); await pg.wait_for_timeout(1500)
    ok=await pg.evaluate("navigator.serviceWorker && navigator.serviceWorker.ready.then(()=>true)")
    await pg.wait_for_timeout(2500); await pg.reload(); await pg.wait_for_timeout(1500)
    await ctx.set_offline(True); await pg.reload(); await pg.wait_for_timeout(2500)
    alive=await pg.evaluate("!!window.__gf && document.getElementById('cv').width>1")
    n=await pg.evaluate("caches.keys().then(async ks=>{let n=0; for (const k of ks) n+=(await (await caches.open(k)).keys()).length; return [ks,n]})")
    run.note(f'offline: sw ready {ok}, game alive offline {alive}, caches {n}')
    if not alive: run.find('offline', 'the game does not load offline')
    if errs: run.find('offline', 'errors offline', errs=errs[:3])
    await ctx.close()
    save_report(run); await b.close()
asyncio.run(main())
