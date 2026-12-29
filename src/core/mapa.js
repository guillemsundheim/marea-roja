// Que mapa se juega. Se decide una sola vez, al cargar la pagina: el trazado, el terreno horneado y el decorado se
// construyen con el, asi que cambiar de mapa es guardar la eleccion y recargar (game.elegirMapa).
// Manda ?mapa=<id>; si no, lo guardado con la partida. En node: MAPA=<id> node ... o --mapa=<id>.
export const MAPAS = ['sitges', 'montserrat', 'nuria', 'tarragona'];
/** Kilometros por vuelta, para la postal: el trazado del mapa que no se juega no esta cargado. Lo comprueba tools/i18n_check.mjs. */
export const KM = { sitges: 2.84, montserrat: 3.5, nuria: 3.3, tarragona: 3.5 };
const valid = (m) => (MAPAS.includes(m) ? m : null), SAVE = 'marea-roja', TRIES = 'marea:intentos', GO = 'marea:ir';
/** Mapa guardado que no hay manera de arrancar en este aparato: se ha vuelto al primero (lo cuenta el menu). */
export let RESCATE = null;
let tries = 0, bad = false; // arranques seguidos sin llegar al menu, contando este
const note = (n) => { try { if (n) localStorage.setItem(TRIES, n); else localStorage.removeItem(TRIES); } catch { /* sin almacenamiento */ } };

/** El mapa que pide la direccion o el que se guardo la ultima vez. */
function asked() {
  if (!globalThis.location) { const p = globalThis.process; return valid(p?.env?.MAPA) ?? valid(p?.argv?.find((a) => a.startsWith('--mapa='))?.slice(7)); }
  const url = valid(new URLSearchParams(location.search).get('mapa')); if (url) return url;
  try {
    const save = JSON.parse(localStorage.getItem(SAVE)), m = valid(save?.garage?.map); if (!m || m === MAPAS[0]) return m;
    // el que lo eligio no puede quedarse encerrado en un mapa que se cae al cargar: al tercer intento se vuelve al primero
    tries = 1 + (+localStorage.getItem(TRIES) || 0); if (tries < 3) { note(tries); return m; }
    note(tries = 0); delete save.garage.map; localStorage.setItem(SAVE, JSON.stringify(save)); RESCATE = m;
  } catch { /* sin almacenamiento */ }
  return null;
}
export const MAPA = asked() ?? MAPAS[0];
// cerrar la pagina o recargarla a medias no es un fallo del mapa; si se cae el navegador, esto no llega a ejecutarse
if (tries) addEventListener('pagehide', () => { if (tries && !bad) note(tries - 1); });
/** Lo llama main.js: true al llegar al menu, false si ha fallado algo sin lo que no se puede jugar. */
export function arrancado(ok) { bad ||= !ok; if (tries && !bad) note(tries = 0); }

/** Con la eleccion ya guardada en garage.map: recarga la pagina, directa al garaje. */
export function recargar(id) {
  let save = null; try { sessionStorage.setItem(GO, '1'); save = JSON.parse(localStorage.getItem(SAVE)); } catch { /* sin almacenamiento */ }
  const u = new URL(location.href), q = u.searchParams; q.delete('mapa'); q.delete('autostart'); if (save?.settings?.lang) q.delete('lang');
  if (save?.garage?.map !== id) { q.set('mapa', id); q.set('screen', 'garage'); } // no se ha podido guardar: va en la direccion
  if (u.href === location.href) location.reload(); else location.replace(u.href); // sin entrada nueva en el historial: "atras" no vuelve al mapa anterior
}
/** true una sola vez, tras recargar(). */
export function vieneDeElegir() { try { const r = sessionStorage.getItem(GO); sessionStorage.removeItem(GO); return !!r; } catch { return false; } }
