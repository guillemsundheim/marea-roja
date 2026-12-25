// Hornea el mundo: relieve erosionado, malla del suelo, hierba y rocas -> public/textures/terrain/mundo.bin (~20 s).
//   node src/world/terrain/bake.mjs
// Hay que repetirlo si cambian src/core/track.js o layout.js, relief.js, ground.js, sowTurf() o sowRocks().
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { RELIEF } from './layout.js';
import { buildRelief } from './relief.js';
import { buildGround } from './ground.js';
import { FILE, VERSION, encode } from './pack.js';
import { sowTurf } from './turf.js';
import { sowRocks } from './rocks.js';

const t0 = performance.now(), log = (m) => console.log(`${((performance.now() - t0) / 1000).toFixed(1)} s  ${m}`), out = process.argv[2] ?? fileURLToPath(new URL('../../../public/textures/terrain/' + FILE, import.meta.url));
const R = buildRelief((m) => log('erosion ' + m)), n = R.n, rows = 660, m = n / 2, Q = Math.round;
// el juego ve las alturas cuantizadas: se cuantizan antes de usarlas
const q = new Int32Array(n * rows), dv = new Int32Array(n * rows); for (let i = 0; i < n * rows; i++) { const x = i % n - n / 2, z = Math.floor(i / n) - n / 2; q[i] = Math.hypot(x, z) * R.dx > 4000 ? 7000 : Q((R.h[i] + 40) * 100); }
for (let i = 0; i < n * rows; i++) dv[i] = q[i] - (i >= n ? q[i - n] : 0);
RELIEF.n = n; RELIEF.h = new Float32Array(n * n).fill(-30); for (let i = 0; i < n * rows; i++) RELIEF.h[i] = q[i] / 100 - 40;
const half = (a) => { const o = new Int32Array(m * (rows / 2)); for (let j = 0; j < rows / 2; j++) for (let i = 0; i < m; i++) { const k = 2 * j * n + 2 * i; o[j * m + i] = Q(((a[k] + a[k + 1] + a[k + n] + a[k + n + 1]) / 4) * 63) * 4; } return o; };
const g = buildGround({ even: true }); log(`suelo: ${g.n} vertices, ${g.chunks.reduce((a, c) => a + c.idx.length / 3, 0)} triangulos`);
const turf = sowTurf(); log(`hierba: ${turf.length / 6}`); const rocks = sowRocks(); log(`rocas: ${rocks.length / 12}`);
const idx = new Int32Array(g.chunks.reduce((a, c) => a + c.idx.length, 0)); { let o = 0; for (const c of g.chunks) { idx.set(c.idx, o); o += c.idx.length; } }
const map = (a, f) => Int32Array.from(a, f), sections = [], bufs = [], add = (name, v, bytes, stride) => { const b = encode(v, bytes, stride); sections.push([name, v.length, bytes, stride]); bufs.push(b); log(`${name.padEnd(7)} ${(b.length / 1024).toFixed(0).padStart(6)} KB -> ${(zlib.deflateSync(b, { level: 9 }).length / 1024).toFixed(0)} KB`); };
add('relief', dv, 3, 1); add('flow', half(R.flow), 2, 1); add('cav', half(R.cav), 2, 1);
add('x', map(g.x, (v) => Q(v * 2)), 2, 1); add('z', map(g.z, (v) => Q(v * 2)), 2, 1); add('y', map(g.y, (v) => Q((v + 40) * 1000)), 3, 1); add('coast', map(g.coast, (v) => Q(v * 100)), 2, 1); add('mask', map(g.mask, (v) => v & 0xfc), 2, 4); add('idx', idx, 4, 3);
add('turf', turf, 3, 6); add('rocks', rocks, 3, 12);
const head = Buffer.from(JSON.stringify({ version: VERSION, relief: { n, rows, m }, verts: g.n, chunks: g.chunks.map((c) => [c.idx.length, c.size]), sections })), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
const z = zlib.deflateSync(Buffer.concat([len, head, ...bufs]), { level: 9 }); fs.writeFileSync(out, z); log(`${out}: ${(z.length / 1024).toFixed(0)} KB`);
