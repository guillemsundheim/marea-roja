// Particulas balisticas sin coste de CPU: la GPU resuelve trayectoria y rebotes. Se escriben una vez en un anillo.
//  - StreakSystem: trazos estirados por la velocidad (chispas HDR, gotas, granos de arena, sangre)
//  - ChunkSystem: trozos 3D que giran (cristal, astillas, chapa, hormigon, confeti, hojas)
import * as THREE from 'three';
import { lightGLSL, softGLSL, ballisticGLSL } from './shared.js';
import { DEF } from '../core/track.js';

const NEU = !!DEF.neu; // solo los mapas nevados cambian el texto de los sombreadores

export const STREAK = { spark: 0, drop: 1, blood: 2, grain: 3, ember: 4 };
export const CHUNK = { rock: 0, glass: 1, wood: 2, metal: 3, confetti: 4, leaf: 5, gore: 6 };

class Ring {
  constructor(ctx, capacity, vec4s, names, base, material, name, order) {
    this.ctx = ctx; this.cap = capacity; this.stride = vec4s * 4; this.head = 0; this.until = 0; this.dirtyFrom = -1; this.wrote = 0;
    this.data = new Float32Array(capacity * this.stride); for (let i = 0; i < capacity; i++) this.data[i * this.stride + 3] = -1e6;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', base.attributes.position); g.setIndex(base.index);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, this.stride, 1); this.buffer.setUsage(THREE.DynamicDrawUsage);
    names.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    g.instanceCount = capacity; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    this.mesh = new THREE.Mesh(g, material); this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; this.top = 0;
  }
  /** Reserva la siguiente ranura y devuelve su desplazamiento en `data`. */
  slot(life, delay = 0) {
    const i = this.head; this.head = (this.head + 1) % this.cap; this.wrote++; if (i + 1 > this.top) this.top = i + 1;
    this.until = Math.max(this.until, this.ctx.time.t + life + delay); return i * this.stride;
  }
  flush() {
    const alive = this.ctx.time.t < this.until; this.mesh.visible = alive;
    if (!alive && !this.wrote) { this.top = 0; this.head = 0; return; }
    this.mesh.geometry.instanceCount = this.top;
    if (!this.wrote) return;
    const b = this.buffer, n = Math.min(this.wrote, this.cap), end = this.head || this.cap, start = end - n;
    b.clearUpdateRanges();
    if (start >= 0) b.addUpdateRange(start * this.stride, n * this.stride);
    else { b.addUpdateRange(0, end * this.stride); b.addUpdateRange((this.cap + start) * this.stride, -start * this.stride); }
    b.needsUpdate = true; this.wrote = 0;
  }
  clear() { for (let i = 0; i < this.cap; i++) this.data[i * this.stride + 3] = -1e6; this.wrote = this.cap; this.head = 0; }
}

export class StreakSystem extends Ring {
  constructor(ctx, shared, capacity) {
    const base = new THREE.BufferGeometry(); base.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); base.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = new THREE.ShaderMaterial({
      name: 'fx.trazos', transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared.u },
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: /* glsl */`
attribute vec4 aA, aB, aC, aD, aE; // p0+nac, v0+vida, color+intensidad, ancho exposicion freno gravedad, suelo rebote semilla tipo
uniform float uTime; uniform vec3 uWind;
${lightGLSL}
${shared.vis}
${ballisticGLSL}
varying vec2 vUv; varying vec4 vCol; varying vec3 vT, vS; varying float vZ, vAsp, vSoft; flat varying int vType; varying float vBack;
void main(){
  float t = uTime - aA.w; vType = int(aE.w + 0.5);
  if (t < 0.0 || t > aB.w) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float a = t / aB.w, rest; vec3 p1 = ballistic(aA.xyz, aB.xyz, t, aD.z, aD.w, aE.x, aE.y, rest), p0; float r0;
  p0 = ballistic(aA.xyz, aB.xyz, max(0.0, t - aD.y), aD.z, aD.w, aE.x, aE.y, r0);
  if (vType == 4) { float w = aE.z * 60.0; vec3 o = vec3(sin(t * 5.0 + w), sin(t * 3.7 + w * 1.7), cos(t * 4.4 + w)) * 0.12 * t; p0 += o; p1 += o; }
  vec4 v1 = viewMatrix * vec4(p1, 1.0), v0 = viewMatrix * vec4(p0, 1.0);
  float px = 2.0 * -v1.z / (projectionMatrix[1][1] * uRes.y); // metros por pixel
  float w = aD.x * (vType == 0 ? 1.0 - 0.6 * a : 1.0); if (vType == 3) w = min(w, px * 2.4); // la arena nunca pasa de un par de pixeles
  float ww = max(w, px * 1.1), cover = w / ww;
  vec2 dir = v1.xy - v0.xy; float l = length(dir); dir = l > 1e-5 ? dir / l : vec2(0.0, 1.0);
  vec2 side = vec2(-dir.y, dir.x);
  vec3 m = mix(v0.xyz, v1.xyz, position.y); m.xy += side * position.x * ww * 0.5 + dir * (position.y - 0.5) * ww; if (vType == 3) { float lk = min(1.0, px * 16.0 / max(l, 1e-5)); m.xy -= dir * (position.y - 0.5) * l * (1.0 - lk); l *= lk; } vAsp = l / ww;
  vZ = -m.z; gl_Position = projectionMatrix * vec4(m, 1.0); vUv = position.xy; vSoft = vType == 0 ? clamp(ww * 0.4, 0.12, 2.0) : 0.12; // los resplandores grandes se funden con lo que tocan
  vec3 c; float al;
  if (vType == 0 || vType == 4) { // acero al rojo: de blanco a naranja y rojo al enfriarse
    float h = pow(1.0 - a, 1.6) * (0.75 + 0.5 * aE.z); c = mix(vec3(0.9, 0.09, 0.008), vec3(1.0, 0.42, 0.09), smoothstep(0.05, 0.45, h)); c = mix(c, vec3(1.0, 0.82, 0.52), smoothstep(0.45, 1.0, h));
    float fl = vType == 4 ? 0.6 + 0.4 * sin(uTime * 23.0 + aE.z * 90.0) : 1.0;
    c *= aC.rgb * aC.a * h * fl * cover; al = 0.0;
  } else {
    float vis = fxSunVis(${NEU ? 'p1 + vec3(0.0, 0.2, 0.0)' : 'p1'}), sv = fxSkyVis(p1); vec3 view = normalize(p1 - cameraPosition); float back = pow(max(0.0, dot(view, uSunDir)), 4.0);
    vec3 sun = SUN_R * vis, amb = mix(uGroundColor, uSkyColor, 0.6) * sv;
    if (vType == 1) c = aC.rgb * (sun * (0.5 + 9.0 * back * fract(aE.z * 13.7) * fract(aE.z * 13.7)) + amb * 0.7); // agua: brilla a contraluz
    else if (vType == 2) c = aC.rgb * (sun * (0.7 + 0.7 * back) + amb);
${NEU ? `    else if (aC.b > aC.r) { float g = fract(aE.z * 41.7); c = aC.rgb * (sun * (0.50 + 2.8 * back + 7.0 * step(0.86, g) * pow(abs(sin(uTime * (7.0 + 9.0 * g) + g * 311.0)), 16.0)) + amb * vec3(0.84, 0.94, 1.08)); } // nieve: gris azulada de cara, encendida contra el sol y algun cristal que destella
` : ''}    else c = aC.rgb * (sun * (0.8 + 1.6 * back) + amb);
    al = aC.a * cover * (1.0 - smoothstep(0.75, 1.0, a)) * (vType == 1 ? 1.0 - rest : 1.0); c *= al; vBack = back;
  }
  vS = applyAtmosphere(vec3(0.0), p1); vT = applyAtmosphere(vec3(1.0), p1) - vS; vCol = vec4(c, al);
}`,
      fragmentShader: /* glsl */`
precision highp float;
${lightGLSL}
${softGLSL}
varying vec2 vUv; varying vec4 vCol; varying vec3 vT, vS; varying float vZ, vAsp, vSoft; flat varying int vType; varying float vBack;
void main(){
  float along = vUv.y, cap = (along - 0.5) * (vAsp + 1.0), e = max(0.0, abs(cap) - vAsp * 0.5) * 2.0; // capsula
  float d = length(vec2(vUv.x, e)), m = 1.0 - smoothstep(0.55, 1.0, d);
  if (vType == 0 || vType == 4) { float core = exp(-d * d * 3.5) * (1.0 - smoothstep(0.45, 1.0, d)); m = core * mix(0.12, 1.0, along * along); }
  else if (vType == 1) m *= 0.45 + 0.55 * smoothstep(0.1, 0.8, d); // borde de lente
  if (m < 0.004) discard; m *= softFade(vZ, vSoft);
  gl_FragColor = vec4((vCol.rgb * vT + vS * vCol.a) * m, vCol.a * m);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    super(ctx, capacity, 5, ['aA', 'aB', 'aC', 'aD', 'aE'], base, mat, 'fx.trazos', 21); this.material = mat;
  }
  add(type, x, y, z, vx, vy, vz, life, width, exposure, r, g, b, a, drag, grav, groundY, bounce, delay = 0) {
    const d = this.data, o = this.slot(life, delay);
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = this.ctx.time.t + delay; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = a; d[o + 12] = width; d[o + 13] = exposure; d[o + 14] = drag; d[o + 15] = grav;
    d[o + 16] = groundY; d[o + 17] = bounce; d[o + 18] = Math.random(); d[o + 19] = type;
  }
}

export class ChunkSystem extends Ring {
  constructor(ctx, shared, capacity) {
    const box = new THREE.BoxGeometry(1, 1, 1), base = new THREE.BufferGeometry(); // caja con vertices soldados
    base.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, -.5, .5, -.5, -.5, .5, .5, -.5, -.5, .5, -.5, -.5, -.5, .5, .5, -.5, .5, .5, .5, .5, -.5, .5, .5]), 3));
    base.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3]); box.dispose();
    const mat = new THREE.ShaderMaterial({
      name: 'fx.trozos', side: THREE.DoubleSide, uniforms: { ...shared.u },
      vertexShader: /* glsl */`
attribute vec4 aA, aB, aC, aD, aE; // p0+nac, v0+vida, color+brillo, escala+giro, suelo rebote semilla tipo
uniform float uTime; uniform vec3 uWind;
${lightGLSL}
${shared.vis}
${ballisticGLSL}
varying vec3 vW; varying vec4 vCol; varying vec2 vVis; flat varying int vType; varying float vSeed; varying vec3 vO;${NEU ? ' varying vec4 vRod;' : ''}
float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
void main(){
  float t = uTime - aA.w; vType = int(aE.w + 0.5); vSeed = aE.z;
  if (t < 0.0 || t > aB.w) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  bool flutter = vType == 4 || vType == 5; float rest, g = flutter ? 9.0 : 9.81;
  vec3 c = ballistic(aA.xyz, aB.xyz, t, flutter ? 3.6 + 2.0 * aE.z : 0.25, g, aE.x, aE.y, rest);
  vec3 p = position; float vid = float(gl_VertexID);
  if (vType == 1) { p.xz *= mix(1.0, 0.12, step(0.0, p.x) * step(0.0, p.z)); p.x += (h1(aE.z + floor(mod(vid, 4.0))) - 0.5) * 0.5; } // triangulo de vidrio
  else if (vType == 2) p.xy *= mix(1.0, 0.25, step(0.0, p.z)); // astilla en punta
  else if (vType == 0 || vType == 6 || vType == 3) p *= 0.25 + 1.25 * vec3(h1(aE.z * 7.0 + vid), h1(aE.z * 11.0 + vid), h1(aE.z * 13.0 + vid));
  else if (vType == 5) { p.x *= 1.0 - 1.6 * p.z * p.z; p.y += p.z * p.z * 6.0; }
${NEU ? `  vRod = vec4(0.0); if (vType == 0 && aC.b > aC.r * 1.04 && aC.r > 0.7) { vec3 u = normalize(position + 0.62 * (vec3(h1(aE.z * 7.0 + vid), h1(aE.z * 11.0 + vid), h1(aE.z * 13.0 + vid)) - 0.5)); p = u * (0.34 + 0.30 * h1(aE.z * 5.0 + vid)); vRod = vec4(u, 1.0); } // terron de nieve: redondeado
` : ''}  vO = p; p *= aD.xyz;
  // gira mientras vuela; al posarse acaba tumbado (multiplo de PI sobre un eje horizontal)
  float an = aD.w * t, settle = aD.w * aB.w; float lie = floor(an / 3.14159265 + 0.5) * 3.14159265; an = mix(an, lie, rest); 
  float yaw = aE.z * 40.0 + (flutter ? t * 2.0 * (1.0 - rest) : 0.0), cy = cos(yaw), sy = sin(yaw), ca = cos(an), sa = sin(an);
  p = vec3(p.x, ca * p.y - sa * p.z, sa * p.y + ca * p.z); p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
${NEU ? `  vRod.xyz = vec3(vRod.x, ca * vRod.y - sa * vRod.z, sa * vRod.y + ca * vRod.z); vRod.xyz = vec3(cy * vRod.x + sy * vRod.z, vRod.y, -sy * vRod.x + cy * vRod.z);
` : ''}  float a = t / aB.w; p *= 1.0 - smoothstep(0.86, 1.0, a);
  vec3 w = c + p; w.y += aD.y * 0.5; vW = w; vVis = vec2(fxSunVis(${NEU ? 'c + vec3(0.0, 0.3, 0.0)' : 'c'}), fxSkyVis(c)); vCol = aC;${NEU ? ' /* algo por encima: posado en el suelo se haria sombra el propio terreno */' : ''}
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`,
      fragmentShader: /* glsl */`
precision highp float;
${lightGLSL}
${shared.fog}
varying vec3 vW; varying vec4 vCol; varying vec2 vVis; flat varying int vType; varying float vSeed; varying vec3 vO;${NEU ? ' varying vec4 vRod;' : ''}
void main(){
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.0) n = -n;
${NEU ? '  if (vRod.w > 0.5) n = normalize(mix(n, vRod.xyz, 0.80) + 1e-4);\n' : ''}  float ndl = dot(n, uSunDir), thin = (vType == 4 || vType == 5) ? 0.55 : vType == 1 ? 0.8 : 0.0;
  vec3 sun = uSunColor * vVis.x, amb = mix(uGroundColor, uSkyColor, n.y * 0.5 + 0.5) * vVis.y;
  vec3 h = normalize(uSunDir + v); float sp = pow(max(0.0, dot(n, h)), vType == 1 ? 220.0 : 40.0), fr = pow(1.0 - max(0.0, dot(n, v)), 5.0);
  vec3 alb = vCol.rgb;
  if (vType == 2) alb *= 0.72 + 0.5 * fract(sin(floor(vO.x * 9.0 + vSeed * 40.0) * 12.9) * 43758.5); // veta
  float l = max(0.0, ndl) + thin * max(0.0, -ndl);${NEU ? ' if (vRod.w > 0.5) l = max(0.0, ndl * 0.72 + 0.28);' : ''}
  vec3 c = alb * (sun * l * 0.3183 + amb) ;
  vec3 fd = uFlash.xyz - vW; c += alb * uFlashColor * uFlash.w / (1.0 + dot(fd, fd)) * 0.4;
  c += vCol.a * (sun * sp * (vType == 1 ? 9.0 : 1.4) * step(0.0, ndl) + uSkyColor * vVis.y * (0.04 + fr) * 0.9);
  if (vType == 1) c += sun * 0.5 * pow(max(0.0, dot(-v, uSunDir)), 8.0);
  gl_FragColor = vec4(applyAtmosphere(c, vW), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    super(ctx, capacity, 5, ['aA', 'aB', 'aC', 'aD', 'aE'], base, mat, 'fx.trozos', 0); this.material = mat;
  }
  add(type, x, y, z, vx, vy, vz, life, sx, sy, sz, spin, r, g, b, gloss, groundY, bounce, delay = 0) {
    const d = this.data, o = this.slot(life, delay);
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = this.ctx.time.t + delay; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = gloss; d[o + 12] = sx; d[o + 13] = sy; d[o + 14] = sz; d[o + 15] = spin;
    d[o + 16] = groundY; d[o + 17] = bounce; d[o + 18] = Math.random(); d[o + 19] = type;
  }
}
