// Via de la costa: carriles y traviesas, catenaria, estacion de poniente, farolas del viaducto y el tren regional que va y viene del tunel.
// Eje, boca y solares salen de LLOC (core/mapas/tarragona.js); el balasto, los muros y los puentes, de la obra; el tren y su horario, de props/tren.js.
import * as THREE from 'three';
import { MOVIL } from '../../../core/device.js';
import { RANGE } from '../instancer.js';
import { LAYER as C } from '../assets.js';
import { VIENTO } from '../kit.js';
import { Landmarks } from '../landmarks.js';
import { trenTarragona } from '../tren.js';
import { clamp } from '../../../core/noise.js';
import { DAUS } from '../../terrain/obra_tarragona_pont_viaducte.js';
import { estret } from '../../terrain/obra_tarragona_via_ferm.js';

Object.assign(RANGE, { tg_tren_cap: [75, 1700, 170], tg_tren_mig: [75, 1700, 170], tg_via: [30, 460, 0], tg_via_pont: [30, 460, 0], tg_cat: [48, 620, 70], tg_estacio: [150, 3000, 0], ta_via_fanal: [40, 420, 60] });

/** Farolas: en los dados del pretil del viaducto, al tresbolillo. */
const FANALS = DAUS;

export function via(k, ctx) {
  const tren = trenTarragona(ctx), M = k.field.assets.models; if (!M.tg_via) return tren; // sin modelos (glb a medio hacer) el tren sigue corriendo
  const L = k.T.LLOC, FI = L.viaBoca + 7, put = (kind, l, o = {}) => { const p = L.viaAt(l), a = L.viaAt(l - 1), b = L.viaAt(l + 1); return k.field.add(kind, p.x, p.y, p.z, { ry: Math.atan2(p.tx, p.tz) + (o.gir ?? 0), rx: o.pla ? 0 : -Math.atan2(b.y - a.y, 2) * Math.cos(o.gir ?? 0), ...o }); };
  const n = Math.round(FI / 4), q = FI / n; for (let j = 0; j < n; j++) put(estret((j + 0.5) * q) ? 'tg_via_pont' : 'tg_via', (j + 0.5) * q, { s: [1, 1, (q / 4) * 1.004] });
  for (let l = 0; l < FI; l += 5) { const p = L.viaAt(l); k.take(p.x, p.z, 4.2); }
  catenaria(k, L, put, FI); vagons(tren); estacio(k, L); forti(k, L);
  const T = k.T, hi = M.ta_via_fanal; if (hi) FANALS.forEach((s, i) => { const side = i % 2 ? 1 : -1, c = T.sample(s, 0, {}), p = T.sample(s, side * (c.hw + 1.89), {}); k.field.add('ta_via_fanal', p.x, p.y + 1.45, p.z, { ry: Math.atan2(-p.rx * side, -p.rz * side) }); });
  return tren;
}

/** Postes del lado de la montana, fuera de los puentes; el hilo sigue el eje mas que la cuerda, que en la curva se saldria de la via. */
function catenaria(k, L, put, FI) {
  const T = k.T, _q = {}, lluny = (l) => { const v = L.viaAt(l), d = L.drecera(v.x, v.z), p = T.project(v.x, v.z, _q); return !(d && d.d < 4) && p.dist > p.hw + 7.5; };
  const sostre = (x, z) => { const p = T.project(x, z, _q); return T.inRange(p.s, T.ZONES.puente, 6) ? 5.05 + 0.11 * Math.max(0, p.dist - p.hw - 2.6) : 9; }; // bajo el arco del viaducto el sustentador baja hasta casi tocar el hilo
  const pals = [6]; while (pals.at(-1) < L.viaBoca - 30) { let l = pals.at(-1) + clamp(3.2 / Math.sqrt(Math.abs(L.viaAt(pals.at(-1) + 18).k) + 1e-6) * 1.6, 24, 40); while (!lluny(l)) l += 1; pals.push(Math.min(l, L.viaBoca - 14)); }
  pals.forEach((l) => { put('tg_cat', l, { gir: Math.PI, pla: true }); const p = L.viaAt(l); k.take(p.x + p.tz * 2.7, p.z - p.tx * 2.7, 1.2); });
  pals.push(FI - 1); const cob = [0.10, 0.085, 0.07], r = MOVIL ? 0.03 : 0.018;
  for (let i = 1; i < pals.length; i++) {
    const [a, b] = [pals[i - 1], pals[i]], n = Math.max(2, Math.round((b - a) / (MOVIL ? 9 : 6))), A = L.viaAt(a), B = L.viaAt(b); let pc = null, ps = null;
    for (let j = 0; j <= n; j++) {
      const t = j / n, p = L.viaAt(a + (b - a) * t), w = 0.35, x = p.x + (A.x + (B.x - A.x) * t - p.x) * w, z = p.z + (A.z + (B.z - A.z) * t - p.z) * w, s = 4 * t * (1 - t), fi = i === pals.length - 1, c = [x, p.y + 4.93, z], q = [x, p.y + Math.min(6.32 - 0.62 * s - (fi ? 0.85 * t : 0), sostre(x, z)), z];
      if (pc) { k.deco.cable(pc, c, 0, r, C.matte, cob, 1); k.deco.cable(ps, q, 0, r, C.matte, cob, 1); } if (!MOVIL && j && j < n) k.deco.cable(c, q, 0, 0.010, C.matte, cob, 1); pc = c; ps = q;
    }
  }
}

function vagons(tren) {
  const q = new THREE.Quaternion(), M = new THREE.Matrix4(), gir = new THREE.Quaternion(0, 1, 0, 0), un = new THREE.Vector3(1, 1, 1), n = tren.vagons.length;
  tren.vagons.forEach((w, i) => Landmarks.actual?.mou(i && i < n - 1 ? 'tg_tren_mig' : 'tg_tren_cap', (t, m) => { q.copy(w.quaternion); if (i === n - 1) q.multiply(gir); M.compose(w.position, q, un); m.set(M.elements); })); // el de cola, con el morro hacia el otro lado
}

/** El forti se ve desde la salida: senyera en alto y, delante, ladera sin pinos (entre los sitios guardados aun cabe la mata baja). */
function forti(k, L) {
  const f = L.FORTI; if (!f) return; k.field.add('flagpole', f.x - f.ux * 11 + f.uz * 6, f.y + 6.5, f.z - f.uz * 11 - f.ux * 6, { ry: VIENTO, a: 4, s: 1.7 });
  for (let d = 14; d < 96; d += 5.5) for (let w = -12 - d * 0.16; w <= 12 + d * 0.16; w += 5.5) k.take(f.x - f.ux * w - d * 0.966, f.z - f.uz * w - d * 0.26, 2.0);
}

function estacio(k, L) {
  const e = L.ESTACIO; if (!e) return; const v = L.via(e.x, e.z), p = L.viaAt(v.l), ry = Math.atan2(-p.tz * v.side, p.tx * v.side); // de cara al anden
  k.field.add('tg_estacio', e.x, e.y ?? k.ground(e.x, e.z), e.z, { ry, cell: 'tg_estacio' }); for (let u = -20; u <= 20; u += 5) for (const d of [-3, 3]) k.take(e.x + p.tx * u - p.tz * d, e.z + p.tz * u + p.tx * d, 3.4);
}
