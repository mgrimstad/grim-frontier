# Grim Frontier test: the update-safety bot. Every release changes the rules a little, and a player's save has to come
# through it: station crew counted a new way, power use added, a new cost. A rule change that quietly takes something
# away from a player's existing game (crew, income, colonists, Ark progress) feels like a bug. This bot loads each
# player save in the last release (or any git ref) and in the working copy, plays the same few minutes in both, and
# compares what the player has and earns:
#   * DROP     something the player has or earns is down more than 10% after the update
#   * GONE     a craft, colony or module there before is missing after
# Output: upgrade.json in /tmp/gf-test/upgrade. Usage: python3 tools/test/upgrade.py [--ref REF]   (default: HEAD, the last release)
import asyncio, os, sys, json, subprocess, shutil, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botkit import *
OUT = '/tmp/gf-test/upgrade'; OLD = '/tmp/gf-old'; PORT = 8766
REF = sys.argv[sys.argv.index('--ref') + 1] if '--ref' in sys.argv else 'HEAD'
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))

SNAP = """() => { const {G, St} = __gf, S = G.S, out = { res: {}, crafts: {}, mods: {}, pop: {} };
  for (const [k, v] of Object.entries(S.res || {})) if (typeof v === 'number') out.res[k] = v;
  for (const v of S.vessels) { if (v.gone) continue; out.crafts[v.id] = v.name;
    const m = (v.station && v.station.modules) || (v.base && v.base.modules); if (m) out.mods[v.name] = m.length;
    const p = (v.station && v.station.pop) ?? (v.base && v.base.pop); if (typeof p === 'number') out.pop[v.name] = p; }
  try { if (St.stationCrew && St.homeStation) { const h = St.homeStation(); if (h) out.crew = St.stationCrew(h.station.modules, h.station.pop).have; } } catch (e) {}
  try { if (S.ark) out.ark = JSON.parse(JSON.stringify({ built: S.ark.built, sleepers: S.ark.sleepers })); } catch (e) {}
  out.version = (document.querySelector('#ver') || {}).textContent || '';
  return out; }"""

def serve_old():
  if os.path.exists(OLD): subprocess.run(['git', '-C', REPO, 'worktree', 'remove', '--force', OLD], capture_output=True); shutil.rmtree(OLD, ignore_errors=True)
  subprocess.run(['git', '-C', REPO, 'worktree', 'add', '--detach', OLD, REF], check=True, capture_output=True)
  pr = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=OLD, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
  time.sleep(1.2); return pr

async def play(b, save, url):
  ctx, pg, errs = await open_save(b, save, url=url, tag='upgrade')
  await pg.evaluate("() => window.__step(30, 1000/30)"); a = await pg.evaluate(SNAP)
  await pg.evaluate("() => { __gf.UI.setTab('base'); __gf.G.S.autoWarp = false; }")
  for _ in range(20): await pg.evaluate("() => window.__step(90, 1000/30)")     # (a minute of play at normal speed)
  z = await pg.evaluate(SNAP); await ctx.close(); return a, z, errs

def compare(nm, old, new, run, report):
  (oa, oz), (na, nz) = old, new
  def flag(chk, msg): run.find('med' if chk == 'DROP' else 'high', f'{nm}: {chk} {msg}'); report.append(dict(save=nm, check=chk, msg=msg))
  for cid, cname in oa['crafts'].items():
    if cid not in na['crafts']: flag('GONE', f'{cname} is missing after the update')
  for k in ('mods', 'pop'):
    for name, v in oa[k].items():
      w = na[k].get(name)
      if w is not None and v > 0 and w < v * 0.9: flag('DROP', f'{name} {k}: {v:.0f} → {w:.0f} on load')
  if oa.get('crew') and na.get('crew') is not None and na['crew'] < oa['crew'] * 0.9: flag('DROP', f"station crew {oa['crew']:.0f} → {na['crew']:.0f}")
  for r in set(oz['res']) & set(nz['res']):     # earnings over the same minute
    eo, en = oz['res'][r] - oa['res'][r], nz['res'][r] - na['res'][r]
    if eo > 1 and en < eo * 0.9: flag('DROP', f'{r} earned in a minute: {eo:.0f} → {en:.0f} ({en / eo - 1:.0%})')

async def main():
  os.makedirs(OUT, exist_ok=True); run = Run('upgrade'); report = []
  pr = serve_old()
  try:
    async with async_playwright() as p:
      b = await browser_launch(p)
      for save in player_saves(3, late=True):
        nm = os.path.basename(save)
        o = await play(b, save, f'http://localhost:{PORT}/'); n = await play(b, save, URL)
        print(f"  {nm}: {o[0]['version'] or REF} → {n[0]['version'] or 'working copy'}  crafts {len(o[0]['crafts'])} → {len(n[0]['crafts'])}", flush=True)
        earned = {r: round(n[1]['res'][r] - n[0]['res'][r]) for r in n[0]['res'] if r in n[1]['res'] and n[1]['res'][r] != n[0]['res'][r]}
        print(f"    earned in the minute (new): {earned}", flush=True)
        compare(nm, o[:2], n[:2], run, report)
        for e in n[2][:2]: run.find('high', f'{nm}: page error after the update: {e}')
      await b.close()
  finally:
    os.killpg(pr.pid, 15); subprocess.run(['git', '-C', REPO, 'worktree', 'remove', '--force', OLD], capture_output=True)
  t = Run('upgrade-self'); rep = []
  A = {'crafts': {'a': 'A'}, 'mods': {'A': 10}, 'pop': {}, 'res': {'metal': 0}}; Z = {'crafts': {}, 'mods': {}, 'pop': {}, 'res': {'metal': 100}}
  compare('self', (A, Z), ({'crafts': {}, 'mods': {}, 'pop': {}, 'res': {'metal': 0}}, {'crafts': {}, 'mods': {}, 'pop': {}, 'res': {'metal': 50}}), t, rep)
  if len(rep) != 2: run.find('high', f'self test: caught {len(rep)} of 2 planted losses')
  json.dump(report, open(os.path.join(OUT, 'upgrade.json'), 'w'), indent=1)
  finish(run, 'UPGRADE', f'{len(report)} losses after the update ({REF} → working copy)')
if __name__ == '__main__': asyncio.run(main())
