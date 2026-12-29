// Costa de un mapa dada por datos (LLAC de mar: track.COSTA): una cota z cada `pas` metros de x, unidas con Catmull-Rom. La misma curva en JS y en GLSL.
/** taula: { x0, pas, z: [...] } (256 puntos como mucho). Devuelve coastZ(x); fuera de la tabla, la cota del extremo. */
export function costa({ x0, pas, z }) {
  const Z = Float32Array.from(z), n = Z.length, at = (i) => Z[i < 0 ? 0 : i >= n ? n - 1 : i];
  return (x) => { const u = Math.min(n - 1.001, Math.max(0, (x - x0) / pas)), i = Math.floor(u), f = u - i, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
}
const g = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + '.0'; };
export const costaGLSL = ({ x0, pas, z }) => { const n = z.length; return `uniform vec4 uCosta[${Math.ceil(n / 4)}];
float costaAt(int i){ i=clamp(i,0,${n - 1}); return uCosta[i>>2][i&3]; }
float coastZ(float x){
  float u=clamp((x-(${g(x0)}))/${g(pas)},0.,${g(n - 1.001)}); int i=int(u); float f=u-float(i), a=costaAt(i-1), b=costaAt(i), c=costaAt(i+1), d=costaAt(i+2);
  return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a)));
}`; };
/** Valor del uniforme uCosta: vec4 seguidos. */
export const costaUniform = ({ z }) => { const o = new Float32Array(Math.ceil(z.length / 4) * 4); o.set(z); return o; };
