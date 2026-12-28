// Bidones de potenciador: reparto por el mundo, modelo instanciado, recogida y efectos.
import { rng, clamp } from '../core/noise.js';
import { TYPES, TYPE } from './powerupTypes.js';
import { RULES } from './config.js';
import { JOC } from '../core/mapas/joc.js';
import { createDrums } from './drums.js';
import { t as tr } from '../core/i18n.js';

const PICK_R = 2.7;

export function createPowerups(ctx, game) {
  const { THREE, events, track: T } = ctx;
  const items = [], active = new Map(), fuses = [], drums = createDrums(ctx, RULES.pickupCount);
  const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), wave = { t: -1, x: 0, y: 0, z: 0 };
  let grav = null, bagIdx = 0, scaleNow = 1, camBack = null;
  const bag = []; for (const t of TYPES) for (let i = 0; i < t.w; i++) bag.push(t.id);
  const saca = () => { const id = bag[bagIdx++ % bag.length]; return ctx.net && id === 'tiempo' ? 'creditos' : id; }; // en una sala no hay tiempo que ganar
  /** Lo que trae un bidon cuando vuelve a salir. En una sala depende solo de cual es y de las veces que se ha cogido: el mismo en todos los aparatos. */
  const torna = (it) => { if (ctx.net) bagIdx = items.length + it.i + it.gen * 13; return saca(); };

  // ---------------------------------------------------------------- reparto
  /** Normal de la calzada (cuesta y peralte), para tumbar el halo sobre ella. */
  const roadNormal = (p) => { const x = p.tz * p.bank - p.slope * p.tx, z = -p.tx * p.bank - p.slope * p.tz, l = Math.hypot(x, 1, z); return { x: x / l, y: 1 / l, z: z / l }; };
  function place() {
    const r = rng(7331); items.length = 0; if (ctx.net) bag.sort(); // el barajado parte del anterior: en una sala, siempre del mismo
    for (let i = bag.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; }
    const free = (x, z) => !ctx.props?.obstacles?.some?.((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 1.8) ** 2) && !items.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < 400);
    const N = RULES.pickupCount, sm = {}, ramp = (x, z) => ctx.props?.ramps?.some?.((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < 49);
    for (const [x, z] of JOC.bidones) if (items.length < N && free(x, z)) { const y = Math.max(ctx.terrain?.surfaceHeight?.(x, z) ?? T.heightAt(x, z), T.LLOC?.llac?.(x, z) < 0 ? T.LLOC.LLAC_Y : -99), n = T.normalAt(x, z); items.push({ x, y, z, nx: n.x, nz: n.z, type: saca(), taken: 0, seed: r() * 6.28, pop: 1 }); } // premio de los atajos; en el lago, sobre el hielo
    const M = N - items.length; for (let i = 0; i < M; i++) for (let tries = 0; tries < 24; tries++) {
      const s = T.START_S + 60 + ((i + (r() - 0.5) * 0.7) * (T.LENGTH - 90)) / M, zone = T.zoneAt(s), c = T.sample(s, 0, sm), hw = c.hw, roll = r();
      let lat;
      if (zone === 'paseo') lat = roll < 0.3 ? (r() * 2 - 1) * (hw - 1.6) : roll < 0.42 ? hw + 3.5 : 26 + r() * 34; // la playa se explora
      else lat = (r() * 2 - 1) * (hw - 1.6); // fuera de la playa hay quitamiedos y pinos: siempre en la calzada
      const p = T.sample(s, lat, {}), onRoad = Math.abs(lat) < hw + 1.8, y = onRoad ? p.y : T.heightAt(p.x, p.z), n = onRoad ? roadNormal(p) : T.normalAt(p.x, p.z);
      if (!onRoad && (y < 0.35 || n.y < 0.86)) continue;
      if (ctx.props?.passos?.some((q) => Math.abs(T.wrapS(s - q.s + T.LENGTH / 2) - T.LENGTH / 2) < q.half + 12)) continue; // nada que recoger en la via del tren
      if ((!free(p.x, p.z) || ramp(p.x, p.z)) && tries < 22) continue;
      items.push({ x: p.x, y, z: p.z, nx: n.x, nz: n.z, type: saca(), taken: 0, seed: r() * 6.28, pop: 1 }); break;
    }
    items.forEach((it, i) => { it.i = i; it.gen = 0; }); drums.assign(items);
  }

  // ---------------------------------------------------------------- efectos
  const me = () => ctx.vehicles?.player;
  const START = {
    tiempo: () => game.addTime(20, 'bidón'),
    creditos: () => game.addCredits(1500, 'bidón'),
    nitro: (v) => { v.nitro = 1; },
    reparacion: (v) => { v.repair?.(1); if (!v.wrecked) game.revive = null; events.emit('repair:free', { car: v }); },
    onda: (v) => shockwave(v),
    lunar: () => { const g = ctx.physics?.gravity; if (g && !grav) { grav = g.y; ctx.physics.gravity = { x: 0, y: grav * 0.33, z: 0 }; } },
    congelados: () => freeze(true),
    agarre: (v) => { v.gripScale = 1.9; },
    gigante: (v) => { v.powerScale = 1.35; const c = ctx.camRig; if (c?.mode === 'chase') { camBack = c.mode; c.setMode('chaseFar'); } },
  };
  const STOP = {
    lunar: () => { if (grav !== null) { ctx.physics.gravity = { x: 0, y: grav, z: 0 }; grav = null; } },
    congelados: () => freeze(false),
    agarre: () => { const v = me(); if (v) v.gripScale = 1; },
    gigante: () => { const v = me(), c = ctx.camRig; if (v) v.powerScale = 1; if (camBack && c?.mode === 'chaseFar') c.setMode(camBack); camBack = null; },
  };
  // Congelar: si el módulo de zombis lo ofrece, lo hace él; si no, se le ralentiza el reloj.
  let icy = null;
  function freeze(on) {
    const z = ctx.zombies; if (!z) return;
    if (z.setFrozen) { z.setFrozen(on); return; }
    if (on && !icy) { icy = {}; for (const m of ['update', 'fixedUpdate']) if (typeof z[m] === 'function') { const f = z[m]; icy[m] = f; z[m] = (dt) => f.call(z, dt * 0.04); } }
    else if (!on && icy) { Object.assign(z, icy); icy = null; }
  }
  function shockwave(v, ajena) {
    const p = v.position; Object.assign(wave, { t: 0, x: p.x, y: p.y, z: p.z });
    if (!ajena) ctx.zombies?.killInRadius?.(p.x, p.z, 17, v); // los de la onda de otro los cuenta su aparato
    for (const r of ctx.vehicles.list) {
      if (r === v || !r.body) continue; _v.copy(r.position).sub(p); const d = _v.length(); if (d > 38) continue;
      const k = 1 - d / 38, m = r.def?.mass ?? 1500; _v.y = 0; _v.normalize().multiplyScalar(m * 23 * k); _v.y = m * 9 * k;
      r.body.applyImpulse?.({ x: _v.x, y: _v.y, z: _v.z }, true); const s = m * 1.4 * k;
      r.body.applyTorqueImpulse?.({ x: (Math.random() - 0.5) * s, y: (Math.random() - 0.5) * s, z: (Math.random() - 0.5) * s }, true);
      r.applyDamage?.(0.22 * k, r.position, _v.normalize(), v); if (!ajena) game.style.markHit(r);
    }
    ctx.fx?.emit?.('dust', p, { size: 6, count: 40 }); ctx.camRig?.shake?.(1); events.emit('shockwave', { position: p, car: v });
  }
  function fuse(pos) { if (fuses.length < 14) fuses.push({ x: pos.x, y: pos.y, z: pos.z, t: 0.5 + Math.random() * 0.25 }); }
  function onRivalHit(v, rival, e) {
    if (!active.has('gigante') || !rival.body) return;
    // masa ×3: el rival recibe el resto del impulso que le habría dado un coche el triple de pesado
    const m = rival.def?.mass ?? 1500; _v.copy(rival.position).sub(v.position); _v.y = 0; _v.normalize().multiplyScalar(Math.min(m * 12, (e.impulse ?? 2) * 1400)); _v.y = m * 2.4;
    rival.body.applyImpulse?.({ x: _v.x, y: _v.y, z: _v.z }, true); rival.applyDamage?.(0.1, e.point ?? rival.position, _v.normalize(), v);
  }

  function give(id) {
    const t = TYPE[id], v = me(); if (!t || !v) return;
    if (t.dur) { const had = active.get(id); active.set(id, { type: id, t: t.dur, dur: t.dur }); if (!had) START[id]?.(v); } else START[id]?.(v);
    game.effects = [...active.values()];
    events.emit('announce', { text: tr(`bidon.${id}.nombre`), sub: tr(`bidon.${id}.nota`), style: t.bad ? 'bad' : 'info' });
  }
  function end(id) { active.delete(id); STOP[id]?.(); game.effects = [...active.values()]; events.emit('powerup:end', { type: id }); }

  /** Sale del suelo: lo ha cogido ese coche. */
  function agafat(it, car, rest) {
    it.taken = rest; it.pop = 0; const position = { x: it.x, y: it.y + 1.2, z: it.z };
    events.emit('pickup', { car, type: it.type, position }); ctx.fx?.emit?.('confetti', _v.set(it.x, it.y + 1.2, it.z), { count: 24, color: TYPE[it.type].color });
  }

  return {
    items, active, give, fuse, onRivalHit, drums, ona: (v) => shockwave(v, true), canvi: false, // canvi: hay un bidon cogido aqui que contar a la sala
    /** Un bidon segun el aparato de otro jugador: veces que se ha cogido y segundos que le faltan para volver a salir (0: esta ahi). */
    rebut(i, gen, rest, car) {
      const it = items[i]; if (!it) return; const mes = (gen - it.gen + 256) & 255;
      if (mes && mes < 128) { it.gen = gen; if (it.taken <= 0 && rest > 0) agafat(it, car, rest); else if (rest > 0) it.taken = rest; else { it.taken = 1e-3; } } // el ha cogido uno que aqui aun no constaba
      else if (!mes && it.taken > rest + 0.6) it.taken = Math.max(1e-3, rest); // aqui el reloj ha estado parado
    },
    reset() { for (const id of [...active.keys()]) end(id); fuses.length = 0; wave.t = -1; scaleNow = 1; bagIdx = 0; this.canvi = false; place(); game.effects = []; },
    clearEffects() { for (const id of [...active.keys()]) end(id); fuses.length = 0; },
    /** Mandos alterados (lo llama el filtro de entrada de game). */
    filterInput(s, t) {
      if (active.has('frenos')) { s.brake *= 0.12; s.handbrake *= 0.25; if ((me()?.speed ?? 0) < 2) s.brake = Math.min(1, s.brake * 8); }
      if (active.has('resaca')) s.steer = clamp(s.steer * 0.75 + Math.sin(t * 2.1) * 0.42 + Math.sin(t * 5.3) * 0.16, -1, 1);
    },
    fixedUpdate(h) {
      const v = me(); if (!active.has('agarre') || !v?.body || v.airTime > 0.1 || v.wrecked) return;
      // agarre infinito: se anula la deriva lateral con el volante mandando sobre la guiñada
      const lv = v.body.linvel(), r = v.body.rotation(); _v.set(1, 0, 0).applyQuaternion(_q.set(r.x, r.y, r.z, r.w));
      const lat = lv.x * _v.x + lv.y * _v.y + lv.z * _v.z, m = v.body.mass?.() || v.def?.mass || 1500, k = -lat * m * Math.min(1, 9 * h);
      v.body.applyImpulse({ x: _v.x * k, y: 0, z: _v.z * k }, true);
    },
    update(dt) {
      const v = me(), racing = game.state === 'race';
      for (const a of active.values()) if (game.corriendo && (a.t -= dt) <= 0) end(a.type); // en una sala, tambien con el menu abierto: la carrera sigue
      if (v) {
        if (active.has('nitro')) v.nitro = 1;
        const want = active.has('gigante') ? 1.55 : 1; scaleNow += (want - scaleNow) * Math.min(1, dt * 5);
        const root = v.model?.root; if (root && (scaleNow > 1.002 || root.scale.x !== 1)) { const s = Math.abs(scaleNow - 1) < 0.002 ? 1 : scaleNow; root.scale.setScalar(s); }
        if (active.has('gigante') && racing) ctx.zombies?.killInRadius?.(v.position.x, v.position.z, 2.9, v);
        if (racing && !game.ending) for (const it of items) {
          if (it.taken > 0 || (v.wrecked && it.type !== 'reparacion')) continue; // a un pecio solo le sirve el chapista
          const dx = it.x - v.position.x, dz = it.z - v.position.z;
          if (dx * dx + dz * dz < PICK_R * PICK_R && Math.abs(it.y - v.position.y) < 3.2) {
            game.stats.pickups++; it.gen = (it.gen + 1) & 255; this.canvi = true; agafat(it, v, RULES.pickupRespawn); give(it.type);
          }
        }
      }
      for (const it of items) if (it.taken > 0 && (it.taken -= dt) <= 0) { it.taken = 0; it.pop = 0; it.type = torna(it); drums.assign(items); }
      for (let i = fuses.length - 1; i >= 0; i--) {
        const f = fuses[i]; if ((f.t -= dt) > 0) continue; fuses.splice(i, 1);
        events.emit('explosion', { position: new THREE.Vector3(f.x, f.y + 0.5, f.z), power: 0.45, car: v }); ctx.zombies?.killInRadius?.(f.x, f.z, 4.2, v);
      }
      if (wave.t >= 0 && (wave.t += dt / 0.85) > 1) wave.t = -1;
      drums.update(dt, items, wave, game.state !== 'menu' && game.state !== 'garage');
    },
  };
}
