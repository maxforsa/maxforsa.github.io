/* TRAIL.EXE — side-scrolling trail run over rolling hills. Space/↑ jump, ↓ duck.
 * Touch: tap right half to jump, hold left half to duck. */
import { type Game, Grid, overlay, rand, hud } from './core';

type Kind = 'root' | 'rock' | 'boulder' | 'branch' | 'gel';
// wx = world column (obstacles stay glued to the terrain as the world scrolls); lift = rows above the ground
type Ob = { wx: number; kind: Kind; art: string[]; lift: number; got?: boolean };

const SPR = {
  runA: [' o ', '/|\\', '/ \\'],
  runB: [' o ', '\\|/', ' | '],
  jump: ['\\o/', ' | ', '/ \\'],
  duck: ['_o_', '/ \\'],
  down: [' * ', '\\o/', '___'],
};

export const trail: Game = {
  id: 'trail', name: 'TRAIL.EXE', blurb: 'run · jump roots, duck branches', maxCols: 96,
  pad: [{ label: '▼ DUCK', key: 'ArrowDown' }, { label: '▲ JUMP', key: 'ArrowUp', grow: 1.6 }],
  create(env) {
    const { cols: C, rows: R, hooks: h } = env;
    const BASE = R - 3; // ground row at elevation 0
    const MAXH = Math.max(2, Math.min(7, Math.floor((R - 14) / 3))); // hill height scales with the screen
    const RX = Math.max(5, Math.floor(C * 0.15)); // runner's left column
    const G = 44, JUMP = 18; // gravity / jump velocity (rows per second²/second)

    /** terrain elevation (rows) at world column w — gentle stepped hills, flat for the first stretch */
    const hill = (w: number) => {
      const ramp = Math.max(0, Math.min(1, (w - 60) / 80));
      const v = (Math.sin(w * 0.045) + 1) * 0.5 * 0.7 + (Math.sin(w * 0.13 + 0.7) + 1) * 0.5 * 0.3;
      return Math.round(v * MAXH * ramp);
    };
    const groundRow = (w: number) => BASE - hill(Math.floor(w));
    /** highest ground under a span of columns (what something standing there rests on) */
    const groundUnder = (w: number, width: number) => { let m = 0; for (let i = 0; i < width; i++) m = Math.max(m, hill(Math.floor(w) + i)); return m; };

    let state: 'title' | 'play' | 'over' = 'title';
    let obs: Ob[] = [], dist = 0, bonus = 0, speed = 14, alt = 0, vy = 0, t = 0, scroll = 0, gap = 26;
    let duckHeld = false, flash = '', flashT = 0, cause = '';

    function make(kind: Kind): { art: string[]; lift: number } {
      switch (kind) {
        case 'root': return { art: ['~^~'], lift: 0 };
        case 'rock': return { art: ['▄▄'], lift: 0 };
        case 'boulder': return { art: [' ▄▄ ', '████'], lift: 0 };
        case 'branch': return { art: ['\\~~~~~/', '═══════'], lift: 2 }; // head height: duck under it
        case 'gel': return { art: ['♦'], lift: Math.random() < 0.5 ? 1 : 4 };
      }
    }
    function spawn() {
      const r = Math.random();
      let kind: Kind = 'root';
      if (dist > 60 && r < 0.22) kind = 'branch';
      else if (dist > 120 && r < 0.38) kind = 'boulder';
      else if (r < 0.62) kind = 'rock';
      else if (r < 0.9) kind = 'root';
      else kind = 'gel';
      const wx = Math.floor(scroll) + C + 1;
      obs.push({ wx, kind, ...make(kind) });
      if (kind !== 'gel' && Math.random() < 0.3) obs.push({ wx: wx + Math.floor(rand(6, 10)), kind: 'gel', ...make('gel') });
      gap = rand(speed * 1.05, speed * 2.3) + 8;
    }
    /** top row of an obstacle on screen */
    // branches hang relative to the highest ground under them *plus a runner's width either side*, so a ducking
    // runner standing anywhere underneath (even on the next step up the hill) always clears them
    const obTop = (o: Ob) => {
      const pad = o.kind === 'branch' ? 3 : 0;
      return BASE - groundUnder(o.wx - pad, o.art[0].length + pad * 2) - o.lift - o.art.length;
    };

    function reset() { obs = []; dist = 0; bonus = 0; speed = 14; alt = 0; vy = 0; t = 0; scroll = 0; gap = 26; duckHeld = false; flash = ''; flashT = 0; }
    function start() { reset(); state = 'play'; h.confirm?.(); env.music.start(); }
    const say = (s: string) => { flash = s; flashT = 1; };
    const groundHere = () => groundUnder(scroll + RX, 3);
    const onGround = () => alt - groundHere() < 0.6 && vy <= 0;
    const ducking = () => duckHeld && onGround();
    function sprite() {
      if (state === 'over') return SPR.down;
      if (!onGround()) return SPR.jump;
      if (ducking()) return SPR.duck;
      return Math.floor(t * 10) % 2 ? SPR.runA : SPR.runB;
    }
    const runnerTop = (s: string[]) => BASE - 1 - Math.round(alt) - s.length + 1;
    function runnerCells() {
      const s = sprite(), top = runnerTop(s);
      const cells: [number, number][] = [];
      s.forEach((line, j) => [...line].forEach((ch, i) => { if (ch !== ' ') cells.push([RX + i, top + j]); }));
      return cells;
    }
    function overlaps(o: Ob, cells: [number, number][]) {
      const ox = Math.round(o.wx - scroll), top = obTop(o);
      return o.art.some((line, j) => [...line].some((ch, i) => ch !== ' ' && cells.some(([c, r]) => c === ox + i && r === top + j)));
    }
    function jump() { if (state === 'play' && onGround() && !duckHeld) { vy = JUMP; alt = Math.max(alt, groundHere()) + 0.01; } }
    const DNF: Record<Kind, string> = {
      root: 'caught a toe on a root', rock: 'kicked a rock', boulder: 'ran into a boulder', branch: 'took a branch to the face', gel: '',
    };

    // background: mountain ridge (parallax), sits above the tallest hills
    const ridge = (x: number) => Math.round(3 + 2.2 * Math.sin(x * 0.07) + 1.4 * Math.sin(x * 0.023 + 1.3));
    const cloudAt = (x: number) => ((Math.floor(x) * 7919) % 97) < 3;
    const MTN = BASE - MAXH - 5;

    return {
      dim: () => state === 'title' || state === 'over',
      over: () => state === 'over',
      update(dt) {
        t += dt; flashT = Math.max(0, flashT - dt);
        if (state !== 'play') return;
        speed = Math.min(34, 14 + dist / 60);
        const dx = speed * dt;
        dist += dx / 2; scroll += dx;
        obs = obs.filter((o) => o.wx - scroll + o.art[0].length > 0);
        if (!obs.length || Math.max(...obs.map((o) => o.wx - scroll)) < C - gap) spawn();
        // vertical: gravity, then rest on (or step up onto) the terrain
        const g = groundHere();
        vy -= G * dt; alt += vy * dt;
        if (alt <= g) { alt = g; vy = 0; }
        const cells = runnerCells();
        for (const o of obs) {
          if (!overlaps(o, cells)) continue;
          if (o.kind === 'gel') { if (!o.got) { o.got = true; bonus += 25; say('GEL +25'); h.blip?.(); } continue; }
          state = 'over'; cause = DNF[o.kind];
          env.saveBest(Math.floor(dist) + bonus);
          h.error?.(); h.crash?.(); env.music.over();
          return;
        }
      },
      render() {
        const gr = new Grid(C, R);
        const ground = Array.from({ length: C }, (_, c) => groundRow(c + scroll));
        // sky + far ridge (parallax), kept above the hills
        for (let c = 0; c < C; c++) {
          const wx = c + scroll * 0.15;
          if (cloudAt(wx) && R > 16) gr.text(c, 2 + (Math.floor(wx) % 3), '.-~~-.', 'tr-cloud');
          const mx = Math.floor(c + scroll * 0.3), a = ridge(mx), b = ridge(mx + 1);
          const top = MTN - a;
          if (top > 1) gr.set(c, top, b > a ? '/' : b < a ? '\\' : '_', 'tr-ridge');
          for (let r = top + 1; r <= MTN + 1 && r < ground[c] - 1; r++) if ((mx + r) % 3 === 0) gr.set(c, r, r - top < 2 ? ':' : '.', 'tr-mtn');
        }
        // terrain: surface + solid dirt below it
        for (let c = 0; c < C; c++) {
          const row = ground[c], w = Math.floor(c + scroll);
          const prev = c > 0 ? ground[c - 1] : row, next = c < C - 1 ? ground[c + 1] : row;
          gr.set(c, row, next < row ? '▟' : prev < row ? '▙' : '▀', 'tr-ground');
          for (let r = row + 1; r < R; r++) {
            const k = (w * 31 + r * 17) % 13;
            gr.set(c, r, k === 0 ? '.' : k === 5 ? ',' : r === row + 1 ? '░' : ' ', 'tr-dirt');
          }
        }
        // obstacles + gels
        for (const o of obs) {
          if (o.got) continue;
          const x = Math.round(o.wx - scroll), top = obTop(o);
          o.art.forEach((line, j) => gr.text(x, top + j, line, `tr-${o.kind}`));
        }
        // runner
        const s = sprite(), top = runnerTop(s);
        s.forEach((line, j) => gr.text(RX, top + j, line, state === 'over' ? 'sk-boom' : 'sk-me'));

        const lines = gr.html();
        const best = env.best(), elev = hill(Math.floor(scroll + RX)) * 12;
        lines[0] = `<span class="sk-hud">${hud(C, ` TRAIL.EXE   ${String(Math.floor(dist)).padStart(5, '0')} m   ▲ ${String(elev).padStart(3)} m   +${bonus}   BEST ${best}`, ` TRAIL ${Math.floor(dist)}m  ▲${elev}m  +${bonus}  BEST ${best}`)}</span>`;
        const put = (row: number, txt: string, cls?: string) => overlay(lines, row, txt, C, cls);
        const mid = Math.max(2, Math.floor((BASE - MAXH) / 2));
        if (state === 'title') {
          const m = mid - 4;
          put(m, '╔══════════════════════╗'); put(m + 1, '║      TRAIL.EXE       ║'); put(m + 2, '╚══════════════════════╝');
          put(m + 4, env.touch ? '▲ JUMP · hold ▼ DUCK' : 'SPACE / ↑ jump  ·  ↓ duck', 'sk-dim');
          put(m + 5, C < 60 ? 'jump ~^~ ▄▄ · duck ═══ · grab ♦' : 'jump ~^~ roots and rocks · duck ═══ branches · grab ♦ gels', 'sk-dim');
          put(m + 7, env.touch ? 'TAP TO START' : 'PRESS SPACE TO START', 'sk-blink');
        } else if (state === 'over') {
          const m = mid - 2;
          put(m, '*  D N F  *');
          put(m + 1, cause, 'sk-dim');
          put(m + 3, `${Math.floor(dist)} m + ${bonus}   ·   best ${best}`, 'sk-dim');
          put(m + 5, env.touch ? 'TAP TO RUN AGAIN' : 'R / SPACE TO RUN AGAIN · ESC FOR MENU', 'sk-blink');
        } else if (flashT > 0) put(mid, flash, 'sk-flash');
        return lines;
      },
      key(k, down) {
        const jumpKey = k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W';
        if ((jumpKey || k === 'Enter') && state !== 'play') { if (down) start(); return true; }
        if ((k === 'r' || k === 'R') && state === 'over') { if (down) start(); return true; }
        if (jumpKey) { if (down) jump(); return true; }
        if (k === 'ArrowDown' || k === 's' || k === 'S') { duckHeld = down; return true; }
        return false;
      },
      pointer(type, side) {
        if (type === 'down' && state !== 'play') { start(); return; }
        if (type === 'down' && side === 'r') jump();
        else if (type === 'down') duckHeld = true;
        else duckHeld = false;
      },
    };
  },
};
