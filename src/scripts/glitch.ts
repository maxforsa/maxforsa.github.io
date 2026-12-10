/* Random CRT signal glitches.
 * Live HTML is torn horizontally by an SVG displacement filter (#glitch in Base.astro),
 * with RGB split, sync jolts, vertical roll slips, noise bars and brightness surges.
 * Only runs automatically on fx=full with motion on; never while booting/navigating. */

const root = document.documentElement;
const screen = document.getElementById('screen');
const turb = document.getElementById('gl-turb');
const bands = document.getElementById('gl-bands');
const disp = document.getElementById('gl-disp');
const off = document.getElementById('gl-off');
const bars = document.getElementById('gl-bars');

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const chance = (p: number) => Math.random() < p;
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Kind = 'tear' | 'jolt' | 'roll' | 'bars' | 'surge';
let busy = false;

const autoAllowed = () =>
  root.dataset.fx === 'full' &&
  root.dataset.motion !== 'reduce' &&
  root.dataset.boot !== '1' &&
  !document.hidden &&
  !screen?.classList.contains('leaving') &&
  !document.getElementById('rain') &&
  !document.querySelector('[data-calm]'); // pages that should read calmly (e.g. experience)

function bandTable() {
  // mostly neutral (0.5 = no shift), a few bands pushed left/right
  const n = Math.floor(rand(6, 16));
  return Array.from({ length: n }, () => (chance(0.62) ? 0.5 : rand(0, 1)).toFixed(2)).join(' ');
}

function setTear(scale: number) {
  turb?.setAttribute('seed', String(Math.floor(rand(1, 9999))));
  turb?.setAttribute('baseFrequency', `0.00001 ${rand(0.008, 0.07).toFixed(4)}`);
  bands?.setAttribute('tableValues', bandTable());
  disp?.setAttribute('scale', scale.toFixed(1));
}

function setBars(list: { top: number; h: number; dark?: boolean }[]) {
  if (!bars) return;
  bars.innerHTML = list
    .map((b) => `<i class="${b.dark ? 'dk' : ''}" style="top:${b.top}%;height:${b.h}px;background-position:${Math.floor(rand(0, 200))}px 0"></i>`)
    .join('');
}

function vars(v: { gx?: number; gy?: number; sk?: number; b?: number; rgb?: number }) {
  if (!screen) return;
  screen.style.setProperty('--gx', `${(v.gx ?? 0).toFixed(1)}px`);
  screen.style.setProperty('--gy', `${(v.gy ?? 0).toFixed(1)}px`);
  screen.style.setProperty('--gsk', `${(v.sk ?? 0).toFixed(2)}deg`);
  screen.style.setProperty('--gb', String(v.b ?? 1));
  off?.setAttribute('dx', (v.rgb ?? 0).toFixed(1));
}

function reset() {
  screen?.classList.remove('gl');
  screen?.style.removeProperty('--gx');
  screen?.style.removeProperty('--gy');
  screen?.style.removeProperty('--gsk');
  screen?.style.removeProperty('--gb');
  disp?.setAttribute('scale', '0');
  off?.setAttribute('dx', '0');
  if (bars) bars.innerHTML = '';
}

/** Run one glitch. power 0..1 scales the violence. */
export async function glitch(power = rand(0.35, 1), kind: Kind = pick<Kind>(['tear', 'tear', 'tear', 'jolt', 'jolt', 'roll', 'bars', 'surge'])) {
  if (busy || !screen || root.dataset.motion === 'reduce') return;
  busy = true;
  screen.classList.add('gl');
  const k = power;
  const dur = kind === 'roll' ? rand(260, 520) : rand(90, 260) * (0.6 + k);
  const t0 = performance.now();
  let gy = rand(40, 160) * k * (chance(0.5) ? -1 : 1);

  try {
    while (performance.now() - t0 < dur) {
      const s = chance(0.5) ? -1 : 1;
      switch (kind) {
        case 'tear':
          setTear(rand(20, 90) * k * s);
          vars({ rgb: rand(-5, 5) * k, gx: chance(0.3) ? rand(-4, 4) * k : 0 });
          if (chance(0.35)) setBars([{ top: rand(0, 95), h: rand(1, 6) }]); else setBars([]);
          break;
        case 'jolt':
          setTear(chance(0.5) ? rand(6, 30) * k * s : 0);
          vars({ gx: rand(6, 22) * k * s, sk: rand(-2.5, 2.5) * k, rgb: rand(3, 9) * k * -s, b: chance(0.3) ? rand(1.1, 1.5) : 1 });
          setBars([]);
          break;
        case 'roll':
          gy *= rand(0.35, 0.75); // vertical hold slipping back into sync
          setTear(chance(0.4) ? rand(8, 30) * k * s : 0);
          vars({ gy, rgb: rand(-3, 3) * k });
          setBars([{ top: 50 + (gy / 4), h: rand(18, 46), dark: true }, ...(chance(0.5) ? [{ top: rand(0, 95), h: rand(1, 4) }] : [])]);
          break;
        case 'bars':
          setTear(chance(0.3) ? rand(6, 24) * k * s : 0);
          vars({ rgb: rand(-4, 4) * k });
          setBars(Array.from({ length: Math.ceil(rand(1, 4)) }, () => ({ top: rand(0, 98), h: rand(2, 30) * k + 1 })));
          break;
        case 'surge':
          setTear(chance(0.5) ? rand(10, 40) * k * s : 0);
          vars({ b: rand(1.4, 2.2), rgb: rand(4, 10) * k * s, gx: rand(-3, 3) });
          setBars(chance(0.5) ? [{ top: rand(0, 95), h: rand(10, 60) }] : []);
          break;
      }
      await sleep(rand(35, 75)); // stepped, like a losing signal — not smooth
    }
  } finally {
    reset();
    busy = false;
  }
}

/* ---------- random scheduler ---------- */
async function loop() {
  await sleep(rand(2500, 7000));
  for (;;) {
    if (autoAllowed()) {
      await glitch();
      // sometimes the signal stutters a few times in a row
      if (chance(0.3)) {
        const n = chance(0.4) ? 2 : 1;
        for (let i = 0; i < n && autoAllowed(); i++) { await sleep(rand(60, 350)); await glitch(rand(0.25, 0.9)); }
      }
    }
    await sleep(rand(4000, 14000));
  }
}
if (screen && turb) loop();
