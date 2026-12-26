// Fondo del minimapa de Montserrat, del mismo papel recortado que las postales: muralla de agujas, bosque, recinto del
// monasterio, precipicio y valle con nubes. Todo sale de LLOC y ZONES (core/mapas/montserrat.js); nada va a mano salvo la planta de los edificios.
import { COLORS as C } from './logo.js';

const ROCA = '#d3a675', LUZ = '#ecc697', BOSQUE = '#55703f', COPA = '#3c5a35', PINO = '#2f4a31', VALLE = '#8fbcb4', NUBE = '#eef0e2', LOSA = '#dcb98a', CASA = '#f7efdf', ACERO = '#a9c9c4';
/** Planta de los edificios, [x0, x1, z0, z1]: fachada, claustro, nave, ala de la carretera, celdas y escolania. */
const PLANTA = [[-58, -45, -107, -76], [-45, -6, -110, -101], [-45, -6, -83, -75], [-6, 62, -107, -76], [-45, 6, -75, -63], [70, 137, -120, -98], [140, 208, -92, -74]];
const TORRE = [-60, -44, -77, -61];

export function carta(T) {
  const L = T.LLOC, Z = T.ZONES, B = T.BOUNDS, X0 = B.minX - 900, X1 = B.maxX + 900, rnd = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  /** Mancha de cartulina: poligono de n lados un poco irregular, mas ancho que alto si f < 1. */
  const mancha = (p, x, z, r, seed, n = 7, f = 1) => { for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * 6.283 + rnd(seed) * 6, q = r * (0.86 + 0.28 * rnd(seed + (i % n) * 3.3)); p[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, z + Math.sin(a) * q * f); } p.closePath(); };
  const tramo = ([a, b]) => { const p = new Path2D(), l = T.wrapS(b - a); for (let s = 0; s <= l; s += 6) { const q = T.sample(a + s); p.lineTo(q.x, q.z); } return p; };
  const borde = [], P = {}; for (const k of ['muralla', 'agujas', 'luces', 'copas', 'pinos', 'valle', 'cinta', 'dientes', 'nubes', 'garganta']) P[k] = new Path2D();
  for (let x = B.minX - 20; x <= B.maxX + 20; x += 8) borde.push([x, L.edgeZ(x)]);

  // muralla: del pie hacia el norte, con hileras de agujas cada vez mayores; por los canales sin roca se cuela el bosque
  P.muralla.moveTo(X0, -2000); P.muralla.lineTo(X0, L.footZ(B.minX)); for (let x = B.minX; x <= B.maxX; x += 10) P.muralla.lineTo(x, L.footZ(x)); P.muralla.lineTo(X1, L.footZ(B.maxX)); P.muralla.lineTo(X1, -2000); P.muralla.closePath();
  for (let j = 0, d = 20, r = 17; j < 10; j++, d += r * 1.9, r *= 1.2) for (let x = B.minX - 60 + (j % 2) * r, i = 0; x < B.maxX + 60; x += r * 2.2, i++) {
    const s = j * 97 + i, u = x + (rnd(s) - 0.5) * r, z = L.footZ(Math.max(B.minX, Math.min(B.maxX, u))) - d - rnd(s + 5) * r * 0.7;
    if (L.mass(u) < 0.34 + 0.2 * rnd(s + 9)) { mancha(P.pinos, u, z, r * 0.95, s); continue; }
    const q = r * (0.72 + 0.4 * rnd(s + 2)); mancha(P.agujas, u, z, q, s, 9); mancha(P.luces, u - q * 0.14, z + q * 0.16, q * 0.72, s, 9);
  }
  // bosque: copas sueltas donde no hay carretera ni obra
  const obra = [L.PLAZA, L.ATRI, L.RECINTE, L.GRADES, L.MIRADOR, L.AERI, L.COVA, L.CECILIA], libre = (x, z, m) => !obra.some((o) => o && x > o.x0 - m && x < o.x1 + m && z > o.z0 - m && z < o.z1 + m);
  for (let i = 0, x = B.minX - 40; x < B.maxX + 40; x += 17) for (let z = L.footZ(x) + 6, e = L.edgeZ(x) - 6; z < e; z += 17, i++) {
    if (rnd(i) < 0.42) continue; const u = x + (rnd(i + 0.3) - 0.5) * 15, v = z + (rnd(i + 0.6) - 0.5) * 15, r = 4.5 + 5 * rnd(i + 0.9); if (T.project(u, v).dist > 13 + r && libre(u, v, r + 1)) mancha(rnd(i + 0.1) < 0.7 ? P.copas : P.pinos, u, v, r, i, 6);
  }
  // precipicio: una cinta de roca de 20 m con dientes hacia abajo, y el valle al otro lado
  const N = borde.map(([x, z], i) => { const a = borde[Math.max(0, i - 2)], b = borde[Math.min(borde.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  P.valle.moveTo(X0, 2000); P.valle.lineTo(X0, borde[0][1]); for (const [x, z] of borde) P.valle.lineTo(x, z); P.valle.lineTo(X1, borde.at(-1)[1]); P.valle.lineTo(X1, 2000); P.valle.closePath();
  borde.forEach(([x, z], i) => P.cinta.lineTo(x, z)); for (let i = borde.length - 1; i >= 0; i--) { const w = 17 + 9 * rnd(i >> 1); P.cinta.lineTo(borde[i][0] + N[i][0] * w, borde[i][1] + N[i][1] * w); } P.cinta.closePath();
  for (let i = 2; i < borde.length - 2; i += 3) { const [x, z] = borde[i], [u, v] = N[i], h = 10 + 7 * rnd(i); P.dientes.moveTo(x + v * 4, z - u * 4); P.dientes.lineTo(x + u * h, z + v * h); P.dientes.lineTo(x - v * 4, z + u * 4); P.dientes.closePath(); }
  for (let i = 0; i < 110; i++) { const x = B.minX - 60 + rnd(i * 1.7) * (B.maxX - B.minX + 120), z = L.edgeZ(x) + 58 + rnd(i * 2.9) ** 1.7 * 640, r = 15 + 26 * rnd(i * 4.1); mancha(P.nubes, x, z, r, i, 9, 0.62); mancha(P.nubes, x + r * 1.1, z + r * 0.2, r * 0.7, i + 40, 8, 0.6); mancha(P.nubes, x - r, z + r * 0.24, r * 0.6, i + 80, 8, 0.6); }
  // garganta del torrente, por debajo del viaducto
  { const I = [], D = []; for (let z = 40; z < L.edgeZ(50); z += 6) { let a = 50, b = 50; while (a > -80 && L.gorge(a, z) > 0.42) a -= 2; while (b < 180 && L.gorge(b, z) > 0.42) b += 2; if (b - a > 4) { I.push([a, z]); D.unshift([b, z]); } } for (const [x, z] of [...I, ...D]) P.garganta.lineTo(x, z); }
  const puente = tramo(Z.puente), tunel = tramo(Z.tunel), via = new Path2D(), cable = new Path2D(), suelo = new Path2D(), casas = new Path2D(), torre = new Path2D(), atajos = new Path2D(); const A = L.AERI, ax = (A.x0 + A.x1) / 2, az = A.z1 - 4;
  for (const [x, z] of L.VIA) via.lineTo(x, z); cable.moveTo(ax, az); cable.lineTo(ax + 60, az + 900);
  for (const o of [L.PLAZA, L.ATRI, L.RECINTE, L.GRADES, L.MIRADOR]) suelo.rect(o.x0, o.z0, o.x1 - o.x0, o.z1 - o.z0);
  for (const [a, b, c, d] of PLANTA) casas.rect(a, c, b - a, d - c); casas.moveTo(74, -91.5); casas.arc(62, -91.5, 12, 0, 6.283); torre.rect(TORRE[0], TORRE[2], TORRE[1] - TORRE[0], TORRE[3] - TORRE[2]);
  for (const o of [L.COVA, L.CECILIA]) { const x = (o.x0 + o.x1) / 2, z = (o.z0 + o.z1) / 2; casas.rect(x - 11, z - 6, 22, 12); casas.moveTo(x + 16, z); casas.arc(x + 10, z, 6, 0, 6.283); }
  for (const d of L.dreceres ?? []) d.pts.forEach(([x, z], i) => atajos[i ? 'lineTo' : 'moveTo'](x, z));
  // en el plano entero el recinto se queda en nada: monasterio en pequeño, con la torre a la izquierda como desde el valle
  const silueta = new Path2D('M-74 0V-112H-34V-62H-26L10-84 46-62H92V0Z'), tejas = new Path2D('M-80-108H-28V-122H-80ZM-26-62 10-84 46-62Z'), huecos = new Path2D('M-62-96h6v18h-6ZM-52-96h6v18h-6ZM-60-56h12v14h-12ZM-60-30h12v14h-12ZM-16-46h11v14h-11ZM4-46h11v14H4ZM26-46h11v14H26ZM50-46h11v14H50ZM70-46h11v14H70ZM-16-22h11v14h-11ZM26-22h11v14H26ZM50-22h11v14H50ZM70-22h11v14H70ZM2 0V-20H16V0Z');
  const arco = T.sample(T.project(...L.ARC).s);

  return {
    /** Lo que queda por debajo de la carretera. `m`: metros que ocupa un trazo de 1 unidad del marcador. */
    fondo(q, m) {
      const f = (c, p) => { q.fillStyle = c; q.fill(p); }, s = (c, w, p, dash) => { q.strokeStyle = c; q.lineWidth = w; q.setLineDash(dash ?? []); q.stroke(p); q.setLineDash([]); }; q.lineJoin = 'round'; q.lineCap = 'butt';
      q.fillStyle = BOSQUE; q.fillRect(X0, -2000, X1 - X0, 4000); f(COPA, P.copas); f(PINO, P.pinos);
      f(ROCA, P.muralla); q.save(); q.clip(P.muralla); f(PINO, P.pinos); q.restore(); q.save(); q.translate(3, -5); f(C.tinta, P.agujas); q.restore(); f(ROCA, P.agujas); f(LUZ, P.luces); s(C.tinta, 1.6 * m, P.muralla);
      f(PINO, P.garganta); f(VALLE, P.valle); f(NUBE, P.nubes); f(ROCA, P.cinta); f(C.tinta, P.dientes); q.strokeStyle = C.tinta; q.lineWidth = 2 * m; q.beginPath(); for (const [x, z] of borde) q.lineTo(x, z); q.stroke();
      q.lineCap = 'round'; s(C.tinta, 78, tunel); s(ROCA, 74, tunel); s(LUZ, 40, tunel); q.lineCap = 'butt'; // el espolon por el que pasa el tunel
      s(LOSA, 7, atajos, [10, 5]); s(C.tinta, 3, via); s(C.tinta, 9, via, [2.4, 7]); f(LOSA, suelo);
      s(C.tinta, Math.max(5, 2.4 * m), casas); f(CASA, casas); s(C.tinta, Math.max(5, 2.4 * m), torre); f(C.rojo, torre);
      s(ACERO, Math.max(23, 13 * m) + 12, puente, [5, 9]);
    },
    /** Lo que cruza por encima: el arco de roca y el cable amarillo del Aeri. */
    encima(q, m) {
      q.save(); q.translate(arco.x, arco.z); q.rotate(Math.atan2(arco.tz, arco.tx)); const w = Math.max(20, 9 * m); q.fillStyle = C.tinta; q.fillRect(-8, -w - 2, 16, 2 * w + 4); q.fillStyle = LUZ; q.fillRect(-5.5, -w, 11, 2 * w); q.restore();
      q.strokeStyle = C.tinta; q.lineWidth = Math.max(1.6, 1.1 * m); q.stroke(cable); const e = Math.max(1, m / 1.9), caja = (x, z, a, b) => { q.fillStyle = C.tinta; q.fillRect(x - a * e - 2.4 * e, z - b * e - 2.4 * e, 2 * e * (a + 2.4), 2 * e * (b + 2.4)); q.fillStyle = C.sol; q.fillRect(x - a * e, z - b * e, 2 * a * e, 2 * b * e); };
      if (m > 4) { q.save(); q.translate(16, -104); q.lineJoin = 'round'; q.strokeStyle = C.tinta; q.lineWidth = 22; q.stroke(silueta); q.stroke(tejas); q.fillStyle = CASA; q.fill(silueta); q.fillStyle = '#d9582b'; q.fill(tejas); q.fillStyle = C.tinta; q.fill(huecos); q.restore(); }
      caja(ax, (A.z0 + A.z1) / 2, 10, 9); caja(ax + 11.4, az + 171, 6, 7.5);
    },
  };
}
