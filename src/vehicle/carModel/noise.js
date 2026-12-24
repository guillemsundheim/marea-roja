// Texturas procedurales compartidas por todos los coches: ruido teselable y neumatico.
import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { MOVIL } from '../../core/device.js';

/** RGBA teselable: R manchas suaves (fbm), G grano fino, B aranazos finos, A salpicaduras/celulas. */
export function makeNoise(size = 512) {
  const r = rng(91), out = new Uint8Array(size * size * 4);
  const layer = (cells) => { const g = new Float32Array(cells * cells).map(r); return (x, y) => {
    const fx = (x / size) * cells, fy = (y / size) * cells, ix = Math.floor(fx), iy = Math.floor(fy); let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = g[(iy % cells) * cells + (ix % cells)], b = g[(iy % cells) * cells + ((ix + 1) % cells)], c = g[((iy + 1) % cells) * cells + (ix % cells)], d = g[((iy + 1) % cells) * cells + ((ix + 1) % cells)];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; };
  const L = [4, 8, 16, 32, 64, 128].map(layer), H = [64, 128, 256].map(layer);
  // aranazos: canvas envuelto
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 260; i++) {
    const x = r() * size, y = r() * size, a = (r() < 0.7 ? 0 : 1.5) + (r() - 0.5) * 0.7, l = 12 + r() ** 3 * 190, k = (r() - 0.5) * 24;
    g.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.75})`; g.lineWidth = 0.4 + r() ** 4 * 1.8;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5 - Math.sin(a) * k, y + oy + Math.sin(a) * l * 0.5 + Math.cos(a) * k, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); }
  }
  const S = g.getImageData(0, 0, size, size).data;
  // salpicaduras: gotas alargadas
  g.fillRect(0, 0, size, size); g.fillStyle = '#fff';
  for (let i = 0; i < 900; i++) { const x = r() * size, y = r() * size, q = 0.6 + r() ** 5 * 9; g.globalAlpha = 0.4 + r() * 0.6; for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) { g.beginPath(); g.ellipse(x + ox, y + oy, q * (1 + r() * 0.6), q, 0, 0, 7); g.fill(); } }
  const D = g.getImageData(0, 0, size, size).data;
  for (let y = 0, o = 0; y < size; y++) for (let x = 0; x < size; x++, o += 4) {
    let s = 0, a = 0.5, n = 0; for (const f of L) { s += a * f(x, y); n += a; a *= 0.58; }
    let h = 0; for (const f of H) h += f(x, y) / 3;
    out[o] = Math.min(255, Math.max(0, ((s / n - 0.5) * 2.1 + 0.5) * 255)); out[o + 1] = Math.min(255, Math.max(0, ((h - 0.5) * 1.8 + 0.5) * 255)); out[o + 2] = S[o]; out[o + 3] = D[o];
  }
  const t = new THREE.DataTexture(out, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Neumatico: banda con dibujo y flancos con rotulo en relieve. uv.y: 0-.3 flanco exterior, .3-.7 banda, .7-1 flanco interior. */
export function makeTire(kind = 'road') {
  const W = 2048, H = 512, k = MOVIL ? 0.5 : 1, w1 = W * k, h1 = H * k, cv = document.createElement('canvas'); cv.width = w1; cv.height = h1; const g = cv.getContext('2d', { willReadFrequently: true }); if (MOVIL) g.scale(k, k);
  // canvas de altura (rojo) y de tinta blanca (verde)
  const Y = (v) => v * H; g.fillStyle = 'rgb(120,0,0)'; g.fillRect(0, 0, W, H);
  // banda
  g.fillStyle = 'rgb(210,0,0)'; g.fillRect(0, Y(0.3), W, Y(0.4)); g.fillStyle = 'rgb(20,0,0)';
  if (kind === 'road') {
    for (const v of [0.385, 0.462, 0.538, 0.615]) g.fillRect(0, Y(v) - 5, W, 10);
    const n = 64; g.strokeStyle = 'rgb(20,0,0)'; g.lineWidth = 6;
    for (let i = 0; i < n; i++) { const x = (i / n) * W, d = W / n; for (const [a, b, k] of [[0.3, 0.385, 0.9], [0.385, 0.462, -0.7], [0.462, 0.538, 0.35], [0.538, 0.615, 0.7], [0.615, 0.7, -0.9]]) for (const o of [0, W, -W]) { g.beginPath(); g.moveTo(x + o + (k > 0 ? 0 : d / 2), Y(a)); g.lineTo(x + o + d * k + (k > 0 ? 0 : d / 2), Y(b)); g.stroke(); } }
  }
  // hombros y flancos: nervios, cordones y letras
  g.fillStyle = 'rgb(165,0,0)'; for (const v of [0.02, 0.255, 0.735, 0.97]) g.fillRect(0, Y(v), W, 5);
  g.fillStyle = 'rgb(150,0,0)'; for (let i = 0; i < 128; i++) { g.fillRect((i / 128) * W, Y(0.268), W / 256, Y(0.03)); g.fillRect((i / 128) * W, Y(0.702), W / 256, Y(0.03)); }
  g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '900 74px Impact, "Arial Black", sans-serif';
  const words = ['SALITRE', 'GT-13', 'SALITRE', 'RADIAL'];
  words.forEach((w, i) => { g.save(); g.translate((i + 0.5) * W / 4, Y(0.142)); g.scale(-1, -1); g.scale(1.25, 1); g.fillStyle = w === 'SALITRE' ? 'rgb(235,255,0)' : 'rgb(215,0,0)'; g.fillText(w, 0, 0); g.restore(); });
  const src = g.getImageData(0, 0, w1, h1).data, nrm = new Uint8Array(w1 * h1 * 4), col = new Uint8Array(w1 * h1 * 4), h = (x, y) => src[(((y + h1) % h1) * w1 + ((x + w1) % w1)) * 4];
  for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) {
    const o = (y * w1 + x) * 4; let nx = (h(x - 1, y) - h(x + 1, y)) / 90, ny = (h(x, y - 1) - h(x, y + 1)) / 90; const l = Math.hypot(nx, ny, 1);
    nrm[o] = (nx / l * 0.5 + 0.5) * 255; nrm[o + 1] = (ny / l * 0.5 + 0.5) * 255; nrm[o + 2] = (1 / l * 0.5 + 0.5) * 255; nrm[o + 3] = 255;
    const w = src[o + 1] / 255, gr = src[o] < 60 ? 0.35 : 1; col[o] = lerp(9 * gr, 170, w); col[o + 1] = lerp(9 * gr, 165, w); col[o + 2] = lerp(9.5 * gr, 150, w); col[o + 3] = 255;
  }
  const mk = (d) => { const t = new THREE.DataTexture(d, w1, h1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return { map: mk(col), normalMap: mk(nrm) };
}
const lerp = (a, b, t) => a + (b - a) * t;
