// Logotipo y formas recortadas, en SVG. Las letras son las de la fuente propia, deformadas entre dos olas.
import { outline } from './glyphs.js';

const C = { rojo: '#c4161c', crema: '#f3e3c3', mar: '#1fa39a', sol: '#f6b42c', tinta: '#0b2f36' };
export const COLORS = C;
const f1 = (n) => Math.round(n * 10) / 10;

/** Texto entre dos curvas: top(x) y bot(x) en el espacio del dibujo. `gapAt` deja sitio para una pieza especial. */
function warp(text, x0, x1, top, bot, skip = {}) {
  const gs = [...text].map((c, i) => outline(c, i % 2)), gap = 34, total = gs.reduce((a, g) => a + g.w, 0) + gap * (gs.length - 1), k = (x1 - x0) / total;
  let cx = 0, d = ''; const holes = {};
  gs.forEach((g, i) => {
    if (skip[i]) { const a = x0 + cx * k, b = x0 + (cx + g.w) * k; holes[i] = { x: (a + b) / 2, w: b - a, y0: top((a + b) / 2), y1: bot((a + b) / 2) }; cx += g.w + gap; return; }
    for (const c of g.c) {
      const pts = [];
      c.p.forEach((p, n) => { const q = c.p[(n + 1) % c.p.length], m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 170)); for (let s = 0; s < m; s++) pts.push([p[0] + ((q[0] - p[0]) * s) / m, p[1] + ((q[1] - p[1]) * s) / m]); });
      d += 'M' + pts.map(([x, y]) => { const X = x0 + (cx + x) * k, t = y / 700, a = bot(X), b = top(X); return `${f1(X)} ${f1(a + (b - a) * t)}`; }).join('L') + 'Z';
    }
    cx += g.w + gap;
  });
  return { d, holes };
}
const ngon = (cx, cy, rx, ry, n, seed, jit = 0.03) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + seed, r = 1 + jit * Math.sin(i * 12.9898 + seed * 78.2); return [f1(cx + Math.cos(a) * rx * r), f1(cy + Math.sin(a) * ry * r)]; });
const path = (p) => 'M' + p.map((q) => q.join(' ')).join('L') + 'Z';

export function logoSvg({ sun = true } = {}) {
  const wave = (x) => 292 + 26 * Math.sin(x / 150 + 0.5);
  const A = warp('MAREA', 40, 960, (x) => 62 + 74 * ((x - 500) / 500) ** 2, (x) => wave(x) - 4);
  const B = warp('ROJA', 70, 930, (x) => wave(x) + 24, (x) => 640 - 34 * ((x - 500) / 500) ** 2, { 1: true });
  const o = B.holes[1], cy = (o.y0 + o.y1) / 2, rx = o.w * 0.56, ry = (o.y1 - o.y0) * 0.5;
  // flotador mordido en lugar de la O
  const n = 28, out = ngon(o.x, cy, rx, ry, n, 0.1, 0.012), inn = ngon(o.x, cy, rx * 0.46, ry * 0.5, 16, 0.3, 0.02).reverse(), stripes = [];
  for (const [a0, a1] of [[0.55, 1.15], [2.1, 2.7], [3.7, 4.3], [5.2, 5.6]]) { const p = [[a0, 1.05], [a1, 1.05], [a1 - 0.03, 0.4], [a0 + 0.05, 0.4]].map(([a, r]) => [f1(o.x + Math.cos(a) * rx * r), f1(cy + Math.sin(a) * ry * r)]); stripes.push(path(p)); }
  const bx = o.x + rx * 0.86, by = cy - ry * 0.8, bite = Array.from({ length: 15 }, (_, i) => { const a = 1.2 + (i / 14) * 2.9, r = (i % 2 ? 1 : 0.76) * rx * 0.72; return [f1(bx + Math.cos(a) * r), f1(by + Math.sin(a) * r)]; }); bite.push([f1(bx + 120), f1(by - 170)], [f1(bx + 170), f1(by + 60)]);
  const rays = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2, w = 0.07, r = 452 + 40 * Math.sin(i * 5.1); return `M${f1(500 + Math.cos(a - w) * 368)} ${f1(330 + Math.sin(a - w) * 330)}L${f1(500 + Math.cos(a) * r)} ${f1(330 + Math.sin(a) * r * 0.9)}L${f1(500 + Math.cos(a + w) * 368)} ${f1(330 + Math.sin(a + w) * 330)}Z`; }).join('');
  const ring = path(out) + path(inn), letters = A.d + B.d;
  return `<svg class="logo" viewBox="0 0 1000 700" role="img" aria-label="Marea Roja"><defs><mask id="mordisco"><rect width="1000" height="700" fill="#fff"/><path d="${path(bite)}" fill="#000"/></mask></defs>
${sun ? `<g class="sol"><path fill="${C.sol}" d="${path(ngon(500, 330, 352, 316, 26, 0.2, 0.014))}${rays}"/></g>` : ''}
<g fill="${C.tinta}" stroke="${C.tinta}" stroke-width="30" stroke-linejoin="miter" stroke-miterlimit="3"><path d="${letters}"/><g mask="url(#mordisco)"><path d="${path(out)}"/></g><g transform="translate(12 17)"><path d="${letters}"/><g mask="url(#mordisco)"><path d="${path(out)}"/></g></g></g>
<path fill="${C.crema}" fill-rule="nonzero" d="${letters}"/>
<g mask="url(#mordisco)"><path fill="${C.crema}" d="${path(out)}"/><path fill="${C.rojo}" d="${stripes.join('')}"/><path fill="${C.tinta}" d="${path(inn)}"/></g></svg>`;
}

/** Borde de marea: olas-diente que se inclinan hacia arriba. Devuelve los puntos de arriba abajo. */
export function tideEdge(x, h, seed, teeth = 9, reach = 90) {
  const r = (i) => { const v = Math.sin((i + seed) * 91.7) * 4375.85; return v - Math.floor(v); }, p = [[x + 30, -20]]; let y = -20;
  for (let i = 0; i < teeth; i++) {
    const s = ((h + 60) / teeth) * (0.7 + r(i) * 0.6), l = reach * (0.55 + r(i + 40) * 0.75), sw = Math.sin((y / h) * 5 + seed) * 34;
    p.push([f1(x + sw + l), f1(y + s * 0.16)], [f1(x + sw + l * 0.38), f1(y + s * 0.44)], [f1(x + sw), f1(y + s * 0.98)]); y += s;
  }
  p.push([x, h + 20]); return p;
}
/** Trama de imprenta: rombos que engordan hacia abajo. */
function halftone(x0, x1, y0, y1, step, rmax) {
  let d = ''; for (let y = y0, j = 0; y < y1; y += step * 0.5, j++) { const t = (y - y0) / (y1 - y0), r = f1(rmax * t ** 0.8); if (r < 0.7) continue; for (let x = x0 + (j & 1 ? step / 2 : 0); x < x1; x += step) d += `M${f1(x - r)} ${f1(y)}l${r} ${-r} ${r} ${r} ${-r} ${r}Z`; }
  return d;
}
/** Tiburón de cartel, de frente y hacia arriba, con un neumático entre los dientes. `ink` = versión a una tinta para los fondos. */
export function sharkSvg(ink = false) {
  const K = ink ? { a: '#a50f17', b: '#b5121a', c: '#c4161c', d: '#b8131b', e: '#a50f17', t: '#c4161c' } : { a: C.tinta, b: '#154750', c: C.crema, d: '#8c0f16', e: C.tinta, t: C.crema };
  const half = [[0, 0], [30, 16], [66, 78], [100, 160], [124, 262], [138, 380], [170, 520], [186, 640]], sym = (h) => [...h, ...h.slice().reverse().map(([x, y]) => [-x, y])];
  const up = [[-96, 236], [-72, 176], [-38, 142], [0, 130], [38, 142], [72, 176], [96, 236]], lo = [[96, 236], [84, 306], [50, 358], [0, 378], [-50, 358], [-84, 306], [-96, 236]];
  const teeth = (line, n, len, tow) => { let d = ''; const at = (t) => { const q = t * (line.length - 1), i = Math.min(line.length - 2, Math.floor(q)), f = q - i; return [line[i][0] + (line[i + 1][0] - line[i][0]) * f, line[i][1] + (line[i + 1][1] - line[i][1]) * f]; }; for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n), m = at((i + 0.5) / n), dx = tow[0] - m[0], dy = tow[1] - m[1], l = Math.hypot(dx, dy), L = len * (0.8 + 0.35 * Math.abs(Math.sin(i * 2.7))); d += `M${a.map(f1).join(' ')}L${b.map(f1).join(' ')}L${f1(m[0] + (dx / l) * L)} ${f1(m[1] + (dy / l) * L)}Z`; } return d; };
  const slash = (x, y) => [1, -1].map((k) => `M${k * x} ${y}l${k * 20} -7l${k * -2} 11Z`).join('');
  const tyre = `<g transform="translate(4 262) rotate(-16)"><path fill="${K.e}" d="${path(ngon(0, 0, 66, 58, 18, 0.1, 0.05))}"/><path fill="${K.b}" d="${path(ngon(0, 0, 52, 45, 16, 0.3, 0.02))}"/><path fill="${K.c}" d="${path(ngon(0, 0, 34, 29, 12, 0.2, 0.03))}"/><path fill="${K.e}" d="${[0, 1, 2, 3, 4].map((i) => { const a = i * 1.2566; return `M${f1(Math.cos(a) * 22)} ${f1(Math.sin(a) * 19)}l5 4 -7 5 -6 -5Z`; }).join('')}M-6 -6 7 -5 6 7 -7 6Z"/></g>`;
  return `<path fill="${K.a}" d="${path(sym(half))}"/><path fill="${K.b}" d="M0 0 30 16 66 78 100 160 124 262 138 380 170 520 186 640 96 640 110 300 70 150 18 70Z"/>
<path fill="${K.c}" d="M-112 214 -96 236 -84 306 -50 358 0 378 50 358 84 306 96 236 112 214 122 300 112 400 128 640 -128 640 -112 400 -122 300Z"/>
<path fill="${K.d}" d="${path([...up, ...lo])}"/>${ink ? '' : `<path fill="${C.rojo}" d="M-62 326 -30 300 0 312 32 300 62 326 44 356 0 372 -44 356Z"/>`}${tyre}
<path fill="${K.t}" d="${teeth(up, 11, 44, [0, 330])}${teeth(lo, 10, 36, [0, 170])}"/>
<path fill="${K.c}" d="M58 112 92 128 70 136Z M-58 112 -92 128 -70 136Z"/><path fill="${K.e}" d="M72 118 82 124 75 130Z M-72 118 -82 124 -75 130Z"/><path fill="${K.e}" d="${slash(12, 58)}"/>
<path fill="${K.a}" d="${[0, 1, 2, 3].map((i) => [1, -1].map((k) => `M${k * (118 + i * 5)} ${330 + i * 30}l${k * -44} 16 l${k * 46} -6Z`).join('')).join('')}"/>`;
}
/** Marea roja que ocupa la izquierda de la pantalla. Se ancla por alto, así no se deforma en ultrapanorámico. */
export function tideSvg(w = 700, art = '') {
  const band = (x, seed, reach, fill, c) => `<path class="${c}" fill="${fill}" d="M-400 -20L${tideEdge(x, 900, seed, 9, reach).map((q) => q.join(' ')).join('L')}L-400 920Z"/>`;
  return `<svg class="marea" viewBox="0 0 ${w + 260} 900" preserveAspectRatio="xMinYMid slice" aria-hidden="true">${band(w + 62, 3.2, 120, C.tinta, 'm3')}${band(w + 26, 7.9, 112, C.crema, 'm2')}${band(w, 1.7, 118, C.rojo, 'm1')}
<path fill="#a50f17" d="${halftone(-10, w - 78, 430, 912, 17, 8.2)}"/>${art || `<g transform="translate(${w - 235} 470) rotate(9) scale(1.18)">${sharkSvg(true)}</g>`}</svg>`;
}
/** Cortina de transición: marea con dientes por los dos lados. */
export function curtainSvg() {
  const R = tideEdge(2000, 900, 5.1, 7, 190), L = tideEdge(0, 900, 2.3, 7, -190).reverse(), R2 = tideEdge(2060, 900, 8.4, 8, 200), L2 = tideEdge(-60, 900, 4.4, 8, -200).reverse();
  const p = (a, b) => 'M' + [...a, ...b].map((q) => q.join(' ')).join('L') + 'Z';
  return `<svg viewBox="-260 0 2520 900" preserveAspectRatio="none" aria-hidden="true"><path fill="${C.crema}" d="${p(R2, L2)}"/><path fill="${C.rojo}" d="${p(R, L)}"/></svg>`;
}
