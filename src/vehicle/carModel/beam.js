// Haz de los faros dentro del tunel: una caja delante del coche que relee color y profundidad de lo ya dibujado y suma la luz
// donde cae el haz. Ilumina calzada, paredes, coches y banistas con una sola llamada; fuera del tunel no se dibuja.
import * as THREE from 'three';

const W = 15, H = 6.4, Z0 = 1.6, LEN = 36, MAX_DIST = 90;
let geometry = null, material = null, owner = null;

function beamMaterial(ctx) {
  const U = ctx.render?.uniforms, G = ctx.render?.glsl?.depth; if (!U?.tDepth || !U.tOpaque || !U.resolution || !U.cameraNF || !G) return null;
  if (material && owner === ctx) return material;
  owner = ctx;
  return material = new THREE.ShaderMaterial({
    name: 'car_haz', transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { tDepth: U.tDepth, tOpaque: U.tOpaque, resolution: U.resolution, cameraNF: U.cameraNF, uK: { value: 0 }, uLamp: { value: new THREE.Vector3(0.6, 0.7, 2.2) } },
    vertexShader: /* glsl */`varying vec3 vL, vV; varying vec3 vCam; void main(){ vL = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vV = mv.xyz; vCam = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec3 vL, vV; varying vec3 vCam; uniform sampler2D tOpaque; uniform vec2 resolution; uniform float uK; uniform vec3 uLamp;
${G}
float cone(vec3 d){ if (d.z < .05) return 0.; vec2 a = d.xy / d.z; a.y += .045; return exp(-a.x * a.x * 4.5 - a.y * a.y * (a.y > 0. ? 45. : 16.)) / (1. + d.z * d.z * .006); }
void main(){
  vec2 uv = gl_FragCoord.xy / resolution; float z = mrSceneDepth(uv); vec3 p = vCam + (vL - vCam) * (z / max(-vV.z, 1e-3));
  if (p.z < uLamp.z || p.z > ${(Z0 + LEN).toFixed(1)}) discard;
  float k = (cone(p - uLamp) + cone(p - uLamp * vec3(-1., 1., 1.))) * smoothstep(${(Z0 + LEN).toFixed(1)}, 18., p.z) * smoothstep(0., .8, p.z - uLamp.z);
  // lo de debajo esta tenido de sodio: se compensa para que el haz salga casi blanco
  vec3 c = min(textureLod(tOpaque, uv, 0.).rgb, vec3(1.2)) * vec3(1., 1.65, 3.1); gl_FragColor = vec4(c * vec3(1., .93, .80) * k * uK, 0.);
}`,
  });
}

class Beam extends THREE.Mesh {
  constructor(ctx, mat, u, lamp) {
    super(geometry ??= new THREE.BoxGeometry(W, H, LEN).translate(0, H / 2 - 1.2, Z0 + LEN / 2), mat);
    this.name = 'haz'; this.renderOrder = 6; this.castShadow = false; this.userData.noRegister = true; this.userData.noShadow = true; this.ctx = ctx; this.head = u.uHead; this.lamp = lamp; this.dark = 0;
  }
  raycast() {}
  intersectsFrustum(f) {
    const { ctx } = this, e = this.matrixWorld.elements, c = ctx.camera.position; if (!this.head.value || f.minRadius !== undefined) return false;
    if ((e[12] - c.x) ** 2 + (e[14] - c.z) ** 2 > MAX_DIST * MAX_DIST) return false;
    this.dark = ctx.terrain?.tunnelDarkness?.(e[12] + e[8] * 5, e[14] + e[10] * 5) ?? 0;
    return this.dark > 0.03 && super.intersectsFrustum(f);
  }
  onBeforeRender(r, s, cam, g, m) { m.uniforms.uK.value = 6.5 * this.dark; m.uniforms.uLamp.value.copy(this.lamp); m.uniformsNeedUpdate = true; }
}

/** Malla del haz para un coche (null si no hay render propio). lamp: posicion del faro izquierdo en ejes del coche. */
export function headlightBeam(ctx, u, lamp) { const m = beamMaterial(ctx); return m && new Beam(ctx, m, u, lamp); }
export const beamSample = (ctx) => { const m = beamMaterial(ctx); return m && new THREE.Mesh(new THREE.BoxGeometry(), m); };
