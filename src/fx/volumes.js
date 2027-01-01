// Particulas volumetricas (humo, polvo, fuego, explosiones, rociones): un solo draw call, ordenadas de lejos a cerca.
// La trayectoria es analitica (posicion = f(edad)), asi que la CPU solo decide el orden y sube las vivas.
// Iluminacion de 6 direcciones horneada en flipbooks (ver tools/blender/fx_flipbooks.py): el contraluz sale solo.
import * as THREE from 'three';
import { lightGLSL, softGLSL } from './shared.js';
import { DEF } from '../core/track.js';
import { MOVIL } from '../core/device.js';

const NEU = !!DEF.neu; // solo los mapas nevados cambian el texto de los sombreadores

const STRIDE = 24;
export const KIND = { puff: 0, explosion: 1, flame: 2, liquid: 3 };

const vert = (s) => /* glsl */`
attribute vec4 aA, aB, aC, aD, aE, aF; // p0+nacimiento, v0+vida, tam0 tam1 giro vgiro, color+opacidad, freno gravedad semilla tipo, fotograma nfot emision sol
uniform float uTime; uniform vec3 uWind;
${lightGLSL}
${s.vis}
varying vec2 vUv; varying vec4 vCol; varying vec4 vFrame; varying vec3 vSun; varying vec3 vT, vS; varying vec4 vFlash; varying float vZ, vSize, vErode; flat varying int vKind; flat varying float vSeed; varying float vPhase; varying vec3 vUpL; varying vec2 vVis;${NEU ? ' flat varying float vPols;' : ''}
void main(){
  float t = uTime - aA.w, a = clamp(t / aB.w, 0.0, 1.0), k = max(aE.x, 0.05); vKind = int(aE.w + 0.5);
  float d = (1.0 - exp(-k * t)) / k; vec3 wind = uWind; wind.y += aE.y / k;
  vec3 c = aA.xyz + aB.xyz * d + wind * (t - d) * (vKind == 3 ? 0.4 : 1.0);
  float g = vKind == 0 ? 1.0 - pow(1.0 - a, 2.4) : a, size = mix(aC.x, aC.y, g);
  float rot = aC.z + aC.w * (1.0 - exp(-t * 0.9)) , cr = cos(rot), sr = sin(rot), flip = aE.z > 0.5 ? -1.0 : 1.0;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 toCam = normalize(cameraPosition - c);
  if (vKind != 0) { // las llamas y explosiones se mantienen verticales
    vec3 wu = vec3(0.0, 1.0, 0.0); float m = 1.0 - smoothstep(0.55, 0.95, abs(toCam.y)); up = normalize(mix(up, wu, m)); right = normalize(cross(up, toCam)); up = mix(up, cross(toCam, right), 0.6);
  }
  vec3 R = (right * cr + up * sr) * flip, U = up * cr - right * sr;
  vec2 q = position.xy; // -1..1
  vec3 wp = c + (R * q.x + U * q.y) * size * 0.5;
  vec4 mv = viewMatrix * vec4(wp, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; vSize = size;
  vUv = q * 0.5 + 0.5; vSeed = aE.z * 6.2832;
  float fade;
  if (vKind == 0) fade = smoothstep(0.0, 0.05, a) * pow(1.0 - a, 1.4);
  else if (vKind == 2) fade = smoothstep(0.0, 0.18, a) * (1.0 - smoothstep(0.55, 1.0, a));
  else fade = 1.0 - smoothstep(0.7, 1.0, a);
  float zc = -(viewMatrix * vec4(c, 1.0)).z;
  fade *= smoothstep(0.25 + size * 0.1, 0.8 + size * 0.45, zc); // no tapar la camara
  vCol = vec4(aD.rgb, aD.a * fade);
  vErode = vKind == 0 ? a * 0.28 : 0.0;
  float n = vKind == 2 ? 32.0 : vKind == 3 ? 64.0 : ${s.puffGrid * s.puffGrid}.0; if (vKind == 1) n = 64.0;
  float f = aF.x + (vKind == 1 ? pow(a, 0.8) : a) * aF.y; if (vKind == 2) f = mod(f, n); else f = min(f, n - 1.001);
  vFrame = vec4(floor(f), vKind == 2 ? mod(floor(f) + 1.0, n) : min(floor(f) + 1.0, n - 1.0), fract(f), aF.z * (vKind == 2 ? 1.0 : 1.0));
  if (vKind == 3) { float fe = aF.x + aF.y - 1.0; vFrame.x = min(vFrame.x, fe); vFrame.y = min(vFrame.y, fe); }
  vSun = vec3(dot(uSunDir, R), dot(uSunDir, U), dot(uSunDir, toCam)); vUpL = vec3(R.y, U.y, toCam.y);
  vec3 sp = mix(c, wp, 0.3); sp.y = max(sp.y, c.y) + 0.1; vVis = vec2(fxSunVis(sp), fxSkyVis(c)) * aF.w; // muestreo por encima del centro: las esquinas pueden quedar bajo el suelo
  vPhase = pow(max(-vSun.z, 0.0), 6.0); // mirando hacia el sol a traves del humo
${NEU ? '  vPols = step(aD.r * 1.03, aD.b) * step(0.8, aD.r) * step(aF.z, 0.01); if (vPols > 0.5) vPhase = pow(max(0.5 - 0.5 * vSun.z, 0.0), 5.0); /* polvo de nieve: el halo hacia el sol es mas ancho que en el humo */\n' : ''}  vS = applyAtmosphere(vec3(0.0), c); vT = applyAtmosphere(vec3(1.0), c) - vS;
  vec3 fl = uFlash.xyz - c; float fd = dot(fl, fl); fl /= sqrt(fd + 1e-4);
  vFlash = vec4(dot(fl, R), dot(fl, U), dot(fl, toCam), uFlash.w / (1.0 + fd));
}`;

const frag = (s) => /* glsl */`
precision highp float;
uniform sampler2D tPuffA, tPuffB, tExpA, tExpB, tFlame, tLiquid;
${lightGLSL}
${softGLSL}
varying vec2 vUv; varying vec4 vCol; varying vec4 vFrame; varying vec3 vSun; varying vec3 vT, vS; varying vec4 vFlash; varying float vZ, vSize, vErode; flat varying int vKind; flat varying float vSeed; varying float vPhase; varying vec3 vUpL; varying vec2 vVis;${NEU ? ' flat varying float vPols;' : ''}
vec2 gUv; // coordenada dentro de la celda (el humo la deforma)
vec2 cell(float f, vec2 grid){ f = floor(f + 0.5); float r = floor((f + 0.5) / grid.x), c = f - r * grid.x; // redondeo: el varying interpolado puede quedarse en 5.9999
  return (vec2(c, grid.y - 1.0 - r) + gUv) / grid; }
vec3 sixWay(vec3 L, vec4 A, vec4 B){ // reparte la direccion de luz entre los 6 mapas
  vec3 q = L * L; float s = q.x * (L.x > 0.0 ? A.r : A.g) + q.y * (L.y > 0.0 ? A.b : B.r) + q.z * (L.z > 0.0 ? B.b : B.g); return vec3(s);
}
vec3 fireRamp(float x){ // rampa tipo cuerpo negro
  vec3 c = mix(vec3(0.55, 0.035, 0.004), vec3(1.0, 0.20, 0.022), smoothstep(0.02, 0.30, x)); c = mix(c, vec3(1.0, 0.47, 0.11), smoothstep(0.25, 0.62, x)); return mix(c, vec3(1.0, 0.80, 0.46), smoothstep(0.6, 1.0, x));
}
void main(){
  vec3 col = vec3(0.0); float alpha = 0.0; gUv = vUv; float shape = 1.0;
  if (vKind == 0) { // el flipbook de humo tiene silueta de aspa: ampliado, deformado por semilla y recortado en redondo no se reconoce
    vec2 p = vUv * 2.0 - 1.0; gUv = p * 0.40 + 0.5 + 0.03 * sin(p.yx * vec2(4.6, 5.3) + vec2(vSeed, vSeed * 1.7));
    float r = length(p) * (1.0 + 0.16 * sin(p.x * 4.1 + vSeed * 2.3) * sin(p.y * 3.7 - vSeed * 3.1)); shape = 1.0 - smoothstep(0.38, 0.86, r); shape *= shape * (3.0 - 2.0 * shape); if (shape < 0.004) discard;
  }
  float soft = softFade(vZ, ${NEU ? 'vKind == 3 ? clamp(vSize * 0.9, 0.4, 1.6) : ' : ''}clamp(vSize * 0.3, 0.12, 1.6));
  if (vKind <= 1) {
    vec4 A, B; vec2 g = vKind == 0 ? vec2(${s.puffGrid}.0) : vec2(8.0), u0 = cell(vFrame.x, g), u1 = cell(vFrame.y, g);
    vec2 dx = dFdx(gUv) / g, dy = dFdy(gUv) / g;
    if (vKind == 0) { A = mix(textureGrad(tPuffA, u0, dx, dy), textureGrad(tPuffA, u1, dx, dy), vFrame.z); B = mix(textureGrad(tPuffB, u0, dx, dy), textureGrad(tPuffB, u1, dx, dy), vFrame.z); }
    else { A = mix(textureGrad(tExpA, u0, dx, dy), textureGrad(tExpA, u1, dx, dy), vFrame.z); B = mix(textureGrad(tExpB, u0, dx, dy), textureGrad(tExpB, u1, dx, dy), vFrame.z); }
    float m = max(0.0, A.a - vErode) / (1.0 - vErode);${NEU ? `
    if (vPols > 0.5) { // nieve en polvo: grumos con canto en vez de velo lechoso
      ${MOVIL ? 'float gr = 0.62;' : 'vec2 g0 = gUv; gUv = 0.22 + 0.56 * abs(fract(gUv * 1.55 + vSeed) * 2.0 - 1.0); float gr = textureGrad(tPuffA, cell(vFrame.x, g), dx * 1.75, dy * 1.75).a; gUv = g0;'}
      m = smoothstep(0.05, 0.82, m * (0.50 + 0.85 * gr)); }` : ''} alpha = m * vCol.a * soft * shape;
    if (alpha < 0.004 && B.a * vFrame.w < 0.004) discard;
    vec3 sun = sixWay(vSun, A, B) * SUN_R * vVis.x;
    sun *= 1.0 + vPhase * 2.4 * (1.0 - m * 0.8) * smoothstep(0.02, 0.6, vCol.g); // borde encendido a contraluz donde es fino
    float side = (A.r + A.g + B.g + B.b) * 0.25, top = mix(side, vUpL.y > 0.0 ? A.b : B.r, abs(vUpL.y)), bot = mix(side, vUpL.y > 0.0 ? B.r : A.b, abs(vUpL.y));
    vec3 amb = (uSkyColor * top + uGroundColor * bot) * vVis.y;
${NEU ? `    if (vPols > 0.5) { // dispersion hacia delante: lo fino se enciende contra el sol; lo espeso y a la sombra azulea
      sun = sixWay(vSun, A, B); sun *= (0.40 + 0.90 * sun) * SUN_R * vVis.x * (0.84 + 1.25 * vPhase * (1.0 - 0.85 * m)); amb *= mix(vec3(0.95), vec3(0.64, 0.79, 1.00), m); }
` : ''}    vec3 fl = uFlashColor * vFlash.w * (sixWay(vFlash.xyz, A, B) * 0.85 + 0.12);
    col = vCol.rgb * (sun * 1.35 + amb * 1.2 + fl) * alpha;
    float e = B.a * B.a; col += fireRamp(sqrt(B.a) * min(1.0, 0.35 + vFrame.w * 0.05)) * e * vFrame.w * soft; alpha = max(alpha, min(1.0, B.a * vCol.a * 0.5) * soft);
  } else if (vKind == 2) {
    vec2 g = vec2(8.0, 4.0), dx = dFdx(vUv) / g, dy = dFdy(vUv) / g;
    vec3 f = mix(textureGrad(tFlame, cell(vFrame.x, g), dx, dy).rgb, textureGrad(tFlame, cell(vFrame.y, g), dx, dy).rgb, vFrame.z);
    float e = f.r * vCol.a * soft; alpha = f.g * vCol.a * soft * 0.55; col = fireRamp(f.r) * e * vFrame.w + vCol.rgb * uSkyColor * 0.12 * alpha;
  } else {
    vec2 g = vec2(8.0), dx = dFdx(vUv) / g, dy = dFdy(vUv) / g; vec2 u0 = cell(vFrame.x, g), u1 = cell(vFrame.y, g);
    vec4 f = mix(textureGrad(tLiquid, u0, dx, dy), textureGrad(tLiquid, u1, dx, dy), vFrame.z);
    float th = f.b; alpha = smoothstep(0.03, 0.38, th) * vCol.a * soft; if (alpha < 0.004) discard;
    vec2 nn = f.rg * 2.0 - 1.0; vec3 n = normalize(vec3(nn, 0.75));
    float ndl = max(0.0, dot(n, vSun)), back = pow(max(0.0, -vSun.z), 2.0) * (1.0 - th * 0.8), wrap = max(0.0, dot(n, vSun) * 0.6 + 0.4);
    vec3 h = normalize(vSun + vec3(0.0, 0.0, 1.0001)); float gloss = vFrame.w, dark = 1.0 - smoothstep(0.12, 0.45, max(vCol.r, max(vCol.g, vCol.b))); // sangre: brillos finos y con tope, manda el color; agua: destello ancho
    float rim = mix(1.0, smoothstep(0.04, 0.22, th) * (1.0 - 0.75 * smoothstep(0.35, 0.8, th)), dark), sp = pow(max(0.0, dot(n, h)), mix(60.0, 220.0, dark)) * gloss * mix(4.0, 0.55, dark) * rim, fr = pow(1.0 - n.z, 3.0) * gloss * mix(1.0, 0.3, dark);
    if (dark > 0.0) sp += dark * gloss * 0.22 * pow(max(0.0, dot(normalize(nn + 1e-4), normalize(vSun.xy + 1e-4))), 6.0) * smoothstep(0.10, 0.26, 1.0 - n.z) * smoothstep(0.2, 0.8, -vSun.z); // a contraluz: filo humedo en el borde que mira al sol
    float upn = dot(n, vUpL) * 0.5 + 0.5;
    col = vCol.rgb * (SUN_R * vVis.x * (wrap * mix(1.1, 0.78, dark) + back * 2.4 * mix(1.0, 0.5, gloss) * smoothstep(0.0, 0.5, vCol.g + vCol.r * 0.4)) + mix(uGroundColor, uSkyColor, upn) * vVis.y + uFlashColor * vFlash.w * 0.5) * alpha;
    col += (min(uSunColor * sp, vec3(mix(1e3, 1.5, dark))) * vVis.x + uSkyColor * fr * 0.7 * vVis.y) * alpha;
  }
  gl_FragColor = vec4(col * vT + vS * alpha, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class VolumeSystem {
  constructor(ctx, shared, textures, capacity) {
    this.ctx = ctx; this.cap = capacity; this.n = 0;
    this.data = new Float32Array(capacity * STRIDE); this.live = new Uint16Array(capacity); this.free = new Uint16Array(capacity); this.nFree = capacity;
    for (let i = 0; i < capacity; i++) this.free[i] = capacity - 1 - i;
    this.keys = new Uint16Array(capacity); this.tmp = new Uint16Array(capacity); this.vis = new Uint16Array(capacity); this.count = new Uint32Array(256);
    this.gpu = new Float32Array(capacity * STRIDE);
    this.coverage = 0; // suma de area en pantalla (en pantallas completas): regula la emision
    this.load = 0;     // la misma, suavizada: aclara tambien el humo que ya esta vivo
    this.fade = new Float32Array(capacity);
    const g = this.geometry = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const ib = this.buffer = new THREE.InstancedInterleavedBuffer(this.gpu, STRIDE, 1); ib.setUsage(THREE.DynamicDrawUsage);
    ['aA', 'aB', 'aC', 'aD', 'aE', 'aF'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
    // una vacia (tamano cero) hasta el primer update(): con cero instancias three no dibuja nada en precompile() y el controlador acaba de preparar el programa con el primer humo de la salida. gpu[7] es la vida: a cero, el sombreador dividiria por cero
    g.instanceCount = 1; this.gpu[7] = 1; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    const s = { ...shared, puffGrid: textures.puffGrid };
    this.material = new THREE.ShaderMaterial({
      name: 'fx.volumen', vertexShader: vert(s), fragmentShader: frag(s), transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { ...shared.u, tPuffA: { value: null }, tPuffB: { value: null }, tExpA: { value: null }, tExpB: { value: null }, tFlame: { value: null }, tLiquid: { value: null } },
    });
    textures.bind(this.material.uniforms);
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.name = 'fx.volumen'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.visible = false;
  }

  /** Escribe una particula. Los argumentos van sueltos para no crear objetos en los bucles calientes. */
  add(kind, x, y, z, vx, vy, vz, life, s0, s1, rot, spin, r, g, b, a, drag, lift, frame, frames, emit, sun, delay = 0) {
    let i;
    if (this.nFree) { i = this.free[--this.nFree]; this.live[this.n++] = i; }
    else { i = this.live[(Math.random() * this.n) | 0]; } // lleno: recicla una al azar
    const d = this.data, o = i * STRIDE;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = this.ctx.time.t + delay; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = rot; d[o + 11] = spin; d[o + 12] = r; d[o + 13] = g; d[o + 14] = b; d[o + 15] = a;
    d[o + 16] = drag; d[o + 17] = lift; d[o + 18] = Math.random(); d[o + 19] = kind; d[o + 20] = frame; d[o + 21] = frames; d[o + 22] = emit; d[o + 23] = sun;
    return o;
  }

  clear() { while (this.n) this.free[this.nFree++] = this.live[--this.n]; }

  update(wind) {
    const { data: d, live, keys, vis, gpu, fade } = this, t = this.ctx.time.t, e = this.ctx.camera.matrixWorld.elements;
    const cx = e[12], cy = e[13], cz = e[14], fx = -e[8], fy = -e[9], fz = -e[10], f = this.ctx.camera.projectionMatrix.elements[5], asp = this.ctx.camera.aspect;
    // tubo de vision camara -> coche del jugador: el humo que cae dentro se aclara para no perder el coche de vista
    const cp = this.ctx.camRig?.mode === 'orbit' || this.ctx.camRig?.mode === 'cinematic' ? null : this.ctx.vehicles?.player?.position, race = !!cp && (this.ctx.game?.state ?? 'race') === 'race';
    let lx = 0, ly = 0, lz = 0, ll = 0; if (race) { lx = cp.x - cx; ly = cp.y + .7 - cy; lz = cp.z - cz; ll = Math.hypot(lx, ly, lz); if (ll > 25 || ll < 1) ll = 0; else { lx /= ll; ly /= ll; lz /= ll; } }
    this.load += (this.coverage - this.load) * Math.min(1, (this.ctx.time.realDt || .016) * 5); const heavy = Math.max(0, this.load - 3) * .35;
    let nv = 0, cov = 0;
    for (let j = 0; j < this.n; j++) {
      const i = live[j], o = i * STRIDE, age = t - d[o + 3], life = d[o + 7];
      if (age >= life) { this.free[this.nFree++] = i; live[j--] = live[--this.n]; continue; }
      if (age < 0) continue;
      const k = Math.max(d[o + 16], 0.05), q = (1 - Math.exp(-k * age)) / k, w = (age - q) * (d[o + 19] === 3 ? 0.4 : 1);
      const x = d[o] + d[o + 4] * q + wind.x * w - cx, y = d[o + 1] + d[o + 5] * q + (wind.y + d[o + 17] / k) * w - cy, z = d[o + 2] + d[o + 6] * q + wind.z * w - cz;
      const depth = x * fx + y * fy + z * fz, a = age / life, s = d[o + 8] + (d[o + 9] - d[o + 8]) * a;
      if (depth < 0.3 || (depth > 420 && !(d[o + 9] > 60 && depth < 2800))) continue; // solo los penachos de las crestas se ven tan lejos
      const lat2 = x * x + y * y + z * z - depth * depth, lim = depth * (asp / f) * 1.12 + s; if (lat2 > lim * lim + (depth / f) ** 2) continue; // fuera del cono de vision
      const h = Math.min(2, (s * f) / depth); cov += (h * h) / (4 * asp) * (1 - a);
      let m = 1;
      if (d[o + 19] === 0 || d[o + 19] === 3) { // humo, polvo y rociones, no el fuego; cuanto mas grande en pantalla, mas se aclara
        if (heavy > 0) m = 1 / (1 + heavy * h);
        if (ll > 0) { const u = x * lx + y * ly + z * lz, v = u - ll; if (u > 0 && v < 1.5) { const r2 = x * x + y * y + z * z - u * u, R = 1.1 + s * .4, q2 = r2 / (R * R); if (q2 < 1) { const e = 1 - q2; m *= 1 - .7 * e * Math.min(1, (1.5 - v) / 2.5); } } }
        if (m * d[o + 15] < .012) continue;
      }
      fade[i] = m;
      keys[i] = 65535 - Math.min(65535, Math.sqrt(depth / 420) * 65535); vis[nv++] = i;
    }
    this.coverage = cov;
    // ordenacion radix de 2 pasadas: de lejos a cerca
    const { count, tmp } = this;
    for (let pass = 0; pass < 2; pass++) {
      const src = pass ? tmp : vis, dst = pass ? vis : tmp, sh = pass * 8; count.fill(0);
      for (let j = 0; j < nv; j++) count[(keys[src[j]] >> sh) & 255]++;
      for (let b = 0, s = 0; b < 256; b++) { const c = count[b]; count[b] = s; s += c; }
      for (let j = 0; j < nv; j++) dst[count[(keys[src[j]] >> sh) & 255]++] = src[j];
    }
    for (let j = 0, p = 0; j < nv; j++) { const i = vis[j]; for (let o = i * STRIDE, l = o + STRIDE; o < l;) gpu[p++] = d[o++]; gpu[p - 9] *= fade[i]; }
    this.geometry.instanceCount = nv; this.mesh.visible = nv > 0; this.visible = nv;
    if (nv) { this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, nv * STRIDE); this.buffer.needsUpdate = true; }
  }
}
