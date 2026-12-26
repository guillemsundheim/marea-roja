// Trae los trozos del juego (codigo y ficheros) sin rendirse a la primera.
// Al publicar una version, la web borra los ficheros de la anterior: una pagina guardada en el navegador puede pedir uno
// que ya no existe. Si hay version nueva, index.html recarga la pagina y esta promesa no termina; si es la red, se
// reintenta y, si no hay manera, el error sale marcado con .red para que main.js lo cuente en vez de seguir a medias.
// Un modulo que revienta al evaluarse no se arregla repitiendo ni es culpa de la conexion: ese error sale tal cual.

/** Error del propio codigo. Un import() o un fetch que no llega tambien es TypeError, y en Safari con el texto en la lengua del sistema: se mira si habla como un fallo de JS. */
export const deCodigo = (e) => e instanceof ReferenceError || e instanceof RangeError || e instanceof SyntaxError
  || (e instanceof TypeError && /undefined|\bnull\b|is not (an?|iterable|defined|extensible)\b|reading '|read.?only|constant/i.test(e.message) && !/fetch|imported|importing/i.test(e.message));

export async function need(load, tries = 3) {
  for (let i = 1; ; i++) {
    try { return await load(); } catch (e) {
      if (import.meta.env?.DEV) throw e;
      if (await globalThis.__version?.stale()) return new Promise(() => {});
      if (deCodigo(e)) throw e;
      if (i >= tries) throw Object.assign(e instanceof Error ? e : new Error('no llega'), { red: true });
      await new Promise((r) => setTimeout(r, 700 * i));
    }
  }
}

/** Los ficheros de public/ no llevan huella: la primera vez que se abre una version se confirma que los guardados siguen valiendo. */
export const FRESH = globalThis.__version?.nueva ? { cache: 'no-cache' } : undefined;
/** fetch que falla si no llega el fichero de verdad (hay webs que ante uno que falta devuelven su portada). */
export async function traer(url) {
  const r = await fetch(url, FRESH); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error(`${url}: ${r.status}`);
  return r;
}
