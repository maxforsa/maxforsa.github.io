/* TRAIL.EXE — side-scrolling trail run. Space/↑ jump, ↓ duck.
 * Touch: tap right half to jump, hold left half to duck. */
import { type Game, Grid, overlay, rand } from './core';

type Kind = 'root' | 'rock' | 'boulder' | 'branch' | 'gel';
type Ob = { x: number; kind: Kind; art: string[]; top: number; got?: boolean };

const SPR = {
  runA: [' o ', '/|\\', '/ \\'],
  runB: [' o ', '\\|/', ' | '],
  jump: ['\\o/', ' | ', '/ \\'],
  duck: ['_o_', '/ \\'],
  down: [' * ', '\\o/', '___'],
};

export const trail: Game = {
  id: 'trail', name: 'TRAIL.EXE', blurb: 'run · jump roots, duck branches', maxCols: 96,
  create(env) {
    const { cols: C, rows: R, hooks: h } = env;
    const GR = R - 3; // ground row
    const RX = Math.max(5, Math.floor(C * 0.15)); // runner's left column
    const G = 44, JUMP = 18; // gravity / jump velocity in rows per second(²)

    let state: 'title' | 'play' | 'over' = 'title';
    let obs: Ob[] = [], dist = 0, bonus = 0, speed = 14, y = 0, vy = 0, t = 0, scroll = 0, gap = 26;
    let duckHeld = false, flash = '', flashT = 0, cause = '';

    function art(kind: Kind): { art: string[]; top: number } {
      switch (kind) {
        case 'root': return { art: ['~^~'], top: GR - 1 };
        case 'rock': return { art: ['▄▄'], top: GR - 1 };
        case 'boulder': return { art: [' ▄▄ ', '████'], top: GR - 2 };
        case 'branch': return { art: ['\\~~~~~/', '═══════'], top: GR - 4 }; // head height: duck under it
        case 'gel': return { art: ['♦'], top: Math.random() < 0.5 ? GR - 2 : GR - 5 };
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
      obs.push({ x: C + 1, kind, ...art(kind) });
      if (kind !== 'gel' && Math.random() < 0.3) obs.push({ x: C + 1 + Math.floor(rand(6, 10)), kind: 'gel', ...art('gel') });
      gap = rand(speed * 1.05, speed * 2.3) + 8;
    }
    function reset() { obs = []; dist = 0; bonus = 0; speed = 14; y = 0; vy = 0; t = 0; gap = 26; duckHeld = false; flash = ''; flashT = 0; }
    function start() { reset(); state = 'play'; h.confirm?.(); env.music.start(); }
    const say = (s: string) => { flash = s; flashT = 1; };
    const ducking = () => duckHeld && y === 0;
    function sprite() {
      if (state === 'over') return SPR.down;
      if (y > 0) return SPR.jump;
      if (ducking()) return SPR.duck;
      return Math.floor(t * 10) % 2 ? SPR.runA : SPR.runB;
    }
    /** runner cells (col,row) that aren't blank */
    function runnerCells() {
      const s = sprite(), base = GR - 1 - Math.round(y), top = base - s.length + 1;
      const cells: [number, number][] = [];
      s.forEach((line, j) => [...line].forEach((ch, i) => { if (ch !== ' ') cells.push([RX + i, top + j]); }));
      return cells;
    }
    function overlaps(o: Ob, cells: [number, number][]) {
      const ox = Math.round(o.x);
      return o.art.some((line, j) => [...line].some((ch, i) => ch !== ' ' && cells.some(([c, r]) => c === ox + i && r === o.top + j)));
    }
    const DNF: Record<Kind, string> = {
      root: 'caught a toe on a root', rock: 'kicked a rock', boulder: 'ran into a boulder', branch: 'took a branch to the face', gel: '',
    };

    // background: mountain ridge height at world column x
    const ridge = (x: number) => Math.round(3 + 2.2 * Math.sin(x * 0.07) + 1.4 * Math.sin(x * 0.023 + 1.3));
    const cloudAt = (x: number) => ((Math.floor(x) * 7919) % 97) < 3;

    return {
      update(dt) {
        t += dt; flashT = Math.max(0, flashT - dt);
        if (state !== 'play') return;
        speed = Math.min(34, 14 + dist / 60);
        const dx = speed * dt;
        dist += dx / 2; scroll += dx;
        obs.forEach((o) => (o.x -= dx));
        obs = obs.filter((o) => o.x + o.art[0].length > 0);
        if (!obs.length || Math.max(...obs.map((o) => o.x)) < C - gap) spawn();
        if (y > 0 || vy > 0) { vy -= G * dt; y = Math.max(0, y + vy * dt); if (y === 0) vy = 0; }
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
        const g = new Grid(C, R);
        // sky + far ridge (parallax)
        for (let c = 0; c < C; c++) {
          const wx = c + scroll * 0.15;
          if (cloudAt(wx) && R > 16) g.text(c, 3 + (Math.floor(wx) % 3), '.-~~-.', 'tr-cloud');
          const mx = Math.floor(c + scroll * 0.3), a = ridge(mx), b = ridge(mx + 1);
          const top = GR - 5 - a;
          g.set(c, top, b > a ? '/' : b < a ? '\\' : '_', 'tr-ridge');
          // fill the mountain body with a faint texture so it reads as a solid range
          for (let r = top + 1; r <= GR - 4; r++) if ((mx + r) % 3 === 0) g.set(c, r, r - top < 2 ? ':' : '.', 'tr-mtn');
        }
        // ground + dirt texture
        for (let c = 0; c < C; c++) {
          g.set(c, GR, '▀', 'tr-ground');
          const w = Math.floor(c + scroll);
          if ((w * 31) % 11 === 0) g.set(c, GR + 1, '.', 'tr-dirt');
          if ((w * 17) % 23 === 0) g.set(c, GR + 2, ',', 'tr-dirt');
        }
        // obstacles + gels
        for (const o of obs) {
          if (o.got) continue;
          o.art.forEach((line, j) => g.text(Math.round(o.x), o.top + j, line, `tr-${o.kind}`));
        }
        // runner
        const s = sprite(), base = GR - 1 - Math.round(y), top = base - s.length + 1;
        s.forEach((line, j) => g.text(RX, top + j, line, state === 'over' ? 'sk-boom' : 'sk-me'));
        const lines = g.html();
        const best = env.best();
        overlay(lines, 0, '', C);
        lines[0] = `<span class="sk-hud">${(` TRAIL.EXE   ${String(Math.floor(dist)).padStart(5, '0')} m   +${bonus}   BEST ${best}`).padEnd(C)}</span>`;
        const put = (row: number, txt: string, cls?: string) => overlay(lines, row, txt, C, cls);
        if (state === 'title') {
          const m = Math.max(2, Math.floor(GR / 2) - 5);
          put(m, '╔══════════════════════╗'); put(m + 1, '║      TRAIL.EXE       ║'); put(m + 2, '╚══════════════════════╝');
          put(m + 4, env.touch ? 'tap right side: jump · hold left side: duck' : 'SPACE / ↑ jump  ·  ↓ duck', 'sk-dim');
          put(m + 5, 'jump ~^~ roots and rocks · duck ═══ branches · grab ♦ gels', 'sk-dim');
          put(m + 7, env.touch ? 'TAP TO START' : 'PRESS SPACE TO START', 'sk-blink');
        } else if (state === 'over') {
          const m = Math.max(2, Math.floor(GR / 2) - 3);
          put(m, '*  D N F  *');
          put(m + 1, cause, 'sk-dim');
          put(m + 3, `${Math.floor(dist)} m + ${bonus}   ·   best ${best}`, 'sk-dim');
          put(m + 5, env.touch ? 'TAP TO RUN AGAIN' : 'R / SPACE TO RUN AGAIN · ESC FOR MENU', 'sk-blink');
        } else if (flashT > 0) put(Math.max(2, GR - 8), flash, 'sk-flash');
        return lines;
      },
      key(k, down) {
        const jumpKey = k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W';
        if ((jumpKey || k === 'Enter') && state !== 'play') { if (down) start(); return true; }
        if ((k === 'r' || k === 'R') && state === 'over') { if (down) start(); return true; }
        if (jumpKey) { if (down && y === 0 && !duckHeld) { vy = JUMP; y = 0.01; } return true; }
        if (k === 'ArrowDown' || k === 's' || k === 'S') { duckHeld = down; return true; }
        return false;
      },
      pointer(type, side) {
        if (type === 'down' && state !== 'play') { start(); return; }
        if (type === 'down' && side === 'r') { if (y === 0) { vy = JUMP; y = 0.01; } }
        else if (type === 'down') duckHeld = true;
        else duckHeld = false;
      },
    };
  },
};
