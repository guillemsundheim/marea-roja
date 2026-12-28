// Vall de Nuria: bosque de pino negro y abeto con su nieve, aparejos de las pistas (redes, avisos, canas de nieve) y lo de la carrera.
// El bosque sigue el del valle: cinturon apretado entre la orilla y las pistas, islas entre pista y pista, espeso en lo alto de las dos laderas y
// nada detras del santuario. Junto a la calzada, arbol a arbol y con choque; en las laderas, rodales de once copas. Hasta la cota 330.
import * as THREE from 'three';
import { fbm, clamp, smoothstep } from '../../../core/noise.js';
import { MOVIL } from '../../../core/device.js';
import { RANGE } from '../instancer.js';
import { SOLID } from '../kit.js';
import { SPEC } from '../destruct.js';

Object.assign(RANGE, {
  avet_a: [28, 1500, 90, 95], avet_b: [28, 1500, 90, 95], avet_c: [18, 420, 45, 50], avetar: [46, 2600, 160, 140],
  ne_sec: [34, 700, 80], ne_mata: [22, 190, 30], ne_pila: [26, 260, 45], ne_bola: [26, 220, 40], ne_roc_a: [30, 420, 70], ne_roc_b: [30, 380, 60], ne_ninot_con: [30, 320, 60],
  ne_xarxa: [26, 520, 45], ne_xarxa_t: [26, 520, 45], ne_bambu: [24, 300, 30], ne_baliza: [28, 340, 40], ne_matalas: [32, 420, 60], ne_llanca: [45, 700, 110], ne_cano: [36, 420, 70], ne_empal: [32, 340, 60], ne_disc: [26, 340, 30],
  ne_avis_pista: [60, 480, 70], ne_avis_lent: [60, 480, 70], ne_arc: [70, 900, 120], ne_salt: [50, 600, 80], ne_grada_neu: [60, 900, 0],
});
for (const q of ['eina', 'funi', 'llac']) RANGE['ne_dir_' + q] = [1e9, 460, 70];
for (const q of ['vall', 'llac', 'alberg', 'gorges', 'riba', 'estacio']) RANGE['ne_retol_' + q] = [1e9, 420, 60];
Object.assign(SOLID, { avet_a: ['cyl', 0.26, 8], avet_b: ['cyl', 0.24, 7], ne_sec: ['cyl', 0.24, 5], ne_roc_a: ['cyl', 1.15, 1.3], ne_roc_b: ['cyl', 0.85, 1.1] });
const cartell = (w, m) => ({ r: w * 0.75, b: [w, 1.2, 0.07], m, up: 2 });
// neu: lo que revienta en polvo de nieve al romperse
Object.assign(SPEC, {
  avet_a: { r: 0.3, b: [0.35, 4.6, 0.35], m: 520, up: 0.45, min: 16, stump: 'pine_stump', spin: 0.22, tree: true, slow: 0.28, hurt: 0.055, mat: 'palmera', neu: 0.76 }, avet_b: { r: 0.28, b: [0.35, 4.0, 0.35], m: 420, up: 0.5, min: 15, stump: 'pine_stump', spin: 0.25, tree: true, slow: 0.25, hurt: 0.05, mat: 'palmera', neu: 0.76 },
  avet_c: { r: 0.35, b: [0.3, 1.3, 0.3], m: 60, up: 1.6, min: 3, stump: 'pine_stump', mat: 'palmera', neu: 0.41 }, ne_sec: { r: 0.27, b: [0.3, 3.4, 0.3], m: 320, up: 0.5, min: 12, stump: 'pine_stump', spin: 0.25, tree: true, slow: 0.2, hurt: 0.04, mat: 'palmera' },
  ne_mata: { r: 0.6, dust: true, m: 6, mat: 'palmera', neu: 0.29 }, ne_pila: { r: 1.0, dust: true, m: 160, mat: 'arena', neu: 1 }, ne_bola: { r: 0.6, dust: true, m: 60, mat: 'arena', neu: 0.71 }, ne_ninot_con: { r: 0.5, dust: true, m: 90, mat: 'arena', neu: 1 },
  ne_xarxa: { r: 1.2, b: [1.9, 0.6, 0.08], m: 12, up: 2.6, mat: 'cono' }, ne_xarxa_t: { r: 0.9, b: [1.6, 0.35, 0.2], m: 10, up: 2.4, mat: 'cono' }, ne_bambu: { r: 0.18, b: [0.06, 1.05, 0.06], m: 2, up: 3.4, mat: 'madera' }, ne_baliza: { r: 0.18, b: [0.05, 1.15, 0.05], m: 4, up: 3, mat: 'cono' }, ne_disc: { r: 0.2, b: [0.2, 1.0, 0.05], m: 5, up: 3, mat: 'farola' },
  ne_matalas: { r: 0.4, b: [0.36, 0.95, 0.36], m: 45, up: 2.2, solid: true, cyl: true, mat: 'hamaca', neu: 0.24 }, ne_llanca: { r: 0.4, b: [0.3, 3.4, 0.3], m: 120, up: 0.9, min: 3, solid: true, spin: 0.5, mat: 'farola' }, ne_cano: { r: 1.0, b: [0.7, 1.0, 0.9], m: 320, up: 1, solid: true, slow: 0.16, spin: 0.4, mat: 'farola' },
  ne_empal: { r: 1.1, b: [1.2, 0.7, 0.08], m: 26, up: 2.6, mat: 'madera', neu: 0.29 }, ne_avis_pista: cartell(0.8, 30), ne_avis_lent: cartell(0.8, 30), ne_dir_eina: cartell(1.3, 32), ne_dir_funi: cartell(1.6, 34), ne_dir_llac: cartell(1.3, 32),
  ne_retol_vall: cartell(1.4, 40), ne_retol_llac: cartell(1.2, 40), ne_retol_alberg: cartell(1.7, 40), ne_retol_gorges: cartell(1.7, 44), ne_retol_riba: cartell(1.3, 40), ne_retol_estacio: cartell(1.5, 40),
});
const COLOR = { verda: '#1c9a4c', mulleres: '#2358c4', bestia: '#d4261c', bac: '#d4261c', creus: '#2358c4' };

/** Punto i de un camino con su rumbo: { x, z, y, u, v, ry } (u, v: avance; la derecha del avance es (-v, u)). */
const punt = (P, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[0] - a[0]) / l, v = (b[1] - a[1]) / l; return { x: P[i][0], z: P[i][1], y: P[i][2], u, v, ry: Math.atan2(u, v) }; };

/** Rampas: antes que nada, reservan carrerilla y aterrizaje. Media calzada y en recta; en los atajos, a un lado del camino. */
export function rampes(k) {
  const T = k.T, D = Object.fromEntries(T.LLOC.dreceres.map((d) => [d.id, d]));
  k.rampAt('ramp_metal', 3288, -3.7); k.rampAt('ramp_wood', 712, -3.2); k.rampAt('ne_salt', 1122, 0); k.rampAt('ne_salt', 1752, -3.3);
  // funicular: pasada la boca, cuesta abajo. lago: en la boca misma, para volar el talud y caer en el hielo
  for (const [d, i, l] of [[D.funicular, 24, 2.6], [D.llac, 5, 2.9]]) { const p = punt(d.pts, i); k.ramp('ne_salt', p.x - p.v * l, p.z + p.u * l, p.ry); }
}

export function bosc(k, ctx) {
  const { r, rnd, take, free, T, ground, surf, wrap, put, at, along, face, field, lio, pick } = k, L = T.LLOC, Z = T.ZONES, N = T.LENGTH, _p = {}, _s = {}, col = new THREE.Color(), t0 = performance.now(), hw = (s) => T.sample(wrap(s), 0, _s).hw;
  if (MOVIL) field.kind('avetar').range[1] = 900; // sin ellos la ladera se queda en blanco
  const compte = { sols: 0, troncs: 0, rodals: 0, mates: 0 }, boques = L.dreceres.flatMap((d) => [d.a, d.b]), passos = L.PASSOS.map((q) => q.s), creus = L.pistes.flatMap((q) => q.creua.map((c) => ({ ...c, q }))), prop = (s, q, m) => Math.abs(wrap(s - q + N / 2) - N / 2) < m;
  /** Tramo que se queda despejado: pasos a nivel, cruces de pista y, por su lado, bocas de atajo. */
  const obert = (s, side, m = 0) => passos.some((q) => prop(s, q, 15 + m)) || creus.some((c) => prop(s, c.s, c.q.half + 4 + m)) || boques.some((b) => b.side === side && prop(s, b.s, 13 + m)) || T.inRange(s, Z.tunel, 14) || T.inRange(s, Z.gorja, 2) || T.inRange(s, Z.puente, 6);
  /** Pendiente del suelo en p: [dy/dx, dy/dz]. */
  const cae = (x, z, y, e) => [(ground(x + e, z) - ground(x - e, z)) / (2 * e), (ground(x, z + e) - ground(x, z - e)) / (2 * e)];
  /** En la cuneta de s, a `off` m del asfalto, si cabe. */
  const vora = (kind, s, side, off, o = {}, rad = 0.8) => { for (const d of [0, 4, -4, 8, -8]) { const t = wrap(s + d), l = side * (hw(t) + off), q = T.sample(t, l, {}); if (obert(t, side) || !free(q.x, q.z, rad)) continue; return at(kind, t, l, { ry: along(t) + Math.PI, rad, ...o }); } return null; };

  // ------------------------------------------------------------------ gradas: la losa de nieve de la cubierta
  for (const g of k.grades) field.add('ne_grada_neu', g.x, g.y, g.z, { ry: g.ry });

  // ------------------------------------------------------------------ cruces de pista: que se sepa a 80 m que por ahi baja gente
  for (const { s, q } of creus) {
    let a = s - 34; while (boques.some((b) => prop(a, b.s, 16))) a -= 4; const p = T.sample(wrap(a), 0, {}); put('ne_arc', p.x, p.z, { y: p.y - 0.05, ry: p.heading + Math.PI, soft: true, s: [1.16, 1, 1] });
    for (const e of [-1, 1]) { const w = T.sample(wrap(a), e * 10.9, {}); k.solids.box(w.x, w.y + 3, w.z, 0.36, 3.2, 0.36, p.heading, 'static', 'ne_arc'); take(w.x, w.z, 0.9); }
    vora('ne_avis_pista', s - 84, 1, 2.3); vora('ne_avis_lent', s - 56, 1, 2.3); vora('ne_avis_pista', s - 66, -1, 2.3);
    for (const side of [-1, 1]) for (const e of [-1, 1]) { const t = wrap(s + e * (q.half + 2.2)), l = side * (hw(t) + 1.8), w = T.sample(t, l, {}); if (free(w.x, w.z, 0.4) && (L.drecera(w.x, w.z)?.d ?? 9) > 1) at('ne_matalas', t, l, { rad: 0.5, ry: along(t) }); }
  }
  // bordes de pista: red cerca del cruce, con huecos; mas alla, varas y jalones. En la verda y la mulleres, canas de nieve
  for (const q of L.pistes) {
    const P = q.pts, near = (i) => Math.min(...q.creua.map((c) => Math.abs(c.i - i))) * 2.05, tela = ['#e8402a', '#f0561d'];
    for (let i = 3; i < P.length - 2; i++) {
      const p = punt(P, i), d = near(i); for (const e of [-1, 1]) {
        const lloc = (o) => { const x = p.x - p.v * e * (q.half + o), z = p.z + p.u * e * (q.half + o), t = T.project(x, z, _p); return t.dist < t.hw + 2.6 || (L.drecera(x, z)?.d ?? 9) < 1 || (L.pista(x, z)?.d ?? 9) < o - 0.5 || L.via(x, z).d < 4.5 ? null : [x, z, ground(x, z)]; };
        const g = i % 2 === 0 && lloc(0.9); if (g && d < 74 && fbm(i / 7, e * 3 + q.half, 2, 9) > (d < 40 ? -0.34 : 0) && free(g[0], g[1], 0.5)) { const v = r(); put(v < 0.12 ? 'ne_xarxa_t' : 'ne_xarxa', g[0], g[1], { y: g[2] - 0.04, ry: p.ry + Math.PI / 2, cae: cae(g[0], g[1], g[2], 1.4), rad: 0.9 }); continue; }
        const b = i % 6 === 3 && lloc(0.5); if (b && free(b[0], b[1], 0.2)) put(i % 18 === 3 ? 'ne_disc' : 'ne_bambu', b[0], b[1], { y: b[2], ry: i % 18 === 3 ? p.ry + Math.PI : 2.2 + rnd(-0.4, 0.4), tint: i % 18 === 3 ? COLOR[q.id] : pick(tela), rad: 0.25 });
        const c = (q.id === 'verda' || q.id === 'mulleres') && i % 14 === (e > 0 ? 5 : 12) && lloc(2.3); if (c && free(c[0], c[1], 0.8)) put('ne_llanca', c[0], c[1], { y: c[2] - 0.12, ry: Math.atan2(p.v * e, -p.u * e), rad: 1 });
      }
    }
  }
  { const v = L.pistes.find((q) => q.id === 'verda'); for (const [i, e] of [[24, 1], [Math.floor(v.pts.length * 0.72), -1]]) { const p = punt(v.pts, i), x = p.x - p.v * e * (v.half + 4.4), z = p.z + p.u * e * (v.half + 4.4), t = T.project(x, z, _p); if (t.dist > t.hw + 5 && free(x, z, 1.4)) put('ne_cano', x, z, { y: ground(x, z), ry: Math.atan2(p.v * e, -p.u * e) + 0.5, rad: 1.5 }); } }

  // ------------------------------------------------------------------ bocas de atajo: tablero con flecha, balizas y red vencida
  for (const d of L.dreceres) {
    const A = d.a.s, side = d.a.side, id = { eina: 'eina', funicular: 'funi', llac: 'llac' }[d.id]; // el tablero mira al que llega y la punta senala a la boca
    { const t = wrap(A - 15), l = side * (hw(t) + 2.2), w = T.sample(t, l, {}); if (free(w.x, w.z, 0.6)) at('ne_dir_' + id, t, l, { ry: along(t) + Math.PI + side * 0.14, s: 1.3, rad: 1 }); }
    { const t = wrap(A + 14), l = side * (hw(t) + 2.6), w = T.sample(t, l, {}); if (free(w.x, w.z, 0.6)) at('ne_dir_' + id, t, l, { ry: along(t) + Math.PI + side * 0.5, s: 1.3, rad: 1 }); }
    for (const [i, j] of [[d.i0, d.i0 + 5], [d.i1, d.i1 - 5]]) for (const e of [-1, 1]) for (const m of [0, 1, 2]) {
      const p = punt(d.pts, i + Math.sign(j - i) * (3 + m * 4)), w = d.half + 0.9, x = p.x - p.v * e * w, z = p.z + p.u * e * w, t = T.project(x, z, _p); if (t.dist < t.hw + 2.6 || !free(x, z, 0.5) || (L.drecera(x, z)?.d ?? 9) < 0.3) continue;
      put(m === 0 ? 'ne_matalas' : m === 1 && e > 0 ? 'ne_xarxa_t' : 'ne_bambu', x, z, { ry: p.ry + (m === 1 ? Math.PI / 2 : 2), tint: '#f0561d', rad: 0.6 });
    }
    for (let i = d.i0 + 14; i < d.i1 - 10; i += 9) for (const e of [-1, 1]) { const p = punt(d.pts, i), x = p.x - p.v * e * (d.half + 0.6), z = p.z + p.u * e * (d.half + 0.6); if (free(x, z, 0.3) && L.llac(x, z) > 1.5 && L.via(x, z).d > 4) put('ne_bambu', x, z, { ry: 2.2, tint: '#f2c21a', rad: 0.3 }); }
  }

  // ------------------------------------------------------------------ rotulos y anuncios
  for (const [q, s, side] of [['vall', 3214, 1], ['estacio', 172, 1], ['llac', 2196, 1], ['alberg', 1496, -1], ['gorges', 2436, -1], ['riba', 2790, -1], ['llac', 2952, 1], ['alberg', 1010, 1]]) vora('ne_retol_' + q, s, side, 2.5, {}, 1.1);
  for (const [s, q] of [[262, 'sign_30'], [612, 'sign_zombi'], [980, 'sign_30'], [1540, 'sign_30'], [1860, 'sign_zombi'], [2400, 'sign_30'], [2900, 'sign_zombi']]) vora(q, s, 1, 1.7, {}, 0.5);
  for (const [s, side, a] of [[566, 1, 2], [2016, 1, 6], [3120, 1, 6]]) vora('billboard', s, side, 7.4, { ry: along(s) + Math.PI + side * 0.42, a, dy: -0.4 }, 3.4); // solo el desguace y el gran premio: los demas son de playa

  // ------------------------------------------------------------------ coches abandonados medio enterrados, trastos y balizas
  for (const [q, s, side, off, a] of [['car_wreck', 420, -1, 2.6, 0.4], ['van_wreck', 612, 1, 2.9, 0.25], ['car_wreck', 822, -1, 2.5, 0.6], ['car_wreck', 948, 1, 2.4, 2.6], ['van_wreck', 1210, -1, 2.3, 0.12], ['car_wreck', 1386, 1, 2.1, 0.2], ['car_wreck', 1588, 1, 2.5, 0.5], ['car_wreck', 1836, 1, 2.4, 2.4], ['van_wreck', 2006, -1, 2.6, 0.2], ['car_wreck', 2816, -1, 2.5, 0.3], ['car_wreck', 3066, -1, 2.5, 0.7], ['car_wreck', 3192, 1, 2.6, 0.4]]) {
    const t = wrap(s), l = side * (hw(t) + off), w = T.sample(t, l, {}); if (obert(t, side, 3) || !free(w.x, w.z, 1.8)) continue; const ry = along(t) + a, h = at(q, t, l, { ry, rad: 2.6, tint: pick(['#8a2a20', '#355a78', '#a8894a', '#777', '#5d6b52']) }); if (h) put('ne_pila', w.x - Math.sin(ry) * 2.5, w.z - Math.cos(ry) * 2.5, { ry: r() * 6, s: 0.85 });
  }
  for (const [s, side, q] of [[296, -1, 1], [452, -1, 0], [548, -1, 3], [640, 1, 2], [796, -1, 0], [836, 1, 1], [962, -1, 3], [1084, -1, 1], [1168, -1, 0], [1262, 1, 2], [1408, -1, 0], [1474, 1, 3], [1604, -1, 1], [1716, 1, 0], [1812, 1, 3], [1912, -1, 0], [1974, 1, 1], [2064, -1, 2], [2392, -1, 1], [2836, 1, 0], [2880, -1, 1], [2938, -1, 3], [3102, -1, 0], [3166, 1, 2], [3238, -1, 0]]) if (!obert(wrap(s), side, 4) && !obert(wrap(s + 8), side, 2)) lio(s, side, q);
  for (let s = Z.eina[0] - 30, i = 0; s < N - 90; s += 13, i++) for (const side of [-1, 1]) { if ((i + (side > 0)) % 2 || s > Z.llac[0] && s < Z.puente[1] + 8) continue; const l = side * (hw(s) + 1.25), w = T.sample(s, l, {}); if (!obert(s, side, 1) && free(w.x, w.z, 0.25) && !creus.some((c) => (side > 0 ? [84, 56] : [66]).some((d) => c.s - d - s > -1 && c.s - d - s < 15))) at('ne_baliza', s, l, { ry: along(s) + Math.PI, rad: 0.3 }); }

  // ------------------------------------------------------------------ curvas: neumaticos y pacas por fuera, flechas
  for (let i = 0, s = Z.plaza[1] + 26; s < N - 60; s += 2.75, i++) {
    const p = T.sample(s, 0, {}), out = p.k > 0 ? -1 : 1; if (Math.abs(p.k) < 0.0085 || obert(s, out, 1) || T.inRange(s, Z.llac)) continue; const q = T.sample(s, out * (p.hw + 2.2), {});
    if (i % 26 < 15 && free(q.x, q.z, 0.9)) put(i % 13 > 9 ? 'hay' : 'tires', q.x, q.z, { ry: face(s, -out), rad: 1 }); if (i % 6 === 0) at(out > 0 ? 'sign_chevron_i' : 'sign_chevron', s, out * (p.hw + 3.5), { ry: along(s) + Math.PI, rad: 0.5 });
  }

  // ------------------------------------------------------------------ lo que deja la quitanieves, munecos, bolas y empalizadas
  for (let s = 250; s < N - 20; s += 7.5) for (const side of [-1, 1]) { const v = r(), u = r(), t = wrap(s + rnd(-3, 3)), l = side * (hw(t) + rnd(1.5, 3.1)), w = T.sample(t, l, {}); if (v > 0.30 || obert(t, side, 2) || !free(w.x, w.z, 0.9)) continue; at('ne_pila', t, l, { ry: r() * 6.28, s: rnd(0.6, 1.1), rad: 0.9 }); }
  const pla = (x, z, rad) => { const p = T.project(x, z, _p); if (p.dist < p.hw + 1.6 || !free(x, z, rad) || (L.drecera(x, z)?.d ?? 9) < 1 || (L.pista(x, z)?.d ?? 9) < 1 || L.via(x, z).d < 5 || L.forat(x, z) < 3) return false; const g = cae(x, z, 0, 1); return Math.hypot(g[0], g[1]) < 0.4; };
  for (const [x, z, a] of [[-14, 96, 2.6], [8, 104, 3.4], [30, 102, 2.8], [-40, 112, 3], [120, 28, -1], [-118, 98, 2], [24, -132, 0], [-64, 190, 2], [-120, 214, 1], [170, 668, 0], [214, 668, 0.4]]) if (pla(x, z, 0.6)) { put('ne_ninot_con', x, z, { ry: a, tint: pick(['#c22a20', '#1f55b8', '#17824a', '#d9a21c']), s: rnd(0.85, 1.1), rad: 0.8 }); for (let i = 0; i < 3; i++) { const u = x + rnd(-3, 3), v = z + rnd(-3, 3); if (pla(u, v, 0.5)) put('ne_bola', u, v, { ry: r() * 6, s: rnd(0.3, 0.6), rad: 0.5 }); } }
  for (const [s, side, n] of [[1066, -1, 9], [1150, 1, 8], [1240, -1, 9], [1350, 1, 8], [780, -1, 7], [3040, -1, 6]]) for (let i = 0; i < n; i++) { const t = wrap(s + i * 2.75), l = side * (hw(t) + 7.2), w = T.sample(t, l, {}); if (!obert(t, side, 3) && free(w.x, w.z, 0.8)) at('ne_empal', t, l, { y: ground(w.x, w.z) - 0.1, ry: face(t, -side), rad: 1 }); }

  // ================================================================== bosque
  /** Verdes: del pino negro casi negro al abeto mas claro. */
  const verd = (x, z, v = 1) => { const n = fbm(x / 60, z / 60, 2, 611), q = rnd(0.74, 1.12) * v; return col.setRGB(q * (1 + 0.22 * n), q, q * (0.96 - 0.14 * n)).clone(); };
  /** Cuanto bosque quiere cada sitio del valle: 0..1. */
  const espes = (x, z, y) => {
    const alt = 1 - smoothstep(285, 338, y + 26 * fbm(x / 70, z / 70, 2, 5)), nord = smoothstep(-40, -190, z); // detras del santuario, solana pelada
    const ponent = smoothstep(-175, -330, x) * (0.40 + 0.60 * smoothstep(128, 172, y)), sud = smoothstep(330, 470, z) * 0.95, llevant = smoothstep(60, 110, x) * smoothstep(70, 150, z), dalt = smoothstep(430, 560, x) * 0.95;
    const riba = smoothstep(150, 185, z) * smoothstep(-160, -110, x) * (1 - smoothstep(150, 260, x)); // cinturon de la orilla, entre la via y las pistas
    return alt * Math.max(riba, sud, ponent * (1 - 0.8 * nord), Math.max(0.80 * llevant, dalt) * (1 - 0.92 * smoothstep(20, -80, z)), 0.10 * (1 - nord));
  };
  const taca = (x, z) => 0.5 + 0.62 * fbm(x / 46, z / 46, 3, 404), clar = (x, z, y) => taca(x, z) > 1.02 - 0.86 * espes(x, z, y);
  const vedat = (x, z, R) => L.keep(x, z, R) || (z > 84 && z < 160 && x > -96 && x < 44) || (z < 84 && z > -120 && x > -150 && x < 110) || (L.llac(x, z) < 26 && L.via(x, z).d > 9 && z > 180 && x > -150); // el prado, el santuario y el hielo se dejan ver
  const cel = (x, z, d = 72) => `r${d},${Math.floor(x / d)},${Math.floor(z / d)}`;
  let menys = false; // en el telefono, de lejos, menos arboles; pero se sortean todos: si no, los de despues saldrian en otro sitio que en el ordenador y en una sala cada uno chocaria con cosas distintas
  const arbre = (x, z, y, m, solt, sc = 1) => {
    const u = r(), kind = u < 0.60 ? 'avet_a' : u < 0.88 ? 'avet_b' : 'avet_c', q = sc * rnd(0.62, 1.12), o = { y: y - 0.15 - 0.3 * m, ry: r() * 6.28, rx: rnd(-0.04, 0.04), rz: rnd(-0.04, 0.04), s: [q, q * rnd(0.9, 1.18), q], tint: verd(x, z), rad: 1.5 * q, soft: !solt }, treu = MOVIL && !solt && (menys || compte.sols % 2); compte.sols++;
    if (solt) compte.troncs++; if (treu) return take(x, z, 1.5 * q); if (!solt) o.cell = cel(x, z, 36); put(kind, x, z, o);
  };
  // franja de la carretera: arbol a arbol
  const PAS = 4.4; for (let s = 0; s < N; s += PAS) for (const side of [-1, 1]) {
    const w0 = hw(s) + T.sidewalk(s)[side < 0 ? 0 : 1]; for (let l = w0 + 6; l < w0 + 46; l += PAS) {
      const q = T.sample(wrap(s + rnd(-1.8, 1.8)), side * (l + rnd(-1.6, 1.6)), {}), x = q.x, z = q.z, v = r(), p = T.project(x, z, _p), ps = p.s, dist = p.dist, py = p.y; if (dist < p.hw + 5.2 || dist < l - 6 || T.inRange(ps, Z.tunel, 6) || T.inRange(ps, Z.puente, 10)) continue;
      if (vedat(x, z, 1.2) || !free(x, z, 1.5)) continue; const y = ground(x, z); if (!clar(x, z, y) || v < 0.12) continue; const g = cae(x, z, y, 1.4), m = Math.hypot(g[0], g[1]); if (m > 1.2) continue;
      arbre(x, z, y, m, dist < p.hw + 30 && Math.abs(y - py) < 11);
    }
  }
  // laderas: rodales donde es espeso; en los bordes y en lo claro, pinos sueltos
  const dre = (x, z) => { let b = 1e9; for (const d of L.dreceres) for (let i = 0; i < d.pts.length; i += 3) b = Math.min(b, Math.hypot(d.pts[i][0] - x, d.pts[i][1] - z) - d.half); return b; }; // m al atajo mas cercano
  const G = 14.5; for (let x0 = -760; x0 < 1010; x0 += G) for (let z0 = -420; z0 < 1040; z0 += G) {
    const x = x0 + rnd(-3, 3), z = z0 + rnd(-3, 3), v = r(), y = ground(x, z); if (y > 345) continue; const e = espes(x, z, y); if (e < 0.03) continue; const p = T.project(x, z, _p), lluny = p.dist > p.hw + 54 && dre(x, z) > 40; if (p.dist > 240 && v < 0.34) continue; menys = MOVIL && p.dist > 240 && v < 0.58; // de lejos, menos y mas grandes
    const g = cae(x, z, y, 5), m = Math.hypot(g[0], g[1]), ple = taca(x, z) - (1.02 - 0.86 * e);
    if (lluny && ple > 0.03 && m < 1.05 && !vedat(x, z, 8.6)) { const sc = rnd(0.82, 1.08) * (p.dist > 240 ? 1.16 : 1); if (free(x, z, 5)) { const o = { ry: Math.floor(r() * 6) * 1.0472, s: [sc, sc * rnd(0.85, 1.12), sc], cae: g, tint: verd(x, z, 0.98), cell: cel(x, z) }; if (!menys) { field.add('avetar', x, y - 0.5 - 0.5 * m, z, o); compte.rodals++; } } continue; }
    if (p.dist < p.hw + 48) continue; const n = ple > -0.16 ? 3 : v < 0.25 ? 1 : 0; for (let i = 0; i < n; i++) { const a = x + rnd(-6.5, 6.5), b = z + rnd(-6.5, 6.5); if (vedat(a, b, 1.2) || !free(a, b, 1.6)) continue; const h = ground(a, b), t = cae(a, b, h, 1.4), c = Math.hypot(t[0], t[1]); if (c < 1.5) arbre(a, b, h, c, false, 0.86); }
  }
  // grupos del prado y de los torrentes, como en las fotos: contados y a sitio fijo
  for (const [x, z, n, R] of [[33, 128, 9, 7], [-64, 122, 6, 4.5], [-96, 118, 3, 3], [-128, 112, 5, 5], [-196, 132, 7, 8], [-214, 160, 6, 7], [-108, 60, 4, 5], [60, 118, 3, 3], [98, 98, 4, 4]]) for (let i = 0; i < n; i++) { const a = i * 2.4, d = R * Math.sqrt((i + 0.5) / n), u = x + Math.cos(a) * d, v = z + Math.sin(a) * d, p = T.project(u, v, _p); if (p.dist < p.hw + 6 || L.keep(u, v, 0.4) || !free(u, v, 1.1)) continue; arbre(u, v, ground(u, v), 0, true, 0.8); }
  // al borde: matas, pedruscos y troncos muertos
  for (let s = 0; s < N; s += 3.1) for (const side of [-1, 1]) {
    const v = r(), u = r(), l = hw(s) + 5.2 + r() ** 1.5 * 20, q = T.sample(s, side * l, {}), x = q.x, z = q.z, p = T.project(x, z, _p); if (v > 0.5 || p.dist < p.hw + 4.6 || T.inRange(s, Z.tunel, 6) || T.inRange(s, Z.puente, 6) || vedat(x, z, 0.8) || !free(x, z, 1.1) || (p.dist < p.hw + 7.5 && k.rails.some((o) => o.side === side && s > o.a - 4 && s < o.a + 14))) continue; const y = ground(x, z), g = cae(x, z, y, 1), m = Math.hypot(g[0], g[1]); if (m > 1.3) continue;
    if (u < 0.66) put('ne_mata', x, z, { y: y - 0.1, ry: r() * 6.28, s: rnd(0.6, 1.25), cae: g, rad: 0.8 }); else if (u < 0.88) put(u < 0.78 ? 'ne_roc_a' : 'ne_roc_b', x, z, { y: y - 0.25, ry: r() * 6.28, s: rnd(0.6, 1.25), rad: 1.4, soft: p.dist > p.hw + 14 }); else if (m < 0.7) put('ne_sec', x, z, { y: y - 0.1, ry: r() * 6.28, s: rnd(0.7, 1.1), rad: 1 }); compte.mates++;
  }
  bosc.compte = { ...compte, ms: Math.round(performance.now() - t0) };
}
