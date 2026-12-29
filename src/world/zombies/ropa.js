// Texturas de la ropa con letras (camiseta del socorrista y bandeja del heladero): las lenguas de la lista tienen la suya
// (tools/blender/zombie_ropa.py); en las demas el texto es igual que en español. Aparte de assets.js para que preload.js no cargue three.
import { getLang } from '../../core/i18n.js';
import { MAPA } from '../../core/mapa.js';

export const ROPA = { socorrista: ['en', 'eu'], heladero: ['en', 'ca', 'eu', 'gl'] };
/** Horda de cada mapa: [carpeta dentro de models/zombies/, tipos que se usan (nulo = todos), copias en movil/]. Montserrat, Nuria y Tarragona traen su propio
 *  paquete y toman prestados los demas; sus texturas ya son pequenas y van sin copia: el movil las reduce al cargarlas. */
export const HORDA = { sitges: [['', null, true]], montserrat: [['', ['turista', 'pamela', 'heladero'], true], ['montserrat/', null, false]], nuria: [['', ['turista'], true], ['montserrat/', ['excursionista'], false], ['nuria/', null, false]], tarragona: [['', ['turista', 'pamela', 'heladero', 'flotador'], true], ['tarragona/', null, false]] }[MAPA];
export const colorFile = (name) => `${name}_color${ROPA[name]?.includes(getLang()) ? '_' + getLang() : ''}.webp`;
