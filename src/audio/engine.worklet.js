// Motor de explosiones por muestra: cada cilindro dispara un pulso segun el angulo del ciclo (720 grados), el pulso recorre
// su colector (guia de onda con reflexion invertida) y suma admision, valvulas, compresor, turbo, golpeteo diesel y petardeo.
// Fichero sin import/export: se carga como texto (?raw) en el AudioWorklet y tambien se ejecuta en node para analizarlo.
const ENGINE_CFG = {
  // fire: fase de cada explosion en el ciclo; bank: colector; len: longitud acustica (ms); res: resonancias del escape [Hz, Q, dB]
  tiburon: { idle: 720, red: 6400, fire: [0, .125, .25, .375, .5, .625, .75, .875], bank: [0, 1, 1, 0, 1, 0, 0, 1], len: [5.6, 6.3], refl: .62, pulse: .9, turb: .30, res: [[92, 1.1, 7], [260, 1.2, 4], [1250, .8, 3]], lp: 5200, drive: 2.3, intake: [310, .30], valve: .05, blower: [2.35, .075], pop: 9, rough: .10, level: 1 },
  ola: { idle: 900, red: 6200, fire: [0, .262, .5, .738], bank: [0, 1, 0, 1], len: [2.6, 3.5], refl: .5, pulse: .72, turb: .42, res: [[145, 1.2, 6], [520, 1.3, 6], [2100, .9, 3]], lp: 6800, drive: 2.0, intake: [480, .22], valve: .13, blower: null, pop: 7, rough: .16, level: .95 },
  rompeolas: { idle: 560, red: 3300, fire: [0, .125, .25, .375, .5, .625, .75, .875], bank: [0, 1, 0, 1, 1, 0, 1, 0], len: [8.2, 8.9], refl: .55, pulse: 1.25, turb: .34, res: [[68, 1.2, 8], [190, 1.1, 4], [900, .8, 1]], lp: 3300, drive: 2.2, intake: [180, .30], valve: .05, knock: .34, turbo: [2600, 7200, .05], pop: 0, rough: .13, level: 1.05 },
  medusa: { idle: 950, red: 9200, fire: Array.from({ length: 12 }, (_, i) => i / 12), bank: Array.from({ length: 12 }, (_, i) => i & 1), len: [2.9, 3.1], refl: .66, pulse: .55, turb: .18, res: [[230, 1, 4], [820, 1.3, 6], [2700, 1, 5]], lp: 9000, drive: 2.5, intake: [900, .26], valve: .04, blower: null, pop: 12, rough: .045, level: .9 },
  heladero: { idle: 680, red: 4300, fire: [0, .25, .5, .75], bank: [0, 0, 0, 0], len: [7.0, 7.0], refl: .45, pulse: 1.3, turb: .55, res: [[105, 1.4, 7], [430, 1.8, 5], [1500, .8, 1]], lp: 3600, drive: 1.8, intake: [260, .42], valve: .17, blower: null, pop: 5, rough: .26, level: .95 },
  sardina: { idle: 980, red: 7300, fire: [0, .25, .5, .75], bank: [0, 0, 1, 1], len: [2.3, 3.0], refl: .52, pulse: .78, turb: .36, res: [[185, 1.3, 7], [700, 1.4, 6], [2450, .9, 4]], lp: 7200, drive: 2.1, intake: [620, .26], valve: .15, blower: [3.1, .05], pop: 9, rough: .15, level: .95 },
  tramontana: { idle: 980, red: 7800, fire: [0, .2, .4, .6, .8], bank: [0, 0, 0, 0, 0], len: [3.6, 3.6], refl: .6, pulse: .84, turb: .27, res: [[150, 1.1, 6], [610, 1.3, 6], [1900, 1, 4]], lp: 7600, drive: 2.4, intake: [560, .28], valve: .05, turbo: [3900, 9800, .06], pop: 16, rough: .08, level: .95 },
  naufragio: { idle: 420, red: 2900, fire: [0, .3333, .6667], bank: [0, 0, 0], len: [9.0, 9.0], refl: .58, pulse: 1.35, turb: .36, res: [[58, 1.3, 9], [160, 1.2, 5], [820, .9, 2]], lp: 3000, drive: 2.1, intake: [170, .30], valve: .08, knock: .38, pop: 0, rough: .22, level: .9 },
  cepo: { idle: 540, red: 3100, fire: [0, .1667, .3333, .5, .6667, .8333], bank: [0, 1, 0, 1, 0, 1], len: [7.6, 8.2], refl: .56, pulse: 1.2, turb: .32, res: [[76, 1.2, 8], [210, 1.1, 4], [980, .8, 2]], lp: 3500, drive: 2.2, intake: [200, .30], valve: .05, knock: .28, turbo: [2300, 6600, .07], pop: 0, rough: .11, level: 1.05 },
  sepulturero: { idle: 600, red: 5000, fire: [0, .118, .25, .383, .5, .618, .75, .883], bank: [0, 1, 1, 0, 1, 0, 0, 1], len: [8.6, 9.8], refl: .68, pulse: 1.15, turb: .26, res: [[62, 1.2, 9], [175, 1.2, 4], [760, .8, 2]], lp: 3900, drive: 2.5, intake: [210, .34], valve: .05, blower: null, pop: 8, rough: .22, level: 1 },
};

/** Biquad RBJ minimo: tipo 'peak' | 'lp' | 'bp' | 'hp'. */
class EBiquad {
  constructor(sr, type, f, q, db = 0) {
    const w = 2 * Math.PI * Math.min(f, sr * .45) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * q), A = 10 ** (db / 40); let b0, b1, b2, a0, a1, a2;
    if (type === 'peak') { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * c; a2 = 1 - a / A; }
    else if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; this.z1 = this.z2 = 0;
  }
  run(x) { const y = this.b0 * x + this.z1; this.z1 = this.b1 * x - this.a1 * y + this.z2; this.z2 = this.b2 * x - this.a2 * y; return y; }
}

class EngineVoice {
  constructor(sr, id, seed = 1) {
    const c = this.c = ENGINE_CFG[id] ?? ENGINE_CFG.tiburon; this.uno = !c.bank.includes(1); this.sr = sr; this.s = (seed * 2654435761 >>> 0) | 1;
    this.ph = this.rnd(); this.next = 0; while (this.next < c.fire.length && c.fire[this.next] <= this.ph) this.next++;
    this.cyl = c.fire.map((_, j) => 1 + (this.rnd() - .5) * c.rough * 2.4 + (j & 1 ? .05 : -.05)); // cada cilindro respira distinto
    this.rpm = c.idle; this.load = 0; this.spool = 0; this.cut = 0; this.damage = 0; this.heat = 0; this.flut = 0; this.lim = 0;
    this.e1 = [0, 0]; this.e2 = [0, 0]; this.pop = [0, 0]; this.lpR = [0, 0]; this.dl = [new Float32Array(4096), new Float32Array(4096)]; this.w = 0; this.dc = [0, 0]; this.dx = [0, 0];
    this.res = [0, 1].map(() => c.res.map(([f, q, g]) => new EBiquad(sr, 'peak', f, q, g))); this.lp = [0, 1].map(() => new EBiquad(sr, 'lp', c.lp, .7));
    this.inF = new EBiquad(sr, 'bp', c.intake[0], 1.1); this.inF2 = new EBiquad(sr, 'bp', c.intake[0] * 3.1, 1.3); this.vF = new EBiquad(sr, 'bp', 3800, 1.6);
    this.k1 = new EBiquad(sr, 'bp', 1650, 5); this.k2 = new EBiquad(sr, 'bp', 3150, 6); this.hF = new EBiquad(sr, 'bp', 4200, .9); this.ie = 0; this.pB = 0; this.pT = 0; this.nz = 0;
  }
  rnd() { let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s; return (s >>> 0) / 4294967296; }
  shift() { this.cut = .11; if (this.load > .5 && this.c.pop) this.heat = Math.max(this.heat, .5); if (this.c.turbo && this.spool > .4) this.flut = 1; }
  /** rpm 0..1, load 0..1, nitro 0..1. Escribe n muestras en L y R (R opcional). */
  process(L, R, n, rpmT, loadT, nitro) {
    const c = this.c, sr = this.sr, dt = 1 / sr, nf = c.fire.length, idle = c.idle, red = c.red, kR = 1 - Math.exp(-dt / .03), kL = 1 - Math.exp(-dt / .035), D0 = this.dl[0], D1 = this.dl[1];
    const tgt = Math.max(idle, red * Math.min(1.06, rpmT)), l0 = c.len[0] * .001 * sr | 0, l1 = c.len[1] * .001 * sr | 0;
    for (let i = 0; i < n; i++) {
      this.rpm += (tgt - this.rpm) * kR; if (this.cut > 0) this.cut -= dt;
      const lt = this.cut > 0 ? 0 : loadT, old = this.load; this.load += (lt - this.load) * kL; const load = this.load, x = this.rpm / red;
      if (loadT < .1 && old > .5 && this.load <= .5) { if (x > .4) this.heat = 1; if (c.turbo && this.spool > .4) this.flut = 1; }
      const cyc = this.rpm / 120, white = this.rnd() * 2 - 1; this.nz += (white - this.nz) * .35;
      this.ph += cyc * dt; if (this.ph >= 1) { this.ph -= 1; this.next = 0; }
      // el pulso se acorta al subir de vueltas, pero nunca por debajo de ~0.35 ms
      const td = Math.max(.0011, Math.min(.0062 * c.pulse, .30 * c.pulse / (cyc * nf))), ta = td * .22, kd = Math.exp(-dt / td), ka = Math.exp(-dt / ta);
      let knock = 0, tick = 0;
      while (this.next < nf && this.ph >= c.fire[this.next]) {
        const j = this.next++, b = c.bank[j]; let a = this.cyl[j] * (1 + (this.rnd() - .5) * c.rough * (x < .25 ? 2 : 1)) * (.46 + .54 * load) * (1 + .35 * nitro);
        if (x > 1.0 && (this.lim ^= 1)) a *= .1; // corte de encendido
        if (this.damage > 0 && this.rnd() < this.damage * .28) a *= .05; // fallos con el motor tocado
        if (load < .12 && x > .3) { a *= .55; this.heat = Math.max(this.heat, .12); if (c.pop && this.rnd() < c.pop / (cyc * nf) * (.4 + this.heat * 2.2) * Math.min(1, x)) this.pop[b] = .6 + this.rnd() * .9; }
        this.e1[b] += a; this.e2[b] += a; knock = (.5 + load) * (.6 + this.rnd() * .8); tick = .6 + this.rnd() * .6; this.ie = 1;
      }
      this.heat *= 1 - dt * 1.4; this.w = (this.w + 1) & 4095; let o0 = 0, o1 = 0;
      for (let b = 0; b < 2; b++) {
        this.e1[b] *= kd; this.e2[b] *= ka; const p = this.e1[b] - this.e2[b]; let ex = p * (1 + white * c.turb * (.3 + .4 * load));
        if (this.pop[b] > .002) { ex += this.pop[b] * (white * 1.5 + .5); this.pop[b] *= 1 - dt * 95; }
        const D = b ? D1 : D0, back = D[(this.w - (b ? l1 : l0)) & 4095]; this.lpR[b] += (back - this.lpR[b]) * .42; const y = ex - c.refl * this.lpR[b]; D[this.w] = y;
        const h = y - this.dx[b] + .9965 * this.dc[b]; this.dx[b] = y; this.dc[b] = h; if (b) o1 = h; else o0 = h;
      }
      // cruce entre colectores: conserva el ronroneo desigual de cada bancada
      let a = o0 * .78 + o1 * .34, b = o1 * .78 + o0 * .34; if (R && this.uno) a = b = o0 * .6; // un solo colector: centrado, con la misma potencia
      for (const f of this.res[0]) a = f.run(a); if (R) for (const f of this.res[1]) b = f.run(b);
      const g = c.drive * (.62 + .38 * load) * .42; a = this.lp[0].run(Math.tanh(a * g + .08) - .08); if (R) b = this.lp[1].run(Math.tanh(b * g + .08) - .08);
      this.ie *= 1 - dt * 260; const inn = this.nz * (.25 + this.ie) * load * (.35 + .65 * x); let m = (this.inF.run(inn) * 3.4 + this.inF2.run(inn) * 1.5) * c.intake[1] * 2.2;
      m += this.vF.run(tick * white * 6) * c.valve * (.3 + .7 * x);
      if (c.knock) { const e = knock * (1 + white * .4) * 9; m += (this.k1.run(e) * .7 + this.k2.run(e) * .5) * c.knock * (.55 + .45 * load); }
      if (c.blower) { this.pB += this.rpm / 60 * c.blower[0] * 4 * dt; if (this.pB > 1) this.pB -= 1; const t = this.pB * 6.2832; m += (Math.sin(t) + .45 * Math.sin(2 * t + 1) + .2 * Math.sin(3 * t)) * c.blower[1] * (.18 + .82 * load) * x ** 1.3; }
      if (c.turbo) {
        this.spool += ((load * Math.min(1, x * 1.5)) - this.spool) * dt * (load > this.spool ? 1.6 : 1.1); const s = this.spool; this.pT += (c.turbo[0] + (c.turbo[1] - c.turbo[0]) * s) * dt; if (this.pT > 1) this.pT -= 1;
        m += Math.sin(this.pT * 6.2832) * c.turbo[2] * s * s; if (this.flut > .01) { this.flut *= 1 - dt * 5; m += this.hF.run(white) * this.flut * (.55 + .45 * Math.sin(this.flut * 60)) * .5; }
      }
      if (nitro > .01) m += this.hF.run(white) * nitro * .22;
      const v = c.level * .5; L[i] = (a + m) * v; if (R) R[i] = (b + m) * v;
    }
  }
}

if (typeof registerProcessor !== 'undefined') registerProcessor('motor', class extends AudioWorkletProcessor {
  static get parameterDescriptors() { return ['rpm', 'load', 'nitro'].map((name) => ({ name, defaultValue: 0, minValue: 0, maxValue: 2, automationRate: 'k-rate' })); }
  constructor(o) {
    super(); const p = o.processorOptions; this.v = new EngineVoice(sampleRate, p.id, p.seed); this.on = true;
    this.port.onmessage = ({ data: d }) => { if (d.shift) this.v.shift(); if (d.damage !== undefined) this.v.damage = d.damage; if (d.on !== undefined) this.on = d.on; if (d.end) this.done = true; };
  }
  process(_, out, p) { if (this.done) return false; if (this.on) this.v.process(out[0][0], out[0][1], out[0][0].length, p.rpm[0], p.load[0], p.nitro[0]); return true; }
});
