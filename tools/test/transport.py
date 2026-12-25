# Grim Frontier test: transport.py. Colonist Transports: the Launch tab offers one to a colony with spare room (and
# blocks it, with a reason, when there is none), the colony panel's Send settlers button opens it, and one that lands
# (Selene, on the surface) or berths (Jovus, an orbital base) moves its settlers in. Also that every payload has a rocket
# for every place it is offered for. Fails on a wrong count or any error.
import os, asyncio, sys, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
from t6 import rollout, GO
POP = "(w)=>{const b=__gf.St.worldBase(w); return b?{pop:Math.floor(b.base.pop),cap:__gf.St.colonyCap(b),sent:b.base.sent||0}:null}"
CARD = "()=>{const c=[...document.querySelectorAll('.pcard')].find(e=>/Colonist Transport/.test(e.textContent)); return c?{t:c.textContent,locked:c.classList.contains('locked')}:null}"
async def fly(pg, run, dest, w):
  before = await ev(pg, POP, w)
  # half empty, so a whole transport fits
  await ev(pg, f"()=>{{const b=__gf.St.worldBase('{w}'); b.base.pop=Math.max(2,__gf.St.colonyCap(b)-__gf.St.transportSeats('{w}')-5);}}")
  start = await ev(pg, POP, w); seats = await ev(pg, f"()=>__gf.St.transportSeats('{w}')")
  await ev(pg, f"()=>{{__gf.G.S.pick={{dest:'{dest}',payload:'transport'}}; __gf.UI.setTab('launch');}}"); await step(pg, 2)
  card = await ev(pg, CARD); bill = await ev(pg, f"()=>{{const rk=__gf.St.rocketFor('transport','{dest}'); return __gf.St.launchBill(rk,'transport','{dest}').metal}}")
  await pg.screenshot(path=f'/tmp/gf-test/tr_launch_{w}.png')
  if not card or card['locked']: run.find('high', f'{w}: transport card missing or locked', card=card)
  ok = await rollout(pg, dest, 'transport'); await ev(pg, GO)
  vid = await ev(pg, "__gf.St.active().id")
  t1 = time.time(); landed = None
  while time.time() - t1 < 400:
    await ev(pg, "window.__step(3, 100)")
    for gid in await ev(pg, "__gf.G.S.vessels.filter(v=>v.mission&&v.mission.gate).map(v=>v.id)"):
      await ev(pg, f"(()=>{{__gf.G.S.active={gid};}})()"); await ev(pg, GO)
    v = await ev(pg, f"()=>{{const v=__gf.St.byId({vid}); return v?[v.mission&&v.mission.step, v.mode, (v.parts||[]).some(p=>p.id==='transport')]:null}}")
    now = await ev(pg, POP, w)
    if now['pop'] > start['pop'] + 0.5: landed = now; break
  toasts = await ev(pg, "()=>[...document.querySelectorAll('.toast')].map(e=>e.textContent)")
  run.note(f"{w}: seats {seats}, bill {bill}, pop {start['pop']} -> {landed and landed['pop']} / {start['cap']}, sent {landed and landed['sent']}, toasts {toasts[-2:]}")
  if not landed: run.find('high', f'{w}: settlers never moved in', last=v)
  elif landed['pop'] - start['pop'] < seats - 1: run.find('high', f"{w}: only {landed['pop'] - start['pop']} of {seats} moved in")
  if landed and landed['sent'] != start['sent'] + 1: run.find('med', f'{w}: transport not counted for its price')
  await ev(pg, "window.__step(60, 100)")
async def main():
  run = Run('transport')
  async with async_playwright() as p:
    b = await browser_launch(p)
    ctx, pg = await page(b, run, det=True); await late(pg)
    await ev(pg, "() => { const S=__gf.G.S; S.autoWarp=true; S.pad=4; for (const k in S.res) S.res[k]=Math.max(S.res[k],5e7); }")
    have = await ev(pg, "()=>__gf.St.bases().map(b=>b.body)")
    # every payload can be flown to every place it is offered for (the world Expandable Habitats once weighed more than a
    # Colossus could land, and showed "No rocket can fly this")
    nork = await ev(pg, """async()=>{const d=await import('/js/data.js'); const out=[];
      for (const [id,P] of Object.entries(d.PAYLOADS)) for (const dest of P.dests) if (!__gf.St.rocketFor(id,dest)) out.push(id+' -> '+dest);
      return out}""")
    if nork: run.find('high', 'payloads no rocket can fly', which=nork)
    run.note(f'colonies {have}')
    # a full colony: the card says why it can't go
    await ev(pg, "()=>{const b=__gf.St.worldBase('selene'); b.base.pop=__gf.St.colonyCap(b); __gf.G.S.pick={dest:'selene_surface',payload:'transport'}; __gf.UI.setTab('launch');}"); await step(pg, 2)
    full = await ev(pg, CARD); run.note(f'full colony card: {full}')
    if not full or not full['locked'] or 'room' not in full['t']: run.find('high', 'a full colony does not block the transport', card=full)
    # the colony panel's button
    await ev(pg, "()=>{const b=__gf.St.worldBase('selene'); b.base.pop=5; __gf.G.S.active=b.id; __gf.UI.setTab('flight'); __gf.UI.invalidatePanel && __gf.UI.invalidatePanel();}"); await step(pg, 10)
    btn = await ev(pg, "()=>{const e=[...document.querySelectorAll('button')].find(e=>/Send settlers/i.test(e.textContent)&&e.offsetParent); return e?{t:e.textContent,dis:e.disabled}:null}")
    run.note(f'colony button: {btn}'); await pg.screenshot(path='/tmp/gf-test/tr_panel.png')
    if not btn or btn['dis']: run.find('high', 'no Send settlers button on a colony with room', b=btn)
    else:
      await ev(pg, "()=>[...document.querySelectorAll('button')].find(e=>/Send settlers/i.test(e.textContent)&&e.offsetParent).click()"); await step(pg, 3)
      pk = await ev(pg, "()=>[__gf.App ? __gf.App.tab : null, __gf.G.S.pick]"); run.note(f'after button: {pk}')
    await fly(pg, run, 'selene_surface', 'selene')
    if 'jovus' in have: await fly(pg, run, 'jovus_base', 'jovus')
    else: run.note('no Jovus base in this save: orbital berth not covered')
    await b.close()
  save_report(run); print(f"== transport: {len(run.findings)} findings, {len(run.errs)} errs", run.errs[:3])
asyncio.run(main())
