// Trazado de lo construido: que hay en cada s del circuito. JS puro (sirve en node para comprobar).
import * as T from '../../core/track.js';
import { clamp, lerp, smoothstep, fbm } from '../../core/noise.js';

const { ZONES: Z, LENGTH, DEF, wrapS, sample, project, inRange } = T;
export const len = ([a, b]) => wrapS(b - a);
/** 0 fuera del rango, sube a 1 en f metros hacia dentro. */
export const taper = (s, r, f) => { if (!r) return 0; const [a, b] = r, l = wrapS(b - a), d = wrapS(s - a); return d > l ? 0 : smoothstep(0, f, Math.min(d, l - d)); };

// ---------------------------------------------------------------- tunel
/** Tuneles de la vuelta: la zona 'tunel' y, si las hay, 'tunel2', 'tunel3'... a, b: planos de las bocas. PORTAL_A/B: los del primero. */
export const TUNELS = Object.keys(Z).filter((k) => /^tunel\d*$/.test(k)).map((k) => ({ zona: k, a: Z[k][0] + 7, b: Z[k][1] - 7 }));
export const PORTAL_A = TUNELS[0]?.a ?? 1e6, PORTAL_B = TUNELS[0]?.b ?? -1e6;
const MT_TALUS = T.LLOC ? 2.4 : 0.55;
export const VAULT = { half: 1.4, spring: 3.0, top: 7.1, roof: 9.1, llum: 6.35, talus: MT_TALUS, ...DEF.volta }; // half: fuera del semiancho; talus: caida de la cubierta fuera de los muros
/** Distancia (m) al interior del tunel desde el plano de la boca mas cercana; negativa fuera. */
export const tunnelDepth = (s) => { let m = -1e6; for (const t of TUNELS) m = Math.max(m, Math.min(s - t.a, t.b - s)); return m; };
export const tunnelLamps = [];
for (const t of TUNELS) for (let s = t.a + 4; s < t.b - 2; s += 11.2) { const p = sample(s, 0); tunnelLamps.push([p.x, p.y + VAULT.llum, p.z]); }
/** Caja del tunel en planta [x0, x1, z0, z1]: 11 m a los lados y 5 mas alla de las bocas. */
export const tunnelBoxes = TUNELS.map(({ a: A, b: B }) => { const b = [1e9, -1e9, 1e9, -1e9], a = sample(A), c = sample(B), [mx, mz] = Math.abs(c.x - a.x) > Math.abs(c.z - a.z) ? [5, 11] : [11, 5]; for (let s = A - 6; s < B + 6; s += 4) { const p = sample(s); b[0] = Math.min(b[0], p.x - mx); b[1] = Math.max(b[1], p.x + mx); b[2] = Math.min(b[2], p.z - mz); b[3] = Math.max(b[3], p.z + mz); } return b; }), tunnelBox = tunnelBoxes[0] ?? [1e6, 1e6, 1e6, 1e6];
/** Muro guia de la entrada: arranca escondido tras el final del quitamiedos derecho y se cierra en diagonal hasta la aleta. */
export const GUIDE = { a: PORTAL_A - 51, b: PORTAL_A - 15.6, side: 1 };
/** Distancia de su cara al borde de la calzada. */
export const guideOff = (s) => 2.43 + 2.0 * clamp((GUIDE.b - s) / (GUIDE.b - GUIDE.a), 0, 1) + 1.3 * (1 - smoothstep(0, 7, s - GUIDE.a));
const _t = {};
/** 0 = luz de dia, 1 = lo mas oscuro del tunel. */
export function tunnelDarkness(x, z) {
  if (!tunnelBoxes.some((b) => x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3])) return MT?.fosca?.(x, z) ?? 0; // fosca: bovedas fuera de la calzada
  const p = project(x, z, _t); if (Math.abs(p.lat) > p.hw + VAULT.half + 0.6) return 0;
  const d = tunnelDepth(p.s); return d <= 0 ? 0 : 0.96 * (1 - Math.exp(-d / 11));
}

// ---------------------------------------------------------------- bordillos y aceras
/** Pasos de cebra (s). */
export const CROSSWALKS = DEF.pasos;
/** Salidas del paseo a la playa: { s, w } (w = ancho libre en el murete). */
export const beachGaps = [];
for (let i = 0; i < 10 && Z.paseo; i++) { const s = wrapS(Z.paseo[0] + 36 + i * 70); if (inRange(s, Z.paseo, -20)) beachGaps.push({ s, w: 13 }); }
export const gapDist = (s) => { let m = 1e9; for (const g of beachGaps) { const d = Math.abs(wrapS(s - g.s + LENGTH / 2) - LENGTH / 2) - g.w / 2; if (d < m) m = d; } return m; };
/** Altura del bordillo: baja en los cruces y muere en los extremos de cada tramo de acera. */
export function curbHeight(s, zone) {
  let h = 0.12 * taper(s, Z[zone], 4); if (/^tunel/.test(zone)) h = 0.12 * smoothstep(-9, -5, tunnelDepth(s));
  for (const c of CROSSWALKS) h *= lerp(0.12, 1, smoothstep(2.4, 3.6, Math.abs(s - c)));
  return h;
}
/** Tramos con acera: [zona, ancho izquierdo, ancho derecho]; los mismos anchos que da T.sidewalk. */
export const SIDEWALKS = DEF.aceras;
/** Frente de casas y bocacalle de la Punta: ni cuneta ni quitamiedos. */
const punta = (s) => T.PUNTA && s > 590 && s < 690;
const plain = (s) => !SIDEWALKS.some(([z]) => inRange(s, Z[z], 1.5)) && s >= 0;
const MT = T.LLOC; // carretera de montana: medidas propias del mapa (nulo en Sitges)
/** Bocas de los atajos y de lo que cruza la calzada (obertures): [{ s, side, w }]. Ahi no hay quitamiedos ni cuneta. */
export const bocas = MT ? [...MT.dreceres.flatMap((d) => [d.a, d.b].map((b) => ({ ...b, w: 2 * d.half + 9 }))), ...(MT.obertures ?? [])] : [];
const enBoca = (s, side, m = 0) => bocas.some((b) => b.side === side && Math.abs(wrapS(s - b.s + LENGTH / 2) - LENGTH / 2) < b.w / 2 + m);
/** Pretil bajo en vez de quitamiedos (DEF.pretil): { side, a, b }. */
export const PRETIL = DEF.pretil ? { side: DEF.pretil.side, a: project(...DEF.pretil.a, {}).s, b: project(...DEF.pretil.b, {}).s } : null;
const pretil = (s, side) => PRETIL && side === PRETIL.side && s > PRETIL.a && s < PRETIL.b;
/** Pianos: amplitud 0..1 en los bordes de las curvas sin acera. */
const N1 = Math.ceil(LENGTH), kf = new Float32Array(N1), dl = new Float32Array(N1), dr = new Float32Array(N1), dtc = new Float32Array(N1);
{
  const raw = new Float32Array(N1);
  for (let i = 0; i < N1; i++) raw[i] = plain(i) && !MT && Math.abs(sample(i).k) > 0.0062 ? 1 : 0;
  spread(raw, 8, 14); fade(raw, kf, 5);
  // quitamiedos: donde el terreno cae mas alla de la cuneta
  if (MT) for (const [side, out] of [[-1, dl], [1, dr]]) for (let i = 0; i < N1; i++) {
    if (!plain(i) || inRange(i, Z.tunel, 2)) continue; const p = sample(i); const cau = (o) => { const q = sample(i, side * (p.hw + o)); return p.y - T.heightAt(q.x, q.z); }; out[i] = Math.max(cau(6), cau(9), cau(13)) > 1.1 || Math.max(cau(20), cau(28), cau(36)) > 9 ? 1 : 0;
  }
  if (MT) for (const [side, out] of [[-1, dl], [1, dr]]) { // todo lado abierto lleva barrera: se cierran los huecos de menos de 34 m, menos las bocas de los atajos
    let gap = 0; for (let i = 0; i < N1 * 2; i++) { const j = i % N1; if (out[j]) { if (gap && gap < 34) for (let k = 1; k <= gap; k++) { const q = (j - k + N1) % N1; if (plain(q)) out[q] = 1; } gap = 0; } else gap++; }
    for (let i = 0; i < N1; i++) if (enBoca(i, side) || pretil(i, side) || MT.murAt?.(i, side) > 1.2) out[i] = 0; spread(out, 0, 14); // un muro de nieve alto ya protege
  } else for (const [side, out] of [[-1, dl], [1, dr]]) {
    const r = new Float32Array(N1);
    for (let i = 0; i < N1; i++) {
      if (!plain(i) || punta(i) && side > 0) continue; const p = sample(i), q = sample(i, side * (p.hw + 9)), q2 = sample(i, side * (p.hw + 15));
      if (p.y - Math.min(T.heightAt(q.x, q.z), T.heightAt(q2.x, q2.z)) > 1.9) r[i] = 1;
    }
    spread(r, 8, 18); for (let i = 0; i < N1; i++) out[i] = r[i];
  }
  // cuneta de hormigon en el lado del monte
  const r = new Float32Array(N1);
  for (let i = 0; i < N1; i++) { if (!plain(i) || kf[i] > 0 || punta(i) || DEF.neu || DEF.ciutat) continue; /* con nieve, la cuneta esta llena; en la ciudad no la hay */ const p = sample(i); for (const s of [-1, 1]) { if (MT && (enBoca(i, s, 5) || i > N1 - 26 || i < 12)) continue; const q = sample(i, s * (p.hw + 9)); if (T.heightAt(q.x, q.z) - p.y > 1.3) r[i] = s; } }
  const m = r.map(Math.abs); spread(m, 0, 6); fade(m, dtc, 5); let last = 1; for (let i = 0; i < N1; i++) { if (r[i]) last = r[i]; dtc[i] *= last; }
}
/** Une huecos cortos y quita tramos sueltos. */
function spread(a, grow, minLen) {
  const n = a.length, b = a.slice(); for (let i = 0; i < n; i++) if (b[i]) for (let j = -grow; j <= grow; j++) { const q = i + j; if (q >= 0 && q < n && plain(q)) a[q] = 1; }
  for (let i = 0, s = -1; i <= n; i++) { if (i < n && a[i]) { if (s < 0) s = i; } else if (s >= 0) { if (i - s < minLen) a.fill(0, s, i); s = -1; } }
}
function fade(a, out, f) { const n = a.length; let d = 0; for (let i = 0; i < n; i++) { d = a[i] ? d + 1 : 0; out[i] = Math.min(1, d / f); } d = 0; for (let i = n - 1; i >= 0; i--) { d = a[i] ? d + 1 : 0; out[i] = Math.min(out[i], d / f); } }
const at = (a, s) => { const f = wrapS(s), i = Math.floor(f) % N1; return lerp(a[i], a[(i + 1) % N1], f - Math.floor(f)); };
export const pianoAt = (s) => at(kf, s);
export const ditchAt = (s) => at(dtc, s);
/** Tramos continuos de quitamiedos: [{ side, a, b, fusta }]. fusta: barandilla de troncos en vez de chapa (LLOC.fusta). */
export const rails = [];
const fus = (i) => !!MT?.fusta?.(i);
for (const [side, r] of [[-1, dl], [1, dr]]) for (let i = 0, s = -1; i <= N1; i++) { if (i < N1 && r[i] && (s < 0 || fus(i) === fus(s))) { if (s < 0) s = i; } else if (s >= 0) { rails.push({ side, a: s, b: i - 1, ...(fus(s) && { fusta: true }) }); s = i < N1 && r[i] ? i : -1; } }
for (const [side, a, b] of DEF.defensa ?? []) { for (let i = rails.length; i--;) if (rails[i].side === side && rails[i].b > a && rails[i].a < b) rails.splice(i, 1); rails.push({ side, a, b }); } // tramos fijados por el mapa: [lado, principio, fin]
export const RAIL_LAT = 1.45;
/** Los extremos se abren hacia fuera: nadie se clava de frente en la punta. Junto al puente o al tunel empalman con su muro. */
export function railFlare({ a, b, fa, fb }, s) {
  if (fa) return fa[0] * (1 - smoothstep(0, fa[1], s - a)) + fb[0] * (1 - smoothstep(0, fb[1], b - s));
  const end = (e) => (Z.puente && Math.abs(e - Z.puente[0]) < 9 ? 0.19 : Math.abs(e - PORTAL_A) < 45 ? 1.0 : 0.75);
  return end(a) * (1 - smoothstep(0, 6, s - a)) + end(b) * (1 - smoothstep(0, 6, b - s));
}

if (MT) for (const r of rails) for (const [k, q, d] of [['a', 'fa', -1], ['b', 'fb', 1]]) { // cada punta acaba metida en algo: [cuanto se abre, en cuantos metros]
  const e = r[k], hay = (o, l) => { const p = sample(wrapS(e + d * o), 0, {}), c = sample(wrapS(e + d * o), r.side * (p.hw + l), {}); return T.heightAt(c.x, c.z) - p.y; };
  if (MT.fusta && rails.some((o) => o !== r && o.side === r.side && Math.abs(wrapS((d < 0 ? o.b : o.a) - e + LENGTH / 2) - LENGTH / 2) < 2.5)) r[q] = [0, 1]; // cambia de chapa a troncos: seguidas
  else if (MT.galeria && d < 0 && Math.abs(e - PORTAL_B) < 20) { r.a = MT.galeria[1] - 0.5; r[q] = [0.6, 9]; }
  else if (Z.puente && Math.abs(e - Z.puente[k === 'a' ? 1 : 0]) < 9) r[q] = [0.19, 6]; else if (PRETIL && Math.min(Math.abs(e - PRETIL.a), Math.abs(e - PRETIL.b)) < 4) r[q] = [0.08, 4];
  else if (d > 0 && Math.abs(e - PORTAL_A) < 20) { r.b = PORTAL_A - 15; r[q] = MT.railBoca ?? [2.1, 11]; } else if (d < 0 && Math.abs(e - PORTAL_B) < 20) { r.a = PORTAL_B + 15; r[q] = [2.1, 11]; } // detras del muro guia de la boca
  else if (hay(12, 5) > 0.7 && !enBoca(wrapS(e + d * 4), r.side)) { r[k] = Math.max(1, Math.min(LENGTH - 1, e + d * 20)); r[q] = [3.4, 15]; } // sale de la roca del desmonte unos metros antes de que se acabe
  else r[q] = MT.puntaBoca && d < 0 ? MT.puntaBoca : [1.5, 10]; // el arranque, de cara al trafico, se abre mas
}
if (MT?.puntaBoca) for (const r of rails) { const o = rails.find((o) => o !== r && o.side === r.side && o.a > r.b && o.a - r.b < 12); if (o) { r.b = o.a + 1; r.fb = [0, 1]; o.fa = [0, 1]; } } // dos quitamiedos casi seguidos: uno solo

// ---------------------------------------------------------------- terreno visible (y de colision)
/** Rejilla del relieve horneado (bake.mjs): n x n alturas cada 2 * half / n metros desde (-half, -half). */
export const RELIEF = { half: 4096, n: 1024, h: null };
/** Alturas del relieve: bicubica (Catmull-Rom), continua en pendiente. */
export function reliefAt(x, z) {
  const { half, n, h } = RELIEF, k = n / (2 * half), X = clamp((x + half) * k, 1, n - 3), Z = clamp((z + half) * k, 1, n - 3), i = Math.floor(X), j = Math.floor(Z), u = X - i, v = Z - j;
  const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))), row = (o) => cr(h[o - 1], h[o], h[o + 1], h[o + 2], u), o = j * n + i;
  return cr(row(o - n), row(o), row(o + n), row(o + 2 * n), v);
}
/** Crestas y barrancos de la sierra; nulo a menos de 70 m de la pista (alli manda heightAt). */
function sierra(x, z, p) { const a = smoothstep(70, 125, p.dist); if (T.detailAt(x, z)) return T.terrace(x, z, T.naturalHeight(x, z), p); const n = a < 1 ? T.naturalHeight(x, z) : 0; return a > 0 ? lerp(n, reliefAt(x, z), a) : n; }
export const farHeight = reliefAt;
/** Costa y llanos de fuera de BOUNDS, antes de erosionar (solo bake). farBase.d: distancia a la orilla. */
export function farBase(x, z) {
  if (T.farHeight) { farBase.d = T.MAR ? T.coastZ(x) - z : 1e4; return T.farHeight(x, z); }
  const B = T.BOUNDS, e = Math.hypot(Math.max(B.minX - x, 0, x - B.maxX), Math.max(B.minZ - z, 0, z - B.maxZ)); farBase.d = T.coastZ(x) - z;
  if (e <= 0) return T.naturalHeight(x, z);
  const f = smoothstep(0, 900, e), cz = T.coastZ(x) + f * (260 * fbm(x / 620, 3.7, 3, 61) + 90 * fbm(x / 170, 9.1, 3, 62)), d = (farBase.d = cz - z);
  const base = T.naturalHeight(x, clamp(z, B.minZ - 200, T.coastZ(x) - Math.max(d, -200)));
  return d <= 0 ? Math.max(-30, base) : base * (1 - 0.35 * f) + f * 20 * smoothstep(0, 40, d);
}
const _p = {};
/** Suelo real de la malla: heightAt, pero hundido bajo lo construido y con la colina cerrada sobre el tunel.
 *  out.lid: 1 si el punto esta en la cubierta del tunel; out.p: proyeccion. */
export function groundAt(x, z, out = {}) {
  const p = project(x, z, _p); out.p = p; out.lid = 0;
  const B = T.BOUNDS; if (x < B.minX || x > B.maxX || z < B.minZ || z > B.maxZ) { out.far = 1; return farHeight(x, z); }
  out.far = 0; if (p.dist > 90) return MT && T.detailAt(x, z) ? MT.subsol(x, z, sierra(x, z, p), p) : sierra(x, z, p);
  const { s, lat, hw, y } = p, al = Math.abs(lat);
  if (TUNELS.some((t) => inRange(s, Z[t.zona], 30))) {
    const di = tunnelDepth(s), over = 1.15 * Math.max(0, al - 11.5), top = y + VAULT.roof + 0.5 + over + (MT ? (MT.llom ? 0.3 * clamp(di, 0, 2.4) + 2.6 * Math.max(0, di - 2.4) : 2.6 * Math.max(0, di)) : Math.max(0, di)); // llom: rellano sobre la portada, para que el canto de la malla quede escondido tras la albardilla
    if (di > 0.4) { out.lid = 1; const n = T.naturalHeight(x, z); return Math.max(Math.min(n, top + smoothstep(18, 40, al) * 60), y + VAULT.roof - VAULT.talus * Math.max(0, al - (MT ? 13 : 11))); }
    const h = sink(T.heightAt(x, z), s, al, lat, hw, y); return di > -14 ? Math.min(h, top + smoothstep(18, 40, al) * 60) : h;
  }
  const h = T.heightAt(x, z); return sink(MT ? MT.subsol(x, z, h, p) : h, s, al, lat, hw, y);
}
/** Distancia al extremo del tramo de acera: ahi el terreno no se hunde, o quedaria un hoyo al acabar la losa. */
const endDist = (s) => { for (const [z] of SIDEWALKS) if (inRange(s, Z[z])) { const d = wrapS(s - Z[z][0]); return /^tunel/.test(z) ? 9 : Math.min(d, len(Z[z]) - d); } return 9; };
function sink(h, s, al, lat, hw, y) {
  const sw = T.sidewalk(s)[lat < 0 ? 0 : 1], e = sw ? hw + sw - 0.25 : hw + (pianoAt(s) > 0 ? 0.5 : -0.15);
  if (al < e) h = Math.min(h, y - 0.025 - 0.45 * smoothstep(e, e - 0.9, al) * (sw ? smoothstep(0.5, 3, endDist(s)) : 1));
  if (!sw) { const d = ditchAt(s); if (d && d * lat > 0 && (!MT || al < hw + 3.2)) h = Math.min(h, y - 0.02 - 0.34 * Math.abs(d) * smoothstep(1.35, 0.95, Math.abs(al - hw - 1.85))); }
  return h;
}
/** Los espigones son escollera, no arena: 1 en su lomo, desde la orilla mar adentro. */
const groyne = (x, d) => { let k = 0; if (d < 4) for (const [gx, len] of T.GROYNES) if (d > -len - 8) k = Math.max(k, smoothstep(5, 3, Math.abs(x - gx)) * smoothstep(4, 0, d)); return k; };
/** Mascaras de material: [arena, hierba, roca, borde de carretera, sierra] en 0..1. */
export function masksAt(x, z, g, out) {
  if (T.masks) return T.masks(x, z, g, out);
  const p = g.p, d = T.coastZ(x) - z, cape = clamp(smoothstep(545, 600, x) + smoothstep(-605, -665, x) + (T.terraceAt(x, z, p) > 5 ? 1 : Math.max(T.apron(x, z, p), groyne(x, d), smoothstep(-9, -3, T.puntaRock(x, z)))), 0, 1), n = fbm(x / 22, z / 22, 3, 88);
  let sand = (1 - smoothstep(64, 92, d + n * 26)) * (1 - cape), near = 0;
  if (g.far) sand *= 0.6 + 0.4 * n;
  if (!g.lid && p.dist < p.hw + 9) { const a = Math.abs(p.lat) - p.hw - T.sidewalk(p.s)[p.lat < 0 ? 0 : 1]; near = (1 - smoothstep(1.2, 4.5 + n * 2, a)) * (1 - sand); }
  out[0] = sand; out[1] = smoothstep(0.24, 0.0, fbm(x / 30, z / 30, 3, 77) + n * 0.12); out[2] = cape * (1 - smoothstep(45, 110, d)) + smoothstep(120, 260, g.y ?? 0) * 0.5; out[3] = near; out[4] = g.far ? 1 : smoothstep(85, 135, p.dist);
  return d;
}
/** Suelo a la vista para colocar cosas: la losa de un solar tapa la malla. */
export function sueloAt(x, z) { if (MT) { const y = T.terraceAt(x, z, project(x, z, _p)); if (y === y) return y; } return groundAt(x, z, {}); }
/** Altura de la superficie pisable mas alta: calzada, acera, tablero o terreno. */
export function surfaceHeight(x, z) {
  const p = project(x, z, {}), a = Math.abs(p.lat); if (p.dist > p.hw + 7.5) return T.heightAt(x, z);
  const sw = T.sidewalk(p.s)[p.lat < 0 ? 0 : 1]; if (a <= p.hw) return p.y;
  if (sw && a <= p.hw + sw) { const z_ = SIDEWALKS.find(([n]) => inRange(p.s, Z[n]))[0]; return p.y + curbHeight(p.s, z_); }
  return T.heightAt(x, z);
}
