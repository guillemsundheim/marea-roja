// Modulo de render: renderer, cielo, sol en cascadas, atmosfera, postproceso y calidades. Ver docs/CONTRATO.md.
//
// COMO LEER LA PROFUNDIDAD Y EL COLOR DE LOS OPACOS (agua, particulas suaves; materiales con transparent: true):
//   uniforms: { tDepth: ctx.render.uniforms.tDepth, tOpaque: ctx.render.uniforms.tOpaque,
//               resolution: ctx.render.uniforms.resolution, cameraNF: ctx.render.uniforms.cameraNF }   // POR REFERENCIA
//   GLSL (ctx.render.glsl.depth lo trae hecho):
//     vec2 uv = gl_FragCoord.xy / resolution;             // la resolucion de dibujo varia: no uses la de la ventana
//     float zFondo = mrSceneDepth(uv);                    // metros por delante de la camara (positivo)
//     float zAqui  = -vViewPos.z;                         // el del fragmento
//     float suave  = clamp((zFondo - zAqui) / 0.6, 0., 1.);
//     vec3 fondo   = texture2D(tOpaque, uv + refraccion).rgb;   // HDR lineal, con niebla ya aplicada
//   Ojo: tOpaque.a no es opacidad (guarda la fraccion de luz ambiente). La copia es valida solo durante los transparentes.
import { t } from '../core/i18n.js';
import { MOVIL } from '../core/device.js';
import * as THREE from 'three';
import * as track from '../core/track.js';
import { LOOK, sunTransmittance, fogGLSL, localLightGLSL } from './atmosphere.js';
import { CascadedSun, hookShadowMap, shadowGLSL } from './shadows.js';
import { patchChunks } from './chunks.js';
import { createSky, skyMapGLSL, SKY_SIZE } from './sky.js';
import { Post } from './post.js';
import { Warmer } from './warm.js';
import { MIRALL, Reflex } from './reflex.js';
import { QUALITIES, chooseQuality, saveQuality, DynamicResolution } from './quality.js';

export async function createRender(ctx) {
  const { scene, camera, sunDir, params } = ctx;
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.info.autoReset = false;
  // D3D avisa (X3206...) en shaders correctos: solo interesan los errores
  const warn = console.warn; console.warn = (...a) => { if (typeof a[0] === 'string' && a[0].startsWith('THREE.WebGLProgram: Program Info Log') && !/error/i.test(a.join(' '))) return; warn.apply(console, a); };
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.debug.checkShaderErrors = ctx.dev || params?.has('dev') || navigator.webdriver || /Headless/.test(navigator.userAgent) || location.hostname === 'localhost';
  Object.assign(renderer.domElement.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', display: 'block' });
  document.body.prepend(renderer.domElement); ctx.renderer = renderer;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // ---- sol y cielo
  const T = sunTransmittance(), Tm = (T[0] + T[1] + T[2]) / 3, sunRgb = T.map((t) => (t * 0.72 + Tm * 0.28) * LOOK.sunE * 0.9);
  const peak = Math.max(...sunRgb), sun = new CascadedSun(new THREE.Color().setRGB(...sunRgb.map((c) => c / peak), THREE.LinearSRGBColorSpace), peak);
  sun.position.copy(sunDir).multiplyScalar(100); sun.name = 'sol'; scene.add(sun);
  let quality = chooseQuality(renderer, params), Q = QUALITIES[quality];
  hookShadowMap(renderer, sun.shadow);

  const uniforms = {
    sunDir: { value: sunDir }, sunColor: { value: new THREE.Vector3(...sunRgb) }, time: { value: 0 }, cameraPos: { value: new THREE.Vector3() },
    resolution: { value: new THREE.Vector2(1, 1) }, cameraNF: { value: new THREE.Vector2(0.1, 4000) }, exposure: { value: LOOK.exposicion },
    tDepth: { value: null }, tOpaque: { value: null }, tSky: { value: null }, tSkyEqui: { value: null },
    sunMats: { value: sun.shadow.matrices }, sunCasc: { value: sun.shadow._cascadeData },
  };
  const post = new Post(renderer, uniforms, sun);
  uniforms.tDepth.value = post.A.depthTexture; uniforms.tOpaque.value = post.A.texture;
  // todos los pases se piden ya: se compilan en paralelo mientras se hornea el cielo y se construye el mundo
  const warm = new Warmer(renderer, camera), dirt = post.makeDirt();
  const warmPasses = (q) => { const { final, ...rest } = post.passes(q); return [...warm.passes(Object.values(rest), post.A), ...warm.passes([final], null)]; };
  warmPasses(Q); warm.passes([dirt], post.A);

  const sky = await createSky(renderer, sunDir, sunRgb, SKY_SIZE[quality], warm); post.bake(dirt);
  uniforms.tSky.value = sky.texture; uniforms.tSkyEqui.value = sky.equirect;
  const fog = fogGLSL(sunDir, sky.horizon);
  scene.environment = sky.env; scene.environmentIntensity = 0.82; scene.background = null;
  scene.fog = new THREE.Fog('#d8b48a', 100, 4000); // solo activa USE_FOG: la niebla real son los chunks
  scene.add(sky.dome); const reflex = MIRALL ? new Reflex(ctx, renderer, sun, sky.dome) : null; // hielo que refleja el valle

  // Centinela: primer transparente de la lista; su onBeforeRender corta la escena en dos con un solo recorrido.
  const cutGroup = new THREE.Group(); cutGroup.renderOrder = -1e6; cutGroup.name = 'corte opacos/transparentes';
  const cut = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ transparent: true, fog: false, colorWrite: false, depthWrite: false, depthTest: false }));
  cut.frustumCulled = false; cut.renderOrder = -1e6; cut.geometry.setDrawRange(0, 0);
  let inFrame = false; cut.onBeforeRender = () => { if (inFrame) post.middle(); };
  cutGroup.add(cut); scene.add(cutGroup);

  const effects = { speed: 0, damage: 0, flash: 0, underwater: 0, shake: 0, fade: 0, dof: 0, focus: 7 };
  const dyn = new DynamicResolution(renderer, params);
  const boxes = [], boxOf = new WeakMap(), _white = new THREE.Vector4();
  let frame = 0, lost = false, slow = 0; post.onBeforePresent = () => dyn.stopTimer();

  function applySize() {
    const cw = innerWidth, ch = innerHeight; let pr = Math.min(devicePixelRatio || 1, Q.maxPixelRatio);
    pr = Math.min(pr, Math.sqrt((Q.maxMP * 1e6) / (cw * ch)));
    renderer.setPixelRatio(1); renderer.setSize(Math.max(2, Math.round(cw * pr)), Math.max(2, Math.round(ch * pr)), false);
    post.resize(renderer.domElement.width, renderer.domElement.height, Q.scale * dyn.factor);
  }
  // Las lamparas del tunel son las del terreno; ese modulo aun no existe, pero su trazado es JS puro
  const layout = await import('../world/terrain/layout.js').catch(() => null), lamps = layout?.tunnelLamps ?? defaultLamps();
  patchChunks({ fog, sunDir, lamps: lamps.length > 0, local: localLightGLSL({ sunDir, sunRgb, lamps, color: (track.DEF.volta?.color ?? [1, 0.5, 0.17]).map((c) => c * 80) }) });
  let hold = null, next = null; // calidad pedida cuyos pases aun se compilan
  function applyQuality(name) {
    next = null; quality = name; Q = QUALITIES[name];
    sun.shadow.bias = Q.shadowTaps; sun.shadow.intensity = Q.pcss ? 1 : 0; // campos reutilizados: los leen los chunks
    sun.shadow.setCascades(Q.splits, Q.minRadius);
    const side = Math.min(Q.shadow, Math.floor(renderer.capabilities.maxTextureSize / sun.shadow.rows)); if (!sun.shadow.fits(side)) sun.shadow.setSize(side); post.use(Q); dyn.setRange(Q); applySize();
  }
  applyQuality(quality);
  /** Cambio en marcha: sigue dibujando con la calidad vieja hasta que los pases nuevos estan compilados. */
  function requestQuality(name, auto) { next = { name, auto, mats: warmPasses(QUALITIES[name]), limit: performance.now() + 5000 }; }
  function switchQuality() {
    const { name, auto } = next; if (name !== quality) { applyQuality(name); bindShadow(); }
    next = null; ctx.events?.emit?.('render:quality', { quality: name, auto: !!auto });
    // si algun modulo cambia sus materiales con la calidad (el mar), en el menu se mantiene la ultima imagen mientras
    // compilan; en plena carrera no, porque se correria a ciegas
    if (ctx.game?.state === 'race' && !ctx.paused) return;
    const dirty = []; scene.traverse((o) => { for (const m of [].concat(o.material ?? [])) { const v = renderer.properties.get(m).__version; if (v !== undefined && v !== m.version) { dirty.push(o); break; } } });
    if (dirty.length) hold = { mats: warm.objects(dirty, spare, scene, post.A), limit: performance.now() + 3000 };
  }

  // ---- API
  const seen = new WeakSet();
  function prepMaterial(m) {
    if (!m || seen.has(m)) return; seen.add(m);
    for (const k in m) { const t = m[k]; if (t?.isTexture && !t.isRenderTargetTexture && !t.isDataTexture && t.anisotropy < 2 && t.minFilter !== THREE.NearestFilter) { t.anisotropy = Math.min(maxAniso, Q.aniso); if (t.image?.complete !== false && t.version > 0) t.needsUpdate = true; } }
    // La transmision de three vuelve a dibujar todos los opacos: se sustituye por transparencia normal
    if (m.transmission > 0) { m.opacity = Math.min(m.opacity, 1 - 0.75 * m.transmission); m.transmission = 0; m.transparent = true; m.needsUpdate = true; }
    const tr = m.userData?.translucency; // hojas, toldos, velas: material.userData.translucency = 0..1
    if (tr && !m.defines?.TRANSLUCENCY) { m.defines = { ...m.defines, TRANSLUCENCY: Number(tr).toFixed(3) }; m.needsUpdate = true; }
  }
  function registerObject(obj) {
    obj?.traverse?.((o) => {
      if (!o.material || o.userData.noRegister) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material]; mats.forEach(prepMaterial);
      if (o.isMesh && !o.userData.noShadow && mats.some((m) => !m.transparent)) o.receiveShadow = true;
    });
    if (obj?.traverse && !ready) { fresh.push(obj); setTimeout(warmFresh); } // solo durante la carga: despues retendria coches ya retirados
    return obj;
  }
  // Durante la carga, los programas de cada modulo se piden en cuanto registra sus objetos (compilan mientras se crean los
  // siguientes). El numero de luces forma parte del programa: se cuenta ya con la luz puntual que anade fx.
  const fresh = [], spare = [sun, new THREE.PointLight()]; let ready = false;
  function warmFresh() { if (fresh.length && !ready && !lost) warm.objects(fresh.splice(0), spare, scene, post.A); }

  /** Cajas de los coches para el vector de movimiento (TAA y motion blur nitidos sobre el jugador). */
  function collectBoxes() {
    boxes.length = 0; const list = ctx.vehicles?.list; if (!list) return;
    for (const v of list) {
      const root = v.model?.root; if (!root) continue; let b = boxOf.get(root);
      if (!b) { const d = v.def ?? {}; const h = (d.height ?? 1.5) + 0.5; b = { matrix: root.matrixWorld, half: new THREE.Vector3((d.width ?? 2) / 2 + 0.35, h / 2, (d.length ?? 4.6) / 2 + 0.45), center: new THREE.Vector3(0, h / 2 + (track.DEF.neu ? 0.16 : 0.03), 0) }; boxOf.set(root, b); }
      boxes.push(b);
    }
  }

  const api = {
    renderer, uniforms, effects, luces: { sol: sunRgb, cielo: sky.avg }, sunLight: sun, sunColor: sun.color, skyTexture: sky.equirect, envMap: sky.env, post, reflex, registerObject,
    glsl: {
      fog,
      sky: 'uniform sampler2D tSky;\n' + skyMapGLSL + '\nvec3 mrSky(vec3 dir){ return textureLod(tSky, mrSkyUv(dir), 0.0).rgb; }\n',
      depth: /* glsl */`uniform highp sampler2D tDepth; uniform vec2 cameraNF;
float mrSceneDepth(vec2 uv){ float d = texture2D(tDepth, uv).r; return cameraNF.x*cameraNF.y / (cameraNF.y - d*(cameraNF.y - cameraNF.x)); }\n`,
      // uniforms: tSunShadow, sunMats, sunCasc -> mrSunShadow(posMundo, normalMundo, ruido 0..1)
      shadow: 'uniform highp sampler2DShadow tSunShadow; uniform mat4 sunMats[4]; uniform vec4 sunCasc[4];\n' + shadowGLSL({ map: 'tSunShadow', mats: 'sunMats', casc: 'sunCasc', taps: '4', pcss: 'false' }),
    },
    get quality() { return next?.name ?? quality; },
    /** Alcance de las sombras (m) y factor para las distancias de detalle (LOD, hierba, atrezo): 1 en alta y ultra. */
    get shadowDist() { return Q.splits.at(-1); }, get lodBias() { return QUALITIES[next?.name ?? quality].lodBias; },
    /** Tope de fps que persigue la resolucion dinamica: 60, o 0 = el refresco de la pantalla. */
    get fpsTarget() { return dyn.cap; }, set fpsTarget(v) { dyn.cap = +v || 0; },
    qualities: Object.keys(QUALITIES),
    setQuality(name) { if (!QUALITIES[name]) return; saveQuality(name); if (name !== api.quality) requestQuality(name); },
    stats: { calls: 0, triangles: 0, gpuMs: 0, cpuMs: 0, refresh: 0, scale: 1 },
    getDepthTexture: () => post.A.depthTexture, getOpaqueTexture: () => post.A.texture,
    resize: applySize,
    /** Descarta la historia temporal (cambio brusco de camara). Se detecta solo; llamarlo es opcional. */
    cut() { post.reset = true; },
    render, precompile,
  };
  uniforms.tSunShadow = { value: null };
  const bindShadow = () => { uniforms.tSunShadow.value = sun.shadow.map.depthTexture; }; bindShadow();

  function render(dt) {
    if (lost) return;
    if (hold) { if (!warm.isReady(hold.mats) && performance.now() < hold.limit) return; hold = null; }
    if (next && (warm.isReady(next.mats) || performance.now() > next.limit)) { switchQuality(); if (hold) return; }
    dyn.begin(); frame++;
    if (dyn.changed) { applySize(); dyn.changed = false; }
    uniforms.time.value = ctx.time?.t ?? performance.now() / 1000;
    camera.updateMatrixWorld(); uniforms.cameraPos.value.setFromMatrixPosition(camera.matrixWorld); uniforms.cameraNF.value.set(camera.near, camera.far);
    sun.shadow.radius = (frame * 0.61803398875) % 1; // fase del ruido de sombras (la leen los chunks)
    renderer.info.reset();
    post.begin(camera, frame); collectBoxes(); post.setBoxes(boxes);
    if (reflex?.frame(camera, quality, post.w, post.h)) scene.matrixWorldAutoUpdate = false; // ya las ha calculado el
    renderer.setRenderTarget(post.A); renderer.clear(true, true, false);
    inFrame = true; renderer.render(scene, camera); inFrame = false; scene.matrixWorldAutoUpdate = true;
    const info = renderer.info.render; api.stats.calls = info.calls; api.stats.triangles = info.triangles; if (reflex) api.stats.reflex = reflex.calls;
    post.finish(camera, ctx.time?.realDt ?? dt, effects);
    post.endCamera(camera);
    dyn.end(); api.stats.gpuMs = dyn.gpuMs; api.stats.cpuMs = dyn.cpuMs; api.stats.refresh = 1000 / dyn.period; api.stats.scale = Q.scale * dyn.factor;
    if (dyn.suggest) { const q = dyn.suggest; dyn.suggest = null; if (!next) requestQuality(q, true); }
  }

  async function precompile() {
    camera.updateMatrixWorld(); fresh.length = 0;
    // lo que falte del pase principal y las variantes de sombra, en paralelo
    warm.objects([scene], spare, scene, post.A); warm.shadows(scene, spare, post.A); await warm.done(); ready = true; warm.lights(scene);
    // un fotograma sin descartes: sube texturas y geometria
    const touched = []; scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine) && o.frustumCulled) { o.frustumCulled = false; touched.push(o); } });
    sun.shadow.forceAll = true;
    if (MOVIL) { // por tandas: subirlo todo en un solo fotograma puede pasarse del tiempo que el telefono deja a la GPU
      const all = []; scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine) && o !== cut && o.layers.mask === 1) all.push(o); });
      for (const o of all) o.layers.mask = 0;
      for (let i = 0; i < all.length; i += 60) { const lot = all.slice(i, i + 60); for (const o of lot) o.layers.mask = 1; sun.shadow.forceAll = true; render(1 / 60); for (const o of lot) o.layers.mask = 0; await new Promise((r) => setTimeout(r)); }
      for (const o of all) o.layers.mask = 1;
    } else render(1 / 60);
    for (const o of touched) o.frustumCulled = true;
    post.reset = true; sun.shadow.forceAll = true;
    renderer.setRenderTarget(null); reflex?.prepara();
  }

  // ---- perdida del contexto grafico (reinicio del controlador, suspension del equipo...)
  let notice = null;
  function say(html) {
    if (!html) { notice?.remove(); notice = null; return; }
    if (!notice) { notice = document.createElement('div'); notice.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;gap:18px;align-items:center;justify-content:center;background:rgba(9,36,42,.88);color:#f4e9cf;font:600 22px system-ui,sans-serif;text-align:center'; document.body.append(notice); }
    notice.innerHTML = html;
  }
  const giveUp = () => { if (!lost) return; say(null); renderer.domElement.dispatchEvent(Object.assign(new Event('webglcontextlost'), { giveUp: true, statusMessage: 'contexto perdido' })); };
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    if (e.giveUp) return; // ya no se espera: que main.js ofrezca recargar
    e.preventDefault(); e.stopImmediatePropagation(); // sin preventDefault el navegador no lo devuelve
    if (lost) return; lost = true;
    if (['race', 'countdown'].includes(ctx.game?.state)) ctx.game.pause?.(true);
    say(t('fallo.recuperando'));
    slow = setTimeout(giveUp, 15000);
    if (MOVIL) wait();
  });
  // El telefono quita el contexto al pasar a otra aplicacion y no lo devuelve hasta volver: ese rato no cuenta
  const wait = () => { clearTimeout(slow); if (lost && !document.hidden) slow = setTimeout(giveUp, 15000); };
  if (MOVIL) document.addEventListener('visibilitychange', wait);
  renderer.domElement.addEventListener('webglcontextrestored', async () => { // three ya ha rehecho su estado (escucha antes)
    clearTimeout(slow);
    try {
      hookShadowMap(renderer, sun.shadow); sun.shadow.forceAll = true; dyn.restore();
      await sky.bake(); scene.environment = sky.env; post.bake(); reflex?.refes(); renderer.setRenderTarget(null);
      const tasks = []; ctx.events?.emit?.('render:restored', { until: (p) => tasks.push(p) }); // quien hornee texturas en la GPU las repite aqui; si tarda, deja su promesa
      if (tasks.length) await Promise.race([Promise.allSettled(tasks), new Promise((r) => setTimeout(r, 10000))]); // que no se vuelva a una carretera negra
    } catch (err) { console.error('[render] no se pudo recuperar el contexto:', err); giveUp(); return; }
    clearTimeout(slow); lost = false; say(null); // otra vez: wait() pudo volver a armarlo mientras se horneaba el cielo
  });
  return api;
}

/** Respaldo si no esta el trazado del terreno: mismas lamparas sacadas del circuito. */
function defaultLamps() {
  const [a, b] = track.ZONES.tunel, out = [], alt = track.DEF.volta?.llum ?? 6.35; for (let s = a + 11; s < b - 9; s += 11.2) { const p = track.sample(s, 0); out.push([p.x, p.y + alt, p.z]); }
  return out;
}
