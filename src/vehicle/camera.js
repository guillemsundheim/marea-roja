// Camaras: persecucion con muelle, vistas interiores, orbita, garaje y realizacion cinematografica.
import * as track from '../core/track.js';
import { BITS } from '../core/groups.js';
import { clamp, lerp, smoothstep } from '../core/noise.js';
import { JOC } from '../core/mapas/joc.js';

const CYCLE = ['chase', 'chaseFar', 'hood', 'bumper'], MODES = new Set([...CYCLE, 'cinematic', 'orbit', 'garage']);
const SEE = ((0xffff << 16) | (BITS.WORLD | BITS.RAIL | BITS.TREN)) >>> 0; // el tren tambien tapa: que no pase por dentro de la camara
const ROUGH = { asphalt: 0.012, paving: 0.012, ice: 0.008, packed: 0.022, snow: 0.045 }, GEL = track.LLOC?.llac; // temblor por el suelo; lo que falta, como la arena
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Postales para el menu: [s, lat, alto] de camara -> [s, lat, alto] de mirada, y cuanto se desplaza (m) durante el plano
const POSTALS = [
  { a: [500, 62, 3], b: [606, 20, 17], move: [26, -4, 1.4], fov: 46 }, // la iglesia de Sitges desde la playa; a la derecha, que el menu tapa la izquierda
  { a: [60, 30, 2.6], b: [190, -2, 5], move: [26, 0, 1.2], fov: 46 },
  { a: [2790, 13, 1.5], b: [2920, 2, 3], move: [30, 0, 0.6], fov: 52 },
  { a: [676, 14, 13], b: [820, -4, 2], move: [30, -6, 3], fov: 44 },
  { a: [1010, 34, 20], b: [1130, 0, 5], move: [22, 6, -5], fov: 48 },
  { a: [1650, -5, 3.4], b: [1790, 2, 2], move: [34, 3, -0.6], fov: 50 },
  { a: [1880, 5, 3], b: [2010, -2, 3.4], move: [38, 0, 1], fov: 48 },
  { a: [330, 62, 7], b: [390, -24, 5], move: [-34, -6, 3], fov: 42 },
];
/** Las del mapa, si trae las suyas: { ojo: [x, y, z], mira: [x, y, z], va: [dx, dy, dz] durante el plano, fov, pas: paso a nivel cuyo tren espera }. */
const SHOTS = JOC.postales ?? POSTALS;

export function createCamera(ctx) {
  const { THREE, RAPIER, camera, events } = ctx, V = THREE.Vector3;
  const pos = new V(), look = new V(), p = new V(), f = new V(), dir = new V(), want = new V(), from = new V(), t0 = new V(), t1 = new V(), up = new V(0, 1, 0), up0 = new V(), right = new V(), q = new THREE.Quaternion(), qRoll = new THREE.Quaternion(), ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  let yaw = 0, y = 0, dist = 7, fov = 62, roll = 0, trauma = 0, fresh = true, clock = 0, pull = 1, ahead = 0, back = false, spin = 0.7, accel = 0, lastSpeed = 0, shot = null, shotT = 0, postal = -1, sigue = 0, hist = null, lift = 0, jump = false, busy = 0, tilt = 0;

  const blocked = (a, b) => {
    // distancia libre de a hacia b (fraccion 0..1); los objetos delgados (postes, troncos) no cuentan
    if (!ctx.physics) return 1;
    t0.copy(b).sub(a); const l = t0.length(); if (l < 0.01) return 1; t0.divideScalar(l);
    const cast = (ox) => {
      ray.origin.x = a.x; ray.origin.y = a.y; ray.origin.z = a.z; t1.copy(b).addScaledVector(right, ox).sub(a).normalize(); ray.dir.x = t1.x; ray.dir.y = t1.y; ray.dir.z = t1.z;
      return ctx.physics.castRay(ray, l + 0.35, true, undefined, SEE);
    };
    const h = cast(0); if (!h) return 1;
    const kind = ctx.colliderInfo.get(h.collider.handle)?.kind;
    if (kind === 'static' || kind === 'prop') { const h1 = cast(0.9), h2 = cast(-0.9); if (!h1 || !h2) return 1; }
    return clamp((h.timeOfImpact - 0.35) / l, 0.12, 1);
  };
  const floor = (v, gap) => {
    let g = track.heightAt(v.x, v.z); const w = ctx.ocean?.heightAt?.(v.x, v.z); if (w != null && v.z > track.coastZ(v.x) - 12) g = Math.max(g, w);
    if (GEL && g < track.LLOC.LLAC_Y && g > track.LLOC.LLAC_Y - 4 && GEL(v.x, v.z) < 0) g = track.LLOC.LLAC_Y; // el hielo tapa el fondo del lago
    if (v.y < g + gap) v.y = g + gap;
  };

  // cuanto hay que subir para ver por encima de los coches que se cuelan entre la camara y el protagonista (ahora y en el proximo medio segundo)
  const crowd = (car, a, b, n = 6) => {
    let up = 0; const cv = car.velocity ?? up0;
    for (const o of ctx.vehicles?.list ?? []) {
      if (o === car || !o.def) continue;
      const op = o.position, of = o.forward, hl = o.def.length / 2 + 0.9, hw = o.def.width / 2 + 0.35, top = op.y + o.def.height + 0.45;
      if (Math.abs(op.x - a.x) + Math.abs(op.z - a.z) > 22) continue;
      for (let j = 0; j < 3; j++) {
        const e = j * 0.22, ex = op.x + (o.velocity.x - cv.x) * e, ez = op.z + (o.velocity.z - cv.z) * e;
        for (let k = 0; k < n; k++) {
          const t = k * 0.13, x = lerp(a.x, b.x, t) - ex, z = lerp(a.z, b.z, t) - ez;
          if (Math.abs(x * of.x + z * of.z) < hl && Math.abs(x * of.z - z * of.x) < hw) up = Math.max(up, (top - lerp(a.y, b.y, t)) / (1 - t));
        }
      }
    }
    return clamp(up, 0, 3.2);
  };
  // y si aun asi la camara cae dentro de un coche, sale por el techo; devuelve lo que ha subido
  const outside = (car, v) => {
    let up = 0;
    for (const o of ctx.vehicles?.list ?? []) {
      if (o === car || !o.def) continue;
      const x = v.x - o.position.x, z = v.z - o.position.z, of = o.forward, top = o.position.y + o.def.height + 0.3;
      if (v.y < top && v.y > o.position.y - 0.6 && Math.abs(x * of.x + z * of.z) < o.def.length / 2 + 0.3 && Math.abs(x * of.z - z * of.x) < o.def.width / 2 + 0.3) { up += top - v.y; v.y = top; }
    }
    return up;
  };
  const rise = (car, dt, n) => { const over = crowd(car, want, from, n); lift += (over - lift) * damp(over > lift ? 10 : 1.6, dt); if (fresh) lift = over; want.y += lift; };

  function chase(car, dt, far) {
    const v = car.velocity, sp = Math.hypot(v.x, v.z), L = car.def?.length ?? 4.6, H = car.def?.height ?? 1.4, dead = car.wrecked;
    f.copy(car.forward); f.y = 0; f.normalize();
    // rumbo: entre el morro y la velocidad, para ver el costado del coche en los derrapes
    const wrongWay = car.speed < -2, mix = wrongWay || car.airTime > 0.8 ? 0 : 0.6 * smoothstep(5, 14, sp); dir.copy(f); if (mix && !dead) dir.multiplyScalar(1 - mix).addScaledVector(v, mix / sp).normalize();
    const goal = Math.atan2(dir.x, dir.z), looking = !!ctx.input?.lookBack; if (looking !== back) { back = looking; fresh = true; }
    if (fresh) { yaw = goal; y = p.y; pull = 1; accel = 0; lastSpeed = car.speed; }
    if (!dead) yaw += angle(goal - yaw) * damp(lerp(4.2, 7.5, smoothstep(5, 40, sp)), dt); else yaw += dt * 0.12;
    y += (p.y - y) * damp(car.airTime > 0.15 ? 5 : 14, dt);
    if (dt > 0) { const a = clamp((car.speed - lastSpeed) / dt, -25, 25); lastSpeed = car.speed; accel += (a - accel) * damp(4, dt); }
    const n = clamp(sp / 62, 0, 1.2), nitro = car.nitroOn ? 1 : 0, big = Math.max(0, H - 1.4);
    const D = (far ? 8.4 : 4.15) + L * 0.5 + big * 1.1 + n * (far ? 1.6 : 0.9) + clamp(accel * 0.045, -0.8, 0.7) + nitro * 0.5 + (dead ? 2 : 0);
    dist += (D - dist) * damp(5, dt); if (fresh) dist = D;
    const hgt = (far ? 3.3 : 1.95) + big * 0.75 - n * (far ? 0.5 : 0.4) + (dead ? 0.8 : 0), sgn = back ? -1 : 1, cy = Math.sin(yaw), cz = Math.cos(yaw);
    want.set(p.x - cy * dist * sgn, y + hgt, p.z - cz * dist * sgn);
    right.set(-cz, 0, cy);
    // cuestas de montana: cuesta abajo la camara sube y mira mas abajo, cuesta arriba al reves; por debajo del 6 % no actua (ni en Sitges)
    const fy = JOC.caida === Infinity || car.airTime > 0.15 ? 0 : clamp(car.forward.y, -0.2, 0.2), hill = fy * smoothstep(0.06, 0.1, Math.abs(fy)); tilt += (hill - tilt) * damp(3, dt); if (fresh) tilt = hill;
    want.y -= tilt * dist * 0.6 * sgn;
    from.set(p.x, p.y + H, p.z); rise(car, dt);
    // anticipacion: la mirada se va hacia el interior de la curva
    const wY = car.angular ? -car.angular.y : 0; ahead += (clamp(wY * sp * 0.055, -2.6, 2.6) - ahead) * damp(3.5, dt); if (fresh) ahead = 0;
    look.set(p.x + cy * sgn * (2.4 + n * 5), lerp(y, p.y, 0.5) + 0.95 + big * 0.5 - n * 0.1, p.z + cz * sgn * (2.4 + n * 5)).addScaledVector(right, ahead * sgn);
    look.y += tilt * (2.4 + n * 5) * 0.7 * sgn;
    // nunca atraviesa terreno, muros ni edificios
    from.set(p.x, p.y + H * 0.85 + 0.25, p.z); const free = blocked(from, want); pull = free < pull ? free : pull + (free - pull) * damp(2.5, dt); if (fresh) pull = free;
    if (pull < 0.995) { want.sub(from).multiplyScalar(pull).add(from); want.y += (1 - pull) * 0.5; }
    lift = Math.min(3.2, lift + outside(car, want)); floor(want, GEL && car.inWater ? 2.1 : 0.55); pos.copy(want); // al hundirse en el lago, la camara se queda arriba
    const F = (far ? 56 : 60) + 20 * Math.pow(n, 1.4) + nitro * 9; fov += (F - fov) * damp(nitro ? 5 : 3, dt); if (fresh) fov = F;
    const R = clamp(wY * sp * 0.0016, -0.05, 0.05); roll += (R - roll) * damp(4, dt);
    camera.position.copy(pos); camera.up.copy(up); camera.lookAt(look);
  }

  function inside(car, dt, low) {
    const d = car.def, h = car.tune?.hull, sp = Math.abs(car.speed), n = clamp(sp / 62, 0, 1.2), s = ctx.input?.lookBack ? -1 : 1;
    if (low) pos.set(0, 0.62 + (car.tune?.hull.clear ?? 0.25) * 0.5, s * (d.length * 0.5 + 0.22)); else pos.set(0, d.height * Math.max(h?.deck ?? 0.6, 0.58) + 0.42 + (h?.eye ?? 0), s > 0 ? d.length * (h?.eyeZ ?? (h?.cabF ?? 0.15) + 0.03) : -d.length * 0.5 - 0.1);
    q.copy(car.quaternion); if (!hist || fresh) hist = q.clone(); hist.slerp(q, damp(28, dt)); camera.position.copy(pos).applyQuaternion(hist).add(p);
    // mira algo hacia la salida de la curva y amortigua el cabeceo
    look.set(clamp(car.angular.y * sp * 0.12, -3, 3), -0.9 + (low ? 0.5 : 0), s * 22).applyQuaternion(hist).add(camera.position); camera.up.copy(up).lerp(car.up, 0.55).normalize(); camera.lookAt(look);
    const F = (low ? 70 : 66) + 20 * n ** 1.3 + (car.nitroOn ? 8 : 0); fov += (F - fov) * damp(4, dt); if (fresh) fov = F; roll *= 1 - damp(6, dt);
  }

  function orbit(car, dt, garage) {
    const L = car.def?.length ?? 4.7, H = car.def?.height ?? 1.4; spin += dt * (garage ? 0 : 0.22 + 0.9 * busy); clock += dt;
    const h0 = Math.atan2(car.forward.x, car.forward.z), a = garage ? h0 + 0.62 + Math.sin(clock * 0.16) * 0.55 : spin, d = garage ? L * 1.18 + 1.5 : 2 + L * 0.95 + Math.sin(spin * 0.7) * 1.1, hg = garage ? 0.95 + Math.sin(clock * 0.11) * 0.25 : 1.7 + Math.sin(spin * 0.45) * 0.9;
    want.set(p.x + Math.sin(a) * d, p.y + hg + H * 0.15, p.z + Math.cos(a) * d); right.set(-Math.cos(a), 0, Math.sin(a));
    from.set(p.x, p.y + H + 0.3, p.z); if (!garage) { rise(car, dt, 7); const k = blocked(from, want); pull = k < pull ? k : pull + (k - pull) * damp(2, dt); if (fresh) pull = k; want.sub(from).multiplyScalar(pull).add(from); busy += ((lift > 0.5 || pull < 0.6 ? 1 : 0) - busy) * damp(3, dt); } // si algo tapa el coche, gira mas deprisa hasta dejarlo atras
    floor(want, 0.45); if (fresh) { pos.copy(want); fov = garage ? 40 : 48; } pos.lerp(want, damp(garage ? 5 : 8, dt)); if (!garage) outside(car, pos);
    // en el garaje, lo mas alto del coche (baca, mastil, cucurucho) queda por debajo de la parrilla de coches
    look.set(p.x, p.y + (garage ? Math.max(H * 0.42, (car.def?.alto ?? H) - (0.16 + (JOC.garaje?.alza ?? 0)) * d) : H * 0.5), p.z); camera.position.copy(pos); camera.up.copy(up); camera.lookAt(look); fov += ((garage ? 40 : 48) - fov) * damp(3, dt); roll *= 1 - damp(5, dt);
    if (garage && JOC.garaje?.alza) camera.rotateX(JOC.garaje.alza); // el coche baja en el cuadro y detras cabe lo alto del mapa
    // deja sitio al panel de la interfaz: desplaza el encuadre sin deformarlo
    if (garage && api.shift) camera.translateX(-api.shift * d * 0.3);
  }

  /** Planos de postal por el circuito (menu, sin coche que seguir). */
  function postals(dt) {
    // las que esperan al tren (pas: numero de paso a nivel) no salen en la rueda: se cuelan cuando esta a punto de cruzar
    const q = ctx.props?.passos, ve = (i) => { const u = q?.[SHOTS[i].pas]?.tIn; return u > 1.2 && u < 3; }, tren = q && clock > 3 && !(SHOTS[postal]?.pas >= 0) ? SHOTS.findIndex((P, i) => P.pas >= 0 && ve(i)) : -1;
    shotT -= dt; if (postal < 0 || shotT <= 0 || fresh || tren >= 0) { if (tren >= 0) { sigue = postal; postal = tren; } else { postal = fresh && postal < 0 ? 0 : ((SHOTS[postal].pas >= 0 ? sigue : postal) + 1) % SHOTS.length; for (let i = 0; i < SHOTS.length && SHOTS[postal].pas >= 0; i++) postal = (postal + 1) % SHOTS.length; } shotT = 9.5; clock = 0; jump = true; }
    const P = SHOTS[postal]; clock += dt; const k = clock / 9.5, e = k - 0.5;
    const place = (out, [s, l, h], m) => { const o = track.sample(s + m[0], l + m[1]); out.set(o.x, Math.max(o.y - (Math.abs(l) > 16 ? 1.5 : 0), track.heightAt(o.x, o.z)) + h + m[2], o.z); };
    if (P.ojo) { pos.fromArray(P.ojo).addScaledVector(t0.fromArray(P.va), e); look.fromArray(P.mira).addScaledVector(t0, e * 0.35); }
    else { place(pos, P.a, [P.move[0] * e, P.move[1] * e, P.move[2] * e]); place(look, P.b, [P.move[0] * e * 0.35, 0, 0]); }
    floor(pos, 0.9);
    camera.position.copy(pos); camera.up.copy(up); camera.lookAt(look); fov = P.fov - k * 3; roll = Math.sin(clock * 0.3) * 0.006;
  }

  /** Realizacion de television: camaras a pie de pista que esperan, siguen y cortan. */
  function broadcast(car, dt) {
    shotT -= dt; const d0 = shot ? shot.p.distanceTo(p) : 0;
    if (!shot || fresh || shotT <= 0 || (d0 > 70 && shot.near) || (shot.near && d0 > 34)) {
      const v = Math.max(car.speed, 8), s = car.trackPos?.s ?? track.project(p.x, p.z).s, low = Math.random() < 0.6; let best = null;
      for (let i = 0; i < 6 && !best; i++) {
        const side = Math.random() < 0.65 ? 1 : -1, o = track.sample(s + v * (1.5 + Math.random() * 0.9) + 10, 0), l = side * (o.hw + 1.2 + Math.random() * 2.5), b = track.sample(o ? s + v * (1.5 + Math.random()) + 10 : s, l);
        from.set(b.x, Math.max(b.y, track.heightAt(b.x, b.z)) + (low ? 0.7 : 2.4 + Math.random() * 2.5), b.z); want.copy(p); want.y += 1; right.set(1, 0, 0); if (blocked(from, want) > 0.96 || i === 5) best = from.clone();
      }
      shot = { p: best, near: false }; shotT = 6.5; look.copy(p); hist = null; jump = true;
    }
    if (d0 < 18) shot.near = true;
    t1.copy(p).addScaledVector(car.velocity, 0.06); t1.y += 0.7; look.lerp(t1, fresh ? 1 : damp(12, dt)); camera.position.copy(shot.p); camera.up.copy(up); camera.lookAt(look);
    const d = Math.max(3, shot.p.distanceTo(p)), F = clamp((2 * Math.atan(4.4 / d) * 180) / Math.PI, 14, 62); fov += (F - fov) * (fresh ? 1 : damp(4, dt)); roll = 0;
  }

  const api = {
    mode: 'chase', target: null, shift: 0, get trauma() { return trauma; },
    setMode(m) { if (!MODES.has(m) || api.mode === m) return; api.mode = m; api.cut(); },
    /** Corte: la siguiente imagen arranca ya colocada, sin inercia. */
    cut() { fresh = true; shot = null; hist = null; },
    shake(a) { trauma = Math.min(1, trauma + Math.max(0, a) * (1 - trauma * 0.5)); },
    cycle() { if (!CYCLE.includes(api.mode)) return; api.userMode = CYCLE[(CYCLE.indexOf(api.mode) + 1) % CYCLE.length]; api.setMode(api.userMode); },

    update(dtScaled) {
      const real = ctx.time.realDt || dtScaled, menu = api.mode === 'garage' || api.mode === 'orbit' || (api.mode === 'cinematic' && !api.target), dt = menu && !(ctx.paused && api.mode !== 'garage') ? real : dtScaled;
      const car = api.target ?? (api.mode === 'cinematic' ? null : ctx.vehicles?.player ?? ctx.vehicles?.list?.[0] ?? null);
      if (dtScaled === 0 && ctx.paused && !fresh && !menu) return;
      if (!car) { postals(dt); finish(dt, null); return; }
      p.copy(car.position);
      let m = api.mode; if (car.wrecked && (m === 'hood' || m === 'bumper')) m = 'chase';
      if (m !== api._last) { api._last = m; fresh = true; }
      // un salto de posicion (grua, reaparicion) es un corte
      if (!fresh && api._lp && api._lp.distanceToSquared(p) > 144) fresh = true; (api._lp ??= new V()).copy(p);
      if (m === 'chase' || m === 'chaseFar') chase(car, dt, m === 'chaseFar'); else if (m === 'hood' || m === 'bumper') inside(car, dt, m === 'bumper'); else if (m === 'cinematic') broadcast(car, dt); else orbit(car, dt, m === 'garage');
      finish(dt, car);
    },
  };

  function finish(dt, car) {
    if (fresh || jump) ctx.render?.cut?.(); // que el postproceso no mezcle el plano anterior con este
    fresh = jump = false; trauma = Math.max(0, trauma - dt * 1.35);
    const t = ctx.time.t, sp = car ? Math.abs(car.speed ?? 0) : 0; let rough = 0;
    if (car?.wheels?.length && CYCLE.includes(api.mode) && car.contacts > 0) { const s = car.wheels[2].surface; rough = (ROUGH[s] ?? 0.075) * smoothstep(8, 55, sp) + (car.nitroOn ? 0.06 : 0); }
    const a = trauma * trauma + rough;
    if (a > 0.0005) {
      const n = (k, s) => Math.sin(t * k + s) * 0.6 + Math.sin(t * k * 1.73 + s * 2.1) * 0.4, inC = api.mode === 'hood' || api.mode === 'bumper' ? 0.5 : 1;
      camera.translateX(n(47, 1) * a * 0.28 * inC); camera.translateY(n(53, 4) * a * 0.3 * inC);
      q.setFromEuler(eul.set(n(41, 2) * a * 0.035, n(37, 7) * a * 0.035, n(33, 5) * a * 0.07)); camera.quaternion.multiply(q);
    }
    if (roll) camera.quaternion.multiply(qRoll.setFromAxisAngle(AXZ, -roll));
    fov = clamp(fov, 10, 105); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const e = ctx.render?.effects;
    if (e) {
      const driving = car && CYCLE.includes(api.mode);
      e.speed = driving ? clamp(smoothstep(24, 66, sp) * 0.75 + (car.nitroOn ? 0.4 : 0), 0, 1) : 0; e.shake = clamp(trauma * trauma, 0, 1);
    }
  }
  const eul = new THREE.Euler(), AXZ = new V(0, 0, 1);

  // --- sacudidas
  const mine = (car) => car && car === (api.target ?? ctx.vehicles?.player);
  events.on('impact', (e) => { if (e.scrape) { if (mine(e.car) || mine(e.otherCar)) api.shake(0.05); return; } const m = mine(e.car) ? e.car : mine(e.otherCar) ? e.otherCar : null; if (m && e.kind !== 'zombie') api.shake(clamp(((e.impulse * 1000) / m.def.mass) * 0.042, 0.04, 0.85)); });
  events.on('car:land', (e) => { if (mine(e.car)) api.shake(clamp(e.speed * 0.045, 0, 0.6)); });
  events.on('explosion', (e) => { const d = camera.position.distanceTo(t0.copy(e.position)); api.shake(clamp((1 - d / 75) * 0.95 * Math.sqrt(e.power ?? 1), 0, 1)); });
  events.on('car:recovered', (e) => { if (mine(e.car)) api.cut(); });
  events.on('action:camera', () => api.cycle());
  events.on('game:state', ({ to, from }) => { if (to === 'countdown' && from !== 'paused' && api.userMode) queueMicrotask(() => { if (api.mode === 'chase') api.setMode(api.userMode); }); });
  return api;
}
