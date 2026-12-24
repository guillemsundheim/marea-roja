// Abolladuras reales: empuja vertices hacia dentro, arruga la chapa y recalcula normales solo en la zona afectada.
const topo = new Map(); // datos de topologia compartidos entre instancias del mismo modelo

/** Agrupa vertices con igual posicion y normal (costuras de UV) para que las normales no abran grietas de luz. */
function weld(pos, nor) {
  const n = pos.length / 3, size = 1 << Math.ceil(Math.log2(n * 2 + 2)), table = new Int32Array(size).fill(-1), group = new Uint32Array(n), first = []; let ng = 0;
  const K = 2000, eq = (a, b) => { for (let c = 0; c < 3; c++) if (Math.abs(pos[a * 3 + c] - pos[b * 3 + c]) > 5e-4 || Math.abs(nor[a * 3 + c] - nor[b * 3 + c]) > 0.03) return false; return true; };
  for (let i = 0; i < n; i++) {
    let h = Math.imul(Math.round(pos[i * 3] * K), 73856093) ^ Math.imul(Math.round(pos[i * 3 + 1] * K), 19349663) ^ Math.imul(Math.round(pos[i * 3 + 2] * K), 83492791);
    h = (h ^ (h >>> 15)) & (size - 1);
    while (table[h] >= 0 && !eq(table[h], i)) h = (h + 1) & (size - 1);
    if (table[h] < 0) { table[h] = i; first.push(i); group[i] = ng++; } else group[i] = group[table[h]];
  }
  return { group, ng };
}
/** Listas compactas: para cada grupo, que elementos lo tocan (`of(e, c)` = grupo de la esquina c del elemento e). */
function byGroup(ng, count, corners, of) {
  const start = new Uint32Array(ng + 1); for (let e = 0; e < count; e++) for (let c = 0; c < corners; c++) start[of(e, c) + 1]++;
  for (let i = 0; i < ng; i++) start[i + 1] += start[i];
  const at = start.slice(), list = new Uint32Array(start[ng]); for (let e = 0; e < count; e++) for (let c = 0; c < corners; c++) list[at[of(e, c)]++] = e;
  return { start, list };
}

/** Suma en `out` la normal (sin normalizar) de todas las caras de cada grupo. */
function faceNormals(pos, idx, group, out) {
  const tris = idx ? idx.length / 3 : pos.length / 9;
  for (let t = 0; t < tris; t++) {
    const a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2, ga = group[a], gb = group[b], gc = group[c];
    cross(pos, a, b, c);
    out[ga * 3] += _c[0]; out[ga * 3 + 1] += _c[1]; out[ga * 3 + 2] += _c[2];
    if (gb !== ga) { out[gb * 3] += _c[0]; out[gb * 3 + 1] += _c[1]; out[gb * 3 + 2] += _c[2]; }
    if (gc !== ga && gc !== gb) { out[gc * 3] += _c[0]; out[gc * 3 + 1] += _c[1]; out[gc * 3 + 2] += _c[2]; }
  }
}
const _c = new Float64Array(3);
function cross(pos, a, b, c) {
  const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
  const ux = pos[b * 3] - ax, uy = pos[b * 3 + 1] - ay, uz = pos[b * 3 + 2] - az, vx = pos[c * 3] - ax, vy = pos[c * 3 + 1] - ay, vz = pos[c * 3 + 2] - az;
  _c[0] = uy * vz - uz * vy; _c[1] = uz * vx - ux * vz; _c[2] = ux * vy - uy * vx;
}
const normalize = (a, i) => { const l = 1 / (Math.hypot(a[i], a[i + 1], a[i + 2]) || 1); a[i] *= l; a[i + 1] *= l; a[i + 2] *= l; };

// Cola unica de abolladuras de todos los coches: se trabaja a trozos con un cupo de tiempo por cuadro, y un golpe fuerte
// tarda dos o tres cuadros en verse entero en vez de congelar uno. Al ir de una en una pueden compartir los buferes de `topo`.
const jobs = []; let active = null;
export function runDents(ms = 1.2) {
  if (!active && !jobs.length) return; const end = performance.now() + (jobs.length > 6 ? ms * 1.8 : ms);
  do {
    if (!active) { const j = jobs.shift(); active = { owner: j.owner, work: j.owner.work(j) }; }
    if (active.work.next().done) active = null;
  } while ((active || jobs.length) && performance.now() < end);
}
const CHUNK = 3000; // vertices por trozo

export class Deformer {
  /** reset: funcion del modelo que deja la chapa de fabrica (opcional). */
  constructor(THREE, meshes, id, reset) {
    this.THREE = THREE; this.reset = reset; this.turn = 0; this.inv = new THREE.Matrix4(); this.rel = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.n = new THREE.Vector3();
    this.items = meshes.map((mesh, i) => this.prepare(mesh, `${id}|${i}`));
    this.repairing = 0;
  }
  prepare(mesh, key) {
    const g = mesh.geometry, T = this.THREE;
    const plain = (name, size) => { const a = g.attributes[name]; if (a && (a.isInterleavedBufferAttribute || !(a.array instanceof Float32Array) || a.normalized)) { const f = new Float32Array(a.count * size); for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) f[i * size + c] = a.getComponent(i, c); g.setAttribute(name, new T.BufferAttribute(f, size)); } };
    if (!g.attributes.normal) g.computeVertexNormals();
    plain('position', 3); plain('normal', 3); plain('aDamage', 1);
    const n = g.attributes.position.count;
    if (!g.attributes.aDamage) g.setAttribute('aDamage', new T.BufferAttribute(new Float32Array(n), 1));
    const { position, normal, aDamage } = g.attributes, idx = g.index?.array ?? null;
    position.setUsage(T.DynamicDrawUsage); normal.setUsage(T.DynamicDrawUsage); aDamage.setUsage(T.DynamicDrawUsage);
    key += '|' + n;
    let t = topo.get(key);
    if (!t) {
      t = weld(position.array, normal.array); t.rest = position.array.slice(); t.restN = normal.array.slice(); t.restD = aDamage.array.slice();
      t.verts = byGroup(t.ng, n, 1, (e) => t.group[e]); t.tris = byGroup(t.ng, idx ? idx.length / 3 : n / 3, 3, idx ? (e, c) => t.group[idx[e * 3 + c]] : (e, c) => t.group[e * 3 + c]);
      t.faceN = new Float32Array(t.ng * 3); faceNormals(t.rest, idx, t.group, t.faceN); for (let i = 0; i < t.ng; i++) normalize(t.faceN, i * 3);
      topo.set(key, t);
    }
    return { mesh, t, idx, dirty: false, goal: null };
  }

  /**
   * Abolla con un golpe en `point` y direccion `dir` (hacia dentro), ambos en ejes del coche.
   * depth: profundidad (m); radius: radio (m); skip(mesh) descarta piezas sueltas.
   */
  dent(root, point, dir, depth, radius, maxDepth = 0.4) { if (depth >= 0.006 && jobs.length < 24) jobs.push({ owner: this, root, point, dir, depth, radius, maxDepth }); }
  /** Olvida lo pendiente (reparacion o baja del coche). */
  cancel() { for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].owner === this) jobs.splice(i, 1); if (active?.owner === this) active = null; }

  * work({ root, point, dir, depth, radius, maxDepth }) {
    root.updateMatrixWorld(true); this.inv.copy(root.matrixWorld).invert(); this.cancelRepair(); const near = [];
    for (const it of this.items) {
      if (it.off) continue;
      const bs = it.mesh.geometry.boundingSphere ?? (it.mesh.geometry.computeBoundingSphere(), it.mesh.geometry.boundingSphere);
      this.rel.multiplyMatrices(this.inv, it.mesh.matrixWorld).invert();
      const p = this.p.copy(point).applyMatrix4(this.rel), d = this.n.copy(dir).transformDirection(this.rel);
      if (p.distanceTo(bs.center) <= bs.radius + radius * 1.1 + depth) near.push([it, p.clone(), d.clone()]);
    }
    for (const [it, p, d] of near) if (!it.off) yield* this.dentMesh(it, p, d, depth, radius, maxDepth);
  }

  * dentMesh(it, p, d, depth, R, maxDepth) {
    const { t } = it, at = it.mesh.geometry.attributes, pos = at.position.array, nor = at.normal.array, dam = at.aDamage.array, rest = t.rest, group = t.group, n = pos.length / 3;
    const reach = R + depth, R2 = R * R, lambda = depth * 1.35 + 0.14; const flags = t.flags ??= new Uint8Array(t.ng), hit = t.hit ??= new Uint32Array(t.ng); let nh = 0; flags.fill(0);
    for (let i = 0; i < n; i++) {
      if (i && i % CHUNK === 0) yield;
      const k = i * 3, rx = pos[k] - p.x, ry = pos[k + 1] - p.y, rz = pos[k + 2] - p.z;
      const s = rx * d.x + ry * d.y + rz * d.z; if (s > reach * 1.4 || s < -reach) continue;
      const lx = rx - d.x * s, ly = ry - d.y * s, lz = rz - d.z * s, l2 = lx * lx + ly * ly + lz * lz;
      const X = rest[k], Y = rest[k + 1], Z = rest[k + 2];
      // borde irregular (onda larga) y pliegues en acordeon a lo largo del golpe: la chapa no cede como la goma
      const w1 = Math.sin(X * 6.3 + Math.sin(Z * 4.1 + Y * 3.7) * 1.7), r2 = R2 * (1 + 0.2 * w1);
      if (l2 > r2) continue;
      const f = 1 - l2 / r2, fall = f * f * (3 - 2 * f), along = X * d.x + Y * d.y + Z * d.z, phase = along * 21 + w1 * 1.3 + Math.sin(X * 9 + Y * 7) * 0.9;
      const fold = Math.sin(phase), ridge = 1 - 2 * Math.abs(Math.sin(phase * 0.5)); // cresta viva
      const m = depth * fall * (s < 0 ? 1 - s * 0.6 / (depth + 0.1) : Math.exp(-s / lambda)) * (1 + 0.16 * w1);
      if (m < 0.0015) continue;
      // los pliegues levantan la chapa hacia fuera del eje del coche y algo hacia arriba
      const amp = m * 0.2 * (0.6 * ridge + 0.4 * fold) * (1 - 0.45 * dam[i]), out = Math.hypot(X, Y - 0.55) + 0.25;
      let nx = pos[k] + d.x * m + (X / out) * amp, ny = pos[k + 1] + d.y * m + ((Y - 0.55) / out) * amp + Math.max(0, amp) * 0.5, nz = pos[k + 2] + d.z * m;
      const ox = nx - X, oy = ny - Y, oz = nz - Z, ol = Math.hypot(ox, oy, oz);
      if (ol > maxDepth) { const q = maxDepth / ol; nx = X + ox * q; ny = Y + oy * q; nz = Z + oz * q; }
      pos[k] = nx; pos[k + 1] = ny; pos[k + 2] = nz;
      dam[i] = Math.min(1, dam[i] + m * 2.6 * fall);
      const g = group[i]; if (!flags[g]) { flags[g] = 1; hit[nh++] = g; it.dirty = true; }
    }
    if (!nh) return; yield;
    // normales: normal original + (caras nuevas - caras originales); respeta suavizados y aristas del modelo. Solo se visitan las caras tocadas
    const { verts, tris } = t, idx = it.idx, faceN = t.faceN, acc = [0, 0, 0], used = []; let work = 0;
    for (let j = 0; j < nh; j++) {
      const g = hit[j], q = g * 3; acc[0] = acc[1] = acc[2] = 0;
      for (let e = tris.start[g]; e < tris.start[g + 1]; e++) {
        const f = tris.list[e]; if (e > tris.start[g] && tris.list[e - 1] === f) continue; // cara con dos esquinas en el grupo
        if (idx) cross(pos, idx[f * 3], idx[f * 3 + 1], idx[f * 3 + 2]); else cross(pos, f * 3, f * 3 + 1, f * 3 + 2);
        acc[0] += _c[0]; acc[1] += _c[1]; acc[2] += _c[2];
      }
      normalize(acc, 0);
      for (let e = verts.start[g]; e < verts.start[g + 1]; e++) {
        const i = verts.list[e], k = i * 3; used.push(i);
        nor[k] = t.restN[k] + (acc[0] - faceN[q]) * 1.15; nor[k + 1] = t.restN[k + 1] + (acc[1] - faceN[q + 1]) * 1.15; nor[k + 2] = t.restN[k + 2] + (acc[2] - faceN[q + 2]) * 1.15; normalize(nor, k);
      }
      if ((work += tris.start[g + 1] - tris.start[g]) > CHUNK / 2) { work = 0; yield; }
    }
    yield;
    // sube solo los tramos tocados; los que estan cerca van juntos
    const mark = t.mark ??= new Uint8Array(n); mark.fill(0); for (const i of used) mark[i] = 1; const runs = [], join = Math.max(256, n >> 4);
    for (let i = 0, last = -1e9; i < n; i++) if (mark[i]) { if (i - last > join) runs.push([i, i]); else runs[runs.length - 1][1] = i; last = i; }
    for (const [a, z] of [[at.position, 3], [at.normal, 3], [at.aDamage, 1]]) { for (const [lo, hi] of runs) a.addUpdateRange(lo * z, (hi - lo + 1) * z); a.needsUpdate = true; }
  }

  cancelRepair() { this.repairing = 0; }
  /** Vuelve a la forma original (f = 1) o se acerca a ella, con animacion corta. */
  startRepair(f) {
    for (const it of this.items) if (it.dirty) {
      const at = it.mesh.geometry.attributes, blend = (cur, rest) => { const o = new Float32Array(cur.length); for (let i = 0; i < o.length; i++) o[i] = cur[i] + (rest[i] - cur[i]) * f; return o; };
      it.goal = f >= 0.999 ? [it.t.rest, it.t.restN, it.t.restD] : [blend(at.position.array, it.t.rest), blend(at.normal.array, it.t.restN), blend(at.aDamage.array, it.t.restD)];
    }
    this.full = f >= 0.999; this.repairing = 0.55; for (const it of this.items) it.wait = 0;
  }
  update(dt) {
    if (this.repairing <= 0) return;
    this.repairing -= dt; const items = this.items, n = items.length;
    if (this.repairing <= 0) {
      for (const it of items) if (it.goal) { attrs(it).forEach((a, j) => { a.array.set(it.goal[j]); a.clearUpdateRanges(); a.needsUpdate = true; }); it.goal = null; if (this.full) it.dirty = false; }
      if (this.full) this.reset?.(); return;
    }
    // por turnos y con cupo: la primera reparacion, aun sin compilar, llegaba a costar 13 ms
    for (const it of items) it.wait += dt; const limit = performance.now() + 1.5;
    for (let i = 0; i < n && performance.now() < limit; i++) {
      const it = items[this.turn = (this.turn + 1) % n]; if (!it.goal) continue;
      const k = 1 - Math.exp(-it.wait * 9); it.wait = 0; attrs(it).forEach((a, j) => { approach(a.array, it.goal[j], k); a.clearUpdateRanges(); a.needsUpdate = true; });
    }
  }
}
const attrs = (it) => { const at = it.mesh.geometry.attributes; return [at.position, at.normal, at.aDamage]; };
function approach(a, goal, k) { for (let i = 0; i < a.length; i++) a[i] += (goal[i] - a[i]) * k; }
