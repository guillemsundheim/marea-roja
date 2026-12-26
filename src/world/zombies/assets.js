// Carga de mallas (zombies.bin/json, ver tools/blender/zombie_build.py) y texturas, y esqueleto compartido.
import * as THREE from 'three';
import { unpack } from '../../core/pack.js';
import { HORDA, ROPA, colorFile } from './ropa.js';
import { MOVIL } from '../../core/device.js';
import { ligero } from '../../core/ligero.js';
import { need, traer } from '../../core/need.js';

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'accA', 'accB', 'jaw'];
export const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
export const NB = BONES.length;
/** Padre de cada hueso (los accesorios lo toman de la ficha del tipo). */
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15, 2, 2, 4];
/** Trozos separables: 0 cadera, 1 torso, 2 cabeza, 3 brazo izq, 4 brazo der, 5 pierna izq, 6 pierna der, 7 y 8 accesorios. */
export const PIECE = [0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 8, 2];
export const FULL = 511;

/** El servidor de desarrollo no ve ficheros de public/ creados despues de arrancar (devuelve el index): entonces se piden por su ruta real. */
async function findBase(dir) {
  for (const b of ['models/zombies/', 'public/models/zombies/']) { const r = await traer(b + dir + 'zombies.json').catch(() => null); if (r) return [b + dir, await r.json()]; }
  throw new Error(`no encuentro models/zombies/${dir}zombies.json`);
}
/** En el movil, 512 de lado como mucho aunque la textura no traiga copia ligera. Si el navegador no sabe reducir, se queda como llega. */
async function tope(t) {
  if (t.image.width > 512) try { t.image = await createImageBitmap(t.image, { resizeWidth: 512, resizeHeight: 512, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { /* entera */ } return t;
}
/** Un paquete (zombies.bin + zombies.json): deja en cada tipo su geometria y como pedir sus texturas. */
async function paquete([dir, solo, copia]) {
  const [base, js] = await need(() => findBase(dir)), bin = await need(async () => (await traer(base + 'zombies.bin')).arrayBuffer()).then(unpack);
  for (const t of js.types) Object.assign(t, { bin, base, dir, copia }); return solo ? solo.map((n) => js.types.find((t) => t.name === n)) : js.types;
}

export async function loadAssets() {
  const js = { types: (await Promise.all(HORDA.map(paquete))).flat() };
  const loader = new THREE.TextureLoader();
  const LITE = (import.meta.env?.DEV ? 'public/' : '') + 'models/zombies/'; // en desarrollo los nuevos solo estan por su ruta real
  const tex = ({ base, dir, copia }, n, srgb) => (MOVIL && copia ? loader.loadAsync(ligero(LITE + dir + n)).catch(() => need(() => loader.loadAsync(base + n))) : need(() => loader.loadAsync(base + n)).then((t) => (MOVIL && !copia ? tope(t) : t))).then((t) => {
    t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  });
  const color = (t) => tex(t, colorFile(t.name), true).catch(() => tex(t, t.name + '_color.webp', true)); // si falta la de la lengua, la española
  /** Otra lengua: misma textura con otra imagen. Si mientras llega se vuelve a cambiar, manda la ultima. */
  let turn = 0;
  js.relabel = async () => {
    const n = ++turn, ts = js.types.filter((t) => ROPA[t.name]), now = await Promise.all(ts.map(color));
    if (n === turn) ts.forEach((t, i) => { t.map.image = now[i].image; t.map.needsUpdate = true; });
  };
  await Promise.all(js.types.map(async (t) => {
    [t.map, t.normalMap, t.mask] = await Promise.all([color(t), tex(t, `${t.name}_normal.webp`), tex(t, `${t.name}_mask.webp`)]); const { bin } = t;
    t.J = t.joints.map((j) => new THREE.Vector3(...j));
    t.parent = PARENT.slice(); t.acc.forEach((a, i) => { if (a) t.parent[B.accA + i] = B[a.parent === 'handR' ? 'handR' : a.parent === 'handL' ? 'handL' : a.parent]; });
    t.geos = t.lods.map((l) => {
      const g = new THREE.BufferGeometry(), at = (A, k, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(A, s, norm));
      at(new Float32Array(bin, l.p, l.verts * 3), 'position', 3); at(new Int8Array(bin, l.n, l.verts * 3), 'normal', 3, true); if (l.u !== undefined) at(new Uint16Array(bin, l.u, l.verts * 2), 'uv', 2, true);
      if (l.c !== undefined) { at(new Uint8Array(bin, l.c, l.verts * 4), 'aC', 4, true); at(new Uint8Array(bin, l.k, l.verts), 'aK', 1, true); } // color, rugosidad y clase de tinte por vertice
      at(new Uint8Array(bin, l.j, l.verts * 4), 'aJ', 4, false); at(new Uint8Array(bin, l.w, l.verts * 4), 'aW', 4, true); at(new Uint8Array(bin, l.e, l.verts), 'aE', 1, true);
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, l.i, l.tris * 3), 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
      return g;
    }); delete t.bin;
  }));
  return js;
}
