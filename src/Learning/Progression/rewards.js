// PianoMaster — Moteur pédagogique › Récompenses
// Conditions FIXES et vérifiables, calculées à partir des données réelles du profil (jamais d'un pourcentage réglable
// dans les exercices libres). Les récompenses sont conservées dans le profil (table badges) et ne sont jamais retirées.
// Ton encourageant, sans culpabilisation : aucune récompense ne « se perd ».
// Les dix identifiants historiques (versions 1.0–1.1) sont conservés à l'identique.

export const TIERS = {
  facile: { label: 'Facile', order: 0 },
  intermediaire: { label: 'Intermédiaire', order: 1 },
  difficile: { label: 'Difficile', order: 2 },
  rare: { label: 'Rare', order: 3 },
  special: { label: 'Spécial', order: 4 },
};

export const CATEGORIES = {
  debuts: 'Premières réussites', regularite: 'Régularité', progression: 'Progression', notes: 'Notes', gammes: 'Gammes',
  accords: 'Accords', lecture: 'Lecture', coordination: 'Coordination', examens: 'Examens', defis: 'Défis',
  depassement: 'Difficultés surmontées', morceaux: 'Morceaux', duree: 'Objectifs de longue durée',
};

const r = (id, category, tier, icon, title, description, test) => ({ id, category, tier, icon, title, description, test });

export const REWARDS = [
  r('premiere-seance', 'debuts', 'facile', '🎹', 'Première note', 'Terminer une première séance.', (f) => f.sessionCount > 0),
  r('premiere-lecon', 'debuts', 'facile', '📘', 'Première leçon', 'Valider une première leçon du parcours.', (f) => f.lessonsCompleted >= 1),
  r('serie-3', 'regularite', 'facile', '🔥', 'Régulier', 'Pratiquer 3 jours de suite.', (f) => f.bestStreak >= 3),
  r('serie-7', 'regularite', 'intermediaire', '📅', 'Une semaine entière', 'Pratiquer 7 jours de suite.', (f) => f.bestStreak >= 7),
  r('serie-30', 'regularite', 'rare', '🏆', 'Discipline de fer', 'Pratiquer 30 jours de suite.', (f) => f.bestStreak >= 30),
  r('marathon', 'regularite', 'intermediaire', '⏱️', 'Marathon', 'Une heure de pratique dans la journée.', (f) => f.maxDayMinutes >= 60),
  r('etape-1', 'progression', 'facile', '🧭', 'Premiers pas', 'Terminer une étape du parcours.', (f) => f.stagesCompleted >= 1),
  r('niveau-1', 'progression', 'intermediaire', '🎓', 'Découverte validée', 'Réussir l\'examen du niveau Découverte (ou le valider par l\'évaluation de départ).', (f) => f.validatedRanks.has(1)),
  r('niveau-3', 'progression', 'difficile', '🎖️', 'Élémentaire validé', 'Valider le niveau Élémentaire.', (f) => f.validatedRanks.has(3)),
  r('niveau-6', 'progression', 'rare', '👑', 'Virtuose', 'Valider le niveau Virtuose.', (f) => f.validatedRanks.has(6)),
  r('notes-10', 'notes', 'facile', '🎵', 'Dix notes sûres', 'Dix notes « acquises » (maîtrise confirmée sur plusieurs séances).', (f) => f.masteredNotes >= 10),
  r('notes-30', 'notes', 'intermediaire', '🎼', 'Trente notes sûres', 'Trente notes « acquises ».', (f) => f.masteredNotes >= 30),
  r('gammes-3', 'gammes', 'intermediaire', '🪜', 'Trois gammes', 'Réussir à 90 % ou plus trois gammes de tonalités différentes.', (f) => f.scaleKeys >= 3),
  r('accords-1', 'accords', 'facile', '🎶', 'Premiers accords', 'Réussir à 90 % ou plus un exercice d\'accords.', (f) => f.chordSuccess >= 1),
  r('lecture-5', 'lecture', 'intermediaire', '👀', 'Bon lecteur', 'Réussir à 90 % ou plus cinq exercices de lecture.', (f) => f.readingSuccess >= 5),
  r('deux-mains', 'coordination', 'intermediaire', '🤲', 'Deux mains', 'Une séance à deux mains à 90 % ou plus (au moins 30 notes).', (f) => f.bothHandsSuccess >= 1),
  r('examen-1', 'examens', 'difficile', '📜', 'Premier examen', 'Réussir un examen de fin de niveau.', (f) => f.examsPassed >= 1),
  r('defi-1', 'defis', 'facile', '🎯', 'Défi relevé', 'Réussir un premier défi du jour.', (f) => f.challengesCompleted >= 1),
  r('defi-7', 'defis', 'intermediaire', '🗓️', 'Sept défis', 'Réussir sept défis du jour.', (f) => f.challengesCompleted >= 7),
  r('defi-30', 'defis', 'rare', '🌠', 'Trente défis', 'Réussir trente défis du jour.', (f) => f.challengesCompleted >= 30),
  r('defi-special', 'defis', 'special', '💎', 'Défi spécial', 'Réussir un défi spécial du dimanche.', (f) => f.specialChallenges >= 1),
  r('semaine-1', 'defis', 'intermediaire', '🧩', 'Semaine accomplie', 'Réussir les quatre étapes d\'un défi de la semaine.', (f) => f.weeklyCompleted >= 1),
  r('semaine-4', 'defis', 'rare', '🗺️', 'Quatre semaines', 'Réussir quatre défis de la semaine.', (f) => f.weeklyCompleted >= 4),
  r('surmonte-1', 'depassement', 'special', '🧗', 'Difficulté surmontée', 'Une note ou un passage longtemps difficile est désormais acquis.', (f) => f.overcame >= 1),
  r('surmonte-10', 'depassement', 'rare', '🏔️', 'Persévérance', 'Dix difficultés surmontées.', (f) => f.overcame >= 10),
  r('precision-100', 'morceaux', 'difficile', '💯', 'Sans faute', 'Une séance à 100 % (au moins 30 notes).', (f) => f.perfectSession),
  r('maitrise-1', 'morceaux', 'intermediaire', '⭐', 'Premier morceau maîtrisé', 'Atteindre 90 % de progression sur un morceau.', (f) => f.masteredPieces >= 1),
  r('maitrise-5', 'morceaux', 'difficile', '🌟', 'Répertoire', 'Maîtriser 5 morceaux.', (f) => f.masteredPieces >= 5),
  r('vitesse', 'morceaux', 'difficile', '⚡', 'À plein tempo', '90 % de précision à vitesse réelle sur un morceau de niveau 3 ou plus.', (f) => f.fullSpeedHard),
  r('heures-10', 'duree', 'difficile', '⌛', 'Dix heures', 'Dix heures de pratique au total.', (f) => f.totalTime >= 36000),
  r('heures-50', 'duree', 'rare', '🕰️', 'Cinquante heures', 'Cinquante heures de pratique au total.', (f) => f.totalTime >= 180000),
];

const DEFAULT_FACTS = {
  sessionCount: 0, lessonsCompleted: 0, bestStreak: 0, maxDayMinutes: 0, stagesCompleted: 0, validatedRanks: new Set(), masteredNotes: 0,
  scaleKeys: 0, chordSuccess: 0, readingSuccess: 0, bothHandsSuccess: 0, examsPassed: 0, challengesCompleted: 0, specialChallenges: 0,
  weeklyCompleted: 0, overcame: 0, perfectSession: false, masteredPieces: 0, fullSpeedHard: false, totalTime: 0,
};

/** Identifiants des récompenses méritées d'après les faits du profil. */
export function earnedRewards(facts) {
  const f = { ...DEFAULT_FACTS, ...facts };
  return REWARDS.filter((x) => x.test(f)).map((x) => x.id);
}

/** Faits tirés des séances : réussites d'exercices par type (≥ 90 %, au moins 95 % de l'exercice joué). */
export function exerciseFacts(sessions) {
  const ok = (s) => s.mode !== 'listen' && (s.accuracy ?? 0) >= 90 && (s.coverage ?? 0) >= 0.95;
  const scaleKeys = new Set();
  let chordSuccess = 0;
  let readingSuccess = 0;
  let bothHandsSuccess = 0;
  for (const s of sessions) {
    if (!ok(s)) continue;
    const t = s.exercise?.type;
    if (t === 'scale') scaleKeys.add(`${s.exercise.key}:${s.exercise.scale || 'major'}`);
    if (['chords', 'inversions', 'diatonic'].includes(t)) chordSuccess++;
    if (t === 'reading' || t === 'sight') readingSuccess++;
    if (s.hands === 'both' && (s.hits || 0) >= 30) bothHandsSuccess++;
  }
  return { scaleKeys: scaleKeys.size, chordSuccess, readingSuccess, bothHandsSuccess };
}
