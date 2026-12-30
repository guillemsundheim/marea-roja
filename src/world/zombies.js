// Bañistas zombi: multitud animada en GPU, comportamiento, atropellos y ragdolls. Contrato: docs/CONTRATO.md.
import { MOVIL } from '../core/device.js';
import * as THREE from 'three';
import { rng, clamp } from '../core/noise.js';
import { GROUPS } from '../core/groups.js';
import * as T from '../core/track.js';
import { loadAssets, FULL } from './zombies/assets.js';
import { bakeClips, CLIPS, CLIP, NIEVE } from './zombies/anim.js';
import { Batches } from './zombies/crowd.js';
import { Ragdolls, VUP } from './zombies/ragdoll.js';
import { Gibs } from './zombies/gibs.js';
import { ABISMO, groundY, pushOut, suelo } from './zombies/ground.js';
import { layout, deSala, perGuardar, MURS } from './zombies/spawn.js';
import { rampas } from './zombies/rampa.js';
import { murs } from './zombies/murs.js';
import { CarBlood } from './zombies/carBlood.js';
const POINTS = { turista: 50, flotador: 75, socorrista: 100, pamela: 60, surfista: 90, heladero: 120, excursionista: 70, boletaire: 90, escalador: 130, esquiador: 80, monitor: 150, debutant: 60, taula: 100, trineu: 90, legionari: 80, centurio: 200, gladiador: 110, senador: 90, casteller: 90, auriga: 250 };
const RUNNERS = { turista: 0.04, flotador: 0.10, socorrista: 0.34, pamela: 0.03, surfista: 0.26, heladero: 0.08, excursionista: 0.16, boletaire: 0.04, escalador: 0.32, taula: 0.05, trineu: 0.08, legionari: 0.35, centurio: 0.5, gladiador: 0.4, senador: 0.03, casteller: 0.15, auriga: 0.2 };
const BODY = { turista: 0.44, flotador: 0.56, socorrista: 0.50, pamela: 0.46, surfista: 0.47, heladero: 0.53, excursionista: 0.54, boletaire: 0.55, escalador: 0.50, esquiador: 0.50, monitor: 0.50, debutant: 0.52, taula: 0.55, trineu: 0.62, legionari: 0.56, centurio: 0.5, gladiador: 0.55, senador: 0.56, casteller: 0.5, auriga: 0.6 }; // radio que ocupa cada uno (m)
/** Metros que ocupan hacia delante el carro y los caballos: ahi tambien les toca un coche. */
const DAVANT = { auriga: 2.6 };
/** Giro de tono fijo de la ropa: el monitor y la legion van siempre de rojo. */
const TINTE = { monitor: 0, legionari: 0, centurio: 0, senador: 0, casteller: 0, gladiador: 0.25 };
/** Accesorios que no llevan los de nieve cuando van a pie (los trozos 7 y 8 son esquis, tabla o trineo). */
const A_PIE = { esquiador: 384, monitor: 384, debutant: 384, taula: 128, trineu: 128, auriga: 384 };
const { sin, cos, hypot, abs, min, max, random, PI } = Math, TAU = PI * 2;
const IDLE = 0, WANDER = 1, ALERT = 2, CHASE = 3, ATTACK = 4, HIT = 5;
const rnd = (a, b) => a + random() * (b - a), UP = { x: 0, y: 1, z: 0 }, NADA = { x: 0, y: 0, z: 0 };
/** Cuanto frena el suelo a un cuerpo, por fotograma (0.13 si no esta aqui). */
const ROCE = { ice: 0.012, packed: 0.045, snow: 0.075 };

export async function createZombies(ctx) {
  const js = await loadAssets(), types = js.types, names = types.map((t) => t.name), LLARG = Math.max(0, ...names.map((n) => DAVANT[n] ?? 0));
  ctx.events.on('lang', () => js.relabel().catch((e) => console.warn('[zombies] ropa sin cambiar de lengua', e)));
  const tClips = bakeClips(types);
  const blood = new CarBlood(ctx), piso = ABISMO ? suelo : groundY, gibs = new Gibs(ctx, piso), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), iq = new THREE.Quaternion();
  const near = (x, z, d) => { const c = ctx.camera.position; return (x - c.x) ** 2 + (z - c.z) ** 2 < d * d; };

  // las calcas de fx son un pozo comun de 128: aqui solo rafagas de 8 y 4 por segundo (fx ya mancha en cada muerte)
  let stains = 8, stainT = 0;
  const stain = () => { const t = ctx.time.t; stains = min(8, stains + Math.max(0, t - stainT) * 4); stainT = t; if (stains < 1) return false; stains--; return true; };

  /** Nube de nieve que levanta un cuerpo, un esqui o una caida. */
  function nieve(x, y, z, v) { if (!near(x, z, 90) || T.surfaceAt(x, z) === 'asphalt') return; tmp2.set(x, y + 0.15, z); ctx.fx?.emit?.('dust', tmp2, { velocity: NADA, count: 2 + min(8, v * 0.6 | 0), size: 0.8 + min(1.8, v * 0.1), color: [0.90, 0.93, 0.97] }); }
  const rags = new Ragdolls(ctx, piso, {
    wallGroups: GROUPS.debris,
    splat: (p, n, s) => { if (near(p.x, p.z, 70) && stain()) ctx.fx?.decal?.('blood', p, n, s); },
    land: (r, v) => { if (r.sec) { r.sec = false; for (let k = 0; k < 4; k++) gibs.add(r.root.x, r.root.y, r.root.z, rnd(-3, 3), rnd(1.5, 4), rnd(-3, 3), random() < 0.2, rnd(0.06, 0.14)); ctx.fx?.emit?.('blood', r.root, { velocity: NADA, count: 6 }); } if (!near(r.root.x, r.root.z, 90) || v < 2.5 || !stain()) return; tmp.set(r.root.x, piso(r.root.x, r.root.z, r.root.y) + 0.05, r.root.z); ctx.fx?.decal?.('blood', tmp, UP, 1.3 + min(1.8, v * 0.13)); },
    ...(T.DEF.neu ? { roce: (x, z) => ROCE[T.surfaceAt(x, z)] ?? 0.13, nieve } : null),
    smear: (x, z) => { if (!near(x, z, 60) || random() * rags.active > 3 || !stain()) return; tmp.set(x, groundY(x, z) + 0.04, z); ctx.fx?.decal?.('blood', tmp, UP, rnd(0.6, 1.1)); },
  });
  const U = { tClips: { value: tClips }, tRag: { value: rags.tex }, uEye: { value: 5.5 } };
  const batches = new Batches(ctx, types, U); ctx.render?.registerObject?.(batches.group); for (const s of gibs.sets) ctx.render?.registerObject?.(s.m);

  // ---------------------------------------------------------------- horda
  // la propia y, en una sala, la que comparten todos (net/horda.js): cada una se monta una vez y se cambia de una a otra al empezar carrera
  const spots = layout(ctx, names), propia = munta(spots), salas = {}; let { list, pistas, N, next, SEP } = propia, comu = null; if (pistas.some((P) => P.s)) rampas(ctx, pistas);
  function munta(spots) {
    const pistas = [...new Set(spots.map((p) => p.pista).filter(Boolean))], Rk = rng(991); for (const P of pistas) P.pols = nieve;
    /** Ficha publica y estado interno de cada zombi. */
    const list = spots.map((p, i) => {
      const kind = names[p.kind % names.length], z = { x: p.x, z: p.z, y: 0, alive: true, kind, type: p.kind % names.length, rad: BODY[kind] ?? 0.46, id: i, home: p.group, x0: p.x, z0: p.z, cross: p.cross ?? null, fila: p.fila ?? null, pista: p.pista ?? null, fuera: false, px: p.x, pz: p.z, scale: 0.93 + Rk() * 0.15, tint: null, runner: Rk() < RUNNERS[kind], walk: Rk() < 0.55 ? CLIP.arrastre : CLIP.brazos, pas: CLIP[p.pas] ?? -1, r1: Rk(), mask: p.pista || p.posa ? FULL : FULL & ~(A_PIE[kind] ?? 0), posa: CLIP[p.posa] ?? -1, h0: p.h ?? null, fred: !!p.fred, torre: p.torre ?? 0, niv: p.niv ?? 0, alt: p.alt ?? 0, duel: p.duel ?? -1, guaita: p.guaita ?? 0, salt: p.salt ?? null }; z.posa0 = z.posa; z.pista0 = z.pista; z.runner0 = z.runner; if (z.torre) z.scale = 1; if (z.pas >= 0) z.walk = z.pas; // en el castell, los pies han de caer en los hombros
      if (z.pista) { z.estil = NIEVE[kind] ?? 0; z.pista.apunta(z, p.lloc); }
      return resetOne(z);
    });
    // tintes: entre varios sorteos gana el que mas se aleja de los del mismo tipo que esten a la vista (nada de gemelos en el mismo corro)
    const turn = (a, b) => { const d = abs(a - b) % TAU; return min(d, TAU - d); };
    for (const z of list) {
      const twins = list.filter((o) => o.tint && o.type === z.type && hypot(o.x - z.x, o.z - z.z) < 9); let best = -1;
      for (let k = 0; k < (twins.length ? 14 : 1); k++) {
        const t = [Rk(), (Rk() - 0.5) * (twins.length || Rk() < 0.45 ? TAU : 0.5), Rk()]; let m = 9; for (const o of twins) m = min(m, turn(t[1], o.tint[1]) + abs(t[0] - o.tint[0]) * 0.8 + abs(t[2] - o.tint[2]) * 0.2);
        if (m > best) { best = m; z.tint = t; }
      }
      if (z.pista) z.tint[1] = ((z.pq.i * 0.618 + z.r1 * 0.12) % 1) * TAU; // en la pista, todos los colores: es lo que se ve de lejos sobre la nieve
      if (TINTE[z.kind] !== undefined) z.tint[1] = TINTE[z.kind]; if (z.fred) z.tint[0] *= 0.32; // en banador en la nieve: morado de frio
    }
    return { list, pistas, N: list.length, next: new Int32Array(list.length), SEP: 2 * max(...list.map((z) => z.rad)) };
  }
  function resetOne(z) {
    Object.assign(z, { x: z.x0, z: z.z0, alive: true, state: IDLE, h: z.r1 * TAU, speed: 0, want: 0, turn: 1.6, tx: z.x0, tz: z.z0, timer: z.r1 * 6, tick: z.id % 20, dtAcc: 0, blood: z.r1 < 0.25 ? 0.14 + z.r1 * 0.5 : 0.04, clip: CLIP.reposo, ph: (z.r1 * 7) % 1, clip0: CLIP.reposo, ph0: 0, blend: 0, hits: 0, cool: 0, side: z.id % 2, vis: false, d2: 1e9, sx: 0, sz: 0, emp: null, aliena: false, dorm: false, rep: null, env: null, sent: 0, fins: 0, posa: z.posa0, pista: z.pista0, runner: z.runner0, cau: false, vol: null }); z.y = groundY(z.x, z.z) + z.alt; if (z.duel >= 0) z.ph = z.ph0 = z.duel; if (z.h0 !== null) z.h = z.h0; if (z.posa >= 0) z.clip = z.clip0 = z.posa; if (z.pista) { z.pista.coloca(z); viste(z, 0); z.px = z.x; z.pz = z.z; } return z;
  }
  /** Pone la animacion que pide la pista: las de fase propia (el giro va con la huella) no corren solas. */
  function viste(z, dt) {
    const q = z.pq; if (types[z.type].rows[q.clip] < 0) q.clip = CLIP.reposo; if (z.clip !== q.clip) { z.clip0 = z.clip; z.ph0 = z.ph; z.clip = q.clip; z.ph = CLIPS[q.clip].once ? 0 : z.r1; z.blend = 1; } if (q.ph >= 0) { z.ph = q.ph; return; }
    const c = CLIPS[z.clip]; z.ph += c.dist ? (z.speed * dt) / (c.dist * z.scale) : (dt / c.dur) * (0.85 + z.r1 * 0.3); if (z.ph >= 1) z.ph = c.once ? 0.999 : z.ph % 1;
  }
  const setClip = (z, c, restart) => { if (z.clip === c && !restart) return; z.clip0 = z.clip; z.ph0 = z.ph; z.clip = c; z.ph = CLIPS[c].once ? 0 : random(); z.blend = 1; };
  /** Hay alguien mirando ese sitio: 0 no, 1 de lejos, 2 de cerca. Asi se sabe si un esquiador puede desaparecer o salir de la nada. */
  const veu = (x, y, z) => { sph.center.set(x, y + 1, z); sph.radius = 3; return !near(x, z, 125) || !fr.intersectsSphere(sph) ? 0 : near(x, z, 55) ? 2 : 1; };
  /** En una sala cuenta tambien lo que ven los demas. */
  const veuen = (x, y, z) => max(veu(x, y, z), comu?.aprop(x, z) ? 1 : 0);
  let alive = N, killed = 0; const stats = { ms: 0, ai: 0, draw: 0, visible: 0, active: 0 };

  // rejilla de vecinos (celdas de 3 m en tabla dispersa)
  const CELL = 3, HS = 1024, head = new Int32Array(HS), cellOf = (a, b) => ((a * 73856093) ^ (b * 19349663)) & (HS - 1);
  function hash() { head.fill(-1); for (let i = 0; i < N; i++) { const z = list[i]; if (!z.alive || z.fuera) continue; const c = cellOf(z.ca = Math.floor(z.x / CELL), z.cb = Math.floor(z.z / CELL)); next[i] = head[c]; head[c] = i; } }

  // obstaculos de props, agrupados en celdas de 8 m
  let obst = null, obstN = -1; const obstKey = (a, b) => a * 4096 + b;
  function readObstacles() {
    const o = ctx.props?.obstacles; if (!o || o.length === obstN) return; obstN = o.length; obst = new Map(); const rampas = (ctx.props.ramps ?? []).filter((r) => r.length).map((r) => ({ x: r.x + sin(r.heading) * r.length / 2, z: r.z + cos(r.heading) * r.length / 2, hx: r.width / 2, hz: r.length / 2, ry: r.heading, r: hypot(r.width, r.length) / 2 }));
    for (const q of [...o, ...rampas]) { const r = (q.r ?? 0.5) + 0.35; for (let a = Math.floor((q.x - r) / 8); a <= Math.floor((q.x + r) / 8); a++) for (let b = Math.floor((q.z - r) / 8); b <= Math.floor((q.z + r) / 8); b++) { const k = obstKey(a, b); let l = obst.get(k); if (!l) obst.set(k, (l = [])); l.push(q); } }
  }
  const obstAt = (x, z) => obst?.get(obstKey(Math.floor(x / 8), Math.floor(z / 8)));

  // ---------------------------------------------------------------- comportamiento
  const cars = []; // coches utilizables este frame
  const jugador = { s: 0, v: 0 }, _jug = {}; // por donde va y cuanto avanza: los de las pistas se citan con el en el cruce
  let frozen = false, pace = 1; // pace: reloj de los vivos (congelados, al 4 %)
  function think(z, dt) {
    let car = null, cd = 1e9; for (const v of cars) { const d = hypot(v.position.x - z.x, v.position.z - z.z); if (d < cd) { cd = d; car = v; } }
    z.timer -= dt; z.cool -= dt; const cs = car ? abs(car.speed) : 0;
    if (z.state === HIT) { if (z.timer > 0) return; z.state = ALERT; z.timer = 0.4; }
    if (z.posa >= 0 && z.guaita && car && abs(car.position.y - z.y) < 14 && (cd < z.guaita * (0.7 + 0.6 * z.r1) || (cs > 8 && cd < cs * (1.1 + 0.8 * z.r1) && ve(z, car)))) desperta(z);
    if (z.vol) return; if (z.posa >= 0) { z.want = 0; z.state = IDLE; setClip(z, z.posa); return; } // los que no se mueven ni aunque les venga un camion encima
    const sense = z.runner ? 48 : 26;
    if (car && cd < sense && abs(car.position.y - z.y) < 3.5) {
      const dx = car.position.x - z.x, dz = car.position.z - z.z, reach = car.def.width / 2 + 1.0; z.tx = car.position.x + car.velocity.x * 0.35; z.tz = car.position.z + car.velocity.z * 0.35;
      // distancia a la chapa, no al centro
      iq.copy(car.quaternion).invert(); tmp.set(z.x - car.position.x, 0, z.z - car.position.z).applyQuaternion(iq); const gx = max(0, abs(tmp.x) - car.def.width / 2), gz = max(0, abs(tmp.z) - car.def.length / 2), gap = hypot(gx, gz);
      if (gap < 0.95 && cs < 7) { if (z.state !== ATTACK) { z.state = ATTACK; setClip(z, CLIP.ataque); } z.want = 0; z.turn = 7; z.tx = z.x + dx; z.tz = z.z + dz; if (z.cool <= 0 && cs < 5) { z.cool = 1.05; car.applyDamage?.(0.004, tmp2.set(z.x + dx * 0.4, z.y + 0.9, z.z + dz * 0.4), tmp.set(dx, 0, dz).normalize(), null); } return; }
      if (z.state === ATTACK && gap < 1.5 && cs < 7) return;
      if (z.runner || (cs < 13 && cd < 17)) { z.state = CHASE; z.want = z.runner ? 4.1 : 1.35; z.turn = z.runner ? 5 : 3; setClip(z, z.runner ? CLIP.carrera : CLIP.brazos); slot(z, car, tmp.x, tmp.z); if (blocked(z)) { z.want = 0; setClip(z, CLIP.aullido); } return; }
      if (z.state !== ALERT) { z.state = ALERT; z.want = 0; z.turn = 3.4; z.timer = rnd(1.2, 3); setClip(z, random() < 0.4 ? CLIP.aullido : CLIP.reposo); }
      else if (z.timer <= 0) { z.timer = rnd(1.5, 3.5); if (z.want === 0) { z.want = 0.8; setClip(z, CLIP.brazos); } else { z.want = 0; setClip(z, random() < 0.35 ? CLIP.aullido : CLIP.reposo); } }
      if (z.want && blocked(z)) { z.want = 0; setClip(z, CLIP.reposo); } return;
    }
    if (z.state > WANDER) { z.state = IDLE; z.want = 0; z.timer = rnd(0.5, 3); setClip(z, CLIP.reposo); z.turn = 1.6; }
    if (z.fila) return marcha(z);
    if (z.state === IDLE) {
      if (z.timer > 0) return; z.state = WANDER; z.timer = 24;
      if (z.cross) { z.side ^= 1; const k = z.side * 2; const w = z.cross[4] ?? 1.5; z.tx = z.cross[k] + rnd(-w, w); z.tz = z.cross[k + 1] + rnd(-w, w); }
      else for (let t = 0; t < 4; t++) { const a = random() * TAU, r = z.home.r * Math.sqrt(random()); z.tx = z.home.x + cos(a) * r; z.tz = z.home.z + sin(a) * r; if (ABISMO ? abs(groundY(z.tx, z.tz) - z.y) < 1.5 : groundY(z.tx, z.tz) > 0.15) break; }
      z.want = z.walk === CLIP.arrastre ? rnd(0.5, 0.72) : rnd(0.55, 0.8); setClip(z, z.walk); return;
    }
    if (hypot(z.tx - z.x, z.tz - z.z) < 0.6 || z.timer <= 0 || blocked(z)) { z.state = IDLE; z.want = 0; z.timer = z.cross ? rnd(0.5, 5) : rnd(2, 11); setClip(z, random() < 0.10 ? CLIP.aullido : CLIP.reposo); }
  }
  /** El coche viene hacia el. */
  const ve = (z, car) => (z.x - car.position.x) * car.velocity.x + (z.z - car.position.z) * car.velocity.z > 0.94 * hypot(z.x - car.position.x, z.z - car.position.z) * hypot(car.velocity.x, car.velocity.z);
  /** Deja lo que hacia y va a por el coche. Quien esta en lo alto de una muralla o de la grada (salt: donde cae) se tira. */
  function desperta(z) {
    z.posa = -1; z.runner = true; z.state = IDLE; z.timer = 0; if (!z.salt) return; const [x, q] = z.salt, y0 = z.y, y1 = groundY(x, q), vy = 3.4, t = (vy + Math.sqrt(max(0, vy * vy + 19.62 * (y0 - y1)))) / 9.81;
    z.vol = { e: 0, t, vy, x0: z.x, y0, z0: z.z, x1: x, y1, z1: q }; z.h = Math.atan2(x - z.x, q - z.z); z.sx = z.sz = 0; setClip(z, CLIP.vuelo, true);
  }
  function vola(z, dt) {
    const v = z.vol, k = min(1, (v.e += dt) / v.t); z.x = v.x0 + (v.x1 - v.x0) * k; z.z = v.z0 + (v.z1 - v.z0) * k; z.y = v.y0 + v.vy * v.e - 4.905 * v.e * v.e; z.speed = hypot(v.x1 - v.x0, v.z1 - v.z0) / v.t; if (k < 1) return;
    z.y = v.y1; z.vol = null; z.speed = 0; z.state = HIT; z.timer = 0.35 + z.r1 * 0.4; setClip(z, CLIP.golpe, true);
  }
  /** Reparte a los que persiguen: cada uno va a su punto del contorno del coche, cerca de su lado (lx, lz = zombi en ejes del coche). */
  function slot(z, car, lx, lz) {
    const hw = car.def.width / 2 + 0.55, hl = car.def.length / 2 + 0.55, a = Math.atan2(lx / hw, lz / hl) + (z.r1 - 0.5) * 1.7, k = 1 / max(abs(sin(a)), abs(cos(a)));
    tmp2.set(sin(a) * k * hw, 0, cos(a) * k * hl).applyQuaternion(car.quaternion); z.tx += tmp2.x; z.tz += tmp2.z;
  }
  /** Excursion en fila india: un guia que nadie ve va y viene por el arcen, con un descanso en cada punta, y cada uno guarda su puesto detras. Con lat2 cruzan la calzada en diagonal. */
  function marcha(z) {
    const { s, lat, lat2 = lat, l, i, n = 1 } = z.fila, T0 = l / 0.62, u = ((comu ? comu.temps : ctx.time.t) + z.fila.t0) % (2 * T0 + 12), k = u < T0 ? u / T0 : u < T0 + 6 ? 1 : u < 2 * T0 + 6 ? 1 - (u - T0 - 6) / T0 : 0, d0 = k * l + i * 1.75, q = T.sample(T.wrapS(s + d0), lat + (lat2 - lat) * d0 / (l + (n - 1) * 1.75), _pr); z.tx = q.x; z.tz = q.z; const d = hypot(z.tx - z.x, z.tz - z.z);
    if (d < (z.want ? 0.35 : 0.9) || blocked(z)) { if (z.state !== IDLE || z.want) { z.state = IDLE; z.want = 0; setClip(z, CLIP.reposo); } return; }
    z.state = WANDER; z.want = min(1.25, 0.5 + d * 0.22); z.turn = 2.2; setClip(z, z.walk);
  }
  /** Agua profunda, escalon insalvable o quitamiedos justo delante. */
  function blocked(z) { const a = Math.atan2(z.tx - z.x, z.tz - z.z), x = z.x + sin(a) * 0.9, q = z.z + cos(a) * 0.9, y = groundY(x, q); return y < -0.45 || abs(y - z.y) > 0.75 || (ABISMO && cruza(z, x, q)) || (mur !== null && mur(z.x, z.z, x, q)); }
  // al borde del vacio (Montserrat). valla: quitamiedos en cada metro de pista, 1 izquierda, 2 derecha
  const _pr = {}, valla = new Uint8Array(Math.ceil(T.LENGTH) + 1); if (ABISMO) for (const r of ctx.terrain?.rails ?? []) for (let s = Math.floor(r.a); s <= r.b; s++) valla[s] |= r.side < 0 ? 1 : 2;
  const dentro = (x, z) => { const q = T.project(x, z, _pr); return q.dist > 14 || !(valla[Math.floor(q.s)] & (q.lat < 0 ? 1 : 2)) ? 0 : abs(q.lat) < q.hw + 1.3 ? 1 : 2; };
  const cruza = (z, x, q) => dentro(x, q) === 2 && dentro(z.x, z.z) === 1; // hacia fuera; quien se ha quedado al otro lado puede volver
  const mur = MURS && ctx.physics ? murs(ctx) : null; // paredes que no salen en el mapa de alturas
  /** Nadie anda sobre el vacio: por su pie se para en el borde; si lo han empujado, cae. true: puede ir a (x, q). */
  function pisa(z, x, q) {
    const dy = groundY(x, q) - z.y; if (abs(dy) < 0.45 + 1.1 * hypot(x - z.x, q - z.z)) return true;
    if (dy < -1.1 && (z.sx || z.sz)) { despena(z); return false; } z.sx = z.sz = z.speed = z.want = 0; if (z.state === WANDER) z.timer = 0; return false;
  }
  /** Se va por el borde: la baja es de quien lo empujo. */
  function despena(z, car = z.emp) {
    const l = hypot(z.sx, z.sz) || 1, sp = max(2.4, l), ux = (z.sx / l) * sp, uz = (z.sz / l) * sp;
    kill(z, car, { x: ux, y: 0, z: uz }, 0, (px, py, pz, o) => { const f = 0.7 + 0.35 * py; o.set(ux * f + rnd(-0.3, 0.3), 0.9 + random() * 0.6, uz * f + rnd(-0.3, 0.3)); });
  }

  /** Lo lleva el aparato de otro jugador (net/horda.js): va a donde estaba en su ultima noticia, adelantado a ahora. */
  function segueix(z, dt) {
    const r = z.rep; if (!r) return; r.e += dt; if (!z.vol && z.posa >= 0 && z.guaita && r.clip !== z.posa && r.clip !== CLIP.golpe) desperta(z); if (z.vol) return vola(z, dt); const e = min(r.e, 1.2), dx = r.x + sin(r.h) * r.v * e - z.x, dz = r.z + cos(r.h) * r.v * e - z.z, salta = dx * dx + dz * dz > 36, k = salta ? 1 : 1 - Math.exp(-8 * dt); let d = r.h - z.h; d -= TAU * Math.round(d / TAU);
    z.x += dx * k; z.z += dz * k; z.h += d * k; z.speed = r.v; const y = groundY(z.x, z.z) + (z.posa >= 0 ? z.alt : 0); z.y += (y - z.y) * (salta ? 1 : min(1, 14 * dt)); if (z.clip === r.clip) return;
    if (r.clip === CLIP.golpe) ctx.events.emit('zombie:hit', { car: null, position: { x: z.x, y: z.y, z: z.z }, velocity: NADA, kind: z.kind }); setClip(z, r.clip);
  }
  /** Vuelve a llevarlo este aparato: sigue andando, o descansa un poco mas. */
  function repren(z) {
    z.aliena = z.dorm = false; z.rep = z.env = null; z.sx = z.sz = 0; if (z.vol) return; if (z.posa >= 0 && z.guaita && z.clip !== z.posa) { z.posa = -1; z.runner = true; } const anda = z.speed > 0.1; if (z.fila) { z.state = WANDER; z.want = z.speed; return; }
    z.state = IDLE; z.want = 0; z.timer = anda ? 0 : 0.5 + random() * 3; if (!anda) setClip(z, z.posa >= 0 ? z.posa : CLIP.reposo);
  }
  const anima = (z, dt) => { const c = CLIPS[z.clip]; z.ph += c.dist ? (max(0.25, z.speed) * dt) / (c.dist * z.scale) : (dt / c.dur) * (0.85 + z.r1 * 0.3); if (z.ph >= 1) z.ph = c.once ? 0.999 : z.ph % 1; if (z.blend > 0) z.blend = max(0, z.blend - dt * 4); };

  function move(z, dt, i) {
    if (z.state !== IDLE && z.state !== HIT) { const a = Math.atan2(z.tx - z.x, z.tz - z.z); let d = a - z.h; d -= TAU * Math.round(d / TAU); const m = z.turn * dt; z.h += clamp(d, -m, m); if (abs(d) > 1.3) z.speed *= 1 - min(1, 3 * dt); }
    z.speed += (z.want - z.speed) * min(1, 4 * dt); let nx = z.x + sin(z.h) * z.speed * dt, nz = z.z + cos(z.h) * z.speed * dt;
    if (z.sx || z.sz) { nx += z.sx * dt; nz += z.sz * dt; const k = max(0, 1 - 5 * dt); z.sx *= k; z.sz *= k; if (abs(z.sx) + abs(z.sz) < 0.05) z.sx = z.sz = 0; }
    if (ABISMO && (nx !== z.x || nz !== z.z) && (mur !== null && mur(z.x, z.z, nx, nz) || !pisa(z, nx, nz))) { nx = z.x; nz = z.z; if (!z.alive) return; }
    z.x = nx; z.z = nz; if (i >= 0) spread(z, i, dt);
    z.y += (groundY(z.x, z.z) - z.y) * min(1, 14 * dt);
  }
  /** Separa al zombi i de sus vecinos (cada uno pone su mitad) y lo saca de los obstaculos. */
  function spread(z, i, dt) {
    const k = min(0.5, 11 * dt), hx = sin(z.h), hz = cos(z.h), ax = Math.floor((z.x - SEP) / CELL), bx = Math.floor((z.x + SEP) / CELL), az = Math.floor((z.z - SEP) / CELL), bz = Math.floor((z.z + SEP) / CELL); let nx = z.x, nz = z.z, slow = 0;
    for (let a = ax; a <= bx; a++) for (let b = az; b <= bz; b++) for (let j = head[cellOf(a, b)]; j >= 0; j = next[j]) {
      if (j === i) continue; const o = list[j], r = z.rad + o.rad; let dx = nx - o.x, dz = nz - o.z, d2 = dx * dx + dz * dz; if (d2 >= r * r || !o.alive) continue;
      if (d2 < 1e-4) { dx = sin(i * 2.4) * 0.01; dz = cos(i * 2.4) * 0.01; d2 = 1e-4; } const d = Math.sqrt(d2), q = ((r - d) / d) * k; nx += dx * q; nz += dz * q;
      const f = -(dx * hx + dz * hz) / d; if (f > 0.3 && z.speed > 0.3) { slow = max(slow, f); const s = (dx * hz - dz * hx >= 0 ? 1 : -1) * z.speed * dt * 0.6 * f; nx += hz * s; nz -= hx * s; } // si le cierra el paso, lo rodea
    }
    if (slow) z.speed *= 1 - min(0.6, 4 * dt * slow);
    const l = obstAt(nx, nz); if (l) for (const o of l) { const q = pushOut(o, nx, nz, 0.32); if (q) { const d = hypot(q.x, q.z) || 1; nx += q.x - (q.z / d) * z.speed * dt * 0.7; nz += q.z + (q.x / d) * z.speed * dt * 0.7; } }
    if (ABISMO && (nx !== z.x || nz !== z.z) && abs(groundY(nx, nz) - groundY(z.x, z.z)) > 0.45 + 1.1 * hypot(nx - z.x, nz - z.z)) return; if (mur !== null && mur(z.x, z.z, nx, nz)) return; // ni a empujones de los suyos
    z.x = nx; z.z = nz;
  }

  // ---------------------------------------------------------------- atropellos
  const prev = new WeakMap(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(); let salt = 0, xocs = 0; // xocs: de un castell o una cohorte, los atropellados en este fotograma
  function carHits(v, dt) {
    let q = prev.get(v); if (!q) prev.set(v, (q = { p: v.position.clone(), q: v.quaternion.clone() }));
    if (q.p.distanceToSquared(v.position) > 36 + (v.speed * dt * 2) ** 2) { q.p.copy(v.position); q.q.copy(v.quaternion); } // recolocado: sin barrido
    const hw = v.def.width / 2 + 0.24, hl = v.def.length / 2 + 0.20, R = hypot(hw, hl) + 0.5 + LLARG + q.p.distanceTo(v.position), mx = (v.position.x + q.p.x) / 2, mz = (v.position.z + q.p.z) / 2; let ex, ez;
    const w = v.body?.angvel?.() ?? null;
    for (let a = Math.floor((mx - R) / CELL); a <= Math.floor((mx + R) / CELL); a++) for (let b = Math.floor((mz - R) / CELL); b <= Math.floor((mz + R) / CELL); b++) for (let i = head[cellOf(a, b)], n; i >= 0; i = n) {
      n = next[i]; const z = list[i]; if (!z.alive || z.fuera || (z.pista ? z.ca !== a || z.cb !== b : Math.floor(z.x / CELL) !== a || Math.floor(z.z / CELL) !== b)) continue; if (z.pista) { ex = z.pq.vx * pace; ez = z.pq.vz * pace; } else ex = ez = 0;
      let fx = 0, fz = 0; const da = DAVANT[z.kind]; if (da && z.pista) { const sn = sin(z.h), cs = cos(z.h), t = clamp((v.position.x - z.x) * sn + (v.position.z - z.z) * cs, 0, da); fx = sn * t; fz = cs * t; } // del carro y los caballos, el punto mas cercano al coche
      // el zombi, en ejes del coche al principio y al final del frame
      P0.set(z.x + fx - ex * dt - q.p.x, z.y - q.p.y, z.z + fz - ez * dt - q.p.z).applyQuaternion(iq.copy(q.q).invert()); P1.set(z.x + fx - v.position.x, z.y - v.position.y, z.z + fz - v.position.z).applyQuaternion(iq.copy(v.quaternion).invert());
      if (P1.y > v.def.height * 0.9 || P1.y < -1.75 * z.scale - 0.05) continue; let t0 = 0, t1 = 1;
      const slab = (p, d, h) => { if (abs(d) < 1e-6) return abs(p) <= h; let u = (-h - p) / d, s = (h - p) / d; if (u > s) [u, s] = [s, u]; t0 = max(t0, u); t1 = min(t1, s); return t0 <= t1; };
      if (!slab(P0.x, P1.x - P0.x, hw) || !slab(P0.z, P1.z - P0.z, hl)) continue;
      // velocidad del punto de contacto
      let vx = v.velocity.x, vy = v.velocity.y, vz = v.velocity.z; if (w) { const rx = z.x - v.position.x, rz = z.z - v.position.z; vx += w.y * rz; vz -= w.y * rx; } vx -= ex; vz -= ez; const sp = hypot(vx, vz) + max(0, -vy) * (P1.y < -0.7 ? 1 : 0);
      const lx = P1.x, lz = P1.z, out = hw - abs(lx) < hl - abs(lz); tmp.set(out ? Math.sign(lx) : 0, 0, out ? 0 : Math.sign(lz)).applyQuaternion(v.quaternion); tmp.y = 0; tmp.normalize();
      const toward = vx * tmp.x + vz * tmp.z; // un coche que se aleja no mata
      if (sp < 5.2 || (toward < 2 && sp < 14)) { if (z.aliena) { if (!v.isPlayer) continue; comu.agafa(z); } if (z.torre && z.posa >= 0) { if (toward > 0.6) kill(z, v.tren ? null : v, { x: vx * 0.6, y: 0, z: vz * 0.6 }, 0, (px, py, pz, o) => o.set(vx * 0.6 + rnd(-0.5, 0.5), 0.6, vz * 0.6 + rnd(-0.5, 0.5))); continue; } const pen = max(0, out ? hw - abs(lx) : hl - abs(lz)); if (ABISMO && pen > 0) { const dy = groundY(z.x + tmp.x * pen, z.z + tmp.z * pen) - z.y; if (dy < -1.1 - pen) { z.sx = tmp.x * max(1, sp); z.sz = tmp.z * max(1, sp); despena(z, v); continue; } if (dy > 0.8 + pen) continue; }
        if (z.pista) z.pista.empuja(z, tmp.x * pen, tmp.z * pen); else { z.x += tmp.x * pen; z.z += tmp.z * pen; } if (sp > 2.2 && z.state !== HIT) { z.sx = tmp.x * sp * 0.8; z.sz = tmp.z * sp * 0.8; shove(z, v.tren ? null : v); } continue; }
      if (z.hitF === ctx.time.frame) continue; if (MOVIL && (z.torre || z.pista0?.def.tren?.trenca) && ++xocs > 3) continue; run(z, v, vx + ex * 1.35, vy, vz + ez * 1.35, sp, tmp);
    }
    q.p.copy(v.position); q.q.copy(v.quaternion);
  }
  function shove(z, car) {
    z.emp = car ?? null; if (z.pista) z.pista.cae(z); else { z.state = HIT; z.want = 0; z.timer = 0.7; setClip(z, CLIP.golpe, true); } z.blood = min(0.8, z.blood + 0.12); z.hits++;
    ctx.events.emit('zombie:hit', { car, position: { x: z.x, y: z.y, z: z.z }, velocity: car?.velocity, kind: z.kind });
  }
  /** Que se desprende segun la violencia del golpe. */
  function cuts(sp, z) {
    let c = 0; const t = types[z.type]; if (t.acc[0] && random() < (t.acc[0].llisca ? 0.75 : 0.35) + sp / 26) c |= 128; if (t.acc[1] && random() < (t.acc[1].llisca ? 0.75 : 0.35) + sp / 26) c |= 256;
    if (sp > 17) { const k = (sp - 17) / 24; if (random() < 0.22 + k * 0.6) c |= 4; for (const b of [8, 16, 32, 64]) if (random() < 0.12 + k * 0.6) c |= b; if (random() < k * 0.75 - 0.08) c |= 2; } return c & z.mask;
  }
  /** Vuelo de un atropellado: el parachoques barre las piernas, abajo sale mas rapido que arriba y el cuerpo voltea. */
  function vuelo(vx, vy, vz, sp, sv, lat) {
    const up = 1.8 + sp * rnd(0.07, 0.30), spin = rnd(0.7, 1.3), fwd = rnd(0.72, 1.14), rx = -vz / sv, rz = vx / sv, side = (-lat * 0.17 + rnd(-0.10, 0.10)) * sp;
    return (px, py, pz, o, i) => {
      const f = fwd * (1.1 - 0.42 * spin * clamp(py / 1.7, 0, 1)), j = i < 0 || i > 16 ? 1.25 : 1; o.set(vx * f * j + rx * side + (random() - 0.5) * sp * 0.05, max(0, vy) * 0.6 + up * (0.55 + 0.5 * clamp(py / 1.7, 0, 1)) + random() * 0.6, vz * f * j + rz * side + (random() - 0.5) * sp * 0.05);
    };
  }
  function run(z, v, vx, vy, vz, sp, nor) {
    const lat = P1.x / (v.def.width / 2), sv = (v.tren ? hypot(vx, vz) : sp) || 1;
    if (!kill(z, v.tren ? null : v, { x: vx, y: vy, z: vz }, cuts(sp, z), vuelo(vx, vy, vz, sp, sv, lat)) || v.tren) return; const m = v.def?.mass ?? 1500, J = min(0.45, 0.10 + sp * 0.008) * m * (850 / m) ** 0.35; tmp2.set((-vx / sv) * J, 0, (-vz / sv) * J); v.body?.applyImpulse?.(tmp2, true);
    blood.hit(v, z.x, z.y + 0.9, z.z, min(1, sp / 24));
    if (v.isPlayer) ctx.camRig?.shake?.(min(0.35, 0.06 + sp * 0.006));
  }
  /** Mata al zombi i y lo convierte en ragdoll. vel(px, py, pz, out, i) = velocidad inicial de cada punto. sec: cae sin sangrar, ya salpicara al llegar abajo. En una sala puede que no toque decidirlo aqui: false. */
  function kill(z, car, velocity, cut, vel, sec = false) {
    if (!z.alive || (comu && !comu.mor(z, car, velocity, cut))) return false; z.alive = false; z.hitF = ctx.time.frame; alive--; killed++; const sp = hypot(velocity.x, velocity.y, velocity.z), n = (cut & 2 ? 1 : 0) + (cut & 4 ? 1 : 0) + (cut & 8 ? 1 : 0) + (cut & 16 ? 1 : 0) + (cut & 32 ? 1 : 0) + (cut & 64 ? 1 : 0);
    const seen = near(z.x, z.z, 190);
    if (seen) {
      const s = { type: types[z.type], x: z.x, y: z.y, z: z.z, heading: z.h, scale: z.scale, clip: z.clip, phase: z.ph, tint: z.tint, mask: z.mask, R: z.pista ? z.pq.R : null }, r = rags.spawn(s, vel, cut); r.ti = z.type; r.sec = sec; r.blood = min(0.62, z.blood + 0.12 + sp * 0.008);
      if (T.DEF.neu) nieve(z.x, z.y + 0.3, z.z, 4 + sp * 0.4); const g = sec ? 0 : min(18, (3 + n * 4 + sp * 0.12) | 0), pow = min(1, sp / 30); for (let k = 0; k < g; k++) gibs.add(z.x + rnd(-0.25, 0.25), z.y + rnd(0.5, 1.4), z.z + rnd(-0.25, 0.25), velocity.x * rnd(0.35, 1.15) + rnd(-3, 3), rnd(1.5, 5 + 5 * pow), velocity.z * rnd(0.35, 1.15) + rnd(-3, 3), random() < 0.2, rnd(0.06, 0.17));
    }
    ctx.events.emit('zombie:killed', { car: car ?? null, position: { x: z.x, y: z.y + 0.9, z: z.z }, velocity: { x: velocity.x, y: velocity.y, z: velocity.z }, kind: z.kind, sec, points: Math.round((POINTS[z.kind] ?? 50) * (1 + n * 0.25)), pieces: n });
    if (z.torre && !z.cau) enfonsa(z, car, velocity); else if (z.pista?.def.tren?.trenca) allibera(z.pista); return true;
  }
  /** Cae uno del castell y detras van los de encima, de abajo arriba y dos por fotograma: todos de golpe cuestan 25-40 ms en un telefono. Los de la pinya que siguen en pie van a por el coche. */
  const cua = [];
  function enfonsa(z, car, v) {
    if (!z.niv && list.some((o) => o.torre === z.torre && o.cau)) return; const T = list.filter((o) => o.torre === z.torre && o !== z && o.alive && !o.cau && o.posa >= 0); if (!T.length) return; const sp = hypot(v.x, v.z) || 1, k = min(5, sp * 0.22) / sp; let n = 1;
    for (const o of T.sort((a, b) => a.niv - b.niv)) { if (!o.niv) { desperta(o); continue; } n++; o.cau = true; cua.push([o, car, v.x * k * (0.5 + 0.35 * o.niv) + rnd(-1, 1), v.z * k * (0.5 + 0.35 * o.niv) + rnd(-1, 1), 0]); }
    if (n > 1) ctx.events.emit('castell:cau', { car: car ?? null, n, position: { x: z.x, y: z.y, z: z.z } });
  }
  /** Los que toca que caigan ahora. En una sala se puede negar la baja: vuelve a la cola y, a la duodecima, se borra, que nadie se quede en el aire. */
  function cauen(m) { while (m-- > 0 && cua.length) { const q = cua.shift(), [o, car, ux, uz] = q; if (o.alive && !kill(o, car, { x: ux, y: 0, z: uz }, 0, (px, py, pz, w) => w.set(ux + rnd(-0.5, 0.5), rnd(0, 1.2), uz + rnd(-0.5, 0.5)), true)) { if (++q[4] < 12) cua.push(q); else api.esborra(o); } } }
  /** Formacion rota: cada uno vuelve a ser un zombi corriente y va a la suya. */
  function allibera(P) {
    if (P.trencada) return; P.trencada = true; for (const o of P.gente) { if (!o.alive) continue; P.treu(o); o.fuera = false; o.pista = null; o.home = { x: o.x, z: o.z, r: 10 }; o.state = ALERT; o.want = 0; o.timer = 0.2 + o.r1 * 0.8; o.sx = o.sz = 0; setClip(o, CLIP.aullido); o.aliena = P.aliena; if (o.aliena) { o.de = P.de; o.sent = ctx.time.t; o.rep = { x: o.x, z: o.z, h: o.h, v: 0, clip: o.clip, e: 0 }; } }
  }
  function blast(x, y, z, R, power, car) {
    for (const o of list) {
      if (!o.alive || o.fuera) continue; const dx = o.x - x, dz = o.z - z, d = hypot(dx, dz); if (d > R * 1.7 || abs(o.y - y) > R) continue; const l = max(0.4, d), ux = dx / l, uz = dz / l;
      if (d > R) { if (o.state !== HIT) { o.sx = ux * 3.5; o.sz = uz * 3.5; o.h = Math.atan2(-ux, -uz); shove(o, car); } continue; }
      const k = 1 - d / (R * 1.15), sp = (5 + 13 * k) * Math.sqrt(power); let c = cuts(sp * 1.6, o); kill(o, car, { x: ux * sp, y: sp * 0.8, z: uz * sp }, c, (px, py, pz, w, i) => { const f = rnd(0.8, 1.2); w.set(ux * sp * f + rnd(-1.5, 1.5), min(VUP, (4 + 9 * k) * Math.sqrt(power) * (0.75 + 0.3 * py) + random()), uz * sp * f + rnd(-1.5, 1.5)); });
    }
    rags.blast(x, y, z, R, power);
  }
  ctx.events.on('explosion', (e) => { const p = e.position; if (p) blast(p.x, p.y, p.z, 7.5 * Math.sqrt(clamp(e.power ?? 1, 0.3, 4)), clamp(e.power ?? 1, 0.4, 2.5), e.car ?? null); });

  // un ensayo por tipo en el aire: el primer atropello ya encuentra calculados los reposos y el codigo caliente
  for (const z of names.map((n) => list.find((o) => o.kind === n)).filter(Boolean)) { rags.spawn({ type: types[z.type], x: z.x, y: z.y + 6, z: z.z, heading: z.h, scale: z.scale, clip: z.clip, phase: z.ph, tint: z.tint }, (px, py, pz, o) => o.set(1, 2, 0), 510); for (let k = 0; k < 12; k++) rags.update(1 / 60, cars); rags.clear(); }

  // ---------------------------------------------------------------- dibujo
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(new THREE.Vector3(), 1); const LODQ = { movil: 0.4, baja: 0.55, media: 0.8, alta: 1, ultra: 1.35 };
  const row = (t, c, ph) => t.rows[c] + (CLIPS[c].once ? min(0.999, ph) : ph) * CLIPS[c].n;
  function draw() {
    const cam = ctx.camera, cp = cam.position; fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const q = (LODQ[ctx.render?.quality] ?? 1) * clamp(62 / cam.fov, 0.8, 2.5), d1 = (38 * q) ** 2, d2 = (105 * q) ** 2, d3 = (430 * q) ** 2;
    batches.begin(); let vis = 0;
    for (const z of list) {
      if (!z.alive) continue; const dx = z.x - cp.x, dy = z.y - cp.y, dz = z.z - cp.z, d = dx * dx + dy * dy + dz * dz; z.d2 = d; if (d > d3 || z.fuera) continue;
      sph.center.set(z.x, z.y + 1, z.z); sph.radius = d < d2 ? 6.5 : 2; if (!fr.intersectsSphere(sph)) continue; // margen: la sombra rasante entra en cuadro antes que el cuerpo
      const t = types[z.type], b = z.blend; batches.add(z.type, d < d1 ? 0 : d < d2 ? 1 : 2, z.x, z.y, z.z, sin(z.h), cos(z.h), z.pista ? z.scale * z.pq.ap : z.scale, row(t, z.clip, z.ph), b > 0 ? row(t, z.clip0, z.ph0) : 0, b * b * (3 - 2 * b), -1, z.tint, z.blood, z.mask, 0, z.pista ? z.pq.R : null); vis++;
    }
    for (const r of rags.list) {
      if (!r.alive) continue; const p = r.root, d = p.distanceToSquared(cp); if (d > d3 * 0.4) continue; sph.center.copy(p); sph.radius = r.cut ? 14 : 7; if (!fr.intersectsSphere(sph)) continue; const l = d < d1 ? 0 : d < d2 ? 1 : 2;
      for (const [mask, root] of r.pieces) if (mask) batches.add(r.ti, l, p.x, p.y - r.sink, p.z, 0, 1, 1, 0, 0, 0, r.row, r.tint, r.blood, mask, root); vis++;
    }
    batches.end(); stats.visible = vis;
  }

  // ---------------------------------------------------------------- ciclo
  const api = {
    get total() { return N; }, get alive() { return alive; }, get killed() { return killed; }, get list() { return list; }, get pistas() { return pistas; }, get pace() { return pace; }, types: names, stats, rags, gibs, blood, eye: U.uEye,
    /** Potenciador de congelar: los vivos casi se paran; cuerpos, trozos y sangre siguen a su ritmo. */
    setFrozen(on) { frozen = !!on; }, get frozen() { return frozen; },
    /** sala: con quien se comparte la horda (net/horda.js); null, la de uno. */
    reset(sala = null) { comu = sala; const h = sala ? (salas[+sala.movil] ??= munta(deSala(sala.dades, names, sala.movil))) : propia; ({ list, pistas, N, next, SEP } = h); frozen = false; pace = 1; for (const z of list) resetOne(z); alive = N; killed = 0; cua.length = 0; rags.clear(); gibs.clear(); blood.clear(); },
    /** Se acabo la sala: la horda que hay sigue, pero ya no es de nadie mas. */
    solta() { comu = null; for (const z of list) if (z.aliena && z.alive && !z.pista) repren(z); else z.aliena = z.dorm = false; for (const P of pistas) if (P.aliena) P.presa(); },
    repren,
    /** Baja que cuenta otro jugador. */
    cau: (z, car, v, cut) => { const sp = hypot(v.x, v.z); return kill(z, car, v, cut & z.mask, vuelo(v.x, v.y, v.z, sp, sp || 1, 0)); },
    /** Se le dio por muerto y resulta que lo mato este coche: solo falta cobrarlo. */
    paga(z, car) { ctx.events.emit('zombie:killed', { car, position: { x: z.x, y: z.y + 0.9, z: z.z }, velocity: { ...NADA }, kind: z.kind, points: POINTS[z.kind] ?? 50, pieces: 0 }); },
    /** Ya estaba muerto y nadie lo ha visto caer. */
    esborra(z) { if (!z.alive) return; z.alive = false; alive--; killed++; if (z.torre) { if (z.niv) for (const o of list) if (o.torre === z.torre && o.alive && o.posa >= 0) { if (o.niv > z.niv) api.esborra(o); else if (!o.niv) desperta(o); } } else if (z.pista?.def.tren?.trenca) allibera(z.pista); },
    /** Mata a todos los que esten a menos de r metros; devuelve cuantos. */
    killInRadius(x, z, r, car) { const k0 = killed; for (const o of list) { if (!o.alive || o.fuera) continue; const dx = o.x - x, dz = o.z - z, d = hypot(dx, dz); if (d > r) continue; const l = d || 1; kill(o, car, { x: (dx / l) * 8, y: 5, z: (dz / l) * 8 }, cuts(16, o), (px, py, pz, w) => w.set((dx / l) * 8 + rnd(-1, 1), 5 + py * 2, (dz / l) * 8 + rnd(-1, 1))); } return killed - k0; },
    /** Zombi vivo mas cercano: { zombie, dist } o null. */
    nearest(x, z) { let b = null, bd = 1e18; for (const o of list) { if (!o.alive || o.fuera) continue; const d = (o.x - x) ** 2 + (o.z - z) ** 2; if (d < bd) { bd = d; b = o; } } return b && Object.assign(b, { dist: Math.sqrt(bd) }); },
    update(dt) {
      const t0 = performance.now(); blood.ready();
      if (dt > 0) {
        pace += ((frozen || comu?.gelat ? 0.04 : 1) - pace) * min(1, dt * 7); const real = dt; dt *= pace; // solo comportamiento y animacion
        readObstacles(); cars.length = 0; for (const v of ctx.vehicles?.list ?? []) if (v.position && v.def) cars.push(v); hash(); salt++; comu?.reparteix(list, pistas);
        if (pistas.length) { const v = ctx.vehicles?.player; if (v?.position && !v.wrecked) { const q = T.project(v.position.x, v.position.z, _jug); jugador.s = q.s; jugador.lat = q.lat; jugador.v = q.dist < q.hw + 10 ? v.velocity.x * T.S.tx[q.i] + v.velocity.z * T.S.tz[q.i] : 0; } else jugador.v = 0; for (const P of pistas) P.tick(dt, jugador, comu ? veuen : veu); }
        for (let i = 0; i < N; i++) {
          const z = list[i]; if (!z.alive) continue;
          if (z.pista) { z.dtAcc += dt; const lejos = z.d2 > 40000; if (lejos && (salt + z.tick) % 6) continue; const h = z.dtAcc; z.dtAcc = 0; if (z.aliena) z.pista.segueix(z, h); else { if ((salt + z.tick) % 3 === 0) z.pista.mira(z, cars); z.pista.mueve(z, h); } viste(z, h); if (z.blend > 0) z.blend = max(0, z.blend - h * 4); continue; }
          if (z.aliena || z.dorm) { if (z.aliena) segueix(z, real); anima(z, dt); continue; }
          if (z.torre && z.posa >= 0) { anima(z, dt); continue; } if (z.vol) { vola(z, dt); anima(z, dt); continue; }
          const dalt = z.posa >= 0 && z.alt, d = z.d2, every = d < 3600 ? 3 : d < 22500 ? 8 : 24; z.dtAcc += dt; if ((salt + z.tick) % every === 0) { think(z, z.dtAcc); if (dalt); else if (d >= 22500) move(z, min(0.5, z.dtAcc), i); else if (d >= 6400) spread(z, i, z.dtAcc); z.dtAcc = 0; }
          if (d < 22500 && !dalt) move(z, dt, d < 6400 ? i : -1);
          anima(z, dt);
        }
        cauen(xocs > 1 ? 1 : 2); xocs = 0; dt = real; for (const v of cars) if (!v.ghost) carHits(v, dt); for (const v of ctx.props?.tren?.vagons ?? []) if (abs(v.speed) > 0.5) carHits(v, dt); // el tren tambien, y no le da puntos a nadie
        rags.obst.length = 0; for (const v of cars) { const l = obstAt(v.position.x, v.position.z); if (l) for (const o of l) rags.obst.push(o); }
        rags.update(dt, cars); gibs.update(dt); blood.update(dt); stats.active = rags.active;
      }
      stats.ai += (performance.now() - t0 - stats.ai) * 0.05;
    },
    lateUpdate() { const t0 = performance.now(); draw(); stats.draw += (performance.now() - t0 - stats.draw) * 0.05; stats.ms = stats.ai + stats.draw; },
    debug: { kill, blast, setClip, CLIP, CLIPS, groundY, batches, reparto: () => perGuardar(spots, names) },
  };
  return api;
}
