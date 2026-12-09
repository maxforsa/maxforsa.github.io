/* Page-transition sound — synthesized with Web Audio (no audio files).
 * Off by default. Browsers only allow audio after a click/keypress, which is
 * fine here: every transition starts from one. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let enabled = false;

function ensure(): AudioContext | null {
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

/** CRT channel-change: a burst of high static over a falling tone (~0.2 s). */
function transition() {
  const c = ensure();
  if (!c || !master || !noiseBuf) return;
  const play = () => {
    const t = c.currentTime;
    const src = c.createBufferSource(), hp = c.createBiquadFilter(), ng = c.createGain();
    src.buffer = noiseBuf; hp.type = 'highpass'; hp.frequency.value = 1500;
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.25, t + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    src.connect(hp).connect(ng).connect(master!);
    src.start(t, Math.random() * 0.5); src.stop(t + 0.22);

    const osc = c.createOscillator(), og = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1600, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.18);
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.12, t + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(og).connect(master!);
    osc.start(t); osc.stop(t + 0.2);
  };
  c.state === 'running' ? play() : c.resume().then(play).catch(() => {});
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (!on) ctx?.suspend().catch(() => {});
}

export const sfx = { nav: transition, preview: transition };
