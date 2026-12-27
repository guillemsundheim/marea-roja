// Decoracion del coche. P: las ayudas de livery.js (metros sobre el atlas). Devuelve los colores extra y el acabado.
// CINTON y REGALA: altura del canto bajo y alto de la cinta crema a lo largo del casco (car_naufragio.py, t = .79 y 1).
const CINTON = [[-2.43, 1.229], [-2.16, 1.173], [-1.9, 1.122], [-1.63, 1.081], [-1.37, 1.05], [-1.1, 1.026], [-0.84, 1.011], [-0.57, 1.004], [-0.31, 1.005], [-0.04, 1.01], [0.22, 1.02], [0.49, 1.045], [0.75, 1.089], [1.01, 1.147], [1.28, 1.214], [1.54, 1.296], [1.81, 1.39], [2.07, 1.496], [2.34, 1.608], [2.6, 1.72]];
const REGALA = [[-2.46, 1.38], [-2.19, 1.324], [-1.92, 1.27], [-1.65, 1.225], [-1.38, 1.189], [-1.1, 1.161], [-0.83, 1.141], [-0.56, 1.133], [-0.29, 1.134], [-0.02, 1.14], [0.25, 1.154], [0.52, 1.185], [0.79, 1.241], [1.06, 1.313], [1.34, 1.398], [1.61, 1.496], [1.88, 1.608], [2.15, 1.731], [2.42, 1.86], [2.7, 2.0]];
const at = (T, z) => { let i = 1; while (i < T.length - 1 && T[i][0] < z) i++; const [a, b] = [T[i - 1], T[i]]; return a[1] + ((b[1] - a[1]) * (z - a[0])) / (b[0] - a[0]); };
const SERIF = 'Georgia, "Times New Roman", serif', NOMBRE = 'MARE MEVA III', FLOT = 0.795;

export default function naufragio(P) {
  const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(4177);
  /** Rotulo que sigue el arrufo: cada letra con su altura y su giro. */
  const arrufo = (g, ink, txt, X, s, zc, y, h, sx) => {
    g.save(); g.font = `bold 100px ${SERIF}`; const w = [...txt].map((c) => (g.measureText(c).width / 100) * h * sx * 1.05), W = w.reduce((a, b) => a + b, 0); g.restore();
    let x = X(zc) - W / 2; [...txt].forEach((c, i) => { const xc = x + w[i] / 2, z = -s * xc; P.text(ink, c, xc, -y(z), h, { font: SERIF, weight: 'bold', sx, rot: Math.atan2(-(y(z - s * 0.05) - y(z + s * 0.05)), 0.1) }); x += w[i]; });
  };
  const banda = (ink, X, f0, f1, a = -2.6, b = 2.6, n = 90) => { const p = []; for (let i = 0; i <= n; i++) { const z = a + ((b - a) * i) / n; p.push([X(z), -f1(z)]); } for (let i = n; i >= 0; i--) { const z = a + ((b - a) * i) / n; p.push([X(z), -f0(z)]); } P.poly(ink, p); };
  const flot = (z) => FLOT + 0.012 * Math.max(0, z) ** 2;
  /** Pez: con `raspa` solo quedan las espinas. */
  const pez = (g, x, y, L, ink, raspa) => {
    g.save(); g.translate(x, y); g.rotate(Math.PI / 2);
    if (raspa) { P.line(ink, L * 0.035, [[-L * 0.28, 0], [L * 0.40, 0]]); for (let i = 0; i < 6; i++) { const q = -L * 0.10 + i * L * 0.075, r = L * (0.17 - i * 0.018); P.line(ink, L * 0.026, [[q + r * 0.35, -r], [q, 0], [q + r * 0.35, r]]); } P.poly(ink, [[-L * 0.46, 0], [-L * 0.30, -L * 0.15], [-L * 0.17, -L * 0.13], [-L * 0.17, L * 0.13], [-L * 0.30, L * 0.15]]); P.circle('c2', -L * 0.30, -L * 0.03, L * 0.032); }
    else { g.beginPath(); g.fillStyle = '#000'; P.poly(ink, [[L * 0.24, 0], [L * 0.46, -L * 0.17], [L * 0.40, 0], [L * 0.46, L * 0.17]]); P.curve(ink, (q) => -L * 0.19 * Math.sqrt(Math.max(0, 1 - (q / (L * 0.36)) ** 2)), -L * 0.36, L * 0.36, []); P.curve(ink, (q) => L * 0.19 * Math.sqrt(Math.max(0, 1 - (q / (L * 0.36)) ** 2)), -L * 0.36, L * 0.36, []); }
    P.poly(ink, [[L * 0.36, 0], [L * 0.48, -L * 0.15], [L * 0.43, 0], [L * 0.48, L * 0.15]]); g.restore();
  };
  P.side((g, X, s) => {
    // obra viva roja, filetes amarillos y cinta crema
    P.poly('x3', [[-2.7, 0], [2.7, 0], ...Array.from({ length: 41 }, (_, i) => { const z = s * (2.7 - i * 0.135) * -1; return [X(z), -flot(z)]; })]);
    banda('x4', X, (z) => flot(z) + 0.016, (z) => flot(z) + 0.034); banda('c2', X, (z) => at(CINTON, z), () => 2.3); banda('x4', X, (z) => at(CINTON, z) - 0.052, (z) => at(CINTON, z) - 0.036);
    // sin rojo en el canto de las aletas
    for (const [z, y, r] of [[1.475, 0.42, 0.575], [-1.475, 0.44, 0.595]]) { P.circle('base', X(z), -y, r); g.save(); g.beginPath(); g.arc(X(z), -y, r - 0.08, 0, 7); g.clip(); P.rect('x3', X(z) - 0.7, -flot(z), 1.4, 1); g.restore(); }
    // tablas peladas hasta la madera
    for (let i = 0; i < 26; i++) { const z = -2.3 + rnd() * 4.3, y = flot(z) + 0.05 + rnd() * Math.max(0.02, at(CINTON, z) - flot(z) - 0.12), L = 0.04 + rnd() * 0.16, m = (at(CINTON, z + 0.1) - at(CINTON, z - 0.1)) * 5 * Math.min(1, Math.max(0, (y - 0.7) / 0.5)); P.line('x5', 0.004 + rnd() * 0.010, [[X(z - L / 2), -(y - (m * L) / 2)], [X(z), -y - 0.004], [X(z + L / 2), -(y + (m * L) / 2)]]); }
    // nombre en la cinta, matricula de pesca y ojo de proa
    arrufo(g, 'base', NOMBRE, X, s, 1.36, (z) => (at(CINTON, z) + at(REGALA, z)) / 2 + 0.010, 0.128, 0.98);
    arrufo(g, 'c2', 'BA-3-1066', X, s, 1.12, (z) => at(CINTON, z) - 0.115, 0.075, 1.1);
    const ex = X(1.905), ey = -1.255; g.save(); g.translate(ex, ey); g.scale(-s, 1); g.rotate(0.38);
    for (const [ink, k] of [['dark', 1.22], ['light', 1]]) { P.curve(ink, (x) => -0.068 * k * (1 - (x / (0.125 * k)) ** 2), -0.125 * k, 0.125 * k, []); P.curve(ink, (x) => 0.056 * k * (1 - (x / (0.125 * k)) ** 2), -0.125 * k, 0.125 * k, []); }
    P.circle('x3', 0.016, -0.004, 0.050); P.circle('dark', 0.016, -0.004, 0.033); P.circle('light', 0.030, -0.020, 0.010); P.line('dark', 0.022, [[-0.150, -0.118], [0, -0.098], [0.150, -0.030]]); g.restore();
    // caseta: puerta verde y juntas de las tablas
    P.rect('base', X(-0.285) - 0.239, -1.843, 0.478, 0.70, 0.07); P.line('x4', 0.008, [[X(-0.285) - 0.20, -1.40], [X(-0.285) + 0.20, -1.40], [X(-0.285) + 0.20, -1.19], [X(-0.285) - 0.20, -1.19], [X(-0.285) - 0.20, -1.40]]);
    for (let i = 0; i < 16; i++) P.line('base', 0.0045, [[X(0.24 - i * 0.09), -1.16], [X(0.24 - i * 0.09), -1.882]]);
    // tablero del pescado
    P.rect('x3', X(-0.5) - 0.55, -2.16, 1.10, 0.20); P.rect('light', X(-0.5) - 0.475, -2.078, 0.95, 0.105); P.sign('x3', 'pescado', X(-0.5), -2.023, 0.078, { max: 1.05, sx: 0.98 });
  });
  P.top((g) => {
    for (const s of [1, -1]) for (const x of [-2.15, 0.8]) P.rect('x4', x, s * 0.95 - 0.017, 1.35, 0.034); // nervio amarillo de las aletas
    // techo con el mensaje de siempre, escotilla de proa con la raspa y bodega con el pez entero
    P.rect('c2', -0.55, -0.72, 1.83, 1.44); P.rect('base', -0.20, -0.50, 1.26, 1.0, 0.10); P.text('c2', 'SOS', 0.86, 0, 0.34, { rot: -Math.PI / 2, sx: 1.25 });
    for (const [x, L] of [[-0.90, 0.86], [1.95, 0.66]]) { P.rect('c2', x - L / 2, -0.36, L, 0.72); P.line('x4', 0.014, [[x - L / 2 + 0.035, -0.30], [x + L / 2 - 0.035, -0.30], [x + L / 2 - 0.035, 0.30], [x - L / 2 + 0.035, 0.30], [x - L / 2 + 0.035, -0.30]]); }
    pez(g, 1.95, 0, 0.50, 'base'); pez(g, -0.97, 0, 0.46, 'base', true);
  });
  P.front(() => { for (const s of [1, -1]) P.rect('x4', s * 0.95 - 0.017, -1.05, 0.034, 1); P.rect('c2', -0.62, -2.3, 1.24, 1.16); for (let i = -6; i <= 6; i++) P.line('base', 0.0045, [[i * 0.09, -1.16], [i * 0.09, -1.882]]); });
  P.back(() => {
    for (const s of [1, -1]) P.rect('x4', s * 0.95 - 0.017, -1.05, 0.034, 1);
    P.rect('x3', -0.585, -FLOT, 1.17, 0.9); P.rect('x4', -0.75, -FLOT - 0.034, 1.50, 0.018); P.rect('c2', -1.1, -2.3, 2.2, 1.055); for (let i = -6; i <= 6; i++) P.line('base', 0.0045, [[i * 0.09, -1.42], [i * 0.09, -1.882]]);
    P.text('c2', NOMBRE, 0, -1.085, 0.135, { font: SERIF, weight: 'bold', sx: 0.92 }); P.name('x4', 0, -0.962, 0.075, { sx: 1.15 }); P.sign('x3', 'agua', 0.285, -1.418, 0.050, { max: 1.1, sx: 1.05, outline: 'light', ow: 0.005 });
  });
  P.plate(0.845, 'SOS·003');
  return { x3: '#a5221b', x4: '#e8b32a', x5: '#7a5a3c', metal: 0.03, rust: 0.38, chip: 0.40 };
}
