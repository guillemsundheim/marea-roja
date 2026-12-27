// Garaje al aire libre: el coche elegido, en 3D real, aparcado en el paseo con el mar detrás.
import { carDef } from '../vehicle/carDefs.js';
import { JOC } from '../core/mapas/joc.js';

export function createShowroom(ctx, game) {
  const { THREE, track: T } = ctx, cache = new Map(), base = new THREE.Vector3(), quat = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  let current = null, want = null, spin = 0, drop = 0;
  const spot = () => {
    // el mapa puede traer su sitio: { x, z, giro del coche }
    const g = JOC.garaje; if (g) return { x: g.x, y: ctx.terrain?.surfaceHeight?.(g.x, g.z) ?? T.project(g.x, g.z).y, z: g.z, heading: g.giro + 3.54 };
    // un hueco despejado del paseo, del lado del mar
    const obs = ctx.props?.obstacles ?? []; let best = null, bd = -1;
    for (let s = T.START_S + 40; s < T.START_S + 380; s += 6) {
      const c = T.sample(s, 0), p = T.sample(s, c.hw + 3.6); let d = 14;
      for (const o of obs) d = Math.min(d, Math.hypot(o.x - p.x, o.z - p.z) - o.r);
      if (d > bd + 0.5) { bd = d; best = { ...p, y: Math.max(p.y, T.heightAt(p.x, p.z)) }; }
    }
    return best;
  };
  // altura real del suelo bajo el coche: la calzada y las aceras son obra, por encima del terreno
  const suelo = (g) => {
    const R = ctx.RAPIER, W = ctx.physics; if (!R || !W) return g.y + 0.02;
    const cast = () => W.castRay(new R.Ray({ x: g.x, y: g.y + 1.2, z: g.z }, { x: 0, y: -1, z: 0 }), 4, true, R.QueryFilterFlags.EXCLUDE_DYNAMIC);
    let h = cast(); if (!h) { const dt = W.timestep; W.timestep = 1e-6; W.step(); W.timestep = dt; h = cast(); } // recien cargada la pagina, los rayos no ven nada hasta el primer paso
    return h ? g.y + 1.2 - h.timeOfImpact : g.y + 0.02;
  };
  let place = null; const tomba = new THREE.Quaternion(), N = new THREE.Vector3();
  /** En una falda (garaje.falda), el coche se tumba con ella: si no, le cuelgan dos ruedas. */
  const ladera = (g) => { const h = (x, z) => ctx.terrain?.surfaceHeight?.(x, z) ?? T.heightAt(x, z), d = 1.4; return N.set(h(g.x - d, g.z) - h(g.x + d, g.z), 2 * d, h(g.x, g.z - d) - h(g.x, g.z + d)).normalize(); };
  const target = { isShowroom: true, position: base, quaternion: quat, velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, 1), speed: 0, speedKmh: 0, airTime: 0, def: null, model: null, wheels: [], controls: {}, hp: 1, damage: {} };

  async function load(id) {
    if (cache.has(id)) return cache.get(id);
    const job = (async () => {
      const m = await (await import('../vehicle/physics/modelLoader.js')).loadCarModel(ctx, id); m.root.visible = false; ctx.scene.add(m.root); ctx.render?.registerObject?.(m.root); return m;
    })();
    cache.set(id, job); job.catch(() => cache.delete(id)); return job;
  }
  const show = async (id) => {
    want = id; if (!place && (place = spot())) place.y = suelo(place);
    if (place) { base.set(place.x, place.y, place.z); quat.setFromAxisAngle(UP, place.heading - 3.54); if (JOC.garaje?.falda) quat.premultiply(tomba.setFromUnitVectors(UP, ladera(place))); target.forward.set(0, 0, 1).applyQuaternion(quat); }
    target.def = carDef(id); if (ctx.camRig) { ctx.camRig.target = target; if (!current) ctx.camRig.cut?.(); }
    try {
      const m = await load(id); if (want !== id) return;
      if (current && current !== m) current.root.visible = false;
      current = m; target.model = m; m.root.visible = true; drop = 0.55; paint(); m.setHeadlights?.(true);
    } catch (e) { console.warn('[garaje] sin modelo 3D para', id, e?.message ?? e); if (want !== id) return; if (current) { current.root.visible = false; current = null; } setTimeout(() => { if (want === id && !current && game.state === 'garage') show(id); }, 4000); } // un hueco vacio hasta que vuelva la red
  };
  const paint = () => { if (!current) return; const p = game.paintOf(want); current.setPaint?.(p[0], p[1]); };
  return {
    show, paint, target,
    hide() { want = null; if (current) current.root.visible = false; current = null; },
    update(dt) {
      if (game.state !== 'garage') { if (current && game.state !== 'garage' && !game.loading) this.hide(); return; }
      if (!current) return;
      spin += dt; if (drop > 0) drop = Math.max(0, drop - dt * 1.6);
      // cae con un botecito al cambiar de coche
      const b = drop > 0 ? Math.abs(Math.sin((drop / 0.55) * Math.PI * 1.5)) * (drop / 0.55) * 0.5 : 0;
      current.root.position.set(base.x, base.y + b, base.z); current.root.quaternion.copy(quat);
      if (!ctx.camRig) { const a = place.heading + 0.4 + Math.sin(spin * 0.12) * 0.5, d = 7.2; ctx.camera.position.set(base.x - Math.sin(a) * d, base.y + 1.7, base.z - Math.cos(a) * d); ctx.camera.lookAt(base.x, base.y + 0.7, base.z); }
    },
  };
}
