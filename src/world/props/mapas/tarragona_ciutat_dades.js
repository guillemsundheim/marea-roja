// Datos de la ciudad de Tarragona, sin three: colores, barrios y suelo urbano. Los pueden leer el terreno y el mapa.
export const PLACA = ['#ead2a4', '#d9a75f', '#f0e0bf', '#cf9870', '#e6c27c', '#b96c62', '#d8b27c', '#c9835c', '#f2e4c8', '#e3ae8a', '#d3d2b4', '#e9cf95']; // plaza de la Font: revocos vivos y cremas
export const ALTA = ['#e2bd84', '#d8a868', '#e9cfa0', '#cf9a63', '#ecd9b4', '#d9b48a', '#c98f5e', '#e6c79a', '#efe0bf', '#c97f5a', '#e3b99a', '#cdb98c', '#f0e6d2', '#b98a5c', '#e8d2a8', '#d4a07a']; // Part Alta
export const EIXAMPLE = ['#ead9b6', '#e4c998', '#f0e6cf', '#d9b98a', '#e8d5bd', '#cfa27c', '#efe3c4', '#d8c4a0', '#e0b594', '#c9b79a'];
export const MODERNS = ['#b5674a', '#c98a5e', '#e8e0d0', '#d9c8ab', '#a85f48', '#efe9dc', '#cdb9a0', '#bfa88c'];
/** Marco de las calles: la V corre como la Rambla Nova y la U como el eje de la Catedral. */
export const U = [0.866, -0.5], V = [0.5, 0.866];
export const mon = (a, b) => [a * U[0] + b * V[0], a * U[1] + b * V[1]], pla = (x, z) => [x * U[0] + z * U[1], x * V[0] + z * V[1]];
/** Rambla Nova: eje en a = -170, desde el Balco (b = -66) hacia el noroeste; semiancho entre fachadas. */
export const RAMBLA = { a: -170, half: 21.5, b0: -96, b1: -900 };
/** Suelo de ciudad: contorno de los barrios en el mundo [x, z], sin la calzada, que cruza el Eixample por la plaza. Entre las casas el suelo se lee como calle, sin matas. */
export const ILLES = {
  alta: [[-22, -110], [150, -110], [385, -110], [505, -230], [505, -655], [-22, -655]].map(([a, b]) => mon(a, b)),
  eixample: [[172, -166], [172, -1000], [-720, -1000], [-760, -158], [-240, -158], [-104, -158], [-60, -166]].map(([a, b]) => mon(a, b)),
};
const dins = (q, x, z) => { let s = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i][1] > z !== q[j][1] > z && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) s = !s; return s; };
/** Barrio al que pertenece un punto ('alta', 'eixample') o null. */
export const barri = (x, z) => (dins(ILLES.alta, x, z) ? 'alta' : dins(ILLES.eixample, x, z) ? 'eixample' : null);
/** 1 en las calles y patios entre casas; 0 cerca de la calzada, que lleva su propio borde. p: proyeccion sobre la calzada. */
export const urba = (x, z, p) => (barri(x, z) && !(p && p.dist < p.hw + 16) ? 1 : 0);
/** Medianeras pintadas. x, z: centro de la pared en el mundo (se pinta la mas cercana, a menos de 4 m); r: recorte [x, y, ancho, alto] de tarragona_murals.webp, que dibuja dev/tarragona_murals.html; w: metros de ancho (sin w, la pared entera); dalt: metros desde la cornisa. */
export const MURAL_PX = [2048, 1536];
export const MURALS = [
  { nom: 'balcons', x: 350.2, z: -15.4, r: [0, 0, 920, 1180] },
  { nom: 'dentista', x: 87.1, z: -210.7, r: [0, 1190, 720, 346], w: 9.3, dalt: 0.35 },
  { nom: 'vermut', x: -132.9, z: -566.2, r: [930, 0, 1110, 1180], w: 10.8, dalt: 1.1 },
  { nom: 'eternitat', x: -135.7, z: -583.9, r: [730, 1190, 690, 346], w: 11.4, dalt: 1.6 },
  { nom: 'termes', x: 297.1, z: -289, r: [1430, 1190, 610, 346], w: 8.6, dalt: 0.5 },
];
/** Metros de enlosado de la plaza desde el borde del asfalto, hasta la linea de fachadas. */
export const PLACA_SOL = 22.1;
