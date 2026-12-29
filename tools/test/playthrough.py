# Grim Frontier test: full playthrough. The playtime simulator (dev/tests/playtime.js) plays the real economy from a
# fresh start to Exodus on a daily schedule (casual, regular and hooked players), then the finished game is opened in
# the real UI. Fails when a profile never launches the Ark (a dead end or softlock), when progress stalls (no goal,
# research or Ark progress for too many game days), or on any error. It also compares how many game days each player
# takes with tools/test/playthrough_base.json and flags a change of more than 25% (a balance change: intended or not?).
# It takes a few seconds, so it's in the quick set.
# Usage: python3 tools/test/playthrough.py [--accept] [profile ...]   env DAYS (default 240) caps the game days,
#        SEEDS (default 1) the runs per profile (the simulator is deterministic, so more seeds only help after it gains randomness). --accept writes the current pacing as the new baseline.
import asyncio, os, sys, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
ROOT = os.environ.get('GF_ROOT') or os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PROF = {
  'casual':  dict(firstDay=[[19, 35]], sessions=[[8, 6], [12.5, 8], [21, 12]], stall=4),
  'regular': dict(firstDay=[[18, 50], [21.5, 20]], sessions=[[7.5, 8], [10.5, 6], [12.5, 12], [18, 10], [21.5, 20]], stall=3),
  'hooked':  dict(firstDay=[[16, 60], [20, 60]], sessions=[[7, 10], [9, 8], [11, 8], [12.5, 15], [15, 8], [17.5, 10], [20, 30], [22.5, 15]], stall=3),
  # a regular player who never moves crew onto the docks (the game's default: only crew the labs don't need)
  'hands-off': dict(firstDay=[[18, 50], [21.5, 20]], sessions=[[7.5, 8], [10.5, 6], [12.5, 12], [18, 10], [21.5, 20]], defaultCrew=True, stall=4),
}
PROGRESS = ('goal ', 'research ', 'build ', 'upgrade ', 'ARK ', 'colony ', 'survey ', 'EXODUS')

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'playthrough_base.json')
async def main():
  accept = '--accept' in sys.argv; names = [a for a in sys.argv[1:] if not a.startswith('--')] or list(PROF)
  days = int(os.environ.get('DAYS', '240')); seeds = int(os.environ.get('SEEDS', '1')); summary = []
  base = json.load(open(BASE)) if os.path.exists(BASE) else {}
  async with async_playwright() as p:
    b = await browser_launch(p)
    for nm in names:
     for seed in range(1, seeds + 1):
      run = Run(f'play_{nm}_{seed}')
      ctx, pg = await page(b, run, det=True); await dismiss(pg)
      await pg.add_script_tag(path=os.path.join(ROOT, 'dev/tests/playtime.js'))
      await ev(pg, f"() => window.__seed({seed * 777})")
      pr = {k: v for k, v in PROF[nm].items() if k != 'stall'}; pr['maxDays'] = days; pr['seed'] = seed
      t0 = time.time(); r = await pg.evaluate("(p) => window.__playtime(p)", pr)
      if os.environ.get('PLAYDUMP'): json.dump(r['log'], open(f"/tmp/gf-test/playlog_{nm}_{os.environ['PLAYDUMP']}.json", 'w'))
      # where progress stalled: the longest stretch of game days with no progress note
      marks = [0.0] + [x['d'] for x in r['log'] if x['s'].startswith(PROGRESS)] + [r['days']]
      gaps = [(marks[i + 1] - marks[i], marks[i]) for i in range(len(marks) - 1)]; gap, at = max(gaps)
      if not r['departed']: run.find('high', f"never launched the Ark in {days} game days", goal=r['goal'], last=[x['s'] for x in r['log'][-4:]])
      if gap > PROF[nm]['stall']: run.find('med', f"no progress for {gap:.1f} game days from day {at:.1f}", next=[x['s'] for x in r['log'] if x['d'] >= at][:3])
      # launch prices: the big rockets should never cost only seconds of the metal income at the time
      for rk, pr2 in (r.get('prices') or {}).items():
        if rk in ('voyager', 'colossus', 'workhorse') and pr2['mins'] < (0.5 if rk != 'workhorse' else 0.15):
          run.find('med', f"{rk} launch cost only {pr2['mins'] * 60:.0f} s of metal income ({pr2['metal']} metal at {pr2['perMin']}/min, day {pr2['day']})")
      fr = r.get('freight') or {}
      if fr.get('runs') and fr.get('days', 0) > 0.5:
        per = fr['runs'] / fr['days'] / max(1, fr['n']); avg = fr['metal'] / fr['runs']
        run.note(f"freighters: {fr['runs']} runs in {fr['days']} days, {per:.1f} a day each, {avg:.0f} metal a run on average")
        # (flying often with full holds is a big economy at work; flying often half empty is the waste)
        if per > 20 and avg < 0.5 * fr.get('hold', 1e9): run.find('med', f"each freighter flies {per:.0f} runs a game day with part loads ({avg:.0f} metal a run of a {fr['hold']:.0f} hold)")
      run.note('cheapest launches (minutes of metal income): ' + ', '.join(f"{k} {v['mins']}" for k, v in sorted((r.get('prices') or {}).items())))
      # open the finished game in the real UI: every tab and the Ark, a few seconds each
      await ev(pg, "() => { __gf.St.recalc(); __gf.St.save(); }")
      for tab in ['base', 'research', 'flight']:
        await ev(pg, f"() => {{ try {{ __gf.UI.setTab('{tab}') }} catch (e) {{}} }}"); await step(pg, 30)
      ark = await ev(pg, "(() => { const a = __gf.St.arkVessel && __gf.St.arkVessel(); if (a) { __gf.G.S.active = a.id; __gf.UI.setTab('flight'); } return !!a })()")
      if ark: await step(pg, 60)
      was = base.get(f'{nm}_{seed}')
      if was and not accept and r['departed'] and abs(r['days'] - was) > 0.25 * was: run.find('med', f"pacing changed: Exodus on day {r['days']} (baseline {was})")
      line = dict(profile=nm, seed=seed, departed=r['departed'], days=r['days'], activeMin=r['activeMin'], sessions=r['sessions'], launches=r['launches'],
                  goal=r['goal'], stall=round(gap, 1), wall=round(time.time() - t0))
      run.note(json.dumps(line)); summary.append(line)
      await ctx.close(); save_report(run)
    await b.close()
  if accept or not base:
    base.update({f"{x['profile']}_{x['seed']}": x['days'] for x in summary if x['departed']}); json.dump(base, open(BASE, 'w'), indent=1); print('baseline saved')
  print('PLAYTHROUGH', json.dumps(summary), flush=True)
if __name__ == "__main__": asyncio.run(main())
