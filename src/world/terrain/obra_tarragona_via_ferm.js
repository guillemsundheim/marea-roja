// Via del tren de la costa: balasto, muro de arcos hacia la playa, puente de hierro sobre la calzada y boca del tunel. Los carriles, los
// postes y el tren son modelos (props/mapas/tarragona_via.js); el puente sobre el atajo de la arena es del anfiteatro.
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { at } from './mesher.js';
import { V, cinta, sAt } from './obra_comu.js';
import { CAR } from './obra_roma.js';
import { CADENES, MURS, O, SOLERES, groundY, ground, hwAt, mirall, xoc } from './obra_nuria_comu.js';

/** Punto de la via: l m desde poniente, o a la derecha de la marcha (el mar), h sobre la cabeza del carril. */
export const viaP = (l, o, h) => { const v = O.viaAt(l); return V(v.x - v.tz * o, v.y + h, v.z + v.tx * o); };
const BOCA = O.viaBoca, { cim, mur } = O.BALAST, { x0, x1 } = mur, FI = BOCA + 9;
const lDe = (x) => { let a = 0, b = O.viaL.at?.(-1) ?? O.viaL; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; O.viaAt(m).x < x ? (a = m) : (b = m); } return (a + b) / 2; };
const k = CAR.k, sill = (f = 1) => ({ ...CAR, tint: [1.04 * f, 0.97 * f, 0.86 * f] }), BAL = { layer: L.concrete, tint: [0.74, 0.66, 0.57] }, FER = (f = 1) => ({ layer: L.galva, tint: [0.23 * f, 0.30 * f, 0.29 * f] }), FOSC = { layer: L.concrete, tint: [0.012, 0.012, 0.014] };
const pedra = (p, f = 1) => { const n = fbm((p.x + p.z) / 12, p.y / 5, 3, 191), q = fbm((p.x - p.z) / 29, p.y / 13, 2, 192), r = f * (1 + 0.30 * n); return { layer: L.masonry, tint: [0.98 * r * (1 + 0.06 * q), 0.90 * r, 0.77 * r * (1 - 0.06 * q)] }; };
/** Tramo [l0, l1] sobre el atajo de la arena: alli no hay muro. */
const ATALL = (() => { let a = null, b = null; for (let l = lDe(0); l < lDe(70); l += 0.5) { const v = O.viaAt(l), d = O.drecera(v.x, v.z); if (d && d.d < 0.4) { a ??= l; b = l; } } return [a, b]; })();
/** Tramos [l0, l1] en los que la via va sobre un tablero y la caja del balasto se estrecha. */
const PONT = (() => { const e = (l, o) => { const p = viaP(l, o, 0), q = T.project(p.x, p.z, {}); return Math.abs(q.lat) - q.hw; }, c = sAt(298, 75), lc = lDe(298); void c; const r = {}; for (const o of [-2.35, 0, 2.35]) { let a = lc, b = lc; while (e(a, o) < 3.4) a -= 0.25; while (e(b, o) < 3.4) b += 0.25; r[o] = [a, b]; } return r; })();
/** Corte de la arcada del terraplen: el mismo atajo, medido en la cara de la arcada, que queda 5 m mar adentro y el atajo cruza en diagonal. */
const ATALL_MUR = (() => { let a = null, b = null; for (let l = lDe(0); l < lDe(70); l += 0.5) { const v = O.viaAt(l); if ([4.4, 5.7].some((o) => (O.drecera(v.x - v.tz * o, v.z + v.tx * o)?.d ?? 9) < 0.4)) { a ??= l; b = l; } } return [a, b]; })();
export const estret = (l) => (l > PONT[2.35][0] - 1.5 && l < PONT[-2.35][1] + 1.5) || (l > ATALL[0] - 1 && l < ATALL[1] + 1);

export function via(M) { balast(M); mursPlatja(M); pontFerro(M); boca(M); }
function balast(M) {
  const talls = [0, PONT[2.35][0] - 1.5, PONT[-2.35][1] + 1.5, ATALL[0] - 1, ATALL[1] + 1, FI].sort((a, b) => a - b);
  for (let i = 0; i < talls.length - 1; i++) {
    const [a, b] = [talls[i], talls[i + 1]], e = estret((a + b) / 2), n = Math.max(1, Math.round((b - a) / (MOVIL ? 10 : 5))), P = Array.from({ length: n + 1 }, (_, j) => { const v = O.viaAt(lerp(a, b, j / n)); return [v.x, v.y, v.z]; });
    const F = e ? [[-2.05, cim + 0.02], [-1.7, cim + 0.06], [1.7, cim + 0.06], [2.05, cim + 0.02]] : [[-3.9, -0.72], [-3.0, -0.48], [-1.9, -0.23], [1.9, -0.23], [3.0, -0.48], [3.9, -0.72]]; cinta(M, P, F, Array(F.length - 1).fill(BAL));
  }
}

// ---------------------------------------------------------------- muro de arcos
const FACE = 5.5, REC = 4.92, BAY = 4.2, MIG = 1.6, ALT = 0.36; // cara, fondo del nicho, modulo, media luz, cota del pretil
function mursPlatja(M) {
  const trams = [[lDe(x0), ATALL_MUR[0]], [ATALL_MUR[1], lDe(x1) + 0.1]], NA = MOVIL ? 5 : 8, G = (l, o) => { const p = viaP(l, o, 0); return ground(p.x, p.z) - p.y; };
  for (const [l0, l1] of trams) {
    const n = Math.round((l1 - l0) / BAY), w = (l1 - l0) / n, P = Array.from({ length: n + 1 }, (_, i) => { const v = O.viaAt(l0 + w * i); return [v.x, v.y, v.z]; });
    // pretil y cornisa
    cinta(M, P, [[3.75, cim - 0.1], [4.95, cim - 0.02], [4.95, ALT - 0.1], [4.9, ALT - 0.1], [4.9, ALT], [FACE + 0.06, ALT], [FACE + 0.06, ALT - 0.12], [FACE, ALT - 0.12], [FACE, -0.42], [FACE + 0.17, -0.46], [FACE + 0.17, -0.66], [FACE + 0.03, -0.78], [FACE, -0.78]], [BAL, sill(0.8), sill(0.8), sill(1.05), sill(1.06), sill(1.02), sill(0.7), sill(0.95), sill(1.0), sill(1.0), sill(0.6), sill(0.5)]);
    xoc(P.map((_, i) => { const p = viaP(l0 + w * i, 5.0, 0); return [p.x, p.y, p.z]; }), 1.05, Math.max(3, ...P.map((_, i) => -G(l0 + w * i, 6))) + 0.6, ALT + 0.2);
    for (let i = 0; i < n; i++) {
      const c = l0 + w * (i + 0.5), a = c - w / 2, b = c + w / 2, s = sAt(...((p) => [p.x, p.z])(viaP(c, FACE, 0))), B = M.bucket(s), v = O.viaAt(c), N = V(-v.tz, 0, v.tx), g = Math.min(G(a, 6), G(c, 6), G(b, 6)) - 0.6, sc = -0.78, H = sc - g - 0.6;
      const pla = (q, nn, m) => { const id = q.map(([l, o, h, u, y]) => { const p = viaP(l, o, h), t = typeof m === 'function' ? m(p, h) : m, e = t.layer === CAR.layer ? k : 1; return B.v(p, nn, (u ?? l) * e, (y ?? p.y) * e, t); }); B.idx.push(id[0], id[1], id[2], id[0], id[2], id[3]); };
      const paret = (p, h) => pedra(p, 1 - 0.22 * smoothstep(-2, -0.8, h) - 0.16 * smoothstep(g + 1.8, g + 0.6, h)), fr = (la, lb, ya, yb, m = paret, o = FACE) => pla([[la, o, ya], [lb, o, yb], [lb, o, sc], [la, o, sc]], N, m);
      if (H < 2.3) { fr(a, b, g, g); continue; }
      const r = MIG, ys = sc - 0.75 - r * 0.92, f = r * 0.92, X = (t, q = 0) => [c - (r + q) * Math.cos(t), ys + (f + q) * Math.sin(t)]; fr(a, c - r, g, g); fr(c + r, b, g, g);
      for (let j = 0; j < NA; j++) {
        const t0 = (Math.PI * j) / NA, t1 = (Math.PI * (j + 1)) / NA, p = X(t0), q = X(t1), P1 = X(t0, 0.42), Q1 = X(t1, 0.42), tm = (t0 + t1) / 2; fr(p[0], q[0], p[1], q[1]);
        pla([[p[0], FACE + 0.05, p[1], 0.3, j * 0.6], [q[0], FACE + 0.05, q[1], 0.3, j * 0.6 + 0.5], [Q1[0], FACE + 0.05, Q1[1], 0.72, j * 0.6 + 0.5], [P1[0], FACE + 0.05, P1[1], 0.72, j * 0.6]], N, sill(j & 1 ? 0.88 : 1.0));
        const nn = V(v.tx * Math.cos(tm), -Math.sin(tm), v.tz * Math.cos(tm)); pla([[p[0], REC, p[1], 0, p[0]], [q[0], REC, q[1], 0, q[0]], [q[0], FACE + 0.05, q[1], 0.6, q[0]], [p[0], FACE + 0.05, p[1], 0.6, p[0]]], nn, sill(0.52));
      }
      for (const d of [-1, 1]) { const l = c + d * r, q = [[l, REC, g, 0], [l, FACE, g, 0.6], [l, FACE, ys, 0.6], [l, REC, ys, 0]]; if (d > 0) q.reverse(); pla(q, V(-v.tx * d, 0, -v.tz * d), (p, h) => pedra(p, 0.62)); }
      const porta = H > 3.0 && h1(i * 3.1 + l0) < 0.42, col = PORTES[Math.floor(h1(i * 7.7 + l0) * PORTES.length)], fons = (p, h) => pedra(p, porta ? 0.42 : 0.50 + 0.16 * smoothstep(0, -3, h - ys)); pla([[c - r, REC, g], [c + r, REC, g], [c + r, REC, sc - 0.6], [c - r, REC, sc - 0.6]], N, fons);
      if (porta) { const y = g + 0.6; for (const d of [-1, 1]) pla([[c + (d < 0 ? -1.15 : 0.02), REC + 0.05, y - 0.3], [c + (d < 0 ? -0.02 : 1.15), REC + 0.05, y - 0.3], [c + (d < 0 ? -0.02 : 1.15), REC + 0.05, y + 2.25], [c + (d < 0 ? -1.15 : 0.02), REC + 0.05, y + 2.25]], N, { layer: L.paving, tint: col }); pla([[c - 1.32, REC + 0.08, y + 2.25], [c + 1.32, REC + 0.08, y + 2.25], [c + 1.32, REC + 0.08, y + 2.5], [c - 1.32, REC + 0.08, y + 2.5]], N, sill(0.8)); }
    }
    for (const [l, d] of [[l0, -1], [l1, 1]]) { const s = sAt(...((p) => [p.x, p.z])(viaP(l, FACE, 0))), v = O.viaAt(l), N = V(v.tx * d, 0, v.tz * d), B = M.bucket(s), g = Math.min(G(l, 6), G(l + d * 1.5, 5)) - 0.8, q = [[3.2, g], [FACE, g], [FACE, ALT - 0.1], [4.95, ALT - 0.1], [4.95, cim], [3.2, cim]].map(([o, h]) => { const p = viaP(l, o, h); return B.v(p, N, o, p.y, pedra(p, 0.95)); }); for (let j = 1; j < 5; j++) d > 0 ? B.idx.push(q[0], q[j + 1], q[j]) : B.idx.push(q[0], q[j], q[j + 1]); }
  }
}
const PORTES = [[0.10, 0.22, 0.34], [0.13, 0.27, 0.20], [0.34, 0.11, 0.08], [0.30, 0.22, 0.13], [0.16, 0.30, 0.36]], h1 = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// ---------------------------------------------------------------- puente de hierro sobre la calzada
function pontFerro(M) {
  const s0 = sAt(298, 75), cos = (l0, l1, o0, o1, h0, h1, m) => { const c = []; for (const h of [h0, h1]) for (const [l, o] of [[l0, o0], [l1, o0], [l1, o1], [l0, o1]]) c.push(viaP(l, o, h)); M.hexa(s0, c, m); };
  const HB = -1.02, HT = 1.22, V1 = 1.5;
  for (const o of [-2.35, 2.35]) {
    const a = PONT[o][0] - V1, b = PONT[o][1] + V1, n = Math.round((b - a) / 1.75), w = (b - a) / n; // jacena de palastro: alma, dos alas y montantes roblonados
    for (let i = 0; i < n; i++) { const p = a + w * i, q = p + w; cos(p, q, o - 0.03, o + 0.03, HB, HT, FER(1)); cos(p, q, o - 0.24, o + 0.24, HT, HT + 0.07, FER(1.15)); cos(p, q, o - 0.24, o + 0.24, HB - 0.07, HB, FER(0.9)); }
    for (let i = 0; i <= n; i++) cos(a + w * i - 0.05, a + w * i + 0.05, o - 0.19, o + 0.19, HB, HT, FER(1.1));
  }
  const a = PONT[2.35][0], b = PONT[-2.35][1], n = Math.round((b - a) / 1.75); for (let i = 0; i <= n; i++) { const l = lerp(a, b, i / n), dins = (o) => l > PONT[o][0] - V1 && l < PONT[o][1] + V1; if (dins(2.35) && dins(-2.35)) cos(l - 0.12, l + 0.12, -2.33, 2.33, HB + 0.06, HB + 0.50, FER(0.7)); }
  // chapa del tablero, con los extremos al sesgo de los estribos: recta asomaria una esquina sobre el talud
  for (let i = 0, m = 10; i < m; i++) { const l = (o, t) => lerp(PONT[o][0] - 1.4, PONT[o][1] + 1.4, t), c = []; for (const h of [-0.5, -0.2]) for (const [t, o] of [[i / m, -2.35], [(i + 1) / m, -2.35], [(i + 1) / m, 2.35], [i / m, 2.35]]) c.push(viaP(l(o, t), Math.sign(o) * 2.3, h)); M.hexa(s0, c, FER(0.65)); }
  // estribos: siguen el muro de la calzada, un palmo por delante, y suben hasta el apoyo; detras, el murete que aguanta el balasto
  for (const side of [-1, 1]) {
    const e = 3.4, c = side < 0 ? 0 : 1, sa = sDe(PONT[side < 0 ? 2.35 : 2.35][c] + 0, 5.6 * 1), sb = sDe(PONT[-2.35][c], -5), [p, q] = [Math.min(sa, sb), Math.max(sa, sb)], top = (s) => { const v = at(s, side * (hwAt(s) + e), 0), y = v.y; return O.viaAt(O.via(v.x, v.z).l).y + HB - 0.1 - y; };
    M.ribbon(p, q, (s) => { const f = hwAt(s) + e - 0.14, t = top(s); return mirall(side, [[f, -0.6], [f, t - 0.5], [f - 0.12, t - 0.46], [f - 0.12, t], [f + 1.3, t], [f + 1.3, t + 0.68], [f + 1.7, t + 0.68]]); }, ((m) => (side > 0 ? m : m.reverse()))([(s) => ({ layer: L.masonry, tint: [0.93, 0.86, 0.74] }), sill(0.7), sill(1.0), sill(1.02), sill(0.9), sill(1.0)]), { step: 1.6 });
    for (const [s, d] of [[p, -1], [q, 1]]) { const f = hwAt(s) + e - 0.14, t = top(s), z = [[f, -0.6], [f + 1.7, -0.6], [f + 1.7, t + 0.68], [f + 1.3, t + 0.68], [f + 1.3, t], [f, t]]; M.cap(s, side > 0 ? z : z.map(([l, y]) => [-l, y]).reverse(), { layer: L.masonry, tint: [0.9, 0.83, 0.71] }, d); }
    CADENES.push([p, q, side, (s) => hwAt(s) + e - 0.16, -0.3, 4, 0.8, 'wall', 3]);
  }
  // tablero macizo: ni el tren ni un coche subido a la via caen a la calzada
  const m = 5; for (let i = 0; i < m; i++) { const u = lerp(a - 3, b + 3, i / m), v = lerp(a - 3, b + 3, (i + 1) / m), q = []; for (const [l, o] of [[u, -2.5], [u, 2.5], [v, 2.5], [v, -2.5]]) for (const h of [cim + 0.10, HB]) { const p = viaP(l, o, h); q.push(p.x, p.y, p.z); } SOLERES.push(q); }
  for (const o of [-2.35, 2.35]) { const A = viaP(PONT[o][0] - V1, o, 0), Z = viaP(PONT[o][1] + V1, o, 0); xoc([[A.x, A.y, A.z], [Z.x, Z.y, Z.z]], 0.4, -HB, HT); }
}
/** s de la calzada que cae en (l, o) de la via. */
const sDe = (l, o) => { const p = viaP(l, o, 0); return T.project(p.x, p.z, {}).s; };

// ---------------------------------------------------------------- boca del tunel
function boca(M) {
  const w = 2.45, ys = 2.95, top = 5.75, n = MOVIL ? 8 : 14, L0 = BOCA - 2.9, L1 = BOCA - 0.7, HW = 6.6, HT = 7.5, s0 = sAt(...O.BOCA_TREN), B = M.bucket(s0), v = O.viaAt(BOCA), N = V(-v.tx, 0, -v.tz), arc = [[w, -0.6], [w, ys]];
  for (let i = 1; i < n; i++) { const t = (Math.PI * i) / n; arc.push([w * Math.cos(t), ys + (top - ys) * Math.sin(t)]); } arc.push([-w, ys], [-w, -0.6]);
  const pla = (q, nn, m, uv) => { const id = q.map(([l, o, h], i) => { const p = viaP(l, o, h), t = typeof m === 'function' ? m(p, h) : m, e = t.layer === CAR.layer ? k : 1; return B.v(p, nn, (uv ? uv[i][0] : o) * e, (uv ? uv[i][1] : p.y) * e, t); }); B.idx.push(id[0], id[1], id[2], id[0], id[2], id[3]); }; // antihorario visto desde donde mira nn
  const ex = arc.map(([o, h]) => { if (h <= ys) return [o + Math.sign(o) * 0.75, h]; const c = (h - ys) / (top - ys) * w, r = Math.hypot(o, c); return [o * (1 + 0.75 / r), ys + (h - ys) * (1 + 0.75 / r)]; }), fr = (p, h) => pedra(p, 1 - 0.25 * smoothstep(5.6, 7.3, h) - 0.45 * smoothstep(3.4, 0.2, Math.abs(O.via(p.x, p.z).d)) * smoothstep(5.8, 6.4, h)); // hollin sobre la clave
  for (let i = 0; i < arc.length - 1; i++) {
    const [a, b, c, d] = [arc[i], arc[i + 1], ex[i + 1], ex[i]]; pla([[L0 - 0.12, a[0], a[1]], [L0 - 0.12, d[0], d[1]], [L0 - 0.12, c[0], c[1]], [L0 - 0.12, b[0], b[1]]], N, sill(i & 1 ? 0.86 : 1.0), [[0.2, 0.05], [0.95, 0.05], [0.95, 0.6], [0.2, 0.6]]);
    if (i === 0 || i === arc.length - 2) { const sg = Math.sign(a[0]), q = [[L0, sg * HW, -0.8], [L0, sg * HW, ys], [L0, sg * (w + 0.6), ys], [L0, sg * (w + 0.6), -0.8]]; if (sg < 0) q.reverse(); pla(q, N, fr); }
    else pla([[L0, d[0], d[1]], [L0, d[0], HT], [L0, c[0], HT], [L0, c[0], c[1]]], N, fr);
  }
  for (const sg of [1, -1]) { const q = [[L0, sg * HW, ys], [L0, sg * HW, HT], [L0, sg * (w + 0.75), HT], [L0, sg * (w + 0.75), ys]]; if (sg < 0) q.reverse(); pla(q, N, fr); } // enjutas de los lados
  const cos = (l0, l1, o0, o1, h0, h1, m) => { const c = []; for (const h of [h0, h1]) for (const [l, o] of [[l0, o0], [l1, o0], [l1, o1], [l0, o1]]) c.push(viaP(l, o, h)); M.hexa(s0, c, m); };
  cos(L0 - 0.3, L1 + 0.5, -HW - 0.2, HW + 0.2, HT, HT + 0.34, sill(1.04)); cos(L0 - 0.14, L0, -HW, HW, HT - 0.34, HT, sill(0.88)); cos(L0 - 0.34, L0, -0.36, 0.36, top - 0.05, top + 1.05, sill(1.05)); // albardilla, imposta y clave
  for (const sg of [-1, 1]) { const o = sg * (HW - 0.55), a = Math.min(o - 0.55, o + 0.55), b = a + 1.1; cos(L0 - 0.3, L0, a, b, -0.9, HT - 0.3, sill(0.96)); const q = [[L0, sg * HW, -0.9], [L1, sg * HW, -0.9], [L1, sg * HW, HT], [L0, sg * HW, HT]]; if (sg < 0) q.reverse(); pla(q, V(-v.tz * sg, 0, v.tx * sg), (p) => pedra(p, 0.9), q.map((c) => [c[0], v.y + c[2]])); } // pilastras y costados
  pla([[L1, HW, HT], [L1, HW, 3], [L1, -HW, 3], [L1, -HW, HT]], V(v.tx, 0, v.tz), (p) => pedra(p, 0.8));
  // aletas que bajan hacia fuera y aguantan el corte
  for (const sg of [-1, 1]) { const pts = Array.from({ length: 6 }, (_, i) => { const q = viaP(L0 + 0.6 - i * 1.7, sg * (HW + 0.15 + i * 0.75), 0); return [q.x, q.y, q.z]; }), alt = (i) => lerp(5.4, 0.7, i / 5); cinta(M, pts, (i) => (sg > 0 ? [[-0.35, alt(i)], [0.35, alt(i)], [0.35, -1.2]] : [[-0.35, -1.2], [-0.35, alt(i)], [0.35, alt(i)]]), sg > 0 ? [sill(1.04), null] : [null, sill(1.04)]); cinta(M, pts, (i) => (sg > 0 ? [[-0.3, -1.2], [-0.3, alt(i)]] : [[0.3, alt(i)], [0.3, -1.2]]), [(p) => pedra(p, 0.95)]); xoc(pts.filter((_, i) => i !== 1 && i !== 3), 0.7, 0.8, 2.6); }
  // interior: se va apagando y acaba en negro
  const m = 8, P = Array.from({ length: m + 1 }, (_, i) => { const q = O.viaAt(lerp(L0 - 0.1, FI, i / m)); return [q.x, q.y, q.z]; }), p0 = viaP(L0, 0, 0), dins = (p) => { const d = Math.hypot(p.x - p0.x, p.z - p0.z), t = 0.62 * Math.exp(-d / 4.2) + 0.004; return { layer: L.masonry, tint: [t, t * 0.92, t * 0.8] }; };
  cinta(M, P, arc, Array(arc.length - 1).fill(dins)); { const id = arc.map(([o, h]) => B.v(viaP(FI, o, h), N, o, h, FOSC)); for (let i = 1; i < id.length - 1; i++) B.idx.push(id[0], id[i], id[i + 1], id[0], id[i + 1], id[i]); }
  // choques: jambas, costados del tunel, fondo y suelo
  for (const sg of [-1, 1]) { const A = viaP(L0 + 0.1, sg * 4.6, 0), C = viaP(L1, sg * 4.6, 0); MURS.push([A.x, A.y, A.z, C.x, C.y, C.z, 4.1, 0.8, HT, 'wall']); const D = viaP(L1, sg * 3.1, 0), E = viaP(FI, sg * 3.1, 0); xoc([[D.x, D.y, D.z], [E.x, E.y, E.z]], 1.2, 0.8, 5); }
  { const A = viaP(FI + 0.4, -3, 0), C = viaP(FI + 0.4, 3, 0); MURS.push([A.x, A.y, A.z, C.x, C.y, C.z, 0.8, 0.8, 5, 'wall']); const q = []; for (const [l, o] of [[L0 - 1, -3], [L0 - 1, 3], [FI, 3], [FI, -3]]) for (const h of [cim, cim - 1.8]) { const p = viaP(l, o, h); q.push(p.x, p.y, p.z); } SOLERES.push(q); }
}
void groundY;
