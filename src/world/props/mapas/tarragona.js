// Composicion de Tarragona: orden de colocacion. Todas las partes reciben el kit (props/kit.js) y ctx.
// El suelo (solares, via, anfiteatro, muros junto a la calzada) lo define core/mapas/tarragona.js en LLOC.
import { DEF } from '../../../core/track.js';
import { need } from '../../../core/need.js';
import { createKit } from '../kit.js';
// cada parte en su fichero, si ya existe, y solo si se juega aqui: props.js importa los cuatro mapas y estas partes leen LLOC y amplian SOLID al cargarse
const FITXERS = import.meta.glob('./tarragona_{via,fites,ciutat,carrers}.js'), PARTS = DEF.obra === 'tarragona' ? Object.fromEntries(await Promise.all(Object.entries(FITXERS).map(async ([f, load]) => [f, await need(load)]))) : {}, part = (n, q = n) => PARTS[`./tarragona_${n}.js`]?.[q];

export function populate(ctx, parts) {
  const k = createKit(ctx, parts, { seed: 218 });
  const L = ctx.track.LLOC, boca = (s, lat) => { const p = ctx.track.sample(k.wrap(s), lat, {}); return (L.drecera(p.x, p.z)?.d ?? 99) < 2.5; };
  part('carrers', 'rampes')?.(k); k.portico(); k.salida({ lat: -16.6, ds: 40, buit: boca }); // gradas al lado de la via: dejan ver el mar y no tapan el anfiteatro
  let tren; for (const n of ['via', 'fites', 'ciutat', 'carrers']) { const o = part(n)?.(k, ctx); if (o?.fixedUpdate) tren = o; } // via devuelve el tren
  return { ...k.finish(), tren };
}
