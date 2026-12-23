// PianoMaster — Relier les leçons au catalogue : « Mettre en pratique dans le répertoire »
// Règle explicite et vérifiable : une leçon déclare les compétences (étiquettes du catalogue) qu'elle enseigne ; un
// morceau est proposé s'il porte au moins une de ces étiquettes (mesurées sur le fichier ou écrites pour les
// arrangements) ET si son niveau est proche de celui de la leçon (de niveau − 1 à niveau + 1). Au plus trois
// propositions, les plus proches du niveau d'abord, avec la raison affichée. Aucune leçon ne dépend d'un morceau :
// sans correspondance (ou si le catalogue est absent), rien n'est proposé.

import { tx } from '../../Core/I18n/i18n.js';

/** Compétences (étiquettes du catalogue) enseignées par chaque leçon. */
export const LESSON_TAGS = {
  'cours-10': [tx('Position de Do'), tx('Notes conjointes')], 'cours-11': [tx('Position de Do'), tx('Notes conjointes')], 'doig-02': [tx('Position de Do')],
  'cours-12': [tx('Deux mains'), tx('Coordination'), tx('Basse à la main gauche')], 'co-01': [tx('Deux mains'), tx('Basse à la main gauche')],
  'co-02': [tx('Deux mains'), tx('Coordination')], 'cours-13': [tx('Notes conjointes'), tx('Deux mains')],
  'co-03': [tx('Basse à la main gauche'), tx('Accords I – IV – V'), tx('Arpèges main gauche')], 'acc-04': [tx('Basse à la main gauche'), tx('Accords I – IV – V')],
  'acc-05': [tx('Accords I – IV – V'), tx('Basse à la main gauche')], 'acc-10': [tx('Arpèges main gauche'), tx('Accords et plusieurs voix')],
  'co-04': [tx('Indépendance des mains'), tx('Coordination des deux mains')], 'co-05': [tx('Indépendance des mains'), tx('Coordination des deux mains')],
  'ry-02': [tx('Notes longues'), tx('Notes tenues')], 'ry-03': [tx('Croches')], 'ry-04': [tx('Doubles croches ou valeurs plus brèves')], 'ry-05': [tx('Silences')],
  'ry-06': [tx('Rythme pointé')], 'cours-19': [tx('Rythme pointé'), tx('Croches')], 'ry-08': [tx('Mesure à 3/4'), tx('Mesure à 2/4'), tx('Mesure à 3/8')], 'ry-09': [tx('Mesure à 6/8')],
  'cours-06': [tx('Altérations'), tx('Altérations (sol♯)'), tx('Touches noires fréquentes')], 'solf-04': [tx('Altérations'), tx('Altérations (sol♯)'), tx('Touches noires fréquentes')],
  'ga-04': [tx('Mode mineur'), tx('Tonalité de La mineur'), tx('Tonalité de Do mineur'), tx('Tonalité de Fa mineur')],
  'ga-05': [tx('Mode mineur'), tx('Altérations (sol♯)'), tx('Tonalité de La mineur')], 'acc-06': [tx('Mode mineur'), tx('Tonalité de La mineur')],
  'ga-02': [tx('Tonalité de Sol'), tx('Tonalité de Sol majeur'), tx('Tonalité de Ré majeur'), tx('Tonalité de Fa majeur')],
  'ga-03': [tx('Tonalité de Sol'), tx('Tonalité de Sol majeur'), tx('Tonalité de Ré majeur'), tx('Tonalité de Fa majeur')],
  'ga-07': [tx('Tonalité de Ré majeur'), tx('Tonalité de Fa majeur'), tx('Tonalité de Sol majeur'), tx('Tonalité de Do mineur')],
  'cours-16': [tx('Arpèges'), tx('Arpèges main gauche')],
  'doig-04': [tx('Agilité des doigts'), tx('Régularité')], 'doig-05': [tx('Agilité des doigts'), tx('Régularité')], 'en-01': [tx('Agilité des doigts')], 'en-02': [tx('Agilité des doigts'), tx('Régularité')],
  'le-03': [tx('Lecture hors portée (lignes supplémentaires)'), tx('Deux mains')], 'solf-11': [tx('Lecture hors portée (lignes supplémentaires)'), tx('Deux mains')],
  'le-06': [tx('Deux mains'), tx('Basse à la main gauche')], 'solf-03': [tx('Lecture hors portée (lignes supplémentaires)')],
  'le-05': [tx('Notes conjointes'), tx('Position de Do')], 'cours-17': [tx('Notes conjointes'), tx('Position de Do')],
  'sy-01': [tx('Legato'), tx('Notes longues')], 'sy-09': [tx('Legato'), tx('Notes longues')], 'sy-10': [tx('Legato'), tx('Rythme pointé')],
  'acc-01': [tx('Accords I – IV – V')], 'acc-02': [tx('Accords I – IV – V')], 'acc-03': [tx('Accords I – IV – V'), tx('Accords et plusieurs voix')],
  'cours-14': [tx('Accords I – IV – V'), tx('Accords et plusieurs voix')], 'cours-15': [tx('Accords et plusieurs voix')], 'acc-07': [tx('Accords et plusieurs voix')],
  // 1.4 : pièces pour débutants et lot n° 3 (menuets à trois temps, levées, positions de Sol et de La, touches noires)
  'cours-04': [tx('Main droite seule'), tx('Position de Do')], 'doig-03': [tx('Position de Sol'), tx('Extension de la main')], 'im-01': [tx('Gamme pentatonique')],
  'ga-08': [tx('Gamme pentatonique')], 'ry-12': [tx('Levée')], 'sy-03': [tx('Legato')],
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
    .map((piece) => ({ piece, tags: (piece.skills || []).filter((s) => wanted.includes(s)) }))
    .filter((x) => x.tags.length && inWindow(x.piece.level))
    .sort((a, b) => Math.abs(a.piece.level - lesson.level) - Math.abs(b.piece.level - lesson.level) || b.tags.length - a.tags.length || hash(lesson.id + a.piece.id) - hash(lesson.id + b.piece.id))
    .slice(0, max)
    .map((x) => ({ ...x, reason: tx`${sight ? tx('Lecture à vue (pièce plus facile que la leçon) — ') : ''}travaille : ${x.tags.join(', ')}` }));
}
