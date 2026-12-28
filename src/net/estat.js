// La foto de un coche que viaja por la red: 56 bytes; detras va lo que se cuenta de zombis y bidones (horda.js). Si cambia, sube VERSIO en sala/versio.js.
export const N = 56; const F = { destrossat: 1, fantasma: 2, quiet: 4, aire: 8 }, cs = (v, k) => Math.max(-32767, Math.min(32767, Math.round(v * k))), u8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
export function empaqueta(car, t, cursa) {
  const b = new ArrayBuffer(N), d = new DataView(b), { pos: p, rot: q, velocity: v, angular: w, controls: c } = car;
  d.setUint8(0, cursa & 255); d.setUint8(2, (car.salts ?? 0) & 255); // el byte 1 es el sitio: lo pone la sala
  d.setUint8(3, (car.wrecked ? F.destrossat : 0) | (car.ghost ? F.fantasma : 0) | (car.frozen ? F.quiet : 0) | (car.contacts ? 0 : F.aire)); d.setFloat64(4, t, true);
  d.setFloat32(12, p.x, true); d.setFloat32(16, p.y, true); d.setFloat32(20, p.z, true);
  ['x', 'y', 'z', 'w'].forEach((k, i) => d.setInt16(24 + i * 2, cs(q[k], 32767), true));
  ['x', 'y', 'z'].forEach((k, i) => { d.setInt16(32 + i * 2, cs(v[k], 200), true); d.setInt16(38 + i * 2, cs(w[k], 2000), true); });
  d.setUint8(44, u8(c.throttle)); d.setUint8(45, u8(c.brake)); d.setInt8(46, Math.round(Math.max(-1, Math.min(1, c.steer)) * 127)); d.setUint8(47, u8(c.handbrake)); d.setUint8(48, u8(c.nitro)); d.setUint8(49, u8(car.nitro)); d.setUint16(50, Math.round(car.hp * 65535), true);
  d.setUint8(52, u8(car.damage.engine)); d.setUint8(53, (car.race?.passed ?? 0) & 255);
  d.setUint8(54, car.wrecked && car.per ? (car.per.lloc ?? -1) + 1 : 0); // quien lo ha destrozado: su sitio + 1
  return b;
}
export function desempaqueta(b) {
  if (b.byteLength < N) return null; const d = new DataView(b), f = d.getUint8(3), i = (o, k) => d.getInt16(o, true) / k, g = (o) => d.getFloat32(o, true);
  const s = { cursa: d.getUint8(0), lloc: d.getUint8(1), salts: d.getUint8(2), destrossat: !!(f & F.destrossat), fantasma: !!(f & F.fantasma), quiet: !!(f & F.quiet), aire: !!(f & F.aire), t: d.getFloat64(4, true),
    p: { x: g(12), y: g(16), z: g(20) }, q: { x: i(24, 32767), y: i(26, 32767), z: i(28, 32767), w: i(30, 32767) }, v: { x: i(32, 200), y: i(34, 200), z: i(36, 200) }, w: { x: i(38, 2000), y: i(40, 2000), z: i(42, 2000) },
    c: { throttle: d.getUint8(44) / 255, brake: d.getUint8(45) / 255, steer: d.getInt8(46) / 127, handbrake: d.getUint8(47) / 255, nitro: d.getUint8(48) / 255 }, nitro: d.getUint8(49) / 255, hp: d.getUint16(50, true) / 65535, motor: d.getUint8(52) / 255, passat: d.getUint8(53), per: d.getUint8(54) - 1 };
  return Number.isFinite(s.t) && Math.hypot(s.p.x, s.p.y, s.p.z) < 1e4 ? s : null;
}
