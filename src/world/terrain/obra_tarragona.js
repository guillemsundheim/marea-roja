// Obra de Tarragona: muros y barandillas junto a la calzada, anfiteatro, boveda y cabecera del circo, viaducto, acueducto, via del tren y arco romano.
// Las medidas salen de track.LLOC; los choques, de las mismas lineas con las que se dibuja (listas de obra_nuria_comu.js).
import { xocs } from './obra_nuria_comu.js';
import * as murs from './obra_tarragona_murs.js';
import * as amfi from './obra_tarragona_amfi.js';
import * as circ from './obra_tarragona_circ.js';
import * as pont from './obra_tarragona_pont.js';
import * as arc from './obra_tarragona_arc.js';

const PARTS = [murs, amfi, circ, pont, arc];
/** Todo lo que se dibuja con el Mesher del terreno. */
export function build(M) { for (const p of PARTS) p.build(M); }
/** Choques de lo construido. */
export function fisica(phys, R, GROUPS) { for (const p of PARTS) p.fisica?.(phys, R, GROUPS); xocs(phys, R, GROUPS); }
/** Lo que no va con el Mesher. mesh(geometria, material, da sombra, la recibe). */
export function malles(mats, mesh) { for (const p of PARTS) p.malles?.(mats, mesh); }
export function update(dt) { for (const p of PARTS) p.update?.(dt); }
