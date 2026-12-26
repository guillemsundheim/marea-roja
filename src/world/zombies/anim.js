// Ciclos de animacion escritos a mano por codigo (cinematica inversa en piernas) y horneados a una textura de matrices:
// una fila por fotograma y tipo, tres texeles (3x4) por hueso. El filtrado bilineal interpola entre filas.
import * as THREE from 'three';
import { B, NB } from './assets.js';

const { sin, cos, PI, max, min, abs } = Math, TAU = PI * 2, D = PI / 180;
/** dur: segundos por ciclo; dist: metros que avanza un ciclo (0 = en el sitio); once: no se repite. */
export const CLIPS = [
  { name: 'reposo', n: 40, dur: 3.4, dist: 0, amp: 0 },
  { name: 'aullido', n: 40, dur: 2.6, dist: 0 },
  { name: 'arrastre', n: 40, dur: 1.75, dist: 1.15 },
  { name: 'brazos', n: 40, dur: 1.5, dist: 1.05 },
  { name: 'carrera', n: 28, dur: 0.62, dist: 2.7 },
  { name: 'ataque', n: 32, dur: 1.05, dist: 0 },
  { name: 'golpe', n: 24, dur: 0.75, dist: 0, once: true },
  { name: 'vuelo', n: 28, dur: 0.8, dist: 0 },
];
export const CLIP = Object.fromEntries(CLIPS.map((c, i) => [c.name, i]));

const w = (p, k = 1, f = 0) => sin((p * k + f) * TAU);
const ss = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/** Paso: apoyo durante `st` del ciclo (el pie retrocede a velocidad constante) y vuelo el resto. */
function step(p, st, dist, z0, lift, drag) {
  p = ((p % 1) + 1) % 1; const L = dist * st;
  if (p < st) { const u = p / st; return { z: z0 + L * (0.5 - u), y: 0, pitch: drag ? 18 : mix(-14, 0, ss(0, 0.16, u)) + 30 * ss(0.72, 1, u), h: 0.035 * ss(0.72, 1, u) + (drag ? 0.03 : 0) }; }
  const u = (p - st) / (1 - st), e = ss(0, 1, u); return { z: z0 + L * (e - 0.5), y: lift * sin(u * PI), pitch: drag ? 34 * sin(u * PI) + 18 : mix(30, -14, e), h: 0.035 * (1 - u) + (drag ? 0.03 : 0) };
}

/** Pose base; las funciones de ciclo la modifican. Angulos en grados. x = cabeceo (+ adelante), y = giro (+ a su izquierda), z = alabeo (+ cae a su derecha). */
const base = () => ({
  root: [0, -0.02, 0], hips: [0, 0, 0], spine: [6, 0, 0], chest: [8, 0, 0], neck: [6, 0, 0], head: [-6, 0, 0], jaw: 0,
  // brazo: [balanceo adelante, separacion, giro, codo, muneca]
  aL: [8, 10, 0, 22, 8], aR: [8, 10, 0, 22, 8],
  fL: { x: 0.02, z: 0.02, y: 0, pitch: 0, yaw: 10, h: 0 }, fR: { x: 0.02, z: -0.04, y: 0, pitch: 0, yaw: 16, h: 0 }, acc: 0,
});

const POSE = {
  reposo(p, P) { // se tambalea como un borracho: peso de un pie a otro, cabeza floja
    const s = w(p), c = w(p, 1, 0.25), q = w(p, 2, 0.1);
    P.root = [0.045 * s, -0.035 - 0.012 * abs(s), 0.018 * q]; P.hips = [2, 5 * c, 4 * s]; P.spine = [9 + 3 * q, 4 * s, -5 * s]; P.chest = [11 + 3 * c, 6 * c, -4 * s]; P.neck = [10, 6 * s, 9 * c]; P.head = [-15 + 6 * q, 12 * w(p, 1, 0.4), 12 * w(p, 1, 0.15)];
    P.aL = [14 + 6 * c, 9 + 3 * s, 0, 26 + 5 * q, 18]; P.aR = [22 + 7 * s, 12 - 3 * s, 0, 40 + 6 * c, 26]; P.jaw = 5 + 5 * q; P.fL.z = 0.06; P.fR.z = -0.07; P.fL.x = 0.035; P.fR.x = 0.03; P.acc = 2 * s;
  },
  aullido(p, P) { // se yergue, echa la cabeza atras y brama con los brazos abiertos
    const u = ss(0.05, 0.3, p) * (1 - ss(0.72, 0.97, p)), t = w(p, 9) * u;
    P.root = [0, -0.03 - 0.03 * u, -0.02 * u]; P.hips = [-4 * u, 0, 1.5 * w(p)]; P.spine = [8 - 18 * u, 0, 0]; P.chest = [10 - 20 * u, 2 * t, 0]; P.neck = [8 - 20 * u, 0, 0]; P.head = [0 - 22 * u, 3 * t, 4 * t]; P.jaw = 4 + 20 * u;
    P.aL = [16 + 22 * u + t, 10 + 34 * u, 0, 24 + 38 * u, 10 - 35 * u]; P.aR = [16 + 16 * u - t, 10 + 40 * u, 0, 30 + 30 * u, 10 - 35 * u]; P.fL.z = 0.10; P.fR.z = -0.10; P.fL.x = 0.05; P.fR.x = 0.05;
  },
  arrastre(p, P) { // pierna derecha a rastras, tronco vencido
    P.fL = { x: 0.0, yaw: 8, ...step(p, 0.62, 1.15, 0.06, 0.085) }; P.fR = { x: 0.03, yaw: 42, ...step(p + 0.47, 0.56, 1.15, -0.16, 0.012, true) };
    const s = w(p, 1, -0.06), c = w(p, 1, 0.2); P.root = [0.055 * s, -0.055 + 0.028 * w(p, 1, 0.55), 0.03 * c]; P.hips = [6, -9 * c, 7 * s]; P.spine = [13, 6 * c, -7 * s]; P.chest = [15 + 3 * c, 10 * c, -7 * s]; P.neck = [12, -4 * c, 12 + 5 * s]; P.head = [-27 + 5 * c, -6 * c, 12 + 6 * s];
    P.aL = [34 + 11 * c, 8, 0, 52 + 8 * s, 30 + 6 * c]; P.aR = [6 - 14 * c, 11 - 4 * s, 0, 14 + 6 * c, 12]; P.jaw = 8 + 5 * s; P.acc = 5 * c;
  },
  brazos(p, P) { // clasico: brazos al frente, piernas tiesas, paso pesado
    P.fL = { x: 0.03, yaw: 9, ...step(p, 0.60, 1.05, 0.03, 0.07) }; P.fR = { x: 0.03, yaw: 9, ...step(p + 0.5, 0.60, 1.05, 0.03, 0.07) };
    const s = w(p, 1, -0.05), c = w(p, 1, 0.2), q = w(p, 2, 0.1); P.root = [0.05 * s, -0.045 + 0.022 * q, 0.02]; P.hips = [3, -8 * c, 6 * s]; P.spine = [9, 7 * c, -6 * s]; P.chest = [8 + 2 * q, 7 * c, -5 * s]; P.neck = [4, -5 * c, 3 * s]; P.head = [-13 + 3 * q, -4 * c, -11 + 6 * s];
    P.aL = [74 + 7 * q, 7 + 3 * s, 0, 18 + 7 * c, 32 + 7 * s]; P.aR = [62 - 7 * q, 7 - 3 * s, 0, 30 - 7 * c, 38 - 7 * s]; P.jaw = 10 + 6 * q; P.acc = 5 * q;
  },
  carrera(p, P) { // sprint desencajado
    P.fL = { x: 0.0, yaw: 4, ...step(p, 0.36, 2.7, -0.10, 0.34) }; P.fR = { x: 0.0, yaw: 4, ...step(p + 0.5, 0.36, 2.7, -0.10, 0.34) };
    const s = w(p, 1, -0.05), c = w(p, 1, 0.12), q = w(p, 2, 0.05); P.root = [0.025 * s, -0.07 + 0.045 * q, 0.04]; P.hips = [14, -16 * c, 5 * s]; P.spine = [14, 13 * c, -4 * s]; P.chest = [12 + 3 * q, 14 * c, -4 * s]; P.neck = [-8, -8 * c, 4 * s]; P.head = [-26 + 5 * q, -5 * c, 8 * s];
    P.aL = [52 - 46 * c, 16 + 6 * q, 0, 62 + 16 * s, -6 + 12 * q]; P.aR = [58 + 46 * c, 16 - 6 * q, 0, 58 - 16 * s, -6 - 12 * q]; P.jaw = 17 + 5 * q; P.acc = 9 * q;
  },
  ataque(p, P) { // zarpazos alternos con todo el cuerpo
    const a = ss(0.02, 0.24, p) * (1 - ss(0.28, 0.44, p)), b = ss(0.50, 0.74, p) * (1 - ss(0.78, 0.95, p)), k = a - b, q = w(p, 2, 0.05);
    P.root = [0.03 * k, -0.085 - 0.02 * q, 0.07 + 0.045 * q]; P.hips = [9, 10 * k, 0]; P.spine = [15 - 5 * (a + b), 12 * k, 3 * k]; P.chest = [15 - 8 * (a + b), 17 * k, 4 * k]; P.neck = [-3, -9 * k, 0]; P.head = [-20 + 6 * q, -9 * k, 7 * k]; P.jaw = 12 + 10 * max(a, b);
    P.aL = [66 + 78 * a, 9 + 8 * a, 0, 32 + 34 * a, 25 - 48 * a]; P.aR = [66 + 78 * b, 9 + 8 * b, 0, 32 + 34 * b, 25 - 48 * b]; P.fL = { x: 0.05, z: 0.24, y: 0, pitch: 0, yaw: 8, h: 0 }; P.fR = { x: 0.04, z: -0.24, y: 0, pitch: 26, yaw: 22, h: 0.035 }; P.acc = 6 * k;
  },
  golpe(p, P) { // empujon: el tronco se dobla y recupera
    const u = ss(0, 0.16, p) * (1 - ss(0.35, 1, p)); P.root = [0.05 * u, -0.03 - 0.09 * u, -0.16 * u]; P.hips = [-10 * u, 14 * u, 9 * u]; P.spine = [8 - 24 * u, 18 * u, 10 * u]; P.chest = [9 - 22 * u, 20 * u, 10 * u]; P.neck = [6 + 18 * u, 0, -14 * u]; P.head = [22 * u, -20 * u, -16 * u]; P.jaw = 6 + 16 * u;
    P.aL = [14 + 68 * u, 12 + 34 * u, 0, 26 + 20 * u, 10 - 30 * u]; P.aR = [16 + 42 * u, 12 + 46 * u, 0, 30 + 8 * u, 10 - 30 * u]; P.fL.z = 0.07 + 0.1 * u; P.fR.z = -0.08 - 0.16 * u; P.fL.y = 0.06 * u;
  },
  vuelo(p, P) { // aspas de molino
    const s = w(p), c = w(p, 1, 0.25); P.hips = [-10, 0, 0]; P.spine = [-8 + 6 * s, 10 * c, 0]; P.chest = [-10, 12 * s, 0]; P.neck = [-4, 0, 10 * c]; P.head = [-10 + 14 * s, 0, 14 * c]; P.jaw = 20;
    P.aL = [90 + 70 * s, 50 + 24 * c, 0, 28 + 20 * c, -10]; P.aR = [90 - 70 * s, 50 - 24 * c, 0, 28 - 20 * c, -10]; P.fL = { x: 0.16, z: 0.24 * s, y: 0.22 + 0.10 * c, pitch: 30, yaw: 10, h: 0 }; P.fR = { x: 0.16, z: -0.24 * s, y: 0.22 - 0.10 * c, pitch: 30, yaw: 10, h: 0 };
  },
};

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
/** Orientacion de un hueso que apunta a `dir` con el frente hacia `pole`. */
function aim(dir, pole, out) { _y.copy(dir).negate().normalize(); _z.copy(pole).addScaledVector(_y, -pole.dot(_y)).normalize(); _x.crossVectors(_y, _z); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }

export class Rig {
  constructor(type) {
    this.t = type; const J = type.J; this.gq = Array.from({ length: NB }, () => new THREE.Quaternion()); this.gp = Array.from({ length: NB }, () => new THREE.Vector3());
    const arm = J[B.farmL].clone().sub(J[B.uarmL]).normalize(), a = Math.atan2(arm.x, -arm.y); // apertura de la pose de reposo
    this.dL = new THREE.Quaternion().setFromAxisAngle(Z, -a); this.dR = new THREE.Quaternion().setFromAxisAngle(Z, a);
    this.iL = this.dL.clone().invert(); this.iR = this.dR.clone().invert(); this.leg = {};
    for (const s of ['L', 'R']) {
      const T = J[B['thigh' + s]], K = J[B['shin' + s]], F = J[B['foot' + s]];
      this.leg[s] = { a: T.distanceTo(K), b: K.distanceTo(F), qt: aim(K.clone().sub(T), Z, new THREE.Quaternion()).invert(), qs: aim(F.clone().sub(K), Z, new THREE.Quaternion()).invert(), foot: F };
    }
    // el flotador obliga a llevar los brazos abiertos; la bandeja, algo separados
    this.armOut = { flotador: 44, heladero: 16, socorrista: 9, turista: 9, pamela: 7, excursionista: 11, boletaire: 13, escalador: 14 }[type.name] ?? 3;
  }
  /** Calcula matrices globales para el ciclo `c` en la fase p (0..1). */
  pose(c, p) {
    const P = base(); POSE[CLIPS[c].name](p, P); const { t, gq, gp } = this, J = t.J, S = t.scale;
    const loc = (b, par, q) => { gq[b].copy(gq[par]).multiply(q); gp[b].copy(J[b]).sub(J[par]).applyQuaternion(gq[par]).add(gp[par]); };
    const eu = (r) => _q.setFromEuler(_e.set(r[0] * D, r[1] * D, -r[2] * D, 'YXZ'));
    gp[0].copy(J[0]).add(_v.set(P.root[0], P.root[1], P.root[2]).multiplyScalar(S)); gq[0].copy(eu(P.hips));
    loc(B.spine, B.hips, eu(P.spine)); loc(B.chest, B.spine, eu(P.chest)); loc(B.neck, B.chest, eu(P.neck)); loc(B.head, B.neck, eu(P.head)); loc(B.jaw, B.head, eu([P.jaw * 0.9 - 4, 0, 0]));
    for (const s of ['L', 'R']) {
      const a = P['a' + s], k = s === 'L' ? 1 : -1, d = s === 'L' ? this.dL : this.dR, i = s === 'L' ? this.iL : this.iR;
      const q = new THREE.Quaternion().setFromEuler(_e.set(-a[0] * D, a[2] * D * k, (a[1] + this.armOut) * D * k, 'ZXY')).multiply(d); loc(B['uarm' + s], B.chest, q);
      const h = (g) => new THREE.Quaternion().copy(i).multiply(_q.setFromAxisAngle(X, -g * D)).multiply(d);
      loc(B['farm' + s], B['uarm' + s], h(a[3])); // la muneca cae hacia la palma (eje Z del brazo colgando)
      loc(B['hand' + s], B['farm' + s], new THREE.Quaternion().copy(i).multiply(_q.setFromEuler(_e.set(0, 0, -a[4] * D * k))).multiply(d));
      // pierna por IK de dos huesos
      const T = B['thigh' + s], K = B['shin' + s], F = B['foot' + s], L = this.leg[s], f = P['f' + s]; gp[T].copy(J[T]).sub(J[0]).applyQuaternion(gq[0]).add(gp[0]);
      const tgt = new THREE.Vector3(L.foot.x + f.x * k * S, L.foot.y + (f.y + f.h) * S, L.foot.z + f.z * S), dv = tgt.clone().sub(gp[T]); let l = dv.length(); const mx = (L.a + L.b) * 0.995; if (l > mx) { dv.multiplyScalar(mx / l); l = mx; }
      const pole = new THREE.Vector3(sin(f.yaw * D * 0.6) * k, 0, 1), dir = dv.clone().normalize(), perp = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), ca = (L.a * L.a + l * l - L.b * L.b) / (2 * L.a * l), sa = Math.sqrt(max(0, 1 - ca * ca));
      const kd = dir.clone().multiplyScalar(ca).addScaledVector(perp, sa); gp[K].copy(gp[T]).addScaledVector(kd, L.a); aim(kd, pole, gq[T]).multiply(L.qt); gp[F].copy(gp[T]).add(dv); aim(_v.copy(gp[F]).sub(gp[K]).clone(), pole, gq[K]).multiply(L.qs);
      gq[F].setFromEuler(_e.set(f.pitch * D, f.yaw * D * k, 0, 'YXZ'));
    }
    for (const b of [B.accA, B.accB]) loc(b, t.parent[b], eu([P.acc * 0.35, 0, P.acc * 0.5]));
    return this;
  }
}

/** Empaqueta la matriz de piel (rotacion q escalada por s, posicion g, articulacion j) en 12 valores (3 filas). */
export function writeBone(A, o, q, g, j, s) {
  const x = q.x, y = q.y, z = q.z, W = q.w, a = s * (1 - 2 * (y * y + z * z)), b = s * 2 * (x * y - z * W), c = s * 2 * (x * z + y * W), d = s * 2 * (x * y + z * W), e = s * (1 - 2 * (x * x + z * z)), f = s * 2 * (y * z - x * W), h = s * 2 * (x * z - y * W), i = s * 2 * (y * z + x * W), k = s * (1 - 2 * (x * x + y * y));
  A[o] = a; A[o + 1] = b; A[o + 2] = c; A[o + 3] = g.x - (a * j.x + b * j.y + c * j.z); A[o + 4] = d; A[o + 5] = e; A[o + 6] = f; A[o + 7] = g.y - (d * j.x + e * j.y + f * j.z); A[o + 8] = h; A[o + 9] = i; A[o + 10] = k; A[o + 11] = g.z - (h * j.x + i * j.y + k * j.z);
}

export function bakeClips(types) {
  let row = 0; for (const c of CLIPS) { c.row = row; row += c.n + 1; }
  const per = row, W = NB * 3, H = per * types.length, F = new Float32Array(W * H * 4);
  types.forEach((t, ti) => {
    const rig = (t.rig = new Rig(t)); t.rowBase = ti * per;
    CLIPS.forEach((c, ci) => { for (let f = 0; f <= c.n; f++) { rig.pose(ci, c.once ? min(0.9999, f / c.n) : (f / c.n) % 1); const o = (t.rowBase + c.row + f) * W * 4; for (let b = 0; b < NB; b++) writeBone(F, o + b * 12, rig.gq[b], rig.gp[b], t.J[b], 1); } });
  });
  const A = new Uint16Array(F.length); for (let i = 0; i < F.length; i++) A[i] = THREE.DataUtils.toHalfFloat(F[i]);
  const tex = new THREE.DataTexture(A, W, H, THREE.RGBAFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true; return tex;
}
