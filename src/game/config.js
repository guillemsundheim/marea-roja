// Reglas ajustables: dificultad, economía de tiempo y créditos y pinturas. Los nombres y textos están en src/i18n.
import { JOC } from '../core/mapas/joc.js';
const T = (s) => Math.round(s * JOC.tiempo); // los tiempos estan afinados en Sitges; cada mapa los estira segun lo que dura su vuelta
export const DIFFICULTIES = {
  facil:   { id: 'facil',   time: T(95), checkpoint: T(10), kill: 1.2, crash: 1.0, credits: 6000, slot: 1, ai: 0.35, aggression: 0.3,  repair: 0.6, pay: 1 },
  normal:  { id: 'normal',  time: T(70), checkpoint: T(9), kill: 1.0, crash: 0.8, credits: 4000, slot: 3, ai: 0.62, aggression: 0.55, repair: 1,   pay: 1.25 },
  salvaje: { id: 'salvaje', time: T(50), checkpoint: T(6), kill: 0.7, crash: 0.6, credits: 2500, slot: 5, ai: 0.92, aggression: 0.9,  repair: 1.5, pay: 1.75 },
};
const ALIAS = { easy: 'facil', facil: 'facil', 'fácil': 'facil', normal: 'normal', hard: 'salvaje', wild: 'salvaje', salvaje: 'salvaje' };
export const difficulty = (d) => DIFFICULTIES[ALIAS[d]] ?? DIFFICULTIES.normal;
export const LAP_OPTIONS = [1, 2, 3, 5];

export const RULES = {
  rivals: 5, lockedRivals: 3, // rivales por carrera, y cuantos de ellos (si quedan) son coches por ganar
  maxTime: 599, comboWindow: 4.2, maxMult: 6, maxPropMult: 3, repairFull: 2600, repairRise: 1.6, recoverCost: 250, reviveCost: 3000, reviveWindow: 8,
  killBase: 100, crashBase: 120, wreckBonus: 2500, wreckTime: 25, seaBonus: 1500, lapTime: T(20), partBonus: 80, trainBonus: 1800, dareBonus: 500, slalomBonus: 400, cohortBonus: 600, castellBonus: 1200, arenaBonus: 500,
  pickupCount: 36, pickupRespawn: 30,
};

/** Pinturas por coche: [carrocería, segundo color, clave de i18n 'pintura.*']. La primera es la de serie (sale de carDefs). */
const EXTRA = [
  ['#c8102e', '#f2efe6', 'sandia'], ['#0fa3a0', '#f4e6c4', 'turquesa'], ['#f2b01e', '#1d2b33', 'sombrilla'],
  ['#f3e6c8', '#c8102e', 'crema'], ['#12343b', '#f2b01e', 'petroleo'], ['#e8622c', '#f3e6c8', 'gamba'],
];
export const paints = (def) => [[def.color, def.color2, 'serie'], ...EXTRA.filter((p) => p[0] !== def.color).slice(0, 5)];
