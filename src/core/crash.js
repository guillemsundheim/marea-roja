// Aviso a pantalla completa para los fallos de los que no se puede volver (fisica rota, GPU perdida).
import { t } from './i18n.js';
const CSS = `#fallo{position:fixed;inset:0;z-index:200;display:grid;place-content:center;justify-items:start;gap:18px;padding:6vw;background:rgba(10,38,46,.95);color:#f3e3c3;font:clamp(16px,1.5vw,24px)/1.45 system-ui,sans-serif}
#fallo h1{margin:0;font:400 clamp(40px,6vw,96px)/.95 Marea,Impact,sans-serif;text-transform:uppercase;color:#f3e3c3;background:#c4161c;padding:.22em .4em .16em;clip-path:polygon(0 7%,98% 0,100% 94%,2% 100%)}
#fallo p{margin:0;max-width:36em}
#fallo button{all:unset;cursor:pointer;font:400 clamp(24px,2.6vw,42px)/1 Marea,Impact,sans-serif;text-transform:uppercase;padding:.5em .9em .42em;background:#f6b42c;color:#0b2f36;clip-path:polygon(0 6%,97% 0,100% 95%,3% 100%)}
#fallo button:hover{background:#f3e3c3}`;

/** Muestra el aviso (una sola vez) con un boton para recargar. Enter o el boton A del mando tambien recargan. */
export function showCrash(ctx, title, text) {
  if (document.getElementById('fallo')) return;
  const box = document.createElement('div'); box.id = 'fallo'; box.setAttribute('role', 'alertdialog');
  const style = document.createElement('style'), h = document.createElement('h1'), p = document.createElement('p'), b = document.createElement('button');
  style.textContent = CSS; h.textContent = title; p.textContent = text; b.type = 'button'; b.textContent = t('fallo.recargar');
  const reload = () => (globalThis.__version ? globalThis.__version.retry() : location.reload());
  b.addEventListener('click', reload); box.append(style, h, p, b); document.body.append(box); b.focus();
  setTimeout(() => ctx.events.on('action:confirm', reload), 1000); // A es tambien el freno de mano: que no recargue sin querer
}
