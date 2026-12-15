import asyncio, sys
sys.path.insert(0,'/tmp/gft'); from h import *
async def main():
  run=Run('t10off')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx = await b.new_context(viewport={'width':412,'height':860}); pg=await ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL+'?t=off'); await pg.wait_for_timeout(1500)
    reg=await pg.evaluate("navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>'ok').catch(e=>String(e))")   # (the game only registers it on https)
    await pg.wait_for_timeout(4000)
    n=await pg.evaluate("caches.keys().then(async ks=>{let n=0; for (const k of ks) n+=(await (await caches.open(k)).keys()).length; return [ks,n]})")
    ctrl=await pg.evaluate("!!navigator.serviceWorker.controller")
    await pg.reload(); await pg.wait_for_timeout(1500); ctrl2=await pg.evaluate("!!navigator.serviceWorker.controller")
    await ctx.set_offline(True)
    try: await pg.reload(timeout=10000)
    except Exception as e: run.note(f'offline reload: {str(e)[:100]}')
    await pg.wait_for_timeout(2500)
    alive=await pg.evaluate("!!window.__gf && document.getElementById('cv').width>1")
    run.note(f'regs {reg}, caches {n}, controlled {ctrl}/{ctrl2}, alive offline {alive}')
    if not alive: run.find('offline','game does not load offline')
    if errs: run.find('offline','errors', errs=errs[:3])
    save_report(run); await b.close()
asyncio.run(main())
