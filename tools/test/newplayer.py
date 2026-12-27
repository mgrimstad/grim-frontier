# Grim Frontier test: the new-player bot. The other bots start from a grown-up save or drive the game through its
# own functions. This one starts a fresh game and plays it the way a first-time player would: it reads the mission
# bar, taps the buttons that look like the next step (the ones that match the mission's words first, then any main
# button), answers pop-ups, and tries the other tabs when nothing on screen helps. It records how long each mission
# takes and where it got stuck:
#   * STUCK    the same mission for 150 turns (10 minutes) with nothing on screen leading on
#   * SLOW     a mission in the first hour of play taking over 12 minutes of real time
# Output: /tmp/gf-test/newplayer/<n>_<mission>.png where it got stuck, newplayer.json (the missions and their times).
# Usage: python3 tools/test/newplayer.py [--turns N]
import asyncio, os, sys, json, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botkit import *
OUT = '/tmp/gf-test/newplayer'
TURNS = int(sys.argv[sys.argv.index('--turns') + 1]) if '--turns' in sys.argv else 500
VERBOSE = '-v' in sys.argv
STUCK = 150                      # turns on one mission before it counts as stuck (10 min: the early research waits on science)
FRAMES = 120                     # game frames between taps (4 s of real time: a player reading and thinking)
AVOID = r'undo|scrub|scrap|delete|abandon|reset|sell|cancel|dismantle|deorbit|restart|new game|wipe|export|import|report|dev\b|finish this|fill the|sandbox'

# what a new player can see to tap: pop-up buttons first, the big orange GO in flight, then buttons in the open panel
# or page, then the tabs
LOOK = """(avoid) => { const vis = e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden'; };
  const ok = b => vis(b) && !b.disabled && !b.classList.contains('dis') && (b.id === 'hud-stage' || !new RegExp(avoid, 'i').test(b.textContent));      // (the orange GO is the game's own next step: always fair)
  const m = document.getElementById('modal');
  const pick = (sel) => [...document.querySelectorAll(sel)].filter(ok).map((b, i) => ({ sel, i: [...document.querySelectorAll(sel)].indexOf(b), t: b.textContent.replace(/\\s+/g, ' ').trim().slice(0, 60), card: /card/.test(b.className), ctx: (b.textContent.match(/[A-Za-z]{4,}/g) || []).length >= 2 ? '' : (b.parentElement && b.parentElement.innerText.length < 240 ? b.parentElement.innerText : '').replace(/\\s+/g, ' ').trim().slice(0, 90), go: b.id === 'hud-stage', hot: b.classList.contains('hot') || b.classList.contains('big'), ghost: b.classList.contains('ghost') }));
  return { flying: __gf.G.S.vessels.some(v => !v.gone && v.mission && v.mission.step !== 'failed' && v.mission.step !== 'done'), tab: __gf.App.tab, goal: (document.querySelector('#goalbar .gt') || {}).textContent || '', modal: m && !m.hidden,
    modalBtns: m && !m.hidden ? pick('#modal button') : [], btns: pick('#hud-stage, #panel button, #page button, #panel .card, #page .card'), tabs: pick('#tabs button, #tabs .tab') }; }"""

def score(b, goal):
  # (a button's words and its card's: a research button reads only "40 science", its name is beside it)
  gw = set(w for w in re.findall(r'[a-z]{4,}', goal.lower())); bw = set(re.findall(r'[a-z]{4,}', (b['t'] + ' ' + b.get('ctx', '')).lower()))
  if b.get('go') and b['t']: return 20      # (the big orange GO button: a player taps it first)
  return len(gw & bw) * 3 + (0 if b['ghost'] else 2) + (3 if b.get('hot') else 0) + (1 if re.search(r'launch|build|go\b|start|send|research|land|dock|buy|unlock', b['t'], re.I) else 0)

async def tap(pg, b):
  if VERBOSE: print('     tap', 'GO' if b.get('go') else b['sel'].split(',')[0][:12], '|', b['t'][:50], flush=True)
  await pg.evaluate("(a) => { const e = document.querySelectorAll(a[0])[a[1]]; if (e) e.click(); }", [b['sel'], b['i']])

async def main():
  os.makedirs(OUT, exist_ok=True); run = Run('newplayer'); missions = []; tried = {}
  async with async_playwright() as p:
    b = await browser_launch(p)
    ctx, pg, errs = await open_save(b, None, tag='newplayer')
    goal, since, tab_i, last_shot, wait, slot_try = None, 0, 0, None, 0, 0
    for turn in range(TURNS):
      s = await pg.evaluate(LOOK, AVOID)
      if s['goal'] != goal:
        if goal is not None: missions.append(dict(mission=goal, turns=turn - since, real_min=round((turn - since) * FRAMES / 30 / 60, 1)))
        print(f"  turn {turn:3d}: {s['goal'][:80]}", flush=True)
        goal, since, tried, wait, slot_try = s['goal'], turn, {}, 0, 0
      if VERBOSE: print('   ', s['tab'], 'flying' if s['flying'] else '', await pg.evaluate("() => __gf.G.S.vessels.filter(v => !v.gone && v.mission).map(v => [v.name, v.mode, v.mission.step, v.mission.gate].join(':')).join(' | ')"), flush=True)
      mc = [x for x in s['modalBtns'] if tried.get('modal:' + x['t'], 0) < 1]
      if s['modal'] and mc:
        bb = sorted(mc, key=lambda x: -score(x, goal))[0]; tried['modal:' + bb['t']] = 1; await tap(pg, bb)
      elif s['modal']:
        # (everything in the pop-up or sheet tried: close it, as a player would)
        if VERBOSE: print('     close the sheet', flush=True)
        await pg.evaluate(CLOSE_MODAL); tried = {k: v for k, v in tried.items() if not k.startswith('modal:')}
        if s['tabs']: tab_i = (tab_i + 1) % len(s['tabs']); await tap(pg, s['tabs'][tab_i])
      else:
        # the best button not tapped too often for this mission (a player tries something else after a few goes)
        cand = [x for x in s['btns'] if tried.get(x['t'], 0) < 1 or x.get('go')]
        # (saving up: when the mission is to build or upgrade something, the bot doesn't spend on anything else, as a
        # player reading the mission bar wouldn't)
        # (a choice card the mission doesn't name is left alone when one it does name is there: tapping both picks the wrong one)
        hit = lambda x: len(set(re.findall(r'[a-z]{4,}', goal.lower())) & set(re.findall(r'[a-z]{4,}', (x['t'] + ' ' + x.get('ctx', '')).lower())))
        if any(x.get('card') and hit(x) for x in s['btns']): cand = [x for x in cand if not x.get('card') or hit(x)]
        if re.match(r'(build|upgrade|research)', goal, re.I):
          cand = [x for x in cand if x.get('go') or hit(x) or not re.search(r'metal|science|roll out', x['t'], re.I)]      # (once each per visit to a tab: a second tap often undoes the first)
        if cand:
          bb = sorted(cand, key=lambda x: -score(x, goal))[0]; tried[bb['t']] = tried.get(bb['t'], 0) + 1; await tap(pg, bb)
        elif s['flying'] and s['tab'] == 'flight' and wait < 20: wait += 1      # (a rocket in the air: a player watches it and waits for the GO)
        elif s['flying'] and s['tab'] != 'flight' and wait < 20:
          ft = [x for x in s['tabs'] if x['t'].lower().startswith('flight')]
          if ft: await tap(pg, ft[0])
        elif s['tab'] == 'base' and slot_try < 16:
          # the Base tab shows its buildings on the picture: a player taps them (the panel opens for the one tapped),
          # and swipes along the base to see the rest of it
          r = await pg.evaluate("""(n) => { const W = __gf.App.W, hs = (__gf.App.baseHits || []).filter(h => (h.x0 + h.x1) / 2 > 0 && (h.x0 + h.x1) / 2 < W);
            const c = [...document.querySelectorAll('canvas')].filter(c => c.offsetParent).sort((a, b) => b.width * b.height - a.width * a.height)[0].getBoundingClientRect();
            const seen = window.__npSeen || (window.__npSeen = new Set()), h = hs.find(h => !seen.has(h.i));
            if (!h) return { swipe: [c.left + c.width * 0.8, c.left + c.width * 0.15, c.top + c.height * 0.72] };
            seen.add(h.i); return { tap: [c.left + (h.x0 + h.x1) / 2, c.top + c.height * 0.72], i: h.i }; }""", slot_try)
          slot_try += 1
          if r and r.get('tap'):
            if VERBOSE: print('     tap the base picture: building', r['i'], flush=True)
            await pg.mouse.click(*r['tap'])
          elif r:
            x0, x1, y = r['swipe']
            if VERBOSE: print('     swipe along the base', flush=True)
            await pg.mouse.move(x0, y); await pg.mouse.down()
            for q in range(1, 9): await pg.mouse.move(x0 + (x1 - x0) * q / 8, y); await pg.evaluate("() => window.__step(1, 1000/30)")
            await pg.mouse.up()
        elif s['tabs']:
          wait = 0; slot_try = 0; tried = {}; await pg.evaluate('() => { window.__npSeen = null; }')
          tab_i = (tab_i + 1) % len(s['tabs']); await tap(pg, s['tabs'][tab_i]); 
      await pg.evaluate(f"() => window.__step({FRAMES}, 1000/30)")
      if turn - since == STUCK and last_shot != goal:
        last_shot = goal; f = os.path.join(OUT, f'{turn:03d}_{safe(goal)}.png'); await pg.screenshot(path=f)
        run.find('med', f'STUCK on "{goal[:80]}" for {STUCK} turns ({STUCK * FRAMES / 30 / 60:.0f} min)', shot=f)
    missions.append(dict(mission=goal, turns=TURNS - since, real_min=round((TURNS - since) * FRAMES / 30 / 60, 1), open=True))
    for m in missions[:-1]:
      if m['real_min'] > 12 and sum(x['real_min'] for x in missions[:missions.index(m)]) < 60: run.find('low', f"SLOW: \"{m['mission'][:70]}\" took {m['real_min']} min")
    if errs: run.find('high', 'page errors', errs=errs[:3])
    await ctx.close(); await b.close()
  json.dump(missions, open(os.path.join(OUT, 'newplayer.json'), 'w'), indent=1)
  done = len(missions) - 1
  finish(run, 'NEWPLAYER', f"{done} missions done in {TURNS} turns ({TURNS * FRAMES / 30 / 60:.0f} min of play), last: {missions[-1]['mission'][:60]}")
if __name__ == '__main__': asyncio.run(main())
