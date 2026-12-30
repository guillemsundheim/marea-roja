// Verde de Tarragona: pinar del barranco del Pont del Diable, cipreses del Passeig Arqueologic, jardines del Pretori y del anfiteatro, palmeras del Balco,
// monte bajo en taludes y punta del Miracle. Junto a la pista, arbol a arbol y con choque; de lejos, sin el. Nada tapa el acueducto, el anfiteatro ni la muralla vistos desde la calzada.
import * as THREE from 'three';
import { fbm, clamp, smoothstep } from '../../../core/noise.js';
import { SOLID } from '../kit.js';
import { RANGE } from '../instancer.js';
import { MOVIL } from '../../../core/device.js';

for (const [q, v] of Object.entries({ alzina_a: ['cyl', 0.34, 3], alzina_b: ['cyl', 0.38, 3.4], pi_a: ['cyl', 0.24, 9], pi_b: ['cyl', 0.22, 5], xiprer: ['cyl', 0.26, 8] })) SOLID[q] ??= v; // los mismos de Montserrat

export function verd(k, X) {
  if (MOVIL) RANGE.boix = [90, 210, 45]; // aqui el boj crece a pie de calzada y con el alcance de Montserrat a 6 m ya era una caja. Aqui dentro: el modulo se carga en todos los mapas
  const { T, L, Z, gap, boca, posa, tram, lloc } = X, { r, rnd, pick, wrap, free, take, ground, put, field } = k, _p = {}, col = new THREE.Color(), N = T.LENGTH;
  /** Verdes: oliva que vira a pardo o a brote. */
  const to = (x, z, v = 1) => { const n = fbm(x / 70, z / 70, 2, 611), q = rnd(0.84, 1.18) * v; return col.setRGB(q * (1.04 + 0.28 * n + rnd(-0.06, 0.12)), q, q * (0.84 - 0.2 * n)).clone(); };
  const cae = (x, z, e = 1.6) => { const y = ground(x, z); return Math.max(Math.abs(ground(x + e, z) - y), Math.abs(ground(x - e, z) - y), Math.abs(ground(x, z + e) - y), Math.abs(ground(x, z - e) - y)) / e; };
  const net = (x, z, m) => { const p = T.project(x, z, _p); return p.dist > p.hw + m ? p : null; };
  /** Pasillo de vista: true dentro de la envolvente de unos puntos [x, z] y, si se da, de una elipse centrada en el origen. Alli no se planta nada mas alto que una mata. */
  const passadis = (pts, ex = 0, ez = 0) => { const H = Array.from({ length: 32 }, (_, i) => { const a = i * Math.PI / 16, u = Math.cos(a), v = Math.sin(a); return [u, v, Math.max(...pts.map(([x, z]) => x * u + z * v), ex ? Math.hypot(ex * u, ez * v) : -1e9) + 2]; }); return (x, z) => H.every(([u, v, d]) => x * u + z * v < d); }, pt = (s, l) => { const p = T.sample(s, l, {}); return [p.x, p.z]; };
  const vista = passadis([[238, -72], [46, -74]], 58, 46), cartells = passadis([pt(2378, 4), pt(2446, 8), [-138.5, -562.9], [-138.9, -589.5]]); // de la Via Augusta (s 440-610) al anfiteatro; de la muralla a las medianeras pintadas de la plaza
  /** Arco romano de la esquina: ni tronco ni copa en su solar ni por delante, segun se llega de Sant Antoni. */
  const ARC = L.ARC ?? { x: 485, z: -511, r: 9 }, arc = (x, z) => { const dx = ARC.x - 455, dz = ARC.z + 412, l = Math.hypot(dx, dz), a = ((x - 455) * dx + (z + 412) * dz) / l, b = Math.abs((x - 455) * dz - (z + 412) * dx) / l; return Math.hypot(x - ARC.x, z - ARC.z) < ARC.r + 3 || a > -8 && a < l + 34 && b < 9; };
  /** Arbol suelto: m, aire minimo al asfalto; solt: con choque solo cerca de la pista. */
  const arbre = (q, x, z, { m = 5, rad = 1.6, s = rnd(0.85, 1.15), v = 1, alt = 13, tint } = {}) => {
    const p = net(x, z, m); if (!p || vista(x, z) || cartells(x, z) || arc(x, z) || L.keep(x, z, rad * 0.6) || !free(x, z, rad) || cae(x, z) > 0.85) return false; const y = ground(x, z), aprop = p.dist < p.hw + 34 && Math.abs(y - p.y) < alt && !T.inRange(p.s, Z.tunel); if (y < 1.2) return false;
    put(q, x, z, { y: y - 0.12, ry: r() * 6.28, rx: rnd(-0.04, 0.04), rz: rnd(-0.04, 0.04), s, tint: tint ?? to(x, z, v), rad, soft: !aprop }); return true;
  };
  const xiprer = (x, z, o = {}) => arbre('xiprer', x, z, { m: 3.6, rad: 1.1, s: [rnd(0.9, 1.15), rnd(0.8, 1.25), rnd(0.9, 1.15)], v: 0.95, ...o });
  const mata = (q, x, z, s, m = 2.4) => { const p = net(x, z, m); if (!p || p.dist < p.hw + T.sidewalk(p.s)[p.lat < 0 ? 0 : 1] + 0.3 || (L.drecera(x, z)?.d ?? 9) < 0.8 || L.via(x, z).d < 4.4 || !free(x, z, 0.4) || cae(x, z, 0.8) > 1.7) return; field.add(q, x, ground(x, z) - 0.07, z, { ry: r() * 6.28, s, tint: q === 'oleander' ? undefined : to(x, z, 1.1) }); take(x, z, 0.4); };
  const murs = (s, side, e, m = 0.7) => { const v = L.vora(s, side); return Math.abs(v.H) > 0.25 && Math.abs(e - v.pl) < m; }; // encima de un muro, nada

  // ================================================================== PASSEIG ARQUEOLOGIC: cipreses en hilera entre la muralla y el camino, seto de boj
  // la cara de la muralla queda a 10,2 m del asfalto y las torres se adelantan (obra_tarragona_muralla.js): el jardin son los 6 m entre el murete y ella
  const torre = (s) => Math.abs(s - 2165) < 8.6 || Math.abs(s - 2318) < 7.6, porta = (s) => Math.abs(s - 2431) < 4.5 || Math.abs(s - 2118) < 2 || Math.abs(s - 2268) < 2;
  tram('muralla', 7.4, (s, i) => { if (torre(s) || porta(s) || i % 9 === 7) return; const p = lloc(s, -1, 8.3 + rnd(-0.25, 0.25)); xiprer(p.x, p.z, { s: [rnd(0.82, 1), rnd(0.72, 1.02), rnd(0.82, 1)], rad: 0.9 }); }, 26, 12);
  tram('muralla', 1.5, (s, i) => { if (i % 21 > 15 || porta(s)) return; const p = lloc(s, -1, 5.2); if (free(p.x, p.z, 0.5)) mata('boix', p.x, p.z, [1.0, 0.55, 1.0]); }, 26, 8);
  tram('muralla', 9, (s, i) => { const v = L.vora(s, 1), p = lloc(s, 1, v.pl + 5 + rnd(0, 9)); if (cartells(p.x, p.z)) for (let j = 0; j < 4; j++) mata(j < 2 ? 'oleander' : 'romani', p.x + rnd(-3, 3), p.z + rnd(-3, 3), rnd(0.8, 1.15), 5); arbre(i % 3 ? 'pi_b' : 'alzina_a', p.x, p.z, { s: rnd(0.7, 0.95), rad: 1.8 }); if (i % 2) { const q = lloc(s + 4, 1, v.pl + 16 + rnd(0, 26)); arbre(pick(['pi_a', 'pi_b', 'alzina_b']), q.x, q.z, { rad: 2 }); } }, 8, 8);
  for (const s of [2104, 2204, 2256, 2352, 2408]) { const p = lloc(s, -1, 7.4); arbre('palm_d', p.x, p.z, { m: 5, rad: 1.2, s: rnd(0.75, 0.9) }); }

  // ================================================================== PRETORI Y ANFITEATRO: cipreses, palmeras y adelfas en el cesped
  tram('pretori', 9, (s, i) => { for (const c of [-1, 1]) { const v = L.vora(s, c), e = Math.max(5.4, v.H ? v.pl + 1.6 : 0) + rnd(0, 1.2), p = lloc(s + c * 2, c, e); if (murs(s, c, e)) continue; if (c < 0 && s < 640) { mata(i % 2 ? 'agave' : 'romani', p.x, p.z, rnd(0.8, 1.1), 4); continue; } if (i % 3 === 0) xiprer(p.x, p.z, { m: 4.6 }); else if (i % 3 === 1 && c > 0) arbre(r() < 0.5 ? 'palm_a' : 'palm_e', p.x, p.z, { rad: 1, m: 4.6 }); else for (let j = 0; j < 3; j++) mata('oleander', p.x + rnd(-1.6, 1.6), p.z + rnd(-1.6, 1.6), rnd(0.8, 1.25), 4); } }, 6, 6);
  for (let i = 0, n = 0; i < 260 && n < 46; i++) { // ladera del anfiteatro: por debajo de la linea de vista de la Via Augusta (la copa no pasa del pretil)
    const x = -92 + r() * 330, z = -74 + r() * 112, p = T.project(x, z, _p), y = ground(x, z), q = r() < 0.45 ? 'xiprer' : r() < 0.5 ? 'palm_a' : 'alzina_a', H = { xiprer: 8.6, palm_a: 9, alzina_a: 5.2 }[q]; if (p.dist < p.hw + 6 || L.via(x, z).d < 8 || z > 40 && x > -130 && x < 300 && L.via(x, z).side > 0) continue;
    const sostre = p.s > Z.augusta[0] && p.s < Z.pretori[0] + 60 ? p.y + 0.6 - y : 9, s = clamp(sostre / H, 0, 1.1); if (s < 0.6) continue; if (q === 'xiprer' ? xiprer(x, z, { s: [s, s * rnd(0.85, 1), s], m: 6 }) : arbre(q, x, z, { s: s * rnd(0.88, 1), m: 6, rad: 1.8 })) n++;
  }
  for (let i = 0; i < 420; i++) { const x = -96 + r() * 380, z = -76 + r() * 122; if (L.elip(x, z).d < 27 || fbm(x / 11, z / 11, 2, 19) < 0.02) continue; const b = vista(x, z), q = r() < 0.42 ? 'oleander' : r() < 0.6 ? 'romani' : 'agave', s = rnd(0.7, 1.3); mata(b && q === 'oleander' ? 'romani' : q, x, z, b ? s * 0.8 : s, 4); }

  // ================================================================== VIA AUGUSTA Y SANT ANTONI: por fuera del pretil, bajo la vista
  tram('antoni', 11, (s, i) => { const v = L.vora(s, 1); if (v.H > -0.5) return; const p = lloc(s, 1, v.pl + 3.5 + rnd(0, 5)), y = T.sample(s, 0, {}).y - ground(p.x, p.z); if (y > 1.6) { if (i % 4 === 0) xiprer(p.x, p.z, { s: [0.95, clamp((y + 4.5) / 8.6, 0.6, 1.2), 0.95] }); else if (i % 4 === 2) arbre('alzina_a', p.x, p.z, { s: clamp((y + 1) / 5.2, 0.5, 1) }); } for (let j = 0; j < 4; j++) { const q = lloc(s + rnd(-5, 5), 1, v.pl + 1.6 + rnd(0, 7)); mata(pick(['oleander', 'romani', 'agave', 'boix', 'romani']), q.x, q.z, rnd(0.7, 1.2)); } }, 6, 6);

  // ================================================================== BAIXADA DEL BALCO: hilera de palmeras en el paseo de arriba y adelfas a sus pies
  tram('baixada', 9.5, (s, i) => { const v = L.vora(s, 1); if (v.H < 3) return; const p = lloc(s, 1, v.pl + 6.4); arbre('palm_b', p.x, p.z, { m: 5, rad: 1.2, s: rnd(0.82, 1.02), alt: 0 }); if (i % 2) { const q = lloc(s + 4.5, 1, v.pl + 14); arbre('palm_a', q.x, q.z, { rad: 1.2, m: 8, alt: 0 }); } }, 40, 10);
  tram('baixada', 5, (s) => { const v = L.vora(s, -1); if (v.H > -0.5) return; for (let j = 0; j < 2; j++) { const q = lloc(s + rnd(-2, 2), -1, v.pl + 1.4 + rnd(0, 8)); mata(pick(['oleander', 'agave', 'romani', 'boix']), q.x, q.z, rnd(0.7, 1.2)); } }, 30, 6);

  // talud a la izquierda de la portada de abajo: jardin arqueologic entre la boca del atajo, que queda libre, y el circo
  { const lliure = (x, z, m) => (L.drecera(x, z, 12)?.d ?? 99) > 1.5 + m, hi = (q) => !!field.assets.models[q];
    for (const [s, l, q, e] of [[2878.5, -20.5, 'ta_columna_t', 1.1], [2873.5, -17.5, 'ta_columna', 1], [2869, -23, 'ta_columna', 0.86], [2881.5, -26, 'ta_capitell', 1.1], [2875, -24.5, 'ta_tambor', 1]]) { const p = T.sample(s, l, {}); if (hi(q) && lliure(p.x, p.z, 0.8) && free(p.x, p.z, 0.7) && !L.keep(p.x, p.z, 0.5)) put(q, p.x, p.z, { y: ground(p.x, p.z) - 0.06, ry: r() * 6.28, s: e, rad: 0.9 }); }
    for (const [s, l] of [[2871, -13.5], [2876, -14.5], [2866, -19], [2880, -23], [2872, -28], [2884, -30], [2878, -33]]) for (let j = 0; j < 4; j++) { const p = T.sample(s + rnd(-2, 2), l + rnd(-1.6, 1.6), {}); if (lliure(p.x, p.z, 1)) mata(j < 2 ? 'oleander' : j < 3 ? 'romani' : 'agave', p.x, p.z, rnd(0.75, 1.1), 4); }
    for (const [s, l] of [[2868, -31], [2872, -34], [2876, -38]]) { const p = T.sample(s, l, {}); if (lliure(p.x, p.z, 2)) xiprer(p.x, p.z, { m: 6 }); } }

  // ================================================================== CANTONADA: cesped con pinos pinoneros sueltos y, en la loma de la derecha, rodales que enmarcan el arco
  for (const [s, c, e] of [[1236, -1, 9], [1262, -1, 13], [1376, -1, 9.5], [1392, -1, 15], [1412, 1, 8], [1330, 1, 17], [1300, 1, 10], [1256, 1, 12], [1424, -1, 10], [1448, 1, 11]]) { const p = lloc(s, c, e); arbre('pine_a', p.x, p.z, { rad: 2.4, s: rnd(0.95, 1.2) }); }
  for (const [s, e, n] of [[1344, 13, 3], [1368, 21, 4], [1388, 12, 3], [1402, 27, 5], [1426, 17, 4], [1444, 30, 5]]) for (let j = 0; j < n; j++) { const a = j * 2.4 + rnd(0, 0.8), d = 2.6 + 1.5 * j, p = lloc(s + Math.cos(a) * d, 1, Math.max(6.5, e + Math.sin(a) * d * 0.8)); arbre(j % 3 === 1 ? 'pi_a' : 'pine_a', p.x, p.z, { rad: 1.7, s: rnd(0.9, 1.3) }); }

  // ================================================================== PINAR DEL BARRANCO. Despejados: el cortafuegos y la mirada al acueducto desde la calzada
  const mirada = (x, z) => x > 548 && x < 652 && z > -752 && z < -600 || Math.abs(x - L.PONT.x) < 16 && z < -590 && z > -890; let pins = 0;
  const fora = (s, c) => { for (let d = -6; d <= 30; d += 6) { const q = T.sample(wrap(s - d), 0, {}).k; if (Math.abs(q) > 0.0085 && (q > 0 ? -1 : 1) === c) return true; } return false; }; // lado por donde se sale un coche lanzado: ahi los troncos empiezan mas lejos
  for (let s = Z.pineda[0] - 40; s < Z.pineda[1] - 16; s += 4.8) for (const c of [-1, 1]) for (let e = fora(s, c) ? 11.5 : 6; e < 60; e += 5.2) {
    const p = lloc(s + rnd(-2, 2), c, e + rnd(-1.6, 1.8)), x = p.x, z = p.z, b = fbm(x / 46, z / 46, 3, 404); if (e < 8 && r() < 0.5 || r() > (mirada(x, z) ? 0.05 : b > -0.12 ? 0.74 : 0.26)) continue; if (T.inRange(wrap(s), [1660, 1840]) && c < 0 && e < 30) continue; // antes de pasar bajo los arcos, limpio por dentro de la curva
    const u = r(), q = u < 0.34 ? 'pine_a' : u < 0.72 ? 'pi_a' : 'pi_b', bx = mirada(x, z); if (arbre(bx ? 'pi_b' : q, x, z, { m: 5.2, rad: 2, s: bx ? rnd(0.4, 0.6) : rnd(0.78, 1.15) })) pins++;
  }
  // fondo: rodales cerrados (pinos arriba, encinas y matas alrededor), nunca arboles sueltos repartidos, que de lejos son puntos
  const rodal = (cx, cz, R, n, { m = 12, pi = 0.5, costa = 0 } = {}) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, x = cx + Math.cos(a) * d * 1.25, z = cz + Math.sin(a) * d * 0.85; if (mirada(x, z) || costa && T.coastZ(x) - z < costa) continue; const vora = d / R; if (arbre(r() < pi * (1.25 - vora) ? (r() < 0.6 ? 'pi_b' : 'pi_a') : r() < 0.5 ? 'alzina_a' : 'alzina_b', x, z, { m, rad: 1.5, s: rnd(0.75, 1.1) * (1.1 - 0.3 * vora) })) pins++; } };
  for (let i = 0; i < 150; i++) { const x = 250 + r() * 640, z = -980 + r() * 920, p = T.project(x, z, _p), c = L.camp(x, z); if (p.dist < p.hw + 52 || c < 0.35) continue; const prop = smoothstep(340, 80, p.dist); rodal(x, z, rnd(14, 26), Math.round(8 + 14 * prop), { m: 38, pi: 0.7 }); }
  wildMata(1500, Z.pineda[0] - 30, wrap(Z.pineda[1]) + 6, (b) => (b > 0.12 ? 'romani' : b < -0.2 ? 'bruc' : 'boix'));

  // ================================================================== PUNTA DEL MIRACLE: pinos, tres palmeras solas y chumberas en los taludes
  for (let i = 0; i < 64; i++) { const x = 330 + r() * 380, z = 100 + r() * 340; if (T.coastZ(x) - z < 44) continue; rodal(x, z, rnd(11, 20), 11, { m: 14, pi: 0.6, costa: 26 }); }
  for (let i = 0; i < 1500; i++) { const x = 270 + r() * 340, z = 96 + r() * 300; if (T.coastZ(x) - z < 40 || fbm(x / 17, z / 17, 3, 407) < 0.02) continue; mata(pick(['romani', 'boix', 'romani', 'bruc']), x, z, rnd(0.8, 1.7), 8); }
  for (const [x, z] of [[428, 527], [434, 531], [430, 536]]) if (ground(x, z) > 2) put('palm_b', x, z, { y: ground(x, z) - 0.1, ry: r() * 6, s: rnd(0.95, 1.15), soft: true });
  for (let i = 0; i < 520; i++) { const x = -130 + r() * 520, z = 40 + r() * 52, v = L.via(x, z); if (v.d > 13 || v.d < 4.8) continue; mata(pick(['agave', 'romani', 'boix', 'romani']), x, z, rnd(0.6, 1.1), 5); } // terraplen de la via

  /** Metros de asfalto a tierra de plantar: pasada la acera y, si hay muro o pretil, pasado el. */
  function vorera(s, c) { const w = T.sidewalk(wrap(s))[c < 0 ? 0 : 1]; return Math.max(2.6, w ? Math.max(w + 0.5, L.vora(wrap(s), c).pl + 1) : 0); }
  /** Monte bajo en las cunetas de un tramo. */
  function wildMata(n, a, b, tria) { for (let i = 0; i < n; i++) { const s = a + r() * (b - a), c = r() < 0.5 ? -1 : 1, e = vorera(s, c) + r() ** 1.5 * 22, p = lloc(s, c, e), v = fbm(p.x / 13, p.z / 13, 2, 77); if (r() < 0.25 && v < 0 || murs(wrap(s), c, e)) continue; mata(tria(v), p.x, p.z, rnd(0.6, 1.2) * (e < 5 ? 0.75 : 1.05)); } }
  wildMata(260, Z.cantonada[0], Z.cantonada[1], () => (r() < 0.6 ? 'romani' : 'oleander')); wildMata(240, Z.sota[1] - 6, Z.sota[1] + 60, () => pick(['agave', 'romani', 'romani', 'boix', r() < 0.4 ? 'opuntia' : 'agave']));

  // ================================================================== HIERBA SECA AL PIE DE BORDILLOS Y MUROS
  for (let i = 0; i < 2600; i++) { const s = r() * N, c = r() < 0.5 ? -1 : 1, w = T.sidewalk(wrap(s))[c < 0 ? 0 : 1], e = w + 0.4 + r() ** 1.6 * 9; if (T.inRange(s, Z.tunel, 4) || T.inRange(s, Z.puente, 2) || T.inRange(s, Z.font, 13) || T.inRange(s, Z.paseo) && c > 0) continue; const p = lloc(s, c, e); if (murs(s, c, e, 0.4) || (L.drecera(p.x, p.z)?.d ?? 9) < 0.5 || L.via(p.x, p.z).d < 4 || !free(p.x, p.z, 0.2) || cae(p.x, p.z, 0.6) > 1.4) continue; field.add(r() < 0.85 ? 'grass_dry' : 'grass_dune', p.x, ground(p.x, p.z) - 0.04, p.z, { ry: r() * 6.28, s: rnd(0.6, 1.3) }); }
  // Camp de Mart: corros de pinos y encinas en el cesped, con claros, y adelfas a su pie
  for (const [x, z, R, n] of [[-78, -648, 17, 9], [-40, -690, 20, 11], [-2, -652, 15, 8], [38, -684, 19, 11], [72, -650, 16, 9], [112, -676, 20, 12], [-104, -690, 13, 6]]) { rodal(x, z, R, n, { m: 9, pi: 0.75 }); for (let i = 0; i < 7; i++) mata(r() < 0.5 ? 'oleander' : 'romani', x + rnd(-1, 1) * R * 1.3, z + rnd(-0.9, 0.9) * R, rnd(0.8, 1.3), 5); }
  // ladera entre el viaducto y los bloques: pinos arriba y adelfas en grupos, que la hierba sola parecia un talud de juguete
  rodal(-262, 14, 15, 10, { m: 16, pi: 0.9 }); for (let i = 0; i < 90; i++) { const x = -282 + r() * 58, z = 2 + r() * 44; if (fbm(x / 10, z / 10, 2, 409) < 0.05 || L.via(x, z).d < 9) continue; mata(r() < 0.45 ? 'oleander' : r() < 0.6 ? 'romani' : 'agave', x, z, rnd(0.8, 1.4), 9); }
  // ================================================================== DETRAS DEL VIADUCTO: arena suelta con pitas, palmitos y hierba de duna
  for (let i = 0; i < 420; i++) { const x = -330 + r() * 200, z = 96 + r() * 44, b = fbm(x / 9, z / 9, 2, 408); if (T.coastZ(x) - z < 14 || L.via(x, z).d < 6 || !net(x, z, 4) || !free(x, z, 0.4)) continue; if (b > 0.16) mata('agave', x, z, rnd(0.7, 1.3), 4); else if (b > -0.1) field.add('grass_dune', x, ground(x, z) - 0.04, z, { ry: r() * 6.28, s: rnd(0.8, 1.6) }); }
  verd.compte = { pins }; void gap; void boca; void posa;
}
