// Adelgaza la version publicada sin perder nada: plugin de Vite que solo actua en `vite build`, sobre dist/. public/ no se toca.
// - Mallas (.glb y zombies.bin): formato de src/core/pack.js. Se comprueba que cada una se recupera identica; si no, la construccion falla.
// - Rapier: el paquete lleva su wasm incrustado como texto base64; se saca a un fichero propio comprimido.
// - Avisa si dist/ pasa de los 55 MB de docs/CONTRATO.md.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join, resolve, dirname, basename } from 'node:path';
import { MAGIC, unpack } from '../src/core/pack.js';

const LIMIT = 55e6, zip = (b) => deflateSync(b, { level: 9, memLevel: 9 });
const BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function planes(b, step, diff) {
  const n = b.length / step, o = Buffer.alloc(b.length);
  for (let k = 0, w = 0; k < step; k++) for (let i = 0, prev = 0; i < n; i++) { const v = b[i * step + k]; o[w++] = diff ? v - prev : v; prev = v; }
  return o;
}
/** Tramos [inicio, largo, paso] con la estructura de los datos; lo demas va como bytes sueltos. */
function glbParts(d) {
  const n = d.readUInt32LE(12), js = JSON.parse(d.subarray(20, 20 + n)), base = 28 + n;
  return js.bufferViews.map((v, i) => { const a = js.accessors?.find((q) => q.bufferView === i); return [base + (v.byteOffset ?? 0), v.byteLength, a ? v.byteStride ?? BYTES[a.componentType] * COUNT[a.type] : 1]; });
}
const LOD = { p: ['verts', 12], n: ['verts', 3], u: ['verts', 4], j: ['verts', 4], w: ['verts', 4], e: ['verts', 1], c: ['verts', 4], k: ['verts', 1], i: ['tris', 6] };
const zombieParts = (js) => js.types.flatMap((t) => t.lods.flatMap((l) => Object.entries(LOD).filter(([k]) => l[k] !== undefined).map(([k, [n, step]]) => [l[k], l[n] * step, step])));

export function pack(d, spans) {
  const parts = [], body = []; let at = 0;
  const put = (b, step) => { // gana el modo que menos ocupa
    let best = null; for (const [s, f] of step > 1 ? [[1, 0], [step, 0], [step, 1]] : [[1, 0], [1, 1]]) { const o = s === 1 && !f ? b : planes(b, s, f), z = zip(o).length; if (!best || z < best.z) best = { z, o, s, f }; }
    parts.push([b.length, best.s, best.f]); body.push(best.o);
  };
  for (const [from, len, step] of spans.slice().sort((a, b) => a[0] - b[0])) {
    if (from < at) throw new Error('tramos solapados'); if (from > at) put(d.subarray(at, from), 1);
    const whole = len - (len % step); if (whole) put(d.subarray(from, from + whole), step); if (whole < len) put(d.subarray(from + whole, from + len), 1); at = from + len;
  }
  if (at < d.length) put(d.subarray(at), 1);
  const head = Buffer.from(JSON.stringify({ size: d.length, parts })), n = Buffer.alloc(8); n.writeUInt32LE(MAGIC, 0); n.writeUInt32LE(head.length, 4);
  return Buffer.concat([n.subarray(0, 4), zip(Buffer.concat([n.subarray(4), head, ...body]))]);
}

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

export function slim() {
  let out, wasm;
  return {
    name: 'adelgaza', apply: 'build',
    configResolved(c) { out = resolve(c.root, c.build.outDir); },
    transform: {
      filter: { id: /rapier3d-compat[\\/]dist[\\/]rapier\.mjs/ },
      handler(code, id) {
        const m = code.match(/\{module_or_path:\w+\.toByteArray\("([A-Za-z0-9+/=]+)"\)\.buffer\}/); if (!m) throw new Error('Rapier ya no lleva el wasm como se esperaba: revisar tools/pack.mjs');
        wasm = this.emitFile({ type: 'asset', name: 'rapier.bin', source: zip(Buffer.from(m[1], 'base64')) });
        return { code: code.replace(m[0], () => `{module_or_path:fetch(import.meta.ROLLUP_FILE_URL_${wasm}).then((r)=>{if(!r.ok)throw new Error("rapier: "+r.status);return new Response(r.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()})}`), map: null };
      },
    },
    async closeBundle() {
      const dir = join(out, 'models'); if (!existsSync(dir)) throw new Error(`no encuentro ${dir}`); let a = 0, b = 0;
      for (const f of walk(dir).filter((f) => /\.glb$|zombies\.bin$/.test(f))) {
        const d = readFileSync(f); if (d.readUInt32LE(0) === MAGIC) continue;
        const z = pack(d, basename(f) === 'zombies.bin' ? zombieParts(JSON.parse(readFileSync(join(dirname(f), 'zombies.json')))) : glbParts(d));
        if (!Buffer.from(await unpack(new Uint8Array(z).buffer)).equals(d)) throw new Error(`${f} no se recupera identico`);
        writeFileSync(f, z); a += d.length; b += z.length;
      }
      const total = walk(out).reduce((n, f) => n + statSync(f).size, 0), mb = (n) => (n / 1e6).toFixed(1) + ' MB';
      console.log(`mallas ${mb(a)} -> ${mb(b)}; dist/ ocupa ${mb(total)}`); if (total > LIMIT) console.warn(`AVISO: dist/ pasa de ${mb(LIMIT)} (docs/CONTRATO.md)`);
    },
  };
}
