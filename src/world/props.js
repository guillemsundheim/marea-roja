// Todo lo que puebla el mundo: vegetacion, playa, paseo, edificios, hitos, rampas y destructibles. API en docs/CONTRATO.md.
import { loadAssets } from './props/assets.js';
import { Field } from './props/instancer.js';
import { Solids } from './props/solids.js';
import { Destructibles } from './props/destruct.js';
import { Landmarks } from './props/landmarks.js';
import { populate as sitges } from './props/mapas/sitges.js';
import { populate as montserrat } from './props/mapas/montserrat.js';
import { populate as nuria } from './props/mapas/nuria.js';
import { populate as tarragona } from './props/mapas/tarragona.js';
import { omplirOmbra } from '../render/neu_llum.js';

const MAPAS = { sitges, montserrat, nuria, tarragona };

export async function createProps(ctx) {
  const t0 = performance.now(), assets = await loadAssets(ctx), t1 = performance.now();
  const field = new Field(assets), solids = new Solids(ctx), destruct = new Destructibles(ctx, field), landmarks = new Landmarks(ctx, field);
  field.sun.copy(ctx.sunDir);
  const world = MAPAS[ctx.track.MAPA](ctx, { field, solids, destruct, landmarks, assets });
  field.build(); if (ctx.track.DEF.neu) omplirOmbra(ctx, field); ctx.scene.add(field.root); ctx.render?.registerObject?.(field.root);
  landmarks.update(0);

  ctx.events.on('explosion', (e) => { if (e?.position) destruct.onExplosion(e); });
  ctx.events.on('game:state', (e) => { if (e.to === 'countdown' && e.from !== 'paused') destruct.reset(); });

  ctx.events.on('lang', () => assets.relabel().catch((e) => console.warn('[props] carteles sin cambiar de lengua', e)));

  // publico de las gradas: se anima cuando pasan coches cerca y tira confeti en la salida, en cada vuelta y al pasar quien juega
  const U = assets.uniforms, gente = world.gente; let furor = 0, papel = 0, enfriado = 0;
  const fiesta = (k) => { furor = Math.max(furor, k); if (k > 0.8) papel = Math.max(papel, 3); };
  ctx.events.on('race:countdown', (e) => fiesta(e.n === 0 ? 1.3 : 0.7)); ctx.events.on('race:lap', (e) => fiesta(e.car?.isPlayer ? 1.3 : 0.8)); ctx.events.on('explosion', (e) => { if (e?.position && gente[0] && Math.hypot(e.position.x - gente[0].x, e.position.z - gente[0].z) < 90) fiesta(1); });
  function animaPublico(dt) {
    if (!gente.length) return; let near = 0; const mid = gente[gente.length >> 1];
    for (const v of ctx.vehicles?.list ?? []) { const p = v.position; if (!p) continue; const d = Math.hypot(p.x - mid.x, p.z - mid.z); if (d < 75) near = Math.max(near, (1 - d / 75) * (0.45 + Math.min(1, Math.abs(v.speed ?? 0) / 30))); }
    furor += ((near > furor ? near : 0.22) - furor) * (1 - Math.exp(-dt * (near > furor ? 3 : 0.55))); U.uCrowd.value += (Math.min(1.25, furor) - U.uCrowd.value) * Math.min(1, dt * 5);
    if ((enfriado -= dt) <= 0 && papel > 0 && ctx.fx && ctx.camera.position.distanceToSquared(mid) < 14400) { const g = gente[papel-- % gente.length]; ctx.fx.emit?.('confetti', g, { count: 60 }); enfriado = 0.35; }
  }

  const { tren } = world; // el tren que cruza la calzada, si el mapa lo tiene (props/tren.js)
  if (tren) ctx.events.on('game:state', (e) => { if (e.to === 'countdown' && e.from !== 'paused') tren.reset(); });

  let cpu = 0;
  return {
    obstacles: solids.obstacles, buildings: world.buildings, ramps: world.ramps, field, destruct, assets, stats: field.stats,
    timings: { carga: Math.round(t1 - t0), colocacion: Math.round(performance.now() - t1), ombra: omplirOmbra.compte },
    get cpuMs() { return cpu; },
    counts: () => Object.fromEntries([...field.kinds.values()].map((k) => [k.name, k.total])),
    hitProp: (prop, point, impulse, car) => destruct.hitProp(prop, point, impulse, car),
    explode: (pos, power, car) => destruct.explode(pos, power, car),
    reset: () => destruct.reset(),
    get broken() { return destruct.broken; },
    /** Tren (cuerpos cinematicos) y pasos a nivel [{ s, half, tIn, tOut }]: los miran el piloto, los choques y la grua. */
    tren, passos: tren?.passos,
    fixedUpdate: tren ? (h) => tren.fixedUpdate(h) : undefined,
    postPhysics: (h) => { destruct.postPhysics(h); tren?.postPhysics(h); },
    update(dt) { assets.uniforms.uPTime.value += dt; tren?.interpolate(ctx.time.alpha); landmarks.update(dt); animaPublico(dt); destruct.update(ctx.time.alpha); },
    lateUpdate() { const a = performance.now(); field.update(ctx.camera); cpu += (performance.now() - a - cpu) * 0.05; },
  };
}
