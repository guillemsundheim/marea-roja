// Material de las casas fusionadas de Tarragona: el uber de props (capas PBR) con las ventanas, balcones y porticones dibujados en el sombreador.
// Una pared cuesta dos triangulos por lejos que este, y como la rejilla se filtra con el tamano del pixel no hierve en el horizonte.
// aFac: x = huecos a lo largo, y = plantas desde la calle, z = estilo + (semilla + 0.5) / 256, w = plantas + ancho del hueco / 16. Estilo 0: superficie normal.
import * as THREE from 'three';
import { LAYER as L } from '../assets.js';
import { MOVIL } from '../../../core/device.js';
import { ligero } from '../../../core/ligero.js';
import { need, traer } from '../../../core/need.js';

/** Estilos de pared. */
export const EST = { LLIS: 0, VELLA: 1, BALCONS: 2, MODERN: 3, DARRERE: 4, PALAU: 5, NAU: 6, TERRA: 7, MURAL: 8 };

const GLSL = /* glsl */`
varying vec4 vFac; float fcVidre = 0.0;
uint fcH(uvec2 c, uint s) { uint h = c.x * 0x9E3779B1u ^ c.y * 0x85EBCA77u ^ s * 0xC2B2AE3Du; h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; return h ^ (h >> 15); }
vec4 fcR(uint h) { return vec4(h & 255u, (h >> 8) & 255u, (h >> 16) & 255u, h >> 24) / 255.0; }
float fcC(float x, float a, float b, float w) { return clamp((b - x) / w + 0.5, 0.0, 1.0) - clamp((a - x) / w + 0.5, 0.0, 1.0); } // cobertura del pixel por el intervalo a..b
vec3 terra(vec3 c, vec4 dd, float taca) { // enlosado: aFac.xy en metros, a lo largo y a traves
  vec2 p = vFac.xy, w = max(max(abs(dd.xy), abs(dd.zw)), vec2(0.004)); float f = floor(p.y / 0.5), u = p.x / 0.9 + 0.5 * mod(f, 2.0); vec4 r = fcR(fcH(uvec2(vec2(floor(u) + 4096.0, f + 64.0)), 5u));
  float lluny = clamp(max(w.x, w.y) * 2.2, 0.0, 1.0), j = max(fcC(abs(fract(u) - 0.5), 0.489, 0.6, w.x / 0.9), fcC(abs(fract(p.y / 0.5) - 0.5), 0.48, 0.6, w.y / 0.5));
  c *= mix(0.86 + 0.24 * r.x, 0.98, lluny) * mix(0.80, 1.10, taca); c = mix(c, c * 0.5, j * (1.0 - lluny)); float b = max(fcC(abs(fract(p.x / 6.3) - 0.5), 0.0, 0.05, w.x / 6.3), fcC(p.y, 5.0, 5.5, w.y)); return mix(c, c * vec3(0.62, 0.52, 0.47), b);
}
uniform sampler2D uMural;
vec3 mural(vec3 c, vec4 dd, float taca) { // medianera pintada: aFac.xy en la lamina, w = 0 en el revoco de alrededor. La lamina llega multiplicada por su alfa
  c *= mix(0.80, 1.06, taca); if (vFac.w < 0.5) return c; vec4 m = textureGrad(uMural, vFac.xy, dd.xy, dd.zw); return mix(c, min(m.rgb / max(pow(m.a, 2.2), 0.02), vec3(1.0)) * mix(0.84, 1.04, taca), m.a);
}
vec3 facana(vec3 paret, vec4 dd, float taca) {
  if (vFac.z > 7.9) return mural(paret, dd, taca);
  if (vFac.z > 6.9) return terra(paret, dd, taca);
  float st = floor(vFac.z), sd = floor(fract(vFac.z) * 256.0), n = floor(vFac.w), bw = fract(vFac.w) * 16.0; const float fh = 3.1;
  vec2 d = max(abs(dd.xy), abs(dd.zw)), c = max(vec2(0.0), vec2(floor(vFac.x), min(floor(vFac.y), n - 1.0))), q = vFac.xy - c; float x = (q.x - 0.5) * bw, y = q.y * fh, wx = max(d.x * bw, 0.004), wy = max(d.y * fh, 0.004);
  uint us = uint(sd); vec4 r = fcR(fcH(uvec2(c), us)), up = fcR(fcH(uvec2(c + vec2(0.0, 1.0)), us)), R = fcR(fcH(uvec2(7u, 13u), us)), Q = fcR(fcH(uvec2(3u, 5u), us));
  float top = step(n - 1.5, c.y), baix = step(c.y, 0.5); // ultima planta y bajos
  // suciedad: chorretones bajo la cornisa y humedad al pie
  paret *= mix(0.80, 1.06, taca) * (1.0 - 0.16 * smoothstep(n - 0.5, n, vFac.y) * (0.5 + taca)) * (1.0 - 0.20 * smoothstep(0.35, 0.0, vFac.y));
  vec3 post = R.x < 0.40 ? vec3(0.150, 0.085, 0.045) : R.x < 0.72 ? vec3(0.045, 0.110, 0.070) : R.x < 0.88 ? vec3(0.34, 0.31, 0.25) : vec3(0.060, 0.110, 0.150), marc = mix(paret * 1.12, vec3(0.62, 0.50, 0.33), step(0.45, R.y)), ferro = vec3(0.016, 0.018, 0.018);
  float hi = 1.0, a = 0.5, y0 = 0.05, y1 = 2.42, balco = 0.0, balcoUp = 0.0, ample = 0.42, arc = 0.0;
  if (st < 1.5) { // casa vieja: ventanas desiguales, balcon en las primeras plantas
    balco = (1.0 - baix) * step(r.x, 0.62 - 0.30 * top); balcoUp = step(up.x, 0.62 - 0.30 * step(n - 2.5, c.y)) * (1.0 - top); hi = step(r.y, 0.86);
    if (balco < 0.5) { a = 0.30 + 0.16 * r.z; y0 = 0.95; y1 = 1.75 + 0.45 * r.w; } a = min(a, bw * 0.3);
    if (baix > 0.5) { a = r.z < 0.45 ? 0.95 : 0.5; a = min(a, bw * 0.36); y0 = r.z < 0.8 ? 0.0 : 1.5; y1 = r.z < 0.45 ? 2.75 : 2.3; hi = 1.0; arc = step(r.w, 0.6); }
  } else if (st < 2.5) { balco = (1.0 - baix) * (1.0 - top * step(R.z, 0.35)); balcoUp = 1.0 - top; if (c.y > n - 2.5 && R.z < 0.35) balcoUp = 0.0; ample = c.y < 1.5 && Q.x < 0.6 ? 9.0 : 0.42; if (balco < 0.5) { y0 = 0.8; y1 = 2.1; a = 0.45; } if (baix > 0.5) { a = bw * 0.36; y0 = 0.0; y1 = 2.6; } }
  else if (st < 3.5) { a = bw * 0.44; y0 = 0.05; y1 = 2.45; balco = 1.0 - baix; balcoUp = 1.0 - top; ample = 9.0; }
  else if (st < 4.5) { hi = step(r.y, 0.34) * (1.0 - baix); a = 0.24 + 0.2 * r.z; y0 = 1.0; y1 = 1.6 + 0.6 * r.w; }
  else if (st < 5.5) { a = 0.46; y0 = 0.85; y1 = 2.3; arc = top; if (top > 0.5) { a = bw * 0.34; y0 = 0.7; } if (baix > 0.5) { a = 0.4; y0 = 1.5; y1 = 2.4; } }
  else { a = bw * 0.36; y0 = 0.2; y1 = 2.5; arc = 1.0; }
  if (arc > 0.5) { float e = max(0.0, 1.0 - (x * x) / (a * a)); y1 -= min(a, 0.8) * (1.0 - sqrt(e)); }
  float V = fcC(y, y0, y1, wy), buit = hi * fcC(x, -a, a, wx) * V, vora = hi * fcC(x, -a - 0.15, a + 0.15, wx) * fcC(y, y0 - 0.12, y1 + 0.16, wy);
  vec3 col = mix(paret, marc, vora * (st < 2.5 ? 0.85 : 0.25));
  if (st < 2.5 && baix < 0.5 && ample < 1.0 && R.w < 0.38) col = mix(col, post * (0.85 + 0.15 * mix(sin(y * 78.0), 0.0, clamp(wy * 20.0, 0.0, 1.0))), hi * fcC(abs(x), a + 0.04, a + 0.5, wx) * fcC(y, y0, y1, wy)); // porticones abiertos
  // hueco: cristal, porticones cerrados o persiana a media asta, con la sombra del dintel
  float tancat = step(0.70, r.z) * (1.0 - baix) * step(st, 2.5), pers = fcC(y, y1 - (y1 - y0) * (0.25 + 0.6 * r.w), y1, wy) * step(st > 2.5 && st < 3.5 ? 0.62 : 0.42, r.w) * (1.0 - tancat);
  vec3 dins = mix(vec3(0.030, 0.036, 0.042), vec3(0.20, 0.17, 0.12), 0.5 * r.w * fcC(abs(x), a * 0.55, a, wx)); dins = mix(dins, marc * 0.42, fcC(abs(x), 0.0, 0.035, wx) * 0.8);
  vec3 tela = st > 2.5 && st < 3.5 ? (Q.y < 0.3 ? vec3(0.34, 0.19, 0.10) : Q.y < 0.5 ? vec3(0.11, 0.20, 0.14) : Q.y < 0.8 ? vec3(0.50, 0.44, 0.33) : vec3(0.30, 0.31, 0.30)) : Q.y < 0.4 ? vec3(0.36, 0.24, 0.13) : Q.y < 0.7 ? vec3(0.07, 0.17, 0.10) : vec3(0.52, 0.49, 0.42);
  dins = mix(dins, tela, pers); dins = mix(dins, post * (0.78 + 0.22 * mix(sin(y * 78.0), 0.0, clamp(wy * 20.0, 0.0, 1.0))), tancat); if (baix > 0.5 && st < 1.5 && r.z >= 0.45) dins = vec3(0.090, 0.050, 0.028);
  dins *= mix(1.0, 0.36, fcC(y, y1 - 0.34, y1 + 0.02, wy)) * mix(1.0, 0.55, fcC(x, -a, -a + 0.10, wx)); col = mix(col, dins, buit); fcVidre = buit * (1.0 - pers) * (1.0 - tancat) * (1.0 - baix * step(st, 1.5));
  // balcones: losa, barandilla, y su sombra en la planta de abajo
  float om = min(a + ample, bw * 0.5 + 0.01), sota = fcC(x, -om, om, wx);
  col *= 1.0 - 0.50 * balcoUp * hi * sota * smoothstep(fh - 1.15, fh - 0.35, y); col = mix(col, vec3(0.40, 0.33, 0.23), balcoUp * sota * fcC(y, fh - 0.12, fh, wy));
  if (balco * hi > 0.5) {
    float b = fcC(x, -om, om, wx) * fcC(y, 0.0, 1.0, wy), barra = mix(fcC(fract(x / 0.13 + 0.5) - 0.5, -0.075, 0.075, max(wx / 0.13, 0.01)) , 0.24, clamp(wx * 14.0, 0.0, 1.0));
    if (st > 2.5) { col = mix(col, Q.z < 0.55 ? paret * 0.94 : vec3(0.30, 0.31, 0.30), b * (Q.z < 0.55 ? 1.0 : 0.7)); fcVidre *= 1.0 - b; }
    else { col = mix(col, ferro, b * barra); col = mix(col, ferro, fcC(x, -om, om, wx) * fcC(y, 0.97, 1.03, wy)); fcVidre *= 1.0 - 0.5 * b;
      if (r.y > 0.955) { float s9 = (x + 0.75) * 6.0, roja = clamp(0.5 + 2.0 * sin(s9 * 3.14159) / max(1.0, wx * 40.0), 0.0, 1.0); col = mix(col, mix(vec3(0.80, 0.52, 0.012), vec3(0.55, 0.008, 0.012), roja), fcC(x, -0.75, 0.75, wx) * fcC(y, -0.05, 0.98, wy)); } // senyera
      else if (r.y > 0.80 && r.y < 0.86) { vec4 t = fcR(fcH(uvec2(uint(max(0.0, floor(x * 2.4 + 9.0))), 3u), us + uint(r.x * 255.0))); col = mix(col, t.xyz * t.xyz * 0.7 + 0.06, fcC(x, -om * 0.9, om * 0.9, wx) * fcC(y, 0.28 + 0.4 * t.w, 0.95, wy) * step(0.2, t.x)); } } // ropa tendida
  }
  return col;
}
`;

/** Lamina de los murales: hasta que llega, y si no llega, revoco liso. */
function lamina() {
  const u = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }, url = (import.meta.env?.DEV ? 'public/models/props/' : 'models/props/') + 'tarragona_murals.webp'; u.value.needsUpdate = true;
  need(async () => createImageBitmap(await (await traer(ligero(url)).catch((e) => { if (MOVIL) return traer(url); throw e; })).blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' })).then((im) => { const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MOVIL ? 4 : 8; t.needsUpdate = true; u.value = t; }, (e) => console.warn('[ciutat] sin murales:', e.message)); return u;
}

export function materialCiutat({ U }) {
  const uMural = lamina();
  const M = new THREE.MeshStandardMaterial({ name: 'props_ciutat', roughness: 1, metalness: 1 }), canvia = (s, a, b) => { if (!s.includes(a)) console.warn('[ciutat] falta en el shader:', a); return s.replace(a, b); };
  M.defines = { ...M.defines, ...U.defines };
  M.onBeforeCompile = (sh) => {
    U.onBeforeCompile(sh); sh.uniforms.uMural = uMural;
    sh.vertexShader = canvia(canvia(sh.vertexShader, '#include <common>', '#include <common>\nattribute vec4 aFac; varying vec4 vFac;'), '#include <begin_vertex>', '#include <begin_vertex>\nvFac = aFac;');
    sh.fragmentShader = canvia(sh.fragmentShader, 'void main() {', GLSL + 'void main() {');
    sh.fragmentShader = canvia(sh.fragmentShader, 'float roughnessFactor = pNr.b;', `float roughnessFactor = pNr.b;
      { vec4 fcD = vec4(dFdx(vFac.xy), dFdy(vFac.xy)); float fcT = texture(uMatA, vec3(vPUv * vec2(0.23, 0.07), 1.0)).r;
        if (pLayer == ${L.teja}.0) diffuseColor.rgb = mix(dot(diffuseColor.rgb, vec3(0.45, 0.4, 0.15)) * vec3(1.42, 1.08, 0.80), diffuseColor.rgb, 0.42); // teja vieja, quemada por el sol
        if (vFac.z >= 1.0) { diffuseColor.rgb = facana(diffuseColor.rgb, fcD, fcT); roughnessFactor = mix(roughnessFactor, 0.16, fcVidre); } }`);
  };
  M.customProgramCacheKey = () => 'props_ciutat2'; return M;
}
