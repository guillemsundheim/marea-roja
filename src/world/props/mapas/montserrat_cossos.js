// Cuerpos del monasterio de Montserrat (tools/blender/props_montserrat_monestir.py): nombres, sitio, alcances y cajas de choque.
// TODOS comparten origen: centro de la fachada exterior a ras de plaza, punto (-58, 129, -92) del mapa, sin giro: el +X del
// modelo es el +X del juego (hacia dentro de la iglesia) y el +Z, el +Z (hacia la carretera y el valle). La carretera queda en y = -9.
//   for (const n of MODELS) { field.add(n, ORIGEN.x, ORIGEN.y, ORIGEN.z, { cell: n }); k.cajas(COLLIDERS[n], ORIGEN.x, ORIGEN.y, ORIGEN.z, 0, n); }
// Los cinco arcos de la fachada estan abiertos: se entra en coche (4 m libres) por el zaguan hasta el atrio y se sale por otro arco.
// Las galerias dan al patio y tambien al zaguan (3.7 m libres), asi que no hay callejones sin salida.
export const ORIGEN = { x: -58, y: 129, z: -92 };
export const MODELS = ['mt_facana', 'mt_torre', 'mt_ala', 'mt_atri', 'mt_basilica', 'mt_escolania'];
/** Para RANGE (instancer.js): [cambio a LOD1, corte, corte de sombra]. */
export const RANGOS = { mt_facana: [120, 3000, 260], mt_torre: [130, 3000, 260], mt_ala: [120, 3000, 260], mt_atri: [80, 3000, 200], mt_basilica: [120, 3000, 260], mt_escolania: [120, 3000, 260] };
/** Jardin del abside y de la Escolania: bancal con muro de mamposteria que YA va dibujado en mt_escolania (coordenadas del mapa).
 *  Lo que se plante encima va a la cota y; delante del muro (z > z1) sigue el suelo de la carretera. */
export const JARDI = { x0: 63, x1: 142, z0: -104, z1: -78, y: 124.4 };

const B = -9.6, G = 0.5; // base de los muros que bajan a la carretera y medio grueso
/** Muro recto paralelo a un eje, en trozos de 8 m como mucho: la IA toma cada caja por un circulo. (x0, z0)-(x1, z1) es el eje del muro. */
function mur(x0, z0, x1, z1, y0, y1, g = G) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 8 - 1e-6)), ux = (x1 - x0) / n, uz = (z1 - z0) / n, d = Math.abs(ux) > Math.abs(uz), out = [];
  for (let i = 0; i < n; i++) out.push({ c: [x0 + ux * (i + 0.5), (y0 + y1) / 2, z0 + uz * (i + 0.5)], h: d ? [Math.abs(ux) / 2, (y1 - y0) / 2, g] : [g, (y1 - y0) / 2, Math.abs(uz) / 2] });
  return out;
}
/** Contorno rectangular por dentro de sus caras. lados: 'xXzZ' */
function caja(x0, x1, z0, z1, y0, y1, lados = 'xXzZ', g = G) {
  const o = []; if (lados.includes('x')) o.push(...mur(x0 + g, z0, x0 + g, z1, y0, y1, g)); if (lados.includes('X')) o.push(...mur(x1 - g, z0, x1 - g, z1, y0, y1, g));
  if (lados.includes('z')) o.push(...mur(x0, z0 + g, x1, z0 + g, y0, y1, g)); if (lados.includes('Z')) o.push(...mur(x0, z1 - g, x1, z1 - g, y0, y1, g)); return o;
}
/** Ejes (en z) de los cinco arcos y su ancho libre; ejes de los cinco del zaguan al patio y a las galerias. */
export const PORTES = [-12.9, -7.1, 0, 7.1, 12.9], PAS = 4, DINS = [-13.05, -7.1, 0, 7.1, 13.05];
/** Pilares de una arcada: del borde a al b, menos los pasos de medio ancho w (numero o uno por paso). eje 'z': muro en x = p; eje 'x': muro en z = p.
 *  Suben hasta arriba: encima del paso no hay caja, porque zombis e IA miran las cajas en planta y lo darian por tapado. */
function pilars(eje, p, g, y1, passos, w, a, b) {
  const o = [], e = [a, ...passos.flatMap((q, i) => [q - (w[i] ?? w), q + (w[i] ?? w)]), b];
  for (let i = 0; i < e.length; i += 2) if (e[i + 1] - e[i] > 0.1) o.push(...(eje === 'z' ? mur(p, e[i], p, e[i + 1], -1, y1, g) : mur(e[i], p, e[i + 1], p, -1, y1, g)));
  return o;
}
const TRAMS = Array.from({ length: 6 }, (_, i) => 21 + (32 / 6) * (i + 0.5)); // ejes de los arcos de las galerias
const ABS = [-0.92, 0, 0.92].map((a) => ({ c: [118.6 + 3.8 * Math.cos(a), 3.6, 0.6 + 3.8 * Math.sin(a)], h: [3.8, 13.2, 3.1], ry: -a })); // rotonda del abside

export const COLLIDERS = {
  mt_facana: [
    ...pilars('z', 0.7, 0.7, 25.5, PORTES, PAS / 2, -20.9, 16),                     // pilares entre arcos, con el torreon del norte
    ...mur(1.4, -15.4, 21, -15.4, -1, 25), ...mur(13, 16.4, 21, 16.4, -1, 25, 0.4), // costados del zaguan
    ...[6.2, 11.2, 16.2].flatMap((x) => [-10, 10].map((z) => ({ c: [x, 2.7, z], h: [0.45, 3.7, 0.45] }))),
    ...mur(1.7, -46, 1.7, -20.9, -1, 18), ...mur(2.2, -45.5, 15, -45.5, -1, 18),    // ala de detras del claustro
  ],
  mt_torre: caja(-2, 13, 16, 30, B, 43),
  mt_ala: caja(13, 53, 15, 29, B, 24, 'XZ'),
  mt_atri: [
    ...pilars('z', 20.45, 0.55, 23, DINS, [1.85, 2, 2, 2, 1.85], -15, 16),
    ...[-10.55, 10.55].flatMap((z) => pilars('x', z, 0.55, 23, TRAMS, 1.85, 21, 53)),
    ...mur(21, -15.4, 53, -15.4, -1, 20, 0.4), ...mur(21, 15.4, 53, 15.4, -1, 23, 0.4), // fondo de las galerias
    ...mur(52.9, -10, 52.9, 10, -1, 34, 1), ...mur(53.5, -15, 53.5, -10, -1, 23), ...mur(53.5, 10, 53.5, 15, -1, 23),
  ],
  mt_basilica: [...caja(53, 118, -15, 16.35, B, 22.6, 'XZ'), ...ABS],
  mt_escolania: [
    ...mur(120, -12.5, 187, -12.5, B, 17), ...mur(187, -11.5, 200, -11.5, B, 24.5), ...mur(199.5, -40, 199.5, -12, B, 24.5),
    ...Array.from({ length: 10 }, (_, i) => ({ c: [122.1 + 8.2 * i, (B - 4.6) / 2, 1], h: [4.1, (-4.6 - B) / 2, 13] })), // bancal macizo: quien caiga encima no queda en un foso
  ],
};
