// Reglas de la partida: estados, reloj, créditos, vueltas, victoria y derrota. La violencia se puntúa en style.js.
import { CAR_DEFS, carDef } from '../vehicle/carDefs.js';
import { difficulty, DIFFICULTIES, LAP_OPTIONS, RULES, paints } from './config.js';
import { phrase } from './phrases.js';
import { t, num, dec, ordinal, setLang } from '../core/i18n.js';
import { showCrash } from '../core/crash.js';
import { createProgress } from './progress.js';
import { createStyle } from './style.js';
import { createPowerups } from './powerups.js';
import { createShowroom } from './showroom.js';
import { loadSave, writeSave } from './storage.js';
import { loadFont } from '../ui/font.js';
import { MAPA, MAPAS, RESCATE, recargar, vieneDeElegir } from '../core/mapa.js';

const newStats = () => ({ kills: 0, killCredits: 0, crashes: 0, crashCredits: 0, wreckCredits: 0, styleCredits: 0, comboBonus: 0, airKills: 0, props: 0, pickups: 0, rivalsDown: 0, bestAir: 0, bestDrift: 0, topSpeed: 0, spent: 0 });

export async function createGame(ctx) {
  await loadFont(); // los bidones llevan texto serigrafiado con ella
  const { events, params } = ctx, save = loadSave();
  const progress = createProgress(ctx), standings = [];
  let count = null, slow = null, scale = 1, sortT = 0, endT = 0, posSeen = 0, posT = 0, lowTick = 99, booted = false, perfect = 0, raceId = 0, leftSaid = 0, lastGrid = null;

  const game = {
    state: 'menu', loading: false, ending: false, timeLeft: 0, elapsed: 0, lap: 0, laps: 3, position: 1, credits: 0, zombiesKilled: 0, wrecks: 0, result: null, repairRate: 1,
    standings, effects: [], stats: newStats(), diff: difficulty('normal'), save, revive: null, countdown: null, lastRace: null, wrongWay: false,
    DIFFICULTIES, LAP_OPTIONS, CAR_DEFS, RULES, paints,

    // ------------------------------------------------------------ marcador
    has: (id) => powerups.active.has(id),
    addCredits(n, reason) { n = Math.round(n); if (!n) return; this.credits = Math.max(0, this.credits + n); if (n < 0) this.stats.spent -= n; events.emit('credits', { amount: n, total: this.credits, reason }); },
    addTime(n, reason) { if (this.ending || this.state !== 'race' || ctx.net) return; this.timeLeft = Math.min(RULES.maxTime, Math.max(0, this.timeLeft + n)); events.emit('time', { amount: n, reason }); },
    /** Cámara lenta: baja a `to` y vuelve sola tras `secs` segundos reales. */
    slowmo(to, secs) { if (ctx.net) return; if (!slow || to <= slow.to) slow = { to, t: Math.max(secs, slow?.t ?? 0) }; },
    repairCost() { const v = ctx.vehicles?.player; return v ? Math.max(0, Math.ceil(((1 - (v.hp ?? 1)) * RULES.repairFull * this.diff.repair * this.repairRate) / 10) * 10) : 0; },
    /** El chapista sube la tarifa según lo que ya haya arreglado (da igual a trozos que de una vez). */
    raiseRate(damage) { this.repairRate *= RULES.repairRise ** Math.max(0, damage); },
    get player() { return ctx.vehicles?.player ?? null; },

    // ------------------------------------------------------------ garaje
    isUnlocked: (id) => carDef(id)?.playable || save.unlocked.includes(id),
    unlock(id) { if (ctx.net) return; save.totals.wrecks++; if (!this.isUnlocked(id)) { save.unlocked.push(id); this.stats.unlocked = [...(this.stats.unlocked ?? []), id]; } writeSave(save); },
    selectCar(id) { if (!this.isUnlocked(id)) return false; save.garage.car = id; showroom.show(id); writeSave(save); ctx.net?.canvia(); return true; },
    setPaint(i) { save.garage.paint[save.garage.car] = i; showroom.paint(); writeSave(save); ctx.net?.canvia(); },
    paintOf(id) { const list = paints(carDef(id)); return list[save.garage.paint[id] ?? 0] ?? list[0]; },
    setOption(k, v) { save.garage[k] = v; writeSave(save); if (k !== 'map') ctx.net?.canvia(); },
    /** Marcas de cada mapa. Las de Sitges van sueltas en save.records, como cuando era el unico. */
    recordsOf: (id) => (id === MAPAS[0] ? save.records : (save.records[id] ??= {})),
    /** El mapa se decide al cargar la pagina: se guarda, sube la marea, se recarga y se vuelve derecho al garaje. */
    elegirMapa(id) { this.setOption('map', id); if (id === MAPA) return this.toGarage(); ctx.net?.mapa(id); raceId++; this.loading = true; setTimeout(recargar, 620, id); },
    setSetting(k, v) { save.settings[k] = v; writeSave(save); applySettings(k); if (k === 'lang') relabel(v); },

    // ------------------------------------------------------------ estados
    toMenu() { raceId++; this.loading = false; clearRace(); ctx.vehicles?.clear?.(); setState('menu'); },
    toGarage() { if (this.state === 'garage' && !this.loading) return; raceId++; this.loading = false; clearRace(); ctx.vehicles?.clear?.(); setState('garage'); if (!this.isUnlocked(save.garage.car)) save.garage.car = 'tiburon'; showroom.show(save.garage.car); },
    /** Rivales de una carrera nueva, en orden de parrilla: al azar, pero con hueco fijo para los coches que aun no son tuyos, que solo se ganan destrozandolos. */
    pickRivals(carId) {
      const all = CAR_DEFS.filter((d) => d.id !== carId).map((d) => d.id), shuffle = (l) => l.map((d) => [Math.random(), d]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
      const ask = (params.get('contra') ?? '').split(',').filter((d) => all.includes(d)), must = shuffle(all.filter((d) => !this.isUnlocked(d))).slice(0, RULES.lockedRivals); // ?contra=cepo,ola: para pruebas
      return shuffle([...new Set([...ask, ...must, ...shuffle(all)])].slice(0, RULES.rivals));
    },
    async startRace(o = {}) {
      const id = ++raceId, g = save.garage;
      const cfg = { carId: o.carId ?? g.car, difficulty: o.difficulty ?? g.difficulty, laps: o.laps ?? g.laps, rivals: o.rivals };
      if (!carDef(cfg.carId)) cfg.carId = 'tiburon';
      if (ctx.net && !o.xarxa) { raceId--; this.lastRace = cfg; ctx.net.llest({ ...cfg, pintura: this.paintOf(cfg.carId).slice(0, 2) }); return; } // en una sala se corre cuando estan todos
      cfg.rivals ??= this.pickRivals(cfg.carId);
      this.loading = true; clearRace();
      if (!o.instant) await new Promise((r) => setTimeout(r, 620)); // la marea tapa la pantalla antes de cambiar de escena
      if (id !== raceId) return;
      this.lastRace = cfg; this.diff = difficulty(cfg.difficulty); this.laps = Math.max(1, Math.min(20, cfg.laps | 0));
      showroom.hide();
      ctx.vehicles?.clear?.(); ctx.zombies?.reset?.(o.xarxa ? ctx.net?.horda : null);
      const rivals = cfg.rivals.map(carDef), slot = this.diff.slot, spawns = [];
      for (const [i, j] of (o.xarxa ?? []).entries()) { const p = ctx.track.gridSlot(i); spawns.push(ctx.vehicles.spawn(j.cotxe, { isPlayer: j.jo, ai: false, x: p.x, z: p.z, heading: p.heading, name: j.jo ? t('aviso.tu') : j.nom }).then((v) => { if (v) { v.lloc = j.lloc; if (!j.jo) { v.remot = v.manual = true; v.model.setPaint?.(...j.pintura); } } })); }
      if (!o.xarxa) for (let i = 0, k = 0; i <= rivals.length; i++) {
        const p = ctx.track.gridSlot(i), mine = i === slot, d = mine ? carDef(cfg.carId) : rivals[k++];
        spawns.push(ctx.vehicles?.spawn?.(d.id, { isPlayer: mine, x: p.x, z: p.z, heading: p.heading, name: mine ? t('aviso.tu') : d.driver }));
      }
      try { await Promise.all(spawns); } catch (e) {
        console.error('[game] no se pueden colocar los coches', e);
        if (o.xarxa) { if (id === raceId) ctx.net?.falla(); return; }
        // sin cobertura para bajar rivales nuevos: se repite la ultima parrilla, que ya esta en memoria
        if (id === raceId && lastGrid && !o.again) return this.startRace({ ...cfg, rivals: lastGrid.filter((d) => d !== cfg.carId).slice(0, RULES.rivals), skipCount: o.skipCount, instant: true, again: true });
        if (id === raceId) { ctx.paused = true; showCrash(ctx, t('fallo.titulo'), t('fallo.red')); } return;
      }
      if (id !== raceId) return;
      if (!o.xarxa) lastGrid = [cfg.carId, ...cfg.rivals];
      const [c1, c2] = this.paintOf(cfg.carId); this.player?.model?.setPaint?.(c1, c2);
      for (const v of ctx.vehicles?.list ?? []) {
        progress.init(v); v.freeze?.(true);
        if (v.ai) { v.ai.difficulty = this.diff.ai; v.ai.aggression = Math.min(1, Math.max(0, (v.ai.aggression ?? 0.5) + (this.diff.aggression - 0.55) * 0.8)); } // cada piloto conserva su genio
      }
      Object.assign(this, { timeLeft: this.diff.time, elapsed: 0, lap: 1, credits: this.diff.credits, zombiesKilled: 0, wrecks: 0, result: null, ending: false, revive: null, repairRate: 1, wrongWay: false, stats: newStats(), rivalsTotal: rivals.length });
      style.reset(); powerups.reset(); progress.sort(ctx.vehicles?.list ?? [], standings); this.position = this.player?.race?.position ?? 1;
      posSeen = this.position; lowTick = 99; leftSaid = 0; perfect = 0;
      save.totals.races++; writeSave(save);
      this.loading = false; count = o.skipCount ? { n: 1, t: 0 } : { n: 4, t: 0.9 }; this.countdown = null;
      this.state = 'loading'; // carrera nueva aunque se venga de la pausa: que nadie lo tome por reanudar
      events.emit('race:reset', { carId: cfg.carId, laps: this.laps });
      setState('countdown');
      if (ctx.camRig) { ctx.camRig.target = this.player; ctx.camRig.setMode?.('chase'); ctx.camRig.cut?.(); }
    },
    restart() { const o = { ...this.lastRace }; if (this.state === 'results') delete o.rivals; return this.startRace(o); }, // reiniciar repite rivales; otra carrera los cambia
    /** quiero: lo ha pedido el jugador. En una sala nadie puede parar la carrera de los demas: solo se abre el menu, y nunca solo. */
    pause(on = !ctx.paused, quiero = false) {
      if (on && (!['race', 'countdown'].includes(this.state) || (ctx.net && !quiero))) return;
      if (!on && this.state !== 'paused') return;
      ctx.paused = on && !ctx.net; if (on) { this.beforePause = this.state; setState('paused'); } else setState(this.beforePause ?? 'race');
    },

    // ------------------------------------------------------------ avería total
    onPlayerWrecked() {
      if (this.ending || this.revive) return;
      if (ctx.net) { this.revive = { t: 5, cost: 0 }; events.emit('announce', { text: t('hud.destrozado'), style: 'bad', revive: true }); return; }
      const cost = Math.round((RULES.reviveCost * this.diff.repair * this.repairRate) / 100) * 100;
      this.slowmo(0.25, 1.6);
      if (this.credits >= cost) { this.revive = { t: RULES.reviveWindow, cost }; events.emit('announce', { text: t('hud.destrozado'), style: 'bad', revive: true }); } // el HUD lo canta con su propio cartel
      else finish('derrota', 'desguace');
    },
  };
  /** La sala ha dicho en que puesto se ha llegado; 0: no se ha podido saber. */
  game.arribaXarxa = (puesto) => { if (puesto) game.position = puesto; finish(puesto === 1 ? 'vueltas' : 'derrota', puesto === 1 ? 'vueltas' : puesto ? 'puesto' : 'solo'); };
  game.alDia = (v, n) => progress.alDia(v, n);
  /** En una sala, con el menu de pausa abierto la carrera sigue. */
  Object.defineProperty(game, 'corriendo', { get: () => game.state === 'race' || (!!ctx.net && game.state === 'paused' && game.beforePause === 'race') });
  const style = createStyle(ctx, game), powerups = createPowerups(ctx, game), showroom = createShowroom(ctx, game);
  game.style = style; game.powerups = powerups; game.combo = style.combo; game.showroom = showroom;

  function setState(to) {
    const from = game.state; if (from === to) return;
    game.state = to; events.emit('game:state', { from, to });
    const cam = ctx.camRig; if (!cam) return;
    if (to === 'menu') { cam.target = null; cam.setMode?.('cinematic'); cam.cut?.(); }
    if (to === 'garage') cam.setMode?.('garage');
    if (to === 'results') { cam.target = game.player; cam.setMode?.('orbit'); }
  }
  function clearRace() { ctx.paused = false; slow = null; scale = 1; ctx.time.scale = 1; count = null; game.ending = false; game.revive = null; game.countdown = null; powerups.clearEffects(); if (ctx.render?.effects) Object.assign(ctx.render.effects, { damage: 0, flash: 0 }); }
  /** Cambio de lengua en caliente: bidones, nombre del jugador y, por el evento, la interfaz. */
  function relabel(l) {
    if (!setLang(l)) return;
    powerups.drums.relabel(); if (game.player) game.player.name = t('aviso.tu');
    events.emit('lang', { lang: l });
  }
  function applySettings(k) {
    const s = save.settings;
    if ((!k || k === 'quality') && s.quality && ctx.render?.setQuality && ctx.render.quality !== s.quality && !(params.has('quality') || params.has('q'))) ctx.render.setQuality(s.quality);
    if (!k || ['master', 'music', 'sfx'].includes(k)) ctx.audio?.setVolume?.({ master: s.master, music: s.music, sfx: s.sfx });
  }

  // ---------------------------------------------------------------- final de carrera
  function finish(result, reason) {
    if (game.ending || game.state === 'results') return;
    if (ctx.net && game.player?.race?.finishTime) game.elapsed = game.player.race.finishTime; // la sala tarda un momento en contestar
    style.bank(); game.ending = true; endT = 3.2; game.revive = null; game.slowmo(0.3, 1.8);
    const st = game.stats, end = t('final.' + (result === 'derrota' ? reason : result)), win = result !== 'derrota', r = game.player?.race;
    if (win) { save.totals.wins++; const prize = Math.round((5000 * game.diff.pay * Math.max(1, game.laps * 0.6)) / 100) * 100; st.prize = prize; game.credits += prize; }
    save.totals.kills += st.kills;
    const book = ctx.net ? {} : game.recordsOf(MAPA), key = `${game.diff.id}-${game.laps}`, rec = book[key] ?? {}, news = {};
    if (result === 'vueltas' && (!rec.time || game.elapsed < rec.time)) { rec.time = game.elapsed; news.time = true; }
    if (r?.bestLap && (!book.lap || r.bestLap < book.lap)) { book.lap = r.bestLap; news.lap = true; }
    if (game.credits > (rec.credits ?? 0)) { rec.credits = game.credits; news.credits = true; }
    if (ctx.net) for (const k in news) delete news[k]; // en una sala no hay marcas: ni se guardan ni se cantan
    book[key] = rec; writeSave(save);
    game.result = {
      result, reason, win, title: end.title, phrase: end.lines[(Math.random() * end.lines.length) | 0], position: game.position, elapsed: game.elapsed, bestLap: r?.bestLap ?? 0, stats: st,
      record: rec, lapRecord: (ctx.net ? game.recordsOf(MAPA) : book).lap ?? 0, news, difficulty: t(`dificultad.${game.diff.id}.nombre`), laps: game.laps, lapsDone: Math.max(0, (r?.lap ?? 1) - 1), credits: game.credits, combo: style.combo.best,
      zombies: { killed: game.zombiesKilled, total: ctx.zombies?.total ?? 0 }, rivals: { down: st.rivalsDown, total: game.rivalsTotal, mine: game.wrecks }, unlocked: st.unlocked ?? [],
    };
    events.emit('announce', { text: end.title, sub: reason === 'solo' ? '' : t(win ? 'aviso.ganado' : 'aviso.perdido'), style: win ? 'big' : 'bad', final: true });
    events.emit('race:end', { result, reason });
  }

  function onPass(v, i, skipped) {
    const r = v.race, me = v.isPlayer; if (r.finished) return; // sigue rodando, pero su carrera ya está cerrada
    if (i === 0) {
      const time = game.elapsed - r.lapStart;
      if (r.lap > 0) {
        r.lapTimes.push(time); const best = !r.bestLap || time < r.bestLap; if (best) r.bestLap = time;
        events.emit('race:lap', { car: v, lap: r.lap, time });
        if (r.lap >= game.laps) { r.lap++; r.finished = true; r.finishTime = game.elapsed; lapsDone(v); return; }
        if (me) {
          game.addTime(RULES.lapTime, 'vuelta'); game.addCredits(500, 'vuelta');
          const last = r.lap + 1 === game.laps;
          events.emit('announce', { text: last ? t('aviso.ultima') : t('aviso.vuelta', { n: r.lap + 1 }), sub: best && r.lapTimes.length > 1 ? t('aviso.mejorVuelta', { tiempo: fmt(time) }) : fmt(time), style: 'big' });
        }
      }
      r.lap++; r.lapStart = game.elapsed; if (me) game.lap = r.lap;
      if (r.passed === 1) return; // la salida no da tiempo
    }
    if (skipped) { if (me) events.emit('announce', { text: t('aviso.atajo'), sub: t('aviso.atajoSub'), style: 'info' }); return; }
    const bonus = me ? (i === 0 ? RULES.lapTime : game.diff.checkpoint) : 0;
    events.emit('race:checkpoint', { car: v, index: i, bonus });
    if (me && i !== 0) game.addTime(bonus, 'control');
  }
  const onMiss = (v) => { if (v.isPlayer) events.emit('announce', { text: t('aviso.saltado'), sub: t(ctx.input.tactil ? 'aviso.saltadoToca' : 'aviso.saltadoSub'), style: 'bad' }); };
  function lapsDone(v) {
    if (ctx.net) { if (v.isPlayer) ctx.net.meta(); return; } // el orden de llegada lo da la sala
    if (v.isPlayer) { progress.sort(ctx.vehicles.list, standings); game.position = v.race.position; const first = !ctx.vehicles.list.some((o) => o !== v && o.race?.finished && !o.wrecked); finish(first ? 'vueltas' : 'derrota', first ? 'vueltas' : 'puesto'); }
    else if (!game.ending) {
      const n = ctx.vehicles.list.filter((o) => o.race?.finished && !o.wrecked).length; // el primero avisa a lo grande; los demás, de pasada
      events.emit('announce', n > 1 ? { text: t('aviso.tambien', { piloto: v.name }), sub: t('aviso.tambienSub', { n }), style: 'info' } : { text: t('aviso.termina', { piloto: v.name }), sub: t('aviso.terminaSub'), style: 'bad' });
    }
  }

  // ---------------------------------------------------------------- acciones
  events.on('action:pause', () => { if (['race', 'countdown'].includes(game.state) && !game.ending) game.pause(true, true); });
  events.on('action:repair', () => {
    if (game.state !== 'race' || game.ending) return; const v = game.player; if (!v) return;
    if (game.revive) { pay(); return; }
    const full = game.repairCost(); if (full < 20) return;
    if (game.credits < 50) { events.emit('announce', { text: t('aviso.blanca'), sub: t('aviso.blancaSub'), style: 'bad' }); return; }
    const cost = Math.min(full, game.credits), f = cost / full;
    game.addCredits(-cost, 'reparación'); game.raiseRate((1 - (v.hp ?? 1)) * f); v.repair?.(f);
    events.emit('announce', { text: t(f < 1 ? 'aviso.cinta' : 'aviso.chapa'), sub: t('aviso.chapaSub', { coste: num(cost) }), style: 'info' });
  });
  function pay() {
    const v = game.player, c = game.revive.cost; game.revive = null; game.addCredits(-c, 'reparación'); game.raiseRate(1);
    v.repair?.(1); if (v.wrecked) v.wrecked = false; v.recover?.();
    events.emit('announce', { text: t('aviso.resucitado'), sub: t('aviso.resucitadoSub'), style: 'big' });
  }
  events.on('action:confirm', () => { if (game.state === 'race' && game.revive) pay(); });
  events.on('action:recover', () => {
    if (game.state !== 'race' || game.ending || game.revive || !game.player) return;
    const cost = Math.min(game.credits, RULES.recoverCost); game.addCredits(-cost, 'grúa'); game.player.recover?.();
    events.emit('announce', { text: t('aviso.grua'), sub: cost ? t('aviso.gruaSub', { coste: num(cost) }) : t('aviso.gruaGratis'), style: 'info' });
  });

  // Filtro de entrada: sensibilidad, bloqueos y potenciadores que tocan los mandos.
  const rawInput = ctx.input.update;
  ctx.input.update = function () {
    rawInput.call(this); const s = this.state;
    s.steer *= Math.min(1, save.settings.steer); if (save.settings.steer > 1 && s.steer) s.steer = Math.sign(s.steer) * Math.min(1, Math.abs(s.steer) ** (1 / save.settings.steer));
    game.rawThrottle = s.throttle;
    if (game.state === 'countdown') s.steer = s.nitro = 0; // parado, pero se puede dar gas
    else if (game.state !== 'race' || game.revive) { s.throttle = s.brake = s.steer = s.nitro = 0; s.handbrake = game.state === 'race' ? 0 : 1; }
    else if (game.ending) { s.throttle = s.nitro = 0; s.brake = 0.25; s.handbrake = 0; }
    else powerups.filterInput(s, ctx.time.t);
  };

  function stepCountdown(dt) {
    count.t = ctx.net ? ctx.net.compte(count.n) : count.t - dt; if (game.rawThrottle > 0.5) perfect += dt; else perfect = 0;
    if (count.t > 0) return;
    count.n--; count.t = 0.95; game.countdown = count.n; events.emit('race:countdown', { n: count.n });
    if (count.n > 0) return;
    count = null; for (const v of ctx.vehicles?.list ?? []) v.freeze?.(false);
    setState('race');
    // salida perfecta: acelerar justo antes del cero
    if (perfect > 0.02 && perfect < 0.42 && game.player) { game.player.nitro = 1; game.addCredits(500, 'salida'); events.emit('announce', { text: t('aviso.salida'), sub: t('aviso.salidaSub'), style: 'big' }); }
  }

  function stepRace(dt) {
    const v = game.player, list = ctx.vehicles?.list ?? [];
    if (game.revive && v && !v.wrecked) game.revive = null; // lo ha arreglado un bidón antes de pagar
    if (ctx.net && !game.ending) game.elapsed = ctx.net.temps(); // tambien destrozado: el reloj de la sala no para
    if (game.revive) { if ((game.revive.t -= ctx.time.realDt) <= 0) { if (ctx.net) pay(); else finish('derrota', 'desguace'); } }
    else if (!game.ending) {
      if (!ctx.net) { game.elapsed += dt; game.timeLeft -= dt; }
      const c = Math.ceil(game.timeLeft); if (c !== lowTick) { if (c <= 10 && c < lowTick && c > 0) events.emit('time:low', { left: c }); lowTick = c; }
      if (game.timeLeft <= 0) { game.timeLeft = 0; finish('derrota', 'tiempo'); }
    }
    for (const o of list) progress.step(o, dt, game.ending ? undefined : onPass, game.ending ? undefined : onMiss);
    if ((sortT -= dt) <= 0) {
      sortT = 0.12; progress.sort(list, standings); if (v?.race) game.position = v.race.position;
      if (game.position !== posSeen) { if (game.position < posSeen && game.elapsed > 12 && game.elapsed - posT > 9) { posT = game.elapsed; events.emit('announce', { text: ordinal(game.position), sub: phrase('position'), style: 'info' }); } posSeen = game.position; }
    }
    if (v) { game.stats.topSpeed = Math.max(game.stats.topSpeed, Math.abs(v.speedKmh ?? 0)); game.wrongWay = !game.ending && !!v.race?.wrongWay && !v.wrecked; }
    if (game.ending || ctx.net) return;
    const rivals = list.filter((o) => !o.isPlayer);
    if (rivals.length && rivals.every((o) => o.wrecked)) { finish('destruccion', 'destruccion'); return; }
    const z = ctx.zombies;
    if (z?.total > 0) {
      if (z.alive <= 0) { finish('exterminio', 'exterminio'); return; }
      for (const n of [50, 25, 10, 5, 1]) if (z.alive <= n && z.total > n * 3 && (leftSaid === 0 || n < leftSaid)) { leftSaid = n; events.emit('announce', { text: n === 1 ? t('aviso.quedaUno') : t('aviso.quedan', { n: z.alive }), sub: t(n === 1 ? 'aviso.quedaUnoSub' : 'aviso.quedanSub'), style: 'info' }); }
    }
  }

  Object.assign(game, {
    fixedUpdate(h) { if (game.state === 'race') powerups.fixedUpdate(h); },
    update(dt) {
      const real = ctx.time.realDt || dt;
      if (!booted) {
        booted = true; applySettings(); ctx.camRig?.setMode?.('cinematic');
        if (params.has('autostart')) game.startRace({ carId: params.get('car') ?? 'tiburon', laps: +(params.get('laps') ?? 3), difficulty: params.get('diff') ?? 'normal', skipCount: params.has('skipcount'), instant: true });
        else if ((vieneDeElegir() && !RESCATE) || params.get('screen') === 'garage') game.toGarage();
      }
      // cámara lenta con entrada rápida y salida suave (en tiempo real)
      if (!ctx.paused) {
        if (slow && (slow.t -= real) <= 0) slow = null;
        const want = slow ? slow.to : 1; scale += (want - scale) * Math.min(1, real * (slow ? 14 : 4)); if (Math.abs(want - scale) < 0.01) scale = want; ctx.time.scale = scale;
      }
      if (ctx.paused) return;
      if (game.state === 'countdown' && count) stepCountdown(dt);
      else if (game.corriendo) { stepRace(dt); style.update(dt); }
      powerups.update(dt); showroom.update(real);
      if (game.ending && game.corriendo && (endT -= real) <= 0) setState('results');
      if (ctx.render?.effects && game.state === 'race') { const v = game.player; if (v) ctx.render.effects.damage = Math.max(0, 0.75 - (v.hp ?? 1)) * 1.1; }
    },
  });
  /** m:ss,cc (m:ss.cc en inglés) */
  function fmt(secs) { const m = Math.floor(secs / 60), s = secs - m * 60; return `${m}:${s < 10 ? '0' : ''}${dec(s, 2)}`; }
  game.fmt = fmt;
  return game;
}
