// Anfiteatro: gradas, podio, fosos, iglesia y fachada de bovedas; atajo de la arena y puente de la via que le pasa por encima.
import { MOVIL, P } from './obra_tarragona_amfi_comu.js';
import { esglesia, fosses, podi } from './obra_tarragona_amfi_arena.js';
import { arc, boquet, pont, rampa } from './obra_tarragona_amfi_cami.js';
import { facana } from './obra_tarragona_amfi_facana.js';
import { voltant } from './obra_tarragona_amfi_voltant.js';
import { grades } from './obra_tarragona_amfi_grades.js';

export function build(M) { P.buckets.clear(); P.solid = M.solid; fosses(); podi(); esglesia(); grades(); facana(); boquet(); arc(); rampa(); pont(); voltant(); }
/** Mallas propias, por zonas del anfiteatro. Las listas de JS se sueltan al momento: vivirian toda la carrera colgadas del modulo. */
export function malles(mats, mesh) { for (const b of P.buckets.values()) if (b.idx.length) mesh(b.geometry(), mats.built, !MOVIL).name = 'amfi'; P.buckets.clear(); P.solid = null; }
