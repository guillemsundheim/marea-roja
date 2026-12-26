// Horda de Sitges: grupos en la arena, el paseo, los pasos de cebra, el pueblo, el puente y los miradores. El orden de los sorteos importa.
export const MIX = { // pesos por zona: turista, flotador, socorrista, pamela, surfista, heladero
  playa: [2, 4, 2.4, 2.4, 3, 1], paseo: [4, 1.2, 0.8, 3, 1, 2], pueblo: [4, 0.8, 0.5, 4, 0.6, 1.8], puente: [3, 1, 1, 2, 2, 0.5],
};
/** Mezcla de los corros que esperan junto a las rampas. */
export const RAMPAS = 'playa';

export function reparto({ ctx, T, R, rnd, L, q, out, free, crowded, fresh, group, lane, sideOnly }) {
  const { ZONES: Z, sample, coastZ, project, START_S } = T;
  // playa: corros densos entre el paseo y la orilla
  for (let x = -455; x < 236; x += rnd(33, 43)) { const zc = coastZ(x), p = project(x, zc - 22, {}), z0 = zc - 58 + 0 * p.s; const c = rnd(Math.max(z0, -8), zc - 7); group(x, c, 8 + (R() * 6 | 0), rnd(3.4, 5.4), 'playa', { ok: (a, b) => { project(a, b, q); return q.dist > q.hw + 8.5; } }); }
  for (let i = 0; i < 14; i++) { const x = rnd(-450, 236); group(x, coastZ(x) - rnd(4, 42), 1, 2, 'playa', { ok: (a, b) => { project(a, b, q); return q.dist > q.hw + 8.5; } }); }
  // visita a la iglesia: la plaza, el paseo de detras y la calle que baja
  for (const [x, z, n, a] of [[269, 21, 5, 5], [270, 36, 6, 4.5], [269.5, 57, 4, 3.5], [297, 61.4, 3, 2.2], [303, 20, 3, 3]]) group(x, z, n, a, 'pueblo', { ok: (a, b) => T.terraceAt(a, b, project(a, b, q)) > 0 });
  // paseo
  for (let i = 0, n = 13; i < n; i++) lane(Z.paseo[0] + 30 + ((i + rnd(0.1, 0.9)) * (L(Z.paseo) - 60)) / n, i % 4 === 3 ? -10.5 : 11.6, 2 + (R() * 3 | 0), 4, 'paseo', { ok: sideOnly });
  // pasos de cebra: cruzan de lado a lado
  for (const s of ctx.terrain?.crosswalks ?? T.DEF.pasos) { const a = sample(s, -11), b = sample(s, 11); for (let i = 0; i < 5; i++) { const t = rnd(0.05, 0.95), x = a.x + (b.x - a.x) * t + rnd(-1.4, 1.4), z = a.z + (b.z - a.z) * t; if (free(x, z) && !crowded(x, z)) out.push({ x, z, kind: fresh(T.inRange(s, Z.pueblo) ? 'pueblo' : 'paseo', x, z), group: { x: sample(s).x, z: sample(s).z, r: 12 }, cross: [a.x, a.z, b.x, b.z] }); } }
  // pueblo, puente, miradores
  for (let i = 0, n = 11; i < n; i++) lane(Z.pueblo[0] + 12 + ((i + rnd(0.1, 0.9)) * (L(Z.pueblo) - 24)) / n, (i % 2 ? 1 : -1) * 7.6, 2 + (R() * 3 | 0), 3.5, 'pueblo', { ok: sideOnly });
  for (let i = 0; i < 5; i++) lane(Z.puente[0] + 30 + (i + R()) * (L(Z.puente) - 60) / 5, rnd(-5, 5), 2, 3, 'puente', { ok: (x, z) => { project(x, z, q); return Math.abs(q.lat) < q.hw + 0.9; } });
  for (let i = 0; i < 6; i++) lane(Z.curvas[0] + 20 + (i + R()) * (L(Z.curvas) - 40) / 6, rnd(-9, 9), 2, 3, 'pueblo');
  for (let i = 0; i < 4; i++) lane(Z.bajada[0] + 20 + (i + R()) * (L(Z.bajada) - 30) / 4, rnd(-4, 4), 2, 3, 'pueblo');
  // rezagados en plena calzada del paseo
  for (let i = 0; i < 12; i++) lane(START_S + 45 + i * 44, rnd(-6, 6), 1, 1.5, 'paseo');
}
