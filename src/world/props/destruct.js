// Destructibles: instancias quietas hasta que un coche las toca (hash espacial frente a ctx.vehicles.list); entonces
// pasan a cuerpos dinamicos de un pool. Barriles con reaccion en cadena. Sin colliders mientras estan enteros, salvo los
// arboles: son un muro por debajo de `min` y se parten por encima (el collider fijo se apaga justo antes del contacto).
import * as THREE from 'three';
import { GROUPS } from '../../core/groups.js';

const CELL = 4, MAX_ACTIVE = 80, key = (x, z) => (Math.floor(x / CELL) + 2000) * 4096 + Math.floor(z / CELL) + 2000;
// r: radio de contacto; b: semiejes del cuerpo; m: masa (kg); up: empuje vertical; min: velocidad minima; solid: choca luego con coches;
// slow: fraccion de velocidad que se lleva; hurt: dano al coche; tree: lleva collider fijo; keep: segundos que tarda en retirarse;
// neu: 0..1, la nieve que suelta al romperse (o al sacudirlo, si es un arbol)
export const SPEC = {
  parasol: { r: 0.3, b: [0.5, 1.25, 0.5], m: 9, up: 3.4, top: 1 }, parasol_big: { r: 0.4, b: [0.6, 1.4, 0.6], m: 30, up: 3 }, parasol_closed: { r: 0.25, b: [0.12, 1.2, 0.12], m: 7, up: 3 }, parasol_brezo: { r: 0.3, b: [0.7, 1.4, 0.7], m: 55, up: 2.4 },
  sunbed: { r: 0.75, b: [0.33, 0.2, 0.9], m: 9, up: 3.6 }, beach_chair: { r: 0.4, b: [0.3, 0.35, 0.35], m: 5, up: 3.6 }, cooler: { r: 0.35, b: [0.28, 0.2, 0.18], m: 6, up: 3.8 }, ball: { r: 0.3, b: [0.24], m: 0.6, up: 6, min: 0.5 }, ring: { r: 0.45, b: [0.46, 0.11, 0.46], m: 1, up: 5 }, flamingo: { r: 0.65, b: [0.6, 0.4, 0.6], m: 2, up: 5 },
  sandcastle: { r: 0.6, dust: true }, bucket: { r: 0.2, b: [0.13, 0.1, 0.13], m: 0.5, up: 5 }, surfboard: { r: 0.3, b: [0.26, 1.1, 0.08], m: 6, up: 3.5 }, surfrack: { r: 1.6, b: [1.7, 0.9, 0.35], m: 60, up: 2 }, windbreak: { r: 1.2, b: [1.6, 0.5, 0.15], m: 5, up: 3.5 }, shower: { r: 0.3, b: [0.3, 1.2, 0.3], m: 45, up: 1.5 }, flagpole: { r: 0.25, b: [0.1, 2.6, 0.1], m: 25, up: 1.6 }, volley: { r: 0, b: [1, 1, 1], m: 10, up: 1 },
  table: { r: 0.45, b: [0.42, 0.37, 0.42], m: 12, up: 3.6 }, chair: { r: 0.32, b: [0.22, 0.45, 0.22], m: 5, up: 4 }, stool: { r: 0.25, b: [0.2, 0.39, 0.2], m: 4, up: 4 }, bottle_crate: { r: 0.3, b: [0.21, 0.15, 0.16], m: 6, up: 4 },
  sg_fanal: { r: 0.3, b: [0.25, 2.9, 0.25], m: 150, up: 0.6, min: 3.5, solid: true, spin: 0.5 }, lamp: { r: 0.28, b: [0.25, 3.0, 0.25], m: 130, up: 0.6, min: 3.5, solid: true, spin: 0.5 }, bench: { r: 0.85, b: [0.9, 0.45, 0.35], m: 45, up: 2.6, solid: true }, bin: { r: 0.32, b: [0.26, 0.45, 0.26], m: 14, up: 3.6 }, planter: { r: 0.55, b: [0.5, 0.35, 0.5], m: 120, up: 1.4, solid: true }, pot: { r: 0.25, b: [0.2, 0.25, 0.2], m: 8, up: 3 }, bollard: { r: 0.18, b: [0.1, 0.45, 0.1], m: 25, up: 2 },
  flagbanner: { r: 0.3, b: [0.3, 2.0, 0.1], m: 8, up: 2.4 }, trafficlight: { r: 0.25, b: [0.2, 1.7, 0.2], m: 60, up: 1, solid: true }, phone: { r: 0.6, b: [0.48, 1.15, 0.48], m: 110, up: 1.6, solid: true }, speaker: { r: 0.6, b: [0.45, 0.9, 0.35], m: 50, up: 2, solid: true },
  sign_30: { r: 0.2, b: [0.3, 1.35, 0.06], m: 14, up: 2 }, sign_zombi: { r: 0.2, b: [0.3, 1.35, 0.06], m: 14, up: 2 }, sign_shark: { r: 0.2, b: [0.3, 1.35, 0.06], m: 14, up: 2 }, sign_stop: { r: 0.2, b: [0.3, 1.35, 0.06], m: 14, up: 2 }, sign_chevron: { r: 0.45, b: [0.5, 0.75, 0.05], m: 16, up: 2.4 },
  sign_chevron_i: { r: 0.45, b: [0.5, 0.75, 0.05], m: 16, up: 2.4 }, cone: { r: 0.22, b: [0.18, 0.36, 0.18], m: 3, up: 4.2 }, fence: { r: 1.0, b: [1.15, 0.52, 0.1], m: 18, up: 2.8 }, roadblock: { r: 0.9, b: [1.0, 0.55, 0.15], m: 16, up: 2.8 }, tires: { r: 1.1, b: [1.25, 0.5, 0.32], m: 90, up: 1.8, solid: true }, hay: { r: 0.6, b: [0.6, 0.28, 0.3], m: 35, up: 2.4, solid: true },
  crate: { r: 0.6, planks: 6, m: 25 }, pallet: { r: 0.6, b: [0.6, 0.07, 0.47], m: 15, up: 3 }, barrel: { r: 0.34, b: [0.29, 0.44, 0.29], m: 40, up: 3, explode: 1, solid: true, cyl: true }, barrel_blue: { r: 0.34, b: [0.29, 0.44, 0.29], m: 30, up: 3, solid: true, cyl: true },
  palm_a: { r: 0.26, b: [0.22, 5.4, 0.22], m: 420, up: 0.5, min: 16, stump: 'palm_stump', spin: 0.22, tree: true, slow: 0.24, hurt: 0.05 }, palm_e: { r: 0.26, b: [0.22, 4.0, 0.22], m: 340, up: 0.5, min: 16, stump: 'palm_stump', spin: 0.25, tree: true, slow: 0.22, hurt: 0.045 },
  palm_b: { r: 0.34, b: [0.3, 3.1, 0.3], m: 600, up: 0.4, min: 18, stump: 'palm_stump', spin: 0.25, tree: true, slow: 0.32, hurt: 0.07 }, palm_c: { r: 0.26, b: [0.25, 3.4, 0.25], m: 340, up: 0.5, min: 15, stump: 'palm_stump', spin: 0.25, tree: true, slow: 0.22, hurt: 0.045 },
  pine_a: { r: 0.3, b: [0.35, 3.0, 0.35], m: 520, up: 0.4, min: 17, stump: 'pine_stump', spin: 0.25, tree: true, slow: 0.30, hurt: 0.06 }, pine_b: { r: 0.3, b: [0.35, 2.2, 0.35], m: 420, up: 0.5, min: 16, stump: 'pine_stump', spin: 0.3, tree: true, slow: 0.27, hurt: 0.055 }, cypress: { r: 0.3, b: [0.4, 3.5, 0.4], m: 380, up: 0.5, min: 16, stump: 'pine_stump', spin: 0.25, tree: true, slow: 0.25, hurt: 0.05 },
  car_wreck: { r: 1.15, b: [0.84, 0.62, 2.05], m: 900, up: 0.7, spin: 0.22, solid: true, slow: 0.26, hurt: 0.03, keep: 60 }, van_wreck: { r: 1.2, b: [0.9, 0.95, 2.2], m: 1200, up: 0.5, spin: 0.18, solid: true, slow: 0.32, hurt: 0.035, keep: 60 },
  flagpole_half: { r: 0.25, b: [0.1, 2.6, 0.1], m: 25, up: 1.6 },
  alzina_a: { r: 0.36, b: [0.4, 2.2, 0.4], m: 420, up: 0.5, min: 16, stump: 'pine_stump', spin: 0.3, tree: true, slow: 0.27, hurt: 0.055, mat: 'palmera' }, alzina_b: { r: 0.4, b: [0.45, 2.7, 0.45], m: 560, up: 0.45, min: 17, stump: 'pine_stump', spin: 0.25, tree: true, slow: 0.31, hurt: 0.06, mat: 'palmera' },
  pi_a: { r: 0.27, b: [0.3, 5.5, 0.3], m: 560, up: 0.4, min: 16, stump: 'pine_stump', spin: 0.2, tree: true, slow: 0.29, hurt: 0.06, mat: 'palmera' }, pi_b: { r: 0.26, b: [0.3, 3.4, 0.3], m: 420, up: 0.5, min: 16, stump: 'pine_stump', spin: 0.25, tree: true, slow: 0.26, hurt: 0.05, mat: 'palmera' }, xiprer: { r: 0.28, b: [0.35, 4.4, 0.35], m: 360, up: 0.5, min: 10, stump: 'pine_stump', spin: 0.25, tree: true, slow: 0.24, hurt: 0.05, mat: 'palmera' },
  xebro: { r: 0.7, b: [0.8, 0.8, 0.06], m: 16, up: 2.4 }, xebro_i: { r: 0.7, b: [0.8, 0.8, 0.06], m: 16, up: 2.4 }, fita_bp: { r: 0.25, b: [0.45, 0.7, 0.05], m: 10, up: 2.6 }, retol_parc: { r: 1.4, b: [1.6, 1.2, 0.12], m: 90, up: 1.6, mat: 'madera' },
  retol_monestir: { r: 0.9, b: [1.2, 1.3, 0.06], m: 40, up: 2 }, retol_cova: { r: 0.9, b: [1.1, 1.3, 0.06], m: 40, up: 2 }, retol_pobles: { r: 0.8, b: [1.0, 1.3, 0.06], m: 36, up: 2 }, retol_cecilia: { r: 0.9, b: [1.2, 1.0, 0.06], m: 34, up: 2 }, retol_miquel: { r: 0.9, b: [1.2, 1.3, 0.06], m: 40, up: 2 },
  plank: { r: 0, b: [0.07, 0.015, 0.45], m: 1.5, up: 4 }, palm_d: { r: 0.32, b: [0.3, 1.3, 0.3], m: 160, up: 0.8, min: 6, solid: true, stump: 'palm_stump', spin: 0.5 },
};
// tipo que ven fx/audio en prop:broken
const MATERIAL = { crate: 'madera', pallet: 'madera', plank: 'madera', bench: 'madera', table: 'madera', chair: 'madera', stool: 'madera', palm_d: 'palmera', palm_a: 'palmera', palm_b: 'palmera', palm_c: 'palmera', palm_e: 'palmera', pine_a: 'palmera', pine_b: 'palmera', cypress: 'palmera', car_wreck: 'barril', van_wreck: 'barril', lamp: 'farola', sg_fanal: 'farola', sandcastle: 'arena', parasol: 'sombrilla', parasol_closed: 'sombrilla', parasol_big: 'sombrilla', parasol_brezo: 'sombrilla', sunbed: 'hamaca', cone: 'cono', barrel: 'barril', barrel_blue: 'barril' };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _o = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const BLANCA = [0.90, 0.925, 0.96], t0y = (car) => car.body.translation().y + 0.1;

export class Destructibles {
  constructor(ctx, field) { this.ctx = ctx; this.field = field; this.grid = new Map(); this.all = []; this.active = []; this.fuses = []; this.stumps = []; this.broken = 0; this.step = 0; }
  register(kind, x, y, z, handle, o = {}) {
    const sp = SPEC[kind]; if (!sp || !handle) return null; const s = Array.isArray(o.s) ? o.s[0] : o.s ?? 1;
    const d = { kind, spec: sp, x, y, z, s, ry: o.ry ?? 0, r: sp.r * s, handle, alive: true, position: null, col: null }; this.all.push(d);
    const k = key(x, z); let a = this.grid.get(k); if (!a) this.grid.set(k, (a = [])); a.push(d); return d;
  }
  // --- contacto barato coche/prop: caja orientada del coche contra circulos
  scan() {
    const list = this.ctx.vehicles?.list; if (!list) return;
    for (const v of list) {
      if (!v.body) continue; const t = v.body.translation(), vel = v.body.linvel(), sp = Math.hypot(vel.x, vel.z); if (sp < 0.4) continue;
      const fx = v.forward?.x ?? 0, fz = v.forward?.z ?? 1, fl = Math.hypot(fx, fz) || 1, ax = fx / fl, az = fz / fl, hl = (v.def?.length ?? 4.6) / 2 + 0.08, hw = (v.def?.width ?? 2) / 2 + 0.06;
      const x0 = Math.floor((t.x - 4.8) / CELL), x1 = Math.floor((t.x + 4.8) / CELL), z0 = Math.floor((t.z - 4.8) / CELL), z1 = Math.floor((t.z + 4.8) / CELL);
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const a = this.grid.get((gx + 2000) * 4096 + gz + 2000); if (!a) continue;
        for (const d of a) {
          if (!d.alive || t.y - d.y > 2.6 || d.y - t.y > 1.2) continue; const tree = d.col !== null; let dx = d.x - t.x, dz = d.z - t.z; if (tree) { dx -= vel.x * 0.03; dz -= vel.z * 0.03; } // se anticipa: el collider fijo no debe llegar a tocar
          const l = dx * ax + dz * az, w = dx * az - dz * ax, ol = Math.max(0, Math.abs(l) - hl), ow = Math.max(0, Math.abs(w) - hw);
          if (ol * ol + ow * ow > d.r * d.r || sp < (d.spec.min ?? 0.4)) continue; this.hit(d, v, vel, sp);
        }
      }
    }
  }
  hit(d, car, vel, sp) {
    const m = d.spec.m ?? 0, M = car.def?.mass ?? 1500; // reparte cantidad de movimiento: nunca frena en seco
    if (m > 3) { const f = d.spec.slow ? d.spec.slow * Math.min(1.25, 1500 / M) : Math.min(0.16, (0.75 * m) / (M + m)); car.body.applyImpulse({ x: -vel.x * M * f, y: 0, z: -vel.z * M * f }, true); }
    if (d.spec.hurt) { const k = Math.min(1.3, sp / 26); car.applyDamage?.(d.spec.hurt * k * (car.isPlayer ? 1 : 0.7), new THREE.Vector3(d.x, t0y(car), d.z), new THREE.Vector3(-vel.x, 0, -vel.z).normalize(), null); if (car.isPlayer) this.ctx.camRig?.shake?.(0.5 * k); }
    _v.set(vel.x, vel.y, vel.z); const side = Math.sign((d.x - car.body.translation().x) * vel.z - (d.z - car.body.translation().z) * vel.x) || 1;
    if (d.spec.explode && sp > 5) { this.break(d, _v.multiplyScalar(0.9), car, side); this.fuses.push({ t: 0.05, d: d.active ?? d, car, power: d.spec.explode }); } else this.break(d, _v.multiplyScalar(0.85 + Math.random() * 0.3), car, side);
  }
  break(d, vel, car, side = 0) {
    if (!d.alive) return; d.alive = false; d.col?.setEnabled(false); this.broken++; const sp = d.spec, f = this.field; f.matrixOf(d.handle, _m); const tint = Array.from(f.tintOf(d.handle)); f.hide(d.handle); _m.decompose(_p, _q, _s);
    const pos = new THREE.Vector3(d.x, d.y + (sp.b?.[1] ?? 0.4), d.z), V = vel.clone();
    if (sp.trossos) for (let i = 0; i < sp.trossos[1]; i++) { _o.set((Math.random() - 0.5) * 1.1, 0.2 + Math.random() * 0.9, (Math.random() - 0.5) * 1.1).applyQuaternion(_q).add(_p); this.spawn(sp.trossos[0], _o, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 6, 0)), 1, [1, 1, 1, 1], V.clone().multiplyScalar(0.45 + Math.random() * 0.7).add(_w.set((Math.random() - 0.5) * 5, 1.5 + Math.random() * 4, (Math.random() - 0.5) * 5)), 7); } // pila que se deshace en sus piezas: [modelo, cuantas]
    if (sp.planks) for (let i = 0; i < sp.planks; i++) { _o.set((Math.random() - 0.5) * 0.7, 0.15 + Math.random() * 0.6, (Math.random() - 0.5) * 0.7).applyQuaternion(_q).add(_p); this.spawn('plank', _o, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 6, 0)), 1, [1, 1, 1, 1], V.clone().multiplyScalar(0.5 + Math.random() * 0.7).add(_w.set((Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5)), 9); }
    else if (sp.b) {
      const vv = V.clone(), len = Math.hypot(vv.x, vv.z), k = 0.55 + 0.45 * Math.min(1, 25 / (sp.m + 5)); vv.multiplyScalar(k); vv.y += sp.up * Math.min(1, len / 14) * (0.7 + 0.6 * Math.random()); if (len > 0.1) { vv.x += ((vel.z / len) * side) * len * 0.16; vv.z -= ((vel.x / len) * side) * len * 0.16; }
      const a = this.spawn(d.kind, _p, _q, _s.x, tint, vv, (sp.spin ?? 1) * Math.min(9, 1.5 + len * 0.4), V); if (a) { a.src = d; d.active = a; }
      if (sp.stump) { f.matrixOf(d.handle, _m); const s = { m: new Float32Array((d.handle.saved ?? _m.elements)), t: tint }; f.addDynamic(sp.stump, s); this.stumps.push(s); }
    }
    if (sp.neu) { _w.set(d.x, d.y + (sp.b ? sp.b[1] * 0.9 : 0.4) * d.s, d.z); _o.copy(V).multiplyScalar(0.5); _o.y += 2.5; const n = sp.neu, o = { velocity: _o, color: BLANCA }; this.ctx.fx?.emit?.('dust', _w, { ...o, count: Math.ceil(9 * n), size: 0.5 * n + 0.2, power: 0.7 }); this.ctx.fx?.emit?.('debris', _w, { ...o, material: 'rock', count: Math.ceil(34 * n) }); }
    this.ctx.events.emit('prop:broken', { kind: d.kind, material: d.spec.mat ?? MATERIAL[d.kind] ?? 'otro', neu: sp.neu, position: pos, velocity: V, car });
  }
  spawn(kind, p, q, s, tint, vel, spin, dir) {
    const { RAPIER: R, physics } = this.ctx, sp = SPEC[kind]; if (!physics || !R) return null; if (this.active.length >= MAX_ACTIVE) this.kill(this.active[0]);
    const h = sp.b, cy = (h[1] ?? h[0]) * s; _o.set(0, kind === 'plank' ? 0 : cy, 0).applyQuaternion(q);
    const body = physics.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x + _o.x, p.y + _o.y + 0.04, p.z + _o.z).setRotation(q).setLinvel(vel.x, vel.y, vel.z).setLinearDamping(0.12).setAngularDamping(0.6).setCcdEnabled(sp.m > 25));
    const cd = (h.length === 1 ? R.ColliderDesc.ball(h[0] * s) : sp.cyl ? R.ColliderDesc.cylinder(h[1] * s, h[0] * s) : R.ColliderDesc.cuboid(h[0] * s, h[1] * s, h[2] * s)).setMass(sp.m).setFriction(0.75).setRestitution(kind === 'ball' ? 0.75 : 0.22).setCollisionGroups(GROUPS.debris).setSolverGroups(GROUPS.debris);
    const col = physics.createCollider(cd, body);
    // gira cayendo hacia donde empuja el coche
    const ax = dir ? _w.set(dir.z, 0, -dir.x) : _w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); if (ax.lengthSq() < 1e-4) ax.set(1, 0, 0); ax.normalize().multiplyScalar(spin); body.setAngvel({ x: ax.x + (Math.random() - 0.5) * spin * 0.5, y: (Math.random() - 0.5) * spin * 0.8, z: ax.z + (Math.random() - 0.5) * spin * 0.5 }, true);
    const a = { kind, spec: sp, body, col, s, cy: kind === 'plank' ? 0 : cy, age: 0, rest: 0, solid: false, d: null, src: null, prev: new THREE.Vector3(), prevQ: new THREE.Quaternion(), pos: new THREE.Vector3(), quat: new THREE.Quaternion(), x: p.x, z: p.z };
    this.ctx.colliderInfo?.set(col.handle, { kind: 'prop', prop: a, body }); const t = body.translation(), r = body.rotation(); a.pos.copy(t); a.prev.copy(t); a.quat.copy(r); a.prevQ.copy(r);
    a.d = this.field.addDynamic(kind, { m: new Float32Array(16), t: tint }); this.active.push(a); this.write(a, 1); return a;
  }
  kill(a) { const i = this.active.indexOf(a); if (i < 0) return; this.active.splice(i, 1); this.ctx.colliderInfo?.delete(a.col.handle); this.ctx.physics.removeRigidBody(a.body); this.field.removeDynamic(a.d); a.dead = true; if (a.src) a.src.active = null; }
  write(a, alpha, k = 1) { _p.lerpVectors(a.prev, a.pos, alpha); _q.slerpQuaternions(a.prevQ, a.quat, alpha); _p.add(_o.set(0, -a.cy * k, 0).applyQuaternion(_q)); _m.compose(_p, _q, _s.setScalar(a.s * k)); a.d.m.set(_m.elements); }

  explode(pos, power = 1, car) { this.ctx.events.emit('explosion', { position: pos, power, car }); }
  /** Reacciona a cualquier explosion del juego. */
  onExplosion({ position: p, power = 1, car }) {
    const R = 7.5 * Math.sqrt(power), c = Math.ceil(R / CELL), gx = Math.floor(p.x / CELL), gz = Math.floor(p.z / CELL);
    for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) for (const d of this.grid.get((gx + i + 2000) * 4096 + gz + j + 2000) ?? []) {
      if (!d.alive) continue; const dist = Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z); if (dist > R) continue;
      if (d.spec.explode) { if (!d.fuse) { d.fuse = true; this.fuses.push({ t: 0.08 + dist * 0.035 + Math.random() * 0.08, d, car, power: d.spec.explode }); } continue; }
      if ((d.spec.m ?? 0) > 100 && dist > R * 0.5) continue; const k = (1 - dist / R) * 13 * Math.sqrt(power) + 3; _v.set(d.x - p.x, 0, d.z - p.z).normalize().multiplyScalar(k); this.break(d, _v, car, 0);
    }
    for (const a of this.active) { _v.copy(a.pos).sub(p); const dist = _v.length(); if (dist > R) continue; const k = ((1 - dist / R) * 11 + 2) * a.spec.m; _v.divideScalar(dist + 0.01); a.body.applyImpulse({ x: _v.x * k, y: (0.5 + Math.abs(_v.y)) * k, z: _v.z * k }, true); if (a.spec.explode && !a.fuse) { a.fuse = true; this.fuses.push({ t: 0.1 + dist * 0.03, d: a, car, power: a.spec.explode }); } }
  }
  detonate(f) {
    const d = f.d; if (d.dead) return; const p = new THREE.Vector3();
    if (d.body) { p.copy(d.body.translation()); this.kill(d); } else { if (!d.alive && !d.active) return; if (d.active) { p.copy(d.active.pos); this.kill(d.active); } else { p.set(d.x, d.y + 0.5, d.z); d.alive = false; this.broken++; this.field.hide(d.handle); } }
    if (!d.body) this.ctx.events.emit('prop:broken', { kind: 'barrel', material: 'barril', position: p.clone(), velocity: new THREE.Vector3(0, 4, 0), car: f.car });
    this.explode(p, f.power, f.car);
  }
  postPhysics(h) {
    if ((this.step ^= 1)) this.scan();
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i]; a.age += h; a.prev.copy(a.pos); a.prevQ.copy(a.quat); if (!a.body.isSleeping()) { a.pos.copy(a.body.translation()); a.quat.copy(a.body.rotation()); a.rest = 0; } else a.rest += h;
      if (!a.solid && a.spec.solid && a.age > 0.45 && this.clear(a)) { a.solid = true; a.col.setCollisionGroups(GROUPS.prop); a.col.setSolverGroups(GROUPS.prop); }
      if (a.pos.y < -8) this.kill(a);
    }
    for (let i = this.fuses.length - 1; i >= 0; i--) { const f = this.fuses[i]; if ((f.t -= h) <= 0) { this.fuses.splice(i, 1); this.detonate(f); } }
  }
  clear(a) { for (const v of this.ctx.vehicles?.list ?? []) if (v.body) { const t = v.body.translation(); if (Math.hypot(t.x - a.pos.x, t.z - a.pos.z) < 3.4 + a.spec.b[0]) return false; } return true; }
  update(alpha) {
    const cam = this.ctx.camera.position;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i], far = a.pos.distanceToSquared(cam) > 900; let k = 1; const life = a.spec.keep ?? (far ? 9 : 16); if (a.age > life) { k = 1 - (a.age - life) / 0.8; if (k <= 0.02) { this.kill(a); continue; } }
      if (a.body.isSleeping() && a.written && k === 1) continue; a.written = a.body.isSleeping(); this.write(a, a.written ? 1 : alpha, k); a.d.kind.dynDirty = true;
    }
  }
  hitProp(prop, point, impulse, car) { if (!prop) return; if (prop.spec?.explode && impulse > 0.25 && !prop.fuse) { prop.fuse = true; this.fuses.push({ t: 0.02, d: prop, car, power: prop.spec.explode }); } }
  reset() {
    while (this.active.length) this.kill(this.active[0]); this.fuses.length = 0; for (const s of this.stumps) this.field.removeDynamic(s); this.stumps.length = 0;
    for (const d of this.all) if (!d.alive || d.fuse) { d.alive = true; d.col?.setEnabled(true); d.fuse = false; d.active = null; this.field.show(d.handle); } this.broken = 0;
  }
}
