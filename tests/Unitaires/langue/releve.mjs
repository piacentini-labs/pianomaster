// Relevé des contenus générés dans la langue de PIANOMASTER_LANG (lancé par langue-anglaise-2-2.test.mjs, un processus
// par langue : la langue est fixée au chargement). Structure (indépendante de la langue) et textes affichés.
import fs from 'node:fs';
import { COURSES } from '../../../src/Learning/Course/registry.js';
import { lessonSteps, LANDMARKS } from '../../../src/Learning/Course/course.js';
import { lessonSlides } from '../../../src/Learning/Course/slides.js';
import { MISTAKES } from '../../../src/Learning/Course/mistakes.js';
import { repertoireFor } from '../../../src/Learning/Course/repertoire.js';
import { fullCatalog } from '../../../src/MIDI/Library/catalog.js';
import { GAMES, gameRounds } from '../../../src/Learning/Games/games.js';
import { GLOSSARY, termById } from '../../../src/Learning/Glossary/glossary.js';
import * as glossary from '../../../src/Learning/Glossary/glossary.js';
import { EXERCISE_TYPES, generateExercise } from '../../../src/Learning/Exercises/generator.js';
import { COMPETENCIES } from '../../../src/Learning/Progression/competencies.js';
import { ACTIVITIES } from '../../../src/Learning/Progression/daily-adaptive.js';
import { shownCatalogEntry } from '../../../src/Core/Services/shown-piece.js';

const structure = {};
const texts = {};
const errors = [];
const TEXT = new Set(['prompt', 'explain', 'choices', 'answer', 'title', 'label', 'labels', 'hint', 'caption', 'texts', 'names', 'why', 'from']);
/** Étape sans ses textes ; les choix deviennent leur nombre et le rang de la bonne réponse. */
const shape = (v, key = '') => {
  if (TEXT.has(key)) return undefined;
  if (Array.isArray(v)) return v.map((x) => shape(x) ?? null);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x, k)]).filter(([, x]) => x !== undefined));
  return typeof v === 'function' ? undefined : v;
};
const step = (id, st) => {
  if (st.choices && (new Set(st.choices).size !== st.choices.length || !st.choices.includes(st.answer))) errors.push(`${id} — ${st.prompt} : ${st.choices.join(' | ')} (${st.answer})`);
  texts[id] = [st.prompt, ...(st.choices || []), st.explain || '', st.hint || ''].join(' ¦ ');
  return { ...shape(st), n: st.choices?.length, rank: st.choices?.indexOf(st.answer) };
};
const walk = (v, path) => {
  if (typeof v === 'string') texts[path] = v;
  else if (v && typeof v === 'object' && !(v instanceof RegExp)) for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
};

for (const c of Object.values(COURSES)) for (const l of c.list) {
  for (let seed = 1; seed <= 8; seed++) lessonSteps(l, seed).forEach((st, i) => { structure[`${l.id}/${seed}/${i}`] = step(`${l.id}/${seed}/${i}`, st); });
  walk([l.title, l.objective, l.explain, l.demo?.map((d) => d.label), l.practice?.map((p) => p.title)], l.id);
  const slides = lessonSlides(l, { mistakes: MISTAKES[l.id] || [] });
  structure[`${l.id}/fiches`] = slides.map((s) => s.kind);
  walk(slides, `${l.id}/fiches`);
  structure[`${l.id}/repertoire`] = repertoireFor(l, fullCatalog(), 3).map((x) => x.piece.id);
  const shown = repertoireFor(l, fullCatalog().map(shownCatalogEntry), 3);
  if (shown.map((x) => x.piece.id).join() !== structure[`${l.id}/repertoire`].join()) errors.push(`${l.id} : répertoire différent avec le catalogue affiché`);
  walk(shown.map((x) => x.reason), `${l.id}/repertoire`);
}
for (const g of GAMES) for (let level = 1; level <= 5; level++) for (let seed = 1; seed <= 4; seed++) {
  gameRounds(g, level, seed).forEach((st, i) => { const id = `${g.id}/${level}/${seed}/${i}`; structure[id] = step(id, st); });
}
for (const t of EXERCISE_TYPES) { const ex = generateExercise({ type: t.id, key: 0, hands: 'R', bpm: 60, seed: 3, level: 2 }); structure[`exercice/${t.id}`] = ex.notes; walk([t.label, t.description, ex.title], `exercice/${t.id}`); }
structure.lexique = GLOSSARY.map((t) => [t.id, t.domain, t.lesson || null, Boolean(termById(t.id))]);
for (const t of GLOSSARY) walk([t.term, t.short, t.long, t.example, t.check?.q, t.check?.choices], `lexique/${t.id}`);
for (const t of GLOSSARY) if (t.check && (!t.check.choices.includes(t.check.answer) || new Set(t.check.choices).size !== t.check.choices.length)) errors.push(`lexique ${t.id}`);
walk(COMPETENCIES.map((c) => c.title), 'competences');
walk(ACTIVITIES.map((a) => a.title), 'activites');
walk(LANDMARKS, 'reperes');
fs.writeFileSync(process.argv[2], JSON.stringify({ structure, texts, errors, lexique: Object.keys(glossary) }));
