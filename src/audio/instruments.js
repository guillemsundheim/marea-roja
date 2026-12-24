// Banda sintetizada: cuerda Karplus-Strong, amplificador valvular con caja, muelle, bajo, bateria, vibrafono.
import { TAU, buf, filt, noise, mode, burst, thump, sat, room, mix, sweep, rng } from './dsp.js';

/**
 * Cuerda pulsada. o: { vel, t60, bright 0..1, mute (palm mute 0..1), pick 0..1 (posicion de la pua), slide (semitonos desde los que llega), vib (semitonos), vibHz }
 * El retardo fraccional se interpola linealmente; el periodo compensa el retardo del filtro del lazo para afinar.
 */
export function pluck(x, sr, r, t0, dur, f, o = {}) {
  const { vel = 1, t60 = 3, bright = .6, mute = 0, pick = .13, slide = 0, vib = 0, vibHz = 5.6 } = o, s0 = Math.round(t0 * sr), n = Math.min(x.length - s0, Math.round((dur + .05) * sr)); if (n <= 0) return;
  const s = .5 - .36 * bright + .12 * mute, T = mute ? .55 - .38 * mute : t60, N = sr / f, g = 10 ** (-3 / (f * T)), D = 1 << Math.ceil(Math.log2(N * 1.3 + 8)), M = D - 1, d = new Float32Array(D), L = Math.ceil(N), e = new Float32Array(L);
  const a = .18 + .72 * bright * (1 - .55 * mute) * (.55 + .45 * vel); let z = 0, m = 0; for (let i = 0; i < L; i++) { z += (r() * 2 - 1 - z) * a; e[i] = z; m += z; } m /= L; const pk = Math.max(1, pick * L | 0); let E = 0; for (let i = 0; i < L; i++) E += (e[i] - m) ** 2; E = vel * .32 / Math.sqrt(E / L);
  let last = 0; const end = dur * sr, rel = Math.exp(-1 / (.012 * sr)); let amp = 1;
  for (let i = 0; i < n; i++) {
    let per = N - s; const t = i / sr; if (slide && t < .09) per *= 2 ** (-slide * (1 - t / .09) / 12); if (vib && t > .12) per *= 1 + vib * .0578 * Math.min(1, (t - .12) * 5) * Math.sin(TAU * vibHz * t);
    const p = i - per, i0 = Math.floor(p), fr = p - i0, v = i0 >= 0 ? d[i0 & M] * (1 - fr) + d[(i0 + 1) & M] * fr : 0; const y = g * ((1 - s) * v + s * last); last = v;
    const ex = i < L ? (e[i] - m) * E : 0, ex2 = i >= pk && i - pk < L ? (e[i - pk] - m) * E * .8 : 0; d[i & M] = y + ex - ex2; if (i > end) amp *= rel; x[s0 + i] += d[i & M] * amp;
  }
}
/** Amplificador de alta ganancia con sobremuestreo x2 (menos aliasing) y simulacion de caja 4x12. */
export function amp(x, sr, { gain = 28, bias = .12, tight = 110, mid = 4.5, dark = 4700, level = .5 } = {}) {
  filt(x, sr, 'hp', tight, .7); filt(x, sr, 'pk', 900, .7, 5); const n = x.length; let p = 0, h1 = 0, hx = 0, a1 = 0, a2 = 0, b1 = 0, b2 = 0; const o1 = Math.tanh(bias);
  for (let i = 0; i < n; i++) {
    const v = x[i], half = (v + p) * .5; p = v; let out = 0;
    for (let k = 0; k < 2; k++) { let u = Math.tanh((k ? v : half) * gain + bias) - o1; const h = u - hx + .996 * h1; hx = u; h1 = h; u = Math.tanh(h * 2.6 - .05); a1 += (u - a1) * .55; a2 += (a1 - a2) * .55; out += a2; }
    x[i] = out * .5;
  }
  filt(x, sr, 'hp', 85, .8); filt(x, sr, 'pk', 125, 1.1, 3.5); filt(x, sr, 'pk', 430, 1, -4.5); filt(x, sr, 'pk', 2500, 1.1, mid); filt(x, sr, 'lp', dark, 1); filt(x, sr, 'lp', dark * 1.25, .7); for (let i = 0; i < n; i++) x[i] *= level; return x;
}
/** Reverberacion de muelle: cadena de paso-todo dispersivos (el "boing" del surf) dentro de un eco corto. */
export function spring(x, sr, wet = .4) {
  const n = x.length, w = Float32Array.from(x); filt(w, sr, 'hp', 220); filt(w, sr, 'lp', 3600); const A = .62;
  for (let k = 0; k < 26; k++) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const v = w[i], y = -A * v + x2 + A * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; w[i] = y; } }
  const o = new Float32Array(n); for (const [t, g] of [[.037, .62], [.0447, .55]]) { const D = t * sr | 0, d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = w[i] + (i >= D ? d[i - D] * g : 0); mix(o, d, .5); }
  filt(o, sr, 'lp', 3200); return mix(x, o, wet);
}
/** Eco estereo simple sobre una pista mono: devuelve [L, R]. */
export function pingpong(x, sr, t, fb = .35, wet = .3) { const n = x.length, L = Float32Array.from(x), R = Float32Array.from(x), D = t * sr | 0, a = new Float32Array(n), b = new Float32Array(n); for (let i = 0; i < n; i++) { const pa = i >= D ? a[i - D] : 0, pb = i >= D ? b[i - D] : 0; a[i] = x[i] * .8 + pb * fb; b[i] = pa * fb + (i >= D ? x[i - D] * .5 : 0); if (i >= D) { L[i] += a[i - D] * wet; R[i] += b[i - D] * wet * 1.4; } } return [L, R]; }

const mul = (x, g) => { for (let i = 0; i < x.length; i++) x[i] *= g; };
const kitCache = new Map();
/** Muestras de bateria, una vez por frecuencia de muestreo. brush: bateria suave para el menu. */
export function kit(sr) {
  if (kitCache.has(sr)) return kitCache.get(sr); const r = rng(77), K = {};
  const mk = (d, f) => { const x = buf(sr, d); f(x); return x; };
  const metal = (x, f0, n, tau, a) => { for (let i = 0; i < n; i++) mode(x, sr, r() * .002, f0 * (1 + i * .37 + r() * .5), tau * r.r(.4, 1.2), a * r.r(.4, 1) / Math.sqrt(n), r() * TAU); };
  K.kick = mk(.5, (x) => { thump(x, sr, 0, 190, 49, .026, .13, 1); burst(x, sr, r, 0, .0004, .005, 1.6, 'bp', 3200, .8); burst(x, sr, r, 0, .001, .018, .6, 'lp', 1200); sat(x, 1.7); filt(x, sr, 'pk', 62, 1, -2); mul(x, .72); });
  K.snare = mk(.45, (x) => { mode(x, sr, 0, 188, .055, .55); mode(x, sr, 0, 334, .038, .35); burst(x, sr, r, 0, .0006, .085, 1.5, 'bp', 2600, .45); burst(x, sr, r, 0, .0004, .025, 1.3, 'bp', 4600, .7); sat(x, 1.7); });
  K.ghost = mk(.2, (x) => { mode(x, sr, 0, 196, .03, .16); burst(x, sr, r, 0, .001, .03, .16, 'hp', 2200); });
  K.brush = mk(.35, (x) => { burst(x, sr, r, 0, .012, .06, .35, 'bp', 3200, .5); mode(x, sr, .01, 200, .03, .12); });
  K.hat = mk(.12, (x) => { metal(x, 5200, 14, .018, .4); burst(x, sr, r, 0, .0004, .02, 1.1, 'hp', 6500); });
  K.open = mk(.7, (x) => { metal(x, 4700, 18, .16, .45); burst(x, sr, r, 0, .0006, .14, .42, 'hp', 6500); });
  K.ride = mk(1.6, (x) => { metal(x, 2700, 22, .42, .3); mode(x, sr, 0, 4870, .3, .12); burst(x, sr, r, 0, .0004, .012, .3, 'hp', 5500); burst(x, sr, r, 0, .01, .4, .07, 'hp', 6500); });
  K.crash = mk(2.4, (x) => { metal(x, 2300, 40, .55, .5); burst(x, sr, r, 0, .002, .5, .5, 'hp', 4200, .6); burst(x, sr, r, 0, .001, .09, .3, 'bp', 2600, .5); });
  K.shaker = mk(.12, (x) => burst(x, sr, r, 0, .018, .022, .3, 'bp', 7200, .8));
  for (const [k, f] of [['tom1', 172], ['tom2', 128], ['tom3', 88]]) K[k] = mk(.6, (x) => { thump(x, sr, 0, f * 1.55, f, .03, .15, .85); mode(x, sr, 0, f * 1.6, .07, .2); burst(x, sr, r, 0, .0006, .01, .35, 'bp', 2600, .7); sat(x, 1.4); });
  kitCache.set(sr, K); return K;
}
export const PAN = { kick: 0, snare: .04, ghost: .04, brush: .05, hat: .34, open: .34, ride: -.4, crash: -.32, shaker: .5, tom1: .3, tom2: -.05, tom3: -.4 };
/** Suma los golpes [t, pieza, vel] en estereo con sala. */
export function drums(hits, sr, sec, { roomMix = .3, size = .9, t60 = .7 } = {}) {
  const K = kit(sr), L = buf(sr, sec), R = buf(sr, sec), S = buf(sr, sec);
  for (const [t, k, v] of hits) { const s = K[k], at = Math.max(0, Math.round(t * sr)), p = PAN[k] ?? 0; mix(L, s, v * Math.min(1, 1 - p), at); mix(R, s, v * Math.min(1, 1 + p), at); mix(S, s, v * (k === 'kick' ? .25 : k === 'snare' || k[0] === 't' ? 1 : .3), at); }
  const [a, b] = room(S, sr, { t60, size, damp: .3, tail: 0 }); mix(L, a, roomMix); mix(R, b, roomMix); return [L, R];
}
/** Bajo con pua: cuerda + saturacion suave + subarmonico limpio. */
export function bassLine(notes, sr, sec, r, { grit = 3, bright = .5 } = {}) {
  const x = buf(sr, sec), sub = buf(sr, sec); for (const [t, d, f, v = 1] of notes) { pluck(x, sr, r, t, d, f, { vel: v, t60: 2.2, bright, pick: .2 }); const s = t * sr | 0, n = Math.min(sub.length - s, d * sr | 0); for (let i = 0; i < n; i++) sub[s + i] += Math.sin(TAU * f * i / sr) * .16 * v * Math.min(1, i / 200, (n - i) / 400); }
  sat(x, grit); filt(x, sr, 'pk', 120, .8, 4); filt(x, sr, 'lp', 1900, .7); filt(x, sr, 'hp', 38); mix(x, sub, 1); return x;
}
/** Vibrafono / caja de musica. */
export function bell(x, sr, t, f, v, { tau = .9, box = false } = {}) { for (const [k, a, d] of box ? [[1, 1, 1], [2.02, .35, .5], [5.42, .28, .12], [8.9, .12, .05]] : [[1, 1, 1], [3.99, .22, .3], [9.8, .06, .08]]) mode(x, sr, t, f * k, tau * d, a * v * .3); }
/** Voz de metal (trompetas de bocina, sirenas): diente de sierra aditiva suave con formantes. */
export function brass(x, sr, t0, dur, f, a, { bright = .7, atk = .03, rel = .06, vib = 0, detune = 0 } = {}) {
  const s = t0 * sr | 0, n = Math.min(x.length - s, (dur + rel * 4) * sr | 0), H = Math.min(28, Math.floor(sr * .4 / f)); f *= 1 + detune;
  for (let h = 1; h <= H; h++) { const g = a * bright ** (h - 1) / Math.sqrt(h); if (g < 1e-3 * a) break; for (let i = 0; i < n; i++) { const t = i / sr, e = t < atk ? t / atk : t < dur ? 1 : Math.exp(-(t - dur) / rel); x[s + i] += Math.sin(TAU * f * h * t + (vib ? vib * h * Math.sin(TAU * 5.5 * t) : 0) + h * h * .7) * g * e * (h > 5 ? e : 1); } }
}
export { sweep, noise };
