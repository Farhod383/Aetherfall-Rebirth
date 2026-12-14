// Tiny publish/subscribe bus so systems stay decoupled
// (combat -> quests, inventory -> UI, etc.).
export class EventBus {
  constructor() { this.handlers = {}; }
  on(evt, fn) {
    (this.handlers[evt] ||= []).push(fn);
    return () => this.off(evt, fn);
  }
  off(evt, fn) {
    const a = this.handlers[evt];
    if (!a) return;
    const i = a.indexOf(fn);
    if (i >= 0) a.splice(i, 1);
  }
  emit(evt, ...args) {
    const a = this.handlers[evt];
    if (a) for (const fn of [...a]) fn(...args);
  }
}
export const bus = new EventBus();
