/* FISH.EXE — 60 seconds on the lake. ↓ lower the hook, ↑/Space reel, ←/→ move the boat.
 * Hooked fish fight back: keep LINE tension out of the red or it snaps.
 * Touch: hold left half to lower, hold right half to reel.
 * A shark cruises through now and then: if the hook touches it, it swallows the boat (game over). */
import { type Game, Grid, overlay, rand, hud } from './core';

type Species = { name: string; r: string; l: string; pts: number; str: number; depth: [number, number]; speed: [number, number]; weight: number; cls: string; label: string };
const SPECIES: Species[] = [
  { name: 'perch', r: '><>', l: '<><', pts: 10, str: 0.8, depth: [0.05, 0.6], speed: [4, 7], weight: 5, cls: 'fs-perch', label: 'PERCH' },
  { name: 'trout', r: '><(((°>', l: '<°)))><', pts: 30, str: 1.1, depth: [0.3, 0.85], speed: [3, 6], weight: 3, cls: 'fs-trout', label: 'TROUT' },
  { name: 'pike', r: '>=={{{{°>', l: '<°}}}}==<', pts: 80, str: 1.6, depth: [0.6, 1], speed: [2, 4], weight: 1.3, cls: 'fs-pike', label: 'PIKE' },
  { name: 'boot', r: '_|', l: '|_', pts: 5, str: 0.5, depth: [0.7, 1], speed: [0.6, 1.2], weight: 0.5, cls: 'sk-rock', label: 'AN OLD BOOT' },
];
type Fish = { x: number; row: number; dir: 1 | -1; sp: Species; v: number };
const ROUND = 60;
// shark (facing right): crescent tail, dorsal fin, gill slits, eye, pointed snout, pectoral fin. Mirrored for swimming left.
const SHARK_R = [
  " \\`.              /|",
  "  \\ `.          ,' |",
  "   )  `-.____.-'   '------.._",
  "  /                     o    `.",
  " /_.-' `-.    )))   ______.--'",
  "          `---.__/ /-''",
  "                '-'",
];
const SH_W = Math.max(...SHARK_R.map((r) => r.length)), SH_H = SHARK_R.length;
const MIRROR: Record<string, string> = { '/': '\\', '\\': '/', '<': '>', '>': '<', '(': ')', ')': '(', '`': "'", "'": '`' };
const SHARK_L = SHARK_R.map((r) => [...r.padEnd(SH_W)].reverse().map((c) => MIRROR[c] ?? c).join(''));
// solid body: a cell is inside when the shark has ink on both sides of it in its row AND above and below it in its column
// (so the open water between the tail tip and the fin stays see-through, but fish can't show through the body)
const solid = (art: string[]) => {
  const rows = art.map((r) => r.padEnd(SH_W));
  const ink = (i: number, j: number) => rows[i][j] !== ' ';
  return rows.map((r, i) => [...r].map((_, j) => {
    if (ink(i, j)) return true;
    let L = false, Rt = false, U = false, D = false;
    for (let k = 0; k < j && !L; k++) L = ink(i, k);
    for (let k = j + 1; k < SH_W && !Rt; k++) Rt = ink(i, k);
    for (let k = 0; k < i && !U; k++) U = ink(k, j);
    for (let k = i + 1; k < SH_H && !D; k++) D = ink(k, j);
    return L && Rt && U && D;
  }));
};
const MASK_R = solid(SHARK_R), MASK_L = solid(SHARK_L);

export const fish: Game = {
  id: 'fish', name: 'FISH.EXE', blurb: "hook it, reel it, don't snap it", maxCols: 84,
  pad: [{ label: '◀', key: 'ArrowLeft' }, { label: '▼', key: 'ArrowDown' }, { label: '▲ REEL', key: ' ', grow: 1.8 }, { label: '▶', key: 'ArrowRight' }],
  create(env) {
    const { cols: C, rows: R, hooks: h } = env;
    const WS = Math.min(7, Math.max(5, Math.floor(R * 0.2))); // water surface row
    const BOT = R - 2; // lake bed
    const depthRows = BOT - WS - 2;
    const weeds = Array.from({ length: Math.floor(C / 7) }, () => Math.floor(rand(1, C - 1)));

    let state: 'title' | 'play' | 'chomp' | 'over' = 'title';
    let shark: { x: number; row: number; dir: 1 | -1; v: number } | null = null, sharkT = 8, sharkSeen = false, eaten = false, chompT = 0;
    let chompFrom = { x: 0, row: 0 };
    let bx = Math.floor(C / 2) - 4, hy = WS + 1, timeLeft = ROUND, score = 0, t = 0;
    let fishes: Fish[] = [], hooked: Fish | null = null, tension = 0, slackT = 0, surgeT = 1;
    let flash = '', flashT = 0;
    const catches: Record<string, number> = {};
    const held = { up: false, down: false, l: false, r: false };
    const LX = () => Math.round(bx) + 7; // where the line hangs

    function spawnFish(onScreen = false) {
      const total = SPECIES.reduce((a, s) => a + s.weight, 0);
      let pick = Math.random() * total, sp = SPECIES[0];
      for (const s of SPECIES) { pick -= s.weight; if (pick <= 0) { sp = s; break; } }
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const row = WS + 2 + Math.round(rand(sp.depth[0], sp.depth[1]) * depthRows);
      const len = sp.r.length;
      const x = onScreen ? rand(0, C - len) : dir > 0 ? -len : C;
      fishes.push({ x, row: Math.min(BOT - 1, row), dir, sp, v: rand(sp.speed[0], sp.speed[1]) });
    }
    function reset() {
      bx = Math.floor(C / 2) - 4; hy = WS + 1; timeLeft = ROUND; score = 0; t = 0;
      fishes = []; hooked = null; tension = 0; slackT = 0; flash = ''; flashT = 0;
      for (const k of Object.keys(catches)) delete catches[k];
      for (let i = 0; i < 7; i++) spawnFish(true);
      shark = null; sharkT = rand(6, 10); sharkSeen = false; eaten = false; chompT = 0;
    }
    function spawnShark() {
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const row = Math.min(BOT - 1, Math.max(WS + SH_H + 1, WS + 3 + Math.round(rand(0.4, 0.9) * (depthRows - 1)))); // bottom row
      shark = { x: dir > 0 ? -SH_W : C, row, dir, v: rand(3.5, 5.5) };
      if (state === 'play' && !sharkSeen) { sharkSeen = true; say('SHARK IN THE LAKE?!'); h.error?.(); }
    }
    // does the hook touch a non-space cell of the shark (fin or body)?
    function hookOnShark(lx: number, hr: number) {
      if (!shark) return false;
      const mask = shark.dir > 0 ? MASK_R : MASK_L, i = hr - (shark.row - SH_H + 1), j = lx - Math.round(shark.x);
      return i >= 0 && i < SH_H && j >= 0 && j < SH_W && mask[i][j];
    }
    function start() { reset(); state = 'play'; h.confirm?.(); env.music.start(); }
    const say = (s: string) => { flash = s; flashT = 1.3; };
    reset();

    function lose(msg: string) { hooked = null; tension = 0; slackT = 0; say(msg); h.error?.(); }

    return {
      dim: () => state === 'title' || state === 'over',
      over: () => state === 'over',
      update(dt) {
        t += dt; flashT = Math.max(0, flashT - dt);
        // fish keep swimming on the title screen too
        fishes.forEach((f) => (f.x += f.dir * f.v * dt));
        fishes = fishes.filter((f) => f.x > -f.sp.r.length - 1 && f.x < C + 1);
        while (fishes.length < (C > 60 ? 8 : 6)) spawnFish();
        if (state === 'chomp') {
          // the shark charges up under the boat and swallows it
          chompT += dt;
          const k = Math.min(1, chompT / 0.8), e = 1 - (1 - k) ** 3;
          shark!.x = chompFrom.x + (Math.round(bx) - (SH_W - 8) / 2 - chompFrom.x) * e;
          shark!.row = Math.round(chompFrom.row + (WS + 1 - chompFrom.row) * e); // breaches right under the boat
          if (chompT > 1.8) { state = 'over'; env.music.over(); }
          return;
        }
        // shark traffic (also on the title screen)
        if (shark) { shark.x += shark.dir * shark.v * dt; if (shark.x < -SH_W - 1 || shark.x > C + 1) { shark = null; sharkT = rand(7, 13); } }
        else if ((sharkT -= dt) <= 0) spawnShark();
        if (state !== 'play') return;
        if (hookOnShark(LX(), Math.round(hy))) {
          state = 'chomp'; eaten = true; chompT = 0; chompFrom = { x: shark!.x, row: shark!.row }; hooked = null;
          say('CHOMP!'); env.saveBest(score); h.error?.(); h.crash?.();
          return;
        }

        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0; state = 'over'; hooked = null;
          env.saveBest(score); h.confirm?.();
          if (score > 0) env.music.win(); else env.music.over();
          return;
        }
        const dirX = held.l === held.r ? 0 : held.l ? -1 : 1;
        bx = Math.max(0, Math.min(C - 9, bx + dirX * 10 * dt));

        if (!hooked) {
          if (held.down) hy = Math.min(BOT - 1, hy + 9 * dt);
          if (held.up) hy = Math.max(WS + 1, hy - 9 * dt);
          tension = Math.max(0, tension - dt);
          // bite: a mouth reaches the hook
          const hr = Math.round(hy), lx = LX();
          const f = fishes.find((f) => f.row === hr && Math.abs((f.dir > 0 ? Math.round(f.x) + f.sp.r.length - 1 : Math.round(f.x)) - lx) <= 1);
          if (f && hr > WS) {
            hooked = f; fishes = fishes.filter((x) => x !== f);
            tension = 0.15; slackT = 0; surgeT = rand(0.5, 1);
            say(f.sp.name === 'boot' ? 'SNAGGED SOMETHING…' : 'FISH ON!'); h.blip?.();
          }
          return;
        }
        // fighting a fish
        const s = hooked.sp.str;
        if (held.up) { hy -= 5 * dt; tension += 0.32 * s * dt; }
        else { hy = Math.min(BOT - 1, hy + 1.4 * s * dt); tension = Math.max(0, tension - 0.45 * dt); }
        surgeT -= dt;
        if (surgeT <= 0) { surgeT = rand(0.7, 1.6); tension += (held.up ? 0.18 : 0.06) * s; }
        if (tension >= 1) return lose('SNAP! THE LINE BROKE');
        slackT = tension < 0.06 ? slackT + dt : 0;
        if (slackT > 2.2) return lose('IT GOT AWAY…');
        if (hy <= WS) {
          score += hooked.sp.pts;
          catches[hooked.sp.name] = (catches[hooked.sp.name] ?? 0) + 1;
          say(`${hooked.sp.label}! +${hooked.sp.pts}`); h.confirm?.(); env.music.win();
          hooked = null; tension = 0; hy = WS + 1;
        }
      },
      render() {
        const g = new Grid(C, R);
        // sky
        for (let c = 0; c < C; c++) if (((c * 7919) % 89) < 2 && R > 18) g.text(c, 2 + (c % 2), '.-~-.', 'tr-cloud');
        // water surface + depth shimmer
        const waves = '~-~~^~-~';
        for (let c = 0; c < C; c++) g.set(c, WS, waves[(c + Math.floor(t * 3)) % waves.length], 'fs-water');
        // lake bed + swaying weeds
        for (let c = 0; c < C; c++) { g.set(c, BOT, c % 3 ? '▓' : '▒', 'fs-bed'); if (R - 1 > BOT) g.set(c, BOT + 1, '░', 'fs-bed'); }
        weeds.forEach((c, i) => { const sway = Math.floor(t * 2 + i) % 2; g.set(c, BOT - 1, sway ? ')' : '(', 'fs-weed'); if (i % 2) g.set(c, BOT - 2, sway ? '(' : ')', 'fs-weed'); });
        // fish
        for (const f of fishes) g.text(Math.round(f.x), f.row, f.dir > 0 ? f.sp.r : f.sp.l, f.sp.cls);
        // shark
        if (shark) {
          const art = shark.dir > 0 ? SHARK_R : SHARK_L, mask = shark.dir > 0 ? MASK_R : MASK_L, x0 = Math.round(shark.x), top = shark.row - SH_H + 1;
          mask.forEach((m, i) => m.forEach((on, j) => { if (on) g.set(x0 + j, top + i, art[i][j] === ' ' || !art[i][j] ? '\u00a0' : art[i][j], 'fs-shark'); })); // nbsp: blank but still covers what's behind
        }
        const gone = state === 'chomp' && chompT > 0.8 || (state === 'over' && eaten);
        if (gone) { if (state === 'chomp') g.text(Math.round(bx), WS - 1, ' * CHOMP * ', 'sk-boom'); }
        else {
        // boat + angler + rod
        const b = Math.round(bx);
        g.text(b, WS - 1, '\\______/', 'fs-boat');
        g.text(b + 3, WS - 2, 'o', 'sk-me'); g.text(b + 4, WS - 2, '_/', 'fs-boat'); g.set(b + 6, WS - 3, '/', 'fs-boat');
        // line + hook (+ hooked fish thrashing on it)
        const lx = LX(), hr = Math.round(hy);
        for (let r = WS - 3; r < hr; r++) if (r !== WS) g.set(lx, r, '¦', 'fs-line');
        if (hooked) {
          const art = hooked.dir > 0 ? hooked.sp.r : hooked.sp.l;
          const wig = Math.floor(t * 8) % 2;
          const x0 = hooked.dir > 0 ? lx - art.length + 1 : lx;
          g.text(x0 + (wig ? 1 : 0), hr, art, hooked.sp.cls);
        } else g.set(lx, hr, 'J', 'sk-me');
        }

        const lines = g.html();
        const best = env.best();
        lines[0] = `<span class="sk-hud">${hud(C, ` FISH.EXE   TIME ${String(Math.ceil(timeLeft)).padStart(2, '0')}s   SCORE ${score}   BEST ${best}`, ` FISH  ${Math.ceil(timeLeft)}s  SCORE ${score}  BEST ${best}`)}</span>`;
        if (hooked) {
          const W = 20, f = Math.min(W, Math.round(tension * W));
          const cls = tension > 0.75 ? 'fs-danger' : 'sk-hud';
          lines[1] = `<span class="${cls}">${(` LINE [${'█'.repeat(f)}${'░'.repeat(W - f)}]${tension > 0.75 ? '  EASE OFF!' : slackT > 1 ? '  REEL!' : ''}`).padEnd(C)}</span>`;
        }
        const put = (row: number, txt: string, cls?: string) => overlay(lines, row, txt, C, cls);
        if (state === 'title') {
          const m = WS + 2;
          put(m, '╔══════════════════════╗'); put(m + 1, '║       FISH.EXE       ║'); put(m + 2, '╚══════════════════════╝');
          const narrow = C < 60;
          put(m + 4, env.touch ? (narrow ? '◀ ▶ boat · ▼ lower · ▲ REEL' : 'hold ◀ ▶ to move the boat · ▼ lower · ▲ REEL') : '↓ lower hook  ·  ↑ / SPACE reel  ·  ←/→ move boat', 'sk-dim');
          put(m + 5, narrow ? 'reel in bursts · red LINE = snap' : 'hooked? reel in bursts — if LINE hits the red, it snaps', 'sk-dim');
          put(m + 6, narrow ? '><> 10 · ><(((°> 30 · >=={{{{°> 80' : '><> perch 10 · ><(((°> trout 30 · >=={{{{°> pike 80', 'sk-dim');
          put(m + 7, narrow ? "…and don't hook the shark" : "…and whatever you do, don't hook the shark", 'sk-dim');
          put(m + 8, env.touch ? 'TAP TO START · 60 SECONDS' : 'PRESS SPACE TO START · 60 SECONDS', 'sk-blink');
        } else if (state === 'over') {
          const m = WS + 3;
          const summary = Object.entries(catches).map(([k, n]) => `${n} ${k === 'boot' ? (n > 1 ? 'old boots' : 'old boot') : k}`).join(' · ') || 'nothing. the fish send their regards';
          put(m, eaten ? '*  S W A L L O W E D  *' : "*  T I M E ' S   U P  *");
          if (eaten) put(m + 1, 'the shark ate the boat', 'sk-dim');
          put(m + 2, summary, 'sk-dim');
          put(m + 3, `score ${score}   ·   best ${best}`, 'sk-dim');
          put(m + 5, env.touch ? 'TAP TO FISH AGAIN' : 'R / SPACE TO FISH AGAIN · ESC FOR MENU', 'sk-blink');
        } else if (flashT > 0) put(WS + 2, flash, 'sk-flash');
        return lines;
      },
      key(k, down) {
        if ((k === ' ' || k === 'Enter') && (state === 'title' || state === 'over')) { if (down) start(); return true; }
        if (state === 'chomp') return true;
        if ((k === 'r' || k === 'R') && state === 'over') { if (down) start(); return true; }
        if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { held.up = down; return true; }
        if (k === 'ArrowDown' || k === 's' || k === 'S') { held.down = down; return true; }
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { held.l = down; return true; }
        if (k === 'ArrowRight' || k === 'd' || k === 'D') { held.r = down; return true; }
        return false;
      },
      pointer(type, side) {
        if (state === 'chomp') return;
        if (type === 'down' && state !== 'play') { start(); return; }
        held.down = type === 'down' && side === 'l';
        held.up = type === 'down' && side === 'r';
      },
    };
  },
};
