// Fondo del minimapa de Núria, del mismo papel recortado que las postales: relieve nevado en tres hojas (sol, sombra y sombra honda), roca, pinar,
// lago helado, pistas, santuario, cremallera y cables. Todo sale de LLOC y ZONES (core/mapas/nuria.js); a mano, solo la planta del santuario.
import { COLORS as C } from './logo.js';

const NEU = '#ebe6da', OMBRA = '#c3d5dc', FONDA = '#9ab8c8', ROCA = '#8d7565', PINO = '#2f4a31', COPA = '#48663f', GEL = '#8cc6d2', PISTA = '#fffdf6', MUR = '#dfa143', PEDRA = '#8f9794', BLAU = '#1f4fa0', AIGUA = '#1c5f8a';
/** Planta del santuario, [x0, x1, z0, z1]: cuerpo, las dos alas; y la torre. */
const PLANTA = [[-58, 60, -44, -20], [-60, -44, -30, 27], [43, 61, -30, 54]], TORRE = [-9, 9, -30, -10];

export function carta(T) {
  const L = T.LLOC, B = T.BOUNDS, MX = (B.minX + B.maxX) / 2, MZ = (B.minZ + B.maxZ) / 2, rnd = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  /** Mancha de cartulina: poligono de n lados un poco irregular. */
  const mancha = (p, x, z, r, seed, n = 6) => { for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * 6.283 + rnd(seed) * 6, q = r * (0.8 + 0.4 * rnd(seed + (i % n) * 3.3)); p[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, z + Math.sin(a) * q); } p.closePath(); };
  const tramo = ([a, b]) => { const p = new Path2D(), l = T.wrapS(b - a); for (let s = 0; s <= l; s += 6) { const q = T.sample(a + s); p.lineTo(q.x, q.z); } return p; };
  const linea = (P, tanca) => { const p = new Path2D(); for (const q of P) p.lineTo(q[0], q[1]); if (tanca) p.closePath(); return p; }, caja = (p, [a, b, c, d]) => p.rect(a, c, b - a, d - c);
  const P = {}; for (const k of ['ombra', 'fonda', 'roca', 'pinos', 'copas', 'bosc', 'clars', 'casas', 'torre']) P[k] = new Path2D();

  // relieve: luz del noroeste, como en los mapas de papel, y cada nivel recortado de una hoja (cuadros marchantes)
  const G = 20, n = Math.round(1900 / G) + 1, X0 = MX - 950, Z0 = MZ - 950, H = new Float32Array(n * n), llum = new Float32Array(n * n), cost = new Float32Array(n * n), at = (F, i, j) => F[Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i))];
  const doblec = (v, a, b) => (v < a ? 2 * a - v : v > b ? 2 * b - v : v), cota = (x, z) => T.naturalHeight(doblec(x, B.minX - 60, B.maxX + 60), doblec(z, B.minZ - 60, B.maxZ + 60)); // fuera del recinto no hay cotas: se dobla la hoja
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = cota(X0 + i * G, Z0 + j * G);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (at(H, i + 1, j) - at(H, i - 1, j)) / (2 * G), v = (at(H, i, j + 1) - at(H, i, j - 1)) / (2 * G), l = Math.hypot(u, v, 1); llum[j * n + i] = (0.5 * u + 0.5 * v + 0.71) / l; const x = X0 + i * G, z = Z0 + j * G; cost[j * n + i] = Math.hypot(u, v) * (x < B.minX - 60 || x > B.maxX + 60 || z < B.minZ - 60 || z > B.maxZ + 60 ? 0.6 : 1); } // la roca doblada se nota: fuera, no
  /** Zona donde F pasa de k: cada cuadro aporta su trozo; en un solo trazado no se ven las juntas. */
  const hoja = (p, F, k, sg) => {
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const v = [F[j * n + i], F[j * n + i + 1], F[(j + 1) * n + i + 1], F[(j + 1) * n + i]].map((q) => (q - k) * sg); if (v.every((q) => q <= 0)) continue; const c = [[0, 0], [1, 0], [1, 1], [0, 1]]; let a = 0;
      for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, pon = (x, z) => p[a++ ? 'lineTo' : 'moveTo'](X0 + (i + x) * G, Z0 + (j + z) * G); if (v[e] > 0) pon(...c[e]); if (v[e] > 0 !== v[f] > 0) { const t = v[e] / (v[e] - v[f]); pon(c[e][0] + (c[f][0] - c[e][0]) * t, c[e][1] + (c[f][1] - c[e][1]) * t); } } p.closePath();
    }
  };
  hoja(P.ombra, llum, 0.62, -1); hoja(P.fonda, llum, 0.4, -1); hoja(P.roca, cost, 0.98, 1);
  // pinar: espeso en el muro de poniente y entre las pistas, ralo en el llano y nada en lo alto. De cerca, copas sueltas; en el plano entero, manchas
  const sembra = (pas, gran, A, B_) => { for (let i = 0, x = X0; x < X0 + 1900; x += pas) for (let z = Z0; z < Z0 + 1900; z += pas, i++) {
    const u = x + (rnd(i + 0.3) - 0.5) * pas, v = z + (rnd(i + 0.6) - 0.5) * pas, h = cota(u, v), c = at(cost, Math.round((u - X0) / G), Math.round((v - Z0) / G)), r = (4.5 + 5.5 * rnd(i + 0.9)) * gran;
    const k = Math.min(1, c * 2.2) * Math.min(1, Math.max(0, (320 - h) / 110)) * (v < -120 && u > -150 ? 0.35 : 1) * (0.55 + 0.7 * Math.sin(u / 74 + Math.sin(v / 91) * 2) * Math.sin(v / 63 + 1.3)); if (rnd(i) > k || c > 1.15) continue;
    if (u > B.minX && u < B.maxX && v > B.minZ && v < B.maxZ && (T.project(u, v).dist < 13 + r || L.keep(u, v, r))) continue; mancha(rnd(i + 0.1) < 0.6 ? A : B_, u, v, r, i);
  } };
  sembra(17, 1, P.pinos, P.copas); sembra(44, 2.9, P.bosc, P.clars);

  const llac = linea(L.LLAC, true), presa = linea(L.PRESA.P), torrent = linea(L.TORRENT), riera = linea(L.RIERA?.pts ?? []), puente = tramo(T.ZONES.puente), tunel = tramo(T.ZONES.tunel), tele = linea([L.CABLE.a, L.CABLE.b]), cadires = linea([L.CADIRES.a, L.CADIRES.b]);
  const boca = L.viaL.findIndex((l) => l > L.viaBoca), fora = linea(L.VIA.slice(0, boca + 1)), dins = linea(L.VIA.slice(boca));
  const esquerdes = new Path2D(); for (const [a, b, c, d] of [[-196, 214, -150, 232], [-150, 232, -118, 214], [-150, 232, -160, 262], [-92, 176, -60, 190], [-92, 176, -118, 188]]) { esquerdes.moveTo(a, b); esquerdes.lineTo(c, d); }
  for (const o of PLANTA) caja(P.casas, o); caja(P.torre, TORRE); for (const o of [L.ESTACIO, L.QUADRES, L.PASTORS, L.ALBERG, L.GIL]) { const a = (o.x0 + o.x1) / 2, c = (o.z0 + o.z1) / 2, w = Math.max(9, (o.x1 - o.x0) * 0.32), d = Math.max(8, (o.z1 - o.z0) * 0.36); caja(P.casas, [a - w, a + w, c - d, c + d]); }
  // en el plano entero la planta se queda en nada: el santuario de frente y en pequeño, con la torre gris en medio
  const cos = new Path2D('M-92 0V-46L-74-62-56-46H56L74-62 92-46V0Z'), neu = new Path2D('M-100-42-74-70-52-50-44-64H44L52-50 74-70 100-42 92-40 74-58 56-40H-56L-74-58-92-40Z'), torre = new Path2D('M-15 0V-92L0-112 15-92V0Z'), ulls = new Path2D('M-80-36h12v26h-12ZM68-36h12v26h-12ZM-48-32h9v10h-9ZM-32-32h9v10h-9ZM23-32h9v10h-9ZM39-32h9v10h-9ZM-48-14h25v14h-25ZM23-14h25v14h-25ZM-5 0V-20L0-26 5-20V0ZM-5-80H5V-66H-5Z');

  return {
    clar: true, // sobre la nieve los zombis llevan orla de tinta
    /** Lo que queda por debajo de la carretera. `m`: metros que ocupa un trazo de 1 unidad del marcador. */
    fondo(q, m) {
      const f = (c, p) => { q.fillStyle = c; q.fill(p); }, s = (c, w, p, dash) => { q.strokeStyle = c; q.lineWidth = w; q.setLineDash(dash ?? []); q.stroke(p); q.setLineDash([]); }; q.lineJoin = 'round'; q.lineCap = 'round';
      q.fillStyle = NEU; q.fillRect(X0 - 900, Z0 - 900, 3700, 3700); f(OMBRA, P.ombra); f(FONDA, P.fonda); f(ROCA, P.roca);
      s(C.tinta, Math.max(9, 2 * m), torrent); s(AIGUA, Math.max(5, 1.1 * m), torrent);
      f(COPA, m > 4 ? P.clars : P.copas); f(PINO, m > 4 ? P.bosc : P.pinos);
      for (const p of L.pistes) { const t = linea(p.pts); s(FONDA, 2 * p.half + 4 + 1.6 * m, t); s(PISTA, 2 * p.half + 2, t); }
      for (const d of L.dreceres) if (d.id !== 'llac') { const t = linea(d.pts); s(FONDA, 2 * d.half + 3 + 1.6 * m, t); s(PISTA, 2 * d.half, t); s(FONDA, 1.4, t, [7, 6]); }
      s(C.tinta, 4 * m, llac); f(GEL, llac); s('#d9eef0', Math.max(2, 0.9 * m), esquerdes); s(AIGUA, Math.max(3, m), riera); q.fillStyle = AIGUA; q.strokeStyle = C.tinta; q.lineWidth = Math.max(2, m); for (const [x, z, r] of L.AIGUA) { q.beginPath(); q.arc(x, z, r, 0, 6.283); q.fill(); q.stroke(); }
      { const d = L.dreceres.find((o) => o.id === 'llac'); if (d) s('#eef7f6', 2.4, linea(d.pts), [8, 7]); }
      q.lineCap = 'butt'; s(C.tinta, 11, presa); s(PEDRA, 6.5, presa); q.lineCap = 'round'; s(C.tinta, 66, tunel); s(NEU, 62, tunel); s(OMBRA, 34, tunel); q.lineCap = 'butt'; // el lomo del mirador, con los dos tuneles debajo
      s(C.tinta, Math.max(5, 2.4 * m), P.casas); f(MUR, P.casas); s(C.tinta, Math.max(5, 2.4 * m), P.torre); f(PEDRA, P.torre);
      s(PEDRA, Math.max(23, 13 * m) + 12, puente, [5, 9]);
    },
    /** Lo que cruza por encima: la via (en los pasos a nivel va a ras) y los cables. */
    encima(q, m) {
      q.lineCap = 'butt'; const s = (c, w, p, dash) => { q.strokeStyle = c; q.lineWidth = w; q.setLineDash(dash ?? []); q.stroke(p); q.setLineDash([]); }, w = Math.max(3.2, 1.5 * m);
      s(C.tinta, 3 * w, fora, [0.75 * w, 1.5 * w]); s(BLAU, w, fora); s(BLAU, w, dins, [1.6 * w, 1.6 * w]);
      s(C.tinta, Math.max(1.8, 0.9 * m), cadires); s(C.rojo, Math.max(2.2, m), tele); const e = Math.max(1, m / 2.2), punt = (x, z, c, a) => { q.fillStyle = C.tinta; q.fillRect(x - (a + 2.4) * e, z - (a + 2.4) * e, 2 * (a + 2.4) * e, 2 * (a + 2.4) * e); q.fillStyle = c; q.fillRect(x - a * e, z - a * e, 2 * a * e, 2 * a * e); };
      for (const [x, z] of L.CADIRES.P) punt(x, z, C.crema, 1.2); for (const [x, z] of [L.CADIRES.a, L.CADIRES.b]) punt(x, z, C.crema, 6); for (const [x, z] of [L.CABLE.a, L.CABLE.b]) punt(x, z, C.rojo, 6.5); { const a = L.CABLE.a, b = L.CABLE.b; for (const t of [0.28, 0.63]) punt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, C.rojo, 4); }
      if (m > 4) { q.save(); q.translate(0, 14); q.scale(1.45, 1.45); q.lineJoin = 'round'; q.strokeStyle = C.tinta; q.lineWidth = 15; q.stroke(cos); q.stroke(neu); q.stroke(torre); q.fillStyle = MUR; q.fill(cos); q.fillStyle = PISTA; q.fill(neu); q.fillStyle = PEDRA; q.fill(torre); q.fillStyle = C.tinta; q.fill(ulls); q.restore(); }
    },
  };
}
