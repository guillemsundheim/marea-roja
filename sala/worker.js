// La puerta: wss://<worker>/xarxa/<codigo> lleva a la sala de ese codigo. Todo lo demas, 404.
import { DurableObject } from 'cloudflare:workers';
import { Sala as Logica } from './sala.js';

const CASA = /^https:\/\/guillemsundheim\.github\.io$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
export default {
  async fetch(q, env) {
    const codi = new URL(q.url).pathname.match(/^\/xarxa\/([a-z0-9]{4,12})$/)?.[1];
    if (!codi) return new Response('MAREA ROJA', { status: 404 });
    if (q.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket', { status: 426 });
    if (!CASA.test(q.headers.get('Origin') ?? '')) return new Response('no', { status: 403 }); // otra web no puede usar las salas desde el navegador de nadie
    try { return await env.SALA.get(env.SALA.idFromName(codi)).fetch(q); } catch { return new Response('mas tarde', { status: 503 }); } // cupo del dia agotado
  },
};

export class Sala extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('k', 'k')); this.sala = new Logica(ctx); } // el latido no despierta a nadie
  fetch() {
    if (this.sala.llena) return new Response('llena', { status: 429 });
    const { 0: fuera, 1: dentro } = new WebSocketPair(); this.ctx.acceptWebSocket(dentro); return new Response(null, { status: 101, webSocket: fuera });
  }
  webSocketMessage(ws, m) { this.sala.missatge(ws, m); }
  webSocketClose(ws, codi) { this.sala.tancat(ws, codi); }
  webSocketError(ws) { this.sala.tancat(ws, 1006); }
}
