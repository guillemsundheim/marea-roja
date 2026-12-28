// Pantallas: menú, garaje, ajustes, controles, pausa y resultados.
import { el } from './nav.js';
import { logoSvg, tideSvg, sharkSvg } from './logo.js';
import { carSvg } from './silhouettes.js';
import { carDef } from '../vehicle/carDefs.js';
import { LANGS, getLang, t, num as n, dec } from '../core/i18n.js';
import { MOVIL } from '../core/device.js';
import { APPLE } from './touch.js';
import { svgIcon } from './icons.js';
import { postal } from './postales.js';
import { MAPA, MAPAS, KM, RESCATE } from '../core/mapa.js';

const DONATE = 'https://paypal.me/gsundheim';

/** iPhone o iPad fuera de su pantalla de inicio: el navegador no da la pantalla completa. */
const boxedIn = () => MOVIL && (APPLE || !document.fullscreenEnabled) && !matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches && !navigator.standalone;

const page = (cls, html) => el(`<section class="pantalla entra ${cls}">${html}</section>`);

export function createScreens(ctx, nav, open, view) {
  const G = () => ctx.game, S = () => G().save, tide = (w, small, art) => tideSvg(view.compact ? small : w, art);

  let mapa = MAPA; // la postal elegida; fuera de la pantalla porque al cambiar de lengua o de tamaño se vuelve a pintar
  const lugar = (id) => t(`mapas.${id}.nombre`);

  function menu() {
    mapa = MAPA;
    const p = page(ctx.porta?.disponible ? 'menu junto' : 'menu', `${tide(690, 800, `<g class="bicho"><g transform="${view.compact ? 'translate(690 420) rotate(9) scale(1.02)' : 'translate(530 468) rotate(7) scale(1.02)'}">${sharkSvg()}</g></g>`)}${logoSvg()}<div class="menu-ops"></div>
${RESCATE ? `<p class="rescate m">${t('mapas.rescate', { mapa: lugar(RESCATE), otro: lugar(MAPA) })}</p>` : ''}<div class="cartela m">${t('menu.reparto')}</div>`);
    const ops = p.querySelector('.menu-ops');
    ops.append(nav.button(t('menu.elegir'), () => open('garaje')), nav.button(t('menu.mapa'), () => open('mapas')), nav.button(t('menu.rapida'), () => G().startRace({})), ...(ctx.porta?.disponible ? [nav.button(t('menu.amigo'), () => open('sala'))] : []), nav.button(t('menu.ajustes'), () => open('ajustes'), 'medio'), nav.button(t('menu.controles'), () => open('controles'), 'medio'), nav.link(t('menu.donar'), DONATE, 'dona'));
    return p;
  }

  /** Jugar con amigos: crear la sala, mandarles el enlace y ver quien ha llegado. Se vuelve a pintar con cada novedad (evento 'sala'). */
  function sala() {
    const po = ctx.porta, net = ctx.net, mal = net?.fallo ?? (po.fallo && 'fallo'), dins = !!net?.estat && !mal, crea = () => po.crea(), fuera = () => { po.surt(); open('menu'); };
    const diu = () => (mal || !po.codi || !dins || (net.trencada && !net.tallat) ? t('sala.' + (mal || (!po.codi ? 'bajada' : dins ? 'nocarga' : 'conecta'))) : net.frase);
    const p = page('amigo', `${tide(700, 860)}<div class="hoja"><h1 class="m gastado">${t('sala.titulo')}</h1><p class="bajada">${diu()}</p><div class="pila"></div></div>`), pila = p.querySelector('.pila');
    // si los demas solo han cambiado de coche no se repinta: se perderian la pulsacion a medias y el «¿seguro?». La cuenta atras la lleva tick
    const clau = () => JSON.stringify([po.codi, po.fallo, ctx.net?.fallo, ctx.net?.tallat, ctx.net?.trencada, ctx.net?.estat && { ...ctx.net.estat, surt: 0, ara: 0 }]), era = clau(); p.canviada = () => ctx.net !== net || clau() !== era;
    if (!po.codi) { pila.append(nav.button(t('sala.crear'), crea), nav.button(t('menu.volver'), () => { po.fallo = false; open('menu'); })); nav.back = () => open('menu'); return p; }
    // salir pide una segunda pulsacion: al crear la sala, este boton aparece justo donde se acaba de pulsar
    nav.back = mal ? fuera : () => { nav.focus(nav.rows.length - 1); nav.pick(); };
    if (mal) pila.append(nav.button(t(mal === 'llena' ? 'sala.crear' : 'sala.reintentar'), () => (mal === 'llena' ? crea() : mal === 'version' ? location.reload() : po.entra(po.codi))));
    if (dins) {
      const como = (g) => (!g ? 'falta' : !g.viu ? 'cortado' : g.llest ? 'listo' : net.estat.corren.includes(g.lloc) ? 'corre' : 'esta'), L = net.estat.gent.map((g) => (g.lloc === net.jo ? { ...g, viu: !net.tallat } : g)), enlace = po.enlace, baj = p.querySelector('.bajada');
      while (L.length < 4) L.push(null); p.tick = () => { const s = diu(); if (baj.textContent !== s) baj.textContent = s; }; // la cuenta atras va bajando
      pila.before(el(`<div class="quien">${L.map((g) => `<div class="${como(g)}"><i></i>${g ? `<b class="m">${g.lloc === net.jo ? t('sala.tu') : t('sala.jugador', { n: g.lloc + 1 })}</b>` : ''}<span>${t('sala.' + como(g))}</span></div>`).join('')}</div>`));
      const b = nav.button(t('sala.enviar'), async () => {
        const dice = (k) => { const s = b.querySelector('span'); s.textContent = t(k); setTimeout(() => { s.textContent = t('sala.enviar'); }, 2500); };
        if (MOVIL && navigator.share) try { await navigator.share({ title: 'MAREA ROJA', text: t('sala.invita'), url: enlace }); return; } catch (e) { if (e.name === 'AbortError') return; }
        try { await navigator.clipboard.writeText(enlace); dice('sala.copiado'); } catch { dice('sala.copialo'); getSelection()?.selectAllChildren(p.querySelector('.enlace')); } // con el mando, o sin https, el navegador no deja: se copia a mano
      }, 'envia');
      pila.append(b, nav.button(t('mapas.garaje'), () => open('garaje'))); if (net.amo && !net.altres.some((g) => net.estat.corren.includes(g.lloc))) pila.append(nav.button(t('menu.mapa'), () => open('mapas'), 'sec'));
      pila.after(el(`<p class="enlace">${enlace.replace(/^https?:\/\//, '')}</p>`));
    }
    pila.append(mal ? nav.button(t('sala.salir'), fuera, 'sec') : nav.sure(t('sala.salir'), fuera, 'sec')); return p;
  }

  function mapas() {
    const g = G(), p = page('mapas', `${tide(560, 700)}<div class="hoja"><h1 class="m gastado">${t('mapas.titulo')}</h1><p class="bajada">${t('mapas.bajada')}</p><div class="ficha-m"></div><div class="pila"></div></div><div class="postales" style="--n:${MAPAS.length}"></div>`);
    const box = p.querySelector('.postales'), info = p.querySelector('.ficha-m'), salir = () => g.elegirMapa(mapa);
    const bs = MAPAS.map((id) => { const b = el(`<button type="button" tabindex="-1">${postal(id)}<em class="m">${lugar(id)}</em></button>`); b.addEventListener('click', () => { pick(id); ctx.events.emit('ui:pick'); }); return b; }); box.append(...bs);
    const row = { el: box, side: (s) => pick(MAPAS[(MAPAS.indexOf(mapa) + s + MAPAS.length) % MAPAS.length]) }; nav.add(row); row.pick = salir; // despues de add(): el toque lo atiende cada postal, que elige pero no se va
    const go = nav.button('', salir); p.querySelector('.pila').append(go, nav.button(t('menu.volver'), () => open('menu')));
    function pick(id) {
      mapa = id; bs.forEach((b, i) => b.classList.toggle('si', MAPAS[i] === id)); const { lap } = g.recordsOf(id);
      info.innerHTML = `<h2 class="m">${lugar(id)}</h2><p>${t(`mapas.${id}.lema`)}</p><p class="m">${t('mapas.largo', { km: dec(KM[id], 1) })}<br>${t('cuenta.record')}: ${lap ? g.fmt(lap) : t('cuenta.porHacer')}</p>${id === MAPA ? '' : `<p class="avisa">${t('mapas.nota')}</p>`}`;
      go.querySelector('span').textContent = id === MAPA ? t('mapas.garaje') : t('mapas.ir', { mapa: lugar(id) });
    }
    nav.back = () => open('menu'); pick(mapa); return p;
  }

  function garaje() {
    const g = G(), defs = g.CAR_DEFS, p = page('garaje', `<div class="papel ficha"></div><div class="cartel-coches"></div><div class="taller"></div>`);
    const ficha = p.querySelector('.ficha'), tabs = p.querySelector('.cartel-coches'), taller = p.querySelector('.taller');
    const range = (f, v) => { const a = defs.map(f), lo = Math.min(...a), hi = Math.max(...a); return Math.round(2 + (8 * (v - lo)) / (hi - lo)); };
    const STATS = [['velocidad', (d) => d.topSpeed], ['empuje', (d) => d.power / d.mass], ['agarre', (d) => d.grip], ['blindaje', (d) => d.armor], ['peso', (d) => d.mass]];
    let id = S().garage.car, paintRow = null; const free = () => g.isUnlocked(id);
    const btns = defs.map((d) => { const b = el(`<button type="button" tabindex="-1" class="${g.isUnlocked(d.id) ? '' : 'no'}" style="--c:${g.isUnlocked(d.id) ? d.color : ''}">${carSvg(d.id)}<em class="m">${t(`coche.${d.id}.nombre`)}</em></button>`); b.addEventListener('click', () => { pick(d.id); ctx.events.emit('ui:pick'); }); return b; });
    tabs.append(...btns);
    // arriba, de la segunda fila a la primera; abajo sale siempre al taller, para no cambiar de coche sin querer
    nav.add({ el: tabs, up() { const k = defs.findIndex((d) => d.id === id) - 5; return k >= 0 && (pick(defs[k].id), true); }, side: (s) => pick(defs[(defs.findIndex((d) => d.id === id) + s + defs.length) % defs.length].id) });
    function pick(k) {
      id = k; if (free()) g.selectCar(k); else g.showroom.show(k);
      const d = carDef(k), title = t(`coche.${k}.nombre`); btns.forEach((b, i) => b.classList.toggle('si', defs[i].id === k));
      btns.forEach((b, i) => { if (g.isUnlocked(defs[i].id)) b.style.setProperty('--c', g.paintOf(defs[i].id)[0]); });
      ficha.innerHTML = `<h1 class="m ${title.length > 9 ? 'largo' : ''}">${title}</h1><p class="lema">${t(`coche.${k}.lema`)}</p><p class="piloto m">${t('garaje.piloto', { piloto: d.driver })}</p><p class="historia">${t(`coche.${k}.historia`)}</p>${STATS.map(([s, f]) => { const v = range(f, f(d)); return `<div class="dato m"><span>${t('garaje.' + s)}</span><div class="dientes">${'<i class="si"></i>'.repeat(v)}${'<i></i>'.repeat(10 - v)}</div></div>`; }).join('')}${free() ? '' : `<div class="candado m">${t('garaje.candado')}</div>`}`;
      fillPaint(); go.firstElementChild.nextElementSibling.textContent = t(free() ? 'garaje.correr' : 'garaje.ajeno');
    }
    // la fila de pintura se rehace con cada coche
    const holder = el('<div></div>'); taller.append(holder);
    function fillPaint() {
      const list = g.paints(carDef(id)), now = () => S().garage.paint[id] ?? 0;
      const row = el(`<div class="fila m"><b>${t('garaje.pintura')}</b><div class="elige">${list.map((c, i) => `<button type="button" tabindex="-1" class="color" style="--a:${c[0]};--b:${c[1]}" aria-label="${t('pintura.' + c[2])}"></button>`).join('')}</div><div class="nota nombre"></div></div>`), bs = [...row.querySelectorAll('button')];
      const show = () => { bs.forEach((b, i) => b.classList.toggle('si', i === now())); row.querySelector('.nombre').textContent = free() ? t('pintura.' + list[now()][2]) : ''; };
      const put = (i) => { if (!free()) return; g.setPaint((i + list.length) % list.length); show(); btns[defs.findIndex((d) => d.id === id)].style.setProperty('--c', list[now()][0]); };
      bs.forEach((b, i) => b.addEventListener('click', () => put(i))); show();
      paintRow.side = (s) => put(now() + s); if (holder.firstChild) holder.firstChild.replaceWith(row); else holder.append(row);
    }
    paintRow = { el: holder, side() {} }; nav.add(paintRow);
    // el foco se marca en la fila de dentro
    new MutationObserver(() => holder.firstChild?.classList.toggle('on', holder.classList.contains('on'))).observe(holder, { attributes: true, childList: true });
    const mando = p.mando = !ctx.net || ctx.net.amo; // en una sala, las vueltas y la dificultad son las de quien la creo
    if (mando) taller.append(
      nav.choice(t('garaje.dificultad'), Object.values(g.DIFFICULTIES).map((d) => ({ id: d.id, html: t(`dificultad.${d.id}.nombre`) })), () => S().garage.difficulty, (v) => g.setOption('difficulty', v), (v) => t(`dificultad.${v}.nota`)),
      nav.choice(t('garaje.vueltas'), g.LAP_OPTIONS.map((l) => ({ id: l, html: String(l) })), () => S().garage.laps, (v) => g.setOption('laps', v)));
    const ya = el('<div class="ya"></div>'), go = nav.button(t('garaje.correr'), () => { if (free()) g.startRace({ carId: id }); }); taller.append(ya); ya.append(go, nav.button(t('menu.volver'), () => open('menu'), 'sec'));
    nav.back = () => open('menu'); pick(id); nav.start = nav.rows.length - 2; return p;
  }

  function ajustes(from) {
    const g = G(), s = S().settings, set = (k) => (v) => g.setSetting(k, v), get = (k) => () => S().settings[k];
    const p = page('ajustes', `${from === 'pausa' ? '<div class="velo"></div>' : ''}${tide(790, 1080)}<div class="hoja"><h1 class="m gastado">${t('ajustes.titulo')}</h1><p class="bajada">${t('ajustes.bajada')}</p></div><p class="pie">${t('ajustes.credito')}</p>`), h = p.querySelector('.hoja');
    h.append(
      nav.choice(t('ajustes.idioma'), LANGS.map(([id, html]) => ({ id, html, cls: 'leng' })), getLang, set('lang')),
      nav.choice(t('ajustes.calidad'), (MOVIL ? ['movil', 'baja', 'media'] : ['baja', 'media', 'alta', 'ultra']).map((id) => ({ id, html: t('ajustes.' + id) })), () => s.quality ?? ctx.render?.quality ?? 'alta', set('quality')),
      nav.slider(t('ajustes.volumen'), 0, 1, 0.05, get('master'), set('master')), nav.slider(t('ajustes.musica'), 0, 1, 0.05, get('music'), set('music')), nav.slider(t('ajustes.efectos'), 0, 1, 0.05, get('sfx'), set('sfx')),
      nav.slider(t('ajustes.giro'), 0.5, 1.5, 0.05, get('steer'), set('steer')), nav.slider(t('ajustes.marcador'), 0.7, 1.3, 0.05, get('hud'), set('hud')));
    const pila = el('<div class="pila"></div>'); h.append(pila); const back = () => open(from === 'pausa' ? 'pausa' : 'menu'); pila.append(nav.button(t('menu.volver'), back)); nav.back = back; return p;
  }

  function controles(from) {
    const K = (...a) => a.map((k) => `<kbd>${k}</kbd>`).join(''), R = [
      ['acelerar', K('W', 'S'), K('RT', 'LT')], ['girar', K('A', 'D'), K(t('tecla.stickIzq'))], ['manual', K(t('tecla.espacio')), K('A')], ['nitro', K(t('tecla.mayus')), K('RB')],
      ['reparar', K(t('tecla.retroceso')), K('X')], ['grua', K('R'), K(t('tecla.atras'))], ['atras', K('B'), K(t('tecla.stickDer'))], ['camara', K('C'), K('Y')], ['claxon', K('H'), K('B')], ['mapa', K('Tab'), ''], ['esconder', K('F'), ''], ['pausa', K('Esc', 'P'), K(t('tecla.menu'))]];
    if (ctx.input.tactil) return dedos(from);
    const p = page('', `${from === 'pausa' ? '<div class="velo"></div>' : ''}${tideSvg(840)}<div class="hoja"><h1 class="m gastado">${t('controles.titulo')}</h1><p class="bajada">${t('controles.bajada')}</p><div class="teclas"><span></span><span class="cab m">${t('controles.teclado')}</span><span class="cab m">${t('controles.mando')}</span>${R.map((r) => `<span>${t('controles.' + r[0])}</span><span>${r[1]}</span><span>${r[2]}</span>`).join('')}</div></div>`);
    const pila = el('<div class="pila" style="margin-top:3.4rem"></div>'); p.querySelector('.hoja').append(pila); const back = () => open(from === 'pausa' ? 'pausa' : 'menu'); pila.append(nav.button(t('menu.volver'), back)); nav.back = back; return p;
  }

  /** Controles cuando se juega con los dedos: los mismos dibujos que en carrera. */
  function dedos(from) {
    const R = [['flecha', 'tactil.girar'], ['gas', 'tactil.acelera'], ['freno', 'tactil.frena'], ['nitro', 'tactil.nitro'], ['derrape', 'tactil.derrapa'], ['reparacion', 'tactil.repara'], ['gancho', 'controles.grua'], ['camara', 'tactil.camara'], ['bandera', 'tactil.mapa'], ['pausa', 'controles.pausa']];
    const p = page('', `${from === 'pausa' ? '<div class="velo"></div>' : ''}${tide(960, 1240)}<div class="hoja ancha"><h1 class="m gastado">${t('controles.titulo')}</h1><p class="bajada">${t('tactil.bajada')}</p><div class="dedos">${R.map(([i, k]) => `<div><i>${svgIcon(i)}</i>${t(k)}</div>`).join('')}</div><p class="truco">${t('tactil.truco')}</p>${boxedIn() ? `<p class="truco">${t('tactil.inicio')}</p>` : ''}<div class="pila"></div></div>`);
    const back = () => open(from === 'pausa' ? 'pausa' : 'menu'); p.querySelector('.pila').append(nav.button(t('menu.volver'), back)); nav.back = back; return p;
  }

  function pausa() {
    const g = G(), p = page('', `<div class="velo"></div>${tide(620, 800)}<div class="hoja"><h1 class="m gordo gastado">${t('pausa.titulo')}</h1><p class="bajada">${t(ctx.net ? 'sala.pausa' : 'pausa.bajada')}</p><div class="pila"></div></div>`), pila = p.querySelector('.pila');
    pila.append(nav.button(t('pausa.seguir'), () => g.pause(false)), ...(ctx.net ? [] : [nav.sure(t('pausa.reiniciar'), () => g.restart())]), nav.button(t('menu.ajustes'), () => open('ajustes', 'pausa')), nav.button(t('menu.controles'), () => open('controles', 'pausa')), nav.sure(t('pausa.abandonar'), () => g.toMenu()));
    nav.back = () => g.pause(false); return p;
  }

  function resultados() {
    const g = G(), r = g.result, st = r.stats, sum = st.killCredits + st.crashCredits + st.wreckCredits + st.styleCredits + st.comboBonus + (st.prize ?? 0), base = g.diff.credits, other = r.credits - (base + sum - st.spent);
    const lines = [['bote', '', base], ['atropellos', st.kills, st.killCredits], ['golpes', st.crashes, st.crashCredits], ['desguaces', r.rivals.mine, st.wreckCredits], ['vuelos', '', st.styleCredits], ['combos', r.combo ? t('cuenta.mejorCombo', { n: r.combo }) : '', st.comboBonus], ['varios', '', other], ['premio', '', st.prize ?? 0], ['taller', '', -st.spent]].filter((l) => l[2]);
    const X = [['tiempo', g.fmt(r.elapsed)], ['rapida', r.bestLap ? g.fmt(r.bestLap) : t('cuenta.ninguna')], ['punta', `${Math.round(st.topSpeed)} km/h`], ['record', r.lapRecord ? g.fmt(r.lapRecord) : t('cuenta.porHacer')], ['vuelo', `${dec(st.bestAir, 1)} s`], ['derrape', `${Math.round(st.bestDrift)} m`]];
    const news = [r.news.time && t('cuenta.recCarrera'), r.news.lap && t('cuenta.recVuelta'), r.news.credits && r.credits > base && t('cuenta.recCreditos'), ...r.unlocked.map((id) => t('cuenta.tuyo', { coche: t(`coche.${id}.nombre`) }))].filter(Boolean);
    const marks = [r.zombies.total && t('cuenta.banistas', { n: r.zombies.killed, total: r.zombies.total }), r.rivals.total && t('cuenta.rivales', { n: r.rivals.down, total: r.rivals.total })].filter(Boolean);
    const sello = t(r.win ? 'cuenta.pagado' : 'cuenta.moroso');
    const mesa = () => `${t('cuenta.mesa', { puesto: r.position, dificultad: r.difficulty, vueltas: t(r.laps === 1 ? 'cuenta.vuelta1' : 'cuenta.vueltasN', { n: r.laps }) })}${marks.length ? ` ${marks.join(', ')}.` : ''}`;
    const p = page('fin', `${tide(680, 800)}<div class="hoja"><h1 class="m gastado">${r.title}</h1><p class="bajada">${r.phrase}</p>${ctx.net ? '<ol class="ordre"></ol>' : ''}${news.map((x) => `<p class="aviso-r m">${x}</p>`).join('')}<div class="pila"></div></div>
<div class="papel cuenta"><h2 class="m">${t('cuenta.local')}</h2><p class="dir">${mesa()}</p>
${lines.map((l) => `<div class="linea m ${l[2] < 0 ? 'menos' : ''}"><span>${t('cuenta.' + l[0])}</span>${l[1] !== '' ? `<small>${typeof l[1] === 'number' ? '×' : ''}${l[1]}</small>` : ''}<u></u><b data-n="${l[2]}" style="font-weight:400">0</b></div>`).join('')}
<div class="linea total m"><span>${t('cuenta.total')}</span><u style="border:0"></u><b data-n="${r.credits}" style="font-weight:400">0</b></div><div class="extras">${X.map(([a, b]) => `<span>${t('cuenta.' + a)}<b>${b}</b></span>`).join('')}</div><div class="sello m gastado2 ${sello.length > 7 ? 'largo' : ''}">${sello}</div></div>`);
    p.querySelector('.pila').append(nav.button(t('cuenta.otra'), () => g.restart()), nav.button(t('cuenta.garaje'), () => open('garaje')), nav.button(t('cuenta.menu'), () => g.toMenu()));
    nav.back = () => g.toMenu();
    // en una sala, quien ha llegado y quien aun corre; se pone al dia con cada novedad (evento 'sala')
    p.ordre = () => { const o = p.querySelector('.ordre'); if (!o || !ctx.net) return; p.querySelector('.dir').textContent = mesa(); o.innerHTML = ctx.net.taula.map((f, i) => `<li class="${f.jo ? 'jo ' : ''}${f.k}"><i class="m">${f.k === 'ha' ? i + 1 : ''}</i><b class="m">${f.jo ? t('sala.tu') : f.nom}</b><span>${f.k === 'ha' ? g.fmt(f.temps) : f.k === 'cec' ? '—' : t(f.k === 'fora' ? 'sala.rinde' : 'sala.corre')}</span></li>`).join(''); }; p.ordre();
    // recuento: línea a línea, con las cifras corriendo. Cualquier tecla no lo salta: dura menos de cuatro segundos.
    const L = [...p.querySelectorAll('.linea')]; let T = -0.75, seen = -1; // espera a que caiga la cuenta
    p.tick = (dt) => {
      T += dt; const step = 0.3;
      L.forEach((row, i) => { const k = Math.min(1, (T - i * step) / (i === L.length - 1 ? 0.7 : 0.26)); if (k <= 0) return; if (i > seen) { seen = i; row.classList.add('ya'); ctx.events.emit('ui:count'); } const b = row.querySelector('[data-n]'); if (b._k !== k) { b._k = k; b.textContent = n(+b.dataset.n * (1 - (1 - k) ** 2)); } });
      const end = L.length * step + 0.5; if (T > end) p.querySelector('.extras').classList.add('ya');
      if (T > end + 0.25 && !p.done) { p.done = true; p.querySelector('.sello').classList.add('ya'); ctx.events.emit('ui:stamp'); }
    };
    return p;
  }
  return { menu, sala, mapas, garaje, ajustes, controles, pausa, resultados };
}
