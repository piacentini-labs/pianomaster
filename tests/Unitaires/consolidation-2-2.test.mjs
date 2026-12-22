// Module N : les bilans cumulatifs sont réussissables (bonne réponse acceptée) et vérifient l'application, pas
// seulement la mémoire ; une mauvaise réponse est refusée avec une explication ; l'échec renvoie aux leçons préalables.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONSOLIDATION_COURSE } from '../../src/Learning/Course/consolidation-course.js';
import { lessonSteps, checkNote, checkSeq, checkChord, rhythmOnsets, checkRhythm } from '../../src/Learning/Course/course.js';
import { MODULES, prerequisitesOf, remediationLessons } from '../../src/Learning/Course/registry.js';

test('module N : 8 bilans rangés dans le programme', () => {
  const n = MODULES.find((m) => m.id === 'N');
  assert.deepEqual(n.items.map(([, id]) => id), CONSOLIDATION_COURSE.map((l) => l.id));
});

test('chaque étape de chaque bilan accepte la bonne réponse et refuse une erreur (10 tirages)', () => {
  for (const l of CONSOLIDATION_COURSE) {
    for (let seed = 1; seed <= 10; seed++) {
      const steps = lessonSteps(l, seed);
      const kinds = new Set(steps.map((s) => s.type));
      assert.ok(steps.length >= 4, `${l.id} : au moins 4 étapes`);
      assert.ok([...kinds].some((k) => k !== 'choice'), `${l.id} : au moins une étape jouée ou tapée (application)`);
      for (const st of steps) {
        if (st.type === 'choice') { assert.ok(st.choices.includes(st.answer) && st.explain, `${l.id} : ${st.prompt}`); continue; }
        if (st.type === 'note') {
          assert.equal(checkNote(st, st.pitch).ok, true, `${l.id} : ${st.prompt}`);
          const wrong = checkNote(st, st.pitch + 1);
          assert.equal(wrong.ok, false);
          assert.ok(wrong.message.length > 10, 'erreur expliquée');
          continue;
        }
        if (st.type === 'seq') {
          let state = {};
          let r;
          for (const p of st.notes) { r = checkSeq(st, state, p); state = { index: r.index }; }
          assert.equal(r.done, true, `${l.id} : ${st.prompt}`);
          continue;
        }
        if (st.type === 'chord') { assert.equal(checkChord(st, new Set(st.notes)).ok, true, st.prompt); assert.equal(checkChord(st, new Set(st.notes.slice(1))).ok, false); continue; }
        if (st.type === 'rhythm') { const { onsets: on } = rhythmOnsets(st.pattern); assert.ok(checkRhythm(on, on).score >= 0.99, st.prompt); continue; }
        assert.fail(`${l.id} : type inattendu ${st.type}`);
      }
    }
  }
});

test('échec d\'un bilan : les leçons préalables non validées sont proposées', () => {
  for (const l of CONSOLIDATION_COURSE) {
    assert.ok(prerequisitesOf(l.id).length >= 1, l.id);
    assert.ok(remediationLessons(l.id, {}).length >= 1, `${l.id} : rattrapage proposé`);
  }
});
