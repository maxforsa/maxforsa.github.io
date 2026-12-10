/* ARCADE.SYS — shared engine for the hidden console games.
 * Owns the overlay, the channel-switch intro, the fake loader, the game menu,
 * input routing, best scores and the channel-back outro. Each game only
 * implements update / render / key / pointer. */

import { playMusic, stopMusic, jingle, toggleMusic, musicMuted } from './chip';
import { soundIsOn } from '../sound';

export type Hooks = {
  channel?: () => void; blip?: () => void; confirm?: () => void; error?: () => void;
  crash?: () => void; onExit?: () => void;
};
export type Env = {
  cols: number; rows: number; hooks: Hooks; touch: boolean;
  best: () => number; saveBest: (n: number) => void;
  music: { start: () => void; over: () => void; win: () => void }; // chiptune cues
};
export interface GameInstance {
  update(dt: number): void;
  render(): string[]; // exactly `rows` lines of HTML
  key(key: string, down: boolean): boolean; // true = handled
  pointer(type: 'down' | 'up', side: 'l' | 'r'): void;
}
export interface Game {
  id: string; name: string; blurb: string;
  maxCols?: number; // playfield width cap (columns)
  edges?: boolean; // dashed side edges (ski slope)
  create(env: Env): GameInstance;
}

/* ---------- helpers shared by games ---------- */
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
export const center = (s: string, cols: number) => ' '.repeat(Math.max(0, Math.floor((cols - s.length) / 2))) + s;
/** replace a whole row with centred text */
export function overlay(lines: string[], row: number, text: string, cols: number, cls = 'sk-msg') {
  if (row > 0 && row < lines.length) lines[row] = `<span class="${cls}">${esc(center(text, cols).padEnd(cols))}</span>`;
}
/** character grid with a CSS class per cell; html() merges runs of the same class */
export class Grid {
  ch: string[][]; cls: string[][];
  constructor(public cols: number, public rows: number) {
    this.ch = Array.from({ length: rows }, () => Array(cols).fill(' '));
    this.cls = Array.from({ length: rows }, () => Array(cols).fill(''));
  }
  set(c: number, r: number, ch: string, cls = '') {
    c = Math.round(c); r = Math.round(r);
    if (r < 0 || r >= this.rows || c < 0 || c >= this.cols || ch === ' ') return;
    this.ch[r][c] = ch; this.cls[r][c] = cls;
  }
  text(c: number, r: number, s: string, cls = '') { for (let i = 0; i < s.length; i++) this.set(c + i, r, s[i], cls); }
  html(): string[] {
    return this.ch.map((row, r) => {
      let out = '', run = '', cur = this.cls[r][0];
      const flush = () => { if (run) out += cur ? `<span class="${cur}">${esc(run)}</span>` : esc(run); run = ''; };
      row.forEach((ch, c) => { const k = this.cls[r][c]; if (k !== cur) { flush(); cur = k; } run += ch; });
      flush();
      return out;
    });
  }
}
export const isTouch = () => matchMedia('(hover: none) and (pointer: coarse)').matches;

/* ---------- the arcade ---------- */
let running = false;

export function runArcade(games: Game[], h: Hooks = {}, startId?: string) {
  if (running) return;
  const screen = document.getElementById('screen');
  if (!screen) return;
  running = true;

  const el = document.createElement('div');
  el.className = 'ski';
  el.setAttribute('role', 'application');
  el.setAttribute('aria-label', 'Arcade — ASCII games. Arrow keys and Space to play, Escape for menu or to exit.');
  const pre = document.createElement('pre');
  const xBtn = document.createElement('button');
  xBtn.type = 'button'; xBtn.className = 'arc-x';
  const mBtn = document.createElement('button');
  mBtn.type = 'button'; mBtn.className = 'arc-x arc-m'; mBtn.setAttribute('aria-label', 'Toggle music');
  el.append(pre, xBtn, mBtn);
  screen.appendChild(el);
  (document.activeElement as HTMLElement | null)?.blur();

  // measure the character grid
  const probe = document.createElement('span');
  probe.textContent = 'MMMMMMMMMM';
  pre.appendChild(probe);
  const cw = probe.getBoundingClientRect().width / 10;
  const lh = parseFloat(getComputedStyle(pre).lineHeight) || 18;
  pre.textContent = '';
  const FCOLS = Math.max(24, Math.floor((el.clientWidth - 24) / cw));
  const ROWS = Math.max(14, Math.floor((el.clientHeight - 24) / lh));
  const MCOLS = Math.min(FCOLS, 64);

  const reduce = document.documentElement.dataset.motion === 'reduce';
  const T_SWITCH = reduce ? 0 : 0.17, T_STATIC = reduce ? 0 : 0.6, T_LOAD = T_STATIC + 2.4;
  const LOAD_LINES = [
    '> mounting cartridges ....... ok',
    '> waxing skis ............... ok',
    '> lacing trail shoes ........ ok',
    '> untangling fishing line ... ok (mostly)',
    '> brewing coffee ............ ok',
  ];
  let phase: 'intro' | 'menu' | 'game' | 'outro' = 'intro';
  let introT = 0, outroT = 0, shownLines = 0;
  let sel = Math.max(0, games.findIndex((g) => g.id === startId));
  let cur: Game | null = null, inst: GameInstance | null = null;
  const menuRows = new Map<number, number>();

  const bestKey = (g: Game) => `arcade-best-${g.id}`;
  const bestOf = (g: Game) => {
    try { return Number(localStorage.getItem(bestKey(g)) ?? (g.id === 'ski' ? localStorage.getItem('ski-best') : 0)) || 0; } catch { return 0; }
  };

  function launch(i: number) {
    const g = games[i]; sel = i; cur = g;
    inst = g.create({
      cols: Math.min(FCOLS, g.maxCols ?? FCOLS), rows: ROWS, hooks: h, touch: isTouch(),
      best: () => bestOf(g),
      saveBest: (n) => { if (n > bestOf(g)) try { localStorage.setItem(bestKey(g), String(n)); } catch {} },
      music: {
        start: () => { playMusic(g.id); jingle('start'); },
        over: () => { stopMusic(); jingle('over'); },
        win: () => jingle('win'),
      },
    });
    phase = 'game'; h.confirm?.();
    playMusic(g.id);
  }
  function toMenu() { cur = null; inst = null; phase = 'menu'; h.blip?.(); playMusic('menu'); }
  function endIntro() {
    if (startId && games.some((g) => g.id === startId)) launch(sel);
    else { phase = 'menu'; h.confirm?.(); playMusic('menu'); }
  }

  /* ----- screens ----- */
  function drawStatic(osd: string) {
    const ramp = '  ..::░░▒▓';
    const bar = Math.floor(Math.random() * ROWS);
    const lines: string[] = [];
    for (let r = 0; r < ROWS; r++) {
      let s = '';
      for (let c = 0; c < FCOLS; c++) s += r === bar ? '▓' : ramp[Math.floor(Math.random() * ramp.length)];
      lines.push(esc(s));
    }
    lines[1] = esc(lines[1].slice(0, FCOLS - osd.length - 2)) + `<b class="sk-osd">${esc(osd)}</b>` + '  ';
    pre.innerHTML = `<span class="sk-static">${lines.join('\n')}</span>`;
  }

  function drawLoading() {
    const p = Math.max(0, Math.min(1, (introT - T_STATIC) / (T_LOAD - T_STATIC - 0.35)));
    const pct = p < 0.5 ? Math.round(87 * (1 - (1 - p / 0.5) ** 2)) : p < 0.72 ? 87 : Math.round(87 + 13 * ((p - 0.72) / 0.28));
    const n = Math.min(LOAD_LINES.length, Math.floor(p * (LOAD_LINES.length + 1)));
    if (n > shownLines) { shownLines = n; h.blip?.(); }
    const W = 46, barW = 30, filled = Math.round((barW * pct) / 100);
    const block = [
      'ARCADE.SYS  v1.0',
      '(c) 2026 M. FORSLUND · ALL HIGH SCORES RESERVED',
      '',
      ...LOAD_LINES.slice(0, n),
      ...Array(LOAD_LINES.length - n).fill(''),
      '',
      `[${'█'.repeat(filled)}${'░'.repeat(barW - filled)}] ${String(pct).padStart(3)}%`,
      pct >= 100 ? 'READY.' : 'LOADING' + '.'.repeat(1 + (Math.floor(introT * 4) % 3)),
    ];
    const top = Math.max(1, Math.floor((ROWS - block.length) / 2));
    const left = ' '.repeat(Math.max(0, Math.floor((MCOLS - W) / 2)));
    const lines = Array(ROWS).fill('');
    block.forEach((t, i) => {
      const cls = i === 0 ? 'sk-msg' : t.startsWith('[') || t === 'READY.' ? 'sk-hud' : 'sk-dim';
      lines[top + i] = `<span class="${cls}">${esc(left + t)}</span>`;
    });
    lines[ROWS - 2] = `<span class="sk-dim">${esc(center('any key to skip', MCOLS))}</span>`;
    pre.innerHTML = lines.join('\n');
  }

  function drawMenu() {
    const W = MCOLS, lines: string[] = Array(ROWS).fill('');
    menuRows.clear();
    const box = 34;
    // table columns: pad to the longest name/blurb so every row (and the header) has the same width
    const NW = Math.max(...games.map((g) => g.name.length)), BW = Math.max(...games.map((g) => g.blurb.length));
    const block: [string, string, number?][] = [
      ['╔' + '═'.repeat(box) + '╗', 'sk-msg'],
      ['║' + center('A R C A D E . S Y S', box).padEnd(box) + '║', 'sk-msg'],
      ['╚' + '═'.repeat(box) + '╝', 'sk-msg'],
      ['', ''],
      ['SELECT GAME', 'sk-dim'],
      ['', ''],
      [`  #  ${'GAME'.padEnd(NW)}  ${''.padEnd(BW)}  ${'BEST'.padStart(5)}`, 'sk-hud tbl'],
      ['', ''],
    ];
    games.forEach((g, i) => {
      const line = `${i === sel ? '▸' : ' '} ${i + 1}  ${g.name.padEnd(NW)}  ${g.blurb.padEnd(BW)}  ${String(bestOf(g)).padStart(5)}`;
      block.push([line, i === sel ? 'sk-sel tbl' : 'sk-dim tbl', i], ['', '']);
    });
    const musicHint = !soundIsOn() ? '♪ music: exit and type  sound on' : isTouch() ? '' : `m  music ${musicMuted() ? 'off' : 'on'}`;
    block.push(['', ''], [isTouch() ? 'tap a game to play' : '↑↓ select · enter play · esc exit', 'sk-dim'], [musicHint, 'sk-dim']);
    const top = Math.max(1, Math.floor((ROWS - block.length) / 2));
    block.forEach(([t, cls, gi], i) => {
      const row = top + i;
      if (row >= ROWS) return;
      // table rows share one left edge (centred as a block); everything else is centred per line
      const tblW = 5 + NW + 2 + BW + 2 + 5, left = ' '.repeat(Math.max(0, Math.floor((W - tblW) / 2)));
      const body = cls.includes('tbl') ? (left + t).padEnd(W) : center(t, W).padEnd(W);
      lines[row] = t ? `<span class="${cls.replace(' tbl', '')}">${esc(body)}</span>` : ' '.repeat(W);
      if (gi !== undefined) menuRows.set(row, gi);
    });
    pre.innerHTML = lines.join('\n');
  }

  function draw() {
    el.classList.toggle('ski--bare', phase === 'intro' || phase === 'outro');
    el.classList.toggle('edges', phase === 'game' && !!cur?.edges);
    xBtn.hidden = phase === 'intro' || phase === 'outro';
    xBtn.textContent = phase === 'game' ? '◂ menu' : '✕ exit';
    mBtn.hidden = xBtn.hidden || !soundIsOn();
    mBtn.textContent = musicMuted() ? '♪ off' : '♪ on';
    if (phase === 'intro') {
      if (introT < T_SWITCH) { el.classList.add('ski--pre'); pre.innerHTML = ''; return; }
      el.classList.remove('ski--pre');
      if (introT < T_STATIC) return drawStatic('CH 03 ▸ ARCADE');
      return drawLoading();
    }
    if (phase === 'outro') return drawStatic('CH 01 ▸ MAXOS');
    if (phase === 'menu') return drawMenu();
    pre.innerHTML = inst!.render().join('\n');
  }

  /* ----- loop ----- */
  let last = performance.now(), raf = 0;
  function frame(t: number) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (phase === 'intro') { introT += dt; if (introT >= T_LOAD) endIntro(); }
    if (phase === 'outro') { outroT += dt; if (outroT >= 0.28) return finish(); }
    if (phase === 'game' && !document.hidden) inst!.update(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  /* ----- input (capture phase so the site's own shortcuts stay quiet) ----- */
  function onKey(e: KeyboardEvent) {
    const down = e.type === 'keydown', k = e.key;
    let handled = true;
    if (phase === 'intro' || phase === 'outro') {
      if (down && k === 'Escape') quit();
      else if (down && phase === 'intro' && introT >= T_STATIC) endIntro();
      e.stopPropagation(); e.preventDefault(); return;
    }
    if ((k === 'm' || k === 'M') && (phase === 'menu' || phase === 'game')) {
      if (down) { toggleMusic(); h.blip?.(); }
      e.stopPropagation(); e.preventDefault(); return;
    }
    if (phase === 'menu') {
      const n = games.length;
      if (!down) { /* nothing on key-up */ }
      else if (k === 'Escape') quit();
      else if (k === 'ArrowUp' || k === 'w' || k === 'W') { sel = (sel - 1 + n) % n; h.blip?.(); }
      else if (k === 'ArrowDown' || k === 's' || k === 'S') { sel = (sel + 1) % n; h.blip?.(); }
      else if (k === 'Enter' || k === ' ') launch(sel);
      else if (/^[1-9]$/.test(k) && +k <= n) launch(+k - 1);
      else handled = false;
    } else if (phase === 'game') {
      if (k === 'Escape') { if (down) toMenu(); }
      else handled = inst!.key(k, down) || k === ' ' || k.startsWith('Arrow');
    }
    e.stopPropagation();
    if (handled) e.preventDefault(); // unhandled keys (reload, devtools…) still work
  }

  function onPointer(e: PointerEvent) {
    if (e.target === xBtn || e.target === mBtn) return;
    e.preventDefault();
    if (phase === 'outro') return;
    if (phase === 'intro') { if (e.type === 'pointerdown' && introT >= T_STATIC) endIntro(); return; }
    const r = pre.getBoundingClientRect();
    if (phase === 'menu') {
      if (e.type !== 'pointerdown') return;
      const row = Math.floor((e.clientY - r.top - parseFloat(getComputedStyle(pre).paddingTop)) / lh);
      const gi = menuRows.get(row);
      if (gi !== undefined) launch(gi);
      return;
    }
    inst!.pointer(e.type === 'pointerdown' ? 'down' : 'up', e.clientX < r.left + r.width / 2 ? 'l' : 'r');
  }

  mBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); toggleMusic(); h.blip?.(); });
  xBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (phase === 'game') toMenu(); else if (phase === 'menu') quit(); });

  // leaving switches the channel back: a short burst of static, then the page tunes back in
  function quit() {
    if (phase === 'outro') return;
    phase = 'outro'; outroT = 0; inst = null;
    playMusic(null);
    h.channel?.();
    if (reduce) finish();
  }
  function finish() {
    cancelAnimationFrame(raf);
    removeEventListener('keydown', onKey, true);
    removeEventListener('keyup', onKey, true);
    el.remove();
    screen!.classList.remove('leaving', 'arcade-on'); // page content tunes back in
    under.forEach((n) => { n.inert = false; });
    running = false;
    h.onExit?.();
  }

  addEventListener('keydown', onKey, true);
  addEventListener('keyup', onKey, true);
  el.addEventListener('pointerdown', onPointer);
  el.addEventListener('pointerup', onPointer);
  el.addEventListener('pointercancel', onPointer);
  el.addEventListener('pointerleave', onPointer);

  h.channel?.();
  if (!reduce) screen.classList.add('leaving'); // the page flickers off like a channel change
  // the page underneath must be unreachable while the arcade is open (taps, focus, screen readers)
  const under = Array.from(screen.querySelectorAll<HTMLElement>('.top, .scroller, .cmd, .out, .dd'));
  under.forEach((n) => { n.inert = true; });
  screen.classList.add('arcade-on');
  raf = requestAnimationFrame(frame);
}
