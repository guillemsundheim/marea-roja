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
    + 60 * smoothstep(-520, -700, x);           // punta oeste
}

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
const gauss = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
/** Altura del terreno SIN la carretera (la colina del tunel esta entera). */
export function naturalHeight(x, z) {
  const d = coastZ(x) - z; // >0 tierra adentro
  const cape = smoothstep(530, 610, x) + smoothstep(-590, -690, x) * 0.7; // zonas rocosas
  if (d < 0) {
    const beach = -13 * (1 - Math.exp(d / 95)) - 0.012 * -d, cliff = -14 * (1 - Math.exp(d / 14));
    return lerp(beach, cliff, clamp(cape, 0, 1)) + fbm(x / 26, z / 26, 3, 5) * 0.35 * smoothstep(0, -25, d);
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
  return h;
}
const _p = {};
/** Altura final del terreno (con la explanacion de la carretera). En el puente es el terreno/fondo de debajo;
 *  en el tunel es la zanja a cota de calzada (la colina de encima se construye con naturalHeight). */
export function heightAt(x, z) {
  const n = naturalHeight(x, z), p = project(x, z, _p);
  if (p.dist > 90) return n;
  const onBridge = inner(p.s, ZONES.puente, 14), inTunnel = inner(p.s, ZONES.tunel, 6);
  const edge = p.hw + lerp(3.2, 2.0, inTunnel), dh = Math.abs(n - p.y);
  const fall = lerp(6 + dh * 1.7, 1.2, inTunnel);
  const w = (1 - smoothstep(edge, edge + fall, Math.abs(p.lat) + Math.max(0, p.dist - Math.abs(p.lat)))) * (1 - onBridge);
  return lerp(n, p.y - 0.02, w);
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
  const h = heightAt(x, z), d = coastZ(x) - z;
  if (h < -0.25) return 'water';
  const rocky = x > 575 || x < -650;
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
