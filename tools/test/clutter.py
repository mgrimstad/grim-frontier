# Grim Frontier test: the clutter bot. Many reports have said the same thing: too much text. Cards that repeat what the
# screen already shows, tips that run to a paragraph, the same toast every few minutes ("pad is free", wreck notices).
# This bot reads every panel, page and sheet in the player saves and counts:
#   * WORDY    a panel over 160 words, a page over 450, a sheet over 300
#   * LONGTIP  a tip over 40 words
#   * REPEAT   the same line twice on one screen
# and plays a few game hours on, catching toasts:
#   * SPAM     the same toast (numbers aside) more than 6 times in a game hour
# Output: clutter.json and the wordiest screens in /tmp/gf-test/clutter. Usage: python3 tools/test/clutter.py
import asyncio, os, sys, json, re
from collections import Counter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botkit import *
OUT = '/tmp/gf-test/clutter'
BUDGET = {'panel': 160, 'page': 450, 'modal': 300}
words = lambda s: len(re.findall(r'[A-Za-z]{2,}', s))

def judge(where, area, tx, run, report, budget=BUDGET):
  n = sum(words(l) for l in tx['lines']); out = []
  if n > budget[area]: out.append(('WORDY', f'{n} words (budget {budget[area]})'))
  for t in tx['tips']:
    if words(t) > 40: out.append(('LONGTIP', f'{words(t)} words: "{t[:90]}…"'))
  c = Counter(l for l in tx['lines'] if words(l) >= 4)
  for l, k in c.items():
    if k > 1: out.append(('REPEAT', f'{k}× "{l[:90]}"'))
  for chk, msg in out:
    run.find('med' if chk != 'REPEAT' else 'low', f'{where}: {chk} {msg}'); report.append(dict(where=where, check=chk, msg=msg))
  return n, out

async def main():
  os.makedirs(OUT, exist_ok=True); run = Run('clutter'); report = []; tally = []
  async with async_playwright() as p:
    b = await browser_launch(p)
    for save in player_saves(2, late=True):
      ctx, pg, errs = await open_save(b, save, tag='clutter'); nm = os.path.basename(save)
      await pg.evaluate("() => window.__step(120, 1000 / 30)")
      async for st, tx in crawl(pg):
        n, out = judge(f"{nm}: {st['name']}", st['area'], tx, run, report); tally.append((n, f"{nm}: {st['name']}"))
        if any(c == 'WORDY' for c, _ in out): await pg.screenshot(path=os.path.join(OUT, safe(nm + ' ' + st['name']) + '.png'))
      # toasts over a few game hours (auto warp on, as a player waiting would have it)
      await pg.evaluate(CLOSE_MODAL)
      await pg.evaluate("""() => { window.__toasts = []; const t = document.getElementById('toast');
        new MutationObserver(() => { if (t.textContent) window.__toasts.push({ m: t.textContent, ut: __gf.G.S.ut }); }).observe(t, { childList: true, characterData: true, subtree: true });
        __gf.UI.setTab('base'); __gf.G.S.autoWarp = true; }""")
      ut0 = await pg.evaluate("__gf.G.S.ut"); FR = 40 * 150
      for _ in range(40): await pg.evaluate("() => window.__step(150, 1000 / 30)")
      toasts, ut1 = await pg.evaluate("[window.__toasts, __gf.G.S.ut]")
      hours = max(1e-3, (ut1 - ut0) / 3600); mins = FR / 30 / 60
      pat = Counter(re.sub(r'[\d,.]+', '#', t['m']) for t in toasts)
      for m, k in pat.items():
        # (too often for a player watching: more than one a minute of real time, or six a game hour)
        if k >= 4 and (k / mins > 1 or k / hours > 6): run.find('med', f'{nm}: SPAM {k}× in {mins:.0f} min ({hours:.1f} game h): "{m[:90]}"'); report.append(dict(where=nm, check='SPAM', msg=f'{k}× in {mins:.0f} min: {m}'))
      print(f'  {nm}: {len(toasts)} toasts in {mins:.0f} min ({hours:.1f} game hours), {len(pat)} kinds: ' + '; '.join(f'{k}× {m[:40]}' for m, k in pat.most_common(4)), flush=True)
      if errs: run.find('high', f'{nm}: page errors', errs=errs[:3])
      await ctx.close()
    await b.close()
  tally.sort(reverse=True)
  print('  wordiest:', '; '.join(f'{w} {n}' for n, w in tally[:6]))
  json.dump(dict(report=report, wordiest=tally[:20]), open(os.path.join(OUT, 'clutter.json'), 'w'), indent=1)
  finish(run, 'CLUTTER', f"{len(report)} problems ({len([r for r in report if r['check'] in ('WORDY', 'SPAM')])} wordy or spammy) on {len(tally)} screens")
if __name__ == '__main__': asyncio.run(main())
