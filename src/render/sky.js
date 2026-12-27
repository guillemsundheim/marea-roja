// Cielo de hora dorada: dispersion Rayleigh/Mie integrada + cumulos volumetricos + cirros, horneado al arrancar.
import * as THREE from 'three';
import { MOVIL } from '../core/device.js';
import { MAR } from '../core/track.js';
import { FullPass } from './pass.js';
import { LOOK, skyBakeGLSL, fitHorizon, v3 } from './atmosphere.js';
import { NEU } from './neu.js';

export const SKY_SIZE = { movil: [2560, 800], baja: [4096, 1280], media: [4096, 1280], alta: [6144, 1664], ultra: [8192, 2048] };
/** direccion <-> uv del domo horneado: mas resolucion cerca del horizonte. v=0 -> 3 grados bajo el horizonte. */
export const skyMapGLSL = /* glsl */`
vec2 mrSkyUv(vec3 d){
  float e = asin(clamp(d.y, -1.0, 1.0)) / 1.5707963, u = atan(d.z, d.x) * 0.15915494;
  return vec2(u, sqrt(clamp((e + 0.034) / 1.034, 0.0, 1.0)));
}
vec3 mrSkyDir(vec2 uv){
  float e = (uv.y*uv.y*1.034 - 0.034) * 1.5707963, a = uv.x * 6.2831853;
  return vec3(cos(e)*cos(a), sin(e), cos(e)*sin(a));
}`;

// ---------------------------------------------------------------- ruido 3D en mosaico (Perlin-Worley)
const noiseFrag = /* glsl */`
uniform float uZ; in vec2 vUv; out vec4 o;
uint h1(uvec3 q){ q = q*uvec3(1597334673u, 3812015801u, 2798796415u); uint n = q.x^q.y^q.z; n = (n^(n>>15u))*2246822519u; return n^(n>>13u); }
vec3 h3(ivec3 p, int m){ uvec3 q = uvec3((p + m*4) % m); uint n = h1(q); return vec3(float(n&1023u), float((n>>10u)&1023u), float((n>>20u)&1023u)) / 1023.0; }
float worley(vec3 p, int m){ p *= float(m); ivec3 i = ivec3(floor(p)); vec3 f = fract(p); float d = 1.0;
  for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) for (int z=-1;z<=1;z++) { ivec3 g = ivec3(x,y,z); vec3 r = vec3(g) + h3(i+g, m) - f; d = min(d, dot(r,r)); }
  return 1.0 - sqrt(d); }
float grad(ivec3 i, vec3 f, int m){ return dot(h3(i, m)*2.0-1.0, f); }
float perlin(vec3 p, int m){ p *= float(m); ivec3 i = ivec3(floor(p)); vec3 f = fract(p), u = f*f*f*(f*(f*6.0-15.0)+10.0);
  #define G(a,b,c) grad(i+ivec3(a,b,c), f-vec3(a,b,c), m)
  return mix(mix(mix(G(0,0,0),G(1,0,0),u.x), mix(G(0,1,0),G(1,1,0),u.x), u.y), mix(mix(G(0,0,1),G(1,0,1),u.x), mix(G(0,1,1),G(1,1,1),u.x), u.y), u.z); }
void main(){
  vec3 p = vec3(vUv, uZ); float a = 0.6, s = 0.0; int m = 4;
  for (int i=0;i<5;i++){ s += a*perlin(p, m); a *= 0.55; m *= 2; }
  float pf = clamp(s*0.9 + 0.5, 0.0, 1.0);
  float w1 = worley(p, 4)*0.625 + worley(p, 8)*0.25 + worley(p, 16)*0.125;
  float w2 = worley(p, 8)*0.625 + worley(p, 16)*0.25 + worley(p, 32)*0.125;
  float w3 = worley(p, 16)*0.7 + worley(p, 32)*0.3;
  o = vec4(clamp((pf - (w1-1.0)) / (1.0 - (w1-1.0)), 0.0, 1.0), w1, w2, w3);
}`;

/**
 * Sierras en el infinito, detras del relieve de verdad: capas cada vez mas palidas y las cimas reconocibles de cada mapa.
 * capas: [altura (rad), rugosidad, bruma 0..1, desfase]; cimas: [azimut (rad, 0 = +X, hacia +Z), semiancho, altura, 1 si es una mola llana o 0 si es picuda, bruma].
 */
const sierrasGLSL = ({ capas, cimas }) => /* glsl */`
float hs(float i, float m, float k){ return fract(sin(mod(i, m)*127.1 + k*311.7 + m)*43758.5453); }
float on(float x, float m, float k){ x *= m; float i = floor(x), g = x - i; g = g*g*(3.0 - 2.0*g); return mix(hs(i, m, k), hs(i + 1.0, m, k), g); }
float cresta(float a, float k){ float x = a*0.15915494 + 0.5, s = 0.0, w = 0.39; for (float m = 11.0; m < 900.0; m = floor(m*2.17)) { s += w*(1.0 - abs(2.0*on(x, m, k) - 1.0)); w *= 0.62; } return s; } // 0..1, periodica
vec3 sierras(vec3 d, vec3 col){
  if (d.y > 0.16) return col;
  float a = atan(d.z, d.x), e = asin(clamp(d.y, -1.0, 1.0)); vec3 h = normalize(vec3(d.x, 0.035, d.z)); float mu = dot(h, SUN);
  vec3 hz = mix(skyScatter(h), skyScatter(normalize(vec3(h.x, 0.30, h.z)))*vec3(1.0, 0.93, 1.04), 0.66*smoothstep(0.88, -0.25, mu)), roca = vec3(0.10, 0.125, 0.17) * SUN_E * 0.07;
  float w = 0.0011, t;
  ${capas.map(([al, ru, br, k]) => `t = ${al.toFixed(4)} * (1.0 + ${ru.toFixed(3)} * (cresta(a, ${k.toFixed(3)}) - 0.5)); col = mix(col, mix(roca, hz, ${br.toFixed(3)} + 0.10*smoothstep(t, 0.0, e)), smoothstep(t+w, t-w, e));`).join('\n  ')}
  float m;
  ${cimas.map(([az, sw, al, llana, br], i) => /* glsl */`{ float x = (a - ${az.toFixed(4)}) / ${sw.toFixed(4)}, n1 = on(x*0.11 + 0.5, 23.0, ${(1.3 + i).toFixed(1)}), n2 = on(x*0.11 + 0.5, 97.0, ${(2.1 + i).toFixed(1)}), n3 = on(x*0.11 + 0.5, 331.0, ${(3.7 + i).toFixed(1)}), f = max(abs(x) - 1.0, 0.0);
    float falda = 0.76*exp(-pow(f, 1.25)*${llana ? '0.42' : '1.10'}) + (0.13*(n1 - 0.5) + 0.05*(n2 - 0.5) + 0.02*(n3 - 0.5))*exp(-f*0.35);
    float cima = ${llana ? '1.0 + 0.045*x - 0.05*x*x + 0.05*(n2 - 0.5) + 0.03*(n3 - 0.5)' : '1.02*exp(-x*x*0.55) + 0.05*(n2 - 0.5) + 0.03*(n3 - 0.5)'}, borde = abs(x + 0.05) + 0.20*(n2 - 0.5) + 0.09*(n3 - 0.5);
    m = ${al.toFixed(4)} * max(falda, mix(falda, cima, ${llana ? 'smoothstep(1.10, 0.93, borde)*0.62 + smoothstep(1.02, 0.84, borde)*0.38' : '1.0'}));
    vec3 c = mix(roca, hz, ${br.toFixed(3)} + 0.14*smoothstep(m, 0.0, e)) * (1.0 - 0.05*smoothstep(0.80, 0.86, e/max(m, 1e-4))*n3); col = mix(col, c, smoothstep(m+w, m-w, e)); }`).join('\n  ')}
  return mix(col, hz, 0.94*smoothstep(0.018, -0.002, e)); // bruma al pie: tapa el corte del relieve lejano
}
`;

const skyFrag = (sunDir) => /* glsl */`
precision highp sampler3D;
in vec2 vUv; out vec4 o; uniform sampler3D tNoise;
${skyMapGLSL}
${skyBakeGLSL(sunDir)}
const float BASE = 1150.0, TOP = 2900.0;
float remap(float v, float a, float b, float c, float d){ return c + (clamp(v, a, b)-a)/(b-a)*(d-c); }
float n3(vec3 p){ return textureLod(tNoise, p, 0.0).g; }
float coverage(vec2 p){
  float c = textureLod(tNoise, vec3(p/52000.0 + vec2(0.31, 0.12), 0.37), 0.0).g * 0.75 + textureLod(tNoise, vec3(p/17000.0, 0.71), 0.0).r * 0.42;
  return clamp((c - ${LOOK.cumulos.toFixed(3)}) * 2.6, 0.0, 1.0);
}
float density(vec3 p, float h, bool fine){
  float cov = coverage(p.xz); if (cov <= 0.01) return 0.0;
  float top = mix(0.25, 1.0, cov);                    // las nubes con mas cobertura crecen mas
  float grad = smoothstep(0.0, 0.07, h) * (1.0 - smoothstep(top*0.55, top, h));
  float n = textureLod(tNoise, p/6100.0, 0.0).r;
  float d = remap(n * grad, 1.0 - cov*0.82, 1.0, 0.0, 1.0) * cov;
  if (d <= 0.0 || !fine) return d;
  vec3 q = p/1500.0; vec4 e = textureLod(tNoise, q, 0.0); float er = e.g*0.55 + e.b*0.3 + e.a*0.15;
  vec4 e2 = textureLod(tNoise, p/390.0 + e.r*0.25, 0.0); er += (e2.g*0.5 + e2.b*0.35 + e2.a*0.15 - 0.52) * 0.75;
  er = mix(er, 1.0-er, clamp(h*5.0, 0.0, 1.0));
  return max(0.0, remap(d, er*0.52, 1.0, 0.0, 1.0) * 1.25);
}
float alt(vec3 p){ return length(p + vec3(0.0, RG, 0.0)) - RG; }
${LOOK.sierras ? sierrasGLSL(LOOK.sierras) : ''}void main(){
  vec3 d = mrSkyDir(vUv); vec3 sky = skyScatter(d);
  vec3 dc = normalize(vec3(d.x, max(d.y, 0.002), d.z)); float mu = dot(dc, SUN);
  vec3 o0 = vec3(0.0, RG, 0.0); vec3 col = sky;
  vec3 sunC = sunT(2500.0) * SUN_E * ${LOOK.nubeSol ? v3(LOOK.nubeSol) : 'vec3(1.12, 0.90, 0.72)'};
  // ---- cirros a 8.5 km: velos estirados por el viento
  { float t = sph(o0, dc, RG + 8500.0); vec3 p = dc*t; vec2 q = p.xz; q = vec2(q.x*0.8+q.y*0.6, -q.x*0.6+q.y*0.8);
    vec2 w = vec2(n3(vec3(q/60000.0, 0.2)), n3(vec3(q/60000.0, 0.6)))-0.5;
    vec2 s = q/vec2(90000.0, 26000.0) + w*0.35; float c = 0.0, a = 0.5;
    for (int i=0;i<5;i++){ c += a*textureLod(tNoise, vec3(s, 0.13+0.17*float(i)), 0.0).g; s = s*2.03 + 0.17; a *= 0.52; }
    float m = textureLod(tNoise, vec3(q/140000.0, 0.45), 0.0).g;
    c = smoothstep(0.50, 0.86, c + (m-0.5)*0.55) * ${LOOK.cirros.toFixed(3)};
    float fade = exp(-t/110000.0);
    vec3 ci = sunC * (0.55*hg(mu, 0.72) + 0.07) + sky*0.55 + vec3(0.03, 0.035, 0.05);
    col = mix(col, ci, c * fade); }
  // ---- cumulos volumetricos
  if (d.y > 0.004) {
    float t0 = sph(o0, dc, RG + BASE), t1 = sph(o0, dc, RG + TOP); t1 = min(t1, t0 + 26000.0);
    if (t0 < 90000.0) {
      const int N = 220; float dt = (t1-t0)/float(N), T = 1.0, depth = 0.0, dw = 0.0; vec3 L = vec3(0.0);
      float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float ph1 = 0.75*hg(mu, 0.72) + 0.25*hg(mu, -0.12), ph2 = hg(mu, 0.35), ph3 = 0.0796;
      for (int i=0;i<N;i++){
        float t = t0 + (float(i)+jit)*dt; vec3 p = dc*t; float h = (alt(p)-BASE)/(TOP-BASE);
        if (h < 0.0 || h > 1.0) continue;
        float de = density(p, h, true); if (de <= 0.001) continue;
        float sig = de * 0.020; // extincion 1/m
        float od = 0.0, st = 55.0, ls = 0.0; // hacia el sol
        for (int j=0;j<7;j++){ ls += st; vec3 q = p + SUN*(ls - st*0.5); float hq = (alt(q)-BASE)/(TOP-BASE); if (hq > 1.0) break; od += density(q, hq, j<3)*st*0.020; st *= 1.75; }
        // dispersion multiple por octavas (Wrenninge)
        vec3 S = sunC * (ph1*exp(-od) + ph2*0.55*exp(-od*0.35) + ph3*0.55*exp(-od*0.10)) * (1.0 - 0.55*exp(-od*2.0 - de*3.0));
        vec3 amb = mix(vec3(0.27, 0.19, 0.24), vec3(0.24, 0.30, 0.48), h) * 0.66;
        S += amb * (0.35 + 0.65*h);
        float a = 1.0 - exp(-sig*dt); L += T*a*S; dw += T*a; depth += T*a*t; T *= 1.0-a;
        if (T < 0.01) { T = 0.0; break; }
      }
      if (dw > 0.0) {
        float ap = exp(-(depth/dw)/38000.0); // perspectiva aerea sobre la nube
        vec3 cl = L/dw; float a = (1.0-T);
        col = mix(col, mix(sky, cl, ap), a * smoothstep(0.004, 0.03, d.y));
      }
    }
  }
  ${LOOK.sierras ? 'col = sierras(d, col);' : ''}
  o = vec4(min(col, vec3(60.0)), 1.0);
}`;

// Equirect para reflejos: cielo + suelo calido y una silueta lejana tierra adentro que rompe el horizonte en la chapa
const equiFrag = (sunDir) => /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tSky; uniform sampler3D tNoise; uniform vec3 uGround;
${skyMapGLSL}
void main(){
  float th = (vUv.y - 0.5) * 3.14159265, a = (vUv.x - 0.5) * 6.2831853; vec3 d = vec3(cos(th)*cos(a), sin(th), cos(th)*sin(a));
  vec3 sky = textureLod(tSky, mrSkyUv(vec3(d.x, max(d.y, 0.003), d.z)), 0.0).rgb;
  vec3 hz = textureLod(tSky, mrSkyUv(normalize(vec3(d.x, 0.03, d.z))), 0.0).rgb;
  float sea = smoothstep(-0.15, 0.2, d.z / max(1e-3, length(d.xz)));
  vec3 refl = textureLod(tSky, mrSkyUv(normalize(vec3(d.x, abs(d.y)+0.02, d.z))), 0.0).rgb;
  float fr = 0.03 + 0.97*pow(1.0-clamp(-d.y, 0.0, 1.0), 5.0);
  vec3 water = mix(vec3(0.012, 0.045, 0.055)*2.0, refl, fr*0.8), land = uGround * mix(0.75, 1.0, smoothstep(0.0, -0.5, d.y));
  land *= mix(0.42, 1.0, smoothstep(-0.97, -0.30, d.y)) * (0.80 + 0.4*texture(tNoise, vec3(d.xz/max(0.08, -d.y)*0.35, 0.4)).g); // la propia sombra del coche en los bajos
  vec3 g = mix(land, water, sea * smoothstep(-0.55, -0.12, d.y)); g = mix(g, hz, smoothstep(-0.10, 0.0, d.y)*0.6);
  vec3 col = mix(g, sky, smoothstep(-0.006, 0.006, d.y));
  float n = texture(tNoise, vec3(a*0.9, 0.3, 0.5)).g*0.6 + texture(tNoise, vec3(a*3.1, 0.7, 0.2)).b*0.4;
  float hgt = (0.02 + 0.13*n) * (1.0-sea);
  col = mix(col, mix(vec3(0.055, 0.06, 0.045), hz, 0.18), smoothstep(hgt+0.008, hgt-0.008, d.y) * smoothstep(-0.03, 0.0, d.y) * (1.0-sea));
  o = vec4(col * vec3(0.94, 1.0, 1.10), 1.0); // sombras un punto mas frias
}`;

// Tierra adentro: mar de nubes al sol por el lado del valle (+Z) y la muralla de roca iluminada por el otro
const equiSierra = (sunDir) => /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tSky; uniform sampler3D tNoise; uniform vec3 uGround, uNube, uRoca;
${skyMapGLSL}
void main(){
  float th = (vUv.y - 0.5) * 3.14159265, a = (vUv.x - 0.5) * 6.2831853; vec3 d = vec3(cos(th)*cos(a), sin(th), cos(th)*sin(a));
  vec3 sky = textureLod(tSky, mrSkyUv(vec3(d.x, max(d.y, 0.003), d.z)), 0.0).rgb, hz = textureLod(tSky, mrSkyUv(normalize(vec3(d.x, 0.03, d.z))), 0.0).rgb;
  float valle = smoothstep(-0.25, 0.35, d.z / max(1e-3, length(d.xz))), dn = max(0.05, -d.y);
  float n1 = texture(tNoise, vec3(d.xz/dn*0.09, 0.4)).g, n2 = texture(tNoise, vec3(d.xz/dn*0.35, 0.4)).g;
  vec3 land = uGround * mix(0.75, 1.0, smoothstep(0.0, -0.5, d.y)) * mix(0.42, 1.0, smoothstep(-0.97, -0.30, d.y)) * (0.80 + 0.4*n2); // la propia sombra del coche en los bajos
  vec3 nube = uNube * (0.62 + 0.70*n1), g = mix(land, nube, valle * smoothstep(-0.42, -0.10, d.y)); g = mix(g, hz, smoothstep(-0.10, 0.0, d.y)*mix(0.25, 0.6, valle));
  vec3 col = mix(g, sky, smoothstep(-0.006, 0.006, d.y));
  // agujas: columnas redondeadas con canales en sombra
  float n = texture(tNoise, vec3(a*0.9, 0.3, 0.5)).g*0.6 + texture(tNoise, vec3(a*3.1, 0.7, 0.2)).b*0.4, dedo = texture(tNoise, vec3(a*1.7, d.y*0.12, 0.8)).b;
  float hgt = (0.05 + 0.42*n + 0.10*dedo) * smoothstep(0.30, 0.95, 1.0-valle), k = smoothstep(hgt+0.012, hgt-0.012, d.y) * smoothstep(-0.03, 0.02, d.y) * smoothstep(0.03, 0.08, hgt);
  vec3 roca = mix(uRoca * mix(0.35, 1.15, smoothstep(0.25, 0.75, dedo)), vec3(0.035, 0.045, 0.028) * hz * 1.6, smoothstep(0.10, 0.03, d.y) * 0.85); // bosque al pie
  col = mix(col, mix(roca, hz, 0.16), k);
  o = vec4(col * vec3(0.95, 1.0, 1.08), 1.0);
}`;

// Vall nevada: suelo blanco, pinar al pie y hombros de nieve con costillas de roca, mas altos hacia el norte (-Z)
const equiNeu = (sunDir) => /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tSky; uniform sampler3D tNoise; uniform vec3 uGround, uNube, uRoca;
${skyMapGLSL}
void main(){
  float th = (vUv.y - 0.5) * 3.14159265, a = (vUv.x - 0.5) * 6.2831853; vec3 d = vec3(cos(th)*cos(a), sin(th), cos(th)*sin(a)), sol = ${v3([sunDir.x, sunDir.y, sunDir.z])};
  vec3 sky = textureLod(tSky, mrSkyUv(vec3(d.x, max(d.y, 0.003), d.z)), 0.0).rgb, hz = textureLod(tSky, mrSkyUv(normalize(vec3(d.x, 0.03, d.z))), 0.0).rgb; float dn = max(0.05, -d.y);
  vec3 g = uGround * mix(0.85, 1.05, smoothstep(0.0, -0.5, d.y)) * mix(0.45, 1.0, smoothstep(-0.97, -0.30, d.y)) * (0.88 + 0.24*texture(tNoise, vec3(d.xz/dn*0.20, 0.4)).g); // la propia sombra del coche en los bajos
  vec3 col = mix(g, sky, smoothstep(-0.004, 0.004, d.y));
  float n = texture(tNoise, vec3(a*0.7 + 0.2, 0.3, 0.5)).g*0.65 + texture(tNoise, vec3(a*2.9, 0.7, 0.2)).b*0.35, cost = texture(tNoise, vec3(a*5.0, d.y*0.7, 0.8)).b*0.6 + texture(tNoise, vec3(a*13.0, d.y*1.6, 0.3)).b*0.4;
  float hgt = 0.05 + 0.42*n*mix(0.75, 1.0, smoothstep(0.4, -0.8, d.z)), k = smoothstep(hgt + 0.006, hgt - 0.006, d.y) * smoothstep(-0.02, 0.01, d.y), dif = clamp(0.62 - 0.55*dot(normalize(d.xz), normalize(sol.xz)), 0.18, 1.1); // la cara que se ve mira hacia aqui
  vec3 neu = uNube * mix(vec3(0.42, 0.52, 0.72), vec3(1.0), dif) * (0.80 + 0.35*cost), roca = uRoca * vec3(0.26, 0.27, 0.29) * (0.4 + dif), pi = vec3(0.030, 0.042, 0.030) * hz * 1.4;
  vec3 m = mix(neu, roca, smoothstep(0.50, 0.62, cost + 0.12*smoothstep(0.5, 1.0, d.y/hgt))); m = mix(m, pi, smoothstep(0.62, 0.30, d.y/hgt + (cost - 0.5)*0.9) * 0.85 * smoothstep(-0.9, -0.1, d.z));
  col = mix(col, mix(m, hz, 0.10), k);
  o = vec4(col, 1.0);
}`;

const nextTick = () => new Promise((r) => setTimeout(r));

export async function createSky(renderer, sunDir, sunColor, [SKY_W, SKY_H], warm) {
  const HF = THREE.HalfFloatType, LIN = THREE.LinearFilter;
  const sky = new THREE.WebGLRenderTarget(SKY_W, SKY_H, { type: HF, depthBuffer: false, minFilter: LIN, magFilter: LIN });
  sky.texture.wrapS = THREE.RepeatWrapping; sky.texture.name = 'cielo';
  const equi = new THREE.WebGLRenderTarget(MOVIL ? 1024 : 2048, MOVIL ? 512 : 1024, { type: HF, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: LIN });
  equi.texture.mapping = THREE.EquirectangularReflectionMapping; equi.texture.wrapS = THREE.RepeatWrapping; equi.texture.name = 'cielo.equirect';
  const out = { texture: sky.texture, equirect: equi.texture, env: null, horizon: null, avg: null, dome: null, bake };
  const ground = new THREE.Vector3(), nube = new THREE.Vector3(), roca = new THREE.Vector3(), W = 128; let envRT = null;

  /** Hornea cielo, reflejos y luz de entorno. Se repite tal cual si se pierde el contexto grafico. */
  async function bake() {
    const N = 128, noise = new THREE.WebGL3DRenderTarget(N, N, N, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: LIN, magFilter: LIN });
    noise.texture.wrapS = noise.texture.wrapT = noise.texture.wrapR = THREE.RepeatWrapping;
    const np = new FullPass(noiseFrag, { uZ: 0 }), sp = new FullPass(skyFrag(sunDir), { tNoise: noise.texture });
    const hp = out.horizon ? null : new FullPass(/* glsl */`in vec2 vUv; out vec4 o; ${skyBakeGLSL(sunDir)}
      void main(){ float a = vUv.x*6.2831853; vec3 h = normalize(vec3(cos(a), 0.035, sin(a))), c = skyScatter(h);
        // lejos del sol la calima toma el azul lavanda del cielo medio: separa los planos de montana
        c = mix(c, skyScatter(normalize(vec3(h.x, 0.30, h.z)))*vec3(1.0, 0.93, 1.04), 0.66*smoothstep(0.88, -0.25, dot(h, SUN))); o = vec4(c, 1.0); }`, {});
    const ep = new FullPass('precision highp sampler3D;' + (MAR ? equiFrag : NEU ? equiNeu : equiSierra)(sunDir), { tSky: sky.texture, tNoise: noise.texture, uGround: ground, ...(!MAR && { uNube: nube, uRoca: roca }) });
    const pm = new THREE.PMREMGenerator(renderer);
    warm.passes([np, sp, hp, ep].filter(Boolean), sky); pm.compileEquirectangularShader(); // todos a la vez antes de esperar al primero
    await nextTick();
    for (let z = 0; z < N; z++) { np.u.uZ.value = (z + 0.5) / N; renderer.setRenderTarget(noise, z); np.draw(renderer); }
    np.dispose();

    // por baldosas: evita bloquear la GPU (y el vigilante TDR de Windows) con un solo dibujo enorme
    const TX = 8, TY = 4, gl = renderer.getContext();
    for (let y = 0; y < TY; y++) {
      sky.scissorTest = true;
      for (let x = 0; x < TX; x++) { sky.scissor.set((x * SKY_W) / TX, (y * SKY_H) / TY, SKY_W / TX, SKY_H / TY); renderer.setRenderTarget(sky); sp.draw(renderer); gl.flush(); }
      await nextTick();
    }
    sky.scissorTest = false; sp.dispose();

    if (hp) { // ---- lectura del horizonte para que la niebla sea del mismo color que el cielo
      const strip = new THREE.WebGLRenderTarget(W, 1, { type: THREE.FloatType, depthBuffer: false }); renderer.setRenderTarget(strip); hp.draw(renderer);
      const px = new Float32Array(W * 4); renderer.readRenderTargetPixels(strip, 0, 0, W, 1, px); hp.dispose(); strip.dispose();
      const samples = []; for (let i = 0; i < W; i++) { const a = ((i + 0.5) / W) * Math.PI * 2; samples.push({ mu: Math.cos(a) * sunDir.x + Math.sin(a) * sunDir.z, rgb: [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]] }); }
      out.horizon = fitHorizon(samples); out.avg = [0, 1, 2].map((c) => samples.reduce((s, q) => s + q.rgb[c], 0) / W);
      const alb = LOOK.suelo, luz = (al, k) => al.map((a, c) => (a * (sunColor[c] * k + out.avg[c] * 1.9)) / Math.PI); ground.set(...luz(alb, sunDir.y * 0.36));
      nube.set(...luz([0.84, 0.85, 0.87], sunDir.y * 1.15)); roca.set(...luz([0.36, 0.315, 0.265], 0.62)); out.nube = nube;
    }
    // ---- entorno para reflejos y luz ambiente
    renderer.setRenderTarget(equi); ep.draw(renderer); ep.dispose();
    envRT = pm.fromEquirectangular(equi.texture, envRT); out.env = envRT.texture; pm.dispose();
    renderer.setRenderTarget(null); noise.dispose();
  }
  await bake();

  // ---- domo visible: triangulo a pantalla completa en el plano lejano
  const uniforms = { tSky: { value: sky.texture }, uInv: { value: new THREE.Matrix4() }, uSunC: { value: new THREE.Vector3(...sunColor) }, uSun: { value: sunDir } };
  const dome = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, depthWrite: false, depthFunc: THREE.LessEqualDepth, name: 'cielo',
    vertexShader: 'in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ vec4 a = uInv*vec4(position.xy, 1.0, 1.0); vD = a.xyz/a.w; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: /* glsl */`precision highp float; in vec3 vD; out vec4 o; uniform highp sampler2D tSky; uniform vec3 uSun, uSunC;
      ${skyMapGLSL}
      void main(){
        vec3 d = normalize(vD); vec2 uv = mrSkyUv(d);
        // gradientes explicitos: el atan salta en la costura
        vec3 c = textureLod(tSky, uv, 0.0).rgb;
        float mu = dot(d, uSun), a = acos(clamp(mu, -1.0, 1.0));
        float veil = clamp(1.0 - dot(c, vec3(0.12)), 0.35, 1.0);
        float disc = smoothstep(0.0125, 0.0100, a); float limb = sqrt(max(0.0, 1.0 - pow(a/0.0125, 2.0)));
        c += uSunC * (disc*(0.45+0.55*limb)*90.0 + 0.80*exp(-a*40.0) + 0.17*exp(-a*11.0)) * veil * smoothstep(-0.01, 0.01, d.y);
        o = vec4(c, 0.0);
      }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = 1e6; dome.name = 'cielo'; dome.castShadow = false; dome.userData.noRegister = true;
  const _p = new THREE.Matrix4();
  dome.onBeforeRender = (r, s, cam) => { // direccion en mundo desde clip, sin traslacion
    _p.copy(cam.matrixWorld).setPosition(0, 0, 0); uniforms.uInv.value.multiplyMatrices(_p, cam.projectionMatrixInverse);
  };
  out.dome = dome; return out;
}
