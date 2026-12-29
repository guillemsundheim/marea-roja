// Alrededor del anfiteatro: barandilla galvanizada del borde alto, puerta de poniente con sus cuatro pilares de sillar y borde del cesped.
// La barandilla se corta con holgura a los lados del atajo, por donde los coches entran volando.
import { xoc } from './obra_nuria_comu.js';
import { cami, muralla } from './obra_roma.js';
import { L, MITATS, MOVIL, P, PE, PI, Rt, UP, V, corten, h1, lerp, llarg, q4, terra, tria } from './obra_tarragona_amfi_comu.js';

const GALVA = { layer: L.galva, tint: [0.66, 0.67, 0.68] }, _d = V(), _r = V(), _u = V();
/** Tubo de tres caras: de lejos es una linea y cuesta seis triangulos. */
function tub(a, b, g, m) { _d.subVectors(b, a).normalize(); _r.crossVectors(_d, Math.abs(_d.y) > 0.9 ? V(1, 0, 0) : UP).normalize(); _u.crossVectors(_r, _d); const c = [0, 1, 2].map((k) => { const t = (k / 3) * 2 * PI + PI / 6; return _r.clone().multiplyScalar(Math.cos(t) * g).addScaledVector(_u, Math.sin(t) * g); }), l = a.distanceTo(b); for (let k = 0; k < 3; k++) { const p = c[k], q = c[(k + 1) % 3]; q4(a.clone().add(p), b.clone().add(p), b.clone().add(q), a.clone().add(q), m, [0, 0, l, 0, l, 0.1, 0, 0.1], p.clone().add(q)); } }

/** Barandilla con aspas entre los parametros t0 y t1, a d m del borde de la grada. */
function baranda(t0, t1, d) {
  const n = Math.max(2, Math.round(llarg(t0, t1, 22) / (MOVIL ? 4.4 : 2.2))), R = (t) => (Rt(t - 0.06) + Rt(t) + Rt(t + 0.06)) / 3 + d, pt = Array.from({ length: n + 1 }, (_, i) => { const t = lerp(t0, t1, i / n), p = PE(t, R(t), 0).clone(); p.y = terra(p.x, p.z); return p; }), h = (p, y) => V(p.x, p.y + y, p.z), xs = [];
  for (let i = 0; i <= n; i++) { const p = pt[i]; tub(h(p, -0.1), h(p, 1.05), 0.028, GALVA); if (i % (MOVIL ? 2 : 3) === 0 || i === n) xs.push([p.x, p.y, p.z]); if (i === n) break; const q = pt[i + 1]; tub(h(p, 1.05), h(q, 1.05), 0.032, GALVA); tub(h(p, 0.14), h(q, 0.14), 0.022, GALVA); if (!MOVIL) { tub(h(p, 0.14), h(q, 1.03), 0.016, GALVA); tub(h(p, 1.03), h(q, 0.14), 0.016, GALVA); } }
  xoc(xs, 0.14, -0.2, 1.05, 'rail');
}
/** Fleje de acero que separa el paseo del cesped. */
function fleix(t0, t1, d) { const n = Math.round(llarg(t0, t1, 26) / (MOVIL ? 6 : 3)), p = (i, y) => { const t = lerp(t0, t1, i / n), q = PE(t, Rt(t) + d, 0).clone(); q.y = terra(q.x, q.z) + y; return q; }; for (let i = 0; i < n; i++) { const a = p(i, -0.1), b = p(i + 1, -0.1), c = p(i + 1, 0.09), e = p(i, 0.09), m = V(-(b.z - a.z), 0, b.x - a.x); for (const s of [1, -1]) q4(a, b, c, e, corten, [0, 0, 3, 0, 3, 0.2, 0, 0.2], m.clone().multiplyScalar(s)); } }

/** Pilares de sillar que flanquean la galeria de poniente, comidos hacia fuera. */
function pilars() {
  const t = PI, n = V(-1, 0, 0), R = Rt(t) + 2.0; tria('voltant');
  [[-5.2, 1.5, 6.2, 2.9], [-2.75, 1.7, 7.4, 3.9], [2.75, 1.7, 6.8, 3.6], [5.4, 1.6, 7.8, 3.1]].forEach(([z, g, l, h], i) => {
    const a = PE(t, R, 0).clone(), b = a.clone().addScaledVector(n, l), p = [[a.x, z], [b.x, z]], C = cami(p), peu = (u) => { const q = C.at(Math.min(C.L - 1e-3, Math.max(0, u))); return terra(q.x, q.z); };
    const alt = (u) => peu(C.L / 2) + h * (1 - 0.42 * (u / C.L) ** 1.6) + 0.9 * (h1(Math.round(u / 1.1) * 3.1 + i * 7) - 0.5); muralla(P, C, { alt, peu, gruix: g, id: 71 + i, menjat: 0.8, relleu: MOVIL ? 0.3 : 1, to: [1.12, 1.02, 0.88], pas: MOVIL ? 5 : 2 });
    const y = Math.min(peu(0), peu(C.L)); xoc([[p[0][0], y, z], [p[1][0], y, z]], g, -0.3, h * 0.8);
  });
}
export function voltant() {
  tria('voltant'); pilars(); tria('voltant');
  const w1 = MITATS[0][1], e0 = MITATS[1][0], lluny = 0.40; baranda(PI + 0.42, w1(22) - lluny, 2.6); baranda(e0(22) + lluny, -0.42, 2.6);
  fleix(PI + 0.40, w1(26) - 0.30, 4.8); fleix(e0(26) + 0.30, -0.38, 4.8);
}
