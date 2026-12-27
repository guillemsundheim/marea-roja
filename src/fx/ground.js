// Consultas de suelo para FX: altura real por rayo contra los colliders fijos, con respaldo analitico.
import { GROUPS } from '../core/groups.js';
import { POLVO_MAPA } from '../core/mapas/look.js';

export const SURF_COLOR = { // albedo del polvo que levanta cada superficie
  asphalt: [0.46, 0.42, 0.37], curb: [0.5, 0.46, 0.42], paving: [0.58, 0.5, 0.41], sand: [0.70, 0.53, 0.35], wetSand: [0.42, 0.31, 0.21],
  water: [0.75, 0.82, 0.85], grass: [0.34, 0.29, 0.17], dirt: [0.50, 0.37, 0.25], rock: [0.52, 0.47, 0.41], snow: [0.86, 0.89, 0.93], packed: [0.78, 0.81, 0.85], ice: [0.80, 0.86, 0.90], ...POLVO_MAPA,
};

export function createGround(ctx) {
  const { track, RAPIER } = ctx, ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), p = {};
  const analytic = (x, z) => {
    track.project(x, z, p); const sw = track.sidewalk(p.s), a = Math.abs(p.lat);
    return a <= p.hw + Math.max(sw[p.lat < 0 ? 0 : 1], 0.6) && p.dist < p.hw + 12 ? p.y : track.heightAt(x, z);
  };
  return {
    analytic,
    /** Altura del suelo bajo (x, y+1.2, z). */
    y(x, y, z) {
      ray.origin.x = x; ray.origin.y = y + 1.2; ray.origin.z = z;
      const h = ctx.physics?.castRay(ray, 12, true, undefined, GROUPS.debris);
      return h && h.timeOfImpact > 0.001 ? y + 1.2 - h.timeOfImpact : analytic(x, z);
    },
    surface: (x, z) => track.surfaceAt(x, z),
    /** Color del polvo de una superficie. */
    color: (s) => SURF_COLOR[s] ?? SURF_COLOR.dirt,
  };
}
