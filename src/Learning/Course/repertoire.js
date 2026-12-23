// PianoMaster — Relier les leçons au catalogue : « Mettre en pratique dans le répertoire »
// Règle explicite et vérifiable : une leçon déclare les compétences (étiquettes du catalogue) qu'elle enseigne ; un
// morceau est proposé s'il porte au moins une de ces étiquettes (mesurées sur le fichier ou écrites pour les
// arrangements) ET si son niveau est proche de celui de la leçon (de niveau − 1 à niveau + 1). Au plus trois
// propositions, les plus proches du niveau d'abord, avec la raison affichée. Aucune leçon ne dépend d'un morceau :
// sans correspondance (ou si le catalogue est absent), rien n'est proposé.

import { tx } from '../../Core/I18n/i18n.js';

/** Compétences (étiquettes du catalogue, en français : ce sont des identifiants, traduits à l'affichage). */
export const LESSON_TAGS = {
  'cours-10': ['Position de Do', 'Notes conjointes'], 'cours-11': ['Position de Do', 'Notes conjointes'], 'doig-02': ['Position de Do'],
  'cours-12': ['Deux mains', 'Coordination', 'Basse à la main gauche'], 'co-01': ['Deux mains', 'Basse à la main gauche'],
  'co-02': ['Deux mains', 'Coordination'], 'cours-13': ['Notes conjointes', 'Deux mains'],
  'co-03': ['Basse à la main gauche', 'Accords I – IV – V', 'Arpèges main gauche'], 'acc-04': ['Basse à la main gauche', 'Accords I – IV – V'],
  'acc-05': ['Accords I – IV – V', 'Basse à la main gauche'], 'acc-10': ['Arpèges main gauche', 'Accords et plusieurs voix'],
  'co-04': ['Indépendance des mains', 'Coordination des deux mains'], 'co-05': ['Indépendance des mains', 'Coordination des deux mains'],
  'ry-02': ['Notes longues', 'Notes tenues'], 'ry-03': ['Croches'], 'ry-04': ['Doubles croches ou valeurs plus brèves'], 'ry-05': ['Silences'],
  'ry-06': ['Rythme pointé'], 'cours-19': ['Rythme pointé', 'Croches'], 'ry-08': ['Mesure à 3/4', 'Mesure à 2/4', 'Mesure à 3/8'], 'ry-09': ['Mesure à 6/8'],
  'cours-06': ['Altérations', 'Altérations (sol♯)', 'Touches noires fréquentes'], 'solf-04': ['Altérations', 'Altérations (sol♯)', 'Touches noires fréquentes'],
  'ga-04': ['Mode mineur', 'Tonalité de La mineur', 'Tonalité de Do mineur', 'Tonalité de Fa mineur'],
  'ga-05': ['Mode mineur', 'Altérations (sol♯)', 'Tonalité de La mineur'], 'acc-06': ['Mode mineur', 'Tonalité de La mineur'],
  'ga-02': ['Tonalité de Sol', 'Tonalité de Sol majeur', 'Tonalité de Ré majeur', 'Tonalité de Fa majeur'],
  'ga-03': ['Tonalité de Sol', 'Tonalité de Sol majeur', 'Tonalité de Ré majeur', 'Tonalité de Fa majeur'],
  'ga-07': ['Tonalité de Ré majeur', 'Tonalité de Fa majeur', 'Tonalité de Sol majeur', 'Tonalité de Do mineur'],
  'cours-16': ['Arpèges', 'Arpèges main gauche'],
  'doig-04': ['Agilité des doigts', 'Régularité'], 'doig-05': ['Agilité des doigts', 'Régularité'], 'en-01': ['Agilité des doigts'], 'en-02': ['Agilité des doigts', 'Régularité'],
  'le-03': ['Lecture hors portée (lignes supplémentaires)', 'Deux mains'], 'solf-11': ['Lecture hors portée (lignes supplémentaires)', 'Deux mains'],
  'le-06': ['Deux mains', 'Basse à la main gauche'], 'solf-03': ['Lecture hors portée (lignes supplémentaires)'],
  'le-05': ['Notes conjointes', 'Position de Do'], 'cours-17': ['Notes conjointes', 'Position de Do'],
  'sy-01': ['Legato', 'Notes longues'], 'sy-09': ['Legato', 'Notes longues'], 'sy-10': ['Legato', 'Rythme pointé'],
  'acc-01': ['Accords I – IV – V'], 'acc-02': ['Accords I – IV – V'], 'acc-03': ['Accords I – IV – V', 'Accords et plusieurs voix'],
  'cours-14': ['Accords I – IV – V', 'Accords et plusieurs voix'], 'cours-15': ['Accords et plusieurs voix'], 'acc-07': ['Accords et plusieurs voix'],
  // 1.4 : pièces pour débutants et lot n° 3 (menuets à trois temps, levées, positions de Sol et de La, touches noires)
  'cours-04': ['Main droite seule', 'Position de Do'], 'doig-03': ['Position de Sol', 'Extension de la main'], 'im-01': ['Gamme pentatonique'],
  'ga-08': ['Gamme pentatonique'], 'ry-12': ['Levée'], 'sy-03': ['Legato'],
};

/** Lecture à vue : on déchiffre des pièces PLUS FACILES que son niveau (fenêtre : niveau 0 à celui de la leçon). */
export const SIGHT_READING = new Set(['le-05', 'cours-17']);

/** Petit hachage stable : varie l'ordre des morceaux à égalité d'une leçon à l'autre (pas toujours les mêmes). */
const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/**
 * Morceaux du catalogue pour une leçon : [{ piece, tags (compétences en commun), reason }], au plus `max`.
 * `catalog` : liste du catalogue (fullCatalog() ou catalog:list).
 */
export function repertoireFor(lesson, catalog, max = 3) {
  const wanted = LESSON_TAGS[lesson?.id];
  if (!wanted || !Array.isArray(catalog)) return [];
  const sight = SIGHT_READING.has(lesson.id);
  const inWindow = (lvl) => (sight ? lvl <= lesson.level : Math.abs(lvl - lesson.level) <= 1);
  return catalog
    .map((piece) => ({ piece, tags: (piece.skillIds || piece.skills || []).filter((s) => wanted.includes(s)) }))
    .filter((x) => x.tags.length && inWindow(x.piece.level))
    .sort((a, b) => Math.abs(a.piece.level - lesson.level) - Math.abs(b.piece.level - lesson.level) || b.tags.length - a.tags.length || hash(lesson.id + a.piece.id) - hash(lesson.id + b.piece.id))
    .slice(0, max)
    .map((x) => ({ ...x, reason: tx`${sight ? tx('Lecture à vue (pièce plus facile que la leçon) — ') : ''}travaille : ${x.tags.map((s) => tx(s)).join(', ')}` }));
}
