// PianoMaster — Registre des parcours et programme par modules (A à N)
// Tous les parcours partagent le même moteur (pages/lessons.js) et le même format de leçon. Le programme range chaque
// leçon dans UN module ; les modules sans leçons propres (entraînement avancé, révisions) renvoient vers les outils
// qui les réalisent réellement (exercices générés, examens, séance de révision).

import { tx } from '../../Core/I18n/i18n.js';
import { COURSE } from './course.js';
import { SOLFEGE } from './solfege.js';
import { CHORDS_COURSE } from './chords-course.js';
import { FINGERING_COURSE } from './fingering-course.js';
import { EAR_COURSE } from './ear-course.js';
import { RHYTHM_COURSE } from './rhythm-course.js';
import { SYMBOLS_COURSE } from './symbols-course.js';
import { SCALES_COURSE } from './scales-course.js';
import { BASICS_COURSE, IMPRO_COURSE } from './basics-course.js';
import { READING_COURSE, COORDINATION_COURSE, TRAINING_COURSE } from './reading-course.js';
import { CONSOLIDATION_COURSE } from './consolidation-course.js';
import { applyEnrichments } from './enrichments.js';
import { applyOral } from './oral.js';

/** Parcours : clé (paramètre `course` de la page des leçons), titre, liste, page dédiée éventuelle. */
export const COURSES = {
  lessons: { title: tx('Cours'), list: COURSE, page: 'lessons' },
  solfege: { title: tx('Solfège'), list: SOLFEGE, page: 'solfege' },
  accords: { title: tx('Accords'), list: CHORDS_COURSE, page: 'accords' },
  doigtes: { title: tx('Doigtés'), list: FINGERING_COURSE, page: 'doigtes' },
  oreille: { title: tx('Oreille musicale'), list: EAR_COURSE },
  rythme: { title: tx('Rythme'), list: RHYTHM_COURSE },
  symboles: { title: tx('Symboles et interprétation'), list: SYMBOLS_COURSE },
  gammes: { title: tx('Construire les gammes'), list: SCALES_COURSE },
  bases: { title: tx('Bases : posture et clavier'), list: BASICS_COURSE },
  impro: { title: tx('Improvisation et création'), list: IMPRO_COURSE },
  lecture: { title: tx('Lecture de partitions'), list: READING_COURSE },
  coordination: { title: tx('Coordination des mains'), list: COORDINATION_COURSE },
  entrainement: { title: tx('Entraînement avancé'), list: TRAINING_COURSE },
  consolidation: { title: tx('Révisions et consolidation'), list: CONSOLIDATION_COURSE },
};

// compléments pédagogiques (explications concrètes, démonstrations) ajoutés au texte d'origine
applyEnrichments(Object.values(COURSES).flatMap((c) => c.list));
applyOral(Object.values(COURSES).flatMap((c) => c.list));

export const courseOf = (key) => COURSES[key] || COURSES.lessons;
/** Page à ouvrir pour un parcours (les parcours sans page dédiée s'ouvrent dans la page des leçons). */
export const pageOf = (key) => courseOf(key).page || 'lessons';

const L = (course, ...ids) => ids.map((id) => [course, id]);

/** Programme par modules (ordre pédagogique dans chaque module). */
export const MODULES = [
  { id: 'A', title: tx('Découverte du piano'), icon: 'piano', text: tx('Installation, posture, clavier, graves et aigus, octaves, premier clavier MIDI.'),
    items: [...L('bases', 'ba-01'), ...L('lessons', 'cours-01', 'cours-02', 'cours-03'), ...L('oreille', 'or-01'), ...L('bases', 'ba-02', 'ba-03')] },
  { id: 'B', title: tx('Reconnaissance des notes'), icon: 'eye', text: tx('Noms des notes, notations française et internationale, dièses et bémols, lecture sur le clavier.'),
    items: L('lessons', 'cours-04', 'cours-05', 'cours-06', 'cours-07') },
  // 2.0 : parcours progressif des clés (cle-01 à cle-06) intercalé dans l'ordre pédagogique du solfège
  { id: 'C', title: tx('Solfège progressif'), icon: 'note', text: tx('Portée, lignes et interlignes, clé de sol et clé de fa avec leurs repères, lignes supplémentaires, clavier ↔ portée, noms français et internationaux, lecture à l\'oreille, altérations, valeurs, silences, mesures, intervalles, armures, symboles.'),
    items: [...L('solfege', 'cle-01', 'solf-01', 'cle-02', 'solf-02', 'cle-03', 'solf-03', 'cle-04', 'cle-05', 'cle-06', 'solf-04', 'solf-05', 'solf-06', 'solf-07', 'solf-08', 'solf-09', 'solf-10'), ...L('symboles', 'sy-03', 'sy-04', 'sy-11', 'sy-05', 'sy-07', 'sy-08')] },
  { id: 'D', title: tx('Rythme'), icon: 'metronome', text: tx('Pulsation, valeurs, croches et doubles croches, silences, points, liaisons, mesures simples et composées, anacrouse, triolets, syncopes.'),
    items: [...L('rythme', 'ry-01', 'ry-02'), ...L('lessons', 'cours-08', 'cours-09'), ...L('rythme', 'ry-03', 'ry-05', 'ry-08', 'ry-04', 'ry-06', 'ry-07', 'ry-11', 'ry-12', 'ry-09', 'ry-10', 'ry-13'), ...L('lessons', 'cours-19')] },
  { id: 'E', title: tx('Doigtés et technique'), icon: 'hand', text: tx('Numéros des doigts, positions, passage du pouce, doigtés des gammes, choix d\'un doigté, doigtés adaptés.'),
    items: [...L('doigtes', 'doig-01', 'doig-02'), ...L('lessons', 'cours-10', 'cours-11'), ...L('doigtes', 'doig-03', 'doig-04', 'doig-05', 'doig-06', 'doig-07', 'doig-08')] },
  { id: 'F', title: tx('Gammes'), icon: 'scale', text: tx('Tons et demi-tons, gammes majeures et mineures (naturelle, harmonique, mélodique), armures, relatives.'),
    items: [...L('gammes', 'ga-01', 'ga-02', 'ga-03', 'ga-04', 'ga-05', 'ga-06', 'ga-07', 'ga-08'), ...L('lessons', 'cours-16')] },
  { id: 'G', title: tx('Accords et harmonie'), icon: 'chord', text: tx('Triades, renversements, septièmes, enchaînements, accompagnement.'),
    items: [...L('accords', 'acc-01', 'acc-02', 'acc-03'), ...L('lessons', 'cours-14', 'cours-15'), ...L('accords', 'acc-06', 'acc-07', 'acc-08', 'acc-09')] },
  { id: 'H', title: tx('Lecture de partitions'), icon: 'book', text: tx('Lecture à deux mains, lecture à vue, morceaux progressifs.'),
    // 2.0 : cle-07 (une main puis l'autre sur la grande portée) avant le-03 (les deux clés ensemble)
    items: [...L('lecture', 'le-01', 'le-02'), ...L('solfege', 'cle-07'), ...L('lecture', 'le-03', 'le-04', 'le-07'), ...L('solfege', 'solf-11'), ...L('lessons', 'cours-17'), ...L('lecture', 'le-05', 'le-06'), ...L('lessons', 'cours-18')] },
  { id: 'I', title: tx('Coordination des mains'), icon: 'layers', text: tx('Alternance, mouvements parallèle et contraire, mélodie et accompagnement, rythmes différents, indépendance.'),
    items: [...L('coordination', 'co-01'), ...L('lessons', 'cours-12'), ...L('coordination', 'co-02'), ...L('lessons', 'cours-13'), ...L('coordination', 'co-03'), ...L('accords', 'acc-04', 'acc-05'), ...L('coordination', 'co-04', 'co-05'), ...L('accords', 'acc-10')] },
  { id: 'J', title: tx('Interprétation musicale'), icon: 'sparkles', text: tx('Nuances, crescendo, tempo, phrasé, autonomie.'),
    items: [...L('symboles', 'sy-01', 'sy-02', 'sy-06', 'sy-10', 'sy-09'), ...L('lessons', 'cours-20')] },
  { id: 'K', title: tx('Oreille musicale'), icon: 'volume', text: tx('Comparer des notes, contours, intervalles, accords, gammes, mémoire et dictée.'),
    items: L('oreille', 'or-02', 'or-03', 'or-04', 'or-10', 'or-05', 'or-07', 'or-09', 'or-06', 'or-08', 'or-11') },
  { id: 'L', title: tx('Improvisation et création'), icon: 'edit', text: tx('Touches noires, questions-réponses, mélodie sur une basse, motifs, blues, petite composition.'),
    items: L('impro', 'im-01', 'im-02', 'im-03', 'im-04', 'im-05', 'im-06') },
  { id: 'M', title: tx('Entraînement avancé'), icon: 'bolt', text: tx('Vitesse, précision, lecture rapide, coordination complexe, préparation aux examens.'),
    items: L('entrainement', 'en-01', 'en-02', 'en-03', 'en-04'), links: [['exercises', tx('Exercices générés (agilité, lecture à vue, enchaînements…)')], ['levels', tx('Niveaux et examens')], ['scales', tx('Gammes : toutes les tonalités')]] },
  { id: 'N', title: tx('Révisions et consolidation'), icon: 'refresh', text: tx('Huit bilans cumulatifs (jouer, lire, entendre, rythme) ; séance de révision composée à partir de vos résultats, défis, rattrapage.'),
    items: L('consolidation', 're-01', 're-02', 're-03', 're-04', 're-05', 're-06', 're-07', 're-08'), links: [['revision', tx('Séance de révision personnalisée')], ['challenges', tx('Défis du jour et de la semaine')], ['stats', tx('Notes et passages à travailler')]] },
];

/**
 * Prérequis venant d'autres modules : notions réellement utilisées par la leçon (ex. lire par intervalles suppose
 * de connaître les intervalles). S'ajoutent au prérequis implicite de l'ordre du module (voir `prerequisitesOf`).
 */
export const CROSS_PREREQS = {
  // module N : chaque bilan renvoie, en cas d'échec, vers les leçons qui enseignent ce qu'il vérifie
  're-01': ['cours-07', 'cours-03'], 're-02': ['cours-06', 'ga-01'], 're-03': ['solf-03', 'cle-04'], 're-04': ['ry-05', 'ry-08'],
  're-05': ['cours-12', 'cours-11'], 're-06': ['ga-02', 'or-05'], 're-07': ['cours-15', 'acc-06'], 're-08': ['or-10', 'sy-03'],
  'cours-04': ['cours-02'], // noms des notes ← repères des touches noires
  'solf-01': ['cours-04'], // portée ← noms des notes
  'cle-01': ['cours-01'], // lignes et interlignes (plus haut = plus aigu) ← graves et aigus du clavier
  'cle-05': ['cours-05'], // noms internationaux sur la portée ← notation française et anglaise
  'cle-07': ['solf-03', 'cours-11'], // alterner les clés ← Do central des deux clés, position de la main gauche
  'sy-03': ['solf-05'], // articulations ← valeurs de notes
  'doig-01': ['ba-01'], // numéros des doigts ← posture
  'ga-01': ['cours-06'], // tons et demi-tons ← dièses et bémols
  'doig-05': ['ga-02'], // doigtés des gammes ← construire une gamme
  'cours-16': ['doig-05'], // gammes et arpèges ← doigtés des gammes
  'acc-01': ['doig-02'], // premier accord ← position de Do aux deux mains
  'cours-14': ['solf-08'], // accords majeurs / mineurs ← intervalles
  'le-01': ['solf-03'], // lecture ← Do central et lignes supplémentaires
  'le-02': ['solf-08'], // lire par intervalles ← intervalles
  'le-07': ['ry-05'], // lire le rythme ← silences
  'co-01': ['cours-11'], // alterner les mains ← position de la main gauche
  'sy-01': ['ry-02'], // nuances ← valeurs longues
  'or-02': ['or-01'], // comparer deux notes ← grave et aigu
  'or-05': ['solf-08'], // intervalles à l'oreille ← intervalles écrits
  'or-07': ['cours-14'], // entendre majeur / mineur ← accords majeurs et mineurs
  'im-01': ['cours-02'], // touches noires
  'im-05': ['acc-03'], // blues ← enchaîner des accords
  'en-01': ['doig-05'], // vitesse ← doigtés des gammes
  'ry-12': ['ry-08'], // anacrouse ← mesures à 2, 3 et 4 temps
  'ry-13': ['ry-03'], // triolets ← croches
  'sy-11': ['or-04'], // forme entendue ← dessin mélodique, pas et sauts
};

/**
 * Prérequis conseillés d'une leçon (identifiants) : la leçon précédente du même module de niveau inférieur ou égal
 * (ordre pédagogique), plus les prérequis d'autres modules. Ce sont des recommandations : rien n'est verrouillé.
 */
export function prerequisitesOf(id) {
  const out = new Set(CROSS_PREREQS[id] || []);
  for (const m of MODULES) {
    const k = m.items.findIndex(([, x]) => x === id);
    if (k < 0) continue;
    const level = findLesson(id).lesson.level;
    for (let j = k - 1; j >= 0; j--) {
      const prev = findLesson(m.items[j][1]).lesson;
      if (prev.level <= level) { out.add(prev.id); break; }
    }
  }
  return [...out];
}

/**
 * Rattrapage après une leçon non réussie (règle explicite) : ses prérequis pas encore validés, puis — s'ils sont
 * tous validés — rien d'autre que la leçon elle-même (nouvelles questions). Au plus trois, sans doublon.
 * `progress` : { [id]: { completed } } (vide = aucun historique : on propose les prérequis directs, prudemment).
 */
export function remediationLessons(id, progress = {}) {
  return prerequisitesOf(id).filter((p) => !progress[p]?.completed).slice(0, 3);
}

/** Leçon d'après son identifiant (tous parcours confondus). */
export function findLesson(id) {
  for (const [key, c] of Object.entries(COURSES)) {
    const lesson = c.list.find((l) => l.id === id);
    if (lesson) return { course: key, lesson };
  }
  return null;
}

/** Toutes les leçons, avec leur parcours. */
export function allCourseLessons() {
  return Object.entries(COURSES).flatMap(([course, c]) => c.list.map((lesson) => ({ course, lesson })));
}
