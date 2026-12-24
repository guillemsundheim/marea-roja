// Estelas y salpicaduras: ecuacion de ondas 2D en una textura que sigue al jugador.
// R = altura, G = altura anterior, B = espuma. Solo trabaja mientras queda movimiento.
import * as THREE from 'three';

const SIZE = 256, SPAN = 84, CELL = SPAN / SIZE, MAX = 24, HZ = 60;
const FS = /* glsl */`
uniform sampler2D uPrev; uniform vec2 uShift; uniform vec3 uDrop[${MAX}]; uniform vec4 uDropB[${MAX}]; uniform int uN; uniform vec2 uCenter;
varying vec2 vUv;
void main(){
  vec2 px=vec2(${(1 / SIZE).toFixed(8)}), u=vUv+uShift;
  vec4 c=texture2D(uPrev,u);
  float l=texture2D(uPrev,u-vec2(px.x,0.)).r, r=texture2D(uPrev,u+vec2(px.x,0.)).r, d=texture2D(uPrev,u-vec2(0.,px.y)).r, t=texture2D(uPrev,u+vec2(0.,px.y)).r;
  float dl=texture2D(uPrev,u-px).r, dr=texture2D(uPrev,u+vec2(px.x,-px.y)).r, tl=texture2D(uPrev,u+vec2(-px.x,px.y)).r, tr=texture2D(uPrev,u+px).r;
  float lap=(l+r+d+t)*.2+(dl+dr+tl+tr)*.05-c.r;
  float n=c.r+(c.r-c.g)*.988+lap*.16; n*=.9965;
  vec2 fo=vec2(0.); float foam=mix(c.b,(texture2D(uPrev,u+vec2(px.x,0.)).b+texture2D(uPrev,u-vec2(px.x,0.)).b+texture2D(uPrev,u+vec2(0.,px.y)).b+texture2D(uPrev,u-vec2(0.,px.y)).b)*.25,.05)*.9925-.0004;
  vec2 w=uCenter+(vUv-.5)*${SPAN.toFixed(1)};
  for(int i=0;i<${MAX};i++){ if(i>=uN) break;
    vec2 q=w-uDrop[i].xy; float s=uDropB[i].x, g=exp(-dot(q,q)/(s*s));
    n-=uDrop[i].z*g*(1.-dot(q,q)/(s*s)); foam+=uDropB[i].y*exp(-dot(q,q)/(s*s*1.6));
  }
  n=.24*tanh(n/.24); // varias gotas seguidas no deben levantar una pared
  float e=smoothstep(.5,.44,max(abs(vUv.x-.5),abs(vUv.y-.5)));
  gl_FragColor=vec4(n*e,c.r*e,clamp(foam,0.,1.4)*e,1.);
}`;

export function createRipples(ctx) {
  const mk = () => new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  let a = null, b = null; const drops = []; let energy = 0, acc = 0;
  const center = new THREE.Vector2(1e6, 1e6), next = new THREE.Vector2();
  const u = {
    uPrev: { value: null }, uShift: { value: new THREE.Vector2() }, uCenter: { value: center }, uN: { value: 0 },
    uDrop: { value: Array.from({ length: MAX }, () => new THREE.Vector3()) }, uDropB: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FS, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); mesh.frustumCulled = false; const cam = new THREE.Camera(), scene = new THREE.Scene(); scene.add(mesh);
  const api = {
    /** Uniforms que lee la superficie: textura y (centro x, centro z, 1/lado, activo). */
    uniforms: { uRip: { value: null }, uRipC: { value: new THREE.Vector4(0, 0, 1 / SPAN, 0) } }, cell: CELL,
    add(x, z, strength = 1, radius = 0, foam = 1) {
      if (drops.length >= 160) return;
      const s = Math.min(Math.abs(strength), 6);
      drops.push(x, z, 0.085 * s, radius || 0.6 + 0.22 * s, (0.22 + 0.22 * s) * foam); energy = Math.max(energy, 6 + 2 * s);
    },
    update(dt, focus) {
      energy -= dt; const ru = api.uniforms;
      if (energy <= 0) { drops.length = 0; ru.uRipC.value.w = 0; return; }
      const r = ctx.renderer ?? ctx.render?.renderer; if (!r) return;
      if (!a) { a = mk(); b = mk(); r.initRenderTarget(a); r.initRenderTarget(b); }
      acc = Math.min(acc + dt, 3 / HZ); if (acc < 1 / HZ) return;
      const prevRT = r.getRenderTarget(), ac = r.autoClear, xr = r.info.autoReset; r.autoClear = false;
      while (acc >= 1 / HZ) {
        acc -= 1 / HZ;
        next.set(Math.round(focus.x / CELL) * CELL, Math.round(focus.z / CELL) * CELL);
        if (Math.hypot(next.x - center.x, next.y - center.y) < 6) next.copy(center); // recentra a saltos
        u.uShift.value.set((next.x - center.x) / SPAN, (next.y - center.y) / SPAN); center.copy(next);
        const n = Math.min(MAX, drops.length / 5); u.uN.value = n;
        for (let i = 0; i < n; i++) { const o = i * 5; u.uDrop.value[i].set(drops[o], drops[o + 1], drops[o + 2]); u.uDropB.value[i].set(drops[o + 3], drops[o + 4], 0, 0); }
        drops.splice(0, n * 5);
        u.uPrev.value = a.texture; r.setRenderTarget(b); r.render(scene, cam); const t = a; a = b; b = t;
      }
      r.setRenderTarget(prevRT); r.autoClear = ac; r.info.autoReset = xr;
      ru.uRip.value = a.texture; ru.uRipC.value.set(center.x, center.y, 1 / SPAN, 1);
    },
  };
  return api;
}
