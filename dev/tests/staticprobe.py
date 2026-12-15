import asyncio, sys, json
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); out=[]
    for dest,pl in [('sub',None),('leo','sat1'),('station','mlab'),('rubra_surface',None)]:
      ctx=await b.new_context(viewport={'width':412,'height':860}, device_scale_factor=1, is_mobile=True, has_touch=True)
      pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
      await pg.goto('http://localhost:8765/?sandbox&t=sp'); await pg.wait_for_timeout(1200)
      await pg.evaluate("(()=>{const b=document.querySelector('#modal-btns .btn'); b&&b.click()})()")
      techs=await pg.evaluate("async () => (await import('/js/data.js')).TECH.map(t=>t.id)")
      await pg.evaluate("(t)=>{const S=__gf.G.S; S.dev=true; for(const x of t) S.tech[x]=true; S.pad=4; S.hangar=4; S.autoWarp=true; __gf.St.recalc();}", techs)
      if dest=='station': await pg.evaluate("()=>{const {G,V,O,BODIES}=__gf, S=G.S, B=BODIES.terra, r=B.R+120e3; const v=V.newVessel('station','St','terra'); v.el=O.toElements(B.mu,r,0,0,Math.sqrt(B.mu/r),S.ut); v.mode='rails'; v.station={modules:['core'],fuel:0}; S.vessels.push(v);}")
      await pg.evaluate("document.querySelector('#tabs button[data-tab=launch]').click()"); await pg.wait_for_timeout(400)
      if dest=='sub': await pg.evaluate("[...document.querySelectorAll('#page button')].filter(e=>e.offsetParent)[0].click()")
      else:
        await pg.evaluate(f"()=>{{__gf.G.S.pick={{dest:'{dest}',payload:{json.dumps(pl)}}}; __gf.UI.setTab('launch');}}"); await pg.wait_for_timeout(300)
        await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#page button')].filter(e=>e.offsetParent&&/ROLL OUT/.test(e.innerText)&&e.className.includes('big')); b[b.length-1].click()})()")
      await pg.wait_for_timeout(1500); await pg.evaluate("globalThis.__probe=[]")
      await pg.evaluate("document.getElementById('hud-stage').click()")
      await pg.wait_for_timeout(16000)
      r=await pg.evaluate("(()=>{const p=globalThis.__probe; const by={}; for(const x of p){(by[x.k]=by[x.k]||new Set()).add(Math.round(x.v*100)/100)} return Object.fromEntries(Object.entries(by).map(([k,s])=>[k,[...s]]))})()")
      bad={k:v for k,v in r.items() if len(v)>1}
      print(dest, 'FAIL' if bad else 'ok', r, errs[:2], flush=True)
      await ctx.close()
    await b.close()
asyncio.run(main())
