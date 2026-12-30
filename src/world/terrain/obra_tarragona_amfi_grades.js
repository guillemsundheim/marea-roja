// Gradas: hiladas de sillares gastados al mar y a los lados, roca tallada y casi borrada al monte, pasillo intermedio con sus puertas,
// escaleras y remate roto. Cada mitad va de un canto a otro del corte del atajo, asi que las filas acaban justo en sus muros.
import { solera } from './obra_nuria_comu.js';
import { A, CAR, L, MITATS, MOVIL, PE, NE, PI, REPLA, Rt, UP, V, bloc, cimT, clamp, facT, fbm, h1, huella, lerp, llarg, nFiles, negre, per, q4, smoothstep, terra, tria, uvS } from './obra_tarragona_amfi_comu.js';

const PAS = [5, 6], LLARG = MOVIL ? 3.2 : 1.55;
/** Desgaste 0 (escalon vivo) .. 1 (talud de roca) en el parametro t y la fila k. */
export function gast(t, k) {
  const s = Math.sin(t), c = Math.cos(t), mont = smoothstep(-0.18, -0.52, s) * smoothstep(1.02, 0.86, Math.abs(c)), n = fbm(c * 5.2 + 3, s * 5.2 + k * 0.16, 3, 71);
  return clamp(lerp(0.10, 0.74, mont) + (0.34 + 0.24 * mont) * n + 0.02 * Math.max(0, k - 10) * (1 + 2 * n), 0, 1);
}
/** Color de la piedra: ceniza al mar, ocre blanquecino en la roca del monte. */
const to = (t, k, e) => { const s = Math.sin(t), c = Math.cos(t), n = fbm(c * 9 + k * 0.21, s * 9, 3, 73), m = smoothstep(0.1, -0.5, s), g = (0.80 + 0.12 * m) * (1 + 0.34 * n), q = 0.05 * fbm(c * 3, s * 3 + k * 0.1, 2, 74); return [g * (lerp(0.94, 1.02, m) + q), g * lerp(0.96, 1, m), g * (lerp(1.02, 0.97, m) - q)]; };
const alt = (k, mont) => (!mont && k === PAS[1] ? huella(PAS[0]) + 0.13 : !mont && k === PAS[0] ? huella(k) + 0.13 : huella(k));
const esMont = (t) => Math.sin(t) < -0.30;
/** Escaleras radiales: parametros de cada mitad. */
const escales = (u0, u1) => { const o = []; for (let i = 0; i < 26; i++) { const t = (i / 26) * 2 * PI + 0.09; for (const q of [t, t + 2 * PI, t - 2 * PI]) if (q > u0 + 0.05 && q < u1 - 0.05) o.push(q); } return o; };

export function grades() {
  MITATS.forEach(([t0, t1], im) => {
    const Lm = llarg(t0(A.repla + 9), t1(A.repla + 9), A.repla + 9), kMax = 26, T = (u, d) => lerp(t0(d), t1(d), u), a = V(), F = (t, d, y) => PE(t, d, y).clone();
    // andito sobre el podio
    { const n = Math.round(llarg(t0(0), t1(0), 0) / (MOVIL ? 4 : 2)); for (let i = 0; i < n; i++) { const ta = T(i / n, 0), tb = T((i + 1) / n, 0), tc = T(i / n, 1.2), td = T((i + 1) / n, 1.2), g = 0.84 + 0.2 * h1(i * 3.7 + im); tria(Math.sin(ta) < 0 ? 'nord' : 'sud'); const p = [F(ta, -0.02, REPLA), F(tb, -0.02, REPLA), F(td, 1.3, REPLA), F(tc, 1.3, REPLA)]; q4(...p, { layer: L.concrete }, p.flatMap((v) => [v.x * 0.6, v.z * 0.6]), UP, [per([1.12, 1.0, 0.84], g), per([1.12, 1.0, 0.84], g), per([1, 0.9, 0.76], g * 0.62), per([1, 0.9, 0.76], g * 0.62)]); } }
    for (let k = 0; k < kMax; k++) {
      const d = A.repla + k, len = llarg(t0(d), t1(d), d), n = Math.round(len / LLARG); let ant = null;
      for (let i = 0; i < n; i++) {
        const ua = i / n, ub = (i + 1) / n, ta = T(ua, d), tb = T(ub, d), tm = (ta + tb) / 2, r = h1(i * 1.37 + k * 17.1 + im * 5.3), r2 = h1(i * 4.1 + k * 3.3 + 9), nf = nFiles(tm);
        if (k > nf - 1.0 + 0.7 * (r - 0.5)) { ant = null; continue; }
        const mont = esMont(tm), e = gast(tm, k); tria(Math.sin(tm) < 0 ? 'nord' : 'sud'); const y1 = alt(k, mont), y0 = k ? alt(k - 1, mont) : REPLA, c = to(tm, k, e), pasillo = !mont && k === PAS[1];
        if (pasillo) { // suelo del pasillo: enrasa con la fila de abajo
          const p = [F(ta, d, y1), F(tb, d, y1), F(T(ub, d + 1), d + 0.95, y1), F(T(ua, d + 1), d + 0.95, y1)]; q4(...p, { layer: L.concrete }, p.flatMap((v) => [v.x * 0.6, v.z * 0.6]), UP, [per(c, 1), per(c, 1), per(c, 0.62), per(c, 0.62)]); ant = null; continue;
        }
        const roca = e > 0.46, falta = !roca && r < 0.05 + 0.30 * e, ds = !mont && k === PAS[1] + 1 ? -0.2 : 0, S = [[ua, ta], [ub, tb]].map(([u, t]) => {
          const g = roca ? clamp(gast(t, k) + 0.10 * (h1(Math.round(u * n) * 2.9 + k * 1.7) - 0.5), 0, 1) : falta ? 0.85 : 0.05 + 0.5 * e * r2, gs = roca ? clamp(gast(T(u, d + 1), k + 1), 0, 1) : 0.2, z = roca ? 0.16 * (h1(Math.round(u * n) * 5.3 + k * 2.1) - 0.5) * (0.4 + g) + 0.30 * g * fbm(Math.cos(t) * 11 + k * 0.45, Math.sin(t) * 11, 2, 78) : falta ? -0.16 : 0.05 * (r - 0.6), h = y1 - y0;
          return { u: u * Lm * 0.9, vp: (d + ds) * 0.9, vn: (d + ds + 0.5 * g) * 0.9, vd: (d + 1.06) * 0.9, peu: F(t, d + ds - 0.02, y0 + (roca ? 0.5 * h * g : -0.08)), nas: F(T(u, d + 0.5 * g), d + ds + 0.5 * g + (roca ? 0 : 0.07 * (r2 - 0.5)), y1 + z), dar: F(T(u, d + 1), d + 1.06, y1 + (roca ? 0.25 * gs + z * 0.5 : falta ? 0 : z)) }; });
        const [p, q] = S, dir = NE(tm).negate(), dr = V(dir.x, 0.35, dir.z), w = p.nas.distanceTo(q.nas), hr = y1 - y0 + 0.08;
        if (roca) { // la capa de roca trae una veta que en estos taludes parece madera: hormigon romano, picado y sin direccion, tenido como la roca
          const m = { layer: L.concrete }, verd = smoothstep(0.10, 0.45, fbm(Math.cos(tm) * 7 + k * 0.3, Math.sin(tm) * 7, 3, 77)) * smoothstep(0.55, 0.85, e), ro = [c[0] * 1.32 * 1.02, c[1] * 1.28 * 0.84, c[2] * 1.20 * 0.66], uv = (z, o, v) => [z.u, z[o] + v.y * 1.1], tt = [lerp(ro[0], ro[0] * 0.66, verd), lerp(ro[1], ro[1] * 0.74, verd), lerp(ro[2], ro[2] * 0.48, verd)];
          q4(p.peu, q.peu, q.nas, p.nas, m, [...uv(p, 'vp', p.peu), ...uv(q, 'vp', q.peu), ...uv(q, 'vn', q.nas), ...uv(p, 'vn', p.nas)], dr, [per(ro, 0.60), per(ro, 0.60), per(ro, 1.02), per(ro, 1.02)]); q4(p.nas, q.nas, q.dar, p.dar, m, [...uv(p, 'vn', p.nas), ...uv(q, 'vn', q.nas), ...uv(q, 'vd', q.dar), ...uv(p, 'vd', p.dar)], UP, [per(tt, 1.06), per(tt, 1.06), per(tt, 0.74), per(tt, 0.74)]);
        } else {
          const g = uvS(r2, w), m = falta ? { layer: L.masonry } : { layer: CAR.layer }, cl = falta ? per([c[0] * 0.9, c[1] * 0.86, c[2] * 0.8], 0.62) : per(c, 0.90 + 0.22 * r2), bi = MOVIL || falta ? 0 : 0.045, N0 = p.nas.clone(), N1 = q.nas.clone(), C0 = N0.clone(), C1 = N1.clone(), sep = falta ? 0 : 0.012;
          if (bi) { N0.y -= bi; N1.y -= bi; C0.addScaledVector(dir, -bi); C1.addScaledVector(dir, -bi); }
          a.subVectors(q.nas, p.nas).normalize(); for (const v of [N0, C0]) v.addScaledVector(a, sep); for (const v of [N1, C1]) v.addScaledVector(a, -sep);
          const uv = falta ? [0, 0, w * 0.5, 0, w * 0.5, hr * 0.5, 0, hr * 0.5] : [g[0], g[1], g[2], g[1], g[2], g[3], g[0], g[3]];
          q4(p.peu, q.peu, N1, N0, m, uv, dr, [per(cl, 0.50), per(cl, 0.50), per(cl, 0.98), per(cl, 0.98)]); if (bi) q4(N0, N1, C1, C0, m, [g[0], g[3] - 0.05, g[2], g[3] - 0.05, g[2], g[3], g[0], g[3]], V(dir.x, 1, dir.z), Array(4).fill(per(cl, 1.24)));
          const mh = { layer: falta ? L.dirt : L.concrete, sand: 0 }, ch = [cl[0] * 1.10, cl[1] * 1.02, cl[2] * 0.90]; q4(C0, C1, q.dar, p.dar, mh, [C0, C1, q.dar, p.dar].flatMap((v) => [v.x * 0.55 + r * 3, v.z * 0.55]), UP, [per(ch, 1.12), per(ch, 1.12), per(ch, 0.66), per(ch, 0.66)]);
        }
        const viu = roca || falta ? 0 : 1; if (!MOVIL) { if (viu && ant !== 1) q4(p.peu, p.nas, p.dar, F(ta, d + 1, y0), { layer: CAR.layer }, [0, 0, 0, 0.3, 0.6, 0.3, 0.6, 0], a.clone().negate(), Array(4).fill(per(c, 1.05))); if (!viu && ant === 1) { const z = S[0]; const x0 = F(ta, d - 0.02, y0 - 0.05), x1 = F(ta, d + 0.02, y1), x2 = F(ta, d + 1, y1); q4(x0, x1, x2, F(ta, d + 1, y0), { layer: CAR.layer }, [0, 0, 0, 0.3, 0.6, 0.3, 0.6, 0], V(q.nas.x - z.nas.x, 0, q.nas.z - z.nas.z), Array(4).fill(per(c, 1.05))); } } ant = viu;
      }
    }
    // escaleras: medio escalon delante de cada fila viva
    for (const t of escales(t0(8), t1(8))) for (let k = 0; k < 20; k++) {
      if (k > nFiles(t) - 1.4 || gast(t, k) > 0.44 || !esMont(t) && (k === PAS[1] || k === PAS[1] + 1)) continue; const d = A.repla + k; if (t < t0(d) + 0.03 || t > t1(d) - 0.03) continue; const y0 = k ? alt(k - 1, esMont(t)) : REPLA, p = PE(t, d - 0.24, 0), n = NE(t); tria(Math.sin(t) < 0 ? 'nord' : 'sud'); const g = 0.95 + 0.25 * h1(k + t * 9); bloc(p.x, y0 - 0.02, p.z, -n.z, n.x, 1.0, 0.27, 0.52, h1(k * 3.1 + t * 7), [g * 0.95, g * 0.9, g * 0.82]);
    }
    // puertas del pasillo intermedio
    for (let t = t0(8) + 0.12; t < t1(8) - 0.1; t += 0.30) { if (esMont(t) || nFiles(t) < 9.5) continue; const n = NE(t), p = PE(t, A.repla + PAS[1] + 1 - 0.235, 0), y = huella(PAS[0]) + 0.13, m = V(p.x, 0, p.z), x = (o, h) => V(m.x - n.z * o, y + h, m.z + n.x * o); tria(Math.sin(t) < 0 ? 'nord' : 'sud'); q4(x(-0.42, 0), x(0.42, 0), x(0.42, 0.72), x(-0.42, 0.72), negre, [0, 0, 1, 0, 1, 1, 0, 1], n.clone().negate()); const lx = x(0, 0.70); bloc(lx.x, lx.y, lx.z, -n.z, n.x, 1.35, 0.20, 0.14, h1(t * 31), [1.05, 0.98, 0.86]); }
    remat(im, t0, t1);
    // choque: conos lisos a ras de las aristas, en macizos de unos 6 m
    const D = [1.15, 7.5, 14, 20, 26], sec = Math.round(llarg(t0(6), t1(6), 6) / 6.5), y = (d) => 11.58 + 0.5 * d;
    for (let i = 0; i < sec; i++) { const ta = (d) => T(i / sec, d), tb = (d) => T((i + 1) / sec, d), tm = T((i + 0.5) / sec, 10), fi = Rt(tm) - 0.2;
      solera([F(ta(-0.1), -0.1, REPLA + 0.05), F(tb(-0.1), -0.1, REPLA + 0.05), F(tb(1.2), 1.25, REPLA + 0.05), F(ta(1.2), 1.25, REPLA + 0.05)], 1.2);
      for (let j = 0; j < D.length - 1; j++) { const d0 = D[j], d1 = Math.min(D[j + 1], fi); if (d1 - d0 < 0.6) break; solera([F(ta(d0), d0, y(d0)), F(tb(d0), d0, y(d0)), F(tb(d1), d1, y(d1)), F(ta(d1), d1, y(d1))], 1.4); if (d1 === fi) break; } }
  });
}
/** Lomo de cascote entre la ultima fila y el borde de fuera: tapa el final del cono y deja el remate desigual. */
function remat(im, t0, t1) {
  const Lm = llarg(t0(20), t1(20), 20) * 0.9, n = Math.round(Lm / (MOVIL ? 3.6 : 1.8)), pt = (i) => { const d = 20, t = lerp(t0(d), t1(d), i / n), R = Rt(t), f = facT(t), y = cimT(t), r = h1(i * 2.7 + im * 9), z = 0.22 * (r - 0.4); return { t, f, u: (i / n) * Lm, va: (R - 2.1) * 0.9, vb: (R - 0.7 + 0.5 * r) * 0.9, vc: (R + 0.9) * 0.9, a: PE(t, R - 2.1, y - 1.0).clone(), b: PE(t, R - 0.7 + 0.5 * r, y - 0.30 + z).clone(), c: PE(t, R + 0.9, y - (f > 0.3 ? 0.2 : 0.14) + 0.5 * z).clone(), d: PE(t, R + 3.2, y - 0.6).clone() }; };
  for (let i = 0; i < n; i++) { const p = pt(i), q = pt(i + 1), g = 0.9 + 0.3 * fbm(i / 3, im, 2, 79), c = [1.18 * g, 1.06 * g, 0.88 * g], m = { layer: L.masonry }, uv = (z, k) => [z.u * 0.6, (z['v' + k] + z[k].y) * 0.6]; tria(Math.sin(p.t) < 0 ? 'nord' : 'sud');
    const seg = [['a', 'b', 0.7, 1]]; seg.push(['b', 'c', 1, 0.95]); for (const [x, y, k0, k1] of seg) q4(p[x], q[x], q[y], p[y], m, [...uv(p, x), ...uv(q, x), ...uv(q, y), ...uv(p, y)], UP, [per(c, k0), per(c, k0), per(c, k1), per(c, k1)]);
    if (p.f < 0.3) for (const v of [p, q]) v.d.y = Math.min(v.c.y, terra(v.d.x, v.d.z) - 0.06); if (p.f < 0.3) q4(p.c, q.c, q.d, p.d, { layer: L.dirt, sand: 0.1 }, [p.c, q.c, q.d, p.d].flatMap((v) => [v.x, v.z]), UP, [per(c, 0.95), per(c, 0.95), per(c, 0.8), per(c, 0.8)]); }
}
