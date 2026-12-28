// Sol con 4 cascadas en un atlas vertical. Aprovecha el soporte de SunLight del nucleo de three (matrices y datos
// por cascada llegan a TODOS los materiales como uniforms de luces), con chunks propios (ver chunks.js).
// Ajuste por esferas + enganche al texel = sin parpadeos; las cascadas 2 y 3 se refrescan en fotogramas alternos.
import * as THREE from 'three';
import { MOVIL } from '../core/device.js';

export const CASCADES = 4;
const ROW = [1, 2, 0, 3];              // fila del atlas de cada cascada: {2,0,1} y {0,1,3} son contiguas (un solo scissor)
/** Cascadas que se refrescan en fotogramas pares e impares, segun cuantas haya. */
const ACTIVE = { 1: [[0], [0]], 2: [[0], [0, 1]], 3: [[0, 1], [0, 1, 2]], 4: [[0, 1, 2], [0, 1, 3]] };
const ALL = [0, 1, 2, 3];
const MIN_RADIUS = [0.02, 0.06, 0.3, 0.9]; // objetos mas pequenos no proyectan en esa cascada
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _zero = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

class CascadeFrustum extends THREE.Frustum {
  minRadius = 0;
  intersectsSphere(s) { return s.radius >= this.minRadius && super.intersectsSphere(s); }
}

class CascadeShadow extends THREE.LightShadow {
  constructor() {
    super(new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    this.isSunLightShadow = true;
    this._viewportCount = CASCADES; this._frameExtents.set(1, CASCADES);
    this.splits = [0, 13, 42, 115, 270];
    this.cams = ALL.map(() => { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); c.matrixAutoUpdate = true; return c; });
    this.matrices = ALL.map(() => new THREE.Matrix4());
    this.frustums = ALL.map((i) => { const f = new CascadeFrustum(); f.minRadius = MIN_RADIUS[i]; return f; });
    this._viewports = ALL.map((i) => new THREE.Vector4(0, ROW[i], 1, 1));
    /** x: texel (m), y: 1/rango de profundidad, z: fila del atlas (+4 en la ultima cascada), w: 1/lado de la cascada (m) */
    this._cascadeData = ALL.map((i) => new THREE.Vector4(1, 1, ROW[i], 1));
    this.radii = [0, 0, 0, 0]; this.rows = CASCADES;
    this.count = CASCADES; this.all = ALL; this.active = ALL; this.rendering = false; this.tick = 0; this.forceAll = true;
  }
  // Durante el pase de sombras las "caras" son las cascadas activas; para los uniforms, siempre las 4.
  getViewportCount() { if (!this.rendering) return CASCADES; this.active = this.forceAll ? this.all : ACTIVE[this.count][this.tick & 1]; return this.active.length; }
  _i(k) { return this.rendering ? this.active[k] : k; }
  getCamera(k = 0) { return this.cams[this._i(k)]; }
  getFrustum(k = 0) { return this.frustums[this._i(k)]; }
  getViewport(k) { return this._viewports[this._i(k)]; }
  getMatrix(k = 0) { return this.matrices[k]; }
  /** Fila del atlas. En el movil, con una sola cascada, el atlas es de una fila: cuatro veces menos memoria. */
  _row(i) { return this.rows === 1 ? 0 : ROW[i]; }

  /** splits: limites de las cascadas (1 a 4 tramos). Las que sobran quedan fuera del atlas: el shader las salta sin recompilar. */
  setCascades(splits, minRadius = 1) {
    this.splits = splits; this.count = splits.length - 1; this.all = this.active = ALL.slice(0, this.count); this.forceAll = true;
    this.rows = MOVIL && this.count === 1 ? 1 : CASCADES; this._frameExtents.set(1, this.rows); for (const i of ALL) this._viewports[i].y = this._row(i);
    for (const i of ALL) { this.frustums[i].minRadius = MIN_RADIUS[i] * minRadius; if (i >= this.count) { this.matrices[i].makeScale(0, 0, 0).setPosition(9, 9, 9); this._cascadeData[i].set(1, 1, ROW[i], 1); } }
  }

  /** Si el atlas actual vale para ese lado y las filas de ahora. */
  fits(s) { return this.map?.width === s && this.map.height === s * this.rows; }
  setSize(s) {
    this.mapSize.set(s, s); this.map?.dispose(); this.map?.depthTexture?.dispose();
    const d = new THREE.DepthTexture(s, s * this.rows, THREE.UnsignedIntType);
    d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; d.name = 'sol.sombras';
    // three solo usa la profundidad: color minimo de 1 canal
    this.map = new THREE.WebGLRenderTarget(s, s * this.rows, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: d });
    this.map.scissorTest = true; this.forceAll = true;
  }

  updateMatrices(light, view) {
    if (!view) return;
    const s = this.mapSize.x, first = Math.min(...this.active.map((i) => this._row(i)));
    this.map.scissor.set(0, first * s, s, this.active.length * s);
    _d.setFromMatrixPosition(light.matrixWorld).normalize();
    _r.lookAt(_d, _zero, _up); // base de la luz: +Z hacia el sol
    const t = Math.tan(THREE.MathUtils.degToRad(view.fov) / 2) / (view.zoom || 1), k2 = t * t * (1 + view.aspect * view.aspect);
    for (const i of this.active) {
      const n = this.splits[i], f = this.splits[i + 1];
      let c, r;
      if (k2 >= (f - n) / (f + n)) { c = f; r = f * Math.sqrt(k2); }
      else { c = 0.5 * (f + n) * (1 + k2); r = 0.5 * Math.sqrt((f - n) ** 2 + 2 * (f * f + n * n) * k2 + (f + n) ** 2 * k2 * k2); }
      // el radio va a escalones para que un cambio de FOV (nitro) no haga hervir los bordes
      r = 2 ** (Math.ceil(Math.log2(r * 1.03) * 8) / 8); this.radii[i] = r;
      const texel = (2 * r) / s, e = view.matrixWorld.elements;
      _c.set(e[12] - e[8] * c, e[13] - e[9] * c, e[14] - e[10] * c).applyMatrix4(_m.copy(_r).transpose());
      _c.x = Math.round(_c.x / texel) * texel; _c.y = Math.round(_c.y / texel) * texel;
      const back = r + 320; // proyectores fuera de cuadro, hacia el sol
      _c.z = Math.round(_c.z) + back;
      const cam = this.cams[i];
      cam.position.copy(_c).applyMatrix4(_r); cam.quaternion.setFromRotationMatrix(_r);
      cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 0; cam.far = back + r + 60;
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      this._updateMatrix(cam, this.matrices[i], this.frustums[i]); // UV local 0..1 dentro de la cascada
      this._cascadeData[i].set(texel, 1 / cam.far, this._row(i) + (i === this.count - 1 ? 4 : 0), 1 / (2 * r));
    }
    this.forceAll = false; this.tick++;
  }
}

export class CascadedSun extends THREE.Light {
  constructor(color, intensity) {
    super(color, intensity);
    this.isSunLight = true; this.type = 'SunLight'; this.castShadow = true; this.shadow = new CascadeShadow();
  }
}

/** Marca el pase de sombras para que solo se dibujen las cascadas activas. */
export function hookShadowMap(renderer, shadow) {
  const sm = renderer.shadowMap, base = sm.render;
  sm.render = function (lights, scene, camera) {
    if (!lights.length) return;
    shadow.rendering = true;
    try { base.call(sm, lights, scene, camera); } finally { shadow.rendering = false; }
  };
}

/**
 * Funcion GLSL de sombra. Los nombres de uniforms varian: dentro de los materiales son los de three
 * (sunShadowMap[0]...), en pases propios los de render.uniforms (tSunShadow...).
 * taps y pcss son expresiones GLSL (pueden ser uniforms: asi cambiar de calidad no recompila nada).
 */
export const shadowGLSL = ({ map, mats, casc, size, taps = '8', pcss = 'true', name = 'mrSunShadow', lluny = '1.0', ample }) => /* glsl */`
float ${name}_ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float ${name}_tap(vec2 uv, float row, float z){
  uv = clamp(uv, vec2(0.0015), vec2(0.9985));
  return texture(${map}, vec3(uv.x, (uv.y + row) * ${MOVIL ? `(float(textureSize(${map}, 0).x) / float(textureSize(${map}, 0).y))` : (1 / CASCADES).toFixed(4)}, z));
}
// wp: posicion mundo, N: normal mundo (o 0), noise: 0..1 por pixel
float ${name}(vec3 wp, vec3 N, float noise){
  int taps = ${taps};
  for (int i = 0; i < ${CASCADES}; i++) {
    vec4 c = ${casc}[i]; bool last = c.z > 3.5; if (last) c.z -= 4.0;
    vec3 p = (${mats}[i] * vec4(wp + N * (0.012 + c.x * 1.6), 1.0)).xyz;
    vec2 e = abs(p.xy - 0.5) * 2.0; float m = max(e.x, e.y);
    // transicion entre cascadas con tramado (el TAA lo disuelve)
    if (m > (last ? 0.985 : 0.985 - 0.12 * fract(noise * 7.31))) ${MOVIL ? '{ if (last) break; continue; }' : 'continue;'}
    float z = p.z - (c.x * 0.9 + 0.01) * c.y, inv = c.w;
    float phi = noise * 6.2831853, s = 0.0;
    float r = max(0.022, c.x * 1.25);
${pcss !== 'false' ? /* glsl */`    if (i < 2 && ${pcss}) { // penumbra segun lo lejos que este el proyector (comparaciones con sesgo creciente)
      float a = 0.0, b = 0.0;
      for (int k = 0; k < 4; k++) {
        float t = phi + float(k) * 1.5707963; vec2 o = vec2(cos(t), sin(t)) * inv * (k < 2 ? 0.10 : 0.22);
        a += ${name}_tap(p.xy + o, c.z, z - 2.5 * c.y); b += ${name}_tap(p.xy + o, c.z, z - 9.0 * c.y);
      }
      r += (1.0 - a * 0.25) * 0.05 + (1.0 - b * 0.25) * 0.13;${ample ? ` ${ample} = a * 0.25;` : ''}
    }` : ''}
    for (int k = 0; k < taps; k++) {
      float q = sqrt((float(k) + 0.5) / float(taps)), t = float(k) * 2.3999632 + phi;
      s += ${name}_tap(p.xy + vec2(cos(t), sin(t)) * q * r * inv, c.z, z);
    }
    s /= float(taps);
    return last ? mix(s, ${lluny}, smoothstep(0.86, 0.98, m)) : s;
  }
  return ${lluny};
}
`;
