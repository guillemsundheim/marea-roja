// Cielo de hora dorada: dispersion Rayleigh/Mie integrada + cumulos volumetricos + cirros, horneado al arrancar.
import * as THREE from 'three';
import { MOVIL } from '../core/device.js';
import { FullPass } from './pass.js';
import { LOOK, skyBakeGLSL, fitHorizon, v3 } from './atmosphere.js';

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
  return clamp((c - 0.47) * 2.6, 0.0, 1.0);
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
void main(){
  vec3 d = mrSkyDir(vUv); vec3 sky = skyScatter(d);
  vec3 dc = normalize(vec3(d.x, max(d.y, 0.002), d.z)); float mu = dot(dc, SUN);
  vec3 o0 = vec3(0.0, RG, 0.0); vec3 col = sky;
  vec3 sunC = sunT(2500.0) * SUN_E * vec3(1.12, 0.90, 0.72);
  // ---- cirros a 8.5 km: velos estirados por el viento
  { float t = sph(o0, dc, RG + 8500.0); vec3 p = dc*t; vec2 q = p.xz; q = vec2(q.x*0.8+q.y*0.6, -q.x*0.6+q.y*0.8);
    vec2 w = vec2(n3(vec3(q/60000.0, 0.2)), n3(vec3(q/60000.0, 0.6)))-0.5;
    vec2 s = q/vec2(90000.0, 26000.0) + w*0.35; float c = 0.0, a = 0.5;
    for (int i=0;i<5;i++){ c += a*textureLod(tNoise, vec3(s, 0.13+0.17*float(i)), 0.0).g; s = s*2.03 + 0.17; a *= 0.52; }
    float m = textureLod(tNoise, vec3(q/140000.0, 0.45), 0.0).g;
    c = smoothstep(0.50, 0.86, c + (m-0.5)*0.55) * 0.55;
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

const nextTick = () => new Promise((r) => setTimeout(r));

export async function createSky(renderer, sunDir, sunColor, [SKY_W, SKY_H], warm) {
  const HF = THREE.HalfFloatType, LIN = THREE.LinearFilter;
  const sky = new THREE.WebGLRenderTarget(SKY_W, SKY_H, { type: HF, depthBuffer: false, minFilter: LIN, magFilter: LIN });
  sky.texture.wrapS = THREE.RepeatWrapping; sky.texture.name = 'cielo';
  const equi = new THREE.WebGLRenderTarget(MOVIL ? 1024 : 2048, MOVIL ? 512 : 1024, { type: HF, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: LIN });
  equi.texture.mapping = THREE.EquirectangularReflectionMapping; equi.texture.wrapS = THREE.RepeatWrapping; equi.texture.name = 'cielo.equirect';
  const out = { texture: sky.texture, equirect: equi.texture, env: null, horizon: null, avg: null, dome: null, bake };
  const ground = new THREE.Vector3(), W = 128; let envRT = null;

  /** Hornea cielo, reflejos y luz de entorno. Se repite tal cual si se pierde el contexto grafico. */
  async function bake() {
    const N = 128, noise = new THREE.WebGL3DRenderTarget(N, N, N, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: LIN, magFilter: LIN });
    noise.texture.wrapS = noise.texture.wrapT = noise.texture.wrapR = THREE.RepeatWrapping;
    const np = new FullPass(noiseFrag, { uZ: 0 }), sp = new FullPass(skyFrag(sunDir), { tNoise: noise.texture });
    const hp = out.horizon ? null : new FullPass(/* glsl */`in vec2 vUv; out vec4 o; ${skyBakeGLSL(sunDir)}
      void main(){ float a = vUv.x*6.2831853; vec3 h = normalize(vec3(cos(a), 0.035, sin(a))), c = skyScatter(h);
        // lejos del sol la calima toma el azul lavanda del cielo medio: separa los planos de montana
        c = mix(c, skyScatter(normalize(vec3(h.x, 0.30, h.z)))*vec3(1.0, 0.93, 1.04), 0.66*smoothstep(0.88, -0.25, dot(h, SUN))); o = vec4(c, 1.0); }`, {});
    const ep = new FullPass('precision highp sampler3D;' + equiFrag(sunDir), { tSky: sky.texture, tNoise: noise.texture, uGround: ground });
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
      const alb = [0.36, 0.30, 0.225]; ground.set(...alb.map((a, c) => (a * (sunColor[c] * sunDir.y * 0.36 + out.avg[c] * 1.9)) / Math.PI));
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
