// Puente, tunel y quitamiedos.
import * as THREE from 'three';
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { clamp, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { at } from './mesher.js';
import { GUIDE, PORTAL_A, PORTAL_B, RAIL_LAT, VAULT, groundAt, guideOff, railFlare, rails, tunnelDepth, tunnelLamps } from './layout.js';

const Z = T.ZONES, V = (x, y, z) => new THREE.Vector3(x, y, z), hwAt = (s) => T.sample(s, 0, {}).hw;
const groundY = (s, lat) => { const p = T.sample(s, lat, {}); return groundAt(p.x, p.z, {}); };

// ---------------------------------------------------------------- puente
export const BRIDGE = { a: Z.puente?.[0] ?? 1e6, b: Z.puente?.[1] ?? -1e6, rail: 1.75, arch: 2.75 };
/** Arcos: [s0, s1, flecha]. */
export const ARCHES = (() => { const { a, b } = BRIDGE, l = b - a; return [[a + 9, a + l * 0.29, 9.5], [a + l * 0.29, a + l * 0.71, 16.5], [a + l * 0.71, b - 9, 9.5]]; })();

export function buildBridge(M) {
  const steel = { layer: L.steel }, dark = { layer: L.steel, tint: [0.62, 0.56, 0.54] }, conc = { layer: L.concrete, tint: [0.92, 0.89, 0.84] }, under = { layer: L.concrete, tint: [0.55, 0.52, 0.5] }, stone = { layer: L.masonry };
  const { a, b } = BRIDGE;
  // tablero: canto, vigas cajon y panza
  M.ribbon(a - 1, b + 1, (s) => { const h = hwAt(s), e = h + 3.2; return [[e, 0.13], [e, -0.75], [e - 0.4, -0.85], [h - 0.6, -0.95], [h - 1.2, -1.9], [-h + 1.2, -1.9], [-h + 0.6, -0.95], [-e + 0.4, -0.85], [-e, -0.75], [-e, 0.13]]; }, [steel, under, under, dark, under, dark, under, under, steel], { step: 2 });
  for (const side of [-1, 1]) {
    const o = (l) => side * l, R = (p) => (side > 0 ? p : p.slice().reverse());
    // faja entre la acera y el arco
    M.ribbon(a - 1, b + 1, (s) => { const h = hwAt(s); return R([[o(h + 1.6), 0.115], [o(h + 3.2), 0.13]]); }, [conc], { step: 2, solid: true });
    // barandilla: zocalo, dos tubos y pasamanos
    const tube = (l, y, w, m) => M.ribbon(a, b, (s) => { const h = hwAt(s) + l; const q = [[h - w, y - w], [h - w, y + w], [h + w, y + w], [h + w, y - w], [h - w, y - w]]; return side > 0 ? q : q.map(([x, yy]) => [-x, yy]).reverse(); }, [m, m, m, m], { step: 2 });
    M.ribbon(a, b, (s) => { const h = hwAt(s) + BRIDGE.rail; const q = [[h - 0.16, 0.1], [h - 0.13, 0.38], [h + 0.13, 0.38], [h + 0.16, 0.1]]; return side > 0 ? q : q.map(([x, y]) => [-x, y]).reverse(); }, [conc, conc, conc], { step: 2 });
    tube(BRIDGE.rail, 0.62, 0.035, steel); tube(BRIDGE.rail, 0.84, 0.035, steel); tube(BRIDGE.rail, 1.10, 0.06, steel);
    for (let s = a + 1; s < b; s += 2.5) M.box(s, o(hwAt(s) + BRIDGE.rail), 0.72, [0.09, 0.09, 0.76], steel);
    // arcos de cajon con peldano remachado
    for (const [s0, s1, f] of ARCHES) {
      const n = Math.round((s1 - s0) / 3.2), y = (s) => { const t = (s - s0) / (s1 - s0); return 0.2 + 4 * f * t * (1 - t); }, l = (s) => hwAt(s) + BRIDGE.arch, W = 0.32, c = [];
      for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n), t = (s - s0) / (s1 - s0), dy = (4 * f * (1 - 2 * t)) / (s1 - s0), il = 1 / Math.hypot(1, dy), H = 0.52 + 0.28 * Math.abs(1 - 2 * t); c.push({ s, y: y(s), H, dy: dy * il, il }); }
      for (let i = 0; i < n; i++) { const P = []; for (const v of [-1, 1]) for (const [q, u] of [[c[i], -1], [c[i + 1], -1], [c[i + 1], 1], [c[i], 1]]) P.push(at(q.s - v * q.dy * q.H, o(l(q.s)) + u * W, q.y + v * q.H * q.il)); M.hexa(c[i].s, P, steel); }
      // tirantes con sus cartelas
      const k = Math.round((s1 - s0) / 5.2); for (let i = 1; i < k; i++) { const s = lerp(s0, s1, i / k), yy = y(s); if (yy < 1.6) continue; M.bar(s, at(s, o(l(s)), 0.1), at(s, o(l(s)), yy - 0.4), 0.10, 0.10, dark, V(1, 0, 0)); M.box(s, o(l(s)), 0.32, [0.5, 0.2, 0.4], steel); }
      // apoyos sobre las pilas
      for (const s of [s0, s1]) M.box(s, o(l(s)), 0.25, [2.3, 1.15, 1.5], conc);
      if (side > 0) { // arriostramiento superior en K
        const kk = Math.round((s1 - s0) / 7.5); let prev = null; for (let i = 0; i <= kk; i++) { const s = lerp(s0, s1, i / kk), yy = y(s); if (yy < 7.4) { prev = null; continue; } const w = l(s), A = at(s, -w, yy), B = at(s, w, yy); M.bar(s, A, B, 0.34, 0.42, steel); if (prev) { M.bar(s, prev.A, at(s, 0, yy), 0.16, 0.16, dark); M.bar(s, prev.B, at(s, 0, yy), 0.16, 0.16, dark); } prev = { A, B }; }
      }
    }
  }
  // pilas de silleria hasta el fondo, con tajamar
  for (const s of [ARCHES[0][1], ARCHES[1][1], (ARCHES[1][0] + ARCHES[1][1]) / 2]) {
    const mid = s !== ARCHES[0][1] && s !== ARCHES[1][1], w = hwAt(s), g = Math.min(groundY(s, 0), groundY(s, -w), groundY(s, w)) - 1.5, y0 = T.sample(s).y, H = y0 - 1.9 - g; if (mid) continue;
    const ring = (y, k) => [[-1.5 * k, -w - 1.6], [0, -w - 3.6 - (k - 1) * 2], [1.5 * k, -w - 1.6], [1.5 * k, w + 1.6], [0, w + 3.6 + (k - 1) * 2], [-1.5 * k, w + 1.6]].map(([ds, l]) => { const p = at(s, l, 0), q = T.sample(s, l, {}); return V(p.x + q.tx * ds, y, p.z + q.tz * ds); });
    const levels = [[g, 1.55], [1.2, 1.38], [1.2, 1.18], [y0 - 2.7, 1.0], [y0 - 2.7, 1.25], [y0 - 1.88, 1.25]], R = levels.map(([y, k]) => ring(y, k));
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < 6; j++) { const q = (j + 1) % 6, A = R[i][j], B = R[i][q], C = R[i + 1][q], D = R[i + 1][j], u = j * 5, lw = A.distanceTo(B), m = i >= 3 ? conc : stone; if (A.distanceTo(D) < 0.02) continue; M.quad(s, B, A, D, C, m, [u + lw, B.y, u, A.y, u, D.y, u + lw, C.y]); /* el anillo gira en horario */ }
    
  }
  // estribos: macizo de silleria bajo los extremos
  for (const [s0, s1] of [[a - 3, a + 7], [b - 7, b + 3]]) {
    const w = (s) => hwAt(s) + 3.35, g = (s, l) => groundY(s, l) - 1.6;
    M.ribbon(s0, s1, (s) => [[-w(s), g(s, -w(s)) - T.sample(s).y], [-w(s), -0.02]].reverse().map(([l, h]) => [l, h]), [stone], { step: 1 });
    M.ribbon(s0, s1, (s) => [[w(s), -0.02], [w(s), g(s, w(s)) - T.sample(s).y]], [stone], { step: 1 });
    for (const side of [-1, 1]) M.ribbon(s0, s1, (s) => { const q = [[side * (hwAt(s) + 1.5), 0.12], [side * w(s), 0.12]]; return side > 0 ? q : q.reverse(); }, [conc], { step: 2 });
    const f = s0 < (a + b) / 2 ? s1 : s0, d = f === s1 ? 1 : -1, y = T.sample(f).y, W = w(f), G = Math.min(groundY(f, -W), groundY(f, W), groundY(f, 0)) - 1.5 - y; M.cap(f, [[-W, G], [W, G], [W, -0.8], [-W, -0.8]], stone, d);
  }
  // juntas de dilatacion
  for (const s of [a, ARCHES[0][1], ARCHES[1][1], b]) { const h = hwAt(s) - 0.02; M.box(s, 0, 0.004, [0.42, h * 2, 0.02], { layer: L.galva, tint: [0.5, 0.47, 0.44] }); M.box(s, 0, 0.006, [0.07, h * 2, 0.022], { layer: L.asphalt, tint: [0.2, 0.2, 0.2] }); }
}

// ---------------------------------------------------------------- tunel
function vaultProfile(hw, n = 18) { // de derecha a izquierda por arriba: la cara visible es la interior
  const w = hw + VAULT.half, p = [[w, -0.1], [w, 0.6], [w, 2.3], [w, VAULT.spring]];
  for (let i = 1; i < n; i++) { const a = (Math.PI * i) / n; p.push([w * Math.cos(a), VAULT.spring + (VAULT.top - VAULT.spring) * Math.sin(a) ** 0.86]); }
  p.push([-w, VAULT.spring], [-w, 2.3], [-w, 0.6], [-w, -0.1]); return p;
}
export function buildTunnel(M) {
  const lin = { layer: L.concrete, fx: 3, tint: [0.92, 0.86, 0.76] }, rib = { layer: L.concrete, tint: [0.5, 0.46, 0.4] }, metal = { layer: L.galva, tint: [0.6, 0.58, 0.55] }, stone = { layer: L.masonry, tint: [1, 0.97, 0.92] }, cut = { layer: L.concrete, tint: [1.30, 1.16, 0.94] };
  // la v de la textura debe ser la altura: dos cintas simetricas de abajo arriba
  const full = vaultProfile(6.5), half = Math.ceil(full.length / 2);
  M.ribbon(PORTAL_A - 0.2, PORTAL_B + 0.2, (s) => vaultProfile(hwAt(s)).slice(0, half), Array(half - 1).fill(lin), { step: 2, solid: true, smooth: true });
  { // mitad izquierda: mismo perfil reflejado, recorrido al reves
    const prof = (s) => vaultProfile(hwAt(s)).slice(half - 1); const n = full.length - half; let tot = 0; for (let i = half - 1; i < full.length - 1; i++) tot += Math.hypot(full[i + 1][0] - full[i][0], full[i + 1][1] - full[i][1]);
    M.ribbon(PORTAL_A - 0.2, PORTAL_B + 0.2, prof, Array(n).fill(lin), { step: 2, solid: true, smooth: true, vOff: -tot });
  }
  // costillas, bandeja de cables, lamparas
  for (let s = PORTAL_A + 9.6; s < PORTAL_B - 4; s += 11.2) { const o = vaultProfile(hwAt(s)), inn = o.map(([l, h], i) => { const k = i < 4 ? [l - Math.sign(l) * 0.16, h] : i > o.length - 5 ? [l - Math.sign(l) * 0.16, h] : [l * 0.98, h - 0.16]; return k; }); M.ribbon(s, s + 0.7, () => inn, Array(o.length - 1).fill(rib), { step: 0.7, smooth: true }); for (const [e, d] of [[s, -1], [s + 0.7, 1]]) { const p = T.sample(e, 0, {}), n = V(p.tx * d, 0, p.tz * d), b = M.bucket(e); for (let i = 0; i < o.length - 1; i++) { const q = [inn[i], inn[i + 1], o[i + 1], o[i]].map(([l, h]) => b.v(at(e, l, h), n, l, h, rib)); d > 0 ? b.idx.push(q[0], q[3], q[1], q[1], q[3], q[2]) : b.idx.push(q[0], q[1], q[3], q[1], q[2], q[3]); } } }
  for (const side of [-1, 1]) M.ribbon(PORTAL_A + 1, PORTAL_B - 1, (s) => { const w = side * (hwAt(s) + VAULT.half - 0.22), q = [[w - 0.2, 4.35], [w + 0.2, 4.35], [w + 0.2, 4.45], [w - 0.2, 4.45], [w - 0.2, 4.35]]; return q.reverse(); }, [metal, metal, metal, metal], { step: 4 });
  const warm = [1.0, 0.52, 0.18];
  for (let i = 0; i < tunnelLamps.length; i++) { const s = PORTAL_A + 4 + i * 11.2; M.box(s, 0, 6.72, [1.9, 0.46, 0.2], metal); M.box(s, 0, 6.60, [1.7, 0.34, 0.07], { layer: L.concrete, fx: 4, tint: warm, glow: 26 }); M.box(s, 0, 6.92, [0.08, 0.08, 0.36], metal); }
  // portadas
  for (const [s, d] of [[PORTAL_A, -1], [PORTAL_B, 1]]) portal(M, s, d, stone, cut);
  { // muro guia: lleva hacia la calzada a quien se sale antes de la boca
    const top = (s) => 0.28 + 0.72 * smoothstep(0, 6, s - GUIDE.a), prof = (s) => { const c = hwAt(s) + guideOff(s), h = top(s), t = 0.46; return [[c, -0.7], [c, h - 0.12], [c - 0.05, h - 0.12], [c - 0.05, h - 0.02], [c - 0.02, h], [c + t + 0.02, h], [c + t + 0.05, h - 0.02], [c + t + 0.05, h - 0.12], [c + t, h - 0.12], [c + t, -0.7]]; };
    M.ribbon(GUIDE.a, GUIDE.b + 0.6, prof, [stone, cut, cut, cut, cut, cut, cut, cut, stone], { step: 1.2 }); M.cap(GUIDE.a, prof(GUIDE.a), stone, -1);
  }
}
/** Portada de silleria: frente con hueco abocinado, dovelas, clave, cornisa y aletas. */
function portal(M, s, d, stone, cut) {
  const hw = hwAt(s), arch = vaultProfile(hw), W = 13, H = VAULT.roof + 0.7, S = (o) => s + d * o, P = (o, l, h) => at(S(o), l, h), n0 = T.sample(s, 0, {}), N = V(n0.tx * d, 0, n0.tz * d), depth = 0.9;
  const face = (o, inner, outer, m) => { const b = M.bucket(s); for (let i = 0; i < inner.length - 1; i++) { const q = [inner[i], inner[i + 1], outer[i + 1], outer[i]].map(([l, h]) => b.v(P(o, l, h), N, l, h, m)); d > 0 ? b.idx.push(q[0], q[1], q[3], q[1], q[2], q[3]) : b.idx.push(q[0], q[3], q[1], q[1], q[3], q[2]); } };
  const edge = (prof, o0, o1, m, inward) => { const b = M.bucket(s); let v = 0; for (let i = 0; i < prof.length - 1; i++) { const [l0, h0] = prof[i], [l1, h1] = prof[i + 1], len = Math.hypot(l1 - l0, h1 - h0), n = V(n0.rx * -(h1 - h0), l1 - l0, n0.rz * -(h1 - h0)).normalize().multiplyScalar(inward ? 1 : -1), q = [[o0, l0, h0, v], [o0, l1, h1, v + len], [o1, l1, h1, v + len], [o1, l0, h0, v]].map(([o, l, h, vv]) => b.v(P(o, l, h), n, o, vv, m)); v += len; const f = (d > 0) === inward; f ? b.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]) : b.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); } };
  const ex = (k, dh = 0) => arch.map(([l, h], i) => { const c = Math.max(0, h - VAULT.spring), r = Math.hypot(l, c) || 1; return i < 3 || i > arch.length - 4 ? [l + Math.sign(l) * k, h] : [l + (l / r) * k, h + (c / r) * k + dh]; });
  const v1 = ex(0.95), rect = v1.map(([l, h], i) => { const nn = v1.length; if (i < 4) return [W, i === 3 ? 4 : h]; if (i > nn - 5) return [-W, i === nn - 4 ? 4 : h]; const t = (i - 4) / (nn - 9); return [lerp(W, -W, t), H]; });
  face(depth, v1, rect, stone); edge(arch, depth + 0.35, 0.19, cut, true); face(depth + 0.35, arch, v1, cut); edge(v1, depth, depth + 0.35, cut, false); // arquivolta en relieve
  // juntas de las dovelas
  for (let i = 3; i < arch.length - 3; i += 1) { const [l, h] = arch[i], [l2, h2] = v1[i]; M.bar(s, P(depth + 0.352, l, h), P(depth + 0.352, l2, h2), 0.035, 0.02, { layer: L.concrete, tint: [0.34, 0.29, 0.23] }, V(0, 1, 0.01)); }
  const box = (l, h, w, hh, o0, o1, m, tp = 1) => M.box(S((o0 + o1) / 2), l, h, [Math.abs(o1 - o0), w, hh], m, { taper: tp });
  box(0, VAULT.top + 0.72, 1.25, 1.9, depth, depth + 0.62, cut);                                        // clave
  box(0, H + 0.12, W * 2 + 0.7, 0.42, -1.3, depth + 0.45, cut); box(0, H + 0.55, W * 2, 0.5, -1.1, depth, stone); box(0, H + 0.86, W * 2 + 0.3, 0.16, -1.2, depth + 0.12, cut); // cornisa y pretil
  box(0, H + 1.45, 5.4, 1.1, -0.7, depth, stone); box(0, H + 2.1, 5.8, 0.22, -0.8, depth + 0.12, cut);  // peto central
  for (const q of [-1, 1]) { box(q * 9.9, H / 2 - 0.4, 1.7, H + 0.8, depth, depth + 0.5, cut); box(q * 9.9, H + 1.2, 1.9, 0.9, -0.6, depth + 0.55, cut); box(q * 9.9, H + 1.95, 1.5, 0.6, -0.4, depth + 0.35, cut, 0.1); }
  // cierre trasero y laterales por encima del terreno
  for (const q of [-1, 1]) box(q * (W - 0.05), H / 2 - 0.5, 0.1, H + 1, -1.2, depth, stone);
  // aletas que contienen el desmonte
  for (const side of [-1, 1]) {
    const l0 = side * (hw + 2.75), top = (o) => clamp(groundY(S(o), side * (hw + 4.6)) - T.sample(S(o)).y + 0.55, 0.35, H - 0.6) * smoothstep(17, 13, o) + 0.25, st = 14;
    for (let i = 0; i < st; i++) { const o0 = depth + i * 1.1, o1 = o0 + 1.1, h0 = Math.min(top(o0), H - 0.2 - i * 0.62), h1 = Math.min(top(o1), H - 0.2 - (i + 1) * 0.62), t = 0.32, c = []; for (const y of [0, 1]) for (const [o, q, h] of [[o0, -1, h0], [o1, -1, h1], [o1, 1, h1], [o0, 1, h0]]) c.push(P(o, l0 + q * t, y ? Math.max(0.2, h) : -0.6)); M.hexa(s, c, stone); const k = c.slice(4).map((p) => p.clone()), k2 = k.map((p) => p.clone().setY(p.y + 0.16)); M.hexa(s, [...k, ...k2], cut); }
  }
}

// ---------------------------------------------------------------- quitamiedos
export function buildRails(M) {
  const g = { layer: L.galva }, posts = [];
  const W = [[-0.02, -0.155], [0.05, -0.13], [0.055, -0.075], [0.0, -0.03], [0.0, 0.03], [0.055, 0.075], [0.05, 0.13], [-0.02, 0.155]]; // doble onda; x hacia la calzada
  for (const rail of rails) {
    const { side, a, b } = rail;
    const end = (s) => Math.min(s - a, b - s), flare = (s) => railFlare(rail, s);
    // en la montana, las puntas sueltas bajan hasta clavarse en el suelo; las que entran en el talud, unos metros antes
    const punta = (s0, d, f) => { if (!f || f[0] === 2.1 || f[0] < 1) return null; const q = f[0] > 3 ? 3 : 0, s = s0 + d * q, l = side * (hwAt(s) + RAIL_LAT + flare(s)); return [q, Math.min(-0.12, groundY(s, l) - T.sample(s, l, {}).y - 0.26)]; }, pa = punta(a, 1, rail.fa), pb = punta(b, -1, rail.fb);
    const h = (s) => { const p = s - a < b - s ? pa : pb, e = end(s); return p ? lerp(p[1], 0.5, smoothstep(p[0], p[0] + 7, e)) : 0.62 * smoothstep(-0.5, 5, e) - 0.12; };
    const prof = (s) => { const c = hwAt(s) + RAIL_LAT + flare(s), y = h(s), q = W.map(([x, yy]) => [side * (c - x), y + yy]); return side > 0 ? q.reverse() : q; };
    if (rail.fusta) { troncos(M, rail, flare, h); continue; }
    const step = 2; M.ribbon(a, b, prof, Array(W.length - 1).fill(g), { step, smooth: true });
    M.ribbon(a, b, (s) => prof(s).reverse().map(([l, y]) => [l + side * 0.006, y]), Array(W.length - 1).fill(g), { step, smooth: true });
    for (let s = a + 1; s < b; s += 4) if (!pa && !pb || h(s) > 0.02) posts.push({ s, lat: side * (hwAt(s) + RAIL_LAT + flare(s) + 0.13), h: h(s) + 0.17 });
  }
  for (const p of posts) M.box(p.s, p.lat, p.h / 2 - 0.35, [0.12, 0.14, p.h + 0.7], { layer: L.galva, tint: [0.8, 0.78, 0.75] });
}
/** Barandilla de troncos: dos largueros redondos y un poste cada 2 m. h(s): alto del quitamiedos, que baja en las puntas. */
function troncos(M, { side, a, b }, flare, h) {
  const m = { layer: L.concrete, tint: [0.36, 0.225, 0.135] }, m2 = { layer: L.concrete, tint: [0.27, 0.165, 0.10] }, K = MOVIL ? 5 : 7, c = (s) => side * (hwAt(s) + RAIL_LAT + flare(s) + 0.06), y = (s) => 1.7 * Math.min(0, h(s) - 0.5);
  for (const [H, r] of [[0.46, 0.075], [0.94, 0.085]]) M.ribbon(a, b, (s) => { const l = c(s), v = H + y(s) + 0.02 * Math.sin(s * 1.7 + H * 9); return Array.from({ length: K + 1 }, (_, i) => { const t = Math.PI * (1.5 - (2 * i) / K); return [l + r * Math.cos(t), v + r * Math.sin(t)]; }); }, Array(K).fill(m), { step: MOVIL ? 4 : 2, smooth: true });
  for (let s = a + 0.6; s < b; s += MOVIL ? 3 : 2) { const v = 1.12 + y(s); if (v > 0.15) M.box(s, c(s) + side * 0.13, v / 2 - 0.3, [0.17, 0.17, v + 0.6], m2, { rot: s * 1.3, taper: 0.9 }); }
}
export { tunnelDepth, vaultProfile };
