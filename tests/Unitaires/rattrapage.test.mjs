// PianoMaster 1.2 — Exercices de rattrapage (PM-014)
import test from 'node:test';
import assert from 'node:assert/strict';
import { remediationPlan, bothVsSingle } from '../../src/Learning/Exercises/remediation.js';
import { generateExercise } from '../../src/Learning/Exercises/generator.js';

test('rattrapage : aucune proposition sans difficulté mesurée', () => {
  assert.deepEqual(remediationPlan({}), []);
  assert.deepEqual(remediationPlan({ pitches: [{ pitch: 60, status: 'mastered', recent: 1 }] }), []);
});

test('rattrapage : note, passage (lent), rythme, accords, main, doigté, coordination — chacun avec sa raison', () => {
  const plan = remediationPlan({
    pitches: [{ pitch: 64, status: 'struggling', recent: 0.4 }, { pitch: 67, status: 'progress', recent: 0.8 }],
    passages: [{ pieceId: 3, title: 'Ode', a: 5, b: 6 }],
    errorTypes: { recent: { early: 4, late: 3, missing: 2, chord: 4, pitch: 1 } },
    hands: { L: { status: 'struggling', recent: 0.5 }, R: { status: 'mastered', recent: 0.95 } },
    bothVsSingle: { both: 60, single: 90 },
  });
  const kinds = plan.map((p) => p.kind);
  for (const k of ['note', 'measure', 'slow', 'rhythm', 'chords', 'hand', 'fingering', 'coordination']) assert.ok(kinds.includes(k), k);
  assert.ok(!plan.some((p) => p.pitch === 67), 'une note en progrès n\'est pas un rattrapage prioritaire');
  for (const p of plan) {
    assert.ok(p.reason && p.title, p.kind);
    if (p.spec) assert.ok(generateExercise(p.spec).notes.length > 3, `${p.kind} jouable`);
  }
  assert.deepEqual(plan.find((p) => p.kind === 'measure').loop, [5, 6]);
  assert.equal(plan.find((p) => p.kind === 'hand').spec.hands, 'L');
});

test('rattrapage : comparaison deux mains / une main', () => {
  const s = (hands, accuracy) => ({ mode: 'wait', expected: 20, hands, accuracy });
  assert.deepEqual(bothVsSingle([s('both', 60), s('R', 90), s('L', 80)]), { both: 60, single: 85 });
});
