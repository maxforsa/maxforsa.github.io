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
// Reference cities & towns, shown subtly on the races / slopes maps so the pins have context (not on the
// timeline, which has its own journey). Tier = when it appears:
// 1 always · 2 from the Sweden view in (span ≤ 50°) · 3 regional (≤ 14°) · 4 local (≤ 3°).
// Lower tiers win label collisions (pins always win). Coordinates are town centres.
type City = { n: string; lon: number; lat: number; t: 1 | 2 | 3 | 4 };
const TIER_SPAN = [0, 999, 50, 14, 3];
const C = (t: City['t'], list: [string, number, number][]): City[] => list.map(([n, lon, lat]) => ({ n, lon, lat, t }));
const CITIES: City[] = [
  ...C(1, [['STOCKHOLM', 18.07, 59.33], ['OSLO', 10.75, 59.91], ['COPENHAGEN', 12.57, 55.68], ['HELSINKI', 24.94, 60.17],
    ['LONDON', -0.13, 51.51], ['PARIS', 2.35, 48.86], ['BERLIN', 13.4, 52.52], ['MADRID', -3.7, 40.42], ['ROME', 12.5, 41.9],
    ['WARSAW', 21.01, 52.23], ['AMSTERDAM', 4.9, 52.37], ['VIENNA', 16.37, 48.21], ['MOSCOW', 37.62, 55.76], ['REYKJAVÍK', -21.94, 64.15],
    ['DUBLIN', -6.26, 53.35], ['LISBON', -9.14, 38.72], ['PRAGUE', 14.42, 50.08], ['KYIV', 30.52, 50.45], ['ST PETERSBURG', 30.32, 59.94],
    ['TOKYO', 139.69, 35.69]]),
  ...C(2, [['GOTHENBURG', 11.97, 57.71], ['MALMÖ', 13.0, 55.6], ['UPPSALA', 17.64, 59.86], ['UMEÅ', 20.26, 63.83], ['LULEÅ', 22.15, 65.58],
    ['ÖSTERSUND', 14.64, 63.18], ['SUNDSVALL', 17.31, 62.39], ['KIRUNA', 20.23, 67.86], ['LINKÖPING', 15.62, 58.41], ['ÖREBRO', 15.21, 59.27],
    ['JÖNKÖPING', 14.16, 57.78], ['KARLSTAD', 13.5, 59.38], ['GÄVLE', 17.14, 60.67], ['VÄSTERÅS', 16.54, 59.61], ['NORRKÖPING', 16.19, 58.59],
    ['HELSINGBORG', 12.69, 56.05],
    ['BERGEN', 5.32, 60.39], ['TRONDHEIM', 10.4, 63.43], ['TROMSØ', 18.96, 69.65], ['STAVANGER', 5.73, 58.97],
    ['TAMPERE', 23.76, 61.5], ['TURKU', 22.27, 60.45], ['OULU', 25.47, 65.01], ['ROVANIEMI', 25.73, 66.5], ['AARHUS', 10.2, 56.16],
    ['HAMBURG', 9.99, 53.55], ['MUNICH', 11.58, 48.14], ['FRANKFURT', 8.68, 50.11], ['COLOGNE', 6.96, 50.94], ['MILAN', 9.19, 45.46],
    ['BARCELONA', 2.17, 41.39], ['ZÜRICH', 8.54, 47.37], ['GENEVA', 6.14, 46.2], ['BRUSSELS', 4.35, 50.85], ['GDAŃSK', 18.65, 54.35],
    ['TALLINN', 24.75, 59.44], ['RIGA', 24.11, 56.95], ['VILNIUS', 25.28, 54.69], ['MINSK', 27.56, 53.9], ['MURMANSK', 33.08, 68.97],
    ['LYON', 4.84, 45.76], ['TURIN', 7.69, 45.07], ['SALZBURG', 13.04, 47.81], ['INNSBRUCK', 11.4, 47.27], ['EDINBURGH', -3.19, 55.95],
    ['MANCHESTER', -2.24, 53.48], ['SAPPORO', 141.35, 43.06], ['OSAKA', 135.5, 34.69]]),
  ...C(3, [['HALMSTAD', 12.86, 56.67], ['BORÅS', 12.94, 57.72], ['VÄXJÖ', 14.81, 56.88], ['KALMAR', 16.36, 56.66], ['KARLSKRONA', 15.59, 56.16],
    ['KRISTIANSTAD', 14.16, 56.03], ['LUND', 13.19, 55.7], ['TROLLHÄTTAN', 12.29, 58.28], ['UDDEVALLA', 11.94, 58.35], ['FALUN', 15.63, 60.61],
    ['SKELLEFTEÅ', 20.95, 64.75], ['ÖRNSKÖLDSVIK', 18.72, 63.29], ['HÄRNÖSAND', 17.94, 62.63], ['GÄLLIVARE', 20.65, 67.13], ['HAPARANDA', 24.14, 65.84],
    ['VISBY', 18.29, 57.64], ['MORA', 14.54, 61.0], ['PITEÅ', 21.48, 65.32], ['BODEN', 21.69, 65.83], ['JOKKMOKK', 19.83, 66.61],
    ['ARVIDSJAUR', 19.18, 65.59], ['LYCKSELE', 18.67, 64.6], ['STORUMAN', 17.11, 65.1], ['STRÖMSTAD', 11.17, 58.94], ['VARBERG', 12.25, 57.11],
    ['YSTAD', 13.82, 55.43], ['TRELLEBORG', 13.16, 55.38], ['NYKÖPING', 17.01, 58.75], ['ESKILSTUNA', 16.51, 59.37], ['KALIX', 23.15, 65.85],
    ['BODØ', 14.4, 67.28], ['NARVIK', 17.43, 68.44], ['LILLEHAMMER', 10.47, 61.12], ['ÅLESUND', 6.15, 62.47], ['KRISTIANSAND', 7.99, 58.15],
    ['MO I RANA', 14.14, 66.31], ['FREDRIKSTAD', 10.93, 59.22], ['RØROS', 11.39, 62.57], ['ALTA', 23.27, 69.97],
    ['VAASA', 21.62, 63.1], ['TORNIO', 24.15, 65.85], ['JYVÄSKYLÄ', 25.75, 62.24], ['KUOPIO', 27.68, 62.89],
    ['AALBORG', 9.92, 57.05], ['ODENSE', 10.39, 55.4], ['ESBJERG', 8.45, 55.47], ['HELSINGØR', 12.59, 56.03],
    ['CHUR', 9.53, 46.85], ['AOSTA', 7.32, 45.74], ['BOLZANO', 11.35, 46.5], ['APATITY', 33.4, 67.57], ['KANDALAKSHA', 32.41, 67.15],
    ['OTARU', 141.0, 43.19], ['HAKODATE', 140.73, 41.77]]),
  ...C(4, [['KUNGÄLV', 11.98, 57.87], ['KUNGSBACKA', 12.08, 57.49], ['LERUM', 12.27, 57.77], ['ALINGSÅS', 12.53, 57.93],
    ['MÖLNDAL', 12.01, 57.66], ['PARTILLE', 12.11, 57.74], ['STENUNGSUND', 11.82, 58.07], ['MARSTRAND', 11.58, 57.89],
    ['FALSTERBO', 12.82, 55.4], ['HÖLLVIKEN', 12.95, 55.42], ['VELLINGE', 13.02, 55.47], ['LANDSKRONA', 12.83, 55.87],
    ['ÄNGELHOLM', 12.86, 56.24], ['BÅSTAD', 12.85, 56.43], ['HÖGANÄS', 12.55, 56.2]]),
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
    // reference cities for this zoom level: label right of the dot, or left if that's taken
    for (const c of tab === 'timeline' ? [] : CITIES) {
      if (view.span > TIER_SPAN[c.t]) continue;
      const x = sx(c.lon), y = sy(c.lat), lw = c.n.length * 6.6 + 10;
      if (x < 4 || x > W - 4 || y < 12 || y > H - 56) continue;
      const right: [number, number, number, number] = [x - 3, y - 7, x + lw, y + 7], left: [number, number, number, number] = [x - lw, y - 7, x + 3, y + 7];
      const side = right[2] < W - 66 && free(right) ? 'r' : left[0] > 4 && free(left) ? 'l' : null;
      if (!side) continue;
      placed.push(side === 'r' ? right : left);
      html += `<span class="g-city t${c.t}${side === 'l' ? ' l' : ''}" style="left:${x}px;top:${y}px"><i></i>${c.n}</span>`;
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
    // desktop: the list scrolls inside the panel, so bring the picked place into view (without moving the page)
    const li = section.querySelector<HTMLElement>(`.geo-tl ol:not([hidden]) [data-poi="${id}"]`), ol = li?.closest('ol');
    if (li && ol && ol.scrollHeight > ol.clientHeight) {
      const top = li.offsetTop - ol.offsetTop, bot = top + li.offsetHeight;
      if (top < ol.scrollTop || bot > ol.scrollTop + ol.clientHeight) ol.scrollTo({ top: top - ol.clientHeight / 2 + li.offsetHeight / 2, behavior: reduce() ? 'auto' : 'smooth' });
    }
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
