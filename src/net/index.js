// Hasta cuatro jugadores en la misma sala (sala/sala.js). Se descarga y se crea al entrar en una (porta.js); jugando solo, nada de esto existe.
// Cada aparato manda en su coche y cuenta a los demas donde esta; los de los demas los mueve remot.js. Los zombis y los bidones son los
// mismos para todos (horda.js); los trastos, de cada uno. El reloj, la salida y el orden de llegada los da la sala.
import { MAPA, MAPAS } from '../core/mapa.js';
import { MOVIL } from '../core/device.js';
import { t } from '../core/i18n.js';
import { carDef } from '../vehicle/carDefs.js';
import { VERSIO } from '../../sala/versio.js';
import { SERVIDOR, LOCAL } from './servidor.js';
import { createFil } from './fil.js';
import { empaqueta, desempaqueta } from './estat.js';
import { Guia } from './guia.js';
import { Remot } from './remot.js';
import { createHorda, APROP } from './horda.js';

const PAS = 0.95; // s entre numeros de la cuenta atras
// Cada foto gasta del cupo diario de la sala, y los demas ya saben adivinar por donde ira el coche: se manda una nueva cuando se equivocarian, y si no, de tarde en tarde.
const MIN = 0.045, MAX = 0.125, ZOMBIS = 0.3, QUIET = 0.5, LLUNY = 0.08, GIR = 0.045, MANDO = 0.3; // s entre fotos como poco, en marcha, parado con zombis que se mueven y parado del todo; m, rad y mando de diferencia
const SOLO = { min: 0.2, max: 0.25, k: 5 }; // sin nadie a menos de APROP: s entre fotos y cuanto mas se deja equivocar

export function createNet(ctx, { sala, amo }) {
  const { events } = ctx, remots = new Map(), treus = [], mirall = new Guia(ctx.THREE);
  let S = null, jo = -1, cursa = null, t0 = 0, tallat = true, fallo = null, meta = 0, arribat = false, carregat = false, trencada = false, taula = null, sT = 0, iT = 0, fps = 60, tocs = 0, avis = null, c0 = null, meu = null;
  // por aparato y no por pestaña: quien vuelve a tocar el enlace recupera su sitio en vez de ocupar el de un amigo
  let id; try { id = localStorage.getItem('marea:jo'); } catch { /* sin almacenamiento */ } if (!id) { id = crypto.getRandomValues(new Uint32Array(3)).join('-'); try { localStorage.setItem('marea:jo', id); } catch { /* vale para esta visita */ } }
  const G = () => ctx.game, altres = () => S?.gent.filter((g) => g.lloc !== jo) ?? [], corrent = () => ['race', 'countdown', 'paused', 'results'].includes(G()?.state), escolta = (e, fn) => treus.push(events.on(e, fn));
  /** El piloto de su coche; si dos llevan el mismo, el segundo va numerado. */
  const nom = (l) => { const i = taula?.gent.findIndex((g) => g.lloc === l) ?? -1; if (i < 0) return t('sala.jugador', { n: l + 1 }); const { cotxe } = taula.gent[i], n = taula.gent.filter((g) => g.cotxe === cotxe && g.lloc < l).length; return carDef(cotxe).driver + (n ? ` ${n + 1}` : ''); }, canta = (k, l, style = 'info') => events.emit('announce', { text: t('sala.' + k, { nombre: nom(l) }), style }), canvi = () => events.emit('sala');

  const fil = createFil(`${SERVIDOR}/xarxa/${sala}`, () => ({ v: VERSIO, id, amo: amo ? 1 : 0, mapa: MAPA, sigo: cursa?.n ?? 0, taula: taula?.n ?? 0, punt: meu ? 1 : 0 }), {
    tallat() { if (!tallat) { tallat = true; canvi(); } }, mort(motiu) { fallo = motiu; tallat = true; if (cursa && !arribat) sols(); canvi(); },
    foto(b) { const s = desempaqueta(b), r = s && cursa && s.cursa === (cursa.n & 255) && remots.get(s.lloc); if (r && !r.car.removed) { r.rep(s, fil.hora()); try { horda.llegeix(b, r); } catch (e) { if (!(e instanceof RangeError)) throw e; } } }, // un mensaje a medias
    missatge(m) { ({ sala: estat, graella, ja, surt, arribada, ona }[m.t])?.(m); },
  });

  function estat(m) {
    const torna = tallat; S = m; jo = m.jo; tallat = false; if (aMapa()) return;
    if (cursa?.n === m.cursa) for (const g of cursa.gent) if (g.lloc !== cursa.jo && !m.corren.includes(g.lloc) && !cursa.fora.has(g.lloc)) surt({ cursa: cursa.n, lloc: g.lloc }); // se fue mientras aqui no habia conexion
    if (taula && m.ara === taula.n) for (const g of taula.gent) if (g.lloc !== taula.jo && !m.corren.includes(g.lloc)) taula.fora.add(g.lloc);
    if (cursa && m.cursa !== cursa.n && !arribat) sols();
    else if (cursa && torna) { if (carregat && !t0) fil.di({ t: 'carregat', cursa: cursa.n }); if (meta) avisaMeta(); }
    if (torna && meu) fil.di(meu); canvi(); // estaba a punto cuando se corto: que la sala lo sepa
  }
  /** Todos en el mismo mapa: se recarga la pagina con el de la sala, sin tocar el que cada uno tiene guardado. A media carrera, no: al salir de ella. */
  function aMapa() { if (!S || S.mapa === MAPA || (cursa && !arribat)) return false; if (!MAPAS.includes(S.mapa)) return vella(); const u = new URL(location.href); u.searchParams.set('mapa', S.mapa); u.searchParams.delete('screen'); location.replace(u); return true; }
  /** La sala corre en un mapa que esta pagina no conoce: es de antes de que se publicara. Se deja la sala con el aviso de siempre y, si en la web hay otra version, se recarga;
   *  __version.stale() no lo hace mas de dos veces seguidas ni si la publicada es esta misma, asi que no puede quedarse dando vueltas. */
  function vella() { if (fallo || !S.mapa) return false; fallo = 'version'; tallat = true; fil.fin(); canvi(); window.__version?.stale(); return true; }
  /** La sala ya no cuenta con esta carrera, o no con este jugador (ha tardado demasiado en volver): la acaba por su cuenta y no gana a nadie. */
  function sols() {
    if (cursa.sol) return; cursa.sol = true; const sinTi = !fallo && !!S?.ara && S.ara !== cursa.n; // han vuelto a salir sin el
    cursa.clar = sinTi && cursa.gent.every((g) => g.lloc === cursa.jo || cursa.fora.has(g.lloc) || cursa.arribats.has(g.lloc)); // era el ultimo que quedaba: su puesto se sabe
    for (const g of cursa.gent) if (g.lloc !== cursa.jo) cursa.fora.add(g.lloc);
    if ((sinTi || remots.size) && G().state !== 'results') events.emit('announce', { text: t(sinTi ? 'sala.sinTi' : 'sala.sola'), style: 'bad' }); for (const l of [...remots.keys()]) if (!remots.get(l).vist) treu(l, true); if (carregat) arrenca(); // se quedan los que aqui se han visto llegar
  }
  const callat = () => !!cursa?.fi && ctx.time.t > cursa.fi; // hace rato que ha llegado: ya no manda fotos
  const abans = () => [...cursa.arribats].filter((l) => l !== cursa.jo).length, arrenca = () => { t0 ||= fil.hora() + 4600; }; // cuantos han llegado ya; sin sala, la salida se da aqui

  async function graella(m) {
    if (!meu) return; // ya se ha ido al menu: el aviso va de camino
    for (const g of m.gent) if (!carDef(g.cotxe)) g.cotxe = 'tiburon';
    // jo: el sitio con el que se corre; tras un corte largo, la sala puede haberle dado otro
    cursa = { n: m.cursa, gent: m.gent, jo, fora: new Set(), arribats: new Set() }; taula = { n: m.cursa, gent: m.gent, jo, ordre: [], fora: new Set() }; t0 = meta = 0; arribat = carregat = false; remots.clear(); horda.prepara(m.gent); mirall.s = c0 = meu = null; const mia = cursa;
    await G().startRace({ xarxa: m.gent.map((g) => ({ ...g, nom: nom(g.lloc), jo: g.lloc === jo })), carId: m.gent.find((g) => g.lloc === jo).cotxe, difficulty: m.dif, laps: m.voltes, rivals: [] });
    if (cursa !== mia || G().state !== 'countdown') return;
    for (const car of [...ctx.vehicles.list]) if (car.lloc !== mia.jo) { if (mia.fora.has(car.lloc)) ctx.vehicles.remove(car); else remots.set(car.lloc, new Remot(ctx, car)); }
    while (document.hidden) { await new Promise((r) => document.addEventListener('visibilitychange', r, { once: true })); if (cursa !== mia || !['countdown', 'paused'].includes(G().state)) return; } // esta en otra aplicacion: que no salga sin el
    carregat = true; if (mia.sol) arrenca(); else fil.di({ t: 'carregat', cursa: mia.n });
  }
  function ja(m) { if (m.cursa === cursa?.n) t0 = m.t0; }
  function surt(m) { if (m.cursa === taula?.n) { taula.fora.add(m.lloc); canvi(); } if (m.cursa !== cursa?.n) return; cursa.fora.add(m.lloc); if (!cursa.arribats.has(m.lloc)) treu(m.lloc); } // quien se va mientras aqui aun se carga no llega a salir; a quien ya ha llegado no se le quita el puesto
  function treu(l, callat) { const r = remots.get(l); if (!r) return; remots.delete(l); if (!callat && G().state !== 'results') canta('fuera', l); if (!r.car.removed) ctx.vehicles.remove(r.car); }
  function avisaMeta() { fil.di({ t: 'meta', cursa: cursa.n, temps: meta }); }
  function arribada(m) {
    const meva = m.cursa === cursa?.n, i = meva ? m.ordre.findIndex((a) => a.lloc === cursa.jo) : -1; if (i >= 0 && arribat && G().result) G().result.position = i + 1; // se habia supuesto sin la sala
    if (m.cursa === taula?.n) { taula.ordre = m.ordre; canvi(); }
    if (!meva) return; const r = remots.get(m.lloc), nou = !cursa.arribats.has(m.lloc); cursa.arribats.add(m.lloc); if (r) { r.arribat = true; if (nou) r.vist = !r.perdut; } // vist: ha llegado estando aqui en linea; al volver de un corte la sala lo repite
    if (i >= 0 && !arribat) { arribat = true; G().arribaXarxa(i + 1); } else if (m.lloc !== cursa.jo && nou && G().state !== 'results') canta('acaba', m.lloc, 'bad');
  }
  /** Otro ha cogido el bidon de la onda: aqui tambien empuja. */
  function ona(m) { const r = remots.get(m.lloc); if (r && !cursa?.sol && G().corriendo) G().powerups.ona(r.car); }
  escolta('shockwave', ({ car }) => { if (car?.isPlayer && remots.size) fil.di({ t: 'ona' }); });
  escolta('game:state', ({ to }) => { if (to === 'menu' || to === 'garage') { deixa(); if (aMapa()) return; } canvi(); });
  const deixa = () => { cursa = meu = null; remots.clear(); ctx.zombies?.solta?.(); fil.di({ t: 'fora' }); };

  /** Cuanto se apartaria el coche de donde los demas lo estan viendo, y si ha cambiado algo que no pueden adivinar. */
  function cal(car, h, dt) {
    if (dt < MIN) return false; const s = mirall.s, c = car.controls; if (!s || dt > QUIET || horda.urgent) return true; let d = 1e9; for (const r of remots.values()) if (!r.perdut && !r.car.removed) d = Math.min(d, r.car.position.distanceTo(car.position));
    const sol = d > APROP; if (sol && dt < SOLO.min) return false; if (dt > ZOMBIS && horda.mou) return true;
    if (car.wrecked !== s.destrossat || !!car.ghost !== s.fantasma || !!car.frozen !== s.quiet || ((car.salts ?? 0) & 255) !== s.salts || Math.abs(car.hp - s.hp) > 0.01) return true;
    if (!sol) for (const k in c0) if (Math.abs(c[k] - c0[k]) > MANDO) return true;
    if (dt > (sol ? SOLO.max : MAX) && car.speedAbs > 0.5) return true; const g = mirall.desti(h), p = car.pos, q = car.rot, k = sol ? SOLO.k : 1;
    return Math.hypot(g.p.x - p.x, g.p.y - p.y, g.p.z - p.z) > LLUNY * k || 2 * Math.acos(Math.min(1, Math.abs(g.q.dot(q)))) > GIR * k;
  }
  function envia(real) {
    const car = ctx.vehicles?.player; sT += real; fil.corrent = !!cursa && !cursa.sol && corrent() && !arribat;
    if (!cursa || !car || ![...remots.keys()].some((l) => !cursa.fora.has(l)) || !corrent() || callat()) return;
    const h = fil.hora(ctx.time.now) - ctx.time.alpha * ctx.time.step * 1000; if (!cal(car, h, sT)) return;
    const b = horda.escriu(empaqueta(car, h, cursa.n)), { throttle, brake, steer, handbrake, nitro } = car.controls; if (fil.di(b)) { mirall.posa(desempaqueta(b)); c0 = { throttle, brake, steer, handbrake, nitro }; sT = 0; } else horda.torna();
  }

  const temps = () => (t0 ? Math.max(0, (fil.hora(ctx.time.now) - t0) / 1000) : 0), aHora = (h) => fil.hora(ctx.time.now) - (ctx.time.acc - h) * 1000;
  const horda = createHorda(ctx, { remots, hora: () => fil.hora(), temps, get jo() { return cursa?.jo ?? jo; }, get callat() { return callat(); } });
  const net = {
    fil, remots, horda, sala, get cursa() { return cursa; }, get jo() { return jo; }, get estat() { return S; }, get amo() { return !!S && S.amo === jo; }, get fallo() { return fallo; }, get tallat() { return tallat; }, get trencada() { return trencada; }, get altres() { return altres(); }, get frase() { return frase(); }, get llista() { return !!S?.gent.find((g) => g.lloc === jo)?.llest; }, temps,
    /** Como va la ultima carrera: los que han llegado, por orden, los que corren, los que lo han dejado y los que la sala ya no sabe ('cec'). */
    get taula() {
      if (!taula) return []; const T = taula, sol = meta && !T.ordre.some((a) => a.lloc === T.jo) /* la sala no ha dicho nada de mi */, O = sol ? [...T.ordre.filter((a) => a.temps <= meta), { lloc: T.jo, temps: meta }, ...T.ordre.filter((a) => a.temps > meta)] : T.ordre;
      const dins = O.map((a) => a.lloc), queda = !fallo && S?.ara === T.n ? 'corre' : 'cec', fila = (l, k, temps) => ({ lloc: l, jo: l === T.jo, nom: nom(l), k, temps });
      return [...O.map((a) => fila(a.lloc, 'ha', a.temps)), ...T.gent.filter((g) => !dins.includes(g.lloc)).map((g) => fila(g.lloc, T.fora.has(g.lloc) ? 'fora' : queda)).sort((a, b) => (a.k === 'fora') - (b.k === 'fora'))];
    },
    /** Lo llama el juego en vez de empezar la carrera: esta punto para correr con esto. */
    llest(o) { cursa = null; trencada = false; if (aMapa()) return; meu = { t: 'llest', cotxe: o.carId, pintura: o.pintura, voltes: o.laps, dif: o.difficulty, mobil: MOVIL ? 1 : 0 }; fil.di(meu); },
    /** Ya estaba a punto y ha cambiado de coche, de pintura o de vueltas. */
    canvia() { if (meu) G().startRace({}); },
    /** No se han podido bajar los coches. */
    falla() { trencada = true; G().toMenu(); if (cursa) { deixa(); canvi(); } }, // si ya estaba en el menu, no hay cambio de estado que lo diga
    mapa(id) { fil.di({ t: 'mapa', id }); },
    /** Segundos hasta que toque quitar el numero n de la cuenta atras. */
    compte: (n) => (t0 ? (t0 - fil.hora(ctx.time.now)) / 1000 - (n - 1) * PAS : 9),
    /** Segundos desde la salida en el paso de fisica en curso, iguales para todos; negativos en la cuenta atras, null mientras no se sabe cuando sera. */
    marca: (h) => (t0 ? (aHora(h) - t0) / 1000 : null),
    meta() { if (meta) return; meta = temps(); cursa.fi = ctx.time.t + 6; cursa.creuat = ctx.time.t; avisaMeta(); },
    toca(a, b) { if (a.remot && b.remot) { remots.get(a.lloc)?.frega(); remots.get(b.lloc)?.frega(); return; } const r = a.isPlayer ? b : b.isPlayer ? a : null, x = r?.remot && remots.get(r.lloc); if (x) { if (x.tou > 0.5) tocs++; x.toca(); } },
    fixedUpdate(h) { if (remots.size) for (const r of remots.values()) r.pas(h, aHora(h)); },
    postPhysics(h) { if (remots.size) for (const r of remots.values()) r.apunta(aHora(h)); },
    update() {
      const real = ctx.time.realDt || 0; fil.batega(real); fps += ((real ? 1 / real : 60) - fps) * 0.05; envia(real);
      // sin respuesta de la sala no se sabe quien ha ganado; antes se le da tiempo a volver, que un corte tarda en notarse
      if (cursa && meta && !arribat && ctx.time.t - cursa.creuat > (cursa.sol || fallo ? 0.5 : 15)) { arribat = true; G().arribaXarxa(cursa.clar || abans() ? abans() + 1 : 0); }
      if ((iT += real) > 5) { mesures(iT); iT = 0; }
      pinta();
    },
    fin() { for (const f of treus) f(); fil.fin(); cartell.remove(); for (const d of noms.values()) d.remove(); noms.clear(); remots.clear(); ctx.zombies?.solta?.(); cursa = null; },
  };
  /** Como de bien se ve a los demas (el peor de cada cosa); en casa se lo cuenta a tools/sala.mjs. */
  function mesures(s) {
    const n = (x, d = 0) => +x.toFixed(d), d = { fps: n(fps), ping: n(fil.ping), kBs: n(fil.bytes / 1024 / s, 1), envia: n(fil.enviats / s, 1), estat: G()?.state }; fil.bytes = fil.enviats = 0;
    for (const r of remots.values()) { const x = r.resum(), y = { fotos: n(x.fotos / s, 1), errM: n(x.errM, 2), err95: n(x.err95, 2), errMax: n(x.errMax, 2), edat: n(x.edat), edat95: n(x.edat95), salts: x.salts, passes: x.passes, tocs }; for (const k in y) d[k] = Math.max(d[k] ?? 0, y[k]); } tocs = 0; Object.assign(d, horda.resum());
    net.ultim = d; if (LOCAL) fil.di({ t: 'informe', d });
  }

  // ---------------------------------------------------------------- letreros: en que anda la sala, y el nombre sobre cada coche
  const root = document.getElementById('ui') ?? document.body, cartell = document.createElement('div'), noms = new Map(); cartell.className = 'sala-av'; root.append(cartell);
  function frase() {
    const s = G()?.state; if (fallo) return t('sala.' + fallo); if (tallat) return t(S ? 'sala.corte' : 'sala.conecta'); const n = S.gent.length, punt = S.gent.filter((g) => g.llest).length, falta = S.surt && Math.max(1, Math.ceil((S.surt - fil.hora()) / 1000));
    if (cursa && s === 'countdown') return t0 ? '' : t('sala.carga'); if (n < 2) return t(s === 'results' ? 'sala.seFue' : ctx.porta?.meva && s === 'menu' ? 'sala.manda' : 'sala.solo');
    if (falta) return t(net.llista ? 'sala.salida' : 'sala.apunta', { s: falta }); if (altres().some((g) => S.corren.includes(g.lloc))) return t('sala.sigue');
    return !net.llista && punt === n - 1 ? t('sala.toca') : punt ? t('sala.espero', { n: punt, total: n }) : s === 'results' ? '' : t('sala.sois', { n });
  }
  const v = new ctx.THREE.Vector3();
  function pinta() {
    const s = G()?.state, dins = s === 'race' || s === 'paused' || (s === 'countdown' && !!t0); let txt = '', petit = false;
    if (dins && !fallo && !tallat) { petit = true; const p = [...remots.values()].find((r) => r.perdut && !r.arribat); txt = p ? t('sala.perdido', { nombre: nom(p.car.lloc) }) : remots.size ? `${Math.round(fil.ping)} ms` : ''; }
    else if (!G()?.loading && s !== 'menu') txt = frase();
    const cls = petit ? 'sala-av petita' : s === 'garage' ? 'sala-av dreta' : 'sala-av', clau = cls + txt; if (avis !== clau) { avis = clau; cartell.textContent = txt; cartell.className = cls; } // en el garaje, a la derecha: a la izquierda taparia los botones
    for (const [l, d] of noms) if (!remots.has(l)) { d.remove(); noms.delete(l); }
    for (const [l, r] of remots) {
      let d = noms.get(l); if (!d) { d = document.createElement('div'); d.className = 'nomcotxe'; root.prepend(d); noms.set(l, d); }
      v.copy(r.car.position); v.y += r.car.def.height + 0.7; const far = v.distanceTo(ctx.camera.position); v.project(ctx.camera); const veu = dins && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; d.style.display = veu ? '' : 'none';
      if (veu) { d.style.transform = `translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; const x = far > 25 ? `${nom(l)} · ${Math.round(far)} m` : nom(l); if (d.textContent !== x) d.textContent = x; }
    }
  }
  return net;
}
