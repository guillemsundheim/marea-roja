// Altura pisable con cache perezosa (rejilla de 1 m, bilineal): heightAt es cara para miles de consultas por frame.
import * as T from '../../core/track.js';

const { BOUNDS: BB } = T, W = Math.ceil(BB.maxX - BB.minX) + 2, H = Math.ceil(BB.maxZ - BB.minZ) + 2, grid = new Float32Array(W * H).fill(NaN), p = {}, floor = Math.floor;
/** Altura exacta: calzada, acera (con bordillo), tablero del puente o terreno. */
export function exact(x, z) {
  T.project(x, z, p); const a = Math.abs(p.lat); if (p.dist > p.hw + 8) return T.heightAt(x, z);
  if (a <= p.hw) return p.y; const sw = T.sidewalk(p.s)[p.lat < 0 ? 0 : 1]; if (sw && a <= p.hw + sw) return p.y + 0.11; return T.heightAt(x, z);
}
const node = (i, j) => { const k = j * W + i; let v = grid[k]; if (v !== v) v = grid[k] = exact(BB.minX + i, BB.minZ + j); return v; };
const { stair: ST, F: FLOOR } = T.PUNTA;
export function groundY(x, z) {
  if (x >= ST.x0 && x < ST.x1 + 1.3 && z >= ST.z0 - 0.6 && z <= ST.z1 + 0.6) return ST.y + (FLOOR - ST.y) * Math.min(1, (x - ST.x0) / (ST.x1 - ST.x0)); // escalinata: a ras de peldaño, de baranda a baranda
  const u = Math.min(W - 2.001, Math.max(0, x - BB.minX)), v = Math.min(H - 2.001, Math.max(0, z - BB.minZ)), i = floor(u), j = floor(v), f = u - i, g = v - j;
  const a = node(i, j), b = node(i + 1, j), c = node(i, j + 1), d = node(i + 1, j + 1); return (a + (b - a) * f) * (1 - g) + (c + (d - c) * f) * g;
}
/** Empuje para sacar (x, z), con radio `pad`, de un obstaculo de props (circulo o caja girada). null si no lo toca. */
const push = { x: 0, z: 0 };
export function pushOut(o, x, z, pad) {
  const dx = x - o.x, dz = z - o.z;
  if (o.hx === undefined) { const r = (o.r ?? 0.5) + pad, d2 = dx * dx + dz * dz; if (d2 >= r * r || d2 < 1e-6) return null; const d = Math.sqrt(d2), k = (r - d) / d; push.x = dx * k; push.z = dz * k; return push; }
  const c = Math.cos(o.ry ?? 0), s = Math.sin(o.ry ?? 0), u = dx * c - dz * s, v = dx * s + dz * c, pu = o.hx + pad - Math.abs(u), pv = o.hz + pad - Math.abs(v); if (pu <= 0 || pv <= 0) return null;
  const a = pu < pv ? Math.sign(u || 1) * pu : 0, b = pu < pv ? 0 : Math.sign(v || 1) * pv; push.x = a * c + b * s; push.z = -a * s + b * c; return push;
}
