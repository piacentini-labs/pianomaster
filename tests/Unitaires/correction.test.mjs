// Correction intelligente : jamais la même question après la correction, variantes de même notion, indices,
// résultats distincts (immédiat, avec indice, après correction…), score autonome.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSE, lessonSteps, lessonScore } from '../../src/Learning/Course/course.js';
import { SOLFEGE } from '../../src/Learning/Course/solfege.js';
import { CHORDS_COURSE } from '../../src/Learning/Course/chords-course.js';
import { variantStep, hintFor, sameQuestion, guidedVariant, outcomeOf, summarizeOutcomes, isKnowledgeStep } from '../../src/Learning/Course/correction.js';

const ALL = [...COURSE, ...SOLFEGE, ...CHORDS_COURSE];

test('après une erreur, la nouvelle question n\'est jamais identique (toutes les étapes de connaissance de tous les cours)', () => {
  let generated = 0;
  let guided = 0;
  let transfer = 0;
  const repeated = [];
  const missing = new Set();
  for (const lesson of ALL) {
    for (const seed of [1, 42, 777]) {
      const steps = lessonSteps(lesson, seed);
      steps.forEach((st, i) => {
        if (!isKnowledgeStep(st)) return;
        for (const attempt of [1, 2]) {
          const v = variantStep(lesson, seed, i, attempt, st, steps);
          if (!v) { missing.add(lesson.id); continue; } // pas de question nouvelle : la question reste « à revoir »
          assert.equal(v.type, st.type, `${lesson.id} étape ${i} : même type d'activité`);
          if (v.type === 'choice') assert.ok(v.choices.includes(v.answer));
          // une question de choix dont la réponse a été montrée n'est jamais reposée, même mélangée
          // (une question d'écoute de même réponse mais avec un autre son, depuis une autre note, est une nouvelle question)
          if (v.type === 'choice' && v.prompt === st.prompt && v.answer === st.answer && JSON.stringify(v.staff || null) === JSON.stringify(st.staff || null)
            && JSON.stringify(v.listen || null) === JSON.stringify(st.listen || null)) repeated.push(`${lesson.id}#${i}`);
          assert.ok(!(sameQuestion(v, st) && !v.guided), `${lesson.id} étape ${i} tentative ${attempt} : question identique`);
          if (v.transfer) transfer++; else if (v.guided) guided++; else generated++;
        }
      });
    }
  }
  assert.deepEqual(repeated, [], 'questions de choix reposées après correction');
  assert.ok(generated > 50, `variantes générées : ${generated}`);
  assert.ok(guided > 0, `identifications guidées : ${guided}`);
  assert.ok(transfer > 0, `questions de transfert : ${transfer}`);
  // indicateur de contenu : leçons sans question de réserve pour au moins une question (à enrichir)
  console.log(`leçons sans question de réserve pour au moins une question : ${missing.size} — ${[...missing].join(', ')}`);
});

test('variante guidée d\'une note : trois touches marquées de même couleur dont la bonne', () => {
  const g = guidedVariant({ type: 'note', pitch: 60, prompt: 'Trouvez le Do central.' });
  assert.equal(g.show.length, 3);
  assert.ok(g.show.includes(60));
  assert.ok(g.show.every((p) => [0, 2, 4, 5, 7, 9, 11].includes(p % 12)), 'touches blanches comme la cible');
  const b = guidedVariant({ type: 'note', pc: 6, prompt: 'Trouvez un Fa♯.' });
  assert.ok(b.show.includes(66) && b.show.every((p) => [1, 3, 6, 8, 10].includes(p % 12)));
});

test('indices : choix (deux réponses fausses retirées), note (repère et octave), suite, accord', () => {
  const c = hintFor({ type: 'choice', choices: ['A', 'B', 'C', 'D'], answer: 'C' });
  assert.equal(c.remove.length, 2);
  assert.ok(!c.remove.includes('C'));
  assert.match(hintFor({ type: 'note', pitch: 72 }).text, /1 octave au-dessus du Do central/);
  assert.match(hintFor({ type: 'note', pitch: 60 }).text, /octave du Do central/);
  assert.match(hintFor({ type: 'note', pc: 0 }).text, /groupe de deux touches noires/);
  assert.deepEqual(hintFor({ type: 'chord', notes: [64, 60, 67] }).show, [60]);
});

test('résultats distincts et score autonome (indice et variantes exclus du score)', () => {
  assert.equal(outcomeOf({ firstTry: true }), 'immediate');
  assert.equal(outcomeOf({ firstTry: true, hinted: true }), 'hint');
  assert.equal(outcomeOf({ firstTry: false, corrected: true }), 'corrected');
  assert.equal(outcomeOf({ failed: true }), 'failed');
  assert.equal(outcomeOf({ skipped: true }), 'skipped');
  const results = [{ firstTry: true }, { firstTry: true, hinted: true }, { firstTry: false, corrected: true }, { firstTry: true, variant: true }, { skipped: true }];
  assert.deepEqual(summarizeOutcomes(results), { immediate: 1, hint: 1, corrected: 1, remediated: 0, failed: 0, skipped: 1 });
  assert.equal(lessonScore(results), 1 / 3);
});
