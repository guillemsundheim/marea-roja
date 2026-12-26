// Recinto del monasterio: los cuerpos de la iglesia (montserrat_cossos.js), la placa con su arcada de estatuas y sus tiendas, la
// hosteleria, el bloque pastoral, el claustro gotico, las celdas, el mirador y todo el mobiliario de la recta.
// La placa queda abierta: se sube por LLOC.PUJADA, se da la vuelta delante de la fachada y se baja de un salto por LLOC.ESCALA.
import { rng } from '../../../core/noise.js';
import { LAYER as L } from '../assets.js';
import { RANGE } from '../instancer.js';
import { SOLID } from '../kit.js';
import { SPEC } from '../destruct.js';
import { ORIGEN, MODELS, RANGOS, COLLIDERS, JARDI } from './montserrat_cossos.js';

Object.assign(RANGE, RANGOS, {
  mt_arcada: [70, 1600, 200], mt_arcada_cap: [70, 1600, 200], mt_botiga: [70, 1600, 200], mt_botiga_b: [70, 1600, 200], mt_aparador: [30, 700, 0], mt_tendal: [40, 700, 110], mt_estatua: [40, 600, 80], mt_pastoral: [90, 3000, 260], mt_porxo: [70, 1500, 180],
  mt_claustre: [55, 1200, 160], mt_claustre_c: [55, 1200, 160], mt_mirador: [60, 1500, 160], mt_p_hotel: [38, 1500, 170], mt_p_pedra: [38, 1500, 170], mt_p_arquet: [38, 1500, 170], mt_p_mao: [38, 1500, 170],
  mt_fanal: [34, 500, 90], mt_fanal_g: [36, 500, 90], mt_pergola: [60, 900, 150], mt_tenda: [36, 500, 90], mt_parada: [20, 240, 40], mt_totem: [30, 420, 60], mt_test: [28, 260, 50], mt_pilar: [28, 300, 50], mt_bola: [26, 420, 60], mt_platan: [34, 900, 130], mt_cotxe: [28, 420, 60], mt_autocar: [50, 700, 100],
});
Object.assign(SOLID, { mt_platan: ['cyl', 0.2, 3], mt_autocar: ['box', 1.25, 1.7, 5.8] });
// las carpas vuelan por encima de la camara y los mostradores se hacen astillas: el paso por el mercado no tapa la vista
Object.assign(SPEC, {
  mt_tenda: { r: 1.25, b: [1.3, 0.55, 1.3], m: 12, up: 9.5, spin: 0.55, mat: 'sombrilla' }, mt_parada: { r: 0.9, planks: 7, m: 25, mat: 'madera' }, mt_totem: { r: 0.5, b: [0.46, 1.3, 0.2], m: 80, up: 1.8, solid: true }, mt_test: { r: 0.7, b: [0.6, 0.3, 0.6], m: 90, up: 1.8, solid: true }, mt_pilar: { r: 0.72, b: [0.52, 0.62, 0.52], m: 260, up: 1.2, solid: true },
  mt_fanal_g: { r: 0.22, b: [0.25, 2.8, 0.25], m: 110, up: 0.6, min: 3.5, solid: true, spin: 0.5, mat: 'farola' }, mt_cotxe: { r: 1.15, b: [0.84, 0.62, 1.98], m: 900, up: 0.7, spin: 0.22, solid: true, slow: 0.26, hurt: 0.03, keep: 60, mat: 'barril' },
  mt_platan: { r: 0.22, b: [0.3, 2.4, 0.3], m: 300, up: 0.6, min: 9, stump: 'pine_stump', spin: 0.3, tree: true, slow: 0.22, hurt: 0.045, mat: 'palmera' },
});

const c1 = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), lin = (h) => [1, 3, 5].map((i) => c1(parseInt(h.slice(i, i + 2), 16) / 255));
const PEDRA = ['#dccbb0', '#d6c3a6', '#e0d0b8', '#d2bda0', '#d9c4aa'].map(lin), ROSA = lin('#cfab95'), MOLL = lin('#cbb698').map((v, i) => v * [0.885, 0.86, 0.82][i]), PLA = lin('#c9b79c').map((v, i) => v * [0.885, 0.86, 0.82][i]);
/** Caras hacia la carretera: tiendas (por delante del talud del muro de la placa) y arcada; paso de los tramos de las dos. */
const FZ = -60.9, AZ = -61.5, PAS = 6.7;

export function recinte(k, ctx) {
  const { T, field, solids, take, put, at, edif, ground } = k, { PLAZA: P, ESCALA: E, MIRADOR: M } = T.LLOC, Y = P.y, R = rng(8801), rnd = (a, b) => a + (b - a) * R(), pick = (a) => a[Math.floor(R() * a.length)], V = (x, z) => edif.chunk(x, z);

  // ---------------------------------------------------------------- piezas de piedra
  /** Silleria de x0 a x1 en el marco de G, mirando a +Z: cada bloque con su tono y su trozo de hiladas. */
  const mur = (G, x0, x1, y0, y1, { h = 0.8, pas = 1.9, z = 0, P: pal = PEDRA, rosa = 0.07 } = {}) => {
    const n = Math.max(1, Math.round((y1 - y0) / h)), H = (y1 - y0) / n;
    for (let i = 0; i < n; i++) { const m = Math.max(1, Math.round((x1 - x0) / pas)), X = Array.from({ length: m + 1 }, (_, j) => x0 + ((x1 - x0) * (j + (j && j < m ? (R() - 0.5) * 0.6 : 0))) / m), a = y0 + i * H, b = a + H;
      for (let j = 0; j < m; j++) { const c = R() < rosa ? ROSA : pick(pal), q = rnd(0.93, 1.05), u = Math.floor(R() * 3) / 6, f = (Math.min(H, 0.8) / 0.8) * 0.6667, o = Math.floor(R() * 7) / 7, w = (X[j + 1] - X[j]) / 2.3, d = i ? 1 : 0.72; G.quad([X[j], a, z], [X[j + 1], a, z], [X[j + 1], b, z], [X[j], b, z], L.sillar, 1, c.map((v) => Math.min(1, v * q)), { uv: [[u, o], [u, o + w], [u + f, o + w], [u + f, o]], ao: [d, d, 1, 1] }); } }
  };
  const dir = (ax, az, bx, bz) => ({ l: Math.hypot(bx - ax, bz - az), ry: Math.atan2(az - bz, bx - ax) });
  /** Choque recto de a hasta b en trozos de 8 m como mucho; g = medio grueso. */
  const xoc = (ax, az, bx, bz, y0, y1, g = 0.3) => { const { l, ry } = dir(ax, az, bx, bz), n = Math.ceil(l / 8 - 1e-6); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; solids.box(ax + (bx - ax) * t, (y0 + y1) / 2, az + (bz - az) * t, l / n / 2, (y1 - y0) / 2, g, ry, 'static', 'mur'); } };
  /** Pretil de piedra con albardilla y machones de bola en los extremos y cada pas metros; g = medio grueso, dalt = alto del choque. */
  const pretil = (ax, az, bx, bz, { y = Y, pas = 8.5, boles = [1, 1], g = 0.19, dalt = 1.05 } = {}) => {
    const { l, ry } = dir(ax, az, bx, bz), G = V((ax + bx) / 2, (az + bz) / 2).frame(ax, y, az, ry); mur(G, 0, l, -0.1, 0.86, { h: 0.48, pas: 1.3, z: g }); G.frame(bx, y, bz, ry + Math.PI); mur(G, 0, l, -0.1, 0.86, { h: 0.48, pas: 1.3, z: g }); G.frame(ax, y, az, ry); G.box(l / 2, 0.92, 0, l, 0.12, 2 * g + 0.16, L.matte, 1, MOLL, 'xXzZYy');
    const n = Math.max(1, Math.round(l / pas)); for (let i = 0; i <= n; i++) if ((i || boles[0]) && (i < n || boles[1])) field.add('mt_bola', ax + ((bx - ax) * i) / n, y - 0.05, az + ((bz - az) * i) / n, { ry }); xoc(ax, az, bx, bz, y - 0.4, y + dalt, g + 0.05);
  };
  /** Muro de contencion de la placa visto desde fuera (a su izquierda queda a), con cornisa. */
  const contencio = (ax, az, bx, bz, y0, { y = Y } = {}) => { const { l, ry } = dir(ax, az, bx, bz), G = V((ax + bx) / 2, (az + bz) / 2).frame(ax, y, az, ry); mur(G, 0, l, y0 - y, -0.55); G.box(l / 2, -0.62, 0.05, l, 0.16, 0.24, L.matte, 1, MOLL, 'xXyYZ'); G.box(l / 2, -0.27, 0.1, l, 0.54, 0.44, L.matte, 1, MOLL, 'xXyYZ'); };

  // ---------------------------------------------------------------- iglesia y monasterio
  for (const n of MODELS) { field.add(n, ORIGEN.x, ORIGEN.y, ORIGEN.z, { cell: n }); k.cajas(COLLIDERS[n], ORIGEN.x, ORIGEN.y, ORIGEN.z, 0, n); }
  { // antepechos de claustro en los arcos de las galerias del atrio: tienen 3,5 m de fondo y un coche que entraba no podia girar; los arcos laterales del zaguan caen en la esquina del patio y lo trababan: se entra por el del centro
    const { x: ox, z: oz } = ORIGEN, w = 1.86, sense = { pas: 99, boles: [0, 0] }; for (const q of [-1, 1]) { for (let i = 0; i < 6; i++) { const x = ox + 21 + (32 / 6) * (i + 0.5); pretil(x - w, oz + q * 10.55, x + w, oz + q * 10.55, sense); } for (const [d, a] of [[13.05, w], [7.1, 2]]) pretil(ox + 20.45, oz + q * d - a, ox + 20.45, oz + q * d + a, sense); }
  }

  // ---------------------------------------------------------------- borde de la placa sobre la carretera
  const y0 = 119; { // tiendas al este y al oeste de la escalinata, bajo la arcada
    const tram = (x, i) => { const b = i % 3 !== 1, w = b ? 1.95 : 1.75; field.add(b ? 'mt_botiga_b' : 'mt_botiga', x, Y, FZ, { cell: 'botigues' + (x < -120 ? 'O' : 'E') }); field.add('mt_aparador', x, T.sample(T.project(x, -44, {}).s, 0, {}).y + 0.1, FZ - 0.66, { cell: 'botigues' + (x < -120 ? 'O' : 'E'), a: ([0, 5, 2, 7, 3, 6, 1, 0, 3, 5][i] + 12 * (i % 5) + 0.75) / 64 }); field.add('mt_tendal', x, Y - (b ? 6.9 : 7.0), FZ + 0.04, { s: [w / 1.72, 1, 1], tint: '#3f78b0', cell: 'tendals' }); };
    for (let i = 0; i < 7; i++) tram(P.x1 - 2 - PAS * (i + 0.5), i); for (let i = 0; i < 3; i++) tram(E.x0 - 0.45 - PAS * (i + 0.5), 7 + i);
    const w = E.x0 - 0.45 - 3 * PAS, e = P.x1 - 2 - 7 * PAS; for (const [x, a] of [[w, -Math.PI / 2], [E.x0 - 0.45, Math.PI / 2], [e, -Math.PI / 2]]) { const G = V(x, FZ).frame(x, Y, a > 0 ? FZ : FZ - 1.1, a); mur(G, 0, 1.1, y0 - Y, -0.02, { pas: 1.1 }); }
    for (const [a, b] of [[w, E.x0 - 0.45], [e, P.x1 - 2]]) V((a + b) / 2, FZ).frame(0, 0, 0, 0).quad([a, Y - 0.02, FZ + 0.06], [b, Y - 0.02, FZ + 0.06], [b, Y - 0.02, FZ - 1.1], [a, Y - 0.02, FZ - 1.1], L.matte, 1, MOLL); // repisa entre la cornisa y el muro de la placa
    xoc(w, FZ - 0.3, E.x0 - 0.45, FZ - 0.3, y0, Y, 0.3); xoc(e, FZ - 0.3, P.x1 - 2, FZ - 0.3, y0, Y, 0.3);
  }
  { // arcada de las estatuas: antepecho corrido y machones; por los arcos se ve, no se pasa
    const xs = [0, 1, 2, 3, 4].map((i) => P.x1 - 4.6 - PAS * i), a = xs[4] - 5.2; for (const x of xs) { field.add('mt_arcada', x, Y, AZ, { cell: 'arcada' }); field.add('mt_estatua', x - 3.35, Y + 1.0, AZ - 0.95, { ry: Math.PI, s: 1.1, cell: 'arcada' }); solids.box(x - 3.35, Y + 2.7, AZ - 0.62, 1.85, 2.8, 0.66, 0, 'static', 'mur'); }
    field.add('mt_arcada_cap', a - 2.4, Y, AZ, { cell: 'arcada' }); const G = V(P.x1 - 2, AZ).frame(P.x1 - 3.1, Y, AZ, 0); mur(G, 0, 1.1, 0, 5.35); G.frame(P.x1 - 2, Y, AZ - 1.25, Math.PI); mur(G, 0, 1.1, 0, 5.35); G.frame(P.x1 - 3.1, Y, AZ, 0); G.box(0.55, 5.47, -0.62, 1.1, 0.24, 1.6, L.matte, 1, PLA, 'xXyYzZ');
    xoc(a - 4.3, AZ - 0.62, P.x1 - 2, AZ - 0.62, Y - 0.5, Y + 1.3, 0.64); solids.box(a - 1.2, Y + 2.7, AZ - 0.62, 1.25, 2.8, 0.66, 0, 'static', 'mur');
  }
  // borde de poniente al norte de la rampa y muro del fondo; el resto de muros y balaustradas son de terrain/obra_montserrat.js
  pretil(P.x0 + 0.2, P.z0 + 0.5, P.x0 + 0.2, -80.4); contencio(P.x0 - 0.3, P.z0, P.x0 - 0.3, -80, 115);
  { const G = V(-124, P.z0).frame(P.x0, Y, P.z0 + 0.6, 0); mur(G, 0, P.x1 - P.x0, -0.2, 3.2, { pas: 2.4 }); G.box((P.x1 - P.x0) / 2, 3.28, -0.2, P.x1 - P.x0, 0.16, 0.6, L.matte, 1, MOLL, 'YZ'); xoc(P.x0, P.z0 + 0.3, P.x1, P.z0 + 0.3, Y - 1, Y + 3.3, 0.3); }

  { // parterre entre la rampa y las gradas, relleno a ras de albardilla: quien cae dentro sale rodando por encima del pretil. Detras de la primera grada, un bancal alto llena el rincon ciego donde se encajaba un coche
    const y = 119.3, xr = -201.2, xe = -189.7, zg = -62.5, yb = 124.9, dalt = 0.98, L4 = [[-246, -64.1], [-226, -60.2], [-208.2, -58.6], [xr, -58.3]], D = [[-246, -65], [-226, -66.5], [-208.2, -67.8], [xr, -68.3]], tr = [0.52, 0.4, 0.3], h = (i) => y + dalt + 0.05 * Math.min(i, 2), t = (x) => y + dalt + 0.1 * Math.min(1, (x + 246) / 37.8);
    for (let i = 0; i < 3; i++) pretil(...L4[i], ...L4[i + 1], { y: y + i * 0.05, pas: 9, boles: [i === 0 ? 0 : 1, 0], dalt: 0.72 }); pretil(xr, -58.3, xr, zg, { y: y + 0.1, pas: 9, boles: [1, 0], dalt: 0.7 });
    const G = V(-215, -63).frame(0, 0, 0, 0), c = 0.05; for (let i = 0; i < 3; i++) G.quad([L4[i][0], h(i) - c, L4[i][1]], [L4[i + 1][0], h(i + 1) - c, L4[i + 1][1]], [D[i + 1][0], h(i + 1) - c, D[i + 1][1]], [D[i][0], h(i) - c, D[i][1]], L.gravel, 1.2, tr);
    // el choque baja en chaflan hacia los bordes de salida: en canto vivo, el coche se quedaba colgado de la panza
    const buit = (P) => solids._add(ctx.RAPIER.ColliderDesc.convexHull(new Float32Array(P.flatMap(([x, z, a, b]) => [x, a, z, x, b ?? 118.4, z]))), 'static', { name: 'parterre' });
    buit([...L4.map(([x, z]) => [x, z + 0.24, y + 0.72]), ...L4.map(([x, z], i) => [x, z - (i ? 3.2 : 0.4), h(i)]), ...D.map(([x, z], i) => [x, z, h(i)])]); buit([[xr, zg, yb - 0.45], [xe, zg, yb - 0.45], [xr, -69, yb - 0.45], [xr + 4, zg - 4, yb], [xe, zg - 4, yb], [xr + 4, -69, yb], [xe, -69, yb]]);
    G.frame(xr, 0, zg, 0); mur(G, 0, xe - xr, 119.2, yb - 0.24, { pas: 1.7 }); G.box((xe - xr) / 2, yb - 0.12, -0.16, xe - xr + 0.3, 0.24, 0.56, L.matte, 1, MOLL, 'xXyYzZ'); G.frame(xr, 0, -68.6, -Math.PI / 2); mur(G, 0, 68.6 + zg, 119.9, yb - 0.24, { pas: 1.7 }); G.box((68.6 + zg) / 2, yb - 0.12, -0.16, 68.6 + zg, 0.24, 0.56, L.matte, 1, MOLL, 'yYzZ');
    G.frame(0, 0, 0, 0).quad([xr, yb - 0.06, zg], [xe, yb - 0.06, zg], [xe, yb - 0.06, -69.1], [xr, yb - 0.06, -69.1], L.gravel, 1.2, tr);
    for (let i = 0; i < 34; i++) { const x = -240 + (i * 36) / 34 + rnd(-0.6, 0.6), u = (x + 246) / 40, z0 = -64.1 + 5.5 * u, z1 = -64.6 - 2.2 * u; field.add('bush', x, t(x) - 0.12, z0 + (z1 - z0) * rnd(0.22, 0.8), { ry: R() * 6.28, s: rnd(0.75, 1.25) }); } for (let i = 0; i < 12; i++) field.add('bush', xr + 0.9 + i * 0.9, yb - 0.14, -63.5 - (i % 3) * 0.5, { ry: i * 2.4, s: 1 + (i % 4) * 0.12 }); for (let i = 0; i < 4; i++) field.add('bush', xr + 0.9, yb - 0.14, -64.6 - i, { ry: i * 1.7, s: 1.1 });
    for (const x of [-222, -215.5, -209, -203]) put('cypress', x, -64.2 - (x + 222) * 0.06, { y: t(x) - 0.12, s: [0.78, 1.25, 0.78], ry: x, rad: 1.4 }); take(-196, -65, 5); take(-206, -62.5, 5); take(-216, -62.5, 5); take(-226, -62.8, 4); take(-234, -63, 3);
  }

  // escalinata (la dibuja la obra): farolas en las pilastras, dados con flores al pie y el corredor del salto, despejado
  for (const s of [-1, 1]) { const x = (s < 0 ? E.x0 : E.x1) + s * 0.2; for (const z of [E.z0, P.z1]) field.add('mt_fanal', x, Y + 1.2, z, {}); field.add('mt_pilar', x + s * 0.15, 120.0, E.z1 + 0.55, { cell: 'pilars' }); solids.box(x + s * 0.15, 120.7, E.z1 + 0.55, 0.5, 0.8, 0.5, 0, 'static', 'mur'); }
  for (let z = E.z0 - 6; z < -50; z += 4) take((E.x0 + E.x1) / 2, z, (E.x1 - E.x0) / 2 + 1);

  // ---------------------------------------------------------------- edificios de la placa
  /** Asiento de un edificio en ladera: cota alta del solar y cimiento hasta la baja. */
  const solar = (x0, x1, z0, z1) => { let a = 1e9, b = -1e9; for (const x of [x0, (x0 + x1) / 2, x1]) for (const z of [z0, (z0 + z1) / 2, z1]) { const h = ground(x, z); a = Math.min(a, h); b = Math.max(b, h); } return { y: b + 0.05, fons: b - a + 1.4 }; };
  const crema = '#efe2c6', imposta = (n, col, v = 0.12) => Array.from({ length: n }, (_, i) => [3.1 * (i + 1), 0.16, v, col]);
  { // hosteleria: estuco terracota, marcos ocres, geranios y toldos granates; mira en diagonal a la fachada
    const o = { x: -130.6, z: -105.2, ry: 0.593, y: Y, cares: [[12, 90], [4, 90], [12, 90], [4, 90]], floors: 5, wall: '#c4a08c', teulada: true, alero: 1.1, seed: 61, llum: 0.2, plafo: (q, b, c) => (c === 2 ? null : c === 0 && q === 0 && (b === 5 || b === 6) ? 'p_entrance' : c !== 0 && b === 1 ? null : 'mt_p_hotel'), faixes: [[0.35, 0.8, 0.07, '#c2ab8c'], [3.1, 0.2, 0.14, '#d8c19a'], [15.3, 0.35, 0.22, '#a88370']] }; edif.sobri(o);
    const nx = Math.sin(o.ry), nz = Math.cos(o.ry), W = (u, d) => [o.x + nz * u + nx * d, o.z - nx * u + nz * d]; for (const u of [-18, -10.8, 10.8, 18]) { const [x, z] = W(u, 0.05); field.add('mt_tendal', x, Y + 2.05, z, { ry: o.ry, s: [0.62, 0.62, 0.8], tint: '#6d2733', cell: 'tendals' }); } { const [x, z] = W(0, 0.05); field.add('mt_tendal', x, Y + 2.7, z, { ry: o.ry, s: [1.9, 0.75, 1.3], tint: '#6d2733', cell: 'tendals' }); }
    for (const u of [-21.2, -7.2, 7.2, 21.2]) { const [x, z] = W(u, 1.1); put('cypress', x, z, { y: Y - 0.05, s: [0.62, 1.15, 0.62], ry: u, rad: 1 }); } for (const u of [-3.6, 3.6]) { const [x, z] = W(u, 1.2); put('mt_test', x, z, { y: Y, s: 0.9, rad: 1 }); }
    // terraza del cafe
    for (const u of [-18.5, -14.5, -10.5, 10.5, 14.5, 18.5]) { const [x, z] = W(u, 4.2); taula(x, z, Y, u, Math.abs(u) > 12 ? '#efe9da' : '#8a2f3a'); }
  }
  field.add('mt_pastoral', -78, Y, -108.5, { cell: 'pastoral', a: 0.3 }); solids.box(-78, Y + 11, -117, 6.8, 11.5, 8.5, 0, 'static', 'pastoral');
  field.add('mt_porxo', -90.6, Y, -109.6, { cell: 'pastoral' }); solids.box(-90.6, Y + 5, -112, 5.8, 5.6, 2.4, 0, 'static', 'pastoral');
  const lisa = (n) => (q, b, c) => (c === 2 ? null : c === 0 ? n : b % 2 || q === 0 ? null : n), rect = (n, d) => [[n, 90], [d, 90], [n, 90], [d, 90]];
  edif.sobri({ x: -90.6, z: -113.8, ry: 0, y: Y, cares: rect(3, 3), floors: 5, wall: '#d9c6a6', teulada: true, alero: 0.8, seed: 62, plafo: lisa('mt_p_pedra'), faixes: [] });
  edif.sobri({ x: -104.2, z: -120.4, ry: 0, y: Y, cares: rect(4, 4), floors: 6, wall: '#e0d2b2', teulada: true, alero: 0.9, seed: 63, plafo: (q, b, c) => (c === 2 ? null : q === 5 ? 'mt_p_arquet' : lisa('mt_p_pedra')(q, b, c)), faixes: [[15.5, 0.18, 0.16, crema]] });
  { // claustro gotico: seis arcos y la torre de esquina, con el cipres delante
    for (let i = 0; i < 6; i++) field.add('mt_claustre', -58.9 - 1.62 * i, Y, -114.2, { cell: 'claustre' }); field.add('mt_claustre_c', -69.35, Y, -113.9, { ry: -Math.PI / 2, cell: 'claustre' }); xoc(-71, -114.6, -58, -114.6, Y - 0.5, Y + 9.5, 0.4);
    edif.sobri({ x: -64.4, z: -117.1, ry: 0, y: Y, cares: rect(4, 4), floors: 4, wall: '#dcd3c2', teulada: true, alero: 0.6, seed: 64, plafo: (q, b, c) => (q < 3 && c === 0 ? null : lisa('mt_p_pedra')(q, b, c)), faixes: [] });
    put('cypress', -64.2, -109.4, { y: Y - 0.1, s: [1.15, 1.95, 1.15], rad: 2 }); put('mt_test', -68.6, -110.2, { y: Y, rad: 1 }); put('mt_test', -60.4, -110.6, { y: Y, rad: 1 });
  }
  edif.sobri({ x: -174, z: -121.5, ry: 0, y: Y, cares: rect(8, 4), floors: 5, wall: '#d6c8b0', teulada: true, alero: 0.8, seed: 65, plafo: lisa('mt_p_pedra'), faixes: [[3.1, 0.18, 0.12, crema], [15.3, 0.3, 0.2, crema]] });

  // ---------------------------------------------------------------- al oeste, al pie de la rampa
  { const s = solar(-233.4, -197.4, -106, -88); // esquina redonda de ladrillo y revoco crema
    edif.sobri({ x: -219, z: -88, ry: 0, ...s, cares: [[8, 22.5], [1, 22.5], [1, 22.5], [1, 22.5], [3, 90], [10, 90], [5, 90]], floors: 8, wall: '#e2d9c8', seed: 66, plafo: (q, b, c) => (c === 5 ? null : c === 6 && b % 2 ? null : 'mt_p_mao'), faixes: [[0.5, 1.1, 0.08, '#b9a78c'], [21.7, 0.3, 0.3, '#efe8da'], [24.9, 0.75, 0.5, '#efe8da']], xoc: [[-219, -97, 14.4, 9, 0], [-201, -100.6, 3.6, 5.4, 0]] });
  }
  { const s = solar(-285, -238, -115, -97); edif.sobri({ x: -262, z: -97, ry: 0, ...s, cares: rect(13, 5), floors: 8, wall: '#c9b699', teulada: true, alero: 1.0, seed: 67, plafo: (q, b, c, n) => (c === 2 ? null : c === 0 && q === 7 ? 'mt_p_arquet' : c === 0 ? (b === 6 && q === 0 ? 'p_entrance' : 'mt_p_pedra') : b % 2 || q === 0 ? null : 'mt_p_pedra'), faixes: [[0.5, 1.1, 0.08, '#b9a78c'], [21.7, 0.2, 0.16, crema]] }); }

  // ---------------------------------------------------------------- mobiliario
  function taula(x, z, y, q, color) { put('table', x, z, { y, ry: q, rad: 0.8 }); if (color) put('parasol_big', x + 0.1, z + 0.75, { y, tint: color, rad: 0.5 }); for (let i = 0, n = 2 + (R() < 0.6 ? 1 : 0); i < n; i++) { const a = q + (i * 6.283) / n + rnd(-0.3, 0.3); put('chair', x + Math.sin(a) * 0.85, z + Math.cos(a) * 0.85, { y, ry: a + Math.PI + rnd(-0.3, 0.3) }); } }
  // placa: farolas sobre el pretil, bancos, totem y coches junto a las celdas
  for (const x of [-142, -158, -174]) field.add('mt_fanal', x, Y + 1.2, P.z1 - 0.2, {}); for (const z of [-126, -104, -86]) field.add('mt_fanal', P.x0 + 0.2, Y + 0.98, z, {});
  for (const [x, z] of [[-72, -106.2], [-84.6, -106.2], [-97.5, -112.6]]) { field.add('mt_fanal', x, Y, z, {}); solids.cyl(x, Y - 0.3, z, 0.2, 4, 'mt_fanal'); take(x, z, 0.6); }
  for (let i = 0; i < 3; i++) put('bench', P.x1 - 11.3 - PAS * i - 0.2, AZ - 4.4, { y: Y, ry: Math.PI, rad: 1 }); put('mt_totem', -104.6, -80.6, { y: Y, ry: 0.5, rad: 0.8 }); put('bin', -103.4, -64.2, { y: Y, rad: 0.4 });
  const TINT = ['#c9cdd0', '#23282c', '#8d1f22', '#2d4a6b', '#e9e6dc', '#4c5a4a', '#a8a39a']; for (let i = 0; i < 7; i++) { if (i === 3) continue; put('mt_cotxe', -186.4 + i * 3.1, -115.6 + rnd(-0.3, 0.3), { y: Y, ry: (i % 3 ? 0 : Math.PI) + rnd(-0.04, 0.04), tint: TINT[i], rad: 1.6 }); }

  // dados con flores y cuencos de boj, como los de la placa: ordenan la vuelta sin estrecharla (quedan mas de 12 m de paso)
  for (const [x, z] of [[-102.6, -84.5], [-94.6, -84.5], [-131.6, -84.5], [-139.6, -84.5]]) put('mt_pilar', x, z, { y: Y, ry: 0.1, rad: 0.9 });
  for (const [x, z] of [[-98.9, -71.4], [-96.4, -72.9], [-93.9, -71.6], [-134.6, -70.6], [-137.1, -72.1], [-139.6, -70.8], [-72.2, -73.5], [-67.6, -73.5]]) put('mt_test', x, z, { y: Y, s: rnd(0.95, 1.15), rad: 1 });

  // recta: platanos, farolas con geranios, bancos y pilares por la acera del monasterio
  const sobre = (x) => x > E.x0 - 4 && x < E.x1 + 4; for (let x = -103; x < 152; x += 8.6) { if (sobre(x) || (x > -17 && x < 4) || (x > 50 && x < 62)) continue; put('mt_platan', x + rnd(-0.4, 0.4), (x < -57 ? -57.7 : -58.7) + rnd(-0.2, 0.2), { /* entre el tronco y las tiendas pasa un coche */ ry: R() * 6.28, s: rnd(0.92, 1.12), tint: pick(['#ffffff', '#f0f4dc', '#fff3d0']), rad: 1.2 }); }
  for (let x = -98.7; x < 200; x += 25.8) if (!sobre(x)) put('mt_fanal_g', x, -57.4, { rad: 0.6 }); for (let x = -41; x < -8; x += 6.6) put('bench', x, -61.9, { rad: 1 }); for (let x = -37.7; x < -8; x += 13.2) put('mt_pilar', x, -61.8, { rad: 0.9 });
  // acera del valle, antes del caballete: farolas, bancos de cara a la vista y maceteros
  for (let x = -132, i = 0; x < -54; x += 12.9, i++) { const s = T.project(x, -44, {}).s; if (k.nearCross(s, 4)) continue; if (i % 2) { at('bench', s, 11.7, { ry: k.face(s, 1), rad: 1 }); at('mt_test', s + 2.4, 11.8, { s: 0.85, rad: 0.9 }); } else at('mt_fanal_g', s, 12.0, { ry: k.face(s, -1), rad: 0.6 }); }
  put('mt_totem', -104.4, -59.4, { rad: 0.8 }); put('mt_totem', 57, -59.8, { rad: 0.8 }); for (const x of [-101, 58.6, 152]) put('bin', x, -58.8, { rad: 0.4 }); for (let i = 0; i < 6; i++) put('fence', -57 + i * 2.5, -58.0, { ry: rnd(-0.06, 0.06), rad: 0.5 });

  // paradas de mato: una calle de carpas que se cruza entera de punta a punta
  for (let i = 0; i < 12; i++) { const x = 4 + i * 4.1, z = -66.4 + rnd(-0.15, 0.15), ry = rnd(-0.03, 0.03); put('mt_tenda', x, z, { ry }); if (i % 6 !== 5) put('mt_parada', x + rnd(-0.1, 0.1), z + 0.75, { ry: ry + rnd(-0.05, 0.05) }); if (i % 2) put('crate', x + 1.9, z - 0.8, { ry: R() }); if (i % 3 === 0) put('bottle_crate', x - 1.6, z - 0.5, { ry: R() }); take(x, z, 2.4); }

  // pergola del paseo del valle: los postes, en el borde de fuera
  const sA = T.project(-48, -44, {}).s, sB = T.project(200, -47, {}).s, n = Math.floor((sB - sA) / 8); for (let i = 0; i < n; i++) { const s = sA + 8 * (i + 0.5), p = T.sample(s, 12.55, {}); field.add('mt_pergola', p.x, T.sample(s, 0, {}).y + 0.1, p.z, { ry: k.face(s, 1), s: [1.004, 1, 1], cell: 'pergola' + Math.floor(i / 4) }); if (i % 2) at('bench', s, 11.4, { ry: k.face(s, -1), rad: 1 }); }

  for (let i = 0; i < n; i += 2) at('mt_test', sA + 8 * (i + 0.5), 11.6, { s: 0.8, rad: 0.9 });

  // jardin del abside: cipreses en fila sobre el muro
  for (let x = JARDI.x0 + 5, i = 0; x < JARDI.x1 - 3; x += 7.4, i++) put('cypress', x, JARDI.z1 - 3.2 + rnd(-0.3, 0.3), { y: JARDI.y - 0.1, s: [0.75, rnd(1.15, 1.45), 0.75], ry: i, rad: 1 }); for (let x = JARDI.x0 + 9, i = 0; x < JARDI.x1 - 3; x += 14.8, i++) put('mt_platan', x, JARDI.z1 - 11, { y: JARDI.y - 0.1, s: 1.15, ry: i, rad: 2 }); for (let i = 0; i < 22; i++) field.add('bush', rnd(JARDI.x0 + 2, JARDI.x1 - 2), JARDI.y - 0.05, rnd(JARDI.z1 - 8, JARDI.z1 - 1.6), { ry: R() * 6.28, s: rnd(0.8, 1.3) });
  for (const [z, pas, s] of [[JARDI.z1 - 1.3, 1.5, 0.95], [JARDI.z1 - 7.4, 1.7, 0.85], [JARDI.z1 - 13.2, 1.9, 1.1]]) for (let x = JARDI.x0 + 2; x < JARDI.x1 - 2; x += pas) if (Math.abs(((x - JARDI.x0) % 24) - 12) > 2) field.add('bush', x + rnd(-0.2, 0.2), JARDI.y - 0.1, z + rnd(-0.15, 0.15), { ry: R() * 6.28, s: s * rnd(0.9, 1.1) }); // setos en hileras, con pasos

  // aparcamiento de autocares al final de la recta
  // en bateria y juntos: entre dos no cabe un coche, y por delante y por detras se pasa a lo ancho
  for (let i = 0; i < 9; i++) { const x = 161 + i * 3.75, z = -80 + rnd(-0.25, 0.25); put('mt_autocar', x, z, { ry: rnd(-0.012, 0.012), tint: ['#c0392b', '#2d6aa0', '#2f7d5b', '#e08a1e', '#5a4a8a'][(i * 2) % 5], rad: 1.8 }); }
  for (let i = 0; i < 4; i++) { const x = 154 + i * 14.5; put('mt_platan', x, -99.5, { ry: i * 1.7, s: 1.12, rad: 2 }); put('mt_test', x + 7.2, -99.5, { rad: 1 }); } // hilera entre los autocares y la roca
  for (let i = 0; i < 17; i++) { if (i % 7 === 3 || i % 5 === 4) continue; put('mt_cotxe', 149 + i * 3.2, -113.6 + rnd(-0.3, 0.3), { ry: (i % 3 ? 0 : Math.PI) + rnd(-0.05, 0.05), tint: TINT[(i * 3) % 7], rad: 1.6 }); } for (let i = 0; i < 6; i++) if (i !== 2) put('mt_cotxe', 150.5 + i * 0.1, -62 - i * 3.2, { ry: Math.PI / 2 + rnd(-0.05, 0.05), tint: TINT[(i + 3) % 7], rad: 1.6 });

  // pretil al pie de la roca: tapa la cuneta donde se clavaba el morro
  for (let i = 0; i < 4; i++) pretil(211.8, -117.2 + i * 13.6, 211.8, -103.6 + i * 13.6, { y: 122.56 - i * 0.14, pas: 13.6, boles: [i ? 0 : 1, 1] }); for (let z = -116; z < -63; z += 1.9) field.add('bush', 212.7 + rnd(-0.15, 0.25), 122.1, z + rnd(-0.4, 0.4), { ry: R() * 6.28, s: rnd(0.8, 1.15) });

  // ---------------------------------------------------------------- mirador dels Apostols
  // la acera entra 60 cm por encima de la terraza y el pretil quedaba a media rueda: se levanta en ese trozo
  { const y = 121.85, G = V(204, -34).frame(204.21, 121.1, -30.2, 0); pretil(204.21, -37, 204.21, -30.4, { y, pas: 9, boles: [1, 0], g: 0.25 }); for (let c = 0; c < 4; c++) { G.frame(204.21 + 0.4 * Math.sin((c * Math.PI) / 2), 121.1, -30.2 + 0.4 * Math.cos((c * Math.PI) / 2), (c * Math.PI) / 2); mur(G, -0.4, 0.4, 0, 1.78, { h: 0.6, pas: 0.8 }); } G.frame(204.21, 121.1, -30.2, 0); G.box(0, 1.85, 0, 0.94, 0.14, 0.94, L.matte, 1, MOLL, 'xXyYzZ'); solids.box(204.21, 122, -30.2, 0.42, 1, 0.42, 0, 'static', 'mur'); }
  { const cx = 250, cz = -14, y = M.y, a0 = 0.62, G = V(cx, cz).frame(cx, y, cz, 0), N = 40, rj = lin('#c08468').map((v) => v * 1.2), bl = lin('#efe9dd');
    for (let i = 0; i < N; i++) { const a = (i / N) * 6.2832, b = ((i + 1) / N) * 6.2832, q = (r, t, h = 0.05) => [r * Math.sin(t), h, r * Math.cos(t)], blanc = i % 5 === 0; for (const [r0, r1, c] of [[0, 2.2, bl], [2.2, 9.6, blanc ? bl : rj], [9.6, 10.3, bl]]) G.quad(q(r1, a), q(r1, b), q(r0, b), q(r0, a), c === rj ? L.tilefloor : L.concrete, c === rj ? 1.2 : 2.5, c === rj ? [1.25, 0.95, 0.8] : [1.5, 1.42, 1.28]); }
    for (const d of [-1.5, -0.5, 0.5, 1.5]) { const ry = a0 + d * 0.6632; field.add('mt_mirador', cx, y, cz, { ry, cell: 'mirador' }); for (const e of [-0.166, 0.166]) solids.box(cx + 10.35 * Math.sin(ry + e), y + 2.5, cz + 10.35 * Math.cos(ry + e), 1.72, 2.7, 0.3, ry + e, 'static', 'mirador'); }
    const f = a0 - 1.42, px = cx + 10.45 * Math.sin(f), pz = cz + 10.45 * Math.cos(f); for (let i = 0; i < 4; i++) { const t = f + (i * Math.PI) / 2; G.frame(px + 0.75 * Math.sin(t), y, pz + 0.75 * Math.cos(t), t); mur(G, -0.75, 0.75, -0.3, 6.3, { h: 0.7, pas: 0.8, P: ['#a98d68', '#b89a72', '#9c805c'].map(lin), rosa: 0 }); } G.frame(px, y, pz, f); G.box(0, 6.38, 0, 1.7, 0.18, 1.7, L.matte, 1, MOLL, 'xXyYzZ'); solids.box(px, y + 3, pz, 0.75, 3.3, 0.75, f, 'static', 'mirador');
    // restaurante: fajas inclinadas de hormigon lavado a paneles, ventana corrida de montante fino y estores a medio bajar
    const bx = 219, bz = -0.5, hx = 12, hz = 6.5, B = V(bx, bz), hor = lin('#c9b59a').map((v) => v * 1.25), vid = [0.014, 0.019, 0.022], bla = lin('#d9d6cc'), ESTOR = ['#9a5d47', '#b97d64', '#c99a80', '#cfc8b8'].map(lin);
    const costats = (fn) => { for (let c = 0; c < 4; c++) { B.frame(bx, y, bz, (c * Math.PI) / 2); fn(c % 2 ? hz : hx, c % 2 ? hx : hz, c); } };
    const faixa = (y0, v0, y1, v1) => { costats((a, d) => { const n = Math.round(a / 1.2); for (let i = 0; i < n; i++) { const u = -1 + (2 * i) / n, w = -1 + (2 * (i + 1)) / n, q = rnd(0.9, 1.06); B.quad([u * (a + v0), y0, d + v0], [w * (a + v0) - 0.03, y0, d + v0], [w * (a + v1) - 0.03, y1, d + v1], [u * (a + v1), y1, d + v1], L.concrete, 2.5, hor.map((v) => v * q)); } });
      B.frame(bx, y, bz, 0); const X = hx + v0 - 0.04, Zz = hz + v0 - 0.04; B.quad([-X, y0, -Zz], [X, y0, -Zz], [X, y0, Zz], [-X, y0, Zz], L.matte, 1, hor.map((v) => v * 0.7)); B.box(0, y1 - 0.2, 0, 2 * (hx + v1), 0.4, 2 * (hz + v1), L.matte, 1, hor.map((v) => v * 0.8), 'Y'); B.box(0, (y0 + y1) / 2, 0, 2 * hx + 2 * Math.min(v0, v1) - 0.1, y1 - y0, 2 * hz + 2 * Math.min(v0, v1) - 0.1, L.matte, 1, [0.05, 0.045, 0.04], 'xXzZ'); };
    B.frame(bx, y, bz, 0).box(0, 3.7, 0, 2 * hx - 0.5, 7.0, 2 * hz - 0.5, L.gloss, 1, vid, 'xXzZ'); faixa(-0.4, 0, 0.95, 0); faixa(3.0, 0.5, 4.45, 0.12); faixa(6.75, 0.72, 8.3, 0.2);
    for (const [y0, y1] of [[0.95, 3.0], [4.45, 6.75]]) costats((a, d, c) => { const n = Math.round(a / 0.6), p = (2 * a - 0.4) / n; B.box(0, y1 - 0.62, d - 0.17, 2 * a - 0.4, 0.07, 0.1, L.matte, 1, bla, 'yYZ'); for (let i = 0; i <= n; i++) { const x = -a + 0.2 + i * p; B.box(x, (y0 + y1) / 2, d - 0.17, i % 4 ? 0.07 : 0.2, y1 - y0, 0.14, L.matte, 1, bla, 'xXZ'); if (i === n) continue; const e = R(); if (e < 0.34) continue; const h = e < 0.6 ? 1 : rnd(0.35, 0.85), k = y1 < 4 && R() < 0.3 ? 3 : c === 2 && i < n / 2 ? 0 : 1 + Math.floor(R() * 2), q = rnd(0.8, 1); B.quad([x + 0.05, y1 - 0.62 - h * (y1 - 0.62 - y0), d - 0.22], [x + p - 0.05, y1 - 0.62 - h * (y1 - 0.62 - y0), d - 0.22], [x + p - 0.05, y1 - 0.62, d - 0.22], [x + 0.05, y1 - 0.62, d - 0.22], L.canvas, 0.5, ESTOR[k].map((v) => v * q)); } });
    B.frame(bx, y, bz, 0); B.box(-6, 9.4, 1, 7, 2.2, 5, L.stucco, 2.5, lin('#c39076'), 'xXzZ'); B.box(-6, 10.6, 1, 7.4, 0.3, 5.4, L.matte, 1, hor, 'xXyYzZ'); B.box(-3.6, 9.2, 3.52, 1.0, 1.8, 0.06, L.matte, 1, [0.05, 0.05, 0.05], 'Z'); for (const h of [0.55, 1.05]) costats((a, d) => B.box(0, 8.3 + h, d - 0.15, 2 * a - 0.3, 0.05, 0.05, L.matte, 1, [0.03, 0.09, 0.07], 'yYzZ')); costats((a, d) => { for (let i = 0, n = Math.round(a / 1.1); i < n; i++) B.box(-a + 0.15 + (i * (2 * a - 0.3)) / n, 8.83, d - 0.15, 0.05, 1.05, 0.05, L.matte, 1, [0.03, 0.09, 0.07], 'xXzZ'); }); // terraza de arriba, con barandilla
    solids.box(bx, y + 3.7, bz, hx, 4.5, hz, 0, 'static', 'restaurant'); for (const [x, z] of [[235.2, -6], [235.6, -1.6], [235.2, 2.8], [213, -10.6], [218, -10.8], [223, -10.6]]) taula(x, z, y + 0.02, x, '#e0813f'); put('mt_totem', 233.4, -12.4, { y, ry: 2.6, rad: 0.8 }); put('mt_test', 208.6, -10.4, { y, rad: 1 }); put('mt_test', 230.6, -9.4, { y, rad: 1 }); take(cx, cz, 12); for (const [x, z] of [[212, -42], [221, -40], [230, -40], [239, -40], [247, -42], [253, -48], [258, -54], [263, -60]]) take(x, z, 6.5); /* entrada y salida del lazo, sin arboles */ take(bx - 6, bz, 9); take(bx + 6, bz, 9);
  }
  void ctx;
}
