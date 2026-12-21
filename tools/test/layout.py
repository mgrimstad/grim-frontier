# Grim Frontier test: the layout bot. Player reports about the panels: "UI cut off", "module list too long, won't
# scroll", "module UI doesn't look great" (a count wrapping under its name). This bot opens every panel and page it
# can reach in the player's saves (each building and the Launch Complex on the base, each craft's panel in flight, the
# Launch, Research and Missions pages, the menu) on a phone-sized screen and checks the layout:
#   * OVERFLOW  something wider than its box, cut off or sticking out sideways (not text deliberately ellipsised)
#   * OVERLAP   two pieces of text drawn over each other
#   * OFFSCREEN a button that sticks out past the side of the screen
#   * STUCK     the panel or page has more in it than shows, and can't be scrolled to see it
#   (and the flight view's top row: the Fleet button with a waiting count against the name chip beside it)
# Output: /tmp/gf-test/layout/<save>_<state>.png with the problems outlined, layout.json.
# Usage: python3 tools/test/layout.py [save-substring ...] [--url URL]
import asyncio, os, sys, json, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = '/tmp/gf-test/layout'
KEY = 'grimFrontier.save.v3-sandbox'
if '--url' in sys.argv: URL = sys.argv[sys.argv.index('--url') + 1]
W, H = 412, 860

STATES = """(() => { const {G, St} = __gf, S = G.S, out = [];
  const nSlots = 3 + S.plots.length;
  for (let i = 0; i < nSlots; i++) out.push({ name: 'base slot ' + i, js: `__gf.UI.setTab('base'); __gf.App.baseSel = ${i};` });
  if (St.complexOpen && St.complexOpen()) out.push({ name: 'launch complex', js: `__gf.UI.setTab('base'); __gf.App.baseSel = ${nSlots};` });
  for (const v of S.vessels) if (!v.gone) out.push({ name: 'flight ' + v.name, js: `const S = __gf.G.S; S.active = ${JSON.stringify(v.id)}; __gf.App.cam.focus = null; __gf.UI.setTab('flight');` });
  // a flight with other rockets waiting for a go: the Fleet button carries a count (the first craft, two ships held)
  { const held = S.vessels.filter(v => v.kind === 'ship' && v.mission && !v.gone).slice(0, 2), w = S.vessels.find(v => !v.gone && !held.includes(v));
    if (held.length && w) out.push({ name: 'flight, rockets waiting', js: `const S = __gf.G.S; for (const v of S.vessels) if (${JSON.stringify(held.map(v => v.id))}.includes(v.id)) v.mission.gate = v.mission.gate || 'dock'; S.active = ${JSON.stringify(w.id)}; __gf.App.cam.focus = null; __gf.UI.setTab('flight');` }); }
  for (const t of ['launch', 'tech', 'goals']) out.push({ name: 'page ' + t, js: `__gf.UI.setTab('${t}')`, page: true });
  out.push({ name: 'menu', js: `__gf.UI.setTab('base'); __gf.UI.openMenu();`, modal: true });
  return out; })()"""

CHECK = r"""() => {
  const vw = document.documentElement.clientWidth, out = [];
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
  const roots = ['#panel', '#page', '#modal'].map(s => document.querySelector(s)).filter(r => r && !r.hidden && vis(r));
  const name = e => (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '') + ' "' + (e.innerText || '').trim().slice(0, 40).replace(/\s+/g, ' ') + '"';
  for (const root of roots) {
    const all = [...root.querySelectorAll('*')].filter(vis);
    // overflow: wider than the box, not scrollable, not a deliberate ellipsis
    for (const e of all) {
      const cs = getComputedStyle(e);
      if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && !['auto', 'scroll'].includes(cs.overflowX) && cs.textOverflow !== 'ellipsis' && !['CANVAS', 'svg', 'IMG'].includes(e.tagName) && e.children.length === 0)
        out.push({ check: 'OVERFLOW', el: name(e), by: e.scrollWidth - e.clientWidth, r: [...Object.values(e.getBoundingClientRect().toJSON()).slice(0, 4)] });
      const r = e.getBoundingClientRect();
      if ((e.tagName === 'BUTTON' || e.classList.contains('btn')) && (r.right > vw + 2 || r.left < -2) && !e.closest('.chips, .hscroll, [style*="overflow"]'))
        out.push({ check: 'OFFSCREEN', el: name(e), r: [r.left, r.top, r.width, r.height] });
    }
    // overlap: runs of text drawn over each other (each text node on its own, so a badge laid over its own card's
    // title counts too). Not where content scrolls under a sticky bar: that is meant
    const sticky = e => { for (let x = e; x && x !== root; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === 'sticky' || p === 'fixed') return true; } return false; };
    const R = [];
    // (line by line: the bounding box of text that wraps covers both lines whole, and every inline span beside it)
    // (a badge laid over things, positioned on its own, counts by its whole pill, border and padding too)
    for (const e of all) for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) {
      if (getComputedStyle(e).position === 'absolute') { R.push([e, e.getBoundingClientRect(), sticky(e)]); continue; }
      const rg = document.createRange(); rg.selectNodeContents(n); for (const rr of rg.getClientRects()) if (rr.width > 1) R.push([e, rr, sticky(e)]); }
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
      const [a, ra, sa] = R[i], [b, rb, sb] = R[j];
      if (a === b || sa !== sb) continue;
      const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ix > 2 && iy > 0.5 * Math.min(ra.height, rb.height))
        out.push({ check: 'OVERLAP', el: name(a) + ' / ' + name(b), r: [Math.max(ra.left, rb.left), Math.max(ra.top, rb.top), ix, iy] });
    }
    // stuck: more content than shows and no way to scroll to it
    const sc = root.id === 'modal' ? (root.querySelector('.mbox') || root) : root, cs = getComputedStyle(sc);
    if (sc.scrollHeight > sc.clientHeight + 8 && !['auto', 'scroll'].includes(cs.overflowY)) {
      const inner = [...sc.querySelectorAll('*')].some(e => { const c = getComputedStyle(e); return ['auto', 'scroll'].includes(c.overflowY) && e.scrollHeight > e.clientHeight + 8; });
      if (!inner) out.push({ check: 'STUCK', el: name(sc), by: sc.scrollHeight - sc.clientHeight });
    }
  }
  // the flight view's top row: the Fleet button (wider with a "N WAITING" count) against the craft's name chip and the
  // time-warp buttons beside it (a report: "the waiting button overlaps text")
  const fb = document.getElementById('fleetbtn'), hr = document.querySelector('#hud .hrow');
  if (fb && hr && vis(fb) && vis(hr) && !document.getElementById('hud').hidden) {
    const a = fb.getBoundingClientRect();
    for (const e of hr.querySelectorAll('button')) { if (!vis(e)) continue; const r = e.getBoundingClientRect(), ix = Math.min(a.right, r.right) - Math.max(a.left, r.left), iy = Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top);
      if (ix > 1 && iy > 1) out.push({ check: 'OVERLAP', el: name(fb) + ' / ' + name(e), r: [Math.max(a.left, r.left), Math.max(a.top, r.top), ix, iy] }); }
  }
  return out;
}"""

MARK = """(probs) => { document.querySelectorAll('.__lay').forEach(e => e.remove());
  for (const p of probs) { if (!p.r) continue; const d = document.createElement('div'); d.className = '__lay';
    Object.assign(d.style, { position: 'fixed', left: p.r[0] + 'px', top: p.r[1] + 'px', width: Math.max(4, p.r[2]) + 'px', height: Math.max(4, p.r[3]) + 'px', outline: '2px solid #ff2bd6', zIndex: 99999, pointerEvents: 'none' });
    document.body.appendChild(d); } }"""

async def main():
  args = [a for a in sys.argv[1:] if not a.startswith('--') and not a.startswith('http')]
  os.makedirs(OUT, exist_ok=True)
  saves = sorted(glob.glob(os.path.join(HERE, 'saves', 'player_*.json')))[-2:] + sorted(glob.glob(os.path.join(HERE, 'saves', '*_late*.json')))[-1:]
  if args: saves = [s for s in glob.glob(os.path.join(HERE, 'saves', '*.json')) if any(a in s for a in args)]
  run = Run('layout'); report = []
  async with async_playwright() as p:
    b = await browser_launch(p)
    for sv in saves:
      name = os.path.basename(sv)[:-5]; data = open(sv).read(); t_save = (json.loads(data) or {}).get('t') or 0
      ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, is_mobile=True, has_touch=True)
      await ctx.add_init_script('window.__DET=true;' + INIT + f"\nwindow.__vt.d0 = {t_save} + 60000;" + "\nif (!sessionStorage.getItem('seeded')) { localStorage.setItem(%s, %s); sessionStorage.setItem('seeded', '1'); }" % (json.dumps(KEY), json.dumps(data)))
      pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
      await pg.goto(URL + '?sandbox&t=layout'); await pg.wait_for_timeout(800); await pg.evaluate("window.__step(5)"); await dismiss(pg)
      states = await pg.evaluate(STATES)
      seen = set(); nflag = 0
      for st in states:
        await pg.evaluate("() => { const m = document.getElementById('modal'); if (m && !m.hidden) { const b = [...m.querySelectorAll('button')].find(x => /resume|close|got it|ok|cancel/i.test(x.textContent)); if (b) b.click(); else m.hidden = true; } }")
        await pg.evaluate("(js) => { eval(js) }", st["js"]); await pg.evaluate("window.__step(20, 1000/30)"); await pg.wait_for_timeout(450)   # (CSS fade-ins run on the real clock)
        probs = await pg.evaluate(CHECK)
        # (the same problem in the same element is reported once per save, not once for every craft's panel)
        new = []
        for pr in probs:
          k = (pr['check'], pr['el'].split('"')[0])
          if k in seen: continue
          seen.add(k); new.append(pr)
        for pr in new:
          sev = 'med' if pr['check'] in ('OVERFLOW', 'OVERLAP') else 'high'
          run.find(sev, f"{name}: {st['name']}: {pr['check']} {pr['el']}" + (f" ({pr['by']} px)" if pr.get('by') else ''))
          report.append(dict(save=name, state=st['name'], **pr))
        if new:
          nflag += 1; await pg.evaluate(MARK, new)
          await pg.screenshot(path=os.path.join(OUT, f"{name}_{''.join(ch if ch.isalnum() else '_' for ch in st['name'])}.png"))
          await pg.evaluate(MARK, [])
      print(f'== {name}: {len(states)} panels and pages, {nflag} with problems', flush=True)
      if errs: run.find('high', f'{name}: page errors', errs=errs[:3])
      await ctx.close()
    await b.close()
  json.dump(report, open(os.path.join(OUT, 'layout.json'), 'w'), indent=1)
  ns = len([r for r in report if r['check'] in ('STUCK', 'OFFSCREEN')])
  print(f'LAYOUT: {len(report)} problems ({ns} serious) in {len(saves)} saves', flush=True)
  save_report(run)
if __name__ == '__main__': asyncio.run(main())
