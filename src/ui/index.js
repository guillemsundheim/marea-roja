// Interfaz: cartel de serie B + pegatina de surf. Solo lee ctx.game y llama a sus métodos.
import { gamepad } from '../core/input.js';
import { CSS } from './css.js';
import { loadFont } from './font.js';
import { installTextures } from './textures.js';
import { curtainSvg, sharkSvg } from './logo.js';
import { Nav, el } from './nav.js';
import { createHud } from './hud.js';
import { createScreens } from './screens.js';
import { t as tr } from '../core/i18n.js';

const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };

export async function createUi(ctx) {
  const { events } = ctx, style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const root = el('<div id="ui"></div>'), layer = el('<div></div>'), curtain = el(`<div class="cortina">${curtainSvg()}<svg class="fondo" viewBox="-260 -20 520 560" aria-hidden="true">${sharkSvg(true)}</svg><p><b class="m"></b><span></span></p></div>`);
  document.getElementById('ui')?.remove(); await loadFont(); installTextures(root);
  const hud = createHud(ctx, root); root.append(layer, curtain); document.body.append(root);
  const nav = new Nav(events), G = () => ctx.game, busy = () => covered || !!G()?.loading; // con la marea subiendo no se toca nada
  for (const t of ['click', 'pointerdown', 'pointermove']) layer.addEventListener(t, (e) => { if (busy()) { e.stopPropagation(); e.preventDefault(); } }, true);
  let screen = null, name = '', shown = null, stamp = 0, covered = false, padT = 0, padDir = '';

  const screens = createScreens(ctx, nav, open);
  /** open('garaje') y open('menu') pasan por los estados del juego; el resto son subpantallas. */
  function open(to, from) {
    if (to === 'garaje' && G().state !== 'garage') { G().toGarage(); return; }
    if (to === 'menu' && G().state !== 'menu') { G().toMenu(); return; }
    render(to, from);
  }
  let cameFrom;
  function render(to, from) {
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
  events.on('lang', () => { if (!screen) return; const row = nav.i; render(name, cameFrom); screen.classList.remove('entra'); nav.focus(row, true); }); // la misma pantalla, en la otra lengua y sin volver a entrar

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
  let hudScale = 1;
  function resize() {
    const s = Math.min(innerWidth / 1600, innerHeight / 900); hudScale = G()?.save?.settings.hud ?? 1;
    document.documentElement.style.fontSize = `${(10 * s).toFixed(3)}px`; root.querySelector('.hud').style.zoom = String(hudScale);
    root.style.setProperty('--ancho', innerWidth / (10 * s)); hud.refit();
  }
  resize(); sync();
  return {
    root, hud, open,
    resize,
    update() {
      const dt = ctx.time.realDt || 0; if (!G()) return; sync();
      if ((G().save?.settings.hud ?? 1) !== hudScale) resize();
      if (G().loading !== covered) { covered = G().loading; if (covered) { const tips = tr('cortina.consejos'); curtain.querySelector('b').textContent = tr('cortina.titulo'); curtain.querySelector('span').textContent = tips[(Math.random() * tips.length) | 0]; } curtain.className = covered ? 'cortina tapa' : 'cortina sale'; if (!covered) setTimeout(() => { if (!covered) curtain.className = 'cortina'; }, 700); }
      stick(dt); if (!ctx.paused) hud.update(dt); screen?.tick?.(dt);
    },
  };
}
