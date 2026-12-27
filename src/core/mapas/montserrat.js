// Montserrat: recta junto al monasterio, subida a las agujas y arco de roca, herraduras de Santa Cecilia, cornisa sobre
// el valle, viaducto del torrente, Santa Cova, tunel bajo Sant Miquel y vuelta. Definicion de mapa para core/track.js
// (ver docs/CONTRATO.md, "Mapas"). JS puro.
// Ejes: +X hacia el noreste (sentido de carrera en la recta), +Z hacia el valle (sureste, por donde sale el sol), como en el
// sitio real. Las cotas son relativas: la plaza esta a 129 m y el fondo del valle a unos 7.
import { fbm, clamp, lerp, smoothstep } from '../noise.js';

/** x, y, z, semiancho de calzada */
const CP = [
  [-300, 118.4, -46, 7.5], [-200, 119.6, -44, 8], [-80, 120, -44, 8], [60, 120.2, -44, 8], [190, 121.4, -47, 7.5],
  [290, 125, -84, 7], [365, 131, -148, 6.5], [435, 137, -212, 6.5], [520, 143, -258, 6.5], [612, 147, -254, 6.5],
  [686, 146, -198, 6.5], [698, 140.5, -122, 6.5], [640, 134.5, -72, 7], [566, 129.5, -46, 7.5], [538, 125, 2, 7.5],
  [588, 119.5, 40, 7], [664, 114, 52, 7], [712, 108, 98, 7.5], [676, 102, 146, 7.5], [584, 95.5, 162, 6.5],
  [470, 89.5, 140, 6.5], [355, 84, 156, 6.5], [235, 79, 134, 6.5], [110, 76.5, 100, 6.5], [-5, 75.5, 96, 6.5], [-120, 75.5, 126, 6.5],
  [-232, 76, 150, 6.5], [-345, 77, 138, 6.5], [-455, 79, 120, 6.5], [-550, 82.5, 122, 7], [-640, 88, 100, 7.5], [-690, 94, 38, 7.5],
  [-650, 100, -22, 7], [-570, 105, -34, 7], [-495, 109.5, -8, 7], [-415, 113.5, -14, 7],
];

/** Plano del recinto. Cada solar es { x0, x1, z0, z1, y }: suelo llano construido (los bordes son escalones: los tapan muros y edificios). */
const PLAZA = { x0: -190, x1: -58, z0: -138, z1: -62, y: 129 };          // placa de Santa Maria, 9 m por encima de la carretera
const ATRI = { x0: -58, x1: -4, z0: -110, z1: -74, y: 129 };            // cuerpo de la fachada y atrio, a cota de plaza
const RECINTE = { x0: -58, x1: 212, z0: -118, z1: -50 };                 // torre, cuerpo sur, iglesia, abside y celdas: a cota de carretera
const GRADES = { x0: -208, x1: -58, z0: -62, z1: -50 };                  // al pie del muro de la placa: gradas y acera ancha, a cota de carretera
const ESCALA = { x0: -126, x1: -108, z0: -78, z1: -58 };                   // escalinata de la plaza a la acera
const PUJADA = { a: [-300, -58], b: [-272, -68], c: [-190, -74], half: 5 }; // rampa de coches a la plaza
const MIRADOR = { x0: 204, x1: 266, z0: -36, z1: 8, y: 121.2 };          // mirador dels Apostols y restaurante
const AERI = { x0: -6, x1: 26, z0: 14, z1: 38, y: 106 };                 // estacion superior del Aeri
const COVA = { x0: -262, x1: -218, z0: 100, z1: 128, y: 79 };            // capilla de la Santa Cova, junto a la cornisa
const CECILIA = { x0: 604, x1: 650, z0: -26, z1: 16, y: 124.5 };         // Santa Cecilia, entre las herraduras
/** Plataforma del cremallera: eje [x, z, y] con 4,5 m a cada lado. La estacion ocupa el primer tramo. */
const VIA = [[-170, -6, 112], [-60, -4, 111.5], [40, 2, 110], [140, 14, 107], [240, 34, 102.5], [330, 58, 98]];
/** Atajos de tierra: eje [x, z] de calzada a calzada (las cotas de los extremos salen de ella) y semiancho. salto: lomo a mitad de bajada (m). */
const DRECERES = [
  { id: 'cecilia', half: 4.4, salto: 0.8, P: [[610, -65], [595, -56], [589, -40], [588, -20], [588, 0], [591, 24], [597, 36], [612, 44]] }, // por delante de Santa Cecilia
  { id: 'tallafoc', half: 4.4, salto: 1.0, P: [[648, 47], [660, 53], [663, 68], [659, 90], [653, 114], [647, 134], [638, 149], [620, 158]] }, // cortafuegos de la segunda herradura
];
/** Arco de roca sobre la carretera (Roca Foradada): punto del trazado mas cercano. */
const ARC = [560, -262];
/** Creu de Sant Miquel, en lo alto del espolon del tunel. */
const CREU = [-470, 128];

export default {
  id: 'montserrat', mar: false, CP,
  /** Direccion hacia el sol: primera hora, sobre el valle y un poco al sur. Da en la torre, en la fachada y en las agujas. */
  sol: [-0.46, 0.31, 0.79],
  /** caixa: la zona de cerca, |x| < x y z0 < z < z1; fuera, el relieve se guarda con menos detalle. */
  horneado: { FILE: 'montserrat.bin', LIGHT: 'movil/montserrat.bin', caixa: { x: 760, z0: -300, z1: 180 } }, filas: 1024,
  fachadas: 'plaza', roca: 'conglomerado',
  /** Lo que solo tiene este mapa: obra propia, agujas, tunel de roca viva, mar de nubes, ambiente sonoro, fondo del plano y senyeras. */
  obra: 'montserrat', agulles: true, cova: true, nubes: true, so: 'montserrat', carta: 'montserrat', senyera: true,
  /** Pretil bajo de mamposteria en vez de quitamiedos, junto a la Santa Cova. */
  pretil: { side: -1, a: [-196, 145], b: [-318, 142] },
  aceras: [['plaza', 5, 5], ['puente', 1.6, 1.6], ['tunel', 1.4, 1.4]],
  pasos: [90, 210, 330, 450],
  BOUNDS: { minX: -880, maxX: 900, minZ: -560, maxZ: 460 },
  /** Meta: delante de la plaza, con la torre al fondo. */
  start: [-150, -44],
  zones: (sNear) => ({
    plaza: [sNear(-290, -46), sNear(212, -50)],          // recta del monasterio
    agujas: [sNear(212, -50), sNear(694, -180)],         // subida entre agujas y arco de roca
    herraduras: [sNear(694, -180), sNear(600, 161)],     // Santa Cecilia
    cornisa: [sNear(600, 161), sNear(190, 123)],
    puente: [sNear(160, 113), sNear(-62, 108)],          // viaducto del torrente de Santa Maria
    cova: [sNear(-62, 108), sNear(-372, 133)],
    tunel: [sNear(-372, 133), sNear(-530, 121)],         // bajo la Creu de Sant Miquel
    vuelta: [sNear(-530, 121), sNear(-290, -46)],
  }),
  create,
};

/** Junto a la calzada, por puntos del eje [x, z, izquierda, derecha]: + alto del desmonte de roca, - caida del terreno (m). El precipicio de
 *  la cornisa va aparte (edgeZ): ahi se pone 0. */
const TALLS = [
  [-300, -46, 0, 0], [-240, -46, 0, 0], [205, -48, 0, 0], [232, -57, 5, 0], [262, -70, 7, -1], [300, -92, 8, -6], [365, -148, 9, -8], [435, -212, 10, -9],
  [500, -250, 8, -4], [560, -262, 7, -2], [612, -254, 7, -4], [660, -226, 5, -5], [688, -192, -3, 2], [698, -122, -10, 6], [676, -96, -10, 7], [640, -72, -5, 7],
  [590, -56, -2, 6], [560, -42, 0, -2], [540, -14, 1, -9], [540, 14, 1, -10], [560, 34, 3, -9], [620, 45, 4, -8], [664, 52, 3, -6], [700, 76, -10, -2],
  [712, 98, -13, -1], [700, 128, -11, 2], [668, 149, 0, 5], [584, 162, 0, 7], [520, 149, 0, 8], [470, 140, 0, 10], [355, 156, 0, 11], [235, 134, 0, 8],
  [160, 113, 0, 5], [40, 94, 0, 0], [-62, 108, 0, 4], [-130, 129, 0, 8], [-190, 144, 0, 6], [-222, 149, 0, 0], [-262, 150, 0, 0], [-300, 145, 0, 7], [-372, 133, 0, 9],
  [-450, 120, 0, 9], [-540, 122, 0, 9], [-600, 114, 0, 9], [-645, 97, -3, 7], [-684, 60, -10, 4], [-688, 20, -9, 3], [-668, -8, -2, 1], [-640, -25, 6, -5], [-570, -34, 9, -9],
  [-495, -8, 8, -10], [-415, -14, 9, -8], [-350, -32, 6, -6], [-315, -43, 2, -3],
];

/** E: motor del trazado. Devuelve el terreno propio de este mapa. */
function create(E) {
  const { ZONES, S, N, BOUNDS: B, inRange, inner, project, normalAt } = E;
  /** Interpolacion suave por tramos: P = [[x, v], ...]. */
  const curve = (P, x) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x < P[i][0]) return lerp(P[i - 1][1], P[i][1], smoothstep(P[i - 1][0], P[i][0], x)); return P.at(-1)[1]; };
  // --- desmonte (+) o caida (-) en cada muestra del eje, a izquierda [0] y derecha [1]
  const wrapI = (i) => ((i % N) + N) % N, tall = [new Float32Array(N), new Float32Array(N)];
  {
    const K = TALLS.map(([x, z, a, b]) => [project(x, z, {}).i, a, b]).sort((a, b) => a[0] - b[0]), n = K.length;
    for (let j = 0; j < n; j++) { const [i0, a0, b0] = K[j], [i1, a1, b1] = K[(j + 1) % n], l = wrapI(i1 - i0); for (let k = 0; k < l; k++) { const t = smoothstep(0, l, k), i = wrapI(i0 + k); tall[0][i] = lerp(a0, a1, t); tall[1][i] = lerp(b0, b1, t); } }
  }
  // --- hasta donde manda cada tramo de carretera: la mitad del hueco con el siguiente (o el centro de la curva), por lado
  const ample = [new Float32Array(N), new Float32Array(N)];
  {
    const q = {}, st = 4, n = Math.floor(N / st);
    for (const k of [0, 1]) {
      const raw = new Float32Array(n), side = k ? 1 : -1;
      for (let j = 0; j < n; j++) { const i = j * st; let L = 14; for (; L < 56; L += 3) if (project(S.x[i] - S.tz[i] * side * L, S.z[i] + S.tx[i] * side * L, q).dist < L - 1.2) break; raw[j] = L; }
      for (let j = 0; j < n; j++) { let a = 0; for (let m = -4; m <= 4; m++) { let v = 1e9; for (let u = -3; u <= 3; u++) v = Math.min(v, raw[(j + m + u + n) % n]); a += v; } raw[j] = raw[j] < 0 ? 0 : raw[j]; for (let u = 0; u < st; u++) ample[k][wrapI(j * st + u)] = clamp(a / 9 - S.hw[j * st] - 5, 4, 38); }
      for (let i = n * st; i < N; i++) ample[k][i] = ample[k][n * st - 1];
    }
  }
  // --- campo de cotas: la altura de la carretera, con su desmonte o su caida, extendida a todo el mapa (media ponderada), para que
  // la ladera entre dos tramos enlace uno con otro. Rejilla de 10 m.
  const G = 10, W = Math.ceil((B.maxX - B.minX) / G) + 2, H = Math.ceil((B.maxZ - B.minZ) / G) + 2, field = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = B.minX + i * G, z = B.minZ + j * G; let a = 0, w = 0;
    for (let k = 0; k < N; k += 10) { const u = x - S.x[k], v = z - S.z[k], d2 = u * u + v * v, q = 1 / (d2 * d2 + 4e4), lat = v * S.tx[k] - u * S.tz[k]; a += q * (S.y[k] + (lat < 0 ? tall[0][k] : tall[1][k]) * Math.min(1, Math.abs(lat) / 14)); w += q; }
    field[j * W + i] = a / w;
  }
  const roadField = (x, z) => { const X = clamp((x - B.minX) / G, 0, W - 1.001), Z = clamp((z - B.minZ) / G, 0, H - 1.001), i = X | 0, j = Z | 0, u = X - i, v = Z - j, o = j * W + i; return lerp(lerp(field[o], field[o + 1], u), lerp(field[o + W], field[o + W + 1], u), v); };

  const FOOT = [[-880, -150], [-700, -120], [-560, -112], [-420, -118], [-300, -146], [-200, -156], [-60, -152], [120, -146], [230, -150], [300, -205], [380, -262], [470, -318], [580, -330], [700, -300], [800, -235], [900, -190]];
  /** Pie de la pared de roca: con z menor empieza la muralla. */
  const footZ = (x) => curve(FOOT, x) + 7 * Math.sin(x / 31) + 9 * fbm(x / 60, 4.2, 2, 14);
  /** Alto de la muralla 0..1: serrats separados por canales con bosque. El mayor, detras del monasterio. */
  const mass = (x) => clamp(0.62 + 0.55 * Math.exp(-(((x - 70) / 190) ** 2)) + 0.40 * Math.exp(-(((x - 560) / 150) ** 2)) + 0.28 * Math.exp(-(((x + 560) / 130) ** 2)) - 0.62 * Math.exp(-(((x - 318) / 34) ** 2)) - 0.52 * Math.exp(-(((x + 285) / 42) ** 2)) + 0.30 * fbm(x / 90, 2.2, 3, 33), 0.12, 1.25);
  /** Borde de arriba de la carretera alta: desde ahi la ladera sube hasta el pie de la muralla. */
  const ALTA = [[-880, 10], [-760, 0], [-690, -30], [-640, -44], [-570, -52], [-495, -26], [-415, -32], [-300, -64], [-200, -62], [190, -64], [290, -102], [365, -166], [435, -230], [520, -276], [612, -272], [686, -216], [740, -150], [800, -100], [900, -60]];

  // --- borde del precipicio: a tantos metros del eje de la carretera baja. En tres tramos el cortado queda a 6 m del asfalto.
  const X0 = -692, X1 = 690, LOW = new Float32Array(Math.ceil((X1 - X0) / 4) + 1);
  {
    const a = new Float32Array(LOW.length).fill(-1e9); for (let i = 0; i < N; i++) if (S.x[i] > X0 && S.x[i] < X1) { const k = (S.x[i] - X0) / 4, j = Math.round(k); if (S.z[i] > a[j]) a[j] = S.z[i]; }
    for (let j = 1; j < a.length; j++) if (a[j] < -1e8) a[j] = a[j - 1]; for (let j = a.length - 2; j >= 0; j--) if (a[j] < -1e8) a[j] = a[j + 1];
    for (let j = 0; j < a.length; j++) { let m = 0; for (let k = -2; k <= 2; k++) m += a[clamp(j + k, 0, a.length - 1)]; LOW[j] = m / 5; }
  }
  const lowZ = (x) => { const k = clamp((x - X0) / 4, 0, LOW.length - 1.001), j = k | 0; return lerp(LOW[j], LOW[j + 1], k - j); };
  const MARGE = [[-690, 24], [-660, 17], [-620, 12.6], [-580, 12.6], [-545, 20], [-455, 33], [-395, 24], [-345, 22], [-300, 14], [-275, 12.4], [-205, 12.4], [-180, 14], [-130, 25], [-62, 23], [40, 26], [130, 24], [200, 22], [262, 20], [300, 12.6], [400, 12.4], [430, 14], [480, 25], [530, 24], [565, 14], [610, 13], [650, 15], [690, 20]];
  const RACO = { o: [[-880, -14], [-800, 22], [-750, 52], [-716, 72], [X0, lowZ(X0) + MARGE[0][1]]], e: [[X1, lowZ(X1) + MARGE.at(-1)[1]], [712, 134], [736, 104], [756, 66], [790, 18], [840, -36], [900, -84]] };
  /** Borde del precipicio, por fuera de la cornisa: tabla cada 2 m, con el coseno de su giro para medir distancias de verdad en las esquinas. */
  const VORA = new Float32Array(903), GIR = new Float32Array(903);
  for (let i = 0; i < 903; i++) { const x = -902 + i * 2, m = curve(MARGE, x), k = clamp((m - 11) / 14, 0.10, 1), z = x < X0 ? curve(RACO.o, x) : x > X1 ? curve(RACO.e, x) : lowZ(x) + m; VORA[i] = z + k * (3 * Math.sin(x / 19) + 6 * fbm(x / 40, 0.5, 2, 12)); }
  for (let i = 0; i < 903; i++) { const a = Math.max(0, i - 6), b = Math.min(902, i + 6); GIR[i] = 1 / Math.hypot(1, (VORA[b] - VORA[a]) / (2 * (b - a))); }
  // lejos del borde, distancia a su linea en una rejilla de 12 m (medida en z se abriria en abanico en las esquinas)
  const DW = 201, DH = 91, DG = new Float32Array(DW * DH); for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) { const x = i * 12 - 1200, z = j * 12 - 300; let m = 1e9; for (let k = -300; k <= 1200; k += 4) { const u = -902 + k * 2 - x, v = VORA[clamp(k, 0, 902)] - z, d = u * u + v * v; if (d < m) m = d; } DG[j * DW + i] = Math.sqrt(m); }
  const lluny = (x, z) => { const cx = clamp(x, -1200, 1199.9), cz = clamp(z, -300, 779.9), X = (cx + 1200) / 12, Y = (cz + 300) / 12, i = X | 0, j = Y | 0, u = X - i, v = Y - j, o = j * DW + i; return lerp(lerp(DG[o], DG[o + 1], u), lerp(DG[o + DW], DG[o + DW + 1], u), v) + Math.hypot(x - cx, z - cz); };
  const tab = (A, x) => { const k = clamp((x + 902) / 2, 0, 901.999), i = k | 0; return lerp(A[i], A[i + 1], k - i); }, edgeZ = (x) => tab(VORA, x);
  /** Torrente de Santa Maria: garganta que baja del recinto y pasa bajo el viaducto. 0..1 */
  const gorge = (x, z) => { const c = 50 + 9 * Math.sin(z / 60) + 0.05 * (z - 90), w = lerp(26, 88, smoothstep(40, 105, z)) * (1 + 0.16 * fbm(z / 24, x > c ? 3 : 8, 2, 23)); return smoothstep(36, 70, z) * (1 - smoothstep(w * 0.16, w, Math.abs(x - c))); };
  const floorY = (x, z) => 7 + 5 * fbm(x / 260, z / 260, 3, 71);
  /** Espolon de Sant Miquel, por donde pasa el tunel: domo de roca con la cima llana (0..1). */
  const hill = (x, z) => { const u = Math.max(0, Math.abs(x + 452) - 46), d = z - 124, v = Math.max(0, d > 0 ? d - 10 : (-d - 8) * 0.72); if (u > 66 || v > 66) return 0; const r = Math.hypot(u, v) + 9 * fbm(x / 19, z / 19, 3, 65) + 13 * fbm(x / 52, z / 52, 2, 68); return 0.45 * (1 - smoothstep(26, 44, r)) + 0.55 * (1 - smoothstep(4, 30, r)); };
  const HILL = 40;

  /** Plataforma del cremallera en x: { z, y } (el trazado avanza siempre hacia +x). */
  const viaAt = (x) => { let i = 0; while (i < VIA.length - 2 && x > VIA[i + 1][0]) i++; const t = clamp((x - VIA[i][0]) / (VIA[i + 1][0] - VIA[i][0]), 0, 1); return { z: lerp(VIA[i][1], VIA[i + 1][1], t), y: lerp(VIA[i][2], VIA[i + 1][2], t) }; };
  /** Estratos: bancos de roca a nivel, siempre a las mismas cotas, con rellanos de bosque entre uno y otro. */
  const BANC = 17, estrats = (y) => { const v = y / BANC - 0.12, k = Math.floor(v), u = v - k, s = u < 0.68 ? 0.34 * (u / 0.68) : lerp(0.34, 1, smoothstep(0.67, 0.84, u) * 0.93 + 0.07 * (u - 0.68) / 0.32); return BANC * (k + s + 0.12); };

  /** Ladera sin carretera, precipicio ni garganta. a: metros al borde de la calzada mas cercana. */
  function ladera(x, z, a) {
    let h = roadField(x, z); const n = fbm(x / 46, z / 46, 4, 9), alta = curve(ALTA, x) - z;
    if (alta > 0) h += 0.25 * alta + 5 * smoothstep(8, 30, alta) * fbm(x / 70, z / 40, 3, 17);
    // rellano detras del recinto, a cota de placa, con su cortado hasta la acera
    const r = smoothstep(-240, -196, x) * smoothstep(268, 226, x) * smoothstep(-112, -120, z); if (r > 0) h = lerp(h, 131.5 + 0.17 * (-118 - z) + 2.5 * n, r);
    // pared de la Santa Cova, detras de la capilla
    const c = smoothstep(101, 88, z + 5 * fbm(x / 15, 6.5, 3, 27)) * smoothstep(-6, 66, z) * Math.exp(-(((x + 238 + 26 * fbm(z / 34, x / 60, 3, 28)) / 60) ** 2)); h += 21 * c;
    const t = smoothstep(12, 30, a) * (1 - r * 0.8); h = lerp(h + 2.4 * n, estrats(h + 3.4 * n + 1.6 * fbm(x / 13, z / 13, 2, 19)), t * 0.92);
    const up = footZ(x) - z; if (up > -30) { // muralla: escalones de roca y rellanos con bosque
      const e = up + 14 * fbm(x / 34, z / 34, 3, 31), m = mass(x), q = 0.5 + 0.5 * fbm(x / 110, z / 150, 3, 35);
      h += m * (54 * smoothstep(0, 40, e) + 34 * smoothstep(54, 92, e) * (0.6 + 0.8 * q) + 46 * smoothstep(112, 165, e) * (0.4 + 1.2 * q)) + 58 * smoothstep(150, 340, e) + (1 - Math.min(1, m)) * 46 * smoothstep(0, 190, e);
    }
    return h;
  }
  /** Perfil junto a la calzada: arcen llano y, detras, desmonte casi vertical del lado del monte o talud del otro. */
  function vora(x, z, p, a, h) {
    const k = p.lat < 0 ? 0 : 1, e = a - ARCEN - (k ? 0 : 5.5 * Math.max(1 - smoothstep(ZONES.plaza[1] + 2, ZONES.plaza[1] + 32, p.s), smoothstep(E.LENGTH - 24, E.LENGTH, p.s))), A = ample[k][p.i]; if (e >= A) return h; if (e <= 0) return p.y - 0.02;
    const t = tall[k][p.i], n = fbm(x / 12, z / 12, 3, 61); let y;
    if (t > 0) { const T = t * (1 + 0.45 * n); y = p.y + T * smoothstep(0, 1.0 + 0.24 * T, e + 0.5 * n) + lerp(-0.05, 0.16, smoothstep(0, 4, t)) * e; }
    else y = p.y + t * (1 + 0.35 * n) * smoothstep(0.4, 2.2 - 0.75 * t, e) - 0.05 * e;
    return lerp(y, h, smoothstep(0.35 * A, A, e));
  }
  const ARCEN = 3.2;
  /** Precipicio: dos escalones de roca viva, cinturon de bosque y bancos bajos hasta el fondo del valle. */
  function cingle(x, z, h) {
    let d = (z - edgeZ(x)) * tab(GIR, x); if (d <= 0) return h; if (d > 6) { const l = lluny(x, z); d = lerp(d, l, smoothstep(12, 34, l)); } const e = d + 1.6 * fbm(x / 10, z / 10, 3, 41) * smoothstep(0, 3, d), H = 35 + 10 * fbm(x / 80, 2.7, 2, 43);
    let y = h - H * (0.52 * smoothstep(0.2, 4.2, e) + 0.48 * smoothstep(6.5, 11, e)) - 0.05 * Math.min(e, 12);
    if (e > 11) { y -= 0.52 * (e - 11); y = lerp(y, estrats(y), smoothstep(14, 30, e)); y = Math.max(y, floorY(x, z) + 0.085 * Math.max(0, 300 - e)); }
    return y;
  }
  const _n = {}, dist = (p) => Math.abs(p.lat) + Math.max(0, p.dist - Math.abs(p.lat));
  /** Terreno con la carretera explanada, pero con el espolon del tunel entero y sin nada construido. */
  function natural(x, z, p) {
    const a = dist(p) - p.hw, pont = inner(p.s, ZONES.puente, 10); let h = ladera(x, z, a);
    { const k = p.lat > 0 ? inner(p.s, ZONES.puente, 48) : pont; if (k < 1) h = lerp(vora(x, z, p, a, h), h, k); }
    if (pont > 0) h = lerp(h, Math.min(h, p.y - 1.7 + 1.5 * Math.max(0, a - 3.6)), pont); // nada asoma por el borde del viaducto
    h = cingle(x, z, h);
    const g = gorge(x, z); if (g > 0) h = lerp(h, Math.min(h, 44 - 0.10 * (z - 90) + 2 * fbm(x / 20, z / 20, 3, 25)), g);
    if (x > 592 && x < 655 && z > -62 && z < -26) h = lerp(h, 132.2 - 0.155 * (z + 57) + 0.9 * fbm(x / 9, z / 9, 3, 53), smoothstep(596, 605, x) * smoothstep(652, 634, x) * smoothstep(-61, -55, z) * smoothstep(-27, -35, z) * smoothstep(3, 8, a)); // loma sobre Santa Cecilia, sin escalon entre las dos rasantes
    if (x > 546 && x < 604 && z > -48 && z < 0) h = lerp(h, 129 - 0.145 * (z + 41) + 0.8 * fbm(x / 9, z / 9, 3, 54), smoothstep(546, 556, x) * smoothstep(604, 596, x) * smoothstep(-48, -40, z) * smoothstep(0, -8, z) * smoothstep(2.5, 8, a)); // y dentro de la primera herradura
    const s = hill(x, z); if (s > 0) h = lerp(h, cingle(x, z, lerp(90, 77, smoothstep(82, 142, z))), smoothstep(0, 0.45, s)) + s * (HILL + 7 * fbm(x / 26, z / 26, 3, 67)); // el domo no hereda el desmonte de la carretera
    return Math.max(h, 3);
  }
  /** Altura del terreno SIN la zanja del tunel. */
  const naturalHeight = (x, z) => natural(x, z, project(x, z, _n));

  // --- lo construido
  const inR = (r, x, z, m = 0) => x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m;
  const outR = (r, x, z) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
  const seg = (a, b, x, z) => { const u = b[0] - a[0], v = b[1] - a[1], n = u * u + v * v, t = clamp(((x - a[0]) * u + (z - a[1]) * v) / n, 0, 1); return { t, d: Math.hypot(x - a[0] - u * t, z - a[1] - v * t), l: Math.sqrt(n) }; };
  /** Rampa de coches a la plaza: { d: m al eje, y, l: m recorridos } */
  function pujada(x, z) { const { a, b, c } = PUJADA, p = seg(a, b, x, z), q = seg(b, c, x, z), L = p.l + q.l, l = p.d < q.d ? p.t * p.l : p.l + q.t * q.l, t = clamp((l - 6) / (L - 12), 0, 1); return { d: Math.min(p.d, q.d), y: lerp(118.6, PLAZA.y, t * t * (3 - 2 * t) * 0.35 + t * 0.65), l }; }
  /** Plataforma del cremallera: { d: m al eje, y } */
  function via(x, z) { let m = 1e9, y = 0; for (let i = 0; i < VIA.length - 1; i++) { const q = seg(VIA[i], VIA[i + 1], x, z); if (q.d < m) { m = q.d; y = lerp(VIA[i][2], VIA[i + 1][2], q.t); } } return { d: m, y }; }

  // atajos: eje suavizado cada ~2 m con su cota; bocas = donde cruzan el borde de la calzada
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  const dreceres = DRECERES.map(({ id, half, salto, P }) => {
    const pts = []; for (let i = 0; i < P.length - 1; i++) { const q = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]], n = Math.round(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / 2); for (let j = 0; j < n; j++) pts.push([0, 1].map((k) => cr(q[0][k], q[1][k], q[2][k], q[3][k], j / n))); } pts.push(P.at(-1).slice());
    const n = pts.length, out = pts.map(([x, z]) => { const p = project(x, z, {}); return { p, a: dist(p) - p.hw }; }); let i0 = 0, i1 = n - 1; while (i0 < n - 1 && out[i0].a < 2.5) i0++; while (i1 > 0 && out[i1].a < 2.5) i1--;
    const ya = out[i0].p.y, yb = out[i1].p.y; pts.forEach((q, i) => { const t = clamp((i - i0) / (i1 - i0), 0, 1); q[2] = i < i0 || i > i1 ? out[i].p.y : lerp(ya, yb, t * 0.55 + 0.45 * smoothstep(0, 1, t)) + salto * Math.exp(-(((t - 0.46) / 0.07) ** 2)); });
    const boca = (i) => ({ s: out[i].p.s, side: out[i].p.lat < 0 ? -1 : 1 }), xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
    return { id, half, pts, i0, i1, a: boca(i0), b: boca(i1), box: { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) } };
  });
  /** Atajo mas cercano: { d: m al borde del camino (< 0 dentro), y, q }, o nulo si no hay ninguno a menos de 16 m. */
  function drecera(x, z) {
    let best = null; for (const q of dreceres) { if (!inR(q.box, x, z, 16)) continue; let m = 1e9, y = 0; for (let i = 0; i < q.pts.length - 1; i++) { const s = seg(q.pts[i], q.pts[i + 1], x, z); if (s.d < m) { m = s.d; const u = i + s.t, f = Math.max(0, 1 - Math.min(Math.abs(u - q.i0), Math.abs(u - q.i1)) / 6); y = lerp(q.pts[i][2], q.pts[i + 1][2], s.t); m = s.d; best = m - q.half - 3 * f < (best?.d ?? 16) || best?.q === q ? { d: m - q.half - 3 * f, y, q } : best; } } } return best;
  }

  /** Tramo volado del recinto: de x0 a x1 la calle va sobre un caballete de acero; antes, sobre un muro de piedra que arranca en m0. */
  const CAVALLET = { x0: -60, x1: 204, m0: -298 };
  /** Repisa de roca al pie de la calle: su cota en x. */
  const repisa = (x) => (x < -170 ? lerp(117.6, 113.2, smoothstep(-296, -176, x)) : viaAt(x).y + 1.2) + 0.9 * fbm(x / 18, 5.5, 3, 37);
  /** Lo que hay al pie de la calle, por fuera de lat = hw + 5 (o debajo del tablero en el caballete). NaN donde no manda. */
  function sota(x, z, p) {
    if (x < CAVALLET.m0 - 6 || x > 208 || p.lat < -2 || z > 60 || p.dist > 90) return NaN; const v = viaAt(x), r = repisa(x), k = smoothstep(-31, v.z - 5, z); let y = lerp(r, v.y + 0.35, k * k) + 0.8 * fbm(x / 9, z / 9, 3, 39) * (1 - k);
    if (x > CAVALLET.x0 && x < CAVALLET.x1) { const t0 = 1.6 + 2.2 * fbm(x / 15, 3.3, 3, 38), e = p.lat - t0; y = lerp(p.y - 1.25, y + 1.6 * smoothstep(9, 2, e), smoothstep(0, 3.6, e)); }
    return y;
  }
  /** Suelo construido encima del terreno: su cota, o NaN fuera. */
  function terraceAt(x, z, p) {
    if (z > -142 && z < -48 && x > -310 && x < 216) {
      if (inR(ESCALA, x, z)) return lerp(PLAZA.y, 120.15, (z - ESCALA.z0) / (ESCALA.z1 - ESCALA.z0));
      if (inR(PLAZA, x, z) || inR(ATRI, x, z)) return PLAZA.y;
      if (x < PLAZA.x0 && z < -56) { const q = pujada(x, z); if (q.d <= PUJADA.half && p.dist > p.hw + 2) return q.y; }
      if (inR(RECINTE, x, z) || inR(GRADES, x, z)) return p.dist < 90 ? E.sample(p.s, 0, _s).y + 0.12 : 120.5;
    }
    for (const r of SOLARS) if (inR(r, x, z)) return r.y;
    return NaN;
  }
  /** Solares sueltos: los de ladera llevan un talud de tantos metros; los demas, muro. */
  const SOLARS = [MIRADOR, AERI, COVA, CECILIA], TALUS = new Map([[COVA, 7], [CECILIA, 9]]);
  const _s = {}, _p = {};
  const zonaObra = (x, z) => (x > -312 && x < 218 && z > -146 && z < -48) || SOLARS.some((r) => inR(r, x, z, 8)) || (z > -14 && z < 70 && x > -180 && x < 336 && via(x, z).d < 9) || (drecera(x, z)?.d ?? 9) < 6;
  const detailAt = (x, z) => (zonaObra(x, z) || (x > CAVALLET.m0 && x < 270 && z >= -48 && z < viaAt(x).z) ? 1 : 0);
  /** Desmonte en roca hasta el borde de un solar a cota y, a d metros de el. */
  const tall0 = (x, z, d, y, h) => (h > y && d < 9 ? lerp(y, h, smoothstep(0.15, 1.1 + 0.14 * (h - y), d + 0.7 * fbm(x / 7, z / 7, 2, 47) * smoothstep(0, 1, d))) : h);
  /** Terreno alrededor de lo construido, como si los solares no estuvieran. */
  function voltant(x, z, h, p) {
    const a = dist(p) - p.hw;
    if (x > CAVALLET.m0 && x < 208 && p.lat > 0 && p.dist < 90) { // al pie de la calle
      const u = sota(x, z, p), e = a - 5; if (u === u && z < viaAt(x).z) h = lerp(h, Math.min(h, u), smoothstep(CAVALLET.m0, CAVALLET.m0 + 10, x) * smoothstep(-0.8, 0, e) * smoothstep(206.5, 204.5, x));
    }
    if (z > -16 && z < 74 && x > -190 && x < 346) { const v = via(x, z); if (x < -30 && v.d < 60 && z > viaAt(x).z) h = lerp(h, Math.min(h, v.y - 2.4 + 0.6 * Math.max(0, v.d - 18)), smoothstep(-30, -60, x)); if (v.d < 12) { const lado = z > viaAt(x).z; h = lado ? lerp(v.y, lerp(Math.min(h, v.y - 2.2), h, smoothstep(6.5, 12, v.d)), smoothstep(4.0, 4.6, v.d)) : lerp(v.y, h, smoothstep(4.6, 7.5, v.d)); } }
    if (z < -40 && x > -330 && x < 230) {
      h = tall0(x, z, outR(PLAZA, x, z), PLAZA.y, h); h = tall0(x, z, outR(ATRI, x, z), ATRI.y, h);
      const d = Math.min(outR(RECINTE, x, z), outR(GRADES, x, z)); if (d < 9) h = tall0(x, z, d, p.dist < 90 ? E.sample(p.s, 0, _s).y + 0.12 : 120.5, h);
      if (x < PLAZA.x0 && z < -56) { const q = pujada(x, z); if (z < lerp(PUJADA.b[1], PUJADA.c[1], clamp((x - PUJADA.b[0]) / (PUJADA.c[0] - PUJADA.b[0]), -0.36, 1)) && q.d < 60) h = Math.max(h, lerp(h, q.y + 0.9 + 0.24 * (q.d - 5) + 1.8 * fbm(x / 16, z / 16, 3, 49), smoothstep(-312, -288, x) * smoothstep(60, 24, q.d))); // por encima de la rampa, ladera; por debajo, muro
        if (q.d < 14) h = lerp(h, h > q.y ? lerp(q.y, h, smoothstep(PUJADA.half + 0.4, PUJADA.half + 2 + 0.5 * (h - q.y), q.d)) : h, smoothstep(1, 3.5, a)); }
    }
    { const d = outR(AERI, x, z); if (d < 14) h = Math.max(h, AERI.y - 4 - 1.7 * d + 3 * fbm(x / 9, z / 9, 3, 48) * smoothstep(0, 3, d)); } // espolon de roca que aguanta la estacion
    for (const r of SOLARS) { const d = outR(r, x, z); if (d > 12) continue; const m = TALUS.get(r); h = h > r.y ? tall0(x, z, d, r.y, h) : m ? lerp(r.y, h, smoothstep(0.4, m, d) * smoothstep(-1, 1.5, a)) : h; }
    const q = drecera(x, z); if (q && q.d < 8) h = lerp(h, lerp(q.y + 0.05 * fbm(x / 3, z / 3, 2, 45), h, smoothstep(0, 8, q.d)), smoothstep(1.2, 3.4, a));
    return h;
  }
  const terrace = (x, z, h, p) => { const y = terraceAt(x, z, p); return y === y ? y : voltant(x, z, h, p); };
  /** true si a 1 m por los cuatro lados sigue habiendo suelo construido: el terreno de debajo no se dibuja. */
  const _e = {}, obra = (x, z) => { const p = project(x, z, _e); return terraceAt(x, z, p) > 0 || Math.abs(p.lat) < p.hw + (sidewalk(p.s)[0] ? 4.6 : -1); };
  const tapat = (x, z, p) => terraceAt(x, z, p) > 0 && !(inR(CECILIA, x, z)) && obra(x + 1, z) && obra(x - 1, z) && obra(x, z + 1) && obra(x, z - 1);
  /** Bajo el tablero volado la malla no se quita: el terreno pasa por debajo. */
  const volat = (x, z, p) => p.lat > -2.5 && p.lat < p.hw + 5 && x > CAVALLET.x0 - 3 && x < 207 && z > -60 && z < -20;
  /** Terreno de la malla bajo losas, tablero y bordes con muro (heightAt da la cota pisable de encima). h: heightAt. */
  function subsol(x, z, h, p) {
    const y = terraceAt(x, z, p);
    if (y === y) { if (tapat(x, z, p)) { let lo = y; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = terraceAt(x + a, z + b, project(x + a, z + b, _e)); if (v < lo) lo = v; } return lo - 0.35; /* en el canto de un muro manda la losa de abajo */ } if (inR(CECILIA, x, z)) return h; const e = voltant(x, z, natural(x, z, p), p); return y - e > 1.5 ? e - 0.7 : Math.min(e, y - 0.02); }
    if (p.lat > 0 && x > CAVALLET.m0 && x < 206.5 && p.dist < p.hw + 6.5) { const u = sota(x, z, p), e = p.lat - p.hw - 5; if (u === u) return x > CAVALLET.x0 - 1 ? Math.min(h, lerp(p.y - 0.5, u, smoothstep(CAVALLET.x0 - 1, CAVALLET.x0, x) * smoothstep(206.5, 204.5, x))) : Math.min(h, lerp(p.y - 0.5, u, smoothstep(-2.6, -1.2, e) * smoothstep(CAVALLET.m0, CAVALLET.m0 + 10, x))); }
    return h;
  }
  /** Explanacion. El desmonte y los taludes ya estan en natural(); aqui, la zanja del tunel y sus bocas. */
  function heightAt(x, z) {
    const p = project(x, z, _p); let n = natural(x, z, p); if (p.dist > 90) return terrace(x, z, n, p);
    if (hill(x, z) > 0) { const inT = inner(p.s, ZONES.tunel, 6), dh = Math.max(0, n - p.y), e = p.hw + lerp(ARCEN, 2.0, inT), f = lerp(1 + 0.24 * dh, 1.2, inT); n = lerp(p.y - 0.02, n, smoothstep(e, e + f, dist(p))); }
    return terrace(x, z, n, p);
  }
  function sidewalk(s) {
    if (inRange(s, ZONES.plaza)) return [5, 5];
    if (inRange(s, ZONES.puente)) return [1.6, 1.6];
    if (inRange(s, ZONES.tunel)) return [1.4, 1.4];
    return [0, 0];
  }
  const _q = {};
  /** Tipo de superficie del SUELO en (x,z): clave de SURFACES. */
  function surfaceAt(x, z) {
    const p = project(x, z, _q), a = Math.abs(p.lat);
    if (p.dist < p.hw + 12) {
      if (a <= p.hw) return 'asphalt';
      const sw = sidewalk(p.s)[p.lat < 0 ? 0 : 1];
      if (sw && a <= p.hw + sw) return 'paving';
      if (!sw && a <= p.hw + 0.6) return 'curb';
    }
    if (terraceAt(x, z, p) > 0) return inR(CECILIA, x, z) ? 'dirt' : 'paving';
    if ((drecera(x, z)?.d ?? 9) < 0) return 'dirt';
    const n = normalAt(x, z, {}, 1.5); if (n.y < 0.8) return 'rock'; if (p.dist < p.hw + 4) return 'dirt';
    return fbm(x / 30, z / 30, 3, 77) > 0.12 ? 'dirt' : 'grass';
  }

  // --- horizonte (solo al hornear)
  /** 1 en el macizo, 0 en el llano: la sierra se alarga y se acaba en punta. */
  const massif = (x, z) => smoothstep(2500, 1300, x + 260 * fbm(z / 300, 1.5, 2, 51)) * smoothstep(-2300, -1200, x + 260 * fbm(z / 300, 7.5, 2, 52)) * smoothstep(-1750, -760, z + 160 * fbm(x / 260, 3.1, 3, 53));
  function farHeight(x, z) {
    const n = naturalHeight(x, Math.max(z, -560)), crest = z < -300 ? 46 * Math.max(0, 1 - Math.abs(fbm(x / 210, z / 330, 4, 55)) * 3.4) * smoothstep(-300, -420, z) : 0;
    const hills = floorY(x, z) + 16 * smoothstep(700, 1500, z) + 22 * smoothstep(900, 1700, -z) + 10 * fbm(x / 400, z / 400, 3, 57);
    return Math.max(3, lerp(hills, n + crest * smoothstep(0, 60, -300 - z), massif(x, z)));
  }
  const still = (x, z) => massif(x, z) > 0.45 && z < 700 && z > -1300;
  const uplift = (x, z) => 0.05 + 0.55 * smoothstep(1500, 3000, z) + 0.75 * smoothstep(-1500, -2800, z) + 0.45 * smoothstep(2200, 3400, Math.abs(x)) * smoothstep(900, -200, z);
  /** Mascaras: sin arena; hierba en los rellanos y roca en cuanto hay pendiente. */
  function masks(x, z, g, out) {
    const p = g.p, n = fbm(x / 22, z / 22, 3, 88); let near = 0;
    if (!g.lid && p.dist < p.hw + 9) { const a = Math.abs(p.lat) - p.hw - sidewalk(p.s)[p.lat < 0 ? 0 : 1]; near = 1 - smoothstep(1.2, 4.5 + n * 2, a); }
    if (!g.far && p.dist < 90) { const q = drecera(x, z); if (q) near = Math.max(near, 1 - smoothstep(-1.2, 1.6 + 2 * n, q.d)); for (const r of SOLARS) near = Math.max(near, 1 - smoothstep(0, 5 + 3 * n, outR(r, x, z))); }
    if (!g.far && x > -190 && x < 346 && z > -20 && z < 74) near = Math.max(near, 1 - smoothstep(4.5, 7 + 2 * n, via(x, z).d));
    out[0] = 0; out[1] = smoothstep(0.30, 0.0, fbm(x / 30, z / 30, 3, 77) + n * 0.12); out[2] = 1; out[3] = near; out[4] = g.far ? 1 : smoothstep(85, 135, p.dist); return 200;
  }
  /** Donde no caben agujas de radio R: lo construido con aire alrededor, la via, los atajos, la garganta y el corredor de los cables del Aeri. */
  function keep(x, z, R) {
    if (outR({ x0: -300, x1: 212, z0: -138, z1: -40 }, x, z) < R * 0.55 || SOLARS.some((r) => outR(r, x, z) < R + 3)) return true;
    return via(x, z).d < R + 6 || (Math.abs(x - 10) < 12 + R && z > 10) || (gorge(x, z) > 0.2 && z < 170) || dreceres.some((q) => inR(q.box, x, z, R + 9) && q.pts.some((c) => Math.hypot(c[0] - x, c[1] - z) < R + q.half + 3)) || (x > -300 && x < 340 && z > -40 && z < viaAt(x).z + R + 6);
  }
  const LLOC = { PLAZA, ATRI, RECINTE, GRADES, ESCALA, PUJADA, MIRADOR, AERI, COVA, CECILIA, VIA, ARC, CREU, CAVALLET, dreceres, drecera, footZ, edgeZ, mass, gorge, floorY, pujada, via, viaAt, sota, subsol, tapat, volat, keep, tall: (s, side) => tall[side < 0 ? 0 : 1][wrapI(Math.round(s / E.DS))] };
  return { LLOC, naturalHeight, heightAt, terraceAt, terrace, detailAt, sidewalk, surfaceAt, farHeight, still, uplift, masks };
}
