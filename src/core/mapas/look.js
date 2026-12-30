// Aire y luz propios de cada mapa: se suman a LOOK (render/atmosphere.js) al cargar.
import { MAPA } from '../mapa.js';
export const LOOK_MAPA = {
  sitges: {},
  // Primera hora en la montana: sol de oro palido, sombra azul fria, cielo limpio de cumulos y aire que separa las filas de agujas
  montserrat: {
    sunAirmass: 5.0,
    base: 70, haze: 0.00062, hazeH: 135, hazeBase: 0.00007, hazeTint: [0.84, 0.97, 1.19],
    cieloSol: [1.16, 1.0, 0.84], cieloContra: [1.10, 0.95, 0.98], cieloCenit: [0.80, 0.96, 1.10], cieloBanda: [1.07, 0.94, 1.03],
    cumulos: 0.60, cirros: 0.62,
    sierras: {
      capas: [[0.030, 1.5, 0.86, 0.05], [0.021, 1.9, 0.74, 0.45]],
      cimas: [[0.150, 0.050, 0.050, 1, 0.76], [-0.030, 0.026, 0.046, 0, 0.80]], // Sant Llorenc del Munt (la Mola, plana) y el Montcau
    },
    ambiente: { gris: 0.16, tono: [1.02, 1.0, 0.98], k: 1.12 },
    suelo: [0.29, 0.27, 0.225], rebote: [0.42, 0.385, 0.32], // rebote: lo que devuelve el suelo al humo y al polvo (fx/shared.js)
    haces: { base: 70, h: 60, k: 1.9 },
    exposicion: 0.50, blancos: [0.965, 1.0, 1.07],
  },
  // Mediodia de febrero: sol blanco, sombra muy azul y toda la luz que devuelve la nieve
  nuria: {
    sunAirmass: 1.8, rayleigh: [4.7e-6, 11.0e-6, 26.9e-6], mie: 3.6e-6, // a 2000 m hay un quinto menos de aire: azul mas hondo y sin halo
    base: 100, haze: 0.00020, hazeH: 260, hazeBase: 0.00004, hazeTint: [0.88, 0.98, 1.12],
    cumulos: 9, cirros: 0.50, nubeSol: [1, 0.99, 0.97], // sin cumulos: unas pocas hebras altas
    cieloSol: [1.06, 1.0, 0.94], cieloContra: [1.0, 0.98, 1.02], cieloCenit: [0.78, 0.95, 1.10], cieloBanda: [1.0, 0.97, 1.03],
    ambiente: { gris: 0.62, tono: [1, 1, 1], k: 2.1 },
    suelo: [0.70, 0.735, 0.79], rebote: [0.70, 0.735, 0.79],
    haces: { base: 100, h: 40, k: 1.2 },
    fum: [[152, 403, -528], [272, 638, -1072], [1024, 430, -496], [880, 489, 560], [-624, 418, 96], [-912, 470, 688]], // crestas que humean nieve con el viento de arriba
    exposicion: 0.52, blancos: [0.980, 1, 1.045], altes: [0.996, 1, 1.004], expo: { clave: 0.70, gamma: 0.5, min: 0.6, max: 2.2 },
    grada: { gamma: 1.55, guany: 1.17, genoll: 0.90, sostre: 1.05, ombra: [-0.010, -0.003, 0.016], cian: 0.55, calid: [1.035, 1.0, 0.945], sat: 1.21, local: 0.26 }, // render/post.js: GRADA
  },
  // Santa Tecla a mediodia: sol alto sobre el mar, cielo limpio, cumulos tierra adentro y mucho rebote calido de la piedra. ombra: tinte de los neutros oscuros en la gradacion (render/post.js); aqui, pizarra y no azul marino
  tarragona: {
    sunAirmass: 1.6, rayleigh: [5.3e-6, 12.4e-6, 30.8e-6], mie: 5.5e-6, haze: 0.00028, hazeH: 120, hazeBase: 0.00005, hazeTint: [0.88, 0.99, 1.12],
    cieloSol: [0.90, 0.99, 1.22], cieloContra: [0.86, 0.99, 1.24], cieloCenit: [0.72, 0.95, 1.10], cieloBanda: [0.98, 0.99, 1.04],
    cumulos: 0.53, cirros: 0.35, nubeSol: [1.05, 0.98, 0.90],
    ambiente: { gris: 0.75, tono: [1.06, 1, 0.93], k: 1.30 }, ombra: [0.004, 0, -0.004], suelo: [0.44, 0.365, 0.27], haces: { base: 0, h: 30, k: 1 },
    exposicion: 0.50, blancos: [0.99, 1, 1.02],
  },
}[MAPA];
/** Albedo del polvo de cada superficie donde no es el de la playa (fx/ground.js): conglomerado, gris rosado y ocre, sin arena. */
export const POLVO_MAPA = {
  sitges: {},
  montserrat: { asphalt: [0.45, 0.42, 0.39], paving: [0.55, 0.50, 0.45], sand: [0.53, 0.46, 0.39], wetSand: [0.36, 0.31, 0.26], grass: [0.33, 0.30, 0.20], dirt: [0.49, 0.41, 0.33], rock: [0.56, 0.49, 0.43] },
  tarragona: { asphalt: [0.46, 0.43, 0.39], paving: [0.62, 0.55, 0.45], sand: [0.74, 0.64, 0.49], wetSand: [0.46, 0.39, 0.30], grass: [0.42, 0.38, 0.24], dirt: [0.72, 0.60, 0.43], rock: [0.66, 0.57, 0.44] },
  nuria: { asphalt: [0.42, 0.43, 0.45], paving: [0.62, 0.64, 0.68], sand: [0.80, 0.83, 0.88], grass: [0.78, 0.82, 0.88], dirt: [0.62, 0.62, 0.64], rock: [0.52, 0.52, 0.53], snow: [0.82, 0.86, 0.92], packed: [0.78, 0.82, 0.88], ice: [0.74, 0.82, 0.90] },
}[MAPA];
