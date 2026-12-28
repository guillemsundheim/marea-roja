// Luz de la nieve: lo que se sabe de antemano de cada punto del valle (cielo que tapan arboles, casas y muros, sombra lejana del sol y hojarasca al pie
// de los troncos), horneado una vez en una textura en planta, y la oclusion analitica de los coches. Solo si el mapa declara DEF.neu.
import * as THREE from 'three';
import * as T from '../core/track.js';
import { MOVIL } from '../core/device.js';
import { NEU } from './neu.js';

const f = (x) => { const s = Number(x).toPrecision(6); return /[.e]/.test(s) ? s : s + '.0'; };
const PAS = 1.5, X0 = -780, Z0 = -450, W = 1200, H = 1016, COTXES = 4; // m por texel; esquina; texeles (cubre todo el bosque)

/** RGBA8 en planta. r: cielo visible   g: sol (sombra de arboles y casas para donde no llega el mapa de sombras)   b: agujas y corteza al pie del tronco   a: m hasta el canto de la sombra de los muros de nieve (0,5 = canto, +-4 m): asi sale nitido con texeles de metro y medio */
export function mapaOmbra() {
  const t = new THREE.DataTexture(new Uint8Array(W * H * 4).fill(255), W, H, THREE.RGBAFormat); t.name = 'mapa-ombra'; for (let i = 2; i < t.image.data.length; i += 4) t.image.data[i] = 0;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
export const uniformsLlum = () => ({ tOmbra: { value: mapaOmbra() }, uCotA: { value: Array.from({ length: COTXES }, () => new THREE.Vector4()) }, uCotB: { value: Array.from({ length: COTXES }, () => new THREE.Vector4()) }, uCotN: { value: new THREE.Vector2() } });

/** Copas: [x, z, altura, radio, base] en metros del modelo (tools/blender/props_nuria_bosc.py). */
const COPES = { avet_a: [[0, 0, 10.4, 2.6, 0.8]], avet_b: [[0, 0, 9.4, 2.5, 0.35]], avet_c: [[0, 0, 3.1, 1.2, 0.05]],
  avetar: [[-6.2, -5.4, 9.4], [-1.6, -6.6, 11.6], [3.6, -5.6, 8.8], [7.2, -2, 10.6], [-7, 0.2, 11.2], [-2.4, -1.6, 9.8], [2.2, -0.6, 12.4], [6.2, 3.8, 8.6], [-4.8, 5.4, 10.4], [0.2, 4.6, 9], [3.2, 7.4, 11]].map(([x, z, h]) => [x, z, h, h * 0.215, 0.3]) };
const CASA = /^(nu_(cos|ala_o|ala_e|esgl|estacio|tele_baix|tele_dalt|alberg|gil|bar|escola|taquilla|presa_casa|barques|ratrac|llevaneus|cadira_baix|cadira_dalt|passarela)|grandstand|ne_(crepes|xocolata|cotxe)|van_wreck)$/;
/** Cielo que tapa un cono de altura 4 R a t radios de su eje: fraccion de horizonte por lo que sube, y casi todo debajo de la copa. */
const TMAX = 3.4, LUT = Float32Array.from({ length: 129 }, (_, i) => { const t = (i / 128) * TMAX + 1e-3, q = (u) => (Math.atan(0.75 / u) / Math.PI) * (11.6 / (11.6 + u * u)) * 1.5; return THREE.MathUtils.lerp(Math.max(0, q(t) - q(TMAX)), 0.80, 1 - THREE.MathUtils.smoothstep(t, 0.2, 1.2)); });

/** Rellena la textura con lo que ya esta puesto en el campo de instancias. Un arbol que cae deja su corro de hojarasca y su tocon: no se rehace. */
export function omplirOmbra(ctx, field) {
  const t0 = performance.now(), tex = ctx.terrain?.materials?.shared?.tOmbra?.value; if (!tex) return null;
  const V = new Float32Array(W * H).fill(1), G = new Float32Array(W * H).fill(1), D = tex.image.data, sol = ctx.sunDir, sh = Math.hypot(sol.x, sol.z), ux = -sol.x / sh, uz = -sol.z / sh, puja = sol.y / sh, { smoothstep } = THREE.MathUtils, terra = ctx.terrain.groundHeight; let arbres = 0, cases = 0;
  const copa = (x, z, h, R, base, gx, gz) => {
    arbres++; const a = (x - X0) / PAS - 0.5, b = (z - Z0) / PAS - 0.5, r = (R * TMAX) / PAS, k = (PAS / R) * (128 / TMAX), kb = (PAS * PAS) / (0.95 * R * R);
    for (let j = Math.max(0, Math.ceil(b - r)), j1 = Math.min(H - 1, Math.floor(b + r)); j <= j1; j++) for (let i = Math.max(0, Math.ceil(a - r)), i1 = Math.min(W - 1, Math.floor(a + r)); i <= i1; i++) {
      const d2 = (i - a) * (i - a) + (j - b) * (j - b), q = Math.sqrt(d2) * k; if (q >= 128) continue; const o = j * W + i; V[o] *= 1 - LUT[q | 0]; const g = d2 * kb; if (g < 4) { const l = 255 * Math.exp(-g); if (l > D[o * 4 + 2]) D[o * 4 + 2] = l; } }
    // sombra: donde el rayo hacia el sol cruza la copa. gu: lo que sube el suelo por metro alejandose del sol
    const gu = gx * ux + gz * uz, pu = Math.max(0.16, puja + gu), L = Math.min(46, h / pu), ex = (x + ux * L - X0) / PAS - 0.5, ez = (z + uz * L - Z0) / PAS - 0.5, m = R / PAS + 0.5, w = 0.55;
    for (let j = Math.max(0, Math.ceil(Math.min(b, ez) - m)), j1 = Math.min(H - 1, Math.floor(Math.max(b, ez) + m)); j <= j1; j++) for (let i = Math.max(0, Math.ceil(Math.min(a, ex) - m)), i1 = Math.min(W - 1, Math.floor(Math.max(a, ex) + m)); i <= i1; i++) {
      const dx = (i - a) * PAS, dz = (j - b) * PAS, u = dx * ux + dz * uz, y = u * pu; if (y < base - 0.6 || y > h) continue; const c = R * (1 - y / h) + w - Math.abs(dz * ux - dx * uz); if (c <= 0) continue; const q = c / (2 * w), o = j * W + i; G[o] *= 1 - 0.93 * (q > 1 ? 1 : q) * (y < base ? 0.5 : 1); }
  };
  const cotes = new Map(), cota = (q, j) => { const k = (j >> 2) * W + (q >> 2); let y = cotes.get(k); if (y === undefined) cotes.set(k, (y = terra(X0 + ((q >> 2) * 4 + 2) * PAS, Z0 + ((j >> 2) * 4 + 2) * PAS))); return y; }; // cota del suelo cada 6 m: basta y es lo caro
  const e = new THREE.Box3(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), v = new THREE.Vector3();
  const casa = (k, m, i) => { // caja del modelo: cielo que tapa la pared a d metros y sombra al sol
    e.makeEmpty(); for (const p of k.lods[0].meshes) { p.geometry.boundingBox ?? p.geometry.computeBoundingBox(); e.union(p.geometry.boundingBox); } M.fromArray(m, i * 16); I.copy(M).invert(); cases++;
    const alt = Math.min(e.max.y, 16), cx = (e.min.x + e.max.x) / 2, cz = (e.min.z + e.max.z) / 2, hx = (e.max.x - e.min.x) / 2 - 0.3, hz = (e.max.z - e.min.z) / 2 - 0.3, R = Math.hypot(hx, hz) + Math.min(34, alt / puja + 3); v.set(cx, 0, cz).applyMatrix4(M); const y0 = M.elements[13], X = v.x, Z = v.z; // las del mapa no llevan escala
    const sx = I.elements[0] * sol.x / sh + I.elements[8] * sol.z / sh, sz = I.elements[2] * sol.x / sh + I.elements[10] * sol.z / sh;
    for (let j = Math.max(0, Math.floor((Z - R - Z0) / PAS)); j <= Math.min(H - 1, (Z + R - Z0) / PAS); j++) for (let q = Math.max(0, Math.floor((X - R - X0) / PAS)); q <= Math.min(W - 1, (X + R - X0) / PAS); q++) {
      const px = X0 + (q + 0.5) * PAS, pz = Z0 + (j + 0.5) * PAS, h = y0 + alt - cota(q, j); if (h < 0.5) continue; v.set(px, y0, pz).applyMatrix4(I); const x = v.x - cx, z = v.z - cz, d = Math.hypot(Math.max(0, Math.abs(x) - hx), Math.max(0, Math.abs(z) - hz)), o = j * W + q;
      V[o] *= 1 - (d > 0 ? 0.62 * (0.5 * (1 - d / Math.hypot(d, h))) * Math.min(1, (Math.max(hx, hz) + 1) / (d + 2)) * 1.3 : 0.45);
      const t0x = (-Math.sign(sx) * hx - x) / (sx || 1e-6), t1x = (Math.sign(sx) * hx - x) / (sx || 1e-6), t0z = (-Math.sign(sz) * hz - z) / (sz || 1e-6), t1z = (Math.sign(sz) * hz - z) / (sz || 1e-6), a = Math.max(0, t0x, t0z), b = Math.min(t1x, t1z); // recorrido del rayo dentro de la caja
      if (b > a) G[o] *= 1 - 0.95 * smoothstep(b - a, 0, 1.4) * smoothstep(h - a * puja, -0.2, 0.7); }
  };
  for (const c of field.list) for (const b of c.blocks) { const n = b.kind.name, C = COPES[n], m = b.m;
    if (C) for (let i = 0; i < b.n; i++) { const o = i * 16, x = m[o + 12], y = m[o + 13], z = m[o + 14], sc = Math.hypot(m[o], m[o + 2]), sy = m[o + 5], det = m[o] * m[o + 10] - m[o + 2] * m[o + 8] || 1; let gx = (m[o + 1] * m[o + 10] - m[o + 9] * m[o + 2]) / det, gz = (m[o + 9] * m[o] - m[o + 1] * m[o + 8]) / det;
      if (n !== 'avetar') { const g0 = terra(x, z); gx = (terra(x + ux * 5, z + uz * 5) - g0) / 5; gz = gx * uz; gx *= ux; } // solo hace falta la pendiente hacia donde cae la sombra
      for (const [px, pz, h, R, base] of C) copa(x + m[o] * px + m[o + 8] * pz, z + m[o + 2] * px + m[o + 10] * pz, h * sy, R * sc, base * sy, gx, gz); }
    else if (CASA.test(n)) for (let i = 0; i < b.n; i++) casa(b.kind, m, i); }
  for (let o = 0; o < W * H; o++) D[o * 4] = 255 * Math.max(0.10, V[o]); V.fill(0);
  // muros de nieve: media semiesfera menos sobre la calzada (descontada la luz que devuelven) y su sombra, que en el movil no sale en el mapa de sombras
  const S = T.S, L = T.LLOC ?? {}; if (L.mur) for (let i = 0; i < T.N; i++) for (const side of [-1, 1]) { if (L.mur(i * T.DS, side) < 0.4) continue; const hw = S.hw[i], peu = hw + 2.75, cota_ = (l) => terra(S.x[i] - S.tz[i] * l * side, S.z[i] + S.tx[i] * l * side), dalt = cota_(peu + 3), h = Math.min(L.mur(i * T.DS, side), dalt - cota_(peu) + 0.3); if (h < 0.4) continue; const curt = dalt - S.y[i] < 0.75 ? 4 : 4 * (1 - smoothstep(h, 0.85, 1.15)), sl = Math.max(0, (-S.tz[i] * sol.x + S.tx[i] * sol.z) * side), llarg = ((h + 0.15) * sl) / sol.y - 0.25 * h; // dalt: coronacion; sl: seno del sol hacia ese lado; 0,25 h: talud del muro (medido contra las cascadas del PC); curt: un cordon bajo no da sombra que se note, y detras de el da el sol: alli el sombreador no sabria que es la coronacion (nvAlt)
    for (let l = -hw - 2; l <= peu + 2.6; l += 0.6) { const x = Math.floor((S.x[i] - S.tz[i] * l * side - X0) / PAS), z = Math.floor((S.z[i] + S.tx[i] * l * side - Z0) / PAS), d = Math.max(0, peu - l), o = z * W + x; if (x < 0 || z < 0 || x >= W || z >= H) continue;
      if (l < peu + 0.4) V[o] = Math.max(V[o], 0.34 * (1 - d / Math.hypot(d, h))); if (sl <= 0.05 || curt > 3.9) continue;
      const cx = X0 + (x + 0.5) * PAS, cz = Z0 + (z + 0.5) * PAS, lc = ((cz - S.z[i]) * S.tx[i] - (cx - S.x[i]) * S.tz[i]) * side, a = 255 * Math.min(1, Math.max(0, 0.5 + (peu - lc - llarg + curt) / 8)); // lc: el centro del texel, medido desde el eje
      if (a < D[o * 4 + 3]) D[o * 4 + 3] = a; } }
  for (let o = 0; o < W * H; o++) { D[o * 4] *= 1 - V[o]; D[o * 4 + 1] = 255 * G[o]; }
  const net = (o) => { D[o] = D[o + 1] = D[o + 3] = 255; D[o + 2] = 0; }; for (let i = 0; i < W; i++) { net(i * 4); net(((H - 1) * W + i) * 4); } for (let j = 0; j < H; j++) { net(j * W * 4); net((j * W + W - 1) * 4); } // el borde se repite hasta el infinito: neutro
  tex.needsUpdate = true; return (omplirOmbra.compte = { arbres, cases, ms: Math.round(performance.now() - t0) });
}

const _v = new THREE.Vector3(), prop = [];
/** Coches mas cercanos a la camara, como cajas. Con GTAO (metro y medio, y a trozos bajo el coche) solo pone la mitad. Se llama una vez por fotograma. */
export function cotxesOmbra(ctx, u) {
  const q = ctx.render?.post?.q, list = ctx.vehicles?.list; u.uCotN.value.set(0, q?.aoSlices > 0 ? 0.55 : 0.85); if (!list) return; const c = ctx.camera.position; prop.length = 0;
  for (const v of list) { const r = v.model?.root; if (!r || !r.visible) continue; const d = r.position.distanceToSquared(c); if (d < 3600) { v._dOmbra = d; prop.push(v); } }
  prop.sort((a, b) => a._dOmbra - b._dOmbra); const n = Math.min(COTXES, prop.length); u.uCotN.value.x = n;
  for (let i = 0; i < n; i++) { const r = prop[i].model.root, d = prop[i].def ?? {}; _v.set(0, 0, 1).applyQuaternion(r.quaternion); const l = Math.hypot(_v.x, _v.z) || 1; u.uCotA.value[i].set(r.position.x, r.position.z, _v.x / l, _v.z / l); u.uCotB.value[i].set((d.width ?? 2) / 2 - 0.08, (d.length ?? 4.6) / 2 - 0.12, r.position.y + 0.30, (d.height ?? 1.5) * 0.62); }
}

/** GLSL comun al terreno y a las rodadas (fx/rodes.js): lee el mapa en planta. entorn_() da la luz ambiente que queda y pone nvLluny y nvProp. pla: 1 en llano; alt: 1 encima de un muro; neu: cuanta nieve; D: m a la camara */
export const ENTORN = NEU ? /* glsl */`
uniform sampler2D tOmbra; uniform vec4 uCotA[${COTXES}]; uniform vec4 uCotB[${COTXES}]; uniform vec2 uCotN;
vec2 uvO_(vec2 p){ return (p - vec2(${f(X0)}, ${f(Z0)})) / vec2(${f(W * PAS)}, ${f(H * PAS)}); }
vec3 entorn_(vec4 m, vec3 w, float pla, float alt, float neu, float D){
  float v = mix(1.0, m.r, mix(0.45, 1.0, pla)); vec3 amb = v * mix(vec3(1.0), vec3(0.90, 1.0, 1.10), (1.0 - v) * neu); // lo que llega a la sombra ha rebotado en la nieve: mas azul
  for (int i = 0; i < ${COTXES}; i++) { if (float(i) >= uCotN.x) break; vec2 d = w.xz - uCotA[i].xy; if (dot(d, d) > 40.0) continue; // coche: dos planchas (bajos y techo) y el cielo que tapa cada una
    vec4 c = uCotB[i]; float h = c.z - w.y; if (h < -0.6) continue; vec2 l = vec2(d.x * uCotA[i].w - d.y * uCotA[i].z, dot(d, uCotA[i].zw)); vec4 e = vec4(c.xy - l, c.xy + l); h = max(h, 0.08); vec4 a = e * inversesqrt(e * e + h * h), b = e * inversesqrt(e * e + (h + c.w) * (h + c.w));
    amb *= 1.0 - uCotN.y * 0.25 * max((a.x + a.z) * (a.y + a.w), 0.78 * (b.x + b.z) * (b.y + b.w)) * smoothstep(-0.6, -0.1, c.z - w.y); }
  nvLluny = m.g; nvProp = ${MOVIL ? 'mix(1.0, smoothstep(0.455, 0.545, m.a), pla * (1.0 - alt))' : 'mix(1.0, m.g, smoothstep(58.0, 95.0, D))'} * (1.0 - 0.30 * (1.0 - v) * pla); return amb; // las ramas bajas tamizan algo de sol que el mapa de sombras no ve
}
` : '';

/** GLSL del terreno: ombra_() va justo detras de surface_(). Deja nvAmb (luz ambiente que queda), nvLluny (sol fuera de las cascadas) y nvProp (sol que quita lo que no esta en el mapa de sombras). */
export const OMBRA = NEU ? /* glsl */`${ENTORN}void ombra_(){
  vec2 p = vWP.xz; vec4 m = texture(tOmbra, uvO_(p)); vec3 gc = cross(dFdx(vWP), dFdy(vWP)); float D = distance(vWP, cameraPosition), ny = normalize(vWN).y, pla = smoothstep(0.15, 0.75, ny);${MOVIL ? ' m.rgb = mix(m.rgb, vec3(1.0, 1.0, 0.0), smoothstep(640.0, 840.0, D)); /* mas alla no se dibujan los rodales (nuria_bosc.js) */' : ''} float lt = m.b * smoothstep(0.62, 0.86, min(ny, abs(gc.y) / max(length(gc), 1e-9))) * NV_; // en una pared no queda pinaza
  if (lt > 0.03) { // nieve mas fina y sucia al pie del tronco: agujas en dos direcciones y migas de corteza
    float n = max(vn(p * vec2(58.0, 9.0)), vn(p * vec2(8.0, 52.0) + 7.0)), b = vn(p * 21.0 + 3.0) * 0.6 + vn(p * 5.3) * 0.4, q = 0.46 * lt, a = max(smoothstep(1.02 - q, 1.10 - q, n), smoothstep(0.98 - 0.62 * lt, 1.06 - 0.62 * lt, b)); a = mix(a, 0.55 * lt * lt, smoothstep(9.0, 26.0, D));
    C_ *= mix(vec3(1.0), vec3(0.84, 0.82, 0.78), lt); C_ = mix(C_, vec3(0.075, 0.056, 0.034) * (0.6 + 0.9 * b), a * 0.85); NV_ *= 1.0 - a; R_ = mix(R_, 0.9, a); }
  nvAmb = entorn_(m, vWP, pla, nvAlt, NV_, D); nvT = NV_;
}
` : '';
