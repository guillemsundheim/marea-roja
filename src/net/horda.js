// Los zombis y los bidones de una sala son los mismos para todos. Nadie manda en la horda entera: a cada zombi lo mueve el aparato del
// coche que lo tiene mas cerca y los demas lo ven ir a donde les cuenta. Todo viaja detras de la foto del coche (estat.js), asi que no gasta mensajes.
// Tres reglas hacen que un corte no lo desbarate: los muertos no resucitan (se juntan los de todos), de los atropellos responde el
// aparato de quien conduce, y cada bidon lleva la cuenta de las veces que se ha cogido (gana la mas alta).
import { MOVIL } from '../core/device.js';
import { MAPA } from '../core/mapa.js';
import { t as tr } from '../core/i18n.js';
import { N as FOTO } from './estat.js';
import sitges from './horda/sitges.json';
import montserrat from './horda/montserrat.json';
import nuria from './horda/nuria.json';
import tarragona from './horda/tarragona.json';

const DADES = { sitges, montserrat, nuria, tarragona };
const LLUNY = 170, VEU = 200, PISTA = 400; // m: mas lejos de todos los coches no se mueven; a menos, otro puede verlos; y desde donde le importa una pista
const TOPE = 900, BAIXES = 24, VIUS = 44; // bytes por mensaje (la sala corta en 1024), bajas y zombis que se cuentan de una vez
const PARELL = 1, MUT = 2, DISPUTA = 0.6; // m que se le suman a cada coche por su puesto: a la par, el mas bajo; s sin noticias de uno que lleva otro; s que se cree a quien lo llevaba si otro dice lo contrario
export const APROP = 130; // m: un coche mas lejos apenas se ve, y manda menos fotos (index.js): sus atropellos no se adivinan
const DUBTE = 500, FRESC = 400; // ms: espera a que su dueño confirme un atropello suyo que se ha visto aqui; foto tan vieja que ya no se sabe donde esta
const B = { baixes: 1, morts: 2, bidons: 4, vius: 8, pistes: 16, gel: 32 }, TAU = Math.PI * 2, { hypot, min, max, round, abs, sin, cos } = Math;
const i8 = (v) => max(-127, min(127, round(v))), u8 = (v) => max(0, min(255, round(v))), i16 = (v) => max(-32767, min(32767, round(v))), clamp = (v, a, b) => max(a, min(b, v));

/** xarxa: { remots, hora(), temps(), jo, callat } de net/index.js. callat: ya he llegado y no mando fotos; los llevan los que aun corren. */
export function createHorda(ctx, xarxa) {
  const buf = new DataView(new ArrayBuffer(1024)), U = new Uint8Array(buf.buffer), { remots } = xarxa;
  let Z = null, pistes = [], baixes = [], dubtes = [], previst = new Set(), cossos = 0, quadre = -1, aplicant = false, movil = MOVIL, vists = 0, regals = 0, ultimes = [], mortsT = 0, bidonsT = 0, gelDit = false, triats = [];
  const ara = () => ctx.time.t, jug = () => ctx.vehicles?.player, bidons = () => ctx.game?.powerups, viu = (r) => r.s && !r.perdut && !r.car.removed;
  const lluny = (car, x, z) => (car ? hypot(car.position.x - x, car.position.z - z) : 1e9), gelMeu = () => !!bidons()?.active.has('congelados');

  // ---------------------------------------------------------------- quien lleva a cada uno
  const D = new Float64Array(8); // a que distancia esta el coche de cada puesto
  /** z.de, P.de: el puesto del coche que lo lleva, si no es el mio. */
  function canvia(z, aliena, de) {
    if (aliena) { z.aliena = true; z.de = de; z.env = null; z.rep = { x: z.x, z: z.z, h: z.h, v: z.speed, clip: z.clip, e: 0 }; } else ctx.zombies.repren(z); z.sent = ara();
  }
  /** Su cruce con la carretera que un coche tiene mas cerca: es donde se le ve. */
  const alPas = (P, car) => { let d = 1e9; for (const p of P.def.passos ?? []) d = min(d, lluny(car, p.x, p.z)); return d; };
  /** A que puesto le toca, segun D. Sigue con quien lo lleva (de) mientras no haya otro claramente mas cerca: a la par, iria y vendria. Todos los aparatos han de decidir lo mismo, o uno se quedaria sin nadie. */
  function toca(de) {
    const tope = 0.8 * (D[de] ?? 1e9) - 1; let q = de, m = 1e9; for (let l = 0; l < D.length; l++) if (D[l] < tope && D[l] + l * PARELL < m) { m = D[l] + l * PARELL; q = l; } return q;
  }
  /** Quien lo lleva no dice nada. Lo coge el mas cercano de los demas y, si tampoco, cualquiera. */
  function mut(o) { const s = ara() - o.sent; if (s <= MUT) return false; if (s > MUT * 2) return true; D[o.de] = 1e9; return toca(-1) === xarxa.jo; }
  /** Dos coches dicen llevar lo mismo, a da y db metros: si le toca al primero. */
  const guanya = (a, da, b, db) => da + a * PARELL < db + b * PARELL;
  /** Cuentan de uno que lleva otro. Si no es quien lo contaba hasta ahora, se cree al que lo tenga mas cerca o al que siga hablando. */
  function creu(o, r, dh, dist) {
    const l = r.car.lloc, a = remots.get(o.de); if (o.de === l) return true; if (a && viu(a) && ara() - o.sent < DISPUTA && !guanya(l, dh, o.de, dist(a.car))) return false; o.de = l; return true;
  }
  function canviaPista(P, aliena, de) { P.sent = ara(); P.env = -9; if (aliena) { P.aliena = true; P.de = de; P.rep = null; for (const z of P.gente) z.pq.rep = null; } else P.presa(); for (const z of P.gente) z.aliena = aliena; }

  /** Del castell en pie no hay nada que contar: no se mueve y cae igual en todas partes. */
  const quiet = (z) => z.torre && z.posa >= 0;
  const horda = {
    dades: DADES[MAPA], get movil() { return movil; }, get temps() { return xarxa.temps(); }, get gelat() { for (const r of remots.values()) if (r.gelat && viu(r)) return true; return false; },
    /** Antes de cada carrera. gent: quien corre; con un telefono en la sala, la horda es la que le cabe. */
    prepara(gent) { movil = gent.some((g) => g.mobil); baixes = []; ultimes = []; dubtes = []; previst.clear(); triats = []; mortsT = bidonsT = 0; gelDit = false; },
    /** Lo llama zombies.js una vez por fotograma. */
    reparteix(list, P) {
      Z = list; pistes = P; const me = jug(), jo = xarxa.jo, V = [...remots.values()].filter((r) => r.s && !r.car.removed), R = V.filter((r) => !r.perdut), t = ara(), sol = !R.length, calla = xarxa.callat; D.fill(1e9); if (!remots.size) baixes.length = dubtes.length = 0;
      for (let i = dubtes.length - 1; i >= 0; i--) { const { r } = dubtes[i]; if (remots.get(r.car.lloc) !== r || (r.arribat && r.perdut)) dubtes.splice(i, 1); } // quien lo atropello ya no lo contara: vale lo que se vio aqui, y se dice a los demas
      // V: los que miran, aunque ya no manden nada (los que ya han llegado)
      for (const z of list) {
        if (!z.alive || z.pista || quiet(z)) continue; const dj = z.dj = lluny(me, z.x, z.z); D[jo] = calla ? 1e9 : dj; z.dv = 1e9; for (const r of V) { const d = lluny(r.car, z.x, z.z); z.dv = min(z.dv, d); D[r.car.lloc] = r.perdut ? 1e9 : d; }
        if (sol) { if (z.aliena) canvia(z, false); } else if (z.fins <= t) {
          const q = toca(z.aliena ? z.de : jo), al = q !== jo; if (al !== z.aliena) canvia(z, al, q); else if (al && !calla && dj < VEU && mut(z)) { canvia(z, false); z.fins = t + 1; } // cada uno creia que lo llevaba otro
        }
        z.dorm = !z.aliena && !z.fila && min(dj, z.dv) > LLUNY;
      }
      for (const p of P) {
        if (p.trencada) continue; p.dj = alPas(p, me); D[jo] = calla ? 1e9 : p.dj; p.dv = 1e9; for (const r of V) { const d = alPas(p, r.car); p.dv = min(p.dv, d); D[r.car.lloc] = r.perdut ? 1e9 : d; } const q = sol ? jo : toca(p.aliena ? p.de : jo), al = q !== jo;
        if (al !== p.aliena) canviaPista(p, al, q); else if (al && t - p.sent > MUT) { if (p.dj < PISTA && !calla) { if (mut(p)) canviaPista(p, false); } else if (p.rep || p.gente.some((z) => z.pq.rep)) { p.rep = null; for (const z of p.gente) z.pq.rep = null; } }
      }
    },
    aprop: (x, z) => { for (const r of remots.values()) if (viu(r) && lluny(r.car, x, z) < 110) return true; return false; },
    /** Mi coche lo esta empujando: lo llevo yo. */
    agafa(z) { if (!z.pista && !xarxa.callat) { canvia(z, false); z.fins = ara() + 1; } },
    /** Va a morir uno. Los del coche de otro se dan por buenos aqui, que si no caerian cuando ya ha pasado, y se espera a que su dueño lo confirme. */
    mor(z, car, v, cut) {
      if (aplicant || !remots.size) return true; if (xarxa.callat) return false; // sin fotos que mandar no se podria avisar a nadie: que lo cuente quien aun corre
      if (car?.remot) { const r = remots.get(car.lloc), h = xarxa.hora(); if (!r || !viu(r) || h - r.s.t > FRESC || lluny(jug(), z.x, z.z) > APROP) return false; vists++; dubtes.push({ z, r, t: h, v, cut }); previst.add(z); return true; }
      baixes.push({ z, qui: car ? xarxa.jo + 1 : 0, v, cut }); return true;
    },
    /** Hay algo que no puede esperar a la proxima foto. */
    get urgent() { return !!remots.size && (baixes.length > 0 || !!bidons()?.canvi || gelMeu() !== gelDit); },
    /** Hay zombis que los demas ya no saben por donde van. */
    get mou() { return tria().length > 0; },
    escriu, llegeix,
    /** La ultima foto no ha salido: lo que no se repite solo, a la cola otra vez. */
    torna() { baixes.unshift(...ultimes); ultimes = []; const P = bidons(); if (P) P.canvi = true; },
    /** Atropellos de otros vistos aqui antes de que los cuenten, y cuantos no han contado. */
    resum() { const r = { vists, regals }; vists = regals = 0; return r; },
  };

  // ---------------------------------------------------------------- contar
  /** Zombis de los que hay que dar noticia, el mas apremiante primero: los que ya no estan donde los demas creen. */
  function tria() {
    triats.length = 0; if (!Z || !remots.size) return triats; const t = ara(), pas = ctx.zombies.pace;
    for (const z of Z) {
      if (!z.alive || z.pista || z.aliena || z.dv === undefined || quiet(z)) continue; const s = z.env, edat = s ? t - s.t : 9, prop = z.dv < VEU + 20; if (!prop && edat < 3) continue;
      const e = s ? min(edat, 1.2) * s.v : 0, err = s ? hypot(s.x + sin(s.h) * e - z.x, s.z + cos(s.h) * e - z.z) : hypot(z.x - z.x0, z.z - z.z0); let gir = s ? z.h - s.h : 0; gir -= TAU * round(gir / TAU);
      if (prop && !z.dorm ? edat < 1 && err < 0.2 && s.clip === z.clip && (z.speed * pas < 0.1 || abs(gir) < 0.35) : s && err < 0.3) continue; // de cada uno, al menos una vez: mientras cargaba, otro ha podido moverlo por su cuenta
      z.pes = (err + min(edat, 3) + (s?.clip === z.clip ? 0 : 1)) / (1 + z.dv / 25); triats.push(z);
    }
    return triats.sort((a, b) => b.pes - a.pes);
  }
  /** Añade a la foto del coche lo que haya que contar. */
  function escriu(foto) {
    U.set(new Uint8Array(foto), 0); let o = FOTO + 1, f = 0; ultimes = []; if (!Z || !remots.size) return foto; const t = ara(), pas = ctx.zombies.pace, P = bidons();
    if (baixes.length) {
      f |= B.baixes; const l = (ultimes = baixes.splice(0, BAIXES)); buf.setUint8(o++, l.length);
      for (const { z, qui, v, cut } of l) { buf.setUint16(o, z.id | (qui << 10), true); buf.setInt8(o + 2, i8(v.x * 2)); buf.setInt8(o + 3, i8(v.y * 2)); buf.setInt8(o + 4, i8(v.z * 2)); buf.setUint16(o + 5, cut & 0xffff, true); o += 7; }
    }
    if (t - mortsT > 1) { // todos los muertos, por si alguna baja se perdio en un corte
      f |= B.morts; mortsT = t; const n = (Z.length + 7) >> 3; U.fill(0, o, o + n); for (const z of Z) if (!z.alive) U[o + (z.id >> 3)] |= 1 << (z.id & 7); for (const { z } of dubtes) U[o + (z.id >> 3)] &= ~(1 << (z.id & 7)); o += n;
    }
    if (P && (P.canvi || t - bidonsT > 2)) { f |= B.bidons; P.canvi = false; bidonsT = t; buf.setUint8(o++, P.items.length); for (const it of P.items) { U[o++] = it.gen; U[o++] = it.taken > 0 ? max(1, u8(it.taken * 8)) : 0; } }
    if (gelMeu()) f |= B.gel; gelDit = gelMeu();
    const pi = o; let np = 0; o++;
    for (let i = 0; i < pistes.length; i++) {
      const p = pistes[i], tira = p.def.tren, G = p.gente.filter((z) => z.alive); if (p.trencada || p.aliena || !(p.dv < PISTA) || t - (p.env ?? -9) < 0.3 || o + 5 + G.length * 7 > TOPE) continue; p.env = t; np++; buf.setUint8(o++, i);
      if (tira) { const C = G.filter((z) => z.pq.cae); buf.setUint16(o, u16(p.cap * 50), true); buf.setUint8(o + 2, u8(p.cm * 100)); buf.setUint8(o + 3, C.length); o += 4; for (const z of C) { U[o++] = z.pq.i; U[o++] = u8(z.pq.cae * 70); } continue; }
      buf.setUint8(o++, G.length); for (const z of G) { const q = z.pq; U[o] = q.i; U[o + 1] = q.f | (z.fuera || q.f === 2 ? 4 : 0) | (q.base << 3); buf.setUint16(o + 2, u16(q.d * 100), true); U[o + 4] = u8(q.v * 12); U[o + 5] = q.vuelta & 255; U[o + 6] = q.cae ? max(1, u8(q.cae * 70)) : 0; o += 7; }
    }
    if (np) { f |= B.pistes; buf.setUint8(pi, np); } else o = pi;
    const l = tria(), n = min(l.length, VIUS, ((TOPE - o - 1) / 8) | 0);
    if (n > 0) {
      f |= B.vius; buf.setUint8(o++, n);
      for (let i = 0; i < n; i++) {
        const z = l[i], v = !z.dorm && (z.want || z.speed > 0.1) ? z.speed * pas : 0, s = (z.env ??= {}); s.x = z.x; s.z = z.z; s.h = z.h; s.v = v; s.clip = z.clip; s.t = t;
        buf.setUint16(o, z.id | (z.clip << 10), true); buf.setInt16(o + 2, i16(z.x * 40), true); buf.setInt16(o + 4, i16(z.z * 40), true); U[o + 6] = round((z.h / TAU) * 256) & 255; U[o + 7] = u8(v * 40); o += 8;
      }
    }
    buf.setUint8(FOTO, f); return buf.buffer.slice(0, o);
  }

  // ---------------------------------------------------------------- escuchar
  /** Lo que cuenta otro detras de la foto de su coche. */
  function llegeix(b, r) {
    if (b.byteLength <= FOTO || !Z || Z !== ctx.zombies.list || !r.s) return; // Z es aun la de la carrera de antes: ya lo repetira
    const d = new DataView(b), t = ara(), me = jug(), edat = clamp((xarxa.hora() - r.s.t) / 1000, 0, 1), s = r.s; let o = FOTO; const f = d.getUint8(o++);
    if (f & B.baixes) for (let n = d.getUint8(o++); n > 0; n--, o += 7) {
      const k = d.getUint16(o, true), z = Z[k & 1023], qui = k >> 10; if (!z) continue; confirma(z); const vist = previst.delete(z); if (!z.alive) { if (vist && qui - 1 === xarxa.jo) ctx.zombies.paga(z, me); continue; } // cada uno creia que habia sido el otro
      const de = qui === 0 ? null : qui - 1 === xarxa.jo ? me : remots.get(qui - 1)?.car ?? null;
      cau(z, de, { x: d.getInt8(o + 2) / 2, y: d.getInt8(o + 3) / 2, z: d.getInt8(o + 4) / 2 }, d.getUint16(o + 5, true));
    }
    if (f & B.morts) { const n = (Z.length + 7) >> 3, c = ctx.camera.position; let nous = 0; for (const z of Z) if (d.getUint8(o + (z.id >> 3)) & (1 << (z.id & 7))) { confirma(z); if (!z.alive) continue; if (nous++ < 6 && hypot(z.x - c.x, z.z - c.z) < 80) cau(z, r.car, { x: 0, y: 1, z: 0 }, 0); else ctx.zombies.esborra(z); } o += n; }
    if (f & B.bidons) { const n = d.getUint8(o++), P = bidons(); for (let i = 0; i < n; i++, o += 2) P?.rebut(i, d.getUint8(o), d.getUint8(o + 1) / 8, r.car); }
    const gel = !!(f & B.gel); if (gel && !r.gelat && !gelMeu()) ctx.events.emit('announce', { text: tr('bidon.congelados.nombre'), sub: r.car.name ?? '', style: 'info' }); r.gelat = gel;
    if (f & B.pistes) for (let n = d.getUint8(o++); n > 0; n--) {
      const p = pistes[d.getUint8(o++)]; if (!p) return; const dh = alPas(p, r.car), l = r.car.lloc; if (!p.trencada && !p.aliena && guanya(l, dh, xarxa.jo, p.dj)) canviaPista(p, true, l); const val = !p.trencada && p.aliena && creu(p, r, dh, (c) => alPas(p, c)); if (val) p.sent = t;
      if (p.def.tren) { const n = d.getUint8(o + 3); if (val) { p.rep = { cap: d.getUint16(o, true) / 50, cm: d.getUint8(o + 2) / 100, e: edat }; } o += 4; for (let i = 0; i < n; i++, o += 2) { const z = p.gente[d.getUint8(o)]; if (val && z && !z.pq.cae) z.pq.cae = d.getUint8(o + 1) / 70 + edat; } continue; }
      for (let n = d.getUint8(o++); n > 0; n--, o += 7) {
        const z = p.gente[d.getUint8(o)], k = d.getUint8(o + 1); if (!z || !val) continue; const q = z.pq, a = (q.rep ??= {}), cae = d.getUint8(o + 6);
        a.f = k & 3; a.fuera = !!(k & 4); a.clip = k >> 3; a.d = d.getUint16(o + 2, true) / 100; a.v = d.getUint8(o + 4) / 12; a.vuelta = d.getUint8(o + 5); a.cae = cae ? cae / 70 : 0; a.e = edat;
      }
    }
    if (f & B.vius) for (let n = d.getUint8(o++); n > 0; n--, o += 8) {
      const k = d.getUint16(o, true), z = Z[k & 1023]; if (!z || !z.alive || z.pista || quiet(z)) continue; const x = d.getInt16(o + 2, true) / 40, q = d.getInt16(o + 4, true) / 40;
      const dh = lluny(r.car, x, q); if (z.aliena) { if (!creu(z, r, dh, (c) => lluny(c, z.x, z.z))) continue; } else { // los dos creemos llevarlo: se lo queda quien lo tenga mas cerca
        if (z.fins > t || !guanya(r.car.lloc, dh, xarxa.jo, lluny(me, z.x, z.z))) continue; canvia(z, true, r.car.lloc);
      }
      const a = (z.rep ??= {}); a.x = x; a.z = q; a.h = (d.getUint8(o + 6) / 256) * TAU; a.v = d.getUint8(o + 7) / 40; a.clip = k >> 10; a.e = edat; z.sent = t;
    }
    // atropellos suyos que se han visto aqui y el no cuenta: por poco, pero para el no. Se le dan por hechos, y el muerto lo esta en los dos sitios
    for (let i = dubtes.length - 1; i >= 0; i--) { const q = dubtes[i]; if (q.r === r && s.t > q.t + DUBTE) { regals++; dubtes.splice(i, 1); baixes.push({ z: q.z, qui: r.car.lloc + 1, v: q.v, cut: q.cut }); } }
  }
  const confirma = (z) => { const i = dubtes.findIndex((q) => q.z === z); if (i >= 0) dubtes.splice(i, 1); };
  function cau(z, car, v, cut) {
    if (quadre !== ctx.time.frame) { quadre = ctx.time.frame; cossos = 0; } if (car !== jug() && ++cossos > (MOVIL ? 8 : 20)) return ctx.zombies.esborra(z); // al volver de un corte llegan todos de golpe
    aplicant = true; try { ctx.zombies.cau(z, car, v, cut); } finally { aplicant = false; }
  }
  const u16 = (v) => max(0, min(65535, round(v)));
  return horda;
}
