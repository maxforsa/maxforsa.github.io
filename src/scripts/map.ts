/* location.sys — interactive vector map on /about.
 * Plays an intro (Europe → Sweden → lock on Gothenburg), then it's yours: drag to pan, wheel/pinch/±
 * to zoom, double-click to zoom in, arrows/± when focused. Life pins + a journey line, race flags,
 * timeline buttons that fly to a place and open its card.
 * Relief contours: NOAA ETOPO1 (public domain), traced at build time.
 * Geometry: Natural Earth (public domain) — eur/swe levels bundled (src/data/geo.json), all-Sweden
 * 10m detail lazy-loaded the first time you zoom in (src/data/geo-detail.json).
 * Projection: equirectangular with cos(57.7°) x-scaling; units are 1/1000 degree. */
import geo from '../data/geo.json';
import { PLACES, LIFE, type Place } from '../data/places';

const HOME = { lon: 11.9746, lat: 57.7089 };
const K = geo.meta.k, Q = geo.meta.q;
const X = (lon: number) => lon * K * Q, Y = (lat: number) => -lat * Q;
type View = { lon: number; lat: number; span: number }; // span = visible degrees of longitude
const REGIONS = {
  eur: { lon: 10, lat: 54, lonR: 48, latR: 30 },
  swe: { lon: 16.5, lat: 61.6, lonR: 17, latR: 13.6 },
  gbg: { lon: HOME.lon, lat: HOME.lat, lonR: 0.9, latR: 0.5 },
};
const MIN_SPAN = 0.12, MAX_SPAN = 160;
// listed in label priority: when labels would overlap, the earlier one wins
const CITIES: { n: string; lon: number; lat: number; max: number; min?: number }[] = [
  { n: 'OSLO', lon: 10.75, lat: 59.91, max: 99, min: 2 }, { n: 'STOCKHOLM', lon: 18.07, lat: 59.33, max: 99, min: 2 },
  { n: 'COPENHAGEN', lon: 12.57, lat: 55.68, max: 99, min: 2 }, { n: 'HELSINKI', lon: 24.94, lat: 60.17, max: 99, min: 6 },
  { n: 'MALMÖ', lon: 13.0, lat: 55.6, max: 8, min: 0.5 }, { n: 'UMEÅ', lon: 20.26, lat: 63.83, max: 12, min: 1 },
  { n: 'LONDON', lon: -0.13, lat: 51.51, max: 99, min: 20 }, { n: 'PARIS', lon: 2.35, lat: 48.86, max: 99, min: 20 },
  { n: 'BERLIN', lon: 13.4, lat: 52.52, max: 99, min: 12 }, { n: 'MADRID', lon: -3.7, lat: 40.42, max: 99, min: 30 },
  { n: 'ROME', lon: 12.5, lat: 41.9, max: 99, min: 30 }, { n: 'WARSAW', lon: 21.01, lat: 52.23, max: 99, min: 20 },
  { n: 'KUNGÄLV', lon: 11.98, lat: 57.87, max: 3 }, { n: 'KUNGSBACKA', lon: 12.08, lat: 57.49, max: 3 },
  { n: 'LERUM', lon: 12.27, lat: 57.77, max: 3 }, { n: 'ALINGSÅS', lon: 12.53, lat: 57.93, max: 3 },
  { n: 'FALSTERBO', lon: 12.82, lat: 55.4, max: 2 }, { n: 'HÖLLVIKEN', lon: 12.95, lat: 55.42, max: 2 },
  { n: 'BODEN', lon: 21.69, lat: 65.83, max: 3 }, { n: 'PITEÅ', lon: 21.48, lat: 65.32, max: 4 },
];
const PINNED = PLACES.filter((p) => p.lon !== undefined && p.lat !== undefined) as (Place & { lon: number; lat: number })[];
const JOURNEY = LIFE.filter((p) => p.lon !== undefined) as (Place & { lon: number; lat: number })[];

const root = document.getElementById('geo-map');
if (root) init(root);

function init(root: HTMLElement) {
  const svg = document.getElementById('geo-svg') as unknown as SVGSVGElement;
  const gratG = svg.querySelector('#geo-grat')!, lvG = svg.querySelector('#geo-lv')!;
  const ov = document.getElementById('geo-ov')!, status = document.getElementById('geo-status')!;
  const coord = document.getElementById('geo-coord')!, zoomRo = document.getElementById('geo-zoom')!;
  const card = document.getElementById('geo-card')!;
  const section = root.closest('.geo')!;

  /* ----- phones: inline map is passive (page scrolls over it); tapping opens a fullscreen, interactive map ----- */
  const touchUI = () => matchMedia('(hover: none) and (pointer: coarse)').matches;
  let full = false, home: { parent: Node; next: Node | null } | null = null;
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button'; closeBtn.className = 'geo-close'; closeBtn.textContent = '✕ CLOSE';
  const tapHint = document.createElement('div');
  tapHint.className = 'geo-taphint'; tapHint.textContent = '⤢ TAP TO EXPLORE';
  const chips = document.createElement('div');
  chips.className = 'geo-chips';
  // which pins are on the map: life places always, plus the open tab (races or ski trips)
  type Tab = 'timeline' | 'races' | 'ski';
  let tab: Tab = 'timeline';
  const tabOf = (p: Place): Tab => (p.kind === 'life' ? 'timeline' : p.kind === 'ski' ? 'ski' : 'races');
  let cty = 'all'; // slopes tab: country filter (ski places keep their country code in `year`)
  const shown = () => PINNED.filter((p) => tabOf(p) === tab && (tab !== 'ski' || cty === 'all' || p.year === cty)); // each tab shows only its own pins
  const glyphOf = (p: Place) => (p.kind === 'life' ? String(JOURNEY.indexOf(p as never) + 1) : p.kind === 'next' ? '◎' : p.kind === 'ski' ? '▲' : '⚑');
  function buildChips() {
    chips.innerHTML = shown().map((p) => `<button type="button" data-poi="${p.id}" class="k-${p.kind}${p.id === selected ? ' sel' : ''}"><i>${glyphOf(p)}</i>${p.name}</button>`).join('');
  }
  // fullscreen (phones): the timeline / races / slopes tabs sit in a dock above the place chips
  const dock = document.createElement('div');
  dock.className = 'geo-dock';
  const ftabs = document.createElement('div');
  ftabs.className = 'geo-tabs geo-ftabs'; ftabs.setAttribute('role', 'tablist'); ftabs.setAttribute('aria-label', 'Show on the map');
  section.querySelectorAll('.geo-tabs [data-tab]').forEach((b) => ftabs.appendChild(b.cloneNode(true)));
  const fcty = section.querySelector('[data-cty-bar]')!.cloneNode(true) as HTMLElement;
  dock.append(ftabs, fcty, chips);
  root.append(closeBtn, tapHint, dock);
  function openFull() {
    if (full) return;
    full = true;
    home = { parent: root.parentNode!, next: root.nextSibling };
    document.body.appendChild(root); // out of the CRT screen so nothing (glitches, transforms) affects it
    root.classList.add('geo-full');
    document.documentElement.classList.add('geo-locked');
    try { history.pushState({ geoFull: 1 }, ''); } catch {}
    draw();
  }
  function closeFull(fromHistory = false) {
    if (!full) return;
    full = false;
    root.classList.remove('geo-full');
    document.documentElement.classList.remove('geo-locked');
    if (home) home.parent.insertBefore(root, home.next);
    if (!fromHistory && history.state?.geoFull) history.back();
    draw();
  }
  addEventListener('popstate', () => { if (full) closeFull(true); });
  closeBtn.addEventListener('click', (e) => { e.stopPropagation(); closeFull(); });
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = () => document.documentElement.dataset.motion === 'reduce';

  /* ----- geometry layers ----- */
  const layers: Record<string, SVGGElement> = {};
  function addLevel(name: string, kinds: Record<string, string[]>) {
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'lv'); layers[name] = g;
    for (const [kind, paths] of Object.entries(kinds)) for (const d of paths) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d); p.setAttribute('class', `g-${kind}`); p.setAttribute('vector-effect', 'non-scaling-stroke');
      g.appendChild(p);
    }
    lvG.appendChild(g);
  }
  for (const [name, kinds] of Object.entries(geo.levels)) addLevel(name, kinds as Record<string, string[]>);
  // journey line through the life places, in order
  const journey = document.createElementNS(NS, 'path');
  journey.setAttribute('d', JOURNEY.map((p, i) => `${i ? 'L' : 'M'}${X(p.lon)},${Y(p.lat)}`).join(''));
  journey.setAttribute('class', 'g-journey'); journey.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.appendChild(journey);

  let detail: 'no' | 'loading' | 'yes' = 'no';
  function needDetail() {
    if (detail !== 'no') return;
    detail = 'loading';
    import('../data/geo-detail.json').then((m) => { addLevel('det', (m.default as { det: Record<string, string[]> }).det); detail = 'yes'; draw(); }).catch(() => { detail = 'no'; });
  }
  const ramp = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  // the 10m detail only covers Sweden & surroundings; elsewhere (Alps, Kola, Japan) the 50m level stays on up close
  const inDetail = () => view.lon > 4 && view.lon < 25.8 && view.lat > 54.6 && view.lat < 69.4;
  const alpha = (s: number): Record<string, number> => detail === 'yes' && inDetail()
    ? { eur: ramp(s, 14, 22), swe: Math.min(ramp(s, 1.4, 2.4), 1 - ramp(s, 24, 34)), det: 1 - ramp(s, 1.6, 2.6) }
    : { eur: ramp(s, 14, 22), swe: 1 - ramp(s, 24, 34), det: 0 };

  /* ----- view ----- */
  let W = root.clientWidth || 1, H = root.clientHeight || 1;
  const fit = (k: keyof typeof REGIONS): View => { const r = REGIONS[k]; return { lon: r.lon, lat: r.lat, span: Math.max(r.lonR, (r.latR * (W / H)) / K) }; };
  let view: View = fit('eur'), locked = false, typed = 0, selected: string | null = null, cursor: [number, number] | null = null;
  const latRange = (v = view) => v.span * K * (H / W);
  const toGeo = (px: number, py: number): [number, number] => [view.lon + (px / W - 0.5) * view.span, view.lat - (py / H - 0.5) * latRange()];
  const clampView = () => {
    view.span = Math.max(MIN_SPAN, Math.min(MAX_SPAN, view.span));
    view.lon = Math.max(-30, Math.min(158, view.lon)); view.lat = Math.max(22, Math.min(76, view.lat));
  };

  function draw() {
    W = root.clientWidth || 1; H = root.clientHeight || 1;
    if (view.span < 6) needDetail();
    const vw = X(view.span) - X(0), vh = vw * (H / W);
    const vx = X(view.lon) - vw / 2, vy = Y(view.lat) - vh / 2;
    svg.setAttribute('viewBox', `${vx} ${vy} ${vw} ${vh}`);
    const a = alpha(view.span);
    for (const [k, g] of Object.entries(layers)) { const o = a[k] ?? 0; g.style.opacity = String(o); g.style.display = o < 0.02 ? 'none' : ''; }
    journey.style.opacity = tab !== 'timeline' ? '0' : String(view.span < 0.6 ? 0.35 : 1); // journey line belongs to the timeline

    const sx = (lon: number) => ((X(lon) - vx) / vw) * W, sy = (lat: number) => ((Y(lat) - vy) / vh) * H;
    const lon0 = view.lon - view.span / 2, lon1 = view.lon + view.span / 2;
    const lr = vh / Q, lat1 = view.lat + lr / 2, lat0 = view.lat - lr / 2;

    // graticule (adaptive step); label every n-th line so labels never collide
    const step = view.span > 30 ? 10 : view.span > 9 ? 2 : view.span > 2.5 ? 0.5 : view.span > 0.6 ? 0.1 : 0.05;
    const dec = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
    const every = Math.max(1, Math.ceil(52 / ((step / view.span) * W))), everyLat = Math.max(1, Math.ceil(22 / ((step / lr) * H)));
    let grat = '', html = '', n = 0;
    for (let lo = Math.ceil(lon0 / step) * step; lo <= lon1; lo += step, n++) {
      grat += `M${X(lo)},${vy}v${vh}`;
      const x = sx(lo); if (n % every === 0 && x > 28 && x < W - 40) html += `<span class="g-lbl lon" style="left:${x}px">${Math.abs(lo).toFixed(dec)}°${lo >= 0 ? 'E' : 'W'}</span>`;
    }
    n = 0;
    for (let la = Math.ceil(lat0 / step) * step; la <= lat1; la += step, n++) {
      grat += `M${vx},${Y(la)}h${vw}`;
      const y = sy(la); if (n % everyLat === 0 && y > 110 && y < H - 64) html += `<span class="g-lbl lat" style="top:${y}px">${la.toFixed(dec)}°N</span>`;
    }
    gratG.innerHTML = `<path d="${grat}" class="g-grat" vector-effect="non-scaling-stroke"/>`;

    const placed: [number, number, number, number][] = [[W - 64, 0, W, H]];
    const free = (b: [number, number, number, number]) => !placed.some((p) => b[0] < p[2] && b[2] > p[0] && b[1] < p[3] && b[3] > p[1]);
    // pins (always shown; labels only where they fit)
    let pins = '';
    shown().forEach((p) => {
      const x = sx(p.lon), y = sy(p.lat);
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) return;
      const idx = JOURNEY.indexOf(p);
      const glyph = glyphOf(p); void idx;
      const lw = p.name.length * 7.4 + 22, box: [number, number, number, number] = [x + 10, y - 9, x + 10 + lw, y + 9];
      const showLbl = selected === p.id || (free(box) && x + 10 + lw < W - 4);
      if (showLbl) placed.push(box);
      pins += `<button type="button" class="g-pin k-${p.kind}${selected === p.id ? ' sel' : ''}" data-poi="${p.id}" style="left:${x}px;top:${y}px" aria-label="${p.year} ${p.name}"><i>${glyph}</i>${showLbl ? `<em>${p.name}</em>` : ''}</button>`;
      placed.push([x - 9, y - 9, x + 9, y + 9]);
    });
    // cities for this zoom level
    for (const c of CITIES) {
      if (view.span > c.max || (c.min !== undefined && view.span < c.min)) continue;
      const x = sx(c.lon), y = sy(c.lat), lw = c.n.length * 7.4 + 18;
      if (x < 6 || x + lw > W - 6 || y < 12 || y > H - 56) continue;
      const box: [number, number, number, number] = [x - 4, y - 9, x + lw, y + 9];
      if (!free(box)) continue;
      placed.push(box);
      html += `<span class="g-city" style="left:${x}px;top:${y}px"><i></i>${c.n}</span>`;
    }
    // lock-on crosshair (intro / GBG button)
    if (locked) {
      const hx = sx(HOME.lon), hy = sy(HOME.lat);
      html += `<span class="g-xh h" style="top:${hy}px"></span><span class="g-xh v" style="left:${hx}px"></span><span class="g-home on" style="left:${hx}px;top:${hy}px"><b></b></span>`;
    }
    ov.innerHTML = html + pins;

    // readouts
    const kmPerPx = (view.span * 111.32 * Math.cos((view.lat * Math.PI) / 180)) / W;
    const km = kmPerPx * 90, nice = km > 100 ? Math.round(km / 100) * 100 : km > 10 ? Math.round(km / 10) * 10 : km > 1 ? Math.round(km) : Math.max(0.1, Math.round(km * 10) / 10);
    zoomRo.innerHTML = `<span class="bar" style="width:${Math.round(nice / kmPerPx)}px"></span>${nice} km · ZOOM ×${Math.max(1, Math.round(fit('eur').span / view.span))}`;
    const full = `${HOME.lat.toFixed(4)}° N  ${HOME.lon.toFixed(4)}° E`;
    if (locked) coord.textContent = full.slice(0, typed) + (typed < full.length ? '█' : '');
    else { const [lo, la] = cursor ?? [view.lon, view.lat]; coord.textContent = `${cursor ? '⌖ ' : ''}${la.toFixed(view.span < 2 ? 4 : 2)}° N  ${lo.toFixed(view.span < 2 ? 4 : 2)}° E`; }
  }

  /* ----- info card ----- */
  function openCard(id: string | null) {
    selected = id;
    document.querySelectorAll<HTMLElement>('.geo-tl [data-poi], .geo-chips [data-poi]').forEach((b) => b.classList.toggle('sel', b.dataset.poi === id));
    const p = PLACES.find((x) => x.id === id);
    root.classList.toggle('carded', !!p);
    if (!p) { card.hidden = true; draw(); return; }
    card.innerHTML = `<div class="gc-y">${p.year}${p.kind === 'race' ? ' · RACE' : p.kind === 'next' ? ' · NEXT' : p.kind === 'ski' ? ' · SLOPE' : ''}</div><div class="gc-n">${p.name}</div><div class="gc-s">${p.sub}</div><p class="sans">${p.text}</p>${p.lat !== undefined ? `<div class="gc-c">${p.lat.toFixed(4)}° N ${p.lon!.toFixed(4)}° E${p.approx ? ' · approx.' : ''}</div>` : ''}<button type="button" class="gc-x" aria-label="Close">✕</button>`;
    card.hidden = false;
    card.querySelector('.gc-x')!.addEventListener('click', () => openCard(null));
    draw();
  }

  /* ----- animation ----- */
  let token = 0;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const sleep = (ms: number, my: number) => new Promise<boolean>((r) => setTimeout(() => r(my === token), ms));
  function flyTo(to: View, ms: number, my: number) {
    const from = { ...view }, l0 = Math.log(from.span), l1 = Math.log(to.span), t0 = performance.now();
    if (reduce()) { view = { ...to }; draw(); return Promise.resolve(my === token); }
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
  const setStatus = (t: string, ok = false) => { status.textContent = t; status.classList.toggle('ok', ok); };
  async function lockOn(my: number) {
    locked = true; typed = 0; setStatus('LOCKED ▸ HOME BASE', true);
    const full = `${HOME.lat.toFixed(4)}° N  ${HOME.lon.toFixed(4)}° E`;
    while (typed < full.length) { if (!(await sleep(reduce() ? 0 : 38, my))) return; typed++; draw(); }
  }
  async function sequence() {
    const my = ++token; locked = false; openCard(null);
    if (reduce()) { view = fit('gbg'); draw(); await lockOn(my); return; }
    view = fit('eur'); setStatus('SCANNING EUROPE…'); draw();
    if (!(await sleep(1300, my))) return;
    setStatus('ACQUIRING ▸ SWEDEN…');
    if (!(await flyTo(fit('swe'), 1700, my))) return;
    if (!(await sleep(900, my))) return;
    setStatus('LOCKING ON…');
    if (!(await flyTo(fit('gbg'), 1900, my))) return;
    await lockOn(my);
  }
  async function jump(k: keyof typeof REGIONS) {
    const my = ++token; locked = false;
    setStatus(k === 'eur' ? 'EUROPE' : k === 'swe' ? 'SWEDEN' : 'LOCKING ON…');
    if (!(await flyTo(fit(k), 1100, my))) return;
    if (k === 'gbg') await lockOn(my);
  }
  async function goTo(id: string) {
    const p = PLACES.find((x) => x.id === id);
    if (!p) return;
    const my = ++token; locked = false; openCard(id);
    if (p.lon === undefined || p.lat === undefined) { setStatus(`${p.year} · ${p.name}`); return; }
    setStatus(`▸ ${p.name}`);
    // on narrow screens the card sits at the bottom of the map, so put the pin in the upper part instead of the centre
    // inside the fine-detail area zoom right in; elsewhere (Alps, Kola, Japan) show the region around it
    const span = p.lon > 4 && p.lon < 25.8 && p.lat > 54.6 && p.lat < 69.4 ? 1.1 : 5.5, shift = W < 560 ? 0.22 * span * K * (H / W) : 0;
    const far = Math.hypot((p.lon - view.lon) * K, p.lat - view.lat);
    if (far > 18) { // zoom out, travel, zoom back in
      const mid = { lon: (p.lon + view.lon) / 2, lat: (p.lat + view.lat) / 2, span: Math.min(MAX_SPAN, Math.max(view.span, Math.abs(p.lon - view.lon) * 1.5 + 12)) };
      if (!(await flyTo(mid, 1100, my))) return;
    }
    await flyTo({ lon: p.lon, lat: p.lat - shift, span }, 1400, my);
  }
  /** the user took the controls: stop any animation */
  const takeOver = () => { token++; if (locked) locked = false; setStatus('MANUAL'); };

  /* ----- input: pan / zoom ----- */
  function zoomAt(px: number, py: number, factor: number) {
    const [gx, gy] = toGeo(px, py);
    view.span *= factor; clampView();
    view.lon = gx - (px / W - 0.5) * view.span; view.lat = gy + (py / H - 0.5) * latRange();
    clampView(); draw();
  }
  const local = (e: { clientX: number; clientY: number }) => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as [number, number]; };

  root.addEventListener('wheel', (e) => {
    e.preventDefault(); takeOver();
    const [px, py] = local(e);
    zoomAt(px, py, Math.exp(Math.max(-1, Math.min(1, e.deltaY * (e.deltaMode ? 0.05 : 0.0018)))));
  }, { passive: false });
  root.addEventListener('dblclick', (e) => { if ((e.target as HTMLElement).closest('button, .geo-card')) return; takeOver(); const [px, py] = local(e); zoomAt(px, py, 0.5); });

  const ptrs = new Map<number, [number, number]>();
  let pinch0 = 0, moved = false;
  root.addEventListener('pointerdown', (e) => {
    // drags may start anywhere on the map — even on a pin (a tap without movement still opens it)
    if ((e.target as HTMLElement).closest('.geo-ctl, .geo-close, .geo-dock, .geo-card')) return;
    if (touchUI() && !full) return; // inline on a phone: let the page scroll; a tap opens fullscreen
    if (e.pointerType === 'touch' && full) return; // fullscreen touch gestures are handled with touch events below
    ptrs.set(e.pointerId, local(e)); moved = false;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    root.classList.add('dragging');
  });
  root.addEventListener('pointermove', (e) => {
    const p = local(e);
    if (!ptrs.has(e.pointerId)) { if (e.pointerType === 'mouse') { cursor = toGeo(...p); if (!locked) draw(); } return; }
    const prev = ptrs.get(e.pointerId)!; ptrs.set(e.pointerId, p);
    if (!moved && Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.5) { moved = true; takeOver(); try { root.setPointerCapture(e.pointerId); } catch {} }
    if (ptrs.size === 1) {
      view.lon -= ((p[0] - prev[0]) / W) * view.span; view.lat += ((p[1] - prev[1]) / H) * latRange();
      clampView(); draw();
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch0 > 0 && d > 0) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, pinch0 / d);
      pinch0 = d;
    }
  });
  const up = (e: PointerEvent) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; if (!ptrs.size) root.classList.remove('dragging'); };
  /* fullscreen touch: raw touch events (pointer streams can be cancelled by iOS Safari mid-drag).
     Baseline = centroid + finger spread of the current touches; reset whenever a finger lands or lifts. */
  const UI = '.geo-ctl, .geo-close, .geo-dock, .geo-card';
  let tOn = false, tc: [number, number] = [0, 0], td = 0, tn = 0, tStart: [number, number] = [0, 0];
  const tBase = (ts: TouchList) => {
    tn = ts.length; if (!tn) return;
    let x = 0, y = 0; for (const t of ts) { const p = local(t); x += p[0]; y += p[1]; }
    tc = [x / tn, y / tn];
    td = tn >= 2 ? Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY) : 0;
  };
  root.addEventListener('touchstart', (e) => {
    if (!full) return;
    if (e.touches.length === 1) { tOn = !(e.target as HTMLElement).closest(UI); moved = false; tStart = local(e.touches[0]); }
    if (tOn) tBase(e.touches);
  }, { passive: true });
  root.addEventListener('touchmove', (e) => {
    if (!full) return;
    if (!tOn) { if (!(e.target as HTMLElement).closest('.geo-dock')) e.preventDefault(); return; } // the chip row still scrolls
    e.preventDefault();
    if (e.touches.length !== tn) { tBase(e.touches); return; }
    const prevC = tc, prevD = td; tBase(e.touches);
    if (!moved) {
      if (Math.hypot(tc[0] - tStart[0], tc[1] - tStart[1]) < 4 && tn < 2) return; // still a tap
      moved = true; takeOver(); root.classList.add('dragging');
    }
    view.lon -= ((tc[0] - prevC[0]) / W) * view.span; view.lat += ((tc[1] - prevC[1]) / H) * latRange();
    clampView();
    if (tn >= 2 && prevD > 0 && td > 0) zoomAt(tc[0], tc[1], prevD / td); else draw();
  }, { passive: false });
  const tEnd = (e: TouchEvent) => { if (!full) return; tBase(e.touches); if (!e.touches.length) { tOn = false; root.classList.remove('dragging'); } };
  root.addEventListener('touchend', tEnd); root.addEventListener('touchcancel', tEnd);
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  root.addEventListener('pointerleave', () => { if (cursor) { cursor = null; if (!locked) draw(); } });

  // keyboard when the map is focused (arrows would otherwise move the stats selection)
  root.addEventListener('keydown', (e) => {
    const pan = 0.18, k = e.key;
    let handled = true;
    if (k === '+' || k === '=') { takeOver(); zoomAt(W / 2, H / 2, 0.7); }
    else if (k === '-' || k === '_') { takeOver(); zoomAt(W / 2, H / 2, 1 / 0.7); }
    else if (k === 'ArrowLeft') { takeOver(); view.lon -= view.span * pan; }
    else if (k === 'ArrowRight') { takeOver(); view.lon += view.span * pan; }
    else if (k === 'ArrowUp') { takeOver(); view.lat += latRange() * pan; }
    else if (k === 'ArrowDown') { takeOver(); view.lat -= latRange() * pan; }
    else if (k === 'Escape' && full) closeFull();
    else if (k === 'Escape' && selected) openCard(null);
    else handled = false;
    if (handled) { e.preventDefault(); e.stopPropagation(); clampView(); draw(); }
  });

  // pins, chips, timeline entries, zoom buttons, header buttons
  function onClick(e: Event) {
    const t = e.target as HTMLElement;
    if (moved && root.contains(t) && !t.closest('.geo-ctl, .geo-close, .geo-dock, .geo-card')) { moved = false; return; }
    if (t.closest('.gc-x, .geo-close')) return;
    const cb = t.closest<HTMLElement>('.geo-dock [data-cty]');
    if (cb) { setCty(cb.dataset.cty!); return; }
    const tb = t.closest<HTMLElement>('.geo-ftabs [data-tab]');
    if (tb) { setTab(tb.dataset.tab as Tab); return; }
    const inMap = root.contains(t);
    if (inMap && touchUI() && !full) { // inline on a phone: any tap opens the fullscreen map (and a tapped pin too)
      openFull();
      const poi = t.closest<HTMLElement>('[data-poi]');
      if (poi) goTo(poi.dataset.poi!);
      return;
    }
    const poi = t.closest<HTMLElement>('[data-poi]');
    if (poi) { if (touchUI() && !full) openFull(); goTo(poi.dataset.poi!); return; }
    const z = t.closest<HTMLElement>('[data-zoom]');
    if (z) {
      const v = z.dataset.zoom!;
      if (v === 'replay') sequence();
      else if (v === 'in') { takeOver(); zoomAt(W / 2, H / 2, 0.6); }
      else if (v === 'out') { takeOver(); zoomAt(W / 2, H / 2, 1 / 0.6); }
      else jump(v as keyof typeof REGIONS);
    }
  }
  root.addEventListener('click', onClick);
  function setTab(t: Tab) {
    tab = t;
    [...section.querySelectorAll<HTMLElement>('[data-tab]'), ...root.querySelectorAll<HTMLElement>('[data-tab]')].forEach((b) => { const on = b.dataset.tab === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    section.querySelectorAll<HTMLElement>('[data-list]').forEach((l) => { l.hidden = l.dataset.list !== t; });
    const sel = PLACES.find((x) => x.id === selected);
    if (sel && tabOf(sel) !== t) openCard(null);
    [...section.querySelectorAll<HTMLElement>('[data-cty-bar]'), fcty].forEach((b) => { b.hidden = t !== 'ski'; });
    buildChips(); draw();
  }
  function setCty(c: string) {
    cty = c;
    [...section.querySelectorAll<HTMLElement>('[data-cty]'), ...root.querySelectorAll<HTMLElement>('[data-cty]')].forEach((b) => {
      if (b.tagName === 'LI') { b.hidden = c !== 'all' && b.dataset.cty !== c; return; }
      const on = b.dataset.cty === c; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    const sel = PLACES.find((x) => x.id === selected);
    if (sel && sel.kind === 'ski' && c !== 'all' && sel.year !== c) openCard(null);
    buildChips(); draw();
    const group = shown();
    if (group.length === 1) goTo(group[0].id); else if (group.length) showGroup(group);
  }
  // fly so a set of pins (a country's slopes) fits the view
  async function showGroup(ps: Place[]) {
    const my = ++token; locked = false; setStatus(`▸ ${cty === 'all' ? 'ALL SLOPES' : `SLOPES · ${cty}`}`);
    const lons = ps.map((p) => p.lon!), lats = ps.map((p) => p.lat!);
    const lo0 = Math.min(...lons), lo1 = Math.max(...lons), la0 = Math.min(...lats), la1 = Math.max(...lats);
    const to = { lon: (lo0 + lo1) / 2, lat: (la0 + la1) / 2, span: Math.min(MAX_SPAN, Math.max(5.5, (lo1 - lo0) * 1.5, ((la1 - la0) * 1.5 * W) / (H * K))) };
    const far = Math.hypot((to.lon - view.lon) * K, to.lat - view.lat);
    if (far > 18) {
      const mid = { lon: (to.lon + view.lon) / 2, lat: (to.lat + view.lat) / 2, span: Math.min(MAX_SPAN, Math.max(view.span, to.span, Math.abs(to.lon - view.lon) * 1.5 + 12)) };
      if (!(await flyTo(mid, 1100, my))) return;
    }
    await flyTo(to, 1300, my);
  }
  section.addEventListener('click', (e) => { const el = e.target as HTMLElement, b = el.closest<HTMLElement>('[data-tab]'); if (b) setTab(b.dataset.tab as Tab); const c = el.closest<HTMLElement>('.geo-tl [data-cty]'); if (c && c.tagName === 'BUTTON') setCty(c.dataset.cty!); });
  buildChips();
  section.addEventListener('click', (e) => { if (!root.contains(e.target as Node)) onClick(e); });

  new ResizeObserver(() => draw()).observe(root);
  // live local time in Gothenburg
  const clock = document.getElementById('geo-time');
  const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
  const tickClock = () => { if (clock) clock.textContent = fmt.format(new Date()).toUpperCase(); };
  tickClock(); setInterval(tickClock, 1000);

  draw();
  // play the intro only once the visitor has actually scrolled to the map: most of it must be on screen
  // (75%, or as much as fits on a short screen) and stay there for a moment — scrolling past doesn't count
  let startTimer = 0;
  const need = () => Math.min(0.75, (innerHeight * 0.7) / Math.max(1, root.getBoundingClientRect().height));
  const io = new IntersectionObserver((es) => {
    const e = es[es.length - 1];
    if (e.intersectionRatio >= need()) {
      if (!startTimer) startTimer = window.setTimeout(() => { io.disconnect(); sequence(); }, 450);
    } else if (startTimer) { clearTimeout(startTimer); startTimer = 0; }
  }, { threshold: [0, 0.2, 0.35, 0.5, 0.6, 0.75, 0.9, 1] });
  io.observe(root);
  // if the visitor grabs the map before the intro starts, don't hijack it later
  root.addEventListener('pointerdown', () => { if (startTimer || token === 0) { clearTimeout(startTimer); startTimer = 0; io.disconnect(); } }, { once: true });
}
