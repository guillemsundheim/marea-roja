// Minimapa: carta náutica recortada que gira con el coche. Trazado y costa reales de ctx.track; los mapas sin mar traen su fondo en carta.js.
import { COLORS as C } from './logo.js';
import { watch } from './dials.js';
import { drawIcon } from './icons.js';
import { TYPE } from '../game/powerupTypes.js';
import { carta as montserrat } from './carta.js';
import { carta as nuria } from './carta_nuria.js';
import { carta as tarragona } from './carta_tarragona.js';

/** Fondo del plano, por DEF.carta o por el nombre del mapa; Sitges no tiene y se dibuja aqui. */
const CARTES = { montserrat, nuria, tarragona };

export function createMinimap(ctx, cv) {
  const g = cv.getContext('2d'), box = watch(cv), T = ctx.track, { S, N, DS } = T, B = T.BOUNDS;
  const road = new Path2D(), sea = new Path2D(), beach = new Path2D(), tunnel = new Path2D(); let whole = false, range = 150, head = 0, zones = null;
  for (let i = 0; i <= N; i += 5) { const j = i % N; road.lineTo(S.x[j], S.z[j]); } road.closePath();
  if (T.MAR) for (const [p, off] of [[sea, 0], [beach, -72]]) { p.moveTo(B.minX - 900, B.maxZ + 900); for (let x = B.minX - 900; x <= B.maxX + 900; x += 14) p.lineTo(x, T.coastZ(Math.max(B.minX, Math.min(B.maxX, x))) + off); p.lineTo(B.maxX + 900, B.maxZ + 900); p.closePath(); }
  { const [a, b] = T.ZONES.tunel, l = T.wrapS(b - a); for (let s = 0; s <= l; s += 6) { const q = T.sample(a + s); tunnel.lineTo(q.x, q.z); } }
  // la Punta: plaza, calle y la planta de la iglesia
  const punta = new Path2D(), church = new Path2D(), F = T.PUNTA; if (F) { for (let z = 63; z > -4; z -= 3) for (let x = F.x0 + 1.5; x < F.x1; x += 3) if (T.terraceAt(x, z, T.project(x, z)) > 6.5) punta.rect(x - 1.6, z - 1.6, 3.2, 3.2); const { x, z } = F.church; church.rect(x, z - 8, 38, 16); church.rect(x + 20, z - 13, 9, 26); church.rect(x - 1, z - 13, 9, 26); }
  const fondo = CARTES[T.DEF.carta ?? T.DEF.id]?.(T) ?? null, MX = (B.minX + B.maxX) / 2, MZ = (B.minZ + B.maxZ) / 2; // centro del plano entero
  const start = T.sample(T.START_S), cps = T.CHECKPOINTS.map((s) => T.sample(s)), shape = Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2 + 0.08, r = 0.965 + Math.sin(i * 9.1) * 0.022; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const arrow = (x, y, a, s, col, borde = C.tinta) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.8); g.lineTo(0, s * 0.42); g.lineTo(-s * 0.72, s * 0.8); g.closePath(); g.lineWidth = s * 0.5; g.strokeStyle = borde; g.lineJoin = 'round'; g.stroke(); g.fillStyle = col; g.fill(); g.restore(); };
  /** Lo que no se mueve: playa, mar y carretera. `m` = metros que ocupa un trazo de 1 unidad del marcador. */
  function land(q, m) {
    if (!fondo) {
      q.fillStyle = '#dcb877'; q.fill(beach); q.fillStyle = '#167b82'; q.fill(sea); q.strokeStyle = 'rgba(243,227,195,.55)'; q.lineWidth = 2.4 * m; q.stroke(sea);
      q.fillStyle = '#b9895a'; q.fill(punta); q.strokeStyle = C.tinta; q.lineWidth = Math.max(5, 2.4 * m); q.lineJoin = 'round'; q.stroke(church); q.fillStyle = '#f7efdf'; q.fill(church);
    }
    q.lineJoin = 'round'; q.strokeStyle = C.tinta; q.lineWidth = Math.max(23, 13 * m); q.stroke(road); q.strokeStyle = C.crema; q.lineWidth = Math.max(14, 7 * m); q.stroke(road);
    q.strokeStyle = C.tinta; q.lineWidth = Math.max(7, 3.4 * m); q.setLineDash([9, 9]); q.stroke(tunnel); q.setLineDash([]); fondo?.encima(q, m);
  }
  // de cerca se copia de un lienzo ya pintado: rellenar los trazados enteros en cada fotograma sale caro a 4K
  let baked = null, bakedK = 0, far = null;
  function bake(R) {
    const k = Math.min(1.6, Math.max(0.7, R / 150)); if (baked && Math.abs(k - bakedK) < 0.05) return; bakedK = k; baked ??= document.createElement('canvas');
    baked.width = Math.ceil((B.maxX - B.minX) * k); baked.height = Math.ceil((B.maxZ - B.minZ) * k); const q = baked.getContext('2d'); q.setTransform(k, 0, 0, k, -B.minX * k, -B.minZ * k); fondo?.fondo(q, 1.2); land(q, 1.2); far = null;
  }
  /** Fondo propio del mapa para el plano entero, con sus trazos al grosor de esa escala. */
  function bakeFar(R) {
    far = document.createElement('canvas'); const k = (1.4 * R) / 900; far.width = far.height = Math.ceil(1900 * k); const q = far.getContext('2d'); q.setTransform(k, 0, 0, k, (950 - MX) * k, (950 - MZ) * k); fondo.fondo(q, 900 / 125);
  }
  return {
    toggle() { whole = !whole; }, refit: box.mark,
    draw(dt) {
      const me = ctx.vehicles?.player; if (!me) return; if (box.fit() || !baked) bake(cv.width / 2); const W = cv.width, R = W / 2, u = W / 250;
      const goal = whole ? 900 : 130 + Math.min(70, Math.abs(me.speed ?? 0) * 1.3); range += (goal - range) * Math.min(1, dt * 5);
      const f = me.forward, h = whole ? Math.PI : Math.atan2(f.x, f.z); let d = h - head; d = Math.atan2(Math.sin(d), Math.cos(d)); head += d * Math.min(1, dt * 9);
      const k = R / range, cx = whole ? MX : me.position.x, cz = whole ? MZ : me.position.z, oy = whole ? 0 : R * 0.28;
      // mundo -> pantalla: el rumbo queda hacia arriba
      const cos = Math.cos(head), sin = Math.sin(head), px = (x, z) => R + (-(x - cx) * cos + (z - cz) * sin) * k, py = (x, z) => R + oy - ((x - cx) * sin + (z - cz) * cos) * k;
      const clip = () => { g.beginPath(); shape.forEach(([x, y]) => g.lineTo(R + x * R, R + y * R)); g.closePath(); };
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W); g.save(); clip(); g.fillStyle = '#56704f'; g.globalAlpha = 0.95; g.fill(); g.clip(); g.globalAlpha = 1;
      g.save(); g.setTransform(-cos * k, -sin * k, sin * k, -cos * k, R + (cx * cos - cz * sin) * k, R + oy + (cx * sin + cz * cos) * k);
      if (range > 260) { if (fondo) { if (!far) bakeFar(R); g.drawImage(far, MX - 950, MZ - 950, 1900, 1900); } land(g, u / k); }
      else { if (T.MAR) g.fillStyle = '#167b82', g.fillRect(B.minX - 900, B.maxZ - 2, B.maxX - B.minX + 1800, 900); g.drawImage(baked, B.minX, B.minZ, B.maxX - B.minX, B.maxZ - B.minZ); }
      g.restore();
      // meta ajedrezada y siguiente control
      { const s = 4 * u, a = Math.atan2(start.tx, start.tz) - head; g.save(); g.translate(px(start.x, start.z), py(start.x, start.z)); g.rotate(-a); for (let i = -2; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) & 1 ? C.crema : C.tinta; g.fillRect(i * s, (j - 1) * s, s, s); } g.restore(); }
      const nx = me.race?.next; if (nx) { const c = cps[nx]; g.strokeStyle = C.sol; g.lineWidth = 3.5 * u; g.beginPath(); g.arc(px(c.x, c.z), py(c.x, c.z), 8 * u, 0, 7); g.stroke(); }
      // bañistas
      const zs = ctx.zombies?.list, few = !whole && ctx.zombies?.alive <= 50; if (zs) for (const orla of fondo?.clar ? [1.3 * u, 0] : [0]) { const r2 = (range * 1.4) ** 2, s = (whole ? 2 : 3.6) * u + orla; g.fillStyle = orla ? C.tinta : '#b8e04a'; for (let i = 0; i < zs.length; i++) { const z = zs[i]; if (!z.alive || z.fuera) continue; const dx = z.x - cx, dz = z.z - cz; if (!whole && dx * dx + dz * dz > r2) continue; g.fillRect(px(z.x, z.z) - s / 2, py(z.x, z.z) - s / 2, s, s); } }
      // bidones
      for (const it of ctx.game?.powerups?.items ?? []) { if (it.taken > 0) continue; const x = px(it.x, it.z), y = py(it.x, it.z); if (x < 0 || y < 0 || x > W || y > W) continue; const s = (whole ? 4 : 7.5) * u; g.fillStyle = C.tinta; g.beginPath(); g.arc(x, y, s * 1.12, 0, 7); g.fill(); g.fillStyle = TYPE[it.type].color; g.beginPath(); g.arc(x, y, s * 0.92, 0, 7); g.fill(); if (!whole) drawIcon(g, it.type, x, y, s * 1.15, C.crema); }
      // el tren, con cada vagon a su tamaño o, en el plano entero, lo justo para verlo venir
      for (const v of ctx.props?.tren?.vagons ?? []) { const x = px(v.position.x, v.position.z), y = py(v.position.x, v.position.z); if (x < -W || y < -W || x > 2 * W || y > 2 * W) continue; const f = v.forward, w = Math.max(4 * u, 1.6 * k), l = Math.max(5.5 * u, 6.4 * k); g.save(); g.translate(x, y); g.rotate(head - Math.atan2(f.x, f.z)); g.fillStyle = C.tinta; g.fillRect(-w - 1.6 * u, -l - 1.6 * u, 2 * w + 3.2 * u, 2 * l + 3.2 * u); g.fillStyle = '#2f6fe0'; g.fillRect(-w, -l, 2 * w, 2 * l); g.fillStyle = C.crema; g.fillRect(-w, -0.16 * l, 2 * w, 0.32 * l); g.restore(); }
      g.restore();
      // cuando quedan pocos bañistas, los lejanos asoman por el borde para saber hacia dónde tirar
      if (few && zs) { g.fillStyle = '#b8e04a'; g.strokeStyle = C.tinta; g.lineWidth = 2.5 * u; for (let i = 0; i < zs.length; i++) { const z = zs[i]; if (!z.alive || z.fuera) continue; const x = px(z.x, z.z) - R, y = py(z.x, z.z) - R, l = Math.hypot(x, y); if (l < R * 0.9) continue; const s = 8 * u, m = (R * 0.9) / l; g.strokeRect(R + x * m - s / 2, R + y * m - s / 2, s, s); g.fillRect(R + x * m - s / 2, R + y * m - s / 2, s, s); } }
      // rivales: los que se salen quedan pegados al borde
      for (const v of ctx.vehicles.list) {
        if (v.isPlayer) continue; let x = px(v.position.x, v.position.z) - R, y = py(v.position.x, v.position.z) - R; const l = Math.hypot(x, y), m = R * 0.87, out = l > m; if (out) { if (v.wrecked) continue; x *= m / l; y *= m / l; }
        if (v.wrecked) { g.strokeStyle = C.rojo; g.lineWidth = 3.5 * u; const s = 5 * u; g.beginPath(); g.moveTo(R + x - s, R + y - s); g.lineTo(R + x + s, R + y + s); g.moveTo(R + x + s, R + y - s); g.lineTo(R + x - s, R + y + s); g.stroke(); continue; }
        arrow(R + x, R + y, out ? Math.atan2(y, x) + Math.PI / 2 : head - Math.atan2(v.forward.x, v.forward.z), (out ? 6 : 9) * u, v.def?.color === '#15161a' ? '#8d8a86' : v.def?.color ?? C.rojo);
      }
      const a = head - Math.atan2(f.x, f.z); arrow(px(me.position.x, me.position.z), py(me.position.x, me.position.z), a, 12 * u, C.sol, C.rojo); // borde rojo: tambien hay rivales amarillos
      clip(); g.strokeStyle = C.tinta; g.lineWidth = 7 * u; g.stroke();
      { const x = R - sin * R * 0.86, y = R + cos * R * 0.86; g.fillStyle = C.tinta; g.beginPath(); g.arc(x, y, 11 * u, 0, 7); g.fill(); g.fillStyle = C.crema; g.font = `${15 * u}px Marea, Impact`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', x, y + u); }
    },
  };
}
