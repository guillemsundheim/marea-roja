// Aire vivo: motas de polvo a contraluz y hojas arrastradas por el viento, en un volumen que sigue a la camara.
import * as THREE from 'three';
import { lightGLSL, softGLSL } from './shared.js';
import { DEF } from '../core/track.js';
const NEVA = DEF.neu?.cau ?? 0; // nieve que cae, 0..1: la deriva va integrada, que con el reloj por delante las rachas la aceleran sin fin

export function createAmbient(ctx, shared, count = 900) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(count * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count;
  const m = new THREE.ShaderMaterial({
    name: 'fx.aire', transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared.u },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
attribute vec4 aS; uniform float uTime; uniform vec3 uWind;${NEVA ? ' uniform vec3 uDeriva;' : ''} varying vec2 vUv; varying vec4 vC; varying float vZ; flat varying int vLeaf; varying vec3 vN;
${lightGLSL}
${shared.vis}
void main(){
  bool leaf = aS.w > ${DEF.neu ? '2.0' : '0.985'}; vLeaf = leaf ? 1 : 0; vec3 box = leaf ? vec3(50.0, 9.0, 50.0) : ${NEVA ? 'vec3(18.0, 10.0, 18.0)' : 'vec3(26.0, 11.0, 26.0)'};
  vec3 drift = ${NEVA ? 'uDeriva * (leaf ? 1.7 : 0.35)' : 'uWind * (leaf ? 1.7 : 0.35) * uTime'} + vec3(sin(uTime * 0.7 + aS.x * 40.0), (leaf ? 0.9 : 0.3) * sin(uTime * (0.9 + aS.y) + aS.z * 60.0), cos(uTime * 0.6 + aS.y * 50.0)) * (leaf ? 0.8 : 0.35);
${NEVA ? '  drift.xz += uDeriva.xz * (0.9 + 0.6 * aS.y); drift.y -= uTime * (0.9 + 0.7 * aS.w);\n' : ''}  vec3 p = aS.xyz * box + drift, rel = mod(p - cameraPosition + box * 0.5, box) - box * 0.5, w = cameraPosition + rel;
  vec3 view = rel / max(length(rel), 1e-3); float d = -(viewMatrix * vec4(w, 1.0)).z, back = pow(max(0.0, dot(view, uSunDir)), 8.0);
  float edge = 1.0 - smoothstep(0.7, 1.0, 2.0 * max(abs(rel.x) / box.x, max(abs(rel.y) / box.y, abs(rel.z) / box.z)));
  vec2 q = position.xy; vUv = q; float sun = fxSunVis(w); float px = 2.0 * d / (projectionMatrix[1][1] * uRes.y);
  if (leaf) {
    float t = uTime * (2.0 + 3.0 * aS.x) + aS.y * 50.0; vec3 u = normalize(vec3(cos(t), sin(t * 1.3), sin(t))), v = normalize(cross(u, vec3(sin(t * 0.7), 0.6, cos(t * 0.7))));
    w += (u * q.x * 0.035 + v * q.y * 0.075) ; vN = normalize(cross(u, v)); float l = abs(dot(vN, uSunDir));
    vC = vec4(mix(vec3(0.20, 0.17, 0.035), vec3(0.24, 0.11, 0.03), aS.z) * (SUN_R * sun * (0.25 + l + back * 1.5) + uSkyColor * fxSkyVis(w)), 1.0) * edge;
    vec4 mv = viewMatrix * vec4(w, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv;
  } else {
    float s = ${NEVA ? '0.009 + 0.017 * aS.w * aS.w' : '0.0035 + 0.006 * aS.w * aS.w'}, ss = max(s, px * 0.9); vec4 mv = viewMatrix * vec4(w, 1.0); mv.xy += q * ss; vZ = -mv.z; gl_Position = projectionMatrix * mv;
    float tw = 0.55 + 0.45 * sin(uTime * 3.0 * aS.x + aS.y * 80.0), k = (s * s) / (ss * ss) * smoothstep(0.5, 1.6, d) * edge;
${NEVA ? '    k = min(1.0, (s * s) / (ss * ss) * 1.6) * smoothstep(0.7, 2.0, d) * edge * step(fract(aS.x * 7.31 + aS.y * 3.17), ' + NEVA.toFixed(2) + ') * fxSkyVis(w); vC = vec4(vec3(0.90, 0.93, 0.97) * (SUN_R * sun * (0.22 + 1.2 * back) + uSkyColor * 0.95) * k, 0.85 * k);' : '    vC = vec4(vec3(1.0, 0.82, 0.58) * (SUN_R * sun * (0.12 + 7.0 * back) * tw + uSkyColor * 0.05) * k, 0.05 * k);'}
  }
}`,
    fragmentShader: /* glsl */`
precision highp float; varying vec2 vUv; varying vec4 vC; varying float vZ; flat varying int vLeaf; varying vec3 vN;
${lightGLSL}
${softGLSL}
void main(){
  float m; if (vLeaf == 1) { m = step(abs(vUv.x), (1.0 - vUv.y * vUv.y) * (0.75 + 0.25 * vUv.y)); m *= 1.0 - 0.4 * smoothstep(0.1, 0.0, abs(vUv.x)); } else { m = exp(-dot(vUv, vUv) * 3.0) * softFade(vZ, 0.3); }
  if (m < 0.01) discard; gl_FragColor = vec4(vC.rgb * m, vC.a * (vLeaf == 1 ? step(0.01, m) : m));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'fx.aire'; mesh.frustumCulled = false; mesh.renderOrder = 19; return mesh;
}
