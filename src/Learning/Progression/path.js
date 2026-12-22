// PianoMaster — Moteur pédagogique › Parcours d'apprentissage
// Découverte → Notes → Rythme → Accords → Deux mains → Premiers morceaux → Intermédiaire → Avancé → Virtuose.

const ex = (id, title, spec, goal = 90) => ({ id, kind: 'exercise', title, spec, goal });
const piece = (id, title, demoId, goal = 85, hands = 'both') => ({ id, kind: 'piece', title, demoId, goal, hands });

export const PATH = [
  {
    id: 'decouverte', title: 'Découverte', level: 0, color: '#7dd3fc',
    description: 'Se repérer sur le clavier et poser ses mains.',
    lessons: [
      ex('dec-1', 'Trouver tous les Do', { type: 'reading', pool: [48, 60, 72], hands: 'R', length: 9, bpm: 60, seed: 3 }),
      ex('dec-2', 'Position de Do — main droite', { type: 'fiveFinger', key: 0, hands: 'R', bpm: 60, level: 0 }),
      ex('dec-3', 'Position de Do — main gauche', { type: 'fiveFinger', key: 0, hands: 'L', bpm: 60, level: 0 }),
    ],
  },
  {
    id: 'notes', title: 'Notes', level: 0, color: '#a5b4fc',
    description: 'Lire et trouver les notes sans regarder.',
    lessons: [
      ex('not-1', 'Do, Ré, Mi', { type: 'reading', key: 0, hands: 'R', level: 0, length: 12, bpm: 60, seed: 11 }),
      ex('not-2', 'Les cinq notes de la position de Do', { type: 'reading', key: 0, hands: 'R', level: 1, length: 16, bpm: 60, seed: 12 }),
      ex('not-3', 'Lecture à la main gauche', { type: 'reading', key: 0, hands: 'L', level: 1, length: 16, bpm: 60, seed: 13 }),
      ex('not-4', 'Toute l\'octave', { type: 'reading', key: 0, hands: 'R', level: 2, length: 20, bpm: 66, seed: 14 }),
    ],
  },
  {
    id: 'rythme', title: 'Rythme', level: 1, color: '#f9a8d4',
    description: 'Jouer en mesure, avec le métronome.',
    lessons: [
      ex('ryt-1', 'Noires et blanches', { type: 'rhythm', key: 0, hands: 'R', level: 0, bpm: 72, seed: 21 }, 80),
      ex('ryt-2', 'Les croches', { type: 'rhythm', key: 0, hands: 'R', level: 2, bpm: 72, seed: 22 }, 80),
      ex('ryt-3', 'Pointées et syncopes', { type: 'rhythm', key: 0, hands: 'R', level: 3, bpm: 72, seed: 23 }, 80),
    ],
  },
  {
    id: 'accords', title: 'Accords', level: 1, color: '#fcd34d',
    description: 'Plaquer les accords principaux.',
    lessons: [
      ex('acc-1', 'Cadence en Do majeur', { type: 'chords', key: 0, hands: 'R', bpm: 60 }),
      ex('acc-2', 'Renversements de Do majeur', { type: 'inversions', key: 0, hands: 'R', bpm: 60 }),
      ex('acc-3', 'Cadence en Sol majeur', { type: 'chords', key: 7, hands: 'R', bpm: 60 }),
      ex('acc-4', 'Cadence en La mineur', { type: 'chords', key: 9, minor: true, hands: 'R', bpm: 60 }),
    ],
  },
  {
    id: 'deux-mains', title: 'Deux mains', level: 2, color: '#86efac',
    description: 'Coordonner la main droite et la main gauche.',
    lessons: [
      ex('dm-1', 'Position de Do à deux mains', { type: 'fiveFinger', key: 0, hands: 'both', bpm: 60, level: 0 }),
      ex('dm-2', 'Gamme de Do à deux mains', { type: 'scale', key: 0, scale: 'major', hands: 'both', bpm: 60 }),
      ex('dm-3', 'Cadence avec la basse', { type: 'chords', key: 0, hands: 'both', bpm: 60 }),
    ],
  },
  {
    id: 'premiers-morceaux', title: 'Premiers morceaux', level: 2, color: '#5eead4',
    description: 'Vos premières mélodies, d\'abord main par main.',
    lessons: [
      piece('pm-1', 'Au clair de la lune — main droite', 'demo-au-clair-de-la-lune', 90, 'R'),
      piece('pm-2', 'Au clair de la lune — deux mains', 'demo-au-clair-de-la-lune'),
      piece('pm-3', 'Frère Jacques', 'demo-frere-jacques'),
      piece('pm-4', 'Ah ! vous dirai-je, maman', 'demo-ah-vous-dirai-je'),
      piece('pm-5', 'Ode à la joie', 'demo-ode-a-la-joie'),
    ],
  },
  {
    id: 'intermediaire', title: 'Intermédiaire', level: 3, color: '#93c5fd',
    description: 'Nouvelles tonalités, arpèges et premiers classiques.',
    lessons: [
      ex('int-1', 'Gamme de Sol majeur', { type: 'scale', key: 7, scale: 'major', hands: 'both', bpm: 72 }),
      ex('int-2', 'Gamme de Fa majeur', { type: 'scale', key: 5, scale: 'major', hands: 'both', bpm: 72 }),
      ex('int-3', 'Gamme de La mineur harmonique', { type: 'scale', key: 9, scale: 'harmonic', hands: 'both', bpm: 72 }),
      ex('int-4', 'Arpège de Do majeur', { type: 'arpeggio', key: 0, hands: 'both', bpm: 72 }),
      ex('int-5', 'Agilité en Do', { type: 'hanon', key: 0, hands: 'R', bpm: 60 }, 85),
      piece('int-6', 'Lettre à Élise (début)', 'demo-lettre-a-elise'),
    ],
  },
  {
    id: 'avance', title: 'Avancé', level: 4, color: '#c4b5fd',
    description: 'Deux octaves, vitesse et morceaux exigeants.',
    lessons: [
      ex('ava-1', 'Gamme de Ré majeur, 2 octaves', { type: 'scale', key: 2, scale: 'major', hands: 'both', octaves: 2, bpm: 84, level: 3 }),
      ex('ava-2', 'Gamme de Mi majeur, 2 octaves', { type: 'scale', key: 4, scale: 'major', hands: 'both', octaves: 2, bpm: 84, level: 3 }),
      ex('ava-3', 'Arpège de Sol majeur, 2 octaves', { type: 'arpeggio', key: 7, hands: 'both', octaves: 2, bpm: 80, level: 3 }),
      ex('ava-4', 'Agilité à deux mains', { type: 'hanon', key: 0, hands: 'both', bpm: 80 }, 85),
      piece('ava-5', 'Prélude en Do majeur (Bach)', 'demo-prelude-en-do'),
    ],
  },
  {
    id: 'virtuose', title: 'Virtuose', level: 5, color: '#fca5a5',
    description: 'Vélocité, régularité et maîtrise complète.',
    lessons: [
      ex('vir-1', 'Gamme chromatique, 2 octaves', { type: 'scale', key: 0, scale: 'chromatic', hands: 'R', octaves: 2, bpm: 96, level: 3 }),
      ex('vir-2', 'Agilité à deux mains, rapide', { type: 'hanon', key: 0, hands: 'both', bpm: 108 }, 90),
      ex('vir-3', 'Gamme de Si majeur, 2 octaves', { type: 'scale', key: 11, scale: 'major', hands: 'both', octaves: 2, bpm: 96, level: 3 }),
      ex('vir-4', 'Accords de la gamme de Mi bémol', { type: 'diatonic', key: 3, hands: 'R', bpm: 72 }),
    ],
  },
];

export function allLessons() {
  return PATH.flatMap((stage) => stage.lessons.map((l) => ({ ...l, stageId: stage.id, stageTitle: stage.title })));
}

/** Prochaine leçon non validée (dans l'ordre du parcours). */
export function nextLesson(progressMap) {
  return allLessons().find((l) => !progressMap[l.id]?.completed) || null;
}

/** Avancement par étape : { stageId: { done, total } } */
export function stageProgress(progressMap) {
  const out = {};
  for (const stage of PATH) {
    const done = stage.lessons.filter((l) => progressMap[l.id]?.completed).length;
    out[stage.id] = { done, total: stage.lessons.length };
  }
  return out;
}

// ——— Récompenses (désactivables dans les paramètres) : catalogue complet dans rewards.js (1.2) ———
export { REWARDS as BADGES } from './rewards.js';

/** Badges historiques mérités d'après un résumé statistique (conservé pour compatibilité ; voir earnedRewards). */
export function earnedBadges(summary) {
  const got = new Set();
  if (summary.sessionCount > 0) got.add('premiere-seance');
  if (summary.bestStreak >= 3) got.add('serie-3');
  if (summary.bestStreak >= 7) got.add('serie-7');
  if (summary.bestStreak >= 30) got.add('serie-30');
  if (summary.perfectSession) got.add('precision-100');
  if (summary.maxDayMinutes >= 60) got.add('marathon');
  if (summary.masteredPieces >= 1) got.add('maitrise-1');
  if (summary.masteredPieces >= 5) got.add('maitrise-5');
  if (summary.stagesCompleted >= 1) got.add('etape-1');
  if (summary.fullSpeedHard) got.add('vitesse');
  return got;
}
