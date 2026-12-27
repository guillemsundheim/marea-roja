// Edificios menores y vida de la vall de Nuria: Sant Gil, Creu d'en Riba, albergue, cuadras, Pastors, embarcadero, pie de pistas y travesia alta.
// Modelos en tools/blender/props_nuria_poble.py, con el frente en +Z y y = 0 en su solar. nu_ se ve de lejos; ne_ es lo menudo.
import * as THREE from 'three';
import { MOVIL } from '../../../core/device.js';
import { GROUPS } from '../../../core/groups.js';
import { RANGE } from '../instancer.js';
import { LAYER as C } from '../assets.js';
import { Landmarks } from '../landmarks.js';
import { SPEC } from '../destruct.js';
import { VIENTO } from '../kit.js';

Object.assign(RANGE, {
  nu_gil: [95, 2400, 240], nu_creu: [60, 2400, 160], nu_alberg: [140, 2600, 260], nu_quadres: [100, 2400, 220], nu_pastors: [110, 1800, 200], nu_catifa: [60, 1000, 90], nu_arcada: [60, 1000, 110], nu_iglu: [45, 700, 80],
  nu_presa_casa: [50, 1500, 120], nu_barques: [60, 1200, 130], nu_escola: [60, 1200, 150], nu_taquilla: [45, 1000, 110], nu_bar: [70, 1200, 160], nu_ratrac: [60, 1400, 130], nu_llevaneus: [55, 900, 120],
  ne_crepes: [50, 420, 90], ne_xocolata: [50, 420, 90], ne_ninot_gorra: [26, 320, 50], ne_ninot_roig: [32, 340, 55], ne_salva: [1e9, 260, 45], ne_canoa: [32, 420, 50], ne_barca: [32, 420, 50], ne_cotxe: [40, 480, 70], ne_moto: [30, 320, 50], ne_esquiera: [28, 260, 45], ne_esquis: [1e9, 160, 35],
  ne_trineu: [1e9, 140, 25], ne_plat: [1e9, 140, 25], ne_gandula: [1e9, 190, 35], ne_taula: [1e9, 260, 45], ne_corral: [30, 320, 45], ne_bales: [40, 420, 70], ne_pal_neu: [26, 320, 45], ne_senyal_neu: [1e9, 280, 45],
});
Object.assign(SPEC, {
  ne_crepes: { r: 1.45, planks: 16, m: 190, mat: 'madera', neu: 0.7 }, ne_xocolata: { r: 1.45, planks: 16, m: 190, mat: 'madera', neu: 0.7 }, ne_ninot_gorra: { r: 0.6, m: 90, dust: true, mat: 'arena', neu: 1 }, ne_ninot_roig: { r: 0.6, m: 90, dust: true, mat: 'arena', neu: 1 },
  ne_salva: { r: 0.3, b: [0.4, 0.85, 0.08], m: 12, up: 2.4, mat: 'madera' }, ne_canoa: { r: 0.9, b: [0.42, 0.24, 2.2], m: 38, up: 2.4 }, ne_barca: { r: 1.0, b: [0.7, 0.28, 1.8], m: 120, up: 1.6, mat: 'madera', neu: 0.3 }, ne_cotxe: { r: 1.15, b: [0.84, 0.72, 2.05], m: 950, up: 0.6, spin: 0.2, solid: true, slow: 0.26, hurt: 0.03, keep: 60, mat: 'barril', neu: 0.9 },
  ne_moto: { r: 0.85, b: [0.44, 0.5, 1.35], m: 210, up: 1.5, solid: true, mat: 'barril' }, ne_esquiera: { r: 1.25, b: [1.45, 0.75, 0.2], m: 40, up: 2.2, mat: 'madera' }, ne_esquis: { r: 0.3, b: [0.3, 0.9, 0.08], m: 5, up: 4 }, ne_trineu: { r: 0.4, b: [0.25, 0.16, 0.55], m: 5, up: 4, mat: 'madera' }, ne_plat: { r: 0.42, b: [0.42, 0.09, 0.42], m: 2, up: 5 },
  ne_gandula: { r: 0.5, b: [0.3, 0.45, 0.5], m: 7, up: 3.6, mat: 'madera' }, ne_taula: { r: 0.95, b: [0.95, 0.4, 0.8], m: 55, up: 2, mat: 'madera', neu: 0.2 }, ne_corral: { r: 1.3, b: [1.5, 0.55, 0.08], m: 26, up: 2.4, mat: 'madera' }, ne_bales: { r: 1.3, planks: 4, m: 160, mat: 'arena', neu: 0.5 },
  ne_pal_neu: { r: 0.16, b: [0.06, 1.5, 0.06], m: 4, up: 2.6 }, ne_senyal_neu: { r: 0.4, b: [0.6, 0.5, 0.1], m: 12, up: 2.4 },
});

const NEU = [0.86, 0.89, 0.93], TELA = ['#d8452e', '#1f8f9a', '#f0b429', '#e8e2d2', '#3a6fb0', '#c2417a'];

/** Edificio con cajas de choque lisas [x, y, z, hx, hy, hz] en su marco: sin obstaculo para la IA, que no pasa por ahi. */
function gran(k, name, x, y, z, ry, cajas = [], o = {}) {
  k.field.add(name, x, y, z, { ry, cell: o.cell ?? name, ...o }); const c = Math.cos(ry), s = Math.sin(ry), R = k.ctx.RAPIER; if (!R) return;
  for (const [a, b, d, hx, hy, hz] of cajas) k.solids._add(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x + a * c + d * s, y + b, z - a * s + d * c).setRotation(k.solids._rot(ry)), 'static', { name });
}
/** Solar entero ocupado: ni arboles ni trastos dentro. */
function rodal(k, x0, z0, x1, z1) { for (let x = x0 + 3; x < x1 + 1; x += 6) for (let z = z0 + 3; z < z1 + 1; z += 6) k.take(x, z, 4.4); }
/** Franja a la izquierda de la carretera por donde cabe una mata, pero no un arbol: circulos ralos. */
function clar(k, s0, s1, l0, l1) { for (let s = s0; s < s1; s += 4.3) for (let l = l0; l < l1; l += 4.3) { const p = k.T.sample(s, -l, {}); k.take(p.x, p.z, 1.6); } }
/** Lo mismo en abanico: desde un hito hasta el tramo de carretera de donde se mira. */
function mirada(k, x, z, s0, s1) { for (let s = s0; s <= s1; s += 4) { const p = k.T.sample(s, 0, {}), d = Math.hypot(p.x - x, p.z - z); for (let t = 8; t < d - 10; t += 4) k.take(x + ((p.x - x) * t) / d, z + ((p.z - z) * t) / d, 1.9); } }
/** Asiento de una maquina en cuesta: morro y costado siguen la ladera. */
function cuesta(k, x, z, ry, l = 2) { const s = Math.sin(ry), c = Math.cos(ry), g = k.surf, f = (g(x + s * l, z + c * l) - g(x - s * l, z - c * l)) / (2 * l), t = (g(x + c, z - s) - g(x - c, z + s)) / 2; return { ry, rx: -Math.atan(f), rz: Math.atan(t) }; }
/** Reparte trastos sueltos: [tipo, x, z, giro, tinte]. */
function posa(k, L, rad = 0.6) { for (const [n, x, z, ry = 0, tint, o] of L) k.put(n, x, z, { ...cuesta(k, x, z, ry, 0.7), tint, rad, ...o }); }

export function poble(k, ctx) {
  if (!k.field.assets.models.nu_gil) return; // sin el fichero de modelos no hay nada que poner
  const L = k.T.LLOC, S = L.SOLARS;
  gil(k, S.GIL); riba(k, S.RIBA); alberg(k, S.ALBERG); quadres(k, S.QUADRES); pastors(k, S.PASTORS); llac(k, L); pistes(k, S.CADIRA); recta(k); alta(k, L); ratrac(k, L);
  // el muneco se deshace en terrones; el mordido, ademas, en sirope
  const RED = { x: 0, y: 5, z: 0 }; ctx.events?.on('prop:broken', ({ kind, position: p, velocity: v }) => {
    if (kind !== 'ne_ninot_gorra' && kind !== 'ne_ninot_roig') return; ctx.fx?.emit?.('debris', p, { material: 'rock', count: 26, color: NEU, velocity: { x: v.x * 0.6, y: 3, z: v.z * 0.6 } });
    if (kind === 'ne_ninot_roig') { RED.x = v.x * 0.6; RED.z = v.z * 0.6; ctx.fx?.emit?.('blood', { x: p.x, y: p.y + 1.2, z: p.z }, { velocity: RED, power: 0.8 }); }
  });
}

// ---------------------------------------------------------------- Sant Gil y la Creu d'en Riba
function gil(k, { x0, x1, z0, z1, y }) { // de medio lado: el pinon mira al lago y a la recta
  gran(k, 'nu_gil', -158.2, y, 59.4, 0.61, [[0, 3, -6.75, 6.25, 3.6, 6.8], [8.4, 1.6, -7.85, 2.2, 2.2, 3.7], [-6, 0.2, 5.4, 3.4, 0.65, 0.32], [6.15, 0.2, 5.4, 3.25, 0.65, 0.32]]); rodal(k, x0, z0, x1, z1);
}
function riba(k, { x0, x1, z0, z1, y }) { gran(k, 'nu_creu', (x0 + x1) / 2, y, (z0 + z1) / 2, 2.56, [[0, 1.4, 0, 1.2, 2.2, 1.2]], { s: 1.35 }); k.take((x0 + x1) / 2, (z0 + z1) / 2, 7); mirada(k, (x0 + x1) / 2, (z0 + z1) / 2, 2828, 2904); }

// ---------------------------------------------------------------- Albergue
function alberg(k, { x0, x1, z0, z1, y }) {
  const X = 206, Z = 688; gran(k, 'nu_alberg', X, y, Z, Math.PI, [[0, 5, -7.8, 21, 5.6, 7.8], [-25.2, 2.4, -6, 3.3, 3.2, 3.2], [-21.6, 1.2, -5.2, 0.7, 1.6, 2]]); rodal(k, x0, z0, x1, z1);
  const cotxes = [['ne_cotxe', 219.4, 667.6, 3.05, '#8c2a22'], ['ne_cotxe', 214.8, 667.2, 3.2, '#2f4a63'], ['ne_cotxe', 206.4, 667.0, 3.1, '#c9c6bd'], ['ne_cotxe', 201.6, 667.3, 0.08, '#3d5a46'], ['ne_cotxe', 192.2, 667.8, 3.24, '#b98a2e']]; posa(k, cotxes, 2.4);
  { const p = { x: 183.4, z: 667.4 }, o = cuesta(k, p.x, p.z, Math.PI / 2 + 0.12, 2.6); gran(k, 'nu_llevaneus', p.x, k.surf(p.x, p.z) - 0.1, p.z, o.ry, [[0, 1.3, -0.4, 1.3, 1.6, 3.7], [0, 0.8, 4, 1.7, 0.85, 0.8]], { ...o, cell: 'nu_llevaneus' }); k.take(p.x, p.z, 5); }
  clar(k, 1532, 1628, 9.6, 27); // que los abetos no tapen la fachada al llegar
  // terraza: valla de troncos, mesas, banderas y lo que se deja en la puerta
  for (const x of [235, 231.9, 228.8, 214.6, 211.5, 198, 194.9, 191.8]) k.put('ne_corral', x, 676.4, { ry: 0, y });
  for (const x of [187, 200.5, 225, 238]) k.put('flagpole', x, 674.6, { ry: VIENTO, a: 4 });
  posa(k, [['ne_taula', 212, 681.6, 0.1], ['ne_taula', 207.2, 680.4, -0.2], ['ne_taula', 200.4, 681.4, 0.15], ['ne_taula', 195.8, 680.2, -0.1], ['ne_esquiera', 217.2, 685.6, Math.PI], ['ne_esquiera', 203.6, 685.8, Math.PI], ['ne_moto', 187.6, 681, 2.4, '#d8452e'], ['ne_moto', 185.2, 682.4, 2.6, '#1f8f9a'], ['ne_ninot_gorra', 223.6, 680.4, 2.9],
    ['ne_trineu', 190.4, 685.4, 0.8], ['ne_plat', 191.6, 684.2, 0, '#f0b429'], ['ne_plat', 192.6, 685.6, 1, '#d8452e']]);
  for (let i = 0; i < 7; i++) posa(k, [['ne_gandula', 180.6 + (i % 2) * 2.4 + k.rnd(-0.2, 0.2), 680 + i * 2.5, -0.75 + k.rnd(-0.25, 0.25), TELA[(i * 2) % 6]]]); // al sol, en el costado
  for (const [x, z, i] of [[209.6, 678.6, 0], [210.4, 678.4, 4], [198.2, 678.8, 2], [215.4, 679, 1], [178.6, 684, 5], [179, 691, 0]]) posa(k, [['ne_esquis', x, z, k.rnd(-0.5, 0.5), TELA[i]]]);
}

// ---------------------------------------------------------------- Cuadras
function quadres(k, { x0, x1, z0, z1, y }) {
  gran(k, 'nu_quadres', -127.4, y, 7.5, Math.PI / 2, [[-1, 2, -4.3, 15, 2.6, 4.3], [19.5, 2.6, -5.4, 5.6, 3.4, 4], [14.4, 3.4, -3, 1.9, 4, 2.1]]); rodal(k, x0, z0, x1, z1);
  for (let i = 0; i < 9; i++) k.put('ne_corral', -118.6, 26 - i * 3.08, { ry: Math.PI / 2 }); for (const [x, z] of [[-120.2, 27.6], [-123.3, 27.6]]) k.put('ne_corral', x, z, { ry: 0 });
  posa(k, [['ne_bales', -122, 22.4, 0.4], ['ne_bales', -121.6, -13.4, 1.5], ['hay', -123.6, 12.6, 0.3], ['hay', -123.2, 13.6, 1.2], ['hay', -124.2, -1.6, 0.9], ['ne_trineu', -124.4, 4.2, 1.2]], 1);
}

// ---------------------------------------------------------------- Cabana dels Pastors y parque de nieve
function pastors(k, { x0, x1, z0, z1, y }) {
  gran(k, 'nu_pastors', 4, y, -151.4, 0, [[-1, 2.2, -4.5, 10, 3, 4.6]]); rodal(k, x0, z0, x1, z1); gran(k, 'nu_arcada', 23, y, -142.6, 0.1, [[-4.2, 1.6, 0, 0.65, 1.9, 0.65], [4.2, 1.6, 0, 0.65, 1.9, 0.65]]); gran(k, 'nu_iglu', 23.4, y, -155, 0.35, [[0, 0.8, 0, 1.7, 1, 1.7]]);
  posa(k, [['ne_ninot_gorra', 16.4, -146.6, 0.2], ['ne_ninot_gorra', 28.2, -150.4, -0.4], ['ne_taula', -3, -145.6, 0.1], ['ne_taula', 1.4, -144.8, -0.15], ['ne_taula', 6.4, -145.4, 0.2], ['ne_esquiera', 11.2, -148.6, 0], ['ne_trineu', 19.4, -145.2, 0.7], ['ne_plat', 26.2, -146.4, 0, TELA[1]], ['ne_plat', 20.8, -150.2, 0, TELA[0]]]);
  // cinta cubierta y calles de trineo, ladera arriba por detras del hotel
  const g = k.ground, D = k.deco, P = (x, z, h) => [x, g(x, z) + h, z], hill = (z) => Math.atan((g(47, z - 3) - g(47, z + 3)) / 6);
  for (let i = 0; i < 9; i++) { const z = -84 - i * 5.92; gran(k, 'nu_catifa', 47, g(47, z) - 0.05, z, Math.PI, [[0, 0.9, 0, 1.42, 1.3, 2.98]], { rx: -hill(z), cell: 'nu_catifa' + (i / 5 | 0) }); k.take(47, z, 4); }
  D.frame(0, 0, 0, 0); const carrer = (x, z) => x + 2.2 * Math.sin((z + 90) * 0.055), VERD = [0.03, 0.21, 0.19], CLAR = [0.09, 0.40, 0.36], TARONJA = [0.80, 0.09, 0.02], n = MOVIL ? 10 : 20;
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { // bordillos verdes; entre ellos, la calle pisada
    const a = -132 + i * (48 / n), b = -132 + (i + 1) * (48 / n), xa = carrer(27 + j * 3.6, a), xb = carrer(27 + j * 3.6, b), w = 0.34, h = 0.42, q = (x, z, u, v) => P(x + u, z, v);
    D.quad(q(xb, b, -w, h), q(xb, b, w, h), q(xa, a, w, h), q(xa, a, -w, h), C.plastic, 1, CLAR); D.quad(q(xb, b, w, -0.2), q(xa, a, w, -0.2), q(xa, a, w, h), q(xb, b, w, h), C.plastic, 1, VERD); D.quad(q(xa, a, -w, -0.2), q(xb, b, -w, -0.2), q(xb, b, -w, h), q(xa, a, -w, h), C.plastic, 1, VERD);
  }
  for (let i = 0; i < 9; i++) { const f = (j) => { const t = (j / 9) * Math.PI; return [33 - 9.5 * Math.cos(t), -79 + 6.5 * Math.sin(t)]; }, [xa, za] = f(i), [xb, zb] = f(i + 1); D.quad(P(xa, za, -0.2), P(xb, zb, -0.2), P(xb, zb, 1.05), P(xa, za, 1.05), C.plastic, 1, TARONJA); D.quad(P(xb, zb, -0.2), P(xa, za, -0.2), P(xa, za, 1.05), P(xb, zb, 1.05), C.plastic, 1, TARONJA); } // colchon curvo al final
  const xarxa = (V) => { for (let i = 1; i < V.length; i++) { const [a, c] = V[i - 1], [b, d] = V[i], o = { ao: [0.7, 0.7, 1, 1] }; D.quad(P(a, c, 0.1), P(b, d, 0.1), P(b, d, 1.25), P(a, c, 1.25), C.canvas, 0.5, [0.86, 0.12, 0.05], o); D.quad(P(b, d, 0.1), P(a, c, 0.1), P(a, c, 1.25), P(b, d, 1.25), C.canvas, 0.5, [0.86, 0.12, 0.05], o); D.box(a, g(a, c) + 0.7, c, 0.06, 1.7, 0.06, C.paintmetal, 1, [0.02, 0.02, 0.03]); } };
  xarxa([[22, -134], [21.5, -126], [22.5, -118], [24, -110], [25, -102], [24.4, -94], [22.6, -86]]); xarxa([[53, -136], [53.4, -128], [53, -120], [52.6, -112], [53, -104], [53.4, -96], [53, -88], [52.6, -80]]); for (let z = -130; z < -74; z += 7) for (const x of [26, 33, 40]) k.take(x, z, 4.6);
  { const x = -26, z = -118, o = cuesta(k, x, z, 1.1, 2.4); gran(k, 'nu_ratrac', x, k.surf(x, z), z, o.ry, [[0, 1.2, -0.4, 2.3, 1.7, 3.2]], { ...o, cell: 'nu_ratrac_p' }); k.take(x, z, 5); }
}

// ---------------------------------------------------------------- lago: caseta de la presa, caseta de barcas y barcas presas en el hielo
function llac(k, L) {
  const y = L.LLAC_Y ?? 100; for (const [x, z] of [[-190.2, 184.9], [-180.2, 171.9]]) k.put('ne_salva', x, z, { ry: 0.92, rad: 0.5 }); for (let i = 0; i < 6; i++) k.take(-193 + i * 4, 192 - i * 5.2, 5); // la pasarela es obra (terrain/obra_nuria_llac.js)
  gran(k, 'nu_barques', -197, k.ground(-196, 178.4), 178, 0.8, [[0, 1.4, -1.7, 2.1, 2, 1.8]]); k.take(-197, 178, 5);
  { const a = Math.atan2(10, 15); gran(k, 'nu_presa_casa', -203.8, L.PRESA.y, 315.8, a + Math.PI, [[0, 1.4, 0, 1.55, 1.6, 1.55]]); }
  const gel = (n, X, Z, g, rz, tint) => k.put(n, X, Z, { ry: g, rz, rx: 0.05, y, dy: -0.02, tint, rad: 2.4 });
  gel('ne_barca', -172.6, 177.4, 0.9, 0.10); gel('ne_barca', -176.6, 181.6, 2.6, -0.14, '#a9c8d8'); gel('ne_canoa', -168.4, 170.4, 0.35, 0.16); gel('ne_canoa', -183.6, 187.8, 1.9, -0.1, '#ff7a55'); gel('ne_canoa', -186.8, 190.4, 1.5, 0.2);
  for (const [i, X, Z] of [[0, -199.4, 184.2], [1, -200.4, 184.8], [2, -201.4, 185.4]]) k.put('ne_canoa', X, Z, { ...cuesta(k, X, Z, 0.6, 1.5), tint: ['#ffffff', '#ffc04a', '#ffffff'][i], rad: 1.2 }); // en la orilla, boca arriba y llenas de nieve
}

// ---------------------------------------------------------------- pie de pistas
function pistes(k, { x0, x1, z0, z1, y }) {
  gran(k, 'nu_bar', 130.4, y, -7.6, 0, [[0, 2.2, -3, 5.05, 2.6, 3.05]]); gran(k, 'nu_escola', 126.4, y, 11.4, Math.PI / 2, [[0, 2, -2.5, 3.7, 2.4, 2.55]]); gran(k, 'nu_taquilla', 134.6, y, 17.6, Math.PI * 0.94, [[0, 1.6, -1.4, 1.75, 2, 1.45]]);
  for (const [x, z, r] of [[127, -10, 5], [134, -10, 5], [130, -4, 5], [124, 8, 4], [124, 14, 4], [134.6, 18.6, 3]]) k.take(x, z, r);
  posa(k, [['ne_taula', 127.4, -3, 0.1], ['ne_taula', 131.2, -2.6, -0.1], ['ne_taula', 134.6, -3.2, 0.12], ['ne_esquiera', 138.8, -6.4, 0], ['ne_esquiera', 128.9, 15.2, Math.PI / 2], ['ne_esquis', 129.4, 14.6, 1.2, TELA[2]], ['ne_esquis', 130, 13.2, 1.7, TELA[4]], ['ne_moto', 126.6, 18.6, 1.4, '#d8452e'], ['ne_trineu', 129.8, 9.4, 2], ['ne_plat', 130.6, 8.4, 0, TELA[2]]]);
  for (let i = 0; i < 4; i++) posa(k, [['ne_gandula', 137.4 + i * 1.5, -3.4 + (i % 2) * 0.4, -0.7 + k.rnd(-0.2, 0.2), TELA[(i * 2 + 1) % 6]]]);
}

// ---------------------------------------------------------------- recta: puestos junto a la acera de la terraza
function recta(k) {
  k.put('ne_crepes', -15.4, 62.6, { ry: 0, rad: 2.2 }); k.put('ne_xocolata', 31, 62.8, { ry: 0, rad: 2.2 }); k.put('ne_ninot_roig', 35.4, 65.2, { ry: -0.35, rad: 1.2 }); k.put('ne_ninot_gorra', -19.6, 63.8, { ry: 0.3, rad: 0.8 });
  posa(k, [['ne_taula', 27, 61.6, 0.2], ['ne_esquis', 28.7, 64.4, 0.3, TELA[0]], ['ne_esquis', -12.6, 64.2, -0.2, TELA[2]], ['ne_trineu', -11.6, 63.4, 0.9]]);
  // en la subida, donde se miran de frente al salir de las curvas
  for (const [n, s, lat] of [['ne_ninot_gorra', 318, 12.2], ['ne_ninot_roig', 430, 10.8], ['ne_ninot_gorra', 505, -10.6]]) { const p = k.T.sample(s, lat, {}); if (k.free(p.x, p.z, 0.8)) k.put(n, p.x, p.z, { ry: p.heading + Math.PI - Math.sign(lat) * 0.3, rad: 1 }); }
}

// ---------------------------------------------------------------- travesia alta: balizas sobre las paredes de nieve
function alta(k, L) {
  const T = k.T; for (let s = 1063; s < 1494; s += 15) for (const side of [-1, 1]) {
    const p = T.sample(s, side * (T.sample(s, 0, {}).hw + 5.4), {}); if (L.mur(s, side) < 0.7 || (L.pista(p.x, p.z)?.d ?? 9) < 1.2) continue;
    k.put('ne_pal_neu', p.x, p.z, { ry: k.r() * 6, rx: k.rnd(-0.05, 0.05), rz: k.rnd(-0.06, 0.06), rad: 0.3 });
  }
  for (const [s, side] of [[1168, 1], [1246, -1], [1404, 1]]) { const p = T.sample(s, side * (T.sample(s, 0, {}).hw + 5.5), {}); k.put('ne_senyal_neu', p.x, p.z, { ry: p.heading + Math.PI - side * 0.45, s: 1.25, rad: 0.9 }); }
}

// ---------------------------------------------------------------- pisapistas
/** Uno aparcado junto al cruce de la Pista del Bac y otro que da vueltas por el borde de la de les Mulleres. */
function ratrac(k, L) {
  { const x = 371.6, z = 419.4, o = cuesta(k, x, z, -1.9, 2.4); gran(k, 'nu_ratrac', x, k.surf(x, z), z, o.ry, [[0, 1.2, -0.4, 2.3, 1.7, 3.2]], { ...o, cell: 'nu_ratrac_b' }); k.take(x, z, 6); }
  const P = L.PISTES?.find((p) => p.id === 'mulleres')?.P; if (!P || !Landmarks.actual) return;
  // circuito cerrado: sube por un lado de la pista, da la vuelta y baja por el otro. Una tabla por metro, sin preguntar por el terreno en marcha
  const Q = P.filter(([x]) => x > 290 && x < 410).map(([x, z]) => [x, z]).reverse(), N = [], W = 5.6;
  const eix = []; for (let i = 1; i < Q.length; i++) for (let t = 0; t < 1; t += 0.05) eix.push([Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * t, Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * t]);
  const nor = eix.map((_, i) => { const a = eix[Math.max(0, i - 6)], b = eix[Math.min(eix.length - 1, i + 6)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  const volta = (i, s) => { const [x, z] = eix[i], [a, b] = nor[i]; for (let q = 1; q < 9; q++) { const t = (q / 9) * Math.PI; N.push([x + (a * Math.cos(t) - b * Math.sin(t)) * W * s, z + (b * Math.cos(t) + a * Math.sin(t)) * W * s]); } };
  eix.forEach(([x, z], i) => N.push([x + nor[i][0] * W, z + nor[i][1] * W])); volta(eix.length - 1, 1); for (let i = eix.length - 1; i >= 0; i--) N.push([eix[i][0] - nor[i][0] * W, eix[i][1] - nor[i][1] * W]); volta(0, -1);
  const d = [0]; for (let i = 1; i <= N.length; i++) { const a = N[i - 1], b = N[i % N.length]; d.push(d[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = d.at(-1), n = Math.round(len), tab = []; for (let m = 0, i = 1; m < n; m++) { const u = (m / n) * len; while (d[i] < u) i++; const a = N[i - 1], b = N[i % N.length], t = (u - d[i - 1]) / (d[i] - d[i - 1] || 1), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; tab.push([x, k.ground(x, z), z]); }
  const at = (u, j) => { const f = ((u % n) + n) % n, i = Math.floor(f), a = tab[i], b = tab[(i + 1) % n]; return a[j] + (b[j] - a[j]) * (f - i); };
  const { physics, RAPIER: R, colliderInfo } = k.ctx, cos = physics && R ? physics.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(tab[0][0], tab[0][1], tab[0][2])) : null, M = new THREE.Matrix4(), q = new THREE.Quaternion();
  if (cos) colliderInfo?.set(physics.createCollider(R.ColliderDesc.cuboid(2.3, 1.5, 3.2).setTranslation(0, 1.6, -0.4).setCollisionGroups(GROUPS.world).setFriction(0.35).setRestitution(0.1), cos).handle, { kind: 'static', name: 'nu_ratrac' });
  Landmarks.actual.mou('nu_ratrac', (t, m) => { // eje delantero y trasero sobre la tabla
    const u = t * 2.6, fx = at(u + 1.9, 0) - at(u - 1.9, 0), fy = at(u + 1.9, 1) - at(u - 1.9, 1), fz = at(u + 1.9, 2) - at(u - 1.9, 2), l = Math.hypot(fx, fy, fz) || 1, h = Math.hypot(fx, fz) || 1, X = fx / l, Y = fy / l, Z = fz / l, rx = fz / h, rz = -fx / h;
    m[0] = rx; m[1] = 0; m[2] = rz; m[3] = 0; m[4] = Y * rz; m[5] = Z * rx - X * rz; m[6] = -Y * rx; m[7] = 0; m[8] = X; m[9] = Y; m[10] = Z; m[11] = 0; m[12] = at(u, 0); m[13] = at(u, 1) + 0.03; m[14] = at(u, 2); m[15] = 1;
    if (cos) { cos.setTranslation({ x: m[12], y: m[13], z: m[14] }, true); cos.setRotation(q.setFromRotationMatrix(M.fromArray(m)), true); /* por cuadro, no por paso: como siguiente posicion golpearia a varias veces su velocidad */ }
  });
}
