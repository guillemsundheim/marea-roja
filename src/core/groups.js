// Grupos de colision de Rapier: (pertenece << 16) | choca_con
const WORLD = 1, CAR = 2, PROP = 4, DEBRIS = 8, ZOMBIE = 16, RAIL = 32, TREN = 64;
const g = (m, f) => ((m << 16) | f) >>> 0;
export const BITS = { WORLD, CAR, PROP, DEBRIS, ZOMBIE, RAIL, TREN };
export const GROUPS = {
  world: g(WORLD, 0xffff),
  rail: g(RAIL, 0xffff),
  car: g(CAR, WORLD | CAR | PROP | RAIL | ZOMBIE | TREN),
  tren: g(TREN, CAR),                  // tren: solo toca coches enteros; ni los fantasmas ni los rayos de las ruedas
  carGhost: g(CAR, WORLD | RAIL),
  prop: g(PROP, WORLD | CAR | PROP | RAIL),
  debris: g(DEBRIS, WORLD),            // piezas sueltas y restos: no estorban a los coches
  zombie: g(ZOMBIE, WORLD | CAR),
  wheelRay: g(CAR, WORLD | PROP),      // para los rayos de suspension
};
