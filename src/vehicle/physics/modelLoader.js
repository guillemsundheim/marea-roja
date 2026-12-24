// Carga el modelo real (carModel.js, de otro agente) y, si no existe o falla, un sustituto de cajas con la misma interfaz.
import { carDef } from '../carDefs.js';
import { createBoxModel } from './boxModel.js';

let mods = {};
const warned = new Set();
try { mods = import.meta.glob('../carModel.js'); } catch { /* fuera de Vite (pruebas en node) */ }

export async function loadCarModel(ctx, id) {
  const load = mods['../carModel.js'];
  if (load && ctx.params?.get('cajas') === null) {
    try { const m = await (await load()).createCarModel(ctx, id); if (m?.root && m.wheels?.length === 4) return m; } catch (e) { if (!warned.has(id)) console.warn(`[vehicles] modelo de "${id}" no disponible, uso cajas:`, e?.message ?? e); warned.add(id); }
  }
  return createBoxModel(ctx, carDef(id));
}

