// Altura pisable con cache perezosa (rejilla de 1 m, bilineal): heightAt es cara para miles de consultas por frame.
import * as T from '../../core/track.js';

const { BOUNDS: BB } = T, W = Math.ceil(BB.maxX - BB.minX) + 2, H = Math.ceil(BB.maxZ - BB.minZ) + 2, grid = new Float32Array(W * H).fill(NaN), p = {}, floor = Math.floor;
/** Mapa con vacio: los zombis miran donde pisan, los cuerpos resbalan por el talud y lo que cae al mar de nubes se retira. */
export const ABISMO = !T.MAR || !!T.DEF.desnivells, NUBES = T.DEF.fons ?? (T.MAR ? -30 : 34);
/** Anfiteatro: el terreno es un cono liso por debajo de las gradas de obra; se pisa a media altura de escalon. 0: ahi no hay gradas. */
const AMF = T.LLOC?.ARENA?.fila ? T.LLOC : null; function grada(x, z) {
  const A = AMF.ARENA; if (Math.abs(x - A.x) > 62 || Math.abs(z - A.z) > 52) return 0; const e = AMF.elip(x, z); if (e.d < 0.3 || e.d > A.repla + AMF.files(e.c, e.s) * A.fila || (AMF.drecera(x, z, 4)?.d ?? 9) < 0.8) return 0;
  return A.y + A.podi + (e.d > A.repla ? (e.d - A.repla) * A.alt / A.fila + 0.25 : 0);
}
/** Lago helado: se pisa la placa, medio metro por encima del fondo que da heightAt; en el agua abierta, el pozo. */
const GEL = T.LLOC?.llac ? T.LLOC.LLAC_Y : -1e9, cota = (x, z) => { const h = T.heightAt(x, z), g = AMF ? grada(x, z) : 0; if (g) return g; return h < GEL && T.LLOC.llac(x, z) < 0.3 && T.LLOC.aigua(x, z) === null ? GEL : h; };
/** Altura exacta: calzada, acera (con bordillo), tablero del puente o terreno. */
export function exact(x, z) {
  T.project(x, z, p); const a = Math.abs(p.lat); if (p.dist > p.hw + 8) return cota(x, z);
  if (a <= p.hw) return p.y; const sw = T.sidewalk(p.s)[p.lat < 0 ? 0 : 1]; if (sw && a <= p.hw + sw) return p.y + 0.11; return cota(x, z);
}
const node = (i, j) => { const k = j * W + i; let v = grid[k]; if (v !== v) v = grid[k] = exact(BB.minX + i, BB.minZ + j); return v; };
const ST = T.PUNTA?.stair, FLOOR = T.PUNTA?.F;
/** Celda con escalon (muro, cortado, borde de un tablero): la bilineal de 1 m haria una cuesta, asi que se parte en 4 x 4. */
const finas = new Map(); function fina(i, j, f, g) {
  const k = j * W + i; let a = finas.get(k); if (!a) { finas.set(k, (a = new Float32Array(25))); for (let n = 0; n < 25; n++) a[n] = exact(BB.minX + i + (n % 5) / 4, BB.minZ + j + floor(n / 5) / 4); }
  const u = f * 4, v = g * 4, c = Math.min(3, floor(u)), r = Math.min(3, floor(v)), s = u - c, t = v - r, o = r * 5 + c; return (a[o] + (a[o + 1] - a[o]) * s) * (1 - t) + (a[o + 5] + (a[o + 6] - a[o + 5]) * s) * t;
}
export function groundY(x, z) {
  if (ST && x >= ST.x0 && x < ST.x1 + 1.3 && z >= ST.z0 - 0.6 && z <= ST.z1 + 0.6) return ST.y + (FLOOR - ST.y) * Math.min(1, (x - ST.x0) / (ST.x1 - ST.x0)); // escalinata: a ras de peldaño, de baranda a baranda
  const u = Math.min(W - 2.001, Math.max(0, x - BB.minX)), v = Math.min(H - 2.001, Math.max(0, z - BB.minZ)), i = floor(u), j = floor(v), f = u - i, g = v - j;
  const a = node(i, j), b = node(i + 1, j), c = node(i, j + 1), d = node(i + 1, j + 1); if (ABISMO && Math.max(a, b, c, d) - Math.min(a, b, c, d) > 1.2) return fina(i, j, f, g); return (a + (b - a) * f) * (1 - g) + (c + (d - c) * f) * g;
}
/** Suelo para un cuerpo que esta a la altura y: si lo pisable le queda muy por encima, ha caido por fuera de un tablero o de un muro y manda el terreno de debajo. */
export function suelo(x, z, y) {
  const g = groundY(x, z); if (!(g - y > 2.5)) return g; const h = T.heightAt(x, z), b = T.LLOC?.subsol ? T.LLOC.subsol(x, z, h, T.project(x, z, p)) : h; return b < y + 2.5 ? b : g;
}
/** Ladera empinada en (x, z): normal del suelo, o null si es llano. Quien este metido `hondo` metros sale por ella: hacia arriba, un cortado lo mandaria a la cumbre. */
const nor = { x: 0, y: 1, z: 0, d: 0 };
export function talud(x, z, hondo) {
  const gx = (groundY(x + 0.35, z) - groundY(x - 0.35, z)) / 0.7, gz = (groundY(x, z + 0.35) - groundY(x, z - 0.35)) / 0.7, n2 = 1 + gx * gx + gz * gz; if (n2 < 1.4) return null;
  const k = 1 / Math.sqrt(n2); nor.x = -gx * k; nor.y = k; nor.z = -gz * k; nor.d = hondo * k; return nor;
}
/** Empuje para sacar (x, z), con radio `pad`, de un obstaculo de props (circulo o caja girada). null si no lo toca. */
const push = { x: 0, z: 0 };
export function pushOut(o, x, z, pad) {
  const dx = x - o.x, dz = z - o.z;
  if (o.hx === undefined) { const r = (o.r ?? 0.5) + pad, d2 = dx * dx + dz * dz; if (d2 >= r * r || d2 < 1e-6) return null; const d = Math.sqrt(d2), k = (r - d) / d; push.x = dx * k; push.z = dz * k; return push; }
  const c = Math.cos(o.ry ?? 0), s = Math.sin(o.ry ?? 0), u = dx * c - dz * s, v = dx * s + dz * c, pu = o.hx + pad - Math.abs(u), pv = o.hz + pad - Math.abs(v); if (pu <= 0 || pv <= 0) return null;
  const a = pu < pv ? Math.sign(u || 1) * pu : 0, b = pu < pv ? 0 : Math.sign(v || 1) * pv; push.x = a * c + b * s; push.z = -a * s + b * c; return push;
}
