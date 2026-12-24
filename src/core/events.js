export class Events {
  #m = new Map();
  on(type, fn) { if (!this.#m.has(type)) this.#m.set(type, new Set()); this.#m.get(type).add(fn); return () => this.off(type, fn); }
  off(type, fn) { this.#m.get(type)?.delete(fn); }
  emit(type, data) { const s = this.#m.get(type); if (s) for (const fn of s) { try { fn(data); } catch (e) { console.error(`[evento ${type}]`, e); } } }
}
