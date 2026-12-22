// Programme complet : registre des parcours, modules A–N, validité de toutes les leçons (toutes graines, toutes
// notations), exactitude musicale des nouveaux modules (rythmes, reprises, gammes, oreille, improvisation).
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, MODULES, allCourseLessons, findLesson, pageOf } from '../../src/Learning/Course/registry.js';
import { lessonSteps, setNotation, rhythmOnsets, checkFree, ACCEPT } from '../../src/Learning/Course/course.js';
import { RHYTHM_BANKS, BANK_BEATS } from '../../src/Learning/Course/rhythm-course.js';
import { playOrder, DYNAMICS, TEMPI } from '../../src/Learning/Course/symbols-course.js';
import { scaleSheet, MAJOR_KEYS } from '../../src/Piano/Scales/theory.js';
import { generateExercise } from '../../src/Learning/Exercises/generator.js';
import { variantStep, isKnowledgeStep } from '../../src/Learning/Course/correction.js';

const ALL = allCourseLessons();

test('registre : identifiants uniques, chaque leçon dans exactement un module, modules A à N', () => {
  const ids = ALL.map((x) => x.lesson.id);
  assert.equal(new Set(ids).size, ids.length, 'identifiants uniques');
  assert.deepEqual(MODULES.map((m) => m.id), 'ABCDEFGHIJKLMN'.split(''));
  const placed = MODULES.flatMap((m) => m.items.map(([, id]) => id));
  assert.equal(new Set(placed).size, placed.length, 'aucune leçon dans deux modules');
  for (const id of ids) assert.ok(placed.includes(id), `${id} n'est rangée dans aucun module`);
  for (const [course, id] of MODULES.flatMap((m) => m.items)) assert.equal(findLesson(id)?.course, course, `${id} : parcours ${course}`);
  for (const m of MODULES) assert.ok(m.items.length || m.links?.length, `module ${m.id} vide`);
  assert.equal(pageOf('oreille'), 'lessons');
  assert.ok(ALL.length >= 90, `${ALL.length} leçons`);
});

test('toutes les leçons : étapes valides pour plusieurs graines et les trois notations', () => {
  for (const lang of ['fr', 'en', 'both']) {
    setNotation({ lang, octaveStyle: 'intl' });
    for (const { course, lesson: l } of ALL) {
      assert.ok(l.title && l.objective && l.explain && l.pass > 0 && l.pass <= 1, `${l.id}`);
      for (const seed of [1, 7, 42]) {
        const steps = lessonSteps(l, seed);
        assert.ok(steps.length >= 2, `${course}/${l.id} : ${steps.length} étapes`);
        for (const st of steps) {
          assert.ok(st.prompt, `${l.id} : consigne vide`);
          if (st.type === 'choice') {
            assert.ok(st.choices.includes(st.answer), `${l.id} : « ${st.prompt} » réponse ${st.answer} absente de ${st.choices}`);
            assert.equal(new Set(st.choices).size, st.choices.length, `${l.id} : choix en double dans « ${st.prompt} » (${st.choices})`);
            assert.ok(st.choices.length >= 2);
          }
          if (st.type === 'note' && st.pitch != null && l.range) assert.ok(st.pitch >= l.range[0] && st.pitch <= l.range[1], `${l.id} : ${st.pitch} hors clavier`);
          if (st.type === 'seq' && l.range) for (const p of st.notes) assert.ok(p >= l.range[0] && p <= l.range[1], `${l.id} : ${p} hors clavier`);
          if (st.type === 'rhythm') assert.ok(st.pattern.length && st.bpm >= 40 && rhythmOnsets(st.pattern).onsets.length > 0, `${l.id} : rythme`);
          if (st.type === 'free') assert.ok(st.count > 0 && ACCEPT[st.accept.kind], `${l.id} : improvisation`);
          if (st.type === 'note' && st.accept) assert.ok(ACCEPT[st.accept.kind], `${l.id} : critère ${st.accept.kind}`);
          // 1.4 : `null` = silence d'une note entre deux phrases entendues (sy-11) ; au moins une vraie note, et jamais
          // de silence au début ni à la fin
          if (st.listen) assert.ok(st.listen.every((p) => p === null || (p >= 21 && p <= 108)) && st.listen[0] != null && st.listen[st.listen.length - 1] != null, `${l.id} : écoute`);
        }
      }
      for (const p of l.practice) {
        if (p.spec) assert.ok(generateExercise(p.spec).notes.length > 2, `${l.id} : pratique ${p.title}`);
        if (p.route) assert.ok(['compose', 'devices', 'library', 'exercises', 'levels'].includes(p.route), `${l.id} : page ${p.route}`);
      }
    }
  }
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
});

test('rythme : chaque mesure des banques fait exactement le bon nombre de temps', () => {
  for (const [bank, list] of Object.entries(RHYTHM_BANKS)) {
    for (const p of list) assert.equal(p.reduce((s, d) => s + Math.abs(d), 0), BANK_BEATS[bank] || 4, `${bank} : ${p}`);
  }
  // les étapes générées du module rythme sont des multiples entiers de mesures
  for (const { lesson } of ALL.filter((x) => x.course === 'rythme')) {
    for (const st of lessonSteps(lesson, 3).filter((s) => s.type === 'rhythm')) {
      const total = st.pattern.reduce((s, d) => s + Math.abs(d), 0);
      const per = st.timeSignature ? (st.timeSignature[0] * 4) / st.timeSignature[1] : 4;
      assert.ok(Math.abs(total / per - Math.round(total / per)) < 1e-9, `${lesson.id} : ${st.pattern} (${total} temps)`);
    }
  }
});

test('reprises, 1re / 2e fois, D.C. al Fine, D.S. al Coda : ordre de jeu exact', () => {
  assert.deepEqual(playOrder([{ start: true }, { m: 'A' }, { m: 'B' }, { end: true }, { m: 'C' }]), ['A', 'B', 'A', 'B', 'C']);
  assert.deepEqual(playOrder([{ m: 'A' }, { end: true }, { m: 'B' }]), ['A', 'A', 'B'], 'sans barre ouvrante : depuis le début');
  assert.deepEqual(playOrder([{ start: true }, { m: 'A' }, { volta: 1 }, { m: 'B' }, { end: true }, { volta: 2 }, { m: 'C' }]), ['A', 'B', 'A', 'C']);
  assert.deepEqual(playOrder([{ m: 'A' }, { m: 'B' }, { fine: true }, { m: 'C' }, { m: 'D' }, { dc: 'fine' }]), ['A', 'B', 'C', 'D', 'A', 'B']);
  assert.deepEqual(playOrder([{ m: 'A' }, { segno: true }, { m: 'B' }, { toCoda: true }, { m: 'C' }, { ds: 'coda' }, { coda: true }, { m: 'D' }]), ['A', 'B', 'C', 'B', 'D']);
  assert.deepEqual(DYNAMICS.map((d) => d[0]), ['pp', 'p', 'mp', 'mf', 'f', 'ff']);
  assert.equal(TEMPI[0][0], 'Largo');
  assert.equal(TEMPI[TEMPI.length - 1][0], 'Presto');
});

test('gammes : les réponses générées concordent avec la théorie (orthographe comprise)', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  const ga2 = findLesson('ga-02').lesson;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    for (const st of lessonSteps(ga2, seed).filter((s) => /note de la gamme de/.test(s.prompt))) {
      const [, ord, key] = st.prompt.match(/la (\d)\w* note de la gamme de (.+) \?/);
      const sheet = MAJOR_KEYS.map(([l, a]) => scaleSheet(l, a, 'major')).find((x) => x.name === key);
      assert.equal(st.answer, sheet.notes[Number(ord) - 1].fr, st.prompt);
    }
  }
  const ga4 = findLesson('ga-04').lesson;
  for (const st of lessonSteps(ga4, 9).filter((s) => /relative mineure de (.+) \?/.test(s.prompt))) {
    const key = st.prompt.match(/relative mineure de (.+) \?/)[1];
    const sheet = MAJOR_KEYS.map(([l, a]) => scaleSheet(l, a, 'major')).find((x) => x.name === key);
    assert.equal(st.answer, `${sheet.notes[5].fr} mineur`, st.prompt);
  }
  assert.equal(scaleSheet(1, 0, 'major').signature.count, 2, 'Ré majeur : 2 dièses');
});

test('oreille : la réponse se déduit des notes jouées', () => {
  const names = { 'Seconde': 2, 'Tierce': 4, 'Quinte': 7, 'Octave': 12, 'Tierce mineure': 3, 'Tierce majeure': 4, 'Quarte juste': 5, 'Sixte majeure': 9 };
  const questions = (id, seed) => lessonSteps(findLesson(id).lesson, seed).filter((s) => s.type === 'choice');
  for (const id of ['or-05', 'or-06']) {
    for (const st of questions(id, 11).filter((s) => s.listen?.length === 2)) assert.equal(st.listen[1] - st.listen[0], names[st.answer], `${id} : ${st.answer}`);
  }
  for (const st of questions('or-02', 5)) {
    const [a, b] = st.listen;
    assert.equal(st.answer, a === b ? 'Identique' : b > a ? 'Plus aiguë' : 'Plus grave');
  }
  for (const st of questions('or-07', 5)) {
    const third = st.listen[1] - st.listen[0];
    assert.equal(st.answer, third === 4 ? 'Majeur' : 'Mineur');
  }
  // étapes « écouter puis rejouer » : ce qu'il faut jouer est exactement ce qui a été entendu ; la note montrée en est
  // la première (ou la fondamentale) ; aucune question de méthode ne fait entendre un son sans rapport
  for (const l of ['or-02', 'or-03', 'or-04', 'or-05', 'or-06', 'or-07', 'or-10', 'or-11']) {
    for (let seed = 1; seed <= 12; seed++) {
      for (const st of lessonSteps(findLesson(l).lesson, seed)) {
        if ((st.type === 'seq' || st.type === 'chord') && st.listen) {
          assert.deepEqual([...st.listen].sort((x, y) => x - y), [...st.notes].sort((x, y) => x - y), `${l} : entendu = attendu`);
          assert.equal(st.show?.[0], st.type === 'chord' ? Math.min(...st.notes) : st.notes[0], `${l} : repère montré`);
        }
      }
    }
  }
  assert.ok(!lessonSteps(findLesson('or-11').lesson, 1).some((s) => s.type === 'choice' && s.listen), 'or-11 : question de méthode sans son');
  const dict = lessonSteps(findLesson('or-10').lesson, 3).filter((s) => s.type === 'seq');
  assert.ok(dict.every((s) => s.notes[0] === 60 && s.melodic && s.listen === s.notes));
});

test('improvisation : notes du cadre acceptées, hors cadre signalées sans perdre le compte', () => {
  const step = { type: 'free', count: 3, accept: { kind: 'inSet', set: [0, 2, 4, 7, 9] } };
  let st = {};
  let r = checkFree(step, st, 60); st.count = r.count;
  r = checkFree(step, st, 65);
  assert.equal(r.ok, false);
  assert.equal(r.count, 1, 'la note hors cadre n\'efface rien');
  r = checkFree(step, st, 62); st.count = r.count;
  r = checkFree(step, st, 81);
  assert.ok(r.ok && r.done);
  assert.equal(checkFree({ count: 1, accept: { kind: 'black' } }, {}, 61).done, true);
});

test('après une erreur, une nouvelle question existe pour la grande majorité des questions des nouveaux modules', () => {
  let total = 0;
  let ok = 0;
  for (const { course, lesson } of ALL.filter((x) => ['oreille', 'rythme', 'symboles', 'gammes', 'bases', 'impro'].includes(x.course))) {
    const steps = lessonSteps(lesson, 13);
    steps.forEach((st, i) => {
      if (!isKnowledgeStep(st) || st.accept) return;
      total++;
      if (variantStep(lesson, 13, i, 1, st, steps)) ok++;
    });
    assert.ok(course);
  }
  assert.ok(ok / total >= 0.85, `${ok} / ${total}`);
});

test('le cours principal reste accessible tel quel (compatibilité)', () => {
  assert.equal(COURSES.lessons.list.length, 20);
  // 2.0 : mise à jour documentée. L'espace solfège comptait 11 leçons ; le parcours progressif des clés y ajoute
  // 7 leçons (cle-01 à cle-07). L'exigence d'origine (rien de l'existant ne disparaît) est conservée et renforcée :
  // les 11 leçons d'origine sont toujours là, avec les mêmes identifiants (progression enregistrée) et dans le même ordre.
  const ids = COURSES.solfege.list.map((l) => l.id);
  const original = ['solf-01', 'solf-02', 'solf-03', 'solf-04', 'solf-05', 'solf-06', 'solf-07', 'solf-08', 'solf-09', 'solf-10', 'solf-11'];
  assert.deepEqual(ids.filter((id) => id.startsWith('solf-')), original);
  assert.equal(COURSES.solfege.list.length, 18);
});
