// Formato de mundo.bin: [u32 largo de la cabecera][cabecera JSON][secciones], todo comprimido con deflate.
// Cada seccion es un vector de enteros en diferencias y con los bytes separados por planos (comprime ~4x mejor).
export const FILE = 'mundo.bin', VERSION = 1, LIGHT = 'movil/suelo.bin'; // LIGHT: triangulos del suelo para el movil (bake_movil.mjs)

/** Enteros (cualquier vector indexable) -> bytes. bytes: 1..4 por valor; stride: diferencia con el valor i - stride. */
export function encode(v, bytes, stride = 1) {
  const n = v.length, o = new Uint8Array(n * bytes), max = 2 ** (8 * bytes); for (let i = 0; i < n; i++) { const d = v[i] - (i >= stride ? v[i - stride] : 0), z = ((d << 1) ^ (d >> 31)) >>> 0; if (z >= max) throw new Error(`no cabe en ${bytes} bytes: ${d}`); for (let b = 0; b < bytes; b++) o[b * n + i] = z >>> (8 * b); } return o;
}
export function decode(u8, off, n, bytes, stride, out) {
  for (let i = 0; i < n; i++) { let z = u8[off + i]; if (bytes > 1) z |= u8[off + n + i] << 8; if (bytes > 2) z |= u8[off + 2 * n + i] << 16; if (bytes > 3) z |= u8[off + 3 * n + i] << 24; out[i] = ((z >>> 1) ^ -(z & 1)) + (i >= stride ? out[i - stride] : 0); } return out;
}
