// Piezas arrancadas: cuerpos ligeros que solo chocan con el mundo. Cupo fijo; las mas viejas se hunden y se ocultan.
import { GROUPS } from '../../core/groups.js';
const MAX = 36, LIFE = 45;

export class DebrisPool {
  constructor(ctx) { this.ctx = ctx; this.list = []; this.v = new ctx.THREE.Vector3(); this.box = new ctx.THREE.Box3(); }

  /** Suelta `object` (ya colgado de la escena, en su pose global). half/center en ejes del objeto. */
  add(object, center, half, vel, ang, { wheel = false, mass = 14 } = {}) {
    const { ctx } = this, { RAPIER, THREE } = ctx;
    if (this.list.length >= MAX) this.remove(this.list[0], true);
    const q = object.getWorldQuaternion(new THREE.Quaternion()), sc = object.getWorldScale(new THREE.Vector3()), off = center.clone().multiply(sc), c = off.clone().applyQuaternion(q).add(object.getWorldPosition(new THREE.Vector3()));
    const body = ctx.physics.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c.x, c.y, c.z).setRotation(q).setLinvel(vel.x, vel.y, vel.z).setAngvel(ang).setAngularDamping(0.5).setLinearDamping(0.08));
    const cd = wheel ? RAPIER.ColliderDesc.roundCylinder(Math.max(0.05, half.x * sc.x - 0.03), half.y * sc.y - 0.03, 0.03).setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 })
      : RAPIER.ColliderDesc.cuboid(Math.max(0.035, half.x * sc.x), Math.max(0.035, half.y * sc.y), Math.max(0.035, half.z * sc.z));
    const col = ctx.physics.createCollider(cd.setMass(mass).setCollisionGroups(GROUPS.debris).setFriction(wheel ? 0.7 : 0.45).setRestitution(wheel ? 0.55 : 0.3), body);
    ctx.colliderInfo.set(col.handle, { kind: 'debris' });
    const d = { object, body, col, off, t: 0, p0: c.clone(), p1: c.clone(), q0: q.clone(), q1: q.clone() };
    this.list.push(d); return d;
  }
  postStep() {
    for (const d of this.list) {
      if (!d.body || d.body.isSleeping()) { if (d.body) { d.p0.copy(d.p1); d.q0.copy(d.q1); } continue; }
      d.p0.copy(d.p1); d.q0.copy(d.q1); const p = d.body.translation(), q = d.body.rotation(); d.p1.set(p.x, p.y, p.z); d.q1.set(q.x, q.y, q.z, q.w);
    }
  }
  update(dt, a) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i], o = d.object; d.t += dt;
      o.quaternion.slerpQuaternions(d.q0, d.q1, a); o.position.lerpVectors(d.p0, d.p1, a).sub(this.v.copy(d.off).applyQuaternion(o.quaternion));
      if (d.t > LIFE) { o.position.y -= (d.t - LIFE) * 0.35; if (d.t > LIFE + 2) this.remove(d, true); }
    }
  }
  /** Libera el cuerpo; hide: esconde la malla (sigue siendo del coche y vuelve al reparar). */
  remove(d, hide) {
    const i = this.list.indexOf(d); if (i < 0) return;
    this.list.splice(i, 1); this.ctx.colliderInfo.delete(d.col.handle); this.ctx.physics.removeRigidBody(d.body); d.body = null; if (hide) d.object.visible = false;
  }
}
