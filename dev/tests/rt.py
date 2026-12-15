import asyncio, sys, json
sys.path.insert(0,'/tmp/gft'); from h import *
async def main():
  run=Run('rt')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx,pg=await page(b, run); await late(pg)
    key='grimFrontier.save.v3-sandbox'
    raw1=await ev(pg, f"(__gf.St.save(), localStorage.getItem({json.dumps(key)}))")
    await pg.reload(); await pg.wait_for_timeout(1200); await dismiss(pg)
    raw2=await ev(pg, f"(__gf.St.save(), localStorage.getItem({json.dumps(key)}))")
    a,c=json.loads(raw1)['vessels'],json.loads(raw2)['vessels']
    for x,y in zip(a,c):
      for k in set(x)|set(y):
        if json.dumps(x.get(k),sort_keys=True)!=json.dumps(y.get(k),sort_keys=True): print(x['name'], k, str(x.get(k))[:120], '->', str(y.get(k))[:120])
    await b.close()
asyncio.run(main())
