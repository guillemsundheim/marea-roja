// Puente de la garganta: viaducto de granito en curva, con pilas altas y arcos de medio punto. La nieve se queda en los pretiles y el hielo cuelga de los arcos.
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { at } from './mesher.js';
import { V } from './obra_comu.js';
import { CADENES, CARREU, COIXI, GRANIT, OMBRA, SOLERES, Z, coixi, glac, granit, granitS, groundY, hwAt, mirall } from './obra_nuria_comu.js';

/** cara: del pretil a la calzada; w: medio ancho del tablero fuera de ella. */
const [A, B] = Z.puente, CARA = 1.62, W = 2.16, LLUM = 13.4, PILA = 3.3, PAS = LLUM + PILA, N = Math.floor((B - A - 5) / PAS), S0 = (A + B) / 2 - (N * PAS) / 2, R = LLUM / 2, IMP = -1.7 - R;
const w = (s) => hwAt(s) + W, y0 = (s) => T.sample(s, 0, {}).y, VOU = [CARREU, { layer: L.concrete, tint: [0.80, 0.82, 0.88] }];

export function pont(M) {
  const n3 = (s, side) => { const p = T.sample(s, 0, {}); return V(p.rx * side, 0, p.rz * side); }, NA = MOVIL ? 9 : 16, fons = (s, l) => Math.min(groundY(s, l), groundY(s - 1.6, l), groundY(s + 1.6, l)) - y0(s) - 1.4;
  /** Paño vertical del costado, entre dos s, con cotas sobre la rasante. */
  const pany = (side, sa, sb, la, lb, ta, tb) => { const b = M.bucket(sa), nn = n3((sa + sb) / 2, side), q = [[sa, la], [sb, lb], [sb, tb], [sa, ta]].map(([s, h]) => { const p = at(s, side * w(s), h); return b.v(p, nn, s, p.y, granit(p, h + 0.4)); }); side > 0 ? b.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : b.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); };
  const X0 = 9, prof = (s) => { const k = smoothstep(-X0 - 0.3, -X0 + 5, Math.min(s - A, B - s)), h = 0.14 + 0.92 * k, c = hwAt(s) + CARA, e = w(s); return { c, e, h }; };
  for (const side of [-1, 1]) {
    M.ribbon(A - X0, B + X0, (s) => { const { c, e, h } = prof(s); return mirall(side, [[c, 0.02], [c, h - 0.14], [c - 0.05, h - 0.14], [c - 0.05, h], [e + 0.05, h], [e + 0.05, h - 0.14], [e, h - 0.14], [e, 0.02], [e + 0.22, -0.02], [e + 0.22, -0.24], [e + 0.06, -0.36], [e, -0.36]]); }, ((q) => (side > 0 ? q : q.reverse()))([granitS, CARREU, CARREU, CARREU, CARREU, CARREU, granitS, CARREU, CARREU, CARREU, OMBRA]), { step: 2.5 });
    M.ribbon(A - X0 + 0.5, B + X0 - 0.5, (s) => { const { c, e, h } = prof(s), g = 0.17 + 0.10 * fbm(s / 2.7, side * 4, 2, 241); return mirall(side, coixi(c - 0.03, e + 0.04, h - 0.01, g)); }, COIXI, { step: MOVIL ? 3 : 1.25, smooth: true });
    for (const s of [A - X0, B + X0]) { const { c, e, h } = prof(s), q = [[c, -0.4], [e, -0.4], [e, h], [c, h]]; M.cap(s, side > 0 ? q : q.map(([l, y]) => [-l, y]).reverse(), GRANIT, s < A ? -1 : 1); }
    CADENES.push([A - X0 + 0.6, B + X0 - 0.6, side, (s) => hwAt(s) + CARA - 0.03, -0.3, 1.45, 0.62, 'wall', 3]);
    for (const [u, v] of [[A - X0 + 2, S0], [S0 + N * PAS, B + X0 - 2]]) { const k = Math.max(1, Math.round((v - u) / 2.5)); for (let i = 0; i < k; i++) { const p = lerp(u, v, i / k), q = lerp(u, v, (i + 1) / k); pany(side, p, q, Math.min(-1, fons(p, side * w(p))), Math.min(-1, fons(q, side * w(q))), -0.34, -0.34); } } // estribos macizos
    for (let j = 0; j < N; j++) {
      const c = S0 + (j + 0.5) * PAS, e0 = c - R, e1 = c + R; pany(side, c - PAS / 2, e0, IMP, IMP, -0.34, -0.34); pany(side, e1, c + PAS / 2, IMP, IMP, -0.34, -0.34);
      for (let i = 0; i < NA; i++) { const t0 = (Math.PI * i) / NA, t1 = (Math.PI * (i + 1)) / NA, p = [c - R * Math.cos(t0), IMP + R * Math.sin(t0)], q = [c - R * Math.cos(t1), IMP + R * Math.sin(t1)], R2 = R + 0.74, P = [c - R2 * Math.cos(t0), IMP + R2 * Math.sin(t0)], Q = [c - R2 * Math.cos(t1), IMP + R2 * Math.sin(t1)];
        pany(side, p[0], q[0], p[1], q[1], -0.34, -0.34);
        { const b = M.bucket(p[0]), nn = n3(c, side), m = VOU[i & 1], z = [p, q, Q, P].map(([s, h], k) => b.v(at(s, side * (w(s) + 0.07), h), nn, s, (k > 1 ? 0.74 : 0) + 0.1, m)); side > 0 ? b.idx.push(z[0], z[1], z[2], z[0], z[2], z[3]) : b.idx.push(z[0], z[2], z[1], z[0], z[3], z[2]); }
        if (side > 0) { const a = at(p[0], -w(p[0]) - 0.07, p[1]), b = at(p[0], w(p[0]) + 0.07, p[1]), d = at(q[0], w(q[0]) + 0.07, q[1]), e = at(q[0], -w(q[0]) - 0.07, q[1]), h = 2 * w(c), k = (Math.PI * R) / NA; M.quad(p[0], e, d, b, a, { ...GRANIT, tint: [0.60, 0.66, 0.84] }, [(i + 1) * k, h, (i + 1) * k, 0, i * k, 0, i * k, h]); } }
      if (side) { const G = glac('pont'), k = 6; for (let i = 1; i < k; i++) { const t0 = Math.PI * (0.18 + 0.64 * (i / k)), t1 = Math.PI * (0.18 + 0.64 * ((i + 1) / k)), p = (t) => { const s = c - R * Math.cos(t); return at(s, side * (w(s) - 0.05), IMP + R * Math.sin(t)); }; G.serrell(p(t0), p(t1), 2.2, 1.5, j * 9 + i + side); } }
    }
    { const G = glac('pont'); for (let s = A - 2; s < B + 2; s += 3) G.serrell(at(s, side * (w(s) + 0.18), -0.22), at(s + 3, side * (w(s + 3) + 0.18), -0.22), 2.2, 0.85, s + side); }
  }
  // pilas en talud, con impostas y plintos
  for (let j = 0; j <= N; j++) {
    const s = S0 + j * PAS, c = T.sample(s, 0, {}), g = Math.min(...[-w(s), 0, w(s)].flatMap((l) => [s - 2, s, s + 2].map((q) => groundY(q, l)))) - c.y - 1.5;
    if (g > IMP - 0.4) { for (const side of [-1, 1]) pany(side, s - PILA / 2, s + PILA / 2, Math.min(g, IMP), Math.min(g, IMP), IMP, IMP); continue; }
    const X = (ds, l, h) => { const p = at(s, l, 0); return V(p.x + c.tx * ds, c.y + h, p.z + c.tz * ds); }, anell = (h, k) => { const d = PILA / 2 + k, l = w(s) + k; return [X(-d, -l, h), X(d, -l, h), X(d, l, h), X(-d, l, h)]; }, tram = (h0, h1, k0, k1, m) => { const a = anell(h0, k0), b = anell(h1, k1); for (let i = 0; i < 4; i++) { const q = (i + 1) % 4, u = i & 1 ? 2 * w(s) : PILA, f = typeof m === 'function' ? m(a[i], h0) : m; M.quad(s, a[q], a[i], b[i], b[q], f, [u, a[q].y, 0, a[i].y, 0, b[i].y, u, b[q].y]); } };
    const k = (h) => 0.028 * (IMP - h); tram(IMP - 0.45, IMP + 0.05, 0.2, 0.2, CARREU); { const a = anell(IMP - 0.45, 0.2), b = anell(IMP + 0.05, 0.2); M.quad(s, a[0], a[1], a[2], a[3], OMBRA); M.quad(s, b[3], b[2], b[1], b[0], CARREU); }
    let h = IMP - 0.45; while (h > g) { const q = Math.max(g, h - 9); tram(q, h, k(q), k(h), granit); if (q > g + 3) { tram(q, q + 0.35, k(q) + 0.14, k(q) + 0.12, CARREU); const t = anell(q + 0.35, k(q) + 0.12), u = anell(q + 0.35, k(q + 0.35)); for (let i = 0; i < 4; i++) { const v = (i + 1) % 4; M.quad(s, t[v], t[i], u[i], u[v], CARREU); } } h = q; }
  }
  // losa de seguridad bajo el tablero, en cajas: la malla de la calzada sola se atraviesa de un golpe
  const n = Math.ceil((B - A + 4) / 7); for (let i = 0; i < n; i++) { const s = lerp(A - 2, B + 2, i / n), q = lerp(A - 2, B + 2, (i + 1) / n), e = []; for (const [t, l] of [[s, -8.8], [s, 8.8], [q, 8.8], [q, -8.8]]) { const p = at(t, l, 0); for (const h of [-0.10, -1.4]) e.push(p.x, p.y + h, p.z); } SOLERES.push(e); }
}
