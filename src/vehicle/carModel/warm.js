// Precalentado de los programas del coche. Compilados al dibujar el primer coche bloquean 1,3-2,2 s dentro de un fotograma;
// aqui se compilan en paralelo y sin bloquear, y las mallas de muestra se conservan para que three no los tire entre carreras.
// createCarModel lo espera solo; llamarlo durante la carga (warmCarPrograms(ctx)) ahorra ademas esa espera al salir.
import * as THREE from 'three';
import { carUniforms, paintMaterial, trimMaterial, lightMaterial, glassMaterial, tireMaterial } from './materials.js';
import { beamSample } from './beam.js';

let job = null;

export function warmCarPrograms(ctx) {
  return job ??= (async () => {
    const { renderer, scene, camera } = ctx; if (!renderer?.compileAsync || !scene || !camera) return null;
    const u = carUniforms({ color: '#fff', color2: '#fff' }, { spec: {}, texture: null }), g = new THREE.BufferGeometry(), group = new THREE.Group();
    for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['aCol', 4], ['aPbr', 4], ['aDamage', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * n), n));
    for (const m of [paintMaterial(u), trimMaterial(u), lightMaterial(u), tireMaterial(u), glassMaterial()]) { const o = new THREE.Mesh(g, m); o.receiveShadow = m.name !== 'car_glass'; group.add(o); }
    ctx.render?.registerObject?.(group); const b = beamSample(ctx); if (b) group.add(b);
    // el programa depende del destino: se compila para el del pase principal
    const old = renderer.getRenderTarget(), rt = ctx.render?.post?.A; if (rt) renderer.setRenderTarget(rt);
    let p; try { p = renderer.compileAsync(group, camera, scene); } finally { renderer.setRenderTarget(old); }
    await p; return group;
  })().catch((e) => { console.warn('[cars] precalentado:', e?.message ?? e); return null; });
}
