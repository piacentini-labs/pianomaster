// Maîtrise des compétences (activity_results) et moteur de révision espacée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { skillState, skillsOverview, lessonSkillStates } from '../../src/Learning/Statistics/skills.js';
import { revisionPlan, reviewState, lessonHistory, DURATIONS, INTERVALS } from '../../src/Learning/Progression/revision.js';
import { allCourseLessons } from '../../src/Learning/Course/registry.js';
import { generateExercise } from '../../src/Learning/Exercises/generator.js';

const at = (d, h = 10) => `2026-10-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00.000Z`;
const res = (skill, outcome, d) => ({ skill, activity: `lecon:${skill.split(':')[0]}`, outcome, correct: outcome !== 'failed', at: at(d) });

test('une seule bonne réponse ne suffit pas ; réussites autonomes sur deux jours exigées', () => {
  assert.equal(skillState([res('a:choice', 'immediate', 1)]).status, 'new');
  assert.notEqual(skillState([res('a:choice', 'immediate', 1), res('a:choice', 'immediate', 1), res('a:choice', 'immediate', 1)]).status, 'mastered', 'un seul jour');
  const s = skillState([res('a:choice', 'immediate', 1), res('a:choice', 'immediate', 1), res('a:choice', 'immediate', 3)]);
  assert.equal(s.status, 'mastered');
  assert.equal(s.confidence, 1);
});

test('réussites avec indice ou après correction : distinguées et moins sûres que l\'autonomie', () => {
  const helped = skillState([res('a:note', 'hint', 1), res('a:note', 'corrected', 2), res('a:note', 'hint', 3), res('a:note', 'corrected', 4)]);
  assert.equal(helped.hint, 2);
  assert.equal(helped.corrected, 2);
  assert.notEqual(helped.status, 'mastered');
  assert.ok(helped.confidence < 0.5);
  const fragile = skillState([res('a:note', 'failed', 1), res('a:note', 'failed', 2), res('a:note', 'corrected', 3)]);
  assert.equal(fragile.status, 'fragile');
  // une erreur ancienne ne pénalise plus après des réussites récentes
  const recovered = skillState([res('a:note', 'failed', 1), res('a:note', 'failed', 1), ...[2, 3, 4, 5].map((d) => res('a:note', 'immediate', d))]);
  assert.equal(recovered.status, 'mastered');
  assert.equal(recovered.failed, 2, 'historique conservé');
});

test('vue d\'ensemble : les compétences fragiles d\'abord ; agrégat par leçon', () => {
  const list = skillsOverview([res('a:choice', 'immediate', 1), res('b:note', 'failed', 1), res('b:note', 'failed', 2)]);
  assert.equal(list[0].skill, 'b:note');
  assert.equal(lessonSkillStates([res('a:choice', 'immediate', 1), res('a:note', 'failed', 1)]).a.attempts, 2);
});

test('répétition espacée : intervalles croissants, échéance, fragilité', () => {
  assert.deepEqual(INTERVALS, [1, 2, 4, 7, 14, 30]);
  assert.equal(reviewState({ lastAt: '2026-10-10', reviews: [] }, '2026-10-11').due, true);
  assert.equal(reviewState({ lastAt: '2026-10-10', reviews: ['a', 'b', 'c'] }, '2026-10-12').due, false, 'intervalle de 7 jours');
  assert.equal(reviewState({ lastAt: '2026-10-10', reviews: ['a', 'b', 'c'] }, '2026-10-17').due, true);
  assert.equal(reviewState({ lastAt: '2026-10-12', reviews: ['a', 'b', 'c', 'd'], fragile: true }, '2026-10-12').due, true, 'fragile : tout de suite');
  const h = lessonHistory([res('x:choice', 'immediate', 1), res('x:note', 'immediate', 1), res('x:choice', 'failed', 3), res('x:choice', 'immediate', 5), res('x:note', 'immediate', 5)]);
  assert.deepEqual(h.x.reviews, ['2026-10-05'], 'le compteur repart après une séance ratée');
  assert.equal(h.x.lastAt, '2026-10-05');
});

test('plan de révision : structure, notions déjà abordées uniquement, variations, options', () => {
  const lessons = allCourseLessons();
  const progress = { 'cours-04': { completed: true, updated_at: '2026-09-20T10:00:00Z' }, 'solf-01': { completed: true, updated_at: '2026-10-09T10:00:00Z' }, 'ry-02': { completed: false, updated_at: '2026-10-11T10:00:00Z' } };
  const activities = [res('ry-02:rhythm', 'failed', 11), res('ry-02:choice', 'corrected', 11), res('solf-01:choice', 'immediate', 9)];
  const base = { lessons, progress, activities, rank: 2, today: '2026-10-12' };
  const plan = revisionPlan({ ...base, options: { duration: 'medium' } });
  assert.equal(plan.length, DURATIONS.medium.items);
  assert.equal(plan[0].kind, 'warmup');
  assert.equal(plan[plan.length - 1].kind, 'synthesis');
  const lessonIds = plan.filter((x) => x.lessonId).map((x) => x.lessonId);
  assert.ok(lessonIds.every((id) => progress[id]), `seulement des leçons abordées : ${lessonIds}`);
  assert.ok(plan.some((x) => x.kind === 'fragile' && x.lessonId === 'ry-02'), 'la leçon fragile est proposée');
  assert.ok(plan.some((x) => x.lessonId === 'cours-04'), 'ancienne notion à consolider (22 jours)');
  for (const x of plan.filter((y) => y.target.params.exercise)) assert.ok(generateExercise(x.target.params.exercise).notes.length > 3, x.title);
  // durées
  assert.equal(revisionPlan({ ...base, options: { duration: 'short' } }).length, 3);
  assert.equal(revisionPlan({ ...base, options: { duration: 'deep' } }).length, 7);
  // thème : uniquement les leçons de ce parcours
  const solf = revisionPlan({ ...base, options: { duration: 'medium', course: 'solfege' } });
  assert.ok(solf.filter((x) => x.lessonId).every((x) => x.lessonId.startsWith('solf-')));
  // main gauche respectée pour les exercices à une main
  const left = revisionPlan({ ...base, options: { duration: 'medium', hand: 'L' } });
  assert.ok(left.filter((x) => x.target.params.exercise && x.target.params.exercise.hands !== 'both').every((x) => x.target.params.exercise.hands === 'L'));
  // séances différentes d'une graine à l'autre
  const titles = new Set([1, 2, 3, 4, 5].map((seed) => JSON.stringify(revisionPlan({ ...base, seed }).map((x) => x.title + JSON.stringify(x.target.params.exercise?.key ?? '')))));
  assert.ok(titles.size >= 2, 'variété');
  // nouvel élève : aucune leçon abordée → exercices de découverte seulement
  const fresh = revisionPlan({ lessons, rank: 1, today: '2026-10-12' });
  assert.ok(fresh.every((x) => !x.lessonId));
});
