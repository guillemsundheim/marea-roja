// Bosque de Montserrat. Encinar cerrado en canales, rellanos y bajo la carretera; pinos altos cerca de Santa Cecilia; cipreses en
// hilera; boj, romero y brezo en las cunetas; matas en las repisas y al pie de las agujas. Junto a la pista, arbol a arbol y
// con choque; en las laderas, rodales de diez copas inclinados con el terreno. Lo que sobra a lo lejos lo pinta el suelo.
import * as THREE from 'three';
import { fbm, clamp } from '../../../core/noise.js';
import { SOLID } from '../kit.js';
import { FORMES, plantAgulles, formGeometry } from '../../terrain/agulles.js';

Object.assign(SOLID, { alzina_a: ['cyl', 0.34, 3], alzina_b: ['cyl', 0.38, 3.4], pi_a: ['cyl', 0.24, 9], pi_b: ['cyl', 0.22, 5], xiprer: ['cyl', 0.26, 8] });

/** Atajos de tierra entre herraduras: [x, z] de cada quiebro. Sin troncos ni matas en su anchura. */
export const DRECERES = [[[590, -57], [588, -8], [593, 41]], [[664, 52], [655, 104], [640, 157]]];
const seg = (a, b, x, z) => { const u = b[0] - a[0], v = b[1] - a[1], t = clamp(((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v), 0, 1); return Math.hypot(x - a[0] - u * t, z - a[1] - v * t); };
const drecera = (x, z) => { let m = 1e9; if (x > 560 && x < 700 && z > -90 && z < 190) for (const l of DRECERES) for (let i = 1; i < l.length; i++) m = Math.min(m, seg(l[i - 1], l[i], x, z)); return m; };

/** Las agujas como solidos: dentro(x, y, z, aire) y sus repisas. Usa la malla lejana de cada forma. */
function roques() {
  const SEG = 14, ROWS = 10, C = 60, G = FORMES.map((f) => formGeometry(f, SEG, ROWS)), hash = new Map(), list = plantAgulles().map(([k, x, y, z, rot, H, w]) => ({ k, x, y, z, H, w: H * w, c: Math.cos(rot), s: Math.sin(rot), R: G[k].boundingSphere.radius * Math.max(H, H * w) * 0.75 }));
  for (const a of list) for (let i = Math.floor((a.x - a.R) / C); i <= Math.floor((a.x + a.R) / C); i++) for (let j = Math.floor((a.z - a.R) / C); j <= Math.floor((a.z + a.R) / C); j++) { const q = i * 9973 + j; if (!hash.has(q)) hash.set(q, []); hash.get(q).push(a); }
  /** Poligono de la fila mas cercana a la cota: el punto (ya en el marco de la aguja) queda dentro. */
  const inside = (a, x, y, z, aire) => {
    const h = (y - a.y) / a.H; if (h > 1.02 || Math.hypot(x - a.x, z - a.z) > a.R) return false; const P = G[a.k].attributes.position, dx = (x - a.x) / a.w, dz = (z - a.z) / a.w, d = Math.hypot(dx, dz) || 1, m = Math.max(0, 1 - aire / a.w / d), lx = (a.c * dx - a.s * dz) * m, lz = (a.s * dx + a.c * dz) * m; let row = 0; while (row < ROWS - 1 && P.getY((row + 1) * SEG) < h) row++;
    let odd = false; for (let i = 0, j = SEG - 1; i < SEG; j = i++) { const o = row * SEG, xi = P.getX(o + i), zi = P.getZ(o + i), xj = P.getX(o + j), zj = P.getZ(o + j); if (zi > lz !== zj > lz && lx < ((xj - xi) * (lz - zi)) / (zj - zi) + xi) odd = !odd; } return odd;
  };
  return { list, G, dentro: (x, y, z, aire = 1) => { const a = hash.get(Math.floor(x / C) * 9973 + Math.floor(z / C)); return !!a && a.some((q) => inside(q, x, y, z, aire)); } };
}

export function bosc(k, ctx) {
  const { r, rnd, take, free, T, ground, wrap } = k, L = T.LLOC, cami = (x, z, m) => (L.drecera(x, z)?.d ?? 9) < m, // el camino de verdad: ahi no se planta, pero el hueco queda tomado
    put = (q, x, z, o) => (cami(x, z, 1.3) ? take(x, z, o.rad ?? 1) : k.put(q, x, z, o)), field = { add: (q, x, y, z, o) => (cami(x, z, 0.4) ? null : k.field.add(q, x, y, z, o)) }, Z = T.ZONES, N = T.LENGTH, _p = {}, _s = {}, col = new THREE.Color();
  const R = roques(), t0 = performance.now();
  /** Verdes: oliva oscuro que vira a pardo, a ceniza o a amarillo de brote. */
  const verd = (x, z, v = 1) => { const n = fbm(x / 70, z / 70, 2, 611), q = rnd(0.82, 1.16) * v; return col.setRGB(q * (1.02 + 0.30 * n + rnd(-0.06, 0.14)), q, q * (0.86 - 0.22 * n)).clone(); };
  const obra = [[L.PLAZA, 4], [L.ATRI, 4], [L.RECINTE, 4], [L.GRADES, 3], [L.MIRADOR, 4], [L.AERI, 4], [L.COVA, 3], [L.CECILIA, 1]];
  /** Suelo ocupado por lo construido, la via, los cables o un atajo. */
  const vedat = (x, z, m) => obra.some(([q, e]) => x > q.x0 - e - m && x < q.x1 + e + m && z > q.z0 - e - m && z < q.z1 + e + m) || (z > -40 && z < 80 && x > -190 && x < 345 && L.via(x, z).d < 7 + m) || (z > 10 && Math.abs(x - 10) < 8 + m) || (x < -180 && x > -312 && z < -46 && z > -90 && L.pujada(x, z).d < 8 + m) || drecera(x, z) < 5.5 + m;
  /** Pendiente del suelo en p: [dy/dx, dy/dz]. */
  const cae = (x, z, y, e) => [(ground(x + e, z) - y) / e, (ground(x, z + e) - y) / e];
  /** Lo que queda al aire a e metros de p por el lado que mas baja, con la base inclinada segun g. */
  const aire = (x, z, y, e, g = [0, 0]) => Math.max(y + g[0] * e - ground(x + e, z), y - g[0] * e - ground(x - e, z), y + g[1] * e - ground(x, z + e), y - g[1] * e - ground(x, z - e));

  // lado de fuera de las curvas por donde se sale un coche lanzado: +1 derecha, -1 izquierda, 0 recta
  const fuera = new Int8Array(Math.ceil(N) + 1); for (let i = 0; i < fuera.length; i++) { const q = T.sample(i, 0, {}).k; if (Math.abs(q) > 0.0085) for (let d = -8; d < 30; d++) fuera[Math.floor(wrap(i + d))] = q > 0 ? -1 : 1; }

  // ------------------------------------------------------------------ cipreses en hilera
  const xiprer = (x, z, y = ground(x, z)) => { if (!free(x, z, 0.8) || T.project(x, z, _p).dist < _p.hw + 3.2 || drecera(x, z) < 6) return; put('xiprer', x, z, { y: y - 0.12, ry: r() * 6.28, s: [rnd(0.92, 1.15), rnd(0.82, 1.28), rnd(0.92, 1.15)], tint: verd(x, z, 0.95), rad: 1.3 }); };
  const fila = (s0, n, pas, side, off) => { for (let i = 0; i < n; i++) for (let d = 0; d < 5; d++) { const q = T.sample(wrap(s0 + i * pas), side * (off + d), {}); if (aire(q.x, q.z, ground(q.x, q.z), 0.6) > 0.5) continue; xiprer(q.x, q.z); break; } }; // al canto de un muro, un paso mas atras
  const C = L.CECILIA; for (let i = 0; i < 6; i++) xiprer(C.x1 + 2.5, C.z0 + 3 + i * 7); for (let i = 0; i < 5; i++) xiprer(C.x0 + 6 + i * 8.5, C.z0 - 3);
  const revolt = (x, z) => T.project(x, z, {}).s; // hileras por fuera de las herraduras y de dos curvas abiertas al valle
  fila(revolt(698, -122) - 30, 9, 7.5, fuera[Math.floor(revolt(698, -122))] || -1, 11.2); fila(revolt(712, 98) - 28, 9, 7.5, fuera[Math.floor(revolt(712, 98))] || -1, 11.4); fila(revolt(355, 156) - 32, 8, 8, -1, 10.6); fila(revolt(-232, 150) - 30, 7, 8.5, -1, 10.4);
  fila(Z.plaza[1] + 12, 6, 8, -1, 11.5); fila(revolt(-300, -46) - 46, 6, 7.5, 1, 11.2); // salida y entrada del recinto

  // ------------------------------------------------------------------ arboles sueltos en la franja de la carretera
  const PAS = 4.7, ALT = { alzina_a: 5.4, alzina_b: 6.8, pi_a: 13.4, pi_b: 8.6 }, cecilia = [627, -5]; let arbres = 0, troncs = 0;
  const bosquet = (x, z) => fbm(x / 58, z / 58, 3, 404), balco = (s) => T.inRange(s, Z.cornisa) || T.inRange(s, Z.cova) || (s > Z.vuelta[0] && s < Z.vuelta[0] + 150); // tramos con vistas al valle
  for (let s = 0; s < N; s += PAS) for (const side of [-1, 1]) {
    const p0 = T.sample(s, 0, _s), hw = p0.hw, out = fuera[Math.floor(s)] === side, sw = T.sidewalk(s)[side < 0 ? 0 : 1];
    for (let l = hw + sw + 5.2 + (out ? 9 : 0); l < hw + 47; l += PAS) {
      const q = T.sample(wrap(s + rnd(-1.9, 1.9)), side * (l + rnd(-1.4, 1.9)), {}), x = q.x, z = q.z, u = r(), v = r(), w = r(), p = T.project(x, z, _p);
      if (p.dist < p.hw + 4.6 + T.sidewalk(p.s)[p.lat < 0 ? 0 : 1] && !T.inRange(p.s, Z.tunel) && !T.inRange(p.s, Z.puente)) continue;
      if (vedat(x, z, 1.4) || !free(x, z, 1.7)) continue; const y = ground(x, z), dy = y - p.y;
      if (p.dist < p.hw + 9 && (T.inRange(p.s, Z.puente, 4) ? dy > -11 : T.inRange(p.s, Z.tunel, 8) && dy < 10)) continue;
      const g = cae(x, z, y, 1.6), m = Math.hypot(g[0], g[1]), b = bosquet(x, z); if (m > 1.25 || aire(x, z, y, 0.5) > 0.75 || R.dentro(x, y + 1.5, z, 1.6)) continue;
      if (b < -0.30 + (out ? 0.16 : 0) && v < 0.8 || (side < 0 && balco(s) && b < 0.13)) continue; if (m > 0.9 && v < 0.4) continue;
      const dc = Math.hypot(x - cecilia[0], z - cecilia[1]), pins = clamp(1.25 - dc / 190, 0.05, 0.8) * (b > 0.02 ? 1 : 0.4); let kind = u < pins * 0.55 ? 'pi_a' : u < pins * 0.85 ? 'pi_b' : w < 0.48 ? 'alzina_a' : 'alzina_b', sc = rnd(0.74, 1.22) * (1 - 0.30 * clamp(m - 0.35, 0, 0.8));
      // del lado del valle la copa no tapa el mar de nubes: solo asoman las que arrancan por debajo de la calzada
      if (T.heightAt(q.x + (q.x - p0.x) * 0.9, q.z + (q.z - p0.z) * 0.9) < p.y - 9 && dy + ALT[kind] * sc > 2.6 && w < 0.86) { const cap = 2.6 - dy; if (cap < 2.4) continue; kind = 'alzina_a'; sc = clamp(cap / ALT.alzina_a, 0.45, 1.1); }
      const solt = p.dist < p.hw + 36 && Math.abs(dy) < 13 && !T.inRange(p.s, Z.tunel); put(kind, x, z, { y: y - 0.12 - 0.35 * m, ry: r() * 6.28, rx: rnd(-0.05, 0.05), rz: rnd(-0.05, 0.05), s: sc, tint: verd(x, z), rad: 1.7 * sc, soft: !solt }); arbres++; if (solt) troncs++;
    }
  }

  // ------------------------------------------------------------------ cunetas: romero, boj y brezo; matas entre los troncos
  let mates = 0; const flora = (x, z, y, sc, v) => { const n = fbm(x / 13, z / 13, 2, 77), kind = n > 0.16 ? 'romani' : n < -0.20 ? 'bruc' : v < 0.82 ? 'boix' : 'romani'; field.add(kind, x, y - 0.08, z, { ry: r() * 6.28, s: sc * (kind === 'boix' ? 0.8 : 1.05), tint: kind === 'boix' ? col.setRGB(rnd(0.95, 1.5), rnd(0.95, 1.2), rnd(0.55, 0.9)).clone() : verd(x, z, 1.1) }); mates++; };
  for (let s = 0; s < N; s += 1.45) for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const l = [2.7, 4.4, 7.5][i] + r() ** 1.4 * [1.4, 3, 12][i], q = T.sample(wrap(s + r()), 0, _s), hw = q.hw + T.sidewalk(s)[side < 0 ? 0 : 1], a = side * (hw + l), x = q.x + q.rx * a, z = q.z + q.rz * a, v = r(), sc = rnd(0.6, 1.25) * (i ? 1.1 : 0.72); if (fbm(x / 9, z / 9, 2, 31) < -0.10 + (i === 0 ? 0.14 : 0) || v < 0.22) continue;
    if (T.inRange(s, Z.plaza, 4) || T.inRange(s, Z.puente, 3) || T.inRange(s, Z.tunel, 6) || vedat(x, z, 0.4) || !free(x, z, 0.55)) continue; const p = T.project(x, z, _p); if (p.dist < p.hw + 2.2) continue;
    const y = ground(x, z), g = cae(x, z, y, 0.8); if (Math.hypot(g[0], g[1]) > 1.9 || R.dentro(x, y + 0.6, z, 0.5)) continue; flora(x, z, y, sc, v); take(x, z, 0.45);
  }

  // ------------------------------------------------------------------ laderas: rodales
  const G = 13.2, FONDO = 35; let rodals = 0; const rodal = (x, z, y, g, sc) => { field.add('alzinar', x, y - 0.5 * sc, z, { ry: Math.floor(r() * 4) * 1.5708 + rnd(-0.3, 0.3), s: [sc, sc * rnd(0.85, 1.15), sc], cae: g, tint: verd(x, z, 0.97), cell: `r${Math.floor(x / 72)},${Math.floor(z / 72)}` }); rodals++; };
  for (let x0 = -1150; x0 < 1180; x0 += G) for (let z0 = -470; z0 < 290; z0 += G) {
    const x = x0 + rnd(-3.4, 3.4), z = z0 + rnd(-3.4, 3.4), u = r(), v = r(), up = L.footZ(x) - z; if (up > 250) continue; const p = T.project(x, z, _p); if (p.dist < p.hw + 42 && Math.abs(x) < 860) continue;
    if (vedat(x, z, 8)) continue; const y = ground(x, z); if (y < FONDO) continue; const g = cae(x, z, y, 5), m = Math.hypot(g[0], g[1]), b = bosquet(x, z);
    if (m > 1.15 || aire(x, z, y, 4.5, g) > 2.8) { // cortados: matas agarradas a las grietas, mas claras cuanto mas a plomo
      for (let i = 0, n = m > 2.6 ? (u < 0.45 ? 1 : 0) : m > 1.7 ? 1 : 3; i < n; i++) { const a = x + rnd(-5, 5) * (n > 1 ? 1 : 0.4), c = z + rnd(-5, 5) * (n > 1 ? 1 : 0.4), h = ground(a, c), q = rnd(0.42, 0.95) * (m > 2 ? 0.75 : 1); if (R.dentro(a, h + 1, c, 0.6)) continue; field.add('alzina_a', a, h - (0.9 + 0.5 * Math.min(2, m)) * q, c, { ry: r() * 6.28, s: q, tint: verd(a, c, 0.95), cell: `r${Math.floor(x / 72)},${Math.floor(z / 72)}` }); }
      continue;
    }
    if (b < -0.42 && v < 0.6 || R.dentro(x, y + 2, z, 3)) continue; const sc = up > 0 ? rnd(0.62, 0.95) : rnd(0.86, 1.1); rodal(x, z, y, g, sc);
  }

  // ------------------------------------------------------------------ agujas: encinas al pie, en los surcos y matas en las repisas
  let peu = 0, repisa = 0; const n3 = new THREE.Vector3();
  for (const a of R.list) {
    const p = T.project(a.x, a.z, _p).dist; if (p > 620) continue; const P = R.G[a.k].attributes.position, Q = R.G[a.k].attributes.normal, world = (i, o) => { const lx = P.getX(i) * o * a.w, lz = P.getZ(i) * o * a.w; return [a.x + a.c * lx + a.s * lz, a.z - a.s * lx + a.c * lz]; };
    for (let i = 14; i < P.count; i++) { // repisas: donde la malla mira hacia arriba
      n3.fromBufferAttribute(Q, i); if (n3.y < 0.66 || r() > (P.getY(i) > 0.985 ? 0.10 : 0.30)) continue; const [x, z] = world(i, 0.93), y = a.y + P.getY(i) * a.H, sc = rnd(0.32, 0.72) * (a.H < 34 ? 0.6 : 1); field.add('alzina_a', x, y - 1.45 * sc, z, { ry: r() * 6.28, s: [sc * 1.15, sc * 0.9, sc * 1.15], tint: verd(x, z, 0.95), cell: `n${Math.floor(x / 80)},${Math.floor(z / 80)}` }); repisa++;
    }
    const per = 6.283 * a.R * 0.55, n = Math.round(clamp(per / 9, 3, 16)); for (let j = 0; j < n; j++) { // corona al pie
      const i = Math.floor(r() * 14), [x, z] = world(i, 1.0), dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz) || 1, X = x + (dx / d) * rnd(1.2, 4), W = z + (dz / d) * rnd(1.2, 4), y = ground(X, W), q = T.project(X, W, _p); if (y < FONDO || vedat(X, W, 1.5) || q.dist < q.hw + 5 || !free(X, W, 1.5) || R.dentro(X, y + 2, W, 0.8)) continue; const g = cae(X, W, y, 1.6), m = Math.hypot(g[0], g[1]); if (m > 2.6) continue;
      const lluny = q.dist > q.hw + 34; put(r() < 0.5 ? 'alzina_a' : 'alzina_b', X, W, { y: y - 0.2 - 0.6 * Math.min(1.5, m), ry: r() * 6.28, s: rnd(0.6, 1.1), tint: verd(X, W, 0.93), rad: 1.5, soft: lluny }); peu++;
    }
  }
  // troncos caidos, contados
  for (let i = 0; i < 26; i++) { const s = r() * N, side = r() < 0.5 ? -1 : 1, q = T.sample(s, side * (T.sample(s, 0, _s).hw + 7 + r() * 9), {}); if (T.inRange(s, Z.plaza, 10) || T.inRange(s, Z.tunel, 10) || T.inRange(s, Z.puente, 10) || vedat(q.x, q.z, 3) || !free(q.x, q.z, 1.6)) continue; const y = ground(q.x, q.z), ry = r() * 6.28; if (Math.hypot(...cae(q.x, q.z, y, 3)) > 0.45 || Math.hypot(...cae(q.x, q.z, y, -3)) > 0.45) continue; field.add('tronc', q.x, y - 0.05, q.z, { ry, s: rnd(0.8, 1.2), cae: cae(q.x, q.z, y, 1.5) }); take(q.x, q.z, 1.5); }
  bosc.compte = { arbres, troncs, mates, rodals, peu, repisa, ms: Math.round(performance.now() - t0) };
}
