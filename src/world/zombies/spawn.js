// Reparto de la horda por el mapa: grupos en la arena, el paseo, los pasos de cebra, el pueblo, el puente y las rampas.
import * as T from '../../core/track.js';
import { rng } from '../../core/noise.js';
import { MOVIL } from '../../core/device.js';
import { groundY, pushOut } from './ground.js';

const CROSS = [118, 262, 418, 560, 1868, 1990, 2130]; // respaldo si terrain no publica los suyos
const MAX = MOVIL ? 165 : 340; // la extincion total debe ser posible en una carrera
const MIX = { // pesos por zona: turista, flotador, socorrista, pamela, surfista, heladero
  playa: [2, 4, 2.4, 2.4, 3, 1], paseo: [4, 1.2, 0.8, 3, 1, 2], pueblo: [4, 0.8, 0.5, 4, 0.6, 1.8], puente: [3, 1, 1, 2, 2, 0.5],
};

export function layout(ctx, names) {
  const R = rng(20770), out = [], { ZONES: Z, sample, wrapS, coastZ, project, START_S } = T, obst = ctx.props?.obstacles ?? [], q = {}, ray = new ctx.RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const L = (z) => wrapS(z[1] - z[0]), rnd = (a, b) => a + R() * (b - a);
  const pick = (mix) => { const w = MIX[mix]; let t = R() * w.reduce((a, b) => a + b); for (let i = 0; i < w.length; i++) if ((t -= w[i]) < 0) return i; return 0; };
  const free = (x, z) => {
    const y = groundY(x, z); if (y < 0.25) return false; project(x, z, q); const ds = wrapS(q.s - START_S + 75); if (ds < 95 && Math.abs(q.lat) < q.hw + 0.5) return false; // parrilla despejada
    for (const o of obst) if (pushOut(o, x, z, 0.5)) return false;
    ray.origin.x = x; ray.origin.y = y + 14; ray.origin.z = z; const h = ctx.physics?.castRay?.(ray, 13.2, true); return !h; // ni dentro de casas ni sobre toldos
  };
  const crowded = (x, z) => out.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 1.21);
  /** Sorteo de tipo que evita repetir el de alguien pegado (tres intentos). */
  const fresh = (mix, x, z) => { let k = pick(mix); for (let t = 0; t < 3 && out.some((p) => p.kind === k && (p.x - x) ** 2 + (p.z - z) ** 2 < 6); t++) k = pick(mix); return k; };
  /** Grupo de n alrededor de (cx, cz); ok filtra posiciones. */
  const group = (cx, cz, n, r, mix, o = {}) => {
    const g = { x: cx, z: cz, r: r + 3 }, k0 = o.kind ?? -1;
    for (let i = 0; i < n; i++) for (let t = 0; t < 14; t++) {
      const a = R() * 6.283, d = r * Math.sqrt(R()), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (o.ok && !o.ok(x, z)) continue; if (!free(x, z)) continue; if (crowded(x, z)) continue;
      out.push({ x, z, kind: k0 >= 0 ? k0 : fresh(mix, x, z), group: g, cross: o.cross, ...(o.each ?? {}) }); break;
    }
  };
  const lane = (s, lat, n, r, mix, o) => { const p = sample(s, lat); group(p.x, p.z, n, r, mix, o); };
  const sideOnly = (x, z) => { project(x, z, q); const a = Math.abs(q.lat), sw = T.sidewalk(q.s)[q.lat < 0 ? 0 : 1]; return a > q.hw + 0.4 && a < q.hw + sw - 0.4; };

  // playa: corros densos entre el paseo y la orilla
  for (let x = -455; x < 236; x += rnd(33, 43)) { const zc = coastZ(x), p = project(x, zc - 22, {}), z0 = zc - 58 + 0 * p.s; const c = rnd(Math.max(z0, -8), zc - 7); group(x, c, 8 + (R() * 6 | 0), rnd(3.4, 5.4), 'playa', { ok: (a, b) => { project(a, b, q); return q.dist > q.hw + 8.5; } }); }
  for (let i = 0; i < 14; i++) { const x = rnd(-450, 236); group(x, coastZ(x) - rnd(4, 42), 1, 2, 'playa', { ok: (a, b) => { project(a, b, q); return q.dist > q.hw + 8.5; } }); }
  // visita a la iglesia: la plaza, el paseo de detras y la calle que baja
  for (const [x, z, n, a] of [[269, 21, 5, 5], [270, 36, 6, 4.5], [269.5, 57, 4, 3.5], [297, 61.4, 3, 2.2], [303, 20, 3, 3]]) group(x, z, n, a, 'pueblo', { ok: (a, b) => T.terraceAt(a, b, project(a, b, q)) > 0 });
  // paseo
  for (let i = 0, n = 13; i < n; i++) lane(Z.paseo[0] + 30 + ((i + rnd(0.1, 0.9)) * (L(Z.paseo) - 60)) / n, i % 4 === 3 ? -10.5 : 11.6, 2 + (R() * 3 | 0), 4, 'paseo', { ok: sideOnly });
  // pasos de cebra: cruzan de lado a lado
  for (const s of ctx.terrain?.crosswalks ?? CROSS) { const a = sample(s, -11), b = sample(s, 11); for (let i = 0; i < 5; i++) { const t = rnd(0.05, 0.95), x = a.x + (b.x - a.x) * t + rnd(-1.4, 1.4), z = a.z + (b.z - a.z) * t; if (free(x, z) && !crowded(x, z)) out.push({ x, z, kind: fresh(T.inRange(s, Z.pueblo) ? 'pueblo' : 'paseo', x, z), group: { x: sample(s).x, z: sample(s).z, r: 12 }, cross: [a.x, a.z, b.x, b.z] }); } }
  // pueblo, puente, miradores
  for (let i = 0, n = 11; i < n; i++) lane(Z.pueblo[0] + 12 + ((i + rnd(0.1, 0.9)) * (L(Z.pueblo) - 24)) / n, (i % 2 ? 1 : -1) * 7.6, 2 + (R() * 3 | 0), 3.5, 'pueblo', { ok: sideOnly });
  for (let i = 0; i < 5; i++) lane(Z.puente[0] + 30 + (i + R()) * (L(Z.puente) - 60) / 5, rnd(-5, 5), 2, 3, 'puente', { ok: (x, z) => { project(x, z, q); return Math.abs(q.lat) < q.hw + 0.9; } });
  for (let i = 0; i < 6; i++) lane(Z.curvas[0] + 20 + (i + R()) * (L(Z.curvas) - 40) / 6, rnd(-9, 9), 2, 3, 'pueblo');
  for (let i = 0; i < 4; i++) lane(Z.bajada[0] + 20 + (i + R()) * (L(Z.bajada) - 30) / 4, rnd(-4, 4), 2, 3, 'pueblo');
  // rezagados en plena calzada del paseo
  for (let i = 0; i < 12; i++) lane(START_S + 45 + i * 44, rnd(-6, 6), 1, 1.5, 'paseo');
  // rampas: comite de bienvenida delante y zona de caida
  const ramps = ctx.props?.ramps ?? []; for (const r of ramps.slice(0, 8)) { const h = r.heading ?? r.rot ?? 0, x = r.x ?? r.position?.x, z = r.z ?? r.position?.z; if (!Number.isFinite(x) || !Number.isFinite(z)) continue; for (const d of [-8, (r.length ?? 8) + 13]) group(x + Math.sin(h) * d, z + Math.cos(h) * d, 4, 2.6, 'playa', { each: { keep: true } }); }
  // tope de poblacion: se aclara por igual lo que no es cebra ni rampa
  const spare = out.filter((p) => !p.keep && !p.cross), over = out.length - MAX; if (over > 0) { const drop = new Set(); for (let i = 0; i < over; i++) drop.add(spare[(i * spare.length / over) | 0]); return out.filter((p) => !drop.has(p)); }
  return out;
}
