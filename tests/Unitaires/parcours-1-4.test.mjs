// 1.4 — Nouvelles leçons (anacrouse, triolets, forme d'une pièce) et métronome des rythmes à taper.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clickPlan, lessonSteps, rhythmStaff, rhythmOnsets } from '../../src/Learning/Course/course.js';
import { PHRASES, FORMS, formNotes, nearPhrase, SYMBOLS_COURSE } from '../../src/Learning/Course/symbols-course.js';
import { PICKUPS } from '../../src/Learning/Course/rhythm-course.js';
import { findLesson, prerequisitesOf, MODULES } from '../../src/Learning/Course/registry.js';
import { mistakesOf } from '../../src/Learning/Course/mistakes.js';
import { staffSvg } from '../../src/UI/Components/staff.js';

test('métronome : le premier temps de CHAQUE mesure est accentué selon le chiffrage (défaut corrigé : toujours tous les 4 clics)', () => {
  const accents = (plan, n) => Array.from({ length: n }, (_, i) => plan.accent(i));
  assert.deepEqual(accents(clickPlan({ barBeats: 3 }), 6), [true, false, false, true, false, false], '3/4');
  assert.deepEqual(accents(clickPlan({ barBeats: 2 }), 4), [true, false, true, false], '2/4');
  assert.deepEqual(accents(clickPlan({ barBeats: 4 }), 8), [true, false, false, false, true, false, false, false], '4/4');
  assert.deepEqual(accents(clickPlan({ barBeats: 3, clickEvery: 1.5 }), 4), [true, false, true, false], '6/8 battue à deux temps');
  // décompte d'une mesure (deux si elle n'a que deux clics) ; 4/4 et 6/8 inchangés par rapport à la 1.3
  assert.equal(clickPlan({}).countIn, 4);
  assert.equal(clickPlan({ barBeats: 3 }).countIn, 3);
  assert.equal(clickPlan({ barBeats: 2 }).countIn, 4);
  assert.equal(clickPlan({ barBeats: 3, clickEvery: 1.5 }).lead, 6);
});

test('anacrouse : levées écrites seules avant la première barre, mesures complètes, levée sur le dernier temps', () => {
  for (const [bar, p] of PICKUPS) {
    const total = p.reduce((s, d) => s + Math.abs(d), 0);
    assert.equal(total % bar, 0, `${p}`);
    const { onsets } = rhythmOnsets(p);
    assert.ok(onsets[0] > 0 && onsets[0] < bar, `${p} : la première note tombe avant le premier temps fort`);
    const staff = rhythmStaff(p, { barBeats: bar, time: [bar, 4], hideLeadingRests: true });
    assert.ok(!staff.notes[0].rest, 'les silences du début ne sont pas écrits');
    assert.equal(staff.notes.filter((n) => n.bar).length, total / bar - 1);
  }
});

test('triolets : écrits comme trois croches sous un « 3 », barres justes malgré le ⅓', () => {
  const T = 1 / 3;
  const st = rhythmStaff([T, T, T, T, T, T, 2, 1, T, T, T, 2], { barBeats: 4 });
  assert.equal(st.notes.filter((n) => n.tuplet).length, 9);
  assert.equal(st.notes.filter((n) => n.bar).length, 1, 'une barre entre les deux mesures, aucune à la fin');
  assert.equal(st.notes.findIndex((n) => n.bar), 7, 'après six croches de triolet et une blanche');
  const svg = staffSvg(st);
  assert.equal((svg.match(/>3<\/text>/g) || []).length, 3, 'un « 3 » par groupe de trois');
});

test('forme d\'une pièce : le passage entendu correspond exactement à la forme acceptée ; phrases comparées', () => {
  const lesson = SYMBOLS_COURSE.find((l) => l.id === 'sy-11');
  assert.equal(new Set(PHRASES.map((p) => p.join())).size, PHRASES.length, 'phrases toutes différentes');
  for (const p of PHRASES) {
    const near = nearPhrase(p);
    assert.equal(near.filter((x, i) => x !== p[i]).length, 1, 'une seule note change');
    assert.ok(near.every((x) => [0, 2, 4, 5, 7, 9, 11].includes(x % 12)), 'reste en Do majeur');
  }
  let forms = 0;
  let compare = 0;
  for (let seed = 1; seed <= 80; seed++) {
    for (const st of lessonSteps(lesson, seed)) {
      if (!st.listen || st.type !== 'choice') continue;
      if (st.choices.includes('Identiques')) {
        compare++;
        const cut = st.listen.indexOf(null);
        const [a, b] = [st.listen.slice(0, cut), st.listen.slice(cut + 1)];
        assert.equal(st.answer, a.join() === b.join() ? 'Identiques' : 'Différentes');
        continue;
      }
      forms++;
      assert.ok(FORMS[st.answer]);
      // reconstruit la forme à partir des phrases entendues : chaque phrase nouvelle reçoit une nouvelle lettre
      const phrases = [];
      let cur = [];
      for (const x of [...st.listen, null]) { if (x == null) { phrases.push(cur.join()); cur = []; } else cur.push(x); }
      const letters = [];
      const seen = [];
      for (const ph of phrases) { if (!seen.includes(ph)) seen.push(ph); letters.push('AB'[seen.indexOf(ph)]); }
      assert.equal(letters.join(''), st.answer, `graine ${seed}`);
      assert.deepEqual(st.listen, formNotes(st.answer, ...seen.map((s) => s.split(',').map(Number))));
    }
  }
  assert.ok(forms >= 150 && compare >= 70, `${forms} formes, ${compare} comparaisons`);
});

test('nouvelles leçons : rangées dans le programme, prérequis existants et plus faciles, erreurs fréquentes', () => {
  for (const id of ['ry-12', 'ry-13', 'sy-11']) {
    const { lesson } = findLesson(id);
    assert.ok(MODULES.some((m) => m.items.some(([, x]) => x === id)), `${id} absent du programme`);
    const pre = prerequisitesOf(id);
    assert.ok(pre.length >= 1, id);
    for (const p of pre) assert.ok(findLesson(p).lesson.level <= lesson.level, `${id} ← ${p}`);
    assert.ok(mistakesOf(lesson).length >= 2, id);
  }
});
