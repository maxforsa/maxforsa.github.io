/* SKI.EXE — endless downhill. ←/→ or A/D steer; touch: hold left/right half.
   Past BEAR_AT metres a bear comes out of the forest and gives chase: it closes in from above and tracks
   you sideways (a bit slower than you can steer). Coffee makes you pull away, gates shove it back a little. */
import { type Game, esc, overlay, rand } from './core';

type Cell = { ch: string; k: 'tree' | 'rock' | 'gate' | 'cup' | 'forest' | 'edge' };

export const ski: Game = {
  id: 'ski', name: 'SKI.EXE', blurb: 'downhill · trees, gates, coffee', maxCols: 64, edges: true,
  pad: [{ label: '◀', key: 'ArrowLeft' }, { label: '▶', key: 'ArrowRight' }],
  create(env) {
    const { cols: COLS, rows: ROWS, hooks: h } = env;
    const SKIER_ROW = Math.floor(ROWS * 0.28);
    let state: 'title' | 'play' | 'crash' = 'title';
    const BEAR_AT = 300, BEAR_X = 10.5, BEAR_CLOSE = 0.75; // metres · cols/s sideways · rows/s closing
    const BEAR = ['ʕ', '•', 'ᴥ', '•', 'ʔ'];
    let bear: { x: number; y: number } | null = null, warned = false, eaten = false;
    let world: (Cell | null)[][] = [];
    let x = COLS / 2, dir = 0, dist = 0, bonus = 0, speed = 7, boost = 0, acc = 0;
    let trail: number[] = [];
    let pendingGate: { row: number; l: number; r: number }[] = [];
    let flash = '', flashT = 0;
    const held = { l: false, r: false };
    const emptyRow = (): (Cell | null)[] => Array(COLS).fill(null);

    // the run: a groomed piste that winds down the mountain and slowly narrows; forest on both sides
    const pisteCenter = (d: number) => COLS / 2 + COLS * 0.16 * Math.sin(d * 0.028) + COLS * 0.04 * Math.sin(d * 0.071 + 1.3); // max drift stays below steering speed
    const pisteWidth = (d: number) => Math.max(15, Math.min(COLS - 10, COLS * 0.55 - d / 90));
    let genD = 0; // distance of the row being generated (rows are generated ahead of the skier)

    function genRow(): (Cell | null)[] {
      const row = emptyRow();
      const d = genD++;
      const cen = pisteCenter(d), half = pisteWidth(d) / 2;
      const inside = Math.min(0.03, 0.004 + d / 14000); // obstacles on the piste: rare at the top, more further down
      for (let c = 0; c < COLS; c++) {
        const off = Math.abs(c - cen) - half;
        if (off > 0) {
          // forest: thicker the further from the piste edge
          if (Math.random() < Math.min(0.55, 0.12 + off * 0.06)) row[c] = { ch: Math.random() < 0.6 ? '^' : '▲', k: 'forest' };
        } else if (off > -1.2) {
          if (Math.random() < 0.18) row[c] = { ch: '·', k: 'edge' }; // piste markers
        } else if (Math.random() < inside) {
          row[c] = Math.random() < 0.65 ? { ch: '▲', k: 'tree' } : { ch: 'o', k: 'rock' };
        }
      }
      if (d > 12 && Math.random() < 0.05) {
        const gap = 6, l = Math.round(cen + rand(-half + 4, half - 4 - gap)), rr = l + gap;
        for (let c = l; c <= rr; c++) row[c] = null;
        row[l] = { ch: '|', k: 'gate' }; row[rr] = { ch: '|', k: 'gate' };
        pendingGate.push({ row: ROWS - 1, l, r: rr });
      } else if (d > 12 && Math.random() < 0.02) {
        row[Math.round(cen + rand(-half + 2, half - 2))] = { ch: 'c', k: 'cup' };
      }
      return row;
    }

    function reset() {
      genD = -ROWS; // the rows already on screen are the run above the skier
      world = Array.from({ length: ROWS }, () => genRow());
      for (let r = SKIER_ROW - 1; r <= SKIER_ROW + 3; r++) world[r] = world[r].map((c) => (c && c.k !== 'forest' && c.k !== 'edge' ? null : c)); // clear start
      pendingGate = [];
      x = pisteCenter(-ROWS + SKIER_ROW); dir = 0; dist = 0; bonus = 0; speed = 7; boost = 0; acc = 0; trail = [];
      flash = ''; flashT = 0; bear = null; warned = false; eaten = false;
    }
    const say = (t: string) => { flash = t; flashT = 1.1; };

    function step() {
      world.shift();
      world.push(genRow());
      pendingGate.forEach((g) => g.row--);
      trail.unshift(Math.round(x));
      trail = trail.slice(0, SKIER_ROW);
      dist++;
      const col = Math.round(x);
      const hit = world[SKIER_ROW][col]; // both skis are drawn inside one cell
      pendingGate = pendingGate.filter((g) => {
        if (g.row !== SKIER_ROW) return g.row > SKIER_ROW;
        if (col > g.l && col < g.r) { bonus += 100; say(bear ? 'GATE +100 · BEAR SLOWED' : 'GATE +100'); h.confirm?.(); if (bear) bear.y = Math.max(1, bear.y - 1.5); }
        return false;
      });
      if (!hit) return;
      if (hit.k === 'cup') { bonus += 50; boost = 2.5; say(bear ? 'COFFEE +50 · OUTRUN IT!' : 'COFFEE +50'); h.blip?.(); world[SKIER_ROW][col] = null; return; }
      if (hit.k === 'tree' || hit.k === 'rock' || hit.k === 'gate' || hit.k === 'forest') {
        state = 'crash';
        env.saveBest(dist + bonus);
        h.error?.(); h.crash?.(); env.music.over();
      }
    }

    function start() { reset(); state = 'play'; h.confirm?.(); env.music.start(); }
    reset();

    return {
      dim: () => state !== 'play',
      over: () => state === 'crash',
      update(dt) {
        if (state !== 'play') return;
        dir = held.l === held.r ? 0 : held.l ? -1 : 1;
        x = Math.max(0, Math.min(COLS - 1, x + dir * 16 * dt));
        boost = Math.max(0, boost - dt);
        speed = Math.min(26, 7 + dist / 110) + (boost > 0 ? 5 : 0);
        acc += speed * dt;
        while (acc >= 1 && state === 'play') { acc -= 1; step(); }
        if (state !== 'play') return;
        // the bear
        if (!warned && dist >= BEAR_AT - 120) { warned = true; say('…SOMETHING IN THE TREES'); }
        if (!bear && dist >= BEAR_AT) {
          const side = Math.random() < 0.5 ? -1 : 1;
          bear = { x: Math.max(0, Math.min(COLS - 1, x + side * rand(8, 14))), y: 1 };
          say('A BEAR!! RUN!'); h.error?.();
        }
        if (bear) {
          bear.y = Math.max(1, Math.min(SKIER_ROW, bear.y + (boost > 0 ? -2.4 : BEAR_CLOSE) * dt));
          const dx = x - bear.x;
          bear.x += Math.sign(dx) * Math.min(Math.abs(dx), BEAR_X * dt);
          if (bear.y >= SKIER_ROW - 0.5 && Math.abs(bear.x - x) < 1.5) {
            state = 'crash'; eaten = true; bear.x = x;
            env.saveBest(dist + bonus);
            h.error?.(); h.crash?.(); env.music.over();
          }
        }
        flashT = Math.max(0, flashT - dt);
      },
      render() {
        const col = Math.round(x), best = env.best();
        const lines: string[] = [];
        const hud = ` SKI.EXE   ${String(dist).padStart(5, '0')} m   +${bonus}   BEST ${best}`;
        for (let r = 0; r < ROWS; r++) {
          let line = '';
          for (let c = 0; c < COLS; c++) {
            let out: string | null = null;
            if (r === 0) { line += `<span class="sk-hud">${esc(hud[c] ?? ' ')}</span>`; continue; }
            if (state !== 'title') {
              const s = dir < 0 ? '/' : dir > 0 ? '\\' : '|';
              if (r === SKIER_ROW && state === 'crash' && c === col) out = '<b class="sk-boom">*</b>';
              else if (r === SKIER_ROW && state === 'play' && c === col) out = `<b class="sk-me sk-pair">&nbsp;<i>${s}</i><i>${s}</i></b>`;
              else if (r === SKIER_ROW - 1 && c === col && state === 'play') out = '<b class="sk-me">o</b>';
              else if (r < SKIER_ROW - 1 && r > 0) { if (trail[SKIER_ROW - 1 - r] === c) out = '<span class="sk-trail sk-pair">&nbsp;<i>:</i><i>:</i></span>'; }
            }
            if ((!out || out.includes('sk-trail')) && state !== 'title' && bear && r === Math.round(bear.y)) {
              const k = c - Math.round(bear.x) + 2; // 5-cell face centred on the bear
              if (k >= 0 && k < BEAR.length) out = `<b class="sk-bear">${BEAR[k]}</b>`;
            }
            if (!out) { const cell = world[r]?.[c]; out = cell ? `<span class="sk-${cell.k}">${esc(cell.ch)}</span>` : ' '; }
            line += out;
          }
          lines.push(line);
        }
        const put = (row: number, t: string, cls?: string) => overlay(lines, row, t, COLS, cls);
        if (state === 'title') {
          const m = Math.floor(ROWS / 2) - 4;
          put(m, '╔══════════════════════╗'); put(m + 1, '║       SKI.EXE        ║'); put(m + 2, '╚══════════════════════╝');
          put(m + 4, env.touch ? 'hold ◀ ▶ (or the screen sides) to steer' : '←/→ or A/D to steer', 'sk-dim');
          put(m + 5, 'ski through | | gates +100 · grab c coffee +50', 'sk-dim');
          put(m + 6, `past ${BEAR_AT} m, watch your back…`, 'sk-dim');
          put(m + 8, env.touch ? 'TAP TO START' : 'PRESS SPACE TO START', 'sk-blink');
        } else if (state === 'crash') {
          const m = Math.floor(ROWS / 2) - 2;
          put(m, eaten ? '* * *  EATEN BY A BEAR  * * *' : '* * *  W I P E O U T  * * *');
          put(m + 2, `score ${dist + bonus}   ·   best ${best}`, 'sk-dim');
          put(m + 4, env.touch ? 'TAP TO RETRY' : 'R / SPACE TO RETRY · ESC FOR MENU', 'sk-blink');
        } else if (flashT > 0) put(SKIER_ROW + 2, flash, 'sk-flash');
        return lines;
      },
      key(k, down) {
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { held.l = down; return true; }
        if (k === 'ArrowRight' || k === 'd' || k === 'D') { held.r = down; return true; }
        if ((k === ' ' || k === 'Enter') && state !== 'play') { if (down) start(); return true; }
        if ((k === 'r' || k === 'R') && state === 'crash') { if (down) start(); return true; }
        return false;
      },
      pointer(type, side) {
        if (type === 'down' && state !== 'play') { start(); return; }
        if (type === 'down') { held.l = side === 'l'; held.r = side === 'r'; } else held.l = held.r = false;
      },
    };
  },
};
