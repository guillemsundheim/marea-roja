// Canteria romana compartida por la obra de Tarragona: muralla de sillares con el remate comido y los bloques salidos o perdidos, zocalo
// ciclopeo, arcos de dovelas, acueducto de dos ordenes, boveda de canon y gradas. Se dibuja con el Mesher del terreno.
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { clamp, fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { V, sAt } from './obra_comu.js';
import { at } from './mesher.js';

/** Capas: sillares en steel (roma_carreu, tesela de 3,6 m en el sitio de una de 2,4), relleno y mamposteria en masonry, hormigon romano en concrete. k: factor de UV. */
export const CAR = { layer: L.steel, k: 2.4 / 3.6 }, CIC = { layer: L.masonry, k: 0.5 }, FOR = { layer: L.concrete, k: 0.75, tint: [1.12, 0.95, 0.74] };
/** Alto de hilada y lado de la tesela de sillares (m). */
export const HF = 0.6, TW = 3.6;
/** Juntas verticales de cada hilada (m dentro de la tesela): las mismas que dibuja roma_carreu. */
export const JUNTS = [[0.465, 1.708, 2.945], [0.963, 2.135, 3.233], [1.088, 2.468, 3.53], [0.808, 2.003, 3.114], [0.712, 2.024, 3.181], [1.075, 2.204, 3.432]];
/** Azar fijo 0..1. */
export const h1 = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
export const mod = (a, n) => ((a % n) + n) % n;
/** Corrimiento lateral de la textura por bandas de 6 hiladas: las juntas se mueven con ella y el dibujo no se repite en columna. */
export const cor = (fila, id = 0) => h1(Math.floor(fila / 6) + id * 17.3) * 3.6;
/** Tono de la piedra: manchas por zonas, chorretones bajo el remate y pie mugriento. h: m sobre el pie, d: m bajo el remate. */
export const pedra = (x, y, z, h, d, f = 1) => { const n = fbm((x + z) / 11, y / 6, 3, 151), q = fbm((x - z) / 29, y / 17, 2, 152), k = f * (1 + 0.36 * n) * (1 - 0.30 * smoothstep(1.6, 0.0, h)) * (1 - 0.16 * smoothstep(1.4, 0, d)); return [k * (1 + 0.10 * q), k, k * (1 - 0.13 * q)]; };
const per = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]], U1 = [1, 1, 1];
export const compta = (M) => [...M.buckets.values()].reduce((a, b) => a + b.idx.length / 3, 0);

/** Camino en planta. at(u) -> { x, z, nx, nz: desplazamiento a la DERECHA de la marcha (la cara vista), con inglete en los quiebros; fx, fz: normal del lienzo; dx, dz }. cants: u de los quiebros vivos. */
export function cami(pts) {
  const n = pts.length, S = [0], D = [], N = []; for (let i = 1; i < n; i++) { const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dz) || 1e-6; S.push(S[i - 1] + l); D.push([dx / l, dz / l]); }
  const tanca = n > 3 && Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 0.01, cants = [];
  for (let i = 0; i < n; i++) { const a = D[i - 1] ?? (tanca ? D[n - 2] : D[0]), b = D[i] ?? (tanca ? D[0] : D[n - 2]), x = -(a[1] + b[1]) / 2, z = (a[0] + b[0]) / 2, l2 = Math.max(0.3, x * x + z * z); N.push([x / l2, z / l2]); if (i && i < n - 1 && a[0] * b[0] + a[1] * b[1] < 0.985) cants.push(S[i]); }
  let k = 0; return { L: S.at(-1), cants, at(u) { while (k < n - 2 && S[k + 1] <= u) k++; while (k > 0 && S[k] > u) k--; const t = (u - S[k]) / (S[k + 1] - S[k]), a = pts[k], b = pts[k + 1], [dx, dz] = D[k]; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), nx: lerp(N[k][0], N[k + 1][0], t), nz: lerp(N[k][1], N[k + 1][1], t), fx: -dz, fz: dx, dx, dz }; } };
}
/** Punto del camino a u, o m hacia la cara vista y cota y. */
export const punt = (C, u, o, y) => { const p = C.at(u); return V(p.x + p.nx * o, y, p.z + p.nz * o); };
/** s del circuito de un punto del camino, cada 6 m: solo decide en que trozo de malla cae. */
const trosS = (C, u) => { const k = Math.round(u / 6), m = (C.sm ??= new Map()); let s = m.get(k); if (s === undefined) { const p = C.at(clamp(k * 6, 0, C.L)); m.set(k, (s = sAt(p.x, p.z))); } return s; };

/** Cuadrilatero a plomo siguiendo el camino, a off m del eje (> 0: derecha, cara vista hacia fuera). y0, y1: numero o [en u0, en u1]. to: tinte de la piedra. taca(u, y): mancha, multiplica por vertice. */
export function cara(M, C, u0, u1, y0, y1, off, m, { du = 0, peu = null, cim = null, f = 1, to = U1, dv = 0, sg = Math.sign(off) || 1, taca = null } = {}) {
  const um = (u0 + u1) / 2, c = C.at(um), a = C.at(u0 + 1e-4), b = C.at(u1 - 1e-4), B = M.bucket(trosS(C, um)), N = { x: c.fx * sg, y: 0, z: c.fz * sg }, Y = (v, i) => (Array.isArray(v) ? v[i] : v);
  const vs = [[a, Y(y0, 0), u0], [b, Y(y0, 1), u1], [b, Y(y1, 1), u1], [a, Y(y1, 0), u0]].map(([q, y, u]) => { const x = q.x + q.nx * off, z = q.z + q.nz * off; const t = per(pedra(x, y, z, y - (peu ?? y - 9), (cim ?? y + 9) - y, f), per(to, m.tint ?? U1)); return B.v({ x, y, z }, N, (u + du) * m.k, (y + dv) * m.k, { layer: m.layer, tint: taca ? per(t, taca(u, y)) : t }); });
  sg < 0 ? B.idx.push(vs[0], vs[2], vs[1], vs[0], vs[3], vs[2]) : B.idx.push(vs[0], vs[1], vs[2], vs[0], vs[2], vs[3]);
}
const _e = V(), _g = V(), _n = V();
/** Cuadrilatero suelto (remates, tapas, jambas), con la textura por coordenadas del mundo. */
export function pla(M, p, m, f = 1, to = U1) { _e.subVectors(p[1], p[0]); _g.subVectors(p[3], p[0]); if (_g.lengthSq() < 1e-8) _g.subVectors(p[2], p[0]); _n.crossVectors(_e, _g).normalize(); const h = Math.abs(_n.y) > 0.5, k = m.k ?? 1, uv = p.flatMap((q) => (h ? [q.x * k, q.z * k] : [(q.z * _n.x - q.x * _n.z) * k, q.y * k])), t = per(pedra(p[0].x, p[0].y, p[0].z, 5, 5, f), per(to, m.tint ?? U1)); M.quad(sAt(p[0].x, p[0].z), p[0], p[1], p[2], p[3], { layer: m.layer, tint: t }, uv); }
/** Bloque que sale (d > 0) o falta (d < 0) de la cara: frente y los cuatro cantos. */
function bloc(M, C, u0, u1, y0, y1, off, d, m, o) {
  cara(M, C, u0, u1, y0, y1, off + d, m, { ...o, f: (o.f ?? 1) * (d > 0 ? 1.06 : 0.50) }); const P = (u, y, k) => punt(C, u, off + (k ? d : -0.01), y), f = d > 0 ? 0.92 : 0.60, q = [[[u0, y1, 0], [u0, y1, 1], [u1, y1, 1], [u1, y1, 0]], [[u1, y0, 0], [u1, y0, 1], [u0, y0, 1], [u0, y0, 0]], [[u0, y0, 0], [u0, y0, 1], [u0, y1, 1], [u0, y1, 0]], [[u1, y1, 0], [u1, y1, 1], [u1, y0, 1], [u1, y0, 0]]];
  for (const e of q) pla(M, e.map((v) => P(...v)), CAR, f, o.to);
}

/** Muralla. alt(u): cota ideal del remate; peu(u): cota del terreno; gruix; ciclop: alto del zocalo de megalitos (0: sin); dos: tambien la cara de atras.
 *  menjat: cuanto se come el remate, sillar a sillar por las juntas de la textura. relleu: parte de bloques salidos o perdidos. pedac: 0..1 de lienzo remendado con mamposteria.
 *  banda: [cota0, cota1] de una faja recompuesta con piedra menuda clara. buits: huecos [{ u0, u1, y0, y1, arc }] (arc: medio punto, y1 es la clave). sense: tramos [u0, u1] sin megalitos. to, cicTo: tintes. caps: tapa las puntas. taca: ver cara. */
export function muralla(M, C, { alt, peu, gruix = 2.4, id = 1, ciclop = 0, dos = true, menjat = 1, pas = MOVIL ? 6 : 4, relleu = MOVIL ? 0.35 : 1, pedac = 0, banda = null, buits = [], sense = [], to = U1, cicTo = U1, caps = true, mat = CAR, taca = null }) {
  const W = gruix / 2, cim = new Float32Array(Math.ceil(C.L / HF) + 2), tri0 = compta(M); let hi = -1e9, lo = 1e9; for (let i = 0; i < cim.length; i++) { cim[i] = alt(Math.min(C.L, i * HF)); hi = Math.max(hi, cim[i]); }
  const H = (u) => cim[clamp(Math.round(u / HF), 0, cim.length - 1)], terra = new Float32Array(Math.ceil(C.L / 2) + 2); for (let i = 0; i < terra.length; i++) { terra[i] = peu(Math.min(C.L, i * 2)); lo = Math.min(lo, terra[i]); }
  const G = (u) => { const t = clamp(u / 2, 0, terra.length - 1.001), i = t | 0; return lerp(terra[i], terra[i + 1], t - i); };
  const talla = [...(C.cants ?? []), ...sense.flat(), ...Array.from({ length: Math.ceil(C.L / pas) - 1 }, (_, i) => (C.L * (i + 1)) / Math.ceil(C.L / pas))].sort((a, b) => a - b); // por donde se parten los plafones: cada paso y en los quiebros
  const f0 = Math.floor((lo - 0.4) / HF), f1 = Math.ceil(hi / HF) + 1, files = []; let blocs = 0;
  const buit = (y) => buits.flatMap((b) => { if (y < b.y0 || y > b.y1) return []; const c = (b.u0 + b.u1) / 2, r = (b.u1 - b.u0) / 2, e = b.arc ? y - (b.y1 - r) : 0, w = e > 0 ? Math.sqrt(Math.max(0, r * r - e * e)) : r; return [[c - w, c + w]]; });
  for (let f = f0; f <= f1; f++) {
    const J = JUNTS[mod(f, 6)], d = cor(f, id), ym = (f + 0.5) * HF, X = buit(ym), R = [], E = []; let u = null; // R: tramos seguidos; E: bloques salidos o perdidos
    for (let t = Math.floor(d / TW) - 1; t * TW - d < C.L; t++) for (let j = 0; j < 3; j++) {
      const x0 = t * TW + J[j] - d, x1 = j < 2 ? t * TW + J[j + 1] - d : (t + 1) * TW + J[0] - d, a = Math.max(0, x0), b = Math.min(C.L, x1); if (b - a < 0.05) continue; const c = (a + b) / 2, q = h1(f * 7.7 + Math.round(x0 * 10) + id);
      if (ym > H(c) + (q - 0.5) * 1.5 * menjat || (f + 1) * HF < Math.min(G(a), G(b)) - 0.3) continue;
      for (const [s0, s1] of X.reduce((r, [p, v]) => r.flatMap(([g, h]) => [[g, Math.min(h, p)], [Math.max(g, v), h]].filter(([m, n]) => n - m > 0.04)), [[a, b]])) if (u && s0 - u[1] < 0.02) u[1] = s1; else R.push((u = [s0, s1]));
      const e = h1(f * 3.1 + x0 * 1.7 + id * 5), lliure = b - a > 0.6 && ym < H(c) - 1.3 && ym > G(c) + Math.max(0.5, ciclop + 0.3) && !X.some(([p, v]) => a < v && b > p) && !C.cants?.some((k) => k > a - 0.05 && k < b + 0.05);
      if (lliure && e < 0.17 * relleu) E.push([a, b, e < 0.045 * relleu ? -(0.10 + 0.24 * h1(e * 999)) : 0.03 + 0.09 * h1(e * 777), 0]);
      else if (lliure && pedac && fbm(c / 6.5, ym / 2.6, 3, 40 + id) > 0.42 - 0.5 * pedac) E.push([a, b, 0, 1]);
    }
    // un sillar solo se aguanta si tiene otro, el suelo, o el arco de un hueco, debajo
    const so = [], P = [...(files.at(-1)?.R ?? []), ...buit(ym - HF)]; for (let i = 0, a = -1; i <= terra.length; i++) { const on = i < terra.length && terra[i] > (f - 1.2) * HF; if (on && a < 0) a = i; if (!on && a >= 0) { P.push([a * 2 - 2, i * 2]); a = -1; } }
    for (const [a, b] of P.sort((x, y) => x[0] - y[0])) { const l = so.at(-1); if (l && a <= l[1] + 0.02) l[1] = Math.max(l[1], b); else so.push([a, b]); }
    files.push({ f, d, E, R: (f + 0.5) * HF > Math.min(...cim) - 1.4 ? R.flatMap(([a, b]) => so.map(([c, e]) => [Math.max(a, c - 0.2), Math.min(b, e + 0.2)]).filter(([c, e]) => e - c > 0.35)) : R });
  }
  files.forEach(({ f, R, E, d }, i) => { const y0 = f * HF, y1 = y0 + HF, up = files[i + 1]?.R ?? [], baix = ciclop && y0 < hi;
    for (const [a, b] of R) { blocs++;
      for (const off of dos ? [W, -W] : [W]) { let p = a; const T0 = off > 0 ? E.filter((e) => e[0] >= a - 0.01 && e[1] <= b + 0.01) : [], K = [...talla.filter((x) => x > a + 0.05 && x < b - 0.05), ...T0.flatMap((e) => [e[0], e[1]]), b].sort((x, y) => x - y);
        for (const q of K) { if (q - p < 0.02) continue; const c = (p + q) / 2, e = T0.find((v) => c > v[0] && c < v[1]), g = G(c), cic = baix && y1 < g + ciclop + 0.02 && !sense.some(([v, w]) => c > v && c < w), bn = banda && y0 > banda[0] && y1 < banda[1], o = { du: d, peu: g, cim: H(c), to, taca };
          if (y1 > g - 0.3) { if (cic) cara(M, C, p, q, y0, y1, off, CIC, { ...o, f: 0.40 }); else if (bn) cara(M, C, p, q, y0, y1, off, CIC, { ...o, f: 1.18, to: [1.32, 1.24, 1.12] }); else if (e?.[3]) cara(M, C, p, q, y0, y1, off, CIC, { ...o, f: 1.02, to: per(to, [1.28, 1.06, 0.84]) }); else if (e) bloc(M, C, e[0], e[1], y0, y1, off, e[2], mat, o); else cara(M, C, p, q, y0, y1, off, mat, o); } p = q; } }
      let x = a; for (const [c, e] of up.filter(([c, e]) => e > a && c < b).concat([[b, b]])) { const x1 = Math.min(c, b); if (x1 - x > 0.08 && W > 0.05) { const K = [x, ...talla.filter((v) => v > x + 0.05 && v < x1 - 0.05), x1]; for (let j = 0; j < K.length - 1; j++) pla(M, [punt(C, K[j], -W, y1), punt(C, K[j], W, y1), punt(C, K[j + 1], W, y1), punt(C, K[j + 1], -W, y1)], FOR, 0.9, to); } x = Math.max(x, e); } // remate al aire
      let z = a; for (const [c, e] of (files[i - 1]?.R ?? [[a, b]]).filter(([c, e]) => e > a && c < b).concat([[b, b]])) { const x1 = Math.min(c, b); if (x1 - z > 0.03 && x1 - z < 0.25 && W > 0.05) pla(M, [punt(C, z, W, y0), punt(C, z, -W, y0), punt(C, x1, -W, y0), punt(C, x1, W, y0)], CAR, 0.6, to); z = Math.max(z, e); } // y el vuelo del sillar por debajo: sin el se ve el cielo a traves
      if (W > 0.05) for (const [u, sg] of [[a, -1], [b, 1]]) { if (!caps && (u < 0.01 || u > C.L - 0.01) || y1 < G(u)) continue; const P = (l, y) => punt(C, u, l, y); pla(M, sg < 0 ? [P(-W, y0), P(W, y0), P(W, y1), P(-W, y1)] : [P(W, y0), P(-W, y0), P(-W, y1), P(W, y1)], CAR, 0.9, to); } }
  });
  if (ciclop) megalits(M, C, { peu: G, alt: ciclop, off: W, id, to: cicTo, buits: [...buits, ...sense.map(([u0, u1]) => ({ u0, u1, y1: 1e9 }))] });
  return { blocs, tris: compta(M) - tri0, alt: H };
}

/** Piedra de los megalitos: caliza gris con manchas doradas. Sale de un sillar suelto de roma_carreu (grano y liquen de la misma muralla, sin juntas), del hormigon, mas liso y picado, o, en los penascos grandes, del sablon: un sillar estirado hasta 2 m se ve borroso. */
const MEG = [{ layer: L.steel, t: [0.97, 1.23, 1.78] }, { layer: L.steel, t: [1.00, 1.12, 1.42] }, { layer: L.concrete, t: [1.36, 1.22, 0.97] }, { layer: L.dirt, t: [0.80, 0.94, 1.16] }], _pm = {};
/** Zocalo ciclopeo: penascos sin labrar de 1 a 3 m, de juntas torcidas y cara tallada a golpes, algunos de dos hiladas, con ripio en los huecos; salen de la cara del muro hasta bomb m. Lejos de la calzada, con menos caras. */
export function megalits(M, C, { peu, alt, off = 0, id = 1, to = U1, bomb = 0.42, buits = [], nu = MOVIL ? 3 : 5, nv = MOVIL ? 3 : 4 }) {
  const files = Math.max(1, Math.round(alt / 1.05)), hf = alt / files, _a = V(), _b = V(), _f = V(), GX = { 2: [-1, 0.1, 1], 3: [-1, -0.76, 0.72, 1], 4: [-1, -0.80, 0.06, 0.82, 1], 5: [-1, -0.84, -0.26, 0.32, 0.85, 1] }, GY = { 2: [-1, 0.05, 1], 3: [-1, -0.66, 0.70, 1], 4: [-1, -0.76, 0.0, 0.78, 1] }, dist = [], fi = bomb < 0.2, vorera = fi ? 0.03 : -0.05; // con poco vuelo el canto no se hunde: asomaria el sillar de detras entre piedra y piedra
  const lluny = (u) => { const k = Math.round(u / 6); return (dist[k] ??= (() => { const p = C.at(clamp(k * 6, 0, C.L - 1e-3)), q = T.project(p.x, p.z, _pm); return q.dist > q.hw + 30 ? 2 : 1; })()) > 1; };
  const J = (u, f, base) => base + (f ? f * hf + (f < files ? 0.34 : 0.22) * hf * fbm(u / 1.6 + f * 9.1, f * 3.7, 2, 500 + id) : -0.35); // junta entre hiladas: ondula y la siguen los de abajo y los de arriba
  let ocupat = []; for (let f = 0; f < files; f++) { const alts = []; let u = -h1(f * 3.3 + id) * 1.5, i = 0; while (u < C.L) {
    const r = (k) => h1(i * 7.1 + f * 31 + k * 5.3 + id * 3.7), w = (0.95 + 2.0 * r(0) ** 1.6) * (f ? 0.92 : 1.12); let a = Math.max(0, u), b = Math.min(C.L, u + w); i++; const O = ocupat.find((q) => b > q[0] && a < q[1]); if (O) { if (a >= O[0] - 0.3) { u = O[1]; continue; } b = O[0]; u = O[1]; } else u += w; if (C.L - b < 0.4) { b = C.L; u = C.L; }
    const c = (a + b) / 2, base = peu(c), f1 = f < files - 1 && b - a > 1.3 && r(31) < 0.16 ? f + 2 : f + 1; if (b - a < 0.28 || buits.some((q) => b > q.u0 && a < q.u1 && base + (f + 0.5) * hf < q.y1)) continue; if (f1 > f + 1) alts.push([a, b]);
    const ce = C.cants?.find((k) => k > a && k < b), trossos = ce ? [[a, ce], [ce, b]].filter(([p, q]) => q - p > 0.3) : [[a, b]]; for (const [p, q] of trossos) {
      const far = lluny(c), n = far ? 2 : nu > 4 && q - p < 1.35 ? 4 : nu, m = far ? 2 : nv, X = GX[n], Y = GY[m], hx = (k) => h1(k * 13.7 + p * 3.1 + q * 7.3 + f), D = bomb * (0.50 + 0.38 * hx(1)), tx = 0.26 * bomb * (hx(2) - 0.5) * 2, ty = 0.24 * bomb * (hx(3) - 0.6) * 2, eg = [0.13 * (h1(p * 5.7 + f) - 0.5), 0.13 * (h1(q * 5.7 + f) - 0.5)], P = [], K = [];
      const dret = (f1 - f) * hf > (q - p) * 1.05, gran = dret || q - p > 1.95 || f1 > f + 1, mt = MEG[gran ? 3 : hx(4) < 0.56 ? 0 : hx(4) < 0.84 ? 1 : 2], t = 0.80 + 0.34 * hx(5), B = M.bucket(trosS(C, c)), S = JUNTS[Math.floor(hx(6) * 6)], sf = Math.floor(hx(6) * 6), sj = hx(7) < 0.5 ? 0 : 1, gu = hx(8) < 0.5, gv = hx(9) < 0.5, conc = mt.layer !== L.steel;
      const uv = (x, y, U, Yy) => { if (conc) return [(U + hx(10) * 9) * 0.8, (Yy + hx(11) * 9) * 0.8]; if (Math.abs(x) < 1) x *= 0.80; if (Math.abs(y) < 1) y *= 0.80; if (dret) [x, y] = [y, x]; const e = (x + 1) / 2, g = (y + 1) / 2; return [lerp(S[sj] + 0.05, S[sj + 1] - 0.05, gu ? 1 - e : e) * CAR.k, (sf * 0.6 + lerp(0.05, 0.55, gv ? 1 - g : g)) * CAR.k]; };
      for (let y = 0; y <= m; y++) for (let x = 0; x <= n; x++) {
        const vx = x === 0 || x === n, vy = y === 0 || y === m, z = (k) => h1(x * 3.3 + y * 7.7 + k * 1.9 + hx(12) * 50), XX = X[x] + (vx ? 0 : 0.16 * (z(1) - 0.5)), YY = Y[y] + (vy ? 0 : 0.20 * (z(2) - 0.5)), g = (vx && vy ? 0.05 + 0.15 * z(3) : vx || vy ? 0.045 * z(3) : 0) * (fi ? 0.3 : 1), vora = (x === 1 || x === n - 1 ? 1 : 0) + (y === 1 || y === m - 1 ? 1 : 0); // g: esquinas matadas y canto comido
        const U = clamp(lerp(p + eg[0] * YY, q + eg[1] * YY, (XX + 1) / 2) + (vx ? -Math.sign(XX) * g * 0.8 : 0), p === a ? Math.max(0, p - 0.1) : p, q === b ? Math.min(C.L, q + 0.1) : q), Yy = lerp(J(U, f, base) , J(U, f1, base), (YY + 1) / 2) - (vy ? Math.sign(YY) * g * 0.8 : 0), d = vx || vy ? (fi && y === m && f1 >= files ? -off - 0.05 : vorera) : Math.max(vorera + 0.02, Math.min(bomb * 1.08, (D + tx * XX + ty * YY) * (n < 3 ? 1 : 1 - vora * (0.06 + 0.22 * z(5))) + (gran ? 0.24 : 0.16) * bomb * (z(4) - 0.5) * 2));
        P.push(punt(C, U, off + d, Yy)); const or = smoothstep(-0.05, 0.40, fbm(U / 0.9 + id, Yy / 0.7, 3, 520)), fo = smoothstep(0.02, 0.5, fbm(U / 0.55, Yy / 0.9 + id, 3, 521)), k = t * (vx || vy ? 0.42 : 1.08 - (gran ? 0.36 : 0.26) * fo + 0.10 * YY) * (f || YY > 0 ? 1 : 0.84); K.push([k * lerp(1, 1.10, or), k * lerp(1, 0.94, or), k * lerp(1, 0.62, or), ...uv(XX, YY, U, Yy)]);
      }
      const W = n + 1, sm = (x, y) => { const G = (i, j) => P[clamp(j, 0, m) * W + clamp(i, 0, n)]; _a.subVectors(G(x + 1, y), G(x - 1, y)); _b.subVectors(G(x, y + 1), G(x, y - 1)); return _a.cross(_b).normalize(); }, tt = per(to, mt.t);
      for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) { const I = [y * W + x, y * W + x + 1, (y + 1) * W + x + 1, (y + 1) * W + x]; _f.subVectors(P[I[2]], P[I[0]]).cross(_g.subVectors(P[I[3]], P[I[1]])).normalize(); // cada cara con su normal, apenas suavizada: talla, no cojin
        const v = I.map((k, j) => { const N = sm(x + (j === 1 || j === 2 ? 1 : 0), y + (j > 1 ? 1 : 0)).lerp(_f, 0.62).normalize(), c = K[k]; return B.v(P[k], N, c[3], c[4], { layer: mt.layer, tint: [tt[0] * c[0], tt[1] * c[1], tt[2] * c[2]] }); }); (x + y + (hx(13) < 0.5 ? 1 : 0)) % 2 ? B.idx.push(v[0], v[1], v[2], v[0], v[2], v[3]) : B.idx.push(v[0], v[1], v[3], v[1], v[2], v[3]); }
      // ripio en la junta con el de al lado
      if (!far && !fi && q === b && b < C.L - 0.5 && r(32) < (MOVIL ? 0.3 : 0.6)) { const y = J(b, r(33) < 0.6 ? f + 1 : f, base) + (r(34) - 0.5) * 0.3, R = 0.10 + 0.13 * r(35), e = MOVIL ? 4 : 5, k = 0.85 + 0.3 * r(36), g = { layer: L.concrete, tint: per(to, [1.44 * k, 1.20 * k, 0.86 * k]) }, gf = { layer: L.concrete, tint: per(g.tint, [0.45, 0.45, 0.45]) }, p0 = C.at(b), c0 = punt(C, b, off + bomb * (0.35 + 0.3 * r(37)), y), ii = [B.v(c0, V(p0.fx, 0.25, p0.fz).normalize(), b * 0.8, y * 0.8, g)];
        for (let j = 0; j < e; j++) { const w = (j / e) * 6.283 + r(38) * 2, l = R * (0.8 + 0.5 * r(39 + j)), x = Math.cos(w) * l * 1.3, z = Math.sin(w) * l; ii.push(B.v(punt(C, clamp(b + x, 0, C.L), off - 0.06, y + z), V(p0.fx * 0.5 + p0.dx * Math.cos(w), Math.sin(w), p0.fz * 0.5 + p0.dz * Math.cos(w)).normalize(), (b + x) * 0.8, (y + z) * 0.8, gf)); } for (let j = 0; j < e; j++) B.idx.push(ii[0], ii[1 + j], ii[1 + ((j + 1) % e)]); }
    } } ocupat = alts; }
}

/** Rosca de dovelas de un arco en la cara del camino: centro uc, arranque ys, radio r, alto dv. fons: m de intrados hacia dentro. surt: lo que sale de la cara. encoixinat: resalte de cada dovela. */
export function arcada(M, C, uc, ys, r, { off = 0, dv = 0.8, n = 13, surt = 0.06, fons = 1, t0 = 0, t1 = Math.PI, to = U1, clau = 0, encoixinat = 0, sg = 1, ombra = 0.72 } = {}) {
  const P = (t, q, o) => punt(C, uc - q * Math.cos(t), o * sg, ys + q * Math.sin(t)), F = off + surt, B = off - fons, quad = (p, m, w) => M.quad(sAt(p[0].x, p[0].z), ...(sg > 0 ? p : [p[1], p[0], p[3], p[2]]), m, sg > 0 ? w : [w[2], w[3], w[0], w[1], w[6], w[7], w[4], w[5]]);
  for (let i = 0; i < n; i++) {
    const a = lerp(t0, t1, i / n), b = lerp(t0, t1, (i + 1) / n), k = 0.94 + 0.16 * h1(i * 3.7 + uc), m = { layer: CAR.layer, tint: per([k * 1.02, k, k * 0.97], to) }, R = r + dv + (clau && i === (n - 1) / 2 ? clau : 0), f = i % 6, o = JUNTS[f][i % 2] + 0.06, w = Math.min(1.0, R - r), uv = [o, 0.05, o, 0.55, o + w, 0.55, o + w, 0.05].map((v, j) => (v + (j % 2 ? 0.6 * f : 0)) * CAR.k), z = [P(a, r, F), P(b, r, F), P(b, R, F), P(a, R, F)];
    if (encoixinat) { const g = 0.06, A = a + g / r, Z = b - g / r, q = [P(A, r + g, F + encoixinat), P(Z, r + g, F + encoixinat), P(Z, R - g, F + encoixinat), P(A, R - g, F + encoixinat)], d = { ...m, tint: per(m.tint, [0.62, 0.60, 0.57]) }; quad(q, m, uv); for (let j = 0; j < 4; j++) { const l = (j + 1) % 4; quad([z[j], z[l], q[l], q[j]], d, uv); } } else quad(z, m, uv);
    quad([P(b, r, F), P(a, r, F), P(a, r, B), P(b, r, B)], { layer: CAR.layer, tint: per([ombra, ombra * 0.97, ombra * 0.92], to) }, [0, b * r, 0, a * r, F - B, a * r, F - B, b * r].map((v) => v * CAR.k));
    if (surt > 0.02) quad([P(a, R, F), P(b, R, F), P(b, R, off - 0.02), P(a, R, off - 0.02)], m, uv);
  }
}
/** Caja apoyada en la cara del camino: de u0 a u1, de y0 a y1, de o0 a o1 m hacia fuera. Sin la cara de atras. */
export function capsa(M, C, u0, u1, y0, y1, o0, o1, m = CAR, { f = 1, to = U1, baix = true, bisell = 0 } = {}) {
  const P = (u, o, y) => punt(C, u, o, y), b = bisell, a = [P(u0 + b, o1, y0), P(u1 - b, o1, y0), P(u1 - b, o1, y1 - b), P(u0 + b, o1, y1 - b)], q = [P(u0, o0, y0), P(u1, o0, y0), P(u1, o0, y1), P(u0, o0, y1)];
  pla(M, a, m, f, to); pla(M, [a[3], a[2], q[2], q[3]], m, f, to); pla(M, [q[0], a[0], a[3], q[3]], m, f * 0.96, to); pla(M, [a[1], q[1], q[2], a[2]], m, f * 0.96, to); if (baix) pla(M, [q[0], q[1], a[1], a[0]], m, f * 0.7, to);
}

/** Torre de planta rectangular: centro, eje largo (ux, uz), semilados, cota del remate. Lienzos de sillares sobre megalitos, azotea y, si se piden, almenas y matacanes. */
export function torre(M, { x, z, ux, uz, L: A, W: B, y1, peu, id = 3, ciclop = 3, menjat = 0.6, merlets = 0, matacans = 0, relleu, pedac = 0, banda = null, to, cicTo, pas, bomb = 0.36 }) {
  const c = [[A, -B], [A, B], [-A, B], [-A, -B], [A, -B]].map(([a, b]) => [x + a * ux - b * uz, z + a * uz + b * ux]), C = cami(c.slice().reverse()), alt = () => y1, g = (u) => { const p = C.at(u); return peu(p.x, p.z); }, tri0 = compta(M);
  const r = muralla(M, C, { alt, peu: g, gruix: 0, id, dos: false, menjat, relleu, pedac, banda, to, cicTo, caps: false, ...(pas && { pas }) }); if (ciclop) megalits(M, C, { peu: g, alt: ciclop, off: bomb < 0.2 ? 0.10 : 0, id, to: cicTo, bomb }); // torre casi a ras del lienzo: el zocalo se adelanta o los penascos del muro de detras (hasta 0.45 m) le salen por la cara
  const q = (a, b, y) => V(x + a * ux - b * uz, y, z + a * uz + b * ux), t = y1 - (merlets ? 0.1 : 0.9); pla(M, [q(-A, B, t), q(A, B, t), q(A, -B, t), q(-A, -B, t)], FOR, 0.9, to);
  if (merlets) { const e = matacans ? 0.45 : 0.02, n = [2 * A, 2 * B, 2 * A, 2 * B]; let u = 0; for (let k = 0; k < 4; k++) { const s = C.cants, a = k ? s[k - 1] : 0, b = s[k] ?? C.L, l = b - a, D = cami([[C.at(a + 0.001).x, C.at(a + 0.001).z], [C.at(b - 0.001).x, C.at(b - 0.001).z]]), m = Math.max(3, Math.round(l / 1.9));
      capsa(M, D, -e, l + e, y1 - 0.75, y1 + 0.35, -0.5, e, CAR, { to }); pla(M, [punt(D, l + e, -0.5, y1 - 0.75), punt(D, -e, -0.5, y1 - 0.75), punt(D, -e, -0.5, y1 + 0.35), punt(D, l + e, -0.5, y1 + 0.35)], CAR, 0.8, to);
      for (let i = 0; i < m; i++) { const p = -e + ((l + 2 * e) * (i + 0.18)) / m, w = ((l + 2 * e) * 0.62) / m, h = y1 + 0.35 + merlets * (0.8 + 0.3 * h1(i * 5 + k * 9 + id)); capsa(M, D, p, p + w, y1 + 0.35, h, -0.45, e, CAR, { to, baix: false }); pla(M, [punt(D, p + w, -0.45, y1 + 0.35), punt(D, p, -0.45, y1 + 0.35), punt(D, p, -0.45, h), punt(D, p + w, -0.45, h)], CAR, 0.8, to); }
      if (matacans) for (let i = 0; i < matacans; i++) { const p = l * ((i + 0.5) / matacans); capsa(M, D, p - 0.42, p + 0.42, y1 - 1.75, y1 - 0.75, 0, 0.62, CAR, { to, f: 1.03 }); capsa(M, D, p - 0.30, p + 0.30, y1 - 2.25, y1 - 1.75, 0, 0.34, CAR, { to }); } u += l; } }
  return { C, tris: compta(M) - tri0, blocs: r.blocs };
}

/** Mata colgada de la piedra (alcaparra, hiedra): hojas sueltas sobre la cara. r: radio; n: hojas; cau: cuanto cuelga. */
export function mata(M, p, n, r, { fulles = MOVIL ? 10 : 34, cau = 0.7, id = 1, to = [0.44, 0.66, 0.30] } = {}) {
  const s = sAt(p.x, p.z), b = M.bucket(s), t = V(-n.z, 0, n.x), q = V(), a = V(), c = V(), N = V();
  for (let i = 0; i < fulles; i++) { const h = (k) => h1(i * 3.17 + k * 9.1 + id * 13.7), e = h(1) * 6.283, d = Math.sqrt(h(2)) * r, l = (0.16 + 0.20 * h(3)) * (MOVIL ? 1.7 : 1), out = 0.05 + 0.34 * r * (1 - (d / r) ** 2) * h(4); q.copy(p).addScaledVector(t, Math.cos(e) * d).addScaledVector(n, out); q.y += Math.sin(e) * d * 0.8 - cau * d * h(5);
    const g = h(6) * 6.283; a.copy(t).multiplyScalar(Math.cos(g)); a.y += Math.sin(g); a.addScaledVector(n, 0.5 * (h(7) - 0.3)).normalize(); c.copy(t).multiplyScalar(-Math.sin(g)); c.y += Math.cos(g); c.addScaledVector(n, 0.6 * (h(8) - 0.2)).normalize(); N.copy(n).multiplyScalar(0.8).add(V(0.3 * (h(9) - 0.5), 0.6, 0.3 * (h(10) - 0.5))).normalize(); const k = 0.55 + 0.75 * h(11), m = { layer: L.grass, tint: [to[0] * k, to[1] * k, to[2] * k] };
    const v = [[-0.5, 0], [0.5, 0], [0.32, 1], [-0.32, 1]].map(([x, y]) => b.v(V().copy(q).addScaledVector(a, x * l).addScaledVector(c, y * l), N, h(12) * 2 + x * l, h(13) * 2 + y * l, m)); _e.subVectors(V().copy(a), V()); if (_e.cross(c).dot(n) > 0) b.idx.push(v[0], v[1], v[2], v[0], v[2], v[3]); else b.idx.push(v[0], v[2], v[1], v[0], v[3], v[2]); }
}

/** Acueducto de dos ordenes. A, B: [x, z] de los extremos; llum: ancho libre entre pilares; pil: ancho del pilar; y0(u): terreno; y1: arranque de los arcos de abajo sobre base; baix(i): true si el vano i tiene arco inferior. */
export function aqueducte(M, A, B, { llum = 14.6, pil = 2.9, fons = 3.9, y0, y1 = 5, entre = 1.5, puja = 3.2, canal = 3.2, baix = () => true, base = 0, seg = MOVIL ? 8 : 14 }) {
  const C = cami([A, B]), p = llum + pil, n = Math.round((C.L - pil) / p), o0 = (C.L - n * p - pil) / 2, R = llum / 2, yA = base + y1, yI = yA + R + entre, yB = yI + puja, yC = yB + R + 0.9, yT = yC + canal, W = fons / 2, W2 = W * 0.82, tri0 = compta(M);
  const cap = (u, y, w, h, l0, l1) => { const q = (a, l) => { const c = C.at(a); return [c.x + c.nx * l, c.z + c.nz * l]; }, c = []; for (const yy of [y, y + h]) for (const [a, l] of [[l0, -w], [l1, -w], [l1, w], [l0, w]]) { const [x, z] = q(u + a, l); c.push(V(x, yy, z)); } const s = sAt(c[0].x, c[0].z), f = [[1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4], [4, 7, 6, 5]]; for (const g of f) { let P = g.map((k) => c[k]); const nn = V().crossVectors(V().subVectors(P[1], P[0]), V().subVectors(P[3], P[0])), ce = V((c[0].x + c[6].x) / 2, y + h / 2, (c[0].z + c[6].z) / 2); if (nn.dot(V().subVectors(P[0], ce)) < 0) P = [P[0], P[3], P[2], P[1]]; pla(M, P, CAR); } };
  const pilar = (u, y, h, w, f = 1) => { const k = Math.max(1, Math.ceil(h / 7)); for (let i = 0; i < k; i++) { const a = y + (h * i) / k, b = y + (h * (i + 1)) / k, g = (k - 1 - i) * 0.11 * f; cap(u, a, w + g, b - a, -g, pil + g); } }; // retranqueo cada 7 m, como el original
  const arc = (u0, ys, w, ytop) => { // timpano entre el arco y la imposta de encima, las dos caras y el intrados
    const a = [], c = u0 + R; for (let i = 0; i <= seg; i++) { const t = Math.PI * (1 - i / seg); a.push([c + R * Math.cos(t), ys + R * Math.sin(t), t]); }
    for (const sg of [1, -1]) for (let i = 0; i < seg; i++) { const [ua, ya, ta] = a[i], [ub, yb, tb] = a[i + 1], dv = 0.95, va = [c + (R + dv) * Math.cos(ta), ys + (R + dv) * Math.sin(ta)], vb = [c + (R + dv) * Math.cos(tb), ys + (R + dv) * Math.sin(tb)];
      dovella(M, C, [[ua, ya], [ub, yb], vb, va], sg * w * 1.0, i, seg); const cl = (q) => [clamp(q[0], u0 - pil / 2, u0 + llum + pil / 2), q[1]]; cara(M, C, cl(va)[0], cl(vb)[0], [va[1], vb[1]], ytop, sg * w, CAR, { peu: 0, cim: ytop + 4 }); }
    cara(M, C, u0 - pil / 2, u0, ys, ytop, w, CAR, { peu: 0, cim: ytop + 4 }); cara(M, C, u0 + llum, u0 + llum + pil / 2, ys, ytop, w, CAR, { peu: 0, cim: ytop + 4 }); cara(M, C, u0 - pil / 2, u0, ys, ytop, -w, CAR, { peu: 0, cim: ytop + 4 }); cara(M, C, u0 + llum, u0 + llum + pil / 2, ys, ytop, -w, CAR, { peu: 0, cim: ytop + 4 });
    for (let i = 0; i < seg; i++) { const q = (k, l) => { const p = C.at(a[k][0]); return V(p.x + p.nx * l, a[k][1], p.z + p.nz * l); }, A0 = q(i, -w - 0.05), A1 = q(i, w + 0.05), B1 = q(i + 1, w + 0.05), B0 = q(i + 1, -w - 0.05), v0 = (R * Math.PI * i) / seg, v1 = (R * Math.PI * (i + 1)) / seg; M.quad(sAt(A0.x, A0.z), A1, A0, B0, B1, { layer: CAR.layer, tint: [0.80, 0.78, 0.74] }, [0, v0, 2 * w, v0, 2 * w, v1, 0, v1].map((v) => v * CAR.k)); }
  };
  for (let i = 0; i <= n; i++) { const u = o0 + i * p, g = y0(u + pil / 2) - 0.6, bx = baix(i) || baix(i - 1); if (bx) { pilar(u, g, yA - g, W); cap(u, yA - 0.45, W + 0.22, 0.45, -0.22, pil + 0.22); } const yb = bx ? yI : Math.min(yI, g); pilar(u, bx ? yI : g, yB - yb, W2, 0.6); cap(u, yB - 0.4, W2 + 0.18, 0.4, -0.18, pil + 0.18); }
  for (let i = 0; i < n; i++) { const u = o0 + i * p + pil; if (baix(i)) { arc(u, yA, W, yI); } arc(u, yB, W2, yC); }
  { // imposta entre ordenes y canal de arriba, con el remate comido
    let a = -1; for (let i = 0; i <= n; i++) { if (i < n && baix(i)) { if (a < 0) a = i; } else if (a >= 0) { const u0 = o0 + a * p, l = (i - a) * p + pil; for (let k = 0; k < i - a; k++) cap(u0 + k * p, yI - 0.15, W + 0.25, 0.4, k ? 0 : -0.25, k === i - a - 1 ? p + pil + 0.25 : p); a = -1; } }
    const D = C, sub = { L: C.L - 2 * o0, cants: [], at: (u) => D.at(u + o0) }; for (let k = 0; k < n; k++) cap(o0 + k * p, yC - 0.1, W2 + 0.22, 0.4, k ? 0 : -0.2, k === n - 1 ? p + pil + 0.2 : p); muralla(M, sub, { alt: (u) => yT + 0.8 * fbm(u / 9, 3, 3, 71) - 0.3, peu: () => yC + 0.4, gruix: W2 * 2 * 0.92, id: 5, menjat: 0.8 });
  }
  return { n, pas: p, alt: yT - base, tris: compta(M) - tri0 };
}
/** Dovela: cuadrilatero de cara con su propia piedra (un sillar por dovela). */
function dovella(M, C, q, off, i, n) { const sg = Math.sign(off), P = q.map(([u, y]) => { const p = C.at(u); return V(p.x + p.nx * (off + sg * 0.05), y, p.z + p.nz * (off + sg * 0.05)); }), k = 0.92 + 0.22 * h1(i * 3.7 + off), t = [k * 1.02, k, k * 0.97], w = 1.0, uv = [0.2, 0.05, 0.2 + w, 0.05, 0.2 + w, 0.55, 0.2, 0.55].map((v, j) => (v + (j % 2 ? 0.6 * (i % 6) : 1.2 * (i % 3))) * CAR.k), s = sAt(P[0].x, P[0].z); sg < 0 ? M.quad(s, P[1], P[0], P[3], P[2], { layer: CAR.layer, tint: t }, uv) : M.quad(s, P[0], P[1], P[2], P[3], { layer: CAR.layer, tint: t }, uv); }

/** Boveda de canon sobre la calzada [s0, s1]: paredes de sillares hasta el arranque, boveda de hormigon y ventanas a un lado cada 'pas' m. pell: m hasta la segunda piel, para que no entre el sol por la clave (0: sin ella). */
export function volta(M, s0, s1, { half = 1.3, spring = 2.4, costat = 1, pas = 12, obert = 4.2, gruix = 1.6, pell = 1.2, seg = MOVIL ? 10 : 16 } = {}) {
  const hw = (s) => T.sample(s, 0, {}).hw, w = (s) => hw(s) + half, tri0 = compta(M), ob = []; for (let s = s0 + pas * 0.75; s < s1 - pas * 0.5; s += pas) ob.push(s); const dins = (s) => ob.find((o) => Math.abs(s - o) < obert / 2);
  const y0 = (s) => T.sample(s, 0, {}).y, tint = (s, l, h, k) => { const n = fbm(s / 7, h / 3 + l, 3, 5); return [k * (1 + 0.25 * n), k * (1 + 0.25 * n), k * 0.95 * (1 + 0.22 * n)]; }, fosc = (t) => per(t, FOR.tint);
  const n = Math.round((s1 - s0) / 1.4), S = Array.from({ length: n + 1 }, (_, i) => lerp(s0, s1, i / n)).concat(ob.flatMap((o) => [o - obert / 2, o + obert / 2])).sort((a, b) => a - b);
  for (let i = 0; i < S.length - 1; i++) { const a = S[i], b = S[i + 1]; if (b - a < 0.02) continue; const B = M.bucket(a), o = dins((a + b) / 2);
    const R = (s) => { const r = w(s), P = []; for (let k = 0; k <= seg; k++) { const t = (Math.PI * k) / seg; P.push([r * Math.cos(t), spring + r * Math.sin(t)]); } return P; }, A = R(a), D = R(b); let v = 0;
    for (let k = 0; k < seg; k++) { const nn = (s, k) => { const t = (Math.PI * k) / seg, q = T.sample(s, 0, {}); return { x: -q.rx * Math.cos(t), y: -Math.sin(t), z: -q.rz * Math.cos(t) }; }, dv = (w(a) * Math.PI) / seg, id = [[a, A[k], k, v], [a, A[k + 1], k + 1, v + dv], [b, D[k], k, v], [b, D[k + 1], k + 1, v + dv]].map(([s, [l, h], kk, vv]) => B.v(at(s, l, h), nn(s, kk), s * FOR.k, vv * FOR.k, { layer: FOR.layer, tint: fosc(tint(s, l, h, 0.80)) })); v += dv; B.idx.push(id[0], id[1], id[2], id[1], id[3], id[2]); }
    if (pell) for (let k = 0; k < seg; k += 2) { const q = (s, t) => { const r = w(s) + pell; return at(s, r * Math.cos(t), spring + r * Math.sin(t)); }, t = (Math.PI * k) / seg, u = (Math.PI * Math.min(seg, k + 2)) / seg; M.quad(a, q(a, t), q(b, t), q(b, u), q(a, u), { layer: FOR.layer, tint: FOR.tint }); }
    for (const sg of [-1, 1]) { const llis = !(o && sg === costat), h0 = llis ? -0.2 : 0.95, q = (s, l, h) => at(s, sg * l, h), quad = (y0, y1) => { const P = [q(a, w(a), y0), q(b, w(b), y0), q(b, w(b), y1), q(a, w(a), y1)], uv = [a, P[0].y, b, P[1].y, b, P[2].y, a, P[3].y].map((v) => v * CAR.k), t = tint(a, sg, y0, 0.86); sg > 0 ? M.quad(a, P[1], P[0], P[3], P[2], { layer: CAR.layer, tint: t }, [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]]) : M.quad(a, P[0], P[1], P[2], P[3], { layer: CAR.layer, tint: t }, uv); };
      if (llis) quad(-0.2, spring); else quad(-0.2, 0.95); } }
  for (const o of ob) { const a = o - obert / 2, b = o + obert / 2, sg = costat, y = 0.95, g = gruix; for (const [s, d] of [[a, 1], [b, -1]]) { const P = [at(s, sg * w(s), y), at(s, sg * (w(s) + g), y), at(s, sg * (w(s) + g), spring), at(s, sg * w(s), spring)]; (d * sg > 0 ? pla(M, [P[1], P[0], P[3], P[2]], CAR) : pla(M, P, CAR)); } const Q = [at(a, sg * w(a), y), at(b, sg * w(b), y), at(b, sg * (w(b) + g), y), at(a, sg * (w(a) + g), y)]; pla(M, sg > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]], CAR); }
  return { tris: compta(M) - tri0, obertures: ob.length };
}

/** Gradas elipticas: contrahuella h y huella e, desde el borde de la arena (ra, rb) hacia arriba; angulos [t0, t1]; buit(t, k): m que baja esa grada donde esta hundida. */
export function cavea(M, cx, cz, y0, ra, rb, { n = 22, h = 0.5, e = 1.0, t0 = 0, t1 = 6.2832, seg = MOVIL ? 48 : 96, podi = 2.2, rot = 0, buit = () => 0 } = {}) {
  const tri0 = compta(M), cr = Math.cos(rot), sr = Math.sin(rot), P = (t, o, y) => { const x = (ra + o) * Math.cos(t), z = (rb + o) * Math.sin(t); return V(cx + x * cr - z * sr, y, cz + x * sr + z * cr); }, per = (Math.PI * (ra + rb)) / seg;
  for (let i = 0; i < seg; i++) { const a = lerp(t0, t1, i / seg), b = lerp(t0, t1, (i + 1) / seg), l = i * per, s = sAt(P(a, 0, 0).x, P(a, 0, 0).z); { const q = [P(a, 0, y0 - 0.2), P(b, 0, y0 - 0.2), P(b, 0, y0 + podi), P(a, 0, y0 + podi)]; M.quad(s, ...q, { layer: CAR.layer, tint: pedra(q[0].x, y0, q[0].z, 1, 2) }, [l, y0, l + per, y0, l + per, y0 + podi, l, y0 + podi].map((v) => v * CAR.k)); }
    for (let k = 0; k < n; k++) { const f = buit((a + b) / 2, k), y = y0 + podi + k * h - f, o = k * e + (k ? 0 : 0), q = [P(a, o, y - h - 0.3), P(b, o, y - h - 0.3), P(b, o, y), P(a, o, y)], g = [P(a, o, y), P(b, o, y), P(b, o + e, y), P(a, o + e, y)], m = f > 0.05 ? FOR : CAR, t = pedra(q[0].x, y * 3, q[0].z, 3, 3), u = l + h1(k) * 3.6, vv = mod(k, 6) * 0.6; if (k) M.quad(s, ...q, { layer: m.layer, tint: t.map((v) => v * 0.9) }, [u, vv, u + per, vv, u + per, vv + h, u, vv + h].map((v) => v * m.k)); M.quad(s, ...g, { layer: m.layer, tint: t.map((v) => v * 1.04) }, [u, vv, u + per, vv, u + per, vv + 0.6, u, vv + 0.6].map((v) => v * m.k)); } }
  return { tris: compta(M) - tri0 };
}
