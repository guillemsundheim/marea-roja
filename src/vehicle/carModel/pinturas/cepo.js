// Decoracion del coche. P: las ayudas de livery.js (metros sobre el atlas). Devuelve los colores extra y el acabado.
// EL CEPO: amarillo municipal, banda azul marino con filete crema, escudo inventado (cepo y ola) y franjas de peligro.
const TROFEOS = [ // matriculas clavadas en la mampara: x (vista desde atras), y, giro, fondo, tinta, texto. Mismos sitios que PLATES en car_cepo.py
  [-0.62, 1.585, 0.05, 'light', 'dark', 'SAL·0193'], [-0.24, 1.575, -0.07, 'base', 'dark', 'VAN·618'], [0.16, 1.59, 0.03, 'light', 'x3', 'ERA·MIO'], [0.58, 1.572, -0.05, 'x4', 'light', 'TAXI·13'],
  [-0.44, 1.435, -0.04, 'dark', 'light', 'BUS·25'], [-0.04, 1.44, 0.06, 'light', 'dark', 'MAR·007'], [0.38, 1.432, 0.02, 'x3', 'light', 'CHE·44'],
];

// La banda cambia con la pintura elegida: las letras claras llevan filo negro para que se lean tambien sobre crema.
export default function cepo(P) {
  const { g } = P;
  /** Franjas inclinadas de peligro en un rectangulo. k: 1 o -1, sentido de la inclinacion. */
  const peligro = (x, y, w, h, paso, k = 1) => {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); P.rect('base', x, y, w, h);
    for (let i = -Math.ceil(h / paso) - 1; i < w / paso + h / paso + 1; i++) { const a = x + i * paso; P.poly('dark', [[a, y + h], [a + paso / 2, y + h], [a + paso / 2 + k * h, y], [a + k * h, y]]); }
    g.restore();
  };
  /** Escudo del pueblo: cepo sobre una ola. h: alto en metros; kx compensa la anchura del frente. */
  const escudo = (x, y, h, kx = 1) => {
    g.save(); g.translate(x, y); g.scale(h * kx, h);
    const f = (r) => { g.beginPath(); g.moveTo(-0.42 * r, -0.5 * r); g.lineTo(0.42 * r, -0.5 * r); g.lineTo(0.42 * r, 0.02 * r); g.quadraticCurveTo(0.40 * r, 0.36 * r, 0, 0.53 * r); g.quadraticCurveTo(-0.40 * r, 0.36 * r, -0.42 * r, 0.02 * r); g.closePath(); };
    P.poly('light', [[-1, -1], [-1, -1]]); g.fillStyle = '#00f'; f(1); g.fill(); g.save(); f(0.88); g.clip(); P.rect('c2', -1, -1, 2, 2);
    P.rect('x4', -1, 0.10, 2, 1); for (const [ink, dy] of [['light', 0], ['c2', 0.15]]) P.curve(ink, (q) => 0.10 + dy + 0.045 * Math.sin(q * 17 + dy * 20), -0.5, 0.5, [[0.5, 0.15 + dy], [-0.5, 0.15 + dy]], 40); g.restore();
    P.poly('dark', [[0, -0.46], [0.31, 0.09], [-0.31, 0.09]]); P.poly('base', [[0, -0.41], [0.265, 0.065], [-0.265, 0.065]]); P.circle('light', 0, -0.085, 0.125); P.circle('x3', 0, -0.085, 0.095); P.rect('light', -0.02, -0.12, 0.04, 0.07);
    g.restore();
  };

  P.side((g_, X, s) => {
    // banda marina de punta a punta, con filete crema arriba y rojo abajo
    P.rect('c2', -3, -1.315, 6, 0.285); P.rect('light', -3, -1.322, 6, 0.018); P.rect('x3', -3, -1.036, 6, 0.012);
    P.sign('light', 'municipal', X(-0.70), -1.172, 0.205, { sx: 1.2, outline: 'dark', ow: 0.008 }); escudo(X(0.345), -1.178, 0.235, 0.92);
    P.sign('light', 'pague', X(-2.02), -1.205, 0.085, { max: 1, sx: 1.12, outline: 'dark', ow: 0.006 }); P.poly('x3', [[X(-2.255) - 0.045, -1.135], [X(-2.255) + 0.045, -1.135], [X(-2.255), -1.062]]);
    // puerta: escudo, nombre y agente
    escudo(X(1.88), -1.178, 0.235, 0.92); P.name('light', X(1.50), -1.200, 0.115, { max: 1, sx: 1.12, outline: 'dark', ow: 0.006 }); P.text('light', 'AGENTE MULTA', X(1.50), -1.108, 0.040, { sx: 1.35, outline: 'dark', ow: 0.004 });
    if (s > 0) { // cuarenta y dos retirados, a rayas de cinco en cinco, junto a la puerta del agente
      for (let i = 0; i < 9; i++) {
        const x = X(0.94) + ((i % 2) - 0.5) * 0.108, y = -1.80 + Math.floor(i / 2) * 0.088, n = i < 8 ? 4 : 2;
        for (let j = 0; j < n; j++) P.line('dark', 0.0085, [[x + (j - 1.5) * 0.020 + 0.003 * Math.sin(i * 3 + j), y - 0.030], [x + (j - 1.5) * 0.020 - 0.003 * Math.sin(i + j * 2), y + 0.030]]);
        if (n === 4) P.line('dark', 0.0085, [[x - 0.044, y + 0.020], [x + 0.044, y - 0.022]]);
      }
    } else { P.text('dark', 'Nº', X(0.94), -1.80, 0.075); P.text('dark', '200', X(0.94), -1.68, 0.14, { sx: 0.9 }); }
    // pluma: franjas en la punta; mandibulas del ariete
    { const a = X(-1.72), b = X(-2.75); peligro(Math.min(a, b), -2.36, Math.abs(a - b), 0.62, 0.20, s); }
    { const a = X(2.275), b = X(2.9); peligro(Math.min(a, b), -0.86, Math.abs(a - b), 0.86, 0.17, -s); }
    P.rect('dark', Math.min(X(-2.10), X(-2.40)), -0.70, 0.30, 0.10);
  });
  P.top(() => {
    P.rect('c2', -2.50, -1.1, 0.36, 2.2); P.sign('c2', 'municipal', -1.16, 0, 0.235, { rot: -Math.PI / 2, sx: 1.05 });
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const x = 1.62 + i * 0.17; P.poly('dark', [[x, 0], [x + 0.085, 0], [x + 0.085 - 0.10, s * 0.30], [x - 0.10, s * 0.30]]); }
  });
  P.front(() => {
    P.rect('c2', -1.2, -1.315, 2.4, 0.285); P.rect('light', -1.2, -1.325, 2.4, 0.026); P.rect('x3', -1.2, -1.04, 2.4, 0.018);
    escudo(-0.445, -1.172, 0.225, 0.92); P.sign('light', 'municipal', 0.115, -1.168, 0.128, { max: 1, sx: 0.90, outline: 'dark', ow: 0.007 });
    P.rect('c2', -0.70, -2.3, 1.4, 0.42); P.rect('light', -0.575, -2.065, 1.15, 0.012); P.rect('light', -0.575, -1.925, 1.15, 0.012); P.name('light', 0, -1.987, 0.125, { max: 1.2, sx: 1.9, outline: 'dark', ow: 0.007 });
    peligro(-1.2, -0.86, 1.2, 0.86, 0.25, 1); peligro(0, -0.86, 1.2, 0.86, 0.25, -1);
  });
  P.back(() => {
    P.rect('c2', -1.2, -1.315, 2.4, 0.285); P.rect('light', -1.2, -1.325, 2.4, 0.026); P.rect('x3', -1.2, -1.04, 2.4, 0.018);
    P.sign('light', 'retirado', 0, -1.172, 0.175, { max: 1.05, sx: 1.05, outline: 'dark', ow: 0.008 });
    peligro(-1.2, -0.67, 1.2, 0.24, 0.24, 1); peligro(0, -0.67, 1.2, 0.24, 0.24, -1);
    for (const [x, y, r, f, t, txt] of TROFEOS) { g.save(); g.translate(x, -y); g.rotate(-r); P.rect(f, -0.17, -0.06, 0.34, 0.12); P.text(t, txt, 0, 0.004, 0.085, { sx: 0.86 }); g.restore(); }
  });
  P.plate(0.765, 'MUL·200');
  return { x3: '#c2201c', x4: '#3f8fc4', metal: 0.05, rust: 0.62, chip: 0.62 };
}
