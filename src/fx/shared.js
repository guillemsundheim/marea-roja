// Iluminacion y utilidades GLSL comunes a todos los sistemas de particulas.
import * as THREE from 'three';
import { LOOK_MAPA } from '../core/mapas/look.js';

/** Tono de lo que rebota el suelo de cada mapa sobre humo y polvo; sin dato, la arena. */
const REB = LOOK_MAPA.rebote ?? [0.52, 0.40, 0.28];

/** Uniforms compartidos (mismos objetos en todos los materiales; los de render, por referencia). */
export function createShared(ctx) {
  const ru = ctx.render?.uniforms ?? {};
  const u = {
    uTime: { value: 0 },
    uWind: { value: new THREE.Vector3(1.1, 0, -0.7) },
    uDeriva: { value: new THREE.Vector3() }, // lo que el viento ha llevado el aire hasta ahora (m)
    uSunDir: { value: ctx.sunDir },
    uSunColor: ru.sunColor ?? { value: new THREE.Vector3(11, 8, 5) }, // irradiancia del sol
    uSkyColor: { value: new THREE.Vector3(0.9, 1.0, 1.25) },          // radiancia media del cielo
    uGroundColor: { value: new THREE.Vector3(0.75, 0.52, 0.34) },     // radiancia media del suelo
    uDepth: ru.tDepth ?? { value: null }, uHasDepth: { value: ru.tDepth ? 1 : 0 },
    uRes: ru.resolution ?? { value: new THREE.Vector2(1600, 900) }, uNF: ru.cameraNF ?? { value: new THREE.Vector2(ctx.camera.near, ctx.camera.far) },
    uFlash: { value: new THREE.Vector4(0, 0, 0, 0) }, uFlashColor: { value: new THREE.Vector3(1, 0.55, 0.22) }, // luz de la explosion activa
  };
  const shadowOk = !!(ctx.render?.glsl?.shadow && ru.sunMats && ru.sunCasc && ru.tSunShadow);
  if (shadowOk) Object.assign(u, { tSunShadow: ru.tSunShadow, sunMats: ru.sunMats, sunCasc: ru.sunCasc });
  const fog = ctx.render?.glsl?.fog ?? 'vec3 applyAtmosphere(vec3 c, vec3 p){ return c; } float mrSkyVis(vec3 p){ return 1.0; }';
  /** Para el vertex: visibilidad del sol y del cielo en un punto. */
  const vis = `${fog}\n${shadowOk ? ctx.render.glsl.shadow : ''}
float fxSkyVis(vec3 p){ return ${/float\s+mrSkyVis/.test(fog) ? 'mrSkyVis(p)' : '1.0'}; }
float fxSunVis(vec3 p){ return ${shadowOk ? 'mrSunShadow(p, vec3(0.0), 0.37)' : 'fxSkyVis(p)'}; }\n`;
  let probed = false;
  return {
    u, fog, vis,
    frame() {
      u.uTime.value = ctx.time.t;
      if (!ru.resolution && ctx.renderer) ctx.renderer.getDrawingBufferSize(u.uRes.value);
      if (!probed && ctx.renderer) { probed = true; if (ctx.render?.glsl?.sky && ru.tSky) probeSky(ctx, u); }
    },
  };
}

/** Mide una vez la radiancia media del cielo (media ponderada por coseno) y estima la del suelo. */
function probeSky(ctx, u) {
  const r = ctx.renderer, rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false }), px = new Float32Array(4);
  const m = new THREE.ShaderMaterial({ uniforms: { tSky: ctx.render.uniforms.tSky }, depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `${ctx.render.glsl.sky}
void main(){ vec3 s = vec3(0.0); for (int i = 0; i < 128; i++) { float u = (float(i) + 0.5) / 128.0, a = float(i) * 2.3999632, q = sqrt(u); s += min(mrSky(vec3(cos(a) * q, sqrt(1.0 - u), sin(a) * q)), vec3(12.0)); } gl_FragColor = vec4(s / 128.0, 1.0); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(); mesh.frustumCulled = false; sc.add(mesh);
  const old = r.getRenderTarget(), auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.render(sc, new THREE.Camera()); r.readRenderTargetPixels(rt, 0, 0, 1, 1, px); r.setRenderTarget(old); r.shadowMap.autoUpdate = auto;
  rt.dispose(); m.dispose(); mesh.geometry.dispose();
  if (!(px[0] + px[1] + px[2] > 0) || !Number.isFinite(px[0])) return;
  u.uSkyColor.value.set(px[0], px[1], px[2]); const s = u.uSunColor.value, e = ctx.sunDir.y / Math.PI * 0.6;
  u.uGroundColor.value.set((s.x * e + px[0]) * REB[0], (s.y * e + px[1]) * REB[1], (s.z * e + px[2]) * REB[2]);
}

export const lightGLSL = /* glsl */`
uniform vec3 uSunDir, uSunColor, uSkyColor, uGroundColor, uFlashColor; uniform vec4 uFlash; uniform vec2 uRes, uNF;
#define SUN_R (uSunColor * 0.3183)
`;

/** Profundidad de la escena para particulas suaves: metros de margen -> 0..1. viewZ positivo hacia delante. */
export const softGLSL = /* glsl */`
uniform highp sampler2D uDepth; uniform float uHasDepth;
float softFade(float viewZ, float range){
  if (uHasDepth < 0.5) return 1.0;
  float d = texture(uDepth, gl_FragCoord.xy / uRes).r, n = uNF.x, f = uNF.y;
  #ifdef USE_REVERSED_DEPTH_BUFFER
    d = 1.0 - d;
  #endif
  return clamp((n * f / (f - d * (f - n)) - viewZ) / range, 0.0, 1.0);
}
`;

/** Trayectoria balistica analitica con rebotes en un plano; con rebote < 0 es un aleteo (confeti, hojas). */
export const ballisticGLSL = /* glsl */`
vec3 ballistic(vec3 p0, vec3 v0, float t, float drag, float g, float gy, float bounce, out float rest){
  rest = 0.0; float k = max(drag, 0.02);
  if (bounce < 0.0) {
    float d = (1.0 - exp(-k * t)) / k, vt = g / k; vec3 q = p0 + v0 * d; q.y -= vt * (t - d); q += uWind * (t - d) * 0.6;
    if (q.y < gy) { rest = 1.0; q.y = gy; }
    return q;
  }
  float h = max(p0.y - gy, 0.0), vy = v0.y, y = 0.0, left = t, used = 0.0; bool fly = false;
  for (int i = 0; i < 4; i++) {
    float th = (vy + sqrt(vy * vy + 2.0 * g * h)) / g;
    if (left < th) { y = h + vy * left - 0.5 * g * left * left; used += left; fly = true; break; }
    left -= th; used += th; vy = bounce * (g * th - vy); h = 0.0;
    if (vy < 0.35) break;
  }
  if (!fly) { rest = clamp(left * 4.0, 0.0, 1.0); used += min(left, 0.12); }
  float d = (1.0 - exp(-k * used)) / k;
  return vec3(p0.x + v0.x * d, gy + y, p0.z + v0.z * d);
}
`;
