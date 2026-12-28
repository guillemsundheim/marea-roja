// Por donde ira un coche a partir de su ultima foto. Lo usa quien lo ve (remot.js), para adelantarlo al instante de ahora, y su
// dueño (index.js), para saber cuanto se equivocan los demas y mandar foto nueva solo cuando hace falta.
import { clamp } from '../core/noise.js';
export const AVANCE = 0.35; // s que se adelanta como mucho
const EJES = ['x', 'y', 'z'];

export class Guia {
  constructor(THREE) { this.s = null; this.a = { x: 0, y: 0, z: 0 }; this.p = { x: 0, y: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0 }; this.q = new THREE.Quaternion(); this.dq = new THREE.Quaternion(); this.ax = new THREE.Vector3(); }
  /** Foto nueva. Devuelve true si no sigue a la anterior: ha aparecido en otro sitio. */
  posa(s) {
    const v = this.s, a = this.a, nou = !v || v.salts !== s.salts, h = v ? (s.t - v.t) / 1000 : 1; this.s = s;
    if (nou || h > 0.3 || h < 0.01 || s.destrossat !== v.destrossat) a.x = a.y = a.z = 0;
    else { for (const k of EJES) a[k] = (s.v[k] - v.v[k]) / h; if (Math.hypot(a.x, a.y, a.z) > 22) a.x = a.y = a.z = 0; } // mas que eso no es conducir, es un golpe
    return nou;
  }
  /** Donde ha de estar en la hora t: this.p, this.v y this.q. */
  desti(t) {
    const { s, a, p, v } = this, e = clamp((t - s.t) / 1000, 0, AVANCE);
    for (const k of EJES) { v[k] = s.v[k] + a[k] * e; p[k] = s.p[k] + s.v[k] * e + 0.5 * a[k] * e * e; }
    const w = s.w, m = Math.hypot(w.x, w.y, w.z); this.q.set(s.q.x, s.q.y, s.q.z, s.q.w).normalize(); if (m > 1e-3) this.q.premultiply(this.dq.setFromAxisAngle(this.ax.set(w.x / m, w.y / m, w.z / m), m * e));
    return this;
  }
}
