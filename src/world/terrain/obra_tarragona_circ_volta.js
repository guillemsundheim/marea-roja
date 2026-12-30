// Boveda del circo por la que pasa la calzada: hastiales de sillares con nichos, arcos abiertos a la arena por levante, canon de hormigon romano
// con dos derrumbes por los que entra el sol, arcos fajones, lamparas y las dos portadas. d: metros desde la boca de abajo.
import { MOVIL } from '../../core/device.js';
import { L } from './textures.js';
import { PORTAL_A, PORTAL_B, VAULT, tunnelLamps } from './layout.js';
import { CADENES, MURS, xoc } from './obra_nuria_comu.js';
import { CAR, CIC, FOR, arcada, cami, capsa, h1, megalits, muralla, pedra } from './obra_roma.js';
import { O, T, V, at, clamp, fbm, lerp, per, smoothstep, vareta } from './obra_tarragona_comu.js';
import { dovela, mira, nucli } from './obra_tarragona_circ_comu.js';

const C = O.CIRC, SP = VAULT.spring, TOP = VAULT.top, HT = 4.5, _a = {}; // HT: cota donde los sillares dan paso al hormigon
export const W = (s) => T.sample(s, 0, _a).hw + VAULT.half, yS = (s) => T.sample(s, 0, _a).y, sD = (d) => PORTAL_B - d;
/** Perfil: angulo con cota h, y punto a angulo a metido o m hacia el hueco. */
const ang = (h) => Math.asin(clamp((h - SP) / (TOP - SP), 0, 1) ** (1 / 0.86)), P = (s, a, o = 0) => { const w = W(s); return at(s, w * Math.cos(a) * (1 - o / w), SP + (TOP - SP) * Math.max(0, Math.sin(a)) ** 0.86 * (1 - o / (TOP - SP))); };
const latH = (s, h) => (h <= SP ? W(s) : W(s) * Math.cos(ang(h)));
/** Normal hacia dentro del canon. */
const nor = (s, a) => { const q = T.sample(s, 0, {}), c = Math.cos(a), k = Math.sin(a); return { x: -q.rx * c, y: -k, z: -q.rz * c }; };

/** Vanos: de levante, abiertos a la arena; los demas, nichos ciegos. r: medio ancho; ys: arranque; y0: antepecho. */
const LAMP = tunnelLamps.map((_, i) => PORTAL_A + 4 + i * 11.2), FAIXO = LAMP.map((s) => s + 5.05).filter((s) => s < PORTAL_B - 3), GF = 1.1; // fajones a media distancia entre lamparas
const OBERTS = Array.from({ length: 6 }, (_, i) => ({ c: PORTAL_A + 9.6 + 11.2 * 4 + 5.6 * (i + 1.5), r: 2.15, ys: 1.75, y0: 0.95, obert: true })); // cada fajon cae en un pilar
const NINXOLS = (sd) => LAMP.slice(0, -1).flatMap((s) => [s - 2.8, s + 2.8].map((c) => ({ c, r: 1.6, ys: 1.75, y0: -0.2 }))).filter((b) => b.c > PORTAL_A + 2.5 && b.c < PORTAL_B - 3 && (sd > 0 || PORTAL_B - b.c > C.arcs[1] + 1.6));
const FORATS = C.forats.map(([d, a, b]) => ({ s: sD(d), a, b, R: a + 1.6 }));

/** Megalitos del pie: calcarea dorada, algo rosada. */
export const MEGT = [1.00, 0.88, 0.71];
const FORM = { layer: L.concrete, k: 0.75, tint: [1.02, 0.82, 0.60] }, FERRO = { layer: L.concrete, tint: [0.055, 0.045, 0.036] }, LLUM = { layer: L.concrete, fx: 4, tint: [1, 0.62, 0.30], glow: 26 }, TIRA = { layer: L.concrete, fx: 4, tint: [1, 0.58, 0.26], glow: 7 }, FUSTA = { layer: L.concrete, tint: [0.20, 0.115, 0.062] }, NEGRE = { layer: L.concrete, fx: 5, tint: [0.013, 0.009, 0.005] };
/** Hormigon viejo: manchas, hollin en la clave y chorreo de agua junto a los derrumbes. */
const vell = (s, a, k = 1) => { const n = fbm(s / 5.5, a * 3.1, 3, 301), q = fbm(s / 17, a * 1.3, 2, 302); let f = k * (1 + 0.42 * n) * (1 - 0.20 * smoothstep(0.9, 1.57, Math.min(a, Math.PI - a))), v = 0; for (const o of FORATS) v = Math.max(v, smoothstep(o.a + 4, o.a, Math.abs(s - o.s))); v *= 0.5 + 0.5 * Math.sin(s * 3.1 + a * 2); f *= 1 - 0.22 * v; return per([f * (1 + 0.10 * q - 0.06 * v), f, f * (1 - 0.13 * q - 0.04 * v)], FORM.tint); };
const T3 = (p, h, f = 1) => pedra(p.x, p.y, p.z, h, 9, f);
const _c = V();

// ---------------------------------------------------------------- hastiales
function hastial(M, sd, a, b) {
  const vans = [...(sd < 0 ? OBERTS : []), ...NINXOLS(sd)].sort((x, y) => x.c - y.c), F = (s, h, o = 0) => at(s, sd * (latH(s, h) + o), h), K = CAR.k;
  const pany = (s0, h0, s1, h1_, H0 = HT, H1 = HT, to = 1) => { const q = [F(s0, h0), F(s1, h1_), F(s1, H1), F(s0, H0)], uv = [s0, q[0].y, s1, q[1].y, s1, q[2].y, s0, q[3].y].map((v) => v * K), m = { layer: CAR.layer, tint: T3(q[0], h0 + 0.2, to) }; sd > 0 ? M.quad(s0, q[1], q[0], q[3], q[2], m, [2, 3, 0, 1, 6, 7, 4, 5].map((i) => uv[i])) : M.quad(s0, ...q, m, uv); };
  const columna = (s0, h0, s1, h1_) => { for (const h of MOVIL ? [SP, HT] : [SP, 3.5, HT]) { if (h <= Math.min(h0, h1_) + 1e-3) continue; pany(s0, h0, s1, h1_, h, h); h0 = h1_ = h; } }; // mismas cotas que el pano liso, y el arco con un vertice en cada una: la cara se curva y sin eso quedaban rendijas
  const llis = (s0, s1) => { const n = Math.max(1, Math.round((s1 - s0) / (MOVIL ? 6 : 3))); for (let i = 0; i < n; i++) { const p = lerp(s0, s1, i / n), q = lerp(s0, s1, (i + 1) / n), h = MOVIL ? [-0.2, SP, HT] : [-0.2, 1.1, SP, 3.5, HT]; for (let j = 0; j < h.length - 1; j++) pany(p, h[j], q, h[j], h[j + 1], h[j + 1]); } };
  let u = a; for (const v of vans) { const { c, r, ys, y0, obert } = v, n0 = MOVIL ? 6 : 12, ta = Array.from({ length: n0 + 1 }, (_, i) => Math.PI * (1 - i / n0)); for (const h of MOVIL ? [SP] : [SP, 3.5]) if (h < ys + r) { const t = Math.asin((h - ys) / r); ta.push(t, Math.PI - t); } ta.sort((x, y) => y - x); const n = ta.length - 1, A = ta.map((t) => [c + r * Math.cos(t), ys + r * Math.sin(t)]), fons = (s, h) => (obert ? C.cant - latH(s, h) : 0.5);
    llis(u, c - r); u = c + r; for (let i = 0; i < n; i++) columna(A[i][0], A[i][1], A[i + 1][0], A[i + 1][1]); if (obert) pany(c - r, -0.2, c + r, -0.2, y0, y0);
    const cap = F(c, ys, 0).sub(F(c, ys, 1)), G = (s, h, k) => F(s, h, k ? fons(s, h) : 0), eix = F(c, (y0 + ys) / 2, 0.3), dins = (q) => _c.subVectors(eix, q[0]).clone();
    const fora = [[c - r, y0], ...A, [c + r, y0]]; for (let i = 0; i < fora.length - 1; i++) { const [s0, h0] = fora[i], [s1, h1_] = fora[i + 1], q = [G(s0, h0, 0), G(s1, h1_, 0), G(s1, h1_, 1), G(s0, h0, 1)]; mira(M, q, dins(q), i && i < fora.length - 2 ? FOR : CAR, obert ? 0.95 : 0.62); } // jambas e intrados
    if (obert) { const q = [G(c - r, y0, 0), G(c + r, y0, 0), G(c + r, y0, 1), G(c - r, y0, 1)]; mira(M, q, V(0, 1, 0), CAR, 1.04); }
    else { for (let i = 0; i < n; i++) mira(M, [G(A[i][0], y0, 1), G(A[i + 1][0], y0, 1), G(...A[i + 1], 1), G(...A[i], 1)], cap, CIC, 0.62); }
    const nd = MOVIL ? 7 : 11, e = 0.05, R = (t, q) => F(c - q * Math.cos(t), ys + q * Math.sin(t), -e); for (let i = 0; i < nd; i++) { const p = (Math.PI * i) / nd, q = (Math.PI * (i + 1)) / nd, k = 0.92 + 0.22 * h1(i * 3.7 + c), g = r + 0.5 + (i === (nd - 1) / 2 ? 0.14 : 0); dovela(M, [R(p, r), R(q, r), R(q, g), R(p, g)], cap, i + 2, k * 1.12); }
  }
  llis(u, b);
}

// ---------------------------------------------------------------- canon
/** Angulos de la malla del canon: del arranque del hormigon de un lado al otro. */
const NB = MOVIL ? 10 : 18, A0 = ang(HT), ANG = Array.from({ length: NB + 1 }, (_, i) => lerp(A0, Math.PI - A0, i / NB));
const rugos = (s, a) => (MOVIL ? 0 : (0.09 * fbm(s / 1.9, a * 4.2, 3, 311) + 0.10 * fbm(s / 6.3, a * 1.7, 2, 312)) * smoothstep(A0, A0 + 0.25, Math.min(a, Math.PI - a)));
function cano(M, a, b) {
  const pas = MOVIL ? 4.2 : 1.6, tall = [a, b, ...FORATS.flatMap((o) => [o.s - o.R, o.s + o.R])].sort((x, y) => x - y), S = []; for (let i = 0; i < tall.length - 1; i++) { const n = Math.max(1, Math.round((tall[i + 1] - tall[i]) / pas)); for (let j = 0; j < n; j++) S.push(lerp(tall[i], tall[i + 1], j / n)); } S.push(b);
  const vt = (B, s, a) => B.v(P(s, a, rugos(s, a)), nor(s, a), s * FORM.k, a * W(s) * FORM.k, { layer: FORM.layer, tint: vell(s, a) });
  const rect = FORATS.map((o) => { const lim = Math.acos((o.b + 1.0) / W(o.s)); let i0 = ANG.findIndex((v) => v > lim) - 1; return { ...o, i0, i1: NB - i0 }; });
  for (let i = 0; i < S.length - 1; i++) { const B = M.bucket(S[i]), R = rect.find((o) => S[i] > o.s - o.R - 0.01 && S[i + 1] < o.s + o.R + 0.01), id = [S[i], S[i + 1]].map((s) => ANG.map((x) => vt(B, s, x))); for (let k = 0; k < NB; k++) { if (R && k >= R.i0 && k < R.i1) continue; B.idx.push(id[0][k], id[0][k + 1], id[1][k], id[0][k + 1], id[1][k + 1], id[1][k]); } }
  rect.forEach((o, j) => forat(M, o, S.filter((s) => s > o.s - o.R - 0.01 && s < o.s + o.R + 0.01), vt, j));
}
/** Derrumbe de la clave: del recuadro de la malla al borde roto, el grueso a la vista y un collar de escombro arriba. */
function forat(M, o, S, vt, id) {
  const B = M.bucket(o.s), marc = [], y1 = VAULT.roof + 0.12; for (const s of S) marc.push([s, ANG[o.i0]]); for (let k = o.i0 + 1; k <= o.i1; k++) marc.push([S.at(-1), ANG[k]]); for (const s of S.slice(0, -1).reverse()) marc.push([s, ANG[o.i1]]); for (let k = o.i1 - 1; k > o.i0; k--) marc.push([S[0], ANG[k]]);
  const n = marc.length, dir = marc.map(([s, a]) => { const x = s - o.s, l = W(s) * Math.cos(a), r = Math.hypot(x / o.a, l / o.b); return [x / r, l / r]; }), roto = dir.map(([x, l], i) => { const k = 1 + 0.13 * (h1(i * 2.3 + id * 40) - 0.5) + 0.14 * fbm(x / 1.7, l / 1.7, 2, 320 + id); return [x * k, l * k]; });
  const sa = (x, l) => [o.s + x, Math.acos(clamp(l / W(o.s + x), -1, 1))], mig = roto.map(([x, l], i) => { const [s, a] = marc[i], q = sa(x, l); return [lerp(q[0], s, 0.45), lerp(q[1], a, 0.45)]; }), dins = roto.map(([x, l]) => sa(x, l));
  const I = [marc, mig, dins].map((f) => f.map(([s, a]) => vt(B, s, a))); for (let f = 0; f < 2; f++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.idx.push(I[f][i], I[f + 1][i], I[f][j], I[f][j], I[f + 1][i], I[f + 1][j]); }
  const H = (i, k, h) => { const [x, l] = roto[i % n]; return at(o.s + x * k, l * k, h); }, sota = (i) => P(...dins[i % n], rugos(...dins[i % n])), hs = (i) => sota(i).y - yS(dins[i % n][0]), centre = at(o.s, 0, 10.4);
  for (let i = 0; i < n; i++) { const g = (k, q) => 0.05 * (h1((k % n) * 7.3 + q) - 0.2), F = [sota, (k) => H(k, 1.02 + g(k, 1), lerp(hs(k), y1, 0.42)), (k) => H(k, 1.06 + g(k, 2), lerp(hs(k), y1, 0.78)), (k) => H(k, 1.09 + g(k, 3), y1 + 0.12), (k) => H(k, 1 + 2.4 / Math.hypot(...roto[k % n]), y1)];
    for (let f = 0; f < 4; f++) { const q = [F[f](i), F[f](i + 1), F[f + 1](i + 1), F[f + 1](i)]; mira(M, q, f < 3 ? _c.subVectors(centre, q[0]).setY(f === 2 ? 0.2 : 0).clone() : V(0, 1, 0), f === 1 ? CIC : FOR, (f < 3 ? 0.95 : 0.8) * (0.85 + 0.3 * h1(i * 1.9 + f)), f === 1 ? [1.3, 1.06, 0.8] : undefined); } }
}

/** Arcos fajones de dovelas sobre pilastras; el que cruza el derrumbe se queda entero, en el aire. */
function faixons(M) {
  const n = MOVIL ? 17 : 21, o = 0.30, A1 = 0.0; for (const s0 of FAIXO) { const s1 = s0 + GF, m = (s0 + s1) / 2, dalt = FORATS.some((f) => Math.abs(f.s - m) < f.a + 0.6);
    for (let i = 0; i < n; i++) { const a = lerp(A1, Math.PI - A1, i / n), b = lerp(A1, Math.PI - A1, (i + 1) / n), k = 0.90 + 0.24 * h1(i * 5.1 + s0), q = (s, g) => [P(s, a, g), P(s, b, g)], [p0, p1] = q(s0, o), [r0, r1] = q(s1, o), [e0, e1] = q(s0, -0.35), [f0, f1] = q(s1, -0.35), t = nor(m, (a + b) / 2), tx = T.sample(m, 0, {});
      dovela(M, [p0, p1, r1, r0], V(t.x, t.y, t.z), i, k * 1.10); dovela(M, [p0, p1, e1, e0], V(-tx.tx, 0, -tx.tz), i, k); dovela(M, [r0, r1, f1, f0], V(tx.tx, 0, tx.tz), i, k); if (dalt) mira(M, [e0, e1, f1, f0], V(0, 1, 0), FOR, k); }
    for (const sd of [-1, 1]) if (!(sd < 0 && OBERTS.some((v) => Math.abs(v.c - m) < v.r + 0.4))) { const w = W(m), g = 0.14; M.box(m, sd * (w - g / 2 + 0.1), SP / 2 - 0.1, [GF, g + 0.2, SP + 0.2], { layer: CAR.layer, tint: T3(at(m, sd * w, 1), 1.2) }); M.box(m, sd * (w - 0.14), SP + 0.13, [GF + 0.24, 0.42, 0.26], { layer: CAR.layer, tint: [1.02, 1, 0.96] }); } }
}

/** Imposta corrida, luz rasante al pie y lamparas: corona de hierro colgada de un tirante de pared a pared. */
function llums(M, a, b) {
  const st = { step: MOVIL ? 6 : 3 }, imp = { layer: CAR.layer, tint: [1.02, 0.99, 0.94] };
  for (const sd of [-1, 1]) { const f = (p) => (sd > 0 ? p : p.map(([l, h]) => [-l, h]).reverse()); M.ribbon(a, b, (s) => { const w = latH(s, HT); return f([[w + 0.02, HT - 0.22], [w - 0.10, HT - 0.18], [w - 0.17, HT - 0.02], [w - 0.17, HT + 0.08], [w + 0.03, HT + 0.14]]); }, Array(4).fill(imp), st); M.ribbon(a + 1.6, b - 1.6, (s) => { const w = W(s); return f([[w - 0.02, 0.26], [w - 0.05, 0.27], [w - 0.05, 0.31], [w - 0.02, 0.32]]); }, [null, TIRA, null], st); }
  for (const s of LAMP) { const h = 7.95, l = W(s) * Math.cos(ang(h)) + 0.1, y = VAULT.llum - 0.35, r = 0.78, k = MOVIL ? 5 : 8, q = T.sample(s, 0, {}), c = at(s, 0, y), pt = (i, R, dy = 0) => { const t = (i / k) * 6.2832; return V(c.x + R * Math.cos(t), c.y + dy, c.z + R * Math.sin(t)); };
    vareta(M, s, at(s, -l, h), at(s, l, h), 0.07, 0.07, FERRO); vareta(M, s, at(s, 0, h), at(s, 0, y + 0.55), 0.05, 0.05, FERRO);
    for (let i = 0; i < k; i++) { vareta(M, s, pt(i, r), pt(i + 1, r), 0.05, 0.13, FERRO); if (!(i % 2)) vareta(M, s, pt(i, r, 0.05), V(c.x, c.y + 0.58, c.z), 0.03, 0.03, FERRO); const p = pt(i, r, 0.17), e = 0.075; M.hexa(s, [-e, e].flatMap((dy) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => V(p.x + (q.tx * u + q.rx * v) * e, p.y + dy * 1.5, p.z + (q.tz * u + q.rz * v) * e))), LLUM); } }
}

// ---------------------------------------------------------------- portadas
/** Rosca de dovelas sobre el perfil de la boveda, en el plano s, saliendo o m hacia d. g0, g1: del intrados hacia fuera. */
function rosca(M, s, d, g0, g1, o0, o1, n, f = 1) {
  const q = T.sample(s, 0, {}), N = V(q.tx * d, 0, q.tz * d), X = (a, g, o) => { const p = P(s, a, -g); return p.addScaledVector(N, o); };
  for (let i = 0; i < n; i++) { const a = (Math.PI * i) / n, b = (Math.PI * (i + 1)) / n, k = f * (0.82 + 0.36 * h1(i * 4.3 + g0 * 9 + s)), r = g1 + 0.10 * (h1(i * 2.9 + s) - 0.5) * (MOVIL ? 0 : 1); dovela(M, [X(a, g0, o1), X(b, g0, o1), X(b, r, o1), X(a, r, o1)], N, i + 1, k * 1.08); const t = nor(s, (a + b) / 2), I = V(t.x, t.y, t.z); dovela(M, [X(a, g0, o1), X(b, g0, o1), X(b, g0, o0), X(a, g0, o0)], I, i + 1, k * 0.9); mira(M, [X(a, r, o0), X(b, r, o0), X(b, r, o1), X(a, r, o1)], I.clone().negate(), CAR, k * 0.9); }
  for (const l of [-1, 1]) { const b = [g0, g1].map((g) => l * (W(s) + g)), p = (g, h, o) => at(s, g, h).addScaledVector(N, o); mira(M, [p(b[0], -0.3, o1), p(b[1], -0.3, o1), p(b[1], SP, o1), p(b[0], SP, o1)], N, CAR, f * 0.92); mira(M, [p(b[0], -0.3, o0), p(b[0], -0.3, o1), p(b[0], SP, o1), p(b[0], SP, o0)], V(-q.rx * l, 0, -q.rz * l), CAR, f * 0.9); mira(M, [p(b[1], -0.3, o0), p(b[1], -0.3, o1), p(b[1], SP, o1), p(b[1], SP, o0)], V(q.rx * l, 0, q.rz * l), CAR, f * 0.8); }
}
const pt = (s, l) => { const p = at(s, l, 0); return [p.x, p.z]; };

/** Boca de la plaza: la arcada de la fachada del circo cierra el fondo; el arco de la calzada y tres mas a cada lado, entre pilastras toscanas. */
export const SEMI_A = 32;
function portadaPlaca(M) {
  const s = PORTAL_A - 1.9, y = yS(s), G = 1.4, CL = [1.24, 1.21, 1.13], ALT = 12.2,  cam = cami([pt(s, -SEMI_A), pt(s, SEMI_A)]), U = (l) => l + SEMI_A, r = W(s), arcs = [13.6, 20.2, 26.8].flatMap((l) => [-l, l]), pils = [10.6, 16.9, 23.5, 30.1].flatMap((l) => [-l, l]), RA = 2.35, YA = 3.55, off = G / 2, terra = () => y - 0.15;
  muralla(M, cam, { alt: () => y + ALT - 0.1, peu: terra, gruix: G, id: 31, dos: false, menjat: 0, relleu: MOVIL ? 0 : 0.45, pedac: 0.12, buits: [{ u0: U(-r) - 0.7, u1: U(r) + 0.7, y0: y - 2, y1: y + TOP + 0.85, arc: 1 }, ...arcs.map((l) => ({ u0: U(l) - RA - 0.15, u1: U(l) + RA + 0.15, y0: y - 2, y1: y + YA + RA + 0.15, arc: 1 }))] });
  rosca(M, s, -1, -0.07, 1.05, -G / 2 - 1.3, off + 0.10, MOVIL ? 15 : 27, 1.12); rosca(M, s, -1, 1.05, 1.42, 0, off + 0.22, MOVIL ? 15 : 27, 1.25);
  // pas: los dos arcos de al lado de la calzada estan abiertos y a oscuras; por ahi sale y entra la cohorte
  for (const l of arcs) { const u = U(l), pas = Math.abs(l) < 14, fons = pas ? -0.62 : off - 0.9; arcada(M, cam, u, y + YA, RA, { off, dv: 0.72, n: MOVIL ? 9 : 13, surt: 0.07, fons: off - fons, clau: 0.18, to: CL }); for (const sg of [-1, 1]) { const a = u + sg * RA, q = [punt3(cam, a, off, y - 0.2), punt3(cam, a, fons, y - 0.2), punt3(cam, a, fons, y + YA), punt3(cam, a, off, y + YA)], f = cam.at(u); mira(M, q, V(-f.dx * sg, 0, -f.dz * sg), CAR, 0.78); capsa(M, cam, a - (sg > 0 ? 0 : 0.72), a + (sg > 0 ? 0.72 : 0), y - 0.2, y + YA, off - 0.02, off + 0.07, CAR, { to: CL }); capsa(M, cam, a - (sg > 0 ? 0.08 : 0.82), a + (sg > 0 ? 0.82 : 0.08), y + YA - 0.05, y + YA + 0.22, off - 0.02, off + 0.18, CAR, { f: 1.08, to: CL }); }
    // fondo: porton de madera con montante de reja y la luz de dentro
    const N = cam.at(u), cap = V(N.nx, 0, N.nz), q = (u0, u1, h0, h1_, o) => [punt3(cam, u0, o, y + h0), punt3(cam, u1, o, y + h0), punt3(cam, u1, o, y + h1_), punt3(cam, u0, o, y + h1_)]; mira(M, q(u - RA, u + RA, -0.2, YA + RA, fons), cap, pas ? NEGRE : CIC, pas ? 1 : 0.55); if (pas) continue; mira(M, q(u - 1.35, u + 1.35, 3.0, 3.75, fons + 0.05), cap, { layer: L.concrete, fx: 4, tint: [1, 0.66, 0.34], glow: 1.6 }, 1); for (let i = 0; i < 4; i++) capsa(M, cam, u - 1.35 + i * 0.68, u - 1.35 + i * 0.68 + 0.64, y - 0.1, y + 2.95, fons, fons + 0.13, FUSTA, { f: 0.9 + 0.2 * h1(i + l) }); capsa(M, cam, u - 1.5, u + 1.5, y + 2.95, y + 3.08, fons, fons + 0.2, CAR); capsa(M, cam, u - 1.5, u + 1.5, y + 3.72, y + 3.9, fons, fons + 0.2, CAR); if (!MOVIL) for (let i = 0; i < 7; i++) capsa(M, cam, u - 1.2 + i * 0.4 - 0.02, u - 1.2 + i * 0.4 + 0.02, y + 3.05, y + 3.75, fons + 0.06, fons + 0.11, FERRO); }
  for (const l of pils) { const u = U(l), p = 0.62, h = 8.0; capsa(M, cam, u - p - 0.14, u + p + 0.14, y - 0.3, y + 0.75, off - 0.02, off + 0.52, CAR, { f: 0.95, to: CL }); capsa(M, cam, u - p, u + p, y + 0.75, y + h, off - 0.02, off + 0.36, CAR, { f: 1.05, to: CL }); capsa(M, cam, u - p - 0.07, u + p + 0.07, y + h, y + h + 0.16, off, off + 0.44, CAR, { to: CL }); capsa(M, cam, u - p - 0.17, u + p + 0.17, y + h + 0.16, y + h + 0.52, off, off + 0.58, CAR, { f: 1.1, to: CL }); }
  const lin = (h0, h1_, o, f) => { for (const [a, b] of [[-SEMI_A, -9.8], [9.8, SEMI_A]]) capsa(M, cam, U(a), U(b), y + h0, y + h1_, off - 0.02, off + o, CAR, { f, to: CL }); }; lin(8.52, 9.1, 0.38, 1.0); lin(9.1, 9.34, 0.62, 1.1); // entablamento, cortado por el arco grande
  for (const [h0, h1_, o, f] of [[ALT - 0.8, ALT - 0.52, 0.2, 1], [ALT - 0.52, ALT - 0.16, 0.55, 1.1], [ALT - 0.16, ALT, 0.38, 0.98]]) capsa(M, cam, 0, cam.L, y + h0, y + h1_, off - 0.02, off + o, CAR, { f, to: CL }); mira(M, [punt3(cam, 0, -G, y + ALT), punt3(cam, 0, off + 0.38, y + ALT), punt3(cam, cam.L, off + 0.38, y + ALT), punt3(cam, cam.L, -G, y + ALT)], V(0, 1, 0), FOR, 0.9);
  const L3 = (l0, l1) => { const a = at(s, l0, 0), b = at(s, l1, 0); return [[a.x, a.y, a.z], [b.x, b.y, b.z]]; }; for (const q of [-1, 1]) xoc(L3(q * (r + 0.7), q * SEMI_A), G + 0.5, 0.5, 7);
  // muretes que abocinan la entrada: cortos, para que quien llega por las terrazas no quede encerrado entre ellos y la fachada; abiertos y con la punta en tajamar, porque quien roza el borde derrapando daria de morros en un canto plano
  for (const sd of [-1, 1]) aleta(M, sd, PORTAL_A - 7.8, PORTAL_A - 2.6, (e) => VAULT.half + 3.5 * (1 - e) ** 1.25, (e) => 0.55 + 0.75 * smoothstep(0, 0.35, e), sd * 7 + 40, 0.4);
}
const punt3 = (c, u, o, y) => { const p = c.at(u); return V(p.x + p.nx * o, y, p.z + p.nz * o); };

/** Murete que acompana hasta la jamba: cara a e(k) m del borde de la calzada (k: 0 en la punta, 1 en la boca) y alto h(k). El choque es la misma linea. */
function aleta(M, sd, a, b, e, h, id, gruix = 0.7) {
  const k = (s) => clamp((s - a) / (b - a), 0, 1), f = (s) => W(s) - VAULT.half + e(k(s)), n = Math.ceil((b - a) / 1.7), S = Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)), cap = (l) => { const p = T.sample(a, 0, {}); return V(p.rx * l, 0, p.rz * l); };
  for (let i = 0; i < n; i++) { const [s, t] = [S[i], S[i + 1]], H0 = h(k(s)), H1 = h(k(t)), q = (s, o, y) => at(s, sd * (f(s) + o), y), kk = 0.94 + 0.14 * h1(i * 3.1 + id); mira(M, [q(s, 0, -0.3), q(t, 0, -0.3), q(t, 0, H1 - 0.14), q(s, 0, H0 - 0.14)], cap(-sd), CAR, kk); mira(M, [q(s, gruix, -0.6), q(t, gruix, -0.6), q(t, gruix, H1), q(s, gruix, H0)], cap(sd), CAR, kk); mira(M, [q(s, -0.05, H0), q(t, -0.05, H1), q(t, gruix + 0.04, H1), q(s, gruix + 0.04, H0)], V(0, 1, 0), CAR, 1.06); mira(M, [q(s, -0.05, H0 - 0.16), q(t, -0.05, H1 - 0.16), q(t, -0.05, H1), q(s, -0.05, H0)], cap(-sd), CAR, 1.08); }
  { const p = T.sample(b, 0, {}), q = (o, y) => at(b, sd * (f(b) + o), y), H = h(1); mira(M, [q(-0.05, -0.4), q(gruix, -0.4), q(gruix, H), q(-0.05, H)], V(p.tx, 0, p.tz), CAR, 0.96); }
  { const p = T.sample(a, 0, {}), q = (s, o, y) => at(s, sd * (f(s) + o), y), H = h(0), c = a - 1, m = gruix * 0.75, dins = [-0.05, m - 0.07], fora = [gruix + 0.04, m + 0.07], cara_ = ([o, z], l) => mira(M, [q(a, o, -0.4), q(c, z, -0.4), q(c, z, H - 0.08), q(a, o, H)], V(p.rx * l - p.tx * 0.4, 0, p.rz * l - p.tz * 0.4), CAR, 0.98);
    cara_(dins, -sd); cara_(fora, sd); mira(M, [q(c, dins[1], -0.4), q(c, fora[1], -0.4), q(c, fora[1], H - 0.08), q(c, dins[1], H - 0.08)], V(-p.tx, 0, -p.tz), CAR, 0.96); mira(M, [q(a, dins[0], H), q(a, fora[0], H), q(c, fora[1], H - 0.08), q(c, dins[1], H - 0.08)], V(0, 1, 0), CAR, 1.06);
    const z = (s, o) => { const r = at(s, sd * (f(s) + o), 0); return [r.x, r.y, r.z]; }; xoc([z(a + 0.25, 0.12), z(c, m), z(a + 0.25, gruix - 0.12)], 0.24, 0.4, 1.05); }
  CADENES.push([a + 0.1, b + 0.6, sd, f, -0.4, (s) => Math.max(1.0, h(k(s))) + 0.05, gruix, 'wall', 2]);
}

/** Boca de abajo: la cabecera en ruinas, con la rosca doble a la vista, el pie de megalitos y el remate comido. */
function portadaCap(M) {
  const s = PORTAL_B + 0.4, y = yS(s), G = 2.4, SM = 14.7, cam = cami([pt(s, SM), pt(s, 0), pt(s, -SM)]), r = W(s), peu = (u) => { const p = cam.at(u); return Math.min(y + 2.2, T.heightAt(p.x + p.nx * 2.2, p.z + p.nz * 2.2)); };
  const buit = { u0: SM - r - 0.75, u1: SM + r + 0.75, y0: y - 2, y1: y + TOP + 0.9, arc: 1 }, alt = (u) => y + 12.7 + 1.1 * fbm(u / 5.5, 2, 3, 331) + 1.5 * smoothstep(5, 1.5, u) + 0.9 * smoothstep(24, 28, u);
  muralla(M, cam, { alt, peu, gruix: G, id: 33, ciclop: 0, menjat: 1.1, pedac: 0.9, buits: [buit], relleu: MOVIL ? 0.3 : 0.7 }); megalits(M, cam, { peu, alt: 1.55, off: G / 2, id: 34, buits: [buit], bomb: 0.34, to: MEGT }); nucli(M, cam, alt, G, 35);
  rosca(M, s, 1, -0.07, 0.95, -G / 2 - 0.3, G / 2 + 0.24, MOVIL ? 13 : 23, 1.10); rosca(M, s, 1, 0.95, 1.65, 0.2, G / 2 + 0.10, MOVIL ? 17 : 33, 0.84);
  const L3 = (l0, l1) => { const a = at(s, l0, 0), b = at(s, l1, 0); return [[a.x, a.y, a.z], [b.x, b.y, b.z]]; }; for (const q of [-1, 1]) xoc(L3(q * (r + 1.1), q * (SM - 0.2)), G + 0.3, 0.5, 9);
  aletaCap(M);
}
function aletaCap(M) { // restos bajos a los dos lados de la salida, abiertos hacia fuera
  const g = (sd, l, e1, h0, hf = 0.75) => { const a = PORTAL_B + 1.5, b = a + l, k = (s) => clamp((s - a) / l, 0, 1), f = (s) => W(s) + e1 * k(s) ** 1.5, H = (s) => lerp(h0, hf, k(s)), n = Math.ceil(l / 1.5); for (let i = 0; i < n; i++) { const s0 = lerp(a, b, i / n), s1 = lerp(a, b, (i + 1) / n), h = H((s0 + s1) / 2) + 0.35 * (h1(i * 3.3 + sd) - 0.5), q = (s, o, y) => at(s, sd * (f(s) + o), y), p = T.sample(s0, 0, {}), R = V(p.rx * sd, 0, p.rz * sd), kk = 0.92 + 0.2 * h1(i * 7 + sd); mira(M, [q(s0, 0, -0.4), q(s1, 0, -0.4), q(s1, 0, h), q(s0, 0, h)], R.clone().negate(), CAR, kk); mira(M, [q(s0, 1.0, -0.8), q(s1, 1.0, -0.8), q(s1, 1.0, h), q(s0, 1.0, h)], R, CAR, kk); mira(M, [q(s0, 0, h), q(s1, 0, h), q(s1, 1, h), q(s0, 1, h)], V(0, 1, 0), FOR, 0.95); mira(M, [q(s1, 0, -0.8), q(s1, 1, -0.8), q(s1, 1, h), q(s1, 0, h)], V(p.tx, 0, p.tz), CAR, kk * 0.95); }
    CADENES.push([a - 1.6, b, sd, f, -0.4, (s) => Math.max(1.0, H(s)), 0.95, 'wall', 2]); };
  g(-1, 4.6, 1.2, 2.6); g(1, 10.3, 2.0, 3.0, 2.9); // la de la derecha muere dentro del muro de la bajada
}

// ---------------------------------------------------------------- por fuera
/** Lienzos que cierran la meseta de la cubierta y, por levante, la pared calada que da a la arena; con el suelo de esa franja. */
function fora(M) {
  const E = 15.4, a = PORTAL_A - 0.4, b = PORTAL_B - 0.6, serie = (s0, s1, l) => { const n = Math.max(1, Math.round(Math.abs(s1 - s0) / 5)); return Array.from({ length: n + 1 }, (_, i) => pt(lerp(s0, s1, i / n), l)); };
  const munta = (pts, op) => { const cam = cami(pts), _p = {}, alt = (u) => { const q = cam.at(u); return T.project(q.x, q.z, _p).y + VAULT.roof + 0.45; }, peu = (u) => { const q = cam.at(u); return T.heightAt(q.x + q.nx * 2.4, q.z + q.nz * 2.4); }; muralla(M, cam, { alt, peu, gruix: 1.1, dos: false, menjat: 0.25, relleu: 0, pas: 6, caps: false, ...op }); return cam; };
  munta(serie(a, b, E), { id: 41 }); munta(serie(sD(C.arcs[1] + 0.4), a, -E), { id: 42 });
  // pared calada: cara exterior a `cant` m del eje, con sus roscas
  const s0 = sD(C.arcs[0] - 0.4), s1 = sD(C.arcs[1] + 0.4), pts = [pt(s0, -E), ...serie(s0, s1, -C.cant), pt(s1, -E)], ac = [0]; for (let i = 1; i < pts.length; i++) ac.push(ac[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const uS = (s) => { const [x, z] = pt(s, -C.cant); let best = 1e9, u = 0; for (let i = 1; i < pts.length; i++) { const [p, q] = [pts[i - 1], pts[i]], dx = q[0] - p[0], dz = q[1] - p[1], t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z); if (d < best) { best = d; u = lerp(ac[i - 1], ac[i], t); } } return u; };
  const V0 = OBERTS.map((v) => ({ ...v, u: uS(v.c), y: at(v.c, -C.cant, 0).y })), cam = munta(pts, { id: 43, gruix: 0.02, menjat: 0.5, to: [1.5, 1.5, 1.5], buits: V0.map((v) => ({ u0: v.u - v.r - 0.1, u1: v.u + v.r + 0.1, y0: v.y - 1, y1: v.y + v.ys + v.r + 0.1, arc: 1 })) });
  for (const v of V0) { arcada(M, cam, v.u, v.y + v.ys, v.r, { off: 0.01, dv: 0.75, n: MOVIL ? 9 : 13, surt: 0.07, fons: 0.3, clau: 0.15 }); const q = (u, y) => punt3(cam, u, 0.03, y); mira(M, [q(v.u - v.r - 0.12, T.LLOC.CIRC.y - 0.4), q(v.u + v.r + 0.12, T.LLOC.CIRC.y - 0.4), q(v.u + v.r + 0.12, v.y + v.y0), q(v.u - v.r - 0.12, v.y + v.y0)], V(cam.at(v.u).nx, 0, cam.at(v.u).nz), CAR, 0.95); }
  // la meseta acaba en un remate de losas que tapa el canto de la malla
  const top = VAULT.roof + 0.16; for (const [l0, l1, p, q] of [[-C.cant - 0.12, -C.cant + 2.2, s1, s0], [-E - 0.6, -E + 2.8, a, s1], [E - 2.8, E + 0.6, a, b]]) M.ribbon(p, q, () => [[l0, top], [l1, top]], [{ layer: L.dirt, tint: [0.80, 0.76, 0.68] }], { step: 5 });
  munta(serie(sD(3), s0, -E), { id: 44 }); for (const s of [s0, s1]) M.box(s, -E, VAULT.roof / 2 - 1.2, [0.7, 0.7, VAULT.roof + 3.2], { layer: CAR.layer, tint: [1.02, 1, 0.95] }); // esquinas de refuerzo
 
  for (const [p, q] of [[s0 - 0.3, s0 + 6], [s1 - 6, s1 + 0.3]]) M.ribbon(p, q, () => [[-E - 0.5, top - 0.03], [-C.cant + 0.4, top - 0.03]], [{ layer: L.dirt, tint: [0.80, 0.76, 0.68] }], { step: 4 });
  // suelo de la franja sin malla
  const n = MOVIL ? 6 : 12, R = [-9.3, -12.6, -15.9], col = { layer: L.dirt, tint: [1, 1, 1] }, g = (s, l) => { const p = at(s, l, 0); p.y = Math.abs(l) < 10 ? C.y : T.heightAt(p.x, p.z); p.y += 0.012; return p; }; for (let i = 0; i < n; i++) { const p = lerp(s1 - 1.2, s0 + 1.2, i / n), q = lerp(s1 - 1.2, s0 + 1.2, (i + 1) / n); for (let j = 0; j < 2; j++) { const Q = [g(p, R[j]), g(q, R[j]), g(q, R[j + 1]), g(p, R[j + 1])]; mira(M, Q, V(0, 1, 0), { ...col, k: 1 }); M.addSolid(Q, [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]); } }
}

// ---------------------------------------------------------------- choques
/** Paredes en cadena, lisas de boca a boca; donde los arcos, antepecho y pilares. El canon, en malla gruesa, para la camara y los que vuelan. */
function xocsVolta(M) {
  const cara = (s) => W(s) - 0.13, [d0, d1] = C.arcs, a = sD(d1), b = sD(d0); CADENES.push([PORTAL_A - 2.6, PORTAL_B + 1.5, 1, cara, -0.3, 4.4, 1.4, 'wall', 5], [PORTAL_A - 2.6, a, -1, cara, -0.3, 4.4, 1.4, 'wall', 5], [b, PORTAL_B + 1.5, -1, cara, -0.3, 4.4, 1.4, 'wall', 5], [a - 0.3, b + 0.3, -1, cara, -0.5, 1.15, 2.6, 'wall', 5]);
  const V0 = OBERTS.slice().sort((x, y) => x.c - y.c), vora = [a, ...V0.flatMap((v) => [v.c - v.r, v.c + v.r]), b]; for (let i = 0; i < vora.length; i += 2) { const m = (vora[i] + vora[i + 1]) / 2, l = (vora[i + 1] - vora[i]) / 2, w = (W(m) + C.cant) / 2 + 0.05, p = at(m - l, -w, 0), q = at(m + l, -w, 0); MURS.push([p.x, p.y, p.z, q.x, q.y, q.z, C.cant - W(m) - 0.15, 0.4, 5, 'wall']); }
  const n = 6, S = Math.ceil((PORTAL_B - PORTAL_A + 3) / 8), pts = [], idx = []; for (let i = 0; i <= S; i++) { const s = lerp(PORTAL_A - 2.6, PORTAL_B + 1.5, i / S); for (let k = 0; k <= n; k++) pts.push(P(s, lerp(ang(4.2), Math.PI - ang(4.2), k / n))); if (i) for (let k = 0; k < n; k++) { const o = (i - 1) * (n + 1) + k, q = o + n + 1; idx.push(o, o + 1, q, o + 1, q + 1, q); } } M.addSolid(pts, idx);
}

export function build(M) {
  const a = PORTAL_A - 2.6, b = PORTAL_B + 1.3; hastial(M, 1, a, b); hastial(M, -1, a, b); cano(M, a, b); faixons(M); llums(M, a, b); portadaPlaca(M); portadaCap(M); fora(M); xocsVolta(M);
}
/** Tapa de sombra para el movil, donde la obra no la da: la cubierta con sus dos derrumbes. */
export function ombra() {
  const pos = [], idx = [], h = VAULT.roof - 0.4, S = [PORTAL_A - 2.6], Lt = [-9.5, -4, -2.2, 2.2, 4, 14]; for (const o of FORATS.slice().sort((x, y) => x.s - y.s)) S.push(o.s - o.a, o.s + o.a); S.push(PORTAL_B + 1.3); const Q = []; for (let i = 0; i < S.length - 1; i++) { const n = Math.max(1, Math.round((S[i + 1] - S[i]) / 12)); for (let j = 0; j < n; j++) Q.push([lerp(S[i], S[i + 1], j / n), lerp(S[i], S[i + 1], (j + 1) / n)]); }
  for (const [p, q] of Q) for (let j = 0; j < Lt.length - 1; j++) { const m = (p + q) / 2, l = (Lt[j] + Lt[j + 1]) / 2; if (FORATS.some((o) => Math.abs(m - o.s) < o.a && Math.abs(l) < o.b)) continue; const k = pos.length / 3; for (const [s, x] of [[p, Lt[j]], [q, Lt[j]], [q, Lt[j + 1]], [p, Lt[j + 1]]]) { const v = at(s, x, h); pos.push(v.x, v.y, v.z); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  return { pos, idx };
}
