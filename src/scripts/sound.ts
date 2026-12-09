/* Page-transition sounds — synthesized with Web Audio (no audio files).
 * Off by default. "out" plays when leaving a page, "in" when the next one
 * appears. Both are soft, filtered sweeps (no harsh static).
 * Browsers only allow audio after a gesture; if the new page isn't allowed
 * to play yet, the "in" sound is skipped rather than played late. */

let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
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

/** leaving: soft falling "whoomp" */
function playOut(c: AudioContext) {
  const t = c.currentTime + 0.005;
  sweep(c, t, 520, 110, 0.28, 0.16);
  sweep(c, t, 260, 70, 0.3, 0.08, 'triangle');
  whoosh(c, t, 2200, 300, 0.26, 0.06);
}

/** arriving: matching soft rise */
function playIn(c: AudioContext) {
  const t = c.currentTime + 0.005;
  sweep(c, t, 140, 440, 0.3, 0.12);
  sweep(c, t, 70, 220, 0.32, 0.06, 'triangle');
  whoosh(c, t, 300, 1800, 0.28, 0.04);
}

function play(fn: (c: AudioContext) => void, maxDelayMs = Infinity) {
  const c = ensure();
  if (!c || !bus) return;
  if (c.state === 'running') return fn(c);
  const t0 = performance.now();
  c.resume().then(() => { if (performance.now() - t0 < maxDelayMs) fn(c); }).catch(() => {});
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (!on) ctx?.suspend().catch(() => {});
}

export const sfx = {
  nav: () => play(playOut),
  arrive: () => play(playIn, 350), // skip if the browser hasn't allowed audio yet
  preview: () => play(playIn),
};
