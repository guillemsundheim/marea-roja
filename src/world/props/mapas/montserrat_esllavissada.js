// Desprendimiento de fango rojo sobre media calzada de la cornisa: rampa natural. La misma funcion da la malla y el choque.
import { fbm, clamp, smoothstep } from '../../../core/noise.js';
import { GeoBuilder } from '../instancer.js';
import { LAYER as L } from '../assets.js';

/** s0: avance de la cresta. Ocupa el lado derecho (montana) y deja libre el izquierdo. */
export function esllavissada(k, s0) {
  const { T, wrap, surf, put, field, take, solids, rnd, r } = k, hw = T.sample(s0, 0, {}).hw, H = 1.3, U0 = -18, U1 = 18, D0 = 0.1, D1 = 17, NU = 44, ND = 24, _q = {};
  /** Alto del fango: u = avance desde la cresta, l = lateral. Sube 11 m, corta en seco y se apoya en un cono de derrubios. De lado sube suave y seguido hasta la cuneta, y el cono empieza fuera de la calzada: un canto vivo volcaba el coche que lo pisa con medio eje. */
  const alt = (u, l) => {
    const n = fbm(u / 5, l / 4 + 3, 3, 812), vora = 0.3 + 0.5 * fbm(u / 4, 7.7, 2, 813), puja = clamp((u + 11) / 11, 0, 1) ** 1.2, baixa = 1 - smoothstep(0.2, 8 + 1.5 * n, u), pista = (1 - (1 - clamp((l - vora) / (hw + 1.2 - vora), 0, 1)) ** 1.5) * (1 - smoothstep(hw + 1.5, hw + 5, l));
    const con = Math.max(0, l - hw - 0.5) ** 1.12 * 0.92 * (1 - smoothstep(11, 17.5, Math.abs(u))) * Math.exp(-(((u - 0.5) / (5.2 + 0.25 * l)) ** 2)) * (1 - smoothstep(13.5, D1 - 0.4, l) * 0.6), solt = 0.05 + 0.4 * smoothstep(hw, hw + 4, l);
    return Math.max(H * Math.min(puja, baixa) * pista, con) * (1 + 0.18 * n * solt * 4) + (Math.min(puja, baixa) * pista > 0.02 || con > 0.05 ? n * solt * 0.5 : 0) - 0.14 * (1 - smoothstep(0.02, 0.22, Math.max(Math.min(puja, baixa) * pista, con)));
  };
  /** Se apoya en la calzada y se mete en el talud: su base no sube con la pared, o seria una pared de fango. */
  const lloc = (u, l) => { const q = T.sample(wrap(s0 + u), l, _q), x = q.x, z = q.z, y = q.y; return [x, Math.min(surf(x, z), y + 0.12 * Math.max(0, l - hw)) + alt(u, l), z]; };
  /** Lateral en que el fango toca la pared del desmonte: nada de lo que se apoya encima pasa de ahi. */
  const paret = (u) => { for (let l = hw + 1; l < D1; l += 0.5) { const [x, y, z] = lloc(u, l); if (surf(x, z) > y - 0.1 && surf(x, z) > T.sample(wrap(s0 + u), 0, {}).y + 1.2) return l; } return D1; };
  const G = new GeoBuilder().frame(0, 0, 0, 0), P = [], V = [], I = [];
  for (let j = 0; j <= NU; j++) for (let i = 0; i <= ND; i++) { const u = U0 + ((U1 - U0) * j) / NU, l = D0 + (D1 - D0) * (i / ND) ** 1.25; P.push([u, l, lloc(u, l)]); V.push(...P.at(-1)[2]); }
  const W = ND + 1; for (let j = 0; j <= NU; j++) for (let i = 0; i <= ND; i++) {
    const [u, l, p] = P[j * W + i], a = P[Math.min(NU, j + 1) * W + i][2], b = P[Math.max(0, j - 1) * W + i][2], c = P[j * W + Math.min(ND, i + 1)][2], d = P[j * W + Math.max(0, i - 1)][2]; // normal = lateral x avance
    const ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2], bx = c[0] - d[0], by = c[1] - d[1], bz = c[2] - d[2]; let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const e = Math.hypot(nx, ny, nz) * Math.sign(ny) || 1; nx /= e; ny /= e; nz /= e;
    const n = fbm(u / 3.1, l / 2.7, 3, 815), hu = clamp(0.62 + 0.45 * n + 0.10 * Math.min(1.4, alt(u, l)), 0.35, 1); G._v(p[0], p[1], p[2], nx, ny, nz, p[0] / 1.7, p[2] / 1.7, L.gravel, [0.43 * hu, 0.19 * hu, 0.118 * hu], 0.75 + 0.25 * ny, 0, 0);
  }
  for (let j = 0; j < NU; j++) for (let i = 0; i < ND; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; I.push(a, b, c, b, d, c); } // derecha x avance = arriba
  G.i = I; const m = G.build(field.assets.materials.U); m.name = 'esllavissada'; field.root.add(m);
  solids._add(k.ctx.RAPIER.ColliderDesc.trimesh(new Float32Array(V), new Uint32Array(I)), 'ramp', {});
  const q = T.sample(wrap(s0 - 11), hw * 0.62, {}); k.ramps.push({ kind: 'esllavissada', x: q.x, y: q.y, z: q.z, heading: q.heading, length: 11, width: hw - 1.6, height: H });
  for (let u = -30; u < 44; u += 3) { const p = T.sample(wrap(s0 + u), hw * 0.62, {}); take(p.x, p.z, 3.4); } for (let u = -8; u < 9; u += 4) { const p = T.sample(wrap(s0 + u), hw + 6, {}); take(p.x, p.z, 5.5); }
  // bloques: los grandes con choque, fuera de la calzada; por el fango y alrededor, piedra menuda
  for (const [u, d, sc, kind] of [[1.2, 0.9, 1.25, 'rock_a'], [-4.2, 1.2, 0.8, 'rock_c'], [5.2, 1.0, 0.95, 'rock_b'], [8.6, 1.6, 0.6, 'rock_a']]) { const [x, y, z] = lloc(u, Math.max(hw + 1.5, paret(u) - d)); put(kind, x, z, { y: y - 0.35 * sc, ry: r() * 6.28, s: sc, tint: '#b06a4c' }); }
  for (let i = 0; i < 46; i++) { const u = rnd(-13, 12), l = r() < 0.5 ? rnd(0.4, 2.4) : rnd(hw - 0.4, hw + 10), sc = rnd(0.07, 0.24) * (l > hw ? 1.7 : 1), [x, y, z] = lloc(u, Math.min(l, paret(u) - 0.4)); field.add('rock_' + 'abc'[i % 3], x, y - 0.1 * sc, z, { ry: r() * 6.28, rx: rnd(-0.5, 0.5), s: sc, tint: i % 4 ? '#a85c40' : '#d0a88c' }); }
  { const [x, y, z] = lloc(-7, Math.max(hw + 1.6, paret(-7) - 1.5)); field.add('tronc', x, y - 0.1, z, { ry: T.sample(s0, 0, {}).heading + 1.45, rz: -0.14, s: 0.9, tint: '#e0b090' }); }
}
