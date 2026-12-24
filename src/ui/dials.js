// Cuadro de mandos (dentadura = cuentavueltas, pez espada = aguja) y chapa: silueta del coche con daños por zonas.
import { COLORS as C } from './logo.js';
const TAU = Math.PI * 2, A0 = Math.PI * 0.75, SWEEP = Math.PI * 1.5, VMAX = 260;
const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };

/** Lienzo a la medida de su caja. Solo mide cuando la caja cambia: leer clientWidth en cada fotograma obliga a rehacer el diseño. */
export function watch(cv) {
  let dirty = true; new ResizeObserver(() => { dirty = true; }).observe(cv);
  return {
    mark() { dirty = true; },
    fit() { if (!dirty) return false; dirty = false; const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r); if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; return true; } return false; },
  };
}

export function createDash(cv) {
  const g = cv.getContext('2d'), box = watch(cv); let face = null, v = 0, rpm = 0, nit = 0, shake = 0, full = true, flash = 0;
  function paintFace(S) {
    face = document.createElement('canvas'); face.width = face.height = S; const f = face.getContext('2d'), k = S / 300; f.scale(k, k); f.translate(150, 150);
    f.fillStyle = C.tinta; f.globalAlpha = 0.93; f.beginPath(); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + 0.1, r = 112 + Math.sin(i * 7.3) * 2.6; f.lineTo(Math.cos(a) * r, Math.sin(a) * r); } f.fill(); f.globalAlpha = 1;
    f.strokeStyle = C.crema; f.fillStyle = C.crema; f.textAlign = 'center'; f.textBaseline = 'middle';
    for (let s = 0; s <= VMAX; s += 10) { const a = A0 + (s / VMAX) * SWEEP, big = s % 40 === 0; f.lineWidth = big ? 4.5 : 1.8; f.globalAlpha = big ? 1 : 0.6; f.beginPath(); f.moveTo(Math.cos(a) * 104, Math.sin(a) * 104); f.lineTo(Math.cos(a) * (big ? 91 : 98), Math.sin(a) * (big ? 91 : 98)); f.stroke(); if (big) { f.font = '19px Marea, Impact'; f.fillText(String(s), Math.cos(a) * 75, Math.sin(a) * 75 + 1); } }
    f.globalAlpha = 1;
  }
  const draw = (st, dt) => {
    if (box.fit() || !face) paintFace(cv.width || 300);
    const S = cv.width, k = S / 300; v += (Math.min(VMAX, st.kmh) - v) * Math.min(1, dt * 14); rpm += (st.rpm - rpm) * Math.min(1, dt * 16); nit += (st.nitro - nit) * Math.min(1, dt * 12); shake += dt * 60;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.drawImage(face, 0, 0); g.setTransform(k, 0, 0, k, S / 2, S / 2);
    // dentadura de tiburón alrededor: se enciende con las vueltas
    const N = 25; for (let i = 0; i < N; i++) {
      const a = A0 + ((i + 0.5) / N) * SWEEP, on = rpm * N > i + 0.3, hot = i >= N - 5, w = (SWEEP / N) * 0.47, r0 = 118, r1 = 118 + 24 + (i % 2) * 5;
      g.fillStyle = on ? (hot ? C.rojo : C.crema) : 'rgba(11,47,54,.72)'; g.strokeStyle = C.tinta; g.lineWidth = 2.4; g.beginPath(); g.moveTo(Math.cos(a - w) * r1, Math.sin(a - w) * r1); g.lineTo(Math.cos(a + w) * r1, Math.sin(a + w) * r1); g.lineTo(Math.cos(a + 0.012) * (r0 - 3), Math.sin(a + 0.012) * (r0 - 3)); g.closePath(); g.stroke(); g.fill();
    }
    // nitro: ola gruesa que cierra el círculo por abajo, de izquierda a derecha. Destella al llenarse
    if (st.nitro > 0.985) { if (!full) flash = 1; full = true; } else if (st.nitro < 0.9) full = false; flash = Math.max(0, flash - dt * 1.6);
    const n0 = 2.36, n1 = 0.78, wavy = (a) => 129 + Math.sin(a * 17 + (st.boost ? shake * 0.35 : 0)) * 1.8;
    const strip = (f, col, h, pad = 0) => { const a0 = n0 + pad, a1 = n0 + (n1 - n0) * f - pad, m = 22; g.fillStyle = col; g.beginPath(); for (let i = 0; i <= m; i++) { const a = a0 + ((a1 - a0) * i) / m, r = wavy(a) - h; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } for (let i = m; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / m, r = wavy(a) + h; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); };
    strip(1, C.tinta, 15, 0.03); if (nit > 0.02) strip(nit, st.boost ? C.sol : C.mar, 10.5); if (flash > 0) { g.globalAlpha = flash; strip(1, C.crema, 10.5 + 5 * flash, 0.03 * flash); g.globalAlpha = 1; }
    g.font = '20px Marea, Impact'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = C.tinta; g.strokeText('Nitro', 0, 131); g.fillStyle = C.crema; g.fillText('Nitro', 0, 131);
    // aguja: un pez espada
    const an = A0 + (v / VMAX) * SWEEP + (rpm > 0.95 ? Math.sin(shake * 1.7) * 0.008 : 0); g.save(); g.rotate(an);
    const fish = [[106, 0], [44, -3], [30, -9], [12, -12], [4, -25], [-2, -12], [-22, -5], [-37, -17], [-31, 0], [-37, 17], [-22, 5], [6, 11], [12, 18], [17, 10], [32, 6], [44, 3]];
    g.fillStyle = C.tinta; g.strokeStyle = C.tinta; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); fish.forEach((p) => g.lineTo(...p)); g.closePath(); g.stroke(); g.fillStyle = C.rojo; g.fill(); g.fillStyle = C.crema; g.beginPath(); g.arc(28, -3, 2.6, 0, TAU); g.fill(); g.restore();
    // cifra y marcha
    g.font = '48px Marea, Impact'; g.lineWidth = 9; g.strokeStyle = C.tinta; g.lineJoin = 'round'; const t = String(Math.round(st.kmh)); g.strokeText(t, -6, 59); g.fillStyle = C.crema; g.fillText(t, -6, 59);
    g.font = '20px Marea, Impact'; g.fillStyle = '#4fc9bf'; g.fillText('km/h', -6, 92);
    g.fillStyle = C.sol; g.beginPath(); g.moveTo(51, 44); g.lineTo(76, 42); g.lineTo(75, 72); g.lineTo(50, 71); g.fill(); g.fillStyle = C.tinta; g.font = '25px Marea, Impact'; g.fillText(st.gear, 63, 58);
  };
  draw.refit = box.mark; return draw;
}

export function createBodywork(cv) {
  const g = cv.getContext('2d'), box = watch(cv); let last = '';
  const tone = (d) => (d < 0.08 ? C.crema : d < 0.5 ? mix(C.crema, C.sol, Math.min(1, d / 0.4)) : mix(C.sol, C.rojo, Math.min(1, (d - 0.5) / 0.35)));
  const draw = (v, t) => {
    const D = v.damage ?? {}, def = v.def ?? {}, hot = Math.max(D.front ?? 0, D.rear ?? 0, D.left ?? 0, D.right ?? 0, D.engine ?? 0) > 0.8, blink = hot ? Math.floor(t * 4) % 2 : 0;
    const det = (v.wheels ?? []).map((w) => (w.detached ? 1 : 0)).join(''), key = [D.front, D.rear, D.left, D.right, D.engine].map((x) => Math.round((x ?? 0) * 40)).join() + det + blink + v.wrecked + def.id;
    if (!box.fit() && key === last) return; last = key;
    const W = cv.width, H = cv.height, L = def.length ?? 4.6, B = def.width ?? 2, k = Math.min((H * 0.94) / L, (W * 0.8) / B); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.translate(W / 2, H / 2); g.scale(k, k);
    const w = B / 2, l = L / 2, wide = L / B < 2.1 ? 0.8 : 0.72; // morro arriba
    const poly = (c, ...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.lineWidth = 0.24; g.strokeStyle = C.tinta; g.lineJoin = 'round'; g.stroke(); if (c) { g.fillStyle = c; g.fill(); } };
    const c = (d) => (v.wrecked ? '#4a2a28' : (d ?? 0) > 0.85 && blink ? C.crema : tone(d ?? 0));
    const wx = (def.track ?? 1.6) / 2, wb = (def.wheelbase ?? L * 0.58) / 2, rr = def.radiusF ?? 0.36;
    [[-wx, -wb], [wx, -wb], [-wx, wb], [wx, wb]].forEach(([x, y], i) => { if (det[i] === '1') { g.strokeStyle = C.rojo; g.lineWidth = 0.1; g.strokeRect(x - 0.17, y - rr, 0.34, rr * 2); } else poly(C.crema, x - 0.2 + Math.sign(x) * 0.1, y - rr, x + 0.2 + Math.sign(x) * 0.1, y - rr, x + 0.2 + Math.sign(x) * 0.1, y + rr, x - 0.2 + Math.sign(x) * 0.1, y + rr); });
    const f = -l * 0.42, b = l * 0.52, iw = w * 0.52, G = 0.05;
    poly(c(D.front), -w * wide, -l, w * wide, -l, w * 0.94, -l * 0.8, w * 0.94, f - G, iw, f - G, iw, -l * 0.74, -iw, -l * 0.74, -iw, f - G, -w * 0.94, f - G, -w * 0.94, -l * 0.8);
    poly(c(D.engine), -iw + G, -l * 0.74 + G, iw - G, -l * 0.74 + G, iw - G, f - G, -iw + G, f - G);
    poly(c(D.left), -w * 0.96, f + G, -iw, f + G, -iw, b - G, -w * 0.96, b - G); poly(c(D.right), iw, f + G, w * 0.96, f + G, w * 0.96, b - G, iw, b - G);
    poly(C.tinta, -iw + G, f + G, iw - G, f + G, iw - G, b - G, -iw + G, b - G); g.fillStyle = C.mar; g.globalAlpha = 0.75; g.fillRect(-iw + 0.14, f + 0.2, iw * 2 - 0.28, 0.34); g.globalAlpha = 1;
    poly(c(D.rear), -w * 0.94, b + G, w * 0.94, b + G, w * 0.9, l * 0.9, w * wide, l, -w * wide, l, -w * 0.9, l * 0.9);
  };
  draw.refit = box.mark; return draw;
}
