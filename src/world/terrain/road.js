// Calzada, bordillos, pianos, cunetas, aceras, paseo con murete y rampas a la playa.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from '../../core/track.js';
import { clamp, fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { at } from './mesher.js';
import { SIDEWALKS, beachGaps, curbHeight, ditchAt, gapDist, groundAt, pianoAt, taper, tunnelDepth } from './layout.js';

const Z = T.ZONES, CH = 96;

/** Malla de la calzada en trozos. Devuelve [{ geometry, pos, idx }]. */
export function buildRoad() {
  const out = [], n = Math.round(T.LENGTH / CH), len = T.LENGTH / n, p = {};
  for (let c = 0; c < n; c++) {
    const rows = Math.round(len), pos = [], nor = [], aR = [], aQ = [], idx = [], K = 11;
    for (let i = 0; i <= rows; i++) {
      const s = c * len + (len * i) / rows, sw = T.sidewalk(s)[0] > 0, zoneP = taper(s, Z.paseo, 30), cur = T.inRange(s, Z.curvas) ? smoothstep(2520, 2700, s) : 0;
      const q0 = T.sample(s, 0, {}), sand = T.DEF.sorra ? T.DEF.sorra(s, T) : !T.MAR ? 0 : clamp(Math.max(zoneP, cur, T.inRange(s, Z.puente) ? 0.35 * smoothstep(740, 688, s) : 0, s > 617 && s < 700 ? 0.7 * smoothstep(700, 617, s) : 0), 0, 1);
      const ex = sw ? 0.02 : 0.62;
      for (let j = 0; j < K; j++) {
        const lat = lerp(-q0.hw - ex, q0.hw + ex, j / (K - 1)); T.sample(s, lat, p); pos.push(p.x, p.y, p.z);
        const il = 1 / Math.hypot(1, q0.slope), nx = -q0.tx * q0.slope * il - q0.rx * q0.bank, nz = -q0.tz * q0.slope * il - q0.rz * q0.bank, l = Math.hypot(nx, 1, nz); nor.push(nx / l, 1 / l, nz / l);
        aR.push(s, lat, q0.hw, sand); aQ.push(q0.k, sw ? 0 : 1, T.inRange(s, Z.pueblo) ? 1 : 0, T.inRange(s, Z.puente) || T.inRange(s, Z.tunel) ? 1 : 0);
      }
      if (i) for (let j = 0; j < K - 1; j++) { const a = (i - 1) * K + j, b = i * K + j; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('aR', f(aR, 4)); g.setAttribute('aQ', f(aQ, 4)); g.setIndex(idx); g.computeBoundingSphere();
    out.push({ geometry: g, pos, idx });
  }
  return out;
}

/** Calzada para el movil: una fila de cada dos (2 m; en la curva mas cerrada se separa 1-2 cm) y los trozos de cinco en cinco. Solo lo que se dibuja: la fisica usa pos e idx. */
export function lightRoad(road) {
  const K = 11, out = [];
  for (const { geometry, pos } of road) {
    const n = pos.length / 3 / K - 1, idx = []; for (let i = 0; i < n; i += 2) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = Math.min(n, i + 2) * K + j; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    geometry.setIndex(idx);
  }
  for (let i = 0; i < road.length; i += 5) { const g = mergeGeometries(road.slice(i, i + 5).map((r) => r.geometry)); g.computeBoundingSphere(); out.push(g); }
  return out;
}

const ranges = (z) => { const [a, b] = Z[z]; return b > a ? [[a, b]] : [[a, T.LENGTH], [0, b]]; };
const mir = (side, prof) => (side > 0 ? prof : prof.map(([l, h]) => [-l, h]).reverse());
const mrr = (side, m) => (side > 0 ? m : m.slice().reverse());

/** Pavimento de las aceras propias de un mapa (DEF.voreres): { zona: { layer: 'cobble', tint, sand } }. */
const VORERES = Object.fromEntries(Object.entries(T.DEF.voreres ?? {}).map(([z, m]) => [z, { ...m, layer: L[m.layer] }]));
export function buildEdges(M) {
  const stone = { layer: L.concrete, fx: 2, tint: [1.02, 1.0, 0.98] }, stoneS = { ...stone, sand: 0.3 };
  for (const [zone, wl, wr] of SIDEWALKS) for (const side of [-1, 1]) {
    const w = side < 0 ? wl : wr, paseo = zone === 'paseo', curb = paseo ? stoneS : stone;
    const pave = { paseo: { layer: L.paving, sand: side > 0 ? 0.30 : 0.16 }, pueblo: { layer: L.cobble }, puente: { layer: L.concrete, tint: [0.9, 0.88, 0.84] }, tunel: { layer: L.concrete, tint: [0.62, 0.59, 0.55] }, plaza: { layer: L.masonry, tint: [0.92, 1.03, 1.42] }, ...VORERES }[zone];
    const wall = { layer: paseo ? L.masonry : L.concrete, sand: 0, tint: [0.95, 0.93, 0.9] };
    const ampla = T.DEF.ciutat && w > 2.6; // el peralte acaba a 2 m del borde (track.js): sin un vertice ahi, una acera ancha no casa con la de al lado
    for (let [a, b] of ranges(zone)) {
      if (zone === 'tunel') { a -= 9; b += 9; }
      const prof = (s) => {
        const hw = T.sample(s, 0, {}).hw, h = curbHeight(s, zone), c = 0.09 * clamp(h / 0.12, 0.3, 1);
        // bisel real de 8-9 cm: sube suave y no engancha ruedas
        const t = zone === 'tunel' ? smoothstep(-9, -4, tunnelDepth(s)) : 1, W = lerp(0.6, zone === 'tunel' ? w + 0.25 : w, t);
        return mir(side, [[hw - 0.01, -0.06], [hw, h * 0.12], [hw + c, h * 0.86], [hw + c + 0.035, h], [hw + 0.30, h], ...(ampla ? [[hw + 2, h]] : []), [hw + W - 0.12, h], [hw + W, h], [hw + W + 0.02, h - (paseo ? 2.0 : 1.2)]]);
      };
      M.ribbon(a, b, prof, mrr(side, [curb, curb, curb, curb, pave, ...(ampla ? [pave] : []), stone, wall]), { step: 1, solid: true, solidSegs: mrr(side, [1, 1, 1, 1, 1, 1, 1, ...(ampla ? [1] : [])]) });
      for (const [e, d] of [[a, -1], [b, 1]]) if (e > 1 && e < T.LENGTH - 1) M.cap(e, prof(e), stone, d);
    }
  }
  pianos(M); ditches(M); promenade(M);
}

function pianos(M) {
  for (const side of [-1, 1]) runs(pianoAt, (a, b) => {
    const prof = (s) => { const hw = T.sample(s, 0, {}).hw, k = pianoAt(s); return mir(side, [[hw - 0.12, -0.03], [hw - 0.10, 0.004 + 0.012 * k], [hw + 0.28, 0.012 + 0.038 * k], [hw + 0.72, 0.012 + 0.055 * k], [hw + 0.92, 0.008 + 0.030 * k], [hw + 0.98, -0.20]]); };
    const m = { layer: L.concrete, fx: 1 }; M.ribbon(a, b, prof, mrr(side, [m, m, m, m, m]), { step: 1, solid: true }); M.cap(a, prof(a), m, -1); M.cap(b, prof(b), m, 1);
  });
}
function ditches(M) {
  for (const side of [-1, 1]) runs((s) => Math.max(0, ditchAt(s) * side), (a, b) => {
    const MT = T.LLOC, m = MT ? { layer: L.concrete, tint: [0.98, 0.96, 0.95] } : { layer: L.concrete, tint: [0.86, 0.80, 0.72], sand: 0.3 }, d = MT ? { ...m, tint: [0.62, 0.59, 0.55] } : { ...m, tint: [0.66, 0.58, 0.48], sand: 0.55 };
    const prof = (s) => { const hw = T.sample(s, 0, {}).hw, k = Math.abs(ditchAt(s)); return mir(side, [[hw + 0.55, -0.35], [hw + 0.58, MT ? 0.014 : -0.012], [hw + 1.12, MT ? 0.012 : 0.0], [hw + 1.52, -0.20 * k], [hw + 1.92, -0.21 * k], [hw + 2.38, 0.05], [hw + 3.02, 0.04], [hw + 3.05, -0.4]]); };
    M.ribbon(a, b, prof, mrr(side, [m, m, m, d, m, m, m]), { step: 2, solid: true }); M.cap(a, prof(a), m, -1); M.cap(b, prof(b), m, 1);
  });
}
/** Recorre los tramos donde f(s) > 0. */
export function runs(f, cb) { let a = -1; for (let s = 0; s <= T.LENGTH; s++) { const on = s < T.LENGTH - 1 && f(s) > 0.001; if (on && a < 0) a = s; if (!on && a >= 0) { if (s - a > 3) cb(a, s); a = -1; } } }

export const WALL = { lat: 6.62, h: 0.58, t: 0.34 };
export const wallRuns = [];
/** Los extremos del murete se abren hacia la playa y bajan en rampa hasta el suelo: quien coge la punta la salta. */
export const wallFlare = (a, b, s) => 2.0 * Math.max(0, 1 - Math.min(s - a, b - s) / 6.5) ** 1.7;
export const TIP = 4;
export const wallTop = (a, b, s) => WALL.h * lerp(0.04, 1, clamp(Math.min(s - a, b - s) / TIP, 0, 1));
/** Murete del paseo hacia la playa, con pilastras, huecos y rampas. */
function promenade(M) {
  if (!Z.paseo) return; const a0 = Z.paseo[0] + 5, L0 = T.wrapS(Z.paseo[1] - Z.paseo[0]) - 10, m = { layer: L.masonry, tint: [1.04, 1.02, 0.98] }, cap = { layer: L.concrete, sand: 0.25, tint: [1.08, 1.04, 0.96] }; let st = -1;
  for (let i = 0; i <= L0; i++) { const on = i < L0 && gapDist(a0 + i) > 0.6; if (on && st < 0) st = i; if (!on && st >= 0) { if (i - st > 5) wallRuns.push([a0 + st, a0 + i]); st = -1; } }
  for (const [a, b] of wallRuns) {
    const y0 = (s) => curbHeight(s, 'paseo'), prof = (s) => { const c = T.sample(s, 0, {}).hw + WALL.lat + wallFlare(a, b, s), t = WALL.t / 2, y = y0(s), h = y + wallTop(a, b, s); return [[c - t, y - 1.2], [c - t, h - 0.1], [c - t - 0.05, h - 0.1], [c - t - 0.05, h - 0.02], [c - t - 0.02, h], [c + t + 0.02, h], [c + t + 0.05, h - 0.02], [c + t + 0.05, h - 0.1], [c + t, h - 0.1], [c + t, y - 1.2]]; };
    M.ribbon(a, b, prof, [m, cap, cap, cap, cap, cap, cap, cap, m], { step: 1 });
    M.cap(a, prof(a), m, -1); M.cap(b, prof(b), m, 1);
    const nP = Math.round((b - a - 2 * TIP) / 9.5); for (let i = 0; i <= nP; i++) { const s = a + TIP + 0.3 + ((b - a - 2 * TIP - 0.6) * i) / nP, c = T.sample(s, 0, {}).hw + WALL.lat + wallFlare(a, b, s); M.box(s, c, y0(s) + 0.33, [0.5, 0.48, 0.66], m); M.box(s, c, y0(s) + 0.69, [0.6, 0.58, 0.08], cap); }
  }
  // rampas de hormigon que se hunden en la arena
  const rm = { layer: L.concrete, sand: 0.95, tint: [1, 0.96, 0.9] }, sk = { layer: L.masonry }, g = {};
  for (const { s: sc, w } of beachGaps) {
    const NU = 16, NV = 12, D = 9.5, grid = [];
    for (let j = 0; j <= NV; j++) { const v = j / NV, row = []; for (let i = 0; i <= NU; i++) {
      const u = (i / NU - 0.5) * (w + 1 + 3 * v), hw = T.sample(sc + u, 0, {}).hw, lat = hw + 6.9 + v * D, P = at(sc + u, lat, 0), gy = groundAt(P.x, P.z, g), top = at(sc + u, hw + 6.9, 0).y + curbHeight(sc + u, 'paseo');
      P.y = lerp(top + 0.005, gy - 0.10, smoothstep(0, 1, v) * 0.45 + v * 0.55); P.y = Math.max(P.y, gy - 0.12 + 0.13 * (1 - v)) + v * (fbm(P.x * 0.45, P.z * 0.45, 2, 3) - 0.1) * 0.12; row.push(P); } grid.push(row); }
    const pts = [], idx = []; for (const r of grid) pts.push(...r);
    const b = M.bucket(sc), base = b.pos.length / 3, n = new THREE.Vector3(), a = new THREE.Vector3(), c = new THREE.Vector3();
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { a.subVectors(grid[j][Math.min(NU, i + 1)], grid[j][Math.max(0, i - 1)]); c.subVectors(grid[Math.min(NV, j + 1)][i], grid[Math.max(0, j - 1)][i]); n.crossVectors(c, a).normalize(); if (n.y < 0) n.negate(); b.v(grid[j][i], n, (i / NU) * w, (j / NV) * D, rm); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const q = j * (NU + 1) + i; idx.push(q, q + NU + 1, q + 1, q + 1, q + NU + 1, q + NU + 2); }
    // orientacion: comprobada con la normal
    { const [i0, i1, i2] = idx; a.subVectors(pts[i1], pts[i0]); c.subVectors(pts[i2], pts[i0]); if (n.crossVectors(a, c).y < 0) for (let q = 0; q < idx.length; q += 3) [idx[q + 1], idx[q + 2]] = [idx[q + 2], idx[q + 1]]; }
    for (const i of idx) b.idx.push(base + i); M.addSolid(pts, idx);
    for (const i of [0, NU]) for (let j = 0; j < NV; j++) { const A = grid[j][i], B = grid[j + 1][i], C = B.clone(), E = A.clone(); C.y -= 1.3; E.y -= 1.3; i ? M.quad(sc, E, C, B, A, sk) : M.quad(sc, C, E, A, B, sk); }
  }
}
