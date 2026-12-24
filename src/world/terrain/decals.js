// Marcas viales con forma (flechas y rotulos): atlas de 4 columnas dibujado en canvas.
import * as THREE from 'three';

/** [s, lat, columna, escala] sobre la calzada. Columnas: 0 recta, 1 izquierda, 2 derecha, 3 rotulo. */
export const DECALS = [
  [62, -4, 0, 0.62], [62, 4, 0, 0.62], [48, 0, 3, 2.3], [330, -4, 0, 0.62], [330, 4, 0, 0.62], [640, 3.6, 1, 0.6], [640, -3.6, 1, 0.6], [1100, 0, 1, 0.55], [1700, 3.2, 0, 0.55], [1700, -3.2, 0, 0.55],
  [1835, 3, 0, 0.5], [2215, -3, 1, 0.5], [2215, 3, 1, 0.5], [2518, 3.3, 1, 0.55], [2518, -3.3, 1, 0.55],
];

export function decalTexture() {
  const W = 256, H = 640, c = document.createElement('canvas'); c.width = W * 4; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, H); g.fillStyle = g.strokeStyle = '#fff';
  const arrow = (i, turn) => {
    g.save(); g.translate(i * W + W / 2, 0);
    if (!turn) { g.fillRect(-15, 250, 30, 350); g.beginPath(); g.moveTo(0, 40); g.lineTo(62, 270); g.lineTo(-62, 270); g.fill(); }
    else { g.scale(turn, 1); g.fillRect(-15 - 20, 330, 30, 280); g.beginPath(); g.moveTo(-35, 345); g.lineTo(-35, 300); g.quadraticCurveTo(-35, 190, 20, 190); g.lineTo(20, 90); g.lineTo(108, 225); g.lineTo(20, 360); g.lineTo(20, 262); g.quadraticCurveTo(-5, 262, -5, 345); g.fill(); }
    g.restore();
  };
  arrow(0, 0); arrow(1, -1); arrow(2, 1);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [t, y] of [['MAREA', 175], ['ROJA', 455]]) { g.save(); g.translate(3 * W + W / 2, y); g.font = '900 100px Impact, "Arial Black", sans-serif'; g.letterSpacing = '13px'; const w = g.measureText(t).width; g.scale(248 / w, 2.35); g.fillText(t, 0, 0); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t;
}
