// Arranque y bucle principal. Contrato entre modulos: docs/CONTRATO.md
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Events } from './core/events.js';
import { createInput } from './core/input.js';
import * as track from './core/track.js';
import { preload } from './core/preload.js';
import { showCrash } from './core/crash.js';
import { need } from './core/need.js';
import { MOVIL } from './core/device.js';
import { t } from './core/i18n.js';
import { MAPA, MAPAS, arrancado } from './core/mapa.js';
import { createPorta } from './net/porta.js';

const params = new URLSearchParams(location.search);

// nombre, cargador, funcion (texto de carga: i18n 'carga.<nombre>'). El orden es el de creacion y el de update().
const MODULES = [
  ['render', () => import('./render/index.js'), 'createRender'],
  ['terrain', () => import('./world/terrain.js'), 'createTerrain'],
  ['ocean', () => import('./world/ocean.js'), 'createOcean'],
  ['nubes', () => import('./world/nubes.js'), 'createNubes'],
  ['props', () => import('./world/props.js'), 'createProps'],
  ['fx', () => import('./fx/index.js'), 'createFx'],
  ['vehicles', () => import('./vehicle/index.js'), 'createVehicles'],
  ['zombies', () => import('./world/zombies.js'), 'createZombies'],
  ['game', () => import('./game/index.js'), 'createGame'],
  ['camRig', () => import('./vehicle/camera.js'), 'createCamera'],
  ['ui', () => import('./ui/index.js'), 'createUi'],
  ['audio', () => import('./audio/index.js'), 'createAudio'],
];
/** Sin alguno de estos no se puede jugar. */
const VITAL = ['render', 'terrain', 'props', 'vehicles', 'game', 'camRig', 'ui'];
const only = params.get('mods')?.split(',');

const STEP = 1 / 120;
const ctx = {
  THREE, RAPIER, params, track,
  events: new Events(),
  scene: new THREE.Scene(),
  camera: new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.15, 4000),
  time: { t: 0, dt: 0, scale: 1, alpha: 0, step: STEP, frame: 0 },
  /** Direccion HACIA el sol: la pone cada mapa (siempre con z > 0); ?sol=x,y,z para probar otra. */
  sunDir: new THREE.Vector3(...(params.get('sol')?.split(',').map(Number) ?? track.DEF.sol)).normalize(),
  dev: params.has('dev'),
};
window.__game = ctx;
ctx.input = createInput(ctx);
const mods = []; // los modulos vivos, en el orden en que se llaman
ctx.porta = createPorta(ctx, mods);

const status = (text, f) => { ctx.loading = { text, f }; ctx.events.emit('loading', ctx.loading); globalThis.__setLoading?.(text, f); };

async function boot() {
  if (typeof DecompressionStream === 'undefined' || typeof OffscreenCanvas === 'undefined') { globalThis.__setLoading?.(t('carga.antiguo'), 1, true); return; } // iPhone sin pasar a iOS 16.4
  if (MAPA !== MAPAS[0]) document.querySelector('#loading h1')?.insertAdjacentHTML('afterend', `<h2>${t(`mapas.${MAPA}.nombre`)}</h2>`);
  status(t('carga.inicio'), 0);
  // El codigo y los ficheros grandes se piden ya, mientras la CPU prepara la fisica
  const active = MODULES.filter(([n]) => (!only || only.includes(n)) && (n !== 'ocean' || track.MAR) && (n !== 'nubes' || track.DEF.nubes) && (n !== 'audio' || globalThis.isSecureContext !== false)); // sin https el navegador no da el motor de sonido; el mar de agua, el de nubes o ninguno
  let broken = null; // sin terreno o sin coches no hay juego: mejor decirlo
  const loading = Promise.all(active.map(([n, load]) => need(load).catch((e) => { console.error(`[modulo ${n}] no carga:`, e); if (n !== 'audio') broken ??= e; return null; })));
  if (!only) preload(ctx);
  await need(() => RAPIER.init());
  ctx.physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  // Rapier 0.21 repasa en JS TODOS los colliders (~3000) al final de cada step() por si un cuerpo blando ha creado o
  // roto alguno: era dos tercios del coste de la fisica y la mitad de la basura por fotograma. Aqui no hay cuerpos
  // blandos, y createX/removeX ya mantienen esos mapas. Es un metodo interno: package.json fija la version exacta;
  // si se actualiza Rapier o se usan cuerpos blandos, revisar esta linea.
  ctx.physics.mapNewSoftBodies = () => {};
  ctx.physics.timestep = STEP;
  ctx.eventQueue = new RAPIER.EventQueue(true);
  /** Datos por collider: ctx.colliderInfo.get(collider.handle) -> { kind, ... } */
  ctx.colliderInfo = new Map();

  const loaded = await loading;
  if (!import.meta.env.DEV && broken) throw broken;
  for (let i = 0; i < active.length; i++) {
    if (globalThis.__version?.going()) return; // se esta recargando con la version nueva: que esta no llegue al menu
    const [name, , fn] = active[i];
    status(t('carga.' + name), (i + 0.5) / active.length);
    await new Promise((r) => setTimeout(r)); // deja pintar la pantalla de carga
    const t0 = performance.now();
    try { if (loaded[i]) ctx[name] = await loaded[i][fn](ctx); } catch (e) { console.error(`[modulo ${name}] falla al crear:`, e); if (e?.red && name !== 'audio') throw e; if (VITAL.includes(name)) arrancado(false); }
    ctx.timings = { ...ctx.timings, [name]: Math.round(performance.now() - t0) };
  }
  if (!ctx.render) { // respaldo minimo para probar modulos sueltos
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(renderer.domElement);
    ctx.scene.background = new THREE.Color('#9cc4d8');
    const sun = new THREE.DirectionalLight('#ffd9a8', 4); sun.position.copy(ctx.sunDir).multiplyScalar(100);
    ctx.scene.add(sun, new THREE.HemisphereLight('#a9cbe8', '#b09468', 1.6));
    ctx.renderer = renderer;
    ctx.render = { render: () => renderer.render(ctx.scene, ctx.camera), registerObject() {} };
  }
  status(t('carga.gpu'), 0.97);
  try { await ctx.render.precompile?.(); } catch (e) { console.error('[render.precompile]', e); }
  mods.push(...MODULES.map(([n]) => ctx[n]).filter(Boolean));
  const run = (method, arg) => { for (const m of mods) if (m[method]) { try { m[method](arg); } catch (e) { fail(m, method, e); } } };
  const failed = new Set();
  const warn = (k, e) => { if (!failed.has(k)) { failed.add(k); console.error(`[${k}]`, e); } };
  const fail = (m, method, e) => warn((MODULES.find(([n]) => ctx[n] === m)?.[0] ?? 'net') + '.' + method, e);
  // Fallos sin vuelta atras: se para la simulacion y se ofrece recargar. El bucle sigue (sonido e imagen en pausa).
  let dead = false, badRenders = 0;
  const die = (k, e, text) => { warn(k, e); dead = ctx.paused = true; showCrash(ctx, t('fallo.titulo'), text); };

  // ?cam=x,y,z,tx,ty,tz  camara fija;  ?at=s,lat,alto,s2,lat2,alto2  camara relativa al circuito
  const cam = params.get('cam')?.split(',').map(Number), at = params.get('at')?.split(',').map(Number);
  const fixCam = () => {
    if (cam) { ctx.camera.position.set(cam[0], cam[1], cam[2]); ctx.camera.lookAt(cam[3], cam[4], cam[5]); }
    if (at) {
      const a = track.sample(at[0], at[1]), b = track.sample(at[3] ?? at[0] + 30, at[4] ?? 0);
      ctx.camera.position.set(a.x, a.y + (at[2] ?? 2), a.z); ctx.camera.lookAt(b.x, b.y + (at[5] ?? 1), b.z);
    }
  };
  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame); // lo primero: ninguna excepcion de mas abajo puede parar el bucle
    if (MOVIL && now - last < 10) return; // pantallas de 120 Hz: a 60 el telefono se calienta la mitad
    const real = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    const dt = ctx.paused || dead ? 0 : real * ctx.time.scale;
    ctx.time.dt = dt; ctx.time.realDt = real; ctx.time.t += dt; ctx.time.frame++;
    try { ctx.input.update(); } catch (e) { warn('input.update', e); }
    acc += dt; ctx.time.now = now; let n = 0;
    while (acc >= STEP && n < 12) {
      ctx.time.acc = acc;
      run('fixedUpdate', STEP);
      // si step() revienta, el mundo de Rapier queda bloqueado a medias y ya no admite ninguna llamada
      try { ctx.physics.step(ctx.eventQueue); } catch (e) { die('physics.step', e, t('fallo.fisica')); break; }
      run('postPhysics', STEP);
      acc -= STEP; n++;
    }
    if (n === 12 || dead) acc = 0;
    ctx.time.alpha = acc / STEP;
    run('update', dt);
    if (cam || at) fixCam();
    ctx.camera.updateMatrixWorld();
    run('lateUpdate', dt);
    try { ctx.render.render(dt); badRenders = 0; } catch (e) {
      warn('render.render', e);
      if (++badRenders === 60) die('render.render', e, t('fallo.imagen'));
    }
    if (ctx.time.frame === 3) { globalThis.__ready = true; globalThis.__version?.done(); arrancado(true); ctx.events.emit('ready'); }
  }
  const fit = () => { ctx.camera.aspect = innerWidth / innerHeight; ctx.camera.updateProjectionMatrix(); run('resize'); if (!ctx.render.resize) ctx.renderer.setSize(innerWidth, innerHeight); };
  addEventListener('resize', fit); fit(); // el telefono puede haber girado mientras cargaba
  // Al perder el foco (Alt+Tab, cambio de pestana) las teclas se sueltan y el coche iria a la deriva: pausa sola
  const away = () => { if (!ctx.game?.ending) ctx.game?.pause?.(true); };
  addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  // ... y si se fue mientras cargaban los coches, la cuenta atras espera a que vuelva
  ctx.events.on('game:state', ({ to, from }) => { if (to === 'countdown' && from !== 'paused') queueMicrotask(() => { if (MOVIL ? document.hidden : !document.hasFocus()) away(); }); }); // en el movil el foco no es de fiar
  // render intenta primero recuperar la imagen y corta el evento; aqui solo llega si no puede (o si no esta render)
  ctx.renderer?.domElement.addEventListener('webglcontextlost', (e) => die('webgl', e.statusMessage || 'contexto perdido', t('fallo.gpu')));
  if (globalThis.__version?.going()) return;
  if (params.has('sala')) await ctx.porta.entra(params.get('sala')); // el enlace de un amigo
  status(t('carga.fin'), 1);
  requestAnimationFrame(frame);
}
boot().catch((e) => {
  console.error('Arranque fallido:', e); if (e.red && globalThis.__version) return globalThis.__version.fail(); // la red: no es culpa del mapa
  arrancado(false); // lo demas es un fallo nuestro, y se dice
  globalThis.__setLoading?.(t('carga.error', { error: e.message }), 1, true); const l = document.getElementById('loading'); if (l) l.onclick = () => location.reload();
});
