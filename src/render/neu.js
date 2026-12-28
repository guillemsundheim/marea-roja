// Nieve: GLSL comun al terreno y a los objetos. Solo se inserta si el mapa declara DEF.neu; los demas mapas compilan el mismo texto de siempre.
import { DEF } from '../core/track.js';

const f = (x) => { const s = Number(x).toPrecision(5); return /[.e]/.test(s) ? s : s + '.0'; };
export const NEU = DEF.neu ? {
  /** N.y desde la que una cara coge nieve (empieza, llena): roca y taludes. */ roca: [0.60, 0.76],
  /** Bosque oscuro lejano que asoma entre la nieve: cobertura 0..1 y cota (m) donde se acaba. */ bosc: 0.45, cotaBosc: [150, 330],
  /** Objetos: [empieza, llena] de N.y, y lo mismo para el follaje (normales curvadas). */ capa: [0.52, 0.74], capaFulla: [0.35, 0.85],
  color: [0.86, 0.885, 0.92], ombra: [0.90, 0.985, 1.10], espurna: 1, ...DEF.neu } : null;
const v2 = (a) => `vec2(${a.map(f)})`, v3 = (a) => `vec3(${a.map(f)})`;

/** Ruido, destellos y constantes. Va en los dos sitios (terreno: COMMON; objetos: lights_pars_begin); la guarda evita repetirlo. */
export const neuGLSL = (sunDir) => NEU ? /* glsl */`
#ifndef NV_GLSL
#define NV_GLSL
const vec3 NV_COL = ${v3(NEU.color)}, NV_OMBRA = ${v3(NEU.ombra)}, NV_SOL = ${v3([sunDir.x, sunDir.y, sunDir.z])}; const vec2 NV_ROCA = ${v2(NEU.roca)};
float nvT = 0.0; // cuanta nieve hay encima del objeto (CAPA)
float nvLluny = 1.0, nvProp = 1.0, nvAmple = -1.0, nvPrim = 9.0; vec3 nvOff = vec3(0.0); // sol mas alla de las cascadas, tope de la sombra, sombra desenfocada ~15 cm (PCSS) y m de nieve que cruza la luz hasta este punto (9: no pasa); nvOff: desde donde se mira la sombra
// Luz que se difunde dentro de la nieve; se suma a la de Lambert (s * nl). El azul viaja mas lejos que el rojo: el terminador se redondea y se tine,
// el canto de cada sombra es calido por la luz y azul por dentro, y lo delgado (cantos, cornisas, ramas cargadas) se enciende a contraluz.
vec3 nvDins(vec3 C0, vec3 alb, float nl, float vl, float s){
  const vec3 w = vec3(0.10, 0.19, 0.38); vec3 x = clamp(vec3(nl) + w, vec3(0.0), 2.0 * w), t = x * x / (4.0 * w) + max(vec3(nl) - w, vec3(0.0));
  float e = s * (1.0 - s); vec3 s3 = vec3(s) + e * (1.0 - 2.0 * s) * vec3(-0.45, 0.02, 0.48) + e * vec3(0.0, 0.03, 0.045); if (nvAmple >= 0.0) s3 = mix(s3, vec3(nvAmple), vec3(0.0, 0.025, 0.045));
  if (nvPrim < 3.0) { float c = max(-vl, 0.0); c *= c; t += exp(-nvPrim * vec3(3.6, 2.5, 1.7)) * (0.26 * smoothstep(0.15, -0.45, nl) + 0.85 * c * c * (1.0 - 0.75 * smoothstep(0.0, 0.5, nl))); }
  return C0 * RECIPROCAL_PI * alb * (clamp(s3, 0.0, 1.0) * t - s * max(nl, 0.0));
}
float nvH(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float nvN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(nvH(i), nvH(i+vec2(1,0)), f.x), mix(nvH(i+vec2(0,1)), nvH(i+vec2(1,1)), f.x), f.y); }
// Destellos: un cristal por celda de 1-2 pixeles (la celda se dobla cada vez que se dobla la distancia) con una cara al azar; brilla si mira hacia la bisectriz.
float nvEspurna(vec3 p, vec3 V, float D){
  float fade = smoothstep(45.0, 12.0, D); if (fade <= 0.0) return 0.0; float s = 0.006 * exp2(floor(log2(max(D * 0.33, 1.0))));
  uvec3 v = uvec3(ivec3(floor(p / s))); v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  vec3 r = normalize(vec3(v & 0xffffu) / 32767.5 - 1.0); float g = max(dot(r, normalize(V + NV_SOL)), 0.0); g *= g; g *= g; g *= g; g *= g; g *= g; g *= g; return g * g * fade; // ^128
}
#endif
` : '';

/** Capa de nieve sobre cualquier material con el define NEU_CAPA (vec2: N.y donde empieza y donde esta llena). Va justo antes de lights_physical_fragment. */
export const CAPA = NEU ? /* glsl */`
#if defined( NEU_CAPA ) && defined( USE_FOG )
	{
		vec3 nvG = transformNormalByInverseViewMatrix( nonPerturbedNormal, viewMatrix ), nvM = transformNormalByInverseViewMatrix( normal, viewMatrix );
		float nvR = nvN( vAtmosPos.xz * 1.9 + vAtmosPos.y * 0.7 ) * 0.6 + nvN( vAtmosPos.xz * 7.3 + vAtmosPos.y * 3.0 ) * 0.4;
		#ifdef NEU_FULLA
			nvR = nvN( vAtmosPos.xz * 2.7 + vAtmosPos.y * 1.9 ) * 0.5 + nvN( vAtmosPos.xz * 11.0 + vAtmosPos.y * 9.0 ) * 0.5; // grumos: la hoja asoma
		#endif
		vec2 nvC = NEU_CAPA; nvT = smoothstep( nvC.x, nvC.y, nvG.y * 0.75 + nvM.y * 0.25 + ( nvR - 0.5 ) * NEU_GRA ) * mrSkyVis( vAtmosPos );
		#ifdef NEU_AO
			nvT *= smoothstep( 0.30, 0.62, NEU_AO );
		#endif
		diffuseColor.rgb = mix( diffuseColor.rgb, NV_COL * ( 0.94 + 0.08 * nvR ), nvT ); roughnessFactor = mix( roughnessFactor, 0.82, nvT ); metalnessFactor *= 1.0 - nvT; totalEmissiveRadiance *= 1.0 - nvT;
		normal = normalize( mix( normal, nonPerturbedNormal, nvT * 0.8 ) );
		#ifdef NEU_FULLA
			nvPrim = 0.12;
		#else
			nvPrim = 0.40;
		#endif
	}
#endif
` : '';
/** Defines de un material que recibe nieve. a: [empieza, llena] de N.y; ao: expresion GLSL de oclusion (0..1) que la quita de debajo de los aleros. */
export const capaDefines = (a, { ao, fulla } = {}) => ({ NEU_CAPA: v2(a), NEU_GRA: fulla ? '0.90' : '0.34', ...(ao && { NEU_AO: ao }), ...(fulla && { NEU_FULLA: 1 }) });
