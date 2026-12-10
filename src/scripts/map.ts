/* location.sys — vector map on /about that scans Europe, then zooms to Sweden and locks onto Gothenburg.
 * Geometry: Natural Earth (public domain), pre-clipped/simplified into src/data/geo.json at three
 * resolutions. Equirectangular projection with cos(57.7°) x-scaling; units are 1/1000 degree. */
import geo from '../data/geo.json';

const HOME = { lon: 11.9746, lat: 57.7089 };
const K = geo.meta.k, Q = geo.meta.q;
const X = (lon: number) => lon * K * Q, Y = (lat: number) => -lat * Q;
type View = { lon: number; lat: number; span: number }; // span = visible degrees of longitude
// each level frames a region (centre + lon/lat extent); fit() turns that into a span for the map's aspect
const REGIONS: Record<'eur' | 'swe' | 'gbg', { lon: number; lat: number; lonR: number; latR: number }> = {
  eur: { lon: 10, lat: 54, lonR: 48, latR: 30 },
  swe: { lon: 15.5, lat: 61.2, lonR: 15, latR: 12.5 },
  gbg: { lon: HOME.lon, lat: HOME.lat, lonR: 0.9, latR: 0.5 },
};
// listed in label priority: when labels would overlap, the earlier one wins
const CITIES: { n: string; lon: number; lat: number; max: number; min?: number }[] = [
  { n: 'OSLO', lon: 10.75, lat: 59.91, max: 99, min: 3 }, { n: 'STOCKHOLM', lon: 18.07, lat: 59.33, max: 99, min: 3 },
  { n: 'KØBENHAVN', lon: 12.57, lat: 55.68, max: 99, min: 3 }, { n: 'HELSINKI', lon: 24.94, lat: 60.17, max: 99, min: 8 },
  { n: 'LONDON', lon: -0.13, lat: 51.51, max: 99, min: 20 }, { n: 'PARIS', lon: 2.35, lat: 48.86, max: 99, min: 20 },
  { n: 'BERLIN', lon: 13.4, lat: 52.52, max: 99, min: 12 }, { n: 'MADRID', lon: -3.7, lat: 40.42, max: 99, min: 30 },
  { n: 'ROMA', lon: 12.5, lat: 41.9, max: 99, min: 30 }, { n: 'WARSZAWA', lon: 21.01, lat: 52.23, max: 99, min: 20 },
  { n: 'MALMÖ', lon: 13.0, lat: 55.6, max: 25 }, { n: 'ÅRE', lon: 13.08, lat: 63.4, max: 25 },
  { n: 'KUNGÄLV', lon: 11.98, lat: 57.87, max: 3 }, { n: 'KUNGSBACKA', lon: 12.08, lat: 57.49, max: 3 },
  { n: 'LERUM', lon: 12.27, lat: 57.77, max: 3 }, { n: 'ALINGSÅS', lon: 12.53, lat: 57.93, max: 3 },
];

const root = document.getElementById('geo-map');
if (root) init(root);

function init(root: HTMLElement) {
  const svg = document.getElementById('geo-svg') as unknown as SVGSVGElement;
  const gratG = svg.querySelector('#geo-grat')!, lvG = svg.querySelector('#geo-lv')!;
  const ov = document.getElementById('geo-ov')!, status = document.getElementById('geo-status')!;
  const coord = document.getElementById('geo-coord')!, zoomRo = document.getElementById('geo-zoom')!;
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = () => document.documentElement.dataset.motion === 'reduce';

  // build the three resolution layers once
  const layers: Record<string, SVGGElement> = {};
  for (const [name, kinds] of Object.entries(geo.levels)) {
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'lv'); layers[name] = g;
    for (const [kind, paths] of Object.entries(kinds as Record<string, string[]>)) {
      for (const d of paths) {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d); p.setAttribute('class', `g-${kind}`); p.setAttribute('vector-effect', 'non-scaling-stroke');
        g.appendChild(p);
      }
    }
    lvG.appendChild(g);
  }
  // fade between resolutions by zoom (span in degrees of longitude)
  const ramp = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  const levelAlpha = (s: number) => ({ eur: ramp(s, 14, 22), swe: Math.min(ramp(s, 2.6, 4.2), 1 - ramp(s, 24, 34)), gbg: 1 - ramp(s, 3, 4.5) });

  let W = root.clientWidth, H = root.clientHeight;
  const fit = (k: keyof typeof REGIONS): View => { const r = REGIONS[k]; return { lon: r.lon, lat: r.lat, span: Math.max(r.lonR, (r.latR * (W / H)) / K) }; };
  let view: View = fit('eur'), locked = false, typed = 0;

  function draw() {
    W = root.clientWidth; H = root.clientHeight;
    const vw = X(view.span) - X(0), vh = vw * (H / W);
    const vx = X(view.lon) - vw / 2, vy = Y(view.lat) - vh / 2;
    svg.setAttribute('viewBox', `${vx} ${vy} ${vw} ${vh}`);
    const a = levelAlpha(view.span);
    for (const [k, g] of Object.entries(layers)) { const o = a[k as keyof typeof a]; g.style.opacity = String(o); g.style.display = o < 0.02 ? 'none' : ''; }

    const sx = (lon: number) => ((X(lon) - vx) / vw) * W, sy = (lat: number) => ((Y(lat) - vy) / vh) * H;
    const lon0 = view.lon - view.span / 2, lon1 = view.lon + view.span / 2;
    const latSpan = vh / Q, lat1 = view.lat + latSpan / 2, lat0 = view.lat - latSpan / 2;

    // graticule (adaptive step) + edge labels
    const step = view.span > 30 ? 10 : view.span > 9 ? 2 : view.span > 2.5 ? 0.5 : 0.1;
    const dec = step < 1 ? (step < 0.5 ? 1 : 1) : 0;
    let grat = '', html = '';
    // label every n-th grid line so labels never collide on narrow maps
    const px = (step / view.span) * W, every = Math.max(1, Math.ceil(52 / px)), everyLat = Math.max(1, Math.ceil(22 / ((step * Q / vh) * H)));
    let n = 0;
    for (let lo = Math.ceil(lon0 / step) * step; lo <= lon1; lo += step, n++) {
      grat += `M${X(lo)},${vy}v${vh}`;
      const x = sx(lo); if (n % every === 0 && x > 28 && x < W - 40) html += `<span class="g-lbl lon" style="left:${x}px">${Math.abs(lo).toFixed(dec)}°${lo >= 0 ? 'E' : 'W'}</span>`;
    }
    n = 0;
    for (let la = Math.ceil(lat0 / step) * step; la <= lat1; la += step, n++) {
      grat += `M${vx},${Y(la)}h${vw}`;
      const y = sy(la); if (n % everyLat === 0 && y > 24 && y < H - 64) html += `<span class="g-lbl lat" style="top:${y}px">${la.toFixed(dec)}°N</span>`;
    }
    gratG.innerHTML = `<path d="${grat}" class="g-grat" vector-effect="non-scaling-stroke"/>`;

    // cities for this zoom level (skip any label that would overlap one already placed, or the lat labels)
    const placed: [number, number, number, number][] = [[W - 64, 0, W, H]];
    for (const c of CITIES) {
      if (view.span > c.max || (c.min !== undefined && view.span < c.min)) continue;
      const x = sx(c.lon), y = sy(c.lat);
      const lw = c.n.length * 7.4 + 18; // keep the whole label inside the map, clear of the readouts and the home tag
      if (x < 6 || x + lw > W - 6 || y < 12 || y > H - 56) continue;
      const hx0 = sx(HOME.lon), hy0 = sy(HOME.lat);
      if (locked && Math.abs(y - hy0) < 30 && x + lw > hx0 && x < hx0 + 150) continue;
      const box: [number, number, number, number] = [x - 4, y - 9, x + lw, y + 9];
      if (placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      placed.push(box);
      html += `<span class="g-city" style="left:${x}px;top:${y}px"><i></i>${c.n}</span>`;
    }
    // home: crosshair + pulsing marker (+ label once locked)
    const hx = sx(HOME.lon), hy = sy(HOME.lat);
    html += `<span class="g-xh h" style="top:${hy}px"></span><span class="g-xh v" style="left:${hx}px"></span>`;
    html += `<span class="g-home${locked ? ' on' : ''}" style="left:${hx}px;top:${hy}px"><i></i><b></b>${locked ? '<em>GÖTEBORG</em>' : ''}</span>`;
    ov.innerHTML = html;

    // readouts
    const kmPerPx = (view.span * 111.32 * Math.cos((view.lat * Math.PI) / 180)) / W;
    const km = kmPerPx * 90, nice = km > 100 ? Math.round(km / 100) * 100 : km > 10 ? Math.round(km / 10) * 10 : Math.max(1, Math.round(km));
    zoomRo.innerHTML = `<span class="bar" style="width:${Math.round(nice / kmPerPx)}px"></span>${nice} km · ZOOM ×${Math.max(1, Math.round(fit('eur').span / view.span))}`;
    const full = `${HOME.lat.toFixed(4)}° N  ${HOME.lon.toFixed(4)}° E`;
    coord.textContent = locked ? full.slice(0, typed) + (typed < full.length ? '█' : '') : `${view.lat.toFixed(2)}° N  ${view.lon.toFixed(2)}° E`;
  }

  /* ----- animation ----- */
  let token = 0;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const sleep = (ms: number, my: number) => new Promise<boolean>((r) => setTimeout(() => r(my === token), ms));
  function flyTo(to: View, ms: number, my: number) {
    const from = { ...view }, l0 = Math.log(from.span), l1 = Math.log(to.span), t0 = performance.now();
    return new Promise<boolean>((res) => {
      const step = (now: number) => {
        if (my !== token) return res(false);
        const p = Math.min(1, (now - t0) / ms), e = ease(p);
        view = { lon: from.lon + (to.lon - from.lon) * e, lat: from.lat + (to.lat - from.lat) * e, span: Math.exp(l0 + (l1 - l0) * e) };
        draw();
        p < 1 ? requestAnimationFrame(step) : res(true);
      };
      requestAnimationFrame(step);
    });
  }
  async function lockOn(my: number) {
    locked = true; typed = 0; status.textContent = 'LOCKED ▸ HOME BASE'; status.classList.add('ok');
    const full = `${HOME.lat.toFixed(4)}° N  ${HOME.lon.toFixed(4)}° E`;
    while (typed < full.length) { if (!(await sleep(reduce() ? 0 : 38, my))) return; typed++; draw(); }
  }
  async function sequence() {
    const my = ++token; locked = false; status.classList.remove('ok');
    if (reduce()) { view = fit('gbg'); draw(); typed = 99; locked = true; status.textContent = 'LOCKED ▸ HOME BASE'; status.classList.add('ok'); draw(); return; }
    view = fit('eur'); status.textContent = 'SCANNING EUROPE…'; draw();
    if (!(await sleep(1300, my))) return;
    status.textContent = 'ACQUIRING ▸ SVERIGE…';
    if (!(await flyTo(fit('swe'), 1700, my))) return;
    if (!(await sleep(700, my))) return;
    status.textContent = 'LOCKING ON…';
    if (!(await flyTo(fit('gbg'), 1900, my))) return;
    await lockOn(my);
  }
  async function jump(k: 'eur' | 'swe' | 'gbg') {
    const my = ++token; locked = false; status.classList.remove('ok');
    status.textContent = k === 'eur' ? 'EUROPE' : k === 'swe' ? 'SVERIGE' : 'LOCKING ON…';
    if (reduce()) { view = fit(k); draw(); } else if (!(await flyTo(fit(k), 1100, my))) return;
    if (k === 'gbg') await lockOn(my);
  }

  root.parentElement!.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((b) =>
    b.addEventListener('click', () => { const z = b.dataset.zoom!; z === 'replay' ? sequence() : jump(z as 'eur' | 'swe' | 'gbg'); }));

  new ResizeObserver(() => draw()).observe(root);
  // live local time in Gothenburg
  const clock = document.getElementById('geo-time');
  const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
  const tickClock = () => { if (clock) clock.textContent = fmt.format(new Date()).toUpperCase(); };
  tickClock(); setInterval(tickClock, 1000);
  draw();
  // play the zoom the first time the map scrolls into view
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); sequence(); } }, { threshold: 0.35 });
  io.observe(root);
}
