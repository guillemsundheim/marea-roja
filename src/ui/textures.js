// Texturas de imprenta gastada, generadas en canvas y expuestas como variables CSS.
import { rng } from '../core/noise.js';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const kept = []; // descodificadas y en memoria: si no, la primera ficha puede salir un momento sin papel
const url = (c) => new Promise((r) => c.toBlob((b) => { const im = new Image(), u = URL.createObjectURL(b), ok = () => r(`url(${u})`); im.src = u; kept.push(im); im.decode().then(ok, ok); }));

/** Máscara de tinta: opaca con calvas, pliegues y arañazos. */
function wornMask(seed, amount) {
  const W = 900, H = 600, [c, g] = canvas(W, H), r = rng(seed); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2600 * amount; i++) { const s = 0.4 + r() ** 5 * 4.2; g.globalAlpha = 0.35 + r() * 0.65; g.beginPath(); const x = r() * W, y = r() * H; for (let k = 0; k < 5; k++) g.lineTo(x + Math.cos(k * 1.26 + r()) * s, y + Math.sin(k * 1.26 + r()) * s); g.fill(); }
  g.lineCap = 'round';
  for (let i = 0; i < 46 * amount; i++) { g.globalAlpha = 0.25 + r() * 0.5; g.lineWidth = 0.4 + r() * 1.3; const x = r() * W, y = r() * H, a = r() * 6.28, l = 20 + r() * 150; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  // dos pliegues de cartel doblado, con la tinta saltada
  for (const [x0, y0, x1, y1] of [[W * 0.5, 0, W * 0.503, H], [0, H * 0.5, W, H * 0.497]]) for (let i = 0; i < 520 * amount; i++) { const t = r(), s = r() ** 2 * 3.4; g.globalAlpha = 0.6; g.fillRect(x0 + (x1 - x0) * t + (r() - 0.5) * 4, y0 + (y1 - y0) * t + (r() - 0.5) * 4, s, s); }
  return c;
}
/** Grano de papel tostado por el sol (multiplicar encima del color). */
function paper() {
  const S = 512, [c, g] = canvas(S, S), im = g.createImageData(S, S), r = rng(5);
  for (let i = 0; i < S * S; i++) { const v = 118 + (r() + r() + r() - 1.5) * 34; im.data[i * 4] = v + 20; im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = v - 26; im.data[i * 4 + 3] = 22 + r() * 26; }
  g.putImageData(im, 0, 0);
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(110,72,34,${0.05 + r() * 0.13})`; g.lineWidth = 0.6 + r(); g.beginPath(); const x = r() * S, y = r() * S; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 30, x + (r() - 0.5) * 50, y + (r() - 0.5) * 50); g.stroke(); }
  return c;
}
export async function installTextures(root) {
  const [a, b, p] = await Promise.all([url(wornMask(11, 1)), url(wornMask(29, 2.2)), url(paper())]);
  root.style.setProperty('--desgaste', a); root.style.setProperty('--desgaste2', b); root.style.setProperty('--papel', p);
}
