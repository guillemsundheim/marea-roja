// Catálogo de bidones. `w` = frecuencia relativa; `dur` = segundos (0 = instantáneo). Nombre y nota: i18n 'bidon.<id>'.
export const TYPES = [
  { id: 'tiempo', color: '#f2b01e', w: 5, dur: 0 },
  { id: 'creditos', color: '#2f8f4e', w: 5, dur: 0 },
  { id: 'nitro', color: '#e4572e', w: 4, dur: 10 },
  { id: 'reparacion', color: '#1fa39a', w: 4, dur: 0 },
  { id: 'congelados', color: '#5cb8d6', w: 3, dur: 14 },
  { id: 'gigante', color: '#c4161c', w: 3, dur: 15 },
  { id: 'agarre', color: '#7a3b8f', w: 3, dur: 18 },
  { id: 'lunar', color: '#dfe3dc', w: 3, dur: 14 },
  { id: 'onda', color: '#157a8c', w: 3, dur: 0 },
  { id: 'explosivos', color: '#ff7a1a', w: 3, dur: 18 },
  { id: 'frenos', color: '#e9d36a', w: 2, dur: 12, bad: true },
  { id: 'resaca', color: '#6b7a2a', w: 2, dur: 9, bad: true },
];
export const TYPE = Object.fromEntries(TYPES.map((t) => [t.id, t]));
