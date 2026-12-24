// Navegación común a teclado, ratón y mando. Cada fila sabe elegir y moverse a izquierda / derecha.
import { svgIcon } from './icons.js';
import { t } from '../core/i18n.js';

export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

export class Nav {
  rows = []; i = 0; back = null;
  constructor(events) { this.events = events; }
  clear() { this.rows = []; this.i = 0; this.back = null; }
  add(row) {
    this.rows.push(row); const k = this.rows.length - 1;
    row.el.addEventListener('pointermove', () => { if (this.i !== k) { this.focus(k); } });
    if (row.pick) row.el.addEventListener('click', () => { this.focus(k); this.events.emit('ui:pick'); row.pick(); });
    return row.el;
  }
  focus(k, quiet) { const n = this.rows.length; if (!n) return; this.i = ((k % n) + n) % n; this.rows.forEach((r, j) => { r.el.classList.toggle('on', j === this.i); if (j !== this.i) r.off?.(); }); if (!quiet) this.events.emit('ui:move'); }
  dir(d) {
    if (d === 'up' || d === 'down') return this.focus(this.i + (d === 'up' ? -1 : 1));
    const r = this.rows[this.i], s = d === 'left' ? -1 : 1; if (r?.side) { r.side(s); this.events.emit('ui:move'); }
  }
  pick() { const r = this.rows[this.i]; if (r?.pick) { this.events.emit('ui:pick'); r.pick(); } else if (r?.side) this.dir('right'); }

  // ---- piezas
  button(label, pick, cls = '') { return this.add({ el: el(`<div class="op m ${cls}">${svgIcon('aleta', 'aleta')}<span>${label}</span></div>`), pick }); }
  /** Enlace a otra web, en otra pestaña. Con el mando el navegador no deja abrirla (no cuenta como gesto): se enseña la dirección unos segundos. */
  link(label, href, cls = '') {
    const a = el(`<a class="op m ${cls}" href="${href}" target="_blank" rel="noopener noreferrer" tabindex="-1" draggable="false">${svgIcon('aleta', 'aleta')}<span>${label}</span></a>`), text = a.querySelector('span'), row = { el: a }, k = this.rows.length;
    a.addEventListener('mousedown', (e) => e.preventDefault()); // sin foco: si no, el siguiente Intro del menú volvería a abrirlo
    a.addEventListener('click', (e) => { if (e.isTrusted) { this.focus(k); this.events.emit('ui:pick'); } });
    this.add(row); // antes de poner pick: el clic del ratón ya lo atiende el propio enlace
    row.pick = () => { if (navigator.userActivation?.isActive !== false) { a.click(); return; } text.textContent = href.replace('https://', ''); setTimeout(() => { text.textContent = label; }, 6000); };
    return a;
  }
  /** Botón de los que no tienen vuelta atrás: pide una segunda pulsación y se desarma al cambiar de fila o a los 4 s. */
  sure(label, pick, cls = '') {
    let armed = 0; const row = { el: el(`<div class="op m ${cls}">${svgIcon('aleta', 'aleta')}<span>${label}</span></div>`) }, text = row.el.querySelector('span');
    row.off = () => { if (!armed) return; clearTimeout(armed); armed = 0; text.textContent = label; row.el.classList.remove('seguro'); };
    row.pick = () => { if (armed) { row.off(); pick(); return; } armed = setTimeout(row.off, 4000); text.textContent = t('menu.seguro'); row.el.classList.add('seguro'); };
    return this.add(row);
  }
  /** Fila con opciones a la vista. options: [{id, html, cls, style}]. */
  choice(label, options, get, set, note) {
    const row = el(`<div class="fila m"><b>${label}</b><div class="elige">${options.map((o) => `<button type="button" tabindex="-1" class="${o.cls ?? ''}" style="${o.style ?? ''}" aria-label="${o.name ?? o.html}">${o.html ?? ''}</button>`).join('')}</div>${note ? '<div class="nota"></div>' : ''}</div>`), bs = [...row.querySelectorAll('button')];
    const show = () => { const g = get(); bs.forEach((b, i) => b.classList.toggle('si', options[i].id === g)); if (note) row.querySelector('.nota').textContent = note(g); };
    const go = (i) => { set(options[(i + options.length) % options.length].id); show(); };
    bs.forEach((b, i) => b.addEventListener('click', () => { go(i); this.events.emit('ui:pick'); }));
    show(); return this.add({ el: row, side: (s) => go(options.findIndex((o) => o.id === get()) + s), show });
  }
  slider(label, min, max, step, get, set) {
    const row = el(`<div class="fila m"><b>${label}</b><div class="barra"><i></i></div></div>`), bar = row.querySelector('.barra'), i = bar.firstChild;
    const show = () => { i.style.transform = `scaleX(${(0.03 + 0.97 * (get() - min)) / (max - min)})`; };
    const put = (v) => { set(Math.round(Math.min(max, Math.max(min, v)) / step) * step); show(); };
    const at = (e) => { const r = bar.getBoundingClientRect(); put(min + ((e.clientX - r.left) / r.width) * (max - min)); };
    bar.addEventListener('pointerdown', (e) => { at(e); bar.setPointerCapture(e.pointerId); }); bar.addEventListener('pointermove', (e) => { if (e.buttons) at(e); });
    show(); return this.add({ el: row, side: (s) => put(get() + s * step) });
  }
}
