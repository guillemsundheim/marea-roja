// Interfaz: cartel de serie B + pegatina de surf. Solo lee ctx.game y llama a sus métodos.
import { gamepad } from '../core/input.js';
import { MOVIL } from '../core/device.js';
import { CSS } from './css.js';
import { CSS_MOVIL } from './cssMovil.js';
import { createTouch, fullscreen } from './touch.js';
import { loadFont } from './font.js';
import { installTextures } from './textures.js';
import { curtainSvg, sharkSvg } from './logo.js';
import { Nav, el } from './nav.js';
import { createHud } from './hud.js';
import { createScreens } from './screens.js';
import { t as tr } from '../core/i18n.js';

const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };

export async function createUi(ctx) {
  const { events } = ctx, style = document.createElement('style'); style.textContent = CSS + CSS_MOVIL; document.head.append(style);
  const root = el('<div id="ui"></div>'), layer = el('<div></div>'), curtain = el(`<div class="cortina">${curtainSvg()}<svg class="fondo" viewBox="-260 -20 520 560" aria-hidden="true">${sharkSvg(true)}</svg><p><b class="m"></b><span></span></p></div>`);
  document.getElementById('ui')?.remove(); await loadFont(); installTextures(root);
  const hud = createHud(ctx, root); root.append(layer, curtain); document.body.append(root);
  // El «¡Písale!» de la salida (.cuenta3 b.ya) es el primer cartel que obliga al navegador a preparar como lo junta con lo demas: un tiron de 35 ms. Uno como el, del color del fondo y casi transparente, se lo deja hecho sobre la pantalla de carga. La opacidad tiene que ir en la animacion: fija y tan baja, el navegador ni lo pinta y no sirve
  const ensayo = el(`<b class="ensayo" aria-hidden="true">${tr('hud.ya')}</b>`); document.body.append(ensayo); events.on('ready', () => ensayo.remove());
  const touch = createTouch(ctx, root, root.querySelector('.hud')), turn = el(`<div class="gira"><svg viewBox="0 0 100 100" aria-hidden="true"><g><path d="M29 6 70 3 73 95 31 97Z" fill="#0b2f36"/><path d="M34 14 66 12 68 84 36 86Z" fill="#f3e3c3"/><path d="M40 78C42 60 48 46 62 40 57 52 57 66 62 78Z" fill="#c4161c"/></g></svg><b class="m"></b><span></span></div>`);
  root.append(turn); turn.addEventListener('click', fullscreen);
  const nav = new Nav(events), G = () => ctx.game, busy = () => covered || !!G()?.loading; // con la marea subiendo no se toca nada
  for (const t of ['click', 'pointerdown', 'pointermove']) layer.addEventListener(t, (e) => { if (busy()) { e.stopPropagation(); e.preventDefault(); } }, true);
  let screen = null, name = '', shown = null, stamp = 0, covered = false, padT = 0, padDir = '';

  const view = { get compact() { return root.classList.contains('compacto'); } }, screens = createScreens(ctx, nav, open, view);
  /** open('garaje') y open('menu') pasan por los estados del juego; el resto son subpantallas. */
  function open(to, from) {
    if (to === 'garaje' && G().state !== 'garage') { G().toGarage(); return; }
    if (to === 'menu' && G().state !== 'menu') { G().toMenu(); return; }
    render(to, from);
  }
  let cameFrom;
  function render(to, from) {
    if (to === 'menu' && ctx.porta?.codi) to = 'sala'; // dentro de una sala, el menu es ella
    cameFrom = from; nav.clear(); nav.start = 0; screen?.remove(); screen = null; name = to; stamp = performance.now(); if (!to) return;
    screen = screens[to](from); layer.append(screen); nav.focus(nav.start ?? 0, true);
  }
  function sync() {
    const s = G()?.state; if (s === shown) return; const was = shown; shown = s;
    hud.show(s === 'race' || s === 'countdown', was === 'paused');
    render({ menu: 'menu', garage: 'garaje', paused: 'pausa', results: 'resultados' }[s] ?? '');
    document.body.style.cursor = s === 'race' || s === 'countdown' ? 'none' : '';
    // el coche del garaje se desplaza a la derecha del cartel
    if (ctx.camRig && 'shift' in ctx.camRig) ctx.camRig.shift = s === 'garage' ? 0.6 : 0;
    else if (ctx.camera) { ctx.camera.filmOffset = s === 'garage' ? -3.4 : 0; ctx.camera.updateProjectionMatrix(); }
  }
  events.on('game:state', sync);
  const again = () => { if (!screen || name === 'resultados') return; const row = nav.i; render(name, cameFrom); screen.classList.remove('entra'); nav.focus(row, true); }; // la misma pantalla sin volver a entrar
  const signs = () => { turn.querySelector('b').textContent = tr('tactil.gira'); turn.querySelector('span').textContent = tr('tactil.giraSub'); }; signs();
  events.on('lang', () => { signs(); again(); }); events.on('ui:tactil', () => { hud.refit(); if (name === 'controles') again(); });
  events.on('sala', () => { if (name === 'resultados') screen.ordre?.(); if (name === 'menu' || name === 'sala') { if (name === 'sala') { if (screen.canviada()) again(); } else if (ctx.porta.codi || ctx.porta.fallo) render('sala'); } else if (name === 'garaje' && screen.mando !== (!ctx.net || ctx.net.amo)) { const i = nav.i, fin = nav.rows.length - i; render(name, cameFrom); screen.classList.remove('entra'); nav.focus(i < 2 ? i : fin <= 2 ? nav.rows.length - fin : nav.start, true); } }); // al entrar en la sala se sabe quien manda: salen o se van las vueltas y la dificultad
  layer.addEventListener('click', (e) => { if (!e.target.closest('a,.envia')) fullscreen(); }, true); // el navegador solo la concede desde un toque

  const fresh = () => performance.now() - stamp < 60; // el mismo toque que abre una pantalla no la maneja
  events.on('key', (c) => { if (!screen || busy() || fresh()) return; if (KEYS[c]) nav.dir(KEYS[c]); else if (c === 'Space') nav.pick(); });
  for (const d of ['up', 'down', 'left', 'right']) events.on('action:' + d, () => { if (screen && !busy()) nav.dir(d); });
  events.on('action:confirm', () => { if (screen && !busy() && !fresh()) nav.pick(); });
  for (const a of ['pause', 'horn']) events.on('action:' + a, () => { if (screen && !busy() && !fresh() && nav.back) { events.emit('ui:back'); nav.back(); } });

  function stick(dt) { // palanca izquierda como cruceta, con repetición
    const pad = gamepad(); if (!pad || !screen || busy()) return;
    const [x, y] = pad.axes, d = Math.abs(y) > 0.55 ? (y < 0 ? 'up' : 'down') : Math.abs(x) > 0.55 ? (x < 0 ? 'left' : 'right') : '';
    if (d !== padDir) { padDir = d; padT = 0.42; if (d) nav.dir(d); } else if (d && (padT -= dt) <= 0) { padT = 0.14; nav.dir(d); }
  }
  let hudScale = 1, upright = false;
  function resize() {
    const W = innerWidth, H = innerHeight, small = MOVIL && Math.min(W, H) < 600, was = view.compact; // telefono: letra grande y menus propios
    const s = small ? Math.min(W / 1000, H / 600) : Math.min(W / 1600, H / 900), wide = W / (10 * s); hudScale = G()?.save?.settings.hud ?? 1;
    const z = MOVIL ? Math.min(hudScale * (small ? 0.78 : 1), wide / 128) : hudScale; // tope: que la vuelta no pise el reloj
    document.documentElement.style.fontSize = `${(10 * s).toFixed(3)}px`; root.querySelector('.hud').style.zoom = String(z);
    root.style.setProperty('--ancho', wide); root.style.setProperty('--z', String(z)); root.classList.toggle('compacto', small); root.classList.toggle('dedo', MOVIL && !small); hud.refit(); touch.resize();
    if (was !== small) again();
    turn.classList.toggle('ver', upright = MOVIL && H > W);
  }
  resize(); sync();
  return {
    root, hud, open, touch,
    resize,
    update() {
      const dt = ctx.time.realDt || 0; if (!G()) return; if (upright && !G().ending) G().pause?.(true); sync(); // de pie no se puede conducir, tampoco si se giro mientras cargaba
      if ((G().save?.settings.hud ?? 1) !== hudScale) resize();
      if (G().loading !== covered) { covered = G().loading; if (covered) { const tips = [...tr('cortina.consejos').filter((_, i) => !ctx.net || i < 2 || i > 4), /* en una sala no hay tiempo que ganar, ni coches que desbloquear, ni meta que recuperar */ ...tr(ctx.input.tactil ? 'cortina.tactil' : 'cortina.teclado')]; curtain.querySelector('b').textContent = tr('cortina.titulo'); curtain.querySelector('span').textContent = tips[(Math.random() * tips.length) | 0]; } curtain.className = covered ? 'cortina tapa' : 'cortina sale'; if (!covered) setTimeout(() => { if (!covered) curtain.className = 'cortina'; }, 700); }
      stick(dt); touch.update(dt); if (!ctx.paused) hud.update(dt); screen?.tick?.(dt);
    },
  };
}
