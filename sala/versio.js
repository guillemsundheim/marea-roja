/** Version del protocolo de la sala. Sube con cualquier cambio de mensajes o de la foto del coche: quien tenga la pagina vieja recibe el aviso de recargar. */
export const VERSIO = 2;
/** Codigos con los que la sala cierra para siempre: el cliente no vuelve a llamar. */
export const CIERRE = { relevo: 4001, llena: 4002, version: 4003 };
