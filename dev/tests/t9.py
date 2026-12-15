# interface (9)
import asyncio, sys, json, re
sys.path.insert(0,'/tmp/gft'); from h import *
BAD=re.compile(r'\bNaN\b|undefined|\[object|\bnull\b|\bInfinity\b|-0\b(?!\.)|\$\{')
GRAB="(()=>['top','goalbar','panel','page','modal','hud','toast'].map(id=>{const e=document.getElementById(id); return e&&!e.hidden&&e.offsetParent!==null||id==='modal'&&e&&!e.hidden ? e.innerText : ''}).join('\\n'))()"
async def main():
  run=Run('t9'); texts={}
  async with async_playwright() as p:
    b=await browser_launch(p)
    for preset in ['fresh','late']:
      ctx,pg=await page(b, run)
      if preset=='late': await late(pg)
      else: await dismiss(pg)
      async def grab(where):
        t=await ev(pg, GRAB); texts[f'{preset}:{where}']=t
        for line in t.split('\n'):
          if BAD.search(line): run.find('ui', f'bad text on {preset}:{where}: {line.strip()[:120]}')
      for t in ['base','launch','flight','tech','goals']:
        await ev(pg, f"()=>__gf.UI.setTab('{t}')"); await pg.wait_for_timeout(250); await grab(t)
      # base buildings
      await ev(pg, "()=>__gf.UI.setTab('base')"); await pg.wait_for_timeout(300)
      rail=await ev(pg, "(()=>{const r=__gf.App.baseRail, c=document.getElementById('cv').getBoundingClientRect(); return r?{y:r.y, top:c.top, items:r.items.map(i=>Math.round(i.x))}:null})()")
      for i,x in enumerate(rail['items'] if rail else []):
        await pg.mouse.click(x, rail['top']+rail['y']); await pg.wait_for_timeout(250); await grab(f'base#{i}')
      # vessels + modules
      names=await ev(pg, "__gf.G.S.vessels.map(v=>v.id)")
      for vid in names:
        for mode in ['close','map']:
          await ev(pg, f"() => {{ const {{G,UI}}=__gf; G.S.active={vid}; UI.setTab('flight'); UI.setCamMode('{mode}'); UI.invalidatePanel(); }}"); await pg.wait_for_timeout(400); await grab(f'v{vid}/{mode}')
        hits=await ev(pg, "(__gf.App.hits||[]).filter(h=>h.type==='module').slice(0,8).map(h=>[h.sx,h.sy])")
        c=await ev(pg, "(()=>{const r=document.getElementById('cv').getBoundingClientRect(); return [r.left,r.top]})()")
        for h in hits: await pg.mouse.click(c[0]+h[0], c[1]+h[1]); await pg.wait_for_timeout(200); await grab(f'v{vid}/module')
      # fleet, menu, help
      await ev(pg, "()=>__gf.UI.setTab('flight')"); await pg.wait_for_timeout(200)
      await ev(pg, "document.getElementById('fleetbtn').click()"); await pg.wait_for_timeout(300); await grab('fleet')
      await ev(pg, "(()=>{const c=[...document.querySelectorAll('.fleet .chip')][1]; c&&c.click()})()"); await pg.wait_for_timeout(200); await grab('fleet-all')
      await ev(pg, "document.getElementById('modal').hidden=true"); await ev(pg, "document.getElementById('btn-menu').click()"); await pg.wait_for_timeout(300); await grab('menu')
      for bt in await ev(pg, "[...document.querySelectorAll('#modal button')].filter(e=>e.offsetParent).map(e=>e.innerText)"):
        if re.search(r'reset|delete|erase|start over', bt, re.I): continue
        await ev(pg, "document.getElementById('modal').hidden=true"); await ev(pg, "document.getElementById('btn-menu').click()"); await pg.wait_for_timeout(200)
        await ev(pg, f"(()=>{{const e=[...document.querySelectorAll('#modal button')].find(e=>e.innerText==={json.dumps(bt)}); e&&e.click()}})()"); await pg.wait_for_timeout(300); await grab('menu>'+bt[:15])
        closable=await ev(pg, "document.getElementById('modal').hidden || [...document.querySelectorAll('#modal button')].some(e=>e.offsetParent)")
        if not closable: run.find('ui', f'menu "{bt}" opens a modal with no button to close it')
      await ev(pg, "document.getElementById('modal').hidden=true")
      # launch page: every destination and payload
      await ev(pg, "()=>__gf.UI.setTab('launch')"); await pg.wait_for_timeout(250)
      for d in await ev(pg, "[...document.querySelectorAll('#page .pgrid.dests .pcard')].map(e=>e.innerText.split('\\n')[0])"):
        await ev(pg, f"(()=>{{const e=[...document.querySelectorAll('#page .pgrid.dests .pcard')].find(e=>e.innerText.split('\\n')[0]==={json.dumps(d)}); e&&e.click()}})()"); await pg.wait_for_timeout(120); await grab('launch:'+d)
      # double taps on purchases: charged once, one level up
      if preset=='late':
        await ev(pg, "()=>{ const S=__gf.G.S; S.dev=false; S.res.metal=__gf.G.R.metalCap; __gf.UI.setTab('base'); }"); await pg.wait_for_timeout(300)
        for i,x in enumerate(rail['items'][:6]):
          await pg.mouse.click(x, rail['top']+rail['y']); await pg.wait_for_timeout(250)
          before=await ev(pg, "(()=>{const S=__gf.G.S; return [S.res.metal, JSON.stringify(S.plots), S.pad, S.hangar, S.obs]})()")
          clicked=await ev(pg, "(()=>{const b=[...document.querySelectorAll('#panel button')].find(e=>e.offsetParent&&!e.disabled&&/UPGRADE|BUILD/.test(e.innerText)); if(!b) return false; b.click(); b.click(); return b.innerText.replace(/\\n/g,' ')})()")
          if not clicked: continue
          await pg.wait_for_timeout(200)
          after=await ev(pg, "(()=>{const S=__gf.G.S; return [S.res.metal, JSON.stringify(S.plots), S.pad, S.hangar, S.obs]})()")
          pb, pa = json.loads(before[1]), json.loads(after[1])
          lv=lambda P: sum((x or {}).get('l',0) for x in P)
          ups=(lv(pa)-lv(pb))+(after[2]-before[2])+(after[3]-before[3])+(after[4]-before[4])+ (sum(1 for x in pa if x)-sum(1 for x in pb if x))
          run.note(f'double tap {clicked}: levels +{ups}, metal {round(before[0])}->{round(after[0])}')
          if ups>1: run.find('ui', f'double tap on "{clicked}" bought twice')
      await ctx.close()
    # spelling
    from spellchecker import SpellChecker
    sp=SpellChecker(); words={}
    for k,t in texts.items():
      for w in re.findall(r"[A-Za-z][a-z']{3,}", t):
        wl=w.lower().strip("'")
        if wl.endswith("'s"): wl=wl[:-2]
        words.setdefault(wl, k)
    unknown=sorted(sp.unknown(list(words)))
    json.dump({'unknown':unknown, 'where':{w:words[w] for w in unknown}}, open('/tmp/gft/out/spell.json','w'), indent=1)
    run.note(f'{len(words)} distinct words, {len(unknown)} unknown to the dictionary')
    json.dump(texts, open('/tmp/gft/out/texts.json','w'), indent=1)
    save_report(run); await b.close()
asyncio.run(main())
