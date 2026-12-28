// Efectos de los mapas nevados (DEF.neu): polvo y terrones de nieve, esquirlas de hielo, vaho y chapuzon en el agua del lago.
// Los demas mapas no crean este modulo.
import { DEF, LLOC } from '../core/track.js';
import { KIND } from './volumes.js';
import { STREAK, CHUNK } from './ballistic.js';
import { LOOK_MAPA } from '../core/mapas/look.js';

export const NEU = !!DEF.neu;
const R = Math.random, rnd = (a, b) => a + R() * (b - a), TAU = Math.PI * 2, C = [0.93, 0.955, 0.985];

/** Cota del agua abierta (agujeros del hielo) en un punto, o null. */
export const aigua = NEU && LLOC.aigua ? (x, z) => LLOC.aigua(x, z) : () => null;

export class Neu {
  constructor(em) { this.em = em; this.t = 0; this.cims = (LOOK_MAPA.fum ?? []).map(([x, y, z]) => ({ x, y, z, n: R() })); }

  /** Nube de polvo: densa y baja al salir, se abre, se posa y la peina el viento. */
  pols(x, y, z, vx, vy, vz, k) {
    const s = rnd(0.8, 1.25);
    this.em.vol.add(KIND.puff, x + rnd(-.2, .2), y + 0.12, z + rnd(-.2, .2), vx + rnd(-.7, .7), vy + rnd(0.2, 1.1), vz + rnd(-.7, .7), rnd(0.9, 1.9) * (0.6 + 0.6 * k), 0.65 * s, (1.6 + 2.6 * k) * s, R() * TAU, rnd(-.6, .6), C[0], C[1], C[2], 0.18 + 0.44 * k, 2.0, -0.22, rnd(0, 6), 30, 0, 1);
  }
  /** Penacho que cada rueda de atras arrastra tras de si a buena marcha: acompana al coche, por eso se ve desde la camara de persecucion. alt = cuanto sube. */
  estela(x, y, z, vx, vz, k, alt = 1) {
    if (R() > this.em.density * 1.4) return; const s = rnd(.8, 1.2) * (.80 + .45 * alt), f = rnd(.50, .82);
    this.em.vol.add(KIND.puff, x + rnd(-.28, .28), y + rnd(.15, .40), z + rnd(-.28, .28), vx * f + rnd(-.6, .6), rnd(.5, 3.6) * alt, vz * f + rnd(-.6, .6), rnd(.5, 1.1), .62 * s, (1.3 + 1.7 * k) * s, R() * TAU, rnd(-1.4, 1.4), C[0], C[1], C[2], .24 + .44 * k, .8, -.55, rnd(0, 6), 30, 0, 1);
  }
  /** Rociada de una rueda: granos que brillan, terrones y lengua de nieve. (vx, vz, up) = velocidad con que la suelta el dibujo, ample = abanico (m/s), solta = 0 pisada .. 1 suelta. */
  raig(x, y, z, vx, vz, ample, up, k, solta, gy) {
    const { em } = this;
    for (let i = em.n(11 * k * (0.35 + 0.65 * solta)); i > 0; i--) {
      const s = rnd(.5, 1.3), l = rnd(0.88, 1.05);
      em.streak.add(STREAK.grain, x + rnd(-.13, .13), y + rnd(.03, .16), z + rnd(-.13, .13), vx * s + rnd(-ample, ample), up * rnd(0.35, 1.25), vz * s + rnd(-ample, ample), rnd(0.45, 1.1), 0.006 + 0.022 * R() ** 3, 0.010, C[0] * l, C[1] * l, C[2] * l, 0.95, 1.2, 9.8, gy, 0.05);
    }
    if (R() < 0.75 * k * solta * em.density) { const d = (.020 + .055 * R() ** 3) * (0.7 + 0.6 * k), s = rnd(.5, 1.2); em.chunk.add(CHUNK.rock, x + rnd(-.12, .12), y + .08, z + rnd(-.12, .12), vx * s + rnd(-ample, ample) * .8, up * rnd(.5, 1.2), vz * s + rnd(-ample, ample) * .8, rnd(1.0, 2.0), d * rnd(.8, 1.3), d * rnd(.7, 1), d * rnd(.8, 1.3), rnd(-12, 12), C[0] * .94, C[1] * .95, C[2] * .97, 0.05, gy, .12); }
    if (R() < 0.45 * k * solta * em.density) em.vol.add(KIND.liquid, x, y + 0.30 * k, z, vx * .8, up * 0.42, vz * .8, rnd(0.35, 0.60), rnd(0.35, 0.6), rnd(1.1, 1.9) * (0.5 + 0.6 * k), rnd(-.5, .5), 0, C[0], C[1], C[2], 0.62, 1.4, -4, 33 + R() * 2, 14, 0, 1);
  }
  /** Virutas de hielo que rascan las ruedas o la chapa: brillan y resbalan lejos. */
  gel(x, y, z, dx, dz, sp, k) {
    const { em } = this;
    for (let i = em.n(5 * k); i > 0; i--) { const s = sp * rnd(.3, 1.1), a = rnd(-.5, .5), ca = Math.cos(a), sa = Math.sin(a); em.streak.add(STREAK.drop, x, y + .04, z, (dx * ca - dz * sa) * s, rnd(.6, 2.6) * (0.5 + k), (dx * sa + dz * ca) * s, rnd(.3, .8), .004 + .010 * R() ** 2, .010, .86, .94, .97, .9, .8, 9.8, y, .3); }
    if (R() < .30 * k * em.density) { const d = rnd(.010, .036), s = sp * rnd(.4, 1.1); em.chunk.add(CHUNK.glass, x, y + .05, z, dx * s + rnd(-1.2, 1.2), rnd(.8, 2.8), dz * s + rnd(-1.2, 1.2), rnd(1.4, 3), d, d * .4, d * rnd(.8, 2), rnd(-20, 20), .52, .62, .66, .8, y, .25); }
  }
  /** Reventon de nieve: al caer de un salto o al clavarse en nieve honda. (vx,vz) = marcha del coche. */
  rebent(x, y, z, vx, vz, k, endavant = 0) {
    const { em } = this, sp = Math.hypot(vx, vz), ux = sp > 1 ? vx / sp : 0, uz = sp > 1 ? vz / sp : 0, a0 = R() * TAU;
    for (let i = em.n(5 + 9 * k); i > 0; i--) { const a = a0 + i * 2.4, v = rnd(1.5, 4.5) * (.6 + k); this.pols(x + Math.cos(a) * .5, y, z + Math.sin(a) * .5, Math.cos(a) * v + vx * (.25 + .35 * endavant), rnd(.6, 2.2) * (.5 + k), Math.sin(a) * v + vz * (.25 + .35 * endavant), .35 + .6 * k); }
    for (let i = 0, m = 2 + Math.round(3 * k); i < m; i++) { const q = rnd(1.0, 1.7) * (.7 + .7 * k), a = a0 + i * TAU / m; em.vol.add(KIND.liquid, x + ux * endavant + Math.cos(a) * .5, y + q * .32, z + uz * endavant + Math.sin(a) * .5, Math.cos(a) * 1.6 + vx * .35, rnd(1, 2.6) * (.5 + k), Math.sin(a) * 1.6 + vz * .35, rnd(.5, .9), q, q * 1.9, rnd(-.4, .4), 0, C[0], C[1], C[2], .80, 1.2, -5, R() * 3, 14, 0, 1, i * .025); }
    for (let i = em.n(50 * k); i > 0; i--) { const a = R() * TAU, v = rnd(1, 5) * (.6 + k); em.streak.add(STREAK.grain, x, y + .1, z, Math.cos(a) * v + vx * .5, rnd(1.5, 6) * (.5 + .6 * k), Math.sin(a) * v + vz * .5, rnd(.6, 1.4), .006 + .024 * R() ** 3, .012, C[0], C[1], C[2], .95, 1.1, 9.8, y, .05); }
    for (let i = em.n(9 * k); i > 0; i--) { const a = R() * TAU, v = rnd(1, 4), d = rnd(.03, .085); em.chunk.add(CHUNK.rock, x, y + .15, z, Math.cos(a) * v + vx * .45, rnd(1.5, 5) * (.5 + .6 * k), Math.sin(a) * v + vz * .45, rnd(1.6, 3.2), d * rnd(.8, 1.4), d * rnd(.6, 1), d, rnd(-9, 9), C[0] * .94, C[1] * .95, C[2] * .97, .05, y, .1); }
  }
  /** Penachos de nieve que el viento arranca de las crestas: pocos velos enormes y muy lentos, a un kilometro. */
  penatxos(dt) {
    for (const c of this.cims) { c.n += dt * 2.6 * Math.min(1, this.em.density + .25); if (c.n < 1) continue; c.n = R() * .3; const a = rnd(-1, 1), v = rnd(9, 17);
      this.em.vol.add(KIND.puff, c.x + a * 34, c.y - Math.abs(a) * 10 + rnd(-2, 7), c.z + a * 22, v, rnd(.2, 2.4), -v * .12, rnd(7, 12), rnd(14, 26), rnd(64, 120), R() * TAU, rnd(-.12, .12), 1, 1, 1, rnd(.22, .40), .05, -.02, rnd(0, 6), 26, 0, 1); }
  }
  /** Vaho: el escape al ralenti y el aliento de los zombis cercanos. */
  baf(x, y, z, vx, vy, vz, s, a) { this.em.vol.add(KIND.puff, x, y, z, vx, vy, vz, rnd(.7, 1.5), .16 * s, rnd(.8, 1.4) * s, R() * TAU, rnd(-.6, .6), .90, .93, .97, a, 2.2, .55, rnd(2, 8), 24, 0, 1); }
  alens(list, dt) {
    this.t -= dt; if (this.t > 0 || !list?.length) return; this.t = .05;
    for (let i = 0; i < 14; i++) { const z = list[(R() * list.length) | 0]; if (!z.alive || z.pista || !(z.d2 < 220)) continue; const h = z.h ?? 0, fx = Math.sin(h), fz = Math.cos(h); this.baf(z.x + fx * .25, z.y + 1.58, z.z + fz * .25, fx * .9, .1, fz * .9, .42, .20); }
  }
}
