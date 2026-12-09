/* CRT sound effects — all synthesized with Web Audio (no audio files).
 * Off by default. Browsers only allow audio after a click/keypress, so the
 * context is (re)unlocked on the first gesture of each page. */

type AC = AudioContext;
let ctx: AC | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let humNodes: { stop: () => void } | null = null;
let enabled = false;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function ensure(): AC | null {
  if (!enabled) return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
const live = () => (ctx && ctx.state === 'running' && enabled ? ctx : null);

type ToneOpts = { type?: OscillatorType; gain?: number; to?: number; delay?: number; attack?: number };
function tone(freq: number, dur: number, o: ToneOpts = {}) {
  const c = live(); if (!c || !master) return;
  const t = c.currentTime + (o.delay ?? 0);
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.05, t + (o.attack ?? 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

type NoiseOpts = { gain?: number; filter?: BiquadFilterType; freq?: number; q?: number; delay?: number; steps?: number };
function noise(dur: number, o: NoiseOpts = {}) {
  const c = live(); if (!c || !master || !noiseBuf) return;
  const t = c.currentTime + (o.delay ?? 0);
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuf; src.loop = true;
  f.type = o.filter ?? 'bandpass'; f.frequency.value = o.freq ?? 2000; f.Q.value = o.q ?? 0.8;
  const peak = o.gain ?? 0.1;
  g.gain.setValueAtTime(0.0001, t);
  if (o.steps) {
    // stepped, stuttering level — sounds like a signal dropping in and out
    for (let i = 0; i < o.steps; i++) g.gain.setValueAtTime(peak * rand(0.15, 1), t + (dur * i) / o.steps);
  } else g.gain.exponentialRampToValueAtTime(peak, t + 0.003);
  g.gain.setTargetAtTime(0.0001, t + dur * 0.8, dur * 0.06);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}

function startHum() {
  const c = live(); if (!c || !master || humNodes) return;
  // mains buzz: a 60 Hz sawtooth is rich in 120/180/240 Hz harmonics, which small speakers can play
  const g = c.createGain(); g.gain.value = 0;
  g.gain.linearRampToValueAtTime(0.07, c.currentTime + 1.2);
  const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 60;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.7;
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
  o.connect(lp).connect(hp).connect(g).connect(master); o.start();
  humNodes = { stop: () => { o.stop(); g.disconnect(); } };
}
function stopHum() { humNodes?.stop(); humNodes = null; }

/* ---------- public API ---------- */
export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (on) { ensure(); if (live()) startHum(); }
  else { stopHum(); ctx?.suspend().catch(() => {}); }
}
export const soundOn = () => enabled;

export const sfx = {
  key() { noise(0.03, { freq: rand(1800, 3400), q: 1.2, gain: 0.45 }); tone(rand(380, 460), 0.03, { type: 'triangle', gain: 0.08 }); },
  tick() { tone(rand(1500, 1700), 0.03, { gain: 0.05 }); },
  blip() { tone(1180, 0.05, { gain: 0.08 }); },
  toggle() { tone(700, 0.05, { gain: 0.09 }); tone(1050, 0.06, { gain: 0.09, delay: 0.05 }); },
  confirm() { tone(660, 0.06, { gain: 0.09 }); tone(990, 0.08, { gain: 0.09, delay: 0.06 }); },
  error() { tone(220, 0.16, { type: 'sawtooth', gain: 0.1 }); tone(165, 0.18, { type: 'sawtooth', gain: 0.09, delay: 0.1 }); },
  nav() {
    noise(0.2, { filter: 'highpass', freq: 1500, gain: 0.25 });
    tone(1600, 0.18, { type: 'sine', to: 180, gain: 0.12 });
  },
  arrive() { noise(0.12, { filter: 'highpass', freq: 2200, gain: 0.12 }); tone(240, 0.16, { type: 'sine', to: 520, gain: 0.1 }); },
  glitch(ms: number, power = 1) {
    const d = Math.max(0.06, ms / 1000);
    noise(d, { freq: rand(900, 3000), q: 0.5, gain: 0.12 + 0.3 * power, steps: Math.ceil(d * 40) });
    tone(rand(110, 125), d, { type: 'sawtooth', gain: 0.06 * power });
  },
  powerOn() {
    const c = ensure(); if (!c) return;
    const go = () => {
      noise(0.09, { filter: 'lowpass', freq: 900, gain: 0.6 });                     // relay clunk
      tone(220, 0.3, { type: 'triangle', to: 70, gain: 0.25, attack: 0.002 });        // thump you can hear on a laptop
      noise(0.6, { filter: 'bandpass', freq: 2600, q: 0.4, gain: 0.18, delay: 0.06 }); // static as the tube warms
      tone(2500, 0.9, { type: 'sine', to: 7500, gain: 0.025, delay: 0.08, attack: 0.25 }); // flyback whine
      setTimeout(startHum, 350);
    };
    c.state === 'running' ? go() : c.resume().then(go).catch(() => {});
  },
  powerOff() {
    tone(1200, 0.25, { type: 'sine', to: 120, gain: 0.14 });
    noise(0.14, { filter: 'highpass', freq: 2500, gain: 0.15 });
  },
};

/* unlock audio on the first gesture of each page load */
const unlock = () => {
  if (!enabled) return;
  const c = ensure();
  c?.resume().then(() => startHum()).catch(() => {});
};
addEventListener('pointerdown', unlock, { capture: true });
addEventListener('keydown', unlock, { capture: true });
document.addEventListener('visibilitychange', () => {
  if (!ctx || !enabled) return;
  document.hidden ? ctx.suspend().catch(() => {}) : ctx.resume().catch(() => {});
});
