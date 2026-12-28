// Terreno nevado: GLSL del suelo, la ladera lejana, la calzada y el hielo cuando el mapa declara DEF.neu (world/terrain/materials.js lo inserta;
// los otros mapas no compilan nada de esto). mapaNeu() deja en una textura lo que el sombreador no puede saber: pistas pisadas, muros y calzada.
import * as THREE from 'three';
import * as T from '../core/track.js';
import { MOVIL } from '../core/device.js';
import { NEU } from './neu.js';

const f = (x) => { const s = Number(x).toPrecision(6); return /[.e]/.test(s) ? s : s + '.0'; };
const PAS = 2, MARGE = 14; // m por texel; m a cada lado de la calzada con datos

/**
 * Textura en planta (medias precisiones, 2 m por texel), un vec4 por punto:
 *   x: distancia lateral con signo al eje de la pista (m)   y: >0 pista pisada (0..1), <0 altura del muro de nieve (-m / 4)
 *   z: cota de la calzada mas cercana - 150 m               w: calzada de nieve pisada (1) o limpia por la quitanieves (0)
 */
export function mapaNeu() {
  const B = T.BOUNDS, W = Math.ceil((B.maxX - B.minX) / PAS), H = Math.ceil((B.maxZ - B.minZ) / PAS), d = new Float32Array(W * H * 4), m = new Float32Array(W * H).fill(1e9), L = T.LLOC ?? {};
  for (const { half, pts, terra } of [...(L.pistes ?? []), ...(L.dreceres ?? [])]) { if (terra === 'ice') continue;
    for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], u = bx - ax, v = bz - az, n = u * u + v * v || 1, R = half + 5;
      for (let z = Math.max(0, Math.floor((Math.min(az, bz) - R - B.minZ) / PAS)); z <= Math.min(H - 1, (Math.max(az, bz) + R - B.minZ) / PAS); z++) for (let x = Math.max(0, Math.floor((Math.min(ax, bx) - R - B.minX) / PAS)); x <= Math.min(W - 1, (Math.max(ax, bx) + R - B.minX) / PAS); x++) {
        const px = B.minX + (x + 0.5) * PAS - ax, pz = B.minZ + (z + 0.5) * PAS - az, t = Math.min(1, Math.max(0, (px * u + pz * v) / n)), q = Math.hypot(px - u * t, pz - v * t), o = z * W + x; if (q > R || q >= m[o]) continue;
        m[o] = q; d[o * 4] = px * v - pz * u > 0 ? q : -q; d[o * 4 + 1] = 1 - THREE.MathUtils.smoothstep(q, half - 0.8, half + 1.6);
      } } }
  m.fill(1e9); const S = T.S;
  for (let i = 0; i < T.N; i++) { const s = i * T.DS, nev = L.nevada?.(s) ?? 0, hw = S.hw[i], mur = [L.mur?.(s, -1) ?? 0, L.mur?.(s, 1) ?? 0];
    for (let l = -hw - MARGE; l <= hw + MARGE; l += 0.8) { const x = Math.floor((S.x[i] - S.tz[i] * l - B.minX) / PAS), z = Math.floor((S.z[i] + S.tx[i] * l - B.minZ) / PAS), a = Math.abs(l), o = z * W + x; if (x < 0 || z < 0 || x >= W || z >= H || a >= m[o]) continue;
      m[o] = a; const h = mur[l > 0 ? 1 : 0] * (1 - THREE.MathUtils.smoothstep(a, hw + 7, hw + 11)) / 4; d[o * 4 + 2] = S.y[i] - 150; d[o * 4 + 3] = nev; if (d[o * 4 + 1] < 0.02) d[o * 4 + 1] = -h; } }
  const t = new THREE.DataTexture(Uint16Array.from(d, (v) => THREE.DataUtils.toHalfFloat(v)), W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.name = 'mapa-neu';
  t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
const NM = NEU && `(p_ - vec2(${f(T.BOUNDS.minX)}, ${f(T.BOUNDS.minZ)})) / vec2(${f(Math.ceil((T.BOUNDS.maxX - T.BOUNDS.minX) / PAS) * PAS)}, ${f(Math.ceil((T.BOUNDS.maxZ - T.BOUNDS.minZ) / PAS) * PAS)})`;

/** Comun a suelo, rocas, calzada y obra (va en COMMON, despues de las capas). */
export const COMU = NEU ? /* glsl */`
float NV_ = 0.0, nvAlt = 0.0; vec3 nvAmb = vec3(1.0); // cuanta nieve hay en el pixel: lo usa la luz; nvAlt: 1 encima de un muro (no a su sombra); nvAmb: luz ambiente que dejan arboles, muros y coches (neu_llum.js)
uniform sampler2D tNeu;
vec4 mapaNeu_(vec2 p_){ return textureLod(tNeu, ${NM}, 0.0); }
// q: xz del mundo. trep: 0 venteada, entera .. 1 pisada. De lejos, segunda escala para que la tesela no se repita.
Lay neu_(vec2 q, vec2 gx, vec2 gy, float k, float trep, float D){
  Lay o; if (trep < 0.99) { o = layXZ(0.0, q, gx, gy, k); if (D > 5.0) { Lay b = layXZ(0.0, q.yx * 0.19 + 3.7, gx.yx * 0.19, gy.yx * 0.19, k * 0.5); float w = 0.75 * smoothstep(5.0, 30.0, D); o.g = mix(o.g, b.g.zyx * 1.5, w); o.c = mix(o.c, b.c, w); o.ao = mix(o.ao, b.ao, w); } }
  if (trep > 0.01) { Lay b = layXZ(1.0, q, gx, gy, k + 11.0); if (trep >= 0.99) o = b; else put(o, b, trep); }
  return o;
}
// Gradiente en planta de una magnitud a partir de sus derivadas de pantalla.
vec2 grad_(float a, float b, vec2 gx, vec2 gy){ float d = gx.x * gy.y - gx.y * gy.x; return vec2(a * gy.y - b * gx.y, b * gx.x - a * gy.x) / (abs(d) < 1e-9 ? 1e-9 : d); }
// Esquisto: la capa ya trae las lajas; aqui van el color a gran escala, las costillas verticales y las manchas de agua. rib: 0 canal .. 1 arista
float costilla_(vec2 p, float y, vec3 N, float fp){
  float k = smoothstep(-0.2, 0.2, abs(N.x) - abs(N.z)), a = 0.0; vec2 q = vec2(p.x + 0.35 * p.y, p.y - 0.35 * p.x);
  for (int j = 0; j < 2; j++) { float w = j == 0 ? 1.0 - k : k, u = j == 0 ? q.x : q.y; if (w < 0.01) continue; u += 9.0 * vn(vec2(u * 0.02 + 5.0, y * 0.014));
    a += w * (vn(vec2(u * 0.040, y * 0.007 + 3.0)) * 0.50 + vn(vec2(u * 0.115, y * 0.018 + 9.0)) * 0.32 + (fp < 2.6 ? vn(vec2(u * 0.34, y * 0.05)) : 0.5) * 0.18 + (fp < 0.9 ? (vn(vec2(u * 1.05, y * 0.17 + 4.0)) - 0.5) * 0.12 : 0.0)); }
  return a;
}
// Muro que corta la quitanieves. hy: m sobre la calzada, cim: m hasta el canto. Nevadas de distinto grueso, costras de hielo que sobresalen, surcos de la pala a lo largo,
// terrones y pie sucio. El color sale casi blanco: el azul lo pone la luz (nvDins, oclusion), no la pintura.
Lay tall_(vec3 wp, vec3 g3x, vec3 g3y, vec3 N, float hy, float cim, float D){
  bool ex = abs(N.x) > abs(N.z); float u = ex ? wp.z : wp.x, fp = max(abs(g3x.y), abs(g3y.y)) + 0.002; vec3 T_ = ex ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  Lay o = layTri(1.0, wp, g3x, g3y, normalize(vec3(N.x, 0.3 * N.y, N.z) + vec3(1e-4, 0.0, 0.0)), 1.0, vn(vec2(u * 0.31, wp.y * 0.4)) * 6.0); vec2 q2 = vec2(u * 0.075, wp.y * 0.42), dx = vec2((ex ? g3x.z : g3x.x) * 0.075, g3x.y * 0.42), dy = vec2((ex ? g3y.z : g3y.x) * 0.075, g3y.y * 0.42); // la misma nieve, estirada a lo largo: lo que raspa la pala
  vec4 ra = textureGrad(tLayA, vec3(q2, 1.0), dx, dy); vec2 rb = slope(textureGrad(tLayB, vec3(q2, 1.0), dx, dy)); float gr = dot(o.c, vec3(0.333)) / 0.75, a1 = vn(vec2(u * 0.7, wp.y * 0.9 + 8.0)), b0 = vn(vec2(u * 0.9, wp.y * 1.7));
  float y = (wp.y + 0.40 * vn(vec2(u * 0.09, 3.0)) + 0.09 * a1 + 0.12 * (ra.a - 0.5)) * 2.7; y += 0.9 * vn(vec2(y * 0.8, 5.0)); float id = floor(y), q = y - id, h = h11(id + 2.0), viu = smoothstep(0.25, 0.60, vn(vec2(u * 0.33, id * 3.7)) + 0.5 * (o.h - 0.5));
  float w = 0.10 + 0.12 * h11(id + 5.0) + fp * 2.7, cr = smoothstep(w, w * 0.25, q) * step(0.40, h) * viu * 0.14 / w, ll = smoothstep(0.16 + fp * 2.0, 0.0, 1.0 - q) * viu * smoothstep(0.30, 0.10, fp); // cr: costra helada al pie de la capa; ll: labio de arriba
  vec2 ter = vec2(vn(vec2(u * 0.9 + 0.3, wp.y * 1.7)) - b0, vn(vec2(u * 0.9, wp.y * 1.7 + 0.3)) - b0) * 0.75; // terrones grandes
  o.g = o.g * 1.45 + T_ * (rb.x * 0.25 - ter.x) + vec3(0.0, 1.0, 0.0) * (rb.y * 1.05 - ter.y + 0.55 * ll - 0.75 * cr);
  o.c = NV_COL * mix(1.0, gr, 0.75) * (0.88 + 0.11 * h) * mix(0.90, 1.05, smoothstep(0.25, 0.75, ra.a)); o.c *= mix(vec3(1.0), vec3(0.76, 0.85, 0.92), cr); o.c = mix(o.c, o.c * vec3(0.86, 0.79, 0.68), 0.6 * smoothstep(0.35, 0.0, abs(q - 0.4)) * step(0.86, h11(id + 21.0)) * viu); // alguna capa con polvo del Sahara
  float peu = smoothstep(0.75, 0.0, hy + (a1 - 0.5) * 0.7 + (o.h - 0.5) * 0.5); o.c = mix(o.c, vec3(0.40, 0.385, 0.365) * (0.75 + 0.5 * gr), peu * 0.55); // salpicaduras
  o.r = mix(0.80, 0.42, max(cr, 0.4 * peu)); o.ao = mix(1.0, o.ao, 0.7) * (1.0 - 0.45 * cr) * mix(0.80, 1.0, smoothstep(0.0, 0.8, hy)) * mix(0.84, 1.0, smoothstep(0.15, 0.55, ra.a)); nvPrim = 0.10 + max(cim, 0.0) * 1.25;
  float nl = dot(N, NV_SOL); nvOff = mix(vec3(0.0, max(cim, 0.0) + 0.35, 0.0), N * 0.25 * smoothstep(0.45, 0.10, nl), smoothstep(-0.16, -0.04, nl)); return o; // la sombra se mira en el canto, por donde entra la luz (o un palmo afuera si el sol va rasante)
}
` : '';

/** Luz de la nieve (tras la oclusion): sombra azul, cristales que brillan y luz que atraviesa el canto de los muros. */
export const LLUM = NEU ? /* glsl */`
        reflectedLight.indirectDiffuse *= mix(vec3(1.0), NV_OMBRA * mix(vec3(0.84, 0.95, 1.08), vec3(1.0), AO_), NV_) * nvAmb; reflectedLight.indirectSpecular *= nvAmb.g; reflectedLight.directSpecular /= 1.0 + 0.22 * max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.b); // el sol en el hielo y en lo mojado brilla sin quemar una franja entera
        if (NV_ > 0.3) reflectedLight.directDiffuse *= 1.0 + ${(9 * NEU.espurna).toFixed(1)} * NV_ * nvEspurna(vWP, normalize(cameraPosition - vWP), distance(vWP, cameraPosition));` : '';

const v3 = (a) => `vec3(${a.map(f)})`;
/** Ladera lejana (mas de 100-240 m): hombros blancos, costillas de roca y hierba seca, canales llenas y pinar pintado. Sin teselas de nieve: solo ruido. */
export const SERRA = NEU ? /* glsl */`
uniform sampler2DArray tRel;
// Pinos lejanos: por cada punto de la ladera se busca, yendo hacia el ojo, un arbol cuyo cono corte el rayo; asi estan de pie se mire de donde se mire
// y con el sol en vez del ojo dan su sombra. Devuelve (cobertura, luz 0..1).
vec2 pins_(vec2 p, vec3 N, vec3 V, float dn, float fp, int n){
  float lh = max(length(V.xz), 0.05), al, best = -1.0; vec2 d = V.xz / lh, e = vec2(-d.y, d.x), o = vec2(0.0); al = max(V.y / lh + dot(N.xz, d) / max(N.y, 0.25), 0.22); // lo que sube el rayo sobre el suelo por metro
  float st = min(9.0 / al / float(n), 3.4), w = 0.16 + fp * 0.5, ls = dot(e, normalize(NV_SOL.xz));
  for (int j = 0; j < n; j++) for (int i = 0; i < 2; i++) { vec2 c = floor((p + d * (float(j) + 0.6) * st + e * (i == 0 ? -1.0 : 1.0)) / 4.2); float a = h21(c + 7.3); if (a > dn) continue;
    float b = h21(c + 31.7); vec2 r = (c + 0.18 + 0.64 * vec2(h21(c.yx + 3.0), h21(c.yx + 61.0))) * 4.2 - p; float z = dot(r, d), x = dot(r, e), H = 5.0 + 4.6 * b, t = z * al / H; if (z < 0.0 || t > 1.0 || z < best) continue;
    float R = (1.25 + 0.8 * b) * (1.0 - t) * (0.84 + 0.16 * sin(t * 24.0 + a * 40.0)) + 0.10, m = smoothstep(R + w, R - w, abs(x)) * smoothstep(1.0, 0.92, t); if (m > 0.35) best = z; o.y = mix(o.y, 0.22 + 0.42 * t - 0.42 * ls * x / (R + 0.5) + 0.28 * b, m); o.x = max(o.x, m); }
  return o;
}
Lay serra_(vec3 wp, vec3 g3x, vec3 g3y, vec3 N, vec4 rel, float n2, float n3, float n4, float pala, float D, out float t){
  vec2 p = wp.xz, gx_ = g3x.xz, gy_ = g3y.xz; float fp = min(length(g3x), length(g3y)) + 0.35 * max(length(g3x), length(g3y)), flow = rel.b, cav = rel.a, m1 = vn(p * 0.0047 + 5.0), m2 = vn(p * 0.019 + 23.0), m3 = vn(p * 0.075 + 3.0);
  float rib = costilla_(p, wp.y, N, fp), su = dot(N.xz, NV_SOL.xz) / 0.866; // su: + al sol
  // nieve: aguanta en lo tendido, en las canales y en las umbrias; las aristas y las costillas quedan peladas
  float q = 0.17 + 0.76 * N.y + 0.42 * (0.5 - cav) + 0.14 * flow - 1.25 * (rib - 0.47) - 0.17 * su + 0.16 * (m1 - 0.5) + 0.07 * (m2 - 0.5) + 0.20 * smoothstep(250.0, 520.0, wp.y) + 0.33 * smoothstep(650.0, 1500.0, length(p)) + 0.07, lim = ${f(NEU?.cim ?? 0.675)}, w = 0.016 + 0.004 * fp;
  Lay o; float roca = smoothstep(0.86, 0.70, N.y + 0.25 * (0.5 - rib) + 0.10 * (m3 - 0.5)); o.h = 0.5; o.g = vec3(0.0); o.r = 0.92; o.ao = 1.0; o.c = vec3(0.10, 0.084, 0.066);
  if (q < lim + 0.13 + w) { Lay R = layTri(4.0, wp + 13.0, g3x, g3y, N, 0.17, vn(p * 0.02 + wp.y * 0.017) * 5.0); q += (0.5 - R.h) * 0.26 * smoothstep(2.4, 0.6, fp); // las lajas rompen el borde
    Lay G = layTri(4.0, wp + 40.0, g3x, g3y, N, 0.042, 2.0); q += (0.50 - G.h) * 1.25 * smoothstep(9.0, 3.0, fp);
    vec3 rk = R.c * mix(vec3(0.74, 0.78, 0.84), vec3(0.98, 0.93, 0.80), m1) * (0.22 + 1.25 * rib) * (0.80 + 0.40 * m3) * (0.45 + 1.10 * G.h);
    vec3 he = mix(vec3(0.062, 0.056, 0.028), vec3(0.150, 0.124, 0.062), m2) * (0.65 + 0.6 * m3); // hierba seca y matorral bajo
    o.c = mix(he * (0.65 + 0.6 * rib), rk, max(roca, smoothstep(330.0, 470.0, wp.y))); { vec2 gr = grad_(dFdx(rib), dFdy(rib), gx_, gy_); float l = length(gr); o.g = R.g * 1.35 * roca - vec3(gr.x, 0.0, gr.y) * 9.0 / (1.0 + 4.0 * l); } o.ao = mix(1.0, R.ao, 0.7) * (0.60 + 0.65 * rib); }
  t = smoothstep(lim - w, lim + w, q);
  vec3 sn = NV_COL * (0.955 + 0.06 * m2); o.c = mix(o.c, sn, t); o.g *= 1.0 - 0.75 * t; o.r = mix(o.r, 0.80, t); o.ao = mix(o.ao, 1.0, t) * mix(0.60, 1.0, smoothstep(0.12, 0.55, cav));
  // pinar
  float dn = ${f(NEU?.bosc ?? 0)} * smoothstep(${f((NEU?.cotaBosc ?? [0, 1])[1])}, ${f((NEU?.cotaBosc ?? [0, 1])[0])}, wp.y + (m1 - 0.5) * 120.0 + 40.0 * (n4 - 0.5)) * smoothstep(-230.0, 60.0, wp.z + 0.40 * abs(wp.x)) * smoothstep(0.50, 0.64, N.y) * (1.0 - pala);
  dn *= smoothstep(0.34, 0.60, m2 * 0.42 + n4 * 0.35 + m1 * 0.35 + 0.34 * smoothstep(0.96, 0.80, N.y) - 0.10 * su - 0.06); dn *= smoothstep(225.0, 330.0, D);
  if (dn > 0.02) { vec3 V = cameraPosition - wp; vec2 a = vec2(min(1.0, dn * 1.2) * 0.80, 0.50), b = fp < 2.6 ? pins_(p, N, V / D, dn, fp, ${MOVIL ? 3 : 4}) : a; b = mix(b, a, smoothstep(1.3, 2.6, fp));
${MOVIL ? '    float om = 0.55 * dn;' : '    float om = fp < 1.6 ? mix(pins_(p, N, NV_SOL, dn, fp, 3).x, 0.55 * dn, smoothstep(0.8, 1.6, fp)) : 0.55 * dn;'}
    SUN_ *= 1.0 - 0.85 * om; o.ao *= 1.0 - 0.30 * dn;
    o.c = mix(o.c, mix(vec3(0.010, 0.016, 0.011), vec3(0.050, 0.060, 0.031), sat(b.y + 0.2 * (m3 - 0.5))), b.x * 0.97); SUN_ = mix(SUN_, 1.0, b.x * 0.7); o.g *= 1.0 - b.x; o.r = mix(o.r, 0.95, b.x); t *= 1.0 - b.x; }
  return o;
}
` : '';

/** Suelo cercano y rocas. */
export const SOL = NEU ? /* glsl */`
  vec3 wp = vWP, N = normalize(vWN), g3x = dFdx(wp), g3y = dFdy(wp); vec2 p = wp.xz, gx = g3x.xz, gy = g3y.xz; float D = distance(wp, cameraPosition), fp = min(length(g3x), length(g3y)) + 0.35 * max(length(g3x), length(g3y));
  float n1 = vn(p * 1.7), n2 = vn(p * 0.31 + 7.0), n3 = vn(p * 0.061 + 31.0), n4 = vn(p * 0.013 + 11.0), k = vn(p * 0.17 + 3.0) * 6.0 + n3 * 3.0;
#ifdef ROCKS
  const float Mt = 0.0, tr = 0.0, side_ = 0.0, mur = 0.0, pala = 0.0; vec4 nm = vec4(0.0);
#else
  float tr = vM.x, side_ = sat(vM.w * 2.0 - 1.0), mtn = sat(1.0 - vM.w * 2.0);
  SUN_ = 1.0; vec4 rel = vec4(0.5, 0.5, 0.0, 0.5); float Mt = mtn * smoothstep(100.0, 240.0, D);
  if (mtn > 0.0) { vec2 ru = (p + REL.x) * REL.yz + RELO, dx_ = gx * REL.yz, dy_ = gy * REL.yz; rel = textureGrad(tRel, vec3(ru, 0.0), dx_, dy_); vec2 rn = (rel.xy * 255.0 - 128.0) / 127.0 * (1.0 + 0.30 * smoothstep(250.0, 700.0, D)); rn *= min(1.0, 0.95 / max(length(rn), 0.001));
    float far0 = mtn * smoothstep(90.0, 260.0, D); N = normalize(mix(N, vec3(rn.x, sqrt(max(0.02, 1.0 - dot(rn, rn))), rn.y), far0)); SUN_ = mix(1.0, textureGrad(tRel, vec3(ru, 1.0), dx_, dy_).r, mtn * smoothstep(110.0, 250.0, D)); }
  vec4 nm = mapaNeu_(p); float pala = max(nm.y, 0.0), mur = max(-nm.y, 0.0) * 4.0;
#endif
  Lay o = Lay(vec3(0.5), 0.5, vec3(0.0), 0.9, 1.0); float t = 1.0;
  if (Mt < 0.99) {
    // --- cuanto aguanta: la pendiente con dos ruidos; al sol y en lo empinado asoman unos pocos claros
    float sl = N.y + (n2 - 0.5) * 0.13 + (n1 - 0.5) * 0.05, su = dot(N, NV_SOL), clapa = smoothstep(0.93, 0.80, N.y) * smoothstep(0.62, 0.86, su) * smoothstep(0.58, 0.72, n3 * 0.5 + n2 * 0.38 + n1 * 0.12) * (1.0 - pala) * (1.0 - tr);
    vec3 Ng = cross(g3x, g3y); Ng = normalize(Ng.y < 0.0 ? -Ng : Ng + vec3(0.0, 1e-9, 0.0)); // la del triangulo: donde el terreno asoma por el muro la de los vertices aun mira arriba
    float cara = smoothstep(0.25, 0.6, mur) * smoothstep(0.94, 0.78, min(N.y, Ng.y)) * smoothstep(0.02, 0.25, side_ + 0.2) * step(wp.y, nm.z + 150.0 + mur * 1.35 + 0.4); // corte del muro de nieve
    t = smoothstep(NV_ROCA.x, NV_ROCA.y, sl) * (1.0 - clapa); t = max(t, cara);
    if (t < 0.995) { // --- roca (lajas de esquisto) y, en lo menos empinado, hierba seca y tierra
      float wr = smoothstep(0.80, 0.68, N.y + (n1 - 0.5) * 0.10 + (n2 - 0.5) * 0.10); vec3 up = vec3(0.0); float gran = 0.5; // gran: la misma laja a escala de pared, para que la ladera no sea toda igual
#ifdef ROCKS
      wr = 1.0;
#endif
      if (wr > 0.01) { Lay r = layTri(4.0, wp, g3x, g3y, N, 1.0, k * 0.35), R = layTri(4.0, wp + 13.0, g3x, g3y, N, 0.19, vn(p * 0.02 + wp.y * 0.017) * 5.0); float rib = costilla_(p * 2.2, wp.y * 2.2, N, fp), lj = 0.80 * smoothstep(8.0, 45.0, D); r.c = mix(r.c, R.c, lj); r.g = mix(r.g, R.g, lj); r.h = mix(r.h, R.h, lj); r.ao = mix(r.ao, R.ao, lj); // de lejos, solo la laja grande: la fina parece pelo
        r.c *= mix(vec3(1.0), clamp(R.c / vec3(0.099, 0.086, 0.073), 0.35, 2.2), 0.45) * (0.45 + 1.05 * rib) * mix(vec3(0.78, 0.87, 1.02), vec3(0.98, 0.96, 0.95), n4); r.g = r.g * 1.1 + R.g * 0.75; r.ao *= mix(1.0, R.ao, 0.6) * (0.75 + 0.35 * rib);
        r.c *= 1.0 - 0.45 * smoothstep(0.52, 0.80, vn(vec2(dot(p, vec2(0.7, 0.7)) * 0.5, wp.y * 0.05)) * 0.7 + n2 * 0.3); // regueros de deshielo
#ifndef ROCKS
        { Lay G = layTri(4.0, wp + 40.0, g3x, g3y, N, 0.042, 2.0); gran = G.h; r.c *= 0.45 + 1.10 * G.h; r.g += G.g * 0.5; }
#endif
        up = r.g + R.g * 0.4; r.r = mix(r.r, 0.62, 0.35); o = r; }
      if (wr < 0.99) { Lay l = layXZ(3.0, p, gx, gy, k), g = layXZ(2.0, p, gx, gy, k + 5.0); l.c *= vec3(0.40, 0.46, 0.52); g.c *= mix(vec3(0.58, 0.58, 0.60), vec3(0.80, 0.76, 0.70), n3); put(l, g, smoothstep(0.30, 0.62, n2 * 0.6 + n1 * 0.4)); l.g *= 1.3; if (wr > 0.01) put(l, o, wr); o = l; }
      // repisas: las caras del relieve fino que miran arriba y los huecos se llenan
      vec3 m = normalize(N + (up - N * dot(up, N))); t = max(t, smoothstep(NV_ROCA.x + 0.02, NV_ROCA.y + 0.02, sl + 0.62 * max(m.y - N.y, 0.0) + 0.75 * (0.52 - gran)) * (1.0 - clapa));
      t = smoothstep(0.06, 0.94, t * 1.34 - 0.34 * o.h * (1.0 - t)); o.g *= 1.0 - 0.3 * t;
    }
    if (t > 0.005) { // --- nieve
      float trep = smoothstep(0.22, 0.78, tr + (n2 - 0.5) * 0.4) * (1.0 - pala) * (1.0 - cara); Lay s = neu_(p, gx, gy, k, trep, D);
#ifndef ROCKS
      float lliure = (1.0 - trep) * (1.0 - pala) * (1.0 - cara); // ventada: sastrugis a favor del viento, mas marcados en lo expuesto
      if (lliure > 0.02 && D < 160.0) { vec2 q = vec2(dot(p, vec2(0.83, 0.55)) * 0.16, dot(p, vec2(-0.55, 0.83)) * 0.62); float a0 = vn(q), a1 = vn(q + vec2(0.0, 0.22)), a2 = vn(q * 2.7 + 9.0), a3 = vn(q * 2.7 + vec2(9.0, 9.3)); float z = ((a0 - a1) * 0.95 + (a2 - a3) * 0.42) * lliure * (0.35 + 1.1 * n3) * smoothstep(160.0, 60.0, D); s.g += vec3(-0.55, 0.0, 0.83) * z; }
      if (pala > 0.01) { // --- pista: pana de la maquina, solapes entre pasadas y huellas de esqui
        float lat = nm.x, ax = dFdx(lat), ay = dFdy(lat), fw = abs(ax) + abs(ay); vec2 dl = grad_(ax, ay, gx, gy); dl /= max(length(dl), 1e-3); float L = lat / 4.6 + 0.5 + 0.02 * n2, id = floor(L), e = fract(L) - 0.5, gl = 0.0, tone = 1.0;
        gl += 0.34 * cos(lat * 41.9) * smoothstep(0.60, 0.20, fw / 0.15) * smoothstep(0.15, 0.45, n1 * 0.5 + n2 * 0.6); // pana
        float sol_ = smoothstep(0.455, 0.49, abs(e)); gl += sign(e) * 0.30 * sol_ * smoothstep(1.2, 0.4, fw); tone *= 0.975 + 0.035 * h11(id + 3.0) - 0.03 * sol_;
        for (int j = 0; j < 3; j++) { float h = h11(id * 3.0 + float(j) + 0.7), c = (h - 0.5) * 3.0 + (0.6 + 1.1 * h11(id + float(j) * 7.0)) * sin(wp.y * (1.5 + h) + h * 40.0), x = abs(e * 4.6 - c); x = abs(x - 0.13); float r = smoothstep(0.075 + fw, 0.02, x) / (1.0 + fw * 14.0); tone *= 1.0 - 0.10 * r; gl += 0.25 * r * sign(e * 4.6 - c); }
        s.g = mix(s.g, s.g * 0.22 + vec3(dl.x, 0.0, dl.y) * gl, pala); s.c = mix(s.c, vec3(0.87, 0.895, 0.93) * tone, pala * 0.85); s.r = mix(s.r, 0.70, pala); }
      if (cara > 0.01) { // --- muro cortado por la quitanieves: capas de cada nevada, costras, canto azul y pie sucio
        float hy = wp.y - nm.z - 150.0; Lay m = tall_(wp, g3x, g3y, normalize(N + Ng), hy, mur - hy, D); s.c = mix(s.c, m.c, cara); s.g = mix(s.g, m.g, cara); s.r = mix(s.r, m.r, cara); s.ao = mix(s.ao, m.ao, cara); }
      // orilla de la calzada: cordon de la quitanieves, sucio donde la calzada esta limpia
      float brut = smoothstep(0.45, 1.0, side_ + (n1 - 0.5) * 0.4 + (n2 - 0.5) * 0.4) * (0.35 + 0.40 * (1.0 - nm.w)) * (1.0 - cara); s.c = mix(s.c, vec3(0.42, 0.405, 0.385) * (0.8 + 0.4 * n1), brut * 0.7); s.r = mix(s.r, 0.6, brut * 0.5);
      s.c *= mix(vec3(0.80, 0.90, 1.0), vec3(1.0), sat(s.ao * 1.15)); // en los huecos la luz se queda azul
#endif
      s.c *= 0.965 + 0.05 * n3;
      o.c = mix(o.c, s.c, t); o.g = mix(o.g, s.g, t); o.r = mix(o.r, s.r, t); o.ao = mix(o.ao, s.ao, t);
    }
  }
  NV_ = t;
#ifndef ROCKS
  nvAlt = smoothstep(0.35, 0.8, wp.y - nm.z - 150.0) * step(0.2, mur);
  if (Mt > 0.01) { float q; Lay l = serra_(wp, g3x, g3y, N, rel, n2, n3, n4, pala, D, q); if (Mt > 0.99) { o = l; NV_ = q; } else { o.c = mix(o.c, l.c, Mt); o.g = mix(o.g, l.g, Mt); o.r = mix(o.r, l.r, Mt); o.ao = mix(o.ao, l.ao, Mt); NV_ = mix(t, q, Mt); } }
#endif
  o.g -= N * dot(o.g, N); N_ = normalize(N + o.g); C_ = o.c; R_ = o.r; AO_ = o.ao;
` : '';

/** Calzada, encima del asfalto ya pintado. Con nieve (w = 1): pisada, con las roderas pulidas; limpia (0): asfalto mojado y aguanieve en las orillas. */
export const CALCADA = NEU ? /* glsl */`
  { float am = 1.0 - smoothstep(26.0, 32.0, (uTun.w - uTun.z > uTun.y - uTun.x ? min(wp.z - uTun.z, uTun.w - wp.z) : min(wp.x - uTun.x, uTun.y - wp.x))) * step(uTun.x, wp.x) * step(wp.x, uTun.y) * step(uTun.z, wp.z) * step(wp.z, uTun.w); vec4 nm = mapaNeu_(wp.xz); float nev = nm.w * am, pala = max(nm.y, 0.0), e = hw - al;
    float net = smoothstep(-100.0, -78.0, ds) * smoothstep(30.0, 12.0, ds) * (1.0 - nev); // la parrilla, barrida
    float dv = (vn(vec2(s * 0.031, 3.0 + step(0.0, lat) * 9.0)) - 0.5) * 0.8, r1 = al + dv - ln - 0.85, r2 = al + dv - ln + 0.85, rd = max(exp(-r1 * r1 / 0.16), exp(-r2 * r2 / 0.16)), q1 = abs(r1) - 0.62, q2 = abs(r2) - 0.62, rv = max(exp(-q1 * q1 / 0.018), exp(-q2 * q2 / 0.018)) * (1.0 - rd);
    float v = vn(vec2(s * 0.055, lat * 0.42) + 13.0) * 0.45 + n2 * 0.25 + n1 * mix(0.06, 0.16, nev) + nf * mix(0.03, 0.14, nev) + 0.09 * (1.0 - nev);
    float qn = mix(0.14 - 0.36 * net, 1.12, nev) + (v - 0.5) * mix(1.25, 1.05, nev) + mix(1.05 * exp(-max(e, 0.0) / 0.85) * (1.0 - 0.5 * net) + 0.20 * exp(-al * al / 0.5) * (1.0 - net), 0.95 * exp(-max(e, 0.0) / 0.75), nev) - rd * mix(0.38, 0.47, nev) - h * 0.10 + 0.6 * pala * nev;
    if (nev > 0.0) qn += nev * (0.62 * (texture(tLayA, vec3(vec2(lat * 0.31, s * 0.11), 1.0)).a - 0.5) + 0.40 * (texture(tLayA, vec3(vec2(lat, s * 0.6) * 0.83 + 0.3, 1.0)).a - 0.5)) * smoothstep(0.95, 0.60, qn); // canto deshilachado a lo largo: con ruido solo salian manchas de puzle
    else qn += (0.60 * (texture(tLayA, vec3(vec2(lat * 0.31, s * 0.11), 1.0)).a - 0.5) + 0.50 * (texture(tLayA, vec3(vec2(lat, s * 0.6) * 0.83 + 0.3, 1.0)).a - 0.5)) * smoothstep(0.02, 0.25, qn);
    float t = smoothstep(mix(0.44, 0.34, nev), mix(0.60, 0.64, nev), qn) * step(0.01, am), moll = am * mix(1.0, smoothstep(0.02, 0.42, qn + 0.25), nev), fang = smoothstep(0.27, 0.46, qn) * (1.0 - t) * am, bas = vn(vec2(lat * 0.8, s * 0.13) + 21.0) * 0.6 + n3 * 0.4;
    c = mix(c, c * 0.46, moll * (1.0 - 0.35 * pt)); r = mix(r, mix(0.62, 0.30, smoothstep(0.55, 0.85, bas + 0.10 * wt) * smoothstep(0.70, 0.35, h)), moll * (1.0 - 0.5 * pt)); sl *= 1.0 - 0.6 * moll; g = R3 * sl.x + T3 * sl.y;
    c = mix(c, vec3(0.235, 0.230, 0.225) * (0.75 + 0.5 * nf), max(fang * 0.80, 0.55 * nev * am)); c = mix(c, vec3(0.34, 0.36, 0.38), nev * smoothstep(0.02, 0.40, qn) * 0.8); r = mix(r, 0.30, fang); // aguanieve
    if (t > 0.01) { Lay b = layXZ(1.0, vec2(lat, s), gx, gy, k + 3.0); vec3 bg = R3 * b.g.x + T3 * b.g.z; float ic; t = smoothstep(0.30, 0.70, t + (b.h - 0.5) * mix(1.3, 0.7, nev) * (1.0 - abs(2.0 * t - 1.0))); ic = nev * rd * smoothstep(0.18, 0.62, vn(vec2(s * 0.09, lat * 0.7) + 31.0) * 0.7 + n1 * 0.3); float br = (1.0 - nev) * (0.35 + 0.35 * smoothstep(0.95, 0.45, qn + (n1 - 0.5) * 0.3)) + nev * 0.10 * rd;
      float st = vn(vec2(lat * 17.0, s * 0.8)) - 0.5, su_ = vn(vec2(lat * 17.0 + 0.5, s * 0.8)) - 0.5; // estrias que dejan las ruedas, a lo largo
      b.c = mix(b.c, b.c * vec3(0.80, 0.86, 0.91) * (1.0 + 0.22 * st), nev * (0.35 + 0.65 * rd)); b.c = mix(b.c, vec3(0.44, 0.52, 0.57) * (0.9 + 0.35 * st), ic * 0.80); b.c = mix(b.c, vec3(0.36, 0.345, 0.325), br); b.c = mix(b.c, vec3(0.93, 0.95, 0.97), rv * nev * 0.6);
      float gv = smoothstep(0.68, 0.80, nf * 0.55 + vn(p * 23.0) * 0.45) * smoothstep(0.35, 0.7, n3 + 0.3 * curve) * nev; b.c = mix(b.c, vec3(0.17, 0.145, 0.12), gv * 0.55); // gravilla esparcida
      bg = mix(bg * (1.0 - 0.35 * nev * rd), bg * 0.15, ic) + R3 * ((st - su_) * 0.55 * nev * (0.3 + 0.7 * rd) + 0.30 * rv * nev * sign(lat) * sign(abs(r1) < abs(r2) ? r1 : r2)) * smoothstep(60.0, 12.0, D);
      c = mix(c, b.c, t); g = mix(g, bg * 0.95, t); r = mix(r, mix(mix(b.r, 0.45, br), 0.16 + 0.16 * n1, ic), t); ao = mix(ao, b.ao, t); NV_ = t * (1.0 - br) * (1.0 - 0.7 * ic); }
    ao *= 1.0 - 0.15 * smoothstep(0.44, 0.52, qn) * smoothstep(0.66, 0.54, qn) * am;
  }
` : '';

/** Obra (muros, aceras, puente): nieve en las caras de arriba, pisada en el suelo y gruesa en las coronaciones. */
export const OBRA = NEU ? /* glsl */`
  float tall = 0.0; if (id < 1.5 && fx == 0.0) { vec4 nm = mapaNeu_(wp.xz); float mur = max(-nm.y, 0.0) * 4.0, hy = wp.y - nm.z - 150.0, q; vec3 g3x = dFdx(wp), g3y = dFdy(wp), Ng = cross(g3x, g3y); Ng /= max(length(Ng), 1e-9); Ng *= dot(Ng, N) < 0.0 ? -1.0 : 1.0; q = smoothstep(0.86, 0.62, min(up, Ng.y) + (n1 - 0.5) * 0.12) * smoothstep(0.3, 0.7, mur); NV_ = 1.0; tall = q; nvAlt = smoothstep(0.35, 0.8, hy) * step(0.2, mur); nvPrim = 0.12 + 1.6 * max(mur - hy, 0.0);
    if (q > 0.01) { Lay m = tall_(wp, g3x, g3y, normalize(N + Ng), hy, mur - hy, D); c = mix(c, m.c, q); g = mix(g, m.g, q); r = mix(r, m.r, q); ao = mix(ao, m.ao, q); } }
  { float am = 1.0 - step(2.0, (uTun.w - uTun.z > uTun.y - uTun.x ? min(wp.z - uTun.z, uTun.w - wp.z) : min(wp.x - uTun.x, uTun.y - wp.x))) * step(uTun.x, wp.x) * step(wp.x, uTun.y) * step(uTun.z, wp.z) * step(wp.z, uTun.w), v = vn(wp.xz * 0.45) * 0.5 + n1 * 0.2 + vn(wp.xz * 0.11 + 5.0) * 0.3;
    float t = smoothstep(0.52, 0.80, up + (v - 0.5) * 0.30) * am * smoothstep(0.05, 0.35, v + 0.12 + 0.2 * (1.0 - h)); if (id == 6.0 || id == 7.0 || id == 9.0) t *= smoothstep(0.20, 0.52, v + 0.10 * (1.0 - h)); t *= 1.0 - tall;
    if (t > 0.01) { vec2 q = wp.xz; Lay s = neu_(q, dFdx(q), dFdy(q), n2 * 5.0, smoothstep(0.35, 0.6, v) * step(1.0, id), D); c = mix(c, s.c, t); g = mix(g, s.g, t); r = mix(r, s.r, t); ao = mix(ao, s.ao, t); M_ *= 1.0 - t; NV_ = max(NV_, t); }
  }
` : '';

/** Lago helado: malla plana propia (atributo aGel: m a la orilla, m al borde del agujero; + dentro del hielo). */
export const GEL_PARS = NEU ? /* glsl */`
varying vec2 vG; uniform float uGelT; float nvMir = 1.0; // nvMir: cuanto refleja (el agua abierta, picada, menos: se tiene que ver de lejos)
// Pendiente del ruido vn: cuesta lo que una lectura y ahorra las cuatro de restar vecinos
vec2 vnd_(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.0-2.0*f), d = 6.0*f*(1.0-f); float a = h21(i), b = h21(i+vec2(1,0)), c = h21(i+vec2(0,1)), e = a - b - c + h21(i+vec2(1,1)); return d * vec2(b - a + e * u.y, c - a + e * u.x); }
// Voronoi: (distancia a la junta, azar de la junta, direccion hacia ella)
vec4 plaques_(vec2 p){
  vec2 i = floor(p), f = fract(p), mr = vec2(0.0), mg = vec2(0.0), mh = vec2(0.0), n = vec2(1.0, 0.0); float md = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + vec2(h21(i + g), h21(i + g + 17.3)) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  md = 8.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = mg + vec2(x, y), r = g + vec2(h21(i + g), h21(i + g + 17.3)) - f; if (dot(mr - r, mr - r) > 1e-5) { vec2 u = normalize(r - mr); float d = dot(0.5 * (mr + r), u); if (d < md) { md = d; n = u; mh = g; } } }
  return vec4(md, h21(2.0 * i + mg + mh + 5.0), n);
}
` : '';
/** m al agua abierta del lago desde p (GLSL). */
const FORAT = (T.LLOC?.AIGUA ?? []).reduce((a, [x, z, r]) => `min(${a}, length(p - vec2(${x.toFixed(1)}, ${z.toFixed(1)})) - ${r.toFixed(1)})`, '99.0');
/** El canto de la cinta del torrente (aGel.x = -4) se hunde en la orilla: si no, flota y deja una raya negra debajo. Sobre el hielo del lago, no. */
export const GEL_VERT = `vG = aGel; { vec2 p = vWP.xz; float ca = aGel.x < -3.9 ? 0.35 * step(0.5, aGel.y) * smoothstep(8.0, 10.0, ${FORAT}) : 0.0; transformed.y -= ca; vWP.y -= ca; }`;
export const GEL = NEU ? /* glsl */`
  vec3 wp = vWP, N = vec3(0.0, 1.0, 0.0), V = normalize(cameraPosition - wp); vec2 p = wp.xz, gx = dFdx(p), gy = dFdy(p); float D = distance(wp, cameraPosition), px = max(length(gx), length(gy));
  // el torrente (aGel.x = -4) entra en el agujero del lago: ahi toma sus distancias y no se ve donde acaba la cinta
  vec2 vg = vG; float riba = 0.0; if (vg.x < -3.9) { float f = ${FORAT}; riba = smoothstep(0.5, 3.0, f); vg = vec2(mix(5.0, vg.x, smoothstep(0.0, 7.0, f)), min(vg.y, f)); }
  float n1 = vn(p * 1.7), n2 = vn(p * 0.31 + 7.0), n3 = vn(p * 0.061 + 31.0), n4 = vn(p * 0.021 + 71.0), k = vn(p * 0.17 + 3.0) * 6.0 + n3 * 3.0;
  vec2 rf = V.xz / max(0.30, 1.33 * sqrt(1.0 - (1.0 - V.y * V.y) / 1.77)); // desplazamiento por metro de fondo dentro del hielo
  float tx = texture(tLayA, vec3(p * 0.046, 1.0)).a - 0.5 + 0.6 * (texture(tLayA, vec3(p.yx * 0.13 + 0.4, 1.0)).a - 0.5); // contorno a trozos: el ruido de celdas salia a cuadros
  // dos hielos: ventanas de hielo negro (limpio, liso, se ve el fondo oscuro) y hielo blanco (nieve rehelada, mate: el reflejo sale borroso)
  float clar = smoothstep(0.37, 0.50, n4 * 0.46 + n3 * 0.34 + n2 * 0.20 + 0.16 * tx + 0.07 * smoothstep(10.0, 35.0, vg.x)) * smoothstep(4.0, 13.0, vg.y + 7.0 * tx), prop = smoothstep(${MOVIL ? '45.0, 20.0' : '110.0, 60.0'}, D);
  float nuv = smoothstep(0.50, 0.86, vn((p - rf * 0.30) * 0.55 + 20.0) * 0.6 + ${MOVIL ? 'n1 * 0.4' : 'vn((p - rf * 0.22) * 2.1 + 3.0) * 0.4'}); // velos blancos dentro del hielo negro
  vec3 c = mix(mix(vec3(0.115, 0.152, 0.155), vec3(0.225, 0.275, 0.280), sat(n2 * 0.55 + n1 * 0.45 + 0.9 * tx)), mix(vec3(0.008, 0.016, 0.017), vec3(0.020, 0.036, 0.036), n3) + vec3(0.060, 0.084, 0.084) * nuv, clar); float r = mix(0.20 + 0.12 * n1, 0.055 + 0.07 * nuv * n1, clar);
  // ondulacion: la larga dobla el reflejo, la corta lo deshace en vertical; de lejos no cabe en un pixel y pasa a rugosidad
  vec2 o1 = vnd_(p * 0.42 + 1.0) * 0.45, o2 = vnd_(p * 2.3 + 1.0) * 0.55; float lis = smoothstep(0.9, 0.15, px);
  vec3 g = vec3(o1.x, 0.0, o1.y) * 0.012 * smoothstep(3.0, 0.8, px) + vec3(o2.x, 0.0, o2.y) * mix(0.030, 0.011, clar) * lis; r = sqrt(r * r + mix(0.004, 0.0012, clar) * (1.0 - lis));
  // juntas de las placas y grietas: la raya blanca de arriba y, por debajo, el plano de fractura que baja (rf: por donde sigue la mirada)
  vec2 w = vnd_(p * 0.9) * 0.36, w2 = vnd_(p * 4.1 + 9.0) * 0.36; vec4 a = plaques_(p * 0.075 + w * 0.055 + w2 * 0.007), b = vec4(1.0, 0.0, 0.0, 0.0); if (prop > 0.0) b = plaques_(p * 0.43 + w * 0.26 + w2 * 0.05 + 9.0);
  float l1 = smoothstep(0.0003 + 0.0013 * n1 * a.y + px * 0.032, 0.0, a.x) * (0.20 + 0.80 * vn(p * 5.3 + 2.0)) * smoothstep(0.34, 0.62, a.y * 0.4 + n2 * 0.6) / (1.0 + px * 2.5), l1f = smoothstep(0.030, 0.0, a.x) * smoothstep(0.35, 0.8, n2) * a.y, l2 = smoothstep(0.0025 + 0.0065 * n1 * vn(p * 3.7 + 5.0) + px * 0.33, 0.0, b.x) * smoothstep(0.40, 0.70, b.y + 0.25 * n2) / (1.0 + px * 22.0);
  if (prop > 0.0) { // h: m de hondo a los que la mirada cruza la fractura
    float h1 = a.x / 0.075 / max(-dot(rf, a.zw), 0.02), h2 = b.x / 0.43 / max(-dot(rf, b.zw), 0.02), v1 = dot(p, vec2(-a.w, a.z)), v2 = dot(p, vec2(-b.w, b.z)), q1 = smoothstep(0.10 + 0.28 * a.y, 0.0, h1) * smoothstep(0.34, 0.62, a.y * 0.4 + n2 * 0.6), q2 = smoothstep(0.10 + 0.30 * n1, 0.0, h2) * smoothstep(0.40, 0.70, b.y + 0.25 * n2);
    q1 *= 0.35 + 0.65 * vn(vec2(v1 * 1.3 + h1 * 2.0, h1 * 9.0)); q2 *= 0.25 + 0.75 * vn(vec2(v2 * 3.1 + h2 * 5.0, h2 * 16.0 + 4.0)); float par = max(q1 * 0.65, q2 * 0.55) * prop * clar;
    c = mix(c, vec3(0.34, 0.44, 0.45), par); }
  float fi = texture(tWear, (p - rf * 0.06) / 5.0).r * smoothstep(30.0, 8.0, D); // fisuras finas (el mismo mapa que el asfalto)
  vec2 bq = (p - rf * 0.22) * 6.5, bi = floor(bq); float bh = h21(bi), bo = clar * smoothstep(0.40 * bh * bh, 0.16 * bh, length(fract(bq) - 0.5 - (vec2(h21(bi + 3.0), h21(bi + 8.0)) - 0.5) * 0.4)) * smoothstep(0.80, 0.97, bh) * smoothstep(0.52, 0.74, n2) * smoothstep(11.0, 4.0, D); // burbujas
  c = mix(c, vec3(0.30, 0.38, 0.39), l1f * 0.22); c = mix(c, vec3(0.70, 0.77, 0.80), max(max(l1 * 0.62, l2 * 0.36), max(fi * mix(0.34, 0.20, clar), bo * 0.20 * n1))); r = mix(r, 0.45, max(l1, max(l2 * 0.6, fi * 0.4)));
  float ry = vn(vec2(dot(p, vec2(0.6, 0.8)) * 0.9, dot(p, vec2(-0.8, 0.6)) * 14.0)) * smoothstep(40.0, 10.0, D); r += ry * mix(0.10, 0.025, clar); c *= 1.0 + 0.07 * (ry - 0.5); // rayas de patines y viento
  // nieve barrida por el viento: lenguas alargadas, entera en la orilla y en las esquinas del lago
  float st = vn(vec2(dot(p, vec2(0.83, 0.55)) * 0.030, dot(p, vec2(-0.55, 0.83)) * 0.085) + 3.0) * 0.55 + n3 * 0.24 + n2 * 0.21 + 0.10 * (n1 - 0.5), sn = st + 0.30 * tx - 0.10 * clar + 0.12 * (n4 - 0.4) + 0.60 * smoothstep(9.0, 0.5, vg.x), t = smoothstep(0.560, 0.625, sn);
  float fil = texture(tLayA, vec3(vec2(dot(p, vec2(0.83, 0.55)) * 0.045, dot(p, vec2(-0.55, 0.83)) * 0.21) + w * 0.03, 1.0)).a - 0.5, pols = 0.80 * smoothstep(0.500, 0.605, sn + 0.34 * fil) * (0.55 + 0.45 * n1); // polvo que corre en hilos a favor del viento
  riba *= smoothstep(0.40, 0.75, vG.y + 0.7 * tx); t = max(t, riba); // la nieve de la orilla tapa el canto recto de la cinta
  vec2 cn = clamp(grad_(dFdx(t), dFdy(t), gx, gy) * 0.035, -0.6, 0.6) * smoothstep(60.0, 25.0, D); NV_ = t; // el canto de cada lengua tiene grueso
  if (t + pols > 0.004) { Lay s = neu_(p, gx, gy, k, 0.0, D); s.c *= vec3(0.95, 0.965, 0.98); s.g -= vec3(cn.x, 0.0, cn.y); c = mix(c, s.c, pols); r = mix(r, 0.62, smoothstep(0.0, 0.55, pols)); c = mix(c, s.c, t); g = mix(g, s.g, t); r = mix(r, s.r, t); AO_ = mix(1.0, s.ao, t); }
  // agujero: agua oscura con olas; alrededor, hielo mojado y un cordon blanco de trozos que avisa desde lejos
  if (vg.y < 5.0) { float e = vg.y + 1.5 * tx + (n2 - 0.5) * 0.5, aig = smoothstep(0.03, -0.03, e), mull = smoothstep(4.2, 1.0, e) * (1.0 - riba), cord = smoothstep(0.0, 0.05, e) * smoothstep(3.10, 1.70, e + 1.6 * (n1 - 0.5) + 1.2 * tx) * (1.0 - riba);
    c = mix(c, vec3(0.050, 0.085, 0.085), mull * 0.80 * (1.0 - aig)); r = mix(r, 0.08, mull); g *= 1.0 - 0.7 * mull; NV_ *= 1.0 - mull; c = mix(c, vec3(0.72, 0.79, 0.82) * (0.80 + 0.35 * n1 + 0.35 * tx), cord * 0.92); r = mix(r, 0.58, cord);
    vec2 q = p * 1.6; float T = uGelT; vec2 dw = vec2(vn(q + vec2(T, 0.3 * T)) - vn(q + vec2(T + 0.35, 0.3 * T)) + 0.5 * (vn(q * 2.7 - T) - vn(q * 2.7 - T + 0.35)), vn(q + vec2(0.2 * T, T) + 50.0) - vn(q + vec2(0.2 * T, T + 0.35) + 50.0));
    c = mix(c, mix(vec3(0.004, 0.012, 0.016), vec3(0.060, 0.150, 0.150), smoothstep(-0.9, 0.0, e)), aig); r = mix(r, 0.05 + 0.13 * smoothstep(0.15, 0.8, px), aig); g = mix(g, vec3(dw.x + 0.35 * (vn(q * 6.3 + T * 2.0) - 0.5), 0.0, dw.y + 0.35 * (vn(q * 6.3 - T * 2.0 + 30.0) - 0.5)) * mix(0.10, 0.21, smoothstep(0.03, 0.25, px)), aig); nvMir = 1.0 - 0.55 * aig; } // de lejos, mas picada: refleja cielo mas alto y se distingue del hielo
  N_ = normalize(N + g); C_ = c; R_ = r;
` : '';
