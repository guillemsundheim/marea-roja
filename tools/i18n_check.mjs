// Comprueba las lenguas contra src/i18n/es.js: mismas claves, listas, huecos {x} y etiquetas, letras que existan en la fuente propia y largos razonables.
// node tools/i18n_check.mjs [en ca eu gl]   Sale con 1 si hay errores; los avisos de largo no cuentan como error.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { CHARS } from '../src/ui/glyphs.js';
import { MAPAS, KM } from '../src/core/mapa.js';
import es from '../src/i18n/es.js';

const langs = process.argv.length > 2 ? process.argv.slice(2) : ['en', 'ca', 'eu', 'gl'];
const BODY = /^(sala\.(?!titulo|crear|enviar|copiado|copialo|salir|reintentar|tu$|amigo|fuera|acaba)|mapas\.(bajada|nota|\w+\.lema)$|rotulo|fallo|carga|pausa\.bajada|cortina\.(consejos|teclado|tactil)|tactil\.(?!desliza|gas|freno|derrape|toca|gira$)|ajustes\.(bajada|credito)|controles\.(?!titulo|teclado|mando)|dificultad\.\w+\.nota|coche\.\w+\.(lema|historia)|final\.\w+\.lines|cuenta\.(mesa|vuelta1|vueltasN|banistas|rivales|mejorCombo|ninguna|porHacer))/; // textos que no van con la fuente propia
const MAX = [[/^sala\.(crear|enviar|copiado|copialo|salir|reintentar)$/, 18], [/^sala\.(tu|amigo)$/, 12], [/^mapas\.(titulo|garaje|ir)$/, 20], [/^mapas\.largo$/, 26], [/^garaje\.(velocidad|empuje|agarre|blindaje|peso|pintura|dificultad|vueltas)$/, 11], [/^ajustes\.(idioma|calidad|volumen|musica|efectos|giro|marcador)$/, 17], [/^ajustes\.(movil|baja|media|alta|ultra)$/, 9], [/^dificultad\.\w+\.nombre$/, 9],
  [/^controles\.(?!titulo|bajada)/, 23], [/^tecla\./, 11], [/^tactil\.(gas|freno|derrape|toca)$/, 9], [/^tactil\.(girar|acelera|frena|nitro|derrapa|repara|camara|mapa)$/, 32], [/^menu\.(?!seguro|reparto)/, 17], [/^bidon\.\w+\.nombre$/, 24], [/^frases\./, 42], [/^coche\.\w+\.nombre$/, 17], [/^aviso\.\w+Sub$/, 50], [/^cuenta\.(pagado|moroso)$/, 10], [/^hud\.ya$/, 12]];
const known = new Set(CHARS.flatMap((c) => [c, c.toLocaleLowerCase('es')]).concat(' '));
const holes = (s) => (s.match(/\{\w+\}|<[^>]+>/g) ?? []).sort().join(' ');
let bad = 0; const err = (...a) => { bad++; console.log('ERROR', ...a); }, warn = (...a) => console.log('largo', ...a);

/** Letras de la fuente propia y largo. */
function texto(l, key, a, b) {
  if (!BODY.test(key)) { const no = [...b.replace(/<[^>]+>|\{\w+\}/g, '')].filter((c) => !known.has(c)); if (no.length) err(l, key, `letras sin dibujo en la fuente: ${no.join(' ')}`); }
  const m = key.startsWith('rotulo.') ? [0, Math.ceil(a.length * 1.2)] : MAX.find(([r]) => r.test(key)); if (m && b.length > Math.max(m[1], a.length)) warn(l, key, `${b.length} > ${m[1]}: "${b}"`);
}
const suelto = (l, b, key) => { if (typeof b === 'string') texto(l, key, '', b); else for (const k in b) suelto(l, b[k], `${key}.${k}`); };
function walk(l, a, b, full) {
  const key = full.replace(/^mapas\.\w+\.textos\./, ''); // los textos propios de un mapa cumplen lo mismo que los que sustituyen
  if (typeof a === 'string') {
    if (typeof b !== 'string' || !b.trim()) return err(l, key, 'falta o no es texto');
    if (holes(a) !== holes(b)) err(l, key, `huecos distintos: "${a}" / "${b}"`);
    texto(l, key, a, b);
  } else if (Array.isArray(a)) {
    if (!Array.isArray(b) || !b.length) return err(l, key, 'falta la lista');
    if (b.length < a.length) err(l, key, `lista corta: ${b.length} de ${a.length}`); if (new Set(b).size !== b.length) err(l, key, 'frases repetidas en la lista');
    b.forEach((s, i) => walk(l, a[Math.min(i, a.length - 1)], s, `${key}.${i}`));
  } else {
    if (!b || typeof b !== 'object') return err(l, key, 'falta el grupo');
    if (/^mapas\.\w+\.textos\.(frases|bidon)$/.test(full)) return suelto(l, b, key); // cada lengua cambia las bromas que le hacen falta: lo demas lo mira encima()
    for (const k in a) walk(l, a[k], b[k], full ? `${full}.${k}` : k);
    for (const k in b) if (!(k in a)) err(l, `${key}.${k}`, 'sobra');
  }
}
/** Lo que un mapa pone encima ha de existir debajo, con los mismos huecos; { 1: '...' } sobre una lista cambia esa frase, y los numeros que siguen al ultimo la alargan. */
function encima(l, a, b, key) {
  for (const k in b) {
    const v = b[k], q = `${key}.${k}`, u = a?.[k] ?? (Array.isArray(a) && (+k === a.length || k - 1 in b) ? a[0] : undefined); if (u === undefined) { err(l, q, 'no hay texto comun al que sustituir'); continue; }
    if (v && typeof v === 'object' && !Array.isArray(v)) { encima(l, u, v, q); continue; }
    if (Array.isArray(u) !== Array.isArray(v)) { err(l, q, 'uno es lista y el otro no'); continue; }
    const has = new Set([].concat(u).map(holes)); for (const s of [].concat(v)) if (!has.has(holes(s))) err(l, q, `huecos distintos de los del texto comun: "${s}"`);
  }
}
for (const l of ['es', ...langs]) {
  const d = (await import(`../src/i18n/${l}.js`)).default; walk(l, es, d, '');
  for (const m of MAPAS) if (d.mapas?.[m]) encima(l, d, d.mapas[m].textos ?? {}, `mapas.${m}.textos`); else err(l, 'mapas.' + m, 'falta el mapa');
}
// lo que dicen las postales que mide cada vuelta
for (const m of MAPAS) { const km = +execFileSync(process.execPath, ['--input-type=module', '-e', "console.log((await import('./src/core/track.js')).LENGTH / 1000)"], { env: { ...process.env, MAPA: m } }); if (Math.abs(km - KM[m]) > 0.05) err('es', 'KM.' + m, `src/core/mapa.js dice ${KM[m]} y la vuelta mide ${km.toFixed(3)}`); }

// carteles del decorado: mismas claves; largos orientativos (se estrechan para caber)
const signs = async (l) => (await import(`../dev/carteles/${l}.js`)).default, model = await signs('es');
const flat = (o, k = '') => typeof o === 'string' ? [[k, o]] : Object.entries(o).flatMap(([q, v]) => flat(v, k ? `${k}.${q}` : q));
for (const l of langs) {
  const a = flat(model), b = new Map(flat(await signs(l))); if (b.size !== a.length) err(l, 'carteles', `${b.size} textos y deben ser ${a.length}`);
  for (const [k, s] of a) { const v = b.get(k); if (!v?.trim()) err(l, 'carteles.' + k, 'falta'); else if (v.length > Math.ceil(s.length * 1.3) + 1) warn(l, 'carteles.' + k, `${v.length} / ${s.length}: "${v}"`); }
}

// ropa de los bañistas: hay textura propia justo en las lenguas cuyo texto cambia
const { ROPA } = await import('../src/world/zombies/ropa.js');
for (const [tipo, k] of [['socorrista', 'camiseta'], ['heladero', 'helados']]) for (const l of langs) {
  const other = (await signs(l))[k] !== model[k], has = existsSync(new URL(`../public/models/zombies/${tipo}_color_${l}.webp`, import.meta.url));
  if (other !== ROPA[tipo].includes(l) || (other && !has)) err(l, 'carteles.' + k, `no cuadra con ROPA.${tipo} o falta su textura (tools/blender/zombie_ropa.py)`);
  else if (other && statSync(new URL(`../public/models/zombies/${tipo}_color_${l}.webp`, import.meta.url)).mtimeMs < statSync(new URL(`../public/models/zombies/${tipo}_color.webp`, import.meta.url)).mtimeMs) console.log('fecha', l, `${tipo}_color_${l}.webp es anterior a la española: si has rehecho el personaje, pasa zombie_ropa.py`);
}

// claves escritas tal cual en el código que no existan en es.js
const files = readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.js') && !/i18n/.test(f)); let used = 0;
for (const f of files) for (const m of readFileSync('src/' + f, 'utf8').matchAll(/(?:\b(?:t|tr|tx)\(|data-t=|[?:] )['"]((?:carga|fallo|menu|cortina|garaje|pintura|ajustes|controles|tecla|tactil|pausa|cuenta|hud|aviso|golpe|bidon|final|frases|sala|mapas)\.\w+)['"]/g)) { used++; if (m[1].split('.').reduce((o, k) => o?.[k], es) === undefined) err('es', m[1], `se usa en ${f} y no existe`); }
{ // barajas de guasa: las que pide phrases.js segun el tipo de zombi y las que se piden por su nombre
  const D = [...readFileSync('src/game/phrases.js', 'utf8').matchAll(/return '(\w+)'/g), ...files.flatMap((f) => [...readFileSync('src/' + f, 'utf8').matchAll(/\bphrase\('(\w+)'\)/g)])].map((m) => m[1]);
  for (const k of new Set(D)) { used++; if (!Array.isArray(es.frases[k])) err('es', 'frases.' + k, 'se pide en el codigo y no existe'); }
}
const pinturas = ['livery.js', ...readdirSync('src/vehicle/carModel/pinturas').map((f) => 'pinturas/' + f)].map((f) => readFileSync('src/vehicle/carModel/' + f, 'utf8')).join('\n');
for (const m of pinturas.matchAll(/P\.sign\('\w+', '(\w+)'/g)) { used++; if (!es.rotulo[m[1]]) err('es', 'rotulo.' + m[1], 'se usa en la pintura de un coche y no existe'); }
console.log(bad ? `${bad} errores` : `Correcto: ${langs.join(', ')} (${used} usos revisados)`); process.exit(bad ? 1 : 0);
