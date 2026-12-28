// Daño de un coche: vida, zonas, abolladuras, piezas que se aflojan y se arrancan, cristales, destrozo y reparacion.
import { clamp, smoothstep } from '../../core/noise.js';
import { Deformer } from './deform.js';

const FIXED = /^(body|chassis|cabin|frame|interior|driver|under|floor|glass|motor|engine|lod)/i;
const WHEEL_NAMES = ['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR'];

export class DamageModel {
  constructor(ctx, car) {
    this.ctx = ctx; this.car = car; const { THREE } = ctx, m = car.model, root = m.root, V = THREE.Vector3;
    this.lp = new V(); this.ln = new V(); this.tmp = new V(); this.q = new THREE.Quaternion(); this.bend = null;
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), rel = new THREE.Matrix4(), box = new THREE.Box3(), pinv = new THREE.Matrix4(), b2 = new THREE.Box3();
    this.deformer = new Deformer(THREE, m.deformables ?? [], car.id, m.resetDeform);
    // piezas arrancables con su bisagra
    this.parts = [];
    for (const [name, o] of Object.entries(m.parts ?? {})) {
      if (!o?.isObject3D || FIXED.test(name)) continue;
      box.makeEmpty(); pinv.copy(o.matrixWorld).invert();
      o.traverse((c) => { if (c.isMesh) { c.geometry.computeBoundingBox(); b2.copy(c.geometry.boundingBox).applyMatrix4(rel.multiplyMatrices(pinv, c.matrixWorld)); box.union(b2); } });
      if (box.isEmpty()) continue;
      const center = box.getCenter(new V()), half = box.getSize(new V()).multiplyScalar(0.5);
      const cRoot = center.clone().applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld));
      const type = /hood|bonnet|capo/i.test(name) ? 'hood' : /trunk|boot|tail/i.test(name) ? 'trunk' : /door/i.test(name) ? 'door' : /bumper|plow|pala|ram/i.test(name) ? 'bumper' : 'other';
      const side = Math.sign(cRoot.x) || 1, pivot = center.clone();
      if (type === 'hood') pivot.z -= half.z; else if (type === 'trunk') pivot.z += half.z; else if (type === 'door') { pivot.z += half.z; } else pivot.x += half.x * 0.95;
      this.parts.push({ name, o, type, side, center, half, cRoot, pivot, parent: o.parent, pos0: o.position.clone(), quat0: o.quaternion.clone(), scale0: o.scale.clone(), hp: 1, loose: false, gone: false, ang: 0, av: 0, looseT: 0, debris: null, back: 0,
        meshes: this.deformer.items.filter((it) => { let p = it.mesh; while (p) { if (p === o) return true; p = p.parent; } return false; }) });
    }
    this.glass = (m.glass ?? []).map((o) => { o.geometry.computeBoundingBox(); return { o, broken: false, c: o.geometry.boundingBox.getCenter(new V()).applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld)) }; });
    this.wheelDebris = [null, null, null, null];
    this.engineAhead = (m.engine ? this.tmp.setFromMatrixPosition(m.engine.matrixWorld).applyMatrix4(inv).z : 1) >= 0;
    this.burnT = 0;
  }

  /** Punto y direccion globales -> ejes del coche (pose fisica). */
  local(point, dir) {
    const { car } = this; this.q.copy(car.rot).invert();
    this.lp.copy(point).sub(car.pos).applyQuaternion(this.q); this.ln.copy(dir).normalize().applyQuaternion(this.q);
  }

  /** Golpe fisico: dv = cambio de velocidad sufrido (m/s); share: cuanto le toca (el que embiste sufre menos); min: m/s que no hacen daño; gain y cap: factor y tope de vida del golpe. */
  hit(point, dir, dv, share, by, { broad = 1, min = 2.2, gain = 1, cap = 1 } = {}) {
    const { car } = this, armor = car.def.armor; if (dv < 1.2) return;
    const amount = car.wrecked ? 0 : Math.min(cap, (0.0044 * Math.max(0, dv - min) ** 1.28 * share * gain) / armor);
    this.local(point, dir);
    const soft = dv * (0.45 + 0.55 * Math.min(share, 1.3)) / Math.sqrt(armor);
    this.queueDent(clamp((soft - 0.8) * 0.0175, 0, 0.36), clamp(0.42 + soft * 0.022, 0.4, 1.05) * broad);
    this.hurtParts(soft); this.lose(amount, by);
  }
  /** Daño pedido por otros modulos: `amount` en fraccion de vida antes de blindaje. */
  apply(amount, point, dir, source) {
    const { car } = this;
    if (point && dir) { this.local(point, dir); const k = amount * 40; this.queueDent(clamp(amount * 0.8, 0, 0.3), 0.5 + amount); this.hurtParts(k); } else { this.lp.set(0, 0.5, 0); }
    this.lose(amount / car.def.armor, source);
  }

  queueDent(depth, radius) {
    const { car } = this; if (depth <= 0.01) return;
    this.deformer.dent(car.model.root, this.lp.clone(), this.ln.clone(), depth, radius, Math.min(0.34 + 0.12 * (1 - car.hp), Math.abs(this.ln.y) > 0.5 ? car.def.height * 0.15 : 1));
  }

  lose(amount, by) {
    const { car, lp } = this, d = car.damage; if (car.wrecked) return;
    if (by && by !== car) { car.lastHitBy = by; car.lastHitT = this.ctx.time.t; }
    if (amount <= 0 || car.remot) return; if (car.weak && by?.isPlayer) amount *= 2; // remate
    const nz = lp.z / (car.def.length / 2), nx = lp.x / (car.def.width / 2), add = (k, v) => { d[k] = clamp(d[k] + v, 0, 1); }, z = amount * 2.1;
    if (nz > 0.35) add('front', z); else if (nz < -0.35) add('rear', z);
    if (Math.abs(nx) > 0.55 && Math.abs(nz) < 0.92) add(nx > 0 ? 'left' : 'right', z);
    if (this.engineAhead ? nz > 0.3 : nz < -0.3) add('engine', amount * 1.5); else add('engine', amount * 0.35);
    // una rueda cercana al golpe queda torcida
    for (const w of car.wheels) if (Math.abs(lp.z - w.az) < 0.7 && lp.x * w.ax > 0 && amount > 0.02) w.bend = clamp(w.bend + (w.left ? 1 : -1) * amount * 1.1, -0.28, 0.28);
    car.hp = Math.max(0, car.hp - amount);
    if (car.hp <= 0) this.wreck();
  }

  hurtParts(force) {
    const { lp } = this;
    for (const p of this.parts) if (!p.gone) {
      const dx = Math.max(0, Math.abs(lp.x - p.cRoot.x) - p.half.x), dy = Math.max(0, Math.abs(lp.y - p.cRoot.y) - p.half.y - 0.25), dz = Math.max(0, Math.abs(lp.z - p.cRoot.z) - p.half.z), dist = Math.hypot(dx, dy, dz);
      if (dist > 0.75) continue;
      p.hp -= Math.max(0, force - 3) * 0.05 * (1 - dist / 0.75) * (p.type === 'other' ? 0.7 : 1);
      if (p.hp < 0.55 && !p.loose) { p.loose = true; p.av = (p.type === 'door' ? 5 : 3); }
      if (p.hp <= 0) this.detach(p);
    }
    for (const g of this.glass) if (!g.broken) {
      const d = g.c.distanceTo(lp); if (force * (1.5 - d * 0.62) > 8) this.shatter(g);
    }
  }
  shatter(g) {
    g.broken = true; g.o.visible = false; if (this.ctx.time.frame === 0) return;
    this.ctx.events.emit('car:glass', { car: this.car, position: g.o.getWorldPosition(new this.ctx.THREE.Vector3()).copy(g.c).applyQuaternion(this.car.rot).add(this.car.pos) });
  }

  detach(p, boost = 1) {
    if (p.gone) return; p.gone = true; p.loose = false; p.back = 0;
    const { ctx, car } = this, V = ctx.THREE.Vector3; car.model.root.updateMatrixWorld(true); ctx.scene.attach(p.o);
    const out = new V(p.type === 'door' ? p.side * 2.6 : (Math.random() - 0.5) * 2, 2.2 + Math.random() * 2, p.type === 'hood' ? -1.5 : 0).multiplyScalar(boost).applyQuaternion(car.rot);
    const vel = car.velocity.clone().multiplyScalar(0.82).add(out), r = () => (Math.random() - 0.5) * 9 * boost;
    for (const it of p.meshes) it.off = true;
    p.debris = ctx.vehicles.debris.add(p.o, p.center, p.half, vel, { x: p.type === 'hood' ? -7 : r(), y: r(), z: r() }, { mass: 6 + p.half.length() * 14 });
    ctx.events.emit('car:part', { car, part: p.name, object: p.o, position: p.o.position, velocity: vel });
  }
  detachWheel(i, boost = 1) {
    const { ctx, car } = this, w = car.wheels[i], V = ctx.THREE.Vector3; if (w.detached) return; w.detached = true; w.contact = false; w.load = 0; w.slip = 0;
    car.model.root.updateMatrixWorld(true); w.parent = w.node.parent; ctx.scene.attach(w.node);
    const vel = car.velocity.clone().add(new V((w.left ? 1 : -1) * (3 + Math.random() * 3), 3 + Math.random() * 4, Math.random() * 4).multiplyScalar(boost).applyQuaternion(car.rot)), width = (w.front ? car.def.widthF : car.def.widthR) / 2;
    this.wheelDebris[i] = ctx.vehicles.debris.add(w.node, new V(), new V(width, w.radius, w.radius), vel, { x: car.forward.z * 14, y: 0, z: -car.forward.x * 14 }, { wheel: true, mass: 22 });
    ctx.events.emit('car:part', { car, part: WHEEL_NAMES[i], object: w.node, position: w.node.position, velocity: vel });
  }

  wreck() {
    const { car, ctx } = this; if (car.wrecked) return; car.wrecked = true; car.hp = 0; car.fire = 1; car.smoke = 1; this.burnT = 0; car.nitroOn = false;
    const by = car.per = car.lastHitBy && ctx.time.t - car.lastHitT < 6 ? car.lastHitBy : null; // per: en una sala, su dueño lo cuenta a los demas
    for (const g of this.glass) if (!g.broken) this.shatter(g);
    for (const p of this.parts) if (!p.gone && (p.type !== 'other' || Math.random() < 0.6) && Math.random() < 0.85) this.detach(p, 1.8);
    const a = Math.random() < 0.5 ? 0 : 1; this.detachWheel(a, 1.4); if (Math.random() < 0.7) this.detachWheel(a ? 2 : 3, 1.4);
    car.model.setScorch?.(1); car.model.setHeadlights?.(false); car.model.setBrake?.(0);
    for (const c of car.colliders) c.setFriction(0.65);
    // abolladuras generalizadas por la explosion
    for (let i = 0; i < 3; i++) { this.lp.set((Math.random() - 0.5) * car.def.width, car.def.height * (0.4 + Math.random() * 0.6), (Math.random() - 0.5) * car.def.length); this.ln.set(-this.lp.x, -0.6, -this.lp.z * 0.3).normalize(); this.queueDent(0.09 * Math.min(1.4, car.def.height), 0.8); }
    const m = car.def.mass, r = () => Math.random() - 0.5; car.tumble = 3;
    car.body.applyImpulse({ x: r() * m * 2, y: m * 6.2, z: r() * m * 2 }, true); const I = car.tune.inertia; car.body.applyTorqueImpulse({ x: r() * I[0] * 4, y: r() * I[1] * 3, z: r() * I[2] * 9 }, true);
    ctx.events.emit('car:wrecked', { car, by });
    ctx.events.emit('explosion', { position: car.com.clone(), power: 1.5, car: by ?? car, source: car });
  }

  repair(f = 1) {
    const { car } = this; f = clamp(f, 0, 1); if (f <= 0) return; const full = f >= 0.999, d = car.damage;
    car.hp = Math.min(1, car.hp + (1 - car.hp) * f); for (const k in d) d[k] *= 1 - f;
    for (const w of car.wheels) w.bend *= 1 - f;
    this.deformer.cancel(); for (const it of this.deformer.items) it.off = false;
    this.deformer.startRepair(f);
    if (full || car.hp > 0.5) {
      for (const p of this.parts) this.reattach(p);
      for (const g of this.glass) { g.broken = false; g.o.visible = true; }
      car.wheels.forEach((w, i) => { if (!w.detached) return; const deb = this.wheelDebris[i]; if (deb?.body) this.ctx.vehicles.debris.remove(deb, false); w.parent.add(w.node); w.node.scale.copy(w.restScale); w.node.visible = true; w.detached = false; this.wheelDebris[i] = null; });
      if (car.wrecked) { car.wrecked = false; car.model.setHeadlights?.(true); for (const c of car.colliders) c.setFriction(0.22); }
      car.model.setScorch?.(0);
    } else for (const p of this.parts) if (p.gone) for (const it of p.meshes) it.off = true;
    car.fire = 0; this.state();
    this.ctx.events.emit('car:repaired', { car });
  }
  /** La pieza vuela de vuelta a su sitio. */
  reattach(p) {
    p.hp = 1; p.loose = false; p.ang = p.av = p.looseT = 0;
    if (p.gone) { if (p.debris?.body) this.ctx.vehicles.debris.remove(p.debris, false); p.o.visible = true; p.parent.attach(p.o); p.o.scale.copy(p.scale0); p.gone = false; p.debris = null; }
    p.back = 0.4;
  }

  /** Humo y fuego segun el nivel de daño (fx los pinta). */
  state() {
    const { car } = this; if (car.wrecked) return;
    car.smoke = Math.max(smoothstep(0.58, 0.18, car.hp), smoothstep(0.5, 1, car.damage.engine) * 0.8); car.fire = smoothstep(0.17, 0.05, car.hp);
  }

  update(dt) {
    const { car } = this;
    this.deformer.update(dt);
    if (car.wrecked) { this.burnT += dt; car.fire = clamp(1 - (this.burnT - 14) / 20, 0, 1); car.smoke = clamp(1.1 - this.burnT / 70, 0.25, 1); } else this.state();
    // piezas sueltas: pendulo con el viento y las aceleraciones del coche
    const acc = this.acc ??= new this.ctx.THREE.Vector3(), last = this.lastV ??= car.velocity.clone();
    if (dt > 0) { this.q.copy(car.rot).invert(); this.tmp.copy(car.velocity).sub(last).divideScalar(dt).applyQuaternion(this.q); acc.lerp(this.tmp, 0.3); last.copy(car.velocity); }
    for (const p of this.parts) {
      if (p.gone) continue;
      if (p.back > 0) {
        p.back -= dt; const k = p.back <= 0 ? 1 : 1 - Math.exp(-dt * 14); p.o.position.lerp(p.pos0, k); p.o.quaternion.slerp(p.quat0, k); continue;
      }
      if (!p.loose || dt <= 0) continue;
      p.looseT += dt; const v = Math.max(0, car.speed), wind = v * v; let a = 0, max = 1;
      const shake = (Math.random() - 0.5) * Math.min(v, 30) * 1.6;
      if (p.type === 'hood') { a = wind * 0.055 - 9 * Math.cos(p.ang) - acc.z * 0.3; max = 1.25; }
      else if (p.type === 'trunk') { a = 6 * Math.sin(p.looseT * 5) + acc.z * 0.35 - 7 * Math.cos(p.ang) + shake; max = 1.15; }
      else if (p.type === 'door') { a = -acc.z * 0.5 - acc.x * p.side * 0.5 - wind * 0.012 * p.ang * 4 + shake; max = 1.2; }
      else { a = -Math.sin(p.ang - 0.16) * 60 + shake * 2; max = 0.42; }
      p.av = (p.av + a * dt) * Math.exp(-dt * 1.5); p.ang += p.av * dt;
      if (p.ang < 0) { p.ang = 0; p.av = Math.abs(p.av) * 0.35; } else if (p.ang > max) { p.ang = max; p.av *= -0.3; p.hp -= Math.abs(p.av) * 0.02; }
      this.pose(p);
      if (p.hp <= 0 || (p.looseT > 5 && v > 24 && Math.random() < dt * 0.12) || (p.type === 'hood' && p.ang > 1.1 && v > 30 && p.looseT > 1.2)) this.detach(p);
    }
  }
  pose(p) {
    const ax = this.ax ??= new this.ctx.THREE.Vector3(), s = p.ang;
    if (p.type === 'hood') ax.set(-1, 0, 0); else if (p.type === 'trunk') ax.set(1, 0, 0); else if (p.type === 'door') ax.set(0, p.side, 0); else ax.set(0, 0, 1);
    p.o.quaternion.copy(p.quat0).multiply(this.q.setFromAxisAngle(ax, s));
    // giro alrededor de la bisagra (pivot en ejes de la pieza)
    this.tmp.copy(p.pivot).applyQuaternion(p.quat0).add(p.pos0); ax.copy(p.pivot).applyQuaternion(p.o.quaternion); p.o.position.copy(this.tmp).sub(ax);
  }

  dispose() { this.deformer.cancel(); for (const p of this.parts) if (p.gone) { if (p.debris?.body) this.ctx.vehicles.debris.remove(p.debris, true); p.o.removeFromParent(); } this.wheelDebris.forEach((d, i) => { if (d) { if (d.body) this.ctx.vehicles.debris.remove(d, true); this.car.wheels[i].node.removeFromParent(); } }); }
}
