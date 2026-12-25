// Circuito + terreno analiticos. Fuente de verdad de TODA la geometria del mundo (JS puro, sin three).
// Ejes: +Y arriba, +Z hacia el mar, metros. Nivel del mar y = 0. Sentido de carrera en la recta de playa: +X.
// Derecha de la pista = (-tz, 0, tx): en la recta de playa la derecha (lat > 0) es el MAR.
import { fbm, clamp, lerp, smoothstep } from './noise.js';

export const BOUNDS = { minX: -820, maxX: 900, minZ: -520, maxZ: 420 };

// x, y, z, semiancho de calzada
const CP = [
  [-330, 3.2, -33, 8], [-190, 3.2, -26, 8], [-40, 3.2, -34, 8], [110, 3.3, -25, 8], [240, 3.8, -28, 8],
  [345, 6.0, 2, 7], [430, 9.0, 52, 6.5], [530, 11.5, 86, 6.5], [622, 15, 62, 6.5],
  [676, 21, -22, 6.5], [664, 28, -122, 6.5], [582, 34, -206, 6.5], [462, 38, -250, 6.5],
  [325, 35, -262, 6.5], [196, 27, -226, 6.5], [88, 20, -172, 6], [-34, 15.5, -178, 6], [-160, 13, -214, 6],
  [-292, 12, -206, 6], [-400, 11, -246, 6.5], [-508, 9, -222, 6.5], [-570, 6.2, -140, 7], [-530, 4.0, -64, 7.5], [-440, 3.3, -40, 8],
];

/** Costa: z de la orilla (altura natural 0) para cada x. Tierra en z < coastZ(x). */
export function coastZ(x) {
  return 44 + 9 * Math.sin(x / 95 + 0.6) + 5 * Math.sin(x / 41)
    - 88 * Math.exp(-(((x - 440) / 62) ** 2))   // bahia que cruza el puente
    + 100 * Math.exp(-(((x - 655) / 88) ** 2))  // cabo rocoso
    + 30 * Math.exp(-(((x - 276) / 72) ** 4))   // la Punta, con la iglesia encima
    + 60 * smoothstep(-520, -700, x);           // punta oeste
}

/** Orilla de roca (1) o de arena (0). */
export const rockyShore = (x) => clamp(smoothstep(530, 600, x) + smoothstep(-590, -670, x) + smoothstep(237, 247, x) * smoothstep(374, 354, x), 0, 1);

// ---------------------------------------------------------------- muestreo del eje
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
const raw = [];
for (let i = 0; i < CP.length; i++) {
  const p = [-1, 0, 1, 2].map((k) => CP[(i + k + CP.length) % CP.length]);
  for (let j = 0; j < 200; j++) raw.push([0, 1, 2, 3].map((k) => cr(p[0][k], p[1][k], p[2][k], p[3][k], j / 200)));
}
const cum = [0];
for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[2] - a[2])); }
/** Longitud (en planta) de una vuelta. */
export const LENGTH = cum[raw.length];
/** Numero de muestras del eje; paso DS ~ 1 m. */
export const N = Math.round(LENGTH);
export const DS = LENGTH / N;
const F = () => new Float64Array(N);
/** Muestras del eje: posicion, tangente en planta, semiancho, curvatura (+ = gira a la derecha), peralte. */
export const S = { x: F(), y: F(), z: F(), tx: F(), tz: F(), hw: F(), k: F(), bank: F() };
for (let i = 0, j = 0; i < N; i++) {
  const s = i * DS; while (cum[j + 1] < s) j++;
  const t = (s - cum[j]) / (cum[j + 1] - cum[j]), a = raw[j], b = raw[(j + 1) % raw.length];
  S.x[i] = lerp(a[0], b[0], t); S.y[i] = lerp(a[1], b[1], t); S.z[i] = lerp(a[2], b[2], t); S.hw[i] = lerp(a[3], b[3], t);
}
const wrapI = (i) => ((i % N) + N) % N;
for (let i = 0; i < N; i++) {
  const a = wrapI(i - 1), b = wrapI(i + 1), dx = S.x[b] - S.x[a], dz = S.z[b] - S.z[a], l = Math.hypot(dx, dz);
  S.tx[i] = dx / l; S.tz[i] = dz / l;
}
for (let i = 0; i < N; i++) {
  const a = wrapI(i - 6), b = wrapI(i + 6);
  S.k[i] = (S.tx[a] * S.tz[b] - S.tz[a] * S.tx[b]) / (12 * DS);
}
for (let i = 0; i < N; i++) {
  let m = 0; for (let j = -20; j <= 20; j++) m += S.k[wrapI(i + j)];
  S.bank[i] = clamp((-m / 41) * 5, -0.07, 0.07); // altura extra = lat * bank: el interior queda mas bajo
}

export const wrapS = (s) => ((s % LENGTH) + LENGTH) % LENGTH;
/** Punto del circuito en s (m), con desplazamiento lateral (derecha +). */
export function sample(s, lat = 0, out = {}) {
  const f = wrapS(s) / DS, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
  let tx = lerp(S.tx[i], S.tx[j], t), tz = lerp(S.tz[i], S.tz[j], t); const l = Math.hypot(tx, tz); tx /= l; tz /= l;
  const bank = lerp(S.bank[i], S.bank[j], t), hw = lerp(S.hw[i], S.hw[j], t);
  out.x = lerp(S.x[i], S.x[j], t) - tz * lat; out.z = lerp(S.z[i], S.z[j], t) + tx * lat;
  out.y = lerp(S.y[i], S.y[j], t) + clamp(lat, -hw - 2, hw + 2) * bank;
  out.tx = tx; out.tz = tz; out.rx = -tz; out.rz = tx; out.hw = hw; out.k = lerp(S.k[i], S.k[j], t); out.bank = bank;
  out.slope = (S.y[j] - S.y[i]) / DS;
  out.heading = Math.atan2(tx, tz); // rotation.y para que +Z local mire hacia delante
  return out;
}

// ---------------------------------------------------------------- proyeccion rapida
const CELL = 8, GX = Math.ceil((BOUNDS.maxX - BOUNDS.minX) / CELL), GZ = Math.ceil((BOUNDS.maxZ - BOUNDS.minZ) / CELL);
const grid = new Uint16Array(GX * GZ);
for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
  const x = BOUNDS.minX + (gx + 0.5) * CELL, z = BOUNDS.minZ + (gz + 0.5) * CELL; let bi = 0, bd = 1e18;
  for (let i = 0; i < N; i += 4) { const d = (S.x[i] - x) ** 2 + (S.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  grid[gz * GX + gx] = bi;
}
/** Proyecta (x,z) sobre el eje. out: { s, lat (derecha +), dist, y (altura de calzada con peralte), hw, i } */
export function project(x, z, out = {}) {
  const gx = clamp(Math.floor((x - BOUNDS.minX) / CELL), 0, GX - 1), gz = clamp(Math.floor((z - BOUNDS.minZ) / CELL), 0, GZ - 1);
  let c = grid[gz * GX + gx], bd = 1e18;
  for (let step = 6; step >= 1; step = step === 6 ? 1 : 0) {
    const c0 = c, r = step === 6 ? 18 : 6;
    for (let k = -r; k <= r; k += step) { const i = wrapI(c0 + k), d = (S.x[i] - x) ** 2 + (S.z[i] - z) ** 2; if (d < bd) { bd = d; c = i; } }
  }
  const t = clamp(((x - S.x[c]) * S.tx[c] + (z - S.z[c]) * S.tz[c]) / DS, -1, 1), f = c + t;
  const i = wrapI(Math.floor(f)), j = (i + 1) % N, u = f - Math.floor(f);
  const px = lerp(S.x[i], S.x[j], u), pz = lerp(S.z[i], S.z[j], u), tx = lerp(S.tx[i], S.tx[j], u), tz = lerp(S.tz[i], S.tz[j], u);
  out.lat = -(x - px) * tz + (z - pz) * tx; out.dist = Math.hypot(x - px, z - pz); out.s = wrapS(f * DS); out.i = i;
  out.hw = lerp(S.hw[i], S.hw[j], u);
  out.y = lerp(S.y[i], S.y[j], u) + clamp(out.lat, -out.hw - 2, out.hw + 2) * lerp(S.bank[i], S.bank[j], u);
  return out;
}

// ---------------------------------------------------------------- zonas (rangos de s; pueden cruzar la meta)
const sNear = (x, z) => project(x, z).s;
export const ZONES = {
  paseo: [sNear(-440, -40), sNear(285, -20)],       // paseo maritimo: recta de playa
  puente: [sNear(352, 5), sNear(588, 80)],          // puente sobre la bahia
  cabo: [sNear(588, 80), sNear(672, -60)],          // cabo rocoso con acantilado
  subida: [sNear(672, -60), sNear(470, -249)],
  tunel: [sNear(440, -254), sNear(285, -256)],      // tunel bajo la colina
  bajada: [sNear(285, -256), sNear(100, -176)],
  pueblo: [sNear(100, -176), sNear(-300, -207)],    // calle del pueblo blanco
  curvas: [sNear(-300, -207), sNear(-440, -40)],
};
export const inRange = (s, [a, b], pad = 0) => { const l = wrapS(b - a) + 2 * pad; return wrapS(s - a + pad) <= l; };
export function zoneAt(s) { for (const k in ZONES) if (inRange(s, ZONES[k])) return k; return 'paseo'; }
/** 1 dentro del rango, cae a 0 en `f` metros hacia DENTRO de los extremos. */
const inner = (s, [a, b], f) => { const l = wrapS(b - a), d = wrapS(s - a); return d > l ? 0 : smoothstep(0, f, Math.min(d, l - d)); };

// ---------------------------------------------------------------- terreno
/** La Punta de Sitges: cerro de roca con un suelo construido encima (plaza de la iglesia, calle de bajada, Maricel). Las medidas
 *  las comparten el terreno, los muros (props/sitges.js) y los modelos, que tienen su origen en el centro de la fachada. */
export const PUNTA = {
  F: 11.6, x0: 262, x1: 352, z1: 64,                                        // cota del suelo y caras exteriores de los muros
  church: { x: 276, z: 40 },                                                // centro de la fachada, que mira a -X
  stair: { x0: 235, x1: 262, z0: 47, z1: 54, y: 2.7 },                      // escalinata: de la playa a la plaza
  /** Eje de la calle que baja a la carretera, con 4,2 m a cada lado. */
  street: [[296, 19], [312, 22], [322, 21], [331, 15.5], [338, 9.5], [343, 5]], half: 4.2, down: [17, 48, 5.95],
  row: (s) => (inRange(s, ZONES.paseo) ? 15.5 : 12.5),                      // lateral de las casas que dan la espalda a la calle
};
/** Espigones de la playa: x, y hasta donde entran en el mar. */
export const GROYNES = [[-318, 30], [-118, 32], [62, 31]];
const box2 = (x, z, x0, x1, z0, z1, r) => { const a = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, b = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + r; return r - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(0, Math.max(a, b)); }; // > 0 dentro
const inPunta = (x, z) => x > 208 && x < 372 && z > -14 && z < 92;
const mound = (d, top) => lerp(-9, top, smoothstep(-10, 8, d));
/** Distancia (m, > 0 dentro) al borde de la roca de la Punta. */
export function puntaRock(x, z) {
  if (!inPunta(x, z)) return -99; const n = 2.6 * fbm(x / 11, z / 11, 3, 17);
  return n + Math.max(box2(x, z, 272, 357, 40, 73, 11), box2(x, z, 326, 358, 21, 73, 10), box2(x, z, 241, 300, 57.5, 75, 8) - 0.6);
}
const _s = { d: 0, l: 0, n: false };
/** Calle de la Punta: distancia al eje, metros recorridos hasta el punto mas cercano y si cae del lado de la carretera (n). */
export function streetAt(x, z) {
  const L = PUNTA.street; let m = 1e9, l = 0, run = 0;
  for (let i = 0; i < L.length - 1; i++) { const [a, b] = L[i], u = L[i + 1][0] - a, v = L[i + 1][1] - b, n = Math.hypot(u, v), t = clamp(((x - a) * u + (z - b) * v) / (n * n), 0, 1), d = Math.hypot(x - a - u * t, z - b - v * t); if (d < m) { m = d; l = run + n * t; _s.n = u * (z - b) - v * (x - a) < 0; } run += n; }
  _s.d = m; _s.l = l; return _s;
}
/** Cota de la calle a l metros de su principio: llana hasta detras del abside y luego en cuesta, con los extremos redondeados. */
export function streetY(l) { const [a, b, y] = PUNTA.down, t = clamp((l - a) / (b - a), 0, 1), q = 0.2, k = 1 / (1 - q); return lerp(PUNTA.F, y, t < q ? (k * t * t) / (2 * q) : t > 1 - q ? 1 - (k * (1 - t) ** 2) / (2 * q) : k * (t - q / 2)); }
/** Suelo construido sobre la Punta: su cota en (x, z), o NaN fuera. p = project(x, z). */
export function terraceAt(x, z, p) {
  const { F, x0, x1, z1, stair: e } = PUNTA; if (!inPunta(x, z)) return NaN;
  if (z >= e.z0 + 1 && z <= e.z1 - 1 && x >= e.x0 && x < x0) return lerp(e.y, F, (x - e.x0) / (e.x1 - e.x0)) - 0.35; // debajo de los peldaños
  if (x >= x0 - 38 && x <= e.x0 && z >= e.z0 - 3 && z <= e.z1 + 3 && x >= e.x0 - 11) return e.y;                    // rellano al pie
  const south = x > 324 ? 61 : z1 - 1; // desde Maricel, las casas caen a plomo sobre la roca
  const main = x >= x0 + (z >= e.z0 && z <= e.z1 ? 0 : 1) && x <= x1 - 1 && z <= south;
  if (main && z >= 29) return F;
  const back = p.lat >= PUNTA.row(p.s) + 9.8 && p.lat < 90; // detras de las casas de la carretera
  if (main && back && x <= 314 && (p.s < 652.9 || streetAt(x, z).d <= PUNTA.half + 0.7 || !_s.n)) return F; // pasada la ultima casa, el borde es el de la calle
  if (x > 310 && x <= x1 + 1 && z <= 30 && p.lat > p.hw + 3) { const q = streetAt(x, z); if (q.d <= PUNTA.half + (q.n ? 0.7 : 0) || (!q.n && x > 314)) return streetY(q.l); }
  return NaN;
}
/** Acera de la Punta: entre la carretera y las casas o el muro de la calle, a cota de calzada. 0..1 */
export function apron(x, z, p) { return p.lat > 0 && p.lat < 30 && p.s > 606 && p.s < 688 && inPunta(x, z) && (p.lat < p.hw + 3.2 || streetAt(x, z).n) ? smoothstep(606, 616, p.s) * (1 - smoothstep(684, 688, p.s)) : 0; }
/** Obra y roca con cantos: ahi la malla del suelo baja a celdas de 1 m y no se mezcla con el relieve horneado. 0..1 */
export function detailAt(x, z) {
  if (inPunta(x, z)) return 1; const d = coastZ(x) - z; if (d > 12) return 0;
  for (const [gx, len] of GROYNES) if (Math.abs(x - gx) < 14 && d > -len - 16) return 1; return 0;
}
/** El terreno h, con lo construido de la Punta encima. Los bordes son escalones de 1 m: los tapan los muros. */
export function terrace(x, z, h, p) {
  if (!inPunta(x, z)) return h; const y = terraceAt(x, z, p), k = apron(x, z, p); if (k) h = Math.max(h, lerp(h, p.y - 0.02, k));
  if (y === y) return lerp(y, p.s > 616 && p.s < 688 ? Math.max(h, p.y - 0.02) : h, 1 - smoothstep(p.hw + 2.6, p.hw + 7, p.dist));
  const e = PUNTA.stair, dx = Math.max(e.x0 - 11 - x, 0, x - e.x0), dz = Math.max(e.z0 - 3 - z, 0, z - e.z1 - 3); h = Math.max(h, e.y - 0.24 * Math.hypot(dx, dz)); // la arena sube hasta el rellano
  if (x > 312 && z < 32 && !k) { const q = streetAt(x, z), d = Math.min(q.d - PUNTA.half, x > x1a ? Math.hypot(x - x1a, Math.max(0, 14 - z)) : 1e9); h = Math.max(h, streetY(q.l) - 1.05 * Math.max(0, d)); } // taludes de la calle
  return h;
}
const x1a = PUNTA.x1 + 1;
const gauss = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
/** Altura del terreno SIN la carretera (la colina del tunel esta entera). */
export function naturalHeight(x, z) {
  const d = coastZ(x) - z; // >0 tierra adentro
  const cape = smoothstep(530, 610, x) + smoothstep(-590, -690, x) * 0.7; // zonas rocosas
  if (d < 0) {
    const beach = -13 * (1 - Math.exp(d / 95)) - 0.012 * -d, cliff = -14 * (1 - Math.exp(d / 14));
    let sea = lerp(beach, cliff, clamp(cape, 0, 1)) + fbm(x / 26, z / 26, 3, 5) * 0.35 * smoothstep(0, -25, d);
    for (const [gx, len] of GROYNES) if (Math.abs(x - gx) < 14) sea = Math.max(sea, 0.9 - 0.85 * Math.max(0, Math.hypot(x - gx, Math.max(0, -d - len)) - 2.2)); // escollera
    return rockUp(x, z, sea);
  }
  let beach = 2.6 * (1 - Math.exp(-d / 30)) + 0.1 * fbm(x / 9, z / 9, 3, 9) * smoothstep(6, 30, d); // arena suave
  beach += smoothstep(66, 110, d) * 1.0;
  const inl = smoothstep(95, 330, d);
  beach += inl * 12 + inl * 9 * (fbm(x / 120, z / 120, 4, 2) + 0.35);
  // sierra al norte: cierra el mapa
  beach += smoothstep(-275, -480, z) * (95 + 55 * fbm(x / 140, z / 140, 5, 21));
  // cabo rocoso con acantilado y cierres laterales este / oeste
  const rock = 13 * smoothstep(0, 24, d) + 9 * smoothstep(24, 110, d) + 4.5 * fbm(x / 32, z / 32, 4, 33) * smoothstep(4, 40, d);
  let h = lerp(beach, Math.max(beach, rock), clamp(cape, 0, 1));
  h += gauss(x, z, 378, -262, 105, 62) * 50;                                  // colina del tunel
  h += smoothstep(700, 860, x) * smoothstep(0, 60, d) * (55 + 30 * fbm(x / 90, z / 90, 4, 41));
  h += smoothstep(-620, -760, x) * smoothstep(0, 60, d) * (45 + 25 * fbm(x / 90, z / 90, 4, 43));
  return rockUp(x, z, h);
}
function rockUp(x, z, h) { const d = puntaRock(x, z); return d < -12 ? h : Math.max(h, mound(d, 6.4 - 1.9 * smoothstep(272, 258, x)) + 0.7 * fbm(x / 6, z / 6, 3, 23) * smoothstep(-8, 0, d)); }
const _p = {};
/** Altura final del terreno (con la explanacion de la carretera). En el puente es el terreno/fondo de debajo;
 *  en el tunel es la zanja a cota de calzada (la colina de encima se construye con naturalHeight). */
export function heightAt(x, z) {
  const n = naturalHeight(x, z), p = project(x, z, _p);
  if (p.dist > 90) return terrace(x, z, n, p);
  const onBridge = inner(p.s, ZONES.puente, 14), inTunnel = inner(p.s, ZONES.tunel, 6);
  const edge = p.hw + lerp(3.2, 2.0, inTunnel), dh = Math.abs(n - p.y);
  const fall = lerp(6 + dh * 1.7, 1.2, inTunnel);
  const w = (1 - smoothstep(edge, edge + fall, Math.abs(p.lat) + Math.max(0, p.dist - Math.abs(p.lat)))) * (1 - onBridge);
  return terrace(x, z, lerp(n, p.y - 0.02, w), p);
}
export function normalAt(x, z, out = {}, e = 0.6) {
  const nx = heightAt(x - e, z) - heightAt(x + e, z), nz = heightAt(x, z - e) - heightAt(x, z + e), l = Math.hypot(nx, 2 * e, nz);
  out.x = nx / l; out.y = (2 * e) / l; out.z = nz / l; return out;
}

export const SURFACES = {
  asphalt: { grip: 1.0, drag: 0.0 }, curb: { grip: 0.95, drag: 0.0 }, paving: { grip: 0.95, drag: 0.0 },
  sand: { grip: 0.62, drag: 0.35 }, wetSand: { grip: 0.75, drag: 0.15 }, water: { grip: 0.45, drag: 1.6 },
  grass: { grip: 0.7, drag: 0.12 }, dirt: { grip: 0.75, drag: 0.08 }, rock: { grip: 0.8, drag: 0.1 },
};
/** Ancho (m) de acera/paseo a cada lado, fuera de la calzada: [izquierda, derecha]. */
export function sidewalk(s) {
  if (inRange(s, ZONES.paseo)) return [5, 7];
  if (inRange(s, ZONES.pueblo)) return [3, 3];
  if (inRange(s, ZONES.puente)) return [1.6, 1.6];
  if (inRange(s, ZONES.tunel)) return [1.4, 1.4];
  return [0, 0];
}
const _q = {};
/** Tipo de superficie del SUELO en (x,z): clave de SURFACES. */
export function surfaceAt(x, z) {
  const p = project(x, z, _q), a = Math.abs(p.lat);
  if (p.dist < p.hw + 12) {
    if (a <= p.hw) return 'asphalt';
    const sw = sidewalk(p.s)[p.lat < 0 ? 0 : 1];
    if (sw && a <= p.hw + sw) return 'paving';
    if (!sw && a <= p.hw + 0.6) return 'curb';
  }
  if (terraceAt(x, z, p) > 0) return 'paving';
  const h = heightAt(x, z), d = coastZ(x) - z;
  if (h < -0.25) return 'water';
  const rocky = x > 575 || x < -650 || puntaRock(x, z) > -3;
  if (h < 0.55 && !rocky) return 'wetSand';
  if (d < 78 && !rocky) return 'sand';
  const n = normalAt(x, z, {}, 1.5);
  if (n.y < 0.8) return 'rock';
  if (rocky && d < 40) return 'rock';
  if (p.dist < p.hw + 4) return 'dirt';
  return fbm(x / 30, z / 30, 3, 77) > 0.12 ? 'dirt' : 'grass';
}

// ---------------------------------------------------------------- carrera
/** Meta en s = START_S, dentro del paseo. */
export const START_S = sNear(-300, -31);
export const CHECKPOINTS = Array.from({ length: 8 }, (_, i) => wrapS(START_S + (i * LENGTH) / 8)); // el 0 es la meta
/** Parrilla: puesto i (0 = primero). */
export function gridSlot(i) { return sample(START_S - 10 - i * 8, i % 2 ? 3.2 : -3.2); }
