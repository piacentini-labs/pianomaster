// Audit pédagogique des leçons (contenu réel) : node scripts/Pedagogie/audit-lecons.mjs [--json]
// Pour chaque leçon, dans l'ordre du programme : texte, démonstrations, étapes, termes employés et termes utilisés
// AVANT la leçon qui les enseigne (prérequis implicites). Lecture seule.
import { COURSES, MODULES, findLesson, prerequisitesOf } from '../../src/Learning/Course/registry.js';
import { lessonSteps } from '../../src/Learning/Course/course.js';
import { mistakesOf } from '../../src/Learning/Course/mistakes.js';
import { plainText, lessonBlocks } from '../../src/Learning/Course/slides.js';
import { ILLUSTRATIONS } from '../../src/Learning/Course/illustrations.js';
import { GLOSSARY, termsIn, termById } from '../../src/Learning/Glossary/glossary.js';

const order = [];
for (const m of MODULES) for (const [course, id] of m.items) if (!order.some((x) => x.id === id)) order.push({ id, course, module: m.id });
for (const [course, c] of Object.entries(COURSES)) for (const l of c.list) if (!order.some((x) => x.id === l.id)) order.push({ id: l.id, course, module: '—' });
const pos = new Map(order.map((x, i) => [x.id, i]));
const rows = order.map(({ id, course, module }) => {
  const l = findLesson(id).lesson;
  const steps = (() => { try { return lessonSteps(l, 1); } catch { return []; } })();
  const text = plainText(l.explain);
  const all = `${l.objective} ${text} ${steps.map((s) => s.prompt || '').join(' ')}`;
  return { id, course, module, level: l.level, title: l.title, words: text.split(/\s+/).filter(Boolean).length, blocks: lessonBlocks(l.explain).length,
    demos: (l.demo || []).length, steps: steps.length, types: [...new Set(steps.map((s) => s.type))], practice: (l.practice || []).length,
    mistakes: mistakesOf(l).length, illustrated: Boolean(ILLUSTRATIONS[id]), prereqs: prerequisitesOf(id), terms: termsIn(all) };
});
// terme employé avant la leçon qui l'enseigne
const early = [];
for (const r of rows) for (const t of r.terms) {
  const def = termById(t).lesson;
  if (def !== r.id && pos.has(def) && pos.get(def) > pos.get(r.id)) early.push({ lesson: r.id, term: t, taughtIn: def });
}
const firstUse = new Map();
for (const e of early) if (!firstUse.has(e.term)) firstUse.set(e.term, e);
const summary = {
  lessons: rows.length,
  shortExplain: rows.filter((r) => r.words < 60).map((r) => `${r.id} (${r.words} mots)`),
  noDemo: rows.filter((r) => !r.demos).length,
  fewSteps: rows.filter((r) => r.steps < 4).map((r) => `${r.id} (${r.steps})`),
  illustrated: rows.filter((r) => r.illustrated).length,
  termsUsedBeforeTaught: [...firstUse.values()].map((e) => `${termById(e.term).term} : employé dès ${e.lesson}, enseigné en ${e.taughtIn}`),
  glossaryTermsNeverUsed: GLOSSARY.filter((t) => !rows.some((r) => r.terms.includes(t.id))).map((t) => t.id),
};
if (process.argv.includes('--json')) console.log(JSON.stringify({ summary, rows }, null, 1));
else {
  console.log(`Leçons analysées : ${summary.lessons} ; sans démonstration : ${summary.noDemo} ; illustrées à la main : ${summary.illustrated}`);
  console.log(`Explication de moins de 60 mots (${summary.shortExplain.length}) : ${summary.shortExplain.join(', ')}`);
  console.log(`Moins de 4 étapes d'exercice (${summary.fewSteps.length}) : ${summary.fewSteps.join(', ')}`);
  console.log(`Termes employés avant d'être enseignés (${summary.termsUsedBeforeTaught.length}) :\n  ${summary.termsUsedBeforeTaught.join('\n  ')}`);
  console.log(`Termes du lexique jamais employés : ${summary.glossaryTermsNeverUsed.join(', ') || 'aucun'}`);
}
