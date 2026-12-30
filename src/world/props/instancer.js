// Instancias por celdas con recorte y nivel de detalle en CPU. Un InstancedMesh por pieza y nivel: el bufer se rellena
// copiando bloques contiguos de las celdas visibles, y solo cuando cambia el conjunto de bloques.
import * as THREE from 'three';
import { MOVIL } from '../../core/device.js';

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _f = new THREE.Frustum(), _v = new THREE.Vector3(), _pm = new THREE.Matrix4();
const ZERO = new Float32Array(16);

/** Distancias por tipo: [cambio a LOD1, corte, corte de sombra, cambio a LOD2 si el modelo lo tiene]. */
export const RANGE = {
  default: [45, 260, 70],
  palm_a: [70, 1400, 170], palm_e: [70, 1400, 170], palm_b: [38, 1400, 150], palm_c: [42, 1400, 150], palm_d: [36, 700, 110], pine_a: [60, 1300, 150], pine_b: [60, 1300, 150], cypress: [60, 1100, 140],
  oleander: [45, 420, 80], bouga: [45, 420, 80], bush: [40, 380, 60], bouga_wall: [40, 300, 60], bouga_wall2: [40, 300, 60], bouga_wall3: [40, 300, 60], flowerbox: [26, 240, 0], geranium: [22, 130, 20], pot: [22, 150, 25], pot_wall: [1e9, 90, 0], planter: [30, 220, 50],
  grass_dune: [26, 150, 0], grass_dry: [26, 130, 0], agave: [28, 260, 45], agave_flor: [35, 420, 70], opuntia: [32, 300, 60], rock_a: [40, 420, 70], rock_b: [40, 420, 70], rock_c: [40, 420, 70],
  parasol: [34, 480, 90], parasol_closed: [30, 300, 60], parasol_brezo: [34, 480, 90], parasol_big: [34, 420, 80], sunbed: [30, 300, 50], towel: [24, 260, 0], beach_chair: [26, 200, 40], cooler: [22, 170, 25], ball: [20, 160, 25], ring: [22, 200, 25], flamingo: [25, 260, 40],
  sandcastle: [22, 170, 25], bucket: [18, 90, 0], surfboard: [25, 260, 40], surfrack: [30, 320, 50], windbreak: [40, 320, 50], pedalo: [32, 420, 60], lifeguard: [60, 900, 140], shower: [30, 260, 45], footwalk: [28, 260, 0], volley: [1e9, 260, 60], flagpole: [40, 500, 90], flagpole_half: [40, 500, 90], pancarta: [35, 260, 0],
  table: [24, 200, 40], chair: [22, 170, 35], stool: [20, 150, 30], chiringuito: [80, 1000, 160], rowboat: [40, 500, 70], boat_wreck: [60, 700, 100], buoy: [40, 500, 0], bottle_crate: [15, 90, 15],
  lamp: [48, 600, 110], lamp_wall: [30, 220, 40], bench: [26, 260, 45], bin: [24, 230, 40], billboard: [90, 1100, 160], busstop: [45, 420, 80], kiosk: [45, 520, 90], bollard: [30, 220, 35], flagbanner: [40, 400, 70], trafficlight: [40, 320, 60], cone: [24, 230, 35], tires: [32, 420, 60], jersey: [1e9, 420, 60],
  fence: [30, 320, 50], roadblock: [32, 320, 50], barrel: [30, 340, 50], barrel_blue: [30, 340, 50], crate: [28, 320, 50], plank: [1e9, 90, 30], pallet: [1e9, 180, 30], hay: [40, 320, 50], speaker: [40, 320, 60], phone: [40, 320, 60], gantry: [120, 1300, 160], grandstand: [45, 900, 140], car_wreck: [45, 480, 70], van_wreck: [45, 480, 70],
  ramp_wood: [50, 600, 80], ramp_metal: [50, 600, 80], ramp_big: [80, 900, 120], arch_street: [90, 1000, 140], lighthouse: [180, 3000, 200], sg_esglesia: [170, 3000, 260], sg_maricel: [150, 3000, 260], sg_escala: [70, 900, 160], sg_fanal: [40, 600, 110], sg_ajuntament: [90, 1500, 160], sg_ermita: [90, 3000, 160], sg_cano: [30, 260, 45], sg_monument: [45, 420, 80], sg_sirena: [40, 320, 60], sailboat: [120, 2000, 0], bulb: [1e9, 320, 0],
  p_plain: [1e9, 1500, 200], roofsign: [150, 1500, 160], shopsign: [40, 400, 60], tank: [50, 600, 80], antenna: [45, 260, 50], chimney: [50, 700, 80], ac: [30, 170, 35], laundry: [40, 300, 60], awning: [50, 700, 110], awning_shop: [50, 600, 100], shutter: [38, 500, 70], shutter_v: [38, 500, 70],
  b_rail: [55, 700, 130], b_glass: [55, 1200, 130], b_solid: [55, 1500, 130], b_village: [45, 420, 90],
};
for (const k of 'abcdef') RANGE['crowd_' + k] = [16, 330, 0];
for (const k of ['p_win', 'p_door', 'p_glass', 'p_shop', 'p_entrance', 'p_arch', 'p_village', 'p_grille', 'p_vdoor', 'p_garage']) RANGE[k] = [58, 1500, 180];

// monte de Montserrat: arboles sueltos cerca de la carretera y rodales (alzinar) en las laderas; el tercer nivel es una copa de 35 triangulos
Object.assign(RANGE, {
  alzina_a: [24, 900, 70, 150], alzina_b: [26, 900, 75, 150], alzinar: [44, 2600, 60, 190], pi_a: [34, 1300, 95, 190], pi_b: [30, 1200, 85, 170], xiprer: [34, 1300, 100, 160],
  boix: [26, 210, 45], romani: [24, 140, 0], bruc: [24, 140, 0], tronc: [30, 200, 45], xebro: [70, 420, 60], xebro_i: [70, 420, 60], fita_bp: [35, 200, 40], retol_parc: [70, 420, 70],
});
for (const k of ['monestir', 'cova', 'pobles', 'cecilia', 'miquel']) RANGE['retol_' + k] = [70, 420, 60];

/** Movil: modelo lejano mucho antes, lo menudo se corta pronto y solo da sombra lo que de verdad la echa de menos, dentro de la unica cascada. */
const BIG = /^(p_|b_|mt_|nu_|tg_|lighthouse|gantry|sg_(esg|mar|esc|aju|erm))/, TREE = /^(palm_|pine|cypress|alzina|pi_|xiprer|avet)/, CASTS = /^(ta_(cotxe|furgo|moto|fanal|via_fanal|estendard|columna|carpa|tenda|bandera|candelabre|banc)|palm_|pine|cypress|mt_|nu_|tg_|alzina|pi_|xiprer|avet|lamp$|sg_|parasol|sunbed|gantry|grandstand|tires|awning|b_|p_village|p_win|p_door|kiosk|lifeguard|chiringuito|billboard)/;
const APART = /^palm_[bc]$/, LASTS = /^(arch_street|bouga_wall|agave_flor|geranium)/; // el modelo lejano de esas palmeras se nota mucho; lo otro son pocos y se les ve aparecer
function lightRange(name, [lod, cut, shadow, lod2], radius) {
  if (lod2) return [lod * (name[0] === 'a' ? 0.55 : 0.35), /^(alzinar|avetar)$/.test(name) ? 800 : name[0] === 'a' ? 360 : 560, shadow && 26, lod2 * 0.84]; // monte: tres niveles; la copa de 47 triangulos se ve de papel a menos de 100 m
  return [lod > 1e8 ? lod : /^[pb]_/.test(name) ? 14 : lod * (APART.test(name) ? 0.45 : 0.22), BIG.test(name) ? Math.min(cut, 700) : TREE.test(name) ? 380 : LASTS.test(name) ? Math.min(cut * 0.65, 600) : radius < 1 ? Math.min(cut * 0.25, 70) : Math.min(cut * 0.4, 260), shadow && CASTS.test(name) ? 30 : 0];
}

class Kind {
  constructor(name, model, assets, root) {
    this.name = name; this.range = RANGE[name] ?? RANGE.default; this.total = 0; this.dyn = []; this.lods = []; this.dynN = 0;
    this.radius = 0;
    for (const p of model[0]) { p.geometry.computeBoundingSphere(); const b = p.geometry.boundingSphere; this.radius = Math.max(this.radius, b.center.length() + b.radius); }
    if (MOVIL) this.range = lightRange(name, this.range, this.radius);
    this.make = (cap) => {
      const near = model.length > 1 && this.range[0] < 1e8 ? model : [model[0]], doble = near.length > 2 && this.range[2] > 0; // monte: el arbol de cerca da en las cascadas lejanas la sombra de su modelo medio
      this.lods = near.map((parts, l) => {
        const matrix = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16).setUsage(THREE.DynamicDrawUsage), tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
        const lod = { matrix, tint, n: 0, nS: 0, nN: 0, sig: -1, blocks: [], near: [], mid: [], meshes: [], cap, tris: 0 };
        for (const { geometry, mat } of parts) {
          const g = geometry.clone(); for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]); g.setIndex(geometry.index); g.setAttribute('aTint', tint);
          const m = new THREE.InstancedMesh(g, assets.materials[mat], 0); m.instanceMatrix = matrix; m.count = 1; m.frustumCulled = false; m.matrixAutoUpdate = false; m.name = `${name}@${l}`;
          m.castShadow = this.range[2] > 0 && mat !== 'W'; m.receiveShadow = true;
          // el pase de sombras solo dibuja los bloques cercanos: las instancias van ordenadas [cerca | con sombra | resto]
          m.onBeforeShadow = (_, __, ___, sc) => { const w = sc.right; m.count = w < 22 ? lod.nN : doble && l === 0 ? 0 : (w > 70 && this.radius < 1.6) || (w > 200 && this.radius < 4.5) ? 0 : lod.nS; }; // lo menudo no proyecta en las cascadas lejanas
          m.onAfterShadow = () => { m.count = lod.n; }; if (assets.depth[mat]) m.customDepthMaterial = assets.depth[mat];
          lod.tris += geometry.index.count / 3; lod.meshes.push(m); root.add(m);
        }
        lod.ombra = doble && l === 0 ? near[1].filter((p) => p.mat !== 'W').map(({ geometry, mat }) => { // solo existe en el pase de sombras: a la vista cuenta cero
          const g = geometry.clone(); for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]); g.setIndex(geometry.index); g.setAttribute('aTint', tint);
          const m = new THREE.InstancedMesh(g, assets.materials[mat], 0); m.instanceMatrix = matrix; m.count = 0; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = true; m.name = `${name}@ombra`;
          m.onBeforeShadow = (_, __, ___, sc) => { m.count = sc.right < 22 ? 0 : lod.nS; }; m.onAfterShadow = () => { m.count = 0; }; if (assets.depth[mat]) m.customDepthMaterial = assets.depth[mat]; root.add(m); return m;
        }) : [];
        return lod;
      });
    };
  }
}

export class Field {
  constructor(assets, cellSize = 26) { this.assets = assets; this.kinds = new Map(); this.cells = new Map(); this.size = cellSize; this.root = new THREE.Group(); this.root.name = 'props'; this.stats = { draws: 0, tris: 0, instances: 0 }; this.sun = new THREE.Vector3(0, 1, 0); }
  kind(name) {
    let k = this.kinds.get(name); if (k) return k;
    const model = this.assets.models[name]; if (!model) { console.error('[props] modelo desconocido', name); return null; }
    this.kinds.set(name, (k = new Kind(name, model, this.assets, this.root))); return k;
  }
  /** Añade una instancia. o: { ry, rx, rz, s | [sx,sy,sz], tint, a, cell, q, cae: [dy/dx, dy/dz] }. cae inclina la base con la ladera sin tumbar nada. Devuelve su asa. */
  add(name, x, y, z, o = {}) {
    const k = this.kind(name); if (!k) return null;
    const key = o.cell ?? `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`; let c = this.cells.get(key);
    if (!c) this.cells.set(key, (c = { key, min: new THREE.Vector3(1e9, 1e9, 1e9), max: new THREE.Vector3(-1e9, -1e9, -1e9), map: new Map(), blocks: [], lod: 0, vis: false }));
    let b = c.map.get(k); if (!b) { c.map.set(k, (b = { kind: k, m: [], t: [], n: 0, cell: c, id: 0 })); c.blocks.push(b); }
    if (o.q) _q.copy(o.q); else _q.setFromEuler(_e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ'));
    const s = o.s ?? 1; if (Array.isArray(s)) _s.fromArray(s); else _s.setScalar(s);
    _m.compose(_p.set(x, y, z), _q, _s); if (o.cae) { const e = _m.elements; for (let i = 0; i < 12; i += 4) e[i + 1] += e[i] * o.cae[0] + e[i + 2] * o.cae[1]; } b.m.push(..._m.elements);
    if (o.tint) _c.set(o.tint); else _c.setRGB(1, 1, 1); b.t.push(_c.r, _c.g, _c.b, o.a ?? 1);
    const r = k.radius * Math.max(_s.x, _s.y, _s.z); c.min.min(_v.set(x - r, y - r * 0.5, z - r)); c.max.max(_v.set(x + r, y + r, z + r)); k.total++;
    return { block: b, i: b.n++ };
  }
  build() {
    let id = 1;
    for (const c of this.cells.values()) {
      c.center = c.min.clone().add(c.max).multiplyScalar(0.5); c.radius = c.min.distanceTo(c.max) / 2; c.h = c.max.y - c.min.y; c.far = Math.max(...c.blocks.map((b) => b.kind.range[1]));
      for (const b of c.blocks) { b.m = new Float32Array(b.m); b.t = new Float32Array(b.t); b.id = id++; b.rev = 0; }
    }
    for (const k of this.kinds.values()) k.make(k.total + Math.max(24, k.dyn.length + 8) + (k.name === 'plank' ? 80 : 0)); // las sillas del telesilla pasan de 24 sueltas
    this.list = [...this.cells.values()];
  }
  matrixOf(h, out) { return out.fromArray(h.block.m, h.i * 16); }
  tintOf(h) { return h.block.t.slice(h.i * 4, h.i * 4 + 4); }
  hide(h) { if (!h) return; (h.saved ??= h.block.m.slice(h.i * 16, h.i * 16 + 16)); h.block.m.set(ZERO, h.i * 16); h.block.rev++; }
  show(h) { if (h?.saved) { h.block.m.set(h.saved, h.i * 16); h.block.rev++; } }
  /** Instancia suelta que se mueve cada fotograma: { m: Float32Array(16), t: [r,g,b,a], fixed }. */
  addDynamic(name, d) { const k = this.kind(name); if (!k) return null; d.kind = k; k.dyn.push(d); k.dynDirty = true; return d; }
  removeDynamic(d) { const a = d.kind.dyn, i = a.indexOf(d); if (i >= 0) { a.splice(i, 1); d.kind.dynDirty = true; } }

  update(camera) {
    this.frame = (this.frame ?? 0) + 1;
    const cp = camera.position; _f.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, _v2inv(camera)));
    const zoom = Math.max(0.35, Math.min(1.2, Math.tan((camera.fov * Math.PI) / 360) / 0.6)), planes = _f.planes, sun = this.sun;
    for (const k of this.kinds.values()) for (const l of k.lods) { l.blocks.length = l.near.length = l.mid.length = 0; l.hash = 0; }
    for (const c of this.list) {
      const dx = c.center.x - cp.x, dy = c.center.y - cp.y, dz = c.center.z - cp.z, dist = Math.max(0, Math.sqrt(dx * dx + dy * dy + dz * dz) - c.radius * 0.72) * zoom;
      if (dist > c.far) continue; // nada de esta celda llega tan lejos
      let inside = true, near = false;
      for (let i = 0; i < 6 && inside; i++) if (planes[i].distanceToPoint(c.center) < -c.radius) inside = false;
      if (!inside) { // fuera de cuadro pero su sombra puede entrar: se prueba la capsula hacia donde cae
        if (dist > 130) continue; const L = Math.min(60, c.h / Math.max(0.15, sun.y)); near = true;
        for (let i = 0; i < 6 && near; i++) { const n = planes[i].normal, d0 = planes[i].distanceToPoint(c.center), d1 = d0 - L * (n.x * sun.x + n.y * sun.y + n.z * sun.z); if (Math.max(d0, d1) < -c.radius) near = false; }
        if (!near) continue;
      }
      for (const b of c.blocks) {
        const k = b.kind, r = k.range; if (dist > r[1] || (near && dist > r[2])) continue;
        const n = k.lods.length, l = k.lods[dist <= r[0] || n < 2 ? 0 : n > 2 && dist > r[3] ? 2 : 1]; const q = dist < 34 ? 0 : dist <= r[2] ? 1 : 2; (q === 0 ? l.near : q === 1 ? l.mid : l.blocks).push(b); l.hash = (l.hash + Math.imul(b.id * 3 + q + 1, 2654435761) + b.rev * 104729) | 0;
      }
    }
    let draws = 0, tris = 0, inst = 0;
    for (const k of this.kinds.values()) {
      const moving = k.dynDirty || (k.dyn.length > 0 && this.frame % 20 === 0); k.dynDirty = false;
      for (let li = 0; li < k.lods.length; li++) {
        const l = k.lods[li];
        if (l.sig !== l.hash || moving) {
          l.sig = l.hash; const M = l.matrix.array, T = l.tint.array; let o = 0;
          for (const b of l.near) { M.set(b.m, o * 16); T.set(b.t, o * 4); o += b.n; }
          for (const d of k.dyn) {
            const x = d.m[12] - cp.x, y = d.m[13] - cp.y, z = d.m[14] - cp.z, q = Math.sqrt(x * x + y * y + z * z) * zoom; if (q > k.range[1] || o >= l.cap) continue;
            if ((k.lods.length > 1 && q > k.range[0] ? (k.lods.length > 2 && q > k.range[3] ? 2 : 1) : 0) === li) { M.set(d.m, o * 16); T.set(d.t, o * 4); o++; }
          }
          l.nN = o;
          for (const b of l.mid) { M.set(b.m, o * 16); T.set(b.t, o * 4); o += b.n; } l.nS = o;
          for (const b of l.blocks) { M.set(b.m, o * 16); T.set(b.t, o * 4); o += b.n; }
          l.n = o;
          if (o) { l.matrix.clearUpdateRanges(); l.matrix.addUpdateRange(0, o * 16); l.matrix.needsUpdate = true; l.tint.clearUpdateRanges(); l.tint.addUpdateRange(0, o * 4); l.tint.needsUpdate = true; }
          for (const m of l.meshes) { m.count = o; m.visible = o > 0; } for (const m of l.ombra) m.visible = o > 0;
        }
        if (l.n) { draws += l.meshes.length; tris += l.n * l.tris; inst += l.n; }
      }
    }
    this.stats.draws = draws; this.stats.tris = tris; this.stats.instances = inst;
  }
}
const _inv = new THREE.Matrix4();
const _v2inv = (camera) => _inv.copy(camera.matrixWorld).invert();

// ------------------------------------------------------------------ geometria estatica fusionada con el material uber
export class GeoBuilder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.d = []; this.t = []; this.i = []; this.R = [1, 0, 0, 1]; this.o = [0, 0, 0]; }
  frame(x, y, z, ry) { const c = Math.cos(ry), s = Math.sin(ry); this.R = [c, s, -s, c]; this.o = [x, y, z]; return this; }
  _v(x, y, z, nx, ny, nz, u, v, layer, col, ao, tint, em) {
    const [a, b, c, d] = this.R, o = this.o; this.p.push(o[0] + a * x + b * z, o[1] + y, o[2] + c * x + d * z); this.n.push(a * nx + b * nz, ny, c * nx + d * nz); this.u.push(u, v);
    this.c.push(Math.pow(col[0], 1 / 2.2), Math.pow(col[1], 1 / 2.2), Math.pow(col[2], 1 / 2.2), ao); this.d.push(layer, tint, Math.min(255, em * 16), 0); this.t.push(1, 1, 1, 1);
  }
  /** Cuadrilatero antihorario visto desde fuera, uv en metros/tile. */
  quad(a, b, c, d, layer, tile, col = [1, 1, 1], { ao = [1, 1, 1, 1], em = 0, uv } = {}) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const U = Math.hypot(ux, uy, uz) / tile, V = Math.hypot(vx, vy, vz) / tile, k = this.p.length / 3, q = uv ?? [[0, 0], [U, 0], [U, V], [0, V]];
    [a, b, c, d].forEach((P, i) => this._v(P[0], P[1], P[2], nx, ny, nz, q[i][0], q[i][1], layer, col, ao[i], 0, em)); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a, b, c, layer, tile, col = [1, 1, 1], two = false) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1, k = this.p.length / 3;
    [a, b, c].forEach((P) => this._v(P[0], P[1], P[2], nx / l, ny / l, nz / l, P[0] / tile, P[1] / tile, layer, col, 1, 0, 0)); this.i.push(k, k + 1, k + 2); if (two) this.tri(a, c, b, layer, tile, col);
  }
  box(cx, cy, cz, sx, sy, sz, layer, tile, col = [1, 1, 1], faces = 'xXzZY', aoLow = 1) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, k = { ao: [aoLow, aoLow, 1, 1] };
    if (faces.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], layer, tile, col, k); if (faces.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], layer, tile, col, k);
    if (faces.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], layer, tile, col, k); if (faces.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], layer, tile, col, k);
    if (faces.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], layer, tile, col); if (faces.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], layer, tile, col);
  }
  /** Cable entre dos puntos de mundo con flecha `sag`. Llama a at(x,y,z,i) en cada paso. */
  cable(a, b, sag, r, layer, col, n = 10, at) {
    this.R = [1, 0, 0, 1]; this.o = [0, 0, 0]; let prev = null; const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, sx = (-dz / l) * r, sz = (dx / l) * r;
    for (let i = 0; i <= n; i++) {
      const t = i / n, P = [a[0] + dx * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + dz * t]; at?.(P[0], P[1], P[2], i);
      if (prev) { const q = (o, w, h) => [o[0] + sx * w, o[1] + r * h, o[2] + sz * w]; this.quad(q(prev, 1, -0.6), q(P, 1, -0.6), q(P, 0, 1), q(prev, 0, 1), layer, 1, col); this.quad(q(prev, 0, 1), q(P, 0, 1), q(P, -1, -0.6), q(prev, -1, -0.6), layer, 1, col); this.quad(q(prev, -1, -0.6), q(P, -1, -0.6), q(P, 1, -0.6), q(prev, 1, -0.6), layer, 1, col); }
      prev = P;
    }
  }
  build(material) {
    if (!this.i.length) return null; const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2));
    g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(this.c, (v) => Math.min(255, v * 255 + 0.5)), 4, true)); g.setAttribute('_data', new THREE.BufferAttribute(Uint8Array.from(this.d), 4)); g.setAttribute('aTint', new THREE.BufferAttribute(Uint8Array.from(this.t, (v) => v * 255), 4, true));
    g.setIndex(this.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
  }
}
