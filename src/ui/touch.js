// Mandos en pantalla. Pulgar izquierdo: volante flotante (nace donde se apoya el dedo). Pulgar derecho: gas, freno, nitro y
// derrape; el dedo pasa de uno a otro sin levantarse. Escribe en ctx.input.touch y lo demas sale como 'action:*', igual que las teclas.
import { MOVIL } from '../core/device.js';
import { gamepad } from '../core/input.js';
import { el } from './nav.js';
import { svgIcon } from './icons.js';
import { t as tr } from '../core/i18n.js';

const PEDALS = ['gas', 'freno', 'nitro', 'derrape'], DEAD = 0.07, HOLD = 280, TAP = 450, SLIP = 10;

/** iPhone o iPad: ahi la pantalla completa es la de la pantalla de inicio. En el iPad el navegador la da, pero la quita al deslizar un dedo hacia abajo. */
export const APPLE = MOVIL && 'standalone' in navigator;
/** Pantalla completa y apaisada, si el aparato deja. Llamar desde un toque. */
export function fullscreen() {
  const d = document.documentElement, lock = () => screen.orientation?.lock?.('landscape').catch(() => {});
  if (!MOVIL || APPLE || document.fullscreenElement || !document.fullscreenEnabled) return;
  try { d.requestFullscreen({ navigationUI: 'hide' }).then(lock, () => {}); } catch { /* sin permiso: se juega con la barra a la vista */ }
}

export function createTouch(ctx, root, hudEl) {
  const { events, input } = ctx, T = input.touch, fingers = new Map();
  const box = el(`<div class="mandos"><div class="riel">${svgIcon('flecha')}${svgIcon('flecha', 'der')}<em class="m" data-t="tactil.desliza"></em></div><div class="bola"></div>
${PEDALS.map((p) => `<div class="pedal ${p}" data-p="${p}">${p === 'nitro' ? '<s></s>' : ''}${svgIcon(p)}<em class="m" data-t="${p === 'nitro' ? 'controles.nitro' : 'tactil.' + p}"></em></div>`).join('')}
<div class="boton pausa" data-a="pause">${svgIcon('pausa')}</div><div class="boton camara" data-a="camera">${svgIcon('camara')}</div><div class="boton gancho" data-a="recover">${svgIcon('gancho')}</div></div>`);
  root.insertBefore(box, hudEl); // debajo del marcador: el mapa, la chapa y el cartel de reparar atienden su propio toque
  const rail = box.querySelector('.riel'), ball = box.querySelector('.bola'), pedals = PEDALS.map((p) => ({ p, e: box.querySelector('.' + p), x: 0, y: 0, r: 1 })), tank = box.querySelector('.nitro s');
  const label = () => { for (const e of box.querySelectorAll('[data-t]')) e.textContent = tr(e.dataset.t); }; label(); events.on('lang', label);
  // Lo que cuesta dinero (chapa, gancho, cartel) y el mapa caen donde se apoya el pulgar que gira: vale un toque limpio, y si el dedo se desliza es volante
  const spots = [['.revive', 'confirm'], ['.mapa', 'map'], ['.chapa', 'repair']].map(([q, a]) => [hudEl.querySelector(q), a]), inside = (e, x, y) => {
    // Safari hasta 26.3 y Chrome hasta 127 dan estas medidas sin el zoom del marcador: la escala sale de compararlo con los mandos, que ocupan lo mismo
    const r = e.getBoundingClientRect(), k = box.getBoundingClientRect().width / hudEl.getBoundingClientRect().width; return r.width > 0 && x >= r.left * k && x <= r.right * k && y >= r.top * k && y <= r.bottom * k;
  };
  let wreckT = 0, towed = 0;
  let shown = false, home = { x: 0, y: 0 }, reach = 50, ox = 0, guide = 0, filled = -1;

  function measure() {
    const mid = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; };
    for (const p of pedals) Object.assign(p, mid(p.e));
    ox = box.getBoundingClientRect().left; home = { x: rail.offsetLeft + rail.offsetWidth / 2 + ox, y: rail.offsetTop + rail.offsetHeight / 2 }; reach = rail.offsetWidth * 0.33;
  }
  const place = (x, y, k) => { rail.style.transform = `translate(${(x - home.x).toFixed(1)}px,${(y - home.y).toFixed(1)}px)`; ball.style.transform = `translate(${(x + k * reach - home.x).toFixed(1)}px,${(y - home.y).toFixed(1)}px)`; };
  /** Pedal bajo el dedo. Manda el mas cercano, con algo de ventaja para el que ya pisaba; lejos de todos no cambia nada. */
  function under(x, y, now, far) {
    let best = now, bd = far; for (const q of pedals) { const d = Math.hypot(x - q.x, y - q.y) / q.r - (q.p === now ? 0.15 : 0); if (d < bd) { bd = d; best = q.p; } }
    return best;
  }
  function compose() {
    let on = new Set(), gas = false; T.steer = 0;
    for (const f of fingers.values()) {
      if (f.role === 'giro') { const a = Math.abs(f.k); T.steer = a < DEAD ? 0 : Math.sign(f.k) * Math.min(1, (a - DEAD) / (1 - DEAD)) ** 1.35; }
      if (f.role === 'pie') { on.add(f.p); if (f.p === 'freno') f.gas = false; else if (f.p !== 'derrape') f.gas = true; gas ||= f.gas; }
    }
    T.throttle = gas ? 1 : 0; T.brake = on.has('freno') ? 1 : 0; T.nitro = on.has('nitro') ? 1 : 0; T.handbrake = on.has('derrape') ? 1 : 0;
    for (const q of pedals) q.e.classList.toggle('pisa', on.has(q.p) || (q.p === 'gas' && gas));
  }
  const canSteer = (x, y) => x - ox < box.clientWidth * 0.46 && y > box.clientHeight * 0.3 && ![...fingers.values()].some((f) => f.role === 'giro');
  function steer(id, x, y) { fingers.set(id, { role: 'giro', x0: x, y0: y, k: 0 }); rail.classList.add('pisa'); place(x, y, 0); }
  function tapped(a) {
    if (a === 'confirm' && wreckT < 0.5) return; // recien salido: ese toque iba para otra cosa
    if (a === 'recover') { const now = performance.now(); if (now - towed < 1200) return; towed = now; } // dos toques seguidos no son dos gruas
    events.emit('action:' + a);
  }
  function drop(id) {
    const f = fingers.get(id); if (!f) return; fingers.delete(id); f.e?.classList.remove('pisa');
    if (f.role === 'giro') { rail.classList.remove('pisa'); place(home.x, home.y, 0); }
    if (f.role === 'boton') { clearTimeout(f.wait); if (f.a === 'camera') T.lookBack = false; }
    compose();
  }
  function reset() { for (const id of [...fingers.keys()]) drop(id); Object.assign(T, { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: 0, lookBack: false }); place(home.x, home.y, 0); compose(); }

  box.addEventListener('pointerdown', (e) => {
    e.preventDefault(); drop(e.pointerId); if (!fingers.size) measure(); // al dar media vuelta al telefono cambia el lado de la muesca sin que avise nadie
    if (e.pointerType === 'mouse') box.setPointerCapture(e.pointerId); // el dedo ya viene capturado
    const x = e.clientX, y = e.clientY, b = e.target.closest?.('.boton'), spot = b?.dataset.a === 'recover' ? [b, 'recover'] : spots.find(([s]) => inside(s, x, y));
    if (spot) { fingers.set(e.pointerId, { role: 'toque', e: b, a: spot[1], x, y, t: performance.now() }); b?.classList.add('pisa'); return; }
    if (b) {
      const f = { role: 'boton', e: b, a: b.dataset.a }; fingers.set(e.pointerId, f); b.classList.add('pisa');
      if (f.a === 'camera') f.wait = setTimeout(() => { f.held = true; T.lookBack = true; }, HOLD); else events.emit('action:' + f.a); // la camara espera: si se mantiene, mira atras
      return;
    }
    const p = under(x, y, '', 1.45);
    if (p) fingers.set(e.pointerId, { role: 'pie', p, gas: false });
    else if (canSteer(x, y)) steer(e.pointerId, x, y);
    compose();
  });
  box.addEventListener('pointermove', (e) => {
    let f = fingers.get(e.pointerId); if (!f) return; const x = e.clientX, y = e.clientY;
    if (f.role === 'toque') { if (Math.hypot(x - f.x, y - f.y) < SLIP) return; drop(e.pointerId); if (!canSteer(f.x, f.y)) return; steer(e.pointerId, f.x, f.y); f = fingers.get(e.pointerId); }
    if (f.role === 'pie') { const p = under(x, y, f.p, 1.3); if (p !== f.p) { f.p = p; compose(); } return; }
    if (f.role !== 'giro') return;
    const d = x - f.x0; if (Math.abs(d) > reach) f.x0 = x - Math.sign(d) * reach; // el volante sigue al dedo: contravolantear es inmediato
    f.k = (x - f.x0) / reach; f.y0 = y; place(f.x0, f.y0, f.k); compose();
  });
  const up = (e) => { const f = fingers.get(e.pointerId); if (f?.a === 'camera' && !f.held && e.type === 'pointerup') events.emit('action:camera'); drop(e.pointerId); if (f?.role === 'toque' && e.type === 'pointerup' && performance.now() - f.t < TAP) tapped(f.a); };
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(k, up);

  // ---- quien manda: el ultimo que se ha usado. Un teclado o un mando enchufados al movil esconden los pedales
  function use(on) { if (input.tactil === on) return; input.tactil = on; root.classList.toggle('tactil', on); if (!on) reset(); events.emit('ui:tactil', on); }
  root.classList.toggle('tactil', input.tactil);
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') use(true); }, true);
  events.on('key', () => use(false));

  // ---- el navegador no debe hacer nada suyo con los dedos: ni lupa, ni menu, ni zoom
  for (const e of [box, hudEl]) e.addEventListener('touchstart', (v) => v.preventDefault(), { passive: false }); // en el iPhone evita ademas la lupa y el gesto de volver atras desde el borde
  if (MOVIL) for (const k of ['contextmenu', 'gesturestart', 'dblclick']) addEventListener(k, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('fullscreenchange', () => { if (MOVIL && !document.fullscreenElement && !ctx.game?.ending) ctx.game?.pause?.(true); }); // el gesto de «atras» saca de la pantalla completa

  return {
    reset,
    /** Con los dedos puestos no se sueltan: al seguir tras una pausa Android vuelve a pantalla completa y cambia el tamano. */
    resize() { measure(); if (!shown) { reset(); return; } const w = [...fingers.values()].find((f) => f.role === 'giro'); if (w) place(w.x0, w.y0, w.k); else place(home.x, home.y, 0); },
    update(dt) {
      const G = ctx.game, on = input.tactil && (G?.state === 'race' || G?.state === 'countdown') && !G.ending;
      if (input.tactil) { const pad = gamepad(); if (pad && (pad.buttons.some((b) => b.pressed) || Math.hypot(pad.axes[0], pad.axes[1]) > 0.5)) use(false); }
      if (on !== shown) { shown = on; box.classList.toggle('ver', on); if (on) measure(); reset(); }
      wreckT = G?.revive ? wreckT + dt : 0; if (!on) return;
      if (G.state === 'countdown') guide = 5; else guide -= dt; box.classList.toggle('guia', guide > 0); // los nombres, solo en la salida
      const n = Math.round((ctx.vehicles?.player?.nitro ?? 0) * 40) / 40; if (n !== filled) { filled = n; tank.style.transform = `scaleY(${n})`; }
    },
  };
}
