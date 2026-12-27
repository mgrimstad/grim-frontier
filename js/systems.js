// Star systems: Sol and Vesper are one game. Vesper runs the very same code on its own worlds (see the Vesper
// section of data.js); this file renames what the page shows as it is shown, so every panel, toast, sheet and page
// of Sol's reads in Vesper's words (Terra → Solace, metal → glass, Station Alpha → Skydock, the Ark → Perpetua).
// Text is renamed once, where it lands on the page: no screen keeps two copies of its wording.
import { SYS, T } from './data.js';

export function installRenames(root = document.body) {
  if (SYS !== 'vesper' || typeof MutationObserver === 'undefined') return;
  const fix = n => { const v = n.nodeValue; if (!v || !/[A-Za-z]/.test(v)) return; const w = T(v); if (w !== v) n.nodeValue = w; };
  const walk = el => {
    if (el.nodeType === 3) { fix(el); return; }
    if (el.nodeType !== 1) return;
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) fix(n);
    for (const a of ['aria-label', 'title', 'placeholder']) if (el.hasAttribute && el.hasAttribute(a)) { const v = el.getAttribute(a), w = T(v); if (w !== v) el.setAttribute(a, w); }
  };
  walk(root); document.title = T(document.title);
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') fix(m.target);
      else for (const n of m.addedNodes) walk(n);
    }
  }).observe(root, { childList: true, subtree: true, characterData: true });
}
