// Fondo del minimapa de Tarragona, del mismo papel recortado que las postales: mar, playa, tejados de la Part Alta y del ensanche, pinar y, en piedra clara,
// lo que dejaron los romanos: anfiteatro, circo, muralla y acueducto. Todo sale de LLOC, ZONES y coastZ (core/mapas/tarragona.js); aqui solo se dibuja.
import { COLORS as C } from './logo.js';
import { RAMBLA, U, V, barri, mon } from '../world/props/mapas/tarragona_ciutat_dades.js';

const TERRA = '#e9d3a4', SORRA = '#dcb877', MAR = '#167b82', ESCUMA = 'rgba(243,227,195,.55)', GESPA = '#a9b26a', PINO = '#3f6b3a', COPA = '#5c8447', TEULA = '#c9744a', EIXAMPLE = '#e0a96b', PEDRA = '#f7ecd2', CAUTXU = '#5b4a3c', ROCA = '#a98c6c';

export function carta(T) {
  const L = T.LLOC, B = T.BOUNDS, Z = T.ZONES, MX = (B.minX + B.maxX) / 2, MZ = (B.minZ + B.maxZ) / 2, X0 = MX - 950, Z0 = MZ - 950, rnd = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const costa = (x) => T.coastZ(Math.max(B.minX - 180, Math.min(B.maxX + 180, x))), linea = (P, tanca) => { const p = new Path2D(); for (const q of P) p.lineTo(q[0], q[1]); if (tanca) p.closePath(); return p; };
  const arena = (off) => { const p = new Path2D(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2; p.lineTo(L.ARENA.x + Math.cos(a) * (L.ARENA.a + off), L.ARENA.z + Math.sin(a) * (L.ARENA.b + off)); } p.closePath(); return p; };
  /** Rectangulo girado: centro, eje largo, semilargo y semiancho. */
  const placa = (p, x, z, ux, uz, l, w) => { for (const [i, [a, b]] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) p[i ? 'lineTo' : 'moveTo'](x + a * l * ux - b * w * uz, z + a * l * uz + b * w * ux); p.closePath(); };
  const mancha = (p, x, z, r, seed, n = 6) => { for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * 6.283 + rnd(seed) * 6, q = r * (0.8 + 0.4 * rnd(seed + (i % n) * 3.3)); p[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, z + Math.sin(a) * q); } p.closePath(); };
  /** Trozo de zona corrido `lat` m del eje. */
  const tram = ([a, b], lat, m0 = 0, m1 = 0, pas = 6) => { const P = [], l = T.wrapS(b - a) - m1; for (let s = m0; s <= l; s += pas) { const v = typeof lat === 'function' ? lat(a + s) : lat, q = T.sample(a + s, v); P.push([q.x, q.z]); } return P; };

  const mar = new Path2D(), platja = new Path2D(); for (const [p, off] of [[mar, 0], [platja, -44]]) { p.moveTo(X0 - 900, Z0 + 2800); for (let x = X0 - 900; x <= X0 + 2800; x += 12) p.lineTo(x, costa(x) + off); p.lineTo(X0 + 2800, Z0 + 2800); p.closePath(); }
  const roca = new Path2D(); for (let x = B.minX; x < B.maxX; x += 9) if (T.rockyShore(x) > 0.5) mancha(roca, x, costa(x) - 4 + 5 * rnd(x), 8 + 6 * rnd(x + 0.4), x, 5);

  // manzanas, con la misma cuadricula que levanta las casas (tarragona_ciutat.js): hileras en la Part Alta, islas con patio en el ensanche y casitas al pie del paseo
  const teules = new Path2D(), eixample = new Path2D(), casetes = new Path2D();
  const dinsMur = (x, z) => { const p = T.project(x, z), s = p.s; return p.dist < 400 && (T.inRange(s, Z.antoni) || T.inRange(s, Z.cantonada) || T.inRange(s, Z.muralla)) && p.lat < 0 || T.inRange(s, Z.font) && p.lat < 0 || T.inRange(s, Z.tunel) && p.lat < 0; };
  const cap = (x, z, m) => { const p = T.project(x, z); return p.dist > p.hw + m && !L.keep(x, z, 1) && L.elip(x, z).d > 60 && costa(x) - z > 58 && !(x > -230 && x < 330 && z > -66); };
  /** Hilera de casas desde (a, b), en el marco de las calles, a lo largo de `du, dv`: la parten los trozos que no caben. */
  const filera = (P, a, b, du, dv, llarg, d, alta) => {
    const n = Math.max(1, Math.round(llarg / 9)), l = llarg / n, ux = du * U[0] + dv * V[0], uz = du * U[1] + dv * V[1]; let ini = -1;
    for (let i = 0; i <= n; i++) { const [x, z] = mon(a + (i + 0.5) * l * du, b + (i + 0.5) * l * dv), be = i < n && z > -890 && dinsMur(x, z) === alta && barri(x, z) === (alta ? 'alta' : 'eixample') && [-1, 1].every((q) => cap(x - q * d * uz, z + q * d * ux, alta ? 9 : 24)); if (be && ini < 0) ini = i; if (!be && ini >= 0) { const m = (ini + i) / 2, [u, v] = mon(a + m * l * du, b + m * l * dv); placa(P, u, v, ux, uz, ((i - ini) * l) / 2, d); ini = -1; } }
  };
  for (let b = -640, i = 0; b < -110; b += 27.5, i++) for (let a = -20 + (i % 3) * 9, k = 0; a < 470; k++) { const l = 38 + 28 * rnd(i * 31 + k); filera(teules, a, b, 1, 0, l, 10.2, true); a += l + 5; }
  const cols = []; for (let a = RAMBLA.a + RAMBLA.half; a < 170; a += 83) cols.push(a); for (let a = RAMBLA.a - RAMBLA.half; a > -760; a -= 85) cols.push(a - 74);
  for (const a of cols) for (let b = a + 74 > RAMBLA.a - 40 && a < 0 ? RAMBLA.b0 - 72 : RAMBLA.b0; b > -1000; b -= 99) { for (const c of [b - 6.5, b - 81.5]) filera(eixample, a, c, 1, 0, 74, 6.5, false); for (const c of [a + 6.5, a + 67.5]) filera(eixample, c, b - 75, 0, 1, 62, 6.5, false); }
  for (const [i, off] of [29, 50, 72, 95, 119, 144, 170].entries()) for (let s = Z.antoni[0] + 14, k = 0; s < Z.antoni[1] - 10; k++) { const n = i * 57 + k, l = 5 + 9 * rnd(n), p = T.sample(s + l, off); if (cap(p.x, p.z, 16)) placa(casetes, p.x, p.z, p.tx, p.tz, l, 5); s += 2 * l + 7 + 9 * rnd(n + 0.5); }
  const rambla = linea([mon(RAMBLA.a, RAMBLA.b0 - 62), mon(RAMBLA.a, RAMBLA.b1)]);

  // pinar del barranco y de los cerros; y cesped de los jardines
  const pins = new Path2D(), copes = new Path2D(), bosc = new Path2D(), clars = new Path2D(), jardi = new Path2D();
  const sembra = (pas, gran, A, C2) => { for (let i = 0, x = X0; x < X0 + 1900; x += pas) for (let z = Z0; z < Z0 + 1900; z += pas, i++) {
    const u = x + (rnd(i + 0.3) - 0.5) * pas, v = z + (rnd(i + 0.6) - 0.5) * pas, r = (4.5 + 5 * rnd(i + 0.9)) * gran; if (costa(u) - v < 40 + r || gran > 2 && barri(u, v)) continue;
    const monte = Math.max(L.camp(u, v), u > 170 && v < -640 ? 1 : 0), k = monte * (0.5 + 0.55 * Math.sin(u / 71 + Math.sin(v / 83) * 2) * Math.sin(v / 59 + 1.3)) + (dinsMur(u, v) ? 0 : 0.1); if (rnd(i) > k) continue; const p = T.project(u, v); if (p.dist < 12 + r || L.keep(u, v, r * 0.6) || (u > -230 && u < 330 && v > -70)) continue; mancha(rnd(i + 0.1) < 0.6 ? A : C2, u, v, r, i);
  } };
  sembra(17, 1, pins, copes); sembra(44, 2.9, bosc, clars);
  for (let x = -260; x < 400; x += 8) for (let z = -76; z < 90; z += 8) if (L.verd(x, z, T.project(x, z)) > 0.45 && costa(x) - z > 50) jardi.rect(x - 4.3, z - 4.3, 8.6, 8.6);

  // lo romano: gradas y arena, la U larga del circo, la muralla con sus torres y el acueducto
  const grades = arena(33), cercle = arena(18), dins = arena(0), circ = new Path2D(), W = 38; { const P = tram([Z.font[0], Z.tunel[1]], 0, 40), a = [], b = []; P.forEach(([x, z], i) => { const q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], n = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, u = (q[0] - o[0]) / n, v = (q[1] - o[1]) / n; a.push([x - v * W, z + u * W]); b.unshift([x + v * W, z - u * W]); }); for (const q of [...a, ...b]) circ.lineTo(q[0], q[1]); circ.closePath(); }
  const lat = (s) => { const p = T.sample(s), v = L.vora(s, -1); return -((p.hw ?? 7) + v.pl + 2.5); }, murs = [tram(Z.antoni, lat, 34, 0), tram(Z.cantonada, lat, 0, 110), tram(Z.muralla, lat, 8, 26)], mur = new Path2D(), torres = new Path2D();
  for (const P of murs) P.forEach((q, i) => { mur[i ? 'lineTo' : 'moveTo'](q[0], q[1]); if (i % 13 === 6) torres.rect(q[0] - 6, q[1] - 6, 12, 12); });
  const { x: px, z0, z1, pas, z: pz } = L.PONT, pont = linea([[px, z0], [px, z1]]), piles = new Path2D(); for (let i = -14; i <= 14; i++) { const z = pz + (i - 0.5) * pas; if (z < z0 && z > z1) piles.rect(px - 3.6, z - 1.5, 7.2, 3); }
  const seu = new Path2D(), torre = new Path2D(); { const o = L.CATEDRAL; placa(seu, o.x, o.z, o.ux, o.uz, 48, 12); placa(seu, o.x + 16 * o.ux, o.z + 16 * o.uz, o.ux, o.uz, 10, 25); placa(torre, o.x + 16 * o.ux, o.z + 16 * o.uz, o.ux, o.uz, 7, 7); }
  const obres = new Path2D(); for (const n of ['AJUNTAMENT', 'HOTEL', 'PRETORI', 'FORTI', 'ESTACIO']) { const o = L[n]; if (o) placa(obres, o.x, o.z, o.ux, o.uz, o.L * 0.82, o.W * 0.7); }
  const boca = L.viaL.findIndex((l) => l > L.viaBoca), fora = linea([[X0 - 60, L.VIA[0][1] + 30], ...L.VIA.slice(0, boca + 1)]), sota = linea(L.VIA.slice(boca)), pontPla = linea(tram(Z.puente, 0));

  // en el plano entero las ruinas se quedan en nada: anfiteatro, catedral y acueducto de frente, en pequeño
  const seuI = new Path2D('M-46 0V-40L-30-52-22-46V-62L0-78 22-62V-46L30-52 46-40V0Z'), torreI = new Path2D('M24-50V-88H29L36-100 43-88H48V-46Z'), ullI = new Path2D('M-10 0V-20L0-32 10-20V0ZM-34 0V-14L-28-20-22-14V0ZM22 0V-14L28-20 34-14V0ZM-9-48A9 9 0 1 0 9-48 9 9 0 1 0-9-48ZM32-84H40V-72H32Z');
  const arcsI = new Path2D('M-78 0V-66H78V0H66V-22A9 9 0 0 0 48-22V0H40V-22A9 9 0 0 0 22-22V0H14V-22A9 9 0 0 0-4-22V0H-12V-22A9 9 0 0 0-30-22V0H-38V-22A9 9 0 0 0-56-22V0H-64V-6H-66V0Z'), forats = new Path2D(); for (let i = 0; i < 8; i++) { const x = -70 + i * 18.6; forats.moveTo(x, -38); forats.lineTo(x, -50); forats.arc(x + 5.5, -50, 5.5, Math.PI, 0); forats.lineTo(x + 11, -38); forats.closePath(); }

  return {
    clar: true, // sobre la tierra clara los zombis llevan orla de tinta
    /** Lo que queda por debajo de la carretera. `m`: metros que ocupa un trazo de 1 unidad del marcador. */
    fondo(q, m) {
      const f = (c, p, regla) => { q.fillStyle = c; q.fill(p, regla ?? 'nonzero'); }, s = (c, w, p, dash) => { q.strokeStyle = c; q.lineWidth = w; q.setLineDash(dash ?? []); q.stroke(p); q.setLineDash([]); }, lluny = m > 4; q.lineJoin = 'round'; q.lineCap = 'round';
      q.fillStyle = TERRA; q.fillRect(X0 - 900, Z0 - 900, 3700, 3700); f(GESPA, jardi); f(lluny ? COPA : COPA, lluny ? clars : copes); f(PINO, lluny ? bosc : pins);
      f(SORRA, platja); f(MAR, mar); s(ESCUMA, 2.4 * m, mar); s(C.tinta, 1.4 * m, roca); f(ROCA, roca);
      s(PEDRA, 20, rambla); s(COPA, 5, rambla, [0.1, 9]);
      for (const p of [eixample, casetes]) { if (!lluny) s('rgba(20,39,46,.35)', 1.6, p); f(EIXAMPLE, p); } s(C.tinta, lluny ? 1.6 : 2.4, teules); f(TEULA, teules);
      const w = Math.max(3.5, 1.3 * m); s(C.tinta, 2 * w, circ); f(PEDRA, circ);
      s(C.tinta, 9 + 1.6 * m, mur); s(C.tinta, 2 * w, torres); s(PEDRA, 6 + 0.5 * m, mur); f(PEDRA, torres);
      if (!lluny) { s(C.tinta, 2 * w, grades); f(PEDRA, grades); s('#cdb78c', 2, cercle); s(C.tinta, 3, dins); f(SORRA, dins); }
      s(C.tinta, w * 1.6, obres); f(EIXAMPLE, obres); if (!lluny) { s(C.tinta, w * 1.8, seu); f(PEDRA, seu); s(C.tinta, 2.4, torre); f(TEULA, torre); }
      for (const d of L.dreceres) { const t = linea(d.pts); s(CAUTXU, 2 * d.half + 2 + 1.2 * m, t, null); s(SORRA, 2 * d.half - 1, t); s(CAUTXU, 1.4, t, [7, 6]); }
      s(CAUTXU, Math.max(23, 13 * m) + 10, pontPla, [5, 8]);
    },
    /** Lo que cruza por encima: la via (va por puentes o bajo el viaducto), el lomo de la boveda y el acueducto. */
    encima(q, m) {
      q.lineCap = 'butt'; q.lineJoin = 'round'; const s = (c, w, p, dash) => { q.strokeStyle = c; q.lineWidth = w; q.setLineDash(dash ?? []); q.stroke(p); q.setLineDash([]); }, w = Math.max(3.2, 1.5 * m);
      s(C.tinta, 3 * w, fora, [0.75 * w, 1.5 * w]); s('#2f6fe0', w, fora); s('#2f6fe0', w, sota, [1.6 * w, 1.6 * w]);
      s(C.tinta, 6 + 3.4 * m, pont); s(PEDRA, 6, pont); if (m < 4) { q.fillStyle = C.tinta; q.fill(piles); }
      if (m <= 4) return; const icona = (x, z, k, fn) => { q.save(); q.translate(x, z); q.scale(k, k); q.lineJoin = 'round'; q.strokeStyle = C.tinta; q.lineWidth = 15; fn(); q.restore(); };
      icona(0, 0, 1.55, () => { q.stroke(grades); q.fillStyle = PEDRA; q.fill(grades); q.lineWidth = 3.4; q.strokeStyle = CAUTXU; q.stroke(cercle); q.lineWidth = 4.5; q.strokeStyle = C.tinta; q.stroke(dins); q.fillStyle = SORRA; q.fill(dins); });
      icona(L.CATEDRAL.x, L.CATEDRAL.z + 40, 1.35, () => { q.stroke(seuI); q.stroke(torreI); q.fillStyle = PEDRA; q.fill(torreI); q.fill(seuI); q.fillStyle = C.tinta; q.fill(ullI); });
      icona(px - 112, pz - 40, 1.15, () => { // a la izquierda de sus arcos: encima se lo come el borde del marcador
        q.stroke(arcsI); q.fillStyle = '#e9b26c'; q.fill(arcsI); q.fillStyle = C.tinta; q.fill(forats); });
    },
  };
}
