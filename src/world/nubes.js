// Mar de nubes sobre el valle, en el sitio que en Sitges ocupa el mar (main.js: solo en los mapas sin agua).
// Un unico pase a pantalla completa entre opacos y particulas: marcha unos pocos pasos por la capa de arriba (bultos con luz
// horneada) y lo de debajo lo cierra con la profundidad de la escena, asi que toca el terreno sin linea dura y lo que cae se
// hunde sin cortes. En el mismo pase va la neblina entre las filas de agujas. Aparte, jirones que suben por la garganta.
import * as THREE from 'three';
import { MOVIL } from '../core/device.js';
import { FullPass } from '../render/pass.js';
import { rng, clamp, lerp, fbm, smoothstep } from '../core/noise.js';

/** Cota media de la capa y bultos: por encima y por debajo de TOP no pasa nada fuera de UP / DN. */
const TOP = 42, UP = 13, DN = 14, L1 = 760, L2 = 2350, AMP = 26;
const f = (x) => { const s = String(x); return /[.e]/.test(s) ? s : s + '.0'; };

// ---------------------------------------------------------------- azulejo: R altura, G sol, B cielo visible, A hebras
const RUIDO = /* glsl */`
uint h1(uvec2 q){ q *= uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y)*2246822519u; return n ^ (n >> 14u); }
vec2 h2(ivec2 p, int m){ p = ((p % m) + m) % m; uint n = h1(uvec2(p) + uvec2(uint(m)*7u, 11u)); return vec2(float(n & 0xffffu), float(n >> 16u)) / 65535.0; }
float grad(vec2 p, int m){ p *= float(m); ivec2 i = ivec2(floor(p)); vec2 g = fract(p), u = g*g*g*(g*(g*6.0-15.0)+10.0);
  #define G(a,b) dot(h2(i+ivec2(a,b), m)*2.0-1.0, g-vec2(a,b))
  return mix(mix(G(0,0), G(1,0), u.x), mix(G(0,1), G(1,1), u.x), u.y); }
/* bultos redondos: minimo suave de distancias, sin aristas en el fondo de los surcos */
float bulto(vec2 p, int m){ p *= float(m); ivec2 i = ivec2(floor(p)); vec2 g = fract(p); float s = 0.0; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 r = vec2(x,y) + h2(i+ivec2(x,y), m) - g; s += exp(-7.0*dot(r,r)); } return clamp(log(s)/7.0 + 0.72, 0.0, 1.0); }
float fbm(vec2 p, int m){ float a = 0.5, s = 0.0; for (int i=0;i<5;i++) { s += a*grad(p, m); a *= 0.52; m *= 2; } return s; }
`;
const altura = RUIDO + /* glsl */`in vec2 vUv; out vec4 o;
void main(){ vec2 w = vec2(fbm(vUv+0.31, 4), fbm(vUv+0.77, 4)), p = vUv + w*0.045; float l = clamp(fbm(vUv+0.13, 3)*1.5+0.5, 0.0, 1.0);
  float h = bulto(p, 6)*0.46 + bulto(p+w*0.03, 13)*0.27 + bulto(p+w*0.03, 29)*0.14 + bulto(p, 61)*0.07 + bulto(p, 121)*0.035;
  h = clamp((h - 0.26)/0.36, 0.0, 1.0); h = mix(h*0.55 + 0.25, h, smoothstep(0.30, 0.62, l)); // calmas y zonas revueltas
  float e = fbm(vec2(vUv.x, vUv.y) + w*0.22, 7)*0.9 + 0.5; o = vec4(h, e, l, 1.0); }`;
const luz = (sun) => /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tH; const float L = ${f(L1)}, A = ${f(AMP)}; const vec3 SUN = vec3(${[sun.x, sun.y, sun.z].map(f).join(',')});
float H(vec2 u){ return textureLod(tH, u, 0.0).r*A; }
void main(){ vec4 c = textureLod(tH, vUv, 0.0); float h = c.r*A, e = 1.5/float(textureSize(tH,0).x), m = 2.0*e*L;
  vec3 n = normalize(vec3(H(vUv-vec2(e,0.0))-H(vUv+vec2(e,0.0)), m, H(vUv-vec2(0.0,e))-H(vUv+vec2(0.0,e))));
  vec2 s = normalize(SUN.xz); float k = SUN.y/length(SUN.xz), od = 0.0, st = 5.0, d = 0.0; // sombra blanda: grosor de nube que cruza el rayo
  for (int i=0;i<14;i++){ d += st; od += max(0.0, H(vUv + s*d/L) - (h + k*d))*st*0.010; st *= 1.18; }
  float g = clamp((dot(n, SUN) + 0.22)/1.22, 0.0, 1.0)*mix(exp(-od), 1.0, 0.12);
  float ao = 0.0, r = 7.0; for (int j=0;j<3;j++){ float q = 0.0; for (int i=0;i<8;i++){ float a = float(i)*0.7854 + float(j); q += H(vUv + vec2(cos(a), sin(a))*r/L); } ao += clamp((q/8.0 - h)/(r*0.32), -1.0, 1.0); r *= 2.6; }
  o = vec4(clamp(c.r, 0.0, 1.0), sqrt(g), clamp(0.62 - ao*0.26, 0.0, 1.0), clamp(c.g, 0.0, 1.0)); }`;

export function createNubes(ctx) {
  const R = ctx.render, r = ctx.renderer; if (!R?.uniforms || !r) return {};
  const T = ctx.track, LL = T.LLOC, u = R.uniforms, sun = ctx.sunDir, luces = R.luces, SIDE = MOVIL ? 512 : 1024;
  const tile = new THREE.WebGLRenderTarget(SIDE, SIDE, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: MOVIL ? 1 : 4 });
  tile.texture.name = 'nubes';
  function bake() {
    const old = r.getRenderTarget(), h = new THREE.WebGLRenderTarget(SIDE, SIDE, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    const a = new FullPass(altura, {}, { name: 'nubes altura' }), b = new FullPass(luz(sun), { tH: h.texture }, { name: 'nubes luz' });
    a.to(r, h); b.to(r, tile); r.setRenderTarget(old); a.dispose(); b.dispose(); h.dispose();
  }
  bake(); ctx.events.on?.('render:restored', bake);

  const sunC = luces.sol.map((c) => (c * 0.93) / Math.PI), amb = luces.cielo.map((c) => c * 0.62);
  const uniforms = {
    tNub: { value: tile.texture }, tDepth: u.tDepth, cameraNF: u.cameraNF, uInvP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Matrix3() }, uFase: { value: 0 }, uOff: { value: new THREE.Vector4() },
    uSol: { value: new THREE.Vector3(...sunC) }, uAmb: { value: new THREE.Vector3(...amb) }, uPix: { value: 0.001 }, resolution: u.resolution, uTime: u.time,
  };
  const comun = /* glsl */`
uniform sampler2D tNub; uniform vec4 uOff; uniform vec3 uSol, uAmb; uniform float uTime;
const vec3 SUN = vec3(${[sun.x, sun.y, sun.z].map(f).join(',')});
${R.glsl.fog}
/* luz de un punto de nube: sol horneado que se apaga hacia dentro, cielo segun lo hundido y brillo a contraluz */
vec3 nubLuz(float sol, float cielo, float hondo, float mu){
  float fase = 0.80 + 0.9*pow(max(mu, 0.0), 10.0) + 0.20*max(mu, 0.0);
  return uSol*(sol*sol*exp(-hondo*0.10)*fase) + mix(uAmb*vec3(0.80, 0.93, 1.10), uAmb*vec3(1.0, 1.0, 1.02), cielo)*(0.42 + 0.62*cielo)*mix(0.72, 1.0, exp(-hondo*0.05));
}`;
  const PASOS = MOVIL ? 4 : 12;
  const mat = new THREE.ShaderMaterial({
    name: 'nubes', transparent: true, depthWrite: !MOVIL, depthTest: !MOVIL, depthFunc: THREE.AlwaysDepth, uniforms,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'uniform mat4 uInvP; uniform mat3 uCam; varying vec3 vD; void main(){ vec4 a = uInvP*vec4(position.xy, 1.0, 1.0); vec3 v = a.xyz/a.w; vD = uCam*(v/-v.z); gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
uniform highp sampler2D tDepth; uniform vec2 cameraNF; uniform float uFase, uPix; varying vec3 vD;
${comun}
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
/* cota de la nube en p; s = sol, cielo, hebras */
float capa(vec2 p, float t, out vec3 s){
  float g = log2(max(1.0, t*uPix*${f(MOVIL ? 2.2 : 2.6)}*${f(SIDE / L1)}));
  vec4 a = textureLod(tNub, (p + uOff.xy)/${f(L1)}, g), b = textureLod(tNub, (p.yx*vec2(1.0,-1.0) + uOff.zw)/${f(L2)}, max(0.0, g - 1.63));
  s = vec3(a.g, a.b*mix(0.75, 1.15, b.r), a.a);
  return ${f(TOP)} + (a.r - 0.55)*${f(AMP * 0.70)} + (b.r - 0.55)*${f(AMP * 0.55)};
}
void main(){
  float len = length(vD); vec3 rd = vD/len; float ro = cameraPosition.y, d = texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r;
  float tS = d >= 1.0 ? 1e6 : cameraNF.x*cameraNF.y/(cameraNF.y - d*(cameraNF.y - cameraNF.x))*len, mu = dot(rd, SUN);
  vec4 o = vec4(0.0); float tN = tS;
  // ---- neblina entre las filas de agujas: solo cuenta el tramo del rayo que pasa por detras de la primera
  if (d < 1.0) { vec3 q = cameraPosition + rd*tS; float zw = ${f(LL?.niebla?.z ?? -165)}, l = q.z < zw ? tS*(zw - q.z)/max(1.0, max(cameraPosition.z, zw) - q.z) : 0.0;
    if (l > 0.0) { float alto = exp(-max(0.0, q.y - 118.0)/88.0), vela = textureLod(tNub, vec2(q.x + uTime*1.3, q.y*2.6 + q.z*0.4)/620.0, 2.0).a;
      float a = 1.0 - exp(-l*0.0030*alto*(0.45 + 1.1*vela)); vec3 c = mrHorizon(dot(normalize(vec3(rd.x, 0.0, rd.z)), SUN))*vec3(0.98, 1.0, 1.04) + uSol*0.055; o = vec4(c*a, a)*mrSkyVis(cameraPosition); } }
  // ---- mar de nubes
  const float YT = ${f(TOP + UP)}, YM = ${f(TOP - DN)};
  float iy = 1.0/(abs(rd.y) < 1e-4 ? -1e-4 : rd.y), a0 = (YT - ro)*iy, b0 = (YM - ro)*iy, t0 = max(0.0, min(a0, b0)), t1 = max(a0, b0);
  if (ro < YM) { t0 = rd.y > 0.0 ? b0 : 1e6; t1 = rd.y > 0.0 ? a0 : 1e6; }
  bool baja = rd.y < 0.0; float T = 1.0, tm = 0.0, w = 0.0; vec3 L = vec3(0.0), s = vec3(0.6, 0.6, 0.5);
  if (ro < YM) { // camara dentro o debajo: solo niebla hasta salir por arriba o topar con algo
    T = exp(-min(t0, tS)*0.030); L = (uAmb*0.62 + uSol*0.20)*(1.0 - T); w = 1.0 - T; tm = w*min(12.0, tS);
  }
  if (t1 > t0 && t0 < min(tS, 14000.0) && T > 0.02) {
    t1 = min(t1, t0 + 2600.0); float fin = min(t1, tS), dt = (fin - t0)/float(PASOS), j = fract(ign(gl_FragCoord.xy) + uFase), hondo = 0.0, tp = t0, hp = 0.0; bool fuera = true;
    for (int i=0;i<PASOS;i++) {
      float t = t0 + (float(i) + j)*dt; vec3 p = cameraPosition + rd*t; float H = capa(p.xz, t, s), h = H - p.y; if (h <= 0.0) { hp = h; tp = t; continue; } hondo = h;
      if (fuera) { fuera = false; if (hp < 0.0) { t = mix(tp, t, hp/(hp - h)); capa(cameraPosition.xz + rd.xz*t, t, s); h *= 0.35; } } // el corte exacto con el bulto: sin esto la silueta baila con el paso
      float a = 1.0 - exp(-min(hondo*0.32, 1.0)*(0.045 + 0.05*s.z)*dt); L += T*a*nubLuz(s.x, s.y, h, mu); w += T*a; tm += T*a*t; T *= 1.0 - a; if (T < 0.015) { T = 0.0; break; }
    }
    if (baja && T > 0.0 && tS > t1) { float a = 1.0 - exp(-(tS - t1)*0.075); L += T*a*nubLuz(s.x, s.y, max(hondo, 4.0), mu); w += T*a; tm += T*a*t1; T *= 1.0 - a; }
  }
  float A = 1.0 - T;
  if (A > 0.004) { tm /= max(w, 1e-4); vec3 p = cameraPosition + rd*tm, Tf, S = mrInscatter(p, Tf); L = L*Tf + S*A; o = vec4(L + o.rgb*T, A + o.a*T); if (A > 0.5) tN = min(tN, tm); }
  if (o.a < 0.004) discard;
  gl_FragColor = o;
  ${MOVIL ? '' : 'gl_FragDepth = tN >= tS ? d : cameraNF.y*(tN/len - cameraNF.x)/(tN/len*(cameraNF.y - cameraNF.x)); // que la velocidad y el desenfoque vean la nube'}
}`,
    defines: { PASOS },
  });
  const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mar = new THREE.Mesh(tri, mat); mar.frustumCulled = false; mar.renderOrder = 8; mar.name = 'nubes'; mar.castShadow = false;
  mar.onBeforeRender = (_, __, cam) => { uniforms.uInvP.value.copy(cam.projectionMatrixInverse); uniforms.uCam.value.setFromMatrix4(cam.matrixWorld); uniforms.uPix.value = (2 * cam.projectionMatrixInverse.elements[5]) / u.resolution.value.y; };

  const group = new THREE.Group(); group.name = 'nubes'; group.add(mar, jirones(ctx, comun, uniforms), islas(ctx)); group.userData.noShadow = true;
  ctx.scene.add(group); R.registerObject?.(group);
  let n = 0;
  return {
    group, tile: tile.texture, TOP,
    lateUpdate() {
      const t = ctx.time.t; uniforms.uFase.value = (++n * 0.61803398875) % 1;
      uniforms.uOff.value.set((-t * 1.5) % L1, (t * 0.9) % L1, (t * 0.5) % L2, (-t * 1.1) % L2); // dos derivas: los bultos cambian al cruzarse
    },
  };
}

/** Cerros del llano que asoman de la capa: [x, z, radio, cota, alargado, giro]. Una sola malla opaca: la nube los corta sola con la profundidad. */
const CERROS = [[-150, 860, 210, 76, 1.9, 0.3], [330, 1240, 260, 88, 2.3, -0.2], [760, 900, 170, 68, 1.6, 0.7], [-620, 1280, 300, 96, 2.0, 0.1], [1180, 1560, 340, 104, 2.4, -0.5], [60, 1900, 380, 108, 2.6, 0.2], [-1240, 1050, 260, 84, 1.8, 0.9], [1640, 820, 280, 92, 2.0, 1.1], [-980, 2150, 420, 124, 2.5, -0.3], [1980, 1900, 460, 132, 2.2, 0.4]];
function islas(ctx) {
  const nr = MOVIL ? 7 : 16, ns = MOVIL ? 18 : 44, P = [], C = [], I = [];
  for (const [x0, z0, r, top, largo, giro] of CERROS) {
    const b = P.length / 3, ca = Math.cos(giro), sa = Math.sin(giro);
    for (let i = 0; i <= nr; i++) for (let j = 0; j <= ns; j++) {
      const a = ((j % ns) / ns) * Math.PI * 2, k = i / nr, u = Math.cos(a) * k * r * largo, v = Math.sin(a) * k * r, x = x0 + u * ca - v * sa, z = z0 + u * sa + v * ca;
      const lomo = fbm(x / 150, z / 150, 4, 31), copa = fbm(x / 17, z / 17, 2, 32), y = lerp(14, top, Math.pow(1 - smoothstep(0, 1, k), 1.15)) * (1 + 0.42 * (lomo - 0.5) * (1 - k * 0.5)) + copa * 5;
      P.push(x, y, z); const t = 0.55 + 0.75 * copa; C.push(0.052 * t, 0.068 * t, 0.034 * t); // encinar visto de lejos
      if (i && j) { const q = b + i * (ns + 1) + j, p = q - ns - 1; I.push(p - 1, p, q, p - 1, q, q - 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'nubes.cerros', vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide })); o.name = 'nubes.cerros'; o.castShadow = false; o.userData.noShadow = true; o.matrixAutoUpdate = false; return o;
}

/** Jirones: unos pocos planos blandos de cara a la camara. aP: xyz de salida y tamano; aV: hacia donde van en su vida; aS: semilla, periodo, fuerza, forma. */
function jirones(ctx, comun, base) {
  const T = ctx.track, LL = T.LLOC, q = rng(4711), P = [], V = [], S = [], add = (x, y, z, w, dx, dy, dz, per, k, forma) => { P.push(x, y, z, w); V.push(dx, dy, dz); S.push(q(), per, k, forma); }, r = (a, b) => a + (b - a) * q();
  const eje = (z) => { let s = 0, w = 0; for (let x = -40; x <= 150; x += 5) { const g = LL.gorge(x, z); s += g * x; w += g; } return w > 0.2 ? s / w : 48; };
  if (LL?.gorge) for (let i = 0, n = MOVIL ? 6 : 15; i < n; i++) { // garganta: del borde de la capa hacia arriba, por debajo del viaducto
    const z = r(150, 235), c = eje(Math.min(z, 190)) + r(-34, 34); add(c, r(41, 47), z, r(26, 54), r(-16, 16), r(10, 26), -r(60, 105), r(48, 90), r(0.20, 0.40), r(0.35, 0.6));
  }
  if (LL?.edgeZ) for (let i = 0, n = MOVIL ? 6 : 16; i < n; i++) { // al pie del cortado de la cornisa
    const x = lerp(-640, 690, (i + q()) / n), z = LL.edgeZ(x) + r(34, 80); add(x, r(43, 50), z, r(40, 80), r(-26, 40), r(4, 13), -r(4, 24), r(60, 110), r(0.26, 0.46), r(0.25, 0.42));
  }
  if (LL?.footZ) for (let i = 0, n = MOVIL ? 4 : 11; i < n; i++) { // canales entre agujas
    const x = lerp(-600, 760, (i + q()) / n), z = LL.footZ(x) - r(38, 150), y = clamp(T.heightAt(x, z), 120, 240); add(x, y + r(6, 22), z, r(46, 92), r(14, 44), r(6, 20), r(-8, 8), r(70, 130), r(0.16, 0.30), r(0.3, 0.5));
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(V), 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(S), 4)); g.instanceCount = S.length / 4;
  const m = new THREE.ShaderMaterial({
    name: 'nubes.jirones', transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: base,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`attribute vec4 aP, aS; attribute vec3 aV; varying vec2 vQ; varying vec4 vK; varying vec3 vS, vT, vC; varying float vZ;
${comun}
void main(){
  float a = fract(aS.x + uTime/aS.y); vec3 c = aP.xyz + aV*a; float w = aP.w*(0.75 + 0.5*a); vec3 d = c - cameraPosition; float l = length(d); d /= l;
  vec3 x = normalize(vec3(-d.z, 0.0, d.x)), p = c + x*position.x*w + vec3(0.0, 1.0, 0.0)*position.y*w*aS.w;
  float k = aS.z*smoothstep(0.0, 0.22, a)*smoothstep(1.0, 0.62, a)*smoothstep(12.0, 45.0, l)*smoothstep(2600.0, 1500.0, l);
  vQ = position.xy; vK = vec4(aS.x*7.0, k, w, a); vS = mrInscatter(c, vT); float mu = dot(d, SUN); vC = uSol*(0.42 + 1.3*pow(max(mu, 0.0), 6.0)) + uAmb*0.72;
  vec4 v = viewMatrix*vec4(p, 1.0); vZ = -v.z; gl_Position = k < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix*v;
}`,
    fragmentShader: /* glsl */`uniform sampler2D tNub; uniform highp sampler2D tDepth; uniform vec2 cameraNF; uniform float uTime; varying vec2 vQ; varying vec4 vK; varying vec3 vS, vT, vC; varying float vZ;
void main(){
  float r2 = dot(vQ, vQ); if (r2 > 1.0) discard; vec2 q = vQ*vec2(1.0, 0.5)*0.055 + vec2(vK.x*0.37, vK.x*0.71);
  float n = texture2D(tNub, q + vec2(uTime*0.00050, -uTime*0.00022)).a*0.62 + texture2D(tNub, q*2.7 - vec2(uTime*0.0011, 0.0)).a*0.38;
  float a = smoothstep(0.30 + 0.34*r2, 0.86, n + 0.34*(1.0 - r2))*(1.0 - r2)*vK.y*1.6; if (a < 0.003) discard;
  float d = texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r; a *= clamp((cameraNF.x*cameraNF.y/(cameraNF.y - d*(cameraNF.y - cameraNF.x)) - vZ)/14.0, 0.0, 1.0);
  a = min(a, 0.85); gl_FragColor = vec4((vC*(0.80 + 0.35*n)*vT + vS)*a, a);
}`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; o.name = 'nubes.jirones'; o.castShadow = false; return o;
}
