// PianoMaster — Droits d'accès aux fonctions (préparation d'une éventuelle offre future, DÉSACTIVÉE)
//
// Point unique où une fonction pourra, un jour, dépendre d'une formule. Aujourd'hui :
//   - MONETIZATION.enabled = false : aucune formule payante, aucun paiement, aucune connexion à un service de paiement,
//     aucune donnée bancaire ; canUse() répond « oui » pour toute fonction ;
//   - chaque fonction est déclarée « gratuite » ; une fonction qui n'existe pas encore est marquée `planned` et n'est
//     jamais présentée comme disponible ;
//   - activer une formule demandera une décision explicite de l'éditeur et une modification de ce fichier (pas de réglage
//     caché, pas d'activation à distance).

import { tx } from '../I18n/i18n.js';

export const MONETIZATION = Object.freeze({ enabled: false });

/** Formules envisageables (libellés seulement ; aucune n'est en vente). */
export const PLANS = Object.freeze({
  free: { label: tx('Gratuit'), description: tx('Toutes les fonctions actuelles de PianoMaster.') },
  plus: { label: tx('Formule future (non proposée)'), description: tx('Réservée à d\'éventuels contenus supplémentaires, jamais aux fonctions existantes.') },
});

/**
 * Fonctions déclarées. `plan` : formule qui les donnerait si une offre était activée ; `planned` : pas encore construite.
 * Toutes les fonctions existantes sont et restent dans la formule gratuite.
 */
export const FEATURES = Object.freeze({
  'cours.guide': { label: tx('Cours guidés et illustrations'), plan: 'free' },
  'cours.voix': { label: tx('Voix du professeur (synthèse du système)'), plan: 'free' },
  'cours.voix-ia': { label: tx('Voix du professeur plus naturelle (IA)'), plan: 'plus', planned: true },
  'pratique.pas-a-pas': { label: tx('Gammes et accords pas à pas'), plan: 'free' },
  'enfant.missions': { label: tx('Missions du mode enfant'), plan: 'free' },
  'jeux': { label: tx('Jeux musicaux'), plan: 'free' },
  'bibliotheque': { label: tx('Bibliothèque et import de morceaux'), plan: 'free' },
  'midi': { label: tx('Clavier MIDI'), plan: 'free' },
  'instruments.synthese': { label: tx('Instruments synthétisés'), plan: 'free' },
  'instruments.echantillons': { label: tx('Banques de sons échantillonnés'), plan: 'plus', planned: true },
  'enregistrement': { label: tx('Enregistrement audio et vidéo'), plan: 'free' },
  'statistiques': { label: tx('Progression et statistiques'), plan: 'free' },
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
