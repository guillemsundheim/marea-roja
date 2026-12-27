// Sonido continuo de un coche: motor (worklet), rodadura por superficie, chirrido, rascadas, nitro, viento, agua y fuego.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ROLL = { asphalt: 'b_asfalto', curb: 'b_asfalto', paving: 'b_asfalto', sand: 'b_arena', wetSand: 'b_arena', grass: 'b_grava', dirt: 'b_grava', rock: 'b_grava', water: 'b_agua', snow: 'b_neu', packed: 'b_neu', ice: 'b_gel' };
const FAR = 190;

export class CarSound {
  constructor(mx, car, k) {
    this.mx = mx; this.car = car; this.k = k; const ac = mx.ac; this.eng = mx.strip('engine'); this.body = mx.strip('sfx'); this.scrape = 0; this.L = {}; this.dop = 1; this.on = true; this.was = {}; this.shiftG = car.gear;
    this.node = new AudioWorkletNode(ac, 'motor', { numberOfInputs: 0, outputChannelCount: [car.isPlayer ? 2 : 1], processorOptions: { id: car.def.id, seed: k * 17 + 3 } }); this.node.connect(this.eng.in); this.p = Object.fromEntries(['rpm', 'load', 'nitro'].map((n) => [n, this.node.parameters.get(n)]));
    this.names = car.isPlayer ? ['b_chirrido', 'b_asfalto', 'b_arena', 'b_grava', 'b_agua', 'b_raspar', 'b_nitro', 'b_viento', 'b_neu', 'b_gel'] : ['b_chirrido', 'b_raspar'];
  }
  msg(k, v) { if (this.was[k] === v) return; this.was[k] = v; this.node.port.postMessage({ [k]: v }); }
  shift() { this.node.port.postMessage({ shift: 1 }); }
  update(dt, { mute, inside }) {
    const { mx, car: v } = this, pos = v.position, q = mx.place(pos, v.isPlayer ? 9 : 6.5, v.isPlayer ? .6 : 1.05), live = !mute && q.d < FAR; if (this.on !== live) { this.on = live; this.msg('on', live && !v.wrecked); if (!live) { mx.set(this.eng.gain.gain, 0, .06); mx.set(this.body.gain.gain, 0, .06); } } if (!live) return;
    this.msg('on', !v.wrecked);
    // Doppler por velocidad radial, algo exagerado; suavizado para que un corte de camara no silbe
    let d = 1; if (!v.isPlayer && dt > 0) { const e = mx.ear, w = mx.earV ?? { x: 0, y: 0, z: 0 }, u = v.velocity, vr = ((u.x - w.x) * (pos.x - e.x) + (u.y - w.y) * (pos.y - e.y) + (u.z - w.z) * (pos.z - e.z)) / q.d; d = clamp(343 / (343 + vr * 1.5), .72, 1.4); } this.dop += (d - this.dop) * Math.min(1, dt * 7);
    const c = v.controls ?? {}, sp = Math.hypot(v.velocity.x, v.velocity.y, v.velocity.z), slow = mx.rate, thr = clamp(c.throttle ?? .5), rev = v.gear < 0, load = clamp(rev ? c.brake ?? 0 : thr), nit = v.nitroOn ? 1 : 0;
    const set = mx.set.bind(mx); set(this.p.rpm, (v.rpm ?? .12) * this.dop * slow, .02); set(this.p.load, load, .02); set(this.p.nitro, nit, .06); this.msg('damage', Math.round(clamp(v.damage?.engine ?? 0, 0, 1) * 10) / 10);
    set(this.eng.gain.gain, q.gain * (v.isPlayer ? (inside ? .92 : .8) : .75), .05); set(this.eng.pan.pan, v.isPlayer ? q.pan * .4 : q.pan, .05); set(this.eng.lp.frequency, v.isPlayer ? (inside ? 5200 : 16000) : q.lp, .08);
    set(this.body.gain.gain, q.gain, .05); set(this.body.pan.pan, q.pan * (v.isPlayer ? .4 : 1), .05); set(this.body.lp.frequency, q.lp, .08);
    // ruedas
    let slipH = 0, hard = 0, loose = 0, gravel = 0, water = 0, neu = 0, gel = 0, rim = 0, touch = 0;
    for (const w of v.wheels ?? []) { if (w.detached) { rim = 1; continue; } if (!w.contact) continue; touch++; const r = ROLL[w.surface] ?? 'b_asfalto', s = ss(.22, .85, Math.abs(w.slip ?? 0)); if (r === 'b_asfalto') { slipH = Math.max(slipH, s); hard++; } else if (r === 'b_arena') loose += 1 + s * 2; else if (r === 'b_grava') gravel += 1 + s * 1.5; else if (r === 'b_neu') neu += (w.surface === 'snow' ? 1 : .6) + s * .8; else if (r === 'b_gel') gel += .5 + s; else water++; }
    if (v.inWater) water = 4; const roll = clamp(sp / 42), g = (n, x, rate = 1, tau = .05) => { let l = this.L[n]; if (!l) { if (x < .004) return; l = this.L[n] = mx.loop(n, this.body.in, n === 'b_chirrido' ? this.k & 1 : 0); if (!l) return; } l.set(x, rate, tau); }, spin = clamp((sp + (slipH > .5 && thr > .5 ? 7 : 0)) / 9);
    g('b_chirrido', slipH ** 1.3 * spin * .62, (.82 + .3 * clamp(sp / 45) - .1 * slipH) * this.dop, .035);
    this.scrape *= Math.exp(-dt * 5); g('b_raspar', clamp(Math.max(this.scrape, rim ? ss(2, 14, sp) * .65 : 0)) * .7, .75 + .5 * clamp(sp / 40), .025);
    if (!v.isPlayer) return;
    g('b_asfalto', hard / 4 * roll ** .8 * .4, .6 + .9 * roll); g('b_arena', clamp(loose / 4, 0, 1.6) * Math.min(1, roll * 1.8) * .75, .7 + .6 * roll); g('b_grava', clamp(gravel / 4, 0, 1.6) * Math.min(1, roll * 1.7) * .7, .7 + .6 * roll); g('b_agua', water / 4 * clamp(sp / 12) * .9, .8 + .4 * roll);
    g('b_neu', clamp(neu / 4, 0, 1.6) * Math.min(1, roll * 1.8) * .75, .7 + .6 * roll); g('b_gel', clamp(gel / 4, 0, 1.6) * Math.min(1, roll * 1.7) * .8, .8 + .5 * roll);
    g('b_nitro', nit * .55, 1, .07); g('b_viento', clamp(sp / 62) ** 2 * (inside ? .55 : .42) + (touch ? 0 : .05), .75 + .6 * clamp(sp / 60), .15);
  }
  end() { this.node.port.postMessage({ end: 1 }); this.node.disconnect(); for (const k in this.L) this.L[k]?.end(); this.eng.end(); this.body.end(); }
}
