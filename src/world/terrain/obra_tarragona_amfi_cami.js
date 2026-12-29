// El atajo por el anfiteatro: rampa de losas gastadas por la grada del monte, boquete de sillares en la del mar con su arco roto
// y paso bajo la via, de estribos de canteria y jacenas de palastro.
import { solera, xoc } from './obra_nuria_comu.js';
import { arcada, cami, cara, muralla } from './obra_roma.js';
import { A, CAR, L, MITATS, MOVIL, O, P, PE, PI, PX, Q, UP, V, bloc, clamp, eix, fbm, ferro, h1, lerp, per, q4, smoothstep, terra, tria, uvS } from './obra_tarragona_amfi_comu.js';

const CARA = 7.08, G = 1.1, VIA = O.via(30, 52), YB = VIA.y - 0.82; // YB: asiento de las jacenas
/** Indice del eje donde cruza la elipse separada d m por el lado del mar. */
const uMar = (d) => { for (let i = 104; i < 150; i++) { const a = O.elip(Q.pts[i][0], Q.pts[i][1]).d, b = O.elip(Q.pts[i + 1][0], Q.pts[i + 1][1]).d; if (a <= d && b > d) return i + (d - a) / (b - a); } return 150; };
export const U = { arena: uMar(0), arc0: uMar(8.8), arc1: uMar(12.6) };

/** Muros del boquete: del podio al estribo, en embudo por el lado de la arena. */
export function boquet() {
  tria('cami');
  for (const sg of [-1, 1]) {
    const eds = [], t = MITATS[sg > 0 ? 0 : 1][sg > 0 ? 0 : 1], k0 = PE(t(-0.1), -0.12, 0), fi = (() => { for (let u = U.arena; u < 145; u += 0.1) { const p = PX(u, sg * CARA); const v = O.via(p.x, p.z); if (v.side > 0 && v.d > 4.05) return u; } return 140; })();
    eds.push([k0.x, k0.z]); for (let u = U.arena + 0.4; u < fi - 0.6; u += 1.1) { const c = PX(u, 0), d = O.elip(c.x, c.z).d, p = PX(u, sg * (CARA + O.embut(0, 1, d))); eds.push([p.x, p.z]); } { const p = PX(fi, sg * CARA); eds.push([p.x, p.z]); }
    // cara vista a la derecha de la marcha: la de la derecha se recorre del mar a la arena
    const cares = sg > 0 ? eds.slice().reverse() : eds, C0 = cami(cares), n = cares.length, eixos = cares.map((_, i) => { const q = C0.at(clamp(i === 0 ? 0 : i === n - 1 ? C0.L - 1e-4 : longitud(cares, i), 0, C0.L - 1e-4)); return [q.x - q.nx * G / 2, q.z - q.nz * G / 2]; }), C = cami(eixos);
    const alt = (u) => { const q = C.at(clamp(u, 0, C.L - 1e-3)), e = O.elip(q.x, q.z), R = A.repla + O.files(e.c, e.s), v = O.via(q.x, q.z), ix = eix(q.x, q.z, 100), fora = PX(ix.u, sg * 9.8), g = terra(fora.x, fora.z), r = h1(Math.round(u / 1.1) * 3.3 + sg);
      if (v.d < 4.3) return YB; const grada = Math.max(A.y + 2.25, 11.95 + 0.5 * Math.max(0, e.d)), camp = Math.max(ix.y + 0.9, g + 0.35 + 0.3 * r); return e.d < R - 0.5 ? grada + 0.25 * (r - 0.3) : lerp(O.cim(O.files(e.c, e.s)) + 0.5 * r, camp, smoothstep(R + 1.0, R + 3.6, e.d)); };
    muralla(P, C, { alt, peu: (u) => { const q = C.at(clamp(u, 0, C.L - 1e-3)); return eix(q.x, q.z, 100).y; }, gruix: G, id: 41 + sg, menjat: 0.55, relleu: MOVIL ? 0.25 : 0.9, pedac: 0.12, to: [1.04, 0.98, 0.90], pas: MOVIL ? 5 : 2.2 });
    const ch = []; for (let u = 0; ; u += 3.4) { const q = C.at(Math.min(C.L - 1e-3, u)); ch.push([q.x, 0, q.z]); if (u >= C.L) break; }
    for (let i = 0; i < ch.length - 1; i++) { const [a, b] = [ch[i], ch[i + 1]], y = Math.min(eix(a[0], a[2], 100).y, eix(b[0], b[2], 100).y) - 0.4, um = (i + 0.5) * 3.4; xoc([[a[0], y, a[2]], [b[0], y, b[2]]], G, 0, Math.max(1.3, Math.min(alt(um), alt(Math.min(C.L, um + 1))) - y - 0.1)); }
  }
}
const longitud = (p, i) => { let l = 0; for (let k = 1; k <= i; k++) l += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); return l; };

/** Arco rebajado y roto que aun salva el boquete: se ve el mar por debajo. */
export function arc() {
  tria('cami'); const uc = (U.arc0 + U.arc1) / 2, y = Q.pts[Math.round(uc)][2], ll = CARA + 0.55, clau = y + 9.3, ys = y + 4.6, h = clau - ys, r = (ll * ll + h * h) / (2 * h), yc = clau - r, ti = Math.acos(ll / r), dv = 0.85, W = 1.9;
  const a = PX(uc, 9.6), b = PX(uc, -9.6), C = cami([[b.x, b.z], [a.x, a.z]]), cu = C.L / 2, q0 = C.at(cu), seg = MOVIL ? 13 : 21; // mirando a la arena
  for (const sg of [1, -1]) arcada(P, C, cu, yc, r, { off: W, dv, n: seg, surt: 0.05, fons: W, t0: ti, t1: PI - ti, sg, to: [1.0, 0.95, 0.86], ombra: 0.55 });
  // relleno sobre la rosca, comido a trozos
  const N = MOVIL ? 12 : 24, top = (i) => { const l = Math.abs(i / N - 0.5) * 2; return clau + dv + 0.55 + 1.0 * fbm(i * 0.55, 2.2, 3, 91) - 0.5 * (1 - l); }, tr = (l) => { const x = Math.min(Math.abs(l), (r + dv) * 0.999); return Math.abs(l) > (r + dv) * Math.cos(ti) ? yc + (r + dv) * Math.sin(ti) - 1.2 : yc + Math.sqrt((r + dv) ** 2 - x * x); };
  const w0 = 8.5; for (let i = 0; i < N; i++) { const l0 = lerp(-w0, w0, i / N), l1 = lerp(-w0, w0, (i + 1) / N), t = Math.round(top(i + 0.5) / 0.3) * 0.3, m = i % 5 === 2 ? { layer: L.masonry, k: 0.5 } : CAR; for (const o of [W, -W]) cara(P, C, cu + l0, cu + l1, [tr(l0) - 0.02, tr(l1) - 0.02], [t, t], o, m, { peu: clau - 6, cim: t, f: 0.95, sg: Math.sign(o) });
    const f = (l, o, y) => { const q = C.at(cu + l); return V(q.x + q.nx * o, y, q.z + q.nz * o); }, c = [1.05, 0.96, 0.82]; q4(f(l0, -W, t), f(l0, W, t), f(l1, W, t), f(l1, -W, t), { layer: L.masonry, sand: 0.3 }, [0, 0, 1.6, 0, 1.6, 0.4, 0, 0.4], UP, Array(4).fill(c));
    for (const [l, k, d] of [[l0, i - 1, -1], [l1, i + 1, 1]]) { const v = k < 0 || k >= N ? tr(l) : Math.round(top(k + 0.5) / 0.3) * 0.3; if (v < t - 0.02) q4(f(l, -W, v), f(l, W, v), f(l, W, t), f(l, -W, t), { layer: CAR.layer }, [0, 0, 2.4, 0, 2.4, 0.4, 0, 0.4], V(q0.dx * d, 0, q0.dz * d), Array(4).fill([0.95, 0.88, 0.78])); } }
  const e = (o, p) => PX(uc + p, o, clau + dv + 0.6), pu = W / 2; solera([e(-8.2, -pu), e(8.2, -pu), e(8.2, pu), e(-8.2, pu)], 1.5);
}

/** Rampa: losas gastadas entre la tierra, y bordillo de sillares sueltos donde asoma sobre la grada. */
export function rampa() {
  tria('cami'); const alca = (p) => terra(p.x, p.z) + 0.055;
  const filera = (u0, u1, dens, W) => { let u = u0, f = 0; while (u < u1) { const l = 0.55 + 0.25 * h1(f * 3.7), v = u + l; let o = -W + h1(f * 9.1); while (o < W) { const w = (MOVIL ? 1.7 : 0.9) + 0.9 * h1(f * 5.3 + o * 2.1), c = o + w / 2, p = PX((u + v) / 2, c), n = fbm(p.x / 5.5, p.z / 5.5, 3, 95), k = h1(f * 7.9 + o * 3.7), hu = Math.min(1, (W - Math.abs(c)) / 2.6);
        if (n + 0.9 * (k - 0.5) + dens * hu > 0.42) { const g = 0.86 + 0.26 * h1(f * 2.3 + o * 5.9), s = 0.03, t = uvS(h1(f * 1.3 + o * 7.7), w), q = [PX(u + s, o + s), PX(u + s, o + w - s), PX(v - s, o + w - s), PX(v - s, o + s)]; for (const z of q) z.y = alca(z); q4(...q, { layer: CAR.layer }, [t[0], t[1], t[2], t[1], t[2], t[3], t[0], t[3]], UP, Array(4).fill([0.98 * g, 0.95 * g, 0.90 * g])); }
        o += w; } u = v; f++; } };
  filera(70, 96.5, 0.95, 6.3); filera(U.arena + 1, 133, 0.55, 5.6);
  for (const sg of [-1, 1]) for (let u = 79, i = 0; u < 95.6; i++) { const w = 1.1 + 0.9 * h1(i * 3.1 + sg), v = u + w / 2, r = h1(i * 5.7 + sg * 3), c = 0.86 + 0.24 * r, k = (t) => { const p = PX(t, sg * 7.0), q = PX(t, sg * 7.75), e = O.elip(q.x, q.z), s = 11.62 + 0.5 * Math.min(e.d, O.files(e.c, e.s) + 1); const neix = smoothstep(79, 82.4, t); return { p, q, d: e.d, y0: Math.min(p.y, s) - 0.45, y1: lerp(p.y - 0.08, Math.max(p.y, s) + 0.07 + 0.09 * r, neix) }; }, a = k(u + 0.015), b = k(v - 0.015); u = v; if (b.d < -0.3) break;
    const m = { layer: CAR.layer }, F = (z, y) => z.clone().setY(y), g = uvS(r, w), d = V(b.p.x - a.p.x, 0, b.p.z - a.p.z).normalize(), dr = V(-d.z * sg, 0, d.x * sg), U = [g[0], g[1], g[2], g[1], g[2], g[3], g[0], g[3]], to = [c, c * 0.96, c * 0.88], x = [per(to, 0.6), per(to, 0.6), to, to];
    q4(F(a.q, a.y0), F(b.q, b.y0), F(b.q, b.y1), F(a.q, a.y1), m, U, dr, x); q4(F(a.p, a.y0), F(b.p, b.y0), F(b.p, b.y1), F(a.p, a.y1), m, U, dr.clone().negate(), x); q4(F(a.p, a.y1), F(b.p, b.y1), F(b.q, b.y1), F(a.q, a.y1), m, U, UP, Array(4).fill(per(to, 1.06))); for (const [z, s] of [[a, -1], [b, 1]]) q4(F(z.p, z.y0), F(z.q, z.y0), F(z.q, z.y1), F(z.p, z.y1), m, U, d.clone().multiplyScalar(s), Array(4).fill(per(to, 0.75))); }
}

/** Paso bajo la via: tablero metalico entre jacenas de alma llena, roblonadas, sobre estribos de sillar. */
export function pont() {
  tria('cami'); const talla = (sg, o) => { let m = null; for (let l = VIA.l - 22; l < VIA.l + 22; l += 0.1) { const v = O.viaAt(l), x = v.x - v.tz * o, z = v.z + v.tx * o, q = eix(x, z, 110); if (Math.abs(q.o - sg * (CARA + 0.55)) < (m?.e ?? 1e9)) m = { l, e: Math.abs(q.o - sg * (CARA + 0.55)) }; } return m.l; };
  const pt = (l, o, h) => { const v = O.viaAt(l); return V(v.x - v.tz * o, v.y + h, v.z + v.tx * o); }, verd = [0.17, 0.22, 0.20], m = { layer: L.galva, tint: verd }, m2 = { layer: L.galva, tint: per(verd, 0.72) }, H0 = -0.80, H1 = 0.62, OJ = 3.98;
  const LS = [];
  for (const o of [-OJ, OJ]) { const a = Math.min(talla(1, o), talla(-1, o)) - 0.45, b = Math.max(talla(1, o), talla(-1, o)) + 0.45, n = MOVIL ? 5 : 11; LS.push([a, b]);
    for (let i = 0; i < n; i++) { const l0 = lerp(a, b, i / n), l1 = lerp(a, b, (i + 1) / n), y = (H0 + H1) / 2; P.bar(0, pt(l0, o, y), pt(l1, o, y), 0.10, H1 - H0, m); for (const h of [H0, H1]) P.bar(0, pt(l0, o, h), pt(l1, o, h), 0.36, 0.055, m2); for (const k of [-1, 1]) P.bar(0, pt(l0 + 0.06, o + k * 0.12, H0), pt(l0 + 0.06, o + k * 0.12, H1), 0.06, 0.16, m2, V(1, 0, 0)); } }
  // artesa que sostiene el balasto, con sus viguetas
  const [a, b] = [Math.min(LS[0][0], LS[1][0]), Math.max(LS[0][1], LS[1][1])], n = MOVIL ? 8 : 18, l = (s, t) => lerp(LS[s][0], LS[s][1], t);
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y = -0.64, A0 = pt(l(0, t0), -OJ, y), B0 = pt(l(0, t1), -OJ, y), C0 = pt(l(1, t1), OJ, y), D0 = pt(l(1, t0), OJ, y); q4(A0, B0, C0, D0, m2, [0, 0, 1, 0, 1, 4, 0, 4], V(0, -1, 0), Array(4).fill(per(verd, 0.42))); q4(...[A0, B0, C0, D0].map((v) => v.clone().setY(v.y + 0.06)), { layer: L.cobble }, [0, 0, 1, 0, 1, 8, 0, 8], UP, Array(4).fill([0.6, 0.58, 0.55])); P.bar(0, pt(l(0, t0), -OJ, y - 0.05), pt(l(1, t0), OJ, y - 0.05), 0.14, 0.14, m2); }
  // apoyos, imposta de los estribos y barandilla del lado del mar
  for (const [s, o] of [[0, -OJ], [1, OJ]]) for (const e of [LS[s][0] + 0.35, LS[s][1] - 0.35]) { const p = pt(e, o, 0), v = O.viaAt(e); bloc(p.x, p.y - 1.26, p.z, v.tx, v.tz, 0.9, 0.44, 0.9, 0.3 + s * 0.2, [1.0, 0.96, 0.9]); }
  if (!MOVIL) for (const o of [-OJ, OJ]) { const s = o < 0 ? 0 : 1; for (const h of [1.05, 1.42]) P.bar(0, pt(LS[s][0], o, h), pt(LS[s][1], o, h), 0.05, 0.05, ferro); const k = 9; for (let i = 0; i <= k; i++) { const e = lerp(LS[s][0], LS[s][1], i / k); P.bar(0, pt(e, o, H1), pt(e, o, 1.42), 0.05, 0.05, ferro, V(1, 0, 0)); } }
  const v = (t, o, h) => pt(l(o < 0 ? 0 : 1, t), o, h); for (let i = 0; i < 3; i++) solera([v(i / 3, -OJ, -0.2), v((i + 1) / 3, -OJ, -0.2), v((i + 1) / 3, OJ, -0.2), v(i / 3, OJ, -0.2)], 0.58);
  O.PAS_ARENA = [a, b];
}
