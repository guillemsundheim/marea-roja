// Vall de Nuria nevada: recta entre el santuario y el lago, paso a nivel del cremallera, subida por las pistas de esqui, travesia alta
// entre muros de nieve, albergue, bajada por Les Creus, orilla del lago junto al tren, tunel bajo el mirador, puente de la garganta, Creu
// d'en Riba y balcon sobre el lago. Definicion de mapa para core/track.js (ver docs/CONTRATO.md, "Mapas"). JS puro.
// Ejes: origen en la puerta de la iglesia; +X al este por la fachada (sentido de carrera en la recta), +Z hacia el lago y el valle (sureste).
// El plano es el real a escala 1:1 y el relieve sale del modelo de elevaciones (nuria_relleu.js); lo que sube la carretera va a un tercio.
// El hielo del lago esta a y = 100.
import { fbm, clamp, lerp, smoothstep } from '../noise.js';
import RELLEU from './nuria_relleu.js';

/** x, y, z, semiancho de calzada */
const CP = [
  [-150, 104.4, 84, 8], [-60, 104.3, 78, 8], [20, 105.2, 78, 8], [84, 110, 83, 8], [138, 112.8, 72, 7.5], [171, 115.8, 28, 7.5], [196, 119, -32, 7.5],
  [232, 123, -92, 7], [290, 128, -138, 7], [352, 133.6, -146, 7], [402, 139, -112, 7], [424, 144.8, -50, 7], [440, 151, 20, 7], [478, 157, 82, 7], [516, 163, 142, 7],
  [520, 168, 214, 7], [478, 172, 278, 7], [418, 174, 335, 7], [362, 174, 398, 7], [338, 172, 470, 7], [316, 169, 545, 7], [268, 165, 608, 7], [198, 160, 646, 7.5],
  [120, 152.6, 622, 7], [55, 145, 560, 7], [2, 137.4, 490, 7], [-26, 130.2, 415, 7], [-8, 123, 345, 7], [34, 117.4, 298, 7], [66, 112.9, 256, 7], [73, 110.1, 214, 7],
  [54, 108.5, 179, 7], [16, 107, 174, 7], [-20, 105.3, 206, 7], [-70, 103.9, 248, 7], [-110, 103.5, 274, 7], [-136, 103.5, 305, 7], [-151, 103.7, 345, 7], [-168, 104.1, 398, 7],
  [-183, 105, 453, 7], [-203, 106, 504, 7], [-235, 107, 532, 7], [-272, 107.8, 529, 7], [-300, 109.2, 499, 7], [-319, 111, 440, 7], [-312, 112, 377, 7], [-294, 111.6, 318, 7],
  [-289, 111, 262, 7], [-296, 110.3, 205, 7], [-290, 108.8, 152, 7], [-258, 106.7, 108, 7.5], [-208, 105, 89, 8],
];

/** Solares: { x0, x1, z0, z1, y, t }: suelo llano y pisado; t: metros de talud alrededor. */
const TERRASSA = { x0: -46, x1: 46, z0: -14, z1: 8, y: 109.8, t: 20 };   // delante de los porches; baja en monticulo hacia el prado
const HOTEL = { x0: -84, x1: 62, z0: -54, z1: -14, y: 109.8, t: 8 };     // cuerpo principal, iglesia y anexos de detras
const ALA_O = { x0: -60, x1: -44, z0: 8, z1: 27, y: 107.2, t: 6 };       // ala de poniente
const ALA_E = { x0: 43, x1: 61, z0: 8, z1: 56, y: 106, t: 6 };           // ala de levante, la larga, con el mirador redondo en la punta
const ESTACIO = { x0: 76, x1: 95, z0: -2, z1: 42, y: 110.2, t: 6 };      // estacion del cremallera, entre el hotel y la via
const TELE = { x0: 103, x1: 128, z0: 34, z1: 66, y: 112.4, t: 9 };       // estacion inferior del telecabina
const CADIRA = { x0: 122, x1: 154, z0: -14, z1: 20, y: 114.4, t: 9 };    // pie del telesilla y final de las pistas
const ALBERG = { x0: 176, x1: 240, z0: 676, z1: 722, y: 161.5, t: 12 };  // albergue Pic de l'Aliga
const TELE2 = { x0: 146, x1: 174, z0: 676, z1: 716, y: 161.5, t: 10 };   // estacion superior del telecabina
const GIL = { x0: -172, x1: -148, z0: 44, z1: 68, y: 106, t: 8 };        // ermita de Sant Gil
const QUADRES = { x0: -140, x1: -120, z0: -26, z1: 32, y: 107.4, t: 8 }; // cuadras
const PASTORS = { x0: -8, x1: 30, z0: -166, z1: -140, y: 119, t: 9 };    // cabana dels Pastors y parque de nieve
const RIBA = { x0: -292, x1: -276, z0: 394, z1: 414, y: 119, t: 14 };    // Creu d'en Riba, sobre la garganta y el lago
const SOLARS = { TERRASSA, HOTEL, ALA_O, ALA_E, ESTACIO, TELE, CADIRA, ALBERG, TELE2, GIL, QUADRES, PASTORS, RIBA };

/** Orilla del lago (contorno real), con el hielo a y = LLAC_Y. */
const LLAC_Y = 100, LLAC = [
  [-80, 147], [-28, 153], [-13, 159], [-15, 190], [-34, 202], [-70, 224], [-90, 237], [-106, 245], [-124, 257], [-143, 281], [-156, 296], [-178, 312], [-201, 320], [-214, 302], [-228, 282], [-220, 259], [-224, 242],
  [-223, 209], [-211, 195], [-196, 184], [-190, 184], [-173, 160], [-156, 141], [-147, 134], [-134, 133], [-114, 141], [-95, 146]];
/** Presa: coronacion de estribo a estribo, algo arqueada hacia el lago; aguas abajo cae hasta la garganta. */
const PRESA = { P: [[-231, 279], [-219, 294], [-209, 308], [-199, 323]], y: 102.1, peu: 88, half: 1.7 };
/** Aguas abiertas donde entran los dos torrentes: [x, z, radio]. */
const AIGUA = [[-30, 170, 10], [-104, 152, 7]];
/** Torrente de Noufonts, que baja entre el hotel y la via y abre el agua del lago: [x, z, cota del agua]. */
const RIERA = { half: 1.5, P: [[57, 97, 105.2], [51, 114, 103.4], [38, 133, 101.9], [16, 148, 100.9], [-6, 159, 100.25], [-22, 167, 100]] };
/** Patios al pie de los porches, a los lados del monticulo de la iglesia; y escalinatas que bajan a ellos desde la terraza. */
const PATIS = [{ x0: -46, x1: -19, z0: 8, z1: 26, y: 107.2 }, { x0: 22, x1: 46, z0: 8, z1: 34, y: 106 }];
const GRADES = [{ x0: -19, x1: -10, z0: 8, z1: 20, y: 107.2 }, { x0: 15, x1: 22, z0: 8, z1: 22, y: 106 }];
/** Muro de nieve cortado (los que pasan de minim m): cara a cara m de la calzada, y grueso de la cresta que lo tapa por detras. */
const MUR = { cara: 2.75, minim: 1.0, gruix: 2.5 };
/** Torrente bajo la presa: [x, z, cota del lecho]. */
const TORRENT = [[-210, 306, 88], [-219, 345, 86], [-228, 410, 82], [-238, 480, 79], [-242, 532, 76], [-240, 600, 62], [-236, 680, 44], [-236, 790, 21], [-236, 900, 6]];

/** Cremallera: eje [x, z, y] desde los topes de la estacion hasta dentro del tunel del mirador. Cruza la carretera dos veces. */
const VIA = [[130, -73, 111.2], [119, -34, 110.8], [109, 2, 110.4], [97, 42, 110.2], [84, 82, 110], [74, 118, 109.8], [64, 150, 109.4], [48, 180, 108.8], [22, 208, 107.6], [-12, 232, 106], [-50, 257, 104.7], [-88, 279, 103.9], [-121, 303, 103.6], [-137, 338, 103.5], [-150, 385, 103.4], [-168, 445, 103.2]];
/** Boca del tunel del tren. fals: m de falso tunel de piedra, junto a la calzada, hasta que el cerro lo tapa del todo (alli acaba en negro). */
const BOCA_TREN = [-121, 303], TREN = { fals: 22 };
/** Balasto: cota de la corona bajo la cabeza del carril (ahi van las traviesas) y semiancho. Anden bajo de la estacion: de l0 a l1 m desde los topes, de o0 a o1 m a la derecha del eje, h sobre el carril. */
const BALAST = { cim: -0.17, half: 1.75 }, ANDANA = { l0: 74, l1: 118, o0: 1.62, o1: 4.6, h: 0.30 };
/** Galeria antialudes a la salida del tunel: metros desde la portada. */
const GALERIA = 37;
/** Telecabina: de [x, z, y del cable] a [x, z, y], y pilonas [x, z, alto]. */
const CABLE = { a: [116, 62, 121.5], b: [160, 688, 170], P: [[117.6, 104, 15], [123, 182, 17], [130, 285, 19], [138, 400, 19], [146, 510, 19], [154, 610, 17]] };
/** Telesilla: pie y cabecera, y pilonas [x, z, alto]. */
const CADIRES = { a: [138, 9], b: [604, 322], P: [[157, 21.8, 11], [214, 60, 11], [276, 101.7, 11], [340, 144.7, 11], [404, 187.6, 11], [466, 229.3, 12], [545, 282.4, 11]] };

/** Atajos: eje [x, z, y] de calzada a calzada (sin y: la del enlace suave) y semiancho. salto: lomo a mitad de bajada (m). */
const DRECERES = [
  { id: 'eina', half: 5, salto: 0, terra: 'packed', P: [[221, -76], [248, -90], [290, -92], [338, -76], [382, -48], [421, -30]] },      // por dentro de la vuelta de Eina
  { id: 'funicular', half: 5.5, salto: 1.1, terra: 'packed', P: [[156, 635], [140, 606], [124, 556], [110, 490], [102, 424], [97, 360], [88, 304], [66, 246]] }, // pista del Funicular
  { id: 'llac', half: 7, salto: 0, terra: 'ice', P: [[-290, 290], [-272, 283, 109.2], [-256, 274, 105.7], [-240, 262, 101.8], [-226, 250, 100], [-196, 222, 100], [-152, 184, 100], [-121, 146, 100], [-113, 123, 101.8], [-100, 104, 103.5], [-78, 86]] }, // por encima del hielo
];
/** Pistas de esqui que cruzan la carretera: eje [x, z, y] de arriba abajo y semiancho; sin y, la de la calzada. Ahi no hay quitamiedos, y el terreno es una pala lisa. */
const PISTES = [
  { id: 'verda', half: 9, P: [[372, 118, 146], [330, 92, 138.5], [286, 62, 131.5], [240, 32, 125], [208, 14, 120.4], [184, 0], [162, -2, 115.2], [146, 2, 114.4]] },                    // final comun, a la cola del telesilla
  { id: 'mulleres', half: 8, P: [[596, 92, 196], [560, 84, 184], [520, 78, 171], [474, 74], [438, 70, 149.5], [404, 62, 143], [366, 44, 137], [330, 22, 131.5], [296, 8, 127.8], [262, 14, 126], [236, 28, 124.4]] },
  { id: 'bestia', half: 8, P: [[640, 236, 214], [600, 226, 201], [560, 214, 186], [520, 200], [482, 186, 159], [446, 164, 153], [410, 138, 149], [372, 118, 146]] },
  { id: 'bac', half: 8, P: [[452, 446, 207], [420, 440, 196], [386, 436, 185], [348, 432], [312, 422, 164], [276, 396, 154], [244, 356, 145], [222, 306, 137.5]] },
  { id: 'creus', half: 7, P: [[150, 330, 139], [124, 296, 129], [98, 262, 119], [70, 234], [60, 222], [44, 214, 108.4]] },
];
/** Muros de nieve de la quitanieves, por puntos del eje [x, z, izquierda, derecha] (m de alto sobre la calzada). */
const MURS = [
  [84, 83, 0, 0], [196, -32, 0.4, 0.4], [290, -138, 0.9, 0.5], [402, -112, 0.9, 0.5], [440, 20, 0.7, 0.5], [478, 82, 0.6, 0.5], [518, 180, 1.0, 0.8], [510, 236, 1.8, 1.4], [478, 278, 2.8, 2.4], [418, 335, 3.4, 3.0], [362, 398, 3.6, 3.2],
  [338, 470, 3.3, 3.0], [316, 545, 2.6, 2.4], [280, 596, 1.4, 1.2], [230, 634, 0.5, 0.5], [160, 640, 0.5, 0.5], [55, 560, 0.9, 0.8], [2, 490, 1.2, 0.9], [-26, 415, 1.2, 0.9], [-8, 345, 0.9, 0.7], [62, 252, 0.6, 0.6], [42, 177, 0.4, 0.3],
  [-30, 216, 0.4, 0.3], [-110, 274, 0.5, 0.3], [-136, 305, 0, 0], [-203, 504, 0, 0], [-300, 499, 0.3, 0.3], [-319, 440, 0.8, 0.5], [-294, 318, 0.7, 0.5], [-290, 240, 0.8, 0.4], [-290, 152, 0.8, 0.4], [-208, 89, 0.4, 0.3], [-150, 84, 0.3, 0.3], [-90, 80, 0, 0],
];

export default {
  id: 'nuria', mar: false, CP,
  /** Direccion hacia el sol: mediodia largo de febrero, sobre el lago. Da en la fachada, en la torre y en el muro de poniente. */
  sol: [-0.60, 0.50, 0.625],
  horneado: { FILE: 'nuria.bin', LIGHT: 'movil/nuria.bin', caixa: { x: 900, z0: -420, z1: 940 }, lejos: 'nuria_lluny.js' }, filas: 1024,
  fachadas: 'plaza', roca: 'pissarra',
  /** Nieve (render/neu.js): cau: cuanto nieva, 0..1; volves: copos. Las capas de arena no se usan aqui: ahi va la nieve. */
  neu: { cau: 0.35, volves: 2600 }, capes: { sand: 'neu', beach: 'neu_trepitjada' },
  obra: 'nuria', so: 'nuria', carta: 'nuria', senyera: true,
  /** Cota por debajo de la cual un cuerpo se da por perdido. */
  fons: 0,
  aceras: [['plaza', 4, 4], ['puente', 1.6, 1.6], ['tunel', 1.4, 1.4]],
  pasos: [128, 188],
  BOUNDS: { minX: -560, maxX: 800, minZ: -400, maxZ: 920 },
  /** Meta: delante del santuario, con el lago a la derecha. */
  start: [-48, 78],
  zones: (sNear) => ({
    plaza: [sNear(-78, 79), sNear(64, 81)],              // recta del santuario
    estacio: [sNear(64, 81), sNear(181, 6)],             // paso a nivel, telecabina y pie de pistas
    eina: [sNear(181, 6), sNear(430, -28)],              // vuelta de Eina
    pales: [sNear(430, -28), sNear(512, 232)],           // subida cruzando las pistas
    alta: [sNear(512, 232), sNear(282, 594)],            // travesia entre muros de nieve
    baixada: [sNear(282, 594), sNear(66, 208)],          // albergue y Les Creus
    llac: [sNear(66, 208), sNear(-141, 316)],            // segundo paso a nivel y orilla del lago
    tunel: [sNear(-141, 316), sNear(-187, 466)],         // bajo el mirador
    puente: [sNear(-212, 516), sNear(-291, 512)],        // garganta
    riba: [sNear(-291, 512), sNear(-296, 324)],
    balco: [sNear(-296, 324), sNear(-78, 79)],           // balcon sobre el lago
    gorja: [sNear(-187, 466), sNear(-212, 516)],
    // de boca a boca de cada atajo (joc.js, atajos)
    curtEina: [sNear(214, -70), sNear(428, -33)], curtFuni: [sNear(164, 644), sNear(66, 235)], curtLlac: [sNear(-291, 290), sNear(-70, 79)],
  }),
  create,
};

/** Rejilla de cotas en base64 (enteros de 16 bits en diferencias por filas) -> { h, ...}. Vale en el navegador y en node. */
function abre(R) {
  const b = atob(R.d), n = R.nx * R.nz, h = new Float32Array(n); for (let i = 0, a = 0; i < n; i++) { const v = b.charCodeAt(i * 2) | (b.charCodeAt(i * 2 + 1) << 8), d = v > 32767 ? v - 65536 : v; a = i % R.nx ? (a + d) & 65535 : d & 65535; h[i] = (a > 60000 ? a - 65536 : a) * R.u + R.base; /* el valle de abajo queda por debajo de la base */ }
  const cr = (a, b_, c, d, t) => b_ + 0.5 * t * (c - a + t * (2 * a - 5 * b_ + 4 * c - d + t * (3 * (b_ - c) + d - a)));
  return (x, z) => { const X = clamp((x - R.x0) / R.pas, 1, R.nx - 2.001), Z = clamp((z - R.z0) / R.pas, 1, R.nz - 2.001), i = Math.min(X | 0, R.nx - 3), j = Math.min(Z | 0, R.nz - 3), u = X - i, v = Z - j, f = (o) => cr(h[o - 1], h[o], h[o + 1], h[o + 2], u), o = j * R.nx + i; return cr(f(o - R.nx), f(o), f(o + R.nx), f(o + 2 * R.nx), v); };
}

/** E: motor del trazado. Devuelve el terreno propio de este mapa. */
function create(E) {
  const { ZONES, S, N, BOUNDS: B, inRange, inner, project, normalAt, wrapS } = E, mdt = abre(RELLEU);
  const wrapI = (i) => ((i % N) + N) % N, dist = (p) => Math.abs(p.lat) + Math.max(0, p.dist - Math.abs(p.lat)), gap = (a, b) => { const d = wrapS(a - b); return d > E.LENGTH / 2 ? d - E.LENGTH : d; };
  const seg = (a, b, x, z) => { const u = b[0] - a[0], v = b[1] - a[1], n = u * u + v * v, t = clamp(((x - a[0]) * u + (z - a[1]) * v) / n, 0, 1); return { t, d: Math.hypot(x - a[0] - u * t, z - a[1] - v * t), k: (x - a[0]) * v - (z - a[1]) * u }; };
  const inR = (r, x, z, m = 0) => x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m;
  const outR = (r, x, z) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
  const caixa = (P) => ({ x0: Math.min(...P.map((q) => q[0])), x1: Math.max(...P.map((q) => q[0])), z0: Math.min(...P.map((q) => q[1])), z1: Math.max(...P.map((q) => q[1])) });
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  /** Polilinea suavizada: un punto cada ~pas m. */
  const suau = (P, pas) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const q = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]], n = Math.max(1, Math.round(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / pas)); for (let j = 0; j < n; j++) o.push(P[0].map((_, k) => cr(q[0][k], q[1][k], q[2][k], q[3][k], j / n))); } o.push(P.at(-1).slice()); return o; };

  // --- cremallera: eje cada 2 m con su cota. En los pasos a nivel la via va a ras de calzada.
  const via = suau(VIA, 2), viaL = [0]; for (let i = 1; i < via.length; i++) viaL.push(viaL[i - 1] + Math.hypot(via[i][0] - via[i - 1][0], via[i][1] - via[i - 1][1]));
  const PASSOS = [];
  {
    const p = via.map(([x, z]) => project(x, z, {})); let m = null;
    via.forEach((q, i) => { const e = Math.abs(p[i].lat), dins = p[i].dist < p[i].hw + 16 && !inRange(p[i].s, ZONES.tunel, 40) && viaL[i] < 330; if (dins && e < p[i].hw + 3) q[2] = p[i].y; else if (dins) q[2] = lerp(p[i].y, q[2], smoothstep(3, 14, e - p[i].hw)); if (e < p[i].hw && p[i].dist < p[i].hw && dins) (m ??= []).push(i); else if (m) { const c = m[m.length >> 1]; PASSOS.push({ s: p[c].s, d: viaL[c], half: p[c].hw, i: c, i0: m[0], i1: m.at(-1) }); m = null; } });
  }
  const viaB = caixa(via); let mB = 1e9, iBoca = 0; via.forEach(([x, z], i) => { const d = Math.hypot(x - BOCA_TREN[0], z - BOCA_TREN[1]); if (d < mB) { mB = d; iBoca = i; } });
  /** Via mas cercana: { d: m al eje, y, l: m desde los topes }; lejos, d = 1e9. */
  const viaDe = (x, z) => { if (!inR(viaB, x, z, 14)) return { d: 1e9, y: 0, l: 0 }; let m = 1e9, y = 0, l = 0, side = 0; for (let i = 0; i < via.length - 1; i++) { const q = seg(via[i], via[i + 1], x, z); if (q.d < m) { m = q.d; y = lerp(via[i][2], via[i + 1][2], q.t); l = lerp(viaL[i], viaL[i + 1], q.t); side = Math.sign(q.k); } } return { d: m, y, l, side }; };
  /** Punto de la via a l metros de los topes: { x, y, z, tx, tz }. */
  const viaAt = (l) => { l = clamp(l, 0, viaL.at(-1) - 0.01); let a = 0, b = via.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (viaL[c] <= l) a = c; else b = c; } const t = (l - viaL[a]) / (viaL[a + 1] - viaL[a]), p = via[a], q = via[a + 1], n = viaL[a + 1] - viaL[a]; return { x: lerp(p[0], q[0], t), y: lerp(p[2], q[2], t), z: lerp(p[1], q[1], t), tx: (q[0] - p[0]) / n, tz: (q[1] - p[1]) / n, k: (q[2] - p[2]) / n }; };

  // --- caminos: atajos y pistas de esqui, con el mismo formato
  const dreceres = DRECERES.map(({ id, half, salto, terra, P }) => {
    const pts = suau(P.map(([x, z]) => [x, z]), 2), n = pts.length, out = pts.map(([x, z]) => { const p = project(x, z, {}); return { p, a: dist(p) - p.hw }; }); let i0 = 0, i1 = n - 1; while (i0 < n - 1 && out[i0].a < 2.5) i0++; while (i1 > 0 && out[i1].a < 2.5) i1--;
    const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const K = [[L[i0], out[i0].p.y]]; for (const [x, z, y] of P) if (y) { let m = 1e9, k = 0; pts.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < m) { m = d; k = i; } }); K.push([L[k], y]); } K.push([L[i1], out[i1].p.y]);
    pts.forEach((q, i) => { if (i < i0 || i > i1) { q[2] = out[i].p.y; return; } let j = 0; while (j < K.length - 2 && L[i] > K[j + 1][0]) j++; const t = clamp((L[i] - K[j][0]) / (K[j + 1][0] - K[j][0]), 0, 1); q[2] = lerp(K[j][1], K[j + 1][1], K.length > 2 ? t : t * 0.55 + 0.45 * smoothstep(0, 1, t)) + salto * Math.exp(-((((L[i] - L[i0]) / (L[i1] - L[i0]) - 0.46) / 0.045) ** 2)); });
    const boca = (i) => ({ s: out[i].p.s, side: out[i].p.lat < 0 ? -1 : 1 });
    return { id, half, terra, pts, i0, i1, a: boca(i0), b: boca(i1), box: caixa(pts) };
  });
  /** Pistas: en el cruce, a la cota de la calzada; lo demas, la de sus puntos. creua: [{ s, i }] donde pisan el eje. */
  const pistes = PISTES.map(({ id, half, P }) => {
    const pts = suau(P.map(([x, z]) => [x, z]), 2), creua = [], F = [], K = []; let m = null; pts.forEach((q, i) => { const p = project(q[0], q[1], {}); if (dist(p) < p.hw + 5) { q[2] = p.y; F[i] = 1; K.push([i, p.y]); if (!m || p.dist < m.d) m = { d: p.dist, s: p.s, i }; } else if (m) { creua.push({ s: m.s, i: m.i }); m = null; } }); if (m) creua.push({ s: m.s, i: m.i });
    for (const [x, z, y] of P) if (y) { let d0 = 1e9, k = 0; pts.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < d0) { d0 = d; k = i; } }); if (!F[k]) K.push([k, y]); } K.sort((u, v) => u[0] - v[0]);
    for (let j = 0; j < K.length - 1; j++) for (let i = K[j][0]; i <= K[j + 1][0]; i++) if (!F[i]) pts[i][2] = lerp(K[j][1], K[j + 1][1], (i - K[j][0]) / Math.max(1, K[j + 1][0] - K[j][0]));
    for (let k = 0; k < 6; k++) { const y = pts.map((q) => q[2]); for (let i = 1; i < pts.length - 1; i++) if (!F[i]) pts[i][2] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4; } return { id, half, pts, creua, box: caixa(pts) };
  });
  // --- relieve real, corrido lo justo para que pase por la carretera: la diferencia de cotas en cada punto del eje se reparte por
  // todo el mapa (media ponderada) y se pierde lejos. En el tunel y el puente manda el terreno.
  const G = 10, W = Math.ceil((B.maxX - B.minX) / G) + 2, H = Math.ceil((B.maxZ - B.minZ) / G) + 2, field = new Float32Array(W * H), DIF = [];
  for (let k = 0; k < N; k += 8) { const s = k * E.DS; if (inRange(s, ZONES.tunel, 6) || inRange(s, ZONES.puente, 6) || inRange(s, ZONES.gorja)) continue; DIF.push(S.x[k], S.z[k], S.y[k] - mdt(S.x[k], S.z[k])); }
  const fixa = (x, z, y) => DIF.push(x, z, y - mdt(x, z)); // tambien tiran del terreno los caminos, las pistas, la via, la orilla y los solares
  for (const q of dreceres) q.pts.forEach((p, i) => { if (i % 4 === 0 && i > q.i0 + 3 && i < q.i1 - 3) fixa(...p); }); for (const q of pistes) q.pts.forEach((p, i) => { if (i % 5 === 0 && q.creua.every((c) => Math.abs(c.i - i) > 8)) fixa(...p); });
  via.forEach(([x, z, y], i) => { if (i % 6 === 0 && i < iBoca) fixa(x, z, y); }); for (const [x, z] of LLAC) fixa(x, z, LLAC_Y + 0.4);
  for (const r of Object.values(SOLARS)) for (const u of [0, 0.5, 1]) for (const v of [0, 1]) fixa(lerp(r.x0, r.x1, u), lerp(r.z0, r.z1, v), r.y);
  const reparteix = (x, z) => { let a = 0, w = 0, m = 1e18; for (let k = 0; k < DIF.length; k += 3) { const u = x - DIF[k], v = z - DIF[k + 1], d2 = u * u + v * v, q = 1 / (d2 * d2 + 1e5); a += q * DIF[k + 2]; w += q; if (d2 < m) m = d2; } return (a / w) * (1 - smoothstep(110, 1150, Math.sqrt(m))); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) field[j * W + i] = reparteix(B.minX + i * G, B.minZ + j * G);
  const corre = (x, z) => { const X = clamp((x - B.minX) / G, 0, W - 1.001), Z = clamp((z - B.minZ) / G, 0, H - 1.001), i = X | 0, j = Z | 0, u = X - i, v = Z - j, o = j * W + i; return lerp(lerp(field[o], field[o + 1], u), lerp(field[o + W], field[o + W + 1], u), v); };
  const pla = (x, z) => mdt(x, z) + corre(x, z);

  // --- muros de nieve en cada muestra del eje, a izquierda [0] y derecha [1]
  const murs = [new Float32Array(N), new Float32Array(N)];
  {
    const K = MURS.map(([x, z, a, b]) => [project(x, z, {}).i, a, b]).sort((a, b) => a[0] - b[0]), n = K.length;
    for (let j = 0; j < n; j++) { const [i0, a0, b0] = K[j], [i1, a1, b1] = K[(j + 1) % n], l = wrapI(i1 - i0); for (let k = 0; k < l; k++) { const t = smoothstep(0, l, k), i = wrapI(i0 + k); murs[0][i] = lerp(a0, a1, t); murs[1][i] = lerp(b0, b1, t); } }
  }
  // --- hasta donde manda cada tramo de carretera, por lado: la mitad del hueco con el siguiente, o el centro de la curva
  const ample = [new Float32Array(N), new Float32Array(N)];
  {
    const q = {}, st = 4, n = Math.floor(N / st);
    for (const k of [0, 1]) {
      const raw = new Float32Array(n), side = k ? 1 : -1;
      for (let j = 0; j < n; j++) { const i = j * st; let L = 14; for (; L < 60; L += 3) if (project(S.x[i] - S.tz[i] * side * L, S.z[i] + S.tx[i] * side * L, q).dist < L - 1.2) break; raw[j] = L; }
      for (let j = 0; j < n; j++) { let a = 0; for (let m = -4; m <= 4; m++) { let v = 1e9; for (let u = -3; u <= 3; u++) v = Math.min(v, raw[(j + m + u + n) % n]); a += v; } for (let u = 0; u < st; u++) ample[k][wrapI(j * st + u)] = clamp(a / 9 - S.hw[j * st] - 5, 5, 44); }
      for (let i = n * st; i < N; i++) ample[k][i] = ample[k][n * st - 1];
    }
  }

  /** Camino mas cercano de la lista: { d: m al borde (< 0 dentro), y, q }, o nulo si no hay ninguno a menos de marge m. boca: se abre en los extremos. */
  const cami = (L, x, z, marge) => { let best = null; for (const q of L) { if (!inR(q.box, x, z, marge + q.half)) continue; for (let i = 0; i < q.pts.length - 1; i++) { const s = seg(q.pts[i], q.pts[i + 1], x, z); if (s.d > marge + q.half + 3) continue; const u = i + s.t, f = q.i1 ? Math.max(0, 1 - Math.min(Math.abs(u - q.i0), Math.abs(u - q.i1)) / 6) : 0, d = s.d - q.half - 3 * f; if (d < (best?.d ?? marge)) best = { d, y: lerp(q.pts[i][2], q.pts[i + 1][2], s.t), q, u }; } } return best; };
  const drecera = (x, z) => cami(dreceres, x, z, 16), pista = (x, z) => cami(pistes, x, z, 16);
  /** Donde la calzada se queda sin muro de nieve, cuneta ni quitamiedos: pasos a nivel y cruces de pista [{ s, side, w }]. */
  const obertures = [...PASSOS.map((p) => ({ s: p.s, w: 22 })), ...pistes.flatMap((q) => q.creua.map((c) => ({ s: c.s, w: 2 * q.half + 10 })))].flatMap((o) => [-1, 1].map((side) => ({ ...o, side })));
  const obert = new Float32Array(N * 2).fill(1); // 0 en los huecos, 1 fuera
  for (const o of [...obertures, ...dreceres.flatMap((d) => [d.a, d.b].map((b) => ({ ...b, w: 2 * d.half + 9 })))]) for (let i = 0; i < N; i++) { const g = Math.abs(gap(i * E.DS, o.s)) - o.w / 2, k = i + (o.side > 0 ? N : 0); if (g < 7) obert[k] = Math.min(obert[k], smoothstep(0, 7, g)); }

  // --- lago, presa y garganta
  /** Metros a la orilla: negativo dentro del lago. De M para alla no mide: devuelve M. */
  const llacB = caixa(LLAC), llac = (x, z, M = 40) => { if (!inR(llacB, x, z, M)) return M; let c = false, m = 1e9; for (let i = 0, j = LLAC.length - 1; i < LLAC.length; j = i++) { const a = LLAC[i], b = LLAC[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; m = Math.min(m, seg(a, b, x, z).d); } return c ? -m : m; };
  /** Presa: { d: m al eje, avall: m aguas abajo (negativo: hacia el lago), u: m a lo largo desde el estribo de poniente (fuera de 0..presaL: mas alla de los estribos) }. */
  const presaB = caixa(PRESA.P), presaS = [0]; PRESA.P.forEach((q, i) => { if (i) presaS.push(presaS[i - 1] + Math.hypot(q[0] - PRESA.P[i - 1][0], q[1] - PRESA.P[i - 1][1])); }); const presaL = presaS.at(-1);
  const presa = (x, z) => {
    if (!inR(presaB, x, z, 30)) return { d: 1e9, avall: 0, u: 0 }; let m = 1e9, k = 0, u = 0, n = PRESA.P.length - 1;
    for (let i = 0; i < n; i++) { const a = PRESA.P[i], b = PRESA.P[i + 1], q = seg(a, b, x, z), l = presaS[i + 1] - presaS[i]; if (q.d < m) { m = q.d; k = q.k; let t = q.t; if (!i && t === 0 || i === n - 1 && t === 1) t = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (l * l); u = presaS[i] + l * t; } }
    return { d: m, avall: k > 0 ? -m : m, u };
  };
  /** Torrente que entra en el lago: { d: m al eje, y: cota del agua } o nulo. */
  const riera = suau(RIERA.P, 3), rieraB = caixa(riera), rieraDe = (x, z) => { if (!inR(rieraB, x, z, 40)) return null; let m = 1e9, y = 0; for (let i = 0; i < riera.length - 1; i++) { const q = seg(riera[i], riera[i + 1], x, z); if (q.d < m) { m = q.d; y = lerp(riera[i][2], riera[i + 1][2], q.t); } } return m < 40 ? { d: m, y } : null; };
  /** m al borde del agua abierta mas cercana (negativo: dentro). */
  const forat = (x, z) => { let m = 1e9; for (const [a, b, r] of AIGUA) m = Math.min(m, Math.hypot(x - a, z - b) - r); return m; };
  const torrB = caixa(TORRENT), torr = (x, z) => { if (!inR(torrB, x, z, 60)) return null; let m = 1e9, y = 0; for (let i = 0; i < TORRENT.length - 1; i++) { const q = seg(TORRENT[i], TORRENT[i + 1], x, z); if (q.d < m) { m = q.d; y = lerp(TORRENT[i][2], TORRENT[i + 1][2], q.t); } } return m < 60 ? { d: m, y } : null; };
  /** Garganta: 1 en el lecho, 0 en el borde. */
  const gorge = (x, z) => { const t = torr(x, z); return t ? 1 - smoothstep(6, 30 + 8 * fbm(x / 22, z / 22, 3, 23), t.d) : 0; };

  /** Terreno sin carretera ni obra: relieve real corrido, con las olas de la nieve venteada. */
  function vessant(x, z) {
    let h = pla(x, z); const n = fbm(x / 42, z / 42, 4, 9); h += 1.1 * n + 0.28 * fbm(x / 9 + 0.3 * n, z / 15, 3, 12);
    const t = torr(x, z); if (t) { const v = t.d + 5 * fbm(x / 14, z / 14, 3, 25) * smoothstep(4, 12, t.d); h = Math.min(h, t.y + 1.4 * smoothstep(3, 9, v) + 1.55 * Math.max(0, v - 8) + 12 * smoothstep(12, 17, v)); }
    const r = rieraDe(x, z); if (r) h = lerp(h, Math.max(h, r.y + 0.7 + 0.03 * r.d), smoothstep(40, 20, r.d)); // el hoyo que el modelo de elevaciones tiene aqui quedaba por debajo del lago
    return h;
  }
  const ARCEN = 2.6;
  /** Alto (m) del muro de nieve en s, con la cresta ondulada; 0 en los huecos. */
  const murAt = (s, side) => { const f = wrapS(s) / E.DS, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f), k = side < 0 ? 0 : 1, g = (q) => murs[k][q] * obert[q + (k ? N : 0)], M = lerp(g(i), g(j), t); return M * (1 + 0.15 * fbm(s / 7, side * 9.3, 3, 61)); };
  /** Perfil junto a la calzada: arcen barrido, muro de nieve de la quitanieves y, detras, enlace con la ladera. */
  function vora(x, z, p, a, h) {
    const k = p.lat < 0 ? 0 : 1, e = a - ARCEN - (E_ACERA(p.s) ? 2.6 : 0), A = ample[k][p.i]; if (e <= 0) return p.y - 0.02;
    const dh = Math.abs(h - p.y), F = Math.min(A, 5 + 1.7 * dh); let y = lerp(p.y - 0.02, h, smoothstep(0, Math.max(3, F), e));
    const T = murAt(p.s, p.lat); if (T > 0.05) { // los altos son un corte a plomo que dibuja obra_nuria.js: aqui el terreno sube por detras, escondido bajo la cresta
      const q = smoothstep(0.75, 1.0, T), g0 = 1.55 * q, g = lerp(1.1 + T, 2.5, q), amp = 1.4 + 1.5 * T, w = p.y + (T - 0.22 * q) * smoothstep(g0, g, e) - 0.02; y = Math.max(y, lerp(w, y, smoothstep(g + amp, g + amp + 3 + 2.4 * T, e))); }
    return y;
  }
  const E_ACERA = (s) => inRange(s, ZONES.plaza);
  /** Cuanto manda el cerro del mirador (tunel entero, con sus bocas): 0..1 */
  const turo = (p) => { if (!inRange(p.s, ZONES.tunel, 16) || p.dist > 60) return 0; const r = ZONES.tunel, l = wrapS(r[1] - r[0]), d = wrapS(p.s - r[0] + 16) - 16; return smoothstep(-13, -3, Math.min(d, l - d)); };
  /** Cota del cerro sobre el tunel: nunca menos de lo que tapa la boveda. */
  const cim = (x, z, p, h) => { const r = ZONES.tunel, l = wrapS(r[1] - r[0]), d = clamp(wrapS(p.s - r[0] + 16) - 16, 0, l), di = Math.min(d, l - d), dom = p.y + 13 + Math.min(12, 0.5 * di) - 0.018 * p.lat * p.lat + 2.5 * fbm(x / 13, z / 13, 3, 67); return Math.max(h, dom); };

  const _n = {}, _p = {}, _d = {};
  /** Terreno con la carretera explanada, pero con el cerro del tunel entero y sin nada construido. */
  function natural(x, z, p) {
    const h = vessant(x, z), a = dist(p) - p.hw, T = turo(p); if (p.dist > 95) return h;
    const pont = inner(p.s, ZONES.puente, 9); let y = T < 1 ? vora(x, z, p, a, h) : h;
    if (pont > 0) y = lerp(y, Math.min(h, p.y - 1.9 + 1.5 * Math.max(0, a - 3.6)), pont); // nada asoma por el borde del puente
    return T > 0 ? lerp(y, cim(x, z, p, h), T) : y;
  }
  /** Altura del terreno SIN la zanja del tunel. */
  const naturalHeight = (x, z) => natural(x, z, project(x, z, _n));

  // --- lo construido
  const LL = Object.values(SOLARS);
  /** Suelo llano de un solar: su cota, o NaN fuera. */
  function terraceAt(x, z) { for (const r of LL) if (inR(r, x, z)) return r.y; return NaN; }
  /** Delante de los porches: patios llanos a los lados, escalinatas (rampa lisa) y, en medio, el monticulo nevado de la iglesia. NaN fuera. */
  function monticle(x, z, h) {
    if (z < 8 || z > 62 || x < -52 || x > 50) return NaN; const T0 = TERRASSA.y;
    const front = lerp(T0, h, smoothstep(10, 44, z)), cx = 1.5, r = Math.abs(x - cx), dom = lerp(front, h, smoothstep(9, 17 + 0.5 * z, r) * smoothstep(8, 12, z)); let y = lerp(dom, h, smoothstep(44, 60, z));
    for (const p of PATIS) { const d = Math.hypot(Math.max(p.x0 - x, 0, x - p.x1), Math.max(0, z - p.z1)); if (d < 9) y = lerp(p.y, y, smoothstep(0.2, 9, d)); }
    for (const g of GRADES) { const d = Math.hypot(Math.max(g.x0 - x, 0, x - g.x1), Math.max(0, z - g.z1)); if (d < 3) y = lerp(lerp(T0, g.y, clamp((z - g.z0) / (g.z1 - g.z0), 0, 1)) - 0.12, y, smoothstep(0.3, 3, d)); }
    return y;
  }
  /** Terreno alrededor de lo construido: taludes de los solares, plataforma de la via, caminos, orilla del lago y presa. */
  function voltant(x, z, h, p) {
    const a = dist(p) - p.hw, fora = smoothstep(ARCEN - 0.6, ARCEN + 3, a - (E_ACERA(p.s) ? 2.6 : 0));
    if (x < -150 && x > -300 && z < 280) { // la ribera de poniente no baja nunca del hielo (el relieve crudo hace alli una hoya sin salida): falsa llana del lago a la carretera
      const d = llac(x, z, 60), f = LLAC_Y + 0.35 + 0.08 * Math.min(d, 60) + 0.45 * fbm(x / 15, z / 15, 3, 72), t = clamp(0.5 + (h - f) / 3, 0, 1); if (d > 0) h = lerp(h, lerp(f, h, t) + 1.5 * t * (1 - t), smoothstep(ARCEN - 0.4, ARCEN + 1, a) * smoothstep(-150, -200, x) * smoothstep(276, 260, z)); }
    const pi = pista(x, z); if (pi && pi.d < 9) h = lerp(h, lerp(pi.y, h, smoothstep(0, 9, pi.d)), fora);
    const q = drecera(x, z); if (q && q.d < 8) h = lerp(h, lerp(q.y + (q.q.id === 'llac' && q.y < 100.2 ? 0 : 0.05 * fbm(x / 3, z / 3, 2, 45)), h, smoothstep(0, 8, q.d)), smoothstep(1.2, 3.4, a));
    { const r = rieraDe(x, z); if (r && r.d < 6) h = lerp(h, lerp(r.y - 0.4, Math.max(h, r.y + 0.35), smoothstep(RIERA.half + 0.1, 5, r.d)), fora); }
    { // el fondo queda medio metro por debajo del hielo y la orilla nevada lo corta en una linea limpia; donde el agua esta abierta, un pozo que ahoga
      const d = llac(x, z); if (d < 16) {
        const o = d + 0.5 * fbm(x / 5, z / 5, 2, 71), b = LLAC_Y + 0.28 * smoothstep(-0.2, 1.4, o) - 0.55 * smoothstep(0.1, -1.6, o), c = clamp((d - 1) / clamp(1.9 * Math.abs(h - LLAC_Y), 6, 15), 0, 1), L = d < 1 ? b : lerp(b, h, lerp(c, smoothstep(0, 1, c), 0.4));
        h = lerp(h, d < -1 ? L - 2.6 * smoothstep(0.2, -1.8, forat(x, z)) : L, q && q.q.id === 'llac' && q.y > 100.3 ? fora * smoothstep(0, 6, q.d) : fora); } }
    { // pozo al pie de la presa, solo entre estribos; en las puntas la roca sube hasta la pasarela
      const r = presa(x, z); if (r.d < 26) {
        const k = smoothstep(-0.5, 2.5, Math.min(r.u, presaL - r.u)); if (r.avall > 0.2 && k > 0) h = lerp(h, lerp(Math.min(h, PRESA.peu + 0.4 * Math.max(0, r.d - 8)), h, smoothstep(9, 24, r.d)), k);
        if (k < 1 && r.d < 9) h = lerp(h, lerp(Math.max(PRESA.y + 0.1, h), h, smoothstep(3, 9, r.d)), 1 - k); } }
    { const m = monticle(x, z, h); if (m === m) h = m; }
    for (const r of LL) { if (r === TERRASSA && z > 8 && x > -52 && x < 50) continue; const d = outR(r, x, z); if (d < r.t) h = lerp(h, lerp(r.y, h, smoothstep(0.3, r.t, d)), fora); }
    { const v = viaDe(x, z), B = viaL[iBoca]; if (v.d < 11 && v.l < B - 0.5) { const o = v.l > B - 30 ? 3.4 : 4.6; h = lerp(h, v.d < 2.6 ? v.y - 0.28 : lerp(v.y - 0.28, h, smoothstep(2.6, h > v.y ? o + 1 + 0.55 * (h - v.y) : 8, v.d)), a > 0.6 ? 1 : 0); } // balasto 28 cm por debajo del carril; en los pasos a nivel manda la calzada
      else if (v.d < 4.6 && v.l < B + TREN.fals + 1) h = lerp(v.y - 0.34, h, smoothstep(2.9, 4.5, v.d)); } // zanja del falso tunel: la tapan sus muros y su losa
    { const s1 = ZONES.tunel[1] - 7 + GALERIA, l = -p.lat; if (l > 0 && l < 44 && p.dist < 44 && p.s > ZONES.tunel[1] - 9 && p.s < s1 + 14) { // nieve del monte tras el muro de la galeria, hasta la losa: separada de la cara, que los triangulos del terreno no la crucen
      const e = Math.max(0, p.s - s1 + 1), w = l - p.hw - 0.12 * e - 1.5 * smoothstep(3, 0, e); h = Math.max(h, p.y + (6.5 - 0.82 * e) * smoothstep(1.75, 2.7, w) - 0.46 * Math.max(0, w - 4.5) - 0.02); } }
    return h;
  }
  /** Tras el muro de la terraza el suelo baja antes de llegar: a un metro por celda, si no, el talud tapa el muro (encima va la acera de obra). */
  const fossat = (x, z) => { if (z > 6.9 && z < 8.1) for (const p of PATIS) if (x > p.x0 && x < p.x1) return p.y - 0.4; return NaN; };
  const terrace = (x, z, h, p) => { const f = fossat(x, z); if (f === f) return f; const y = terraceAt(x, z); return y === y ? y : voltant(x, z, h, p); };
  const tapat = () => false;
  const detailAt = (x, z) => { if (viaDe(x, z).d < 9 || (drecera(x, z)?.d ?? 9) < 5 || LL.some((r) => inR(r, x, z, 5)) || presa(x, z).d < 16 || (rieraDe(x, z)?.d ?? 9) < 6 || (z > 6 && z < 40 && x > -50 && x < 48) || forat(x, z) < 3 || galeria(x, z)) return 1; const d = llac(x, z); return d > -3 && d < 9 ? 1 : 0; };
  const galeria = (x, z) => { const p = project(x, z, _d); return p.dist < 14 && p.s > ZONES.tunel[1] - 9 && p.s < ZONES.tunel[1] + GALERIA + 3; };
  /** Explanacion. El perfil de la calzada ya esta en natural(); aqui, la zanja del tunel y sus bocas. */
  function heightAt(x, z) {
    const p = project(x, z, _p); let n = natural(x, z, p); if (p.dist > 95) return terrace(x, z, n, p);
    if (turo(p) > 0) { const inT = inner(p.s, ZONES.tunel, 6), dh = Math.max(0, n - p.y), e = p.hw + lerp(ARCEN, 2.0, inT), f = lerp(1 + 0.24 * dh, 1.2, inT); n = lerp(p.y - 0.02, n, smoothstep(e, e + f, dist(p))); if (inT > 0.5 && dist(p) < e + f) return n; }
    return terrace(x, z, n, p);
  }
  function sidewalk(s) {
    if (inRange(s, ZONES.plaza)) return [4, 4];
    if (inRange(s, ZONES.puente)) return [1.6, 1.6];
    if (inRange(s, ZONES.tunel)) return [1.4, 1.4];
    return [0, 0];
  }
  const _q = {};
  /** Calzada de nieve pisada: de la vuelta de Eina a Les Creus. Abajo pasa la quitanieves y se ve el asfalto. 0..1 */
  const nevada = (s) => { const a = ZONES.eina[0], b = ZONES.baixada[1], l = wrapS(b - a), d = wrapS(s - a + 60) - 60; return d > l + 60 ? 0 : smoothstep(-10, 40, d) * smoothstep(l + 10, l - 60, d); };
  /** Fuera de la calzada pero en su sitio: hielo, atajos y pistas. Ahi ir por debajo de la carretera no es haberse caido. */
  const ferm = (x, z) => { const d = llac(x, z, 60); return d < 1 || d < 60 && !(z > 262 && x < -195) || senda(x, z); }; // del hielo y de sus orillas se sale rodando a cualquier parte; del barranco de la presa, no
  const senda = (x, z) => (drecera(x, z)?.d ?? 9) < 6 || (pista(x, z)?.d ?? 9) < 2;
  /** Tipo de superficie del SUELO en (x,z): clave de SURFACES. */
  function surfaceAt(x, z) {
    const p = project(x, z, _q), a = Math.abs(p.lat);
    if (p.dist < p.hw + 12) {
      if (a <= p.hw) return nevada(p.s) > 0.5 ? 'packed' : 'asphalt';
      const sw = sidewalk(p.s)[p.lat < 0 ? 0 : 1];
      if (sw && a <= p.hw + sw) return 'paving';
      if (!sw && a <= p.hw + 1.6) return 'packed';
    }
    if (llac(x, z) < -0.3) return 'ice';
    if (terraceAt(x, z) > 0 || (drecera(x, z)?.d ?? 9) < 0 || (pista(x, z)?.d ?? 9) < 0 || viaDe(x, z).d < 2.4) return 'packed';
    return normalAt(x, z, {}, 1.5).y < 0.72 ? 'rock' : 'snow';
  }

  // --- horizonte (solo al hornear): el de verdad, con el mismo corrimiento junto a la carretera
  let lluny = null;
  function farHeight(x, z) {
    lluny ??= abre(globalThis.NURIA_LLUNY); const m = Math.max(-560 - x, x - 780, -400 - z, z - 940), k = smoothstep(-60, 40, m); let h = (k < 1 ? mdt(x, z) * (1 - k) : 0) + (k > 0 ? lluny(x, z) * k : 0);
    h += reparteix(x, z) + 1.1 * fbm(x / 42, z / 42, 4, 9) * (1 - k); if (k > 0) h += k * (26 * (0.45 - Math.abs(fbm(x / 170, z / 170, 5, 55))) + 7 * fbm(x / 38, z / 38, 3, 56)) * smoothstep(150, 420, h); // crestas: lo que el modelo de 64 m no lleva
    return h < 20 ? 20 - 52 * (1 - Math.exp((h - 20) / 260)) : h; // el valle de abajo se va muy hondo: se comprime
  }
  const still = () => true, uplift = () => 0;
  /** Donde lo empinado es NIEVE cortada o amontonada y no roca: muros y bancales de la calzada, orilla del lago, taludes de los solares, trincheras de la via y bordes de pista. 0..1 */
  function neuTalus(x, z, p) {
    let k = p.dist < p.hw + 16 && !inRange(p.s, ZONES.tunel, 24) && !inRange(p.s, ZONES.puente, 14) && !inRange(p.s, ZONES.gorja) ? 1 - smoothstep(9, 16, p.dist - p.hw) : 0; if (k > 0.99) return 1;
    k = Math.max(k, (1 - smoothstep(12, 17, Math.abs(llac(x, z)))) * smoothstep(-2, -5, presa(x, z).avall < 1e8 ? presa(x, z).avall : -9)); const q = drecera(x, z), pi = pista(x, z), v = viaDe(x, z), r = rieraDe(x, z);
    if (q) k = Math.max(k, 1 - smoothstep(6, 11, q.d)); if (pi) k = Math.max(k, 1 - smoothstep(7, 12, pi.d)); if (v.l < viaL[iBoca] - 6) k = Math.max(k, 1 - smoothstep(8, 12, v.d)); if (r) k = Math.max(k, 1 - smoothstep(7, 12, r.d)); if (x > -56 && x < 54 && z > 0 && z < 66) k = 1;
    for (const o of LL) if (o !== RIBA) { const d = outR(o, x, z); if (d < o.t + 6) k = Math.max(k, 1 - smoothstep(o.t, o.t + 6, d)); } return k;
  }
  /** Mascaras: [pisada, 0, roca (0: por empinado que sea, es nieve), borde de carretera, sierra]. */
  function masks(x, z, g, out) {
    const p = g.p, n = fbm(x / 22, z / 22, 3, 88); let near = 0, tr = 0;
    if (!g.far) {
      if (!g.lid && p.dist < p.hw + 9) { const a = Math.abs(p.lat) - p.hw - sidewalk(p.s)[p.lat < 0 ? 0 : 1]; near = 1 - smoothstep(0.6, 3 + n * 1.5, a); }
      const q = drecera(x, z), pi = pista(x, z); if (q && q.q.id !== 'llac') tr = 1 - smoothstep(-1, 1.5, q.d); if (pi) tr = Math.max(tr, 1 - smoothstep(-1, 2 + n, pi.d)); for (const r of LL) tr = Math.max(tr, 1 - smoothstep(0, 4 + 3 * n, outR(r, x, z))); const v = viaDe(x, z); tr = Math.max(tr, 1 - smoothstep(2.5, 4.5, v.d)); if (p.dist < p.hw + 8) tr = Math.max(tr, near);
    }
    out[0] = tr; out[1] = 0; out[2] = g.far || g.lid ? 1 : 1 - neuTalus(x, z, p); out[3] = near; out[4] = g.far ? 1 : smoothstep(85, 135, p.dist); return 200;
  }
  /** Donde no se planta nada de radio R: lo construido con aire alrededor, la via, los caminos, el lago y el corredor de los cables. */
  function keep(x, z, R = 0) {
    if (LL.some((r) => outR(r, x, z) < R + 4) || viaDe(x, z).d < R + 6 || (drecera(x, z)?.d ?? 99) < R + 2.5 || (pista(x, z)?.d ?? 99) < R + 3 || llac(x, z) < R + 2 || presa(x, z).d < R + 6 || (rieraDe(x, z)?.d ?? 99) < R + 3 || PATIS.some((r) => outR(r, x, z) < R + 1) || GRADES.some((r) => outR(r, x, z) < R + 1.5) || (torr(x, z)?.d ?? 99) < R + 5) return true;
    return seg(CABLE.a, CABLE.b, x, z).d < R + 5 || seg(CADIRES.a, CADIRES.b, x, z).d < R + 7;
  }
  const LLOC = {
    ...SOLARS, SOLARS, LLAC, LLAC_Y, PRESA, presaL, AIGUA, TORRENT, CABLE, CADIRES, BOCA_TREN, PISTES, PATIS, GRADES,
    /** Agua abierta: aigua(x, z) -> cota del agua, o nulo donde aguanta el hielo (ahi se cae el coche: no hay suelo hasta 3 m mas abajo). forat: m al borde. */
    aigua: (x, z) => (forat(x, z) < -0.3 ? LLAC_Y : null), forat, RIERA: { half: RIERA.half, pts: riera }, riera: rieraDe,
    MUR, murAt, puntaBoca: [5.5, 20], railBoca: [0.5, 8], llom: true, TREN, BALAST, ANDANA, galeria: [ZONES.tunel[1] - 7, ZONES.tunel[1] - 7 + GALERIA],
    /** Orilla del lago, junto a la via: barandilla de troncos en vez de quitamiedos. */
    fusta: (s) => inRange(s, ZONES.llac, 30) && !inRange(s, ZONES.tunel, 34) || inRange(s, ZONES.balco) || inRange(s, ZONES.riba) || inRange(s, ZONES.estacio) || inRange(s, ZONES.plaza),
    VIA: via, viaL, viaBoca: viaL[iBoca], via: viaDe, viaAt, PASSOS, dreceres, drecera, pistes, pista, obertures, llac, presa, torr, gorge, nevada,
    mur: (s, side) => { const i = wrapI(Math.round(s / E.DS)); return murs[side < 0 ? 0 : 1][i] * obert[i + (side > 0 ? N : 0)]; },
    subsol: (x, z, h) => h, tapat, volat: () => false, keep, tall: () => 0,
  };
  return { LLOC, naturalHeight, heightAt, terraceAt, terrace, detailAt, sidewalk, surfaceAt, ferm, farHeight, still, uplift, masks };
}
