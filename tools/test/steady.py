# Grim Frontier test: the steady-camera bot. Many player reports were the view misbehaving while it followed
# something: a freighter's view circling and spinning under time warp, a station "shown four times", the climb turning
# sideways and zooming out by itself, the camera jumping to another craft. This bot follows every craft and every
# freighter or lifter in flight, on the map and close up, at 1x, 100x, 10,000x and 100,000x, and watches each frame:
#   * LOST    the followed thing is off the screen for a good part of the time
#   * JUMPS   it leaps across the screen from one frame to the next, again and again (not one cut)
#   * SPIN    the whole view turns round fast and keeps turning
#   * ZOOM    the view keeps zooming in or out by itself
#   * SWITCH  the camera starts following something else with no tap
#   * CIRCLE  the planet it orbits sweeps round the screen (the view orbits with it)
#   * CUTS    the camera cuts (fades to a new framing) again and again: it can't settle
# and no console errors. It plays from the player's own saves (tools/test/saves/player_*.json) and the late preset.
# Output: /tmp/gf-test/steady/<save>.jpg strips of each flagged run, and steady.json.
# Usage: python3 tools/test/steady.py [save-substring ...] [--max N]
import asyncio, os, sys, json, glob, math, io
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = '/tmp/gf-test/steady'
KEY = 'grimFrontier.save.v3-sandbox'
if '--url' in sys.argv: URL = sys.argv[sys.argv.index('--url') + 1]          # (another copy of the game, e.g. an older release)
W, H = 412, 860
WARPS = [0, 5, 7, 8]             # indexes into the game's warp list: 1x, 100x, 10,000x, 100,000x
FRAMES, DT = 75, 1000 / 30       # 2.5 s of frames at 30 a second

# (freighters first: their runs are on the wall clock, and following everything else first let them finish)
SUBJECTS = """(() => { const {G, St} = __gf, S = G.S, out = [];
  for (const f of [...S.freighters, ...S.complex.routes]) if (f.t1) out.push({ type: 'run', name: f.name, kind: 'run' });
  for (const v of S.vessels) if (!v.gone && ['station', 'outpost', 'sat', 'ship', 'ark'].includes(v.kind)) out.push({ type: 'v', id: v.id, name: v.name, kind: v.kind });
  return out; })()"""

# follows one subject and records every frame (all inside the page: one call per run)
FOLLOW = """async ({ sub, mode, warp, frames, dt }) => {
  const {G, St, UI, App, Rn, O, BODIES} = __gf, S = G.S, c = App.cam;
  S.autoWarp = false; S.warp = 0; UI.setTab('flight');
  let run = null;
  if (sub.type === 'run') { run = [...S.freighters, ...S.complex.routes].find(x => x.name === sub.name); if (!run || !run.t1) return { skip: 'not in flight' }; UI.followRun(run); }
  else { S.active = sub.id; c.focus = null; }
  // (let the camera settle first: a glide from the solar system to a close-up takes a second or two)
  const settle = (min, max) => { let calm = 0, s0 = c.scale; for (let i = 0; i < max; i++) { window.__step(1, dt); const d = Math.abs(Math.log((c.scale || 1) / (s0 || 1))); s0 = c.scale; calm = d < 0.004 ? calm + 1 : 0; if (i >= min && calm >= 10) break; } };
  UI.setCamMode(mode); settle(30, 150);
  if (sub.type === 'run' && mode === 'close') { const b = document.getElementById('hud-cam'); if (b && c.mode !== 'close') b.click(); }
  S.warp = warp; settle(15, 120);
  const rec = [], cvr = document.getElementById('cv').getBoundingClientRect();
  const subj = () => {
    if (sub.type === 'run') { const r = (App.runStates || []).find(x => x.run === run); if (!r) return null; const [x, y] = Rn.w2s(r.st.pos.x, r.st.pos.y); return [x, y, r.st.body || r.st.from]; }
    const hs = (App.hits || []).filter(h => h.id === sub.id && (h.type === 'vessel' || h.type === 'module'));
    // (zoomed far out, a craft in a small orbit is drawn as its planet: the planet is where it is on screen)
    if (!hs.length) { const v = S.vessels.find(q => q.id === sub.id); if (v && BODIES[v.body] && BODIES[v.body].R * (c.scale || 0) < 30) { const B = O.bodyAbs(v.body, S.ut), [x, y] = Rn.w2s(B.x, B.y); return [x, y, null]; } return null; }
    let x = 0, y = 0; for (const h of hs) { x += h.sx; y += h.sy; } const v = S.vessels.find(q => q.id === sub.id);
    return [x / hs.length, y / hs.length, v && v.body];
  };
  // (what is followed: the run for a freighter; for a craft, the selected craft: the camera's focus body changing as
  // a ship crosses into another planet's pull is it following that ship, not a switch)
  const focusKey = () => sub.type === 'run' ? (c.focus && c.focus.type === 'run' ? 'run:' + c.focus.run.name : (c.focus ? c.focus.type + ':' + (c.focus.id || '') : 'none')) : 'craft:' + S.active;
  const f0 = focusKey();
  for (let i = 0; i < frames; i++) {
    const err = window.__step(1, dt);
    const p = subj(), body = p && p[2] && BODIES[p[2]] ? p[2] : null;
    let bx = null, by = null; if (body) { const B = O.bodyAbs(body, App.drawUT != null ? App.drawUT : S.ut); [bx, by] = Rn.w2s(B.x, B.y); }      // (where it is drawn: the close-up of a station or colony can be on its own steady clock)
    rec.push({ x: p ? p[0] : null, y: p ? p[1] : null, bx, by, rot: c.rot || 0, scale: c.scale || 0, mode: c.mode, focus: focusKey(), rate: App.rate || 1,
               fade: !!c.fadeAt, fadeAt: c.fadeAt || 0, err, gone: sub.type === 'run' ? !(run && run.t1) : !S.vessels.some(q => q.id === sub.id && !q.gone) });
  }
  return { rec, f0, W: cvr.width, H: cvr.height };
}"""

def judge(r, W, H):
  """the problems in one recorded follow"""
  rec = r['rec']; n = len(rec); out = []; dt = 1 / 30
  if n < 10: return out
  live = [p for p in rec if not p['gone']]
  if len(live) < n * 0.5: return out                          # (the thing finished or landed: nothing to judge)
  # the camera cutting again and again (each cut starts a fade): a view that can't settle. With that many cuts the
  # other checks don't excuse the frames inside a fade either
  cuts = len({p['fadeAt'] for p in live if p['fadeAt']})
  if cuts >= 3: out.append(('CUTS', f'the camera cut {cuts} times in {len(live) * dt:.1f} s'))
  if cuts >= 3:
    for p in live: p['fade'] = False
  on = [p for p in live if p['x'] is not None and -20 <= p['x'] <= W + 20 and -20 <= p['y'] <= H + 20]
  if len(on) < len(live) * 0.8: out.append(('LOST', f'on screen in only {len(on)} of {len(live)} frames'))
  m = min(W, H); jumps = 0
  for a, b in zip(live, live[1:]):
    if a['x'] is None or b['x'] is None or b['fade'] or a['mode'] != b['mode']: continue
    if math.hypot(b['x'] - a['x'], b['y'] - a['y']) > 0.25 * m: jumps += 1
  if jumps >= 2: out.append(('JUMPS', f'{jumps} leaps of over a quarter screen between frames'))
  # spin: the camera's way up turning fast and on: over 1.5 rad/s for over a second
  run = best = 0
  for a, b in zip(live, live[1:]):
    w = abs(math.atan2(math.sin(b['rot'] - a['rot']), math.cos(b['rot'] - a['rot']))) / dt
    run = run + 1 if w > 1.5 and not b['fade'] else 0; best = max(best, run)
  if best * dt > 1.0: out.append(('SPIN', f'the view turned faster than 1.5 rad/s for {best * dt:.1f} s'))
  # zoom: the scale changing steadily one way by itself (the last two thirds: the first part may still be settling)
  tail = [p['scale'] for p in live[n // 3:] if p['scale'] > 0]
  if len(tail) > 10:
    z = math.log(tail[-1] / tail[0]) / (len(tail) * dt)
    mono = all((b - a) * z >= -1e-12 for a, b in zip(tail, tail[1:]))
    end = tail[-15:]; ze = math.log(end[-1] / end[0]) / (len(end) * dt) if len(end) > 5 else 0
    if abs(z) > 0.6 and mono and abs(ze) > 0.4: out.append(('ZOOM', f'kept zooming {"in" if z > 0 else "out"} ({abs(z):.1f} e-folds a second)'))
  # a switch to following something else, with no tap
  fs = {p['focus'] for p in live}
  if len(fs) > 1 and not any(p['gone'] for p in rec): out.append(('SWITCH', f'followed {r["f0"]} then {sorted(fs - {r["f0"]})[:2]}'))
  # circling: the planet's centre sweeping round the subject on the screen
  ang, sweep = None, 0.0
  for p in live:
    if p['bx'] is None or p['x'] is None: ang = None; continue
    a = math.atan2(p['by'] - p['y'], p['bx'] - p['x'])
    if ang is not None and not p['fade']: sweep += abs(math.atan2(math.sin(a - ang), math.cos(a - ang)))
    ang = a
  if sweep > 2 * math.pi and len(live) * dt < 3: out.append(('CIRCLE', f'its planet swept {sweep / (2 * math.pi):.1f} turns round it on screen in {len(live) * dt:.1f} s'))
  errs = [p['err'] for p in rec if p['err']]
  if errs: out.append(('ERROR', errs[0][:160]))
  return out

async def main():
  args = [a for a in sys.argv[1:] if not a.startswith('--') and not a.startswith('http') and not a.isdigit()]
  mx = int(sys.argv[sys.argv.index('--max') + 1]) if '--max' in sys.argv else 99
  os.makedirs(OUT, exist_ok=True)
  saves = sorted(glob.glob(os.path.join(HERE, 'saves', 'player_*.json')))[-3:] + sorted(glob.glob(os.path.join(HERE, 'saves', '*_late*.json')))[-1:]
  if args: saves = [s for s in glob.glob(os.path.join(HERE, 'saves', '*.json')) if any(a in s for a in args)]
  run = Run('steady'); report = []
  async with async_playwright() as p:
    b = await browser_launch(p)
    for sv in saves:
      name = os.path.basename(sv)[:-5]; data = open(sv).read()
      t_save = (json.loads(data) or {}).get('t') or 0
      ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, is_mobile=True, has_touch=True)
      await ctx.add_init_script('window.__DET=true;' + INIT + f"\nwindow.__vt.d0 = {t_save} + 60000;" + "\nif (!sessionStorage.getItem('seeded')) { localStorage.setItem(%s, %s); sessionStorage.setItem('seeded', '1'); }" % (json.dumps(KEY), json.dumps(data)))
      pg = await ctx.new_page(); errs = []
      pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' else None)
      await pg.goto(URL + '?sandbox&t=steady'); await pg.wait_for_timeout(800)
      await pg.evaluate("window.__step(5)"); await dismiss(pg)
      subs = (await pg.evaluate(SUBJECTS))[:mx]
      print(f'== {name}: {len(subs)} things to follow', flush=True)
      if '--v' in sys.argv: print('   ', [x['name'] for x in subs])
      bad = []
      for si, sub in enumerate(subs):
        # each craft from the save as it was (following the others at 100,000x moved the whole game on by days)
        if si:
          await pg.evaluate("sessionStorage.removeItem('seeded')"); await pg.reload(); await pg.wait_for_timeout(700)
          await pg.evaluate("window.__step(5)"); await dismiss(pg)
        for mode in ['map', 'close']:
          if sub['kind'] == 'run' and mode == 'close' and False: continue
          for wi in WARPS:
            # each follow starts from the same moment, so they don't drift apart over the whole save
            await pg.evaluate(f"() => {{ try {{ document.getElementById('modal').hidden = true; }} catch (e) {{}} }}")
            r = await pg.evaluate(FOLLOW, dict(sub=sub, mode=mode, warp=wi, frames=FRAMES, dt=DT))
            if r.get('skip'): print(f"    ({sub['name']}: {r['skip']})"); break
            if sub['kind'] == 'run' and '--v' in sys.argv: print('   ', sub['name'], mode, wi, [(round(q['x'] or 0), round(q['bx'] or 0), q['fade']) for q in r['rec'][-4:]])
            probs = judge(r, r['W'], r['H'])
            if probs:
              png = await pg.screenshot()
              for k, msg in probs:
                f = dict(save=name, subject=sub['name'], kind=sub['kind'], view=mode, warp=wi, check=k, msg=msg)
                report.append(f); bad.append((f, png))
                run.find('high' if k in ('ERROR', 'SWITCH', 'SPIN', 'CIRCLE', 'CUTS') else 'med', f"{name}: {sub['name']} ({sub['kind']}) {mode} at warp {wi}: {k} {msg}")
      if errs: run.find('high', f'{name}: console errors', errs=errs[:3]); report.append(dict(save=name, check='CONSOLE', msg=errs[:3]))
      # a sheet of the flagged moments (the last frame of each)
      if bad:
        th = [Image.open(io.BytesIO(png)).convert('RGB').resize((206, 430)) for _, png in bad[:12]]
        sh = Image.new('RGB', (206 * min(6, len(th)), 450 * ((len(th) + 5) // 6)), (20, 20, 24)); d = ImageDraw.Draw(sh)
        for i, (im, (f, _)) in enumerate(zip(th, bad)):
          x, y = (i % 6) * 206, (i // 6) * 450; sh.paste(im, (x, y)); d.text((x + 3, y + 432), f"{f['subject'][:14]} {f['view']} w{f['warp']} {f['check']}", fill=(255, 200, 120))
        sh.save(os.path.join(OUT, f'{name}.jpg'), quality=80)
      await ctx.close()
    await b.close()
  json.dump(report, open(os.path.join(OUT, 'steady.json'), 'w'), indent=1)
  nb = len([f for f in report if f['check'] != 'CONSOLE']); ns = len([f for f in report if f['check'] in ('ERROR', 'SWITCH', 'SPIN', 'CIRCLE', 'CUTS', 'CONSOLE')])
  print(f'STEADY: {nb} problems ({ns} serious) in {len(saves)} saves', flush=True)
  save_report(run)
if __name__ == '__main__': asyncio.run(main())
