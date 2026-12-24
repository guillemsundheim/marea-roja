// Herramientas de sintesis en JS puro: sirven igual en el worker, en la pagina de pruebas y en node.
export const TAU = Math.PI * 2;
export const rng = (seed = 1) => { let a = (seed * 2654435761) >>> 0; const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.pick = (l) => l[(f() * l.length) | 0]; return f; };
export const buf = (sr, sec) => new Float32Array(Math.ceil(sr * sec));
export const midi = (n) => 440 * 2 ** ((n - 69) / 12);

function coef(sr, type, f, q, db) {
  const w = TAU * Math.min(f, sr * .46) / sr, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q), A = 10 ** ((db ?? 0) / 40); let b0, b1, b2, a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
  if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; } else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; } else if (type === 'bp') { b0 = a; b1 = 0; b2 = -a; }
  else if (type === 'pk') { b0 = 1 + a * A; b1 = a1; b2 = 1 - a * A; a0 = 1 + a / A; a2 = 1 - a / A; }
  else { const h = type === 'hs' ? -1 : 1, k = 2 * Math.sqrt(A) * a; b0 = A * (A + 1 - h * (A - 1) * c + k); b1 = h * 2 * A * (A - 1 - h * (A + 1) * c); b2 = A * (A + 1 - h * (A - 1) * c - k); a0 = A + 1 + h * (A - 1) * c + k; a1 = -h * 2 * (A - 1 + h * (A + 1) * c); a2 = A + 1 + h * (A - 1) * c - k; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
/** Filtro en el sitio. loop: dos vueltas para que el estado case en el empalme de un bucle. */
export function filt(x, sr, type, f, q = .707, db = 0, loop = false) {
  const [b0, b1, b2, a1, a2] = coef(sr, type, f, q, db), n = x.length; let z1 = 0, z2 = 0;
  if (loop) for (let i = 0; i < n; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; }
  for (let i = 0; i < n; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; } return x;
}
/** Filtro con frecuencia variable: f(t en s). Recalcula cada 32 muestras. */
export function sweep(x, sr, type, f, q = .707) { let z1 = 0, z2 = 0, c; for (let i = 0; i < x.length; i++) { if (!(i & 31)) c = coef(sr, type, Math.max(20, f(i / sr)), q); const v = x[i], y = c[0] * v + z1; z1 = c[1] * v - c[3] * y + z2; z2 = c[2] * v - c[4] * y; x[i] = y; } return x; }
export const noise = (sr, sec, r) => { const x = buf(sr, sec); for (let i = 0; i < x.length; i++) x[i] = r() * 2 - 1; return x; };
export const mul = (x, sr, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / sr); return x; };
export const mix = (a, b, g = 1, at = 0) => { const n = Math.min(b.length, a.length - at); for (let i = 0; i < n; i++) a[at + i] += b[i] * g; return a; };
export const sat = (x, g) => { const k = 1 / Math.tanh(Math.max(.3, g)); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * g) * k; return x; };
/** Modo resonante amortiguado (senoide con caida), suma en x desde t0. wrap: da la vuelta en bucles. */
export function mode(x, sr, t0, f, tau, a, ph = 0, wrap = false) {
  if (f > sr * .45) return; const s = Math.round(t0 * sr), n = Math.min(wrap ? x.length : x.length - s, Math.ceil(tau * 7 * sr)), w = TAU * f / sr, k = Math.exp(-1 / (tau * sr)), c = 2 * Math.cos(w) * k, k2 = k * k; let y1 = Math.sin(ph - w) / k * a, y2 = Math.sin(ph - 2 * w) / k2 * a;
  for (let i = 0; i < n; i++) { const y = c * y1 - k2 * y2; y2 = y1; y1 = y; x[wrap ? (s + i) % x.length : s + i] += y; }
}
/** Rafaga de ruido con ataque/caida y filtro. */
export function burst(x, sr, r, t0, atk, tau, a, type, f, q = .9, wrap = false) {
  const n = noise(sr, atk + tau * 6, r); if (type) filt(n, sr, type, f, q); const s = Math.round(t0 * sr);
  for (let i = 0; i < n.length; i++) { const t = i / sr, e = t < atk ? t / atk : Math.exp(-(t - atk) / tau), j = wrap ? (s + i) % x.length : s + i; if (j >= x.length) break; x[j] += n[i] * e * a; }
}
/** Senoide con barrido exponencial f0 -> f1. */
export function thump(x, sr, t0, f0, f1, tf, tau, a) { let p = 0; const s = Math.round(t0 * sr); for (let i = 0; s + i < x.length; i++) { const t = i / sr, e = Math.exp(-t / tau); if (e < 1e-3) break; p += (f1 + (f0 - f1) * Math.exp(-t / tf)) / sr; x[s + i] += Math.sin(TAU * p) * e * a * Math.min(1, t * 900); } }
export const fades = (x, sr, i = .001, o = .02) => { const a = i * sr | 0, b = o * sr | 0, n = x.length; for (let k = 0; k < a; k++) x[k] *= k / a; for (let k = 0; k < b; k++) x[n - 1 - k] *= k / b; return x; };
/** RMS de la ventana de 80 ms mas fuerte. */
export function loud(chs, sr) { const w = Math.max(1, sr * .08 | 0); let best = 0; for (const x of chs) for (let i = 0; i < x.length; i += w >> 1) { let s = 0; const e = Math.min(x.length, i + w); for (let j = i; j < e; j++) s += x[j] * x[j]; best = Math.max(best, s / w); } return Math.sqrt(best); }
/** Ajusta la sonoridad (RMS de la ventana mas fuerte) y redondea los picos por encima de 0.95. */
export function level(chs, sr, target) {
  const g = target / Math.max(1e-6, loud(chs, sr));
  for (const x of chs) for (let i = 0; i < x.length; i++) { const v = x[i] * g, a = Math.abs(v); x[i] = a < .6 ? v : Math.sign(v) * (.6 + .35 * Math.tanh((a - .6) / .35)); } return chs;
}
/** Reverberacion de sala: 8 lineas con realimentacion Householder. Devuelve [L, R] solo con la cola. */
export function room(x, sr, { t60 = 1.2, size = 1, damp = .35, pre = .008, tail = t60 } = {}) {
  const base = [.0297, .0371, .0411, .0437, .0533, .0611, .0677, .0731], N = base.length, n = x.length + (tail * sr | 0), L = new Float32Array(n), R = new Float32Array(n), d = base.map((b) => new Float32Array(Math.max(8, b * size * sr | 0))), idx = new Array(N).fill(0), lp = new Float32Array(N), g = d.map((b) => 10 ** (-3 * b.length / sr / t60)), p = pre * sr | 0, v = new Float32Array(N);
  for (let i = 0; i < n; i++) { const e = i >= p && i - p < x.length ? x[i - p] : 0; let s = 0; for (let k = 0; k < N; k++) { const o = d[k][idx[k]]; lp[k] += (o - lp[k]) * (1 - damp); v[k] = lp[k] * g[k]; s += v[k]; } s *= 2 / N; for (let k = 0; k < N; k++) { d[k][idx[k]] = e + v[k] - s; if (++idx[k] >= d[k].length) idx[k] = 0; } L[i] = (v[0] - v[2] + v[4] - v[6]) * .5; R[i] = (v[1] - v[3] + v[5] - v[7]) * .5; }
  return [L, R];
}
