// Una sala: dos jugadores y sus mensajes. Vive en un Durable Object de Cloudflare (sala/worker.js) y, para probar en casa, en
// tools/sala.mjs, que imita lo poco que usa de el. No simula nada: cada jugador manda en su coche. Lo que hace es dar la hora,
// la salida y el orden de llegada, y pasar las fotos de un coche al otro. No guarda nada: ni nombres, ni direcciones, ni marcas.
// Mientras nadie corre, Cloudflare la duerme y olvida la memoria (los enchufes siguen abiertos): lo que hay que recordar va en
// la ficha de cada enchufe. Por eso en reposo no puede quedar ningun setTimeout pendiente.
import { VERSIO, CIERRE } from './versio.js';

const MAX = 2, ENCHUFES = 6, TOPE = 1024; // jugadores; conexiones a la vez, contando las que aun no se han presentado; bytes por mensaje
const ESPERA = 30000, CARGA = 45000, SALIDA = 4600, META = 400, CURSA = 25 * 60000; // ms: gracia al que se corta corriendo, al que carga, hasta el cero, antes de cantar la llegada, y lo que puede durar una carrera
const RITMO = 40, COLCHON = 300; // mensajes por segundo sostenidos y de golpe: al volver la cobertura llegan juntas las fotos de unos 12 s
const corto = (s, n = 24) => String(s ?? '').replace(/[^\w-]/g, '').slice(0, n), num = (v, a, b, d) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d), hora = () => Date.now(), abierto = (ws) => ws.readyState === 1;

export class Sala {
  constructor(ctx) {
    this.ctx = ctx; this.gent = []; this.mapa = null; this.cursa = null; this.n = hora() % 1e6; // que una carrera nueva no se confunda con otra de antes de dormirse
    for (const ws of ctx.getWebSockets()) { const f = abierto(ws) && ws.deserializeAttachment(); if (f) { this.gent.push({ ...f.j, ws, vist: f.vist }); this.mapa = f.mapa; this.n = f.n; } }
    this.gent.sort((a, b) => a.lloc - b.lloc);
  }
  get llena() { return this.ctx.getWebSockets().filter(abierto).length >= ENCHUFES; }

  // ---------------------------------------------------------------- enchufes
  missatge(ws, m) {
    const j = this.gent.find((g) => g.ws === ws), bin = typeof m !== 'string'; if ((bin ? m.byteLength : m.length) > TOPE) return this.tanca(ws, 1009);
    if (j ? !this.cabe(j) : bin || !m.startsWith('{"t":"entra"')) return this.tanca(ws, 1008); // sin presentarse no se habla
    if (bin) return this.foto(j, m);
    try { m = JSON.parse(m); } catch { return this.tanca(ws, 1007); } if (!m || typeof m !== 'object') return;
    if (m.t === 'p') return this.di(ws, { t: 'p', c: num(m.c, 0, 1e15, 0), s: hora() });
    if (!j) return this.entra(ws, m);
    switch (m.t) {
      case 'llest': return this.llest(j, m); case 'carregat': return this.carregat(j, m); case 'meta': return this.meta(j, m);
      case 'fora': j.llest = null; this.plega(j); return this.estat();
      case 'mapa': return this.canviaMapa(j, m); case 'ona': if (this.cursa?.corren.has(j.lloc)) this.todos({ t: 'ona', lloc: j.lloc }, j);
    }
  }
  tancat(ws, codi) {
    this.tanca(ws, 1000); const j = this.gent.find((g) => g.ws === ws);
    if (j) this.cau(j, codi === 1000 || codi === 1001); else if (ws.deserializeAttachment()) this.estat(); // se fue mientras la sala dormia: que se entere el otro
  }
  tanca(ws, codi) { try { ws.close(codi); } catch { /* ya estaba cerrado */ } }
  di(ws, m) { try { ws.send(m instanceof Uint8Array ? m : JSON.stringify(m)); } catch { /* se esta cerrando: ya avisara */ } }
  todos(m, menos) { for (const g of this.gent) if (g !== menos && g.ws) this.di(g.ws, m); }
  /** Cubo de fichas: una pagina estropeada no puede ahogar a la otra ni gastar el cupo del dia. */
  cabe(j) { const t = hora(); j.fichas = Math.min(COLCHON, (j.fichas ?? COLCHON) + ((t - j.vist) / 1000) * RITMO); j.vist = t; return --j.fichas >= 0; }

  // ---------------------------------------------------------------- quien hay
  /** Quien elige mapa, vueltas y dificultad: el que creo la sala o, si no esta, el que haya. */
  get amo() { return this.gent.find((g) => g.amo) ?? this.gent[0]; }
  estatDe(g) { const c = this.cursa; return { t: 'sala', jo: g.lloc, amo: this.amo.lloc, mapa: this.mapa, cursa: c?.corren.has(g.lloc) ? c.n : 0, corren: c ? [...c.corren] : [], gent: this.gent.map((o) => ({ lloc: o.lloc, llest: !!o.llest, viu: !!o.ws })) }; }
  estat() {
    for (const g of this.gent) if (g.ws) {
      const { lloc, id, amo, llest } = g; try { g.ws.serializeAttachment({ j: { lloc, id, amo, llest }, mapa: this.mapa, n: this.n, vist: g.vist }); } catch { /* se esta cerrando */ }
      this.di(g.ws, this.estatDe(g));
    }
  }
  entra(ws, m) {
    if (m.v !== VERSIO) return this.tanca(ws, CIERRE.version); const id = corto(m.id, 40); if (!id) return this.tanca(ws, 1008);
    this.neteja(); let j = this.gent.find((g) => g.id === id); const c = this.cursa;
    if (j) { clearTimeout(j.adeu); if (j.ws && j.ws !== ws) { const vell = j.ws; j.ws = null; this.tanca(vell, CIERRE.relevo); } } else {
      if (this.gent.length >= MAX) return this.tanca(ws, CIERRE.llena);
      let lloc = 0; while (this.gent.some((g) => g.lloc === lloc)) lloc++;
      if (!this.gent.length || (m.amo && !c)) this.mapa = corto(m.mapa);
      this.gent.push(j = { id, lloc }); this.gent.sort((a, b) => a.lloc - b.lloc);
    }
    j.ws = ws; j.amo = !!m.amo; j.vist = hora(); j.fichas = COLCHON; j.llest = null; if (j.amo && !c) this.mapa = corto(m.mapa);
    if (c && !c.t0 && m.punt && c.corren.has(j.lloc)) this.di(ws, c.graella); // estaba a punto y el aviso se perdio en el enchufe viejo
    else if (c && m.sigo !== c.n) this.plega(j); // quien ha recargado la pagina ya no corre
    // quien ha llegado mientras estaba cortado; antes que el estado, que si la carrera ya se ha acabado diria que se ha perdido
    const f = [c, this.final].find((x) => x && x.n === m.sigo), dits = f?.ordre.slice(0, f.dits) ?? []; for (const a of dits) this.di(ws, { t: 'arribada', cursa: f.n, lloc: a.lloc, ordre: dits });
    this.estat(); if (c && c === this.cursa && c.t0 && c.corren.has(j.lloc)) this.di(ws, { t: 'ja', cursa: c.n, t0: c.t0 });
  }
  /** Se ha cortado. Si estaba corriendo, el sitio se le guarda un rato: un tunel, una llamada. */
  cau(j, volent) {
    j.ws = null; j.llest = null; clearTimeout(j.adeu);
    if (volent || !this.cursa?.corren.has(j.lloc)) this.adeu(j); else { j.adeu = setTimeout(() => this.adeu(j), ESPERA); this.estat(); }
  }
  adeu(j) { const i = this.gent.indexOf(j); if (i < 0) return; clearTimeout(j.adeu); this.gent.splice(i, 1); this.plega(j); this.estat(); }
  /** Enchufes que se han quedado colgados sin despedirse (un telefono sin cobertura): el latido o las fotos los delatan. */
  neteja() {
    for (const g of [...this.gent]) if (g.ws && hora() - Math.max(this.ctx.getWebSocketAutoResponseTimestamp(g.ws)?.getTime() ?? 0, g.vist) > ESPERA * 3) { const w = g.ws; this.adeu(g); this.tanca(w, 1001); }
  }
  /** Si el otro aun no ha llegado, no: el cambio le recargaria la pagina a media carrera. */
  canviaMapa(j, m) { const id = corto(m.id), c = this.cursa; if (j !== this.amo || !id || (c && [...c.corren].some((l) => l !== j.lloc && !this.dit(c, l)))) return; this.mapa = id; if (this.cursa) this.acaba(); this.estat(); }

  // ---------------------------------------------------------------- la carrera
  llest(j, m) {
    if (this.cursa && !this.cursa.t0 && this.cursa.corren.has(j.lloc)) return; // lo mando antes de saber que ya esta en la parrilla (dos toques seguidos)
    j.llest = m.cotxe ? { cotxe: corto(m.cotxe), pintura: (Array.isArray(m.pintura) ? m.pintura : []).slice(0, 2).map((c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#c4161c')), voltes: num(m.voltes, 1, 9, 3) | 0, dif: corto(m.dif, 12), mobil: m.mobil ? 1 : 0 } : null;
    if (j.llest) this.plega(j); this.neteja();
    if (this.gent.length < 2 || !this.gent.every((g) => g.llest && g.ws)) return this.estat();
    this.acaba(); const { voltes, dif } = this.amo.llest, c = this.cursa = { n: this.n = (this.n + 1) % 1e6 || 1, corren: new Set(this.gent.map((g) => g.lloc)), carregat: new Set(), t0: 0, ordre: [], dits: 0 }; c.rellotge = setTimeout(() => this.ja(c), CARGA);
    const gent = this.gent.map((g) => ({ lloc: g.lloc, cotxe: g.llest.cotxe, pintura: g.llest.pintura, mobil: g.llest.mobil })); for (const g of this.gent) g.llest = null;
    this.todos(c.graella = { t: 'graella', cursa: c.n, voltes, dif, gent }); this.estat();
  }
  /** Deja de correr; con el ultimo se acaba la carrera. */
  plega(j) {
    const c = this.cursa; if (!c?.corren.delete(j.lloc)) return; this.todos({ t: 'surt', cursa: c.n, lloc: j.lloc }, j);
    if (!this.acabada(c)) this.salen();
  }
  acaba() { clearTimeout(this.cursa?.rellotge); this.final = this.cursa ?? this.final; this.cursa = null; }
  /** Ya se ha cantado su llegada. */
  dit(c, l) { return c.ordre.slice(0, c.dits).some((a) => a.lloc === l); }
  /** Ya no queda nadie por llegar. */
  acabada(c) { if (c !== this.cursa || [...c.corren].some((l) => !this.dit(c, l))) return false; this.acaba(); return true; }
  carregat(j, m) { const c = this.cursa; if (c && m.cursa === c.n) { c.carregat.add(j.lloc); this.salen(); } }
  salen() { const c = this.cursa; if (!c.t0 && [...c.corren].every((l) => c.carregat.has(l))) this.ja(c); }
  /** La salida. El temporizador que queda en marcha impide que Cloudflare duerma la sala a media carrera, y acaba con las que alguien ha dejado abandonadas. */
  ja(c) { if (c !== this.cursa || c.t0) return; clearTimeout(c.rellotge); c.rellotge = setTimeout(() => { if (c === this.cursa) { this.acaba(); this.estat(); } }, CURSA); c.t0 = hora() + SALIDA; this.todos({ t: 'ja', cursa: c.n, t0: c.t0 }); }
  meta(j, m) {
    const c = this.cursa; if (!c?.t0 || m.cursa !== c.n || !c.corren.has(j.lloc) || c.ordre.some((a) => a.lloc === j.lloc)) return;
    c.ordre.push({ lloc: j.lloc, temps: num(m.temps, 0, 1e5, 1e5) });
    // un respiro antes de cantar el orden: el aviso de quien ha cruzado antes puede venir de camino. Lo ya cantado no se toca: si no, quien llega tarde con mejor tiempo haria ganar a los dos
    setTimeout(() => { c.ordre.push(...c.ordre.splice(c.dits).sort((a, b) => a.temps - b.temps)); c.dits = c.ordre.length; this.todos({ t: 'arribada', cursa: c.n, lloc: j.lloc, ordre: c.ordre }); if (this.acabada(c)) this.estat(); }, META);
  }
  foto(j, m) {
    const c = this.cursa; if (!c) { if (!j.avisat) { j.avisat = true; this.di(j.ws, this.estatDe(j)); } return; } // cree que corre, pero la carrera se perdio al reiniciarse la sala
    j.avisat = false; if (!c.corren.has(j.lloc) || m.byteLength < 4) return; const u = new Uint8Array(m); u[1] = j.lloc; // nadie habla por otro
    for (const g of this.gent) if (g !== j && g.ws && c.corren.has(g.lloc)) this.di(g.ws, u);
  }
}
