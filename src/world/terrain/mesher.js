// Constructor de geometria "de obra": cintas extruidas a lo largo del circuito, cajas orientadas y prismas,
// troceadas por s para el recorte por camara. Cada vertice lleva capa de textura, efecto, arena y tinte.
import * as THREE from 'three';
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';

const CH = MOVIL ? 288 : 96; // m de circuito por trozo (solo lo que se dibuja; en el movil cuesta mas cada llamada que los triangulos de sobra)
const _a = {}, V = () => new THREE.Vector3();
const e1 = V(), e2 = V(), nn = V();

/** Punto del circuito a (s, lat, h): h sobre la rasante con peralte. */
export function at(s, lat, h, out = V()) { const p = T.sample(s, lat, _a); return out.set(p.x, p.y + h, p.z); }

class Bucket {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.l = []; this.tint = []; this.idx = []; }
  v(p, n, u, v, m) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v); this.l.push(m.layer, m.fx ?? 0, m.sand ?? 0, m.glow ?? 0); const t = m.tint ?? WHITE; this.tint.push(t[0], t[1], t[2]); return this.pos.length / 3 - 1; }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('aUv', f(this.uv, 2)); g.setAttribute('aL', f(this.l, 4)); g.setAttribute('aTint', f(this.tint, 3));
    g.setIndex(this.idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
const WHITE = [1, 1, 1];

export class Mesher {
  constructor() { this.buckets = new Map(); this.solid = { pos: [], idx: [] }; }
  bucket(s) { const k = Math.floor(T.wrapS(s) / CH); let b = this.buckets.get(k); if (!b) this.buckets.set(k, (b = new Bucket())); return b; }
  /** Triangulos que ademas colisionan. */
  addSolid(pts, idx) { const o = this.solid.pos.length / 3; for (const p of pts) this.solid.pos.push(p.x, p.y, p.z); for (const i of idx) this.solid.idx.push(o + i); }

  /**
   * Cinta: extruye un perfil a lo largo de [s0, s1]. profile(s) -> [[lat, h], ...] con numero fijo de puntos;
   * mats[i] = material del segmento i (o funcion de s). El lado visible queda a la IZQUIERDA al recorrer el perfil
   * mirando hacia +s (es decir: perfil de lat- a lat+ => cara hacia arriba). opts: step, solid, smooth, u0.
   */
  ribbon(s0, s1, profile, mats, { step = 1, solid = false, smooth = false, vOff = 0, solidSegs = null } = {}) {
    const L = s1 - s0, n = Math.max(1, Math.round(L / step)), rows = []; let solidRow = null;
    for (let i = 0; i <= n; i++) {
      const s = s0 + (L * i) / n, prof = profile(s), k = prof.length, P = prof.map(([l, h]) => at(s, l, h)), smp = T.sample(s, 0, _a), sl = smp.slope, il = 1 / Math.hypot(1, sl);
      const rx = smp.rx, rz = smp.rz, tx = smp.tx, tz = smp.tz, segN = [], dist = [vOff];
      for (let j = 0; j < k - 1; j++) {
        let dl = prof[j + 1][0] - prof[j][0], dh = P[j + 1].y - P[j].y; const l = Math.hypot(dl, dh) || 1; dl /= l; dh /= l; dist.push(dist[j] + l);
        const ny = dl, nr = -dh; segN.push(V().set(rx * nr - tx * sl * il * ny, ny * il, rz * nr - tz * sl * il * ny).normalize());
      }
      rows.push({ s, P, segN, dist });
    }
    for (let i = 0; i < n; i++) {
      const a = rows[i], c = rows[i + 1], b = this.bucket(a.s);
      for (let j = 0; j < a.P.length - 1; j++) {
        const m0 = mats[j]; if (!m0) continue; const m = typeof m0 === 'function' ? m0(a.s) : m0; if (!m) continue;
        const N = (r, q) => { if (!smooth) return r.segN[j]; const o = r.segN[q === 0 ? Math.max(0, j - 1) : Math.min(r.segN.length - 1, j + 1)]; return nn.copy(r.segN[j]).add(o).normalize(); };
        const v0 = b.v(a.P[j], N(a, 0), a.s, a.dist[j], m), v1 = b.v(a.P[j + 1], N(a, 1), a.s, a.dist[j + 1], m), v2 = b.v(c.P[j], N(c, 0), c.s, c.dist[j], m), v3 = b.v(c.P[j + 1], N(c, 1), c.s, c.dist[j + 1], m);
        b.idx.push(v0, v1, v2, v1, v3, v2);
      }
    }
    if (solid) {
      const k = rows[0].P.length, pts = [], idx = []; for (const r of rows) pts.push(...r.P);
      for (let i = 0; i < n; i++) for (let j = 0; j < k - 1; j++) { if (solidSegs && !solidSegs[j]) continue; const q = i * k + j; idx.push(q, q + 1, q + k, q + 1, q + k + 1, q + k); }
      this.addSolid(pts, idx);
    }
    return rows;
  }
  /** Tapa poligonal (convexa) de un perfil en s, mirando hacia dir (+1 = avance). */
  cap(s, prof, m, dir) {
    const b = this.bucket(s), p = T.sample(s, 0, {}), n = V().set(p.tx * dir, 0, p.tz * dir), ids = prof.map(([l, h]) => b.v(at(s, l, h), n, l, h, m));
    for (let i = 1; i < ids.length - 1; i++) dir > 0 ? b.idx.push(ids[0], ids[i], ids[i + 1]) : b.idx.push(ids[0], ids[i + 1], ids[i]);
  }
  quad(s, A, B, C, D, m, uv, solid = false) { // antihorario visto desde fuera
    const b = this.bucket(s); e1.subVectors(B, A); e2.subVectors(D, A); if (e2.lengthSq() < 1e-8) e2.subVectors(C, A); const n = V().crossVectors(e1, e2).normalize(), w = A.distanceTo(B), h = A.distanceTo(D);
    const u = uv ?? [0, 0, w, 0, w, h, 0, h], i = [A, B, C, D].map((p, k) => b.v(p, n, u[k * 2], u[k * 2 + 1], m)); b.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
    if (solid) this.addSolid([A.clone(), B.clone(), C.clone(), D.clone()], [0, 1, 2, 0, 2, 3]);
  }
  /** Caja en marco del circuito: centro (s, lat, h), medidas [a lo largo, a lo ancho, alto]. */
  box(s, lat, h, [ds, dl, dh], m, { taper = 1, rot = 0 } = {}) {
    const p = T.sample(s, lat, {}), ca = Math.cos(rot), sa = Math.sin(rot), tx = p.tx * ca - p.tz * sa, tz = p.tz * ca + p.tx * sa, rx = -tz, rz = tx, c = [];
    for (const y of [-1, 1]) { const q = y > 0 ? taper : 1; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.push(V().set(p.x + (tx * a * ds + rx * b * dl) * 0.5 * q, p.y + h + (y * dh) / 2, p.z + (tz * a * ds + rz * b * dl) * 0.5 * q)); }
    this.hexa(s, c, m); return c;
  }
  /** Hexaedro: c[0..3] abajo (antihorario visto desde arriba en orden s-,s+ / lat-,lat+), c[4..7] arriba. */
  hexa(s, c, m) {
    const f = [[1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4], [5, 4, 7, 6], [0, 1, 2, 3]], ce = V(); for (const p of c) ce.addScaledVector(p, 1 / 8);
    for (const q of f) { let [A, B, C, D] = q.map((i) => c[i]); e1.subVectors(B, A); e2.subVectors(D, A); nn.crossVectors(e1, e2); if (nn.dot(e1.subVectors(A, ce)) < 0) [B, D] = [D, B]; this.quad(s, A, B, C, D, m); }
  }
  /** Barra de seccion cuadrada w x h entre dos puntos. */
  bar(s, A, B, w, h, m, up = UP) {
    const d = V().subVectors(B, A).normalize(), r = V().crossVectors(d, up).normalize(), u = V().crossVectors(r, d), c = [];
    for (const y of [-1, 1]) for (const [q, l] of [[A, -1], [B, -1], [B, 1], [A, 1]]) c.push(V().copy(q).addScaledVector(r, (l * w) / 2).addScaledVector(u, (y * h) / 2));
    this.hexa(s, c, m);
  }
}
const UP = new THREE.Vector3(0, 1, 0);
