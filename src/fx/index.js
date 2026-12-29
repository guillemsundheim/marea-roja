// Modulo FX: particulas en GPU, calcomanias, rodadas y luz de explosion. Se alimenta de eventos y del estado de los coches.
// API: emit(tipo, position, opts), decal(tipo, position, normal, size), clear(), stats, density (0..1 calidad).
import * as THREE from 'three';
import { createShared } from './shared.js';
import { createTextures } from './textures.js';
import { VolumeSystem } from './volumes.js';
import { StreakSystem, ChunkSystem } from './ballistic.js';
import { DecalSystem } from './decals.js';
import { RibbonSystem } from './ribbons.js';
import { Emitters, BLOOD } from './emitters.js';
import { VehicleDriver } from './driver.js';
import { createAmbient } from './ambient.js';
import { createGround } from './ground.js';
import { Neu, NEU, aigua } from './neu.js';
import { MOVIL } from '../core/device.js';

/** Cabida de los sistemas: en el movil, un tercio (se reserva y se sube entera). */
const cap = (n) => (MOVIL ? Math.ceil(n / 3) : n);

const QUALITY = { movil: 0.28, baja: 0.4, media: 0.7, alta: 1, ultra: 1.25 };
const ZERO = { x: 0, y: 0, z: 0 }, rnd = (a, b) => a + Math.random() * (b - a);
const PROP_MAT = [ // clase de prop -> material de los restos
  [/umbrella|sombrilla|toldo|towel|toalla/i, 'cloth'], [/palm|planta|bush|seto|tree/i, 'plant'], [/lamp|farola|metal|barril|barrel|bin|papelera|sign|senal|rail|bike|moto|kiosk/i, 'metal'],
  [/glass|cristal|window|bottle|botella|vending/i, 'glass'], [/stone|rock|concrete|hormigon|pot|maceta|wall|bollard|bolardo/i, 'rock'],
];
const BROKEN = { madera: 'wood', palmera: 'plant', farola: 'metal', arena: 'sand', sombrilla: 'cloth', hamaca: 'cloth', cono: 'plastic', barril: 'metal' }; // e.material de props

export async function createFx(ctx) {
  const shared = createShared(ctx), tex = createTextures(ctx), ground = createGround(ctx), root = new THREE.Group(); root.name = 'fx';
  const vol = new VolumeSystem(ctx, shared, tex, cap(3072)), streak = new StreakSystem(ctx, shared, cap(6144)), chunk = new ChunkSystem(ctx, shared, cap(1536));
  const decals = new DecalSystem(ctx, shared, ground, tex.decals, cap(320)), ribbons = new RibbonSystem(ctx, shared, cap(ctx.track.DEF.neu ? 18000 : 7000)), air = createAmbient(ctx, shared, cap(ctx.track.DEF.neu?.volves ?? 900));
  const em = new Emitters(ctx, vol, streak, chunk, decals, ground); em.fireLight = { x: 0, y: 0, z: 0, power: 0 };
  const neu = NEU ? new Neu(em) : null, driver = new VehicleDriver(ctx, em, ribbons, decals, ground, neu), FRED = [.93, .955, .985]; // FRED: lo que sueltan los golpes en un mapa nevado
  root.add(vol.mesh, streak.mesh, chunk.mesh, decals.mesh, ribbons.mesh, air);
  // Una sola luz puntual, siempre en la escena: encender y apagar luces recompilaria todos los materiales
  const light = new THREE.PointLight(0xff9a48, 0, 60, 2); light.name = 'fx.luz'; light.position.set(0, -500, 0); root.add(light);
  ctx.scene.add(root); ctx.render?.registerObject?.(root);
  // Todo visible durante la precompilacion para que los programas esten listos antes de la primera explosion
  for (const m of [vol, streak, chunk, decals, ribbons]) m.mesh.visible = true;
  await Promise.race([tex.ready, new Promise((r) => setTimeout(r, 12000))]); tex.ensure();

  const ev = ctx.events, sun = shared.u, tmp = new THREE.Vector3();
  const near = (p, d) => { const c = ctx.camera.position; return (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2 < d * d; };
  const tint = (c) => { if (Array.isArray(c)) return c; const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
  const carColor = (v) => { const c = new THREE.Color(v?.def?.color ?? '#888'); return [c.r, c.g, c.b]; };
  const bloodOf = (e) => e?.blood ? (e.blood === 'green' || e.blood === 'verde' ? BLOOD[1] : BLOOD[0]) : BLOOD[(((e?.kind ? String(e.kind).length : 0) + ((e?.position?.x ?? 0) * 7 | 0)) & 3) === 0 ? 1 : 0];

  ev.on('impact', (e) => {
    const p = e.point ?? e.car?.position; if (!p || !near(p, 160)) return;
    const v = e.car?.velocity ?? ZERO, n = e.normal ?? { x: 0, y: 1, z: 0 }, J = e.impulse ?? 1, rs = e.relSpeed ?? Math.hypot(v.x, v.z), k = Math.min(1, J / 14), gy = ground.y(p.x, p.y, p.z), sp = Math.hypot(v.x, v.z) || 1;
    if (e.kind === 'zombie' || e.kind === 'prop') return; // tienen sus propios eventos
    if (NEU && (e.kind === 'ground' || e.kind === 'static' || e.kind === 'wall') && rs > 3) { const s = ground.surface(p.x, p.z); if (s === 'snow') { neu.rebent(p.x, p.y, p.z, v.x * .7 + n.x * 3, v.z * .7 + n.z * 3, Math.min(1, .25 + k * .5 + rs / 45), .4); return; } if (s === 'ice') for (let i = em.n(8 + 10 * k); i > 0; i--) neu.gel(p.x, p.y, p.z, v.x / sp, v.z / sp, 3 + rs * .4, 1); } // contra el muro de nieve no saltan chispas
    const metal = e.kind === 'car' || e.kind === 'rail' || e.kind === 'wall' || e.kind === 'static' || e.kind === 'ground' || e.kind === 'tren';
    if (metal && rs > 2.5) { const m = Math.min(90, 6 + rs * 1.7 + J * 2.4) * (e.kind === 'ground' ? .5 : 1); em.sparks(p.x, p.y, p.z, v.x / sp * .75 + n.x * .4, .22 + Math.abs(n.y) * .1, v.z / sp * .75 + n.z * .4, m, Math.min(20, 4 + rs * .55), .5, gy, 1 + k * .4); if (k > .5) em.glow(p.x, p.y, p.z, 1.0 + k, .06, 1, .7, .4, 7); }
    if (J > 2.5) {
      const c = NEU ? FRED : e.kind === 'wall' || e.kind === 'static' ? [.55, .5, .44] : [.42, .38, .34]; for (let i = em.n(2 + 6 * k); i > 0; i--) em.dust(p.x, p.y - .2, p.z, v.x * .2 + n.x * 2, .6, v.z * .2 + n.z * 2, .25 + .5 * k, c);
      em.debris('metal', p.x, p.y, p.z, v.x * .5 + n.x * 3, 2, v.z * .5 + n.z * 3, 3 + 14 * k, carColor(e.car)); if (e.otherCar) em.debris('metal', p.x, p.y, p.z, v.x * .4, 2, v.z * .4, 2 + 8 * k, carColor(e.otherCar));
      if (e.kind === 'wall' || e.kind === 'static') em.debris('rock', p.x, p.y, p.z, n.x * 4, 2, n.z * 4, 4 + 14 * k, [.5, .45, .39]);
    }
  });
  ev.on('car:glass', (e) => { const p = e.position ?? e.car?.position, v = e.car?.velocity ?? ZERO; if (p && near(p, 120)) em.glass(p.x, p.y, p.z, v.x, v.y, v.z, 46); });
  ev.on('car:part', (e) => { const p = e.position ?? e.car?.position, v = e.velocity ?? e.car?.velocity ?? ZERO; if (!p || !near(p, 120)) return; em.sparks(p.x, p.y, p.z, v.x * .08, .5, v.z * .08, 22, 8, .7, ground.y(p.x, p.y, p.z)); em.debris('metal', p.x, p.y, p.z, v.x * .6, 2, v.z * .6, 7, carColor(e.car)); });
  let lastBoom = { t: -1, x: 0, z: 0 };
  const boom = (p, power) => { const t = ctx.time.t; if (t - lastBoom.t < .15 && Math.hypot(p.x - lastBoom.x, p.z - lastBoom.z) < 2) return; lastBoom = { t, x: p.x, z: p.z }; em.explosion(p.x, p.y, p.z, power); };
  ev.on('explosion', (e) => { if (e.position) boom(e.position, e.power ?? 1); });
  ev.on('car:wrecked', (e) => { const p = e.car?.position; if (!p) return; setTimeout(() => { if (Math.hypot(lastBoom.x - p.x, lastBoom.z - p.z) > 8 || ctx.time.t - lastBoom.t > 1) boom(p, 1.6); }, 60); });
  const wetAt = new WeakMap();
  if (NEU) driver.chof = (v, x, y, z, speed) => { const t = ctx.time.t, last = wetAt.get(v) ?? -9; wetAt.set(v, t); em.splash(x, y + .3, z, speed, v.velocity.x, v.velocity.z, t - last < .7 && t >= last); for (let i = em.n(14); i > 0; i--) { const a = Math.random() * 6.283; neu.gel(x + Math.cos(a) * 2, y, z + Math.sin(a) * 2, Math.cos(a), Math.sin(a), 6, 1); } };
  ev.on('car:splash', (e) => { const p = e.position ?? e.car?.position, v = e.car?.velocity ?? ZERO; if (!p) return; const t = ctx.time.t, last = e.car ? wetAt.get(e.car) ?? -9 : -9; if (e.car) wetAt.set(e.car, t); if (near(p, 220)) em.splash(p.x, NEU ? (aigua(p.x, p.z) ?? p.y) + .3 : p.y, p.z, e.speed ?? 8, v.x, v.z, t - last < .7 && t >= last); }); // se repite cada 0,12 s mientras rueda por el agua
  ev.on('car:land', (e) => {
    const v = e.car; if (!v?.wheels || !near(v.position, 140)) return; const k = Math.min(1, (e.airTime ?? .4) * .9);
    if (NEU) { for (const w of v.wheels) { if (!w.point) continue; const s = w.surface; if (s === 'ice') for (let i = 0; i < 4; i++) neu.gel(w.point.x, w.point.y, w.point.z, rnd(-1, 1), rnd(-1, 1), 4, 1); else if (s === 'snow' || s === 'packed') neu.rebent(w.point.x, w.point.y, w.point.z, v.velocity.x, v.velocity.z, (s === 'snow' ? .75 : .4) * (.35 + .65 * k)); else for (let i = em.n(4); i > 0; i--) neu.pols(w.point.x, w.point.y, w.point.z, rnd(-3, 3) + v.velocity.x * .3, .4, rnd(-3, 3) + v.velocity.z * .3, .3 * k); } }
    else for (const w of v.wheels) { if (!w.point) continue; const c = ground.color(w.surface), loose = w.surface === 'sand' || w.surface === 'dirt' || w.surface === 'wetSand' || w.surface === 'grass' || w.surface === 'snow'; for (let i = em.n(3 + 6 * k); i > 0; i--) { const a = Math.random() * 6.283; em.dust(w.point.x, w.point.y, w.point.z, Math.cos(a) * 4 + v.velocity.x * .3, .4, Math.sin(a) * 4 + v.velocity.z * .3, .25 + .5 * k, c); if (loose) em.sandSpray(w.point.x, w.point.y, w.point.z, Math.cos(a), Math.sin(a), 3 + 3 * k, 3 + 3 * k, .8, c, w.point.y); } }
    if (k > .6) em.sparks(v.position.x, ground.y(v.position.x, v.position.y, v.position.z) + .05, v.position.z, v.velocity.x * .06, .2, v.velocity.z * .06, 40 * k, 9, .6, v.position.y - .5);
  });
  ev.on('zombie:killed', (e) => { if (e.sec) return; const p = e.position, v = e.velocity ?? e.car?.velocity ?? ZERO; if (p && near(p, 150)) em.blood(p.x, Math.max(p.y + .2, ground.analytic(p.x, p.z) + .8), p.z, v.x * .8, Math.max(0, v.y) * .5, v.z * .8, Math.min(1.5, .7 + Math.hypot(v.x, v.z) / 26), bloodOf(e)); });
  ev.on('zombie:hit', (e) => { const p = e.position, v = e.velocity ?? e.car?.velocity ?? ZERO; if (p && near(p, 90)) { const c = bloodOf(e); for (let i = em.n(18); i > 0; i--) streak.add(2, p.x, p.y + rnd(.4, 1.3), p.z, v.x * .6 + rnd(-2, 2), rnd(0, 4), v.z * .6 + rnd(-2, 2), rnd(.5, 1.1), rnd(.012, .035), .03, c[0], c[1], c[2], .95, .5, 9.8, ground.analytic(p.x, p.z), 0); } });
  ev.on('prop:broken', (e) => {
    const p = e.position, v = e.velocity ?? e.car?.velocity ?? ZERO; if (!p || !near(p, 140)) return; if (NEU && e.neu) neu.rebent(p.x, p.y, p.z, v.x * .5, v.z * .5, e.neu, .3); const mat = BROKEN[e.material] ?? PROP_MAT.find(([r]) => r.test(e.kind ?? ''))?.[1] ?? (e.material === 'otro' ? 'metal' : 'wood'), y = p.y + .5;
    if (mat === 'cloth') { em.debris('wood', p.x, y, p.z, v.x * .6, 2, v.z * .6, 10, [.55, .42, .28]); em.debris('confetti', p.x, y + 1, p.z, v.x * .5, 3, v.z * .5, 14, [.75, .12, .08]); }
    else if (mat === 'sand') { const c = ground.color('sand'); for (let i = em.n(10); i > 0; i--) { const a = Math.random() * 6.283; em.sandSpray(p.x, p.y + .3, p.z, v.x * .5 + Math.cos(a) * 3, v.z * .5 + Math.sin(a) * 3, 3, 3, 1, c, p.y); } }
    else if (mat === 'plastic') em.debris('metal', p.x, y, p.z, v.x * .7, 3, v.z * .7, 8, [.8, .2, .04]);
    else if (mat === 'plant') { em.leaves(p.x, y + .5, p.z, 34, v.x * .4, v.z * .4); em.debris('wood', p.x, y, p.z, v.x * .5, 2, v.z * .5, 12, [.32, .22, .13]); }
    else if (mat === 'glass') em.glass(p.x, y, p.z, v.x * .6, 1, v.z * .6, 40);
    else if (mat === 'metal') { em.debris('metal', p.x, y, p.z, v.x * .6, 2, v.z * .6, 12, [.35, .35, .36]); em.sparks(p.x, y, p.z, v.x * .06, .4, v.z * .06, 26, 9, .6, ground.y(p.x, p.y, p.z)); }
    else em.debris(mat, p.x, y, p.z, v.x * .7, 2.4, v.z * .7, mat === 'wood' ? 30 : 18, mat === 'wood' ? [.50, .34, .20] : [.55, .5, .44]);
    for (let i = em.n(4); i > 0; i--) em.dust(p.x, p.y + .3, p.z, v.x * .3, .8, v.z * .3, .35, ground.color(ground.surface(p.x, p.z)));
  });
  ev.on('pickup', (e) => { const p = e.position ?? e.car?.position; if (p && near(p, 90)) { em.glow(p.x, p.y + .5, p.z, 2.4, .14, 1, .8, .45, 5); em.gy = -1e4; em.embers(p.x, p.y + .3, p.z, 40, 3.5, 5, .6); } });
  ev.on('shockwave', (e) => { const p = e.position ?? e.car?.position; if (!p || !near(p, 160)) return; const gy = ground.y(p.x, p.y, p.z); em.glow(p.x, p.y + .4, p.z, 5, .12, .75, .85, 1, 9); for (let i = em.n(24); i > 0; i--) { const a = Math.random() * 6.283; em.sparks(p.x + Math.cos(a) * 1.6, gy + .15, p.z + Math.sin(a) * 1.6, Math.cos(a), .25, Math.sin(a), 2, 15, .25, gy); } });
  ev.on('powerup:end', () => { const v = ctx.vehicles?.player, p = v?.position; if (p && ctx.game?.state === 'race' && !v.wrecked) { em.gy = -1e4; em.embers(p.x, p.y + .5, p.z, 14, 2.5, 3, .9); } }); // el efecto se deshace
  ev.on('race:end', (e) => { if (e.result && e.result !== 'derrota') party = 3.2; });
  ev.on('race:lap', (e) => { if (e.car?.isPlayer) party = Math.max(party, .3); });
  ev.on('game:state', (e) => { if ((e.to === 'countdown' && e.from !== 'paused') || e.to === 'menu') api.clear(); });
  let party = 0, partyT = 0, started = false;

  const EMIT = {
    smoke: (p, o) => { for (let i = o.count ?? 6; i > 0; i--) em.engineSmoke(p.x, p.y, p.z, o.vx, o.vy, o.vz, o.dark ?? .3, o.power ?? .6); },
    dust: (p, o) => { const c = o.color ?? ground.color(ground.surface(p.x, p.z)), r = o.size ?? 0, gy = r ? ground.y(p.x, p.y, p.z) : p.y; for (let i = o.count ?? 6; i > 0; i--) { const a = Math.random() * 6.283, l = r * rnd(.25, .6), v = r * rnd(1, 2.4); em.dust(p.x + Math.cos(a) * l, gy, p.z + Math.sin(a) * l, o.vx + Math.cos(a) * v, o.vy, o.vz + Math.sin(a) * v, o.power ?? .5, c); } }, // con size, corona que se abre
    sand: (p, o) => { const gy = ground.y(p.x, p.y, p.z); for (let i = o.count ?? 8; i > 0; i--) { const a = Math.random() * 6.283; em.sandSpray(p.x, p.y, p.z, Math.cos(a), Math.sin(a), 4 * (o.power ?? 1), 4 * (o.power ?? 1), 1, ground.color('sand'), gy); } },
    sparks: (p, o) => em.sparks(p.x, p.y, p.z, o.vx * .1, .5, o.vz * .1, o.count ?? 30, 6 + 6 * (o.power ?? 1), .7, ground.y(p.x, p.y, p.z)),
    fire: (p, o) => { for (let i = o.count ?? 1; i > 0; i--) em.flame(p.x + rnd(-.2, .2), p.y, p.z + rnd(-.2, .2), o.vx, o.vy, o.vz, (o.size ?? 1.4) * rnd(.8, 1.2), 11); },
    explosion: (p, o) => em.explosion(p.x, p.y, p.z, o.power ?? 1),
    splash: (p, o) => { const v = o.speed ?? 14 * (o.power ?? 1); em.splash(p.x, p.y, p.z, v, o.vx, o.vz); ctx.ocean?.addRipple?.(p.x, p.z, Math.min(1.6, .35 + v / 22)); }, // con car:splash la onda la pone el propio mar
    blood: (p, o) => em.blood(p.x, p.y, p.z, o.vx, o.vy, o.vz, o.power ?? 1, o.green ? BLOOD[1] : BLOOD[0]),
    debris: (p, o) => em.debris(o.material ?? 'rock', p.x, p.y, p.z, o.vx, o.vy, o.vz, o.count ?? 16, o.color ?? [.45, .4, .35]),
    glass: (p, o) => em.glass(p.x, p.y, p.z, o.vx, o.vy, o.vz, o.count ?? 40),
    confetti: (p, o) => { const c = o.color != null ? tint(o.color) : null; em.confetti(p.x, p.y, p.z, o.count ?? 160, c); if (c) em.glow(p.x, p.y, p.z, 1.8, .22, c[0], c[1], c[2], 7); },
    leaves: (p, o) => em.leaves(p.x, p.y, p.z, o.count ?? 20, o.vx, o.vz),
  };
  const api = {
    root, light, em, ground, ribbons, stats: { ms: 0, volumes: 0, visible: 0, coverage: 0 }, tex,
    /** opts: { velocity, power, count, color, material, green, size, speed } */
    emit(type, position, opts = {}) { const v = opts.velocity ?? ZERO; EMIT[type]?.(position, { ...opts, vx: v.x, vy: v.y, vz: v.z }); },
    decal(type, position, normal, size = 2, opts = {}) {
      const n = normal ?? { x: 0, y: 1, z: 0 }, c = opts.color ?? (type === 'blood' ? (opts.green ? BLOOD[1] : BLOOD[0]) : type === 'oil' ? [.006, .005, .004] : [.012, .01, .009]);
      decals.add(type, position.x, position.y, position.z, n.x, n.y, n.z, size, c[0], c[1], c[2], opts.opacity ?? 1);
    },
    clear() { vol.clear(); streak.clear(); chunk.clear(); decals.clear(); ribbons.clear(); driver.clear(); em.trails.length = em.burns.length = 0; em.flash.t = -10; party = 0; },
    update(dt) {
      const t0 = performance.now();
      if (!started) { started = true; for (const m of [vol, streak, chunk, decals, ribbons]) m.mesh.visible = false; }
      const q = QUALITY[ctx.render?.quality] ?? 1, over = vol.coverage > 7 ? 7 / vol.coverage : 1; em.density += (q * over - em.density) * .1; // control de sobredibujado
      decals.frame(); em.fireLight.power = 0;
      if (dt > 0) {
        driver.update(dt); em.update(dt); if (neu) { neu.alens(ctx.zombies?.list, dt); neu.penatxos(dt); }
        const w = sun.uWind.value, t = ctx.time.t; w.set(1.0 + .5 * Math.sin(t * .23), 0, -.75 + .4 * Math.sin(t * .31 + 1)); sun.uDeriva.value.addScaledVector(w, dt); // brisa del mar hacia tierra
        if (party > 0) { party -= dt; partyT -= dt; if (partyT <= 0) { partyT = .35; const c = ctx.camera, d = c.getWorldDirection(tmp); for (const s of [-1, 1]) em.confetti(c.position.x + d.x * 9 - d.z * 5 * s, c.position.y - 1, c.position.z + d.z * 9 + d.x * 5 * s, 70); } }
      }
      api.stats.emit = performance.now() - t0;
    },
    lateUpdate() {
      const t0 = performance.now(); if (!tex.ensure()) return; shared.frame();
      // destello en pantalla: lo escribe y lo apaga fx
      const E = ctx.render?.effects; if (E && em.screenFlash > 0) { em.screenFlash = em.screenFlash < .01 ? 0 : em.screenFlash * Math.exp(-ctx.time.dt * 9); E.flash = em.screenFlash; }
      // luz de explosion o de incendio
      const f = em.flash, a = (ctx.time.t - f.t) / f.dur, fl = sun.uFlash.value; let I = 0;
      if (a >= 0 && a < 1) { I = f.power * (1 - a) ** 2.2 * (.85 + .15 * Math.random()); light.position.set(f.x, f.y + a * 2, f.z); }
      else if (em.fireLight.power > 0) { const l = em.fireLight; I = 46 * l.power * (.75 + .25 * Math.sin(ctx.time.t * 31) * Math.sin(ctx.time.t * 17.3)); light.position.set(l.x, l.y, l.z); }
      light.intensity = I; fl.set(light.position.x, light.position.y, light.position.z, I * .3183);
      vol.update(sun.uWind.value); streak.flush(); chunk.flush(); ribbons.flush();
      const s = api.stats; s.ms += (performance.now() - t0 + (s.emit ?? 0) - s.ms) * .05; s.volumes = vol.n; s.visible = vol.visible; s.coverage = vol.coverage;
    },
  };
  return api;
}
