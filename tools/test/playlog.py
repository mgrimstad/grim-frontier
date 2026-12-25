# Grim Frontier test: playlog.py. The play log: Sol and Vesper record taps, tabs, actions and snapshots on the phone,
# and Menu > Send play log hands them over as one text file (downloaded here: headless Chrome has no share sheet).
# Fails when the file is missing, has no session/snapshot/action entries, or on any error.
import os, asyncio, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
async def sendlog(pg, run, sys_):
  async with pg.expect_download(timeout=20000) as dl:
    await ev(pg, "()=>{(document.querySelector('#btn-menu')||[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Menu')).click()}"); await step(pg, 5)
    await ev(pg, "()=>[...document.querySelectorAll('#modal-btns .btn')].find(b=>/Send play log/i.test(b.textContent)).click()")
  d = await dl.value; path = await d.path(); lines = open(path).read().splitlines()
  head = json.loads(lines[0]); es = [json.loads(l) for l in lines[1:]]
  kinds = {}
  for e in es: kinds[e['kind']] = kinds.get(e['kind'], 0) + 1
  run.note(f"{sys_}: {d.suggested_filename} · {len(es)} entries · {kinds} · head v{head['v']}")
  sn = next((e for e in es if e['kind'] == 'snap'), None)
  if sn: run.note(f"{sys_} snapshot: {sn['msg']} · {json.dumps(sn.get('d'))[:400]}")
  if sn and ('failed' in sn['msg'] or not sn.get('d')): run.find('high', f'{sys_}: snapshot failed', msg=sn['msg'])
  for k in ['session', 'snap', 'tap']:
    if not kinds.get(k): run.find('high', f'{sys_}: no {k} entries in the play log')
  return es
async def main():
  run = Run('playlog')
  async with async_playwright() as p:
    b = await browser_launch(p)
    ctx, pg = await page(b, run, det=False); await dismiss(pg)
    for t in ['launch', 'base', 'research', 'flight']:
      await ev(pg, f"()=>document.querySelector('[data-tab={t}]')&&document.querySelector('[data-tab={t}]').click()"); await pg.wait_for_timeout(400)
    await pg.wait_for_timeout(4500)                      # (the session-start snapshot)
    es = await sendlog(pg, run, 'sol')
    if not any(e['kind'] == 'tab' for e in es): run.find('med', 'sol: tab changes not logged')
    # a second send has only what is new
    await pg.wait_for_timeout(2500)
    async with pg.expect_download(timeout=20000) as dl:
      await ev(pg, "()=>{(document.querySelector('#btn-menu')||[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Menu')).click()}"); await step(pg, 5)
      await ev(pg, "()=>[...document.querySelectorAll('#modal-btns .btn')].find(b=>/Send play log/i.test(b.textContent)).click()")
    n2 = len(open(await (await dl.value).path()).read().splitlines()) - 1
    run.note(f'second send: {n2} entries'); 
    if n2 >= len(es): run.find('med', 'second send repeated the whole log')
    # Vesper: jump there and send from its menu (entries carry sys: vesper)
    await ev(pg, "async () => { const m = await import('/js/vesper/go.js'); m.goVesper('worlds', {launches: 120}); }")
    await pg.reload(); await pg.wait_for_function('window.__vf', timeout=60000); await pg.wait_for_timeout(1500)
    await ev(pg, "() => { const m = document.getElementById('modal'); if (!m.hidden && !m.dataset.sticky) m.hidden = true; }")
    for t in ['tech', 'base', 'fleet']:
      await ev(pg, f"async () => {{ const u = await import('/js/vesper/vui.js'); try {{ u.setTab('{t}'); }} catch (e) {{}} }}"); await pg.wait_for_timeout(300)
    await ev(pg, "()=>document.querySelector('[data-tab]') && document.querySelector('[data-tab]').click()")
    await pg.wait_for_timeout(4500)
    es2 = await sendlog(pg, run, 'vesper')
    vs = [e for e in es2 if e.get('sys') == 'vesper']
    if not vs: run.find('high', 'vesper: no entries marked vesper')
    if not any(e['kind'] == 'snap' and e.get('d') and 'stage' in e['d'] for e in vs): run.find('high', 'vesper: no Vesper snapshot')
    await b.close()
  save_report(run); print(f"== playlog: {len(run.findings)} findings, {len(run.errs)} errs", run.errs[:3])
asyncio.run(main())
