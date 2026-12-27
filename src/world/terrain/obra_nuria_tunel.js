// Tunel de carretera bajo el mirador con su galeria antialudes, y via del cremallera: balasto, pasos a nivel y tunel del tren.
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { clamp, fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { at } from './mesher.js';
import { V, caixa, cinta, sAt } from './obra_comu.js';
import { PORTAL_A, PORTAL_B, VAULT, tunnelDepth, tunnelLamps } from './layout.js';
import { vaultProfile } from './structures.js';
import { CADENES, CARREU, COIXI, FERRO, FORMIGO, FUSTA2, GRANIT, MURS, NEGRE, NEU, O, OMBRA, coixi, glac, granit, granitS, hwAt, mirall, terraH, xoc } from './obra_nuria_comu.js';

const CLAU = [CARREU, { layer: L.concrete, tint: [0.80, 0.82, 0.88] }];

// ---------------------------------------------------------------- portadas de piedra
/** Frente de silleria con hueco en arco. F(l, h, o) -> punto (l hacia la derecha de la marcha, o hacia fuera); N: hacia fuera; dreta: true si l crece a la
 *  derecha de quien mira el frente. arc: [[l, h], ...] de l+ a l- por arriba; W, H: medio ancho y alto del frente; molla: cota de arranque del arco. */
export function portada(M, s, F, N, dreta, arc, W, H, molla, { fons = 0.9, vou = 0.8, id = 'tunel', neu = 0.45 } = {}) {
  const b = M.bucket(s), n = arc.length, tri = (a, c, d) => (dreta ? b.idx.push(a, c, d) : b.idx.push(a, d, c)), ex = arc.map(([l, h]) => { const c = Math.max(0, h - molla), r = Math.hypot(l, c) || 1; return h <= molla + 0.01 ? [l + Math.sign(l) * vou, h] : [l + (l / r) * vou, h + (c / r) * vou]; });
  const fora = ex.map(([l, h]) => { if (h <= molla + 0.01) return [Math.sign(l) * W, h]; const c = h - molla, t = Math.min(W / Math.max(1e-6, Math.abs(l)), (H - molla) / Math.max(1e-6, c)); return [l * t, molla + c * t]; });
  const cara = (A, B, o, m) => { for (let i = 0; i < n - 1; i++) { const mt = m(i), q = [A[i], A[i + 1], B[i + 1], B[i]].map(([l, h]) => b.v(F(l, h, o), N, l, F(l, h, o).y, mt)); tri(q[0], q[2], q[1]); tri(q[0], q[3], q[2]); } };
  cara(ex, fora, fons, () => GRANIT); cara(arc, ex, fons + 0.22, (i) => CLAU[i & 1]);
  for (const sg of [1, -1]) { let k = -1; for (let i = 0; i < n - 1; i++) { const a = fora[i], c = fora[i + 1], alt = (p) => p[1] > H - 0.01, cos = (p) => Math.abs(p[0]) > W - 0.01; if (Math.sign(a[0] + c[0]) === sg && alt(a) !== alt(c) && (cos(a) || cos(c))) k = i; } if (k >= 0) { const q = [fora[k], [sg * W, H], fora[k + 1]].map(([l, h]) => b.v(F(l, h, fons), N, l, F(l, h, fons).y, GRANIT)); tri(q[0], q[1], q[2]); b.idx.push(q[0], q[1], q[2]); } } // esquinas del frente
  const canto = (P, o0, o1, m, dins) => { let v = 0; for (let i = 0; i < n - 1; i++) { const A = F(P[i][0], P[i][1], o0), B = F(P[i + 1][0], P[i + 1][1], o0), C = F(P[i + 1][0], P[i + 1][1], o1), D = F(P[i][0], P[i][1], o1), w = A.distanceTo(B), uv = [0, v, 0, v + w, o1 - o0, v + w, o1 - o0, v]; v += w; dreta !== dins ? M.quad(s, A, B, C, D, m(i), uv) : M.quad(s, D, C, B, A, m(i), [uv[6], uv[7], uv[4], uv[5], uv[2], uv[3], uv[0], uv[1]]); } };
  canto(arc, -0.35, fons + 0.22, (i) => CLAU[i & 1], true); canto(ex, fons, fons + 0.22, () => OMBRA, false);
  const bloc = (l0, l1, h0, h1, o0, o1, m) => { const c = []; for (const h of [h0, h1]) for (const [l, o] of [[l0, o0], [l1, o0], [l1, o1], [l0, o1]]) c.push(F(l, h, o)); M.hexa(s, c, m); };
  const dalt = arc.reduce((m, p) => Math.max(m, p[1]), 0); bloc(-0.42, 0.42, dalt - 0.12, dalt + vou + 0.35, fons, fons + 0.42, CARREU); // clave
  bloc(-W - 0.25, W + 0.25, H, H + 0.36, -1.3, fons + 0.35, CARREU); bloc(-W, W, H - 0.02, H + 0.01, -1.3, fons, OMBRA); for (const q of [-1, 1]) bloc(q * W - (q > 0 ? 0.12 : 0), q * W + (q > 0 ? 0 : 0.12), -0.6, H, -1.3, fons - 0.01, GRANIT);
  { // nieve sobre la albardilla, con el borde ondulado
    const k = Math.round(W / (MOVIL ? 1.6 : 0.8)), P = Array.from({ length: k * 2 + 1 }, (_, i) => { const l = lerp(-W - 0.2, W + 0.2, i / (k * 2)), e = smoothstep(0, 0.12, Math.min(i, 2 * k - i) / (2 * k)); return { l, h: neu * (0.35 + 0.65 * e) * (0.85 + 0.3 * fbm(l / 2.1, W, 2, 211)), o: fons + 0.42 + 0.16 * fbm(l / 1.3, H, 2, 212) }; });
    for (let i = 0; i < P.length - 1; i++) { const p = P[i], q = P[i + 1], y = H + 0.35, R = (u) => [[u.o, 0], [u.o + 0.05, u.h * 0.55], [u.o - 0.35, u.h], [-1.35, u.h * 1.25]].map(([o, h]) => F(u.l, y + h, o)), A = R(p), B = R(q); for (let j = 0; j < 3; j++) dreta ? M.quad(s, A[j], B[j], B[j + 1], A[j + 1], NEU) : M.quad(s, B[j], A[j], A[j + 1], B[j + 1], NEU); }
  }
  const G = glac(id); G.serrell(F(-W, H - 0.01, fons + 0.32), F(W, H - 0.01, fons + 0.32), 1.6, 1.15, W); for (let i = Math.floor(n * 0.25); i < Math.ceil(n * 0.75); i++) if (arc[i + 1]) G.serrell(F(...arc[i], fons + 0.12), F(...arc[i + 1], fons + 0.12), 2.2, 0.8, i + H);
}

// ---------------------------------------------------------------- tunel de carretera
/** Galeria antialudes a la salida: de la portada a G1, abierta por la derecha a la garganta. */
const G0 = PORTAL_B + 1, G1 = O.galeria[1], esq = (s) => hwAt(s) + 1.5, dre = (s) => hwAt(s) + 1.62;
/** Cara de las aletas de la entrada y de la salida: se cierra hacia la jamba, y es la del choque. */
const aleta = (s) => hwAt(s) + lerp(VAULT.half, 2.5, smoothstep(0.5, 9, -tunnelDepth(s)));
export function tunel(M) {
  const volta = { layer: L.concrete, tint: [0.52, 0.53, 0.56] }, mur = { layer: L.masonry, tint: [0.62, 0.68, 0.86] }, costella = { layer: L.concrete, tint: [0.36, 0.37, 0.40] };
  // revestimiento: zocalo de mamposteria hasta 2,3 m y boveda de hormigon; dos mitades de abajo arriba para que la v sea la altura
  const full = vaultProfile(6.5, MOVIL ? 12 : 18), half = Math.ceil(full.length / 2), n = MOVIL ? 12 : 18, m = (j) => (j < 2 ? mur : volta); // tramos 0 y 1: de la acera a 2,3 m
  M.ribbon(PORTAL_A - 0.2, PORTAL_B + 0.2, (s) => vaultProfile(hwAt(s), n).slice(0, half), Array.from({ length: half - 1 }, (_, j) => m(j)), { step: 2.5, solid: true, smooth: true });
  { const k = full.length - half; let tot = 0; for (let i = half - 1; i < full.length - 1; i++) tot += Math.hypot(full[i + 1][0] - full[i][0], full[i + 1][1] - full[i][1]); M.ribbon(PORTAL_A - 0.2, PORTAL_B + 0.2, (s) => vaultProfile(hwAt(s), n).slice(half - 1), Array.from({ length: k }, (_, j) => m(k - 1 - j)), { step: 2.5, solid: true, smooth: true, vOff: -tot }); }
  for (let s = PORTAL_A + 9.6; s < PORTAL_B - 4; s += 11.2) { const o = vaultProfile(hwAt(s), n), inn = o.map(([l, h], i) => (i < 4 || i > o.length - 5 ? [l - Math.sign(l) * 0.16, h] : [l * 0.98, h - 0.16])); M.ribbon(s, s + 0.8, () => inn, Array(o.length - 1).fill(costella), { step: 0.8, smooth: true });
    for (const [e, d] of [[s, -1], [s + 0.8, 1]]) { const p = T.sample(e, 0, {}), nn = V(p.tx * d, 0, p.tz * d), b = M.bucket(e); for (let i = 0; i < o.length - 1; i++) { const q = [inn[i], inn[i + 1], o[i + 1], o[i]].map(([l, h]) => b.v(at(e, l, h), nn, l, h, costella)); d > 0 ? b.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]) : b.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); } } }
  for (const side of [-1, 1]) M.ribbon(PORTAL_A + 1, PORTAL_B - 1, (s) => { const w = side * (hwAt(s) + VAULT.half - 0.22); return [[w - 0.2, 4.35], [w + 0.2, 4.35], [w + 0.2, 4.45], [w - 0.2, 4.45], [w - 0.2, 4.35]].reverse(); }, [FERRO, FERRO, FERRO, FERRO], { step: 5 });
  for (let i = 0; i < tunnelLamps.length; i++) { const s = PORTAL_A + 4 + i * 11.2; M.box(s, 0, 6.72, [1.9, 0.46, 0.2], FERRO); M.box(s, 0, 6.60, [1.7, 0.34, 0.07], { layer: L.concrete, fx: 4, tint: [1.0, 0.52, 0.18], glow: 26 }); M.box(s, 0, 6.92, [0.08, 0.08, 0.36], FERRO); }
  for (const [s, d] of [[PORTAL_A, -1], [PORTAL_B, 1]]) { const p = T.sample(s, 0, {}); portada(M, s, (l, h, o) => at(s + d * o, l, h), V(p.tx * d, 0, p.tz * d), d < 0, vaultProfile(hwAt(s), n), 13, VAULT.roof + 0.7, VAULT.spring); }
  { const G = glac('tunel'); for (const s of [PORTAL_A + 2, PORTAL_A + 5, PORTAL_A + 9.4, PORTAL_B - 3, PORTAL_B - 6]) { const v = vaultProfile(hwAt(s), n); for (let i = 5; i < v.length - 6; i += 2) G.serrell(at(s, v[i][0] * 0.99, v[i][1]), at(s + 0.3, v[i + 1][0] * 0.99, v[i + 1][1]), 1.6, 0.9, i + s); } }
  // aletas de la entrada: siguen el corte del monte y bajan hacia fuera; a la izquierda ya hace de muro el falso tunel del tren y solo se cierra el hueco
  for (const side of [-1, 1]) {
    const via = side < 0, a = PORTAL_A - (via ? 3.4 : 17), b = PORTAL_A - 0.8, alt = (s) => { const k = (s - a) / (b - a); if (via) return 6.1 + 1.9 * k; return clamp(Math.max(terraH(s, side * (hwAt(s) + 4.6)), terraH(s, side * (hwAt(s) + 6))) + 0.5, 0.7, 1.0 + 7.6 * k) * smoothstep(-0.35, 0.12, k) + 0.1; };
    M.ribbon(a, b, (s) => { const c = aleta(s) + 0.02, h = alt(s); return mirall(side, [[c, -0.6], [c, h - 0.14], [c - 0.05, h - 0.14], [c - 0.05, h], [c + 0.72, h], [c + 0.72, -0.6]]); }, [GRANIT, CARREU, CARREU, CARREU, GRANIT], { step: 1.6 });
    M.ribbon(a, b, (s) => mirall(side, coixi(aleta(s), aleta(s) + 0.72, alt(s) - 0.01, 0.24)), COIXI, { step: 1.6, smooth: true }); { const c = aleta(a), h = alt(a), q = [[c, -0.6], [c + 0.72, -0.6], [c + 0.72, h], [c, h]]; M.cap(a, side > 0 ? q : q.map(([l, y]) => [-l, y]).reverse(), GRANIT, -1); }
    CADENES.push([a + 0.3, PORTAL_A + 0.5, side, aleta, -0.3, 2.6, 0.75, 'wall', 2.5]); CADENES.push([PORTAL_A - 0.5, PORTAL_B + 0.5, side, (s) => hwAt(s) + VAULT.half, -0.2, 3.4, 1.4, 'wall', 5]);
  }
  { // murete guia hasta el pilar del tunel del tren, entre la via y la calzada
    const p1 = sAt(...O.BOCA_TREN) + 0.6, p0 = p1 - 29, cara = (s) => hwAt(s) + lerp(4.9, 0.2, clamp((s - p0) / (p1 - p0), 0, 1)), alt = (s) => 0.25 + 0.85 * smoothstep(p0, p0 + 8, s);
    M.ribbon(p0, p1, (s) => { const c = cara(s), h = alt(s); return mirall(-1, [[c, -0.6], [c, h - 0.14], [c - 0.05, h - 0.14], [c - 0.05, h], [c + 0.5, h], [c + 0.5, -0.6]]); }, [GRANIT, CARREU, CARREU, CARREU, GRANIT], { step: 1.6 });
    M.ribbon(p0, p1, (s) => mirall(-1, coixi(cara(s), cara(s) + 0.5, alt(s) - 0.01, 0.2)), COIXI, { step: 1.6, smooth: true });
    CADENES.push([p0, p1 + 0.4, -1, cara, -0.3, 1.3, 0.5, 'wall', 2.5]);
  }
  galeria(M);
}
function galeria(M) {
  const S1 = G1, cot = (l, s) => 7.0 - 0.055 * (l + hwAt(s)), vol = 0.9; // cota de la panza de la losa: cae hacia la garganta
  // muro del monte y aleta que lo remata
  M.ribbon(G0 - 0.3, S1, (s) => [[-esq(s), cot(-esq(s), s)], [-esq(s), -0.5]], [granitS], { step: 3 });
  const a1 = S1 + 8, alt = (s) => lerp(6.4, 0.9, smoothstep(S1, a1, s)); M.ribbon(S1, a1, (s) => { const c = esq(s) + 0.05 + 1.0 * smoothstep(S1 + 1, a1, s), h = alt(s); return mirall(-1, [[c, -0.6], [c, h - 0.14], [c - 0.05, h - 0.14], [c - 0.05, h], [c + 0.75, h], [c + 0.75, -0.6]]); }, [GRANIT, CARREU, CARREU, CARREU, GRANIT], { step: 1.6 }); M.ribbon(S1, a1, (s) => { const c = esq(s) + 0.05 + 1.0 * smoothstep(S1 + 1, a1, s); return mirall(-1, coixi(c, c + 0.75, alt(s) - 0.01, 0.3)); }, COIXI, { step: 1.6, smooth: true });
  { const c = esq(a1) + 1.05, h = alt(a1); M.cap(a1, [[-c - 0.75, -0.6], [-c, -0.6], [-c, h], [-c - 0.75, h]], GRANIT, 1); }
  CADENES.push([PORTAL_B - 0.5, a1 - 0.3, -1, (s) => hwAt(s) + 1.45 + 1.05 * smoothstep(S1 + 1, a1, s), -0.3, 3.2, 0.8, 'wall', 3]);
  // losa, con la nieve del monte encima y su cornisa
  const L0 = (s) => -(hwAt(s) + 2.6), L1 = (s) => hwAt(s) + 2.6 + vol; M.ribbon(G0 - 0.3, S1, (s) => { const a = L0(s), b = L1(s); return [[a, cot(a, s)], [a, cot(a, s) + 0.55], [b, cot(b, s) + 0.55], [b, cot(b, s)], [a, cot(a, s)]]; }, [FORMIGO, null, CARREU, OMBRA], { step: 3 });
  const gruix = (s) => 0.95 + 0.35 * fbm(s / 6, 3.1, 2, 221), neu = (s) => { const a = L0(s), b = L1(s), g = gruix(s) * smoothstep(-0.6, 3, S1 - s + 0.4), y = (l) => cot(l, s) + 0.5, v = 0.35 + 0.25 * fbm(s / 2.6, 9, 2, 222); return [[a - 2.5, y(a) + g * 1.5], [a + 2, y(a) + g * 1.35], [0, y(0) + g * 1.15], [b - 1.6, y(b) + g], [b + v - 0.3, y(b) + g * 0.86], [b + v, y(b) + g * 0.45], [b + v - 0.22, y(b) + 0.12], [b - 0.3, y(b) + 0.02]]; };
  M.ribbon(G0 - 1.2, S1 + 0.25, neu, Array(7).fill(NEU), { step: 1.5, smooth: true });
  { const s = S1, a = L0(s), b = L1(s); M.cap(s, [[a, cot(a, s)], [b, cot(b, s)], [b, cot(b, s) + 0.55], [a, cot(a, s) + 0.55]], CARREU, 1); const q = neu(S1 + 0.25).slice(1); M.cap(S1 + 0.25, [[a + 2, cot(a + 2, s) + 0.45], [b - 0.3, cot(b, s) + 0.45], ...q.slice(2, 6).reverse(), q[0]].map(([l, h]) => [l, h]), NEU, 1); }
  // pilas, jacenas y pretil entre ellas
  const n = Math.round((S1 - G0 - 1.2) / 4.6); for (let i = 0; i <= n; i++) { const s = lerp(G0 + 0.4, S1 - 0.55, i / n), c = dre(s) + 0.4; M.box(s, c, (cot(c, s) - 0.6) / 2, [0.95, 0.8, cot(c, s) + 0.6], GRANIT); M.box(s, c, 0.1, [1.15, 1.0, 1.5], GRANIT); M.box(s, c, cot(c, s) - 0.28, [1.2, 1.05, 0.34], CARREU); const w = c + esq(s); M.box(s, (c - esq(s)) / 2, cot(0, s) - 0.30, [0.5, w, 0.62], FORMIGO); { const A = at(s, dre(s) + 0.5, 0), p = T.sample(s, 0, {}); MURS.push([A.x - p.tx * 0.5, A.y, A.z - p.tz * 0.5, A.x + p.tx * 0.5, A.y, A.z + p.tz * 0.5, 0.95, 0.4, 5.5, 'wall']); } }
  M.ribbon(G0 - 0.3, S1, (s) => { const c = dre(s) + 0.1, h = 0.98; return [[c, -0.5], [c, h - 0.13], [c - 0.05, h - 0.13], [c - 0.05, h], [c + 0.62, h], [c + 0.62, h - 0.13], [c + 0.57, h - 0.13], [c + 0.57, Math.min(-0.8, terraH(s, c + 1.4) - 0.6)]]; }, [GRANIT, CARREU, CARREU, CARREU, CARREU, CARREU, granitS], { step: 3 }); M.ribbon(G0, S1 - 1, (s) => coixi(dre(s) + 0.22, dre(s) + 0.72, 0.97, 0.16), COIXI, { step: 2, smooth: true });
  CADENES.push([PORTAL_B - 0.5, S1, 1, (s) => dre(s) + 0.05, -0.3, 1.35, 0.7, 'wall', 3]);
  { const G = glac('tunel'); for (let s = G0; s < S1 - 2; s += 3) G.serrell(at(s, L1(s) - 0.05, cot(L1(s), s) + 0.02), at(s + 3, L1(s + 3) - 0.05, cot(L1(s + 3), s + 3) + 0.02), 3.4, 1.7, s); G.serrell(at(S1, L0(S1) + 1, cot(L0(S1) + 1, S1)), at(S1, L1(S1), cot(L1(S1), S1)), 2.6, 1.1, 77); }
}
/** Tapa de sombra de la galeria para el movil, donde la obra no la da: dos triangulos por tramo. */
export const ombraGaleria = () => { const pos = [], idx = []; let k = 0; for (let s = G0; s <= G1 + 0.1; s += (G1 - G0) / 8, k++) { for (const l of [-(hwAt(s) + 2.6), hwAt(s) + 3.5]) { const p = at(s, l, 7.3); pos.push(p.x, p.y, p.z); } if (k) { const o = k * 2; idx.push(o - 2, o - 1, o, o - 1, o + 1, o); } } return { pos, idx }; };

// ---------------------------------------------------------------- cremallera
const BOCA = O.viaBoca, FI = BOCA + O.TREN.fals, FN = FI - 3.5; // FN: fondo negro, antes de que la zanja del terreno suba a pico
/** Punto de la via: l m desde los topes, o a la derecha de la marcha, h sobre el carril. */
const viaP = (l, o, h) => { const v = O.viaAt(l); return V(v.x - v.tz * o, v.y + h, v.z + v.tx * o); };
const _q = {};
export function via(M) {
  // balasto: corona 17 cm por debajo del carril; en los pasos a nivel lo sustituyen los paneles
  const pedra = { layer: L.cobble, tint: [0.62, 0.64, 0.70] }, trams = []; let a = null; const fora = (l) => { const v = O.viaAt(l), p = T.project(v.x, v.z, _q); return p.dist > p.hw + 0.7; };
  for (let l = 0; l <= FI; l += 0.5) { const f = fora(l); if (f && a === null) a = l; if (!f && a !== null) { trams.push([a, l]); a = null; } } trams.push([a, FI]);
  const { cim, half } = O.BALAST; for (const [l0, l1] of trams) { const n = Math.max(1, Math.round((l1 - l0) / (MOVIL ? 6 : 3))), P = Array.from({ length: n + 1 }, (_, i) => { const v = O.viaAt(lerp(l0, l1, i / n)); return [v.x, v.y, v.z]; }); cinta(M, P, [[-half - 0.75, cim - 0.30], [-half, cim], [half, cim], [half + 0.75, cim - 0.30]], [pedra, pedra, pedra]); }
  passos(M); tren(M);
  // topes: tierra y dos toperas de madera con nieve
  { const s = sAt(130, -73), v = O.viaAt(0), p = viaP(0, 0, 0); p.x -= v.tx * 1.1; p.z -= v.tz * 1.1; caixa(M, s, p, v.tx, v.tz, 1.5, 2.6, -0.5, 0.95, GRANIT); caixa(M, s, p, v.tx, v.tz, 1.7, 2.8, 0.95, 1.12, CARREU); for (const o of [-0.5, 0.5]) caixa(M, s, V(p.x - v.tz * o + v.tx * 0.9, p.y, p.z + v.tx * o + v.tz * 0.9), v.tx, v.tz, 0.4, 0.4, 0.5, 0.86, FUSTA2); xoc([[p.x + v.tz * 1.3, p.y, p.z - v.tx * 1.3], [p.x - v.tz * 1.3, p.y, p.z + v.tx * 1.3]], 1.5, 0.5, 1.1); }
}
/** Pasos a nivel: tablones a ras de calzada (la cota es la suya, con peralte), con los huecos de los carriles y de la cremallera. */
function passos(M) {
  const tauler = [{ layer: L.paving, tint: [0.36, 0.25, 0.17] }, { layer: L.paving, tint: [0.28, 0.195, 0.135] }], y = (p) => { const q = T.project(p.x, p.z, _q), c = clamp(q.lat, -q.hw, q.hw); return T.sample(q.s, c, {}).y; };
  for (const c of O.PASSOS) { let l0 = c.d, l1 = c.d; const dins = (l) => { const v = O.viaAt(l), p = T.project(v.x, v.z, _q); return p.dist < p.hw + 0.75; }; while (dins(l0 - 0.2)) l0 -= 0.2; while (dins(l1 + 0.2)) l1 += 0.2;
    const n = Math.round((l1 - l0) / 1.2); for (let i = 0; i < n; i++) for (const [o0, o1] of [[-1.55, -0.60], [-0.42, -0.13], [0.13, 0.42], [0.60, 1.55]]) { const q = [[l0 + (i * (l1 - l0)) / n, o1], [l0 + ((i + 1) * (l1 - l0)) / n, o1], [l0 + ((i + 1) * (l1 - l0)) / n, o0], [l0 + (i * (l1 - l0)) / n, o0]].map(([l, o]) => { const p = viaP(l, o, 0); p.y = y(p) + 0.022; return p; }); M.quad(c.s, q[3], q[0], q[1], q[2], tauler[i & 1], [o0, 0, o1, 0, o1, 1.2, o0, 1.2]); } }
}
/** Tunel del tren: portada, tramo en falso tunel junto a la calzada y fondo negro. */
function tren(M) {
  const s0 = sAt(...O.BOCA_TREN), w = 2.25, arc = [[w, -0.5], [w, 1.2], [w, 2.9]], k = MOVIL ? 8 : 12, top = 5.35; for (let i = 1; i < k; i++) { const a = (Math.PI * i) / k; arc.push([w * Math.cos(a), 2.9 + (top - 2.9) * Math.sin(a)]); } arc.push([-w, 2.9], [-w, 1.2], [-w, -0.5]);
  const v = O.viaAt(BOCA); portada(M, s0, (l, h, o) => viaP(BOCA - o, l, h), V(-v.tx, 0, -v.tz), true, arc, 4.3, 6.9, 2.9, { fons: 0.5, vou: 0.62, id: 'tren', neu: 0.55 });
  const n = 8, P = Array.from({ length: n + 1 }, (_, i) => { const q = O.viaAt(lerp(BOCA - 0.2, FN, i / n)); return [q.x, q.y, q.z]; }), negre = (p) => { const d = Math.hypot(p.x - v.x, p.z - v.z), t = 0.42 * Math.exp(-d / 5.5) + 0.006; return { layer: L.masonry, tint: [t * 0.8, t * 0.86, t] }; };
  cinta(M, P, arc, Array(arc.length - 1).fill(negre)); cinta(M, P, [[-w, -0.32], [w, -0.32]], [negre]); { const c = arc.map(([l, h]) => viaP(FN, l, h)), q = O.viaAt(FN), b = M.bucket(s0), N = V(-q.tx, 0, -q.tz), id = c.map((p, i) => b.v(p, N, arc[i][0], arc[i][1], NEGRE)); for (let i = 1; i < id.length - 1; i++) b.idx.push(id[0], id[i], id[i + 1], id[0], id[i + 1], id[i]); }
  // por fuera: muro hacia la carretera con contrafuertes, losa y la nieve del monte encima
  const D = 3.0, pts = Array.from({ length: 12 }, (_, i) => { const q = O.viaAt(lerp(BOCA - 0.4, FI + 1.5, i / 11)); return [q.x, q.y, q.z]; });
  cinta(M, pts, [[D - 0.4, 5.95], [D + 0.35, 5.95], [D + 0.35, 5.6], [D, 5.5], [D + 0.12, -1]], [CARREU, CARREU, OMBRA, granit]); cinta(M, pts, [[-D - 0.12, -1], [-D, 5.7], [-D, 6.1], [D - 0.4, 5.9]], [granit, CARREU, FORMIGO]);
  cinta(M, pts, (i) => { const g = 0.75 + 0.2 * fbm(i * 0.7, 4, 2, 231); return [[-D - 2.5, 6.0 + g * 1.7], [-D + 1, 6.0 + g * 1.5], [0.6, 5.95 + g * 1.15], [D - 0.2, 5.9 + g * 0.85], [D + 0.42, 5.9 + g * 0.5], [D + 0.34, 5.92]]; }, Array(5).fill(NEU));
  for (let l = BOCA + 4; l < FI; l += 4.6) { const p = viaP(l, D + 0.32, 0), q = O.viaAt(l); caixa(M, s0, p, q.tx, q.tz, 0.8, 0.75, -1, 4.6, GRANIT); caixa(M, s0, p, q.tx, q.tz, 0.95, 0.9, 4.6, 4.8, CARREU); }
  { const A = pts.map((_, i) => { const q = viaP(lerp(BOCA - 0.4, FI + 1.5, i / 11), D + 0.33, 0); return [q.x, q.y, q.z]; }); xoc(A.filter((_, i) => i % 3 === 0 || i === 11), 0.8, 0.8, 5.5); const G = glac('tren'); for (let i = 0; i < 11; i++) G.serrell(V(A[i][0], A[i][1] + 5.6, A[i][2]), V(A[i + 1][0], A[i + 1][1] + 5.6, A[i + 1][2]), 2.6, 1.2, i); }
  for (const q of [-1, 1]) { const A = viaP(BOCA - 0.1, q * (w + 1.05), 0), B = viaP(BOCA + 0.8, q * (w + 1.05), 0); MURS.push([A.x, A.y, A.z, B.x, B.y, B.z, 2.0, 0.8, 6.8, 'wall']); }
}
