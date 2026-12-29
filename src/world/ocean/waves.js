// Modelo del oleaje: la MISMA matematica en GLSL (superficie) y en JS (heightAt, cosas que flotan).
//  - mar abierto: suma de olas Gerstner (las cortas viven en la textura de detalle, ver bake.js)
//  - rompientes: trenes de olas que avanzan hacia la orilla segun la distancia a costa D
//  - resaca: lamina de agua que sube y baja por la arena tras cada rompiente
import { rng, clamp, lerp, smoothstep } from '../../core/noise.js';
import { COSTA } from '../../core/track.js';
import { costaGLSL } from '../../core/costa.js';

export const G = 9.81;
export const NW = 12;
/** Periodo (s) de las rompientes. */
export const T_SHORE = 4.7;
/** Duracion de una lamida de resaca, en periodos. */
export const A_SWASH = 1.7;
const TAU2 = Math.PI * 2;

// ---------------------------------------------------------------- olas de mar abierto
export const WAVES = (() => {
  const r = rng(4711), out = [];
  for (let i = 0; i < NW; i++) {
    const L = 58 * Math.pow(0.79, i) * (0.94 + 0.12 * r());
    const k = TAU2 / L, spread = lerp(0.5, 1.15, i / (NW - 1));
    // la mar viene de fuera hacia la playa, algo cruzada
    const ang = -Math.PI / 2 - 0.32 + (r() * 2 - 1) * spread;
    const ka = 0.026 + 0.028 * Math.sin(Math.PI * Math.min(1, (i + 1.5) / NW));
    out.push({ L, k, dx: Math.cos(ang), dz: Math.sin(ang), a: ka / k, w: Math.sqrt(G * k), ph: r() * TAU2, q: 0.75 });
  }
  return out;
})();
const phase = new Float64Array(NW);

// ---------------------------------------------------------------- GLSL
/** Linea de la costa: la tabla del mapa (track.COSTA) o la formula de Sitges. */
const COSTA_GLSL = COSTA ? costaGLSL(COSTA) : /* glsl */`float coastZ(float x){
  float a=(x-440.)/62., b=(x-655.)/88., c=(x-276.)/72.;   // la misma formula que core/track.js
  return 44.+9.*sin(x/95.+.6)+5.*sin(x/41.)-88.*exp(-a*a)+100.*exp(-b*b)+30.*exp(-c*c*c*c)+60.*smoothstep(520.,700.,-x);
}`;
export const WAVES_GLSL = /* glsl */`
#define NW ${NW}
#define T_SHORE ${T_SHORE.toFixed(3)}
#define A_SWASH ${A_SWASH.toFixed(3)}
uniform vec4 uWave[NW];   // kx, kz, amplitud, fase
uniform float uShoreP;    // t / T_SHORE (envuelto)

${COSTA_GLSL}
/* Desplazamiento Gerstner; cutoff = longitud de onda minima representable */
vec3 gerstner(vec2 p,float cutoff){
  vec3 d=vec3(0.);
  for(int i=0;i<NW;i++){
    vec4 w=uWave[i]; float k=length(w.xy), f=smoothstep(cutoff,cutoff*2.,6.2832/k);
    float th=dot(w.xy,p)-w.w; float c=cos(th),s=sin(th);
    d.xz-=w.xy/k*(.75*w.z*f*s); d.y+=w.z*f*c;
  }
  return d;
}
/* Pendientes por pixel; lo que no cabe en el pixel pasa a varianza (rugosidad) */
vec2 gerstnerSlope(vec2 p,float cutoff,inout float var,out float jac){
  vec2 s=vec2(0.); jac=0.;
  for(int i=0;i<NW;i++){
    vec4 w=uWave[i]; float k=length(w.xy), f=smoothstep(cutoff,cutoff*2.5,6.2832/k), ka=k*w.z;
    float th=dot(w.xy,p)-w.w;
    s-=w.xy*(w.z*f*sin(th)); jac+=ka*f*cos(th); var+=.5*ka*ka*(1.-f*f);
  }
  return s/max(1.-.6*jac,.35);
}

struct Shore{ float h; float f; float br; float H; float lean; float q; float n; float amp; float Db; float delta; };
float shoreAmp(float L,float n){
  float a=.5+.5*sin(L*.0231+n*2.399+1.3*sin(L*.0107+n*1.1));
  return mix(.3,1.,a)*(.82+.18*sin(n*1.93))*(.90+.10*sin(L*.083+n*2.7));
}
float shoreJit(float L){ return .24*sin(L*.0123)+.17*sin(L*.031+1.7)+.07*sin(L*.071+.6); }
float shoreWob(float L,float n){ return .045*sin(L*.11+n*3.7)+.028*sin(L*.27+n*5.1); }
float shoreTau(float D){ return 1.75*(sqrt(max(D,0.)+2.)-1.4142); }
Shore shoreWave(float L,float D,float rock){
  Shore o; float p=uShoreP+shoreTau(D)/T_SHORE+shoreJit(L);
  o.n=floor(p+.5); o.q=p-o.n-shoreWob(L,o.n)*smoothstep(-.5,-.3,p-o.n)*smoothstep(.5,.3,p-o.n);
  float c=1.143*sqrt(max(D,0.)+2.);
  o.delta=o.q*T_SHORE*c;
  o.amp=shoreAmp(L,o.n);
  o.Db=mix(9.,27.,o.amp);
  float g=smoothstep(80.,o.Db+2.,D);
  float H=mix(.1,1.45,g*g)*mix(.45,1.,o.amp)*mix(1.,.42,rock);
  float post=clamp((D+.5)/(o.Db+.5),0.,1.);
  H*=mix(pow(post,.75),smoothstep(-1.,3.,D),rock)*smoothstep(95.,70.,D);
  o.br=smoothstep(o.Db+1.5,o.Db-3.,D)*(1.-rock);
  float nearB=smoothstep(o.Db+22.,o.Db,D);
  float wf=mix(6.,mix(1.7,1.15,o.br),nearB), wb=mix(7.,mix(3.6,3.,o.br),nearB);
  float d=o.delta, w=smoothstep(.5,.28,abs(o.q));
  float r=d<0.?d/wf:d/wb;
  o.f=(d<0.?exp(-r*r):1./(1.+r*r))*w;
  float tr=(d+2.4*wf)/(1.6*wf);
  o.h=H*(o.f-.16*exp(-tr*tr)*w);
  o.H=H;
  o.lean=H*1.05*smoothstep(o.Db+5.,o.Db+.5,D)*smoothstep(o.Db-9.,o.Db-1.5,D)*(1.-rock)*o.f*o.f;
  return o;
}
/* Resaca. x: hasta donde llega la lamina tierra adentro (m); y: 1 subiendo, 0 bajando; z: humedad fresca en d; w: marca maxima reciente */
float swashG(float u){ return u<1.?sin(3.14159*pow(max(u,1e-4),.62)):0.; }
float swashR(float L,float n,float rock){
  return mix(2.4,7.6,shoreAmp(L,n))*(1.+.13*sin(L*.37+n*2.1)+.07*sin(L*.93+n*4.3))*mix(1.,.12,rock);
}
vec4 swash(float L,float d,float rock){
  float p=uShoreP+shoreJit(L), n0=floor(p), a0=p-n0; vec4 o=vec4(-.4,0.,0.,0.);
  for(int i=0;i<3;i++){
    float fi=float(i), n=n0-fi, a=a0+fi-shoreWob(L,n), R=swashR(L,n,rock), u=max(a,0.)/A_SWASH, X=R*swashG(u);
    if(X>o.x){ o.x=X; o.y=1.-smoothstep(.2,.42,u); }
    float v=clamp(d/R,0.,1.);
    float uc=pow((3.14159-asin(v))/3.14159,1.613);
    float dryT=max(u-uc,0.)*A_SWASH*T_SHORE;
    if(d<R&&u>.3) { o.z=max(o.z,exp(-dryT/7.)*smoothstep(0.,.9,R-d)); }
    if(u>.327) o.w=max(o.w,R*step(0.,a));
  }
  return o;
}
float swashThick(float t,float up){ return .17*(1.-exp(-max(t,0.)/1.4))*mix(.4,1.,up); }
`;

// ---------------------------------------------------------------- espejo en JS
const sin = Math.sin, sqrt = Math.sqrt, exp = Math.exp;
const shoreAmp = (L, n) => lerp(0.3, 1, 0.5 + 0.5 * sin(L * 0.0231 + n * 2.399 + 1.3 * sin(L * 0.0107 + n * 1.1))) * (0.82 + 0.18 * sin(n * 1.93)) * (0.9 + 0.1 * sin(L * 0.083 + n * 2.7));
const shoreJit = (L) => 0.24 * sin(L * 0.0123) + 0.17 * sin(L * 0.031 + 1.7) + 0.07 * sin(L * 0.071 + 0.6);
const shoreWob = (L, n) => 0.045 * sin(L * 0.11 + n * 3.7) + 0.028 * sin(L * 0.27 + n * 5.1);
let shoreP = 0;

export function setTime(t, target) {
  shoreP = (t / T_SHORE) % 4096;
  for (let i = 0; i < NW; i++) {
    const w = WAVES[i]; phase[i] = (w.w * t + w.ph) % TAU2;
    if (target) target[i].set(w.k * w.dx, w.k * w.dz, w.a, phase[i]);
  }
  return shoreP;
}
/** Altura Gerstner en (x,z), deshaciendo el desplazamiento horizontal con dos iteraciones. */
export function gerstnerHeight(x, z) {
  let px = x, pz = z, y = 0;
  for (let it = 0; it < 3; it++) {
    let dx = 0, dz = 0; y = 0;
    for (let i = 0; i < NW; i++) {
      const w = WAVES[i], th = w.k * (w.dx * px + w.dz * pz) - phase[i];
      const s = 0.75 * w.a * sin(th); dx -= w.dx * s; dz -= w.dz * s; y += w.a * Math.cos(th);
    }
    px = x - dx; pz = z - dz;
  }
  return y;
}
export function shoreHeight(L, D, rock) {
  if (D > 95) return 0;
  const p = shoreP + 1.75 * (sqrt(Math.max(D, 0) + 2) - 1.4142) / T_SHORE + shoreJit(L), n = Math.floor(p + 0.5), q0 = p - n;
  const q = q0 - shoreWob(L, n) * smoothstep(-0.5, -0.3, q0) * smoothstep(-0.5, -0.3, -q0);
  const amp = shoreAmp(L, n), Db = lerp(9, 27, amp), g = 1 - smoothstep(Db + 2, 80, D);
  let H = lerp(0.1, 1.45, g * g) * lerp(0.45, 1, amp) * lerp(1, 0.42, rock);
  H *= lerp(Math.pow(clamp((D + 0.5) / (Db + 0.5), 0, 1), 0.75), smoothstep(-1, 3, D), rock) * (1 - smoothstep(70, 95, D));
  const br = (1 - smoothstep(Db - 3, Db + 1.5, D)) * (1 - rock), nb = 1 - smoothstep(Db, Db + 22, D);
  const wf = lerp(6, lerp(1.7, 1.15, br), nb), wb = lerp(7, lerp(3.6, 3, br), nb);
  const d = q * T_SHORE * 1.143 * sqrt(Math.max(D, 0) + 2), w = 1 - smoothstep(0.28, 0.5, Math.abs(q));
  const f = (d < 0 ? exp(-((d / wf) ** 2)) : 1 / (1 + (d / wb) ** 2)) * w;
  return H * (f - 0.16 * exp(-(((d + 2.4 * wf) / (1.6 * wf)) ** 2)) * w);
}
const swashOut = { x: 0, up: 0 };
export function swashReach(L, rock) {
  const p = shoreP + shoreJit(L), n0 = Math.floor(p); let x = -0.4, up = 0;
  for (let i = 0; i < 3; i++) {
    const n = n0 - i, u = Math.max(p - n - shoreWob(L, n), 0) / A_SWASH;
    if (u >= 1) continue;
    const R = lerp(2.4, 7.6, shoreAmp(L, n)) * (1 + 0.13 * sin(L * 0.37 + n * 2.1) + 0.07 * sin(L * 0.93 + n * 4.3)) * lerp(1, 0.12, rock);
    const X = R * sin(Math.PI * Math.pow(Math.max(u, 1e-4), 0.62));
    if (X > x) { x = X; up = 1 - smoothstep(0.2, 0.42, u); }
  }
  swashOut.x = x; swashOut.up = up; return swashOut;
}
export const swashThick = (t, up) => 0.17 * (1 - exp(-Math.max(t, 0) / 1.4)) * lerp(0.4, 1, up);
