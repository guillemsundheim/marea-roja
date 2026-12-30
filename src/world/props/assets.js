// Carga de modelos y materiales de props. Los GLB (tools/blender/props_*.py) usan cinco materiales:
//   U uber: 32 capas PBR en DataArrayTexture   F follaje   S carteles   W cristal con interior simulado   T telas y cierres
// Atributos: color = rgb (gamma 2.2) + AO en alfa; _data = capa, mascara de tinte, emision*16, viento.
// Cada instancia lleva `aTint` = rgb + un escalar libre (S y T: indice de cartel o tela, W: semilla/luz,
// U/F: factor de emision; en U, 2 o mas = publico de la grada, que salta).
import * as THREE from 'three';
import { NEU, capaDefines } from '../../render/neu.js';
import { loadGLB } from '../../core/glb.js';
import { getLang } from '../../core/i18n.js';
import { MOVIL } from '../../core/device.js';
import { ligero } from '../../core/ligero.js';
import { need, traer, FRESH } from '../../core/need.js';
import { MAPA } from '../../core/mapa.js';
import { DEF } from '../../core/track.js';
import { GRUPOS } from './grupos.js';

// Vite solo sirve en la raiz los ficheros de public/ que existian al arrancar; en desarrollo se piden por su ruta real
const BASE = import.meta.env?.DEV ? 'public/models/props/' : 'models/props/';
export const LAYER = Object.fromEntries('stucco stucco_worn concrete planks paintwood paintmetal rust steel corrugated teja rubber plastic canvas straw palmtrunk palmdate bark rock terracotta azulejo masonry burnt louver sand tilefloor gravel terry wicker hay sillar gloss matte'.split(' ').map((n, i) => [n, i]));
export const TILE = [2.5, 3, 2.5, 1, 1, 1.2, 1, 1.2, 1, 1.7, 0.5, 1, 0.5, 1, 1, 1, 1, 2.2, 0.6, 0.6, 2, 1.3, 0.6, 0.6, 1.2, 1.2, 0.5, 0.3, 0.8, 1.2, 1, 1];
const METAL = new Array(32).fill(0); METAL[LAYER.steel] = 0.75; METAL[LAYER.burnt] = 0.25;

/** Imagen decodificada fuera del hilo principal. */
const bitmap = async (file, opts) => { const b = await need(async () => (await traer(ligero(BASE + file)).catch((e) => { if (MOVIL) return traer(BASE + file); throw e; })).blob()); return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...opts }); };

/** Lado de cada capa y del resto de laminas. */
const LAYER_PX = MOVIL ? 256 : 512, SHEET_PX = MOVIL ? 1024 : 2048;
/** Trocea dos hojas 4x4 de N px en 32 capas seguidas (fila 0 = abajo). Autonoma: se ejecuta tal cual dentro de un worker. */
async function slice([urls, N, fresh]) {
  const M = N * 4, data = new Uint8Array(N * N * 4 * 32), dst = new Uint32Array(data.buffer), c = new OffscreenCanvas(M, M), g = c.getContext('2d', { willReadFrequently: true });
  for (let k = 0; k < 2; k++) {
    const good = (r) => r.ok && !/html/.test(r.headers.get('content-type') ?? ''); // hay webs que ante un fichero que falta devuelven su portada
    let r = await fetch(urls[k], fresh); if (!good(r) && urls[k + 2]) r = await fetch(urls[k + 2], fresh); if (!good(r)) throw new Error('No carga ' + urls[k]);
    const im = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    g.setTransform(1, 0, 0, -1, 0, M); g.drawImage(im, 0, 0, M, M); im.close(); // volteada: la capa j esta en la fila j/4 desde abajo
    const src = new Uint32Array(g.getImageData(0, 0, M, M).data.buffer);
    for (let j = 0; j < 16; j++) { const x0 = (j % 4) * N, y0 = (j >> 2) * N, o = (k * 16 + j) * N * N; for (let y = 0; y < N; y++) dst.set(src.subarray((y0 + y) * M + x0, (y0 + y) * M + x0 + N), o + y * N); }
  }
  return data;
}
/** Igual, en un hilo aparte; si el navegador no deja crear el worker, en este. */
function sliceAsync(job) {
  return new Promise((ok, ko) => {
    let w; const here = () => slice(job).then(ok, ko);
    try {
      const url = URL.createObjectURL(new Blob([`const slice = ${slice};\nonmessage = (e) => slice(e.data).then((d) => postMessage(d, [d.buffer]), () => postMessage(null));`], { type: 'text/javascript' }));
      w = new Worker(url); w.onmessage = (e) => { w.terminate(); URL.revokeObjectURL(url); e.data ? ok(e.data) : here(); }; w.onerror = () => { w.terminate(); here(); }; w.postMessage(job);
    } catch { here(); }
  });
}
async function arrayTexture(name, srgb, aniso) {
  const url = (k) => `${BASE}${name}${k}.webp`, abs = (u) => new URL(u, document.baseURI).href, job = [[ligero(url(0)), ligero(url(1)), ...(MOVIL ? [url(0), url(1)] : [])].map(abs), LAYER_PX, FRESH];
  const data = await need(() => sliceAsync(job)), t = new THREE.DataArrayTexture(data, LAYER_PX, LAYER_PX, 32);
  t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  if (MOVIL) { // ya en la GPU no hace falta la copia; si se pierde el contexto se trocea otra vez
    const free = () => { t.image.data = null; t.onUpdate = null; }; t.onUpdate = free;
    t.userData.reload = async () => { t.image.data = await need(() => sliceAsync(job)); t.onUpdate = free; t.needsUpdate = true; };
  }
  return t;
}
async function texture(file, srgb, aniso) {
  const t = new THREE.Texture(await (typeof file === 'string' ? bitmap(file, { imageOrientation: 'flipY' }) : file)); t.flipY = false; // ya viene volteada
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.needsUpdate = true; return t;
}

/** Laminas de carteles por lengua: signs.webp en español, signs_en.webp... en las demas (dev/carteles + tools/blender/props_atlas.py). */
const sheet = (name) => name + (getLang() === 'es' ? '' : '_' + getLang()) + '.webp';
const signBitmap = (name) => { const o = { imageOrientation: 'flipY' }; return bitmap(sheet(name), o).catch(() => bitmap(name + '.webp', o)); }; // si falta, la española

// ------------------------------------------------------------------ GLSL
const VERT_PARS = /* glsl */`
attribute vec4 color; attribute vec4 _data; attribute vec4 aTint;
varying vec4 vCol; varying vec4 vDat; varying vec4 vTint; varying vec2 vPUv;
uniform float uPTime; uniform vec2 uWind;
#ifdef USE_INSTANCING
  #define P_MAT (modelMatrix * instanceMatrix)
#else
  #define P_MAT modelMatrix
#endif
`;
// Viento: vaiven lento de todo el arbol + aleteo de la hoja; el peso viene en _data.w (0 = base)
export const WIND = /* glsl */`
{
  float w = _data.w / 255.0;
  if (w > 0.0) {
    mat4 pm = P_MAT; vec3 org = pm[3].xyz; float ph = org.x * 0.37 + org.z * 0.53;
    vec3 wp = (pm * vec4(transformed, 1.0)).xyz; float gust = 0.55 + 0.45 * sin(uPTime * 0.35 + (org.x + org.z) * 0.03);
    float sway = (sin(uPTime * 1.1 + ph) * 0.5 + 0.5) * gust, fl = sin(uPTime * 5.3 + wp.x * 2.1 + wp.y * 1.7 + ph) * 0.5 + sin(uPTime * 8.7 + wp.z * 3.3 + ph * 2.0) * 0.3;
    vec3 off = vec3(uWind.x, 0.0, uWind.y) * (sway * w * w * 0.34 + fl * w * 0.035) + vec3(0.0, fl * w * 0.045 * gust, 0.0);
    transformed += (transpose(mat3(pm)) * off) / max(1e-4, dot(pm[0].xyz, pm[0].xyz));
  }
}`;
// Publico: aTint.a >= 2. Botan y agitan los brazos segun uCrowd (0 = tranquilos, 1 = locos); cada uno a su ritmo
const CROWD = /* glsl */`
if (aTint.a > 1.5) {
  float w = _data.w / 255.0, ph = fract(sin(dot(P_MAT[3].xz, vec2(12.9898, 78.233))) * 4375.85) * 6.283, sp = 3.4 + fract(ph * 7.1) * 2.6, k = uCrowd * (0.55 + 0.45 * sin(ph * 3.0 + uPTime * 0.4));
  float b = abs(sin(uPTime * sp * (0.75 + 0.5 * step(0.4, uCrowd)) + ph)); transformed.y += step(aTint.a, 2.5) * b * b * 0.24 * k;
  transformed.x += (sin(uPTime * sp * 0.6 + ph) * 0.10 * (0.4 + k) + sin(uPTime * sp * 1.7 + ph * 2.0) * 0.10 * k) * w; transformed.z += cos(uPTime * sp * 0.9 + ph) * 0.12 * w * (0.3 + k); transformed.y += sin(uPTime * sp * 1.9 + ph) * 0.07 * w * w * k;
} else`;
/** Tela: ondas que viajan del palo al borde libre y crecen con el; cae por su peso cuando afloja la racha. Plano local XY, palo en x = 0. */
const CLOTH = /* glsl */`
vec3 pCloth(vec3 p, float w, vec3 org, out vec3 n) {
  float ph = org.x * 0.37 + org.z * 0.53, gust = 0.62 + 0.38 * sin(uPTime * 0.55 + ph) * sin(uPTime * 0.23 + ph * 1.7), a = 0.17 * w * (0.45 + w) * (0.6 + 0.4 * gust);
  float q = w * 7.2 - uPTime * 6.4 + ph * 3.0 + p.y * 1.3, r = w * 13.0 - uPTime * 9.7 + ph - p.y * 2.6;
  p.z += a * sin(q) + a * 0.34 * sin(r); float d = 0.62 * a * (7.2 * cos(q) + 4.4 * cos(r)), e = a * (1.3 * cos(q) - 0.9 * cos(r));
  p.y -= w * w * (0.42 - 0.34 * gust); p.x -= w * w * (0.10 + 0.10 * (1.0 - gust)); n = normalize(vec3(-d, -e, 1.0)); return p;
}`;
const FRAG_PARS = /* glsl */`
varying vec4 vCol; varying vec4 vDat; varying vec4 vTint; varying vec2 vPUv;
mat3 pTBN(vec3 eye, vec3 n, vec2 uv) {
  vec3 q0 = dFdx(eye), q1 = dFdy(eye); vec2 st0 = dFdx(uv), st1 = dFdy(uv);
  vec3 q1p = cross(q1, n), q0p = cross(n, q0); vec3 T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y;
  float d = max(dot(T, T), dot(B, B)), s = d == 0.0 ? 0.0 : inversesqrt(d); return mat3(T * s, B * s, n);
}`;
const AO_APPLY = /* glsl */`
{ float pAo = vCol.a; reflectedLight.indirectDiffuse *= pAo; reflectedLight.indirectSpecular *= pAo * pAo; reflectedLight.directDiffuse *= mix(1.0, pAo, 0.25); }`;
const inject = (src, pairs) => { for (const [a, b] of pairs) { if (!src.includes(a)) console.warn('[props] falta en el shader:', a); src = src.replace(a, b); } return src; };

export async function loadAssets(ctx) {
  const aniso = Math.min(8, ctx.renderer?.capabilities?.getMaxAnisotropy?.() ?? ctx.render?.renderer?.capabilities?.getMaxAnisotropy?.() ?? 8);
  const groups = GRUPOS[MAPA];
  const [matA, matB, folC, folA, signs, deco, ...glbs] = await Promise.all([
    arrayTexture('mat_a', true, aniso), arrayTexture('mat_b', false, aniso), texture('fol_c.webp', true, aniso), texture('fol_a.webp', false, aniso), texture(signBitmap('signs'), true, aniso), texture(signBitmap('deco'), true, aniso),
    ...groups.map((g) => loadGLB(BASE + g + '.glb').catch((e) => { if (e.red) throw e; console.error('[props]', g, e); return null; })),
  ]);
  if (MOVIL) ctx.events?.on('render:restored', (ev) => ev.until(Promise.all([matA, matB].map((t) => t.userData.reload())).catch((e) => console.error('[props] sin materiales tras recuperar el contexto:', e))));
  const uniforms = { uPTime: { value: 0 }, uWind: { value: new THREE.Vector2(-0.75, -0.65) }, uMatA: { value: matA }, uMatB: { value: matB }, uMetal: { value: METAL }, uLamp: { value: 1 }, uCrowd: { value: 0.3 }, uDeco: { value: deco } };
  const share = (sh) => Object.assign(sh.uniforms, uniforms);

  // --- U: uber con capas
  const U = new THREE.MeshStandardMaterial({ name: 'props_uber', roughness: 1, metalness: 1 });
  U.defines = { ...U.defines, TRANSLUCENCY: '( pLayer == 12.0 || pLayer == 26.0 ? 0.65 : 0.0 )' }; // lona y toalla a contraluz (chunks del render)
  U.onBeforeCompile = (sh) => {
    share(sh);
    sh.vertexShader = inject(sh.vertexShader, [['#include <common>', '#include <common>\nuniform float uCrowd;\n' + VERT_PARS],
      ['#include <begin_vertex>', `#include <begin_vertex>
        vCol = vec4(pow(color.rgb, vec3(2.2)), color.a); vDat = _data; vTint = aTint; vPUv = uv;
        if (_data.x < 1.5) { // estuco: UV de mundo para que los modulos de fachada no muestren juntas
          mat4 pm = P_MAT; vec3 wn = mat3(pm) * objectNormal, wp = (pm * vec4(transformed, 1.0)).xyz; vec2 h = length(wn.xz) > 0.5 * abs(wn.y) ? normalize(wn.xz) : vec2(0.0);
          vPUv = h == vec2(0.0) ? wp.xz / 2.5 : vec2(dot(wp.xz, vec2(h.y, -h.x)), wp.y) / 2.5;
        }
        ` + CROWD + WIND]]);
    sh.fragmentShader = inject(sh.fragmentShader, [['#include <common>', '#include <common>\n#define PROPS_UBER\nprecision highp sampler2DArray;\nuniform sampler2DArray uMatA, uMatB; uniform float uMetal[32]; uniform float uLamp;\n' + FRAG_PARS],
      ['#include <map_fragment>', `
        float pLayer = floor(vDat.x + 0.5); vec3 pAlb = texture(uMatA, vec3(vPUv, pLayer)).rgb; vec4 pNr = texture(uMatB, vec3(vPUv, pLayer));
        diffuseColor.rgb = pAlb * vCol.rgb * mix(vec3(1.0), vTint.rgb, vDat.y / 255.0);`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = pNr.b;'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor = uMetal[int(pLayer)];'],
      ['#include <normal_fragment_maps>', `
        { vec2 nxy = pNr.xy * 2.0 - 1.0; vec3 nm = vec3(nxy, sqrt(max(0.05, 1.0 - dot(nxy, nxy)))); normal = normalize(pTBN(-vViewPosition, normal, vPUv) * nm); }`],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += vCol.rgb * mix(vec3(1.0), vTint.rgb, vDat.y / 255.0) * (vDat.z / 16.0) * uLamp * vTint.a;'],
      ['#include <aomap_fragment>', '#include <aomap_fragment>' + AO_APPLY]]);
  };
  U.customProgramCacheKey = () => 'props_uber2';

  // --- F: follaje recortado con luz que atraviesa la hoja
  const F = new THREE.MeshStandardMaterial({ name: 'props_foliage', map: folC, alphaMap: folA, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.74, metalness: 0 });
  F.onBeforeCompile = (sh) => {
    share(sh);
    sh.vertexShader = inject(sh.vertexShader, [['#include <common>', '#include <common>\n' + VERT_PARS], ['#include <begin_vertex>', '#include <begin_vertex>\nvCol = vec4(pow(color.rgb, vec3(2.2)), color.a); vDat = _data; vTint = aTint; vPUv = uv;\n' + WIND]]);
    sh.fragmentShader = inject(sh.fragmentShader, [['#include <common>', '#include <common>\n' + FRAG_PARS],
      ['#include <color_fragment>', 'diffuseColor.rgb *= vCol.rgb * vTint.rgb;'],
      ['#include <alphamap_fragment>', `
        { vec2 tx = vAlphaMapUv * ${SHEET_PX.toFixed(1)}; float mip = max(0.0, 0.5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)))));
          diffuseColor.a *= texture2D(alphaMap, vAlphaMapUv).g * (1.0 + mip * 0.12); }`], // conserva la cobertura al alejarse
      ['#include <normal_fragment_begin>', 'float faceDirection = gl_FrontFacing ? 1.0 : -1.0;\nvec3 normal = normalize(vNormal);\n{ vec3 vd = normalize(vViewPosition); float nv = dot(normal, vd); if (nv < 0.3) normal = normalize(normal + vd * (0.3 - nv)); }\nvec3 nonPerturbedNormal = normal;'], // normales curvadas: iguales por las dos caras
      ['#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void RE_Direct_Leaf(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
          RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          float back = saturate(dot(-geometryNormal, directLight.direction) * 0.6 + 0.4), fwd = pow(saturate(dot(-geometryViewDir, directLight.direction)), 5.0);
          float far = smoothstep(${NEU ? '8.0, 45.0' : '60.0, 320.0'}, length(geometryPosition)); // de lejos ya no hay sombra propia: menos transluz y luz para que no pase a verde lima
          reflectedLight.directDiffuse *= 1.0 - 0.28 * far;${DEF.fulla ? `\n          reflectedLight.directSpecular *= ${DEF.fulla.toFixed(2)};` : ''}
          reflectedLight.directDiffuse += directLight.color * material.diffuseColor * vec3(1.05, 1.15, 0.45) * RECIPROCAL_PI * (back * 0.5 + fwd * 0.85) * (1.0 - ${NEU ? '0.88' : '0.72'} * far)${NEU ? '\n#ifdef NV_GLSL\n * (1.0 - nvT)\n#endif\n' : ''};
${NEU ? '#ifdef NV_GLSL\n reflectedLight.directSpecular *= mix(0.1, 1.0, nvT); // el brillo del sol, en la nieve y no en las agujas\n#endif\n' : ''}        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Leaf`],
      ['#include <aomap_fragment>', '#include <aomap_fragment>' + AO_APPLY]]);
  };
  F.customProgramCacheKey = () => 'props_foliage3';
  // sombra con el mismo viento y recorte
  const FD = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: folC, alphaMap: folA, alphaTest: 0.42, side: THREE.DoubleSide });
  FD.onBeforeCompile = (sh) => { share(sh); sh.vertexShader = inject(sh.vertexShader, [['#include <common>', '#include <common>\n' + VERT_PARS], ['#include <begin_vertex>', '#include <begin_vertex>\nvCol = color; vDat = _data; vTint = aTint; vPUv = uv;\n' + WIND]]); };
  FD.customProgramCacheKey = () => 'props_foliage_depth1';

  // --- S: carteles (tabla 1 = vallas, 2 = rotulos de tienda; indice en aTint.a)
  const SM = new THREE.MeshStandardMaterial({ name: 'props_signs', map: signs, roughness: 0.55, metalness: 0 });
  SM.onBeforeCompile = (sh) => {
    share(sh);
    sh.vertexShader = inject(sh.vertexShader, [['#include <common>', '#include <common>\n' + VERT_PARS], ['#include <uv_vertex>', `#include <uv_vertex>
      { float ix = floor(aTint.a + 0.5); if (_data.x > 1.5) vMapUv += vec2(mod(ix, 4.0) * 0.25, -floor(ix / 4.0) * 80.0 / 2048.0); else if (_data.x > 0.5) vMapUv += vec2(mod(ix, 2.0) * 0.5, -floor(ix / 2.0) * 384.0 / 2048.0); }`],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvCol = vec4(pow(color.rgb, vec3(2.2)), color.a); vDat = _data; vTint = aTint; vPUv = uv;\n' + WIND]]);
    sh.fragmentShader = inject(sh.fragmentShader, [['#include <common>', '#include <common>\nuniform float uLamp;\n' + FRAG_PARS],
      ['#include <color_fragment>', 'diffuseColor.rgb *= vCol.rgb;'], ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (vDat.z / 16.0) * uLamp;'], ['#include <aomap_fragment>', '#include <aomap_fragment>' + AO_APPLY]]);
  };
  SM.customProgramCacheKey = () => 'props_signs1';

  // --- W: cristal reflectante con una habitacion trazada por rayo detras. _data.x = tipo (0 piso, 1 tienda), uv = 0..1 en el hueco
  const W = new THREE.MeshStandardMaterial({ name: 'props_window', color: 0x0c1012, roughness: 0.07, metalness: 0, envMapIntensity: 1.25 });
  W.onBeforeCompile = (sh) => {
    share(sh);
    sh.vertexShader = inject(sh.vertexShader, [['#include <common>', '#include <common>\n' + VERT_PARS + 'varying vec3 vLoc, vCamL;'],
      ['#include <begin_vertex>', `#include <begin_vertex>
        vCol = color; vDat = _data; vTint = aTint; vPUv = uv; { mat4 pm = P_MAT; vec3 d = cameraPosition - (pm * vec4(transformed, 1.0)).xyz; vLoc = transformed; vCamL = (transpose(mat3(pm)) * d) / dot(pm[0].xyz, pm[0].xyz); }`]]);
    sh.fragmentShader = inject(sh.fragmentShader, [['#include <common>', '#include <common>\nuniform float uLamp; uniform sampler2D uDeco;\nvarying vec3 vLoc, vCamL;\n' + FRAG_PARS + `
      float pH(float n) { return fract(sin(n) * 43758.5453); }
      vec3 pRoom(vec3 p, vec3 rd, float seed) {
        vec3 lo = vec3(-1.8, 0.0, -3.4), hi = vec3(1.8, 3.05, 0.02); vec3 inv = 1.0 / (rd + vec3(1e-5)), t = max((lo - p) * inv, (hi - p) * inv); float d = min(t.x, min(t.y, t.z)); vec3 q = p + rd * d;
        vec3 wall = mix(vec3(0.62, 0.52, 0.40), mix(vec3(0.38, 0.52, 0.52), vec3(0.66, 0.36, 0.28), pH(seed + 3.0)), pH(seed + 1.7) * 0.7), c = wall;
        if (d == t.y) c = rd.y < 0.0 ? vec3(0.30, 0.20, 0.13) * (0.8 + 0.2 * step(0.5, fract(q.x * 3.0))) : vec3(0.72);
        else if (d == t.z) { // pared del fondo: cuadro y puerta
          vec2 u = q.xy; float a = pH(seed + 9.0);
          if (abs(u.x - (a - 0.5) * 2.0) < 0.45 && u.y < 2.1) c = vec3(0.20, 0.13, 0.09); if (abs(u.x + (a - 0.5) * 2.2) < 0.4 && abs(u.y - 1.7) < 0.28) c = mix(vec3(0.5, 0.3, 0.2), vec3(0.2, 0.4, 0.5), a) * (0.6 + 0.6 * fract(u.x * 2.0 + u.y));
        }
        float dep = saturate(-q.z / 4.0), s = (-1.6 - p.z) / rd.z; vec3 f = p + rd * s; // mueble en silueta
        if (s > 0.0 && s < d) { float bx = (pH(seed + 5.0) - 0.5) * 1.6; if (abs(f.x - bx) < 0.85 && f.y < 0.85) { c = mix(vec3(0.25, 0.12, 0.10), vec3(0.12, 0.2, 0.22), pH(seed + 6.0)); dep = 0.45; } }
        return c * (1.0 - dep * 0.45);
      }
      vec3 pDeco(float cell, vec2 u, float v0, float v1, float lod) { // celda de 512x384 del atlas; v0..v1 desde arriba
        u = clamp(u, vec2(0.006), vec2(0.994)); return textureLod(uDeco, vec2((mod(cell, 4.0) + u.x) * 0.25, 1.0 - (floor(cell / 4.0) + mix(v1, v0, u.y)) * 0.1875), lod).rgb;
      }
      vec3 pShop(vec3 p, vec3 rd, float cell, float lod) { // local: fondo con estanterias y, delante, lo expuesto en el escaparate
        vec3 lo = vec3(-1.8, 0.0, -2.3), hi = vec3(1.8, 2.75, 0.02); vec3 inv = 1.0 / (rd + vec3(1e-5)), t = max((lo - p) * inv, (hi - p) * inv); float d = min(t.x, min(t.y, t.z)); vec3 q = p + rd * d, c = vec3(0.0), g = vec3(0.0);
        float s = (-0.42 - p.z) / rd.z; vec3 f = p + rd * s; if (s > 0.0 && f.y < 0.92 && abs(f.x) < 1.8) g = pDeco(cell, vec2(f.x / 3.6 + 0.5, f.y / 0.92), 0.669, 0.998, lod - 0.7);
        if (d == t.y) c = rd.y < 0.0 ? mix(vec3(0.42, 0.36, 0.30), vec3(0.22, 0.19, 0.17), mod(floor(q.x * 2.5) + floor(q.z * 2.5), 2.0)) : vec3(0.8, 0.76, 0.68) * (0.7 + 1.6 * step(abs(abs(q.x) - 0.9), 0.12) * step(abs(q.z + 1.1), 0.6));
        else if (d == t.z) c = pDeco(cell, vec2(q.x / 3.6 + 0.5, q.y / 2.75), 0.002, 0.664, lod); else c = pDeco(cell, vec2(fract(-q.z / 3.6 + 0.08), q.y / 2.75), 0.002, 0.664, lod) * 0.72;
        return max(g.r, max(g.g, g.b)) > 0.03 ? g : c * (1.0 + q.z * 0.10); // el fondo del expositor es casi negro: hace de recorte
      }`],
      ['#include <color_fragment>', `#include <color_fragment>
        float wSeed = floor(vTint.a * 64.0), wShop = step(0.5, vDat.x) * step(vDat.x, 1.5), wCell = mod(wSeed, 12.0), wShut = wShop * step(8.5, wCell), wLod = log2(max(1.0, ${(150 * SHEET_PX / 2048).toFixed(1)} * max(length(dFdx(vLoc.xy)), length(dFdy(vLoc.xy)))));
        if (wShut > 0.5) diffuseColor.rgb = pDeco(wCell, vPUv, 0.004, 0.662, wLod);`],
      ['#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.78, wShut);'],
      ['#include <emissivemap_fragment>', `
        if (wShut < 0.5) {
          float seed = wSeed, lit = step(0.5, fract(vTint.a * 64.0)); vec3 rd = normalize(-vCamL);
          vec2 u = vPUv; vec3 lamp = mix(vec3(1.25, 0.72, 0.34), vec3(1.15, 0.95, 0.70), pH(seed + 2.0)) * uLamp;
          if (wShop > 0.5) totalEmissiveRadiance += pShop(vec3(vLoc.xy, 0.0), rd, wCell, wLod) * mix(vec3(0.27, 0.265, 0.27), lamp * 0.95, lit);
          else {
            vec3 c = pRoom(vLoc, rd, seed) * mix(vec3(0.085, 0.09, 0.105), lamp, lit); float lobby = step(1.5, vDat.x);
            float cw = pH(seed + 4.0) * 0.42, e = abs(u.x - 0.5) * 2.0, cur = (1.0 - lobby) * smoothstep(1.0 - cw - 0.02, 1.0 - cw, e); // cortinas
            float fold = 0.72 + 0.28 * sin(u.x * 95.0 + sin(u.y * 3.0) * 1.5); vec3 cc = mix(vec3(0.75, 0.70, 0.60), vTint.rgb, 0.4) * fold; c = mix(c, cc * mix(vec3(0.16), lamp * 0.55, lit), cur * 0.95);
            float bl = (1.0 - lobby) * step(1.0 - pH(seed + 8.0) * pH(seed + 11.0) * 0.9, u.y); c = mix(c, vec3(0.55, 0.52, 0.46) * (0.7 + 0.3 * step(0.25, fract(u.y * 24.0))) * mix(0.18, 0.5 * uLamp, lit), bl); // persiana bajada
            totalEmissiveRadiance += c;
          }
        }`],
      ['#include <aomap_fragment>', '#include <aomap_fragment>' + AO_APPLY]]);
  };
  W.customProgramCacheKey = () => 'props_window2';

  /** Senyera (bandera con indice 4, solo en la montana): nueve franjas iguales, cuatro rojas sobre amarillo, dibujadas aqui para que el canto salga limpio de lejos. */
  const SENYERA = !DEF.senyera ? '' : `
        if (vDat.x < 1.5 && vTint.a > 3.5) {
          float sv = (vPUv.y - 0.28125) * 57.6, su = vPUv.x * 4.0, sw = max(fwidth(sv), 1e-4); // sv: 0..9 de abajo arriba; las franjas impares, rojas
          float roja = smoothstep(-0.5, 0.5, (abs(mod(sv + 0.5, 2.0) - 1.0) - 0.5) / sw);
          float hilo = 0.965 + 0.035 * sin(su * 900.0) * sin(sv * 95.0) * (1.0 - smoothstep(0.02, 0.10, sw)), uso = 0.93 + 0.07 * sin(su * 5.0 + vTint.r * 3.0) * sin(sv * 0.7 + 1.0);
          diffuseColor.rgb = mix(vec3(0.90, 0.60, 0.010), vec3(0.62, 0.008, 0.012), roja) * hilo * uso * (1.0 - 0.18 * step(su, 0.03));
        }`;
  // --- T: banderas (1), banderolas (2), pancartas (3) y cierres metalicos (4) del atlas deco; indice en aTint.a. _data.y > 0 = desgarrada
  const T = new THREE.MeshStandardMaterial({ name: 'props_cloth', map: deco, side: THREE.DoubleSide, roughness: 0.86, metalness: 0 });
  T.defines = { ...T.defines, TRANSLUCENCY: '( vDat.x < 3.5 ? 0.30 : 0.0 )' };
  T.onBeforeCompile = (sh) => {
    share(sh);
    sh.vertexShader = inject(sh.vertexShader, [['#include <common>', '#include <common>\n' + VERT_PARS + CLOTH], ['#include <uv_vertex>', `#include <uv_vertex>
      { float ix = floor(aTint.a + 0.5); if (_data.x > 3.5) vMapUv.x += mod(ix, 3.0) * 0.25; else vMapUv += vec2(mod(ix, 4.0) * 0.25, -floor(ix / 4.0) * 144.0 / 2048.0 * step(1.5, _data.x)); }`],
      ['#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 cPos = position, cN; if (_data.w > 0.0) { cPos = pCloth(position, _data.w / 255.0, P_MAT[3].xyz, cN); objectNormal = cN * sign(objectNormal.z + 1e-4); }'],
      ['#include <begin_vertex>', 'vec3 transformed = cPos;\nvCol = vec4(pow(color.rgb, vec3(2.2)), color.a); vDat = _data; vTint = aTint; vPUv = uv;']]);
    sh.fragmentShader = inject(sh.fragmentShader, [['#include <common>', '#include <common>\n' + FRAG_PARS],
      ['#include <map_fragment>', `vec2 tUv = vMapUv; if (vDat.x > 1.5 && vDat.x < 2.5 && !gl_FrontFacing) { float o = ((1.0 - tUv.y) * 2048.0 - 1472.0) / 144.0; tUv.y = 1.0 - (1472.0 + (floor(o) + 1.0 - fract(o)) * 144.0) / 2048.0; } // banderolas a dos caras: se leen tambien por detras
        diffuseColor *= textureGrad(map, tUv, dFdx(vMapUv), dFdy(vMapUv));` + SENYERA],
      ['#include <color_fragment>', `diffuseColor.rgb *= vCol.rgb;
        if (vDat.x < 1.5) { // orilla deshilachada; la desgarrada pierde jirones
          float e = vDat.w / 255.0, y = vPUv.y * 6.4, h = fract(sin(floor(vPUv.y * 640.0) * 12.9898) * 43758.5453), j = vDat.y > 0.0 ? 0.30 * abs(sin(y * 9.0) * sin(y * 23.0 + 1.0)) + 0.05 : 0.0;
          if (e > 1.0 - 0.022 * h - j) discard;
        }`]]);
  };
  T.customProgramCacheKey = () => 'props_cloth2';
  const TD = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  TD.onBeforeCompile = (sh) => { share(sh); sh.vertexShader = inject(sh.vertexShader, [['#include <common>', '#include <common>\n' + VERT_PARS + CLOTH], ['#include <begin_vertex>', 'vec3 cN, transformed = _data.w > 0.0 ? pCloth(position, _data.w / 255.0, P_MAT[3].xyz, cN) : position;']]); };
  TD.customProgramCacheKey = () => 'props_cloth_depth1';

  if (NEU) { Object.assign(U.defines, capaDefines(NEU.capa, { ao: '(vTint.a > 1.5 || abs(vTint.a - 0.002) < 0.001 ? 0.0 : vCol.a)' })); F.defines = { ...F.defines, ...capaDefines(NEU.capaFulla, { ao: 'vCol.a', fulla: true }), NEU_GRA: '0.45' }; /* la nieve de las ramas va en la geometria: el ruido solo la mordisquea */ Object.assign(T.defines, capaDefines(NEU.capa)); }
  /** modelos: nombre -> [lod0, lod1...], cada uno lista de { geometry, mat } */
  const models = {};
  for (const gltf of glbs) gltf?.scene.traverse((o) => {
    if (!o.isMesh) return;
    const key = gltf.parser.associations.get(o), m = gltf.parser.json.meshes[key.meshes], [name, lod] = m.name.split('@');
    const mat = gltf.parser.json.materials[m.primitives[key.primitives ?? 0].material].name;
    if (import.meta.env?.DEV && models[name] && models[name].de !== gltf) console.warn(`[props] ${name} viene en dos glb: se dibujaria doble`);
    const q = (models[name] ??= Object.assign([], { de: gltf })); (q[+lod] ??= []).push({ geometry: o.geometry, mat });
  });
  /** Otra lengua: mismas texturas, laminas nuevas. Si mientras llegan se vuelve a cambiar, manda la ultima. */
  let turn = 0;
  const relabel = async () => {
    const n = ++turn, ims = await Promise.all(['signs', 'deco'].map(signBitmap));
    if (n !== turn) { for (const im of ims) im.close(); return; }
    [signs, deco].forEach((t, i) => { const old = t.image; t.image = ims[i]; t.needsUpdate = true; old.close?.(); });
  };
  return { models, uniforms, relabel, materials: { U, F, S: SM, W, T }, depth: { F: FD, T: TD } };
}
