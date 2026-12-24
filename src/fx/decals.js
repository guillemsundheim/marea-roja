// Calcomanias en el suelo: rejillas que copian el relieve, en un anillo y un solo draw call.
// Material PBR estandar para recibir sombras, sol y reflejos (la sangre humeda brilla al atardecer).
import * as THREE from 'three';

const G = 7, V = (G + 1) * (G + 1), KINDS = { blood: 0, scorch: 1, oil: 2 };
const LIFE = { blood: 70, scorch: 90, oil: 60 };

export class DecalSystem {
  constructor(ctx, shared, ground, texture, capacity) {
    this.ctx = ctx; this.ground = ground; this.cap = capacity; this.head = 0; this.count = 0; this.puddles = [];
    const n = capacity * V, g = this.geometry = new THREE.BufferGeometry(), idx = new Uint32Array(capacity * G * G * 6);
    for (let d = 0, q = 0; d < capacity; d++) for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = d * V + j * (G + 1) + i, b = a + 1, c = a + G + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = c + 1; }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const at = (name, k) => { const a = new THREE.BufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.pos = at('position', 3); this.nor = at('normal', 3); this.uv = at('aUv', 4); this.col = at('aCol', 4); this.info = at('aInfo', 4); // uv local + celda; color + tipo; nacimiento, vida, crecimiento, opacidad
    for (let i = 0; i < n; i++) this.info.array[i * 4] = -1e6;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    const mat = this.material = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, roughness: 0.3, metalness: 0, name: 'fx.calcos' });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = shared.u.uTime; sh.uniforms.tDecal = { value: texture };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aUv, aCol, aInfo; uniform float uTime; varying vec4 vDUv, vDCol; varying vec2 vDInfo;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
float fxAge = uTime - aInfo.x, fxA = fxAge / aInfo.y; vDUv = aUv; vDCol = aCol;
vDUv.xy = (aUv.xy - 0.5) / mix(0.35, 1.0, 1.0 - exp(-fxAge * aInfo.z)) + 0.5;
vDInfo = vec2(aInfo.w * (1.0 - smoothstep(0.75, 1.0, fxA)) * step(0.0, fxAge), clamp(fxAge / 25.0, 0.0, 1.0));
if (fxA > 1.0 || fxAge < 0.0) transformed = vec3(0.0, -9999.0, 0.0);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tDecal; varying vec4 vDUv, vDCol; varying vec2 vDInfo; vec4 fxD;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
if (vDUv.x < 0.0 || vDUv.x > 1.0 || vDUv.y < 0.0 || vDUv.y > 1.0) discard;
{ vec2 g = vec2(4.0, 2.0); fxD = textureGrad(tDecal, (vDUv.zw + vDUv.xy) / g, dFdx(vDUv.xy) / g, dFdy(vDUv.xy) / g); }
float fxM = vDCol.w == 1.0 ? smoothstep(0.03, 0.55, fxD.b) * 0.96 : smoothstep(0.12, 0.42, fxD.b); if (fxM < 0.01) discard;
diffuseColor.rgb = vDCol.rgb * (vDCol.w == 0.0 ? mix(1.5, 0.62, fxD.b) * mix(1.0, 0.55, vDInfo.y) : 1.0); diffuseColor.a = fxM * vDInfo.x;`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = vDCol.w == 1.0 ? 0.95 : vDCol.w == 0.0 ? mix(0.24, 0.7, vDInfo.y) : 0.09;`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
{ float k = vDCol.w == 1.0 ? 0.0 : vDCol.w == 0.0 ? 0.035 : 0.6; material.specularColor *= k; material.specularColorBlended *= k; material.specularF90 *= k; } // en rasante el cielo lavaria el color`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vDUv.xy), s1 = dFdy(vDUv.xy);
  vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float dt2 = max(dot(T, T), dot(B, B)), sc = dt2 == 0.0 ? 0.0 : inversesqrt(dt2);
  vec2 nn = (fxD.rg * 2.0 - 1.0) * (vDCol.w == 1.0 ? 0.3 : 0.8); normal = normalize(T * sc * nn.x + B * sc * nn.y + normal); }`);
    };
    mat.customProgramCacheKey = () => 'fx.calcos';
    this.mesh = new THREE.Mesh(g, mat); this.mesh.name = 'fx.calcos'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.receiveShadow = true; this.mesh.visible = false;
  }

  /** normal casi vertical: se pega al suelo; si no, queda plana sobre la pared. */
  add(kind, x, y, z, nx, ny, nz, size, r, g, b, opacity = 1) {
    const { ground, ctx } = this, k = KINDS[kind] ?? 0, d = this.head; this.head = (d + 1) % this.cap; this.count = Math.min(this.cap, this.count + 1);
    const cell = k === 0 ? (Math.random() * 4) | 0 : (k === 1 ? 4 : 6) + ((Math.random() * 2) | 0), cu = cell % 4, cv = cell < 4 ? 1 : 0;
    const rot = Math.random() * 6.283, c = Math.cos(rot), s = Math.sin(rot), floor = ny > 0.55;
    // base tangente
    let ux = 1, uy = 0, uz = 0, wx = 0, wy = 0, wz = 1;
    if (!floor) { const l = Math.hypot(nx, nz) || 1; ux = nz / l; uz = -nx / l; wx = ny * uz; wy = nz * ux - nx * uz; wz = -ny * ux; }
    const y0 = floor ? ground.y(x, y, z) : y, off = floor ? y0 - ground.analytic(x, z) : 0, flat = Math.abs(off) > 0.6; // puentes y demas: plano
    const P = this.pos.array, N = this.nor.array, U = this.uv.array, C = this.col.array, I = this.info.array;
    for (let j = 0, q = d * V; j <= G; j++) for (let i = 0; i <= G; i++, q++) {
      const a = (i / G - 0.5) * size, e = (j / G - 0.5) * size, la = a * c - e * s, le = a * s + e * c;
      let px = x + ux * la + wx * le, py = y0 + uy * la + wy * le, pz = z + uz * la + wz * le;
      if (floor && !flat) py = ground.analytic(px, pz) + off;
      P[q * 3] = px + nx * 0.02; P[q * 3 + 1] = py + ny * 0.02; P[q * 3 + 2] = pz + nz * 0.02; N[q * 3] = nx; N[q * 3 + 1] = ny; N[q * 3 + 2] = nz;
      U[q * 4] = i / G; U[q * 4 + 1] = j / G; U[q * 4 + 2] = cu; U[q * 4 + 3] = cv; C[q * 4] = r; C[q * 4 + 1] = g; C[q * 4 + 2] = b; C[q * 4 + 3] = k;
      I[q * 4] = ctx.time.t; I[q * 4 + 1] = LIFE[kind] ?? 60; I[q * 4 + 2] = k === 0 ? 9 : k === 1 ? 30 : 1.2; I[q * 4 + 3] = opacity;
    }
    for (const at of [this.pos, this.nor, this.uv, this.col, this.info]) { at.addUpdateRange(d * V * at.itemSize, V * at.itemSize); at.needsUpdate = true; }
    if (floor && k === 0) { this.puddles.push({ x, z, y: y0, r: size * 0.2, cr: r, cg: g, cb: b, t: ctx.time.t }); if (this.puddles.length > 40) this.puddles.shift(); }
    this.mesh.visible = true; this.geometry.setDrawRange(0, this.count * G * G * 6);
  }
  /** Los rangos se limpian al empezar el fotograma siguiente a la subida. */
  frame() { if (this.pos.version !== this._v) { this._v = this.pos.version; this._clean = true; } else if (this._clean) { this._clean = false; for (const at of [this.pos, this.nor, this.uv, this.col, this.info]) at.clearUpdateRanges(); } }
  clear() { const I = this.info.array; for (let i = 0; i < I.length; i += 4) I[i] = -1e6; this.info.clearUpdateRanges(); this.info.needsUpdate = true; this.puddles.length = 0; this.mesh.visible = false; this.count = this.head = 0; }
}
