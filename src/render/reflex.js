// Reflejo del valle en el lago helado: solo en los mapas con DEF.neu y LLOC.LLAC. El sombreador del hielo (GEL, neu_terreny.js) mezcla dos imagenes:
//   plano: una camara espejada bajo el hielo dibuja el valle a media resolucion antes del pase principal, con lo que se mueve. media, alta y ultra,
//          y solo en los fotogramas en que se ve hielo (recuadro del lago en pantalla y consulta de oclusion): fuera de ahi no cuesta nada.
//   cubo:  el valle quieto visto desde el centro del lago, horneado una vez, con la distancia en alfa para poner la orilla en su sitio. movil y baja;
//          en las demas, el agua que corre (no esta a la altura del espejo), lo lejano y los primeros fotogramas.
import * as THREE from 'three';
import * as T from '../core/track.js';
import { MOVIL } from '../core/device.js';
import { FullPass } from './pass.js';
import { NEU } from './neu.js';

const LLAC = NEU && T.LLOC?.LLAC ? T.LLOC.LLAC : null, Y = T.LLOC?.LLAC_Y ?? 0;
const X = LLAC ? LLAC.map((p) => p[0]) : [0], Z = LLAC ? LLAC.map((p) => p[1]) : [0], CX = (Math.min(...X) + Math.max(...X)) / 2, CZ = (Math.min(...Z) + Math.max(...Z)) / 2, RAD = Math.max(...X.map((x, i) => Math.hypot(x - CX, Z[i] - CZ)));
const CUB = 512, ULL = [CX, Y + 1.7, CZ]; // lado de cada cara y punto desde el que se hornea
/** Lado del espejo respecto a la imagen que se dibuja. Las calidades que no salen usan el cubo. */
const ESCALA = MOVIL ? {} : { media: 0.4, alta: 0.5, ultra: 0.6 };
const LLUNY = 620, POC = 0.015, MARGE = 0.94; // POC: parte de la pantalla por debajo de la cual tambien basta (la lengua de hielo tras la valla de la recta de salida); m a partir de los que basta el cubo; el espejo abarca algo mas que la pantalla, para que las ondas no saquen el reflejo del borde

/** Uniforms del material del hielo (por referencia). uMir: peso del espejo, px por radian, tomas, fase del ruido. */
export const MIRALL = LLAC ? {
  tCub: { value: null }, uCub: { value: 0 },
  ...(!MOVIL && { tMir: { value: null }, tMirZ: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirI: { value: new THREE.Matrix4() }, uMir: { value: new THREE.Vector4(0, 400, 4, 0) } }),
} : null;

const f = (x) => { const s = Number(x).toPrecision(6); return /[.e]/.test(s) ? s : s + '.0'; };
/** vec3 mirall_(posicion, normal, hacia el ojo, rugosidad): lo que refleja el hielo. */
export const MIRALL_GLSL = LLAC ? /* glsl */`
uniform samplerCube tCub; uniform float uCub;
const vec3 CUB_C = vec3(${ULL.map(f)});
// De lado, y al pie de las cosas, la mancha del brillo es mas estrecha. Dos lecturas: la primera (borrosa, para que no tiemble) dice a que distancia esta lo que hay por alli y la segunda mira a ese punto desde el centro del lago.
vec3 cub_(vec3 wp, vec3 R, float r){
  vec3 d = wp + R * 150.0 - CUB_C, P = CUB_C + normalize(d) / max(textureLod(tCub, d, 5.0).a, 2.5e-4); float t = max(dot(P - wp, R), 6.0);
  return textureLod(tCub, wp + R * t - CUB_C, log2(max(1.0, ${f(CUB * 1.1)} * r * r * mix(0.35, 1.0, smoothstep(0.03, 0.40, R.y)) * t / (t + distance(wp, cameraPosition))))).rgb;
}
${MOVIL ? /* glsl */`
vec3 mirall_(vec3 wp, vec3 N, vec3 V, float r){ vec3 R = reflect(-V, N); R.y = max(R.y, 0.004); return cub_(wp, R, r); }
` : /* glsl */`
uniform sampler2D tMir; uniform highp sampler2D tMirZ; uniform mat4 uMirM, uMirI; uniform vec4 uMir;
vec3 pla_(vec3 wp, vec3 N, vec3 V, float r){
  vec4 h = uMirM * vec4(wp, 1.0); vec2 uv = h.xy / h.w; float z = textureLod(tMirZ, uv, 0.0).r, t = 3000.0, D = distance(wp, cameraPosition);
  if (z < 0.99999) { vec4 q = uMirI * vec4(uv, z, 1.0); t = min(distance(q.xyz / q.w, wp), 3000.0); } // m del hielo a lo reflejado: al pie de las cosas el reflejo es nitido y quieto
  float a = r * r * 1.1, L = 2.0 * a * uMir.y * t / (D + t); // semialto de la mancha en px; de lado es mucho mas estrecha
  if (L < 0.8) { vec3 R = reflect(-V, N); R.y = max(R.y, 0.002); h = uMirM * vec4(wp + R * t, 1.0); return textureLod(tMir, h.xy / h.w, 0.0).rgb; }
  float l = log2(max(1.0, max(L * max(V.y, 0.12), 1.3 * L / uMir.z))), g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uMir.w) * 6.2831853; vec3 s = vec3(0.0);
  for (int i = 0; i < int(uMir.z); i++) { float q = sqrt((float(i) + 0.5) / uMir.z) * a, e = float(i) * 2.3999632 + g; vec3 R = reflect(-V, normalize(N + vec3(cos(e) * q, 0.0, sin(e) * q))); R.y = max(R.y, 0.002); h = uMirM * vec4(wp + R * t, 1.0); s += textureLod(tMir, h.xy / h.w, l).rgb; }
  return s / uMir.z;
}
vec3 mirall_(vec3 wp, vec3 N, vec3 V, float r){
  float w = uMir.x * step(abs(wp.y - ${f(Y)}), 0.05); vec3 c = vec3(0.0); if (w > 0.0) c = pla_(wp, N, V, r);
  if (w < 1.0) { vec3 R = reflect(-V, N); R.y = max(R.y, 0.004); c = mix(cub_(wp, R, r), c, w); } return c;
}
`}` : '';

/** Engancha el reflejo a un material del terreno (materials.js): en lo liso sustituye al entorno; la nieve (rugosa) se queda con el. */
export function empalma(s) {
  const de = 'vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', C = THREE.ShaderChunk.lights_fragment_maps;
  if (!MIRALL || !C.includes(de)) { console.warn('[reflex] el hielo se queda sin reflejo'); return; }
  Object.assign(s.uniforms, MIRALL);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', () => '#include <common>\n' + MIRALL_GLSL).replace('#include <lights_fragment_maps>', () => C.replace(de, `float mrMir = smoothstep( 0.62, 0.50, material.roughness ) * uCub; vec3 iblRadiance = vec3( 0.0 );
	if ( mrMir < 1.0 ) iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	if ( mrMir > 0.0 ) iblRadiance = mix( iblRadiance, nvMir * mirall_( vWP, N_, normalize( cameraPosition - vWP ), material.roughness ), mrMir );`));
}

// Antes de los mipmaps: un solo destello del sol en un cristal (o un infinito) se extenderia a bloques blancos enteros del hielo.
const NETA = /* glsl */`out vec4 o; uniform sampler2D tC;
  void main(){ vec3 c = texelFetch(tC, ivec2(gl_FragCoord.xy), 0).rgb; o = vec4(any(isnan(c)) ? vec3(0.0) : clamp(c, 0.0, 8.0), 1.0); }`;

const FILES = [0, 1, 3], _v = new THREE.Vector4(), _p = new THREE.Vector4(), _q = new THREE.Vector4(), _n = new THREE.Vector3(), _c = new THREE.Matrix4(), _o = new THREE.Matrix4(), BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const camera_ = () => { const c = new THREE.PerspectiveCamera(); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; return c; };

export class Reflex {
  /** ctx, renderer, sol en cascadas y domo del cielo. */
  constructor(ctx, renderer, sun, dome) {
    this.ctx = ctx; this.r = renderer; this.sun = sun; this.dome = dome; this.cam = camera_(); this.k = 0; this.w = this.h = 0; this.pes = 0; this.nivell = -1; this.llista = []; this.forcats = []; this.on = false;
    this.lliures = []; this.dubtes = []; this.vist = -99; this.n = 0; this.calls = 0; this.glow = new THREE.Vector3().copy(dome.material.uniforms.uSunC.value).multiplyScalar(0.012); // sin disco solar: el destello lo pone el brillo directo
  }
  /** Con el mundo hecho: reparte la escena, coloca la consulta de oclusion en la malla del lago y empieza a hornear el cubo. */
  prepara() {
    const { ctx } = this, S = ctx.scene, terra = S.getObjectByName('terrain'), gel = S.getObjectByName('gel.llac'); if (!gel || !terra) return;
    this.terra = terra.children.filter((m) => !/^(gel|hierba|ombra|calzada)/.test(m.name)); // la calzada mira arriba: desde debajo del hielo no se ve
    // decorado: lo que mide menos de una treintava parte de su distancia al lago no se distingue en el reflejo
    const F = ctx.props?.field; this.decorat = []; this.arbres = [];
    if (F) {
      const pes = new Map(); for (const c of F.list) { const d = Math.max(0, T.LLOC.llac(c.center.x, c.center.z, 2000) - c.radius); for (const b of c.blocks) pes.set(b.kind, Math.min(pes.get(b.kind) ?? 1e9, d)); }
      for (const k of F.kinds.values()) { const d = pes.get(k) ?? (k.dyn.length ? 60 : 1e9); if (k.radius < d / 30) continue; for (const l of k.lods) for (const m of l.meshes) this.decorat.push(m); }
      const seus = new Set([...F.kinds.values()].flatMap((k) => k.lods.flatMap((l) => [...l.meshes, ...l.ombra]))); for (const m of F.root.children) if (!seus.has(m)) this.decorat.push(m); // cables
    }
    gel.renderOrder = 1e5; // detras de todos los opacos: ni se sombrea lo tapado ni la consulta cuenta lo que luego se tapa
    const gl = this.r.getContext(); let q = null;
    if (!MOVIL) {
      gel.onBeforeRender = (_, __, c) => { if (c !== ctx.camera || !this.on || this.dubtes.length > 4) return; q = this.lliures.pop() ?? gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, q); };
      gel.onAfterRender = () => { if (q) { gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); this.dubtes.push(q); q = null; } };
    }
    this.on = true; this.refes();
  }
  /** El cubo hay que hornearlo (otra vez, si se perdio el contexto grafico). */
  refes() { this.lliures.length = this.dubtes.length = 0; this.vist = -99; this.pes = 0; this.nivell = 0; if (MIRALL.uMir) MIRALL.uMir.value.x = 0; MIRALL.uCub.value = 0; }

  /** Todo lo que se ve en el espejo (el decorado, con el descarte de la camara principal: mirando el hielo desde muy arriba faltan copas), sin tocar la escena: se dibuja la misma (mismas luces, mismos programas) con otra lista de hijos. quiet: solo lo que no se mueve. */
  tria(quiet, cam) {
    const o = this.llista; o.length = 0; const c = cam.matrixWorld.elements;
    for (const m of this.ctx.scene.children) {
      const n = m.name; if (m.isLight || m === this.dome) o.push(m);
      else if (n === 'terrain') for (const t of this.terra) o.push(t);
      else if (n === 'props') { for (const t of this.decorat) if (t.visible) o.push(t); }
      else if (n === 'fx') { for (const t of m.children) if (t.isLight || (!quiet && t.name === 'fx.trozos')) o.push(t); }
      else if (quiet || !m.visible || n.startsWith('corte') || m.material?.transparent) continue;
      else if (n === 'zombis') o.push(m);
      else if (n === 'bidones') o.push(m.children[0]);
      else { // coches (sin su haz de luz; a mas de 22 m, el modelo lejano) y piezas sueltas; a mas de 100 m serian cuatro pixeles
        const e = m.matrixWorld.elements, d = Math.hypot(e[12] - c[12], e[14] - c[14]); if (Math.hypot(e[12] - CX, e[14] - CZ) > RAD + 90 || d > 100) continue;
        const L = n.startsWith('car_') ? m.children[0] : m, lluny = d > 22 && L.isLOD && L.levels[1]?.object; if (lluny && !lluny.visible) { lluny.visible = true; this.forcats.push(lluny); } o.push(lluny || L);
      }
    }
    return o;
  }
  dibuixa(cam, target, quiet, face) {
    const { r, ctx: { scene }, dome } = this, sm = r.shadowMap, fills = scene.children, sol = dome.material.uniforms.uSunC, c0 = sol.value, au = sm.autoUpdate, need = sm.needsUpdate, mw = scene.matrixWorldAutoUpdate;
    scene.children = this.tria(quiet, cam); sm.autoUpdate = sm.needsUpdate = scene.matrixWorldAutoUpdate = false; sol.value = this.glow; // las cascadas son las del fotograma anterior: no se repiten
    try { r.setRenderTarget(target, face); r.clear(true, true, false); r.render(scene, cam); } finally { for (const o of this.forcats) o.visible = false; this.forcats.length = 0; scene.children = fills; sm.autoUpdate = au; sm.needsUpdate = need; scene.matrixWorldAutoUpdate = mw; sol.value = c0; }
  }

  // ---------------------------------------------------------------- cubo
  /** Una cara por fotograma, y al final la imagen con la distancia en alfa. */
  forn() {
    const { r, ctx } = this, i = this.nivell++, D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]][i], cara = [0, 1, 2, 4, 5][i], HF = THREE.HalfFloatType;
    if (!i) {
      this.cub ??= new THREE.WebGLCubeRenderTarget(CUB, { type: HF, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.cub.texture.name = 'reflejo.cubo';
      const z = new THREE.DepthTexture(CUB, CUB, THREE.UnsignedIntType); z.format = THREE.DepthFormat; this.pas = new THREE.WebGLRenderTarget(CUB, CUB, { type: HF, depthTexture: z });
      this.junta = new FullPass(/* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform highp sampler2D tZ;
        void main(){ ivec2 c = ivec2(gl_FragCoord.xy); float d = texelFetch(tZ, c, 0).r, z = 2.0 * 0.5 * 5000.0 / (5000.5 - (d * 2.0 - 1.0) * 4999.5); vec2 q = vUv * 2.0 - 1.0; vec3 a = texelFetch(tC, c, 0).rgb; o = vec4(any(isnan(a)) ? vec3(0.0) : clamp(a, 0.0, 8.0), d < 1.0 ? 1.0 / (z * length(vec3(q, 1.0))) : 2.5e-4); }`, { tC: this.pas.texture, tZ: z }, { name: 'reflejo juntar' });
    }
    // mismas camaras que CubeCamera: angulo negativo, asi la cara sale como la lee el sombreador
    const c = new THREE.PerspectiveCamera(-90, 1, 0.5, 5000); c.position.fromArray(ULL); c.up.set(0, D[1] ? 0 : 1, D[1] ? -1 : 0); c.lookAt(ULL[0] + D[0], ULL[1] + D[1], ULL[2] + D[2]); c.updateMatrixWorld(); c.fov = 62; // fov: solo para las distancias de detalle
    const F = ctx.props?.field, S = this.sun.shadow, M = S.matrices.map((m) => m.clone()), camera = ctx.camera, tot = (q) => { F?.update(q); ctx.camera = q; try { ctx.terrain?.lateUpdate?.(); } finally { ctx.camera = camera; } }; tot(c); for (const m of S.matrices) m.makeScale(0, 0, 0).setPosition(9, 9, 9); // todo el decorado de ese lado y ninguna sombra de paso
    try { this.dibuixa(c, this.pas, true); } finally { M.forEach((m, k) => S.matrices[k].copy(m)); tot(camera); }
    r.setRenderTarget(this.cub, cara); this.junta.draw(r);
    if (i === 4) { this.nivell = -1; MIRALL.tCub.value = this.cub.texture; MIRALL.uCub.value = 1; this.pas.depthTexture.dispose(); this.pas.dispose(); this.junta.dispose(); this.pas = this.junta = null; }
  }

  // ---------------------------------------------------------------- espejo
  /** Recuadro del lago en el espejo, en uv [x0, y0, x1, y1], o nulo si queda fuera. */
  marc(M) {
    let a = null; const P = (this.vora ??= LLAC.map(([x, z]) => new THREE.Vector4(x + (x - CX) * 0.02, Y, z + (z - CZ) * 0.02, 1))), n = P.length; let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
    const mete = (v) => { const u = v.x / v.w, t = v.y / v.w; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, t); y1 = Math.max(y1, t); a = true; }, W = 0.12;
    for (let i = 0; i < n; i++) { _p.copy(P[i]).applyMatrix4(M); _q.copy(P[(i + 1) % n]).applyMatrix4(M); if (_p.w > W) mete(_p); if (_p.w > W !== _q.w > W) mete(_v.lerpVectors(_p, _q, (W - _p.w) / (_q.w - _p.w))); }
    if (!a) return null; x0 = Math.max(0, x0 - 0.01); y0 = Math.max(0, y0 - 0.01); x1 = Math.min(1, x1 + 0.01); y1 = Math.min(1, y1 + 0.035); /* arriba, aire para las lecturas borrosas del horizonte */ return x1 - x0 < 0.004 || y1 - y0 < 0.002 || (this.area = this.cobreix(M)) < POC ? null : [x0, y0, x1, y1];
  }
  /** Parte de la pantalla que ocuparia el lago sin nada delante: su orilla recortada al recuadro (Sutherland-Hodgman, sin crear objetos). */
  cobreix(M) {
    const m = M.elements; let a = (this.pA ??= new Float64Array(LLAC.length * 12)), b = (this.pB ??= new Float64Array(LLAC.length * 12)), n = 0, s = 0;
    for (let i = 0; i < LLAC.length; i++) { const x = LLAC[i][0], z = LLAC[i][1]; for (const k of FILES) a[n++] = m[k] * x + m[k + 4] * Y + m[k + 8] * z + m[k + 12]; }
    for (let p = 0; p < 5; p++) {
      const d = (i) => (p === 0 ? a[i + 2] - 0.12 : p === 1 ? a[i] : p === 2 ? a[i + 2] - a[i] : p === 3 ? a[i + 1] : a[i + 2] - a[i + 1]); let o = 0;
      for (let i = 0; i < n; i += 3) { const j = (i + 3) % n, u = d(i), v = d(j); if (u >= 0) for (let k = 0; k < 3; k++) b[o++] = a[i + k]; if (u >= 0 !== v >= 0) { const t = u / (u - v); for (let k = 0; k < 3; k++) b[o++] = a[i + k] + (a[j + k] - a[i + k]) * t; } }
      const c = a; a = b; b = c; n = o;
    }
    for (let i = 0; i < n; i += 3) { const j = (i + 3) % n; s += (a[i] * a[j + 1] - a[j] * a[i + 1]) / (a[i + 2] * a[j + 2]); } return Math.abs(s) / 2;
  }
  /** Antes del pase principal. w, h: tamano con el que se dibuja la escena. Cierto si ya ha puesto al dia las matrices de la escena. */
  frame(cam, quality, w, h) {
    if (!this.on || this.sun.shadow.forceAll) return; // atlas de sombras recien hecho (cambio de calidad, contexto recuperado): sin su primer pase no se puede leer
    const { r, ctx } = this, gl = r.getContext(), U = MIRALL; this.n++; this.calls = 0;
    if (this.nivell >= 0) { ctx.scene.updateMatrixWorld(); this.forn(); }
    if (!U.uMir) return;
    while (this.dubtes.length && gl.getQueryParameter(this.dubtes[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.dubtes.shift(); if (gl.getQueryParameter(q, gl.QUERY_RESULT)) this.vist = this.n; this.lliures.push(q); }
    if (this.dubtes.length > 4) this.vist = this.n; // sin respuesta: se da por visto
    const k = ESCALA[quality] ?? 0, e = cam.matrixWorld.elements, d = Math.hypot(e[12] - CX, e[14] - CZ) - RAD, toca = k > 0 && this.n - this.vist < 8 && e[13] > Y + 0.25 && d < LLUNY && !this.tunel(e), R = toca ? this.mira(cam, Math.max(16, Math.round(w * k)), Math.max(16, Math.round(h * k))) : null;
    if (!R) { this.pes = 0; U.uMir.value.x = 0; if (!k && this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); this.net.dispose(); this.rt = this.net = null; U.tMir.value = U.tMirZ.value = null; } return; }
    // de lejos deja paso al cubo, y al aparecer entra poco a poco
    this.pes = Math.min(1, this.pes + 0.12); U.uMir.value.set(this.pes * THREE.MathUtils.smoothstep(LLUNY - d, 0, 120) * THREE.MathUtils.smoothstep(this.area, POC, 0.025), (this.cam.projectionMatrix.elements[5] * this.h) / 2, quality === 'media' ? 3 : quality === 'alta' ? 4 : 6, (this.n * 0.61803398875) % 1);
    ctx.scene.updateMatrixWorld(); this.cam.projectionMatrix.premultiply(R); this.cam.projectionMatrixInverse.premultiply(R).invert();
    const i0 = r.info.render.calls; this.dibuixa(this.cam, this.rt, false); this.calls = r.info.render.calls - i0;
    this.neta ??= new FullPass(NETA, { tC: null }, { name: 'reflejo limpiar' }); this.neta.u.tC.value = this.rt.texture; r.setRenderTarget(this.net); this.neta.draw(r); return true;
  }
  /** Dentro del tunel el lago son cuatro pixeles al fondo de la boca: con el cubo basta. */
  tunel(e) { const T = this.ctx.track, [a, b] = T.ZONES.tunel, p = T.project(e[12], e[14], (this.lloc ??= {})); return T.inRange(p.s, [a + 8, b]) && Math.abs(p.lat ?? 99) < p.hw + 4 && e[13] < (p.y ?? 0) + 8; }
  /** Coloca la camara espejada y prepara el destino. Devuelve la matriz que recorta al recuadro del lago, o nulo si no hay nada que dibujar. */
  mira(cam, w, h) {
    const c = this.cam, U = MIRALL, m = c.matrixWorld.copy(cam.matrixWorld), e = m.elements; e[1] *= -1; e[5] *= -1; e[9] *= -1; e[13] = 2 * Y - e[13]; e[0] *= -1; e[1] *= -1; e[2] *= -1; // espejo en y; ademas en x, para que siga siendo un giro y las caras no se vuelvan
    c.matrixWorldInverse.copy(m).invert(); const P = c.projectionMatrix.copy(cam.projectionMatrix), p = P.elements; p[0] *= MARGE; p[5] *= MARGE; p[8] = -p[8] + (((this.n * 0.7548777) % 1) - 0.5) * 2 / w; p[9] += (((this.n * 0.5698403) % 1) - 0.5) * 2 / h; // cada fotograma, medio texel mas alla: lo afina el TAA
    U.uMirM.value.multiplyMatrices(BIAS, _o.multiplyMatrices(P, c.matrixWorldInverse)); const q = this.marc(U.uMirM.value); if (!q) return null;
    if (!this.rt) { const z = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); z.format = THREE.DepthFormat; z.minFilter = z.magFilter = THREE.NearestFilter; this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: z, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.rt.texture.name = 'reflejo sucio';
      this.net = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.net.texture.name = 'reflejo'; this.rt.scissorTest = this.net.scissorTest = true; U.tMir.value = this.net.texture; U.tMirZ.value = z; }
    if (this.rt.width !== w || this.rt.height !== h) { this.rt.setSize(w, h); this.net.setSize(w, h); } this.h = h;
    const x0 = Math.floor(q[0] * w), y0 = Math.floor(q[1] * h), x1 = Math.ceil(q[2] * w), y1 = Math.ceil(q[3] * h); this.rt.viewport.set(x0, y0, x1 - x0, y1 - y0); this.rt.scissor.copy(this.rt.viewport); this.net.viewport.copy(this.rt.viewport); this.net.scissor.copy(this.rt.viewport);
    c.projectionMatrixInverse.copy(P); // el cielo saca de aqui sus direcciones: sin el plano oblicuo
    // plano cercano = el hielo (Lengyel): nada de lo que hay debajo tapa el espejo
    _p.set(0, 1, 0, -(Y - 0.03)); const pl = _v.set(e[0] * _p.x + e[1] * _p.y + e[2] * _p.z, e[4] * _p.x + e[5] * _p.y + e[6] * _p.z, e[8] * _p.x + e[9] * _p.y + e[10] * _p.z, e[12] * _p.x + e[13] * _p.y + e[14] * _p.z + _p.w);
    _q.set((Math.sign(pl.x) + p[8]) / p[0], (Math.sign(pl.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); pl.multiplyScalar(2 / pl.dot(_q)); p[2] = pl.x; p[6] = pl.y; p[10] = pl.z + 1; p[14] = pl.w;
    U.uMirI.value.multiplyMatrices(BIAS, _o.multiplyMatrices(P, c.matrixWorldInverse)).invert();
    const u0 = (2 * x0) / w - 1, u1 = (2 * x1) / w - 1, v0 = (2 * y0) / h - 1, v1 = (2 * y1) / h - 1, sx = 2 / (u1 - u0), sy = 2 / (v1 - v0); return _c.set(sx, 0, 0, (-sx * (u0 + u1)) / 2, 0, sy, 0, (-sy * (v0 + v1)) / 2, 0, 0, 1, 0, 0, 0, 0, 1);
  }
}
