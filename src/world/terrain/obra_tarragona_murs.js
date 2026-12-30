// Muros, pretiles y barandillas de Tarragona que siguen la calzada tramo a tramo. El hueco entre calzada y muro, y el salto de detras, los da
// track.LLOC.vora(s, lado); aqui solo se levanta lo que se ve y su choque, los dos con la misma linea.
import { TIP, WALL, wallFlare, wallRuns, wallTop } from './road.js';
import { CALC, INF, CARREU, CARREU_G, FERRO, HERBA, LLISA, MAMP, MAMP_B, MARBRE, NET, O, PEDRA, Z, acera, at, cadena, clamp, faixa, fbm, h1, hw, L, lantana, lerp, mats, MOVIL, obre, perfil, pl, punts, salt, smoothstep, solat, T, tanca, terra, torn, vareta, vorada } from './obra_tarragona_comu.js';
import { xoc } from './obra_nuria_comu.js';
import * as muralla from './obra_tarragona_muralla.js';
import * as balco from './obra_tarragona_balco.js';

export function build(M) { sota(M); augusta(M); pretori(M); antoni(M); cantonada(M); falsaBraga(M); baixada(M); muralla.build(M); balco.build(M); }

const SOL = { calc: { layer: L.concrete, tint: [1.12, 1.06, 0.95] }, saulo: { layer: L.dirt } };

/** Donde la playa entra en el paso bajo: s de la punta del muro, su cara (m desde la calzada) y lo que sube la arena entre el borde de la acera y el, para que de la playa se salga rodando. */
const PLATJA = 143, eAleta = (s) => pl(s, 1) + 9.5 * Math.max(0, 1 - (s - PLATJA) / 30) ** 1.6, vorera1 = (s) => Math.min(7 + 0.30 * (s - 150), eAleta(s) + 0.3);
const sorra = (s, e) => { const t = terra(s, 1, e); return Math.max(t, lerp(-0.03, t - 0.16, smoothstep(0, 1, (e - vorera1(s)) / 6.5)) + 0.05 * fbm(s / 2.3, e / 2.1, 2, 211) * smoothstep(0, 1.2, e - vorera1(s))); };
function rampaPlatja(M) {
  const A = Z.sota[0], B = 172, n = MOVIL ? 5 : 9, S = { layer: L.beach }, LL = { layer: L.concrete }, V2 = PEDRA;
  faixa(M, 1, A, B, (s) => { const v = vorera1(s), y = vorada(s) - 0.004; return [[Math.min(acera(s, 1), 7) - 0.03, y], [v - 0.32, 0.004], [v - 0.32, 0.03], [v, 0.03], [v + 0.01, -0.5]]; }, [LL, V2, V2, V2], { step: 1, solid: [1, 1, 1, 1], caps: [1, 0], to: NET });
  faixa(M, 1, PLATJA - 13, 160, (s) => { const v = s < A ? 6.99 : vorera1(s) - 0.02, w = Math.max(v + 0.02, s < PLATJA ? vorera1(s) + 6.5 : Math.min(vorera1(s) + 6.5, eAleta(s) + 0.1)); return Array.from({ length: n + 1 }, (_, i) => { const x = lerp(v, w, i / n); return [x, sorra(s, x)]; }); }, Array(n).fill(S), { step: MOVIL ? 2 : 1, solid: Array(n).fill(1), caps: null, to: NET });
}

/** Paso bajo la via: muros de silleria gris dorada con pilastras y cornisa; bajo el tablero se quedan a la cota del apoyo. */
function sota(M) {
  const m = { ...CARREU_G, tint: [0.84, 0.95, 1.14] }, c = { layer: L.concrete, fx: 2, tint: [1.12, 1.06, 0.95] };
  for (const [side, a, b] of [[-1, 172, 276], [1, PLATJA, 273]]) { // el de la derecha nace abierto en la arena: a quien llega por la playa lo devuelve a la calzada
    const e = side < 0 ? (s) => pl(s, side) + obre(a, INF, s, 1.4, 8) : eAleta, peu = (s) => (s < 180 && side > 0 ? Math.min(-0.3, terra(s, side, e(s)) - 0.6) : -0.3);
    const cim = (s) => { const H = salt(s, side), p = T.sample(s, side * (hw(s) + pl(s, side) + 0.7), {}), v = O.via(p.x, p.z), lliure = Math.max(0.8, H + 0.85), sota = v.y - 1.5 - p.y, h = v.d < 9 ? lerp(Math.min(lliure, sota), lliure, smoothstep(4.6, 5.4, v.d)) : lliure; return side > 0 && s < a + 15 ? lerp(sorra(s, e(s)) + 0.05, h, smoothstep(0, 1, (s - a) / 15)) : h; }; // la punta sale de la arena y crece poco a poco: no hay canto de cara a nadie
    if (side > 0) rampaPlatja(M); solat(M, side, side > 0 ? 172 : a, b, e, { layer: L.concrete });
    const g = 0.7, prof = (s) => { const h = cim(s), q = e(s), r = Math.min(1, h * 0.4, h - 0.55); return [[q - 0.10, peu(s)], [q - 0.10, r], [q, r + 0.08], [q + 0.03 * h, h - 0.45], [q - 0.08, h - 0.37], [q - 0.12, h - 0.06], [q - 0.09, h], [q + g + 0.3, h], [q + g + 0.3, Math.max(-0.4, salt(s, side) - 0.6)]]; };
    faixa(M, side, a, b, prof, [m, c, m, c, c, c, c, m], { step: MOVIL ? 3 : 1 });
    for (let s = a + 6; s < b - 5; s += 8) { const h = cim(s) - 0.40; if (h > 1.6) faixa(M, side, s, s + 0.9, (q) => [[e(q) - 0.22, peu(q)], [e(q) - 0.22 + 0.03 * h, h - 0.02], [e(q) + 0.1 + 0.03 * h, h]], [m, c], { step: 1 }); }
    const s1 = side > 0 ? 159 : a; if (s1 > a) { const P = []; for (let s = a; s <= s1 + 0.4; s += 1.6) P.push(at(s, hw(s) + e(s) + 0.38, cim(s) + 0.45 * smoothstep(a + 3, a + 12, s))); xoc(P.map((p) => [p.x, p.y, p.z]), 1.2, 2.4, 0); } // la punta sube en rampa seguida: con las cajas a nivel de la cadena, cada una seria un canto de cara
    cadena(side, s1, b, (s) => e(s) - 0.22, side > 0 ? (s) => (s < 176 ? 1.3 : 3.2) : 3.2, 1.2, { baix: side > 0 ? -1.4 : -0.5 });
  }
}

/** Pretil de zocalo y barandilla de hierro que deja ver lo de abajo, con el muro de contencion por fuera. pil: tramos de reja entre pilares; barres: alto de las de en medio (0 zocalo, 1 pasamanos). */
function pretilReixa(M, side, a, b, e, { zoc = 0.50, tot = 1.02, m = MAMP, cop = PEDRA, cada = 3.2, pil = 4, barres = [0.5], fora = true, tope = 1.14 } = {}) {
  const g = 0.34, h = () => zoc, back = (s) => (fora ? Math.min(-0.5, salt(s, side) - 0.9) : -0.4);
  faixa(M, side, a, b, perfil(e, g, h, { peu: 0, cop: 0.10, v: 0.04, back }), mats(m, cop), {});
  const n = Math.round((b - a) / cada), k = (b - a) / n, c = (s) => e(s) + g / 2, P = (s, y) => punts(s, side, c(s), y);
  for (let i = 0; i <= n; i++) { const s = a + i * k; if (i % pil === 0 || i === n) { const q = clamp(s, a + 0.24, b - 0.24); M.box(q, side * (hw(q) + c(q)), (zoc + tot) / 2 + 0.02, [0.44, 0.44, tot - zoc + 0.04], cop); M.box(q, side * (hw(q) + c(q)), tot + 0.08, [0.54, 0.54, 0.08], cop); } else if (!MOVIL || i % 2 === 0) vareta(M, s, P(s, zoc), P(s, tot), 0.05, 0.05, FERRO);
    if (i < n) for (const [y, w] of MOVIL ? [[tot, 0.08]] : [[tot, 0.06], ...barres.map((k) => [lerp(zoc, tot, k), 0.032])]) vareta(M, s, P(s, y), P(s + k, y), w, w * 0.8, FERRO); }
  cadena(side, a, b, (s) => e(s) - 0.04, tope, 0.5);
}

/** Via Augusta: a la izquierda, pretil bajo sobre el anfiteatro; a la derecha, tapias de los jardines de las casas con sus puertas y escaleras. */
function augusta(M) {
  const a = 275, b = Z.pretori[0] + 68, eL = (s) => pl(s, -1) - 0.34 + 0.62 * Math.max(0, 1 - (s - a) / 9) ** 1.7; // nace metido en la punta del muro del paso bajo
  solat(M, -1, a, b, (s) => eL(s) + 0.05, SOL.calc); pretilReixa(M, -1, a, b, eL, { zoc: 0.17, pil: 8, barres: [0.36, 0.70], tope: (s) => 1.14 + 0.36 * smoothstep(585, 610, s) }); // casi todo hierro: el anfiteatro se ve por debajo del pasamanos. Por fuera de la horquilla el choque sube un palmo mas que la reja
  const A = 272, B = 596, side = 1, e = (s) => pl(s, 1) + obre(A - 6, B, s, 1.3, 8), top = (s) => Math.max(0.72, salt(s, 1) + 0.42);
  solat(M, 1, A, B, e, { layer: L.concrete, tint: [0.96, 0.95, 0.93] });
  const tipus = [[MAMP, PEDRA], [{ ...CARREU, tint: [1.02, 1.0, 0.98] }, PEDRA], [{ layer: L.concrete, k: 0.5, tint: [1.46, 1.34, 1.08] }, { layer: L.concrete, tint: [0.98, 0.62, 0.46] }], [MAMP_B, MARBRE], [{ layer: L.concrete, k: 0.5, tint: [1.34, 0.98, 0.70] }, PEDRA]];
  const n = 13, l = (B - A) / n, porta = 0.95; for (let i = 0; i < n; i++) {
    const s0 = A + i * l, s1 = s0 + l, sp = s0 + l * (0.3 + 0.4 * h1(i * 3 + 5)), [m, c] = tipus[(i * 2 + (i > 6)) % 5], fals = i === 0 || i === n - 1, H = top(sp), pr = perfil(e, 0.36, top, { back: (s) => Math.max(-0.4, salt(s, 1) - 0.5) });
    if (fals) faixa(M, side, s0, s1, pr, mats(m, c)); else { faixa(M, side, s0, sp - porta, pr, mats(m, c)); faixa(M, side, sp + porta, s1, pr, mats(m, c)); }
    for (const s of fals ? [s1] : [sp - porta - 0.2, sp + porta + 0.2, s1]) { const h = top(s) + (s === s1 ? 0.18 : 0.62); M.box(s, hw(s) + e(s) + 0.17, h / 2 - 0.1, [0.46, 0.46, h + 0.2], m); M.box(s, hw(s) + e(s) + 0.17, h + 0.05, [0.58, 0.58, 0.10], c); if (s !== s1 && !MOVIL) torn(M, s, punts(s, 1, e(s) + 0.17, h + 0.1), [[0.10, 0], [0.17, 0.12], [0.12, 0.27], [0.001, 0.32]], c, 6); }
    if (!fals) { // escalera de la calle al jardin, detras de la verja
      const N = Math.max(1, Math.round(Math.max(0.17, salt(sp, 1)) / 0.17)), hp = Math.max(0.17, salt(sp, 1)) / N, d = 0.32; for (let k = 0; k < N; k++) M.box(sp, hw(sp) + e(sp) + 0.45 + d * (k + 0.5), (hp * (k + 1)) / 2 - 0.05, [2 * porta, d, hp * (k + 1) + 0.1], CALC);
      for (const s of [sp - porta - 0.12, sp + porta + 0.12]) M.box(s, hw(s) + e(s) + 0.4 + (d * N) / 2, H / 2 - 0.2, [0.24, d * N + 0.3, H + 0.4], m);
      const hr = Math.min(2.1, H + 0.5), q = (s, y) => punts(s, 1, e(s) + 0.12, y); if (!MOVIL) for (let k = -3; k <= 3; k++) vareta(M, sp, q(sp + k * 0.28, 0.12), q(sp + k * 0.28, hr + 0.10 * Math.cos(k * 0.5)), 0.035, 0.035, FERRO); for (const y of [0.25, hr - 0.2]) vareta(M, sp, q(sp - porta, y), q(sp + porta, y), 0.05, 0.05, FERRO); }
    if (salt(sp, 1) > 0.5) solat(M, 1, s0, s1, (s) => e(s) + 3.2, HERBA, { des: (s) => e(s) + 0.34, solid: false, h: (s) => salt(s, 1) - 0.02 });
    if (i % 3 !== 1) tanca(M, 1, s0 + 0.6, fals ? s1 - 0.6 : sp - porta - 0.7, (s) => e(s) + 0.5, 0.7, (s) => salt(s, 1) - 0.1, (s) => top(s) + 0.55, { id: i }); if (!fals && i % 3 !== 2) tanca(M, 1, sp + porta + 0.7, s1 - 0.6, (s) => e(s) + 0.5, 0.7, (s) => salt(s, 1) - 0.1, (s) => top(s) + 0.45, { id: i + 20, to: i % 2 ? [0.62, 0.80, 0.34] : [0.46, 0.72, 0.36] });
  }
  cadena(1, A, B, (s) => e(s) - 0.06, 2.0, 0.9);
}

const NIVELL = () => 0;
/** Jardinera de mamposteria clara con seto o lantana: cierra las aceras de la horquilla y de las esquinas sin tapar la vista. */
function jardinera(M, side, a, b, { h = 0.66, m = MAMP_B, w = 0.9, planta = [0.40, 0.62, 0.28], alt = 1.16, e = (s) => pl(s, side) - 0.1, f = (s) => e(s) + obre(a, b, s, 1.4, 6), back = null, sol = SOL.calc, flor = false, tope = planta ? alt : h + 0.08, y0 = NIVELL, baix = -0.5 } = {}) {
  const g = 0.32; // el seto da la altura que para a un coche
  if (sol) solat(M, side, a, b, (s) => f(s) + 0.05, sol); const pr = perfil(f, g, () => h, { peu: y0 === NIVELL ? 0 : -0.4, cop: 0.09, back: back ?? (() => 0.2) }); faixa(M, side, a, b, y0 === NIVELL ? pr : (s) => pr(s).map(([e_, q]) => [e_, q + y0(s)]), mats(m)); cadena(side, a, b, (s) => f(s) - 0.05, y0 === NIVELL ? tope : (s) => tope + y0(s), 0.9, { baix });
  if (planta) { const S = [side, a + 1, b - 1, (s) => f(s) + g + 0.02, w, y0, (s) => alt - 0.02 + 0.12 * fbm(s / 5, 3, 2, 7) + y0(s)], id = Math.round(a); tanca(M, ...S, { to: planta, id }); if (flor && !MOVIL) lantana(M, ...S, id); }
}
/** Horquilla del Pretori: jardin a los dos lados; el de dentro impide cortar la curva. */
function pretori(M) {
  jardinera(M, -1, Z.pretori[0] + 68, 766, { f: (s) => pl(s, -1) - 0.34 + 0.5 * smoothstep(752, 765, s), alt: 1.4, tope: 1.9, flor: true, planta: [0.46, 0.64, 0.26] });
  solat(M, 1, 595, 600.5, (s) => pl(s, 1) + 1.25, SOL.calc, { h: (s) => vorada(s) - 0.012 }); // entre la ultima tapia de la Via Augusta y el seto
  jardinera(M, 1, 598, 746, { flor: true, m: MAMP, alt: 1.4, f: (s) => pl(s, 1) - 0.1 + obre(598, INF, s, 1.4, 6) - 0.2 * smoothstep(738, 745, s) });
}

/** Passeig de Sant Antoni: balaustrada de piedra sobre el mar, con pilares, bancos redondos y el muro de contencion por fuera. */
function antoni(M) {
  const side = 1, a = 745, b = 1195, e = (s) => pl(s, 1) - 0.36, g = 0.36, H = 0.98, P = { ...LLISA, tint: [1.26, 1.18, 1.03] };
  solat(M, 1, a, b, (s) => e(s) + 0.05, SOL.calc);
  faixa(M, side, a, b, (s) => [[e(s) - 0.05, 0], [e(s) - 0.05, 0.22], [e(s) - 0.02, 0.26], [e(s) + g + 0.02, 0.26], [e(s) + g + 0.05, 0.22], [e(s) + g + 0.05, -0.1], [e(s) + g + 0.02, -0.15], [e(s) + g + 0.10, Math.min(-0.5, salt(s, 1) - 1.0)]], [P, P, P, P, P, P, MAMP], { step: MOVIL ? 5 : 2.5 });
  faixa(M, side, a, b, (s) => [[e(s) + g + 0.01, H - 0.13], [e(s) - 0.01, H - 0.13], [e(s) - 0.05, H - 0.09], [e(s) - 0.05, H - 0.03], [e(s) - 0.02, H], [e(s) + g + 0.02, H], [e(s) + g + 0.05, H - 0.03], [e(s) + g + 0.05, H - 0.09], [e(s) + g + 0.01, H - 0.13]], [P, P, P, P, P, P, P, P], { step: MOVIL ? 5 : 2.5 });
  const n = Math.round((b - a) / 4.4), k = (b - a) / n, c = (s) => hw(s) + e(s) + g / 2, pas = MOVIL ? 0.62 : 0.34, B = [[0.084, 0], [0.050, 0.09], [0.104, 0.26], [0.056, 0.60]];
  for (let i = 0; i <= n; i++) { const s = clamp(a + i * k, a + 0.26, b - 0.26); M.box(s, c(s), H / 2, [0.50, 0.50, H + 0.06], P); M.box(s, c(s), H + 0.06, [0.60, 0.60, 0.09], P); if (i % 5 === 2 && !MOVIL) torn(M, s, at(s, c(s), H + 0.10), [[0.10, 0], [0.08, 0.05], [0.19, 0.20], [0.17, 0.34], [0.001, 0.42]], P, 8);
    if (i < n) for (let q = a + i * k + 0.42; q < a + (i + 1) * k - 0.38; q += pas) torn(M, q, at(q, c(q), 0.25), MOVIL ? [[0.075, 0], [0.10, 0.24], [0.06, 0.62]] : B, P, 4); }
  for (let i = 0, s = a + 30; s < b - 16; s += 36, i++) banc(M, s, 1, e);
  cadena(1, a, b, (s) => e(s) - 0.06, 1.3, 0.55);
}
/** Banco corrido de piedra en arco contra la barandilla: sale 0,95 m en el centro y muere en ella por los dos lados, asi un coche que roza la acera resbala por el canto. */
function banc(M, s0, side, e) {
  const l = 4.6, m = { ...LLISA, tint: [1.34, 1.28, 1.15] }, d = (s) => e(s) - 0.05 - 0.95 * (0.5 + 0.5 * Math.cos((Math.PI * clamp(s - s0, -l, l)) / l));
  faixa(M, side, s0 - l, s0 + l, (s) => [[d(s) + 0.12, 0], [d(s) + 0.10, 0.34], [d(s), 0.36], [d(s), 0.47], [e(s) - 0.03, 0.47]], [m, m, m, m], { step: MOVIL ? 1.5 : 0.75, caps: null });
  cadena(side, s0 - l + 0.5, s0 + l - 0.5, d, 1.14, 0.8, { step: 2 });
}

/** Esquina nordeste: tapias bajas de los jardines a los dos lados, hasta la boca del cortafuegos. */
function cantonada(M) {
  jardinera(M, -1, 1181, 1392, { m: MAMP, tope: 1.5, f: (s) => pl(s, -1) - 0.1 + obre(-INF, 1392, s, 1.4, 6) + 0.6 * smoothstep(1187, 1183, s) }); // nace metida en la punta de la muralla
  const a = 1195, b = 1412, e = (s) => pl(s, 1) - 0.36 + obre(-INF, b, s, 1.4, 8); solat(M, 1, a, b, (s) => e(s) + 0.05, { layer: L.concrete, tint: [0.98, 0.96, 0.92] });
  faixa(M, 1, a, b, perfil(e, 0.42, () => 1.02, { peu: 0, back: (s) => Math.min(-0.5, salt(s, 1) - 0.9) }), mats(MAMP)); cadena(1, a, b, (s) => e(s) - 0.05, 1.45, 0.6); // por fuera de la curva, mas alto que lo que se ve: el coche pesado trepaba
}

/** Passeig Arqueologic: a la derecha, el parapeto de la Falsa Braga (1707) sobre su escarpa; a la izquierda, el bordillo alto del jardin. */
function falsaBraga(M) {
  const a = 2046, b = 2447, e = (s) => pl(s, 1) - 0.62 + obre(a, b, s, 1.5, 9), R = { ...MAMP, tint: [1.12, 1.02, 0.86] }; solat(M, 1, a, b, (s) => e(s) + 0.05, SOL.saulo);
  const h = (s) => 1.02 + 0.10 * fbm(s / 6, 4, 3, 61); faixa(M, 1, a, b, (s) => [[e(s), 0], [e(s) + 0.05, h(s) - 0.06], [e(s) + 0.12, h(s)], [e(s) + 0.66, h(s) - 0.10], [e(s) + 0.72, h(s) - 0.2], [e(s) + 0.72, -0.2], [e(s) + 0.80, -0.26], [e(s) + 0.80 + 0.12 * Math.max(0, -salt(s, 1)), Math.min(-0.6, salt(s, 1) - 0.9)]], [R, PEDRA, PEDRA, PEDRA, R, PEDRA, R], { step: MOVIL ? 5 : 2 });
  cadena(1, a, b, (s) => e(s) - 0.05, 1.3, 0.8);
  { // de punta a punta se arrima a la muralla romana: nadie se mete en el jardin que queda entre los dos
    const a = 2012, b = 2449, f = (s) => lerp(pl(s, -1) - 0.1, 9.9 + 2.6 * smoothstep(2064, a, s), Math.max(smoothstep(2064, a, s), smoothstep(b - 14, b, s))); // el arranque recoge desde 12 m a quien viene por el pinar
    jardinera(M, -1, a, b, { f, m: { ...MAMP, tint: [1.10, 1.02, 0.88] }, h: 0.62, alt: 1.12, tope: 1.5, planta: [0.36, 0.56, 0.27], w: 0.7, sol: SOL.saulo }); }
}

/** Bajada del Balco: pretil bajo a la izquierda, con el mar detras, de la boca del atajo al viaducto. */
function baixada(M) {
  const a = 2927, b = 3119, e = (s) => pl(s, -1) - 0.40 + obre(a, b, s, 1.6, 8) * (s < 3000 ? 1 : 0), m = { ...CARREU_G, tint: [1.02, 1.0, 0.98] }; // empieza donde acaba la boca de la arena (mitad del carril + 4,4 m)
  brancal(M, m); pilo(M, -1, a - 0.1, e(a) + 0.17, 0, m, 1.42, Math.max(0, -0.3 - terra(a, -1, e(a) + 0.5)));
  faixa(M, -1, 2899, a + 0.4, (s) => { const x = acera(s, -1) + 0.05; return [[x - 0.12, vorada(s) + 0.012], [x, vorada(s) + 0.006], [x, Math.min(-0.3, terra(s, -1, x + 0.3) - 0.5)]]; }, [PEDRA, m], { step: MOVIL ? 4 : 2 }); // canto de la acera junto al carril de la arena, que baja
  solat(M, -1, a, b, (s) => e(s) + 0.05, SOL.calc); pretilReixa(M, -1, a, b, e, { zoc: 0.62, tot: 1.02, tope: 1.5, m });
}
/** Pilar de sillares con tapa: remata el canto de un muro. y: lo que baja el suelo respecto de la calzada; sota: lo que sigue por debajo, si a su pie el terreno cae. */
function pilo(M, side, s, e, y, m, h = 1.42, sota = 0) { const l = side * (hw(s) + e); M.box(s, l, y + h / 2 - 0.3 - sota / 2, [0.68, 0.68, h + 0.6 + sota], m); M.box(s, l, y + 0.16, [0.80, 0.80, 0.32], PEDRA); M.box(s, l, y + h + 0.06, [0.86, 0.86, 0.12], PEDRA); M.box(s, l, y + h + 0.17, [0.60, 0.60, 0.10], PEDRA); }
/** Muro de jardin que sale del ala de la boveda y acompana por fuera el carril de la arena: cierra la izquierda hasta donde se puede y sostiene el talud. La linea sale del propio trazado de la drecera. */
function brancal(M, m) {
  const D = T.LLOC.dreceres.find((d) => d.id === 'arena'); if (!D) return; const P = D.pts, F = [], A = 2867.9, B = 2909;
  for (let i = 1; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i - 1][0], dz = P[i + 1][1] - P[i - 1][1], l = Math.hypot(dx, dz), r = T.project(P[i][0] + (dz / l) * (D.half + 4.4), P[i][1] - (dx / l) * (D.half + 4.4), {}); if (r.s > A - 8 && r.s < B + 8 && r.lat < 0) F.push([r.s, -r.lat - hw(r.s)]); }
  const vora = (s) => { let i = 1; while (i < F.length - 1 && F[i][0] < s) i++; const [a, b] = [F[i - 1], F[i]]; return lerp(a[1], b[1], clamp((s - a[0]) / (b[0] - a[0]), 0, 1)); }, f = (s) => lerp(2.85, vora(s), smoothstep(A, A + 11, s)), y0 = (s) => Math.min(0, terra(s, -1, f(s) - 0.1)); // nace dentro del grueso del ala: sin canto de cara a quien sale
  jardinera(M, -1, A, B, { h: 0.70, m, w: 0.8, alt: 1.15, tope: 1.4, planta: [0.42, 0.64, 0.30], f, sol: null, y0, baix: -2.2, back: (s) => 0.2 + Math.max(0, terra(s, -1, f(s) + 0.6) - y0(s)) }); pilo(M, -1, B - 0.2, f(B) + 0.16, y0(B), m, 1.3);
}

/** Choques del murete de la playa (road.js, promenade), con las puntas en rampa en el grupo del mundo para que tambien las ruedas suban por ellas. */
export function fisica(phys, R, GROUPS) {
  for (const [a, b] of wallRuns) {
    for (const [e, d] of [[a, 1], [b, -1]]) for (let i = 0; i < 2; i++) { const q = []; for (const k of [i, i + 1]) for (const l of [-1, 1]) for (const top of [0, 1]) { const s = e + (d * TIP * k) / 2, p = T.sample(s, hw(s) + WALL.lat + wallFlare(a, b, s) + l * (WALL.t / 2 + 0.06), {}); q.push(p.x, p.y + (top ? 0.12 + wallTop(a, b, s) : -0.5), p.z); } phys.add(R.ColliderDesc.convexHull(new Float32Array(q)), GROUPS.world, { kind: 'wall' }, 0.15, 0.02); }
    phys.chain(a + TIP, b - TIP, 1, (s) => hw(s) + WALL.lat + wallFlare(a, b, s) - WALL.t / 2 - 0.05, -0.5, 0.12 + WALL.h + 0.06, WALL.t + 0.15, 'wall', 2);
  }
}
