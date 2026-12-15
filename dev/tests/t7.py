# economy (7)
import asyncio, sys, json
sys.path.insert(0,'/tmp/gft'); from h import *
async def main():
  run=Run('t7')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx,pg=await page(b, run, det=True); await late(pg)
    # upgrades never make output worse, costs only go up
    r=await ev(pg, """async () => { const D=await import('/js/data.js'); const St=__gf.St; const out=[];
      for (const t of ['mine','fuel','solar','wind','track','salvage','store']) { let prev=null, pc=0;
        for (let L=1; L<=45; L++) { const s=D.bstats(t,L), c=St.upgradeCost(t,L).metal; const v=Object.entries(s).filter(([k])=>k!=='power').map(([k,x])=>x);
          if (prev) v.forEach((x,i)=>{ if (x < prev[i]-1e-9) out.push(`${t} L${L} output drops`); });
          if (c < pc) out.push(`${t} L${L} upgrade cheaper than L${L-1}`); prev=v; pc=c; } }
      // storage can always pay for its own next level (one yard, no tech)
      for (let L=1; L<=60; L++) { const cap=(D.BASE_CAP.metal + D.bstats('store',L).metalCap), c=St.upgradeCost('store',L).metal; if (c>cap) { out.push(`store L${L}: next level costs ${Math.round(c)} but storage holds ${Math.round(cap)}`); break; } }
      return out; }""")
    for x in r: run.find('economy', x)
    # offline equals online: 1 hour in one go vs 3600 one-second ticks
    r=await ev(pg, """() => { const {G,St}=__gf; G.S.dev=false; for (const k in G.S.res) G.S.res[k]=Math.min(G.S.res[k], 10); St.recalc();
      const snap=JSON.stringify(G.S); St.econTick(3600); const a={...G.S.res};
      Object.assign(G.S, JSON.parse(snap)); St.recalc(); for (let i=0;i<3600;i++) St.econTick(1); const b={...G.S.res};
      Object.assign(G.S, JSON.parse(snap)); St.recalc(); return [a,b]; }""")
    for k in r[0]:
      a,c=r[0][k],r[1][k]
      if abs(a-c) > max(1e-6, 0.01*max(abs(a),abs(c))): run.find('economy', f'offline vs online differ for {k}', offline=a, online=c)
    run.note(f'offline 1h {r[0]} vs online {r[1]}')
    # resources stay sane while the game runs a long while with purchases going on
    await ev(pg, "() => { const S=__gf.G.S; S.dev=false; S.autoWarp=true; __gf.St.recalc(); }")
    bad=[]
    for i in range(80):
      await ev(pg, "window.__step(10, 100)")
      if i%10==0: await ev(pg, "() => { const S=__gf.G.S; S.ut += 3600; }")
      r=await ev(pg, "(()=>{ const S=__gf.G.S, R=__gf.G.R; const o=[]; for (const [k,v] of Object.entries(S.res)) { if (!isFinite(v)) o.push(k+' not finite'); else if (v < -1e-6) o.push(k+' negative '+v); } if (S.res.metal > R.metalCap*1.0001+1) o.push('metal over cap '+S.res.metal+' > '+R.metalCap); if (S.res.fuel > R.fuelCap*1.0001+0.1) o.push('fuel over cap'); for (const b of __gf.St.bases()) { const y=b.base.yard||{}; for (const [k,v] of Object.entries(y)) if (!isFinite(v)||v<-1e-6) o.push('yard '+k+' '+v); } return o; })()")
      bad+=r
    if bad: run.find('economy','invalid resource values during play', sample=bad[:6])
    # freighter run: cargo leaving the colony = cargo arriving + cargo riding back
    r=await ev(pg, """() => { const {G,St}=__gf; G.S.dev=false; const b=St.worldBase('selene'); const y=St.yard(b); y.metal=500; y.he3=5; y.fuel=50; G.S.res.fuel=500;
      const f=G.S.freighters.find(f=>f.world==='selene'); if (f.t1) return 'busy'; const m0=G.S.res.metal, y0=y.metal, h0=G.S.res.he3; const now=Date.now(); const ok=St.startRun(f, now); if(!ok) return 'cannot start: '+St.runBlock(f);
      const cargo={...f.cargo}; St.tickFreight(f.t1+10, ()=>{}); return {cargo, metalGain:G.S.res.metal-m0, yardBack:St.yard(b).metal-(y0-cargo.metal), he3Gain:G.S.res.he3-h0}; }""")
    run.note(f'freighter run: {r}')
    if isinstance(r,dict):
      lost=r['cargo']['metal']-r['metalGain']-r['yardBack']
      if abs(lost)>1: run.find('economy', f'freighter metal not conserved: {lost:.1f} lost', detail=r)
    save_report(run); await b.close()
asyncio.run(main())
