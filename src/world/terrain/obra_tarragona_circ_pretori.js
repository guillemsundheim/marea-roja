// Torre del Pretori: prisma de sillares de 24 m con el ala de las almenas, abajo oscuro y picado y arriba palido y liso, ventanas de medio punto y goticas,
// pilastras toscanas en el ala, ascensor de vidrio y senyera. Ejes: a, a lo largo del solar (hacia la horquilla); b, hacia el circo.
import * as THREE from 'three';
import { MOVIL } from '../../core/device.js';
import { L } from './textures.js';
import { xoc } from './obra_nuria_comu.js';
import { CAR, CIC, FOR, arcada, cami, capsa, h1, mata, megalits, muralla, pla, punt } from './obra_roma.js';
import { O, T, V, clamp, fbm, lerp, smoothstep, vareta } from './obra_tarragona_comu.js';
import { mira } from './obra_tarragona_circ_comu.js';

const S = O.PRETORI, Y0 = S.y, Y1 = Y0 + 24, YM = Y0 + 11.4; // YM: donde cambia el paramento
const XZ = (a, b) => [S.x + S.ux * a - S.uz * b, S.z + S.uz * a + S.ux * b], PV = (a, b, y) => { const [x, z] = XZ(a, b); return V(x, y, z); };
const COS = { a0: -10, a1: 13, b0: 1.8, b1: 12 }, ALA = { a0: -10, a1: 1.4, b0: -12, b1: 1.9 };
const NEG = { layer: L.concrete, tint: [0.026, 0.024, 0.024] }, VIDRE = { layer: L.galva, tint: [0.16, 0.24, 0.27] }, FERRO = { layer: L.concrete, tint: [0.10, 0.10, 0.10] }, PAL = [1.10, 1.07, 0.99], FOSC = [0.64, 0.60, 0.55], MOTL = [0.70, 0.65, 0.58], LLIS = { layer: CAR.layer, k: 0.95 }; // LLIS: arriba, hiladas mas finas. MOTL: pilastras e impostas
/** Contorno de un cuerpo con la cara vista hacia fuera; u de cada esquina. */
const volta = ({ a0, a1, b0, b1 }) => cami([[a1, b1], [a1, b0], [a0, b0], [a0, b1], [a1, b1]].map(([a, b]) => XZ(a, b)));

/** Suciedad de siglos: costra negra a corros, mas cuanto mas abajo, y chorreos bajo la imposta y la cornisa; el remate queda claro. */
const brut = (id) => (u, y) => { const baix = smoothstep(YM + 7, Y0 + 2, y), c = smoothstep(-0.05, 0.42, fbm(u / 5.2 + id, y / 6.5, 3, 381) + 0.46 * baix - 0.05), dY = y > YM ? Y1 - 0.5 - y : YM - 0.3 - y, r = smoothstep(-0.10, 0.35, fbm(u / 1.3 + id * 3, y / 26, 2, 382)) * Math.exp(-Math.max(0, dY) / (y > YM ? 4.2 : 3.4)), k = (1 - 0.60 * c) * (1 - 0.60 * r); return [k * (1 + 0.04 * c), k, k * (1 - 0.06 * c)]; };

function cos(M, c, y1, id) {
  const C = volta(c), peu = (u) => { const q = C.at(u); return T.heightAt(q.x + q.nx * 0.5, q.z + q.nz * 0.5); }, op = { gruix: 0, dos: false, caps: false, menjat: 0, pas: MOVIL ? 5 : 1.8, taca: brut(id) };
  muralla(M, C, { ...op, alt: () => YM, peu, id, relleu: MOVIL ? 0.2 : 0.8, pedac: 0.75, to: FOSC }); muralla(M, C, { ...op, alt: () => y1, peu: () => YM + 0.1, id: id + 1, relleu: 0, to: PAL, mat: LLIS });
  megalits(M, C, { peu, alt: 1.5, off: 0, id: id + 2, bomb: 0.24, nu: MOVIL ? 2 : 3, nv: MOVIL ? 2 : 3, to: [0.84, 0.76, 0.65] }); capsa(M, C, 0.001, C.L - 0.001, y1 - 0.42, y1 - 0.14, -0.3, 0.12, CAR, { f: 1.1, to: PAL });
  mira(M, [PV(c.a0, c.b0, y1 - 0.3), PV(c.a1, c.b0, y1 - 0.3), PV(c.a1, c.b1, y1 - 0.3), PV(c.a0, c.b1, y1 - 0.3)], V(0, 1, 0), FOR, 0.9); return C;
}
/** Ventana de n lancetas: hueco oscuro, marco de moldura, columnillas y arquitos. gotic: apuntados. */
function finestra(M, C, u, y, n, { w = 0.62, h = 1.7, to = PAL, gotic = true } = {}) {
  const W = n * w + (n - 1) * 0.12, u0 = u - W / 2, k = gotic ? 1.35 : 1, q = (a, b, c, d, o) => [punt(C, a, o, c), punt(C, b, o, c), punt(C, b, o, d), punt(C, a, o, d)], p = C.at(u), cap = V(p.fx, 0, p.fz), alt = h + (w / 2) * k + 0.28;
  capsa(M, C, u0 - 0.24, u0 + W + 0.24, y - 0.22, y, 0, 0.20, CAR, { to, f: 1.1 }); capsa(M, C, u0 - 0.24, u0, y, y + alt, 0, 0.12, CAR, { to, f: 1.05 }); capsa(M, C, u0 + W, u0 + W + 0.24, y, y + alt, 0, 0.12, CAR, { to, f: 1.05 }); capsa(M, C, u0 - 0.34, u0 + W + 0.34, y + alt, y + alt + 0.2, 0, 0.22, CAR, { to, f: 1.12 });
  mira(M, q(u0, u0 + W, y, y + alt, 0.012), cap, NEG); for (let i = 1; i < n; i++) { const x = u0 + i * (w + 0.12) - 0.06; vareta(M, T.project(p.x, p.z, {}).s, punt(C, x, 0.06, y), punt(C, x, 0.06, y + h), 0.11, 0.11, { layer: CAR.layer, tint: [1.3, 1.26, 1.16] }); }
  for (let i = 0; i < n; i++) { const c = u0 + i * (w + 0.12) + w / 2, r = w / 2, m = MOVIL ? 4 : 6; for (let j = 0; j < m; j++) { const X = (t) => { const e = lerp(-1, 1, t); return [c + e * (r + 0.061), y + h + (gotic ? r * k * (1 - Math.abs(e)) ** 0.62 : r * Math.sqrt(Math.max(0, 1 - e * e)))]; }, [a0, h0] = X(j / m), [a1, h1_] = X((j + 1) / m); mira(M, [punt(C, a0, 0.07, h0), punt(C, a1, 0.07, h1_), punt(C, a1, 0.07, y + alt), punt(C, a0, 0.07, y + alt)], cap, CAR, 1.08, to); } }
}
const sagetera = (M, C, u, y, h = 1.3) => { capsa(M, C, u - 0.26, u + 0.26, y - 0.18, y + h + 0.18, 0, 0.03, CAR, { f: 1.14 }); capsa(M, C, u - 0.08, u + 0.08, y, y + h, 0, 0.045, NEG); };
/** Pilastra toscana: basa, fuste, collarino y capitel. */
function pilastra(M, C, u, y0, y1, p = 0.6) { for (const [a, b, e, o, f] of [[y0, y0 + 0.7, 0.14, 0.40, 0.95], [y0 + 0.7, y1 - 0.62, 0, 0.26, 1.04], [y1 - 0.62, y1 - 0.48, 0.05, 0.32, 1.0], [y1 - 0.36, y1, 0.15, 0.44, 1.1]]) capsa(M, C, u - p - e, u + p + e, a, b, -0.02, o, CAR, { f, to: MOTL }); capsa(M, C, u - p, u + p, y1 - 0.48, y1 - 0.36, -0.02, 0.26, CAR, { to: MOTL }); }

export function build(M) {
  const A = cos(M, COS, Y1, 61), B = cos(M, ALA, Y1 - 0.9, 71), dA = COS.a1 - COS.a0, dB = COS.b1 - COS.b0; // en A: 0..dB, cara de la horquilla; las ultimas dA, cara del circo
  { // cara larga, hacia el circo
    const u = (a) => 2 * dB + dA + a - COS.a0; finestra(M, A, u(6.4), Y0 + 16.4, 3); finestra(M, A, u(-1.6), Y0 + 16.4, 3); finestra(M, A, u(-6.2), Y0 + 8.6, 2, { to: FOSC, gotic: false }); sagetera(M, A, u(9.6), Y0 + 9.6); sagetera(M, A, u(2.2), Y0 + 9.2); sagetera(M, A, u(2.4), Y0 + 19.6, 1);
    const p = u(-7.2); arcada(M, A, p, Y0 + 1.9, 0.85, { off: 0, dv: 0.55, n: 9, surt: 0.10, fons: 0.05, clau: 0.12 }); { const q = A.at(p); mira(M, [punt(A, p - 0.86, 0.02, Y0 - 0.3), punt(A, p + 0.86, 0.02, Y0 - 0.3), punt(A, p + 0.86, 0.02, Y0 + 1.95), punt(A, p - 0.86, 0.02, Y0 + 1.95)], V(q.fx, 0, q.fz), NEG); for (let i = 0; i < 6; i++) { const t0 = (Math.PI * i) / 6, t1 = (Math.PI * (i + 1)) / 6, X = (t) => punt(A, p - 0.86 * Math.cos(t), 0.02, Y0 + 1.95 + 0.86 * Math.sin(t)); mira(M, [X(t0), X(t1), punt(A, p, 0.02, Y0 + 1.95), punt(A, p, 0.02, Y0 + 1.95)], V(q.fx, 0, q.fz), NEG); } }
  }
  { // cara corta, hacia la horquilla: casi ciega, con dos pilastras romanas bajo la imposta
    finestra(M, A, dB * 0.52, Y0 + 17.0, 2); sagetera(M, A, dB * 0.30, Y0 + 13.4); sagetera(M, A, dB * 0.74, Y0 + 12.9, 1); for (const k of [0.16, 0.84]) pilastra(M, A, dB * k, Y0 + 0.6, YM - 0.35, 0.62); capsa(M, A, 0.05, dB - 0.05, YM - 0.35, YM + 0.12, -0.02, 0.46, CAR, { f: 1.08, to: MOTL }); capsa(M, A, 0.05, dB - 0.05, YM + 0.12, YM + 0.34, -0.02, 0.62, CAR, { f: 1.14, to: MOTL });
  }
  { // ala: pilastras, imposta, un balcon ciego y las almenas
    const l = ALA.b1 - ALA.b0, w = ALA.a1 - ALA.a0; for (const k of [0.10, 0.38, 0.66]) pilastra(M, B, l * k + 0.4, Y0 + 0.4, YM - 0.35, 0.6); capsa(M, B, 0.05, l - 0.1, YM - 0.35, YM + 0.12, -0.02, 0.46, CAR, { f: 1.08, to: MOTL }); capsa(M, B, 0.05, l - 0.1, YM + 0.12, YM + 0.34, -0.02, 0.62, CAR, { f: 1.14, to: MOTL }); finestra(M, B, l * 0.28, Y0 + 15.6, 2); finestra(M, B, l * 0.62, Y0 + 15.6, 2);
    const uN = l, uF = l + w; for (let i = 0; i < 3; i++) pilastra(M, B, uN + w * (0.12 + 0.38 * i), Y0 + 0.4, YM - 0.35, 0.6); capsa(M, B, uN + 0.05, uF - 0.05, YM - 0.35, YM + 0.3, -0.02, 0.5, CAR, { f: 1.1, to: MOTL });
    const alm = (u0, u1, n) => { for (let i = 0; i < n; i++) { const p = lerp(u0, u1, (i + 0.5) / n), h = Y1 - 0.9 + 1.5; capsa(M, B, p - 0.75, p + 0.75, Y1 - 0.95, h, -0.7, 0.05, CAR, { to: PAL, baix: false }); const c = B.at(p); mira(M, [punt(B, p - 0.75, -0.7, Y1 - 0.95), punt(B, p + 0.75, -0.7, Y1 - 0.95), punt(B, p + 0.75, -0.7, h), punt(B, p - 0.75, -0.7, h)], V(-c.fx, 0, -c.fz), CAR, 0.9, PAL); } }; alm(0.6, l - 0.1, 4); alm(uN + 0.1, uF - 0.1, 4);
  }
  { // azotea: ascensor de vidrio, pretil bajo y mastil
    const p = PV(-5.6, 7.4, Y1 - 0.3), s = T.project(p.x, p.z, {}).s, c = (a, b, y) => PV(-5.6 + a, 7.4 + b, Y1 - 0.3 + y), cx = [0, 2.9].flatMap((y) => [[-1.6, -1.5], [1.6, -1.5], [1.6, 1.5], [-1.6, 1.5]].map(([a, b]) => c(a, b, y))); M.hexa(s, cx, VIDRE); for (const [a, b] of [[-1.6, -1.5], [1.6, -1.5], [1.6, 1.5], [-1.6, 1.5]]) vareta(M, s, c(a, b, 0), c(a, b, 3.0), 0.12, 0.12, FERRO); M.hexa(s, [2.9, 3.06].flatMap((y) => [[-1.8, -1.7], [1.8, -1.7], [1.8, 1.7], [-1.8, 1.7]].map(([a, b]) => c(a, b, y))), FERRO);
    vareta(M, s, PV(...PAL_AB, Y1 - 0.4), PV(...PAL_AB, Y1 + PAL_H), 0.16, 0.16, { layer: L.galva, tint: [1.2, 1.2, 1.2] });
  }
  { // muro de mamposteria al pie, que aguanta el solar por el lado del circo y dobla hacia la horquilla
    const pts = [[-13, 15.2], [6, 15.4], [15.6, 13.4], [16.8, 5]].map(([a, b]) => XZ(a, b)), C = cami(pts.slice().reverse()), peu = (u) => { const q = C.at(u); return Math.min(Y0 - 0.2, T.heightAt(q.x + q.nx * 1.2, q.z + q.nz * 1.2)); }; muralla(M, C, { alt: (u) => Y0 + 0.75 + 0.35 * fbm(u / 4, 2, 2, 371), peu, gruix: 0.8, id: 77, menjat: 0.5, relleu: 0, pedac: 0, mat: { ...CIC, tint: [1.34, 1.14, 0.88] } });
    xoc(pts.map(([x, z]) => [x, Y0 - 1, z]), 1, 1.6, 2); if (!MOVIL) for (let i = 0; i < 9; i++) { const u = 1 + (C.L - 2) * h1(i * 4.7), q = C.at(u); mata(M, punt(C, u, 0.42, Y0 + 0.5 + 0.3 * h1(i)), V(q.fx, 0, q.fz), 0.5 + 0.6 * h1(i * 3), { id: i + 90, cau: 1.3, to: i % 3 ? [0.40, 0.62, 0.27] : [1.7, 0.62, 0.18] }); } // lantana naranja
  }
  const eix = (a0, a1, b) => [XZ(a0, b), XZ(a1, b)].map(([x, z]) => [x, Y0, z]); xoc(eix(COS.a0, COS.a1, (COS.b0 + COS.b1) / 2), dB + 0.3, 2.4, 9); xoc([XZ((ALA.a0 + ALA.a1) / 2, ALA.b0), XZ((ALA.a0 + ALA.a1) / 2, ALA.b1)].map(([x, z]) => [x, Y0, z]), ALA.a1 - ALA.a0 + 0.3, 2.4, 9);
}

// ---------------------------------------------------------------- senyera
const PAL_AB = [9.5, 6.9], PAL_H = 9.5, FW = 5.4, FH = 3.6, uT = { value: 0 };
/** Senyera de nueve franjas; ondea en el vertice y se la lleva el viento de mar hacia tierra. */
export function malles(mats, mesh) {
  const nx = MOVIL ? 8 : 16, pos = [], nor = [], col = [], idx = [], o = PV(...PAL_AB, Y1 + PAL_H - 0.25), D = V(0.86, 0, -0.51), GR = [0.86, 0.58, 0.012], VE = [0.60, 0.010, 0.014];
  for (let f = 0; f < 9; f++) for (let i = 0; i <= nx; i++) for (const e of [0, 1]) { const x = (i / nx) * FW; pos.push(o.x + D.x * x, o.y - ((f + e) / 9) * FH, o.z + D.z * x); nor.push(-D.z, 0.35, D.x); col.push(...(f % 2 ? VE : GR)); if (i < nx && !e) { const k = pos.length / 3 - 1; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius += 1;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }); m.name = 'terrain.senyera'; m.onBeforeCompile = (s) => { s.uniforms.uSenT = uT; s.vertexShader = 'uniform float uSenT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n { vec2 d = vec2(${D.x.toFixed(2)}, ${D.z.toFixed(2)}); float x = dot(position.xz - vec2(${o.x.toFixed(3)}, ${o.z.toFixed(3)}), d), k = x / ${FW.toFixed(1)}, a = x * 1.9 - uSenT * 5.2 + position.y * 0.5; transformed.xz += vec2(-d.y, d.x) * sin(a) * 0.42 * k; transformed.y += 0.16 * k * sin(a * 0.6 + 1.0) - 0.55 * k * k; }`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n { vec2 d = vec2(${D.x.toFixed(2)}, ${D.z.toFixed(2)}); float x = dot(position.xz - vec2(${o.x.toFixed(3)}, ${o.z.toFixed(3)}), d), k = x / ${FW.toFixed(1)}, a = x * 1.9 - uSenT * 5.2 + position.y * 0.5; objectNormal = normalize(vec3(-d.y, 0.25, d.x) - vec3(d.x, 0.0, d.y) * cos(a) * 0.80 * k); }`); }; m.customProgramCacheKey = () => 'senyera';
  mats.senyera = m; mesh(g, m, false).name = 'senyera';
}
export function update(dt) { uT.value = (uT.value + dt) % 1200; }
