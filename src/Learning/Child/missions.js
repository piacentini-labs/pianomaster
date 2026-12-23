// PianoMaster — Missions du mode enfant (fonctions pures, testées)
// Des défis très courts, avec une consigne de quelques mots, qui deviennent un peu plus difficiles à chaque mission :
// trouver une touche, monter un escalier de notes, jouer une petite chanson, plaquer un accord, rejouer de mémoire.
// Chaque mission rapporte 1 à 3 étoiles (jamais zéro pour une mission terminée, jamais d'étoile retirée) et nourrit la
// carte des compétences (même compétences que les leçons). Aucune mission n'est verrouillée : la suivante est conseillée.

import { tx } from '../../Core/I18n/i18n.js';

/**
 * Mission : { id, title, emoji, say (consigne courte), help (aide en une phrase), steps, competency,
 *   anyOctave?, byEar? (cible cachée : écouter puis rejouer), names? (noms sur les touches), range: [bas, haut] }.
 */
export const MISSIONS = [
  { id: 'do-trois', title: tx('Trouve les trois Do'), emoji: '🔍', say: tx('Trouve les trois touches Do !'), help: tx('Un Do est toujours juste à gauche des deux touches noires.'), steps: [48, 60, 72], competency: 'clavier-jouer', range: [47, 74] },
  { id: 'noires-deux', title: tx('Les jumelles noires'), emoji: '🐧', say: tx('Appuie sur les deux touches noires qui sont ensemble.'), help: tx('Cherche le petit groupe de DEUX touches noires.'), steps: [61, 63], competency: 'clavier-jouer', range: [57, 69] },
  { id: 'do-re-mi', title: tx('Do, Ré, Mi'), emoji: '🎵', say: tx('Joue Do, puis Ré, puis Mi.'), help: tx('Ce sont trois touches blanches côte à côte, en partant du Do.'), steps: [60, 62, 64], competency: 'notes-clavier', names: true, range: [57, 69] },
  { id: 'escalier', title: tx('Monte l\'escalier'), emoji: '🪜', say: tx('Monte l\'escalier : Do Ré Mi Fa Sol.'), help: tx('Une touche blanche après l\'autre, vers la droite.'), steps: [60, 62, 64, 65, 67], competency: 'notes-clavier', names: true, range: [57, 71] },
  { id: 'toboggan', title: tx('Le toboggan'), emoji: '🛝', say: tx('Descends le toboggan : Sol Fa Mi Ré Do.'), help: tx('Vers la gauche, une touche blanche après l\'autre.'), steps: [67, 65, 64, 62, 60], competency: 'notes-clavier', names: true, range: [57, 71] },
  { id: 'clair-lune', title: tx('Au clair de la lune'), emoji: '🌙', say: tx('Joue le début d\'« Au clair de la lune ».'), help: tx('Suis la touche jaune : elle te montre la note suivante.'), steps: [60, 60, 60, 62, 64, 62, 60, 64, 62, 62, 60], competency: 'notes-clavier', names: true, range: [57, 69] },
  { id: 'frere-jacques', title: tx('Frère Jacques'), emoji: '🔔', say: tx('Joue « Frère Jacques ».'), help: tx('Do Ré Mi Do, deux fois de suite.'), steps: [60, 62, 64, 60, 60, 62, 64, 60], competency: 'notes-clavier', names: true, range: [57, 69] },
  { id: 'accord-magique', title: tx('L\'accord magique'), emoji: '✨', say: tx('Appuie sur Do, Mi et Sol en même temps !'), help: tx('Un doigt sur Do, saute une touche, Mi, saute une touche, Sol.'), steps: [{ pitches: [60, 64, 67] }], competency: 'accords-jouer', anyOctave: true, names: true, range: [57, 71] },
  { id: 'echo-trois', title: tx('L\'écho'), emoji: '👂', say: tx('Écoute bien, puis rejoue les trois notes.'), help: tx('Clique sur « Écouter » autant de fois que tu veux.'), steps: [60, 64, 67], competency: 'memoire-reproduire', byEar: true, range: [57, 71] },
  { id: 'main-gauche', title: tx('La main gauche'), emoji: '🖐️', say: tx('Avec la main gauche : Do Si La Sol.'), help: tx('Ce sont les touches blanches à gauche du Do, de plus en plus grave.'), steps: [60, 59, 57, 55], competency: 'clavier-jouer', names: true, range: [52, 64] },
  { id: 'echo-cinq', title: tx('Le grand écho'), emoji: '🦜', say: tx('Écoute, puis rejoue les cinq notes.'), help: tx('Écoute plusieurs fois, et chante-les dans ta tête.'), steps: [60, 62, 64, 62, 60], competency: 'memoire-reproduire', byEar: true, range: [57, 69] },
  { id: 'deux-accords', title: tx('Deux accords'), emoji: '🎹', say: tx('Joue l\'accord de Do, puis celui de Sol.'), help: tx('Do Mi Sol, puis Si Ré Sol : garde ta main souple.'), steps: [{ pitches: [60, 64, 67] }, { pitches: [59, 62, 67] }], competency: 'accords-jouer', anyOctave: true, names: true, range: [55, 72] },
];

/** Meilleur nombre d'étoiles par mission, d'après les résultats enregistrés (activity_results). */
export function missionStars(results = []) {
  const out = {};
  for (const r of results) {
    const m = /^mission:(.+)$/.exec(r.activity || '');
    if (!m) continue;
    const st = Number(r.detail?.stars) || 0;
    out[m[1]] = Math.max(out[m[1]] || 0, Math.min(3, st));
  }
  return out;
}

/** Mission conseillée : la première pas encore réussie, sinon la première sans ses trois étoiles, sinon la première. */
export function nextMission(stars = {}) {
  return MISSIONS.find((m) => !stars[m.id]) || MISSIONS.find((m) => stars[m.id] < 3) || MISSIONS[0];
}

/** Total des étoiles gagnées (au plus 3 par mission). */
export const totalStars = (stars = {}) => MISSIONS.reduce((n, m) => n + (stars[m.id] || 0), 0);

const CHEERS = [tx('Bravo !'), tx('Super !'), tx('Oui !'), tx('Bien joué !'), tx('Génial !')];
const TRY_AGAIN = [tx('Presque ! Essaie encore.'), tx('Pas grave, on réessaie !'), tx('Regarde bien la touche jaune.')];

/** Encouragement court : après une bonne note, après une erreur (adapté au nombre d'erreurs), à la fin (selon les étoiles). */
export function encouragement(kind, n = 0) {
  if (kind === 'hit') return CHEERS[n % CHEERS.length];
  if (kind === 'wrong') return n >= 3 ? tx('Écoute : je te joue la bonne note. À toi !') : n >= 2 ? tx('Regarde : la bonne touche clignote.') : TRY_AGAIN[n % TRY_AGAIN.length];
  if (kind === 'done') return n >= 3 ? tx('Parfait ! Trois étoiles !') : n === 2 ? tx('Très bien ! Encore un essai pour la troisième étoile ?') : tx('Mission réussie ! Tu progresses à chaque essai.');
  return '';
}
