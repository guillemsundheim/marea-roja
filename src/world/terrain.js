// Terreno, calzada, paseo, puente, tunel, quitamiedos y horizonte, con sus colisiones. API en docs/CONTRATO.md.
import * as THREE from 'three';
import * as T from '../core/track.js';
import { MOVIL } from '../core/device.js';
import { need } from '../core/need.js';
import { createTextures, loadLayers } from './terrain/textures.js';
import { loadWorld, reliefTexture } from './terrain/world.js';
import { createMaterials } from './terrain/materials.js';
import { buildEdges, buildRoad, lightRoad } from './terrain/road.js';
import { buildBridge, buildRails, buildTunnel } from './terrain/structures.js';
import { createPhysics } from './terrain/physics.js';
import { createRocks } from './terrain/rocks.js';
import { createAgulles } from './terrain/agulles.js';
import { decalTexture, DECALS } from './terrain/decals.js';
import { Mesher } from './terrain/mesher.js';
import { createTurf } from './terrain/turf.js';
import * as layout from './terrain/layout.js';
import { cotxesOmbra } from '../render/neu_llum.js';

/** Obra propia de cada mapa (DEF.obra): build(M) la dibuja, fisica(phys, R, GROUPS) pone sus choques; si las hay, cova() da el tunel sin revestir, malles(mats, mesh) pone mallas sueltas y update(dt) las mueve. */
const OBRES = { montserrat: () => import('./terrain/obra_montserrat.js'), nuria: () => import('./terrain/obra_nuria.js'), tarragona: () => import('./terrain/obra_tarragona.js') };
const respira = () => new Promise((r) => setTimeout(r)); // suelta el hilo para que la pantalla de carga se mueva
// Descargas y descompresion: empiezan al importar el modulo, mientras render hornea el cielo.
let ready = Promise.all([loadWorld(), loadLayers(), OBRES[T.DEF.obra] && need(OBRES[T.DEF.obra])]); ready.catch(() => {}); // el fallo se notifica en createTerrain

export async function createTerrain(ctx) {
  const t = {}, clock = (name, f) => { const a = performance.now(), r = f(); t[name] = Math.round(performance.now() - a); return r; };
  const root = new THREE.Group(); root.name = 'terrain'; root.matrixAutoUpdate = false;
  const espera = performance.now(); let [world, layers, obra] = await ready; ready = null; t.espera = Math.round(performance.now() - espera);
  let ground = world.ground; const road = clock('calzada', buildRoad), M = new Mesher();
  clock('obra', () => { buildEdges(M); if (obra) obra.build(M); else { buildBridge(M); buildTunnel(M); } buildRails(M); });
  const tex = createTextures(ctx, layers); layers = null; clock('relieve', () => { tex.uniforms.tRel = { value: reliefTexture(world.relief, ctx.sunDir) }; tex.relief = { n: world.relief.n, rows: world.relief.rows }; });
  const mats = createMaterials(tex, { lamps: layout.tunnelLamps, tunnelBox: layout.tunnelBox, crosswalks: layout.CROSSWALKS, decals: T.DEF.decals ?? DECALS, startS: T.START_S, length: T.LENGTH, decalTexture: decalTexture(), sol: ctx.sunDir });
  const mesh = (g, m, cast, receive = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = receive; o.matrixAutoUpdate = false; root.add(o); return o; };

  const A = (a, k, norm) => new THREE.BufferAttribute(a, k, norm), G = { position: A(ground.pos, 3), normal: A(ground.nor, 4, true), aMask: A(ground.mask, 4, true), aCoast: A(ground.coast, 1) };
  clock('suelo', () => { for (const c of ground.drawn) { // los trozos comparten los mismos buferes de vertices
    const g = new THREE.BufferGeometry(), box = new THREE.Box3(), P = ground.pos; for (const k in G) g.setAttribute(k, G[k]); g.setIndex(A(c.idx, 1));
    for (const v of c.idx) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; if (x < box.min.x) box.min.x = x; if (x > box.max.x) box.max.x = x; if (y < box.min.y) box.min.y = y; if (y > box.max.y) box.max.y = y; if (z < box.min.z) box.min.z = z; if (z > box.max.z) box.max.z = z; }
    g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); mesh(g, mats.ground, !MOVIL && c.size <= 16 && box.max.y - box.min.y > 5).name = 'suelo';
  } });
  for (const g of MOVIL ? lightRoad(road) : road.map((r) => r.geometry)) mesh(g, mats.road, false).name = 'calzada';
  for (const b of M.buckets.values()) mesh(b.geometry(), mats.built, !MOVIL).name = 'obra';

  if (T.DEF.cova) { // tunel sin revestir: la roca de las agujas, pero sin sol dentro
    const m = mats.rocks.clone(); m.name = 'terrain.cova'; m.onBeforeCompile = mats.rocks.onBeforeCompile; m.defines = { ...mats.rocks.defines, INDOOR: 1 }; m.customProgramCacheKey = () => 'terrain-cova'; mats.cova = m;
    obra.cova().forEach((g, i) => { mesh(g, m, !MOVIL || !i).name = 'cova'; }); // la boveda da sombra tambien en el movil: sin ella el sol entraba en el tunel
  }

  obra?.malles?.(mats, mesh); await respira();
  const phys = createPhysics(ctx, obra);
  clock('fisica', () => {
    for (const c of ground.chunks) if (c.size <= 16) phys.part(ground.pos, c.idx, 'ground', c.size <= 4);
    for (const r of road) phys.mesh(r.pos, r.idx, 'road');
    phys.mesh(M.solid.pos, M.solid.idx, 'road'); phys.walls();
  });
  await respira();
  const rocks = clock('rocas', () => createRocks(ctx, root, mats.rocks, phys, world.rocks));
  const agulles = T.DEF.agulles ? clock('agujas', () => createAgulles(ctx, root, mats.rocks, phys)) : null;
  const turf = clock('hierba', () => createTurf(ctx, root, world.turf));
  const groundTris = ground.drawn.reduce((a, c) => a + c.idx.length / 3, 0); world = ground = null; // nada de esto hace falta ya: que no lo retengan los cierres de la API
  ctx.scene.add(root); ctx.render?.registerObject?.(root);

  const api = {
    update(dt) { turf.update(dt); obra?.update?.(dt); },
    lateUpdate() { turf.lateUpdate(); rocks.lateUpdate(); agulles?.lateUpdate(); if (T.DEF.neu) cotxesOmbra(ctx, mats.shared); },
    root, materials: mats, timings: t, stats: { ground: groundTris, obra: [...M.buckets.values()].reduce((a, b) => a + b.idx.length / 3, 0), rocks: rocks.count, turf: turf.count },
    getTexture: tex.getTexture,
    /** 0 = luz de dia .. ~1 = fondo del tunel. */
    tunnelDarkness: layout.tunnelDarkness,
    /** [[x, y, z], ...] y color (lineal, por candela) de las lamparas del tunel. */
    tunnelLamps: layout.tunnelLamps, tunnelLampColor: mats.shared.uLampColor.value,
    /** Suelo de la malla (con la colina cerrada sobre el tunel) y superficie pisable (aceras, tablero). */
    groundHeight: layout.sueloAt, surfaceHeight: layout.surfaceHeight,
    /** Salidas del paseo a la playa [{ s, w }] y pasos de cebra (s). */
    beachGaps: layout.beachGaps, crosswalks: layout.CROSSWALKS, rails: layout.PRETIL ? [...layout.rails, layout.PRETIL] : layout.rails,
  };
  M.buckets.clear(); M.solid.pos = M.solid.idx = null; for (const r of road) r.pos = r.idx = null; // listas sueltas de JS: decenas de MB que los cierres de arriba retendrian
  return api;
}
