// Tiny synthesized sound: engine rumble + UI blips. Starts only after the first tap.
let ctx = null, noiseGain = null, noiseFilter = null, noiseBuf = null, subOsc = null, subGain = null;
export const audio = { enabled: true };
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  noiseFilter = ctx.createBiquadFilter(); noiseFilter.type = 'lowpass'; noiseFilter.frequency.value = 400;
  noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
  src.connect(noiseFilter).connect(noiseGain).connect(ctx.destination); src.start();
  noiseBuf = buf;
  // a sub-bass layer under the roar gives a big engine its weight
  subOsc = ctx.createOscillator(); subOsc.type = 'sine'; subOsc.frequency.value = 42;
  subGain = ctx.createGain(); subGain.gain.value = 0; subOsc.connect(subGain).connect(ctx.destination); subOsc.start();
}
// a one-shot burst of filtered noise (hiss, thud, clank)
function noise(dur, freq, q = 1, vol = 0.1, type = 'bandpass', delay = 0, attack = 0.005) {
  if (!ctx || !audio.enabled || !noiseBuf) return;
  const t0 = ctx.currentTime + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(ctx.destination); src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05);
}
export function engine(level, air) {
  if (!ctx || !noiseGain) return;
  const g = audio.enabled ? Math.min(0.5, level * (0.15 + 0.35 * air)) : 0;
  noiseGain.gain.setTargetAtTime(g, ctx.currentTime, 0.08);
  noiseFilter.frequency.setTargetAtTime(200 + 600 * air * level, ctx.currentTime, 0.1);
  if (subGain) subGain.gain.setTargetAtTime(audio.enabled ? Math.min(0.22, level * 0.25 * (0.3 + 0.7 * air)) : 0, ctx.currentTime, 0.12);
}
function tone(f, dur, type = 'sine', vol = 0.1, slide = 0, delay = 0) {
  if (!ctx || !audio.enabled) return;
  const t0 = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
// ---- one-shot effects bus: a dry path plus a short generated room/space reverb, so hits have a tail instead of
// stopping dead; white noise for cracks and hiss (the brown buffer above is for rumble)
let fx = null, whiteBuf = null;
function bus() {
  if (fx && fx.ctx === ctx) return fx.in;
  const inp = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), cv = ctx.createConvolver();
  const n = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 3.2) * (t < 0.01 ? t / 0.01 : 1); } }
  cv.buffer = ir; dry.gain.value = 0.85; wet.gain.value = 0.32;
  inp.connect(dry).connect(ctx.destination); inp.connect(cv).connect(wet).connect(ctx.destination);
  const len = ctx.sampleRate * 2; whiteBuf = ctx.createBuffer(1, len, ctx.sampleRate); const w = whiteBuf.getChannelData(0); for (let i = 0; i < len; i++) w[i] = Math.random() * 2 - 1;
  fx = { ctx, in: inp }; return inp;
}
// soft clipping for weight on low hits
let clipCurve = null;
function clipper() { const ws = ctx.createWaveShaper(); if (!clipCurve) { clipCurve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; clipCurve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); } } ws.curve = clipCurve; return ws; }
// filtered noise whose filter sweeps from f0 to f1 (a burst that closes down, a hiss that fades out)
function sweep(dur, f0, f1, vol, type = 'lowpass', delay = 0, attack = 0.004, q = 0.7, white = true) {
  if (!ctx || !audio.enabled) return;
  const out = bus(), t0 = ctx.currentTime + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = white ? whiteBuf : noiseBuf; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(out); src.start(t0, Math.random() * 1.2); src.stop(t0 + dur + 0.05);
}
// a pitched thump falling in pitch, through a soft clipper
function thump(f0, f1, dur, vol, delay = 0) {
  if (!ctx || !audio.enabled) return;
  const out = bus(), t0 = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(), c = clipper();
  o.type = 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur * 0.7);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(c).connect(g).connect(out); o.start(t0); o.stop(t0 + dur + 0.05);
}
// struck metal: inharmonic partials, the high ones dying first
function ring(base, dur, vol, delay = 0, ratios = [1, 2.32, 4.25, 6.63, 9.38]) {
  if (!ctx || !audio.enabled) return;
  const out = bus(), t0 = ctx.currentTime + delay;
  ratios.forEach((r, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), d = dur / (1 + i * 0.7);
    o.type = 'sine'; o.frequency.value = base * r * (1 + (Math.random() - 0.5) * 0.004);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol / (1 + i * 0.6), t0 + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g).connect(out); o.start(t0); o.stop(t0 + d + 0.05);
  });
}
// render one effect offline (for listening to it outside the game: dev tools)
export async function renderSfx(name, secs = 3) {
  const sr = 44100, off = new OfflineAudioContext(2, sr * secs, sr), save = { ctx, noiseBuf, fx, whiteBuf, en: audio.enabled };
  ctx = off; fx = null; audio.enabled = true;
  const len = sr * 2, buf = off.createBuffer(1, len, sr), d = buf.getChannelData(0); let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  noiseBuf = buf;
  try { sfx[name](); } finally { ctx = save.ctx; noiseBuf = save.noiseBuf; fx = save.fx; whiteBuf = save.whiteBuf; audio.enabled = save.en; }
  return off.startRendering();
}
export const sfx = {
  click: () => tone(720, 0.04, 'sine', 0.05),
  stage: () => sfx.sep(),
  deploy: () => { tone(500, 0.1, 'triangle', 0.07); tone(800, 0.12, 'triangle', 0.06, 0, 0.08); },
  // build / upgrade: a solid clank of something set in place, then a bright rising chime (a major sixth up), warm
  // and positive, with a little shimmer on top
  build: () => { thump(110, 60, 0.16, 0.2); ring(300, 0.4, 0.022, 0.002);
    for (const [f, d] of [[392, 0.05], [659.3, 0.13]]) { tone(f, 0.6, 'sine', 0.065, 0, d); tone(f / 2, 0.5, 'sine', 0.03, 0, d); tone(f * 2, 0.25, 'triangle', 0.008, 0, d); }
    sweep(0.35, 7000, 4000, 0.012, 'bandpass', 0.12, 0.02, 1.5); },
  done: () => { tone(660, 0.1, 'sine', 0.07); tone(990, 0.15, 'sine', 0.07, 0, 0.09); },
  goal: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'sine', 0.07, 0, i * 0.09)),
  beep: () => { tone(880, 0.07, 'sine', 0.06); tone(880, 0.07, 'sine', 0.06, 0, 0.14); },
  tick: () => tone(1200, 0.03, 'sine', 0.04),
  no: () => { tone(220, 0.09, 'triangle', 0.05, -30); tone(165, 0.14, 'triangle', 0.05, -20, 0.08); },
  // a crash: a hard crack, the fireball's roar closing down from bright to dull, a heavy low thud with weight, a long
  // rolling rumble, and pieces clattering down in the seconds after
  boom: () => { sweep(0.12, 4500, 1500, 0.12, 'lowpass', 0, 0.006);
    sweep(1.3, 2600, 220, 0.2, 'lowpass', 0.01, 0.02, 0.5);
    thump(70, 30, 1.2, 0.3, 0.0);
    sweep(3.4, 220, 55, 0.24, 'lowpass', 0.05, 0.12, 0.6, false);
    for (let i = 0; i < 7; i++) { const d = 0.4 + Math.random() * 1.8; sweep(0.05 + Math.random() * 0.07, 2000 + Math.random() * 2000, 800, 0.02 + Math.random() * 0.03, 'bandpass', d, 0.002, 1.2); if (Math.random() < 0.35) ring(300 + Math.random() * 500, 0.25, 0.012, d); } },
  count: () => tone(1000, 0.06, 'sine', 0.05),
  ignition: () => { noise(2.2, 120, 0.6, 0.18, 'lowpass', 0, 0.6); tone(55, 2.2, 'sine', 0.12, 20); },
  // stage separation: the pyro bolts fire (a sharp, muffled crack and a deep thud through the structure), the
  // interstage rings like struck metal as it lets go, and the springs and cold-gas pushers hiss it apart
  sep: () => {
    // mechanical: the separation nuts fire as a tight double click, the clamp band snaps open with a metallic clank
    // and a short spring twang, the pushers shove (a low knock), and the latches rattle as the stages part
    sweep(0.03, 7000, 2500, 0.16, 'highpass', 0, 0.001); sweep(0.03, 7000, 2500, 0.13, 'highpass', 0.045, 0.001);
    ring(312, 0.45, 0.05, 0.05, [1, 1.47, 2.09, 2.83, 3.71]);
    thump(95, 55, 0.22, 0.26, 0.06);
    { const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + 0.08, out = bus(); o.type = 'triangle'; o.frequency.setValueAtTime(420, t0); o.frequency.exponentialRampToValueAtTime(180, t0 + 0.35);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.025, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4); o.connect(g).connect(out); o.start(t0); o.stop(t0 + 0.45); }
    for (let i = 0; i < 5; i++) sweep(0.02, 4000, 2000, 0.03, 'bandpass', 0.14 + i * 0.035 + Math.random() * 0.01, 0.001, 2);
    sweep(0.5, 3000, 900, 0.018, 'bandpass', 0.2, 0.05, 0.8); },
  fairing: () => { for (let i = 0; i < 4; i++) sweep(0.04, 6000, 2000, 0.09, 'lowpass', i * 0.05, 0.001); thump(140, 60, 0.25, 0.18); ring(150, 1.1, 0.018, 0.05, [1, 1.53, 2.71, 3.9]); sweep(1.2, 3500, 1200, 0.025, 'bandpass', 0.15, 0.2, 0.7); },
  rcs: () => noise(0.18, 3800, 1.2, 0.035, 'bandpass', 0, 0.01),
  touchdown: () => { noise(0.4, 140, 0.8, 0.2, 'lowpass'); tone(70, 0.3, 'sine', 0.08, -20); },
  // docking: the capture latches clunk home, the ring rings briefly, then the seal's hiss
  dock: () => { thump(160, 70, 0.22, 0.25); sweep(0.04, 5000, 1500, 0.12, 'lowpass', 0, 0.001); ring(240, 0.6, 0.025, 0.005);
    thump(150, 70, 0.18, 0.16, 0.22); sweep(0.03, 5000, 1500, 0.08, 'lowpass', 0.22, 0.001); sweep(0.8, 4000, 1800, 0.03, 'bandpass', 0.35, 0.08); },
  arrive: () => [784, 988, 1175].forEach((f, i) => tone(f, 0.22, 'triangle', 0.05, 0, i * 0.08)),
  gate: () => { tone(660, 0.09, 'sine', 0.06); tone(880, 0.14, 'sine', 0.06, 0, 0.11); },
  section: () => { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.06, 0, i * 0.12)); tone(98, 1.6, 'sine', 0.08, 0, 0.1); },
};

// ---------------------------------------------------------------- ambient music: slow generative pads and distant chimes
let mus = null;
const CHORDS = [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [41, 48, 53, 57, 64], [48, 55, 60, 62, 67], [45, 52, 57, 60, 64]];
const BELLS = [74, 76, 79, 81, 84, 86, 88];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
export function music(on) {
  if (!ctx) return;
  if (!on) { if (mus) { mus.out.gain.setTargetAtTime(0, ctx.currentTime, 1.5); clearInterval(mus.timer); const m = mus; setTimeout(() => m.out.disconnect(), 6000); mus = null; } return; }
  if (mus) return;
  const out = ctx.createGain(); out.gain.value = 0; out.gain.setTargetAtTime(0.9, ctx.currentTime, 3);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 0.3;
  // a long feedback echo stands in for a big reverb
  const dl = ctx.createDelay(2), fb = ctx.createGain(), wet = ctx.createGain();
  dl.delayTime.value = 0.61; fb.gain.value = 0.55; wet.gain.value = 0.45;
  lp.connect(out); lp.connect(dl); dl.connect(fb).connect(dl); dl.connect(wet).connect(out);
  out.connect(ctx.destination);
  mus = { out, lp, i: 0, next: ctx.currentTime + 0.5, timer: 0 };
  const pad = (f, t0, dur, vol) => {
    for (const det of [-4, 4]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = det < 0 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = det;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.35); g.gain.linearRampToValueAtTime(0, t0 + dur);
      o.connect(g).connect(lp); o.start(t0); o.stop(t0 + dur + 0.1);
    }
  };
  const bell = (f, t0) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.018, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 4);
    o.connect(g).connect(lp); o.start(t0); o.stop(t0 + 4.2);
  };
  const step = () => {
    if (!mus || !audio.enabled) return;
    while (mus.next < ctx.currentTime + 1) {
      const t0 = mus.next, ch = CHORDS[mus.i % CHORDS.length], dur = 14;
      ch.forEach((m, k) => pad(hz(m - 12 * (k === 0 ? 1 : 0)), t0 + k * 0.4, dur, k === 0 ? 0.03 : 0.014));
      for (let j = 0; j < 3; j++) if (Math.random() < 0.6) bell(hz(BELLS[(Math.random() * BELLS.length) | 0]), t0 + 2 + Math.random() * 9);
      mus.i += Math.random() < 0.8 ? 1 : 2;
      mus.next += 11;
    }
  };
  step(); mus.timer = setInterval(step, 1000);
}
