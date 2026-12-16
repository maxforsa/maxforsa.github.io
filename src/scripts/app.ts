import { site } from '../site';
import { works } from '../data/work';
import { glitch } from './glitch';
import { sfx, setSoundEnabled } from './sound';
import { openArcade } from './arcade';

type Settings = { color: string; mode: 'dark' | 'light' | 'auto'; fx: 'off' | 'lite' | 'full'; motion: 'on' | 'reduce'; sound: 'on' | 'off' };
const KEY = 'crt-settings';
const root = document.documentElement;
const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T | null;
const $$ = <T extends HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];
const COLORS = ['green', 'amber', 'cyan', 'violet', 'white'];
const reduced = () => root.dataset.motion === 'reduce';

/* ---------- settings ---------- */
function load(): Settings {
  let s: Partial<Settings> = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return { color: s.color || 'green', mode: (s.mode as Settings['mode']) || 'dark', fx: (s.fx as Settings['fx']) || (rm ? 'lite' : 'full'), motion: (s.motion as Settings['motion']) || (rm ? 'reduce' : 'on'), sound: s.sound === 'on' ? 'on' : 'off' };
}
let settings = load();
function apply(save = true) {
  root.dataset.color = settings.color;
  root.dataset.mode = settings.mode === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : settings.mode;
  root.dataset.fx = settings.fx;
  root.dataset.motion = settings.motion;
  $$('[data-set]').forEach((b) => {
    const k = b.dataset.set as keyof Settings;
    const on = k === 'motion' ? settings.motion === 'reduce' : k === 'sound' ? settings.sound === 'on' : settings[k] === b.dataset.val;
    b.setAttribute('aria-pressed', String(on));
  });
  setSoundEnabled(settings.sound === 'on');
  if (save) try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {}
}
function set<K extends keyof Settings>(k: K, v: Settings[K]) { settings = { ...settings, [k]: v }; apply(); }
apply(false);
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => settings.mode === 'auto' && apply(false));

const dd = $('#settings')!, ddBtn = $<HTMLButtonElement>('#settings-btn')!;
function toggleSettings(open?: boolean) {
  const o = open ?? dd.hidden;
  dd.hidden = !o;
  ddBtn.setAttribute('aria-expanded', String(o));
  sfx.blip();
  const arrow = $('#settings-arrow'); if (arrow) arrow.textContent = o ? '▴' : '▾';
  if (o) $<HTMLButtonElement>('#settings [data-set]')?.focus();
}
ddBtn.addEventListener('click', () => toggleSettings());
// close when clicking/tapping anywhere outside the panel (the button handles its own toggle)
document.addEventListener('pointerdown', (e) => {
  if (dd.hidden) return;
  const t = e.target as Node;
  if (!dd.contains(t) && !ddBtn.contains(t)) toggleSettings(false);
});
dd.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-set]');
  if (!b) return;
  const k = b.dataset.set as keyof Settings;
  if (k === 'motion') set('motion', settings.motion === 'reduce' ? 'on' : 'reduce');
  else if (k === 'sound') toggleSound();
  else set(k as any, b.dataset.val as any);
  if (k !== 'sound') sfx.toggle();
});

function toggleSound(on = settings.sound !== 'on') {
  if (on) { set('sound', 'on'); sfx.preview(); } // let people hear what they just turned on
  else { sfx.off(); setTimeout(() => set('sound', 'off'), 200); }
}

/* ---------- page transitions ("screen refresh") ---------- */
function go(href: string) {
  const screen = $('#screen')!;
  sfx.nav();
  if (reduced()) { location.href = href; return; }
  screen.classList.add('leaving');
  setTimeout(() => (location.href = href), 170);
}
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || a.target) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || (u.pathname === location.pathname && u.hash)) return;
  if (/\.(pdf|zip)$/i.test(u.pathname)) return;
  e.preventDefault();
  go(u.pathname + u.search);
});
addEventListener('pageshow', (e) => { if (e.persisted) $('#screen')?.classList.remove('leaving'); });

/* ---------- selectable items: arrow keys + hover ---------- */
const items = () => $$<HTMLElement>('[data-sel]').filter((el) => el.offsetParent !== null);
let selIdx = -1;
function select(i: number, scroll = true, quiet = false) {
  const list = items();
  if (!list.length) return;
  const prev = selIdx;
  selIdx = (i + list.length) % list.length;
  list.forEach((el, n) => el.classList.toggle('is-sel', n === selIdx));
  if (scroll) list[selIdx].scrollIntoView({ block: 'nearest' });
  if (!quiet && prev !== selIdx) sfx.blip();
  list[selIdx].dispatchEvent(new CustomEvent('selected', { bubbles: true }));
}
function bindSel() {
  items().forEach((el, n) => el.addEventListener('mouseenter', () => select(n, false)));
  if (items().length) select(0, false, true);
}
bindSel();
document.addEventListener('filterchange', () => { selIdx = -1; bindSel(); });

/* ---------- command bar ---------- */
const form = $<HTMLFormElement>('#cmd')!, input = $<HTMLInputElement>('#cmd-input')!, out = $('#out')!;
const history: string[] = (() => { try { return JSON.parse(sessionStorage.getItem('hist') || '[]'); } catch { return []; } })();
let hi = history.length;
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
function print(html: string) { out.innerHTML = html; out.hidden = false; }
function closeOut() { out.hidden = true; }
const pre = (s: string) => `<pre>${s}</pre>`;
const routes: Record<string, string> = { home: '/', work: '/work', about: '/about', experience: '/experience', contact: '/contact' };

const HELP: [string, string][] = [
  ['work', 'case studies'], ['about', 'who, how, what now'], ['experience', 'the timeline'], ['contact', 'say hello'],
  ['resume', 'open the PDF'], ['open 01', 'open a case study by number or name'], ['ls', 'list everything'],
  ['theme <colour>', 'green · amber · cyan · violet · white'], ['mode <m>', 'dark · light · auto'], ['fx <level>', 'off · lite · full'],
  ['sound on|off', 'interface + page-change sounds'], ['/  or  ⌘K', 'jump to this prompt from anywhere'], ['games', 'arcade: ski · trail run · fishing · golf'], ['whoami', 'short answer'], ['clear', 'close this panel'],
];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function run(raw: string) {
  const line = raw.trim();
  if (!line) return;
  history.push(line); hi = history.length;
  try { sessionStorage.setItem('hist', JSON.stringify(history.slice(-30))); } catch {}
  const [cmd, ...args] = line.toLowerCase().split(/\s+/);
  const arg = args.join(' ');
  sfx.confirm();

  if (routes[cmd] !== undefined && !args.length) return go(routes[cmd]);
  if (cmd === 'cd' && routes[arg.replace(/^~?\/?/, '') || 'home']) return go(routes[arg.replace(/^~?\/?/, '') || 'home']);
  switch (cmd) {
    case 'help': case '?':
      return print('<span class="k">commands</span>\n' + HELP.map(([a, b]) => `<div class="hr"><b>${esc(a)}</b><span class="dim">${esc(b)}</span></div>`).join('') + '<div class="dim" style="margin-top:8px">↑↓ history · esc closes · there are a few secrets</div>');
    case 'ls': case 'tree':
      return print(pre(`<span class="k">~/</span>\n├── work/\n${works.map((w, i) => `│   ${i === works.length - 1 ? '└' : '├'}── ${w.n}-${w.slug}`).join('\n')}\n├── about\n├── experience\n└── contact`));
    case 'whoami':
      return print(pre(`${site.name} — ${site.role}\n${site.city}`));
    case 'clear': case 'cls': case 'exit': case 'q': return closeOut();
    case 'resume': case 'cv': print(pre('opening resume…')); return void window.open(site.resume, '_blank');
    case 'open': case 'cat': case 'view': {
      const w = works.find((x) => x.n === arg.padStart(2, '0') || x.slug === arg || x.slug.includes(arg) || x.title.toLowerCase() === arg);
      return w && arg ? go(`/work/${w.slug}`) : print(pre(`no such case study: ${esc(arg || '(none)')}\ntry: ls`));
    }
    case 'theme': case 'color': case 'colour': {
      if (!COLORS.includes(arg)) return print(pre(`usage: theme <${COLORS.join('|')}>`));
      set('color', arg); return print(pre(`phosphor recalibrated → ${arg}`));
    }
    case 'mode': {
      if (!['dark', 'light', 'auto'].includes(arg)) return print(pre('usage: mode <dark|light|auto>'));
      set('mode', arg as Settings['mode']); return print(pre(`mode → ${arg}`));
    }
    case 'fx': {
      if (!['off', 'lite', 'full'].includes(arg)) return print(pre('usage: fx <off|lite|full>'));
      set('fx', arg as Settings['fx']); return print(pre(`crt effects → ${arg}`));
    }
    case 'coffee': return coffee();
    case 'matrix': return matrix();
    case 'games': case 'game': case 'arcade': case 'play':
    case 'ski': case 'skiing': case 'slalom': case 'ski.exe':
    case 'trail': case 'trailrun': case 'trail.exe':
    case 'fish': case 'fishing': case 'fish.exe':
    case 'golf': case 'golf.exe': {
      closeOut();
      const id = cmd.startsWith('ski') || cmd === 'slalom' ? 'ski' : cmd.startsWith('trail') ? 'trail' : cmd.startsWith('fish') ? 'fish' : cmd.startsWith('golf') ? 'golf' : undefined;
      return openArcade({ audio: (on) => setSoundEnabled(on || settings.sound === 'on'), channel: sfx.nav, blip: sfx.blip, confirm: sfx.confirm, error: sfx.error, crash: () => { if (!reduced()) glitch(0.8, 'jolt'); } }, id);
    }
    case 'sound': case 'audio': case 'mute': {
      const want = cmd === 'mute' ? 'off' : arg === '' ? (settings.sound === 'on' ? 'off' : 'on') : arg;
      if (!['on', 'off'].includes(want)) return print(pre('usage: sound <on|off>'));
      toggleSound(want === 'on');
      return print(pre(want === 'on' ? 'audio driver loaded. speakers: warm.' : 'sound off.'));
    }
    case 'glitch': case 'degauss': {
      if (reduced()) return print(pre('signal is stable while reduce motion is on.'));
      closeOut();
      await glitch(1, 'tear'); await sleep(90); await glitch(0.9, 'roll'); await sleep(60); return glitch(1, 'surge');
    }
    case 'sudo':
      if (/^hire\s+max$/.test(arg)) return hire();
      return print(pre(`[sudo] visitor is not in the sudoers file. This incident will be reported to… nobody, really.`));
    case 'rm': return print(pre('nice try. everything here is read-only (and backed up).'));
    case 'vim': case 'emacs': return print(pre('you can check in any time you like, but you can never leave.\n(type :q — or just press esc)'));
    case 'hello': case 'hi': return print(pre('hello, human. type help.'));
    case 'date': return print(pre(new Date().toString()));
    case 'ping': return print(pre('pong. (latency: 0 ms, because it\'s a static site)'));
    default:
      sfx.error();
      return print(pre(`command not found: ${esc(cmd)}\ntry <span class="k">help</span>`));
  }
}

async function coffee() {
  const cup = `      ( (\n       ) )\n    ........\n    |      |]\n    \\      /\n     \`----'`;
  print(pre(`${cup}\n\nbrewing…`));
  const bar = (n: number) => '█'.repeat(n) + '░'.repeat(10 - n);
  if (!reduced()) for (let i = 1; i <= 10; i++) { await sleep(90); print(pre(`${cup}\n\nbrewing…  [${bar(i)}] ${i * 10}%`)); }
  print(pre(`${cup}\n\n<span class="k">coffee.exe finished.</span> productivity +12%, sleep −8%.`));
}

async function hire() {
  const lines = ['[sudo] password for visitor: ********', 'verifying taste… ok', 'checking budget… [fill in]', 'granting access to hire-max.sh… done', '<span class="k">offer drafted. redirecting to /contact…</span>'];
  let acc = '';
  for (const l of lines) { acc += l + '\n'; print(pre(acc)); await sleep(reduced() ? 0 : 420); }
  go('/contact');
}

function matrix() {
  if (reduced()) return print(pre('matrix.exe is disabled while reduce motion is on.\n(Settings → reduce motion)'));
  closeOut();
  const screen = $('#screen')!;
  const cv = document.createElement('canvas'); cv.id = 'rain';
  screen.appendChild(cv);
  const ctx = cv.getContext('2d')!;
  const w = (cv.width = screen.clientWidth), h = (cv.height = screen.clientHeight);
  const size = 16, cols = Math.floor(w / size), drops = Array(cols).fill(0).map(() => Math.random() * -40);
  const ac = getComputedStyle(root).getPropertyValue('--ac').trim() || '#3dff8a';
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim() || '#000';
  const chars = 'アイウエオカキクケコサシスセソ01ABCDEFXYZ<>/=$#';
  let raf = 0; const t0 = performance.now();
  const stop = () => { cancelAnimationFrame(raf); cv.remove(); removeEventListener('keydown', onKey, true); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); stop(); } };
  addEventListener('keydown', onKey, true);
  const tick = (t: number) => {
    ctx.fillStyle = bg + 'dd'; ctx.globalAlpha = 0.18; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
    ctx.fillStyle = ac; ctx.font = `${size}px 'JetBrains Mono', monospace`;
    drops.forEach((y, i) => { ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * size, y * size); drops[i] = y * size > h && Math.random() > 0.975 ? 0 : y + 1; });
    if (t - t0 > 6000) { cv.style.transition = 'opacity .6s'; cv.style.opacity = '0'; setTimeout(stop, 650); return; }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

form.addEventListener('submit', (e) => { e.preventDefault(); const v = input.value; input.value = ''; run(v); });
$$('[data-cmd]').forEach((b) => b.addEventListener('click', () => run(b.dataset.cmd!)));
// phones: the console is just the prompt — focusing it expands the menu above it
const chipNav = form.querySelector<HTMLElement>('.chips');
const setOpen = (o: boolean) => form.classList.toggle('open', o);
input.addEventListener('focus', () => setOpen(true));
input.addEventListener('blur', () => setTimeout(() => { if (!form.contains(document.activeElement)) setOpen(false); }, 120));
chipNav?.addEventListener('pointerdown', (e) => e.preventDefault()); // keep focus in the prompt so the tap isn't lost
chipNav?.addEventListener('click', () => { setOpen(false); input.blur(); });
document.addEventListener('pointerdown', (e) => { if (form.classList.contains('open') && !form.contains(e.target as Node)) { setOpen(false); input.blur(); } });
input.addEventListener('keydown', (e) => {
  if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete') sfx.key();
  if (e.key === 'ArrowUp') { e.preventDefault(); hi = Math.max(0, hi - 1); input.value = history[hi] ?? ''; }
  else if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(history.length, hi + 1); input.value = history[hi] ?? ''; }
  else if (e.key === 'Escape') { input.blur(); closeOut(); e.stopPropagation(); }
  else if (e.key === 'Tab') {
    const v = input.value.toLowerCase(); if (!v) return;
    const all = ['help', 'work', 'about', 'experience', 'contact', 'resume', 'open', 'ls', 'theme', 'mode', 'fx', 'whoami', 'clear', 'coffee', 'matrix', 'glitch', 'sound', 'games', 'ski', 'trail', 'fish', 'golf', 'sudo hire max'];
    const m = all.filter((c) => c.startsWith(v)); if (m.length === 1) { e.preventDefault(); input.value = m[0]; }
  }
});

/* ---------- global keyboard ---------- */
document.addEventListener('keydown', (e) => {
  if (root.dataset.boot) return;
  const t = e.target as HTMLElement;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
  if (e.key === 'Escape') {
    // an open modal (image lightbox etc.) closes itself on Esc; don't also navigate back
    if (document.querySelector('dialog[open]')) return;
    if (!dd.hidden) { toggleSettings(false); ddBtn.focus(); return; }
    if (!out.hidden) { closeOut(); return; }
    if (typing) { t.blur(); return; }
    // same target as the on-screen ← ESC button (absent on home)
    const back = $<HTMLAnchorElement>('.chipbtn.back');
    if (back) return go(back.getAttribute('href')!);
    return;
  }
  // open the console: ⌘K / Ctrl+K anywhere, or / : ` when not already typing
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.focus(); input.select(); sfx.blip(); return; }
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/' || e.key === ':' || e.key === '`') { e.preventDefault(); input.focus(); sfx.blip(); return; }
  if (/^[1-4]$/.test(e.key)) return go(['/work', '/about', '/experience', '/contact'][+e.key - 1]);
  if (e.key === '?') { run('help'); return; }
  if (items().length && (t.tagName !== 'BUTTON' || e.key.startsWith('Arrow'))) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); select(selIdx + 1); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); select(selIdx - 1); }
    else if (e.key === 'Enter' && selIdx >= 0 && t.tagName !== 'A') { e.preventDefault(); items()[selIdx]?.click(); }
  }
  if (/^\/work\/[^/]+/.test(location.pathname)) {
    const next = $<HTMLAnchorElement>('[data-next]'), prev = $<HTMLAnchorElement>('[data-prev]');
    if (e.key === 'n' && next) go(next.getAttribute('href')!);
    if (e.key === 'p' && prev) go(prev.getAttribute('href')!);
  }
});

/* ---------- boot sequence + login (first page of each browser session) ---------- */
(function boot() {
  const el = $('#boot')!;
  if (root.dataset.boot !== '1') return;
  const seq = $('#boot-seq')!, box = $('#boot-lines')!, form = $<HTMLFormElement>('#login')!;
  const user = $<HTMLInputElement>('#lg-user')!, pass = $<HTMLInputElement>('#lg-pass')!, guest = $<HTMLButtonElement>('#lg-guest')!;
  const msg = $('#lg-msg')!, clock = $('#lg-clock')!;
  // everything behind the overlay is unreachable until we're in
  const behind = $$('.top, .scroller, #out, .cmd, #settings');
  behind.forEach((n) => n.setAttribute('inert', ''));

  const lines = [
    ['MAXOS(R) PORTFOLIO BIOS v2.6', 'ac'], ['(C) 2026 M. FORSLUND — ALL PIXELS RESERVED', 'dim'], ['', ''],
    ['CPU ........ 1 designer, 1 developer (same person)', ''], ['MEM ........ 640K ought to be enough', ''],
    ['> mounting /work ............ <span class="ok">ok</span>', ''], ['> calibrating phosphor ...... <span class="ok">' + settings.color + '</span>', ''],
    ['> loading personality ....... <span class="ok">ok (wit: 62%)</span>', ''], ['> starting login.sys …', ''],
  ];

  let phase: 'boot' | 'login' | 'done' = 'boot', busy = false, tries = 0, tick = 0;
  // flicker only the content, never the overlay itself (its background must stay solid)
  const flick = (n: HTMLElement) => { if (reduced()) return; n.classList.remove('flick-on'); void n.offsetWidth; n.classList.add('flick-on'); };
  const say = (text: string, cls = '') => { msg.className = 'lg-msg ' + cls; msg.textContent = text; };

  $('#lg-sess')!.textContent = 'SESSION 0x' + Math.floor(Math.random() * 0xffff).toString(16).toUpperCase().padStart(4, '0');
  const time = () => { clock.textContent = new Date().toLocaleTimeString('sv-SE') + ' · GOT'; };

  const skip = (e: Event) => { if (e instanceof KeyboardEvent && (e.metaKey || e.ctrlKey || e.altKey)) return; e.preventDefault(); toLogin(); };
  const toLogin = () => {
    if (phase !== 'boot') return; phase = 'login';
    removeEventListener('keydown', skip, true); el.removeEventListener('click', skip);
    seq.hidden = true; form.hidden = false; flick(form);
    time(); tick = window.setInterval(time, 1000);
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) user.focus({ preventScroll: true });
  };

  const onEsc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || phase !== 'login' || busy) return;
    e.preventDefault(); e.stopImmediatePropagation(); finish();
  };
  const finish = async (note?: string) => {
    if (phase === 'done') return; phase = 'done'; busy = true;
    say(note ?? 'WELCOME, GUEST · loading session …', 'ok');
    try { sessionStorage.setItem('booted', '1'); sessionStorage.setItem('user', 'guest'); } catch {}
    root.dataset.user = 'guest';
    sfx.blip();
    if (!reduced()) await sleep(note ? 1200 : 700);
    clearInterval(tick);
    el.classList.add('off'); delete root.dataset.boot;
    behind.forEach((n) => n.removeAttribute('inert'));
    removeEventListener('keydown', onEsc, true);
    $('#main')?.focus({ preventScroll: true });
  };

  const deny = (text: string) => {
    say(text, 'err'); pass.value = '';
    if (root.dataset.fx !== 'off') glitch(0.5, 'tear');
    form.classList.remove('shake'); void form.offsetWidth; if (!reduced()) form.classList.add('shake');
    (user.value ? pass : user).focus();
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || phase !== 'login') return;
    const u = user.value.trim().toLowerCase(), pw = pass.value;
    if (!u) { say('USER REQUIRED · or just enter as guest ↓', 'err'); user.focus(); return; }
    if (u === 'guest') return finish();
    busy = true; say('verifying');
    for (let i = 0; i < 3 && !reduced(); i++) { await sleep(220); msg.textContent += ' .'; }
    busy = false; tries++;
    if (tries >= 3) { if (root.dataset.fx !== 'off') glitch(1, 'surge'); return finish('TOO MANY ATTEMPTS · fine, logging you in as guest …'); }
    if (/^(max|maxforslund|max forslund|maxforsa)$/.test(u)) return deny('ACCESS DENIED · the real max would know there is no password');
    if (/^(admin|root|sudo|administrator)$/.test(u)) return deny('ACCESS DENIED · nice try. this incident will be reported (it won’t)');
    if (/^(password|1234|12345|123456|qwerty)$/i.test(pw)) return deny(`ACCESS DENIED · really? “${pw}”?`);
    deny(tries === 1 ? 'ACCESS DENIED · unknown user or wrong password' : 'ACCESS DENIED · still no. hint: there is no password');
  });
  guest.addEventListener('click', () => { if (!busy && phase === 'login') finish(); });
  [user, pass].forEach((i) => i.addEventListener('input', () => sfx.key()));
  addEventListener('keydown', onEsc, true);

  if (reduced()) { toLogin(); return; }
  addEventListener('keydown', skip, true); el.addEventListener('click', skip);
  flick(seq);
  (async () => {
    for (const [t, c] of lines) {
      if (phase !== 'boot') return;
      const d = document.createElement('div'); d.className = 'l ' + c; d.innerHTML = t; box.appendChild(d);
      await sleep(190);
    }
    await sleep(320); toLogin();
  })();
})();


/* ---------- transition sound: arriving ---------- */
if (settings.sound === 'on') sfx.arrive();
addEventListener('pageshow', (e) => { if (e.persisted && settings.sound === 'on') sfx.arrive(); });

/* ---------- sound: hover ticks ---------- */
$$('.chip, .pill, .chipbtn').forEach((el) => el.addEventListener('mouseenter', () => sfx.tick()));

// hovering an image container: lift the CRT effects off that container only
(() => {
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  const screen = document.querySelector<HTMLElement>('.screen');
  const scroller = document.getElementById('scroller');
  if (!screen || !scroller) return;
  const SEL = '[data-clear],.zoom,.walk-frame,.wipe,.exh-media,figure video';
  let cur: HTMLElement | null = null;
  const place = () => {
    if (!cur) return;
    const s = screen.getBoundingClientRect(), r = cur.getBoundingClientRect();
    screen.style.setProperty('--hx', `${r.left - s.left}px`); screen.style.setProperty('--hy', `${r.top - s.top}px`);
    screen.style.setProperty('--hw', `${r.width}px`); screen.style.setProperty('--hh', `${r.height}px`);
  };
  const clear = () => { cur = null; screen.classList.remove('fx-hole'); };
  scroller.addEventListener('pointerover', (e) => {
    const el = (e.target as Element).closest<HTMLElement>(SEL);
    if (el === cur) return;
    if (!el) return clear();
    cur = el; place(); screen.classList.add('fx-hole');
  });
  scroller.addEventListener('pointerleave', clear);
  scroller.addEventListener('scroll', place, { passive: true });
  addEventListener('resize', place);
})();
