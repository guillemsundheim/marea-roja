// Colliders fijos de lo que no se rompe y lista de obstaculos para la IA y los zombis.
import { GROUPS } from '../../core/groups.js';

export class Solids {
  constructor(ctx) { this.ctx = ctx; this.obstacles = []; this.n = 0; }
  _add(desc, kind, info) {
    const { physics, colliderInfo } = this.ctx; if (!physics) return null; this.n++;
    const c = physics.createCollider(desc.setCollisionGroups(GROUPS.world).setFriction(kind === 'ramp' ? 0.9 : 0.35).setRestitution(0.1)); colliderInfo?.set(c.handle, { kind, ...info }); return c;
  }
  _rot(ry) { return { x: 0, y: Math.sin(ry / 2), z: 0, w: Math.cos(ry / 2) }; }
  box(x, y, z, hx, hy, hz, ry = 0, kind = 'static', name) { this.obstacles.push({ x, z, r: Math.hypot(hx, hz), hx, hz, ry, kind: name }); return this._add(this.ctx.RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(this._rot(ry)), kind, { name }); }
  cyl(x, y, z, r, h, name) { this.obstacles.push({ x, z, r, kind: name }); return this._add(this.ctx.RAPIER.ColliderDesc.cylinder(h / 2, r).setTranslation(x, y + h / 2, z), 'static', { name }); }
  /** Rampa que sube hacia +Z local. prof(t) = altura en t = 0..1. */
  ramp(x, y, z, ry, L, W, prof) {
    const n = 12, v = [], t = [], c = Math.cos(ry), s = Math.sin(ry), put = (lx, ly, lz) => v.push(x + c * lx + s * lz, y + ly, z - s * lx + c * lz);
    for (let i = 0; i <= n; i++) { const u = i / n, h = prof(u) + 0.035; put(-W / 2, h, L * u); put(W / 2, h, L * u); put(-W / 2, -0.8, L * u); put(W / 2, -0.8, L * u); }
    for (let i = 0; i < n; i++) { const a = i * 4, b = a + 4; t.push(a, b, a + 1, a + 1, b, b + 1, a, a + 2, b, a + 2, b + 2, b, a + 1, b + 1, a + 3, a + 3, b + 1, b + 3); }
    const e = n * 4; t.push(e, e + 2, e + 1, e + 1, e + 2, e + 3);
    return this._add(this.ctx.RAPIER.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(t)), 'ramp', {});
  }
  /** Lo mismo de una sola pieza convexa y pendiente recta: en la malla, la panza tropieza con las aristas de dentro y uno de cada cuatro saltos sale al doble de alto. Empieza al 10 % para ir pegada a la curva del modelo. */
  falca(x, y, z, ry, L, W, H) {
    const v = [], c = Math.cos(ry), s = Math.sin(ry); for (const lx of [-W / 2, W / 2]) for (const [ly, lz] of [[0, L * 0.1], [H + 0.035, L], [-0.8, L * 0.1], [-0.8, L]]) v.push(x + c * lx + s * lz, y + ly, z - s * lx + c * lz);
    return this._add(this.ctx.RAPIER.ColliderDesc.convexHull(new Float32Array(v)), 'ramp', {});
  }
}
