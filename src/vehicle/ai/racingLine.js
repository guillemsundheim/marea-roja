// Trazada de carrera: minima curvatura dentro de la calzada + perfil de velocidad con frenada anticipada.
import * as track from '../../core/track.js';
import { clamp, lerp } from '../../core/noise.js';
import { JOC } from '../../core/mapas/joc.js';

const M = Math.round(track.LENGTH / 4), STEP = track.LENGTH / M, G = 9.81;
let line = null;

export function racingLine() {
  if (line) return line;
  const cx = new Float64Array(M), cz = new Float64Array(M), rx = new Float64Array(M), rz = new Float64Array(M), lim = new Float64Array(M), lat = new Float64Array(M), k = new Float64Array(M), x = new Float64Array(M), z = new Float64Array(M), o = {};
  for (let i = 0; i < M; i++) { track.sample(i * STEP, 0, o); cx[i] = x[i] = o.x; cz[i] = z[i] = o.z; rx[i] = o.rx; rz[i] = o.rz; lim[i] = o.hw - 1.75; }
  const w = (i) => ((i % M) + M) % M;
  // descenso sobre la energia de flexion, de vanos largos a cortos
  for (const st of [24, 16, 10, 6, 4, 2, 1]) {
    const ex = new Float64Array(M), ez = new Float64Array(M);
    for (let it = 0; it < 220; it++) {
      for (let i = 0; i < M; i++) { const a = w(i - st), b = w(i + st); ex[i] = x[a] - 2 * x[i] + x[b]; ez[i] = z[a] - 2 * z[i] + z[b]; }
      for (let i = 0; i < M; i++) {
        const a = w(i - st), b = w(i + st), gx = ex[a] - 2 * ex[i] + ex[b], gz = ez[a] - 2 * ez[i] + ez[b];
        lat[i] = clamp(lat[i] - 0.11 * (gx * rx[i] + gz * rz[i]), -lim[i], lim[i]);
      }
      for (let i = 0; i < M; i++) { x[i] = cx[i] + rx[i] * lat[i]; z[i] = cz[i] + rz[i] * lat[i]; }
    }
  }
  for (let i = 0; i < M; i++) {
    const a = w(i - 3), b = w(i + 3), ax = x[i] - x[a], az = z[i] - z[a], bx = x[b] - x[i], bz = z[b] - z[i], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    k[i] = (2 * (ax * bz - az * bx)) / (la * lb * Math.hypot(x[b] - x[a], z[b] - z[a]));
  }
  line = { M, STEP, lat, k, x, z, latAt: (s) => at(lat, s), kAt: (s) => at(k, s) };
  return line;
}
const at = (arr, s) => { const f = track.wrapS(s) / STEP, i = Math.floor(f) % M; return lerp(arr[i], arr[(i + 1) % M], f - Math.floor(f)); };

/** Velocidad maxima (m/s) a lo largo de la trazada para una adherencia y una frenada dadas. */
/** firme(s): fraccion de adherencia (0..1) del suelo de la calzada en s; sin ella, asfalto. */
export function speedProfile(mu, vmax, brake, firme) {
  const { k } = racingLine(), v = new Float32Array(M);
  for (let i = 0; i < M; i++) v[i] = Math.min(vmax * 1.05, Math.sqrt((mu * (firme ? firme(i * STEP) : 1) * G) / Math.max(Math.abs(k[i]), 1e-4)));
  for (let r = 0; r < 2; r++) for (let i = M - 1; i >= 0; i--) { const n = v[(i + 1) % M]; v[i] = Math.min(v[i], Math.sqrt(n * n + 2 * brake * (firme ? firme(i * STEP) : 1) * STEP)); }
  return { v, at: (s) => at(v, s) };
}

/**
 * Rutas por la arena: salir del paseo por un hueco del murete y volver por otro mas adelante.
 * Usa los huecos que publica terrain; sin el, supone uno cada 70 m. Lista de { s0, s1, lane, wall, len }.
 */
export function beachRuns(ctx) {
  const Z = track.ZONES.paseo; if (!Z) return [];
  const len = track.wrapS(Z[1] - Z[0]), gaps = ctx.terrain?.beachGaps?.map((g) => g.s) ?? Array.from({ length: 9 }, (_, i) => track.wrapS(Z[0] + 36 + i * 70));
  const pos = gaps.map((s) => track.wrapS(s - Z[0])).filter((d) => d > 25 && d < len - 30).sort((a, b) => a - b), runs = [], reserva = pos.splice(pos.length - (JOC.platja?.reserva ?? 0));
  for (const d0 of pos) for (const d1 of pos) if (d1 - d0 > 120 && d1 - d0 < 360) { const s0 = track.wrapS(Z[0] + d0), hw = track.sample(s0).hw; runs.push({ s0, s1: track.wrapS(Z[0] + d1), len: d1 - d0, wall: hw + 7, lane: hw + 17 }); }
  return Object.assign(clearRuns(ctx, runs), { reserva: reserva.map((d) => track.wrapS(Z[0] + d)) });
}
const VIRA = 4 - (JOC.platja?.vira ?? 0), DS = 2.4, LATS = 26, EDGE = 9; // malla del planificador: paso a lo largo, filas de 1 m de lateral y tramo fijo de cada cruce
/** Busca para cada ruta un camino libre de palmeras, chiringuitos y barcas; descarta las que no lo tienen o cuyo hueco esta tapado. */
function clearRuns(ctx, runs) {
  if (!ctx.physics || !ctx.props) return runs;
  const rot = { x: 0, y: 0, z: 0, w: 1 }, p = {}, tight = new ctx.RAPIER.Cuboid(0.95, 0.7, 0.95), wide = new ctx.RAPIER.Cuboid(1.7, 0.7, 1.7), memo = new Map();
  const bombs = (ctx.props.destruct?.all ?? []).filter((d) => d.spec?.explode); // los barriles no tienen collider mientras estan enteros
  const hit = (s, lat, box) => {
    track.sample(s, lat, p); let found = false; const g = ctx.terrain?.surfaceHeight?.(p.x, p.z) ?? track.heightAt(p.x, p.z);
    ctx.physics.intersectionsWithShape({ x: p.x, y: g + 0.9, z: p.z }, rot, box, (c) => { found = ctx.colliderInfo.get(c.handle)?.kind === 'static'; return !found; });
    return found || (box === wide && bombs.some((d) => (d.x - p.x) ** 2 + (d.z - p.z) ** 2 < 6)) || (box === wide && p.z > track.coastZ(p.x) - 5);
  };
  const cell = (s, wall, k) => { const i = Math.round(s / DS), key = i * 64 + k; let v = memo.get(key); if (v === undefined) memo.set(key, v = hit(track.wrapS(i * DS), wall + 2.5 + k, wide) ? 1 : 0); return v; };
  const shut = (r, out) => { for (let d = -14; d <= EDGE; d += 1.5) if (out ? hit(track.wrapS(r.s1 - d), beachLat(r, r.len - d), tight) : hit(track.wrapS(r.s0 + d), beachLat(r, d), tight)) return true; return false; };
  solve = (r, start) => {
    if (shut(r, true) || (start == null && shut(r, false))) return false;
    // programacion dinamica: coste por salirse del carril, por moverse y por pasar cerca de algo
    const n = Math.ceil((r.len - 2 * EDGE) / DS), step = (r.len - 2 * EDGE) / n, at = (lat) => clamp(Math.round(lat - r.wall - 2.5), 0, LATS - 1), from = [];
    let cost = new Array(LATS).fill(Infinity); cost[at(start ?? beachLat(r, EDGE))] = 0;
    for (let i = 1; i <= n; i++) {
      const next = new Array(LATS).fill(Infinity), back = new Int8Array(LATS), d = EDGE + i * step, s = r.s0 + d;
      // junto a los huecos no se arrima al murete antes de tiempo
      const low = Math.min(d < 30 && start == null || d > r.len - 30 ? beachLat(r, d) - 1 : 0, r.wall + 8);
      for (let k = 0; k < LATS; k++) {
        if (r.wall + 2.5 + k < low || cell(s, r.wall, k)) continue;
        const near = (k > 0 && cell(s, r.wall, k - 1)) + (k < LATS - 1 && cell(s, r.wall, k + 1)), own = 0.04 * Math.abs(r.wall + 2.5 + k - r.lane) + near * 2;
        for (let m = -1; m <= 1; m++) { const c = (cost[k + m] ?? Infinity) + own + Math.abs(m) * 0.5; if (c < next[k]) { next[k] = c; back[k] = m; } }
      }
      cost = next; from.push(back);
    }
    let k = at(beachLat(r, r.len - EDGE)); if (cost[k] === Infinity) return false;
    let path = [k]; for (let i = n - 1; i >= 0; i--) path.unshift(k += from[i][k]);
    path = path.map((q) => r.wall + 2.5 + q); path[0] = start ?? beachLat(r, EDGE); path[n] = beachLat(r, r.len - EDGE);
    for (let t = 0; t < 4; t++) path = path.map((q, i) => i && i < n ? (path[i - 1] + 2 * q + path[i + 1]) / 4 : q);
    // velocidad segun la curvatura del camino y con frenada anticipada: es arena
    const vel = path.map((q, i) => { const a = path[Math.max(0, i - 2)], b = path[Math.min(n, i + 2)], bend = Math.abs(a + b - 2 * q) / (4 * step * step); return clamp(Math.sqrt(8 / Math.max(bend, 1e-4)), 17, 32); }); vel[n] = Math.min(vel[n], 19);
    for (let i = n - 1; i >= 0; i--) vel[i] = Math.min(vel[i], Math.sqrt(vel[i + 1] ** 2 + 2 * 5 * step));
    r.path = path; r.vel = vel; r.step = step; return true;
  };
  return runs.filter((r) => solve(r));
}
let solve = null;
/** Ruta desde un punto cualquiera de la arena hasta el hueco siguiente (cuando se ha pasado el suyo). */
export function rejoin(r, s, lat, s1, dist) { const q = { s0: track.wrapS(s - EDGE), s1, len: dist + EDGE, wall: r.wall, lane: r.lane }; return solve?.(q, lat) ? q : null; }
/** Lateral de la ruta a una distancia d del hueco de salida: cruza por el centro del hueco (los extremos del murete se abren 2 m hacia la playa). */
export function beachLat(r, d) {
  if (r.path && d > EDGE && d < r.len - EDGE) { const u = (d - EDGE) / r.step, i = Math.min(Math.floor(u), r.path.length - 2); return lerp(r.path[i], r.path[i + 1], u - i); }
  const w = r.wall + 1.1; return clamp(Math.min(w + 0.42 * (d + 3.5), w + 0.42 * (r.len - d - VIRA)), 3, r.lane);
}
/** Velocidad recomendada en la ruta, mirando un poco por delante. */
export function beachSpeed(r, d) { if (!r.vel) return 44; const i = clamp(Math.floor((d - EDGE) / r.step), 0, r.vel.length - 1); return Math.min(r.vel[i], r.vel[Math.min(i + 3, r.vel.length - 1)]); }
