// PianoMaster — Événements
// Émetteur minimal : les modules communiquent par événements, sans dépendre du fonctionnement interne des autres.

export class Emitter {
  constructor() {
    this.listeners = new Map();
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
    return () => this.off(event, fn);
  }

  off(event, fn) {
    this.listeners.get(event)?.delete(fn);
  }

  emit(event, payload) {
    for (const fn of [...(this.listeners.get(event) || [])]) {
      try {
        fn(payload);
      } catch (error) {
        console.error(`Erreur dans l'écouteur « ${event} »`, error);
      }
    }
  }
}
