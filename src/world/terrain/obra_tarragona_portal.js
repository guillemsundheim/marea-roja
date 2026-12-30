// Portal de Sant Antoni (1737): arco almohadillado, pilastras pareadas de fajas, entablamento con trofeos de armas y escudo de marmol con leones sobre la clave.
// El porton de madera claveteada esta abierto de par en par sobre un paso a oscuras: por ahi entra la cohorte. El choque de la muralla no se interrumpe: ningun coche cabe.
import { arcada, capsa, pla, punt } from './obra_roma.js';
import { CARREU, FERRO, L, MARBRE, MOVIL, PEDRA, U1, V, clamp, h1, lerp, per, torn, vareta, T } from './obra_tarragona_comu.js';
import { sAt } from './obra_comu.js';

const OR = [1.08, 1.02, 0.92], MB = { layer: L.concrete, k: 0.6, tint: [1.40, 1.30, 1.10] }, MF = { ...MB, tint: [0.72, 0.66, 0.55] }, FUSTA = (k) => ({ layer: L.concrete, k: 0.5, tint: [0.30 * k, 0.185 * k, 0.105 * k] });

/** Medio elipsoide sobre la cara del muro: relieves de marmol. u, y: centro; o: cara; a, b, c: semiejes a lo largo, en alto y hacia fuera; g: giro. */
export function bony(M, C, u, y, o, a, b, c, m, { n = MOVIL ? 6 : 10, k = MOVIL ? 2 : 4, g = 0 } = {}) {
  const w = C.at(u), s = sAt(w.x, w.z), B = M.bucket(s), id = [], T0 = V(w.dx, 0, w.dz), N0 = V(w.fx, 0, w.fz), cg = Math.cos(g), sg = Math.sin(g);
  for (let i = 0; i <= k; i++) for (let j = 0; j <= n; j++) { const t = (i / k) * 1.5708, f = (j / n) * 6.2832, X = Math.sin(t) * Math.cos(f), Y = Math.sin(t) * Math.sin(f), Q = Math.cos(t), du = a * X * cg - b * Y * sg, dy = a * X * sg + b * Y * cg, nu = X / a * cg - Y / b * sg, ny = X / a * sg + Y / b * cg, p = V(w.x, y + dy, w.z).addScaledVector(T0, du).addScaledVector(N0, o + c * Q), nn = V(0, ny, 0).addScaledVector(T0, nu).addScaledVector(N0, Q / c).normalize(), e = i === k ? 0.62 : 1; id.push(B.v(p, nn, (u + du) * 1.3, (y + dy) * 1.3, { ...m, tint: per(m.tint, [e, e, e]) })); }
  for (let i = 0; i < k; i++) for (let j = 0; j < n; j++) { const q = id[i * (n + 1) + j], r = q + n + 1; B.idx.push(q, r, r + 1, q, r + 1, q + 1); }
}
const asta = (M, C, u0, y0, u1, y1, o, w, m) => vareta(M, sAt(C.at(u0).x, C.at(u0).z), punt(C, u0, o, y0), punt(C, u1, o, y1), w, w, m);

/** C: camino del muro; uc: eje del portal; y: calzada; o: m del camino a la cara. */
export function portal(M, C, uc, y, o) {
  const R = 1.75, ys = y + 3.70, P = (u, l, h) => punt(C, uc + u, o + l, y + h), caja = (u0, u1, h0, h1_, l0, l1, m = CARREU, e = {}) => capsa(M, C, uc + u0, uc + u1, y + h0, y + h1_, o + l0, o + l1, m, { to: OR, ...e });
  // porton abierto: dos hojas dobladas contra las jambas, con tablones, travesanos de hierro y clavos, que se pierden en el paso a oscuras. El fondo va a FI porque la malla del terreno ya sube a partir de ahi
  const F0 = -0.10, FI = -0.66, HF = 3.72, NEGRE = { layer: L.concrete, fx: 5, tint: [0.010, 0.009, 0.008] }, dins = (g, u, a, b, h0, h1_, m) => pla(M, g < 0 ? [P(g * u, a, h0), P(g * u, b, h0), P(g * u, b, h1_), P(g * u, a, h1_)] : [P(g * u, b, h0), P(g * u, a, h0), P(g * u, a, h1_), P(g * u, b, h1_)], m); // cara que mira al paso
  pla(M, [P(-1.85, FI, -0.1), P(1.85, FI, -0.1), P(1.85, FI, 5.6), P(-1.85, FI, 5.6)], NEGRE); caja(-R - 0.05, R + 0.05, -0.3, 0.05, FI, 0.06, PEDRA); // umbral
  for (const g of [-1, 1]) { const n = 3, c = (a, b, h0, h1_, l0, l1, m) => capsa(M, C, uc + Math.min(g * a, g * b), uc + Math.max(g * a, g * b), y + h0, y + h1_, o + l0, o + l1, m);
    for (let i = 0; i < n; i++) dins(g, 1.70, lerp(F0, FI, i / n), lerp(F0, FI, (i + 1) / n) + 0.012, 0.05, HF, FUSTA((0.9 + 0.4 * h1(i * 3 + g)) * (1 - 0.22 * i))); c(1.70, 1.80, 0.05, HF, FI, F0, FUSTA(0.85));
    for (const h of [0.35, 1.45, 2.55, 3.45]) c(1.64, 1.72, h, h + 0.12, FI, F0 - 0.04, FERRO); if (!MOVIL) for (let i = 0; i < n; i++) for (const h of [0.9, 2.0, 3.0]) { const l = lerp(F0, FI, (i + 0.5) / n); c(1.655, 1.71, h, h + 0.07, l - 0.035, l + 0.035, FERRO); } }
  // jambas y rosca almohadilladas
  for (const g of [-1, 1]) for (let i = 0; i < 6; i++) { const w = i % 2 ? 0.72 : 1.0, a = g * R, b = g * (R + w); caja(Math.min(a, b), Math.max(a, b), i ? 0.02 + i * 0.615 : -0.35, 0.60 + i * 0.615, -0.3, 0.14, CARREU, { bisell: 0.05, f: 0.96 + 0.1 * h1(i + g * 7) }); }
  arcada(M, C, uc, ys, R, { off: o, dv: 1.0, n: 13, surt: 0.08, fons: 0.8, to: OR, clau: 0.35, encoixinat: 0.10, ombra: 0.6 });
  // pilastras pareadas de fajas, con basa y capitel
  for (const g of [-1, 1]) for (const d of [3.35, 4.65]) { const u = g * d, w = 0.42; caja(u - w - 0.10, u + w + 0.10, -0.35, 0.75, -0.1, 0.34); caja(u - w - 0.04, u + w + 0.04, 0.75, 0.92, -0.1, 0.29); for (let i = 0; i < 8; i++) { const h = 0.92 + i * 0.59, r = i % 2 ? 0.10 : 0.24; caja(u - w + (i % 2) * 0.05, u + w - (i % 2) * 0.05, h, h + 0.59, -0.1, r, CARREU, i % 2 ? {} : { bisell: 0.05 }); }
    caja(u - w - 0.03, u + w + 0.03, 5.64, 5.74, -0.1, 0.27); caja(u - w, u + w, 5.74, 6.10, -0.1, 0.20, MB); for (const q of [-1, 1]) bony(M, C, uc + u + q * (w - 0.08), y + 5.96, o + 0.18, 0.17, 0.17, 0.14, MB); caja(u - w - 0.10, u + w + 0.10, 6.10, 6.24, -0.1, 0.32); }
  // entablamento
  for (const g of [-1, 1]) { const q = (a, b) => (g > 0 ? [a, b] : [-b, -a]); caja(...q(2.72, 5.26), 6.24, 6.62, -0.1, 0.24); caja(...q(2.76, 5.22), 6.62, 7.06, -0.1, 0.16); caja(...q(2.68, 5.32), 7.06, 7.20, -0.1, 0.34); caja(...q(2.60, 5.42), 7.20, 7.36, -0.1, 0.48); }
  caja(-2.72, 2.72, 6.34, 6.52, -0.1, 0.12); caja(-2.70, 2.70, 7.10, 7.22, -0.1, 0.20);
  for (const g of [-1, 1]) trofeu(M, C, uc + g * 4.0, y + 7.36, o, g); escut(M, C, uc, y + 5.95, o);
  // ventana enrejada a la izquierda
  { const a = -8.1, b = -6.9, h0 = 3.5, h1_ = 5.1; pla(M, [P(a, 0.02, h0), P(b, 0.02, h0), P(b, 0.02, h1_), P(a, 0.02, h1_)], { layer: L.concrete, tint: [0.05, 0.05, 0.055] }); caja(a - 0.2, a, h0 - 0.2, h1_ + 0.2, -0.05, 0.13); caja(b, b + 0.2, h0 - 0.2, h1_ + 0.2, -0.05, 0.13); caja(a, b, h1_, h1_ + 0.2, -0.05, 0.13); caja(a - 0.28, b + 0.28, h0 - 0.32, h0 - 0.12, -0.05, 0.2); caja(a, b, h0 - 0.12, h0, -0.05, 0.13);
    for (let i = 1; i < 6; i++) asta(M, C, uc + lerp(a, b, i / 6), y + h0, uc + lerp(a, b, i / 6), y + h1_, o + 0.09, 0.03, FERRO); for (let i = 1; i < 5; i++) asta(M, C, uc + a, y + lerp(h0, h1_, i / 5), uc + b, y + lerp(h0, h1_, i / 5), o + 0.10, 0.03, FERRO); }
}
/** Trofeo: coraza y casco entre banderas, lanzas, tambor y balas. */
function trofeu(M, C, u, y, o, g) {
  capsa(M, C, u - 0.95, u + 0.95, y, y + 0.22, o - 0.1, o + 0.34, MB); for (const [a, l, w] of [[-0.95, 1.75, 0.05], [-0.62, 2.0, 0.05], [0.62, 2.0, 0.05], [0.95, 1.75, 0.05], [-0.32, 2.15, 0.045], [0.32, 2.15, 0.045]]) { const x = u + Math.sin(a) * l, h = y + 0.3 + Math.cos(a) * l; asta(M, C, u + Math.sin(a) * 0.3, y + 0.45, x, h, o + 0.10, w, MB); bony(M, C, x, h, o + 0.08, 0.06, 0.17, 0.05, MB, { g: -a, n: 5, k: 2 }); }
  for (const q of [-1, 1]) { bony(M, C, u + q * 0.86, y + 1.36, o + 0.06, 0.42, 0.24, 0.10, MB, { g: q * 0.55 }); bony(M, C, u + q * 0.98, y + 1.05, o + 0.05, 0.36, 0.18, 0.08, MB, { g: q * 0.2 }); bony(M, C, u + q * 0.66, y + 0.43, o + 0.10, 0.24, 0.22, 0.20, MB); bony(M, C, u + q * 0.66, y + 0.43, o + 0.24, 0.15, 0.14, 0.08, MF); }
  bony(M, C, u, y + 0.88, o + 0.08, 0.36, 0.52, 0.30, MB); bony(M, C, u - 0.15, y + 1.04, o + 0.24, 0.16, 0.18, 0.12, MB); bony(M, C, u + 0.15, y + 1.04, o + 0.24, 0.16, 0.18, 0.12, MB); capsa(M, C, u - 0.30, u + 0.30, y + 0.36, y + 0.46, o, o + 0.32, MB); bony(M, C, u, y + 1.58, o + 0.10, 0.20, 0.25, 0.24, MB); bony(M, C, u + g * 0.05, y + 1.86, o + 0.08, 0.30, 0.13, 0.10, MB, { g: g * 0.35 }); bony(M, C, u, y + 1.50, o + 0.28, 0.13, 0.06, 0.06, MF);
}
/** Escudo de marmol con cartela, corona y dos leones rampantes, sobre la clave. */
function escut(M, C, u, y, o) {
  const p = o + 0.10; capsa(M, C, u - 2.05, u + 2.05, y - 0.02, y + 0.16, o - 0.1, o + 0.36, MB); for (const q of [-1, 1]) { bony(M, C, u + q * 2.0, y + 0.06, o + 0.1, 0.20, 0.20, 0.24, MB); bony(M, C, u + q * 0.92, y + 2.28, p, 0.30, 0.22, 0.20, MB, { g: q * 0.5 }); bony(M, C, u + q * 0.80, y + 0.50, p, 0.30, 0.24, 0.18, MB, { g: -q * 0.5 }); bony(M, C, u + q * 0.98, y + 1.42, p - 0.04, 0.16, 0.62, 0.14, MB, { g: q * 0.08 }); }
  bony(M, C, u, y + 1.38, p, 0.94, 1.16, 0.24, MB); bony(M, C, u, y + 1.40, p + 0.12, 0.74, 0.94, 0.20, MF); bony(M, C, u, y + 1.40, p + 0.17, 0.68, 0.88, 0.19, MB); if (!MOVIL) for (const k of [-0.36, -0.12, 0.12, 0.36]) for (let j = 0; j < 4; j++) { const h = y + 0.86 + j * 0.27; bony(M, C, u + k, h, p + 0.30 - 0.10 * (k * k) / 0.13 - 0.05 * Math.abs(j - 1.5), 0.05, 0.15, 0.06, MF, { n: 6, k: 2 }); }
  capsa(M, C, u - 0.62, u + 0.62, y + 2.46, y + 2.66, o - 0.05, p + 0.26, MB); for (const k of [-0.52, -0.26, 0, 0.26, 0.52]) { bony(M, C, u + k, y + 2.86 + 0.12 * (1 - Math.abs(k)), p, 0.12, 0.26, 0.18, MB); bony(M, C, u + k, y + 3.12 + 0.12 * (1 - Math.abs(k)), p + 0.04, 0.07, 0.07, 0.12, MB, { n: 6, k: 2 }); }
  for (const q of [-1, 1]) { const x = (d) => u + q * d, r = (g) => ({ g: q * g }); bony(M, C, x(1.50), y + 0.98, p, 0.34, 0.66, 0.34, MB, r(0.30)); bony(M, C, x(1.24), y + 1.76, p + 0.04, 0.34, 0.36, 0.34, MB); bony(M, C, x(1.18), y + 1.80, p + 0.22, 0.20, 0.21, 0.26, MB); bony(M, C, x(1.12), y + 1.72, p + 0.42, 0.11, 0.09, 0.12, MF); for (const e of [-0.12, 0.12]) bony(M, C, x(1.24) + e * 1.5, y + 2.06, p + 0.16, 0.06, 0.07, 0.07, MB, { n: 5, k: 2 });
    bony(M, C, x(1.72), y + 0.46, p + 0.04, 0.34, 0.34, 0.32, MB); bony(M, C, x(1.42), y + 0.26, p + 0.12, 0.34, 0.12, 0.26, MB); bony(M, C, x(1.02), y + 1.26, p + 0.20, 0.34, 0.11, 0.16, MB, r(-0.5)); bony(M, C, x(1.06), y + 0.92, p + 0.20, 0.32, 0.10, 0.16, MB, r(-0.2)); bony(M, C, x(2.02), y + 0.92, p - 0.04, 0.09, 0.50, 0.12, MB, r(-0.25)); bony(M, C, x(1.98), y + 1.46, p, 0.13, 0.18, 0.14, MB); }
}
