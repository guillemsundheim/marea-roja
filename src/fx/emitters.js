// Recetas: cada efecto combina capas de los tres sistemas de particulas. Sin objetos temporales en los bucles por fotograma.
import { KIND } from './volumes.js';
import { STREAK, CHUNK } from './ballistic.js';

const R = Math.random, rnd = (a, b) => a + R() * (b - a), TAU = Math.PI * 2;
/** Tonos de sangre de serie B: roja oscura o verde. Lineal. */
export const BLOOD = [[0.115, 0.0035, 0.004], [0.032, 0.085, 0.008]];

export class Emitters {
  constructor(ctx, vol, streak, chunk, decals, ground) {
    Object.assign(this, { ctx, vol, streak, chunk, decals, ground }); this.trails = []; this.burns = []; this.density = 1; this.flash = { x: 0, y: 0, z: 0, t: -10, power: 0, dur: 0.6 };
  }
  /** Redondeo aleatorio de cantidades fraccionarias, con la regulacion por sobredibujado. */
  n(x) { x *= this.density; const i = Math.floor(x); return i + (R() < x - i ? 1 : 0); }

  // ------------------------------------------------ neumaticos
  tyreSmoke(x, y, z, vx, vy, vz, k) {
    const s = rnd(0.8, 1.2), g = rnd(0.70, 0.82);
    this.vol.add(KIND.puff, x + rnd(-.12, .12), y + 0.12, z + rnd(-.12, .12), vx * 0.35 + rnd(-.7, .7), rnd(0.3, 1.1) + vy * 0.2, vz * 0.35 + rnd(-.7, .7), rnd(1.4, 2.7) * (0.6 + 0.5 * k), (1.15 - 0.35 * k) * s, (2.5 + 2.9 * k) * s, R() * TAU, rnd(-.7, .7), g, g * 0.985, g * 0.96, 0.35 * Math.min(1, 0.1 + k), 1.9, 0.75, rnd(3, 8) + 6 * (1 - k), 21 + 6 * k, 0, 1); // muchas y transparentes: se funden en una nube
  }
  /** Estela de polvo fino tras un coche rapido en asfalto: velos grandes y solapados, casi invisibles sueltos. */
  wake(x, y, z, vx, vz, k, c) {
    if (R() > this.density) return;
    this.vol.add(KIND.puff, x + rnd(-.7, .7), y + 0.35, z + rnd(-.7, .7), vx * 0.5 + rnd(-.5, .5), rnd(0.1, 0.5), vz * 0.5 + rnd(-.5, .5), rnd(0.9, 1.6), 1.3, rnd(3.0, 4.4), R() * TAU, rnd(-.4, .4), c[0], c[1], c[2], 0.045 + 0.05 * k, 1.5, 0.08, rnd(9, 14), 20, 0, 1);
  }
  dust(x, y, z, vx, vy, vz, k, c) {
    const s = rnd(0.8, 1.25), l = rnd(0.88, 1.12);
    this.vol.add(KIND.puff, x + rnd(-.2, .2), y + 0.15, z + rnd(-.2, .2), vx + rnd(-.8, .8), vy + rnd(0.2, 1.2), vz + rnd(-.8, .8), rnd(1.3, 2.8) * (0.6 + 0.5 * k), 0.5 * s, (2.2 + 2.8 * k) * s, R() * TAU, rnd(-.6, .6), c[0] * l, c[1] * l, c[2] * l, 0.14 + 0.34 * k, 1.7, 0.12, rnd(0, 6), 31, 0, 1);
  }
  /** Rociada de arena o gravilla en arco: granos + lengua de arena. dx,dz = direccion de lanzamiento, sp = velocidad. */
  sandSpray(x, y, z, dx, dz, sp, up, k, c, groundY) {
    for (let i = this.n(13 * k); i > 0; i--) {
      const s = sp * rnd(0.45, 1.15), a = rnd(-.28, .28), ca = Math.cos(a), sa = Math.sin(a), l = rnd(0.75, 1.2);
      this.streak.add(STREAK.grain, x + rnd(-.12, .12), y + 0.05, z + rnd(-.12, .12), (dx * ca - dz * sa) * s, up * rnd(0.5, 1.25), (dx * sa + dz * ca) * s, rnd(0.5, 1.1), 0.004 + 0.015 * R() ** 4, 0.011, c[0] * l, c[1] * l, c[2] * l, 0.95, 0.9, 9.8, groundY, 0.12);
    }
    if (R() < 0.45 * k * this.density) this.vol.add(KIND.liquid, x, y + 0.45 * k, z, dx * sp * 0.55, up * 0.35, dz * sp * 0.55, rnd(0.45, 0.75), rnd(1.0, 1.5), rnd(2.2, 3.6) * (0.6 + 0.5 * k), rnd(-.5, .5), 0, c[0], c[1], c[2], 0.75, 1.2, -4, 33 + R() * 2, 14, 0, 1);
  }
  waterSpray(x, y, z, dx, dz, sp, up, k, groundY) {
    for (let i = this.n(7 * k); i > 0; i--) { const s = sp * rnd(0.4, 1.2), a = rnd(-.4, .4), ca = Math.cos(a), sa = Math.sin(a); this.streak.add(STREAK.drop, x, y + 0.08, z, (dx * ca - dz * sa) * s, up * rnd(0.5, 1.4), (dx * sa + dz * ca) * s, rnd(0.5, 1.1), 0.005 + 0.016 * R() ** 3, 0.016, 0.8, 0.88, 0.9, 0.75, 0.6, 9.8, groundY, 0); }
    if (R() < 0.55 * k * this.density) this.vol.add(KIND.liquid, x, y + 0.5 * k, z, dx * sp * 0.5, up * 0.35, dz * sp * 0.5, rnd(0.5, 0.8), 0.9, rnd(1.8, 3.2) * (0.5 + 0.6 * k), rnd(-.6, .6), 0, 0.78, 0.86, 0.88, 0.62, 1.1, -4, 1 + R() * 3, 13, 1, 1);
    if (R() < 0.35 * k * this.density) this.mist(x, y + 0.4, z, dx * sp * 0.3, up * 0.25, dz * sp * 0.3, 1.2 * k + 0.8);
  }
  mist(x, y, z, vx, vy, vz, s) { this.vol.add(KIND.puff, x, y, z, vx, vy, vz, rnd(1.0, 2.0), 0.6 * s, 2.6 * s, R() * TAU, rnd(-.5, .5), 0.82, 0.88, 0.92, 0.17, 1.5, 0.1, rnd(4, 9), 28, 0, 1); }

  // ------------------------------------------------ chispas
  /** Abanico de chispas: direccion media (dx,dy,dz) con apertura `spread`. */
  sparks(x, y, z, dx, dy, dz, n, sp, spread, groundY, size = 1) {
    for (let i = this.n(n); i > 0; i--) {
      const s = sp * (0.25 + R() * R() * 1.1), q = spread;
      this.streak.add(STREAK.spark, x + rnd(-.06, .06), y + rnd(-.04, .04), z + rnd(-.06, .06), dx * s + rnd(-q, q) * sp * 0.5, dy * s + rnd(-q * .3, q) * sp * 0.5, dz * s + rnd(-q, q) * sp * 0.5, rnd(0.25, 1.0) * (0.7 + 0.4 * size), rnd(0.008, 0.017) * size, rnd(0.018, 0.04), 1, 1, 1, rnd(26, 60), 0.9, 9.8, groundY, 0.42);
    }
  }
  glow(x, y, z, size, life, r, g, b, a, delay = 0) { this.streak.add(STREAK.spark, x, y, z, 0, 0, 0, life, size, 0, r, g, b, a, 0.1, 0.01, -1e4, 0, delay); }

  // ------------------------------------------------ fuego
  flame(x, y, z, vx, vy, vz, s, e = 10) { this.vol.add(KIND.flame, x, y + s * 0.35, z, vx, vy, vz, rnd(0.45, 0.85), s * 0.75, s * 1.25, rnd(-.18, .18), 0, 0.1, 0.09, 0.08, 1, 1.5, 2.2, R() * 32, rnd(14, 22), e, 1); }
  engineSmoke(x, y, z, vx, vy, vz, dark, k) {
    const c = 0.62 - 0.57 * dark, l = rnd(1.8, 3.4) * (0.7 + 0.5 * k);
    this.vol.add(KIND.puff, x + rnd(-.15, .15), y, z + rnd(-.15, .15), vx * 0.55 + rnd(-.4, .4), vy + rnd(0.9, 1.9), vz * 0.55 + rnd(-.4, .4), l, 0.4, (2.0 + 2.6 * k) * rnd(.85, 1.2), R() * TAU, rnd(-.6, .6), c, c * 0.97, c * 0.94, 0.3 + 0.55 * dark * k, 1.3, 1.7, rnd(0, 4), 33, 0, 1);
  }
  embers(x, y, z, n, sp, up, spread) { for (let i = this.n(n); i > 0; i--) this.streak.add(STREAK.ember, x + rnd(-spread, spread), y + rnd(0, spread), z + rnd(-spread, spread), rnd(-sp, sp), rnd(0.3, 1) * up, rnd(-sp, sp), rnd(1.2, 3.2), rnd(0.012, 0.028), 0.03, 1, 1, 1, rnd(9, 26), 1.4, rnd(0.2, 1.4), this.gy ?? -1e4, 0.1); }

  // ------------------------------------------------ explosion por capas
  explosion(x, y, z, power = 1) {
    const s = Math.min(2.2, Math.max(0.45, Math.cbrt(power))), gy = this.ground.y(x, y, z), air = y - gy > 2.5, c = this.ground.color(this.ground.surface(x, z)); this.gy = gy; const by = air ? y : gy;
    // 1. destello + luz
    this.glow(x, by + 1.0 * s, z, 13 * s, 0.13, 1, 0.8, 0.55, 26); this.glow(x, by + 1.2 * s, z, 6 * s, 0.32, 1, 0.65, 0.35, 30);
    Object.assign(this.flash, { x, y: by + 1.6 * s, z, t: this.ctx.time.t, power: 900 * s * s, dur: 0.75 });
    // 2. bolas de fuego (flipbook simulado): una central grande y lobulos con retardo
    this.vol.add(KIND.explosion, x, by + 3.9 * s, z, 0, 1.4, 0, 2.5 * rnd(.95, 1.1), 10.5 * s, 12.5 * s, rnd(-.12, .12), 0, 0.075, 0.062, 0.055, 1, 1.2, 0.7, 0, 63, 30, 1);
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + rnd(-.5, .5), d = rnd(0.8, 1.7) * s, q = rnd(4.6, 7.4) * s; this.vol.add(KIND.explosion, x + Math.cos(a) * d, by + q * 0.37 + rnd(0, .8) * s, z + Math.sin(a) * d, Math.cos(a) * 3.2 * s, rnd(0.8, 2.6), Math.sin(a) * 3.2 * s, rnd(1.4, 2.2), q, q * 1.35, rnd(-.35, .35), 0, 0.065, 0.055, 0.05, 1, 1.8, 1.0, 0, 63, rnd(22, 36), 1, rnd(0.02, 0.2)); }
    // 3. columna de humo negro que sube y se inclina con el viento
    for (let i = 0; i < 18; i++) { const h = (i % 13) / 13, low = i > 12; this.vol.add(KIND.puff, x + rnd(-1, 1) * s, by + (1.0 + 2.6 * h) * s, z + rnd(-1, 1) * s, rnd(-1.3, 1.3) * s, low ? rnd(.4, 1.4) * s : rnd(1.8, 4.4) * s, rnd(-1.3, 1.3) * s, rnd(3.2, 5.6), 2.2 * s, rnd(5.5, 8.5) * s, R() * TAU, rnd(-.3, .3), 0.05, 0.043, 0.04, rnd(.75, .95), 1.1, low ? .45 : 1.15, rnd(0, 4), 33, 0, 1, low ? rnd(.4, 1.1) : 0.22 + h * 0.65); }
    // 4. onda de choque: anillo de polvo a ras de suelo
    if (!air) for (let i = 0, n = Math.round(26 * s); i < n; i++) { const a = (i / n) * TAU + rnd(-.1, .1), v = rnd(13, 19) * s, l = rnd(.85, 1.15); this.vol.add(KIND.puff, x + Math.cos(a) * 0.8, gy + 0.25, z + Math.sin(a) * 0.8, Math.cos(a) * v, rnd(0.2, 1.2), Math.sin(a) * v, rnd(1.2, 2.4), 0.8, rnd(2.6, 4.2) * s, R() * TAU, rnd(-.6, .6), c[0] * l, c[1] * l, c[2] * l, 0.62, 3.1, 0.15, rnd(0, 6), 30, 0, 1); }
    // 5. chispas, pavesas y tierra lanzada
    for (let i = this.n(150 * s); i > 0; i--) { const a = R() * TAU, e = Math.acos(rnd(-.05, 1)), v = rnd(6, 26) * s * (0.4 + R() * 0.6); this.streak.add(STREAK.spark, x, by + 0.8 * s, z, Math.cos(a) * Math.sin(e) * v, Math.cos(e) * v, Math.sin(a) * Math.sin(e) * v, rnd(0.5, 1.7), rnd(0.014, 0.034), rnd(0.025, 0.05), 1, 1, 1, rnd(24, 60), 1.0, 9.8, gy, 0.35, rnd(0, .06)); }
    this.embers(x, by + 1.5 * s, z, 70 * s, 4.5 * s, 7 * s, 1.4 * s);
    if (!air) { for (let i = 0; i < 3; i++) this.vol.add(KIND.liquid, x + rnd(-1, 1) * s, gy + rnd(1.3, 1.9) * s, z + rnd(-1, 1) * s, rnd(-1, 1), 1.5, rnd(-1, 1), rnd(.8, 1.2), 3.2 * s, 5.2 * s, rnd(-.3, .3), 0, c[0] * .6, c[1] * .6, c[2] * .6, 0.9, 1, -3, 33, 14, 0, 1); }
    // 6. escombros; algunos arrastran humo y fuego
    for (let i = this.n(46 * s); i > 0; i--) { const a = R() * TAU, v = rnd(4, 15) * s, d = (.025 + .13 * R() ** 3) * s; this.chunk.add(R() < .6 ? CHUNK.metal : CHUNK.rock, x, by + rnd(.4, 1.4) * s, z, Math.cos(a) * v, rnd(4, 14) * s, Math.sin(a) * v, rnd(4, 7), d * rnd(.8, 2.4), d * rnd(.15, .6), d * rnd(.8, 2), rnd(-14, 14), 0.05, 0.045, 0.04, 0.25, gy, 0.3); }
    for (let i = 0; i < 5; i++) { const a = R() * TAU, v = rnd(6, 12) * s; this.trails.push({ x, y: by + 1.2 * s, z, vx: Math.cos(a) * v, vy: rnd(8, 14) * s, vz: Math.sin(a) * v, t: rnd(.8, 1.5), s: rnd(.5, .9) * s, gy, acc: 0 }); }
    // 7. rescoldo: focos dispares alrededor del centro que se apagan uno a uno, y suelo quemado con salpicado
    if (!air && this.ground.surface(x, z) !== 'water') {
      const n = Math.max(3, Math.round(6 * Math.min(1, this.density))), a0 = R() * TAU, spots = [];
      for (let i = 0; i < n; i++) { const a = a0 + i * 2.4 + rnd(-.4, .4), d = (i ? rnd(.7, 2.3) : .2) * s; spots.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, q: (i ? .7 + 1.4 * R() ** 1.5 : 2.4) * s, end: i ? rnd(.3, .95) : 1, acc: R() }); }
      if (this.burns.length > 4) this.burns.shift(); this.burns.push({ x, y: gy, z, s, t: -.45, dur: rnd(5.5, 7.5), spots, smoke: 0, ph: R() * 9 });
      this.decals.add('scorch', x, gy, z, 0, 1, 0, 8 * s, 0.006, 0.005, 0.0045, 1);
      for (let i = 0; i < 4; i++) { const a = a0 + i * 1.571 + rnd(-.6, .6), d = rnd(1.7, 3.3) * s; this.decals.add('scorch', x + Math.cos(a) * d, gy, z + Math.sin(a) * d, 0, 1, 0, rnd(1.1, 2.6) * s, 0.007, 0.006, 0.005, rnd(.6, .95)); }
    }
    const cam = this.ctx.camera.position, dist = Math.hypot(cam.x - x, cam.y - y, cam.z - z);
    this.screenFlash = Math.max(this.screenFlash ?? 0, Math.min(0.3, 2.4 * s / Math.max(8, dist)));
  }

  // ------------------------------------------------ agua, sangre, restos
  /** minor: el coche sigue chapoteando; un roción corto en vez de otra entrada en el agua. */
  splash(x, y, z, speed, vx = 0, vz = 0, minor = false) {
    const N = minor ? .34 : 1, k = Math.min(1.6, 0.35 + speed / 22), wy = this.ctx.ocean?.heightAt?.(x, z) ?? Math.max(0, y - 0.3), b = Math.max(wy, Math.min(y, wy + .5));
    for (let i = minor ? 2 : 0; i < 3; i++) { const q = rnd(2.6, 4.2) * k * (minor ? .6 : 1); this.vol.add(KIND.liquid, x + rnd(-.9, .9), b + q * 0.40, z + rnd(-.9, .9), vx * 0.2 + rnd(-1, 1), 0.6, vz * 0.2 + rnd(-1, 1), rnd(0.8, 1.25), q, q * 1.35, rnd(-.12, .12), 0, 0.80, 0.88, 0.9, 0.85, 1.0, -1.6, 0, 16, 1, 1, i * 0.05); }
    for (let i = 0, m = minor ? 3 : 9, a0 = R() * TAU; i < m; i++) { const a = a0 + i / m * TAU, v = rnd(3, 6) * k, q = rnd(1.1, 2) * k; this.vol.add(KIND.liquid, x + Math.cos(a), b + 0.5 * k, z + Math.sin(a), Math.cos(a) * v + vx * .25, rnd(1.5, 4) * k, Math.sin(a) * v + vz * .25, rnd(.6, 1), q, q * 1.9, rnd(-.6, .6), 0, 0.80, 0.88, 0.9, 0.7, 0.9, -7, 2 + R() * 3, 13, 1, 1); }
    for (let i = this.n(260 * k * N); i > 0; i--) { const a = R() * TAU, v = rnd(1.5, 7) * k; this.streak.add(STREAK.drop, x + Math.cos(a) * .6, b + .1, z + Math.sin(a) * .6, Math.cos(a) * v + vx * .3, rnd(3, 11) * k, Math.sin(a) * v + vz * .3, rnd(.7, 1.9), .005 + .02 * R() ** 3, rnd(.008, .02), .82, .9, .92, .8, .35, 9.8, b - .05, 0); }
    for (let i = minor ? 5 : 0; i < 6; i++) this.mist(x + rnd(-1.4, 1.4), b + rnd(.4, 1.6), z + rnd(-1.4, 1.4), rnd(-1, 1), rnd(.5, 2), rnd(-1, 1), rnd(1.2, 2.2) * k);
  }
  blood(x, y, z, vx, vy, vz, k, c) {
    const gy = this.ground.y(x, y, z), sp = Math.hypot(vx, vz), fx = sp > 1 ? vx / sp : 0, fz = sp > 1 ? vz / sp : 0, m = Math.min(1, sp / 14);
    for (let i = 0; i < 2; i++) { const q = rnd(1.3, 2.0) * (0.7 + .5 * k); this.vol.add(KIND.liquid, x + rnd(-.2, .2), y + q * .28, z + rnd(-.2, .2), vx * .45, vy * .3 + 1.2, vz * .45, rnd(.5, .75), q * .8, q * 1.5, rnd(-.7, .7), 0, c[0], c[1], c[2], 0.96, .9, -4, 17, 15, 1, 1, i * .03); }
    for (let i = 0; i < 4; i++) { const q = rnd(.7, 1.4); this.vol.add(KIND.liquid, x + rnd(-.3, .3), y + rnd(-.2, .5), z + rnd(-.3, .3), vx * rnd(.3, .8) + rnd(-2, 2), rnd(.5, 3.5), vz * rnd(.3, .8) + rnd(-2, 2), rnd(.35, .6), q * .6, q * 1.7, R() * TAU, rnd(-1, 1), c[0], c[1], c[2], .9, 1.2, -6, 56 + ((R() * 8) | 0), 1, 1, 1); }
    // niebla fina
    for (let i = 0; i < 3; i++) this.vol.add(KIND.puff, x, y + rnd(-.1, .5), z, vx * .4 + rnd(-1, 1), rnd(.3, 1.6), vz * .4 + rnd(-1, 1), rnd(.5, 1.0), .5, rnd(1.6, 2.6), R() * TAU, rnd(-1, 1), c[0] * 1.8, c[1] * 1.8, c[2] * 1.8, .5, 2.0, -.4, rnd(3, 8), 26, 0, 1);
    for (let i = this.n(130 * k); i > 0; i--) { const a = R() * TAU, v = rnd(.5, 5), f = rnd(.2, 1.15); this.streak.add(STREAK.blood, x + rnd(-.2, .2), y + rnd(-.3, .5), z + rnd(-.2, .2), vx * f + Math.cos(a) * v, rnd(-.5, 6.5), vz * f + Math.sin(a) * v, rnd(.6, 1.5), .006 + .026 * R() ** 3, rnd(.008, .018), c[0], c[1], c[2], .96, .5, 9.8, gy + .01, 0); }
    for (let i = this.n(7 * k); i > 0; i--) { const d = rnd(.03, .09); this.chunk.add(CHUNK.gore, x, y, z, vx * rnd(.3, 1) + rnd(-3, 3), rnd(2, 7), vz * rnd(.3, 1) + rnd(-3, 3), rnd(3, 6), d, d * .6, d * 1.3, rnd(-12, 12), c[0] * .8 + .01, c[1] * .8 + .003, c[2] * .8 + .003, .5, gy, .12); }
    // charco + chorretones en la direccion del golpe
    this.decals.add('blood', x + fx * 1.2 * m, gy, z + fz * 1.2 * m, 0, 1, 0, rnd(2.2, 3.2) * (.75 + .35 * k), c[0], c[1], c[2], .97);
    if (m > .35) for (let i = 1; i < 3; i++) this.decals.add('blood', x + fx * i * rnd(1.8, 2.8) + rnd(-.6, .6), gy, z + fz * i * rnd(1.8, 2.8) + rnd(-.6, .6), 0, 1, 0, rnd(1.0, 1.9), c[0], c[1], c[2], .92);
  }
  glass(x, y, z, vx, vy, vz, n) {
    const gy = this.ground.y(x, y, z);
    for (let i = this.n(n); i > 0; i--) { const d = rnd(.012, .05); this.chunk.add(CHUNK.glass, x + rnd(-.5, .5), y + rnd(-.2, .2), z + rnd(-.5, .5), vx * rnd(.5, 1) + rnd(-3, 3), rnd(0, 4.5) + vy * .3, vz * rnd(.5, 1) + rnd(-3, 3), rnd(3, 6), d, .006, d * rnd(.8, 2), rnd(-22, 22), .10, .16, .15, 1.0, gy, .28); }
    this.vol.add(KIND.puff, x, y, z, vx * .6, .5, vz * .6, .55, .5, 1.7, R() * TAU, 0, .8, .88, .9, .15, 2, 0, 6, 26, 0, 1);
  }
  /** Trozos genericos por material. */
  debris(kind, x, y, z, vx, vy, vz, n, c) {
    const gy = this.ground.y(x, y, z), T = CHUNK[kind] ?? CHUNK.rock;
    for (let i = this.n(n); i > 0; i--) {
      const d = (.018 + .075 * R() * R()) * (kind === 'wood' ? 1.1 : 1), l = rnd(.7, 1.2), sx = kind === 'wood' ? d * .5 : d * rnd(.7, 1.6), sy = kind === 'metal' ? .008 : kind === 'wood' ? d * .35 : d * rnd(.5, 1), sz = kind === 'wood' ? d * rnd(3, 9) : d * rnd(.8, 1.8);
      this.chunk.add(T, x + rnd(-.3, .3), y + rnd(-.25, .4), z + rnd(-.3, .3), vx * rnd(.3, 1) + rnd(-3.5, 3.5), rnd(1, 6.5) + vy * .3, vz * rnd(.3, 1) + rnd(-3.5, 3.5), rnd(3.5, 7), sx, sy, sz, rnd(-16, 16), c[0] * l, c[1] * l, c[2] * l, kind === 'metal' ? .7 : .08, gy, .3);
    }
  }
  /** color [r, g, b] opcional: estallido corto de ese tono (potenciadores); sin el, canon de fiesta. */
  confetti(x, y, z, n = 160, color = null) {
    const gy = this.ground.y(x, y, z), C = color ? [color, color, [.9, .85, .7]] : [[.75, .02, .04], [.95, .5, .03], [.02, .45, .5], [.9, .85, .7], [.6, .08, .5]];
    for (let i = n; i > 0; i--) { const a = R() * TAU, v = rnd(2, color ? 10 : 15), c = C[(R() * C.length) | 0]; this.chunk.add(CHUNK.confetti, x + rnd(-.5, .5), y, z + rnd(-.5, .5), Math.cos(a) * v, color ? rnd(6, 18) : rnd(10, 30), Math.sin(a) * v, color ? rnd(2.5, 4.5) : rnd(5, 9), rnd(.035, .06), .002, rnd(.05, .1), rnd(-16, 16), c[0], c[1], c[2], .5, gy, -1, rnd(0, .25)); }
  }
  leaves(x, y, z, n, vx = 0, vz = 0) { const gy = this.ground.y(x, y, z); for (let i = n; i > 0; i--) { const l = rnd(.5, 1.2); this.chunk.add(CHUNK.leaf, x + rnd(-1, 1), y + rnd(-.3, 1), z + rnd(-1, 1), vx + rnd(-4, 4), rnd(1, 7), vz + rnd(-4, 4), rnd(4, 8), rnd(.03, .06), .003, rnd(.09, .2), rnd(-9, 9), .20 * l, .24 * l, .05 * l, .15, gy, -1); } }

  /** Rescoldos y escombros en llamas con estela. */
  update(dt) {
    const cam = this.ctx.camera.position;
    for (let i = this.burns.length - 1; i >= 0; i--) {
      const b = this.burns[i]; b.t += dt; if (b.t > b.dur) { this.burns.splice(i, 1); continue; } if (b.t < 0) continue;
      const dist = Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z), k = 1 - b.t / b.dur; if (dist > 160) continue; const lod = dist < 60 ? 1 : .5;
      for (const p of b.spots) { const e = 1 - b.t / (b.dur * p.end); if (e <= 0) continue; p.acc += dt * 5 * lod; while (p.acc > 1) { p.acc--; this.flame(p.x + rnd(-.12, .12), b.y + .1 * p.q, p.z + rnd(-.12, .12), 0, rnd(.2, .7), 0, p.q * (.4 + .6 * Math.sqrt(e)) * rnd(.75, 1.2), 9); } }
      b.smoke += dt * 8 * lod * this.density; while (b.smoke > 1) { b.smoke--; this.vol.add(KIND.puff, b.x + rnd(-.6, .6) * b.s, b.y + 1.0 * b.s, b.z + rnd(-.6, .6) * b.s, rnd(-.4, .4), rnd(1.6, 2.8), rnd(-.4, .4), rnd(3, 4.8), 1.1 * b.s, rnd(3.2, 5) * b.s * (.7 + .3 * k), R() * TAU, rnd(-.4, .4), .045, .04, .037, .5 + .4 * Math.min(1, k * 1.8), .9, 1.5, rnd(2, 6), 30, 0, 1); }
      if (R() < dt * 10 * k * lod) { this.gy = -1e4; this.embers(b.x, b.y + .3, b.z, 1, .7, 2.6, 1.4 * b.s); }
      const f = this.fireLight, w = .95 * Math.min(1.3, b.s) * Math.min(1, k * 1.6) * (dist < 90 ? 1 : 0); if (f && w > f.power) { f.x = b.x + Math.sin(b.ph + b.t * 13) * .15; f.y = b.y + 1.2; f.z = b.z + Math.cos(b.ph + b.t * 11) * .15; f.power = w; }
    }
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const q = this.trails[i]; q.t -= dt; q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.acc += dt * 34;
      if (q.y < q.gy) { q.y = q.gy; q.vy *= -.3; q.vx *= .5; q.vz *= .5; }
      while (q.acc > 1) { q.acc--; const k = Math.min(1, q.t); this.vol.add(KIND.puff, q.x, q.y, q.z, q.vx * .1, .6, q.vz * .1, rnd(.9, 1.7), .35 * q.s, 1.9 * q.s, R() * TAU, rnd(-1, 1), .07, .06, .055, .8 * k, 1.5, .7, 2, 32, 0, 1); if (R() < .5 * k) this.streak.add(STREAK.ember, q.x, q.y, q.z, q.vx * .5, q.vy * .5, q.vz * .5, rnd(.3, .9), rnd(.02, .06), .03, 1, 1, 1, 24, 1, 3, q.gy, .1); }
      this.glow(q.x, q.y, q.z, .5 * q.s * Math.min(1, q.t), .05, 1, .5, .16, 12);
      if (q.t <= 0) this.trails.splice(i, 1);
    }
  }
}
