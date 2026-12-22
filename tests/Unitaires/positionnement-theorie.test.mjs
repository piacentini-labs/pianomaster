// Évaluation de départ, partie théorie : questions sans jouer (2 par niveau inférieur, du plus simple au plus exigeant),
// tirées des leçons du bon niveau, réponses présentes dans les choix ; bilan par niveau et leçons à revoir ; contrôle
// du bilan reçu de l'interface avant enregistrement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { theoryQuestions, theorySummary, sanitizeTheory, LESSON_LEVEL_OF_RANK, placementAdvice } from '../../src/Learning/Progression/placement-theory.js';
import { LEVELS, levelById, placementPlan, placementOutcome } from '../../src/Learning/Progression/levels.js';
import { findLesson } from '../../src/Learning/Course/registry.js';
import { setNotation } from '../../src/Learning/Course/course.js';

test('questions : 2 par niveau inférieur, dans l\'ordre, leçons du niveau correspondant, sans son ni clavier', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  assert.equal(theoryQuestions('decouverte', 1).length, 0, 'Découverte : aucun prérequis');
  for (const target of LEVELS.slice(1)) {
    for (let seed = 1; seed <= 15; seed++) {
      const qs = theoryQuestions(target.id, seed);
      const below = LEVELS.filter((l) => l.rank < target.rank);
      assert.equal(qs.length, 2 * below.length, `${target.id} graine ${seed}`);
      assert.deepEqual(qs.map((q) => q.levelId), below.flatMap((l) => [l.id, l.id]), 'ordre croissant');
      for (const q of qs) {
        assert.equal(findLesson(q.lessonId).lesson.level, LESSON_LEVEL_OF_RANK[levelById(q.levelId).rank], q.lessonId);
        assert.ok(q.choices.includes(q.answer) && q.choices.length >= 3 && new Set(q.choices).size === q.choices.length, q.prompt);
        assert.ok(!('listen' in q) && !('show' in q));
      }
      for (const l of below) { const ids = qs.filter((q) => q.levelId === l.id).map((q) => q.lessonId); assert.notEqual(ids[0], ids[1], 'deux leçons différentes'); }
    }
  }
});

test('bilan : justes, sans réponse, par niveau ; leçons à revoir sans doublon', () => {
  const qs = [
    { levelId: 'decouverte', levelTitle: 'Découverte', lessonId: 'cours-04', lessonTitle: 'A', answer: 'x' },
    { levelId: 'decouverte', levelTitle: 'Découverte', lessonId: 'cours-02', lessonTitle: 'B', answer: 'y' },
    { levelId: 'debutant', levelTitle: 'Débutant', lessonId: 'cours-06', lessonTitle: 'C', answer: 'z' },
    { levelId: 'debutant', levelTitle: 'Débutant', lessonId: 'cours-06', lessonTitle: 'C', answer: 'w' },
  ];
  const s = theorySummary(qs, ['x', null, 'mauvais', 'faux']);
  assert.deepEqual(s.byLevel.map((x) => [x.levelId, x.correct, x.total, x.skipped]), [['decouverte', 1, 2, 1], ['debutant', 0, 2, 0]]);
  assert.deepEqual(s.review.map((x) => x.lessonId), ['cours-06']);
  assert.equal(s.correct, 1); assert.equal(s.answered, 3); assert.equal(s.total, 4);
});

test('contrôle avant enregistrement : bilan cohérent accepté, données incohérentes ou inconnues refusées', () => {
  const ok = sanitizeTheory({ byLevel: [{ levelId: 'decouverte', levelTitle: 'X', correct: 1, total: 2, skipped: 1 }], review: [{ lessonId: 'cours-04', lessonTitle: '<b>truc</b>' }, { lessonId: 'inconnue' }] });
  assert.deepEqual(ok, { byLevel: [{ levelId: 'decouverte', levelTitle: 'Découverte', correct: 1, total: 2, skipped: 1 }], review: [{ lessonId: 'cours-04', lessonTitle: findLesson('cours-04').lesson.title }], correct: 1, answered: 1, total: 2 });
  assert.equal(sanitizeTheory(null), null);
  assert.equal(sanitizeTheory({ byLevel: [{ levelId: 'pirate', correct: 0, total: 1, skipped: 0 }], review: [] }), null);
  assert.equal(sanitizeTheory({ byLevel: [{ levelId: 'decouverte', correct: 3, total: 2, skipped: 0 }], review: [] }), null);
  assert.equal(sanitizeTheory({ byLevel: [{ levelId: 'decouverte', correct: 1.5, total: 2, skipped: 0 }], review: [] }), null);
});

// —— Profils fictifs (calcul pur : aucune donnée n'est écrite, ni dans une base réelle ni ailleurs) ——
const TARGET = 'intermediaire'; // épreuves jouées : Découverte, Débutant, Élémentaire ; théorie : 2 questions par niveau
const theoryOf = (perLevel) => ({ byLevel: perLevel.map(([levelId, correct, skipped = 0]) => ({ levelId, levelTitle: levelById(levelId).title, correct, total: 2, skipped })), review: [], correct: perLevel.reduce((s, x) => s + x[1], 0), answered: perLevel.reduce((s, x) => s + 2 - (x[2] || 0), 0), total: perLevel.length * 2 });
function profile(playedPasses, perLevel) {
  const plan = placementPlan(TARGET);
  const results = plan.map((_, i) => (i < playedPasses.length ? { passed: playedPasses[i] } : null));
  const outcome = placementOutcome(TARGET, results);
  return placementAdvice(TARGET, outcome, perLevel ? theoryOf(perLevel) : null, playedPasses.length);
}

test('profils fictifs : recommandations prudentes, justifiées, jamais humiliantes', () => {
  // 1. débutant absolu : échoue la première épreuve, ne connaît pas encore la théorie
  const a = profile([false], [['decouverte', 0], ['debutant', 0, 2], ['elementaire', 0, 2]]);
  assert.equal(a.recommended, 'decouverte');
  assert.match(a.reason, /Reconnaissance des notes/);
  assert.match(a.reason, /ne dit pas que vous « n'y arrivez pas »/);
  assert.deepEqual(a.strengths, []);
  // 2. connaît le nom des notes
  const b = profile([true, false], [['decouverte', 2], ['debutant', 1], ['elementaire', 0]]);
  assert.equal(b.recommended, 'debutant');
  assert.ok(b.strengths.some((s) => /Théorie du niveau Découverte : sans faute/.test(s)) && b.strengths.some((s) => /Épreuve jouée du niveau Découverte/.test(s)));
  // 3. a déjà joué quelques morceaux
  const c = profile([true, true, false], [['decouverte', 2], ['debutant', 2], ['elementaire', 1]]);
  assert.equal(c.recommended, 'elementaire');
  assert.deepEqual(c.notes, []);
  // 4. lit bien, manque de technique : théorie en avance sur le jeu
  const d = profile([true, false], [['decouverte', 2], ['debutant', 2], ['elementaire', 2]]);
  assert.equal(d.recommended, 'debutant');
  assert.ok(d.notes.some((n) => /théoriques sont en avance/.test(n)));
  // 5. joue d'oreille, peu de solfège : jeu en avance sur la théorie
  const e = profile([true, true, false], [['decouverte', 0], ['debutant', 0], ['elementaire', 0]]);
  assert.equal(e.recommended, 'elementaire');
  assert.ok(e.notes.some((n) => /jouer d'oreille est un atout/.test(n)));
  assert.ok(e.review.length >= 2);
  // 6. reprise après une longue interruption : théorie passée, jeu partiel
  const f = profile([true, false], null);
  assert.equal(f.recommended, 'debutant');
  assert.deepEqual(f.notes, []);
  // données insuffisantes : rien de joué, théorie passée → départ prudent et révisable
  const g = profile([], null);
  assert.equal(g.recommended, 'decouverte');
  assert.match(g.reason, /prudent/);
  // aucun vocabulaire d'échec ou de note globale dans les messages
  for (const x of [a, b, c, d, e, f, g]) for (const m of [x.reason, ...x.notes, ...x.review]) assert.doesNotMatch(m, /échec|nul|insuffisant|mauvais/i, m);
});
