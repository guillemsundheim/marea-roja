// Pont del Diable: dos ordenes de arcos de sillares almohadillados. Las pilas de abajo se ensanchan cada dos hiladas y todo va en la reticula de
// hiladas de 0,6 m de la textura roma_carreu, asi las juntas del dibujo y los resaltos de la malla coinciden. Faltan dos pilas del orden de
// abajo (LLOC.PONT.dobles): por ahi pasan la calzada y el cortafuegos, bajo un arco del doble de luz con la misma clave que los demas.
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { clamp, fbm, lerp, smoothstep } from '../../core/noise.js';
import { V } from './obra_comu.js';
import { CAR, FOR, HF, JUNTS } from './obra_roma.js';
import { CADENES, O, hwAt, mirall, xoc } from './obra_nuria_comu.js';

const { x: X0, z: Z0, pas: P, dobles, baix, dalt } = O.PONT;
/** Medio grueso de cada orden, ancho de pila, radio del arco y rosca. */
const W = 1.45, W2 = 1.1, PIL = 2.3, H = PIL / 2, R = (P - PIL) / 2, R2 = P - H, ROSCA = 0.72;
/** Cotas (multiplos de la hilada): impostas de abajo, cornisa, paseo, impostas de arriba, cornisa y pretiles del canal. */
const YA = 39.6, YI = 43.8, YD = 44.4, YB = 50.4, YK = 54.6, YT = 55.2, YM = 57, CLAU = YA + R, YG = CLAU - R2;
const zk = (k) => Z0 + P * k, h1 = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const S0 = T.project(X0, Z0, {}).s, SB = Math.ceil(S0 / 96) * 96 + 1; // todo el acueducto en un solo trozo del Mesher
const terra = (x, z) => T.heightAt(x, z);

// ---------------------------------------------------------------- color
const barreja = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const OR = [1.14, 1.02, 0.92], TARONJA = [1.20, 0.86, 0.68], GRIS = [1.00, 1.02, 1.06], LIQUEN = [0.40, 0.385, 0.355], MODERN = [1.02, 1.04, 1.06];
/** Tono de la piedra en un punto: oro, naranja y gris por zonas; lq: cuanto liquen negro (0..1), que entra a manchas; f: luz. */
export function to(p, f = 1, lq = 0) {
  const u = p.z + p.x * 0.7, n = fbm(u / 8, p.y / 5, 3, 161), q = fbm(u / 21, p.y / 11 + 7, 2, 162), g = fbm(u / 2.3, p.y / 1.7, 3, 163);
  let c = q > 0 ? barreja(OR, TARONJA, smoothstep(0.02, 0.34, q)) : barreja(OR, GRIS, smoothstep(0.02, 0.40, -q)); const k = f * (1 + 0.24 * n);
  c = [c[0] * k, c[1] * k, c[2] * k]; return lq > 0 ? barreja(c, LIQUEN, clamp(lq * 1.25 + g * 1.1 - 0.12, 0, 0.92)) : c;
}

// ---------------------------------------------------------------- piezas
/** Cara plana a, b, c, d (antihorario desde fuera) con uv en metros de textura y un tono por esquina. */
function pla(B, q, N, uv, t, k = CAR.k, layer = CAR.layer) { const i = q.map((p, j) => B.v(p, N, uv[j * 2] * k, uv[j * 2 + 1] * k, { layer, tint: Array.isArray(t[0]) ? t[j] : t })); B.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
/** Sillar almohadillado: q, sus cuatro esquinas en el paño; r, lo que sobresale; bv, el bisel. Lleva la imagen de un solo sillar de la textura. */
function bloc(B, q, N, r, id, { f = 1, lq = 0, bv = 0.065 } = {}) {
  const fi = Math.floor(h1(id) * 6), J = JUNTS[fi], j = Math.floor(h1(id + 0.31) * 3), u0 = J[j], u1 = j < 2 ? J[j + 1] : J[0] + 3.6, v0 = fi * HF, k = f * (0.80 + 0.36 * h1(id + 0.7)), UV = [u0, v0, u1, v0, u1, v0 + HF, u0, v0 + HF];
  if (MOVIL || r < 0.012) return pla(B, r < 0.012 ? q : q.map((p) => p.clone().addScaledVector(N, r * 0.5)), N, UV, q.map((p) => to(p, k, lq)));
  const eU = V().subVectors(q[1], q[0]).normalize(), eV = V().subVectors(q[3], q[0]).normalize(), s = [[1, 1], [-1, 1], [-1, -1], [1, -1]], c = q.map((p, i) => p.clone().addScaledVector(eU, s[i][0] * bv * (0.8 + h1(id + i))).addScaledVector(eV, s[i][1] * bv * (0.6 + h1(id + i + 9))).addScaledVector(N, r * (0.82 + 0.36 * h1(id + i * 1.7)))), m = 0.09;
  const uv = (i) => [UV[i * 2] + s[i][0] * m, UV[i * 2 + 1] + s[i][1] * m]; pla(B, c, N, [0, 1, 2, 3].flatMap(uv), c.map((p) => to(p, k, lq)));
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4, a = q[i], b = q[n], d = c[n], e = c[i], nn = V().crossVectors(V().subVectors(b, a), V().subVectors(e, a)).normalize(); pla(B, [a, b, d, e], nn, [UV[i * 2], UV[i * 2 + 1], UV[n * 2], UV[n * 2 + 1], ...uv(n), ...uv(i)], [to(a, k * 0.72, lq), to(b, k * 0.72, lq), to(d, k, lq), to(e, k, lq)]); }
}
/** Las cuatro caras de un cajon en planta (semiejes hx, hz) entre y0 e y1: [origen, sentido, normal, largo]. */
const cares = (z, hx, hz) => [[V(X0 + hx, 0, z + hz), V(0, 0, -1), V(1, 0, 0), 2 * hz], [V(X0 - hx, 0, z - hz), V(0, 0, 1), V(-1, 0, 0), 2 * hz], [V(X0 - hx, 0, z + hz), V(1, 0, 0), V(0, 0, 1), 2 * hx], [V(X0 + hx, 0, z - hz), V(-1, 0, 0), V(0, 0, -1), 2 * hx]];
const tros = (o, d, a, b, y0, y1) => [[a, y0], [b, y0], [b, y1], [a, y1]].map(([u, y]) => V(o.x + d.x * u, y, o.z + d.z * u));
/** Anillo horizontal entre dos cajones (el rellano de un retranqueo o la panza de una imposta): dalt, cara arriba. */
function anell(B, z, y, a, b, amunt, f, lq = 0) {
  const A = [[a[0], a[1]], [-a[0], a[1]], [-a[0], -a[1]], [a[0], -a[1]]], C = [[b[0], b[1]], [-b[0], b[1]], [-b[0], -b[1]], [b[0], -b[1]]], N = V(0, amunt ? 1 : -1, 0);
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4, q = [A[i], A[n], C[n], C[i]].map(([x, w]) => V(X0 + x, y, z + w)); if (amunt === (a[0] > b[0])) q.reverse(); pla(B, q, N, q.flatMap((p) => [p.x + p.z, p.x * 0.5]), q.map((p) => to(p, f, lq))); }
}
/** Pila de z entre y0 e y1. obre(y): [m de mas en el grueso, m de mas en el ancho] a esa cota; fi: con todos los sillares en relieve; r: lo que sobresalen. */
function pila(B, z, hx, y0, y1, obre, { fi = true, r = 0.13, llis = 1e9 } = {}) {
  const pas = MOVIL ? 2 : 1, f0 = Math.floor(y0 / HF / pas) * pas; let ant = null;
  for (let f = f0; f * HF < y1 - 0.01; f += pas) {
    const a = Math.max(y0, f * HF), b = Math.min(y1, (f + pas) * HF), [ex, ez] = obre((f + 0.5) * HF), X = hx + ex, Z = H + ez, peu = 1 - 0.26 * smoothstep(1.8, 0, a - y0);
    if (ant && (ant[0] - X > 0.01 || ant[1] - Z > 0.01)) anell(B, z, a, ant, [X, Z], true, 0.92, 0.55); ant = [X, Z];
    cares(z, X, Z).forEach(([o, d, N, l], c) => {
      if (!fi) { const q = tros(o, d, 0, l, a, b), e = h1(z + c * 7.3) * 3.6; pla(B, q, N, [e, a, e + l, a, e + l, b, e, b], q.map((p) => to(p, peu))); return; }
      const par = (f + (c > 1 ? 1 : 0)) & 1, J = l > 2.75 ? (par ? [0, 0.34, 0.69, 1] : [0, 0.20, 0.52, 0.82, 1]) : par ? [0, 0.46, 1] : [0, 0.27, 0.71, 1];
      for (let i = 0; i < J.length - 1; i++) { const id = f * 3.17 + c * 17.9 + i * 5.3 + z, v = (k) => (k === 0 || k === J.length - 1 ? 0 : (h1(f + c * 3 + k * 1.9 + z) - 0.5) * 0.09), u0 = (J[i] + v(i)) * l, u1 = (J[i + 1] + v(i + 1)) * l; bloc(B, tros(o, d, u0, u1, a, b), N, b > llis ? 0.015 : r * (0.25 + 0.95 * h1(id + 3.3) ** 1.4), id, { f: peu }); }
    });
  }
}
/** Imposta: losa que vuela v sobre la pila. */
function imposta(B, z, hx, hz, y0, y1, v) {
  const X = hx + v, Z = hz + v; cares(z, X, Z).forEach(([o, d, N, l], c) => { const n = MOVIL ? 1 : l > 2.7 ? 3 : 2; for (let i = 0; i < n; i++) bloc(B, tros(o, d, (l * i) / n, (l * (i + 1)) / n, y0, y1), N, 0.03 + 0.05 * h1(z + c + i * 2.1), z * 1.3 + c * 3.1 + i, { lq: 0.42, bv: 0.07 }); });
  anell(B, z, y0, [hx - 0.02, hz - 0.02], [X, Z], false, 0.42); anell(B, z, y1, [X, Z], [hx - 0.5, hz - 0.5], true, 0.95, 0.7);
}
/** Paño de las dos caras (x = +-w) entre dos z (za > zb), con cotas por extremo. */
function pany(B, za, zb, a0, b0, a1, b1, w, { f = 1, lq0 = 0, lq1 = 0, e = 0 } = {}) {
  for (const s of [1, -1]) { const q = [V(X0 + s * w, a0, za), V(X0 + s * w, b0, zb), V(X0 + s * w, b1, zb), V(X0 + s * w, a1, za)], lq = [lq0, lq0, lq1, lq1]; if (s < 0) { q.reverse(); lq.reverse(); } pla(B, q, V(s, 0, 0), q.flatMap((p) => [s * -p.z + e, p.y]), q.map((p, i) => to(p, f, lq[i]))); }
}
/** Arco de centro zc y radio r: rosca de dovelas, enjuta hasta yt y trasdos en sombra. zl: hasta donde llega la enjuta a cada lado. */
function arc(B, zc, r, ys, w, yt, n, rosca = ROSCA) {
  const A = (i, q) => { const t = Math.PI * (i / n), s = r + q; return [zc + s * Math.cos(t), ys + s * Math.sin(t)]; }, cl = (z) => clamp(z, zc - r, zc + r);
  for (let i = 0; i < n; i++) {
    const [za, ya] = A(i, 0), [zb, yb] = A(i + 1, 0), clau = i === (n - 1) / 2, q = rosca * (clau ? 1.0 : 0.80 + 0.20 * h1(i * 2.3 + zc)), [zc2, yc2] = A(i + 1, q), [zd, yd] = A(i, q), id = zc * 1.7 + i * 3.9;
    for (const s of [1, -1]) { const x = X0 + s * w, c = [V(x, ya, za), V(x, yd, zd), V(x, yc2, zc2), V(x, yb, zb)]; if (s > 0) c.reverse(); bloc(B, s > 0 ? [c[1], c[0], c[3], c[2]].reverse() : c, V(s, 0, 0), 0.035 + 0.04 * h1(id + s), id + s, { f: 1.03, bv: 0.035 }); }
    { const [z0, y0] = A(i, rosca * 0.8), [z1, y1] = A(i + 1, rosca * 0.8); if (Math.abs(cl(z0) - cl(z1)) > 0.01) pany(B, cl(z0), cl(z1), cl(z0) === z0 ? y0 : ys, cl(z1) === z1 ? y1 : ys, yt, yt, w, { lq1: 0.10 }); }
    const m = 2, t = Math.PI * ((i + 0.5) / n), N = V(0, -Math.sin(t), -Math.cos(t)), y = Math.sin(t), ll = Math.hypot(zb - za, yb - ya); // intrados: dos piedras a lo ancho; mas oscuro hacia la clave
    for (let j = 0; j < m; j++) { const x0 = X0 - w + (2 * w * j) / m, x1 = X0 - w + (2 * w * (j + 1)) / m, e = Math.floor(h1(id + j) * 6), c = [V(x1, ya, za), V(x0, ya, za), V(x0, yb, zb), V(x1, yb, zb)], k = (0.86 - 0.22 * y) * (0.92 + 0.16 * h1(id + j * 2.2)); pla(B, c, N, [1.6, e * HF, 0.4, e * HF, 0.4, e * HF + Math.min(0.6, ll), 1.6, e * HF + Math.min(0.6, ll)], c.map((p) => to(p, k))); }
  }
}
/** Cornisa a las dos caras: losas de largo desigual que vuelan v sobre el paño. */
function cornisa(B, za, zb, w, y0, y1, v, lq) {
  const L = Math.abs(za - zb), n = Math.max(1, Math.round(L / (MOVIL ? 4.6 : 1.55))); let z = za;
  for (let i = 0; i < n; i++) {
    const e = i === n - 1 ? zb : za + ((zb - za) * (i + 1 + 0.5 * (h1(i + za) - 0.5))) / n;
    for (const s of [1, -1]) { const x = X0 + s * (w + v * (0.82 + 0.36 * h1(i * 1.9 + s + za))), q = [V(x, y0, z), V(x, y0, e), V(x, y1, e), V(x, y1, z)], b = X0 + s * (w - 0.05); if (s < 0) { [q[0], q[1], q[2], q[3]] = [q[1], q[0], q[3], q[2]]; } bloc(B, q, V(s, 0, 0), 0.05 * h1(i * 7.7 + s), i * 3.3 + s + za, { lq, bv: 0.06 });
      const p = [V(b, y0, z), V(b, y0, e), V(x, y0, e), V(x, y0, z)]; if (s < 0) p.reverse(); pla(B, p, V(0, -1, 0), [0, 0, 1.2, 0, 1.2, 0.4, 0, 0.4], p.map((c) => to(c, 0.40))); }
    z = e;
  }
}
/** Coronacion plana: de x0 a x1 (relativos al eje), en tramos de ~4 m, con el liquen a manchas. */
function terrat(B, za, zb, x0, x1, y, lq, f = 0.95, m = FOR) { const n = Math.max(1, Math.round(Math.abs(za - zb) / (MOVIL ? 9.2 : 4.6))); for (let i = 0; i < n; i++) { const a = lerp(za, zb, i / n), b = lerp(za, zb, (i + 1) / n), q = [V(X0 + x0, y, a), V(X0 + x1, y, a), V(X0 + x1, y, b), V(X0 + x0, y, b)]; pla(B, q, V(0, 1, 0), q.flatMap((p) => [p.x, p.z]), q.map((p) => to(p, f, lq)), m.k, m.layer); } }

// ---------------------------------------------------------------- el puente
export function aqueducte(M) {
  const B = M.bucket(SB), g = (z, hx, hz) => Math.min(...[-hx, 0, hx].flatMap((x) => [-hz, 0, hz].map((w) => terra(X0 + x, z + w)))) - 0.7, de = (k) => k >= baix[0] && k <= baix[1];
  const n = MOVIL ? 9 : 11, n2 = MOVIL ? 15 : 21, zA = zk(baix[1]) + H, zB = zk(baix[0]) - H; // de sur a norte: z baja
  // orden de abajo
  for (let k = baix[0]; k <= baix[1]; k++) {
    if (dobles.includes(k)) continue; const z = zk(k), porta = dobles.some((d) => Math.abs(d - k) === 1), obre = (y) => { const e = Math.max(0, Math.floor((YA - y) / 1.2 - (porta ? 1 : 0))); return [Math.min(0.55, e * 0.09), Math.min(0.36, e * 0.06)]; };
    pila(B, z, W, g(z, W + 0.5, H + 0.3), YA, obre, { llis: porta ? YG : 1e9 }); imposta(B, z, W, H, YA - 0.6, YA, 0.2); if (porta) imposta(B, z, W + 0.07, H + 0.05, YG - 0.6, YG, 0.16);
    pany(B, z + H, z - H, YA, YA, YI, YI, W, { lq1: 0.10 });
  }
  for (let k = baix[0]; k < baix[1]; k++) { if (dobles.includes(k + 1)) arc(B, zk(k + 1), R2, YG, W, YI, n2); else if (!dobles.includes(k)) arc(B, zk(k + 0.5), R, YA, W, YI, n); }
  cornisa(B, zA + 0.25, zB - 0.25, W, YI, YD, 0.26, 0.62);
  for (const s of [1, -1]) { const [z, y] = s > 0 ? [zA, terra(X0, zA)] : [zB, terra(X0, zB)], q = [V(X0 - s * W, Math.min(y, YA) - 1, z), V(X0 + s * W, Math.min(y, YA) - 1, z), V(X0 + s * W, YD, z), V(X0 - s * W, YD, z)]; pla(B, q, V(0, 0, s), q.flatMap((p) => [p.x, p.y]), q.map((p) => to(p, 0.9, 0.1))); }
  terrat(B, zA + 0.25, zB - 0.25, -W - 0.24, W + 0.24, YD, 0.62, 0.92);
  // orden de arriba: pilas rectas hasta el paseo o hasta el suelo, y el canal
  const z0 = zk(dalt[1]), z1 = zk(dalt[0]);
  for (let k = dalt[0]; k <= dalt[1]; k++) {
    const z = zk(k), a = de(k) ? YD - 0.02 : g(z, W2 + 0.2, H + 0.2), prop = Math.abs(k - 1) <= 5; if (a < YB - 0.6) pila(B, z, W2, a, YB, (y) => { const e = de(k) ? 0 : Math.max(0, Math.floor((YB - y) / 2.4) - 1); return [Math.min(0.4, e * 0.07), Math.min(0.24, e * 0.045)]; }, { fi: prop, r: 0.09 });
    imposta(B, z, W2, H, YB - 0.6, YB, 0.2); pany(B, z + H, z - H, Math.min(a, YB), Math.min(a, YB), YK, YK, W2, { lq1: 0.12 }); if (k < dalt[1]) arc(B, zk(k + 0.5), R, YB, W2, YK, n);
  }
  for (const [a, b] of [[O.PONT.z0, z0 + H], [z1 - H, O.PONT.z1]]) { const m = Math.max(1, Math.round((a - b) / 3.6)); for (let i = 0; i < m; i++) { const p = lerp(a, b, i / m), q = lerp(a, b, (i + 1) / m), y = (z) => Math.min(YK - 0.1, terra(X0 - W2, z), terra(X0 + W2, z)) - 0.8; pany(B, p, q, y(p), y(q), YK, YK, W2, { lq1: 0.15 }); } }
  cornisa(B, O.PONT.z0, O.PONT.z1, W2, YK, YT, 0.24, 0.66);
  canal(B, O.PONT.z0, O.PONT.z1);
}
/** Canal: dos muretes de tres hiladas con la albardilla palida de las restauraciones, a trozos comida, y el fondo donde se camina. */
function canal(B, za, zb) {
  const w = W2 * 0.94, n = Math.round((za - zb) / (MOVIL ? 4.6 : 2.3));
  for (let i = 0; i < n; i++) { const a = lerp(za, zb, i / n), b = lerp(za, zb, (i + 1) / n); pany(B, a, b, YT, YT, YM - 0.02, YM - 0.02, w, { lq0: 0.30, lq1: 0.52, e: 1.7 }); }
  terrat(B, za, zb, -w - 0.2, w + 0.2, YT, 0.7);
  const m = Math.round((za - zb) / (MOVIL ? 3.4 : 1.15)); let z = za;
  for (let i = 0; i < m; i++) {
    const e = i === m - 1 ? zb : za + ((zb - za) * (i + 1 + 0.6 * (h1(i * 1.3) - 0.5))) / m, y = YM + (h1(i * 2.7) < 0.10 ? -0.30 : 0.10 + 0.13 * h1(i * 5.1)), v = 0.05 * h1(i * 9.1), nou = fbm(z / 17, 4, 2, 171) > -0.02;
    for (const s of [1, -1]) {
      const x = X0 + s * (w + 0.06 + v), d = X0 + s * 0.46, t = (p, f) => (nou ? to(p, f, 0.22).map((c, j) => lerp(c, MODERN[j] * f, 0.45)) : to(p, f, 0.75));
      const c = [V(x, YM - 0.34, z), V(x, YM - 0.34, e), V(x, y, e), V(x, y, z)]; if (s < 0) [c[0], c[1], c[2], c[3]] = [c[1], c[0], c[3], c[2]]; pla(B, c, V(s, 0, 0), [0.2, 0.05, 1.3, 0.05, 1.3, 0.5, 0.2, 0.5], c.map((p) => t(p, 1)));
      const u = [V(d, y, z), V(x, y, z), V(x, y, e), V(d, y, e)]; if (s < 0) u.reverse(); pla(B, u, V(0, 1, 0), [0.2, 0.7, 1.3, 0.7, 1.3, 1.1, 0.2, 1.1], u.map((p) => t(p, 1.05)));
      if (!MOVIL) for (const [q, sg] of [[z, 1], [e, -1]]) { const k = [V(X0 + s * 0.46, YM - 0.34, q), V(x, YM - 0.34, q), V(x, y, q), V(X0 + s * 0.46, y, q)]; if (s * sg < 0) k.reverse(); pla(B, k, V(0, 0, sg), [0.3, 0, 1, 0, 1, 0.4, 0.3, 0.4], k.map((p) => t(p, 0.9))); }
    }
    z = e;
  }
}

// ---------------------------------------------------------------- guias y choques
/** Muretes que se abren desde las dos pilas de la calzada: quien se sale antes del puente resbala hacia el vano. */
const LG = 13, HG = 0.95, guia = (s) => 0.72 + 2.5 * smoothstep(2.6, LG, Math.abs(s - S0));
export function guies(M) {
  const m = { ...CAR, tint: [1.02, 0.92, 0.76] }, c2 = { ...FOR, tint: [1.0, 0.93, 0.80] };
  for (const side of [-1, 1]) {
    const prof = (s) => { const c = hwAt(s) + guia(s), h = lerp(0.12, HG, smoothstep(LG, LG - 5, Math.abs(s - S0))); return mirall(side, [[c, -0.5], [c, h - 0.16], [c - 0.06, h - 0.16], [c - 0.06, h - 0.03], [c, h], [c + 0.46, h], [c + 0.52, h - 0.03], [c + 0.52, h - 0.16], [c + 0.46, h - 0.16], [c + 0.46, -0.6]]); };
    M.ribbon(S0 - LG, S0 + LG, prof, [m, c2, c2, c2, c2, c2, c2, c2, m], { step: MOVIL ? 2.6 : 1.3 }); for (const d of [-1, 1]) M.cap(S0 + d * LG, prof(S0 + d * LG).filter((_, i) => i === 0 || i === 4 || i === 5 || i === 9), m, d);
    CADENES.push([S0 - LG + 0.3, S0 + LG - 0.3, side, (s) => hwAt(s) + guia(s) - 0.05, -0.3, 1.4, 0.55, 'wall', 2.2]);
  }
}
/** Pilas al alcance de un coche: prismas de esquinas matadas, lisos, sin seguir el almohadillado. */
export function fisica(phys, RP, G) {
  const pr = (z, hx, hz, y0, y1) => { const c = 0.62, q = []; for (const y of [y0, y1]) for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) q.push(X0 + a * hx, y, z + b * (hz - c), X0 + a * (hx - c), y, z + b * hz); phys.add(RP.ColliderDesc.convexHull(new Float32Array(q)), G.rail, { kind: 'wall' }, 0.12, 0.05); };
  for (let k = dalt[0]; k <= dalt[1]; k++) { if (dobles.includes(k)) continue; const z = zk(k), b = k >= baix[0] && k <= baix[1], y = terra(X0, z); if (y < YB) pr(z, (b ? W + 0.5 : W2 + 0.2), H + (b ? 0.3 : 0.12), y - 1.5, y + (b ? 9 : 6)); }
  for (const [a, b] of [[O.PONT.z0, zk(dalt[1])], [zk(dalt[0]), O.PONT.z1]]) { const y = Math.max(terra(X0, a), terra(X0, b)); if (y < YM) xoc([[X0, YK, a], [X0, YK, b]], 2 * W2, 5, 3); }
}
