// PianoMaster — Compétences PRÉVUES pour les niveaux intermédiaire et avancé (2.1, données vérifiées par les tests)
//
// La carte des compétences (competencies.js) s'arrête au niveau 3 et ne contient aucune compétence avancée. Ce module
// liste ce qu'il faudrait ajouter, avec les prérequis (compétences EXISTANTES) et ce qui manque pour les ouvrir. Une
// compétence prévue n'est JAMAIS proposée à l'élève ni comptée : elle n'entre dans la carte qu'avec son contenu
// pédagogique, ses activités et ses critères de validation (règle vérifiée par `advanced-plan.test`).

import { tx } from '../../Core/I18n/i18n.js';

export const PLAN_STATUS = Object.freeze({ prevue: tx('prévue : contenu, activités et critères à créer') });

export const PLANNED_COMPETENCIES = Object.freeze([
  { id: 'intervalles-clavier', title: tx('Trouver et jouer un intervalle au clavier'), capacity: 'play', level: 1, domain: 'harmonie', prerequisites: ['notes-clavier', 'intervalles-entendre'], missing: tx('relier le jeu des intervalles (niveaux 4–5) et l\'exercice « intervalles » ; critères : 80 % du premier coup sur deux jours') },
  { id: 'cadences-entendre', title: tx('Reconnaître à l\'écoute une cadence parfaite, plagale ou rompue'), capacity: 'hear', level: 3, domain: 'oreille', prerequisites: ['accords-entendre'], missing: tx('leçon, générateur d\'enchaînements à l\'écoute, critères') },
  { id: 'pedale-jouer', title: tx('Changer la pédale de résonance en mesure (pédale syncopée)'), capacity: 'play', level: 3, domain: 'technique', prerequisites: ['melodie-accompagnee'], missing: tx('mesure de la pédale (clavier MIDI avec pédale seulement), leçon, critères') },
  { id: 'gammes-deux-mains-toutes', title: tx('Gammes majeures et mineures dans toutes les tonalités, deux mains'), capacity: 'play', level: 4, domain: 'harmonie', prerequisites: ['gamme-majeure-jouer', 'gammes-mineures-jouer', 'mains-ensemble'], missing: tx('épreuves par tonalité, critères de régularité (écart type des attaques)') },
  { id: 'arpeges-septieme', title: tx('Arpèges des accords de septième, deux octaves'), capacity: 'play', level: 4, domain: 'harmonie', prerequisites: ['arpeges-jouer', 'accords-avances-jouer'], missing: tx('générateur d\'arpèges de septième et doigtés proposés, critères') },
  { id: 'octaves-jouer', title: tx('Jouer des octaves et des sixtes liées à une main'), capacity: 'play', level: 4, domain: 'technique', prerequisites: ['doigtes-jouer', 'vitesse-precision'], missing: tx('exercices générés, prévention (pauses), critères') },
  { id: 'polyrythmie-2-3', title: tx('Polyrythmie deux contre trois entre les mains'), capacity: 'play', level: 4, domain: 'coordination', prerequisites: ['independance-mains', 'rythme-avance-jouer'], missing: tx('générateur à deux mains indépendantes (rythmes par règles), évaluation par main') },
  { id: 'lecture-vue-polyphonique', title: tx('Lire à vue une pièce à deux voix par main'), capacity: 'play', level: 4, domain: 'lecture-vue', prerequisites: ['lecture-vue'], missing: tx('pièces de lecture à vue générées avec forme et harmonie (moteur 2), lecteur de partition validé') },
  { id: 'dictee-deux-voix', title: tx('Dictée à deux voix : retrouver basse et mélodie'), capacity: 'imitate', level: 4, domain: 'oreille', prerequisites: ['dictee', 'intervalles-entendre'], missing: tx('générateur à deux voix, évaluation par voix') },
  { id: 'voicings-jouer', title: tx('Voicings et enchaînements II–V–I dans toutes les tonalités'), capacity: 'play', level: 5, domain: 'harmonie', prerequisites: ['accords-avances-jouer', 'enchainements-jouer'], missing: tx('générateur de voicings avec conduite des voix, critères') },
].map((c) => Object.freeze({ ...c, status: 'prevue' })));
