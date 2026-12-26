// Composicion de Montserrat: orden de colocacion. Cada parte tiene su fichero; todas reciben el kit (props/kit.js) y ctx.
// El suelo (placa, solares, plataforma del cremallera...) lo define core/mapas/montserrat.js en LLOC.
import { createKit } from '../kit.js';
import { recinte } from './montserrat_recinte.js';
import { fites } from './montserrat_fites.js';
import { bosc, DRECERES } from './montserrat_bosc.js';
import { esllavissada } from './montserrat_esllavissada.js';

export function populate(ctx, parts) {
  const T = ctx.track, Z = T.ZONES, k = createKit(ctx, parts, { seed: 1881 }), { at, along, face, lio, pick, rnd, wrap, put, free } = k, hw = (s) => T.sample(wrap(s), 0, {}).hw;
  // rampas: antes que nada, reservan carrerilla y aterrizaje. Todas en media calzada y en recta: la otra media queda libre, y lejos de la trazada: pisadas con una rueda tiraban el coche al barranco
  k.rampAt('ramp_metal', T.START_S + 190, 5.2); k.rampAt('ramp_wood', 752, -3.4); k.rampAt('ramp_wood', 2372, 3.4); k.rampAt('ramp_wood', 3416, -4.2);
  esllavissada(k, 1901);
  // meta, gradas y publico, al pie de la placa
  k.portico(); k.salida({ lat: -15.4 });
  recinte(k, ctx); fites(k, ctx);

  // ------------------------------------------------------------------ rotulos: de cara al que llega
  /** Sitio llano al nivel de la calzada (ni pared ni vacio) cerca de s: { s, l } o null. ample: medio ancho de lo que se apoya. */
  const pla = (s, side, off, ample = 1) => {
    for (const ds of [0, 5, -5, 10, -10, 16, -16, 24, -24, 34]) for (const o of [off, off - 0.7]) { const t = wrap(s + ds), l = side * (hw(t) + o); if (T.inRange(t, Z.tunel, 6) || T.inRange(t, Z.puente, 2)) continue; let be = true; for (const [a, b] of [[0, 0], [ample, 0], [-ample, 0], [0, ample], [0, -ample * 0.7]]) { const q = T.sample(wrap(t + a), l + side * b, {}); if (Math.abs(k.surf(q.x, q.z) - q.y) > 0.55 || (T.LLOC.drecera(q.x, q.z)?.d ?? 99) < 4 || !free(q.x, q.z, 0.4)) be = false; } if (be) return { s: t, l }; }
    return null;
  };
  const cartell = (kind, s, side, off, gir = 0.12) => { const p = pla(s, side, off, kind === 'retol_parc' ? 1 : 0.6); if (p) at(kind, p.s, p.l, { ry: along(p.s) + Math.PI + side * gir, rad: 1 }); };
  cartell('retol_pobles', 548, 1, 2.6); cartell('retol_parc', 612, 1, 3.4, 0.3); cartell('retol_cecilia', 1196, 1, 2.6); cartell('retol_cova', 2462, 1, 2.5); cartell('retol_monestir', 2898, 1, 2.7); cartell('retol_miquel', 3262, 1, 2.6); cartell('retol_parc', 3214, 1, 3.4, 0.3);
  for (const s of [586, 1010, 1238, 1752, 2090, 2440, 2664, 3190, 3376]) cartell('fita_bp', s, 1, 1.9);
  for (const [s, q] of [[676, 'sign_30'], [1062, 'sign_30'], [1318, 'sign_zombi'], [1556, 'sign_30'], [1846, 'sign_zombi'], [2476, 'sign_30'], [3030, 'sign_30'], [3300, 'sign_zombi']]) cartell(q, s, 1, 1.9, 0);
  for (const [s, side, a] of [[1360, -1, 2], [1672, -1, 6]]) { const p = pla(s, side, 6.4, 2.4); if (p) at('billboard', p.s, p.l, { ry: along(p.s) + Math.PI + side * 0.42, a, rad: 3.4, dy: -0.2 }); } // solo el desguace y el gran premio: los demas son de playa o bromean con lo sagrado

  // ------------------------------------------------------------------ coches quemados y trastos
  const mudats = []; for (const [q, s, side, off, a] of [['car_wreck', 640, 1, 2.6, 0.5], ['van_wreck', 884, -1, 2.9, 0.25], ['car_wreck', 1034, 1, 2.6, 2.5], ['car_wreck', 1262, 1, 2.7, 0.4], ['car_wreck', 1484, 1, 2.5, 1.0], ['van_wreck', 1706, 1, 2.8, 0.3], ['car_wreck', 1800, 1, 2.6, 2.2], ['car_wreck', 2058, 1, 2.5, 0.2], ['van_wreck', 2514, 1, 2.9, 0.4], ['car_wreck', 2640, 1, 2.6, 0.8], ['car_wreck', 3188, 1, 2.6, 0.5], ['car_wreck', 3352, -1, 2.6, 0.3]]) { const p = pla(s, side, off, 1.8) ?? { s, l: side * (hw(s) + off) }, tint = pick(['#8a2a20', '#355a78', '#a8894a', '#777', '#5d6b52']); if (k.railed(p.s, side)) { const w = T.sample(p.s, p.l, {}); k.take(w.x, w.z, 2.6); mudats.push([q, s, -side, a, tint]); } else at(q, p.s, p.l, { ry: along(p.s) + a, rad: 2.6, tint }); }
  for (const [s, side, q] of [[600, 1, 0], [668, -1, 2], [820, 1, 3], [930, -1, 1], [1050, -1, 0], [1216, 1, 3], [1240, -1, 2], [1468, 1, 0], [1512, -1, 1], [1660, 1, 3], [1764, -1, 0], [1826, 1, 1], [1986, -1, 2], [2076, 1, 0], [2128, -1, 3], [2432, 1, 1], [2500, 1, 0], [2612, -1, 3], [2930, 1, 2], [3176, 1, 0], [3254, -1, 1], [3330, 1, 3], [3444, 1, 0]]) lio(s, side, q);

  // ------------------------------------------------------------------ curvas: neumaticos y pacas por fuera, y paneles blancos y azules
  const salta = (s) => T.inRange(s, Z.plaza, 8) || T.inRange(s, Z.puente, 6) || T.inRange(s, Z.tunel, 14), boca = (x, z) => DRECERES.some((d) => [d[0], d.at(-1)].some(([a, b]) => Math.hypot(a - x, b - z) < 17)); // boca de un atajo: sin barrera
  for (let i = 0, s = Z.plaza[1] + 20; s < T.LENGTH - 24; s += 2.75, i++) {
    const p = T.sample(s, 0, {}); if (salta(s) || Math.abs(p.k) < 0.0085) continue; const out = p.k > 0 ? -1 : 1, rail = k.railed(s, out), q = T.sample(s, out * (p.hw + (rail ? 0.95 : 2.2)), {}); if (boca(q.x, q.z)) continue;
    if ((!rail || Math.abs(p.k) > 0.0115 && i % 13 < 8) && free(q.x, q.z, 0.9)) { const paca = i % 9 > 6; put(paca ? 'hay' : 'tires', q.x, q.z, { ry: face(s, -out), rad: 1 }); } // con barrera, tandas arrimadas a ella por delante
    if (i % 4 === 0) at(out > 0 ? 'xebro_i' : 'xebro', s, out * (p.hw + (rail ? 2.3 : 3.7)), { ry: along(s) + Math.PI, rad: 0.5 });
  }
  const fites0 = []; // bocas de los atajos: dos pilas de neumaticos y una valla rota, como quien ya ha pasado por ahi
  for (const d of DRECERES) for (const [a, b] of [[d[0], d[1]], [d.at(-1), d.at(-2)]]) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = (b[0] - a[0]) / l, v = (b[1] - a[1]) / l, m = T.project(a[0], a[1], {}).hw + 4.6; for (const e of [-1, 1]) { const x = a[0] + u * m - v * e * 6.2, z = a[1] + v * m + u * e * 6.2; if (T.project(x, z, {}).dist > m - 2.4 && free(x, z, 0.8)) { k.take(x, z, 1); k.take(x - v * e * 1.9 + u, z + u * e * 1.9 + v, 0.6); fites0.push(rnd(0, 6)); } } } // aqui solo el hueco (el trazado del camino se afino despues); las pilas, abajo, a los lados del camino de verdad
  bosc(k, ctx);
  for (const d of T.LLOC.dreceres) for (const [i, j] of [[d.i0, d.i0 + 3], [d.i1, d.i1 - 3]]) { const [a, b] = [d.pts[i], d.pts[j]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = (b[0] - a[0]) / l, v = (b[1] - a[1]) / l; for (const e of [-1, 1]) for (const f of [2.5, 3.5, 4.5, 5.5]) { const w = d.half + f, x = a[0] + u - v * e * w, z = a[1] + v + u * e * w, p = T.project(x, z, {}); if ((T.LLOC.drecera(x, z)?.d ?? 9) < 1.6 || p.dist < p.hw + 2.3 || Math.abs(k.surf(x, z) - a[2]) > 0.9 || !free(x, z, 0.4)) continue; put('tires', x, z, { ry: Math.atan2(u, v), rad: 1 }); put(e > 0 ? 'cone' : 'fence', x - v * e * 1.9 + u, z + u * e * 1.9 + v, { ry: fites0.pop() ?? 1, rad: 0.6 }); break; } }
  for (const [q, s, side, a, tint] of mudats) { const p = pla(s, side, 2.5, 1.8); if (p) at(q, p.s, p.l, { ry: along(p.s) - a, rad: 2.6, tint }); } // con quitamiedos no caben: se montaban encima. Van al lado del monte, cuando el bosque ya esta
  return k.finish();
}
