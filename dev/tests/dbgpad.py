import asyncio, sys, json
sys.path.insert(0,'/tmp/gft'); from h import *
async def main():
  run=Run('dbgpad')
  async with async_playwright() as p:
    b=await browser_launch(p)
    for setut in [False, True]:
      ctx,pg=await page(b, run, dpr=1, det=True); await dismiss(pg)
      await ev(pg, "(t)=>{const S=__gf.G.S; S.dev=true; for(const x of t) S.tech[x]=true; S.pad=2; S.autoWarp=false; globalThis.__wx={cloud:0.3,rain:0,wind:5}; __gf.St.recalc();}", await techs(pg))
      if setut: await ev(pg, "() => { const S=__gf.G.S, D=__gf.BODIES.terra.rot; S.ut = Math.floor(5e6/D)*D; }")
      await ev(pg, "()=>{__gf.G.S.pick={dest:'leo',payload:'sat1'}; __gf.UI.setTab('launch');}"); await step(pg,5)
      await ev(pg, "(()=>{const b=[...document.querySelectorAll('#page button')].filter(e=>e.offsetParent&&/ROLL OUT/.test(e.innerText)&&e.className.includes('big')); b[b.length-1].click()})()")
      await ev(pg, "() => { const P=CanvasRenderingContext2D.prototype; const cv=document.getElementById('cv'); window.__depth=0; const sv=P.save, rs=P.restore; P.save=function(){ if(this.canvas===cv) __depth++; return sv.call(this)}; P.restore=function(){ if(this.canvas===cv) __depth--; return rs.call(this)}; }")
      print('steperr', await step(pg, 1), await ev(pg, 'window.__depth'), await step(pg,1), await ev(pg, 'window.__depth'))
      print('steperr', await step(pg, 120)); print(run.errs[:3])
      print(setut, await ev(pg, "(()=>{const w=__gf.Rn.weatherNow(); const c=__gf.App.cam, v=__gf.St.active(); return [c.mode, c.scale, c.lastCx, c.lastCy, v&&v.mode, __gf.App.tab, __gf.G.S.ut, w, __gf.Rn.weatherNow.toString().length]})()"))
      print(await ev(pg, "(()=>{const cv=document.getElementById('cv'), g=cv.getContext('2d'); const d=g.getImageData(0,0,cv.width,cv.height).data; let s=0; for(let i=0;i<d.length;i+=40) s+=d[i]; return [cv.width, cv.height, s/(d.length/40), JSON.stringify(__gf.Rn.w2s(__gf.App.cam.lastCx, __gf.App.cam.lastCy)), __gf.App.W, __gf.App.H, __gf.App.dpr, __gf.App.cam.oy, g.globalAlpha, g.getTransform().a, __gf.App.cam.fadeAt, performance.now()]})()"))
      print('ops', await ev(pg, "(() => { const P=CanvasRenderingContext2D.prototype; const cv=document.getElementById('cv'); const cnt={}; const wrap=n=>{const o=P[n]; P[n]=function(...a){ if(this.canvas===cv){cnt[n]=(cnt[n]||0)+1; if(n==='fillRect'&&cnt[n]<4) cnt['fr'+cnt[n]]=[...a].map(x=>Math.round(x)).join(',')+' '+this.globalAlpha+' '+this.globalCompositeOperation+' '+JSON.stringify(this.getTransform().a)} return o.apply(this,a)}}; for(const n of ['fillRect','fill','drawImage','stroke','clearRect','clip','putImageData']) wrap(n); window.__step(1); return cnt; })()"))
      import base64
      du=await ev(pg, "document.getElementById('cv').toDataURL()"); open(f'/tmp/gft/cvdump_{setut}.png','wb').write(base64.b64decode(du.split(',')[1]))
      for k in range(3):
        await ev(pg, "() => __gf.App.tab = 'base'") if k==1 else None
        await step(pg, 5); print('k',k, await ev(pg, "(()=>{const cv=document.getElementById('cv'), g=cv.getContext('2d'); const d=g.getImageData(0,0,cv.width,cv.height).data; let s=0; for(let i=0;i<d.length;i+=40) s+=d[i]+d[i+3]; return s/(d.length/40)})()"))
        if k==1: await ev(pg, "() => __gf.UI.setTab('flight')")
      await pg.screenshot(path=f'/tmp/gft/dbgpad_{setut}.png'); await ctx.close()
    await b.close()
asyncio.run(main())
