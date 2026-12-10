/* CHIP — a tiny chiptune sequencer for the arcade (all original tunes).
 * Square lead, triangle bass, noise drums; tracks are written in 16th-note steps:
 *   'C5' note · '-' hold previous note · '.' rest ;  drums: k kick · s snare · h hat · '.' rest */
import { audioOut } from '../sound';

type Song = { bpm: number; lead: string; bass: string; drums: string; leadWave?: OscillatorType; leadVol?: number; once?: boolean };

const bars = (...b: string[]) => b.join(' ');
const SONGS: Record<string, Song> = {
  // menu: "Korobeiniki" — the 19th-century Russian folk song (public domain) that the Tetris theme is
  // built on. Own 8-bit arrangement: square lead, pumping octave bass, simple beat. 150 bpm, A minor.
  menu: {
    bpm: 150,
    lead: bars(
      'E5 - - - B4 - C5 - D5 - - - C5 - B4 -',
      'A4 - - - A4 - C5 - E5 - - - D5 - C5 -',
      'B4 - - - - - C5 - D5 - - - E5 - - -',
      'C5 - - - A4 - - - A4 - - - . . . .',
      '. . D5 - - - F5 - A5 - - - G5 - F5 -',
      'E5 - - - - - C5 - E5 - - - D5 - C5 -',
      'B4 - - - B4 - C5 - D5 - - - E5 - - -',
      'C5 - - - A4 - - - A4 - - - . . . .'),
    bass: bars(
      'E2 - E3 - E2 - E3 - E2 - E3 - E2 - E3 -',
      'A2 - A3 - A2 - A3 - A2 - A3 - A2 - A3 -',
      'G#2 - G#3 - G#2 - G#3 - E2 - E3 - E2 - E3 -',
      'A2 - A3 - A2 - A3 - A2 - A3 - B2 - C3 -',
      'D3 - D2 - D3 - D2 - D3 - D2 - D3 - D2 -',
      'C3 - C2 - C3 - C2 - C3 - C2 - C3 - C2 -',
      'B2 - B1 - B2 - B1 - E2 - E3 - E2 - E3 -',
      'A2 - A3 - A2 - A3 - A2 - - - . . . .'),
    drums: bars(
      'k . h . s . h . k . h . s . h .', 'k . h . s . h . k . h . s . h .',
      'k . h . s . h . k . h . s . h .', 'k . h . s . h . k . h . s s s s',
      'k . h . s . h . k . h . s . h .', 'k . h . s . h . k . h . s . h .',
      'k . h . s . h . k . h . s . h .', 'k . h . s . h . k . . . s s s s'),
  },
  // SKI.EXE — bright alpine run: D major, 168 bpm, rushing 16th arpeggios, sleigh bells (b) on the off-beats
  ski: {
    bpm: 168,
    lead: bars(
      'D5 F#5 A5 F#5 D6 - A5 - F#5 A5 D6 A5 F#5 - E5 -',
      'G5 B5 D6 B5 G5 - E5 - F#5 A5 D6 - A5 - F#5 -',
      'E5 G5 B5 G5 E6 - B5 - G5 B5 E6 B5 G5 - A5 -',
      'A5 - B5 - C#6 - D6 - E6 - - - . . . .',
      'D6 . D6 C#6 B5 - A5 - B5 . B5 A5 G5 - F#5 -',
      'G5 . G5 F#5 E5 - D5 - E5 F#5 G5 A5 B5 - A5 -',
      'F#5 A5 D6 A5 G5 B5 E6 B5 A5 C#6 E6 C#6 A5 - G5 -',
      'F#5 - E5 - D5 - - - D6 - - - . . . .'),
    bass: bars(
      'D2 - D3 - D2 - D3 - D2 - D3 - D2 - D3 -',
      'G2 - G3 - G2 - G3 - D2 - D3 - D2 - D3 -',
      'E2 - E3 - E2 - E3 - E2 - E3 - E2 - E3 -',
      'A2 - A3 - A2 - A3 - A2 - A3 - A2 - A2 -',
      'D2 - D3 - D2 - D3 - B1 - B2 - B1 - B2 -',
      'G2 - G3 - G2 - G3 - A2 - A3 - A2 - A3 -',
      'D2 - D3 - G2 - G3 - A2 - A3 - A2 - A3 -',
      'D2 - - - A2 - - - D2 - D3 - D2 - . .'),
    drums: bars(
      'k . b . s . b h k . b . s . b h', 'k . b . s . b h k k b . s . b h',
      'k . b . s . b h k . b . s . b h', 'k . b . s . b . k k s . s s s s',
      'k . b . s . b h k . b . s . b h', 'k . b . s . b h k k b . s . b h',
      'k . b . s . b h k . b . s . b h', 'k . b . s . . . k . . . s s s s'),
  },
  // TRAIL.EXE — driving A minor, 168 bpm, pumping eighths
  trail: {
    bpm: 168,
    lead: bars(
      'A4 . C5 . E5 . A5 . G5 . E5 . C5 . D5 .',
      'E5 - - . D5 . C5 . B4 - - . G4 - - .',
      'A4 . C5 . E5 . A5 . B5 . A5 . G5 . E5 .',
      'F5 . E5 . D5 . C5 . B4 . G4 . A4 - - .'),
    bass: bars(
      'A2 A3 A2 A3 A2 A3 A2 A3 A2 A3 A2 A3 A2 A3 A2 A3',
      'F2 F3 F2 F3 F2 F3 F2 F3 G2 G3 G2 G3 G2 G3 G2 G3',
      'A2 A3 A2 A3 A2 A3 A2 A3 A2 A3 A2 A3 A2 A3 A2 A3',
      'F2 F3 F2 F3 G2 G3 G2 G3 E2 E3 E2 E3 A2 . A2 .'),
    drums: bars('k . h s k . h s k . h s k . h s', 'k . h s k . h s k . h s k s s s', 'k . h s k . h s k . h s k . h s', 'k . h s k . h s k k h s k s s s'),
  },
  // FISH.EXE — mellow F major, 92 bpm, soft triangle lead
  fish: {
    bpm: 92, leadWave: 'triangle', leadVol: 1.3,
    lead: bars(
      'A4 - - . C5 - . . F5 - - . E5 - . .',
      'D5 - - . C5 - . . A4 - - - . . . .',
      'A4 - - . C5 - . . F5 - - . G5 - . .',
      'A5 - - . G5 - F5 . E5 - - - F5 - - -'),
    bass: bars('F2 - - - - - - - C3 - - - - - - -', 'A#2 - - - - - - - F2 - - - - - - -', 'F2 - - - - - - - C3 - - - - - - -', 'A#2 - - - C3 - - - F2 - - - - - - -'),
    drums: bars('k . . . . . h . . . . . . . h .', 'k . . . . . h . . . . . . . h .', 'k . . . . . h . . . . . . . h .', 'k . . . . . h . . . h . . . h .'),
  },
  // GOLF.EXE — relaxed D-major swing, 112 bpm
  golf: {
    bpm: 112,
    lead: bars(
      'F#5 . A5 . D6 - B5 . A5 . F#5 . E5 - . .',
      'D5 . F#5 . A5 - G5 . F#5 . E5 . D5 - . .',
      'G5 . B5 . D6 - B5 . A5 . F#5 . A5 - . .',
      'G5 . F#5 . E5 . C#5 . D5 - - . . . . .'),
    bass: bars(
      'D3 . . A2 . . D3 . B2 . . F#2 . . B2 .',
      'G2 . . D3 . . G2 . A2 . . E2 . . A2 .',
      'G2 . . D3 . . G2 . D3 . . A2 . . D3 .',
      'E2 . . B2 . . A2 . D3 . A2 . D3 - - .'),
    drums: bars('k . h . . h s . k . h . . h s .', 'k . h . . h s . k . h . . h s .', 'k . h . . h s . k . h . . h s .', 'k . h . . h s . k . . . s . s s'),
  },
  // jingles (play once)
  start: { bpm: 220, once: true, lead: 'C5 E5 G5 C6 - - - .', bass: 'C3 - - - - - - .', drums: 'k . . . s . . .' },
  over: { bpm: 140, once: true, lead: 'G4 - F#4 - F4 - E4 - - - - .', bass: 'C3 - B2 - A#2 - A2 - - - - .', drums: 'k . . . . . . . . . . .' },
  win: { bpm: 240, once: true, lead: 'E5 G5 C6 - E6 - - .', bass: 'C3 - G3 - C4 - - .', drums: '. . . . s . . .' },
};

const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const hz = (n: string) => { const m = /^([A-G]#?)(\d)$/.exec(n); return m ? 440 * 2 ** ((NOTE[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12) : 0; };
const tokens = (s: string) => s.trim().split(/\s+/);

let noise: AudioBuffer | null = null;
function noiseBuf(ctx: AudioContext) {
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return noise;
}

function tone(ctx: AudioContext, dest: AudioNode, wave: OscillatorType, f: number, t: number, dur: number, vol: number) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = wave; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.setValueAtTime(vol * 0.75, t + Math.min(dur * 0.5, 0.08));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function drum(ctx: AudioContext, dest: AudioNode, k: string, t: number) {
  if (k === 'k') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g).connect(dest); o.start(t); o.stop(t + 0.16);
    return;
  }
  if (k === 'b') { // sleigh bell: two quick, bright jingles
    for (const [dt, v] of [[0, 0.16], [0.035, 0.1]] as const) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noiseBuf(ctx); f.type = 'bandpass'; f.frequency.value = 9500; f.Q.value = 6;
      g.gain.setValueAtTime(v, t + dt); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.07);
      src.connect(f).connect(g).connect(dest); src.start(t + dt); src.stop(t + dt + 0.08);
    }
    return;
  }
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf(ctx);
  f.type = k === 's' ? 'bandpass' : 'highpass'; f.frequency.value = k === 's' ? 1800 : 7000;
  const len = k === 's' ? 0.1 : 0.03;
  g.gain.setValueAtTime(k === 's' ? 0.45 : 0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(dest); src.start(t); src.stop(t + len + 0.01);
}

/** schedule one step of a song at time t */
function playStep(ctx: AudioContext, dest: AudioNode, s: Song, L: string[], B: string[], D: string[], i: number, t: number, stepDur: number) {
  const hold = (arr: string[], j: number) => { let n = 1; while (arr[(j + n) % arr.length] === '-' && n < arr.length) n++; return n; };
  const l = L[i % L.length], b = B[i % B.length], d = D[i % D.length];
  if (l && l !== '.' && l !== '-') tone(ctx, dest, s.leadWave ?? 'square', hz(l), t, hold(L, i % L.length) * stepDur * 0.95, 0.16 * (s.leadVol ?? 1));
  if (b && b !== '.' && b !== '-') tone(ctx, dest, 'triangle', hz(b), t, hold(B, i % B.length) * stepDur * 0.95, 0.42);
  if (d && d !== '.') drum(ctx, dest, d, t);
}

/* ---------- looping music ---------- */
let current: string | null = null, timer = 0, songGain: GainNode | null = null;
let muted = (() => { try { return localStorage.getItem('arcade-music') === 'off'; } catch { return false; } })();

export const musicMuted = () => muted;
export function toggleMusic() {
  muted = !muted;
  try { localStorage.setItem('arcade-music', muted ? 'off' : 'on'); } catch {}
  const want = current; current = null;
  if (muted) stopMusic(); else playMusic(want);
  current = want;
  return !muted;
}

export function stopMusic() {
  clearInterval(timer); timer = 0;
  const g = songGain; songGain = null;
  const out = audioOut();
  if (g && out) { g.gain.setTargetAtTime(0, out.ctx.currentTime, 0.04); setTimeout(() => g.disconnect(), 400); }
}

export function playMusic(id: string | null) {
  if (id === current && timer) return;
  stopMusic();
  current = id;
  if (!id || muted || !SONGS[id]) return;
  const out = audioOut();
  if (!out) return;
  const { ctx, bus } = out, s = SONGS[id];
  const L = tokens(s.lead), B = tokens(s.bass), D = tokens(s.drums);
  const len = Math.max(L.length, B.length, D.length), stepDur = 60 / s.bpm / 4;
  const g = ctx.createGain(); g.gain.value = 1; g.connect(bus); songGain = g;
  let i = 0, next = ctx.currentTime + 0.08;
  const tick = () => {
    while (next < ctx.currentTime + 0.15) { playStep(ctx, g, s, L, B, D, i, next, stepDur); next += stepDur; i = (i + 1) % len; }
  };
  tick();
  timer = window.setInterval(tick, 25);
}

/* ---------- one-shot jingles (over the top of / instead of the loop) ---------- */
export function jingle(id: 'start' | 'over' | 'win') {
  if (muted) return;
  const out = audioOut(), s = SONGS[id];
  if (!out || !s) return;
  const { ctx, bus } = out;
  const L = tokens(s.lead), B = tokens(s.bass), D = tokens(s.drums);
  const len = Math.max(L.length, B.length, D.length), stepDur = 60 / s.bpm / 4;
  const g = ctx.createGain(); g.gain.value = 1.15; g.connect(bus);
  const t0 = ctx.currentTime + 0.03;
  for (let i = 0; i < len; i++) playStep(ctx, g, s, L, B, D, i, t0 + i * stepDur, stepDur);
  setTimeout(() => g.disconnect(), (len * stepDur + 0.5) * 1000);
}
