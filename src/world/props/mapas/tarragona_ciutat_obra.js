// Taller de la ciudad de Tarragona: malla fusionada por celdas con las paredes dibujadas por sombreador (tarragona_ciutat_mat.js),
// casas entre medianeras y hileras de fachada. La misma tirada decide la ventana pintada de lejos y el modulo de cerca.
import * as THREE from 'three';
import { rng } from '../../../core/noise.js';
import { MOVIL } from '../../../core/device.js';
import { LAYER as L, TILE } from '../assets.js';
import { GeoBuilder } from '../instancer.js';
import { EST } from './tarragona_ciutat_mat.js';
import { MURALS, MURAL_PX } from './tarragona_ciutat_dades.js';

export const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const { imul } = Math, st = TILE[L.stucco], tj = TILE[L.teja];
export const PEDRA = lin('#d6b07a'), CREMA = lin('#e9dcc0'), RAJOLA = lin('#c9a184');
/** Las mismas cuatro tiradas (0..1) que fcR(fcH(c, s)) en el sombreador. */
export function tirada(x, y, s) { let h = imul(x, 0x9E3779B1) ^ imul(y, 0x85EBCA77) ^ imul(s, 0xC2B2AE3D); h ^= h >>> 15; h = imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = imul(h, 0x297A2D39); h = (h ^ (h >>> 15)) >>> 0; return [h & 255, (h >>> 8) & 255, (h >>> 16) & 255, h >>> 24].map((v) => v / 255); }

/** GeoBuilder con el atributo aFac. */
class Malla extends GeoBuilder {
  constructor(ombra) { super(); this.f = []; this.F = null; this.ombra = ombra; this.R = [1, 0, 0, 1]; }
  _v(...a) { super._v(...a); if (this.F) this.f.push(...this.F[this.j++]); else this.f.push(0, 0, 0, 0); }
  /** Pared con aberturas: a -> b ([x, z]) de izquierda a derecha vista de frente; v0..v1 plantas, u0..u1 huecos. */
  paret(a, b, y0, y1, col, { est = 0, llavor = 0, n = 1, nb = 1, v0 = 0, v1 = n, ao = [1, 1, 1, 1], capa = L.stucco } = {}) {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1]); if (est) { const z = est + (llavor + 0.5) / 256, bw = n + Math.min(15.5, w / nb) / 16; const e = 0.002, u = nb - e, h = v1 - e; this.F = [[e, v0 + e, z, bw], [u, v0 + e, z, bw], [u, h, z, bw], [e, h, z, bw]]; this.j = 0; }
    this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], capa, TILE[capa], col, { ao }); this.F = null;
  }
  build(mat) { const m = super.build(mat); if (!m) return null; m.geometry.setAttribute('aFac', new THREE.BufferAttribute(new Float32Array(this.f), 4)); m.castShadow = this.ombra; return m; }
}

export class Obra {
  constructor(k) { this.k = k; this.cel = new Map(); this.n = 0; this.tris = 0; this.llista = []; }
  /** Malla de la celda. nivel 0: junto a la carretera, 1: barrios, 2: lejos (sin sombra). */
  G(x, z, nivel = 1) { const m = [190, 340, 1200][nivel], id = `${nivel}|${Math.floor(x / m)}|${Math.floor(z / m)}`; let g = this.cel.get(id); if (!g) { this.cel.set(id, (g = new Malla(nivel < 2 && !(MOVIL && nivel)))); g.nom = 'ciutat ' + id; } g.R = [1, 0, 0, 1]; g.o = [0, 0, 0]; return g; }
  finish(root, mat) { for (const g of this.cel.values()) { const m = g.build(mat); if (!m) continue; m.name = g.nom; root.add(m); this.tris += g.i.length / 3; } }

  /** Tejado a dos aguas o azotea sobre la planta A B (frente) A2 B2 (fondo). tops: coronacion de los vecinos [izquierda, derecha]. */
  sostre(G, { A, B, A2, B2, Y, d, wall, roof, tops, r, vol = 0.45, detall = 1 }) {
    const P = (p, y) => [p[0], y, p[1]], m = (p, q, t = 0.5) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], w = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (roof === 'teula') {
      const puja = Math.min(2.6, d * 0.17), t = r() < 0.75 ? 0.5 : 0.62, M1 = m(A, A2, t), M2 = m(B, B2, t), F1 = m(A, A2, -vol / d), F2 = m(B, B2, -vol / d), D1 = m(A, A2, 1 + vol / d), D2 = m(B, B2, 1 + vol / d), c = 0.72 + r() * 0.3, ter = [c, c * (0.86 + r() * 0.1), c * (0.76 + r() * 0.14)], U = w / tj, V = Math.hypot(d * t + vol, puja) / tj, V2 = Math.hypot(d * (1 - t) + vol, puja) / tj;
      G.quad(P(F1, Y + 0.03), P(F2, Y + 0.03), P(M2, Y + puja), P(M1, Y + puja), L.teja, tj, ter, { uv: [[0, 0], [U, 0], [U, V], [0, V]] }); G.quad(P(D2, Y + 0.03), P(D1, Y + 0.03), P(M1, Y + puja), P(M2, Y + puja), L.teja, tj, ter, { uv: [[0, 0], [U, 0], [U, V2], [0, V2]] });
      if (detall) { G.quad(P(F1, Y - 0.07), P(F2, Y - 0.07), P(F2, Y + 0.03), P(F1, Y + 0.03), L.teja, tj, ter.map((v) => v * 0.8)); G.quad(P(F2, Y - 0.07), P(F1, Y - 0.07), P(A, Y - 0.18), P(B, Y - 0.18), L.planks, 1, [0.42, 0.29, 0.18]); }
      if (tops[0] < Y + puja) G.tri(P(A2, Y), P(A, Y), P(M1, Y + puja - 0.02), L.stucco, st, wall); if (tops[1] < Y + puja) G.tri(P(B, Y), P(B2, Y), P(M2, Y + puja - 0.02), L.stucco, st, wall);
      if (r() < 0.55 * detall) { const q = m(m(A, B, 0.2 + 0.6 * r()), m(A2, B2, 0.5), 0.42 + 0.2 * r()), h = Y + puja * 0.75; G.frame(q[0], h, q[1], Math.atan2(-(B[1] - A[1]), B[0] - A[0])); G.box(0, 0.6, 0, 0.75, 1.9, 0.55, L.stucco, st, wall.map((v) => v * 0.9)); G.box(0, 1.62, 0, 0.95, 0.14, 0.75, L.teja, tj, ter); }
      return Y + puja;
    }
    const amp = 0.95, sol = r(), [capa, cs] = sol < 0.45 ? [L.tilefloor, RAJOLA] : sol < 0.75 ? [L.concrete, [0.86, 0.80, 0.72]] : sol < 0.88 ? [L.concrete, [1, 1, 1]] : [L.gravel, [0.8, 0.74, 0.66]]; G.quad(P(A, Y), P(B, Y), P(B2, Y), P(A2, Y), capa, TILE[capa], cs); G.frame((A[0] + B[0]) / 2, Y, (A[1] + B[1]) / 2, Math.atan2(-(B[1] - A[1]), B[0] - A[0])); // pretil en las cuatro caras
    G.box(0, amp / 2, -0.12, w, amp, 0.24, L.stucco, st, wall, 'zZ'); G.box(0, amp + 0.05, -0.1, w, 0.1, 0.36, L.concrete, 2.5, CREMA, 'ZYz'); G.box(0, amp / 2, -d + 0.12, w, amp, 0.24, L.stucco, st, wall, 'zZY'); for (const s of [-1, 1]) if (tops[s < 0 ? 0 : 1] < Y + amp) G.box(s * (w / 2 - 0.1), amp / 2, -d / 2, 0.2, amp, d, L.stucco, st, wall, 'xXY');
    if (r() < 0.75) { const x = (r() - 0.5) * (w - 3.4), z = -d * (0.45 + 0.25 * r()), h = 2.3 + r() * 0.5; G.box(x, h / 2, z, 2.9, h, 3.3, L.stucco, st, wall.map((v) => v * (0.9 + r() * 0.16)), 'xXzZ'); G.box(x, h + 0.06, z, 3.2, 0.14, 3.6, r() < 0.5 ? L.teja : L.concrete, 2.4, r() < 0.5 ? [0.8, 0.7, 0.6] : CREMA, 'xXzZY'); if (detall) G.quad([x - 0.4, 0, z + 1.67], [x + 0.4, 0, z + 1.67], [x + 0.4, 2, z + 1.67], [x - 0.4, 2, z + 1.67], L.planks, 1, [0.22, 0.17, 0.12]); }
    return Y + amp;
  }

  /** Casa entre medianeras. A, B: extremos de la fachada, de izquierda a derecha vista de frente; A2, B2: los del fondo. y0: suelo de los bajos; peu: cota mas baja del terreno [frente, fondo]. */
  casa(o) {
    const { A, B, A2, B2, y0, n, wall: h, nivel = 1, tops = [-1e3, -1e3], llavor = Math.floor(this.k.r() * 256), nb } = o, h0 = o.h0 ?? 3.1, fh = o.fh ?? 3.1, r = rng(llavor * 977 + this.n++), wall = Array.isArray(h) ? h : lin(h), Y = y0 + h0 + (n - 1) * fh, cx = (A[0] + B[0] + A2[0] + B2[0]) / 4, cz = (A[1] + B[1] + A2[1] + B2[1]) / 4, G = this.G(cx, cz, nivel);
    const d = Math.hypot((A2[0] + B2[0] - A[0] - B[0]) / 2, (A2[1] + B2[1] - A[1] - B[1]) / 2), w = Math.hypot(B[0] - A[0], B[1] - A[1]), rec = (o.rec ?? 0) / d, q = (p, p2) => [p[0] + (p2[0] - p[0]) * rec, p[1] + (p2[1] - p[1]) * rec], Fa = q(A, A2), Fb = q(B, B2), est = o.est ?? EST.VELLA, bays = nb ?? Math.max(1, Math.round(w / 3.1)), peu = o.peu ?? [y0 - 1, y0 - 1];
    const f = { est, llavor, n, nb: bays }; G.paret(Fa, Fb, y0, y0 + h0, wall, { ...f, v0: 0, v1: 1, ao: [0.78, 0.78, 1, 1] }); if (n > 1) G.paret(Fa, Fb, y0 + h0, Y, wall, { ...f, v0: 1, v1: n });
    if (peu[0] < y0 - 0.02) G.paret(A, B, peu[0], y0, PEDRA, { capa: L.sillar, ao: [0.7, 0.7, 1, 1] });
    if (o.fons !== 0) { const c2 = wall.map((v) => v * 0.94); G.paret(B2, A2, peu[1], y0 + 0.01, PEDRA, { capa: L.sillar }); G.paret(B2, A2, y0, Y, c2, { ...f, est: o.fons ?? EST.DARRERE }); }
    const y2 = Math.min(...peu); if (tops[0] < Y - 0.05) this.mitgera(G, A2, A, Math.max(y2, tops[0]), Y, y0, wall, llavor, n, tops[0] < -100, est); if (tops[1] < Y - 0.05) this.mitgera(G, B, B2, Math.max(y2, tops[1]), Y, y0, wall, (llavor + 77) & 255, n, tops[1] < -100, est);
    const cim = this.sostre(G, { A, B, A2, B2, Y, d, wall, roof: o.roof ?? 'teula', tops, r, detall: o.detall ?? 1 }); const gir = Math.atan2(-(B[1] - A[1]), B[0] - A[0]); this.llista.push({ x: cx, z: cz, w, d, ry: gir, y: Math.min(...peu), top: Y, nivel, front: !!o.front, P: [A, B, B2, A2] });
    return { top: Y, cim, w, d, ry: gir };
  }
  /** Suelo enlosado: tira entre dos filas de puntos [x, y, z] a los lados; v0, v1: metros a traves. */
  solera(esq, dre, v0, v1, col, llarg, est = EST.TERRA) { for (let i = 0; i + 1 < esq.length; i++) { const a = esq[i], b = esq[i + 1], c = dre[i + 1], d = dre[i], G = this.G(a[0], a[2], est ? 0 : 1), z = est + 0.002, u = llarg * i; G.F = [[u, v0, z, 1], [u + llarg, v0, z, 1], [u + llarg, v1, z, 1], [u, v1, z, 1]]; G.j = 0; const alt = (b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0]) < 0; if (alt) G.quad(a, b, c, d, L.concrete, 2.4, col); else { G.F = [G.F[0], G.F[3], G.F[2], G.F[1]]; G.quad(a, d, c, b, L.concrete, 2.4, col); } G.F = null; } }
  /** Medianera a la vista; suelta, lleva alguna ventana. */
  mitgera(G, a, b, y, Y, y0, wall, llavor, n, sola, est) { const c = wall.map((v) => v * 0.95), nb = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3.6)); const mu = MURALS.find((m) => Math.hypot(m.x - (a[0] + b[0]) / 2, m.z - (a[1] + b[1]) / 2) < 4); if (mu) { if (sola) G.paret(a, b, y, y0, PEDRA, { capa: L.sillar }); return this.pintada(G, a, b, sola ? y0 : y, Y, c, mu); }
    if (!sola) return G.paret(a, b, y, Y, c); G.paret(a, b, y, y0, PEDRA, { capa: L.sillar }); G.paret(a, b, y0, Y, c, { est: est === EST.MODERN ? EST.MODERN : llavor % 5 < 3 ? EST.VELLA : EST.DARRERE, llavor, n, nb }); }
  /** Medianera con mural: el recorte de la lamina y, alrededor, el mismo revoco sin costura. */
  pintada(G, a, b, y, Y, c, m) {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1]), W = m.w ?? w, H = m.w ? W * m.r[3] / m.r[2] : Y - y, x0 = (w - W) / 2, y1 = Y - (m.dalt ?? 0), yb = Math.max(y, y1 - H), z = EST.MURAL + 0.002, [X, V, A, B] = m.r.map((v, i) => v / MURAL_PX[i % 2]), p = (u, h) => [a[0] + (b[0] - a[0]) * u / w, h, a[1] + (b[1] - a[1]) * u / w];
    const tros = (u0, u1, v0, v1, F) => { if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return; G.F = F ?? [0, 1, 2, 3].map(() => [0, 0, z, 0]); G.j = 0; G.quad(p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1), L.stucco, st, c, { uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map((q) => q.map((v) => v / st)) }); G.F = null; };
    tros(0, w, y, yb); tros(0, w, y1, Y); tros(0, x0, yb, y1); tros(x0 + W, w, yb, y1); const vb = V + B * (y1 - yb) / H; tros(x0, x0 + W, yb, y1, [[X, vb, z, 1], [X + A, vb, z, 1], [X + A, V, z, 1], [X, V, z, 1]]); m.fet = true;
  }
}
