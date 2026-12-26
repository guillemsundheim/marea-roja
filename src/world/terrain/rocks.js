// Rocas instanciadas: rompen el perfil de acantilados, taludes y orilla rocosa.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { GROUPS } from '../../core/groups.js';
import { fbm, rng, smoothstep } from '../../core/noise.js';
import { GUIDE, PORTAL_A, groundAt, tunnelDepth } from './layout.js';
import { CellField } from './cells.js';

/** Bloque anguloso: esfera recortada por planos al azar, estratificada y con rugosidad. */
function rockGeometry(seed, detail) {
  const r = rng(seed), g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'), 1e-4), p = g.attributes.position, v = new THREE.Vector3(), n = new THREE.Vector3(), planes = [];
  for (let i = 0; i < 13; i++) planes.push([new THREE.Vector3(r() * 2 - 1, (r() * 2 - 1) * 0.8, r() * 2 - 1).normalize(), 0.52 + r() * 0.34]);
  planes.push([new THREE.Vector3(0.1, 1, 0.05).normalize(), 0.5 + r() * 0.25]);
  const sx = 0.85 + r() * 0.5, sy = 0.6 + r() * 0.35, sz = 0.85 + r() * 0.4;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).multiplyScalar(1.15); for (let k = 0; k < 2; k++) for (const [q, d] of planes) { const e = v.dot(q) - d; if (e > 0) v.addScaledVector(q, -e * 0.94); }
    n.copy(v).normalize(); const st = Math.sin(v.y * 15 + 3 * fbm(v.x * 1.5 + seed, v.z * 1.5, 2, 5)) * 0.022, f = fbm(v.x * 2.2 + seed, v.z * 2.2 + v.y * 2.9, 3, 7) * 0.07; v.addScaledVector(n, f + st); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
  }
  g.computeVertexNormals(); return g;
}

const LOD = [2, 7];
/** Siembra (solo bake.mjs): [forma, x, y, z (cm), cuaternion x4 (1/2000), escala x3 (cm), choca] por roca. */
export function sowRocks() {
  const r = rng(777), g = {}, out = [], q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), pos = new THREE.Vector3(), scl = new THREE.Vector3(); let count = 0;
  const vola = (x, z, size) => { const y = groundAt(x, z, g), e = size * 1.1; let lo = 0; for (const [a, b] of [[e, 0], [-e, 0], [0, e], [0, -e]]) lo = Math.max(lo, y - groundAt(x + a, z + b, g)); return lo > size * 1.25; }; // medio bloque al aire en el canto de un desmonte
  const canto = (x, z, size) => { const y = groundAt(x, z, g), e = size; for (const [a, b] of [[e, 0], [0, e], [e * 0.7, e * 0.7], [e * 0.7, -e * 0.7]]) if (2 * y - groundAt(x + a, z + b, g) - groundAt(x - a, z - b, g) > size * 0.55) return true; return false; }; // asomada al borde: cae por un lado y no sube por el otro
  const put = (x, z, size, collide) => {
    if (T.LLOC && vola(x, z, size)) return; const y = groundAt(x, z, g), e = 1.2, hx = groundAt(x - e, z, g) - groundAt(x + e, z, g), hz = groundAt(x, z - e, g) - groundAt(x, z + e, g); nrm.set(hx, 2 * e, hz).normalize();
    q.setFromUnitVectors(up, nrm); q.slerp(q2.identity(), 0.45); q.multiply(q2.setFromAxisAngle(up, r() * 6.283)); scl.set(size * (0.8 + r() * 0.5), size * (0.7 + r() * 0.6), size * (0.8 + r() * 0.5)); pos.set(x, y - size * 0.18, z).addScaledVector(nrm, -size * 0.12);
    const k = size > 1.15 ? Math.floor(r() * 4) : 4 + Math.floor(r() * 3), Q = Math.round; if (!(T.LLOC && canto(x, z, size))) out.push(k, Q(pos.x * 100), Q(pos.y * 100), Q(pos.z * 100), Q(q.x * 2000), Q(q.y * 2000), Q(q.z * 2000), Q(q.w * 2000), Q(scl.x * 100), Q(scl.y * 100), Q(scl.z * 100), collide && size > 0.55 ? 1 : 0); count++;
  };
  const p = {}, slope = (x, z) => { const e = 1.5, a = groundAt(x - e, z, g) - groundAt(x + e, z, g), b = groundAt(x, z - e, g) - groundAt(x, z + e, g); return Math.hypot(a, b) / (2 * e); };
  const free = (x, z) => { T.project(x, z, p); if (T.apron(x, z, p) > 0) return false; if (T.LLOC && T.detailAt(x, z)) return false; const a = Math.abs(p.lat), sw = T.sidewalk(p.s)[p.lat < 0 ? 0 : 1]; if (p.dist < p.hw + Math.max(4.2, sw + 1.5)) return false; if (T.inRange(p.s, T.ZONES.tunel, 12) && a < 16 && tunnelDepth(p.s) < 6) return false; if (p.lat > 0 && a < p.hw + 9 && p.s > GUIDE.a - 3 && p.s < PORTAL_A) return false; if (T.inRange(p.s, T.ZONES.puente, 3) && a < p.hw + 6) return T.heightAt(x, z) < -2; return true; };
  // taludes y acantilados cerca de la pista
  const max = T.LLOC ? 620 : 1500; for (let i = 0; i < 26000 && count < max; i++) {
    const s = r() * T.LENGTH, side = r() < 0.5 ? -1 : 1, lat = side * (10 + r() ** 1.4 * 75), q0 = T.sample(s, lat, {}), { x, z } = q0; if (!free(x, z)) continue;
    const cape = T.MAR ? smoothstep(545, 610, x) + smoothstep(-605, -665, x) : 0, sl = slope(x, z); if (r() > (sl - 0.42) * 0.9 + cape * 0.10 - 0.02 || T.LLOC && sl > 1.25) continue; // en los cortados de Montserrat, ninguna colgada
    if (T.coastZ(x) - z < 60 && cape < 0.3) continue; const y = T.heightAt(x, z); if (y < -7) continue;
    put(x, z, (0.35 + 2.6 * r() ** 3.2) * (1 + cape * 0.45), p.dist < 38);
  }
  if (!T.MAR) return out;
  // orilla rocosa del cabo, islotes y escollera
  for (let i = 0; i < 9000 && count < 2100; i++) {
    const x = r() < 0.86 ? 530 + r() * 330 : -820 + r() * 170, d = (r() - 0.62) * 34, z = T.coastZ(x) - d; if (!free(x, z)) continue; const y = T.heightAt(x, z); if (y < -8 || y > 7) continue; if (r() > 0.55) continue; put(x, z, 0.5 + 3.4 * r() ** 2.6, p.dist < 45);
  }
  // la Punta: bloques dorados al pie de los muros y rompiente, y los espigones de escollera
  const suelta = (x, z, d) => x < 250 && z < 69 && d < -1; // playa por donde pasa un coche: ahi no se dejan bloques sin choque
  const built = (x, z) => T.terraceAt(x, z, T.project(x, z, p)) > 0 || (x > 228 && x < 263 && z > 44 && z < 55.5);
  for (let i = 0, n = 0; i < 9000 && n < 560; i++) { const x = 232 + r() * 134, z = 18 + r() * 66, d = T.puntaRock(x, z); if (d < -9 || d > 13 || built(x, z) || (x < 263 && z < 61) || suelta(x, z, d) || !free(x, z)) continue; const y = T.heightAt(x, z); if (y < -5.5) continue; put(x, z, (0.5 + 2.3 * r() ** 2) * (y < 1.5 ? 1.15 : 0.9), false); n++; }
  // la punta de poniente, al pie de la escalinata: bloques apretados contra el muro. El choque es una caja lisa (props/sitges.js): entre cascos redondos se encajan los coches
  for (let x = 238.6; x < 262.5; x += 2.1) for (let z = 56.1; z < 64; z += 2.3) put(x + r() * 0.7, z + r() * 0.5, 1.25 + r() * 0.55, false);
  for (let i = 0, n = 0; i < 900 && n < 60; i++) { const x = 238 + r() * 26, z = 64 + r() * 14, d = T.puntaRock(x, z); if (d < -7 || built(x, z) || suelta(x, z, d)) continue; put(x, z, 1.1 + 1.9 * r() * (d < 4 ? 1 : 0.6), false); n++; }
  for (const [gx, len] of T.GROYNES) for (let d = -4; d < len + 3; d += 0.62) { const c = T.coastZ(gx), w = d < 0 ? 1.6 : 3.4; put(gx + (r() * 2 - 1) * w, c + d, 0.75 + r() * 0.95, d < 12); if (r() < 0.6) put(gx + (r() * 2 - 1) * 1.3, c + d, 0.8 + r() * 0.8, false); }
  return out;
}

export function createRocks(ctx, root, material, phys, data) {
  const big = [11, 12, 13, 14].map((s) => [rockGeometry(s, LOD[1]), rockGeometry(s, LOD[0])]), small = [21, 22, 23].map((s) => [rockGeometry(s, 3)]), geos = [...big, ...small], R = ctx.RAPIER; // mismas semillas: misma silueta de lejos
  const hulls = geos.map(([geo]) => { const a = geo.attributes.position, o = []; for (let i = 0; i < a.count; i += Math.max(1, Math.floor(a.count / 42))) o.push(a.getX(i), a.getY(i), a.getZ(i)); return o; });
  // en el movil se dibujan con menos caras; los cascos de colision de arriba salen de las de siempre
  const drawn = MOVIL ? [...[11, 12, 13, 14].map((s) => [rockGeometry(s, 4), rockGeometry(s, 1)]), ...[21, 22, 23].map((s) => [rockGeometry(s, 2), rockGeometry(s, 1)])] : geos;
  const field = new CellField(root, 'rocas', material, drawn.map((lods, k) => ({ lods, far: k < 4 ? (MOVIL ? 900 : 1400) : MOVIL ? 160 : 420 })), { size: 40, lod: MOVIL ? 14 : 35, shadow: MOVIL ? 25 : 110 }); field.sun.copy(ctx.sunDir);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  for (let i = 0; i < data.length; i += 12) {
    const k = data[i]; pos.set(data[i + 1], data[i + 2], data[i + 3]).multiplyScalar(0.01); q.set(data[i + 4], data[i + 5], data[i + 6], data[i + 7]).normalize(); scl.set(data[i + 8], data[i + 9], data[i + 10]).multiplyScalar(0.01);
    field.add(k, m4.compose(pos, q, scl), Math.max(scl.x, scl.y, scl.z) * 1.35);
    if (data[i + 11]) { const h = hulls[k], pts = new Float32Array(h.length); for (let j = 0; j < h.length; j += 3) { pts[j] = h[j] * scl.x; pts[j + 1] = h[j + 1] * scl.y; pts[j + 2] = h[j + 2] * scl.z; } const d = R.ColliderDesc.convexHull(pts); if (d) phys.add(d.setTranslation(pos.x, pos.y, pos.z).setRotation(q), GROUPS.world, { kind: 'wall' }, 0.5, 0.05); }
  }
  field.build();
  return { count: data.length / 12, field, lateUpdate() { field.update(ctx.camera); } };
}
