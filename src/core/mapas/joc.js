// Reglas de juego propias de cada mapa (fisica, tiempos, garaje y postales del menu). Datos; los leen vehicle/ y game/.
import { MAPA } from '../mapa.js';
export const JOC = {
  sitges: {
    /** m de caida bajo la ultima calzada pisada que hacen volver al coche solo; Infinity = no se usa. */
    caida: Infinity,
    /** m de calzada que puede saltarse la proyeccion en un atajo sin que cuente como caida. */
    corte: 260,
    /** Zonas donde bajar campo a traves de un tramo al siguiente es atajo y no caida. */
    atajos: [],
    /** Recintos [x0, x1, z0, z1] mas bajos que la calzada por los que se puede pasear sin que venga la grua (ademas de track.ferm). */
    parque: [],
    /** Pasillos al pie de un muro largo, sin caida que delate al que juega: { trams: [s0, s1] de la carretera que les pasa por encima, y: m que quedan por debajo de ella,
     *  t: s que se le dejan perder antes de la grua, v: m/s a los que se considera que se esta marchando }. null = no hay. */
    sota: null,
    /** Mapas con muchedumbres: { cop: muertos de un mismo golpe que cobran entero y encadenan (los demas, el precio pelado), combo: eslabones a partir de los que el premio del combo
     *  deja de crecer al cuadrado }. null = sin tope. */
    tope: null,
    /** m que se estiran esas zonas por cada punta. */
    margen: 0,
    /** Rutas de los rivales por la playa: { reserva: ultimos huecos del murete que no se planean de salida y quedan para el que se pasa del suyo; vira: m que se
     *  retrasa el giro de vuelta, para no rozar la punta del murete }. null = como en Sitges, donde siempre hay mas huecos por delante. */
    platja: null,
    /** Los rivales toman a veces los atajos de LLOC.dreceres (vehicle/ai/dreceres.js). */
    atajosIA: false,
    /** Factor de los tiempos (inicio, control y vuelta) respecto a Sitges. */
    tiempo: 1,
    /** Sitio del coche en el garaje: { x, z, giro, alza, falda } (alza: radianes que la camara mira por encima del coche; falda: el coche se tumba con el terreno); null = se busca un hueco del paseo. */
    garaje: null,
    /** Planos del menu; null = los de siempre (camera.js). */
    postales: null,
    /** Sitios [x, z] fuera de la calzada donde siempre hay un bidon (atajos). */
    bidones: [],
  },
  montserrat: {
    caida: 12, atajos: ['herraduras'], margen: 0, tiempo: 1.3,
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
  nuria: {
    caida: 9, corte: 900, atajos: ['curtEina', 'curtFuni', 'curtLlac'], margen: 30, atajosIA: true, tiempo: 1.45,
    bidones: [[290, -92], [110, 490], [-206, 231], [-176, 205], [-146, 176]], // uno en cada atajo de nieve y tres en el hielo, que por el lago no se gana tiempo
    garaje: { x: 16, z: 106, giro: -0.75, alza: 0.08, falda: true }, // en el prado, delante de las gradas: detras, la fachada entera y, al girar, la estacion y el tren
    postales: [
      // el menu tapa la mitad izquierda: el motivo va siempre a la derecha del centro
      { ojo: [-330, 135, 250], mira: [-172, 111, 88], va: [8, 3, -12], fov: 50 }, // el balcon: la carretera, el lago helado y el santuario al pie de la montana
      { ojo: [52, 112.5, 118], mira: [66, 113, 50], va: [5, 0.4, -4], fov: 52, pas: 0 }, // el cremallera cruzando la calzada al salir de la estacion
      { ojo: [452, 158, 58], mira: [514, 164, 78], va: [6, 1, 3], fov: 54 }, // la pista de esqui que cruza la carretera
      { ojo: [-222, 113, 470], mira: [-251, 106, 533], va: [-5, 3, 4], fov: 52 }, // el puente sobre la garganta
      { ojo: [88, 112.8, 92], mira: [118, 121, 50], va: [5, 0.5, -3], fov: 54 }, // el telecabina por encima de la calzada
      { ojo: [360, 177.6, 402], mira: [385, 174.5, 344], va: [6, -1, -9], fov: 54 }, // la travesia entre muros de nieve
      { ojo: [-66, 104, 197], mira: [-40, 113, -14], va: [6, 0.6, -2], fov: 47 }, // el santuario desde el hielo
      { ojo: [262, 139, 70], mira: [322, 149, 146], va: [6, 1.5, 6], fov: 50 }, // el telesilla
    ],
  },
  tarragona: {
    caida: 9, corte: 900, atajos: ['curtArena', 'curtTallafoc'], margen: 30, platja: { reserva: 1, vira: 3.5 }, atajosIA: true, tiempo: 1.44,
    parque: [[-206, 322, -74, 98]], // los jardines del anfiteatro, dentro de la vuelta que da la calzada
    sota: { trams: [[765, 1245], [1895, 2470]], y: 1.2, t: 7, v: 14 }, // al pie del paseo de Sant Antoni y de la falsa braga
    tope: { cop: 3, combo: 15 }, // cohortes de veintiuno y castells de quince
    bidones: [[-4, 0], [581, -640]], // uno en la arena y otro en el cortafuegos
    garaje: { x: -10, z: 3.2, giro: -0.3, alza: 0.1 }, // en la arena, dentro de la vuelta de los carros (que pasan por detras y no por delante de la camara), con la grada llena al fondo
    postales: [
      // el menu tapa la mitad izquierda: el motivo va siempre a la derecha del centro
      { ojo: [58, 31, 44], mira: [-4, 13, 21], va: [-6, 3, -3], fov: 50 }, // el anfiteatro desde el mar, con la ciudad detras
      { ojo: [508, 38, -708], mira: [566, 49, -766], va: [9, 1, 4], fov: 50 }, // el acueducto y la carretera por debajo
      { ojo: [-100, 49.4, -560], mira: [-24, 55, -617], va: [10, 0.6, -5], fov: 50 }, // la muralla
      { ojo: [-176, 38.6, -470], mira: [-30, 50, -478], va: [7, 1, 3], fov: 50 }, // la placa de la Font
      { ojo: [-96, 38.4, -108], mira: [10, 20, -56], va: [-3, 0.5, -3], fov: 48 }, // desde el Balco: el anfiteatro y el mar
      { ojo: [-128, 8.4, 121], mira: [40, 11, 96], va: [12, 0.6, 1], fov: 48 }, // la playa del Miracle
      { ojo: [82, 64, -420], mira: [129, 69, -461], va: [6, -1, -4], fov: 50 }, // la Catedral
      { ojo: [-252, 25, 74], mira: [-164, 13, -4], va: [7, 3, 6], fov: 50 }, // el puente sobre la via
    ],
  },
}[MAPA];
