// Sitges: paseo maritimo, puente sobre la bahia, cabo, tunel, pueblo blanco y la Punta con la iglesia.
// Definicion de mapa para core/track.js (ver docs/CONTRATO.md, "Mapas"). JS puro.
import { fbm, clamp, lerp, smoothstep } from '../noise.js';

/** x, y, z, semiancho de calzada */
const CP = [
  [-330, 3.2, -33, 8], [-190, 3.2, -26, 8], [-40, 3.2, -34, 8], [110, 3.3, -25, 8], [240, 3.8, -28, 8],
  [345, 6.0, 2, 7], [430, 9.0, 52, 6.5], [530, 11.5, 86, 6.5], [622, 15, 62, 6.5],
  [676, 21, -22, 6.5], [664, 28, -122, 6.5], [582, 34, -206, 6.5], [462, 38, -250, 6.5],
  [325, 35, -262, 6.5], [196, 27, -226, 6.5], [88, 20, -172, 6], [-34, 15.5, -178, 6], [-160, 13, -214, 6],
  [-292, 12, -206, 6], [-400, 11, -246, 6.5], [-508, 9, -222, 6.5], [-570, 6.2, -140, 7], [-530, 4.0, -64, 7.5], [-440, 3.3, -40, 8],
];

export default {
  id: 'sitges', mar: true, CP,
  BOUNDS: { minX: -820, maxX: 900, minZ: -520, maxZ: 420 },
  /** Direccion hacia el sol: a poniente sobre el mar, da de lleno en la fachada de la iglesia. */
  sol: [-0.55, 0.34, 0.76],
  /** Terreno horneado (terrain/bake.mjs, bake_movil.mjs) y filas del relieve que se guardan: mas alla solo hay mar. */
  horneado: { FILE: 'mundo.bin', LIGHT: 'movil/suelo.bin' }, filas: 660,
  /** Tramo entre fachadas al sol: su rebote calido aclara la calle (render/atmosphere.js). */
  fachadas: 'pueblo',
  /** Aceras [zona, ancho izquierdo, ancho derecho] y pasos de cebra (s). */
  aceras: [['paseo', 5, 7], ['pueblo', 3, 3], ['puente', 1.6, 1.6], ['tunel', 1.4, 1.4]],
  pasos: [118, 262, 418, 560, 1868, 1990, 2130],
  /** Meta: punto del paseo. */
  start: [-300, -31],
  zones: (sNear) => ({
    paseo: [sNear(-440, -40), sNear(285, -20)],       // paseo maritimo: recta de playa
    puente: [sNear(352, 5), sNear(588, 80)],          // puente sobre la bahia
    cabo: [sNear(588, 80), sNear(672, -60)],          // cabo rocoso con acantilado
    subida: [sNear(672, -60), sNear(470, -249)],
    tunel: [sNear(440, -254), sNear(285, -256)],      // tunel bajo la colina
    bajada: [sNear(285, -256), sNear(100, -176)],
    pueblo: [sNear(100, -176), sNear(-300, -207)],    // calle del pueblo blanco
    curvas: [sNear(-300, -207), sNear(-440, -40)],
  }),
  create,
};

/** E: motor del trazado (sample, project, ZONES, inRange, heightAt, normalAt...). Devuelve el terreno propio de este mapa. */
function create(E) {
  const { ZONES, inRange, project, heightAt, normalAt } = E;
  /** Costa: z de la orilla (altura natural 0) para cada x. Tierra en z < coastZ(x). */
  function coastZ(x) {
    return 44 + 9 * Math.sin(x / 95 + 0.6) + 5 * Math.sin(x / 41)
      - 88 * Math.exp(-(((x - 440) / 62) ** 2))   // bahia que cruza el puente
      + 100 * Math.exp(-(((x - 655) / 88) ** 2))  // cabo rocoso
      + 30 * Math.exp(-(((x - 276) / 72) ** 4))   // la Punta, con la iglesia encima
      + 60 * smoothstep(-520, -700, x);           // punta oeste
  }

  /** Orilla de roca (1) o de arena (0). */
  const rockyShore = (x) => clamp(smoothstep(530, 600, x) + smoothstep(-590, -670, x) + smoothstep(237, 247, x) * smoothstep(374, 354, x), 0, 1);
  // ---------------------------------------------------------------- terreno
  /** La Punta de Sitges: cerro de roca con un suelo construido encima (plaza de la iglesia, calle de bajada, Maricel). Las medidas
   *  las comparten el terreno, los muros (props/sitges.js) y los modelos, que tienen su origen en el centro de la fachada. */
  const PUNTA = {
    F: 11.6, x0: 262, x1: 352, z1: 64,                                        // cota del suelo y caras exteriores de los muros
    church: { x: 276, z: 40 },                                                // centro de la fachada, que mira a -X
    stair: { x0: 235, x1: 262, z0: 47, z1: 54, y: 2.7 },                      // escalinata: de la playa a la plaza
    /** Eje de la calle que baja a la carretera, con 4,2 m a cada lado. */
    street: [[296, 19], [312, 22], [322, 21], [331, 15.5], [338, 9.5], [343, 5]], half: 4.2, down: [17, 48, 5.95],
    row: (s) => (inRange(s, ZONES.paseo) ? 15.5 : 12.5),                      // lateral de las casas que dan la espalda a la calle
  };
  /** Espigones de la playa: x, y hasta donde entran en el mar. */
  const GROYNES = [[-318, 30], [-118, 32], [62, 31]];
  const box2 = (x, z, x0, x1, z0, z1, r) => { const a = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, b = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + r; return r - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(0, Math.max(a, b)); }; // > 0 dentro
  const inPunta = (x, z) => x > 208 && x < 372 && z > -14 && z < 92;
  const mound = (d, top) => lerp(-9, top, smoothstep(-10, 8, d));
  /** Distancia (m, > 0 dentro) al borde de la roca de la Punta. */
  function puntaRock(x, z) {
    if (!inPunta(x, z)) return -99; const n = 2.6 * fbm(x / 11, z / 11, 3, 17);
    return n + Math.max(box2(x, z, 272, 357, 40, 73, 11), box2(x, z, 326, 358, 21, 73, 10), box2(x, z, 241, 300, 57.5, 75, 8) - 0.6);
  }
  const _s = { d: 0, l: 0, n: false };
  /** Calle de la Punta: distancia al eje, metros recorridos hasta el punto mas cercano y si cae del lado de la carretera (n). */
  function streetAt(x, z) {
    const L = PUNTA.street; let m = 1e9, l = 0, run = 0;
    for (let i = 0; i < L.length - 1; i++) { const [a, b] = L[i], u = L[i + 1][0] - a, v = L[i + 1][1] - b, n = Math.hypot(u, v), t = clamp(((x - a) * u + (z - b) * v) / (n * n), 0, 1), d = Math.hypot(x - a - u * t, z - b - v * t); if (d < m) { m = d; l = run + n * t; _s.n = u * (z - b) - v * (x - a) < 0; } run += n; }
    _s.d = m; _s.l = l; return _s;
  }
  /** Cota de la calle a l metros de su principio: llana hasta detras del abside y luego en cuesta, con los extremos redondeados. */
  function streetY(l) { const [a, b, y] = PUNTA.down, t = clamp((l - a) / (b - a), 0, 1), q = 0.2, k = 1 / (1 - q); return lerp(PUNTA.F, y, t < q ? (k * t * t) / (2 * q) : t > 1 - q ? 1 - (k * (1 - t) ** 2) / (2 * q) : k * (t - q / 2)); }
  /** Suelo construido sobre la Punta: su cota en (x, z), o NaN fuera. p = project(x, z). */
  function terraceAt(x, z, p) {
    const { F, x0, x1, z1, stair: e } = PUNTA; if (!inPunta(x, z)) return NaN;
    if (z >= e.z0 + 1 && z <= e.z1 - 1 && x >= e.x0 && x < x0) return lerp(e.y, F, (x - e.x0) / (e.x1 - e.x0)) - 0.35; // debajo de los peldaños
    if (x >= x0 - 38 && x <= e.x0 && z >= e.z0 - 3 && z <= e.z1 + 3 && x >= e.x0 - 11) return e.y;                    // rellano al pie
    const south = x > 324 ? 61 : z1 - 1; // desde Maricel, las casas caen a plomo sobre la roca
    const main = x >= x0 + (z >= e.z0 && z <= e.z1 ? 0 : 1) && x <= x1 - 1 && z <= south;
    if (main && z >= 29) return F;
    const back = p.lat >= PUNTA.row(p.s) + 9.8 && p.lat < 90; // detras de las casas de la carretera
    if (main && back && x <= 314 && (p.s < 652.9 || streetAt(x, z).d <= PUNTA.half + 0.7 || !_s.n)) return F; // pasada la ultima casa, el borde es el de la calle
    if (x > 310 && x <= x1 + 1 && z <= 30 && p.lat > p.hw + 3) { const q = streetAt(x, z); if (q.d <= PUNTA.half + (q.n ? 0.7 : 0) || (!q.n && x > 314)) return streetY(q.l); }
    return NaN;
  }
  /** Acera de la Punta: entre la carretera y las casas o el muro de la calle, a cota de calzada. 0..1 */
  function apron(x, z, p) { return p.lat > 0 && p.lat < 30 && p.s > 606 && p.s < 688 && inPunta(x, z) && (p.lat < p.hw + 3.2 || streetAt(x, z).n) ? smoothstep(606, 616, p.s) * (1 - smoothstep(684, 688, p.s)) : 0; }
  /** Obra y roca con cantos: ahi la malla del suelo baja a celdas de 1 m y no se mezcla con el relieve horneado. 0..1 */
  function detailAt(x, z) {
    if (inPunta(x, z)) return 1; const d = coastZ(x) - z; if (d > 12) return 0;
    for (const [gx, len] of GROYNES) if (Math.abs(x - gx) < 14 && d > -len - 16) return 1; return 0;
  }
  /** El terreno h, con lo construido de la Punta encima. Los bordes son escalones de 1 m: los tapan los muros. */
  function terrace(x, z, h, p) {
    if (!inPunta(x, z)) return h; const y = terraceAt(x, z, p), k = apron(x, z, p); if (k) h = Math.max(h, lerp(h, p.y - 0.02, k));
    if (y === y) return lerp(y, p.s > 616 && p.s < 688 ? Math.max(h, p.y - 0.02) : h, 1 - smoothstep(p.hw + 2.6, p.hw + 7, p.dist));
    const e = PUNTA.stair, dx = Math.max(e.x0 - 11 - x, 0, x - e.x0), dz = Math.max(e.z0 - 3 - z, 0, z - e.z1 - 3); h = Math.max(h, e.y - 0.24 * Math.hypot(dx, dz)); // la arena sube hasta el rellano
    if (x > 312 && z < 32 && !k) { const q = streetAt(x, z), d = Math.min(q.d - PUNTA.half, x > x1a ? Math.hypot(x - x1a, Math.max(0, 14 - z)) : 1e9); h = Math.max(h, streetY(q.l) - 1.05 * Math.max(0, d)); } // taludes de la calle
    return h;
  }
  const x1a = PUNTA.x1 + 1;
  const gauss = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
  /** Altura del terreno SIN la carretera (la colina del tunel esta entera). */
  function naturalHeight(x, z) {
    const d = coastZ(x) - z; // >0 tierra adentro
    const cape = smoothstep(530, 610, x) + smoothstep(-590, -690, x) * 0.7; // zonas rocosas
    if (d < 0) {
      const beach = -13 * (1 - Math.exp(d / 95)) - 0.012 * -d, cliff = -14 * (1 - Math.exp(d / 14));
      let sea = lerp(beach, cliff, clamp(cape, 0, 1)) + fbm(x / 26, z / 26, 3, 5) * 0.35 * smoothstep(0, -25, d);
      for (const [gx, len] of GROYNES) if (Math.abs(x - gx) < 14) sea = Math.max(sea, 0.9 - 0.85 * Math.max(0, Math.hypot(x - gx, Math.max(0, -d - len)) - 2.2)); // escollera
      return rockUp(x, z, sea);
    }
    let beach = 2.6 * (1 - Math.exp(-d / 30)) + 0.1 * fbm(x / 9, z / 9, 3, 9) * smoothstep(6, 30, d); // arena suave
    beach += smoothstep(66, 110, d) * 1.0;
    const inl = smoothstep(95, 330, d);
    beach += inl * 12 + inl * 9 * (fbm(x / 120, z / 120, 4, 2) + 0.35);
    // sierra al norte: cierra el mapa
    beach += smoothstep(-275, -480, z) * (95 + 55 * fbm(x / 140, z / 140, 5, 21));
    // cabo rocoso con acantilado y cierres laterales este / oeste
    const rock = 13 * smoothstep(0, 24, d) + 9 * smoothstep(24, 110, d) + 4.5 * fbm(x / 32, z / 32, 4, 33) * smoothstep(4, 40, d);
    let h = lerp(beach, Math.max(beach, rock), clamp(cape, 0, 1));
    h += gauss(x, z, 378, -262, 105, 62) * 50;                                  // colina del tunel
    h += smoothstep(700, 860, x) * smoothstep(0, 60, d) * (55 + 30 * fbm(x / 90, z / 90, 4, 41));
    h += smoothstep(-620, -760, x) * smoothstep(0, 60, d) * (45 + 25 * fbm(x / 90, z / 90, 4, 43));
    return rockUp(x, z, h);
  }
  function rockUp(x, z, h) { const d = puntaRock(x, z); return d < -12 ? h : Math.max(h, mound(d, 6.4 - 1.9 * smoothstep(272, 258, x)) + 0.7 * fbm(x / 6, z / 6, 3, 23) * smoothstep(-8, 0, d)); }
  /** Ancho (m) de acera/paseo a cada lado, fuera de la calzada: [izquierda, derecha]. */
  function sidewalk(s) {
    if (inRange(s, ZONES.paseo)) return [5, 7];
    if (inRange(s, ZONES.pueblo)) return [3, 3];
    if (inRange(s, ZONES.puente)) return [1.6, 1.6];
    if (inRange(s, ZONES.tunel)) return [1.4, 1.4];
    return [0, 0];
  }
  const _q = {};
  /** Tipo de superficie del SUELO en (x,z): clave de SURFACES. */
  function surfaceAt(x, z) {
    const p = project(x, z, _q), a = Math.abs(p.lat);
    if (p.dist < p.hw + 12) {
      if (a <= p.hw) return 'asphalt';
      const sw = sidewalk(p.s)[p.lat < 0 ? 0 : 1];
      if (sw && a <= p.hw + sw) return 'paving';
      if (!sw && a <= p.hw + 0.6) return 'curb';
    }
    if (terraceAt(x, z, p) > 0) return 'paving';
    const h = heightAt(x, z), d = coastZ(x) - z;
    if (h < -0.25) return 'water';
    const rocky = x > 575 || x < -650 || puntaRock(x, z) > -3;
    if (h < 0.55 && !rocky) return 'wetSand';
    if (d < 78 && !rocky) return 'sand';
    const n = normalAt(x, z, {}, 1.5);
    if (n.y < 0.8) return 'rock';
    if (rocky && d < 40) return 'rock';
    if (p.dist < p.hw + 4) return 'dirt';
    return fbm(x / 30, z / 30, 3, 77) > 0.12 ? 'dirt' : 'grass';
  }
  return { coastZ, rockyShore, PUNTA, GROYNES, puntaRock, streetAt, streetY, terraceAt, apron, detailAt, terrace, naturalHeight, sidewalk, surfaceAt };
}
