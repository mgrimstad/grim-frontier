# Grim Frontier test suite: robust.py (see tools/test/README.md)
import os
import asyncio, json, re, time
from playwright.async_api import async_playwright
INIT="""(() => { const rn = Date.now.bind(Date); window.__skew = +(localStorage.getItem('__skew')||0); Date.now = () => rn() + window.__skew; })();"""
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'chaos.py')).read(); SETUP=re.search(r'SETUP = """(.*?)"""',src,re.S).group(1)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':412,'height':860}, device_scale_factor=1, is_mobile=True, has_touch=True)
    await ctx.add_init_script(INIT)
    pg=await ctx.new_page(); errs=[]; log=[]
    pg.on('pageerror',lambda e: errs.append('PE '+str(e)+' '+(e.stack or '')[:300])); pg.on('console',lambda m: errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
    async def boot(fresh=False):
      await pg.goto('http://localhost:8765/?sandbox&t=rb'); await pg.wait_for_timeout(1300)
      m=await pg.evaluate("document.getElementById('modal').hidden ? '' : document.getElementById('modal').innerText.replace(/\\n+/g,' / ').slice(0,160)")
      if m: log.append('  boot modal: '+m)
      await pg.evaluate("(()=>{const b=document.querySelector('#modal-btns .btn'); b&&b.click()})()")
    async def state(): return await pg.evaluate("(()=>{const S=__gf.G.S; return {ut:Math.round(S.ut), res:Object.fromEntries(Object.entries(S.res).map(([k,v])=>[k,Math.round(v)])), ships:S.vessels.filter(v=>v.kind==='ship').map(v=>[v.name,v.mode,v.mission&&v.mission.step]), n:S.vessels.length, fr:S.freighters.map(f=>!!f.t1), goal:S.goal}})()")
    await boot()
    techs=await pg.evaluate("async () => (await import('/js/data.js')).TECH.map(t=>t.id)")
    await pg.evaluate(f"() => {{ window.__gfTech = {json.dumps(techs)}; }}"); await pg.evaluate(SETUP)
    await pg.evaluate("() => { const S=__gf.G.S; S.tech.autostage=true; S.pad=4; S.hangar=4; S.pick={dest:'rubra',payload:'sat1'}; __gf.St.recalc(); __gf.St.save(); }")
    # 1 double-tap ROLL OUT quickly
    await pg.evaluate("document.querySelector('#tabs button[data-tab=launch]').click()"); await pg.wait_for_timeout(400)
    n=await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#page button')].filter(e=>/ROLL OUT/.test(e.innerText)&&e.className.includes('big')).pop(); b.click(); b.click(); b.click(); return __gf.G.S.vessels.filter(v=>v.kind==='ship').length})()")
    log.append(f'triple rollout -> ships {n}')
    await pg.wait_for_timeout(500)
    # spam the launch gate & warp
    for _ in range(10): await pg.evaluate("(()=>{const e=document.getElementById('hud-stage'); e&&!e.hidden&&e.click(); document.getElementById('hud-warp-up').click(); })()")
    for _ in range(25): await pg.evaluate("document.getElementById('hud-warp-up').click(); document.getElementById('hud-warp-dn').click(); document.getElementById('hud-cam').click()")
    await pg.wait_for_timeout(2000); log.append('after spam '+json.dumps(await state()))
    # reload at several moments of the flight
    for k in range(5):
      await pg.wait_for_timeout(6000)
      s1=await state(); await pg.evaluate("__gf.St.save()")
      await boot(); await pg.wait_for_timeout(1500)
      s2=await state(); log.append(f'reload{k}: before {s1["ships"]} ut{s1["ut"]} | after {s2["ships"]} ut{s2["ut"]}')
      await pg.screenshot(path=f'/tmp/gf-test/rb_reload{k}.png')
    # offline gaps
    for hrs in [3, 30]:
      await pg.evaluate("__gf.St.save()"); s1=await state()
      await pg.evaluate(f"localStorage.setItem('__skew', String(+(localStorage.getItem('__skew')||0) + {hrs}*3600e3))")
      await boot(); await pg.wait_for_timeout(1500)
      modal=await pg.evaluate("document.getElementById('modal').hidden ? '' : document.getElementById('modal').innerText.replace(/\\n+/g,' / ').slice(0,300)")
      s2=await state(); log.append(f'offline {hrs}h: modal="{modal}" res {s1["res"]} -> {s2["res"]} fr {s2["fr"]}')
      await pg.screenshot(path=f'/tmp/gf-test/rb_off{hrs}.png')
      await pg.evaluate("(()=>{const b=document.querySelector('#modal-btns .btn'); b&&b.click()})()")
    # visibility hide/show
    await pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); document.dispatchEvent(new Event('visibilitychange'))")
    await pg.evaluate("window.__skew += 7200e3")
    await pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); document.dispatchEvent(new Event('visibilitychange'))")
    await pg.wait_for_timeout(800); log.append('vis return modal: '+await pg.evaluate("document.getElementById('modal').hidden ? '' : document.getElementById('modal').innerText.replace(/\\n+/g,' / ').slice(0,200)"))
    await pg.evaluate("(()=>{const b=document.querySelector('#modal-btns .btn'); b&&b.click()})()")
    # resize: landscape, tablet, tiny
    for w,h,nm in [(860,412,'land'),(820,1180,'tablet'),(360,640,'small'),(412,860,'back')]:
      await pg.set_viewport_size({'width':w,'height':h}); await pg.wait_for_timeout(300)
      for t in ['base','flight','launch']:
        await pg.evaluate(f"document.querySelector('#tabs button[data-tab={t}]').click()"); await pg.wait_for_timeout(900)
        await pg.screenshot(path=f'/tmp/gf-test/rb_{nm}_{t}.png')
    # spam tabs
    for i in range(60): await pg.evaluate(f"document.querySelectorAll('#tabs button')[{i%5}].click()")
    await pg.wait_for_timeout(500)
    # scrub launch flow
    await pg.evaluate("document.querySelector('#tabs button[data-tab=launch]').click()"); await pg.wait_for_timeout(300)
    log.append('final '+json.dumps(await state()))
    open('/tmp/gf-test/robust.txt','w').write('\n'.join(log)+'\nERRS\n'+'\n'.join(errs)); print('\n'.join(log)); print('ERRS', errs[:8])
    await b.close()
asyncio.run(main())
