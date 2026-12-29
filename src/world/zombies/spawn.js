// Reparto de la horda: herramientas de colocacion, rampas y tope de poblacion. Que va en cada sitio, en zombies/mapas/<id>.js.
import * as T from '../../core/track.js';
import { rng } from '../../core/noise.js';
import { MOVIL } from '../../core/device.js';
import { ABISMO, groundY, pushOut } from './ground.js';
import * as sitges from './mapas/sitges.js';
import * as montserrat from './mapas/montserrat.js';
import * as nuria from './mapas/nuria.js';
import * as tarragona from './mapas/tarragona.js';
import { CLIP } from './anim.js';
import { Pista } from './pistes.js';

const MAPAS = { sitges, montserrat, nuria, tarragona };
const MAX = MOVIL ? 165 : 340; // la extincion total debe ser posible en una carrera
export function layout(ctx, names) {
  const R = rng(20770), out = [], { sample, wrapS, project, START_S } = T, obst = ctx.props?.obstacles ?? [], q = {}, ray = new ctx.RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  if (ABISMO && ctx.physics) { const W = ctx.physics, dt = W.timestep; W.timestep = 1e-6; W.step(); W.timestep = dt; } // hasta el primer paso los rayos no ven nada
  const L = (z) => wrapS(z[1] - z[0]), rnd = (a, b) => a + R() * (b - a);
  const MIX = Object.fromEntries(Object.entries(MAPAS[T.MAPA].MIX).map(([k, w]) => [k, Array.isArray(w) ? w : names.map((n) => w[n] ?? 0)])), pick = (mix) => { const w = MIX[mix]; let t = R() * w.reduce((a, b) => a + b); for (let i = 0; i < w.length; i++) if ((t -= w[i]) < 0) return i; return 0; };
  /** Montana: suelo firme alrededor, sin escalon ni cuesta fuerte, lejos del quitamiedos y con algo solido debajo de los pies. */
  const rails = ctx.terrain?.rails ?? [], firme = (x, z, y) => {
    for (let i = 0; i < 8; i++) if (Math.abs(groundY(x + Math.cos(i * 0.785) * 1.1, z + Math.sin(i * 0.785) * 1.1) - y) > 0.62) return false;
    const a = Math.abs(q.lat) - q.hw; if (q.dist < q.hw + 9 && a > 0.75 && rails.some((r) => r.side === (q.lat < 0 ? -1 : 1) && q.s > r.a - 1 && q.s < r.b + 1)) return false;
    ray.origin.x = x; ray.origin.y = y + 0.9; ray.origin.z = z; const h = ctx.physics?.castRay?.(ray, 1.5, true); return !ctx.physics || (h ? Math.abs(h.timeOfImpact - 0.9) < 0.22 : T.terraceAt(x, z, q) > 0); // de lo construido basta con saber su cota
  };
  const free = (x, z) => {
    const y = groundY(x, z); if (y < 0.25) return false; project(x, z, q); const ds = wrapS(q.s - START_S + 75); if (ds < 95 && Math.abs(q.lat) < q.hw + 0.5) return false; // parrilla despejada
    for (const o of obst) if (pushOut(o, x, z, 0.5)) return false;
    if (ABISMO && !firme(x, z, y)) return false;
    const alto = ABISMO && Math.abs(q.lat) < q.hw ? 2.4 : 14; // en la calzada, bajo la boveda o el arco, solo estorba lo que toca la cabeza
    ray.origin.x = x; ray.origin.y = y + alto; ray.origin.z = z; const h = ctx.physics?.castRay?.(ray, alto - 0.8, true); return !h; // ni dentro de casas ni sobre toldos
  };
  const crowded = (x, z) => out.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 1.21);
  /** Sorteo de tipo que evita repetir el de alguien pegado (tres intentos). */
  const fresh = (mix, x, z) => { let k = pick(mix); for (let t = 0; t < 3 && out.some((p) => p.kind === k && (p.x - x) ** 2 + (p.z - z) ** 2 < 6); t++) k = pick(mix); return k; };
  /** Grupo de n alrededor de (cx, cz); ok filtra posiciones. */
  const group = (cx, cz, n, r, mix, o = {}) => {
    const g = { x: cx, z: cz, r: r + (o.suelto ?? 3) }, k0 = typeof o.kind === 'string' ? names.indexOf(o.kind) : o.kind ?? -1;
    for (let i = 0; i < n; i++) for (let t = 0; t < 14; t++) {
      const a = R() * 6.283, d = r * Math.sqrt(R()), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (o.ok && !o.ok(x, z)) continue; if (!free(x, z)) continue; if (crowded(x, z)) continue;
      out.push({ x, z, kind: k0 >= 0 ? k0 : fresh(mix, x, z), group: g, cross: o.cross, ...(o.each ?? {}) }); break;
    }
  };
  const lane = (s, lat, n, r, mix, o) => { const p = sample(s, lat); group(p.x, p.z, n, r, mix, o); };
  const sideOnly = (x, z) => { project(x, z, q); const a = Math.abs(q.lat), sw = T.sidewalk(q.s)[q.lat < 0 ? 0 : 1]; return a > q.hw + 0.4 && a < q.hw + sw - 0.4; };

  MAPAS[T.MAPA].reparto({ ctx, T, R, rnd, L, q, out, free, crowded, fresh, group, lane, sideOnly, names });
  // pistas de esqui: su gente no se aclara con el tope de poblacion
  for (const def of MAPAS[T.MAPA].pistes?.(T) ?? []) {
    const P = new Pista(def, groundY, MOVIL, CLIP), g = { x: def.punts[0][0], z: def.punts[0][1], r: 4 };
    for (let i = 0; i < P.n; i++) out.push({ x: g.x, z: g.z, kind: Math.max(0, names.indexOf(i === 0 && def.guia ? def.guia : def.kinds[i % def.kinds.length])), group: g, keep: true, pista: P, lloc: i });
  }
  // rampas: comite de bienvenida delante y zona de caida
  const ramps = ctx.props?.ramps ?? []; for (const r of ramps.slice(0, 8)) { const h = r.heading ?? r.rot ?? 0, x = r.x ?? r.position?.x, z = r.z ?? r.position?.z; if (!Number.isFinite(x) || !Number.isFinite(z)) continue; for (const d of [-8, (r.length ?? 8) + 13]) group(x + Math.sin(h) * d, z + Math.cos(h) * d, 4, 2.6, MAPAS[T.MAPA].RAMPAS, { each: { keep: true } }); }
  return aclara(out, MAX, (p) => !p.keep && !p.cross); // tope de poblacion: se aclara por igual lo que no es cebra ni rampa
}
function aclara(out, tope, sobra) { const spare = out.filter(sobra), over = out.length - tope; if (over <= 0) return out; const drop = new Set(); for (let i = 0; i < over; i++) drop.add(spare[(i * spare.length / over) | 0]); return out.filter((p) => !drop.has(p)); }

/**
 * Reparto de una sala: el mismo en todos los aparatos. No se sortea al cargar, porque en un telefono salen otros y porque bastaria un decimal distinto entre
 * navegadores para que ya no casaran: es el de un ordenador, guardado en net/horda/<mapa>.json (tools/horda.py). movil: en la sala hay un telefono y ha de caberle.
 */
export function deSala({ tipus, grups, gent }, names, movil) {
  const G = grups.map(([x, z, r]) => ({ x, z, r })), P = new Map((MAPAS[T.MAPA].pistes?.(T) ?? []).map((def) => [def.id, new Pista(def, groundY, movil, CLIP)])), out = [];
  for (const [k, x, z, g, mes] of gent) { const p = { ...mes, x, z, kind: Math.max(0, names.indexOf(tipus[k])), group: G[g] }; if (p.pista && !(p.lloc < (p.pista = P.get(p.pista))?.n)) continue; out.push(p); }
  return movil ? aclara(out, 165, (p) => !p.pista && !p.posa && !p.cross && !p.fila) : out;
}
/** El reparto de este aparato, listo para guardar. */
export function perGuardar(spots, names) {
  const grups = [], G = new Map(), n = (v, k = 100) => Math.round(v * k) / k, net = (v) => (typeof v === 'number' ? n(v, 1000) : Array.isArray(v) ? v.map(net) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, u]) => [k, net(u)])) : v);
  return { tipus: names, grups, gent: spots.map(({ x, z, kind, group: g, pista, ...o }) => { if (!G.has(g)) { G.set(g, grups.length); grups.push([n(g.x), n(g.z), n(g.r)]); } const mes = net({ ...o, pista: pista?.id }); for (const k in mes) if (mes[k] === undefined) delete mes[k]; return [kind, n(x), n(z), G.get(g), ...(Object.keys(mes).length ? [mes] : [])]; }) };
}
