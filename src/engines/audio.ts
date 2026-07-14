import type { SfxName } from '../types';

/**
 * Procedural audio engine. All sounds are synthesized with the Web Audio
 * API — no files, no copyrighted material. Starts muted; the context is
 * created lazily on the first user gesture that enables sound.
 */

interface SfxRecipe {
  (ctx: AudioContext, out: AudioNode, pitch: number, vol: number, pan: number): void;
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let effects: GainNode | null = null;
let ambient: GainNode | null = null;

let state = {
  enabled: false,
  masterVol: 0.8,
  effectsVol: 0.8,
  ambientVol: 0.5,
  quiet: false,
};

const listeners = new Set<() => void>();
export function subscribeAudio(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function notify() { listeners.forEach((f) => f()); }

export function getAudioState() {
  return state;
}

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as any).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  effects = ctx.createGain();
  ambient = ctx.createGain();
  effects.connect(master);
  ambient.connect(master);
  master.connect(ctx.destination);
  applyVolumes();
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else if (state.enabled) ctx.resume();
  });
  return ctx;
}

function applyVolumes() {
  if (!ctx || !master || !effects || !ambient) return;
  const q = state.quiet ? 0.3 : 1;
  master.gain.setTargetAtTime(state.enabled ? state.masterVol * q : 0, ctx.currentTime, 0.03);
  effects.gain.setTargetAtTime(state.effectsVol, ctx.currentTime, 0.03);
  ambient.gain.setTargetAtTime(state.ambientVol, ctx.currentTime, 0.03);
}

export function setAudio(partial: Partial<typeof state>) {
  state = { ...state, ...partial };
  if (state.enabled) {
    const c = ensureCtx();
    if (c && c.state === 'suspended') c.resume();
  }
  applyVolumes();
  try {
    localStorage.setItem('sl:audio', JSON.stringify(state));
  } catch { /* ignore */ }
  notify();
}

export function loadAudioSettings() {
  try {
    const raw = localStorage.getItem('sl:audio');
    if (raw) {
      const saved = JSON.parse(raw);
      // Sound always starts muted (autoplay policies) but volumes persist.
      state = { ...state, ...saved, enabled: false };
    }
  } catch { /* ignore */ }
}

/** Cheap noise buffer, cached. */
let noiseBuf: AudioBuffer | null = null;
function getNoise(c: AudioContext) {
  if (noiseBuf) return noiseBuf;
  noiseBuf = c.createBuffer(1, c.sampleRate * 1, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

function env(c: AudioContext, g: GainNode, vol: number, a: number, d: number) {
  const t = c.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone(
  c: AudioContext, out: AudioNode, type: OscillatorType, freq: number,
  vol: number, a: number, d: number, slideTo?: number
) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + a + d);
  env(c, g, vol, a, d);
  o.connect(g).connect(out);
  o.start();
  o.stop(c.currentTime + a + d + 0.05);
}

function noise(
  c: AudioContext, out: AudioNode, vol: number, a: number, d: number,
  filterType: BiquadFilterType = 'lowpass', freq = 1200, q = 0.8
) {
  const src = c.createBufferSource();
  src.buffer = getNoise(c);
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = filterType;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  env(c, g, vol, a, d);
  src.connect(f).connect(g).connect(out);
  src.start();
  src.stop(c.currentTime + a + d + 0.05);
}

const recipes: Record<SfxName, SfxRecipe> = {
  pop: (c, o, p, v) => tone(c, o, 'sine', 420 * p, 0.5 * v, 0.004, 0.09, 130 * p),
  bubble: (c, o, p, v) => tone(c, o, 'sine', 220 * p, 0.35 * v, 0.01, 0.14, 520 * p),
  click: (c, o, p, v) => {
    tone(c, o, 'square', 1800 * p, 0.12 * v, 0.001, 0.025);
    noise(c, o, 0.15 * v, 0.001, 0.03, 'highpass', 3000);
  },
  tap: (c, o, p, v) => tone(c, o, 'sine', 700 * p, 0.25 * v, 0.002, 0.05, 300 * p),
  thud: (c, o, p, v) => {
    tone(c, o, 'sine', 110 * p, 0.6 * v, 0.004, 0.15, 45 * p);
    noise(c, o, 0.12 * v, 0.002, 0.08, 'lowpass', 400);
  },
  snap: (c, o, p, v) => {
    noise(c, o, 0.5 * v, 0.001, 0.05, 'bandpass', 2500 * p, 2);
    tone(c, o, 'triangle', 500 * p, 0.3 * v, 0.001, 0.06, 150);
  },
  tear: (c, o, p, v) => noise(c, o, 0.35 * v, 0.01, 0.22, 'bandpass', 1800 * p, 1.2),
  slice: (c, o, p, v) => {
    noise(c, o, 0.25 * v, 0.005, 0.12, 'highpass', 2400 * p);
    tone(c, o, 'sine', 900 * p, 0.1 * v, 0.005, 0.1, 300);
  },
  squish: (c, o, p, v) => noise(c, o, 0.3 * v, 0.02, 0.16, 'lowpass', 700 * p, 1.5),
  splash: (c, o, p, v) => noise(c, o, 0.3 * v, 0.02, 0.3, 'bandpass', 1000 * p, 0.8),
  drip: (c, o, p, v) => tone(c, o, 'sine', 600 * p, 0.3 * v, 0.005, 0.12, 1200 * p),
  whoosh: (c, o, p, v) => noise(c, o, 0.25 * v, 0.06, 0.3, 'bandpass', 600 * p, 1),
  spray: (c, o, p, v) => noise(c, o, 0.2 * v, 0.01, 0.2, 'highpass', 4000 * p),
  scrape: (c, o, p, v) => noise(c, o, 0.2 * v, 0.02, 0.18, 'bandpass', 1400 * p, 3),
  sand: (c, o, p, v) => noise(c, o, 0.18 * v, 0.02, 0.2, 'highpass', 2500 * p, 0.5),
  chime: (c, o, p, v) => {
    tone(c, o, 'sine', 880 * p, 0.25 * v, 0.005, 0.6);
    tone(c, o, 'sine', 1320 * p, 0.12 * v, 0.005, 0.5);
  },
  ding: (c, o, p, v) => {
    tone(c, o, 'triangle', 1040 * p, 0.25 * v, 0.003, 0.4);
    tone(c, o, 'sine', 2080 * p, 0.08 * v, 0.003, 0.3);
  },
  crack: (c, o, p, v) => {
    noise(c, o, 0.45 * v, 0.001, 0.08, 'bandpass', 3200 * p, 1.5);
    tone(c, o, 'square', 220 * p, 0.15 * v, 0.001, 0.05, 80);
  },
  crumble: (c, o, p, v) => noise(c, o, 0.25 * v, 0.02, 0.25, 'lowpass', 1500 * p, 1),
  boing: (c, o, p, v) => tone(c, o, 'sine', 180 * p, 0.35 * v, 0.01, 0.3, 90 * p),
  clack: (c, o, p, v) => {
    tone(c, o, 'square', 900 * p, 0.2 * v, 0.001, 0.04, 400);
    noise(c, o, 0.2 * v, 0.001, 0.04, 'bandpass', 2000, 1.5);
  },
  key: (c, o, p, v) => {
    tone(c, o, 'square', 1300 * p, 0.1 * v, 0.001, 0.03);
    noise(c, o, 0.25 * v, 0.001, 0.045, 'bandpass', 3500 * p, 1.2);
    tone(c, o, 'sine', 160 * p, 0.2 * v, 0.002, 0.05, 90);
  },
  zip: (c, o, p, v) => noise(c, o, 0.25 * v, 0.01, 0.12, 'bandpass', 2200 * p, 4),
  ratchet: (c, o, p, v) => {
    tone(c, o, 'square', 620 * p, 0.15 * v, 0.001, 0.03, 300);
    noise(c, o, 0.12 * v, 0.001, 0.03, 'highpass', 2500);
  },
  success: (c, o, p, v) => {
    tone(c, o, 'sine', 523 * p, 0.22 * v, 0.01, 0.25);
    setTimeout(() => ctx && effects && tone(ctx, effects, 'sine', 659 * p, 0.22 * v, 0.01, 0.25), 90);
    setTimeout(() => ctx && effects && tone(ctx, effects, 'sine', 784 * p, 0.25 * v, 0.01, 0.45), 180);
  },
  sparkle: (c, o, p, v) => {
    tone(c, o, 'sine', 1760 * p, 0.12 * v, 0.002, 0.2);
    tone(c, o, 'sine', 2637 * p, 0.07 * v, 0.002, 0.25);
  },
  swoosh: (c, o, p, v) => noise(c, o, 0.2 * v, 0.08, 0.25, 'lowpass', 900 * p, 1),
};

let lastPlay: Record<string, number> = {};

export function playSfx(
  name: SfxName,
  opts: { pitch?: number; volume?: number; pan?: number } = {}
) {
  if (!state.enabled) return;
  const c = ensureCtx();
  if (!c || !effects || document.hidden) return;
  // Rate-limit identical sounds to avoid harsh stacking.
  const now = performance.now();
  if (lastPlay[name] && now - lastPlay[name] < 18) return;
  lastPlay[name] = now;
  // Slight random pitch jitter so repeats never grate.
  const pitch = (opts.pitch ?? 1) * (0.94 + Math.random() * 0.12);
  const vol = Math.min(1.5, opts.volume ?? 1);
  let out: AudioNode = effects;
  if (opts.pan && c.createStereoPanner) {
    const pn = c.createStereoPanner();
    pn.pan.value = Math.max(-1, Math.min(1, opts.pan));
    pn.connect(effects);
    out = pn;
  }
  try {
    recipes[name](c, out, pitch, vol, opts.pan ?? 0);
  } catch { /* never crash a toy over audio */ }
}

/** Count of active nodes is approximated for diagnostics. */
export function audioDiagnostics() {
  return {
    contextState: ctx?.state ?? 'not created',
    enabled: state.enabled,
    quiet: state.quiet,
  };
}
