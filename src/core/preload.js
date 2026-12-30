// Descarga adelantada para cuando el juego se sirve desde una web. Cada modulo pide sus ficheros al crearse, uno
// detras de otro y tras mucho trabajo de CPU, y la red pasa parada buena parte de la carga. Aqui solo se llena la
// cache HTTP; despues cada modulo pide la misma URL y la encuentra ya bajada. Va en un worker porque el hilo principal
// esta ocupado segundos enteros y la cola se pararia justo cuando hace falta.
// El terreno no esta: es lo primero que se pide y pedirlo dos veces solo estorba. En local tampoco se hace: la red no
// cuenta y leerlo todo dos veces alarga la carga (medido: +1,6 s).
// Si falta un nombre no se rompe nada, solo se pierde el adelanto; si sobra, sale un 404 en la consola.
import { getLang } from './i18n.js';
import { ligero } from './ligero.js';
import { HORDA, colorFile } from '../world/zombies/ropa.js';
import { MAPA } from './mapa.js';
import { GRUPOS } from '../world/props/grupos.js';

const each = (dir, names, ends) => names.split(' ').flatMap((n) => ends.split(' ').map((e) => (e.endsWith('.webp') ? ligero(dir + n + e) : dir + n + e)));
/** Tipos de cada paquete de zombis que se usa entero (en ropa.js, sin lista). */
const TIPOS = { '': 'flotador heladero pamela socorrista surfista turista', 'montserrat/': 'excursionista escalador boletaire', 'nuria/': 'esquiador monitor debutant taula trineu', 'tarragona/': 'legionari centurio gladiador senador casteller auriga' };
const horda = ([dir, solo, copia]) => { const z = `models/zombies/${dir}`; return [`${z}zombies.json`, `${z}zombies.bin`, ...(solo ?? TIPOS[dir]?.split(' ') ?? []).flatMap((n) => [colorFile(n), `${n}_normal.webp`, `${n}_mask.webp`].map((f) => (copia ? ligero(z + f) : z + f)))]; };
/** En el orden en que hacen falta. */
export const WORLD = [
  ...each('models/props/', 'mat_a0 mat_a1 mat_b0 mat_b1 fol_c fol_a', '.webp'), ...each('models/props/', 'signs deco', getLang() === 'es' ? '.webp' : `_${getLang()}.webp`),
  ...each('models/props/', GRUPOS[MAPA].join(' '), '.glb'), ...(GRUPOS[MAPA].includes('tarragona_ciutat') ? each('models/props/', 'tarragona_murals', '.webp') : []),
  ...each('textures/fx/', 'humo explosion', '_a.webp _b.webp _c.webp'), ...each('textures/fx/', 'llama liquido calcos', '.webp'),
  ...HORDA.flatMap(horda),
];
/** Se bajan con el menu ya en marcha, para que el garaje y la salida no esperen. */
export const CARS = each('models/car_', 'tiburon ola rompeolas medusa heladero sepulturero sardina tramontana naufragio cepo', '.glb');

export function preload(ctx) {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';
  if (import.meta.env?.DEV || (local && !ctx.params.has('preload'))) return; // ?preload lo fuerza en local, para medir
  try {
    const w = new Worker(new URL('./preload.worker.js', import.meta.url), { type: 'module' }), send = (l) => w.postMessage(l.map((f) => new URL(f, document.baseURI).href));
    send(WORLD); ctx.events.on('ready', () => send(CARS));
  } catch { /* sin workers: se carga como siempre */ }
}
