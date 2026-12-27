// Grim Frontier: in-game reports (a bug or an idea, sent from the phone while playing).
// The Report button (the flag in the top bar, or Menu > Report) takes a screenshot of the whole screen first, then asks
// for a short note. Sending hands two files to the phone's share sheet (pick Google Drive or Gmail):
//   gf-report-<time>.png   the screenshot, HUD and panels included
//   gf-report-<time>.json  everything needed to look into it: the note, version, device, what was on screen (tab,
//                          watched craft, camera, time speed), the last ~200 things that happened (taps, tab changes,
//                          mission events, toasts, errors and warnings), small stills of the last ~12 seconds, and the
//                          whole save, so the moment can be loaded and replayed
// Reports are kept on the phone (IndexedDB) until sent, and can be sent again or deleted from Menu > Reports.
// Nothing here holds a key or sends anything by itself: the repo is public, so the phone's own apps do the sending.
import { SYS } from './data.js';
import { App } from './app.js';
import { G } from './state.js';
import { VERSION } from './data.js';
import * as St from './state.js';
import { modal, toast } from './ui.js';
import * as PL from './playlog.js';

// ---------------------------------------------------------------- the log: the last few hundred things that happened
const LOG = [], LOG_MAX = 220;
export function log(kind, msg) {
  LOG.push({ t: Date.now(), ut: G.S && G.S.ut != null ? Math.round(G.S.ut) : null, kind, msg: String(msg).slice(0, 300) });
  if (LOG.length > LOG_MAX) LOG.shift();
  PL.add(kind, msg);                        // (and into the play log kept on the phone)
}
let hooked = false;
export function install() {
  if (hooked) return; hooked = true;
  PL.start();
  for (const lvl of ['error', 'warn']) {
    const o = console[lvl].bind(console);
    console[lvl] = (...a) => { try { log(lvl, a.map(x => x && x.stack ? x.stack : String(x)).join(' ')); } catch (e) {} o(...a); };
  }
  addEventListener('error', e => log('error', `${e.message} @ ${(e.filename || '').split('/').pop()}:${e.lineno}:${e.colno}`));
  addEventListener('unhandledrejection', e => log('error', 'unhandled: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));
  // taps: what was pressed (its id, label or text), so a report says what led up to it
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button, [role=button], .pcard, .mrow, a');
    if (!b) return;
    const name = b.id || b.getAttribute('aria-label') || (b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    log('tap', name + (b.className ? ` (${String(b.className).split(' ')[0]})` : ''));
  }, true);
  setInterval(still, 2000);
}

// ---------------------------------------------------------------- the last ~12 seconds: a small still every 2 s
const STILLS = [], STILL_MAX = 6;
let stillCv = null;
function still() {
  try {
    if (document.hidden) return;
    const c = document.getElementById('cv'); if (!c || !c.width) return;
    const w = 160, h = Math.round(w * c.height / c.width);
    stillCv = stillCv || document.createElement('canvas'); stillCv.width = w; stillCv.height = h;
    stillCv.getContext('2d').drawImage(c, 0, 0, w, h);
    STILLS.push({ t: Date.now(), tab: App.tab, img: stillCv.toDataURL('image/jpeg', 0.6) });
    if (STILLS.length > STILL_MAX) STILLS.shift();
  } catch (e) { /* a tainted or lost canvas: skip this one */ }
}

// ---------------------------------------------------------------- the screenshot (whole screen, HTML included)
let h2c = null;
function loadShot() {
  if (window.html2canvas) return Promise.resolve(window.html2canvas);
  return h2c || (h2c = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'js/vendor/html2canvas.min.js';
    s.onload = () => ok(window.html2canvas); s.onerror = () => { h2c = null; no(new Error('screenshot tool did not load')); };
    document.head.appendChild(s);
  }));
}
async function screenshot() {
  const app = document.getElementById('app');
  try {
    const shot = await loadShot();
    const cv = await shot(app, { backgroundColor: '#07080c', scale: Math.min(2, devicePixelRatio || 1), logging: false, useCORS: true,
      ignoreElements: el => el.id === 'toast' });          // (not the report's own 'taking a screenshot' note)
    return await new Promise(r => cv.toBlob(r, 'image/png'));
  } catch (e) {
    // no luck with the whole page (offline before the tool was ever loaded, say): the game picture alone
    log('warn', 'report: full screenshot failed, game canvas only: ' + e.message);
    const c = document.getElementById('cv');
    return await new Promise(r => c.toBlob(r, 'image/png'));
  }
}

// ---------------------------------------------------------------- what was going on
// the crossing describes itself (it has no craft or camera); Sol and Vesper are the same game: system says which
export const hooks = { situation: null, save: null };
function situation() {
  if (hooks.situation) return hooks.situation();
  const S = G.S, v = St.active(), c = App.cam || {};
  const craft = v && {
    id: v.id, name: v.name, kind: v.kind, mode: v.mode, body: v.body, rocket: v.rocket, parts: v.parts && v.parts.length,
    mission: v.mission && { dest: v.mission.dest, payload: v.mission.payload, step: v.mission.step, gate: !!v.mission.gate, site: v.mission.site },
    surf: v.surf, scrap: v.scrap || null,
  };
  return {
    system: SYS, tab: App.tab, ut: S.ut, rate: App.rate, warp: S.warp, autoWarp: S.autoWarp,
    gov: App.gov ? { ...App.gov, flying: (App.gov.flying || []).map(x => x && (x.name || x.id)) } : null,
    camera: { mode: c.mode, focus: c.focus, scale: c.scale, zoom: c.zoom, rot: c.rot, closeMul: c.closeMul, warpMap: c.warpMap },
    watching: craft,
    flying: S.vessels.filter(x => x.kind === 'ship' && x.mission && !x.gone).map(x => ({ id: x.id, name: x.name, dest: x.mission.dest, step: x.mission.step, gate: !!x.mission.gate })),
    modalOpen: !document.getElementById('modal').hidden,
    goal: S.goal,
  };
}
function device() {
  return { ua: navigator.userAgent, screen: [screen.width, screen.height], view: [innerWidth, innerHeight], dpr: devicePixelRatio,
    standalone: matchMedia('(display-mode: standalone)').matches, lang: navigator.language };
}

// ---------------------------------------------------------------- storage on the phone until sent (IndexedDB)
const DB = 'gf-reports', STORE = 'r';
function db() {
  return new Promise((ok, no) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE, { keyPath: 'id' });
    q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
  });
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => { const t = d.transaction(STORE, mode), s = t.objectStore(STORE); const r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); });
}
const putR = r => tx('readwrite', s => s.put(r));
const delR = id => tx('readwrite', s => s.delete(id));
const allR = () => tx('readonly', s => s.getAll());

// ---------------------------------------------------------------- the report itself
const stamp = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
function files(r) {
  const base = `gf-report-${stamp(r.t)}`;
  const data = { ...r.data, note: r.note, type: r.type, id: r.id, sent: undefined };
  return [
    ...(r.png && r.shot !== false ? [new File([r.png], base + '.png', { type: 'image/png' })] : []),
    // (.txt, not .json: Chrome on Android only shares pictures, video, audio, PDF and plain text, and refuses the
    // whole share for anything else)
    new File([JSON.stringify(data)], base + '.txt', { type: 'text/plain' }),
  ];
}
function title(r) { return `Terminus ${r.type === 'idea' ? 'idea' : 'bug'} report ${stamp(r.t)}`; }
// Share straight from the tap: the share sheet needs the tap to be recent, so nothing is awaited before it opens
// (the report is stored at the same time). If the phone won't share, both files are downloaded instead.
async function send(r) {
  const fs = files(r), text = `${title(r)} (v${r.data.version})\n\n${r.note || '(no note)'}`;
  const stored = putR(r).catch(e => log('warn', 'report not stored: ' + e));
  const download = () => { for (const f of fs) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); } };
  let how = 'shared';
  try {
    if (navigator.canShare && navigator.canShare({ files: fs })) await navigator.share({ files: fs, text });
    else { download(); how = 'downloaded'; }
  } catch (e) {
    await stored;
    if (e && e.name === 'AbortError') { toast('Not sent: it is saved in Menu > Reports'); return; }
    r.err = `${e && e.name}: ${e && e.message}`; putR(r).catch(() => {});
    log('warn', 'report share failed: ' + r.err);
    try { download(); how = 'downloaded'; } catch (e2) { toast(`Could not share (${r.err}). Saved in Menu > Reports`); return; }
  }
  await stored;
  r.sent = Date.now(); await putR(r); log('report', how + ' ' + r.id);
  toast(how === 'shared' ? 'Report sent' : `Share menu refused (${r.err || 'not available'}). Saved to Downloads instead: upload the files to the Drive folder`, how === 'shared' ? 'good' : undefined);
}

let busy = false;
export async function openReport() {
  if (busy) return; busy = true;
  try {
    toast('Taking a screenshot…');
    const t = Date.now(), sit = situation();                    // (what was on screen at the moment of the press)
    const png = await screenshot();
    let save = null; try { if (hooks.save) save = hooks.save(); else { St.save(); save = localStorage.getItem(St.SAVE_KEY); } } catch (e) { log('warn', 'report: save not read ' + e); }
    const r = { id: 'r' + t, t, type: 'bug', note: '', png, data: {
      version: VERSION, at: new Date(t).toISOString(), device: device(), situation: sit, log: LOG.slice(), stills: STILLS.slice(), save,
    } };
    // the form
    const w = document.createElement('div'); w.className = 'report';
    const url = URL.createObjectURL(png);
    w.innerHTML = `<div class="rtype"><button class="seg on" data-t="bug">Bug</button><button class="seg" data-t="idea">Idea</button></div>
      <textarea rows="4" maxlength="2000" placeholder="What happened, or what you'd like (optional)"></textarea>
      <label class="rinc"><input type="checkbox" checked> Include screenshot</label>
      <img class="rshot" alt="screenshot" src="${url}">
      <p class="tip">Send opens your phone's share menu: pick Google Drive (your reports folder) or Gmail. <span class="ver">v${VERSION}</span></p>`;
    const ta = w.querySelector('textarea'), inc = w.querySelector('.rinc input'), shot = w.querySelector('.rshot');
    inc.addEventListener('change', () => { r.shot = inc.checked; shot.classList.toggle('off', !inc.checked); });
    w.querySelectorAll('.seg').forEach(b => b.addEventListener('click', () => { r.type = b.dataset.t; w.querySelectorAll('.seg').forEach(x => x.classList.toggle('on', x === b)); }));
    const keep = async () => { r.note = ta.value.trim(); await putR(r); };
    modal('Report', w, [
      { label: 'Cancel', cls: 'ghost', fn: () => { log('report', 'cancelled ' + r.id); setTimeout(() => URL.revokeObjectURL(url), 1000); } },
      { label: 'Save for later', cls: 'ghost', fn: async () => { await keep(); toast('Saved in Menu > Reports'); setTimeout(() => URL.revokeObjectURL(url), 60000); } },
      { label: 'Send', fn: () => { r.note = ta.value.trim(); send(r).finally(() => setTimeout(() => URL.revokeObjectURL(url), 60000)); } },
    ]);
    setTimeout(() => ta.focus(), 50);
    log('report', 'opened ' + r.id);
  } catch (e) {
    toast('Report failed: ' + e.message); log('error', 'report failed: ' + (e.stack || e));
  } finally { busy = false; }
}

// which reports have been reviewed: reports-done.json in the game's own files, updated with each release that deals
// with them (no account or key: it is just a public list of report ids). Done reports show what came of them and
// are cleared from the phone a few days after the phone first saw them done.
const DONE_KEEP = 3 * 86400e3;
async function doneList() {
  try { const r = await fetch('reports-done.json', { cache: 'no-cache' }); if (!r.ok) return null; const j = await r.json(); return new Map((j.done || []).map(x => [x.id, x])); }
  catch (e) { return null; }                  // (offline: nothing new to mark)
}
const esc = t => String(t || '').replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;');
const when = t => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
// Menu > Reports: not sent first, then sent and waiting for a look, then done (with a button to clear them now)
export async function openReports() {
  let rs = []; try { rs = (await allR()).sort((a, b) => b.t - a.t); } catch (e) { toast('Reports are not available here'); return; }
  const done = await doneList(), now = Date.now();
  if (done) for (const r of rs) { const d = done.get(r.id); if (d && !r.done) { r.done = { ...d, seen: now }; await putR(r).catch(() => {}); } }
  // done a few days ago: gone from the phone
  for (const r of rs.filter(r => r.done && now - r.done.seen > DONE_KEEP)) await delR(r.id).catch(() => {});
  rs = rs.filter(r => !(r.done && now - r.done.seen > DONE_KEEP));
  const unsent = rs.filter(r => !r.sent && !r.done), waiting = rs.filter(r => r.sent && !r.done), fin = rs.filter(r => r.done);
  const w = document.createElement('div'); w.className = 'reports';
  if (!rs.length) w.innerHTML = '<p class="tip">No reports. Press the flag at the top to make one.</p>';
  const sec = (title, n) => { const h = document.createElement('h4'); h.className = 'fsec'; h.innerHTML = `${title} <span>${n}</span>`; w.appendChild(h); };
  const row = (r, sub, buttons) => {
    const el = document.createElement('div'); el.className = 'mrow' + (r.done ? ' rdone' : '');
    el.innerHTML = `<span><b>${r.type === 'idea' ? 'Idea' : 'Bug'}</b> ${when(r.t)}<br><small>${esc(r.note || '(no note)').slice(0, 70)}${sub}</small></span>`;
    for (const [label, cls, fn] of buttons) { const b = document.createElement('button'); b.className = 'toggle' + (cls ? ' ' + cls : ''); b.textContent = label; b.addEventListener('click', fn); el.appendChild(b); }
    w.appendChild(el);
  };
  const del = r => () => delR(r.id).then(openReports);
  if (unsent.length) { sec('Not sent', unsent.length); for (const r of unsent) row(r, `${r.shot === false ? ' · no screenshot' : ''}${r.err ? `<br>last try: ${esc(r.err)}` : ''}`, [['SEND', 'on', () => send(r).then(openReports)], ['DELETE', '', del(r)]]); }
  if (waiting.length) { sec('Sent · waiting for a look', waiting.length); for (const r of waiting) row(r, '', [['DELETE', '', del(r)]]); }
  if (fin.length) {
    sec('Done', fin.length);
    for (const r of fin) row(r, `<br><b class="rok">${r.done.status === 'fixed' ? `Fixed${r.done.v ? ' in v' + esc(r.done.v) : ''}` : r.done.status === 'test' ? 'Test: nothing to fix' : esc(r.done.status)}</b>${r.done.what ? ' · ' + esc(r.done.what) : ''}`, []);
    const c = document.createElement('button'); c.className = 'toggle'; c.textContent = 'CLEAR DONE'; c.style.marginTop = '8px';
    c.addEventListener('click', async () => { for (const r of fin) await delR(r.id).catch(() => {}); openReports(); });
    w.appendChild(c);
    const p = document.createElement('p'); p.className = 'tip'; p.textContent = 'Done reports clear themselves after a few days.'; w.appendChild(p);
  }
  modal('Reports', w, [{ label: 'New report', cls: 'ghost', fn: openReport }, { label: 'Close' }]);
}
export async function unsentCount() { try { return (await allR()).filter(r => !r.sent && !r.done).length; } catch (e) { return 0; } }
