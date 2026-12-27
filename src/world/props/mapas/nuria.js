// Composicion de la vall de Nuria: orden de colocacion. Todas las partes reciben el kit (props/kit.js) y ctx.
// El suelo (solares, via, lago, pistas) lo define core/mapas/nuria.js en LLOC.
import { createKit } from '../kit.js';
import { santuari } from './nuria_santuari.js';
import { fites } from './nuria_fites.js';
import { poble } from './nuria_poble.js';
import { bosc, rampes } from './nuria_bosc.js';

export function populate(ctx, parts) {
  const k = createKit(ctx, parts, { seed: 1967 });
  rampes(k); k.portico(); k.salida({ lat: 15.4, ds: 30 }); // las gradas, al lado del lago: dejan ver el santuario. La primera, a 20 m de donde sale el atajo, que quien se abre no choque con el canto
  // parts: cada una en su fichero; fites devuelve el tren
  santuari(k, ctx); const via = fites(k, ctx); poble(k, ctx);
  bosc(k, ctx);
  return { ...k.finish(), tren: via?.fixedUpdate ? via : undefined };
}
