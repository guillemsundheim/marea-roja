// Las salas en casa: sirve dist/ y hace de Cloudflare con el mismo codigo (sala/sala.js), todo por un puerto.
// node tools/sala.mjs [--puerto=8340] [--anada=ms --vaiva=ms --tall=0..1] [--son=ms] [--diario=fichero]   Enlace: http://<ip>:<puerto>
// anada: retraso de cada tramo (subida y bajada); vaiva: lo que baila; tall: probabilidad de un corte de 300 ms por mensaje.
// son: tras ese rato sin nada que hacer la sala se duerme y olvida la memoria, como un Durable Object (alli son 10 s).
import http from 'node:http';
import { createHash } from 'node:crypto';
import { appendFileSync, createReadStream, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Sala } from '../sala/sala.js';

const arg = (k, d) => { const a = process.argv.find((s) => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const PUERTO = +arg('puerto', 8340), RAIZ = arg('dist', fileURLToPath(new URL('../dist/', import.meta.url))), DIARIO = arg('diario', ''), SON = +arg('son', 10000);
const RED = { anada: +arg('anada', 0), vaiva: +arg('vaiva', 0), tall: +arg('tall', 0) }, TOPE = 4096;
const hora = () => performance.now();
const log = (...a) => { const s = `${new Date().toISOString().slice(11, 23)} ${a.join(' ')}`; console.log(s); if (DIARIO) appendFileSync(DIARIO, s + '\n'); };

// ---------------------------------------------------------------- ficheros
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const servidor = http.createServer((q, r) => {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400).end(); return; }
  const base = normalize(RAIZ), f = normalize(join(base, p.endsWith('/') ? p + 'index.html' : p)); let st;
  if (!['GET', 'HEAD'].includes(q.method) || !f.startsWith(base.endsWith(sep) ? base : base + sep)) { r.writeHead(403).end(); return; }
  try { st = statSync(f); if (!st.isFile()) throw 0; } catch { r.writeHead(404).end('no'); return; }
  if (f === join(base, 'index.html')) { // con la marca que le dice al juego que la sala esta aqui mismo (src/net/servidor.js)
    const h = readFileSync(f, 'utf8').replace(/<head>/i, '$&<meta name="marea-sala" content="1">'); r.writeHead(200, { 'Content-Type': TIPO['.html'], 'Cache-Control': 'no-store' }); r.end(q.method === 'HEAD' ? '' : h); return;
  }
  const tag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`, h = { 'Content-Type': TIPO[extname(f)] ?? 'application/octet-stream', ETag: tag, 'Cache-Control': 'no-cache' };
  if (q.headers['if-none-match'] === tag) { r.writeHead(304, h).end(); return; }
  r.writeHead(200, { ...h, 'Content-Length': st.size }); if (q.method === 'HEAD') r.end(); else createReadStream(f).on('error', () => r.destroy()).pipe(r);
});

// ---------------------------------------------------------------- WebSocket (RFC 6455, lo justo), con la cara que le pone Cloudflare
class Hilo {
  constructor(s) {
    this.s = s; this.b = Buffer.alloc(0); this.readyState = 1; this.sale = 0; this.entra = 0; this.cola = { sale: [], entra: [] }; this.ficha = null; this.latido = null; s.setNoDelay(true); s.setTimeout(0);
    s.on('data', (d) => { this.b = this.b.length ? Buffer.concat([this.b, d]) : d; try { this.lee(); } catch (e) { console.error(e); this.close(1002); } });
    for (const e of ['close', 'error', 'end']) s.on(e, () => this.muere(1006));
  }
  lee() {
    while (this.readyState < 3 && this.b.length >= 2) {
      const b = this.b, op = b[0] & 15, ult = b[0] & 128; let n = b[1] & 127, o = 2;
      if (!(b[1] & 128)) return this.close(1002);
      if (n === 126) { if (b.length < 4) return; n = b.readUInt16BE(2); o = 4; } else if (n === 127) return this.close(1009);
      if (n > TOPE) return this.close(1009); if (b.length < o + 4 + n) return;
      const m = b.subarray(o, o + 4), d = Buffer.from(b.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) d[i] ^= m[i & 3];
      this.b = b.subarray(o + 4 + n);
      if (op === 8) { const c = n >= 2 ? d.readUInt16BE(0) : 1005; this.close(c === 1005 ? 1000 : c); return this.muere(c); } if (op === 9) { this.cruda(10, d); continue; } if (op === 10 || this.readyState > 1) continue;
      if (!ult || op === 0) return this.close(1003); // los mensajes del juego caben de sobra en un trozo
      this.tarde('entra', () => this.recibe?.(op === 2 ? d.buffer.slice(d.byteOffset, d.byteOffset + n) : d.toString('utf8')));
    }
  }
  /** Red de mentira para las pruebas: retrasa cada mensaje sin cambiar el orden, como hace TCP. */
  tarde(lado, fn) {
    const { anada, vaiva, tall } = RED; if (!anada && !vaiva && !tall) return fn();
    const t = hora(), a = Math.max(this[lado], t + anada + Math.random() * vaiva + (Math.random() < tall ? 300 : 0)); this[lado] = a; this.cola[lado].push(fn);
    setTimeout(() => { const f = this.cola[lado].shift(); if (this.readyState === 1) f(); }, a - t); // el primero de la cola, no el suyo: dos temporizadores casi iguales pueden saltar al reves
  }
  cruda(op, d) { const n = d.length, h = n < 126 ? Buffer.from([128 | op, n]) : Buffer.from([128 | op, 126, n >> 8, n & 255]); if (this.s.writable) this.s.write(Buffer.concat([h, d])); }
  send(x) { if (this.readyState !== 1) throw new Error('cerrado'); const bin = typeof x !== 'string', d = bin ? Buffer.from(x) : Buffer.from(x); this.tarde('sale', () => this.cruda(bin ? 2 : 1, d)); }
  close(codigo = 1000) { if (this.readyState !== 1) return; this.cruda(8, Buffer.from([codigo >> 8, codigo & 255])); this.readyState = 2; setTimeout(() => this.s.destroy(), 1500).unref(); }
  muere(codigo) { if (this.readyState === 3) return; this.readyState = 3; this.s.end(); setTimeout(() => this.s.destroy(), 200).unref(); this.alCerrar?.(codigo); }
  serializeAttachment(x) { this.ficha = structuredClone(x); }
  deserializeAttachment() { return this.ficha; }
}

// ---------------------------------------------------------------- lo que Cloudflare pone alrededor de una sala
const salas = new Map(), breve = (s) => String(s).replace(/[^\p{L}\p{N} _.:,#{}"-]/gu, '').slice(0, 400);
class Casa {
  constructor(codi) { this.codi = codi; this.hilos = new Set(); this.sala = null; this.ultimo = 0; this.cuenta = 0; this.siestas = 0; this.reloj = setInterval(() => this.mira(), 1000); }
  getWebSockets() { return [...this.hilos].filter((h) => h.readyState < 3); }
  getWebSocketAutoResponseTimestamp(h) { return h.latido; }
  /** La sala, despertandola si dormia. */
  get viva() { this.ultimo = hora(); return this.sala ??= new Sala(this); }
  mira() { // dormir solo se puede sin temporizadores pendientes: ni carrera, ni salida anunciada, ni nadie a quien se guarde el sitio
    const s = this.sala, tornen = s && !this.getWebSockets().length && [...s.fugits.values()].some((t) => t > Date.now()); // estan recargando con otro mapa
    if (s && !tornen && !s.cursa && !s.surt && s.gent.every((g) => g.ws) && hora() - this.ultimo > SON) { this.sala = null; this.siestas++; log(`[${this.codi}] se duerme`); }
    if (++this.seg >= 5 || !this.seg) { if (this.cuenta) log(`[${this.codi}] ${(this.cuenta / 5).toFixed(1)} mensajes/s`); this.seg = this.cuenta = 0; }
    if (!tornen && !this.getWebSockets().length && (!s || !s.gent.length)) { clearInterval(this.reloj); salas.delete(this.codi); }
  }
  entra(h) {
    if (this.viva.llena) return false; this.hilos.add(h);
    h.recibe = (m) => {
      if (m === 'k') { h.latido = new Date(); h.send('k'); return; } this.cuenta++;
      if (typeof m === 'string' && m.startsWith('{"t":"informe"')) { log(`[${this.codi}] ${h.ficha?.j.lloc}: ${breve(m.slice(18)).replace(/[{}"]/g, '')}`); return; }
      if (typeof m === 'string' && !m.startsWith('{"t":"p"')) log(`[${this.codi}] ${h.ficha?.j.lloc ?? '-'} ${breve(m)}`);
      this.viva.missatge(h, m);
    };
    h.alCerrar = (codigo) => { log(`[${this.codi}] ${h.ficha?.j.lloc ?? '-'} cierra ${codigo}`); this.viva.tancat(h, codigo); this.hilos.delete(h); }; return true;
  }
}
servidor.on('upgrade', (q, s) => {
  const codi = q.url.match(/^\/xarxa\/([a-z0-9]{4,12})$/)?.[1], k = q.headers['sec-websocket-key'];
  // solo la propia pagina: otra web abierta en el mismo navegador no puede colarse
  let suya = false; try { suya = new URL(q.headers.origin).host === q.headers.host; } catch { /* sin origen */ }
  if (!codi || !k || !suya) { s.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return; }
  let casa = salas.get(codi); if (!casa) salas.set(codi, casa = new Casa(codi)); const h = new Hilo(s); if (!casa.entra(h)) { s.end('HTTP/1.1 429 Too Many Requests\r\n\r\n'); return; }
  s.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(k + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
});
servidor.listen(PUERTO, () => log(`sala en el puerto ${PUERTO}`, RED.anada || RED.vaiva || RED.tall ? `con red de mentira: ${JSON.stringify(RED)}` : ''));
