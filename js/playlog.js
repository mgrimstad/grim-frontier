// Terminus: the play log. A quiet record, kept on the phone, of how the game is actually played, so it can be read
// later for what to build or fix next. Everything a report's short log sees goes in here too (taps, tab changes,
// mission events, toasts, errors, the app opening and closing), plus the player's own actions (launches, research,
// buildings) and a snapshot of the game every few minutes of play (stores, income, goal, colonies, the Ark).
// It lives in IndexedDB (gf-playlog), about the last 30 days and never more than 60,000 entries.
// Menu > Send play log hands everything since the last send to the phone's share sheet as one text file
// (terminus-playlog-<time>.txt, one JSON entry a line), the same way reports go to the Drive folder.
// Nothing here sends anything by itself or holds a key: the repo is public.
import { VERSION } from './data.js';

const DB = 'gf-playlog', STORE = 'e', SENT_KEY = 'gf-playlog-sent', KEEP_MS = 30 * 86400e3, MAX = 60000;
const SNAP_MS = 5 * 60e3;             // a snapshot every 5 minutes of play
// what each system says about itself in a snapshot (main.js sets it, for whichever system is open)
export const hooks = { snapshot: null, system: 'sol' };

let dbp = null;
function db() {
  return dbp || (dbp = new Promise((ok, no) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE, { keyPath: 'k', autoIncrement: true });
    q.onsuccess = () => ok(q.result); q.onerror = () => { dbp = null; no(q.error); };
  }));
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => { const t = d.transaction(STORE, mode), s = t.objectStore(STORE); const r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); });
}

// entries are written in small batches (a tap must never wait on storage)
let queue = [], timer = 0, off = false;
const flush = () => {
  timer = 0; if (!queue.length || off) return;
  const batch = queue; queue = [];
  tx('readwrite', s => { for (const e of batch) s.add(e); }).catch(() => { off = true; });   // (no storage here, private mode say: stop trying)
};
export function add(kind, msg, data) {
  if (off) return;
  try {
    const e = { t: Date.now(), sys: hooks.system, kind, msg: String(msg == null ? '' : msg).slice(0, 300) };
    if (data !== undefined) e.d = data;
    queue.push(e);
    if (!timer) timer = setTimeout(flush, 1500);
    if (queue.length > 200) flush();
  } catch (err) { /* never let the log break the game */ }
}

// ---- sessions and snapshots
let sessionAt = 0, playMs = 0, lastTick = 0, snapAt = 0;
function snap(why) {
  try { add('snap', why, hooks.snapshot ? hooks.snapshot() : null); } catch (e) { add('snap', why + ' (failed: ' + e.message + ')'); }
}
function tick() {
  if (document.hidden) { lastTick = 0; return; }
  const now = Date.now();
  if (lastTick) playMs += Math.min(60e3, now - lastTick);
  lastTick = now;
  if (playMs - snapAt >= SNAP_MS) { snapAt = playMs; snap('every 5 min'); }
}
let started = false;
export function start() {
  if (started) return; started = true;
  sessionAt = Date.now(); lastTick = sessionAt;
  const away = +localStorage.getItem('gf-playlog-last') || 0;
  add('session', `start v${VERSION}${away ? ` · away ${Math.round((sessionAt - away) / 60e3)} min` : ''}`, { v: VERSION, view: [innerWidth, innerHeight], standalone: matchMedia('(display-mode: standalone)').matches });
  setTimeout(() => snap('session start'), 3000);
  setInterval(tick, 15e3);
  setInterval(() => { try { localStorage.setItem('gf-playlog-last', String(Date.now())); } catch (e) {} }, 60e3);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { tick(); snap('app closed'); add('session', `pause · ${Math.round(playMs / 60e3)} min played this session`); try { localStorage.setItem('gf-playlog-last', String(Date.now())); } catch (e) {} flush(); }
    else { lastTick = Date.now(); add('session', 'resume'); }
  });
  addEventListener('pagehide', flush);
  setTimeout(prune, 20e3);
}
// old entries go: older than 30 days, or past the cap
async function prune() {
  try {
    const cut = Date.now() - KEEP_MS;
    const n = await tx('readonly', s => s.count());
    let drop = Math.max(0, (n || 0) - MAX);
    await tx('readwrite', s => {
      const c = s.openCursor();
      c.onsuccess = () => { const cur = c.result; if (!cur) return; if (drop > 0 || cur.value.t < cut) { cur.delete(); drop--; cur.continue(); } };
      return c;
    });
  } catch (e) { /* next time */ }
}

// ---- sending
const stamp = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };
async function since(k) { return tx('readonly', s => s.getAll(IDBKeyRange.lowerBound(k, true))); }
export async function pending() { try { return await tx('readonly', s => s.count(IDBKeyRange.lowerBound(+localStorage.getItem(SENT_KEY) || 0, true))); } catch (e) { return 0; } }
// everything since the last send (or, with all, everything kept). The share has to start from the tap, so the
// entries are read first and the share sheet opened straight after.
export async function send(all, toast) {
  flush(); await new Promise(r => setTimeout(r, 50));
  let es = [];
  try { es = await since(all ? 0 : +localStorage.getItem(SENT_KEY) || 0); } catch (e) { toast('The play log is not available on this device'); return false; }
  if (!es.length) { toast('Nothing new in the play log since the last send'); return false; }
  snap('sent');
  const t = Date.now(), head = { log: 'terminus-playlog', v: VERSION, sent: new Date(t).toISOString(), from: new Date(es[0].t).toISOString(), entries: es.length,
    device: { ua: navigator.userAgent, view: [innerWidth, innerHeight], dpr: devicePixelRatio, lang: navigator.language }, tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
  const text = [JSON.stringify(head), ...es.map(e => JSON.stringify(e))].join('\n');
  const f = new File([text], `terminus-playlog-${stamp(t)}.txt`, { type: 'text/plain' });
  const mark = () => { try { localStorage.setItem(SENT_KEY, String(es[es.length - 1].k)); } catch (e) {} add('playlog', `sent ${es.length} entries`); };
  try {
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: `Terminus play log ${stamp(t)} (v${VERSION}, ${es.length} entries)` }); mark(); toast('Play log sent', 'good'); return true; }
  } catch (e) {
    if (e && e.name === 'AbortError') { toast('Not sent: try again from the menu'); return false; }
  }
  // no share sheet (a desktop browser): download it instead
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30e3); mark();
  toast('Play log saved to Downloads: upload it to the Drive folder');
  return true;
}
