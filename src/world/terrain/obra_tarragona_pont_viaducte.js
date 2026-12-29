// Viaducto de piedra por el que la bajada salta la via: arcos rebajados, impostas, canecillos y pretil macizo con dados donde van las farolas.
// Las cotas de los arcos son absolutas (la calzada baja un 7 %), asi las hiladas y las impostas quedan a nivel. El arco grande es el del tren.
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { at } from './mesher.js';
import { V } from './obra_comu.js';
import { CAR, HF, JUNTS } from './obra_roma.js';
import { CADENES, SOLERES, Z, groundY, hwAt, mirall } from './obra_nuria_comu.js';

/** Por la derecha el pretil arranca antes (XD), clavado en el muro de contencion: por fuera de la curva no queda ningun hueco donde colarse.
 *  cara: del borde de la calzada a la del pretil; W: medio ancho del tablero fuera de ella; EST: ancho de pila. */
const [A, B] = Z.puente, CARA = 1.62, W = 2.16, EST = 2.3, X0 = 9, XD = 17.6, w = (s) => hwAt(s) + W, y0 = (s) => T.sample(s, 0, {}).y;
/** Cota de la panza de la cornisa en cada costado: la calzada lleva peralte y los dos lados no estan a la misma altura. */
const dalt = (s, side) => at(s, side * w(s), -0.34).y, h1 = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
/** Arcos [centro, media luz, flecha, exponente: 2, elipse; mas, mas cuadrado: el del tren, para librar 5 m sobre el carril en todo el ancho]: uno antes de la via, el de la via y los que se van enterrando hacia el paseo. */
export const ARCS = [[3152.7, 4.4, 2.7, 2], [3167.2, 7.8, 4.1, 2.4], [3181.7, 4.4, 3.0, 2], [3192.8, 4.4, 3.0, 2], [3203.9, 4.4, 2.7, 2], [3215.0, 4.4, 2.3, 2]].map(([c, r, f, e], i) => ({ c, r, f, e, a: c - r, b: c + r, R: i === 1 ? 0.52 : 0.62, y: Math.min(dalt(c, -1), dalt(c, 1)) - (i === 1 ? 0.36 : 0.60) - f }));
/** Donde cae un dado del pretil (y su farola): el eje de cada pila y los dos estribos. */
export const DAUS = [3131, 3141.5, ...ARCS.map((q) => q.a - EST / 2), ARCS.at(-1).b + EST / 2, 3231, 3242];

const SILLAR = [1.02, 0.97, 0.88], M0 = [1.00, 0.91, 0.78];
const pedra = (p, h = -3) => { const n = fbm((p.x + p.z) / 11, p.y / 6, 3, 181), q = fbm((p.x - p.z) / 27, p.y / 15, 2, 182), k = (1 + 0.30 * n) * (1 - 0.30 * smoothstep(-2.2, -0.4, h)); return { layer: L.masonry, tint: [M0[0] * k * (1 + 0.07 * q), M0[1] * k, M0[2] * k * (1 - 0.07 * q)] }; };
const sill = (f = 1) => ({ ...CAR, tint: SILLAR.map((c) => c * f) }), VOU = [sill(1.02), sill(0.88)], OMBRA = { layer: L.masonry, tint: [0.50, 0.46, 0.40] }, INTR = (k) => ({ layer: L.masonry, tint: [0.74 * k, 0.68 * k, 0.60 * k] });

export function viaducte(M) {
  const n3 = (s, side) => { const p = T.sample(s, 0, {}); return V(p.rx * side, 0, p.rz * side); }, NA = MOVIL ? 8 : 14, P = (s, l, y) => { const p = at(s, l, 0); p.y = y; return p; }, k = CAR.k;
  /** Paño del costado entre dos s, con cotas absolutas; sobre: lo que sobresale. */
  const pany = (side, sa, sb, ya, yb, ta, tb, mat = pedra, sobre = 0) => { const b = M.bucket(sa), N = n3((sa + sb) / 2, side), q = [[sa, ya], [sb, yb], [sb, tb ?? dalt(sb, side)], [sa, ta ?? dalt(sa, side)]].map(([s, y]) => { const p = P(s, side * (w(s) + sobre), y), m = typeof mat === 'function' ? mat(p, y - y0(s)) : mat, e = m.layer === CAR.layer ? k : 1; return b.v(p, N, s * e, y * e, m); }); side > 0 ? b.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : b.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); };
  const fons = (s, l) => Math.min(groundY(s, l), groundY(s - 1.6, l), groundY(s + 1.6, l)) - 1.2;
  const prof = (s, side) => { const q = smoothstep(-X0 - 0.3, -X0 + 5, side > 0 ? B - s : Math.min(s - A, B - s)), h = 0.12 + 0.86 * q, c = cara(s, side); return { c, e: c + W - CARA, h }; };
  for (const side of [-1, 1]) {
    const A0 = A - (side > 0 ? XD : X0);
    // pretil: zocalo, paño y albardilla; por fuera, cornisa sobre canecillos
    M.ribbon(A0, B + X0, (s) => { const { c, e, h } = prof(s, side); return mirall(side, [[c - 0.07, 0.02], [c - 0.07, Math.min(h, 0.24)], [c, Math.min(h, 0.30)], [c, h - 0.14], [c - 0.06, h - 0.14], [c - 0.06, h - 0.02], [c + 0.05, h + 0.03], [e - 0.05, h + 0.03], [e + 0.06, h - 0.02], [e + 0.06, h - 0.14], [e, h - 0.14], [e, 0.04], [e + 0.24, 0.0], [e + 0.24, -0.20], [e + 0.08, -0.34], [e, -0.34]]); }, ((q) => (side > 0 ? q : q.reverse()))([sill(0.86), sill(0.9), sill(0.96), sill(0.8), sill(1.06), sill(1.08), sill(1.02), sill(1.08), sill(1.06), sill(0.8), sill(0.94), sill(1.0), sill(1.02), sill(0.62), OMBRA]), { step: 2.5 });
    for (const s of [A0, B + X0]) { const { c, e, h } = prof(s, side), q = [[c - 0.07, -0.4], [e, -0.4], [e, h + 0.02], [c - 0.07, h + 0.02]]; M.cap(s, side > 0 ? q : q.map(([l, y]) => [-l, y]).reverse(), sill(0.95), s < A ? -1 : 1); }
    CADENES.push([A0 + 0.6, B + X0 - 0.6, side, (s) => cara(s, side) - 0.08, -0.3, 1.9, 0.66, 'wall', 3]);
    if (!MOVIL) for (let s = A - 2; s < B + 2; s += 1.12) { if (groundY(s, side * (w(s) + 0.4)) > y0(s) - 0.6) continue; M.box(s, side * (w(s) + 0.09), -0.44, [0.34, 0.20, 0.24], sill(0.78)); }
    // estribos macizos
    for (const [u, v] of [[A - X0 + 2, ARCS[0].a - EST], [ARCS.at(-1).b + EST, B + X0 - 2]]) { const m = Math.max(1, Math.round((v - u) / 2.5)); for (let i = 0; i < m; i++) { const p = lerp(u, v, i / m), q = lerp(u, v, (i + 1) / m); pany(side, p, q, Math.min(y0(p) - 1, fons(p, side * w(p))), Math.min(y0(q) - 1, fons(q, side * w(q)))); } }
  }
  // macizo de cada pila, de cara a cara, entre las jambas de dos arcos
  for (let j = 0; j <= ARCS.length; j++) for (const side of [-1, 1]) { const u = j ? ARCS[j - 1].b : ARCS[0].a - EST, v = j < ARCS.length ? ARCS[j].a : u + EST; pany(side, u, v, fons(u, side * w(u)), fons(v, side * w(v))); }
  // arcos
  for (const { c, r, f, e: ex, a, b: fi, y, R } of ARCS) {
    const X = (t, q = 0) => { const cs = -Math.cos(t), sn = Math.sin(t), p = 2 / ex, a = Math.sign(cs) * Math.abs(cs) ** p, b = Math.max(0, sn) ** p, nx = Math.sign(a) * Math.abs(a) ** (ex - 1) / r, ny = b ** (ex - 1) / f, l = Math.hypot(nx, ny); return [c + r * a + (q * nx) / l, y + f * b + (q * ny) / l]; }; let u = 0;
    for (let i = 0; i < NA; i++) {
      const t0 = (Math.PI * i) / NA, t1 = (Math.PI * (i + 1)) / NA, p = X(t0), q = X(t1), P1 = X(t0, R), Q1 = X(t1, R), ll = Math.hypot(q[0] - p[0], q[1] - p[1]), gr = i === (NA >> 1) || i === (NA >> 1) - 1;
      for (const side of [-1, 1]) {
        pany(side, p[0], q[0], p[1], q[1]);
        const b = M.bucket(p[0]), N = n3(c, side), m = VOU[i & 1], so = gr ? 0.14 : 0.07 + 0.03 * h1(i + c), fi6 = Math.floor(h1(i * 3.7 + c) * 6), j0 = Math.floor(h1(i * 1.9 + c) * 2), u0 = JUNTS[fi6][j0], u1 = JUNTS[fi6][j0 + 1], z = [[p, u0, 0], [q, u0, 1], [Q1, u1, 1], [P1, u1, 0]].map(([[s, h], uu, v]) => b.v(P(s, side * (w(s) + so), h), N, uu * k, (fi6 + v) * HF * k, m)); side > 0 ? b.idx.push(z[0], z[1], z[2], z[0], z[2], z[3]) : b.idx.push(z[0], z[2], z[1], z[0], z[3], z[2]);
      }
      { const o = 0.08, A0 = P(p[0], -w(p[0]) - o, p[1]), B0 = P(p[0], w(p[0]) + o, p[1]), D0 = P(q[0], w(q[0]) + o, q[1]), E0 = P(q[0], -w(q[0]) - o, q[1]), h = 2 * w(c); M.quad(p[0], E0, D0, B0, A0, INTR(1 - 0.25 * Math.sin((t0 + t1) / 2)), [u + ll, h, u + ll, 0, u, 0, u, h]); } u += ll;
    }
    // jambas bajo los arranques, con la imposta corrida que da la vuelta
    for (const [s, d] of [[a, 1], [fi, -1]]) {
      const g = Math.min(fons(s, -w(s)), fons(s, 0), fons(s, w(s))), p = T.sample(s, 0, {}), N = V(p.tx * d, 0, p.tz * d); if (g < y) { const q = [P(s, -w(s), g), P(s, w(s), g), P(s, w(s), y), P(s, -w(s), y)], b = M.bucket(s), id = q.map((v, i) => b.v(v, N, i === 1 || i === 2 ? 2 * w(s) : 0, v.y, INTR(1.25 - 0.3 * (i < 2 ? 1 : 0)))); d > 0 ? b.idx.push(id[0], id[1], id[2], id[0], id[2], id[3]) : b.idx.push(id[0], id[2], id[1], id[0], id[3], id[2]); }
      const C = []; for (const v of [y - 0.34, y]) for (const [e, l] of [[-0.06, -1], [0.14, -1], [0.14, 1], [-0.06, 1]]) { const h = P(s, l * (w(s) + 0.13), v); C.push(V(h.x + p.tx * d * e, v, h.z + p.tz * d * e)); } M.hexa(s, d > 0 ? C : [C[1], C[0], C[3], C[2], C[5], C[4], C[7], C[6]], sill(0.96));
    }
  }
  // pilas y dados: pilastra que sube del suelo al pretil, y encima el dado de la farola
  for (const s of DAUS) for (const side of [-1, 1]) {
    const m = 0.95, a = s - m, b = s + m, pila = ARCS.some((q) => Math.abs(q.a - EST / 2 - s) < 0.1 || Math.abs(q.b + EST / 2 - s) < 0.1);
    if (pila) { const g = Math.min(fons(a, side * (w(a) + 0.3)), fons(b, side * (w(b) + 0.3))); if (g < y0(s) - 1.4) { const e = 0.22; pany(side, a, b, g, g, null, null, sill(0.98), e);
      for (const [q, d] of [[a, -1], [b, 1]]) { const p = T.sample(q, 0, {}), N = V(p.tx * d, 0, p.tz * d), B1 = M.bucket(q), v = [[0, g], [e, g], [e, dalt(q, side)], [0, dalt(q, side)]].map(([o, y]) => B1.v(P(q, side * (w(q) + o), y), N, o * k, y * k, sill(0.86))); (d > 0) === (side > 0) ? B1.idx.push(v[0], v[2], v[1], v[0], v[3], v[2]) : B1.idx.push(v[0], v[1], v[2], v[0], v[2], v[3]); } } }
    const l = side * (hwAt(s) + (CARA + W) / 2); M.box(s, l, 0.62, [1.15, 0.72, 1.24], sill(0.98)); M.box(s, l, 1.29, [1.32, 0.90, 0.13], sill(1.08)); M.box(s, l, 1.40, [0.9, 0.6, 0.10], sill(1.02));
  }
  // losa de seguridad bajo el tablero, en cajas: la malla de la calzada sola se atraviesa de un golpe
  const n = Math.ceil((B - A + 4) / 7); for (let i = 0; i < n; i++) { const s = lerp(A - 2, B + 2, i / n), q = lerp(A - 2, B + 2, (i + 1) / n), e = []; for (const [t, l] of [[s, -9], [s, 9], [q, 9], [q, -9]]) { const p = at(t, l, 0); for (const h of [-0.10, -1.0]) e.push(p.x, p.y + h, p.z); } SOLERES.push(e); }
}
/** Cara del pretil: sobre el viaducto, al borde de la acera; en las puntas se abre hasta el muro de la bajada y la acera del paseo. */
const cara = (s, side = -1) => hwAt(s) + CARA + (side > 0 ? 1.95 * smoothstep(A - 2, A - XD + 0.5, s) : 1.55 * smoothstep(A - 1, A - X0 + 0.5, s)) + 1.35 * smoothstep(B + 1, B + X0 - 0.5, s);
