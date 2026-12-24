// Texturas de la ropa con letras (camiseta del socorrista y bandeja del heladero): las lenguas de la lista tienen la suya
// (tools/blender/zombie_ropa.py); en las demas el texto es igual que en español. Aparte de assets.js para que preload.js no cargue three.
import { getLang } from '../../core/i18n.js';

export const ROPA = { socorrista: ['en', 'eu'], heladero: ['en', 'ca', 'eu', 'gl'] };
export const colorFile = (name) => `${name}_color${ROPA[name]?.includes(getLang()) ? '_' + getLang() : ''}.webp`;
