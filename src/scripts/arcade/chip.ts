/* CHIP — a tiny chiptune sequencer for the arcade (all original tunes).
 * Square lead, triangle bass, noise drums; tracks are written in 16th-note steps:
 *   'C5' note · '-' hold previous note · '.' rest ;  drums: k kick · s snare · h hat · '.' rest */
import { audioOut } from '../sound';

type Song = {
  bpm: number; lead: string; bass: string; drums: string; leadWave?: OscillatorType; leadVol?: number; once?: boolean;
  chords?: string; chordWave?: OscillatorType; chordVol?: number; // polyphonic stabs: tokens like Am7, Fmaj7, G7, C
  pump?: number;              // sidechain-style duck of the synths on every beat (0..1 depth)
  sweep?: [number, number];   // low-pass filter on the synths that opens lo→hi over each loop
  detune?: boolean;           // fatter lead: two slightly detuned oscillators
};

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
  // SKI.EXE — "Powder Filter": original French-house-style track. A minor, 126 bpm, four-on-the-floor,
  // off-beat chopped chords, disco octave bass, pumping synths and a filter that opens each loop.
  ski: {
    bpm: 126, pump: 0.6, sweep: [700, 7000], detune: true, leadVol: 1.05,
    lead: bars(
      'E5 - - . C5 . E5 . A5 - G5 - E5 . . .',
      'F5 - - . C5 . F5 . A5 - G5 - F5 . E5 .',
      'G5 - - . E5 . G5 . C6 - B5 - G5 . . .',
      'B5 - A5 - G5 - D5 - G5 - - - . . . .'),
    chords: bars(
      '. . Am7 . . . Am7 . . . Am7 . . . Am7 .',
      '. . Fmaj7 . . . Fmaj7 . . . Fmaj7 . . . Fmaj7 .',
      '. . C . . . C . . . C . . . C .',
      '. . G . . . G . . . G . . . G .'),
    bass: bars(
      'A2 . A3 . A2 . A3 . A2 . A3 . G2 . G3 .',
      'F2 . F3 . F2 . F3 . F2 . F3 . E2 . E3 .',
      'C3 . C4 . C3 . C4 . C3 . C4 . D3 . D4 .',
      'G2 . G3 . G2 . G3 . G2 . G3 . B2 . B3 .'),
    drums: bars('k . o . kc . o . k . o . kc . o h', 'k . o . kc . o . k . o . kc . o h', 'k . o . kc . o . k . o . kc . o h', 'k . o . kc . o . k . o . kc c c c'),
  },
  // TRAIL.EXE — "Ridge Runner": original French-house-style track. E minor, 128 bpm, robotic 16th
  // arpeggios over a pumping bass, chord stabs on the off-beats.
  trail: {
    bpm: 128, pump: 0.55, sweep: [900, 8000], detune: true,
    lead: bars(
      'B4 E5 G5 B5 G5 E5 B4 E5 F#5 - G5 - B5 - . .',
      'C5 E5 G5 C6 G5 E5 C5 E5 D5 - E5 - G5 - . .',
      'A4 C5 E5 A5 E5 C5 A4 C5 B4 - C5 - E5 - . .',
      'B4 D#5 F#5 B5 F#5 D#5 B4 D#5 A5 - G5 - F#5 - D#5 -'),
    chords: bars(
      '. . Em9 . . . Em9 . . . Em9 . . . Em9 .',
      '. . Cmaj7 . . . Cmaj7 . . . Cmaj7 . . . Cmaj7 .',
      '. . Am7 . . . Am7 . . . Am7 . . . Am7 .',
      '. . B7 . . . B7 . . . B7 . . . B7 .'),
    bass: bars(
      'E2 . E3 E2 . E2 E3 . E2 . E3 E2 . E2 E3 .',
      'C2 . C3 C2 . C2 C3 . C2 . C3 C2 . C2 C3 .',
      'A1 . A2 A1 . A1 A2 . A1 . A2 A1 . A1 A2 .',
      'B1 . B2 B1 . B1 B2 . B1 . B2 B1 . D#2 F#2 .'),
    drums: bars('k . o h kc . o h k . o h kc . o h', 'k . o h kc . o h k . o h kc . o h', 'k . o h kc . o h k . o h kc . o h', 'k . o h kc . o h k k o h kc c c c'),
  },
  // FISH.EXE — "Still Water": original French-house-style track. D major, 108 bpm, long lush chords
  // under a slow filter sweep, gentle pump, sparse soft lead.
  fish: {
    bpm: 108, pump: 0.4, sweep: [500, 4200], leadWave: 'triangle', leadVol: 1.4, chordWave: 'triangle', chordVol: 0.07,
    lead: bars(
      'A5 - - - F#5 - E5 - D5 - - - . . . .',
      'D5 - - - F#5 - A5 - B5 - - - A5 - - -',
      'G5 - - - F#5 - D5 - B4 - - - D5 - - -',
      'E5 - - - C#5 - E5 - G5 - - - F#5 - E5 -'),
    chords: bars(
      'Dmaj7 - - - - - - - Dmaj7 - - - - - - -',
      'Bm7 - - - - - - - Bm7 - - - - - - -',
      'Gmaj7 - - - - - - - Gmaj7 - - - - - - -',
      'A7 - - - - - - - A7 - - - - - - -'),
    bass: bars(
      'D2 - - - - - - - A2 - - - D3 - - -',
      'B1 - - - - - - - F#2 - - - B2 - - -',
      'G2 - - - - - - - D2 - - - G2 - - -',
      'A2 - - - - - - - E2 - - - A2 - - -'),
    drums: bars('k . . . c . . o k . . . c . . o', 'k . . . c . . o k . . . c . . o', 'k . . . c . . o k . . . c . . o', 'k . . . c . . o k . . . c . o o'),
  },
  // GOLF.EXE — "Fairway Funk": original French-house-style track. G dominant, 118 bpm, syncopated
  // chord stabs, slap-style bass, talk-box-ish detuned lead.
  golf: {
    bpm: 118, pump: 0.5, sweep: [1000, 6500], detune: true, leadWave: 'sawtooth', leadVol: 0.8,
    lead: bars(
      'D5 - B4 - D5 . E5 . G5 - - - . . F5 .',
      'E5 - C5 - E5 . G5 . A#5 - A5 - G5 - . .',
      'D5 - B4 - D5 . E5 . G5 - B5 - A5 - G5 .',
      'F#5 - A5 - C6 - B5 - A5 - F#5 - D5 - - -'),
    chords: bars(
      '. . G7 . . G7 . . . . G7 . . G7 . .',
      '. . C7 . . C7 . . . . C7 . . C7 . .',
      '. . G7 . . G7 . . . . G7 . . G7 . .',
      '. . D7 . . D7 . . . . C7 . . C7 . .'),
    bass: bars(
      'G2 . . G2 . . F2 . G2 . G3 . F2 . D2 .',
      'C2 . . C2 . . A#1 . C2 . C3 . A#1 . G1 .',
      'G2 . . G2 . . F2 . G2 . G3 . F2 . D2 .',
      'D2 . . D2 . . C2 . D2 . F#2 . A2 . C3 .'),
    drums: bars('k . h o kc . h . k h . o kc . h h', 'k . h o kc . h . k h . o kc . h h', 'k . h o kc . h . k h . o kc . h h', 'k . h o kc . h . k h . o kc c c c'),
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
  if (k.length > 1) { for (const ch of k) drum(ctx, dest, ch, t); return; }
  if (k === 'c') { // clap: three tight bursts of band-passed noise
    for (const [dt, v] of [[0, 0.32], [0.012, 0.26], [0.024, 0.34]] as const) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noiseBuf(ctx); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.4;
      g.gain.setValueAtTime(v, t + dt); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + (dt > 0.02 ? 0.14 : 0.02));
      src.connect(f).connect(g).connect(dest); src.start(t + dt); src.stop(t + dt + 0.16);
    }
    return;
  }
  if (k === 'o') { // open hat
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf(ctx); f.type = 'highpass'; f.frequency.value = 7500;
    g.gain.setValueAtTime(0.13, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    src.connect(f).connect(g).connect(dest); src.start(t); src.stop(t + 0.18);
    return;
  }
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

const CHORD: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m9: [0, 3, 7, 10, 14] };
/** 'Am7' → frequencies, voiced around octave 3–4 */
const chordHz = (tok: string) => {
  const m = /^([A-G]#?)(maj7|m9|m7|7|m)?$/.exec(tok);
  if (!m) return [];
  const root = NOTE[m[1]] + 4 * 12 + (NOTE[m[1]] > 6 ? -12 : 0) + 12; // keep roots between F#3 and F4
  return CHORD[m[2] ?? ''].map((iv) => 440 * 2 ** ((root + iv - 69) / 12));
};
type Tracks = { L: string[]; B: string[]; D: string[]; C: string[] };
/** schedule one step of a song at time t (synths → syn, drums → drm) */
function playStep(ctx: AudioContext, syn: AudioNode, drm: AudioNode, s: Song, T: Tracks, i: number, t: number, stepDur: number) {
  const hold = (arr: string[], j: number) => { let n = 1; while (arr[(j + n) % arr.length] === '-' && n < arr.length) n++; return n; };
  const { L, B, D, C } = T;
  const l = L[i % L.length], b = B[i % B.length], d = D[i % D.length], c = C.length ? C[i % C.length] : '.';
  if (l && l !== '.' && l !== '-') {
    const dur = hold(L, i % L.length) * stepDur * 0.95, v = 0.16 * (s.leadVol ?? 1), f = hz(l);
    if (s.detune) { tone(ctx, syn, s.leadWave ?? 'square', f * 0.997, t, dur, v * 0.62); tone(ctx, syn, s.leadWave ?? 'square', f * 1.003, t, dur, v * 0.62); }
    else tone(ctx, syn, s.leadWave ?? 'square', f, t, dur, v);
  }
  if (b && b !== '.' && b !== '-') tone(ctx, syn, 'triangle', hz(b), t, hold(B, i % B.length) * stepDur * 0.95, 0.42);
  if (c && c !== '.' && c !== '-') {
    const dur = hold(C, i % C.length) * stepDur * 0.9;
    for (const f of chordHz(c)) tone(ctx, syn, s.chordWave ?? 'sawtooth', f, t, dur, s.chordVol ?? 0.045);
  }
  if (d && d !== '.') drum(ctx, drm, d, t);
}
const tracksOf = (s: Song): Tracks => ({ L: tokens(s.lead), B: tokens(s.bass), D: tokens(s.drums), C: s.chords ? tokens(s.chords) : [] });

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
  const T = tracksOf(s);
  const len = Math.max(T.L.length, T.B.length, T.D.length, T.C.length), stepDur = 60 / s.bpm / 4, loopDur = len * stepDur;
  const g = ctx.createGain(); g.gain.value = 1; g.connect(bus); songGain = g;
  // synths go through their own gain (sidechain pump) and low-pass (filter sweep); drums stay dry
  const pump = ctx.createGain(), lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = s.sweep ? s.sweep[1] : 20000; lp.Q.value = s.sweep ? 4 : 0.7;
  pump.connect(lp).connect(g);
  let i = 0, next = ctx.currentTime + 0.08;
  const tick = () => {
    while (next < ctx.currentTime + 0.15) {
      if (s.pump && i % 4 === 0) { // duck on every kick, swell back up
        pump.gain.setValueAtTime(1 - s.pump, next);
        pump.gain.linearRampToValueAtTime(1, next + stepDur * 3.2);
      }
      if (s.sweep && i === 0) { // open the filter over the loop, then close it again
        lp.frequency.setValueAtTime(s.sweep[0], next);
        lp.frequency.exponentialRampToValueAtTime(s.sweep[1], next + loopDur * 0.7);
        lp.frequency.exponentialRampToValueAtTime(s.sweep[0] * 1.6, next + loopDur * 0.99);
      }
      playStep(ctx, pump, g, s, T, i, next, stepDur); next += stepDur; i = (i + 1) % len;
    }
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
  const T = tracksOf(s);
  const len = Math.max(T.L.length, T.B.length, T.D.length), stepDur = 60 / s.bpm / 4;
  const g = ctx.createGain(); g.gain.value = 1.15; g.connect(bus);
  const t0 = ctx.currentTime + 0.03;
  for (let i = 0; i < len; i++) playStep(ctx, g, g, s, T, i, t0 + i * stepDur, stepDur);
  setTimeout(() => g.disconnect(), (len * stepDur + 0.5) * 1000);
}
