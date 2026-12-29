// Motor del trazado: muestreo del eje, proyeccion, zonas, explanacion y checkpoints. Con la definicion del mapa elegido
// (core/mapas/*.js) es la fuente de verdad de TODA la geometria del mundo. JS puro, sin three.
// Ejes: +Y arriba, metros. Derecha de la pista (lat > 0) = (-tz, 0, tx). En Sitges +Z va hacia el mar, a cota y = 0.
import { clamp, lerp, smoothstep } from './noise.js';
import { MAPA } from './mapa.js';
import sitges from './mapas/sitges.js';
import montserrat from './mapas/montserrat.js';
import nuria from './mapas/nuria.js';
import tarragona from './mapas/tarragona.js';

export { MAPA };
/** Definicion del mapa que se juega: { id, CP, BOUNDS, start, zones(sNear), create(E), ... }. */
export const DEF = { sitges, montserrat, nuria, tarragona }[MAPA];
export const BOUNDS = DEF.BOUNDS;
const CP = DEF.CP;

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
/** Rangos de s de cada tramo. Un mapa puede no tener alguno (paseo, puente, tunel...): inRange lo da por no pisado. */
export const ZONES = DEF.zones(sNear, wrapS);
export const inRange = (s, r, pad = 0) => { if (!r) return false; const l = wrapS(r[1] - r[0]) + 2 * pad; return wrapS(s - r[0] + pad) <= l; };
export function zoneAt(s) { for (const k in ZONES) if (inRange(s, ZONES[k])) return k; return Object.keys(ZONES)[0]; }
/** 1 dentro del rango, cae a 0 en `f` metros hacia DENTRO de los extremos. */
const inner = (s, r, f) => { if (!r) return 0; const l = wrapS(r[1] - r[0]), d = wrapS(s - r[0]); return d > l ? 0 : smoothstep(0, f, Math.min(d, l - d)); };

// ---------------------------------------------------------------- terreno
const _p = {};
const LAND = { // lo que un mapa sin mar ni Punta no define
  LLOC: null, coastZ: () => 1e4, COSTA: null, rockyShore: () => 0, PUNTA: null, GROYNES: [], puntaRock: () => -99, streetAt: () => ({ d: 1e9, l: 0, n: false }), streetY: () => 0,
  terraceAt: () => NaN, apron: () => 0, detailAt: () => 0, terrace: (x, z, h) => h, naturalHeight: () => 1, sidewalk: () => [0, 0], surfaceAt: () => 'asphalt', ferm: () => false, heightAt: explanada, farHeight: null, still: null, uplift: () => 1, masks: null,
};
const E = { MAPA, LENGTH, N, DS, S, ZONES, BOUNDS, wrapS, sample, project, inRange, inner, explanada, heightAt: (x, z) => heightAt(x, z), normalAt };
export const {
  /** Medidas propias del mapa que comparten terreno, decorado y pruebas (en Montserrat: pie de la muralla, borde del precipicio, solares...). */
  LLOC,
  /** Costa: z de la orilla (altura natural 0) para cada x. Tierra en z < coastZ(x). */
  coastZ,
  /** La misma costa en tabla { x0, pas, z } (core/costa.js), para los sombreadores del mar; nulo: la formula de Sitges. */
  COSTA,
  /** Orilla de roca (1) o de arena (0). */
  rockyShore,
  /** La Punta de Sitges y sus accesos (ver mapas/sitges.js); nulo en otros mapas. */
  PUNTA, GROYNES, puntaRock, streetAt, streetY,
  /** Suelo construido encima del terreno: su cota en (x, z), o NaN fuera. p = project(x, z). */
  terraceAt, apron,
  /** Obra y roca con cantos: ahi la malla del suelo baja a celdas de 1 m y no se mezcla con el relieve horneado. 0..1 */
  detailAt, terrace,
  /** Altura del terreno SIN la carretera (la colina del tunel esta entera). */
  naturalHeight,
  /** Altura final del terreno (con la explanacion de la carretera). En el puente es el terreno/fondo de debajo;
   *  en el tunel es la zanja a cota de calzada (la colina de encima se construye con naturalHeight). */
  heightAt,
  /** Ancho (m) de acera/paseo a cada lado, fuera de la calzada: [izquierda, derecha]. */
  sidewalk,
  /** Tipo de superficie del SUELO en (x,z): clave de SURFACES. */
  surfaceAt,
  /** true donde ir mas bajo que la carretera no es haberse caido (atajos, pistas, hielo). */
  ferm,
  /** Solo para hornear. farHeight(x, z): relieve de fuera de BOUNDS antes de erosionar; still(x, z): donde la erosion no toca;
   *  uplift(x, z): cuanta sierra levanta la erosion (0..1); masks(x, z, g, out): [arena, hierba, roca, borde, sierra] en 0..1. Nulos = los de Sitges. */
  farHeight, still, uplift, masks,
} = { ...LAND, ...DEF.create(E) };
/** false: mapa de tierra adentro, sin oceano ni playa. */
export const MAR = !!DEF.mar;


/** Explanacion comun: el terreno se allana a cota de calzada y sube o baja hasta el natural en talud. */
function explanada(x, z) {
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
  snow: { grip: 0.5, drag: 0.5 }, packed: { grip: 0.62, drag: 0.03, tope: 0.3 }, ice: { grip: 0.1, drag: 0.0, tope: 0.1 },
};

// ---------------------------------------------------------------- carrera
/** Meta en s = START_S, dentro del paseo. */
export const START_S = sNear(...DEF.start);
export const CHECKPOINTS = Array.from({ length: 8 }, (_, i) => wrapS(START_S + (i * LENGTH) / 8)); // el 0 es la meta
/** Parrilla: puesto i (0 = primero). */
export function gridSlot(i) { return sample(START_S - 10 - i * 8, i % 2 ? 3.2 : -3.2); }
