// La puerta de las salas: crear una, entrar con un enlace (?sala=codigo) y salir. El resto del modulo solo se descarga al entrar.
import { need } from '../core/need.js';
import { MAPA } from '../core/mapa.js';
import { SERVIDOR } from './servidor.js';

const LLETRES = 'abcdefghjkmnpqrstuvwxyz23456789', AMO = 'marea:amo', VALE = /^[a-z0-9]{4,12}$/; // sin letras que se confundan al dictarlas
const nota = (v) => { try { if (v) localStorage.setItem(AMO, v); else if (v === '') localStorage.removeItem(AMO); return localStorage.getItem(AMO); } catch { return null; } };
const adreca = (codi) => { const u = new URL(location.href); if (codi) u.searchParams.set('sala', codi); else u.searchParams.delete('sala'); history.replaceState(history.state, '', u); };

/** mods: los modulos vivos del bucle principal; la sala se cuela justo detras de game. */
export function createPorta(ctx, mods) {
  let torn = 0;
  const porta = {
    disponible: !!SERVIDOR, codi: null, fallo: false,
    crea() { const r = crypto.getRandomValues(new Uint32Array(8)), codi = [...r].map((x) => LLETRES[x % LLETRES.length]).join(''); nota(codi); return porta.entra(codi); },
    async entra(codi) {
      codi = String(codi).toLowerCase(); if (!SERVIDOR || !VALE.test(codi)) { adreca(null); return false; } porta.surt(false); const jo = ++torn; porta.codi = codi; porta.fallo = false; adreca(codi); ctx.events.emit('sala');
      try {
        const { createNet } = await need(() => import('./index.js')); if (jo !== torn) return false;
        const net = ctx.net = createNet(ctx, { sala: codi, amo: nota() === codi }); mods.splice(mods.indexOf(ctx.game) + 1, 0, net); ctx.events.emit('sala'); return true;
      } catch (e) { console.error('[sala] no carga', e); if (jo === torn) { porta.surt(false); porta.codi = codi; porta.fallo = true; ctx.events.emit('sala'); } return false; }
    },
    surt(avisa = true) {
      torn++; const net = ctx.net; porta.codi = null; if (net) { mods.splice(mods.indexOf(net), 1); ctx.net = null; net.fin(); } if (avisa) { nota(''); adreca(null); ctx.events.emit('sala'); }
    },
    /** Si la sala la ha creado este aparato. */
    get meva() { return !!porta.codi && nota() === porta.codi; },
    /** Para los amigos. Lleva el mapa, y asi no tiene que cargar el juego dos veces. */
    get enlace() { const u = new URL(location.pathname, location.origin); u.searchParams.set('sala', porta.codi); u.searchParams.set('mapa', MAPA); return u.href; },
  };
  return porta;
}
