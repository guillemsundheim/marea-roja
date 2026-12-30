// Un coche: cuerpo rigido de Rapier + suspension por rayos y neumaticos propios.
// Ejes locales: X izquierda, Y arriba, Z delante. steer + = derecha; giro (yaw) + = izquierda.
import * as track from '../../core/track.js';
import { GROUPS } from '../../core/groups.js';
import { clamp, lerp, smoothstep } from '../../core/noise.js';
import { JOC } from '../../core/mapas/joc.js';
import { makeTuning, hullPoints, powerCurve } from './tuning.js';
import { DamageModel } from '../damage/damage.js';

const G = 9.81, ALPHA_PEAK = 0.115, WEAK = 0.25; // WEAK: vida por debajo de la cual un rival cojea y se le puede rematar
const _t = { x: 0, y: 0, z: 0 }, _q = { x: 0, y: 0, z: 0, w: 1 }, _f = { x: 0, y: 0, z: 0 }, _tq = { x: 0, y: 0, z: 0 };
const _proj = {};
const gapS = (a, b) => { const d = track.wrapS(a - b); return d > track.LENGTH / 2 ? d - track.LENGTH : d; };
const AIGUA = track.LLOC?.aigua, BANY = 1.1; // agua abierta en el hielo: cota o nulo; BANY: s hundido antes de la grua
const FALLS = JOC.caida < Infinity, HOP = 20, CUT = JOC.corte ?? 260, LEDGE = 4.5, JAM = 5; // HOP: salto de la proyeccion que delata otro tramo; CUT: atajo mas largo que vale; LEDGE: repisa de la que no se sale; JAM: s apretando sin moverse
let ray = null;

/** Curva de adherencia lateral: sube suave hasta el pico y cae a `tail` derrapando. */
function slipCurve(a, tail) {
  const x = a / ALPHA_PEAK;
  if (x < 1) return x * (1.5 - 0.5 * x * x);
  return lerp(1, tail, smoothstep(1, 4.5, x));
}

export class Vehicle {
  constructor(ctx, def, model, { isPlayer = false, name, x, z, y, heading = 0 }) {
    const { THREE, RAPIER, physics } = ctx, V3 = THREE.Vector3;
    this.ctx = ctx; this.def = def; this.id = def.id; this.model = model; this.isPlayer = isPlayer; this.name = name ?? (isPlayer ? 'TÚ' : def.driver);
    this.tune = makeTuning(def);
    ray ??= new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });

    // --- estado publico
    this.position = new V3(); this.quaternion = new THREE.Quaternion(); this.velocity = new V3(); this.angular = new V3(); this.forward = new V3(0, 0, 1); this.up = new V3(0, 1, 0); this.left = new V3(1, 0, 0);
    this.speed = 0; this.speedKmh = 0; this.rpm = 0.12; this.gear = 1; this.nitro = 0.6; this.nitroOn = false; this.airTime = 0;
    this.controls = { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: 0 };
    this.hp = 1; this.damage = { front: 0, rear: 0, left: 0, right: 0, engine: 0 }; this.smoke = 0; this.fire = 0;
    this.wrecked = false; this.inWater = false; this.ai = null; this.race = {}; this.drift = 0; this.slipAngle = 0;
    this.trackPos = { s: 0, lat: 0, dist: 0, hw: 8 };

    // --- estado interno
    this.pos = new V3(); this.rot = new THREE.Quaternion(); this.prevPos = new V3(); this.prevRot = new THREE.Quaternion(); // cur/prev del paso fijo
    this.preVel = new V3(); this.preAng = new V3(); this.com = new V3();
    this.steerIn = 0; this.betaF = 0; this.steerAngle = 0; this.shiftT = 0; this.stun = 0; this.tumble = 0; this.frozen = false; this.ghost = false; this.ghostT = 0;
    this.driftOn = 0; this.drownT = 0; this.flipT = 0; this.splashT = 0; this.waterDepth = 0; this.contacts = 0; this.powerScale = 1; this.gripScale = 1; this.surfTick = 0; this.brakeLight = 0; this.dirt = 0;
    this.lastHitBy = null; this.lastHitT = -99; this.airPeakV = 0; this.removed = false;
    this.safeS = null; this.safeY = 0; this.safeT = 0; this.hop = 0; this.hopS = 0; this.fallT = 0; this.ledgeT = 0; this.below = 0; // ultima calzada pisada y caida en curso
    this.jamT = this.jamX = this.jamZ = this.jamX0 = this.jamZ0 = 0;

    const t = this.tune;
    this.wheels = [0, 1, 2, 3].map((i) => {
      const front = i < 2, left = i % 2 === 0, radius = front ? def.radiusF : def.radiusR, node = model.wheels[i];
      return {
        front, left, radius, contact: false, surface: 'asphalt', slip: 0, point: new V3(), normal: new V3(0, 1, 0), load: 0, spin: 0, angle: 0, detached: false,
        ax: (left ? 1 : -1) * def.track / 2, az: front ? t.zF : t.zR, k: front ? t.kF : t.kR, c: front ? t.cF : t.cR, load0: front ? t.loadF : t.loadR,
        comp: t.xs, offset: 0, visual: 0, bend: 0, collider: null, driven: def.drive === 'AWD' ? (front ? 0.42 : 0.58) : front ? 0 : 1,
        node, restPos: node.position.clone(), restQuat: node.quaternion.clone(), restScale: node.scale.clone(), group: null, spinPhase: 0,
        rx: 0, ry: 0, rz: 0,
      };
    });

    // --- cuerpo
    const c = Math.cos(heading / 2), s = Math.sin(heading / 2), I = t.inertia;
    const desc = RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation({ x: 0, y: s, z: 0, w: c }).setCcdEnabled(true).setCanSleep(false)
      .setAdditionalMassProperties(def.mass, { x: 0, y: t.comH, z: t.comZ }, { x: I[0], y: I[1], z: I[2] }, { x: 0, y: 0, z: 0, w: 1 }).setAdditionalSolverIterations(2);
    this.body = physics.createRigidBody(desc);
    this.colliders = hullPoints(def, t).map((pts) => {
      const cd = RAPIER.ColliderDesc.convexHull(pts).setDensity(0).setFriction(0.22).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setRestitution(0.12)
        .setCollisionGroups(GROUPS.car).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(def.mass * 6);
      const col = physics.createCollider(cd, this.body);
      ctx.colliderInfo.set(col.handle, { kind: 'car', car: this });
      return col;
    });
    this.dmg = new DamageModel(ctx, this);
    this.readState(); this.prevPos.copy(this.pos); this.prevRot.copy(this.rot); this.interpolate(1); this.placeWheels(0); this.mark();
  }

  /** Rival tocado: humea, pierde fuerza y encaja el doble. */
  get weak() { return !this.isPlayer && !this.remot && this.hp < WEAK && !this.wrecked; }
  get speedAbs() { return Math.hypot(this.velocity.x, this.velocity.z); }

  /** Copia el estado del cuerpo tras el paso de fisica. */
  readState() {
    const b = this.body, p = b.translation(_t); this.pos.set(p.x, p.y, p.z);
    const q = b.rotation(_q); this.rot.set(q.x, q.y, q.z, q.w);
    const v = b.linvel(_t); this.velocity.set(v.x, v.y, v.z);
    const w = b.angvel(_t); this.angular.set(w.x, w.y, w.z);
    const { x, y, z, w: qw } = this.rot;
    this.left.set(1 - 2 * (y * y + z * z), 2 * (x * y + qw * z), 2 * (x * z - qw * y));
    this.up.set(2 * (x * y - qw * z), 1 - 2 * (x * x + z * z), 2 * (y * z + qw * x));
    this.forward.set(2 * (x * z + qw * y), 2 * (y * z - qw * x), 1 - 2 * (x * x + y * y));
    this.speed = this.velocity.dot(this.forward); this.speedKmh = Math.abs(this.speed) * 3.6;
    this.com.copy(this.pos).addScaledVector(this.up, this.tune.comH).addScaledVector(this.forward, this.tune.comZ);
    const tp = track.project(this.pos.x, this.pos.z, _proj), o = this.trackPos; o.s = tp.s; o.lat = tp.lat; o.dist = tp.dist; o.hw = tp.hw; o.y = tp.y;
  }

  // ------------------------------------------------------------------ paso fijo
  step(h) {
    const { ctx, tune: t, def, controls, pos, left: X, up: Y, forward: Z, velocity: v, angular: w, com, body } = this, m = def.mass, world = ctx.physics;
    let fx = 0, fy = 0, fz = 0, tx = 0, ty = 0, tz = 0; // fuerza y par respecto al centro de masas
    const push = (px, py, pz, ax, ay, az) => { const rx = px - com.x, ry = py - com.y, rz = pz - com.z; fx += ax; fy += ay; fz += az; tx += ry * az - rz * ay; ty += rz * ax - rx * az; tz += rx * ay - ry * ax; };
    const torque = (axis, k) => { tx += axis.x * k; ty += axis.y * k; tz += axis.z * k; };
    const stalled = this.wrecked || this.drownT > 1;

    this.stun = Math.max(0, this.stun - h / 0.8); this.tumble = Math.max(0, this.tumble - h);

    // --- mandos: el freno hace de marcha atras cuando el coche esta casi parado
    let throttle = stalled ? 0 : clamp(controls.throttle, 0, 1), brake = clamp(controls.brake, 0, 1), hand = this.wrecked ? 0.7 : clamp(controls.handbrake, 0, 1), reverse = 0;
    const vz = v.dot(Z), vx = v.dot(X), vy = v.dot(Y), planar = Math.hypot(vx, vz);
    const rev = this.isPlayer ? Math.max(throttle, ctx.game?.rawThrottle ?? 0) : throttle;
    if (this.frozen) { throttle = 0; brake = 1; hand = 1; }
    else if (!stalled) {
      if (brake > 0.05 && throttle < 0.05 && vz < 1.2) { reverse = brake; brake = 0; }
      else if (throttle > 0.05 && vz < -1.2) { brake = throttle; throttle = 0; }
      else if (throttle < 0.05 && brake < 0.05 && planar < (FALLS && Math.max(Math.abs(Z.y), Math.abs(X.y)) > 0.078 ? 1.5 : 0.5)) brake = 0.6; // sujecion en parado; en cuesta fuerte los pesados se escapaban
    }
    this.brakeLight = brake > 0.05 && !this.wrecked ? 1 : 0;

    // --- direccion: limite segun velocidad (lo que los neumaticos aguantan) y contravolante asistido
    const muA = t.mu * def.grip, sp2 = Math.max(vz * vz, 1);
    const maxSteer = Math.min(t.steerMax, Math.atan((def.wheelbase * 1.05 * muA * G) / sp2) + 0.085);
    const target = clamp(controls.steer, -1, 1), rate = Math.abs(target) < Math.abs(this.steerIn) || target * this.steerIn < 0 ? 9 : lerp(6.5, 4.2, clamp(planar / 45, 0, 1));
    this.steerIn += clamp(target - this.steerIn, -rate * h, rate * h);
    this.maxSteer = maxSteer; this.yawMax = Math.max(0.3, (Math.abs(vz) * Math.tan(maxSteer)) / def.wheelbase);
    const beta = planar > 3 ? Math.atan2(vx, Math.abs(vz)) : 0; // angulo de deriva: + = la velocidad cae a la izquierda del morro
    this.slipAngle = beta;
    let delta = -this.steerIn * maxSteer;
    if (vz > 4) delta += beta * 0.72 * smoothstep(0.07, 0.3, Math.abs(beta));
    delta += (this.damage.left - this.damage.right) * 0.035 + (this.wheels[0].bend + this.wheels[1].bend) * 0.05; // direccion torcida
    delta = clamp(delta, -t.steerMax * 1.15, t.steerMax * 1.15);
    this.steerAngle = delta;

    // --- motor y cambio
    let drive = 0;
    const nitro = this.nitroOn = !stalled && !this.frozen && controls.nitro > 0.5 && this.nitro > 0 && throttle > 0.3;
    if (nitro) this.nitro = Math.max(0, this.nitro - h / 3.6); else if (!this.wrecked) this.nitro = Math.min(1, this.nitro + h * (0.022 + 0.09 * this.drift));
    const topMul = nitro ? 1.22 : 1, tops = t.gearTop;
    if (this.gear >= 1) {
      const g = this.gear, top = tops[g - 1] * (g === t.gears ? topMul : 1);
      if (this.shiftT > 0) this.shiftT -= h;
      else if (g < t.gears && vz > top * 0.965 && this.contacts > 1) this.shift(g + 1);
      else if (g > 1 && vz < tops[g - 2] * 0.7) this.shift(g - 1);
    }
    if (reverse && this.gear !== -1) this.shift(-1); else if (!reverse && throttle && this.gear < 1) this.shift(1);
    const gTop = this.gear < 0 ? 14 : tops[this.gear - 1] * (this.gear === t.gears ? topMul : 1);
    const wheelRpm = Math.abs(vz) / gTop, spinRpm = (this.wheels[2].spin * this.wheels[2].radius) / gTop;
    const health = (1 - 0.32 * this.damage.engine) * this.powerScale * (this.weak ? 0.72 : 1);
    if (throttle > 0) {
      const r = Math.max(wheelRpm, 0.5 * throttle * smoothstep(9, 0, vz) + 0.05); // embrague patinando al arrancar
      drive = r > 1.03 ? 0 : (t.power * powerCurve(Math.min(r, 1)) * throttle * health * (nitro ? 1.6 : 1)) / Math.max(vz, 4);
      if (this.shiftT > 0) drive *= 0.3;
      if (planar > 2) drive *= 1 - 0.55 * smoothstep(0.45, 1.1, Math.abs(beta)) * (1 - 0.4 * this.driftOn); // cruzado de mas: corta gas
    } else if (reverse) drive = vz < -13 ? 0 : -reverse * m * 5.5;
    const rpmGoal = stalled ? 0 : this.frozen ? 0.12 + 0.8 * rev : this.shiftT > 0 ? 0.55 : clamp(Math.max(wheelRpm, this.contacts ? 0 : 0.95 * throttle, Math.min(spinRpm, 1), 0.12 + 0.45 * throttle * smoothstep(9, 0, vz)), 0.12, 1);
    this.rpm += (rpmGoal - this.rpm) * Math.min(1, h * (this.shiftT > 0 ? 22 : 12));

    // --- suspension
    const up0 = 0.45, wl = this.wheels; let contacts = 0;
    for (let i = 0; i < 4; i++) {
      const o = wl[i]; o.contact = false; o.load = 0;
      if (o.detached) continue;
      // origen del rayo: por encima del centro de la rueda en reposo
      const ly = o.radius + up0, ox = pos.x + X.x * o.ax + Y.x * ly + Z.x * o.az, oy = pos.y + X.y * o.ax + Y.y * ly + Z.y * o.az, oz = pos.z + X.z * o.ax + Y.z * ly + Z.z * o.az;
      ray.origin.x = ox; ray.origin.y = oy; ray.origin.z = oz; ray.dir.x = -Y.x; ray.dir.y = -Y.y; ray.dir.z = -Y.z;
      const maxL = ly + t.travel[1] + 0.02, hit = world.castRayAndGetNormal(ray, maxL, true, undefined, GROUPS.wheelRay, undefined, body);
      const d = hit ? hit.timeOfImpact : maxL;
      o.offset = clamp(ly - d, -t.travel[1], t.travel[0] + 0.05); // subida de la rueda respecto al reposo
      if (!hit) { o.comp = 0; continue; }
      const n = hit.normal, nY = n.x * Y.x + n.y * Y.y + n.z * Y.z;
      if (nY < 0.35) { o.comp = 0; continue; }
      const px = ox - Y.x * d, py = oy - Y.y * d, pz = oz - Y.z * d;
      o.point.set(px, py, pz); o.normal.set(n.x, n.y, n.z); o.collider = hit.collider;
      const rx = px - com.x, ry = py - com.y, rz = pz - com.z;
      o.vx = v.x + w.y * rz - w.z * ry; o.vy = v.y + w.z * rx - w.x * rz; o.vz = v.z + w.x * ry - w.y * rx;
      const vn = o.vx * n.x + o.vy * n.y + o.vz * n.z;
      o.comp = Math.max(0, t.xs + ly - d);
      if (o.comp <= 0) continue;
      let F = o.k * o.comp - o.c * (vn < 0 ? t.damp[0] : t.damp[1]) * clamp(vn, -6, 6);
      const over = ly - d - t.travel[0]; if (over > 0) F += o.k * 7 * over - Math.min(0, vn) * o.c * 0.8; // tope progresivo
      o.F = clamp(F, 0, o.load0 * 9); o.contact = true; contacts++;
    }
    for (let a = 0; a < 4; a += 2) if (wl[a].contact && wl[a + 1].contact) {
      const d = (wl[a].comp - wl[a + 1].comp) * wl[a].k * t.arb; wl[a].F = Math.max(0, wl[a].F + d); wl[a + 1].F = Math.max(0, wl[a + 1].F - d);
    }
    for (let i = 0; i < 4; i++) { const o = wl[i]; if (o.contact) { o.load = o.F; push(o.point.x, o.point.y, o.point.z, o.normal.x * o.F, o.normal.y * o.F, o.normal.z * o.F); } }

    // --- superficies (una rueda por paso basta)
    const si = this.surfTick = (this.surfTick + 1) & 3, sw = wl[si];
    if (sw.contact) sw.surface = this.surfaceUnder(sw);

    // --- neumaticos
    const cs = Math.cos(delta), sn = Math.sin(delta), moon = Math.min(1, Math.abs(this.ctx.physics.gravity.y) / 9.81), gripAll = moon ** -0.55 * (1 - 0.6 * this.stun) * this.gripScale * (1 + 0.08 * Math.min(1, (planar / 60) ** 2)) * (this.wrecked ? 0.7 : 1);
    let driftSum = 0, latF = 0, gripF = 0; // fuerza lateral conseguida y la maxima que da el suelo
    for (let i = 0; i < 4; i++) {
      const o = wl[i];
      if (!o.contact) { o.slip *= 0.9; if (throttle > 0.3 && o.driven) o.spin += (gTop / o.radius * 0.9 - o.spin) * 4 * h; else o.spin *= 1 - 0.4 * h; continue; }
      const n = o.normal, N = o.load;
      // direccion de rodadura proyectada en el plano de contacto
      let dx = Z.x, dy = Z.y, dz = Z.z;
      if (o.front) { dx = Z.x * cs + X.x * sn; dy = Z.y * cs + X.y * sn; dz = Z.z * cs + X.z * sn; }
      const dn = dx * n.x + dy * n.y + dz * n.z; dx -= n.x * dn; dy -= n.y * dn; dz -= n.z * dn;
      const dl = 1 / Math.hypot(dx, dy, dz); dx *= dl; dy *= dl; dz *= dl;
      const lx = n.y * dz - n.z * dy, ly = n.z * dx - n.x * dz, lz = n.x * dy - n.y * dx; // izquierda en el plano
      const vl = o.vx * dx + o.vy * dy + o.vz * dz, vs = o.vx * lx + o.vy * ly + o.vz * lz;
      const S = track.SURFACES[o.surface], loose = 1 - S.grip;
      const mu = muA * (1 - loose * (0.72 - 0.5 * Math.min(t.offroad, S.tope ?? 1))) * gripAll * (o.front ? 1 : t.rear) * lerp(1.06, 0.94, clamp(N / o.load0 / 2, 0, 1));
      const Fmax = mu * N, mw = (m * o.load0) / (2 * (t.loadF + t.loadR));
      const cancelS = -(vs + -G * ly * h) * (mw / h) * 0.85, cancelL = -(vl + -G * dy * h) * (mw / h) * 0.85; // fuerza que anula la velocidad en un paso
      let Fl = 0, Fs = 0, slip = 0;
      const locked = hand > 0.4 && !o.front;
      if (locked && planar > 1) {
        // rueda bloqueada: rozamiento opuesto a la velocidad, la zaga se va
        const vv = Math.hypot(vl, vs) + 0.01, mk = Fmax * 0.72;
        Fl = (-vl / vv) * mk; Fs = (-vs / vv) * mk * 1.25; slip = clamp(vv / 6, 0, 1); o.spin *= 0.8;
      } else {
        let want = 0, ratio = 0;
        const FmaxL = Fmax * (1.12 + loose * 0.7) * (brake > 0 ? lerp(1, t.brakeGrip, brake) : 1); // lo suelto cede de lado, pero las palas de la rueda empujan
        if (o.driven && drive) want += (drive * o.driven) / 2;
        const bf = brake * t.brake * N * lerp(1, S.grip, 0.7) * (o.front ? 1.05 : 0.95) * (locked ? 1.4 : 1);
        if (bf > 0) want += clamp(cancelL, -bf, bf);
        else if (!throttle && !reverse) want += clamp(cancelL, -N * 0.045, N * 0.045); // retencion y rodadura
        ratio = Math.abs(want) / (FmaxL + 1);
        Fl = clamp(want, -FmaxL, FmaxL);
        const a = Math.atan2(Math.abs(vs), Math.abs(vl) + 1.6), curve = slipCurve(a, t.slide) * Fmax;
        // la traccion y la frenada roban agarre lateral, pero menos que en la realidad: se puede dirigir frenando
        const rl = Math.min(1, ratio), avail = Math.sqrt(1 - (bf > 0 ? 0.45 : lerp(0.35, 0.62, this.driftOn)) * rl * rl);
        const dyn = -Math.sign(vs) * Math.min(curve * avail, Math.abs(vs) * (mw / h) * 0.7);
        const low = clamp(cancelS, -Fmax, Fmax);
        Fs = lerp(low, dyn, smoothstep(0.3, 1.6, planar));
        const wheelspin = Math.max(0, ratio - 1);
        slip = clamp(Math.max((a - ALPHA_PEAK * 1.15) / 0.35 * smoothstep(3, 8, planar), wheelspin * 1.6, bf > 0 && ratio > 0.85 ? (ratio - 0.85) * 1.5 * smoothstep(2, 10, Math.abs(vl)) : 0), 0, 1);
        const spinGoal = vl / o.radius + Math.sign(want) * wheelspin * 28 * (bf > 0 ? -0.2 : 1);
        o.spin += (spinGoal - o.spin) * Math.min(1, h * 25);
      }
      // arrastre de la superficie (la arena frena; los coches de playa apenas lo notan)
      const drag = S.drag * (1 - 0.6 * t.offroad) * 0.32;
      if (drag > 0 && planar > 0.5) { Fl -= vl * mw * drag; Fs -= vs * mw * drag * 0.4; }
      o.slip += (slip - o.slip) * Math.min(1, h * 20); driftSum += o.front ? 0 : o.slip;
      // punto de aplicacion elevado: menos balanceo y cabeceo que en la realidad
      const hgt = (com.x - o.point.x) * n.x + (com.y - o.point.y) * n.y + (com.z - o.point.z) * n.z, kr = hgt * (1 - t.roll), kp = hgt * 0.45;
      push(o.point.x + n.x * kr, o.point.y + n.y * kr, o.point.z + n.z * kr, lx * Fs, ly * Fs, lz * Fs); latF += Fs; gripF += Fmax;
      push(o.point.x + n.x * kp, o.point.y + n.y * kp, o.point.z + n.z * kp, dx * Fl, dy * Fl, dz * Fl);
    }

    // --- asistencias de guiñada: entrada en curva viva, derrape sostenible y sin trompos
    const yaw = w.dot(Y), Iy = t.inertia[1];
    // el derrape se pide (freno de mano o contravolante brusco) y se mantiene con gas y volante; si no, el coche vuelve solo a su sitio
    if (hand > 0.4 && planar > 7) this.driftOn = 1;
    else { const keep = throttle > 0.3 && Math.abs(beta) > 0.14 && Math.abs(this.steerIn) > 0.15; this.driftOn = Math.max(0, this.driftOn - h * (keep ? 0.12 : 1.8)); }
    const drifting = smoothstep(0.12, 0.35, Math.abs(beta)) * (contacts > 1 ? 1 : 0);
    this.drift += ((planar > 8 ? drifting : 0) - this.drift) * Math.min(1, h * 8);
    if (contacts >= 2 && vz > 3 && !this.wrecked) {
      let rMax = Math.min((vz * Math.tan(maxSteer)) / def.wheelbase, (1.08 * muA * G * gripAll) / Math.max(vz, 4));
      this.yawMax = rMax; let gain = 2.6;
      if (hand > 0.4) { rMax *= 1.75; gain = 4.2; } else if (drifting > 0) rMax *= 1 + 0.25 * drifting;
      let goal = -this.steerIn * rMax;
      const align = hand > 0.4 ? 0.15 : this.steerIn * beta > 0 ? lerp(1.2, 0.45, this.driftOn) : 1.7;
      // la deriva se filtra: realimentada en crudo invertia el objetivo y el giro se apagaba a media curva
      this.betaF += (beta - this.betaF) * Math.min(1, h / 0.12); goal += lerp(this.betaF, beta, hand > 0.4 || this.steerIn * beta <= 0 ? 1 : this.driftOn) * align;
      const lim = hand > 0.4 ? 0.95 : lerp(0.3, 0.62, this.driftOn); if (Math.abs(beta) > lim) { goal += (beta - Math.sign(beta) * lim) * 5; gain = 5; }
      const fade = smoothstep(3, 9, vz) * (1 - this.stun) * (contacts / 4), calm = hand > 0.4 ? 0 : (1 - drifting) * (1 - this.driftOn) * fade;
      torque(Y, clamp((goal - yaw) * gain, -7, 7) * Iy * fade);
      if (calm > 0 && this.steerIn) {
        // al entrar en curva el morro no gira mas de lo sostenible, y el empuje lateral llega sin esperar a que la zaga derive
        const dir = -Math.sign(this.steerIn), over = yaw * dir - this.yawMax * 0.98; if (over > 0) torque(Y, -dir * Math.min(over * 60, 20) * Iy * calm);
        const want = Math.min(Math.abs(this.steerIn) * this.yawMax * vz * 0.96 * m, gripF * 0.96) * (1 - 0.3 * brake), add = clamp(want - latF * dir, 0, gripF) * dir * calm; fx += X.x * add; fy += X.y * add; fz += X.z * add;
      }
    }

    // --- aire
    if (contacts === 0) {
      this.airTime += h; this.airPeakV = Math.min(this.airPeakV, v.y);
      if (this.airTime > 0.12 && this.tumble <= 0 && !this.wrecked && Y.y > 0.1) {
        // tiende a caer plano, siguiendo la pendiente del suelo; se puede corregir con los mandos
        const I = t.inertia, cx = -Y.z, cz = Y.x; // Y x arriba: eje que endereza el coche
        torque(Z, ((cx * Z.x + cz * Z.z) * 9 - w.dot(Z) * 2.6 + this.steerIn * 0.8) * I[2]);
        torque(X, ((cx * X.x + cz * X.z) * 5 - w.dot(X) * 2.2) * I[0]);
        torque(Y, (-this.steerIn * 0.9 - yaw * 0.8) * Iy);
      }
    } else {
      if (this.airTime > 0.35) ctx.events.emit('car:land', { car: this, airTime: this.airTime, speed: Math.max(0, -this.airPeakV) });
      if (contacts > 1) { this.airTime = 0; this.airPeakV = 0; }
      // antivuelco: endereza cuando se levanta de un lado
      if (contacts < 4 && Y.y < 0.96 && Y.y > 0.25 && this.tumble <= 0 && !this.wrecked) {
        torque(Z, ((-Y.z * Z.x + Y.x * Z.z) * 11 - w.dot(Z) * 1.8) * t.inertia[2]);
      }
    }

    // --- aire y agua
    const sp = Math.hypot(v.x, v.y, v.z), cd = t.cd * sp;
    fx -= v.x * cd; fy -= v.y * cd * 0.4; fz -= v.z * cd;
    if (contacts > 1) { const df = 0.12 * m * G * Math.min(1, (planar / 60) ** 2); fx -= Y.x * df; fy -= Y.y * df; fz -= Y.z * df; }
    this.water(h, m, (ax, ay, az) => { fx += ax; fy += ay; fz += az; });
    if (this.waterDepth > 0.3) { tx -= w.x * Iy * 1.5; ty -= w.y * Iy * 0.8; tz -= w.z * Iy * 1.5; }

    this.contacts = contacts;
    this.preVel.copy(v); this.preAng.copy(w);
    _f.x = fx * h; _f.y = fy * h; _f.z = fz * h; _tq.x = tx * h; _tq.y = ty * h; _tq.z = tz * h;
    if (Number.isFinite(_f.x + _f.y + _f.z + _tq.x + _tq.y + _tq.z)) { body.applyImpulse(_f, true); body.applyTorqueImpulse(_tq, true); }
  }

  shift(g) { if (this.gear === g) return; this.gear = g; this.shiftT = 0.13; this.ctx.events.emit('car:gear', { car: this, gear: g }); }

  surfaceUnder(o) {
    const p = o.point, info = this.ctx.colliderInfo.get(o.collider?.handle), kind = info?.kind;
    if (info?.surface) return info.surface;
    if (kind === 'prop' || kind === 'static' || kind === 'ramp') return 'paving';
    const s = track.surfaceAt(p.x, p.z);
    // bajo el puente surfaceAt responde por la calzada de arriba
    if (s === 'asphalt' && this.pos.y < this.trackPos.y - 2.5) return !track.MAR || track.LLOC && p.y > 2 ? track.DEF.neu ? 'snow' : 'dirt' : p.y < 0 ? 'water' : 'wetSand';
    return s;
  }

  water(h, m, force) {
    const { pos, velocity: v, ctx } = this;
    let depth = 0;
    if (track.MAR && pos.y < 2.2 && pos.z > track.coastZ(pos.x) - 14) depth = (ctx.ocean?.heightAt?.(pos.x, pos.z) ?? 0) - pos.y;
    else if (AIGUA) { const y = AIGUA(pos.x, pos.z); if (y !== null) depth = y - 0.15 - pos.y; }
    this.waterDepth = depth = Math.max(0, depth); this.inWater = depth > 0.22;
    if (depth > 0.02) {
      const sp = this.speedAbs, k = Math.min(depth, 1.5);
      const c = m * k * (0.55 + 0.045 * sp);
      force(-v.x * c, -v.y * c * 0.8 + m * G * Math.min(0.8, depth * 0.42), -v.z * c);
      this.splashT -= h;
      if (sp > 4 && this.splashT <= 0) { this.splashT = 0.12; ctx.events.emit('car:splash', { car: this, position: this.com, speed: sp }); }
    }
    this.drownT = depth > 1.2 ? this.drownT + h : Math.max(0, this.drownT - h * 1.5);
  }

  /** Tras el paso: estado nuevo, vigilancia de vuelcos, ahogos y caidas. */
  postStep(h) {
    this.prevPos.copy(this.pos); this.prevRot.copy(this.rot);
    this.readState();
    const sp = this.velocity.length();
    if (!Number.isFinite(this.pos.x + sp) || this.pos.y < -25) { this.recover(); return; }
    if (this.remot) return; // de vuelcos y caidas ya se encarga su dueño, en su aparato
    if (sp > 95) { const k = 95 / sp; this.body.setLinvel({ x: this.velocity.x * k, y: this.velocity.y * k, z: this.velocity.z * k }, true); }
    const wl = this.angular.length(); if (wl > 9) { const k = 9 / wl; this.body.setAngvel({ x: this.angular.x * k, y: this.angular.y * k, z: this.angular.z * k }, true); }
    if (this.wrecked) return;
    this.flipT = this.up.y < 0.4 && sp < 5 ? this.flipT + h : 0;
    if (AIGUA && this.drownT > BANY) { this.applyDamage(0.08, null, null, null); this.fell(true); return; }
    if (this.flipT > 1.8 || this.drownT > 2.4) this.recover();
    if (FALLS) { this.watchFall(h); if (this.isPlayer) this.watchJam(h); }
    if (this.ghostT > 0 && (this.ghostT -= h) <= 0) { if (this.overlapsCar() || this.ctx.props?.tren?.toca(this, 0.3)) this.ghostT = 0.25; else this.setGhost(false); }
  }

  /** Da por buena la calzada que pisa (o sobre la que lo acaban de poner). */
  mark(tp = this.trackPos) { this.safeS = tp.s; this.safeY = tp.y; this.safeT = this.ctx.time.t; this.hop = 0; this.hopS = tp.s; this.fallT = this.ledgeT = this.below = this.sotaT = this.sotaL = this.sotaA = this.sotaB = 0; }
  /** Caidas de los mapas de montana: el coche que acaba muy por debajo de la carretera, o en otro tramo sin haber ido por un
   *  atajo, vuelve a donde se salio. Asi caerse nunca adelanta. */
  watchFall(h) {
    const tp = this.trackPos, ds = gapS(tp.s, this.hopS); this.hopS = tp.s; if (Math.abs(ds) > HOP) this.hop = gapS(this.hop + ds, 0); // en un circuito en anillo la calzada mas cercana puede saltar de lado a lado: sin envolver, la suma acaba en una vuelta de mas
    const road = this.contacts > 1 && Math.abs(tp.lat) < tp.hw + 1 && tp.dist < tp.hw + 1 && Math.abs(this.pos.y - tp.y) < 1.5;
    const cut = Math.abs(this.hop) > HOP && Math.abs(this.hop) < CUT && JOC.atajos.some((z) => track.inRange(this.safeS, track.ZONES[z], JOC.margen) && track.inRange(tp.s, track.ZONES[z], JOC.margen)), same = cut || Math.abs(this.hop) <= HOP;
    if (road && same) { this.mark(); return; }
    this.below = Math.max(0, (cut ? Math.min(this.safeY, tp.y) : this.safeY) - this.pos.y);
    const ferm = (this.contacts > 0 || this.airTime < 2.5) && (track.ferm(this.pos.x, this.pos.z) || !!JOC.parque?.some(([a, b, c, d]) => this.pos.x > a && this.pos.x < b && this.pos.z > c && this.pos.z < d)); // un bote por el atajo no es una caida
    this.fallT = this.below > JOC.caida && !ferm || (road && !same) ? this.fallT + h : 0; this.ledgeT = this.below > LEDGE && !ferm ? this.ledgeT + h : 0;
    if (this.fallT > 0.3 || this.ledgeT > (this.isPlayer ? 4 : 2)) this.fell(); else if (JOC.sota && this.isPlayer) this.watchSota(h, ds, ferm);
  }
  /** Al pie de un muro largo del que no se sube (JOC.sota), en el mismo tramo de carretera del que se salio. */
  get alPeu() { const S = JOC.sota, tp = this.trackPos; return !!S && this.isPlayer && Math.abs(this.hop) <= HOP && Math.abs(tp.lat) > tp.hw + 2 && tp.y - this.pos.y > S.y && S.trams.some((r) => track.inRange(tp.s, r)); }
  /** Alli no hay caida que lo delate y la salida puede quedar a medio kilometro. Se cuenta el tiempo perdido: el que pasa menos el que costaria, a S.v m/s, lo
   *  que avanza por donde aun no habia pasado. Quien va decidido hacia una punta no ve la grua; quien se restriega contra el muro o va y viene, si. */
  watchSota(h, ds, ferm) {
    const l = this.sotaL += ds, nou = Math.max(l - this.sotaB, this.sotaA - l, 0); this.sotaA = Math.min(this.sotaA, l); this.sotaB = Math.max(this.sotaB, l);
    this.sotaT = Math.max(0, this.sotaT + (ferm || !this.alPeu ? -h : h - nou / JOC.sota.v)); if (this.sotaT > JOC.sota.t) this.fell(false, this.trackPos.s); // lo recorrido por abajo ya le ha costado lo suyo: sube a la altura por la que iba
  }
  /** Varado de pie en un pretil, un escalon o un hueco del monte (sin vuelco ni caida que lo delate): tras apretar un rato sin moverse viene la grua,
   *  como si la pidiera. Con un coche o el tren encima no cuenta (es una pelea), ni con el freno de mano (es quemar rueda). */
  watchJam(h) {
    const c = this.controls, x = this.pos.x - this.jamX, z = this.pos.z - this.jamZ;
    if (x * x + z * z > 36) { // se olvida poco a poco (en un hueco de diez metros se va y viene sin salir) y de golpe si avanza, aunque sea despacio
      const u = this.pos.x - this.jamX0, w = this.pos.z - this.jamZ0; this.jamT *= u * u + w * w > 90 ? 0 : 0.6; this.jamX0 = this.jamX; this.jamZ0 = this.jamZ; this.jamX = this.pos.x; this.jamZ = this.pos.z;
    }
    if (this.frozen || this.speedAbs > 3 || Math.max(c.throttle, c.brake) < 0.3 || c.handbrake > 0.3 || this.overlapsCar() || this.ctx.props?.tren?.toca(this, 0.5)) return;
    if ((this.jamT += h) > JAM) { this.jamT = 0; this.ctx.events.emit('action:recover'); }
  }
  /** Despenado o hundido en el lago (agua): avisa (by: quien lo echo) y lo devuelve a la calzada, un poco antes de donde se salio o en `at`. */
  fell(agua = false, at = null) {
    const { ctx } = this, by = this.lastHitBy && !this.lastHitBy.removed && this.lastHitT > this.safeT - 3 ? this.lastHitBy : null, from = this.safeS;
    ctx.events.emit('car:fell', { car: this, by, position: this.pos.clone(), drop: this.below, s: from, agua });
    if (by?.isPlayer) this.applyDamage(0.15, null, null, by); // al rival despenado el viaje le sale caro
    if (!this.wrecked) this.recover(at ?? track.wrapS((from ?? this.trackPos.s) - 8));
  }

  overlapsCar() {
    for (const o of this.ctx.vehicles?.list ?? []) if (o !== this && !o.removed) {
      const r = (o.def.length + this.def.length) * 0.52; if (this.pos.distanceToSquared(o.pos) < r * r) return true;
    }
    return false;
  }

  // ------------------------------------------------------------------ por frame
  interpolate(a) {
    this.position.lerpVectors(this.prevPos, this.pos, a); this.quaternion.slerpQuaternions(this.prevRot, this.rot, a);
    this.model.root.position.copy(this.position); this.model.root.quaternion.copy(this.quaternion);
  }

  placeWheels(dt) {
    const e = this._e ??= new this.ctx.THREE.Euler(0, 0, 0, 'YZX'), k = dt ? 1 - Math.exp(-dt * 40) : 1;
    for (const o of this.wheels) {
      if (o.detached) continue;
      o.visual += (o.offset - o.visual) * k;
      o.spinPhase = (o.spinPhase + o.spin * dt) % (Math.PI * 2);
      const n = o.node; n.position.copy(o.restPos); n.position.y += o.visual;
      e.set(o.spinPhase, (o.front ? this.steerAngle : 0) + o.bend * 0.6, o.bend * (o.left ? -0.45 : 0.45));
      n.quaternion.setFromEuler(e).multiply(o.restQuat);
    }
  }

  // ------------------------------------------------------------------ ordenes
  setPose(x, y, z, heading) {
    this.salts = (this.salts ?? 0) + 1; // por la red: que el otro lo recoloque en vez de arrastrarlo hasta aqui
    const b = this.body, s = Math.sin(heading / 2), c = Math.cos(heading / 2), o = { x: 0, y: 0, z: 0 };
    b.setTranslation({ x, y, z }, true); b.setRotation({ x: 0, y: s, z: 0, w: c }, true); b.setLinvel(o, true); b.setAngvel(o, true);
    this.steerIn = this.betaF = 0; this.drownT = this.flipT = this.stun = this.tumble = this.airTime = this.airPeakV = 0; if (this.gear !== 1) this.gear = 1;
    this.readState(); this.prevPos.copy(this.pos); this.prevRot.copy(this.rot); this.interpolate(1); this.mark();
  }
  /** Devuelve el coche al centro del circuito, mirando en el sentido de la carrera. En la montana, si esta en un tramo que no
   *  es el suyo o por debajo de la carretera, a la ultima calzada que piso: la grua tampoco adelanta. */
  recover(at) {
    const tp = this.trackPos, lost = FALLS && this.safeS != null && (Math.abs(this.hop) > HOP || (tp.y - this.pos.y > 3 && gapS(tp.s, this.safeS) > 10 && !this.alPeu));
    let s = at ?? (lost ? this.safeS : Number.isFinite(tp.s) ? tp.s : track.START_S); const others = this.ctx.vehicles?.list ?? [];
    for (const p of this.ctx.props?.passos ?? []) if (Math.abs(gapS(s, p.s)) < p.half + 12) s = track.wrapS(p.s - p.half - 13); // la grua no deja a nadie en la via
    for (const r of this.ctx.props?.ramps ?? []) if (r.falca) { const q = track.project(r.x, r.z, {}), d = gapS(s, q.s); if (Math.abs(q.lat) < q.hw && d > -9 && d < r.length + 9) s = track.wrapS(q.s - 16); } // ni encima de una rampa de media calzada, de la que no se arranca
    let best = 0, bd = -1, bs = s;
    for (const ds of [0, 7, -7]) for (const l of [0, 3, -3]) {
      const p = track.sample(s + ds, l); let d = 99;
      for (const o of others) if (o !== this) d = Math.min(d, Math.hypot(o.pos.x - p.x, o.pos.z - p.z));
      if (d > bd + 1.5) { bd = d; best = l; bs = s + ds; }
    }
    const p = track.sample(bs, best);
    this.setPose(p.x, p.y + 0.35, p.z, p.heading);
    if (!this.wrecked) { this.setGhost(true); this.ghostT = 1.6; }
    if (this.ai) this.ai.markP = 0;
    this.ctx.events.emit('car:recovered', { car: this });
  }
  setGhost(on) { this.ghost = !!on; this.ghostT = 0; for (const c of this.colliders) c.setCollisionGroups(on ? GROUPS.carGhost : GROUPS.car); }
  freeze(on) { this.frozen = !!on; }
  repair(f = 1) { this.dmg.repair(f); }
  applyDamage(amount, point, dir, source) { this.dmg.apply(amount, point, dir, source); }

  dispose() {
    this.removed = true; this.dmg.dispose();
    for (const c of this.colliders) this.ctx.colliderInfo.delete(c.handle);
    this.ctx.physics.removeRigidBody(this.body); this.model.root.removeFromParent(); this.model.dispose?.(); // sin esto, cada carrera dejaba en la GPU las geometrias de seis coches
  }
}
