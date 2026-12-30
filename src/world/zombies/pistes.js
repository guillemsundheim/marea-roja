// Pistas de esqui: carriles por los que la horda baja, cruza la carretera, hace cola y vuelve a subir. JS puro (sin three).
// Todo sale de una coordenada por esquiador (d, metros recorridos del carril), asi que no hay fisica, ni vecinos, ni consultas al
// suelo en marcha: las cotas se muestrean una vez al cargar. Datos de cada pista en zombies/mapas/<id>.js (pistes).
import { clamp } from '../../core/noise.js';
import { wrapS, sample } from '../../core/track.js';
import { groundY } from './ground.js';

const { sin, cos, atan, atan2, hypot, min, max, abs, floor, sqrt, PI } = Math, TAU = PI * 2, G = 9.81;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const BAJA = 0, COLA = 1, SUBE = 2;
/** Cita: segundos entre la llegada del coche al cruce y la de cada esquiador al centro de la calzada. El primero le pasa por delante, los demas le caen encima. */
const HORES = [-3.1, -2.7, -2.3, -1.9, -1.5, -1.15, -0.8, -0.45, -0.1, 0.25, 0.6, 1, 1.5, 2.1, 2.8, 3.6], CENTRE = [8, 5, 3, 10, 6, 1, 4, 7, 9, 2, 0, 11, 12, 13, 14, 15];

/** Eje de una pista: Catmull-Rom por los puntos [x, z] y muestras cada metro con tangente, curvatura y cota en cinco filas, de -w a +w de lado. */
function eje(P, w, ground, volta, dins) {
  const raw = []; for (let i = 0; i < P.length - 1; i++) {
    const m = P.length - 1, a = P[volta ? (i + m - 1) % m : max(0, i - 1)], b = P[i], c = P[i + 1], d = P[volta ? (i + 2) % m : min(m, i + 2)], n = Math.ceil(hypot(c[0] - b[0], c[1] - b[1]) * 4);
    for (let j = 0; j < n; j++) { const t = j / n, f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); raw.push([f(0), f(1)]); }
  } raw.push(P[P.length - 1]);
  const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const L = cum[cum.length - 1], N = floor(L) + 1, F = () => new Float32Array(N + 1), e = { L, N, x: F(), z: F(), tx: F(), tz: F(), k: F(), w, y: [F(), F(), F(), F(), F()] };
  for (let i = 0, j = 0; i <= N; i++) { const s = min(i, L - 1e-6); while (j < cum.length - 2 && cum[j + 1] < s) j++; const t = (s - cum[j]) / (cum[j + 1] - cum[j]); e.x[i] = raw[j][0] + (raw[j + 1][0] - raw[j][0]) * t; e.z[i] = raw[j][1] + (raw[j + 1][1] - raw[j][1]) * t; }
  for (let i = 0; i <= N; i++) { const a = max(0, i - 1), b = min(N, i + 1), dx = e.x[b] - e.x[a], dz = e.z[b] - e.z[a], l = hypot(dx, dz) || 1; e.tx[i] = dx / l; e.tz[i] = dz / l; }
  for (let i = 0; i <= N; i++) { const a = max(0, i - 3), b = min(N, i + 3); e.k[i] = (e.tx[a] * e.tz[b] - e.tz[a] * e.tx[b]) / (b - a); } // + = gira a la derecha
  // cota: media de 5 m para que los esquis no copien cada arruga, sin hundirse en los lomos. Bajo techo (dins) sigue la del umbral: el suelo de alli es el de encima del muro
  e.d0 = dins?.[0] ?? -1; e.d1 = dins ? L - dins[1] : 1e9; const dq = (i) => clamp(i, Math.ceil(e.d0), min(N, floor(e.d1)));
  e.y.forEach((Y, q) => { const lat = (q / 2 - 1) * w, g = F(); for (let i = 0; i <= N; i++) { const j = dq(i); g[i] = ground(e.x[j] - e.tz[j] * lat, e.z[j] + e.tx[j] * lat); } for (let i = 0; i <= N; i++) { let m = 0, c = 0; for (let j = max(0, i - 2); j <= min(N, i + 2); j++) { m += g[j]; c++; } Y[i] = max(m / c, g[i] - 0.02); } });
  return e;
}
/** Cota de la pista en (d, lat): bilineal entre filas. */
function cota(e, d, lat) {
  d = clamp(d, 0, e.L); const i = min(e.N - 1, floor(d)), f = d - i, u = (clamp(lat / e.w, -1, 1) + 1) * 2, r = min(3, floor(u)), A = e.y[r + 1], B = e.y[r], k = u - r;
  const a = B[i] + (A[i] - B[i]) * k, b = B[i + 1] + (A[i + 1] - B[i + 1]) * k; return a + (b - a) * f;
}

export class Pista {
  /**
   * def: { id, punts: [[x, z]...] de arriba abajo, ample, v: [salida, crucero], gir: [amplitud, longitud de onda], n: [escritorio, movil], kinds, guia,
   *        passos: [{ s, x, z }] cruces con la carretera, cua: { n, pas } cola al final, retorn: s que tarda en volver arriba (escondido),
   *        tren?: { n: [e, m], pas, v, clip, esquena, files?: [e, m] de frente (el guia va solo delante), sep: m entre ellos, dins: clip de la segunda fila en adelante,
   *                 cicle: m por paso (todos a la vez), ona: m que se adelanta y atrasa cada uno, eix: [atras, delante] apoyos de quien es largo, trenca: la primera baja los suelta a todos,
   *                 espera: s que aguarda escondida a que nadie mire por donde ha de salir, estret: lo que se juntan de lado al pasar por una puerta },
   *        dins?: [m, m] de la pista bajo techo al principio y al final (una puerta, un portal): ahi no se les ve,
   *        dret?: a pie, sin esquis ni inclinarse; tancada?: circuito, el ultimo punto es el primero; salt?: { d, a, alt, rampa: [largo, alto], ample, curt: m que vuela el que se queda corto } }
   */
  constructor(def, ground, movil, clips) {
    this.def = def; this.id = def.id; this.C = clips; const w = (def.ample ?? 8) / 2, e = (this.e = eje(def.punts, w, ground, def.tancada, def.dins)); this.L = e.L;
    this.n = (def.tren?.n ?? def.n)[movil ? 1 : 0]; [this.A, this.onda] = def.gir ?? [1.5, 25]; this.k = TAU / this.onda; [this.v0, this.v1] = def.v ?? [5, 9]; this.pas = def.cua?.pas ?? 1.45; this.Tu = def.retorn ?? 4;
    this.passos = (def.passos ?? []).map((p) => { let m = 1e9, d = 0; for (let i = 0; i <= e.N; i++) { const q = hypot(e.x[i] - p.x, e.z[i] - p.z); if (q < m) { m = q; d = i; } } let cr = 0; if (def.tren?.files) { const a = sample(p.s, 0), b = sample(p.s, 1); cr = e.tx[d] * (b.x - a.x) + e.tz[d] * (b.z - a.z); } return { s: p.s, d, eta: 99, cr }; }); // cr: 1 si la pista va hacia la derecha del conductor, -1 si hacia su izquierda
    this.s = this.s2 = null; if (def.salt) { const o = def.salt; this.s = this.salto(o, o.a, o.alt); if (o.curt) this.s2 = this.salto(o, o.curt, o.alt * 0.62); }
    this.ts = [null, this.s, this.s2].map((s) => { const t = new Float32Array(e.N + 1); for (let i = 1; i <= e.N; i++) t[i] = t[i - 1] + 1 / this.crucero(i - 0.5, s); return t; }); this.T = this.ts[0][e.N]; // tiempo de bajada hasta cada metro, segun lo que haga en el salto
    this.q = min(this.n - 1, def.cua?.n ?? 0); this.cada = (this.T + this.Tu) / max(1, this.n - this.q); this.gente = []; this.cola = []; this.pols = null; this.veu = null; this.files = def.tren?.files?.[movil ? 1 : 0] ?? 1; this.gu = def.guia && def.tren?.files ? 1 : 0; this.llarg = def.tren ? (Math.ceil((this.n - this.gu) / this.files) - 1) * def.tren.pas : 0; this.trencada = false; this.cap = 0; this.cm = 1; this.tl = 0; this.sal = 0; this.tc = 0; this.esp = 0; this.aliena = false; this.rep = null; // aliena: en una sala, la lleva el aparato de otro jugador (net/horda.js) y rep es su ultima noticia de la tira
  }
  /** Vuelo de d a d + a con la cima `alt` metros por encima del labio: velocidad y tiempo salen de la fisica, no se inventan. */
  salto({ d, rampa = [9, 1.8] }, a, alt) {
    const y0 = cota(this.e, d, 0) + rampa[1], y1 = cota(this.e, d + a, 0), vy = sqrt(2 * G * alt), T = (vy + sqrt(max(0, vy * vy - 2 * G * (y1 - y0)))) / G; return { d, a, y0, y1, vy, T, v: a / T, l: rampa[0], h: rampa[1] };
  }
  crucero(d, s) {
    let v = this.v0 + (this.v1 - this.v0) * ss(0, 26, d); if (s) { const k = d < s.d ? ss(s.d - 44, s.d - 4, d) : d < s.d + s.a ? 1 : 1 - ss(s.d + s.a, s.d + s.a + 25, d); v += (s.v - v) * k; } return v;
  }
  /** Segundos de bajada desde arriba hasta d. */
  temps(d, m = 0) { d = clamp(d, 0, this.e.N - 1e-3); const i = floor(d), t = this.ts[m]; return t[i] + (t[i + 1] - t[i]) * (d - i); }
  /** Al reves: metro por el que va a los t segundos. */
  on(t, m = 0) { const a = this.ts[m]; let i = 0, j = this.e.N; while (j - i > 1) { const c = (i + j) >> 1; if (a[c] <= t) i = c; else j = c; } return min(this.L - 0.1, i + clamp((t - a[i]) / (a[j] - a[i]), 0, 1)); }
  /** Cuanto serpentea en d: nada en la salida, en la cola ni alrededor del salto. */
  amp(d) { const s = this.s, f = this.L - this.q * this.pas; return this.A * ss(2, 12, d) * (1 - ss(f - 26, f - 6, d)) * (s ? 1 - ss(s.d - 34, s.d - 20, d) * (1 - ss(s.d + s.a + 3, s.d + s.a + 18, d)) : 1); }

  apunta(z, i) { this.gente.push(z); const m = max(0, this.e.w - this.A - 0.3); z.pq = { i, f: 0, d: 0, v: 0, fi: this.def.tren ? 0 : (z.r1 * 3.1) % 1, off: this.def.tren ? 0 : (((i * 0.618) % 1) - 0.5) * m * 2, vk: 0.95 + z.r1 * 0.1, cae: 0, susto: 0, lento: 1, cita: 1, off0: 0, ap: 1, mode: 0, ox: 0, oz: 0, R: new Float32Array(9), base: 0, rep: null, vx: 0, vz: 0, t: z.r1 * 9, vuelta: 0, esp: 0, pt: 0, clip: 0, ph: -1 }; z.pq.off0 = z.pq.off; const T = this.def.tren; if (T) { const k = i - this.gu, F = this.files; z.pq.fila = k < 0 ? -1 : floor(k / F); if (T.files) z.pq.off = k < 0 ? 0 : ((k % F) - (F - 1) / 2) * T.sep; } }
  /** Que hara en esta bajada, donde hay salto: 0 lo rodea, 1 lo salta entero, 2 se queda corto y aterriza en la calzada. */
  tria(q) { q.off = q.off0; const k = (q.i * 3 + q.vuelta) % 7; q.mode = !this.s ? 0 : k === 3 || k === 6 ? 0 : k === 1 || k === 4 ? 2 : 1; if (this.s && !q.mode) q.off = (q.i & 1 ? 1 : -1) * (this.def.salt.ample / 2 + 1.5 + 0.8 * ((q.i * 0.618) % 1)); }
  /** Sitio de partida, siempre el mismo: los primeros en la cola y el resto a intervalos iguales por la bajada. */
  coloca(z) {
    const q = z.pq; q.cae = q.susto = q.ox = q.oz = q.vuelta = q.esp = q.pt = 0; q.rep = null; q.lento = q.cita = q.ap = 1; q.t = z.r1 * 9; z.fuera = false; if (q.i === 0) { this.cola.length = 0; this.aliena = false; this.rep = null; this.tl = this.cada * 0.5; this.sal = this.tc = this.esp = 0; this.trencada = false; this.cm = 1; this.cap = (this.passos[0]?.d ?? this.L / 2) - 46; for (const p of this.passos) p.eta = 99; }
    if (!this.def.tren) this.tria(q); z.h = null; if (this.def.tren) return this.mueve(z, 0);
    if (q.i < this.q) { q.f = COLA; q.d = this.L - q.i * this.pas; q.v = 0; this.cola.push(z); }
    else { q.f = BAJA; q.d = min(this.L - this.q * this.pas - 1, this.on(((q.i - this.q + 0.5) / (this.n - this.q)) * this.T)); if (q.mode) { const S = this.vol(q); if (q.d > S.d - 4 && q.d < S.d + S.a) q.d = S.d - 6; } q.v = this.crucero(q.d, null); }
    this.mueve(z, 0);
  }
  /** Lo que se juntan las filas para caber por la puerta de entrada y la de salida. */
  porta(d) { const m = this.def.tren.estret, e = this.e; return m ? 1 - (1 - m) * (1 - ss(e.d0 + 1, e.d0 + 5, d) * (1 - ss(e.d1 - 5, e.d1 - 1, d))) : 1; }
  /** Se rompe la formacion con el dentro o aun por salir: aparece en la puerta, no al otro lado del muro. */
  treu(z) { const q = z.pq, e = this.e, d = clamp(q.u ?? 0, max(0, e.d0) + 0.3, min(this.L, e.d1) - 0.3); if (d === q.u) return; q.d = d; q.ap = 1; this.posa(z, 0, this.C.marxa, -1, false, z.x, z.z); }
  /** Una vez por fotograma. jug: { s, v } del jugador; veu(x, y, z): 0 nadie mira, 1 se ve de lejos, 2 de cerca. */
  tick(dt, jug, veu) {
    this.veu = veu; this.jl = jug.lat ?? 0; this.tc -= dt; if (this.tc <= 0 && !this.aliena) { this.tc = 0.2; for (const p of this.passos) { const g = wrapS(p.s - jug.s); p.eta = jug.v > 7 && g < 620 ? g / max(this.def.tren?.files ? 24 : 13, jug.v) : 99; } this.def.tren ? this.citaTren() : this.cites(); }
    if (this.aliena && this.rep) { const r = this.rep; r.e += dt; this.cm = r.cm; const d = r.cap + this.def.tren.v * r.cm * min(r.e, 2) - this.cap; this.cap += abs(d) > 8 ? d : d * min(1, 3 * dt); } else if (this.aliena && !this.def.tren) return;
    if (this.def.tren) { this.cap += this.def.tren.v * this.cm * dt; if (this.def.tancada) { if (this.cap > this.L) this.cap -= this.L; } else if (this.cap > this.L + this.llarg + 6) { const e = this.e, m = this.def.tren.espera ?? 0; if (m && (this.aliena || (this.esp < m && veu(e.x[0], e.y[2][0], e.z[0])))) { this.esp += dt; this.cap = this.L + this.llarg + 6; } else this.cap = this.esp = 0; } else this.esp = 0; return; } // la que lleva otro aparato espera a que el la saque
    for (let i = this.cola.length - 1; i >= 0; i--) if (!this.cola[i].alive) this.cola.splice(i, 1);
    // al primero de la cola se lo lleva la silla; donde no hay silla, desaparece cuando nadie lo mira
    this.tl -= dt; this.sal -= dt; const z = this.cola[0]; if (z && z.pq.f === COLA && z.pq.d > this.L - 0.4 && !z.pq.cae && this.cola.length > (this.def.cua ? 1 : 0)) { z.pq.esp += dt; const w = this.def.cua ? 0 : veu(z.x, z.y, z.z); if (this.tl <= 0 && (w === 0 || z.pq.esp > (w === 1 ? 1.5 : 9))) { this.cola.shift(); this.fora(z); this.tl = this.def.cua ? this.cada : 0.5; } }
    // sale de arriba el que lleve mas rato escondido: a su cadencia, o en tromba si asi llegan al cruce con el jugador
    if (this.sal <= 0) {
      let b = null; for (const o of this.gente) if (o.alive && o.fuera && o.pq.esp >= this.Tu && (!b || o.pq.esp > b.pq.esp)) b = o; if (!b) return; const e = this.e, p = this.passos[0], tp = p ? this.temps(p.d) : 0, ara = p && p.eta < 90 && p.eta > tp * 0.66 - 2 && p.eta < tp + 5, w = veu(e.x[0], e.y[2][0], e.z[0]);
      if (w === 2 && b.pq.esp < this.Tu + 12) return; if (p && p.eta > tp + 5 && p.eta < 90 && b.pq.esp < this.Tu + 8) return;
      const q = b.pq; q.f = BAJA; q.d = 0; q.v = this.v0; q.vuelta++; q.ap = w ? 0.02 : 1; q.esp = 0; q.cita = 1; b.fuera = false; b.h = null; this.tria(q); this.sal = ara ? 0.42 : max(0.9, this.cada * 0.8);
    }
  }
  /** Acompasa a los que bajan para que el grupo cruce la calzada justo cuando llega el jugador; a quien nadie ve se le coloca donde toca. */
  cites() {
    for (const z of this.gente) z.pq.cita = 1; const p = this.passos[0]; if (!p || p.eta > 16) return; const tp = (q) => this.temps(p.d, q.mode), lliure = HORES.map((h) => p.eta + h > 0.3), amaga = [];
    const vist = []; for (const z of this.gente) { const q = z.pq; if (!z.alive || q.f === COLA && this.def.cua) continue; if (z.fuera || !q.cae && !this.veu(z.x, z.y, z.z)) amaga.push(z); else if (q.f === BAJA && !q.cae && q.d < p.d - 2) { q.rem = (tp(q) - this.temps(q.d, q.mode)) / q.vk; vist.push(z); } }
    vist.sort((a, b) => a.pq.rem - b.pq.rem); let k = 0; for (const z of vist) { const q = z.pq, r = q.rem; while (k < HORES.length && (!lliure[k] || p.eta + HORES[k] < r / 1.45)) k++; if (k >= HORES.length) break; const T = p.eta + HORES[k]; if (r / T < 0.5) continue; q.cita = clamp(r / T, 0.6, 1.45); lliure[k++] = false; }
    if (p.eta < 2) return; let n = 0; for (const k of CENTRE) {
      if (!lliure[k]) continue; const z = amaga[n]; if (!z) return; const q = z.pq, t = tp(q) - (p.eta + HORES[k]) * q.vk; n++; if (t < 0) { if (!z.fuera) this.fora(z); q.esp = max(q.esp, this.Tu); continue; } // aun no toca salir
      const d = this.on(t, q.mode), i = floor(d), e = this.e; if (this.veu(e.x[i], e.y[2][i], e.z[i])) continue; const c = this.cola.indexOf(z); if (c >= 0) this.cola.splice(c, 1); if (abs(q.d - d) < 1.5 && !z.fuera && q.f === BAJA) continue;
      q.f = BAJA; q.d = d; q.v = this.crucero(d, this.vol(q)); q.ap = 1; q.esp = 0; z.fuera = false; z.h = null; this.mueve(z, 0);
    }
  }
  vol(q) { return q.mode === 1 ? this.s : q.mode === 2 ? this.s2 : null; }
  /** La tira no se rompe: se adelanta o se atrasa entera, y si nadie la ve se coloca donde toca. La que va en columna busca quedar justo delante del coche, vaya por el carril que vaya. */
  citaTren() {
    const p = this.passos[0]; this.cm = 1; if (!p || p.eta > 40 || this.def.tancada) return; const v = this.def.tren.v, col = this.def.tren.files, on = col ? p.d + p.cr * clamp(this.jl, -4, 4) * clamp((9 - p.eta) / 4, 0, 1) + this.llarg * 0.5 - 0.8 : p.d + 2 + this.llarg * 0.6, falta = on - this.cap, bo = max(0, on - v * p.eta); if (p.eta < 1.2) return;
    if (this.gente.some((o) => o.alive && !o.fuera && this.veu(o.x, o.y, o.z))) { if (falta > 0 || col) this.cm = clamp(falta / (v * p.eta), col ? 0.25 : 0.6, 1.5); return; }
    const c = min(this.L, bo), e = this.e, i = floor(c), j = floor(max(0, c - this.llarg)); if (!this.veu(e.x[i], e.y[2][i], e.z[i]) && !this.veu(e.x[j], e.y[2][j], e.z[j])) this.cap = bo;
  }
  /** Se esconde: a la vista, encogiendo en un suspiro; si no lo ve nadie, de golpe. */
  fora(z) { const q = z.pq; q.f = SUBE; q.esp = 0; q.cae = q.susto = 0; if (!this.veu || !this.veu(z.x, z.y, z.z)) { q.ap = 0; z.fuera = true; } }
  cae(z) { const q = z.pq; if (!q.cae && q.f !== SUBE) { q.cae = 1e-3; q.pt = 0; } }
  empuja(z, x, k) { z.pq.ox += x; z.pq.oz += k; z.x += x; z.z += k; }
  /** De vez en cuando: el de delante, y el coche que se cruza (solo le importa a uno de cada cuatro). */
  mira(z, cars) {
    const q = z.pq; if (q.f !== BAJA || this.def.tren) return; q.lento = 1;
    for (const o of this.gente) { if (o === z || !o.alive || o.pq.f !== BAJA || abs(o.pq.off - q.off) > 1.6) continue; const g = o.pq.d - q.d; if (g > 0 && g < 4.5) q.lento = min(q.lento, 0.4 + 0.13 * g); }
    if (z.r1 < 0.25 && !q.susto) for (const c of cars) { const dx = c.position.x - z.x, dz = c.position.z - z.z, a = (dx * q.vx + dz * q.vz) / max(1, q.v); if (a > 1 && a < 15 && abs(dx * q.vz - dz * q.vx) / max(1, q.v) < 5 && abs(c.position.y - z.y) < 3) q.susto = 1.1; }
  }
  /** Los que lleva otro aparato: por el mismo carril, a donde dice su ultima noticia (q.rep) adelantada a ahora. Sin noticias, por su cuenta. */
  segueix(z, dt) {
    const q = z.pq, r = q.rep, C = this.C; if (this.def.tren || !r) return this.mueve(z, dt); const x0 = z.x, z0 = z.z; q.t += dt; r.e += dt; if (q.vuelta !== r.vuelta) { q.vuelta = r.vuelta; this.tria(q); }
    if (r.fuera) { q.f = SUBE; q.cae = 0; if ((q.ap -= dt / 0.3) <= 0) { q.ap = 0; z.fuera = true; } if (z.fuera) return z; }
    const d = min(this.L, r.d + r.v * min(r.e, 1.2)), e = d - q.d - r.v * dt; if (z.fuera) { z.fuera = false; z.h = null; q.d = d; q.ap = d < 5 ? 0.02 : 1; } else q.d = min(this.L, abs(e) > 5 ? d : q.d + r.v * dt + e * min(1, 5 * dt));
    if (!r.fuera) { q.f = r.f; if (q.ap < 1) q.ap = min(1, q.ap + dt / 0.35); } q.v = r.v; q.cae = r.cae > 0 && r.cae + r.e < 3.4 ? r.cae + r.e : 0;
    return q.cae ? this.posa(z, dt, C.caiguda, min(0.999, q.cae / 3.4), true, x0, z0) : this.posa(z, dt, r.clip === C.caiguda ? C.falca : r.clip, -1, false, x0, z0);
  }
  /** Vuelve a llevarla este aparato: rehace la cola con los que hay en ella y los que ya frenan para ponerse. */
  presa() { this.aliena = false; this.rep = null; this.tc = 0; for (const z of this.gente) { const q = z.pq; q.rep = null; if (z.fuera) { q.f = SUBE; q.esp = this.Tu * z.r1; } } if (!this.def.tren) this.cola = this.gente.filter((z) => z.alive && !z.fuera && (z.pq.f === COLA || (z.pq.f === BAJA && z.pq.d > this.L - 32))).sort((a, b) => b.pq.d - a.pq.d); }

  /** Avanza dt segundos y deja en z: x, y, z, h, speed; en z.pq el clip, su fase, la orientacion R (izquierda, arriba, delante) y la velocidad vx, vz. */
  mueve(z, dt) {
    const q = z.pq, C = this.C, sil = z.estil ?? 0, tren = this.def.tren, x0 = z.x, z0 = z.z; let clip = C.esqui, ph = -1, once = false; q.t += dt; q.susto = max(0, q.susto - dt); if (q.f === SUBE && !tren) { q.esp += dt; if ((q.ap -= dt / 0.3) <= 0) { q.ap = 0; z.fuera = true; } if (z.fuera) return z; } else if (q.ap < 1) q.ap = min(1, q.ap + dt / 0.35);
    const S = this.vol(q);
    if (tren) { // tira: todos por la misma huella, a paso fijo; quien falta deja su hueco
      const peu = this.def.dret, volta = this.def.tancada, Tc = peu ? 0.75 : 3.4; clip = tren.clip ? C[q.fila > 0 && tren.dins ? tren.dins : tren.clip] : C.falca; let u = this.cap - q.fila * tren.pas + (tren.ona ? tren.ona * sin(this.cap / 19 + q.i * 2.1) : 0); if (volta) u = ((u % this.L) + this.L) % this.L; q.u = u;
      if (q.cae) { q.cae += dt; if (q.cae > Tc) q.cae = 0; clip = peu ? C.golpe : C.caiguda; ph = min(0.999, q.cae / Tc); once = true; } else if (tren.cicle) ph = (((this.cap / tren.cicle) % 1) + 1) % 1;
      q.v = tren.v * this.cm; z.fuera = u < 0 || u > this.L; q.f = BAJA; if (z.fuera) { q.ap = 0; return z; } q.d = u; q.ap = volta ? 1 : min(1, u / 2, (this.L - u) / 2);
    } else {
      let s = this.cola.indexOf(z); if (s < 0 && q.d > this.L - 32 - this.cola.length * this.pas) { this.cola.push(z); s = this.cola.length - 1; }
      const fin = s < 0 ? this.L : this.L - s * this.pas, r = max(0, fin - q.d); let v = this.crucero(q.d, S) * q.vk * (S && q.d > S.d - 30 && q.d < S.d + S.a ? 1 : q.lento * q.cita) * (q.susto ? 0.5 : 1);
      if (q.cae) { q.cae += dt; v = q.v * max(0, 1 - 1.6 * dt); if (q.cae > 2.2) v = 0; if (q.cae > 3.4) q.cae = 0; clip = C.caiguda; ph = min(0.999, q.cae / 3.4); once = true; q.v = v; }
      else { v = min(v, sqrt(3.4 * r) + 0.02); if (s >= 0 && q.f === COLA) v = r < 0.08 ? 0 : min(v, 0.95); q.v += clamp(v - q.v, -7 * dt - (v < q.v && s >= 0 ? 9 : 0), 6.5 * dt); if (dt === 0) q.v = v; }
      if (S && q.d > S.d && q.d < S.d + S.a) q.v = S.v; // en el aire no se frena
      const d0 = q.d; q.d = min(fin, q.d + q.v * dt); if (s >= 0 && q.f === BAJA && fin - q.d < 0.1) { q.f = COLA; q.esp = 0; }
      if (S && d0 < S.d + S.a && q.d >= S.d + S.a) { this.pols?.(z.x, z.y, z.z, 13); if (q.mode === 2 || (q.i * 7 + q.vuelta * 3) % 5 === 0) this.cae(z); } // el que se queda corto siempre se la pega; de los otros, uno de cada cinco
      if (!q.cae) { if (q.f === COLA) { clip = q.v > 0.1 ? C.remar : C.cua; } else if (s >= 0 && r < 26 || q.susto || q.lento < 0.7) clip = C.falca; else if (sil === 0 && (this.def.cursa || z.r1 > 0.8)) clip = C.cursa; }
    }
    return this.posa(z, dt, clip, ph, once, x0, z0);
  }
  /** La segunda mitad de mueve: de la coordenada d a la postura en el mundo. */
  posa(z, dt, clip, ph, once, x0, z0) {
    const q = z.pq, C = this.C, sil = z.estil ?? 0, e = this.e, tren = this.def.tren, S = this.vol(q), base = this.s; let vuelo = 0, y; q.base = clip;
    const d = clamp(q.d, 0, e.L), i = min(e.N - 1, floor(d)), f = d - i, cx = e.x[i] + (e.x[i + 1] - e.x[i]) * f, cz = e.z[i] + (e.z[i + 1] - e.z[i]) * f, tx = e.tx[i] + (e.tx[i + 1] - e.tx[i]) * f, tz = e.tz[i] + (e.tz[i + 1] - e.tz[i]) * f;
    const A = this.amp(d), th = this.k * d + q.fi * TAU, L1 = this.L - this.q * this.pas, o = q.off * ss(0, 14, d) * (1 - ss(L1 - 30, L1 - 4, d)) * (base && q.mode ? 1 - ss(base.d - 34, base.d - 18, d) * (1 - ss(base.d + base.a, base.d + base.a + 25, d)) : 1), lat = tren?.files ? q.off * this.porta(d) : o + A * sin(th), dl = A * this.k * cos(th), kap = -A * this.k * this.k * sin(th) + e.k[i]; if (ph < 0 && clip === C.esqui) ph = (((th / TAU) % 1) + 1) % 1;
    let dx = tx - tz * dl, dz = tz + tx * dl; const l = hypot(dx, dz) || 1; dx /= l; dz /= l; z.x = cx - tz * lat; z.z = cz + tx * lat;
    // cota y cabeceo: apoyan la punta y la cola del esqui, no el centro. De cerca, sobre el suelo de verdad: la tabla de la pista alisa el canto de la calzada y se veian esquis enterrados
    let pend, bies = 0; if (this.def.dret) { // de pie sobre el suelo; el carro, que es largo, cabecea entre sus dos apoyos
      const h = (k) => (dt > 0 && z.d2 < 2500 && d + k > e.d0 && d + k < e.d1 ? groundY(z.x + dx * k, z.z + dz * k) : cota(e, d + k, lat)), X = tren?.eix; if (X) { const a = h(X[0]), b = h(X[1]); pend = (b - a) / (X[1] - X[0]); y = a - pend * X[0]; } else { y = h(0); pend = 0; }
    } else if (S && q.f === BAJA && d > S.d && d < S.d + S.a) { const t = (d - S.d) / S.v; y = S.y0 + S.vy * t - 4.905 * t * t; pend = ((S.vy - G * t) / S.v) * 0.75; vuelo = 1; clip = C.salt; ph = min(0.999, t / S.T); }
    else { const c = (dx * tx + dz * tz) * 0.8, b = (dz * tx - dx * tz) * 0.8, cerca = dt > 0 && z.d2 < 2500, h = (k) => (cerca ? groundY(z.x + dx * 0.8 * k, z.z + dz * 0.8 * k) : cota(e, d + c * k, lat + b * k)) + (S && d + c * k < S.d ? S.h * max(0, (d + c * k - S.d + S.l) / S.l) ** 1.5 : 0), a = h(1), g = h(-1); y = max(h(0), (a + g) / 2); pend = (a - g) / 1.6;
      if (cerca) { const l = groundY(z.x + dz * 0.35, z.z - dx * 0.35), r = groundY(z.x - dz * 0.35, z.z + dx * 0.35); bies = clamp(atan((l - r) / 0.7), -0.6, 0.6); y = max(y, (l + r) / 2); } } // a media ladera, el esqui de arriba no se entierra
    // rumbo: el de la huella, con tope de giro
    const want = atan2(dx, dz); if (z.h == null || dt === 0) z.h = want; else { let a = want - z.h; a -= TAU * Math.round(a / TAU); const m = 3.4 * dt; z.h += clamp(a, -m, m); }
    const v2 = q.v * q.v, lean = vuelo || this.def.dret ? 0 : clamp(atan((v2 * kap) / G) * 0.92, -0.72, 0.72) * (q.cae ? 0 : 1), sh = sin(z.h), ch = cos(z.h), tomba = clamp(lean + bies, -0.9, 0.9), cp = 1 / sqrt(1 + pend * pend), sp = pend * cp, cl = cos(tomba), sl = sin(tomba), R = q.R;
    const ux = -sh * sp, uy = cp, uz = -ch * sp; // arriba sin inclinar; izquierda = arriba x delante = (ch, 0, -sh)
    R[0] = ch * cl + ux * sl; R[1] = uy * sl; R[2] = -sh * cl + uz * sl; R[3] = ux * cl - ch * sl; R[4] = uy * cl; R[5] = uz * cl + sh * sl; R[6] = sh * cp; R[7] = sp; R[8] = ch * cp;
    if (q.ox || q.oz) { z.x += q.ox; z.z += q.oz; const k = max(0, 1 - 0.7 * dt); q.ox *= k; q.oz *= k; if (abs(q.ox) + abs(q.oz) < 0.03) q.ox = q.oz = 0; }
    z.y = y + (this.def.dret ? 0 : 0.042 + 0.13 * abs(sin(tomba - bies))) * z.scale; /* al inclinarse, el esqui interior clava el canto y no se hunde entero */ z.speed = q.v; q.lean = lean; if (dt > 0) { q.vx = (z.x - x0) / dt; q.vz = (z.z - z0) / dt; if (q.vx * q.vx + q.vz * q.vz > 900) q.vx = q.vz = 0; }
    // polvo: rociada al derrapar en el viraje, en cuna y mientras rueda por el suelo
    if (dt > 0 && this.pols && z.d2 < 4900 && !vuelo && q.v > 3.5 && (q.pt -= dt) <= 0) { if (q.cae ? q.cae < 1.6 : clip === C.falca || abs(lean) > 0.42) { q.pt = q.cae ? 0.12 : 0.2; this.pols(z.x - dx * 0.5, z.y, z.z - dz * 0.5, q.cae ? 7 : 2.5); } else q.pt = 0.1; }
    if (tren?.esquena && q.i === 0 && !q.cae) { for (const j of [0, 1, 2, 6, 7, 8]) R[j] = -R[j]; clip = q.t % 9 < 3 ? C.aullido : this.def.dret ? clip : C.falca; if (clip === C.aullido) ph = -1; } // el monitor baja de espaldas, abroncando a los suyos
    if (sil === 2) { // tabla: el cuerpo va de lado; regular o goofy segun el
      const g = z.side ? 1 : -1, l0 = R[0], l1 = R[1], l2 = R[2]; R[0] = g * R[6]; R[1] = g * R[7]; R[2] = g * R[8]; R[6] = -g * l0; R[7] = -g * l1; R[8] = -g * l2; if (clip === C.esqui || clip === C.falca || clip === C.cursa) { const a = ph >= 0 ? ph : (((th / TAU) % 1) + 1) % 1; clip = C.taula; ph = g > 0 ? a : (a + 0.5) % 1; }
    } else if (sil === 3 && clip !== C.caiguda) { clip = C.trineu; ph = -1; }
    q.clip = clip; q.ph = ph; q.once = once; return z;
  }
}
