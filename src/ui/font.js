// Monta en memoria una fuente TrueType con el alfabeto de glyphs.js y la registra como 'Marea'.
// Las minúsculas son un segundo recorte de las mayúsculas: el texto normal sale con variación natural.
import { CHARS, outline } from './glyphs.js';

const GAP = 40, EM = 1000, ASC = 930, DSC = -130;
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a; };
// pares con hueco óptico (aplicados a las cuatro combinaciones de caja)
const KERN = { AV: -70, VA: -70, AT: -60, TA: -60, LT: -70, LV: -70, LY: -70, AY: -70, YA: -70, PA: -50, FA: -45, TO: -12, RT: -20, LO: -10, RA: 6, 'T.': -40, 'F.': -50, 'P.': -60, 'V.': -50, TJ: -40, OJ: -8, KO: -14, RV: -24, 'L\'': -60 };

class W {
  a = [];
  u8(v) { this.a.push(v & 255); return this; }
  u16(...v) { for (const x of v) this.a.push((x >> 8) & 255, x & 255); return this; }
  u32(...v) { for (const x of v) this.a.push((x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255); return this; }
  pad() { while (this.a.length & 3) this.a.push(0); return this; }
  get n() { return this.a.length; }
}

export function buildFont() {
  const glyphs = [{ code: 0, w: 300, c: [] }, { code: 32, w: 170, c: [] }];
  for (const ch of CHARS) {
    glyphs.push({ code: ch.codePointAt(0), ...outline(ch, 0) });
    const lo = ch.toLocaleLowerCase('es');
    if (lo !== ch) glyphs.push({ code: lo.codePointAt(0), ...outline(ch, 1) });
  }
  glyphs.push({ code: 160, w: 170, c: [] });
  glyphs.sort((a, b) => a.code - b.code);
  const glyf = new W(), loca = new W(), hmtx = new W();
  let maxP = 0, maxC = 0;
  for (const g of glyphs) {
    loca.u32(glyf.n); const adv = Math.round(g.w + (g.c.length ? GAP : 0));
    if (!g.c.length) { hmtx.u16(adv, 0); continue; }
    const cs = g.c.map((c) => { const p = c.p.map(([x, y]) => [Math.round(x + GAP / 2), Math.round(y)]); return (area(p) > 0) === c.hole ? p : p.reverse(); }); // exterior en sentido horario
    const pts = cs.flat(), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs);
    maxP = Math.max(maxP, pts.length); maxC = Math.max(maxC, cs.length);
    hmtx.u16(adv, x0);
    glyf.u16(cs.length, x0, Math.min(...ys), Math.max(...xs), Math.max(...ys));
    let e = -1; for (const c of cs) glyf.u16((e += c.length));
    glyf.u16(0); for (let i = 0; i < pts.length; i++) glyf.u8(1);
    let q = 0; for (const x of xs) { glyf.u16(x - q); q = x; }
    q = 0; for (const y of ys) { glyf.u16(y - q); q = y; }
    glyf.pad();
  }
  loca.u32(glyf.n);
  const n = glyphs.length, cmapped = glyphs.filter((g) => g.code), segs = cmapped.length + 1;
  const pw = 2 ** Math.floor(Math.log2(segs)), idx = new Map(glyphs.map((g, i) => [g.code, i]));
  const sub = new W().u16(4, 16 + segs * 8, 0, segs * 2, pw * 2, Math.log2(pw), (segs - pw) * 2);
  sub.u16(...cmapped.map((g) => g.code), 0xffff, 0).u16(...cmapped.map((g) => g.code), 0xffff);
  sub.u16(...cmapped.map((g) => (idx.get(g.code) - g.code) & 0xffff), 1); for (let i = 0; i < segs; i++) sub.u16(0);
  const cmap = new W().u16(0, 1, 3, 1).u32(12); cmap.a.push(...sub.a);
  const pairs = [];
  for (const k in KERN) for (const a of new Set([k[0], k[0].toLowerCase()])) for (const b of new Set([k[1], k[1].toLowerCase()])) pairs.push([idx.get(a.codePointAt(0)), idx.get(b.codePointAt(0)), KERN[k]]);
  const ok = pairs.filter((p) => p[0] != null && p[1] != null).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const kp = 2 ** Math.floor(Math.log2(ok.length));
  const kern = new W().u16(0, 1, 0, 14 + ok.length * 6, 1, ok.length, kp * 6, Math.log2(kp), (ok.length - kp) * 6); for (const p of ok) kern.u16(...p);
  const name = new W(), strs = [[1, 'Marea'], [2, 'Regular'], [3, 'Marea Roja 1'], [4, 'Marea'], [6, 'Marea']], body = new W();
  name.u16(0, strs.length, 6 + strs.length * 12);
  for (const [id, s] of strs) { name.u16(3, 1, 0x409, id, s.length * 2, body.n); for (const c of s) body.u16(c.charCodeAt(0)); }
  name.a.push(...body.a);
  const os2 = new W().u16(4, 420, 900, 3, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0); for (let i = 0; i < 10; i++) os2.u8(0);
  os2.u32(1, 0, 0, 0, 0x4d415245).u16(0x40, 32, 0xfffd, ASC, DSC, 0, ASC, -DSC).u32(1, 0).u16(700, 700, 0, 32, 2);
  const T = {
    'OS/2': os2, cmap, glyf,
    head: new W().u32(0x10000, 0x10000, 0, 0x5f0f3cf5).u16(3, EM).u32(0, 0, 0, 0).u16(0, DSC, 700, ASC, 0, 8, 2, 1, 0),
    hhea: new W().u32(0x10000).u16(ASC, DSC, 0, 700, 0, 0, 700, 1, 0, 0, 0, 0, 0, 0, 0, n), hmtx, kern, loca,
    maxp: new W().u32(0x10000).u16(n, maxP, maxC, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0), name,
    post: new W().u32(0x30000, 0).u16(-100, 50).u32(0, 0, 0, 0, 0),
  };
  const tags = Object.keys(T), nt = tags.length, p2 = 2 ** Math.floor(Math.log2(nt)), head = new W();
  head.u32(0x10000).u16(nt, p2 * 16, Math.log2(p2), (nt - p2) * 16);
  let off = 12 + nt * 16; const data = [];
  for (const t of tags) {
    const len = T[t].n, a = T[t].pad().a; let sum = 0;
    for (let i = 0; i < a.length; i += 4) sum = (sum + (((a[i] << 24) | (a[i + 1] << 16) | (a[i + 2] << 8) | a[i + 3]) >>> 0)) >>> 0;
    for (const c of t) head.u8(c.charCodeAt(0)); head.u32(sum, off, len); off += a.length; data.push(a);
  }
  const out = new Uint8Array(off); out.set(head.a); let o = head.n; for (const a of data) { out.set(a, o); o += a.length; }
  return out.buffer;
}

export async function loadFont() {
  try { const f = new FontFace('Marea', buildFont()); await f.load(); document.fonts.add(f); } catch (e) { console.warn('[ui] la fuente propia no carga, uso la del sistema', e); }
}
