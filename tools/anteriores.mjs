// Conserva en dist/assets los ficheros con huella de la version que esta publicada ahora: quien tenga su pagina guardada
// en el navegador (GitHub Pages deja guardarla 10 minutos) o abierta puede seguir pidiendolos despues de subir otra.
// assets/anteriores.json apunta desde cuando sobra cada uno; pasada una hora ya no se arrastran.
// Uso: node tools/anteriores.mjs https://usuario.github.io/juego/ [dist]. Si algo falla avisa, pero no impide publicar.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

const web = new URL(process.argv[2].replace(/\/*$/, '/')), dir = (process.argv[3] ?? 'dist') + '/assets/', now = Date.now(), HOUR = 36e5;
const NAME = /[\w.-]*\w-[\w-]{8}\.(?:js|css|bin|wasm)\b/g, names = (b) => b.toString().match(NAME) ?? []; // solo nombres sueltos: nada de rutas
const warn = (m) => console.log('::warning::' + m), lost = [];
async function get(path) { // null si no existe; insiste si la web no contesta bien
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(new URL(path, web), { cache: 'no-store', signal: AbortSignal.timeout(20000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(`${path}: ${r.status}`);
      if (!path) console.log(`Pagina publicada: ${r.headers.get('last-modified')} (copia de hace ${r.headers.get('age') ?? 0} s)`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { if (i >= 3) { lost.push(path || 'la pagina'); return null; } await new Promise((k) => setTimeout(k, 1000 * i)); }
  }
}

try {
  const page = await get(''); if (!page) throw new Error('la web no responde');
  let old = {}; try { old = JSON.parse(await get('assets/anteriores.json') ?? '{}'); } catch { /* lista rota: se empieza otra */ }
  const seen = new Set(), kept = {}; let bytes = 0;
  mkdirSync(dir, { recursive: true });
  const save = async (n, since) => {
    const data = await get('assets/' + n); if (!data) return [];
    if (!existsSync(dir + n)) { writeFileSync(dir + n, data); kept[n] = since; bytes += data.length; }
    return /\.(js|css)$/.test(n) ? names(data) : [];
  };
  for (let todo = names(page); todo.length;) { // la version publicada, siguiendo los nombres de un fichero a otro
    const fresh = [...new Set(todo)].filter((n) => !seen.has(n)); fresh.forEach((n) => seen.add(n));
    todo = (await Promise.all(fresh.map((n) => save(n, now)))).flat();
  }
  if (!seen.size) warn('La pagina publicada no nombra ningun fichero: revisar tools/anteriores.mjs');
  await Promise.all(Object.entries(old).filter(([n, t]) => !seen.has(n) && names(n)[0] === n && now - t < HOUR).map(([n, t]) => save(n, t))); // y las de hace un rato
  writeFileSync(dir + 'anteriores.json', JSON.stringify(kept));
  if (lost.length) warn('No han llegado: ' + lost.join(', '));
  console.log(`Versiones anteriores: ${Object.keys(kept).length} ficheros conservados (${(bytes / 1e6).toFixed(1)} MB)\n${Object.keys(kept).sort().join('\n')}`);
} catch (e) { warn(`No se conservan los ficheros de la version anterior: ${e.message}`); }
