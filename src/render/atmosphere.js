// Modelo de atmosfera compartido por el cielo horneado, la niebla de los materiales y el color del sol.
// Todo se resuelve al arrancar: la niebla queda como constantes GLSL, asi que no necesita uniforms por material.
import * as track from '../core/track.js';
import { LOOK_MAPA } from '../core/mapas/look.js';

export const LOOK = {
  // Atmosfera
  rayleigh: [5.802e-6, 13.558e-6, 33.1e-6],
  mie: 9e-6, mieG: 0.79,
  ozone: [0.65e-6, 1.881e-6, 0.085e-6],
  /** Masa de aire efectiva para el color del sol: mas roja que la real a 19 grados (direccion de arte: hora dorada). */
  sunAirmass: 6.2,
  /** Irradiancia solar fuera de la atmosfera (unidades del juego). */
  sunE: 21,
  // Calima a ras de mar. base: cota desde la que se aclara con la altura (mas abajo, densidad constante)
  haze: 0.00036, hazeH: 95, hazeBase: 0.00006, hazeTint: [0.86, 0.98, 1.14], base: 0,
  // Gradacion del cielo: horizonte hacia el sol y al lado contrario, cenit y banda intermedia lejos del sol
  cieloSol: [1.24, 0.98, 0.74], cieloContra: [1.20, 0.92, 0.90], cieloCenit: [0.80, 0.95, 1.12], cieloBanda: [1.13, 0.90, 1.06],
  /** Umbral de cobertura de los cumulos (mas alto, menos nubes), fuerza de los cirros y siluetas de sierra pintadas en el horizonte. */
  cumulos: 0.47, cirros: 0.55, sierras: null,
  /** Luz de entorno sobre los materiales: cuanto se agrisa, hacia que tono y ganancia. */
  ambiente: { gris: 0.30, tono: [1.10, 1.0, 0.90], k: 1.10 },
  /** Albedo del suelo que devuelve luz desde abajo. */
  suelo: [0.36, 0.30, 0.225],
  /** Haces de sol: cota desde la que se aclaran, espesor (m) y fuerza. */
  haces: { base: 0, h: 26, k: 2.2 },
  exposicion: 0.52, blancos: [0.955, 1.0, 1.085],
  ...LOOK_MAPA,
};

export const f = (x) => { const s = Number(x).toPrecision(7); return /[.e]/.test(s) ? s : s + '.0'; };
export const v3 = (a) => `vec3(${f(a[0])}, ${f(a[1])}, ${f(a[2])})`;

/** Transmitancia del sol hasta el suelo con la masa de aire artistica. */
export function sunTransmittance(am = LOOK.sunAirmass) {
  return [0, 1, 2].map((i) => Math.exp(-am * (LOOK.rayleigh[i] * 8000 + LOOK.mie * 0.35 * 1200 + LOOK.ozone[i] * 15000)));
}

/** GLSL de dispersion atmosferica para el horneado (integracion numerica; no usar en tiempo real). */
export const skyBakeGLSL = (sunDir) => /* glsl */`
const vec3 SUN = ${v3([sunDir.x, sunDir.y, sunDir.z])};
const vec3 bR = ${v3(LOOK.rayleigh)}; const float bM = ${f(LOOK.mie)}; const vec3 bO = ${v3(LOOK.ozone)};
const float RG = 6360e3, RT = 6440e3; const float SUN_E = ${f(LOOK.sunE)};
const vec3 SUN_T = ${v3(sunTransmittance())};
float hg(float mu, float g){ float g2 = g*g; return (1.0-g2) / (12.566370614 * pow(max(1e-4, 1.0+g2-2.0*g*mu), 1.5)); }
float phR(float mu){ return 0.0596831 * (1.0 + mu*mu); }
float sph(vec3 o, vec3 d, float r){ float b = dot(o,d), c = dot(o,o)-r*r, h = b*b-c; return h < 0.0 ? -1.0 : -b + sqrt(h); }
// transmitancia del sol a la altura h: interpola la masa de aire artistica
vec3 sunT(float h){
  float a = exp(-h/8000.0), m = exp(-h/1200.0);
  return exp(-${f(LOOK.sunAirmass)} * (bR*8000.0*a + bM*0.35*1200.0*m + bO*15000.0*exp(-max(0.0,h-25000.0)/8000.0)));
}
vec3 skyScatter(vec3 dir){
  dir.y = max(dir.y, 0.004); dir = normalize(dir);
  vec3 o = vec3(0.0, RG + 20.0, 0.0); float L = sph(o, dir, RT); float mu = dot(dir, SUN);
  vec3 T = vec3(1.0), sum = vec3(0.0); float prev = 0.0;
  for (int i = 0; i < 48; i++) {
    float x = (float(i)+1.0)/48.0, t = L*x*x*x, dt = t - prev, tm = (t+prev)*0.5; prev = t;
    float h = max(0.0, length(o + dir*tm) - RG);
    float dR = exp(-h/8000.0), dM = exp(-h/1200.0), dO = max(0.0, 1.0-abs(h-25000.0)/15000.0);
    vec3 ext = bR*dR + vec3(bM*1.1*dM) + bO*dO;
    vec3 st = sunT(h);
    vec3 sR = bR*dR, sM = vec3(bM*dM);
    // simple + aproximacion isotropa de dispersion multiple (la que da color a la parte opuesta al sol)
    vec3 S = st * (sR*phR(mu) + sM*(0.82*hg(mu, ${f(LOOK.mieG)}) + 0.18*hg(mu, 0.2)));
    S += (sR + sM) * mix(st, vec3(dot(st, vec3(0.33))), 0.35) * 0.055 * vec3(0.9, 1.0, 1.25);
    vec3 st1 = exp(-ext*dt);
    sum += T * (S - S*st1) / max(ext, vec3(1e-9)); T *= st1;
  }
  // gradacion del cielo: horizonte ambar (rosado en el lado opuesto al sol) y cenit azul profundo
  float up = smoothstep(0.0, 0.42, dir.y), anti = smoothstep(0.35, -0.7, mu);
  vec3 tint = mix(mix(${v3(LOOK.cieloSol)}, ${v3(LOOK.cieloContra)}, anti), ${v3(LOOK.cieloCenit)}, up);
  tint *= mix(vec3(1.0), ${v3(LOOK.cieloBanda)}, smoothstep(0.01, 0.07, dir.y) * smoothstep(0.42, 0.10, dir.y) * smoothstep(0.92, 0.35, mu)); // banda rosada
  return sum * SUN_E * tint;
}
`;

/** Ajusta el color del horizonte (muestras {mu, rgb}) a una base suave por minimos cuadrados. */
export function fitHorizon(samples) {
  const hg = (mu, g) => (1 - g * g) / Math.pow(1 + g * g - 2 * g * mu, 1.5);
  const basis = (mu) => [1, mu, mu * mu, hg(mu, 0.5) * 0.2, hg(mu, 0.8) * 0.05];
  const n = 5, out = [[], [], []];
  for (let c = 0; c < 3; c++) {
    const A = Array.from({ length: n }, () => new Array(n + 1).fill(0));
    for (const s of samples) { const b = basis(s.mu); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += b[i] * b[j]; A[i][n] += b[i] * s.rgb[c]; } }
    for (let i = 0; i < n; i++) A[i][i] += 1e-6 * samples.length;
    for (let i = 0; i < n; i++) { // Gauss
      let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
      [A[i], A[p]] = [A[p], A[i]];
      for (let k = 0; k < n; k++) if (k !== i) { const m = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= m * A[i][j]; }
    }
    for (let i = 0; i < n; i++) out[c][i] = A[i][n] / A[i][i];
  }
  return [0, 1, 2, 3, 4].map((i) => [out[0][i], out[1][i], out[2][i]]);
}

/** Eje de una zona del circuito en K tramos rectos: puntos y caja. */
function axis([a, b], K) {
  const len = track.wrapS(b - a), p = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i <= K; i++) { const q = track.sample(a + (len * i) / K); p.push(q); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
  return { K, len, p, x0, x1, z0, z1 };
}
/** GLSL comun: fuera de la caja sale con `out0`; dentro deja best (m al eje), u (0..1 a lo largo) e y (altura del eje). */
const axisGLSL = ({ K, p, x0, x1, z0, z1 }, px, pz, out0) => /* glsl */`
  if (p.x < ${f(x0 - px)} || p.x > ${f(x1 + px)} || p.z < ${f(z0 - pz)} || p.z > ${f(z1 + pz)}) return ${out0};
  vec3 q[${K + 1}] = vec3[${K + 1}](${p.map((q) => v3([q.x, q.y, q.z])).join(',')});
  float best = 1e9, u = 0.0, y = 0.0;
  for (int i = 0; i < ${K}; i++) {
    vec2 ab = q[i+1].xz - q[i].xz; float t = clamp(dot(p.xz-q[i].xz, ab)/dot(ab,ab), 0.0, 1.0);
    float d = distance(p.xz, q[i].xz + ab*t); if (d < best) { best = d; u = (float(i)+t) / ${f(K)}; y = mix(q[i].y, q[i+1].y, t); }
  }`;

/** El tunel no ve el cielo: visibilidad analitica a lo largo de su eje (constantes sacadas del circuito). */
function tunnelGLSL() {
  const v = track.DEF.volta, r = v ? Math.max(track.sample(track.ZONES.tunel[0] + 9).hw, track.sample(track.ZONES.tunel[1] - 9).hw) + v.half + 1.2 : 0; // boveda propia: su ancho y su alto
  const A = axis(track.ZONES.tunel, 6), px = A.z1 - A.z0 > A.x1 - A.x0 ? 12 : 2; // la caja, holgada hacia los hastiales
  const C = v && track.LLOC?.CIRC, [ca, cb] = C ? [C.arcs[1], C.arcs[0]].map((d) => track.sample(track.ZONES.tunel[1] - 7 - d, -C.cant)) : [], cl = C ? Math.hypot(cb.x - ca.x, cb.z - ca.z) : 1; // pared calada hacia la arena: por fuera es calle, y por sus arcos entra cielo
  const calat = C ? `
  { vec2 cv = p.xz - vec2(${f(ca.x)}, ${f(ca.z)}); float ct = dot(cv, vec2(${f((cb.x - ca.x) / cl)}, ${f((cb.z - ca.z) / cl)})), cg = dot(cv, vec2(${f((cb.z - ca.z) / cl)}, ${f((ca.x - cb.x) / cl)}));
    float ck = smoothstep(-1.0, 1.0, ct) * (1.0 - smoothstep(${f(cl - 1)}, ${f(cl + 1)}, ct));
    inside *= 1.0 - ck * step(-3.0, cg) * smoothstep(${f(C ? C.cant - 0.6 : 0)}, ${f(C ? C.cant - 0.1 : 0)}, best); d = min(d, 6.0 + 1.3 * max(0.0, -cg) + 1.3 * max(0.0, max(-ct, ct - ${f(cl)}))); }` : '';
  return /* glsl */`
float mrSkyVis(vec3 p){${axisGLSL(A, px, 9, '1.0')}
  float inside = (1.0 - smoothstep(${v ? `${f(r)}, ${f(r + 1)}` : track.DEF.cova ? '10.5, 11.5' : '8.6, 9.6'}, best)) * (1.0 - smoothstep(${v ? `${f(v.top + 1.4)}, ${f(v.top + 2.4)}` : '8.5, 9.5'}, p.y - y));
  float d = min(u, 1.0-u) * ${f(A.len)};${calat}
  return mix(1.0, 0.025 + 0.975*exp(-max(0.0, d-1.0)/11.0), inside * smoothstep(0.0, 2.0, d));
}`;
}

/**
 * Luz que solo necesitan los materiales con iluminacion (chunks.js):
 *  - mrAmbient: la ambiente del cielo, algo menos azul, mas el rebote calido de las fachadas al sol en el pueblo.
 *  - mrLamps: lamparas de sodio del tunel (la misma receta que terrain/materials.js) para coches, zombis y objetos.
 * lamps: [[x, y, z]...] en mundo; color: [r, g, b]; sunRgb: irradiancia del sol.
 */
export function localLightGLSL({ sunDir, sunRgb, lamps, color }) {
  const h = Math.hypot(sunDir.x, sunDir.z), T = axis(track.ZONES[track.DEF.fachadas], 9), wall = [0.092, 0.073, 0.054], R = track.DEF.rebot ?? [11, 19, 3, 11]; // rebot: a que distancia del eje y a que altura se apaga el rebote de las fachadas
  return /* glsl */`
float mrTown(vec3 p){${axisGLSL(T, R[1] + 1, R[1] + 1, '0.0')}
  return (1.0 - smoothstep(${R[0]}.0, ${R[1]}.0, best)) * smoothstep(0.0, 0.05, min(u, 1.0-u)) * (1.0 - smoothstep(${R[2]}.0, ${R[3]}.0, p.y - y));
}
vec3 mrAmbient(vec3 E, vec3 p, vec3 N){
  E = mix(E, vec3(dot(E, vec3(0.2126, 0.7152, 0.0722))) * ${v3(LOOK.ambiente.tono)}, ${f(LOOK.ambiente.gris)}) * ${f(LOOK.ambiente.k)};
  // la fachada iluminada mira al sol: su rebote llega en sentido contrario
  return E + ${v3(wall.map((w, i) => w * sunRgb[i]))} * mrTown(p) * (0.62 + 0.38 * dot(N, ${v3([-sunDir.x / h, 0, -sunDir.z / h])}));
}
${lamps.length ? /* glsl */`
const vec3 MR_LAMP[${lamps.length}] = vec3[${lamps.length}](${lamps.map(v3).join(',')});
// E: irradiancia; S y Sc: radiancia reflejada con las rugosidades r y rc
void mrLamps(vec3 p, vec3 N, vec3 V, float dark, float r, float rc, out vec3 E, out vec3 S, out vec3 Sc){
  float e = 0.0, s = 0.0, sc = 0.0, a = max(r, 0.16), ac = max(rc, 0.10); a = 1.0 / (a*a*a*a); ac = 1.0 / (ac*ac*ac*ac); vec3 R = reflect(-V, N);
  for (int i = 0; i < ${lamps.length}; i++) {
    vec3 l = MR_LAMP[i] - p; float d2 = dot(l, l); if (d2 > 900.0) continue; l *= inversesqrt(d2);
    float at = smoothstep(0.02, 0.70, l.y) / (d2 + 1.5); e += at * clamp(dot(N, l) * 0.86 + 0.14, 0.0, 1.0) + 0.0022 / (1.0 + d2 * 0.02);
    float x = 1.0 - max(dot(R, l), 0.0), q = 1.0 + 2.0 * a * x; s += at * a / (q*q); q = 1.0 + 2.0 * ac * x; sc += at * ac / (q*q);
  }
  // paredes y calzada iluminadas alrededor: relleno difuso y algo que reflejar
  vec3 c = ${v3(color)} * dark; float glow = 0.0026 * (1.25 - 0.55 * abs(R.y));
  E = c * (e + 0.0075); S = c * (min(s * 0.030, 0.5) + glow); Sc = c * (min(sc * 0.030, 0.9) + glow);
}` : ''}
`;
}

/** GLSL de niebla/perspectiva aerea. Autocontenido: solo usa cameraPosition. */
export const fogGLSL = (sunDir, fit) => /* glsl */`
#ifndef MR_ATMOSPHERE
#define MR_ATMOSPHERE
${tunnelGLSL()}
// Color del cielo en el horizonte segun el angulo con el sol: hacia el sol la calima se enciende.
vec3 mrHorizon(float mu){
  float a = (1.0-0.25) / pow(1.25-mu, 1.5) * 0.2, b = (1.0-0.64) / pow(1.64-1.6*mu, 1.5) * 0.05;
  return max(vec3(0.0), ${v3(fit[0])} + ${v3(fit[1])}*mu + ${v3(fit[2])}*mu*mu + ${v3(fit[3])}*a + ${v3(fit[4])}*b);
}
// Devuelve la luz dispersada; T = transmitancia hasta worldPos.
vec3 mrInscatter(vec3 worldPos, out vec3 T){
  vec3 d = worldPos - cameraPosition; float dist = length(d); vec3 dir = d / max(dist, 1e-3);
  float y0 = max(cameraPosition.y${LOOK.base ? ` - ${f(LOOK.base)}` : ''}, 0.0), dy = (max(worldPos.y${LOOK.base ? ` - ${f(LOOK.base)}` : ''}, 0.0) - y0) / ${f(LOOK.hazeH)};
  float k = abs(dy) < 1e-3 ? 1.0 - dy*0.5 : (1.0 - exp(-dy)) / dy;
  float tau = dist * (${f(LOOK.haze)} * exp(-y0 / ${f(LOOK.hazeH)}) * k + ${f(LOOK.hazeBase)});
  tau += pow(max(0.0, dist - 1400.0) / 1500.0, 2.0) * 0.8; // funde el limite del mundo con el horizonte
  T = exp(-tau * ${v3(LOOK.hazeTint)});
  dir.y = 0.0; // el color de la calima es el del horizonte de ese azimut
  float mu = dot(normalize(dir + vec3(1e-5)), ${v3([sunDir.x, sunDir.y, sunDir.z])});
  return mrHorizon(mu) * (1.0 - T);
}
vec3 applyAtmosphere(vec3 color, vec3 worldPos){ vec3 T; vec3 s = mrInscatter(worldPos, T); return color*T + s*mrSkyVis(worldPos); }
#endif
`;
