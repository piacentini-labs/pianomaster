// PianoMaster — Historique de navigation (2.0, sans dépendance au DOM : testé en Node)
//
// Avant la 2.0, chaque page codait en dur sa destination « Retour » : le lecteur renvoyait toujours vers la
// Bibliothèque (ou Exercices, ou le Parcours) quelle que soit la page d'origine. Ouvrir un morceau depuis « Continuer »
// sur l'Accueil puis faire « Retour » menait donc à la Bibliothèque.
// Règles 2.0 :
//   - chaque navigation empile la page quittée (avec ses paramètres : défi, leçon, passage d'examen…) ;
//   - « Retour » revient à la page réellement précédente, avec son contexte ; à défaut, à une page de repli ;
//   - une navigation « en remplacement » (nouvelle variante, épreuve suivante, bilan d'une activité terminée) n'empile
//     rien : « Retour » ne fait pas recommencer une activité déjà terminée ;
//   - deux entrées identiques consécutives ne sont pas empilées ; la pile est bornée.

export const sameEntry = (a, b) => Boolean(a && b) && a.route === b.route && JSON.stringify(a.params || {}) === JSON.stringify(b.params || {});

export class NavHistory {
  constructor(max = 50) {
    this.stack = [];
    this.max = max;
  }

  get size() { return this.stack.length; }

  /** Empile la page quittée (sauf si identique au sommet). */
  push(entry) {
    if (!entry?.route) return;
    if (sameEntry(this.stack[this.stack.length - 1], entry)) return;
    this.stack.push({ route: entry.route, params: entry.params || {} });
    if (this.stack.length > this.max) this.stack.shift();
  }

  /** Page précédente (retirée de la pile), en sautant celles identiques à la page courante. */
  pop(current = null) {
    let e = this.stack.pop() || null;
    while (e && current && sameEntry(e, current)) e = this.stack.pop() || null;
    return e;
  }

  peek() { return this.stack[this.stack.length - 1] || null; }

  clear() { this.stack = []; }
}

/**
 * Décide de l'effet d'une navigation sur l'historique : 'push' (cas général), 'none' (retour, ou remplacement).
 * `from` : page courante ({ route, params }) ; `opts` : { replace, back }.
 */
export function historyAction(from, opts = {}) {
  if (!from?.route) return 'none';
  if (opts.back || opts.replace) return 'none';
  return 'push';
}
