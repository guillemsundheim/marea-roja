// Lectura de los relieves guardados en base64 (nuria_relleu.js, tarragona_relleu.js...). JS puro: vale en el navegador y en node.
import { clamp } from '../noise.js';

/** Rejilla de cotas (enteros de 16 bits en diferencias por filas) -> f(x, z), bicubica. Fuera de la rejilla, la cota del borde. */
export function abre(R) {
  const b = atob(R.d), n = R.nx * R.nz, h = new Float32Array(n); for (let i = 0, a = 0; i < n; i++) { const v = b.charCodeAt(i * 2) | (b.charCodeAt(i * 2 + 1) << 8), d = v > 32767 ? v - 65536 : v; a = i % R.nx ? (a + d) & 65535 : d & 65535; h[i] = (a > 60000 ? a - 65536 : a) * R.u + R.base; /* el valle de abajo queda por debajo de la base */ }
  const cr = (a, b_, c, d, t) => b_ + 0.5 * t * (c - a + t * (2 * a - 5 * b_ + 4 * c - d + t * (3 * (b_ - c) + d - a)));
  return (x, z) => { const X = clamp((x - R.x0) / R.pas, 1, R.nx - 2.001), Z = clamp((z - R.z0) / R.pas, 1, R.nz - 2.001), i = Math.min(X | 0, R.nx - 3), j = Math.min(Z | 0, R.nz - 3), u = X - i, v = Z - j, f = (o) => cr(h[o - 1], h[o], h[o + 1], h[o + 2], u), o = j * R.nx + i; return cr(f(o - R.nx), f(o), f(o + R.nx), f(o + 2 * R.nx), v); };
}
