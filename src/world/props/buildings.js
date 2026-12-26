// Edificios modulares: paneles de fachada instanciados + cubiertas, petos y cimientos en una malla fusionada por tramo.
import { rng } from '../../core/noise.js';
import { GeoBuilder } from './instancer.js';
import { LAYER as L, TILE } from './assets.js';
import * as THREE from 'three';

const W = 3.6, H = 3.1;
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const TOLDOS = ['#c23b2a', '#1c6f78', '#d99a2b', '#2f5f94', '#4c7a45', '#8a2f4d'];
// rotulo de tienda -> celda del escaparate en el atlas deco (los que faltan son hoteles); de la 9 a la 11, cerrados
const TIENDA = [0, 1, 2, 3, 5, 6, 7, 9, 10];
const PERSIANAS = ['#2f6f63', '#34618c', '#5f7d4a', '#7a3f2a', '#e8e2d2', '#2f4a52'];

export class Buildings {
  constructor(field, solids, height) { this.f = field; this.solids = solids; this.height = height; this.chunks = new Map(); this.list = []; this.n = 0; }
  chunk(x, z) { const k = `${Math.floor(x / 150)},${Math.floor(z / 170)}`; let g = this.chunks.get(k); if (!g) this.chunks.set(k, (g = new GeoBuilder())); return g; }
  finish(root, U) { for (const g of this.chunks.values()) { const m = g.build(U); if (m) { m.name = 'edificios'; root.add(m); } } }

  /** o: { x, z, ry (el frente +Z mira ahi), nb, nd, floors, style, wall, y, seed, sign, hotel } */
  make(o) {
    const r = rng(o.seed), pick = (a) => a[Math.floor(r() * a.length)], f = this.f, cell = 'edif' + this.n++, { style } = o, village = style === 'pueblo';
    const sx = o.sx ?? 1, sy = village ? 0.94 : 1, bw = W * sx, fh = H * sy, w = o.nb * bw, d = o.nd * W, cos = Math.cos(o.ry), sin = Math.sin(o.ry);
    const cx = o.x - sin * (d / 2), cz = o.z - cos * (d / 2); // o.x,o.z = centro de la fachada
    const world = (lx, lz) => [cx + cos * lx + sin * lz, cz - sin * lx + cos * lz];
    let lo = 1e9, hi = -1e9; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const [x, z] = world((a * w) / 2, (b * d) / 2), h = this.height(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    const y0 = o.y ?? hi + 0.05, wall = o.wall, wc = lin(wall), top = o.floors * fh, G = this.chunk(cx, cz).frame(cx, y0, cz, o.ry), white = lin('#f2eee4');
    const shut = pick(PERSIANAS), toldo = pick(TOLDOS), awnP = r() * 0.55, litP = 0.2 + r() * 0.12;
    const code = () => (Math.floor(r() * 64) + (r() < litP ? 0.75 : 0.25)) / 64;
    const put = (kind, lx, ly, lz, rot, tint, a, s) => { const [x, z] = world(lx, lz); f.add(kind, x, y0 + ly, z, { ry: o.ry + rot, tint, a: a ?? code(), s: s ?? [sx, sy, 1], cell }); };
    // cimiento y zocalo
    const deep = y0 - lo + 1.2; G.box(0, -deep / 2 + 0.02, 0, w + 0.06, deep, d + 0.06, L.masonry, TILE[L.masonry], [0.92, 0.9, 0.86], 'xXzZ', 0.7);
    // --- frente
    const extra = (k, lx, ly, tint, a) => put(k, lx, ly, d / 2, 0, tint, a);
    // comercios: bolsa barajada, para que en un edificio (ni en el de al lado) no se repita ninguno
    const bag = []; for (const c of [0, 1, 2, 3, 4, 5, 6, 7, 8]) if (!this.last?.includes(c)) bag.push(c); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } if (this.last) bag.unshift(...this.last.filter((c) => !bag.includes(c)));
    const used = [], comercio = () => { const t = bag.pop() ?? Math.floor(r() * 9), shutdown = r() < 0.24; used.push(t); return { a: ((shutdown ? 9 + Math.floor(r() * 3) : t) + 12 * Math.floor(r() * 5) + (r() < 0.5 ? 0.75 : 0.25)) / 64, sign: TIENDA[t], shutdown }; };
    const garage = new Set(), box = (lx, ly, dz) => put('flowerbox', lx, ly, d / 2 + dz, 0, null, 1, 1);
    /** Desnivel entre el umbral y el suelo delante del modulo. */
    const step = (lx) => { const [x, z] = world(lx, d / 2 + 0.7); return y0 - this.height(x, z); };
    const entrance = Math.floor(o.nb / 2), door = village ? Math.floor(r() * o.nb) : -1, colPattern = Array.from({ length: o.nb }, () => r());
    for (let b = 0; b < o.nb; b++) for (let k = 0; k < o.floors; k++) {
      const lx = (b - (o.nb - 1) / 2) * bw, ly = k * fh;
      if (village) {
        if (k === 0) { const g = o.nb > 2 && b === (door + 2) % o.nb && r() < 0.4 && (o.y !== undefined || step(lx) < 0.3); if (g) garage.add(b); put(b === door ? 'p_vdoor' : g ? 'p_garage' : 'p_grille', lx, ly, d / 2, 0, wall, g ? [0, 2, 1][this.cierre = ((this.cierre ?? 2) + 1) % 3] : undefined); if (b !== door && !g && r() < 0.5) extra('pot', lx + (r() - 0.5) * 1.6, 0.02, null, 1); if (b === door && r() < 0.75) extra('lamp_wall', lx + bw * 0.38, 2.35, null, 1); }
        else {
          put('p_village', lx, ly, d / 2, 0, wall); if (r() < 0.6) extra('shutter_v', lx, ly, shut, 1); if (r() < 0.42) extra('b_village', lx, ly + 0.78, null, 1);
        }
        if (r() < 0.55 && !garage.has(b)) extra('pot_wall', lx + (r() < 0.5 ? -1 : 1) * bw * 0.36, ly + 1.2 + r() * 1.0, null, 1);
        continue;
      }
      if (k === 0) {
        if (o.hotel && b === entrance) put('p_entrance', lx, ly, d / 2, 0, wall);
        else {
          const c = comercio(); put(style === 'arcos' ? 'p_arch' : 'p_shop', lx, ly, d / 2, 0, wall, c.a); if (style !== 'arcos' && !c.shutdown && r() < 0.6) extra('awning_shop', lx, ly, r() < 0.7 ? toldo : pick(TOLDOS), 1);
          if (r() < (c.shutdown ? 0.45 : 0.9)) extra('shopsign', lx, ly + 2.82, null, c.sign);
        }
        continue;
      }
      if (style === 'moderno') { put('p_glass', lx, ly, d / 2, 0, wall); put(o.rail, lx, ly, d / 2, 0, wall, 1); }
      else if (style === 'arcos') { if (colPattern[b] < 0.55) { put('p_door', lx, ly, d / 2, 0, wall); put(k === o.floors - 1 && o.floors > 3 ? 'b_solid' : 'b_rail', lx, ly, d / 2, 0, wall, 1); if (r() < awnP) extra('awning', lx, ly, toldo, 1); } else { put('p_win', lx, ly, d / 2, 0, wall); extra('shutter', lx, ly, shut, 1); } }
      else { put('p_door', lx, ly, d / 2, 0, wall); put(o.rail, lx, ly, d / 2, 0, wall, 1); if (r() < awnP + 0.15) extra('awning', lx, ly, r() < 0.8 ? toldo : pick(TOLDOS), 1); else if (r() < 0.22) extra('laundry', lx, ly, null, 1); if (r() < 0.25) extra('ac', lx + bw * 0.4 - 0.5, ly + 2.35, null, 1); }
      // jardineras: colgadas de la barandilla, sobre el antepecho macizo o en el alfeizar, segun lo que haya en el hueco
      if (r() < 0.26) { const dx = (r() - 0.5) * 1.6; if (style === 'arcos' && colPattern[b] >= 0.55) box(lx, ly + 1.1, 0.12); else if (o.rail === 'b_solid' && style !== 'arcos' || (style === 'arcos' && k === o.floors - 1 && o.floors > 3)) box(lx + dx, ly + 1.14, 1.18); else if (o.rail !== 'b_glass' || style === 'arcos') box(lx + dx, ly + 0.98, 1.33); }
    }
    if (!village) this.last = used.slice(-3);
    // --- laterales y trasera
    for (let k = 0; k < o.floors; k++) {
      const ly = k * fh;
      for (let b = 0; b < o.nd; b++) for (const s of [-1, 1]) {
        const lz = (b - (o.nd - 1) / 2) * W, q = r(), kind = k === 0 && !village ? 'p_plain' : q < 0.62 ? (village ? 'p_village' : 'p_win') : 'p_plain'; put(kind, (s * w) / 2, ly, lz, (s * Math.PI) / 2, wall, null, [1, sy, 1]);
        if (kind === 'p_win' && r() < 0.4) put('shutter', (s * w) / 2, ly, lz, (s * Math.PI) / 2, shut, 1, [1, sy, 1]); if (q > 0.86 && k > 0) put('ac', (s * w) / 2, ly + 1.2, lz, (s * Math.PI) / 2, null, 1, 1);
      }
      for (let b = 0; b < o.nb; b++) put(r() < 0.55 ? (village ? 'p_village' : 'p_win') : 'p_plain', (b - (o.nb - 1) / 2) * bw, ly, -d / 2, Math.PI, wall);
    }
    // --- cubierta
    const st = TILE[L.stucco], terr = [1, 0.96, 0.92], tj = TILE[L.teja];
    if (o.roof === 'teja' || o.roof === 'aguas') { // dos aguas con alero, cumbrera paralela a la fachada
      const e = 0.38, rise = Math.min(1.9, d * 0.2), z1 = d / 2 + e, x1 = w / 2 + 0.22, yb = top + 0.08; G.box(0, top + 0.02, 0, w + 0.34, 0.16, d + 0.5, L.stucco, st, white, 'xXzZy');
      const V = Math.hypot(z1, rise) / tj, U = (2 * x1) / tj, uv = [[0, 0], [U, 0], [U, V], [0, V]];
      G.quad([-x1, yb, z1], [x1, yb, z1], [x1, yb + rise, 0], [-x1, yb + rise, 0], L.teja, tj, terr, { uv }); G.quad([x1, yb, -z1], [-x1, yb, -z1], [-x1, yb + rise, 0], [x1, yb + rise, 0], L.teja, tj, terr, { uv });
      G.tri([w / 2, top, d / 2], [w / 2, top, -d / 2], [w / 2, yb + rise - 0.1, 0], L.stucco, st, wc); G.tri([-w / 2, top, -d / 2], [-w / 2, top, d / 2], [-w / 2, yb + rise - 0.1, 0], L.stucco, st, wc);
      G.box(0, yb + rise + 0.04, 0, 2 * x1, 0.16, 0.3, L.terracotta, 0.6, [0.9, 0.85, 0.8]); if (r() < 0.8) put('chimney', (r() - 0.5) * w * 0.7, top + rise * 0.5, -d * 0.18, 0, '#f4f1ea', 1, 0.85);
    } else {
      const ph = village ? 0.7 : 1.05; G.quad([-w / 2, top, d / 2], [w / 2, top, d / 2], [w / 2, top, -d / 2], [-w / 2, top, -d / 2], village ? L.tilefloor : L.gravel, 1.2, [0.9, 0.88, 0.85]);
      for (const s of [-1, 1]) { G.box(0, top + ph / 2 - 0.1, s * (d / 2 + 0.03), w + 0.3, ph + 0.2, 0.22, L.stucco, st, wc, 'xXzZY'); G.box(s * (w / 2 + 0.03), top + ph / 2 - 0.1, 0, 0.22, ph + 0.2, d, L.stucco, st, wc, 'xXY'); G.box(0, top + ph + 0.02, s * (d / 2 + 0.03), w + 0.42, 0.1, 0.34, L.concrete, 2.5, white, 'xXzZYy'); G.box(s * (w / 2 + 0.03), top + ph + 0.02, 0, 0.34, 0.1, d - 0.3, L.concrete, 2.5, white, 'xXYy'); }
      if (!village) {
        const hx = (r() - 0.5) * w * 0.4, hw = 4.2 + r() * 2; G.box(hx, top + 1.5, -d * 0.12, hw, 3, 4, L.stucco, st, wc); G.box(hx, top + 3.06, -d * 0.12, hw + 0.4, 0.14, 4.4, L.concrete, 2.5, white, 'xXzZYy');
        if (o.sign != null) put('roofsign', hx * 0.3, top + 0.1, d / 2 - 0.9, 0, null, o.sign, Math.min(1.15, w / 11));
        for (let i = 0; i < 2 + r() * 3; i++) put(r() < 0.5 ? 'tank' : 'antenna', (r() - 0.5) * (w - 3), top, -d * (0.1 + r() * 0.3), r() * 6, null, 1, 1); if (r() < 0.5) put('antenna', hx, top + 3.1, -d * 0.12, r() * 6, null, 1, 1);
      } else { if (r() < 0.7) put('antenna', (r() - 0.5) * w * 0.6, top, -d * 0.2, r() * 6, null, 1, 0.9); if (r() < 0.5) put('laundry', 0, top, d / 2 - 1.6, 0, null, 1, 1); for (let i = 0; i < 3; i++) if (r() < 0.6) put('pot', (r() - 0.5) * w * 0.8, top, d / 2 - 0.5, 0, null, 1, 1.1); }
    }
    // impostas de forjado y zocalo de color
    if (!village && style !== 'moderno') for (let k = 1; k <= o.floors; k += k === 1 ? Math.max(1, o.floors - 1) : 1) G.box(0, k * fh - 0.04, 0, w + 0.24, 0.16, d + 0.24, L.stucco, st, white, 'xXzZYy');
    if (village) {
      const zc = o.socle; if (zc) { const c = lin(zc); for (let b = 0; b < o.nb; b++) if (b !== door && !garage.has(b)) G.box((b - (o.nb - 1) / 2) * bw, 0.4, d / 2 + 0.015, bw, 0.95, 0.05, L.stucco, st, c, 'xXZY'); for (const s of [-1, 1]) G.box(s * (w / 2 + 0.015), 0.4, 0, 0.05, 0.95, d, L.stucco, st, c, 'xXzZY'); }
      // trepadoras: nacen entre dos modulos (nunca delante de una puerta o un garaje) y se tienden por encima de los dinteles
      if (r() < 0.34) { const q = Math.floor(r() * 3), e = q === 0 ? 0 : q === 1 ? o.nb : Math.floor(r() * (o.nb + 1)); put(['bouga_wall', 'bouga_wall2', 'bouga_wall3'][q], (e - o.nb / 2) * bw + (e === 0 ? 0.35 : e === o.nb ? -0.35 : 0), 0, d / 2 + 0.02, 0, pick(['#ffffff', '#f1e2c4', '#ffd9b8', '#e6dcff']), 1, [0.95 + r() * 0.15, 0.92 + r() * 0.16, 1]); }
      if (o.y === undefined && door >= 0) { const lx = (door - (o.nb - 1) / 2) * bw, h = step(lx), n = Math.min(9, Math.ceil(h / 0.18)); for (let i = 1; i < n; i++) { const t = h - i * 0.18 + 0.5; G.box(lx, -i * 0.18 - t / 2, d / 2 + 0.28 + i * 0.28, 1.7, t, 0.3, L.masonry, TILE[L.masonry], [0.95, 0.92, 0.88], 'xXZY'); } } // escalones hasta el suelo
    }
    this.solids.box(cx, y0 + (top - deep) / 2, cz, w / 2, (top + deep) / 2, d / 2, o.ry, 'static');
    const rad = Math.hypot(w, d) / 2; this.list.push({ x: cx, z: cz, r: rad, hx: w / 2, hz: d / 2, heading: o.ry, top: y0 + top }); return { top, y0, w, d, cx, cz, world };
  }
  /** Edificio sobrio de planta libre (hosteleria, celdas): caras seguidas de izquierda a derecha, vistas de frente.
   *  o: { x, z (centro de la primera cara), ry, y, cares: [[modulos, giro en grados hasta la siguiente], ...], floors, wall,
   *  plafo(k, b, cara) -> panel o null (liso), faixes: [[cota, alto, vuelo, color]], teulada (solo con 4 caras a 90), alero, fons, llum, seed, xoc } */
  sobri(o) {
    const r = rng(o.seed), f = this.f, cell = 'sobri' + this.n++, wc = lin(o.wall), top = o.floors * H, y0 = o.y, st = TILE[L.stucco], deep = o.fons ?? 1.2, rad = Math.PI / 180, V = [], cares = [];
    let a = o.ry, x = o.x - (Math.cos(a) * o.cares[0][0] * W) / 2, z = o.z + (Math.sin(a) * o.cares[0][0] * W) / 2;
    for (const [n, gir] of o.cares) { const dx = Math.cos(a), dz = -Math.sin(a); cares.push({ n, a, x, z, dx, dz }); V.push([x, z]); x += dx * n * W; z += dz * n * W; a += gir * rad; }
    const cx = V.reduce((q, p) => q + p[0], 0) / V.length, cz = V.reduce((q, p) => q + p[1], 0) / V.length, G = this.chunk(cx, cz);
    cares.forEach((c, i) => {
      const w = c.n * W; G.frame(c.x, y0, c.z, c.a); G.quad([0, -deep, 0], [w, -deep, 0], [w, 0, 0], [0, 0, 0], L.masonry, TILE[L.masonry], [0.94, 0.9, 0.84], { ao: [0.6, 0.6, 1, 1] });
      const llis = (b, k, n) => G.quad([b * W, k * H, 0], [(b + n) * W, k * H, 0], [(b + n) * W, (k + 1) * H, 0], [b * W, (k + 1) * H, 0], L.stucco, st, wc);
      for (let k = 0; k < o.floors; k++) { let b0 = -1; for (let b = 0; b <= c.n; b++) { // los modulos lisos seguidos son un solo pano
        const kind = b < c.n ? o.plafo(k, b, i, c.n) : ''; if (kind === null) { if (b0 < 0) b0 = b; continue; } if (b0 >= 0) { llis(b0, k, b - b0); b0 = -1; } if (!kind) continue;
        const t = (b + 0.5) * W; f.add(kind, c.x + c.dx * t, y0 + k * H, c.z + c.dz * t, { ry: c.a, tint: o.wall, a: (Math.floor(r() * 64) + (r() < (o.llum ?? 0.12) ? 0.75 : 0.25)) / 64, cell });
      } }
      G.frame(c.x, y0, c.z, c.a); for (const [y, h, v, col, lay = 'matte'] of o.faixes ?? []) G.box(w / 2, y, v / 2 - 0.05, w + (v - 0.05) * 0.9, h, v + 0.1, L[lay], TILE[L[lay]], lin(col), 'xXyYZ');
    });
    G.frame(0, y0, 0, 0); const tj = TILE[L.teja], terr = [0.9, 0.93, 0.95];
    if (o.teulada) { // cuatro aguas sobre un alero de madera
      const e = o.alero ?? 0.9, w = o.cares[0][0] * W + 2 * e, d = o.cares[1][0] * W + 2 * e, m = Math.min(w, d) / 2, hh = m * 0.38, yb = top + 0.16, nx = Math.sin(o.ry), nz = Math.cos(o.ry); G.frame(o.x - nx * (d / 2 - e), y0, o.z - nz * (d / 2 - e), o.ry);
      G.box(0, top + 0.05, 0, w - 0.12, 0.2, d - 0.12, L.planks, 1, [0.32, 0.2, 0.13], 'xXyzZ'); const A = [-w / 2, yb, d / 2], B = [w / 2, yb, d / 2], C = [w / 2, yb, -d / 2], D = [-w / 2, yb, -d / 2], P = w > d ? [-w / 2 + m, yb + hh, 0] : [0, yb + hh, d / 2 - m], Q = w > d ? [w / 2 - m, yb + hh, 0] : [0, yb + hh, -d / 2 + m], sl = Math.hypot(m, hh) / tj;
      const vessant = (p, q, s, t) => { const l = Math.hypot(q[0] - p[0], q[2] - p[2]), u = (v) => ((v[0] - p[0]) * (q[0] - p[0]) + (v[2] - p[2]) * (q[2] - p[2])) / l / tj; G.quad(p, q, s, t, L.teja, tj, terr, { uv: [[0, 0], [l / tj, 0], [u(s), sl], [u(t), sl]] }); };
      if (w > d) { vessant(A, B, Q, P); vessant(B, C, Q, Q); vessant(C, D, P, Q); vessant(D, A, P, P); } else { vessant(A, B, P, P); vessant(B, C, Q, P); vessant(C, D, Q, Q); vessant(D, A, P, Q); }
    } else { for (let i = 1; i + 1 < V.length; i++) G.tri([V[0][0], top - 0.5, V[0][1]], [V[i][0], top - 0.5, V[i][1]], [V[i + 1][0], top - 0.5, V[i + 1][1]], L.gravel, 1.2, [0.9, 0.88, 0.85]); }
    if (o.xoc) for (const [bx, bz, hx, hz, ry] of o.xoc) this.solids.box(bx, y0 + (top - deep) / 2, bz, hx, (top + deep) / 2, hz, ry, 'static', 'sobri');
    else { const hx = (o.cares[0][0] * W) / 2, hz = (o.cares[1][0] * W) / 2; this.solids.box(o.x - Math.sin(o.ry) * hz, y0 + (top - deep) / 2, o.z - Math.cos(o.ry) * hz, hx, (top + deep) / 2, hz, o.ry, 'static', 'sobri'); }
    const R = Math.max(...V.map((p) => Math.hypot(p[0] - cx, p[1] - cz))); this.list.push({ x: cx, z: cz, r: R, hx: R * 0.7, hz: R * 0.7, heading: o.ry, top: y0 + top }); return { top, y0, cx, cz };
  }
}
