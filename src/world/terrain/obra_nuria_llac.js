// Lago helado: hielo y agua abierta (mallas propias, con mats.gel), presa con su cascada helada, torrentes y embarcadero.
import * as THREE from 'three';
import { MOVIL } from '../../core/device.js';
import { fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { V, caixa, cinta, linia, sAt } from './obra_comu.js';
import { COIXI, FERRO, FORMIGO, FUSTA, FUSTA2, NEU, O, OMBRA, coixi, glac, ground, solera, tronc, xoc } from './obra_nuria_comu.js';

const Y = O.LLAC_Y, X0 = Math.min(...O.LLAC.map((p) => p[0])) - 3, X1 = Math.max(...O.LLAC.map((p) => p[0])) + 3, Z0 = Math.min(...O.LLAC.map((p) => p[1])) - 3, Z1 = Math.max(...O.LLAC.map((p) => p[1])) + 3;
/** true si el hielo llega a (x, z): el lago y un metro largo de orilla, que el terreno tapa; hasta el muro de la presa. */
const gelat = (x, z) => { const d = O.llac(x, z); if (d > 1.6) return false; const r = O.presa(x, z); return r.d > 1e8 || r.avall < 0.4; };

// ---------------------------------------------------------------- hielo
/** Rejilla plana con aGel = [m a la orilla, m al borde del agua abierta]. */
function placa() {
  const st = MOVIL ? 3 : 1.5, nx = Math.ceil((X1 - X0) / st), nz = Math.ceil((Z1 - Z0) / st), id = new Int32Array((nx + 1) * (nz + 1)).fill(-1), pos = [], gel = [], idx = [], on = new Uint8Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) on[j * (nx + 1) + i] = gelat(X0 + i * st, Z0 + j * st) ? 1 : 0;
  const v = (i, j) => { const k = j * (nx + 1) + i; if (id[k] < 0) { const x = X0 + i * st, z = Z0 + j * st; id[k] = pos.length / 3; pos.push(x, Y, z); gel.push(-O.llac(x, z), O.forat(x, z)); } return id[k]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; if (!(on[k] | on[k + 1] | on[k + nx + 1] | on[k + nx + 2])) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
  return malla(pos, gel, idx);
}
function malla(pos, gel, idx) {
  const g = new THREE.BufferGeometry(), n = pos.length / 3, nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) nor[i * 3 + 1] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aGel', new THREE.BufferAttribute(new Float32Array(gel), 2)); g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
/** Agua corriente por una polilinea [[x, z, y], ...]: half(i) m de agua a cada lado y la orilla nevada encima. */
function corrent(P, half, dy) {
  const pos = [], gel = [], idx = [], K = [-1, -0.45, 0, 0.45, 1], n = P.length;
  for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, h = half(i), W = h + 1.1; for (const k of K) { pos.push(P[i][0] + nx * k * W, P[i][2] + dy, P[i][1] + nz * k * W); gel.push(-4, Math.abs(k) * W - h + 0.45 * fbm(P[i][0] / 3 + k * 5, P[i][1] / 3, 2, 181)); } }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < K.length - 1; j++) { const a = i * K.length + j, b = a + 1, c = a + K.length, d = c + 1; idx.push(a, b, c, b, d, c); }
  return malla(pos, gel, idx);
}
/** Lecho del torrente de la garganta, cada pas m, con meandros dentro del fondo llano. */
function llit(pas) { const o = [], T = O.TORRENT; for (let i = 0; i < T.length - 1; i++) { const [a, b] = [T[i], T[i + 1]], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas); for (let j = 0; j < n; j++) { const t = j / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), r = O.presa(x, z); if (r.d < 6 || z > 760) continue; const X = x + 1.0 * Math.sin(z / 11) + 0.7 * Math.sin(z / 4.7), g = Math.min(lerp(a[2], b[2], t), ground(X - 1.2, z), ground(X, z), ground(X + 1.2, z)); o.push([X, z, Math.min(g, o.at(-1)?.[2] ?? 1e9)]); } } return o; }
/** Mallas del material de hielo: el lago y el agua que corre (una sola, se ve siempre a trozos). */
export const gels = () => [placa(), corrent(O.RIERA.pts, () => O.RIERA.half - 0.15, 0), corrent(llit(MOVIL ? 7 : 3), (i) => 1.15 + 0.4 * Math.sin(i * 0.7) + 0.35 * Math.sin(i * 0.29), 0.13)];

/** Suelo de hielo: malla lisa de 3 m con los huecos del agua abierta, y macizos debajo para que nada lo atraviese de un golpe. */
export function fisicaGel(phys, R, G) {
  const st = 3, pos = [], idx = [], id = new Map(), v = (x, z) => { const k = x + '|' + z; let i = id.get(k); if (i === undefined) { i = pos.length / 3; id.set(k, i); pos.push(x, Y, z); } return i; };
  const cella = (x, z, s) => { const a = v(x, z), b = v(x + s, z), c = v(x, z + s), d = v(x + s, z + s); idx.push(a, c, b, b, c, d); };
  const files = new Map(); // por filas de 6 m: tramos continuos para los macizos
  for (let z = Math.floor(Z0 / 6) * 6; z < Z1; z += 6) for (let x = Math.floor(X0 / 6) * 6; x < X1; x += 6) {
    let ple = true; for (const u of [0, 3]) for (const w of [0, 3]) { const a = x + u, b = z + w; if (![[0, 0], [st, 0], [0, st], [st, st]].some(([p, q]) => gelat(a + p, b + q))) { ple = false; continue; }
      const f = O.forat(a + st / 2, b + st / 2); if (f > 2.2) { cella(a, b, st); continue; } ple = false; for (const p of [0, 1.5]) for (const q of [0, 1.5]) if (O.forat(a + p + 0.75, b + q + 0.75) > -0.25) cella(a + p, b + q, 1.5); }
    if (ple) { const F = files.get(z) ?? []; if (F.length && F.at(-1)[1] === x && x + 6 - F.at(-1)[0] <= 24) F.at(-1)[1] = x + 6; else F.push([x, x + 6]); files.set(z, F); }
  }
  phys.add(R.ColliderDesc.trimesh(new Float32Array(pos), new Uint32Array(idx), R.TriMeshFlags.FIX_INTERNAL_EDGES), G.world, { kind: 'ground', surface: 'ice' }, 0.25, 0);
  for (const [z, F] of files) for (const [a, b] of F) phys.add(R.ColliderDesc.cuboid((b - a) / 2, 0.7, 3).setTranslation((a + b) / 2, Y - 0.76, z + 3), G.world, { kind: 'ground', surface: 'ice' }, 0.25, 0);
}

// ---------------------------------------------------------------- presa
const PR = O.PRESA, H = PR.y;
/** Punto de la coronacion a u m del estribo de poniente, o m aguas abajo. */
const eix = (() => { const P = PR.P, S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return (u, o = 0) => { let i = 0; while (i < P.length - 2 && u > S[i + 1]) i++; const l = S[i + 1] - S[i], t = (u - S[i]) / l, dx = (P[i + 1][0] - P[i][0]) / l, dz = (P[i + 1][1] - P[i][1]) / l; return { x: lerp(P[i][0], P[i + 1][0], t) - dz * o, z: lerp(P[i][1], P[i + 1][1], t) + dx * o, dx, dz }; }; })();
/** Hormigon viejo: manchas pardas y negras que bajan desde los aliviaderos. */
const brut = (p, h) => { const n = fbm((p.x + p.z) / 2.3, p.y / 19, 3, 191), q = fbm((p.x - p.z) / 9, p.y / 9, 2, 192), k = 0.62 + 0.32 * q, s = smoothstep(-0.05, 0.4, n) * smoothstep(0, -3, h + 1.5); return { layer: L.concrete, tint: [lerp(k * 0.96, 0.20, s), lerp(k * 1.03, 0.18, s), lerp(k * 1.15, 0.17, s)] }; };
export function presa(M) {
  const LL = O.presaL, n = MOVIL ? 14 : 27, pts = Array.from({ length: n + 1 }, (_, i) => { const p = eix(lerp(-3.5, LL + 3.5, i / n)); return [p.x, H, p.z]; }), S = (u) => { const p = eix(u); return sAt(p.x, p.z); };
  const cos = [[0.95, -1.55]]; for (const h of [-2.2, -4.2, -6.4, -8.8, -11.4, -15]) cos.push([0.95 + 0.26 * (-1.55 - h), h]);
  cinta(M, pts, [[-1.05, -3.2], [-1.05, -1.55], ...cos], [brut, FORMIGO, ...Array(cos.length - 1).fill(brut)]); // cuerpo: paramento al lago, umbral y talud
  cinta(M, pts, [[-1.65, -0.30], [-1.72, -0.24], [-1.72, 0.02], [1.32, 0.02], [1.32, -0.24], [1.25, -0.30], [-1.65, -0.30]], [FORMIGO, FORMIGO, NEU, FORMIGO, FORMIGO, OMBRA]);
  const vans = 10; for (let i = 0; i <= vans; i++) { const u = lerp(-0.2, LL + 0.2, i / vans), p = eix(u), s = S(u); caixa(M, s, V(p.x, H, p.z), p.dx, p.dz, 0.75, 2.1, -1.6, -0.28, FORMIGO); }
  // compuertas de tablones en dos vanos, con el husillo en la pasarela
  for (const i of [3, 6]) { const u = (LL * (i + 0.5)) / vans, p = eix(u, -0.7), s = S(u); caixa(M, s, V(p.x, H, p.z), p.dx, p.dz, 4.6, 0.12, -2.2, -0.3, FUSTA2); const q = eix(u, -1.0); caixa(M, s, V(q.x, H, q.z), q.dx, q.dz, 0.34, 0.34, 0, 0.75, FERRO); tronc(M, s, V(q.x, H + 0.7, q.z), V(q.x, H + 1.3, q.z), 0.04, FERRO, { k: 5 }); tronc(M, s, V(q.x, H + 1.0, q.z), V(q.x, H + 1.06, q.z), 0.26, FERRO, { k: 8, tapa: true }); }
  // barandilla de barrotes a los dos lados y verjas en las puntas: la pasarela no es para coches
  const reixa = (P, alt) => { for (const y of [0.12, alt]) cinta(M, P, [[-0.025, y - 0.03], [-0.025, y + 0.02], [0.025, y + 0.02], [0.025, y - 0.03], [-0.025, y - 0.03]], [FERRO, FERRO, FERRO, FERRO]); const k = MOVIL ? 0.45 : 0.17;
    for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]), m = Math.max(1, Math.round(l / k)), dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l, s = sAt(a[0], a[2]); for (let j = 0; j < m; j++) { const t = j / m, g = j === 0 ? 0.06 : 0.02; caixa(M, s, V(lerp(a[0], b[0], t), a[1], lerp(a[2], b[2], t)), dx, dz, g, g, 0.02, alt, FERRO); } } };
  const vora = (o) => Array.from({ length: 28 }, (_, i) => { const p = eix(lerp(-1.4, LL + 1.4, i / 27), o); return [p.x, H, p.z]; }); reixa(vora(-1.6), 1.05); reixa(vora(1.2), 1.05);
  for (const u of [-1.4, LL + 1.4]) { const a = eix(u, -1.6), b = eix(u, 1.2); reixa([[a.x, H, a.z], [b.x, H, b.z]], 1.75); xoc([[a.x, H, a.z], [b.x, H, b.z]], 0.4, 1, 2.2); const c = eix(u + (u < 0 ? -0.05 : 0.05), -0.2); caixa(M, S(u), V(c.x, H, c.z), -c.dz, c.dx, 0.7, 0.03, 0.85, 1.3, { layer: L.concrete, tint: [0.95, 0.72, 0.10] }); }
  const eixP = Array.from({ length: 9 }, (_, i) => { const p = eix(lerp(-3.4, LL + 3.4, i / 8), -1.45); return [p.x, H, p.z]; }); xoc(eixP, 0.55, 3.2, 1.35); xoc(eixP.map((_, i) => { const p = eix(lerp(-1.4, LL + 1.4, i / 8), 1.2); return [p.x, H, p.z]; }), 0.4, 2, 1.2);
  { const Q = (u, o) => { const p = eix(u, o); return V(p.x, H + 0.02, p.z); }; for (let i = 0; i < 8; i++) { const a = lerp(-3, LL + 3, i / 8), b = lerp(-3, LL + 3, (i + 1) / 8); solera([Q(a, -1.7), Q(a, 1.3), Q(b, 1.3), Q(b, -1.7)], 14); } } // macizo hasta el pie
  // cascada helada: columnas que rebosan por los vanos y se juntan en un faldon al pie
  const G = glac('presa'), du = MOVIL ? 1.1 : 0.42, nv = MOVIL ? 9 : 22;
  for (const [u0, u1, g] of [[13.5, 27, 1], [33, 44.5, 0.8], [4.5, 9.5, 0.45], [47.5, 52, 0.5]]) { const nu = Math.round((u1 - u0) / du); G.lamina(nu, nv, (i, j) => {
    const u = lerp(u0, u1, i / nu), t = j / nv, h = lerp(-1.42, -14.6, t), b = smoothstep(0, 0.16, i / nu) * smoothstep(1, 0.84, i / nu), c = 0.5 + 0.5 * fbm(u * 0.95, t * 1.4 + g, 3, 201), f = Math.abs(fbm(u * 2.6, t * 3.1, 2, 202)), o = 0.95 + 0.26 * (-1.55 - h) - 0.12 + b * g * (0.2 + 1.15 * c * smoothstep(0.02, 0.35, t) + 0.35 * f + 2.6 * smoothstep(0.72, 1, t) ** 2 * (0.4 + c)) - 0.35 * (1 - b), p = eix(u + 0.35 * fbm(t * 5, u, 2, 203), o); return V(p.x, H + h, p.z); }, (i, j) => 0.45 + 0.9 * fbm((i * du) / 1.7, (j / nv) * 5, 3, 204) + 0.35 * smoothstep(0.75, 1, j / nv), true); }
  for (let i = 0; i < vans; i++) { const a = eix((LL * (i + 0.12)) / vans, 0.98), b = eix((LL * (i + 0.88)) / vans, 0.98), c = eix((LL * i) / vans, 1.28), d = eix((LL * (i + 1)) / vans, 1.28); G.serrell(V(a.x, H - 1.5, a.z), V(b.x, H - 1.5, b.z), 3.2, 2.6, i + 2); G.serrell(V(c.x, H - 0.27, c.z), V(d.x, H - 0.27, d.z), 3, 0.8, i + 31); }
}
/** Hielo colgado de las paredes de la garganta: filas de carambanos en las repisas y, donde la pared mira de frente al cauce, una colada pegada. */
export function gorja() {
  const G = glac('gorja'); let k = 0;
  for (const [x, z, y] of llit(8)) { if (z > 640) break; for (const sg of [-1, 1]) { k++; const h = (q) => { const v = Math.sin(k * 127.1 * q) * 43758.5453; return v - Math.floor(v); }; if (h(1) > 0.7) continue;
    /** Primer punto de la pared, a partir de 2 m del cauce, que sube por encima de yy (99 si no lo hay). */
    const cara = (zz, yy) => { let q = 2; while (q < 40 && ground(x + sg * q, zz) < yy) q += 0.25; return q < 40 ? q : 99; }, en = (zz, yy, o) => V(x + sg * (cara(zz, yy) + o), yy, zz);
    for (let f = 0; f < 4; f++) { const yy = y + 4 + (15 * (f + h(2 + f))) / 4, w = 1.6 + 3.4 * h(7 + f), a = cara(z - w / 2, yy), b = cara(z + w / 2, yy), m = cara(z, yy + 1.5); if (a > 40 || b > 40 || m - (a + b) / 2 > 1.3 || Math.abs(a - b) > 2.5) continue; G.serrell(en(z - w / 2, yy, -0.12), en(z + w / 2, yy, -0.12), 3.2, 2.4, k * 5 + f); }
    const up = 6 + 10 * h(3), l = 3 + (up - 4) * h(4), w = 1.8 + 3 * h(5), n = MOVIL ? 4 : 8, m = MOVIL ? 3 : 8, a = cara(z, y + up), b = cara(z, y + up - l); if (a > 40 || a - b > 0.45 * l || Math.abs(cara(z - w / 2, y + up - l / 2) - cara(z + w / 2, y + up - l / 2)) > 0.25 * w) continue;
    G.lamina(n, m, (i, j) => { const t = j / m, u = i / n - 0.5, zz = z + u * w * (1 - 0.45 * t + 0.25 * fbm(t * 4, k + (u > 0 ? 9 : 0), 2, 206)), yy = y + up - l * t * (0.62 + 0.38 * Math.cos(u * 3) + 0.25 * fbm(u * 9, k, 2, 207)), c = Math.cos(u * Math.PI) ** 0.6; return en(zz, yy, 0.45 - c * (0.62 + 0.35 * fbm(u * 6, t * 3 + k, 2, 208)) * smoothstep(0, 0.12, t + 0.05)); }, (i, j) => 0.45 + 0.8 * fbm(i * 0.9, j * 0.5 + k, 2, 209) + 0.2 * (j / m), sg < 0); } }
}

// ---------------------------------------------------------------- embarcadero de verano, metido en el hielo
export function embarcador(M) {
  const a = [-196.5, 190.5], b = [-176.5, 164.5], c = 0.55, y = Y + 0.62, P = linia(a, b, y, 3.2), W = 1.25, dx = (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), dz = (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]), s = sAt(a[0], a[1]);
  const D = P.map(([x, h, z]) => [x - dz * 3.6, h, z + dx * 3.6]); // la pasarela va 3,6 m lago adentro de la linea de la orilla
  cinta(M, D, [[-W, -0.16], [-W, 0], [W, 0], [W, -0.16], [-W, -0.16]], [FUSTA2, FUSTA, FUSTA2, OMBRA], { solid: true, segs: [1, 1, 1, 0], caps: FUSTA2 }); cinta(M, D, coixi(-W + 0.1, W - 0.1, 0, 0.13), COIXI);
  for (const [x, h, z] of D) for (const o of [-W + 0.1, W - 0.1]) tronc(M, s, V(x - dz * o, Y - 0.5, z + dx * o), V(x - dz * o, h + c, z + dx * o), 0.09, FUSTA2, { tapa: true });
  solera([D[0], D[0], D.at(-1), D.at(-1)].map(([x, h, z], i) => { const o = i === 0 || i === 3 ? -W : W; return V(x - dz * o, h, z + dx * o); }), 1.2);
}

