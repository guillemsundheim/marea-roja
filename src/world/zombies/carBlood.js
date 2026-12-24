// Salpicaduras de sangre pegadas a la carroceria: se copia el parche de chapa alrededor del golpe y se le proyecta una mancha.
import * as THREE from 'three';
import { rng } from '../../core/noise.js';

const PER_CAR = 9, MAX_TRI = 4000, POS = new Float32Array(MAX_TRI * 9), NOR = new Float32Array(MAX_TRI * 9), UV = new Float32Array(MAX_TRI * 6), lim = (x) => (x > 1.9 ? 1.9 : x < -1.9 ? -1.9 : x);
/** Mancha con gotas y chorretones (alfa en el canal A). */
function splatTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = S * 2; c.height = S * 2; const g = c.getContext('2d'), r = rng(77);
  for (let k = 0; k < 4; k++) {
    g.save(); g.beginPath(); g.rect((k % 2) * S, (k >> 1) * S, S, S); g.clip(); g.translate((k % 2) * S + S / 2, (k >> 1) * S + S / 2); g.fillStyle = '#fff';
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = r() * r() * S * 0.22, q = S * (0.03 + 0.08 * r()); g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, q * (0.7 + r() * 0.6), q, a, 0, 6.3); g.fill(); }
    for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = S * (0.14 + 0.32 * Math.sqrt(r())), q = S * (0.004 + 0.02 * r() * r()), l = 1 + r() * 3.5; g.save(); g.rotate(a); g.beginPath(); g.ellipse(d, 0, q * l, q, 0, 0, 6.3); g.fill(); g.restore(); }
    for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * S * 0.34, l = S * (0.12 + r() * 0.28), q = S * (0.006 + 0.008 * r()); g.fillRect(x - q, 0, q * 2, l); g.beginPath(); g.arc(x, l, q * 1.7, 0, 6.3); g.fill(); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

export class CarBlood {
  constructor(ctx) { this.ctx = ctx; this.cars = new Map(); this.queue = []; this.mat = null; this.warm = this.warmup(); }
  material() {
    return (this.mat ??= Object.assign(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.10, 0.002, 0.003), roughness: 0.34, metalness: 0, alphaMap: splatTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { name: 'zombi_sangre_coche' }));
  }
  /** Triangulo minimo con los atributos de stamp(): precompile() compila con el el programa y sube la textura en la carga, no en el primer golpe. */
  warmup() {
    const g = new THREE.BufferGeometry(), at = (k, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(3 * n), n)); at('position', 3); at('normal', 3); at('uv', 2);
    const m = new THREE.Mesh(g, this.material()); m.renderOrder = 5; m.name = 'sangre.calentar'; m.userData.noShadow = true; this.ctx.scene.add(m); this.ctx.render?.registerObject?.(m); return m;
  }
  /** Ya en marcha: fuera la malla de calentamiento. El material se conserva. */
  ready() { if (this.warm) { this.warm.removeFromParent(); this.warm.geometry.dispose(); this.warm = null; } }
  hit(v, x, y, z, power) { if (v.model?.root && this.queue.length < 3) this.queue.push({ v, x, y, z, power }); }
  clear() { for (const l of this.cars.values()) for (const m of l) { m.removeFromParent(); m.geometry.dispose(); } this.cars.clear(); this.queue.length = 0; }
  update() { const q = this.queue.shift(); if (q) try { this.stamp(q); } catch (e) { if (!this.err) { this.err = true; console.warn('[zombies] sangre en carroceria:', e); } } } // una por frame

  stamp({ v, x, y, z, power }) {
    const root = v.model.root, meshes = (v.model.deformables ?? [v.model.parts?.body]).filter((m) => m?.isMesh && m.geometry?.attributes?.position && m.visible); if (!meshes.length) return; root.updateWorldMatrix(true, false);
    // punto de la chapa mas cercano al golpe, en ejes del coche
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), P = new THREE.Vector3(x, y, z).applyMatrix4(inv), hl = v.def.length / 2, hw = v.def.width / 2, front = Math.abs(P.z) / hl > Math.abs(P.x) / hw, D = new THREE.Vector3(front ? 0 : -Math.sign(P.x), -0.35, front ? -Math.sign(P.z) : 0).normalize();
    P.x = THREE.MathUtils.clamp(P.x + (Math.random() - 0.5) * 0.5, -hw * 0.85, hw * 0.85); P.y = v.def.height * (0.35 + Math.random() * 0.55); P.z = THREE.MathUtils.clamp(P.z, -hl, hl) - (front ? Math.sign(P.z) * Math.random() * hl * 0.55 : 0);
    const R = 0.34 + 0.42 * power * (0.6 + Math.random() * 0.6), U = new THREE.Vector3(0, 1, 0).cross(D).normalize(), W = new THREE.Vector3().crossVectors(D, U), k = (Math.random() * 4) | 0, ou = (k % 2) * 0.5 + 0.25, ov = (k >> 1) * 0.5 + 0.25, m4 = new THREE.Matrix4(), mi = new THREE.Matrix4();
    // el parche se lleva a los ejes de cada pieza y se recorre a pelo: son 50.000 triangulos por golpe
    let n = 0; const p = new THREE.Vector3(), d = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), a = new THREE.Vector3(), Rx = R + 0.4;
    for (let t = 0, t0 = (Math.random() * meshes.length) | 0; t < meshes.length; t++) { const m = meshes[(t + t0) % meshes.length];
      m.updateWorldMatrix(true, false); m4.multiplyMatrices(inv, m.matrixWorld); mi.copy(m4).invert(); p.copy(P).applyMatrix4(mi); d.copy(D).transformDirection(mi); u.copy(U).transformDirection(mi); w.copy(W).transformDirection(mi);
      const at = m.geometry.attributes.position, A = at.isInterleavedBufferAttribute ? at.data.array : at.array, st = at.isInterleavedBufferAttribute ? at.data.stride : 3, of = at.isInterleavedBufferAttribute ? at.offset : 0, ix = m.geometry.index?.array, cnt = ix ? ix.length : at.count, px = p.x, py = p.y, pz = p.z;
      for (let i = 0; i + 2 < cnt && n < MAX_TRI; i += 3) {
        const i0 = (ix ? ix[i] : i) * st + of, ax = A[i0] - px, ay = A[i0 + 1] - py, az = A[i0 + 2] - pz; if (ax > Rx || ax < -Rx || ay > Rx || ay < -Rx || az > Rx || az < -Rx) continue;
        const i1 = (ix ? ix[i + 1] : i + 1) * st + of, i2 = (ix ? ix[i + 2] : i + 2) * st + of, bx = A[i1] - px, by = A[i1 + 1] - py, bz = A[i1 + 2] - pz, cx = A[i2] - px, cy = A[i2 + 1] - py, cz = A[i2 + 2] - pz;
        let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; if (nx * d.x + ny * d.y + nz * d.z > -0.12) continue;
        const u0 = (ax * u.x + ay * u.y + az * u.z) / R, v0 = (ax * w.x + ay * w.y + az * w.z) / R, u1 = (bx * u.x + by * u.y + bz * u.z) / R, v1 = (bx * w.x + by * w.y + bz * w.z) / R, u2 = (cx * u.x + cy * u.y + cz * u.z) / R, v2 = (cx * w.x + cy * w.y + cz * w.z) / R;
        if (u0 * u0 + v0 * v0 > 0.92 && u1 * u1 + v1 * v1 > 0.92 && u2 * u2 + v2 * v2 > 0.92) continue; // fuera del circulo no hay mancha
        const o = n++ * 9, q = o / 3 * 2; a.set(nx, ny, nz).transformDirection(m4); for (let j = 0; j < 9; j += 3) { NOR[o + j] = a.x; NOR[o + j + 1] = a.y; NOR[o + j + 2] = a.z; }
        const ex = px + nx * 0.004, ey = py + ny * 0.004, ez = pz + nz * 0.004; a.set(ax + ex, ay + ey, az + ez).applyMatrix4(m4).toArray(POS, o); a.set(bx + ex, by + ey, bz + ez).applyMatrix4(m4).toArray(POS, o + 3); a.set(cx + ex, cy + ey, cz + ez).applyMatrix4(m4).toArray(POS, o + 6);
        UV[q] = ou + 0.245 * lim(u0); UV[q + 1] = ov - 0.245 * lim(v0); UV[q + 2] = ou + 0.245 * lim(u1); UV[q + 3] = ov - 0.245 * lim(v1); UV[q + 4] = ou + 0.245 * lim(u2); UV[q + 5] = ov - 0.245 * lim(v2);
      }
    }
    if (!n) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(POS.slice(0, n * 9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(NOR.slice(0, n * 9), 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV.slice(0, n * 6), 2));
    const mesh = new THREE.Mesh(g, this.material()); mesh.renderOrder = 5; mesh.name = 'sangre'; mesh.userData.noShadow = true; root.add(mesh); let l = this.cars.get(root); if (!l) this.cars.set(root, (l = [])); l.push(mesh); if (l.length > PER_CAR) { const o = l.shift(); o.removeFromParent(); o.geometry.dispose(); }
    this.ctx.render?.registerObject?.(mesh);
  }
}
