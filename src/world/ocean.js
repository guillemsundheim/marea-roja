// Modulo del mar: superficie, orilla, estelas y vida marina. Contrato en docs/CONTRATO.md
import * as THREE from 'three';
import { bakeDetail, bakeShore, bakeFoam } from './ocean/bake.js';
import { setTime, gerstnerHeight, shoreHeight, swashReach, swashThick } from './ocean/waves.js';
import { createSurface } from './ocean/surface.js';
import { createRipples } from './ocean/ripples.js';
import { createLife } from './ocean/life.js';
import { bakeObstacles } from './ocean/obstacles.js';
import { smoothstep, lerp, clamp } from '../core/noise.js';
import { MOVIL } from '../core/device.js';

export async function createOcean(ctx) {
  const T0 = performance.now(), shore = bakeShore(ctx.track), T1 = performance.now();
  await new Promise((r) => setTimeout(r)); // deja respirar a la pantalla de carga
  const baked = { shore, detail: bakeDetail(8), foam: null }, timings = { costa: Math.round(T1 - T0), detalle: Math.round(performance.now() - T1) };
  const ripples = createRipples(ctx), surf = createSurface(ctx, baked, ripples);
  ctx.scene.add(surf.group);
  const q = {}, focus = new THREE.Vector3(), u = surf.uniforms, lastCam = new THREE.Vector3(1e6, 0, 0); let sub = 0;

  /** Altura de la superficie del agua. En la arena seca devuelve un valor bajo el terreno (no hay agua). */
  function heightAt(x, z) {
    shore.read(x, z, q);
    const { D, rock, h } = q;
    if (D < -10) return Math.min(0, h - 0.5);
    const att = lerp(0.08 + 0.92 * smoothstep(4, 55, D), 0.3 + 0.7 * smoothstep(0, 22, D), rock) * smoothstep(-5, 2, D);
    let y = att > 0.001 ? gerstnerHeight(x, z) * att : 0;
    if (D < 95 && D > -3) y += shoreHeight(x, D, rock);
    if (D < 9) {
      const s = swashReach(x, rock), t = s.x + D;
      if (D < 0) y = t > 0 && h < 1.7 ? Math.max(y, Math.max(h, 0) + swashThick(t, s.up)) : Math.min(0, h - 0.05);
      else y += swashThick(t, s.up) * (1 - smoothstep(0, 9, D));
    }
    return y;
  }
  if (MOVIL) ctx.events.on?.('render:restored', () => { baked.foam = null; }); // la espuma solo existia en la GPU: ensure() la hornea otra vez
  const ensure = () => {
    const r = ctx.renderer ?? ctx.render?.renderer; if (!r || baked.foam) return;
    baked.foam = bakeFoam(r, MOVIL ? 512 : 1024, 8); u.uFoam.value = baked.foam;
  };
  ensure(); u.uShoreP.value = setTime(0, u.uWave.value);
  ctx.render?.registerObject?.(surf.group);

  const life = createLife(ctx, heightAt);

  // cuando ya esta todo el mundo creado: anillos de espuma de lo que corte el agua
  ctx.events.on?.('ready', () => {
    try { const o = bakeObstacles(ctx, shore, life.group); if (o) { u.uObs.value = o.texture; u.uObsR.value.copy(o.rect); u.uHasObs.value = 1; } } catch (e) { console.warn('[mar] sin mapa de obstaculos:', e.message); }
  });

  ctx.events.on?.('car:splash', (e) => { if (e?.position) ripples.add(e.position.x, e.position.z, clamp(0.5 + (e.speed ?? 8) * 0.07, 0.6, 2.2)); });
  /** Estela de las ruedas que pisan agua: una gota cada ~40 cm recorridos. */
  const trail = new WeakMap();
  function wakes() {
    const list = ctx.vehicles?.list; if (!list) return;
    for (const v of list) {
      const p = v.position; if (!p || p.y > 3 || !v.wheels) continue; const sp = Math.abs(v.speed ?? 0); if (sp < 1.2) continue;
      if (Math.abs(p.x - focus.x) + Math.abs(p.z - focus.z) > 60) continue;
      const l = trail.get(v) ?? { x: 1e9, z: 0 }; if (Math.hypot(p.x - l.x, p.z - l.z) < 0.42) continue; l.x = p.x; l.z = p.z; trail.set(v, l);
      for (const w of v.wheels) { const c = w.point; if (!c || w.detached) continue; const depth = heightAt(c.x, c.z) - c.y; if (depth > 0.02 && depth < 2.5) ripples.add(c.x, c.z, clamp(sp * 0.045 * (0.5 + depth * 2), 0.15, 1.6), 0, 0.45); }
    }
  }

  return {
    heightAt, surface: surf, life, timings,
    /** Onda + espuma en (x,z). fuerza ~0.3 rueda despacio, ~1 estela, ~4 zambullida. */
    addRipple(x, z, fuerza = 1, radio = 0) { ripples.add(x, z, fuerza, radio); },
    update(dt) { u.uShoreP.value = setTime(ctx.time.t, u.uWave.value); life.update(dt, ctx.time.t); },
    lateUpdate(dt) {
      ensure();
      const p = ctx.vehicles?.player?.position; focus.copy(p ?? ctx.camera.position);
      wakes(); ripples.update(dt, focus); surf.update(ctx.time.t);
      // camara sumergida: el mar es el dueno de effects.underwater. Entra y sale deprisa, y de golpe si la camara salta
      const c = ctx.camera.position, k = c.y < 2.5 && c.y < heightAt(c.x, c.z) ? 1 : 0, fx = ctx.render?.effects;
      sub = lastCam.distanceToSquared(c) > 9 ? k : clamp(sub + (k ? 1 : -1) * (ctx.time.realDt ?? dt) * 9, 0, 1); lastCam.copy(c);
      u.uSub.value = k; if (fx) fx.underwater = sub;
    },
  };
}
