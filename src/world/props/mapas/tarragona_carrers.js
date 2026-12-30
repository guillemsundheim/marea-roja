// Calles de Tarragona: salida, playa del Miracle, paseos con sus arboles y bancos, terrazas de la placa de la Font, campamento de la fiesta romana,
// rampas y trastos. El verde del monte y los jardines va en tarragona_verd.js. s = avance, costat = -1 izquierda | +1 derecha, e = m fuera del asfalto.
import * as THREE from 'three';
import { RANGE } from '../instancer.js';
import { SPEC } from '../destruct.js';
import { VIENTO } from '../kit.js';
import { fbm } from '../../../core/noise.js';
import { MOVIL } from '../../../core/device.js';
import { verd } from './tarragona_verd.js';

Object.assign(RANGE, {
  ta_tenda: [30, 420, 70], ta_carpa: [34, 480, 80], ta_escuts: [24, 260, 45], ta_estendard: [60, 1000, 110], ta_bandera: [40, 700, 80], ta_amfores: [22, 260, 45], ta_catapulta: [34, 420, 70], ta_ninot: [24, 280, 45], ta_retall: [26, 300, 45],
  ta_moto: [MOVIL ? 60 : 30, 320, 45], ta_cotxe: [MOVIL ? 100 : 70, 520, 90], ta_furgo: [MOVIL ? 100 : 70, 520, 90], ta_candelabre: [40, 620, 90], ta_ullera: [20, 220, 35], ta_estaca: [26, 280, 45], ta_carro: [28, 320, 50], ta_brasa: [22, 260, 40],
  ta_r_amf: [1e9, 420, 60], ta_r_pont: [1e9, 420, 60], ta_r_cat: [1e9, 420, 60], ta_r_balco: [1e9, 420, 60], ta_r_murs: [1e9, 420, 60], ta_r_platja: [1e9, 420, 60], ta_r_tall: [1e9, 420, 60],
});
const RETOL = { r: 0.9, b: [1.2, 1.3, 0.06], m: 40, up: 2 };
Object.assign(SPEC, {
  ta_tenda: { r: 1.5, b: [1.5, 1.2, 1.0], m: 70, up: 2.2, mat: 'madera' }, ta_carpa: { r: 1.6, b: [1.5, 1.1, 1.7], m: 60, up: 2.4, mat: 'sombrilla' }, ta_escuts: { r: 1.0, b: [1.2, 0.75, 0.35], m: 45, up: 2.8, mat: 'madera' },
  ta_estendard: { r: 0.3, b: [0.32, 4.5, 0.16], m: 60, up: 1.4, mat: 'madera' }, ta_bandera: { r: 0.25, b: [0.5, 2.6, 0.12], m: 24, up: 1.8, mat: 'farola' }, ta_amfores: { r: 0.85, m: 60, trossos: ['ta_amfora', 7], mat: 'terrissa' },
  ta_catapulta: { r: 1.5, b: [0.95, 0.8, 1.6], m: 320, up: 1.2, spin: 0.35, solid: true, slow: 0.16, hurt: 0.02, keep: 60, mat: 'madera' }, ta_ninot: { r: 0.45, b: [0.45, 0.95, 0.3], m: 22, up: 3.4, mat: 'madera' }, ta_retall: { r: 0.8, b: [0.9, 1.0, 0.08], m: 18, up: 3, mat: 'madera' },
  ta_moto: { r: 0.75, b: [0.35, 0.52, 0.88], m: 95, up: 1.8, solid: true, slow: 0.07 }, ta_cotxe: { r: 1.15, b: [0.84, 0.7, 1.9], m: 850, up: 0.7, spin: 0.22, solid: true, slow: 0.24, hurt: 0.03, keep: 60, mat: 'barril' }, ta_furgo: { r: 1.2, b: [0.88, 0.95, 2.2], m: 1150, up: 0.5, spin: 0.18, solid: true, slow: 0.3, hurt: 0.035, keep: 60, mat: 'barril' },
  ta_candelabre: { r: 0.4, b: [0.35, 2.6, 0.35], m: 260, up: 0.5, min: 4.5, solid: true, spin: 0.4, mat: 'farola' }, ta_ullera: { r: 0.3, b: [0.25, 0.75, 0.25], m: 60, up: 1.8, solid: true, mat: 'farola' }, ta_estaca: { r: 1.0, b: [1.05, 0.8, 0.12], m: 30, up: 2.6, mat: 'madera' },
  ta_carro: { r: 1.0, b: [0.85, 0.6, 1.1], m: 90, up: 2.2, solid: true, mat: 'madera' }, ta_brasa: { r: 0.4, b: [0.32, 0.55, 0.32], m: 30, up: 2.4, mat: 'farola' },
  ta_r_amf: RETOL, ta_r_pont: RETOL, ta_r_cat: RETOL, ta_r_balco: RETOL, ta_r_murs: RETOL, ta_r_platja: RETOL, ta_r_tall: RETOL,
});

const _c = new THREE.Color();
const TOLDOS = ['#b3201c', '#c8861a', '#efe6d2', '#7d1f2a', '#d9a23a'], XAPES = ['#2d3f55', '#e9e6de', '#a8231d', '#6d7276', '#c98a1e', '#24494a', '#d8d4c6', '#6b1f2b', '#1b1d20', '#7f9aa8'], LONA = ['#f3ede0', '#8d1f22', '#f3ede0', '#e8d9b4', '#24494a'];
const PALETAS = [['#c8312b', '#f3ece0'], ['#1d6f8c', '#f3ece0'], ['#e3a324', '#f3ece0'], ['#2f7f5b', '#f6e7b0'], ['#e0662b', '#fff2d8']], ESTORES = ['#d23f33', '#2b78a0', '#efb83a', '#3c9a78', '#e27aa4', '#f1ede2', '#6a4fa0', '#e8772f'];

/** Colocacion referida a la calzada, con las reglas de este mapa: nada en las bocas de los atajos, en la via ni encima de un muro. */
export function eines(k, ctx) {
  const { T, wrap, free, put, face, along, field, surf, take } = k, L = T.LLOC, Z = T.ZONES, H = T.LENGTH / 2, hw = (s) => T.sample(wrap(s), 0, {}).hw, gap = (a, b) => wrap(a - b + H) - H;
  const hi = (q) => !!field.assets.models[q], tria = (...q) => q.find(hi);
  const boca = (s, costat, m = 0) => L.dreceres.some((d) => [d.a, d.b].some((b) => b.side === costat && Math.abs(gap(s, b.s)) < d.half + 5 + m));
  const lliure = (x, z, rad) => free(x, z, rad) && (L.drecera(x, z)?.d ?? 99) > rad + 1 && L.via(x, z).d > 4.4 + rad;
  const lloc = (s, costat, e) => { const p = T.sample(wrap(s), 0, {}), l = costat * (p.hw + e); return { x: p.x + p.rx * l, z: p.z + p.rz * l, y: p.y, l }; };
  /** Coloca a e m del asfalto si cabe. gir: 'via' de cara a la calzada, 'fora' de espaldas, 'cami' a lo largo, 've' de cara al que llega, o radianes. m: aire que necesita. */
  const posa = (q, s, costat, e, gir = 0, o = {}) => {
    if (!q || !hi(q)) return null; const p = lloc(s, costat, e), m = o.m ?? 0.5, v = L.vora(s, costat); if (boca(s, costat, m) || !lliure(p.x, p.z, m) || (e < 5 && k.nearCross(wrap(s), 2.5)) || (Math.abs(v.H) > 0.25 && Math.abs(e - v.pl) < (m > 1.2 ? m * 0.75 : Math.min(m, 0.5) * 0.7))) return null; // ni encima ni a traves de un muro
    const ry = gir === 'via' ? face(wrap(s), -costat) : gir === 'fora' ? face(wrap(s), costat) : gir === 'cami' ? along(wrap(s)) : gir === 've' ? along(wrap(s)) + Math.PI : gir, y = ry + (o.dr ?? 0), n = Math.sin(y), c = Math.cos(y), u = o.cau ?? 0, g = u && (surf(p.x + n * u, p.z + c * u) - surf(p.x - n * u, p.z - c * u)) / (2 * u); return put(q, p.x, p.z, { rad: m, ...o, ry: y, ...(u && { cae: [g * n, g * c] }) }); // cau: media batalla, para que las ruedas sigan la cuesta
  };
  /** Recorre una zona cada pas m: fn(s, i). a, b: m que se dejan en cada punta. */
  const tram = (zona, pas, fn, a = 0, b = 0) => { const [s0, s1] = Z[zona], l = wrap(s1 - s0) - b; for (let u = a, i = 0; u <= l; u += pas, i++) fn(wrap(s0 + u), i); };
  return { ctx, T, L, Z, hw, gap, hi, tria, boca, lliure, lloc, posa, tram, surf, take };
}

/** Rampas: antes que nada, que reservan carrerilla y aterrizaje. */
export function rampes(k) {
  k.rampAt('ramp_metal', 3444, 24, 0, 1); k.rampAt('ramp_big', 101, 24, 0, 1); // por la arena, paralelas al paseo y donde no cae de lado: la entrada queda a ras
  k.rampAt('ramp_metal', 935, 3.4, 0.08, 1);                        // paseo de Sant Antoni: en el carril y girada hacia la muralla, que devuelve a quien se va; hacia el mar saltaba la balaustrada
  k.rampAt('ramp_wood', 2140, -0.3, 0.01, 0.6);                     // recta de la muralla: baja y en el centro, que hay parapeto a un lado y jardin cerrado al otro y el vuelo ha de caber entre los dos
  k.rampAt('ramp_wood', 2606, 13.2, 0.075, 1);                     // por encima de las terrazas de la placa de la Font
}

export function carrers(k, ctx) {
  const X = eines(k, ctx), { T, L, Z, hw, gap, tria, lliure, posa, tram } = X, { r, rnd, pick, wrap, put, at, free, take, face, along, ground, surf, field, lio, S0, guirnalda } = k;
  const FANAL = tria('ta_fanal', 'lamp'), BANC = tria('ta_banc', 'bench'), COTXE = tria('ta_cotxe', 'car_wreck'), FURGO = tria('ta_furgo', 'ta_cotxe'), MOTO = tria('ta_moto', 'bin'); let xapa = 0;
  const cotxes = (s, costat, e, n) => { for (let i = 0; i < n; i++, xapa++) posa(xapa % 4 === 2 ? FURGO : COTXE, s + i * 5.4, costat, e, 'cami', { m: 1.5, cau: 1.2, dr: (r() < 0.5 ? 0 : Math.PI) + rnd(-0.05, 0.05), tint: XAPES[xapa % XAPES.length] }); }; // colores en orden: dos vecinos nunca iguales
  const motos = (s, costat, e, n) => { for (let i = 0; i < n; i++) posa(MOTO, s + i * 1.3, costat, e, 'via', { m: 0.42, cau: 0.6, dr: 0.5 + rnd(-0.12, 0.12), tint: XAPES[(xapa + i * 3) % XAPES.length] }); };

  // ================================================================== PASEO Y PLAYA
  platja(k, X);
  tram('paseo', 12, (s, i) => {
    const graella = gap(s, S0) > -62 && gap(s, S0) < 6; // parrilla: lo justo
    if (i % 2 === 0) posa(FANAL, s, 1, 1.1, 'via', { m: 0.4 }); else if (!graella) posa(FANAL, s, -1, 2.4, 'via', { m: 0.4 });
    if (i % 2) { posa(BANC, s + 3, 1, 5.6, 'fora', { m: 0.9 }); if (r() < 0.5) posa('bin', s + 5, 1, 5.7, 0, { m: 0.4 }); } else if (r() < 0.5) posa('planter', s + 5, 1, 5.7, 'cami', { m: 0.7 });
    const p = X.lloc(s + 6, -1, 6.6 + rnd(0, 1.4)); if (gap(s, S0) < 2 || gap(s, S0) > 62) { if (lliure(p.x, p.z, 1)) put(r() < 0.45 ? 'palm_e' : 'palm_a', p.x, p.z, { ry: r() * 6, s: rnd(0.85, 1.15), rad: 1 }); }
  }, 6, 4);
  cotxes(3268, -1, 1.5, 3); cotxes(3322, -1, 1.5, 2); cotxes(3384, -1, 1.5, 3); cotxes(108, -1, 1.5, 2); motos(3300, -1, 1.6, 4); motos(3452, -1, 1.6, 5);
  for (const [s, e] of [[3300, 5.6], [118, 5.4]]) posa('kiosk', s, 1, e, 'via', { m: 1.9, tint: pick(ESTORES) });
  for (const s of [3262, 3330, 92, 136]) posa('ta_bandera', s, -1, 3.4, 'via', { m: 0.5 });

  // publico de la recreacion en las gradas del anfiteatro que quedan en pie, las del monte: sentados, unos cuantos de pie. Pisan la huella de su fila: surf() da el cono de tierra de debajo
  { const A = L.ARENA; let n = 0; for (let j = 0; j < 9; j++) for (let t = 0.16; t < 0.86; t += 0.0125) { const g = Math.PI * (1 + t), fila = 1 + j, d = A.repla + (fila + 0.5) * A.fila, x = A.x + (A.a + d) * Math.cos(g), z = A.z + (A.b + d) * Math.sin(g), u = r(), v = r(), w = r(), q = Math.floor(r() * 6); if (u > 0.30 * (1 - Math.abs(t - 0.5)) + 0.02 || (L.drecera(x, z)?.d ?? 99) < 1.2) continue; const c = 'aacdff'[q], sit = c === 'd' || c === 'f', y = surf(x, z); if (Math.abs(y - (A.y + A.podi + fila * A.alt)) > 0.75) continue; if (MOVIL && n++ % 5 > 2) continue; field.add('crowd_' + c, x, A.y + A.podi + (fila + 1) * A.alt + (sit ? 0.05 : 0), z, { ry: Math.atan2(A.x - x, A.z - z) + (v - 0.5) * 0.7, s: 0.93 + w * 0.12, a: sit ? 3 : 2, tint: pick(['#ffffff', '#ffffff', '#e9d9c4', '#cfdfe2', '#e8c9c0']) }); } }
  // corona de estandartes en el borde de la grada: la arena queda hundida y desde la Via Augusta, la bajada y el paseo son ellos los que la anuncian
  { const A = L.ARENA, N = 18; for (let i = 0; i < N; i++) { const t = ((i + 0.5) / N) * 2 * Math.PI, c = Math.cos(t), q = Math.sin(t), l = Math.hypot(c / A.a, q / A.b), nx = c / A.a / l, nz = q / A.b / l, n = L.files(c, q), dalt = L.facana(c, q) > 0.5, d = A.repla + n * A.fila + (dalt ? -0.9 : 1.2), x = A.x + A.a * c + nx * d, z = A.z + A.b * q + nz * d; if ((L.drecera(x, z)?.d ?? 99) < 4 || L.via(x, z).d < 6) continue; put('ta_estendard', x, z, { y: dalt ? L.cim(n) - 0.05 : surf(x, z) - 0.1, ry: Math.atan2(nx, nz), rad: 0.6 }); } }

  // ================================================================== VIA AUGUSTA: pretil y vistas a la izquierda, casas a la derecha
  tram('augusta', 26, (s, i) => {
    posa(FANAL, s, -1, 2.25, 'via', { m: 0.35 });
    if (i % 2) { posa(BANC, s + 8, -1, 2.0, 'fora', { m: 0.8 }); posa('bin', s + 10, -1, 2.2, 0, { m: 0.35 }); } else posa('ta_ullera', s + 13, -1, 2.35, 'fora', { m: 0.35 });
    if (i % 3 === 0) cotxes(s + 4, 1, 1.25, 2 + (i % 2)); else if (i % 3 === 1) motos(s + 6, 1, 1.5, 5); else for (const d of [6, 9.5, 13]) posa(r() < 0.6 ? 'pot' : 'planter', s + d, 1, 2.7, 'cami', { m: 0.4, s: rnd(1, 1.5) });
    if (i % 2 === 0) posa('ta_bandera', s + 20, 1, 2.75, 'via', { m: 0.3 });
  }, 18, 8);
  [416, 424, 408].some((s) => posa('ta_r_amf', s, -1, 1.75, 've', { m: 0.8 })); // el anfiteatro, abajo a la izquierda

  // ================================================================== PRETORI: jardines de la horquilla
  tram('pretori', 24, (s, i) => { posa(FANAL, s, i % 2 ? 1 : -1, 2.6, 'via', { m: 0.4 }); posa(BANC, s + 9, i % 2 ? -1 : 1, 2.5, 'via', { m: 0.8 }); if (i % 2) posa('planter', s + 14, 1, 4.4, 'cami', { m: 0.7 }); }, 8, 8);
  posa('ta_r_cat', 612, 1, 4.6, 've', { m: 1 });

  // ================================================================== PASSEIG DE SANT ANTONI: al pie de la muralla, balcon sobre el mar
  const cohort = (s) => s > 1038 && s < 1092; // por la acera del mar llega formada la cohorte que entra por el portal (zombies/mapas/tarragona.js)
  tram('antoni', 14, (s, i) => {
    if (i % 2 === 0) posa(FANAL, s, 1, 0.9, 'via', { m: 0.35 });
    if (i % 2) { const p = X.lloc(s, 1, 5.2); if (lliure(p.x, p.z, 0.9) && !k.nearCross(s, 4)) put('alzina_a', p.x, p.z, { ry: r() * 6, s: rnd(0.78, 0.98), rad: 0.9, tint: _c.setRGB(rnd(1.45, 1.75), rnd(1.65, 1.95), rnd(0.8, 1.0)).clone() }); } // pimenteros: copa clara y colgante
    if (i % 2 === 0 && !cohort(s + 6)) { posa(BANC, s + 5, 1, 4.9, 'fora', { m: 0.8 }); if (i % 4 === 0) posa('ta_ullera', s + 9.5, 1, 5.6, 'fora', { m: 0.35 }); else posa('bin', s + 8, 1, 5.3, 0, { m: 0.35 }); }
    if (i % 4 === 1) posa('ta_bandera', s + 3, -1, 2.8, 'via', { m: 0.3 }); if (i % 5 === 2) motos(s + 2, -1, 1.5, 4); if (i % 5 === 4) cotxes(s, -1, 1.2, 2); if (i % 3 === 0) posa('pot', s + 6, -1, 2.9, 0, { m: 0.3, s: rnd(1.1, 1.6) });
  }, 16, 10);

  // ================================================================== CANTONADA: cesped y campamento de la fiesta romana
  campament(k, X);
  posa('ta_r_pont', 1376, 1, 2.9, 've', { m: 0.9 }); [1368, 1372, 1364].some((s) => posa('ta_r_tall', s, -1, 1.8, 've', { m: 0.8 }));
  tram('cantonada', 32, (s, i) => { posa(FANAL, s, i % 2 ? 1 : -1, 2.4, 'via', { m: 0.4 }); if (i % 2) posa(BANC, s + 6, 1, 3.4, 'via', { m: 0.8 }); }, 10, 30);

  // ================================================================== PASSEIG ARQUEOLOGIC
  posa('ta_r_murs', 2060, 1, 2.9, 've', { m: 0.9 });
  tram('muralla', 31, (s, i) => {
    posa(FANAL, s, 1, 3.2, 'via', { m: 0.35 }); posa(BANC, s + 11, 1, 3.3, 'via', { m: 0.8 }); posa('ta_panell', s + 6, -1, 5.0, 'via', { m: 0.6 });
    const peces = [['ta_columna', 6.6], ['ta_sarcofag', 6.0], ['ta_columna_t', 6.2], ['ta_tors', 6.2], ['ta_capitell', 5.8], ['ta_tambor', 6.0], ['ta_fust', 6.4], ['ta_bloc', 5.9]]; for (let j = 0; j < 3; j++) { const [q, e] = peces[(i * 3 + j) % peces.length]; posa(q, s + 13 + j * 4.6, -1, e + rnd(0, 0.5), 'via', { m: 0.9, dr: rnd(-0.12, 0.12) }); }
  }, 14, 12);

  // ================================================================== PLACA DE LA FONT
  placa(k, X);

  // ================================================================== BAIXADA DEL BALCO
  posa('ta_r_balco', 2890, 1, 2.5, 've', { m: 0.6 }); posa('ta_r_platja', 3266, 1, 5.7, 've', { m: 0.7 });
  [[2884, 4.4], [2880, 3.8], [2886, 5.2], [2876, 5], [2882, 1.6]].some(([s, e]) => posa('ta_r_amf', s, -1, e, 've', { m: 0.6 })); // el primero que quepa junto a la boca de la drecera
  for (const [q, s, e, dr] of [['ta_columna', 2873, 14.6, 0.1], ['ta_columna_t', 2877.5, 13.4, -0.2], ['ta_columna', 2882, 14.4, 0.05], ['ta_capitell', 2879.5, 11.2, 0.4], ['ta_fust', 2885.5, 13, 0.9]]) posa(q, s, -1, e, 'via', { m: 0.9, dr }); // restos en el cesped de detras del murete, que ya anuncian el anfiteatro
  tram('baixada', 25, (s, i) => {
    posa(FANAL, s, -1, 2.7, 'via', { m: 0.35 }); posa(BANC, s + (i === 1 ? 17 : 8), -1, 2.6, 'fora', { m: 0.8 }); if (i % 2) posa('ta_ullera', s + 13, -1, 2.9, 'fora', { m: 0.3 });
    for (const d of [3, 7, 11, 15]) if (r() < 0.7) posa(r() < 0.5 ? 'pot' : 'geranium', s + d, 1, 2.75, 0, { m: 0.25, s: rnd(1.1, 1.6) }); if (i % 3 === 1) posa('ta_bandera', s + 19, 1, 2.6, 'via', { m: 0.3 }); if (i % 3 === 0) motos(s + 16, 1, 1.4, 4);
  }, 24, 14);

  // ================================================================== TRASTOS, RESTOS Y CURVAS
  for (const [s, c, q] of [[3278, 1, 1], [3348, -1, 0], [3420, 1, 3], [126, 1, 1], [150, -1, 1], [282, 1, 1], [330, -1, 3], [398, 1, 1], [470, 1, 0], [560, 1, 3], [668, 1, 1], [790, 1, 0], [886, -1, 1], [1010, 1, 0], [1100, 1, 1], [1176, -1, 0], [1222, -1, 2], [1254, -1, 1], [1430, 1, 1], [1480, -1, 1], [1516, 1, 3], [1560, -1, 0], [1612, 1, 1], [1660, 1, 1], [1702, -1, 3],
    [1752, 1, 0], [1822, -1, 1], [1868, 1, 3], [1912, -1, 0], [1962, 1, 1], [2016, -1, 0], [2092, 1, 1], [2120, -1, 1], [2236, 1, 3], [2300, -1, 1], [2372, 1, 1], [2420, -1, 1], [2494, 1, 1], [2538, -1, 1], [2900, 1, 1], [2968, -1, 0], [3024, 1, 1], [3078, -1, 1]]) if (!X.boca(s, c, 5) && !T.inRange(s, Z.puente, 2) && !T.inRange(s, Z.tunel, 6)) lio(s, c, q);
  for (const [q, s, c, e, a] of [['car_wreck', 356, 1, 1.6, 0.4], ['van_wreck', 1470, 1, 2.2, 0.3], ['car_wreck', 1590, -1, 2.3, 0.8], ['car_wreck', 1786, 1, 2.2, 0.4], ['van_wreck', 1940, -1, 2.2, 0.2], ['car_wreck', 2440, 1, 2.4, 0.6], ['car_wreck', 3046, 1, 1.6, 0.2]]) posa(q, s, c, e, 'cami', { m: 2, dr: a, tint: pick(['#8a2a20', '#355a78', '#a8894a', '#777']) });
  const paques = (a, b) => { for (let s = a, i = 0; s < b; s += 2.9, i++) { const p = T.sample(s, 0, {}); if (Math.abs(p.k) < 0.0085 || i % 11 > 7) continue; const c = p.k > 0 ? -1 : 1, v = L.vora(s, c), e = v.H !== 0 && v.pl < 4.6 ? v.pl - 0.8 : 2.2, q = X.lloc(s, c, e); if (X.boca(s, c, 2) || !free(q.x, q.z, 0.9)) continue; put('hay', q.x, q.z, { ry: face(s, -c) + rnd(-0.08, 0.08), rad: 1 }); if (i % 3 === 1) put('hay', q.x, q.z, { ry: face(s, -c) + 0.2, dy: 0.62 }); if (i % 4 === 0) { const t = X.lloc(s, c, e + 1.3); if (v.H === 0 && free(t.x, t.z, 0.4)) put(c > 0 ? 'sign_chevron_i' : 'sign_chevron', t.x, t.z, { ry: along(s) + Math.PI, rad: 0.5 }); } } };
  paques(Z.cantonada[0] + 30, Z.muralla[1]); // en el campo y en la muralla, pacas de la fiesta en vez de neumaticos
  // las demas curvas cerradas: paneles por fuera y, entre algunos, un grupo distinto cada vez; con el muro encima, solo los paneles. [a, b, lado, m entre paneles, grupos: n neumaticos, v vallas, p pacas]
  const GRUP = { n: [['tires', 0], ['tires', 2.75], ['tires', 5.5]], v: [['fence', 0], ['fence', 2.5], ['fence', 5]], p: [['hay', 0], ['hay', 1.35], ['hay', 0.7, 0.62], ['hay', 3.6]] };
  for (const [a, b, c, pas, grups] of [[186, 268, 1, 13, ''], [606, 750, -1, 12, 'n..v.p..n.v'], [1152, 1222, 1, 12, 'p.v..n'], [2494, 2546, 1, 13, 'v.p'], [2984, 2994, -1, 20, ''], [3098, 3121, 1, 11, '']]) for (let s = a, i = 0; s < b; s += pas, i++) {
    const v = L.vora(s, c), e = v.H !== 0 ? Math.min(v.pl - 0.5, 3.4) : 3.4, p = X.lloc(s, c, e); if (free(p.x, p.z, 0.35)) put(c > 0 ? 'sign_chevron_i' : 'sign_chevron', p.x, p.z, { ry: along(s) + Math.PI, rad: 0.5 });
    for (const [q, d, dy = 0] of GRUP[grups[i]] ?? []) { const s1 = s + 2.6 + d, g = X.lloc(s1, c, Math.min(e - 0.6, 2.2)); if (dy || free(g.x, g.z, 0.7)) put(q, g.x, g.z, { ry: face(s1, -c) + rnd(-0.06, 0.06), rad: dy ? 0 : 0.7, dy }); }
  }
  for (const s of [214, 620, 1190, 1500, 1880, 2444, 2934]) posa(pick(['sign_30', 'sign_zombi', 'sign_30']), s, 1, 1.7, 've', { m: 0.3 });
  for (const [s, c, e, a] of [[1296, 1, 7.5, 2], [1838, -1, 7, 6], [2466, 1, 9, 7]]) posa('billboard', s, c, e, 've', { m: 3.2, dr: c * 0.4, a, dy: -0.2 });

  verd(k, X); void at; void free; void take; void ground; void surf; void field; void guirnalda; void hw;
}

/** Playa del Miracle: clubes de sombrillas, toallas, guinguetas, socorristas, duchas, voley, barcas y palmeras. */
function platja(k, X) {
  const { T, Z } = X, { r, rnd, pick, wrap, put, at, free, face, along, ground, field, deco, solids, guirnalda, take } = k, aigua = (x, z) => T.coastZ(x) - z, gaps = X.ctx.terrain?.beachGaps ?? [], P0 = Z.paseo[0], PL = wrap(Z.paseo[1] - P0), caiguda = (x, z) => k.ramps.some((q) => { const u = x - q.x, v = z - q.z, c = Math.cos(q.heading), n = Math.sin(q.heading), d = u * n + v * c; return d > 0 && d < 125 && Math.abs(u * c - v * n) < 5 + d * 0.03; }) || ((p) => p.s > 136 && p.s < 178 && p.lat > 8 && p.lat < 26)(T.project(x, z, {})), /* donde se cae desde las rampas y la rampa de arena que sube al murete: solo cosas blandas */ prop = (s, d) => gaps.some((g) => Math.abs(X.gap(s, g.s)) < g.w / 2 + d), LAT = 17.6;
  // pasillos de entrada y salida de la arena (los usa la IA, racingLine.js): libres
  for (const g of gaps) { const h = X.hw(g.s); for (let d = -14; d <= 26; d += 1.5) for (const [s, q] of [[g.s + d, 3.5], [g.s - d, -4]]) { const lat = Math.min(h + 8.1 + 0.42 * (d + q), h + 17); if (lat < h + 2.4) continue; const p = T.sample(wrap(s), lat, {}); take(p.x, p.z, 2.1); } }
  // guinguetas con su terraza y sus luces
  for (const [x, z] of [[-73, 118], [136, 136]]) {
    const f = Math.PI, y = Math.max(ground(x - 4, z), ground(x + 4, z), ground(x, z)), W = (a, b) => [x - a, z - b]; if (!free(x, z, 5)) continue; put('chiringuito', x, z, { ry: f, y, rad: 6.5 });
    const postes = [[-9.4, 5.2], [-9.4, -5], [9.4, 5.2], [9.4, -5]].map(([a, b]) => { const [px, pz] = W(a, b), py = ground(px, pz); deco.frame(px, py, pz, 0); deco.box(0, 1.5, 0, 0.12, 3.6, 0.12, 3, 1, [0.7, 0.55, 0.4]); solids.cyl(px, py, pz, 0.1, 3, 'poste'); return [px, py + 3.2, pz]; }), top = [[-5, 4], [-5, -3], [5, 4], [5, -3]].map(([a, b]) => { const [px, pz] = W(a, b); return [px, y + 3, pz]; });
    for (let i = 0; i < 4; i++) guirnalda(top[i], postes[i], 0.5, 9); guirnalda(postes[0], postes[1], 0.7, 11); guirnalda(postes[2], postes[3], 0.7, 11);
    for (const c of [-1, 1]) for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const [px, pz] = W(c * (6.6 + i * 2.6), -3.4 + j * 3.3); put('table', px, pz, { rad: 0.6 }); if ((i + j) % 2 === 0) put('parasol_big', px + 0.02, pz, { ry: r() }); for (let n = 0; n < 3; n++) { const a = n * 2.1 + r(); put('chair', px + Math.sin(a) * 0.85, pz + Math.cos(a) * 0.85, { ry: a + Math.PI + (r() - 0.5) * 0.5, tint: c < 0 ? '#c8312b' : '#f2ede0' }); } }
    for (let i = 0; i < 4; i++) { const [px, pz] = W(-3 + i * 1.6, -4.8); put(r() < 0.5 ? 'bottle_crate' : 'barrel_blue', px, pz, { ry: r() * 6 }); } const [sx, sz] = W(-13.5, 3); put('surfrack', sx, sz, { ry: f, tint: pick(ESTORES), rad: 2 });
  }
  gaps.forEach((g, i) => { // en cada hueco del murete: pasarela, ducha y senyera
    const h = along(g.s); for (let l = LAT + 1; l < 60; l += 3) { const p = T.sample(g.s, l, {}); if (aigua(p.x, p.z) < 9 || !free(p.x, p.z, 0.2) && l > 30) continue; field.add('footwalk', p.x, ground(p.x, p.z) + 0.02, p.z, { ry: h + Math.PI / 2, rx: Math.atan2(ground(p.x, p.z) - ground(p.x + p.rx * 1.5, p.z + p.rz * 1.5), 1.5) * 0.9 }); }
    if (i % 2) at('shower', g.s + 7.6, 21, { ry: h, rad: 0.8 }); at('flagpole', g.s - 7.4, LAT + 0.4, { ry: VIENTO + rnd(-0.3, 0.3), a: 4, rad: 0.5 });
  });
  for (const x of [-92, 58, 176, 300]) { const z = T.coastZ(x) - 21; if (free(x, z, 2)) { put('lifeguard', x, z, { ry: 0, rad: 2.6 }); put('flagpole', x + 3, z, { ry: VIENTO, a: x > 100 ? 0 : 1 }); } }
  put('volley', 262, 140, { ry: 1.5, rad: 6, soft: true }); put('ball', 264, 141.5, {}); put('volley', -112, 124, { ry: 0.1, rad: 6, soft: true });
  for (const [q, x, z, ry] of [['boat_wreck', 322, 158, 0.7], ['rowboat', 284, 135, 1.9], ['rowboat', 289, 137, 1.7], ['rowboat', 295, 136, 2.2], ['rowboat', 303, 139, 2.0], ['rowboat', -128, 121, 0.4], ['pedalo', 130, 151, 0.1], ['pedalo', 133, 151.4, -0.1], ['pedalo', 136, 151, 0.05]]) if (free(x, z, 1)) put(q, x, z, { ry, rad: q === 'boat_wreck' ? 4 : 1.8, dy: q === 'boat_wreck' ? -0.35 : 0, tint: pick(ESTORES) });
  // palmeras en la arena, detras del murete: un coche que resbala por el no tiene donde clavarse
  for (let u = 9; u < PL + 140; u += 13) { const s = wrap(P0 + u), p = u < PL ? T.sample(s, LAT + rnd(0, 0.8), {}) : { x: -143 + u, z: 106 + (u - PL) * 0.16 }; if (u < PL && prop(s, 1.5) || !free(p.x, p.z, 0.8) || aigua(p.x, p.z) < 12 || caiguda(p.x, p.z)) continue; put(u % 4 < 1 ? 'palm_b' : r() < 0.5 ? 'palm_e' : 'palm_a', p.x, p.z, { y: ground(p.x, p.z) - 0.05, ry: r() * 6, s: rnd(0.88, 1.14), rad: 0.8 }); }
  for (let i = 0; i < 26; i++) { const x = -130 + r() * 500, z = 113 + r() * r() * 22; if (!free(x, z, 1.4) || aigua(x, z) < 22 || x > 80 && x < 110 && z < 120) continue; for (let j = 0, n = 1 + Math.floor(r() * 2.6); j < n; j++) { const a = r() * 6.28, d = j * rnd(1.4, 2.2), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (free(px, pz, 0.6) && !caiguda(px, pz)) put(r() < 0.55 ? 'palm_d' : 'palm_a', px, pz, { ry: r() * 6.28, s: rnd(0.8, 1.15), rad: 0.8 }); } }
  // clubes: filas de sombrillas con dos hamacas, un color por concesion, paralelas a la orilla
  for (let c = 0; c < 13; c++) {
    const x0 = -126 + c * 38, pal = PALETAS[c % 5], brezo = c % 4 === 2, files = 3 + (c % 2); if (c === 6) continue;
    for (let a = 0; a < 7; a++) for (let b = 0; b < files; b++) {
      const x = x0 + a * 4.1, z = T.coastZ(x) - 15 - b * 5, h = Math.atan2(T.coastZ(x + 4) - T.coastZ(x - 4), 8), f = -h; if (z < 113 || !free(x, z, 1.5) || r() < 0.08) continue; const t = pal[(a + b * 2) % 5 === 4 ? 1 : 0], tancat = r() < 0.1;
      put(brezo ? 'parasol_brezo' : tancat ? 'parasol_closed' : 'parasol', x, z, { ry: f + (r() - 0.5) * 0.5, tint: brezo ? undefined : t, rz: tancat ? 0 : (r() - 0.5) * 0.06, s: rnd(0.96, 1.05), rad: 1.6 });
      for (const d of [-1, 1]) if (r() < 0.93) { const m = r() < 0.08; put('sunbed', x + Math.cos(f) * d * 0.95, z - Math.sin(f) * d * 0.95 + 0.25 * r(), { ry: f + (r() - 0.5) * (m ? 1.4 : 0.12), tint: brezo ? '#efe3c8' : pal[0] }); }
    }
  }
  // familias con toalla
  for (let i = 0; i < 420; i++) {
    const x = -136 + r() * 520, z = 112 + r() * 78, w = aigua(x, z); if (w < 7 || w > 62 || !free(x, z, 1.9)) continue; take(x, z, 1.9);
    const b = (r() < 0.7 ? 0 : 0.6), t = pick(ESTORES), n = 1 + Math.floor(r() * 3), q = r(); for (let j = 0; j < n; j++) put(q < 0.18 ? 'beach_chair' : 'towel', x + (j - (n - 1) / 2) * 1.05, z + (r() - 0.5) * 0.4, { ry: b + (r() - 0.5) * 0.35, tint: j ? pick(ESTORES) : t, dy: 0.012 });
    if (r() < 0.55) put('parasol', x + 0.5, z - 1.1, { ry: r() * 6, tint: pick(ESTORES), rz: (r() - 0.5) * 0.25, rx: (r() - 0.5) * 0.2, s: rnd(0.8, 0.95) });
    if (r() < 0.4) put('cooler', x - 1.1, z - 0.9, { ry: r() * 6, tint: pick(ESTORES) }); if (r() < 0.2) put(pick(['ball', 'ring', 'flamingo', 'surfboard', 'windbreak']), x + rnd(-1.5, 1.5), z + 1.5, { ry: r() * 6, tint: pick(ESTORES) });
    if (w < 22 && r() < 0.35) put('sandcastle', x + 1.6, z + 1.2, { ry: r() * 6, s: rnd(0.6, 1.1) });
  }
  for (const [x, z] of [[20, 122], [92, 132], [168, 132], [-120, 122]]) for (let i = 0; i < 4; i++) { const px = x + rnd(-2, 2), pz = z + rnd(-2, 2); if (free(px, pz, 0.4)) put(i < 2 ? 'barrel' : 'crate', px, pz, { ry: r() * 6, rad: 0.4 }); }
  for (let i = 0; i < 1500; i++) { const x = -140 + r() * 540, z = 109.6 + r() ** 1.6 * 17; if (fbm(x / 8, z / 8, 2, 90) < 0.13 || !free(x, z, 0.5) || aigua(x, z) < 22 || prop(T.project(x, z, {}).s, 0) && x < 250) continue; field.add(r() < 0.8 ? 'grass_dune' : 'grass_dry', x, ground(x, z) - 0.04, z, { ry: r() * 6.28, s: rnd(0.7, 1.4) }); }
  void face;
}

/** Campamento de la fiesta romana, en el cesped de la cantonada. Antes del arco, solo cosas bajas a la izquierda, que no lo tapen; pasado el arco, las tiendas en calle, y una fila
 *  de estandartes a cada lado que acompana hasta la boca del cortafuegos. En la acera de la derecha, paradas y trastos que se llevan por delante. */
function campament(k, X) {
  const { L, posa, lloc } = X, { r, rnd, pick, field, surf, take } = k, coses = (c, l) => { for (const [q, s, e, m = 0.8, gir = 'via', dr = rnd(-0.2, 0.2)] of l) posa(q, s, c, e, gir, { m, dr, tint: q === 'ta_tenda' ? pick(TOLDOS) : undefined }); };
  if (L.ARC) take(L.ARC.x, L.ARC.z, L.ARC.r);
  for (const s of [1352, 1370, 1388]) posa('ta_estendard', s, -1, 5.6, 've', { m: 0.4 }); for (const s of [1226, 1250, 1274, 1298, 1370, 1392]) posa('ta_estendard', s, 1, 5.7, 've', { m: 0.4 });
  // izquierda, antes del arco: empalizada, armas, instruccion y catapulta
  for (let i = 0; i < 7; i++) posa('ta_estaca', 1270 + i * 2.15, -1, 5.4, 'via', { m: 0.7, dr: rnd(-0.06, 0.06) });
  coses(-1, [['ta_amfores', 1258, 6], ['ta_amfores', 1261, 7.2], ['ta_escuts', 1266, 6.4], ['ta_escuts', 1290, 6], ['ta_catapulta', 1297, 8, 1.8, 'via', 0.3], ['ta_ninot', 1303, 7], ['ta_ninot', 1306, 8.6], ['ta_ninot', 1309, 6.8], ['ta_ninot', 1312, 8.4], ['ta_escuts', 1317, 6.2], ['ta_brasa', 1321, 6]]);
  // pasado el arco: calle de tiendas
  for (const [s, e] of [[1351, 9.4], [1358, 9.8], [1365, 9.4], [1372, 9.8], [1379, 9.4], [1351, 15.6], [1358, 16], [1365, 15.6], [1372, 16], [1379, 15.6]]) posa('ta_carpa', s, -1, e, 'via', { m: 1.9, dr: rnd(-0.1, 0.1) });
  coses(-1, [['ta_escuts', 1355, 6.2], ['ta_brasa', 1361.5, 6.6], ['ta_escuts', 1368.5, 6.2], ['ta_brasa', 1375.5, 6.6], ['ta_carro', 1384.5, 8, 1.2, 'cami', 0.7], ['hay', 1385, 11], ['hay', 1386, 12.2], ['ta_amfores', 1382, 6.2]]);
  // publico pegado al seto: ve pasar los coches a salvo
  for (let i = 0; i < 26; i++) { const s = 1347.5 + i * 1.5 + rnd(-0.3, 0.3), q = lloc(s, -1, 4.9 + rnd(0, 0.35)), c = pick(['a', 'c', 'a']), u = r(), g = rnd(-0.5, 0.5), t = pick(['#ffffff', '#ffffff', '#e9d9c4', '#cfdfe2', '#e8c9c0']); if (u < 0.3 || (MOVIL && i % 5 > 2) || !k.free(q.x, q.z, 0.3)) continue; field.add('crowd_' + c, q.x, surf(q.x, q.z), q.z, { ry: k.face(s, 1) + g, s: rnd(0.94, 1.05), a: 2, tint: t }); }
  // derecha: mercado en la acera
  coses(1, [['hay', 1278, 2.4], ['ta_tenda', 1283, 2.9, 1.5, 'via', 0], ['ta_tenda', 1287.4, 2.9, 1.5, 'via', 0.04], ['ta_amfores', 1291.2, 2.5], ['ta_amfores', 1294, 3.1], ['ta_ninot', 1312, 2.2], ['ta_ninot', 1315, 2.9], ['ta_ninot', 1318, 2.1], ['ta_retall', 1336, 2.6], ['ta_tenda', 1341, 2.9, 1.5, 'via', -0.04], ['ta_tenda', 1345.4, 2.9, 1.5, 'via', 0], ['ta_escuts', 1350, 2.7], ['ta_amfores', 1354, 2.6], ['ta_brasa', 1220, 2.6], ['ta_escuts', 1216, 2.7], ['ta_retall', 1243, 2.6]]);
}

/** Placa de la Font: terrazas de restaurante a los dos lados, paradas de la fiesta romana, candelabros, arboles y guirnaldas de lado a lado. */
function placa(k, X) {
  const { T, L, posa, lloc, hi } = X, { r, rnd, pick, put, free, face, wrap, guirnalda } = k, COLS = [2552, 2573, 2594, 2615, 2636, 2657, 2678, 2694.5, 2720], MIGS = [2562.5, 2583.5, 2604.5, 2625.5, 2646.5, 2667.5, 2686.5, 2710.5, 2733]; let n = 0; const alts = {};
  // la cohorte del circo sale de un arco, sigue la fachada por el empedrado, cruza en la cebra de 2700 y vuelve por el otro lado (zombies/mapas/tarragona.js): sin trastos
  for (const c of [-1, 1]) { const lliura = (s, lat, rad) => { const p = T.sample(s, c * lat, {}); k.take(p.x, p.z, rad); }; for (let s = 2698; s < 2728; s += 2.5) lliura(s, 10.3, 1.9); for (let s = 2727; s < 2751; s += 2.5) lliura(s, 13.6, 1.9); for (let l = 9; l < 31; l += 2.5) lliura(2700, l, 3); }
  for (const s of COLS) { for (const c of [-1, 1]) {
    const q = posa(hi('ta_candelabre') ? 'ta_candelabre' : 'lamp', s, c, 5.3, 'via', { m: 0.5 }); if (q) { const p = lloc(s, c, 5.3); alts[`${n},${c}`] = [p.x, p.y + 5.1, p.z]; }
    const mig = MIGS[n], terrassa = (n + (c > 0 ? 1 : 0)) % 3 !== 2, to = pick(['#c8312b', '#f2ede0', '#2f7f5b', '#1f2326']), lona = LONA[(n * 2 + (c > 0 ? 1 : 0)) % LONA.length], ry = face(wrap(mig), -c);
    if (terrassa) { // dos filas de mesas bajo sombrillas, jardineras en las esquinas
      for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) { const p = lloc(mig + (a - 1.5) * 3.9, c, 7.8 + b * 3.7); if (!free(p.x, p.z, 1.3) || L.keep(p.x, p.z, 0.5) && c > 0) continue; put('table', p.x, p.z, { rad: 1.2 }); if ((a + b) % 2 === 0) put('parasol_big', p.x + 0.02, p.z, { ry: r(), tint: lona, s: 1.05 }); const m = 3 + (r() < 0.5 ? 1 : 0), g = r() * 6; for (let j = 0; j < m; j++) { const t = g + (j * 6.283) / m; put('chair', p.x + Math.sin(t) * 0.85, p.z + Math.cos(t) * 0.85, { ry: t + Math.PI + rnd(-0.25, 0.25), tint: to }); } }
      for (const a of [-7.6, 7.6]) for (const e of [6.0, 9.2]) posa('planter', mig + a, c, e, 'cami', { m: 0.6 });
    } else { // paradas de la fiesta
      for (let a = 0; a < 4; a++) posa(hi('ta_tenda') ? 'ta_tenda' : 'kiosk', mig + (a - 1.5) * 4.3, c, 8.6, 'via', { m: 1.7, tint: TOLDOS[(n + a) % TOLDOS.length], dr: rnd(-0.05, 0.05) });
      for (const [a, e, q2] of [[-6, 6.4, 'ta_amfores'], [-2, 6.2, 'ta_escuts'], [2.4, 6.3, 'ta_retall'], [6, 6.5, 'ta_amfores'], [8, 7.4, 'hay'], [4.4, 11.6, 'ta_brasa']]) posa(q2, mig + a, c, e, 'via', { m: 0.7, dr: rnd(-0.15, 0.15) });
    }
    if (n % 2 === (c > 0 ? 0 : 1)) { const p = lloc(s + 4, c, 6.4); if (free(p.x, p.z, 0.9)) put('alzina_b', p.x, p.z, { ry: r() * 6, s: rnd(0.78, 0.92), rad: 0.9, tint: _c.setRGB(rnd(1.5, 1.8), rnd(1.7, 2.0), rnd(0.75, 0.95)).clone() }); }
  } n++; }
  for (let i = 0; i < n; i++) { const a = alts[`${i},-1`], b = alts[`${i},1`], d = alts[`${i + 1},1`], e = alts[`${i + 1},-1`]; if (a && b) guirnalda(a, b, 0.9, 17); if (a && d && i % 2 === 0) guirnalda(a, d, 1.1, 19); if (b && e && i % 2) guirnalda(b, e, 1.1, 19); }
}
