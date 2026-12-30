// Muros, setos y casas a los lados de la carretera: el suelo es llano a los dos lados y la cota no los delata. Al cargar se palpan con un rayo por metro y costado,
// y luego saber si alguien los atraviesa es mirar una tabla. Solo en los mapas que lo piden (MURS en zombies/mapas/<id>.js).
import * as T from '../../core/track.js';
import { groundY } from './ground.js';

const ABAST = 14, COS = 0.4, GRUIX = 2.5, N = Math.ceil(T.LENGTH), DURS = new Set(['wall', 'rail', 'static']); // m que se palpan, medio cuerpo, y lo que se mete uno en un muro antes de darlo por pasado

/** (x0, z0, x1, z1) -> true si ese paso se mete en un muro. Solo cuenta hacia fuera: quien haya quedado detras puede volver a la calzada. */
export function murs(ctx) {
  const lat = new Float32Array(2 * N).fill(1e3), a = {}, b = {}, p = {}, ray = new ctx.RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
  const fix = (c) => { const q = c.parent(); return (!q || q.isFixed()) && DURS.has(ctx.colliderInfo.get(c.handle)?.kind); };
  for (let s = 0; s < N; s++) for (const d of [0, 1]) {
    const g = d ? 1 : -1, hw = T.sample(s, 0, a).hw, l = hw + COS; T.sample(s, g * l, a); T.sample(s, g * (l + 1), b); ray.origin.x = a.x; ray.origin.y = groundY(a.x, a.z) + 0.55; ray.origin.z = a.z; ray.dir.x = b.x - a.x; ray.dir.z = b.z - a.z;
    const h = ctx.physics.castRay(ray, ABAST, true, undefined, undefined, undefined, undefined, fix); if (h) lat[2 * s + d] = l + h.timeOfImpact;
  }
  return (x0, z0, x1, z1) => {
    const q = T.project(x1, z1, p), l = Math.abs(q.lat), m = lat[2 * (Math.floor(q.s) % N) + (q.lat > 0 ? 1 : 0)]; if (q.dist > 24 || l < m - COS || l > m + GRUIX) return false;
    return Math.abs(T.project(x0, z0, p).lat) < l;
  };
}
