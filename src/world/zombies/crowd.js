// Dibujo de la multitud: por tipo y nivel de detalle, un InstancedMesh que se rellena cada frame solo con lo visible.
import * as THREE from 'three';
import { createMaterials } from './material.js';
import { FULL, PIECE } from './assets.js';
import { MOVIL } from '../../core/device.js';

const LOD_CAP = MOVIL ? [60, 110, 165] : [150, 220, 340];
/** Trozos que puede llevar consigo el torso (el 1) al partirse por la cintura: el mismo, cabeza, brazos y accesorios. */
const TORS = 0b110011110;
/** Indices de cada trozo suelto: los triangulos con algun vertice suyo. Todos los demas se recogen en un punto: cuestan vertices y no pintan nada. */
function trossos(g) {
  const J = g.attributes.aJ.array, I = g.index.array, L = Array.from({ length: 9 }, () => []);
  for (let i = 0; i < I.length; i += 3) { let b = 0; for (let k = 0; k < 3; k++) { const q = 1 << PIECE[J[I[i + k] * 4]]; b |= q & TORS ? q | 2 : q; } for (let r = 1; r < 9; r++) if (b >> r & 1) L[r].push(I[i], I[i + 1], I[i + 2]); }
  return L;
}
/** Otra malla con los mismos vertices (los buferes son los de g, sin copia) y aun sin atributos por instancia. */
function comparte(g, index) { const q = new THREE.BufferGeometry(); for (const k in g.attributes) if (k[0] !== 'i') q.setAttribute(k, g.attributes[k]); q.setIndex(index); q.boundingSphere = g.boundingSphere; return q; }
export class Batches {
  constructor(ctx, types, U) {
    this.group = new THREE.Group(); this.group.name = 'zombis'; this.b = []; this.p = new Array(types.length * 9).fill(null); this.tots = []; // b: por tipo y nivel; p: trozos sueltos de cerca, por tipo y raiz
    const zero = new THREE.Matrix4().makeScale(0, 0, 0), { talls } = ctx.track.DEF, sol = ctx.render?.sunLight?.shadow;
    for (const [i, t] of types.entries()) {
      const mats = createMaterials(t, U), pon = (g, l, n, nom) => {
        const m = new THREE.InstancedMesh(g, mats.lit[l], n), at = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = mats.depth[l]; m.castShadow = !MOVIL || l < 2; m.receiveShadow = true; m.frustumCulled = false; m.name = `zombi.${t.name}.${nom}`;
        const e = { m, n: 1, cap: n, M: m.instanceMatrix, A: at('iA', 4), B: at('iB', 4), C: at('iC', 2) }; e.a = [[e.M, 16], [e.A, 4], [e.B, 4], [e.C, 2]]; if (l === 0 && ctx.track.LLOC) { m.onBeforeShadow = (_, __, ___, sc) => { if (sc.right > 130) m.count = 0; }; m.onAfterShadow = () => { m.count = e.n; }; } // el zombi de cerca no da sombra en las cascadas lejanas (la de 13-42 m llega a 83 a toda velocidad; la siguiente empieza en 139)
        // n empieza en 1, como m.count: onAfterShadow repone la cuenta con el, y a cero el zombi de cerca no se dibujaba en precompile() en los mapas con LLOC. Su programa se compilaba al acercarse el primero, en plena carrera: un tiron de mas de una decima
        m.count = 1; m.setMatrixAt(0, zero); e.A.array[3] = -1; e.C.array[0] = FULL; this.tots.push(e); this.group.add(m); return e;
      };
      for (let l = 0; l < 3; l++) this.b.push(pon(t.geos[l], l, LOD_CAP[l], l));
      if (talls?.trossos) trossos(t.geos[0]).forEach((I, r) => { if (I.length) this.p[i * 9 + r] = pon(comparte(t.geos[0], new THREE.BufferAttribute(new Uint16Array(I), 1)), 0, talls.trossos, 't' + r); });
      if (talls?.ombra && sol) this.ombra(this.b[i * 3], t, mats, sol);
    }
    ctx.scene.add(this.group);
  }
  /** De la segunda cascada en adelante (texeles de 3 a 5 cm) los de cerca dan la sombra de la malla media, con sus mismas instancias. En el telefono, con una sola cascada de 8 cm, siempre. */
  ombra(e, t, mats, sol) {
    const g = comparte(t.geos[1], t.geos[1].index), o = new THREE.InstancedMesh(g, mats.lit[1], 0); g.setAttribute('iA', e.A); g.setAttribute('iB', e.B); g.setAttribute('iC', e.C);
    o.instanceMatrix = e.M; o.customDepthMaterial = mats.depth[1]; o.castShadow = true; o.frustumCulled = false; o.visible = false; o.name = `zombi.${t.name}.ombra`; this.group.add(o);
    e.m.onBeforeShadow = (_, __, ___, sc) => { if (sc === sol.cams[0] && sol.count > 1) return; if (sc.right <= 130) { o.count = e.m.count; o.visible = true; } e.m.count = 0; }; o.onAfterShadow = () => { o.visible = false; }; // va detras de e.m en el grupo: solo existe entre los dos avisos, y la camara nunca lo ve
  }
  begin() { for (const e of this.tots) e.n = 0; }
  /** Anade una instancia: posicion, rumbo, escala, animacion, tintes y trozos. */
  add(type, lod, x, y, z, sn, cs, s, a0, a1, a2, a3, tint, blood, mask, root, R = null) {
    let e = lod ? null : this.p[type * 9 + root]; if (!e || e.n >= e.cap) e = this.b[type * 3 + lod]; if (e.n >= e.cap) return; const i = e.n++, M = e.M.array, o = i * 16, k = i * 4, A = e.A.array, B = e.B.array;
    M[o] = cs * s; M[o + 1] = 0; M[o + 2] = -sn * s; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = s; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = sn * s; M[o + 9] = 0; M[o + 10] = cs * s; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
    if (R) { M[o] = R[0] * s; M[o + 1] = R[1] * s; M[o + 2] = R[2] * s; M[o + 4] = R[3] * s; M[o + 5] = R[4] * s; M[o + 6] = R[5] * s; M[o + 8] = R[6] * s; M[o + 9] = R[7] * s; M[o + 10] = R[8] * s; } // con cuesta e inclinacion
    A[k] = a0; A[k + 1] = a1; A[k + 2] = a2; A[k + 3] = a3; B[k] = tint[0]; B[k + 1] = tint[1]; B[k + 2] = blood; B[k + 3] = tint[2]; e.C.array[i * 2] = mask; e.C.array[i * 2 + 1] = root;
  }
  end() {
    for (const e of this.tots) { e.m.count = e.n; e.m.visible = e.n > 0; if (!e.n) continue; for (const [a, s] of e.a) { a.clearUpdateRanges(); a.addUpdateRange(0, e.n * s); a.needsUpdate = true; } }
  }
}
