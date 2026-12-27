// Donde estan las salas (sala/, en Cloudflare). Con NUBE vacio la web se publica sin multijugador y el menu no lo enseña.
const NUBE = 'wss://marea-roja-sala.marea-roja.workers.dev';
const casa = globalThis.document?.querySelector('meta[name="marea-sala"]'); // tools/sala.mjs pone esta marca en la pagina que sirve
export const LOCAL = !!casa, SERVIDOR = casa ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}` : NUBE;
