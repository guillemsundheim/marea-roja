// Recetas de efectos: cada una devuelve [mono] o [L, R]. Deterministas: misma semilla, mismo sonido.
// v: variantes; db: sonoridad (RMS de la ventana mas fuerte); loop: bucle sin costura; aire: solo en mapas de 'mar' o de 'sierra' (mixer.js).
import { TAU, rng, buf, filt, sweep, noise, mul, mix, sat, mode, burst, thump, fades, level, room, midi } from './dsp.js';
import { pluck, amp, bell, brass, kit, spring } from './instruments.js';

const D = 1, st = (l, r) => [l, r];
const stereo = (x, sr, o, dry = .8, wet = .5) => { const [a, b] = room(x, sr, o), n = a.length; for (let i = 0; i < n; i++) { const d = i < x.length ? x[i] * dry : 0; a[i] = a[i] * wet + d; b[i] = b[i] * wet + d; } return [a, b]; };
const ticks = (x, sr, r, n, t0, t1, f0, f1, tau, a, pow = 1.6) => { for (let i = 0; i < n; i++) mode(x, sr, t0 + (t1 - t0) * r() ** pow, r.r(f0, f1), tau * r.r(.5, 1.5), a * r.r(.2, 1) ** 2, r() * TAU); };

/** Chapa: golpe grave + arrugas de ruido + muchos modos inarmonicos cortos + piezas sueltas. k: 0..1 violencia. */
function metal(sr, r, k) {
  const x = buf(sr, .5 + 1.5 * k), sh = buf(sr, .5 + 1.5 * k);
  thump(x, sr, 0, 170 + 40 * k, 56, .03, .05 + .08 * k, .5 + .3 * k); burst(x, sr, r, 0, .0006, .03 + .05 * k, .7, 'lp', 700);
  const cr = 3 + k * 13 | 0; for (let i = 0; i < cr; i++) burst(x, sr, r, r() ** 1.7 * (.05 + .3 * k), .001, r.r(.008, .03 + .03 * k), r.r(.25, .75), 'bp', r.r(650, 3800), r.r(.7, 2.2));
  const f0 = r.r(150, 240) * (1.25 - .45 * k); for (let i = 0; i < 26; i++) { const f = f0 * (1 + i * .61 + r() * .7); for (const t of [0, r.r(.01, .06)]) mode(sh, sr, t, f, r.r(.03, .11) * (1 + k) * (900 / (900 + f)) * 2.2, .16 * r.r(.3, 1), r() * TAU); }
  mix(x, sat(sh, 1.4), .75); ticks(x, sr, r, 6 + 26 * k | 0, .06, .4 + 1.3 * k, 900, 5600, .018, .22);
  if (k > .6) for (let i = 0; i < 4; i++) { const t = r.r(.25, 1.1); burst(x, sr, r, t, .002, .03, .2, 'bp', r.r(500, 1500), 1.5); mode(x, sr, t, r.r(300, 900), .07, .16); }
  return fades(sat(x, 1.2 + .8 * k), sr, 0, .12);
}
/** Voz de zombi: pulso gloton con irregularidad por tres formantes moviles. */
function throat(sr, r, dur, f0, { from = [330, 760, 2300], to = [620, 1050, 2450], breath = .25, bend = 0, fry = .4, env } = {}) {
  const x = buf(sr, dur), n = x.length; let p = 0, j = 0, amp2 = 1; const wob = r.r(2, 5);
  for (let i = 0; i < n; i++) { const t = i / sr, u = t / dur; const f = f0 * 2 ** (bend * u) * (1 + .03 * Math.sin(TAU * wob * t) + j); p += f / sr; if (p >= 1) { p -= 1; j = (r() - .5) * .09; amp2 = r() < fry ? r.r(.25, .7) : 1; } const g = p < .55 ? Math.sin(Math.PI * p / .55) ** 2 : -.35 * Math.exp(-(p - .55) * 14); x[i] = (g * amp2 + (r() * 2 - 1) * breath * (.3 + (p < .5 ? .7 : 0)) * .55); }
  for (let i = n - 1; i > 0; i--) x[i] -= x[i - 1] * .92;
  const o = buf(sr, dur), S = (u) => u * u * (3 - 2 * u); [[0, 1, 7], [1, .75, 9], [2, .4, 11]].forEach(([k, g, q]) => mix(o, sweep(Float32Array.from(x), sr, 'bp', (t) => from[k] + (to[k] - from[k]) * S(Math.min(1, t / dur * 1.6)), q), g * q * .4));
  filt(o, sr, 'lp', 3300); filt(o, sr, 'lp', 4200); filt(o, sr, 'hp', 90); mix(o, filt(Float32Array.from(x), sr, 'bp', f0 * 1.6, 1.2), 1.3);
  return fades(mul(sat(o, 1.6), sr, env ?? ((t) => Math.min(1, t * 9) * Math.min(1, (dur - t) * 5))), sr, .005, .05);
}
const wet = (sr, r, k) => { // carne: golpe sordo, chapoteo resonante y crujidos
  const x = buf(sr, .75); thump(x, sr, 0, 165, 58, .025, .07, .7); burst(x, sr, r, 0, .001, .035, 1.6, 'lp', 700);
  const s = noise(sr, .75, r); sweep(s, sr, 'bp', (t) => 420 + 1500 * Math.exp(-t * 9) * (1 + .6 * Math.sin(t * 95 + k)), 2.4); mul(s, sr, (t) => Math.exp(-t / .1) * (.6 + .4 * Math.sin(t * 160))); mix(x, s, 1.7);
  for (let i = 0; i < 9; i++) { const t0 = r() ** 1.4 * .4, f = r.r(260, 700), at = t0 * sr | 0; let p = 0; for (let j = 0; j < sr * .04 && at + j < x.length; j++) { const u = j / sr / .04; p += f * (1 + 2.2 * u) / sr; x[at + j] += Math.sin(TAU * p) * .22 * Math.sin(Math.PI * u); } }
  for (let i = 0; i < 4; i++) { const t = r.r(0, .09); mode(x, sr, t, r.r(900, 2300), .006, .5); burst(x, sr, r, t, .0004, .004, .5, 'bp', 2600, 1); } return fades(sat(x, 1.6), sr, 0, .1);
};
const melody = (x, sr, notes, beat, f) => { let t = 0; for (const [n, d] of notes) { if (n) f(t, d * beat, midi(n)); t += d * beat; } };
const chord = (sr, r, dur, root, o = {}) => { const x = buf(sr, dur); for (const n of o.notes ?? [0, 7, 12]) pluck(x, sr, r, 0, dur, midi(root + n), { vel: 1, t60: 5, bright: .8, slide: o.slide ?? 0 }); if (o.clean) spring(x, sr, .5); else amp(x, sr, { gain: 30 }); return fades(x, sr, 0, .15); };
const loopNoise = (sr, r, sec, chain) => { const x = noise(sr, sec, r); for (const [t, f, q, db] of chain) filt(x, sr, t, f, q ?? .707, db ?? 0, true); return x; };
/** Modulacion lenta periodica en el bucle. */
const lfo = (x, sr, r, n, lo, hi) => { const L = x.length, ph = Array.from({ length: n }, () => [1 + (r() * n * 2 | 0), r() * TAU, r()]); let s = 0; for (const p of ph) s += p[2]; for (let i = 0; i < L; i++) { let v = 0; for (const [k, p, a] of ph) v += Math.sin(TAU * k * i / L + p) * a; x[i] *= lo + (hi - lo) * (.5 + .5 * v / s); } return x; };

/** Silbido de pajaro: seno que resbala de f0 a f1, con algo de octava. */
const silbo = (x, sr, t0, d, f0, f1, g, { h2 = .06, vib = 0, hz = 26, curva = .6 } = {}) => { const at = t0 * sr | 0, n = d * sr | 0; let p = 0; for (let j = 0; j < n && at + j < x.length; j++) { const u = j / n; p += f0 * (f1 / f0) ** u * (1 + vib * Math.sin(TAU * hz * j / sr)) / sr; x[at + j] += (Math.sin(TAU * p) + h2 * Math.sin(2 * TAU * p)) * g * Math.sin(Math.PI * u) ** curva; } };

const HORNS = {
  tiburon: (sr, r) => { const x = buf(sr, 1.0); for (const [f, a] of [[349, 1], [440, .9], [523, .6]]) { brass(x, sr, 0, .72, f, a * .3, { bright: .86, atk: .015 }); brass(x, sr, .004, .72, f, a * .2, { bright: .86, detune: .004 }); } filt(x, sr, 'pk', 1500, 1.2, 6); return [sat(x, 1.8)]; },
  ola: (sr, r) => { // klaxon de manivela
    const x = buf(sr, 1.15); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, up = t < .42 ? 210 + 260 * Math.min(1, t / .16) : t < .5 ? 470 : 470 - 250 * Math.min(1, (t - .5) / .5), g = t < .4 ? Math.min(1, t * 40) : t < .47 ? .15 : t < .98 ? 1 : Math.exp(-(t - .98) * 30); p += up / sr; const s = 2 * (p % 1) - 1; x[i] = (Math.tanh(s * 3) * .6 + Math.sin(TAU * p * 2) * .4) * g * (.8 + .2 * Math.sin(TAU * p * .25)); }
    filt(x, sr, 'pk', 1100, 2, 9); filt(x, sr, 'pk', 2400, 2, 6); filt(x, sr, 'hp', 250); return [x]; },
  rompeolas: (sr, r) => { const x = buf(sr, 2.2); for (const [f, a] of [[87.3, 1], [110, .8], [130.8, .55]]) for (const d of [-.003, .004]) brass(x, sr, 0, 1.45, f, a * .3, { bright: .93, atk: .09, rel: .14, detune: d }); burst(x, sr, r, 0, .05, .5, .12, 'bp', 1400, .6); filt(x, sr, 'pk', 420, 1, 5); return stereo(sat(x, 1.6), sr, { t60: 1.8, size: 1.8, tail: 1.2 }, .8, .4); },
  medusa: (sr, r) => { const x = buf(sr, 1.15); [[659, 0], [831, .14], [988, .28], [1319, .42]].forEach(([f, t], i) => brass(x, sr, t, i < 3 ? .13 : .5, f, .4, { bright: .8, atk: .008, rel: .03, vib: i === 3 ? .08 : 0 })); filt(x, sr, 'pk', 2600, 1.4, 5); return [sat(x, 1.5)]; },
  heladero: (sr, r) => { // cancioncilla propia de carrito de helados, un pelo desafinada y con la cuerda floja
    const x = buf(sr, 5.4), B = .235, wow = (t) => 1 + .004 * Math.sin(t * 5) - .012 * Math.max(0, t - 3.4);
    melody(x, sr, [[79, 1], [76, .5], [77, .5], [79, 1], [84, 1], [83, .5], [81, .5], [79, 1], [77, 1], [74, 1], [77, .5], [76, .5], [74, 1], [71, 1], [68, 1], [72, 2]], B * 1.12, (t, d, f) => { bell(x, sr, t, f * wow(t), .8, { box: true, tau: .5 }); bell(x, sr, t + .012, f * 2 * wow(t) * 1.003, .25, { box: true, tau: .3 }); mode(x, sr, t, 3100, .004, .1); });
    [48, 55, 52, 55, 50, 55, 47, 55, 48, 55, 48].forEach((n, i) => bell(x, sr, i * B * 1.3, midi(n + 12) * wow(i * .3), .35, { box: true, tau: .35 })); filt(x, sr, 'hp', 300); filt(x, sr, 'pk', 1900, 1.2, 4); return [sat(x, 1.3)]; },
  sardina: (sr, r) => { const x = buf(sr, .75); for (const [t, d] of [[0, .11], [.17, .3]]) for (const [f, a] of [[622, 1], [784, .7]]) brass(x, sr, t, d, f, a * .4, { bright: .72, atk: .006, rel: .03, detune: .003 }); filt(x, sr, 'hp', 420); filt(x, sr, 'pk', 2100, 1.6, 7); return [sat(x, 1.4)]; }, // pitido de juguete, dos toques
  tramontana: (sr, r) => { const x = buf(sr, 1.3); for (const [t, d] of [[0, .16], [.22, .16], [.44, .62]]) for (const [f, a] of [[466, 1], [587, .8], [698, .5]]) brass(x, sr, t, d, f, a * .32, { bright: .9, atk: .008, rel: .04, detune: .002 }); filt(x, sr, 'pk', 1800, 1.3, 6); return [sat(x, 1.8)]; }, // bocina de aire de rally
  naufragio: (sr, r) => { const x = buf(sr, 3); for (const [f, a] of [[92.5, 1], [138.6, .55], [185, .4]]) for (const d of [-.004, .005]) brass(x, sr, 0, 1.75, f, a * .27, { bright: .84, atk: .16, rel: .22, detune: d }); burst(x, sr, r, 0, .1, .7, .1, 'bp', 700, .7); filt(x, sr, 'pk', 300, 1, 5); return stereo(sat(x, 1.5), sr, { t60: 2.6, size: 2.2, tail: 1.4 }, .8, .5); }, // sirena de niebla
  cepo: (sr, r) => { // sirena que sube y baja, y los tres pitidos de marcha atras
    const x = buf(sr, 2.7); let p = 0; for (let i = 0; i < 1.62 * sr; i++) { const t = i / sr, u = (t * 1.85) % 1, f = 620 + 760 * (u < .55 ? u / .55 : (1 - u) / .45); p += f / sr; x[i] += (Math.tanh(Math.sin(TAU * p) * 2.6) * .6 + Math.sin(2 * TAU * p) * .2) * Math.min(1, t * 30, (1.62 - t) * 30) * .7; }
    for (const t of [1.74, 2.04, 2.34]) for (let i = 0, n = .17 * sr; i < n; i++) x[(t * sr | 0) + i] += Math.tanh(Math.sin(TAU * 1180 * i / sr) * 3) * .42 * Math.min(1, i / 90, (n - i) / 200);
    filt(x, sr, 'pk', 1500, 1.2, 5); filt(x, sr, 'hp', 380); return [sat(x, 1.3)]; },
  sepulturero: (sr, r) => { const x = buf(sr, 4); for (const t of [0]) for (const [k, a, d] of [[.5, .8, 1.8], [1, 1, 1.1], [1.19, .75, .9], [1.5, .4, .7], [2, .7, .55], [2.52, .3, .3], [3.01, .25, .22], [4.1, .2, .12]]) { mode(x, sr, t, 174.6 * k, d, a * .3); mode(x, sr, t, 174.6 * k * 1.003, d, a * .15); } burst(x, sr, r, 0, .0005, .01, .4, 'bp', 1800, .8); return stereo(x, sr, { t60: 2.6, size: 2, tail: .5 }, .8, .5); },
};

/** nombre: { v, db, loop, f(sr, r, variante) } */
export const SFX = {
  // ------------------------------------------------------------ choques
  chapa_leve: { v: 4, db: .20, f: (sr, r) => [metal(sr, r, .12)] },
  chapa_media: { v: 4, db: .28, f: (sr, r) => [metal(sr, r, .5)] },
  chapa_brutal: { v: 3, db: .36, f: (sr, r) => { const x = metal(sr, r, 1); thump(x, sr, 0, 110, 40, .05, .2, .4); return stereo(sat(x, 1.5), sr, { t60: 1.1, size: 1.5, tail: .6 }, .9, .25); } },
  cristal: { v: 3, db: .20, f: (sr, r) => { const x = buf(sr, 1.3); burst(x, sr, r, 0, .0004, .018, .9, 'hp', 2600); burst(x, sr, r, .01, .002, .07, .4, 'bp', 5200, .6); ticks(x, sr, r, 130, 0, 1.05, 2300, 10500, .028, .4, 2.2); ticks(x, sr, r, 22, .15, 1.0, 1600, 4200, .05, .2, 1.2); return [fades(x, sr, 0, .1)]; } },
  madera: { v: 4, db: .25, f: (sr, r) => { const x = buf(sr, .8), f = r.r(170, 260); thump(x, sr, 0, 160, 70, .02, .05, .6); for (let i = 0; i < 7; i++) { const t = i ? r() ** 1.5 * .28 : 0, g = i ? r.r(.3, .8) : 1; burst(x, sr, r, t, .0004, r.r(.004, .014), g * .9, 'bp', r.r(1200, 3400), .8); for (let k = 0; k < 5; k++) mode(x, sr, t, f * r.r(1, 7), r.r(.012, .035), .3 * g, r() * TAU); } ticks(x, sr, r, 18, .12, .7, 500, 1900, .012, .3); return [fades(sat(x, 1.5), sr, 0, .08)]; } },
  hormigon: { v: 3, db: .32, f: (sr, r) => { const x = buf(sr, 1.2); thump(x, sr, 0, 150, 58, .025, .07, .6); burst(x, sr, r, 0, .0008, .07, 2.2, 'lp', 1400); burst(x, sr, r, 0, .0004, .02, 1.6, 'bp', 2700, .7); for (let i = 0; i < 26; i++) burst(x, sr, r, .06 + r() ** 1.6 * .9, .0006, r.r(.004, .015), r.r(.2, .8), 'bp', r.r(700, 2600), 1.2); return [fades(sat(x, 1.6), sr, 0, .1)]; } },
  farola: { v: 2, db: .24, f: (sr, r) => { const x = buf(sr, 2.2), f = r.r(150, 185); burst(x, sr, r, 0, .0004, .012, .8, 'bp', 2200, .7); thump(x, sr, 0, 120, 55, .02, .06, .6); for (const k of [1, 2.76, 5.4, 8.93, 13.34, 18.6]) for (const d of [1, 1.006]) mode(x, sr, 0, f * k * d, 1.0 / (1 + k * .25), .26 / (1 + k * .12), r() * TAU); return [fades(sat(x, 1.3), sr, 0, .2)]; } },
  plastico: { v: 3, db: .20, f: (sr, r) => { const x = buf(sr, .5), f = r.r(240, 420); for (const t of [0, r.r(.09, .14), r.r(.2, .28)]) { const g = 1 - t * 2.6; for (const k of [1, 1.7, 2.6, 3.9]) mode(x, sr, t, f * k * r.r(.95, 1.05), .026, .4 * g / k); burst(x, sr, r, t, .0005, .009, .5 * g, 'bp', 1700, .9); } return [fades(x, sr, 0, .05)]; } },
  lona: { v: 2, db: .18, f: (sr, r) => { const x = noise(sr, .6, r); sweep(x, sr, 'bp', (t) => 700 + 900 * Math.exp(-t * 7), .7); mul(x, sr, (t) => Math.exp(-t / .13) * (.35 + .65 * Math.abs(Math.sin(t * 58 * (1 - t * .5))))); burst(x, sr, r, 0, .001, .012, .6, 'bp', 1400, .8); mode(x, sr, 0, 420, .03, .4); return [fades(x, sr, 0, .05)]; } },
  palmera: { v: 2, db: .25, f: (sr, r) => { const x = buf(sr, 1.5); thump(x, sr, 0, 120, 60, .02, .08, .8); for (let i = 0; i < 6; i++) burst(x, sr, r, r() * .3, .0006, .014, .6, 'bp', r.r(700, 2200), 1); const h = noise(sr, 1.5, r); filt(h, sr, 'bp', 4300, .6); mul(h, sr, (t) => Math.min(1, t * 9) * Math.exp(-t / .35) * (.4 + .6 * Math.abs(Math.sin(t * 34)))); mix(x, h, .6); return [fades(x, sr, 0, .1)]; } },
  arena: { v: 2, db: .16, f: (sr, r) => { const x = noise(sr, .6, r); filt(x, sr, 'bp', 1500, .5); mul(x, sr, (t) => Math.min(1, t * 150) * Math.exp(-t / .1)); thump(x, sr, 0, 95, 50, .03, .06, .5); return [x]; } },
  suspension: { v: 2, db: .24, f: (sr, r) => { const x = buf(sr, .7); thump(x, sr, 0, 120, 62, .03, .06, .6); burst(x, sr, r, 0, .002, .04, 1.2, 'lp', 700); for (const t of [.02, .11, .19]) for (let k = 0; k < 4; k++) mode(x, sr, t, r.r(260, 1300), .03, .16 * (1 - t * 3)); return [fades(sat(x, 1.4), sr, 0, .05)]; } },
  pieza: { v: 3, db: .22, f: (sr, r) => { const x = buf(sr, 1.5); let t = 0, g = 1; for (let i = 0; i < 7; i++) { const f = r.r(230, 420); for (let k = 0; k < 7; k++) mode(x, sr, t, f * (1 + k * .8 + r() * .4), .05, .2 * g, r() * TAU); burst(x, sr, r, t, .0005, .012, .5 * g, 'bp', r.r(1300, 3300), .9); t += r.r(.08, .26) * (1 - i * .08); g *= .72; } return [fades(x, sr, 0, .1)]; } },
  // ------------------------------------------------------------ zombis
  atropello: { v: 5, db: .30, f: (sr, r, k) => [wet(sr, r, k)] },
  comico: { v: 4, db: .20, f: (sr, r, k) => { // pato de goma, muelle, bocinilla y trombon triste
    const x = buf(sr, .9); if (k === 0) for (const [t0, d, f] of [[0, .13, 900], [.17, .2, 720]]) { let p = 0; for (let i = 0; i < d * sr; i++) { const u = i / sr / d; p += f * (1 + .5 * Math.sin(Math.PI * u)) / sr; x[(t0 * sr | 0) + i] += (Math.tanh(Math.sin(TAU * p) * 3) * .5 + (r() - .5) * .25) * Math.sin(Math.PI * u) ** .5; } }
    else if (k === 1) { let p = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; p += 190 * (1 + .55 * Math.exp(-t * 3) * Math.sin(TAU * (13 + 9 * t) * t)) / sr; x[i] = (Math.sin(TAU * p) + .5 * Math.sin(TAU * p * 2.7)) * Math.exp(-t * 4.2); } }
    else if (k === 2) { brass(x, sr, 0, .09, 466, .5, { bright: .85, atk: .006, rel: .02 }); brass(x, sr, .15, .24, 466, .5, { bright: .85, atk: .006, rel: .03 }); }
    else { let p = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; p += 330 * 2 ** (-t * 1.1) * (1 + .02 * Math.sin(TAU * 7 * t)) / sr; x[i] = Math.tanh(2 * Math.sin(TAU * p) + Math.sin(TAU * 2 * p)) * Math.min(1, t * 30) * Math.exp(-Math.max(0, t - .5) * 9); } sweep(x, sr, 'lp', (t) => 700 + 1500 * Math.abs(Math.sin(t * 9)), 2); }
    return [fades(x, sr, .002, .05)]; } },
  gemido: { v: 6, db: .15, f: (sr, r, k) => [throat(sr, r, r.r(1.0, 1.9), r.r(68, 118), { from: k & 1 ? [300, 700, 2200] : [560, 1000, 2350], to: k & 1 ? [650, 1100, 2450] : [340, 820, 2250], bend: r.r(-.45, .25), breath: r.r(.15, .45) })] },
  grito: { v: 4, db: .19, f: (sr, r) => [throat(sr, r, r.r(.45, .8), r.r(190, 320), { from: [700, 1250, 2600], to: [430, 900, 2400], bend: r.r(-1.1, -.4), breath: .5, fry: .55, env: (t) => Math.min(1, t * 60) * Math.exp(-t * 2.6) })] },
  // ------------------------------------------------------------ explosion y agua
  explosion: { v: 3, db: .42, f: (sr, r) => {
    const mk = (s) => { const q = rng(s), x = buf(sr, 4.2); thump(x, sr, 0, 140, 38, .12, .34, .5); const n = noise(sr, 4.2, q); sweep(n, sr, 'lp', (t) => 160 + 8500 * Math.exp(-t * 5.5) + 1100 * Math.exp(-t * 1.3), .6); filt(n, sr, 'pk', 170, .8, 6); mul(n, sr, (t) => Math.min(1, t * 1500) * (Math.exp(-t * 5) + .5 * Math.exp(-t * 1.2)) * (1 + .3 * Math.sin(t * 23) * Math.exp(-t))); mix(x, n, 2.6); burst(x, sr, q, 0, .0003, .02, 1.6, 'hp', 1200);
      ticks(x, sr, q, 46, .5, 3.4, 700, 4300, .015, .22, 1.3); const e = Float32Array.from(x); filt(e, sr, 'lp', 600); mix(x, e, .30, .41 * sr | 0); mix(x, e, .18, .83 * sr | 0); return fades(sat(x, 2.1), sr, 0, .5); };
    const a = r() * 1e6 | 0, L = mk(a), R = mk(a + 1), M = mk(a + 2); for (let i = 0; i < L.length; i++) { L[i] = L[i] * .45 + M[i] * .7; R[i] = R[i] * .45 + M[i] * .7; } return st(L, R); } },
  petardazo: { v: 3, db: .22, f: (sr, r) => { const x = buf(sr, .35); burst(x, sr, r, 0, .0004, .02, 3, 'bp', 800, .5); thump(x, sr, 0, 230, 95, .012, .02, .5); burst(x, sr, r, .004, .001, .05, 1, 'lp', 1800); return [fades(sat(x, 2.4), sr, 0, .05)]; } },
  splash: { v: 4, db: .26, f: (sr, r) => { const x = noise(sr, 1.5, r); sweep(x, sr, 'bp', (t) => 450 + 1900 * Math.exp(-t * 3.2), .7); mul(x, sr, (t) => Math.min(1, t * 70) * (Math.exp(-t * 6) + .3 * Math.exp(-t * 2.4))); thump(x, sr, 0, 130, 60, .04, .08, .35); for (let i = 0; i < 46; i++) { const at = (.08 + r() ** 1.4 * 1.1) * sr | 0, f = r.r(500, 2100), d = r.r(.012, .04) * sr | 0; let p = 0; for (let j = 0; j < d && at + j < x.length; j++) { p += f * (1 + .7 * j / d) / sr; x[at + j] += Math.sin(TAU * p) * .07 * Math.exp(-3 * j / d); } } return [fades(x, sr, 0, .2)]; } },
  gaviota: { v: 5, db: .10, aire: 'mar', f: (sr, r) => { const n = 2 + (r() * 5 | 0), x = buf(sr, n * .42 + .5); let t0 = .02; const b = r.r(.85, 1.2); for (let i = 0; i < n; i++) { const d = r.r(.2, .38) * (i ? 1 : 1.35), g = r.r(.6, 1) * (1 - i * .08); let p = 0; for (let j = 0; j < d * sr; j++) { const u = j / sr / d, f = b * (1050 + 1150 * Math.sin(Math.PI * Math.min(1, u * 1.25)) ** .7 - 420 * u); p += f / sr; const s = Math.sin(TAU * p) + .7 * Math.sin(TAU * 2 * p) + .45 * Math.sin(TAU * 3 * p) + .2 * Math.sin(TAU * 4 * p); x[(t0 * sr | 0) + j] += s * g * .35 * Math.sin(Math.PI * u) ** .6 * (.8 + .2 * Math.sin(TAU * 74 * j / sr)); } t0 += d + r.r(.03, .1); } return stereo(x, sr, { t60: 1.6, size: 2.2, damp: .5, tail: .8 }, .5, .7); } },
  // ------------------------------------------------------------ sierra
  m_mirlo: { v: 6, db: .075, aire: 'sierra', f: (sr, r) => { // frase aflautada y sin prisa, rematada con un gorjeo agudo y flojo
    const x = buf(sr, 2.7), b = r.r(1750, 2150), G = [0, 2, 4, 5, 7, 9, -3]; let t = .02, f = b; for (let i = 0, n = 4 + (r() * 4 | 0); i < n; i++) { const d = r.r(.10, .27), a = b * 2 ** (G[r() * G.length | 0] / 12); silbo(x, sr, t, d, r() < .4 ? f : a * r.r(.94, 1.06), a, r.r(.6, 1), { vib: r() < .25 ? .035 : 0 }); f = a; t += d + r.r(.015, .10); }
    for (let i = 0, n = 5 + (r() * 6 | 0); i < n; i++) { const d = r.r(.02, .055), a = r.r(3300, 5600); silbo(x, sr, t, d, a, a * r.r(.75, 1.3), r.r(.10, .26)); t += d + r.r(.008, .03); } return stereo(x, sr, { t60: 1.1, size: 2.2, damp: .5, tail: .5 }, .7, .45); } },
  m_gralla: { v: 4, db: .07, aire: 'sierra', f: (sr, r) => { // chova: chillido metalico que cae, con eco de pared
    const n = 1 + (r() * 3 | 0), x = buf(sr, n * .42 + .5); let t = .02; for (let i = 0; i < n; i++) { const d = r.r(.20, .32), f = r.r(2350, 2800), y = buf(sr, d + .02); silbo(y, sr, 0, d, f, f * r.r(.48, .60), 1, { h2: .55, vib: .05, hz: r.r(70, 95), curva: .45 }); const z = noise(sr, d, r); filt(z, sr, 'bp', 3100, 1.6); mul(z, sr, (u) => .28 * Math.sin(Math.PI * Math.min(1, u / d))); mix(y, z); mix(x, sat(y, 1.7), r.r(.7, 1), t * sr | 0); t += d + r.r(.06, .16); }
    const e = Float32Array.from(x); filt(e, sr, 'lp', 2400); mix(x, e, .28, .33 * sr | 0); return stereo(x, sr, { t60: 1.8, size: 2.4, damp: .5, tail: .9 }, .5, .7); } },
  m_rapaz: { v: 2, db: .055, aire: 'sierra', f: (sr, r) => { const x = buf(sr, 1.9); let t = .03; for (let i = 0; i < 1 + (r() * 2 | 0); i++) { const d = r.r(.65, .9), f = r.r(2500, 2800); silbo(x, sr, t, d * .22, f * .82, f, .8, { h2: .3 }); silbo(x, sr, t + d * .16, d * .84, f, f * .57, 1, { h2: .34, vib: .012, hz: 60, curva: .5 }); t += d + .15; } return stereo(x, sr, { t60: 2.2, size: 2.5, damp: .55, tail: 1.1 }, .4, .8); } },
  m_campana: { v: 3, db: .15, aire: 'sierra', f: (sr, r, k) => { // bronce grave: zumbido, prima, tercera menor, quinta y nominal, cada parcial con su batido
    const x = buf(sr, 5.2), f = [196, 246.9, 293.7][k]; for (const [m, a, d] of [[.5, .55, 2.6], [1, .8, 1.9], [1.19, .7, 1.5], [1.5, .3, 1.0], [2, 1, 1.05], [2.51, .28, .5], [2.66, .24, .45], [3.01, .34, .42], [4.17, .24, .25], [5.43, .15, .15], [6.8, .09, .10]]) { mode(x, sr, 0, f * m, d, a * .3, r() * TAU); mode(x, sr, .002, f * m * (1 + r.r(.0012, .0030)), d * .9, a * .16, r() * TAU); }
    burst(x, sr, r, 0, .0006, .012, .35, 'bp', 1500, .8); filt(x, sr, 'lp', 5200); return stereo(fades(x, sr, .001, .9), sr, { t60: 2.4, size: 2.2, damp: .55, tail: .01 }, .75, .35); } },
  // ------------------------------------------------------------ coche
  cambio: { v: 3, db: .10, f: (sr, r) => { const x = buf(sr, .25); for (const t of [0, .035]) { for (let k = 0; k < 5; k++) mode(x, sr, t, r.r(300, 1900), .012, .3, r() * TAU); burst(x, sr, r, t, .0005, .006, .5, 'bp', 1500, .8); } thump(x, sr, 0, 110, 65, .02, .03, .4); return [x]; } },
  reparar: { v: 2, db: .20, f: (sr, r) => { const x = buf(sr, 1.3); for (let t = .02; t < .62; t += .036) { burst(x, sr, r, t, .0006, .008, .7, 'bp', 2300 + 500 * t, 1); mode(x, sr, t, 1450, .012, .3); } burst(x, sr, r, 0, .05, .3, .25, 'bp', 3600, .6); for (const f of [640, 1530, 2710, 3900]) mode(x, sr, .82, f, .12, .3); burst(x, sr, r, .82, .0005, .012, .8, 'bp', 1900, .8); return [fades(x, sr, 0, .05)]; } },
  // ------------------------------------------------------------ interfaz y avisos
  ui_foco: { db: .05, f: (sr, r) => { const x = buf(sr, .12); pluck(x, sr, r, 0, .06, midi(64), { mute: .8, bright: .5 }); burst(x, sr, r, 0, .0004, .003, .2, 'bp', 3000, 1); return [fades(x, sr, 0, .02)]; } },
  ui_ok: { db: .13, f: (sr, r) => { const x = buf(sr, .5); for (const n of [40, 47, 52]) pluck(x, sr, r, 0, .16, midi(n), { mute: .35, bright: .8 }); amp(x, sr, { gain: 18 }); mix(x, kit(sr).kick, .3); return [fades(x, sr, 0, .05)]; } },
  ui_atras: { db: .10, f: (sr, r) => { const x = buf(sr, .35); pluck(x, sr, r, 0, .06, midi(47), { mute: .5, bright: .7 }); pluck(x, sr, r, .07, .12, midi(40), { mute: .5, bright: .7 }); amp(x, sr, { gain: 12 }); return [fades(x, sr, 0, .05)]; } },
  cuenta: { db: .24, f: (sr, r) => { const x = buf(sr, .8); mix(x, kit(sr).tom2, .9); mix(x, kit(sr).kick, .7); const c = chord(sr, r, .5, 40); mix(x, c, .5); bell(x, sr, 0, 659, .7, { tau: .2 }); return stereo(x, sr, { t60: 1, tail: .5 }, .9, .35); } },
  ya: { db: .34, f: (sr, r) => { const x = chord(sr, r, 1.6, 40, { slide: -2 }); mix(x, kit(sr).kick, .9); mix(x, kit(sr).snare, .6); mix(x, kit(sr).crash, .5); bell(x, sr, 0, 1319, .8, { tau: .35 }); return stereo(sat(x, 1.3), sr, { t60: 1.4, tail: .8 }, .9, .35); } },
  control: { db: .13, f: (sr) => { const x = buf(sr, 1); bell(x, sr, 0, midi(76), .8, { tau: .22 }); bell(x, sr, .08, midi(83), 1, { tau: .35 }); return stereo(x, sr, { t60: .9, tail: .4 }, .9, .3); } },
  vuelta: { db: .18, f: (sr, r) => { const x = buf(sr, 1.6); [76, 80, 83, 88].forEach((n, i) => { bell(x, sr, i * .09, midi(n), 1, { tau: .4 }); pluck(x, sr, r, i * .09, .5, midi(n - 12), { bright: .7 }); }); return stereo(x, sr, { t60: 1.2, tail: .6 }, .9, .35); } },
  bono: { db: .15, f: (sr) => { const x = buf(sr, .9); [71, 76, 80, 83, 88].forEach((n, i) => bell(x, sr, i * .05, midi(n), .8, { tau: .22 })); return stereo(x, sr, { t60: .8, tail: .4 }, .9, .3); } },
  fin_poder: { db: .10, f: (sr) => { const x = buf(sr, .9); [83, 78, 73, 66].forEach((n, i) => bell(x, sr, i * .07, midi(n), .8 - i * .1, { tau: .16 })); return stereo(x, sr, { t60: .7, tail: .3 }, .9, .25); } }, // el bono, cuesta abajo
  combo: { db: .17, f: (sr, r) => { const x = buf(sr, 1.2); [64, 71, 76, 80, 83, 88].forEach((n, i) => bell(x, sr, i * .045, midi(n), .7 + i * .08, { tau: .26 })); for (let i = 0; i < 9; i++) burst(x, sr, r, .27 + i * .035, .0005, .009, .3, 'bp', r.r(4200, 7600), 3); return stereo(x, sr, { t60: .9, tail: .4 }, .9, .3); } }, // arpegio y monedas
  castigo: { db: .17, f: (sr, r) => { const x = buf(sr, 1); [[56, 0], [53, .16], [50, .32]].forEach(([n, t]) => brass(x, sr, t, t > .3 ? .42 : .12, midi(n), .5, { bright: .75, vib: t > .3 ? .12 : 0, atk: .02 })); return stereo(x, sr, { t60: .8, tail: .3 }, .9, .3); } },
  caja: { v: 3, db: .10, f: (sr, r, k) => { const x = buf(sr, .5); for (const [t, f] of [[0, 2093], [.055, 2794]]) { mode(x, sr, t, f * (1 + k * .06), .07, .4); mode(x, sr, t, f * 2.41, .04, .2); } burst(x, sr, r, 0, .0004, .005, .3, 'hp', 4500); return [fades(x, sr, 0, .05)]; } },
  tiempo: { db: .15, f: (sr) => { const x = buf(sr, .22); mode(x, sr, 0, 988, .03, .8); mode(x, sr, 0, 1976, .015, .4); mode(x, sr, .1, 988, .025, .5); return [x]; } },
  golpazo: { db: .30, f: (sr, r) => { const x = chord(sr, r, 1.1, 40, { notes: [0, 7, 12, 13] }); mix(x, kit(sr).tom3, .9); mix(x, kit(sr).snare, .5); mix(x, kit(sr).crash, .35); return stereo(sat(x, 1.3), sr, { t60: 1.3, tail: .7 }, .9, .4); } },
  grande: { db: .28, f: (sr, r) => { const x = buf(sr, 2.2); [[0, 45], [.18, 48], [.36, 52]].forEach(([t, n], i) => { const c = chord(sr, r, i < 2 ? .2 : 1.6, n - 5); mix(x, c, 1, t * sr | 0); mix(x, kit(sr).snare, .5, t * sr | 0); }); mix(x, kit(sr).crash, .5, .36 * sr | 0); return stereo(x, sr, { t60: 1.4, tail: .6 }, .9, .35); } },
  malo: { db: .24, f: (sr, r) => { const x = buf(sr, 2); mix(x, chord(sr, r, .35, 41)); mix(x, chord(sr, r, 1.4, 34, { slide: 1 }), 1, .3 * sr | 0); mix(x, kit(sr).tom3, 1, 0); mix(x, kit(sr).tom3, 1, .3 * sr | 0); return stereo(x, sr, { t60: 1.5, tail: .6 }, .9, .4); } },
  onda: { db: .34, f: (sr, r) => { const x = noise(sr, 1.3, r); sweep(x, sr, 'bp', (t) => 200 + 3000 * Math.exp(-t * 5), .8); mul(x, sr, (t) => Math.min(1, t * 60) * Math.exp(-t * 4)); mul(x, sr, () => 2.2); thump(x, sr, 0, 190, 48, .1, .2, .6); return stereo(sat(x, 1.6), sr, { t60: 1.2, tail: .4 }, .9, .3); } },
  // ------------------------------------------------------------ bucles
  b_chirrido: { v: 2, db: .16, loop: 1, f: (sr, r, k) => { // goma: tres osciladores de adherencia-deslizamiento con altura errante
    const x = buf(sr, 3), n = x.length, nz = noise(sr, 3, r); for (const [f, a] of k ? [[640, 1], [913, .7], [1290, .5]] : [[810, 1], [1170, .75], [1530, .45]]) { const cyc = Math.round(f * 3), ph = [1, 2, 3, 5, 7, 11].map((m) => [m, r() * TAU, r.r(4, 14) / m]); let nf = 0; for (let i = 0; i < n; i++) { const u = i / n; let w = 0; for (const [m, p, g] of ph) w += g * Math.sin(TAU * m * u + p); nf += (nz[i] - nf) * .02; const q = (cyc * u + w * .5 + nf * .55) % 1; x[i] += (Math.sin(TAU * q) + .45 * Math.sin(2 * TAU * q) + .25 * Math.sin(3 * TAU * q)) * a * .3; } }
    lfo(x, sr, r, 9, .45, 1); const b = loopNoise(sr, r, 3, [['bp', 1500, .7]]); mix(x, b, .35); filt(x, sr, 'pk', 2300, 1, 4, true); return [sat(x, 1.4)]; } },
  b_asfalto: { db: .12, loop: 1, f: (sr, r) => { const x = loopNoise(sr, r, 3, [['bp', 420, .45], ['pk', 850, 1, 5], ['lp', 2600]]); mix(x, loopNoise(sr, r, 3, [['bp', 95, .8]]), 1.2); return [lfo(x, sr, r, 12, .8, 1)]; } },
  b_grava: { db: .14, loop: 1, f: (sr, r) => { const x = loopNoise(sr, r, 3, [['bp', 900, .5]]); lfo(x, sr, r, 40, .3, .7); for (let i = 0; i < 620; i++) burst(x, sr, r, r() * 3, .0004, r.r(.002, .007), r.r(.1, .7) ** 2 * 1.6, 'bp', r.r(900, 4200), 1.4, true); return [sat(x, 1.3)]; } },
  b_arena: { db: .13, loop: 1, f: (sr, r) => { const x = loopNoise(sr, r, 3, [['hp', 500], ['bp', 2200, .4]]); lfo(x, sr, r, 30, .5, 1); mix(x, loopNoise(sr, r, 3, [['bp', 160, .8]]), .9); return [x]; } },
  b_agua: { db: .15, loop: 1, f: (sr, r) => { const x = loopNoise(sr, r, 3, [['bp', 1100, .4]]); lfo(x, sr, r, 34, .25, 1); for (let i = 0; i < 90; i++) { const f = r.r(350, 1500); mode(x, sr, r() * 3, f, .012, .25, 0, true); } return [x]; } },
  b_viento: { db: .14, loop: 1, f: (sr, r) => { const mk = () => lfo(loopNoise(sr, r, 5, [['bp', 380, .5], ['hp', 80], ['pk', 1150, 1.6, 5], ['lp', 3200]]), sr, r, 7, .5, 1); return st(mk(), mk()); } },
  b_raspar: { db: .18, loop: 1, f: (sr, r) => { const e = loopNoise(sr, r, 2.5, [['hp', 300]]); lfo(e, sr, r, 60, .1, 1); const x = buf(sr, 2.5); for (let i = 0; i < 13; i++) { const f = 380 * (1 + i * .55 + r() * .5), m = Float32Array.from(e); filt(m, sr, 'bp', f, 22, 0, true); mix(x, m, 3.5 * r.r(.4, 1)); } mix(x, e, .18); return [sat(x, 1.8)]; } },
  b_mar: { db: .13, loop: 1, aire: 'mar', f: (sr, r) => { // oleaje: cada ola crece, rompe y se retira siseando
    const T = 18, mk = (q) => { const lo = loopNoise(sr, q, T, [['lp', 420]]), mid = loopNoise(sr, q, T, [['bp', 1100, .4]]), hi = loopNoise(sr, q, T, [['bp', 4200, .5]]), x = buf(sr, T), n = x.length; const W = [[1.5, 1], [6.2, .7], [10.4, .95], [14.8, .6]].map(([t, a]) => [t + q.r(-.25, .25), a]);
      for (let i = 0; i < n; i++) { const t = i / sr; let a = .16, b = .07, c = .05; for (const [w, g] of W) { let u = t - w; if (u < -2.5) u += T; if (u > T - 2.5) u -= T; const rise = u < 0 ? Math.exp(u * 1.5) : Math.exp(-u * .8), cr = u < 0 ? Math.exp(u * 6) : Math.exp(-u * 1.1), hs = u < 0 ? 0 : u * Math.exp(-u * .75) * .9; a += rise * g * .8; b += cr * g * .7; c += hs * g * .5; } x[i] = lo[i] * a * 2.2 + mid[i] * b + hi[i] * c; } return x; };
    const s = r() * 1e6 | 0; return st(mk(rng(s)), mk(rng(s + 9))); } },
  b_fuego: { db: .10, loop: 1, f: (sr, r) => { const x = loopNoise(sr, r, 3, [['bp', 240, .5]]); lfo(x, sr, r, 26, .3, 1); for (let i = 0; i < 85; i++) burst(x, sr, r, r() * 3, .0003, r.r(.001, .006), r.r(.1, 1) ** 2, 'bp', r.r(1200, 5200), 1, true); return [x]; } },
  b_nitro: { db: .20, loop: 1, f: (sr, r) => { const x = loopNoise(sr, r, 2, [['bp', 620, .45], ['pk', 210, 1.2, 7]]); mix(x, loopNoise(sr, r, 2, [['bp', 3600, .5]]), .3); lfo(x, sr, r, 50, .75, 1); return [sat(x, 1.8)]; } },
  b_pinar: { db: .09, loop: 1, aire: 'sierra', f: (sr, r) => { const mk = () => { const x = lfo(loopNoise(sr, r, 7, [['bp', 2300, .45], ['hp', 500], ['lp', 6200]]), sr, r, 6, .25, 1); mix(x, lfo(loopNoise(sr, r, 7, [['bp', 5200, .8]]), sr, r, 11, .1, .7), .35); return x; }; return st(mk(), mk()); } },
  b_cable: { db: .10, loop: 1, aire: 'sierra', f: (sr, r) => { // sala de maquinas: red de 50 Hz, reductora y rodillos del cable
    const x = buf(sr, 4), n = x.length; for (const [f, a] of [[50, .5], [100, 1], [150, .35], [200, .5], [300, .3], [418, .22], [627, .10], [836, .08]]) { const c = Math.round(f * 4), p = r() * TAU; for (let i = 0; i < n; i++) { const u = i / n; x[i] += Math.sin(TAU * c * u + p + .5 * Math.sin(TAU * 3 * u)) * a * .22 * (1 + .18 * Math.sin(TAU * 26 * u)); } }
    for (let i = 0; i < 34; i++) { const t = (i / 34) * 4 + r.r(0, .012); burst(x, sr, r, t, .001, .012, r.r(.12, .30), 'bp', r.r(700, 1500), 1.4, true); mode(x, sr, t, r.r(480, 620), .03, .05, 0, true); } mix(x, loopNoise(sr, r, 4, [['bp', 520, .5]]), .18); return [x]; } },
  b_tunel: { db: .10, loop: 1, f: (sr, r) => { const mk = () => lfo(loopNoise(sr, r, 5, [['lp', 170], ['pk', 62, 2.5, 9]]), sr, r, 5, .6, 1); return st(mk(), mk()); } },
};
for (const id in HORNS) SFX['bocina_' + id] = { db: id === 'heladero' ? .15 : .24, f: HORNS[id] };

let seedOf = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h >>> 0; };
/** Lista [nombre, variante] de todo lo que hay que renderizar. */
export const sfxJobs = () => Object.entries(SFX).flatMap(([n, d]) => Array.from({ length: d.v ?? 1 }, (_, i) => [n, i]));
export function renderSfx(name, variant, sr) {
  const d = SFX[name], r = rng(seedOf(name) + variant * 101), chs = d.f(sr, r, variant); return level(chs, sr, d.db);
}
/** Respuesta a impulso: 'tunel' (larga y densa) o 'calle' (cola corta con ecos de fachada y colina). */
export function impulse(kind, sr) {
  const r = rng(kind === 'tunel' ? 5 : 6), d = buf(sr, .02); burst(d, sr, r, 0, .0002, .002, 1); d[0] = 1;
  const o = room(d, sr, kind === 'tunel' ? { t60: 2.1, size: 1.15, damp: .28, pre: .012, tail: 2.2 } : { t60: .9, size: 2.4, damp: .55, pre: .045, tail: 1.1 });
  if (kind !== 'tunel') for (const x of o) for (const [t, g] of [[.17, .5], [.29, .35], [.46, .2]]) { const e = noise(sr, .03, r); filt(e, sr, 'lp', 1800); mul(e, sr, (u) => Math.exp(-u * 160)); mix(x, e, g * r.r(.05, .1), t * sr | 0); }
  let s = 0; for (const v of o[0]) s += v * v; const g = 1 / Math.sqrt(s); for (const x of o) for (let i = 0; i < x.length; i++) x[i] *= g; return o;
}
