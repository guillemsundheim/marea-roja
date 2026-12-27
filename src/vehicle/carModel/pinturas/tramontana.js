// Decoracion de rally de los 80: tres bandas que corren rasas y rompen hacia arriba sobre la rueda trasera, como rachas de viento.
// P: las ayudas de livery.js (metros sobre el atlas). Devuelve los colores extra y el acabado.
const TH = 0.873, T2 = Math.tan(TH / 2), K = [-0.78, 0.335]; // angulo de la racha y punto donde quiebra (z, y)
const BANDS = [['x3', 0, 0.05], ['x4', 0.06, 0.05], ['c2', 0.165, 0.135]]; // tinta, separacion, ancho
export default function tramontana(P) {
  const dorsal = (x, y, h, rot = 0) => { const { g } = P; g.save(); g.translate(x, y); g.rotate(rot); P.rect('dark', -h * 0.60, -h * 0.60, h * 1.20, h * 1.20, h * 0.10); P.rect('light', -h * 0.565, -h * 0.565, h * 1.13, h * 1.13, h * 0.08); P.rect('x3', -h * 0.565, h * 0.43, h * 1.13, h * 0.09); P.text('dark', '17', 0, -h * 0.045, h * 0.98, { sx: 1.12 }); g.restore(); };
  P.side((g, X, s) => {
    const at = (o, t) => (t < 0 ? [K[0] + o * T2 - t, K[1] + o] : [K[0] + o * T2 - t * Math.cos(TH), K[1] + o + t * Math.sin(TH)]), p = ([z, y]) => [X(z), -y];
    const box = (ink, z0, z1, y0, y1) => P.rect(ink, Math.min(X(z0), X(z1)), -y1, z1 - z0, y1 - y0);
    g.save(); g.lineJoin = 'miter'; g.lineCap = 'butt';
    for (const [ink, o, w] of BANDS) P.line(ink, w, [p(at(o, -3.2)), p(at(o, 0)), p(at(o, 1.6))]);
    g.restore();
    // jirones que el viento arranca de la banda, hacia atras
    for (const [t, l, h, ink] of [[0.50, 0.50, 0.050, 'x4'], [0.38, 0.62, 0.065, 'c2'], [0.25, 0.50, 0.060, 'x3'], [0.12, 0.40, 0.050, 'x4']]) { const [z, y] = at(-0.02, t); P.poly(ink, [p([z + 0.03, y]), p([z - 0.05, y + h]), p([z - l, y + h * 0.75])]); }
    for (const [z, y, l, h, ink] of [[1.72, 0.735, 0.86, 0.030, 'c2'], [1.40, 0.765, 0.58, 0.018, 'x4'], [1.74, 0.560, 0.16, 0.030, 'x3'], [1.76, 0.610, 0.20, 0.022, 'x4']]) P.poly(ink, [p([z, y]), p([z - l, y + h]), p([z - l * 0.93, y - h * 0.3])]); // y rachas en la aleta delantera
    // y mordiscos claros que entran por delante
    for (const [t, o, l] of [[-1.75, 0.165, 0.55], [-2.35, 0.03, 0.42], [-1.05, 0.10, 0.30]]) { const [z, y] = at(o, t); P.poly('base', [p([z + l, y + 0.018]), p([z + l * 0.9, y - 0.022]), p([z, y - 0.004])]); }
    // faldon con el nombre
    box('c2', -3, 3, -0.1, 0.312); box('light', -3, 3, 0.300, 0.312); P.name('light', X(0.07), -0.222, 0.098, { sx: 1.75, outline: 'dark', ow: 0.006 });
    dorsal(X(0.02), -0.665, 0.30);
    P.text('dark', 'RITA REVOLTS', X(0.40), -0.838, 0.044, { sx: 1.05 });
    if (s < 0) P.sign('light', 'copiloto', X(-0.02), -0.437, 0.082, { max: 1.05, sx: 1.05, outline: 'dark', ow: 0.006 });
    box('c2', 1.43, 1.85, 0.845, 0.98); box('c2', 0.41, 0.532, 0.916, 1.01); box('c2', 0.24, 0.36, 1.345, 1.46); // carenado de los faros y retrovisor
    // derivas del aleron
    box('x3', -1.96, -1.35, 1.10, 1.7); box('c2', -1.96, -1.35, 1.10, 1.272); P.text('dark', '17', X(-1.65), -1.395, 0.20, { sx: 1.1 });
  });
  P.top((g) => {
    // flechas del viento: capo y techo
    const v = (x0, w, m, ink) => { for (const s of [1, -1]) P.poly(ink, [[x0, 0], [x0 + w, 0], [x0 + w + m, s * m], [x0 + m, s * m]]); };
    for (const [x0, m] of [[-1.44, 0.735], [-0.17, 0.63]]) { v(x0, 0.17, m, 'c2'); v(x0 + 0.21, 0.065, m, 'x4'); v(x0 + 0.315, 0.065, m, 'x3'); }
    P.rect('c2', -1.818, -0.55, 0.338, 1.10); P.rect('x3', -1.495, -0.55, 0.03, 1.10);
    dorsal(-1.15, 0, 0.34, -Math.PI / 2); dorsal(0.86, 0, 0.46, -Math.PI / 2);
    P.sign('dark', 'notas', -0.324, 0, 0.049, { rot: Math.PI / 2, max: 1.05, sx: 1.25 });
    // las bandas del costado cruzan la espalda de la aleta trasera
    for (const [ink, o, w] of BANDS) { const x = -(K[0] + o * T2 - (0.825 - K[1] - o) / Math.tan(TH)), e = (w * 0.5) / Math.sin(TH); for (const s of [1, -1]) P.poly(ink, [[x - e, s * 1.02], [x + e, s * 1.02], [x + e + 0.05, s * 0.735], [x - e + 0.05, s * 0.735]]); }
    for (const s of [1, -1]) { P.rect('c2', -0.55, s > 0 ? 0.79 : -1.0, 0.14, 0.21); }
    // aleron: plano azul con el nombre, plano alto amarillo
    P.rect('c2', 1.37, -0.90, 0.392, 1.80); P.rect('x4', 1.37, -0.90, 0.045, 1.80); P.name('light', 1.590, 0, 0.21, { rot: -Math.PI / 2, sx: 1.42, outline: 'dark', ow: 0.008 }); P.rect('x3', 1.762, -0.90, 0.20, 1.80);
  });
  P.front(() => { P.rect('c2', -1.2, -0.372, 2.4, 0.4); P.rect('x3', -1.2, -0.515, 2.4, 0.03); for (const s of [1, -1]) P.rect('c2', s * 0.89 - 0.09, -1.01, 0.18, 0.11); P.rect('c2', -1.2, -1.7, 2.4, 0.372); });
  P.back(() => {
    P.rect('c2', -1.2, -0.70, 2.4, 0.71); P.rect('x4', -1.2, -0.722, 2.4, 0.024); P.rect('x3', -1.2, -0.422, 2.4, 0.03);
    P.sign('c2', 'copiloto', 0, -0.815, 0.120, { max: 1.0, sx: 1.12 });
    P.rect('x3', -1.2, -1.7, 2.4, 0.312); P.name('dark', 0, -1.458, 0.112, { sx: 2.35 }); // lo que se ve desde la camara de persecucion
  });
  P.plate(0.632, 'TRA·017');
  return { x3: '#d8f000', x4: '#d81420', metal: 0.06, rust: 0.28, chip: 0.4 };
}
