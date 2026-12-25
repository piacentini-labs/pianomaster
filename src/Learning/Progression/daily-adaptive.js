// PianoMaster — Défis adaptés à l'élève (moteur 1.5, fonctions pures, testées)
//
// Pourquoi ce moteur : jusqu'à la 1.4, le défi du jour était tiré au sort parmi des modèles autorisés par le seul
// NIVEAU (plus la leçon suivie). Un élève « Découverte » pouvait ainsi recevoir « Améliorer un résultat » sur un
// morceau très difficile (Clair de lune, 9 notes simultanées) : en 1.2 le meilleur résultat d'une simple écoute
// suffisait ; en 1.4 encore, l'échelle des niveaux des morceaux (0 à 5) était comparée à celle des niveaux de l'élève
// (1 à 6) avec une marge d'un niveau (soit deux niveaux d'écart réels), et le « meilleur résultat » pouvait venir de
// quelques mesures jouées. Voir docs/defis-et-jeux.md.
//
// Fonctionnement (randomisation contrôlée) :
//   1. profil pédagogique construit sur les données réelles (learner-profile.js) ;
//   2. chaque ACTIVITÉ déclare ses prérequis explicites (leçons, compétences, exercices ou jeux réussis), ses mains,
//      ses notes simultanées et la mesure de réussite employée ;
//   3. on écarte ce qui n'est pas accessible (prérequis absents, matériel insuffisant, morceau trop difficile) ;
//   4. on classe le reste : difficulté récurrente, révision, consolidation, nouveauté, morceau un peu plus exigeant ;
//   5. tirage reproductible (profil + jour) d'une catégorie pondérée puis d'une activité, en évitant les répétitions ;
//   6. objectif fixé d'après l'activité et les résultats récents (jamais un seuil unique) ;
//   7. si rien ne convient : un exercice élémentaire réellement accessible.

// 2.0 (moteur 3) — causes des défis inadaptés et corrections :
//   - « Gamme de Do majeur, main droite » proposée en CONSOLIDATION alors que la leçon qui l'enseigne n'avait pas été
//     suivie : le prérequis était un « OU » satisfait par un exercice libre réussi une seule fois. Désormais toute
//     activité d'un défi doit porter sur des notions INTRODUITES (leçon validée, épreuve réussie, ou réussites sur au
//     moins deux jours : pedagogy.js) ; un exercice libre seul ne suffit jamais.
//   - « Mémoire musicale » proposée sans aucun prérequis parce que le niveau Découverte était « validé » par
//     l'évaluation de départ (une seule épreuve, main droite) : le contournement « niveau déjà validé » est supprimé.
//   - deux mains : une pièce jouée en mode Attente à deux mains valait « coordination démontrée ». Désormais seules une
//     leçon de coordination validée, une épreuve à deux mains réussie ou la compétence « mains ensemble » réussie sur
//     plusieurs jours l'attestent (et chaque main doit avoir été travaillée).
//   - rien d'enseigné encore : le défi est un défi de DÉCOUVERTE annoncé comme tel (suivre une leçon), jamais un
//     exercice présenté comme un entraînement.
import { tx, SEMICOLON, PERCENT, lower } from '../../Core/I18n/i18n.js';
import { seedOf } from './challenges.js';
import { exerciseStats } from './learner-profile.js';
import { activityGate } from './pedagogy.js';

export const ENGINE_VERSION = 3;
export const LEVEL_NAMES = [tx('Découverte'), tx('Débutant'), tx('Élémentaire'), tx('Intermédiaire'), tx('Avancé'), tx('Virtuose')];
const PIECE_LEVEL_NAMES = [tx('Découverte'), tx('Débutant'), tx('Facile'), tx('Intermédiaire'), tx('Avancé'), tx('Virtuose')];

/** Ce que mesure chaque type d'objectif (affiché avec le défi : l'élève sait ce qui est compté). */
export const MEASURES = {
  wait: tx('Mode Attente : le lecteur attend chaque note ; la précision compte les notes justes parmi toutes les notes jouées (une fausse note la fait baisser). Il faut jouer au moins 95 % de l\'exercice.'),
  play: tx('Mode Jeu : les notes défilent en mesure ; la précision compte les notes justes jouées à temps (fausses notes et notes manquées la font baisser). Il faut jouer au moins 95 % de l\'exercice.'),
  game: tx('Jeu : seules les manches réussies du premier coup comptent (une réécoute est permise ; une nouvelle tentative après une erreur aide à apprendre mais ne compte pas pour l\'objectif).'),
  piece: tx('Morceau en mode Attente : précision sur au moins 95 % du morceau (quelques mesures ne suffisent pas).'),
};

/** Règles du moteur (documentées et testées). */
export const ADAPTIVE_RULES = Object.freeze({
  weights: { struggle: 3, review: 3, consolidate: 2, new: 2, stretch: 1 },
  struggleBelow: 70, // résultat récent (passages complets) sous lequel une activité est une difficulté récurrente
  struggleAttempts: 2, // au moins deux passages complets
  failedBelow: 50, // un passage complet sous 50 % : activité manifestement trop difficile en l'état → version allégée
  maxRankAbove: 1, // une activité peut dépasser d'un niveau au plus le niveau en cours (prérequis démontrés)
  reviewAfterDays: 3, // une activité réussie revient en révision après ce délai
  reviewBest: 85,
  masteredRecent: 95, // réussie à 95 % il y a moins de 3 jours : inutile de la reproposer
  avoidLastDays: 2, // pas la même famille que les deux derniers défis (si une autre convient)
  avoidSameDays: 4, // pas la même activité que les quatre derniers défis (si une autre convient)
  gameRateOk: 0.75, // jeu réussi : au moins 75 % de manches du premier coup sur au moins 5 manches
  gameMinRounds: 5,
  // notes simultanées acceptables dans un morceau, selon le niveau de l'élève (0 = Découverte)
  polyphonyByLevel: [2, 2, 3, 4, 6, 12],
  stretchNeedsBest: 85, // morceau un peu plus exigeant : un morceau du niveau actuel réussi à 85 % en entier
});

const SPEC = (spec) => spec;
const ex = (id, def) => ({ id, type: 'exercise', goals: { new: 75, min: 70, max: 95 }, simultaneous: false, competencies: [], requires: [], ...def });
const gm = (id, def) => ({ id, type: 'game', kind: 'game', goals: { new: 70, min: 70, max: 90 }, simultaneous: false, competencies: [], requires: [], ...def });

/**
 * Catalogue des activités proposables. `rank` : niveau du programme (1 = Découverte). `requires` : liste de groupes
 * (ET) d'alternatives (OU) : `l:<leçon>` validée, `c:<compétence>` assurée, `x:<exercice>:<min>` joué en entier avec
 * au moins <min> %, `g:<jeu>[@niveau]` réussi. `stat` : clé des statistiques d'exercice (learner-profile.js).
 * `simultaneous` : notes à jouer ensemble (accords, deux mains) — impossible à la souris seule.
 */
export const ACTIVITIES = [
  // ——— Découverte ———
  ex('lecture-do-re-mi', { kind: 'notes', rank: 1, title: tx('Trouver Do, Ré et Mi'), skills: [tx('Noms des notes'), tx('Repérage sur le clavier')], learn: 'not-1', competencies: ['notes-clavier'], stat: 'reading@0', hands: 'R',
    make: (k, s) => ({ spec: SPEC({ type: 'reading', key: 0, hands: 'R', level: 0, length: 12, bpm: 60, seed: s }), mode: 'wait', minutes: 2 }), goals: { new: 80, min: 80, max: 95 } }),
  ex('cinq-doigts-md', { kind: 'five', rank: 1, title: tx('Position de Do — main droite'), skills: [tx('Position de cinq doigts'), tx('Main droite')], learn: 'dec-2', competencies: ['cinq-doigts-jouer'], stat: 'fiveFinger:R', hands: 'R',
    make: () => ({ spec: SPEC({ type: 'fiveFinger', key: 0, hands: 'R', bpm: 60, level: 0 }), mode: 'wait', minutes: 2 }), goals: { new: 80, min: 80, max: 95 } }),
  ex('cinq-doigts-mg', { kind: 'five-left', rank: 1, title: tx('Position de Do — main gauche'), skills: [tx('Position de cinq doigts'), tx('Main gauche')], learn: 'dec-3', competencies: ['cinq-doigts-jouer'], stat: 'fiveFinger:L', hands: 'L',
    make: () => ({ spec: SPEC({ type: 'fiveFinger', key: 0, hands: 'L', bpm: 56, level: 0 }), mode: 'wait', minutes: 2 }), goals: { new: 75, min: 75, max: 95 } }),
  ex('lecture-cinq', { kind: 'notes', rank: 1, title: tx('Les cinq notes de la position de Do'), skills: [tx('Noms des notes'), tx('Repérage sur le clavier')], learn: 'not-2', competencies: ['notes-clavier'], stat: 'reading@1', hands: 'R',
    requires: [['l:not-1', 'x:reading@0:80', 'c:notes-clavier', 'g:detective']],
    make: (k, s) => ({ spec: SPEC({ type: 'reading', key: 0, hands: 'R', level: 1, length: 14, bpm: 60, seed: s }), mode: 'wait', minutes: 3 }), goals: { new: 80, min: 80, max: 95 } }),
  gm('jeu-oreille', { rank: 1, title: tx('L\'oreille musicale : plus aigu ou plus grave ?'), skills: [tx('Écoute'), tx('Grave et aigu')], learn: 'or-01', competencies: ['hauteurs-entendre'], game: { id: 'oreille', level: 1, rounds: 10 } }),
  gm('jeu-chef', { rank: 1, title: tx('Le chef d\'orchestre : battre la pulsation'), skills: [tx('Pulsation'), tx('Régularité')], learn: 'ry-01', competencies: ['pulsation-jouer'], game: { id: 'chef', level: 1, rounds: 4 }, goals: { new: 75, min: 75, max: 100 } }),
  gm('jeu-detective-1', { rank: 1, title: tx('Le détective des notes (touches blanches)'), skills: [tx('Noms des notes'), tx('Repérage sur le clavier')], learn: 'cours-04', competencies: ['notes-clavier'], game: { id: 'detective', level: 1, rounds: 10 },
    requires: [['l:cours-04', 'l:not-1', 'l:dec-1', 'c:notes-noms', 'c:notes-clavier', 'g:detective', 'g:puzzle', 'x:reading@0:80']] }),
  gm('jeu-puzzle-1', { rank: 1, title: tx('Le puzzle du clavier (touches blanches)'), skills: [tx('Noms des notes')], learn: 'cours-04', competencies: ['notes-noms'], game: { id: 'puzzle', level: 1, rounds: 10 },
    requires: [['l:cours-04', 'l:not-1', 'c:notes-noms', 'c:notes-clavier', 'g:detective', 'g:puzzle', 'x:reading@0:80']] }),
  gm('jeu-memoire-1', { rank: 1, title: tx('Mémoire musicale : rejouer trois notes'), skills: [tx('Mémoire auditive')], learn: 'or-02', competencies: ['memoire-reproduire'], game: { id: 'memoire', level: 1, rounds: 6 },
    requires: [['c:hauteurs-entendre', 'g:oreille', 'l:or-01', 'l:or-02']] }),
  gm('jeu-doigtes-1', { rank: 1, title: tx('Le défi des doigtés : position de Do'), skills: [tx('Numéros des doigts')], learn: 'doig-01', competencies: ['doigts-numeros'], game: { id: 'doigtes', level: 1, rounds: 8 },
    requires: [['l:doig-01', 'l:dec-2', 'c:doigts-numeros', 'g:doigtes', 'x:fiveFinger:R:80']] }),

  // ——— Débutant ———
  ex('lecture-octave', { kind: 'notes', rank: 2, title: tx('Lire et trouver les notes de toute l\'octave'), skills: [tx('Noms des notes'), tx('Repérage sur le clavier')], learn: 'not-4', competencies: ['notes-clavier'], stat: 'reading@2', hands: 'R',
    requires: [['x:reading@1:80', 'l:not-2', 'c:notes-clavier']],
    make: (k, s) => ({ spec: SPEC({ type: 'reading', key: 0, hands: 'R', level: 2, length: 16, bpm: 60, seed: s }), mode: 'wait', minutes: 3 }), goals: { new: 80, min: 80, max: 95 } }),
  ex('lecture-mg', { kind: 'notes-left', rank: 2, title: tx('Lecture de notes à la main gauche'), skills: [tx('Noms des notes'), tx('Main gauche')], learn: 'not-3', competencies: ['notes-clavier'], stat: 'reading:L', hands: 'L',
    requires: [['l:dec-3', 'x:fiveFinger:L:80', 'c:cinq-doigts-jouer'], ['x:reading@1:80', 'l:not-2', 'c:notes-clavier']],
    make: (k, s) => ({ spec: SPEC({ type: 'reading', key: 0, hands: 'L', level: 1, length: 14, bpm: 60, seed: s }), mode: 'wait', minutes: 3 }) }),
  ex('cinq-doigts-sol', { kind: 'five', rank: 2, title: tx('Position de Sol — main droite'), skills: [tx('Position de cinq doigts'), tx('Nouvelle position')], learn: 'dec-2', competencies: ['cinq-doigts-jouer'], stat: 'fiveFinger:R', hands: 'R',
    requires: [['x:fiveFinger:R:85', 'c:cinq-doigts-jouer']],
    make: () => ({ spec: SPEC({ type: 'fiveFinger', key: 7, hands: 'R', bpm: 60, level: 0 }), mode: 'wait', minutes: 2 }), goals: { new: 80, min: 80, max: 95 } }),
  ex('cinq-doigts-mesure', { kind: 'five-tempo', rank: 2, title: tx('Cinq doigts réguliers, en mesure'), skills: [tx('Position de cinq doigts'), tx('Régularité'), tx('Pulsation')], learn: 'dec-2', competencies: ['cinq-doigts-jouer'], stat: 'fiveFinger:R', hands: 'R',
    requires: [['x:fiveFinger:R:90', 'c:cinq-doigts-jouer'], ['c:pulsation-jouer', 'g:chef', 'l:ry-01', 'l:ryt-1']],
    make: () => ({ spec: SPEC({ type: 'fiveFinger', key: 0, hands: 'R', bpm: 66, level: 0 }), mode: 'play', minutes: 2 }), goals: { new: 70, min: 70, max: 92 } }),
  ex('deux-mains-cinq', { kind: 'hands-start', rank: 2, title: tx('Premiers pas à deux mains : position de Do'), skills: [tx('Coordination des mains'), tx('Position de cinq doigts')], learn: 'dm-1', competencies: ['mains-ensemble'], stat: 'fiveFinger:both', hands: 'both', simultaneous: true,
    requires: [['x:fiveFinger:R:85', 'l:dec-2', 'c:cinq-doigts-jouer'], ['x:fiveFinger:L:80', 'l:dec-3']],
    make: () => ({ spec: SPEC({ type: 'fiveFinger', key: 0, hands: 'both', bpm: 52, level: 0 }), mode: 'wait', minutes: 3 }), goals: { new: 70, min: 70, max: 92 } }),
  ex('gamme-do-md', { kind: 'scale', rank: 2, title: tx('Gamme de Do majeur — main droite'), skills: [tx('Gammes'), tx('Passage du pouce')], learn: 'doig-05', competencies: ['gamme-majeure-jouer'], stat: 'scale:R', hands: 'R',
    requires: [['c:doigtes-jouer', 'l:doig-03', 'l:doig-05', 'x:scale:R:80', 'c:gamme-majeure-jouer']],
    make: () => ({ spec: SPEC({ type: 'scale', key: 0, scale: 'major', hands: 'R', octaves: 1, bpm: 60 }), mode: 'wait', minutes: 3 }), goals: { new: 80, min: 80, max: 95 } }),
  ex('rythme-noires', { kind: 'rhythm', rank: 2, title: tx('Rythme : noires, blanches et rondes'), skills: [tx('Rythme'), tx('Pulsation')], learn: 'ryt-1', competencies: ['rythme-simple-jouer'], stat: 'rhythm@1', hands: 'R',
    requires: [['l:ryt-1', 'l:ry-01', 'l:ry-02', 'c:pulsation-jouer', 'c:rythme-simple-jouer', 'x:rhythm:70', 'g:chef']],
    make: (k, s) => ({ spec: SPEC({ type: 'rhythm', key: 0, hands: 'R', level: 1, length: 4, bpm: 72, seed: s }), mode: 'play', minutes: 2 }), goals: { new: 70, min: 70, max: 90 } }),
  ex('intervalles-tonique', { kind: 'intervals', rank: 2, title: tx('Repérer des intervalles depuis Do'), skills: [tx('Intervalles'), tx('Distances sur le clavier')], learn: 'not-4', competencies: [], stat: 'intervals', hands: 'R',
    requires: [['x:reading@1:85', 'l:not-2', 'c:notes-clavier']],
    make: (k, s) => ({ spec: SPEC({ type: 'intervals', key: 0, hands: 'R', level: 0, length: 8, bpm: 60, seed: s }), mode: 'wait', minutes: 3 }), goals: { new: 80, min: 80, max: 95 } }),
  gm('jeu-intervalles-1', { rank: 2, title: tx('Les intervalles mystères (à l\'oreille)'), skills: [tx('Intervalles'), tx('Écoute')], learn: 'or-05', competencies: ['intervalles-entendre'], game: { id: 'intervalles', level: 1, rounds: 8 },
    requires: [['c:contours-entendre', 'c:hauteurs-entendre', 'g:oreille', 'l:or-03']] }),
  gm('jeu-rythme-1', { rank: 2, title: tx('Le rythme mystère (valeurs longues)'), skills: [tx('Rythme')], learn: 'ry-02', competencies: ['rythme-simple-jouer'], game: { id: 'rythme', level: 1, rounds: 5 },
    requires: [['c:pulsation-jouer', 'l:ry-01', 'l:ryt-1', 'g:chef']] }),
  gm('jeu-fugitives-1', { rank: 2, title: tx('Les notes fugitives (clé de sol)'), skills: [tx('Lecture sur la portée')], learn: 'solf-01', competencies: ['lire-cle-sol'], game: { id: 'fugitives', level: 1, rounds: 10 },
    requires: [['c:lire-cle-sol', 'l:solf-01', 'l:le-01', 'g:fugitives']] }),
  gm('jeu-puzzle-2', { rank: 2, title: tx('Le puzzle du clavier (touches noires)'), skills: [tx('Dièses et bémols')], learn: 'cours-06', competencies: ['alterations-savoir'], game: { id: 'puzzle', level: 2, rounds: 10 },
    requires: [['c:alterations-savoir', 'l:cours-06', 'g:puzzle@2']] }),
  gm('jeu-memoire-2', { rank: 2, title: tx('Mémoire musicale : rejouer quatre notes'), skills: [tx('Mémoire auditive')], learn: 'or-03', competencies: ['memoire-reproduire'], game: { id: 'memoire', level: 2, rounds: 6 },
    requires: [['g:memoire@1', 'c:memoire-reproduire']] }),

  // ——— Élémentaire ———
  ex('accords-cadence', { kind: 'chords', rank: 3, title: tx('Enchaîner les accords de Do majeur'), skills: [tx('Accords'), tx('Enchaînements')], learn: 'acc-1', competencies: ['accords-jouer'], stat: 'chords', hands: 'R', simultaneous: true,
    requires: [['c:accords-jouer', 'l:acc-1', 'l:acc-01', 'x:chords:80']],
    make: () => ({ spec: SPEC({ type: 'chords', key: 0, hands: 'R', bpm: 60 }), mode: 'wait', minutes: 3 }), goals: { new: 70, min: 70, max: 92 } }),
  ex('mains-contraire', { kind: 'hands', rank: 3, title: tx('Mouvements parallèle et contraire'), skills: [tx('Coordination des mains'), tx('Mouvement contraire')], learn: 'dm-1', competencies: ['mains-ensemble'], stat: 'contrary', hands: 'both', simultaneous: true,
    requires: [['c:mains-ensemble', 'l:dm-1', 'x:fiveFinger:both:80', 'l:co-02']],
    make: () => ({ spec: SPEC({ type: 'contrary', key: 0, hands: 'both', bpm: 56 }), mode: 'wait', minutes: 4 }), goals: { new: 70, min: 70, max: 92 } }),
  ex('gamme-do-2m', { kind: 'scale-both', rank: 3, title: tx('Gamme de Do majeur à deux mains'), skills: [tx('Gammes'), tx('Coordination des mains')], learn: 'dm-2', competencies: ['gamme-majeure-jouer'], stat: 'scale:both', hands: 'both', simultaneous: true,
    requires: [['x:scale:R:85', 'c:gamme-majeure-jouer'], ['c:mains-ensemble', 'l:dm-1', 'x:fiveFinger:both:80']],
    make: () => ({ spec: SPEC({ type: 'scale', key: 0, scale: 'major', hands: 'both', octaves: 1, bpm: 60 }), mode: 'wait', minutes: 3 }) }),
  ex('rythme-croches', { kind: 'rhythm', rank: 3, title: tx('Rythme : les croches'), skills: [tx('Rythme'), tx('Croches')], learn: 'ryt-2', competencies: ['rythme-simple-jouer'], stat: 'rhythm@2', hands: 'R',
    requires: [['x:rhythm@1:80', 'l:ryt-2', 'l:ry-03', 'c:rythme-simple-jouer']],
    make: (k, s) => ({ spec: SPEC({ type: 'rhythm', key: 0, hands: 'R', level: 2, length: 4, bpm: 72, seed: s }), mode: 'play', minutes: 3 }), goals: { new: 70, min: 70, max: 90 } }),
  ex('cinq-doigts-tonalites', { kind: 'five', rank: 3, title: tx('Positions de Ré et de La — main droite'), skills: [tx('Position de cinq doigts'), tx('Touches noires')], learn: 'dec-2', competencies: ['cinq-doigts-jouer'], stat: 'fiveFinger:R', hands: 'R',
    requires: [['x:fiveFinger:R:90', 'c:cinq-doigts-jouer']],
    make: (k) => ({ spec: SPEC({ type: 'fiveFinger', key: [2, 9].includes(k) ? k : 2, hands: 'R', bpm: 66, level: 0 }), mode: 'wait', minutes: 2 }), keys: [2, 9], goals: { new: 80, min: 80, max: 95 } }),
  gm('jeu-accords-1', { rank: 3, title: tx('Le défi des accords : majeur ou mineur ?'), skills: [tx('Accords'), tx('Écoute')], learn: 'or-07', competencies: ['accords-entendre'], game: { id: 'accords', level: 1, rounds: 8 },
    requires: [['c:intervalles-entendre', 'c:accords-entendre', 'l:cours-14', 'l:or-07', 'g:intervalles']] }),
  gm('jeu-memoire-3', { rank: 3, title: tx('Mémoire musicale : rejouer cinq notes'), skills: [tx('Mémoire auditive')], learn: 'or-04', competencies: ['memoire-reproduire'], game: { id: 'memoire', level: 3, rounds: 6 },
    requires: [['g:memoire@2', 'c:memoire-reproduire']] }),

  // ——— Intermédiaire ———
  ex('dechiffrage-1', { kind: 'melody', rank: 4, title: tx('Déchiffrer une courte mélodie'), skills: [tx('Lecture à vue'), tx('Rythme')], learn: 'pm-1', competencies: ['dechiffrer-phrase'], stat: 'sight', hands: 'R',
    requires: [['c:jouer-cle-sol', 'c:dechiffrer-phrase', 'l:le-02', 'x:sight:70', 'x:reading@2:85']],
    make: (k, s) => ({ spec: SPEC({ type: 'sight', engine: 2,key: 0, hands: 'R', level: 1, length: 6, bpm: 60, seed: s }), mode: 'play', minutes: 4 }), goals: { new: 70, min: 70, max: 90 } }),
  ex('agilite-md', { kind: 'agility', rank: 4, title: tx('Agilité (Hanon n° 1) — main droite'), skills: [tx('Dextérité'), tx('Régularité')], learn: 'int-5', competencies: ['vitesse-precision'], stat: 'hanon:R', hands: 'R',
    requires: [['c:doigtes-jouer', 'x:scale:R:85', 'c:gamme-majeure-jouer']],
    make: () => ({ spec: SPEC({ type: 'hanon', key: 0, hands: 'R', bpm: 60 }), mode: 'play', minutes: 4 }), goals: { new: 70, min: 70, max: 90 } }),
  ex('gammes-sol-fa', { kind: 'scale', rank: 4, title: tx('Gammes de Sol et de Fa majeur à deux mains'), skills: [tx('Gammes'), tx('Armures')], learn: 'int-1', competencies: ['gamme-majeure-jouer'], stat: 'scale:both', hands: 'both', simultaneous: true, keys: [7, 5],
    requires: [['x:scale:both:85', 'c:gamme-majeure-jouer']],
    make: (k) => ({ spec: SPEC({ type: 'scale', key: [7, 5].includes(k) ? k : 7, scale: 'major', hands: 'both', octaves: 1, bpm: 72 }), mode: 'wait', minutes: 3 }), goals: { new: 80, min: 80, max: 95 } }),
  ex('arpege-do', { kind: 'arpeggio', rank: 4, title: tx('Arpège de Do majeur à deux mains'), skills: [tx('Arpèges'), tx('Passage du pouce')], learn: 'int-4', competencies: ['arpeges-jouer'], stat: 'arpeggio', hands: 'both', simultaneous: true,
    requires: [['x:scale:both:80', 'c:gamme-majeure-jouer'], ['c:doigtes-jouer', 'l:doig-07', 'x:arpeggio:70', 'x:scale:both:90']],
    make: () => ({ spec: SPEC({ type: 'arpeggio', key: 0, hands: 'both', bpm: 72 }), mode: 'wait', minutes: 3 }) }),
  ex('accords-tonalites', { kind: 'chords', rank: 4, title: tx('Cadences en Sol majeur et La mineur'), skills: [tx('Accords'), tx('Tonalités')], learn: 'acc-3', competencies: ['accords-jouer'], stat: 'chords', hands: 'R', simultaneous: true, keys: [7, 9],
    requires: [['x:chords:85', 'c:accords-jouer']],
    make: (k) => ({ spec: SPEC({ type: 'chords', key: k === 9 ? 9 : 7, minor: k === 9, hands: 'R', bpm: 64 }), mode: 'wait', minutes: 3 }) }),
  ex('renversements', { kind: 'inversions', rank: 4, title: tx('Renversements de l\'accord de Do'), skills: [tx('Accords'), tx('Renversements')], learn: 'acc-2', competencies: ['enchainements-jouer'], stat: 'inversions', hands: 'R', simultaneous: true,
    requires: [['x:chords:85', 'c:accords-jouer', 'l:acc-02']],
    make: () => ({ spec: SPEC({ type: 'inversions', key: 0, hands: 'R', bpm: 60 }), mode: 'wait', minutes: 3 }) }),
  gm('jeu-gammes-1', { rank: 4, title: tx('Les gammes en action : majeure ou mineure ?'), skills: [tx('Gammes'), tx('Écoute')], learn: 'or-09', competencies: ['gammes-entendre'], game: { id: 'gammes', level: 1, rounds: 6 },
    requires: [['c:accords-entendre', 'l:or-09', 'g:accords']] }),

  // ——— Avancé ———
  ex('agilite-2m', { kind: 'agility', rank: 5, title: tx('Agilité (Hanon n° 1) à deux mains'), skills: [tx('Dextérité'), tx('Coordination des mains')], learn: 'ava-4', competencies: ['vitesse-precision'], stat: 'hanon:both', hands: 'both', simultaneous: true,
    requires: [['x:hanon:R:85', 'c:vitesse-precision']],
    make: () => ({ spec: SPEC({ type: 'hanon', key: 0, hands: 'both', bpm: 72 }), mode: 'play', minutes: 4 }), goals: { new: 70, min: 70, max: 90 } }),
  ex('gamme-2-octaves', { kind: 'scale', rank: 5, title: tx('Gammes sur deux octaves (Ré, Mi majeur)'), skills: [tx('Gammes'), tx('Vélocité')], learn: 'ava-1', competencies: ['gamme-majeure-jouer'], stat: 'scale:both', hands: 'both', simultaneous: true, keys: [2, 4],
    requires: [['x:scale:both:90']],
    make: (k) => ({ spec: SPEC({ type: 'scale', key: [2, 4].includes(k) ? k : 2, scale: 'major', hands: 'both', octaves: 2, bpm: 84, level: 3 }), mode: 'play', minutes: 4 }), goals: { new: 75, min: 75, max: 92 } }),
  ex('dechiffrage-2', { kind: 'melody', rank: 5, title: tx('Déchiffrer une mélodie plus longue'), skills: [tx('Lecture à vue'), tx('Rythme')], learn: 'pm-1', competencies: ['dechiffrer-phrase'], stat: 'sight', hands: 'R',
    requires: [['x:sight:80', 'c:dechiffrer-phrase']],
    make: (k, s) => ({ spec: SPEC({ type: 'sight', engine: 2,key: [0, 7, 5].includes(k) ? k : 0, hands: 'R', level: 2, length: 8, bpm: 66, seed: s }), mode: 'play', minutes: 4 }), goals: { new: 70, min: 70, max: 90 } }),
  ex('rythme-pointees', { kind: 'rhythm', rank: 5, title: tx('Rythme : pointées et syncopes'), skills: [tx('Rythme'), tx('Syncopes')], learn: 'ryt-3', competencies: ['rythme-avance-jouer'], stat: 'rhythm@3', hands: 'R',
    requires: [['x:rhythm@2:80', 'c:rythme-avance-jouer', 'l:ryt-3']],
    make: (k, s) => ({ spec: SPEC({ type: 'rhythm', key: 0, hands: 'R', level: 3, length: 4, bpm: 72, seed: s }), mode: 'play', minutes: 3 }), goals: { new: 70, min: 70, max: 90 } }),

  // ——— Virtuose ———
  ex('chromatique', { kind: 'scale', rank: 6, title: tx('Gamme chromatique sur deux octaves'), skills: [tx('Gammes'), tx('Vélocité')], learn: 'vir-1', competencies: ['gammes-mineures-jouer'], stat: 'scale:R', hands: 'R',
    requires: [['x:scale:both:90', 'c:gammes-mineures-jouer']],
    make: () => ({ spec: SPEC({ type: 'scale', key: 0, scale: 'chromatic', hands: 'R', octaves: 2, bpm: 96, level: 3 }), mode: 'play', minutes: 4 }), goals: { new: 80, min: 80, max: 95 } }),
  ex('agilite-rapide', { kind: 'agility', rank: 6, title: tx('Agilité rapide à deux mains'), skills: [tx('Vélocité'), tx('Régularité')], learn: 'vir-2', competencies: ['vitesse-precision'], stat: 'hanon:both', hands: 'both', simultaneous: true,
    requires: [['x:hanon:both:85']],
    make: () => ({ spec: SPEC({ type: 'hanon', key: 0, hands: 'both', bpm: 100 }), mode: 'play', minutes: 4 }), goals: { new: 80, min: 80, max: 95 } }),
  ex('accords-gamme', { kind: 'diatonic', rank: 6, title: tx('Les accords de la gamme (Mi bémol, Si bémol)'), skills: [tx('Accords'), tx('Harmonie')], learn: 'vir-4', competencies: ['accords-avances-jouer'], stat: 'diatonic', hands: 'R', simultaneous: true, keys: [3, 10],
    requires: [['x:inversions:85', 'c:enchainements-jouer']],
    make: (k) => ({ spec: SPEC({ type: 'diatonic', key: [3, 10].includes(k) ? k : 3, hands: 'R', bpm: 72 }), mode: 'wait', minutes: 3 }), goals: { new: 80, min: 80, max: 95 } }),
  ex('gamme-si-2-oct', { kind: 'scale', rank: 6, title: tx('Gammes de Si et Fa dièse majeur, deux octaves'), skills: [tx('Gammes'), tx('Touches noires')], learn: 'vir-3', competencies: ['gamme-majeure-jouer'], stat: 'scale:both', hands: 'both', simultaneous: true, keys: [11, 6],
    requires: [['x:scale:both:90']],
    make: (k) => ({ spec: SPEC({ type: 'scale', key: [11, 6].includes(k) ? k : 11, scale: 'major', hands: 'both', octaves: 2, bpm: 96, level: 3 }), mode: 'play', minutes: 4 }), goals: { new: 80, min: 80, max: 95 } }),
];

const BY_ID = new Map(ACTIVITIES.map((a) => [a.id, a]));
export const activityById = (id) => BY_ID.get(id) || null;

// ——— Prérequis ———

const TYPE_LABELS = { reading: tx('Lecture de notes'), fiveFinger: tx('Position de cinq doigts'), scale: tx('Gamme'), arpeggio: tx('Arpège'), chords: tx('Accords'), inversions: tx('Renversements'), diatonic: tx('Accords de la gamme'), rhythm: tx('Rythme'), hanon: tx('Agilité'), sight: tx('Déchiffrage'), intervals: tx('Intervalles'), contrary: tx('Coordination des mains') };
const READING_LEVELS = [tx('Do, Ré, Mi'), tx('cinq notes'), tx('toute l\'octave')];
const HAND_LABELS = { R: tx('main droite'), L: tx('main gauche'), both: tx('deux mains') };
/** Libellé lisible d'une clé de statistiques (« reading@1 » → « Lecture de notes, cinq notes »). */
export function statLabel(key) {
  const [head, hands] = key.split(':');
  const [type, level] = head.split('@');
  const parts = [TYPE_LABELS[type] || type];
  if (level != null) parts.push(type === 'reading' ? READING_LEVELS[Number(level)] || `niveau ${level}` : `niveau ${level}`);
  if (hands) parts.push(HAND_LABELS[hands] || hands);
  return parts.join(', ');
}

/** Une alternative de prérequis est-elle satisfaite ? Retourne un texte de justification, ou null. */
function token(t, p, lessonTitle) {
  const [kind, ...rest] = t.split(':');
  if (kind === 'l') return p.taught.has(rest[0]) ? tx`leçon « ${lessonTitle(rest[0])} » validée` : null;
  if (kind === 'c') return p.secure(rest[0]) ? tx`compétence « ${p.comp.get(rest[0])?.title || rest[0]} » assurée` : null;
  if (kind === 'x') {
    const min = Number(rest[rest.length - 1]);
    const key = rest.slice(0, -1).join(':');
    const st = exerciseStats(p, key);
    return st.best != null && st.best >= min ? tx`exercice « ${statLabel(key)} » déjà joué en entier avec ${Math.round(st.best)} %` : null;
  }
  if (kind === 'g') {
    const [id, lv] = rest[0].split('@');
    const g = p.games.get(id);
    if (!g) return null;
    const s = lv ? g.levels[lv] : { rounds: g.rounds, first: g.first };
    return s && s.rounds >= ADAPTIVE_RULES.gameMinRounds && s.first / s.rounds >= ADAPTIVE_RULES.gameRateOk ? tx`jeu déjà réussi (${Math.round((s.first / s.rounds) * 100)} % de manches du premier coup)` : null;
  }
  return null;
}

/**
 * Accessibilité d'une activité pour un profil : { ok, why, reason } — `why` : ce qui prouve les prérequis ;
 * `reason` : ce qui manque. Une activité d'un niveau déjà validé est accessible ; une activité du niveau en cours (ou
 * au-dessus) exige que CHAQUE groupe de prérequis soit prouvé par une donnée réelle.
 */
export function accessibility(a, p, lessonTitle = (id) => id) {
  if (a.simultaneous && !p.hardware.simultaneous) return { ok: false, reason: tx('notes simultanées impossibles avec la souris seule (branchez un clavier MIDI ou activez le clavier d\'ordinateur)') };
  // jamais plus d'un niveau au-dessus du niveau en cours, même si des prérequis isolés sont démontrés
  if (a.rank > p.rank + ADAPTIVE_RULES.maxRankAbove) return { ok: false, reason: tx`activité de niveau ${LEVEL_NAMES[a.rank - 1]}, trop éloignée du niveau en cours (${LEVEL_NAMES[p.rank - 1]})` };
  // 2.0 : notions enseignées et mains travaillées (pedagogy.js) — condition nécessaire de tout défi d'entraînement
  const gate = p.notions ? activityGate({ ...a, hands: a.hands || 'R' }, p.notions, lessonTitle) : { ok: true, proofs: [] };
  if (!gate.ok) return { ok: false, reason: gate.reason, gate: true };
  const proofs = [...gate.proofs];
  // prérequis de progression de l'activité (étape précédente réussie…) : le contournement « niveau déjà validé » des
  // versions 1.5 et antérieures est supprimé (il laissait passer des activités sans aucun prérequis démontré)
  // une même leçon n'est citée qu'une fois dans la justification (notion enseignée ET prérequis de progression)
  const title = (txt) => /[«“„](.+?)[»”“]/.exec(txt)?.[1]?.trim(); // titre cité, quels que soient les guillemets de la langue
  const cited = (txt) => { const m = title(txt); return Boolean(m) && proofs.some((x) => title(x) === m); };
  for (const group of a.requires) {
    const found = group.map((t) => token(t, p, lessonTitle)).find(Boolean);
    if (!found) return { ok: false, reason: tx`prérequis non démontré (${group.join(tx(' ou '))})` };
    if (!cited(found)) proofs.push(found);
  }
  const lessonProof = gate.lesson || null;
  return { ok: true, why: [...new Set(proofs)].join(SEMICOLON) || tx('notions enseignées'), lesson: lessonProof };
}

/** Notes simultanées acceptables dans un morceau pour ce profil. */
export function maxPolyphony(p) {
  const base = ADAPTIVE_RULES.polyphonyByLevel[Math.max(0, Math.min(5, p.level))];
  return p.secure('accords-jouer') ? Math.max(base, 3) + (p.secure('enchainements-jouer') ? 1 : 0) : base;
}

/**
 * L'élève a-t-il appris à jouer à deux mains ? (2.0 : leçon de coordination validée, épreuve à deux mains réussie, ou
 * « mains ensemble » réussie sur plusieurs jours — et chaque main travaillée.) Une pièce jouée en mode Attente à deux
 * mains ne suffit plus : ce mode attend chaque note, on peut y jouer une main après l'autre.
 */
export function coordinates(p) {
  if (p.notions) return p.notions.handIntroduced('both');
  return p.secure('mains-ensemble') || p.secure('melodie-accompagnee') || p.taught.has('dm-1') || p.taught.has('co-01') || p.taught.has('cours-12');
}

/**
 * Un morceau convient-il à ce profil (pour un défi) ? Niveau inconnu ou trop élevé, trop de notes simultanées, deux
 * mains sans coordination démontrée : écarté, avec la raison. `stretch` : un niveau au-dessus, sous conditions.
 */
export function pieceSuitability(piece, p, { stretch = false } = {}) {
  if (piece.level == null) return { ok: false, reason: tx('niveau du morceau inconnu') };
  const max = p.level + (stretch ? 1 : 0);
  if (piece.level > max) return { ok: false, reason: tx`morceau de niveau ${PIECE_LEVEL_NAMES[piece.level]} au-dessus du vôtre (${LEVEL_NAMES[p.level]})` };
  // 2.0 : jouer un morceau suppose d'avoir appris à trouver les notes au clavier et à jouer de la main droite
  if (p.notions && !(p.notions.introduced('notes-clavier') && p.notions.handIntroduced('R'))) return { ok: false, reason: tx('trouver les notes au clavier : pas encore enseigné') };
  const poly = maxPolyphony(p);
  if (piece.polyphony != null && piece.polyphony > poly) return { ok: false, reason: tx`jusqu'à ${piece.polyphony} notes simultanées (au plus ${poly} pour votre niveau et vos compétences)` };
  if (piece.polyphony == null && p.level < 2) return { ok: false, reason: tx('nombre de notes simultanées inconnu') };
  // notes simultanées : vérifié avant le choix des mains (même à une main, un morceau à accords demande un clavier)
  if ((piece.polyphony ?? 1) > 1 && !p.hardware.simultaneous) return { ok: false, reason: tx('notes simultanées impossibles avec la souris seule') };
  const two = piece.hands !== 1; // inconnu : prudence, on considère deux mains
  if (two && !coordinates(p)) {
    if (stretch) return { ok: false, reason: tx('deux mains sans coordination encore apprise') };
    return { ok: true, hands: 'R', note: tx('main droite seule (jeu à deux mains pas encore appris)') };
  }
  return { ok: true, hands: two ? 'both' : 'R' };
}

// ——— Objectifs ———

const round5 = (x) => Math.round(x / 5) * 5;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/**
 * Objectif d'une activité : premier essai → objectif « découverte » de l'activité ; sinon résultat récent (passages
 * complets) + 5, borné par l'activité ; difficulté récurrente → résultat récent + 5 sur une version plus lente et plus
 * courte (borne basse abaissée de 10). Jamais un seuil unique pour tout.
 */
export function goalFor(a, stats, category) {
  const g = a.goals;
  const recent = stats?.recent;
  if (category === 'struggle' && recent != null) return clamp(round5(recent + 5), g.min - 10, g.max);
  if (recent == null) return g.new;
  // révision : retrouver son niveau (jamais au-dessus du meilleur résultat déjà obtenu)
  if (category === 'review') return clamp(Math.floor(Math.min(stats.best ?? recent, recent + 5) / 5) * 5, g.min, g.max);
  return clamp(round5(recent + 5), g.min, g.max);
}

// ——— Candidats ———

function activityStats(a, p) {
  if (a.type === 'game') {
    const g = p.games.get(a.game.id);
    const L = g?.levels?.[a.game.level];
    if (!L) return { done: false, recent: null, best: null, attempts: 0, elapsed: g?.lastAt && p.today ? daysSince(g.lastAt, p.today) : null };
    const rate = (L.first / L.rounds) * 100;
    return { done: true, recent: rate, best: rate, attempts: L.rounds, fullAttempts: Math.floor(L.rounds / a.game.rounds) || 1, elapsed: g.lastAt && p.today ? daysSince(g.lastAt, p.today) : null };
  }
  const st = exerciseStats(p, a.stat);
  return { done: st.fullAttempts > 0, recent: st.recent, best: st.best, attempts: st.attempts, fullAttempts: st.fullAttempts, elapsed: st.elapsed };
}
function daysSince(at, today) { return Math.round((new Date(`${today}T12:00:00Z`) - new Date(`${String(at).slice(0, 10)}T12:00:00Z`)) / 86400000); }

/** Catégorie pédagogique d'une activité accessible (ou null : rien de pertinent à en faire aujourd'hui). */
function categorize(a, st, p, rules) {
  const states = a.competencies.map((id) => p.comp.get(id)).filter(Boolean);
  const struggling = states.some((c) => c.state === 'learning' && c.attempts >= 4 && (c.failed + c.aided) >= 2 && (c.recent ?? 1) < 0.5);
  if (st.done && (st.fullAttempts ?? 0) >= rules.struggleAttempts && (st.recent ?? 100) < rules.struggleBelow) return 'struggle';
  if (st.done && (st.recent ?? 100) < rules.failedBelow) return 'struggle';
  if (struggling && st.done) return 'struggle';
  if (st.done && (st.recent ?? 0) >= rules.masteredRecent && (st.elapsed ?? 99) < rules.reviewAfterDays) return null;
  if (states.some((c) => c.state === 'review') && st.done) return 'review';
  if (st.done && (st.best ?? 0) >= rules.reviewBest && (st.elapsed ?? 0) >= rules.reviewAfterDays) return 'review';
  if (st.done) return 'consolidate';
  // nouveauté : ni trop facile pour le niveau (sauf au début), ni une compétence déjà consolidée ailleurs
  if (a.rank < p.rank - 1) return null;
  if (states.length && states.every((c) => c.state === 'consolidated')) return null;
  return 'new';
}

const KEYS_BY_RANK = [[0], [0, 7, 5], [0, 7, 5, 9], [7, 5, 2, 9, 4], [2, 4, 10, 3, 9], [11, 1, 6, 3, 8]];

/** Spécification (et durée) de l'activité, plus lente et plus courte pour une difficulté récurrente. */
function made(a, p, seed, category) {
  if (a.type === 'game') {
    return { game: { ...a.game }, mode: 'game', minutes: Math.max(2, Math.round(a.game.rounds * 0.4)) };
  }
  const keys = a.keys || KEYS_BY_RANK[Math.min(5, p.rank - 1)];
  const key = keys[seed % keys.length];
  const m = a.make(key, seed % 1000, p);
  const spec = { ...m.spec };
  if (category === 'struggle') {
    spec.bpm = Math.max(40, Math.round((spec.bpm || 60) * 0.8));
    if (spec.length) spec.length = Math.max(6, Math.round(spec.length * 0.7));
    if (spec.octaves > 1) spec.octaves = 1;
  }
  return { spec, mode: m.mode, minutes: m.minutes };
}

function pieceCandidates(p, rules) {
  const out = [];
  const L = p.level;
  const bestAtLevel = Math.max(0, ...p.pieces.filter((x) => x.level != null && x.level >= L && x.fullBest != null).map((x) => x.fullBest));
  for (const piece of p.pieces) {
    const fit = pieceSuitability(piece, p);
    if (fit.ok) {
      if (piece.worked) {
        const best = piece.fullBest;
        if (best >= rules.reviewBest && (piece.elapsed ?? 0) >= 5) out.push({ category: 'review', piece, fit, relevance: piece.elapsed });
        else if (best >= 40 && best < 92) out.push({ category: 'consolidate', piece, fit, relevance: 92 - best });
      } else if (piece.attempts === 0 && piece.level >= L - 1) {
        out.push({ category: 'new', piece, fit, relevance: piece.level });
      }
      continue;
    }
    if (piece.level === L + 1 && bestAtLevel >= rules.stretchNeedsBest && !piece.worked) {
      const s = pieceSuitability(piece, p, { stretch: true });
      if (s.ok) out.push({ category: 'stretch', piece, fit: s, relevance: 1 });
    }
  }
  return out;
}

/**
 * Activités et morceaux proposables à ce profil, chacun avec sa catégorie et sa justification.
 * `lessonTitle(id)` : titre d'une leçon (pour les explications).
 */
export function candidatesFor(p, { lessonTitle = (id) => id, rules = ADAPTIVE_RULES } = {}) {
  const out = [];
  for (const a of ACTIVITIES) {
    const acc = accessibility(a, p, lessonTitle);
    if (!acc.ok) continue;
    const st = activityStats(a, p);
    const category = categorize(a, st, p, rules);
    if (!category) continue;
    const relevance = category === 'struggle' ? 100 - (st.recent ?? 0) : category === 'review' ? (st.elapsed ?? 0) : category === 'consolidate' ? 100 - (st.recent ?? 0) : a.rank;
    out.push({ category, activity: a, stats: st, access: acc, relevance });
  }
  return [...out, ...pieceCandidates(p, rules)];
}

// ——— Choix du défi ———

function rngOf(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pct = (x) => `${Math.round(x)}${PERCENT}`;

function whyFor(c) {
  const a = c.activity;
  const st = c.stats;
  if (c.piece) {
    const pc = c.piece;
    if (c.category === 'review') return tx`Vous avez joué « ${pc.title} » en entier avec ${pct(pc.fullBest)}, il y a ${pc.elapsed} jours : une révision pour le garder en mémoire.`;
    if (c.category === 'consolidate') return tx`Meilleur passage complet de « ${pc.title} » : ${pct(pc.fullBest)}. Un nouveau passage pour progresser${c.fit.note ? ` (${c.fit.note})` : ''}.`;
    if (c.category === 'stretch') return tx`Un morceau un peu plus exigeant (niveau ${PIECE_LEVEL_NAMES[pc.level]}) : vous réussissez déjà des morceaux de votre niveau à plus de ${ADAPTIVE_RULES.stretchNeedsBest} %, et celui-ci ne dépasse pas ${maxPolyphonyText(pc)}.`;
    return tx`Morceau de votre niveau (${PIECE_LEVEL_NAMES[pc.level]}) que vous n'avez pas encore joué en entier${c.fit.note ? ` — ${c.fit.note}` : ''}.`;
  }
  if (c.category === 'struggle') {
    const facts = a.type === 'game' ? tx`${pct(st.recent ?? 0)} de manches réussies du premier coup à « ${a.title} »` : (st.fullAttempts ?? 0) > 1 ? tx`vos derniers passages complets de « ${a.title} » sont à ${pct(st.recent ?? 0)} en moyenne` : tx`votre passage complet de « ${a.title} » a donné ${pct(st.recent ?? 0)}`;
    return tx`${facts.charAt(0).toUpperCase()}${facts.slice(1)} : on le retravaille ${a.type === 'game' ? tx('au même niveau, avec de nouvelles questions') : tx('plus lentement (80 % du tempo) et en plus court')}, avec un objectif accessible.`;
  }
  if (c.category === 'review') return tx`Déjà réussi (${pct(st.best ?? st.recent ?? 0)})${st.elapsed != null ? ` il y a ${st.elapsed} jour${st.elapsed > 1 ? 's' : ''}` : ''} : une révision pour consolider la mémoire à long terme (${c.access.why}).`;
  if (c.category === 'consolidate') return tx`Notion ${c.access.why} ; pratiquée récemment (résultat récent ${pct(st.recent ?? 0)} sur ${st.fullAttempts ?? 1} passage${(st.fullAttempts ?? 1) > 1 ? 's' : ''} complet${(st.fullAttempts ?? 1) > 1 ? 's' : ''}) : un nouveau passage, avec de nouvelles notes, pour la consolider. Une seule réussite ne suffit pas à la considérer comme acquise.`;
  return tx`Première mise en pratique d'une notion déjà apprise : ${c.access.why}.`;
}
function maxPolyphonyText(pc) { return pc.polyphony != null ? tx`${pc.polyphony} note${pc.polyphony > 1 ? 's' : ''} simultanée${pc.polyphony > 1 ? 's' : ''}` : tx('quelques notes simultanées'); }

const CATEGORY_LABELS = { struggle: tx('Difficulté à retravailler'), review: tx('Révision'), consolidate: tx('Consolidation'), new: tx('Première mise en pratique'), stretch: tx('Un peu plus exigeant'), fallback: tx('Exercice élémentaire'), discover: tx('Découverte') };
export { CATEGORY_LABELS };

/** Construit l'objet défi (format commun : exercice du lecteur, jeu, morceau ou leçon de découverte). */
function buildChallenge(c, { p, day, tag, seed, special = false }) {
  const base = { engine: ENGINE_VERSION, day, tag, category: c.category, categoryLabel: CATEGORY_LABELS[c.category], why: c.why || whyFor(c), level: LEVEL_NAMES[p.rank - 1], special, reward: special ? 'special' : undefined };
  if (c.category === 'discover' && c.lesson) {
    return {
      ...base, kind: 'lesson', activityId: `lecon:${c.lesson.id}`, title: tx`Découvrir : ${c.lesson.title}`, lesson: c.lesson, learn: c.lesson.id, learnDone: false,
      skills: c.lesson.skills || [tx('Découverte')], minutes: c.lesson.minutes || 6, mode: 'lesson', goal: null, measure: tx('Leçon : la valider en réussissant ses étapes (objectif de la leçon).'),
      description: tx`Suivre et valider la leçon « ${c.lesson.title} ». C'est une découverte : la notion n'a pas encore été enseignée.`,
    };
  }
  if (c.piece) {
    const pc = c.piece;
    const goal = c.category === 'stretch' || c.category === 'new' ? 60 : clamp(round5((pc.fullBest ?? 55) + 5), 60, 92);
    const hands = c.fit.hands || 'both';
    return {
      ...base, kind: 'piece', activityId: `piece:${pc.id}`, title: c.category === 'stretch' ? tx('Un morceau un peu plus exigeant') : c.category === 'review' ? tx('Réviser un morceau') : tx('Progresser sur un morceau'),
      description: tx`Atteindre ${goal} % de précision sur « ${pc.title} » en mode Attente${hands === 'R' ? tx(', main droite seule') : ''}, sur tout le morceau.`,
      pieceId: pc.id, pieceTitle: pc.title, hands, mode: 'wait', goal, skills: [tx('Répertoire'), tx('Précision')], minutes: 5, measure: MEASURES.piece,
    };
  }
  const a = c.activity;
  const m = made(a, p, seed, c.category);
  let goal = goalFor(a, c.stats, c.category);
  const title = special ? tx`Défi spécial du dimanche — ${a.title}` : a.title;
  // leçon de référence : celle qui a réellement enseigné la notion à cet élève (2.0), sinon la leçon de l'activité
  const learn = c.access?.lesson || a.learn;
  const learnDone = Boolean(learn && p.taught?.has(learn));
  if (a.type === 'game') {
    const rounds = special ? Math.round(a.game.rounds * 1.5) : a.game.rounds;
    // arrondi au plus proche (1.5.1) : arrondir au-dessus donnait 5 / 6 (83 %) pour un objectif de découverte de 70 %
    const goalCount = Math.max(1, Math.min(rounds, Math.round((goal / 100) * rounds)));
    goal = Math.round((goalCount / rounds) * 100);
    return {
      ...base, kind: 'game', activityId: a.id, title, skills: a.skills, learn, learnDone, competencies: a.competencies, hands: a.hands || 'R', minutes: special ? Math.round(m.minutes * 1.5) : m.minutes,
      game: { ...m.game, rounds, goalCount, challengeTag: tag }, mode: 'game', goal, measure: MEASURES.game,
      description: tx`Réussir au moins ${goalCount} manche${goalCount > 1 ? 's' : ''} sur ${rounds} du premier coup.`,
    };
  }
  const spec = { ...m.spec };
  if (special) {
    if (spec.length) spec.length = Math.round(spec.length * 1.5);
    else if (['scale', 'arpeggio'].includes(spec.type) && (exerciseStats(p, a.stat).best ?? 0) >= 90 && p.level >= 2) spec.octaves = 2;
  }
  return {
    ...base, kind: a.kind, activityId: a.id, title, skills: a.skills, learn, learnDone, competencies: a.competencies, hands: spec.hands || a.hands || 'R', minutes: special ? Math.round(m.minutes * 1.5) : m.minutes,
    spec: { ...spec, title: `${special ? tx('Défi spécial') : tx('Défi du jour')} — ${a.title}`, challengeTag: tag }, mode: m.mode, goal, measure: MEASURES[m.mode],
    description: tx`Objectif : ${goal} % de précision${m.mode === 'play' ? tx(', en mesure') : ''}, sur tout l'exercice${c.category === 'struggle' ? tx(' (version plus lente et plus courte)') : ''}.`,
  };
}

/** Activité de repli (versions antérieures) : la position de Do à la main droite. */
const FALLBACK = 'cinq-doigts-md';

/**
 * Leçon de découverte (2.0) : la première leçon du programme non validée dont les prérequis conseillés sont validés.
 * `program` : [{ id, title, course, minutes, prereqs: [...] }] dans l'ordre des modules. Sert quand aucune activité
 * d'entraînement ne porte sur des notions déjà enseignées : le défi est alors annoncé comme une DÉCOUVERTE.
 */
export function discoveryLesson(p, program = [], exclude = []) {
  return program.find((l) => !p.taught.has(l.id) && !exclude.includes(l.id) && (l.prereqs || []).every((x) => p.taught.has(x))) || null;
}
function discoveryCandidate(p, program, exclude = []) {
  // variété : la leçon proposée hier n'est pas reproposée aujourd'hui si une autre leçon accessible existe
  const yesterday = (p.recentChallenges || []).slice(0, 1).map((r) => String(r.activity || '').replace(/^lecon:/, ''));
  const l = discoveryLesson(p, program, [...exclude, ...yesterday]) || discoveryLesson(p, program, exclude);
  if (!l) return null;
  return { category: 'discover', lesson: l, activity: { id: `lecon:${l.id}`, kind: 'lesson', title: tx`Découvrir : ${l.title}`, rank: 1, type: 'lesson', goals: { min: 0 } }, why: tx`Aucune activité d'entraînement ne porte encore sur des notions que vous avez apprises : on commence par découvrir la suite du programme (leçon « ${l.title} »${l.prereqs?.length ? tx(', prérequis validés') : tx(', sans prérequis')}).` };
}

/**
 * Défi du jour adapté. `profile` : buildLearnerProfile(...) ; `profileId`, `day` (AAAA-MM-JJ) ; `weekday` (0 =
 * dimanche : version longue). Retourne le défi (avec `category`, `why`, `measure`) — reproductible pour (profil, jour,
 * données).
 */
export function adaptiveChallenge({ profile: p, profileId, day, weekday = new Date(`${day}T12:00:00`).getDay(), lessonTitle = (id) => id, rules = ADAPTIVE_RULES, program = [] }) {
  const seed = seedOf(`${profileId}|${day}|adaptatif`);
  const rnd = rngOf(seed);
  const tag = `jour:${day}`;
  let cands = candidatesFor(p, { lessonTitle, rules });
  // variété : ni la même activité ni la même famille que les défis des derniers jours, si une autre convient
  const idOf = (c) => (c.piece ? `piece:${c.piece.id}` : c.activity.id);
  const recentSame = p.recentChallenges.slice(0, rules.avoidSameDays);
  const recentFamily = p.recentChallenges.slice(0, rules.avoidLastDays);
  const fresh = cands.filter((c) => !recentSame.some((r) => r.activity === idOf(c)) && !recentFamily.some((r) => (!c.piece && r.kind === c.activity.kind) || (c.piece && (r.kind === 'piece' || r.kind === 'improve'))));
  const notSame = cands.filter((c) => !recentSame.slice(0, rules.avoidLastDays).some((r) => r.activity === idOf(c)));
  if (fresh.length) cands = fresh; else if (notSame.length) cands = notSame;
  if (!cands.length) {
    // 2.0 : rien d'enseigné qui convienne → défi de DÉCOUVERTE annoncé comme tel (jamais un faux entraînement)
    const d = discoveryCandidate(p, program);
    if (d) return buildChallenge(d, { p, day, tag, seed });
    const a = activityById(FALLBACK);
    return buildChallenge({ category: 'fallback', activity: a, stats: activityStats(a, p), access: { why: tx('exercice élémentaire') }, why: tx('Aucune activité ne correspond encore à vos données avec certitude : voici un exercice élémentaire pour commencer sans risque.') }, { p, day, tag, seed, special: weekday === 0 });
  }
  const byCat = {};
  for (const c of cands) (byCat[c.category] ||= []).push(c);
  const yesterday = p.recentChallenges[0]?.category;
  const cats = Object.keys(byCat);
  const weights = cats.map((k) => (rules.weights[k] || 1) * (k === yesterday && cats.length > 1 ? 0.5 : 1));
  let x = rnd() * weights.reduce((s, w) => s + w, 0);
  let cat = cats[0];
  for (let i = 0; i < cats.length; i++) { x -= weights[i]; if (x <= 0) { cat = cats[i]; break; } }
  const list = byCat[cat].sort((a, b) => b.relevance - a.relevance);
  const pick = list[Math.floor(rnd() * Math.min(3, list.length))];
  return buildChallenge(pick, { p, day, tag, seed, special: weekday === 0 });
}

/** Étape du défi de la semaine à partir d'un candidat (exercice, jeu ou leçon de découverte). */
function weeklyStep(c, { p, tag, index, seed, id = `e${index + 1}` }) {
  const ch = buildChallenge(c, { p, day: tag, tag: `${tag}:${id}`, seed });
  if (ch.kind === 'lesson') {
    return { id, kind: 'lesson', activityId: ch.activityId, title: `${index + 1}. ${ch.title}`, skills: ch.skills, minutes: ch.minutes, learn: ch.learn, lesson: ch.lesson, mode: 'lesson', goal: null, category: 'discover', why: ch.why, measure: ch.measure, hands: 'R' };
  }
  const goal = c.activity.type === 'game' ? ch.goal : Math.max(c.activity.goals.min - 5, ch.goal - 5);
  const step = { id, kind: ch.kind, activityId: ch.activityId, title: `${index + 1}. ${c.activity.title}`, skills: ch.skills, minutes: ch.minutes, learn: ch.learn, learnDone: ch.learnDone, hands: ch.hands, mode: ch.mode, goal, category: c.category, why: ch.why, measure: ch.measure };
  if (ch.game) return { ...step, game: { ...ch.game, challengeTag: `${tag}:${id}` }, goal: ch.goal };
  return { ...step, spec: { ...ch.spec, title: tx`Défi de la semaine — ${c.activity.title}`, challengeTag: `${tag}:${id}` } };
}

/** Activité d'une étape enregistrée (moteur 3 : `activityId` ; versions antérieures : retrouvée par son titre). */
export function stepActivity(step) {
  if (step?.activityId) return activityById(step.activityId);
  const t = String(step?.title || '').replace(/^\d+\.\s*/, '');
  return ACTIVITIES.find((a) => a.title === t || a.title === tx(t)) || null; // titre enregistré en français
}

/**
 * Défi de la semaine d'une version antérieure, déjà commencé (2.0) : les étapes RÉUSSIES restent réussies ; chaque
 * étape restante qui ne convient plus (notion jamais enseignée, deux mains sans coordination apprise…) est remplacée
 * par une activité qui convient, signalée (`replaced`). Retourne { weekly, changed }.
 */
export function reviseWeekly(existing, { profile: p, lessonTitle = (id) => id, rules = ADAPTIVE_RULES, program = [] }) {
  if (!existing || existing.completed || (existing.engine ?? 1) >= ENGINE_VERSION) return { weekly: existing, changed: false };
  const done = existing.done || {};
  const used = new Set(existing.steps.map((s) => stepActivity(s)?.id).filter(Boolean));
  const cands = candidatesFor(p, { lessonTitle, rules }).filter((c) => !c.piece && !used.has(c.activity.id));
  let changed = false;
  const steps = existing.steps.map((s, i) => {
    if (done[s.id] || s.kind === 'lesson') return s;
    const a = stepActivity(s);
    const acc = a ? accessibility(a, p, lessonTitle) : { ok: false, reason: tx('activité inconnue') };
    const handsOk = !s.spec || s.spec.hands !== 'both' || coordinates(p);
    if (acc.ok && handsOk) return s;
    const reason = acc.ok ? tx('deux mains sans coordination apprise') : acc.reason;
    const c = cands.shift() || discoveryCandidate(p, program);
    if (!c) return { ...s, unsuitable: reason };
    changed = true;
    const next = weeklyStep(c, { p, tag: existing.tag, index: i, seed: seedOf(`${existing.tag}|${s.id}|revision`), id: `${s.id}r` });
    return { ...next, replaced: { title: s.title.replace(/^\d+\.\s*/, ''), reason } };
  });
  if (!changed) return { weekly: existing, changed: false };
  const { done: _d, week: _w, completed: _c, completedAt: _a, ...rest } = existing;
  return { weekly: { ...rest, engine: ENGINE_VERSION, revised: true, steps, description: tx`${existing.description} Certaines étapes ont été remplacées : elles portaient sur des notions pas encore enseignées.` }, changed: true };
}

/**
 * Défi de la semaine adapté : jusqu'à 4 activités accessibles de familles différentes (révision ou consolidation
 * d'abord, puis première mise en pratique), de la plus simple à la plus exigeante, objectifs un peu plus souples.
 * Si trop peu de notions sont enseignées, des étapes de découverte (leçons) complètent le parcours.
 */
export function adaptiveWeekly({ profile: p, profileId, week, lessonTitle = (id) => id, rules = ADAPTIVE_RULES, program = [] }) {
  const seed = seedOf(`${profileId}|${week}|semaine-adaptatif`);
  const rnd = rngOf(seed);
  let cands = candidatesFor(p, { lessonTitle, rules }).filter((c) => !c.piece);
  const order = ['review', 'consolidate', 'struggle', 'new', 'discover', 'fallback'];
  const shuffled = cands.map((c) => ({ c, k: rnd() })).sort((a, b) => order.indexOf(a.c.category) - order.indexOf(b.c.category) || a.k - b.k).map((x) => x.c);
  const picked = [];
  for (const c of shuffled) if (picked.length < 4 && !picked.some((q) => q.activity.kind === c.activity.kind && (c.activity.type !== 'game' || q.activity.game?.id === c.activity.game?.id))) picked.push(c);
  // à défaut de familles différentes, compléter avec d'autres activités accessibles (jamais deux fois la même)
  for (const c of shuffled) if (picked.length < 3 && !picked.includes(c)) picked.push(c);
  // 2.0 : trop peu de notions enseignées → étapes de découverte (leçons suivantes du programme), annoncées comme telles
  const discovered = [];
  while (picked.length < 3) {
    const d = discoveryCandidate(p, program, discovered);
    if (!d) break;
    discovered.push(d.lesson.id);
    picked.push(d);
  }
  if (!picked.length) cands = [{ category: 'fallback', activity: activityById(FALLBACK), stats: activityStats(activityById(FALLBACK), p), access: { why: tx('exercice élémentaire') } }], picked.push(cands[0]);
  picked.sort((a, b) => (a.category === 'discover') - (b.category === 'discover') || a.activity.rank - b.activity.rank);
  const tag = `semaine:${week}`;
  const steps = picked.map((c, i) => weeklyStep(c, { p, tag, index: i, seed: (seed + 37 * i) % 100000 }));
  const skills = [...new Set(steps.flatMap((s) => s.skills || []))];
  return {
    engine: ENGINE_VERSION, week, tag, kind: 'weekly', title: tx('Défi de la semaine'), level: LEVEL_NAMES[p.rank - 1], skills, minutes: steps.reduce((s, x) => s + (x.minutes || 0), 0),
    description: tx`${[tx('Une étape'), tx('Deux étapes'), tx('Trois étapes'), tx('Quatre étapes')][steps.length - 1]} à réussir d'ici dimanche, dans l'ordre que vous voulez : ${steps.map((s) => s.title.replace(/^\d+\. /, '')).map((x) => lower(x)).join(', ')}.`,
    steps,
  };
}

/**
 * Un défi enregistré convient-il encore ? Sert à recalculer un défi du jour produit par une version antérieure
 * (moteur sans `engine`) : jamais un morceau trop difficile, jamais des notes simultanées sans le matériel adapté.
 */
export function challengeSuitable(ch, p, pieces = [], lessonTitle = (id) => id) {
  if (!ch) return { ok: false, reason: 'absent' };
  if (ch.engine >= ENGINE_VERSION) return { ok: true };
  if (ch.kind === 'improve' || ch.kind === 'piece') {
    const piece = pieces.find((x) => x.id === ch.pieceId) || p.pieces.find((x) => x.id === ch.pieceId);
    if (!piece) return { ok: false, reason: tx('morceau introuvable') };
    const fit = pieceSuitability(piece, p);
    if (!fit.ok) return { ok: false, reason: fit.reason };
    if (fit.note && ch.hands !== 'R') return { ok: false, reason: tx('morceau à deux mains sans coordination démontrée') };
    return { ok: true };
  }
  // 2.0 : une activité d'une version antérieure doit porter sur des notions enseignées
  const a = ch.activityId ? activityById(ch.activityId) : null;
  if (a && p.notions) {
    const gate = activityGate({ ...a, hands: ch.spec?.hands || a.hands || 'R' }, p.notions, lessonTitle);
    if (!gate.ok) return { ok: false, reason: gate.reason };
  }
  if (ch.spec?.hands === 'both' && !coordinates(p)) return { ok: false, reason: tx('deux mains sans coordination démontrée') };
  if (ch.special && ch.spec?.octaves > 1 && (exerciseStats(p, 'scale:R').best ?? 0) < 85 && p.level < 2) return { ok: false, reason: tx('gamme sur deux octaves sans gamme d\'une octave réussie') };
  return { ok: true };
}

/** Partie de jeu réalisant un défi (du jour ou étape de la semaine) : { matches, passed }. */
export function gameChallengeResult(ch, result) {
  const g = ch?.game;
  if (!g || !result || result.challengeTag !== g.challengeTag) return { matches: false, passed: false };
  if (result.game !== g.id || Number(result.level) !== Number(g.level)) return { matches: false, passed: false };
  const passed = (result.rounds ?? 0) >= g.rounds && (result.firstCount ?? 0) >= g.goalCount;
  return { matches: true, passed, accuracy: result.rounds ? Math.round(((result.firstCount ?? 0) / result.rounds) * 100) : 0 };
}
