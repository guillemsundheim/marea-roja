// Reglajes de conduccion derivados de carDefs. Aqui se toca el "tacto" de cada coche.
const HP = 745.7 * 0.9; // CV -> W a la rueda

// Caracter propio de cada coche; lo que falte sale de BASE.
const BASE = {
  comH: 0.42,        // altura del centro de masas (m)
  comZ: 0.0,         // desplazamiento del centro de masas (+ delante)
  freq: 2.05,        // frecuencia propia de la suspension (Hz)
  damp: [0.42, 0.62],// amortiguamiento relativo [compresion, extension]
  travel: [0.17, 0.17], // recorrido [compresion extra, caida] respecto al reposo
  roll: 0.34,        // 0 = no balancea en curva, 1 = todo el momento real
  gears: 5,
  mu: 1.07,          // adherencia base en asfalto (x def.grip)
  rear: 1.05,        // adherencia trasera relativa: < 1 mas sobrevirador
  slide: 0.8,        // fraccion de adherencia que queda derrapando
  steerMax: 0.62,    // angulo de rueda a baja velocidad (rad)
  offroad: 0,        // 0..1, inmunidad a la arena y similares
  brake: 1.45,       // deceleracion maxima pedida (g)
  brakeGrip: 1.4,    // agarre extra de las ruedas solo al frenar: sin el, el neumatico topa en ~1.15 g y subir `brake` no hace nada
  hull: { deck: 0.62, cabF: 0.2, cabR: -0.3, cabTop: 1, cabW: 0.72, clear: 0.24 },
};
const TUNE = {
  tiburon: { comH: 0.42, rear: 1.02, slide: 0.82, hull: { eye: 0.42, eyeZ: 0.155, deck: 0.66, cabF: 0.1, cabR: -0.32, cabTop: 0.96, cabW: 0.72, clear: 0.22 } },
  ola: { comH: 0.44, freq: 1.75, travel: [0.26, 0.24], damp: [0.34, 0.55], gears: 4, rear: 1.04, roll: 0.3, offroad: 0.8, brake: 1.45,
    hull: { deck: 0.55, cabF: 0.16, cabR: -0.3, cabTop: 0.92, cabW: 0.66, clear: 0.3 } },
  rompeolas: { comH: 0.6, freq: 1.75, travel: [0.24, 0.2], roll: 0.32, gears: 5, rear: 1.08, offroad: 0.55, brake: 1.32, steerMax: 0.58,
    hull: { deck: 0.62, cabF: 0.16, cabR: -0.12, cabTop: 0.98, cabW: 0.8, clear: 0.36 } },
  medusa: { comH: 0.33, freq: 2.5, gears: 6, rear: 1.08, roll: 0.25, brake: 1.6,
    hull: { deck: 0.7, cabF: 0.16, cabR: -0.28, cabTop: 0.98, cabW: 0.66, clear: 0.18 } },
  heladero: { comH: 0.68, comZ: 0.05, freq: 1.7, roll: 0.42, gears: 4, rear: 1.08, travel: [0.2, 0.18], brake: 1.32,
    hull: { deck: 0.5, cabF: 0.4, cabR: -0.48, cabTop: 0.93, cabW: 0.92, clear: 0.24 } },
  sepulturero: { comH: 0.48, freq: 1.7, roll: 0.4, gears: 4, rear: 1.0, slide: 0.78, brake: 1.32,
    hull: { deck: 0.62, cabF: 0.12, cabR: -0.46, cabTop: 0.97, cabW: 0.76, clear: 0.22 } },
  sardina: { comH: 0.38, freq: 2.0, travel: [0.19, 0.18], roll: 0.36, gears: 4, rear: 1.0, slide: 0.84, offroad: 0.35, brake: 1.5,
    hull: { deck: 0.6, cabF: 0.215, cabR: -0.28, cabTop: 0.98, cabW: 0.72, clear: 0.2 } },
  tramontana: { comH: 0.38, freq: 2.15, travel: [0.21, 0.2], gears: 6, rear: 1.02, slide: 0.87, roll: 0.3, offroad: 0.6, brake: 1.55,
    hull: { deck: 0.64, cabF: 0.21, cabR: -0.43, cabTop: 0.97, cabW: 0.74, clear: 0.24 } },
  naufragio: { comH: 0.54, freq: 1.7, travel: [0.22, 0.2], roll: 0.38, gears: 4, rear: 1.05, offroad: 0.5, brake: 1.32,
    hull: { eye: 0.42, eyeZ: 0.17, deck: 0.56, cabF: 0.055, cabR: -0.215, cabTop: 0.95, cabW: 0.58, clear: 0.32 } },
  cepo: { comH: 0.58, freq: 1.75, roll: 0.34, gears: 5, rear: 1.07, offroad: 0.3, brake: 1.32, steerMax: 0.58,
    hull: { deck: 0.6, cabF: 0.435, cabR: 0.13, cabTop: 0.95, cabW: 0.86, clear: 0.32 } },
};

/** Curva de potencia normalizada (r = rpm 0..1): sube, pico hacia 0.85 y cae al corte. */
export const powerCurve = (r) => Math.max(0.12, Math.min(1, r * (2.25 - 1.22 * r) - 0.02));

export function makeTuning(def) {
  const o = TUNE[def.id] ?? {}, t = { ...BASE, ...o, hull: { ...BASE.hull, ...o.hull } };
  const g = 9.81, m = def.mass;
  t.power = def.power * HP;
  t.crr = 0.013 * m * g;
  t.cd = (t.power / def.topSpeed - t.crr) / def.topSpeed ** 2;
  // velocidad al corte de cada marcha: progresion geometrica que acaba un poco por encima de la punta
  const top = def.topSpeed * 1.06, first = top * (t.gears === 6 ? 0.24 : t.gears === 5 ? 0.27 : 0.32);
  t.gearTop = Array.from({ length: t.gears }, (_, i) => first * (top / first) ** (i / (t.gears - 1)));
  t.zF = def.axleOffset + def.wheelbase / 2; t.zR = def.axleOffset - def.wheelbase / 2;
  t.comZ = def.axleOffset + t.comZ;
  const w = 2 * Math.PI * t.freq, wb = def.wheelbase;
  t.loadF = (m * g * (t.comZ - t.zR)) / wb / 2; t.loadR = (m * g * (t.zF - t.comZ)) / wb / 2; // carga estatica por rueda
  t.kF = (t.loadF / g) * w * w; t.kR = (t.loadR / g) * w * w;
  t.xs = g / (w * w);                                    // compresion en reposo, igual en los dos ejes
  t.cF = 2 * Math.sqrt(t.kF * (t.loadF / g)); t.cR = 2 * Math.sqrt(t.kR * (t.loadR / g)); // critico
  t.arb = 0.35;                                          // barra estabilizadora, en fraccion de k
  const { length: l, width: wi, height: h } = def;
  t.inertia = [(m / 12) * (h * h + l * l) * 0.85, (m / 12) * (wi * wi + l * l) * 0.85, (m / 12) * (h * h + wi * wi) * 1.25];
  return t;
}

/** Nubes de puntos (coordenadas del modelo) de los dos cascos convexos: chasis de fondo liso y habitaculo. */
export function hullPoints(def, t) {
  const { deck, cabF, cabR, cabTop, cabW, clear } = t.hull, L = def.length / 2, W = def.width / 2, H = def.height;
  const low = [], top = [];
  const ring = (arr, z, w, y) => { arr.push(w, y, z, -w, y, z); };
  const yd = Math.max(H * deck, clear + 0.32);
  // fondo en forma de barca: panza lisa y morro/cola levantados para no engancharse en bordillos ni juntas
  ring(low, L * 0.62, W * 0.72, clear); ring(low, -L * 0.62, W * 0.72, clear);
  ring(low, L * 0.72, W * 0.97, clear + 0.14); ring(low, -L * 0.72, W * 0.97, clear + 0.14);
  ring(low, L * 0.97, W * 0.78, clear + 0.17); ring(low, -L * 0.97, W * 0.78, clear + 0.17);
  ring(low, L, W * 0.74, clear + 0.3); ring(low, -L, W * 0.74, clear + 0.3);
  ring(low, L * 0.88, W * 0.97, yd * 0.86); ring(low, -L * 0.88, W * 0.97, yd * 0.9);
  ring(low, L * 0.97, W * 0.76, yd * 0.86); ring(low, -L * 0.98, W * 0.8, yd * 0.94);
  ring(low, L * 0.5, W * 0.88, yd); ring(low, -L * 0.6, W * 0.88, yd);
  const zf = def.length * cabF, zr = def.length * cabR, yt = H * cabTop;
  ring(top, zf, W * 0.86, yd - 0.08); ring(top, zr, W * 0.86, yd - 0.08);
  const cl = zf - zr; ring(top, zf - cl * 0.28 * (1 - deck * 0.6), W * cabW, yt); ring(top, zr + cl * 0.16 * (1 - deck * 0.6), W * cabW, yt);
  return [new Float32Array(low), new Float32Array(top)];
}
