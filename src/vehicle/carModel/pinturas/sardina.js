// Bicolor de los 60 (cabina y zocalo crema), etiqueta de lata vieja en las puertas y el cartel de la baca.
export default function sardina(P) {
  const { g } = P, band = 0.405;
  /** Sardina dibujada, cabeza hacia +x*s. l: largo. */
  const fish = (x, y, l, s) => {
    const h = l * 0.17, q = (u, v) => [x + s * u * l, y + v * h];
    const body = (ink, k) => { g.fillStyle = ink; g.beginPath(); g.moveTo(...q(0.5 * k, 0.05)); g.bezierCurveTo(...q(0.32, -0.72 * k), ...q(-0.10, -0.62 * k), ...q(-0.36, -0.10 * k)); g.lineTo(...q(-0.36, 0.12 * k)); g.bezierCurveTo(...q(-0.10, 0.66 * k), ...q(0.30, 0.70 * k), ...q(0.5 * k, 0.05)); g.fill(); };
    P.poly('x5', [q(-0.33, 0), q(-0.52, -0.55), q(-0.45, 0), q(-0.52, 0.55)]); P.poly('x5', [q(0.10, -0.45), q(-0.06, -0.86), q(-0.08, -0.40)]); P.poly('x5', [q(0.02, 0.45), q(-0.08, 0.80), q(-0.12, 0.40)]);
    body('#0ff', 1); g.save(); g.beginPath(); g.rect(x - l, y - h * 0.08, 2 * l, h); g.clip(); body('#00f', 0.90); g.restore();
    P.circle('light', ...q(0.40, -0.10), h * 0.13); P.circle('dark', ...q(0.40, -0.10), h * 0.07); g.strokeStyle = '#0ff'; g.lineWidth = h * 0.07; g.beginPath(); g.arc(...q(0.24, 0.02), h * 0.42, s > 0 ? -1 : Math.PI - 1, s > 0 ? 1 : Math.PI + 1); g.stroke();
    for (let i = 0; i < 5; i++) P.circle('x5', ...q(0.10 - i * 0.085, 0.14), h * 0.055);
  };
  P.side((_, X, s) => {
    P.rect('c2', X(-0.12) - 0.87, -2, 1.74, 2 - 0.802);                                                   // cabina
    P.rect('c2', -3, -band, 6, 1); P.rect('x3', -3, -band - 0.030, 6, 0.012);                                 // zocalo y filete
    // etiqueta de lata
    const c = X(0.065), y = -0.590; P.rect('x4', c - 0.405, y - 0.150, 0.81, 0.300, 0.060); P.rect('x3', c - 0.392, y - 0.137, 0.784, 0.274, 0.050); P.rect('x4', c - 0.378, y - 0.123, 0.756, 0.246, 0.040); P.rect('light', c - 0.373, y - 0.118, 0.746, 0.236, 0.036);
    P.circle('x4', c - 0.275, y, 0.112); P.circle('x3', c - 0.275, y, 0.102); P.ring('light', c - 0.275, y, 0.088, 0.005); P.text('light', '62', c - 0.275, y + 0.004, 0.125, { sx: 0.95 });
    P.name('x3', c + 0.100, y - 0.066, 0.090, { max: 1, sx: 1.02 }); P.sign('x5', 'aceite', c + 0.100, y - 0.001, 0.034, { max: 1, sx: 1.25 }); fish(c + 0.100, y + 0.071, 0.40, 1);
  });
  P.top(() => {
    P.poly('c2', [[-0.725, 0], [-0.545, 0.50], [0.69, 0.51], [0.945, 0], [0.69, -0.51], [-0.545, -0.50]]);       // cabina en planta
    P.text('c2', '62', 1.325, 0, 0.165, { rot: -Math.PI / 2, sx: 1.2 });
  });
  P.front(() => { P.rect('c2', -0.56, -2, 1.12, 2 - 0.850); P.rect('c2', -1.1, -band, 2.2, 1); P.rect('x3', -1.1, -band - 0.030, 2.2, 0.012); });
  P.back(() => {
    P.rect('c2', -0.56, -2, 1.12, 2 - 0.850); P.rect('c2', -1.1, -band, 2.2, 1); P.rect('x3', -1.1, -band - 0.030, 2.2, 0.012);
    P.rect('x3', -0.46, -1.54, 0.92, 0.185); P.rect('light', -0.432, -1.494, 0.864, 0.108, 0.02); P.sign('x3', 'falta', 0, -1.437, 0.092, { max: 1.15, sx: 1.35 });
  });
  P.plate(0.345, 'LLA·062');
  return { x3: '#b01c22', x4: '#d8a02c', x5: '#123a5c', metal: 0.2, rust: 0.42, chip: 0.6 };
}
