// Horda de la vall de Nuria: gente de excursion en la terraza, la estacion, el telesilla y el albergue, paseantes sobre el hielo del lago, y
// cinco pistas de esqui que cruzan la carretera a toda marcha (zombies/pistes.js). La cita con el jugador en cada cruce la lleva la pista.
import { MOVIL } from '../../../core/device.js';

export const MIX = { // pesos por ambiente
  visita: { excursionista: 3, turista: 1.2, debutant: 1.8, esquiador: 1.6, taula: 1.2, trineu: 1.8 },
  neu: { esquiador: 3, taula: 2.4, debutant: 2, trineu: 1.4, excursionista: 0.8 }, gel: { excursionista: 3, trineu: 2, turista: 1, taula: 1, debutant: 1 }, cami: { excursionista: 5, trineu: 1, taula: 0.7 },
};
/** Mezcla de los corros que esperan junto a las rampas. */
export const RAMPAS = 'neu';

/** Pistas (ver Pista en zombies/pistes.js). costat: metros a la derecha del eje de la pista del mapa. */
export function pistes(T) {
  const L = Object.fromEntries((T.LLOC.pistes ?? []).map((p) => [p.id, p]));
  const linia = (p, costat = 0, a = 0, b = 1e9) => { const o = [], n = p.pts.length; b = Math.min(b, n - 1); for (let i = a; ; i = Math.min(b, i + 5)) { const q = p.pts[i], u = p.pts[Math.max(0, i - 1)], v = p.pts[Math.min(n - 1, i + 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; o.push([q[0] - ((v[1] - u[1]) / l) * costat, q[1] + ((v[0] - u[0]) / l) * costat]); if (i >= b) return o; } };
  const passos = (p, costat = 0) => p.creua.map((c) => { const q = linia(p, costat, Math.max(0, c.i - 1), c.i + 1)[0]; return { s: c.s, x: q[0], z: q[1] }; });
  const def = (id, p, costat, o, a, b) => ({ id, punts: linia(p, costat, a, b), passos: passos(p, costat), ...o });
  return [
    // s 377: el monitor baja de espaldas con su fila de debutantes en cuna, y a su lado los que van a la cola del telesilla
    def('conga', L.verda, 4.6, { ample: 3, gir: [1.5, 30], tren: { n: [8, 6], pas: 2.6, v: 5.4, esquena: true }, guia: 'monitor', kinds: ['debutant'] }),
    def('verda', L.verda, -3.4, { ample: 9, v: [4, 8.5], gir: [1.9, 27], n: [13, 8], cua: { n: 4, pas: 1.5 }, kinds: ['esquiador', 'debutant', 'taula', 'esquiador', 'trineu'] }),
    // s 881: virajes largos y tablas
    def('mulleres', L.mulleres, 0, { ample: 14, v: [5, 10], gir: [2.6, 33], n: [16, 8], kinds: ['esquiador', 'taula', 'esquiador', 'taula', 'esquiador'] }, 0, 135),
    // s 1023: corredores en posicion de huevo, a tumba abierta
    def('bestia', L.bestia, 0, { ample: 13, v: [7, 14], gir: [0.9, 44], n: [10, 6], cursa: true, kinds: ['esquiador'] }),
    // s 1317: salto por encima de la carretera, de muro de nieve a muro de nieve; uno de cada tres no llega
    def('bac', L.bac, 0, { ample: 15, v: [6, 11], gir: [1.4, 30], n: [13, 8], kinds: ['esquiador', 'taula', 'esquiador'], salt: { d: 88, a: 44, alt: 2.3, rampa: [9, 1.6], ample: 5, curt: 17 } }),
    // s 2147: adultos en trineo de plastico; unos cuantos, enganchados en fila
    def('trineus', L.creus, 1.8, { ample: 9, v: [4, 9.5], gir: [1.1, 36], n: [8, 5], kinds: ['trineu'] }),
    def('tren', L.creus, -3.8, { ample: 2, gir: [0.8, 40], tren: { n: [5, 3], pas: 1.75, v: 7.6, clip: 'trineu' }, kinds: ['trineu'] }),
  ];
}

export function reparto({ ctx, T, R, rnd, L, q, out, free, crowded, fresh, group, lane, sideOnly, names }) {
  const { ZONES: Z, sample, project, START_S, LLOC } = T, { TERRASSA: E, ESTACIO: S, CADIRA: C, ALBERG: A, TELE, TELE2, QUADRES, PASTORS: P } = LLOC, _q = {}, k = (n) => (MOVIL ? Math.max(1, Math.round(n * 0.55)) : n);
  const enPista = (m) => ({ ok: (x, z) => { project(x, z, q); return Math.abs(q.lat) < q.hw + m; } }), fora = (m) => (x, z) => { project(x, z, q); return q.dist > q.hw + m && LLOC.pista(x, z) === null; };
  // la terraza: los de los selfies, los que toman el sol y los que ya no se levantan
  for (const [u, v, n] of [[0.1, 0.55, 5], [0.32, 0.7, 6], [0.68, 0.6, 6], [0.9, 0.7, 5]]) group(E.x0 + (E.x1 - E.x0) * u, E.z0 + (E.z1 - E.z0) * v, k(n), 3, 'visita', { suelto: 1 });
  for (const [x, z, n] of [[-36, 36, 5], [-4, 44, 6], [24, 38, 5]]) group(x, z, k(n), 4, 'visita', { suelto: 2, ok: fora(3) });
  // aceras, pasos de cebra y rezagados en plena recta
  for (let i = 0, n = MOVIL ? 7 : 12; i < n; i++) lane(Z.plaza[0] + 10 + ((i + rnd(0.1, 0.9)) * (L(Z.plaza) - 16)) / n, (i % 2 ? 1 : -1) * 10.2, 2 + (R() * 2.4 | 0), 4, 'visita', { ok: sideOnly });
  for (const s of ctx.terrain?.crosswalks ?? T.DEF.pasos) { const a = sample(s, -11), b = sample(s, 11); for (let i = 0; i < 5; i++) { const t = rnd(0.05, 0.95), x = a.x + (b.x - a.x) * t + rnd(-1.4, 1.4), z = a.z + (b.z - a.z) * t; if (free(x, z) && !crowded(x, z)) out.push({ x, z, kind: fresh('visita', x, z), group: { x: sample(s).x, z: sample(s).z, r: 12 }, cross: [a.x, a.z, b.x, b.z] }); } }
  for (let i = 0; i < 5; i++) lane(START_S + 40 + i * 32, rnd(-6, 6), 1, 1.5, 'visita');
  // estacion, telecabina y pie del telesilla
  group((S.x0 + S.x1) / 2, S.z1 + 9, k(6), 4, 'visita', { suelto: 1.5, ok: fora(1.5) }); group(S.x0 - 5, S.z0 + 20, k(5), 4, 'visita', { suelto: 1.5, ok: fora(1.5) });
  group(TELE.x0 + 12, TELE.z1 + 5, k(5), 3.4, 'neu', { suelto: 1, ok: fora(1.5) }); group(C.x0 + 8, C.z0 + 7, k(6), 4, 'neu', { suelto: 1 }); group(C.x0 + 6, C.z1 - 5, k(5), 3.4, 'neu', { suelto: 1 });
  // s 881: los de la tabla, sentados en fila en medio del paso, como siempre
  { const p = LLOC.pistes.find((o) => o.id === 'mulleres'), t = names.indexOf('taula'), s0 = p?.creua[0]?.s; if (p && t >= 0) for (let i = 0, n = MOVIL ? 4 : 6; i < n; i++) { const a = sample(s0 + (i - (n - 1) / 2) * 1.75 + rnd(-0.2, 0.2) + 2.5, -3.4 + rnd(-0.5, 0.5), _q), b = p.pts[Math.min(p.pts.length - 1, p.creua[0].i + 6)]; out.push({ x: a.x, z: a.z, kind: t, group: { x: a.x, z: a.z, r: 1 }, keep: true, posa: 'assegut', h: Math.atan2(b[0] - a.x, b[1] - a.z) + rnd(-0.35, 0.35) }); } }
  // orilla de cada cruce: los que esperan para cruzar y los que miran
  for (const p of LLOC.pistes) for (const c of p.creua) for (const side of [-1, 1]) lane(c.s + side * (p.half + 9), side * (sample(c.s, 0, _q).hw + 1.4), k(2), 2, 'neu', { suelto: 1 });
  // sobre el hielo del lago, lejos de la linea del atajo; alguno patina, casi todos resbalan
  const gel = (x, z) => LLOC.llac(x, z) < -5 && (LLOC.drecera(x, z)?.d ?? 99) > 7 && LLOC.AIGUA.every(([a, b, r]) => Math.hypot(a - x, b - z) > r + 6);
  for (const [x, z, n] of [[-62, 178, 6], [-88, 196, 5], [-112, 214, 6], [-138, 250, 6], [-168, 284, 6], [-192, 296, 4], [-198, 204, 4], [-172, 172, 3]]) group(x, z, k(n), 7, 'gel', { suelto: 5, ok: gel });
  // albergue y estacion de arriba del telecabina, cuadras y cabana dels Pastors
  group(A.x0 + 16, A.z0 - 8, k(6), 4, 'neu', { suelto: 2, ok: fora(2) }); group(A.x1 - 14, A.z0 - 8, k(5), 4, 'visita', { suelto: 2, ok: fora(2) }); group(TELE2.x0 + 8, TELE2.z0 - 7, k(5), 4, 'neu', { suelto: 2, ok: fora(2) });
  group(QUADRES.x1 + 6, (QUADRES.z0 + QUADRES.z1) / 2, k(3), 3, 'visita', { suelto: 2 }); if (!MOVIL) { group(P.x0 + 10, P.z1 + 6, 5, 4, 'neu', { suelto: 2 }); group(P.x1 - 8, P.z1 + 9, 4, 3, 'neu', { suelto: 2 }); }
  // por la calzada, de dos en dos, y por los atajos
  for (const [z, n, w] of [[Z.eina, 7, 5], [Z.pales, 4, 5], [Z.alta, 9, 5], [Z.baixada, 12, 5], [Z.llac, 5, 5], [Z.tunel, 2, 4], [Z.puente, 3, 4], [Z.riba, 4, 5], [Z.balco, 7, 5]]) for (let i = 0; i < n; i++) lane(z[0] + 14 + (i + R()) * (L(z) - 28) / n, rnd(-w, w), 1 + (R() * 1.9 | 0), 3, 'cami', enPista(2.2));
  for (const d of LLOC.dreceres) if (d.id !== 'llac') for (let i = d.i0 + 8; i < d.i1 - 6; i += 13) { const a = d.pts[i]; group(a[0] + rnd(-3, 3), a[1] + rnd(-3, 3), 1, 2, 'cami', { suelto: 2 }); }
}
