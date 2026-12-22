// Refonte R10 : missions du mode enfant (contenu jouable, étoiles jamais retirées, mission conseillée, encouragements).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, missionStars, nextMission, totalStars, encouragement } from '../../src/Learning/Child/missions.js';
import { createSequenceTrainer } from '../../src/Learning/Exercises/sequence-trainer.js';
import { COMPETENCIES } from '../../src/Learning/Progression/competencies.js';

test('chaque mission est jouable du premier coup et vise une compétence réelle', () => {
  const ids = new Set(COMPETENCIES.map((c) => c.id));
  assert.equal(new Set(MISSIONS.map((m) => m.id)).size, MISSIONS.length);
  for (const m of MISSIONS) {
    assert.ok(ids.has(m.competency), `${m.id} : compétence ${m.competency}`);
    assert.ok(m.say.length <= 60, `${m.id} : consigne courte (${m.say.length} caractères)`);
    const all = m.steps.flatMap((x) => (typeof x === 'number' ? [x] : x.pitches));
    assert.ok(all.every((p) => p >= m.range[0] && p <= m.range[1]), `${m.id} : touches visibles sur le clavier`);
    const t = createSequenceTrainer(m.steps, { anyOctave: Boolean(m.anyOctave) });
    for (const st of t.steps) for (const p of st.pitches) t.press(p);
    assert.equal(t.summary().outcome, 'immediate', m.id);
  }
});

test('étoiles : meilleur résultat conservé, jamais plus de trois, autres activités ignorées', () => {
  const stars = missionStars([
    { activity: 'mission:do-trois', detail: { stars: 1 } },
    { activity: 'mission:do-trois', detail: { stars: 3 } },
    { activity: 'mission:do-trois', detail: { stars: 2 } },
    { activity: 'mission:escalier', detail: { stars: 9 } },
    { activity: 'lecon:cours-01', detail: { stars: 3 } },
  ]);
  assert.deepEqual(stars, { 'do-trois': 3, escalier: 3 });
  assert.equal(totalStars(stars), 6);
});

test('mission conseillée : la première non réussie, puis celles sans trois étoiles', () => {
  assert.equal(nextMission({}).id, MISSIONS[0].id);
  assert.equal(nextMission({ [MISSIONS[0].id]: 2 }).id, MISSIONS[1].id);
  const allDone = Object.fromEntries(MISSIONS.map((m) => [m.id, 1]));
  assert.equal(nextMission(allDone).id, MISSIONS[0].id);
  const allPerfect = Object.fromEntries(MISSIONS.map((m) => [m.id, 3]));
  assert.equal(nextMission(allPerfect).id, MISSIONS[0].id);
});

test('encouragements : aide croissante après erreurs, aucun message culpabilisant', () => {
  assert.match(encouragement('wrong', 2), /clignote/);
  assert.match(encouragement('wrong', 3), /bonne note/);
  for (const n of [0, 1, 2, 3]) assert.doesNotMatch(encouragement('wrong', n), /nul|raté|mauvais|faute/i);
  assert.match(encouragement('done', 1), /réussie/);
});
