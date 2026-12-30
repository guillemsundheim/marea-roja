// Modulo de audio: todo sintetizado, sin ficheros. El banco se cocina en un worker; el contexto nace con el primer gesto.
// API: setVolume({ master, music, sfx }) 0..1, mute(bool), play(nombre, { pos, gain, ... }), unlock(), ready, stats.
import workletSource from './engine.worklet.js?raw';
import workletUrl from './engine.worklet.js?url&no-inline';
import { Bank, Mixer, Synth } from './mixer.js';
import { Music } from './music.js';
import { CarSound } from './cars.js';
import { MOVIL } from '../core/device.js';

const SR = 48000, rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const BROKEN = { madera: ['madera', .9], palmera: ['palmera', 1], farola: ['farola', 1], arena: ['arena', .8], sombrilla: ['lona', .8], hamaca: ['plastico', .8], cono: ['plastico', .7], barril: ['chapa_media', .6], otro: ['plastico', .8] };

/** opts.ac: contexto propio (pruebas con OfflineAudioContext). */
export function createAudio(ctx, opts = {}) {
  const ev = ctx.events, bank = new Bank(SR), S = { ac: null, mx: null, music: null, cars: new Map(), amb: {}, state: ctx.game?.state ?? 'race', muted: false, heat: 0, tun: 0, shore: 0, zoneT: 0, groanT: 1, gullT: 3, bellT: 45, hornT: 9, fire: null, starting: null, clock: 0, still: 0, tries: 0, bad: false };
  const user = { master: .8, music: .7, sfx: .9, ...(ctx.game?.save?.settings ? pick(ctx.game.save.settings) : {}) };
  function pick(s) { const o = {}; for (const k of ['master', 'music', 'sfx']) if (Number.isFinite(s[k])) o[k] = s[k]; return o; }

  const start = () => S.starting ?? (S.starting = open());
  async function open(again = false) {
    try {
      const ac = opts.ac ?? new AudioContext({ sampleRate: SR, latencyHint: 'interactive' }); S.ac = ac; S.still = 0; S.bad = false; if (!opts.ac && ac.state !== 'running') ac.resume().catch(() => {}); // ya a la vista: apoyar el dedo no cuenta como gesto, levantarlo si, y puede llegar antes que el worklet
      // desde su fichero; si el servidor no lo da bien, desde un blob (que algunas webs prohiben). Al reabrir, al reves: el blob no necesita red
      const file = () => ac.audioWorklet.addModule(workletUrl), blob = async () => { const url = URL.createObjectURL(new Blob([workletSource], { type: 'text/javascript' })); try { await ac.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); } };
      await (again ? blob().catch(file) : file().catch(blob)); if (S.ac !== ac) return;
      const mx = new Mixer(ac, bank), old = S.music; mx.muted = S.muted; mx.volume(user); S.music = new Music(ac, mx.musicLP, old?.synth ?? new Synth(SR), old); S.mx = mx; if (old) S.music.set(old.mode, .4); else onState(S.state);
    } catch (e) { S.bad = true; console.error('[audio] no arranca:', e); } // al volver o al tocar se intenta de nuevo
  }
  /** Tira la salida de sonido y abre otra. Los sonidos ya cocinados y la musica compuesta se conservan. */
  function reopen() {
    if (opts.ac || !(S.mx || S.bad)) return; const old = S.ac; for (const s of S.cars.values()) s.end(); S.cars.clear(); S.amb = {}; S.sea = S.fire = S.viento = S.pinar = S.cable = S.tren = S.timbre = S.gent = S.marxa = S.carro = S.eco = S.mx = null;
    old?.close().catch(() => {}); S.bad = false; S.starting = open(true);
  }
  if (!opts.ac) {
    const kinds = ['pointerdown', 'keydown', 'touchend'], go = () => { for (const k of kinds) removeEventListener(k, go, true); start(); }; for (const k of kinds) addEventListener(k, go, true);
    if (navigator.userActivation?.hasBeenActive) go();
    // Al volver de otra aplicacion, el telefono puede dejar muda la salida vieja aunque diga 'running': en el movil se abre otra.
    // La espera junta varios cambios seguidos en uno y deja que el sistema termine de traer la pagina.
    let back = 0; const wake = () => { clearTimeout(back); if (!S.ac) return; if (document.hidden) return void S.ac.suspend().catch(() => {}); if (S.bad || (MOVIL && S.mx)) back = setTimeout(reopen, 250); else S.ac.resume().catch(() => {}); };
    document.addEventListener('visibilitychange', wake); addEventListener('pageshow', (e) => { if (e.persisted) wake(); });
    for (const k of [...kinds, 'pointerup', 'click']) addEventListener(k, () => { if (S.bad) reopen(); else if (S.ac && S.ac.state !== 'running' && S.ac.state !== 'closed' && !document.hidden) S.ac.resume().catch(() => {}); }, { capture: true, passive: true }); // moviles que vuelven de una llamada ('interrupted' en el iPhone)
  }

  const play = (n, o) => S.mx?.play(n, o), ui = (n, gain = 1, o) => play(n, { bus: 'ui', gain, jitter: 0, ...o }), me = (c) => !!c?.isPlayer, carOf = (c) => S.cars.get(c);
  const inRace = () => S.state === 'race' || S.state === 'countdown' || S.state === 'results';
  function onState(to) { S.state = to; if (!S.music) return; if (to === 'countdown' || to === 'race' || to === 'paused') S.music.set(to === 'paused' && !S.music.mode ? 'menu' : 'race', .7); else S.music.set('menu', to === 'results' ? 2.6 : 1.4); }
  const heat = (x) => { S.heat = Math.min(1, S.heat + x); };

  // ------------------------------------------------------------ eventos
  ev.on('game:state', (e) => onState(e.to));
  ev.on('impact', (e) => {
    const pos = e.point ?? e.car?.position; if (!pos || !S.mx) return; const J = e.impulse ?? 1, mine = me(e.car) || me(e.otherCar), own = mine ? 1 : .8;
    if (e.scrape) { for (const c of [e.car, e.otherCar]) { const s = carOf(c); if (s) s.scrape = Math.max(s.scrape, clamp((e.relSpeed ?? 8) / 26, .15, 1)); } return; }
    if (e.kind === 'zombie') return; const k = clamp(J / 16), g = clamp(.32 + J / 8, .32, 1.45) * own, o = { pos, gain: g, rate: 1.08 - .16 * k, cool: .07 };
    if (e.kind === 'ground' || e.kind === 'road' || e.kind === 'ramp') { play('suspension', { ...o, gain: g * .8 }); if (J > 5) play('chapa_leve', { ...o, gain: g * .6 }); return; }
    if (e.kind === 'tren') { play(J > 4 ? 'chapa_brutal' : 'chapa_media', o); play('farola', { ...o, gain: g * .6, rate: .7 }); if (mine) { heat(k * .4); S.mx.duck(.3 + .3 * k, .2); } return; } // hierro contra chapa
    if (neu && e.kind === 'wall' && J > .8 && deNieve(pos)) { play('neu_cop', { ...o, gain: g * 1.1 }); if (J > 3.5) play(J < 9 ? 'chapa_leve' : 'chapa_media', { ...o, gain: g * .7 }); if (mine) heat(k * .2); return; }
    play(J < 2.5 ? 'chapa_leve' : J < 9 ? 'chapa_media' : 'chapa_brutal', e.kind === 'prop' ? { ...o, gain: g * .55 } : o);
    if ((e.kind === 'wall' || e.kind === 'static' || e.kind === 'building') && J > 1.8) play('hormigon', { ...o, gain: g * .8 }); if (e.kind === 'rail') play('farola', { ...o, gain: g * .5, rate: 1.5 });
    if (mine) { heat(k * .25); if (k > .45) S.mx.duck(.3 + .3 * k, .18); }
  });
  ev.on('car:glass', (e) => play('cristal', { pos: e.position ?? e.car?.position, gain: .9, cool: .12 }));
  ev.on('car:part', (e) => play('pieza', { pos: e.position ?? e.car?.position, gain: .9, cool: .15 }));
  ev.on('car:land', (e) => { if (!e.car) return; const k = clamp(.25 + (e.speed ?? 3) / 9, .25, 1.1), blando = neu && e.car.wheels?.some((w) => w.surface === 'snow'); play('suspension', { pos: e.car.position, gain: k * (blando ? .5 : 1) }); if (blando) play('neu_cop', { pos: e.car.position, gain: Math.min(1.3, .25 + k), cool: .2 }); });
  ev.on('car:splash', (e) => { const p = e.position ?? e.car?.position; if (p) play('splash', { pos: p, gain: clamp((e.speed ?? 8) / 22, .15, 1), cool: .28, rate: rnd(.85, 1.15) }); });
  ev.on('car:gear', (e) => { carOf(e.car)?.shift(); if (me(e.car)) play('cambio', { gain: .55, cool: .1 }); });
  ev.on('car:wrecked', (e) => { if (me(e.car)) { ui('malo', .8, { delay: .5 }); heat(.5); } });
  const repair = (e) => { if (me(e.car)) ui('reparar', .9, { cool: .5 }); }; ev.on('car:repaired', repair); ev.on('repair:free', repair);
  let lastKill = -9;
  ev.on('zombie:killed', (e) => {
    const p = e.position; if (!p) return; const v = e.velocity ?? e.car?.velocity, sp = v ? Math.hypot(v.x, v.y, v.z) : 12, mine = me(e.car), g = clamp(.45 + sp / 38, .4, 1.1) * (mine ? 1 : .7), t = ctx.time.t;
    play('atropello', { pos: p, gain: g, rate: rnd(.86, 1.14), cool: .05 }); if (Math.random() < .4) play('grito', { pos: p, gain: .7, rate: rnd(.85, 1.25), cool: .25 }); if (mine && Math.random() < .13) play('comico', { pos: p, gain: .8, cool: 1.2, delay: .06 });
    if (mine) heat(t - lastKill < 2 ? .1 : .06); lastKill = t;
  });
  ev.on('zombie:hit', (e) => { if (e.position) play('atropello', { pos: e.position, gain: .4, rate: 1.35, cool: .09 }); });
  ev.on('prop:broken', (e) => { if (!e.position) return; if (neu && (e.neu || e.material === 'arena')) { play('neu_cop', { pos: e.position, gain: .8, cool: .08 }); if (e.material === 'arena') { if (me(e.car)) heat(.02); return; } } const [n, g] = /bottle|glass|vending|phone|cristal/i.test(e.kind ?? '') ? ['cristal', .7] : BROKEN[e.material] ?? BROKEN.otro; play(n, { pos: e.position, gain: g, cool: .06 }); if (me(e.car)) heat(.02); });
  ev.on('explosion', (e) => {
    const p = e.position; if (!p || !S.mx) return; const w = clamp(.8 + (e.power ?? 1) * .45, .6, 1.7), q = S.mx.place(p, 22); play('explosion', { pos: p, gain: w, ref: 22, rate: clamp(1.2 - (e.power ?? 1) * .14, .8, 1.25), cool: .06 });
    if (q.gain > .3) { S.mx.duck(.75 * q.gain, .5); heat(.3 * q.gain); }
  });
  ev.on('shockwave', (e) => play('onda', { pos: e.position, gain: 1, ref: 15 }));
  ev.on('race:countdown', (e) => { ui(e.n > 0 ? 'cuenta' : 'ya', .95, { cool: .2 }); if (e.n === 3 && (sierra || neu)) { campanas([2, 1, 2, 0], 1.35, .55); S.bellT = rnd(90, 150); } if (e.n === 3 && urbs) play('corn', { variant: 0, gain: .8, bus: 'amb', jitter: 0, cool: 5 }); });
  ev.on('race:checkpoint', (e) => { if (!e.car || me(e.car)) ui('control', .8); });
  ev.on('race:lap', (e) => { if (!e.car || me(e.car)) { ui('vuelta', .9); heat(.2); } });
  ev.on('race:end', (e) => { ui(e.result === 'derrota' ? 'malo' : 'grande', 1, { cool: .5 }); S.mx?.duck(.6, 1.2); });
  ev.on('credits', (e) => { if (e.amount > 0) ui('caja', clamp(.35 + e.amount / 1500, .35, .8), { cool: .11, jitter: .05 }); });
  ev.on('time:low', () => ui('tiempo', .8, { cool: .4 }));
  ev.on('pickup', (e) => { if (!e.car || me(e.car)) ui('bono', .85); });
  ev.on('powerup:end', () => { if (S.state === 'race') ui('fin_poder', .7, { cool: .3 }); });
  ev.on('combo:end', (e) => ui('combo', clamp(.55 + (e.count ?? 5) / 40, .55, 1), { cool: .4, delay: .05, rate: 1 + Math.min(.12, (e.count ?? 5) / 200) }));
  ev.on('announce', (e) => { if (e.final) return; const n = { crash: 'golpazo', big: 'grande', bad: 'castigo', kill: 'golpazo' }[e.style]; if (n && S.state !== 'countdown') ui(n, n === 'golpazo' ? .5 : .65, { cool: n === 'golpazo' ? 1.6 : .7 }); });
  ev.on('ui:move', () => ui('ui_foco', .8, { cool: .04 })); ev.on('ui:pick', () => ui('ui_ok', .85)); ev.on('ui:back', () => ui('ui_atras', .85)); ev.on('ui:count', () => ui('tiempo', .18, { cool: .05 })); ev.on('ui:stamp', () => ui('golpazo', .6, { cool: .3 }));
  ev.on('action:mute', () => api.mute(!S.muted));
  const horn = (c, gain = .8) => { const id = c?.def?.id ?? 'tiburon', long = { heladero: 5, sepulturero: 2, naufragio: 2.2, cepo: 2.7 }[id] ?? .8; return play('bocina_' + id, { pos: c?.position, gain, ref: me(c) ? 14 : 9, jitter: 0, cool: long }); };
  ev.on('action:horn', () => { const p = ctx.vehicles?.player; if (p && !p.wrecked && (S.state === 'race' || S.state === 'countdown') && !ctx.paused) horn(p); });

  // ------------------------------------------------------------ ambiente
  const TT = ctx.track, L = TT?.LLOC, sierra = TT?.DEF.so === 'montserrat', neu = !!TT?.DEF.neu, urbs = TT?.DEF.so === 'tarragona', TORRE = urbs ? { x: L.CATEDRAL.x, y: L.CATEDRAL.y + 34, z: L.CATEDRAL.z } : neu ? { x: 0, y: 130, z: -3 } : { x: -50, y: 158, z: -69 }, mar = !TT || TT.MAR, paso = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  /** Si ahi el muro es de nieve apilada (y no de piedra ni de hormigon). */
  const deNieve = (p) => { const q = TT.project(p.x, p.z); return L.mur(q.s, Math.sign(q.lat || 1)) > .3; };
  /** Toque del monasterio: cada golpe, una campana; se oye desde lejos, apagado por la distancia. */
  const campanas = (golpes, cada, gain = .8) => golpes.forEach((variant, i) => play('m_campana', { variant, pos: TORRE, gain, ref: 70, roll: .85, bus: 'amb', jitter: 0, cool: 0, delay: i * cada }));
  /** Viento con la altura y a cielo abierto, pinar al abrigo, pajaros, campanas, eco de la pared y maquinaria del aeri y la cremallera. */
  function monte(dt, out) {
    const { mx } = S, e = mx.ear; if (!S.viento) { S.viento = mx.strip('amb'); S.pinar = mx.strip('amb'); S.cable = mx.strip('amb'); S.eco = mx.eco(); }
    const borde = L.edgeZ(e.x) - e.z, pared = e.z - L.footZ(e.x), alto = paso(72, 150, e.y), aire = Math.max(paso(55, 5, Math.abs(borde)), L.gorge(e.x, e.z)), racha = .75 + .25 * Math.sin(ctx.time.t * .37) * Math.sin(ctx.time.t * .083 + 1);
    loops('b_viento', S.viento.in)?.set(1, .86 + .16 * alto, .5); mx.set(S.viento.gain.gain, (.10 + .24 * alto + .34 * aire) * racha * out, .5); mx.set(S.viento.lp.frequency, 900 + 2600 * Math.max(aire, alto * .6), .5); mx.set(S.viento.pan.pan, clamp(e.rz * .45 * aire, -.5, .5), .3);
    const abrigo = 1 - .75 * aire; loops('b_pinar', S.pinar.in)?.set(1); mx.set(S.pinar.gain.gain, .30 * abrigo * (1.35 - racha * .5) * out, .5);
    const A = L.AERI, ax = (A.x0 + A.x1) / 2, az = (A.z0 + A.z1) / 2, da = Math.hypot(e.x - ax, e.y - A.y, e.z - az), v = L.via(e.x, e.z), dv = Math.hypot(v.d, e.y - v.y), k = Math.max(Math.exp(-da / 26), .55 * Math.exp(-dv / 16));
    if (k > .02) loops('b_cable', S.cable.in)?.set(1); mx.set(S.cable.gain.gain, .75 * k * out, .3); if (da < 160) mx.set(S.cable.pan.pan, mx.place({ x: ax, y: A.y, z: az }).pan * .7, .2);
    S.eco.set(clamp(pared, 20, 185), .20 * paso(230, 40, pared) * out); if (ctx.paused) return;
    if ((S.gullT -= dt) <= 0 && S.tun < .3) { S.gullT = rnd(3, 9); const a = rnd(0, 6.283), q = Math.random(), r = rnd(16, 46), P = (y, d) => ({ x: e.x + Math.cos(a) * d, y: e.y + y, z: e.z + Math.sin(a) * d }), o = { rate: rnd(.92, 1.08), bus: 'amb' };
      if (q < .62 && aire < .8) play('m_mirlo', { ...o, pos: P(rnd(2, 9), r), gain: rnd(.6, 1), ref: 18 }); else if (q < .88) play('m_gralla', { ...o, pos: { ...P(rnd(25, 60), r), z: e.z - Math.abs(Math.sin(a)) * r * 1.6 }, gain: rnd(.6, 1), ref: 34 }); else play('m_rapaz', { ...o, pos: P(rnd(45, 80), r), gain: 1, ref: 50 }); }
    if ((S.bellT -= dt) <= 0) { S.bellT = rnd(95, 170); campanas(Math.random() < .5 ? [2, 1, 0] : [0, 0, 1, 2, 0], rnd(1.5, 1.8)); }
  }
  /** Valle nevado: viento con la altura, telesilla, tren con su bocina y el timbre del paso, hielo que se queja y roce de esquis. La nieve se come el eco. */
  function valle(dt, out) {
    const { mx } = S, e = mx.ear, t = ctx.time.t; if (!S.viento) { S.viento = mx.strip('amb'); S.cable = mx.strip('amb'); S.tren = mx.strip('sfx'); S.timbre = mx.strip('sfx'); S.eco = mx.eco(); S.hieloT = 2; S.esquiT = 1; S.pito = new Map(); S.pitoT = -9; }
    const alto = paso(104, 185, e.y), racha = .72 + .28 * Math.sin(t * .37) * Math.sin(t * .083 + 1);
    loops('b_viento', S.viento.in)?.set(1, .80 + .20 * alto, .5); mx.set(S.viento.gain.gain, (.13 + .34 * alto + .14 * (S.gorja ?? 0)) * racha * out, .5); mx.set(S.viento.lp.frequency, 700 + 2300 * alto, .5); mx.set(S.viento.pan.pan, .25 * Math.sin(t * .11), .3);
    S.eco.set(S.gorja ? 38 : 150, (.05 + .15 * (S.gorja ?? 0)) * out);
    { let p = null, d = 1e9; for (const [x, y, z, h] of PILONS) { const q = Math.hypot(e.x - x, e.y - y - h, e.z - z); if (q < d) { d = q; p = [x, y + h, z]; } } const k = Math.exp(-d / 22); if (k > .02) { loops('b_telecadira', S.cable.in)?.set(1); mx.set(S.cable.pan.pan, mx.place({ x: p[0], y: p[1], z: p[2] }).pan * .8, .2); } mx.set(S.cable.gain.gain, k > .02 ? 1.1 * k * out : 0, .3); }
    const tr = ctx.props?.tren; if (tr) {
      let w = tr.vagons[0], d = 1e9; for (const v of tr.vagons) { const q = Math.hypot(v.position.x - e.x, v.position.y - e.y, v.position.z - e.z); if (q < d) { d = q; w = v; } }
      const v = Math.abs(tr.vel), hondo = tr.d > (L.viaBoca ?? 1e9), k = .8 * Math.exp(-d / 45) * clamp(v / 1.5) * (hondo ? .4 : 1), q = mx.place(w.position, 12);
      if (k > .008) loops('b_tren', S.tren.in)?.set(1, clamp(v / 8.5, .35, 1.3), .15); mx.set(S.tren.gain.gain, ctx.paused ? 0 : k, .12); mx.set(S.tren.pan.pan, q.pan * .8, .1); mx.set(S.tren.lp.frequency, hondo ? 520 : Math.max(1200, q.lp), .15);
      let c = null, cd = 1e9; for (const p of tr.passos) { if (!(p.tIn < 6)) continue; const m = TT.sample(p.s, 0, _t), q2 = Math.hypot(m.x - e.x, m.y - e.y, m.z - e.z); if (q2 < cd) { cd = q2; c = { x: m.x, y: m.y + 3, z: m.z }; } }
      if (c) { const u = mx.place(c, 14); loops('b_timbre', S.timbre.in)?.set(1); mx.set(S.timbre.pan.pan, u.pan, .1); mx.set(S.timbre.lp.frequency, u.lp, .1); mx.set(S.timbre.gain.gain, ctx.paused ? 0 : u.gain * .8, .05); } else mx.set(S.timbre.gain.gain, 0, .05);
      if (!ctx.paused) { // pita a cinco segundos de cada paso, y a quien se le ponga delante
        const n = tr.vagons[tr.vel >= 0 ? 0 : tr.vagons.length - 1], u = n.vel, sp = Math.hypot(u.x, u.z), pita = (variant) => { if (t - S.pitoT > 2.6) { S.pitoT = t; play('tren_botzina', { pos: n.position, variant, gain: 1, ref: 26, jitter: 0 }); } };
        for (const p of tr.passos) { const a = S.pito.get(p) ?? 0; if (a > 5 && p.tIn <= 5 && p.tIn > 3) pita(0); S.pito.set(p, p.tIn); }
        if (sp > 2) for (const c2 of ctx.vehicles?.list ?? []) { const x = c2.position.x - n.position.x, z = c2.position.z - n.position.z, a = (x * u.x + z * u.z) / sp; if (a > 5 && a < 32 && Math.abs(x * u.z - z * u.x) / sp < 2.6 && Math.abs(c2.position.y - n.position.y) < 4) { pita(1); break; } }
      }
    }
    if (ctx.paused) return;
    const yo = ctx.vehicles?.player, hielo = yo?.wheels?.some((w) => w.contact && w.surface === 'ice'); if (hielo ? (S.hieloT -= dt) <= 0 : ((S.hieloT = Math.min(S.hieloT, 1.2)), false)) { S.hieloT = rnd(4, 9); const a = rnd(0, 6.283); play('gel_canta', { pos: { x: yo.position.x + Math.cos(a) * 14, y: yo.position.y, z: yo.position.z + Math.sin(a) * 14 }, gain: rnd(.7, 1), rate: rnd(.8, 1.15), ref: 18 }); }
    if ((S.esquiT -= dt) <= 0) { let z = null, bd = 1100; for (const o of ctx.zombies?.list ?? []) { if (!o.alive || o.fuera || !(o.pq?.v > 3)) continue; const q = (o.x - e.x) ** 2 + (o.z - e.z) ** 2; if (q < bd) { bd = q; z = o; } } S.esquiT = z ? rnd(.3, .8) : .6; if (z) play('esqui', { pos: z, gain: rnd(.5, .9) * clamp(z.pq.v / 9, .4, 1), ref: 7, cool: .12, rate: rnd(.88, 1.14) }); }
    if ((S.gullT -= dt) <= 0) { S.gullT = rnd(6, 15); if (S.tun < .3) { const a = rnd(0, 6.283), r = rnd(16, 50); play('m_gralla', { rate: rnd(.92, 1.08), bus: 'amb', pos: { x: e.x + Math.cos(a) * r, y: e.y + rnd(18, 45), z: e.z + Math.sin(a) * r }, gain: rnd(.5, .9), ref: 30 }); } }
    if ((S.bellT -= dt) <= 0) { S.bellT = rnd(130, 230); campanas([1, 0, 2].slice(0, 2 + (Math.random() * 2 | 0)), rnd(1.6, 1.9), .7); }
  }
  /** Ciudad romana en fiestas: vencejos en los tejados, la placa llena con sus grallas, trompas en la muralla, la legion y las cuadrigas que pasan, el tren y, de tarde en tarde, la campana de la Catedral. */
  function ciutat(dt, out) {
    const { mx } = S, e = mx.ear, t = ctx.time.t; if (!S.gent) { S.gent = mx.strip('amb'); S.marxa = mx.strip('sfx'); S.carro = mx.strip('sfx'); S.tren = mx.strip('sfx'); S.falT = 2; S.grallaT = 1; S.cornT = rnd(12, 30); S.buscaT = 0; }
    { const q = mx.place(PLACA, 34, .9), k = clamp((q.gain - .1) / .9); if (k > 0) loops('b_festa', S.gent.in)?.set(1); mx.set(S.gent.gain.gain, .85 * k * out, .4); mx.set(S.gent.pan.pan, q.pan * .7, .3); mx.set(S.gent.lp.frequency, Math.max(900, q.lp), .3); }
    if ((S.buscaT -= dt) <= 0) { S.buscaT = .25; S.fila = S.auri = null; let a = 2500, b = 3600; for (const o of ctx.zombies?.list ?? []) { if (!o.alive || o.fuera || !o.pista || !(o.pq?.v > .4)) continue; const l = /legion|centur/.test(o.kind), c = !l && /auriga|chariot/.test(o.kind); if (!l && !c) continue; const d = (o.x - e.x) ** 2 + (o.z - e.z) ** 2; if (l && d < a) { a = d; S.fila = o; } else if (c && d < b) { b = d; S.auri = o; } } }
    for (const [o, st, n, ref, g] of [[S.fila, S.marxa, 'b_marxa', 9, .9], [S.auri, S.carro, 'b_carro', 12, 1]]) { if (o && o.alive) { const q = mx.place(o, ref); loops(n, st.in)?.set(1, n === 'b_carro' ? clamp((o.pq?.v ?? 9) / 9, .6, 1.25) : 1, .2); mx.set(st.pan.pan, q.pan, .15); mx.set(st.lp.frequency, q.lp, .15); mx.set(st.gain.gain, ctx.paused ? 0 : q.gain * g, .15); } else mx.set(st.gain.gain, 0, .3); }
    const tr = ctx.props?.tren; if (tr?.vagons?.length) {
      let w = tr.vagons[0], d = 1e9; for (const v of tr.vagons) { const q = Math.hypot(v.position.x - e.x, v.position.y - e.y, v.position.z - e.z); if (q < d) { d = q; w = v; } }
      const v = Math.abs(tr.vel ?? 0), hondo = tr.d > (L.viaBoca ?? 1e9), k = .85 * Math.exp(-d / 48) * clamp(v / 2) * (hondo ? .35 : 1), q = mx.place(w.position, 13);
      if (k > .008) loops('b_rodalia', S.tren.in)?.set(1, clamp(v / 17, .4, 1.3), .15); mx.set(S.tren.gain.gain, ctx.paused ? 0 : k * out, .12); mx.set(S.tren.pan.pan, q.pan * .8, .1); mx.set(S.tren.lp.frequency, hondo ? 520 : Math.max(1200, q.lp), .15);
      if (!ctx.paused) { const cerca = d < 150 && v > 3; if (cerca && !S.trenC && Math.random() < .7) { const n = tr.vagons[tr.vel >= 0 ? 0 : tr.vagons.length - 1]; play('tren_botzina', { pos: n.position, variant: 0, gain: .8, ref: 24, jitter: 0, cool: 20 }); } S.trenC = cerca; }
    }
    if (ctx.paused) return; const fora = S.tun < .3;
    if ((S.falT -= dt) <= 0) { S.falT = rnd(4, 11); if (fora && e.y > 14) { const a = rnd(0, 6.283), r = rnd(12, 40); play('falciot', { pos: { x: e.x + Math.cos(a) * r, y: e.y + rnd(8, 20), z: e.z + Math.sin(a) * r }, gain: rnd(.5, .95), rate: rnd(.92, 1.08), bus: 'amb', ref: 20 }); } }
    if ((S.grallaT -= dt) <= 0) { const d = Math.hypot(PLACA.x - e.x, PLACA.z - e.z), sona = d < 230 && fora; S.grallaT = sona ? rnd(9, 18) : 1; if (sona) play('gralla', { pos: PLACA, gain: .9, ref: 30, roll: .9, bus: 'amb', jitter: 0, cool: 6 }); }
    if ((S.cornT -= dt) <= 0) { let c = null, cd = 210; for (const p of CORNS) { const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < cd) { cd = d; c = p; } } S.cornT = c ? rnd(40, 85) : 3; if (c) play('corn', { pos: c, gain: .8, ref: 34, roll: .9, bus: 'amb', jitter: .02 }); }
    if ((S.bellT -= dt) <= 0) { S.bellT = rnd(170, 290); if (fora) campanas([0, 1, 0].slice(0, 2 + (Math.random() * 2 | 0)), rnd(1.9, 2.3), .5); }
  }
  /** Donde toca la fiesta (centro de la placa) y donde suenan las trompas: la arena, la muralla del paseo y la de poniente. */
  const PLACA = urbs ? (() => { const z = TT.ZONES.font, m = TT.sample(z[0] + TT.wrapS(z[1] - z[0]) * .45, 0, {}); return { x: m.x, y: m.y + 4, z: m.z }; })() : null;
  const CORNS = urbs ? [{ x: 0, y: L.ARENA.y + 8, z: 0 }, ...['antoni', 'muralla'].map((n) => { const z = TT.ZONES[n], m = TT.sample(z[0] + TT.wrapS(z[1] - z[0]) * .5, -14, {}); return { x: m.x, y: m.y + 9, z: m.z }; })] : [];
  const PILONS = neu ? (L.CADIRES?.P ?? []).map(([x, z, h]) => [x, TT.heightAt(x, z), z, h]) : [], _t = {};
  const loops = (n, out, v) => S.amb[n] ?? (S.amb[n] = S.mx.loop(n, out, v));
  function ambience(dt) {
    const { mx } = S, e = mx.ear, T = ctx.track; S.zoneT -= dt; if (S.zoneT <= 0 && T) { S.zoneT = .2; const p = T.project(e.x, e.z), inT = T.inRange(p.s, T.ZONES.tunel) && Math.abs(p.lat ?? 0) < p.hw + 4 && e.y < T.heightAt(e.x, e.z) + 8; S.inTunnel = inT ? 1 : 0; if (neu) S.gorja = T.inRange(p.s, T.ZONES.gorja) || T.inRange(p.s, T.ZONES.puente) ? 1 : 0; S.coast = T.MAR ? T.coastZ(e.x) - e.z : 1e4; }
    S.tun += ((S.inTunnel ?? 0) - S.tun) * Math.min(1, dt * 4); let d = Math.max(0, S.coast ?? 40); if (T?.COSTA) d = Math.hypot(d, Math.max(0, e.y - 12)); const out = 1 - S.tun * .85; S.shore = Math.exp(-d / 75);
    mx.set(mx.wet.tunel.gain, S.tun * .55, .1); mx.set(mx.wet.calle.gain, (neu ? .045 : .10) * out, .1);
    if (sierra) monte(dt, out); else if (neu) valle(dt, out); else if (mar) {
    if (!S.sea) S.sea = mx.strip('amb'); loops('b_mar', S.sea.in)?.set(1); mx.set(S.sea.gain.gain, (.05 + .75 * S.shore) * out * (.6 + .4 * Math.exp(-Math.max(0, e.y - 4) / 40)), .3); mx.set(S.sea.pan.pan, d > 6 ? clamp(e.rz * .55 * Math.min(1, d / 40), -.6, .6) : 0, .15); mx.set(S.sea.lp.frequency, 1600 + 14000 * Math.exp(-d / 60), .3); }
    if (urbs) ciutat(dt, out);
    loops('b_tunel', mx.bus.amb)?.set(S.tun * .8, 1, .2);
    if (ctx.paused) return;
    if (mar && (S.gullT -= dt) <= 0) { S.gullT = rnd(3.5, 10); if (d < 160 && S.tun < .3) { const a = rnd(0, 6.283), r = rnd(18, 60); play('gaviota', { pos: { x: e.x + Math.cos(a) * r, y: e.y + rnd(9, 22), z: e.z + Math.abs(Math.sin(a)) * r }, gain: rnd(.6, 1), rate: rnd(.9, 1.12), bus: 'amb', ref: 20 }); } }
    if ((S.groanT -= dt) <= 0) { // el zombi que gime se elige entre los cercanos; con mas gente alrededor, mas coro
      const l = ctx.zombies?.list; let n = 0, z = null; if (l) for (const o of l) { if (!o.alive || o.fuera) continue; const dx = o.x - e.x, dz = o.z - e.z; if (dx * dx + dz * dz < 1600 && Math.random() * ++n < 1) z = o; }
      S.groanT = z ? rnd(.35, 1.5) / Math.sqrt(1 + n * .15) : .7; if (z) play('gemido', { pos: { x: z.x, y: (z.y ?? 0) + 1.5, z: z.z }, gain: rnd(.5, .95), rate: rnd(.82, 1.2), ref: 6, cool: .15 });
    }
    // rivales que pitan al jugador
    if ((S.hornT -= dt) <= 0 && S.state === 'race') { S.hornT = rnd(7, 18); const p = ctx.vehicles?.player, near = p && ctx.vehicles.list.filter((c) => !c.isPlayer && !c.wrecked && Math.hypot(c.position.x - p.position.x, c.position.z - p.position.z) < 45); if (near?.length) horn(near[Math.random() * near.length | 0], .7); }
    // fuego: el coche ardiendo mas cercano
    let b = null, bd = 60; for (const c of ctx.vehicles?.list ?? []) if (c.wrecked || (c.hp ?? 1) < .22) { const r = Math.hypot(c.position.x - e.x, c.position.z - e.z); if (r < bd) { bd = r; b = c; } }
    if (!S.fire) S.fire = mx.strip('sfx'); if (b) { const q = mx.place(b.position, 5); mx.set(S.fire.pan.pan, q.pan, .1); mx.set(S.fire.gain.gain, q.gain * .8, .2); loops('b_fuego', S.fire.in)?.set(1); } else mx.set(S.fire.gain.gain, 0, .3);
  }

  const prev = { x: 0, y: 0, z: 0 };
  const api = {
    get ac() { return S.ac; }, get mixer() { return S.mx; }, get music() { return S.music; }, bank, ready: bank.ready, horn, stats: { ms: 0, voices: 0, cars: 0 }, get muted() { return S.muted; },
    /** Arranca sin esperar al gesto (paginas de prueba). */
    unlock: start, play,
    setVolume(v) { Object.assign(user, pick(v ?? {})); S.mx?.volume(user); },
    mute(b = true) { S.muted = !!b; if (S.mx) { S.mx.muted = S.muted; S.mx.apply(); } return S.muted; },
    lateUpdate(dt) {
      const { mx, music, ac } = S; if (!mx || (ac.state === 'suspended' && !opts.ac)) return; const t0 = performance.now(), real = opts.ac ? dt : ctx.time.realDt || dt, slow = ctx.time.scale ?? 1;
      // dice que suena pero su reloj no anda: la salida se ha muerto (cascos desconectados, llamada, otra aplicacion)
      if (!opts.ac && ac.state === 'running') { if (ac.currentTime !== S.clock) { S.clock = ac.currentTime; S.still = S.tries = 0; } else if ((S.still += Math.min(real, .1)) > 1.5 && S.tries < 3) { S.tries++; return reopen(); } }
      mx.listen(ctx.camera); mx.rate = ctx.paused ? 1 : .45 + .55 * Math.min(1, slow);
      const e = mx.ear, jump = Math.hypot(e.x - prev.x, e.y - prev.y, e.z - prev.z); if (real > 0) { const V = mx.earV ??= { x: 0, y: 0, z: 0 }, k = Math.min(1, real * 8); if (jump < 12) for (const a of ['x', 'y', 'z']) V[a] += ((e[a] - prev[a]) / real - V[a]) * k; Object.assign(prev, { x: e.x, y: e.y, z: e.z }); }
      const list = ctx.vehicles?.list ?? [], quiet = !!ctx.paused || (S.state !== 'race' && S.state !== 'countdown' && S.state !== 'results' && !!ctx.game), inside = ['hood', 'bumper'].includes(ctx.camRig?.mode);
      for (const [c, s] of S.cars) if (!list.includes(c)) { s.end(); S.cars.delete(c); }
      list.forEach((c, i) => { if (!S.cars.has(c) && c.def && c.velocity) S.cars.set(c, new CarSound(mx, c, i + 1)); S.cars.get(c)?.update(dt, { mute: quiet, inside }); });
      ambience(real); mx.set(mx.world.gain, ctx.paused ? .25 : 1, .08); mx.set(mx.worldLP.frequency, slow < .9 && !ctx.paused ? 2600 + 9000 * slow : 19000, .06); mx.set(mx.musicLP.frequency, ctx.paused ? 700 : slow < .9 ? 1500 + 6000 * slow : 18000, .12);
      // intensidad de la musica: velocidad, jaleo reciente, reloj y ultima vuelta
      S.heat *= Math.exp(-real / 11); const p = ctx.vehicles?.player, G = ctx.game; music.intensity = clamp(.28 + .34 * clamp((p?.speed ?? 0) / 45) + S.heat * .6 + (G && G.timeLeft < 20 && inRace() ? .35 : 0) + (G && G.lap >= G.laps ? .15 : 0)); music.update(real);
      const s = api.stats; s.ms += (performance.now() - t0 - s.ms) * .05; s.voices = mx.active.size; s.cars = S.cars.size;
    },
  };
  return api;
}
