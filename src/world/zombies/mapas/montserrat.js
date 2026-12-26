// Horda de Montserrat: grupos de autocar en la placa, la escalinata y el mirador; excursiones en fila india por los arcenes; boletaires
// en la linde del bosque y los atajos; escaladores al pie de la roca; merienda en Santa Cecilia y unos pocos en la Santa Cova.
import { MOVIL } from '../../../core/device.js';

export const MIX = { // pesos por ambiente
  visita: { turista: 5, pamela: 3.4, heladero: 0.7, excursionista: 0.8 }, placa: { turista: 4, pamela: 2.6, heladero: 1.5, excursionista: 2.2, escalador: 0.5, boletaire: 0.3 },
  sender: { excursionista: 4.2, turista: 1.8, escalador: 1.3, boletaire: 1.6, pamela: 1 }, bosc: { boletaire: 7, excursionista: 1 }, paret: { escalador: 6, excursionista: 1.4 },
  berenar: { excursionista: 3.4, pamela: 2.2, turista: 2, heladero: 0.9, boletaire: 1.4 },
};
/** Mezcla de los corros que esperan junto a las rampas. */
export const RAMPAS = 'sender';

export function reparto({ ctx, T, R, rnd, L, q, out, free, crowded, fresh, group, lane, sideOnly, names }) {
  const { ZONES: Z, sample, project, wrapS, START_S, LLOC } = T, { PLAZA: P, ESCALA: E, PUJADA, MIRADOR: M, COVA, CECILIA: C, ARC, dreceres } = LLOC, _q = {}, fixos = MOVIL ? {} : { each: { keep: true } }; // los corros de autocar no se aclaran con el tope de poblacion: medio autocar no se lee
  const dins = (r, m) => ({ ok: (x, z) => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m }), enPista = (m) => ({ ok: (x, z) => { project(x, z, q); return Math.abs(q.lat) < q.hw + m; } });
  /** Fila india de n por el arcen: busca cerca de s un tramo despejado de punta a punta (l = lo que andan). */
  const fila = (s, n, l = 16) => {
    if (MOVIL) n = Math.ceil(n * 0.6); const k = Math.max(0, names.indexOf('excursionista')); for (let t = 0; t < 46; t++) {
      const s0 = wrapS(s + (t >> 1) * (t & 2 ? 2.5 : -2.5)), side = t & 1 ? -1 : 1, largo = l + n * 1.75, lat = side * (sample(s0, 0, _q).hw + ((ctx.terrain?.rails ?? []).some((r) => r.side === side && s0 + largo > r.a - 2 && s0 < r.b + 2) ? 0.55 : 1.5)); let bien = true;
      for (let d = -1; bien && d < largo; d += 1.2) { const p = sample(wrapS(s0 + d), lat, _q); bien = free(p.x, p.z) && !crowded(p.x, p.z); } if (!bien) continue;
      const g = { x: 0, z: 0, r: 3 }, t0 = rnd(0, 60); for (let i = 0; i < n; i++) { const p = sample(wrapS(s0 + i * 1.75), lat, _q); out.push({ x: p.x, z: p.z, kind: k, group: i ? g : Object.assign(g, { x: p.x, z: p.z }), fila: { s: s0, lat, l, i, t0 }, keep: true }); } return;
    }
  };
  /** Linde del bosque: de uno en uno o por parejas, entre el arcen y los primeros troncos. */
  const linde = (z, n) => { for (let i = 0; i < n; i++) { const s = z[0] + 14 + (i + rnd(0.1, 0.9)) * (L(z) - 28) / n, a = R() < 0.5 ? -1 : 1; for (const side of [a, -a]) { const n0 = out.length; lane(s, side * (sample(s, 0, _q).hw + rnd(2.6, 6.5)), R() < 0.35 ? 2 : 1, 2.4, 'bosc', { suelto: 1.5, ok: (x, y) => { project(x, y, q); return q.dist > q.hw + 1.6; } }); if (out.length > n0) break; } } };

  // la placa: autocares enteros pegados a su guia, la escalinata, la rampa de coches y el mirador
  for (const [u, v, n] of [[0.16, 0.30, 7], [0.40, 0.18, 8], [0.62, 0.44, 7], [0.86, 0.24, 7], [0.84, 0.72, 6], [0.22, 0.74, 6]]) group(P.x0 + (P.x1 - P.x0) * u + rnd(-3, 3), P.z0 + (P.z1 - P.z0) * v + rnd(-3, 3), n, rnd(2.3, 3), 'visita', { suelto: 1, ...fixos, ...dins(P, 2) });
  const ex = (E.x0 + E.x1) / 2; group(ex, E.z0 - 6, 6, 3.4, 'placa'); group(ex, (E.z0 + E.z1) / 2, 6, 6, 'placa', dins(E, 1.2)); group(ex, E.z1 + 3, 5, 3.4, 'placa');
  for (const t of [0.25, 0.7]) group(PUJADA.b[0] + (PUJADA.c[0] - PUJADA.b[0]) * t, PUJADA.b[1] + (PUJADA.c[1] - PUJADA.b[1]) * t, 3, 3, 'sender');
  for (const [u, v, n] of [[0.22, 0.75, 6], [0.55, 0.85, 6], [0.8, 0.45, 5]]) group(M.x0 + (M.x1 - M.x0) * u, M.z0 + (M.z1 - M.z0) * v, n, 3.6, 'visita', { ...fixos, ...dins(M, 1.6) });
  // aceras, pasos de cebra y rezagados en plena recta
  for (let i = 0, n = 13; i < n; i++) lane(Z.plaza[0] + 20 + ((i + rnd(0.1, 0.9)) * (L(Z.plaza) - 40)) / n, (i % 2 ? 1 : -1) * 10.6, 2 + (R() * 2.6 | 0), 4, 'placa', { ok: sideOnly });
  for (const s of ctx.terrain?.crosswalks ?? T.DEF.pasos) { const a = sample(s, -11), b = sample(s, 11); for (let i = 0; i < 5; i++) { const t = rnd(0.05, 0.95), x = a.x + (b.x - a.x) * t + rnd(-1.4, 1.4), z = a.z + (b.z - a.z) * t; if (free(x, z) && !crowded(x, z)) out.push({ x, z, kind: fresh('placa', x, z), group: { x: sample(s).x, z: sample(s).z, r: 12 }, cross: [a.x, a.z, b.x, b.z] }); } }
  for (let i = 0; i < 8; i++) lane(START_S + 45 + i * 40, rnd(-6, 6), 1, 1.5, 'placa');
  // carretera de las agujas: filas por el arcen, escaladores al pie de la roca y bajo el arco
  for (const [t, n] of [[0.08, 6], [0.36, 7], [0.82, 6]]) fila(Z.agujas[0] + L(Z.agujas) * t, n);
  for (const t of [0.2, 0.52, 0.92]) for (const side of [-1, 1]) { const n0 = out.length, s = Z.agujas[0] + L(Z.agujas) * t; lane(s, side * (sample(s, 0, _q).hw + 3.4), 4, 3, 'paret', { suelto: 1.5 }); if (out.length > n0) break; }
  { const s = project(ARC[0], ARC[1], {}).s; for (const d of [-15, 14]) lane(s + d, rnd(-4, 4), 3, 3, 'paret', enPista(2.4)); }
  // Santa Cecilia: merienda en el prado, y boletaires cortando por los atajos
  for (const [u, v] of [[0.12, 0.16], [0.88, 0.16], [0.14, 0.86], [0.86, 0.84]]) group(C.x0 + (C.x1 - C.x0) * u, C.z0 + (C.z1 - C.z0) * v, 5, 3.2, 'berenar', { suelto: 1, ...dins(C, 0.6) });
  for (const d of dreceres) for (let i = d.i0 + 5; i < d.i1 - 3; i += 7) { const a = d.pts[i]; group(a[0] + rnd(-3, 3), a[1] + rnd(-3, 3), 1, 2, 'bosc', { suelto: 2 }); }
  fila(Z.herraduras[0] + L(Z.herraduras) * 0.3, 6); fila(Z.cornisa[0] + L(Z.cornisa) * 0.55, 7); fila(Z.vuelta[0] + L(Z.vuelta) * 0.62, 6);
  linde(Z.herraduras, 11); linde(Z.cornisa, 8); linde(Z.cova, 5); linde(Z.vuelta, 13);
  // por la calzada, de dos en dos
  for (const [z, n, w] of [[Z.agujas, 6, 6], [Z.herraduras, 7, 7], [Z.cornisa, 6, 6], [Z.puente, 6, 5], [Z.cova, 5, 6], [Z.tunel, 3, 4], [Z.vuelta, 7, 7]]) for (let i = 0; i < n; i++) lane(z[0] + 12 + (i + R()) * (L(z) - 24) / n, rnd(-w, w), 2 + (R() * 1.5 | 0), 3, 'sender', enPista(2.4));
  // Santa Cova: unos pocos, sin acercarse a la puerta
  group(COVA.x0 + 9, COVA.z1 - 7, 3, 3, 'sender', dins(COVA, 1.5)); group(COVA.x1 - 8, COVA.z1 - 6, 3, 3, 'berenar', dins(COVA, 1.5));
}
