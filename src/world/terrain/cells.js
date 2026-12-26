// Instancias fijas por celdas: un InstancedMesh por forma y nivel, relleno solo con las celdas que se ven (o cuya
// sombra puede entrar en cuadro) y solo cuando cambia ese conjunto. Las cercanas van primero: son las que dan sombra.
import * as THREE from 'three';
import { MOVIL } from '../../core/device.js';

const _f = new THREE.Frustum(), _pm = new THREE.Matrix4();

export class CellField {
  /** kinds: [{ lods: [geometria, ...], far }]; opts: { size, lod: m hasta el nivel 1 (o [m hasta el 1, m hasta el 2...]), shadow: m con sombra, color } */
  constructor(root, name, material, kinds, { size = 40, lod = 35, shadow = 0, color = false } = {}) {
    Object.assign(this, { root, size, lods: [].concat(lod), shadow, color, cells: new Map(), sun: new THREE.Vector3(0, 1, 0) });
    this.kinds = kinds.map((k) => ({ ...k, m: [], c: [], total: 0, material, name, lv: [] }));
  }
  add(kind, matrix, radius, color) {
    const e = matrix.elements, key = `${Math.floor(e[12] / this.size)}|${Math.floor(e[14] / this.size)}`; let c = this.cells.get(key);
    if (!c) this.cells.set(key, (c = { box: new THREE.Box3(), blocks: new Map(), id: this.cells.size + 1 }));
    let b = c.blocks.get(kind); if (!b) c.blocks.set(kind, (b = { m: [], c: [], n: 0, kind: this.kinds[kind], id: c.id * 16 + kind }));
    b.m.push(...e); if (color) b.c.push(color.r, color.g, color.b); b.n++; this.kinds[kind].total++;
    for (const i of [0, 1, 2]) { c.box.min.setComponent(i, Math.min(c.box.min.getComponent(i), e[12 + i] - radius)); c.box.max.setComponent(i, Math.max(c.box.max.getComponent(i), e[12 + i] + radius)); }
  }
  build() {
    this.list = [...this.cells.values()]; for (const c of this.list) { const s = c.box.getBoundingSphere(new THREE.Sphere()); c.x = s.center.x; c.y = s.center.y; c.z = s.center.z; c.r = s.radius; c.blocks = [...c.blocks.values()]; for (const b of c.blocks) { b.m = new Float32Array(b.m); b.c = new Float32Array(b.c); } }
    for (const k of this.kinds) if (k.total) k.lv = k.lods.map((g, v) => {
      const im = new THREE.InstancedMesh(g, k.material, k.total), l = { im, near: [], rest: [], hash: 0, sig: -1, n: 0, nS: 0 };
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (this.color) { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(k.total * 3), 3).setUsage(THREE.DynamicDrawUsage); }
      im.name = k.name; im.count = 1; im.frustumCulled = false; im.matrixAutoUpdate = false; im.receiveShadow = true; im.castShadow = this.shadow > 0;
      const mig = v === 0 && k.lods.length > 2 && this.shadow > 0 && !MOVIL ? k.lods[1] : null; // de la segunda cascada en adelante, lo cercano da la sombra de su modelo medio
      im.onBeforeShadow = (_, __, ___, sc) => { im.count = mig && sc.right > 25 ? 0 : l.nS; }; im.onAfterShadow = () => { im.count = l.n; }; this.root.add(im);
      if (mig) { const o = new THREE.InstancedMesh(mig, k.material, 0); o.instanceMatrix = im.instanceMatrix; o.name = k.name + '.sombra'; o.frustumCulled = false; o.matrixAutoUpdate = false; o.castShadow = true; o.onBeforeShadow = (_, __, ___, sc) => { o.count = sc.right > 25 ? l.nS : 0; }; o.onAfterShadow = () => { o.count = 0; }; this.root.add(o); }
      return l;
    });
  }
  /** Anula las instancias que cumplan test(x, z). Devuelve cuantas. */
  remove(test) { let n = 0; for (const c of this.list) for (const b of c.blocks) for (let i = 0; i < b.n; i++) if (b.m[i * 16 + 15] && test(b.m[i * 16 + 12], b.m[i * 16 + 14])) { b.m.fill(0, i * 16, i * 16 + 12); n++; } if (n) for (const k of this.kinds) for (const l of k.lv) l.sig = -1; return n; }
  update(camera) {
    const cp = camera.position, planes = _f.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).planes, sun = this.sun;
    for (const k of this.kinds) for (const l of k.lv) { l.near.length = l.rest.length = 0; l.hash = 0; }
    for (const c of this.list) {
      const dx = c.x - cp.x, dy = c.y - cp.y, dz = c.z - cp.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) - c.r, sh = d < this.shadow; let vis = true, cast = sh;
      for (let i = 0; i < 6; i++) { const p = planes[i], n = p.normal, a = n.x * c.x + n.y * c.y + n.z * c.z + p.constant; if (a < -c.r) { vis = false; if (!cast || a - 45 * (n.x * sun.x + n.y * sun.y + n.z * sun.z) < -c.r) { cast = false; break; } } }
      if (!vis && !cast) continue;
      for (const b of c.blocks) { const k = b.kind; if (d > k.far) continue; let v = 0; while (v < this.lods.length && d > this.lods[v]) v++; const l = k.lv[Math.min(v, k.lv.length - 1)]; (sh ? l.near : l.rest).push(b); l.hash = (l.hash + Math.imul(b.id * 2 + (sh ? 1 : 0), 2654435761)) | 0; }
    }
    for (const k of this.kinds) for (const l of k.lv) {
      if (l.sig === l.hash) continue; l.sig = l.hash; const M = l.im.instanceMatrix, C = l.im.instanceColor; let o = 0;
      for (const g of [l.near, l.rest]) { for (const b of g) { M.array.set(b.m, o * 16); C?.array.set(b.c, o * 3); o += b.n; } if (g === l.near) l.nS = o; }
      l.n = l.im.count = o; l.im.visible = o > 0; if (o) for (const [a, w] of [[M, 16], [C, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, o * w); a.needsUpdate = true; }
    }
  }
}
