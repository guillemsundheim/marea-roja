// Ciclos de animacion escritos a mano por codigo (cinematica inversa en piernas) y horneados a una textura de matrices:
// una fila por fotograma y tipo, tres texeles (3x4) por hueso. El filtrado bilineal interpola entre filas.
import * as THREE from 'three';
import { B, NB } from './assets.js';

const { sin, cos, PI, max, min, abs } = Math, TAU = PI * 2, D = PI / 180;
/** dur: segundos por ciclo; dist: metros que avanza un ciclo (0 = en el sitio); once: no se repite. */
export const CLIPS = [
  { name: 'reposo', n: 40, dur: 3.4, dist: 0, amp: 0 },
  { name: 'aullido', n: 40, dur: 2.6, dist: 0 },
  { name: 'arrastre', n: 40, dur: 1.75, dist: 1.15 },
  { name: 'brazos', n: 40, dur: 1.5, dist: 1.05 },
  { name: 'carrera', n: 28, dur: 0.62, dist: 2.7 },
  { name: 'ataque', n: 32, dur: 1.05, dist: 0 },
  { name: 'golpe', n: 24, dur: 0.75, dist: 0, once: true },
  { name: 'vuelo', n: 28, dur: 0.8, dist: 0 },
  // nieve: solo se hornean para los tipos que los usan (NIEVE). esqui y tabla llevan una S entera: la fase la pone la huella
  { name: 'esqui', n: 32, dur: 2.8, dist: 0, nieve: 1 },
  { name: 'cursa', n: 16, dur: 0.7, dist: 0, nieve: 1 },
  { name: 'falca', n: 32, dur: 1.9, dist: 0, nieve: 1 },
  { name: 'remar', n: 28, dur: 1.3, dist: 1.15, nieve: 1 },
  { name: 'cua', n: 32, dur: 4.2, dist: 0, nieve: 1 },
  { name: 'salt', n: 24, dur: 1.1, dist: 0, nieve: 1 },
  { name: 'caiguda', n: 48, dur: 3.4, dist: 0, once: true, nieve: 1 },
  { name: 'taula', n: 32, dur: 2.8, dist: 0, nieve: 1 },
  { name: 'trineu', n: 32, dur: 1.4, dist: 0, nieve: 1 },
  { name: 'assegut', n: 32, dur: 4.6, dist: 0, nieve: 1 },
  // Tarraco: igual, solo para quien los usa (USA)
  { name: 'marxa', n: 32, dur: 1.0, dist: 1.5, nieve: 1 },
  { name: 'testudo', n: 32, dur: 1.0, dist: 1.5, nieve: 1 },
  { name: 'pinya', n: 24, dur: 2.6, dist: 0, nieve: 1 },
  { name: 'tronc', n: 24, dur: 2.2, dist: 0, nieve: 1 },
  { name: 'aleta', n: 32, dur: 3.0, dist: 0, nieve: 1 },
  { name: 'esgrima', n: 40, dur: 1.9, dist: 0, nieve: 1 },
  { name: 'auriga', n: 32, dur: 0.62, dist: 2.7, nieve: 1 },
  { name: 'guardia', n: 40, dur: 6.5, dist: 0, nieve: 1 },
  { name: 'seu', n: 40, dur: 4.4, dist: 0, nieve: 1 },
  { name: 'discurs', n: 40, dur: 5.2, dist: 0, nieve: 1 },
];
/** Ciclos propios de cada tipo de Tarraco. */
const USA = { legionari: ['marxa', 'testudo', 'guardia'], centurio: ['marxa'], casteller: ['pinya', 'tronc', 'aleta'], gladiador: ['esgrima'], auriga: ['auriga'], senador: ['seu', 'discurs'] };
/** Quien usa los ciclos de nieve, y con que estilo: 0 esquis, 2 tabla, 3 trineo. De cada estilo solo se hornea lo que gasta: la textura no puede pasar de 4096 filas. */
export const NIEVE = { esquiador: 0, monitor: 0, debutant: 0, taula: 2, trineu: 3 };
const GASTA = { 0: ['esqui', 'cursa', 'falca', 'remar', 'cua', 'salt', 'caiguda'], 2: ['taula', 'remar', 'cua', 'salt', 'caiguda', 'assegut'], 3: ['trineu', 'caiguda'] };
export const CLIP = Object.fromEntries(CLIPS.map((c, i) => [c.name, i]));

const w = (p, k = 1, f = 0) => sin((p * k + f) * TAU);
const ss = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/** Paso: apoyo durante `st` del ciclo (el pie retrocede a velocidad constante) y vuelo el resto. */
function step(p, st, dist, z0, lift, drag) {
  p = ((p % 1) + 1) % 1; const L = dist * st;
  if (p < st) { const u = p / st; return { z: z0 + L * (0.5 - u), y: 0, pitch: drag ? 18 : mix(-14, 0, ss(0, 0.16, u)) + 30 * ss(0.72, 1, u), h: 0.035 * ss(0.72, 1, u) + (drag ? 0.03 : 0) }; }
  const u = (p - st) / (1 - st), e = ss(0, 1, u); return { z: z0 + L * (e - 0.5), y: lift * sin(u * PI), pitch: drag ? 34 * sin(u * PI) + 18 : mix(30, -14, e), h: 0.035 * (1 - u) + (drag ? 0.03 : 0) };
}

/** Pose base; las funciones de ciclo la modifican. Angulos en grados. x = cabeceo (+ adelante), y = giro (+ a su izquierda), z = alabeo (+ cae a su derecha). */
const base = () => ({
  root: [0, -0.02, 0], hips: [0, 0, 0], spine: [6, 0, 0], chest: [8, 0, 0], neck: [6, 0, 0], head: [-6, 0, 0], jaw: 0,
  // brazo: [balanceo adelante, separacion, giro, codo, muneca]
  aL: [8, 10, 0, 22, 8], aR: [8, 10, 0, 22, 8],
  fL: { x: 0.02, z: 0.02, y: 0, pitch: 0, yaw: 10, h: 0 }, fR: { x: 0.02, z: -0.04, y: 0, pitch: 0, yaw: 16, h: 0 }, acc: 0,
});
/** alza: rodillas hacia arriba (sentados); sin el, hacia delante. */
const pies = (x, z = 0, yaw = 0, roll = 0, alza = 0) => [{ x, z, y: 0, pitch: 0, yaw, roll, h: 0, alza }, { x, z, y: 0, pitch: 0, yaw, roll, h: 0, alza }];

const POSE = {
  reposo(p, P) { // se tambalea como un borracho: peso de un pie a otro, cabeza floja
    const s = w(p), c = w(p, 1, 0.25), q = w(p, 2, 0.1);
    P.root = [0.045 * s, -0.035 - 0.012 * abs(s), 0.018 * q]; P.hips = [2, 5 * c, 4 * s]; P.spine = [9 + 3 * q, 4 * s, -5 * s]; P.chest = [11 + 3 * c, 6 * c, -4 * s]; P.neck = [10, 6 * s, 9 * c]; P.head = [-15 + 6 * q, 12 * w(p, 1, 0.4), 12 * w(p, 1, 0.15)];
    P.aL = [14 + 6 * c, 9 + 3 * s, 0, 26 + 5 * q, 18]; P.aR = [22 + 7 * s, 12 - 3 * s, 0, 40 + 6 * c, 26]; P.jaw = 5 + 5 * q; P.fL.z = 0.06; P.fR.z = -0.07; P.fL.x = 0.035; P.fR.x = 0.03; P.acc = 2 * s;
  },
  aullido(p, P) { // se yergue, echa la cabeza atras y brama con los brazos abiertos
    const u = ss(0.05, 0.3, p) * (1 - ss(0.72, 0.97, p)), t = w(p, 9) * u;
    P.root = [0, -0.03 - 0.03 * u, -0.02 * u]; P.hips = [-4 * u, 0, 1.5 * w(p)]; P.spine = [8 - 18 * u, 0, 0]; P.chest = [10 - 20 * u, 2 * t, 0]; P.neck = [8 - 20 * u, 0, 0]; P.head = [0 - 22 * u, 3 * t, 4 * t]; P.jaw = 4 + 20 * u;
    P.aL = [16 + 22 * u + t, 10 + 34 * u, 0, 24 + 38 * u, 10 - 35 * u]; P.aR = [16 + 16 * u - t, 10 + 40 * u, 0, 30 + 30 * u, 10 - 35 * u]; P.fL.z = 0.10; P.fR.z = -0.10; P.fL.x = 0.05; P.fR.x = 0.05;
  },
  arrastre(p, P) { // pierna derecha a rastras, tronco vencido
    P.fL = { x: 0.0, yaw: 8, ...step(p, 0.62, 1.15, 0.06, 0.085) }; P.fR = { x: 0.03, yaw: 42, ...step(p + 0.47, 0.56, 1.15, -0.16, 0.012, true) };
    const s = w(p, 1, -0.06), c = w(p, 1, 0.2); P.root = [0.055 * s, -0.055 + 0.028 * w(p, 1, 0.55), 0.03 * c]; P.hips = [6, -9 * c, 7 * s]; P.spine = [13, 6 * c, -7 * s]; P.chest = [15 + 3 * c, 10 * c, -7 * s]; P.neck = [12, -4 * c, 12 + 5 * s]; P.head = [-27 + 5 * c, -6 * c, 12 + 6 * s];
    P.aL = [34 + 11 * c, 8, 0, 52 + 8 * s, 30 + 6 * c]; P.aR = [6 - 14 * c, 11 - 4 * s, 0, 14 + 6 * c, 12]; P.jaw = 8 + 5 * s; P.acc = 5 * c;
  },
  brazos(p, P) { // clasico: brazos al frente, piernas tiesas, paso pesado
    P.fL = { x: 0.03, yaw: 9, ...step(p, 0.60, 1.05, 0.03, 0.07) }; P.fR = { x: 0.03, yaw: 9, ...step(p + 0.5, 0.60, 1.05, 0.03, 0.07) };
    const s = w(p, 1, -0.05), c = w(p, 1, 0.2), q = w(p, 2, 0.1); P.root = [0.05 * s, -0.045 + 0.022 * q, 0.02]; P.hips = [3, -8 * c, 6 * s]; P.spine = [9, 7 * c, -6 * s]; P.chest = [8 + 2 * q, 7 * c, -5 * s]; P.neck = [4, -5 * c, 3 * s]; P.head = [-13 + 3 * q, -4 * c, -11 + 6 * s];
    P.aL = [74 + 7 * q, 7 + 3 * s, 0, 18 + 7 * c, 32 + 7 * s]; P.aR = [62 - 7 * q, 7 - 3 * s, 0, 30 - 7 * c, 38 - 7 * s]; P.jaw = 10 + 6 * q; P.acc = 5 * q;
  },
  carrera(p, P) { // sprint desencajado
    P.fL = { x: 0.0, yaw: 4, ...step(p, 0.36, 2.7, -0.10, 0.34) }; P.fR = { x: 0.0, yaw: 4, ...step(p + 0.5, 0.36, 2.7, -0.10, 0.34) };
    const s = w(p, 1, -0.05), c = w(p, 1, 0.12), q = w(p, 2, 0.05); P.root = [0.025 * s, -0.07 + 0.045 * q, 0.04]; P.hips = [14, -16 * c, 5 * s]; P.spine = [14, 13 * c, -4 * s]; P.chest = [12 + 3 * q, 14 * c, -4 * s]; P.neck = [-8, -8 * c, 4 * s]; P.head = [-26 + 5 * q, -5 * c, 8 * s];
    P.aL = [52 - 46 * c, 16 + 6 * q, 0, 62 + 16 * s, -6 + 12 * q]; P.aR = [58 + 46 * c, 16 - 6 * q, 0, 58 - 16 * s, -6 - 12 * q]; P.jaw = 17 + 5 * q; P.acc = 9 * q;
  },
  ataque(p, P) { // zarpazos alternos con todo el cuerpo
    const a = ss(0.02, 0.24, p) * (1 - ss(0.28, 0.44, p)), b = ss(0.50, 0.74, p) * (1 - ss(0.78, 0.95, p)), k = a - b, q = w(p, 2, 0.05);
    P.root = [0.03 * k, -0.085 - 0.02 * q, 0.07 + 0.045 * q]; P.hips = [9, 10 * k, 0]; P.spine = [15 - 5 * (a + b), 12 * k, 3 * k]; P.chest = [15 - 8 * (a + b), 17 * k, 4 * k]; P.neck = [-3, -9 * k, 0]; P.head = [-20 + 6 * q, -9 * k, 7 * k]; P.jaw = 12 + 10 * max(a, b);
    P.aL = [66 + 78 * a, 9 + 8 * a, 0, 32 + 34 * a, 25 - 48 * a]; P.aR = [66 + 78 * b, 9 + 8 * b, 0, 32 + 34 * b, 25 - 48 * b]; P.fL = { x: 0.05, z: 0.24, y: 0, pitch: 0, yaw: 8, h: 0 }; P.fR = { x: 0.04, z: -0.24, y: 0, pitch: 26, yaw: 22, h: 0.035 }; P.acc = 6 * k;
  },
  golpe(p, P) { // empujon: el tronco se dobla y recupera
    const u = ss(0, 0.16, p) * (1 - ss(0.35, 1, p)); P.root = [0.05 * u, -0.03 - 0.09 * u, -0.16 * u]; P.hips = [-10 * u, 14 * u, 9 * u]; P.spine = [8 - 24 * u, 18 * u, 10 * u]; P.chest = [9 - 22 * u, 20 * u, 10 * u]; P.neck = [6 + 18 * u, 0, -14 * u]; P.head = [22 * u, -20 * u, -16 * u]; P.jaw = 6 + 16 * u;
    P.aL = [14 + 68 * u, 12 + 34 * u, 0, 26 + 20 * u, 10 - 30 * u]; P.aR = [16 + 42 * u, 12 + 46 * u, 0, 30 + 8 * u, 10 - 30 * u]; P.fL.z = 0.07 + 0.1 * u; P.fR.z = -0.08 - 0.16 * u; P.fL.y = 0.06 * u;
  },
  // ---- con esquis. El cuerpo entero ya va inclinado y cabeceado por la pista; aqui solo la postura. Baston: con el codo a 80-95 la punta cae atras
  esqui(p, P) { // S completa: p = 0.25 a tope a la izquierda, 0.75 a la derecha; pierna de fuera larga, la de dentro encogida, hombros al valle
    const t = sin(p * TAU), c = w(p, 1, 0.25), q = w(p, 2, 0.12), a = abs(t); [P.fL, P.fR] = pies(0.0); P.fL.y = 0.085 * max(0, t) - 0.03 * max(0, -t); P.fR.y = 0.085 * max(0, -t) - 0.03 * max(0, t); P.fL.z = 0.07 * t; P.fR.z = -0.07 * t;
    P.root = [0.055 * t, -0.17 - 0.05 * a + 0.035 * q, -0.10]; P.hips = [20, -7 * t, 9 * t]; P.spine = [14, -4 * t, -9 * t]; P.chest = [10, -5 * t, -9 * t]; P.neck = [-6, 2 * t, -3 * t]; P.head = [-26, 9 * t, -5 * t]; P.jaw = 9 + 5 * q;
    const pL = ss(0.36, 0.50, p) * (1 - ss(0.50, 0.62, p)), pR = 1 - ss(0, 0.12, p) + ss(0.86, 1, p); P.aL = [36 + 26 * pL + 5 * c, 20 - 6 * pL, -14, 78 - 26 * pL, 8]; P.aR = [36 + 26 * pR - 5 * c, 20 - 6 * pR, -14, 78 - 26 * pR, 8];
  },
  cursa(p, P) { // huevo: rodillas a 90, espalda plana, punos delante de la cara
    const q = w(p), r = w(p, 2, 0.2); [P.fL, P.fR] = pies(0.02); P.root = [0, -0.34 + 0.012 * q, -0.17]; P.hips = [52, 0, 1.5 * r]; P.spine = [16, 0, 0]; P.chest = [10, 0, 0]; P.neck = [-22, 0, 0]; P.head = [-38 + 2 * q, 0, 2 * r]; P.jaw = 14;
    P.aL = [92, -4, -22, 104, 0]; P.aR = [92, -4, -22, 104, 0];
  },
  falca(p, P) { // cuna de principiante: puntas juntas, culo atras, brazos de equilibrista
    const s = w(p), c = w(p, 1, 0.25), q = w(p, 2, 0.1); [P.fL, P.fR] = pies(0.21, 0, -19, -9); P.root = [0.035 * s, -0.19 + 0.02 * q, -0.15]; P.hips = [27, 4 * c, 4 * s]; P.spine = [10, 3 * s, -5 * s]; P.chest = [6, 5 * c, -5 * s]; P.neck = [0, 0, 6 * c]; P.head = [-24 + 5 * q, 8 * c, 8 * s]; P.jaw = 16 + 6 * q;
    P.aL = [48 + 14 * s, 40 + 12 * c, 0, 52 + 12 * q, 0]; P.aR = [48 - 14 * s, 40 - 12 * c, 0, 52 - 12 * q, 0];
  },
  remar(p, P) { // empujon doble de bastones en llano
    const u = ss(0, 0.30, p) * (1 - ss(0.42, 0.95, p)); [P.fL, P.fR] = pies(-0.005); P.fL.z = 0.05 * w(p); P.fR.z = -0.05 * w(p); P.root = [0, -0.05 - 0.12 * u, -0.06 * u]; P.hips = [10 + 26 * u, 0, 0]; P.spine = [8 + 14 * u, 0, 0]; P.chest = [8 + 8 * u, 0, 0]; P.neck = [2, 0, 0]; P.head = [-18 - 20 * u, 0, 6 * w(p)]; P.jaw = 8;
    P.aL = [66 - 16 * u, 12, 0, 62 - 30 * u, 5]; P.aR = [66 - 16 * u, 12, 0, 62 - 30 * u, 5];
  },
  cua(p, P) { // plantado en la cola: apoyado en los bastones, cabecea y se aburre
    const s = w(p), c = w(p, 1, 0.25), q = w(p, 2, 0.1); [P.fL, P.fR] = pies(0.01); P.root = [0.03 * s, -0.035 - 0.008 * q, 0.03]; P.hips = [8, 4 * c, 3 * s]; P.spine = [13 + 2 * q, 3 * s, -4 * s]; P.chest = [13 + 2 * c, 5 * c, -3 * s]; P.neck = [9, 4 * s, 7 * c]; P.head = [-14 + 8 * q, 16 * w(p, 1, 0.4), 10 * s]; P.jaw = 6 + 5 * q;
    P.aL = [22 + 3 * s, 16, -10, 80 + 4 * q, 6]; P.aR = [24 - 3 * s, 18, -10, 78 - 4 * q, 6];
  },
  salt(p, P) { // por los aires: agrupado y luego abierto, bastones al viento
    const s = w(p, 3), u = ss(0.05, 0.3, p) * (1 - ss(0.72, 0.96, p)); [P.fL, P.fR] = pies(0.02 + 0.10 * u, 0, 8 * u); P.fL.y = 0.10 + 0.16 * u; P.fR.y = 0.10 + 0.16 * u; P.fL.pitch = P.fR.pitch = -10 * u; P.fL.z = 0.12 * u; P.fR.z = -0.12 * u; P.root = [0, 0.02, -0.06]; P.hips = [24, 0, 3 * s]; P.spine = [14, 0, 0]; P.chest = [4 - 10 * u, 0, 0]; P.neck = [-6, 0, 0]; P.head = [-24, 0, 6 * s]; P.jaw = 22;
    P.aL = [50 + 34 * u + 14 * s, 26 + 58 * u, 0, 52 - 26 * u, -10]; P.aR = [50 + 34 * u - 14 * s, 26 + 58 * u, 0, 52 - 26 * u, -10];
  },
  caiguda(p, P) { // culada: los pies se van delante, resbala sentado de lado y se vuelve a levantar
    const u = ss(0, 0.13, p) * (1 - ss(0.74, 1, p)), k = ss(0.10, 0.2, p) * (1 - ss(0.62, 0.8, p)), s = w(p, 5) * k; [P.fL, P.fR] = pies(0.02 + 0.10 * u, 0, 14 * u); P.fL.z = 0.62 * u; P.fR.z = 0.50 * u; P.fL.y = 0.26 * k + 0.05 * s; P.fR.y = 0.10 * k - 0.05 * s; P.fL.pitch = -42 * u; P.fR.pitch = -24 * u; P.fL.roll = -12 * u;
    P.root = [-0.05 * u, -0.05 - 0.78 * u, -0.16 * u]; P.hips = [-38 * u, 10 * u, 16 * u]; P.spine = [8 + 4 * s, 0, 5 * u]; P.chest = [8 + 14 * u, 0, 6 * u]; P.neck = [4, 0, 0]; P.head = [-8 + 10 * s, 14 * s, 0]; P.jaw = 8 + 14 * u;
    P.aL = [20 + 60 * u + 26 * s, 14 + 40 * u, 0, 74 - 34 * u, 0]; P.aR = [20 - 46 * u - 10 * s, 14 + 34 * u, 0, 74 - 58 * u, -20 * u];
  },
  taula(p, P) { // tabla: el cuerpo mira a un lado y la marcha va hacia su izquierda. 0.25 canto de talones, 0.75 canto de puntas
    const t = sin(p * TAU), c = w(p, 1, 0.25), q = w(p, 2, 0.12), h = max(0, t), g = max(0, -t); [P.fL, P.fR] = pies(0.135); P.fL.yaw = P.fR.yaw = 0; P.fL.pitch = P.fR.pitch = -9 * h + 7 * g; P.root = [0.02, -0.20 - 0.05 * abs(t) + 0.02 * q, -0.12 * h + 0.07 * g]; P.hips = [18 + 16 * h - 14 * g, 16, 0]; P.spine = [14 + 4 * h - 8 * g, 14, 3 * c]; P.chest = [10, 12, 0]; P.neck = [-4, 18, 0]; P.head = [-14, 38, 5 * q]; P.jaw = 10 + 5 * q;
    P.aL = [18 + 10 * c, 58 + 8 * t, 0, 26, 0]; P.aR = [6 - 14 * c, 52 - 8 * t, 0, 46, 0];
  },
  assegut(p, P) { // snowboarders sentados en medio de la pista, como siempre: culo en la nieve, tabla clavada y a mirar el telefono
    const s = w(p), c = w(p, 1, 0.25), q = w(p, 2, 0.1), v = ss(0.45, 0.55, p) * (1 - ss(0.8, 0.92, p)); [P.fL, P.fR] = pies(0.015, 0.50, 0, 0, 1.4); P.fL.y = P.fR.y = 0.035; P.fL.pitch = P.fR.pitch = -26; P.root = [0.01 * s, -0.80, -0.10]; P.hips = [-16, 0, 2 * s]; P.spine = [16 + 2 * q, 4 * c, -3 * s]; P.chest = [20 + 2 * c, 6 * v, 0]; P.neck = [8, 14 * v, 0]; P.head = [6 - 16 * v + 3 * q, 34 * v, 6 * s]; P.jaw = 5 + 10 * v;
    P.aL = [58 + 3 * s, 6, -16, 62 + 4 * q, 10]; P.aR = [78 + 8 * v, 0, -10, 66 - 20 * v, -14 + 10 * v];
  },
  trineu(p, P) { // sentado en el trineo de plastico, piernas delante y brazos arriba
    const s = w(p), c = w(p, 1, 0.25), q = w(p, 2, 0.1); [P.fL, P.fR] = pies(0.02, 0.50, 12, 0, 1); P.fL.y = P.fR.y = 0.16; P.fL.pitch = P.fR.pitch = -38; P.root = [0.02 * s, -0.755 + 0.012 * q, -0.10]; P.hips = [-14 + 2 * q, 3 * c, 5 * s]; P.spine = [6 + 3 * c, 3 * s, 5 * s]; P.chest = [8 + 3 * q, 4 * c, 5 * s]; P.neck = [2, 0, -6 * s]; P.head = [-12 + 6 * q, 6 * c, 8 * s]; P.jaw = 22 + 6 * q;
    P.aL = [140 + 16 * s, 26 + 8 * c, 0, 28 + 12 * q, -20]; P.aR = [140 - 16 * s, 26 - 8 * c, 0, 28 - 12 * q, -20];
  },
  // ---- Tarraco. Los marcos del escudo, el pilum y el tridente (zombie_tarragona.py) salen de invertir estos brazos: si cambian los angulos, hay que recalcularlos
  marxa(p, P) { // paso de legion: rodilla arriba, escudo delante con el antebrazo cruzado, pilum tieso
    P.fL = { x: 0.0, yaw: 4, ...step(p, 0.58, 1.5, 0.02, 0.13) }; P.fR = { x: 0.0, yaw: 4, ...step(p + 0.5, 0.58, 1.5, 0.02, 0.13) };
    const s = w(p, 1, -0.05), c = w(p, 1, 0.2), q = w(p, 2, 0.1); P.root = [0.03 * s, -0.035 + 0.022 * q, 0]; P.hips = [2, -6 * c, 3 * s]; P.spine = [3, 5 * c, -3 * s]; P.chest = [4 + q, 4 * c, -2 * s]; P.neck = [4, 0, 6 * s]; P.head = [-10 + 4 * q, 0, 9 * s]; P.jaw = 8 + 6 * q;
    P.aL = [45 + 2 * q, 1, -66, 67, 0]; P.aR = [2 - 6 * c, 21, 6, 97 + 3 * q, 6]; P.acc = 0;
  },
  testudo(p, P) { // agachados y con el escudo de tejado
    P.fL = { x: 0.02, yaw: 8, ...step(p, 0.62, 1.5, 0.04, 0.07) }; P.fR = { x: 0.02, yaw: 8, ...step(p + 0.5, 0.62, 1.5, 0.04, 0.07) };
    const s = w(p, 1, -0.05), c = w(p, 1, 0.2), q = w(p, 2, 0.1); P.root = [0.03 * s, -0.14 + 0.018 * q, 0]; P.hips = [10, -5 * c, 3 * s]; P.spine = [8, 4 * c, -3 * s]; P.chest = [2 + q, 3 * c, -2 * s]; P.neck = [6, 0, 5 * s]; P.head = [-6 + 3 * q, 0, 6 * s]; P.jaw = 6 + 5 * q;
    P.aL = [186 + 2 * q, 28, -48, 17, -6]; P.aR = [6 - 6 * c, 20, 6, 92, 6]; P.acc = 0;
  },
  pinya(p, P) { // la base del castell: volcados hacia el centro, brazos arriba y una pierna atras
    const s = w(p), q = w(p, 3, 0.1), t = w(p, 8); P.root = [0.015 * s, -0.07 - 0.01 * q, 0.10]; P.hips = [17 + q, 3 * s, 0]; P.spine = [8, 0, -2 * s]; P.chest = [2 + q, 0, 0]; P.neck = [14, 0, 0]; P.head = [16 + 3 * q, 0, 5 * s]; P.jaw = 10 + 5 * t;
    P.aL = [128 + 3 * s, 4, 0, 14 + 3 * t, 6]; P.aR = [132 - 3 * s, 4, 0, 14 - 3 * t, 6]; P.fL = { x: 0.03, z: 0.16, y: 0, pitch: 0, yaw: 6, h: 0 }; P.fR = { x: 0.03, z: -0.30, y: 0, pitch: 24, yaw: 14, h: 0.03 };
  },
  tronc(p, P) { // de pie sobre los hombros de otros, cogidos a los de al lado y temblando como hojas
    const s = w(p), t = w(p, 7), u = w(p, 5, 0.3); P.root = [0.006 * t, -0.05 - 0.004 * u, 0]; P.hips = [3 + 0.5 * t, 0, 0.8 * s]; P.spine = [2, 0, -0.8 * s + 0.4 * u]; P.chest = [2 + 0.5 * u, 0, 0]; P.neck = [16, 0, 0]; P.head = [18 + 2 * t, 0, 3 * s]; P.jaw = 6 + 4 * u;
    P.aL = [84 + t, 12, 0, 14 + 2 * u, 8]; P.aR = [84 - t, 12, 0, 14 - 2 * u, 8]; P.fL = { x: 0.01, z: -0.03, y: 0, pitch: 0, yaw: 12, h: 0 }; P.fR = { x: 0.01, z: -0.03, y: 0, pitch: 0, yaw: 12, h: 0 };
  },
  aleta(p, P) { // arriba del todo: mano en alto y para abajo, con la otra buscando de donde agarrarse
    const s = w(p), t = w(p, 6), u = ss(0.05, 0.22, p) * (1 - ss(0.62, 0.9, p)); P.root = [0.02 * s, -0.30 + 0.24 * u, 0]; P.hips = [34 - 28 * u, 3 * s, 2 * s]; P.spine = [16 - 14 * u, 0, -3 * s]; P.chest = [8 - 8 * u, 0, -3 * s]; P.neck = [2, 0, 0]; P.head = [-8 - 10 * u, 10 * s, 5 * t]; P.jaw = 10 + 12 * u;
    P.aR = [70 + 104 * u, 12 - 6 * u, 0, 30 - 24 * u + 4 * t, 0]; P.aL = [60 - 20 * u, 30 + 40 * u, 0, 20 + 6 * t, 0]; P.fL = { x: 0.01, z: 0, y: 0, pitch: 0, yaw: 10, h: 0 }; P.fR = { x: 0.01, z: 0, y: 0, pitch: 0, yaw: 10, h: 0 };
  },
  esgrima(p, P) { // medio ciclo se tira a fondo y el otro medio para el golpe y recula: dos cara a cara con medio ciclo de diferencia se devuelven los golpes
    const a = ss(0.04, 0.16, p) * (1 - ss(0.24, 0.42, p)), b = ss(0.52, 0.62, p) * (1 - ss(0.74, 0.92, p)), q = w(p, 2, 0.1), r = w(p, 1, 0.1);
    P.root = [0.03 * r, -0.09 - 0.07 * a - 0.03 * b, 0.05 + 0.26 * a - 0.14 * b]; P.hips = [8 + 12 * a - 8 * b, -22 + 40 * a - 10 * b, 0]; P.spine = [8 + 8 * a - 10 * b, 6 * a, 3 * q]; P.chest = [6 + 6 * a - 8 * b, -6 + 14 * a, 0]; P.neck = [0, 8 - 20 * a, 0]; P.head = [-14 - 6 * b, 10 - 24 * a, 6 * q]; P.jaw = 10 + 14 * a;
    P.aR = [10 + 30 * a - 14 * b, 14, 0, 72 - 44 * a, -6]; P.aL = [54 + 40 * b - 20 * a, 14 + 6 * b, 20, 76 - 10 * b, 0]; P.fL = { x: 0.05, z: 0.22 + 0.34 * a - 0.10 * b, y: 0.05 * sin(PI * min(1, a * 2)) * (1 - a), pitch: 0, yaw: 8, h: 0 }; P.fR = { x: 0.05, z: -0.24 - 0.06 * b, y: 0, pitch: 22 * a, yaw: 34, h: 0.03 * a };
  },
  auriga(p, P) { // las piernas corren debajo del carro, que no tiene suelo; arriba, riendas y latigo
    P.fL = { x: 0.0, yaw: 4, ...step(p, 0.36, 2.7, -0.02, 0.30) }; P.fR = { x: 0.0, yaw: 4, ...step(p + 0.5, 0.36, 2.7, -0.02, 0.30) };
    const s = w(p, 1, -0.05), c = w(p, 1, 0.12), q = w(p, 2, 0.05); P.root = [0, -0.06 + 0.03 * q, 0]; P.hips = [4, 0, 0]; P.spine = [2, 5 * c, 0]; P.chest = [6 + 2 * q, 4 * c, 2 * s]; P.neck = [-4, 0, 0]; P.head = [-16 + 5 * q, 0, 5 * s]; P.jaw = 18 + 5 * q;
    P.aL = [62 + 10 * q, 6, 0, 46 - 12 * q, 0]; P.aR = [118 + 34 * s, 22, 0, 44 - 24 * s, -8]; P.acc = 0; P.roda = 360 * p;
  },
  guardia(p, P) { // centinela: firme tras el escudo, va cabeceando de sueno hasta que se le cae la cabeza y se despierta de un respingo
    const k = ss(0.10, 0.62, p) * (1 - ss(0.66, 0.70, p)), j = ss(0.66, 0.70, p) * (1 - ss(0.74, 0.90, p)), s = w(p), q = w(p, 3, 0.1);
    P.root = [0.02 * s, -0.03 - 0.035 * k + 0.02 * j, 0.03 * k]; P.hips = [1 + 3 * k - 4 * j, 0, 2 * s]; P.spine = [3 + 7 * k - 5 * j, 0, -2 * s]; P.chest = [4 + 7 * k - 6 * j, 0, 0]; P.neck = [4 + 14 * k - 6 * j, 0, 8 * k]; P.head = [-8 + 30 * k - 10 * j, 34 * j * sin(p * 80), 10 * k]; P.jaw = 5 + 14 * k + q;
    P.aL = [45 + 2 * k, 1, -66, 67, 0]; P.aR = [2, 21, 6, 97 - 3 * k, 6]; P.fL = { x: 0.02, z: 0.04, y: 0, pitch: 0, yaw: 12, h: 0 }; P.fR = { x: 0.02, z: -0.04, y: 0, pitch: 0, yaw: 16, h: 0 }; P.acc = 0;
  },
  seu(p, P) { // sentado en la grada: medio ciclo aplaude y el otro medio baja el pulgar. Pies, un escalon mas abajo
    const a = ss(0.03, 0.10, p) * (1 - ss(0.40, 0.48, p)), b = ss(0.52, 0.62, p) * (1 - ss(0.88, 0.97, p)), t = w(p, 11) * a, s = w(p), v = w(p, 5) * b; [P.fL, P.fR] = pies(0.05, 0.44, 12, 0, 1);
    P.root = [0.02 * s, -0.42 + 0.02 * abs(t), -0.04]; P.hips = [-6 + 6 * b, 0, 2 * s]; P.spine = [8 + 6 * b, 0, -3 * s]; P.chest = [8 + 2 * t, 8 * b, 0]; P.neck = [4, 0, 4 * s]; P.head = [-14 - 4 * a, 6 * s, 8 * s]; P.jaw = 8 + 16 * max(a, b);
    P.aL = [58 + 26 * a, 8 - 4 * a - 6 * t, -30 * a, 58 + 20 * a, 6]; P.aR = [58 + 26 * a + 30 * b + 7 * v, 8 - 4 * a - 6 * t + 14 * b, -30 * a, 58 + 20 * a - 46 * b, 6 + 40 * b];
  },
  discurs(p, P) { // perora con el brazo en alto, se acalora, y mientras le contestan niega con la cabeza
    const a = ss(0.04, 0.14, p) * (1 - ss(0.44, 0.54, p)), b = 1 - ss(0.0, 0.08, p) + ss(0.56, 0.64, p), t = w(p, 7) * a, s = w(p), n = w(p, 5) * min(1, b);
    P.root = [0.03 * s, -0.03, 0.05 * a]; P.hips = [2 + 5 * a, 6 * s, 2 * s]; P.spine = [6 + 2 * t, 5 * a, -2 * s]; P.chest = [8 - 8 * a + 3 * t, 8 * a, 0]; P.neck = [4, 0, 0]; P.head = [-8 - 6 * a + 4 * t, 20 * n, 6 * s]; P.jaw = 5 + 16 * a * (0.6 + 0.4 * w(p, 9));
    P.aR = [20 + 108 * a + 12 * t, 14 + 12 * a, 0, 34 + 6 * t - 12 * a, 8 - 14 * a]; P.aL = [30 + 6 * a, 8, -20, 86 - 8 * t, 10]; P.fL.z = 0.10; P.fR.z = -0.08;
  },
  vuelo(p, P) { // aspas de molino
    const s = w(p), c = w(p, 1, 0.25); P.hips = [-10, 0, 0]; P.spine = [-8 + 6 * s, 10 * c, 0]; P.chest = [-10, 12 * s, 0]; P.neck = [-4, 0, 10 * c]; P.head = [-10 + 14 * s, 0, 14 * c]; P.jaw = 20;
    P.aL = [90 + 70 * s, 50 + 24 * c, 0, 28 + 20 * c, -10]; P.aR = [90 - 70 * s, 50 - 24 * c, 0, 28 - 20 * c, -10]; P.fL = { x: 0.16, z: 0.24 * s, y: 0.22 + 0.10 * c, pitch: 30, yaw: 10, h: 0 }; P.fR = { x: 0.16, z: -0.24 * s, y: 0.22 - 0.10 * c, pitch: 30, yaw: 10, h: 0 };
  },
};

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
/** Orientacion de un hueso que apunta a `dir` con el frente hacia `pole`. */
function aim(dir, pole, out) { _y.copy(dir).negate().normalize(); _z.copy(pole).addScaledVector(_y, -pole.dot(_y)).normalize(); _x.crossVectors(_y, _z); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }

export class Rig {
  constructor(type) {
    this.t = type; const J = type.J; this.gq = Array.from({ length: NB }, () => new THREE.Quaternion()); this.gp = Array.from({ length: NB }, () => new THREE.Vector3());
    const arm = J[B.farmL].clone().sub(J[B.uarmL]).normalize(), a = Math.atan2(arm.x, -arm.y); // apertura de la pose de reposo
    this.dL = new THREE.Quaternion().setFromAxisAngle(Z, -a); this.dR = new THREE.Quaternion().setFromAxisAngle(Z, a);
    this.iL = this.dL.clone().invert(); this.iR = this.dR.clone().invert(); this.leg = {};
    for (const s of ['L', 'R']) {
      const T = J[B['thigh' + s]], K = J[B['shin' + s]], F = J[B['foot' + s]];
      this.leg[s] = { a: T.distanceTo(K), b: K.distanceTo(F), qt: aim(K.clone().sub(T), Z, new THREE.Quaternion()).invert(), qs: aim(F.clone().sub(K), Z, new THREE.Quaternion()).invert(), foot: F };
    }
    // el flotador obliga a llevar los brazos abiertos; la bandeja, algo separados
    this.armOut = { flotador: 44, heladero: 16, socorrista: 9, turista: 9, pamela: 7, excursionista: 11, boletaire: 13, escalador: 14, esquiador: 6, monitor: 6, debutant: 6, taula: 6, trineu: 8 }[type.name] ?? 3;
  }
  /** Calcula matrices globales para el ciclo `c` en la fase p (0..1). */
  pose(c, p) {
    const P = base(); POSE[CLIPS[c].name](p, P); if (NIEVE[this.t.name] === 2 && CLIPS[c].name !== 'taula') { P.fL.x += 0.12; P.fR.x += 0.12; } const { t, gq, gp } = this, J = t.J, S = t.scale;
    const loc = (b, par, q) => { gq[b].copy(gq[par]).multiply(q); gp[b].copy(J[b]).sub(J[par]).applyQuaternion(gq[par]).add(gp[par]); };
    const eu = (r) => _q.setFromEuler(_e.set(r[0] * D, r[1] * D, -r[2] * D, 'YXZ'));
    gp[0].copy(J[0]).add(_v.set(P.root[0], P.root[1], P.root[2]).multiplyScalar(S)); gq[0].copy(eu(P.hips));
    loc(B.spine, B.hips, eu(P.spine)); loc(B.chest, B.spine, eu(P.chest)); loc(B.neck, B.chest, eu(P.neck)); loc(B.head, B.neck, eu(P.head)); loc(B.jaw, B.head, eu([P.jaw * 0.9 - 4, 0, 0]));
    for (const s of ['L', 'R']) {
      const a = P['a' + s], k = s === 'L' ? 1 : -1, d = s === 'L' ? this.dL : this.dR, i = s === 'L' ? this.iL : this.iR;
      const q = new THREE.Quaternion().setFromEuler(_e.set(-a[0] * D, a[2] * D * k, (a[1] + this.armOut) * D * k, 'ZXY')).multiply(d); loc(B['uarm' + s], B.chest, q);
      const h = (g) => new THREE.Quaternion().copy(i).multiply(_q.setFromAxisAngle(X, -g * D)).multiply(d);
      loc(B['farm' + s], B['uarm' + s], h(a[3])); // la muneca cae hacia la palma (eje Z del brazo colgando)
      loc(B['hand' + s], B['farm' + s], new THREE.Quaternion().copy(i).multiply(_q.setFromEuler(_e.set(0, 0, -a[4] * D * k))).multiply(d));
      // pierna por IK de dos huesos
      const T = B['thigh' + s], K = B['shin' + s], F = B['foot' + s], L = this.leg[s], f = P['f' + s]; gp[T].copy(J[T]).sub(J[0]).applyQuaternion(gq[0]).add(gp[0]);
      const tgt = new THREE.Vector3(L.foot.x + f.x * k * S, L.foot.y + (f.y + f.h) * S, L.foot.z + f.z * S), dv = tgt.clone().sub(gp[T]); let l = dv.length(); const mx = (L.a + L.b) * 0.995; if (l > mx) { dv.multiplyScalar(mx / l); l = mx; }
      const pole = new THREE.Vector3(sin(f.yaw * D * 0.6) * k, f.alza ?? 0, 1), dir = dv.clone().normalize(), perp = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), ca = (L.a * L.a + l * l - L.b * L.b) / (2 * L.a * l), sa = Math.sqrt(max(0, 1 - ca * ca));
      const kd = dir.clone().multiplyScalar(ca).addScaledVector(perp, sa); gp[K].copy(gp[T]).addScaledVector(kd, L.a); aim(kd, pole, gq[T]).multiply(L.qt); gp[F].copy(gp[T]).add(dv); aim(_v.copy(gp[F]).sub(gp[K]).clone(), pole, gq[K]).multiply(L.qs);
      gq[F].setFromEuler(_e.set(f.pitch * D, f.yaw * D * k, (f.roll ?? 0) * D * k, 'YXZ'));
    }
    for (const b of [B.accA, B.accB]) { const k = t.parent[b] === B.footL || t.parent[b] === B.footR ? 0 : P.acc; loc(b, t.parent[b], eu([k * 0.35 + (b === B.accB ? P.roda ?? 0 : 0), 0, k * 0.5])); } // un esqui no baila en la bota
    return this;
  }
}

/** Empaqueta la matriz de piel (rotacion q escalada por s, posicion g, articulacion j) en 12 valores (3 filas). */
export function writeBone(A, o, q, g, j, s) {
  const x = q.x, y = q.y, z = q.z, W = q.w, a = s * (1 - 2 * (y * y + z * z)), b = s * 2 * (x * y - z * W), c = s * 2 * (x * z + y * W), d = s * 2 * (x * y + z * W), e = s * (1 - 2 * (x * x + z * z)), f = s * 2 * (y * z - x * W), h = s * 2 * (x * z - y * W), i = s * 2 * (y * z + x * W), k = s * (1 - 2 * (x * x + y * y));
  A[o] = a; A[o + 1] = b; A[o + 2] = c; A[o + 3] = g.x - (a * j.x + b * j.y + c * j.z); A[o + 4] = d; A[o + 5] = e; A[o + 6] = f; A[o + 7] = g.y - (d * j.x + e * j.y + f * j.z); A[o + 8] = h; A[o + 9] = i; A[o + 10] = k; A[o + 11] = g.z - (h * j.x + i * j.y + k * j.z);
}

export function bakeClips(types) {
  let H = 0; const W = NB * 3; for (const t of types) t.rows = CLIPS.map((c) => { if (c.nieve && !(USA[t.name] ?? GASTA[NIEVE[t.name]])?.includes(c.name)) return -1; const r = H; H += c.n + 1; return r; });
  const F = new Float32Array(W * H * 4);
  types.forEach((t, ti) => {
    const rig = (t.rig = new Rig(t));
    CLIPS.forEach((c, ci) => { if (t.rows[ci] < 0) return; for (let f = 0; f <= c.n; f++) { rig.pose(ci, c.once ? min(0.9999, f / c.n) : (f / c.n) % 1); const o = (t.rows[ci] + f) * W * 4; for (let b = 0; b < NB; b++) writeBone(F, o + b * 12, rig.gq[b], rig.gp[b], t.J[b], 1); } });
  });
  const A = new Uint16Array(F.length); for (let i = 0; i < F.length; i++) A[i] = THREE.DataUtils.toHalfFloat(F[i]);
  const tex = new THREE.DataTexture(A, W, H, THREE.RGBAFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true; return tex;
}
