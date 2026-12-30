// Atajos de montana (LLOC.dreceres) para el piloto: de la trazada a la boca, por el centro del camino y de vuelta a la calzada.
// En mundo y no en (s, lat): en medio del atajo la calzada mas cercana es otra. Solo donde el mapa lo pide (JOC.atajosIA).
import * as track from '../../core/track.js';
import { clamp, lerp } from '../../core/noise.js';
import { racingLine } from './racingLine.js';
import { JOC } from '../../core/mapas/joc.js';

const PASO = 3, ANTES = 104, LUEGO = 48, G = 9.81; // m de calzada antes (se frena de punta a la velocidad de la boca) y despues del camino
let rutas = null;

/** [{ id, s0, s1, half, n, x, z, lim, grip, k, crest }] a puntos cada PASO m; s0: avance en el que empieza, s1: donde ya se va por la trazada. */
export function dreceraRuns() {
  if (rutas) return rutas; rutas = []; const line = racingLine(), o = {};
  for (const q of (JOC.atajosIA && track.LLOC?.dreceres) || []) {
    const p0 = track.project(q.pts[0][0], q.pts[0][1], {}), p1 = track.project(q.pts.at(-1)[0], q.pts.at(-1)[1], {}), s0 = track.wrapS(p0.s - ANTES), s1 = track.wrapS(p1.s + LUEGO), P = [];
    // 1) puntos guia: [x, z, margen izquierdo, margen derecho]. De la trazada (w = 0) a la punta del camino (w = 1) con todo el ancho de la calzada, para abrirse antes de la boca; luego, el eje del camino
    const road = (s, w, l1) => { const hw = track.sample(s, 0, o).hw - 1.9, l = lerp(line.latAt(s), l1, w), p = track.sample(s, l, o), k = Math.min(1, w * 3); P.push([p.x, p.z, Math.min(0, k * (-hw - l)), Math.max(0, k * (hw - l))]); };
    for (let d = 0; d < ANTES - 2; d += PASO) road(s0 + d, clamp((d - 6) / (ANTES - 10), 0, 1), p0.lat);
    q.pts.forEach(([x, z], i) => { const m = Math.max(0.5, q.half - 1.9) + 3 * clamp(1 - Math.min(i - q.i0, q.i1 - i) / 6, 0, 1); P.push([x, z, -m, m]); }); // la boca no tiene muros en 2 half + 9 m
    for (let d = PASO; d <= LUEGO; d += PASO) road(p1.s + d, clamp((LUEGO - 4 - d) / (LUEGO - 8), 0, 1), p1.lat);
    // 2) a paso fijo
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const n = Math.round(L.at(-1) / PASO), dl = L.at(-1) / n, cx = new Float64Array(n + 1), cz = new Float64Array(n + 1), lo = new Float64Array(n + 1), hi = new Float64Array(n + 1);
    for (let i = 0, j = 0; i <= n; i++) { const d = Math.min(i * dl, L.at(-1) - 1e-6); while (j < P.length - 2 && L[j + 1] < d) j++; const t = (d - L[j]) / (L[j + 1] - L[j]); cx[i] = lerp(P[j][0], P[j + 1][0], t); cz[i] = lerp(P[j][1], P[j + 1][1], t); lo[i] = lerp(P[j][2], P[j + 1][2], t); hi[i] = lerp(P[j][3], P[j + 1][3], t); }
    // 3) minima curvatura sin salirse del margen (como la trazada, con los extremos fijos)
    const x = Float64Array.from(cx), z = Float64Array.from(cz), lat = new Float64Array(n + 1), rx = new Float64Array(n + 1), rz = new Float64Array(n + 1);
    for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), dx = cx[b] - cx[a], dz = cz[b] - cz[a], m = Math.hypot(dx, dz) || 1; rx[i] = -dz / m; rz[i] = dx / m; }
    for (const st of [12, 8, 5, 3, 2, 1]) for (let it = 0; it < 240; it++) {
      const ex = new Float64Array(n + 1), ez = new Float64Array(n + 1);
      for (let i = st; i <= n - st; i++) { ex[i] = x[i - st] - 2 * x[i] + x[i + st]; ez[i] = z[i - st] - 2 * z[i] + z[i + st]; }
      for (let i = 2; i < n - 1; i++) { const gx = (ex[i - st] ?? 0) - 2 * ex[i] + (ex[i + st] ?? 0), gz = (ez[i - st] ?? 0) - 2 * ez[i] + (ez[i + st] ?? 0); lat[i] = clamp(lat[i] - 0.11 * (gx * rx[i] + gz * rz[i]), lo[i], hi[i]); }
      for (let i = 0; i <= n; i++) { x[i] = cx[i] + rx[i] * lat[i]; z[i] = cz[i] + rz[i] * lat[i]; }
    }
    // 4) curvatura, cambios de rasante y suelo que pisa
    const k = new Float64Array(n + 1), crest = new Float64Array(n + 1), grip = new Float64Array(n + 1), y = new Float64Array(n + 1), p = {};
    const cota = (i) => { track.project(x[i], z[i], p); return p.dist < p.hw + 1.5 ? p.y : track.heightAt(x[i], z[i]); };
    for (let i = 0; i <= n; i++) { y[i] = cota(i); const S = track.SURFACES[track.surfaceAt(x[i], z[i])] ?? track.SURFACES.asphalt; grip[i] = S.grip; grip.tope ??= []; grip.tope[i] = S.tope ?? 1; }
    for (let i = 2; i <= n - 2; i++) {
      const ax = x[i] - x[i - 2], az = z[i] - z[i - 2], bx = x[i + 2] - x[i], bz = z[i + 2] - z[i], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
      k[i] = Math.abs(2 * (ax * bz - az * bx)) / (la * lb * Math.hypot(x[i + 2] - x[i - 2], z[i + 2] - z[i - 2])); crest[i] = Math.max(0, -(y[i - 2] - 2 * y[i] + y[i + 2]) / (4 * dl * dl));
    }
    rutas.push({ id: q.id, s0, s1, half: q.half, recull: q.recull, n, dl, x, z, y, k, crest, grip });
  }
  return rutas;
}

/** Velocidad (m/s) por la ruta para este coche: curva, cambio de rasante y frenada anticipada segun el suelo. */
export function dreceraSpeed(r, mu, vmax, offroad, brake = 5.2) {
  const v = new Float32Array(r.n + 1), g = (i) => Math.min(1, (1 - (1 - r.grip[i]) * (0.72 - 0.5 * Math.min(offroad, r.grip.tope[i]))) / 0.78);
  for (let i = 0; i <= r.n; i++) v[i] = Math.min(vmax, Math.sqrt((mu * g(i) * G) / Math.max(r.k[i], 1e-4)), Math.sqrt((1.5 * G) / Math.max(r.crest[i], 1e-3)));
  for (let i = r.n - 1; i >= 0; i--) { const cuesta = clamp((r.y[i + 1] - r.y[i]) / r.dl, -0.3, 0.3); v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * Math.max(1.2, brake * g(i) + G * cuesta) * r.dl)); }
  return v;
}

/** Punto mas cercano de la ruta avanzando desde i: [indice con decimales, desvio lateral (+ = derecha)]. */
export function dreceraPos(r, i0, px, pz, out) {
  let m = 1e9, b = i0 | 0; const fi = Math.min(r.n, (i0 | 0) + 14); for (let i = Math.max(0, (i0 | 0) - 3); i <= fi; i++) { const d = (r.x[i] - px) ** 2 + (r.z[i] - pz) ** 2; if (d < m) { m = d; b = i; } }
  const a = Math.max(0, b - 1), c = Math.min(r.n, b + 1), dx = r.x[c] - r.x[a], dz = r.z[c] - r.z[a], l = Math.hypot(dx, dz) || 1, ex = px - r.x[b], ez = pz - r.z[b];
  out.i = clamp(b + (ex * dx + ez * dz) / (l * r.dl), 0, r.n); out.lat = (ex * -dz + ez * dx) / l; return out;
}
