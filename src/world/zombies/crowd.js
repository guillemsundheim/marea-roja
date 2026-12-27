// Dibujo de la multitud: por tipo y nivel de detalle, un InstancedMesh que se rellena cada frame solo con lo visible.
import * as THREE from 'three';
import { createMaterials } from './material.js';
import { FULL } from './assets.js';
import { MOVIL } from '../../core/device.js';

const LOD_CAP = MOVIL ? [60, 110, 165] : [150, 220, 340];
export class Batches {
  constructor(ctx, types, U) {
    this.group = new THREE.Group(); this.group.name = 'zombis'; this.b = [];
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const t of types) {
      const mats = createMaterials(t, U);
      for (let l = 0; l < 3; l++) {
        const g = t.geos[l], n = LOD_CAP[l], m = new THREE.InstancedMesh(g, mats.lit[l], n), at = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = mats.depth[l]; m.castShadow = !MOVIL || l < 2; m.receiveShadow = true; m.frustumCulled = false; m.name = `zombi.${t.name}.${l}`;
        const e = { m, n: 0, cap: n, M: m.instanceMatrix, A: at('iA', 4), B: at('iB', 4), C: at('iC', 2) }; if (l === 0 && ctx.track.LLOC) { m.onBeforeShadow = (_, __, ___, sc) => { if (sc.right > 130) m.count = 0; }; m.onAfterShadow = () => { m.count = e.n; }; } // el zombi de cerca no da sombra en las cascadas lejanas (la de 13-42 m llega a 83 a toda velocidad; la siguiente empieza en 139)
        m.count = 1; m.setMatrixAt(0, zero); e.A.array[3] = -1; e.C.array[0] = FULL; this.b.push(e); this.group.add(m);
      }
    }
    ctx.scene.add(this.group);
  }
  begin() { for (const e of this.b) e.n = 0; }
  /** Anade una instancia: posicion, rumbo, escala, animacion, tintes y trozos. */
  add(type, lod, x, y, z, sn, cs, s, a0, a1, a2, a3, tint, blood, mask, root, R = null) {
    const e = this.b[type * 3 + lod]; if (e.n >= e.cap) return; const i = e.n++, M = e.M.array, o = i * 16, k = i * 4, A = e.A.array, B = e.B.array;
    M[o] = cs * s; M[o + 1] = 0; M[o + 2] = -sn * s; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = s; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = sn * s; M[o + 9] = 0; M[o + 10] = cs * s; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
    if (R) { M[o] = R[0] * s; M[o + 1] = R[1] * s; M[o + 2] = R[2] * s; M[o + 4] = R[3] * s; M[o + 5] = R[4] * s; M[o + 6] = R[5] * s; M[o + 8] = R[6] * s; M[o + 9] = R[7] * s; M[o + 10] = R[8] * s; } // con cuesta e inclinacion
    A[k] = a0; A[k + 1] = a1; A[k + 2] = a2; A[k + 3] = a3; B[k] = tint[0]; B[k + 1] = tint[1]; B[k + 2] = blood; B[k + 3] = tint[2]; e.C.array[i * 2] = mask; e.C.array[i * 2 + 1] = root;
  }
  end() {
    for (const e of this.b) { e.m.count = e.n; e.m.visible = e.n > 0; if (!e.n) continue; for (const [a, s] of [[e.M, 16], [e.A, 4], [e.B, 4], [e.C, 2]]) { a.clearUpdateRanges(); a.addUpdateRange(0, e.n * s); a.needsUpdate = true; } }
  }
}
