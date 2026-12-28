// Conexion con la sala: vuelve sola si se corta y mantiene la hora del servidor (la misma para todos los jugadores).
import { CIERRE } from '../../sala/versio.js';

const ESPERES = [0.5, 1, 2, 4, 8, 12, 15, 15, 15, 15], PRIMERS = 4; // s entre intentos; despues, se da por perdida. Si la sala no ha contestado nunca, antes
const LATIDO = 25000, SILENCI = 8000; // ms: entre latidos en reposo; sin respuesta, esta cortado aunque el navegador no lo sepa

export function createFil(url, saluda, on) {
  let ws = null, mort = false, fallos = 0, torna = 0, desfas = null, segur = null, ping = 0, ultim = 0, demanat = 0, rellotge = 0, inici = 0, actiu = false, dins = false; const mostres = [];
  const fil = {
    get obert() { return ws?.readyState === 1; }, get ping() { return ping; }, get enHora() { return desfas !== null; }, bytes: 0, enviats: 0,
    /** Hora de la sala (ms) para un instante de performance.now(). */
    hora: (ms = performance.now()) => ms + (desfas ?? 0),
    di(m) { if (ws?.readyState !== 1) return false; const s = m instanceof ArrayBuffer ? m : JSON.stringify(m); fil.bytes += s.byteLength ?? s.length; fil.enviats++; ws.send(s); return true; },
    /** Va corrigiendo la hora poco a poco, sin saltos que se noten en los coches de los demas. */
    batega(dt) { if (segur === null) return; const d = segur - desfas; desfas = Math.abs(d) > 60 ? segur : desfas + Math.sign(d) * Math.min(Math.abs(d), dt * 12); },
    /** Corriendo se pregunta la hora a menudo; en los menus basta un latido, que no despierta a la sala. */
    set corrent(v) { if (v === actiu) return; actiu = v; if (v) rafega(4); },
    talla() { ws?.close(); }, // pruebas
    fin() { mort = true; clearInterval(rellotge); clearTimeout(torna); removeEventListener('online', ja); document.removeEventListener('visibilitychange', ja); ws?.close(1000); },
  };
  const demana = () => { demanat ||= performance.now(); fil.di({ t: 'p', c: performance.now() }); }, rafega = (n) => { const w = ws; for (let i = 0; i < n; i++) setTimeout(() => w === ws && demana(), i * 70); };
  function acabat(motiu) { fil.fin(); on.mort?.(motiu); }
  function obre() {
    clearTimeout(torna); torna = 0; if (mort) return; const w = ws = new WebSocket(url); w.binaryType = 'arraybuffer'; demanat = 0; inici = performance.now();
    w.onopen = () => { mostres.length = 0; ultim = performance.now(); fil.di({ t: 'entra', ...saluda() }); rafega(6); };
    w.onmessage = ({ data }) => {
      if (w !== ws) return; demanat = 0; if (data === 'k') return; fil.bytes += data.byteLength ?? data.length; if (data instanceof ArrayBuffer) { on.foto(data); return; }
      const m = JSON.parse(data); if (m.t !== 'p') { fallos = 0; dins = true; on.missatge(m); return; }
      // de varias idas y vueltas vale la mas rapida: es la que menos se ha entretenido por el camino
      const ara = performance.now(), rtt = ara - m.c, d = m.s - (m.c + ara) / 2;
      if (mostres.some((x) => Math.abs(x.d - d) > (x.rtt + rtt) / 2 + 50)) mostres.length = 0; // no casan: el reloj de este aparato se ha parado mientras dormia
      mostres.push({ rtt, d }); if (mostres.length > 16) mostres.shift();
      const b = mostres.reduce((x, y) => (y.rtt < x.rtt ? y : x)); segur = b.d; desfas ??= segur; ping = ping ? ping + (rtt - ping) * 0.25 : rtt;
    };
    w.onclose = ({ code }) => {
      if (w !== ws || mort) return; const motiu = Object.keys(CIERRE).find((k) => CIERRE[k] === code); if (motiu) return acabat(motiu);
      if (fallos >= (dins ? ESPERES.length : PRIMERS)) return acabat('fallo'); on.tallat?.(); torna = setTimeout(obre, ESPERES[fallos++] * 1000);
    };
  }
  /** Vuelve la cobertura o se vuelve a la pagina: no hace falta esperar al siguiente intento. */
  function ja() { if (document.hidden || mort) return; if (torna) obre(); else if (ws?.readyState === 0 && performance.now() - inici > 2000) { const w = ws; ws = null; w.close(); obre(); } else if (fil.obert) { ultim = 0; pols(); } }
  function pols() {
    const t = performance.now(); if (ws?.readyState === 0 && t - inici > SILENCI) { const w = ws; w.onclose({}); if (ws === w) ws = null; w.close(); return; } // sin red, el navegador puede tardar minutos en darse por vencido
    if (!fil.obert) return;
    if (demanat && t - demanat > SILENCI) { const w = ws; ws = null; w.close(); on.tallat?.(); obre(); return; } // cambio de wifi a datos: el enchufe viejo no contesta ni se cierra
    const viu = actiu && !document.hidden; // con la pagina escondida la carrera no avanza: basta el latido
    if (t - ultim > (viu ? 4000 : LATIDO)) { ultim = t; if (viu) demana(); else { demanat ||= t; ws.send('k'); } }
  }
  addEventListener('online', ja); document.addEventListener('visibilitychange', ja); rellotge = setInterval(pols, 1000); obre();
  return fil;
}
