// Viaducto de la bajada, Pont del Diable, via del tren, forti de la punta y escollera: cada cosa en su fichero.
import { aqueducte, fisica as pilas, guies } from './obra_tarragona_pont_aqueducte.js';
import { viaducte } from './obra_tarragona_pont_viaducte.js';
import { via } from './obra_tarragona_via_ferm.js';
import { andana, escullera, forti } from './obra_tarragona_via_forti.js';

export function build(M) { viaducte(M); aqueducte(M); guies(M); via(M); andana(M); forti(M); escullera(M); }
export function fisica(phys, R, GROUPS) { pilas(phys, R, GROUPS); }
