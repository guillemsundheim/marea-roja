// Teclado + mando + dedos. ctx.input.state: { throttle, brake, steer (+ = derecha), handbrake, nitro }.
import { MOVIL } from './device.js';
const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Backspace']);
let padsOff = false;
/** Mando conectado o undefined. Dentro de un marco sin permiso para mandos el navegador lanza un error: entonces no se vuelve a preguntar. */
export function gamepad() {
  if (padsOff) return undefined;
  try { return navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard'); } catch { padsOff = true; }
}

export function createInput(ctx) {
  const keys = new Set(), state = { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: 0 };
  let padPrev = [];
  // Acciones puntuales -> evento 'action:<nombre>'
  const ACTIONS = { KeyC: 'camera', KeyR: 'recover', Backspace: 'repair', KeyH: 'horn', Escape: 'pause', KeyP: 'pause', Enter: 'confirm', KeyM: 'mute', KeyF: 'photo', Tab: 'map' };
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (PREVENT.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code); ctx.events.emit('key', e.code);
    if (ACTIONS[e.code]) ctx.events.emit('action:' + ACTIONS[e.code]);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const k = (...c) => (c.some((x) => keys.has(x)) ? 1 : 0);
  const PAD = { 3: 'camera', 1: 'horn', 9: 'pause', 0: 'confirm', 8: 'recover', 2: 'repair', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  return {
    keys, state, lookBack: false,
    /** Lo que piden los mandos en pantalla (lo escribe ui/touch.js) y si son ellos los que se usan ahora. */
    touch: { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: 0, lookBack: false }, tactil: MOVIL,
    update() {
      state.throttle = k('KeyW', 'ArrowUp'); state.brake = k('KeyS', 'ArrowDown');
      state.steer = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
      state.handbrake = k('Space'); state.nitro = k('ShiftLeft', 'ShiftRight'); this.lookBack = !!k('KeyB');
      const T = this.touch; if (T.steer) state.steer = T.steer; if (T.lookBack) this.lookBack = true;
      for (const c of ['throttle', 'brake', 'handbrake', 'nitro']) if (T[c]) state[c] = T[c];
      const pad = gamepad();
      if (!pad) return;
      const ax = pad.axes[0], dz = 0.12, v = Math.abs(ax) < dz ? 0 : (Math.sign(ax) * (Math.abs(ax) - dz)) / (1 - dz);
      if (v) state.steer = Math.sign(v) * Math.abs(v) ** 1.5;
      state.throttle = Math.max(state.throttle, pad.buttons[7].value); state.brake = Math.max(state.brake, pad.buttons[6].value);
      state.handbrake = Math.max(state.handbrake, pad.buttons[0].value); state.nitro = Math.max(state.nitro, pad.buttons[5].value);
      this.lookBack ||= pad.buttons[11]?.pressed;
      const now = pad.buttons.map((b) => b.pressed);
      now.forEach((d, i) => { if (d && !padPrev[i] && PAD[i]) ctx.events.emit('action:' + PAD[i]); });
      padPrev = now;
    },
  };
}
