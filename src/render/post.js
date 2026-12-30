// Postproceso propio. Orden del fotograma:
//   opacos -> A (color HDR + alfa=fraccion ambiente, profundidad)
//   [centinela, primer transparente] profundidad a media res -> GTAO + sombras de contacto -> B = A con oclusion;
//                                    se copia la profundidad A->B; desde aqui agua/particulas pueden leer A
//   transparentes -> B
//   velocidad -> haces de sol -> TAA (con reescalado) -> motion blur (velocidad maxima por baldosas + 2 pases) -> bloom + exposicion -> final a pantalla
import * as THREE from 'three';
import { FullPass } from './pass.js';
import { shadowGLSL } from './shadows.js';
import { LOOK, f, v3 } from './atmosphere.js';

const HF = THREE.HalfFloatType, LIN = THREE.LinearFilter, NEAR = THREE.NearestFilter;
const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, minFilter: LIN, magFilter: LIN, ...o });
const depthRt = (name) => {
  const t = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); t.format = THREE.DepthFormat; t.minFilter = t.magFilter = NEAR; t.name = name + '.z';
  const r = new THREE.WebGLRenderTarget(4, 4, { type: HF, minFilter: LIN, magFilter: LIN, depthTexture: t }); r.texture.name = name; return r;
};
export const MAX_BOXES = 8;

const IGN = 'float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }\n';
const LUM = 'float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }\n';

export class Post {
  constructor(renderer, shared, sun) {
    this.r = renderer; this.s = shared; this.sun = sun;
    this.A = depthRt('opacos'); this.B = depthRt('escena');
    this.half = rt({ format: THREE.RedFormat, type: THREE.FloatType, minFilter: NEAR, magFilter: NEAR });
    this.ao = rt({ format: THREE.RGFormat, minFilter: NEAR, magFilter: NEAR }); this.ao2 = rt({ format: THREE.RGFormat, minFilter: NEAR, magFilter: NEAR });
    this.vel = rt({ minFilter: NEAR, magFilter: NEAR }); // rg: velocidad en uv, b: profundidad lineal
    this.tile = rt({ format: THREE.RGFormat, minFilter: NEAR, magFilter: NEAR }); this.near = rt({ format: THREE.RGFormat });
    this.vol = rt({ format: THREE.RedFormat }); this.vol2 = rt({ format: THREE.RedFormat });
    this.hist = [rt(), rt()]; this.mb = rt(); this.mb2 = rt();
    this.bloom = Array.from({ length: 7 }, () => rt()); this.up = Array.from({ length: 6 }, () => rt());
    this.expo = [rt({ minFilter: NEAR, magFilter: NEAR }), rt({ minFilter: NEAR, magFilter: NEAR })];
    this.expo.forEach((e) => e.setSize(1, 1));
    this.flip = 0; this.reset = true; this.first = true;
    this.prevVP = new THREE.Matrix4(); this.boxes = [];
    this._m = new THREE.Matrix4(); this._n = new THREE.Matrix4(); this._t = new THREE.Matrix4(); this._size = new THREE.Vector3();
    this.jitter = new THREE.Vector2(); this.prevCam = new THREE.Vector3(); this.prevDir = new THREE.Vector3();
    this.dirt = rt({ type: THREE.UnsignedByteType }); this.dirt.setSize(1024, 576);
    this.common = { uTime: shared.time, uFrame: { value: 0 } }; this.sunVS = { value: new THREE.Vector3() };
    this.proj = { value: new THREE.Vector4() }; // tan(fov/2)*aspect, tan(fov/2), near, far
    this.sets = new Map(); // pases de cada calidad ya usada: volver a ella no recompila
  }

  /** Pases de una calidad (crea los que falten, sin activarlos). */
  passes(q) { if (!this.sets.has(q)) this.sets.set(q, this.build(q)); return this.sets.get(q); }
  use(q) { this.q = q; this.p = this.passes(q); }

  build(q) {
    const s = this.s, V2 = () => new THREE.Vector2(), M4 = () => new THREE.Matrix4(), { common, sunVS } = this;
    const linZ = /* glsl */`uniform vec4 uProj; float linZ(float d){ return uProj.z*uProj.w / (uProj.w - d*(uProj.w-uProj.z)); }\n`;
    const p = {};

    p.half = new FullPass(linZ + /* glsl */`out float o; uniform highp sampler2D tDepth; uniform vec2 uOff;
      void main(){ ivec2 c = min(ivec2(gl_FragCoord.xy)*2 + ivec2(uOff), textureSize(tDepth,0)-1); o = linZ(texelFetch(tDepth, c, 0).r); }`,
    { tDepth: this.A.depthTexture, uProj: this.proj, uOff: V2() }, { name: 'z media' });

    // GTAO (Jimenez 2016) con integracion por arcos + sombra de contacto hacia el sol
    p.ao = new FullPass(IGN + /* glsl */`in vec2 vUv; out vec2 o; uniform sampler2D tZ; uniform vec4 uProj; uniform vec2 uRes; uniform vec3 uSunVS; uniform float uFrame;
      vec3 vp(vec2 uv, float z){ return vec3((uv*2.0-1.0)*uProj.xy*z, -z); }
      float zAt(vec2 uv){ return textureLod(tZ, uv, 0.0).r; }
      vec3 P(vec2 uv){ return vp(uv, zAt(uv)); }
      float aca(float x){ float r = (-0.156583*abs(x)+1.5707963)*sqrt(max(0.0, 1.0-abs(x))); return x >= 0.0 ? r : 3.1415927-r; }
      void main(){
        vec2 px = 1.0/uRes; vec2 uv = (floor(gl_FragCoord.xy)+0.5)*px; float z = zAt(uv);
        if (z > uProj.w*0.95) { o = vec2(1.0); return; }
        vec3 p = vp(uv, z);
        vec3 l = p - P(uv-vec2(px.x,0.0)), r = P(uv+vec2(px.x,0.0)) - p, b = p - P(uv-vec2(0.0,px.y)), t = P(uv+vec2(0.0,px.y)) - p;
        vec3 dx = abs(l.z) < abs(r.z) ? l : r, dy = abs(b.z) < abs(t.z) ? b : t;
        vec3 n = normalize(cross(dx, dy)), v = normalize(-p); if (dot(n, v) < 0.0) n = -n;
        p += n * z * 0.0015;
        float ns = ign(gl_FragCoord.xy + 5.588238*mod(uFrame, 64.0)), nr = ign(gl_FragCoord.yx + 17.13 + 3.71*mod(uFrame, 64.0));
        float R = 1.4 + z*0.02, rad = min(R / z / uProj.y * 0.5 * uRes.y, uRes.y*0.22), vis = 0.0;
        if (rad > 1.5) {
          for (int s = 0; s < SLICES; s++) {
            float ph = (float(s)+ns) * 3.1415927/float(SLICES); vec2 om = vec2(cos(ph), sin(ph));
            vec3 dir = vec3(om, 0.0), ax = normalize(cross(dir, v)), pn = n - ax*dot(n, ax); float ln = length(pn) + 1e-5;
            vec3 od = dir - v*dot(dir, v); float cosn = clamp(dot(pn, v)/ln, -1.0, 1.0), g = sign(dot(od, pn)) * aca(cosn);
            float h[2]; h[0] = -1.0; h[1] = -1.0; float lo0 = cos(g + 1.5707963), lo1 = cos(g - 1.5707963); h[0] = lo0; h[1] = lo1;
            for (int side = 0; side < 2; side++) { float sg = side == 0 ? 1.0 : -1.0;
              for (int k = 0; k < STEPS; k++) {
                float f = (float(k)+nr)/float(STEPS); f = f*f; vec2 suv = uv + sg*om*(f*rad + 1.2)*px; if (suv != clamp(suv, 0.0, 1.0)) break;
                vec3 dl = P(suv) - p; float d2 = dot(dl, dl), len = sqrt(d2); float c = dot(dl/len, v);
                float w = clamp(1.0 - d2/(R*R), 0.0, 1.0); float lim = side == 0 ? lo0 : lo1;
                h[side] = max(h[side], mix(lim, c, w));
              } }
            float h0 = -aca(h[1]), h1 = aca(h[0]);
            h0 = g + max(h0-g, -1.5707963); h1 = g + min(h1-g, 1.5707963);
            float ia = 0.25*(-cos(2.0*h0-g) + cosn + 2.0*h0*sin(g)) + 0.25*(-cos(2.0*h1-g) + cosn + 2.0*h1*sin(g));
            vis += ln*ia;
          }
          vis /= float(SLICES);
        } else vis = 1.0;
        // contacto: rayo corto hacia el sol en espacio de pantalla
        float cs = 1.0, nl = dot(n, uSunVS);
        if (CONTACT > 0 && nl > 0.02 && z < 220.0) {
          float L = 0.22 + z*0.022, thick = 0.12 + z*0.012; vec3 st = uSunVS*L/float(max(CONTACT,1));
          vec3 q = p + n*(0.004 + z*0.0012) + st*ns;
          for (int i = 0; i < CONTACT; i++) {
            q += st; vec2 suv = q.xy/(-q.z)/uProj.xy*0.5+0.5; if (suv != clamp(suv, 0.0, 1.0)) break;
            float dz = -q.z - zAt(suv); if (dz > 0.004 + z*0.0008 && dz < thick) { cs = smoothstep(0.55, 1.0, float(i)/float(CONTACT)); break; }
          }
          cs = mix(cs, 1.0, smoothstep(140.0, 220.0, z));
        }
        o = vec2(clamp(vis, 0.0, 1.0), cs);
      }`, { tZ: this.half.texture, uProj: this.proj, uRes: V2(), uSunVS: sunVS, uFrame: common.uFrame },
    { defines: { SLICES: q.aoSlices, STEPS: q.aoSteps, CONTACT: q.contact }, name: 'gtao' });

    const blur = (tex, dx, dy) => new FullPass(/* glsl */`out vec2 o; uniform sampler2D tA, tZ; uniform ivec2 uD;
      void main(){ ivec2 c = ivec2(gl_FragCoord.xy), m = textureSize(tZ,0)-1; float z = texelFetch(tZ, c, 0).r, w = 1.0; vec2 s = texelFetch(tA, c, 0).rg;
        for (int i=-2;i<=2;i++){ if (i==0) continue; ivec2 q = clamp(c+uD*i, ivec2(0), m); float g = exp(-abs(texelFetch(tZ,q,0).r - z)*(28.0/max(z,0.5)) ) * (abs(i)==1 ? 0.8 : 0.45); s += texelFetch(tA,q,0).rg*g; w += g; }
        o = s/w; }`, { tA: tex, tZ: this.half.texture, uD: new THREE.Vector2(dx, dy) }, { name: 'ao blur' });
    p.aoX = blur(this.ao.texture, 1, 0); p.aoY = blur(this.ao2.texture, 0, 1);

    // A -> B aplicando la oclusion solo a la parte ambiente y el contacto solo a la directa
    p.compose = new FullPass(linZ + LUM + /* glsl */`out vec4 o; uniform sampler2D tColor, tAo, tZ; uniform highp sampler2D tDepth;
      void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 col = texelFetch(tColor, c, 0);
        #if AO
        float d = texelFetch(tDepth, c, 0).r; if (d < 1.0) {
          float z = linZ(d); vec2 h = (gl_FragCoord.xy)*0.5 - 0.5; ivec2 b = ivec2(floor(h)), m = textureSize(tZ,0)-1; vec2 f = fract(h), s = vec2(0.0); float w = 1e-4; s += texelFetch(tAo, clamp(ivec2(h+0.5), ivec2(0), m), 0).rg*1e-4;
          for (int i=0;i<4;i++){ ivec2 k = ivec2(i&1, i>>1), q = clamp(b+k, ivec2(0), m); float g = (k.x==1?f.x:1.0-f.x)*(k.y==1?f.y:1.0-f.y)+0.02; g /= 1.0 + 60.0*abs(texelFetch(tZ,q,0).r - z)/z; s += texelFetch(tAo,q,0).rg*g; w += g; }
          s /= w; float ao = pow(s.x, 1.35), a = clamp(col.a, 0.0, 1.0);
          // rebote multiple: la oclusion en superficies claras se tine, no se ennegrece
          vec3 al = clamp(col.rgb/(col.rgb+0.6), 0.0, 1.0)*0.55; vec3 aoc = max(vec3(ao), ((ao*(2.0404*al-0.3324) + (-4.7951*al+0.6417))*ao + (2.7552*al+0.6903))*ao);
          col.rgb *= a*aoc + (1.0-a)*s.y;
        }
        #endif
        o = vec4(min(col.rgb, vec3(400.0)), 1.0); }`,
    { tColor: this.A.texture, tDepth: this.A.depthTexture, tAo: this.ao.texture, tZ: this.half.texture, uProj: this.proj }, { defines: { AO: q.aoSlices > 0 ? 1 : 0 }, name: 'componer' });

    // velocidad en uv: mundo estatico por reproyeccion; coches por caja orientada (sin geometria extra)
    p.vel = new FullPass(linZ + /* glsl */`in vec2 vUv; out vec4 o; uniform highp sampler2D tDepth; uniform mat4 uPrev, uBoxIn[${MAX_BOXES}], uBoxOut[${MAX_BOXES}]; uniform vec3 uBoxH[${MAX_BOXES}]; uniform int uN; uniform vec2 uJit;
      void main(){ float d = texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r; vec4 c = vec4(vUv*2.0-1.0, d*2.0-1.0, 1.0); vec4 q = uPrev*c;
        if (d < 1.0) for (int i=0;i<uN;i++){ vec4 l = uBoxIn[i]*c; l /= l.w; if (all(lessThan(abs(l.xyz), uBoxH[i]))) { q = uBoxOut[i]*l; break; } }
        o = vec4((vUv - uJit) - (q.xy/q.w*0.5+0.5), linZ(d), 0.0); }`,
    { tDepth: this.B.depthTexture, uProj: this.proj, uPrev: M4(), uBoxIn: { value: Array.from({ length: MAX_BOXES }, M4) }, uBoxOut: { value: Array.from({ length: MAX_BOXES }, M4) }, uBoxH: { value: Array.from({ length: MAX_BOXES }, () => new THREE.Vector3()) }, uN: 0, uJit: V2() }, { name: 'velocidad' });

    // haces de sol: marcha por las cascadas con el polvo/bruma cercano
    p.vol = new FullPass(IGN + 'uniform highp sampler2DShadow tSunShadow; uniform mat4 uSunMats[4]; uniform vec4 uSunCasc[4];\n' + shadowGLSL({ map: 'tSunShadow', mats: 'uSunMats', casc: 'uSunCasc', taps: '1', pcss: 'false' }) + linZ + /* glsl */`in vec2 vUv; out float o;
      uniform highp sampler2D tDepth; uniform mat4 uCam; uniform vec3 uCamPos; uniform float uFrame;
      void main(){ float z = min(linZ(texelFetch(tDepth, ivec2(vUv*vec2(textureSize(tDepth,0))), 0).r), 190.0);
        vec3 v = vec3((vUv*2.0-1.0)*uProj.xy, -1.0), d = mat3(uCam)*v; float j = ign(gl_FragCoord.xy + 5.588238*mod(uFrame,64.0)), s = 0.0, pr = 0.0;
        for (int i=0;i<VSTEPS;i++){ float f = (float(i)+j)/float(VSTEPS), t = z*f*f + 0.2*f; vec3 p = uCamPos + d*t; float den = exp(-max(p.y - ${LOOK.haces.base.toFixed(1)},0.0)/${LOOK.haces.h.toFixed(1)}); s += (t-pr) * den * mrSunShadow(p, vec3(0.0), j); pr = t; }
        o = s * length(v); }`,
    { tDepth: this.A.depthTexture, uProj: this.proj, tSunShadow: { value: null }, uSunMats: s.sunMats, uSunCasc: s.sunCasc, uCam: M4(), uCamPos: s.cameraPos, uFrame: common.uFrame }, { defines: { VSTEPS: Math.max(1, q.volSteps) }, name: 'haces' });
    p.volBlur = new FullPass(/* glsl */`in vec2 vUv; out float o; uniform sampler2D tV; void main(){ vec2 px = 1.0/vec2(textureSize(tV,0)); float s = 0.0; for (int y=-1;y<=2;y++) for (int x=-1;x<=2;x++) s += texture(tV, vUv+(vec2(x,y)-0.5)*px).r; o = s/16.0; }`, { tV: this.vol.texture }, { name: 'haces blur' });
    p.volAdd = new FullPass(/* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tV; uniform vec4 uProj; uniform vec3 uSunVS, uSunC; uniform float uK;
      void main(){ float mu = dot(normalize(vec3((vUv*2.0-1.0)*uProj.xy, -1.0)), uSunVS); float g = 0.72; float ph = (1.0-g*g)/(12.566*pow(1.0+g*g-2.0*g*mu, 1.5)) + 0.002;
        o = vec4(uSunC * (1.0-exp(-texture(tV, vUv).r*0.0028)) * ph * uK, 0.0); }`, { tV: this.vol2.texture, uProj: this.proj, uSunVS: sunVS, uSunC: s.sunColor, uK: LOOK.haces.k }, { blending: THREE.AdditiveBlending, name: 'haces sumar' });

    // TAA con reescalado: muestras a resolucion de dibujo, historia a resolucion de salida
    p.taa = new FullPass(LUM + /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tC, tH, tV; uniform highp sampler2D tDepth; uniform vec2 uR, uO, uJ; uniform float uReset, uGamma;
      vec3 enc(vec3 c){ c = c/(1.0+max(c.r,max(c.g,c.b))); return vec3(0.25*c.r+0.5*c.g+0.25*c.b, 0.5*c.r-0.5*c.b, -0.25*c.r+0.5*c.g-0.25*c.b); }
      vec3 dec(vec3 y){ vec3 c = max(vec3(0.0), vec3(y.x+y.y-y.z, y.x+y.z, y.x-y.y-y.z)); return c/max(1e-4, 1.0-max(c.r,max(c.g,c.b))); }
      vec3 hist(vec2 uv){ // Catmull-Rom de 5 lecturas
        vec2 p = uv*uO, c = floor(p-0.5)+0.5, f = p-c; vec2 w0 = f*(-0.5+f*(1.0-0.5*f)), w1 = 1.0+f*f*(-2.5+1.5*f), w2 = f*(0.5+f*(2.0-1.5*f)), w3 = f*f*(-0.5+0.5*f), w12 = w1+w2;
        vec2 t0 = (c-1.0)/uO, t3 = (c+2.0)/uO, t12 = (c+w2/w12)/uO; float a = w12.x*w0.y, b = w0.x*w12.y, m = w12.x*w12.y, d = w3.x*w12.y, e = w12.x*w3.y;
        vec3 s = texture(tH,vec2(t12.x,t0.y)).rgb*a + texture(tH,vec2(t0.x,t12.y)).rgb*b + texture(tH,t12).rgb*m + texture(tH,vec2(t3.x,t12.y)).rgb*d + texture(tH,vec2(t12.x,t3.y)).rgb*e; return max(vec3(0.0), s/(a+b+m+d+e)); }
      void main(){
        vec2 pj = vUv*uR + uJ, c = floor(pj)+0.5; ivec2 ic = ivec2(c), mx = ivec2(uR)-1; vec3 m1 = vec3(0.0), m2 = m1, cur = m1, mn = vec3(9.0), mxc = vec3(-9.0); float ws = 0.0, wm = 0.0, zb = 2.0; ivec2 best = ic;
        for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ ivec2 q = clamp(ic+ivec2(x,y), ivec2(0), mx); vec3 e = enc(texelFetch(tC,q,0).rgb); vec2 d = c+vec2(x,y)-pj; float w = exp(-2.6*dot(d,d)); cur += e*w; ws += w; wm = max(wm,w); m1 += e; m2 += e*e; mn = min(mn,e); mxc = max(mxc,e); float z = texelFetch(tDepth,q,0).r; if (z < zb) { zb = z; best = q; } }
        cur /= ws; m1 /= 9.0; vec3 sd = sqrt(max(vec3(0.0), m2/9.0-m1*m1));
        vec2 v = texelFetch(tV, best, 0).rg, hu = vUv - v; float mv = length(v*uO);
        if (uReset > 0.5 || hu != clamp(hu, 0.0, 1.0)) { o = vec4(dec(cur), 1.0); return; }
        vec3 h = enc(hist(hu)); float gm = mix(uGamma, 0.9, clamp(mv*0.25, 0.0, 1.0)); vec3 lo = max(mn, m1-sd*gm), hi = min(mxc, m1+sd*gm);
        // recorte hacia el centro de la vecindad
        vec3 ce = 0.5*(lo+hi), ex = 0.5*(hi-lo)+1e-4, dv = h-ce, u = abs(dv/ex); float mu = max(u.x, max(u.y,u.z)); if (mu > 1.0) h = ce + dv/mu;
        float a = mix(0.055, 0.11, clamp(mv*0.12, 0.0, 1.0)) * mix(0.45, 1.0, wm);
        o = vec4(dec(mix(h, cur, a)), 1.0); }`,
    { tC: this.B.texture, tH: null, tV: this.vel.texture, tDepth: this.B.depthTexture, uR: V2(), uO: V2(), uJ: V2(), uReset: 1, uGamma: 1.35 }, { name: 'taa' });

    // Motion blur (McGuire 2012 / Jimenez 2014). La velocidad maxima de cada baldosa y sus vecinas dice hasta donde puede
    // llegar una estela, asi el fondo quieto tambien recibe la de un tronco que pasa. Dos pases sin ruido: el primero
    // reparte MBS muestras y el segundo rellena los huecos entre ellas.
    p.tile = new FullPass(/* glsl */`out vec2 o; uniform sampler2D tV; uniform int uT;
      void main(){ ivec2 a = ivec2(gl_FragCoord.xy)*uT, m = min(a+uT, textureSize(tV,0)); vec2 asp = vec2(textureSize(tV,0)), b = vec2(0.0); float l = -1.0;
        for (int y=a.y;y<m.y;y++) for (int x=a.x;x<m.x;x++){ vec2 v = texelFetch(tV, ivec2(x,y), 0).rg, q = v*asp; float d = dot(q,q); if (d > l) { l = d; b = v; } }
        o = b; }`, { tV: this.vel.texture, uT: 16 }, { name: 'velocidad baldosas' });
    p.near = new FullPass(/* glsl */`out vec2 o; uniform sampler2D tV; uniform vec2 uR;
      void main(){ ivec2 c = ivec2(gl_FragCoord.xy), m = textureSize(tV,0)-1; vec2 b = vec2(0.0); float l = -1.0;
        for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 v = texelFetch(tV, clamp(c+ivec2(x,y), ivec2(0), m), 0).rg, q = v*uR; float d = dot(q,q); if (d > l) { l = d; b = v; } }
        o = b; }`, { tV: this.tile.texture, uR: V2() }, { name: 'velocidad vecinas' });
    const MB = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tC, tV, tN; uniform vec2 uO, uN; uniform float uK;
      vec2 lim(vec2 v){ v *= uK; float l = length(v*uO), m = uO.y*0.035; return l > m ? v*(m/l) : v; }
      float ext(vec2 v){ return length(lim(v)*uO)*0.5; } // alcance de la estela a cada lado, en pixeles\n`;
    const mbU = () => ({ tC: null, tV: this.vel.texture, tN: this.near.texture, uO: V2(), uN: V2(), uK: 0 }), pairs = Math.max(1, q.mbSamples >> 1);
    p.mb = new FullPass(MB + /* glsl */`
      void main(){ vec3 c = texture(tC, vUv).rgb; vec2 vn = lim(texture(tN, vUv*uN).rg);
        if (length(vn*uO) < 1.2) { o = vec4(c, 0.0); return; }
        vec4 v0 = texture(tV, vUv); float l0 = ext(v0.rg), w = 0.0; vec2 vc = mix(vn, lim(v0.rg), smoothstep(0.5, 1.5, l0)); vec3 s = vec3(0.0);
        for (int i=0;i<PAIRS;i++){ vec2 d = ((i&1)==0 ? vn : vc)*((float(i)+0.5)/float(PAIRS)*0.5); float r = length(d*uO);
          vec4 a = texture(tV, vUv+d), b = texture(tV, vUv-d); float la = ext(a.rg), lb = ext(b.rg);
          // delante del pixel manda la estela de la muestra; detras, la del propio pixel (deja ver el fondo)
          vec4 f = clamp(1.0 - vec4(a.b-v0.b, v0.b-a.b, b.b-v0.b, v0.b-b.b)/(0.03*v0.b+0.08), 0.0, 1.0);
          vec3 e = clamp(vec3(la, lb, l0) - r + 1.0, 0.0, 1.0);
          float wa = max(f.x*e.x, f.y*e.z), wb = max(f.z*e.y, f.w*e.z);
          bool m1 = a.b > b.b, m2 = lb > la; if (m1 && m2) wa = wb; else if (!m1 && !m2) wb = wa; // espejo (Jimenez): sin halos junto al coche
          s += texture(tC, vUv+d).rgb*wa + texture(tC, vUv-d).rgb*wb; w += wa + wb; }
        float n = 1.0/float(2*PAIRS); o = vec4(s*n + c*(1.0 - w*n), w*n); }`, mbU(), { defines: { PAIRS: pairs }, name: 'motion blur' });
    p.mb2 = new FullPass(MB + /* glsl */`
      void main(){ vec4 c = texture(tC, vUv); o = vec4(c.rgb, 1.0); if (c.a < 0.02) return;
        vec2 v0 = texture(tV, vUv).rg, d = mix(lim(texture(tN, vUv*uN).rg), lim(v0), smoothstep(0.5, 1.5, ext(v0)))/float(2*PAIRS); float w = 1.0; vec3 s = c.rgb;
        for (int i=0;i<4;i++){ vec4 t = texture(tC, vUv + d*(float(i)*0.5 - 0.75 + (i > 1 ? 0.25 : -0.25))); float g = clamp(t.a*5.0, 0.0, 1.0); s += t.rgb*g; w += g; }
        o = vec4(s/w, 1.0); }`, mbU(), { defines: { PAIRS: pairs }, name: 'motion blur relleno' });

    // desenfoque de profundidad opcional (garaje, foto): effects.dof 0..1, effects.focus en metros
    p.dof = new FullPass(linZ + IGN + /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform highp sampler2D tDepth; uniform vec2 uO; uniform float uAmt, uFocus;
      float coc(vec2 u){ float z = min(linZ(texture(tDepth,u).r), 400.0); return clamp((z-uFocus)/z, -1.0, 1.0)*uAmt*uO.y*0.016; }
      void main(){ float c0 = coc(vUv), mx = uAmt*uO.y*0.016, w = 1.0, ph = ign(gl_FragCoord.xy)*6.2831853; vec3 s = texture(tC,vUv).rgb;
        for (int i=0;i<40;i++){ float r = sqrt((float(i)+0.5)/40.0)*mx, a = float(i)*2.3999632+ph; vec2 u = vUv+vec2(cos(a),sin(a))*r/uO; float c = coc(u); float k = c > c0 ? min(abs(c), abs(c0)*1.6) : abs(c); float g = smoothstep(r-1.0, r+0.5, k); vec3 t = texture(tC,u).rgb; g *= 1.0+min(4.0, dot(t,vec3(0.15))); s += t*g; w += g; }
        o = vec4(s/w,1.0); }`, { tC: null, tDepth: this.B.depthTexture, uProj: this.proj, uO: V2(), uAmt: 0, uFocus: 6 }, { name: 'dof' });

    p.down = new FullPass(LUM + /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform vec2 uPx; uniform float uK;
      vec3 T(float x, float y){ return texture(tC, vUv+vec2(x,y)*uPx).rgb; }
      vec3 kw(vec3 c){ return c / (1.0 + uK*lum(c)); }
      void main(){ vec3 a=T(-2.,2.),b=T(0.,2.),c=T(2.,2.),d=T(-2.,0.),e=T(0.,0.),f=T(2.,0.),g=T(-2.,-2.),h=T(0.,-2.),i=T(2.,-2.),j=T(-1.,1.),k=T(1.,1.),l=T(-1.,-1.),m=T(1.,-1.);
        vec3 s = kw((j+k+l+m)*0.25)*0.5 + (kw((a+b+d+e)*0.25)+kw((b+c+e+f)*0.25)+kw((d+e+g+h)*0.25)+kw((e+f+h+i)*0.25))*0.125; o = vec4(min(s, vec3(60.0)), 1.0); }`, { tC: null, uPx: V2(), uK: 0 }, { name: 'bloom abajo' });
    p.upp = new FullPass(/* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tC, tB; uniform vec2 uPx; uniform float uK;
      void main(){ vec3 s = texture(tC,vUv).rgb*4.0; s += (texture(tC,vUv+vec2(uPx.x,0.)).rgb+texture(tC,vUv-vec2(uPx.x,0.)).rgb+texture(tC,vUv+vec2(0.,uPx.y)).rgb+texture(tC,vUv-vec2(0.,uPx.y)).rgb)*2.0;
        s += texture(tC,vUv+uPx).rgb+texture(tC,vUv-uPx).rgb+texture(tC,vUv+vec2(uPx.x,-uPx.y)).rgb+texture(tC,vUv+vec2(-uPx.x,uPx.y)).rgb; o = vec4(mix(texture(tB,vUv).rgb, s/16.0, uK), 1.0); }`, { tC: null, tB: null, uPx: V2(), uK: 0.62 }, { name: 'bloom arriba' });

    // exposicion: media logaritmica con peso central, rango corto (el ojo se adapta en el tunel)
    p.expo = new FullPass(LUM + /* glsl */`out vec4 o; uniform sampler2D tB, tP; uniform float uDt, uReset;
      void main(){ float s=0.0,w=0.0; for (int y=0;y<9;y++) for (int x=0;x<11;x++){ vec2 u = (vec2(x,y)+0.5)/vec2(11.0,9.0); float g = exp(-3.0*dot((u-vec2(0.5,0.42)), (u-vec2(0.5,0.42)))); s += g*log2(max(lum(texture(tB,u).rgb), 1e-3)); w += g; }
        float l = exp2(s/w), e = clamp(pow(${LOOK.expo?.clave ?? '0.62'}/l, ${LOOK.expo?.gamma ?? '0.55'}), ${LOOK.expo?.min ?? '0.62'}, ${LOOK.expo?.max ?? '2.6'}), p = texelFetch(tP, ivec2(0), 0).r; float k = e < p ? 2.6 : 1.3; o = vec4(uReset > 0.5 ? e : mix(p, e, 1.0-exp(-uDt*k))); }`, { tB: null, tP: null, uDt: 0.016, uReset: 1 }, { name: 'exposicion' });

    p.final = new FullPass(LUM + IGN + linZ + FINAL, {
      tC: null, tB: this.up[0].texture, tF: this.up[2].texture, tE: null, tDirt: this.dirt.texture, tDepth: this.B.depthTexture, uProj: this.proj, uO: V2(), uSun: new THREE.Vector3(), uFrame: common.uFrame, uTime: s.time,
      uExposure: s.exposure, uSpeed: 0, uDamage: 0, uFlash: 0, uWater: 0, uShake: 0, uFade: 0,
    }, { defines: { SHARP: q.sharpen, FLARE: q.flare ? 1 : 0 }, name: 'final' });
    return p;
  }

  /** Suciedad y gotas en la lente (procedural, una vez; se repite si se pierde el contexto). */
  makeDirt() {
    return new FullPass(/* glsl */`in vec2 vUv; out vec4 o; float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p = vUv*vec2(16.,9.); float s = 0.0;
        for (int k=0;k<4;k++){ float sc = 0.45*pow(1.9,float(k)); vec2 q = p*sc, c = floor(q); for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 g=c+vec2(x,y); float r=h(g+float(k)*17.); if (r>0.42) continue; vec2 o2=vec2(h(g+3.1),h(g+7.7)); float rad=0.08+0.30*h(g+1.3); float d=length(q-g-o2)/rad; float ring=smoothstep(1.,.86,d)*(0.35+0.65*smoothstep(0.5,1.0,d)); s += ring*(0.10+0.25*h(g+9.2)); } }
        float sm = n(p*vec2(.5,1.6)+n(p*.7)*2.)*n(p*3.); s += pow(sm,1.6)*0.55; s += smoothstep(.985,1.,n(p*22.))*.5; o = vec4(vec3(clamp(s,0.,1.)),1.); }`, {}, { name: 'suciedad' });
  }
  bake(p = this.makeDirt()) { p.to(this.r, this.dirt); p.dispose(); this.r.setRenderTarget(null); this.reset = this.first = true; }

  resize(outW, outH, scale) {
    const w = Math.max(16, Math.round(outW * scale)), h = Math.max(16, Math.round(outH * scale)), hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    this.w = w; this.h = h; const newOut = this.ow !== outW || this.oh !== outH; this.ow = outW; this.oh = outH;
    this.A.setSize(w, h); this.B.setSize(w, h); this.vel.setSize(w, h);
    for (const t of [this.half, this.ao, this.ao2]) t.setSize(hw, hh);
    for (const t of [this.vol, this.vol2]) t.setSize(Math.ceil(w / 3), Math.ceil(h / 3));
    const T = Math.ceil(h * 0.0175) + 1, tw = Math.ceil(w / T), th = Math.ceil(h / T); this.T = T; this.tile.setSize(tw, th); this.near.setSize(tw, th);
    if (newOut) {
      this.hist.forEach((t) => t.setSize(outW, outH)); this.mb.setSize(outW, outH); this.mb2.setSize(outW, outH);
      this.bloom.forEach((t, i) => t.setSize(Math.max(2, outW >> (i + 1)), Math.max(2, outH >> (i + 1))));
      this.up.forEach((t, i) => t.setSize(this.bloom[i].width, this.bloom[i].height)); this.reset = true;
    }
    this.s.resolution.value.set(w, h);
  }

  /** Antes de dibujar la escena: desplazamiento subpixel y parametros de camara. */
  begin(cam, frame) {
    const n = (frame % 16) + 1, hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
    this.jitter.set(hal(n, 2) - 0.5, hal(n, 3) - 0.5);
    this.VP = (this.VP ?? new THREE.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); // sin desplazar
    const e = cam.projectionMatrix.elements; this.e8 = e[8]; this.e9 = e[9];
    e[8] -= (2 * this.jitter.x) / this.w; e[9] -= (2 * this.jitter.y) / this.h;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const ty = 1 / e[5]; this.proj.value.set(1 / e[0], ty, cam.near, cam.far);
    this.common.uFrame.value = frame;
    this.sunVS.value.copy(this.s.sunDir.value).transformDirection(cam.matrixWorldInverse);
  }
  endCamera(cam) { const e = cam.projectionMatrix.elements; e[8] = this.e8; e[9] = this.e9; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }

  /** Entre opacos y transparentes (lo llama el centinela). Deja B como destino. */
  middle() {
    const { r, p, q } = this;
    if (q.aoSlices > 0) {
      const f = this.common.uFrame.value; p.half.u.uOff.value.set(f & 1, (f >> 1) & 1); p.half.to(r, this.half);
      p.ao.u.uRes.value.set(this.ao.width, this.ao.height); p.ao.to(r, this.ao); p.aoX.to(r, this.ao2); p.aoY.to(r, this.ao);
    }
    p.compose.to(r, this.B);
    const gl = r.getContext(), a = r.properties.get(this.A).__webglFramebuffer, b = r.properties.get(this.B).__webglFramebuffer;
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, a); r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b);
    gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    r.setRenderTarget(this.B);
  }

  /** Cajas orientadas de los objetos moviles: [{ matrix (mundo), half: Vector3, center: Vector3 }] */
  setBoxes(list) { this.boxList = list; }

  finish(cam, dt, fx) {
    const { r, p, q } = this, inv = this._m.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse); // clip desplazado -> mundo
    const pos = cam.matrixWorld.elements, cut = this.reset || Math.hypot(pos[12] - this.prevCam.x, pos[13] - this.prevCam.y, pos[14] - this.prevCam.z) > 9 || (pos[8] * this.prevDir.x + pos[9] * this.prevDir.y + pos[10] * this.prevDir.z) < 0.8;
    this.prevCam.set(pos[12], pos[13], pos[14]); this.prevDir.set(pos[8], pos[9], pos[10]);
    if (cut || this.first) this.prevVP.copy(this.VP);
    const v = p.vel.u; v.uPrev.value.multiplyMatrices(this.prevVP, inv); v.uJit.value.set(this.jitter.x / this.w, this.jitter.y / this.h);
    let n = 0; const list = this.boxList;
    if (list) for (let i = 0; i < list.length && n < MAX_BOXES; i++) {
      const b = list[i]; if (!b.prev) { b.prev = new THREE.Matrix4().copy(b.matrix); }
      this._t.copy(b.matrix).multiply(this._n.makeTranslation(b.center)); v.uBoxIn.value[n].copy(this._t).invert().multiply(inv);
      v.uBoxOut.value[n].multiplyMatrices(this.prevVP, this._t.copy(b.prev).multiply(this._n)); v.uBoxH.value[n].copy(b.half); b.prev.copy(b.matrix); n++;
    }
    v.uN.value = n; p.vel.to(r, this.vel);

    if (q.volSteps > 0) {
      const u = p.vol.u; u.tSunShadow.value = this.sun.shadow.map.depthTexture; u.uCam.value.copy(cam.matrixWorld);
      p.vol.to(r, this.vol); p.volBlur.to(r, this.vol2); p.volAdd.to(r, this.B);
    }
    // --- TAA
    const src = this.hist[this.flip], dst = this.hist[(this.flip ^= 1)], t = p.taa.u;
    t.tH.value = src.texture; t.uR.value.set(this.w, this.h); t.uO.value.set(this.ow, this.oh); t.uJ.value.copy(this.jitter); t.uReset.value = cut ? 1 : 0; p.taa.to(r, dst);
    let img = dst;
    // --- motion blur: obturador de ~180 grados que se abre con la velocidad; normalizado a 60 Hz
    const k = (0.35 + 0.55 * fx.speed) * Math.min(1.5, dt > 1e-4 ? 1 / 60 / dt : 0);
    if (q.mbSamples > 0 && k > 0 && !cut) {
      p.tile.u.uT.value = this.T; p.tile.to(r, this.tile); p.near.u.uR.value.set(this.w, this.h); p.near.to(r, this.near);
      for (const m of [p.mb, p.mb2]) { m.u.uO.value.set(this.ow, this.oh); m.u.uN.value.set(this.w / this.T / this.tile.width, this.h / this.T / this.tile.height); m.u.uK.value = k; }
      p.mb.u.tC.value = dst.texture; p.mb.to(r, this.mb); p.mb2.u.tC.value = this.mb.texture; p.mb2.to(r, this.mb2); img = this.mb2;
    }
    if (fx.dof > 0.01) { const b = p.dof.u, out = this.mb; b.tC.value = img.texture; b.uO.value.set(this.ow, this.oh); b.uAmt.value = fx.dof; b.uFocus.value = fx.focus; p.dof.to(r, out); img = out; }
    // --- bloom
    const d = p.down.u; let from = img;
    for (let i = 0; i < this.bloom.length; i++) { d.tC.value = from.texture; d.uPx.value.set(1 / from.width, 1 / from.height); d.uK.value = i === 0 ? 0.12 : 0; p.down.to(r, this.bloom[i]); from = this.bloom[i]; }
    const ub = p.upp.u;
    for (let i = this.up.length - 1; i >= 0; i--) { ub.tC.value = from.texture; ub.tB.value = this.bloom[i].texture; ub.uPx.value.set(1 / from.width, 1 / from.height); p.upp.to(r, this.up[i]); from = this.up[i]; }
    const ex = p.expo.u, e0 = this.expo[this.flip], e1 = this.expo[this.flip ^ 1];
    ex.tB.value = this.bloom[5].texture; ex.tP.value = e1.texture; ex.uDt.value = Math.min(0.1, dt || 0.016); ex.uReset.value = this.reset ? 1 : 0; p.expo.to(r, e0);
    // --- final
    const f = p.final.u; f.tC.value = img.texture; f.tE.value = e0.texture; f.uO.value.set(this.ow, this.oh);
    this._size.copy(this.s.sunDir.value).transformDirection(cam.matrixWorldInverse); // sol en pantalla
    f.uSun.value.set((this._size.x / -this._size.z / this.proj.value.x) * 0.5 + 0.5, (this._size.y / -this._size.z / this.proj.value.y) * 0.5 + 0.5, this._size.z < 0 ? 1 : 0);
    f.uSpeed.value = fx.speed; f.uDamage.value = fx.damage; f.uFlash.value = fx.flash; f.uWater.value = fx.underwater; f.uShake.value = fx.shake; f.uFade.value = fx.fade;
    this.onBeforePresent?.(); // la consulta de tiempo no debe incluir la espera de presentacion
    p.final.to(r, null);
    this.prevVP.copy(this.VP); this.reset = false; this.first = false;
  }
}

const G = LOOK.grada;
/** Gradacion: la de siempre o, si el mapa trae LOOK.grada, la suya: { gamma, guany, genoll, sostre, ombra, calid, cian, sat, local }. Hacen falta todos. */
const GRADA = G ? /* glsl */`  // --- gradacion de la nieve, en espacio AgX: contraste con hombro (el blanco no se corta), sombra azul limpia (ni petroleo ni cian) y lo calido, calido
  c = pow(max(c, vec3(0.0)), vec3(${f(G.gamma)})) * ${f(G.guany)}; c = min(c, ${f(G.genoll)}) + ${f(G.sostre - G.genoll)} * (1.0 - exp(-max(c - ${f(G.genoll)}, 0.0) / ${f(G.sostre - G.genoll)}));
  float l = lum(c), mxc = max(c.r,max(c.g,c.b)), stn = (mxc-min(c.r,min(c.g,c.b)))/max(mxc,1e-3), hi = smoothstep(0.45, 0.95, l), viu = smoothstep(0.30, 0.65, stn); // viu: los colores vivos no se tinen
  c += smoothstep(0.02, 0.20, l)*(1.0-smoothstep(0.25, 0.60, l))*(1.0-viu)*${v3(G.ombra)}; c.g -= ${f(G.cian)} * max(0.0, c.g - 0.5*(c.r+c.b)) * step(c.r, c.b) * (1.0-viu); c *= mix(vec3(1.0), ${v3(LOOK.altes)}, hi);
  c *= mix(vec3(1.0), ${v3(G.calid)}, smoothstep(0.10, 0.34, (c.r - c.b) / max(c.r, 1e-3)));
  l = lum(c); c = max(vec3(0.0), mix(vec3(l), c, ${f(G.sat)} - 0.20*hi));
` : /* glsl */`  // --- gradacion en espacio AgX: contraste, sombras azul petroleo, luces ambar
  float l = lum(c); c = pow(c, vec3(1.52)) * 1.22;
  float mxc = max(c.r,max(c.g,c.b)), stn = (mxc-min(c.r,min(c.g,c.b)))/max(mxc,1e-3); // los colores vivos no se tinen
  float sh = (1.0-smoothstep(0.0, 0.42, l))*(1.0-smoothstep(0.25,0.75,stn)), hi = smoothstep(0.45, 0.95, l);
  c += sh*${LOOK.ombra ? v3(LOOK.ombra) : 'vec3(-0.020, 0.003, 0.014)'}; c *= mix(vec3(1.0), ${LOOK.altes ? v3(LOOK.altes) : 'vec3(1.025, 1.0, 0.955)'}, hi);
  l = lum(c); c = max(vec3(0.0), mix(vec3(l), c, 1.26 - 0.20*hi));
`;
const FINAL = /* glsl */`
in vec2 vUv; out vec4 o;
uniform sampler2D tC, tB, tF, tE, tDirt; uniform highp sampler2D tDepth; uniform vec2 uO; uniform vec3 uSun;
uniform float uFrame, uTime, uExposure, uSpeed, uDamage, uFlash, uWater, uShake, uFade;
vec3 tm(vec3 c){ return c/(1.0+max(c.r,max(c.g,c.b))); } vec3 itm(vec3 c){ return c/max(1e-3, 1.0-max(c.r,max(c.g,c.b))); }
vec3 sharp(vec2 uv){ // RCAS simplificado en espacio comprimido: enfoca sin halos
  vec2 px = 1.0/uO; vec3 e = tm(texture(tC,uv).rgb), b = tm(texture(tC,uv+vec2(0.,px.y)).rgb), d = tm(texture(tC,uv-vec2(px.x,0.)).rgb), f = tm(texture(tC,uv+vec2(px.x,0.)).rgb), h = tm(texture(tC,uv-vec2(0.,px.y)).rgb);
  vec3 mn = min(min(b,d),min(f,h)), mx = max(max(b,d),max(f,h)); vec3 hm = max(-min(mn,e)/(4.0*mx+1e-4), (1.0-max(mx,e))/min(4.0*mn-4.0, -1e-4));
  float lobe = max(-0.1875, min(max(hm.r,max(hm.g,hm.b)), 0.0)) * SHARP; return itm(clamp((lobe*(b+d+f+h)+e)/(4.0*lobe+1.0), 0.0, 0.9995)); }
// AgX (Troy Sobotka; ajuste polinomico) con gradacion propia
vec3 agx(vec3 c){
  const mat3 I = mat3(0.842479062253094,0.0423282422610123,0.0423756549057051, 0.0784335999999992,0.878468636469772,0.0784336, 0.0792237451477643,0.0791661274605434,0.879142973793104);
  c = I*max(c,vec3(0.0)); c = clamp((log2(max(c,1e-10))+12.47393)/16.5, 0.0, 1.0); vec3 x2=c*c, x4=x2*x2;
  return 15.5*x4*x2 - 40.14*x4*c + 31.96*x4 - 6.868*x2*c + 0.4298*x2 + 0.1191*c - 0.00232; }
vec3 agxOut(vec3 c){ const mat3 O = mat3(1.19687900512017,-0.0528968517574562,-0.0529716355144438, -0.0980208811401368,1.15190312990417,-0.0980434501171241, -0.0990297440797205,-0.0989611768448433,1.15107367264116); return O*c; }
float hsh(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 uv = vUv, cc = uv-0.5; float asp = uO.x/uO.y, r2 = dot(cc*vec2(asp,1.0), cc*vec2(asp,1.0));
  if (uWater > 0.001) uv += uWater*vec2(sin(uv.y*17.0+uTime*2.3)+0.5*sin(uv.y*39.0-uTime*3.1), cos(uv.x*15.0+uTime*1.9))*0.0035;
  vec3 c = sharp(uv);
  float ca = (0.0007 + 0.0009*uSpeed*uSpeed + 0.006*uDamage + 0.006*uShake) * r2*2.2;
  if (ca > 0.0002) { c.r = mix(c.r, texture(tC, uv-cc*ca).r, 0.9); c.b = mix(c.b, texture(tC, uv+cc*ca).b, 0.9); }
  vec3 bl = texture(tB, uv).rgb; float dirt = texture(tDirt, vUv).r;
  c = mix(c, bl, 0.06 + 0.25*uWater) + bl*dirt*0.022;
  #if FLARE
  if (uSun.z > 0.5) { // reflejos internos muy tenues, solo si el sol esta en cuadro y no tapado
    vec2 s = uSun.xy; float edge = smoothstep(0.75, 0.35, length((s-0.5)*vec2(0.8,1.0))); if (edge > 0.0) {
      float occ = 0.0; for (int i=0;i<8;i++){ float a = float(i)*0.785; vec2 q = s+vec2(cos(a)/asp,sin(a))*0.012; if (q == clamp(q,0.0,1.0)) occ += step(1.0, texture(tDepth,q).r); else occ += 0.4; } occ *= edge/8.0;
      vec2 ax = s-0.5; vec3 g = vec3(0.0);
      for (int i=0;i<5;i++){ float k = -0.55+float(i)*-0.42 + (i==0?0.9:0.0), rad = 0.035+0.045*fract(float(i)*0.618+0.2); vec2 q = (uv-0.5-ax*k)*vec2(asp,1.0); float d = length(q)/rad;
        vec3 tint = 0.5+0.5*cos(6.283*(float(i)*0.21+vec3(0.0,0.33,0.62))); g += tint*smoothstep(1.0,0.82,d)*(0.35+0.65*smoothstep(0.3,1.0,d)); }
      vec2 h = (uv-s)*vec2(asp,1.0); float ang = atan(h.y,h.x), rr = length(h); float streak = exp(-abs(h.y)*150.0)*exp(-abs(h.x)*3.2)*0.10; float star = pow(abs(sin(ang*7.0+0.4)),40.0)*exp(-rr*13.0)*0.12;
      c += (g*0.012*vec3(1.0,0.72,0.42) + vec3(1.0,0.72,0.42)*(streak+star)) * occ * (1.0+dirt*2.0); } }
  #endif
  if (uWater > 0.001) { float z = linZ(texture(tDepth, uv).r); vec3 T = exp(-min(z,60.0)*vec3(0.42,0.13,0.10)); vec3 w = c*T + vec3(0.05,0.34,0.36)*(1.0-T); c = mix(c, w, uWater); }
  c *= uExposure * texelFetch(tE, ivec2(0), 0).r;
${G ? `  c *= exp2(${f(G.local)} * clamp(log2((lum(c) + 0.03) / (lum(texture(tF, uv).rgb) * uExposure * texelFetch(tE, ivec2(0), 0).r + 0.03)), -1.6, 1.6)); // contraste local contra el desenfoque ancho del bloom\n` : ''}  float vig = 1.0 - smoothstep(0.25, 1.25, r2)*0.42 - uSpeed*uSpeed*smoothstep(0.2,1.0,r2)*0.12; c *= vig;
  c += uFlash*uFlash*(uFlash*vec3(1.35,1.05,0.7) + bl*0.7); // fogonazo: solo a fuerza 1 se acerca al blanco
  c *= ${v3(LOOK.blancos)}; // balance de blancos: la luz ya es calida, no hace falta un filtro
  c = max(vec3(0.0), mix(vec3(lum(c)), c, 1.10));
  c = agx(c);
${GRADA}  if (uDamage > 0.001) { float e = smoothstep(0.12, 0.85, r2 + (hsh(floor(uv*uO/3.0))-0.5)*0.02); c = mix(c, vec3(lum(c))*vec3(1.0,0.86,0.80), uDamage*0.35); c = mix(c, vec3(0.42,0.05,0.05)*(0.25+0.75*l), e*uDamage*0.8); }
  c = agxOut(c); c = clamp(c, 0.0, 1.0);
  float g = hsh(gl_FragCoord.xy + mod(uFrame,61.0)*vec2(7.13,3.77)) + hsh(gl_FragCoord.yx + mod(uFrame,53.0)*5.31) - 1.0; c += g*(0.012*(1.0-0.6*lum(c)) + 0.002);
  o = vec4(clamp(c,0.0,1.0)*(1.0-uFade), 1.0);
}`;
