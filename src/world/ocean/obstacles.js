// Mapa de "que corta el agua": busca los triangulos de la escena que cruzan y = 0 entre la playa y el cabo
// (pilares, rocas, pantalanes, de quien sean) y guarda la distancia a esa linea de flotacion. La espuma sale de aqui.
import * as THREE from 'three';
import { DEF } from '../../core/track.js';

const R = { x0: -340, z0: -70, w: 1116, h: 330, c: 0.5, max: 8, ...DEF.mar.escuma }; // de los espigones del paseo al cabo

export function bakeObstacles(ctx, shore, skip) {
  const W = R.w / R.c, H = R.h / R.c, INF = 1e6, dx = new Float32Array(W * H).fill(INF), dz = new Float32Array(W * H).fill(INF);
  const box = new THREE.Box3(), im = new THREE.Matrix4(), m = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = {}; let hits = 0;
  const hit = (x, z) => {
    const fx = (x - R.x0) / R.c - 0.5, fz = (z - R.z0) / R.c - 0.5, i = Math.round(fx), j = Math.round(fz); if (i < 1 || j < 1 || i >= W - 1 || j >= H - 1) return;
    shore.read(x, z, q); if (q.rock < 0.3 && q.D < 4) return; // en la playa manda la resaca
    const k = j * W + i, X = fx - i, Z = fz - j; if (X * X + Z * Z < dx[k] ** 2 + dz[k] ** 2) { dx[k] = X; dz[k] = Z; hits++; }
  };
  const seg = [0, 0, 0, 0];
  const mesh = (geo, mat) => {
    if (!geo.boundingBox) geo.computeBoundingBox(); box.copy(geo.boundingBox).applyMatrix4(mat);
    if (box.min.y > 0.05 || box.max.y < -0.05 || box.max.x < R.x0 || box.min.x > R.x0 + R.w || box.max.z < R.z0 || box.min.z > R.z0 + R.h) return;
    const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(mat); b.fromBufferAttribute(p, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(mat); c.fromBufferAttribute(p, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(mat);
      const s = (a.y > 0) + (b.y > 0) + (c.y > 0); if (s === 0 || s === 3) continue; let k = 0;
      for (const [u, v] of [[a, b], [b, c], [c, a]]) if (u.y > 0 !== v.y > 0 && k < 4) { const t = u.y / (u.y - v.y); seg[k++] = u.x + (v.x - u.x) * t; seg[k++] = u.z + (v.z - u.z) * t; }
      const l = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]), st = Math.min(400, Math.ceil(l / (R.c * 0.7)) + 1);
      for (let e = 0; e <= st; e++) hit(seg[0] + ((seg[2] - seg[0]) * e) / st, seg[1] + ((seg[3] - seg[1]) * e) / st);
    }
  };
  ctx.scene.updateMatrixWorld();
  const walk = (o) => {
    if (o === skip || o.isSkinnedMesh || !o.visible && !o.isLOD && !o.parent?.isLOD) return;
    const mt = Array.isArray(o.material) ? o.material[0] : o.material;
    if (o.isMesh && o.geometry?.attributes.position && !mt?.transparent && !mt?.isRawShaderMaterial && o.geometry.attributes.position.count > 3) {
      if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); mesh(o.geometry, m.multiplyMatrices(o.matrixWorld, im)); } else mesh(o.geometry, o.matrixWorld);
    }
    for (const k of o.children) walk(k);
  };
  walk(ctx.scene); if (!hits) return null;
  // transformada de distancia 8SSED
  const rel = (k, n, ox, oz) => { const X = dx[n] + ox, Z = dz[n] + oz; if (X * X + Z * Z < dx[k] * dx[k] + dz[k] * dz[k]) { dx[k] = X; dz[k] = Z; } };
  for (let j = 1; j < H; j++) { for (let i = 1; i < W - 1; i++) { const k = j * W + i; rel(k, k - W, 0, -1); rel(k, k - 1, -1, 0); rel(k, k - W - 1, -1, -1); rel(k, k - W + 1, 1, -1); } for (let i = W - 2; i >= 0; i--) { const k = j * W + i; rel(k, k + 1, 1, 0); } }
  for (let j = H - 2; j >= 0; j--) { for (let i = W - 2; i > 0; i--) { const k = j * W + i; rel(k, k + W, 0, 1); rel(k, k + 1, 1, 0); rel(k, k + W + 1, 1, 1); rel(k, k + W - 1, -1, 1); } for (let i = 1; i < W; i++) { const k = j * W + i; rel(k, k - 1, -1, 0); } }
  const d = new Uint8Array(W * H); for (let k = 0; k < d.length; k++) d[k] = 255 * Math.max(0, 1 - (Math.sqrt(dx[k] ** 2 + dz[k] ** 2) * R.c) / R.max);
  const t = new THREE.DataTexture(d, W, H, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return { texture: t, rect: new THREE.Vector4(R.x0, R.z0, 1 / R.w, 1 / R.h), hits };
}
