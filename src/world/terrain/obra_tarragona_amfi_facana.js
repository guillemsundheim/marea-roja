// Fachada al mar y a los lados: dos ordenes de arcos sobre pilares, macizos de hormigon a la vista, bovedas hundidas y remate roto.
import { xoc } from './obra_nuria_comu.js';
import { CIC, arcada, cami, muralla } from './obra_roma.js';
import { CAR, L, MITATS, MOVIL, P, PE, PI, Rt, V, bloc, cimT, clamp, fbm, h1, lerp, llarg, negre, per, q4, smoothstep, terra, tria } from './obra_tarragona_amfi_comu.js';

const G = 1.7, OF = 0.95, PASA = 5.0;
export function facana() {
  tria('facana');
  // de levante del monte al boquete, y del boquete a poniente; se recorren con t decreciente para que la cara vista mire afuera
  const R = 13, trams = [[MITATS[1][1](R + 1), -0.40], [2.84, MITATS[0][0](R + 1)], [PI + 0.36, 2.84]]; // el ultimo: el muro de mamposteria de la puerta de poniente
  trams.forEach(([ta, tb], im) => {
    const porta = im === 2;
    const n = Math.round(llarg(tb, ta, R) / (MOVIL ? 4 : 2.5)), suau = (t) => { let s = 0; for (let k = -2; k <= 2; k++) s += Rt(t + k * 0.05); return s / 5; }, pts = Array.from({ length: n + 1 }, (_, i) => { const t = lerp(ta, tb, i / n), p = PE(t, suau(t) + OF, 0); return [p.x, p.z]; }), T = (u) => lerp(ta, tb, clamp(u / C.L, 0, 1)), C = cami(pts);
    const peuDe = (u) => { const q = C.at(clamp(u, 0, C.L - 1e-3)); return terra(q.x + q.nx * 1.6, q.z + q.nz * 1.6); }, cim = (u) => cimT(T(u)), rag = (u) => 1.5 * fbm(u / 6.1, im * 5, 3, 97) + 0.12 * (h1(Math.round(u / 2.4) * 2.3 + im) - 0.5);
    // trozos donde el orden de arriba se ha venido abajo
    const caigut = (u) => smoothstep(0.16, 0.34, fbm(u / 13 + 4, im * 9, 2, 98)), alt = (u) => Math.max(peuDe(u) + 0.8, cim(u) + 0.55 + rag(u) - 0.45 * caigut(u));
    const buits = [], arcs = [], m = porta ? 0 : Math.floor((C.L - 2.5) / PASA); if (porta) { const uc = llarg(PI, ta, Rt(PI) + OF), y = peuDe(uc); arcs.push([uc, 3.3, y + 4.6, y, 0]); } for (let i = 0; i < m; i++) { const uc = 1.6 + (i + 0.5) * ((C.L - 3) / m), y = peuDe(uc), c = cim(uc), w = 3.0; const h = c - y; if (h < 4.2) continue; const y1 = y + Math.min(4.7, h - 1.6); arcs.push([uc, w, y1, y, 0]); if (h > 10) { const b = Math.max(y1 + 1.3, c - 5.5), k = b + 3.4; arcs.push([uc, 2.6, k, b, 1]); } }
    for (const [u, w, y1, y0, o] of arcs) buits.push({ u0: u - w / 2, u1: u + w / 2, y0: o ? y0 : y0 - 1.5, y1, arc: true });
    muralla(P, C, { alt: (u) => Math.min(alt(u), cim(u) - 0.3), peu: peuDe, gruix: G, dos: false, id: 57 + im, menjat: 0.25, mat: porta ? CIC : CAR, relleu: porta ? 0 : MOVIL ? 0.25 : 0.9, pedac: porta ? 0 : 0.72, buits, to: porta ? [1.22, 0.98, 0.70] : [1.02, 0.96, 0.87], pas: MOVIL ? 5 : 2.5 });
    muralla(P, C, { alt, peu: (u) => cim(u) - 0.55, gruix: G - 0.25, dos: true, id: 61 + im, menjat: 0.28, mat: porta ? CIC : CAR, relleu: porta ? 0 : MOVIL ? 0.2 : 0.7, pedac: 0.6, buits: [], to: porta ? [1.18, 0.95, 0.69] : [0.98, 0.92, 0.84], pas: MOVIL ? 5 : 2.5 });
    for (const [u, w, y1, y0, o] of arcs) { const r = w / 2, ys = y1 - r, f = G + (porta ? 1.2 : 0.6), C0 = C.at(u), nd = V(C0.fx, 0, C0.fz), p = (l, d, y) => { const q = C.at(u + l); return V(q.x + q.nx * (G / 2 - d), y, q.z + q.nz * (G / 2 - d)); }, b0 = o ? y0 : y0 - 0.6;
      arcada(P, C, u, ys, r, { off: G / 2, dv: 0.6, n: MOVIL ? 7 : 11, surt: 0.05, fons: f, to: [1.0, 0.95, 0.87], ombra: 0.5 }); const to = [0.62, 0.56, 0.48], uv = [0, 0, f, 0, f, ys - b0, 0, ys - b0].map((v) => v * CIC.k);
      for (const s of [-1, 1]) q4(p(s * r, 0, b0), p(s * r, f, b0), p(s * r, f, ys), p(s * r, 0, ys), { layer: L.masonry }, uv, V(-C0.dx * s, 0, -C0.dz * s), [to, per(to, 0.25), per(to, 0.25), to]);
      q4(p(-r - 0.05, f, b0), p(r + 0.05, f, b0), p(r + 0.05, f, y1 + 0.05), p(-r - 0.05, f, y1 + 0.05), negre, [0, 0, 1, 0, 1, 1, 0, 1], nd); if (o) { const q = [p(-r, 0, b0), p(r, 0, b0), p(r, f, b0), p(-r, f, b0)]; q4(...q, { layer: L.masonry, sand: 0.3 }, q.flatMap((v) => [v.x / 2, v.z / 2]), V(0, 1, 0), [per(to, 1.4), per(to, 1.4), per(to, 0.4), per(to, 0.4)]); } }
    // muñones de los muros radiales y bloques caidos al pie
    for (let i = 0; i < m; i++) { const u = 1.6 + i * ((C.L - 3) / m), y = peuDe(u), r = h1(i * 3.7 + im * 11), q = C.at(u); if (cim(u) - y < 5 || r < 0.35) continue; const l = 1.2 + 2.0 * r; let h = 0; for (let k = 0; k < 4; k++) { const hk = 0.62, lk = l * (1 - 0.24 * k) - 0.3 * h1(k + i * 5); if (lk < 0.5 || h > 3.2 * r) break; const d = G / 2 + lk / 2 - 0.05; bloc(q.x + q.nx * d, y - 0.25 + h, q.z + q.nz * d, q.nx, q.nz, lk, hk, 0.95, h1(k * 3 + i), [0.95, 0.89, 0.80]); h += hk; } xoc([[q.x + q.nx * G / 2, y - 0.3, q.z + q.nz * G / 2], [q.x + q.nx * (G / 2 + l * 0.9), y - 0.3, q.z + q.nz * (G / 2 + l * 0.9)]], 0.95, 0, 1.6); }
    // choque: por la grada, el pretil; por fuera, el pie
    const dalt = [], baix = [], u0 = im === 0 ? 1.1 : 0, u1 = C.L - (im === 1 ? 1.1 : 1e-3); for (let u = u0; ; u += 5) { const v = Math.min(u, u1), q = C.at(v); dalt.push([q.x, cim(v), q.z]); baix.push([q.x, peuDe(v), q.z]); if (u >= u1) break; } xoc(dalt, G - 0.2, -1.2, 0.75); xoc(baix, G, -0.5, 3.6);
  });
}
