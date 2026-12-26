// Casquería: trocitos de carne y hueso instanciados que saltan, rebotan y se quedan un rato en el suelo.
import * as THREE from 'three';
import { MOVIL } from '../../core/device.js';
import { rng } from '../../core/noise.js';
import { ABISMO, NUBES, talud } from './ground.js';

const MAX = MOVIL ? 50 : 160;
function lump(seed, bone) {
  const g = bone ? new THREE.CapsuleGeometry(0.16, 1.2, 3, 7) : new THREE.IcosahedronGeometry(0.5, 1), p = g.attributes.position, r = rng(seed), col = new Float32Array(p.count * 3), key = new Map(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = v.toArray().map((x) => x.toFixed(3)).join(); let e = key.get(k); if (!e) key.set(k, (e = [0.72 + r() * 0.55, r()]));
    if (bone) { const end = Math.abs(v.y) > 0.5 ? 1.45 : 0.85; p.setXYZ(i, v.x * end, v.y, v.z * end); } else p.setXYZ(i, v.x * e[0] * 1.25, v.y * e[0] * 0.7, v.z * e[0]);
    const c = bone ? (Math.abs(v.y) > 0.45 ? [0.36, 0.05, 0.04] : [0.62, 0.52, 0.36]) : e[1] > 0.8 ? [0.55, 0.32, 0.20] : [0.24 + e[1] * 0.2, 0.012, 0.014]; col.set(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

export class Gibs {
  constructor(ctx, ground) {
    this.ground = ground; const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0 }); mat.name = 'zombi_visceras';
    this.sets = [false, true].map((bone, k) => { const m = new THREE.InstancedMesh(lump(11 + k, bone), mat, MAX); m.count = 1; m.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0)); m.frustumCulled = false; m.castShadow = true; m.name = 'zombis.visceras'; ctx.scene.add(m); return { m, n: 0, i: 0, a: Array.from({ length: MAX }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: 1, t: 0, still: false })) }; });
    this.M = new THREE.Matrix4(); this.S = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.live = 0;
  }
  clear() { for (const s of this.sets) for (const g of s.a) g.on = false; this.live = 1; }
  add(x, y, z, vx, vy, vz, bone, size) {
    const s = this.sets[bone ? 1 : 0], g = s.a[s.i]; s.i = (s.i + 1) % MAX; g.on = true; g.still = false; g.t = 0; g.s = size; g.p.set(x, y, z); g.v.set(vx, vy, vz); g.q.random(); g.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(24); this.live = 1;
  }
  update(dt) {
    if (!this.live) return; let live = 0; dt = Math.min(dt, 0.04);
    for (const s of this.sets) {
      let n = 0; for (const g of s.a) {
        if (!g.on) continue; live++; g.t += dt; if (g.t > 22) { g.on = false; continue; }
        if (!g.still) {
          g.v.y -= 9.81 * dt; g.p.addScaledVector(g.v, dt); const w = g.w, q = g.q; this.Q.set(w.x * dt * 0.5, w.y * dt * 0.5, w.z * dt * 0.5, 0).multiply(q); q.set(q.x + this.Q.x, q.y + this.Q.y, q.z + this.Q.z, q.w + this.Q.w).normalize();
          const y = this.ground(g.p.x, g.p.z, g.p.y) + g.s * 0.3, N = ABISMO && g.p.y < y ? talud(g.p.x, g.p.z, y - g.p.y) : null; if (ABISMO && g.p.y < NUBES) { g.on = false; continue; }
          if (N) { this.S.set(N.x, N.y, N.z); g.p.addScaledVector(this.S, Math.min(N.d, 0.5)); const vn = g.v.dot(this.S); if (vn < 0) g.v.addScaledVector(this.S, -1.35 * vn); g.v.multiplyScalar(0.9); w.multiplyScalar(0.92); if (g.v.lengthSq() < 0.12) g.still = true; } else if (g.p.y < y) { g.p.y = y; if (g.v.y < -1.5) { g.v.y *= -0.3; g.v.x *= 0.6; g.v.z *= 0.6; w.multiplyScalar(0.6); } else { g.v.y = 0; g.v.x *= 0.85; g.v.z *= 0.85; w.multiplyScalar(0.8); if (g.v.lengthSq() < 0.03) g.still = true; } }
        }
        const k = g.s * Math.min(1, (22 - g.t) / 2); this.M.compose(g.p, g.q, this.S.set(k, k, k)); s.m.setMatrixAt(n++, this.M);
      }
      s.m.count = n; s.m.visible = n > 0; if (n) { s.m.instanceMatrix.clearUpdateRanges(); s.m.instanceMatrix.addUpdateRange(0, n * 16); s.m.instanceMatrix.needsUpdate = true; }
    }
    this.live = live;
  }
}
