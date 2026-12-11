/* Interface + page-transition sounds.
 *
 * Samples: Fallout 3 / Fallout: New Vegas UI sounds
 * (c) Bethesda Softworks LLC, a ZeniMax Media company — used with permission.
 * See /public/sounds/CREDITS.txt.
 *
 * Off by default. Samples are only downloaded once sound is switched on.
 * Browsers only allow audio after a gesture, so the context is unlocked on the
 * first click/keypress of each page; UI sounds that can't play immediately are dropped. */

const FILES = {
  tab: 'tab', mode: 'mode', highlight: 'highlight', tuner: 'tuner',
  enter: 'enter', key1: 'key1', key2: 'key2', key3: 'key3', error: 'error',
} as const;
type Name = keyof typeof FILES;

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let enabled = false;
const buffers = new Map<Name, AudioBuffer>();
let loading: Promise<void> | null = null;

function ensure(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(ctx.destination);
  }
  if (!loading) {
    const c = ctx;
    loading = Promise.all(
      (Object.keys(FILES) as Name[]).map(async (n) => {
        try {
          const res = await fetch(`/sounds/${FILES[n]}.wav`);
          buffers.set(n, await c.decodeAudioData(await res.arrayBuffer()));
        } catch { /* a missing sample just stays silent */ }
      }),
    ).then(() => {});
  }
  return ctx;
}

function fire(c: AudioContext, name: Name, gain = 1, rate = 1) {
  const buf = buffers.get(name);
  if (!buf || !out) return;
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = buf; src.playbackRate.value = rate; g.gain.value = gain;
  src.connect(g).connect(out);
  src.start();
}

/** play now if possible; if audio is still locked/loading, give up after maxDelay ms */
function play(name: Name, { gain = 1, rate = 1, maxDelay = 150 } = {}) {
  const c = ensure();
  if (!c || !loading) return;
  const t0 = performance.now();
  const go = () => { if (performance.now() - t0 <= maxDelay) fire(c, name, gain, rate); };
  if (c.state === 'running' && buffers.has(name)) return fire(c, name, gain, rate);
  Promise.all([c.resume(), loading]).then(go).catch(() => {});
}

/** shared context + a dedicated music bus for the arcade chiptunes (null while sound is off) */
let musicBus: GainNode | null = null;
export function audioOut(): { ctx: AudioContext; bus: GainNode } | null {
  const c = ensure();
  if (!c) return null;
  if (!musicBus) { musicBus = c.createGain(); musicBus.gain.value = 0.17; musicBus.connect(c.destination); }
  if (c.state === 'suspended') c.resume().catch(() => {});
  return { ctx: c, bus: musicBus };
}
export const soundIsOn = () => enabled;

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (on) ensure();
  else ctx?.suspend().catch(() => {});
}

const keys: Name[] = ['key1', 'key2', 'key3'];
const vary = () => 0.94 + Math.random() * 0.12; // slight pitch variation so repeats don't sound robotic

/** light switch: a short mechanical "clack" — a bright click transient plus a tiny body thump (generated, no sample) */
function lightSwitch(on: boolean) {
  const c = ensure();
  if (!c || !out) return;
  const fire = () => {
    const t = c.currentTime + 0.005;
    const len = Math.floor(c.sampleRate * 0.03), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.004));
    const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = on ? 4200 : 3000; bp.Q.value = 1.2; g.gain.value = 0.9;
    src.connect(bp).connect(g).connect(out!); src.start(t);
    const o = c.createOscillator(), og = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(on ? 190 : 150, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.05);
    og.gain.setValueAtTime(0.5, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(og).connect(out!); o.start(t); o.stop(t + 0.07);
  };
  c.state === 'running' ? fire() : c.resume().then(fire).catch(() => {});
}

export const sfx = {
  lightSwitch,
  nav: () => play('tab'),
  arrive: () => play('mode', { gain: 0.8, maxDelay: 350 }),
  preview: () => play('tuner', { maxDelay: 2000 }), // same click as the other switches; first enable also downloads the samples
  off: () => play('tuner', { maxDelay: 400 }),
  key: () => play(keys[Math.floor(Math.random() * keys.length)], { gain: 0.7, rate: vary() }),
  tick: () => play('highlight', { gain: 0.45 }),
  blip: () => play('highlight', { gain: 0.8 }),
  toggle: () => play('tuner'),
  confirm: () => play('enter', { gain: 0.9 }),
  error: () => play('error', { gain: 0.5 }),
};

/* unlock audio on the first gesture of each page */
// iOS only lets audio start from a touch *release* or click (not touchstart/pointerdown),
// so listen to every gesture type and resume on whichever counts on this browser.
const unlock = () => { if (enabled) ensure()?.resume().catch(() => {}); };
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'])
  addEventListener(type, unlock, { capture: true, passive: true });
// iOS mutes Web Audio when the ring/silent switch is on silent; 'playback' makes it play like media.
try { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'playback'; } catch {}
