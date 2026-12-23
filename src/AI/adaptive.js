// PianoMaster — Coach › Adaptation du tempo et masquage progressif des noms de notes
// Règles simples, configurables et explicables : chaque décision est accompagnée de sa raison.
// Seuls les passages réellement joués comptent : un passage sans aucune note jouée n'est ni une réussite ni un échec.

import { tx } from '../Core/I18n/i18n.js';

export class AdaptiveTempo {
  /** cfg : { adaptRaiseAfter, adaptLowerAfter, adaptStep (%), adaptMin (%), adaptMax (%), adaptThreshold (%), adaptFailBelow (%) } */
  constructor(cfg = {}) {
    this.cfg = { adaptRaiseAfter: 3, adaptLowerAfter: 2, adaptStep: 5, adaptMin: 40, adaptMax: 100, adaptThreshold: 90, adaptFailBelow: 70, ...cfg };
    this.successes = 0;
    this.failures = 0;
  }

  /**
   * Résultat d'un passage (boucle, morceau entier). Retourne { action: 'raise' | 'lower' | null, speed, reason }.
   * `played` : nombre de notes réellement jouées ou attendues pendant le passage.
   */
  record({ accuracy, played }, speed) {
    const c = this.cfg;
    if (!played) return { action: null, speed, reason: tx('Aucune note jouée : passage non compté.') };
    if (accuracy >= c.adaptThreshold) {
      this.successes++;
      this.failures = 0;
      if (this.successes >= c.adaptRaiseAfter) {
        this.successes = 0;
        const next = Math.min(c.adaptMax / 100, Math.round((speed + c.adaptStep / 100) * 100) / 100);
        if (next > speed + 1e-6) return { action: 'raise', speed: next, reason: tx`${c.adaptRaiseAfter} passages réussis à ${c.adaptThreshold} % ou plus : vitesse portée à ${Math.round(next * 100)} %.` };
        return { action: null, speed, reason: tx`Vitesse maximale réglée atteinte (${c.adaptMax} %).` };
      }
      return { action: null, speed, reason: tx`Réussi (${Math.round(accuracy)} %) : ${this.successes} / ${c.adaptRaiseAfter} avant d'accélérer.` };
    }
    if (accuracy < c.adaptFailBelow) {
      this.failures++;
      this.successes = 0;
      if (this.failures >= c.adaptLowerAfter) {
        this.failures = 0;
        const next = Math.max(c.adaptMin / 100, Math.round((speed - c.adaptStep / 100) * 100) / 100);
        if (next < speed - 1e-6) return { action: 'lower', speed: next, reason: tx`${c.adaptLowerAfter} passages sous ${c.adaptFailBelow} % : vitesse réduite à ${Math.round(next * 100)} % pour consolider.` };
        return { action: null, speed, reason: tx`Vitesse minimale réglée atteinte (${c.adaptMin} %).` };
      }
      return { action: null, speed, reason: tx`Difficile (${Math.round(accuracy)} %) : ${this.failures} / ${c.adaptLowerAfter} avant de ralentir.` };
    }
    // entre les deux seuils : on consolide sans changer la vitesse
    this.successes = 0;
    this.failures = 0;
    return { action: null, speed, reason: tx`${Math.round(accuracy)} % : on consolide à cette vitesse.` };
  }
}

/**
 * Masquage progressif des noms de notes selon la progression sur le morceau (0–100) :
 * jusqu'à 20 % tous les noms sont visibles ; au-delà, une part croissante est masquée ; à 80 % et plus, aucun nom.
 * Retourne la proportion de noms masqués (0 à 1).
 */
export function nameFadeLevel(progress) {
  const p = Number(progress) || 0;
  return Math.max(0, Math.min(1, (p - 20) / 60));
}

/** Choix déterministe (stable d'une image à l'autre) des notes dont le nom reste visible. */
export function nameVisible(note, level) {
  if (level <= 0) return true;
  if (level >= 1) return false;
  const h = ((note.id ?? 0) * 2654435761) >>> 0;
  return (h % 100) / 100 >= level;
}
