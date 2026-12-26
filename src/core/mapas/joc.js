// Reglas de juego propias de cada mapa (fisica, tiempos, garaje y postales del menu). Datos; los leen vehicle/ y game/.
import { MAPA } from '../mapa.js';
export const JOC = {
  sitges: {
    /** m de caida bajo la ultima calzada pisada que hacen volver al coche solo; Infinity = no se usa. */
    caida: Infinity,
    /** Zonas donde bajar campo a traves de un tramo al siguiente es atajo y no caida. */
    atajos: [],
    /** Factor de los tiempos (inicio, control y vuelta) respecto a Sitges. */
    tiempo: 1,
    /** Sitio del coche en el garaje: { x, z, giro, alza } (alza: radianes que la camara mira por encima del coche); null = se busca un hueco del paseo. */
    garaje: null,
    /** Planos del menu; null = los de siempre (camera.js). */
    postales: null,
    /** Sitios [x, z] fuera de la calzada donde siempre hay un bidon (atajos). */
    bidones: [],
  },
  montserrat: {
    caida: 12, atajos: ['herraduras'], tiempo: 1.3,
    bidones: [[589, -36], [661, 80], [-142, -80]], // atajo de Santa Cecilia, cortafuegos y placa (se sube por la rampa y se baja por la escalinata)
    garaje: { x: -178, z: -78, giro: -2.0, alza: 0.08 }, // en la placa: la fachada y la torre detras, y el mar de nubes al girar
    postales: [
      // el menu tapa la mitad izquierda: el motivo va siempre a la derecha del centro
      { ojo: [-268, 133, -21], mira: [-97, 145, -122], va: [16, 1, -2], fov: 46 }, // la recta y el monasterio al pie de las agujas
      { ojo: [170, 72, 215], mira: [35, 90, 149], va: [-14, 4, 4], fov: 46 }, // el viaducto sobre las nubes, el aereo y el monasterio
      { ojo: [720, 150, 200], mira: [560, 150, 20], va: [-10, 8, -8], fov: 49 }, // Santa Cecilia entre herraduras y el Cavall Bernat
      { ojo: [-186, 136, -70], mira: [-90, 142, -128], va: [9, -1, -3], fov: 46 }, // la placa, la fachada y la torre
      { ojo: [478, 147, -246], mira: [565, 158, -294], va: [16, 0.5, -3], fov: 51 }, // el arco de roca
      { ojo: [-150, 86, 175], mira: [-294, 96, 134], va: [-14, 2, -4], fov: 46 }, // Santa Cova
      { ojo: [-215, 98, 196], mira: [-420, 86, 190], va: [-12, 5, 0], fov: 47 }, // la boca del tunel, el tajo y el mar de nubes
      { ojo: [400, 112, 220], mira: [250, 90, 220], va: [-16, 3, 3], fov: 49 }, // la cornisa y el monasterio sobre el mar de nubes
    ],
  },
}[MAPA];
