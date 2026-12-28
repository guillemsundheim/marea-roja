// Rodadas en la nieve (tipo 5 de ribbons.js; solo mapas con DEF.neu): surco hondo con paralaje y sombra propia, huella pulida en lo pisado y aranazos en el hielo.
// aDat = (u -1..1, v en m, fuerza 0..1, 5) ; aTint = (hondura 0 pisada .. 1 nieve honda, patinada 0..1, hielo 0..1, nacimiento).
// La altura es una sola funcion (rAlt) en metros: de ella salen la normal, la sombra del sol bajo y la luz azul de dentro.
import { MOVIL } from '../core/device.js';
import { ENTORN } from '../render/neu_llum.js';

/** Semiancho de la cinta en semianchos de neumatico: pisada (solo la huella y su reborde) y nieve honda (caben los caballones). */
export const AMPLE = [1.4, 2.3];

const PARS = /* glsl */`
uniform vec3 uSunDir;
vec3 rN_ = vec3(0.0, 0.0, 1.0), rB_ = vec3(1.0), rE_ = vec3(0.0); float rS_ = 1.0, rR_ = 0.9, rF_ = 0.4, rK_ = 1.0, rM_ = 0.0, rI_ = 0.0, rO_ = 1.0; // normal, tinte del ambiente, luz que traspasa, sol, rugosidad, F0, peso del brillo, relieve que se multiplica por el suelo, luz de la nieve lisa, cuanto cielo refleja
vec3 rP_ = vec3(0.0, 0.0, 1.0); float gW, gF, gP, gD, gB, gT, gR, gS, gG; float gZ = 0.0; vec2 gE, gC, gf; // semiancho, hondura, patinada; alturas: fondo, caballon, dibujo, grumos, estrias; canto y caballon de cada lado; pixel en m
float rH(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float rV(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rH(i), rH(i + vec2(1.0, 0.0)), f.x), mix(rH(i + vec2(0.0, 1.0)), rH(i + vec2(1.0, 1.0)), f.x), f.y); }
vec2 rL(float x, float k){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(vec2(rH(vec2(i, k)), rH(vec2(i, k + 9.0))), vec2(rH(vec2(i + 1.0, k)), rH(vec2(i + 1.0, k + 9.0))), f); }
// perfil a traves, m sobre la nieve virgen: fondo plano, pared y caballon
float rPerf(float x){ float s = abs(x) / gW, e = x < 0.0 ? gE.x : gE.y, c = x < 0.0 ? gC.x : gC.y;
  return gB * c * smoothstep(0.96 + e, 1.34 + e, s) * (1.0 - smoothstep(1.34 + e, 2.10, s)) - gD * (1.0 - smoothstep(0.84 + e, 1.16 + e, s)); }
// dibujo de invierno: 1 taco, 0 canal. q = (-1..1 a traves, pasos a lo largo); f = pixel en esas unidades
float rTac(vec2 q, vec2 f){ float a = abs(q.x), k = a < 0.32 ? 0.0 : a < 0.68 ? 1.0 : 2.0, l = min(abs(a - 0.32), abs(a - 0.68));
  float L = mix(smoothstep(0.025, 0.07 + f.x, l), 0.80, smoothstep(0.12, 0.40, f.x)), t = abs(fract(q.y + a * (k > 1.5 ? 0.5 : 1.35) + k * 0.37 + step(0.0, q.x) * 0.5) - 0.5);
  return L * mix(smoothstep(0.07, 0.16 + f.y, t), 0.77, smoothstep(0.22, 0.60, f.y)); }
float rAlt(vec2 p){ float s = abs(p.x) / gW, d = 1.0 - smoothstep(0.86, 1.02, s), h = rPerf(p.x);
  float n = rV(p * vec2(31.0, 25.0) + vec2(gZ * 38.0, 0.0)); // con la altura del corte: en las paredes el grumo no se estira
  if (gT > 1e-5 && d > 0.0) h += gT * d * (1.0 - rTac(vec2(p.x / gW, p.y * 19.0) + (n - 0.5) * vec2(0.05, 0.10), gf * vec2(1.0 / gW, 19.0)));
  if (gS > 1e-5) h += gS * d * (rV(vec2(p.x * 75.0, p.y * 0.9)) - 0.5);
  if (gR > 1e-5) h += gR * (${MOVIL ? 'n * 0.9 - 0.30' : 'smoothstep(0.25, 0.90, n * 0.62 + 0.38 * rV(p.yx * 12.0 + 7.0)) - 0.25'}) * (smoothstep(0.80, 1.15, s) * (1.0 - smoothstep(1.55, 2.15, s)) + (0.16 + 0.24 * gP) * d);
${MOVIL ? '' : '  if (gG > 1e-5) h += gG * rV(p * 85.0);\n'}  return h; }
// Paralaje sin bucle: donde corta el rayo x + k z a un perfil de rectas (talud, cresta, pared, fondo, pared de enfrente), reflejado para mirar desde +x.
// Los caballones cuentan menos de la mitad: desplazados enteros se saldrian de la cinta
float rTall(float x, float k){
  float o = k < 0.0 ? -1.0 : 1.0, X = x * o, K = abs(k), F = 2.10 * gW; vec2 e = k < 0.0 ? gE : gE.yx, c = gB * 0.4 * (k < 0.0 ? gC : gC.yx), A = (0.90 + e) * gW, H = (1.28 + e) * gW, w = max(F - H, 0.01), m = (c + gD) / max(H - A, 0.01); // x: lado del ojo; y: el de enfrente
  if (X >= F) return 0.0; float z = c.x * (F - X) / (w.x + c.x * K); if (X + K * z >= H.x) return z;
  if (X - K * gD > A.x) return clamp((m.x * (X - A.x) - gD) / max(1.0 - m.x * K, 0.05), -gD, c.x);
  if (X - K * gD > -A.y) return -gD;
  z = (-gD - m.y * (X + A.y)) / (1.0 + m.y * K); return z < c.y ? z : clamp(c.y * (F + X) / max(w.y - c.y * K, 0.01), 0.0, c.y); }
void roda(inout vec4 col){
  float a = clamp(vDat.z, 0.0, 1.0), age = vTint.a, gel = clamp(vTint.b, 0.0, 1.0), D = length(vViewPosition); gF = clamp(vTint.r, 0.0, 1.0); gP = clamp(vTint.g, 0.0, 1.0);
  vec3 V = vViewPosition / max(D, 1e-3), N = normalize(vNormal); if (dot(N, V) < 0.0) N = -N;
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vDat.xy), s1 = dFdy(vDat.xy);
  vec3 b1 = cross(q1, N), b0 = cross(N, q0); float det = dot(q0, b1); det = abs(det) < 1e-12 ? 1e-12 : det;
  vec3 T = (b1 * s0.x + b0 * s1.x) / det, B = (b1 * s0.y + b0 * s1.y) / det; float hw = 1.0 / clamp(length(T), 0.8, 20.0); T = normalize(T + 1e-6); B = normalize(B + 1e-6);
  gW = hw / mix(${AMPLE[0].toFixed(2)}, ${AMPLE[1].toFixed(2)}, gF); gf = vec2(hw * (abs(s0.x) + abs(s1.x)), abs(s0.y) + abs(s1.y)); vec2 p = vec2(vDat.x * hw, vDat.y);
  float dura = mix(1.0 - smoothstep(90.0, 190.0, age), 1.0 - smoothstep(150.0, 240.0, age), gF), nova = exp(-age * 0.035); a *= dura; if (a < 0.01) { col.a = 0.0; return; }
  vec2 n0 = rL(p.y * 4.3, 1.5), n1 = rL(p.y * 17.0, 40.5); gE = (n0 - 0.5) * 0.20 + (n1 - 0.5) * 0.13; gC = 0.45 + 0.75 * n0.yx + 0.45 * n1; float fi = 1.0 - smoothstep(0.010, 0.032, max(gf.x, gf.y)); // grano: se funde cuando no cabe en el pixel
  float dur = a * (1.0 - gel); gD = dur * mix(0.006, 0.075 + 0.02 * gP, gF); gB = dur * mix(0.004, 0.034, gF); gT = dur * mix(0.0055 * (0.35 + 0.65 * nova), 0.013, gF) * (1.0 - 0.85 * gP); gS = dur * mix(0.010, 0.020, gF) * gP * (1.0 - smoothstep(0.004, 0.014, gf.x)); gR = dur * mix(0.004, 0.022 + 0.012 * gP, gF) * fi; gG = dur * mix(0.0012, 0.0030, gF) * (1.0 - smoothstep(0.004, 0.010, max(gf.x, gf.y)));
  vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); L = vec3(dot(L, T), dot(L, B), max(dot(L, N), 0.05));
  if (gF > 0.08 && D < 45.0) {
    vec2 k = vec2(dot(V, T), dot(V, B)) / max(dot(V, N), 0.22) * (1.0 - smoothstep(25.0, 45.0, D));
    gZ = rTall(p.x, k.x); p += k * gZ; }
  float s = abs(p.x) / gW, h = rAlt(p), pf = rPerf(p.x); vec2 e = max(vec2(0.0035), gf * 0.75), g = vec2(rAlt(p + vec2(e.x, 0.0)) - h, rAlt(p + vec2(0.0, e.y)) - h) / e; g /= 1.0 + 0.22 * length(g);
  rN_ = normalize(N - T * g.x - B * g.y);
  // sombra del caballon que queda del lado del sol, y la de cada taco
  float lx = max(abs(L.x), 0.02), sd = L.x < 0.0 ? -1.0 : 1.0, xc = 1.34 * gW - p.x * sd, hc = gB * (sd < 0.0 ? gC.x : gC.y); rS_ = mix(1.0, smoothstep(-0.003 - 0.07 * xc, 0.0, mix(pf, h, 0.5) + xc * L.z / lx - hc), smoothstep(0.0, 0.35 * gW, xc));
${MOVIL ? '' : `  if (max(gf.x, gf.y) < 0.012) { float ll = max(length(L.xy), 0.05); rS_ *= 1.0 - 0.75 * smoothstep(0.0005, 0.005, rAlt(p + L.xy / ll * 0.014) - h - 0.014 * L.z / ll) * (1.0 - smoothstep(0.006, 0.012, max(gf.x, gf.y))); }`}
  float fr = clamp(-pf / max(gD, 1e-4), 0.0, 1.0) * step(1e-4, gD), dins = 1.0 - smoothstep(0.92, 1.06, s), n2 = rV(p * 23.0), n3 = rV(vec2(p.x * 9.0, p.y * 1.3)); // fr: 0 arriba, 1 en el fondo
  // --- nieve honda
  vec3 c = mix(vec3(0.865, 0.890, 0.925), vec3(0.800, 0.860, 0.925), fr) * (0.965 + 0.06 * n2); float al = (1.0 - smoothstep(1.42, 2.05, s + (n2 - 0.5) * 0.7 * fi)) * smoothstep(0.0, 0.22, a - 0.20 * s * s) * smoothstep(1.0, 0.92, abs(vDat.x)), r = mix(0.82, 0.58, fr * dins);
  float ao = 1.0 - gF * dur * fr * (0.14 + 0.36 * smoothstep(0.25, 1.0, s));
  // --- calzada pisada: huella prieta, mas oscura y lisa; al patinar, franja pulida; el reborde es nieve suelta y clara
  rM_ = 0.0; if (gF < 0.98) { float vell = mix(1.0, 0.30, smoothstep(6.0, 50.0, age)), rastre = gP * smoothstep(0.15, 0.75, n3 * 0.7 + rV(vec2(p.x * 46.0, p.y * 0.7)) * 0.5), vor = smoothstep(0.90, 1.04, s) * (1.0 - smoothstep(1.10, 1.38, s + (n2 - 0.5) * 0.35)) * (1.0 - dins);
    float ap = max(dins * (0.10 + 0.55 * rastre), vor * (0.10 + 0.50 * gP) * n2) * vell * dur; vec3 cp = mix(mix(vec3(0.70, 0.735, 0.775), vec3(0.55, 0.60, 0.655), rastre), vec3(0.86, 0.885, 0.92), vor); // al patinar, franja pulida; el reborde es nieve suelta
    // --- hielo: aranazos blancos y finos, solo si patina
    float ra = smoothstep(0.62, 0.88, rV(vec2(p.x * 130.0, p.y * 0.55)) * 0.75 + rV(vec2(p.x * 37.0 + 5.0, p.y * 1.7)) * 0.4 - 0.10 + 0.12 * gP), ag = dins * a * (0.035 + ra * (0.10 + 0.75 * gP)) * mix(1.0, 0.45, smoothstep(10.0, 70.0, age));
    ap = mix(ap, ag, gel); cp = mix(cp, vec3(0.80, 0.86, 0.89), gel); float q = smoothstep(0.12, 0.55, gF); rM_ = max(dins, vor) * vell * dur * (1.0 - q);
    al = mix(ap, al, q); c = mix(cp, c, q); r = mix(mix(mix(0.44, 0.27, rastre), 0.72, max(vor, gel)), r, q); rK_ = mix(dins * vell * dur * (0.55 + 0.35 * rastre) + ag * gel, al, q); } else rK_ = al;
  float sso = dot(V, normalize(L.x * T + L.y * B + L.z * N)); // mirando hacia el sol o de espaldas
  rB_ = vec3(0.90, 0.985, 1.10) * mix(vec3(1.0), vec3(0.80, 0.93, 1.08), fr * gF) * ao; rE_ = vec3(0.55, 0.80, 1.0) * gF * dur * (0.035 + 0.07 * smoothstep(0.9, 1.3, s)) * (1.0 - 0.6 * max(sso, 0.0));
  rO_ = 1.0 - 0.65 * gF; rR_ = r; rF_ = mix(0.95, 0.42, smoothstep(0.55, 0.85, r)); rP_ = N; col = vec4(c, al);
}
`;

/** Anade el tipo 5 al fragmento ya montado por ribbons.js. La salida pasa a ser premultiplicada (ver blending del material). */
export function neva(sh, shared, ctx) {
  const O = ctx.terrain.materials.shared; for (const k of ['tOmbra', 'uCotA', 'uCotB', 'uCotN']) sh.uniforms[k] = O[k]; // la sombra horneada del suelo: si no, la rodada brillaria a la sombra de un muro
  sh.uniforms.uSunDir = shared.u.uSunDir; let f = sh.fragmentShader;
  const sub = (a, b) => { if (!f.includes(a)) console.warn('[fx] rodadas de nieve: no esta', a.slice(0, 40)); f = f.replace(a, () => b); };
  sub('#include <normal_pars_fragment>', '#include <normal_pars_fragment>\n' + ENTORN + 'vec3 rA_ = vec3(1.0);\n' + PARS);
  sub('{ fxT = floor(vDat.w + 0.5);', 'fxT = floor(vDat.w + 0.5); if (fxT > 4.5) { roda(diffuseColor); if (diffuseColor.a + rM_ < 0.008) discard; } else {');
  sub('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (fxT > 4.5) roughnessFactor = rR_;');
  sub('float k = fxT < 0.5', 'float k = fxT > 4.5 ? rF_ : fxT < 0.5');
  sub('if (fxT > 0.5 && fxT < 1.5 || fxT > 3.5) {', 'if (fxT > 4.5) normal = rN_; else if (fxT > 0.5 && fxT < 1.5 || fxT > 3.5) {');
  sub('#include <lights_fragment_begin>', `if (fxT > 4.5) rA_ = entorn_(textureLod(tOmbra, uvO_(vSunShadowWorldPosition.xz), 0.0), vSunShadowWorldPosition.xyz, 1.0, 0.0, 1.0, length(vViewPosition));
#include <lights_fragment_begin>
if (fxT > 4.5) { rI_ = dot(directLight.color * diffuseColor.rgb, vec3(0.3333)) * RECIPROCAL_PI * max(dot(rP_, directLight.direction), 0.0); reflectedLight.directDiffuse = reflectedLight.directDiffuse * rS_ + directLight.color * RECIPROCAL_PI * rE_; reflectedLight.directSpecular *= rS_; reflectedLight.directSpecular /= 1.0 + 0.22 * max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.b); }`);
  sub('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif (fxT > 4.5) { reflectedLight.indirectDiffuse *= rA_; rI_ += dot(reflectedLight.indirectDiffuse, vec3(0.3333)); reflectedLight.indirectDiffuse *= rB_; reflectedLight.indirectSpecular *= rO_ * rA_.g; }');
  sub('#include <opaque_fragment>', `#include <opaque_fragment>
if (fxT > 4.5) { // en lo pisado el relieve oscurece o aclara el suelo que hay debajo, sea nieve, hielo o asfalto: no lo tapa
  float m = mix(1.0, 0.87 * clamp(dot(totalDiffuse, vec3(0.3333)) / max(rI_, 1e-4), 0.25, 1.45), rM_), al = diffuseColor.a;
  gl_FragColor = vec4(totalDiffuse * al + totalSpecular * rK_ + (1.0 - al) * max(m - 1.0, 0.0) * rI_ * vec3(0.98, 1.0, 1.03), 1.0 - (1.0 - al) * min(m, 1.0));
} else gl_FragColor = vec4(outgoingLight * diffuseColor.a, diffuseColor.a);`);
  sub('#include <fog_fragment>', `#ifdef USE_FOG
{ vec3 mrT; vec3 mrS = mrInscatter(vAtmosPos, mrT) * mrSkyVis(vAtmosPos); gl_FragColor.rgb = gl_FragColor.rgb * mrT + mrS * gl_FragColor.a; }
#endif`);
  sh.fragmentShader = f;
}
