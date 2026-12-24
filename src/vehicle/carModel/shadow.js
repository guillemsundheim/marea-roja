// Sombras baratas: las ~17 piezas del coche solo se dibujan en la cascada cercana (0-13 m); en las demas proyecta una
// unica malla sacada del modelo lejano. Se decide en intersectsFrustum, que three consulta por malla y por cascada: los
// recortes de cascada de render llevan `minRadius` (0.02 la primera, 0.06 o mas las otras) y el de la camara no lleva nada.
import * as THREE from 'three';

const FAR = 0.04;

/** Pieza completa: fuera de las cascadas lejanas mientras siga montada. */
function pieceIntersects(frustum) { return !(frustum.minRadius > FAR && !this.parent?.userData.loose) && frustum.intersectsObject(this); }
/** Sustituta: solo existe para las cascadas lejanas. */
function proxyIntersects(frustum) { return frustum.minRadius > FAR && frustum.intersectsObject(this); }

export function shadowPiece(mesh) { mesh.intersectsFrustum = pieceIntersects; }

class ProxyMesh extends THREE.Mesh {
  constructor(g, m) { super(g, m); this.name = 'sombra'; this.castShadow = true; this.receiveShadow = false; this.intersectsFrustum = proxyIntersects; this.userData.noRegister = true; this.scale.setScalar(0.985); this.position.y = 0.008; }
  raycast() {}
  clone() { return new ProxyMesh(this.geometry, this.material); }
}

/** Une chapa, molduras y ruedas del modelo lejano en una malla solo de posiciones (algo encogida para no sombrear la chapa real). */
export function shadowProxy(prims) {
  const src = (prims ?? []).filter((p) => p.mat !== 'glass' && p.mat !== 'light').map((p) => p.geometry); if (!src.length) return null;
  const pos = new Float32Array(src.reduce((n, g) => n + g.attributes.position.count, 0) * 3), idx = new Uint16Array(src.reduce((n, g) => n + g.index.count, 0)); let v = 0, k = 0;
  for (const { attributes: { position: p }, index } of src) {
    for (let i = 0; i < p.count; i++) { pos[(v + i) * 3] = p.getX(i); pos[(v + i) * 3 + 1] = p.getY(i); pos[(v + i) * 3 + 2] = p.getZ(i); }
    for (let i = 0; i < index.count; i++) idx[k++] = index.getX(i) + v;
    v += p.count;
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  return new ProxyMesh(g, new THREE.MeshBasicMaterial({ name: 'car_sombra', colorWrite: false, depthWrite: false }));
}
