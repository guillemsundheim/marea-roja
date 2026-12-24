// Suelo de respaldo cuando no hay modulo terrain (?mods=vehicles o pruebas en node): alturas analiticas + cinta de calzada + pretiles.
import * as track from '../../core/track.js';
import { GROUPS } from '../../core/groups.js';

export function buildFallbackWorld(ctx, visible = typeof document !== 'undefined') {
  const { RAPIER, physics, THREE } = ctx, B = track.BOUNDS;
  const flags = RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES;
  const add = (verts, idx, kind, color, groups = GROUPS.world) => {
    const v = new Float32Array(verts), i = new Uint32Array(idx);
    const c = physics.createCollider(RAPIER.ColliderDesc.trimesh(v, i, flags).setCollisionGroups(groups).setFriction(0.8));
    ctx.colliderInfo.set(c.handle, { kind });
    if (!visible) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setIndex(new THREE.BufferAttribute(i, 1)); g.computeVertexNormals();
    ctx.scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide })));
  };
  // terreno
  const st = 4, nx = Math.floor((B.maxX - B.minX) / st) + 1, nz = Math.floor((B.maxZ - B.minZ) / st) + 1, V = [], I = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = B.minX + i * st, z = B.minZ + j * st, p = track.project(x, z), h = track.heightAt(x, z);
    const under = p.dist < p.hw + 8 && !track.inRange(p.s, track.ZONES.puente); V.push(x, under ? Math.min(h, p.y - 0.4) : h, z); // hundido bajo la cinta para que no asome
  }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; I.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
  add(V, I, 'ground', '#c9ab78');
  // calzada con peralte y arcen que baja hasta el terreno
  const n = Math.round(track.LENGTH / 2), rv = [], ri = [], o = {};
  const inOpen = (s) => ['paseo', 'pueblo'].some((k) => track.inRange(s, track.ZONES[k])) && !track.inRange(s, track.ZONES.puente, 20);
  for (let k = 0; k < n; k++) {
    const s = (k * track.LENGTH) / n;
    track.sample(s, 0, o);
    for (const l of [-o.hw - 9, -o.hw - 2, -o.hw, 0, o.hw, o.hw + 2, o.hw + 9]) { const p = track.sample(s, l); rv.push(p.x, Math.abs(l) > o.hw + 5 ? p.y - 0.5 : p.y, p.z); }
    const a = k * 7, b = ((k + 1) % n) * 7;
    for (let q = 0; q < 6; q++) ri.push(a + q, b + q, a + q + 1, a + q + 1, b + q, b + q + 1);
  }
  add(rv, ri, 'road', '#55565c');
  // pretil a ambos lados fuera de las zonas abiertas
  for (const side of [-1, 1]) {
    const wv = [], wi = [];
    for (let k = 0; k <= n; k++) {
      const s = (k * track.LENGTH) / n; track.sample(s, 0, o); const p = track.sample(s, side * (o.hw + 2.2));
      wv.push(p.x, p.y - 0.6, p.z, p.x, p.y + 1.1, p.z);
      if (k < n && !inOpen(s)) { const a = k * 2; side > 0 ? wi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : wi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    add(wv, wi, 'rail', '#d8d4cc', GROUPS.rail);
  }
}
