// Carga de los flipbooks. Cada atlas volumetrico llega en 3 webp opacos (luces A, luces B, alfa+emision) y se
// empaqueta en 2 texturas RGBA en la GPU para gastar la mitad de lecturas por pixel.
import * as THREE from 'three';
import { MOVIL } from '../core/device.js';
import { ligero } from '../core/ligero.js';

// Vite solo sirve en la raiz lo que habia en public/ al arrancar; en desarrollo se pide por su ruta real
const DIR = (import.meta.env?.DEV ? 'public/' : '') + 'textures/fx/';
export function createTextures(ctx) {
  const loader = new THREE.TextureLoader(), all = [];
  const load = (name, mips = true) => {
    const t = loader.load(ligero(DIR + name), undefined, undefined, MOVIL ? () => new THREE.ImageLoader().load(DIR + name, (im) => { t.image = im; t.needsUpdate = true; }) : undefined); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.name = 'fx.' + name;
    all.push(new Promise((r) => { const w = setInterval(() => { if (t.image?.complete ?? t.image) { clearInterval(w); r(); } }, 15); setTimeout(() => { clearInterval(w); r(); }, 15000); })); return t;
  };
  const src = {}; for (const k of ['humo', 'explosion']) src[k] = ['a', 'b', 'c'].map((c) => load(`${k}_${c}.webp`, false));
  const flame = load('llama.webp'), liquid = load('liquido.webp'), decals = load('calcos.webp'); decals.anisotropy = 8;
  let uniforms = null, packed = false;

  const pack = (renderer) => {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D a, b; uniform float k; varying vec2 u; void main(){ vec3 c = texture2D(b, u).rgb; gl_FragColor = vec4(texture2D(a, u).rgb, k < 0.5 ? c.r : c.g); }' }));
    quad.frustumCulled = false; const sc = new THREE.Scene(); sc.add(quad); const cam = new THREE.Camera(), old = renderer.getRenderTarget(), auto = renderer.autoClear, xr = renderer.shadowMap.autoUpdate; renderer.autoClear = true; renderer.shadowMap.autoUpdate = false;
    const out = {};
    for (const k in src) out[k] = [0, 1].map((i) => {
      const w = src[k][0].image?.width || 4, rt = new THREE.WebGLRenderTarget(w, w, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.texture.name = `fx.${k}.${i}`;
      quad.material.uniforms.a.value = src[k][i]; quad.material.uniforms.b.value = src[k][2]; quad.material.uniforms.k.value = i; renderer.setRenderTarget(rt); renderer.render(sc, cam); return rt.texture;
    });
    renderer.setRenderTarget(old); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = xr; for (const k in src) src[k].forEach((t) => t.dispose()); quad.geometry.dispose(); quad.material.dispose();
    uniforms.tPuffA.value = out.humo[0]; uniforms.tPuffB.value = out.humo[1]; uniforms.tExpA.value = out.explosion[0]; uniforms.tExpB.value = out.explosion[1]; packed = true;
  };
  if (MOVIL) ctx.events?.on('render:restored', () => { if (packed) pack(ctx.renderer); }); // los flipbooks solo existian en la GPU
  return {
    puffGrid: 6, decals, ready: Promise.all(all),
    bind(u) { uniforms = u; u.tFlame.value = flame; u.tLiquid.value = liquid; },
    /** Empaqueta cuando haya renderer (el de render, o el de respaldo de main.js). */
    ensure() { if (!packed && ctx.renderer) pack(ctx.renderer); return packed; },
  };
}
