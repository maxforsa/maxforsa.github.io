/* SKI.EXE — hidden ASCII downhill game. Start it from the console with `ski`.
 * ←/→ or A/D steer (hold), touch: hold left/right half. Space/Enter start, R retry, Esc quit. */

type Hooks = { channel?: () => void; blip?: () => void; confirm?: () => void; error?: () => void; crash?: () => void; onExit?: () => void };
type Cell = { ch: string; k: 'tree' | 'rock' | 'gate' | 'cup' | 'snow' };

const BEST_KEY = 'ski-best';
let running = false;

export function startSki(h: Hooks = {}) {
  if (running) return;
  const screen = document.getElementById('screen');
  if (!screen) return;
  running = true;

  const el = document.createElement('div');
  el.className = 'ski';
  el.setAttribute('role', 'application');
  el.setAttribute('aria-label', 'SKI.EXE — ASCII skiing game. Arrow keys to steer, Escape to quit.');
  const pre = document.createElement('pre');
  el.appendChild(pre);
  screen.appendChild(el);
  (document.activeElement as HTMLElement | null)?.blur();

  // measure the character grid
  const probe = document.createElement('span');
  probe.textContent = 'MMMMMMMMMM';
  pre.appendChild(probe);
  const cw = probe.getBoundingClientRect().width / 10;
  const lh = parseFloat(getComputedStyle(pre).lineHeight) || 18;
  pre.textContent = '';
  const COLS = Math.max(24, Math.min(64, Math.floor((el.clientWidth - 24) / cw))); // a run, not a field
  const ROWS = Math.max(14, Math.floor((el.clientHeight - 24) / lh));
  const SKIER_ROW = Math.floor(ROWS * 0.28);
  const FCOLS = Math.max(24, Math.floor((el.clientWidth - 24) / cw)); // static fills the whole tube

  let best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch {}

  // ----- state -----
  let state: 'intro' | 'title' | 'play' | 'crash' | 'outro' = 'intro';
  // intro timeline (s): page flickers off → TV static → fake loading screen → title
  const reduce = document.documentElement.dataset.motion === 'reduce';
  const T_SWITCH = reduce ? 0 : 0.17, T_STATIC = reduce ? 0 : 0.6, T_LOAD = T_STATIC + 2.4;
  let introT = 0, outroT = 0, shownLines = 0;
  const LOAD_LINES = [
    '> waxing skis ............ ok',
    '> grooming slopes ........ ok',
    '> planting trees ......... ok (too many)',
    '> calibrating gates ...... ok',
    '> brewing coffee ......... ok',
    '> loading skier.sys ...... ok',
  ];
  let world: (Cell | null)[][] = [];
  let x = COLS / 2, dir = 0, dist = 0, bonus = 0, speed = 7, boost = 0, acc = 0;
  let trail: number[] = [];
  let pendingGate: { row: number; l: number; r: number }[] = [];
  let flash = '', flashT = 0;
  const held = { l: false, r: false };

  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  const emptyRow = (): (Cell | null)[] => Array(COLS).fill(null);

  function genRow(): (Cell | null)[] {
    const row = emptyRow();
    const density = Math.min(0.09, 0.018 + dist / 7000); // sparse at the top, busier further down
    for (let c = 0; c < COLS; c++) {
      const r = Math.random();
      if (r < density * 0.7) row[c] = { ch: Math.random() < 0.6 ? '^' : 'A', k: 'tree' };
      else if (r < density) row[c] = { ch: 'o', k: 'rock' };
      else if (r < density + 0.012) row[c] = { ch: Math.random() < 0.5 ? '.' : ',', k: 'snow' };
    }
    // occasional slalom gate
    if (Math.random() < 0.045) {
      const gap = 6, l = Math.floor(rand(2, COLS - gap - 3)), rr = l + gap;
      for (let c = l; c <= rr; c++) row[c] = null;
      row[l] = { ch: '|', k: 'gate' }; row[rr] = { ch: '|', k: 'gate' };
      pendingGate.push({ row: ROWS - 1, l, r: rr });
    } else if (Math.random() < 0.018) {
      const c = Math.floor(rand(1, COLS - 1));
      row[c] = { ch: 'c', k: 'cup' };
    }
    return row;
  }

  function reset() {
    world = Array.from({ length: ROWS }, (_, i) => (i < SKIER_ROW + 3 ? emptyRow() : genRow()));
    pendingGate = []; // gates generated during the warm-up rows are just decoration
    x = COLS / 2; dir = 0; dist = 0; bonus = 0; speed = 7; boost = 0; acc = 0; trail = [];
    flash = ''; flashT = 0;
  }

  function step() {
    // scroll the slope up one row
    world.shift();
    world.push(genRow());
    pendingGate.forEach((g) => g.row--);
    trail.unshift(Math.round(x));
    trail = trail.slice(0, SKIER_ROW);
    dist++;

    const col = Math.round(x);
    // two skis at col-1 and col+1 (head above col); whichever ski touches something counts
    const skis = [col - 1, col + 1];
    const hitAt = skis.find((c) => world[SKIER_ROW][c]) ?? -1;
    const hit = hitAt >= 0 ? world[SKIER_ROW][hitAt] : null;
    // gates: score when the skier's row passes a gate row between the flags
    pendingGate = pendingGate.filter((g) => {
      if (g.row !== SKIER_ROW) return g.row > SKIER_ROW;
      if (col - 1 > g.l && col + 1 < g.r) { bonus += 100; say('GATE +100'); h.confirm?.(); }
      return false;
    });
    if (!hit) return;
    if (hit.k === 'cup') { bonus += 50; boost = 2.5; say('COFFEE +50'); h.blip?.(); world[SKIER_ROW][hitAt] = null; return; }
    if (hit.k === 'tree' || hit.k === 'rock' || hit.k === 'gate') crash();
  }

  function say(t: string) { flash = t; flashT = 1.1; }

  function crash() {
    state = 'crash';
    const score = dist + bonus;
    if (score > best) { best = score; try { localStorage.setItem(BEST_KEY, String(best)); } catch {} }
    h.error?.(); h.crash?.();
  }

  // ----- render -----
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
  const center = (s: string) => ' '.repeat(Math.max(0, Math.floor((COLS - s.length) / 2))) + s;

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
    // 0→87% quickly, a suspicious stall at 87%, then the rest
    const pct = p < 0.5 ? Math.round(87 * (1 - (1 - p / 0.5) ** 2)) : p < 0.72 ? 87 : Math.round(87 + 13 * ((p - 0.72) / 0.28));
    const n = Math.min(LOAD_LINES.length, Math.floor(p * (LOAD_LINES.length + 1)));
    if (n > shownLines) { shownLines = n; h.blip?.(); }
    const W = 44, barW = 30, filled = Math.round((barW * pct) / 100);
    const block = [
      'SKI.EXE  v1.0',
      '(c) 2026 M. FORSLUND · ALL SLOPES RESERVED',
      '',
      ...LOAD_LINES.slice(0, n),
      ...Array(LOAD_LINES.length - n).fill(''),
      '',
      `[${'█'.repeat(filled)}${'░'.repeat(barW - filled)}] ${String(pct).padStart(3)}%`,
      pct >= 100 ? 'READY.' : 'LOADING' + '.'.repeat(1 + (Math.floor(introT * 4) % 3)),
    ];
    const top = Math.max(1, Math.floor((ROWS - block.length) / 2));
    const left = ' '.repeat(Math.max(0, Math.floor((COLS - W) / 2)));
    const lines = Array(ROWS).fill('');
    block.forEach((t, i) => {
      const cls = i === 0 ? 'sk-msg' : i === 1 ? 'sk-dim' : t.startsWith('[') || t === 'READY.' ? 'sk-hud' : 'sk-dim';
      lines[top + i] = `<span class="${cls}">${esc(left + t)}</span>`;
    });
    const hint = 'any key to skip';
    lines[ROWS - 2] = `<span class="sk-dim">${esc(center(hint))}</span>`;
    pre.innerHTML = lines.join('\n');
  }

  function draw() {
    el.classList.toggle('ski--bare', state === 'intro' || state === 'outro'); // no slope edges during static/loading
    if (state === 'intro') {
      if (introT < T_SWITCH) { el.classList.add('ski--pre'); pre.innerHTML = ''; return; }
      el.classList.remove('ski--pre');
      if (introT < T_STATIC) return drawStatic('CH 03 ▸ SKI');
      return drawLoading();
    }
    if (state === 'outro') return drawStatic('CH 01 ▸ MAXOS');
    const col = Math.round(x);
    const lines: string[] = [];
    const score = dist + bonus;
    const hud = ` SKI.EXE   ${String(dist).padStart(5, '0')} m   +${bonus}   BEST ${best}`;
    for (let r = 0; r < ROWS; r++) {
      let line = '';
      for (let c = 0; c < COLS; c++) {
        let out: string | null = null;
        if (r === 0) { out = hud[c] ?? ' '; line += `<span class="sk-hud">${esc(out)}</span>`; continue; }
        if (state !== 'title') {
          const ski = dir < 0 ? '/' : dir > 0 ? '\\' : '|';
          if (r === SKIER_ROW && state === 'crash' && c === col) out = '<b class="sk-boom">*</b>';
          else if (r === SKIER_ROW && state === 'play' && (c === col - 1 || c === col + 1)) out = `<b class="sk-me">${ski}</b>`;
          else if (r === SKIER_ROW - 1 && c === col && state === 'play') out = '<b class="sk-me">o</b>';
          else if (r < SKIER_ROW - 1 && r > 0) { const tc = trail[SKIER_ROW - 1 - r]; if (tc !== undefined && (c === tc - 1 || c === tc + 1)) out = '<span class="sk-trail">:</span>'; }
        }
        if (!out) {
          const cell = world[r]?.[c];
          out = cell ? `<span class="sk-${cell.k}">${esc(cell.ch)}</span>` : ' ';
        }
        line += out;
      }
      lines.push(line);
    }
    // overlays
    const put = (row: number, text: string, cls = 'sk-msg') => { if (row > 0 && row < ROWS) lines[row] = `<span class="${cls}">${esc(center(text).padEnd(COLS))}</span>`; };
    const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
    if (state === 'title') {
      const m = Math.floor(ROWS / 2) - 4;
      put(m, '╔══════════════════════╗');
      put(m + 1, '║       SKI.EXE        ║');
      put(m + 2, '╚══════════════════════╝');
      put(m + 4, touch ? 'hold left / right side to steer' : '←/→ or A/D to steer', 'sk-dim');
      put(m + 5, 'ski through | | gates +100 · grab c coffee +50', 'sk-dim');
      put(m + 7, touch ? 'TAP TO START' : 'PRESS SPACE TO START', 'sk-blink');
      if (!touch) put(m + 8, 'esc to quit', 'sk-dim');
    } else if (state === 'crash') {
      const m = Math.floor(ROWS / 2) - 2;
      put(m, '* * *  W I P E O U T  * * *');
      put(m + 2, `score ${score}   ·   best ${best}`, 'sk-dim');
      put(m + 4, touch ? 'TAP TO RETRY' : 'R / SPACE TO RETRY · ESC TO QUIT', 'sk-blink');
    } else if (flashT > 0) {
      put(SKIER_ROW + 2, flash, 'sk-flash');
    }
    pre.innerHTML = lines.join('\n');
  }

  // ----- loop -----
  let last = performance.now(), raf = 0;
  function frame(t: number) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (state === 'intro') { introT += dt; if (introT >= T_LOAD) { state = 'title'; h.confirm?.(); } }
    if (state === 'outro') { outroT += dt; if (outroT >= 0.28) return finish(); }
    if (state === 'play' && !document.hidden) {
      dir = held.l === held.r ? 0 : held.l ? -1 : 1;
      x = Math.max(1, Math.min(COLS - 2, x + dir * 16 * dt));
      boost = Math.max(0, boost - dt);
      speed = Math.min(26, 7 + dist / 110) + (boost > 0 ? 5 : 0);
      acc += speed * dt;
      while (acc >= 1 && state === 'play') { acc -= 1; step(); }
      flashT = Math.max(0, flashT - dt);
    }
    draw();
    raf = requestAnimationFrame(frame);
  }

  function start() { reset(); state = 'play'; h.confirm?.(); }

  // ----- input (capture phase so the site's own shortcuts don't fire) -----
  const LEFT = ['ArrowLeft', 'a', 'A'], RIGHT = ['ArrowRight', 'd', 'D'];
  function onKey(e: KeyboardEvent) {
    const down = e.type === 'keydown';
    let handled = true;
    if (state === 'intro' || state === 'outro') {
      // any key (except Esc, which quits) skips the fake loading screen
      if (down && e.key === 'Escape') quit();
      else if (down && state === 'intro' && introT >= T_STATIC) { state = 'title'; h.confirm?.(); }
      e.stopPropagation(); e.preventDefault(); return;
    }
    if (e.key === 'Escape') { if (down) quit(); }
    else if (LEFT.includes(e.key)) held.l = down;
    else if (RIGHT.includes(e.key)) held.r = down;
    else if ((e.key === ' ' || e.key === 'Enter') && state !== 'play') { if (down) start(); }
    else if ((e.key === 'r' || e.key === 'R') && state === 'crash') { if (down) start(); }
    else if (e.key === ' ' || e.key.startsWith('Arrow')) { /* swallow so the page doesn't scroll */ }
    else handled = false;
    e.stopPropagation(); // the site's own shortcuts (1–4, /, ⌘K, esc-back…) stay quiet while playing
    if (handled) e.preventDefault(); // other keys (reload, devtools…) still work
  }
  function onPointer(e: PointerEvent) {
    e.preventDefault();
    if (state === 'outro') return;
    if (state === 'intro') { if (e.type === 'pointerdown' && introT >= T_STATIC) { state = 'title'; h.confirm?.(); } return; }
    if (e.type === 'pointerdown' && state !== 'play') { start(); return; }
    const r = el.getBoundingClientRect();
    const left = e.clientX < r.left + r.width / 2;
    if (e.type === 'pointerdown') { held.l = left; held.r = !left; }
    else { held.l = held.r = false; }
  }

  // leaving switches the channel back: a short burst of static, then the page tunes back in
  function quit() {
    if (state === 'outro') return;
    held.l = held.r = false;
    state = 'outro'; outroT = 0;
    h.channel?.();
    if (reduce) finish();
  }
  function finish() {
    cancelAnimationFrame(raf);
    removeEventListener('keydown', onKey, true);
    removeEventListener('keyup', onKey, true);
    el.remove();
    screen!.classList.remove('leaving'); // page content tunes back in
    running = false;
    h.onExit?.();
  }

  addEventListener('keydown', onKey, true);
  addEventListener('keyup', onKey, true);
  el.addEventListener('pointerdown', onPointer);
  el.addEventListener('pointerup', onPointer);
  el.addEventListener('pointercancel', onPointer);
  el.addEventListener('pointerleave', onPointer);

  reset();
  h.channel?.();
  if (!reduce) screen.classList.add('leaving'); // the page flickers off like a channel change
  raf = requestAnimationFrame(frame);
}
