// Mallas comprimidas de la version publicada. `vite build` (tools/pack.mjs) reescribe los .glb y zombies.bin de dist/ con este
// formato y el mismo nombre; en desarrollo van tal cual. unpack() devuelve el fichero original, byte a byte, venga como venga.
// ['MRZ1'][deflate de: u32 largo de cabecera | cabecera JSON { size, parts: [[largo, paso, dif]...] } | trozos seguidos]
// paso > 1: el trozo son elementos de `paso` bytes guardados por planos (todos los primeros bytes, todos los segundos...);
// dif: cada byte es la diferencia con el del elemento anterior.
export const MAGIC = 0x315a524d;

export async function unpack(buf) {
  if (buf.byteLength < 8 || new DataView(buf).getUint32(0, true) !== MAGIC) return buf;
  const raw = await new Response(new Blob([new Uint8Array(buf, 4)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const src = new Uint8Array(raw), hl = new DataView(raw).getUint32(0, true), { size, parts } = JSON.parse(new TextDecoder().decode(src.subarray(4, 4 + hl))), out = new Uint8Array(size);
  let s = 4 + hl, o = 0;
  for (const [len, step, diff] of parts) {
    if (step === 1 && !diff) out.set(src.subarray(s, s + len), o);
    else { const n = len / step; for (let k = 0; k < step; k++) { let i = s + k * n, prev = 0; for (let q = o + k, end = o + len; q < end; q += step) out[q] = prev = diff ? (prev + src[i++]) & 255 : src[i++]; } }
    s += len; o += len;
  }
  if (o !== size || s !== src.length) throw new Error('fichero comprimido incompleto');
  return out.buffer;
}
