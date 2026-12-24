// Pase a pantalla completa minimo (un triangulo, GLSL3, sin estado de three de por medio).
import * as THREE from 'three';

const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false;
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const mesh = new THREE.Mesh(geo); mesh.frustumCulled = false; scene.add(mesh);

const VERT = 'in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// Sin precision propia, en GLSL ES los sampler2D son lowp: en un telefono la profundidad y el HDR saldrian a escalones
export class FullPass {
  /** uniforms: {nombre: valor} o {nombre: {value}} (compartido por referencia). */
  constructor(frag, uniforms = {}, { defines = {}, blending = THREE.NoBlending, name = 'pase' } = {}) {
    this.u = {};
    for (const k in uniforms) { const v = uniforms[k]; this.u[k] = v !== null && typeof v === 'object' && 'value' in v ? v : { value: v }; }
    this.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DShadow;\n' + frag,
      uniforms: this.u, defines, depthTest: false, depthWrite: false, blending, transparent: blending !== THREE.NoBlending, name,
    });
  }
  /** Dibuja en el render target ya fijado. */
  draw(renderer) { mesh.material = this.material; renderer.render(scene, cam); }
  to(renderer, target) { renderer.setRenderTarget(target); this.draw(renderer); }
  dispose() { this.material.dispose(); }
}
