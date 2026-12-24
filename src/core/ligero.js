// Texturas a mitad de lado para el movil: un cuarto de memoria en la GPU y menos de un tercio de descarga. Cada original tiene la suya en
// la subcarpeta movil/ de su sitio (las hace tools/blender/movil_texturas.py). Si falta alguna, quien la carga pide el original.
import { MOVIL } from './device.js';

/** Ruta de la variante ligera; fuera del movil, la misma que entra. */
export const ligero = (url) => (MOVIL ? url.replace(/[^/]+$/, 'movil/$&') : url);
