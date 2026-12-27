// Modulo vehicles: alta y baja de coches, bucle fijo, mandos del jugador, eventos y modo de prueba ?drive=1.
import * as track from '../core/track.js';
import { CAR_DEFS, carDef } from './carDefs.js';
import { clamp } from '../core/noise.js';
import { Vehicle } from './physics/vehicle.js';
import { Contacts } from './physics/contacts.js';
import { loadCarModel } from './physics/modelLoader.js';
import { buildFallbackWorld } from './physics/fallbackWorld.js';
import { DebrisPool } from './damage/debris.js';
import { runDents } from './damage/deform.js';
import { Driver, deltaS, prepareRoutes, resetRoutes } from './ai/driver.js';

const DRIVING = new Set(['race', 'results']), LIMPIA = new Set(['snow', 'packed', 'ice']);

export async function createVehicles(ctx) {
  import('./carModel.js').then((m) => m.warmCarPrograms?.(ctx)).catch(() => {}); // compila los programas del coche mientras carga el resto
  const { THREE, events } = ctx, list = [], contacts = new Contacts(ctx), debris = new DebrisPool(ctx), tmp = new THREE.Vector3(); let next = 0;
  if (!ctx.terrain) buildFallbackWorld(ctx);
  const stats = { ms: 0 }; let epoch = 0; // clear() cancela las altas que aun estaban cargando

  const api = {
    list, player: null, debris, stats, defs: CAR_DEFS,

    /** Crea un coche. Sin y, se posa sobre la calzada o el terreno. `ai: false` lo deja sin piloto. */
    async spawn(id, { isPlayer = false, x, z, y, heading = 0, name, ai = !isPlayer } = {}) {
      const def = carDef(id) ?? CAR_DEFS[0], e = epoch, model = await loadCarModel(ctx, def.id);
      if (e !== epoch) return null;
      if (x == null) { const g = track.gridSlot(list.length); x = g.x; z = g.z; heading = g.heading; }
      if (y == null) { const p = track.project(x, z); y = Math.abs(p.lat) < p.hw + 2.5 ? p.y : track.heightAt(x, z); y += 0.03; }
      ctx.scene.add(model.root);
      const car = new Vehicle(ctx, def, model, { isPlayer, name, x, y, z, heading }); car.index = next++;
      car.progress = deltaS(car.trackPos.s, track.START_S); car._s = car.trackPos.s;
      if (ai) { car.ai = new Driver(ctx, car); prepareRoutes(ctx); }
      list.push(car); if (isPlayer) api.player = car;
      model.setHeadlights?.(true); ctx.render?.registerObject?.(model.root);
      return car;
    },
    remove(car) { const i = list.indexOf(car); if (i >= 0) { list.splice(i, 1); car.dispose(); contacts.forget(car); if (api.player === car) api.player = null; } },
    clear() { epoch++; while (list.length) api.remove(list[list.length - 1]); while (debris.list.length) debris.remove(debris.list[0], true); contacts.pairs.clear(); api.player = null; resetRoutes(); },

    fixedUpdate(h) {
      const t0 = performance.now(), state = ctx.game?.state, driving = !ctx.game || DRIVING.has(state);
      for (const car of list) {
        const c = car.controls;
        if (car.manual) { car.step(h); continue; } // mandos puestos a mano (pruebas)
        if (car.isPlayer && !(car.autopilot || state === 'results')) {
          const i = ctx.input?.state; if (i) { const on = !ctx.game || state === 'race' || state === 'countdown'; for (const k in c) c[k] = on ? i[k] ?? 0 : 0; }
        } else if (car.ai && (driving || state === 'countdown')) { if (car.ai.enabled !== false) car.ai.think(h); }
        else if (car.isPlayer && state === 'results' && !car.wrecked) (car.pilot ??= new Driver(ctx, car)).think(h); // paseo triunfal
        else if (car.autopilot) (car.pilot ??= new Driver(ctx, car)).think(h);
        else { c.throttle = c.steer = c.nitro = c.brake = 0; c.handbrake = 1; }
        car.step(h);
      }
      stats.acc = (stats.acc ?? 0) + performance.now() - t0;
    },
    postPhysics(h) {
      const t0 = performance.now();
      for (const car of list) {
        car.postStep(h); let d = car.trackPos.s - car._s; if (d > track.LENGTH / 2) d -= track.LENGTH; else if (d < -track.LENGTH / 2) d += track.LENGTH;
        car.progress += d; car._s = car.trackPos.s;
      }
      contacts.process(h); debris.postStep();
      stats.acc += performance.now() - t0;
    },
    update(dt) {
      const t0 = performance.now(), a = ctx.time.alpha;
      for (const car of list) {
        car.interpolate(a); car.placeWheels(dt); car.dmg.update(dt);
        const m = car.model; if (m._brake !== car.brakeLight) { m._brake = car.brakeLight; m.setBrake?.(car.brakeLight); }
        // la arena y el polvo ensucian; el agua limpia, y la nieve un poco
        const w = car.wheels[2]; let dirt = car.dirt; if (car.inWater) dirt -= dt * 0.12; else if (w.contact && LIMPIA.has(w.surface)) dirt -= dt * 0.02; else if (w.contact && w.surface !== 'asphalt' && w.surface !== 'paving') dirt += dt * 0.012 * Math.min(1, car.speedAbs / 20);
        car.dirt = clamp(dirt, 0, 1); if (Math.abs(car.dirt - (m._dirt ?? 0)) > 0.02) { m._dirt = car.dirt; m.setDirt?.(car.dirt); }
      }
      debris.update(dt, a); runDents();
      stats.acc = (stats.acc ?? 0) + performance.now() - t0; stats.ms += (stats.acc - stats.ms) * 0.05; stats.last = stats.acc; stats.acc = 0;
    },
  };

  events.on('race:reset', () => { const ids = list.map((c) => c.def.id); import('./carModel.js').then((m) => m.releaseLiveries(ids)).catch(() => {}); });
  events.on('lang', () => import('./carModel.js').then((m) => m.repaintLiveries()).catch((e) => console.warn('[vehicles] rotulos sin repintar', e)));

  // --- explosiones: empujon radial con vuelo y daño
  const CHAIN = 0.6, CHAIN_DMG = 0.25, CHAIN_UP = 6, CHAIN_SIDE = 6; // al jugador, una cadena de barriles le cuenta como un solo golpe: s, vida antes de blindaje y m/s
  events.on('explosion', ({ position: p, power = 1, car: by, source }) => {
    const root = Math.sqrt(power), far = 5.5 + 4.5 * root, near = 3.6 + 3.1 * root, now = ctx.time.t; // alcance del empujon a rivales; alcance del daño y de todo lo que afecta al jugador
    for (const car of list) {
      if (car === source) continue;
      const me = car.isPlayer, R = me ? near : far; tmp.copy(car.com).sub(p); const d = tmp.length(); if (d > R) continue;
      const f = (1 - d / R) ** 1.2 * power, m = car.def.mass, heavy = Math.min(1, 1500 / m) ** 0.5; tmp.y = 0; tmp.normalize();
      const dv = Math.min(13, 9.5 * f) * heavy; let side = dv * 0.55, up = dv * 0.75, hurt = d < near ? 0.24 * (1 - d / near) ** 1.2 * power : 0;
      if (me) {
        const b = car.blast ??= { t: -9, up: 0, side: 0, hurt: 0 }; if (now - b.t > CHAIN) b.up = b.side = b.hurt = 0; b.t = now;
        up = Math.max(0, Math.min(up - b.up, CHAIN_UP - Math.max(0, car.body.linvel().y))); side = Math.min(side, CHAIN_SIDE - b.side); hurt = Math.min(hurt, CHAIN_DMG - b.hurt); b.up += up; b.side += side; b.hurt += hurt;
      }
      const k = me ? 0.5 : 1, off = car.com.clone().addScaledVector(car.left, (Math.random() - 0.5) * 0.9 * k).addScaledVector(car.forward, (Math.random() - 0.5) * 1.2 * k); off.y -= 0.2;
      car.body.applyImpulseAtPoint({ x: tmp.x * side * m, y: up * m, z: tmp.z * side * m }, off, true); car.tumble = Math.max(car.tumble, (me ? 0.5 : 1.1) * Math.min(1, f)); car.stun = Math.max(car.stun, me ? 0.6 : 1);
      if (hurt > 0.002) car.applyDamage(hurt, car.com.clone().addScaledVector(tmp, -car.def.width * 0.5), tmp.clone(), by && by !== car ? by : null);
    }
  });
  // sin modulo game, las teclas de reparar y volver a pista funcionan aqui
  events.on('action:recover', () => { if (!ctx.game && api.player) api.player.recover(); });
  events.on('action:repair', () => { if (!ctx.game && api.player) api.player.repair(1); });

  if (ctx.params?.get('drive')) events.on('ready', async () => {
    if (ctx.game) return;
    const n = Number(ctx.params.get('rivales') ?? 5), pid = ctx.params.get('coche') ?? 'tiburon', others = CAR_DEFS.map((d) => d.id).filter((id) => id !== pid);
    const spawn = (id, i, o) => { const g = track.gridSlot(i); return api.spawn(id, { x: g.x, z: g.z, heading: g.heading, ...o }); };
    for (let i = 0; i < n; i++) await spawn(others[i % others.length], i, {});
    const me = await spawn(pid, n, { isPlayer: true }); me.autopilot = ctx.params.get('drive') === 'auto'; api.ready = true;
  });
  return api;
}
