/* GOLF.EXE — 3 side-view holes. ↑/↓ aim, SPACE ×3 swing meter (start · power · accuracy).
 * On the green it's a putt: SPACE ×2 (start · power). Wind, bunkers, water, OB.
 * Touch: tap left half to change angle, tap right half to swing. */
import { type Game, Grid, overlay, rand, hud, esc } from './core';

type Ground = 'tee' | 'fair' | 'green' | 'sand' | 'water';
type Hole = { L: number; par: number; pin: number; h: number[]; type: Ground[]; wind: number };
type State = 'title' | 'aim' | 'power' | 'acc' | 'flight' | 'holed' | 'card';

const ACC = 0.06; // accuracy sweet spot on the meter
const NAMES: Record<number, string> = { [-3]: 'ALBATROSS!', [-2]: 'EAGLE!', [-1]: 'BIRDIE!', 0: 'PAR', 1: 'BOGEY', 2: 'DOUBLE BOGEY' };
const POINTS = (diff: number, strokes: number) => strokes === 1 ? 200 : diff <= -2 ? 150 : diff === -1 ? 100 : diff === 0 ? 60 : diff === 1 ? 30 : diff === 2 ? 10 : 0;

export const golf: Game = {
  id: 'golf', name: 'GOLF.EXE', blurb: 'golf · 3 holes, mind the wind', maxCols: 96,
  pad: [{ label: '▲', key: 'ArrowUp', repeat: true }, { label: '▼', key: 'ArrowDown', repeat: true }, { label: 'SWING', key: ' ', grow: 2.4 }],
  create(env) {
    const { cols: C, rows: R, hooks: h } = env;
    const BASE = R - 3;
    const portrait = R > C * 0.75; // phones held upright: lots of rows, few columns
    const MAXH = Math.max(3, portrait ? Math.min(Math.round(R * 0.22), Math.floor((R - 14) / 3)) : Math.min(8, Math.floor((R - 16) / 3)));
    // vertical stretch: scaling gravity and launch speed together keeps the distance but makes arcs taller
    const S = portrait ? Math.min(2, (R / C) * 1.7) : 1;
    const G = 20 * S; // gravity, rows/s²
    const VMAX = Math.sqrt(2.2 * C * G); // full drive ≈ 1.1 screens

    let state: State = 'title';
    let holes: Hole[] = [], hi = 0, strokes: number[] = [], shots = 0;
    let bx = 4, by = 0, vx = 0, vy = 0, rolling = false, lastX = 4, dir = 1;
    let angle = 35, meter = 0, power = 0, t = 0, msg = '', msgT = 0, cam = 0, trailPts: [number, number][] = [];
    let swingT = 0, shoutT = 0; // shoutT: golfer celebrating a birdie or better

    function makeHole(len: number, par: number, withWater: boolean): Hole {
      const L = Math.round(len), pin = L - 10;
      const a1 = rand(0.25, 0.5) * MAXH, a2 = rand(0.1, 0.25) * MAXH, f1 = rand(0.02, 0.045), f2 = rand(0.07, 0.12), p1 = rand(0, 6), p2 = rand(0, 6);
      const raw = (x: number) => Math.round(Math.max(0, Math.min(MAXH, MAXH / 2 + a1 * Math.sin(f1 * x + p1) + a2 * Math.sin(f2 * x + p2))));
      const W = L + C + 12;
      const hh: number[] = [], type: Ground[] = [];
      for (let x = 0; x < W; x++) { hh.push(raw(x)); type.push('fair'); }
      const flatten = (a: number, b: number, v: number, k: Ground) => { for (let x = Math.max(0, a); x <= Math.min(W - 1, b); x++) { hh[x] = v; type[x] = k; } };
      flatten(0, 8, raw(8), 'tee');
      flatten(pin - 7, pin + 6, raw(pin), 'green');
      // greenside bunker (+ a fairway one on longer holes)
      const b0 = pin - Math.floor(rand(15, 19)); for (let x = b0; x < b0 + Math.floor(rand(4, 7)); x++) type[x] = 'sand';
      if (par >= 4) { const f0 = Math.floor(L * rand(0.55, 0.7)); for (let x = f0; x < f0 + 5; x++) type[x] = 'sand'; }
      if (withWater) {
        const w0 = Math.floor(L * rand(0.3, 0.42)), w1 = w0 + Math.floor(rand(7, 11));
        const lvl = Math.max(0, Math.min(...hh.slice(w0, w1 + 1)) - 1);
        for (let x = w0; x <= w1; x++) { hh[x] = lvl; type[x] = 'water'; }
      }
      return { L, par, pin, h: hh, type, wind: Math.round(rand(-4, 4)) };
    }
    const hole = () => holes[hi];
    const hAt = (x: number) => { const H = hole(); const i = Math.max(0, Math.min(H.h.length - 1, Math.round(x))); return H.h[i]; };
    const gAt = (x: number) => { const H = hole(); const i = Math.max(0, Math.min(H.type.length - 1, Math.round(x))); return H.type[i]; };
    const onGreen = () => gAt(bx) === 'green';
    const say = (s: string, d = 1.6) => { msg = s; msgT = d; };

    function newRound() {
      holes = [makeHole(C * 1.4, 3, false), makeHole(C * 2.0, 4, true), makeHole(C * 2.7, 5, true)];
      hi = 0; strokes = []; startHole();
    }
    function startHole() {
      shots = 0; bx = 4; by = hAt(4); lastX = bx; rolling = false; vx = vy = 0; angle = 35; trailPts = [];
      dir = 1; cam = 0; state = 'aim';
      say(`HOLE ${hi + 1} · PAR ${hole().par}`, 1.8);
    }
    function start() { newRound(); h.confirm?.(); env.music.start(); }

    function swing(p: number, err: number) {
      shots++; lastX = bx; trailPts = []; swingT = 0.45;
      dir = hole().pin >= bx ? 1 : -1;
      if (onGreen()) { // putt: roll along the ground
        rolling = true; vx = dir * Math.sqrt(2 * 7 * 34) * p; vy = 0;
      } else {
        const sand = gAt(bx) === 'sand' ? 0.7 : 1;
        const q = Math.max(0.15, 1 - Math.min(0.6, Math.abs(err) * 3));
        const a = ((angle + err * 40) * Math.PI) / 180;
        const v = VMAX * p * q * sand;
        vx = dir * v * Math.cos(a); vy = 0.5 * S * v * Math.sin(a); rolling = false; by = hAt(bx) + 0.01;
        if (Math.abs(err) > 0.12) say(err > 0 ? 'TOPPED IT' : 'SHANKED IT', 1);
        else if (Math.abs(err) < 0.025) say('PURE STRIKE', 1);
      }
      state = 'flight'; h.blip?.();
    }
    function penalty(text: string) {
      shots++; say(`${text}  +1 STROKE`); h.error?.();
      bx = lastX; by = hAt(bx); vx = vy = 0; rolling = false; state = 'aim'; trailPts = [];
    }
    function holed() {
      const diff = shots - hole().par;
      strokes.push(shots);
      say(shots === 1 ? 'HOLE IN ONE!!' : NAMES[diff] ?? `+${diff}`, 2.4);
      if (diff <= -1 || shots === 1) shoutT = 2.4; // birdie or better: the golfer shouts
      state = 'holed'; t = 0;
      if (diff <= 0) env.music.win(); else h.confirm?.();
    }
    function settle() {
      vx = vy = 0; rolling = false; by = hAt(bx); state = 'aim';
      if (gAt(bx) === 'sand') say('IN THE BUNKER', 1.2);
      else if (onGreen()) say('ON THE GREEN', 1.2);
    }

    function tap() {
      if (state === 'title' || state === 'card') { start(); return; }
      if (state === 'aim') { state = 'power'; meter = 0; return; }
      if (state === 'power') {
        power = Math.min(1.1, meter);
        if (onGreen()) swing(Math.min(1, power), 0);
        else { state = 'acc'; }
        return;
      }
      if (state === 'acc') { let err = meter - ACC; if (power > 1) err += rand(-0.1, 0.1); swing(Math.min(1, power), err); }
    }
    function nudgeAngle(d: number) { if (state === 'aim' && !onGreen()) { angle = Math.max(10, Math.min(70, angle + d)); h.blip?.(); } }

    return {
      dim: () => state === 'title' || state === 'card',
      over: () => state === 'card',
      update(dt) {
        t += dt; msgT = Math.max(0, msgT - dt); swingT = Math.max(0, swingT - dt); shoutT = Math.max(0, shoutT - dt);
        if (state === 'power') { meter += dt * 0.95; if (meter >= 1.1) { meter = 1.1; tap(); } }
        else if (state === 'acc') { meter -= dt * 0.95; if (meter <= -0.08) { swing(Math.min(1, power) * 0.3, 0.4); say('DUFFED IT', 1); } }
        else if (state === 'holed') { if (t > 2.4) { if (hi < holes.length - 1) { hi++; startHole(); } else { state = 'card'; env.saveBest(totalPoints()); } } }
        else if (state === 'flight') {
          const H = hole();
          for (let s = 0; s < 4; s++) { // sub-steps for stable collisions
            const d = dt / 4;
            if (rolling) {
              const fr = gAt(bx) === 'green' ? 7 : 14;
              const sp = Math.max(0, Math.abs(vx) - fr * d);
              vx = Math.sign(vx) * sp; bx += vx * d; by = hAt(bx);
              if (gAt(bx) === 'water') return penalty('SPLASH!');
              if (gAt(bx) === 'sand') { settle(); return; }
              if (Math.abs(bx - H.pin) < 0.6 && Math.abs(vx) < 12) { bx = H.pin; return holed(); }
              if (sp < 0.3) { settle(); return; }
            } else {
              vx += H.wind * 0.6 * d; vy -= G * d; bx += vx * d; by += vy * d;
              if (trailPts.length === 0 || Math.abs(trailPts[trailPts.length - 1][0] - bx) >= 1) trailPts.push([bx, by]);
              const gy = hAt(bx);
              if (by <= gy) {
                by = gy;
                const g = gAt(bx);
                if (g === 'water') return penalty('SPLASH!');
                if (g === 'sand') { settle(); return; }
                if (Math.abs(bx - H.pin) < 0.6 && Math.abs(vx) < 12) { bx = H.pin; return holed(); }
                if (Math.abs(vy) > 4) { vy = -vy * 0.32; vx *= 0.7; by = gy + 0.01; } // bounce
                else { rolling = true; vx *= 0.75; }
              }
            }
            if (bx < 0 || bx > H.L + 4) return penalty('OUT OF BOUNDS');
          }
        }
        // camera follows the ball, keeps the flag in view when possible
        const H = holes[hi];
        if (H) {
          const want = Math.max(0, Math.min(H.L + 12 - C, bx - C * (dir > 0 ? 0.3 : 0.7)));
          cam += (want - cam) * Math.min(1, dt * (state === 'flight' ? 6 : 3));
        }
      },
      render() {
        const g = new Grid(C, R);
        if (!holes.length) newRoundPreview();
        const H = hole(), cx = Math.round(cam);
        // sky
        for (let c = 0; c < C; c++) { const w = c + cx * 0.3; if (((Math.floor(w) * 7919) % 97) < 3 && R > 16) g.text(c, 2 + (Math.floor(w) % 3), '.-~~-.', 'tr-cloud'); }
        // terrain
        for (let c = 0; c < C; c++) {
          const x = c + cx;
          if (x >= H.h.length) continue;
          const row = BASE - H.h[x], k = H.type[x];
          if (k === 'water') {
            g.set(c, row, (Math.floor(t * 3) + x) % 3 ? '≈' : '~', 'gf-water');
            for (let r = row + 1; r < R; r++) g.set(c, r, '░', 'gf-deep');
            continue;
          }
          const surf = k === 'sand' ? '▄' : '▀';
          g.set(c, row, surf, k === 'green' ? 'gf-green' : k === 'sand' ? 'gf-sand' : k === 'tee' ? 'gf-tee' : 'tr-ground');
          for (let r = row + 1; r < R; r++) {
            const q = (x * 31 + r * 17) % 13;
            g.set(c, r, k === 'sand' && r === row + 1 ? '░' : q === 0 ? '.' : q === 5 ? ',' : ' ', k === 'sand' ? 'gf-sand' : 'tr-dirt');
          }
          if (x === H.L + 4) for (let r = row - 2; r < row; r++) g.set(c, r, '¦', 'gf-ob'); // OB stake
        }
        // flag
        const fc = H.pin - cx, fr = BASE - H.h[H.pin];
        for (let r = fr - 4; r < fr; r++) g.set(fc, r, '|', 'gf-pole');
        g.text(fc + 1, fr - 4, Math.floor(t * 2) % 2 ? '▶' : '►', 'gf-flag');
        g.set(fc, fr, '◘', 'gf-cup');
        // golfer at the tee/last spot
        const gx = Math.round((state === 'flight' || state === 'holed' ? lastX : bx) - cx), gr = BASE - hAt(state === 'flight' || state === 'holed' ? lastX : bx);
        const art = shoutT > 0 ? ['\\o/', ' | ', '/ \\'] : swingT > 0 ? ['\\o ', ' |\\', '/ \\'] : onGreen() && state !== 'flight' ? [' o ', ' |\\', '/ \\'] : [' o ', '/|_', '/ \\'];
        const left = dir > 0 ? gx - 3 : gx + 1;
        art.forEach((line, j) => g.text(left, gr - 3 + j, dir > 0 ? line : [...line].reverse().join('').replace(/[\\/]/g, (m) => (m === '/' ? '\\' : '/')), 'gf-golfer'));
        // birdie or better: speech bubble above the golfer's head
        if (shoutT > 0) {
          const say2 = ' ALL HEART! ', w = say2.length;
          const bx0 = Math.max(0, Math.min(C - w - 2, left + 1 - Math.floor(w / 2)));
          const top = Math.max(2, gr - 7);
          g.text(bx0, top, '.' + '-'.repeat(w) + '.', 'gf-shout');
          g.text(bx0, top + 1, '|' + say2 + '|', 'gf-shout');
          g.text(bx0, top + 2, "'" + '-'.repeat(w) + "'", 'gf-shout');
          g.set(Math.max(0, Math.min(C - 1, left + 1)), top + 3, '\\', 'gf-shout');
        }
        // ball trail + ball + aim guide
        for (const [px, py] of trailPts) g.set(Math.round(px) - cx, BASE - 1 - Math.round(py), '·', 'sk-trail');
        const ballRow = BASE - 1 - Math.round(by), ballCol = Math.round(bx) - cx;
        if (ballRow < 1 && state === 'flight') g.set(ballCol, 1, '^', 'sk-me');
        else if (state !== 'holed') g.set(ballCol, ballRow, '●', 'sk-me');
        if ((state === 'aim' || state === 'power' || state === 'acc') && !onGreen()) {
          const a = (angle * Math.PI) / 180, d0 = hole().pin >= bx ? 1 : -1;
          for (let i = 1; i <= 5; i++) g.set(ballCol + Math.round(d0 * i * 2.2 * Math.cos(a)), ballRow - Math.round(i * 1.1 * Math.sin(a)), '∙', 'gf-aim');
        }

        const lines = g.html();
        const toPin = Math.round(Math.abs(H.pin - bx) * 3);
        const windTxt = H.wind === 0 ? 'CALM' : `${H.wind > 0 ? '→' : '←'} ${Math.abs(H.wind)}`;
        const total = strokes.reduce((a, b) => a + b, 0) + (state === 'card' || state === 'holed' ? 0 : shots); // holed strokes are already in `strokes`
        const shotN = shots + (state === 'aim' || state === 'power' || state === 'acc' ? 1 : 0);
        lines[0] = `<span class="sk-hud">${hud(C, ` GOLF.EXE  HOLE ${hi + 1}/3  PAR ${H.par}  SHOT ${shotN}  TOTAL ${total}  PIN ${toPin} m  WIND ${windTxt}`, ` H${hi + 1}/3 P${H.par} SHOT ${shotN} TOT ${total} ${toPin}m ${H.wind === 0 ? 'CALM' : (H.wind > 0 ? '→' : '←') + Math.abs(H.wind)}`)}</span>`;
        // swing meter: centred above the course on desktop; on phones it sits in the two bottom rows
        // (always underground, so nothing of the hole is hidden), right above the touch controls
        if (state === 'aim' || state === 'power' || state === 'acc') {
          const bottom = env.touch || portrait;
          const label = onGreen() ? 'PUTT ' : `${String(angle).padStart(2)}° `;
          const W = bottom ? Math.max(10, Math.min(48, C - label.length - 4)) : Math.min(40, C - 26);
          const mark = (v: number) => Math.max(0, Math.min(W, Math.round((v / 1.1) * W)));
          const bar = Array(W + 1).fill('░');
          const fill = state === 'acc' ? mark(power) : mark(meter);
          for (let i = 0; i < fill; i++) bar[i] = '█';
          if (!onGreen()) bar[mark(ACC)] = '┃';
          bar[mark(1)] = '|';
          if (state === 'acc') bar[mark(Math.max(0, meter))] = '▼';
          const key = env.touch ? 'SWING' : 'SPACE', narrow = C < 60;
          const hint = state === 'aim' ? (env.touch ? 'tap SWING' : `${key}: swing`) : state === 'power' ? (narrow ? `${key}: power` : `${key}: set power`) : (narrow ? `${key}: ┃ mark` : `${key}: on the ┃ mark!`);
          const cls = meter > 1 ? 'fs-danger' : 'sk-hud';
          const centre = (txt: string) => { const pad = Math.max(0, Math.floor((C - txt.length) / 2)); return (' '.repeat(pad) + txt).slice(0, C).padEnd(C); };
          if (bottom) {
            lines[R - 2] = `<span class="sk-hud">${esc(centre(hint))}</span>`;
            lines[R - 1] = `<span class="${cls}">${esc(centre(`${label}[${bar.join('')}]`))}</span>`;
          } else {
            // in the open sky, centred above the course (the hole banner flashes two rows higher)
            const row = Math.max(3, Math.floor((BASE - MAXH) / 2) - 2) + 2;
            lines[row] = `<span class="${cls}">${esc(centre(`${label}[${bar.join('')}]`))}</span>`;
            lines[row + 1] = `<span class="sk-dim">${esc(centre(hint))}</span>`;
          }
        }
        const put = (row: number, txt: string, cls?: string) => overlay(lines, row, txt, C, cls);
        const mid = Math.max(3, Math.floor((BASE - MAXH) / 2) - 2);
        if (state === 'title') {
          put(mid - 2, '╔══════════════════════╗'); put(mid - 1, '║       GOLF.EXE       ║'); put(mid, '╚══════════════════════╝');
          put(mid + 2, env.touch ? '▲ ▼ aim · SWING ×3: start · power · accuracy' : '↑/↓ angle  ·  SPACE ×3: start · power · accuracy', 'sk-dim');
          put(mid + 3, C < 60 ? 'stop on ┃ · green = putt (2 taps)' : 'stop the meter on the ┃ mark · on the green it\'s a putt (2 taps)', 'sk-dim');
          put(mid + 4, C < 60 ? 'wind · sand stops · water/OB +1' : 'mind the wind · sand stops you dead · water and OB cost a stroke', 'sk-dim');
          put(mid + 6, env.touch ? 'TAP TO TEE OFF' : 'PRESS SPACE TO TEE OFF', 'sk-blink');
        } else if (state === 'card') {
          const pars = holes.map((x) => x.par), tp = pars.reduce((a, b) => a + b, 0), ts = strokes.reduce((a, b) => a + b, 0), d = ts - tp;
          put(mid - 2, '*  S C O R E C A R D  *');
          put(mid, `HOLE   ${pars.map((_, i) => String(i + 1).padStart(3)).join('')}   TOT`, 'sk-dim');
          put(mid + 1, `PAR    ${pars.map((p) => String(p).padStart(3)).join('')}   ${String(tp).padStart(3)}`, 'sk-dim');
          put(mid + 2, `YOU    ${strokes.map((s) => String(s).padStart(3)).join('')}   ${String(ts).padStart(3)}  (${d === 0 ? 'E' : d > 0 ? '+' + d : d})`, 'sk-msg');
          put(mid + 4, `points ${totalPoints()}   ·   best ${env.best()}`, 'sk-dim');
          put(mid + 6, env.touch ? 'TAP TO PLAY AGAIN' : 'R / SPACE TO PLAY AGAIN · ESC FOR MENU', 'sk-blink');
        } else if (msgT > 0) put(mid, msg, 'sk-flash');
        return lines;
      },
      key(k, down) {
        if (k === ' ' || k === 'Enter') { if (down) tap(); return true; }
        if ((k === 'r' || k === 'R') && state === 'card') { if (down) start(); return true; }
        if (k === 'ArrowUp' || k === 'w' || k === 'W') { if (down) nudgeAngle(5); return true; }
        if (k === 'ArrowDown' || k === 's' || k === 'S') { if (down) nudgeAngle(-5); return true; }
        return false;
      },
      pointer(type, side) {
        if (type !== 'down') return;
        if (state === 'title' || state === 'card') { start(); return; }
        if (side === 'r') tap();
        else if (state === 'aim') { angle = angle >= 70 ? 10 : angle + 10; h.blip?.(); }
      },
    };

    function totalPoints() { return strokes.reduce((a, s, i) => a + POINTS(s - holes[i].par, s), 0); }
    // the title screen shows a hole in the background
    function newRoundPreview() { holes = [makeHole(C * 1.4, 3, false)]; hi = 0; bx = 4; by = hAt(4); }
  },
};
