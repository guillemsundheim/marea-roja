// Cubierta de hierba seca junto a la carretera: matas de briznas con geometria real (sin alfa), por celdas que
// solo se dibujan cerca de la camara y encogen con la distancia antes de desaparecer.
import * as THREE from 'three';
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { fbm, rng, smoothstep } from '../../core/noise.js';
import { groundAt, masksAt, ditchAt } from './layout.js';
import { CellField } from './cells.js';

const CELL = 40, FAR = MOVIL ? 70 : 105;

function tuftGeometry(seed, blades, H, spread) {
  const r = rng(seed), pos = [], nor = [], col = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.283, R = Math.sqrt(r()) * spread, x = Math.cos(a) * R, z = Math.sin(a) * R, h = H * (0.45 + 0.75 * r()), lean = 0.15 + r() * 0.55, d = a + (r() - 0.5) * 2.2, dx = Math.cos(d), dz = Math.sin(d), w = 0.007 + r() * 0.008, sx = -dz * w, sz = dx * w, o = pos.length / 3, t = 0.75 + r() * 0.5;
    for (const [v, k] of [[0, 1], [0.55, 0.75]]) { const l = lean * h * v * v, y = h * v * (1 - lean * 0.25 * v); for (const s of [-1, 1]) { pos.push(x + dx * l + sx * s * k, y, z + dz * l + sz * s * k); nor.push(dx * 0.35, 0.9, dz * 0.35); const c = (0.62 + 0.42 * v) * t; col.push(c, c, c * 0.95); } }
    pos.push(x + dx * lean * h, h * (1 - lean * 0.25), z + dz * lean * h); nor.push(dx * 0.35, 0.9, dz * 0.35); col.push(1.12 * t, 1.08 * t, 0.95 * t); idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  const g = new THREE.BufferGeometry(), f = (a) => new THREE.BufferAttribute(new Float32Array(a), 3); g.setAttribute('position', f(pos)); g.setAttribute('normal', f(nor)); g.setAttribute('color', f(col)); g.setIndex(idx); return g;
}

/** Mata para el movil: un triangulo por brizna, menos briznas y mas anchas. Tapa casi lo mismo con la octava parte de triangulos. */
function lightTuft(seed, blades, H, spread) {
  const r = rng(seed), pos = [], nor = [], col = [];
  for (let b = 0; b < blades; b++) {
    const a = (b + r() * 0.8) * (6.283 / blades), R = Math.sqrt(r()) * spread, x = Math.cos(a) * R, z = Math.sin(a) * R, h = H * (0.55 + 0.65 * r()), lean = 0.2 + r() * 0.5, d = a + (r() - 0.5) * 2.2, dx = Math.cos(d), dz = Math.sin(d), w = 0.014 + r() * 0.011, t = 0.75 + r() * 0.5;
    pos.push(x + dz * w, 0, z - dx * w, x - dz * w, 0, z + dx * w, x + dx * lean * h, h * (1 - lean * 0.25), z + dz * lean * h);
    for (let k = 0; k < 3; k++) { nor.push(dx * 0.35, 0.9, dz * 0.35); const c = (k < 2 ? 0.66 : 1.08) * t; col.push(c, c, c * 0.93); }
  }
  const g = new THREE.BufferGeometry(), f = (a) => new THREE.BufferAttribute(new Float32Array(a), 3); g.setAttribute('position', f(pos)); g.setAttribute('normal', f(nor)); g.setAttribute('color', f(col)); return g;
}

/** Siembra (solo bake.mjs): [x, z (2 cm), y (cm), pendiente x, z (1/64), especie * 16 + sequedad] por mata, por celdas. */
export function sowTurf() {
  const r = rng(4242), cells = new Map(), g = {}, m = [0, 0, 0, 0], n = new THREE.Vector3(), Q = Math.round;
  const MT = T.LLOC; for (let i = 0; i < (MT ? 64000 : 190000); i++) {
    const s = r() * T.LENGTH, side = r() < 0.5 ? -1 : 1, off = 1.1 + r() ** 2.1 * 42, p0 = T.sample(s, 0, {}), sw = T.sidewalk(s)[side < 0 ? 0 : 1], lat = side * (p0.hw + sw + off), { x, z } = T.sample(s, lat, {});
    if (off < 3.4 && ditchAt(s) * side > 0) continue; const y = groundAt(x, z, g); if (g.lid && Math.abs(g.p.lat) < 14 || T.terraceAt(x, z, g.p) > 0 || T.apron(x, z, g.p) > 0.3) continue; if (y < 1.6 || g.p.dist < p0.hw + sw + 0.8 || T.inRange(s, T.ZONES.puente, 4) && y < p0.y - 3 && y < 2.5) continue; g.y = y; if (MT && (MT.drecera(x, z)?.d < 0.6 || MT.via(x, z).d < 5 || MT.volat(x, z, g.p) || T.DEF.ciutat && (MT.keep(x, z, 0.2) || T.inRange(g.p.s, T.ZONES.font, 12) || g.p.dist - p0.hw < MT.vora(s, side).pl + 0.7))) continue; // en la ciudad, solo en los jardines, detras de los muros
    const lat0 = g.p.lat, k = g.p; masksAt(x, z, g, m); const clump = fbm(x / 7, z / 7, 3, 505), dens = (m[1] * 0.95 + 0.22 * (T.DEF.ciutat ? MT.camp(x, z) : 1)) * (1 - m[0]) * (1 - 0.72 * m[3]) * smoothstep(-0.42, 0.25, clump) + m[0] * smoothstep(0.18, 0.5, clump) * smoothstep(58, 74, T.coastZ(x) - z) * 0.5;
    if (T.DEF.neu) { // solo asoman puntas secas donde el viento barre la nieve y en las orillas, nunca en lo pisado ni en los muros
      const h = MT.riera(x, z)?.d ?? 99, l = Math.abs(MT.llac(x, z) - 3), v = smoothstep(0.12, 0.42, clump) * smoothstep(0.0, 0.3, fbm(x / 60, z / 60, 3, 506)); if (m[0] > 0.1 || m[3] > 0.1 || MT.murAt(s, side) > 0.6 && off < 7 || MT.pista(x, z)?.d < 3 || MT.llac(x, z) < 0.8 || r() > 0.30 * v + 0.35 * smoothstep(5, 2, h) + 0.16 * smoothstep(2.5, 0.5, l)) continue;
    } else if (r() > dens) continue; const e = 0.8, hx = y - groundAt(x + e, z, g), hz = y - groundAt(x, z + e, g); n.set(hx, e, hz).normalize(); if (n.y < 0.80) continue;
    const kind = r() < 0.48 ? 0 : r() < 0.86 ? 1 : 2, key = `${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`; let c = cells.get(key); if (!c) cells.set(key, (c = []));
    const dry = r() * 0.55 + smoothstep(-0.3, 0.4, fbm(x / 26, z / 26, 2, 91)) * 0.45, sec = MT ? dry * 0.55 : dry; c.push([Q(x * 50), Q(z * 50), Q(y * 100), Q(n.x * 64), Q(n.z * 64), kind * 16 + Q(sec * 15)]);
  }
  return [...cells.values()].flatMap((c) => c.sort((a, b) => a[5] - b[5]).flat());
}

export function createTurf(ctx, root, data) {
  const geos = MOVIL ? [lightTuft(5, 14, 0.34, 0.44), lightTuft(6, 13, 0.24, 0.5), lightTuft(7, 8, 0.58, 0.24)] : [tuftGeometry(5, 26, 0.34, 0.46), tuftGeometry(6, 24, 0.24, 0.52), tuftGeometry(7, 15, 0.58, 0.26)], time = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }); mat.name = 'terrain.hierba'; mat.defines = { ...mat.defines, TRANSLUCENCY: '0.55' };
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', /* glsl */`
      vec3 transformed = position; vec3 org_ = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz; float fade_ = 1.0 - smoothstep(${(FAR * 0.62).toFixed(1)}, ${FAR.toFixed(1)}, distance(org_, cameraPosition));
      float w_ = sin(uT * 1.9 + org_.x * 0.35 + org_.z * 0.22) * 0.5 + sin(uT * 4.3 + org_.x * 1.3) * 0.2; transformed.xz += vec2(-0.16, -0.12) * (w_ + 0.5) * position.y * position.y * 2.0; transformed.y *= fade_; transformed.xz *= 0.4 + 0.6 * fade_;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); // sin volteo: ilumina como el suelo
  };
  mat.customProgramCacheKey = () => 'terrain-hierba';
  const r = rng(4243), M = new THREE.Matrix4(), q = new THREE.Quaternion(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q2 = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), C = new THREE.Color();
  const field = new CellField(root, 'hierba', mat, geos.map((g) => ({ lods: [g], far: FAR })), { size: CELL, color: true });
  for (let i = 0; i < data.length; i += 6) {
    const nx = data[i + 3] / 64, nz = data[i + 4] / 64, dry = (data[i + 5] & 15) / 15, z0 = 0.75 + r() * 0.75; n.set(nx, Math.sqrt(1 - nx * nx - nz * nz), nz);
    M.compose(P.set(data[i] / 50, data[i + 2] / 100 - 0.03, data[i + 1] / 50), q.setFromUnitVectors(up, n).slerp(q2.identity(), 0.4).multiply(q2.setFromAxisAngle(up, r() * 6.283)), Sc.set(z0 * 1.15, z0 * (0.8 + 0.45 * r()), z0 * 1.15));
    field.add(data[i + 5] >> 4, M, 0.9, C.setRGB(0.30 + 0.34 * dry, 0.255 + 0.235 * dry, 0.115 + 0.145 * dry));
  }
  field.build();
  // las rampas de props se conocen al final de la carga: nada de hierba atravesando la madera
  ctx.events?.on('ready', () => {
    const R = ctx.props?.ramps; if (!R?.length) return;
    field.remove((x, z) => R.some((a) => { const dx = x - a.x, dz = z - a.z, s = Math.sin(a.heading), c = Math.cos(a.heading), l = dx * s + dz * c, w = dx * c - dz * s; return Math.abs(l) < a.length / 2 + 0.5 && Math.abs(w) < a.width / 2 + 0.4; }));
  });
  return { count: data.length / 6, field, update(dt) { time.value += dt; }, lateUpdate() { field.update(ctx.camera); } };
}
