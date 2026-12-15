# Grim Frontier test suite

Playwright (Python) tests run against a local server (`python3 -m http.server 8765` in the repo root).

- `h.py` — harness: deterministic mode (virtual clock, frame stepping, seeded random), late-game preset.
- `golden.py OUTDIR` + `diff.py A B [DIFFDIR]` — reference screenshots and pixel diffs (catch unintended visual changes).
- `t1_scenery.py` fixed scenery stays fixed (twin renders, held camera) · `t23.py` identity, motion, frame-rate independence, reload ·
  `t2b.py` rocket only shrinks at staging · `t45.py` camera framing, zoom limits, screen sizes, every building at every level ·
  `t6.py` parallel missions, scrub, out of fuel, reload at every step · `t7.py` economy invariants ·
  `t8.py` saves (round trip, old versions, damaged saves, two tabs) · `t9.py` interface text, menus, double taps, spelling ·
  `t10.py`, `t10off.py` long game clock, startup, offline · `staticprobe.py` launch tower height probe.

Results land in `/tmp/gft/out`.
