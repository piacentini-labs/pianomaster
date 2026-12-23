// PianoMaster — Moteur pédagogique › Récompenses
// Conditions FIXES et vérifiables, calculées à partir des données réelles du profil (jamais d'un pourcentage réglable
// dans les exercices libres). Les récompenses sont conservées dans le profil (table badges) et ne sont jamais retirées.
// Ton encourageant, sans culpabilisation : aucune récompense ne « se perd ».
// Les dix identifiants historiques (versions 1.0–1.1) sont conservés à l'identique.

import { tx } from '../../Core/I18n/i18n.js';

export const TIERS = {
  facile: { label: tx('Facile'), order: 0 },
  intermediaire: { label: tx('Intermédiaire'), order: 1 },
  difficile: { label: tx('Difficile'), order: 2 },
  rare: { label: tx('Rare'), order: 3 },
  special: { label: tx('Spécial'), order: 4 },
};

export const CATEGORIES = {
  debuts: tx('Premières réussites'), regularite: tx('Régularité'), progression: tx('Progression'), notes: tx('Notes'), gammes: tx('Gammes'),
  accords: tx('Accords'), lecture: tx('Lecture'), coordination: tx('Coordination'), examens: tx('Examens'), defis: tx('Défis'),
  depassement: tx('Difficultés surmontées'), morceaux: tx('Morceaux'), duree: tx('Objectifs de longue durée'),
};

const r = (id, category, tier, icon, title, description, test) => ({ id, category, tier, icon, title, description, test });

export const REWARDS = [
  r('premiere-seance', 'debuts', 'facile', '🎹', tx('Première note'), tx('Terminer une première séance.'), (f) => f.sessionCount > 0),
  r('premiere-lecon', 'debuts', 'facile', '📘', tx('Première leçon'), tx('Valider une première leçon du parcours.'), (f) => f.lessonsCompleted >= 1),
  r('serie-3', 'regularite', 'facile', '🔥', tx('Régulier'), tx('Pratiquer 3 jours de suite.'), (f) => f.bestStreak >= 3),
  r('serie-7', 'regularite', 'intermediaire', '📅', tx('Une semaine entière'), tx('Pratiquer 7 jours de suite.'), (f) => f.bestStreak >= 7),
  r('serie-30', 'regularite', 'rare', '🏆', tx('Discipline de fer'), tx('Pratiquer 30 jours de suite.'), (f) => f.bestStreak >= 30),
  r('marathon', 'regularite', 'intermediaire', '⏱️', tx('Marathon'), tx('Une heure de pratique dans la journée.'), (f) => f.maxDayMinutes >= 60),
  r('etape-1', 'progression', 'facile', '🧭', tx('Premiers pas'), tx('Terminer une étape du parcours.'), (f) => f.stagesCompleted >= 1),
  r('niveau-1', 'progression', 'intermediaire', '🎓', tx('Découverte validée'), tx('Réussir l\'examen du niveau Découverte (ou le valider par l\'évaluation de départ).'), (f) => f.validatedRanks.has(1)),
  r('niveau-3', 'progression', 'difficile', '🎖️', tx('Élémentaire validé'), tx('Valider le niveau Élémentaire.'), (f) => f.validatedRanks.has(3)),
  r('niveau-6', 'progression', 'rare', '👑', tx('Virtuose'), tx('Valider le niveau Virtuose.'), (f) => f.validatedRanks.has(6)),
  r('notes-10', 'notes', 'facile', '🎵', tx('Dix notes sûres'), tx('Dix notes « acquises » (maîtrise confirmée sur plusieurs séances).'), (f) => f.masteredNotes >= 10),
  r('notes-30', 'notes', 'intermediaire', '🎼', tx('Trente notes sûres'), tx('Trente notes « acquises ».'), (f) => f.masteredNotes >= 30),
  r('gammes-3', 'gammes', 'intermediaire', '🪜', tx('Trois gammes'), tx('Réussir à 90 % ou plus trois gammes de tonalités différentes.'), (f) => f.scaleKeys >= 3),
  r('accords-1', 'accords', 'facile', '🎶', tx('Premiers accords'), tx('Réussir à 90 % ou plus un exercice d\'accords.'), (f) => f.chordSuccess >= 1),
  r('lecture-5', 'lecture', 'intermediaire', '👀', tx('Bon lecteur'), tx('Réussir à 90 % ou plus cinq exercices de lecture.'), (f) => f.readingSuccess >= 5),
  r('deux-mains', 'coordination', 'intermediaire', '🤲', tx('Deux mains'), tx('Une séance à deux mains à 90 % ou plus (au moins 30 notes).'), (f) => f.bothHandsSuccess >= 1),
  r('examen-1', 'examens', 'difficile', '📜', tx('Premier examen'), tx('Réussir un examen de fin de niveau.'), (f) => f.examsPassed >= 1),
  r('defi-1', 'defis', 'facile', '🎯', tx('Défi relevé'), tx('Réussir un premier défi du jour.'), (f) => f.challengesCompleted >= 1),
  r('defi-7', 'defis', 'intermediaire', '🗓️', tx('Sept défis'), tx('Réussir sept défis du jour.'), (f) => f.challengesCompleted >= 7),
  r('defi-30', 'defis', 'rare', '🌠', tx('Trente défis'), tx('Réussir trente défis du jour.'), (f) => f.challengesCompleted >= 30),
  r('defi-special', 'defis', 'special', '💎', tx('Défi spécial'), tx('Réussir un défi spécial du dimanche.'), (f) => f.specialChallenges >= 1),
  r('semaine-1', 'defis', 'intermediaire', '🧩', tx('Semaine accomplie'), tx('Réussir les quatre étapes d\'un défi de la semaine.'), (f) => f.weeklyCompleted >= 1),
  r('semaine-4', 'defis', 'rare', '🗺️', tx('Quatre semaines'), tx('Réussir quatre défis de la semaine.'), (f) => f.weeklyCompleted >= 4),
  r('surmonte-1', 'depassement', 'special', '🧗', tx('Difficulté surmontée'), tx('Une note ou un passage longtemps difficile est désormais acquis.'), (f) => f.overcame >= 1),
  r('surmonte-10', 'depassement', 'rare', '🏔️', tx('Persévérance'), tx('Dix difficultés surmontées.'), (f) => f.overcame >= 10),
  r('precision-100', 'morceaux', 'difficile', '💯', tx('Sans faute'), tx('Une séance à 100 % (au moins 30 notes).'), (f) => f.perfectSession),
  r('maitrise-1', 'morceaux', 'intermediaire', '⭐', tx('Premier morceau maîtrisé'), tx('Atteindre 90 % de progression sur un morceau.'), (f) => f.masteredPieces >= 1),
  r('maitrise-5', 'morceaux', 'difficile', '🌟', tx('Répertoire'), tx('Maîtriser 5 morceaux.'), (f) => f.masteredPieces >= 5),
  r('vitesse', 'morceaux', 'difficile', '⚡', tx('À plein tempo'), tx('90 % de précision à vitesse réelle sur un morceau de niveau 3 ou plus.'), (f) => f.fullSpeedHard),
  r('heures-10', 'duree', 'difficile', '⌛', tx('Dix heures'), tx('Dix heures de pratique au total.'), (f) => f.totalTime >= 36000),
  r('heures-50', 'duree', 'rare', '🕰️', tx('Cinquante heures'), tx('Cinquante heures de pratique au total.'), (f) => f.totalTime >= 180000),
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
