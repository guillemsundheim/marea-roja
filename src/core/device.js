// En que aparato corre. MOVIL = telefono o tableta: el puntero principal es el dedo. Un portatil con pantalla tactil no lo es.
// Decide al cargar que ficheros y que calidades se usan; los mandos en pantalla (ui/touch.js) tambien aparecen si se toca otra pantalla.
// ?movil=1 y ?movil=0 mandan, para probar.
const asked = globalThis.location ? new URLSearchParams(location.search).get('movil') : null;
const finger = !!globalThis.matchMedia?.('(pointer: coarse)').matches && (globalThis.navigator?.maxTouchPoints ?? 0) > 0;
export const MOVIL = asked === '1' || (asked !== '0' && finger);
