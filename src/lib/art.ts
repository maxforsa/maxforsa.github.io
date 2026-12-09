// Monochrome "thumbnail art": inline SVG drawn with currentColor so it follows the phosphor colour.
const f = (n: number) => n.toFixed(1);
const R = (x: number, y: number, w: number, h: number, o = '.4', fill = '', extra = '') =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill ? 'currentColor' : 'none'}" fill-opacity="${fill || 0}" stroke="currentColor" stroke-opacity="${o}" ${extra}/>`;
const L = (x1: number, y1: number, x2: number, y2: number, o = '.35') =>
  `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="currentColor" stroke-opacity="${o}"/>`;
const C = (x: number, y: number, r: number, fo = '0', o = '.8') =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="currentColor" fill-opacity="${fo}" stroke="currentColor" stroke-opacity="${o}"/>`;
const wrap = (W: number, H: number, inner: string) =>
  `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;

function fin(W: number, H: number) {
  const s: string[] = [R(1, 1, W - 2, H - 2, '.5')];
  const sw = W * 0.13;
  s.push(L(sw, 0, sw, H));
  for (let i = 0; i < 6; i++)
    s.push(R(sw * 0.16, H * (0.14 + i * 0.105), sw * (0.45 + (0.3 * ((i * 7) % 3)) / 2), H * 0.034, '0', i === 1 ? '.9' : '.3'));
  s.push(L(sw, H * 0.11, W, H * 0.11));
  s.push(R(sw + W * 0.03, H * 0.03, W * 0.24, H * 0.05, '.5'));
  s.push(R(W * 0.9, H * 0.03, W * 0.07, H * 0.05, '0', '.6'));
  const tx = sw + W * 0.03, tw = W * 0.4;
  for (let r = 0; r < 8; r++) {
    const y = H * (0.17 + r * 0.1);
    if (r === 2) s.push(R(tx - 4, y - H * 0.02, tw + 8, H * 0.075, '.6', '.2'));
    s.push(R(tx, y, tw * 0.22, H * 0.03, '0', '.55'));
    s.push(R(tx + tw * 0.3, y, tw * (0.25 + 0.1 * ((r * 5) % 3)), H * 0.03, '0', '.25'));
    s.push(R(tx + tw * 0.88, y, tw * 0.12, H * 0.03, '0', r === 2 || r === 5 ? '.8' : '.3'));
  }
  const gx = W * 0.6, gy = H * 0.17, gw = W * 0.37, gh = H * 0.76;
  s.push(R(gx, gy, gw, gh, '.5'));
  const nodes: [number, number][] = [[.5,.46],[.2,.2],[.8,.2],[.22,.74],[.8,.72],[.5,.86],[.52,.14],[.1,.5],[.9,.48]];
  const edges = [[0,1],[0,2],[0,3],[0,4],[0,5],[0,6],[1,7],[2,8],[3,7],[4,8],[1,6],[2,6]];
  for (const [a, b] of edges) s.push(L(gx + nodes[a][0] * gw, gy + nodes[a][1] * gh, gx + nodes[b][0] * gw, gy + nodes[b][1] * gh, '.45'));
  const rr = Math.min(W, H) * 0.028;
  nodes.forEach(([nx, ny], i) => s.push(C(gx + nx * gw, gy + ny * gh, rr * (i === 0 ? 1.9 : 1), i === 0 ? '.9' : '.25')));
  return wrap(W, H, s.join(''));
}

function ankra(W: number, H: number) {
  const s: string[] = [];
  const cx = W / 2, cy = H / 2;
  const cw = Math.min(W * 0.36, H * 0.95), ch = Math.min(H * 0.62, W * 0.24);
  [[-W * .06, H * .08], [-W * .02, H * .03], [W * .02, -H * .02]].forEach(([dx, dy], i) =>
    s.push(R(cx - cw / 2 + dx, cy - ch / 2 + dy, cw, ch, i === 2 ? '.7' : '.35', i === 2 ? '.12' : '', 'rx="6"')));
  const x0 = cx - cw / 2 + W * 0.02, y0 = cy - ch / 2 - H * 0.02;
  s.push(R(x0 + cw * .1, y0 + ch * .2, cw * .5, ch * .1, '0', '.9'));
  s.push(R(x0 + cw * .1, y0 + ch * .42, cw * .7, ch * .06, '0', '.4'));
  s.push(R(x0 + cw * .1, y0 + ch * .56, cw * .55, ch * .06, '0', '.4'));
  for (let i = 0; i < 5; i++) s.push(C(cx - W * .1 + i * W * .05, H * .9, 3.5, i < 3 ? '.9' : '0', '.7'));
  s.push(L(W * .08, H * .12, W * .26, H * .12, '.6'));
  s.push(R(W * .74, H * .1, W * .18, H * .09, '.6', '', 'rx="4"'));
  return wrap(W, H, s.join(''));
}

function rc(W: number, H: number) {
  const s: string[] = [R(W * .1, H * .12, W * .8, H * .62, '.6'), R(W * .1 + 6, H * .12 + 6, W * .8 - 12, H * .62 - 12, '.25')];
  const cx = W / 2, cy = H * .43;
  s.push(`<polygon points="${f(cx - 14)},${f(cy - 18)} ${f(cx - 14)},${f(cy + 18)} ${f(cx + 20)},${f(cy)}" fill="currentColor" fill-opacity=".9"/>`);
  s.push(L(W * .1, H * .86, W * .9, H * .86, '.35'), L(W * .1, H * .86, W * .46, H * .86, '.95'), C(W * .46, H * .86, 5, '.9'));
  for (let i = 0; i < 14; i++) s.push(L(W * .1 + (i * W * .8) / 13, H * .78, W * .1 + (i * W * .8) / 13, H * .8, '.3'));
  return wrap(W, H, s.join(''));
}

function soap(W: number, H: number) {
  const s: string[] = [];
  const gw = W * .24, gh = H * .36;
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 3; c++) {
      const x = W * .1 + c * (gw + W * .04), y = H * .1 + r * (gh + H * .06);
      s.push(R(x, y, gw, gh, '.5', r === 0 && c === 1 ? '.22' : '', 'rx="5"'), C(x + gw / 2, y + gh * .4, gh * .2, '.18'), R(x + gw * .2, y + gh * .78, gw * .6, gh * .07, '0', '.5'));
    }
  return wrap(W, H, s.join(''));
}

function wave(W: number, H: number) {
  const s: string[] = [];
  for (let i = 0; i < 34; i++) {
    const hh = H * (0.15 + 0.6 * Math.abs(((i * 53) % 17) / 17 - 0.5) * 1.6);
    s.push(R(W * .08 + i * ((W * .84) / 34), H / 2 - hh / 2, ((W * .84) / 34) * .55, hh, '0', i % 5 ? '.7' : '.3'));
  }
  return wrap(W, H, s.join(''));
}

function grid(W: number, H: number) {
  const s: string[] = [];
  for (let i = 1; i < 8; i++) s.push(L(W * .1 + (i * W * .8) / 8, H * .1, W * .1 + (i * W * .8) / 8, H * .9, '.2'));
  for (let i = 1; i < 5; i++) s.push(L(W * .1, H * .1 + (i * H * .8) / 5, W * .9, H * .1 + (i * H * .8) / 5, '.2'));
  s.push(R(W * .1, H * .1, W * .8, H * .8, '.45', '', 'stroke-dasharray="5 4"'), C(W * .5, H * .5, H * .12, '.1', '.7'));
  return wrap(W, H, s.join(''));
}

export const arts = { fin, ankra, rc, soap, wave, grid } as const;
export type ArtKey = keyof typeof arts;
export const art = (key: ArtKey, W = 320, H = 200) => arts[key](W, H);
