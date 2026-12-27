// Decoracion pintada a mano en canvas, en METROS sobre el atlas de carlib.py (atlas_map).
// El canvas no guarda colores sino TINTAS (una por color puro), y el shader las resuelve: asi setPaint es gratis.
import * as THREE from 'three';
import { t as tr, original } from '../../core/i18n.js';
import { MOVIL } from '../../core/device.js';
import sardina from './pinturas/sardina.js';
import tramontana from './pinturas/tramontana.js';
import naufragio from './pinturas/naufragio.js';
import cepo from './pinturas/cepo.js';

const LEN = 5.9, SIZE = MOVIL ? 1024 : 2048, K = SIZE / LEN;
/** Tintas: c2 = segundo color, dark = negro, light = blanco, x3/x4/x5 = colores extra de cada coche. */
export const INK = { base: '#000', c2: '#f00', dark: '#0f0', light: '#00f', x3: '#f0f', x4: '#ff0', x5: '#0ff' };
const F = 'Impact, Haettenschweiler, "Arial Narrow", "Arial Black", sans-serif';

export function makeLivery(def) {
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE; const g = cv.getContext('2d');
  const H = Math.max(1.45, def.height + 0.12), ky = 1.45 / H;
  const box = (x, y, w, h) => { g.save(); g.setTransform(K, 0, 0, K, 0, 0); g.beginPath(); g.rect(x, y, w, h); g.clip(); };
  // z crece hacia el morro; en ambos lados se dibuja con f = +1/-1 para que los textos se lean
  const P = {
    g, H,
    /** fn(g, z=>x local, lado). Coordenadas: x = X(z), y = -altura. */
    side(fn) { for (const s of [1, -1]) { box(0, s > 0 ? 0 : 1.5, LEN, 1.45); g.setTransform(K, 0, 0, K * ky, SIZE / 2, (s > 0 ? 1.45 : 2.95) * K); fn(g, (z) => -s * z, s); g.restore(); } },
    /** Planta: x = -z, y = x (izquierda); con rot = -PI/2 los textos se leen desde atras (camara de persecucion). */
    top(fn) { box(0, 2.96, LEN, 2.18); g.setTransform(K, 0, 0, -K, SIZE / 2, 4.05 * K); fn(g); g.restore(); },
    /** Frente y trasera: x = metros hacia la derecha de quien mira, y = -altura. */
    front(fn) { box(0.02, 5.15, 2.26, 0.74); g.setTransform(K, 0, 0, K * 0.72 / H, 1.15 * K, 5.88 * K); fn(g); g.restore(); },
    back(fn) { box(2.32, 5.15, 2.26, 0.74); g.setTransform(K, 0, 0, K * 0.72 / H, 3.45 * K, 5.88 * K); fn(g); g.restore(); },
    poly(ink, pts) { g.fillStyle = INK[ink]; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); },
    line(ink, w, pts) { g.strokeStyle = INK[ink]; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); },
    text(ink, t, x, y, h, { align = 'center', rot = 0, sx = 1, font = F, weight = '', outline, ow = 0.02 } = {}) {
      g.save(); g.translate(x, y); g.rotate(rot); g.scale((h / 100) * sx, h / 100); g.font = `${weight} 100px ${font}`; g.textAlign = align; g.textBaseline = 'middle';
      if (outline) { g.strokeStyle = INK[outline]; g.lineWidth = (ow / h) * 100 * 2; g.strokeText(t, 0, 0); } g.fillStyle = INK[ink]; g.fillText(t, 0, 0); g.restore();
    },
    /** Texto traducido (clave de i18n), encogido si hace falta para que quepa donde iba el original en español. `up`: en mayúsculas; `max`: ancho permitido respecto al original (1 donde no sobra nada). */
    fit(ink, key, x, y, h, { up, max = 1.12, ...o } = {}) {
      const [txt, ref] = [tr(key), original(key)].map((s) => (up ? s.toUpperCase() : s)); g.save(); g.font = `${o.weight ?? ''} 100px ${o.font ?? F}`; const k = Math.min(1, (g.measureText(ref).width * max) / g.measureText(txt).width); g.restore();
      const kx = Math.max(k, 0.8); P.text(ink, txt, x, y, (h * k) / kx, { ...o, sx: (o.sx ?? 1) * kx });
    },
    name(ink, x, y, h, o) { P.fit(ink, `coche.${def.id}.nombre`, x, y, h, o); },
    sign(ink, key, x, y, h, o) { P.fit(ink, 'rotulo.' + key, x, y, h, o); },
    /** Matricula trasera centrada a la altura y (m). */
    plate(y, txt) { plate(P, y, txt); },
    circle(ink, x, y, r) { g.fillStyle = INK[ink]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); },
    ring(ink, x, y, r, w) { g.strokeStyle = INK[ink]; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); },
    rect(ink, x, y, w, h, r = 0) { g.fillStyle = INK[ink]; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); },
    curve(ink, fn, x0, x1, close, n = 220) { g.fillStyle = INK[ink]; g.beginPath(); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; i ? g.lineTo(x, fn(x)) : g.moveTo(x, fn(x)); } for (const [x, y] of close) g.lineTo(x, y); g.closePath(); g.fill(); },
  };
  const paint = () => { g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE); g.lineJoin = 'round'; g.lineCap = 'round'; return LIVERIES[def.id]?.(P) ?? {}; }, spec = paint();
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture: t, spec, /** Otra lengua: mismo lienzo y misma textura, rotulo nuevo. */ repaint() { paint(); t.needsUpdate = true; } };
}

const plate = (P, y, txt) => P.back((g) => { P.rect('light', -0.17, -y - 0.055, 0.34, 0.11, 0.01); P.rect('x3', -0.17, -y - 0.055, 0.045, 0.11); P.text('dark', txt, 0.022, -y + 0.004, 0.085, { sx: 0.80 }); });

const LIVERIES = {
  sardina, tramontana, naufragio, cepo,
  tiburon(P) {
    P.side((g, X, s) => {
      // vientre crema, como un tiburon, con filo oscuro
      const yb = (z) => 0.43 + 0.035 * Math.sin(z * 1.9 + 0.6) + 0.10 * Math.max(0, (z - 1.7) / 0.6) + 0.03 * Math.max(0, -z - 1.2);
      const f = (x) => -yb(-s * x);
      P.curve('dark', (x) => f(x) - 0.018, -2.6, 2.6, [[2.6, 0], [-2.6, 0]]); P.curve('c2', f, -2.6, 2.6, [[2.6, 0], [-2.6, 0]]);
      // dorsal en la puerta
      P.circle('dark', X(-0.10), -0.60, 0.185); P.circle('c2', X(-0.10), -0.60, 0.172); P.ring('dark', X(-0.10), -0.60, 0.150, 0.007); P.text('dark', '13', X(-0.10), -0.592, 0.265, { sx: 0.95 });
      // rotulos
      P.name('c2', X(-2.09), -0.70, 0.062, { sx: 1.1 });
      P.rect('c2', X(0.70) - 0.09, -0.80, 0.18, 0.05, 0.01); P.sign('dark', 'cebo', X(0.70), -0.774, 0.036, { max: 1, sx: 1.05 });
      P.sign('light', 'salmuera', X(-0.52) , -0.80, 0.032, { sx: 1.1 });
      // marcas de victimas junto al piloto
      for (let i = 0; i < 7; i++) { const x = X(0.36) + (i - 3) * 0.030; P.line('light', 0.007, [[x, -0.80], [x, -0.765]]); } P.line('light', 0.007, [[X(0.36) - 0.10, -0.768], [X(0.36) + 0.10, -0.798]]);
      // dientes pintados que prolongan la mandibula
      P.poly('dark', [[X(2.6), -0.62], [X(2.02), -0.54], [X(1.83), -0.47], [X(2.02), -0.40], [X(2.6), -0.30]]); P.poly('x3', [[X(2.6), -0.60], [X(2.02), -0.525], [X(1.86), -0.47], [X(2.02), -0.415], [X(2.6), -0.32]]);
      for (let i = 0; i < 5; i++) { const z = 2.30 - i * 0.085; const k = 1 - i * 0.14; P.poly('light', [[X(z + 0.04), -0.575 + i * 0.012], [X(z - 0.04), -0.56 + i * 0.012], [X(z), -0.56 + 0.075 * k]]); P.poly('light', [[X(z + 0.04), -0.35 - i * 0.012], [X(z - 0.04), -0.365 - i * 0.012], [X(z), -0.365 - 0.07 * k]]); }
    });
    const stripes = () => { for (const s of [1, -1]) { P.rect('c2', -3, s * 0.165 - 0.10, 6, 0.20); P.rect('c2', -3, s * 0.305 - 0.010, 6, 0.020); } };
    P.top(stripes);
    P.top(() => { P.text('dark', '13', 0.42, 0, 0.60, { rot: -Math.PI / 2 }); });
    for (const k of ['front', 'back']) P[k](() => { for (const s of [1, -1]) { P.rect('c2', s * 0.165 - 0.10, -2, 0.20, 2.2); P.rect('c2', s * 0.305 - 0.010, -2, 0.020, 2.2); } });
    P.front(() => { P.rect('c2', -1.1, -0.30, 2.2, 0.4); }); P.back(() => { P.rect('dark', -1.1, -0.515, 2.2, 0.02); P.rect('c2', -1.1, -0.50, 2.2, 0.6); });
    plate(P, 0.715, 'MRJ·666');
    return { x3: '#7d0a12', metal: 0.35, rust: 0.45 };
  },
  ola(P) {
    P.side((g, X, s) => {
      // olas: base turquesa con cresta de espuma que rompe hacia atras
      const w = (z) => 0.47 + 0.10 * Math.max(0, Math.sin(z * 3.1 + 0.4)) + 0.09 * Math.max(0, z - 0.6);
      P.curve('light', (x) => -w(-s * x) - 0.028, -2.2, 2.2, [[2.2, 0], [-2.2, 0]]); P.curve('c2', (x) => -w(-s * x), -2.2, 2.2, [[2.2, 0], [-2.2, 0]]); P.curve('x5', (x) => -w(-s * x) + 0.075 + 0.02 * Math.sin(x * 9), -2.2, 2.2, [[2.2, 0], [-2.2, 0]]);
      for (const z of [-1.6, 0.42 - 2.03 * 0.5 + 0.02, 0.40, 1.42]) { // rizos
        const y = -w(z) - 0.02; g.lineWidth = 0.030; g.strokeStyle = INK.light; g.beginPath(); g.arc(X(z), y - 0.02, 0.055, s > 0 ? 0.6 : 2.5, s > 0 ? 5.2 : -2.0, s < 0); g.stroke();
        for (let i = 0; i < 5; i++) P.circle('light', X(z - 0.05 - i * 0.035), y - 0.085 - 0.02 * Math.sin(i * 2.1), 0.012 - i * 0.0014);
      }
      P.text('light', '07', X(-0.06), -0.60, 0.19, { outline: 'dark', ow: 0.012, sx: 0.9 });
    });
    P.top((g) => { // capo: sol naciente, estrella y numero
      for (const y of [-0.47, 0.47]) P.rect('c2', -1.75, y - 0.05, 1.35, 0.10); for (const y of [-0.39, 0.39]) P.rect('light', -1.75, y - 0.010, 1.35, 0.02);
      P.circle('light', -1.04, 0, 0.27); P.circle('x3', -1.04, 0, 0.25); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; P.poly('x4', [[-1.04, 0], [-1.04 + Math.cos(a) * 0.25, Math.sin(a) * 0.25], [-1.04 + Math.cos(a + 0.196) * 0.25, Math.sin(a + 0.196) * 0.25]]); }
      P.circle('light', -1.04, 0, 0.125); P.text('dark', '07', -1.04, 0, 0.17, { rot: -Math.PI / 2 });
      P.text('light', 'KAHUNA', 0.98, 0, 0.17, { rot: -Math.PI / 2, outline: 'dark', ow: 0.01 });
    });
    P.front(() => { P.sign('light', 'aloha', 0, -0.60, 0.075, { outline: 'dark', ow: 0.008 }); }); plate(P, 0.60, 'OLA·007');
    return { x3: '#d8261c', x4: '#ffc21a', x5: '#0a6d86', metal: 0.18, rust: 0.18, chip: 0.45 };
  },
  rompeolas(P) {
    P.side((g, X, s) => {
      // bicolor de los 50: zocalo mostaza separado por filete crema
      const y = (z) => 0.80 + 0.03 * Math.sin(z * 0.9) + 0.10 * Math.max(0, z - 1.0); P.curve('light', (x) => -y(-s * x) - 0.03, -3, 3, [[3, 0], [-3, 0]]); P.curve('c2', (x) => -y(-s * x), -3, 3, [[3, 0], [-3, 0]]);
      P.rect('c2', -3, -2.2, 6, 0.54); // techo mostaza
      P.sign('light', 'chelo', X(-1.62), -1.075, 0.092, { outline: 'dark', ow: 0.008, sx: 1.25 }); P.sign('light', 'oficio', X(-1.62), -1.005, 0.032, { sx: 1.25 });
      P.name('light', X(1.02), -1.03, 0.06, { sx: 1.2 }); P.text('dark', '58', X(0.0), -1.055, 0.10, { outline: 'light', ow: 0.012, sx: 1.3 });
      for (let i = 0; i < 9; i++) { const x = X(0.72) + (i % 5) * 0.035 * -s, yy = -1.12 + Math.floor(i / 5) * 0.06; P.line('light', 0.008, [[x, yy], [x, yy + 0.04]]); }
      // cuchilla (vista de lado): franjas de peligro
      g.save(); g.beginPath(); g.rect(Math.min(X(2.05), X(3)), -0.90, 0.95, 0.90); g.clip(); P.rect('x4', -3, -1, 6, 1); for (let i = -4; i < 12; i++) P.poly('dark', [[X(1.9 + i * 0.16), 0], [X(1.98 + i * 0.16), 0], [X(2.5 + i * 0.16), -0.95], [X(2.42 + i * 0.16), -0.95]]); g.restore();
    });
    P.top((g) => { P.rect('c2', -0.42, -0.86, 1.02, 1.72); for (const y of [-0.13, 0.13]) P.rect('c2', -2.6, y - 0.045, 2.0, 0.09); P.rect('c2', -2.6, -0.03, 2, 0.06); P.sign('dark', 'pasaran', 0.09, 0, 0.24, { rot: -Math.PI / 2, sx: 0.95 }); });
    P.front((g) => { P.rect('c2', -1.2, -2.3, 2.4, 0.62); // hoja del quitanieves
      P.rect('x4', -1.2, -0.90, 2.4, 0.90); for (const s of [1, -1]) for (let i = 0; i < 9; i++) P.poly('dark', [[s * (0.04 + i * 0.27), -0.05], [s * (0.175 + i * 0.27), -0.05], [s * (0.175 + i * 0.27 - 0.40), -0.90], [s * (0.04 + i * 0.27 - 0.40), -0.90]].map(([x, y]) => [s * Math.max(0, s * x), y]));
      P.rect('dark', -0.52, -0.62, 1.04, 0.20); P.sign('light', 'aparta', -0.27, -0.515, 0.17, { max: 1, sx: 0.95 }); P.sign('light', 'nino', 0.29, -0.515, 0.17, { max: 1, sx: 0.95 });
    });
    P.back((g) => { P.rect('c2', -1.2, -2.3, 2.4, 0.62); P.rect('c2', -1.2, -0.80, 2.4, 0.8); P.rect('light', -1.2, -0.825, 2.4, 0.03); P.name('light', 0, -1.05, 0.17, { outline: 'dark', ow: 0.012, sx: 1.5 }); }); plate(P, 0.84, 'CHE·1958');
    return { x3: '#a01818', x4: '#d9a21b', x5: '#0d3d44', metal: 0.05, rust: 0.95, chip: 0.85 };
  },
  medusa(P) {
    const tent = (g, X, z0, y0, len, a, w) => { // tentaculo ondulante que se afina
      g.lineCap = 'round'; for (const [ink, k] of [['dark', 1.7], ['c2', 1]]) { g.strokeStyle = INK[ink]; for (let i = 0; i < 40; i++) { const t = i / 40, t2 = (i + 1) / 40, f = (q) => [X(z0 - q * len), -y0 - Math.sin(q * 9 + a) * 0.05 * (0.3 + q) - a * 0.012 * q]; g.lineWidth = w * k * (1 - t * 0.85); g.beginPath(); g.moveTo(...f(t)); g.lineTo(...f(t2)); g.stroke(); } } };
    P.side((g, X, s) => {
      for (let i = 0; i < 6; i++) tent(g, X, 1.02, 0.30 + i * 0.058, 2.1 + 0.35 * Math.sin(i * 2.3), i * 1.3, 0.030);
      P.circle('dark', X(1.02), -0.44, 0.0); P.curve('c2', () => -0.265, -2.4, 2.4, [[2.4, -0.24], [-2.4, -0.24]]);
      P.name('c2', X(-1.82), -0.615, 0.085, { max: 1, sx: 1.36, outline: 'dark', ow: 0.006 }); P.sign('light', 'lab', X(-1.82), -0.53, 0.034, { sx: 1.4 });
      P.circle('dark', X(0.14), -0.585, 0.115); P.circle('c2', X(0.14), -0.585, 0.105); P.text('dark', '88', X(0.14), -0.582, 0.15);
    });
    P.top((g) => {
      // campana de la medusa en el capo y tentaculos hacia el parabrisas
      const X = (z) => -z; for (let i = 0; i < 9; i++) { const y = (i - 4) * 0.075; g.save(); g.translate(0, y); tent(g, X, 1.62, 0, 0.75 + 0.1 * Math.sin(i * 2), i, 0.028); g.restore(); }
      for (const [ink, r] of [['dark', 0.40], ['c2', 0.38], ['x3', 0.32], ['c2', 0.24], ['x3', 0.18]]) { g.fillStyle = INK[ink]; g.beginPath(); g.ellipse(-1.62, 0, r * 0.72, r, 0, Math.PI / 2, -Math.PI / 2); g.closePath(); g.fill(); }
      for (const s of [1, -1]) { P.rect('c2', 1.70, -1.1 + (s > 0 ? 0 : 2.0), 0.5, 0.2); P.rect('c2', 0.05, s * 0.44 - 0.035, 0.6, 0.07); P.rect('c2', 0.05, s * 0.38 - 0.008, 0.6, 0.016); }
      P.text('dark', '88', 0.34, 0, 0.42, { rot: -Math.PI / 2 }); P.name('c2', 1.94, 0, 0.16, { rot: -Math.PI / 2, sx: 1.8 });
    });
    P.front(() => { P.rect('c2', -1.1, -0.345, 2.2, 0.018); }); P.back(() => { P.name('c2', 0.52, -0.525, 0.05, { sx: 2 }); }); plate(P, 0.50, 'SAL·3000');
    return { x3: '#c61fd0', metal: 0.75, rust: 0.05, chip: 0.25, pearl: '#0a4c66' };
  },
  heladero(P) {
    const drip = (x, s) => 0.05 * Math.sin(x * 7 + s) + 0.045 * Math.sin(x * 11.3 + 2 * s) + 0.03 * Math.sin(x * 23);
    const polo = (g, x, y, h, ink, ink2) => { g.save(); g.translate(x, y); P.rect('x4', -h * 0.05, h * 0.18, h * 0.10, h * 0.36, h * 0.04); P.rect('dark', -h * 0.235, -h * 0.52, h * 0.47, h * 0.77, h * 0.2); P.rect(ink, -h * 0.21, -h * 0.495, h * 0.42, h * 0.72, h * 0.19); g.save(); g.beginPath(); g.rect(-h, -h * 0.5, 2 * h, h * 0.30); g.clip(); P.rect(ink2, -h * 0.21, -h * 0.495, h * 0.42, h * 0.72, h * 0.19); g.restore(); P.rect('light', -h * 0.13, -h * 0.40, h * 0.06, h * 0.34, h * 0.03); g.restore(); };
    const cone = (g, x, y, h, ink) => { P.poly('dark', [[x - h * 0.27, y], [x + h * 0.27, y], [x, y + h * 0.62]]); P.poly('x4', [[x - h * 0.24, y + h * 0.01], [x + h * 0.24, y + h * 0.01], [x, y + h * 0.57]]); for (let i = -2; i <= 2; i++) P.line('dark', h * 0.012, [[x + i * h * 0.09, y + h * 0.02], [x + i * h * 0.02 - h * 0.03, y + h * 0.40]]); P.circle('dark', x, y - h * 0.14, h * 0.29); P.circle(ink, x, y - h * 0.14, h * 0.262); P.circle('light', x - h * 0.09, y - h * 0.24, h * 0.05); };
    P.side((g, X, s) => {
      // zocalo crema que gotea hacia abajo desde la cintura
      P.rect('c2', -3, -2.4, 6, 1.32); P.curve('dark', (x) => -0.985 + drip(x, s), -3, 3, [[3, -1.1], [-3, -1.1]]); P.curve('c2', (x) => -1.0 + drip(x, s), -3, 3, [[3, -1.1], [-3, -1.1]]);
      // rotulo del techo (tablero de arriba)
      P.rect('x3', -3, -2.2, 6, 0.40); P.rect('light', X(-1.15) - 0.72, -2.105, 1.44, 0.265, 0.05); P.text('x3', 'DON CUCURUCHO', X(-1.15), -1.985, 0.16, { sx: 1.02 }); P.sign('dark', 'eternidad', X(-1.15), -1.875, 0.045, { sx: 1.15 });
      if (s > 0) { // lateral sin ventanilla: gran anuncio
        P.circle('x3', X(-0.62), -1.40, 0.30); P.sign('x3', 'helados', X(-1.55), -1.52, 0.27, { max: 1, font: 'Georgia, "Times New Roman", serif', weight: 'italic 900', outline: 'light', ow: 0.012 }); P.sign('dark', 'autor', X(-1.55), -1.33, 0.075, { sx: 1.1 }); P.sign('x5', 'sabores', X(-1.55), -1.225, 0.042, { sx: 1.1 }); cone(g, X(-0.62), -1.38, 0.50, 'base'); polo(g, X(0.10), -1.38, 0.38, 'x3', 'light'); polo(g, X(0.36), -1.36, 0.34, 'x5', 'x4');
      } else { P.sign('x3', 'helados', X(0.42), -1.38, 0.13, { up: true, sx: 0.9, rot: 0 }); P.sign('dark', 'polo', X(0.42), -1.27, 0.06); polo(g, X(-1.62), -1.38, 0.40, 'x3', 'light'); polo(g, X(-1.92), -1.36, 0.36, 'x5', 'x4'); P.sign('dark', 'fiamos', X(-0.52), -0.93, 0.05, { sx: 1.1 }); }
      P.sign('light', 'llorar', X(-0.55), -0.62, 0.085, { outline: 'dark', ow: 0.007, sx: 1.1 }); P.text('dark', '★ 3', X(1.18), -0.93, 0.075);
    });
    P.top((g) => { P.rect('c2', -3, -1.1, 6, 2.2); P.sign('x3', 'helados', 1.2, 0, 0.42, { up: true, rot: -Math.PI / 2 }); });
    P.front((g) => { P.rect('c2', -1.2, -2.4, 2.4, 1.32); const fd = (x) => { const t = Math.min(1, Math.max(0, (x + 0.8) / 1.6)); return drip(1.9, -1) * (1 - t) + drip(-1.9, 1) * t + 0.055 * Math.sin(x * 13 + 1) * Math.max(0, 1 - (x / 0.8) ** 2); }; P.curve('dark', (x) => -0.985 + fd(x), -1.1, 1.1, [[1.1, -1.1], [-1.1, -1.1]]); P.curve('c2', (x) => -1.0 + fd(x), -1.1, 1.1, [[1.1, -1.1], [-1.1, -1.1]]); P.sign('light', 'helados', 0, -0.89, 0.12, { up: true, outline: 'x3', ow: 0.016, sx: 1.5 }); P.sign('dark', 'sonrie', 0, -0.765, 0.05, { sx: 1.4 }); });
    P.back((g) => { P.rect('c2', -1.2, -2.4, 2.4, 1.32); P.curve('dark', (x) => -0.985 + drip(x, 5), -1.1, 1.1, [[1.1, -1.1], [-1.1, -1.1]]); P.curve('c2', (x) => -1.0 + drip(x, 5), -1.1, 1.1, [[1.1, -1.1], [-1.1, -1.1]]); P.sign('dark', 'vainilla', -0.02, -0.86, 0.075, { sx: 1.3 }); P.sign('x3', 'yaNo', 0.02, -0.77, 0.09, { sx: 1.5 }); P.sign('dark', 'fresquito', 0, -1.74, 0.07, { sx: 1.6 }); }); plate(P, 0.66, 'FRI·0-0');
    return { x3: '#c22a48', x4: '#d99a3a', x5: '#1f9e98', metal: 0.0, rust: 0.85, chip: 0.75 };
  },
  sepulturero(P) {
    const flame = (g, X, z0, y, len, h, ink, k = 1) => { // lengua de fuego fantasma hacia atras
      g.fillStyle = INK[ink]; g.beginPath(); g.moveTo(X(z0), -y); g.bezierCurveTo(X(z0 - len * 0.18), -y + h * 0.75, X(z0 - len * 0.45), -y - h * 0.35 * k, X(z0 - len), -y - h * 0.25 * k); g.bezierCurveTo(X(z0 - len * 0.55), -y - h * 0.95 * k, X(z0 - len * 0.16), -y - h * 0.15 * k, X(z0), -y); g.closePath(); g.fill(); };
    P.side((g, X) => {
      const F = [[2.4, 0.80, 1.7, 0.12], [2.4, 0.66, 2.3, 0.14], [2.4, 0.50, 1.5, 0.14], [1.15, 0.62, 1.5, 0.12], [1.1, 0.46, 1.9, 0.13], [1.05, 0.34, 1.2, 0.10], [0.2, 0.56, 1.0, 0.09]];
      F.forEach(([z, y, l, h], i) => { flame(g, X, z, y, l, h, 'x5', i % 2 ? 1 : -1); }); F.forEach(([z, y, l, h], i) => { flame(g, X, z + 0.05, y, l * 0.90, h * 0.74, 'dark', i % 2 ? 1 : -1); });
      P.name('c2', X(-2.36), -0.62, 0.044, { max: 1, sx: 1.3, font: 'Georgia, "Times New Roman", serif', weight: 'bold' }); P.text('c2', 'PADRE MAREJADA', X(0.18), -0.80, 0.052, { sx: 1.3, font: 'Georgia, serif', weight: 'bold' }); P.sign('c2', 'pompas', X(0.18), -0.745, 0.030, { sx: 1.35, font: 'Georgia, serif' });
      for (const z of [0.18]) { P.rect('c2', X(z) - 0.012, -0.65, 0.024, 0.16); P.rect('c2', X(z) - 0.05, -0.61, 0.10, 0.024); }
    });
    P.top((g) => {
      const X = (z) => -z; for (const s of [1, -1]) for (let i = 0; i < 4; i++) { g.save(); g.translate(0, s * (0.12 + i * 0.17)); flame(g, X, 2.6, 0, 1.25 + 0.35 * Math.sin(i * 2.2), 0.17, 'x5', s * (i % 2 ? 1 : -1)); flame(g, X, 2.6, 0, 1.12 + 0.31 * Math.sin(i * 2.2), 0.125, 'dark', s * (i % 2 ? 1 : -1)); g.restore(); }
      P.rect('x4', -0.36, -0.60, 2.5, 1.20); P.rect('c2', 0.45, -0.035, 1.05, 0.07); P.rect('c2', 0.75, -0.26, 0.07, 0.52); // techo de vinilo con cruz
    });
    P.back((g) => { P.text('c2', 'R.I.P.', -0.34, -0.80, 0.08, { sx: 1.4, font: 'Georgia, serif', weight: 'bold' }); }); plate(P, 0.70, 'RIP·1964');
    return { x3: '#2c3850', x4: '#0b0b0d', x5: '#4a5f96', metal: 0.35, rust: 0.22, chip: 0.4, pearl: '#06070c' };
  },
};
