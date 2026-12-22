// PianoMaster — Droits d'accès aux fonctions (préparation d'une éventuelle offre future, DÉSACTIVÉE)
//
// Point unique où une fonction pourra, un jour, dépendre d'une formule. Aujourd'hui :
//   - MONETIZATION.enabled = false : aucune formule payante, aucun paiement, aucune connexion à un service de paiement,
//     aucune donnée bancaire ; canUse() répond « oui » pour toute fonction ;
//   - chaque fonction est déclarée « gratuite » ; une fonction qui n'existe pas encore est marquée `planned` et n'est
//     jamais présentée comme disponible ;
//   - activer une formule demandera une décision explicite de l'éditeur et une modification de ce fichier (pas de réglage
//     caché, pas d'activation à distance).

export const MONETIZATION = Object.freeze({ enabled: false });

/** Formules envisageables (libellés seulement ; aucune n'est en vente). */
export const PLANS = Object.freeze({
  free: { label: 'Gratuit', description: 'Toutes les fonctions actuelles de PianoMaster.' },
  plus: { label: 'Formule future (non proposée)', description: 'Réservée à d\'éventuels contenus supplémentaires, jamais aux fonctions existantes.' },
});

/**
 * Fonctions déclarées. `plan` : formule qui les donnerait si une offre était activée ; `planned` : pas encore construite.
 * Toutes les fonctions existantes sont et restent dans la formule gratuite.
 */
export const FEATURES = Object.freeze({
  'cours.guide': { label: 'Cours guidés et illustrations', plan: 'free' },
  'cours.voix': { label: 'Voix du professeur (synthèse du système)', plan: 'free' },
  'cours.voix-ia': { label: 'Voix du professeur plus naturelle (IA)', plan: 'plus', planned: true },
  'pratique.pas-a-pas': { label: 'Gammes et accords pas à pas', plan: 'free' },
  'enfant.missions': { label: 'Missions du mode enfant', plan: 'free' },
  'jeux': { label: 'Jeux musicaux', plan: 'free' },
  'bibliotheque': { label: 'Bibliothèque et import de morceaux', plan: 'free' },
  'midi': { label: 'Clavier MIDI', plan: 'free' },
  'instruments.synthese': { label: 'Instruments synthétisés', plan: 'free' },
  'instruments.echantillons': { label: 'Banques de sons échantillonnés', plan: 'plus', planned: true },
  'enregistrement': { label: 'Enregistrement audio et vidéo', plan: 'free' },
  'statistiques': { label: 'Progression et statistiques', plan: 'free' },
});

/** La fonction est-elle utilisable ? Offre désactivée : toujours oui pour une fonction existante. */
export function canUse(featureId, { entitlements = ['free'], monetization = MONETIZATION } = {}) {
  const f = FEATURES[featureId];
  if (!f || f.planned) return false; // inconnue ou pas encore construite : jamais présentée comme disponible
  if (!monetization.enabled) return true;
  return f.plan === 'free' || entitlements.includes(f.plan);
}

/** État lisible d'une fonction (page d'offres future, aide). */
export function featureStatus(featureId) {
  const f = FEATURES[featureId];
  if (!f) return { known: false };
  return { known: true, label: f.label, available: canUse(featureId), planned: Boolean(f.planned), plan: PLANS[f.plan]?.label || f.plan };
}
