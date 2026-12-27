// Trampolin de nieve de cada pista con salto: el mismo perfil que siguen los esquiadores (pistes.js), con su cuerpo fisico.
import * as THREE from 'three';
import { GROUPS } from '../../core/groups.js';
import { rng } from '../../core/noise.js';
import { groundY } from './ground.js';

const LAT = [-1, -0.72, -0.36, 0, 0.36, 0.72, 1];
export function rampas(ctx, pistas) {
  const P = [], C = [], I = [], cT = new THREE.Color(), quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
  for (const { e, s, def } of pistas) {
    if (!s) continue; const R = rng(71), hw = def.salt.ample / 2, n = 12, b0 = P.length / 3, fis = [];
    const punt = (d, lat, y, c) => { const i = Math.min(e.N - 1, Math.floor(d)), f = d - i, x = e.x[i] + (e.x[i + 1] - e.x[i]) * f - e.tz[i] * lat, z = e.z[i] + (e.z[i + 1] - e.z[i]) * f + e.tx[i] * lat; P.push(x, y ?? groundY(x, z) - 0.25, z); cT.setRGB(...c); C.push(cT.r, cT.g, cT.b); return P.length / 3 - 1; };
    // cara de arriba: palas de nieve amontonada, con los cantos caidos y dos rayas de color en el labio
    const alt = (d) => { const i = Math.min(e.N - 1, Math.floor(d)), f = d - i, y = e.y[2]; return y[i] + (y[i + 1] - y[i]) * f + s.h * Math.max(0, (d - s.d + s.l) / s.l) ** 1.5; };
    for (let j = 0; j <= n; j++) { const d = s.d - s.l - 0.6 + ((s.l + 0.6) * j) / n, y = alt(Math.max(d, s.d - s.l)); for (const u of LAT) { const v = Math.abs(u), raya = j >= n - 1 && v < 0.9; punt(d, u * hw * (v === 1 ? 1.35 : 1), v === 1 ? undefined : y + 0.03 - 0.05 * v + (R() - 0.5) * 0.05 * (v > 0.5 ? 1 : 0), raya ? [0.02, 0.09, 0.42] : [0.80, 0.84, 0.90]); } }
    const w = LAT.length; for (let j = 0; j < n; j++) for (let k = 0; k < w - 1; k++) { const a = b0 + j * w + k; quad(a, a + 1, a + w + 1, a + w); }
    // frente: corte a pico en bloques, algo metido por abajo
    const f0 = P.length / 3; for (let r = 0; r < 4; r++) for (const u of LAT) { const v = Math.abs(u), x = u * hw * (v === 1 ? 1.35 : 1), i = b0 + n * w + LAT.indexOf(u), yt = P[i * 3 + 1]; punt(s.d + 0.02 - 0.28 * (r / 3) + (r && r < 3 ? (R() - 0.5) * 0.12 : 0), x, yt - (yt - groundY(P[i * 3], P[i * 3 + 2]) + 0.4) * (r / 3), r === 1 ? [0.62, 0.71, 0.84] : [0.74, 0.80, 0.89]); }
    for (let r = 0; r < 3; r++) for (let k = 0; k < w - 1; k++) { const a = f0 + r * w + k; quad(a, a + 1, a + w + 1, a + w); }
    for (let i = b0; i < P.length / 3; i++) fis.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    const col = ctx.physics && ctx.RAPIER?.ColliderDesc?.convexHull(new Float32Array(fis)); if (col) { const c = ctx.physics.createCollider(col.setCollisionGroups(GROUPS.world).setFriction(0.6)); ctx.colliderInfo?.set(c.handle, { kind: 'ramp' }); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })); m.name = 'trampoli'; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; ctx.scene.add(m); ctx.render?.registerObject?.(m); return m;
}
