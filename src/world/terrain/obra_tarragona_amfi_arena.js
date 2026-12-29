// La arena: fosos con tapa a ras, podio con sus puertas y ruina de la iglesia romanica.
import { solera, xoc } from './obra_nuria_comu.js';
import { CIC, arcada, cami, capsa, muralla } from './obra_roma.js';
import { A, CAR, L, MITATS, MOVIL, O, P, PE, PI, UP, V, bloc, clamp, corten, densa, fbm, h1, lerp, llarg, negre, per, q4, smoothstep, tria } from './obra_tarragona_amfi_comu.js';

const Y = A.y + 0.04, LL = 1.1; // Y: a ras de la arena; LL: losas del borde

export function fosses() {
  tria('arena'); const [l, n, s] = O.FOSSES, F = O.FONS;
  // lados abiertos: [x0, z0, x1, z1, normal hacia dentro]
  const C = [[l[0], l[2], n[0], l[2], 0, 1], [n[0], l[2], n[0], n[2], 1, 0], [n[0], n[2], n[1], n[2], 0, 1], [n[1], n[2], n[1], l[2], -1, 0], [n[1], l[2], l[1], l[2], 0, 1], [l[1], l[2], l[1], l[3], -1, 0], [l[1], l[3], s[1], l[3], 0, -1], [s[1], l[3], s[1], s[3], -1, 0], [s[1], s[3], s[0], s[3], 0, -1], [s[0], s[3], s[0], l[3], 1, 0], [s[0], l[3], l[0], l[3], 0, -1], [l[0], l[3], l[0], l[2], 1, 0]];
  const nave = { layer: L.masonry }, foc = [0.60, 0.47, 0.33];
  C.forEach(([x0, z0, x1, z1, nx, nz], i) => {
    const w = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / w, uz = (z1 - z0) / w, m = Math.max(1, Math.round(w / (MOVIL ? 6 : 3)));
    for (let k = 0; k < m; k++) { const a = (k / m) * w, b = ((k + 1) / m) * w, p = (t, y) => V(x0 + ux * t, y, z0 + uz * t), t = 1 + 0.4 * fbm(x0 + a / 4, z0, 2, 5); q4(p(a, Y - F), p(b, Y - F), p(b, Y - 0.3), p(a, Y - 0.3), nave, [a * 0.5, 0, b * 0.5, 0, b * 0.5, 1.15, a * 0.5, 1.15], V(nx, 0, nz), [per(foc, 0.30 * t), per(foc, 0.30 * t), per(foc, 1.0 * t), per(foc, 1.0 * t)]); }
    // losas del borde, de 1 a 2 m, con las esquinas a cargo de los lados largos
    const e = Math.abs(ux) > 0.5 ? LL : 0; let t = -e, j = 0; const fi = w + e; while (t < fi - 0.05) { const r = h1(i * 13 + j * 3.1), c = Math.min(fi, t + (MOVIL ? 2.6 : 1.1 + 0.9 * r) + (fi - t < 2.6 ? 1 : 0)), md = (t + c) / 2, g = 0.80 + 0.26 * h1(i * 7 + j * 5.7); bloc(x0 + ux * md - nx * LL / 2, Y - 0.36, z0 + uz * md - nz * LL / 2, ux, uz, c - t - 0.03, 0.36 - 0.012 * r, LL, r, [g, g * 0.97, g * 0.92], { cap: CAR }); t = c; j++; }
  });
  for (const [a, b, c, d] of [[l[0], l[1], l[2], l[3]], [n[0], n[1], n[2], l[2]], [s[0], s[1], l[3], s[3]]]) q4(V(a, Y - F + 0.05, c), V(b, Y - F + 0.05, c), V(b, Y - F + 0.05, d), V(a, Y - F + 0.05, d), { layer: L.dirt, tint: [0.34, 0.28, 0.22] }, [a, c, b, c, b, d, a, d], UP);
  // tapa: pletinas de acero corten y, donde aterrizan los coches, planchas
  const pl = (x0, x1, z0, z1, y, k) => { const m = { ...corten, tint: per(corten.tint, k) }, q = [V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1)], w = (v) => v.clone().setY(y - 0.07); q4(...q, m, [x0, z0, x1, z0, x1, z1, x0, z1], UP); q4(q[0], q[3], w(q[3]), w(q[0]), m, [0, 0, 1, 0, 1, 0.1, 0, 0.1], V(-1, 0, 0)); q4(q[1], q[2], w(q[2]), w(q[1]), m, [0, 0, 1, 0, 1, 0.1, 0, 0.1], V(1, 0, 0)); q4(q[0], q[1], w(q[1]), w(q[0]), m, [0, 0, 1, 0, 1, 0.1, 0, 0.1], V(0, 0, -1)); q4(q[3], q[2], w(q[2]), w(q[3]), m, [0, 0, 1, 0, 1, 0.1, 0, 0.1], V(0, 0, 1)); };
  const e = MOVIL ? 0.8 : 0.4, passa = (x) => x > -10.5 && x < 1.5; let j = 0;
  for (let x = l[0]; x < l[1] - 0.05; j++) { const g = 0.85 + 0.3 * h1(j * 3.3); if (passa(x)) { pl(x + 0.02, x + 0.98, l[2] - 0.12, l[3] + 0.12, Y - 0.005, g); x += 1; } else { pl(x + e / 2 - 0.05, x + e / 2 + 0.05, l[2] - 0.1, l[3] + 0.1, Y - 0.01, g); x += e; } }
  for (const [z0, z1] of [[n[2], l[2]], [l[3], s[3]]]) for (let z = z0; z < z1 - 0.05; z += e, j++) pl(n[0] - 0.1, n[1] + 0.1, z + e / 2 - 0.05, z + e / 2 + 0.05, Y - 0.01, 0.85 + 0.3 * h1(j * 3.3));
  for (const z of [l[2], l[3]]) for (let x = l[0]; x < l[1]; x += 2) pl(x, x + 2, z * 1 - 0.05, z * 1 + 0.05, Y - 0.04, 0.8);
  // suelo para las ruedas: tapa y losas
  const so = (x0, x1, z0, z1) => { for (let x = x0; x < x1 - 0.01; x += 8) { const X = Math.min(x1, x + 8); solera([V(x, Y + 0.05, z0), V(X, Y + 0.05, z0), V(X, Y + 0.05, z1), V(x, Y + 0.05, z1)], 0.6); } };
  so(l[0] - LL, l[1] + LL, l[2] - LL, l[3] + LL); for (const [z0, z1] of [[n[2] - 0.6, l[2] - LL], [l[3] + LL, s[3] + LL]]) for (let z = z0; z < z1; z += 8) { const Z = Math.min(z1, z + 8); solera([V(n[0] - LL, Y + 0.05, z), V(n[1] + LL, Y + 0.05, z), V(n[1] + LL, Y + 0.05, Z), V(n[0] - LL, Y + 0.05, Z)], 0.6); }
}

// ---------------------------------------------------------------- podio
const PUERTAS = [[PI, 3.3], [2 * PI, 3.3]], MENUTS = [[1.92, 1.0], [2.52, 1.1], [3.84, 1.1], [5.02, 1.0], [5.5, 1.1], [0.42, 1.1]]; // puertas grandes en los extremos del eje largo; portillos, repartidos
/** Muro del podio de cada mitad, con la cara a la arena: sillares, cornisa y puertas. Choca por la misma linea. */
export function podi() {
  tria('arena');
  MITATS.forEach(([t0, t1], im) => {
    const D = -0.12, a = t0(0), b = t1(0), n = Math.round(llarg(a, b, 0) / (MOVIL ? 3.5 : 2.2)), pts = Array.from({ length: n + 1 }, (_, i) => { const p = PE(lerp(a, b, i / n), D, 0); return [p.x, p.z]; }), C = cami(pts);
    const on = (t) => { for (const q of [t, t + 2 * PI, t - 2 * PI]) if (q > a + 0.06 && q < b - 0.06) return llarg(a, q, D); return null; }, buits = [], arcs = [];
    for (const [t, w] of PUERTAS) { const u = on(t); if (u !== null) { buits.push({ u0: u - w / 2, u1: u + w / 2, y0: A.y - 1, y1: A.y + 3.25, arc: true }); arcs.push([u, w]); } }
    for (const [t, w] of MENUTS) { const u = on(t); if (u !== null) buits.push({ u0: u - w / 2, u1: u + w / 2, y0: A.y - 1, y1: A.y + 1.62 }); }
    const alza = (u) => Math.max(0, ...arcs.map(([c]) => 2.6 * (1 - smoothstep(3.0, 4.4, Math.abs(u - c))))), G = 0.9;
    // el muro se dibuja desde su cara vista: el eje va medio grueso hacia fuera
    muralla(P, C, { alt: (u) => A.y + 1.95 + alza(u), peu: () => A.y, gruix: 0, dos: false, id: 11 + im * 3, menjat: 0, relleu: MOVIL ? 0.2 : 0.8, pedac: 0.55, buits, to: [0.98, 0.95, 0.90], caps: false, pas: MOVIL ? 6 : 2.2 });
    for (const [u, w] of arcs) { arcada(P, C, u, A.y + 3.25 - w / 2, w / 2, { off: 0, dv: 0.62, n: MOVIL ? 9 : 13, surt: 0.07, fons: G }); boca(C, u, w, A.y + 3.25 - w / 2, G, true); coronat(C, u); }
    for (const q of buits) if (!q.arc) { boca(C, (q.u0 + q.u1) / 2, q.u1 - q.u0, q.y1, 0.55, false); capsa(P, C, q.u0 - 0.28, q.u1 + 0.28, q.y1, q.y1 + 0.33, -0.3, 0.07, CAR, { f: 1.08 }); }
    // cornisa: moldura de 0,3 m con piezas perdidas
    const cn = Math.round(C.L / (MOVIL ? 3 : 1.6)); for (let i = 0; i < cn; i++) { const u0 = (i / cn) * C.L, u1 = ((i + 1) / cn) * C.L, um = (u0 + u1) / 2, r = h1(i * 3.9 + im * 17); if (arcs.some(([c]) => Math.abs(um - c) < 3.9)) continue; const f = 0.88 + 0.28 * h1(i * 5.1), y = A.y + 1.8; if (r < 0.2) { capsa(P, C, u0, u1, y, y + 0.4, -0.7, -0.10, CIC, { f: 0.8, baix: false }); continue; } capsa(P, C, u0 + 0.01, u1 - 0.01, y, y + 0.16, -0.4, 0.09, CAR, { f: f * 0.95 }); capsa(P, C, u0 + 0.01, u1 - 0.01, y + 0.16, y + 0.42, -0.7, 0.20 - 0.05 * r, CAR, { f: f * 1.1, bisell: MOVIL ? 0 : 0.03 }); }
    // sillares caidos al pie
    if (!MOVIL) for (let i = 0; i < C.L / 1.5; i++) { const r = h1(i * 7.7 + im * 3); if (r > 0.62) continue; const u = i * 1.5 + r, q = C.at(Math.min(C.L, u)), w = 0.5 + 0.7 * h1(i * 1.9), rr = h1(i * 4.4); if (buits.some((z) => u > z.u0 - 0.6 && u < z.u1 + 0.6)) continue; bloc(q.x + q.nx * 0.24, A.y - 0.06, q.z + q.nz * 0.24, q.dx + 0.1 * (rr - 0.5), q.dz, w, 0.20 + 0.22 * rr, 0.36, rr, [0.92, 0.88, 0.80]); }
    const paso = []; for (let u = 0; u < C.L + 0.01; u += C.L / Math.round(C.L / 4.5)) { const q = C.at(Math.min(C.L, u)); paso.push([q.x - q.nx * 0.40, A.y - 0.3, q.z - q.nz * 0.40]); } xoc(paso, 1.0, 0, 2.5);
    for (const [u] of arcs) { const L0 = []; for (const k of [-3.6, 0, 3.6]) { const q = C.at(u + k); L0.push([q.x - q.nx * 0.45, A.y + 2, q.z - q.nz * 0.45]); } xoc(L0, 1.0, 0, 2.55); }
  });
}
/** Hueco de una puerta: jambas, fondo negro y, en las grandes, reja. */
function boca(C, u, w, ys, g, gran) {
  const p = (l, o, y) => { const q = C.at(u + l); return V(q.x + q.nx * o, y, q.z + q.nz * o); }, q = C.at(u), n = V(q.fx, 0, q.fz), y0 = A.y - 0.05, r = w / 2, m = { layer: CAR.layer }, to = [0.72, 0.68, 0.62], uv = [0, 0, g, 0, g, 2, 0, 2].map((v) => v * CAR.k);
  q4(p(-r, 0, y0), p(-r, -g, y0), p(-r, -g, ys), p(-r, 0, ys), m, uv, V(q.dx, 0, q.dz), [to, per(to, 0.3), per(to, 0.3), to]); q4(p(r, 0, y0), p(r, -g, y0), p(r, -g, ys), p(r, 0, ys), m, uv, V(-q.dx, 0, -q.dz), [to, per(to, 0.3), per(to, 0.3), to]);
  const yt = gran ? ys + r + 0.1 : ys + 0.05; q4(p(-r - 0.1, -g, y0), p(r + 0.1, -g, y0), p(r + 0.1, -g, yt), p(-r - 0.1, -g, yt), negre, [0, 0, 1, 0, 1, 1, 0, 1], n);
  if (gran) { const k = MOVIL ? 6 : 13; for (let i = 0; i <= k; i++) { const l = lerp(-r + 0.05, r - 0.05, i / k), h = ys + Math.sqrt(Math.max(0, r * r - l * l)); P.bar(0, p(l, -0.42, y0), p(l, -0.42, h), 0.045, 0.045, corten, n); } for (const y of [A.y + 0.35, A.y + 1.5]) P.bar(0, p(-r, -0.42, y), p(r, -0.42, y), 0.05, 0.05, corten); }
}
/** Cara de atras y remate del lienzo alzado sobre las puertas grandes. */
function coronat(C, u) { for (let l = -4.2; l < 4.1; l += 1.4) { const r = h1(l * 3 + u), y = A.y + 1.95 + 2.6 * (1 - smoothstep(3.0, 4.4, Math.abs(l + 0.7))); if (y < A.y + 2.6) continue; const q = C.at(u + l + 0.7), h = y - A.y - 2.06 + 0.25 * r, n = Math.max(1, Math.round(h / 0.6)); for (let k = 0; k < n; k++) { const s = h1(k * 5.3 + r * 9), c = 0.86 + 0.24 * s, o = (k % 2) * 0.35 - 0.17; bloc(q.x - q.nx * 0.47 + q.dx * o, A.y + 1.9 + k * h / n, q.z - q.nz * 0.47 + q.dz * o, q.dx, q.dz, 1.38, h / n - 0.01, 0.84 + 0.08 * s, s, [c, c * 0.96, c * 0.88]); } } }

// ---------------------------------------------------------------- iglesia
/** Santa Maria del Miracle: planta de cruz latina, muros de sillar romano reaprovechado de 1 a 3 m y una esquina con su arco. Ruina, sin mas. */
export function esglesia() {
  tria('arena'); const cz = 0.5, X = [9.2, 18.4, 23.6, 27.0], h = 4.0, hc = 3.1, Z0 = -6.4, Z1 = 7.4, G = 0.85, y = A.y, g = G / 2, llarga = (p, i) => { let l = 0; for (let k = 1; k <= i; k++) l += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); return l; };
  const natural = (q) => y + clamp(1.75 + 2.1 * fbm((q.x + q.z) / 4.1, (q.x - q.z) / 9, 3, 83) + 0.5 * smoothstep(18, 23, q.x) + 2.6 * smoothstep(0.1, 0.7, 1 - Math.hypot(q.x - 21, q.z - Z0) / 5.5), 0.95, 4.6);
  /** Lienzo por los puntos p, con la cara de fuera a la derecha. saeteres: a k m del punto i; obert: m del centro del hueco que no choca. */
  const llenc = (p, id, { alt = natural, saeteres = [], buits = [], obert = null } = {}) => {
    const C = cami(densa(p)), H = (u) => alt(C.at(clamp(u, 0, C.L - 1e-3))); for (const [i, k] of saeteres) { const u = llarga(p, i) + k; buits.push({ u0: u - 0.14, u1: u + 0.14, y0: y + 0.6, y1: y + 1.9 }); }
    muralla(P, C, { alt: H, peu: () => y, gruix: G, id, menjat: 0.8, relleu: MOVIL ? 0.2 : 0.7, buits, to: [1.05, 0.98, 0.88], pas: MOVIL ? 6 : 3 });
    // choques: los mismos muros; quedan abiertos el portal de poniente y el brazo del mar, para que nadie se quede dentro
    for (let u = 0; u < C.L - 0.05;) { const c = [...C.cants, C.L].find((k) => k > u + 0.05); for (const [a, b] of obert !== null && obert > u && obert < c ? [[u, obert - 1.9], [obert + 1.9, c]] : [[u, c]]) { const m = C.at(a + 0.001), q = C.at(b - 0.001); xoc([[m.x, y - 0.3, m.z], [q.x, y - 0.3, q.z]], G, 0, clamp((H(a) + H(b)) / 2 - y + 0.3, 1.4, 3.6)); } u = c; }
    return C;
  };
  llenc([[X[1], Z0 + g], [X[1], cz - h], [X[0], cz - h], [X[0], cz - 2.2]], 23, { saeteres: [[1, 2.8], [1, 6.0]] });
  const sud = [[X[0], cz + 2.2], [X[0], cz + h], [X[1], cz + h], [X[1], Z1], [X[2], Z1], [X[2], cz + hc], [X[3], cz + hc], [X[3], cz - hc], [X[2], cz - hc], [X[2], Z0 + g]], uS = llarga(sud, 3) + (X[2] - X[1]) / 2;
  llenc(sud, 29, { saeteres: [[1, 6.4], [6, 3.1]], buits: [{ u0: uS - 1.9, u1: uS + 1.9, y0: y - 1, y1: y + 20 }], obert: uS });
  // hastial del norte, el que mas alto queda: entero alrededor de su arco
  const r = 1.05, uN = (X[2] - X[1]) / 2 + g, N = llenc([[X[2] + g, Z0], [X[1] - g, Z0]], 37, { alt: (q) => y + 4.55 + 0.45 * smoothstep(20.5, 23.5, q.x) - 0.35 * smoothstep(20, 18, q.x) + 0.5 * fbm(q.x / 2.2, 1.3, 2, 84), buits: [{ u0: uN - r, u1: uN + r, y0: y - 1, y1: y + 3.3, arc: true }] });
  for (const sg of [1, -1]) arcada(P, N, uN, y + 3.3 - r, r, { off: g, dv: 0.45, n: 9, surt: 0.03, fons: g, sg });
  bloc(21, y + 3.5, Z0, 1, 0, 1.36, 0.70, G - 0.02, 0.37, [1.02, 0.95, 0.86]); // clave: muralla() no deja sillares sin apoyo sobre el hueco
  // pavimento de losas y basas de los pilares del crucero
  for (const [x0, x1, z0, z1] of [[X[0], X[3], cz - hc, cz + hc], [X[0], X[1], cz - h, cz - hc], [X[0], X[1], cz + hc, cz + h], [X[1], X[2], Z0, cz - hc], [X[1], X[2], cz + hc, Z1]]) q4(V(x0, Y - 0.01, z0), V(x1, Y - 0.01, z0), V(x1, Y - 0.01, z1), V(x0, Y - 0.01, z1), CAR, [x0, z0, x1, z0, x1, z1, x0, z1].map((v) => v * CAR.k), UP, Array(4).fill([0.92, 0.88, 0.82]));
  for (const [x, z] of [[X[1] + 0.3, cz - hc], [X[1] + 0.3, cz + hc], [X[2] - 0.3, cz - hc], [X[2] - 0.3, cz + hc]]) { const q = h1(x * 3 + z); bloc(x, y, z, 1, 0, 1.1, 0.55 + 0.5 * q, 1.1, q, [1, 0.94, 0.84]); }
}
