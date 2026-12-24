// Calidades, eleccion inicial y resolucion dinamica.
import { MOVIL } from '../core/device.js';

// shadowDist: hasta donde llegan las sombras (m) y splits de las cascadas; minRadius: factor sobre el tamano minimo del
// proyector; lodBias: factor sobre las distancias de detalle de los demas modulos (1 = las suyas), en ctx.render.lodBias.
// movil (solo si device.js dice MOVIL): salida de ~1,2 MP y la mitad por dentro, una sola cascada de sombras y nada de pases caros.
export const QUALITIES = {
  ...(MOVIL && { movil: { scale: 0.71, minScale: 0.55, maxMP: 1.2, maxPixelRatio: 3, shadow: 1280, shadowTaps: 3, splits: [0, 36], minRadius: 2.5, lodBias: 0.35, pcss: false, aoSlices: 0, aoSteps: 3, contact: 0, volSteps: 0, mbSamples: 0, flare: false, sharpen: 0.9, aniso: 2 } }),
  baja:  { scale: 0.67, minScale: 0.75, maxMP: 1.4, maxPixelRatio: 1, shadow: 1024, shadowTaps: 4, splits: [0, 18, 60], minRadius: 2, lodBias: 0.6, pcss: false, aoSlices: 0, aoSteps: 3, contact: 0, volSteps: 0, mbSamples: 0, flare: false, sharpen: 0.9, aniso: 4 },
  media: { scale: 0.8, minScale: 0.7, maxMP: 2.2, maxPixelRatio: 1, shadow: 1536, shadowTaps: 5, splits: [0, 13, 42, 115], minRadius: 1.4, lodBias: 0.8, pcss: false, aoSlices: 1, aoSteps: 4, contact: 6, volSteps: 10, mbSamples: 6, flare: true, sharpen: 0.85, aniso: 8 },
  alta:  { scale: 1.0, minScale: 0.58, maxMP: 3.8, maxPixelRatio: 1.5, shadow: 2048, shadowTaps: 7, splits: [0, 13, 42, 115, 270], minRadius: 1, lodBias: 1, pcss: true, aoSlices: 2, aoSteps: 4, contact: 10, volSteps: 16, mbSamples: 8, flare: true, sharpen: 0.6, aniso: 8 },
  ultra: { scale: 1.0, minScale: 0.75, maxMP: 8.4, maxPixelRatio: 2, shadow: 3072, shadowTaps: 12, splits: [0, 13, 42, 115, 270], minRadius: 1, lodBias: 1, pcss: true, aoSlices: 3, aoSteps: 6, contact: 16, volSteps: 28, mbSamples: 12, flare: true, sharpen: 0.55, aniso: 16 },
};
// Las pantallas de los telefonos tienen 2 o 3 pixeles por punto: a 1 por punto 'baja' se veria peor que 'movil'. Manda maxMP
if (MOVIL) for (const k of ['baja', 'media', 'alta']) QUALITIES[k].maxPixelRatio = 3;
const ORDER = [...(MOVIL ? ['movil'] : []), 'baja', 'media', 'alta', 'ultra'], KEY = 'marea-roja.calidad';
let userChose = false;

export function saveQuality(q) { userChose = true; try { localStorage.setItem(KEY, q); } catch { /* modo privado */ } }

/** ?q= manda; luego lo guardado; si no, 'movil' en telefonos y tabletas (la GPU no dice cual es: Apple la oculta), y en los demas se estima por la GPU. */
export function chooseQuality(renderer, params) {
  const forced = params?.get('q'); if (QUALITIES[forced]) { userChose = true; return forced; }
  try { const s = localStorage.getItem(KEY); if (QUALITIES[s]) { userChose = true; return s; } } catch { /* sin almacenamiento */ }
  if (MOVIL) return 'movil';
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  const n = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  if (/SwiftShader|llvmpipe|Basic Render|Mali|Adreno|PowerVR/i.test(n)) return 'baja';
  if (/Intel/i.test(n) && !/Arc/i.test(n)) return 'baja';
  let q = 'alta';
  if (/GTX (9|10[0-6]|16)|MX\d|RTX 20[56]0|RTX 3050|RX (4|5[0-9]{2}\b|64|65)|Vega|Radeon\(TM\) Graphics|Radeon Graphics|Apple M\d\b(?! (Pro|Max|Ultra))/i.test(n)) q = 'media';
  return q;
}

const MS60 = 1000 / 60;
/**
 * Ajusta la escala de dibujo cuando lo que falta es GPU. El temporizador de la GPU cuenta tambien los huecos en que espera
 * a la CPU, asi que por si solo no basta: se mide el JS de todo el fotograma y cada bajada se pone a prueba (si el
 * fotograma no mejora, se deshace y no se reintenta en un rato). Primero persigue 60 Hz; a partir de ahi, el refresco
 * de la pantalla, pero sin bajar tanto que se note.
 * En un movil sin temporizador (iPhone y muchos Android) no se sabe cuanto margen queda: tras un rato a buen ritmo se sube un paso a prueba.
 */
export class DynamicResolution {
  constructor(renderer, params) {
    this.gl = renderer.getContext(); this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const d = params?.get('dres');
    // En pruebas automatizadas o con camara fija la escala no varia, para que las capturas sean comparables
    this.enabled = d ? d !== '0' : !(navigator.webdriver || /Headless/.test(navigator.userAgent) || params?.has('at') || params?.has('cam'));
    this.factor = 1; this.changed = false; this.suggest = null; this.gpuMs = 0; this.cpuMs = 0; this.frameMs = 16; this.free = []; this.pending = [];
    this.period = Infinity; this.cap = MOVIL ? 60 : 0; /* a mas de 60 Hz el telefono solo se calienta */ this.iv = []; this.ts = 0; this.cpu0 = 0; this.hold = 0; this.fails = 0; this.trial = null; this.low = 0; this.calm = 0; this.skip = 1; this.clear();
    const tick = (ts) => { // bucle propio, arrancado antes que el del juego: en cada fotograma corre primero y marca el inicio del JS
      requestAnimationFrame(tick); const dt = ts - this.ts; this.ts = ts; this.cpu0 = performance.now(); this.dt = dt > 1 && dt < 500 ? dt : 0; if (this.dt) this.refresh(dt);
    };
    requestAnimationFrame(tick);
  }
  clear() { this.gpu = 0; this.nGpu = 0; this.sum = 0; this.cpu = 0; this.n = 0; }
  setRange(q) { this.min = q.minScale; this.factor = 1; this.trial = null; this.hold = 0; this.fails = 0; this.calm = 0; this.skip = 1; this.clear(); this.name = Object.keys(QUALITIES).find((k) => QUALITIES[k] === q); }
  /** Tras recuperar el contexto las consultas viejas no valen. */
  restore() { this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.free = []; this.pending = []; this.q = null; this.skip = 1; this.clear(); }
  begin() {
    if (!this.ext) return; const gl = this.gl;
    while (this.pending.length && gl.getQueryParameter(this.pending[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.pending.shift(); if (!gl.getParameter(this.ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.gpu += ms; this.nGpu++; this.gpuMs += (ms - this.gpuMs) * (this.gpuMs ? 0.1 : 1); } this.free.push(q);
    }
    if (this.pending.length < 5) { this.q = this.free.pop() ?? gl.createQuery(); gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.q); }
  }
  stopTimer() { if (this.q) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.pending.push(this.q); this.q = null; } }
  end() {
    this.stopTimer(); const dt = this.dt; this.dt = 0;
    if (!dt) return;
    const cpu = performance.now() - this.cpu0; this.cpuMs += (cpu - this.cpuMs) * 0.05; this.frameMs += (dt - this.frameMs) * 0.05;
    if (!this.enabled) return;
    if (this.skip > 0) { if ((this.skip -= dt / 1000) <= 0) this.clear(); return; }
    this.sum += dt; this.cpu += cpu; this.n++; this.hold -= dt / 1000;
    if (this.sum > 1100 && this.n >= 24) { this.decide(this.sum / this.n, this.cpu / this.n, this.nGpu ? this.gpu / this.nGpu : 0); this.clear(); }
  }
  /** Refresco de la pantalla: el intervalo mas corto que se repite (los fotogramas perdidos salen multiplos). */
  refresh(dt) {
    this.iv.push(dt); if (this.iv.length < 90) return;
    const p = this.iv.sort((a, b) => a - b)[9]; this.iv.length = 0;
    const s = `${screen.width}x${screen.height}@${devicePixelRatio}`; if (s !== this.scr) { this.scr = s; this.period = Infinity; } // otra pantalla
    this.period = Math.max(1000 / 165, Math.min(this.period, p));
  }
  decide(frame, cpu, gpu) {
    const cpuBound = cpu > frame * 0.8, blind = MOVIL && !this.ext; if (!this.ext) gpu = cpu < frame * (blind ? 0.8 : 0.6) ? frame * 0.95 : 0;
    const t = this.trial; this.trial = null;
    if (t?.up) { // subida a prueba: si cuesta fotogramas se deshace, y cada vez se tarda mas en repetirla
      if (frame > t.frame * 1.06) { this.set(t.factor); this.hold = 20 * 2 ** Math.min(3, this.fails++); this.calm = 0; return; }
      this.fails = 0;
    } else if (t && frame > t.frame * 0.95) { // bajar no ha servido: la imagen vuelve a como estaba
      this.set(t.factor); this.hold = 20 * 2 ** Math.min(3, this.fails++); return;
    }
    if (t && !t.up) this.fails = 0;
    const own = Math.max(this.period, this.cap ? 1000 / this.cap : 0), slow = frame > MS60 * 1.06, goal = slow ? Math.max(MS60, own) : own;
    if (blind && this.factor < 1) {
      this.calm = cpuBound || frame <= goal * 1.05 ? this.calm + 1 : 0;
      if (this.calm >= 3 && this.hold <= 0) { this.calm = 0; this.trial = { factor: this.factor, frame, up: true }; this.set(Math.min(1, this.factor + 0.05)); return; }
    }
    // por debajo de 60 Hz vale todo el margen; para acercarse a 100 Hz o mas, solo lo que no se nota
    const floor = !slow && goal < 10 ? Math.max(this.min, 0.8) : this.min, target = goal * 0.8;
    if (frame > goal * (slow ? 1.05 : 1.1) && gpu > target && !cpuBound && this.hold <= 0 && this.factor > floor) {
      const f = Math.max(floor, Math.round(this.factor * Math.max(0.8, Math.min(0.95, Math.sqrt(target / gpu))) * 20) / 20);
      if (f < this.factor) { this.trial = { factor: this.factor, frame }; this.set(f); this.low = 0; return; }
    } else if (this.factor < 1 && !blind && (cpuBound || gpu < own * 0.8 * 0.74)) { this.set(Math.min(1, Math.ceil(this.factor * 1.08 * 20) / 20)); return; }
    // muy lento y sin nada que rascar en resolucion: baja un escalon, salvo que el jugador haya elegido calidad
    if (frame > 22 && (cpuBound || this.factor <= this.min + 1e-3)) { if (++this.low >= 5 && !userChose) { const i = ORDER.indexOf(this.name); if (i > 0) this.suggest = ORDER[i - 1]; this.low = 0; } } else this.low = 0;
  }
  set(f) { if (f !== this.factor) { this.factor = f; this.changed = true; this.skip = 0.35; } }
}
