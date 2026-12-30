// Tren que cruza la calzada: vagones como cuerpos cinematicos de Rapier, con horario, avisos a los pasos a nivel y una guarda para que
// nadie quede prensado ni salga volando. JS puro, sin nada que dibujar: eso lo hace el decorado del mapa con vagons[i].position/quaternion
// (origen a ras de carril en el centro del vagon, +Z hacia donde crece d; vagons[0] es el de delante en ese sentido).
import { GROUPS, BITS } from '../../core/groups.js';
import { wrapS } from '../../core/track.js';

const MUROS = ((0xffff << 16) | BITS.WORLD | BITS.RAIL) >>> 0;

/**
 * via.at(d) -> [x, y, z] del eje a d metros; pos(T) -> d del centro del tren en el instante T del horario.
 * reten(tren, h) -> true mientras deba esperar en la parada (el horario se para). salida(coche, vagon): que hacer con el prensado; sin ella, la grua.
 * mal: vida que quita la guarda; hondo: m de casco dentro del vagon que la disparan; tope: m/s que puede ganar un coche con el choque;
 * aparta: empuje de la cuña (m/s2) al que lleva `espera` s delante del morro.
 */
export function createTren(ctx, { via, pos, reten = null, largo = 13, hueco = 0.4, coches = 2, ancho = 2.6, alto = 3.3, bajo = 0.12, morro = 1.6, punta = 0.15, roce = 0.05, mal = 0.25, hondo = 0.14, tope = 5, aparta = 10, espera = 0.3, vMin = 0.5, salida = null } = {}) {
  const { THREE, RAPIER, physics } = ctx, V3 = THREE.Vector3, L = coches * largo + (coches - 1) * hueco;
  const tren = { T: 0, T0: 0, L, vel: 0, d: 0, parado: true, vagons: [], passos: [], prensados: 0 };
  const hw = ancho / 2, hl = largo / 2, up = new V3(0, 1, 0);
  for (let i = 0; i < coches; i++) {
    // casco convexo: caja con el morro en cuña (en planta) solo en los extremos del tren. De morro plano, los coches salian a 38 m/s
    const pts = [], fr = i === 0 ? morro : 0, bk = i === coches - 1 ? morro : 0, min = RAPIER.CoefficientCombineRule.Min;
    for (const y of [bajo, alto]) for (const s of [-1, 1]) pts.push(s * hw, y, hl - fr, s * (fr ? hw * punta : hw), y, hl, s * hw, y, -hl + bk, s * (bk ? hw * punta : hw), y, -hl);
    const body = physics.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const col = physics.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(pts)).setFriction(roce).setFrictionCombineRule(min).setRestitution(0).setRestitutionCombineRule(min).setCollisionGroups(GROUPS.tren), body);
    const v = { tren: true, i, body, col, vel: new V3(), velocity: null, position: new V3(), quaternion: new THREE.Quaternion(), forward: new V3(0, 0, 1), prevPos: new V3(), prevRot: new THREE.Quaternion(), pos: new V3(), rot: new THREE.Quaternion(), def: { width: ancho, length: largo, height: alto, mass: 26000 }, speed: 0, ghost: false, wrecked: false, off: 0 };
    v.velocity = v.vel; v.off = -(i * (largo + hueco)) + (L - largo) / 2; ctx.colliderInfo.set(col.handle, { kind: 'tren', vel: v.vel, vagon: v }); tren.vagons.push(v);
  }
  const m = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3(), q = new THREE.Quaternion(), l = new V3(), n = new V3();
  /** Pose de un vagon con el centro en d (dos bogies a 0.35 del largo). */
  function pose(v, d) {
    const b = largo * 0.35, p = via.at(d + b), r = via.at(d - b); Z.set(p[0] - r[0], p[1] - r[1], p[2] - r[2]).normalize(); X.crossVectors(up, Z).normalize(); Y.crossVectors(Z, X);
    v.pos.set((p[0] + r[0]) / 2, (p[1] + r[1]) / 2, (p[2] + r[2]) / 2); v.rot.setFromRotationMatrix(m.makeBasis(X, Y, Z)); v.forward.copy(Z);
  }
  /** Coloca de golpe (inicio de carrera, salto de horario): sin velocidad. */
  tren.place = (T) => {
    tren.T = T; tren.d = pos(T); tren.vel = 0; tren.parado = true;
    for (const v of tren.vagons) { pose(v, tren.d + v.off); v.body.setTranslation(v.pos, true); v.body.setRotation(v.rot, true); v.prevPos.copy(v.pos); v.prevRot.copy(v.rot); v.position.copy(v.pos); v.quaternion.copy(v.rot); v.vel.set(0, 0, 0); v.speed = 0; }
    avisa();
  };
  tren.fixedUpdate = (h) => {
    const quieto = tren.parado = !!reten?.(tren, h); if (!quieto) tren.T += h;
    const d = pos(tren.T); if (Math.abs(d - tren.d) > 40 * h + 0.01) { tren.place(tren.T); return; }
    tren.vel = (d - tren.d) / h; tren.d = d; avisa();
    for (const v of tren.vagons) { v.prevPos.copy(v.pos); v.prevRot.copy(v.rot); if (tren.vel) pose(v, d + v.off); v.vel.subVectors(v.pos, v.prevPos).divideScalar(h); v.speed = v.vel.length(); v.body.setNextKinematicTranslation(v.pos); v.body.setNextKinematicRotation(v.rot); }
    if (Math.abs(tren.vel) > vMin) for (const c of (ctx.vehicles?.list ?? [])) prensa(c, h);
    else for (const c of (ctx.vehicles?.list ?? [])) if (c.trenT > 0) prensa(c, h);
  };
  /** El tren no cede: antes de que el solver tenga que elegir entre el y un muro, se suelta al coche. Dos avisos: algo fijo justo
   *  delante en el sentido de la marcha, o el casco ya metido `hondo` metros en el vagon (coche contra coche contra muro). */
  const caja = new RAPIER.Cuboid(1, 0.3, 1), at = { x: 0, y: 0, z: 0 };
  function tapado(c, v) {
    const s = 0.3 / Math.max(v.speed, 0.1); caja.halfExtents.x = c.def.width / 2 - 0.12; caja.halfExtents.z = c.def.length / 2 - 0.12; at.x = c.com.x + v.vel.x * s; at.y = c.pos.y + 0.72; at.z = c.com.z + v.vel.z * s;
    return !!physics.intersectionWithShape(at, c.rot, caja, undefined, MUROS, undefined, c.body);
  }
  /** Cuanto se ha metido de verdad el casco en el vagon (m), segun los contactos del paso anterior. */
  function hundido(c, v) { let d = 0; for (const k of c.colliders) physics.contactPair(v.col, k, (o) => { for (let i = o.numContacts() - 1; i >= 0; i--) d = Math.min(d, o.contactDist(i)); }); return -d; }
  function prensa(c, h) {
    if (c.trenT > 0) { if ((c.trenT -= h) <= 0) { if (toca(c, 0.15)) c.trenT = 0.1; else { c.trenT = 0; if (!(c.ghostT > 0)) c.setGhost(false); } } return; }
    if (c.ghost) return; const v = toca(c, 0.06); if (!v) return; c.trenL = 0.35; // desde ahora y un rato, velocidad vigilada
    q.copy(v.rot).invert(); l.copy(c.com).sub(v.pos).applyQuaternion(q); const delante = l.z * Math.sign(tren.vel) > 0;
    // llevado por delante mas de `espera` s: la cuña lo echa hacia el lado que tenga mas cerca, para que no viaje hasta el tunel
    const enMorro = Math.abs(l.z) > hl - morro - 0.6 && delante; c.trenF = enMorro ? (c.trenF ?? 0) + h : 0;
    if (c.trenF > espera) { const k = (Math.sign(c.trenS = l.x * (c.trenS ?? l.x) < 0 && Math.abs(l.x) < 0.3 ? c.trenS : l.x) || 1) * c.def.mass * aparta * h; n.set(1, 0, 0).applyQuaternion(v.rot); c.body.applyImpulse({ x: n.x * k, y: 0, z: n.z * k }, true); }
    const por = delante && tapado(c, v) ? 'muro' : hundido(c, v) > hondo ? 'hondo' : null; if (por) suelta(c, v, por);
  }
  function suelta(c, v, por) {
    tren.prensados++; const by = c.lastHitBy && ctx.time.t - c.lastHitT < 3 ? c.lastHitBy : null; n.set(Math.sign(l.x) || 1, 0, 0).applyQuaternion(v.rot);
    c.applyDamage(mal, c.com.clone().addScaledVector(n, -c.def.width / 2), n.clone(), by); ctx.events.emit('tren:prensa', { car: c, by, por, position: c.com.clone() });
    c.setGhost(true); c.trenT = 0.4; c.body.setLinvel({ x: v.vel.x * 0.3, y: 0, z: v.vel.z * 0.3 }, true); c.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    if (!c.wrecked) { if (salida) salida(c, v); else c.recover(); }
  }
  /** Tras el paso: nadie sale del choque mucho mas deprisa de lo que entro (ni de lo que corre el tren). */
  tren.postPhysics = (h) => {
    for (const c of (ctx.vehicles?.list ?? [])) {
      if (!(c.trenL > 0)) { c.trenV = Math.hypot(c.velocity.x, c.velocity.z); continue; } c.trenL -= h;
      const v = c.body.linvel(), w = c.body.angvel(), sp = Math.hypot(v.x, v.z), max = Math.max(c.trenV ?? 0, Math.abs(tren.vel)) + tope, k = sp > max ? max / sp : 1, vy = Math.min(v.y, 4.5), wl = Math.hypot(w.x, w.y, w.z);
      if (k < 1 || vy < v.y) c.body.setLinvel({ x: v.x * k, y: vy, z: v.z * k }, true); if (wl > 5) c.body.setAngvel({ x: (w.x * 5) / wl, y: (w.y * 5) / wl, z: (w.z * 5) / wl }, true);
    }
  };
  /** Vagon cuya caja (con holgura g) toca la del coche: prueba por ejes en planta, suficiente para dos cajas de pie. */
  function toca(c, g) {
    for (const v of tren.vagons) {
      const dx = c.com.x - v.pos.x, dy = c.com.y - v.pos.y, dz = c.com.z - v.pos.z; if (dx * dx + dz * dz > (hl + 4.5) ** 2 || dy > alto + 0.8 || dy < -2) continue;
      Z.set(0, 0, 1).applyQuaternion(v.rot); X.set(1, 0, 0).applyQuaternion(v.rot); const cl = c.def.length / 2, cw = c.def.width / 2, F = c.forward, S = c.left; let sep = false;
      for (const [ax, ea] of [[X, hw], [Z, hl]]) { const r = cl * Math.abs(F.x * ax.x + F.z * ax.z) + cw * Math.abs(S.x * ax.x + S.z * ax.z); if (Math.abs(dx * ax.x + dz * ax.z) > ea + r + g) { sep = true; break; } }
      if (!sep) for (const [ax, ea] of [[F, cl], [S, cw]]) { const r = hl * Math.abs(Z.x * ax.x + Z.z * ax.z) + hw * Math.abs(X.x * ax.x + X.z * ax.z); if (Math.abs(dx * ax.x + dz * ax.z) > ea + r + g) { sep = true; break; } }
      if (!sep) return v;
    }
    return null;
  }
  tren.toca = toca;
  /** Horario de cada paso { s, half, d, calle }: se recorre un ciclo entero una vez y se guardan los tramos [entra, sale] en que el tren pisa la calzada. */
  tren.horario = (passos, ciclo, dt = 0.05) => {
    tren.ciclo = ciclo; tren.passos = passos;
    for (const p of passos) { p.tramos = []; let dins = null; for (let t = 0; t <= ciclo; t += dt) { const c = pos(t), on = c + L / 2 > p.d - p.calle && c - L / 2 < p.d + p.calle; if (on && dins === null) dins = t; if (!on && dins !== null) { p.tramos.push([dins, t]); dins = null; } } if (dins !== null) p.tramos.push([dins, ciclo]); }
    avisa();
  };
  /** tIn y tOut de cada paso: segundos hasta que el tren entra en la calzada y hasta que la deja (tIn <= 0: esta encima). 999: no se le espera. */
  function avisa() {
    if (!tren.passos.length) return; const t = ((tren.T % tren.ciclo) + tren.ciclo) % tren.ciclo;
    for (const p of tren.passos) { p.tIn = p.tOut = 999; if (!tren.parado) for (const [a, b] of p.tramos) for (const k of [0, tren.ciclo]) if (t < b + k && a + k - t < p.tIn) { p.tIn = a + k - t; p.tOut = b + k - t; } }
  }
  tren.interpolate = (a) => { for (const v of tren.vagons) { v.position.lerpVectors(v.prevPos, v.pos, a); v.quaternion.slerpQuaternions(v.prevRot, v.rot, a); } };
  tren.reset = () => { for (const c of ctx.vehicles?.list ?? []) { c.trenL = 0; if (c.trenT > 0) { c.trenT = 0; c.setGhost(false); } } tren.prensados = 0; tren.alEmpezar?.(); tren.place(tren.T0); };
  tren.dispose = () => { for (const v of tren.vagons) { ctx.colliderInfo.delete(v.col.handle); physics.removeRigidBody(v.body); } };
  return tren;
}

/** Tabla d(t) de un viaje de d0 a d1 con arranque y frenada suaves; v(d): m/s de crucero en cada punto. */
function viatge(d0, d1, v, acel = 1.15, dt = 0.05) {
  const M = Math.ceil(d1 - d0), sp = new Float32Array(M + 1); for (let i = 0; i <= M; i++) sp[i] = Math.min(v(d0 + i), Math.sqrt(2 * acel * Math.min(i, M - i) + 0.04));
  for (let i = 1; i <= M; i++) sp[i] = Math.min(sp[i], Math.sqrt(sp[i - 1] ** 2 + 2 * acel)); for (let i = M - 1; i >= 0; i--) sp[i] = Math.min(sp[i], Math.sqrt(sp[i + 1] ** 2 + 2 * acel));
  const D = [d0]; for (let d = 0; d < d1 - d0 - 0.02;) { const i = Math.min(M - 1, d | 0), u = d - i; d += (sp[i] + (sp[i + 1] - sp[i]) * u) * dt; D.push(Math.min(d1, d0 + d)); } D.push(d1);
  const dura = (D.length - 1) * dt; return { dura, at: (t) => { const f = Math.min(Math.max(t / dt, 0), D.length - 1), i = Math.min(f | 0, D.length - 2); return D[i] + (D[i + 1] - D[i]) * (f - i); } };
}

/** Segundos entre la llegada de quien juega al paso y la del tren, por turnos: con + se le gana por los pelos, con - toca frenar o ya ha pasado. */
const CITA = [1.6, -1.2, 3, -5.5, 0.6, -2.5, 2.2, -8];
/** Cremallera de Nuria: de la estacion al tunel del mirador y vuelta. Sale en su hora, pero en cada parada espera un poco a que quien juega
 *  este a punto de llegar al paso siguiente: asi se ven las caras en todas las carreras. Mismo pilotaje, mismo horario. */
export function trenNuria(ctx) {
  const L = ctx.track.LLOC, A = 98, B = L.viaBoca + 17, ESTACIO = 7, TUNEL = 3, SALE = 17.6; // SALE: s desde la cuenta atras; a la calzada llega unos 22 s despues del verde
  const V = viatge(A, B, (d) => (d < 300 ? 8.6 : 10.5)), T1 = ESTACIO + V.dura, T2 = T1 + TUNEL, ciclo = T2 + V.dura;
  const pos = (T) => { const t = ((T % ciclo) + ciclo) % ciclo; return t < ESTACIO ? A : t < T1 ? V.at(t - ESTACIO) : t < T2 ? B : V.at(ciclo - t); };
  const at = (d) => { const p = L.viaAt(d); return [p.x, p.y, p.z]; };
  // paradas: instante en que ya puede salir, paso que se encuentra primero y lo mas que espera
  const PAR = [{ t: ESTACIO, p: 0, max: 26 }, { t: T2, p: 1, max: 24 }]; let turno = 0, esperat = 0, previa = 0, ritme = 30;
  const reten = (tren, h) => {
    const me = ctx.vehicles?.player ?? ctx.vehicles?.list?.[0]; if (me && !me.frozen) ritme += (Math.min(45, Math.max(20, me.speedAbs)) - ritme) * Math.min(1, h / 7);
    if (previa > 0) { previa -= h; return true; }
    const t = ((tren.T % ciclo) + ciclo) % ciclo, q = PAR.find((x) => t < x.t && t + h >= x.t); if (!q) return false;
    if (me?.trackPos && (esperat += h) < q.max) {
      const p = tren.passos[q.p], ds = wrapS(p.s - p.half - me.trackPos.s), viaje = Math.min(...p.tramos.map(([a]) => (a - q.t + ciclo) % ciclo)); if (ds / ritme > viaje - CITA[turno % CITA.length]) return true;
    }
    esperat = 0; turno++; return false;
  };
  const tren = createTren(ctx, { via: { at }, pos, reten });
  tren.alEmpezar = () => { turno = 0; esperat = 1e3; previa = SALE; ritme = 30; }; // la primera salida no espera a nadie
  // la via cruza en diagonal: sesgo, m a lo largo de la carretera por cada m a la derecha; half, medio ancho del tren medido sobre el eje de la carretera
  const passos = L.PASSOS.map((p) => { const r = L.viaAt(p.d), c = ctx.track.sample(p.s), l = r.tx * c.tx + r.tz * c.tz, k = r.tx * c.rx + r.tz * c.rz, sn = Math.abs(k); return { s: p.s, d: p.d, half: 1.3 / sn + 0.5, sesgo: l / k, calle: (p.half + 0.6 + 1.3 * Math.abs(l)) / sn }; });
  tren.horario(passos, ciclo); tren.T0 = ESTACIO - 1 / 240; tren.estacio = A; tren.tunel = B; tren.alEmpezar(); tren.place(tren.T0);
  return tren;
}

/** Regional de la costa: tres coches entre la estacion de poniente y el tunel, sin pasos a nivel (la via va por alto). A la salida espera a
 *  que quien juega llegue al viaducto o al paseo para cruzarse con el; si no viene nadie, se va a su hora. En una sala no espera a nadie: va con el reloj comun, y todos lo ven en el mismo sitio. */
export function trenTarragona(ctx) {
  const L = ctx.track.LLOC, Z = ctx.track.ZONES, LARG = 17.2, HUEC = 0.46, MIG = 1.5 * LARG + HUEC, e = L.ESTACIO, A = Math.max(MIG + 4, e ? L.via(e.x, e.z).l : 0), B = L.viaBoca + MIG + 3, PARA = 9, TUNEL = 8;
  const V = viatge(A, B, () => 23, 0.8), T1 = PARA + V.dura, T2 = T1 + TUNEL, ciclo = T2 + V.dura;
  const pos = (T) => { const t = ((T % ciclo) + ciclo) % ciclo; return t < PARA ? A : t < T1 ? V.at(t - PARA) : t < T2 ? B : V.at(ciclo - t); }, at = (d) => { const p = L.viaAt(d); return [p.x, p.y, p.z]; };
  // paradas: instante en que ya puede salir, punto de la carretera donde se quiere el cruce, lo que tarda el tren en llegar alli y lo mas que espera
  const lp = L.via(ctx.track.sample(Z.puente[0] + 45, 0, {}).x, ctx.track.sample(Z.puente[0] + 45, 0, {}).z).l, fins = (l0, l) => { for (let t = 0; t < V.dura; t += 0.1) if (Math.abs(pos((l0 === A ? PARA : T2) + t) - l) < 3) return t; return V.dura; };
  const PAR = [{ t: PARA, s: Z.puente[0] + 20, v: fins(A, lp), max: 32 }, { t: T2, s: Z.paseo[0] + 60, v: fins(B, L.viaBoca - 330), max: 32 }]; let esperat = 0, previa = 0, ritme = 32;
  const VERD = 3.75, SORTIDA = 4.6; // s de horario entre T0 y el verde, los mismos que jugando solo; y s que da la sala entre el aviso y el verde: en ellos arranca de parado
  const reten = (tren, h) => {
    if (ctx.net?.cursa) { const t = ctx.net.marca(h), x = t === null ? 0 : Math.max(0, 1 + t / SORTIDA); tren.T = tren.T0 + VERD + (t > 0 ? t : (x * x - 1) * SORTIDA / 2) - h; return false; }
    const me = ctx.vehicles?.player ?? ctx.vehicles?.list?.[0]; if (me && !me.frozen) ritme += (Math.min(48, Math.max(22, me.speedAbs)) - ritme) * Math.min(1, h / 7);
    if (previa > 0) { previa -= h; return true; } const t = ((tren.T % ciclo) + ciclo) % ciclo, q = PAR.find((x) => t < x.t && t + h >= x.t); if (!q) return false;
    if (me?.trackPos && (esperat += h) < q.max && wrapS(q.s - me.trackPos.s) / ritme > q.v) return true;
    esperat = 0; return false;
  };
  const tren = createTren(ctx, { via: { at }, pos, reten, largo: LARG, hueco: HUEC, coches: 3, ancho: 2.94, alto: 3.9, bajo: 0.2, morro: 1.9, punta: 0.3 });
  tren.alEmpezar = () => { esperat = 1e3; previa = 0; ritme = 32; }; // en la parrilla el tren ya va hacia el paseo: pasa por encima de la salida
  tren.horario([], ciclo); tren.T0 = T2 + fins(B, L.viaBoca - 90); tren.estacio = A; tren.tunel = B; tren.alEmpezar(); tren.place(tren.T0);
  return tren;
}
