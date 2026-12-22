// Programme 1.3.2 : prérequis (existants, sans cycle, jamais plus difficiles que la leçon), progression des modules
// sans saut de deux niveaux, titres uniques ; gammes jouées vérifiées par un calcul indépendant (formules
// d'intervalles), armures jouées dans l'ordre, étapes jouées présentes dans les leçons pratiques.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, CROSS_PREREQS, prerequisitesOf, findLesson, allCourseLessons } from '../../src/Learning/Course/registry.js';
import { lessonSteps, setNotation } from '../../src/Learning/Course/course.js';
import { ascendingPitches } from '../../src/Learning/Course/scales-course.js';
import { scaleSheet, MAJOR_KEYS, MINOR_KEYS } from '../../src/Piano/Scales/theory.js';

const ALL = allCourseLessons().map((x) => x.lesson);
const level = (id) => findLesson(id).lesson.level;
const steps = (p) => p.slice(1).map((x, i) => x - p[i]);
const MAJOR = [2, 2, 1, 2, 2, 2, 1];
const NATURAL = [2, 1, 2, 2, 1, 2, 2];
const HARMONIC = [2, 1, 2, 2, 1, 3, 1];
const MELODIC_UP = [2, 1, 2, 2, 2, 2, 1];

test('prérequis : existants, jamais plus difficiles que la leçon, sans cycle', () => {
  for (const [id, list] of Object.entries(CROSS_PREREQS)) {
    assert.ok(findLesson(id), `${id} inconnue`);
    for (const p of list) assert.ok(findLesson(p), `${id} ← ${p} inconnue`);
  }
  const graph = Object.fromEntries(ALL.map((l) => [l.id, prerequisitesOf(l.id)]));
  for (const [id, list] of Object.entries(graph)) {
    for (const p of list) {
      assert.ok(graph[p], `${id} ← ${p}`);
      assert.ok(level(p) <= level(id), `${id} (niv. ${level(id)}) ← ${p} (niv. ${level(p)})`);
      assert.notEqual(p, id);
    }
  }
  const state = {};
  const visit = (id, path) => {
    if (state[id] === 'done') return;
    assert.notEqual(state[id], 'open', `cycle : ${[...path, id].join(' → ')}`);
    state[id] = 'open';
    for (const p of graph[id]) visit(p, [...path, id]);
    state[id] = 'done';
  };
  for (const id of Object.keys(graph)) visit(id, []);
  // seules les vraies portes d'entrée n'ont aucun prérequis
  const roots = Object.keys(graph).filter((id) => !graph[id].length).sort();
  assert.deepEqual(roots, ['ba-01', 'ry-01'].sort(), `sans prérequis : ${roots}`);
});

test('progression : aucun saut de deux niveaux dans l\'ordre d\'un module ; titres uniques', () => {
  for (const m of MODULES) {
    const lv = m.items.map(([, id]) => level(id));
    lv.forEach((v, i) => { if (i) assert.ok(v - lv[i - 1] < 2, `module ${m.id} : ${m.items[i - 1][1]} (${lv[i - 1]}) → ${m.items[i][1]} (${v})`); });
  }
  const titles = ALL.map((l) => l.title.toLowerCase());
  assert.equal(new Set(titles).size, titles.length);
});

test('gammes jouées : formules d\'intervalles exactes, 8 notes de la tonique à l\'octave', () => {
  for (const [l, a] of MAJOR_KEYS) assert.deepEqual(steps(ascendingPitches(scaleSheet(l, a, 'major'))), MAJOR, `${l}${a} majeur`);
  for (const [l, a] of MINOR_KEYS) {
    assert.deepEqual(steps(ascendingPitches(scaleSheet(l, a, 'minor'))), NATURAL);
    assert.deepEqual(steps(ascendingPitches(scaleSheet(l, a, 'harmonic'))), HARMONIC);
    assert.deepEqual(steps(ascendingPitches(scaleSheet(l, a, 'melodic'))), MELODIC_UP);
  }
});

test('leçons de gammes : la gamme demandée est celle du titre ; armure jouée dans l\'ordre ; toniques correctes', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  const SHARPS = [6, 1, 8, 3, 10, 5, 0];
  const FLATS = [10, 3, 8, 1, 6, 11, 4];
  for (let seed = 1; seed <= 30; seed++) {
    for (const st of lessonSteps(findLesson('ga-02').lesson, seed).filter((s) => s.type === 'seq')) {
      assert.deepEqual(steps(st.notes), MAJOR, st.prompt);
      assert.ok(st.notes.every((p) => p >= 48 && p <= 84));
    }
    const arm = lessonSteps(findLesson('ga-03').lesson, seed).find((s) => s.type === 'seq');
    const n = Number(/les (\d)/.exec(arm.prompt)[1]);
    const order = /dièses/.test(arm.prompt) ? SHARPS : FLATS;
    assert.deepEqual(arm.notes.map((p) => p % 12), order.slice(0, n));
    assert.ok(arm.anyOctave);
    assert.deepEqual(steps(lessonSteps(findLesson('ga-04').lesson, seed).find((s) => s.type === 'seq').notes), NATURAL);
    assert.deepEqual(steps(lessonSteps(findLesson('ga-05').lesson, seed).find((s) => s.type === 'seq').notes), HARMONIC);
    const mel = lessonSteps(findLesson('ga-06').lesson, seed).find((s) => s.type === 'seq').notes;
    assert.equal(mel.length, 15);
    assert.deepEqual(steps(mel.slice(0, 8)), MELODIC_UP);
    assert.deepEqual(steps(mel.slice(7)).map((x) => -x).reverse(), NATURAL, 'descente en mineure naturelle');
    // ga-07 : tonique majeure puis relative mineure (3 demi-tons plus bas), d'après le texte de l'armure
    const [maj, min] = lessonSteps(findLesson('ga-07').lesson, seed).filter((s) => s.type === 'note');
    assert.equal((maj.pc - min.pc + 12) % 12, 3);
    const sheet = MAJOR_KEYS.map(([l, a]) => scaleSheet(l, a, 'major')).find((s) => maj.prompt.includes(s.signature.text));
    assert.equal(sheet.tonicPc, maj.pc, maj.prompt);
  }
});

test('erreurs fréquentes : chaque leçon du programme en a au moins une ; aucune entrée orpheline', async () => {
  const { MISTAKES, mistakesOf } = await import('../../src/Learning/Course/mistakes.js');
  for (const l of ALL) assert.ok(mistakesOf(l).length >= 1, `${l.id} : aucune erreur fréquente`);
  for (const id of Object.keys(MISTAKES)) assert.ok(findLesson(id), `${id} : leçon inconnue`);
  for (const list of Object.values(MISTAKES)) for (const m of list) assert.ok(m.length > 20 && /[.!]$/.test(m), m);
});

test('questions : la place de la bonne réponse ne la trahit pas ; ordre reproductible ; nombres en ordre croissant', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  let n = 0;
  let first = 0;
  for (const l of ALL) {
    for (let seed = 1; seed <= 5; seed++) {
      const a = lessonSteps(l, seed);
      assert.deepEqual(a, lessonSteps(l, seed), `${l.id} : même graine, même ordre`);
      for (const st of a.filter((s) => s.type === 'choice')) {
        n++;
        if (st.choices[0] === st.answer) first++;
        if (st.choices.every((c) => /^\d+$/.test(c))) assert.deepEqual(st.choices.map(Number), [...st.choices].map(Number).sort((x, y) => x - y), st.prompt);
      }
    }
  }
  assert.ok(first / n < 0.4, `bonne réponse en première position : ${(100 * first / n).toFixed(1)} %`);
});

test('leçons pratiques renforcées : au moins une étape jouée et au moins 5 étapes', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  const PLAYED = ['note', 'seq', 'chord', 'rhythm', 'velocity', 'free'];
  for (const id of ['ga-02', 'ga-03', 'ga-04', 'ga-05', 'ga-06', 'ga-07', 'le-02', 'le-04', 'le-05', 'co-01', 'co-03', 'co-04', 'co-05', 'en-01', 'en-02', 'en-03', 'en-04', 'sy-02', 'sy-06', 'sy-10']) {
    const s = lessonSteps(findLesson(id).lesson, 3);
    assert.ok(s.some((x) => PLAYED.includes(x.type)), `${id} : aucune étape jouée`);
    assert.ok(s.length >= 5, `${id} : ${s.length} étapes`);
  }
});

test('rattrapage après un échec : prérequis non validés seulement, au plus trois ; rien si tout est validé', async () => {
  const { remediationLessons, prerequisitesOf: pre } = await import('../../src/Learning/Course/registry.js');
  assert.deepEqual(remediationLessons('le-02', {}), pre('le-02').slice(0, 3));
  assert.deepEqual(remediationLessons('le-02', { 'le-01': { completed: true } }), pre('le-02').filter((p) => p !== 'le-01'));
  assert.deepEqual(remediationLessons('le-02', Object.fromEntries(pre('le-02').map((p) => [p, { completed: true }]))), []);
  assert.deepEqual(remediationLessons('ba-01', {}), []);
  for (const l of ALL) assert.ok(remediationLessons(l.id, {}).length <= 3);
});
