// El coche de otro jugador: aqui se simula con sus mandos (choca, vuela y rueda de verdad) y se le lleva con suavidad a donde
// su dueño dice que esta, adelantado al instante de ahora. Tras un golpe manda un momento la fisica de aqui, hasta que llega
// lo que ha vivido su dueño; si no, chocar con el seria chocar con un coche sobre railes.
import { clamp, smoothstep } from '../core/noise.js';
import { Guia, AVANCE } from './guia.js';

const PERDUT = 1.2, SALT = 8, KP = 9, B = 0.2; // s sin noticias; m a partir de los que se recoloca; tiron hacia el sitio y parte por paso
const APOYO = 8; // m/s2
const HIST = 240; // pasos que se recuerdan para medir el error: dos segundos

export class Remot {
  constructor(ctx, car) {
    const { THREE } = ctx; this.ctx = ctx; this.car = car; this.s = null; this.guia = new Guia(THREE); this.tou = this.fre = 9; this.retard = 40; this.perdut = this.vist = false; this.sol = 0; this.desde = 0;
    this.dq = new THREE.Quaternion();
    this.hist = new Float64Array(HIST * 4); this.hi = 0; this.err = []; this.salts = 0; this.edats = []; this.encallat = 0; this.passes = 0; this.n = new THREE.Vector3();
    car.remot = car.manual = true;
  }
  /** Llega una foto. t: hora de la sala ahora. */
  rep(s, t) {
    const { car } = this, v = this.s; if (v && s.t <= v.t) return;
    const edat = t - s.t; this.retard += (edat - this.retard) * 0.1; this.edats.push(edat); this.mesura(s);
    const nou = this.guia.posa(s);
    this.s = s; this.perdut = false;
    if (s.destrossat && !car.wrecked) { car.lastHitBy = this.ctx.vehicles.list.find((c) => c.lloc === s.per) ?? null; car.lastHitT = this.ctx.time.t; car.hp = 0; car.dmg.wreck(); } // quien ha sido lo sabe su dueño
    else if (!s.destrossat && (car.wrecked || s.hp > car.hp + 0.02)) { car.repair(car.wrecked || s.hp > 0.99 ? 1 : (s.hp - car.hp) / (1 - car.hp)); car.wrecked = false; }
    if (!s.destrossat) { car.hp = Math.max(0.004, s.hp); car.damage.engine = s.motor; } car.nitro = s.nitro;
    if (car.ghost !== s.fantasma && !(this.sol > 0)) car.setGhost(s.fantasma);
    if (nou) this.salta(t);
    // los controles los cuenta cada aparato; si aqui se ha perdido alguno (pagina escondida, corte largo), valen los de su dueño. Un momento de diferencia es solo la red
    if (car.race && s.passat !== (car.race.passed & 255)) { this.desde ||= t; if (t - this.desde > 1000) { this.desde = 0; this.ctx.game.alDia(car, s.passat); } } else this.desde = 0;
  }
  /** Cuanto se apartaba lo que se veia aqui de lo que de verdad pasaba en aquel instante. */
  mesura(s) {
    const H = this.hist; let i = -1, bd = 12; for (let k = 0; k < HIST; k++) { const d = Math.abs(H[k * 4] - s.t); if (d < bd) { bd = d; i = k; } }
    if (i >= 0) { const h = (s.t - H[i * 4]) / 1000, e = Math.hypot(H[i * 4 + 1] + s.v.x * h - s.p.x, H[i * 4 + 2] + s.v.y * h - s.p.y, H[i * 4 + 3] + s.v.z * h - s.p.z); if (e < 60) this.err.push(e); }
  }
  salta(t) {
    const { car } = this, d = this.guia.desti(t), b = car.body, me = this.ctx.vehicles.player;
    b.setTranslation(d.p, true); b.setRotation(d.q, true); b.setLinvel(d.v, true); b.setAngvel(this.s.w, true); car.readState(); car.prevPos.copy(car.pos); car.prevRot.copy(car.rot); car.airTime = 0; this.salts++; this.hist.fill(0);
    // que recolocarlo no lo meta dentro de mi coche
    if (me && !this.s.fantasma && me.pos.distanceTo(car.pos) < (me.def.length + car.def.length) * 0.55) { car.setGhost(true); this.sol = 0.3; }
  }
  /** Contacto con mi coche en este paso. */
  toca() { this.tou = 0; }
  /** Contacto con el coche de otro que tampoco es el mio: lo que haya pasado lo cuentan sus dos dueños, y aqui no se espera a nadie. */
  frega() { this.fre = 0; }
  /** Antes de cada paso de fisica; t: hora de la sala al acabar el paso. */
  pas(h, t) {
    const { car, s } = this; if (!s || car.removed) return; this.tou += h; this.fre += h;
    const c = car.controls, edat = (t - s.t) / 1000; car.freeze(s.quiet);
    if (this.sol > 0 && (this.sol -= h) <= 0) { if (this.dins()) this.sol = 0.1; else car.setGhost(s.fantasma); }
    this.perdut = edat > PERDUT; if (this.perdut) { c.throttle = c.steer = c.nitro = c.brake = 0; c.handbrake = 1; return; }
    Object.assign(c, s.c); if (edat > AVANCE + 0.05) { c.throttle *= 0.5; c.nitro = 0; c.steer *= 0.6; return; } // corte breve: sigue rodando solo
    const d = this.guia.desti(t), p = car.pos, b = car.body, ex = d.p.x - p.x - d.v.x * h, ey = d.p.y - p.y - d.v.y * h, ez = d.p.z - p.z - d.v.z * h, /* el sitio que tocaba antes de este paso */ e = Math.hypot(ex, ey, ez);
    if (e > SALT) { this.salta(t); return; }
    // recien tocado: se espera a que llegue lo que ha vivido su dueño (lo que tarda la red y una foto) y se vuelve poco a poco
    const L = this.retard / 1000 + 0.07, k = Math.max(smoothstep(L, L + 0.25, this.tou), 0.06, clamp((e - 0.9) / 2.5, 0, 1)), f = B * k;
    const kp = Math.min(KP, 24 / (e + 0.01)), v = b.linvel(), terra = car.contacts > 1 && !s.aire && Math.abs(ey) < 0.5 ? 0.35 : 1;
    let dx = (d.v.x + ex * kp - v.x) * f, dz = (d.v.z + ez * kp - v.z) * f;
    if (this.tou < 0.1) {
      // tocando: contra mi coche solo se apoya con la fuerza de un coche. Sin tope seria una apisonadora que ademas tiembla; sin nada, dos
      // coches que van apoyados acabarian metidos uno en otro, porque ninguno notaria el empujon
      const n = this.cap(), into = dx * n.x + dz * n.z - APOYO * h; if (into > 0) { dx -= n.x * into; dz -= n.z * into; }
      // si su dueño y yo no nos ponemos de acuerdo (el ya me ha pasado y aqui sigue detras), pasa a traves
      if (e > 1.2 && (this.encallat += h) > 0.35) { this.encallat = 0; this.passes++; this.tou = 9; car.setGhost(true); this.sol = 0.25; }
    } else if (this.fre < 0.1 && e > 0.7) { if ((this.encallat += h) > 0.2) { this.encallat = 0; this.passes++; car.setGhost(true); this.sol = 0.25; } } // entre ellos ya se han pasado y aqui se estorban
    else this.encallat = Math.max(0, this.encallat - h);
    b.setLinvel({ x: v.x + dx, y: v.y + (d.v.y + ey * kp - v.y) * f * terra, z: v.z + dz }, true);
    const q = this.dq.copy(car.rot).invert().premultiply(d.q); if (q.w < 0) { q.x *= -1; q.y *= -1; q.z *= -1; q.w *= -1; }
    const sn = Math.hypot(q.x, q.y, q.z), an = 2 * Math.atan2(sn, q.w), g = sn > 1e-5 ? (an * Math.min(KP, 9 / (an + 0.01))) / sn : 0, w = b.angvel();
    b.setAngvel({ x: w.x + (s.w.x + q.x * g - w.x) * f, y: w.y + (s.w.y + q.y * g - w.y) * f, z: w.z + (s.w.z + q.z * g - w.z) * f }, true);
  }
  /** Aun no puede volver a ser solido: tiene cerca mi coche, o esta metido de verdad dentro del de otro. Dos que van de lado no se estorban. */
  dins() {
    const { car } = this, me = this.ctx.vehicles.player, a = car.def, dins = (o) => { // cajas giradas, vistas desde arriba
      const b = o.def, x = o.pos.x - car.pos.x, z = o.pos.z - car.pos.z, w = (c, d, n) => (d.length * Math.abs(c.forward.x * n.x + c.forward.z * n.z) + d.width * Math.abs(c.left.x * n.x + c.left.z * n.z)) / 2;
      return Math.abs(o.pos.y - car.pos.y) < 1.6 && [car.forward, car.left, o.forward, o.left].every((n) => Math.abs(x * n.x + z * n.z) < w(car, a, n) + w(o, b, n) - 0.08);
    };
    return this.ctx.vehicles.list.some((o) => o !== car && !o.removed && (o === me ? o.pos.distanceTo(car.pos) < (o.def.length + a.length) * 0.52 : dins(o)));
  }
  /** Hacia donde queda mi coche visto desde este, en el plano: al punto mas cercano de su caja. */
  cap() {
    const me = this.ctx.vehicles.player, p = this.car.pos, n = this.n; if (!me) return n.set(0, 0, 0);
    n.copy(p).sub(me.pos); const x = clamp(n.dot(me.left), -me.def.width / 2, me.def.width / 2), z = clamp(n.dot(me.forward), -me.def.length / 2, me.def.length / 2);
    n.copy(me.pos).addScaledVector(me.left, x).addScaledVector(me.forward, z).sub(p); n.y = 0; return n.lengthSq() > 1e-4 ? n.normalize() : n.set(0, 0, 0);
  }
  /** Tras el paso: apunta donde se ha visto. */
  apunta(t) { const i = this.hi * 4, p = this.car.pos; this.hist[i] = t; this.hist[i + 1] = p.x; this.hist[i + 2] = p.y; this.hist[i + 3] = p.z; this.hi = (this.hi + 1) % HIST; }
  resum() {
    const f = (l) => { const o = l.slice().sort((a, b) => a - b), n = o.length; return n ? [o[n >> 1], o[Math.min(n - 1, (n * 0.95) | 0)], o[n - 1]] : [0, 0, 0]; }, e = f(this.err), a = f(this.edats), r = { fotos: this.err.length, errM: e[0], err95: e[1], errMax: e[2], edat: a[0], edat95: a[1], salts: this.salts, passes: this.passes };
    this.err.length = this.edats.length = 0; this.salts = this.passes = 0; return r;
  }
}
