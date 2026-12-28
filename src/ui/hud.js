// Marcador en carrera. Solo lee ctx.game / ctx.vehicles / ctx.zombies y toca el DOM cuando algo cambia.
import { gamepad } from '../core/input.js';
import { MOVIL } from '../core/device.js';
import { el } from './nav.js';
import { svgIcon } from './icons.js';
import { createDash, createBodywork } from './dials.js';
import { createMinimap } from './minimap.js';
import { carSvg } from './silhouettes.js';
import { TYPE } from '../game/powerupTypes.js';
import { RULES } from '../game/config.js';
import { t as tr, num as n, dec, ordinal } from '../core/i18n.js';

const GAP = MOVIL ? 1 / 30 : 1 / 62, MAP_GAP = MOVIL ? 1 / 20 : 1 / 40; // topes de redibujado de cuadro y minimapa; en fotogramas distintos cuando hay margen
const RANK = { kill: 1, info: 2, crash: 2, bad: 4, big: 4 }, SIZE = { kill: 5.6, crash: 6.2, info: 5.2, big: 7.6, bad: 7 };

export function createHud(ctx, root) {
  const { events } = ctx;
  const h = el(`<div class="hud"><div class="franja"></div><div class="franja b"></div>
<div class="reloj"><span>0:00</span></div>
<div class="puesto"><div class="g n"></div><div class="v n2"></div><div class="t n2"></div></div>
<div class="bajas"><div class="c z"><span class="n">0</span>${svgIcon('zombi')}</div><div class="c r"><div class="rivales"></div></div><div class="cr"><span class="n2">0</span> ${svgIcon('creditos')}</div></div>
<div class="efectos"></div><div class="mapa"><canvas></canvas></div><div class="chapa"><canvas></canvas><div class="paga n2"></div></div><div class="cuadro"><canvas></canvas></div>
<div class="combo"><div class="x n">×2</div><div class="q n2"></div><div class="r"><i></i></div></div>
<div class="contra"><svg viewBox="0 0 160 130"><path d="M118 118 118 62 100 42 70 42 70 74 8 38 70 2 70 22 108 22 140 54 140 118Z" fill="#c4161c" stroke="#0b2f36" stroke-width="16" paint-order="stroke" stroke-linejoin="round"/></svg><div class="n" data-t="hud.contraria"></div></div>
<div class="detras"><div><svg viewBox="0 0 100 60"><path d="M50 4 96 56 50 40 4 56Z" fill="currentColor" stroke="#0b2f36" stroke-width="12" paint-order="stroke" stroke-linejoin="round"/></svg><span class="n2"></span></div></div>
<div class="revive"><div class="aro"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="41"/><circle class="q" cx="50" cy="50" r="41" pathLength="100"/></svg><b></b></div><div><h2 data-t="hud.destrozado"></h2><p><kbd></kbd><span data-t="hud.repararlo"></span><em></em>${svgIcon('creditos')}</p></div></div><div class="cuenta3"></div><div class="grito"></div></div>`);
  root.append(h);
  /** Rótulos fijos; los que cambian en carrera se repintan solos. */
  const label = () => { for (const e of h.querySelectorAll('[data-t]')) e.textContent = tr(e.dataset.t); };
  label(); events.on('lang', () => { label(); efectos.replaceChildren(); fxEls.clear(); });
  const $ = (q) => h.querySelector(q), clock = $('.reloj'), clockT = $('.reloj span'), pos = $('.puesto .g'), lap = $('.puesto .v'), lapT = $('.puesto .t'), zom = $('.bajas .z span'), zBox = $('.bajas .z'), rv = $('.rivales'), cr = $('.bajas .cr span'), crBox = $('.bajas .cr'),
    combo = $('.combo'), cx = $('.combo .x'), cq = $('.combo .q'), cr2 = $('.combo .r i'), contra = $('.contra'), detras = $('.detras'), detIn = $('.detras>div'), detT = $('.detras span'), efectos = $('.efectos'), grito = $('.grito'), revive = $('.revive'), revT = $('.revive .aro b'), revQ = $('.revive .q'), revC = $('.revive em'), revK = $('.revive kbd'), cuenta3 = $('.cuenta3'), paga = $('.paga');
  const dash = createDash($('.cuadro canvas')), body = createBodywork($('.chapa canvas')), map = createMinimap(ctx, $('.mapa canvas'));
  const seen = new Map(), put = (node, v, k = 'textContent') => { if (seen.get(node) !== v) { seen.set(node, v); node[k] = v; return true; } return false; };
  const again = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  let hidden = false, on = false, shownCr = 0, addT = 0, addC = 0, flush = 0, chips = [], fxEls = new Map(), slowT = 0, cur = null, queue = [], comboN = 0, t = 0, dashT = 0, mapT = 0, reviving = false;

  // ---------------------------------------------------------------- avisos
  function shout(a) {
    if (a.final && cur && t - cur.t < 0.9 && !a.at) { queue = [{ ...a, at: t }]; return; }
    const rank = a.final ? 9 : RANK[a.style] ?? 2;
    if (cur && t - cur.t < (cur.rank > rank ? 1.5 : 0.28)) { // algo más importante en pantalla
      if (rank >= 2 && queue.length < 3 && !queue[0]?.final) queue.push({ ...a, at: t }); return;
    }
    const base = SIZE[a.style] ?? 5.2, s = Math.min(base, 96 / Math.max(6, a.text.length * 0.44 + 1.2)); cur?.node.remove();
    const node = el(`<div class="g ${a.style ?? 'info'}"><div class="a"></div>${a.sub ? '<div class="b"></div>' : ''}</div>`); node.style.setProperty('--s', s + 'rem'); node.firstChild.textContent = a.text; if (a.sub) node.lastChild.textContent = a.sub;
    grito.replaceChildren(node); cur = { node, t, rank, hold: a.final ? 9 : { kill: 1.25, crash: 1.4, info: 1.9, bad: 2.4, big: 2.3 }[a.style] ?? 1.8 };
  }
  events.on('announce', (a) => { if (on && !a.revive && (a.final || !ctx.game?.revive)) shout(a); }); // con el coche destrozado solo habla su cartel
  events.on('race:countdown', ({ n: k }) => { const b = el(`<b class="${k ? '' : 'ya'}">${k || tr('hud.ya')}</b>`); cuenta3.replaceChildren(b); if (!k) setTimeout(() => b.remove(), 1000); });
  events.on('credits', ({ amount }) => { addC += amount; }); events.on('time', ({ amount }) => { addT += amount; });
  events.on('zombie:killed', () => { if (on) again(zBox, 'late'); });
  events.on('action:map', () => { if (on) map.toggle(); });
  events.on('action:photo', () => { if (ctx.game?.state === 'race') { hidden = !hidden; h.classList.toggle('ver', on && !hidden); } });
  const fly = (box, text, neg, style) => { const f = el(`<div class="vuela n2 ${neg ? 'neg' : ''}" style="${style}">${text}</div>`); box.append(f); f.addEventListener('animationend', () => f.remove()); };

  /** Los coches de los demas, arriba. En una sala pueden irse a media carrera. */
  function rivales() {
    chips = (ctx.vehicles?.list ?? []).filter((v) => !v.isPlayer).map((v) => { const i = el(`<i style="--c:${v.def?.color === '#15161a' ? '#8d8a86' : v.def?.color ?? '#c4161c'}">${carSvg(v.def?.id ?? v.id)}<u></u></i>`); return { v, i }; }); rv.replaceChildren(...chips.map((c) => c.i));
  }
  function rebuild() {
    rivales(); efectos.replaceChildren(); fxEls.clear(); shownCr = ctx.game?.credits ?? 0; addC = addT = 0; queue = []; cur = null; grito.replaceChildren(); cuenta3.replaceChildren(); seen.clear(); comboN = 0;
  }
  events.on('race:reset', rebuild); // coches nuevos: los marcadores de antes ya no valen
  function setReviving(v) {
    reviving = v; revive.classList.toggle('ver', v); if (!v) return;
    queue = []; cur = null; grito.replaceChildren(); revC.textContent = n(ctx.game.revive.cost); revK.textContent = ctx.input.tactil ? tr('tactil.toca') : gamepad() ? 'X' : tr('tecla.retroceso');
  }

  return {
    get visible() { return on; },
    show(v, keep) { if (v && !on && !keep) rebuild(); on = v; h.classList.toggle('ver', on && !hidden); if (!v) grito.replaceChildren(); },
    rebuild, refit() { dash.refit(); body.refit(); map.refit(); },
    update(dt) {
      if (!on) return; t += dt; const G = ctx.game, me = ctx.vehicles?.player; if (!G) return;
      // reloj
      const T = ctx.net ? G.elapsed : G.timeLeft ?? 0, low = !ctx.net && T < 10; put(clockT, low ? dec(T, 1) : `${Math.floor(T / 60)}:${String(Math.floor(T % 60)).padStart(2, '0')}`); clock.classList.toggle('poco', !ctx.net && T < 15 && G.state !== 'countdown');
      if ((flush -= dt) <= 0 && (Math.abs(addT) >= 0.5 || addC)) {
        flush = 0.32;
        if (Math.abs(addT) >= 0.5) { fly(clock, `${addT > 0 ? '+' : ''}${dec(addT, addT < 10 && addT % 1 ? 1 : 0)}`, addT < 0, 'left:100%;top:1.2rem;margin-left:.6rem'); addT = 0; }
        if (addC) { fly(crBox, `${addC > 0 ? '+' : ''}${n(addC)}`, addC < 0, 'right:0;top:3.4rem;font-size:2.8rem'); addC = 0; }
      }
      if (put(pos, ordinal(G.position))) again(pos, 'sube');
      put(lap, tr('hud.vuelta', { n: Math.min(G.lap || 1, G.laps), total: G.laps })); const r = me?.race; if ((slowT -= dt) <= 0) { slowT = 0.05; put(lapT, G.fmt?.(Math.max(0, G.elapsed - (r?.lapStart ?? 0))) ?? ''); }
      const z = ctx.zombies; zBox.style.display = z?.total ? '' : 'none'; if (z?.total) put(zom, String(z.alive));
      if (chips.length !== (ctx.vehicles?.list?.length ?? 1) - 1) rivales();
      for (const c of chips) { const hp = c.v.wrecked ? 0 : Math.round((c.v.hp ?? 1) * 20) / 20; if (c.hp !== hp) { c.hp = hp; c.i.style.setProperty('--h', Math.max(0.06, hp)); c.i.classList.toggle('mal', hp < 0.35); c.i.classList.toggle('kO', !!c.v.wrecked); } }
      shownCr += (G.credits - shownCr) * Math.min(1, dt * 9); if (Math.abs(G.credits - shownCr) < 2) shownCr = G.credits; put(cr, n(shownCr));
      // combo
      const C = G.combo, act = C && C.count >= 2 && C.timer > 0; combo.classList.toggle('ver', !!act);
      if (act) { put(cx, `×${C.mult}`); if (C.count !== comboN) again(cx, 'golpe'); comboN = C.count; put(cq, tr('hud.seguidos', { golpe: C.label, n: C.count })); cr2.style.transform = `scaleX(${Math.max(0, C.timer / C.window)})`; }
      // potenciadores activos
      for (const e of G.effects ?? []) { let d = fxEls.get(e.type); if (!d) { const y = TYPE[e.type]; d = el(`<div class="efecto" style="--c:${y.color}">${svgIcon(e.type)}<span>${tr(`bidon.${e.type}.nombre`)}</span></div>`); fxEls.set(e.type, d); efectos.append(d); } d.style.setProperty('--k', (e.t / e.dur).toFixed(3)); }
      if (fxEls.size !== (G.effects?.length ?? 0)) for (const [k, d] of fxEls) if (!G.effects.some((e) => e.type === k)) { d.remove(); fxEls.delete(k); }
      contra.classList.toggle('ver', !!G.wrongWay); h.classList.toggle('cine', !!G.ending);
      if (cur && t - cur.t > cur.hold && !cur.out) { cur.out = true; cur.node.classList.add('fuera'); } if (cur?.out && t - cur.t > cur.hold + 0.25) { cur.node.remove(); cur = null; }
      if (queue.length && (!cur || t - cur.t > 0.95)) { const a = queue.shift(); if (t - a.at < 2.5) { cur = null; shout(a); } }
      if (!!G.revive !== reviving) setReviving(!!G.revive); if (reviving) { put(revT, String(Math.max(0, Math.ceil(G.revive.t)))); revQ.style.strokeDashoffset = (100 * (1 - Math.max(0, G.revive.t) / RULES.reviveWindow)).toFixed(1); }
      if (!me) return;
      const drew = (dashT += dt) >= GAP; if (drew) { dash({ kmh: Math.abs(me.speedKmh ?? 0), rpm: me.rpm ?? 0, nitro: me.nitro ?? 0, boost: (me.nitroOn ?? me.controls?.nitro > 0.5) && me.nitro > 0, gear: me.wrecked ? '-' : (me.speed ?? 0) < -0.8 ? 'R' : String(me.gear || 'N') }, dashT); dashT %= GAP; body(me, t); }
      if ((mapT += dt) >= MAP_GAP && !(drew && dt < GAP * 0.8)) { map.draw(mapT); mapT %= MAP_GAP; }
      const cost = (me.hp ?? 1) < 0.86 && !me.wrecked ? G.repairCost?.() ?? 0 : 0; put(paga, cost ? tr('hud.reparar', { coste: n(cost) }) : '');
      // rival pegado detrás
      let best = null, bd = 32 * 32; const f = me.forward, p = me.position; for (const o of ctx.vehicles.list) { if (o === me || o.wrecked) continue; const dx = o.position.x - p.x, dz = o.position.z - p.z, d2 = dx * dx + dz * dz; if (d2 < bd && dx * f.x + dz * f.z < -2.2) { bd = d2; best = o; } }
      detras.classList.toggle('ver', !!best);
      if (best) { const dx = best.position.x - p.x, dz = best.position.z - p.z, right = -dx * f.z + dz * f.x, back = -(dx * f.x + dz * f.z); detIn.style.left = `${Math.max(ctx.input.tactil ? -2 : -26, Math.min(ctx.input.tactil ? 15 : 26, (right / Math.max(4, back)) * 26)).toFixed(1)}rem`; put(detT, `${best.name}  ${Math.round(Math.sqrt(bd))} m`); detIn.style.setProperty('--c', best.def?.color === '#15161a' ? '#b8b2a4' : best.def?.color ?? '#fff'); }
    },
  };
}
