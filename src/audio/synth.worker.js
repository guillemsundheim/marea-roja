// Sintetiza fuera del hilo principal. Mensajes: { id, sfx, variant } | { id, impulse } | { id, section }.
import { renderSfx, impulse } from './sfx.js';
import { renderSection } from './song.js';
onmessage = ({ data: d }) => {
  try {
    if (d.section) { const o = renderSection(d.section, d.sr); postMessage({ id: d.id, ...o }, Object.values(o.stems).flat().map((x) => x.buffer)); }
    else { const chs = d.impulse ? impulse(d.impulse, d.sr) : renderSfx(d.sfx, d.variant, d.sr); postMessage({ id: d.id, chs }, chs.map((x) => x.buffer)); }
  } catch (e) { postMessage({ id: d.id, error: String(e.stack ?? e) }); }
};
