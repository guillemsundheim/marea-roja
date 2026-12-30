// Suelo ligero para el movil: otra lista de triangulos, mas gruesa, sobre los MISMOS vertices de mundo.bin -> public/textures/terrain/movil/suelo.bin.
//   node src/world/terrain/bake_movil.mjs [--mapa=montserrat]      (despues de bake.mjs, siempre que cambie mundo.bin; ~5 s)
// Solo se dibuja: las ruedas siguen pisando la malla fina, asi que el coche se conduce igual que en el ordenador. Donde el
// suelo se mete bajo la calzada, la acera o el tunel las celdas son las mismas de 1 m, para que no asome por los bordillos.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as T from '../../core/track.js';
import { RELIEF } from './layout.js';
import { FINEST, TARGET, buildGround, cantoLosa, offBy } from './ground.js';
import { FILE, LIGHT, VERSION, encode, decode } from './pack.js';

const far = (d) => (d < 24 ? 2 : d < 50 ? 4 : d < 115 ? 8 : d < 420 ? 16 : d < 1000 ? 32 : 64), q = {};
// Taludes y rocas: donde la celda gruesa se aparta del suelo real mas de lo que se admite a esa distancia, se parte (nunca mas fina que la original)
const TOL = T.LLOC ? (d) => (d < 26 ? 0.3 : d < 60 ? 0.8 : d < 140 ? 2 : 5) : (d) => (d < 26 ? 0.12 : d < 60 ? 0.35 : d < 140 ? 1.2 : 4);
const rough = (d, x, z, size) => TARGET(d, x, z, size) < size && offBy(x, z, size, Math.max(FINEST(d, x, z), size / 8), TOL(d));
const prima = (d, x, z, size) => T.LLOC?.fi?.(x, z, size) && TARGET(d, x, z, size) < size && offBy(x, z, size, size > 8 ? 2 : 1, 0.1); // LLOC.fi: pegado a una pared o a unos peldanos no se admite error
const target = (d, x, z, size) => { const t = base(d, x, z, size); if (size > 1 && size <= Math.min(t, 32) && prima(d, x, z, size)) return size / 2; return size <= t && size <= 32 && d < 420 && rough(d, x, z, size) ? size / 2 : t; };
const base = (d, x, z, size) => {
  if (T.LLOC && size <= 32 && d < 130 && cantoLosa(x, z, size)) return 1;
  if (d > 40 || size > 32) return far(d);
  T.project(x, z, q); const al = Math.abs(q.lat), r = size * 0.75, e = [-4, 0, 4].map((k) => q.hw + (T.sidewalk(T.wrapS(q.s + k))[q.lat < 0 ? 0 : 1] || 0.1)), lo = Math.min(...e), hi = Math.max(...e);
  const bridge = T.ZONES.puente && [0, 1].some((k) => Math.abs(q.s - T.ZONES.puente[k]) < 5) && al < 20, inside = !bridge && al + r < lo - 2; // del todo tapado: no se dibuja, da igual
  if (T.inRange(q.s, T.ZONES.tunel, 14) && al - r < 16) return 1;
  return bridge || (!inside && al - r < hi + 1) ? 1 : far(d);
};
const piece = (s) => (s <= 4 ? 400 : s <= 16 ? 2048 : 8192);
const dir = new URL('../../../public/textures/terrain/', import.meta.url), path = (f) => fileURLToPath(new URL(f, dir)), log = console.log;
const u8 = new Uint8Array(zlib.inflateSync(fs.readFileSync(path(FILE)))), hl = new DataView(u8.buffer, u8.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + hl)));
let off = 4 + hl; const S = {}; for (const [name, n, bytes, stride] of head.sections) { if (['relief', 'x', 'y', 'z', 'idx'].includes(name)) S[name] = decode(u8, off, n, bytes, stride, new Int32Array(n)); off += n * bytes; }
const { n, rows } = head.relief, R = S.relief, H = new Float32Array(n * n).fill(-30); for (let j = 0; j < rows; j++) for (let i = 0, o = j * n; i < n; i++, o++) { if (j) R[o] += R[o - n]; H[o] = R[o] / 100 - 40; }
RELIEF.n = n; RELIEF.h = H;

const g = buildGround({ target, piece, even: true }), key = (x, z) => x * 65536 + z, at = new Map(); for (let i = 0; i < head.verts; i++) at.set(key(S.x[i], S.z[i]), i);
// los vertices gruesos existen todos en la malla fina, salvo en el borde de mar abierto: alli, bajo el agua, el triangulo sobra
let lost = 0; const chunks = []; for (const c of g.chunks) { const o = []; for (let i = 0; i < c.idx.length; i += 3) { const t = [0, 1, 2].map((k) => at.get(key(Math.round(g.x[c.idx[i + k]] * 2), Math.round(g.z[c.idx[i + k]] * 2)))); if (t.includes(undefined)) { if (Math.max(...[0, 1, 2].map((k) => g.y[c.idx[i + k]])) > -2) lost++; } else o.push(...t); } if (o.length) chunks.push({ idx: o, size: c.size }); }
const tris = chunks.reduce((a, c) => a + c.idx.length / 3, 0); log(`${S.idx.length / 3} -> ${tris} triangulos, ${head.chunks.length} -> ${chunks.length} trozos; sin vertice en tierra: ${lost}`); if (lost) throw new Error('la malla gruesa no encaja en la fina');

// grietas: un lado que solo usa un triangulo no puede tener vertices en medio
{
  const edges = new Map(), used = new Set(); for (const c of chunks) for (let i = 0; i < c.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = c.idx[i + k], b = c.idx[i + (k + 1) % 3], e = Math.min(a, b) + '|' + Math.max(a, b); edges.set(e, (edges.get(e) ?? 0) + 1); used.add(a); }
  const spot = new Set([...used].map((i) => key(S.x[i], S.z[i]))); let torn = 0;
  for (const [e, n] of edges) { if (n !== 1) continue; const [a, b] = e.split('|').map(Number), dx = S.x[b] - S.x[a], dz = S.z[b] - S.z[a], m = Math.max(Math.abs(dx), Math.abs(dz)); for (let i = 1; i < m; i++) { const x = S.x[a] + (dx * i) / m, z = S.z[a] + (dz * i) / m; if (Number.isInteger(x) && Number.isInteger(z) && spot.has(key(x, z))) { torn++; break; } } }
  log(`uniones abiertas: ${torn}`); if (torn) throw new Error('quedan grietas en el suelo ligero');
}
// cuanto se separa lo que se ve de lo que se pisa, por distancia a la pista: cada vertice fino contra el triangulo grueso que lo cubre
{
  const cell = 16, grid = new Map(), p = {}, bins = [15, 34, 66, 130, 420].map((d) => ({ d, n: 0, s: 0, m: 0, e: [] })), X = (i) => S.x[i] / 2, Y = (i) => S.y[i] / 1000 - 40, Z = (i) => S.z[i] / 2;
  for (const c of chunks) for (let i = 0; i < c.idx.length; i += 3) { const t = c.idx.slice(i, i + 3), x = t.map(X), z = t.map(Z); for (let a = Math.floor(Math.min(...x) / cell); a <= Math.floor(Math.max(...x) / cell); a++) for (let b = Math.floor(Math.min(...z) / cell); b <= Math.floor(Math.max(...z) / cell); b++) { const k = a + '|' + b; (grid.get(k) ?? grid.set(k, []).get(k)).push(t); } }
  for (let i = 0; i < head.verts; i += 3) {
    const x = X(i), z = Z(i), q = T.project(x, z, p).dist, bin = bins.find((b) => q < b.d); if (!bin) continue;
    for (const [a, b, c] of grid.get(Math.floor(x / cell) + '|' + Math.floor(z / cell)) ?? []) {
      const d = (Z(b) - Z(c)) * (X(a) - X(c)) + (X(c) - X(b)) * (Z(a) - Z(c)), u = ((Z(b) - Z(c)) * (x - X(c)) + (X(c) - X(b)) * (z - Z(c))) / d, v = ((Z(c) - Z(a)) * (x - X(c)) + (X(a) - X(c)) * (z - Z(c))) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      bin.e.push(Math.abs(u * Y(a) + v * Y(b) + (1 - u - v) * Y(c) - Y(i))); break;
    }
  }
  const by = {}; for (const c of g.chunks) for (let i = 0; i < c.idx.length; i += 3) { const [a, b, d] = c.idx.slice(i, i + 3), s = Math.max(Math.abs(g.x[a] - g.x[b]), Math.abs(g.x[a] - g.x[d]), Math.abs(g.z[a] - g.z[b]), Math.abs(g.z[a] - g.z[d])); by[s] = (by[s] ?? 0) + 1; } log('triangulos por lado de celda (m):', JSON.stringify(by));
  for (const b of bins) { b.e.sort((x, y) => x - y); const q = (f) => (b.e[Math.floor((b.e.length - 1) * f)] ?? 0).toFixed(2); log(`hasta ${b.d} m: mediana ${q(0.5)}, 95 % ${q(0.95)}, maximo ${q(1)} m`); }
}
const idx = new Int32Array(tris * 3); { let o = 0; for (const c of chunks) { idx.set(c.idx, o); o += c.idx.length; } }
const paso = T.LLOC ? { stride: 1 } : {}, body = encode(idx, 4, paso.stride ?? 3), top = Buffer.from(JSON.stringify({ version: VERSION, ...paso, verts: head.verts, fine: S.idx.length, n: idx.length, chunks: chunks.map((c) => [c.idx.length, c.size]) })), len = Buffer.alloc(4); len.writeUInt32LE(top.length);
const z = zlib.deflateSync(Buffer.concat([len, top, body]), { level: 9 }), out = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? path(LIGHT); fs.writeFileSync(out, z); log(`${out}: ${(z.length / 1024).toFixed(0)} KB`);
