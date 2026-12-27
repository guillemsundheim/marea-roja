// Pruebas numericas de vehicles. En el navegador: (await import('/dev/vehicles_tests.js')).run(__game, ['accel'])
// En node (mucho mas rapido, con suelo de respaldo): node dev/vehicles_node.mjs accel lap ...
import * as track from '/src/core/track.js';

const H = 1 / 120, IDS = ['tiburon', 'ola', 'rompeolas', 'medusa', 'heladero', 'sepulturero', 'sardina', 'tramontana', 'naufragio', 'cepo'];
const r1 = (x, n = 1) => +x.toFixed(n);

function tick(ctx, n = 1, each) {
  const V = ctx.vehicles;
  for (let i = 0; i < n; i++) {
    ctx.time.t += H; V.fixedUpdate(H); ctx.physics.step(ctx.eventQueue); for (const m of ['vehicles', 'props', 'zombies']) ctx[m]?.postPhysics?.(H);
    if (i % 2 === 0) { ctx.time.alpha = 1; ctx.time.frame++; V.update(H * 2); }
    if (each && each(i * H) === false) return i * H;
  }
  return n * H;
}
const place = (ctx, id, s, lat = 0, o = {}) => { const p = track.sample(s, lat); return ctx.vehicles.spawn(id, { x: p.x, y: p.y + 0.03, z: p.z, heading: p.heading + (o.turn ?? 0), ai: false, ...o }); };
const hold = (car, c, player = false) => { car.manual = true; car.ai = null; car.autopilot = false; Object.assign(car.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: 0 }, c); car.isPlayer = player; };
const setV = (car, v) => { const f = car.forward; car.body.setLinvel({ x: f.x * v, y: f.y * v, z: f.z * v }, true); car.readState(); for (let g = 1; g <= car.tune.gears; g++) { car.gear = g; if (car.tune.gearTop[g - 1] > v) break; } };
/** Llano infinito artificial, lejos del mapa, para medir sin curvas. */
function pad(ctx) {
  if (ctx._pad) return ctx._pad; const R = ctx.RAPIER, Y = 300;
  const c = ctx.physics.createCollider(R.ColliderDesc.cuboid(3000, 1, 3000).setTranslation(0, Y - 1, 0).setFriction(0.8)); ctx.colliderInfo.set(c.handle, { kind: 'static' });
  const w = ctx.physics.createCollider(R.ColliderDesc.cuboid(60, 4, 1).setTranslation(0, Y + 4, 400).setFriction(0.6)); ctx.colliderInfo.set(w.handle, { kind: 'wall' });
  return (ctx._pad = { Y });
}
const onPad = (ctx, id, x = 0, z = 0, heading = 0) => { const { Y } = pad(ctx); return ctx.vehicles.spawn(id, { x, y: Y + 0.03, z, heading, ai: false }); };

export const tests = {
  async accel(ctx) {
    const out = {};
    for (const id of IDS) {
      ctx.vehicles.clear(); const c = await onPad(ctx, id, 0, -2900); c.nitro = 0; tick(ctx, 120); hold(c, { throttle: 1 }); let t100 = 0, t160 = 0, gears = 0, g = 1, y0 = 9, y1 = -9;
      tick(ctx, 120 * 40, (t) => { if (!t100 && c.speedKmh >= 100) t100 = t; if (!t160 && c.speedKmh >= 160) t160 = t; if (c.gear !== g) { gears++; g = c.gear; } if (t > 5) { y0 = Math.min(y0, c.pos.y); y1 = Math.max(y1, c.pos.y); } });
      const top = c.speed; let d = 0, z0 = 0; setV(c, 27.78); hold(c, { brake: 1 }); z0 = c.pos.z; tick(ctx, 120 * 8, () => { if (c.speed < 0.3) { d = c.pos.z - z0; return false; } });
      out[id] = { t100: r1(t100, 2), t160: r1(t160, 2), topMs: r1(top), obj: c.def.topSpeed, cambios: gears, freno100: r1(d), desvioX: r1(c.pos.x, 2) };
    }
    return out;
  },
  async corner(ctx) {
    const out = {};
    for (const id of IDS) for (const v of [8, 17, 30, 45]) {
      ctx.vehicles.clear(); const c = await onPad(ctx, id); tick(ctx, 60); setV(c, v); hold(c, { steer: 1, throttle: 0.4 }); let yaw = 0, n = 0, sp = 0, roll = 0, beta = 0;
      tick(ctx, 120 * 4, (t) => { c.controls.throttle = c.speed < v ? 0.8 : 0; if (t > 2) { yaw += Math.abs(c.angular.y); sp += c.speedAbs; n++; roll = Math.max(roll, 1 - c.up.y); beta = Math.max(beta, Math.abs(c.slipAngle)); } });
      (out[id] ??= []).push(`${v}m/s: R=${r1(sp / yaw)} g=${r1((sp / n) * (yaw / n) / 9.81, 2)} v=${r1(sp / n)} inc=${r1(Math.acos(1 - roll) * 57.3)} deriva=${r1(beta * 57.3)}`);
    }
    return out;
  },
  async drift(ctx) {
    const out = {};
    for (const id of IDS) {
      ctx.vehicles.clear(); const c = await onPad(ctx, id); tick(ctx, 60); setV(c, 25); const log = [];
      const ang = () => r1(c.slipAngle * 57.3, 0) + '@' + r1(c.speedAbs, 0);
      hold(c, { steer: 1, handbrake: 1 }); tick(ctx, 72); log.push('freno mano 0.6s ' + ang());
      hold(c, { steer: 1, throttle: 1 }); tick(ctx, 120); log.push('gas 1s ' + ang()); tick(ctx, 120); log.push('gas 2s ' + ang());
      hold(c, { steer: -0.6, throttle: 1 }); tick(ctx, 60); log.push('contra .5s ' + ang()); hold(c, { throttle: 1 }); tick(ctx, 120); log.push('recto 1s ' + ang());
      hold(c, { steer: 1, handbrake: 1 }); const h0 = Math.atan2(c.forward.x, c.forward.z); tick(ctx, 180); const h1 = Math.atan2(c.forward.x, c.forward.z); let d = (h1 - h0) * 57.3; d = ((d % 360) + 540) % 360 - 180; log.push('freno mano 1.5s giro ' + r1(d, 0) + ' v ' + r1(c.speedAbs, 0));
      out[id] = log.join(' | ');
    }
    return out;
  },
  async rest(ctx) {
    const out = {};
    for (const [n, s] of [['recta', 300], ['cuesta', 1105], ['puente', 800]]) {
      ctx.vehicles.clear(); const cars = []; for (let i = 0; i < 6; i++) cars.push(await place(ctx, IDS[i], s + i * 9, 0)); cars.forEach((c) => hold(c, {})); tick(ctx, 240);
      const p0 = cars.map((c) => c.pos.clone()), w = cars.map(() => 0), dy = cars.map(() => [9e9, -9e9]); tick(ctx, 600, () => cars.forEach((c, i) => { w[i] = Math.max(w[i], c.angular.length()); dy[i][0] = Math.min(dy[i][0], c.pos.y); dy[i][1] = Math.max(dy[i][1], c.pos.y); }));
      out[n] = cars.map((c, i) => `${c.id}: deriva ${r1(c.pos.distanceTo(p0[i]) * 1000)}mm giro ${r1(w[i], 4)} oscila ${r1((dy[i][1] - dy[i][0]) * 1000, 2)}mm alt ${r1((c.pos.y - track.sample(c.trackPos.s, c.trackPos.lat).y) * 100, 1)}cm ruedas ${c.contacts}`);
    }
    return out;
  },
  async wall(ctx) {
    const out = {};
    for (const id of IDS) for (const kmh of id === 'tiburon' ? [50, 100, 160, 234] : [100]) {
      ctx.vehicles.clear(); const c = await onPad(ctx, id, 0, 340); tick(ctx, 60); const ev = []; const off = ctx.events.on('impact', (e) => ev.push(e)); setV(c, kmh / 3.6); hold(c, {}); c.body.setTranslation({ x: 0, y: c.pos.y, z: 380 }, true); tick(ctx, 240); off();
      out[id + kmh] = { hp: r1(c.hp, 2), eventos: ev.length, imp: ev.slice(0, 3).map((e) => `${e.kind} J=${r1(e.impulse)} rel=${r1(e.relSpeed)} n=(${r1(e.normal.x)},${r1(e.normal.y)},${r1(e.normal.z)}) p.z=${r1(e.point.z)}`), z: r1(c.pos.z), sueltas: c.dmg.parts.filter((p) => p.loose).map((p) => p.name).join(), fuera: c.dmg.parts.filter((p) => p.gone).map((p) => p.name).join(), cristales: c.dmg.glass.filter((g) => g.broken).length, v: r1(c.speedAbs), up: r1(c.up.y, 2) };
    }
    return out;
  },
  async ram(ctx) {
    const out = {};
    const go = async (name, A, B, vA, vB, dx, dz, hB) => {
      ctx.vehicles.clear(); const a = await onPad(ctx, A, 0, 0), b = await onPad(ctx, B, dx, dz, hB); tick(ctx, 60); setV(a, vA); setV(b, vB); hold(a, { throttle: 0.6 }); hold(b, vB > 3 ? { throttle: 0.6 } : {}); const ev = []; const off = ctx.events.on('impact', (e) => ev.push(e)); let maxH = 0, minUp = 1, vb = 0;
      const y0 = b.pos.y; tick(ctx, 300, () => { maxH = Math.max(maxH, b.pos.y - y0); minUp = Math.min(minUp, b.up.y); vb = Math.max(vb, Math.abs(b.velocity.x)); }); off();
      out[name] = { hpA: r1(a.hp, 2), hpB: r1(b.hp, 2), eventos: ev.length, J: r1(ev[0]?.impulse ?? 0), vA: r1(a.speedAbs), despl: [r1(b.pos.x - dx), r1(b.pos.z - dz)], alturaB: r1(maxH, 2), upMinB: r1(minUp, 2), latB: r1(vb) };
    };
    await go('T a 25 m/s: tiburon->medusa', 'tiburon', 'medusa', 25, 0, 0.3, 30, Math.PI / 2);
    await go('T a 25: rompeolas->ola', 'rompeolas', 'ola', 25, 0, 0.3, 30, Math.PI / 2);
    await go('T a 25: ola->rompeolas', 'ola', 'rompeolas', 25, 0, 0.3, 30, Math.PI / 2);
    await go('T a 40: sepulturero->heladero', 'sepulturero', 'heladero', 40, 0, 0.3, 30, Math.PI / 2);
    await go('alcance 30 vs 15', 'tiburon', 'sepulturero', 30, 15, 0.2, 15, 0);
    await go('frontal 28+28', 'tiburon', 'medusa', 28, 28, 0.3, 60, Math.PI);
    // volantazo lateral en paralelo
    ctx.vehicles.clear(); const a = await onPad(ctx, 'tiburon', 0, 0), b = await onPad(ctx, 'medusa', -3.2, 0.5); tick(ctx, 60); setV(a, 30); setV(b, 30); hold(a, { throttle: 0.7, steer: 1 }); hold(b, { throttle: 0.7 }); let m = 0; tick(ctx, 200, () => { m = Math.max(m, -b.velocity.x); });
    out['volantazo 30 m/s'] = { hpA: r1(a.hp, 2), hpB: r1(b.hp, 2), latB: r1(m), derivaB: r1(b.slipAngle * 57, 0), xB: r1(b.pos.x) };
    return out;
  },
  async jump(ctx) {
    const out = {}, R = ctx.RAPIER, { Y } = pad(ctx), a = 14 * Math.PI / 180, L = 5;
    const c0 = ctx.physics.createCollider(R.ColliderDesc.cuboid(4, 0.2, L).setTranslation(40, Y + Math.sin(a) * L - 0.2, 60).setRotation({ x: -Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) })); ctx.colliderInfo.set(c0.handle, { kind: 'ramp' });
    for (const id of IDS) { ctx.vehicles.clear(); const c = await onPad(ctx, id, 40, 20); tick(ctx, 60); setV(c, 28); hold(c, { throttle: 0.5 }); let mh = 0, air = 0, land = null, up = 1; const off = ctx.events.on('car:land', (e) => { land ??= e; }); tick(ctx, 480, () => { mh = Math.max(mh, c.pos.y - Y); air = Math.max(air, c.airTime); up = Math.min(up, c.up.y); }); off(); out[id] = `alto ${r1(mh, 2)}m vuelo ${r1(air, 2)}s caida ${r1(land?.speed ?? -1)} upMin ${r1(up, 2)} final ${r1(c.speedAbs)}m/s hp ${r1(c.hp, 2)} up ${r1(c.up.y, 2)}`; }
    ctx.colliderInfo.delete(c0.handle); ctx.physics.removeCollider(c0, true); return out;
  },
  async explosion(ctx) {
    const out = {};
    for (const id of IDS) { ctx.vehicles.clear(); const c = await onPad(ctx, id); tick(ctx, 60); hold(c, {}); let mh = 0, up = 1; const y = c.pos.y; ctx.events.emit('explosion', { position: { x: 2.5, y: c.pos.y + 0.3, z: 0.5 }, power: 1, car: null }); tick(ctx, 360, () => { mh = Math.max(mh, c.pos.y - y); up = Math.min(up, c.up.y); }); out[id] = `alto ${r1(mh, 2)} upMin ${r1(up, 2)} hp ${r1(c.hp, 2)}`; }
    return out;
  },
  async wreck(ctx) {
    ctx.vehicles.clear(); const c = await onPad(ctx, 'tiburon'), b = await onPad(ctx, 'ola', 4, 0); tick(ctx, 60); hold(c, {}); hold(b, {}); const ev = []; const offs = ['car:wrecked', 'explosion', 'car:part', 'car:glass', 'car:repaired'].map((k) => ctx.events.on(k, () => ev.push(k)));
    c.applyDamage(2, c.com, { x: 0, y: 0, z: -1 }, b); tick(ctx, 600); const st = { wrecked: c.wrecked, v: r1(c.speedAbs, 2), up: r1(c.up.y, 2), bolas: ctx.vehicles.debris.list.length, ruedasFuera: c.wheels.filter((w) => w.detached).length, hpB: r1(b.hp, 2) };
    c.repair(1); tick(ctx, 200); offs.forEach((f) => f()); const cnt = {}; ev.forEach((k) => (cnt[k] = (cnt[k] ?? 0) + 1));
    return { ...st, tras: { hp: c.hp, wrecked: c.wrecked, restos: ctx.vehicles.debris.list.length, ruedas: c.contacts, alt: r1(c.pos.y - 300, 3), deform: r1(Math.max(...c.dmg.deformer.items.map((it) => { const p = it.mesh.geometry.attributes.position.array; let m = 0; for (let i = 0; i < p.length; i++) m = Math.max(m, Math.abs(p[i] - it.t.rest[i])); return m; })), 4) }, eventos: cnt };
  },
  async water(ctx) { // al mar desde la playa a fondo
    ctx.vehicles.clear(); const x = 60, z = track.coastZ(x) - 22; const c = await ctx.vehicles.spawn('tiburon', { x, z, heading: 0, ai: false }); tick(ctx, 60); setV(c, 22); hold(c, { throttle: 1 }); let md = 0, t = -1, sp = 0; const o1 = ctx.events.on('car:splash', () => sp++), o2 = ctx.events.on('car:recovered', () => { if (t < 0) t = ctx.time.t - t0; }), t0 = ctx.time.t; tick(ctx, 1500, () => { md = Math.max(md, c.waterDepth); }); o1(); o2(); return { profundidadMax: r1(md, 2), recuperadoA: r1(t), salpicaduras: sp, lat: r1(c.trackPos.lat) };
  },
  /** 6 coches con IA; devuelve tiempos de vuelta y problemas. */
  async race(ctx, { laps = 2, max = 260, difficulty = 0.6, aggression = null, player = false, lunar = false, ids = IDS.slice(0, 6) } = {}) {
    const g0 = ctx.physics.gravity.y; if (lunar) ctx.physics.gravity = { x: 0, y: g0 * 0.33, z: 0 };
    ctx.vehicles.clear(); const cars = []; for (let i = 0; i < 6; i++) { const g = track.gridSlot(i), c = await ctx.vehicles.spawn(ids[(i + 1) % ids.length], { x: g.x, z: g.z, heading: g.heading }); c.ai.difficulty = difficulty; if (aggression != null) c.ai.aggression = aggression; cars.push(c); }
    if (player) { const c = cars[3]; c.isPlayer = true; c.autopilot = true; c.ai = null; ctx.vehicles.player = c; } let alJug = 0, delJug = 0, jugJ = 0, atk = 0; const fase = { detras: 0, allado: 0, delante: 0 }, gapP = [0, 0, 0], me = player ? cars[3] : null;
    const st = cars.map(() => ({ laps: [], rec: 0, top: 0, last: 0, off: 0 })), dur = {}; let imp = 0, big = 0; const where = [];
    const o1 = ctx.events.on('car:recovered', (e) => { st[cars.indexOf(e.car)].rec++; where.push(`${e.car.id}@${Math.round(e.car.trackPos.s)}`); }), o2 = ctx.events.on('impact', (e) => { dur[e.kind] = (dur[e.kind] ?? 0) + 1; if (me && e.otherCar && (e.car === me || e.otherCar === me) && !e.scrape) { const o = e.car === me ? e.otherCar : e.car; if (o.ai?.mode === 'attack' && o.ai.target === me) alJug++; else delJug++; jugJ = Math.max(jugJ, e.impulse); } if (!e.scrape) { imp++; if (e.impulse / e.car.def.mass * 1000 > 6) big++; } });
    const t0 = ctx.time.t, w0 = performance.now(); let steps = 0;
    tick(ctx, max * 120, () => { steps++; if (me && steps % 120 === 0) { let near = 0; for (const c of cars) if (c !== me && !c.wrecked && Math.abs(c.progress - me.progress) < 60) near++; gapP[Math.min(2, near)]++; for (const c of cars) if (c.ai?.mode === 'attack' && c.ai.target === me) { const d = c.progress - me.progress; fase[d < -5.5 ? 'detras' : d < 5.5 ? 'allado' : 'delante']++; } atk += cars.filter((c) => c.ai?.mode === 'attack').length; } let done = true; cars.forEach((c, i) => { const s = st[i], t = ctx.time.t - t0; s.top = Math.max(s.top, c.speed); if (c.trackPos.dist > c.trackPos.hw + 3) s.off += H; if (c.progress >= track.LENGTH * (s.laps.length + 1)) { s.laps.push(r1(t - s.last)); s.last = t; } if (s.laps.length < laps && !c.wrecked) done = false; }); return done ? false : undefined; });
    o1(); o2(); const ms = (performance.now() - w0) / steps;
    ctx.physics.gravity = { x: 0, y: g0, z: 0 };
    return { msPorPaso: r1(ms, 3), impactos: imp, fuertes: big, tipos: dur, recup: where.join(' '), jugador: me && { embestidasIA: alJug, otros: delJug, Jmax: r1(jugJ), fase, segCercaDe0_1_2rivales: gapP, atacando: r1(atk / (gapP[0] + gapP[1] + gapP[2]), 2) }, coches: cars.map((c, i) => `${c.id}: ${st[i].laps.join(' / ')} | punta ${r1(st[i].top)} | recup ${st[i].rec} | fuera ${r1(st[i].off)}s | hp ${r1(c.hp, 2)}${c.wrecked ? ' DESTROZADO' : ''} | prog ${Math.round(c.progress)}`) };
  },
  async trace(ctx, { id = 'medusa', from = 1340, to = 1480 } = {}) {
    ctx.vehicles.clear(); const p = track.sample(from - 150, 0), c = await ctx.vehicles.spawn(id, { x: p.x, y: p.y, z: p.z, heading: p.heading }); c.ai.difficulty = 1; tick(ctx, 30); setV(c, 30); const out = []; let n = 0; const { racingLine } = await import('/src/vehicle/ai/racingLine.js'), L = racingLine();
    tick(ctx, 120 * 30, () => { const s = c.trackPos.s; if (s > to) return false; if (s > from && n++ % 12 === 0) out.push(`s${Math.round(s)} lat${r1(c.trackPos.lat)} L${r1(L.latAt(s))} v${r1(c.speed)}/${r1(c.ai.profile.at(s))} st${r1(c.controls.steer, 2)} b${r1(c.controls.brake, 2)} off${r1(c.ai.off)} w${r1(c.angular.y, 2)} be${r1(c.slipAngle * 57)} ${c.ai.mode} con${c.contacts}`); }); return out;
  },
  /** Fuerza una excursion a la arena por cada par de huecos y cuenta golpes. */
  async beach(ctx, { ids = ['ola', 'heladero', 'tiburon'], n = 4, log = false } = {}) {
    const { beachRuns } = await import('/src/vehicle/ai/racingLine.js'), runs = beachRuns(ctx), out = { rutas: runs.length };
    for (const id of ids) for (let k = 0; k < n; k++) {
      const r = runs[Math.floor((k + 0.5) * runs.length / n)]; ctx.vehicles.clear(); const p = track.sample(r.s0 - 130, 0), c = await ctx.vehicles.spawn(id, { x: p.x, y: p.y, z: p.z, heading: p.heading }); c.ai.difficulty = 1; tick(ctx, 30); setV(c, 35); c.ai.runS = null; const hits = [], tr = []; let i = 0, n0 = 0, rec = 0;
      const o1 = ctx.events.on('impact', (e) => { if (e.kind !== 'ground') hits.push(`${e.kind}@d${Math.round(track.wrapS(c.trackPos.s - r.s0 + 200) - 200)}/${Math.round(r.len)} lat${r1(c.trackPos.lat)} v${r1(c.speed, 0)} J${r1(e.impulse, 1)}`); }), o2 = ctx.events.on('car:recovered', () => rec++);
      const t = tick(ctx, 120 * 30, () => { const d = track.wrapS(c.trackPos.s - r.s0 + 200) - 200; if (d > -90 && d < -80 && !i) { c.ai.runS = r; i = 1; } if (log && n0++ % 15 === 0) tr.push(`d${r1(d, 0)} lat${r1(c.trackPos.lat)} v${r1(c.speed, 0)} st${r1(c.controls.steer, 2)} be${r1(c.slipAngle * 57, 0)} y${r1(c.pos.y)}`); if (d > r.len + 40) return false; });
      o1(); o2(); (out[id] ??= []).push(`${Math.round(r.len)}m en ${r1(t)}s golpes: ${hits.join('; ') || 'ninguno'} recup ${rec} hp ${r1(c.hp, 2)}`, ...tr);
    }
    return out;
  },
  async solo(ctx, { ids = IDS, difficulty = 1 } = {}) {
    const out = {}; for (const id of ids) { ctx.vehicles.clear(); const g = track.gridSlot(0), c = await ctx.vehicles.spawn(id, { x: g.x, z: g.z, heading: g.heading }); c.ai.difficulty = difficulty; const laps = []; let last = 0, off = 0, rec = 0, top = 0, mx = 0; const log = []; let was = false; const o = ctx.events.on('car:recovered', () => { rec++; log.push('REC@' + Math.round(c.trackPos.s)); }), t0 = ctx.time.t; tick(ctx, 240 * 120, () => { top = Math.max(top, c.speed); top = Math.max(top, c.speed); const over = Math.abs(c.trackPos.lat) - c.trackPos.hw; const isOff = over > 0.3 && !c.ai.runS; if (isOff !== was) { was = isOff; log.push((isOff ? 'sale@' : 'entra@') + Math.round(c.trackPos.s) + ':' + r1(c.trackPos.lat) + ' v' + Math.round(c.speed)); } if (over > 0) off += H; mx = Math.max(mx, over); if (c.progress >= track.LENGTH * (laps.length + 1)) { laps.push(r1(ctx.time.t - t0 - last)); last = ctx.time.t - t0; if (laps.length === 2) return false; } }); o(); out[id] = `${laps.join(' / ')} s | punta ${r1(top)} | fuera ${r1(off)}s (max ${r1(mx)}m) | recup ${rec} | hp ${r1(c.hp, 2)} ${log.join(' ')}`; }
    return out;
  },
};

export async function run(ctx, names, opt) {
  const was = ctx.paused; ctx.paused = true; const out = {}; const g = ctx.game; ctx.game = undefined;
  try { for (const n of names) out[n] = await tests[n](ctx, opt); } finally { ctx.paused = was; ctx.game = g; }
  return out;
}
