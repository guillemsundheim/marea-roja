// Marcas de neumatico en cinta continua: goma en asfalto, surcos con relieve en arena, rodadas de sangre y agua.
import * as THREE from 'three';
import { DEF } from '../core/track.js';
import { AMPLE, neva } from './rodes.js';
const NEU = !!DEF.neu, VIDA = NEU ? '150.0, 240.0' : '45.0, 80.0'; // en la nieve la rodada se queda

export const MARK = { rubber: 0, sand: 1, blood: 2, wet: 3, dirt: 4, snow: 5 };
const STEP = 0.28, RECTO = 1.6; // m por tramo; en la nieve, tramos largos mientras la rueda va recta: la cinta dura casi una vuelta

export class RibbonSystem {
  constructor(ctx, shared, capacity) {
    this.ctx = ctx; this.cap = capacity; this.head = 0; this.top = 0; this.wrote = 0; this.head2 = this.half = NEU ? capacity >> 1 : capacity; this.wrote2 = 0; // en la nieve, media cinta es solo del jugador: los rivales no le borran las rodadas
    const n = capacity * 4, g = this.geometry = new THREE.BufferGeometry(), idx = new Uint32Array(capacity * 6);
    for (let i = 0; i < capacity; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const at = (name, k) => { const a = new THREE.BufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.pos = at('position', 3); this.nor = at('normal', 3); this.dat = at('aDat', 4); this.col = at('aTint', 4); // u, v(m), opacidad, tipo; color + nacimiento
    this.attrs = [this.pos, this.nor, this.dat, this.col];
    g.setDrawRange(0, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    const mat = this.material = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide, name: 'fx.rodadas' });
    if (NEU) Object.assign(mat, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); // premultiplicada: el brillo se suma entero y el alfa del suelo (su fraccion de luz ambiente) no se toca
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = shared.u.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aDat, aTint; uniform float uTime; varying vec4 vDat; varying vec4 vTint;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDat = aDat; vTint = aTint; vTint.a = uTime - aTint.a;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vDat, vTint; float fxH; float fxT;
float fxHash(vec2 p){ return fract(sin(dot(p, vec2(41.31, 289.17))) * 45758.5453); }
float fxN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fxHash(i), fxHash(i + vec2(1.0, 0.0)), f.x), mix(fxHash(i + vec2(0.0, 1.0)), fxHash(i + vec2(1.0, 1.0)), f.x), f.y); }
// perfil: x = -1..1 a traves, y = metros a lo largo -> altura
float fxTread(vec2 p){ float a = abs(p.x), rib = smoothstep(0.10, 0.16, abs(fract(a * 2.6 + 0.12) - 0.5)); float bar = smoothstep(0.18, 0.3, abs(fract(p.y * 9.0 + a * 1.4 + step(0.0, p.x) * 0.5) - 0.5)); return rib * mix(1.0, bar, 0.75); }
float fxRut(vec2 p){ float a = abs(p.x); return -smoothstep(0.74, 0.5, a) + 0.55 * exp(-pow((a - 0.82) / 0.11, 2.0)) + 0.35 * fxTread(p) * smoothstep(0.7, 0.5, a) + (fxN(vec2(p.x * 5.0, p.y * 14.0)) - 0.5) * 0.35; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{ fxT = floor(vDat.w + 0.5); vec2 p = vDat.xy; float a = abs(p.x), n = fxN(vec2(p.x * 9.0, p.y * 3.0)), n2 = fxN(p * vec2(26.0, 38.0)), life = 1.0 - smoothstep(${VIDA}, vTint.a);
  float edge = 1.0 - smoothstep(0.82, 1.0, a), al = vDat.z * life;
  if (fxT < 0.5) { float st = fxTread(p); al *= edge * mix(0.45, 1.0, st) * (0.55 + 0.45 * n) * (0.72 + 0.4 * n2) * mix(0.8, 1.12, smoothstep(0.25, 0.8, a)); diffuseColor.rgb = vec3(0.013, 0.012, 0.012); }
  else if (fxT < 1.5 || fxT > 3.5) { float h = fxRut(p); al *= (1.0 - smoothstep(0.86, 1.0, a + (n2 - 0.5) * 0.12)); diffuseColor.rgb = vTint.rgb * (0.9 + 0.3 * h) * (0.85 + 0.3 * n2); }
  else if (fxT < 2.5) { al *= edge * mix(0.25, 1.0, fxTread(p)) * smoothstep(0.1, 0.55, n * 0.7 + n2 * 0.3 + vDat.z * 0.35); diffuseColor.rgb = vTint.rgb; }
  else { al *= edge * (0.5 + 0.5 * n) * (1.0 - smoothstep(6.0, 14.0, vTint.a)); diffuseColor.rgb = vTint.rgb; }
  diffuseColor.a = al; if (al < 0.01) discard; }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = fxT < 0.5 ? 0.85 : fxT < 1.5 || fxT > 3.5 ? 0.95 : fxT < 2.5 ? 0.62 : 0.14;')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ float k = fxT < 0.5 ? 0.12 : fxT < 2.5 && fxT > 1.5 ? 0.1 : fxT < 1.5 || fxT > 3.5 ? 0.2 : 1.0; material.specularColor *= k; material.specularColorBlended *= k; material.specularF90 *= k; }')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (fxT > 0.5 && fxT < 1.5 || fxT > 3.5) {
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vDat.xy), s1 = dFdy(vDat.xy); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0);
  vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; T = normalize(T + 1e-6); B = normalize(B + 1e-6);
  float e = 0.03, h0 = fxRut(vDat.xy), hx = fxRut(vDat.xy + vec2(e, 0.0)) - h0, hy = fxRut(vDat.xy + vec2(0.0, e * 0.15)) - h0;
  float far = 1.0 - smoothstep(12.0, 45.0, length(vViewPosition)); normal = normalize(normal - (T * hx / e * 0.30 + B * hy / (e * 0.15) * 0.018) * mix(0.35, 1.0, far));
}`);
      if (NEU) neva(sh, shared, ctx);
    };
    mat.customProgramCacheKey = () => 'fx.rodadas';
    this.mesh = new THREE.Mesh(g, mat); this.mesh.name = 'fx.rodadas'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.receiveShadow = true; this.mesh.visible = false;
  }

  /** Estado por rueda. */
  static track() { return { on: false, x: 0, y: 0, z: 0, l: new Float32Array(3), r: new Float32Array(3), v: 0, a: 0, type: 0, has: false, dx: 0, dy: 0, dz: 0, propi: false, viu: -1, ult: -1, dl: 0, dr: 0, c: new Float32Array(3) }; }
  stop(t) { if (NEU && t.on && t.has && t.type === MARK.snow) this.acaba(t); t.on = false; t.has = false; }

  /** Avanza la cinta de una rueda. (x,y,z) contacto, n normal, w ancho, a opacidad 0..1. */
  extend(t, x, y, z, nx, ny, nz, w, type, a, cr, cg, cb) {
    if (!t.on || t.type !== type) { if (NEU) this.stop(t); t.on = true; t.has = false; t.x = x; t.y = y; t.z = z; t.a = 0; t.type = type; return; }
    const dx = x - t.x, dy = y - t.y, dz = z - t.z, d = Math.hypot(dx, dy, dz);
    if (d < STEP) return; if (d > 6) { t.on = false; return; } // teletransporte
    // lateral = normal x avance
    let sx = ny * dz - nz * dy, sy = nz * dx - nx * dz, sz = nx * dy - ny * dx; const sl = Math.hypot(sx, sy, sz) || 1, h = w * (type === 1 || type >= 4 ? 0.72 : 0.5); sx *= h / sl; sy *= h / sl; sz *= h / sl;
    const up = 0.014, bx = x + nx * up, by = y + ny * up, bz = z + nz * up;
    if (!t.has) { t.l[0] = t.x + nx * up + sx; t.l[1] = t.y + ny * up + sy; t.l[2] = t.z + nz * up + sz; t.r[0] = t.x + nx * up - sx; t.r[1] = t.y + ny * up - sy; t.r[2] = t.z + nz * up - sz; t.has = true; }
    let i; if (NEU && !t.propi) { i = this.head2; this.head2 = i + 1 < this.cap ? i + 1 : this.half; this.wrote2++; } else { i = this.head; this.head = (i + 1) % this.half; this.wrote++; } this.top = Math.max(this.top, i + 1);
    const P = this.pos.array, N = this.nor.array, D = this.dat.array, C = this.col.array, now = this.ctx.time.t, v1 = t.v + d;
    for (let k = 0; k < 4; k++) {
      const q = i * 4 + k, s = k & 1 ? -1 : 1, old = k < 2, p = q * 3, e = q * 4;
      if (old) { const m = s > 0 ? t.l : t.r; P[p] = m[0]; P[p + 1] = m[1]; P[p + 2] = m[2]; } else { P[p] = bx + sx * s; P[p + 1] = by + sy * s; P[p + 2] = bz + sz * s; const m = s > 0 ? t.l : t.r; m[0] = P[p]; m[1] = P[p + 1]; m[2] = P[p + 2]; }
      N[p] = nx; N[p + 1] = ny; N[p + 2] = nz; D[e] = s; D[e + 1] = old ? t.v : v1; D[e + 2] = old ? t.a : a; D[e + 3] = type; C[e] = cr; C[e + 1] = cg; C[e + 2] = cb; C[e + 3] = now;
    }
    t.x = x; t.y = y; t.z = z; t.v = v1; t.a = a;
  }

  // ---- nieve
  /** Ranura nueva del anillo que le toca: media cinta es solo del jugador. */
  ranura(t) { let i; if (t.propi) { i = this.head; this.head = (i + 1) % this.half; this.wrote++; } else { i = this.head2; this.head2 = i + 1 < this.cap ? i + 1 : this.half; this.wrote2++; } this.top = Math.max(this.top, i + 1); return i; }
  /** Cuantos tramos lleva reservados el anillo desde la ranura i (ella incluida). */
  retard(t, i) { const n = t.propi ? this.half : this.cap - this.half; return ((t.propi ? this.head : this.head2) - i + n) % n || n; }
  /** Marca una ranura ya reservada para volver a subirla. */
  bruta(t, i) { const r = this.retard(t, i); if (t.propi) this.wrote = Math.max(this.wrote, r); else this.wrote2 = Math.max(this.wrote2, r); }
  /**
   * Avanza la rodada de una rueda en la nieve. h: semiancho del neumatico; a: fuerza; fo: hondura; pa: patinada; ge: hielo (0..1).
   * El ultimo tramo esta vivo: su punta va pegada a la rueda y se fija al llegar a su largo, que en recta es mucho mayor (asi la cinta dura casi una vuelta).
   */
  roda(t, x, y, z, nx, ny, nz, h, a, fo, pa, ge) {
    if (!t.on || t.type !== MARK.snow) { this.stop(t); t.on = true; t.has = false; t.viu = t.ult = -1; t.x = x; t.y = y; t.z = z; t.a = 0; t.type = MARK.snow; t.dx = t.dy = t.dz = t.dl = t.dr = 0; t.c[0] = fo; t.c[1] = pa; t.c[2] = ge; return; }
    const dx = x - t.x, dy = y - t.y, dz = z - t.z, d = Math.hypot(dx, dy, dz); if (d < 0.05 || (d < STEP && t.viu >= 0 && this.retard(t, t.viu) > 160)) return; if (d > 6) { this.stop(t); return; } // casi parado entre coches lanzados no obliga a subir medio anillo; mas de 6 m es teletransporte
    a = Math.min(a, t.a + d); let sx = ny * dz - nz * dy, sy = nz * dx - nx * dz, sz = nx * dy - ny * dx; const sl = Math.hypot(sx, sy, sz) || 1, w = h * (AMPLE[0] + (AMPLE[1] - AMPLE[0]) * fo) / sl; sx *= w; sy *= w; sz *= w;
    const up = 0.014, bx = x + nx * up, by = y + ny * up, bz = z + nz * up;
    if (!t.has) { t.l[0] = t.x + nx * up + sx; t.l[1] = t.y + ny * up + sy; t.l[2] = t.z + nz * up + sz; t.r[0] = t.x + nx * up - sx; t.r[1] = t.y + ny * up - sy; t.r[2] = t.z + nz * up - sz; t.has = true; }
    const q = Math.hypot(dx, dz) || 1, fix = d >= STEP && !(d < RECTO && dx * t.dx + dz * t.dz > 0.9998 * q && Math.abs(dy - t.dy * d) < 0.012 && Math.abs(pa - t.c[1]) < 0.12 && Math.abs(fo - t.c[0]) < 0.12);
    if (fix) { if (fo > 0.3) { const T = this.ctx.track, h0 = T.heightAt(x, z), k = (v) => Math.min(0.16, Math.max(-0.10, v)); t.dl = k(T.heightAt(x + sx, z + sz) - h0 - sy); t.dr = k(T.heightAt(x - sx, z - sz) - h0 + sy); } else t.dl = t.dr = 0; } // la cinta honda es ancha: los cantos siguen el terreno (consulta cara: solo al fijar el tramo)
    if (t.viu < 0) t.viu = this.ranura(t); else this.bruta(t, t.viu);
    const i = t.viu, P = this.pos.array, N = this.nor.array, D = this.dat.array, C = this.col.array, now = this.ctx.time.t, l = t.l, r = t.r, c = t.c;
    for (let k = 0; k < 4; k++) {
      const j = i * 4 + k, s = k & 1 ? -1 : 1, old = k < 2, p = j * 3, e = j * 4, m = s > 0 ? l : r;
      P[p] = old ? m[0] : bx + sx * s; P[p + 1] = old ? m[1] : by + sy * s + (s > 0 ? t.dl : t.dr); P[p + 2] = old ? m[2] : bz + sz * s; N[p] = nx; N[p + 1] = ny; N[p + 2] = nz;
      D[e] = s; D[e + 1] = old ? t.v : t.v + d; D[e + 2] = old ? t.a : a; D[e + 3] = MARK.snow; C[e] = old ? c[0] : fo; C[e + 1] = old ? c[1] : pa; C[e + 2] = old ? c[2] : ge; C[e + 3] = now;
    }
    if (!fix) return;
    t.dx = dx / q; t.dz = dz / q; t.dy = dy / d; l[0] = bx + sx; l[1] = by + sy + t.dl; l[2] = bz + sz; r[0] = bx - sx; r[1] = by - sy + t.dr; r[2] = bz - sz;
    t.x = x; t.y = y; t.z = z; t.v = (t.v + d) % 900; t.a = a; c[0] = fo; c[1] = pa; c[2] = ge; t.viu = -1; t.ult = i;
  }
  /** Fin de una rodada: la punta muere a cero en vez de cortarse. */
  acaba(t) { const i = t.viu >= 0 ? t.viu : t.ult; t.viu = -1; if (i < 0) return; const D = this.dat.array; D[i * 16 + 10] = D[i * 16 + 14] = 0; this.bruta(t, i); }

  flush() {
    if (!this.wrote && !this.wrote2) return;
    for (const at of this.attrs) { at.clearUpdateRanges(); at.needsUpdate = true; }
    this.puja(0, this.half, this.head, this.wrote); if (NEU) this.puja(this.half, this.cap - this.half, this.head2 - this.half, this.wrote2);
    this.wrote = this.wrote2 = 0; this.mesh.visible = true; this.geometry.setDrawRange(0, this.top * 6);
  }
  /** Sube los ultimos `w` tramos del anillo que empieza en `o` y mide `cap`. */
  puja(o, cap, head, w) {
    if (!w) return; const n = Math.min(w, cap), end = head || cap, start = end - n;
    for (const at of this.attrs) { const k = at.itemSize * 4; if (start >= 0) at.addUpdateRange((o + start) * k, n * k); else { at.addUpdateRange(o * k, end * k); at.addUpdateRange((o + cap + start) * k, -start * k); } }
  }
  clear() { this.dat.array.fill(0); this.head = this.top = 0; this.head2 = this.half; this.wrote = this.half; this.wrote2 = this.cap - this.half; this.flush(); this.mesh.visible = false; this.geometry.setDrawRange(0, 0); }
}
