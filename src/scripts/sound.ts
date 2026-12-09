/* Interaction + page-transition sounds — synthesized with Web Audio (no audio files).
 * Off by default. "out" plays when leaving a page, "in" when the next one
 * appears. Both are soft, filtered sweeps (no harsh static).
 * Browsers only allow audio after a gesture; if the new page isn't allowed
 * to play yet, the "in" sound is skipped rather than played late. */

let ctx: AudioContext | null = null;
let bus: GainNode | null = null;   // transitions (soft, lowpassed)
let uiBus: GainNode | null = null; // interaction clicks/blips (crisp)
let noiseBuf: AudioBuffer | null = null;
let enabled = false;

function ensure(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    // gentle master chain: lowpass takes the edge off, gain sets overall level
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 0.5;
    bus = ctx.createGain(); bus.gain.value = 0.8;
    bus.connect(lp).connect(ctx.destination);
    uiBus = ctx.createGain(); uiBus.gain.value = 0.9;
    uiBus.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

/** smooth gain envelope: soft attack, exponential release */
function env(g: GainNode, t: number, peak: number, attack: number, dur: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function sweep(c: AudioContext, t: number, from: number, to: number, dur: number, peak: number, type: OscillatorType = 'sine') {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, peak, 0.025, dur);
  o.connect(g).connect(bus!);
  o.start(t); o.stop(t + dur + 0.05);
}

function whoosh(c: AudioContext, t: number, from: number, to: number, dur: number, peak: number) {
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuf; src.loop = true;
  f.type = 'lowpass'; f.Q.value = 0.9;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, peak, 0.04, dur);
  src.connect(f).connect(g).connect(bus!);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
}

/** leaving: mechanical rotary switch — "ka-chunk" — then a short static tail as the screen drops */
function playOut(c: AudioContext) {
  click(c, 0.014, 2600, 0.55);                                   // detent click
  tone(c, 150, 0.05, { type: 'triangle', gain: 0.22 });           // body thunk
  click(c, 0.01, 3600, 0.32, 0.048);                              // second detent
  tone(c, 105, 0.06, { type: 'triangle', gain: 0.16, delay: 0.048 });
  whoosh(c, c.currentTime + 0.06, 2400, 700, 0.16, 0.05);         // static tail
}

/** arriving: scan line draws the page — soft crackle + rising tone, ending on a small tick */
function playIn(c: AudioContext) {
  const t = c.currentTime + 0.01;
  whoosh(c, t, 700, 3000, 0.42, 0.15);              // scan crackle following the sweep
  sweep(c, t, 260, 620, 0.4, 0.11);                 // phosphor charging up
  tone(c, 1400, 0.025, { gain: 0.09, delay: 0.44 }); // settle tick as the sweep lands
}

function play(fn: (c: AudioContext) => void, maxDelayMs = Infinity) {
  const c = ensure();
  if (!c || !bus) return;
  if (c.state === 'running') return fn(c);
  const t0 = performance.now();
  c.resume().then(() => { if (performance.now() - t0 < maxDelayMs) fn(c); }).catch(() => {});
}

/* ---------- interaction sounds ---------- */
const rand = (a: number, b: number) => a + Math.random() * (b - a);

type ToneOpts = { type?: OscillatorType; gain?: number; delay?: number };
function tone(c: AudioContext, freq: number, dur: number, o: ToneOpts = {}) {
  const t = c.currentTime + (o.delay ?? 0);
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.05, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(uiBus!);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function click(c: AudioContext, dur: number, freq: number, gain: number, delay = 0) {
  const t = c.currentTime + delay;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuf; src.loop = true;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.003);
  g.gain.setTargetAtTime(0.0001, t + dur * 0.8, dur * 0.06);
  src.connect(f).connect(g).connect(uiBus!);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}
/** UI sounds must be instant: if audio isn't unlocked within ~150 ms, drop the sound */
const ui = (fn: (c: AudioContext) => void) => () => play(fn, 150);

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (!on) ctx?.suspend().catch(() => {});
}

export const sfx = {
  nav: () => play(playOut),
  arrive: () => play(playIn, 350), // skip if the browser hasn't allowed audio yet
  preview: () => play(playIn),
  key: ui((c) => { click(c, 0.03, rand(1800, 3400), 0.45); tone(c, rand(380, 460), 0.03, { type: 'triangle', gain: 0.08 }); }),
  tick: ui((c) => tone(c, rand(1500, 1700), 0.03, { gain: 0.05 })),
  blip: ui((c) => tone(c, 1180, 0.05, { gain: 0.08 })),
  toggle: ui((c) => { tone(c, 700, 0.05, { gain: 0.09 }); tone(c, 1050, 0.06, { gain: 0.09, delay: 0.05 }); }),
  confirm: ui((c) => { tone(c, 660, 0.06, { gain: 0.09 }); tone(c, 990, 0.08, { gain: 0.09, delay: 0.06 }); }),
  error: ui((c) => { tone(c, 220, 0.16, { type: 'sawtooth', gain: 0.1 }); tone(c, 165, 0.18, { type: 'sawtooth', gain: 0.09, delay: 0.1 }); }),
};

/* unlock audio on the first gesture of each page, so the first click/key already makes sound */
const unlock = () => { if (enabled) ensure()?.resume().catch(() => {}); };
addEventListener('pointerdown', unlock, { capture: true });
addEventListener('keydown', unlock, { capture: true });
