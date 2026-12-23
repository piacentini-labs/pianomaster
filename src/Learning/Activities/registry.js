// PianoMaster — Registre commun des activités (2.1, fonctions pures, testées)
//
// Une seule déclaration par activité (jeu ou type d'exercice) : domaine pédagogique, compétence(s) démontrée(s) —
// reprises des règles EXISTANTES de evidence.js, jamais recopiées —, bande de niveau déduite de la compétence, mode de
// génération (modèle fixe, tirage, algorithme, règles validées). Le registre ne remplace aucun moteur : il RÉFÉRENCE
// les implémentations (games.js, generator.js) pour que la bibliothèque d'activités, les défis et les audits lisent la
// même information, et pour mesurer les trous du catalogue par domaine et par niveau (document 21 v2, § 2).

import { tx } from '../../Core/I18n/i18n.js';
import { GAMES } from '../Games/games.js';
import { EXERCISE_TYPES } from '../Exercises/generator.js';
import { gameRoundCompetency, exerciseCompetency } from '../Progression/evidence.js';
import { competencyOf, competencyLevel } from '../Progression/competencies.js';

/** Les huit domaines du catalogue (et deux catégories transversales). */
export const DOMAINS = Object.freeze({
  lecture: tx('Lecture des notes'), rythme: tx('Rythme'), oreille: tx('Oreille musicale'), technique: tx('Technique pianistique'),
  harmonie: tx('Gammes, arpèges et accords'), coordination: tx('Coordination des mains'), memoire: tx('Mémoire musicale'), 'lecture-vue': tx('Lecture à vue'),
  creation: tx('Création'), mixte: tx('Révision combinée'),
});
export const CORE_DOMAINS = ['lecture', 'rythme', 'oreille', 'technique', 'harmonie', 'coordination', 'memoire', 'lecture-vue'];
export const BANDS = Object.freeze({ debutant: tx('Débutant'), intermediaire: tx('Intermédiaire'), avance: tx('Avancé') });
/** Mode de génération (document 21 v2, § 3.1) : seul `regles` désigne un contenu vérifié par des règles avant affichage. */
export const GENERATION = Object.freeze({ modele: tx('modèle fixe transposé'), tirage: tx('tirage dans un ensemble fixe'), algorithme: tx('algorithme sans validation'), regles: tx('généré par règles et validé'), ecrit: tx('contenu écrit à la main') });

const GAME_DECL = {
  detective: ['lecture', 'tirage'], course: ['lecture', 'tirage'], puzzle: ['lecture', 'tirage'], motif: ['lecture', 'modele'], fugitives: ['lecture', 'tirage'],
  rythme: ['rythme', 'tirage'], chef: ['rythme', 'tirage'], tempo: ['rythme', 'tirage'],
  oreille: ['oreille', 'tirage'], erreurs: ['oreille', 'algorithme'], intervalles: ['oreille', 'tirage'],
  accords: ['harmonie', 'tirage'], gammes: ['harmonie', 'modele'], doigtes: ['technique', 'modele'],
  memoire: ['memoire', 'algorithme'], simon: ['memoire', 'tirage'], atelier: ['creation', 'tirage'],
  labyrinthe: ['mixte', 'tirage'], quiz: ['mixte', 'ecrit'], semaine: ['mixte', 'tirage'],
};
const EXERCISE_DECL = {
  scale: ['harmonie', 'modele'], arpeggio: ['harmonie', 'modele'], chords: ['harmonie', 'modele'], inversions: ['harmonie', 'modele'], diatonic: ['harmonie', 'modele'],
  progression: ['harmonie', 'modele'], intervals: ['harmonie', 'tirage'], fiveFinger: ['technique', 'modele'], hanon: ['technique', 'modele'],
  reading: ['lecture', 'tirage'], rhythm: ['rythme', 'tirage'], sight: ['lecture-vue', 'regles'], contrary: ['coordination', 'modele'], accompanied: ['coordination', 'algorithme'],
};

const bandOf = (level) => (level == null ? null : level <= 1 ? 'debutant' : level === 2 ? 'intermediaire' : 'avance');

/** Compétences démontrées par un jeu, à chaque niveau (règles de evidence.js, sur une manche type par niveau). */
function gameCompetencies(game) {
  const out = new Map();
  for (let level = 1; level <= 5; level++) {
    const rounds = game.mode === 'simon' ? [{ type: 'seq' }] : Array.from({ length: 6 }, (_, k) => game.round(level, () => (k + 0.5) / 6, k, {}));
    for (const r of rounds) { const c = gameRoundCompetency(game.id, level, r); if (c.competency) out.set(c.competency, c.capacity); }
  }
  return [...out].map(([id, capacity]) => ({ id, capacity }));
}

/** Toutes les activités déclarées : [{ id, kind, ref, title, domain, generation, competencies, bands }]. */
export function activities() {
  const list = [];
  for (const g of GAMES) {
    const [domain, generation] = GAME_DECL[g.id] || ['mixte', 'tirage'];
    const competencies = gameCompetencies(g);
    list.push({ id: `jeu:${g.id}`, kind: 'game', ref: g.id, title: g.title, domain, generation, competencies, bands: [...new Set(competencies.map((c) => bandOf(competencyLevel(competencyOf(c.id)))))].filter(Boolean) });
  }
  for (const t of EXERCISE_TYPES) {
    const [domain, generation] = EXERCISE_DECL[t.id] || ['technique', 'modele'];
    const variants = [{ type: t.id, hands: 'R' }, { type: t.id, hands: 'both' }, { type: t.id, level: 4 }, { type: t.id, scale: 'minor' }];
    const ids = new Map();
    for (const v of variants) { const c = exerciseCompetency(v); if (c.competency) ids.set(c.competency, c.capacity); }
    const competencies = [...ids].map(([id, capacity]) => ({ id, capacity }));
    list.push({ id: `exercice:${t.id}`, kind: 'exercise', ref: t.id, title: t.label, domain, generation, competencies, bands: [...new Set(competencies.map((c) => bandOf(competencyLevel(competencyOf(c.id)))))].filter(Boolean) });
  }
  return list;
}

/** Couverture du catalogue : nombre d'activités par domaine et par bande de niveau (les trous valent 0). */
export function coverage(list = activities()) {
  const out = {};
  for (const d of CORE_DOMAINS) out[d] = { debutant: 0, intermediaire: 0, avance: 0 };
  for (const a of list) for (const b of a.bands) if (out[a.domain]) out[a.domain][b]++;
  return out;
}
