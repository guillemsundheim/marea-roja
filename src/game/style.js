// Violencia y estilo: convierte los eventos del mundo en créditos, tiempo, combos y guasa.
import { RULES } from './config.js';
import { t as tr, num, dec } from '../core/i18n.js';
import { phrase, kindDeck } from './phrases.js';
import { JOC } from '../core/mapas/joc.js';

/** Mapas con muchedumbres (JOC.tope): lo que pasa de ahi en un mismo golpe se paga a tanto alzado y sin eslabon; si no, una cohorte vale mas que la carrera. */
const TOPE = JOC.tope;

/** Los que van en grupo por medio de la calzada: arrollar a `n` en 2,8 s se paga aparte. */
const PISTA = { n: 4, bonus: 'slalomBonus', t: 3, clau: 'eslalon' }, COHORT = { n: 6, bonus: 'cohortBonus', t: 4, clau: 'cohorte', deck: 'cohort' };
const GRUP = { skier: PISTA, instructor: PISTA, beginner: PISTA, snowboarder: PISTA, sledge: PISTA, legionary: COHORT };

export function createStyle(ctx, game) {
  const { events } = ctx, elip = ctx.track?.LLOC?.elip;
  const combo = { count: 0, mult: 1, points: 0, timer: 0, window: RULES.comboWindow, label: '', best: 0 };
  const hitAt = new Map(), lastBig = new Map();
  let recent = [], air = 0, airKills = 0, airJudged = 0, drift = 0, driftIdle = 0, seaDone = new Map(), propCount = 0, killsSinceVoice = 0, now = 0, pista = [], arena = [], trenYo = -9, pasS = new Map(), cop = null;
  const trenDone = new Map();

  const say = (text, sub, style) => events.emit('announce', { text, sub, style });
  const live = () => game.state === 'race' && !game.ending;

  function reset() {
    Object.assign(combo, { count: 0, mult: 1, points: 0, timer: 0, label: '', best: 0 });
    hitAt.clear(); lastBig.clear(); trenDone.clear(); pasS.clear(); pista = []; arena = []; cop = null; trenYo = -9; seaDone = new Map(); recent = []; air = airKills = drift = driftIdle = propCount = killsSinceVoice = 0;
  }
  /** Suma un eslabón. Devuelve los créditos ya multiplicados (`cap` = tope propio del multiplicador). */
  function chain(points, label, links = 1, cap = RULES.maxMult) {
    combo.count += links; combo.mult = Math.min(RULES.maxMult, 1 + Math.floor(combo.count / 2)); combo.timer = combo.window; combo.label = label;
    combo.best = Math.max(combo.best, combo.count);
    const got = Math.round((points * Math.min(cap, combo.mult)) / 10) * 10; combo.points += got;
    return got;
  }
  function bank() {
    if (combo.count >= 5) {
      const bonus = Math.round((combo.count * Math.min(combo.count, TOPE?.combo ?? Infinity) * 12) / 50) * 50;
      game.addCredits(bonus, 'combo'); game.stats.comboBonus += bonus;
      events.emit('combo:end', { count: combo.count, bonus });
      if (combo.count >= 10) { game.addTime(Math.min(15, Math.floor(combo.count / 3)), 'combo'); say(tr('aviso.combo', { n: combo.count }), tr('aviso.comboSub', { n: num(bonus) }), 'big'); }
    }
    combo.count = 0; combo.mult = 1; combo.points = 0; combo.timer = 0; combo.label = '';
  }

  function slipOf(v) { if (v.drift !== undefined && grounded(v)) return v.drift; // vehicles ya mide el derrape
    let s = 0, n = 0; for (const w of v.wheels ?? []) if (w.contact) { s += w.slip ?? 0; n++; } return n ? s / n : 0; }
  const grounded = (v) => !(v.airTime > 0.12);

  events.on('zombie:killed', (e) => {
    if (e.car && !e.car.isPlayer) return;
    const v = ctx.vehicles?.player; if (!live() || !v) return;
    if (!e.car && !e.byPlayer) return;
    game.zombiesKilled++; game.stats.kills++;
    if (e.sec) { const got = e.points || RULES.killBase; game.addCredits(got, 'atropello'); game.stats.killCredits += got; game.addTime(0.4 * game.diff.kill, 'atropello'); return; } // los que caen de lo alto del castell: el derrumbe se cobra aparte, y en cadena valdrian una fortuna
    recent.push(now); recent = recent.filter((t) => now - t < 0.55);
    const kmh = Math.abs(v.speedKmh ?? 0), n = recent.length, kd = kindDeck(e.kind), sub = [];
    const zs = ctx.zombies, left = zs?.total ? 1 - (zs.alive ?? zs.total) / zs.total : 0; // cuantos menos quedan, más tiempo da cada uno: el exterminio tiene que salir a cuenta
    let pts = e.points || RULES.killBase, t = 1.5 + 2.5 * Math.min(1, left / 0.7), deck = null, tag = 'atropello';
    if (!grounded(v)) { pts += 250; t += 3; airKills++; deck = 'air'; tag = 'enVuelo'; game.stats.airKills++; }
    else if (game.has('gigante')) { deck = 'giant'; tag = 'pisoton'; }
    else if (game.has('congelados')) { deck = 'frozen'; tag = 'granizado'; pts += 40; }
    else if (v.speed < -2.5) { pts += 150; t += 1; deck = 'reverse'; tag = 'reves'; }
    else if (slipOf(v) > 0.45 && kmh > 35) { pts += 120; t += 1; deck = 'drift'; tag = 'deLado'; }
    else if (v.controls?.nitro && (v.nitro ?? 0) > 0) { pts += 60; deck = 'nitro'; tag = 'nitro'; }
    else if (kmh > 165) { pts += 100; deck = 'fast'; tag = 'fondo'; }
    else if (v.inWater) { pts += 60; deck = 'wet'; tag = 'remojo'; }
    else if (kmh < 22) deck = 'slow';
    if (n >= 2) { pts += 60 * n; deck = n === 2 ? 'two' : n === 3 ? 'three' : 'many'; tag = n === 2 ? 'doble' : n === 3 ? 'triple' : 'multiple'; }
    if (!deck && kd && Math.random() < 0.7) deck = kd;
    const pila = !!TOPE && n > TOPE.cop; if (pila) { pts = e.points || RULES.killBase; t = 0.4; combo.timer = combo.window; }
    const got = pila ? pts : chain(pts, tr('golpe.' + tag, { n })); game.addCredits(got, 'atropello'); game.addTime(t * game.diff.kill, 'atropello');
    if (TOPE) { cop ??= { n: 0, suma: 0, fila: 0, grup: null, dit: false }; cop.n++; cop.suma += got; cop.t = now; if (GRUP[kd]) cop.fila++; }
    game.stats.killCredits += got;
    killsSinceVoice++;
    if (combo.mult > 1) sub.push(`×${combo.mult}`); sub.push(`+${num(got)}`);
    // las situaciones especiales siempre se cantan; el atropello corriente, uno de cada tres
    if (cop?.n >= 3) killsSinceVoice = 0; // el golpe gordo se canta entero, al acabar
    else if (deck || killsSinceVoice >= 3 || combo.count === 1) { killsSinceVoice = 0; say(phrase(deck ?? 'kill'), sub.join('  '), n >= 3 || deck === 'air' ? 'big' : 'kill'); }
    if (game.has('explosivos') && e.position) game.powerups.fuse(e.position);
    // media pista de esqui o media cohorte por delante, en menos de tres segundos
    const G = GRUP[kd]; if (G && grounded(v)) {
      pista.push(now); pista = pista.filter((q) => now - q < 2.8);
      if (pista.length >= G.n) { pista = []; const ex = chain(RULES[G.bonus], tr('golpe.' + G.clau, { n: G.n }), 2); game.addCredits(ex, G.clau); game.addTime(G.t, G.clau); game.stats.styleCredits += ex; const de = tr('aviso.' + G.clau, { n: G.n }); if (cop) { cop.grup = G; cop.suma += ex; } else if (G.deck) say(phrase(G.deck), `${de}  +${num(ex)}`, 'big'); else say(de, `+${num(ex)}`, 'big'); }
    }
    // tres en la arena del anfiteatro sin salir de ella, como mandan los clasicos
    if (elip && e.position && Math.abs(e.position.x) < 40 && Math.abs(e.position.z) < 40 && elip(e.position.x, e.position.z).d < 0) {
      arena.push(now); arena = arena.filter((q) => now - q < 6);
      if (arena.length >= 3) { arena = []; const ex = chain(RULES.arenaBonus, tr('golpe.arena'), 2); game.addCredits(ex, 'arena'); game.addTime(4, 'arena'); game.stats.styleCredits += ex; say(phrase('arena'), `${tr('aviso.arena', { n: 3 })}  +${num(ex)}`, 'big'); }
    }
  });

  // el castell que se viene abajo entero: los que caen ya se cobran uno a uno; esto es por el estropicio
  events.on('castell:cau', ({ car, n }) => {
    if (!live() || !car?.isPlayer) return; if (TOPE) (cop ??= { n: 0, suma: 0, fila: 0, grup: null, t: now }).dit = true; const got = chain(RULES.castellBonus, tr('golpe.castell'), 3); game.addCredits(got, 'castell'); game.addTime(8, 'castell'); game.stats.styleCredits += got;
    say(phrase('castell'), `${tr('aviso.castell', { n })}  +${num(got)}`, 'big'); game.slowmo(0.35, 1);
  });

  // El tren: a quien le empujas contra el le paga el cremallera; a ti solo te da un disgusto
  const cremallera = (c) => {
    if (c.isPlayer) { if (now - trenYo > 6) { trenYo = now; say(phrase('trainMe'), '', 'bad'); } return; }
    const mio = now - (hitAt.get(c) ?? -99) < 5 || (c.lastHitBy?.isPlayer && ctx.time.t - c.lastHitT < 5); if (!mio || now - (trenDone.get(c) ?? -99) < 10) return;
    trenDone.set(c, now); const got = chain(RULES.trainBonus, tr('golpe.tren'), 3); game.addCredits(got, 'tren'); game.addTime(12, 'tren'); game.stats.crashCredits += got;
    say(phrase('train'), `${tr('aviso.tren', { piloto: c.name })}  +${num(got)}`, 'big'); game.slowmo(0.35, 1);
  };
  events.on('tren:prensa', ({ car }) => { if (car && live()) cremallera(car); });

  events.on('impact', (e) => {
    if (!live()) return;
    if (e.kind === 'tren') { if (e.car && !e.scrape && ((e.impulse ?? 0) * 1000) / (e.car.def?.mass ?? 1300) > 2) cremallera(e.car); return; }
    const me = ctx.vehicles?.player; if (!me || e.kind !== 'car' || !e.otherCar) return;
    const rival = e.car === me ? e.otherCar : e.otherCar === me ? e.car : null; if (!rival || rival.isPlayer) return;
    const force = e.impulse ?? 0; if (force < 1.5) return;
    hitAt.set(rival, now);
    game.powerups.onRivalHit(me, rival, e);
    if (rival.wrecked || now - (lastBig.get(rival) ?? -9) < 0.8) return;
    if (force < 3) return;
    lastBig.set(rival, now);
    const big = force > 14 || (e.relSpeed ?? 0) > 24, flying = !grounded(me);
    const got = chain(RULES.crashBase + Math.min(900, force * 45) + (flying ? 400 : 0), tr(flying ? 'golpe.aereo' : big ? 'golpe.golpazo' : 'golpe.golpe'), big ? 2 : 1);
    game.addCredits(got, 'golpe'); game.stats.crashCredits += got; game.stats.crashes++;
    game.addTime(Math.min(8, 1.5 + force * 0.3) * game.diff.crash, 'golpe');
    say(phrase(flying ? 'crashAir' : big ? 'crashBig' : 'crash'), `${combo.mult > 1 ? `×${combo.mult}  ` : ''}+${num(got)}`, 'crash');
    if (big && force > 26) game.slowmo(0.45, 0.5);
  });

  events.on('car:wrecked', ({ car, by }) => {
    if (!car || (game.state !== 'race' && !game.corriendo)) return;
    if (car.isPlayer) { game.onPlayerWrecked(by); return; }
    const mine = by?.isPlayer || (!car.remot && now - (hitAt.get(car) ?? -99) < 6);
    game.stats.rivalsDown++;
    if (!mine) { if (!game.ending) say(tr('aviso.sinCoche', { piloto: car.name }), tr('aviso.sinCocheSub'), 'info'); return; }
    if (game.ending) return;
    game.wrecks++; const got = chain(RULES.wreckBonus, tr('golpe.desguace'), 4); game.addCredits(got, 'desguace'); game.stats.wreckCredits += got; game.addTime(RULES.wreckTime, 'desguace');
    say(tr('aviso.desguace', { piloto: car.name }), tr(`coche.${car.id}.desguace`), 'big'); game.slowmo(0.28, 1.5); game.unlock(car.id);
  });

  events.on('car:part', ({ car }) => { if (!live() || !car || car.isPlayer) return; if (now - (hitAt.get(car) ?? -99) < 2.5) { const got = chain(RULES.partBonus, tr('golpe.pieza'), 0); game.addCredits(got, 'pieza'); } });

  events.on('prop:broken', ({ car, kind }) => {
    if (!live() || !car?.isPlayer) return;
    propCount++; const got = chain(30, tr('golpe.destrozo'), propCount % 3 === 0 ? 1 : 0, RULES.maxPropMult); game.addCredits(got, 'destrozo'); game.stats.props++;
    if (propCount % 12 === 0) say(phrase('prop'), tr('aviso.cosasRotas', { n: propCount }), 'info');
  });

  // Montana: echar a un rival al vacio paga lo mismo que echarlo al mar; si el que cae eres tu, pagas la grua y el vuelo no cuenta
  events.on('car:fell', ({ car, by, agua }) => {
    if (!live()) return;
    if (car.isPlayer) {
      air = airKills = drift = 0; const cost = Math.min(game.credits, RULES.recoverCost); game.addCredits(-cost, 'grúa');
      say(phrase(agua ? 'sea' : 'caida'), cost ? tr('aviso.gruaSub', { coste: num(cost) }) : tr('aviso.gruaGratis'), 'bad'); return;
    }
    if (agua) return; // el chapuzon ya se ha cobrado al tocar el agua
    if (!by?.isPlayer && now - (hitAt.get(car) ?? -99) > 6) return;
    const got = chain(RULES.seaBonus, tr('golpe.abismo'), 3); game.addCredits(got, 'abismo'); game.addTime(12, 'abismo'); game.stats.crashCredits += got;
    say(phrase('abismo'), `${tr('aviso.despenado', { piloto: car.name })}  +${num(got)}`, 'big'); game.slowmo(0.4, 0.9);
  });

  /** Un golpe de gentio se canta una sola vez, con cuantos y con todo lo que ha dado: uno a uno llenarian la cola de avisos y taparian el de la cohorte. */
  function cantaCop() {
    const { n, suma, fila, grup, dit } = cop; cop = null; if (!grup && (dit || n < 3)) return; // el castell ya ha dicho lo suyo
    const total = `+${num(suma)}`; if (grup) { const de = tr('aviso.' + grup.clau, { n: Math.max(fila, grup.n) }); say(grup.deck ? phrase(grup.deck) : de, grup.deck ? `${de}  ${total}` : total, 'big'); } else say(phrase(n === 3 ? 'three' : 'many'), `${tr(n === 3 ? 'golpe.triple' : 'golpe.multiple', { n })}  ${total}`, 'big');
  }

  /** Por frame: vuelo, derrape, empujones al mar y caducidad del combo. */
  function update(dt) {
    now += dt; const v = ctx.vehicles?.player; if (!v || !live()) return;
    if (cop && now - cop.t > 0.4) cantaCop();
    if (combo.timer > 0 && (combo.timer -= dt) <= 0) bank();
    // vuelo; si acaba muy por debajo de la carretera no se cobra hasta volver a pisarla: por despeñarse no se paga
    const sunk = v.below > 4;
    if (v.airTime > 0.05) air = Math.max(air, v.airTime);
    else if (air > 0 && !sunk) {
      if (air > 0.95 && !v.inWater && Math.abs(v.speed ?? 0) > 4) {
        const tier = air > 2.6 ? 3 : air > 1.6 ? 2 : 1, got = chain([0, 200, 600, 1500][tier], tr('golpe.vuelo'), tier);
        game.addCredits(got, 'vuelo'); game.addTime(tier * 2, 'vuelo'); game.stats.styleCredits += got; game.stats.bestAir = Math.max(game.stats.bestAir, air);
        say(phrase('air' + tier), `${tr('aviso.enAire', { s: dec(air, 1) })}  +${num(got)}`, tier === 3 ? 'big' : 'info');
        if (airKills) { const ex = chain(400 * airKills, tr('golpe.blando')); game.addCredits(ex, 'vuelo'); say(tr('aviso.blando'), `${tr(airKills > 1 ? 'aviso.colchonetas' : 'aviso.colchoneta', { n: airKills })}  +${num(ex)}`, 'big'); }
      }
      air = 0; airKills = 0;
    }
    if (air > 2 && airJudged < 1 && !sunk) { airJudged = 1; game.slowmo(0.4, 0.9); }
    if (air === 0) airJudged = 0;
    // derrape largo (metros recorridos de lado)
    const sp = Math.abs(v.speed ?? 0), sliding = grounded(v) && sp > 9 && slipOf(v) > 0.25;
    if (sliding) { drift += sp * dt; driftIdle = 0; }
    else if (drift > 0 && (driftIdle += dt) > 0.5) { // un derrape con freno de mano a 100 km/h da entre 13 y 35 m
      if (drift > 16) { const far = drift > 42, got = chain(drift * 6, tr('golpe.derrape'), far ? 2 : 1); game.addCredits(got, 'derrape'); game.addTime(far ? 4 : 2, 'derrape'); game.stats.styleCredits += got; game.stats.bestDrift = Math.max(game.stats.bestDrift, drift); say(phrase(far ? 'drift2' : 'drift1'), `${tr('aviso.deLado', { m: Math.round(drift) })}  +${num(got)}`, 'info'); }
      drift = 0;
    }
    // pasar por delante del tren con segundo y medio de margen o menos
    for (const p of ctx.props?.passos ?? []) {
      const l = v.trackPos.s - p.s, was = pasS.get(p); pasS.set(p, l); if (was === undefined || was > 0 || l <= 0 || l > 30 || was < -30) continue;
      if (p.tIn > 0.05 && p.tIn < 1.5 && v.speed > 12 && grounded(v)) { const got = chain(RULES.dareBonus, tr('golpe.barrera'), 2); game.addCredits(got, 'barrera'); game.addTime(4, 'barrera'); game.stats.styleCredits += got; say(tr('aviso.barrera'), `${tr('aviso.barreraSub', { s: dec(p.tIn, 1) })}  +${num(got)}`, 'big'); }
    }
    // rivales al mar
    for (const r of ctx.vehicles.list) {
      if (r.isPlayer) continue;
      const last = seaDone.get(r) ?? -99;
      if (!r.inWater) continue;
      seaDone.set(r, now); if (now - last < 8) continue; // mientras siga a remojo no vuelve a contar
      if (now - (hitAt.get(r) ?? -99) < 5) { const got = chain(RULES.seaBonus, tr('golpe.agua'), 3); game.addCredits(got, 'mar'); game.addTime(12, 'mar'); game.stats.crashCredits += got; say(phrase('sea'), `${tr('aviso.bano', { piloto: r.name })}  +${num(got)}`, 'big'); game.slowmo(0.4, 0.9); }
    }
  }
  return { combo, reset, update, bank, say, get drift() { return drift; }, markHit: (v) => hitAt.set(v, now) };
}
