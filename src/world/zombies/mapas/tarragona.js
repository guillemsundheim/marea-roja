// Horda de Tarragona.
export const MIX = { platja: { turista: 3, pamela: 2, heladero: 1, flotador: 2 }, rambla: { turista: 3, pamela: 2, heladero: 1, flotador: 1 } };
/** Mezcla de los corros que esperan junto a las rampas. */
export const RAMPAS = 'rambla';

export function reparto({ T, lane }) {
  lane(T.START_S + 60, T.START_S + 400, 40, 'platja');
}
