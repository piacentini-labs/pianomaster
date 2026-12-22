// Défis 1.3 : prérequis, informations affichées, morceaux réellement travaillés, variantes, rattrapage,
// défi de la semaine (base de données comprise), tentatives et meilleur résultat.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  challengeFor, challengeVariant, challengeRemediation, challengeResult, weekOf, weeklyChallengeFor, weeklyStepResult, TEMPLATES,
} from '../../src/Learning/Progression/challenges.js';
import { generateExercise } from '../../src/Learning/Exercises/generator.js';
import { PianoDatabase } from '../../src/Database/SQLite/database.js';
import { allLessons } from '../../src/Learning/Progression/path.js';
import { earnedRewards } from '../../src/Learning/Progression/rewards.js';

const DAYS = Array.from({ length: 28 }, (_, i) => new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10));

test('chaque modèle de défi renvoie à une leçon existante et annonce durée et compétences', () => {
  const ids = new Set(allLessons().map((l) => l.id));
  for (const t of TEMPLATES) {
    assert.ok(ids.has(t.learn), `${t.kind} → ${t.learn}`);
    assert.ok(t.minutes > 0 && t.skills.length > 0);
  }
  const c = challengeFor({ profileId: 1, day: '2026-10-13', rank: 3 });
  assert.ok(c.minutes && c.skills.length && c.level && c.goal && c.tag === 'jour:2026-10-13');
});

test('prérequis : un élève de niveau 2 n\'ayant suivi que la leçon de lecture n\'a pas de défi d\'une notion jamais vue', () => {
  const taught = new Set(['not-1', 'not-2']);
  for (const day of DAYS) {
    const c = challengeFor({ profileId: 5, day, rank: 2, taught });
    if (c.special || c.kind === 'improve') continue;
    const t = TEMPLATES.find((x) => x.kind === c.kind);
    assert.ok(taught.has(t.learn) || t.minRank < 2, `${day} : ${c.kind}`);
  }
});

test('« améliorer un résultat » : jamais un morceau seulement écouté (0 %) ni trop difficile pour le niveau', () => {
  const improvable = [{ id: 20, title: 'Clair de lune', best: 0, level: 5 }, { id: 21, title: 'Trop dur', best: 50, level: 5 }];
  for (const day of DAYS) assert.notEqual(challengeFor({ profileId: 1, day, rank: 2, improvable }).kind, 'improve', day);
  const ok = DAYS.map((day) => challengeFor({ profileId: 1, day, rank: 2, improvable: [{ id: 7, title: 'Ode', best: 70, level: 1 }] })).filter((c) => c.kind === 'improve');
  assert.ok(ok.length > 0 && ok.every((c) => c.pieceId === 7 && c.goal === 75));
});

// 2.0 — mise à jour justifiée : une variante ne change plus de TONALITÉ (la gamme de Do devenait celle de Sol, avec
// un fa dièse jamais appris) ; elle garde les mêmes notes possibles et change la série, l'ordre ou la forme.
test('variante : autres notes ou autre forme, MÊME tonalité, même compétence ; elle compte pour le défi', () => {
  const seeded = DAYS.map((day) => challengeFor({ profileId: 2, day, rank: 3 })).find((c) => c.spec?.seed != null);
  const v = challengeVariant(seeded, 1);
  assert.notEqual(v.spec.seed, seeded.spec.seed);
  assert.equal(v.spec.type, seeded.spec.type);
  assert.equal(v.spec.key, seeded.spec.key);
  assert.notDeepEqual(generateExercise(v.spec).notes.map((n) => n.pitch), generateExercise(seeded.spec).notes.map((n) => n.pitch));
  const allowed = new Set(generateExercise({ ...seeded.spec, length: 200 }).notes.map((n) => n.pitch % 12));
  assert.ok(generateExercise(v.spec).notes.every((n) => allowed.has(n.pitch % 12)), 'aucune note nouvelle');
  const scale = DAYS.map((day) => challengeFor({ profileId: 2, day, rank: 3 })).find((c) => c.kind === 'scale');
  const vs = challengeVariant(scale, 1);
  assert.equal(vs.spec.key, scale.spec.key, 'même tonalité');
  assert.notDeepEqual(generateExercise(vs.spec).notes.map((n) => n.pitch), generateExercise(scale.spec).notes.map((n) => n.pitch), 'autre forme de la gamme');
  assert.deepEqual(new Set(generateExercise(vs.spec).notes.map((n) => n.pitch)), new Set(generateExercise(scale.spec).notes.map((n) => n.pitch)), 'mêmes notes');
  assert.equal(challengeResult(scale, { exercise: vs.spec, mode: scale.mode, coverage: 1, accuracy: 95 }).passed, true);
});

test('rattrapage : leçon, entraînement plus lent qui ne compte pas, puis variante qui compte', () => {
  const c = DAYS.map((day) => challengeFor({ profileId: 4, day, rank: 3 })).find((x) => x.kind === 'scale' && x.spec.hands === 'both');
  const steps = challengeRemediation(c, { attempt: 2 });
  assert.deepEqual(steps.map((s) => s.id), ['learn', 'slow', 'retry']);
  const slow = steps[1].target.params.exercise;
  assert.ok(slow.bpm < c.spec.bpm && slow.challengeTag === undefined && steps[1].target.params.mode === 'wait');
  assert.equal(slow.hands, 'R', 'deuxième échec : une main à la fois');
  assert.equal(challengeResult(c, { exercise: slow, mode: c.mode, coverage: 1, accuracy: 100 }).matches, false, 'l\'entraînement ne compte pas');
  assert.equal(steps[2].target.params.exercise.challengeTag, c.tag);
  const imp = challengeRemediation({ kind: 'improve', pieceId: 9, goal: 70 }, { hardMeasures: [5] });
  assert.deepEqual(imp[0].target.params.loopMeasures, [4, 6]);
});

test('semaine ISO', () => {
  assert.equal(weekOf('2026-10-12'), '2026-S42');
  assert.equal(weekOf('2026-10-18'), '2026-S42');
  assert.equal(weekOf('2026-10-19'), '2026-S43');
  assert.equal(weekOf('2027-01-01'), '2026-S53');
  assert.equal(weekOf('2026-01-01'), '2026-S01');
});

test('défi de la semaine : 4 étapes de compétences différentes, stables, jouables et reconnues', () => {
  const a = weeklyChallengeFor({ profileId: 1, week: '2026-S42', rank: 4 });
  assert.deepEqual(a, weeklyChallengeFor({ profileId: 1, week: '2026-S42', rank: 4 }));
  assert.equal(a.steps.length, 4);
  assert.equal(new Set(a.steps.map((s) => s.kind)).size, 4);
  assert.notDeepEqual(a.steps.map((s) => s.kind), weeklyChallengeFor({ profileId: 1, week: '2026-S43', rank: 4 }).steps.map((s) => s.kind).concat('x'));
  for (const s of a.steps) assert.ok(generateExercise(s.spec).notes.length > 3, s.title);
  const s = a.steps[2];
  assert.equal(weeklyStepResult(a, { exercise: s.spec, mode: s.mode, coverage: 1, accuracy: s.goal }).passed, true);
  assert.equal(weeklyStepResult(a, { exercise: s.spec, mode: s.mode, coverage: 1, accuracy: s.goal - 1 }).passed, false);
  assert.equal(weeklyStepResult(a, { exercise: { ...s.spec, challengeTag: 'jour:2026-10-12' }, mode: s.mode, coverage: 1, accuracy: 100 }), null);
  // jamais de répétition artificielle d'une même compétence, y compris au niveau Découverte
  for (const [rank, taught] of [[1, null], [1, new Set()], [2, new Set(['not-2'])], [6, null]]) {
    for (const week of ['2026-S40', '2026-S41', '2026-S42', '2026-S43']) {
      const w = weeklyChallengeFor({ profileId: 3, week, rank, taught });
      assert.equal(new Set(w.steps.map((s) => s.kind)).size, w.steps.length, `${rank} ${week}`);
      assert.ok(w.steps.length >= 3, `${rank} ${week} : ${w.steps.length} étapes`);
    }
  }
});

test('base : défi de la semaine, étapes uniques, tentatives et meilleur résultat du jour, récompense hebdomadaire', () => {
  const db = new PianoDatabase(':memory:');
  try {
    const pid = db.listProfiles()[0].id;
    const w = weeklyChallengeFor({ profileId: pid, week: '2026-S42', rank: 2 });
    db.ensureWeekly(pid, w.week, w);
    assert.equal(db.ensureWeekly(pid, w.week, { ...w, title: 'autre' }).title, 'Défi de la semaine');
    for (const [i, s] of w.steps.entries()) {
      const r = db.completeWeeklyStep(pid, w.week, s.id, 90);
      assert.equal(r.step, true);
      assert.equal(r.completed, i === w.steps.length - 1);
    }
    assert.equal(db.completeWeeklyStep(pid, w.week, w.steps[0].id, 99).step, false, 'étape déjà réussie');
    assert.equal(db.getWeekly(pid, w.week).completed, true);
    db.ensureChallenge(pid, '2026-10-13', { title: 'A', goal: 90 });
    db.recordChallengeAttempt(pid, '2026-10-13', 72);
    db.recordChallengeAttempt(pid, '2026-10-13', 64);
    const c = db.getChallenge(pid, '2026-10-13');
    assert.equal(c.attempts, 2);
    assert.equal(c.best, 72);
    assert.ok(earnedRewards({ weeklyCompleted: 1 }).includes('semaine-1'));
    // résultats d'activités et de jeux
    db.addActivityResult(pid, { skill: 'notes.c4', activity: 'quiz', outcome: 'hint', correct: true, detail: { a: 1 } });
    assert.equal(db.listActivityResults(pid, { skill: 'notes.c4' })[0].outcome, 'hint');
    db.addGameResult(pid, { game: 'simon', level: 2, score: 7, total: 10, accuracy: 70 });
    assert.equal(db.listGameResults(pid, { game: 'simon' })[0].score, 7);
  } finally { db.close(); }
});
