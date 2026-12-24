// Texturas PBR del terreno. Las 12 capas viajan en dos texture arrays (2 muestreadores para todo el modulo):
//   A = albedo sRGB + altura      B = normal.xy + rugosidad + AO
// getTexture() da ademas versiones 2D sueltas, bajo demanda, para que las reutilicen otros modulos.
import * as THREE from 'three';

export const LAYERS = ['sand', 'beach', 'grass', 'dirt', 'rock', 'asphalt', 'paving', 'cobble', 'concrete', 'masonry', 'steel', 'galva'];
/** Lado de la tesela de cada capa (m). */
export const TILE = [3, 4, 2.4, 2.6, 7, 2.4, 4, 2.4, 3.2, 3, 2.4, 1.6];
export const L = Object.fromEntries(LAYERS.map((n, i) => [n, i]));
// Vite solo sirve en la raiz lo que habia en public/ al arrancar; en desarrollo se pide por su ruta real.
export const DIR = (import.meta.env?.DEV ? 'public/' : '') + 'textures/terrain/';
const SIZE = 1024;

async function pixels(url, g) {
  let r; // un corte puntual de red no debe dejar el juego sin suelo
  for (let i = 0; ; i++) {
    try { r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); break; } catch (e) { if (i >= 2) throw e; await new Promise((k) => setTimeout(k, 250 * (i + 1))); }
  }
  const bmp = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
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
  await Promise.all(LAYERS.map(async (name, i) => {
    const mk = () => new OffscreenCanvas(SIZE, SIZE).getContext('2d', { willReadFrequently: true, alpha: false });
    const [c, nr, o] = await Promise.all(['col', 'nrm', 'orm'].map((k) => pixels(`${DIR}${name}_${k}.webp`, mk())));
    for (let j = 0, q = i * n; j < n; j++, q++) { // little endian: R en el byte bajo
      A[q] = (c[j] & 0xffffff) | ((o[j] & 0xff0000) << 8);
      B[q] = (nr[j] & 0xffff) | ((o[j] & 0xff00) << 8) | ((o[j] & 0xff) << 24);
    }
  }));
  return { A, B };
}

export function createTextures(ctx, { A, B }) {
  const aniso = Math.min(8, ctx.renderer?.capabilities.getMaxAnisotropy() ?? 8);
  const loader = new THREE.TextureLoader(), cache = new Map();
  const tex = (file, srgb) => {
    const t = loader.load(DIR + file); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t;
  };
  return {
    uniforms: { tLayA: { value: arrayTexture(A, true, aniso) }, tLayB: { value: arrayTexture(B, false, aniso) }, tWear: { value: tex('roadwear.webp', false) } },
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
