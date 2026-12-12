// Shared UI/camera state (not saved).
export const App = {
  tab: 'base',
  baseScroll: 0, baseSel: -1,
  flightMode: 'controls',            // 'controls' | 'node'
  cam: { mode: 'close', zoom: 1e-5, closeMul: 1, scale: 1, rot: 0, focus: null, off: { x: 0, y: 0 }, autoMap: false },
  warpTo: null,                      // auto-warp target time
  approach: null,                    // closest approach result for drawing
  hits: [],
  W: 1, H: 1, dpr: 1,
};
