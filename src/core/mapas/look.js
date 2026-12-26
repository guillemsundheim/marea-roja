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
}[MAPA];
/** Albedo del polvo de cada superficie donde no es el de la playa (fx/ground.js): conglomerado, gris rosado y ocre, sin arena. */
export const POLVO_MAPA = {
  sitges: {},
  montserrat: { asphalt: [0.45, 0.42, 0.39], paving: [0.55, 0.50, 0.45], sand: [0.53, 0.46, 0.39], wetSand: [0.36, 0.31, 0.26], grass: [0.33, 0.30, 0.20], dirt: [0.49, 0.41, 0.33], rock: [0.56, 0.49, 0.43] },
}[MAPA];
