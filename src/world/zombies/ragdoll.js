// Ragdolls baratos (Verlet, 22 particulas) con desmembramiento, choque contra coches y accesorios como solidos rigidos.
import * as THREE from 'three';
import { MOVIL } from '../../core/device.js';
import { B, NB, FULL } from './assets.js';
import { writeBone } from './anim.js';
import { ABISMO, NUBES, pushOut, talud } from './ground.js';

export const ROWS = MOVIL ? 24 : 48; const NP = 22, ITER = MOVIL ? 4 : 6, ACTIVE = MOVIL ? 10 : 24, H = 1 / 60; export const VUP = 15; // tope de subida (m/s): unos 11 m, que no se pierdan de vista
const [PEL, WL, WU, NK, HD, SL, EL, AL, SR, ER, AR, HL, KL, FL, HR, KR, FR, CN, CSL, CSR, CHL, CHR] = Array.from({ length: NP }, (_, i) => i);
// particula -> [hueso que la lleva, articulacion, desplazamiento]
const DEF = [[B.hips, 0], [B.hips, B.spine, 0.03], [B.chest, B.spine, -0.02], [B.chest, B.neck], [B.head, B.head, 0.15], [B.chest, B.uarmL], [B.uarmL, B.farmL], [B.farmL, B.handL], [B.chest, B.uarmR], [B.uarmR, B.farmR], [B.farmR, B.handR],
  [B.hips, B.thighL], [B.thighL, B.shinL], [B.shinL, B.footL], [B.hips, B.thighR], [B.thighR, B.shinR], [B.shinR, B.footR], [B.chest, B.neck], [B.chest, B.uarmL], [B.chest, B.uarmR], [B.hips, B.thighL], [B.hips, B.thighR]];
const RAD = [0.13, 0.12, 0.12, 0.09, 0.13, 0.08, 0.05, 0.06, 0.08, 0.05, 0.06, 0.1, 0.07, 0.07, 0.1, 0.07, 0.07, 0.06, 0.06, 0.06, 0.08, 0.08];
// a, b, minimo, maximo (fraccion del reposo), corte necesario, corte que la anula  (bits de trozo)
const c = (g) => 1 << g, LINKS = [
  [PEL, WL, 1, 1], [PEL, HL, 1, 1], [PEL, HR, 1, 1], [HL, HR, 1, 1], [WL, HL, 1, 1], [WL, HR, 1, 1],
  [WU, NK, 1, 1], [SL, SR, 1, 1], [WU, SL, 1, 1], [WU, SR, 1, 1], [NK, SL, 1, 1], [NK, SR, 1, 1],
  [WL, WU, 0, 1.2, 0, c(1)], [SL, HL, 0.72, 1.06, 0, c(1)], [SR, HR, 0.72, 1.06, 0, c(1)], [SL, HR, 0.8, 1.06, 0, c(1)], [SR, HL, 0.8, 1.06, 0, c(1)], [NK, PEL, 0.74, 1.02, 0, c(1)],
  [NK, HD, 1, 1, 0, c(2)], [HD, SL, 0.72, 1.28, 0, c(2)], [HD, SR, 0.72, 1.28, 0, c(2)], [CN, HD, 1, 1, c(2)],
  [SL, EL, 1, 1, 0, c(3)], [EL, AL, 1, 1], [SL, AL, 0.42, 1.0, 0, c(3)], [CSL, EL, 1, 1, c(3)], [CSL, AL, 0.55, 1.0, c(3)],
  [SR, ER, 1, 1, 0, c(4)], [ER, AR, 1, 1], [SR, AR, 0.42, 1.0, 0, c(4)], [CSR, ER, 1, 1, c(4)], [CSR, AR, 0.55, 1.0, c(4)],
  [HL, KL, 1, 1, 0, c(5)], [KL, FL, 1, 1], [HL, FL, 0.45, 1.0, 0, c(5)], [CHL, KL, 1, 1, c(5)], [CHL, FL, 0.6, 1.0, c(5)],
  [HR, KR, 1, 1, 0, c(6)], [KR, FR, 1, 1], [HR, FR, 0.45, 1.0, 0, c(6)], [CHR, KR, 1, 1, c(6)], [CHR, FR, 0.6, 1.0, c(6)],
  [KL, KR, 0.7, 9, 0, c(5) | c(6)], [EL, WU, 0.6, 9, 0, c(3)], [ER, WU, 0.6, 9, 0, c(4)], [KL, NK, 0.5, 9, 0, c(1) | c(5)], [KR, NK, 0.5, 9, 0, c(1) | c(6)],
];
const NL = LINKS.length;
const clampP = (v) => Math.max(-0.0015, Math.min(0.0015, v)); // como mucho, la caida por una pala muy empinada
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _Q = new THREE.Quaternion(), qL = new THREE.Quaternion(), qU = new THREE.Quaternion(), qS = new THREE.Quaternion();
const frameQ = (x, up, out) => { _y.copy(up).normalize(); _x.copy(x).addScaledVector(_y, -x.dot(_y)).normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); };

/** Datos de reposo por tipo. */
function restOf(t) {
  if (t.rag) return t.rag; const P = DEF.map(([, j, dy]) => t.J[j].clone().add(new THREE.Vector3(0, (dy ?? 0) * t.scale, 0)));
  const len = LINKS.map(([a, b]) => P[a].distanceTo(P[b])), iL = frameQ(_a.subVectors(P[HL], P[HR]), _b.subVectors(P[WL], P[PEL]), new THREE.Quaternion()).invert(), iU = frameQ(_a.subVectors(P[SL], P[SR]), _b.subVectors(P[NK], P[WU]), new THREE.Quaternion()).invert();
  return (t.rag = { P, len, iL, iU });
}

class Rag {
  constructor(row) {
    this.row = row; this.p = new Float32Array(NP * 3); this.o = new Float32Array(NP * 3); this.alive = false; this.root = new THREE.Vector3(); this.prevRoot = new THREE.Vector3();
    this.q = Array.from({ length: NB }, () => new THREE.Quaternion()); this.g = Array.from({ length: NB }, () => new THREE.Vector3()); this.pieces = []; this.wound = 0;
    this.acc = [0, 1].map(() => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), h: new THREE.Vector3(), rest: 0 }));
  }
}

export class Ragdolls {
  constructor(ctx, ground, hooks) {
    this.ctx = ctx; this.ground = ground; this.hooks = hooks; this.list = Array.from({ length: ROWS }, (_, i) => new Rag(i)); this.acc = 0; this.data = new Float32Array(NB * 3 * ROWS * 4);
    this.tex = new THREE.DataTexture(this.data, NB * 3, ROWS, THREE.RGBAFormat, THREE.FloatType); this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.needsUpdate = true;
    this.ray = new ctx.RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }); this.obst = []; this.active = 0;
  }
  clear() { for (const r of this.list) r.alive = false; }

  /**
   * Convierte un zombi en ragdoll. `z`: { type, x, y, z, heading, scale, clip, phase }. `vel(px,py,pz,out)` da la velocidad inicial de cada punto.
   * `cut`: mascara de trozos separados (bits 1..8).
   */
  spawn(z, vel, cut = 0) {
    let r = null, old = null, act = 0; for (const k of this.list) { if (!k.alive) { r ??= k; continue; } if (!k.sleep) act++; if (!old || k.t > old.t) old = k; }
    r ??= old; if (act >= ACTIVE) { const c = this.ctx.camera.position; let o = null, m = -1; for (const k of this.list) { if (!k.alive || k.sleep) continue; const d = k.root.distanceToSquared(c) * (k.contact ? 4 : 1); if (d > m) { m = d; o = k; } } if (o) { if (!o.contact) o.alive = false; else o.sleep = true; } } // sobra uno: el mas lejano de la camara, mejor si ya toca el suelo (se queda quieto); el que va por el aire se retira, que no quede colgado
    const t = z.type, R = restOf(t), rig = t.rig.pose(z.clip, z.phase), s = z.scale; r.type = t; r.scale = s; r.alive = true; r.sleep = false; r.t = 0; r.still = 0; r.cut = cut; r.sink = 0; r.tint = z.tint; r.drag = 0; r.wall = 0; r.lastDecal = 0; r.air = true; r.carHit = 0; r.contact = 0; r.piso = -1e9; r.roce = 0.13; r.nPaso = 0; r.gx = r.gz = 0; r.neu = 0;
    if (z.R) { const R = z.R; _Q.setFromRotationMatrix(_m.set(R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, 0, 0, 0, 1)); } else _Q.setFromAxisAngle(_y.set(0, 1, 0), z.heading);
    for (let i = 0; i < NP; i++) {
      const b = DEF[i][0]; _a.copy(R.P[i]).sub(t.J[b]).applyQuaternion(rig.gq[b]).add(rig.gp[b]).multiplyScalar(s).applyQuaternion(_Q); _a.x += z.x; _a.y += z.y; _a.z += z.z; vel(_a.x, _a.y - z.y, _a.z, _b, i);
      r.p[i * 3] = _a.x; r.p[i * 3 + 1] = _a.y; r.p[i * 3 + 2] = _a.z; r.o[i * 3] = _a.x - _b.x * H; r.o[i * 3 + 1] = _a.y - _b.y * H; r.o[i * 3 + 2] = _a.z - _b.z * H;
    }
    for (let b = 0; b < NB; b++) r.q[b].copy(_Q).multiply(rig.gq[b]);
    r.links = LINKS.map((l, i) => (((l[4] ?? 0) & cut) === (l[4] ?? 0) && !((l[5] ?? 0) & cut) ? i : -1)).filter((i) => i >= 0);
    // trozos que se dibujan: [mascara, raiz]
    r.pieces.length = 0; let main = z.mask ?? FULL; const kids = [[1, 2, 3, 4], [], [], [], [], [], [], [], []];
    for (let g = 2; g <= 8; g++) if (cut & (1 << g)) { main &= ~(1 << g); r.pieces.push([1 << g, g]); }
    if (cut & 2) { let up = 0; for (const g of kids[0]) up |= main & (1 << g); for (const g of [7, 8]) if (main & (1 << g)) { const pb = t.parent[g === 7 ? B.accA : B.accB]; if (pb !== B.hips) up |= 1 << g; } main &= ~up; r.pieces.push([up, 1]); }
    r.pieces.push([main, 0]);
    for (let k = 0; k < 2; k++) {
      const a = r.acc[k], b = B.accA + k, info = t.acc[k]; a.on = !!info && !!(cut & (1 << (7 + k))); a.g = null; if (!a.on) continue;
      a.p.copy(rig.gp[b]).multiplyScalar(s).applyQuaternion(_Q); a.p.x += z.x; a.p.y += z.y; a.p.z += z.z; a.q.copy(r.q[b]); vel(a.p.x, a.p.y - z.y, a.p.z, a.v, -1); a.h.set(...info.half).multiplyScalar(s); a.rest = 0; a.ll = !!info.llisca;
      a.v.x *= 0.75 + Math.random() * 0.5; a.v.z *= 0.75 + Math.random() * 0.5; a.v.y += 2 + Math.random() * 4; a.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(6 + a.v.length() * 0.8);
    }
    this.pose(r, 1); this.tex.needsUpdate = true; return r;
  }

  update(dt, cars) {
    this.acc = Math.min(this.acc + dt, 0.1); let n = 0; while (this.acc >= H) { this.acc -= H; n++; }
    const al = this.acc / H; let any = false; this.active = 0;
    for (const r of this.list) {
      if (!r.alive) continue; r.t += dt; const life = this.hooks.life?.() ?? 45;
      if (r.t > life) { r.sink += dt * 0.12; if (r.sink > 0.5) { r.alive = false; continue; } }
      if (r.sleep) { for (const v of cars) { const dx = v.position.x - r.root.x, dz = v.position.z - r.root.z; if (dx * dx + dz * dz < 9 && Math.abs(v.speed) > 2 && Math.abs(v.position.y - r.root.y) < 1.5) { r.sleep = false; r.still = 0; break; } } }
      if (r.sleep) continue; any = true; this.active++;
      for (let k = 0; k < n; k++) this.step(r, cars); this.pose(r, al); if (ABISMO && r.root.y < NUBES) r.alive = false; // se lo traga el mar de nubes
    }
    if (any) this.tex.needsUpdate = true;
  }

  step(r, cars) {
    const { p, o } = r, P = NP * 3, gnd = this.ground; let sp = 0, contact = 0;
    // pared por delante
    const vx = (p[0] - o[0]) / H, vy = (p[1] - o[1]) / H, vz = (p[2] - o[2]) / H, v2 = vx * vx + vz * vz;
    if ((v2 > 16 || (ABISMO && vy < -5)) && this.ctx.physics) {
      const l = Math.sqrt(v2 + vy * vy), R = this.ray; R.origin.x = p[0]; R.origin.y = p[1]; R.origin.z = p[2]; R.dir.x = vx / l; R.dir.y = vy / l; R.dir.z = vz / l;
      const h = this.ctx.physics.castRayAndGetNormal(R, l * H + 0.35, true, undefined, this.hooks.wallGroups);
      if (h && h.timeOfImpact > 0 && h.normal.y < 0.6) {
        const N = h.normal; for (let i = 0; i < P; i += 3) { const d = (p[i] - o[i]) * N.x + (p[i + 1] - o[i + 1]) * N.y + (p[i + 2] - o[i + 2]) * N.z; if (d < 0) { o[i] += d * 1.25 * N.x - (p[i] - o[i]) * -0.15; o[i + 1] += d * 1.25 * N.y; o[i + 2] += d * 1.25 * N.z - (p[i + 2] - o[i + 2]) * -0.15; } }
        if (!r.wall && l > 9) { r.wall = 1; _a.set(R.origin.x + R.dir.x * h.timeOfImpact, R.origin.y + R.dir.y * h.timeOfImpact, R.origin.z + R.dir.z * h.timeOfImpact); this.hooks.splat?.(_a, N, 1.6); }
      } else if (ABISMO && h && h.timeOfImpact > 0) { const y = p[1] + R.dir.y * h.timeOfImpact; if (y > gnd(p[0], p[2], p[1]) + 0.5) { r.piso = y; r.px = p[0]; r.pz = p[2]; } } // tejado, roca suelta: lo que no sale en el mapa de alturas
    }
    const cae = ABISMO && talud(p[0], p[2], 0) !== null, piso = r.piso > -1e8 && Math.hypot(p[0] - r.px, p[2] - r.pz) < 2.2 ? r.piso : -1e9;
    for (let i = 0; i < P; i += 3) {
      const wet = p[i + 1] < 0 && gnd(p[i], p[i + 2]) < -0.3, k = wet ? 0.94 : 0.9985, x = p[i], y = p[i + 1], z = p[i + 2]; p[i] += (x - o[i]) * k; p[i + 1] += (y - o[i + 1]) * k + (wet ? 2.2 : -9.81) * H * H; p[i + 2] += (z - o[i + 2]) * k; o[i] = x; o[i + 1] = y; o[i + 2] = z;
    }
    const len = r.type.rag.len, s = r.scale;
    for (let it = 0; it < ITER; it++) for (const li of r.links) {
      const L = LINKS[li], a = L[0] * 3, b = L[1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5, l0 = len[li] * s, lo = l0 * L[2], hi = l0 * L[3];
      const e = d < lo ? d - lo : d > hi ? d - hi : 0; if (e === 0) continue; const k = (e / d) * 0.5; p[a] += dx * k; p[a + 1] += dy * k; p[a + 2] += dz * k; p[b] -= dx * k; p[b + 1] -= dy * k; p[b + 2] -= dz * k;
    }
    for (const v of cars) if ((v.position.x - p[0]) ** 2 + (v.position.z - p[2]) ** 2 < 100) this.carPush(r, v);
    const resb = this.hooks.roce; if (resb && r.nPaso++ % 6 === 0) { r.roce = resb(p[0], p[2]); r.gx = r.gz = 0; if (r.roce < 0.13 && r.speed > 1.1) this.cuesta(p[0], p[2], r); } // nieve y hielo: resbala, y cuesta abajo no se para
    for (let i = 0; i < NP; i++) {
      const j = i * 3, y0 = Math.max(piso, gnd(p[j], p[j + 2], p[j + 1])) + RAD[i] * s; if (p[j + 1] < y0) {
        const dy = p[j + 1] - o[j + 1], N = ABISMO && (cae || y0 - p[j + 1] > 0.3) ? talud(p[j], p[j + 2], y0 - p[j + 1]) : null;
        if (N) { // en cuesta sale por la normal y resbala ladera abajo
          let ux = p[j] - o[j], uy = dy, uz = p[j + 2] - o[j + 2]; const vn = Math.min(0, ux * N.x + uy * N.y + uz * N.z) * 1.2, f = 0.94; ux = (ux - vn * N.x) * f; uy = (uy - vn * N.y) * f; uz = (uz - vn * N.z) * f;
          const d = Math.min(N.d, 0.5); p[j] += N.x * d; p[j + 1] += N.y * d; p[j + 2] += N.z * d; o[j] = p[j] - ux; o[j + 1] = p[j + 1] - uy; o[j + 2] = p[j + 2] - uz; contact++;
          if (r.air && vn / H < -4 && i < 5) { r.air = false; this.hooks.land?.(r, -vn / H); } sp += Math.abs(ux) + Math.abs(uy) + Math.abs(uz); continue;
        }
        p[j + 1] = y0; o[j + 1] = y0 + dy * 0.22; const f = r.roce; o[j] += (p[j] - o[j]) * f + r.gx; o[j + 2] += (p[j + 2] - o[j + 2]) * f + r.gz; contact++;
        if (r.air && dy / H < -4 && i < 5) { r.air = false; this.hooks.land?.(r, -dy / H); }
      }
      sp += Math.abs(p[j] - o[j]) + Math.abs(p[j + 1] - o[j + 1]) + Math.abs(p[j + 2] - o[j + 2]);
    }
    for (const q of this.obst) { if (p[1] - gnd(p[0], p[2]) > 2.6) break; const e = pushOut(q, p[0], p[2], 0.2); if (e) { const ex = e.x * 0.4, ez = e.z * 0.4; for (let i = 0; i < P; i += 3) { p[i] += ex; p[i + 2] += ez; } } }
    if (resb && contact > 1 && r.t < 6) { const v = Math.hypot(p[0] - o[0], p[2] - o[2]) / H; if (v > 5 && (r.neu -= H) <= 0) { r.neu = 0.09; this.hooks.nieve?.(p[0], p[1] - 0.2, p[2], v); } } // estela de nieve mientras rueda
    let live = false; for (const a of r.acc) if (a.on && a.rest < 0.5) { this.accStep(a, cars); live = true; }
    sp /= NP * H; r.speed = sp; r.contact = contact; r.still = sp < 0.35 ? r.still + H : 0; if (r.still > 0.6 && (!live || r.t > 9)) r.sleep = true;
    // reguero al arrastrarse
    const g = Math.hypot(p[0] - o[0], p[2] - o[2]) / H; if (contact > 3 && g > 1.2) { r.drag += g * H; if (r.drag > 0.9) { r.drag = 0; this.hooks.smear?.(p[0], p[2], (p[0] - o[0]) / H, (p[2] - o[2]) / H); } }
  }

  /** Saca del volumen del coche las particulas que hayan entrado: el cuerpo rueda por el capo. */
  carPush(r, v) {
    const { p, o } = r, d = v.def, hw = d.width / 2 + 0.03, hl = d.length / 2 + 0.05; _q.copy(v.quaternion).invert();
    for (let i = 0; i < NP * 3; i += 3) {
      _a.set(p[i] - v.position.x, p[i + 1] - v.position.y, p[i + 2] - v.position.z).applyQuaternion(_q); if (Math.abs(_a.x) > hw || Math.abs(_a.z) > hl || _a.y < 0.1) continue;
      const u = _a.z / hl, top = d.height * (u > 0.72 ? 0.52 : u > 0.12 ? 0.52 + 0.48 * Math.min(1, (0.72 - u) / 0.6) ** 0.9 * 0.98 : u > -0.6 ? 1 : 0.62) + 0.06; if (_a.y > top) continue;
      const up = top - _a.y, side = hw - Math.abs(_a.x), end = hl - Math.abs(_a.z); _b.set(0, 0, 0); if (up < 0.42 || (up < side && up < end)) _b.y = Math.min(up, 0.16); else if (side < end) _b.x = Math.sign(_a.x) * Math.min(side, 0.2); else _b.z = Math.sign(_a.z) * Math.min(end, 0.3);
      _b.applyQuaternion(v.quaternion); p[i] += _b.x; p[i + 1] += _b.y; p[i + 2] += _b.z; const k = 0.55, V = v.velocity, ux = (p[i] - o[i] - _b.x) / H, uy = (p[i + 1] - o[i + 1] - _b.y) / H, uz = (p[i + 2] - o[i + 2] - _b.z) / H;
      o[i] = p[i] - (ux + (V.x - ux) * k) * H; o[i + 1] = p[i + 1] - (Math.max(uy, V.y) * (1 - k) + V.y * k + (_b.y > 0 ? Math.min(3.2, Math.abs(v.speed) * 0.10) : 0)) * H; o[i + 2] = p[i + 2] - (uz + (V.z - uz) * k) * H; r.carHit = 1;
    }
  }

  /** Tiron de la pendiente en un paso (m), en r.gx y r.gz: se resta de la posicion anterior. */
  cuesta(x, z, r) { const g = this.ground, k = (9.81 * H * H) / 1.6; r.gx = clampP((g(x + 0.8, z) - g(x - 0.8, z)) * k); r.gz = clampP((g(x, z + 0.8) - g(x, z - 0.8)) * k); }

  accStep(a) {
    a.v.y -= 9.81 * H; const gy = this.ground(a.p.x, a.p.z, a.p.y); if (ABISMO && a.p.y < NUBES) { a.rest = 1; return; } if (a.p.y < 0.05 && gy < -0.25) { a.v.multiplyScalar(0.95); a.v.y += (9.81 + (0.05 - a.p.y) * 26) * H; a.w.multiplyScalar(0.96); if (Math.abs(a.v.y) < 0.05) a.rest += H * 0.1; }
    a.p.addScaledVector(a.v, H); _q.set(a.w.x * H * 0.5, a.w.y * H * 0.5, a.w.z * H * 0.5, 0).multiply(a.q); a.q.set(a.q.x + _q.x, a.q.y + _q.y, a.q.z + _q.z, a.q.w + _q.w).normalize();
    // radio de apoyo de la caja envolvente en vertical
    const ex = Math.abs(_a.set(1, 0, 0).applyQuaternion(a.q).y) * a.h.x, ey = Math.abs(_b.set(0, 1, 0).applyQuaternion(a.q).y), ez = Math.abs(_c.set(0, 0, 1).applyQuaternion(a.q).y) * a.h.z, sup = (ex + ey * a.h.y + ez) * 0.86;
    if (a.p.y < gy + sup) {
      const N = ABISMO ? talud(a.p.x, a.p.z, gy + sup - a.p.y) : null; if (N) { a.p.addScaledVector(_d.set(N.x, N.y, N.z), Math.min(N.d, 0.5)); const vn = a.v.dot(_d); if (vn < 0) a.v.addScaledVector(_d, -1.3 * vn); a.v.multiplyScalar(0.985); return; }
      a.p.y += (gy + sup - a.p.y) * 0.5; if (a.v.y < 0) a.v.y *= a.v.y < -1.2 ? -0.38 : 0; const f = 0.985; a.v.x *= f; a.v.z *= f; const v = Math.hypot(a.v.x, a.v.z), rr = Math.max(sup, 0.08); // rueda segun la velocidad
      if (a.ll) { // esquis, tabla y trineo: no ruedan, resbalan de plano
        const m = a.h.x < a.h.y && a.h.x < a.h.z ? _a : a.h.y <= a.h.z ? _b : _c; _d.copy(m).multiplyScalar(m.y < 0 ? -1 : 1).cross(_x.set(0, 1, 0)); a.w.multiplyScalar(0.86).addScaledVector(_d, 55 * H); a.v.x *= 0.995; a.v.z *= 0.995;
        if (this.hooks.roce && v > 0.8 && v < 16) { a.g ??= { gx: 0, gz: 0, n: 0 }; if (a.g.n++ % 6 === 0) this.cuesta(a.p.x, a.p.z, a.g); a.v.x -= a.g.gx / H; a.v.z -= a.g.gz / H; } // un esqui suelto se va ladera abajo
        if (v < 0.35) { a.v.x *= 0.9; a.v.z *= 0.9; if (a.w.lengthSq() < 0.6) a.rest += H; } return;
      }
      _d.set(a.v.z / rr, a.w.y * 0.98, -a.v.x / rr); a.w.lerp(_d, v > 1 ? 0.12 : 0.05); if (v < 2.2) { // y al frenarse cae de plano
        const m = a.h.x < a.h.y && a.h.x < a.h.z ? _a : a.h.y <= a.h.z ? _b : _c; _d.copy(m).multiplyScalar(m.y < 0 ? -1 : 1).cross(_x.set(0, 1, 0)); a.w.addScaledVector(_d, 18 * H * (2.2 - v)); a.w.multiplyScalar(0.93); a.v.x *= 0.96; a.v.z *= 0.96;
        if (v < 0.15 && a.w.lengthSq() < 0.6) { a.rest += H; a.w.multiplyScalar(0.9); }
      }
    }
  }

  /** Particulas -> matrices de huesos relativas a la pelvis (interpoladas). */
  pose(r, al) {
    const { p, o, q, g, type: t, cut, scale: s } = r, R = t.rag, J = t.J, P = (i, v) => { const j = i * 3; return v.set(o[j] + (p[j] - o[j]) * al, o[j + 1] + (p[j + 1] - o[j + 1]) * al, o[j + 2] + (p[j + 2] - o[j + 2]) * al); };
    P(PEL, r.root); const root = r.root, at = (b, qq, i, ref) => { q[b].copy(qq); P(i, g[b]).sub(root); _d.copy(J[b]).sub(ref).multiplyScalar(s).applyQuaternion(qq); g[b].add(_d); };
    frameQ(_a.copy(P(HL, _a)).sub(P(HR, _b)), P(WL, _c).sub(root), qL).multiply(R.iL); frameQ(_a.copy(P(SL, _a)).sub(P(SR, _b)), P(NK, _c).sub(P(WU, _d)), qU).multiply(R.iU);
    at(B.hips, qL, PEL, R.P[PEL]); at(B.chest, qU, NK, R.P[NK]); qS.copy(qL).slerp(qU, cut & 2 ? 1 : 0.5); at(B.spine, qS, cut & 2 ? WU : WL, R.P[cut & 2 ? WU : WL]);
    /** Hueso que va de la particula i a la k, girado lo minimo desde `par` (o desde su propia orientacion si esta suelto). */
    const limb = (b, par, i, k, loose, restDir) => { const Q = loose ? q[b] : _Q.copy(par); _a.copy(restDir).applyQuaternion(Q); P(k, _b).sub(P(i, _c)).normalize(); _q.setFromUnitVectors(_a, _b); q[b].copy(_q.multiply(Q)).normalize(); P(i, g[b]).sub(root); };
    const D = (R.D ??= { n: _x.subVectors(R.P[HD], J[B.neck]).normalize().clone(), uL: J[B.farmL].clone().sub(J[B.uarmL]).normalize(), fL: J[B.handL].clone().sub(J[B.farmL]).normalize(), uR: J[B.farmR].clone().sub(J[B.uarmR]).normalize(), fR: J[B.handR].clone().sub(J[B.farmR]).normalize(), tL: J[B.shinL].clone().sub(J[B.thighL]).normalize(), sL: J[B.footL].clone().sub(J[B.shinL]).normalize(), tR: J[B.shinR].clone().sub(J[B.thighR]).normalize(), sR: J[B.footR].clone().sub(J[B.shinR]).normalize() });
    limb(B.neck, qU, cut & 4 ? CN : NK, HD, cut & 4, D.n); const rig = (b, par, j = b) => { q[b].copy(q[par]); g[b].copy(J[j]).sub(J[par]).multiplyScalar(s).applyQuaternion(q[par]).add(g[par]); }; rig(B.head, B.neck); rig(B.jaw, B.head);
    limb(B.uarmL, qU, cut & 8 ? CSL : SL, EL, cut & 8, D.uL); limb(B.farmL, q[B.uarmL], EL, AL, false, D.fL); rig(B.handL, B.farmL);
    limb(B.uarmR, qU, cut & 16 ? CSR : SR, ER, cut & 16, D.uR); limb(B.farmR, q[B.uarmR], ER, AR, false, D.fR); rig(B.handR, B.farmR);
    limb(B.thighL, qL, cut & 32 ? CHL : HL, KL, cut & 32, D.tL); limb(B.shinL, q[B.thighL], KL, FL, false, D.sL); rig(B.footL, B.shinL);
    limb(B.thighR, qL, cut & 64 ? CHR : HR, KR, cut & 64, D.tR); limb(B.shinR, q[B.thighR], KR, FR, false, D.sR); rig(B.footR, B.shinR);
    for (let k = 0; k < 2; k++) { const b = B.accA + k, a = r.acc[k]; if (a.on) { q[b].copy(a.q); g[b].copy(a.p).sub(root); } else rig(b, t.parent[b]); }
    const W = NB * 12 * r.row; for (let b = 0; b < NB; b++) writeBone(this.data, W + b * 12, q[b], g[b], J[b], s);
  }

  /** Onda expansiva sobre los cuerpos que ya estan en el suelo. */
  blast(x, y, z, R, power) {
    for (const r of this.list) {
      if (!r.alive || Math.hypot(r.root.x - x, r.root.z - z) > R) continue; r.sleep = false; r.still = 0; r.air = true; r.t = Math.min(r.t, 20);
      for (let i = 0; i < NP * 3; i += 3) { const dx = r.p[i] - x, dy = r.p[i + 1] - y + 0.8, dz = r.p[i + 2] - z, d = Math.hypot(dx, dy, dz) + 0.5, k = (power * 16 * Math.max(0, 1 - d / (R * 1.2)) * (0.8 + Math.random() * 0.4) * H) / d; r.o[i] -= dx * k; r.o[i + 1] = Math.max(r.o[i + 1] - (dy + 1.2) * k, r.p[i + 1] - VUP * H); r.o[i + 2] -= dz * k; }
      for (const a of r.acc) if (a.on) { a.rest = 0; a.v.y += 5 * power; }
    }
  }
}
