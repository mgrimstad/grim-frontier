# Grim Frontier test suite: sweepbtn.py (see tools/test/README.md)
import os
import asyncio, json, re
from playwright.async_api import async_playwright
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'chaos.py')).read(); SETUP=re.search(r'SETUP = """(.*?)"""',src,re.S).group(1)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':412,'height':860}, device_scale_factor=1, is_mobile=True, has_touch=True)
    pg=await ctx.new_page(); errs=[]; log=[]
    pg.on('pageerror',lambda e: errs.append(f'PE [{cur}] '+str(e)+' '+(e.stack or '')[:300])); pg.on('console',lambda m: errs.append(f'[{cur}] '+m.type+': '+m.text) if m.type in ('error','warning') else None)
    cur='boot'
    await pg.goto('http://localhost:8765/?sandbox&t=sw'); await pg.wait_for_timeout(1200)
    await pg.evaluate("(()=>{const b=document.querySelector('#modal-btns .btn'); b&&b.click()})()")
    techs=await pg.evaluate("async () => (await import('/js/data.js')).TECH.map(t=>t.id)")
    await pg.evaluate(f"() => {{ window.__gfTech = {json.dumps(techs)}; }}"); await pg.evaluate(SETUP)
    await pg.evaluate("() => { const S=__gf.G.S; S.pad=4; S.hangar=4; S.autoWarp=false; S.warp=0; S.res.metal=1e7; S.res.fuel=1e5; S.res.science=1e7; S.res.he3=1e4; }")
    async def close_modal():
      for _ in range(3):
        h=await pg.evaluate("!document.getElementById('modal').hidden")
        if not h: return
        await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#modal button')].filter(e=>e.offsetParent); const c=b.find(e=>/close|cancel|not now|no|back|✕/i.test(e.innerText))||b[b.length-1]; c&&c.click()})()"); await pg.wait_for_timeout(150)
    async def click_all(scope, label, limit=25):
      nonlocal cur
      seen=set()
      for _ in range(limit):
        txts=await pg.evaluate(f"[...document.querySelectorAll('{scope}')].filter(e=>e.offsetParent&&!e.disabled).map(e=>e.innerText.replace(/\\n/g,' ').trim())")
        todo=[t for t in txts if t and t not in seen and not re.search(r'SCRUB|RESET|DELETE|WIPE|ERASE|START OVER|LAUNCH THE EXODUS', t, re.I)]
        if not todo: break
        t=todo[0]; seen.add(t); cur=f'{label}: {t[:40]}'
        await pg.evaluate(f"(()=>{{const e=[...document.querySelectorAll('{scope}')].find(e=>e.offsetParent&&!e.disabled&&e.innerText.replace(/\\n/g,' ').trim()==={json.dumps(t)}); e&&e.click()}})()")
        await pg.wait_for_timeout(250)
        mt=await pg.evaluate("document.getElementById('modal').hidden?'':document.getElementById('modal').innerText.replace(/\\n+/g,' / ').slice(0,100)")
        log.append(f'{cur} {"-> MODAL "+mt if mt else ""}')
        await close_modal()
      return len(seen)
    # base: every building
    await pg.evaluate("__gf.UI.setTab('base')"); await pg.wait_for_timeout(400)
    n=await pg.evaluate("__gf.App.baseRail.items.length")
    for i in range(n):
      await pg.evaluate(f"(()=>{{const A=__gf.App; A.baseSel={i}; __gf.UI.invalidatePanel();}})()"); await pg.wait_for_timeout(300)
      await click_all('#panel button', f'base{i}', 8)
    # every vessel panel, close + map
    ids=await pg.evaluate("__gf.G.S.vessels.map(v=>[v.id,v.name])")
    for vid,name in ids:
      for mode in ['close','map']:
        await pg.evaluate(f"() => {{ const {{G,UI}}=__gf; G.S.active={vid}; UI.setTab('flight'); UI.setCamMode('{mode}'); }}"); await pg.wait_for_timeout(500)
        await click_all('#panel button', f'{name}/{mode}', 12)
        # tap module hits
        hits=await pg.evaluate("(__gf.App.hits||[]).filter(h=>h.type==='module').slice(0,6).map(h=>[h.sx,h.sy])")
        c=await pg.evaluate("(()=>{const r=document.getElementById('cv').getBoundingClientRect(); return [r.left,r.top]})()")
        for h in hits:
          cur=f'{name}/module'; await pg.mouse.click(c[0]+h[0], c[1]+h[1]); await pg.wait_for_timeout(200)
          await click_all('#panel button', f'{name}/module', 6)
    # launch page: every dest x payload card
    await pg.evaluate("__gf.UI.setTab('launch')"); await pg.wait_for_timeout(300)
    dests=await pg.evaluate("[...document.querySelectorAll('#page .pgrid.dests .pcard')].map(e=>e.innerText.split('\\n')[0])")
    for d in dests:
      cur=f'dest {d}'
      await pg.evaluate(f"(()=>{{const e=[...document.querySelectorAll('#page .pgrid.dests .pcard')].find(e=>e.innerText.split('\\n')[0]==={json.dumps(d)}); e&&e.click()}})()"); await pg.wait_for_timeout(200)
      pays=await pg.evaluate("[...document.querySelectorAll('#page .pcard')].filter(e=>!e.closest('.dests')).map(e=>e.innerText.split('\\n')[0])")
      for py in pays:
        cur=f'dest {d} / {py}'
        await pg.evaluate(f"(()=>{{const e=[...document.querySelectorAll('#page .pcard')].filter(e=>!e.closest('.dests')).find(e=>e.innerText.split('\\n')[0]==={json.dumps(py)}); e&&e.click()}})()"); await pg.wait_for_timeout(150)
        info=await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#page button')].filter(e=>/ROLL OUT/.test(e.innerText)&&e.className.includes('big')).pop(); const lc=document.querySelector('#page .lcost'); return [b?!b.disabled:null, (lc||{}).innerText||'']})()")
        log.append(f'{cur} rollout={info[0]} {info[1][:80]!r}')
    # missions tab + tech tab
    for t in ['goals','tech']:
      await pg.evaluate(f"__gf.UI.setTab('{t}')"); await pg.wait_for_timeout(300)
      await click_all('#page button', t, 15)
    # menu
    await pg.evaluate("document.getElementById('btn-menu').click()"); await pg.wait_for_timeout(300)
    log.append('menu: '+await pg.evaluate("document.getElementById('modal').innerText.replace(/\\n+/g,' / ').slice(0,300)"))
    open('/tmp/gf-test/sweepbtn.txt','w').write('\n'.join(log)+'\nERRS\n'+'\n'.join(errs)); print(len(log), 'actions'); print('\n'.join(errs[:10]))
    await b.close()
asyncio.run(main())
