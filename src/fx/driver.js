// Lee ctx.vehicles.list cada fotograma y alimenta humo, arena, agua, rodadas, chispas de llanta, averias y nitro.
import { RibbonSystem, MARK } from './ribbons.js';
import { SURF_COLOR } from './ground.js';
import { NEU, aigua } from './neu.js';

const rnd = (a, b) => a + Math.random() * (b - a), LOOSE = { sand: 1, dirt: 0.7, grass: 0.45, wetSand: 0.55, rock: 0.25, snow: 1, packed: NEU ? 0.55 : 0.35, ice: 0.12 };

export class VehicleDriver {
  constructor(ctx, em, ribbons, decals, ground, neu = null) { Object.assign(this, { ctx, em, ribbons, decals, ground, neu }); this.state = new WeakMap(); this.tmp = new ctx.THREE.Vector3(); this.tmp2 = new ctx.THREE.Vector3(); }

  st(v) {
    let s = this.state.get(v);
    if (!s) { s = { w: [0, 1, 2, 3].map(() => ({ smoke: 0, dust: 0, spray: 0, drops: 0, tr: RibbonSystem.track(), blood: 0, bc: [0, 0, 0], wet: 0, gy: 0, fo: 0, pa: 0, ge: 0 })), smoke: 0, fire: 0, nitro: 0, thr: 0, wreckT: 0, scrape: 0, oil: 0, vaho: 0, solta: 0, clavat: 0, wy: null, dins: false }; if (NEU && v.isPlayer) for (const q of s.w) q.tr.propi = true; this.state.set(v, s); }
    return s;
  }

  update(dt) {
    const list = this.ctx.vehicles?.list; if (!list || dt <= 0) return;
    const cam = this.ctx.camera.position;
    for (const v of list) {
      const p = v.position; if (!p) continue;
      const dist = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z); if (dist > 260) continue;
      const lod = dist < 40 ? 1 : dist < 90 ? 0.55 : 0.25, s = this.st(v);
      if (NEU) this.llac(v, s, dt); this.wheels(v, s, dt, lod); this.engine(v, s, dt, lod); this.exhaust(v, s, dt, dist); if (NEU) this.clava(v, s, dt, lod);
    }
  }

  /** Agujeros del hielo: al caer dentro, un chapuzon y despues chapoteo a la cota del lago (el mar esta a 0; el lago, no). */
  llac(v, s, dt) {
    const p = v.position, wy = s.wy = aigua(p.x, p.z), dins = wy !== null && p.y < wy + .3;
    if (dins && !s.dins) this.chof?.(v, p.x, wy, p.z, Math.max(9, Math.hypot(v.velocity.x, v.velocity.y, v.velocity.z)));
    else if (dins && Math.hypot(v.velocity.x, v.velocity.z) > 1.5 && Math.random() < 7 * dt) this.em.waterSpray(p.x + rnd(-1, 1), wy, p.z + rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 3, 3, .8, wy);
    s.dins = dins;
  }
  /** Entrar de golpe en nieve honda: el morro la revienta hacia delante. */
  clava(v, s, dt, lod) {
    const a = v.wheels?.[0], b = v.wheels?.[1]; if (!a?.point || !b?.point) return; s.clavat -= dt;
    const n = (a.contact && a.surface === 'snow' ? .5 : 0) + (b.contact && b.surface === 'snow' ? .5 : 0), vel = v.velocity, sp = Math.hypot(vel.x, vel.z);
    if (n - s.solta > .3 && s.clavat <= 0 && sp > 8 && lod > .3) { s.clavat = .5; const f = v.forward, k = Math.min(1, sp / 30); this.neu.rebent((a.point.x + b.point.x) / 2 + f.x * .6, Math.min(a.point.y, b.point.y), (a.point.z + b.point.z) / 2 + f.z * .6, vel.x, vel.z, k * (.35 + .65 * n), 1); }
    s.solta += (n - s.solta) * Math.min(1, dt * 5);
  }

  wheels(v, s, dt, lod) {
    const { em, ribbons, ctx } = this, vel = v.velocity, sp = Math.hypot(vel.x, vel.z), thr = v.controls?.throttle ?? 0, fx = v.forward?.x ?? 0, fz = v.forward?.z ?? 1;
    const ux = sp > .5 ? vel.x / sp : fx, uz = sp > .5 ? vel.z / sp : fz;
    for (let i = 0; i < 4; i++) {
      const w = v.wheels?.[i], q = s.w[i]; if (!w || !w.point) continue;
      if (!w.contact) { ribbons.stop(q.tr); continue; }
      const x = w.point.x, y = w.point.y, z = w.point.z, n = w.normal, nx = n?.x ?? 0, ny = n?.y ?? 1, nz = n?.z ?? 0, surf = w.surface ?? 'asphalt', slip = Math.min(1, w.slip ?? 0), rear = i > 1;
      const width = (rear ? v.def?.widthR : v.def?.widthF) ?? 0.28, hard = surf === 'asphalt' || surf === 'paving' || surf === 'curb' || surf === 'rock';
      // giro de rueda en vacio: el material sale despedido hacia atras
      const wheelV = Math.abs((w.spin ?? 0) * (w.radius ?? 0.36)), spinning = Math.max(0, wheelV - sp) , bx = -fx, bz = -fz;
      if (w.detached) { // llanta al aire: chispas
        if (sp > 3 && hard) { q.smoke += dt * 90 * lod; while (q.smoke > 1) { q.smoke--; em.sparks(x, y + .03, z, -ux, .35, -uz, 2, Math.min(14, sp * .7), .5, y); } }
        ribbons.stop(q.tr); continue;
      }
      let mark = -1, ma = 0, c = SURF_COLOR[surf] ?? SURF_COLOR.asphalt;
      if (hard) {
        if (slip > 0.22 && sp + spinning > 2.5) {
          const k = Math.min(1, (slip - .22) * 1.6); q.smoke += dt * (8 + 20 * k) * lod * (rear ? 1 : .5) * Math.min(1, (sp + spinning) / 9);
          while (q.smoke > 1) { q.smoke--; em.tyreSmoke(x, y, z, vel.x + bx * spinning * .25, 0, vel.z + bz * spinning * .25, k); }
          mark = MARK.rubber; ma = Math.min(.95, .25 + k * .85);
        }
        if (sp > 18 && i === 2) { q.dust += dt * Math.min(14, sp * .3) * lod; const o = v.wheels[3]?.point ?? w.point; while (q.dust > 1) { q.dust--; em.wake((x + o.x) / 2, (y + o.y) / 2, (z + o.z) / 2, vel.x, vel.z, Math.min(1, (sp - 18) / 26), NEU ? SURF_COLOR.snow : c); } } // estela de arena fina, continua y casi transparente
      } else if (surf === 'water' || (v.inWater && y < 0.3)) {
        if (sp > 2.5) { const k = Math.min(1, sp / 20); q.spray += dt * (10 + 26 * k) * lod; const side = i & 1 ? -1 : 1, lx = uz * side, lz = -ux * side; while (q.spray > 1) { q.spray--; em.waterSpray(x, Math.max(0, y), z, lx * .7 - ux * .5, lz * .7 - uz * .5, 2 + sp * .32, 1.6 + sp * .2, .5 + k, Math.max(-.02, y)); } }
        q.wet = 1;
      } else {
        const loose = LOOSE[surf] ?? .4, k = Math.min(1, (sp / 26) * .75 + slip * .6 + spinning / 22) * (rear ? 1 : .6);
        if (NEU) this.nevada(v, q, i, x, y, z, surf, loose, slip, sp, spinning, k, dt, lod, bx, bz, fx, fz);
        else if (k > .07) {
          const damp = surf === 'wetSand';
          q.dust += dt * (5 + 20 * k) * loose * lod; while (q.dust > 1) { q.dust--; if (!damp || Math.random() < .25) em.dust(x, y, z, vel.x * .28 + bx * spinning * .2, .3 + k, vel.z * .28 + bz * spinning * .2, k * (damp ? .4 : 1), c); }
          q.spray += dt * (14 + 46 * k) * loose * lod; // rociada: contraria al deslizamiento, abierta hacia fuera
          const lat = (vel.x * fz - vel.z * fx), side = Math.abs(lat) > 1.5 ? Math.sign(lat) * .8 : (i & 1 ? -.35 : .35); let dx = bx + fz * side * -1, dz = bz - fx * side * -1; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          while (q.spray > 1) { q.spray--; em.sandSpray(x, y, z, dx, dz, 2 + sp * .22 + spinning * .3, 1.4 + 4.6 * k, .35 + k, c, y); }
        }
        mark = surf === 'sand' || surf === 'wetSand' ? MARK.sand : surf === 'snow' || surf === 'packed' || surf === 'ice' ? MARK.snow : MARK.dirt; ma = (mark === MARK.sand ? .85 : mark === MARK.snow ? { snow: .95, packed: .20, ice: .22 }[surf] : .4) * Math.min(1, .35 + sp / 6);
      }
      // charcos de sangre: la rueda se mancha y deja rodada
      for (const d of this.decals.puddles) { const ax = d.x - x, az = d.z - z; if (ax * ax + az * az < d.r * d.r * 1.5 && Math.abs(d.y - y) < .6 && ctx.time.t - d.t < 40) { q.blood = 1; q.bc[0] = d.cr; q.bc[1] = d.cg; q.bc[2] = d.cb; break; } }
      if (q.blood > .04 && (hard || (NEU && surf !== 'snow')) && mark !== MARK.rubber) { mark = MARK.blood; ma = q.blood * .95; } q.blood = Math.max(0, q.blood - dt * sp * .045);
      if (q.wet > .04 && hard && mark < 0) { mark = MARK.wet; ma = q.wet * .4; } if (hard) q.wet = Math.max(0, q.wet - dt * sp * .03);
      if (mark < 0 || lod < .5) { ribbons.stop(q.tr); continue; }
      if (NEU && mark === MARK.snow) { // surco, huella o aranazos: el sombreador mezcla segun hondura, patinada y hielo, que cambian poco a poco para que no se vean cortes
        const lat = Math.abs(ux * fz - uz * fx), e = Math.min(1, dt * 14), pa = Math.min(1, Math.max(slip, spinning / 9, (lat - .06) * 1.6) + .45 * (v.controls?.brake ?? 0) * Math.min(1, sp / 7) + (rear ? .3 * thr * (1 - Math.min(1, sp / 14)) : 0));
        q.pa += (pa - q.pa) * e; q.fo += ((surf === 'snow' ? 1 : 0) - q.fo) * e; q.ge += ((surf === 'ice' ? 1 : 0) - q.ge) * e;
        if (!rear && lat < .05 && q.pa < .6) ribbons.stop(q.tr); // en recto la trasera pisa la rodada de la delantera
        else ribbons.roda(q.tr, x, y, z, nx, ny, nz, (width * (1 - .4 * lat) + .20 * lat) * .5, Math.min(1, .35 + sp / 6), q.fo, q.pa, q.ge);
        continue;
      }
      if (mark === MARK.blood) ribbons.extend(q.tr, x, y, z, nx, ny, nz, width, mark, ma, q.bc[0], q.bc[1], q.bc[2]);
      else if (mark === MARK.wet) ribbons.extend(q.tr, x, y, z, nx, ny, nz, width, mark, ma, .02, .02, .02);
      else ribbons.extend(q.tr, x, y, z, nx, ny, nz, width, mark, ma, c[0] * .92, c[1] * .9, c[2] * .88);
    }
  }

  /** Nieve y hielo, rueda a rueda: el dibujo suelta la nieve hacia arriba y casi parada respecto al suelo (o hacia atras si patina), y al derrapar la rueda la empuja de lado. */
  nevada(v, q, i, x, y, z, surf, loose, slip, sp, spinning, k, dt, lod, bx, bz, fx, fz) {
    const { neu } = this, vel = v.velocity, rear = i > 1, lat = vel.x * fz - vel.z * fx, dr = Math.min(1, Math.abs(lat) / 7) * Math.min(1, slip * 1.6 + .3), gel = surf === 'ice';
    if (surf === 'snow') k = Math.min(1, sp / 18 + slip * .6 + spinning / 16) * (rear ? 1 : .65); if (k < .05) return; // en la honda ya vuela a poca marcha
    const W = Math.min(34, sp + spinning), side = i & 1 ? -1 : 1, ob = (.25 + .025 * W) * side, ex = vel.x + bx * W * .84 + fz * ob, ez = vel.z + bz * W * .84 - fx * ob; // velocidad con que sale: la del coche menos la del dibujo, algo abierta hacia fuera
    q.dust += dt * (4 + 19 * k + 24 * dr) * (gel ? .16 : .25 + .75 * loose) * lod;
    while (q.dust > 1) { q.dust--; neu.pols(x, y, z, vel.x * .30 + ex * .3, (.2 + 1.3 * k + 1.2 * dr) * (.1 + 1.4 * loose), vel.z * .30 + ez * .3, Math.min(1, (k * .75 + dr * .6) * (gel ? .4 : .45 + .55 * loose))); }
    if (rear && !gel && sp > 6) { const e = Math.min(1, (sp - 6) / 22) * (.45 + .55 * loose); q.smoke += dt * (4 + (8 + 10 * loose) * e) * lod; while (q.smoke > 1) { q.smoke--; neu.estela(x, y, z, vel.x, vel.z, e, .1 + .9 * loose); } }
    q.spray += dt * (10 + 40 * k + 34 * dr) * (gel ? .5 : .30 + .70 * loose) * lod;
    if (gel) { const l = Math.hypot(ex, ez) || 1; while (q.spray > 1) { q.spray--; neu.gel(x, y, z, ex / l, ez / l, 1.5 + sp * .3 + spinning * .3, .25 + .5 * k + .8 * dr); } }
    else while (q.spray > 1) { q.spray--; neu.raig(x, y, z, ex, ez, .5 + .05 * W + 1.4 * dr, (Math.min(6.4, 1 + W * .27) * (.45 + .55 * k) + 1.4 * dr) * (rear ? 1 : .6) * (.35 + .65 * loose), .3 + .7 * k + .4 * dr, loose, y); }
  }

  engine(v, s, dt, lod) {
    const em = this.em, hp = v.hp ?? 1, dmg = Math.max(v.damage?.engine ?? 0, v.wrecked ? 1 : 0, hp < .5 ? (.5 - hp) * 1.6 : 0); if (dmg < .3) { s.wreckT = 0; return; }
    const e = v.model?.engine, a = this.tmp; if (e?.getWorldPosition) e.getWorldPosition(a); else a.copy(v.position).addScaledVector(v.forward ?? a.set(0, 0, 1), 1.2).y += .9;
    if (NEU ? s.wy !== null && a.y < s.wy + .1 : v.inWater && a.y < .1) return;
    const vel = v.velocity, k = Math.min(1, (dmg - .3) / .6); s.wreckT += dt;
    s.smoke += dt * (5 + 13 * k) * lod; while (s.smoke > 1) { s.smoke--; em.engineSmoke(a.x, a.y, a.z, vel.x, vel.y * .3, vel.z, k, .4 + .6 * k); }
    const burn = v.wrecked ? Math.max(0, 1 - Math.max(0, s.wreckT - 9) / 5) : hp < .22 || dmg > .82 ? .55 : 0;
    if (burn > 0) {
      s.fire += dt * 17 * burn * lod; while (s.fire > 1) { s.fire--; em.flame(a.x + rnd(-.35, .35), a.y - .15, a.z + rnd(-.35, .35), vel.x * .75, .6 + vel.y * .3, vel.z * .75, rnd(1.0, 1.9) * (.5 + .5 * burn), 11); }
      if (Math.random() < dt * 14 * burn) { em.gy = -1e4; em.embers(a.x, a.y, a.z, 1, .9, 2.4, .3); }
      const f = em.fireLight; if (burn > f.power) { f.x = a.x; f.y = a.y + .7; f.z = a.z; f.power = burn; }
    }
    if (v.wrecked && s.oil === 0) { s.oil = 1; const gy = this.ground.y(v.position.x, v.position.y, v.position.z); this.decals.add('oil', v.position.x + rnd(-.6, .6), gy, v.position.z + rnd(-.6, .6), 0, 1, 0, 3.2, .006, .005, .004, .9); } if (!v.wrecked) s.oil = 0;
  }

  exhaust(v, s, dt, dist) {
    const ex = v.model?.exhausts; if (!ex?.length || v.wrecked) return;
    const em = this.em, thr = v.controls?.throttle ?? 0, nitro = v.nitroOn ?? ((v.controls?.nitro ?? 0) > .5 && thr > .3 && (v.nitro ?? 0) > 0), rpm = v.rpm ?? 0, vel = v.velocity;
    if (dist < 80) {
      if (NEU && dist < 45) { // vaho del escape: se ve parado y al ralenti, y se deshace al correr
        const sp = Math.hypot(vel.x, vel.z), k = Math.max(0, 1 - sp / 17); s.vaho += dt * (5 + 9 * rpm) * k * (dist < 22 ? 1 : .5);
        while (s.vaho > 1) { s.vaho--; const o = ex[(Math.random() * ex.length) | 0], p = o.getWorldPosition(this.tmp), d = o.getWorldDirection(this.tmp2), q = .7 + 1.6 * rpm; this.neu.baf(p.x + d.x * .1, p.y, p.z + d.z * .1, vel.x * .7 + d.x * q, .12, vel.z * .7 + d.z * q, 1.25 + .6 * rpm, .24 + .20 * k); }
      }
      if (nitro) {
        s.nitro += dt * 60; let guard = 0;
        while (s.nitro > 1 && guard++ < 4) { s.nitro--; for (let i = 0; i < Math.min(ex.length, 4); i++) this.jet(ex[i], vel, 1); }
      } else if (s.thr > .6 && thr < .2 && rpm > .55 || s.pop > 0) { // petardeo al soltar
        if (s.pop === undefined || s.pop <= 0) s.pop = rnd(.12, .4); s.pop -= dt; if (Math.random() < dt * 16) this.jet(ex[(Math.random() * ex.length) | 0], vel, .5);
      }
    }
    s.thr += (thr - s.thr) * Math.min(1, dt * 9);
  }

  /** Llamarada de escape: dardo azul (nitro) o fogonazo naranja (petardeo). */
  jet(o, vel, nitro) {
    const p = o.getWorldPosition(this.tmp), d = o.getWorldDirection(this.tmp2), em = this.em, S = em.streak;
    if (nitro === 1) {
      const l = rnd(.8, 1.25); for (let k = 0; k < 8; k++) { const f = k / 8, x = p.x + d.x * f * l, y = p.y + d.y * f * l, z = p.z + d.z * f * l, j = f * .03; S.add(0, x + rnd(-j, j), y + rnd(-j, j), z + rnd(-j, j), vel.x, vel.y, vel.z, .045, .26 * (1 - f * .72) * rnd(.85, 1.1), .008, .16 + f * .55, .42 + f * .12, 2.6 - f * 1.7, 13 * (1 - f * .6), .02, .01, -1e4, 0); }
      S.add(0, p.x + d.x * .4, p.y + d.y * .4, p.z + d.z * .4, vel.x, vel.y, vel.z, .05, 1.1, 0, .15, .3, 1.3, 1.6, .02, .01, -1e4, 0);
      if (Math.random() < .1) em.engineSmoke(p.x + d.x, p.y, p.z + d.z, vel.x * .6, 0, vel.z * .6, 0, .1);
    } else { S.add(0, p.x + d.x * .15, p.y + d.y * .15, p.z + d.z * .15, vel.x + d.x * 3, vel.y, vel.z + d.z * 3, .07, .22, .01, 1, .62, .3, 9, .02, .01, -1e4, 0); em.flame(p.x + d.x * .3, p.y - .15, p.z + d.z * .3, vel.x + d.x * 4, .3, vel.z + d.z * 4, .45, 8); em.sparks(p.x, p.y, p.z, d.x + vel.x * .1, .2, d.z + vel.z * .1, 3, 5, .4, -1e4, .7); }
  }
  clear() { this.state = new WeakMap(); }
}
