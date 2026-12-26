// Lo que se mueve sin fisica: haz del faro, veleros y boyas sobre las olas, y las piezas con recorrido propio de cada mapa (cabinas, trenes).
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);

export class Landmarks {
  static actual = null; // el del mapa cargado: las partes de un mapa solo reciben el kit y lo piden aqui
  constructor(ctx, field) { this.ctx = ctx; this.field = field; this.floats = []; this.beams = []; this.movils = []; this.t = 0; this.k = 0; Landmarks.actual = this; }
  float(kind, x, z, ry, s = 1, tint = '#ffffff') { const c = new THREE.Color(tint), d = this.field.addDynamic(kind, { m: new Float32Array(16), t: [c.r, c.g, c.b, 1] }); if (d) { this.floats.push({ d, x, z, ry, s, big: kind === 'sailboat' }); } }
  /** Pieza que recorre un camino: fn(t, m) escribe la matriz (16) en cada fotograma, o devuelve false para esconderla. */
  mou(kind, fn, tint = '#ffffff') { const c = new THREE.Color(tint), d = this.field.addDynamic(kind, { m: new Float32Array(16), t: [c.r, c.g, c.b, 1] }); if (d) this.movils.push({ d, fn }); return d; }
  beam(x, y, z) {
    const g = new THREE.CylinderGeometry(0.5, 7, 130, 20, 1, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, 65);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vL; varying vec3 vN, vV; void main(){ vL = position.z / 130.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float vL; varying vec3 vN, vV; void main(){ float e = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * pow(e, 2.0) * pow(1.0 - vL, 2.0) * 0.16, 1.0); }' });
    const o = new THREE.Group(); for (const s of [0, 1]) { const m = new THREE.Mesh(g, mat); m.rotation.y = s * Math.PI; o.add(m); } o.position.set(x, y, z); o.name = 'haz del faro'; o.userData.noRegister = true; this.ctx.scene.add(o); this.beams.push(o);
  }
  update(dt) {
    this.t += dt; const cam = this.ctx.camera.position; for (const b of this.beams) b.rotation.y += dt * 0.55;
    const h = this.ctx.ocean?.heightAt;
    for (const f of this.floats) {
      if ((this.k + 1) % 2 && cam.distanceToSquared(_p.set(f.x, 0, f.z)) > 90000) continue; const t = this.t + f.x, L = f.big ? 2.5 : 0.5, c = Math.cos(f.ry), s = Math.sin(f.ry);
      const y = h ? h(f.x, f.z) : Math.sin(t) * 0.15, a = h ? Math.atan2(h(f.x - s * L, f.z - c * L) - h(f.x + s * L, f.z + c * L), 2 * L) : 0, b = Math.sin(t * 0.7) * 0.04;
      _m.compose(_p.set(f.x, y, f.z), _q.setFromEuler(_e.set(a * 0.6, f.ry, b, 'YXZ')), _s.setScalar(f.s)); _s.setScalar(1); f.d.m.set(_m.elements); f.d.kind.dynDirty = true;
    }
    for (const { d, fn } of this.movils) { if (fn(this.t, d.m) === false) d.m[13] = -1e6; d.kind.dynDirty = true; } // escondida = fuera del corte por distancia
    this.k++;
  }
}
