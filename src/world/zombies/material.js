// Material PBR de los zombis: piel por matrices de huesos en textura (dos ciclos mezclados, o fila de ragdoll),
// trozos con tapa de carne, tintes por instancia, ojos encendidos y sangre acumulada.
import * as THREE from 'three';
import { DEF } from '../../core/track.js';
import { NB, PIECE, B } from './assets.js';

const PIECE_PARENT = [-1, 0, 1, 1, 1, 0, 0, -1, -1];

const VERT_PARS = /* glsl */`
attribute vec4 aJ; attribute vec4 aW; attribute float aE;
#ifdef Z_VC
attribute vec4 aC; attribute float aK; varying vec4 vC; varying float vK;
#endif
attribute vec4 iA;   // fila A, fila B, mezcla, fila de ragdoll (-1 = no)
attribute vec4 iB;   // tono de piel, tono de ropa, sangre, semilla
attribute vec2 iC;   // mascara de trozos, trozo raiz
uniform highp sampler2D tClips, tRag; uniform vec3 uCut[9]; uniform vec3 uCutN[9]; uniform int uIn[9]; uniform int uOut[9];
varying float vGore; varying float vEye; varying vec4 vTint; varying vec3 vRest;
const int PIECE[${NB}] = int[${NB}](${PIECE.join(',')});
const int PPAR[9] = int[9](${PIECE_PARENT.join(',')});
mat4 zClip(float b, float row){ // el filtrado vertical interpola entre fotogramas
  float v = (row + 0.5) / float(textureSize(tClips, 0).y), d = 1.0 / ${NB * 3}.0, u = (b * 3.0 + 0.5) * d;
  vec4 r0 = textureLod(tClips, vec2(u, v), 0.0), r1 = textureLod(tClips, vec2(u + d, v), 0.0), r2 = textureLod(tClips, vec2(u + 2.0 * d, v), 0.0);
  return mat4(r0.x, r1.x, r2.x, 0., r0.y, r1.y, r2.y, 0., r0.z, r1.z, r2.z, 0., r0.w, r1.w, r2.w, 1.);
}
mat4 zBone(float b){
  if (iA.w >= 0.0) { int y = int(iA.w + 0.5), x = int(b + 0.5) * 3; vec4 r0 = texelFetch(tRag, ivec2(x, y), 0), r1 = texelFetch(tRag, ivec2(x + 1, y), 0), r2 = texelFetch(tRag, ivec2(x + 2, y), 0);
    return mat4(r0.x, r1.x, r2.x, 0., r0.y, r1.y, r2.y, 0., r0.z, r1.z, r2.z, 0., r0.w, r1.w, r2.w, 1.); }
  mat4 m = zClip(b, iA.x); return iA.z > 0.004 ? m * (1.0 - iA.z) + zClip(b, iA.y) * iA.z : m;
}
vec3 zPos, zNor;
void zSkin(vec3 p, vec3 n){
  #ifdef Z_VC
  vC = vec4(pow(aC.rgb, vec3(2.2)), aC.a); vK = aK;
  #endif
  vGore = 0.0; vEye = aE; vTint = iB; vRest = p; int mask = int(iC.x + 0.5); vec4 w = aW;
  if (mask != 511) {
    int g = PIECE[int(aJ.x + 0.5)];
    if (((mask >> g) & 1) == 0) { // vertice de un trozo ausente: se recoge en la articulacion y hace de tapa
      vGore = 1.0; vEye = 0.0; int bone = -1; float s = 1.0;
      for (int i = 0; i < 3; i++) { int q = PPAR[g]; if (q < 0) break; if (((mask >> q) & 1) == 1) { bone = uIn[g]; break; } g = q; }
      if (bone < 0) { g = int(iC.y + 0.5); bone = uOut[g]; s = -1.0; }
      mat4 m = zBone(float(bone)); zPos = (m * vec4(uCut[g] + uCutN[g] * s * 0.03, 1.0)).xyz; zNor = mat3(m) * (uCutN[g] * s); return;
    }
    for (int i = 0; i < 4; i++) if (((mask >> PIECE[int(aJ[i] + 0.5)]) & 1) == 0) w[i] = 0.0;
    w /= max(w.x + w.y + w.z + w.w, 1e-4);
  }
  mat4 m = zBone(aJ.x) * w.x;
  #if ZW > 1
  if (w.y > 0.0) m += zBone(aJ.y) * w.y;
  #endif
  #if ZW > 2
  if (w.z > 0.0) m += zBone(aJ.z) * w.z;
  if (w.w > 0.0) m += zBone(aJ.w) * w.w;
  #else
  m /= max(m[3][3], 1e-4);
  #endif
  zPos = (m * vec4(p, 1.0)).xyz; zNor = mat3(m) * n;
}
`;

const FRAG_PARS = /* glsl */`
#ifdef Z_VC
varying vec4 vC; varying float vK;
#else
uniform sampler2D tMask;
#endif
uniform float uEye;
varying float vGore; varying float vEye; varying vec4 vTint; varying vec3 vRest;
vec4 zM; float zBlood;
float zh(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float zn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(zh(i),zh(i+vec3(1,0,0)),f.x),mix(zh(i+vec3(0,1,0)),zh(i+vec3(1,1,0)),f.x),f.y),mix(mix(zh(i+vec3(0,0,1)),zh(i+vec3(1,0,1)),f.x),mix(zh(i+vec3(0,1,1)),zh(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 zHue(vec3 c, float a){ const vec3 k = vec3(0.57735); float s = sin(a), o = cos(a); return max(c * o + cross(k, c) * s + k * dot(k, c) * (1.0 - o), 0.0); }
`;

const FRAG_COLOR = /* glsl */`
#ifdef Z_VC
diffuseColor.rgb = vC.rgb; zM = vec4(vC.a, 1.0, vK, 1.0);
#else
#include <map_fragment>
zM = texture2D(tMask, vMapUv);
#endif
{
  float skin = 1.0 - smoothstep(0.12, 0.36, zM.b), cloth = smoothstep(0.66, 0.86, zM.b); vec3 c = diffuseColor.rgb;
  // piel: de aceituna a gris azulado o amoratado; ropa: giro de tono y desgaste
  float k = vTint.x; vec3 t = k < 0.5 ? mix(vec3(0.74, 0.90, 0.98), vec3(1.0), k * 2.0) : mix(vec3(1.0), vec3(1.16, 1.0, 0.72), k * 2.0 - 1.0);
  c = mix(c, c * t * (0.80 + 0.36 * fract(vTint.w * 7.3)), skin); c = mix(c, zHue(c, vTint.y), cloth); c *= mix(1.0, 0.78 + 0.3 * fract(vTint.w * 3.7), 1.0 - skin);
  // sangre acumulada
  zBlood = 0.0;
  #ifdef Z_DETAIL
  if (vTint.z > 0.01) { vec3 q = vRest * vec3(1.0, 0.45, 1.0) + vTint.w * 9.0; float n = zn(q * 9.0) * 0.6 + zn(q * 27.0) * 0.4; zBlood = smoothstep(0.98 - vTint.z * 0.62, 1.05 - vTint.z * 0.62, n + 0.16); }
  if (vGore > 0.001) { float n = zn(vRest * 90.0); vec3 f = mix(vec3(0.20, 0.006, 0.008), vec3(0.42, 0.035, 0.025), n); f = mix(f, vec3(0.62, 0.50, 0.34), smoothstep(0.80, 0.86, vGore)); c = mix(c, f, smoothstep(0.0, 0.05, vGore)); }
  #else
  zBlood = vTint.z * vTint.z * 0.7; if (vGore > 0.001) c = vec3(0.26, 0.012, 0.012);
  #endif
  zBlood *= 1.0 - vEye; c = mix(c, vec3(0.115, 0.004, 0.006), zBlood * 0.92);
  diffuseColor.rgb = c;
}
`;

function patch(mat, type, U) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, type.U, U); if (!mat.defines.Z_VC) s.uniforms.tMask = { value: type.mask };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <beginnormal_vertex>', 'zSkin(position, normal); vec3 objectNormal = zNor;')
      .replace('#include <begin_vertex>', 'vec3 transformed = zPos;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <map_fragment>', FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(zM.r, 0.32, smoothstep(0.0, 0.05, vGore)), 0.24, zBlood);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vEye * uEye * pow(max(diffuseColor.rgb - 0.02, 0.0), vec3(1.5)) * vec3(1.0, 0.62, 0.30);')
      .replace('#include <aomap_fragment>', `{ float zao = mix(zM.g, 0.8, step(0.001, vGore)); reflectedLight.indirectDiffuse *= zao * 1.3; reflectedLight.indirectSpecular *= zao * zao; }`);
  };
  mat.customProgramCacheKey = () => 'zombi|' + mat.defines.ZW;
  return mat;
}

/** Uniformes de corte por tipo: centro de cada corte y direccion hacia fuera. */
function cutUniforms(type) {
  const J = type.J, v = () => new THREE.Vector3(), cut = Array.from({ length: 9 }, v), nor = Array.from({ length: 9 }, v), pin = new Array(9).fill(0), pout = new Array(9).fill(0);
  const set = (g, a, b, i, o, t = 0) => { cut[g].copy(J[a]).lerp(J[b], t); nor[g].copy(J[b]).sub(J[a]).normalize(); pin[g] = B[i]; pout[g] = B[o]; };
  set(1, B.spine, B.chest, 'hips', 'spine', 0.1); set(2, B.neck, B.head, 'chest', 'neck', 0.15); set(3, B.uarmL, B.farmL, 'chest', 'uarmL', 0.12); set(4, B.uarmR, B.farmR, 'chest', 'uarmR', 0.12);
  set(5, B.thighL, B.shinL, 'hips', 'thighL', 0.16); set(6, B.thighR, B.shinR, 'hips', 'thighR', 0.16);
  cut[7].copy(J[B.accA]); cut[8].copy(J[B.accB]); pin[7] = pout[7] = B.accA; pin[8] = pout[8] = B.accB;
  return { uCut: { value: cut }, uCutN: { value: nor }, uIn: { value: pin }, uOut: { value: pout } };
}

export function createMaterials(type, U) {
  type.U = cutUniforms(type);
  const mk = (lod) => {
    const m = new THREE.MeshStandardMaterial({ map: lod ? null : type.map, normalMap: lod ? null : type.normalMap, roughness: 1, metalness: 0 });
    m.name = `zombi_${type.name}_${lod}`; m.defines = { ...m.defines, ZW: lod === 0 ? 4 : lod === 1 ? 2 : 1 }; m.defines[lod ? 'Z_VC' : 'Z_DETAIL'] = 1; if (DEF.neu) Object.assign(m.defines, { NEU_CAPA: 'vec2(0.80, 1.0)', NEU_GRA: '0.0' });
    return patch(m, type, U);
  };
  const depth = (lod) => {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.defines = { ...m.defines, ZW: lod === 0 ? 2 : 1 };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, type.U, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS).replace('#include <begin_vertex>', 'zSkin(position, vec3(0.0, 1.0, 0.0)); vec3 transformed = zPos;');
    };
    m.customProgramCacheKey = () => 'zombiSombra|' + m.defines.ZW; return m;
  };
  return { lit: [mk(0), mk(1), mk(2)], depth: [depth(0), depth(1), depth(2)] };
}
