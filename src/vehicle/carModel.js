// Fabrica de coches: carga el GLB (tools/blender/car_*.py), sustituye materiales y devuelve una instancia lista para romper.
import * as THREE from 'three';
import { loadGLB } from '../core/glb.js';
import { carDef } from './carDefs.js';
import { makeLivery } from './carModel/livery.js';
import { carUniforms, paintMaterial, trimMaterial, lightMaterial, glassMaterial, tireMaterial } from './carModel/materials.js';
import { shadowPiece, shadowProxy } from './carModel/shadow.js';
import { headlightBeam } from './carModel/beam.js';
import { warmCarPrograms } from './carModel/warm.js';
import { MOVIL } from '../core/device.js';

export { warmCarPrograms };
// El modelo lejano es una sola malla de fabrica: refleja pintura, suciedad y hollin (mismos materiales), pero no abolladuras
// ni piezas perdidas. Por eso un coche roto o quemado aguanta con el modelo completo hasta mas lejos.
const LOD_DIST = MOVIL ? 16 : 60, LOD_DIST_BROKEN = MOVIL ? 32 : 130;
const templates = new Map();
const DEFORM = /^(body|hood|trunk|door_|bumper_)/;

/** Vite memoriza la lista de public/ al arrancar y no la vigila: en desarrollo, los GLB nuevos se piden por su ruta real. */
const loadCar = (url) => loadGLB(url).catch((e) => { if (import.meta.env?.DEV) return loadGLB('public/' + url); throw e; });

/** Carga y prepara una sola vez cada modelo: { nodes: [{name, parent, position, quaternion, prims: [{mat, geometry}]}], livery } */
function template(id) {
  if (!templates.has(id)) templates.set(id, (async () => {
    const def = carDef(id), gltf = await loadCar(def.model), nodes = [];
    gltf.scene.updateMatrixWorld(true);
    const car = gltf.scene.getObjectByName('car');
    (function walk(o, parent) {
      for (const c of o.children) {
        const n = { name: c.name, parent, position: c.position.clone(), quaternion: c.quaternion.clone(), prims: [] };
        for (const m of c.isMesh ? [c] : c.children.filter((x) => x.isMesh)) {
          const g = m.geometry; g.setAttribute('aCol', g.getAttribute('color')); g.setAttribute('aPbr', g.getAttribute('_pbr')); g.deleteAttribute('color'); g.deleteAttribute('_pbr');
          g.setAttribute('aDamage', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
          n.prims.push({ mat: m.material.name, geometry: g });
        }
        nodes.push(n);
        if (!c.isMesh) walk({ children: c.children.filter((x) => !x.isMesh) }, c.name);
      }
    })(car, null);
    return { def, nodes, livery: makeLivery(def), proxy: shadowProxy(nodes.find((n) => n.name === 'lod')?.prims) };
  })().catch((e) => { templates.delete(id); throw e; }));
  return templates.get(id);
}

/** Tras cambiar de lengua: rehace los rotulos de los modelos ya cargados (la textura es comun a todas sus copias). */
export async function repaintLiveries() { for (const T of await Promise.allSettled([...templates.values()])) T.value?.livery.repaint(); }

/** Al empezar una carrera, suelta de la grafica la pintura de los coches que no corren (el lienzo se conserva: three la vuelve a subir si hace falta). */
export async function releaseLiveries(keep) {
  for (const [id, p] of templates) { if (keep.includes(id)) continue; const T = await p.catch(() => null); if (T) { T.uploaded = false; T.livery.texture.dispose(); } }
}

/** Geometria propia: posicion, normal y dano se clonan; el resto de atributos y el indice se comparten. */
function ownGeometry(src) {
  const g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
  for (const k of ['position', 'normal', 'aDamage']) { const a = src.attributes[k].clone(); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
  g.setIndex(src.index); g.boundingSphere = src.boundingSphere.clone(); g.boundingBox = src.boundingBox.clone(); g.userData.rest = src; return g;
}

/** Libera en la GPU solo las copias propias. dispose() borraria tambien los buferes compartidos con los demas coches, asi que
 *  se apartan mientras tanto. No es definitivo: si la malla se vuelve a dibujar, three la sube otra vez. */
function freeGeometry(g) {
  const { index, attributes } = g, own = {}; for (const k of ['position', 'normal', 'aDamage']) own[k] = attributes[k];
  g.index = null; g.attributes = own; g.dispose(); g.index = index; g.attributes = attributes;
}

export async function createCarModel(ctx, id) {
  const [T] = await Promise.all([template(id), warmCarPrograms(ctx)]), { def } = T, u = carUniforms(def, T.livery);
  const mats = { paint: paintMaterial(u), trim: trimMaterial(u), light: lightMaterial(u), tire: tireMaterial(u), glass: glassMaterial() };
  const root = new THREE.Group(); root.name = 'car_' + id;
  const near = new THREE.Group(); near.name = 'near';
  const lod = new THREE.LOD(); lod.name = 'lod'; lod.addLevel(near, 0); root.add(lod);
  const parts = {}, by = {}, glass = [], deformables = [], exhausts = [], headlights = [];
  let engine = null, scorch = 0;
  if (!T.uploaded && ctx.renderer?.initTexture) { T.uploaded = true; ctx.renderer.initTexture(T.livery.texture); } // aqui y no en el primer fotograma de carrera
  for (const n of T.nodes) {
    const isLod = n.name === 'lod', o = new THREE.Group(); o.name = n.name; o.position.copy(n.position); o.quaternion.copy(n.quaternion); by[n.name] = o;
    const deform = DEFORM.test(n.name) && n.prims.length > 0, isGlass = n.name.startsWith('glass_');
    for (const { mat, geometry } of n.prims) {
      const m = new THREE.Mesh(deform || isGlass ? ownGeometry(geometry) : geometry, mats[mat]); m.name = n.name + ':' + mat;
      m.castShadow = mat !== 'glass' && mat !== 'light' && n.name !== 'interior' && n.name !== 'driver'; m.receiveShadow = mat !== 'glass';
      if (isLod) m.castShadow = false; else if (m.castShadow) shadowPiece(m);
      if (mat === 'glass') m.renderOrder = 4;
      if (deform) deformables.push(m); if (isGlass) glass.push(m); o.add(m);
    }
    if (isLod) { lod.addLevel(o, LOD_DIST, 0.08); continue; }
    (n.parent ? by[n.parent] : near).add(o);
    if (n.name.startsWith('exhaust_')) exhausts.push(o); else if (n.name.startsWith('headlight_')) headlights.push(o); else if (n.name === 'engine') engine = o;
    else if (!n.name.startsWith('wheel_')) parts[n.name] = o;
  }
  const wheels = ['FL', 'FR', 'RL', 'RR'].map((k) => by['wheel_' + k]);
  if (T.proxy) root.add(T.proxy.clone());
  const h = headlights[0]?.position, beam = headlightBeam(ctx, u, new THREE.Vector3(Math.max(0.35, Math.abs(h?.x ?? 0.6)), h?.y ?? 0.7, h?.z ?? def.length / 2)); if (beam) root.add(beam);
  // una pieza suelta cuelga de la escena: proyecta su propia sombra en todas las cascadas y aleja el cambio de modelo
  const loose = [...Object.values(parts), ...wheels].filter(Boolean), dist = { near: LOD_DIST, broken: LOD_DIST_BROKEN };
  const setLod = () => { const l = lod.levels[1]; if (l) l.distance = scorch > 0.3 || loose.some((o) => o.userData.loose) ? dist.broken : dist.near; };
  for (const o of loose) { const home = o.parent; o.addEventListener('added', () => { o.userData.loose = o.parent !== home; setLod(); }); }
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const model = {
    id, def, root, parts, wheels, glass, deformables, exhausts, engine: engine ?? near, headlights, materials: mats, uniforms: u, lod,
    setBrake(f) { u.uBrake.value = clamp01(f); },
    setHeadlights(on) { u.uHead.value = +on; },
    setDirt(f) { u.uDirt.value = clamp01(f); },
    setScorch(f) { u.uScorch.value = scorch = clamp01(f); setLod(); },
    /** Distancia (m) a la que entra el modelo lejano: coche entero y coche roto (piezas sueltas o quemado). */
    setLodDistance(near = LOD_DIST, broken = LOD_DIST_BROKEN) { dist.near = near; dist.broken = Math.max(near, broken); setLod(); },
    setPaint(c, c2) { if (c) u.uC1.value.set(c); if (c2) u.uC2.value.set(c2); },
    /** Devuelve la chapa a su forma de fabrica (geometria, normales y dano). */
    resetDeform() {
      for (const m of [...deformables, ...glass]) { const a = m.geometry.attributes, r = m.geometry.userData.rest; a.position.array.set(r.attributes.position.array); a.normal.array.set(r.attributes.normal.array); a.aDamage.array.fill(0); a.position.needsUpdate = a.normal.needsUpdate = a.aDamage.needsUpdate = true; m.geometry.boundingSphere.copy(r.boundingSphere); }
    },
    dispose,
  };
  // quitar el coche de la escena ya libera lo suyo, se acuerde o no quien lo quita de llamar a dispose()
  function dispose() { for (const m of [...deformables, ...glass]) freeGeometry(m.geometry); for (const k in mats) if (k !== 'glass') mats[k].dispose(); }
  root.addEventListener('removed', dispose);
  return model;
}
