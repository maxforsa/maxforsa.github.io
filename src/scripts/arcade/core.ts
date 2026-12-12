/* ARCADE.SYS — shared engine for the hidden console games.
 * Owns the overlay, the channel-switch intro, the fake loader, the game menu,
 * input routing, best scores and the channel-back outro. Each game only
 * implements update / render / key / pointer. */

import { playMusic, stopMusic, jingle, toggleMusic, musicMuted } from './chip';
import { soundIsOn } from '../sound';

export type Hooks = {
  audio?: (on: boolean) => void; // arcade sound session: on while the arcade is open, restored on exit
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
  dim?(): boolean; // title / score screens: fade the playfield so the overlay text stands out
  over?(): boolean; // game-over screen: show the PLAY AGAIN / MENU buttons
  key(key: string, down: boolean): boolean; // true = handled
  pointer(type: 'down' | 'up', side: 'l' | 'r'): void;
}
/** on-screen touch button: sends `key` down/up to the game like a keyboard key */
export type PadBtn = { label: string; key: string; repeat?: boolean; grow?: number };
export interface Game {
  id: string; name: string; blurb: string;
  pad?: PadBtn[]; // touch controls shown under the playfield on phones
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
  if (row <= 0 || row >= lines.length) return;
  const t = text.length > cols ? text.slice(0, cols - 1) + '…' : text; // narrow screens: never wider than the playfield
  lines[row] = `<span class="ov ${cls}">${esc(center(t, cols).padEnd(cols))}</span>`;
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
/** HUD line: use the long form if it fits, otherwise the short one (both clipped to the width) */
export const hud = (cols: number, long: string, short: string) => esc((long.length <= cols ? long : short).slice(0, cols).padEnd(cols));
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
  const playBtn = document.createElement('button');
  playBtn.type = 'button'; playBtn.className = 'arc-play';
  const pad = document.createElement('div');
  pad.className = 'arc-pad'; pad.setAttribute('role', 'group'); pad.setAttribute('aria-label', 'Game controls');
  // game-over buttons (every game): play again (= Space) or back to the menu
  const endBar = document.createElement('div');
  endBar.className = 'arc-end'; endBar.setAttribute('role', 'group'); endBar.setAttribute('aria-label', 'Game over');
  const againBtn = document.createElement('button'); againBtn.type = 'button'; againBtn.className = 'arc-again'; againBtn.textContent = '↻ PLAY AGAIN';
  const menuBtn = document.createElement('button'); menuBtn.type = 'button'; menuBtn.className = 'arc-menu'; menuBtn.textContent = '◂ MENU';
  endBar.append(againBtn, menuBtn);
  el.append(pre, xBtn, mBtn, playBtn, pad, endBar);
  screen.appendChild(el);
  (document.activeElement as HTMLElement | null)?.blur();

  // measure the character grid
  const probe = document.createElement('span');
  probe.textContent = 'MMMMMMMMMM';
  pre.appendChild(probe);
  const cw = probe.getBoundingClientRect().width / 10;
  const lh = parseFloat(getComputedStyle(pre).lineHeight) || 18;
  pre.textContent = '';
  // the grid follows the screen: on phones the keyboard is still open when `games` is typed, so the first
  // measurement is short — re-measure whenever the size changes (keyboard closing, rotation), and size each
  // game when it's launched
  let FCOLS = 0, ROWS = 0, MCOLS = 0;
  function measure() {
    const cs = getComputedStyle(el);
    FCOLS = Math.max(24, Math.floor((el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 24) / cw));
    ROWS = Math.max(14, Math.floor((el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 12) / lh));
    MCOLS = Math.min(FCOLS, 64);
  }
  measure();
  const ro = new ResizeObserver(() => measure());
  ro.observe(el);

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

  const bestKey = (g: Game) => `arcade-best-${g.id}`;
  const bestOf = (g: Game) => {
    try { return Number(localStorage.getItem(bestKey(g)) ?? (g.id === 'ski' ? localStorage.getItem('ski-best') : 0)) || 0; } catch { return 0; }
  };

  function launch(i: number) {
    measure(); // size the game for the screen as it is now (keyboard closed)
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
    buildPad(g);
  }
  // touch controls: each button presses/releases a key on the running game; `repeat` keeps firing while held
  function buildPad(g: Game) {
    pad.innerHTML = '';
    if (!isTouch() || !g.pad) return;
    for (const p of g.pad) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = p.label; b.style.flexGrow = String(p.grow ?? 1);
      let rpt = 0;
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation(); e.preventDefault();
        try { b.setPointerCapture(e.pointerId); } catch {}
        b.classList.add('on'); inst?.key(p.key, true);
        if (p.repeat) rpt = window.setTimeout(function again() { inst?.key(p.key, true); rpt = window.setTimeout(again, 110); }, 380);
      });
      const release = () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); clearTimeout(rpt); inst?.key(p.key, false); };
      b.addEventListener('pointerup', release); b.addEventListener('pointercancel', release); b.addEventListener('lostpointercapture', release);
      pad.appendChild(b);
    }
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
    const box = Math.min(34, W - 2);
    const NW = Math.max(...games.map((g) => g.name.length)), BW = Math.max(...games.map((g) => g.blurb.length));
    // wide: one table row per game · narrow (phones): name + best on one line, blurb on the next
    const wideW = 5 + NW + 2 + BW + 2 + 5, compact = wideW > W, tblW = compact ? Math.min(W, 5 + NW + 2 + 10) : wideW;
    type Row = { t: string; cls: string; gi?: number; tbl?: boolean };
    const block: Row[] = [
      { t: '╔' + '═'.repeat(box) + '╗', cls: 'sk-msg' },
      { t: '║' + center('A R C A D E . S Y S', box).padEnd(box) + '║', cls: 'sk-msg' },
      { t: '╚' + '═'.repeat(box) + '╝', cls: 'sk-msg' },
      { t: '', cls: '' }, { t: 'SELECT GAME', cls: 'sk-dim' }, { t: '', cls: '' },
      { t: compact ? `  #  ${'GAME'.padEnd(NW)}  ${'BEST'.padStart(10)}` : `  #  ${'GAME'.padEnd(NW)}  ${''.padEnd(BW)}  ${'BEST'.padStart(5)}`, cls: 'sk-hud', tbl: true },
      { t: '', cls: '' },
    ];
    games.forEach((g, i) => {
      const mark = i === sel ? '▸' : ' ', best = String(bestOf(g));
      const cls = i === sel ? 'sk-sel' : 'sk-dim';
      if (compact) {
        block.push({ t: `${mark} ${i + 1}  ${g.name.padEnd(NW)}  ${best.padStart(10)}`, cls, gi: i, tbl: true });
        block.push({ t: `     ${g.blurb}`.slice(0, W), cls: 'sk-dim', gi: i, tbl: true });
      } else block.push({ t: `${mark} ${i + 1}  ${g.name.padEnd(NW)}  ${g.blurb.padEnd(BW)}  ${best.padStart(5)}`, cls, gi: i, tbl: true });
      block.push({ t: '', cls: '' });
    });
    const musicHint = !soundIsOn() ? '♪ music: exit, type  sound on' : isTouch() ? '' : `m  music ${musicMuted() ? 'off' : 'on'}`;
    block.push({ t: isTouch() ? 'tap a game, then PLAY' : '↑↓ select · enter play · esc exit', cls: 'sk-dim' }, { t: musicHint, cls: 'sk-dim' });
    // short screen: drop blank spacer rows (and then the title box) until every game fits
    let fitted = [...block];
    if (fitted.length > ROWS - 2) fitted = fitted.filter((r, i) => r.t !== '' || i === 0);
    if (fitted.length > ROWS - 2) fitted = fitted.filter((r) => !/[╔║╚]/.test(r.t));
    block.splice(0, block.length, ...fitted);
    const top = Math.max(1, Math.floor((ROWS - block.length) / 2));
    const left = ' '.repeat(Math.max(0, Math.floor((W - tblW) / 2)));
    block.forEach(({ t, cls, gi, tbl }, i) => {
      const row = top + i;
      if (row >= ROWS) return;
      // table rows share one left edge; everything else is centred per line. Never wider than the screen.
      const body = (tbl ? left + t : center(t, W)).slice(0, W).padEnd(W);
      // each game row is its own tap target, so a tap lands on the game under the finger
      lines[row] = t ? `<span class="${cls}"${gi !== undefined ? ` data-gi="${gi}"` : ''}>${esc(body)}</span>` : ' '.repeat(W);
    });
    pre.innerHTML = lines.join('\n');
  }


  function draw() {
    el.classList.toggle('ski--bare', phase === 'intro' || phase === 'outro');
    el.classList.toggle('edges', phase === 'game' && !!cur?.edges);
    xBtn.hidden = phase === 'intro' || phase === 'outro';
    xBtn.textContent = phase === 'game' ? '◂ menu' : '✕ exit';
    mBtn.hidden = xBtn.hidden || !soundIsOn();
    playBtn.hidden = !(phase === 'menu' && isTouch());
    const over = phase === 'game' && !!inst?.over?.();
    endBar.hidden = !over;
    pad.hidden = over || !(phase === 'game' && isTouch() && pad.childElementCount > 0);
    if (!playBtn.hidden) playBtn.textContent = `▶  PLAY ${games[sel].name}`;
    mBtn.textContent = musicMuted() ? '♪ off' : '♪ on';
    pre.classList.toggle('arc-dim', phase === 'game' && !!inst?.dim?.());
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
    if (e.target === xBtn || e.target === mBtn || e.target === playBtn || pad.contains(e.target as Node) || endBar.contains(e.target as Node)) return;
    e.preventDefault();
    if (phase === 'outro') return;
    if (phase === 'intro') { if (e.type === 'pointerdown' && introT >= T_STATIC) endIntro(); return; }
    const r = pre.getBoundingClientRect();
    if (phase === 'menu') {
      if (e.type !== 'pointerdown') return;
      const hit = (e.target as HTMLElement).closest<HTMLElement>('[data-gi]');
      if (!hit) return;
      const gi = Number(hit.dataset.gi);
      // touch: tap selects, the PLAY button starts · mouse: click starts straight away
      if (e.pointerType === 'mouse') launch(gi);
      else if (gi !== sel) { sel = gi; h.blip?.(); }
      return;
    }
    inst!.pointer(e.type === 'pointerdown' ? 'down' : 'up', e.clientX < r.left + r.width / 2 ? 'l' : 'r');
  }

  playBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (phase === 'menu') launch(sel); });
  mBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); toggleMusic(); h.blip?.(); });
  againBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (inst?.over?.()) { inst.key(' ', true); inst.key(' ', false); } });
  menuBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (phase === 'game') toMenu(); });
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
    ro.disconnect();
    removeEventListener('keydown', onKey, true);
    removeEventListener('keyup', onKey, true);
    el.remove();
    screen!.classList.remove('leaving', 'arcade-on'); // page content tunes back in
    h.audio?.(false); // back to the site's own sound setting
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

  h.audio?.(true); // sound effects + music are on in the arcade by default
  h.channel?.();
  if (!reduce) screen.classList.add('leaving'); // the page flickers off like a channel change
  // the page underneath must be unreachable while the arcade is open (taps, focus, screen readers)
  const under = Array.from(screen.querySelectorAll<HTMLElement>('.top, .scroller, .cmd, .out, .dd'));
  under.forEach((n) => { n.inert = true; });
  screen.classList.add('arcade-on');
  raf = requestAnimationFrame(frame);
}
