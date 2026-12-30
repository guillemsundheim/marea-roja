// Materiales del mundo: MeshStandardMaterial con la superficie calculada en onBeforeCompile.
// Todos comparten los dos texture arrays de capas (ver textures.js) y las funciones de COMMON.
import * as THREE from 'three';
import { RELIEF } from './layout.js';
import { TILE } from './textures.js';
import { DEF } from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { NEU, neuGLSL } from '../../render/neu.js';
import { OMBRA, uniformsLlum } from '../../render/neu_llum.js';
import * as neu from '../../render/neu_terreny.js'; // suelo, calzada y hielo del mapa nevado: cadenas vacias en los demas

/** Metros hasta la boca mas cercana, a lo largo del tunel (uTun: su caja en planta). */
const boca = (p) => NEU || DEF.volta ? `(uTun.w - uTun.z > uTun.y - uTun.x ? min(${p}.z - uTun.z, uTun.w - ${p}.z) : min(${p}.x - uTun.x, uTun.y - ${p}.x))` : `min(${p}.x - uTun.x, uTun.y - ${p}.x)`;

const COMMON = /* glsl */`
uniform sampler2DArray tLayA; uniform sampler2DArray tLayB; uniform sampler2D tWear;
uniform vec4 uLamp[LAMPS]; uniform vec4 uTun; uniform vec3 uLampColor;
varying vec3 vWP; varying vec3 vWN;
const float TILE[12] = float[12](${TILE.map((t) => t.toFixed(2)).join(',')});
// c: albedo, h: altura 0..1, g: perturbacion de la normal en mundo, r: rugosidad, ao
struct Lay { vec3 c; float h; vec3 g; float r; float ao; };
float h11(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
vec2 h12(float n){ return fract(sin(vec2(n * 127.1 + 1.7, n * 311.7 + 4.1)) * 43758.5453); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float sat(float x){ return clamp(x, 0.0, 1.0); }
void tapLay(float id, vec2 uv, vec2 dx, vec2 dy, out vec4 a, out vec4 b){ a = textureGrad(tLayA, vec3(uv, id), dx, dy); b = textureGrad(tLayB, vec3(uv, id), dx, dy); }
vec2 slope(vec4 b){ vec2 n = b.xy * 2.0 - 1.0; return n / sqrt(max(0.08, 1.0 - dot(n, n))); }
// Mosaico sin repeticion visible: dos desplazamientos al azar elegidos por un ruido lento k, fundidos por altura.
void tapNR(float id, vec2 uv, vec2 dx, vec2 dy, float k, out vec4 a, out vec4 b){
  float i = floor(k), f = fract(k);
  if (f < 0.25) { tapLay(id, uv + h12(i), dx, dy, a, b); return; }
  if (f > 0.75) { tapLay(id, uv + h12(i + 1.0), dx, dy, a, b); return; }
  vec4 a2, b2; tapLay(id, uv + h12(i), dx, dy, a, b); tapLay(id, uv + h12(i + 1.0), dx, dy, a2, b2);
  float w = smoothstep(0.42, 0.58, f + (a2.a - a.a) * 0.22); a = mix(a, a2, w); b = mix(b, b2, w);
}
Lay layXZ(float id, vec2 p, vec2 gx, vec2 gy, float k){
  float t = 1.0 / TILE[int(id)]; vec4 a, b; tapNR(id, p * t, gx * t, gy * t, k, a, b); vec2 s = slope(b);
  return Lay(a.rgb, a.a, vec3(s.x, 0.0, s.y), b.z, b.w);
}
// Proyeccion triplanar: las verticales usan la altura del mundo, asi los estratos son continuos entre rocas.
Lay layTri(float id, vec3 p, vec3 gx, vec3 gy, vec3 N, float scale, float k){
  vec3 w = pow(abs(N), vec3(5.0)); w /= w.x + w.y + w.z; float t = scale / TILE[int(id)]; Lay o = Lay(vec3(0.0), 0.0, vec3(0.0), 0.0, 0.0); vec4 a, b; vec2 s; float W = 0.0;
  if (w.x > 0.04) { tapNR(id, p.zy * t, gx.zy * t, gy.zy * t, k, a, b); s = slope(b); o.c += a.rgb*w.x; o.h += a.a*w.x; o.g += vec3(0.0, s.y, s.x)*w.x; o.r += b.z*w.x; o.ao += b.w*w.x; W += w.x; }
  if (w.z > 0.04) { tapNR(id, p.xy * t, gx.xy * t, gy.xy * t, k, a, b); s = slope(b); o.c += a.rgb*w.z; o.h += a.a*w.z; o.g += vec3(s.x, s.y, 0.0)*w.z; o.r += b.z*w.z; o.ao += b.w*w.z; W += w.z; }
  if (w.y > 0.04) { tapNR(id, p.xz * t, gx.xz * t, gy.xz * t, k, a, b); s = slope(b); o.c += a.rgb*w.y; o.h += a.a*w.y; o.g += vec3(s.x, 0.0, s.y)*w.y; o.r += b.z*w.y; o.ao += b.w*w.y; W += w.y; }
  W = 1.0 / W; o.c *= W; o.h *= W; o.g *= W; o.r *= W; o.ao *= W; return o;
}
// Mezcla por altura: b asoma primero por los huecos (o crestas) de a.
void put(inout Lay a, Lay b, float w){
  float ha = a.h * 0.7 + (1.0 - w), hb = b.h * 0.7 + w, m = max(ha, hb) - 0.22, wa = max(ha - m, 0.0), wb = max(hb - m, 0.0), t = wb / (wa + wb) * smoothstep(0.0, 0.08, w);
  if (w > 0.97) t = max(t, (w - 0.97) / 0.03);
  a.c = mix(a.c, b.c, t); a.h = mix(a.h, b.h, t); a.g = mix(a.g, b.g, t); a.r = mix(a.r, b.r, t); a.ao = mix(a.ao, b.ao, t);
}
// Lamparas de sodio del tunel (irradiancia analitica: sin luces reales de three).
vec3 lampLight(vec3 p, vec3 N, vec3 V, float rough, out vec3 spec){
  spec = vec3(0.0); if (p.x < uTun.x || p.x > uTun.y || p.z < uTun.z || p.z > uTun.w) return vec3(0.0);
  vec3 E = vec3(0.0); float a2 = max(rough, 0.12); a2 *= a2; a2 *= a2;
  for (int i = 0; i < LAMPS; i++) {
    vec3 l = uLamp[i].xyz - p; float d2 = dot(l, l); if (d2 > 900.0) continue; float d = sqrt(d2); l /= d;
    float at = smoothstep(0.02, 0.70, l.y) / (d2 + 1.5), nl = sat(dot(N, l) * 0.86 + 0.14);
    E += at * nl + 0.0022 / (1.0 + d2 * 0.02); vec3 h = normalize(l + V); float nh = sat(dot(N, h)), q = nh*nh*(a2 - 1.0) + 1.0; spec += at * nl * a2 / (q*q) * 0.012;
  }
#if defined(CONGLO)${NEU ? ' || 1' : ''}
  { float b = smoothstep(0.0, 7.0, ${boca('p')}); E *= b; spec *= b; } // en las bocas de roca se veia el canto de la caja
#endif
  spec *= uLampColor; return E * uLampColor;
}
vec3 C_; float R_, AO_, M_, SUN_; vec3 N_, E_;
${neu.COMU}#ifdef CONGLO
// Conglomerado de Montserrat: gris claro algo rosado, bancos separados por grietas horizontales, chorretones oscuros de agua,
// caras frescas anaranjadas y cantos rodados de cerca. hueco: 0..1, surcos entre dedos (los trae la malla de las agujas).
void congloW_(inout Lay r, vec3 wp, vec3 N, float D, float n2, float n3, float hueco, float w){
  float lum = dot(r.c, vec3(0.34, 0.48, 0.18)) / 0.275, steep = smoothstep(0.70, 0.42, N.y) * smoothstep(-0.95, -0.55, N.y); // en un techo, la grieta de un banco se abria en una mancha de metros
  r.g *= 0.36; r.ao = mix(1.0, r.ao, 0.40); float big = vn(vec2(w * 0.012 + 17.0, wp.y * 0.009)), mid = vn(vec2(w * 0.060, wp.y * 0.034) + 5.0), fine = vn(vec2(w * 0.35, wp.y * 0.22));
  vec3 c = mix(vec3(0.215, 0.203, 0.190), vec3(0.345, 0.286, 0.238), smoothstep(0.15, 0.85, 0.20 + 0.45 * big + 0.60 * (mid - 0.4))); c = mix(c, vec3(0.400, 0.250, 0.165), 0.60 * smoothstep(0.64, 0.84, vn(vec2(w * 0.030, wp.y * 0.042) + 51.0)) * steep);
  c *= mix(1.0, clamp(lum, 0.6, 1.5), 0.26) * (0.90 + 0.20 * fine);
  float drip = smoothstep(0.50, 0.78, vn(vec2(w * 0.23, wp.y * 0.014) + 9.0) * 0.60 + vn(vec2(w * 0.85, wp.y * 0.045)) * 0.40); c = mix(c, c * vec3(0.46, 0.47, 0.50), drip * steep * 0.85);
  // bancos: grieta principal cada ~9 m y otra fina cada ~3, casi horizontales
  float wob = 0.9 * vn(vec2(w * 0.022, 3.0)) + 0.20 * vn(vec2(w * 0.15, 8.0)) + 0.025 * vn(vec2(w * 0.8, 2.0)), s1 = wp.y * 0.085 + wob, s2 = wp.y * 0.31 + 2.6 * vn(vec2(w * 0.022, 11.0)) + 0.16 * vn(vec2(w * 0.30, 21.0)), f1 = fract(s1), f2 = fract(s2);
  float g1 = (0.35 + 0.65 * h21(vec2(floor(s1), 4.0))) * smoothstep(0.30, 0.62, vn(vec2(w * 0.045, floor(s1) * 7.3))), g2 = smoothstep(0.40, 0.72, vn(vec2(w * 0.08, floor(s2) * 5.1 + 40.0))) * smoothstep(420.0, 120.0, D);
  float k1 = max(smoothstep(0.045, 0.0, f1), 0.45 * smoothstep(0.30, 0.0, f1)) * g1, k2 = max(smoothstep(0.10, 0.0, f2), 0.4 * smoothstep(0.45, 0.0, f2)) * g2; c *= 1.0 + steep * (0.10 * smoothstep(0.55, 1.0, f1) * g1 + 0.06 * (h21(vec2(floor(s1), 9.0)) - 0.5) * 2.0);
  float flut = smoothstep(0.62, 0.80, vn(vec2(w * 0.115, wp.y * 0.006) + 23.0)) * steep; c *= 1.0 - 0.34 * flut; hueco = max(hueco, 0.55 * flut * vn(vec2(w * 0.2, wp.y * 0.05) + 3.0)); // canales verticales
  float crk = max(k1, 0.55 * k2) * steep; c *= 1.0 - 0.50 * crk; r.ao *= 1.0 - 0.40 * crk; r.g.y -= 0.5 * crk;
  float nearK = 1.0 - smoothstep(16.0, 55.0, D);
  if (nearK > 0.0) for (int j = 0; j < 2; j++) { vec2 q = vec2(w, abs(N.y) > 0.75 ? (abs(N.x) > abs(N.z) ? wp.x : wp.z) : wp.y) * (j == 0 ? 2.3 : 6.1) + float(j) * 37.0, i = floor(q), f = fract(q) - 0.5, o = (vec2(h21(i + 3.7), h21(i + 9.1)) - 0.5) * 0.42; float a = h21(i), d = length(f - o) / (0.20 + 0.20 * a), pb = smoothstep(1.0, 0.70, d) * step(0.42, a), h = h21(i + 5.5);
    c = mix(c, c * mix(vec3(0.60, 0.61, 0.66), vec3(1.40, 1.30, 1.16), h) * (h > 0.86 ? vec3(1.08, 0.80, 0.68) : vec3(1.0)), pb * 0.62 * nearK); r.g += vec3(0.0, 1.0, 0.0) * (f.y - o.y) * pb * nearK * 0.5; r.ao *= 1.0 - 0.22 * nearK * smoothstep(1.35, 1.0, d) * smoothstep(0.8, 1.0, d) * step(0.42, a); }
  // matorral en repisas, surcos y cabezas
  float tuft = vn(wp.xz * 0.55 + wp.y * 0.4) * 0.55 + n2 * 0.45, veg = max(smoothstep(0.50, 0.74, N.y + (tuft - 0.5) * 0.55), smoothstep(0.42, 0.75, hueco + (tuft - 0.5) * 0.9)) ;
  c = mix(c, mix(vec3(0.030, 0.040, 0.014), vec3(0.092, 0.098, 0.036), tuft), veg * 0.93); r.ao *= 1.0 - 0.35 * veg; r.r = mix(r.r, 0.95, 0.5); r.g *= 1.0 - 0.5 * veg; r.c = c;
}
// El dibujo corre por x o por z segun a donde mire la cara. Donde se cruzan, las dos y fundidas: con un corte seco salia una raya
// vertical en cada aguja y manchas recortadas en el techo del tunel.
void conglo_(inout Lay r, vec3 wp, vec3 N, float D, float n2, float n3, float hueco){
  float k = smoothstep(-BANDA, BANDA, abs(N.x) - abs(N.z)); Lay q = r;
  if (k < 1.0) congloW_(r, wp, N, D, n2, n3, hueco, wp.x);
  if (k > 0.0) { congloW_(q, wp, N, D, n2, n3, hueco, wp.z); if (k < 1.0) { r.c = mix(r.c, q.c, k); r.g = mix(r.g, q.g, k); r.ao = mix(r.ao, q.ao, k); r.r = mix(r.r, q.r, k); } else r = q; }
}
// Suelo de bosque: tierra gris con guijarro cerca de la carretera, hojarasca parda y musgo; de lejos, copas de encina.
void bosque_(inout Lay o, vec2 p, float camino, float D, float n1, float n2, float n3, float n4){
  float lum = clamp(dot(o.c, vec3(0.34, 0.48, 0.18)) / 0.22, 0.45, 1.7); vec3 tierra = mix(vec3(0.215, 0.182, 0.145), vec3(0.275, 0.232, 0.185), n3), hoja = mix(vec3(0.098, 0.074, 0.044), vec3(0.150, 0.110, 0.062), n1 * 0.6 + n2 * 0.4), verde = mix(vec3(0.048, 0.060, 0.020), vec3(0.092, 0.104, 0.034), n2);
  vec3 c = mix(hoja, verde, smoothstep(0.38, 0.66, vn(p * 0.23 + 4.0) * 0.55 + n1 * 0.25 + n3 * 0.25)); c = mix(c, tierra, smoothstep(0.35, 0.75, camino + (n2 - 0.5) * 0.5)); o.c = c * lum;
}
#endif
`;

const VERT_PARS = /* glsl */`
varying vec3 vWP; varying vec3 vWN;
`;
const VERT = /* glsl */`
#include <begin_vertex>
vec4 wp4_ = vec4(transformed, 1.0); vec3 wn_ = objectNormal;
#ifdef USE_INSTANCING
  wp4_ = instanceMatrix * wp4_; mat3 im_ = mat3(instanceMatrix); wn_ /= vec3(dot(im_[0], im_[0]), dot(im_[1], im_[1]), dot(im_[2], im_[2])); wn_ = im_ * wn_;
#endif
vWP = (modelMatrix * wp4_).xyz; vWN = normalize(mat3(modelMatrix) * wn_);
`;

/** surface: GLSL que rellena C_, R_, AO_, M_, N_ (normal en mundo) y E_ (emision). */
function build(shared, name, { pars = '', vpars = '', vert = '', surface, side, extra = {} }) {
  const m = new THREE.MeshStandardMaterial({ side: side ?? THREE.FrontSide, ...extra }); m.name = 'terrain.' + name;
  m.defines = { ...m.defines, LAMPS: shared.uLamp.value.length }; if (DEF.roca === 'conglomerado') { m.defines.CONGLO = 1; m.defines.BANDA = MOVIL ? '0.07' : '0.15'; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared); delete s.uniforms.sol;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS + vpars).replace('#include <begin_vertex>', VERT + vert);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', () => '#include <common>\n' + (NEU ? neuGLSL(shared.sol) : '') + COMMON + pars + '\nvoid surface_(){\n' + surface + '\n}\n' + OMBRA)
      .replace('#include <map_fragment>', 'M_ = 0.0; E_ = vec3(0.0); AO_ = 1.0; surface_(); ' + (NEU ? 'ombra_(); ' : '') + 'diffuseColor.rgb = max(C_, vec3(0.004));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(R_, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = M_;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mat3(viewMatrix) * N_);')
      .replace('#include <aomap_fragment>', /* glsl */`
        float ambientOcclusion = AO_;
        reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion(ambientOcclusion, material.diffuseContribution);
        float dotNV_ = saturate(dot(geometryNormal, geometryViewDir));
        reflectedLight.indirectSpecular *= computeMultiBounceOcclusion(computeSpecularOcclusion(dotNV_, ambientOcclusion, material.roughness), material.specularColorBlended);
        vec3 ls_; vec3 le_ = lampLight(vWP, N_, normalize(cameraPosition - vWP), material.roughness, ls_);
        reflectedLight.indirectDiffuse += le_ * material.diffuseContribution * RECIPROCAL_PI * mix(1.0, AO_, 0.7); reflectedLight.indirectSpecular += ls_;
        totalEmissiveRadiance += E_;${neu.LLUM}
        #ifdef RELIEF
          reflectedLight.directDiffuse *= SUN_; reflectedLight.directSpecular *= SUN_; // sombra de otras laderas, mas alla de las cascadas
        #endif
        #ifdef INDOOR
          // el sol solo entra unos metros por las bocas
          { float in_ = smoothstep(26.0, 32.0, ${boca('vWP')})${NEU ? ' * step(uTun.x, vWP.x) * step(vWP.x, uTun.y)' : ''} * step(uTun.z, vWP.z) * step(vWP.z, uTun.w); reflectedLight.directDiffuse *= 1.0 - in_; reflectedLight.directSpecular *= 1.0 - in_; }
        #endif`);
  };
  m.customProgramCacheKey = () => 'terrain-' + name;
  return m;
}

// ------------------------------------------------------------------ terreno
/** Jardines regados (DEF.gespa = [x0, x1]: cesped hasta x0, monte seco desde x1). */
const GESPA = DEF.gespa ? ` { float q = 1.0 - smoothstep(${DEF.gespa[0].toFixed(1)}, ${DEF.gespa[1].toFixed(1)}, p.x), v = dot(g.c, vec3(0.3, 0.6, 0.1)); g.c = mix(g.c, v * mix(vec3(0.66, 1.00, 0.34), vec3(1.02, 1.10, 0.50), smoothstep(0.35, 0.75, n3 * 0.6 + n4 * 0.4)), q * 0.68); }` : '';
/** Suelo de ciudad (DEF.llosat = [[x, z, rx, rz], ...], elipses): donde no hay cesped, la tierra pasa a losas gastadas; las juntas se apagan de lejos. */
const LLOSAT = DEF.llosat ? ` { float q = 0.0, w = (n3 - 0.5) * 0.10; ${DEF.llosat.map((e) => `q = max(q, 1.0 - smoothstep(0.86, 1.0, length((p - vec2(${e[0].toFixed(1)}, ${e[1].toFixed(1)})) / vec2(${e[2].toFixed(1)}, ${e[3].toFixed(1)})) + w)); `).join('')}q *= (1.0 - smoothstep(0.10, 0.35, grass)) * (1.0 - side_);
      if (q > 0.01) { vec2 u = vec2(p.x * 0.866 - p.y * 0.5, p.x * 0.5 + p.y * 0.866) * vec2(0.95, 1.45); u.x += 0.5 * mod(floor(u.y), 2.0) + 0.3 * vn(floor(u.yy) * 3.1); vec2 f = abs(fract(u) - 0.5); float t = vn(floor(u) * 7.3 + 0.5), v = dot(l.c, vec3(0.3, 0.6, 0.1)), jn = smoothstep(0.44, 0.49, max(f.x, f.y * 0.98)) * (1.0 - smoothstep(25.0, 110.0, D));
        l.c = mix(l.c, v * vec3(0.94, 0.86, 0.74) * mix(0.72 + 0.42 * t, 0.92, smoothstep(40.0, 160.0, D)) * (1.0 - 0.45 * jn), q * 0.92); l.g *= 1.0 - 0.6 * q; } }` : '';
const GROUND = /* glsl */`
  vec3 wp = vWP, N = normalize(vWN), g3x = dFdx(wp), g3y = dFdy(wp); vec2 p = wp.xz, gx = g3x.xz, gy = g3y.xz; float D = distance(wp, cameraPosition);
  float n1 = vn(p * 1.7), n2 = vn(p * 0.31 + 7.0), n3 = vn(p * 0.061 + 31.0), n4 = vn(p * 0.013 + 11.0), k = vn(p * 0.17 + 3.0) * 6.0 + n3 * 3.0;
  float nz = n1 * 0.25 + n2 * 0.4 + n3 * 0.35;
#ifdef ROCKS
  float beach = 0.0, grass = 0.0, rocky = 1.0, side_ = 0.0, wr = 1.0, mtn = 0.0;
#else
  float beach = vM.x, grass = vM.y, rocky = vM.z, side_ = sat(vM.w * 2.0 - 1.0), mtn = sat(1.0 - vM.w * 2.0);
  // --- sierra: normal, torrentes, concavidad y sol del relieve erosionado (rejilla de 8 m)
  SUN_ = 1.0; vec4 rel = vec4(0.5, 0.5, 0.0, 0.5); float Mt = mtn * smoothstep(100.0, 240.0, D); // Mt: aspecto de ladera lejana
  if (mtn > 0.0) { vec2 ru = (p + REL.x) * REL.yz + RELO, dx_ = gx * REL.yz, dy_ = gy * REL.yz; rel = textureGrad(tRel, vec3(ru, 0.0), dx_, dy_); vec2 rn = (rel.xy * 255.0 - 128.0) / 127.0 * (1.0 + 0.30 * smoothstep(250.0, 700.0, D)); rn *= min(1.0, 0.95 / max(length(rn), 0.001));
    float far0 = mtn * smoothstep(90.0, 260.0, D); N = normalize(mix(N, vec3(rn.x, sqrt(max(0.02, 1.0 - dot(rn, rn))), rn.y), far0)); SUN_ = mix(1.0, textureGrad(tRel, vec3(ru, 1.0), dx_, dy_).r, mtn * smoothstep(110.0, 250.0, D)); }
  float wr = smoothstep(0.83, 0.70, N.y + (nz - 0.5) * 0.16) * (1.0 - beach * 0.9); wr = max(wr, smoothstep(0.93, 0.80, N.y + (nz - 0.5) * 0.12) * rocky);
#endif
  Lay o = Lay(vec3(0.5), 0.0, vec3(0.0), 0.9, 1.0); bool first = true; float cov = 0.0;
  // --- arena: rizada por el viento o pisoteada
  float ws = beach * (1.0 - wr);
#ifndef ROCKS
  if (ws > 0.01) {
    float tr = smoothstep(0.40, 0.60, n3 * 0.65 + n2 * 0.35 + 0.12 * smoothstep(20.0, 45.0, vC));
    if (tr < 0.99) { o = layXZ(0.0, p + 0.5 * vec2(n2, n3 * 6.0), gx, gy, k); o.g *= 1.0 + 0.6 * n2; }
    if (tr > 0.01) { Lay b = layXZ(1.0, p, gx, gy, k + 11.0); if (tr >= 0.99) o = b; else put(o, b, tr); }
    // rodadas: tres pares que recorren la playa
    if (D < 90.0 && vC > 3.0 && vC < 62.0) {
      vec3 rh = vec3(0.0); float rd = 0.0, e = 0.02;
      for (int j = 0; j < 3; j++) {
        float f = float(j), dn = 0.0; vec3 q3 = vec3(0.0);
        for (int q = 0; q < 3; q++) {
          vec2 u = vec2(p.x + (q == 1 ? e : 0.0), vC - (q == 2 ? e : 0.0));
          float c0 = 14.0 + f * 11.0 + sin(u.x * (0.019 + f * 0.006) + f * 2.0) * (3.5 + f) + sin(u.x * 0.047 + f * 4.0) * 1.3, a = abs(abs(u.y - c0) - 0.80) / 0.15;
          float in_ = smoothstep(1.0, 0.75, a), rim = exp(-(a - 1.3) * (a - 1.3) * 14.0);
          float tread = smoothstep(0.25, 0.6, abs(fract(u.x * 7.0 + a * 0.35 * sign(u.y - c0)) - 0.5) * 2.0);
          q3[q] = -in_ * (0.020 + 0.010 * tread) + rim * 0.012; if (q == 0) dn = in_ * (0.6 + 0.4 * tread);
        }
        float vis = smoothstep(0.32, 0.55, vn(vec2(p.x * 0.03 + f * 9.0, f * 3.0)));
        rh += q3 * vis; rd = max(rd, dn * vis);
      }
      o.g = mix(o.g, o.g * 0.35, rd); o.g += vec3(-(rh.y - rh.x) / e, 0.0, -(rh.z - rh.x) / e); o.c *= 1.0 - 0.20 * rd;
    }
    first = false; cov = ws;
  }
#endif
  float land = 1.0 - ws;
#ifdef ROCKS
  const float Mt = 0.0;
#endif
  if (land > 0.01 && wr < 0.99 && Mt < 0.99) {
    float wg = grass * (1.0 - side_) * smoothstep(0.70, 0.88, N.y), rel = 1.0 - ws;
    Lay l; bool has = false;
    if (wg < 0.98) { l = layXZ(3.0, p, gx, gy, k); has = true; }
    if (D > 18.0) { Lay l2 = layXZ(3.0, p * 0.31, gx * 0.31, gy * 0.31, n3 * 5.0); float q = smoothstep(18.0, 70.0, D) * 0.7; if (has) { l.c = mix(l.c, l2.c, q); l.g = mix(l.g, l2.g, q); l.h = mix(l.h, l2.h, q); } }
    if (wg > 0.02) { Lay g = layXZ(2.0, p, gx, gy, k + 5.0);
      if (D > 14.0) { float q = smoothstep(14.0, 55.0, D); Lay g2 = layXZ(2.0, p * 0.23, gx * 0.23, gy * 0.23, n3 * 7.0); g.c = mix(g.c, mix(g2.c, vec3(0.29, 0.22, 0.12), 0.35), q * 0.8); g.g = mix(g.g, g2.g, q * 0.7); g.ao = mix(g.ao, 0.85, q); }
      g.c *= mix(vec3(0.80, 0.74, 0.66), vec3(1.06, 0.88, 0.80), n3 * 0.6 + n4 * 0.4);${GESPA} if (has) put(l, g, wg); else l = g; }${LLOSAT}
#if defined(CONGLO) && !defined(ROCKS)
    bosque_(l, p, side_, D, n1, n2, n3, n4);
#endif
    if (first) o = l; else put(o, l, rel); first = false;
  }
  if (wr > 0.01 && Mt < 0.99) {
    Lay r = layTri(4.0, wp, g3x, g3y, N, 1.0, k * 0.35), R = layTri(4.0, wp + 13.0, g3x, g3y, N, 0.137, vn(wp.xz * 0.02 + wp.y * 0.017) * 5.0);
    float fr = smoothstep(50.0, 210.0, D); r.c = mix(r.c, vec3(0.40, 0.285, 0.19), fr * 0.85); r.h = mix(r.h, 0.5, fr); r.ao = mix(r.ao, 0.85, fr);
    r.c = mix(r.c, r.c * R.c / vec3(0.38, 0.27, 0.18), 0.50); r.g = r.g * 0.9 * (1.0 - fr) + R.g * (0.62 - 0.12 * fr); r.ao *= mix(1.0, R.ao, 0.6); r.h = mix(r.h, R.h, 0.3);
#ifdef CONGLO
#ifdef ROCKS
    conglo_(r, wp, N, D, n2, n3, vHueco);
#else
    conglo_(r, wp, N, D, n2, n3, 0.0);
#endif
#endif
    if (first) o = r; else put(o, r, wr);
  }
  // --- variacion macro y repeticion rota a distancia
  float scr = 0.0;
#ifndef ROCKS
  { // matorral mediterraneo visto de lejos: da escala a las laderas
    float far_ = smoothstep(30.0, 90.0, D) * (1.0 - beach) * (1.0 - side_) * smoothstep(0.55, 0.78, N.y) * smoothstep(1.2, 3.5, wp.y);
    if (far_ > 0.01 && Mt < 0.99) { float dn = smoothstep(0.30, 0.75, vn(p * 0.021 + 60.0) * 0.6 + n3 * 0.4 + 0.12 * grass), b1 = vn(p * 0.62 + 3.0) * 0.44 + vn(p * 1.55) * 0.30 + vn(p * 3.7) * 0.14 + vn(p * 0.13 + 8.0) * 0.22; scr = smoothstep(0.69 - 0.22 * dn, 0.79 - 0.18 * dn, b1) * far_;
${DEF.ciutat ? `      scr *= smoothstep(0.25, 0.6, grass)${DEF.gespa ? ` * (0.12 + 0.88 * smoothstep(${DEF.gespa[0].toFixed(1)}, ${DEF.gespa[1].toFixed(1)}, p.x))` : ''}; // entre las casas no crece monte\n` : ''}#ifdef CONGLO
      scr = smoothstep(0.50 - 0.20 * dn, 0.62 - 0.18 * dn, b1) * far_; // bosque casi cerrado
#endif
      o.c = mix(o.c, mix(vec3(0.050, 0.055, 0.020), vec3(0.095, 0.088, 0.034), n2) * (0.7 + 0.6 * n1), scr * 0.92); o.r = mix(o.r, 0.95, scr); o.ao *= 1.0 - 0.35 * scr; }
    o.c = mix(o.c, o.c * vec3(0.80, 0.80, 0.70), (1.0 - beach) * (1.0 - wr) * smoothstep(20.0, 120.0, D) * 0.8);
  }
  if (Mt > 0.01) { Lay q = sierra_(wp, g3x, g3y, N, rel, n2, n3, n4, D); o.c = mix(o.c, q.c, Mt); o.g = mix(o.g, q.g, Mt); o.r = mix(o.r, q.r, Mt); o.ao = mix(o.ao, q.ao, Mt); }
#endif
  float ml = dot(textureGrad(tLayA, vec3(p * 0.021, 3.0), gx * 0.021, gy * 0.021).rgb, vec3(0.333)) / 0.21;
  o.c *= mix(1.0, clamp(ml, 0.6, 1.5), 0.35 * (1.0 - 0.6 * beach) * (1.0 - Mt)); o.c *= 0.86 + 0.28 * n3; o.c *= mix(vec3(0.95, 0.99, 1.05), vec3(1.05, 1.0, 0.94), n4);
  // --- humedad: cota del agua, con lengua irregular
  float wl = wp.y + (n3 - 0.5) * 0.35 + (n2 - 0.5) * 0.10, wet = 1.0 - smoothstep(0.42, 0.95, wl), shine = 1.0 - smoothstep(0.10, 0.55, wl);
#ifndef ROCKS
  // linea de marea: algas y restos
  float ln = smoothstep(0.16, 0.0, abs(wp.y - 0.98 - (n3 - 0.5) * 0.35 - (n2 - 0.5) * 0.12)) * beach, sw = smoothstep(0.62, 0.74, vn(p * vec2(5.0, 11.0)) * 0.6 + n1 * 0.5) * ln * smoothstep(0.35, 0.6, vn(p * 0.4 + 5.0));
  o.c = mix(o.c, vec3(0.055, 0.040, 0.022) * (0.6 + n1), sw * 0.9);
#endif
  float lum = dot(o.c, vec3(0.3, 0.5, 0.2)); o.c = mix(o.c, mix(vec3(lum), o.c, 1.25) * 0.42, wet);
  o.r = mix(o.r, 0.55, wet); o.r = mix(o.r, 0.13, shine * (1.0 - wr * 0.6)); o.g *= 1.0 - 0.80 * shine * (1.0 - wr); o.ao = mix(o.ao, 1.0, shine * 0.7);
  // algas en la roca batida por el mar
  float alg = wr * smoothstep(1.3, 0.2, wp.y + (nz - 0.5) * 1.6); o.c = mix(o.c, vec3(0.045, 0.055, 0.022), alg * 0.75);
  o.g -= N * dot(o.g, N); N_ = normalize(N + o.g); C_ = o.c; R_ = o.r; AO_ = o.ao;
`;

// Ladera vista de lejos: estratos (la misma formula que erosiono el relieve), derrubios al pie y matorral que sigue
// los torrentes. Cada octava de ruido se apaga cuando ya no cabe en un pixel.
const SIERRA = /* glsl */`
uniform sampler2DArray tRel;
float bush_(vec2 p, float fp){ return 0.5 + (vn(p * 0.055 + 9.0) - 0.5) * 0.50 + (vn(p * 0.17 + 3.0) - 0.5) * 0.46 * smoothstep(5.0, 2.0, fp) + (vn(p * 0.46) - 0.5) * 0.40 * smoothstep(1.8, 0.7, fp); }
Lay sierra_(vec3 wp, vec3 g3x, vec3 g3y, vec3 N, vec4 rel, float n2, float n3, float n4, float D){
  vec2 p = wp.xz; float fp = min(length(g3x), length(g3y)) + 0.35 * max(length(g3x), length(g3y)), flow = rel.b, cav = rel.a, m1 = vn(p * 0.0047 + 5.0), m2 = vn(p * 0.019 + 23.0);
  float st = wp.y + 0.06 * p.x + 0.05 * p.y + 20.0 * sin(p.x / 310.0 + 1.0) + 24.0 * sin(p.y / 270.0 + p.x / 800.0), v = 0.5 + 0.35 * sin(st * 0.10134) + 0.3 * sin(st * 0.26654 + 1.3), hard = smoothstep(0.45, 0.80, v);
  float brk = vn(p * 0.034 + 41.0); hard = sat(hard * (0.35 + 1.1 * brk) + 0.25 * (m1 - 0.5));
  float cliff = smoothstep(0.835, 0.665, N.y + (m2 - 0.5) * 0.12 + (brk - 0.5) * 0.10 - 0.05 * hard + 0.10 * flow);
  // roca: caliza clara en los bancos duros, marga ocre entre ellos, con el fino de las capas
  Lay R = layTri(4.0, wp + 13.0, g3x, g3y, N, 0.17, vn(p * 0.02 + wp.y * 0.017) * 5.0);
  if (cliff > 0.05 && fp < 1.4) { Lay r1 = layTri(4.0, wp, g3x, g3y, N, 0.52, m2 * 4.0); float q = 0.55 * smoothstep(1.4, 0.4, fp); R.c = mix(R.c, r1.c * 1.05, q); R.g += r1.g * q; R.ao *= mix(1.0, r1.ao, q); }
  float bd = (vn(vec2(st * 0.27, dot(p, vec2(0.011, 0.007)))) - 0.5) * smoothstep(3.0, 1.0, fp) + (vn(vec2(st * 0.75, dot(p, vec2(0.02, -0.013)))) - 0.5) * smoothstep(1.1, 0.4, fp);
  vec3 rk = mix(vec3(0.335, 0.232, 0.150), vec3(0.42, 0.325, 0.228), hard) * (0.80 + 0.40 * m1) * (1.0 + 0.42 * bd * cliff); rk *= mix(vec3(1.0), R.c / vec3(0.40, 0.285, 0.19), 0.75);
#ifdef CONGLO
  { Lay q = R; q.c = vec3(0.275); conglo_(q, wp, vec3(N.x, 0.2, N.z), D, n2, n3, 0.0); rk = q.c * (0.82 + 0.36 * hard) * mix(vec3(1.0), R.c / vec3(0.40, 0.285, 0.19), 0.35); }
#endif
  // derrubios y suelo
  vec3 so = mix(vec3(0.300, 0.215, 0.120), vec3(0.355, 0.270, 0.170), smoothstep(0.95, 0.80, N.y)) * (0.85 + 0.30 * m2); so = mix(so, vec3(0.30, 0.235, 0.115), 0.5 * smoothstep(0.4, 0.8, m1));
#ifdef CONGLO
  so = mix(vec3(0.115, 0.098, 0.060), vec3(0.190, 0.160, 0.115), m2);
#endif
  Lay o = Lay(mix(so, rk, cliff), 0.5, R.g * cliff * 1.15, 0.92, mix(1.0, R.ao, 0.8 * cliff));
  // matorral: denso en vaguadas, margas y rellanos; ralo en la roca y en las aristas
  float dn = 0.70 + 0.46 * smoothstep(0.05, 0.55, flow) + 0.9 * (0.5 - cav) + 0.80 * (m1 - 0.5) + 0.50 * (m2 - 0.5) - 0.46 * cliff - 0.10 * hard - 0.20 * smoothstep(160.0, 420.0, wp.y);
#ifdef CONGLO
  dn = dn * 0.6 + 0.62 * (1.0 - cliff);
#endif
  float th = 0.80 - 0.62 * sat(dn), b = bush_(p, fp), w = 0.055 + 0.02 * fp, scr = smoothstep(th - w, th + w, b), lit = bush_(p + vec2(1.9, 2.2), fp), sh = smoothstep(th - w, th + w, lit) * (1.0 - scr) * smoothstep(2.5, 1.0, fp);
  vec3 gc = mix(vec3(0.050, 0.056, 0.022), vec3(0.112, 0.106, 0.042), sat(0.45 + (b - lit) * 2.6 + (m2 - 0.5) * 0.7)); gc = mix(gc, vec3(0.040, 0.052, 0.022), 0.6 * flow);
  o.c *= 1.0 - 0.42 * sh; o.c = mix(o.c, gc, scr * 0.93); o.g *= 1.0 - scr; o.r = mix(o.r, 0.97, scr);
  o.ao *= mix(0.45, 1.0, smoothstep(0.15, 0.62, cav)) * (1.0 - 0.28 * scr) * (1.0 - 0.25 * flow); return o;
}
`;

// ------------------------------------------------------------------ calzada
const ROAD_PARS = /* glsl */`
varying vec4 vR; varying vec4 vQ; uniform vec4 uCross[CROSS]; uniform float uStart; uniform float uLen; uniform sampler2D tDecal; uniform vec4 uDecal[DECALS];
float band(float x, float w, float aa){ return smoothstep(w + aa, w - aa, abs(x)); }
`;
const ROAD = /* glsl */`
  // vR: s, lat, semiancho, arena;  vQ: curvatura, sin bordillo, pueblo, puente/tunel
  vec3 wp = vWP, N = normalize(vWN); float s = vR.x, lat = vR.y, hw = vR.z, al = abs(lat); vec2 p = vec2(lat, s), gx = dFdx(p), gy = dFdy(p); float D = distance(wp, cameraPosition), aa = max(0.004, 0.75 * max(length(vec2(gx.x, gy.x)), length(vec2(gx.y, gy.y)) * 0.35));
  float n1 = vn(p * 2.3), n2 = vn(p * vec2(0.55, 0.21) + 7.0), n3 = vn(p * vec2(0.16, 0.043) + 31.0), nf = vn(p * 9.0);
  // borde roto donde no hay bordillo
  if (vQ.y > 0.5 && al > hw + 0.42 + (n1 - 0.5) * 0.30 + (nf - 0.5) * 0.12 + (n2 - 0.5) * 0.25) discard;
  float k = vn(p * 0.19) * 6.0;
  vec4 a, b; { float t = 1.0 / TILE[5]; tapNR(5.0, p * t, gx * t, gy * t, k, a, b); } vec3 c = a.rgb; float h = a.a, r = b.z, ao = b.w; vec2 sl = slope(b);
  // envejecido: decolorado por el sol y mas claro en los bordes
  c = mix(c, vec3(dot(c, vec3(0.33))), 0.45) * vec3(1.42, 1.37, 1.30) * (0.88 + 0.22 * n3 + 0.05 * n2); c = mix(c, vec3(0.085, 0.083, 0.080), 0.25);
  vec4 w1 = texture(tWear, p.yx / 12.0), w2 = texture(tWear, vec2(p.y, -p.x) / 19.0 + 0.37);
  // la piel de cocodrilo de la textura forma corros: donde la media local es alta se deja solo un rastro
  w1.r *= 1.0 - 0.88 * smoothstep(0.045, 0.13, textureLod(tWear, p.yx / 12.0, 5.5).r); w2.r *= 1.0 - 0.88 * smoothstep(0.045, 0.13, textureLod(tWear, vec2(p.y, -p.x) / 19.0 + 0.37, 5.5).r); float wm = smoothstep(0.35, 0.6, vn(p * vec2(0.09, 0.027) + 3.0));
  float old = 1.0 - vQ.w * 0.75, crack = max(w1.r * (0.25 + 0.75 * wm), w2.r * (1.0 - 0.8 * wm)) * old, tar = max(w1.g * (1.0 - wm), w2.g * wm * 0.9) * old, oil = smoothstep(0.30, 0.85, max(w1.b * step(0.45, n3), w2.b * 0.8 * step(n3, 0.55)));
  // parches rectangulares: tono propio, junta y resalte
  float rough0 = r;
  for (int j = 0; j < 2; j++) {
    float cs = j == 0 ? 17.0 : 43.0, id = floor(s / cs) + float(j) * 91.0, q = h11(id); if (q > 0.55 * old) continue;
    vec2 sz = vec2(0.7 + 1.9 * h11(id + 3.1), 1.0 + (cs * 0.32) * h11(id + 5.7)), ce = vec2((h11(id + 9.0) - 0.5) * 2.0 * (hw - 1.4), (0.5 + (h11(id + 2.0) - 0.5) * 0.3) * cs);
    vec2 e = abs(vec2(lat, mod(s, cs)) - ce) - sz + (n1 - 0.5) * 0.05; float d = max(e.x, e.y), in_ = smoothstep(aa, -aa, d); float tone = mix(0.62, 1.12, h11(id + 8.0));
    c = mix(c, c * tone * vec3(0.97, 0.99, 1.03), in_); crack *= 1.0 - in_; tar = mix(tar, 0.0, in_); float jn = band(d, 0.022, aa) * 0.8; tar = max(tar, jn); r = mix(r, r * 1.05, in_);
  }
  // carriles pulidos por las ruedas y goma de frenadas
  float ln = hw * 0.5, wt = max(exp(-pow((al - ln - 0.85) / 0.36, 2.0)), exp(-pow((al - ln + 0.85) / 0.36, 2.0)));
  c *= 1.0 - 0.17 * wt * (0.5 + n3); r -= 0.13 * wt; sl *= 1.0 - 0.45 * wt; c *= 1.0 - 0.16 * exp(-pow((al - ln) / 0.45, 2.0)) * n2;
  float curve = smoothstep(0.003, 0.008, abs(vQ.x)), grid = smoothstep(-95.0, -60.0, s - uStart) * smoothstep(25.0, 4.0, s - uStart);
  { float bs = lat * 0.9 + sin(s * 0.045) * 0.9 + sin(s * 0.013) * 1.4, id = floor(bs * 2.6), f = fract(bs * 2.6), on = step(0.90 - 0.13 * max(curve, grid), h11(id + floor(s / 55.0) * 17.0));
    float seg = fract(s / 55.0), st = smoothstep(0.02, 0.10, seg) * smoothstep(0.2 + 0.7 * h11(id + 4.0), 0.1 + 0.4 * h11(id + 4.0), seg);
    float sk = on * st * smoothstep(0.08, 0.2, f) * smoothstep(0.75, 0.6, f) * (0.35 + 0.65 * nf); c *= 1.0 - 0.42 * sk; r = mix(r, 0.62, sk * 0.7); }
  // grietas, brea y aceite
  c *= 1.0 - 0.82 * smoothstep(0.04, 0.38, crack); sl += vec2(dFdx(crack), dFdy(crack)) * 0.0; ao *= 1.0 - 0.6 * crack; c = mix(c, vec3(0.022, 0.021, 0.022), tar * 0.88); r = mix(r, 0.42, tar * 0.8); sl *= 1.0 - 0.7 * tar;
  float oc = oil * (0.35 + 0.65 * exp(-pow((al - ln) / 0.8, 2.0))); c *= 1.0 - 0.42 * oc; r = mix(r, 0.36, oc * 0.75);
  // ---------- pintura
  float pt = 0.0; vec3 pc = vec3(0.70, 0.68, 0.62); float ds = s - uStart; ds -= uLen * floor(ds / uLen + 0.5); float zebra = 0.0;
  for (int j = 0; j < CROSS; j++) { float q = abs(s - uCross[j].x); if (q < 2.0 + aa) zebra = max(zebra, smoothstep(2.0 + aa, 2.0 - aa, q) * band(mod(lat + hw, 1.0) - 0.5, 0.25, aa) * step(al, hw - 0.3));
    pt = max(pt, band(s - uCross[j].x + 4.2, 0.2, aa) * step(al, hw - 0.4) * step(0.0, lat)); }
  float nearX = 1.0; for (int j = 0; j < CROSS; j++) nearX = min(nearX, smoothstep(3.8, 4.4, abs(s - uCross[j].x)));
  float noPaint = nearX * smoothstep(1.4, 1.5, abs(ds)), sol = step(0.0048, abs(vQ.x)) * (1.0 - vQ.z);
  float dash = smoothstep(-aa, aa, 1.9 - abs(mod(s, 9.0) - 4.5)); pt = max(pt, noPaint * mix(band(lat, 0.075, aa) * dash, max(band(lat - 0.14, 0.06, aa), band(lat + 0.14, 0.06, aa)), sol));
  pt = max(pt, noPaint * band(al - hw + 0.34, 0.075, aa) * (1.0 - vQ.z * 0.9)); pt = max(pt, zebra);
  // parrilla: corchete delante de cada puesto
  if (ds < 0.0 && ds > -80.0) for (int i = 0; i < 8; i++) { vec2 q = vec2(lat - ((i & 1) == 1 ? 3.2 : -3.2), ds + 10.0 + float(i) * 8.0 - 2.75); float br_ = max(band(q.y, 0.07, aa) * step(abs(q.x), 1.35), band(abs(q.x) - 1.28, 0.07, aa) * step(q.y, 0.0) * step(-1.4, q.y)); pt = max(pt, br_); }
  // meta a cuadros
  if (abs(ds) < 1.3) { vec2 q = vec2(lat, ds + 1.0) / 0.5; float in_ = step(abs(ds), 1.0) * step(al, hw - 0.1), ck = mod(floor(q.x) + floor(q.y), 2.0); pc = mix(pc, mix(vec3(0.030), pc, ck), in_); pt = max(pt, in_); }
  for (int j = 0; j < DECALS; j++) { vec4 q = uDecal[j]; vec2 sc = vec2(4.6, 11.0) * q.w, u = vec2(lat - q.y, s - q.x) / sc + 0.5; if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) pt = max(pt, textureGrad(tDecal, vec2((u.x + q.z) * 0.25, u.y), vec2(gx.x * 0.25, gx.y) / sc, vec2(gy.x * 0.25, gy.y) / sc).r); }
  float wearP = smoothstep(0.30, 0.62, n1 * 0.35 + nf * 0.22 + h * 0.30 + wt * 0.16 + n2 * 0.22 - 0.05 + crack * 0.6); pt *= 1.0 - wearP * mix(0.88, 0.45, step(abs(ds), 1.3)); pt *= 1.0 - tar * 0.6;
  c = mix(c, pc * (0.72 + 0.4 * n1) * (1.0 - 0.35 * oc), pt * 0.94); r = mix(r, 0.56, pt * 0.8); sl *= 1.0 - 0.45 * pt;
  vec3 R3 = normalize(cross(dFdx(wp) * gy.y - dFdy(wp) * gx.y, N)), T3; // base (lateral, avance) a partir de las derivadas
  { float dt = gx.x * gy.y - gx.y * gy.x; vec3 dl = (dFdx(wp) * gy.y - dFdy(wp) * gx.y) / dt, dv = (dFdy(wp) * gx.x - dFdx(wp) * gy.x) / dt; R3 = normalize(dl); T3 = normalize(dv); }
  vec3 g = R3 * sl.x + T3 * sl.y;
${neu.CALCADA}  // ---------- arena arrastrada por el viento
  float sd = vR.w; if (sd > 0.01) {
    float e = hw - al, lean = lat > 0.0 ? 1.0 : 0.65, st = vn(vec2(s * 0.35 + lat * 0.5, lat * 2.6)) * 0.5 + n1 * 0.2 + vn(vec2(s * 0.07, lat * 0.35)) * 0.6;
    float dr = smoothstep(0.62, 1.12, st * 0.62 + lean * 0.80 * exp(-max(e, 0.0) / 0.55) + 0.24 * exp(-max(e, 0.0) / 1.8) + (n3 - 0.5) * 0.55) * sd; dr *= 1.0 - 0.55 * wt * smoothstep(0.7, 1.5, e);
    vec2 q = wp.xz, qx = dFdx(q), qy = dFdy(q); if (dr > 0.01) { Lay sa = layXZ(0.0, q, qx, qy, k); float t = smoothstep(0.02, 0.30, dr * 1.35 - h * 0.55 * (1.0 - dr) - 0.12 * nf); c = mix(c, sa.c * 0.95, t); g = mix(g, sa.g * dr, t); r = mix(r, 0.95, t); ao = mix(ao, sa.ao, t); }
    c = mix(c, vec3(0.42, 0.31, 0.19), 0.13 * sd * (0.4 + n3));
  }
  // suciedad junto al bordillo / borde
  c = mix(c, c * vec3(0.72, 0.64, 0.54), smoothstep(0.7, 0.0, hw - al) * 0.6 * (0.5 + n2)); ao *= mix(1.0, 0.7, smoothstep(0.35, 0.0, hw - al) * (1.0 - vQ.y));
  N_ = normalize(N + g); C_ = c; R_ = r; AO_ = ao;
`;

// ------------------------------------------------------------------ obra (bordillos, aceras, muros, puente, tunel, metal)
const BUILT_PARS = /* glsl */`
varying vec2 vUV2; varying vec4 vL; varying vec3 vTint;
`;
const BUILT = /* glsl */`
  // vL: capa, efecto, cantidad de arena, brillo
  vec3 wp = vWP, N = normalize(vWN) * (gl_FrontFacing ? 1.0 : -1.0); float id = floor(vL.x + 0.5), fx = floor(vL.y + 0.5); vec2 p = vUV2, gx = dFdx(p), gy = dFdy(p); float t = 1.0 / TILE[int(id)];
  float D = distance(wp, cameraPosition), n1 = vn(p * 1.9 + id), n2 = vn(p * 0.33 + 5.0), n3 = vn(wp.xz * 0.07 + wp.y * 0.11);
  vec4 a, b; if (id == 6.0 || id >= 9.0) tapLay(id, p * t, gx * t, gy * t, a, b); else tapNR(id, p * t, gx * t, gy * t, vn(p * 0.21) * 5.0, a, b);
  vec3 c = a.rgb; float r = b.z, ao = b.w, h = a.a; vec2 sl = slope(b); M_ = id == 11.0 ? 0.85 * smoothstep(0.75, 0.5, r) : 0.0;
  if (fx == 1.0) { // piano rojiblanco
    float q = abs(fract(p.x * 0.5) - 0.5) * 2.0, e = max(0.01, fwidth(p.x)); vec3 pn = mix(vec3(0.56, 0.055, 0.035), vec3(0.72, 0.69, 0.62), smoothstep(0.5 - e, 0.5 + e, q)); float wr = smoothstep(0.62, 0.74, n1 * 0.42 + (1.0 - h) * 0.40 + vn(p * 9.0) * 0.30 + vn(p * 31.0) * 0.10);
    c = mix(pn * (0.72 + 0.35 * n1), c * 0.8, wr); c *= 1.0 - 0.45 * smoothstep(0.4, 0.75, vn(p * vec2(0.6, 5.0))) * n2; r = mix(0.6, r, wr); }
  if (fx == 2.0) { // piedra de bordillo: juntas cada metro
    float q = abs(fract(p.x) - 0.5), jn = smoothstep(0.488, 0.496, q); c *= 0.84 + 0.3 * h11(floor(p.x) + 3.0); c *= 1.0 - 0.65 * jn; ao *= 1.0 - 0.5 * jn; c *= 0.88 + 0.2 * n1; }
  if (fx == 3.0) { // revestimiento del tunel: zocalo pintado, juntas de dovelas y hollin
    float y = abs(p.y), j = smoothstep(0.485, 0.495, abs(fract(p.x / 6.0) - 0.5)); float dado = smoothstep(2.32, 2.28, y), str = band_(y - 2.42, 0.11);
    vec3 pn = mix(vec3(0.62, 0.55, 0.40), vec3(0.45, 0.06, 0.04), str); float wr = smoothstep(0.45, 0.8, n1 * 0.4 + n2 * 0.35 + (1.0 - h) * 0.35); c = mix(c, pn * (0.7 + 0.4 * n1), max(dado, str) * (1.0 - wr * 0.8)); r = mix(r, 0.42, max(dado, str) * 0.7);
    c *= mix(1.0, 0.36, smoothstep(2.6, 7.5, y) * (0.6 + 0.4 * n2)); c *= 1.0 - 0.5 * smoothstep(0.62, 0.8, vn(vec2(p.x * 1.1, y * 0.12))) * smoothstep(7.0, 3.0, y); c *= mix(1.0, 0.55, smoothstep(0.7, 0.0, y)); c *= 1.0 - 0.6 * j; }
  if (fx == 4.0) { E_ = vTint * vL.w; c = vec3(0.9); r = 0.4; }
  else c *= vTint;
  // hierbajos y mugre en el pie de los muros y la cara inferior
  float up = N.y;
  if (id == 9.0 || id == 8.0) { c *= mix(1.0, 0.80 + 0.35 * n3, 0.8); c *= mix(vec3(1.0), vec3(0.50, 0.45, 0.38), (1.0 - abs(up)) * smoothstep(0.52, 0.85, vn(vec2(p.x * 1.7, p.y * 0.16)) * 0.7 + n2 * 0.4) * 0.75); }
  vec3 g; { float dt = gx.x * gy.y - gx.y * gy.x; vec3 dx = dFdx(wp), dy = dFdy(wp), T = (dx * gy.y - dy * gx.y), B = (dy * gx.x - dx * gy.x); float inv = sign(dt); T = normalize(T) * inv; B = normalize(B) * inv; g = T * sl.x + B * sl.y; }
  float sd = vL.z * smoothstep(0.55, 0.85, up); if (sd > 0.01) {
    float st = vn(wp.xz * vec2(0.5, 0.9)) * 0.55 + vn(wp.xz * 0.13 + 9.0) * 0.55 + n1 * 0.15, dr = smoothstep(0.86 - sd * 0.72, 1.12 - sd * 0.5, st + (1.0 - h) * 0.18);
    if (dr > 0.01) { vec2 w = wp.xz, wx = dFdx(w), wy = dFdy(w); Lay sa;
      if (vL.z < 0.9) sa = layXZ(0.0, w, wx, wy, n2 * 5.0);
      else { // rampa: misma receta que la arena del terreno, para que la junta no se vea
        float m1 = vn(w * 1.7), m2 = vn(w * 0.31 + 7.0), m3 = vn(w * 0.061 + 31.0), m4 = vn(w * 0.013 + 11.0), k = vn(w * 0.17 + 3.0) * 6.0 + m3 * 3.0, tr = smoothstep(0.40, 0.60, m3 * 0.65 + m2 * 0.35 + 0.12);
        sa = layXZ(0.0, w + 0.5 * vec2(m2, m3 * 6.0), wx, wy, k); sa.g *= 1.0 + 0.6 * m2; if (tr > 0.01) { Lay s2 = layXZ(1.0, w, wx, wy, k + 11.0); put(sa, s2, tr); }
        float ml = dot(textureGrad(tLayA, vec3(w * 0.021, 3.0), wx * 0.021, wy * 0.021).rgb, vec3(0.333)) / 0.21; sa.c *= mix(1.0, clamp(ml, 0.6, 1.5), 0.14) * (0.86 + 0.28 * m3) * mix(vec3(0.95, 0.99, 1.05), vec3(1.05, 1.0, 0.94), m4); } float q = smoothstep(0.0, 0.5, dr * 1.3 - h * 0.45 * (1.0 - dr)); c = mix(c, sa.c, q); g = mix(g, sa.g * dr, q); r = mix(r, 0.95, q); ao = mix(ao, sa.ao, q); } }
${neu.OBRA}  // pie batido por el mar
  float wet = smoothstep(1.4, 0.3, wp.y + (n1 - 0.5) * 0.7); c = mix(c, c * vec3(0.36, 0.40, 0.30), wet); r = mix(r, 0.3, wet * 0.8);
  g -= N * dot(g, N); N_ = normalize(N + g); C_ = c; R_ = r; AO_ = ao;${DEF.ciutat ? '\n  if (fx == 5.0) { C_ = vec3(0.004); R_ = 1.0; AO_ = 0.0; E_ = vec3(0.022, 0.012, 0.003); } // hueco a oscuras: ni el cielo se refleja en el, y un hilo calido contra el azul de la bruma' : ''}
`;


export function createMaterials(tex, { lamps, tunnelBox, crosswalks, decals, startS, length, decalTexture, sol }) {
  const V4 = (a) => new THREE.Vector4(...a);
  const shared = { ...(NEU && { sol, tNeu: { value: neu.mapaNeu() }, ...uniformsLlum() }),
    ...tex.uniforms, uLamp: { value: lamps.map((l) => V4([...l, 0])) }, uTun: { value: V4(tunnelBox) }, uLampColor: { value: new THREE.Color(...(DEF.volta?.color ?? [1.0, 0.50, 0.17])).multiplyScalar(80) },
    uCross: { value: crosswalks.map((s) => V4([s, 0, 0, 0])) }, uStart: { value: startS }, uLen: { value: length }, tDecal: { value: decalTexture }, uDecal: { value: decals.map(V4) },
  };
  const ground = build(shared, 'ground', {
    pars: 'varying vec4 vM; varying float vC;\n' + (NEU ? neu.SERRA : SIERRA), vpars: 'attribute vec4 aMask; attribute float aCoast; varying vec4 vM; varying float vC;\n', vert: 'vM = aMask; vC = aCoast;', surface: NEU ? neu.SOL : GROUND,
    extra: { polygonOffset: true, polygonOffsetFactor: 0.5, polygonOffsetUnits: 2 },
  });
  { const { n, rows } = tex.relief, dx = (2 * RELIEF.half) / n; Object.assign(ground.defines, { RELIEF: 1, REL: `vec4(${RELIEF.half}.0, ${1 / (n * dx)}, ${1 / (rows * dx)}, 0.0)`, RELO: `vec2(${0.5 / n}, ${0.5 / rows})` }); }
  const rocks = build(shared, 'rocks', { pars: '#define ROCKS\nvarying float vHueco;\n', vpars: 'attribute float aHueco; varying float vHueco;\n', vert: 'vHueco = aHueco;\n', surface: NEU ? neu.SOL : GROUND });
  const road = build(shared, 'road', { pars: ROAD_PARS, vpars: 'attribute vec4 aR; attribute vec4 aQ; varying vec4 vR; varying vec4 vQ;\n', vert: 'vR = aR; vQ = aQ;', surface: ROAD });
  Object.assign(road.defines, { CROSS: crosswalks.length, DECALS: decals.length });
  const bp = { pars: BUILT_PARS + 'float band_(float x, float w){ float a = fwidth(x); return smoothstep(w + a, w - a, abs(x)); }\n', vpars: 'attribute vec2 aUv; attribute vec4 aL; attribute vec3 aTint; varying vec2 vUV2; varying vec4 vL; varying vec3 vTint;\n', vert: 'vUV2 = aUv; vL = aL; vTint = aTint;', surface: BUILT };
  const built = build(shared, 'built', bp); if (!DEF.volta?.sol) road.defines.INDOOR = built.defines.INDOOR = 1; /* volta.sol: boveda con ventanas, la sombra ya la dan los mapas de sombra */
  const gel = NEU && build({ ...shared, uGelT: { value: 0 } }, 'gel', { pars: neu.GEL_PARS, vpars: 'attribute vec2 aGel; varying vec2 vG;\n', vert: neu.GEL_VERT, surface: neu.GEL });
  return { ground, rocks, road, built, shared, gel };
}
