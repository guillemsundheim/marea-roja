// Horneados del mar al cargar: detalle de olas (FFT en CPU, animacion en bucle), mapa de costa y textura de espuma.
import * as THREE from 'three';
import { rng, clamp, lerp, smoothstep } from '../../core/noise.js';

// ---------------------------------------------------------------- FFT 2D compleja in situ (N potencia de 2)
function makeFFT(N) {
  const bits = Math.log2(N), rev = new Uint16Array(N), cs = new Float32Array(N / 2), sn = new Float32Array(N / 2);
  for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
  for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos((2 * Math.PI * i) / N); sn[i] = Math.sin((2 * Math.PI * i) / N); }
  const line = (re, im, o, st) => {
    for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { const a = o + i * st, b = o + j * st; let t = re[a]; re[a] = re[b]; re[b] = t; t = im[a]; im[a] = im[b]; im[b] = t; } }
    for (let len = 2; len <= N; len <<= 1) {
      const h = len >> 1, step = N / len;
      for (let i = 0; i < N; i += len) for (let k = 0; k < h; k++) {
        const c = cs[k * step], s = sn[k * step], a = o + (i + k) * st, b = a + h * st;
        const xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  };
  return (re, im) => { for (let y = 0; y < N; y++) line(re, im, y * N, 1); for (let x = 0; x < N; x++) line(re, im, x, N); };
}

/** Tamano (m) y periodo (s) del azulejo de detalle. */
export const TILE = { N: 128, F: 64, L: 21, T: 7.4 };

/**
 * Textura-array RGBA16F: pendiente x, pendiente z, pendiente^2 (varianza al filtrar), causticas.
 * Bucle temporal perfecto: cada frecuencia se redondea a un multiplo de 2pi/T.
 */
export function bakeDetail(aniso = 8) {
  const { N, F, L, T } = TILE, NN = N * N, fft = makeFFT(N), r = rng(90210);
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r());
  const kx = new Float32Array(NN), kz = new Float32Array(NN), kl = new Float32Array(NN), n = new Int16Array(NN);
  const hr = new Float32Array(NN), hi = new Float32Array(NN);
  const wx = -0.31, wz = -0.95; let s2 = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, ix = x < N / 2 ? x : x - N, iy = y < N / 2 ? y : y - N;
    const X = (ix * 2 * Math.PI) / L, Z = (iy * 2 * Math.PI) / L, k = Math.hypot(X, Z); kx[i] = X; kz[i] = Z; kl[i] = k || 1;
    const m = Math.hypot(ix, iy); if (m < 1.5 || m > N * 0.40) continue;
    const cd = (X * wx + Z * wz) / k;
    // espectro en equilibrio ~k^-4 con reparto direccional ancho (rizado cruzado incluido)
    const amp = Math.pow(k, -1.94) * Math.sqrt(0.10 + 0.9 * Math.pow(Math.max(0, 0.5 + 0.5 * cd), 3)) * smoothstep(N * 0.40, N * 0.25, m) * smoothstep(1, 4, m);
    hr[i] = gauss() * amp; hi[i] = gauss() * amp; s2 += k * k * (hr[i] ** 2 + hi[i] ** 2) ;
    n[i] = Math.max(1, Math.min(13, Math.round((Math.sqrt(9.81 * k) * T) / (2 * Math.PI))));
  }
  const norm = 0.145 / Math.sqrt(s2); // pendiente rms del azulejo
  for (let i = 0; i < NN; i++) { hr[i] *= norm; hi[i] *= norm; }
  const A = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(NN)), data = new Uint16Array(NN * F * 4), half = THREE.DataUtils.toHalfFloat;
  const at = (a, fx, fy) => { // bilineal toroidal
    const x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0, m = N - 1;
    const i0 = (y0 & m) * N, i1 = ((y0 + 1) & m) * N, xa = x0 & m, xb = (x0 + 1) & m;
    return (a[i0 + xa] * (1 - u) + a[i0 + xb] * u) * (1 - v) + (a[i1 + xa] * (1 - u) + a[i1 + xb] * u) * v;
  };
  const cau = new Float32Array(NN), chop = 0.85, cell = L / N;
  for (let f = 0; f < F; f++) {
    const [dr, di, sr, si] = A;
    for (let i = 0; i < NN; i++) {
      const th = (-2 * Math.PI * n[i] * f) / F, c = Math.cos(th), s = Math.sin(th), a = hr[i] * c - hi[i] * s, b = hr[i] * s + hi[i] * c;
      dr[i] = a; di[i] = b;
    }
    // espectro hermitico (campos reales); luego se empaquetan dos campos por transformada: F1 + iF2
    const HR = A[4], HI = A[5];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, j = ((N - y) & (N - 1)) * N + ((N - x) & (N - 1));
      HR[i] = 0.5 * (dr[i] + dr[j]); HI[i] = 0.5 * (di[i] - di[j]);
    }
    const qr = tmp(0, NN), qi = tmp(1, NN);
    for (let i = 0; i < NN; i++) {
      const X = kx[i], Z = kz[i], K = kl[i], a = HR[i], b = HI[i];
      // sx + i sz  con sx = iX H, sz = iZ H   ->  iXH - ZH
      sr[i] = -X * b - Z * a; si[i] = X * a - Z * b;
      // desplazamiento: D = i k/|k| H (apunta hacia las crestas al restarlo)
      dr[i] = sr[i] / K; di[i] = si[i] / K;
      const lp = K < 9 ? 1 : 0; qr[i] = sr[i] * lp; qi[i] = si[i] * lp; // pendiente suavizada para las causticas
    }
    fft(sr, si); fft(dr, di); fft(qr, qi);
    // causticas: fotones refractados sobre un fondo a distancia focal media
    cau.fill(0); const foc = 2.6 / cell, S = 2;
    for (let y = 0; y < N * S; y++) for (let x = 0; x < N * S; x++) {
      const gx = x / S, gy = y / S, px = gx + foc * at(qr, gx, gy), py = gy + foc * at(qi, gx, gy);
      const x0 = Math.floor(px), y0 = Math.floor(py), u = px - x0, v = py - y0, m = N - 1, w = 1 / (S * S);
      cau[(y0 & m) * N + (x0 & m)] += w * (1 - u) * (1 - v); cau[(y0 & m) * N + ((x0 + 1) & m)] += w * u * (1 - v);
      cau[((y0 + 1) & m) * N + (x0 & m)] += w * (1 - u) * v; cau[((y0 + 1) & m) * N + ((x0 + 1) & m)] += w * u * v;
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x; let ux = x, uy = y; // deshacer el desplazamiento: crestas afiladas, valles anchos
      for (let it = 0; it < 2; it++) { const ax = at(dr, ux, uy), ay = at(di, ux, uy); ux = x - (chop * ax) / cell; uy = y - (chop * ay) / cell; }
      const a = at(sr, ux, uy), b = at(si, ux, uy), o = (f * NN + i) * 4;
      data[o] = half(a); data[o + 1] = half(b); data[o + 2] = half(a * a + b * b); data[o + 3] = half(Math.min(cau[i], 8));
    }
  }
  const t = new THREE.DataArrayTexture(data, N, N, F);
  t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}
const _tmp = []; const tmp = (i, n) => (_tmp[i] ??= new Float32Array(n));

// ---------------------------------------------------------------- mapa de costa
export const MAP = { x0: -960, z0: -72, w: 2048, h: 512, c: 4 }; // 1 m/texel la altura; c = m/texel de la distancia
export function bakeShore(track) {
  const { x0, z0, w, h, c } = MAP, half = THREE.DataUtils.toHalfFloat;
  // distancia con signo a la orilla (D > 0 mar adentro) y direccion hacia el mar
  const sw = w / c, sh = h / c, sd = new Float32Array(sw * sh), sdT = new Uint16Array(sw * sh * 4);
  const step = 0.75, np = Math.ceil((w + 200) / step), pz = new Float32Array(np), pxOf = (i) => x0 - 100 + i * step;
  for (let i = 0; i < np; i++) pz[i] = track.coastZ(pxOf(i));
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
    const x = x0 + (i + 0.5) * c, z = z0 + (j + 0.5) * c, ic = Math.round((x - x0 + 100) / step), o = z - track.coastZ(x);
    let bd = o * o, bi = ic; const span = Math.min(400, Math.ceil(Math.abs(o) / step) + 1);
    for (let k = Math.max(0, ic - span); k < Math.min(np, ic + span); k++) { const dx = pxOf(k) - x, dz = pz[k] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = k; } }
    let d = Math.sqrt(bd); const a = Math.max(0, bi - 1), b = Math.min(np - 1, bi + 1); // refinado al segmento
    const tx = 2 * step, tz = pz[b] - pz[a], l = Math.hypot(tx, tz), pd = Math.abs((x - pxOf(bi)) * tz - (z - pz[bi]) * tx) / l; if (pd < d && d < 3 * step) d = pd;
    sd[j * sw + i] = o < 0 ? -d : d;
  }
  const S = (i, j) => sd[clamp(j, 0, sh - 1) * sw + clamp(i, 0, sw - 1)];
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
    let gx = 0, gz = 0; for (let k = -1; k <= 1; k++) { gx += S(i + 2, j + k) - S(i - 2, j + k); gz += S(i + k, j + 2) - S(i + k, j - 2); }
    const l = Math.hypot(gx, gz) || 1, x = x0 + (i + 0.5) * c, o = (j * sw + i) * 4;
    const rock = clamp(smoothstep(530, 600, x) + smoothstep(-590, -670, x), 0, 1);
    sdT[o] = half(sd[j * sw + i]); sdT[o + 1] = half(gx / l); sdT[o + 2] = half(gz / l); sdT[o + 3] = half(rock);
  }
  // altura del fondo/arena: exacta cerca de la orilla, interpolada a 8 m lejos
  const H = new Float32Array(w * h), q = 8, cw = w / q + 2, ch = h / q + 2, co = new Float32Array(cw * ch);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) co[j * cw + i] = track.heightAt(x0 + i * q, z0 + j * q);
  const HT = new Uint16Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i + 0.5, z = z0 + j + 0.5, d = S(Math.floor(i / c), Math.floor(j / c)); let v;
    if (d > -28 && d < 34) v = track.heightAt(x, z);
    else { const fx = (i + 0.5) / q, fz = (j + 0.5) / q, a = Math.floor(fx), b = Math.floor(fz), u = fx - a, t = fz - b, o = b * cw + a; v = lerp(lerp(co[o], co[o + 1], u), lerp(co[o + cw], co[o + cw + 1], u), t); }
    H[j * w + i] = v; HT[j * w + i] = half(v);
  }
  const mk = (d, W, HH, fmt) => { const t = new THREE.DataTexture(d, W, HH, fmt, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  /** Lectura bilineal en CPU: out.h altura del suelo, out.D distancia a costa, out.rock */
  const bil = (A, W, HH, s, x, z) => {
    const fx = clamp((x - x0) / s - 0.5, 0, W - 1.001), fz = clamp((z - z0) / s - 0.5, 0, HH - 1.001), a = Math.floor(fx), b = Math.floor(fz), u = fx - a, t = fz - b, o = b * W + a;
    return lerp(lerp(A[o], A[o + 1], u), lerp(A[o + W], A[o + W + 1], u), t);
  };
  const read = (x, z, out) => { // se llama por rueda y paso de fisica: sin crear objetos
    out.D = bil(sd, sw, sh, c, x, z); out.h = bil(H, w, h, 1, x, z);
    out.rock = clamp(smoothstep(530, 600, x) + smoothstep(-590, -670, x), 0, 1); return out;
  };
  return { sdf: mk(sdT, sw, sh, THREE.RGBAFormat), height: mk(HT, w, h, THREE.RedFormat), read };
}

// ---------------------------------------------------------------- espuma (GPU, una sola vez)
const FOAM_FS = /* glsl */`
varying vec2 vUv;
float h1(vec2 p,float P){ p=mod(p,P); vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
vec2 h2(vec2 p,float P){ return vec2(h1(p,P),h1(p+vec2(37.,91.),P*1.)+0.); }
float vn(vec2 p,float P){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h1(i,P),h1(i+vec2(1,0),P),f.x),mix(h1(i+vec2(0,1),P),h1(i+vec2(1,1),P),f.x),f.y); }
float fbm(vec2 u,float P,int o){ float s=0.,a=.5,n=0.; for(int i=0;i<o;i++){ s+=a*vn(u*P+float(i)*17.,P); n+=a; a*=.5; P*=2.; } return s/n; }
/* F1, F2 toroidal */
vec2 wor(vec2 u,float P){ vec2 p=u*P,i=floor(p),f=fract(p); vec2 F=vec2(9.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,P); vec2 o=vec2(h1(c,P),h1(c+13.7,P+13.7)); float d=length(g+o-f);
    if(d<F.x){F.y=F.x;F.x=d;} else if(d<F.y)F.y=d; } return F; }
void main(){
  vec2 u=vUv;
  vec2 w=vec2(fbm(u,5.,4),fbm(u+.37,5.,4))-.5, w2=vec2(fbm(u+.11,16.,3),fbm(u+.71,16.,3))-.5;
  vec2 a=u+w*.16+w2*.035;
  vec2 A=wor(a,9.),B=wor(a+w2*.03,23.),C=wor(u+w2*.02,61.),D=wor(u,140.);
  float wa=1.-smoothstep(0.,.42,A.y-A.x), wb=1.-smoothstep(0.,.45,B.y-B.x), wc=1.-smoothstep(0.,.5,C.y-C.x);
  float n=fbm(u+.5,7.,6);
  // encaje: filamentos grandes, celdas medianas que los rompen y burbuja fina
  float lace=wa*.55+wb*(.18+.32*wa)+wc*.16*(wa+wb)*.8;
  lace=clamp(lace*(.55+.95*n),0.,1.);
  float fine=clamp(wb*.45+wc*.4+(1.-D.x)*.22,0.,1.)*(.6+.8*fbm(u+.2,18.,4));
  float bub=smoothstep(.75,.1,D.x)*.6+smoothstep(.8,.15,C.x)*.4;
  gl_FragColor=vec4(lace,clamp(fine,0.,1.),fbm(u,3.,7),bub);
}`;
export function bakeFoam(renderer, size = 1024, aniso = 8) {
  const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso });
  const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FOAM_FS, depthTest: false, depthWrite: false });
  const g = new THREE.PlaneGeometry(2, 2), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(mesh, new THREE.Camera()); renderer.setRenderTarget(prev);
  m.dispose(); g.dispose(); return rt.texture;
}
