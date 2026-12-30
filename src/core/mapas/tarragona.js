// Tarragona: paseo de la playa del Miracle, paso bajo la via, Via Augusta sobre el anfiteatro, Passeig de Sant Antoni al pie de la muralla,
// barranco del Pont del Diable, Passeig Arqueologic, placa de la Font (la arena del circo), boveda del circo y bajada del Balco hasta el
// viaducto. Definicion de mapa para core/track.js (ver docs/CONTRATO.md, "Mapas"). JS puro.
// Ejes: origen en el centro de la arena del anfiteatro; +X a lo largo de la costa (rumbo 62), +Z hacia el mar (rumbo 152). Planta real a escala
// 1:1; los desniveles van al 70 % (tarragona_relleu.js). El acueducto esta traido desde sus 3,7 km. El mar, a y = 0.
import { fbm, clamp, lerp, smoothstep } from '../noise.js';
import { costa } from '../costa.js';
import { abre } from './relleu.js';
import RELLEU from './tarragona_relleu.js';
import { urba } from '../../world/props/mapas/tarragona_ciutat_dades.js'; // solo datos, sin three

/** x, y, z, semiancho de calzada */
const CP = [
  [100, 4.1, 94, 8], [172, 4, 94, 8], [244, 4, 94, 8], [296, 4, 78, 7.5], [327, 7.5, 36, 7.2], [328, 11.5, -18, 7], [299, 14.9, -60, 7], [250, 18.3, -77, 7], [178, 23.4, -78, 7],
  [106, 27.7, -80, 7], [50, 29.7, -83, 7], [24, 30.6, -104, 7], [14, 31.5, -137, 7], [25, 32.3, -169, 7], [52, 33.1, -189, 7], [107, 34.6, -192, 7], [179, 37.1, -201, 7], [243, 39.7, -234, 7],
  [305, 42.4, -271, 7], [367, 45.2, -308, 7], [424, 48.1, -343, 7], [450, 50.4, -384, 7], [457, 51.2, -442, 7], [493, 51.4, -492, 7], [554, 50.2, -529, 7], [615, 45.4, -566, 7], [651, 39.9, -608, 7],
  [655, 35.2, -662, 7], [633, 32, -717, 7], [592, 30.4, -746, 7], [530, 30.6, -747, 7], [458, 34.9, -744, 7], [392, 39.9, -716, 7], [339, 45.6, -668, 7], [277, 51.6, -633, 6.7], [205, 54, -625, 6.5],
  [133, 54.4, -619, 6.5], [61, 52.5, -612, 6.5], [-10, 49.5, -597, 6.5], [-74, 45.1, -564, 6.5], [-137, 40.6, -531, 6.8], [-167, 38, -500, 7], [-173, 36.3, -459, 7.6], [-148, 34.7, -406, 8], [-114, 33.6, -342, 8],
  [-80, 32.4, -278, 7.6], [-58, 31, -210, 6.5], [-67, 29.4, -139, 6.9], [-102, 26.5, -77, 7], [-159, 21.6, -33, 7], [-202, 17.2, 3, 7], [-213, 14.4, 37, 7], [-201, 11.8, 71, 7.1], [-172, 8.7, 91, 7.5],
  [-117, 5.0, 94, 8], [-45, 4.5, 94, 8], [28, 4.2, 94, 8],
];

/** Orilla (cota 0) cada 16 m de x: la real, con la playa del Miracle ensanchada 14 m delante del paseo. */
const COSTA = { x0: -960, pas: 16, z: [
  262, 262, 262, 262, 262, 262, 262, 262, 262, 262, 262, 262, 261, 259.5, 257, 253.6, 249.5, 244.3, 238, 230.6, 222.3, 214, 206.6, 200.3, 194.7, 189.6, 184.8, 180.2, 175.8, 171.6, 167.4, 163.5,
  159.9, 156.7, 153.8, 151.2, 148.7, 146.5, 144.6, 142.7, 141, 139.4, 138, 137.2, 137.4, 138, 139, 140, 140.6, 141, 141, 140.4, 139.6, 139.2, 139.7, 140.9, 142.7, 145, 147.5, 149.8, 151.7, 153.4, 155.1, 157.2,
  159.4, 161.4, 163, 164.6, 166.4, 168.4, 170.6, 172.8, 175, 177.7, 180.8, 184.6, 189.2, 193.9, 198.7, 203.7, 209.1, 215.1, 222.1, 230.1, 240, 252.6, 268.7, 288.2, 310.2, 333.5, 356.7, 379.3, 400.9, 421, 438.5, 452.2,
  461.6, 467.4, 470.7, 472.5, 473, 472.9, 472.8, 473.2, 474.3, 475.7, 477.3, 478.6, 479.5, 479.9, 480, 480, 480, 480, 480, 480, 480, 480, 480, 480, 480, 480, 480, 480, 480, 480, 480, 480] };

/** Anfiteatro: arena eliptica (semiejes a lo largo de X y de Z), podio y gradas de `fila` m de huella y `alt` de contrahuella. */
const ARENA = { x: 0, z: 0, a: 31, b: 19.5, y: 9.6, podi: 2.2, repla: 1.2, fila: 1, alt: 0.5 };
/** Solares llanos: centro, eje largo (unitario), semilargo, semiancho, cota y metros de enlace con el terreno. */
const solar = (x, z, ux, uz, L, W, y, t) => ({ x, z, ux, uz, L, W, y, t });
const SOLARS = {
  CATEDRAL: solar(184, -465, 0.866, -0.5, 62, 34, 52, 16),        // la fachada, en el extremo -L: mira a la placa de la Font
  CAPCALERA: solar(-13, -203, 0.4695, 0.8829, 25, 22, 32.5, 6),   // cabecera del circo, a la vista desde la curva del Pretori
  PRETORI: solar(40, -224, 0.4695, 0.8829, 14, 12, 34.4, 4),
  HOTEL: solar(-126, -98, -0.656, 0.755, 40, 17, 35.2, 6),        // hotel en media luna, sobre el muro de la bajada
  AJUNTAMENT: solar(-199, -481, -0.1, 0.995, 23, 11, 37.2, 6),    // cierra la vista al entrar en la placa de la Font
  FORTI: solar(535, 210, 0.26, 0.966, 36, 22, 21, 14),            // Forti de Sant Jordi, en la punta del Miracle
  ESTACIO: solar(-575, 77, 0.97, -0.24, 42, 9, 5.6, 8),
};

/** Cabecera del circo, entre la boveda y el Pretori, en arco de centro (x, z) y eje n: R, cara de la fachada; r, la del podio; la arena, a y, desde v0 m delante del centro y hasta
 *  w1 m hacia levante; peu, cota al pie de la fachada; porta: semiancho de la Porta Triumphalis, en el eje. En la boveda, a d m de la boca de abajo: arcs [d0, d1], pared de
 *  levante calada (la cubierta acaba a `cant` m del eje de la calzada); forats, derrumbes [d, semilargo, semiancho]. A poniente de w = tall las gradas faltan: arena hasta rt. */
const CIRC = { x: -29.2, z: -262.6, nx: 0.284, nz: 0.9588, R: 77, r: 60, y: 31.2, peu: 32.4, v0: 16, w1: 28, tall: -27, rt: 73.6, porta: 2.7, cant: 9.6, arcs: [9.4, 43.8], forats: [[27, 4.6, 4.3], [53, 2.3, 2.4]] };

/** Via: eje [x, z, y de la cabeza del carril], de poniente a levante. Pasa bajo el viaducto y, sobre dos puentes, por encima del atajo de la arena y de la calzada. */
const VIA = [[-760, 112, 5.6], [-660, 104, 5.6], [-558, 92, 5.6], [-400, 73, 6], [-300, 62, 6.3], [-252, 58, 6.4], [-184, 54, 6.6], [-98, 52, 8.6], [-30, 52, 9.9], [33, 52, 10.4], [117, 59, 10.8], [206, 63, 11], [311, 77, 11.2], [360, 80, 11.3], [405, 82, 11.4], [470, 86, 11.6]];
/** Arco romano en el cesped de la esquina nordeste: centro, eje (unitario) y radio que se deja libre. Lo levanta la obra. */
const ARC = { x: 485, z: -511, ux: 0.932, uz: 0.362, r: 9 };
/** Escalinata de la Catedral (tg_escales): m delante del centro del solar donde empieza y acaba, semiancho con los pretiles, lo que baja y la pendiente. */
const GRAONS = { d0: 62, d1: 88, w: 10.3, baixa: 3.95, k: 0.15 };
/** Boca del tunel por donde se va el tren. */
const BOCA_TREN = [398, 81.5];
/** Terraplen: cota de la corona bajo el carril y semiancho. muro: tramo de x con muro de arcos hacia la playa, a `lat` m del eje. */
const BALAST = { cim: -0.3, half: 3.3, mur: { x0: -128, x1: 262, lat: 4.0 } };

/** Atajos: eje [x, z, y] de calzada a calzada (sin y: la del enlace suave) y semiancho. */
const DRECERES = [
  // recto al salir de la boveda del circo: por el hueco de la grada de arriba, la arena, el boquete de la grada del mar y bajo la via
  { id: 'arena', half: 7, salto: 0, recull: [104, 190], terra: 'dirt', P: [[-58, -198], [-57.5, -168], [-52, -128, 27.7], [-42, -88, 23.8], [-29, -50, 22.6], [-23, -38, 22.2], [-10.5, -12, 9.7], [-4, 0, 9.6], [7, 18, 9.4], [19, 35, 6.0], [30, 52, 4.6], [42, 68, 4.5], [58, 82], [86, 91.5]] },
  // cortafuegos: del llano al barranco, por debajo del acueducto
  { id: 'tallafoc', half: 5, salto: 0.6, terra: 'dirt', P: [[546, -525], [561, -558, 47.6], [573, -598, 43.6], [581, -640, 39], [582, -672, 34.8], [574, -700, 31.8], [556, -714, 30.8], [534, -724], [505, -740]] },
];

/** Pont del Diable: eje en x, de z0 a z1; y, cota del canal. Pilas cada `pas` m contadas desde z (el centro de la calzada); los vanos dobles, donde falta la pila de abajo,
 *  son el de la calzada (0) y el del cortafuegos (4). baix, dalt: primera y ultima pila de cada orden de arcos: 11 huecos abajo, como en el de verdad. */
const PONT = { x: 560, z: -748.3, pas: 9.2, y: 57, gruix: 2.9, dobles: [0, 4], baix: [-6, 7], dalt: [-12, 12], z0: -616, z1: -880 };
/** Cerros en los que se apoya: lomo de a a b [x, z, cota], semiancho redondeado en cada punta, talud y cuanto se le nota el ruido. Se funden entre si. */
const TURONS = [
  { a: [452, -590, 51], b: [545, -618, 60.5], w: [10, 9], k: 0.42, n: 10 }, { a: [548, -622, 59], b: [554, -678, 45], w: [7, 5], k: 0.55, n: 5 }, // el del sur, con el espolon por donde sale el canal
  { a: [561, -885, 59], b: [604, -975, 76], w: [5, 16], k: 0.28, n: 9 }, { a: [486, -930, 57], b: [590, -930, 66], w: [8, 12], k: 0.36, n: 14 }, { a: [600, -900, 58], b: [690, -960, 60], w: [6, 10], k: 0.34, n: 14 }, // la ladera del norte
  { a: [408, 82, 20.5], b: [470, 88, 26], w: [8, 14], k: 0.55, n: 6 }, { a: [452, 60, 24], b: [530, 128, 25], w: [12, 16], k: 0.36, n: 10 }, // por donde se mete el tren
];

/** Perfil junto a la calzada, por puntos del eje: [x, z, izquierda, derecha]. Cada lado: [m llanos desde el borde de la calzada hasta el muro, salto (+: el suelo
 *  de detras queda mas alto, sobre un muro de contencion; -: pretil y caida), m llanos detras]. Los muros los levanta la obra; aqui solo va el terreno. */
const VORES = [
  [100, 94, [4, 0, 5], [7.4, -1, 0]], [244, 94, [4, 0, 4], [7.4, -1, 0]], [272, 88, [3.6, 0, 5], [5, 0, 3]], [288, 82, [3.4, 6.4, 6], [3.4, 6.4, 6]], [322, 46, [3.4, 6, 6], [3.4, 6, 6]], [328, 14, [3.2, 0, 4], [3.6, 2, 6]],
  [299, -60, [3.2, -1.5, 3], [3.6, 2, 15]], [250, -77, [3.2, -2.5, 3], [3.6, 2.4, 15]], [178, -78, [3.2, -3, 4], [3.6, 0.6, 16]], [106, -80, [3.2, -3.4, 4], [3.6, 0.2, 16]], [58, -82, [3.2, -3.2, 5], [3.6, 0, 8]],
  [24, -104, [3.6, -1, 8], [3.4, 0, 8]], [14, -137, [3.6, 0, 10], [3.4, 0, 8]], [25, -169, [4, 0, 12], [3.4, 0, 6]], [56, -190, [4, 0, 12], [6.6, -1, 3]],
  [90, -192, [3.6, 2, 10], [6.6, -3, 3]], [112, -193, [3.6, 5.4, 16], [6.6, -3.2, 3]], [243, -234, [3.6, 6.4, 16], [6.6, -3.6, 3]], [367, -308, [3.6, 6.4, 16], [6.6, -3.6, 3]], [408, -332, [3.6, 5, 12], [6.6, -3, 3]], [432, -350, [3.4, 0.8, 4], [5, -1.4, 3]],
  [457, -442, [3.4, 0.8, 3], [4.6, -1, 2]], [540, -522, [3.4, 0, 3], [4.6, 0, 2]], [600, -557, [2.6, 0, 0], [2.6, 0, 0]], [339, -668, [2.6, 0, 0], [2.6, 0, 0]], [300, -644, [3, 0, 4], [3, 0, 0]],
  [262, -631, [4.2, 0.4, 8], [4.4, -3.5, 1]], [205, -625, [4.2, 0.4, 8], [4.4, -5, 1]], [61, -612, [4.2, 0.4, 8], [4.4, -5.4, 1]], [-20, -593, [4.2, 0.4, 8], [4.4, -4.5, 1]], [-74, -564, [4.2, 0.2, 8], [4.4, -2, 2]], [-120, -540, [5.2, 0, 12], [5.2, 0, 10]],
  [-167, -500, [5.6, 0, 17], [5.6, 0, 26]], [-148, -406, [5.6, 0, 17], [5.6, 0, 17]], [-90, -296, [5.6, 0, 17], [5.6, 0, 17]], [-58, -196, [3.8, 0, 6], [3.2, 1.5, 12]], [-60, -160, [3.8, -0.6, 2], [3.2, 3.5, 14]],
  [-72, -128, [3.8, -1, 2], [3.2, 5.8, 20]], [-102, -77, [3.8, -1.6, 2], [3.2, 8.6, 34]], [-159, -33, [3.8, -2.4, 2], [3.2, 11.4, 30]], [-186, -12, [3.8, -2.4, 2], [3.2, 13, 26]], [-199, 0, [3.2, 0, 2], [3.2, 13.4, 14]], [-208, 16, [3, 0, 0], [3, 0, 0]],
  [-172, 91, [3, 0, 0], [3, 0, 0]], [-140, 94, [4, 0, 5], [7.4, -1, 0]],
];

export default {
  id: 'tarragona', mar: { mapa: { z0: 60 }, cinta: [-640, 656], escuma: { x0: -420, z0: 90 }, roques: [[-246, -140], [400, 620]],
    vida: { rang: [-560, 380], volta: [-620, 900], velers: [[-260, 420, 1.3], [40, 260, -1.2], [300, 520, 1.8], [560, 340, -2.0], [820, 620, -1.1], [-120, 760, 1.5]], boies: { n: 26, x0: -190, pas: 21, D: 82 }, balises: [], barques: [], patins: [[60, 48, 2.2], [150, 55, 1.0], [-40, 50, -0.7]], carguer: [-1500, 3000], fondejats: [[-760, 1500, -0.5, 1], [250, 2050, -0.42, 0], [1250, 1650, -0.55, 1], [-1900, 2300, -0.46, 0]], gavines: [[-190, 120, 12], [-190, -20, 46], [0, 0, 36], [120, 135, 10], [300, 150, 12], [440, 330, 26]] } }, CP,
  /** Direccion hacia el sol: mediodia de Santa Tecla (23 de septiembre), sobre el mar. */
  sol: [0.12, 0.68, 0.73],
  horneado: { FILE: 'tarragona.bin', LIGHT: 'movil/tarragona.bin', caixa: { x: 900, z0: -960, z1: 560 } }, filas: 660,
  defensa: [[1, 1972, 2049]], fachadas: 'font', rebot: [27, 35, 9, 20], ciutat: true, llosat: [[175, -455, 245, 200], [-440, -470, 330, 440]], gespa: [380, 470], desnivells: true,
  /** Boveda del circo: mas alta que un tunel de carretera, con ventanas y luz de dia en las bocas. talus: caida de la cubierta fuera de los muros. */
  volta: { half: 1.3, spring: 2.2, top: 9.3, roof: 11, llum: 7.6, talus: 12, color: [1, 0.86, 0.66], sol: true },
  capes: { steel: 'roma_carreu', dirt: 'roma_saulo' },
  /** Flechas de la calzada (terrain/decals.js): [s, lat, columna, escala]. */
  decals: [[62, -4, 0, 0.62], [62, 4, 0, 0.62], [48, 0, 3, 2.3], [316, -4, 1, 0.62], [316, 4, 1, 0.62], [560, 3.6, 2, 0.6], [560, -3.6, 2, 0.6], [640, 3.6, 2, 0.6], [640, -3.6, 2, 0.6], [1120, 3.4, 1, 0.55], [1120, -3.4, 1, 0.55], [1835, 3, 0, 0.5], [2215, -3, 0, 0.5], [2215, 3, 0, 0.5], [2484, 3.3, 1, 0.55], [2484, -3.3, 1, 0.55], [3068, 3.2, 1, 0.55], [3068, -3.2, 1, 0.55]],
  /** Cuanto brillo directo del sol devuelve la hoja (props/assets.js): con el sol de mediodia tan blanco, entero deja las copas como nevadas. */
  fulla: 0.18,
  /** Triangulos que no se ven y aqui pesan, con el mar casi siempre lejos y cohortes enteras por el aire. trossos: trozos sueltos de cerca, por tipo y parte del cuerpo, que van solo con sus triangulos;
   *  ombra: desde la segunda cascada, los zombis de cerca dan la sombra de la malla media (zombies/crowd.js); orilla: m desde los que la orilla lleva la malla de lejos (ocean/surface.js). */
  talls: { trossos: 24, ombra: true, orilla: 300 },
  obra: 'tarragona', teules: 0.12, so: 'tarragona', senyera: true, aire: 'mar urbs',
  aceras: [['paseo', 3, 7], ['sota', 2.6, 2.6], ['augusta', 2.6, 3], ['pretori', 3, 2.8], ['antoni', 3, 6], ['cantonada', 2.8, 4], ['muralla', 3.4, 3.6], ['font', 5, 5], ['tunel', 1.3, 1.3], ['baixada', 3.2, 2.6], ['puente', 1.6, 1.6]],
  voreres: {
    paseo: { layer: 'paving', sand: 0.08 }, sota: { layer: 'concrete' }, augusta: { layer: 'concrete', tint: [1.02, 0.99, 0.94] }, pretori: { layer: 'concrete', tint: [1.12, 1.06, 0.95] }, antoni: { layer: 'concrete', tint: [1.12, 1.06, 0.95] }, cantonada: { layer: 'concrete', tint: [0.98, 0.96, 0.92] }, muralla: { layer: 'dirt', tint: [0.90, 0.91, 0.94] }, font: { layer: 'cobble', tint: [1.22, 1.14, 1.0] }, tunel: { layer: 'masonry', tint: [0.8, 0.77, 0.7] }, baixada: { layer: 'concrete', tint: [1.06, 1.02, 0.94] }, puente: { layer: 'concrete', tint: [0.98, 0.95, 0.9] },
  },
  /** Arena de la playa en la calzada, 0..1: poca, y nada en s = 0, donde su dibujo no casa. */
  sorra: (s, T) => { const [a, b] = T.ZONES.paseo, l = T.wrapS(b - a), d = T.wrapS(s - a), q = T.wrapS(s); return d > l ? 0 : 0.5 * smoothstep(0, 30, Math.min(d, l - d)) * smoothstep(1, 14, Math.min(q, T.LENGTH - q)); },
  pasos: [18, 470, 768, 1052, 1290, 2190, 2478, 2604, 2700, 2960, 3330],
  BOUNDS: { minX: -760, maxX: 860, minZ: -900, maxZ: 420 },
  /** Meta: en el paseo, con el anfiteatro detras a la izquierda y el mar a la derecha. */
  start: [130, 94],
  zones: (sNear) => ({
    paseo: [sNear(-143, 94), sNear(250, 93)],            // paseo maritimo: playa a la derecha
    sota: [sNear(250, 93), sNear(328, 20)],              // paso bajo la via
    augusta: [sNear(328, 20), sNear(60, -81.5)],         // Via Augusta: el anfiteatro y el mar, abajo a la izquierda
    pretori: [sNear(60, -81.5), sNear(54, -189.5)],      // horquilla del Pretori
    antoni: [sNear(54, -189.5), sNear(447, -375)],       // Passeig de Sant Antoni: muralla a la izquierda, balcon sobre el mar a la derecha
    cantonada: [sNear(447, -375), sNear(597, -555)],     // esquina nordeste de la muralla
    pineda: [sNear(597, -555), sNear(272, -632)],        // barranco del Pont del Diable
    muralla: [sNear(272, -632), sNear(-122, -539.5)],    // Passeig Arqueologic, entre la muralla romana y la del XVIII
    font: [sNear(-122, -539.5), sNear(-87, -292)],       // portal del Roser y placa de la Font
    tunel: [sNear(-87, -292), sNear(-57.5, -180)],       // boveda del circo
    baixada: [sNear(-57.5, -180), sNear(-206, 12)],      // bajo el hotel y el Balco del Mediterrani
    puente: [sNear(-206, 12), sNear(-143, 94)],          // viaducto sobre la via
    // de boca a boca de cada atajo (joc.js, atajos)
    curtArena: [sNear(-58, -186), sNear(80, 94)], curtTallafoc: [sNear(546, -525), sNear(505, -746)],
  }),
  create,
};

/** E: motor del trazado. Devuelve el terreno propio de este mapa. */
function create(E) {
  const { ZONES, S, N, DS, BOUNDS: B, inRange, inner, project, normalAt, wrapS } = E, mdt = abre(RELLEU), coastZ = costa(COSTA);
  const wrapI = (i) => ((i % N) + N) % N, dist = (p) => Math.abs(p.lat) + Math.max(0, p.dist - Math.abs(p.lat)), gap = (a, b) => { const d = wrapS(a - b); return d > E.LENGTH / 2 ? d - E.LENGTH : d; };
  const seg = (a, b, x, z) => { const u = b[0] - a[0], v = b[1] - a[1], n = u * u + v * v, t = clamp(((x - a[0]) * u + (z - a[1]) * v) / n, 0, 1); return { t, d: Math.hypot(x - a[0] - u * t, z - a[1] - v * t), k: (x - a[0]) * v - (z - a[1]) * u }; };
  const inR = (r, x, z, m = 0) => x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m;
  const caixa = (P) => ({ x0: Math.min(...P.map((q) => q[0])), x1: Math.max(...P.map((q) => q[0])), z0: Math.min(...P.map((q) => q[1])), z1: Math.max(...P.map((q) => q[1])) });
  /** m fuera de un solar (0 dentro). */
  const outR = (r, x, z) => { const u = x - r.x, v = z - r.z; return Math.hypot(Math.max(0, Math.abs(u * r.ux + v * r.uz) - r.L), Math.max(0, Math.abs(v * r.ux - u * r.uz) - r.W)); };
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  /** Polilinea suavizada: un punto cada ~pas m. */
  const suau = (P, pas) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const q = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]], n = Math.max(1, Math.round(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / pas)); for (let j = 0; j < n; j++) o.push(P[0].map((_, k) => cr(q[0][k], q[1][k], q[2][k], q[3][k], j / n))); } o.push(P.at(-1).slice()); return o; };

  // --- via: eje cada 2 m con su cota
  const via = suau(VIA, 2), viaL = [0]; for (let i = 1; i < via.length; i++) viaL.push(viaL[i - 1] + Math.hypot(via[i][0] - via[i - 1][0], via[i][1] - via[i - 1][1]));
  const viaB = caixa(via), iBoca = via.reduce((m, q, i) => (Math.hypot(q[0] - BOCA_TREN[0], q[1] - BOCA_TREN[1]) < Math.hypot(via[m][0] - BOCA_TREN[0], via[m][1] - BOCA_TREN[1]) ? i : m), 0);
  /** Via mas cercana: { d: m al eje, y, l: m desde poniente, side: +1 hacia el mar }; lejos, d = 1e9. */
  const viaDe = (x, z) => { if (!inR(viaB, x, z, 30)) return { d: 1e9, y: 0, l: 0, side: 0 }; let m = 1e9, y = 0, l = 0, side = 0; const i0 = clamp(Math.floor((x - viaB.x0) / 2.05) - 24, 0, via.length - 2), i1 = Math.min(via.length - 1, i0 + 64); for (let i = i0; i < i1; i++) { const q = seg(via[i], via[i + 1], x, z); if (q.d < m) { m = q.d; y = lerp(via[i][2], via[i + 1][2], q.t); l = lerp(viaL[i], viaL[i + 1], q.t); side = -Math.sign(q.k); } } return { d: m, y, l, side }; };
  /** Punto de la via a l metros de su principio: { x, y, z, tx, tz, k }. */
  const viaAt = (l) => { l = clamp(l, 0, viaL.at(-1) - 0.01); let a = 0, b = via.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (viaL[c] <= l) a = c; else b = c; } const n = viaL[a + 1] - viaL[a], t = (l - viaL[a]) / n, p = via[a], q = via[a + 1]; return { x: lerp(p[0], q[0], t), y: lerp(p[2], q[2], t), z: lerp(p[1], q[1], t), tx: (q[0] - p[0]) / n, tz: (q[1] - p[1]) / n, k: (q[2] - p[2]) / n }; };

  // --- atajos (mismo formato que en nuria.js)
  const dreceres = DRECERES.map(({ id, half, salto, terra, recull, P }) => {
    const pts = suau(P.map(([x, z]) => [x, z]), 2), n = pts.length, out = pts.map(([x, z]) => { const p = project(x, z, {}); return { p, a: dist(p) - p.hw }; }); let i0 = 0, i1 = n - 1; while (i0 < n - 1 && out[i0].a < 2.5) i0++; while (i1 > 0 && out[i1].a < 2.5) i1--;
    const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const K = [[L[i0], out[i0].p.y]]; for (const [x, z, y] of P) if (y) { let m = 1e9, k = 0; pts.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < m) { m = d; k = i; } }); K.push([L[k], y]); } K.push([L[i1], out[i1].p.y]);
    pts.forEach((q, i) => { if (i < i0 || i > i1) { q[2] = out[i].p.y; return; } let j = 0; while (j < K.length - 2 && L[i] > K[j + 1][0]) j++; q[2] = lerp(K[j][1], K[j + 1][1], clamp((L[i] - K[j][0]) / (K[j + 1][0] - K[j][0]), 0, 1)); });
    for (let k = 0; k < 5; k++) { const y = pts.map((q) => q[2]); for (let i = i0 + 1; i < i1; i++) pts[i][2] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4; }
    pts.forEach((q, i) => { if (i > i0 && i < i1) q[2] += salto * Math.exp(-((((L[i] - L[i0]) / (L[i1] - L[i0]) - 0.46) / 0.045) ** 2)); });
    const boca = (i) => ({ s: out[i].p.s, side: out[i].p.lat < 0 ? -1 : 1 });
    return { id, half, terra, recull, pts, i0, i1, a: boca(i0), b: boca(i1), box: caixa(pts) };
  });
  /** Atajo mas cercano: { d: m al borde (< 0 dentro), y, q, u: indice con decimales }, o nulo a mas de 16 m. Se abre en las bocas. */
  const drecera = (x, z, marge = 16) => { let best = null; for (const q of dreceres) { if (!inR(q.box, x, z, marge + q.half)) continue; for (let i = 0; i < q.pts.length - 1; i++) { const s = seg(q.pts[i], q.pts[i + 1], x, z); if (s.d > marge + q.half + 3) continue; const u = i + s.t, f = Math.max(0, 1 - Math.min(Math.abs(u - q.i0), Math.abs(u - q.i1)) / 6), d = s.d - q.half - 3 * f; if (d < (best?.d ?? marge)) best = { d, y: lerp(q.pts[i][2], q.pts[i + 1][2], s.t), q, u, k: s.k }; } } return best; };

  // --- anfiteatro
  /** Elipse de la arena: { d: m al borde (negativo dentro), c, s: coseno y seno del parametro del punto mas cercano }. */
  const elip = (x, z) => {
    const { a, b } = ARENA, X = Math.abs(x), Z = Math.abs(z), e = a * a - b * b; let c = Math.SQRT1_2, s = c;
    for (let i = 0; i < 4; i++) { const ex = (e / a) * c ** 3, ez = (-e / b) * s ** 3, rx = a * c - ex, rz = b * s - ez, qx = X - ex, qz = Z - ez, r = Math.hypot(rx, rz), q = Math.hypot(qx, qz) || 1e-6; c = clamp((qx * r / q + ex) / a, 0, 1); s = clamp((qz * r / q + ez) / b, 0, 1); const t = Math.hypot(c, s) || 1; c /= t; s /= t; }
    return { d: Math.hypot(X - a * c, Z - b * s) * ((x / a) ** 2 + (z / b) ** 2 < 1 ? -1 : 1), c: x < 0 ? -c : c, s: z < 0 ? -s : s };
  };
  /** Fosos de la arena [x0, x1, z0, z1], a metros enteros como la malla, que ahi no existe: paredes, fondo y tapa a ras los pone la obra. volat marca la arena para que la malla ligera siga el podio con celdas de 1 m. */
  const FOSSES = [[-26, 8, -1, 1], [0, 2, -17, 1], [0, 2, -1, 9]], FONS = 2.6, enFossa = (x, z) => FOSSES.some(([a, b, c, d]) => x > a - 0.5 && x < b + 0.5 && z > c - 0.5 && z < d + 0.5);
  /** Cuanto se abre el corte del atajo al salir de la arena: embudo de canteria en el podio del mar. */
  const embut = (x, z, d) => (z > 0 ? 4.2 * (1 - smoothstep(-0.5, 6.5, d)) : 0);
  /** Numero de gradas en esa direccion: muchas al monte, menos al mar, con el remate roto. */
  const files = (c, s) => 17.4 - 4.6 * s - 1.8 * c + 1.6 * fbm(c * 3.1 + 7, s * 3.1, 3, 41) * (1 + 0.8 * Math.max(0, s));
  const cim = (n) => ARENA.y + ARENA.podi + n * ARENA.alt;
  /** Fachada exterior a plomo (1) o enlace en talud con la ladera (0). */
  const facana = (c, s) => smoothstep(-0.35, c < 0 ? -0.15 : 0.05, s);
  /** Terreno del anfiteatro: cono liso medio escalon por debajo de las gradas. */
  function cavea(x, z, h) {
    const q = elip(x, z), n = files(q.c, q.s), R = ARENA.repla + n * ARENA.fila; if (q.d < 0) return ARENA.y; if (q.d > R + 16) return h;
    const g = ARENA.y + ARENA.podi - 0.45 + Math.max(0, q.d - ARENA.repla) * ARENA.alt / ARENA.fila, dins = lerp(ARENA.y, g, smoothstep(0.8, 1.5, q.d)), top = cim(n) - 0.35;
    const f = facana(q.c, q.s), e = q.d - R; if (e < -2.6) return dins; const t = Math.min(dins, top); return lerp(e < 0 ? dins : lerp(top, h, smoothstep(1.6, 14, e)), lerp(t, h, smoothstep(-2.6, -1.6, e)), f);
  }

  // --- relieve real, corrido lo justo para que pase por la carretera, sus muros y los solares (como en nuria.js)
  const VM = [0, 1].map(() => [new Float32Array(N), new Float32Array(N), new Float32Array(N)]); // [izquierda, derecha] x [llano, salto, llano de detras]
  {
    const K = VORES.map(([x, z, a, b]) => [project(x, z, {}).i, a, b]).sort((a, b) => a[0] - b[0]), n = K.length;
    for (let j = 0; j < n; j++) { const A = K[j], C = K[(j + 1) % n], l = wrapI(C[0] - A[0]); for (let k = 0; k < l; k++) { const t = smoothstep(0, l, k), i = wrapI(A[0] + k); for (const q of [0, 1]) for (const m of [0, 1, 2]) VM[q][m][i] = lerp(A[1 + q][m], C[1 + q][m], t); } }
  }
  /** Bocas de los atajos: ahi no hay muro, pretil ni quitamiedos. 0 en el hueco, 1 fuera. */
  const obert = new Float32Array(N * 2).fill(1);
  for (const o of dreceres.flatMap((d) => [d.a, d.b].map((b) => ({ ...b, w: 2 * d.half + 9 })))) for (let i = 0; i < N; i++) { const g = Math.abs(gap(i * DS, o.s)) - o.w / 2, k = i + (o.side > 0 ? N : 0); if (g < 7) obert[k] = Math.min(obert[k], smoothstep(0, 7, g)); }
  /** Perfil junto a la calzada en s: { pl: m llanos hasta el muro, H: salto, flat: m llanos detras }. */
  const vora = (s, side) => { const f = wrapS(s) / DS, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f), q = VM[side < 0 ? 0 : 1], o = side < 0 ? 0 : N; return { pl: lerp(q[0][i], q[0][j], t), H: lerp(q[1][i] * obert[i + o], q[1][j] * obert[j + o], t), flat: lerp(q[2][i], q[2][j], t) }; };
  const G = 10, W = Math.ceil((B.maxX - B.minX) / G) + 2, H = Math.ceil((B.maxZ - B.minZ) / G) + 2, field = new Float32Array(W * H), DIF = [];
  const fixa = (x, z, y) => DIF.push(x, z, y - mdt(x, z)), enPont = (s) => inRange(s, ZONES.puente, 4);
  for (let k = 0; k < N; k += 9) {
    const s = k * DS; if (enPont(s)) continue; const inT = inRange(s, ZONES.tunel, 4), tr = { x: S.x[k], z: S.z[k], tx: S.tx[k], tz: S.tz[k] };
    for (const q of [0, 1]) { const o = (q ? 1 : -1) * (S.hw[k] + (inT ? 15 : VM[q][0][k] + 7)); fixa(tr.x - tr.tz * o, tr.z + tr.tx * o, S.y[k] + (inT ? 2.4 : VM[q][1][k])); }
  }
  for (const q of dreceres) q.pts.forEach((p, i) => { if (i % 5 === 0 && i > q.i0 + 6 && i < q.i1 - 6 && elip(p[0], p[1]).d > 22) fixa(...p); });
  for (const r of Object.values(SOLARS)) for (const u of [-1, 0, 1]) for (const v of [-1, 1]) fixa(r.x + u * r.L * r.ux - v * r.W * r.uz, r.z + u * r.L * r.uz + v * r.W * r.ux, r.y);
  const reparteix = (x, z) => { let a = 0, w = 0, m = 1e18; for (let k = 0; k < DIF.length; k += 3) { const u = x - DIF[k], v = z - DIF[k + 1], d2 = u * u + v * v, q = 1 / (d2 * d2 + 4e4); a += q * DIF[k + 2]; w += q; if (d2 < m) m = d2; } return (a / w) * (1 - smoothstep(90, 420, Math.sqrt(m))); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) field[j * W + i] = reparteix(B.minX + i * G, B.minZ + j * G);
  const corre = (x, z) => { const X = clamp((x - B.minX) / G, 0, W - 1.001), Z = clamp((z - B.minZ) / G, 0, H - 1.001), i = X | 0, j = Z | 0, u = X - i, v = Z - j, o = j * W + i; return lerp(lerp(field[o], field[o + 1], u), lerp(field[o + W], field[o + W + 1], u), v); };

  // --- hasta donde manda cada tramo de carretera, por lado: la mitad del hueco con el siguiente, o el centro de la curva
  const ample = [new Float32Array(N), new Float32Array(N)];
  {
    const q = {}, st = 4, n = Math.floor(N / st);
    for (const k of [0, 1]) {
      const raw = new Float32Array(n), side = k ? 1 : -1;
      for (let j = 0; j < n; j++) { const i = j * st; let L = 14; for (; L < 60; L += 3) if (project(S.x[i] - S.tz[i] * side * L, S.z[i] + S.tx[i] * side * L, q).dist < L - 1.2) break; raw[j] = L; }
      for (let j = 0; j < n; j++) { let a = 0; for (let m = -4; m <= 4; m++) { let v = 1e9; for (let u = -3; u <= 3; u++) v = Math.min(v, raw[(j + m + u + n) % n]); a += v; } for (let u = 0; u < st; u++) ample[k][wrapI(j * st + u)] = clamp(a / 9 - S.hw[j * st] - 4, 6, 48); }
      for (let i = n * st; i < N; i++) ample[k][i] = ample[k][n * st - 1];
    }
  }

  // --- costa y ladera
  /** Orilla de roca (1) o de arena (0): la punta del Miracle y la escollera junto al viaducto. */
  const rockyShore = (x, z = 1e4) => clamp(smoothstep(392, 424, x) + smoothstep(-250, -238, x) * smoothstep(-138, -150, x), 0, 1) * (z > 900 ? 1 : 1 - smoothstep(36, 84, coastZ(x) - z));
  /** Lo que queda de ciudad (0) o de monte y costa (1): ahi el suelo es mas aspero. */
  const camp = (x, z) => clamp(smoothstep(420, 520, x) + smoothstep(-690, -760, z), 0, 1);
  /** Terreno sin carretera ni obra. */
  function vessant(x, z) {
    const d = coastZ(x) - z, r = rockyShore(x, z);
    if (d < 0) { const sorra = -13 * (1 - Math.exp(d / 95)) + 0.012 * d, tall = -14 * (1 - Math.exp(d / 14)); return lerp(sorra, tall, r) + fbm(x / 26, z / 26, 3, 5) * 0.35 * smoothstep(0, -25, d); }
    const platja = 3.7 * (1 - Math.exp(-d / 26)) + 0.09 * fbm(x / 9, z / 9, 3, 9) * smoothstep(6, 30, d), k = camp(x, z), roca = smoothstep(0, 26, d); let h = mdt(x, z) + corre(x, z);
    h += (0.18 + 1.0 * k) * fbm(x / 34, z / 34, 4, 9) + 0.22 * k * fbm(x / 8, z / 8, 3, 12); h = Math.max(h, 1.5);
    if (r > 0) h = lerp(h, lerp(0.2, Math.max(h, 6) + 1.6 * fbm(x / 12, z / 12, 3, 33), roca), r);
    h = lerp(platja, h, Math.max(smoothstep(42, 66, d), r));
    for (const t of TURONS) { const q = seg(t.a, t.b, x, z), a = Math.max(0, q.d + t.n * fbm(x / 26, z / 26, 4, 71) * smoothstep(0, 14, q.d)); if (a < 130) { const w = lerp(t.w[0], t.w[1], q.t), y = lerp(t.a[2], t.b[2], q.t) + 1.2 * fbm(x / 15, z / 15, 3, 72) - t.k * a * a / (a + w), u = clamp(0.5 + (y - h) / 12, 0, 1); h = lerp(h, y, u) + 6 * u * (1 - u); } }
    return h;
  }
  /** Junto a la calzada: arcen llano, salto del muro o del pretil, llano de detras y enlace con la ladera. */
  function vores(x, z, p, a, h) {
    const V = vora(p.s, p.lat), k = p.lat < 0 ? 0 : 1, e = a - V.pl, e0 = V.H < 0 ? -1.1 : lerp(0.3, 1.45, smoothstep(0, 3, V.H)) + 0.8 * smoothstep(5, 8, V.H) * (p.lat > 0); if (e <= e0) return p.y - 0.02;
    const b = p.y + V.H - 0.02, A = ample[k][p.i], dh = Math.abs(h - b), F = Math.max(4, Math.min(A, 5 + 1.7 * dh)); return lerp(p.y - 0.02, lerp(b, h, smoothstep(0, F, e - Math.min(V.flat, A))), smoothstep(e0, e0 + 0.8, e));
  }
  const VOLTA = { mig: 14, cim: 11 }, dBoca = (s) => ZONES.tunel[1] - 7 - s, calada = (s) => dBoca(s) > CIRC.arcs[0] && dBoca(s) < CIRC.arcs[1];
  /** Cabecera del circo: { d: m fuera de la arena (negativo dentro), q: m al centro, v: hacia la fachada, w: hacia levante }. */
  const circ = (x, z) => { const a = x - CIRC.x, b = z - CIRC.z, v = a * CIRC.nx + b * CIRC.nz, w = a * CIRC.nz - b * CIRC.nx, q = Math.hypot(a, b); return { d: Math.max(q - CIRC.r, CIRC.v0 - v, w - CIRC.w1), q, v, w }; };
  /** Suelo de la cabecera: arena hundida, llano bajo las gradas y al pie de la fachada, y rampa por la Porta Triumphalis. */
  function cap(x, z, h) {
    const { d, q, v, w } = circ(x, z); if (d > 40 || v < CIRC.v0 - 2) return h; const e = Math.max(q - CIRC.R - 3, w - 40, 3 * (-35.5 - w), 0);
    if (q > CIRC.r - 2 && v > 20) h = lerp(h, Math.abs(w) < CIRC.porta + 0.8 ? lerp(CIRC.y, CIRC.peu, clamp((q - CIRC.r) / (CIRC.R - CIRC.r), 0, 1)) : CIRC.peu, 1 - smoothstep(0, 9, e)); return lerp(CIRC.y, h, smoothstep(0.9, 1.7, w < CIRC.tall ? Math.max(q - CIRC.rt, CIRC.v0 - v) : d));
  }
  /** Cubierta de la boveda (0..1): de portada a portada y 14 m a cada lado del eje. */
  const sostre = (p) => { if (!inRange(p.s, ZONES.tunel) || Math.abs(p.lat) > VOLTA.mig || p.lat < -12.4 && dBoca(p.s) < 58 || p.dist > VOLTA.mig + 2 || p.lat < -CIRC.cant && calada(p.s)) return 0; const r = ZONES.tunel, d = wrapS(p.s - r[0]); return smoothstep(6.6, 7.6, Math.min(d, wrapS(r[1] - r[0]) - d)); };
  const _n = {}, _p = {}, _d = {}, _q = {};
  /** Terreno con la carretera explanada, la cubierta de la boveda entera y sin nada mas construido. */
  function natural(x, z, p) {
    const h = vessant(x, z); if (p.dist > 95) return h; const a = dist(p) - p.hw, pont = inner(p.s, ZONES.puente, 7), T = sostre(p); let y = inRange(p.s, ZONES.tunel) ? h : vores(x, z, p, a, h);
    if (inRange(p.s, ZONES.tunel) && !T) { const pl = p.s < ZONES.tunel[0] + 8.2, t = a - (pl ? 23 : 3); // delante de la portada de la plaza, llano de casa a casa
      y = lerp(p.y - 0.02, h, smoothstep(0, p.lat < 0 && p.s > ZONES.tunel[1] - 8 ? 11 : pl ? 12 : 2, t)); }
    if (pont > 0) y = lerp(y, Math.min(h, p.y - 2 + 1.5 * Math.max(0, a - 3.6)), pont); // nada asoma por el borde del viaducto
    return T > 0 ? lerp(y, p.y + VOLTA.cim, T) : cap(x, z, y);
  }
  const naturalHeight = (x, z) => natural(x, z, project(x, z, _n));

  // --- lo construido
  const MIRADOR = { x: -213.6, z: -11.2, y: 31.5, r: 5.8 };
  const LL = Object.values(SOLARS).filter((r) => r !== SOLARS.CAPCALERA); // el suelo de la cabecera lo da cap()
  function terraceAt(x, z) { for (const r of LL) if (outR(r, x, z) === 0) return r.y; return NaN; }
  /** Escalinata de la Catedral: { d: m por delante del centro del solar, v: m a un lado del eje }. */
  const graons = (x, z) => { const C = SOLARS.CATEDRAL, a = x - C.x, b = z - C.z; return { d: -a * C.ux - b * C.uz, v: Math.abs(b * C.ux - a * C.uz) }; };
  const enGraons = (x, z, m = 0) => { const { d, v } = graons(x, z); return d > GRAONS.d0 - 3 - m && d < GRAONS.d1 + 14 + m && v < 17.5 + m; };
  /** El terreno pasa un palmo por debajo de los peldanos y no tapa los pretiles, que hacen de muro. */
  function escala(x, z, h) {
    const { d, v } = graons(x, z), G = GRAONS; if (d < G.d0 - 2 || d > G.d1 + 14 || v > 17) return h;
    const y = SOLARS.CATEDRAL.y - Math.min(0.3 + G.k * Math.max(0, d - G.d0), G.baixa) + 0.15 * smoothstep(G.d1 - 0.8, G.d1 + 0.2, d), b = Math.min(h, y + 0.9 * smoothstep(G.w - 0.1, G.w + 1.3, v)); return lerp(h, lerp(b, h, smoothstep(G.w + 1.9, 17, v)), smoothstep(G.d0 - 1.8, G.d0 - 0.8, d));
  }
  const enArena = (x, z, m = 0) => Math.abs(x) < 68 + m && Math.abs(z) < 58 + m;
  function voltant(x, z, h, p) {
    const q0 = p.dist < 60 ? vora(p.s, p.lat) : null, V = q0 ? q0.pl + (q0.H > 1 ? 1.5 + 0.8 * smoothstep(5, 8, q0.H) * (p.lat > 0) : 0) : 0, fora = inRange(p.s, ZONES.puente, -3) ? 1 : smoothstep(V - 0.6, V + 0.6, dist(p) - p.hw); // tras un muro alto, nada antes de su grueso
    if (enArena(x, z)) h = lerp(h, cavea(x, z, h), fora);
    const v = viaDe(x, z); if (v.d < 26 && v.l < viaL[iBoca] - 1) {
      const y = v.y + BALAST.cim, m = BALAST.mur, mur = v.side > 0 && x > m.x0 && x < m.x1, q = mur ? smoothstep(m.lat - 0.2, m.lat + 0.7, v.d) : smoothstep(BALAST.half, BALAST.half + 1 + 1.6 * Math.abs(h - y), v.d); h = lerp(h, lerp(y, h, q), fora); }
    for (const r of LL) { const d = outR(r, x, z); if (d < r.t) h = lerp(h, lerp(r.y, h, smoothstep(0.3, r.t, d)), fora); }
    { const d = Math.hypot(x - MIRADOR.x, z - MIRADOR.z); if (d < 12) h = lerp(h, lerp(MIRADOR.y, h, smoothstep(MIRADOR.r, 12, d)), fora); } // la punta del Balco, llana bajo el monumento
    const q = drecera(x, z, 9); if (q && q.d < 7) { const ea = q.q.id === 'arena' ? elip(x, z).d : 99, tall = ea > -1 && ea < 30 || ea < 99 && v.d < 9, t = tall ? smoothstep(z > 0 ? 0.9 : 0.1, z > 0 ? 1.7 : 1.2, q.d - embut(x, z, ea)) : smoothstep(0, ea < 0 ? 3 : 7, q.d); h = lerp(h, lerp(q.y + 0.04 * fbm(x / 3, z / 3, 2, 45), h, t), smoothstep(1.2, 3.4, dist(p) - p.hw)); }
    return h;
  }
  const terrace = (x, z, h, p) => { const y = terraceAt(x, z); return escala(x, z, y === y && !(p.dist < 40 && dist(p) - p.hw < vora(p.s, p.lat).pl + 2.6) ? y : voltant(x, z, h, p)); }; // la esquina de un solar no pasa por delante del muro
  const detailAt = (x, z) => { if (enArena(x, z) && elip(x, z).d < 34 || enGraons(x, z)) return 1; const v = viaDe(x, z); if (v.d < 7 || (drecera(x, z, 9)?.d ?? 9) < 5) return 1; const c = circ(x, z); if (Math.abs(c.d) < 2.5 || c.v > 20 && c.d < 20 && (Math.abs(c.w) < 5 || c.w < CIRC.tall + 2)) return 1; return LL.some((r) => outR(r, x, z) < 4) ? 1 : 0; };
  /** Donde una pared o unos peldanos pasan a un palmo del suelo (la salida de la arena, la escalinata): la malla lo sigue al decimetro, tambien la del movil. */
  const fi = (x, z, m) => enGraons(x, z, m * 0.7) || x > 4 - m && x < 62 + m && z > 12 - m && z < 64 + m && Math.abs(drecera(x, z, 9 + m)?.d ?? 99) < 2 + m;
  /** Explanacion: el perfil de la calzada ya esta en natural(); aqui, la zanja de la boveda. */
  function heightAt(x, z) {
    const p = project(x, z, _p), n = natural(x, z, p); if (p.dist > 95) return terrace(x, z, n, p);
    if (sostre(p) > 0) { const e = p.hw + 2; return lerp(p.y - 0.02, n, smoothstep(e, e + 1.2, dist(p))); }
    return inRange(p.s, ZONES.tunel, 2) && (p.lat > -VOLTA.mig && !(p.lat < -CIRC.cant && calada(p.s))) ? n : terrace(x, z, n, p);
  }
  function sidewalk(s) { for (const [z, l, r] of ACERAS) if (inRange(s, ZONES[z])) return [l, r]; return CAP; }
  const ACERAS = this.aceras, CAP = [0, 0];
  /** Fuera de la calzada pero en su sitio: ir ahi mas bajo que la carretera no es haberse caido. */
  const ferm = (x, z) => (enArena(x, z) && elip(x, z).d < 30) || (drecera(x, z)?.d ?? 9) < 8 || z > 70 && x > -190 && x < 380;
  /** Tipo de superficie del SUELO en (x,z): clave de SURFACES. */
  function surfaceAt(x, z) {
    const p = project(x, z, _q), a = Math.abs(p.lat);
    if (p.dist < p.hw + 12) {
      if (a <= p.hw) return 'asphalt'; const sw = sidewalk(p.s)[p.lat < 0 ? 0 : 1];
      if (sw && a <= p.hw + sw) return inRange(p.s, ZONES.muralla) ? 'dirt' : 'paving'; if (!sw && a <= p.hw + 0.6) return 'curb';
    }
    if (p.dist < p.hw + 22.1 && inRange(p.s, ZONES.font, -2)) return 'paving';
    if (enArena(x, z) && elip(x, z).d < 26) return elip(x, z).d < 0 || (drecera(x, z)?.d ?? 9) < 0 ? 'dirt' : 'rock';
    if ((drecera(x, z)?.d ?? 9) < 0.5) return 'dirt'; if (terraceAt(x, z) > 0) return 'paving';
    const h = heightAt(x, z), d = coastZ(x) - z, r = rockyShore(x, z) > 0.5; if (h < -0.25) return 'water'; if (h < 0.55 && !r) return 'wetSand'; if (d + estreta(x) < 56 && !r) return 'sand';
    const n = normalAt(x, z, {}, 1.5); if (n.y < 0.78 || r && d < 34) return 'rock'; return verd(x, z, p) > 0.5 ? 'grass' : 'dirt';
  }

  // --- horizonte (solo al hornear): dentro de los limites, el terreno tal cual; fuera, llanos del Camp y lomas al norte
  function farHeight(x, z) {
    const e = Math.hypot(Math.max(B.minX - x, 0, x - B.maxX), Math.max(B.minZ - z, 0, z - B.maxZ)); if (e <= 0) { const p = project(x, z, _d); return p.dist > 95 ? terrace(x, z, vessant(x, z), p) : heightAt(x, z); }
    const f = smoothstep(0, 700, e), d = coastZ(x) + f * (150 * fbm(x / 620, 3.7, 3, 61) + 70 * fbm(x / 170, 9.1, 3, 62)) - z; if (d < 0) return Math.max(-30, -13 * (1 - Math.exp(d / 95)) + 0.012 * d);
    const prop = vessant(clamp(x, B.minX, B.maxX), Math.max(z, B.minZ)), pla = 14 + 26 * smoothstep(0, 1100, d) + 13 * fbm(x / 420, z / 420, 4, 51) + 150 * smoothstep(1500, 4000, d) * (0.62 + fbm(x / 900, z / 900, 4, 52)) + 5 * fbm(x / 90, z / 90, 3, 53);
    return lerp(2.5 * (1 - Math.exp(-d / 24)), lerp(prop, pla, f), smoothstep(20, 150, d + 200 * (1 - f)));
  }
  const still = () => true, uplift = () => 0;
  /** Muralla romana lejos de la calzada: esquina nordeste por dentro de la curva y tramo exento del Passeig Arqueologic (principio y fin en s, m del borde a la cara, grueso). */
  const MURALLA = { NE: [[425, -374], [417, -387], [412, -420], [408, -470], [403, -500], [372, -521], [340, -546], [313, -568], [285, -588], [266, -599]], E0: 2076, E1: 2446, EX: 10.2, GX: 3 };
  /** m que se estrecha la arena a poniente del viaducto, delante de los bloques. */
  const estreta = (x) => 16 * smoothstep(-270, -305, x);
  /** Jardin, pinar o ladera con hierba (1) frente a tierra batida (0). */
  function verd(x, z, p) {
    if (p && p.dist < p.hw + 22.5 && inRange(p.s, ZONES.font, -2)) return 0; // la plaza va enlosada hasta las fachadas
    const n = urba(x, z, p) ? 0 : 0.35 * fbm(x / 24, z / 24, 3, 88), k = camp(x, z); let v = k > 0 ? 0.62 * k : 0;
    if (enArena(x, z, 60)) v = Math.max(v, 0.85 * smoothstep(24, 34, elip(x, z).d)); v = Math.max(v, 0.7 * smoothstep(-250, -200, x) * smoothstep(345, 300, x) * smoothstep(-78, -52, z) * smoothstep(96, 84, z));
    { const c = circ(x, z); if (c.d < 110 && c.v > 20) v = c.d < 17 ? 0 : Math.max(v, 0.95 * smoothstep(17, 19.5, c.d) * smoothstep(110, 88, c.d) * smoothstep(48, 40, Math.max(c.w, -8 - c.w))); else if (c.d < 1) v = 0; v = Math.max(v, 0.95 * smoothstep(17, 10, outR(SOLARS.PRETORI, x, z))); } // cesped al pie de la fachada del circo; dentro, arena
    v = Math.max(v, 0.6 * smoothstep(110, 165, x) * smoothstep(-572, -608, z), 0.72 * smoothstep(-150, -112, x) * smoothstep(175, 130, x) * smoothstep(-566, -596, z) * smoothstep(-765, -735, z)); // sotobosque del pinar y Camp de Mart, al otro lado del paseo
    if (x < -208) v = Math.max(v, smoothstep(-208, -226, x) * smoothstep(-196, -172, 0.5 * x + 0.866 * z) * smoothstep(48, 62, coastZ(x) - z + estreta(x)) * (0.72 + 0.8 * fbm(x / 31, z / 31, 3, 88))); // jardines entre el viaducto y los bloques de poniente
    if (p && p.dist < 62) v = Math.max(v, 0.75 * smoothstep(62, 30, p.dist) * Math.max(inner(p.s, ZONES.muralla, 24), inner(p.s, ZONES.cantonada, 6), inner(p.s, ZONES.pretori, 24), inner(p.s, ZONES.baixada, 24)));
    if (p && p.lat > 0 && p.dist < 250) v = Math.max(v, 0.62 * inner(p.s, ZONES.antoni, 20) * smoothstep(p.hw + 4, p.hw + 9, p.dist) * smoothstep(250, 210, p.dist)); // ladera seca entre Sant Antoni y las casas de abajo
    return clamp(v + n, 0, 1);
  }
  /** Mascaras: [arena, hierba, roca, borde de carretera, sierra]. Devuelve la distancia a la orilla. */
  function masks(x, z, g, out) {
    const p = g.p, d = coastZ(x) - z, n = fbm(x / 22, z / 22, 3, 88), r = rockyShore(x, z); let sand = (1 - smoothstep(46, 62, d + 8 * n + estreta(x))) * (1 - r), near = 0, gr = verd(x, z, g.far ? null : p), rock = r * (1 - smoothstep(24, 70, d));
    if (!g.far && enArena(x, z)) { const q = elip(x, z); if (q.d < 0.5) { sand = 0; gr = 0; rock = 0; } else { const e = q.d - ARENA.repla - files(q.c, q.s); if (e < 6) { gr *= smoothstep(4.6, 5.2, e); rock = 0.75 * (1 - smoothstep(0, 1.5, e)); } } }
    if (!g.far) { const q = drecera(x, z, 9), v = viaDe(x, z); if (q) { const k = 1 - smoothstep(-1, 1.5, q.d); gr *= 1 - k; rock *= 1 - k; } if (v.d < 6) { gr *= smoothstep(3.4, 5.5, v.d); } for (const s of LL) gr *= smoothstep(0, 3, outR(s, x, z)); if (!g.lid && p.dist < p.hw + 12) { const a = Math.abs(p.lat) - p.hw - sidewalk(p.s)[p.lat < 0 ? 0 : 1]; near = (1 - smoothstep(0.8, 3.5 + 1.5 * n, a)) * (1 - sand); } if (g.lid) gr = 0; }
    out[0] = clamp(sand, 0, 1); out[1] = gr; out[2] = rock; out[3] = near; out[4] = g.far ? 1 : smoothstep(85, 135, p.dist) * camp(x, z); return enArena(x, z) ? 200 : d;
  }
  /** Hueco de la malla en la boca del tren: el tunel, con su suelo, lo pone la obra. */
  const bocaTren = (x, z) => { const v = viaDe(x, z), l = v.l - viaL[iBoca]; return v.d < 3.8 && l > -2.6 && l < 9; };
  /** Boveda del circo sin malla de terreno: la franja donde la pared de levante esta calada y los derrumbes de la clave. */
  const forat = (x, z, p) => { if (!inRange(p.s, ZONES.tunel) || p.dist > 16) return false; const d = dBoca(p.s); return p.lat < -CIRC.cant && p.lat > -15.2 && d > CIRC.arcs[0] - 4 && d < CIRC.arcs[1] + 4 || CIRC.forats.some(([o, a, b]) => ((d - o) / (a + 1.3)) ** 2 + (p.lat / (b + 1.3)) ** 2 < 1); };
  /** Donde no se planta nada de radio R: lo construido con aire alrededor, la via, los atajos, el anfiteatro y el acueducto. */
  function keep(x, z, R = 0) {
    if (LL.some((r) => outR(r, x, z) < R + 3) || Math.hypot(x - ARC.x, z - ARC.z) < ARC.r + R || enGraons(x, z, R - 4) || viaDe(x, z).d < R + 5 || (drecera(x, z)?.d ?? 99) < R + 2.5) return true;
    { const c = circ(x, z); if (c.v > CIRC.v0 - 3 - R && c.w < CIRC.w1 + 3 + R && c.d < 1 + R || c.v > 20 && c.d < 19 + R && Math.abs(c.w) < 40 + R) return true; }
    if (x > 250 && z < -340) for (let i = 1; i < MURALLA.NE.length; i++) if (seg(MURALLA.NE[i - 1], MURALLA.NE[i], x, z).d < 3 + R) return true;
    if (enArena(x, z, 20) && elip(x, z).d < 26 + R) return true; if (Math.abs(x - PONT.x) < 4 + R && z < PONT.z0 + 4 && z > PONT.z1 - 4) return true;
    const p = project(x, z, _d); if (p.lat < 0 && p.s > MURALLA.E0 - 4 && p.s < MURALLA.E1 + 2) { const e = p.dist - p.hw; if (e > MURALLA.EX - 0.3 - R * 0.4 && e < MURALLA.EX + MURALLA.GX + 0.4 + R) return true; } if (p.lat > 0 && p.s > 144 && p.s < 180 && p.dist - p.hw < 4 + 8.5 * Math.max(0, 1 - (p.s - 147) / 26) ** 1.5 + R) return true; // acera del paso inferior, que se abre hacia la playa
    return p.dist < 60 && inRange(p.s, ZONES.tunel, 6) && Math.abs(p.lat) < 24 + R;
  }
  const LLOC = {
    ...SOLARS, SOLARS, ARENA, arena: { x: 0, z: 0, a: ARENA.a, b: ARENA.b }, elip, files, MURALLA, MIRADOR, cavea: (x, z) => cavea(x, z, vessant(x, z)), cim, facana, PONT, TURONS, BALAST, BOCA_TREN, VOLTA, CIRC, circ, dBoca, vora, outR,
    VIA: via, viaL, viaBoca: viaL[iBoca], via: viaDe, viaAt, PASSOS: [], dreceres, drecera, obertures: [], verd, camp,
    ARC, GRAONS, puntaBoca: [5.5, 20], fi, FOSSES, FONS, embut, subsol: (x, z, h) => h, tapat: (x, z, p) => enArena(x, z) && enFossa(x, z) || bocaTren(x, z) || forat(x, z, p), volat: (x, z) => enArena(x, z) && elip(x, z).d < 1, keep, tall: () => 0,
  };
  return { LLOC, coastZ, COSTA, rockyShore, naturalHeight, heightAt, terraceAt, terrace, detailAt, sidewalk, surfaceAt, ferm, farHeight, still, uplift, masks };
}
