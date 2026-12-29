// Mesa de mezclas: buses, envios a reverberacion, compresor y limitador; banco de sonidos y voces espaciales.
import { SFX, sfxJobs } from './sfx.js';
import { MAR, DEF } from '../core/track.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Worker de sintesis con llamadas en forma de promesa. */
export class Synth {
  constructor(sr) { this.sr = sr; this.id = 0; this.p = new Map(); this.w = new Worker(new URL('./synth.worker.js', import.meta.url), { type: 'module' }); this.w.onmessage = ({ data: d }) => { const f = this.p.get(d.id); this.p.delete(d.id); if (d.error) console.error('[audio] sintesis:', d.error); f?.(d.error ? null : d); }; this.w.onerror = (e) => console.error('[audio] worker:', e.message); }
  call(m) { return new Promise((r) => { const id = ++this.id; this.p.set(id, r); this.w.postMessage({ ...m, id, sr: this.sr }); }); }
  end() { this.w.terminate(); }
}

/** Todos los efectos, pre-renderizados una vez en segundo plano por orden de urgencia. */
export class Bank {
  constructor(sr) {
    this.sr = sr; this.raw = new Map(); this.buffers = new Map(); this.done = 0; const rank = (n) => (/^(ui_|cuenta|ya$)/.test(n) ? 0 : /^b_/.test(n) ? 1 : /^(chapa|atropello|explosion)/.test(n) ? 2 : /^bocina/.test(n) ? 4 : 3);
    const aqui = (DEF.aire ?? (MAR ? 'mar' : DEF.neu ? 'neu' : 'sierra')).split(' '), jobs = sfxJobs().filter(([n]) => !SFX[n].aire || SFX[n].aire.split(' ').some((a) => aqui.includes(a))).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]); this.total = jobs.length; const s = new Synth(sr), t0 = performance.now();
    this.impulses = {}; const ir = ['calle', 'tunel'].map(async (k) => { this.impulses[k] = (await s.call({ impulse: k }))?.chs; }); this.reverb = Promise.all(ir);
    this.ready = Promise.all([...ir, ...jobs.map(async ([sfx, variant]) => { const o = await s.call({ sfx, variant }); if (o) { const l = this.raw.get(sfx) ?? []; l[variant] = o.chs; this.raw.set(sfx, l); } this.done++; })]).then(() => { s.end(); this.ms = Math.round(performance.now() - t0); });
  }
  get(ac, name, variant) { // convierte a AudioBuffer la primera vez y suelta la copia
    const key = name + variant; let b = this.buffers.get(key); if (b) return b; const c = this.raw.get(name)?.[variant]; if (!c) return null;
    b = ac.createBuffer(c.length, c[0].length, this.sr); c.forEach((x, i) => b.copyToChannel(x, i)); this.buffers.set(key, b); return b;
  }
  variants(name) { return SFX[name]?.v ?? 1; }
}

export class Mixer {
  constructor(ac, bank) {
    this.ac = ac; this.bank = bank; this.active = new Set(); this.last = new Map(); this.lastV = new Map(); this.rate = 1; this.vol = { master: .8, music: .7, sfx: .9 }; this.muted = false;
    const G = (v = 1) => { const g = ac.createGain(); g.gain.value = v; return g; }, F = (type, f, q = .7, gain = 0) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; };
    this.G = G; this.F = F; this.master = G(this.vol.master);
    const comp = ac.createDynamicsCompressor(); Object.assign(comp.threshold, { value: -13 }); comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = .008; comp.release.value = .22;
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .09;
    const clip = ac.createWaveShaper(), n = 2049, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1), a = Math.abs(x); cv[i] = a < .8 ? x : Math.sign(x) * (.8 + .16 * Math.tanh((a - .8) / .16)); } clip.curve = cv; // red de seguridad: nunca por encima de 0.96
    this.pre = G(.8); this.trim = G(.80); this.pre.connect(comp).connect(this.trim).connect(lim).connect(clip).connect(this.master).connect(ac.destination); this.comp = comp; this.lim = lim;
    // buses
    this.music = G(this.vol.music); this.musicDuck = G(1); this.musicLP = F('lowpass', 18000); this.musicLP.connect(this.musicDuck).connect(this.music).connect(this.pre);
    this.fx = G(this.vol.sfx); this.fx.connect(this.pre); this.world = G(1); this.worldLP = F('lowpass', 19000); this.world.connect(this.worldLP).connect(this.fx);
    this.bus = { engine: G(.68), sfx: G(1), amb: G(1), ui: G(.9) }; this.engDuck = G(1); this.bus.engine.connect(this.engDuck).connect(this.world); for (const k of ['sfx', 'amb']) this.bus[k].connect(this.world); this.bus.ui.connect(this.fx);
    // reverberacion: calle (siempre un poco) y tunel (segun la zona)
    this.send = G(1); this.engDuck.connect(this.send); this.bus.sfx.connect(this.send); this.wet = { calle: G(.10), tunel: G(0) };
    bank.reverb.then(() => { for (const k in this.wet) { const c = bank.impulses[k]; if (!c) continue; const v = ac.createConvolver(); v.normalize = false; const b = ac.createBuffer(2, c[0].length, ac.sampleRate); c.forEach((x, i) => b.copyToChannel(x, i)); v.buffer = b; this.send.connect(v).connect(this.wet[k]).connect(this.world); } });
    this.ear = { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0, fx: 0, fz: 1 };
  }
  /** Rebote de la pared en los golpes, bocinas y explosiones: un solo retardo oscuro. set(d, k): distancia (m) y fuerza. */
  eco() { const { ac } = this, d = ac.createDelay(1.2), lp = this.F('lowpass', 1700), hp = this.F('highpass', 180), g = this.G(0); d.delayTime.value = .5; this.bus.sfx.connect(d).connect(lp).connect(hp).connect(g).connect(this.world); return { set: (m, k) => { this.set(d.delayTime, clamp((2 * m) / 343, .12, 1.1), 1.2); this.set(g.gain, k, .4); } }; }
  /** Coloca el oido en la camara. */
  listen(cam) { const e = cam.matrixWorld.elements, o = this.ear; o.x = e[12]; o.y = e[13]; o.z = e[14]; o.rx = e[0]; o.ry = e[1]; o.rz = e[2]; o.fx = -e[8]; o.fy = -e[9]; o.fz = -e[10]; }
  /** Ganancia, panorama y filtro de un punto. ref: distancia (m) a la que suena a tope. */
  place(p, ref = 8, roll = 1) {
    const o = this.ear, dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z, d = Math.hypot(dx, dy, dz) || .01, near = Math.min(1, d / 5), side = (dx * o.rx + dy * o.ry + dz * o.rz) / d, front = (dx * o.fx + dz * o.fz) / d;
    return { d, gain: Math.min(1, (ref / Math.max(ref, d)) ** (1.15 * roll)), pan: clamp(side * .85 * near, -1, 1), lp: clamp(17000 * Math.exp(-d / 95) * (front < 0 ? 1 + front * .3 : 1), 700, 18000) };
  }
  set(param, v, tau = .04) { param.setTargetAtTime(v, this.ac.currentTime, tau); }
  /**
   * Disparo unico. o: { pos, gain, rate, bus, delay, ref, roll, cool (s entre repeticiones), variant, jitter }
   */
  play(name, o = {}) {
    const { ac } = this, t = ac.currentTime, cool = o.cool ?? .045; if (ac.state === 'suspended' && !ac.length) return null; if (t - (this.last.get(name) ?? -9) < cool) return null;
    const N = this.bank.variants(name); let v = o.variant ?? (Math.random() * N | 0); if (o.variant === undefined && N > 1 && v === this.lastV.get(name)) v = (v + 1) % N; const b = this.bank.get(ac, name, v); if (!b) return null;
    let g = o.gain ?? 1, pan = o.pan ?? 0, lp = 20000, wait = o.delay ?? 0; if (o.pos) { const q = this.place(o.pos, o.ref ?? 9, o.roll ?? 1); g *= q.gain; pan = q.pan; lp = q.lp; wait += Math.min(.6, q.d / 343); if (g < .012) return null; }
    if (this.active.size >= 30) { let w = null; for (const a of this.active) if (!w || a.g < w.g) w = a; if (w.g > g) return null; w.stop(); }
    this.last.set(name, t); this.lastV.set(name, v);
    const s = ac.createBufferSource(), a = this.G(g), P = ac.createStereoPanner(); s.buffer = b; s.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() - .5) * (o.jitter ?? .08)) * (o.bus === 'ui' ? 1 : this.rate); P.pan.value = pan;
    if (lp < 15000) { const f = this.F('lowpass', lp); s.connect(f).connect(a); } else s.connect(a); a.connect(P).connect(this.bus[o.bus ?? 'sfx']); s.start(t + wait);
    const voice = { g, stop: () => { this.active.delete(voice); const now = ac.currentTime; a.gain.setTargetAtTime(0, now, .015); try { s.stop(now + .08); } catch {} } }; this.active.add(voice); s.onended = () => { this.active.delete(voice); P.disconnect(); }; return voice;
  }
  /** Tira de canal continua (motor, chirrido...): filtro + ganancia + panorama. */
  strip(bus) { const lp = this.F('lowpass', 16000), gain = this.G(0), pan = this.ac.createStereoPanner(); lp.connect(gain).connect(pan).connect(this.bus[bus]); return { in: lp, lp, gain, pan, end: () => pan.disconnect() }; }
  /** Bucle con su propia ganancia. Devuelve null si el banco aun no lo tiene. */
  loop(name, out, variant = 0) { const b = this.bank.get(this.ac, name, variant); if (!b) return null; const s = this.ac.createBufferSource(), g = this.G(0); s.buffer = b; s.loop = true; s.connect(g).connect(out); s.start(this.ac.currentTime, Math.random() * b.duration); return { s, g, set: (v, rate = 1, tau = .05) => { this.set(g.gain, v, tau); this.set(s.playbackRate, rate * this.rate, tau); }, end: () => { try { s.stop(); } catch {} g.disconnect(); } }; }
  /** Baja musica y motores un instante para que respire un golpe gordo. */
  duck(depth = .5, hold = .25) { const t = this.ac.currentTime; for (const [g, d] of [[this.musicDuck.gain, depth], [this.engDuck.gain, depth * .7]]) { g.cancelScheduledValues(t); g.setTargetAtTime(1 - d, t, .015); g.setTargetAtTime(1, t + hold, .35); } }
  volume(v = {}) { for (const k in this.vol) if (Number.isFinite(v[k])) this.vol[k] = clamp(v[k], 0, 1); this.apply(); }
  apply() { const v = this.vol; this.set(this.master.gain, this.muted ? 0 : v.master ** 1.5 * 1.15, .03); this.set(this.music.gain, v.music ** 1.5, .05); this.set(this.fx.gain, v.sfx ** 1.5, .05); }
}
