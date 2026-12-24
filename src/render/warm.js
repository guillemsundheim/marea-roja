// Compilacion por adelantado. three compila cada programa la primera vez que lo dibuja y ahi espera al controlador;
// si se piden antes, el controlador los compila en paralelo mientras la CPU sigue con otra cosa.
import * as THREE from 'three';

const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };

/** Hace de escena para renderer.compile: objetos y luces a medida, sin tocar la escena real. */
const stage = (objects, lights = [], extra) => ({ traverse: (f) => objects.forEach(f), traverseVisible: (f) => lights.forEach(f), ...extra });

export class Warmer {
  /** target: destino con el que se dibujara (cambia la clave del programa). */
  constructor(renderer, camera) { this.r = renderer; this.cam = camera; this.wait = new Set(); }

  _compile(objects, lights, target, world) {
    if (!objects.length) return []; const r = this.r, old = r.getRenderTarget(); r.setRenderTarget(target);
    let mats = []; try { mats = [...r.compile(stage(objects), this.cam, stage([], lights, world))]; } catch (e) { console.warn('[render] compilacion adelantada:', e); }
    r.setRenderTarget(old); mats.forEach((m) => this.wait.add(m)); return mats;
  }
  /** Pases a pantalla completa (FullPass o materiales). */
  passes(list, target) { return this._compile(list.map((p) => { const m = new THREE.Mesh(tri, p.material ?? p); m.frustumCulled = false; return m; }), [], target); }

  /** Materiales de un modulo recien creado, con las luces que habra en la partida. scene: de donde salen niebla y entorno. */
  objects(roots, lights, scene, target) {
    const list = [], own = []; for (const o of roots) o.traverse((c) => { if (c.isLight) own.push(c); else if (c.material) list.push(c); });
    // las luces reales sustituyen a las de reserva del mismo tipo
    const all = [...own, ...lights.filter((l) => !own.some((o) => o.type === l.type))];
    return this._compile(list, all, target, { isScene: true, fog: scene.fog, environment: scene.environment, environmentRotation: scene.environmentRotation });
  }

  /** Variantes de profundidad con las que three dibujara el mapa de sombras (copia de WebGLShadowMap.getDepthMaterial). */
  shadows(scene, lights, target) {
    const seen = new Set(), list = [];
    scene.traverse((o) => {
      if (!o.castShadow || !o.isMesh || !o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const cut = m.alphaTest > 0 && (m.map || m.alphaMap), side = m.shadowSide ?? SHADOW_SIDE[m.side], c = o.customDepthMaterial, g = o.geometry;
        const key = [c?.uuid, side, cut ? m.uuid : '', o.isInstancedMesh, !!o.instanceColor, o.isSkinnedMesh, o.isBatchedMesh, g.morphAttributes?.position?.length, m.displacementMap?.uuid].join();
        if (seen.has(key)) continue; seen.add(key);
        const d = c ?? new THREE.MeshDepthMaterial(); d.side = side; d.alphaMap = m.alphaMap ?? null; d.alphaTest = m.alphaTest; d.map = m.map ?? null;
        d.displacementMap = m.displacementMap ?? null; d.displacementScale = m.displacementScale; d.displacementBias = m.displacementBias;
        list.push(Object.create(o, { material: { value: d } }));
      }
    });
    return this._compile(list, lights, target);
  }

  /** Deja contadas las luces de la escena real: el primer mapa de sombras se dibuja antes de que three lo haga. */
  lights(scene) { this.r.compile(stage([]), this.cam, scene); }

  isReady(mats) { return mats.every((m) => { const p = this.r.properties.get(m).currentProgram; return !p || p.isReady(); }); }
  /** Espera a todo lo pedido hasta ahora sin bloquear el hilo. */
  async done(limit = 20000) {
    const end = performance.now() + limit;
    for (;;) { for (const m of this.wait) if (this.isReady([m])) this.wait.delete(m); if (!this.wait.size || performance.now() > end) break; await new Promise((r) => setTimeout(r, 8)); }
    this.wait.clear();
  }
}
