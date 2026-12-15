import asyncio, sys, json
sys.path.insert(0,'/tmp/gft'); from h import *
async def main():
  run=Run('land')
  async with async_playwright() as p:
    b=await browser_launch(p)
    for w,h in [(860,412),(412,860)]:
      ctx,pg=await page(b, run, w=w, h=h, det=True); await late(pg)
      for n,t in [('selene','flight'),('Grim Station','flight'),(None,'base'),(None,'launch')]:
        if n: await ev(pg, f"() => {{ const {{G,UI}}=__gf; G.S.active=G.S.vessels.find(v=>v.name==={json.dumps(n)}).id; UI.setTab('flight'); UI.setCamMode('close'); }}")
        else: await ev(pg, f"()=>__gf.UI.setTab('{t}')")
        await step(pg, 90); await pg.screenshot(path=f'/tmp/gft/land_{w}_{(n or t).replace(" ","")}.png')
      await ctx.close()
    print(run.errs[:3]); await b.close()
asyncio.run(main())
