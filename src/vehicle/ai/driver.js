// Piloto automatico: sigue la trazada, esquiva, adelanta, embiste y se recupera. Escribe en car.controls.
import * as track from '../../core/track.js';
import { clamp, lerp, rng } from '../../core/noise.js';
import { JOC } from '../../core/mapas/joc.js';
import { racingLine, speedProfile, beachRuns, beachLat, beachSpeed, rejoin } from './racingLine.js';
import { dreceraRuns, dreceraSpeed, dreceraPos } from './dreceres.js';

// Personalidad: skill (ritmo), aggr (embestir), nitro (alegria), beach (atajos), grudge (venganza), block (cerrar), wide (cuanto se sale)
const WHO = {
  tiburon: { skill: 1.0, aggr: 0.6, nitro: 0.6, beach: 0.15, grudge: 0.6, block: 0.5 },
  ola: { skill: 0.99, aggr: 0.25, nitro: 0.7, beach: 0.75, grudge: 0.3, block: 0.2 },
  rompeolas: { skill: 0.97, aggr: 0.95, nitro: 0.9, beach: 0.3, grudge: 0.9, block: 0.8 },
  medusa: { skill: 0.87, aggr: 0.2, nitro: 0.5, beach: 0.0, grudge: 0.4, block: 0.6 },
  heladero: { skill: 0.96, aggr: 0.75, nitro: 0.8, beach: 0.35, grudge: 0.7, block: 0.4 },
  sepulturero: { skill: 0.98, aggr: 0.8, nitro: 0.5, beach: 0.05, grudge: 1.0, block: 0.7 },
  sardina: { skill: 0.99, aggr: 0.4, nitro: 0.8, beach: 0.45, grudge: 0.5, block: 0.15 },
  tramontana: { skill: 1.0, aggr: 0.35, nitro: 0.7, beach: 0.3, grudge: 0.4, block: 0.3 },
  naufragio: { skill: 0.97, aggr: 0.7, nitro: 0.5, beach: 0.5, grudge: 0.6, block: 0.5 },
  cepo: { skill: 0.97, aggr: 0.9, nitro: 0.7, beach: 0.1, grudge: 0.8, block: 0.9 },
};
const half = track.LENGTH / 2;
const MONT = JOC.caida < Infinity, FAR = MONT ? 16 : 34, SIDE = MONT ? 20 : 5; // en la montana fuera de la calzada hay bosque o vacio: el rival extraviado vuelve antes
export const deltaS = (a, b) => { let d = track.wrapS(a - b); return d > half ? d - track.LENGTH : d; };
let runs = null, obstacles = null, forms = null;
export const resetRoutes = () => { runs = obstacles = forms = null; };
/** Forma del dia: en cada carrera un rival al azar sale inspirado y dos con resaca. */
const formOfDay = () => { if (!forms?.length) forms = [1.05, 1.01, 1, 0.98, 0.96].map((f) => [Math.random(), f]).sort((a, b) => a[0] - b[0]).map((e) => e[1]); return forms.pop(); };
/** Calcula las rutas por la arena durante la carga (unas decenas de ms) para no dar un tiron en carrera. */
export const prepareRoutes = (ctx) => { if (ctx.props && ctx.physics) runs ??= beachRuns(ctx); dreceraRuns(); };

/** Obstaculos fijos cercanos a la calzada, ordenados por s. */
function roadObstacles(ctx) {
  if (obstacles) return obstacles;
  const p = {}; obstacles = [];
  for (const o of ctx.props?.obstacles ?? []) { track.project(o.x, o.z, p); if (Math.abs(p.lat) < p.hw + 26 && p.dist < p.hw + 26) obstacles.push({ s: p.s, lat: p.lat, r: o.r ?? 0.5, ref: o }); }
  if (MONT) for (const r of ctx.props?.ramps ?? []) { track.project(r.x, r.z, p); obstacles.push({ s: p.s, lat: p.lat, r: r.width / 2 + 0.3, ref: r, far: 1.3, solo: !flysOut(r) && Math.abs(racingLine().latAt(p.s) - p.lat) < r.width / 2 - 1.2 }); } // solo: se salta si no hay nadie al lado; de dos en dos, uno acaba al otro lado del pretil
  return obstacles.sort((a, b) => a.s - b.s);
}
/** El vuelo recto desde la rampa se sale de la calzada: un rival la rodea (el jugador, que se apane). Tambien rodea las que la
 *  trazada pisaria de medio lado: con un eje encima y otro fuera el coche vuelca hacia el vacio. */
function flysOut(r) {
  const p = {}, dx = Math.sin(r.heading), dz = Math.cos(r.heading);
  for (let d = 20; d <= 95; d += 5) { track.project(r.x + dx * d, r.z + dz * d, p); if (Math.abs(p.lat) > p.hw - 1.2) return true; }
  return false;
}

const _f = {};
/** Donde el muro de nieve se abre (pistas, pasos) no hay quien recoja al que se va largo: se entra con algo de margen. */
const hueco = (s) => (track.LLOC?.obertures?.some((o) => { const d = track.wrapS(s - o.s + 60); return d > 10 && d < 68 + o.w / 2; }) ? 0.86 : 1);
/** Fraccion de la adherencia del asfalto que da la calzada en s: en los mapas con nieve cambia por tramos. Nulo = todo asfalto. */
const firme = (car) => (track.DEF.neu ? (s) => { const p = track.sample(s, 0, _f), S = track.SURFACES[track.surfaceAt(p.x, p.z)]; return hueco(s) * Math.min(1, (1 - (1 - S.grip) * (0.72 - 0.5 * Math.min(car.tune.offroad, S.tope ?? 1))) / 0.78); } : undefined);

export class Driver {
  constructor(ctx, car) {
    const w = WHO[car.id] ?? WHO.tiburon; this.ctx = ctx; this.car = car; this.who = w; this.rnd = rng(1000 + car.index * 77 + car.def.mass);
    this.difficulty = 0.6; this.aggression = w.aggr; this.enabled = true;
    this.mode = 'race'; this.modeT = 2 + this.rnd() * 3; this.target = null; this.off = 0; this.stuckT = 0; this.revT = 0; this.tries = 0; this.nitroOn = false; this.run = null; this.runS = null; this.lostT = 0; this.markT = 0; this.markP = 0; this.wob = this.rnd() * 9; this.tick = car.index % 3;
    const muRef = car.tune.mu * car.def.grip; this.profile = speedProfile(muRef * 0.82, car.def.topSpeed * 0.93, 6.2, firme(car));
    this.cut = null; this.cutPos = { i: 0, lat: 0 }; this.cutOff = 0; this.cutMark = 0; this.lastCut = null; this.cutV = new Map(); // atajo de montana en curso
    this.form = car.isPlayer ? 1 : formOfDay(); this.rubber = 1; this.slot = ((car.index * 37) % 5) * 22 - 34; // hueco preferido respecto al jugador, para que no vayan en piña
  }

  think(h) {
    const { car, ctx } = this, c = car.controls; if (++this.tick % 3) return; h *= 3;
    if (car.wrecked || car.frozen) { c.throttle = car.frozen && this.enabled ? 0.35 + 0.35 * Math.sin(ctx.time.t * 5 + this.wob) : 0; c.steer = 0; c.brake = 0; c.nitro = 0; c.handbrake = 0; this.markT = 0; this.markP = car.progress; return; }
    const line = racingLine(), tp = car.trackPos, s = tp.s, v = Math.max(0, car.speed), hw = tp.hw, list = ctx.vehicles.list, player = ctx.vehicles.player;
    this.wob += h;

    // --- goma elastica discreta respecto al jugador
    if (player && player !== car && !player.wrecked) { 
      // los que van muy por delante levantan el pie (no se ve) y los rezagados aprietan un poco: siempre hay pelea cerca
      // en facil esperan mucho y pronto; en salvaje casi nada
      const gap = car.progress - player.progress - this.slot, e = clamp((this.difficulty - 0.35) / 0.57, 0, 1), want = gap > 0 ? 1 - lerp(0.35, 0.08, e ** 0.6) * clamp(gap / lerp(120, 280, e), 0, 1) : 1 + lerp(0.05, 0.13, e) * clamp(-gap / 220, 0, 1); this.rubber += (want - this.rubber) * h * 0.8;
    } else this.rubber = 1;
    const skill = this.who.skill * this.form * lerp(0.54, 0.95, this.difficulty) * this.rubber;
    car.powerScale = lerp(0.82, 1.05, this.difficulty) * clamp(this.rubber, 0.85, 1.12);

    // --- decision de embestir
    this.modeT -= h; if (this.modeT <= 0) this.decide(list, player);
    if (this.mode === 'attack' && (!this.target || this.target.wrecked || this.target.ghost || this.target.removed || Math.abs(deltaS(this.target.trackPos.s, s)) > 70)) { this.mode = 'race'; this.modeT = 1.5; }

    // --- lateral deseado
    const L = 7 + v * 0.5, ahead = s + L; let goal = line.latAt(ahead), vMax = this.profile.at(s + v * 0.12) * skill, wantNitro = false, press = false;
    // con el poder de gravedad lunar todos agarran menos: levanta el pie y frena antes
    const moon = Math.min(1, Math.abs(this.ctx.physics.gravity.y) / 9.81); if (moon < 0.9) vMax = Math.min(vMax, this.profile.at(s + v * 0.7) * skill) * moon ** 0.27;
    let straight = this.profile.at(s + 30 + v) > v + 7;
    const cut = this.atajo(s, v, h, skill, list);
    if (cut) { vMax = cut.v; straight = cut.recta; } else if (Math.abs(tp.lat) > hw + 1.5 && !this.runS) vMax = Math.min(vMax, 30);

    // atajo por la playa
    const lane = this.beach(s, L * 0.6); if (lane != null) { goal = lane; vMax = Math.min(vMax, this.gapDist < 30 ? 19 : this.gapDist < 100 ? 19 + (this.gapDist - 30) * 0.32 : 44, this.runS ? beachSpeed(this.runS, deltaS(s, this.runS.s0)) : 44); }

    if (this.mode === 'attack') {
      const push = this.profile.at(s + v * 0.5) < 16 ? 1.08 : 1.3; // en las herraduras no se embiste mas deprisa de lo que da la curva
      const t = this.target, ds = deltaS(t.trackPos.s, s), reach = (car.def.length + t.def.length) / 2 + 0.6, tl = t.trackPos.lat;
      if (ds > reach) { // detras: a por el, apuntando a donde estara
        const eta = clamp(ds / Math.max(4, v - t.speed), 0, 1.2), side = t.velocity.x * -trackT(t).tz + t.velocity.z * trackT(t).tx;
        goal = lerp(goal, tl + side * eta * 0.7, clamp(1.4 - ds / 45, 0, 1)); vMax = Math.max(vMax * Math.min(push, lerp(1.06, 1.16, this.aggression)), Math.min(t.speed + 6, vMax * push)); car.powerScale *= 1.12; wantNitro = ds < 34 && (straight || ds < 12) && Math.abs(tl - tp.lat) < 2.5; press = ds < 18;
      } else if (ds > -reach) { 
        // al lado: se abre para coger carrerilla y suelta el volantazo
        const side = Math.sign(tp.lat - tl) || 1, gap = Math.abs(tp.lat - tl) - (car.def.width + t.def.width) / 2, room = side > 0 ? hw - tp.lat : hw + tp.lat;
        this.swipe = (this.swipe ?? 0) + h; if (this.swipe > 1.7) this.swipe = 0;
        const wind = this.swipe < 0.7 && gap < 1.9 && room > 1.6; if (!wind && this.swipe < 0.7) this.swipe = 0.7;
        goal = wind ? tl + side * 5 : tl - side * 4; this.slam = wind ? 0 : -side; vMax = Math.min(vMax * Math.min(push, 1.12), Math.max(8, t.speed + (ds - 0.8) * 1.8 + 0.5)); press = true; }
      else { goal = tl; vMax = Math.min(vMax, Math.max(10, t.speed * (ds < -14 ? 0.9 : 1.02))); } // delante: cierra la puerta
      if (lane == null) goal = clamp(goal, -hw + 0.9, hw - 0.9);
    }

    // --- esquivar coches y obstaculos: se elige el hueco mas comodo por delante
    let blockV = 99;
    if (!cut) for (const o of list) {
      if (o === car || (press && o === this.target) || o.ghost) continue;
      const ds = deltaS(o.trackPos.s, s); if (ds < -3.5 || ds > 55) continue;
      const ov = o.wrecked ? 0 : o.speed * (o.forward.x * trackT(car).tx + o.forward.z * trackT(car).tz > 0 ? 1 : -1), close = v - ov;
      if (ds > 9 + Math.max(0, close) * 1.7) continue;
      const need = (car.def.width + o.def.width) / 2 + 0.75, cur = ds < 6 ? tp.lat : goal;
      if (Math.abs(o.trackPos.lat - goal) < need || (ds < 6 && Math.abs(o.trackPos.lat - cur) < need)) {
        const r = o.trackPos.lat + need, l = o.trackPos.lat - need, okR = r < hw - 1, okL = l > -hw + 1;
        goal = okR && (!okL || Math.abs(r - tp.lat) < Math.abs(l - tp.lat)) ? r : okL ? l : goal;
        const gap = ds - (car.def.length + o.def.length) / 2;
        if (close > 1 && Math.abs(o.trackPos.lat - tp.lat) < need - 0.5 && gap < close * 0.9 + 1) blockV = Math.min(blockV, Math.max(ov + Math.max(0, gap) * 1.2, o.wrecked ? 6 : 0) + (this.aggression > 0.7 ? 5 : 0));
      }
    }
    if (!cut) for (const o of roadObstacles(ctx)) {
      if (o.ref.broken || o.ref.alive === false) continue;
      if (this.runS?.path && lane != null) break; // la ruta por la arena ya los esquiva
      const ds = deltaS(o.s, s); if (ds < -1 - (o.far ? o.ref.length : 0) || ds > 14 + v * (1.1 + (o.far ?? 0))) continue;
      if (o.solo) { if (ds > 8 + v * 0.9) this.dodge = moon < 0.9 || list.some((c) => c !== car && !c.wrecked && Math.abs(deltaS(c.trackPos.s, s)) < 14) ? o : null; if (this.dodge !== o) continue; } // se decide con tiempo de rodearla; con gravedad lunar, nunca
      const need = o.r + car.def.width / 2 + 0.5; if (Math.abs(o.lat - goal) >= need) continue;
      if (lane == null && Math.abs(o.lat) > hw + 1) { goal = clamp(goal, -Math.abs(o.lat) + need, Math.abs(o.lat) - need); continue; }
      const r = o.lat + need, l = o.lat - need; goal = Math.abs(r - goal) < Math.abs(l - goal) && (r < hw - 1 || lane != null) || l < -hw + 1 ? r : l;
    }
    if (lane == null) goal = clamp(goal, -hw + 1.15, hw - 1.15);

    // --- volante: persecucion de un punto adelantado
    const rate = this.runS ? 1 : (3 + v * 0.16) * h * (press ? 1.8 : 1); this.off += clamp(goal - line.latAt(ahead) - this.off, -rate, rate);
    const p = cut ?? track.sample(lane != null ? s + L * 0.6 : ahead, line.latAt(ahead) + this.off, this.p ??= {}), dx = p.x - car.pos.x, dz = p.z - car.pos.z, d = Math.hypot(dx, dz);
    const fw = car.forward, vel = car.velocity, bl = v > 8 ? 0.35 : 0, sp = Math.max(v, 1), hx = lerp(fw.x, vel.x / sp, bl), hz = lerp(fw.z, vel.z / sp, bl);
    const along = dx * hx + dz * hz, right = dx * -hz + dz * hx, ang = Math.atan2(right, along);
    // curvatura pedida -> fraccion de la guiñada maxima que da el coche a esta velocidad, corregida con la real
    const kappa = (2 * Math.sin(clamp(ang, -1.5, 1.5))) / Math.max(d, 4), want = Math.max(v, 3) * kappa, yMax = Math.max(car.yawMax ?? 1, 0.2);
    let steer = (want * 1.12 + (v > 6 ? clamp((want + car.angular.y) * 0.5, -0.25, 0.25) : 0)) / yMax;
    if (Math.abs(ang) > 1.5) steer = Math.sign(right) || 1;
    if (press && this.mode === 'attack' && Math.abs(deltaS(this.target.trackPos.s, s)) < 4) steer += (this.slam ?? 0) * (0.35 + 0.5 * this.aggression);

    // --- velocidad
    const pas = this.passos(s, v);
    vMax = Math.min(vMax, blockV, pas); if (Math.abs(ang) > 0.7) vMax = Math.min(vMax, 11);
    const err = vMax - v; let throttle = err > 0.6 ? 1 : err > -0.8 ? 0.45 : 0, brake = err < -2.2 && pas > 90 ? clamp(-err / 6, 0.25, 1) : pas < 90 && err < -0.7 ? clamp(-err / 2.5, 0.3, 1) : 0; // ante la raya del tren se frena fino
    if (Math.abs(car.slipAngle) > 0.3) throttle *= 0.55;
    if (straight && car.nitro > 0.4 && err > 6 && this.rnd() < h * 0.5 * this.who.nitro) this.nitroOn = true;
    if (car.nitro < 0.06 || !straight || (this.runS && this.gapDist < 70)) this.nitroOn = false;

    // --- atascos, vuelcos y extravios
    const off = tp.dist > hw + (this.runS ? 34 : FAR) || (Math.abs(tp.lat) < hw + SIDE && tp.y - car.pos.y > 2.5);
    this.lostT = cut ? (Math.abs(this.cutPos.lat) > this.cut.half + 3 && Math.abs(tp.lat) > hw + 1.5 ? this.lostT + h : 0) : off ? this.lostT + h : MONT && !this.runS && Math.abs(tp.lat) > hw + 2.5 ? this.lostT + h * 0.5 : 0; // por fuera del pretil no hay por donde volver: a los 4-5 s, grua
    if (car.progress > this.markP + 6 || !this.markP) { this.markP = car.progress; this.markT = 0; } else this.markT += h;
    if (cut && this.cutPos.i > this.cutMark + 2) { this.cutMark = this.cutPos.i; this.markT = 0; this.markP = 0; }
    if (this.revT > 0) {
      this.revT -= h; throttle = 0; brake = 1; steer = -steer; if (this.revT <= 0) this.stuckT = 0;
    } else {
      this.stuckT = Math.abs(car.speed) < 1.6 && throttle > 0.3 ? this.stuckT + h : Math.max(0, this.stuckT - h * 0.5);
      if (this.stuckT > 1.1) { this.revT = 1.15 + this.rnd() * 0.5; this.stuckT = 0; }
    }
    if (pas < 1.5) { this.markT = this.stuckT = this.revT = 0; this.nitroOn = false; }
    if (this.lostT > 2.2 || this.markT > 7.5) { car.recover(); this.lostT = this.stuckT = this.revT = this.markT = 0; this.markP = 0; this.off = 0; this.runS = this.cut = null; this.mode = 'race'; }

    this.quieto = pas < 1.5 && v < 2.5; if (this.quieto) { throttle = 0; brake = v > 1.2 ? 0.8 : car.speed > 0.35 ? 0.35 : 0; } // casi parado, el freno es la marcha atras: un toque, y la sujecion en parado hace el resto
    if (pas < 90) { wantNitro = false; this.nitroOn = false; } // ante el tren, sin nitro
    c.throttle = throttle; c.brake = brake; c.steer = clamp(steer, -1, 1); c.handbrake = Math.abs(ang) > 1.1 && v > 9 ? 1 : 0; c.nitro = this.nitroOn || (wantNitro && car.nitro > 0.15) ? 1 : 0;
  }

  /** Atajo de montana: { x, z, v, recta } a donde apuntar y a cuanto ir, o null por la calzada. Cada boca se sortea una vez, al llegar. */
  atajo(s, v, h, skill, list) {
    const { car } = this, q = this.cutPos;
    if (!this.cut && !this.runS && Math.abs(car.trackPos.lat) > car.trackPos.hw + 2) { // se ha ido largo por la boca de un atajo con 'recull': sigue por el en vez de pelearse con el pretil que queda en medio
      const r = dreceraRuns().find((e) => { if (!e.recull) return false; const d = deltaS(s, e.s0); return d > e.recull[0] && d < e.recull[1] && (dreceraPos(e, Math.round(d / e.dl), car.pos.x, car.pos.z, q), Math.abs(q.lat) < e.half + 2); });
      if (r) { this.perfil(r); this.cut = this.lastCut = r; this.cutMark = q.i; this.cutOff = q.lat; }
    }
    if (!this.cut) {
      const r = dreceraRuns().find((e) => { const d = deltaS(s, e.s0); return d >= 0 && d < 16; }); if (!r || r === this.lastCut) return null;
      this.lastCut = r; this.perfil(r);
      const ganas = (0.14 + 0.32 * this.who.beach) * clamp(1.1 + this.cutV.get(r).gana / 6, 0.35, 1.4); // el que pierde tiempo tambien se usa, pero poco
      if (this.mode !== 'race' || this.rnd() > (this.siempre ?? ganas)) return null;
      this.cut = r; q.i = this.cutMark = 0; dreceraPos(r, 4, car.pos.x, car.pos.z, q); this.cutOff = q.lat;
    }
    const r = this.cut; dreceraPos(r, q.i, car.pos.x, car.pos.z, q);
    if (q.i > r.n - 5 || Math.abs(q.lat) > r.half + 9) { this.cut = null; if (q.i > r.n - 5) this.off = car.trackPos.lat - racingLine().latAt(s); this.lastCut = null; return null; }
    if (this.mode === 'attack') { this.mode = 'race'; this.modeT = 1.5; }
    // otros coches en el camino: por el lado con mas sitio, y si no cabe, detras
    let goal = 0, tope = 99; const w = r.half - 1.4;
    for (const o of list) {
      if (o === car || o.ghost || o.pos.distanceToSquared(car.pos) > 1400) continue; const u = dreceraPos(r, q.i, o.pos.x, o.pos.z, this.cutO ??= {}), ds = (u.i - q.i) * r.dl; if (ds < 2 || ds > 32 || Math.abs(u.lat) > r.half + 2) continue;
      const need = (car.def.width + o.def.width) / 2 + 0.6, ov = o.wrecked ? 0 : o.speedAbs; if (v - ov < -2) continue;
      if (Math.abs(u.lat - goal) < need) goal = u.lat > 0 ? u.lat - need : u.lat + need;
      if (Math.abs(u.lat - q.lat) < need - 0.4 && ds < 7 + (v - ov) * 1.1) tope = Math.min(tope, Math.max(ov + (ds - 6) * 0.8, o.wrecked ? 5 : 0));
    }
    this.cutOff += clamp(clamp(goal, -w, w) - this.cutOff, -4 * h, 4 * h);
    const V = this.cutV.get(r), f = Math.min(r.n - 1, q.i + (6 + v * 0.42) / r.dl), i = f | 0, t = f - i, j = Math.min(r.n - 1, Math.round(q.i + (v * 0.14) / r.dl)), dx = r.x[i + 1] - r.x[i], dz = r.z[i + 1] - r.z[i], m = Math.hypot(dx, dz) || 1, P = this.cutP ??= {};
    P.x = lerp(r.x[i], r.x[i + 1], t) - (dz / m) * this.cutOff; P.z = lerp(r.z[i], r.z[i + 1], t) + (dx / m) * this.cutOff;
    P.v = Math.min(V[j] * skill, tope); P.recta = V[Math.min(r.n, j + 14)] > v + 7; return P;
  }

  /** Velocidades de este coche por un atajo, calculadas la primera vez. */
  perfil(r) { const { car } = this; if (this.cutV.has(r)) return; const V = dreceraSpeed(r, car.tune.mu * car.def.grip * 0.82, car.def.topSpeed * 0.93, car.tune.offroad, 6.2); V.gana = this.gana(r, V); this.cutV.set(r, V); }

  /** Segundos que este coche gana (o pierde, < 0) por el atajo frente a la calzada, segun los dos perfiles. */
  gana(r, V) {
    let a = 0, b = 0; for (let i = 0; i < r.n; i++) a += r.dl / Math.max(4, V[i]);
    const len = track.wrapS(r.s1 - r.s0); for (let d = 0; d < len; d += 4) b += 4 / Math.max(4, this.profile.at(r.s0 + d)); return b - a;
  }

  /** Pasos a nivel (ctx.props.passos: { s, half, sesgo, tIn, tOut }, segundos hasta que el tren ocupa y libera la calzada): velocidad que deja
   *  pasar antes, llegar cuando ya ha pasado o parar en la raya. 99 = via libre. */
  passos(s, v) {
    let cap = 99; const L = this.car.def.length / 2;
    for (const p of this.ctx.props?.passos ?? []) {
      const raya = deltaS(p.s, s) + (p.sesgo ?? 0) * clamp(this.car.trackPos.lat, -8, 8) - p.half - L - 2.6; if (raya < -1.2 || raya > 25 + (v * v) / 5) continue;
      const w = Math.max(v, 5), sale = (raya + 2.6 + 2 * p.half + 2 * L) / w + 0.6, llega = Math.max(0, raya) / w - 0.4; if (p.tIn > sale || p.tOut < llega) continue;
      if (p.tIn > 0.6 + sale * 0.8 && raya < (v * v) / 14) continue; // ya no para: que pase
      cap = Math.min(cap, Math.max(Math.sqrt(2 * 3.6 * Math.max(0, raya - 0.4)), raya / (p.tOut + 0.6)));
    }
    return cap;
  }

  decide(list, player) {
    const { car, rnd } = this, a = clamp(this.aggression, 0, 1);
    if (this.mode === 'attack') { this.mode = 'race'; this.target = null; this.modeT = lerp(6, 1.2, a) * (0.6 + rnd()); return; }
    this.modeT = 0.5 + rnd() * 0.7;
    const will = a ** 0.7, wild = this.difficulty > 0.8; let best = null, bs = 0.14, lead = null, pack = false;
    for (const o of list) { if (!o.wrecked && (!lead || (o.race?.progress ?? o.progress) > (lead.race?.progress ?? lead.progress))) lead = o; if (o !== car && o.ai?.mode === 'attack' && o.ai.target === player) pack = true; }
    for (const o of list) {
      if (o === car || o.wrecked || o.ghost) continue;
      const ds = Math.abs(deltaS(o.trackPos.s, car.trackPos.s)); if (ds > 60) continue;
      let sc = (1 - ds / 85) * will; if (o === player) sc = sc * (wild ? 1.45 : 1.2) + (wild && pack ? 0.3 : 0); else sc *= (wild ? 0.35 : 0.6) * (o === lead ? 1.7 : 1); // al lider le tienen ganas; en salvaje, a por el jugador y en manada
      if (car.lastHitBy === o && this.ctx.time.t - car.lastHitT < 12) sc += 0.45 * this.who.grudge;
      if (deltaS(o.trackPos.s, car.trackPos.s) < -4) sc *= this.who.block;
      if (sc > bs) { bs = sc; best = o; }
    }
    if (best && rnd() < bs * 1.1) { this.mode = 'attack'; this.target = best; this.modeT = 2.5 + rnd() * 4 * (0.5 + a); }
  }

  /** Lateral de la ruta por la arena L metros mas adelante, o null si toca ir por la calzada. */
  beach(s, L) {
    if (!this.runS) {
      if (!this.who.beach || this.mode !== 'race') return null;
      runs ??= beachRuns(this.ctx);
      const near = runs.filter((r) => { const d = deltaS(r.s0, s); return d > 84 && d < 92; }); if (!near.length || near[0].s0 === this.lastGap) return null;
      this.lastGap = near[0].s0; if (this.rnd() < this.who.beach * 0.4) this.runS = near[Math.floor(this.rnd() * near.length)];
      if (!this.runS) return null;
    }
    const r = this.runS, d = deltaS(s, r.s0);
    if (d > r.len + 22 || d < -110) { this.runS = null; return null; }
    const lat = this.car.trackPos.lat;
    if (d > 9 && d < r.len - 60 && lat < r.wall) { this.runS = null; return null; } // no ha entrado por el hueco: sigue por la calzada
    if (d > r.len + 5 && lat > r.wall - 0.5) { // se ha pasado la vuelta: apunta al hueco siguiente
const exits = [...new Set([...(runs?.map((q) => q.s1) ?? []), ...(runs?.reserva ?? [])])].filter((e) => deltaS(e, s) > 45).sort((a, b) => deltaS(a, s) - deltaS(b, s)).slice(0, 3);
      for (const e of exits) { const q = rejoin(r, s, lat, e, deltaS(e, s)); if (q) { this.runS = q; return beachLat(q, 9 + L); } }
    }
    this.gapDist = Math.min(Math.abs(d), Math.abs(d - r.len)); // cuanto falta para cruzar el murete
    return beachLat(r, d + L);
  }
}
const _tt = {};
const trackT = (car) => { const i = Math.floor(car.trackPos.s / track.DS) % track.N; _tt.tx = track.S.tx[i]; _tt.tz = track.S.tz[i]; return _tt; };
