// Horda de Tarragona: una reconstruccion historica de fin de semana que ha salido fatal, con los turistas que habian ido a verla. Cohortes en
// testudo que cruzan la calzada, carreras de carros en la Via Augusta y en la arena, gladiadores que se baten, senadores en la grada y
// discutiendo al pie del Pretori, centinelas dormidos en la muralla que se tiran al ver un coche, un centurion que hace de guia y dos castells.
import { MOVIL } from '../../../core/device.js';

export const MIX = { // pesos por ambiente
  platja: { flotador: 3.4, pamela: 2.4, turista: 2, heladero: 0.4 }, rambla: { turista: 3, pamela: 2, casteller: 1.2, flotador: 1, heladero: 0.8, senador: 0.6 }, visita: { turista: 4, pamela: 2.6, senador: 0.9, heladero: 0.5 },
  forum: { turista: 3, pamela: 2, senador: 2, casteller: 1.2, heladero: 0.7, legionari: 0.8 }, muralla: { turista: 2.4, legionari: 2, pamela: 1.4, senador: 0.8 }, cami: { legionari: 2.2, turista: 2, gladiador: 1.2, pamela: 0.8 },
  arena: { gladiador: 2, legionari: 1, senador: 0.6 }, volta: { gladiador: 2, senador: 1.4, legionari: 1.6 },
};
/** Mezcla de los corros que esperan junto a las rampas, y cuantos en cada uno: [ordenador, telefono]. */
export const RAMPAS = 'rambla', RAMPAS_N = [3, 2];
/** Hay muros a pie llano por todo el circuito (murs.js) y, al aclarar, se quita de donde mas gente hay (spawn.js). */
export const MURS = true, PAREJO = true;

/** Formaciones (ver Pista en zombies/pistes.js). La misma lista en todos los aparatos: en una sala se nombran por su sitio en ella; lo que cambia en el telefono es n. */
export function pistes(T) {
  const at = (s, lat) => { const p = T.sample(T.wrapS(s), lat); return [p.x, p.z]; }, pas = (s, lat = 0) => { const [x, z] = at(s, lat); return { s: T.wrapS(s), x, z }; };
  // el techo de escudos cae hacia el brazo izquierdo: solo se ve rojo si cruzan de la derecha del conductor a su izquierda
  const cohort = (id, s, punts, dins, tren) => ({ id, punts, dins, passos: [pas(s)], ample: 5, gir: [0, 30], dret: true, guia: 'centurio', kinds: ['legionari'], tren: { n: [21, 13], files: [4, 3], sep: 1.0, pas: 1.15, v: 1.6, clip: 'marxa', dins: 'testudo', cicle: 1.5, esquena: true, trenca: true, estret: 0.8, ...tren } });
  const A = T.LLOC.ARENA, volta = []; for (let i = 0; i <= 36; i++) { const t = ((-i % 36) / 36) * Math.PI * 2; volta.push([A.x - 9 + Math.cos(t) * 16, A.z + Math.sin(t) * 12.2]); } // por la mitad de poniente: la otra la ocupa la iglesia
  // carreras de verdad: calle arriba por un carril, media vuelta y calle abajo por el otro. Siempre se les encuentra, de espaldas o de cara, y no hay punta donde aparezcan ni se esfumen
  const pista = (a, b, l) => { const o = []; for (let s = a; s <= b; s += 9) o.push(at(s, l)); for (const [d, k] of [[l * 0.7, 0.7], [l, 0], [l * 0.7, -0.7]]) o.push(at(b + d, l * k)); for (let s = b; s >= a; s -= 9) o.push(at(s, -l)); for (const [d, k] of [[l * 0.7, -0.7], [l, 0], [l * 0.7, 0.7]]) o.push(at(a - d, l * k)); o.push(o[0]); return o; };
  // del arco de la derecha de la fachada del circo, por la acera, al paso de cebra: esto es la ida; la vuelta, por la otra acera hasta el arco de enfrente, es la misma del reves
  const FONT = [[2760.2, 13.7], [2756.5, 13.7], [2753.6, 14.3], [2751, 14.9], [2748.5, 14.2], [2746, 12.4], [2743.5, 11.5], [2741, 10.75], [2738, 10.4], ...[2733, 2728, 2723, 2718, 2713, 2708].map((s) => [s, 10.35]), [2704.4, 10.1], [2701.8, 8.8], [2700.3, 6.4], [2700, 3.6], [2700, 1.2]];
  const SG = 1049.9; // eje del portal: el del muro, que mide menos que la calzada
  return [
    // vienen formados por la acera del mar, giran en el paso de cebra y entran por el Portal de Sant Antoni
    cohort('cohort_antoni', SG, [...[1078, 1074, 1070].map((s) => at(s, 10.1)), ...[1066, 1062, 1058].map((s) => at(s, 9.85)), at(1054.2, 9.4), at(1051.4, 7.6), at(1050.1, 4.6), ...[1.5, -1.5, -4.5, -7.5, -10.5, -12.3, -14.2].map((l) => at(SG, l))], [0, 3.1], { espera: 40 }),
    cohort('cohort_font', 2700, [...FONT.map(([s, l]) => at(s, l)), ...FONT.slice().reverse().map(([s, l]) => at(s, -l))], [2.8, 2.8]),
    { id: 'curses', punts: pista(292, 571, 3.4), passos: [pas(425)], ample: 8, gir: [0, 30], dret: true, tancada: true, kinds: ['auriga'], tren: { n: [4, 3], files: [2, 2], sep: 3.5, pas: 290, v: 9, clip: 'auriga', cicle: 2.7, ona: 2.2, eix: [-0.4, 2.2] } }, // dos parejas, cada una en una punta
    { id: 'circ', punts: volta, passos: [{ s: T.wrapS(T.ZONES.curtArena[0] + 120), x: A.x, z: A.z }], ample: 4, gir: [0, 30], dret: true, tancada: true, kinds: ['auriga'], tren: { n: [3, 2], files: [1, 1], sep: 1, pas: 29, v: 8, clip: 'auriga', cicle: 2.7, ona: 2.6, eix: [-0.4, 2.2] } },
  ];
}

export function reparto({ ctx, T, R, rnd, L, q, out, free, crowded, fresh, group, lane, sideOnly, names, posat, castell, duel, cim }) {
  const { ZONES: Z, sample, project, wrapS, LLOC } = T, A = LLOC.ARENA, _q = {}, tria = (n, m) => (MOVIL ? m : n), en = (s, lat) => sample(wrapS(s), lat, _q), vora = (s) => en(s, 0).hw;
  const enPista = (m) => ({ ok: (x, z) => { project(x, z, q); return Math.abs(q.lat) < q.hw + m; } }), carrer = (s) => Math.atan2(en(s, 0).tz, -en(s, 0).tx); // carrer: rumbo de quien mira a la calzada desde la izquierda
  /** De n puestos adrede en el ordenador, los que se van si en la sala hay un telefono (quedan m, repartidos): su sitio en el tope es para la gente de la calzada. */
  const gran = (i, n, m) => (MOVIL || Math.floor(((i + 1) * m) / n) > Math.floor((i * m) / n) ? undefined : true);
  /** El sitio libre mas cercano a (s, lat), corriendose por la carretera. r: radio del corro que ha de caber entero. */
  const lloc = (s, lat, m = 8, r = 0) => { for (let d = 0; d <= m; d += 0.7) for (const g of d ? [1, -1] : [1]) { const p = sample(wrapS(s + d * g), lat, {}); if (free(p.x, p.z) && !crowded(p.x, p.z) && (!r || [0, 1, 2, 3, 4, 5, 6, 7].every((i) => free(p.x + Math.sin(i * 0.7854) * r, p.z + Math.cos(i * 0.7854) * r)))) return p; } return null; };
  /** Fila india que cruza la calzada en diagonal, de lat a lat2, detras de un centurion: turistas de visita guiada o la patrulla que vuelve al cuartel. */
  const fila = (s, l, [n, m], a, b, tipus, pas) => {
    if (MOVIL) n = m; const D = l + (n - 1) * 1.75, lat = (d) => a + ((b - a) * d) / D; for (let t = 0; t < 30; t++) {
      const s0 = s + (t >> 1) * (t & 1 ? 2.5 : -2.5); let be = true; for (let d = 0; be && d <= D; d += 1.2) { const p = sample(wrapS(s0 + d), lat(d), _q); be = free(p.x, p.z) && !crowded(p.x, p.z); } if (!be) continue;
      const g = { x: 0, z: 0, r: 3 }, t0 = rnd(0, 60); for (let i = 0; i < n; i++) { const p = sample(wrapS(s0 + i * 1.75), lat(i * 1.75), _q), guia = i === n - 1; out.push({ x: p.x, z: p.z, kind: Math.max(0, names.indexOf(guia ? 'centurio' : tipus[i % tipus.length])), group: i ? g : Object.assign(g, { x: p.x, z: p.z }), fila: { s: wrapS(s0), lat: a, lat2: b, l, i, n, t0 }, pas: guia ? undefined : pas, keep: true, gran: i < n - m ? true : undefined }); } return;
    }
  };
  // castells: uno a los pocos segundos de salir y otro delante del ayuntamiento, siempre un paso fuera de la calzada: tumbarlos es cosa de cada cual
  for (const [s, side] of [[89, 1], [2558, 1]]) {
    const p = en(s, side * (vora(s) + 1.9)); castell(p.x, p.z, p.heading ?? 0, MOVIL ? [1, 1, 1, 1] : [3, 3, 2, 1, 1], tria(10, 5), 'casteller');
    for (const d of [-7, 8]) lane(s + d, side * (vora(s) + 3.2), tria(2, 1), 2.4, 'rambla', { suelto: 1, each: { keep: true } });
  }
  // la arena: parejas batiendose, y el senado en la grada, que se tira en cuanto entra un coche
  const E = (t, d) => { const c = Math.cos(t), s = Math.sin(t), u = A.b * c, v = A.a * s, l = Math.hypot(u, v); return [A.x + A.a * c + (u / l) * d, A.z + A.b * s + (v / l) * d, u / l, v / l, c, s]; };
  for (const [x, z, h] of tria([[-14, 5, 0.4], [-17, -5, 1.9], [-3.5, 6.5, 2.7], [-5, -6.5, 1.1], [14, 12.5, 0]], [[-14, 5, 0.4], [-5, -6.5, 1.9], [14, 12.5, 1.1]])) if (free(x, z)) duel(x, z, h, 'gladiador');
  for (let i = 0, n = tria(17, 8); i < n; i++) { // en la mitad del mar, la que se ve al entrar: en la otra las gradas son roca
    const t = -0.5 + ((i + 0.5) / n) * 4.14 + rnd(-0.05, 0.05), [, , , , c, s] = E(t, 0), f = i % 3, d = A.repla + f * A.fila + 0.25; if (LLOC.files(c, s) < f + 2) continue; const [x, z, nx, nz] = E(t, d); if ((LLOC.drecera(x, z)?.d ?? 9) < 2.5) continue;
    const [sx, sz] = E(t, -rnd(1.6, 4)), dret = i % 5 === 4; if (!free(sx, sz)) continue; posat(x, z, dret ? 'legionari' : 'senador', { h: Math.atan2(-nx, -nz), posa: dret ? 'guardia' : 'seu', y: A.y + A.podi + (f + (dret ? 1 : 0)) * A.alt, guaita: 26, salt: [sx, sz], gran: i % 2 ? true : undefined });
  }
  // el Pretori: el senado discute y cada uno perora cuando le toca
  for (const [s, lat, n, m] of [[694, -8.5, tria(6, 4), 4], [664, 8.8, tria(3, 2), 2]]) { const r = 0.55 + n * 0.17, c = lloc(s, lat, 16, r); if (!c) continue; const g = { x: c.x, z: c.z, r: 6 }; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + rnd(-0.2, 0.2); posat(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, 'senador', { group: g, h: a + Math.PI, posa: 'discurs', duel: ((i * 2) % n) / n, guaita: 17, gran: gran(i, n, m) }); } }
  // centinelas dormidos: al pie de la muralla y, arriba, los que se tiran a la calzada cuando oyen un motor
  for (const [a, b, n, e, m] of [[800, 1180, tria(5, 3), 2.6, 3], [2090, 2430, tria(5, 2), 2.8, 2]]) for (let i = 0; i < n; i++) { const s = a + ((i + 0.5) * (b - a)) / n; if (Math.abs(s - 1053) < 7) continue; const p = lloc(s, -(vora(s) + e)); if (p) posat(p.x, p.z, 'legionari', { h: carrer(s), posa: 'guardia', guaita: 13, gran: gran(i, n, m) }); }
  for (const [s, e, x2] of [[868, 4.6], [952, 4.6, true], [1031, 4.6], [1118, 4.6, true], [2150, 11.6, true], [2235, 11.6], [2330, 11.6, true]].filter((o) => !(MOVIL && o[2]))) {
    const p = en(s, -(vora(s) + e)), x = p.x, z = p.z, y = cim(x, z, p.y + 22), c = sample(wrapS(s), -rnd(2, vora(s) - 0.5), {}); if (y > p.y + 2) posat(x, z, 'legionari', { h: carrer(s), posa: 'guardia', y, guaita: (vora(s) * 2 + e + 2) / 0.7, salt: [c.x, c.z], gran: x2 }); // que oiga al coche desde cualquier carril: arriba no hay quien lo atropelle
  }
  // visitas guiadas y patrullas, en fila detras de su centurion
  fila(1500, 26, [8, 5], -(vora(1500) + 1.6), vora(1540) + 1.6, ['turista', 'pamela', 'turista', 'turista', 'pamela', 'heladero']); fila(1868, 24, [7, 4], vora(1868) + 1.2, -(vora(1900) + 1.2), ['legionari'], 'marxa');
  fila(2290, 26, [8, 5], -(vora(2290) + 1.8), vora(2330) + 1.6, ['pamela', 'turista', 'turista', 'pamela', 'turista']); fila(3030, 24, [7, 4], vora(3030) + 1.2, -(vora(3060) + 1.2), ['legionari'], 'marxa');
  // parejas batiendose por el camino
  for (const [s, lat, x2] of [[1236, -8.9], [1366, 9.4, true], [1716, 8.6], [1985, -7.6], [2786, 3.6], [2832, -3.4, true]]) { const p = lloc(s, lat, 12, 0.95); if (p && !(MOVIL && x2)) duel(p.x, p.z, rnd(0, 6), 'gladiador', { gran: x2 }); }
  // aceras y calzada: [tramo, grupos en la acera, por la calzada, ambiente]
  for (const [z, na, nc, w, mix] of [[Z.sota, 2, 3, 5, 'rambla'], [Z.augusta, 5, 4, 5, 'visita'], [Z.pretori, 1, 2, 5, 'forum'], [Z.antoni, 6, 4, 5, 'visita'], [Z.cantonada, 4, 4, 5, 'cami'], [Z.pineda, 0, 11, 5, 'cami'], [Z.muralla, 4, 5, 5, 'muralla'], [Z.font, 0, 5, 6, 'forum'], [Z.tunel, 0, 3, 4, 'volta'], [Z.baixada, 3, 5, 5, 'visita'], [Z.puente, 2, 4, 5, 'visita'], [Z.paseo, 5, 5, 6, 'rambla']]) {
    const ka = tria(na, Math.round(na * 0.35)), kc = tria(nc, Math.round(nc * 0.5)), a = z === Z.paseo ? 3262 : z[0], l = z === Z.paseo ? 180 : L(z), un = tria(1.8, 1);
    for (let i = 0; i < ka; i++) { const s = a + 12 + ((i + rnd(0.1, 0.9)) * (l - 24)) / ka, side = z === Z.antoni ? 1 : i % 2 ? 1 : -1; if (z === Z.antoni && Math.abs(s - 1063) < 23) continue; lane(s, side * (vora(s) + 2), 1 + (R() * un | 0), 3.4, mix, { ok: sideOnly }); }
    for (let i = 0; i < kc; i++) lane(a + 10 + ((i + R()) * (l - 20)) / kc, rnd(-w, w), 1 + (R() * un | 0), 3, mix, enPista(2));
  }
  for (const s of ctx.terrain?.crosswalks ?? T.DEF.pasos) { if (Math.abs(s - 1052) < 4 || Math.abs(s - 2700) < 4 || s < 30) continue; const a = sample(s, -10), b = sample(s, 10); for (let i = 0; i < tria(3, 1); i++) { const t = rnd(0.05, 0.95), x = a.x + (b.x - a.x) * t + rnd(-1.4, 1.4), z = a.z + (b.z - a.z) * t; if (free(x, z) && !crowded(x, z)) out.push({ x, z, kind: fresh('visita', x, z), group: { x: sample(s).x, z: sample(s).z, r: 11 }, cross: [a.x, a.z, b.x, b.z], gran: i ? true : undefined }); } }
  // la placa de la Font: corros a los dos lados; por donde desfila la cohorte, detras de las terrazas
  for (let i = 0, n = tria(6, 3); i < n; i++) { const s = Z.font[0] + 16 + ((i + rnd(0.2, 0.8)) * (L(Z.font) - 30)) / n; if (Math.abs(s - 2700) < 9) continue; lane(s, (i % 2 ? 1 : -1) * (vora(s) + (s > 2690 ? rnd(11, 14) : rnd(2, 7))), tria(4, 2), 3.4, 'forum', { suelto: 2 }); }
  // la playa, donde se ve desde el paseo
  for (let i = 0, n = tria(6, 3); i < n; i++) { const x = -100 + (i + rnd(0.1, 0.9)) * (330 / n); group(x, rnd(112, 124), tria(4, 2), 3.6, 'platja', { ok: (a, b) => { project(a, b, q); return q.dist > q.hw + 7.6; } }); }
  for (let i = 0; i < tria(4, 2); i++) { const t = rnd(0, 6.28), [x, z] = E(t, -rnd(2.5, 5)); if (free(x, z)) out.push({ x, z, kind: fresh('arena', x, z), group: { x, z, r: 4 } }); }
}
