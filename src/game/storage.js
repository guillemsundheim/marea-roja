// Ajustes, marcas y desbloqueos en localStorage. Si no hay almacenamiento, la partida sigue igual.
const KEY = 'marea-roja';
const DEFAULTS = {
  settings: { lang: null, quality: null, master: 0.8, music: 0.6, sfx: 0.9, steer: 1, hud: 1 },
  garage: { car: 'tiburon', paint: {}, difficulty: 'normal', laps: 3 },
  records: {}, unlocked: [], totals: { kills: 0, wrecks: 0, races: 0, wins: 0 },
};
export function loadSave() {
  let raw = {}; try { raw = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* sin almacenamiento o dato roto */ }
  const out = structuredClone(DEFAULTS);
  for (const k in out) out[k] = Array.isArray(out[k]) ? (Array.isArray(raw[k]) ? raw[k] : out[k]) : { ...out[k], ...raw[k] };
  return out;
}
export function writeSave(save) { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* da igual */ } }
