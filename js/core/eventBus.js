/** Barramento de eventos pub/sub mínimo. */
export class EventBus {
  constructor() { this.handlers = new Map(); }
  /** @param {string} evt @param {(payload:any)=>void} fn @returns {()=>void} unsubscribe */
  on(evt, fn) {
    if (!this.handlers.has(evt)) this.handlers.set(evt, new Set());
    this.handlers.get(evt).add(fn);
    return () => this.handlers.get(evt)?.delete(fn);
  }
  emit(evt, payload) {
    this.handlers.get(evt)?.forEach((fn) => {
      try { fn(payload); } catch (err) { console.error(`[eventBus] ${evt}`, err); }
    });
  }
}
export const bus = new EventBus();
