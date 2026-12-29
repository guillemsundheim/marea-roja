// Colisiones fijas del mundo. Suelo y calzada como mallas (identicas a lo que se ve); muros y quitamiedos como
// cadenas de cajas redondeadas SOLIDAS y solapadas: empujan hacia fuera y no tienen aristas donde enganchar.
import * as THREE from 'three';
import * as T from '../../core/track.js';
import { lerp, smoothstep } from '../../core/noise.js';
import { GROUPS } from '../../core/groups.js';
import { GUIDE, PORTAL_A, PORTAL_B, RAIL_LAT, VAULT, guideOff, railFlare, rails, tunnelDepth } from './layout.js';
import { TIP, WALL, wallFlare, wallTop, wallRuns } from './road.js';
import { BRIDGE } from './structures.js';

export function createPhysics(ctx, obra) {
  const { RAPIER: R, physics: W, colliderInfo } = ctx, body = W.createRigidBody(R.RigidBodyDesc.fixed()), fix = R.TriMeshFlags.FIX_INTERNAL_EDGES;
  const add = (desc, groups, info, friction = 0.8, rest = 0) => { const c = W.createCollider(desc.setCollisionGroups(groups).setFriction(friction).setRestitution(rest), body); colliderInfo.set(c.handle, info); return c; };
  const mesh = (pos, idx, kind, flags = fix) => add(R.ColliderDesc.trimesh(pos instanceof Float32Array ? pos : new Float32Array(pos), idx instanceof Uint32Array ? idx : new Uint32Array(idx), flags), GROUPS.world, { kind });
  /** Malla con solo los vertices que usa idx (la tabla de vertices del suelo es comun a todos los trozos). Lejos de la
   *  pista no hace falta corregir aristas internas, que es lo mas caro de construir. */
  let loc = null; const part = (pos, idx, kind, near) => {
    loc ??= new Int32Array(pos.length / 3); loc.fill(-1); const P = new Float32Array(idx.length * 3), I = new Uint32Array(idx.length); let n = 0;
    for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (loc[v] < 0) { P[n * 3] = pos[v * 3]; P[n * 3 + 1] = pos[v * 3 + 1]; P[n * 3 + 2] = pos[v * 3 + 2]; loc[v] = n++; } I[i] = loc[v]; } return mesh(P.slice(0, n * 3), I, kind, near ? fix : 0);
  };
  const q = new THREE.Quaternion(), m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Zz = new THREE.Vector3();
  /** Cadena de cajas con la cara interior en lat = face(s) (del lado side) entre alturas y0..y1 (alto: numero o funcion de s). */
  const teula = T.DEF.teules ?? 0; // m que se mete hacia fuera la punta de atras de cada caja, tapada por la anterior: a quien roza no lo frena ninguna junta
  function chain(a, b, side, face, y0, alto, thick, kind, step = 4, groups = GROUPS.rail) {
    const n = Math.max(1, Math.ceil((b - a) / step)), r = 0.06;
    for (let i = 0; i < n; i++) {
      const s0 = a + ((b - a) * i) / n, s1 = a + ((b - a) * (i + 1)) / n, A = T.sample(s0, side * (face(s0) + teula), {}), B = T.sample(s1, side * face(s1), {});
      Zz.set(B.x - A.x, B.y - A.y, B.z - A.z); const len = Zz.length(); Zz.divideScalar(len); Y.set(0, 1, 0); X.crossVectors(Y, Zz).normalize(); Y.crossVectors(Zz, X); q.setFromRotationMatrix(m.makeBasis(X, Y, Zz));
      // X = izquierda de la marcha: hacia fuera es -X si side > 0
      const y1 = typeof alto === 'function' ? alto((s0 + s1) / 2) : alto, off = (-side * thick) / 2, hy = (y1 - y0) / 2, cy = (y0 + y1) / 2;
      add(R.ColliderDesc.roundCuboid(thick / 2 - r, hy - r, len / 2 + 0.12, r).setTranslation((A.x + B.x) / 2 + X.x * off + Y.x * cy, (A.y + B.y) / 2 + X.y * off + Y.y * cy, (A.z + B.z) / 2 + X.z * off + Y.z * cy).setRotation(q), groups, { kind }, 0.12, 0.05);
    }
  }
  const hw = (s) => T.sample(s, 0, {}).hw;
  return {
    body, mesh, part, add, chain,
    /** Pretiles del puente de piedra; paredes, aletas y portadas del tunel revestido (structures.js). */
    pontTunel() {
      for (const side of [-1, 1]) {
        chain(BRIDGE.a, BRIDGE.b, side, (s) => hw(s) + BRIDGE.rail - 0.16, -0.2, 2.1, 1.0, 'rail', 4);
        chain(PORTAL_A - 1, PORTAL_B + 1, side, (s) => hw(s) + VAULT.half, -0.2, 3.4, 1.4, 'wall', 5);
        // aletas: la cara se cierra hacia la jamba para que un coche pegado al muro entre resbalando
        const wing = (s) => hw(s) + lerp(VAULT.half, 2.43, smoothstep(0.5, 9, -tunnelDepth(s)));
        chain(PORTAL_A - 17, PORTAL_A + 0.5, side, wing, -0.3, 2.6, 1.4, 'wall', 2.5); chain(PORTAL_B - 0.5, PORTAL_B + 17, side, wing, -0.3, 2.6, 1.4, 'wall', 2.5);
        // jambas de la portada
        for (const [s, d] of [[PORTAL_A, -1], [PORTAL_B, 1]]) { const p = T.sample(s + d * 0.3, side * (hw(s) + VAULT.half + 2.6), {}); q.setFromAxisAngle(Y.set(0, 1, 0), p.heading); add(R.ColliderDesc.roundCuboid(2.45, 4.9, 0.65, 0.12).setTranslation(p.x, p.y + 4.4, p.z).setRotation(q), GROUPS.rail, { kind: 'wall' }, 0.2, 0.05); }
      }
    },
    walls() {
      // en la montana el tope sube un palmo por encima de la chapa: a 45 grados nadie la salta, solo quien va de cara y lanzado. Por dentro de las
      // curvas con peralte el coche llega de morro hacia abajo y volcaria por encima: ahi, algo mas
      const tope = (r) => (s) => 1.12 + 0.6 * Math.max(0, T.sample(s, 0, {}).y - T.sample(s, r.side * hw(s), {}).y);
      for (const r of rails) chain(r.a + (r.fa?.[0] === 0 ? -0.1 : 0.5), r.b - (r.fb?.[0] === 0 ? -0.1 : 0.5), r.side, (s) => hw(s) + RAIL_LAT - 0.05 + railFlare(r, s), -0.3, T.LLOC ? tope(r) : 0.86, 0.5, 'rail', 3);
      if (obra) return obra.fisica(this, R, GROUPS);
      this.pontTunel();
      chain(GUIDE.a, GUIDE.b + 1, GUIDE.side, (s) => hw(s) + guideOff(s), -0.4, 1.15, 0.7, 'wall', 3);
      for (const [a, b] of wallRuns) {
        // puntas en rampa: grupo del mundo, para que tambien las ruedas suban por ellas
        for (const [e, d] of [[a, 1], [b, -1]]) for (let i = 0; i < 2; i++) { const pts = []; for (const k of [i, i + 1]) for (const l of [-1, 1]) for (const top of [0, 1]) { const s = e + (d * TIP * k) / 2, p = T.sample(s, hw(s) + WALL.lat + wallFlare(a, b, s) + l * (WALL.t / 2 + 0.06), {}); pts.push(p.x, p.y + (top ? 0.12 + wallTop(a, b, s) : -0.5), p.z); } add(R.ColliderDesc.convexHull(new Float32Array(pts)), GROUPS.world, { kind: 'wall' }, 0.15, 0.02); }
        chain(a + TIP, b - TIP, 1, (s) => hw(s) + WALL.lat + wallFlare(a, b, s) - WALL.t / 2 - 0.05, -0.5, 0.12 + WALL.h + 0.06, WALL.t + 0.15, 'wall', 2);
      }
    },
  };
}
