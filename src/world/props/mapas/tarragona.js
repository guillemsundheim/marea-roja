// Composicion de Tarragona: orden de colocacion. Todas las partes reciben el kit (props/kit.js) y ctx.
// El suelo (solares, via, anfiteatro, muros junto a la calzada) lo define core/mapas/tarragona.js en LLOC.
import { createKit } from '../kit.js';

export function populate(ctx, parts) {
  const k = createKit(ctx, parts, { seed: 218 });
  k.portico(); k.salida({ lat: 19, ds: 30 });
  return { ...k.finish() };
}
