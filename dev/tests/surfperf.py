import asyncio, sys, json
sys.path.insert(0,'/tmp/gft'); from h import *
from t6 import rollout, GO
async def main():
  run=Run('sp')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx,pg=await page(b, run, dpr=2); await dismiss(pg)
    await ev(pg, "(t)=>{const S=__gf.G.S; S.dev=true; for(const x of t) S.tech[x]=true; S.pad=2; S.autoWarp=true; __gf.St.recalc();}", await techs(pg))
    await ev(pg, "()=>{__gf.G.S.pick={dest:'leo',payload:'sat1'}; __gf.UI.setTab('launch');}"); await pg.wait_for_timeout(300)
    await ev(pg, "(()=>{const b=[...document.querySelectorAll('#page button')].filter(e=>e.offsetParent&&/ROLL OUT/.test(e.innerText)&&e.className.includes('big')); b[b.length-1].click()})()")
    await ev(pg, "()=>__gf.UI.setTab('flight')"); await pg.wait_for_timeout(500); await ev(pg, GO)
    for i in range(40):
      await pg.wait_for_timeout(2000)
      a=await ev(pg, "(()=>{const v=__gf.St.active(); return [Math.round(__gf.V.altitude(v,__gf.G.S.ut)), __gf.App.cam.mode]})()")
      if a[1]=='map': break
    pt=await ev(pg, "globalThis.__pt||[]")
    print(len(pt), pt[-12:])
    await b.close()
asyncio.run(main())
