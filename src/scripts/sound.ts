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
    master.gain.value = 0.55;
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
  const g = c.createGain(); g.gain.value = 0;
  g.gain.linearRampToValueAtTime(1, c.currentTime + 1.2);
  const mk = (f: number, v: number, type: OscillatorType) => {
    const o = c.createOscillator(), og = c.createGain();
    o.type = type; o.frequency.value = f; og.gain.value = v;
    o.connect(og).connect(g); o.start(); return o;
  };
  const oscs = [mk(60, 0.014, 'sine'), mk(120, 0.007, 'sine'), mk(180, 0.0025, 'triangle')];
  g.connect(master);
  humNodes = { stop: () => { oscs.forEach((o) => o.stop()); g.disconnect(); } };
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
  key() { noise(0.022, { freq: rand(2200, 4200), q: 1.4, gain: 0.14 }); tone(rand(140, 180), 0.02, { type: 'triangle', gain: 0.03 }); },
  tick() { tone(rand(1500, 1700), 0.025, { gain: 0.018 }); },
  blip() { tone(1180, 0.04, { gain: 0.03 }); },
  toggle() { tone(700, 0.04, { gain: 0.035 }); tone(1050, 0.05, { gain: 0.035, delay: 0.045 }); },
  confirm() { tone(660, 0.05, { gain: 0.04 }); tone(990, 0.07, { gain: 0.04, delay: 0.05 }); },
  error() { tone(190, 0.14, { type: 'sawtooth', gain: 0.045 }); tone(140, 0.16, { type: 'sawtooth', gain: 0.04, delay: 0.09 }); },
  nav() {
    noise(0.18, { filter: 'highpass', freq: 1800, gain: 0.09 });
    tone(1400, 0.17, { type: 'sine', to: 90, gain: 0.05 });
  },
  arrive() { noise(0.12, { filter: 'highpass', freq: 2500, gain: 0.05 }); tone(80, 0.16, { type: 'sine', to: 160, gain: 0.08 }); },
  glitch(ms: number, power = 1) {
    const d = Math.max(0.06, ms / 1000);
    noise(d, { freq: rand(700, 3200), q: 0.6, gain: 0.05 + 0.13 * power, steps: Math.ceil(d * 40) });
    tone(rand(50, 62), d, { type: 'sawtooth', gain: 0.03 * power });
  },
  powerOn() {
    const c = ensure(); if (!c) return;
    const go = () => {
      tone(70, 0.35, { type: 'sine', to: 32, gain: 0.35, attack: 0.002 });
      noise(0.5, { filter: 'lowpass', freq: 3500, gain: 0.1, delay: 0.03 });
      tone(3000, 0.9, { type: 'sine', to: 9000, gain: 0.006, delay: 0.05, attack: 0.3 });
      setTimeout(startHum, 300);
    };
    c.state === 'running' ? go() : c.resume().then(go).catch(() => {});
  },
  powerOff() {
    tone(900, 0.22, { type: 'sine', to: 40, gain: 0.06 });
    noise(0.12, { filter: 'highpass', freq: 3000, gain: 0.05 });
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
