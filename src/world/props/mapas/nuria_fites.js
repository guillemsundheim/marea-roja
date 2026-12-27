// Lo que corre por railes y lo que cuelga de un cable: cremallera con su via y sus pasos a nivel, estacion, telecabina y telesilla.
// Solares, eje de la via, pasos y cables salen de LLOC (core/mapas/nuria.js); el tren y su horario, de props/tren.js.
import * as THREE from 'three';
import { MOVIL } from '../../../core/device.js';
import { RANGE } from '../instancer.js';
import { SPEC } from '../destruct.js';
import { LAYER as C } from '../assets.js';
import { Landmarks } from '../landmarks.js';
import { trenNuria } from '../tren.js';
import { clamp } from '../../../core/noise.js';

Object.assign(RANGE, {
  nu_tren: [70, 1500, 170], nu_via: [34, 420, 0], nu_via_pas: [40, 300, 0], nu_via_pal: [50, 700, 70], nu_via_topall: [50, 400, 60], nu_pas: [60, 700, 80], nu_pas_llum: [60, 700, 0], nu_barrera: [60, 600, 80], ne_avis: [40, 420, 60], ne_stop: [60, 170, 0], ne_cua: [24, 260, 40],
  nu_estacio: [120, 3000, 240], nu_passarela: [90, 1500, 200], nu_tele_baix: [120, 3000, 240], nu_tele_dalt: [150, 3000, 240], nu_tele_torre: [90, 3000, 220], nu_peu: [50, 1200, 70], nu_cabina: [60, 1600, 200],
  nu_cadira: [40, 900, 120], nu_cadira_dos: [40, 900, 120], nu_cadira_ple: [40, 900, 120], nu_cadira_torre: [70, 2000, 200], nu_cadira_baix: [80, 1600, 160], nu_cadira_dalt: [80, 1600, 160],
});
Object.assign(SPEC, {
  nu_pas: { r: 0.4, b: [0.3, 2.1, 0.3], m: 140, up: 0.6, min: 3.5, solid: true, spin: 0.5, mat: 'farola' }, nu_barrera: { r: 0.3, b: [0.09, 3.2, 0.05], m: 22, up: 2.4, mat: 'madera' }, ne_avis: { r: 0.22, b: [0.4, 1.6, 0.06], m: 16, up: 2 },
  ne_cua: { r: 0.9, b: [1.3, 0.55, 0.08], m: 8, up: 3 },
});

const NEGRE = [0.05, 0.052, 0.055];
/** Matriz con +Z local hacia (fx, fy, fz) y la X horizontal. */
function marc(m, x, y, z, fx, fy, fz) {
  const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; const h = Math.hypot(fx, fz) || 1, rx = fz / h, rz = -fx / h;
  m[0] = rx; m[1] = 0; m[2] = rz; m[3] = 0; m[4] = fy * rz; m[5] = fz * rx - fx * rz; m[6] = -fy * rx; m[7] = 0; m[8] = fx; m[9] = fy; m[10] = fz; m[11] = 0; m[12] = x; m[13] = y; m[14] = z; m[15] = 1;
  return m;
}
/** Edificio grande con cajas de choque lisas [x, y, z, hx, hy, hz] en su marco: sin obstaculo para la IA, que no pasa por ahi. */
function gran(k, name, x, y, z, ry, cajas = []) {
  k.field.add(name, x, y, z, { ry, cell: name }); const c = Math.cos(ry), s = Math.sin(ry), R = k.ctx.RAPIER;
  for (const [a, b, d, hx, hy, hz] of cajas) { const px = x + a * c + d * s, pz = z - a * s + d * c; if (R) k.solids._add(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(px, y + b, pz).setRotation(k.solids._rot(ry)), 'static', { name }); for (let u = -hx; u <= hx; u += 4) for (let v = -hz; v <= hz; v += 4) k.take(x + (a + u) * c + (d + v) * s, z - (a + u) * s + (d + v) * c, 3.4); }
}
/** Pieza plana (semiancho a, semilargo b) sobre la calzada: se inclina con ella y sube hasta librar su punto mas alto. */
function recolza(k, x, z, ry, a, b) {
  const c = Math.cos(ry), s = Math.sin(ry), P = []; for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) { const dx = u * a * c + v * b * s, dz = -u * a * s + v * b * c; P.push([dx, dz, k.surf(x + dx, z + dz)]); }
  let xx = 0, xz = 0, zz = 0, xh = 0, zh = 0, h0 = 0; for (const [u, v, h] of P) { xx += u * u; xz += u * v; zz += v * v; xh += u * h; zh += v * h; h0 += h / 25; } const D = xx * zz - xz * xz, gx = (xh * zz - zh * xz) / D, gz = (zh * xx - xh * xz) / D; let y = h0; for (const [u, v, h] of P) y = Math.max(y, h - u * gx - v * gz);
  return { y: y + 0.02, cae: [gx, gz] };
}
/** Columna de choque redonda, con holgura para que la IA la rodee si cae cerca de la calzada. */
function columna(k, x, y, z, r, h, name) { const R = k.ctx.RAPIER; if (R) k.solids._add(R.ColliderDesc.cylinder(h / 2, r).setTranslation(x, y + h / 2, z), 'static', { name }); k.take(x, z, r + 2); }

export function fites(k, ctx) {
  const tren = trenNuria(ctx); if (!k.field.assets.models.nu_via) return tren; // sin modelos (glb a medio hacer) el tren sigue corriendo
  const L = k.T.LLOC; via(k, L, tren); vagons(k, ctx, tren); passos(k, ctx, L, tren); estacio(k, L); telecabina(k, L); telesilla(k, L);
  return tren;
}

// ---------------------------------------------------------------- via
function via(k, L, tren) {
  const FI = L.viaBoca + 7, put = (kind, l, lat, o = {}) => { const p = L.viaAt(l), a = L.viaAt(l - 1), b = L.viaAt(l + 1); return k.field.add(kind, p.x + p.tz * lat, p.y + (o.dy ?? 0), p.z - p.tx * lat, { ry: Math.atan2(p.tx, p.tz) + (o.gir ?? 0), rx: o.pla ? 0 : -Math.atan2(b.y - a.y, 2) * Math.cos(o.gir ?? 0), ...o }); };
  // modulos entre pasos: cada tramo se reparte entero, sin juntas
  const talls = [-3, ...tren.passos.flatMap((p) => [p.d - p.calle - 0.9, p.d + p.calle + 0.9]), FI];
  for (let i = 0; i < talls.length; i++) {
    const [a, b] = [talls[i], talls[i + 1]]; if (b == null) break; const pas = i % 2 === 1, base = pas ? 2 : 4, n = Math.round((b - a) / base), q = (b - a) / n;
    if (pas) { tauler(k, L, a, q, n); continue; }
    for (let j = 0; j < n; j++) put('nu_via', a + (j + 0.5) * q, 0, { s: [1, 1, (q / base) * 1.012] });
  }
  put('nu_via_topall', -2.2, 0, { pla: true });
  for (let l = 0; l < FI; l += 5) { const p = L.viaAt(l); k.take(p.x, p.z, 3.4); }
  // postes del lado de la montana; la catenaria sigue el eje mas que la cuerda, que en la curva se saldria de la via
  const lluny = (l) => tren.passos.every((p) => Math.abs(l - p.d) > p.calle + 5), pals = [2]; while (pals.at(-1) < FI - 14) { const u = pals.at(-1); let l = u + clamp(0.9 / Math.sqrt(Math.abs(L.viaAt(u + 14).k) / 4 + 1e-6) * 1.6, 15, 31); while (!lluny(l)) l += 1; pals.push(l); }
  pals.forEach((l) => { put('nu_via_pal', l, 0, { gir: Math.PI, pla: true }); const p = L.viaAt(l); k.take(p.x + p.tz * 2.9, p.z - p.tx * 2.9, 1.2); });
  const cob = [0.09, 0.075, 0.062], r = MOVIL ? 0.03 : 0.02;
  for (let i = 1; i < pals.length; i++) {
    const [a, b] = [pals[i - 1], pals[i]], n = Math.max(2, Math.round((b - a) / 5)), A = L.viaAt(a), B = L.viaAt(b); let pc = null, ps = null;
    for (let j = 0; j <= n; j++) {
      const t = j / n, p = L.viaAt(a + (b - a) * t), cx = A.x + (B.x - A.x) * t, cz = A.z + (B.z - A.z) * t, w = 0.4, x = p.x + (cx - p.x) * w, z = p.z + (cz - p.z) * w, y = p.y, s = 4 * t * (1 - t), c = [x, y + 5.33, z], q = [x, y + 6.28 - 0.55 * s, z];
      if (pc) { k.deco.cable(pc, c, 0, r, C.matte, cob, 1); k.deco.cable(ps, q, 0, r, C.matte, cob, 1); } if (!MOVIL && j && j < n) k.deco.cable(c, q, 0, 0.012, C.matte, cob, 1); pc = c; ps = q;
    }
  }
}

/** Tablero de un paso: los modulos comparten la cota de cada junta y el mismo peralte, asi no quedan escalones ni asoma la nieve entre ellos. */
function tauler(k, L, a, q, n) {
  const J = []; let pe = 0, m = 0;
  for (let i = 0; i <= n; i++) { const p = L.viaAt(a + i * q), P = []; for (const v of [-0.5, -0.25, 0, 0.25, 0.5]) for (const u of [-1.6, -0.8, 0, 0.8, 1.6]) { const h = k.surf(p.x + p.tz * u + p.tx * v * q, p.z - p.tx * u + p.tz * v * q); P.push([u, h]); if (i && i < n) { pe += u * h; m += u * u; } } J.push([p, P]); }
  pe /= m || 1; const Y = J.map(([p, P], i) => { const y = Math.max(...P.map(([u, h]) => h - u * pe)) + 0.015; return i && i < n ? y : Math.max(y, p.y - 0.01); });
  for (let j = 0; j < n; j++) { const p = L.viaAt(a + (j + 0.5) * q), ry = Math.atan2(p.tx, p.tz), c = Math.cos(ry), s = Math.sin(ry), b = (Y[j + 1] - Y[j]) / q; k.field.add('nu_via_pas', p.x, (Y[j] + Y[j + 1]) / 2, p.z, { ry, s: [1, 1, (q / 2) * 1.012], cae: [pe * c + b * s, b * c - pe * s] }); }
}

// ---------------------------------------------------------------- tren
function vagons(k, ctx, tren) {
  const q = new THREE.Quaternion(), M = new THREE.Matrix4(), gir = new THREE.Quaternion(0, 1, 0, 0), un = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), v = new THREE.Vector3(), u = new THREE.Vector3(); let deu = 0, ta = 0;
  tren.vagons.forEach((w, i) => Landmarks.actual?.mou('nu_tren', (t, m) => {
    q.copy(w.quaternion); if (i) q.multiply(gir); M.compose(w.position, q, un); m.set(M.elements); // el de detras, con el morro hacia el otro lado
    // el morro que va delante aparta la nieve de la via a los dos lados
    if ((tren.vel > 0) !== (i === 0) || Math.abs(tren.vel) < 1.5 || !ctx.fx || w.position.distanceToSquared(ctx.camera.position) > 8100) return;
    deu = Math.min(3, deu + Math.min(0.1, Math.max(0, t - ta)) * Math.abs(tren.vel) * 2.8); ta = t; u.set(0, 0, 1).applyQuaternion(q);
    while (deu >= 1) { deu--; for (const s of [-1, 1]) { const f = 6.1 - Math.random() * 0.9, lat = s * (0.5 + Math.random() * 0.8); p.set(w.position.x + u.x * f + u.z * lat, w.position.y + 0.1 + Math.random() * 0.25, w.position.z + u.z * f - u.x * lat); const a = Math.abs(tren.vel) * 0.42, b = s * (1.6 + Math.random() * 2); v.set(u.x * a + u.z * b, 1.1 + Math.random(), u.z * a - u.x * b); ctx.fx.emit('dust', p, { velocity: v, count: 1, power: 0.7, color: [0.86, 0.9, 0.96] }); } }
  }));
}

// ---------------------------------------------------------------- pasos a nivel
function passos(k, ctx, L, tren) {
  const T = k.T, estat = [], cel = (t, i) => (Math.floor(t * 2.3) + i) % 2 === 0;
  const pla = (kind, s, lat, ry) => { const p = T.sample(T.wrapS(s), lat, {}), { y, cae } = recolza(k, p.x, p.z, ry, 1.75, 2.8); k.field.add(kind, p.x, y, p.z, { ry, cae }); };
  tren.passos.forEach((p) => {
    const c = T.sample(p.s, 0, {}), hw = c.hw;
    for (const e of [1, -1]) { // e = 1: los que corren la carrera, por la derecha; -1: los que vendrian de cara
      const lat = e * (hw + 1.05), quan = (l) => p.s + p.sesgo * l, s = e > 0 ? Math.min(quan(0), quan(lat)) - 4.7 : Math.max(quan(0), quan(lat)) + 4.7, q = T.sample(T.wrapS(s), lat, {}), ry = q.heading + (e > 0 ? Math.PI : 0), y = k.surf(q.x, q.z);
      const h = k.put('nu_pas', q.x, q.z, { ry, y, rad: 1.4 }), d = k.destruct.all.at(-1), cx = Math.cos(ry), sx = Math.sin(ry), st = { p, x: q.x, y: y + 1.0, z: q.z, ang: 0, rota: false, d: h ? d : null, fx: sx, fz: cx, bx: -q.rx * e, bz: -q.rz * e, M: new THREE.Matrix4() }; estat.push(st);
      for (let u = -4; u <= 36; u += 4) { const v = T.sample(T.wrapS(s - e * u), e * (hw + 3.6), {}); k.take(v.x, v.z, 3.2); } // sin abetos delante: las luces se tienen que ver llegar
      for (const i of [0, 1]) Landmarks.actual?.mou('nu_pas_llum', (t, m) => { // dos focos alternos; de lejos crecen para que se lean a 100 m
        if (!(p.tIn < 6 && p.tOut > 0) || !cel(t, i) || st.d?.alive === false) return false; const a = i ? 0.44 : -0.44, x = st.x + cx * a + sx * 0.16, yy = y + 2.62, z = st.z - sx * a + cx * 0.16, g = clamp(Math.hypot(x - ctx.camera.position.x, z - ctx.camera.position.z) / 45, 1, 2);
        m.fill(0); m[0] = cx * g; m[2] = -sx * g; m[5] = g; m[8] = sx; m[10] = cx; m[12] = x; m[13] = yy; m[14] = z; m[15] = 1; });
      Landmarks.actual?.mou('nu_barrera', (t, m) => { if (st.rota || st.d?.alive === false) return false; m.set(st.M.elements); const g = clamp(Math.hypot(st.x - ctx.camera.position.x, st.z - ctx.camera.position.z) / 30, 1, 2.5); for (const i of [0, 1, 2, 8, 9, 10]) m[i] *= g; }); // de lejos engorda: que se vea bajado
      pla('ne_stop', s - e * 4.4, e * hw * 0.5, ry); if (e > 0) k.at('ne_avis', s - 60, hw + 1.5, { ry: T.sample(T.wrapS(s - 60), 0, {}).heading + Math.PI, rad: 0.8 });
    }
  });
  // brazos: bajan a 4 s del tren y suben cuando ha pasado. Son decorado: el coche que cruza con ellos bajados se los lleva
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), Q = new THREE.Quaternion(), O = new THREE.Vector3(), V = new THREE.Vector3(), un = new THREE.Vector3(1, 1, 1); let ta = 0;
  Landmarks.actual?.mou('nu_barrera', (t) => {
    const dt = clamp(t - ta, 0, 0.1); ta = t;
    for (const st of estat) {
      const baixa = st.p.tIn < 4 && st.p.tOut > 0; st.ang = clamp(st.ang + (baixa ? 1 : -1) * dt * 0.95, 0, 1.55); const a = st.ang * st.ang * (3 - 2 * st.ang / 1.55) / 1.55, sn = Math.sin(a), cs = Math.cos(a);
      Y.set(st.bx * sn, cs, st.bz * sn); Z.set(st.fx, 0, st.fz); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); st.M.makeBasis(X, Y, Z); st.M.setPosition(st.x - st.fx * 0.42, st.y, st.z - st.fz * 0.42);
      if (st.rota || a < 0.9 || st.d?.alive === false) continue;
      for (const c of ctx.vehicles?.list ?? []) if (c.speedAbs > 2 && !c.ghost && toca(c, st, sn)) { trenca(st, c); break; }
    }
    return false;
  });
  /** El brazo (6,4 m desde el poste) contra la caja del coche, en planta. */
  function toca(c, st, sn) {
    const dx = st.x - c.position.x, dz = st.z - c.position.z; if (dx * dx + dz * dz > 100) return false; const F = c.forward, l = Math.hypot(F.x, F.z) || 1, ax = F.x / l, az = F.z / l, hl = c.def.length / 2 + 0.1, hw = c.def.width / 2 + 0.05; let t0 = 0, t1 = 6.4 * sn;
    for (const [o, d, h] of [[dx * ax + dz * az, st.bx * ax + st.bz * az, hl], [dx * az - dz * ax, st.bx * az - st.bz * ax, hw]]) { if (Math.abs(d) < 1e-4) { if (Math.abs(o) > h) return false; continue; } const u = (-h - o) / d, v = (h - o) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 > t1) return false; }
    return true;
  }
  function trenca(st, c) {
    st.rota = true; st.M.decompose(O, Q, V); V.copy(c.velocity).multiplyScalar(0.8); V.y = 2.6; k.destruct.spawn('nu_barrera', O, Q, 1, [1, 1, 1, 1], V, 2.5, c.velocity);
    ctx.events.emit('prop:broken', { kind: 'nu_barrera', material: 'madera', position: new THREE.Vector3(st.x + st.bx * 3, st.y, st.z + st.bz * 3), velocity: new THREE.Vector3(c.velocity.x, 0, c.velocity.z), car: c });
  }
  ctx.events?.on('game:state', (e) => { if (e.to === 'countdown' && e.from !== 'paused') for (const st of estat) { st.rota = false; st.ang = 0; } });
}

// ---------------------------------------------------------------- estacion
/** Frente de via a 11,4 m del eje; +Z hacia la carretera. La pasarela sale de la fachada del hotel (-X). */
function estacio(k, L) {
  const l = 110, p = L.viaAt(l), ry = Math.atan2(p.tx, p.tz), c = Math.cos(ry), s = Math.sin(ry), en = (a, b) => [p.x + (a - 11.4) * c + b * s, p.z - (a - 11.4) * s + b * c], y = L.ESTACIO.y, [x, z] = en(0, 0);
  gran(k, 'nu_estacio', x, y, z, ry, [[0, 5, 0, 6, 6, 6], [0, 2, -13, 5.4, 3.4, 7], [-7.4, 1.5, 0, 1.5, 2.4, 6], [7.6, -0.29, -6.3, 2.12, 0.71, 15.7]]);
  for (const [a, b] of [[-8.8, 8.8], [-4.5, 8.8], [0, 8.8], [4.5, 8.8], [8.75, 8.8]]) { const [u, v] = en(a, b); columna(k, u, y, v, 0.3, 3.4, 'nu_estacio'); }
  const [u, v] = en(-6, -2.5); k.field.add('nu_passarela', u, y, v, { ry: ry - Math.PI / 2, cell: 'nu_passarela' }); for (const d of [9, 18]) for (const e of [-1.7, 1.7]) { const [a, b] = en(-6 - d, -2.5 + e); columna(k, a, y - 0.5, b, 0.4, 5, 'nu_passarela'); }
}

// ---------------------------------------------------------------- cables
/** Anillo de un remonte: poleas en a y b, puntos P = [x, y, z] del cable entre ellas, media distancia G. at(d, m) escribe la matriz de lo que cuelga; los tramos se comban, menos los cortos: el que sale de la estacion cruza la carretera. */
function anell(k, P, G, comba, r) {
  const n = P.length, dir = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; }), Q = [], ds = 1.5;
  const costat = (s) => P.map(([x, y, z], i) => [x + dir[i][1] * s * G, y, z - dir[i][0] * s * G]);
  const corre = (W) => { for (let i = 1; i < W.length; i++) { const a = W[i - 1], b = W[i], h = Math.hypot(b[0] - a[0], b[2] - a[2]), f = comba * (h < 60 ? 0.2 : 1) * h * h, m = Math.max(2, Math.round(h / ds)); for (let j = 0; j < m; j++) { const t = j / m; Q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * f * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } } };
  const volta = (c, d, s) => { for (let j = 0; j < 8; j++) { const a = (j / 8) * Math.PI, ca = Math.cos(a) * s * G, sa = Math.sin(a) * G * s; Q.push([c[0] + d[1] * ca + d[0] * sa, c[1], c[2] - d[0] * ca + d[1] * sa]); } }; // media vuelta por fuera de la polea
  corre(costat(1)); volta(P[n - 1], dir[n - 1], 1); corre(costat(-1).reverse()); volta(P[0], dir[0], -1); Q.push(Q[0]);
  const S = [0]; for (let i = 1; i < Q.length; i++) S.push(S[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1], Q[i][2] - Q[i - 1][2])); const LEN = S.at(-1), N = Math.ceil(LEN), F = new Float32Array(N * 3 + 3);
  for (let i = 0, j = 1; i <= N; i++) { const d = (i / N) * LEN; while (j < S.length - 1 && S[j] < d) j++; const t = clamp((d - S[j - 1]) / (S[j] - S[j - 1] || 1), 0, 1); for (let e = 0; e < 3; e++) F[i * 3 + e] = Q[j - 1][e] + (Q[j][e] - Q[j - 1][e]) * t; }
  for (const s of [-1, 1]) { const W = costat(s); for (let i = 1; i < n; i++) { const h = Math.hypot(W[i][0] - W[i - 1][0], W[i][2] - W[i - 1][2]); k.deco.cable(W[i - 1], W[i], comba * (h < 60 ? 0.2 : 1) * h * h, r, C.matte, NEGRE, Math.max(2, Math.round(h / (MOVIL ? 14 : 8)))); } }
  return { LEN, at(d, m, gronxa = 0) { const u = ((((d % LEN) + LEN) % LEN) / LEN) * N, i = Math.min(N - 1, u | 0) * 3, t = u - (i / 3), x = F[i] + (F[i + 3] - F[i]) * t, y = F[i + 1] + (F[i + 4] - F[i + 1]) * t, z = F[i + 2] + (F[i + 5] - F[i + 2]) * t; marc(m, x, y, z, F[i + 3] - F[i], 0, F[i + 5] - F[i + 2]); if (gronxa) { m[4] = m[8] * gronxa; m[6] = m[10] * gronxa; } return y; }, F, N };
}
/** Pasillo del cable: donde lo que cuelga pasa a menos de `alt` del suelo no puede haber arboles; por la calzada no estorba a nadie. */
function passadis(k, A, baix, alt) { for (let i = 0; i < A.N; i += 6) { const x = A.F[i * 3], y = A.F[i * 3 + 1], z = A.F[i * 3 + 2]; if (y - baix - k.ground(x, z) < alt && k.T.project(x, z, {}).dist > 13) k.take(x, z, 2.6); } }
const gir = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]);
function telecabina(k, L) {
  const { a, b, P } = L.CABLE, tops = P.map(([x, z, H]) => [x, k.T.heightAt(x, z) + H, z]), A = [a[0], a[2], a[1]], B = [b[0], b[2], b[1]], ra = gir(A, tops[0]), rb = gir(B, tops.at(-1)), G = 2.4;
  gran(k, 'nu_tele_baix', A[0], A[1] - 9.1, A[2], ra, [[0, 2.3, -11.5, 6.9, 3.5, 11.5], [0, 9, -11.5, 5.6, 4.4, 11.5]]);
  gran(k, 'nu_tele_dalt', B[0], B[1] - 8.5, B[2], rb, [[0, 1.6, -12, 8, 3.8, 13], [0, 9, -12, 4.6, 6, 12.6]]);
  tops.forEach((t, i) => { const g = k.ground(t[0], t[2]), ry = gir(i ? tops[i - 1] : A, tops[i + 1] ?? B); k.field.add('nu_tele_torre', ...t, { ry, cell: 'nu_t' + i }); k.field.add('nu_peu', t[0], g, t[2], { ry, cell: 'nu_t' + i }); columna(k, t[0], g - 1, t[2], 1, 5, 'nu_tele_torre'); });
  const dins = (q, r, l) => [q[0] - Math.sin(r) * l, q[1], q[2] - Math.cos(r) * l], K = anell(k, [dins(A, ra, 9.5), A, ...tops, B, dins(B, rb, 6)], G, 0.00016, MOVIL ? 0.07 : 0.05); passadis(k, K, 4, 11);
  const N = 18; for (let i = 0; i < N; i++) Landmarks.actual?.mou('nu_cabina', (t, m) => { // de lejos crecen un poco (colgadas del cable, no se nota): el telecabina se tiene que ver desde la meta y desde el lago
    K.at(t * 4.6 + (i * K.LEN) / N, m, Math.sin(t * 1.1 + i * 2.1) * 0.012); const c = k.ctx.camera.position, g = clamp(Math.hypot(m[12] - c.x, m[14] - c.z) / 150, 1, 1.6); for (let j = 0; j < 11; j++) m[j] *= g; });
}
function telesilla(k, L) {
  const { a, b, P } = L.CADIRES, y0 = L.CADIRA.y, g = (x, z) => k.T.heightAt(x, z), tops = P.map(([x, z, H]) => [x, g(x, z) + H, z]), A = [a[0], y0 + 4.7, a[1]], B = [b[0], k.ground(b[0], b[1]) + 4.7, b[1]], ra = gir(A, tops[0]), rb = gir(B, tops.at(-1));
  const cos = [[0, 2.2, -0.75, 0.31, 2.8, 2.4], [5.6, 1.4, -2.2, 1.5, 2.2, 1.6]]; gran(k, 'nu_cadira_baix', A[0], y0, A[2], ra, cos); gran(k, 'nu_cadira_dalt', B[0], B[1] - 4.7, B[2], rb, cos);
  if (k.field.assets.models.ne_cua) for (const x of [-3.4, -1.15, 1.15, 3.4]) for (const z of [-7, -9.7, -12.4]) { const c = Math.cos(ra), s = Math.sin(ra); k.put('ne_cua', A[0] + x * c + z * s, A[2] - x * s + z * c, { ry: ra + Math.PI / 2 }); }
  tops.forEach((t, i) => { const h = k.ground(t[0], t[2]), ry = gir(i ? tops[i - 1] : A, tops[i + 1] ?? B); k.field.add('nu_cadira_torre', ...t, { ry, cell: 'nu_c' + i }); k.field.add('nu_peu', t[0], h, t[2], { ry, s: [0.72, 0.92, 0.72], cell: 'nu_c' + i }); columna(k, t[0], h - 1, t[2], 0.75, 5, 'nu_cadira_torre'); });
  const dins = (q, r) => [q[0] - Math.sin(r) * 1.3, q[1], q[2] - Math.cos(r) * 1.3], K = anell(k, [dins(A, ra), [A[0] + Math.sin(ra) * 3.6, A[1], A[2] + Math.cos(ra) * 3.6], ...tops, [B[0] + Math.sin(rb) * 3.6, B[1], B[2] + Math.cos(rb) * 3.6], dins(B, rb)], 2.1, 0.00026, MOVIL ? 0.045 : 0.026); passadis(k, K, 4, 11);
  // suben con gente una de cada tres; la misma silla baja vacia
  const N = MOVIL ? 48 : 60, mig = K.LEN / 2; for (let i = 0; i < N; i++) {
    const d0 = (i * K.LEN) / N, on = (t) => (t * 2.3 + d0) % K.LEN, gron = (t) => Math.sin(t * 1.6 + i * 1.7) * 0.02, ple = i % 6 === 1 ? 'nu_cadira_ple' : i % 6 === 4 ? 'nu_cadira_dos' : null;
    Landmarks.actual?.mou('nu_cadira', (t, m) => { const d = on(t); if (ple && d < mig && d > 7) return false; K.at(d, m, gron(t)); }); if (ple) Landmarks.actual?.mou(ple, (t, m) => { const d = on(t); if (d >= mig || d <= 7) return false; K.at(d, m, gron(t)); });
  }
}
