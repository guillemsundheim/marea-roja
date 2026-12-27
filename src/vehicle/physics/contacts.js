// Traduce los contactos de Rapier a eventos 'impact': agrupa los pasos de un mismo choque, reparte daño y remata las embestidas.
import { clamp } from '../../core/noise.js';

const WINDOW = 5, COOL = 0.22; // pasos que se suman por golpe; pausa minima entre avisos del mismo par
const SOLID = new Set(['wall', 'rail', 'static', 'ramp']);
// cuanto encaja el jugador de los golpes de otros coches segun la dificultad: [parte, umbral en m/s]
const HURT = { facil: [0.45, 2.2], normal: [0.65, 2.2], salvaje: [1.35, 1.5] };

export class Contacts {
  constructor(ctx) {
    this.ctx = ctx; this.pairs = new Map(); this.raw = []; this.n = 0; const V = ctx.THREE.Vector3;
    this.p = new V(); this.nrm = new V(); this.va = new V(); this.vb = new V(); this.t = new V();
  }
  /** Coche retirado: fuera los golpes que tuviera a medias. */
  forget(car) { for (const [k, p] of this.pairs) if (p.car === car || p.other === car) this.pairs.delete(k); }
  collect() {
    this.n = 0;
    this.ctx.eventQueue.drainContactForceEvents((e) => { const r = this.raw[this.n] ??= { a: 0, b: 0, f: 0 }; r.a = e.collider1(); r.b = e.collider2(); r.f = e.totalForceMagnitude(); this.n++; });
    this.ctx.eventQueue.drainCollisionEvents(() => {});
  }
  process(h) {
    const { ctx, pairs } = this, info = ctx.colliderInfo; this.collect();
    for (let i = 0; i < this.n; i++) {
      const r = this.raw[i]; let A = info.get(r.a), B = info.get(r.b), ha = r.a, hb = r.b;
      if (A?.kind !== 'car') { [A, B] = [B, A]; [ha, hb] = [hb, ha]; } // A siempre es un coche
      if (A?.kind !== 'car' || (B?.kind === 'car' && B.car === A.car)) continue;
      const other = B?.kind === 'car' ? B.car : null, kind = other ? 'car' : B?.kind ?? 'static';
      if (!B && !ctx.physics.getCollider(hb)) continue; // el objeto ya no existe (barril que ha estallado en este mismo paso)
      if (other) ctx.net?.toca(A.car, other);
      if (other && other.index < A.car.index) { [A, B] = [B, A]; [ha, hb] = [hb, ha]; }
      const key = A.car.index + ':' + (B?.kind === 'car' ? 'c' + B.car.index : SOLID.has(kind) ? kind : kind === 'ground' || kind === 'road' ? 'g' : hb);
      let p = pairs.get(key);
      if (!p) pairs.set(key, p = { car: A.car, other: B?.kind === 'car' ? B.car : null, kind, prop: B?.prop, sum: 0, steps: 0, max: 0, cool: 0, last: 0, idle: 0, point: this.p.clone(), normal: this.p.clone(), va: this.p.clone(), rel: 0, slide: 0 });
      const J = r.f * h; if (p.steps === 0) { p.sum = 0; p.max = 0; }
      // velocidades de referencia: las de antes de tocarse; un mismo choque dura varios pasos
      if (p.vb === undefined || p.idle > 0.05 || p.age > 0.45) { p.va.copy(A.car.preVel); p.vb = p.other ? p.other.preVel.clone() : null; p.fresh = true; p.pv = null; p.used = 0; p.age = 0; }
      p.idle = 0;
      p.sum += J; p.open = true;
      if (J > p.max) { p.max = J; p.kind = kind; p.prop = B?.prop; this.geometry(p, ha, hb); }
      // la velocidad del objeto se apunta aqui: al cerrar el golpe su cuerpo puede estar ya liberado y leerlo mata a Rapier
      if (!p.pv && kind === 'prop' && B?.body && !B.prop?.dead) { const q = B.body.linvel(); p.pv = this.p.clone().set(q.x, q.y, q.z); }
      if (!p.pv && kind === 'tren') p.pv = B.vel.clone();
      if (p.fresh) { p.fresh = false; if (SOLID.has(kind) && kind !== 'ramp') this.glide(p); }
    }
    for (const [key, p] of pairs) {
      p.cool -= h; p.age += h;
      if (p.open && ++p.steps >= WINDOW) { this.flush(p); p.open = false; p.steps = 0; }
      if ((p.idle += h) > 1.5) pairs.delete(key);
    }
  }
  /** Punto medio de contacto y normal hacia el coche A. */
  geometry(p, ha, hb) {
    const world = this.ctx.physics, ca = world.getCollider(ha), cb = world.getCollider(hb), car = p.car; let k = 0, w = 0; p.point.set(0, 0, 0); p.normal.set(0, 0, 0);
    if (ca && cb) world.contactPair(ca, cb, (m, flipped) => {
      const n = m.normal(), s = flipped ? 1 : -1; let f = 0;
      for (let i = 0, c = m.numContacts(); i < c; i++) f += m.contactImpulse(i);
      f += 1e-3; p.normal.x += n.x * s * f; p.normal.y += n.y * s * f; p.normal.z += n.z * s * f; w += f;
      for (let i = 0, c = m.numSolverContacts(); i < c; i++) { const q = m.solverContactPoint(i); if (q) { p.point.x += q.x; p.point.y += q.y; p.point.z += q.z; k++; } }
    });
    if (w && p.normal.lengthSq() > 1e-12) p.normal.normalize(); else p.normal.copy(car.preVel).negate().normalize();
    if (k) p.point.divideScalar(k); else p.point.copy(car.com).addScaledVector(p.normal, -car.def.width * 0.5);
    // la normal debe apuntar hacia el coche
    if (this.t.copy(car.com).sub(p.point).dot(p.normal) < 0 && this.t.dot(p.normal) < -0.35) p.normal.negate();
  }
  /** Roce rasante contra muro o quitamiedos: el coche resbala a lo largo en vez de clavarse o hacer un trompo. */
  glide(p) {
    const car = p.car, n = p.normal; if (car.wrecked || Math.abs(n.y) > 0.5) return;
    const vn = p.va.dot(n), sp = p.va.length(), graze = -vn / (sp + 0.1); if (sp < 6 || graze > 0.5 || vn > 0) return;
    const keep = 1 - 0.5 * graze - 0.02, v = car.body.linvel(), t = this.t.copy(p.va).addScaledVector(n, -vn), tl = t.length(); t.divideScalar(tl);
    const cur = v.x * t.x + v.y * t.y + v.z * t.z, add = Math.max(0, tl * keep - cur), w = car.body.angvel(), k = 0.35;
    car.body.setLinvel({ x: v.x + t.x * add, y: Math.min(v.y + t.y * add, 1.2), z: v.z + t.z * add }, true);
    const yaw = car.preAng.y * 0.5 + (w.y - car.preAng.y) * k; car.body.setAngvel({ x: w.x * k, y: yaw, z: w.z * k }, true);
  }
  flush(p) {
    const { ctx } = this, a = p.car, b = p.other, ma = a.def.mass;
    const rel = this.va.copy(p.va); if (b && p.vb) rel.sub(p.vb); else if (p.pv) rel.sub(p.pv);
    const relSpeed = rel.length(), closing = Math.max(0, -rel.dot(p.normal));
    // la suma de fuerzas cuenta de mas en contactos en cuña: se limita a lo que explica la velocidad de cierre
    const mr = b ? (ma * b.def.mass) / (ma + b.def.mass) : ma, J = Math.max(0, Math.min(p.sum, mr * (closing * 1.1 + 0.6) - p.used)), dvA = J / ma; p.used += J;
    // apoyo o roce continuo: solo avisa de vez en cuando
    if (p.cool > 0 && J < p.last * 1.6) return;
    const scrape = closing < 1.6 || dvA < 0.5; if (scrape && (relSpeed < 3 || dvA < 0.12)) return;
    p.cool = COOL; p.last = J;
    const ground = p.kind === 'ground' || p.kind === 'road', kind = ground ? 'ground' : p.kind === 'ramp' ? 'static' : p.kind;
    const ev = { car: a, otherCar: b ?? undefined, kind, point: p.point.clone(), normal: p.normal.clone(), impulse: J / 1000, relSpeed, prop: p.prop, scrape };
    if (b) this.ram(p, a, b, J, closing);
    else if (kind === 'prop') { if (!p.prop?.dead) ctx.props?.hitProp?.(p.prop, ev.point, J / 1000, a); if (!scrape) a.dmg.hit(p.point, p.normal, dvA, 0.45, null); }
    else if (kind !== 'zombie' && !scrape) {
      const near = a.lastHitBy && ctx.time.t - a.lastHitT < 3 ? a.lastHitBy : null; // si te han mandado contra el muro, el merito es suyo
      a.dmg.hit(p.point, p.normal, dvA, ground ? 0.35 : 0.85, near, { broad: ground ? 0.8 : 1.25, gain: kind === 'tren' ? 2.5 : near?.isPlayer && !a.isPlayer ? 2 : 1, cap: a.isPlayer ? 0.45 : kind === 'tren' ? 0.7 : 1 });
      if (!ground && dvA > 7) a.stun = Math.max(a.stun, clamp((dvA - 7) / 14, 0, 0.7));
    }
    ctx.events.emit('impact', ev);
  }
  /** Coche contra coche: el que trae la velocidad sufre menos y el otro sale despedido. */
  ram(p, a, b, J, closing) {
    const ma = a.def.mass, mb = b.def.mass, n = p.normal; // n apunta hacia a
    const ca = Math.max(0, -p.va.dot(n)), cb = Math.max(0, p.vb ? p.vb.dot(n) : 0), tot = ca + cb + 0.5, aggrA = ca / tot; // 1: a embiste
    const [part, min] = HURT[this.ctx.game?.diff?.id] ?? HURT.normal, share = (car, k) => (0.3 + 1.75 * k * k) * (car.isPlayer ? part : 1), sa = share(a, 1 - aggrA), sb = share(b, aggrA);
    // los golpes que da el jugador cuentan mas y desde menos velocidad: destrozar rivales es una forma de ganar
    const o = (car, by, k) => (car.isPlayer ? { min } : by.isPlayer ? { min: 1.6, gain: 1.3 + 1.8 * k, cap: 0.36 } : undefined), oa = o(a, b, 1 - aggrA), ob = o(b, a, aggrA);
    a.dmg.hit(p.point, n, (J / ma) * 1.15, sa, b, oa); b.dmg.hit(p.point, this.t.copy(n).negate(), (J / mb) * 1.15, sb, a, ob);
    a.lastHitBy = b; b.lastHitBy = a; a.lastHitT = b.lastHitT = this.ctx.time.t;
    if (closing < 2.4) return;
    const push = (car, mass, dir, share, by) => {
      // empujon de regalo: mas cuanto mas de lado te cogen; un poco hacia arriba para que haya vuelcos
      const side = Math.abs(car.left.dot(n)), k = J * share * (0.18 + 0.42 * side), up = J * share * (0.1 + 0.16 * side);
      const dv = k / mass, me = car.isPlayer || car.remot, cap = Math.min(1, 9 / Math.max(dv, 0.01)) * (me ? 0.75 : 1);
      this.vb.copy(car.com).lerp(p.point, 0.45); this.vb.y = car.com.y - 0.12;
      car.body.applyImpulseAtPoint({ x: dir * n.x * k * cap, y: up * cap, z: dir * n.z * k * cap }, this.vb, true);
      car.stun = Math.max(car.stun, clamp((J / mass) * share * 0.16, 0, 1) * (me ? 0.6 : 1)); if (up * cap / mass > 1.6) car.tumble = Math.max(car.tumble, 0.7); void by;
    };
    if (aggrA < 0.6) push(a, ma, 1, 1 - aggrA, b); if (aggrA > 0.4) push(b, mb, -1, aggrA, a);
  }
}
