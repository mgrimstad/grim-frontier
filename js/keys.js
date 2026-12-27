// Save keys for every star system, and the save-safety tools both systems share: a persistent-storage request, three
// rolling daily copies, export to a file and import from one. No game code here, so Sol and Vesper can both use it.
export const SUFFIX = typeof location !== 'undefined' && /[?&]sandbox/.test(location.search) ? '-sandbox' : '';
export const SOL_KEY = 'grimFrontier.save.v3' + SUFFIX;
export const VES_KEY = 'grimFrontier.vesper.v2' + SUFFIX;      // Vesper's game: Sol's own engine on Vesper's worlds (v1 was the old separate Vesper game)
export const CROSS_KEY = 'grimFrontier.crossing' + SUFFIX;     // the Ark's crossing from Sol to Vesper, while it lasts
export const OLD_VES_KEY = 'grimFrontier.vesper.v1' + SUFFIX;
export const OPEN_KEY = 'grimFrontier.open' + SUFFIX;          // which system is open: 'sol' (or nothing), 'crossing' or 'vesper'
const DAILY = sys => 'grimFrontier.daily.' + sys + SUFFIX;     // three rolling daily copies, kept in one entry
const ls = () => { try { return globalThis.localStorage || null; } catch (e) { return null; } };
// (a test can name the system in the address: ?sys=vesper)
export function openSystem() {
  try {
    const q = typeof location !== 'undefined' && /[?&]sys=(sol|vesper|crossing)/.exec(location.search); if (q) return q[1];
    const v = ls() && ls().getItem(OPEN_KEY);
    if (v === 'crossing') return 'crossing';
    if (v === 'vesper') {
      // (a game left in the old separate Vesper: still on the crossing, it carries on as one; arrived, Vesper starts again
      // on Sol's engine, as the player asked)
      if (!ls().getItem(VES_KEY) && !ls().getItem(CROSS_KEY)) { try { const o = JSON.parse(ls().getItem(OLD_VES_KEY) || 'null'); if (o && o.trip && !o.arrived) { ls().setItem(CROSS_KEY, JSON.stringify({ t0: o.trip.t0, dur: o.trip.dur, carry: o.stats && o.stats.sol || {} })); ls().setItem(OPEN_KEY, 'crossing'); return 'crossing'; } } catch (e) { /* unreadable: start fresh */ } }
      return 'vesper';
    }
    return 'sol';
  } catch (e) { return 'sol'; }
}
export function setOpen(sys) { try { ls().setItem(OPEN_KEY, sys); } catch (e) { /* blocked */ } }
// Reset clears every key this game owns (with the same ending), whichever system is open
export function clearAll() {
  const s = ls(); if (!s) return;
  const mine = [];
  for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k.startsWith('grimFrontier.') && (SUFFIX ? k.includes(SUFFIX) : !k.includes('-sandbox'))) mine.push(k); }
  for (const k of mine) try { s.removeItem(k); } catch (e) { /* blocked */ }
}
// the browser may throw saved data away when space runs short unless the site asks to keep it
export function persist() { try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch (e) { /* not offered */ } }
// once a day the save is copied aside; the newest three days are kept
export function daily(sys, raw) {
  const s = ls(); if (!s || !raw) return;
  const day = new Date().toISOString().slice(0, 10);
  let L = []; try { L = JSON.parse(s.getItem(DAILY(sys)) || '[]'); if (!Array.isArray(L)) L = []; } catch (e) { L = []; }
  if (L.length && L[0].day === day) return;
  L.unshift({ day, raw }); L = L.slice(0, 3);
  try { s.setItem(DAILY(sys), JSON.stringify(L)); } catch (e) { try { s.setItem(DAILY(sys), JSON.stringify(L.slice(0, 1))); } catch (e2) { /* full */ } }
}
export function dailyCopies(sys) { try { const L = JSON.parse(ls().getItem(DAILY(sys)) || '[]'); return Array.isArray(L) ? L : []; } catch (e) { return []; } }
// the whole game in one file: whichever system is open, and every save
export function exportFile() {
  const s = ls(); if (!s) return false;
  const data = { game: 'terminus', at: new Date().toISOString(), open: openSystem(), sol: s.getItem(SOL_KEY), vesper: s.getItem(VES_KEY), crossing: s.getItem(CROSS_KEY) };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `terminus-save-${data.at.slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  return true;
}
// pick a file, check it is a Terminus save, then replace this game with it (done) or say why not (fail)
export function importFile(done, fail) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      let d = null; try { d = JSON.parse(r.result); } catch (e) { fail('That file is not a Terminus save.'); return; }
      if (!d || d.game !== 'terminus' || (!d.sol && !d.vesper)) { fail('That file is not a Terminus save.'); return; }
      done(() => {
        const s = ls(); clearAll();
        try { if (d.sol) s.setItem(SOL_KEY, d.sol); if (d.vesper) s.setItem(VES_KEY, d.vesper); if (d.crossing) s.setItem(CROSS_KEY, d.crossing); s.setItem(OPEN_KEY, d.open === 'vesper' && d.vesper ? 'vesper' : d.open === 'crossing' && d.crossing ? 'crossing' : 'sol'); }
        catch (e) { fail('This device has no room for that save.'); return; }
        location.reload();
      });
    };
    r.readAsText(f);
  };
  inp.click();
}
