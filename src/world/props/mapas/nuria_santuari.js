// Santuari de Nuria nevado. Los cuerpos grandes salen de tools/blender/props_nuria_santuari.py y comparten origen: la puerta de la
// iglesia a ras de suelo, sin giro (+X por la fachada hacia levante, +Z al lago). Aqui van las ventanas sueltas, los tramos del porche,
// los choques y los muebles de la terraza. Alturas de las listas: sobre el suelo de la puerta.
import { rng } from '../../../core/noise.js';
import { RANGE } from '../instancer.js';
import { SPEC } from '../destruct.js';
import { VIENTO } from '../kit.js';

export const ORIGEN = { x: 0, y: 109.8, z: 0 };
const COSSOS = ['nu_cos', 'nu_ala_o', 'nu_ala_e', 'nu_esgl', 'nu_nau', 'nu_porxo'];
for (const n of COSSOS) RANGE[n] = [250, 3000, 260];
Object.assign(RANGE, { nu_tram: [120, 900, 0], nu_fr: [110, 1500, 0], nu_fa: [110, 1500, 0], nu_fg: [110, 1500, 0], ne_fanal: [40, 420, 80], ne_banc: [30, 260, 45], ne_munt: [40, 420, 60], ne_esquiera_p: [36, 420, 50], ne_cami: [36, 420, 0] });
Object.assign(SPEC, {
  ne_fanal: { r: 0.2, b: [0.22, 1.9, 0.22], m: 60, up: 0.6, min: 3, solid: true, spin: 0.6, mat: 'farola' },
  ne_banc: { r: 0.9, b: [0.95, 0.42, 0.35], m: 45, up: 0.9, min: 2, spin: 0.9, mat: 'madera' },
});

// ---- ventanas: [cara, plano, base, [posiciones], par]. La cara da el giro y el eje en que corren; el origen del modelo esta 1 m bajo el alfeizar
const GIR = { s: 0, n: Math.PI, o: -Math.PI / 2, e: Math.PI / 2 }, serie = (a, d, n) => Array.from({ length: n }, (_, i) => a + d * i), menys = (v, ...q) => v.filter((_, i) => !q.includes(i)), nomes = (v, ...q) => q.map((i) => v[i]);
const W = serie(-11.4, -3.25, 11), E = serie(13.3, 3.33, 10), NO = serie(-12.6, -3.4, 13), NE = serie(12.6, 3.4, 13);
const OZ = [18.9, 16.8, 14.7, 10.9, 8.8, 6.7], OZ2 = [3.1, 0.2, -2.7, -5.4], PZ = [-7, -4.8, -2.1, -0.2, 2.6], P1 = [8.6, 23.1, 38.3, 42.2], S1 = [26.5, 29.2, 32.1, 34.9, 45.4, 48.1], EZ = serie(-20.6, 3.6, 19);
const FINESTRES = [
  ['nu_fa', 's', -9.6, 10.9, W], ['nu_fr', 's', -9.6, 8.0, menys(W, 3, 7)], ['nu_fr', 's', -9.6, 8.0, nomes(W, 3, 7), 1], ['nu_fr', 's', -9.6, 4.95, menys(W, 3, 7)], ['nu_fr', 's', -9.6, 4.95, nomes(W, 3, 7), 1],
  ['nu_fa', 's', -9.6, 10.9, E], ['nu_fr', 's', -9.6, 8.0, E], ['nu_fr', 's', -9.6, 4.95, menys(E, 2, 4, 6)], ['nu_fr', 's', -9.6, 4.95, nomes(E, 2, 4, 6), 1],
  ['nu_fa', 'n', -23.5, 10.9, NO], ['nu_fr', 'n', -23.5, 8.0, NO], ['nu_fr', 'n', -23.5, 5.1, NO], ['nu_fa', 'n', -23.5, 10.9, NE], ['nu_fr', 'n', -23.5, 8.0, NE], ['nu_fr', 'n', -23.5, 5.1, NE], ['nu_fr', 'n', -23.5, 2.0, [15, 18.4, 21.8]],
  ...[['o', -58.6], ['e', 58.7]].flatMap(([c, p]) => [['nu_fa', c, p, 10.9, [-13, -16.5, -20]], ['nu_fr', c, p, 8.0, [-13, -16.5, -20]], ['nu_fr', c, p, 5.1, [-13, -16.5, -20]], ['nu_fr', c, p, 2.0, [-13, -16.5, -20]]]),
  // ala de poniente: patio, exterior y testero
  ['nu_fa', 'e', -45, 8.1, [...OZ, ...OZ2]], ['nu_fr', 'e', -45, 5.1, [...OZ, ...OZ2]], ['nu_fr', 'e', -45, 2.0, OZ], ['nu_fg', 'e', -45, -2.1, [18.8, 15.4, 12, 8.6]],
  ['nu_fa', 'o', -57, 8.1, [...OZ, ...OZ2]], ['nu_fr', 'o', -57, 5.1, [...OZ, ...OZ2]], ['nu_fr', 'o', -57, 2.0, [...OZ, ...OZ2]], ['nu_fg', 'o', -57, -1.9, [18.8, 15.4, 12, 8.6]],
  ['nu_fa', 's', 22, 8.1, [-55, -47]], ['nu_fr', 's', 22, 5.1, [-55, -47]], ['nu_fr', 's', 22, 2.0, [-55, -47]], ['nu_fg', 's', 22, -2.1, [-55.1, -46.9]], ['nu_fa', 's', 22, 10.95, [-51]],
  // ala de levante: patio, exterior y testero
  ['nu_fa', 'o', 44.6, 8.1, [...PZ, ...S1]], ['nu_fa', 'o', 44.6, 8.1, P1, 1], ['nu_fr', 'o', 44.6, 5.1, [...PZ, ...S1]], ['nu_fr', 'o', 44.6, 5.1, [...P1, 19], 1], ['nu_fr', 'o', 44.6, 1.15, [29.2, 32.1]], ['nu_fr', 'o', 44.6, 1.15, [19, 23.1, 38.3, 42.2], 1],
  ['nu_fg', 'o', 44.6, 6.0, [14]], ['nu_fg', 'o', 44.6, -3.1, [23.1, 32.4, 38.4, 42.3]], ['nu_fa', 'o', 44.6, 8.1, [19], 1],
  ['nu_fa', 'e', 57.6, 8.6, menys(EZ, 0, 1, 2)], ['nu_fr', 'e', 57.6, 5.5, menys(EZ, 0, 1, 2)], ['nu_fr', 'e', 57.6, 1.4, EZ.slice(11)], ['nu_fg', 'e', 57.6, -3.1, [25, 32, 39, 46]],
  ['nu_fa', 's', 50, 10.75, [49.5, 52.9]], ['nu_fr', 's', 50, 5.6, [46.1]], ['nu_fr', 's', 50, 1.6, [46.1]],
  // muro de la terraza sobre los patios
  ['nu_fg', 's', 8.07, -2.35, [-41, -36.5, -24.5, -21.5]], ['nu_fg', 's', 8.07, -3.4, [24.4, 32, 35.6, 39.2]],
  // nave por detras y bloque de enlace
  ['nu_fa', 'n', -50.4, 9.6, [-3.2, 0, 3.2]], ['nu_fg', 's', 3.9, 0.95, [-43.6, -41.2]], ['nu_fr', 's', 3.9, 1.3, [42.2]],
];

// ---- choques: [x0, x1, y0, y1, z0, z1]
const MURS = [
  [-58.6, 58.7, -3, 12.8, -23.5, -9.6], [-57, -45, -5, 10, -9.6, 22], [44.6, 57.6, -6, 10.8, -9.6, 50], [-2.93, 2.93, -1, 22, -6, 0.3], [-10.4, 10.4, -1, 14, -9.8, -4.9], [-9.7, 9.7, -1, 11.6, -50.4, -23.5],
  // porche: macizo hasta la baranda (y hasta la esquiera en los porticos laterales); el de la iglesia queda abierto hasta la puerta y se sale marcha atras
  [-45, -38, -1, 4.6, -9.6, 3.9], [-38, -3.35, -1, 4.6, -9.6, 3.62], [3.35, 39.8, -1, 4.6, -9.6, 3.62], [39.8, 44.6, -1, 4.6, -9.6, 3.9], [-3.35, 3.35, -1, 4.6, -4.9, 0.3],
  [-32.3, -28.7, -3, -0.2, 8, 10.1], [26.2, 29.8, -4, -0.6, 8, 10.1], // entradas bajas de los patios
  // detras
  [-58, -9.7, -2, 5, -52.4, -32.2], [-58, -9.7, -2, 3.9, -32.2, -23.5], [9.7, 24, -2, 3.9, -46, -23.5], [24, 56.6, -2, 5, -47, -23.5], [-76, -58, -4, 3.6, -34.4, -4.2],
];

export function santuari(k, ctx) {
  const { field, solids, take, put, surf } = k, { x: X, y: Y, z: Z } = ORIGEN; if (!field.assets.models.nu_cos) return;
  const r = rng(1964), al = (a, b) => a + (b - a) * r();
  for (const n of COSSOS) field.add(n, X, Y, Z, { cell: n });

  // ventanas: una celda por cara y ala; una de cada cuatro, encendida
  for (const [n, c, p, y, us, par] of FINESTRES) for (const u of us) for (const d of par ? [-0.56, 0.56] : [0]) {
    const llum = r() < (n === 'nu_fg' ? 0.55 : 0.24) ? 0.75 : 0.25, a = (Math.floor(r() * 63) + llum) / 64, v = u + d;
    field.add(n, X + (c === 's' || c === 'n' ? v : p), Y + y - 1 + (n === 'nu_fg' ? 0.55 : 0), Z + (c === 's' || c === 'n' ? p : v), { ry: GIR[c], a, cell: 'nuria_f' + c + (p === -57 || p === -45 || p === 22 ? 'o' : p === 44.6 || p === 57.6 || p === 50 ? 'e' : c === 's' ? (u < 0 ? '0' : '1') : '') });
  }
  // porche: tramos entre porticos
  for (const [a, b] of [[-38, -33], [-28, -3.3], [3.3, 25.5], [30.5, 39.8]]) { const n = Math.max(1, Math.round((b - a) / 5)), w = (b - a) / n; for (let i = 0; i < n; i++) field.add('nu_tram', X + a + (i + 0.5) * w, Y, Z, { s: [w / 5, 1, 1], cell: 'nuria_porxo' }); }

  for (const [x0, x1, y0, y1, z0, z1] of MURS) solids._add(ctx.RAPIER.ColliderDesc.cuboid((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2).setTranslation(X + (x0 + x1) / 2, Y + (y0 + y1) / 2, Z + (z0 + z1) / 2), 'static', { name: 'santuari' });
  { // talud de nieve de la sala de poniente: cuna lisa por la que se puede subir a su azotea; los lucernarios, cajas
    const P = [[-56, 4.95, -52.2], [-11.5, 4.95, -52.2], [-57.4, -1, -58], [-10.1, -1, -58], [-57.4, 0, -58], [-10.1, 0, -58], [-57.6, -1, -52.2], [-9.9, -1, -52.2]]; solids._add(ctx.RAPIER.ColliderDesc.convexHull(new Float32Array(P.flatMap(([x, y, z]) => [X + x, Y + y, Z + z]))), 'static', { name: 'santuari' });
    for (let i = 0; i < 5; i++) solids._add(ctx.RAPIER.ColliderDesc.cuboid(1.7, 0.6, 1.1).setTranslation(X - 50 + i * 8.2, Y + 5.3, Z - 43.6), 'static', { name: 'santuari' });
  }
  for (const [x0, x1, , , z0, z1] of MURS) for (let x = x0 + 2; x < x1 + 2; x += 5) for (let z = z0 + 2; z < z1 + 2; z += 5) take(X + Math.min(x, x1), Z + Math.min(z, z1), 3.4);

  // camino pisado de la puerta a la carretera, por el lomo del monticulo; farolas y bancos a su vera
  const eix = (z) => 1.2 * Math.sin((z - 6) / 9) + (z - 6) * 0.03, alt = (x, z) => surf(X + x, Z + z);
  for (let z = 6; z < 62; z += 1.9) { const x = eix(z), e = 0.9; field.add('ne_cami', X + x, alt(x, z), Z + z, { ry: Math.atan2(eix(z + 1) - eix(z - 1), 2), cae: [(alt(x + e, z) - alt(x - e, z)) / (2 * e), (alt(x, z + e) - alt(x, z - e)) / (2 * e)], s: [al(0.94, 1.06), 1, 1] }); }
  for (const [z, d] of [[19, -2.4], [34, 2.4], [49, -2.4]]) put('ne_fanal', X + eix(z) + d, Z + z, { rad: 0.8 });
  for (const [z, d] of [[21.5, -2.7], [36.5, 2.7]]) put('ne_banc', X + eix(z) + d, Z + z, { ry: d < 0 ? Math.PI / 2 : -Math.PI / 2, rad: 1.4 });
  // terraza: entre el porche y la barandilla, sin tapar puerta, porticos ni escalinatas y con los extremos cerrados libres, que ahi un mueble tumbado calza el coche
  for (const x of [-24.5, -8.8, 8.8, 23.8]) put('ne_fanal', X + x, Z + 6.5, { rad: 0.8 });
  for (const x of [-26.8, 12]) put('ne_banc', X + x, Z + 5.9, { rad: 1.4 });
  for (const [x, z, s] of [[-5.4, 5.9, 1], [5.6, 5.8, 0.85], [-34.6, 5.7, 1.1], [32, 5.6, 0.9], [18.2, 5.6, 0.8], [-14.5, 5.6, 0.75]]) put('ne_munt', X + x, Z + z, { ry: al(0, 6), s: [s, s, s * 0.8], rad: 1.2 });
  for (const x of [-30.5, 28]) field.add('ne_esquiera_p', X + x, Y + 0.03, Z + 3.35, { s: [1.04, 1, 1], tint: '#ffffff' });
  put('flagpole', X + 6.6, Z + 9.4, { ry: VIENTO, a: 4, s: 1.25, rad: 1 });
}
