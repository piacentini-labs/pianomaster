// PianoMaster — Missions du mode enfant (fonctions pures, testées)
// Des défis très courts, avec une consigne de quelques mots, qui deviennent un peu plus difficiles à chaque mission :
// trouver une touche, monter un escalier de notes, jouer une petite chanson, plaquer un accord, rejouer de mémoire.
// Chaque mission rapporte 1 à 3 étoiles (jamais zéro pour une mission terminée, jamais d'étoile retirée) et nourrit la
// carte des compétences (même compétences que les leçons). Aucune mission n'est verrouillée : la suivante est conseillée.

/**
 * Mission : { id, title, emoji, say (consigne courte), help (aide en une phrase), steps, competency,
 *   anyOctave?, byEar? (cible cachée : écouter puis rejouer), names? (noms sur les touches), range: [bas, haut] }.
 */
export const MISSIONS = [
  { id: 'do-trois', title: 'Trouve les trois Do', emoji: '🔍', say: 'Trouve les trois touches Do !', help: 'Un Do est toujours juste à gauche des deux touches noires.', steps: [48, 60, 72], competency: 'clavier-jouer', range: [47, 74] },
  { id: 'noires-deux', title: 'Les jumelles noires', emoji: '🐧', say: 'Appuie sur les deux touches noires qui sont ensemble.', help: 'Cherche le petit groupe de DEUX touches noires.', steps: [61, 63], competency: 'clavier-jouer', range: [57, 69] },
  { id: 'do-re-mi', title: 'Do, Ré, Mi', emoji: '🎵', say: 'Joue Do, puis Ré, puis Mi.', help: 'Ce sont trois touches blanches côte à côte, en partant du Do.', steps: [60, 62, 64], competency: 'notes-clavier', names: true, range: [57, 69] },
  { id: 'escalier', title: 'Monte l\'escalier', emoji: '🪜', say: 'Monte l\'escalier : Do Ré Mi Fa Sol.', help: 'Une touche blanche après l\'autre, vers la droite.', steps: [60, 62, 64, 65, 67], competency: 'notes-clavier', names: true, range: [57, 71] },
  { id: 'toboggan', title: 'Le toboggan', emoji: '🛝', say: 'Descends le toboggan : Sol Fa Mi Ré Do.', help: 'Vers la gauche, une touche blanche après l\'autre.', steps: [67, 65, 64, 62, 60], competency: 'notes-clavier', names: true, range: [57, 71] },
  { id: 'clair-lune', title: 'Au clair de la lune', emoji: '🌙', say: 'Joue le début d\'« Au clair de la lune ».', help: 'Suis la touche jaune : elle te montre la note suivante.', steps: [60, 60, 60, 62, 64, 62, 60, 64, 62, 62, 60], competency: 'notes-clavier', names: true, range: [57, 69] },
  { id: 'frere-jacques', title: 'Frère Jacques', emoji: '🔔', say: 'Joue « Frère Jacques ».', help: 'Do Ré Mi Do, deux fois de suite.', steps: [60, 62, 64, 60, 60, 62, 64, 60], competency: 'notes-clavier', names: true, range: [57, 69] },
  { id: 'accord-magique', title: 'L\'accord magique', emoji: '✨', say: 'Appuie sur Do, Mi et Sol en même temps !', help: 'Un doigt sur Do, saute une touche, Mi, saute une touche, Sol.', steps: [{ pitches: [60, 64, 67] }], competency: 'accords-jouer', anyOctave: true, names: true, range: [57, 71] },
  { id: 'echo-trois', title: 'L\'écho', emoji: '👂', say: 'Écoute bien, puis rejoue les trois notes.', help: 'Clique sur « Écouter » autant de fois que tu veux.', steps: [60, 64, 67], competency: 'memoire-reproduire', byEar: true, range: [57, 71] },
  { id: 'main-gauche', title: 'La main gauche', emoji: '🖐️', say: 'Avec la main gauche : Do Si La Sol.', help: 'Ce sont les touches blanches à gauche du Do, de plus en plus grave.', steps: [60, 59, 57, 55], competency: 'clavier-jouer', names: true, range: [52, 64] },
  { id: 'echo-cinq', title: 'Le grand écho', emoji: '🦜', say: 'Écoute, puis rejoue les cinq notes.', help: 'Écoute plusieurs fois, et chante-les dans ta tête.', steps: [60, 62, 64, 62, 60], competency: 'memoire-reproduire', byEar: true, range: [57, 69] },
  { id: 'deux-accords', title: 'Deux accords', emoji: '🎹', say: 'Joue l\'accord de Do, puis celui de Sol.', help: 'Do Mi Sol, puis Si Ré Sol : garde ta main souple.', steps: [{ pitches: [60, 64, 67] }, { pitches: [59, 62, 67] }], competency: 'accords-jouer', anyOctave: true, names: true, range: [55, 72] },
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

const CHEERS = ['Bravo !', 'Super !', 'Oui !', 'Bien joué !', 'Génial !'];
const TRY_AGAIN = ['Presque ! Essaie encore.', 'Pas grave, on réessaie !', 'Regarde bien la touche jaune.'];

/** Encouragement court : après une bonne note, après une erreur (adapté au nombre d'erreurs), à la fin (selon les étoiles). */
export function encouragement(kind, n = 0) {
  if (kind === 'hit') return CHEERS[n % CHEERS.length];
  if (kind === 'wrong') return n >= 3 ? 'Écoute : je te joue la bonne note. À toi !' : n >= 2 ? 'Regarde : la bonne touche clignote.' : TRY_AGAIN[n % TRY_AGAIN.length];
  if (kind === 'done') return n >= 3 ? 'Parfait ! Trois étoiles !' : n === 2 ? 'Très bien ! Encore un essai pour la troisième étoile ?' : 'Mission réussie ! Tu progresses à chaque essai.';
  return '';
}
