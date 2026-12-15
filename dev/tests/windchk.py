import asyncio, sys, json
sys.path.insert(0,'/tmp/gft'); from h import *
async def main():
  run=Run('wind')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx,pg=await page(b, run, dpr=2); await dismiss(pg)
    await ev(pg, "()=>{ const S=__gf.G.S; S.res.metal=1000; __gf.UI.setTab('base'); globalThis.__wx={cloud:0.3,rain:0,wind:8}; }"); await pg.wait_for_timeout(500)
    rail=await ev(pg, "(()=>{const r=__gf.App.baseRail, c=document.getElementById('cv').getBoundingClientRect(); return {y:r.y, top:c.top, items:r.items.map(i=>Math.round(i.x))}})()")
    print(len(rail['items']))
    await pg.mouse.click(rail['items'][9], rail['top']+rail['y']); await pg.wait_for_timeout(600)
    print(await ev(pg, "document.getElementById('panel').innerText.replace(/\\n+/g,' / ').slice(0,200)"))
    await ev(pg, "(()=>{const b=[...document.querySelectorAll('#panel button')].find(e=>/BUILD/.test(e.innerText)); b&&b.click()})()"); await pg.wait_for_timeout(1500)
    await pg.screenshot(path='/tmp/gft/wind.png', clip={'x':0,'y':95,'width':412,'height':380})
    print(await ev(pg, "JSON.stringify(__gf.G.S.plots)"), run.errs[:2]); await b.close()
asyncio.run(main())
