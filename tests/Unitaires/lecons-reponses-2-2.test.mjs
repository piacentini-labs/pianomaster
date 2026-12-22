// Toutes les leçons (132) : la bonne réponse de chaque étape est acceptée, une erreur est refusée avec une explication,
// et chaque étape alimente au moins une compétence (carte des compétences). 4 tirages par leçon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES } from '../../src/Learning/Course/registry.js';
import { lessonSteps, checkNote, checkSeq, checkChord, checkFree, rhythmOnsets, checkRhythm, ACCEPT } from '../../src/Learning/Course/course.js';
import { stepCapacity, competenciesFor } from '../../src/Learning/Progression/competencies.js';

test('chaque étape de chaque leçon : réponse juste acceptée, erreur expliquée, compétence rattachée', () => {
  let steps = 0;
  for (const c of Object.values(COURSES)) for (const l of c.list) for (const seed of [1, 2, 3, 4]) {
    for (const st of lessonSteps(l, seed)) {
      steps++;
      const where = `${l.id} — ${st.prompt}`;
      assert.ok(st.prompt, `${l.id} : consigne`);
      assert.ok(competenciesFor(l.id, stepCapacity(st)).length, `${where} : aucune compétence`);
      if (st.type === 'choice') {
        assert.ok(st.choices.includes(st.answer) && st.explain, where);
        assert.equal(new Set(st.choices).size, st.choices.length, `${where} : choix en double`);
      } else if (st.type === 'note') {
        const ok = (p) => checkNote(st, p).ok;
        let good = st.pitch ?? (st.pc != null ? 60 + st.pc : null);
        if (st.accept) good = Array.from({ length: 61 }, (_, i) => 36 + i).find((p) => ACCEPT[st.accept.kind](p, st.accept));
        assert.ok(good != null && ok(good), where);
        const bad = Array.from({ length: 61 }, (_, i) => 36 + i).find((p) => !ok(p));
        if (bad != null) assert.ok(checkNote(st, bad).message.length >= 12, `${where} : erreur expliquée`);
      } else if (st.type === 'seq') {
        let s = {};
        let r;
        for (const p of st.notes) { r = checkSeq(st, s, p); s = { index: r.index }; }
        assert.ok(r.done, where);
        const w = checkSeq(st, {}, st.notes[0] + 1);
        assert.ok(!w.ok && w.message.length >= 12, `${where} : erreur expliquée`);
      } else if (st.type === 'chord') {
        assert.ok(checkChord(st, new Set(st.notes)).ok, where);
      } else if (st.type === 'rhythm') {
        const { onsets } = rhythmOnsets(st.pattern);
        assert.ok(checkRhythm(onsets, onsets).score >= 0.99, where);
      } else if (st.type === 'free') {
        let s = {};
        let r;
        let p = 48;
        for (let i = 0; i < st.count; i++) { while (!ACCEPT[st.accept.kind](p, st.accept)) p++; r = checkFree(st, s, p); s = { count: r.count }; }
        assert.ok(r.done, where);
      }
    }
  }
  assert.ok(steps > 3000, `${steps} étapes vérifiées`);
});
