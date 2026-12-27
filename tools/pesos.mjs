// Lo que baja cada mapa, en ordenador y en telefono, contado sobre una carpeta ya construida. Lo llama tools/pack.mjs al final de `vite build`;
// suelto: node tools/pesos.mjs [dist]. Con la lista de preload.js mas el terreno y los coches; el codigo se cuenta entero (es una cota por arriba).
// Falla si un mapa pide un fichero que no esta: es una caida al cargar que en desarrollo a veces no se ve. Avisa de los que no pide nadie.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Bytes por mapa (docs/CONTRATO.md) y del sitio entero. GitHub Pages admite 1 GB, pero hay que subirlo todo cada vez. */
export const LIMIT = { ordenador: 60e6, telefono: 40e6, web: 200e6 };
const ME = fileURLToPath(import.meta.url), LANGS = ['es', 'en', 'ca', 'eu', 'gl'];

/** Ficheros que pide un mapa. Cada mapa se decide una sola vez por pagina, asi que cada lista sale de su propio proceso, con una direccion de mentira. */
async function lista(mapa, movil, lang) {
  globalThis.location = new URL(`http://localhost/?mapa=${mapa}&movil=${movil}`); (await import('../src/core/i18n.js')).setLang(lang); // antes que preload.js, que mira la lengua al cargarse
  const [{ WORLD, CARS }, { LAYERS }, { DEF }, { ligero }] = await Promise.all([import('../src/core/preload.js'), import('../src/world/terrain/textures.js'), import('../src/core/track.js'), import('../src/core/ligero.js')]);
  const T = 'textures/terrain/', capes = { ...(DEF.roca === 'pissarra' && { rock: 'neu_pissarra' }), ...DEF.capes }, { FILE, LIGHT } = DEF.horneado; // igual que textures.js
  return [...WORLD, ...CARS, T + FILE, ...(movil === '1' && LIGHT ? [T + LIGHT] : []), ligero(T + 'roadwear.webp'), ...LAYERS.flatMap((n) => ['col', 'nrm', 'orm'].map((k) => ligero(`${T}${capes[n] ?? n}_${k}.webp`)))];
}
const pide = (...a) => JSON.parse(execFileSync(process.execPath, [ME, '--lista', ...a], { encoding: 'utf8', cwd: resolve(ME, '../..') }).split('\n').at(-2));
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

export async function pesos(out) {
  const { MAPAS } = await import('../src/core/mapa.js'), mb = (n) => (n / 1e6).toFixed(1).padStart(6) + ' MB', url = (f) => relative(out, f).replaceAll('\\', '/'), all = walk(out), size = new Map(all.map((f) => [url(f), statSync(f).size]));
  const total = [...size.values()].reduce((a, b) => a + b, 0), used = new Set(), falta = new Set(), avisos = [];
  const codigo = all.filter((f) => /^(assets\/|index\.html$)/.test(url(f))).reduce((n, f) => n + (/\.(js|css|html)$/.test(f) ? deflateSync(readFileSync(f)).length : statSync(f).size), 0); // el servidor manda el texto comprimido
  console.log(`codigo ${mb(codigo).trim()}, con el fisico`);
  for (const mapa of MAPAS) for (const [aparato, movil] of [['ordenador', 0], ['telefono', 1]]) {
    let peor = 0;
    for (const lang of LANGS) {
      let n = codigo; for (let f of new Set(pide(mapa, String(movil), lang))) { if (!size.has(f) && f.includes('movil/')) f = f.replace('movil/', ''); if (!size.has(f)) { falta.add(`${mapa}: ${f}`); continue; } used.add(f); n += size.get(f); } // sin copia ligera se pide la entera
      peor = Math.max(peor, n);
    }
    console.log(`${mapa.padEnd(11)} ${aparato.padEnd(10)} ${mb(peor)}`); if (peor > LIMIT[aparato]) avisos.push(`${mapa} en ${aparato} pasa de ${mb(LIMIT[aparato]).trim()}`);
  }
  const sobra = [...size].filter(([f, n]) => /^(models|textures)\//.test(f) && !used.has(f) && !(f.includes('movil/') && used.has(f.replace('movil/', '')) && n < 3e5)).map(([f]) => f);
  if (sobra.length) avisos.push(`nadie pide ${sobra.length} ficheros (${mb(sobra.reduce((n, f) => n + size.get(f), 0)).trim()}): ${sobra.join(', ')}`);
  console.log(`web entera   ${mb(total)}`); if (total > LIMIT.web) avisos.push(`la web pasa de ${mb(LIMIT.web).trim()}`);
  for (const a of avisos) console.warn('AVISO: ' + a); if (falta.size) throw new Error(`faltan ficheros:\n  ${[...falta].join('\n  ')}`);
}

if (process.argv[1] && resolve(process.argv[1]) === ME) {
  if (process.argv[2] === '--lista') console.log(JSON.stringify(await lista(...process.argv.slice(3))));
  else if (existsSync(process.argv[2] ?? 'dist')) await pesos(resolve(process.argv[2] ?? 'dist')); else { console.error('no hay carpeta construida'); process.exit(1); }
}
