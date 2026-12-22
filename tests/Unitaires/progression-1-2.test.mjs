// PianoMaster 1.2 — Niveaux, examens, test de positionnement, défi quotidien, récompenses (PM-016 à PM-019)
// Lancement : node --test "tests/**/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, FUTURE_LEVELS, levelStatus, judgePart, placementPlan, placementOutcome, remediationFor, levelLessons, levelOfStage } from '../../src/Learning/Progression/levels.js';
import { challengeFor, challengeResult, challengeVariant, seedOf } from '../../src/Learning/Progression/challenges.js';
import { REWARDS, earnedRewards, exerciseFacts, TIERS, CATEGORIES } from '../../src/Learning/Progression/rewards.js';
import { PATH, BADGES, earnedBadges } from '../../src/Learning/Progression/path.js';
import { generateExercise } from '../../src/Learning/Exercises/generator.js';
import { PianoDatabase } from '../../src/Database/SQLite/database.js';

test('niveaux : chaque étape du parcours appartient à un seul niveau ; aucun niveau vide', () => {
  const stages = LEVELS.flatMap((l) => l.stages);
  assert.equal(new Set(stages).size, stages.length);
  assert.deepEqual([...stages].sort(), PATH.map((s) => s.id).sort());
  for (const l of LEVELS) {
    assert.ok(levelLessons(l).length > 0, `${l.id} a des leçons`);
    assert.equal(l.exam.length, 3);
    for (const p of l.exam) {
      const ex = generateExercise(p.spec);
      assert.ok(ex.notes.length >= 5, `${p.id} produit un exercice jouable`);
      assert.ok(p.accuracy >= 80 && p.accuracy <= 100);
    }
  }
  assert.deepEqual(FUTURE_LEVELS, ['Intermédiaire avancé', 'Expert', 'Professionnel']);
  assert.equal(levelOfStage('rythme').id, 'debutant');
});

test('examen : critères fixes — mode, mains, vitesse, épreuve complète, précision', () => {
  const p = LEVELS[0].exam[2]; // cinq doigts en mesure, 80 % à 80 % de la vitesse
  const ok = { mode: 'play', hands: 'R', min_speed: 0.8, coverage: 1, accuracy: 85 };
  assert.equal(judgePart(p, ok).passed, true);
  assert.match(judgePart(p, { ...ok, mode: 'wait' }).reasons.join(), /mode Jeu/);
  assert.match(judgePart(p, { ...ok, min_speed: 0.5 }).reasons.join(), /vitesse minimale 80 %/);
  assert.match(judgePart(p, { ...ok, coverage: 0.5 }).reasons.join(), /non terminée/);
  assert.match(judgePart(p, { ...ok, accuracy: 79 }).reasons.join(), /précision 79 %/);
  assert.match(judgePart(LEVELS[2].exam[0], { ...ok, hands: 'R' }).reasons.join(), /mains imposées/);
});

test('niveaux : un niveau s\'ouvre après validation du précédent ; le travail déjà fait reste accessible', () => {
  let st = levelStatus([], {});
  assert.equal(st.current, 'decouverte');
  assert.deepEqual(st.levels.map((l) => l.unlocked), [true, false, false, false, false, false]);
  st = levelStatus([{ level_id: 'decouverte', kind: 'exam', passed: true }], {});
  assert.equal(st.current, 'debutant');
  assert.equal(st.levels[1].unlocked, true);
  assert.equal(st.levels[2].unlocked, false);
  // une leçon déjà validée d'un niveau supérieur (versions précédentes) garde ce niveau ouvert
  st = levelStatus([], { 'int-1': { completed: true } });
  assert.equal(st.levels.find((l) => l.id === 'intermediaire').unlocked, true);
  assert.equal(st.validatedCount, 0, 'mais il n\'est pas validé pour autant');
});

test('positionnement : une épreuve clé par niveau inférieur, arrêt à la première difficulté', () => {
  assert.equal(placementPlan('decouverte').length, 0);
  const plan = placementPlan('avance');
  assert.deepEqual(plan.map((p) => p.levelId), ['decouverte', 'debutant', 'elementaire', 'intermediaire']);
  assert.deepEqual(placementOutcome('avance', [{ passed: true }, { passed: true }, { passed: false }]), { recommended: 'elementaire', validated: ['decouverte', 'debutant'], failedSkill: plan[2].skill });
  assert.equal(placementOutcome('avance', plan.map(() => ({ passed: true }))).recommended, 'avance');
  const rem = remediationFor('debutant', [LEVELS[1].exam[0]]);
  assert.ok(rem.length >= 2 && rem[0].mode === 'wait' && rem[0].speed < 1, 'rattrapage lent puis leçons du niveau');
});

test('défi du jour : stable pour un profil et une journée, varié d\'un jour à l\'autre, adapté au niveau', () => {
  const a = challengeFor({ profileId: 1, day: '2026-10-13', rank: 2 });
  const b = challengeFor({ profileId: 1, day: '2026-10-13', rank: 2 });
  assert.deepEqual(a, b, 'même défi au rechargement');
  const week = ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16', '2026-10-17'].map((day) => challengeFor({ profileId: 1, day, rank: 3 }).kind);
  assert.ok(new Set(week).size >= 2, `défis variés : ${week}`);
  assert.equal(challengeFor({ profileId: 1, day: '2026-10-18', rank: 3 }).special, true, 'dimanche : défi spécial');
  const easy = challengeFor({ profileId: 2, day: '2026-10-13', rank: 1 });
  // 1.3 : position de cinq doigts (main droite, main gauche) ajoutée aux défis de découverte
  assert.ok(['notes', 'scale', 'five', 'five-left'].includes(easy.kind), 'niveau 1 : défis de découverte');
  assert.ok(generateExercise(easy.spec).notes.length > 3);
  assert.notEqual(seedOf('1|2026-10-13'), seedOf('2|2026-10-13'));
});

test('défi du jour : réussite vérifiée sur le même exercice, avec l\'objectif fixé', () => {
  const ch = challengeFor({ profileId: 1, day: '2026-10-13', rank: 2 });
  const spec = generateExercise(ch.spec).spec;
  assert.equal(challengeResult(ch, { exercise: spec, mode: ch.mode, coverage: 1, accuracy: ch.goal }).passed, true);
  assert.equal(challengeResult(ch, { exercise: spec, mode: ch.mode, coverage: 1, accuracy: ch.goal - 1 }).passed, false);
  // un exercice ordinaire (sans l'étiquette du défi) ne compte pas, même s'il lui ressemble
  assert.equal(challengeResult(ch, { exercise: { ...spec, challengeTag: undefined, title: 'Autre' }, mode: ch.mode, coverage: 1, accuracy: 100 }).matches, false);
  assert.equal(challengeResult(ch, { exercise: { ...spec, challengeTag: 'jour:2026-10-12' }, mode: ch.mode, coverage: 1, accuracy: 100 }).matches, false, 'défi d\'un autre jour');
  // une variante (autres notes ou autre tonalité) du défi du jour compte
  const v = challengeVariant(ch, 2);
  assert.equal(challengeResult(ch, { exercise: generateExercise(v.spec).spec, mode: ch.mode, coverage: 1, accuracy: ch.goal }).passed, true);
  const imp = challengeFor({ profileId: 3, day: '2026-10-13', rank: 2, improvable: [{ id: 7, title: 'Ode', best: 70 }] });
  if (imp.kind === 'improve') assert.equal(challengeResult(imp, { piece_id: 7, mode: 'wait', coverage: 1, accuracy: 76 }).passed, true);
});

test('défi du jour : enregistré une fois par jour, récompense unique (base de données)', () => {
  const db = new PianoDatabase(':memory:');
  try {
    const pid = db.listProfiles()[0].id;
    const first = db.ensureChallenge(pid, '2026-10-13', { title: 'A', goal: 90 });
    const again = db.ensureChallenge(pid, '2026-10-13', { title: 'B (plus facile)', goal: 10 });
    assert.equal(again.title, 'A', 'le premier défi enregistré fait foi');
    assert.equal(first.completed, false);
    assert.equal(db.completeChallenge(pid, '2026-10-13', 95), true);
    assert.equal(db.completeChallenge(pid, '2026-10-13', 99), false, 'pas de seconde récompense');
    assert.equal(db.listChallenges(pid).filter((c) => c.completed).length, 1);
  } finally {
    db.close();
  }
});

test('examens en base : passages et épreuves conservés, dernière tentative d\'une épreuve', () => {
  const db = new PianoDatabase(':memory:');
  try {
    const pid = db.listProfiles()[0].id;
    const run = db.startExamRun(pid, 'decouverte');
    db.recordExamPart(run, { partIndex: 0, partId: 'dec-e1', passed: false, accuracy: 70, reasons: ['précision'] });
    db.recordExamPart(run, { partIndex: 0, partId: 'dec-e1', passed: true, accuracy: 92 });
    db.finishExamRun(run, false, { failed: ['dec-e2'] });
    const r = db.getExamRun(run);
    assert.equal(r.parts.length, 2, 'historique complet');
    assert.equal(r.parts[1].passed, true);
    assert.deepEqual(r.result, { failed: ['dec-e2'] });
    assert.equal(db.listExamRuns(pid)[0].id, run);
  } finally {
    db.close();
  }
});

test('récompenses : conditions fixes, catégories et degrés ; identifiants historiques conservés', () => {
  assert.equal(BADGES, REWARDS);
  for (const id of ['premiere-seance', 'serie-3', 'serie-7', 'serie-30', 'precision-100', 'marathon', 'maitrise-1', 'maitrise-5', 'etape-1', 'vitesse']) assert.ok(REWARDS.some((r) => r.id === id), id);
  for (const r of REWARDS) { assert.ok(TIERS[r.tier], r.id); assert.ok(CATEGORIES[r.category], r.id); }
  assert.equal(new Set(REWARDS.map((r) => r.id)).size, REWARDS.length);
  assert.deepEqual(earnedRewards({}), []);
  const got = earnedRewards({ sessionCount: 3, challengesCompleted: 7, overcame: 1, validatedRanks: new Set([1]), examsPassed: 1, masteredNotes: 12 });
  for (const id of ['premiere-seance', 'defi-1', 'defi-7', 'surmonte-1', 'niveau-1', 'examen-1', 'notes-10']) assert.ok(got.includes(id), id);
  assert.ok(!got.includes('defi-30'));
  // compatibilité : l'ancienne fonction donne toujours les mêmes badges historiques
  assert.ok(earnedBadges({ sessionCount: 1, bestStreak: 3 }).has('serie-3'));
  const facts = exerciseFacts([
    { mode: 'wait', accuracy: 95, coverage: 1, exercise: { type: 'scale', key: 0, scale: 'major' } },
    { mode: 'wait', accuracy: 95, coverage: 1, exercise: { type: 'scale', key: 0, scale: 'major' } },
    { mode: 'wait', accuracy: 95, coverage: 1, exercise: { type: 'scale', key: 7, scale: 'major' } },
    { mode: 'wait', accuracy: 60, coverage: 1, exercise: { type: 'scale', key: 5, scale: 'major' } },
    { mode: 'wait', accuracy: 92, coverage: 1, hands: 'both', hits: 40, exercise: { type: 'chords', key: 0 } },
  ]);
  assert.deepEqual(facts, { scaleKeys: 2, chordSuccess: 1, readingSuccess: 0, bothHandsSuccess: 1 });
});
