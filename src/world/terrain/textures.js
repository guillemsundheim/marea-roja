// Texturas PBR del terreno. Las 12 capas viajan en dos texture arrays (2 muestreadores para todo el modulo):
//   A = albedo sRGB + altura      B = normal.xy + rugosidad + AO
// getTexture() da ademas versiones 2D sueltas, bajo demanda, para que las reutilicen otros modulos.
import * as THREE from 'three';
import { MOVIL } from '../../core/device.js';
import { ligero } from '../../core/ligero.js';
import { need, traer } from '../../core/need.js';
import { DEF } from '../../core/track.js';

export const LAYERS = ['sand', 'beach', 'grass', 'dirt', 'rock', 'asphalt', 'paving', 'cobble', 'concrete', 'masonry', 'steel', 'galva'];
/** Lado de la tesela de cada capa (m). */
export const TILE = [3, 4, 2.4, 2.6, 7, 2.4, 4, 2.4, 3.2, 3, 2.4, 1.6];
/** Un mapa puede poner otros ficheros en las capas que no usa (DEF.capes); la roca la dice DEF.roca. */
const CAPES = { ...(DEF.roca === 'pissarra' && { rock: 'neu_pissarra' }), ...DEF.capes }, FITXER = (n) => CAPES[n] ?? n;
export const L = Object.fromEntries(LAYERS.map((n, i) => [n, i]));
// Vite solo sirve en la raiz lo que habia en public/ al arrancar; en desarrollo se pide por su ruta real.
export const DIR = (import.meta.env?.DEV ? 'public/' : '') + 'textures/terrain/';
const SIZE = MOVIL ? 512 : 1024;

const grab = (url) => need(async () => (await traer(url)).blob()); // un corte puntual de red no debe dejar el juego sin suelo
async function pixels(blob, g) {
  const bmp = await createImageBitmap(await blob, { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  g.drawImage(bmp, 0, 0, SIZE, SIZE); bmp.close();
  return new Uint32Array(g.getImageData(0, 0, SIZE, SIZE).data.buffer);
}

function arrayTexture(data, srgb, aniso) {
  const t = new THREE.DataArrayTexture(new Uint8Array(data.buffer), SIZE, SIZE, LAYERS.length);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; // ya en la GPU: 50 MB menos de RAM por textura
}

/** Descarga y empaqueta las capas; no necesita el renderizador, asi que puede empezar antes que el. */
export async function loadLayers() {
  const n = SIZE * SIZE, A = new Uint32Array(n * LAYERS.length), B = new Uint32Array(n * LAYERS.length);
  const file = (name, k) => { const f = `${DIR}${FITXER(name)}_${k}.webp`; return MOVIL ? grab(ligero(f)).catch(() => grab(f)) : grab(f); };
  const join = (c, nr, o, i) => {
    for (let j = 0, q = i * n; j < n; j++, q++) { // little endian: R en el byte bajo
      A[q] = (c[j] & 0xffffff) | ((o[j] & 0xff0000) << 8);
      B[q] = (nr[j] & 0xffff) | ((o[j] & 0xff00) << 8) | ((o[j] & 0xff) << 24);
    }
  };
  if (MOVIL) { // se bajan a la vez, pero se abren de una en una y en un solo lienzo: 36 lienzos juntos pasan del limite de memoria de Safari
    const g = new OffscreenCanvas(SIZE, SIZE).getContext('2d', { willReadFrequently: true, alpha: false }), blobs = LAYERS.map((name) => ['col', 'nrm', 'orm'].map((k) => file(name, k)));
    for (const b of blobs.flat()) b.catch(() => {}); // el fallo sale abajo, al llegarle el turno
    for (let i = 0; i < LAYERS.length; i++) { const p = []; for (const b of blobs[i]) p.push(await pixels(b, g)); join(...p, i); }
    return { A, B };
  }
  await Promise.all(LAYERS.map(async (name, i) => {
    const mk = () => new OffscreenCanvas(SIZE, SIZE).getContext('2d', { willReadFrequently: true, alpha: false });
    const [c, nr, o] = await Promise.all(['col', 'nrm', 'orm'].map((k) => pixels(file(name, k), mk())));
    join(c, nr, o, i);
  }));
  return { A, B };
}

export function createTextures(ctx, { A, B }) {
  const aniso = Math.min(8, ctx.renderer?.capabilities.getMaxAnisotropy() ?? 8);
  const loader = new THREE.TextureLoader(), cache = new Map();
  const tex = (file, srgb) => {
    const t = loader.load(ligero(DIR + file), undefined, undefined, MOVIL ? () => new THREE.ImageLoader().load(DIR + file, (im) => { t.image = im; t.needsUpdate = true; }) : undefined); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t;
  };
  const la = arrayTexture(A, true, aniso), lb = arrayTexture(B, false, aniso);
  // Si se pierde el contexto (el telefono al salir, el controlador del ordenador), estos datos ya no estan en memoria: se vuelven a leer (casi siempre de la cache)
  ctx.events?.on('render:restored', (ev) => ev.until(loadLayers().then((d) => { for (const [t, k] of [[la, 'A'], [lb, 'B']]) { t.image.data = new Uint8Array(d[k].buffer); t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; } }).catch((e) => console.error('[terrain] sin capas tras recuperar el contexto:', e))));
  return {
    uniforms: { tLayA: { value: la }, tLayB: { value: lb }, tWear: { value: tex('roadwear.webp', false) } },
    /** { map, normalMap, roughnessMap (G), aoMap (R), tile (m) }. Comparte la instancia: clona si vas a cambiar repeat. */
    getTexture(name) {
      if (!LAYERS.includes(name)) { console.warn(`[terrain] textura desconocida: ${name}`); name = 'concrete'; }
      if (!cache.has(name)) {
        const orm = tex(name + '_orm.webp', false);
        cache.set(name, { map: tex(name + '_col.webp', true), normalMap: tex(name + '_nrm.webp', false), roughnessMap: orm, aoMap: orm, tile: TILE[L[name]] });
      }
      return cache.get(name);
    },
  };
}
