// Musica generada: surf-metal en Mi frigio dominante para la carrera y surf tranquilo para el menu.
// Cada seccion sale en pistas separadas (bateria, bajo, ritmo, solista) para mezclarlas segun la intensidad.
// Riffs y progresiones propios; las melodias se componen con motivos y desarrollo a partir de la semilla.
import { rng, buf, midi, mix, level, sat, filt, room } from './dsp.js';
import { pluck, amp, spring, pingpong, drums, bassLine, bell } from './instruments.js';

export const BPM = { race: 168, menu: 104 };
const FRIGIO = [0, 1, 4, 5, 7, 8, 10], MENOR = [0, 2, 3, 5, 7, 8, 10], MAYOR = [0, 2, 4, 5, 7, 9, 11];
const deg = (sc, d) => sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const TAIL = 1.6; // cola que se solapa con la seccion siguiente

// Riffs de 2 compases, 32 semicorcheas: numero = semitonos sobre la tonica con acento, 'o' = tonica con palm mute, '.' = silencio, '-' = sigue sonando
const RIFFS = [
  'o . o o 1 - o o 4 - o o 5 4 1 - o . o o 1 - o o 8 - 7 - 5 4 1 -',
  'o o o 5 - o o 4 - o o 1 - - 4 1 o o o 5 - o o 8 - 7 5 - 4 - 1 -',
  '0 - - o o o 1 - - o o o 4 - 5 - 0 - - o o o 7 - - 8 7 5 4 5 4 1',
  'o o 12 - o o 11 - o o 8 - o 7 - 5 o o 12 - o o 11 - 8 - 7 - 5 4 1 -',
  'o . . o o . 4 5 - . o o 1 - 0 - o . . o o . 7 8 - . 7 - 5 - 4 1',
].map((s) => s.split(' '));
const CHORUS = [[0, 8, 3, 10], [0, 5, 8, 7], [0, 3, 10, 8], [8, 10, 0, 0]]; // semitonos por par de compases, modo menor
const RACE_FORM = ['intro', 'riff', 'verso', 'riff', 'coro', 'verso', 'puente', 'solo', 'coro', 'riff', 'galope', 'coro'];

/** Que toca en el puesto i. La forma se repite cambiando semilla y subiendo de tono en cada vuelta. */
export function sectionSpec(mode, i, intensity = .6) {
  if (mode === 'menu') return { mode, type: ['calma', 'a', 'b', 'a2', 'c', 'b'][i % 6], seed: 900 + i, key: [40, 40, 40, 42][Math.floor(i / 6) % 4], bars: 8, i };
  const F = RACE_FORM.length, cyc = Math.floor(i / F); let type = RACE_FORM[i % F]; if (i % F === 0 && cyc) type = 'riff'; if (intensity > .8 && type === 'puente') type = 'galope'; if (intensity < .3 && type === 'solo') type = 'puente';
  return { mode, type, seed: 100 + i * 7, riff: cyc + (type === 'riff' ? [0, 0, 1, 1][(i % F) % 4] : 0), key: 40 + [0, 2, -2, 3][cyc % 4], prog: (cyc + (i % F > 8 ? 1 : 0)) % 4, bars: type === 'intro' ? 4 : 8, i };
}

/** Melodia de n compases: motivo A, A con otro final, B invertido, A que resuelve. Devuelve [paso16, dur16, grado]. */
function melody(r, bars, rhythm, center, chordDeg, final = 0) {
  const cell = () => { const o = []; let t = 0; for (const d of r.pick(rhythm)) { o.push([t, d, r.pick([-2, -1, -1, 0, 1, 1, 2, 3])]); t += d; } return o; }, A = cell(), B = cell(), out = [];
  for (let b = 0; b < bars; b++) {
    const phrase = b % 8, m = [A, A, B, A, A, B, B, A][phrase], base = b * 16, inv = phrase === 5 ? -1 : 1; let d = center + chordDeg(b) + (phrase >= 4 && phrase < 7 ? 2 : 0);
    m.forEach(([t, l, s], k) => { d += s * inv; d = Math.max(center - 4, Math.min(center + 8, d)); if (k === m.length - 1) { const goal = center + chordDeg(b) + (phrase === 7 ? final : r.pick([0, 2, 4])); d = goal; } out.push([base + t, l, d]); });
  } return out;
}

const fill = (r, t0, s16, hits, big) => { const n = big ? 16 : 8, st = t0 + (16 - n) * s16, order = ['snare', 'snare', 'tom1', 'tom1', 'tom2', 'tom2', 'tom3', 'tom3']; for (let k = 0; k < n; k++) { const p = order[(k / n * 8) | 0]; if (big || k % 2 === 0 || r() < .6) hits.push([st + k * s16, p, r.r(.7, 1)]); if (k % 4 === 0) hits.push([st + k * s16, 'kick', .8]); } };

function race(spec, sr) {
  const { type, bars, key } = spec, r = rng(spec.seed), s16 = 60 / BPM.race / 4, bar = s16 * 16, len = bar * bars, sec = len + TAIL, H = [], hum = () => r.r(-.0025, .0025);
  const at = (b, k) => b * bar + k * s16, half = type === 'puente', heavy = type === 'coro' || type === 'galope' || type === 'solo';
  // ---------------------------------------------------- bateria
  for (let b = 0; b < bars; b++) {
    const last = b === bars - 1, fillBar = last || (b === 3 && bars === 8 && r() < .6);
    if (b === 0 || (heavy && b === 4)) H.push([at(b, 0), 'crash', .75]);
    for (let k = 0; k < 16; k++) {
      const t = at(b, k) + hum(), h = r.r(.85, 1); if (fillBar && k >= (last ? 0 : 8) && (last ? k >= 8 || type === 'intro' : true)) continue;
      if (type === 'intro') { if (k % 4 === 0) H.push([t, 'tom3', .7 + b * .08]); if (b >= 2 && k % 2 === 0) H.push([t, k % 4 ? 'tom2' : 'snare', .4 + b * .12]); continue; }
      if (half) { if (k === 0 || k === 6 || (k === 10 && b & 1)) H.push([t, 'kick', h]); if (k === 8) H.push([t, 'snare', 1]); if (k % 4 === 0) H.push([t, 'ride', .55 * h]); if (r() < .12) H.push([t, 'ghost', .6]); }
      else if (type === 'verso' || type === 'riff') { // ritmo surf: caja en 2, 2y, 4
        if (k === 0 || k === 8 || k === 10 || (k === 14 && r() < .3)) H.push([t, 'kick', h]); if (k === 4 || k === 6 || k === 12) H.push([t, 'snare', k === 6 ? .72 : 1]);
        if (type === 'verso' ? k % 2 === 0 : k % 4 === 0) H.push([t, type === 'verso' ? 'ride' : k === 8 ? 'open' : 'hat', (k % 4 ? .4 : .62) * h]); if (r() < .06) H.push([t, 'ghost', .5]);
      } else { // doble bombo
        if (type === 'galope' ? k % 4 !== 1 : k % 2 === 0 || (b % 4 === 3 && k > 7)) H.push([t, 'kick', (k % 4 ? .72 : .95) * h]); if (k === 4 || k === 12) H.push([t, 'snare', 1]); if (k % 4 === 0) H.push([t, type === 'solo' ? 'ride' : 'crash', type === 'solo' ? .6 : .3]);
      }
    }
    if (last) fill(r, at(b, 0), s16, H, type === 'intro' || heavy); else if (fillBar) fill(r, at(b, 0), s16, H, false);
  }
  // ---------------------------------------------------- guitarra ritmica (dos tomas distintas, una por lado) y bajo
  const G = [], B = [], prog = CHORUS[spec.prog ?? 0], root = (b) => heavy && type !== 'galope' || half ? prog[(b >> 1) % 4] : type === 'verso' ? [0, 0, 5, 0, 1, 1, 0, 0][b % 8] : 0;
  const push = (k, d, n, mute, v = 1) => { G.push([k * s16, d * s16, n, mute, v]); };
  if (type === 'riff' || type === 'galope') {
    const R = RIFFS[(spec.riff ?? 0) % RIFFS.length]; for (let k = 0; k < bars * 16; k++) { const c = R[k % 32], up = type === 'galope' && k >= 64 ? 5 : 0; if (c === '.' || c === '-') continue; let d = 1; while (R[(k + d) % 32] === '-' && d < 8) d++; const o = c === 'o', n = (o ? 0 : +c) + up; push(k, d, n, o, k % 4 === 0 ? 1 : .85); B.push([k * s16, d * s16 * .95, n > 7 ? n - 12 : n, o ? .8 : 1]); }
  } else if (type === 'intro') { for (let b = 0; b < bars; b++) { push(b * 16, b === 3 ? 8 : 14, [0, 1, 0, 1][b], false); if (b === 3) push(b * 16 + 8, 8, 4, false); B.push([at(b, 0), bar * .9, [0, 1, 0, 1][b], 1]); } }
  else for (let b = 0; b < bars; b++) {
    const n = root(b);
    if (type === 'verso') { for (let k = 0; k < 16; k += 2) { push(b * 16 + k, k === 6 || k === 14 ? 2 : 1, n + (k === 14 && b % 4 === 3 ? 1 : 0), !(k === 6 || k === 14), .8); B.push([at(b, k), s16 * 1.9, n > 7 ? n - 12 : n + (k === 6 ? 7 : k === 12 ? 5 : 0), k % 4 ? .8 : 1]); } }
    else if (half) { push(b * 16, 14, n, false); for (const [k, d] of [[0, 6], [6, 4], [10, 6]]) B.push([at(b, k), s16 * d * .95, n > 7 ? n - 12 : n, 1]); }
    else { for (const [k, d] of b & 1 ? [[0, 3], [3, 3], [6, 4], [10, 2], [12, 2], [14, 2]] : [[0, 6], [6, 2], [8, 6], [14, 2]]) push(b * 16 + k, d, n, false, k ? .85 : 1); for (let k = 0; k < 16; k += 2) B.push([at(b, k), s16 * 1.9, n > 7 ? n - 12 : n, k % 4 ? .8 : 1]); }
  }
  const take = (seed, det) => { const q = rng(seed), x = buf(sr, sec); for (const [t, d, n, mute, v] of G) for (const [iv, g] of [[0, 1], [7, .8], [12, .55]]) pluck(x, sr, q, Math.max(0, t + q.r(-.003, .004) + iv * .0003), mute ? Math.min(d, s16 * .9) : d * .97, midi(key + n + iv) * det, { vel: v * g, mute: mute ? .62 : 0, bright: mute ? .62 : .75, t60: 4, pick: .11 }); return amp(x, sr, { gain: heavy ? 26 : 21, mid: 4.5 }); };
  const gl = take(spec.seed + 11, 1.0012), gr = take(spec.seed + 12, .9989), rl = buf(sr, sec), rr = buf(sr, sec); mix(rl, gl, 1); mix(rl, gr, .16); mix(rr, gr, 1); mix(rr, gl, .16);
  const bass = bassLine(B.map(([t, d, n, v]) => [Math.max(0, t + hum()), d, midi(key - 12 + n + (n < -5 ? 12 : 0)), v]), sr, sec, rng(spec.seed + 3), { grit: 2.4, bright: .6 });
  // ---------------------------------------------------- solista
  let lead; const x = buf(sr, sec), q = rng(spec.seed + 5), k2 = key + 24;
  if (type === 'verso') { // melodia surf en tremolo de semicorcheas con muelle
    for (const [t, d, g] of melody(r, bars, [[4, 4, 4, 4], [6, 2, 8], [4, 2, 2, 8], [3, 3, 2, 8]], 0, (b) => [0, 0, 3, 0, 1, 1, 0, 0][b % 8])) for (let k = 0; k < d; k++) pluck(x, sr, q, (t + k) * s16 + hum() * .6 + .003, s16 * 1.05, midi(k2 + deg(FRIGIO, g)), { vel: k ? .55 : .9, bright: .8, t60: 1.5, pick: .08 });
    sat(x, 1.8); filt(x, sr, 'pk', 2200, 1, 4); filt(x, sr, 'hp', 180); spring(x, sr, .55); lead = pingpong(x, sr, s16 * 3, .25, .22);
  } else if (type === 'coro' || type === 'solo') {
    const pc = (b) => { const s = prog[(b >> 1) % 4]; return Math.max(0, MENOR.indexOf(s)); };
    if (type === 'coro') for (const [t, d, g] of melody(r, bars, [[8, 4, 4], [6, 6, 4], [12, 4], [4, 4, 8]], 4, (b) => (pc(b) > 4 ? pc(b) - 7 : pc(b)))) pluck(x, sr, q, t * s16 + .003, d * s16 * .98, midi(k2 + deg(MENOR, g)), { vel: 1, bright: .7, t60: 6, vib: d > 5 ? .22 : .08, slide: q() < .3 ? q.pick([-2, 1]) : 0 });
    else { let g = 7; for (let b = 0; b < bars; b++) { const run = b % 4 === 3 ? 0 : b % 2, off = pc(b) > 4 ? pc(b) - 7 : pc(b); if (run) { const dir = q() < .5 ? 1 : -1; for (let k = 0; k < 16; k++) { g = Math.max(2, Math.min(15, g + (k % 4 === 3 ? -2 * dir : dir))); pluck(x, sr, q, at(b, k) + hum() * .5 + .003, s16 * 1.05, midi(k2 + deg(MENOR, g + off * 0)), { vel: k % 4 ? .75 : 1, bright: .7, t60: 3 }); } } else { let k = 0; for (const d of b % 4 === 3 ? [2, 2, 12] : [3, 3, 2, 4, 4]) { g = off + 7 + q.pick([0, 2, 4, 1, 7]); pluck(x, sr, q, at(b, k) + .003, d * s16 * .98, midi(k2 + deg(MENOR, g)), { vel: 1, bright: .75, t60: 6, vib: d > 3 ? .35 : 0, slide: -2 * (q() < .5) }); k += d; } } } }
    amp(x, sr, { gain: 20, tight: 180, mid: 6, dark: 4200 }); lead = pingpong(x, sr, s16 * 6, .35, .28);
  } else if (type === 'riff' || type === 'galope') { // dobla el riff una octava arriba en la segunda mitad
    for (const [t, d, n, mute, v] of G) if (!mute && t >= len / 2 - .01) pluck(x, sr, q, t + .004, d * .95, midi(key + 12 + n), { vel: v, bright: .75, t60: 4, vib: .06 }); amp(x, sr, { gain: 16, tight: 180, mid: 5 }); lead = pingpong(x, sr, s16 * 3, .2, .18);
  } else { for (const [t, d, g] of melody(r, bars, [[16], [8, 8], [12, 4]], 0, (b) => Math.max(0, MENOR.indexOf(prog[(b >> 1) % 4])) % 7)) if (type !== 'intro') pluck(x, sr, q, t * s16, d * s16, midi(k2 + deg(MENOR, g)), { vel: .9, bright: .85, t60: 5, slide: -1 }); sat(x, 1.4); spring(x, sr, .7); lead = pingpong(x, sr, s16 * 6, .4, .35); }
  return { len, sec, stems: { drums: drums(H, sr, sec, { roomMix: half ? .42 : .28 }), bass: [bass], rhythm: [rl, rr], lead } };
}

function menu(spec, sr) {
  const { type, bars, key } = spec, r = rng(spec.seed), s16 = 60 / BPM.menu / 4, bar = s16 * 16, len = bar * bars, sec = len + TAIL, H = [], B = [], sw = (k) => (k % 4 === 2 ? s16 * .22 : k % 2 ? s16 * .1 : 0), hum = () => r.r(-.004, .004);
  // acordes: [semitonos desde Mi, intervalos]
  const M = [0, 4, 7, 11], m = [0, 3, 7, 10], P = { a: [[0, M], [9, m], [5, M], [7, [0, 4, 7, 10]]], b: [[5, M], [5, [0, 3, 7, 9]], [0, M], [9, m]], c: [[9, m], [2, m], [5, M], [7, [0, 4, 7, 10]]] }, pr = P[type === 'b' ? 'b' : type === 'c' ? 'c' : 'a'], ch = (b) => pr[(b >> (type === 'c' ? 1 : 0)) % 4], quiet = type === 'calma';
  for (let b = 0; b < bars; b++) for (let k = 0; k < 16; k++) { const t = b * bar + k * s16 + sw(k) + Math.max(0, hum()), h = r.r(.8, 1); if (k % 2 === 0) H.push([t, 'shaker', (k % 4 === 2 ? .7 : .4) * h]); if (quiet && b < 4) continue; if (k === 0 || k === 7 || k === 10) H.push([t, 'kick', k ? .38 : .55]); if (k === 4 || k === 12) H.push([t, 'brush', .9 * h]); if (k === 15 && r() < .4) H.push([t, 'ghost', .7]); if (k % 4 === 0 && (type === 'b' || type === 'c')) H.push([t, 'ride', .22 * h]); if (b === bars - 1 && k > 11) H.push([t, k > 13 ? 'tom2' : 'tom1', .35]); }
  for (let b = 0; b < bars; b++) { const [n] = ch(b), o = n > 6 ? n - 12 : n; for (const [k, d, i, v] of [[0, 5, 0, 1], [6, 2, 0, .7], [8, 4, 7, .85], [12, 2, 12, .7], [14, 2, b & 1 ? 9 : 7, .7]]) B.push([b * bar + k * s16 + sw(k), d * s16 * .92, midi(key + o + i - (o + i > 9 ? 12 : 0)), v * .9]); }
  const bass = bassLine(B, sr, sec, rng(spec.seed + 3), { grit: 1.3, bright: .3 }), g = buf(sr, sec), q = rng(spec.seed + 4), pad = buf(sr, sec);
  for (let b = 0; b < bars; b++) { const [n, iv] = ch(b), base = key + 12 + (n > 6 ? n - 12 : n), v = [0, iv[2], 12, 12 + iv[1], 12 + iv[2], 12 + iv[3]]; // arpegio con tremolo + vibrafono sostenido
    [0, 2, 3, 4, 5, 3, 4, 2].forEach((s, k) => pluck(g, sr, q, b * bar + k * 2 * s16 + sw(k * 2) + .002, s16 * 6, midi(base + v[s]), { vel: k % 4 ? .5 : .75, bright: .5, t60: 3.5, pick: .2 }));
    if (b % 2 === 0 || type === 'c') for (const i of iv) bell(pad, sr, b * bar + i * .004, midi(base + 12 + i), .35, { tau: .9 }); }
  for (let i = 0; i < g.length; i++) g[i] *= .72 + .28 * Math.sin(i / sr * 6.2832 * 5.2); spring(g, sr, .5); const [pl, pr2] = room(pad, sr, { t60: 2.2, size: 1.8, tail: 0 }), rl = buf(sr, sec), rr = buf(sr, sec); mix(rl, g, .95); mix(rr, g, .7); mix(rl, pad, .4); mix(rr, pad, .7); mix(rl, pl, .35); mix(rr, pr2, .35);
  const x = buf(sr, sec); if (!quiet) for (const [t, d, k] of melody(r, bars, [[6, 2, 4, 4], [8, 6, 2], [4, 4, 8], [10, 2, 4]], 2, (b) => [0, 5, 3, 4, 0, 5, 3, 4][b % 8] % 5)) pluck(x, sr, q, t * s16 + sw(t % 16) + .002, d * s16, midi(key + 24 + deg(type === 'c' ? MENOR : MAYOR, k) - (type === 'c' ? 3 : 0)), { vel: .85, bright: .65, t60: 4, vib: .12, slide: q() < .25 ? -1 : 0, pick: .09 });
  sat(x, 1.3); filt(x, sr, 'pk', 1800, .8, 3); spring(x, sr, .65); return { len, sec, stems: { drums: drums(H, sr, sec, { roomMix: .22, t60: 1 }), bass: [bass], rhythm: [rl, rr], lead: pingpong(x, sr, s16 * 3, .3, .25) } };
}

const LOUD = { race: { drums: .20, bass: .15, rhythm: .15, lead: .12 }, menu: { drums: .10, bass: .13, rhythm: .11, lead: .11 } };
export function renderSection(spec, sr) {
  const o = spec.mode === 'menu' ? menu(spec, sr) : race(spec, sr); for (const k in o.stems) { let e = 0; for (const v of o.stems[k][0]) e += Math.abs(v); if (e > 1) level(o.stems[k], sr, LOUD[spec.mode][k]); for (const x of o.stems[k]) { const n = x.length, f = .25 * sr | 0; for (let i = 0; i < f; i++) x[n - 1 - i] *= i / f; } }
  return { spec, len: o.len, stems: o.stems };
}
