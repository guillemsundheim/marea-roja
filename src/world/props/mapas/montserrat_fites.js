// Hitos de la montana y lo que se mueve: Aeri, cremallera, funicular de Sant Joan, Santa Cecilia, Santa Cova, Creu de Sant Miquel
// y dos ermitas en lo alto de la pared para dar escala. Los solares y el eje del cremallera salen de LLOC (core/mapas/montserrat.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOVIL } from '../../../core/device.js';
import { RANGE } from '../instancer.js';
import { LAYER as C } from '../assets.js';
import { Landmarks } from '../landmarks.js';
import { FORMES, formGeometry, plantAgulles } from '../../terrain/agulles.js';
import { clamp, lerp, smoothstep } from '../../../core/noise.js';

Object.assign(RANGE, {
  mt_cecilia: [120, 3000, 260], mt_cova: [110, 3000, 260], mt_aeri: [130, 3000, 260], mt_aeri_torre: [90, 3000, 200], mt_aeri_cabina: [75, 1300, 160], mt_aeri_carro: [50, 500, 0],
  mt_tren: [90, 1300, 160], mt_tren_m: [70, 1300, 160], mt_via: [55, 420, 0], mt_via_tanca: [32, 380, 0], mt_via_pal: [55, 700, 60], mt_via_boca: [90, 1200, 120], mt_via_andana: [60, 700, 90], mt_via_tunel: [130, 2500, 220],
  mt_funi_via: [60, 1000, 90], mt_funi_creu: [70, 1000, 90], mt_funi_cotxe: [70, 1300, 120], mt_funi_dalt: [110, 2500, 220], mt_funi_baix: [100, 2500, 200], mt_creu: [120, 2500, 160], mt_ermita: [120, 2500, 160], mt_ermita_b: [120, 2500, 160],
});

/** Vaiven con paradas: 0..1 a lo largo de t, con arranque y frenada suaves. trip, stop0 y stop1 en segundos. */
const vaiven = (t, trip, stop0, stop1) => { const T = 2 * trip + stop0 + stop1, u = ((t % T) + T) % T, e = (x) => { const a = 0.09; x = clamp(x, 0, 1); return (x < a ? (x * x) / (2 * a) : x > 1 - a ? 1 - a - ((1 - x) * (1 - x)) / (2 * a) : x - a / 2) / (1 - a); }; return u < stop0 ? 0 : u < stop0 + trip ? e((u - stop0) / trip) : u < stop0 + trip + stop1 ? 1 : 1 - e((u - stop0 - trip - stop1) / trip); };
/** Matriz con +Z local hacia (fx, fy, fz) y la X horizontal. */
function marc(m, x, y, z, fx, fy, fz) {
  const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; const h = Math.hypot(fx, fz) || 1, rx = fz / h, rz = -fx / h;
  m[0] = rx; m[1] = 0; m[2] = rz; m[3] = 0; m[4] = fy * rz; m[5] = fz * rx - fx * rz; m[6] = -fy * rx; m[7] = 0; m[8] = fx; m[9] = fy; m[10] = fz; m[11] = 0; m[12] = x; m[13] = y; m[14] = z; m[15] = 1;
  return m;
}

/** Torre de la Creu, con la punta plana a 0.95 de su alto para la baranda, y sus dos agujas menores: [forma, x, y, z, giro, alto, ancho, corte]. */
const CREU = [[2, -404, 50, 163, 0.5, 64, 0.85, 0.95], [4, -379, 40, 170, 2.4, 55, 1.25], [0, -434, 46, 166, 0.2, 53, 0.9]];

export function fites(k, ctx) {
  const L = k.T.LLOC; aeri(k, L.AERI); cremallera(k, L.VIA); funicular(k); ermites(k);
  // Santa Cecilia: los abside miran al atajo (-X). La casa queda hacia el valle
  { const { x0, z0, y } = L.CECILIA, x = x0 + 8.5, z = z0 + 9.5; gran(k, 'mt_cecilia', x, y, z, -Math.PI / 2, [[0, 4, -10, 6.5, 5, 10], [-0.2, 3.2, 1.2, 3.2, 4, 2], [-5, 2.4, 0.6, 2, 3.2, 1.4], [4.6, 2.5, 0.5, 1.8, 3.3, 1.3], [11, 3.4, -5.3, 4.5, 4.4, 4.1], [20.2, 3.4, -5.3, 4.8, 4.4, 4.1], [5.2, 6, -0.9, 1.7, 7, 0.6]]); rodal(k, x0 - 1, z0 - 1, L.CECILIA.x1, L.CECILIA.z1); clar(k, 582, -34, x0, 30); clar(k, x0, 16, 640, 34); clar(k, 600, -62, 654, z0); }
  // Santa Cova: fachada a la cornisa
  { const { x0, x1, z0, z1, y } = L.COVA, x = (x0 + x1) / 2 + 2, z = z1 - 7; gran(k, 'mt_cova', x, y, z, 0, [[-0.5, 6, -0.6, 4, 8, 5.9], [-8, 3.4, -4.7, 4.2, 6, 4.8], [-16, 3.4, -4.7, 4, 6, 4.8], [5.5, 5, -6, 2.7, 7, 3.5], [11.5, 2, -6.1, 3.3, 5.2, 2.9]]); rodal(k, x0, z0, x1, z1 + 4); clar(k, x0 - 6, z1, x1 + 22, z1 + 13); clar(k, x1, z1 - 12, x1 + 34, z1); }
  // Creu de Sant Miquel: sobre una torre de roca que sale del valle junto a la boca del tunel, para que se recorte en el cielo desde
  // toda la recta de la Santa Cova. Nadie llega hasta ella: sin choque y sin rotura
  { roques(k, CREU); const [f, x, y, z, rot, H, w, c] = CREU[0], d = (FORMES[f].lean ?? 0) * c * c * H * w; k.field.add('mt_creu', x + Math.cos(rot) * d, y + H * c, z - Math.sin(rot) * d, { ry: 1.25, s: 1.25, cell: 'mt_creu' }); for (const [, a, , b, , h, q] of CREU) k.take(a, b, h * q * 0.4); }
  void ctx;
}
/** Edificio grande con cajas de choque lisas [x, y, z, hx, hy, hz] en su marco: sin obstaculo para la IA, que no pasa por ahi. */
function gran(k, name, x, y, z, ry, cajas = []) {
  k.field.add(name, x, y, z, { ry, cell: name }); const c = Math.cos(ry), s = Math.sin(ry), R = k.ctx.RAPIER; if (!R) return;
  for (const [a, b, d, hx, hy, hz] of cajas) k.solids._add(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x + a * c + d * s, y + b, z - a * s + d * c).setRotation(k.solids._rot(ry)), 'static', { name });
}
/** Solar entero ocupado: ni arboles ni trastos dentro. */
function rodal(k, x0, z0, x1, z1) { for (let x = x0 + 3; x < x1 + 1; x += 6) for (let z = z0 + 3; z < z1 + 1; z += 6) k.take(x, z, 4.4); }
/** Claro para que el edificio se vea desde la carretera: circulos ralos por donde cabe una mata, pero no un arbol. */
function clar(k, x0, z0, x1, z1) { for (let x = x0; x < x1; x += 4.3) for (let z = z0; z < z1; z += 4.3) k.take(x, z, 1.6); }
/** Espolon de roca suelto, con las formas y el material de las agujas: [forma, x, y, z, giro, alto, ancho, corte: fraccion del alto donde se aplana]. */
function forma(f, c = 1) { const g = formGeometry(FORMES[f], ...(MOVIL ? [16, 12] : [34, 28])), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) if (p.getY(i) > c) { p.setY(i, c); n.setXYZ(i, 0, 1, 0); } return g; }
function roques(k, list) {
  let mat = null; k.ctx.scene?.traverse((o) => { if (!mat && o.name === 'agulles') mat = o.material; }); if (!mat) return;
  const g = mergeGeometries(list.map(([f, x, y, z, rot, H, w, c]) => forma(f, c).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(H * w, H, H * w)))));
  const m = new THREE.Mesh(g, mat); m.name = 'espolon'; m.receiveShadow = true; m.castShadow = !MOVIL; m.matrixAutoUpdate = false; k.field.root.add(m);
}

// ---------------------------------------------------------------- Aeri
function aeri(k, A) {
  const x = 10, z = A.z0 + 12, y = A.y, S = 3.3, zf = z + 11, g = k.ground; gran(k, 'mt_aeri', x, y, z, 0, [[0, 5.5, -2, 6, 6, 8.5], [6.2, 8, -0.4, 2, 9, 2], [7.8, 1.9, -6.6, 1.9, 2, 4]]); rodal(k, A.x0, A.z0, A.x1, A.z1);
  // cable portador por tramos: muelle, pilona 1, pilona 2 y la niebla del valle
  const t1 = [zf + 12, y + 7.35], t2 = [190, Math.max(68, g(x, 190) + 26)], P = [[zf - 4, y + 7.1, 0], [...t1, 0.05], [...t2, 2.6], [345, 22, 2.2]];
  const cable = (q) => { let i = 1; while (i < P.length - 1 && q > P[i][0]) i++; const a = P[i - 1], b = P[i], t = (q - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t - b[2] * 4 * t * (1 - t); };
  for (const [q, h] of [t1, t2]) { k.field.add('mt_aeri_torre', x, h, q, { cell: 'mt_torre' + (q | 0) }); k.take(x, q, 6); if (k.ctx.RAPIER) for (const [b, hx, hy, hz] of [[-30, 3, 8, 2.3], [-14, 1.45, 10, 1.1]]) k.solids._add(k.ctx.RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, h + b, q), 'static', { name: 'mt_aeri_torre' }); } // zocalo y fuste: la cabina pasa a palmo y medio
  for (const s of [-S, S]) for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], n = i === 1 ? 2 : 12; k.deco.cable([x + s, a[1], a[0]], [x + s, b[1], b[0]], b[2], 0.065, C.matte, [0.045, 0.047, 0.05], n); // portador
    k.deco.cable([x + s * 0.88, a[1] - 0.5, a[0]], [x + s * 0.88, b[1] - 0.5, b[0]], b[2] + 0.5, MOVIL ? 0.055 : 0.03, C.matte, [0.06, 0.062, 0.066], n); // tractor
  }
  for (let q = zf + 6; q < 300; q += 7) if (g(x, q) > 30) k.take(x, q, 7); // corredor sin copas bajo los cables
  const z0 = zf - 2, z1 = 330; const lloc = (t, i) => lerp(z0, z1, i ? 1 - vaiven(t, 62, 15, 15) : vaiven(t, 62, 15, 15));
  for (const i of [0, 1]) {
    const cx = x + (i ? S : -S);
    Landmarks.actual?.mou('mt_aeri_cabina', (t, m) => { // cuelga a plomo y se mece un poco, mas al pasar por las pilonas
      const q = lloc(t, i), w = 0.006 + 0.022 * Math.exp(-(((q - t1[0]) / 14) ** 2)) + 0.026 * Math.exp(-(((q - t2[0]) / 18) ** 2)) - 0.005 * smoothstep(z0 + 3, z0, q); marc(m, cx, cable(q), q, 0, Math.sin(t * 1.35 + i * 2) * w * 2, 1); });
    Landmarks.actual?.mou('mt_aeri_carro', (t, m) => { const q = lloc(t, i); marc(m, cx, cable(q) + 0.05, q, 0, (cable(q + 1.2) - cable(q - 1.2)) / 2.4, 1); });
  }
}

// ---------------------------------------------------------------- cremallera
/** Eje suavizado: esquinas redondeadas y muestreo cada metro. at(s) = [x, y, z] tambien fuera de los extremos. */
function eix(V) {
  const Q = [], n = V.length, mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t), D = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), W = V.map(([x, z, y]) => [x, y, z]);
  Q.push(W[0]); for (let i = 1; i < n - 1; i++) { const a = mix(W[i], W[i - 1], 16 / D(W[i], W[i - 1])), b = mix(W[i], W[i + 1], 16 / D(W[i], W[i + 1])); for (let j = 0; j <= 8; j++) { const t = j / 8; Q.push(mix(mix(a, W[i], t), mix(W[i], b, t), t)); } } Q.push(W[n - 1]);
  const s = [0]; for (let i = 1; i < Q.length; i++) s.push(s[i - 1] + D(Q[i], Q[i - 1]));
  const at = (d) => { let i = 1; while (i < Q.length - 1 && d > s[i]) i++; return mix(Q[i - 1], Q[i], (d - s[i - 1]) / (s[i] - s[i - 1])); };
  return { len: s.at(-1), at, dir: (d) => { const a = at(d - 1.5), b = at(d + 1.5); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; } };
}
function cremallera(k, V) {
  const E = eix(V), LEN = E.len, put = (kind, d, lat, o = {}) => { const [x, y, z] = E.at(d), f = E.dir(d), h = Math.hypot(f[0], f[2]); return k.field.add(kind, x + (f[2] / h) * lat, y + (o.dy ?? 0), z - (f[0] / h) * lat, { ry: Math.atan2(f[0], f[2]) + (o.gir ?? 0), rx: o.pla ? 0 : -Math.atan2(f[1], h), ...o }); }; // +lat = lado de la montana
  const n = Math.round((LEN + 8) / 5), paso = (LEN + 8) / n; for (let i = 0; i < n; i++) put('mt_via', -8 + (i + 0.5) * paso, 0, { s: [1, 1, paso / 5] });
  const m = Math.floor((LEN - 6) / 5); for (let i = 0; i < m; i++) put('mt_via_tanca', 4.5 + i * 5, -4.4, { dy: 0.15 });
  for (let d = 0; d < LEN; d += 6) { const [x, , z] = E.at(d); k.take(x, z, 5.5); }
  put('mt_via_boca', 1.6, 0, { pla: true, cell: 'mt_boca' }); put('mt_via_tunel', LEN - 1.5, 0, { gir: Math.PI, pla: true, cell: 'mt_tunel' }); { const [x, y, z] = E.at(LEN + 17), f = E.dir(LEN), a = Math.atan2(-f[2], f[0]); roques(k, [[6, x, y - 22, z, a, 38, 0.66], [6, x + 6, y - 24, z - 13, a + 1, 34, 0.6], [6, x + 3, y - 26, z + 11, a + 2.2, 31, 0.62]]); } for (const d of [12.5, 24.5, 36.5]) put('mt_via_andana', d, 0);
  // postes y catenaria: hilo de contacto en zigzag y sustentador con flecha
  const pals = [], fil = (d, lat, h) => { const [x, y, z] = E.at(d), f = E.dir(d), l = Math.hypot(f[0], f[2]); return [x + (f[2] / l) * lat, y + h, z - (f[0] / l) * lat]; };
  for (let d = 6, i = 0; d < LEN - 4; d += (LEN - 12) / 12, i++) { put('mt_via_pal', d, 0, { pla: true }); pals.push([d, i % 2 ? 0.18 : -0.18]); }
  const cob = [0.10, 0.085, 0.07]; for (let i = 1; i < pals.length; i++) { const [a, u] = pals[i - 1], [b, v] = pals[i]; k.deco.cable(fil(a, u, 5.44), fil(b, v, 5.44), 0, 0.022, C.matte, cob, 1); k.deco.cable(fil(a, u, 6.1), fil(b, v, 6.1), 0.5, 0.022, C.matte, cob, 5); }
  // tren de dos coches y modulo motor: para en el anden, baja, se mete en el tunel y vuelve. Cada coche se esconde cuando ya esta entero dentro
  const centre = (t) => lerp(24.5, LEN + 26, vaiven(t, 68, 12, 7)), RAIL = 0.47, dins = LEN - 0.4;
  const peca = (kind, a, b, z0) => Landmarks.actual?.mou(kind, (t, M) => { // a y b: bogies, a partir del centro; z0 = origen del modelo
    const c = centre(t); if (c + Math.min(a, b) - 4 > dins) return false; const p = E.at(c + a), q = E.at(c + b), l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), u = (z0 - Math.abs(a)) / l; marc(M, p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u + RAIL, p[2] + (q[2] - p[2]) * u, q[0] - p[0], q[1] - p[1], q[2] - p[2]); });
  peca('mt_tren', 4.4, 14.6, 1.4); peca('mt_tren', -4.4, -14.6, 1.4); peca('mt_tren_m', -1, 1, 2);
}

// ---------------------------------------------------------------- funicular de Sant Joan
/** Trazas posibles, por orden de gusto: la que se ve en diagonal desde la carretera y la canal de detras. Gana la primera sin agujas en medio. */
const TRACES = [{ a: [-285, -140], b: [-404, -296] }, { a: [-290, -150], b: [-219.3, -234.3] }, { a: [-270, -140], b: [-354, -240] }];
function funicular(k) {
  const llista = plantAgulles(), R = (n) => FORMES[n[0]].R * Math.max(FORMES[n[0]].wide ?? 1, FORMES[n[0]].flat ?? 1) * n[5] * n[6];
  const lliure = ({ a, b }) => { const u = b[0] - a[0], v = b[1] - a[1], q = u * u + v * v; return llista.every((n) => { const t = clamp(((n[1] - a[0]) * u + (n[3] - a[1]) * v) / q, 0, 1); return Math.hypot(n[1] - a[0] - u * t, n[3] - a[1] - v * t) > 5 + R(n) * 0.7; }); };
  const { a, b } = TRACES.find(lliure) ?? TRACES.at(-1), len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, ry = Math.atan2(dx, dz);
  // rasante: recta por encima del terreno con el menor relleno posible
  let best = null; for (let p = 0.35; p <= 0.8; p += 0.01) { let y0 = -1e9, up = 0; for (let t = 0; t <= len; t += 3) y0 = Math.max(y0, k.ground(a[0] + dx * t, a[1] + dz * t) - p * t); for (let t = 0; t <= len; t += 3) up = Math.max(up, y0 + p * t - k.ground(a[0] + dx * t, a[1] + dz * t)); if (!best || up < best.up) best = { up, y0: y0 - 0.1, p }; }
  const { y0, p } = best, at = (t, lat = 0) => [a[0] + dx * t + dz * lat, y0 + p * t, a[1] + dz * t - dx * lat], cae = [dx * p, dz * p];
  for (const q of ['mt_funi_via', 'mt_funi_creu']) for (const parts of k.field.assets.models[q] ?? []) for (const { geometry: { attributes: { _data: D } } } of parts) for (let i = 0; i < D.count; i++) D.setY(i, 255); // el modelo no trae mascara de tinte
  const tram = (kind, t, l, base) => { const [x, y, z] = at(t), v = 0.92 + 0.16 * Math.abs(Math.sin(t * 7.7)); k.field.add(kind, x, y, z, { ry, cae, tint: new THREE.Color(0.50 * v, 0.55 * v, 0.68 * v), // piedra gris y a tramos: en crema y lisa, de lejos era una tapia amarilla
    s: [1, 1, l / base], cell: 'mt_funi' + Math.floor(t / 40) }); };
  const mig = len / 2, n = Math.round((mig - 15) / 6), l = (mig - 15) / n; tram('mt_funi_creu', mig, 30, 30); for (let i = 0; i < n; i++) { tram('mt_funi_via', (i + 0.5) * l, l, 6); tram('mt_funi_via', len - (i + 0.5) * l, l, 6); }
  for (let t = -14; t < len + 14; t += 6) { const [x, , z] = at(t); k.take(x, z, 8); }
  { const [x, y, z] = at(-9.5); k.field.add('mt_funi_baix', x, y + 9.5 * p, z, { ry: ry + Math.PI, cell: 'mt_funi_baix' }); k.take(x, z, 10); k.take(x - dx * 12, z - dz * 12, 9); }
  { const [x, y, z] = at(len - 0.5, 3.7); k.field.add('mt_funi_dalt', x, y, z, { ry: ry + Math.PI, cell: 'mt_funi_dalt' }); k.take(x, z, 11); }
  // dos coches a la vez: uno sube y el otro baja, y se cruzan en el apartadero
  const via = (t) => 1.55 * smoothstep(0, 9, 15 - Math.abs(t - mig));
  for (const s of [-1, 1]) Landmarks.actual?.mou('mt_funi_cotxe', (t, m) => { const u = vaiven(t, 44, 11, 11), d = lerp(5.2, len - 4.6, s > 0 ? u : 1 - u), q = at(d, via(d) * s); m[0] = dz; m[1] = 0; m[2] = -dx; m[3] = 0; m[4] = 0; m[5] = 1; m[6] = 0; m[7] = 0; m[8] = dx; m[9] = p; m[10] = dz; m[11] = 0; m[12] = q[0]; m[13] = q[1] + 0.46; m[14] = q[2]; m[15] = 1; });
}

// ---------------------------------------------------------------- ermitas
/** Cada una, sobre la cupula de la aguja ancha mas proxima al punto pedido. Son la medida de la pared: de lejos parecen de juguete. */
function ermites(k) {
  const llista = plantAgulles().filter((n) => n[0] < 3 && n[5] > 30);
  for (const [kind, x, z, ry] of [['mt_ermita', -375, -135, 0.35], ['mt_ermita_b', 562, -309, 0.35]]) {
    let n = null, d = 45; for (const q of llista) { const e = Math.hypot(q[1] - x, q[3] - z); if (e < d) { d = e; n = q; } } if (!n) continue;
    const [f, nx, ny, nz, rot, H, w] = n, t = 0.94, c = (FORMES[f].lean ?? 0) * t * t * H * w; k.field.add(kind, nx + Math.cos(rot) * c, ny + H * t, nz - Math.sin(rot) * c + 2.5, { ry, cell: kind });
  }
}
