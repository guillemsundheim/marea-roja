// La ciudad de Tarragona: frentes de calle con modulos modelados (tarragona_ciutat.glb), la Part Alta en gradas hasta la Catedral, el
// ensanche con la Rambla Nova, los bloques modernos y el puerto. Todo macizo: el conductor no debe ver nunca un solar vacio entre dos calles.
import { rng } from '../../../core/noise.js';
import { MOVIL } from '../../../core/device.js';
import { LAYER as L, TILE } from '../assets.js';
import { RANGE } from '../instancer.js';
import { Obra, tirada, lin, PEDRA, CREMA } from './tarragona_ciutat_obra.js';
import { EST, materialCiutat } from './tarragona_ciutat_mat.js';
import { port } from './tarragona_ciutat_port.js';
import { PLACA, ALTA, EIXAMPLE, MODERNS, MURALS, RAMBLA, mon, pla, U, V } from './tarragona_ciutat_dades.js';

// los modulos se cortan pronto: detras tienen la misma fachada dibujada por el sombreador, que es la que da la sombra
{ const M = MOVIL ? 150 : 340; for (const k of 'tporta tarc treixa tbotiga tportal tbalc tfin tgem tgal tfran'.split(' ')) RANGE['p_' + k] = [56, M, 0]; for (const k of 'tporti tforj tcorr tcap ttrib tcorn tbal tvela tpersi tsen'.split(' ')) RANGE['b_' + k] = [48, M * 0.94, k === 'tforj' || k === 'tcorr' || k === 'tvela' || k === 'ttrib' ? (MOVIL ? 0 : 60) : 0]; }
const LLOSA = lin('#cfc3ae'), POST = ['#6b5038', '#3c5d49', '#9d978a', '#466072'], TELES = ['#8a3b2c', '#2f5f63', '#b98b3a', '#5d6b47', '#efe6d2', '#a8482f', '#3f5f7d'], CANYA = ['#a27f52', '#4d7650', '#c9c3b4'], RETOLS = [1, 5, 7, 10, 0, 9, 3, 1, 5]; // rotulos inventados y ya traducidos: bar, forn, queviures, estanc...

export function ciutat(k, ctx) {
  const t0 = performance.now(), { T, field, solids, take, free, ground, wrap } = k, Z = T.ZONES, LL = T.LLOC, O = new Obra(k), r = rng(1812), rnd = (a, b) => a + (b - a) * r(), tria = (a) => a[Math.floor(r() * a.length)];
  const posats = [], retol = (x, z) => { const a = Math.floor(r() * RETOLS.length), n = RETOLS.length; let q = RETOLS[a]; for (let j = 1; j < n && posats.some((v) => v[2] === q && Math.hypot(v[0] - x, v[1] - z) < 22); j++) q = RETOLS[(a + j) % n]; posats.push([x, z, q]); return q; }; // dos tiendas a la vista una de otra nunca llevan el mismo rotulo
  const te = (n) => !!field.assets.models[n], pannells = te('p_tbalc'), P = (s, lat) => T.sample(wrap(s), lat, {});

  /** Modulos de cerca sobre la fachada de una casa: leen las mismas tiradas que el sombreador. */
  function modula({ A, B, y0, n, h0, fh, nb, wall, est, llavor, estil }, c) {
    const R = tirada(7, 13, llavor), Q = tirada(3, 5, llavor), w = c.w, sx = w / (nb * 3), ry = c.ry, cell = 'ciu' + llavor + '_' + Math.round(A[0]) + '_' + Math.round(A[1]), post = POST[R[0] < 0.40 ? 0 : R[0] < 0.72 ? 1 : R[0] < 0.88 ? 2 : 3], canya = CANYA[Q[1] < 0.4 ? 0 : Q[1] < 0.7 ? 1 : 2], G = O.G(A[0], A[1], 0), wc = lin(wall);
    const posa = (kind, i, y, sy = 1, tint = wall, a = 1, e = 0, ax = 1) => { const t = i / nb, dx = B[0] - A[0], dz = B[1] - A[1]; field.add(kind, A[0] + dx * t - dz / w * e, y, A[1] + dz * t + dx / w * e, { ry, tint, a, s: [sx * ax, sy, 1], cell }); }, llum = () => (Math.floor(r() * 64) + (r() < 0.08 ? 0.75 : 0.25)) / 64;
    const porta = Math.floor(R[3] * nb);
    for (let f = 0; f < n; f++) for (let i = 0; i < nb; i++) {
      const q = tirada(i, f, llavor), y = f ? y0 + h0 + (f - 1) * fh : y0, dalt = f === n - 1, x = i + 0.5, sy = f ? fh / 3.1 : h0 / 3.9;
      if (!f) { posa(est === EST.BALCONS ? (i === porta ? (Q[3] < 0.5 ? 'p_tportal' : 'p_tporta') : Q[2] < 0.5 ? 'p_tbotiga' : 'p_tarc') : q[2] < 0.45 ? 'p_tarc' : q[2] < 0.8 ? 'p_tporta' : 'p_treixa', x, y, sy, wall, llum()); if (estil.velam && i !== porta) { if (r() < estil.velam) posa('b_tvela', x, y, sy, tria(TELES)); else if (est === EST.BALCONS && r() < 0.6 && te('shopsign')) posa('shopsign', x, y + 3.3 * sy, 0.8, '#ffffff', retol(A[0] + (B[0] - A[0]) * x / nb, A[1] + (B[1] - A[1]) * x / nb), 0.1, 0.78); } continue; }
      const balco = est === EST.BALCONS ? !(dalt && R[2] < 0.35) : q[0] < (dalt ? 0.32 : 0.62), hi = est === EST.BALCONS || q[1] < 0.86, corr = est === EST.BALCONS && f === 1 && Q[0] < 0.6;
      if (!hi) { const a = [A[0] + (B[0] - A[0]) * i / nb, A[1] + (B[1] - A[1]) * i / nb], b = [A[0] + (B[0] - A[0]) * (i + 1) / nb, A[1] + (B[1] - A[1]) * (i + 1) / nb]; G.paret(a, b, y, y + fh, wc); continue; }
      posa(balco ? (est === EST.BALCONS && Q[2] < 0.55 ? 'p_tfran' : 'p_tbalc') : est === EST.VELLA && f === 1 && q[3] > 0.86 ? 'p_tgem' : dalt && est === EST.VELLA && Q[0] < 0.3 ? 'p_tgal' : 'p_tfin', x, y, sy, wall, llum());
      if (!balco) continue; const trib = est === EST.BALCONS && nb > 2 && i === 1 && f < n - 1 && Q[3] > 0.82;
      if (trib) { posa('b_ttrib', x, y, sy, '#ffffff', llum(), 0.02); continue; } posa(corr ? 'b_tcorr' : 'b_tforj', x, y); if (corr && (i === 0 || i === nb - 1)) posa('b_tcap', i ? nb - 0.02 : 0.02, y);
      if (q[1] > 0.955) posa('b_tsen', x, y, 1, '#ffffff', 1, corr ? 0.1 : -0.02); else if (R[3] <= 0.38 && !corr) posa('b_tporti', x, y, sy, post); else if (q[3] > 0.72) posa('b_tpersi', x, y, sy, canya, 1, corr ? 0.1 : 0.0); else if (q[1] > 0.8 && q[1] < 0.86 && te('laundry')) posa('laundry', x, y + 0.75, 0.8, '#ffffff', Math.floor(q[0] * 8), 0.75);
    }
    if (est === EST.BALCONS) for (let i = 0; i < nb; i++) { posa('b_tcorn', i + 0.5, c.top - 0.05); if (estil.balustre && Q[1] > 0.45) posa('b_tbal', i + 0.5, c.top + 0.1, 1, '#ffffff', 1, -0.16); }
  }

  /** Cota maxima de un tejado en (x, z) para que desde la curva del Pretori se vea la Catedral por encima; sin limite fuera de esa vista. */
  const ULLS = [660, 690, 720, 745].map((s) => { const p = P(s, -2); return [p.x, p.y + 2.2, p.z]; });
  function sostreCat(x, z, R = 7) { let y = 1e9; for (const e of ULLS) { const d = Math.hypot(x - e[0], z - e[2]), a = Math.atan2(x - e[0], e[2] - z), m = R / d; if (d > 12 && d < 330 && a > Math.atan2(143 - e[0], e[2] + 464) - m && a < Math.atan2(238 - e[0], e[2] + 466) + m) y = Math.min(y, e[1] + (60 - e[1]) * d / 320 - 1.6); } return y; }
  /** Hilera de casas a lo largo de la calzada, entre s0 y s1. lat(s): distancia de la fachada al eje. estil: { ample:[min,max], plantes:[min,max], fons:[min,max], h0, fh, colors, vell: parte de casas viejas, teula, velam, balustre }. */
  function front(s0, s1, costat, lat, estil) {
    const lots = [], baralla = []; let s = s0; const color = () => { if (!baralla.length) { baralla.push(...estil.colors); for (let i = baralla.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [baralla[i], baralla[j]] = [baralla[j], baralla[i]]; } } return baralla.pop(); }; // sin repetir color hasta gastarlos todos
    while (s < s1 - 3) { let w = rnd(...estil.ample); if (s1 - s - w < 4) w = s1 - s; const vell = r() < estil.vell; lots.push({ a: s, b: s + w, vell, n: Math.round(rnd(estil.plantes[0] - 0.49, estil.plantes[1] + 0.49)) - (vell && estil.plantes[1] > 4 ? 1 : 0), d: rnd(...estil.fons), wall: color(), llavor: Math.floor(r() * 256), h0: estil.h0 ?? 3.9, fh: (estil.fh ?? 3.1) * rnd(0.96, 1.06) }); s += w; }
    const en = (q, l) => { const p = P(q, costat * l); return [p.x, p.z]; };
    for (const l of lots) { const la = lat(l.a), lb = lat(l.b); l.A = en(l.a, la); l.B = en(l.b, lb); l.A2 = en(l.a, la + l.d); l.B2 = en(l.b, lb + l.d); const c = [l.A, l.B, [(l.A[0] + l.B[0]) / 2, (l.A[1] + l.B[1]) / 2]].map((p) => ground(p[0], p[1])), e = [l.A2, l.B2].map((p) => ground(p[0], p[1])); l.y0 = Math.max(...c) + 0.05; { const lim = sostreCat((l.A2[0] + l.B2[0]) / 2, (l.A2[1] + l.B2[1]) / 2); while (l.n > 1 && l.y0 + l.h0 + (l.n - 1) * (l.fh ?? 3) > lim) l.n--; } l.peu = [Math.min(...c) - 0.4, Math.min(...e, l.y0) - 0.5]; l.top = l.y0 + l.h0 + (l.n - 1) * l.fh; }
    lots.forEach((l, i) => {
      const o = { ...l, rec: pannells ? 0.42 : 0, est: l.vell ? EST.VELLA : EST.BALCONS, nb: Math.max(1, Math.round(Math.hypot(l.B[0] - l.A[0], l.B[1] - l.A[1]) / (l.vell ? 3.2 : 2.9))), roof: r() < estil.teula ? 'teula' : 'terrat', tops: [lots[i - 1]?.top ?? -1e3, lots[i + 1]?.top ?? -1e3], nivel: 0, estil, front: true };
      if (costat > 0) { [o.A, o.B] = [o.B, o.A]; [o.A2, o.B2] = [o.B2, o.A2]; o.tops.reverse(); }
      const c = O.casa(o); if (pannells) modula(o, c); const mx = (o.A[0] + o.B[0]) / 2, mz = (o.A[1] + o.B[1]) / 2, nx = (o.A2[0] + o.B2[0]) / 2 - mx, nz = (o.A2[1] + o.B2[1]) / 2 - mz, d = Math.hypot(nx, nz), R = ctx.RAPIER; // un choque liso por casa, sin contar como obstaculo para la IA
      if (R && ctx.physics) solids._add(R.ColliderDesc.cuboid(c.w / 2 + 0.1, (l.top - l.peu[0]) / 2, 1.5).setTranslation(mx + nx / d * 1.5, (l.top + l.peu[0]) / 2, mz + nz / d * 1.5).setRotation({ x: 0, y: Math.sin(c.ry / 2), z: 0, w: Math.cos(c.ry / 2) }), 'static', { name: 'casa' });
      const m = Math.ceil(c.w / 6); for (let j = 0; j < m; j++) for (const t of [0.25, 0.75]) take(o.A[0] + (o.B[0] - o.A[0]) * (j + 0.5) / m + nx * t, o.A[1] + (o.B[1] - o.A[1]) * (j + 0.5) / m + nz * t, d * 0.3 + 1);
    });
    return lots;
  }

  // ------------------------------------------------------------------ frentes de calle
  const hw = (s) => P(s, 0).hw, PL = { ample: [6.2, 9.4], plantes: [4, 5], fons: [11, 13], colors: PLACA, vell: 0.12, teula: 0.2, velam: 0.62, balustre: true, h0: 4.0 };
  front(Z.font[0] - 9, Z.font[1] - 4, -1, (s) => hw(s) + 21.6, PL);
  { // a la derecha, el Ayuntamiento parte la hilera: las casas llegan justo a sus costados
    const topa = (s) => [0, 3, 6, 9, 12].some((d) => { const p = P(s, hw(s) + 21.6 + d); return LL.outR(LL.AJUNTAMENT, p.x, p.z) < 0.5; }); let a = Z.font[0] + 26, ini = a; const fi = Z.font[1] - 4;
    for (let dins = false; a <= fi; a += 0.25) { const t = topa(a); if (t && !dins) { if (a - ini > 5) front(ini, a - 0.25, 1, (s) => hw(s) + 21.6, PL); dins = true; } else if (!t && dins) { ini = a + 0.25; dins = false; } } if (fi - ini > 5) front(ini, fi, 1, (s) => hw(s) + 21.6, PL);
  }
  const MU = { ample: [5, 8.4], plantes: [2, 4], fons: [9, 11], colors: ALTA, vell: 0.85, teula: 0.72, velam: 0, h0: 3.3, fh: 2.95 };
  front(764, 1010, -1, (s) => hw(s) + 7.2, MU); { let fi = 1192; const toca = (s) => [0, 3, 6, 9, 11].some((d) => { const p = P(s, -hw(s) - 7.4 - d); return LL.keep(p.x, p.z, 2.5); }); while (fi > 1120 && toca(fi)) fi -= 0.5; front(1024, fi, -1, (s) => hw(s) + 7.4, MU); } // la hilera acaba donde la muralla gira tierra adentro
  const AU = { ample: [6.5, 11], plantes: [2, 3], fons: [10, 12], colors: ALTA, vell: 0.35, teula: 0.5, velam: 0.2, balustre: true, h0: 3.6 };
  front(300, 470, 1, (s) => hw(s) + 8.6, { ...AU, plantes: [3, 5], colors: EIXAMPLE }); front(476, 594, 1, (s) => hw(s) + 8.6, AU);

  // ------------------------------------------------------------------ barrios
  const _p = {}, mur = (x, z) => { const p = T.project(x, z, _p), q = LL.vora(p.s, p.lat); return p.dist - p.hw - Math.max(0, q.pl) - Math.max(0, q.flat); }; // m por fuera de la franja llana de la calzada
  const net = (x, z, m) => mur(x, z) > m + (_p.lat < 0 && T.inRange(_p.s, Z.muralla, 20) ? 13 : 0) && !LL.keep(x, z, 3) && Object.values(LL.SOLARS).every((q) => LL.outR(q, x, z) > Math.min(q.t ?? 6, 9) + 1);
  /** Casa suelta de barrio: centro de la fachada en el marco (a, b), normal hacia (na, nb). */
  function caseta(a, b, na, nb, w, d, o) {
    const nx = na * U[0] + nb * V[0], nz = na * U[1] + nb * V[1], [x, z] = mon(a, b), rx = nz, rz = -nx, c = (u, v) => [x + rx * u - nx * v, z + rz * u - nz * v], A = c(-w / 2, 0), B = c(w / 2, 0), A2 = c(-w / 2, d), B2 = c(w / 2, d), m = c(0, d / 2);
    for (const q of [A, B, A2, B2, m]) if (!net(q[0], q[1], o.aire ?? 1)) return null; if (!free(m[0], m[1], Math.min(w, d) * 0.42) || o.veto?.(m[0], m[1])) return null;
    const g = [A, B, A2, B2].map((q) => ground(q[0], q[1])), y0 = Math.max(g[0], g[1]) + 0.05, lim = sostreCat(m[0], m[1]); while (o.n > 1 && y0 + (o.h0 ?? 3.3) + (o.n - 1) * (o.fh ?? 3) > lim) o.n--; if (y0 + (o.h0 ?? 3.3) > lim + 1.5) return null; return { A, B, A2, B2, y0, peu: [Math.min(g[0], g[1]) - 0.5, Math.min(g[2], g[3], y0) - 0.5], top: y0 + (o.n - 1) * (o.fh ?? 3) + (o.h0 ?? 3.3), cx: m[0], cz: m[1], ...o };
  }
  /** Hilera entre medianeras a lo largo de U (dir 0) o de V (dir 1), desde (a, b), larg metros, mirando a sg. */
  function filera(a, b, dir, larg, sg, d, gen) {
    const L_ = []; let u = 0; while (u < larg - 3.5) { let w = gen.w(); if (larg - u - w < 3.5) w = larg - u; const m = u + w / 2, o = gen.casa(); L_.push(dir ? caseta(a, b + m, sg, 0, w, d, o) : caseta(a + m, b, 0, sg, w, d, o)); u += w; }
    const rev = dir ? sg > 0 : sg < 0; L_.forEach((l, i) => { if (!l) return; const e = L_[i - 1]?.top ?? -1e3, f = L_[i + 1]?.top ?? -1e3; O.casa({ ...l, tops: rev ? [f, e] : [e, f] }); });
    return L_;
  }
  const ocupa = []; // la vegetacion de los demas no entra en las manzanas
  // a los lados de la portada del Circ: casas altas que asoman por encima del muro
  for (const c of [-1, 1]) { const s = Z.tunel[0] + 11, l0 = 28, l1 = c < 0 ? 58 : 50, n = 4, q = (l, ds) => { const p = P(s + ds, c * l); return [p.x, p.z]; }; for (let i = 0; i < n; i++) { const a = l0 + (l1 - l0) * i / n, b = l0 + (l1 - l0) * (i + 1) / n, X = c > 0 ? [a, b] : [b, a], F = [q(X[0], 0), q(X[1], 0), q(X[0], 11), q(X[1], 11)]; if (F.some((f) => LL.keep(f[0], f[1], 1))) continue; const g = F.map((f) => ground(f[0], f[1])), y0 = P(s, 0).y + 0.1, N_ = 5 + (r() < 0.5 ? 1 : 0); const o = { A: F[0], B: F[1], A2: F[2], B2: F[3], y0, peu: [Math.min(...g) - 0.5, Math.min(...g) - 0.5], n: N_, wall: tria(PLACA), est: r() < 0.5 ? EST.VELLA : EST.BALCONS, llavor: Math.floor(r() * 256), roof: r() < 0.5 ? 'teula' : 'terrat', nivel: 0 }; O.casa(o); ocupa.push({ cx: (F[0][0] + F[3][0]) / 2, cz: (F[0][1] + F[3][1]) / 2 }); take((F[0][0] + F[3][0]) / 2, (F[0][1] + F[3][1]) / 2, 5); } }
  // Part Alta: calles estrechas paralelas a la Catedral, casas de 3 y 4 plantas
  const dinsAlta = (x, z) => { const p = T.project(x, z, _p); return p.lat < 0 && p.s > 640 && p.s < Z.tunel[1] && x < 440 && !(x < 104 && z > -238); }; // al sur de esa linea, el Circo y los jardines del anfiteatro
  {
    const gen = { w: () => rnd(5.2, 9.5), casa: () => { const t = r(); return { n: t < 0.18 ? 2 : t < 0.68 ? 3 : 4, fh: rnd(2.8, 3.1), h0: 3.2, wall: tria(ALTA), est: r() < 0.7 ? EST.VELLA : EST.BALCONS, fons: EST.DARRERE, roof: r() < 0.68 ? 'teula' : 'terrat', detall: MOVIL ? 0 : 1, veto: (x, z) => !dinsAlta(x, z) }; } };
    for (let b = -640, i = 0; b < -110; b += 27.5, i++) for (let a = -20 + (i % 3) * 9; a < 470; ) { const llarg = rnd(38, 66), d = rnd(9.5, 11.3); for (const [bb, sg] of [[b + d, 1], [b - d, -1]]) ocupa.push(...filera(a, bb, 0, llarg, sg, d, gen)); a += llarg + 4.6; }
  }
  // eixample: manzanas cerradas de 5 a 7 plantas a los dos lados de la Rambla Nova
  const dinsEix = (x, z) => { const p = T.project(x, z, _p); return (p.lat > 0 && p.s > Z.font[0] - 6 && p.s < Z.baixada[1] + 30 || p.dist > 120 && x < -300) && x > -755 && z > -890; };
  {
    const gen = { w: () => rnd(9, 15), casa: () => { const n = Math.round(rnd(4.6, 7.4)), totxo = r() > 0.8, q = r(), bal = r() < 0.66, C = totxo && !bal ? MODERNS : EIXAMPLE; return { n, fh: 3.2, h0: 4.2, wall: C[Math.floor(q * C.length)], est: bal ? EST.BALCONS : EST.MODERN, fons: EST.MODERN, roof: r() < 0.12 ? 'teula' : 'terrat', detall: MOVIL ? 0 : 1, veto: (x, z) => !dinsEix(x, z) }; } }; // el ladrillo, solo en los bloques modernos
    const cols = []; for (let a = RAMBLA.a + RAMBLA.half, q = 0; a < 170; a += 74 + 9, q++) cols.push([a, a + 74]); for (let a = RAMBLA.a - RAMBLA.half; a > -760; a -= 74 + 11) cols.push([a - 74, a]);
    for (const [a0, a1] of cols) for (let b = a1 > RAMBLA.a - 40 && a0 < 0 ? RAMBLA.b0 - 72 : RAMBLA.b0; b > -1000; b -= 88 + 11) { const b0 = b - 88, d = 13; ocupa.push(...filera(a0, b, 0, a1 - a0, 1, d, gen), ...filera(a0, b0, 0, a1 - a0, -1, d, gen), ...filera(a1, b0 + d, 1, b - b0 - 2 * d, 1, d, gen), ...filera(a0, b0 + d, 1, b - b0 - 2 * d, -1, d, gen)); }
  }
  // ------------------------------------------------------------------ plaza de la Font: enlosado de punta a punta
  /** Losa entre s0 y s1 por el lado c, en las filas E (m del asfalto): sigue el suelo y cada vertice sube lo justo para que el terreno no asome entre dos. e0: donde empieza a contar el dibujo. */
  const llosa = (c, s0, s1, E, e0, pas = 1.8) => {
    const n = Math.round((s1 - s0) / pas), l = (s1 - s0) / n, m = E.length, X = [], puja = new Float32Array((n + 1) * m), va = (x, z) => k.surf(x, z);
    for (let i = 0; i <= n; i++) { const b = hw(s0 + i * l); for (const e of E) { const p = P(s0 + i * l, c * (b + e)); X.push([p.x, va(p.x, p.z), p.z]); } }
    const mira = (q) => { const f = 1 / q.length, d = va(q.reduce((a, i) => a + X[i][0] * f, 0), q.reduce((a, i) => a + X[i][2] * f, 0)) - q.reduce((a, i) => a + X[i][1] * f, 0); if (d > 0) for (const i of q) puja[i] = Math.max(puja[i], d); };
    for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) { const v = i * m + j; if (i < n) mira([v, v + m]); if (j < m - 1) mira([v, v + 1]); if (i < n && j < m - 1) mira([v, v + 1, v + m, v + m + 1]); }
    X.forEach((q, i) => { q[1] += puja[i] + 0.045; }); for (let j = 0; j + 1 < m; j++) O.solera(Array.from({ length: n + 1 }, (_, i) => X[i * m + j]), Array.from({ length: n + 1 }, (_, i) => X[i * m + j + 1]), Math.max(0, E[j] - e0), E[j + 1] - e0, LLOSA, l);
  };
  for (const c of [-1, 1]) {
    const i = c < 0 ? 0 : 1, w = T.sidewalk(Z.font[0] + 40)[i], v = T.sidewalk(Z.font[0] - 6)[i], fil = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), cant = (w) => [w - 0.05, w + 0.1, ...fil(w + 1.6, 22.1, 9)], [a, b] = Z.font; // cant: baja el bordillo de la acera de golpe, que nada quede hundido a su lado
    llosa(c, a, b - 2, cant(w), w); llosa(c, b - 2, b + 6.4, fil(w + 0.5, 22.1, 8), w); llosa(c, a - 12, a, [0.36, 1.9, ...cant(v)], w);
    if (c > 0) llosa(c, a - 12, a + 27, fil(22.1, 38, 6), w); // hasta el pie de las manzanas que miran a la entrada
  }
  // casas encima de la boveda del Circ: una hilera en cada portada y dos a lo largo hasta el primer derrumbe; por levante la cubierta acaba a LL.CIRC.cant m del eje
  {
    const y = (s, l) => { const p = P(s, l); return [p.x, p.z]; }, [a, b] = Z.tunel;
    /* pts: frente, de izquierda a derecha visto de cara */ const fila = (pts, fons, est) => { const N_ = pts.length - 1, cases = []; for (let i = 0; i < N_; i++) { const n = 2 + (r() < 0.55 ? 1 : 0), g = Math.max(...[pts[i], pts[i + 1], fons[i], fons[i + 1]].map((q) => ground(q[0], q[1]))); cases.push({ A: pts[i], B: pts[i + 1], A2: fons[i], B2: fons[i + 1], y0: g + 0.04, peu: [g - 1.4, g - 1.4], n, h0: 3.2, fh: 2.95, wall: tria(ALTA), llavor: Math.floor(r() * 256), est, roof: r() < 0.7 ? 'teula' : 'terrat', nivel: 0, top: g + 3.2 + (n - 1) * 2.95 }); } cases.forEach((c, i) => { const o = { ...c, rec: pannells ? 0.42 : 0, nb: Math.max(1, Math.round(Math.hypot(c.B[0] - c.A[0], c.B[1] - c.A[1]) / 3.1)), tops: [cases[i - 1]?.top ?? -1e3, cases[i + 1]?.top ?? -1e3], estil: {} }; const q = O.casa(o); if (pannells) modula(o, q); }); };
    const tr = [-13.4, -6.9, -0.4, 6.4, 13.4]; fila(tr.map((l) => y(a + 13, l)), tr.map((l) => y(a + 23, l)), EST.VELLA); const cant = (LL.CIRC?.cant ?? 13.8) - 0.6, tb = [-13.4, -6.6, 0.8, cant]; fila(tb.map((l) => y(b - 13, -l)), tb.map((l) => y(b - 21, -l)), EST.VELLA);
    const m = [], fi = b - 7 - Math.max(43, ...(LL.CIRC?.forats ?? []).map(([d, l]) => d + l + 2.2)); for (let s = a + 25, i = 0; s < fi; s += 6 + ((i++ * 7) % 4)) m.push(s); if (m.length > 1) { const M = [...m].reverse(); fila(M.map((s) => y(s, -13.2)), M.map((s) => y(s, -2.6)), EST.VELLA); fila(m.map((s) => y(s, 13.2)), m.map((s) => y(s, 2.6)), EST.VELLA); }
  }
  // entre la Via Augusta y Sant Antoni: villas bajas que no tapan el mar desde el paseo de arriba
  {
    const entre = (x, z) => { const p = T.project(x, z, _p); return p.lat > 0 && (p.s > Z.augusta[0] + 20 && p.s < Z.augusta[1] || p.s > Z.antoni[0] && p.s < Z.antoni[1] + 60); };
    const lim = (s) => P(s, 0).y + 0.3, h0 = 3.1, fh = 2.95;
    for (const off of [29, 50, 72, 95, 119, 144, 170]) for (let s = Z.antoni[0] + 12 + off % 9; s < Z.antoni[1] - 10; s += rnd(5, 13)) {
      const m = 1 + Math.floor(r() * 2.7), row = []; for (let j = 0; j < m; j++) { // de cara al mar, en grupitos
        const w = rnd(7, 11), d = rnd(8.5, 10.5), a = P(s, 0).hw + off + rnd(-1.5, 1.5), c = [[s, a], [s + w, a], [s, a - d], [s + w, a - d], [s + w / 2, a - d / 2]].map(([u, l]) => { const p = P(u, l); return [p.x, p.z]; }); s += w; const [A, B, A2, B2, C] = c;
        if (c.some((q) => !net(q[0], q[1], 2)) || !free(C[0], C[1], 4.4) || !entre(C[0], C[1]) || Math.hypot(B[0] - A[0], B[1] - A[1]) < 5) { row.push(null); continue; }
        const g = c.map((q) => ground(q[0], q[1])), y0 = Math.max(g[0], g[1], g[4]) + 0.05, alt = lim(s) - y0 - h0 - 1.8, n = Math.min(r() < 0.6 ? 2 : 3, 1 + Math.floor(alt / fh)); if (alt < 0) { row.push(null); continue; }
        row.push({ A, B, A2, B2, cx: C[0], cz: C[1], y0, peu: [Math.min(g[0], g[1]) - 0.5, Math.min(g[2], g[3], y0) - 0.5], n, h0, fh, wall: tria(ALTA), est: r() < 0.55 ? EST.VELLA : EST.BALCONS, fons: EST.VELLA, roof: r() < 0.75 ? 'teula' : 'terrat', detall: 1, llavor: Math.floor(r() * 256), top: y0 + h0 + (n - 1) * fh });
      }
      row.forEach((o, i) => { if (!o) return; O.casa({ ...o, tops: [row[i - 1]?.top ?? -1e3, row[i + 1]?.top ?? -1e3] }); ocupa.push(o); take(o.cx, o.cz, 6); });
    }
    for (let i = 0; i < 520; i++) { // huertos y jardines entre las casas, sin asomar por encima del paseo
      const s = rnd(Z.antoni[0] + 6, Z.antoni[1]), p = P(s, hw(s) + rnd(18, 185)), y = ground(p.x, p.z), q = r() < 0.3 ? ['xiprer', 8.6] : r() < 0.5 ? ['alzina_a', 5.2] : r() < 0.6 ? ['pi_b', 6.5] : ['oleander', 2.2], e = Math.min(1.1, (lim(s) + 1.5 - y) / q[1]); if (e < 0.5 || !te(q[0]) || !free(p.x, p.z, 1.6) || !entre(p.x, p.z) || !net(p.x, p.z, 1)) continue;
      k.put(q[0], p.x, p.z, { y: y - 0.1, ry: r() * 6.28, s: e * rnd(0.8, 1), tint: q[0] === 'oleander' ? undefined : tria(['#ffffff', '#e8f0d8', '#d8dcc0']), rad: 1.6, soft: true });
    }
  }
  // bloques modernos: al norte de la muralla y a poniente, cada vez mas simples
  {
    const bloc = (x, z, w, d, n, nivel, wall = tria(MODERNS)) => { const g = ground(x, z); if (g < 2.2) return; const t = Math.round(r() * 2) * Math.PI / 2 + 0.52, c = Math.cos(t), s = Math.sin(t), q = (u, v) => [x + c * u + s * v, z - s * u + c * v]; O.casa({ A: q(-w / 2, d / 2), B: q(w / 2, d / 2), A2: q(-w / 2, -d / 2), B2: q(w / 2, -d / 2), y0: g + 0.6, peu: [g - 5, g - 5], n, h0: 3.6, fh: 3, wall, llavor: Math.floor(r() * 256), est: EST.MODERN, fons: EST.MODERN, roof: 'terrat', detall: 0, nivel, nb: Math.round(w / 3.4) }); };
    for (let x = -720; x < 330; x += 58) for (let z = -690; z > -1000; z -= 62) { const X = x + rnd(-14, 14), W = z + rnd(-14, 14), p = T.project(X, W, _p); if (p.dist < 95 || p.lat < 0 && p.s > 640 && p.s < 2752 || dinsEix(X, W) && X < -250 && W > -880 || LL.keep(X, W, 20) || r() < 0.18) continue; if (X > 210 && W > -900) continue; bloc(X, W, rnd(18, 34), rnd(11, 14), Math.round(rnd(4, 9)), 1); }
    const k0 = MOVIL ? 1.5 : 1; for (let x = -2500; x < -780; x += 74 * k0) for (let z = -1500; z < 130; z += 78 * k0) { if (r() < 0.22 + 0.35 * (x < -1700)) continue; const X = x + rnd(-24, 24), W = z + rnd(-24, 24); bloc(X, W, rnd(20, 62), rnd(12, 17), Math.round(r() < 0.12 ? rnd(12, 17) : rnd(4, 9)), 2); }
    for (let x = -760; x < 700; x += 92 * k0) for (let z = -1050; z > -1900; z -= 96 * k0) { if (r() < 0.45 || x > 330 && z > -1400) continue; bloc(x + rnd(-30, 30), z + rnd(-30, 30), rnd(20, 56), rnd(12, 16), Math.round(rnd(4, 11)), 2); }
  }
  port(O, { rnd, T });
  // Rambla Nova: paseo central entre dos hileras de arboles, con una calzada a cada lado
  {
    const b0 = RAMBLA.b0 - 62, n = MOVIL ? 34 : 76, tira = (a0, a1, col, alt, est) => { const q = [a0, a1].map((a) => Array.from({ length: n + 1 }, (_, i) => { const [x, z] = mon(RAMBLA.a + a, b0 - i * 10); return [x, ground(x, z) + alt, z]; })); O.solera(q[0], q[1], 0, a1 - a0, col, 10, est); }, V_ = lin('#cdbfa6'), QT = [0.30, 0.30, 0.31];
    tira(-21.5, -15.4, V_, 0.16); tira(-15.4, -9.6, QT, 0.06, 0); tira(-9.6, 9.6, lin('#d6bb98'), 0.18); tira(9.6, 15.4, QT, 0.06, 0); tira(15.4, 21.5, V_, 0.16);
    { const m = [], a0 = -66, a1 = 58; for (const b of [b0 + 21, b0 + 1]) m.push(Array.from({ length: 13 }, (_, i) => { const [x, z] = mon(RAMBLA.a + a0 + (a1 - a0) * i / 12, b); return [x, ground(x, z) + 0.12, z]; })); O.solera(m[0], m[1], 0, 20, V_, (a1 - a0) / 12); }
    if (te('alzina_a')) for (let i = 0; i < (MOVIL ? 26 : 60); i++) for (const a of [-7.4, 7.4]) { const [x, z] = mon(RAMBLA.a + a, b0 - 8 - i * 8.5); field.add('alzina_a', x, ground(x, z) + 0.1, z, { ry: r() * 6.28, s: rnd(1.25, 1.55), tint: tria(['#e4f2c4', '#d6eab4', '#f2f7d8']) }); }
  }
  // calle con palmeras a cada lado de la via, al pie de los bloques que se ven desde el viaducto: sin ella nacian de la hierba
  {
    const eix = (x) => { let b = 1e9, q = 0; for (let z = 40; z < 110; z += 0.5) { const d = LL.via(x, z).d; if (d < b) { b = d; q = z; } } return q; }, n = 15, X = Array.from({ length: n + 1 }, (_, i) => -288 - i * 11.2), Zv = X.map((x) => (eix(x - 4) + eix(x) + eix(x + 4)) / 3), w = Math.hypot(X[n] - X[0], Zv[n] - Zv[0]), nx = (Zv[n] - Zv[0]) / w, nz = (X[0] - X[n]) / w;
    for (const c of [-1, 1]) {
      const fila = (d, alt = 0.14) => X.map((x, i) => { const a = x + nx * d * c, b = Zv[i] + nz * d * c; return [a, ground(a, b) + alt, b]; }), F = [fila(7.4), fila(8.4), fila(12.8), fila(14)], tira = (a, b, col) => O.solera(a, b, 0, 4, col, 11.2, 0); tira(F[0], F[1], lin('#cdbfa6')); tira(F[1], F[2], [0.34, 0.34, 0.35]); tira(F[2], F[3], lin('#cdbfa6'));
      if (te('palm_b')) fila(7.9, 0).forEach(([x, y, z], i) => { if (r() < 0.88) field.add(i % 4 === 3 ? 'palm_a' : 'palm_b', x, y, z, { ry: r() * 6.28, s: rnd(0.85, 1.1) }); take(x, z, 1.4); });
      if (te('ta_cotxe')) for (let i = 0; i < n; i++) if (r() < 0.5) { const p = F[2], a = p[i], b = p[i + 1], t = rnd(0.25, 0.75), x = a[0] + (b[0] - a[0]) * t - nx * c * 1.2, z = a[2] + (b[2] - a[2]) * t - nz * c * 1.2; field.add('ta_cotxe', x, ground(x, z) + 0.14, z, { ry: Math.atan2(b[0] - a[0], b[2] - a[2]) + (r() < 0.5 ? Math.PI : 0), cae: [(ground(x + 1.2, z) - ground(x - 1.2, z)) / 2.4, (ground(x, z + 1.2) - ground(x, z - 1.2)) / 2.4], tint: tria(['#d8d4c8', '#7d2a24', '#34506a', '#c9962e', '#3c4a40']) }); }
    }
  }
  for (const o of ocupa) if (o) take(o.cx, o.cz, 6.5);

  // quien se sale de la calzada no atraviesa las casas cercanas
  let caixes = 0;
  if (ctx.physics && ctx.RAPIER) { const F = O.llista.filter((c) => c.front), tapada = (c, p) => { const q = P(p.s, 0), n = Math.ceil(p.dist / 3); for (let i = 1; i < n; i++) { const x = q.x + (c.x - q.x) * i / n, z = q.z + (c.z - q.z) * i / n; if (F.some((f) => Math.hypot(f.x - x, f.z - z) < 6)) return true; } return false; }; // detras de una hilera no llega nadie
    for (const c of O.llista) { const p = T.project(c.x, c.z, _p); if (c.front || p.dist > 55 || c.nivel > 1 || tapada(c, p)) continue; caixes++; solids._add(ctx.RAPIER.ColliderDesc.cuboid(c.w / 2, (c.top - c.y) / 2, c.d / 2).setTranslation(c.x, (c.top + c.y) / 2, c.z).setRotation({ x: 0, y: Math.sin(c.ry / 2), z: 0, w: Math.cos(c.ry / 2) }), 'static', { name: 'casa' }); } }

  for (const m of MURALS) if (!m.fet) console.warn('[ciutat] mural sin pared:', m.nom); // las casas se han movido: hay que recolocarlo en tarragona_ciutat_dades.js
  const mat = materialCiutat(field.assets.materials); O.finish(field.root, mat); ciutat.compte = { cases: O.llista, tris: O.tris, malles: O.cel.size, caixes, ms: Math.round(performance.now() - t0) };
}
