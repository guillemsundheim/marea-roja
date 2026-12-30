// Herramientas de colocacion comunes a todos los mapas: sorteo unico, ocupacion, altas con choque y rotura, rampas, guirnaldas,
// parrilla de salida, trastos sueltos, curvas senaladas y vegetacion. La composicion de cada mapa esta en props/mapas/<id>.js.
// s = avance por la pista, lat = lateral (+ = derecha). Todo sale de un solo rng con semilla: el ORDEN de las llamadas importa.
import { rng } from '../../core/noise.js';
import { GeoBuilder } from './instancer.js';
import { LAYER as L } from './assets.js';
import { Buildings } from './buildings.js';
import { SPEC } from './destruct.js';
import { MOVIL } from '../../core/device.js';

// solidos: 'cyl', radio, alto  |  'box', hx, hy, hz (semiejes)
export const SOLID = {
  palm_a: ['cyl', 0.24, 9], palm_e: ['cyl', 0.24, 7], palm_b: ['cyl', 0.32, 6], palm_c: ['cyl', 0.24, 5], pine_a: ['cyl', 0.26, 5], pine_b: ['cyl', 0.26, 4], cypress: ['cyl', 0.3, 6],
  rock_a: ['cyl', 0.95, 1], rock_b: ['cyl', 0.85, 1.7], rock_c: ['cyl', 1.2, 1], boat_wreck: ['box', 1.6, 1.4, 3.2], rowboat: ['box', 0.8, 0.5, 2.3], pedalo: ['box', 0.8, 0.5, 1.4], lifeguard: ['box', 1.3, 2.2, 1.3],
  chiringuito: ['box', 5.2, 1.7, 3.8], kiosk: ['cyl', 1.55, 3.4], busstop: ['box', 2.0, 1.3, 0.55], billboard: ['box', 3.4, 2.6, 0.3], grandstand: ['box', 6.2, 2.4, 2.9], jersey: ['box', 1.5, 0.42, 0.28],
};
export const VIENTO = Math.atan2(0.65, -0.75); // giro con el que el +X local de una bandera mira a sotavento (uWind en assets.js)
export const SEC = 0.002; // aTint.a que deja sin nieve lo que esta a cubierto o recien barrido (assets.js)
export const ANORACS = ['#d8281e', '#f0a81c', '#1f6fc4', '#2a9a4c', '#e8641c', '#7a3fa8', '#e9e4d8', '#22355c']; // publico abrigado (crowd_neu)
export const TELAS = ['#d23f33', '#2b78a0', '#efb83a', '#3c9a78', '#e27aa4', '#f1ede2', '#6a4fa0', '#e8772f'];

/** opt: seed del sorteo, lejos(s) = separacion de los barriles al asfalto, vetado(s, off) = franja sin vegetacion. */
export function createKit(ctx, { field, solids, destruct }, opt = {}) {
  const T = ctx.track, wrap = T.wrapS, H = T.LENGTH / 2, S0 = T.START_S, r = rng(opt.seed ?? 90210), rnd = (a, b) => a + (b - a) * r(), pick = (a) => a[Math.floor(r() * a.length)];
  const _s = {}, ground = ctx.terrain?.groundHeight ?? T.heightAt, surf = ctx.terrain ? (x, z) => { const p = T.project(x, z, _s); return p.dist > p.hw + 7.5 ? ground(x, z) : ctx.terrain.surfaceHeight(x, z); } /* lejos de la calzada, el suelo que se dibuja */ : ((x, z) => { const p = T.project(x, z), sw = T.sidewalk(p.s)[p.lat < 0 ? 0 : 1], a = Math.abs(p.lat); return a <= p.hw ? p.y : a <= p.hw + sw ? p.y + 0.12 : T.heightAt(x, z); });
  const cross = ctx.terrain?.crosswalks ?? [], rails = ctx.terrain?.rails ?? [];
  const ramps = [], deco = new GeoBuilder(), chunks = [deco];
  for (const k of ['plank', 'palm_stump', 'pine_stump']) if (field.assets.models[k]) field.kind(k); // tocones y tablas, con hueco desde el principio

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
  const nearCross = (s, d) => cross.some((c) => Math.abs(wrap(s - c + H) - H) < d);

  function ramp(kind, x, z, ry, y, esc) { // esc: altura respecto a la del modelo, y con ella el choque de una pieza, de salto siempre igual (para donde hay que caer dentro de la calzada)
    const [Lr, W, H0, lip] = { ramp_wood: [6, 4.2, 1.15, 0], ramp_metal: [7, 4.6, 1.5, 0], ramp_big: [15, 8, 3.6, 0.15], ne_salt: [8, 5, 1.55, 0.1] }[kind], H = H0 * (esc ?? 1), alt = (t) => H * (t ** 1.35 * (1 + lip) - lip * t ** 3), sn = Math.sin(ry), cs = Math.cos(ry);
    if (y == null) { y = surf(x, z) - 0.04; if (T.LLOC) for (let d = 0; d <= 0.5; d += 0.05) for (const l of [-W / 2, 0, W / 2]) y = Math.max(y, surf(x + sn * d * Lr + cs * l, z + cs * d * Lr - sn * l) - alt(d) + 0.005); } // en cuesta, que la entrada no se hunda en el asfalto
    field.add(kind, x, y, z, T.LLOC?.nevada && kind !== 'ne_salt' ? { ry, a: SEC } : esc ? { ry, s: [1, esc, 1] } : { ry }); if (esc) solids.falca(x, y, z, ry, Lr, W, H); else solids.ramp(x, y, z, ry, Lr, W, alt); ramps.push({ kind, x, y, z, heading: ry, length: Lr, width: W, height: H, falca: !!esc });
    const dx = Math.sin(ry), dz = Math.cos(ry); for (let d = -22; d < Lr + 34; d += 3.5) take(x + dx * d, z + dz * d, W / 2 + 1.2); // carrerilla y aterrizaje despejados
  }
  const guirnalda = (a, b, sag, n = 9) => { deco.cable(a, b, sag, 0.012, L.rubber, [0.25, 0.25, 0.25], n, (x, y, z, i) => { if (i === 0 || i === n) return; deco.frame(x, y - 0.09, z, 0); const c = [[1, 0.62, 0.25], [1, 0.3, 0.16], [0.4, 0.8, 0.5], [1, 0.75, 0.4]][i % 4], q = 0.055, w = [[q, 0], [0, q], [-q, 0], [0, -q]]; for (let k = 0; k < 4; k++) { const u = w[(k + 1) % 4], v = w[k]; deco.quad([u[0], 0, u[1]], [v[0], 0, v[1]], [0, 0.07, 0], [0, 0.07, 0], L.gloss, 1, c, { em: 5 }); deco.quad([v[0], 0, v[1]], [u[0], 0, u[1]], [0, -0.09, 0], [0, -0.09, 0], L.gloss, 1, c, { em: 5 }); } deco.frame(0, 0, 0, 0); }); };
  const rampAt = (kind, s, lat, turn = 0, esc) => { const p = T.sample(wrap(s), lat, {}); ramp(kind, p.x, p.z, p.heading + turn, undefined, esc); };

  const edif = new Buildings(field, solids, (x, z) => ground(x, z));
  /** Portico de meta con el choque de sus dos patas. */
  const portico = () => { const p = T.sample(S0, 0, {}), ry = p.heading; put('gantry', p.x, p.z, { ry, y: p.y, soft: true }); for (const s of [-1, 1]) { const q = T.sample(S0, s * 10.6, {}); solids.box(q.x, q.y + 3, q.z, 0.5, 3.2, 0.7, ry, 'static', 'gantry'); take(q.x, q.z, 1.4); } };
  // publico: ~36 por grada, de pie o sentados segun la postura del modelo; botan con el shader (aTint.a = 2 de pie, 3 sentado)
  let nadie = 0; const NADA = { add() {} };
  const gente = []; const publico = (gx, gy, gz, ry) => {
    const c = Math.cos(ry), q = Math.sin(ry), W = (a, b) => [gx + c * a + q * b, gz - q * a + c * b]; gente.push({ x: gx, y: gy + 2, z: gz });
    for (let row = 0; row < 6; row++) for (let j = 0; j < 20; j++) {
      if (r() > (row === 0 ? 0.2 : 0.36)) continue; const m = Math.floor(r() * 6), k = (T.LLOC ? 'aacdff' : 'abcdef')[m] /* en la montana, ni patitos ni neoprenos */, sit = k === 'd' || k === 'f', y = gy + 0.7 + row * 0.45, z = 2.4 - row * 0.82, a = -5.55 + j * 0.584, [x, zz] = W(a, sit ? z - 0.12 : z + 0.2);
      const here = !MOVIL || nadie++ % 5 < 3; // en el movil, tres de cada cinco; los sorteos son los mismos para que lo demas no cambie de sitio
      (here ? field : NADA).add('crowd_' + k, x, y + (sit ? 0.05 : 0), zz, { ry: ry + rnd(-0.4, 0.4), s: rnd(0.93, 1.05), a: sit ? 3 : 2, tint: pick(T.LLOC?.nevada ? ANORACS : ['#ffffff', '#ffffff', '#e9d9c4', '#cfdfe2', '#e8c9c0']) });
      if (m !== 3 && m !== 5 && r() < 0.16 && j > 1 && j < 18) { const [px, pz] = W(a, z + 0.52); (here && !sit ? field : NADA).add('pancarta', px, y + 1.72, pz, { ry: ry + rnd(-0.1, 0.1), rz: rnd(-0.07, 0.07), a: Math.floor(r() * 8) }); }
    }
  };
  /** Gradas con publico, banderas, vallas, altavoces y neumaticos junto a la meta. lat, ds: lado de las gradas y avance del grupo respecto a la meta. */
  const grades = []; const salida = ({ lat = -16.6, ds = -16, buit } = {}) => { // buit(s, lat): donde no va ni mastil ni valla
    const graderio = [], cara = lat > 0 ? -1 : 1; for (let i = -2; i <= 1; i++) { const s = S0 + ds + i * 14.2; graderio.push(s); const p = T.sample(wrap(s), lat, {}), x = p.x, z = p.z; grades.push({ x, z, y: T.sample(wrap(s), 0, {}).y + 0.05, ry: face(wrap(s), cara) }); put('grandstand', x, z, { ry: face(wrap(s), cara), y: T.sample(wrap(s), 0, {}).y + 0.05, rad: 6, ...(T.LLOC?.nevada ? { a: SEC } : null) }); publico(x, T.sample(wrap(s), 0, {}).y + 0.05, z, face(wrap(s), cara)); }
    const bot = T.LLOC?.ESCALA, salt = (s) => bot && Math.abs(T.sample(wrap(s), 0, {}).x - (bot.x0 + bot.x1) / 2) < 13; // ni un mastil donde se cae saltando la escalinata
    for (let i = 0; i < 14; i++) { const s = S0 - 54 + i * 6; if (!nearCross(s, 3) && !salt(s) && !buit?.(s, -12.5)) at(T.LLOC ? 'flagpole' : i % 5 === 3 ? 'flagpole_half' : 'flagbanner', s, -12.5, { ry: VIENTO + rnd(-0.35, 0.35), a: T.LLOC ? 4 : i % 5 === 3 ? i % 4 : (i * 3) % 8, rad: 0.4 }); } // en la montana, senyeres (a: 4) en vez de banderas de playa
    for (let i = 0; i < 12; i++) { const s = S0 - 40 + i * 3.6; if (!nearCross(s, 3) && !buit?.(s, -10.2)) at('fence', s, -10.2, { ry: face(wrap(s), 1), rad: 0.5 }); }
    for (const l of [-11.8, lat > 0 ? 11.4 : 12.6]) for (const d of [-3, 3.2]) at('speaker', S0 + d, l, { ry: face(S0, l < 0 ? 1 : -1), rad: 0.6 });
    for (let i = 0; i < 5; i++) at('tires', S0 + 6 + i * 2.75, -10.4, { ry: face(S0, 1), rad: 1 });
  };
  /** Trastos al borde: 0 barriles, 1 cajas, 2 conos y control, 3 barriles y pacas. Los barriles rojos, lejos del asfalto y como mucho dos juntos. */
  const lio = (s, side, kind) => { // los barriles rojos, a 2,5 m o mas del asfalto y como mucho dos juntos
    const hw = T.sample(wrap(s), 0, {}).hw, lejos = opt.lejos?.(wrap(s)) ?? 2.7; if (nearCross(s, 4) || Math.abs(wrap(s - S0 + 50 + H) - H) < 75) return;
    const o = (ds, dl, k, x = {}) => { const p = T.sample(wrap(s + ds), side * (hw + dl), {}); if (free(p.x, p.z, 0.25)) put(k, p.x, p.z, { ry: r() * 6.28, rad: 0.3, ...x }); };
    if (kind === 0) { const n = 3 + Math.floor(r() * 3); for (let i = 0; i < n; i++) o((i - n / 2) * 0.85 + rnd(-0.15, 0.15), lejos + rnd(0, 0.45), i < 2 ? 'barrel' : r() < 0.7 ? 'barrel_blue' : 'crate'); }
    else if (kind === 1) { o(0, 0.7, 'crate'); o(1.0, 0.6, 'crate'); o(0.45, 1.6, 'crate'); const p = T.sample(wrap(s + 0.5), side * (hw + 0.7), {}); put('crate', p.x, p.z, { ry: r(), dy: 0.9 }); if (r() < 0.6) o(-1.4, 1, 'pallet'); }
    else if (kind === 2) { const n = 6; for (let i = 0; i < n; i++) o(i * 2.4, -1.1 - i * 0.12, 'cone', { ry: 0 }); o(7, 0.6, 'roadblock', { ry: along(wrap(s)) + Math.PI }); o(9.5, 0.7, 'barrel_blue'); o(4, 0.8, 'fence', { ry: face(wrap(s), side) }); }
    else { o(0, lejos, 'barrel'); o(0.9, lejos + 0.2, 'barrel'); o(-1.1, lejos + 0.2, 'crate'); o(2.2, 0.7, 'hay'); o(3.5, 0.8, 'hay'); }
  };
  const railed = (s, side) => rails.some((q) => q.side === side && s > q.a - 3 && s < q.b + 3);
  /** Neumaticos y paneles direccionales por fuera de las curvas cerradas entre a y b; salta(s) excluye tramos; marge(s, lado): [m de los neumaticos, m de los paneles] al asfalto, o null para nada. */
  const curvas = (a, b, salta, marge) => {
    for (let s = a; s < b; s += 2.75) { if (salta?.(s)) continue; const p = T.sample(s, 0, {}), k = p.k; if (Math.abs(k) < 0.0085) continue; const side = T.sample(s + 6, 0, {}).heading - p.heading > 0 ? 1 : -1, hw = p.hw, out = side * 1, mg = marge ? marge(s, out) : [2.2, 3.4]; if (!mg) continue; if (railed(s, out)) { if (Math.floor(s / 2.75) % 5 === 0) at(out > 0 ? 'sign_chevron_i' : 'sign_chevron', s, out * (hw + 2.3), { ry: along(s) + Math.PI, rad: 0.5 }); continue; } const q = T.sample(s, out * (hw + mg[0]), {}); if (free(q.x, q.z, 0.9)) { put('tires', q.x, q.z, { ry: face(s, -out), rad: 1 }); if (Math.floor(s / 2.75) % 5 === 0) at(out > 0 ? 'sign_chevron_i' : 'sign_chevron', s, out * (hw + mg[1]), { ry: along(s) + Math.PI, rad: 0.5 }); } }
  };
  /** n intentos de vegetacion entre dos avances: fn(s, lado, semiancho). */
  const wild = (n, fn, [a, b] = [0, T.LENGTH]) => { for (let i = 0; i < n; i++) { const s = a + r() * (b - a), side = r() < 0.5 ? -1 : 1, p0 = T.sample(s, 0, {}), hw = p0.hw; fn(s, side, hw); } };
  /** Sitio libre a `off` m del eje: { x, z, y } o null si cae en la calzada, en lo ocupado, en el tunel o en demasiada pendiente. */
  const spotW = (s, side, off, rad, minNy = 0.72) => {
    const p = T.sample(s, side * off, {}), x = p.x, z = p.z, j = T.project(x, z); if (j.dist < off - 1.5 && j.dist < off) { if (j.dist < T.sample(s, 0, {}).hw + 2.4) return null; }
    if (opt.vetado?.(s, off)) return null; const y = ground(x, z); if (y < 1.9 || !free(x, z, rad)) return null; if (T.inRange(j.s, T.ZONES.tunel, 14) && j.dist < 13) return null;
    const e = 1.2, nx = y - ground(x + e, z), nz = y - ground(x, z + e), ny = e / Math.hypot(nx, e, nz); return ny < minNy ? null : { x, z, y };
  };
  /** Cajas de choque de un modelo grande en su marco: [{ c, h, ry }] (centro y semiejes). */
  const cajas = (list, x, y, z, ry, name) => { const cs = Math.cos(ry), sn = Math.sin(ry); for (const { c, h, ry: g = 0 } of list) solids.box(x + c[0] * cs + c[2] * sn, y + c[1], z - c[0] * sn + c[2] * cs, h[0], h[1], h[2], ry + g, 'static', name); };
  const finish = () => {
    edif.finish(field.root, field.assets.materials.U);
    for (const g of chunks) { const m = g.build(field.assets.materials.U); if (m) { m.name = 'guirnaldas y cables'; m.frustumCulled = false; m.castShadow = false; field.root.add(m); } }
    return { buildings: edif.list, ramps, gente };
  };
  return { ctx, T, field, solids, destruct, r, rnd, pick, wrap, S0, ground, surf, cross, rails, ramps, deco, take, free, face, along, put, at, nearCross, ramp, rampAt, guirnalda, edif, portico, publico, gente, grades, salida, lio, railed, curvas, wild, spotW, cajas, finish };
}
