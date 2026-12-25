// Composicion del mundo: que va en cada sitio. Determinista (rng con semilla). s = avance por la pista, lat = lateral (+ = derecha).
import * as THREE from 'three';
import { rng, fbm, smoothstep } from '../../core/noise.js';
import { GeoBuilder } from './instancer.js';
import { LAYER as L, TILE } from './assets.js';
import { Buildings } from './buildings.js';
import { SPEC } from './destruct.js';
import { MOVIL } from '../../core/device.js';
import { COLLIDERS, nucli, punta } from './sitges.js';

// solidos: 'cyl', radio, alto  |  'box', hx, hy, hz (semiejes)
const SOLID = {
  palm_a: ['cyl', 0.24, 9], palm_e: ['cyl', 0.24, 7], palm_b: ['cyl', 0.32, 6], palm_c: ['cyl', 0.24, 5], pine_a: ['cyl', 0.26, 5], pine_b: ['cyl', 0.26, 4], cypress: ['cyl', 0.3, 6],
  rock_a: ['cyl', 0.95, 1], rock_b: ['cyl', 0.85, 1.7], rock_c: ['cyl', 1.2, 1], boat_wreck: ['box', 1.6, 1.4, 3.2], rowboat: ['box', 0.8, 0.5, 2.3], pedalo: ['box', 0.8, 0.5, 1.4], lifeguard: ['box', 1.3, 2.2, 1.3],
  chiringuito: ['box', 5.2, 1.7, 3.8], kiosk: ['cyl', 1.55, 3.4], busstop: ['box', 2.0, 1.3, 0.55], billboard: ['box', 3.4, 2.6, 0.3], grandstand: ['box', 6.2, 2.4, 2.9], jersey: ['box', 1.5, 0.42, 0.28],
};
const PALETAS = [['#c8312b', '#f3ece0'], ['#1d6f8c', '#f3ece0'], ['#e3a324', '#f3ece0'], ['#2f7f5b', '#f6e7b0'], ['#d8578a', '#f3ece0'], ['#e0662b', '#fff2d8']];
const VIENTO = Math.atan2(0.65, -0.75); // giro con el que el +X local de una bandera mira a sotavento (uWind en assets.js)
const TELAS = ['#d23f33', '#2b78a0', '#efb83a', '#3c9a78', '#e27aa4', '#f1ede2', '#6a4fa0', '#e8772f'];
const MUROS = ['#f6f2e8', '#f3e2c2', '#fbf9f3', '#efcfa4', '#f7f4ec', '#f4e9cf', '#f9f6ef', '#ecc3a2', '#f8f0dc']; // blancos y cremas de Sitges, con algun ocre

export function populate(ctx, { field, solids, destruct, landmarks }) {
  const T = ctx.track, Z = T.ZONES, wrap = T.wrapS, r = rng(90210), rnd = (a, b) => a + (b - a) * r(), pick = (a) => a[Math.floor(r() * a.length)];
  const _s = {}, ground = ctx.terrain?.groundHeight ?? T.heightAt, surf = ctx.terrain ? (x, z) => { const p = T.project(x, z, _s); return p.dist > p.hw + 7.5 ? ground(x, z) : ctx.terrain.surfaceHeight(x, z); } /* lejos de la calzada, el suelo que se dibuja */ : ((x, z) => { const p = T.project(x, z), sw = T.sidewalk(p.s)[p.lat < 0 ? 0 : 1], a = Math.abs(p.lat); return a <= p.hw ? p.y : a <= p.hw + sw ? p.y + 0.12 : T.heightAt(x, z); });
  const gaps = ctx.terrain?.beachGaps ?? Array.from({ length: 10 }, (_, i) => ({ s: wrap(Z.paseo[0] + 36 + i * 70), w: 13 })), cross = ctx.terrain?.crosswalks ?? [], rails = ctx.terrain?.rails ?? [];
  const ramps = [], deco = new GeoBuilder(), chunks = [deco];
  for (const k of ['plank', 'palm_stump', 'pine_stump']) field.kind(k);

  // ---- ocupacion: circulos en una rejilla
  const occ = new Map(), OC = 6;
  const take = (x, z, rad) => { for (let i = Math.floor((x - rad) / OC); i <= Math.floor((x + rad) / OC); i++) for (let j = Math.floor((z - rad) / OC); j <= Math.floor((z + rad) / OC); j++) { const k = i * 100003 + j; let a = occ.get(k); if (!a) occ.set(k, (a = [])); a.push(x, z, rad); } };
  const free = (x, z, rad) => { for (let i = Math.floor((x - rad) / OC); i <= Math.floor((x + rad) / OC); i++) for (let j = Math.floor((z - rad) / OC); j <= Math.floor((z + rad) / OC); j++) { const a = occ.get(i * 100003 + j); if (a) for (let k = 0; k < a.length; k += 3) if (Math.hypot(a[k] - x, a[k + 1] - z) < a[k + 2] + rad) return false; } return true; };

  const face = (s, side) => { const p = T.sample(s, 0, {}); return Math.atan2(p.rx * side, p.rz * side); }, along = (s) => T.sample(s, 0, {}).heading;
  /** Coloca en mundo. o: ry, s, tint, a, y, dy, rad (ocupacion), soft (no registra rotura) */
  function put(kind, x, z, o = {}) {
    const y = (o.y ?? surf(x, z)) + (o.dy ?? 0), sc = Array.isArray(o.s) ? o.s[0] : o.s ?? 1, h = field.add(kind, x, y, z, o); if (!h) return null;
    if (o.rad) take(x, z, o.rad);
    const d = SPEC[kind] && !o.soft ? destruct.register(kind, x, y, z, h, o) : null; if (d?.spec.keep) solids.obstacles.push({ x, z, r: 1.6, kind }); // se puede empujar, pero la IA lo rodea
    if (SOLID[kind] && !o.soft) { const [t, a, b, c] = SOLID[kind]; if (t === 'cyl') { const col = solids.cyl(x, y - 0.3, z, a * sc, b * sc, kind); if (d) d.col = col; } else solids.box(x, y + b * sc, z, a * sc, b * sc, c * sc, o.ry ?? 0, 'static', kind); }
    return h;
  }
  const at = (kind, s, lat, o = {}) => { const p = T.sample(wrap(s), lat, {}); return put(kind, p.x, p.z, o); };
  const nearCross = (s, d) => cross.some((c) => Math.abs(wrap(s - c + 1420) - 1420) < d), nearGap = (s, d) => gaps.some((g) => Math.abs(wrap(s - g.s + 1420) - 1420) < g.w / 2 + d);

  // pasillos de los huecos del murete: la IA y quien juega entran y salen en diagonal (racingLine.js, beachLat); 4 m libres desde 14 m antes hasta 25 m despues, en los dos sentidos
  const paseoFin = wrap(Z.paseo[1] - Z.paseo[0]);
  for (const g of gaps) { const hw = T.sample(g.s, 0, {}).hw; for (let d = -14; d <= 26; d += 1.5) for (const [s, k] of [[g.s + d, 3.5], [g.s - d, -4]]) { const u = wrap(s - Z.paseo[0]), lat = Math.min(hw + 8.1 + 0.42 * (d + k), hw + 17); if (lat < hw + 2.4 || u > paseoFin) continue; const p = T.sample(wrap(s), lat, {}); take(p.x, p.z, 2.1); } }

  function ramp(kind, x, z, ry, y) {
    const [Lr, W, H, lip] = { ramp_wood: [6, 4.2, 1.15, 0], ramp_metal: [7, 4.6, 1.5, 0], ramp_big: [15, 8, 3.6, 0.15] }[kind]; y ??= surf(x, z) - 0.04;
    field.add(kind, x, y, z, { ry }); solids.ramp(x, y, z, ry, Lr, W, (t) => H * (t ** 1.35 * (1 + lip) - lip * t ** 3)); ramps.push({ kind, x, y, z, heading: ry, length: Lr, width: W, height: H });
    const dx = Math.sin(ry), dz = Math.cos(ry); for (let d = -22; d < Lr + 34; d += 3.5) take(x + dx * d, z + dz * d, W / 2 + 1.2); // carrerilla y aterrizaje despejados
  }
  const guirnalda = (a, b, sag, n = 9) => { deco.cable(a, b, sag, 0.012, L.rubber, [0.25, 0.25, 0.25], n, (x, y, z, i) => { if (i === 0 || i === n) return; deco.frame(x, y - 0.09, z, 0); const c = [[1, 0.62, 0.25], [1, 0.3, 0.16], [0.4, 0.8, 0.5], [1, 0.75, 0.4]][i % 4], q = 0.055, w = [[q, 0], [0, q], [-q, 0], [0, -q]]; for (let k = 0; k < 4; k++) { const u = w[(k + 1) % 4], v = w[k]; deco.quad([u[0], 0, u[1]], [v[0], 0, v[1]], [0, 0.07, 0], [0, 0.07, 0], L.gloss, 1, c, { em: 5 }); deco.quad([v[0], 0, v[1]], [u[0], 0, u[1]], [0, -0.09, 0], [0, -0.09, 0], L.gloss, 1, c, { em: 5 }); } deco.frame(0, 0, 0, 0); }); };

  // ================================================================== RAMPAS (antes que nada: reservan sitio)
  const rampAt = (kind, s, lat, turn = 0) => { const p = T.sample(wrap(s), lat, {}); ramp(kind, p.x, p.z, p.heading + turn); };
  rampAt('ramp_metal', 232, 11.4); rampAt('ramp_wood', 330, 36, 0.05); rampAt('ramp_big', 408, 40); rampAt('ramp_wood', 2790, 34); rampAt('ramp_metal', 468, 34, -0.04);
  rampAt('ramp_wood', 1045, 10.2); rampAt('ramp_metal', 2700, 10.6);

  // ================================================================== PASEO
  const P0 = Z.paseo[0], PL = wrap(Z.paseo[1] - P0), S0 = T.START_S;
  const edif = new Buildings(field, solids, (x, z) => ground(x, z));
  punta(ctx, { field, solids, edif, put, take, ground }); // la iglesia y lo que la rodea van primero: reservan el extremo este
  // portico de salida y gradas
  { const p = T.sample(S0, 0, {}), ry = p.heading; put('gantry', p.x, p.z, { ry, y: p.y, soft: true }); for (const s of [-1, 1]) { const q = T.sample(S0, s * 10.6, {}); solids.box(q.x, q.y + 3, q.z, 0.5, 3.2, 0.7, ry, 'static', 'gantry'); take(q.x, q.z, 1.4); } }
  // publico: ~36 por grada, de pie o sentados segun la postura del modelo; botan con el shader (aTint.a = 2 de pie, 3 sentado)
  let nadie = 0; const NADA = { add() {} };
  const gente = []; const publico = (gx, gy, gz, ry) => {
    const c = Math.cos(ry), q = Math.sin(ry), W = (a, b) => [gx + c * a + q * b, gz - q * a + c * b]; gente.push({ x: gx, y: gy + 2, z: gz });
    for (let row = 0; row < 6; row++) for (let j = 0; j < 20; j++) {
      if (r() > (row === 0 ? 0.2 : 0.36)) continue; const k = 'abcdef'[Math.floor(r() * 6)], sit = k === 'd' || k === 'f', y = gy + 0.7 + row * 0.45, z = 2.4 - row * 0.82, a = -5.55 + j * 0.584, [x, zz] = W(a, sit ? z - 0.12 : z + 0.2);
      const here = !MOVIL || nadie++ % 5 < 3; // en el movil, tres de cada cinco; los sorteos son los mismos para que lo demas no cambie de sitio
      (here ? field : NADA).add('crowd_' + k, x, y + (sit ? 0.05 : 0), zz, { ry: ry + rnd(-0.4, 0.4), s: rnd(0.93, 1.05), a: sit ? 3 : 2, tint: pick(['#ffffff', '#ffffff', '#e9d9c4', '#cfdfe2', '#e8c9c0']) });
      if (!sit && r() < 0.16 && j > 1 && j < 18) { const [px, pz] = W(a, z + 0.52); (here ? field : NADA).add('pancarta', px, y + 1.72, pz, { ry: ry + rnd(-0.1, 0.1), rz: rnd(-0.07, 0.07), a: Math.floor(r() * 8) }); }
    }
  };
  const graderio = []; for (let i = -2; i <= 1; i++) { const s = S0 - 16 + i * 14.2; graderio.push(s); const p = T.sample(wrap(s), -16.6, {}), x = p.x, z = p.z; put('grandstand', x, z, { ry: face(wrap(s), 1), y: T.sample(wrap(s), 0, {}).y + 0.05, rad: 6 }); publico(x, T.sample(wrap(s), 0, {}).y + 0.05, z, face(wrap(s), 1)); }
  for (let i = 0; i < 14; i++) { const s = S0 - 54 + i * 6; if (!nearCross(s, 3)) at(i % 5 === 3 ? 'flagpole_half' : 'flagbanner', s, -12.5, { ry: VIENTO + rnd(-0.35, 0.35), a: i % 5 === 3 ? i % 4 : (i * 3) % 8, rad: 0.4 }); }
  for (let i = 0; i < 12; i++) { const s = S0 - 40 + i * 3.6; if (!nearCross(s, 3)) at('fence', s, -10.2, { ry: face(wrap(s), 1), rad: 0.5 }); }
  for (const l of [-11.8, 12.6]) for (const d of [-3, 3.2]) at('speaker', S0 + d, l, { ry: face(S0, l < 0 ? 1 : -1), rad: 0.6 });
  for (let i = 0; i < 5; i++) at('tires', S0 + 6 + i * 2.75, -10.4, { ry: face(S0, 1), rad: 1 });

  // casas y hoteles en primera linea, seguidos, y el nucleo antiguo detras
  {
    const libre = (a, b) => wrap(a - (S0 - 62) + 1420) - 1420 > 86 || wrap(b - (S0 - 62) + 1420) - 1420 < 0; let u = 10, n = 0, last = -1; const estilos = ['clasico', 'arcos', 'moderno', 'clasico', 'arcos'];
    while (u < PL - 18) {
      let nb = 4 + Math.floor(r() * 4), w = nb * 3.6, s = wrap(P0 + u + w / 2); if (!libre(wrap(P0 + u), wrap(P0 + u + w))) { u += 6; continue; }
      let st = Math.floor(r() * 5); if (st === last) st = (st + 1) % 5; last = st; const style = estilos[st], floors = style === 'arcos' ? 3 + Math.floor(r() * 2) : style === 'moderno' ? 4 + Math.floor(r() * 2.3) : 3 + Math.floor(r() * 2.6), nd = 3 + Math.floor(r() * 2);
      const p0 = T.sample(s, 0, {}), y = p0.y + 0.16, p = T.sample(s, -15.4, {}), hotel = nb > 4 && r() < 0.7;
      const b = edif.make({ x: p.x, z: p.z, ry: face(s, 1), nb, nd, floors, style, y, wall: style === 'moderno' ? pick(['#f3f0e8', '#ece4d6', '#dfe6e4']) : MUROS[(n * 4 + 1) % MUROS.length], seed: 700 + n * 13, hotel, rail: style === 'moderno' ? pick(['b_glass', 'b_solid']) : pick(['b_rail', 'b_solid', 'b_rail']), roof: style === 'arcos' ? 'teja' : 'plana', sign: hotel ? pick([4, 4, 8, 11]) : null });
      take(b.cx, b.cz, Math.hypot(b.w, b.d) / 2 - 1); const G = edif.chunk(b.cx, b.cz).frame(p.x, 0, p.z, face(s, 1)); G.box(0, y - 0.72, 1.35, w + 3, 1.36, 2.7, L.tilefloor, TILE[L.tilefloor], [0.95, 0.9, 0.84], 'xXZY');
      // terraza del bajo
      for (let i = 0; i < nb; i++) { if (r() < 0.4) { const q = b.world((i - (nb - 1) / 2) * 3.6, b.d / 2 + 2.3); put('table', q[0], q[1], { rad: 0.5 }); for (const a of [0.4, 3.5]) put('chair', q[0] + Math.sin(a) * 0.75, q[1] + Math.cos(a) * 0.75, { ry: a + Math.PI, tint: pick(['#ffffff', '#c23b2a', '#1c6f78']) }); } else if (r() < 0.45) { const q = b.world((i - nb / 2) * 3.6, b.d / 2 + 0.7); put('pot', q[0], q[1], { s: rnd(1, 1.5), ry: r() * 6 }); } }
      n++; const g = r() < 0.16 ? rnd(6, 9) : 0.04; if (g > 5) { const q = T.sample(wrap(P0 + u + w + g / 2), -19, {}); put(pick(['palm_b', 'palm_c', 'cypress']), q.x, q.z, { ry: r() * 6, s: rnd(0.85, 1.1), rad: 1.5 }); } u += w + g;
    }
    { // al otro lado de la carretera, frente a la Punta, sigue la hilera de casas
      let s = 604, i = 0; while (s < 646) { const nb = [3, 2, 3, 2][i % 4], w = nb * 3.6, m = s + w / 2, p = T.sample(m, m < 620 ? -15.4 : -13.2, {}), b = edif.make({ x: p.x, z: p.z, ry: face(m, 1), nb, nd: 3, floors: [3, 4, 3, 3][i % 4], style: 'pueblo', y: T.sample(m, 0, {}).y + 0.14, wall: ['#fbf8f1', '#f4e3bd', '#f7f3ea', '#f1cfac'][i % 4], seed: 5400 + i * 19, roof: i % 2 ? 'teja' : 'azotea', socle: [null, '#2f64a0', '#8a8f86'][i % 3] }); take(b.cx, b.cz, 7.5); s += w + 0.02; i++; }
    }
    nucli(ctx, { solids, edif, take, free, ground });
  }
  // aceras: palmeras y farolas alternas, bancos, papeleras, maceteros...
  const puntosGuirnalda = [];
  for (let i = 0, u = 6; u < PL - 4; i++, u += 12) {
    const s = wrap(P0 + u), h = along(s), okS = (d) => !nearCross(s, d), sea = face(s, 1), land = face(s, -1);
    const spot = (lat, rad) => { const p = T.sample(s, lat, {}); return free(p.x, p.z, rad); }, grid = Math.abs(wrap(s - S0 + 1420) - 1420) < 9;
    if (i % 2 === 0) { // farolas
      if (okS(2) && !grid) { if (spot(9.3, 0.3)) at('sg_fanal', s, 9.3, { ry: sea + Math.PI / 2, rad: 0.5 }); if (spot(-9.3, 0.3)) at('sg_fanal', s + 6, -9.3, { ry: sea + Math.PI / 2, rad: 0.5 }); }
    } else if (okS(3) && spot(-9.6, 0.6) && !grid) at(r() < 0.4 ? 'palm_e' : 'palm_a', s + 6, -9.6, { ry: r() * 6, s: rnd(0.88, 1.16), rad: 0.8 });
    // las del lado del mar van en la arena, detras del murete: un coche que resbala por el no tiene donde clavarse
    const lp = nearGap(s, 6) ? 17.3 : 15.9; if (!nearGap(s, 1) && spot(lp, 0.5)) { const k = i % 3 === 0 ? 'palm_b' : r() < 0.42 ? 'palm_e' : 'palm_a', q = T.sample(s, lp, {}), y = ground(q.x, q.z) - 0.05; put(k, q.x, q.z, { y, ry: r() * 6, s: rnd(0.88, 1.14), rad: 0.8 }); puntosGuirnalda.push([i, q.x, y + 4.9, q.z]); for (let j = 0; j < 3; j++) { const t = r() * 6; field.add('grass_dune', q.x + Math.sin(t) * 0.6, y, q.z + Math.cos(t) * 0.6, { ry: t, s: rnd(0.6, 1) }); } }
    if (!nearGap(s + 4, 2) && spot(12.6, 1)) { const q = r(); if (q < 0.55) { at('bench', s + 4, 13.4, { ry: sea, rad: 1 }); if (r() < 0.6) at('bin', s + 5.8, 13.4, { rad: 0.4, ry: r() * 6 }); } else if (q < 0.72) at('planter', s + 4, 12.9, { ry: h, rad: 0.9 }); else if (q < 0.8) at('phone', s + 4, 13.2, { ry: land, rad: 0.7 }); else if (q < 0.9) at('surfrack', s + 4, 13.3, { ry: land, rad: 1.8, tint: pick(TELAS) }); }
    if (okS(3) && spot(-12.2, 0.8) && r() < 0.5) at(r() < 0.6 ? 'planter' : 'bench', s + 2, -12, { ry: r() < 0.5 ? h : sea, rad: 0.8 });
    if (okS(2) && r() < 0.35 && spot(-9.2, 0.3)) at('bin', s + 3, -9.2, { rad: 0.4 });
    if (i % 7 === 3 && spot(-11, 1.8) && okS(5)) at('busstop', s + 5, -11.9, { ry: sea, rad: 2.2 });
  }
  for (let i = 1; i < puntosGuirnalda.length; i++) { const a = puntosGuirnalda[i - 1], b = puntosGuirnalda[i]; if (b[0] - a[0] === 1 && !(b[0] % 9 === 0)) guirnalda(a.slice(1), b.slice(1), 1.05, 11); }
  for (const g of gaps) for (const d of [-1, 1]) for (let k = 0; k < 2; k++) at('bollard', g.s + d * (g.w / 2 - 0.4 - k * 1.5), 14.6, { rad: 0.2 });
  for (const s of cross) if (T.inRange(s, Z.paseo)) for (const l of [-9, 9]) at('trafficlight', s + (l < 0 ? -3.4 : 3.4), l, { ry: along(s) + (l < 0 ? Math.PI : 0), rad: 0.4 });
  for (const [u, l] of [[62, 11.6], [205, 12], [330, 12], [468, 11.8], [640, 12]]) { const s = wrap(P0 + u), p = T.sample(s, l, {}); if (free(p.x, p.z, 1.8)) put('kiosk', p.x, p.z, { ry: face(s, -1), tint: pick(TELAS), rad: 2.4 }); }
  [[86, 17.5], [262, 17.8], [398, 17.6], [520, 17.5]].forEach(([u, l], i) => { let s = wrap(P0 + u); for (let k = 1; k < 9; k++) { const p = T.sample(s, l, {}); if (free(p.x, p.z, 3.2)) break; s = wrap(P0 + u + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 4); } at('billboard', s, l, { ry: along(s) + Math.PI + 0.55, a: i % 8, rad: 3, dy: -0.1 }); });
  for (const [s, l] of [[2760, -9.1], [150, 9], [340, -9.1], [505, 9]]) at(pick(['sign_30', 'sign_zombi', 'sign_shark']), s, l, { ry: along(s) + Math.PI, rad: 0.3 });
  // caos suelto en los bordes
  const lio = (s, side, kind) => { // los barriles rojos, a 2,5 m o mas del asfalto y como mucho dos juntos
    const hw = T.sample(wrap(s), 0, {}).hw, lejos = T.inRange(wrap(s), Z.pueblo) ? 2.55 : 2.7; if (nearCross(s, 4) || Math.abs(wrap(s - S0 + 1470) - 1420) < 75) return;
    const o = (ds, dl, k, x = {}) => { const p = T.sample(wrap(s + ds), side * (hw + dl), {}); if (free(p.x, p.z, 0.25)) put(k, p.x, p.z, { ry: r() * 6.28, rad: 0.3, ...x }); };
    if (kind === 0) { const n = 3 + Math.floor(r() * 3); for (let i = 0; i < n; i++) o((i - n / 2) * 0.85 + rnd(-0.15, 0.15), lejos + rnd(0, 0.45), i < 2 ? 'barrel' : r() < 0.7 ? 'barrel_blue' : 'crate'); }
    else if (kind === 1) { o(0, 0.7, 'crate'); o(1.0, 0.6, 'crate'); o(0.45, 1.6, 'crate'); const p = T.sample(wrap(s + 0.5), side * (hw + 0.7), {}); put('crate', p.x, p.z, { ry: r(), dy: 0.9 }); if (r() < 0.6) o(-1.4, 1, 'pallet'); }
    else if (kind === 2) { const n = 6; for (let i = 0; i < n; i++) o(i * 2.4, -1.1 - i * 0.12, 'cone', { ry: 0 }); o(7, 0.6, 'roadblock', { ry: along(wrap(s)) + Math.PI }); o(9.5, 0.7, 'barrel_blue'); o(4, 0.8, 'fence', { ry: face(wrap(s), side) }); }
    else { o(0, lejos, 'barrel'); o(0.9, lejos + 0.2, 'barrel'); o(-1.1, lejos + 0.2, 'crate'); o(2.2, 0.7, 'hay'); o(3.5, 0.8, 'hay'); }
  };
  for (const [s, d, k] of [[356, 1, 0], [176, -1, 2], [214, 1, 1], [276, -1, 0], [300, 1, 3], [372, -1, 1], [436, 1, 0], [478, -1, 3], [532, 1, 2], [590, -1, 0], [2748, 1, 1], [2772, -1, 0]]) lio(s, d, k);

  // ================================================================== PLAYA
  const agua = (x, z) => T.coastZ(x) - z; // metros hasta la orilla
  // edificios de playa primero
  { const s = 402, p = T.sample(s, 26, {}); void p; }
  for (const [s, l, ry] of [[171, 25, 0], [521, 24.5, 0]]) {
    const p = T.sample(s, l, {}), x = p.x, z = p.z, f = face(s, -1) + ry, y = Math.max(ground(x - 4, z), ground(x + 4, z), ground(x, z)); put('chiringuito', x, z, { ry: f, y, rad: 6.5 });
    const W = (a, b) => { const c = Math.cos(f), q = Math.sin(f); return [x + c * a + q * b, z - q * a + c * b]; };
    const postes = [[-9.4, 5.2], [-9.4, -5], [9.4, 5.2], [9.4, -5]].map(([a, b]) => { const [px, pz] = W(a, b), py = ground(px, pz); deco.frame(px, py, pz, 0); deco.box(0, 1.5, 0, 0.12, 3.6, 0.12, L.planks, 1, [0.7, 0.55, 0.4]); solids.cyl(px, py, pz, 0.1, 3, 'poste'); return [px, py + 3.2, pz]; });
    const top = [[-5, 4.0], [-5, -3], [5, 4.0], [5, -3]].map(([a, b]) => { const [px, pz] = W(a, b); return [px, y + 3.0, pz]; });
    for (let i = 0; i < 4; i++) guirnalda(top[i], postes[i], 0.5, 9); guirnalda(postes[0], postes[1], 0.7, 11); guirnalda(postes[2], postes[3], 0.7, 11); guirnalda(top[0], postes[1], 0.6, 10); guirnalda(top[2], postes[3], 0.6, 10);
    for (const side of [-1, 1]) for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const [px, pz] = W(side * (6.6 + i * 2.6), -3.4 + j * 3.3); if (!free(px, pz, 0) && i) continue; put('table', px, pz, { rad: 0.6 }); if ((i + j) % 2 === 0) put('parasol_big', px + 0.02, pz, { ry: r() }); for (let k = 0; k < 3; k++) { const a = k * 2.1 + r(); put('chair', px + Math.sin(a) * 0.85, pz + Math.cos(a) * 0.85, { ry: a + Math.PI + (r() - 0.5) * 0.5, tint: side < 0 ? '#c8312b' : '#f2ede0' }); } }
    for (let i = 0; i < 4; i++) { const [px, pz] = W(-3 + i * 1.6, -4.8); put(r() < 0.5 ? 'bottle_crate' : 'barrel_blue', px, pz, { ry: r() * 6 }); } const [sx, sz] = W(-13.5, 3); put('surfrack', sx, sz, { ry: f, tint: pick(TELAS), rad: 2 }); take(...W(-8, 0), 3.4); take(...W(8, 0), 3.4); const [bx, bz] = W(3, 9.5); if (free(bx, bz, 0.6)) put('palm_c', bx, bz, { ry: 1, rad: 1.4 });
  }
  for (let i = 0; i < gaps.length; i++) { // pasarelas de tablas hacia el agua
    const g = gaps[i], h = along(g.s); for (let l = 17; l < 60; l += 3) { const p = T.sample(g.s, l, {}), x = p.x, z = p.z; if (agua(x, z) < 9 || !free(x, z, 0.8)) continue; field.add('footwalk', x, ground(x, z) + 0.02, z, { ry: h + Math.PI / 2, rx: Math.atan2(ground(p.x, p.z) - ground(x + p.rx * 1.5, z + p.rz * 1.5), 1.5) * 0.9 }); }
    if (i % 2) at('shower', g.s + 0.8, 21, { ry: h, rad: 0.8 }); at(i % 4 === 1 ? 'flagpole_half' : 'flagpole', g.s - 0.6, 17.6, { ry: VIENTO + rnd(-0.3, 0.3), a: [0, 1, 2, 0, 1, 3][i % 6], rad: 0.5 });
  }
  for (const u of [58, 262, 372, 640]) { const s = wrap(P0 + u); let l = 60; for (; l > 34; l -= 1) { const p = T.sample(s, l, {}); if (agua(p.x, p.z) > 20) break; } const p = T.sample(s, l, {}); if (free(p.x, p.z, 2)) { put('lifeguard', p.x, p.z, { ry: face(s, 1), rad: 2.6 }); put('flagpole', p.x + 3, p.z, { ry: VIENTO, a: u % 3 }); } }
  { const p = T.sample(12, 40, {}); put('volley', p.x, p.z, { ry: along(12) + 1.5, rad: 6, soft: true }); const q = T.sample(12, 40, {}); put('ball', q.x + 2, q.z + 1.5, { tint: '#ffffff' }); }
  for (const [s, l, ry, k] of [[2752, 40, 0.7, 'boat_wreck'], [95, 27, 1.9, 'rowboat'], [99, 28.5, 1.7, 'rowboat'], [104, 27, 2.2, 'rowboat'], [456, 28, 0.4, 'rowboat'], [470, 50, 0.1, 'pedalo'], [473, 50.4, -0.1, 'pedalo'], [476, 50, 0.05, 'pedalo']]) at(k, s, l, { ry, rad: k === 'boat_wreck' ? 4 : 1.8, dy: k === 'boat_wreck' ? -0.35 : 0, tint: pick(TELAS) });
  // palmerales de playa
  for (let i = 0; i < 46; i++) { const s = wrap(P0 + r() * PL), l = 18 + r() * r() * 20, p = T.sample(s, l, {}); if (!free(p.x, p.z, 1.2) || nearGap(s, 1)) continue; const n = 1 + Math.floor(r() * 3), k = r() < 0.6 ? 'palm_c' : 'palm_d', x = p.x, z = p.z; for (let j = 0; j < n; j++) { const a = r() * 6.28, d = j * rnd(1.2, 2.2); if (free(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.6)) put(j ? pick(['palm_c', 'palm_d']) : k, x + Math.cos(a) * d, z + Math.sin(a) * d, { ry: r() * 6.28, s: rnd(0.8, 1.15), rad: 0.8 }); } }
  // clubes de playa: filas de sombrillas con hamacas, un color por concesion
  const sunset = Math.atan2(ctx.sunDir.x, ctx.sunDir.z); let club = 0;
  for (let i = 0; i < gaps.length; i++) for (const half of [0, 1]) {
    const s0 = gaps[i].s + 9 + half * 31, pal = PALETAS[club++ % PALETAS.length], brezo = club % 4 === 0, ang = (r() - 0.5) * 0.12; if (club % 7 === 5) continue; const rows = 3 + Math.floor(r() * 2), l0 = 30 + r() * 4;
    for (let a = 0; a < 7; a++) for (let b = 0; b < rows; b++) {
      const p = T.sample(wrap(s0 + a * 4.1), l0 + b * 5 + a * ang * 4, {}), x = p.x, z = p.z; if (agua(x, z) < 13 || !free(x, z, 1.5) || r() < 0.07) continue; const base = face(wrap(s0), 1), t = pal[(a + b * 2) % 5 === 4 ? 1 : 0];
      const c = r() < 0.1; put(brezo ? 'parasol_brezo' : c ? 'parasol_closed' : 'parasol', x, z, { ry: base + (r() - 0.5) * 0.5, tint: brezo ? undefined : t, rz: c ? 0 : (r() - 0.5) * 0.06, s: rnd(0.96, 1.05), rad: 1.6 });
      for (const d of [-1, 1]) if (r() < 0.93) { const m = r() < 0.08; put('sunbed', x + Math.cos(base) * d * 0.95 + (r() - 0.5) * 0.15, z - Math.sin(base) * d * 0.95 + 0.25 * r(), { ry: base + (r() - 0.5) * (m ? 1.4 : 0.12), tint: brezo ? '#efe3c8' : pal[0] }); }
      if (r() < 0.18) put('cooler', x + rnd(-1.6, 1.6), z + 1.4, { ry: r() * 6, tint: pick(TELAS) }); if (r() < 0.12) put('towel', x + rnd(-1.4, 1.4), z + 1.9, { ry: base + r() - 0.5, tint: pick(TELAS), dy: 0.01 });
    }
  }
  // familias con toalla: grupos sueltos entre los clubes y la orilla
  for (let i = 0; i < 400; i++) {
    const s = wrap(P0 + r() * PL), l = 19 + r() * 46, p = T.sample(s, l, {}), x = p.x, z = p.z, w = agua(x, z); if (w < 8 || !free(x, z, 1.9)) continue; take(x, z, 1.9);
    const b = r() < 0.7 ? 0 : sunset, t = pick(TELAS), n = 1 + Math.floor(r() * 3), q = r(); for (let j = 0; j < n; j++) put(q < 0.18 ? 'beach_chair' : 'towel', x + (j - (n - 1) / 2) * 1.05, z + (r() - 0.5) * 0.4, { ry: b + (r() - 0.5) * 0.35, tint: j ? pick(TELAS) : t, dy: 0.012 });
    if (r() < 0.5) put('parasol', x + 0.5, z - 1.1, { ry: r() * 6, tint: pick(TELAS), rz: (r() - 0.5) * 0.25, rx: (r() - 0.5) * 0.2, s: rnd(0.8, 0.95) });
    if (r() < 0.4) put('cooler', x - 1.1, z - 0.9, { ry: r() * 6, tint: pick(TELAS) }); if (r() < 0.2) put(pick(['ball', 'ring', 'flamingo', 'surfboard', 'bucket', 'windbreak']), x + rnd(-1.5, 1.5), z + 1.5, { ry: r() * 6, tint: pick(TELAS) });
    if (w < 22 && r() < 0.35) { put('sandcastle', x + 1.6, z + 1.2, { ry: r() * 6, s: rnd(0.6, 1.1) }); put('bucket', x + 2.5, z + 1.6, { ry: r() * 6, tint: pick(TELAS) }); }
  }
  for (const [s, l] of [[60, 24], [248, 23], [352, 50], [446, 23], [2768, 25], [30, 52]]) for (let i = 0; i < 4; i++) { const p = T.sample(wrap(s + rnd(-2, 2)), l + rnd(-2, 2), {}); if (free(p.x, p.z, 0.4)) put(i < 2 ? 'barrel' : 'crate', p.x, p.z, { ry: r() * 6, rad: 0.4 }); }
  // dunas y matas: pegadas al murete y salpicadas
  for (let i = 0; i < 2600; i++) { const s = wrap(P0 - 50 + r() * (PL + 60)), l = 15.8 + r() ** 1.8 * 30, p = T.sample(s, l, {}), x = p.x, z = p.z; if (fbm(x / 9, z / 9, 2, 31) < 0.05 + (l - 16) * 0.012 || nearGap(s, 0) && l < 40 || !free(x, z, 0.5) || agua(x, z) < 22) continue; field.add(r() < 0.8 ? 'grass_dune' : 'grass_dry', x, ground(x, z) - 0.04, z, { ry: r() * 6.28, s: rnd(0.7, 1.4) }); }
  // mar: boyas del canal de bano y veleros
  for (let i = 0; i < 26; i++) { const x = -430 + i * 28; landmarks.float('buoy', x, T.coastZ(x) + 62, r() * 6, 1.5, i % 2 ? '#e8772f' : '#efb83a'); }
  for (const [x, d, ry, s] of [[-260, 150, 1.2, 1], [-90, 230, 1.7, 1.15], [60, 130, -1.2, 0.95], [190, 310, 1.4, 1.3], [330, 190, 2.0, 1], [430, 420, 1.2, 1.4], [-400, 380, -1.5, 1.3]]) landmarks.float('sailboat', x, T.coastZ(x) + d, ry, s, pick(['#f3f0e6', '#d23f33', '#f3f0e6', '#2b78a0']));

  // ================================================================== PUEBLO
  {
    const a0 = Z.pueblo[0] + 10, a1 = Z.pueblo[1] - 8, zocalos = ['#2f64a0', '#c98a2c', null, '#7e8f98', null, '#2f7f6b']; let n = 0; const fronts = { '-1': [], 1: [] };
    for (const arco of [1838, 2196]) { const p = T.sample(arco, 0, {}), y = p.y - 0.1, ry = p.heading; put('arch_street', p.x, p.z, { ry, y, soft: true }); for (const d of [-1, 1]) { const q = T.sample(arco, d * 8.05, {}); solids.box(q.x, y + 4, q.z, 1.12, 4.4, 0.85, ry, 'static', 'arco'); take(q.x, q.z, 1.6); } }
    for (const arco of [1838, 2196]) for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const s = arco - 2.45 - i * 2.93, l = d * (7.14 + i * 0.62); at('jersey', s, l, { ry: along(s) + Math.PI / 2 + d * 0.21, rad: 0.9 }); const q = T.sample(s, l + d * 0.1, {}); solids.box(q.x, q.y + 0.9, q.z, 1.5, 0.9, 0.18, along(s) + Math.PI / 2 + d * 0.21, 'static', 'jersey'); } // en cuna: devuelven el coche a la calle en vez de pararlo contra el machon (con tope alto, para que no se suba)
    for (const arco of [1838, 2196]) for (const d of [-1, 1]) at('hay', arco - 14, d * 8.9, { ry: along(arco) + 1.57, rad: 0.5 }); // amortigua la punta de la cuna
    const plaza = [2036, 2066];
    for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
      let s = a0 + row * 5;
      while (s < a1) {
        const nb = 2 + Math.floor(r() * 2 + (row ? 0 : 0.35)), w = nb * 3.6, m = s + w / 2; if (row === 0 && [1838, 2196].some((c) => Math.abs(c - m) < w / 2 + 1.6)) { s += 1; continue; } if (side < 0 && row < 2 && m + w / 2 > plaza[0] && m - w / 2 < plaza[1]) { s = Math.max(s + 1, m > plaza[0] ? plaza[1] + w * 0 : s + 1); continue; }
        const lat = row === 0 ? 9.35 : row === 1 ? 24 + r() * 4 : 41 + r() * 8, sm = wrap(m), k = T.sample(sm, 0, {}).k, p = T.sample(sm, side * lat, {}), ry = face(sm, -side) + (row ? (r() - 0.5) * 0.35 : 0), y = row === 0 ? T.sample(sm, 0, {}).y + 0.14 : undefined, floors = row === 0 ? 2 + (r() < 0.38 ? 1 : 0) : 2 + (r() < 0.25 ? 1 : 0); void k;
        const q = T.sample(sm, side * lat, {}); if (row && (!free(q.x, q.z, 5) || r() < 0.18)) { s += 5; continue; }
        const b = edif.make({ x: q.x, z: q.z, ry, nb, nd: 2 + Math.floor(r() * 1.5), floors, style: 'pueblo', y, wall: r() < 0.8 ? pick(['#f7f4ec', '#f4efe4', '#faf8f2']) : pick(['#f0dcae', '#e9b7a0', '#bcd6de']), seed: 9000 + n * 11, roof: r() < 0.62 ? 'teja' : 'azotea', socle: pick(zocalos) }); n++; if (row) take(b.cx, b.cz, 6); else fronts[side].push({ s: sm, y: b.y0 + b.top - 0.4 });
        if (row === 0) for (let j = 0; j < 2; j++) { const u = b.world((r() - 0.5) * w * 0.8, b.d / 2 + 0.45); put(r() < 0.65 ? 'pot' : 'geranium', u[0], u[1], { s: rnd(1, 1.5), ry: r() * 6 }); }
        s += w + (row ? rnd(3, 14) : r() < 0.22 ? rnd(2.2, 3.4) : 0.02);
      }
      if (row === 0) for (let q = a0; q < a1; q += 5) { const p = T.sample(wrap(q), side * 14, {}); take(p.x, p.z, 4.5); }
    }
    // plaza elevada con el ayuntamiento, escalinata y muro de contencion (el cerro sube detras)
    {
      const sc = (plaza[0] + plaza[1]) / 2, cry = face(sc, 1), y0 = T.sample(sc, 0, {}).y + 0.12, F = T.sample(sc, -12.6, {}), W = (a, b) => [F.x + Math.cos(cry) * a + Math.sin(cry) * b, F.z - Math.sin(cry) * a + Math.cos(cry) * b];
      const hw = (plaza[1] - plaza[0]) / 2 + 1, D = 26; let py = y0 + 0.5; for (let a = -hw; a <= hw; a += 3) for (let b = -D; b <= 0; b += 2) { const [x, z] = W(a, b); py = Math.max(py, ground(x, z) + 0.06); }
      const G = edif.chunk(F.x, F.z).frame(F.x, 0, F.z, cry), n = Math.ceil((py - y0) / 0.17), st = (py - y0) / n, wall = [0.95, 0.92, 0.86];
      G.quad([-hw, py, 0], [hw, py, 0], [hw, py, -D], [-hw, py, -D], L.tilefloor, 1.6, [0.98, 0.93, 0.86]); G.box(0, py - 3, 0, hw * 2, 6, 0.3, L.masonry, TILE[L.masonry], wall, 'xXzZ', 0.8); for (const d of [-1, 1]) G.box(d * hw, py - 3, -D / 2, 0.3, 6, D, L.masonry, TILE[L.masonry], wall, 'xXzZ', 0.8);
      for (const d of [-1, 1]) { G.box(d * (hw + 3.4) / 2, py + 0.4, 0, hw - 3.4, 0.8, 0.32, L.stucco, 2.5, [0.96, 0.94, 0.9], 'xXzZ'); G.box(d * (hw + 3.4) / 2, py + 0.84, 0, hw - 3.3, 0.1, 0.46, L.terracotta, 0.6, [1, 0.95, 0.9], 'xXzZY'); }
      for (let i = 0; i < n; i++) G.box(0, y0 - 0.6 + ((n - i) * st + 0.6) / 2, 0.15 + (i + 0.5) * 0.3, 6.4, (n - i) * st + 0.6, 0.3, L.tilefloor, 1.6, [0.98, 0.94, 0.88], 'xXZY');
      const [bx, bz] = W(0, -D / 2); solids._add(ctx.RAPIER.ColliderDesc.cuboid(hw, 3, D / 2 + 0.15).setTranslation(bx, py - 3, bz).setRotation(solids._rot(cry)), 'static', { name: 'plaza' }); const [ex, ez] = W(0, 0.15 + n * 0.12); solids.box(ex, y0 + (py - y0) * 0.3, ez, 3.2, (py - y0) * 0.34, n * 0.12, cry, 'static', 'escalinata');
      const [cx, cz] = W(0, -14); field.add('sg_ajuntament', cx, py, cz, { ry: cry, cell: 'ajuntament' }); solids.box(cx, py + 6, cz, 10, 7, 5, cry, 'static', 'ajuntament'); take(cx, cz, 13);
      for (const [a, b, k, q] of [[-13, -3, 'cypress', 0], [13, -3, 'cypress', 0], [-10.5, -8, 'palm_b', 1], [12, -9.5, 'palm_b', 2], [-7.5, -2.2, 'bench', 0], [8, -2.2, 'bench', 0], [-4.6, -1.4, 'planter', 0], [4.6, -1.4, 'planter', 0], [-6, 1.6, 'pot', 0], [6, 1.6, 'pot', 1], [-9, 1.6, 'planter', 0], [9.4, 1.6, 'planter', 0]]) { const [x, z] = W(a, b); put(k, x, z, { y: b > 0 ? surf(x, z) : py, ry: cry + (k === 'palm_b' ? q : 0), rad: 1 }); }
    }
    // banderines y cables de fachada a fachada
    /** Punto de anclaje en la fachada real que hay a la altura s (se busca unos metros a los lados si cae en un callejon). */
    const fachada = (s0, side) => {
      for (const ds of [0, 1.5, -1.5, 3, -3, 4.5, -4.5]) {
        const p = T.sample(wrap(s0 + ds), 0, {}), dx = p.rx * side, dz = p.rz * side; let best = null;
        for (const e of edif.list) { const ox = p.x - e.x, oz = p.z - e.z; if (ox * ox + oz * oz > 900) continue; const c = Math.cos(e.heading), q = Math.sin(e.heading), lx = c * ox - q * oz, lz = q * ox + c * oz, ux = c * dx - q * dz, uz = q * dx + c * dz; if (uz > -0.7) continue; const t = (e.hz - lz) / uz, a = lx + ux * t; if (t > 4 && t < 13 && Math.abs(a) < e.hx - 0.25 && (!best || t < best.t)) best = { t, top: e.top }; }
        if (best) return { x: p.x + dx * (best.t - 0.02), z: p.z + dz * (best.t - 0.02), y: p.y, top: best.top };
      }
      return null;
    };
    for (let s = a0 + 14; s < a1 - 6; s += 21) {
      const A = fachada(s, -1), B = fachada(s + rnd(-4, 4), 1); if (!A || !B) continue; const h = Math.min(A.y + 6.1, B.y + 6.1, A.top - 0.45, B.top - 0.45); if (Math.abs(s - 2051) < 18 || Math.abs(s - 1838) < 6 || Math.abs(s - 2196) < 6) continue; const n = 24, cols = [[0.75, 0.05, 0.04], [0.9, 0.55, 0.05], [0.9, 0.88, 0.8], [0.03, 0.28, 0.4], [0.1, 0.4, 0.15]]; let prev = null;
      if (Math.round(s / 21) % 3 === 2) { for (let k = 0; k < 3; k++) deco.cable([A.x + k * 0.25, h + 0.4 + k * 0.2, A.z], [B.x + k * 0.2, h + 0.5 + k * 0.15, B.z], 0.5 + k * 0.15, 0.014, L.rubber, [0.2, 0.2, 0.2], 8); continue; }
      const f = []; deco.cable([A.x, h, A.z], [B.x, h, B.z], 0.9, 0.01, L.canvas, [0.8, 0.8, 0.75], n, (x, y, z, i) => { if (prev) f.push([prev, [x, y, z], i]); prev = [x, y, z]; }); deco.frame(0, 0, 0, 0); for (const [p, q, i] of f) deco.tri(p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.42, (p[2] + q[2]) / 2], q, L.canvas, 0.5, cols[i % 5], true);
    }
    for (let s = a0 + 6; s < a1; s += 26) for (const d of [-1, 1]) { const p = T.sample(wrap(s + (d > 0 ? 13 : 0)), d * 8.2, {}); if (!nearCross(s, 3) && r() < 0.3 && free(p.x, p.z, 0.4)) put('bench', p.x, p.z, { ry: face(wrap(s), -d) }); }
    for (const [s, d, k] of [[1862, 1, 1], [1905, -1, 0], [1945, 1, 3], [2014, 1, 0], [2088, -1, 1], [2118, 1, 0], [2178, -1, 3]]) lio(s, d, k);
  }

  // ================================================================== CABO, SUBIDA, BAJADA Y CURVAS
  {
    const p = T.sample(1016, 62, {}), x = p.x, z = p.z; let y = 1e9; for (const [a, b] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [9, 0]]) y = Math.min(y, ground(x + a, z + b)); y = Math.max(y, ground(x, z) - 0.6); field.add('lighthouse', x, y, z, { ry: 0.4, cell: 'faro' }); solids.cyl(x, y, z, 2.8, 20, 'faro'); solids.box(x + 6.6, y + 1.5, z - 2.7, 3.2, 2, 2.6, 0.4, 'static', 'faro'); take(x + 3, z, 11); landmarks.beam(x, y + 19.2, z);
  }
  { // ermita de Sant Sebastia: blanca, al otro lado de la bahia, de cara al puente
    const x = 648, z = 84, ry = -Math.PI / 2 - 0.15, y = ground(x - 6, z) + 0.1; field.add('sg_ermita', x, y, z, { ry, cell: 'ermita' }); const cs = Math.cos(ry), sn = Math.sin(ry); for (const { c, h } of COLLIDERS.sg_ermita) solids.box(x + c[0] * cs + c[2] * sn, y + c[1], z - c[0] * sn + c[2] * cs, h[0], h[1], h[2], ry, 'static', 'ermita'); for (const a of [-20, 0, 20]) take(x + Math.cos(ry) * a, z - Math.sin(ry) * a, 13); take(x - 18, z, 13);
  }
  // restos quemados, control de carretera y vallas publicitarias
  for (const [k, s, l, a] of [['car_wreck', 1092, 9.4, 0.5], ['van_wreck', 1402, -9.6, 0.2], ['car_wreck', 2268, 9.2, 2.4], ['car_wreck', 2350, -9.4, 0.7], ['van_wreck', 2596, 10.9, 1.0], ['car_wreck', 2660, -10.4, 0.3], ['car_wreck', 1640, 9.0, 0.3], ['car_wreck', 306, -11.4, 1.4], ['van_wreck', 498, 12, 0.3]]) at(k, s, l, { ry: along(s) + a, rad: 2.6, tint: pick(['#8a2a20', '#355a78', '#a8894a', '#777']) });
  for (const [s, l, a] of [[985, -13, 5], [1448, 12.5, 6], [1660, -13, 7], [2300, -13, 2], [2420, 13, 1], [2560, -13.5, 3], [2706, -13.5, 4]]) at('billboard', s, l, { ry: along(s) + Math.PI + (l > 0 ? 0.45 : -0.45), a, rad: 3.4, dy: -0.2 });
  for (const [s, d, k] of [[960, -1, 0], [1030, -1, 3], [1100, 1, 2], [1200, -1, 1], [1262, 1, 0], [1380, -1, 3], [1650, -1, 0], [1720, 1, 1], [1780, -1, 0], [2250, -1, 2], [2290, 1, 0], [2330, 1, 3], [2440, -1, 0], [2530, 1, 1], [2585, -1, 0], [2612, 1, 3], [2690, -1, 0]]) lio(s, d, k);
  // curvas cerradas: neumaticos y paneles direccionales por fuera
  const railed = (s, side) => rails.some((q) => q.side === side && s > q.a - 3 && s < q.b + 3);
  for (let s = 945; s < 2731; s += 2.75) { if (T.inRange(s, Z.pueblo, 4) || T.inRange(s, Z.tunel, 14)) continue; const p = T.sample(s, 0, {}), k = p.k; if (Math.abs(k) < 0.0085) continue; const side = T.sample(s + 6, 0, {}).heading - p.heading > 0 ? 1 : -1, hw = p.hw, out = side * 1; if (railed(s, out)) { if (Math.floor(s / 2.75) % 5 === 0) at(out > 0 ? 'sign_chevron_i' : 'sign_chevron', s, out * (hw + 2.3), { ry: along(s) + Math.PI, rad: 0.5 }); continue; } const q = T.sample(s, out * (hw + 2.2), {}); if (free(q.x, q.z, 0.9)) { put('tires', q.x, q.z, { ry: face(s, -out), rad: 1 }); if (Math.floor(s / 2.75) % 5 === 0) at(out > 0 ? 'sign_chevron_i' : 'sign_chevron', s, out * (hw + 3.4), { ry: along(s) + Math.PI, rad: 0.5 }); } }
  for (const s of [968, 1150, 1436, 1625, 1806, 2236, 2400, 2520]) at(pick(['sign_30', 'sign_zombi', 'sign_shark', 'sign_30']), s, T.sample(s, 0, {}).hw + 1.9, { ry: along(s) + Math.PI, rad: 0.3 });

  // vegetacion natural en todo el circuito fuera del paseo y el pueblo
  const wild = (n, fn) => { for (let i = 0; i < n; i++) { const s = 940 + r() * (T.LENGTH - 110 - 940), side = r() < 0.5 ? -1 : 1, p0 = T.sample(s, 0, {}), hw = p0.hw; fn(s, side, hw); } };
  const spotW = (s, side, off, rad, minNy = 0.72) => {
    const p = T.sample(s, side * off, {}), x = p.x, z = p.z, j = T.project(x, z); if (j.dist < off - 1.5 && j.dist < off) { if (j.dist < T.sample(s, 0, {}).hw + 2.4) return null; }
    if (T.inRange(s, Z.pueblo, 6) && off < 34) return null; const y = ground(x, z); if (y < 1.9 || !free(x, z, rad)) return null; if (T.inRange(j.s, Z.tunel, 14) && j.dist < 13) return null;
    const e = 1.2, nx = y - ground(x + e, z), nz = y - ground(x, z + e), ny = e / Math.hypot(nx, e, nz); return ny < minNy ? null : { x, z, y };
  };
  const bosque = (x, z) => fbm(x / 55, z / 55, 3, 404);
  wild(4300, (s, side, hw) => { const off = hw + 7.2 + r() ** 1.5 * 82, q = spotW(s, side, off, 1.9, 0.75); if (!q || bosque(q.x, q.z) < 0.10 + r() * 0.05) return; const cy = T.inRange(s, Z.pueblo, 60) && r() < 0.5; put(cy ? 'cypress' : r() < 0.62 ? 'pine_a' : 'pine_b', q.x, q.z, { y: q.y - 0.1, ry: r() * 6.28, s: rnd(0.75, 1.3), rad: 2.0, tint: undefined, rx: (r() - 0.5) * 0.06 }); });
  wild(3000, (s, side, hw) => { const off = hw + 2.6 + r() ** 1.7 * 50, q = spotW(s, side, off, 0.9, 0.66); if (!q || fbm(q.x / 16, q.z / 16, 2, 77) < -0.05) return; const k = r(); field.add(k < 0.62 ? 'bush' : k < 0.8 ? 'oleander' : k < 0.86 ? 'bouga' : 'bush', q.x, q.y - 0.12, q.z, { tint: k > 0.8 && k < 0.86 ? '#d9e0b8' : undefined, ry: r() * 6.28, s: rnd(0.55, 1.25) }); take(q.x, q.z, 0.8); });
  wild(1100, (s, side, hw) => { const off = hw + 2.8 + r() ** 1.6 * 34, q = spotW(s, side, off, 0.7, 0.7); if (!q || fbm(q.x / 12, q.z / 12, 2, 99) < 0.08) return; const k = r(); field.add(k < 0.5 ? 'agave' : k < 0.58 ? 'agave_flor' : 'opuntia', q.x, q.y - 0.06, q.z, { ry: r() * 6.28, s: rnd(0.8, 1.7) }); take(q.x, q.z, 0.8); });
  wild(700, (s, side, hw) => { const off = hw + 3.4 + r() * 46, q = spotW(s, side, off, 1.3, 0.5); if (!q) return; const sc = rnd(0.5, 1.7); put(pick(['rock_a', 'rock_b', 'rock_c']), q.x, q.z, { y: q.y - 0.15 * sc, ry: r() * 6.28, s: sc, rad: sc }); });
  // adelfas detras del paseo y en los solares
  for (let i = 0; i < 700; i++) { const s = wrap(P0 + r() * PL), l = -(16 + r() * 60), p = T.sample(s, l, {}), x = p.x, z = p.z; if (!free(x, z, 1)) continue; const k = r(); if (k < 0.12) put(pick(['palm_b', 'palm_a', 'palm_e', 'pine_b', 'cypress']), x, z, { y: ground(x, z) - 0.05, ry: r() * 6, s: rnd(0.8, 1.15), rad: 2 }); else { field.add(k < 0.38 ? 'oleander' : k < 0.5 ? 'bouga' : k < 0.86 ? 'bush' : 'agave', x, ground(x, z) - 0.08, z, { ry: r() * 6, s: rnd(0.7, 1.3) }); take(x, z, 0.9); } }

  edif.finish(field.root, field.assets.materials.U);
  for (const g of chunks) { const m = g.build(field.assets.materials.U); if (m) { m.name = 'guirnaldas y cables'; m.frustumCulled = false; m.castShadow = false; field.root.add(m); } }
  return { buildings: edif.list, ramps, gente };
}
