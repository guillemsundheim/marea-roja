// Carga el modelo real (carModel.js). En desarrollo, si no existe o falla, un sustituto de cajas con la misma interfaz; en la
// version publicada nunca se ven las cajas: si no hay manera de traerlo, lanza el error y quien lo pidio lo cuenta.
import { need } from '../../core/need.js';
import { carDef } from '../carDefs.js';
import { createBoxModel } from './boxModel.js';

let mods = {};
const warned = new Set();
try { mods = import.meta.glob('../carModel.js'); } catch { /* fuera de Vite (pruebas en node) */ }

export async function loadCarModel(ctx, id) {
  const load = mods['../carModel.js'];
  if (load && ctx.params?.get('cajas') === null) {
    try { const m = await (await need(load)).createCarModel(ctx, id); if (m?.root && m.wheels?.length === 4) return m; } catch (e) { if (import.meta.env?.PROD) throw e; if (!warned.has(id)) console.warn(`[vehicles] modelo de "${id}" no disponible, uso cajas:`, e?.message ?? e); warned.add(id); }
  }
  return createBoxModel(ctx, carDef(id));
}

