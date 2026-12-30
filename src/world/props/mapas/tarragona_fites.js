// Hitos de Tarragona: Catedral con su escalinata, Ayuntamiento, hotel en media luna, Balco del Mediterrani con Roger de Lluria y el Augusto del Passeig Arqueologic. Modelos: tools/blender/props_tarragona_fites*.py.
// Los solares salen de LLOC.SOLARS (core/mapas/tarragona.js). Aqui estan tambien los alcances, choques y roturas de las piezas romanas ta_*, que coloca quien las necesite.
import { RANGE } from '../instancer.js';
import { SPEC } from '../destruct.js';
import { SOLID, VIENTO } from '../kit.js';

Object.assign(RANGE, {
  tg_catedral: [340, 3000, 260], tg_escales: [120, 900, 120], tg_ajuntament: [90, 1500, 180], tg_hotel: [110, 2500, 220], tg_hotel_d: [110, 2500, 220], tg_hotel_e: [110, 2500, 220], tg_lluria: [80, 1500, 160], tg_august: [44, 900, 90],
  ta_tambor: [30, 320, 50], ta_columna: [42, 900, 90], ta_columna_t: [34, 420, 60], ta_fust: [30, 320, 50], ta_capitell: [22, 260, 40], ta_sarcofag: [26, 320, 50], ta_bloc: [24, 280, 45], ta_tors: [30, 360, 55], ta_amfora: [20, 200, 35], ta_panell: [26, 260, 40],
  ta_fanal: [36, 520, 80], ta_banc: [26, 260, 45],
});
Object.assign(SPEC, {
  ta_columna_t: { r: 0.45, b: [0.4, 0.9, 0.4], m: 420, up: 0.5, min: 5, spin: 0.35, solid: true, slow: 0.2, hurt: 0.02, mat: 'pedra' }, ta_amfora: { r: 0.26, b: [0.19, 0.47, 0.19], m: 9, up: 3.4, mat: 'terrissa' },
  ta_panell: { r: 0.6, b: [0.55, 0.55, 0.2], m: 22, up: 2.6 }, ta_tambor: { r: 0.45, b: [0.42, 0.45, 0.42], m: 260, up: 0.9, min: 4, spin: 0.5, solid: true, slow: 0.12, mat: 'pedra', cyl: true }, ta_tors: { r: 0.45, b: [0.4, 1.1, 0.33], m: 240, up: 0.7, min: 4, spin: 0.4, solid: true, slow: 0.14, mat: 'pedra' },
  ta_fanal: { r: 0.28, b: [0.25, 1.95, 0.25], m: 110, up: 0.6, min: 3.5, solid: true, spin: 0.5, mat: 'farola' }, ta_banc: { r: 0.9, b: [0.95, 0.43, 0.3], m: 45, up: 2.4, solid: true, mat: 'madera' },
});
Object.assign(SOLID, { ta_columna: ['cyl', 0.55, 5.6], ta_fust: ['box', 1.35, 0.38, 0.4], ta_capitell: ['cyl', 0.5, 0.8], ta_sarcofag: ['box', 1.1, 0.55, 0.46], ta_bloc: ['box', 0.5, 0.65, 0.36] });

/** Punto de mundo del solar r a u metros por su eje largo y v por el corto (a la derecha de quien mira hacia -u). */
const lloc = (r, u, v) => [r.x + u * r.ux - v * r.uz, r.z + u * r.uz + v * r.ux];

export function fites(k, ctx) {
  const L = k.T.LLOC, M = k.field.assets.models, P = L.SOLARS;
  /** Hito a escala e con cajas de choque [x, y, z, hx, hy, hz] en su marco, sin obstaculo para la IA (nadie pasa por ahi). */
  const gran = (name, x, y, z, ry, cajas = [], e = 1) => {
    if (!M[name]) return; k.field.add(name, x, y, z, { ry, s: e, cell: name }); const R = ctx.RAPIER, c = Math.cos(ry), s = Math.sin(ry); if (!R) return;
    for (const [a, b, d, hx, hy, hz] of cajas) k.solids._add(R.ColliderDesc.cuboid(hx * e, hy * e, hz * e).setTranslation(x + (a * c + d * s) * e, y + b * e, z + (d * c - a * s) * e).setRotation(k.solids._rot(ry)), 'static', { name });
  };
  // ---- Catedral, un 15 % mayor que la de verdad para que mande en el horizonte: origen en el centro de la fachada, nave y abside solar adentro, y delante placeta y escaleras
  const C = P.CATEDRAL, [cx, cz] = lloc(C, -41, 0), [ex, ez] = lloc(C, -36, 0), cr = Math.atan2(-C.ux, -C.uz);
  gran('tg_catedral', cx, C.y, cz, cr, [[0, 14, -26, 18, 14, 26], [0, 13, -62, 28.4, 13, 8.6], [15, 20, -77, 6.6, 20, 7], [0, 10, -79, 8.6, 10, 8.4], [-49, 5, -90, 20, 5, 20], [21, 8, -22, 4.5, 8, 16.5]], 1.15);
  if (M.tg_escales) k.field.add('tg_escales', ex, C.y, ez, { ry: cr, cell: 'tg_escales' });
  // ---- Ayuntamiento, con la fachada hacia la calzada, y sus senyeres
  const A = P.AJUNTAMENT, [ax, az] = lloc(A, 0, -9), ar = Math.atan2(A.uz, -A.ux), dins = (o, r, x, z) => [o[0] + x * Math.cos(r) + z * Math.sin(r), o[1] - x * Math.sin(r) + z * Math.cos(r)];
  gran('tg_ajuntament', ax, A.y, az, ar, [[-14.7, 7.5, -10.5, 7.3, 7.5, 10.5], [14.7, 7.5, -10.5, 7.3, 7.5, 10.5], [0, 9, -10.2, 7.4, 9, 10.9]]);
  { const [x, z] = dins([ax, az], ar, 0, -1.2); k.put('flagpole', x, z, { y: A.y + 20.9, ry: VIENTO, a: 4, rad: 0 }); }
  // ---- hotel: cuerpo en media luna y una crujia por habitacion, a lo largo del frente curvo
  const H = P.HOTEL, ho = lloc(H, 0, 0), hr = Math.atan2(H.uz, -H.ux), zh = (x) => 1.2 + 7.4 * (x / 38) ** 2;
  gran('tg_hotel', ho[0], H.y, ho[1], hr, [[0, 14, -4.5, 7, 14, 8], ...[-1, 1].flatMap((s) => [[s * 14, 13, -4, 7.2, 13, 6.4], [s * 23, 13, -1.8, 5, 13, 6.2], [s * 33, 13, 1, 5.2, 13, 7]])]);
  const ala = (name, x0, x1, n) => { // cortes de igual largo sobre la curva: la misma cuenta que en el modelo
    const N = 2000, S = [0]; for (let i = 1; i <= N; i++) { const a = x0 + (x1 - x0) * (i - 1) / N, b = x0 + (x1 - x0) * i / N; S.push(S[i - 1] + Math.hypot(b - a, zh(b) - zh(a))); }
    const X = [x0]; for (let j = 1, i = 0; j <= n; j++) { while (i < N && S[i] < S[N] * j / n - 1e-6) i++; X.push(x0 + (x1 - x0) * i / N); }
    for (let j = 0; j < n; j++) { const a = X[j], b = X[j + 1], [x, z] = dins(ho, hr, a, zh(a)); k.field.add(name, x, H.y, z, { ry: hr - Math.atan2(zh(b) - zh(a), b - a), cell: name }); }
  };
  if (M.tg_hotel_d) { ala('tg_hotel_d', 5.6, 38, 9); ala('tg_hotel_e', -38, -5.6, 8); }
  // ---- Roger de Lluria, en la punta del Balco: la bajada gira ante el, asi que se ve de frente desde s 3000 y, desde la playa, recortado sobre el muro. Un 25 % mayor: a su tamano, tras el muro no pasaba de figurita
  const [Lx, Lz] = [-214.2, -12.7]; gran('tg_lluria', Lx, k.ground(Lx, Lz) - 0.05, Lz, 1.95, [[0, 2.1, 0, 2.6, 2.1, 2.6]], 1.25); k.take(Lx, Lz, 7.5);
  // ---- Augusto de Prima Porta, en el jardin de la izquierda y al pie de la torre del Arquebisbe: mira a quien llega, medio vuelto a la calzada. Se apartan los cipreses de delante y de detras: sobre verde oscuro el bronce no se leeria
  if (M.tg_august) { const T = k.T, p = T.sample(2150, 0, {}), al = (s, e) => { const q = T.sample(s, 0, {}); return T.sample(s, -(q.hw + e), {}); }, q = al(2150, 6.9), e = 1.5; gran('tg_august', q.x, k.ground(q.x, q.z) - 0.04, q.z, p.heading + Math.PI + 0.75, [[0, 0.93, 0, 0.72, 0.93, 0.72], [0, 2.8, 0, 0.35, 1, 0.3]], e); for (const [s, d, r] of [[2150, 7.4, 4.8], [2143, 6.6, 3], [2136, 6, 2]]) { const c = al(s, d); k.take(c.x, c.z, r); } }
  // farolas de globos en el paseo del Balco: asoman por encima del muro
  if (M.ta_fanal) for (let s = 2952; s < 3085; s += 21) { const p = k.T.sample(s, 13.9, {}), y = k.ground(p.x, p.z); if (y > k.T.sample(s, 0, {}).y + 5) k.put('ta_fanal', p.x, p.z, { ry: p.heading, rad: 0.3 }); }
  for (const [r, w] of [[A, 9], [H, 12]]) for (let u = -r.L; u <= r.L; u += 9) for (const v of [-w / 2, w / 2]) { const [x, z] = lloc(r, u, v); k.take(x, z, 9); }
  for (let u = -88; u <= 66; u += 11) for (const v of [-12, 0, 12]) { const [x, z] = lloc(C, u, v); k.take(x, z, 9); }
}
