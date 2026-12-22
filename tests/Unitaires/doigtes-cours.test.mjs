// Parcours « Doigtés » : étapes valides et jouables, positions et doigtés exacts, doigté de Lettre à Élise appliqué.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FINGERING_COURSE, positionPitch } from '../../src/Learning/Course/fingering-course.js';
import { lessonSteps, setNotation } from '../../src/Learning/Course/course.js';
import { DEMO_PIECES, demoFingerings, ELISE_FINGERING } from '../../src/MIDI/Library/demo-pieces.js';
import { generateExercise } from '../../src/Learning/Exercises/generator.js';
import { variantStep, isKnowledgeStep } from '../../src/Learning/Course/correction.js';

test('8 leçons complètes : objectif, explication, étapes valides pour plusieurs graines', () => {
  assert.equal(FINGERING_COURSE.length, 8);
  assert.equal(new Set(FINGERING_COURSE.map((l) => l.id)).size, 8);
  for (const notation of ['fr', 'en']) {
    setNotation({ lang: notation, octaveStyle: 'intl' });
    for (const l of FINGERING_COURSE) {
      assert.ok(l.objective && l.explain.length > 200 && l.pass > 0, l.id);
      for (const seed of [1, 2, 3, 99]) {
        const steps = lessonSteps(l, seed);
        assert.ok(steps.length >= 4, `${l.id} : ${steps.length} étapes`);
        for (const st of steps) {
          if (st.type === 'choice') {
            assert.ok(st.choices.includes(st.answer), `${l.id} : ${st.prompt} → ${st.answer} ∉ ${st.choices}`);
            assert.equal(new Set(st.choices).size, st.choices.length, `${l.id} : choix en double (${st.prompt})`);
          }
          if (st.type === 'note') assert.ok(st.pitch >= l.range[0] && st.pitch <= l.range[1], `${l.id} : ${st.pitch} hors du clavier affiché`);
          if (st.type === 'seq') for (const p of st.notes) assert.ok(p >= l.range[0] && p <= l.range[1], `${l.id} : ${p} hors du clavier`);
        }
      }
      for (const p of l.practice) if (p.spec) assert.ok(generateExercise(p.spec).notes.length > 4, `${l.id} : pratique`);
    }
  }
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
});

test('positions de cinq doigts exactes (main droite et main gauche, majeur et mineur)', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((f) => positionPitch(60, f, 'R')), [60, 62, 64, 65, 67]);
  assert.deepEqual([5, 4, 3, 2, 1].map((f) => positionPitch(48, f, 'L')), [48, 50, 52, 53, 55]);
  assert.equal(positionPitch(62, 3, 'R'), 66, 'Ré majeur : Fa♯ sous le 3');
  assert.equal(positionPitch(65, 4, 'R'), 70, 'Fa majeur : Si♭ sous le 4');
  assert.equal(positionPitch(69, 3, 'R', true), 72, 'La mineur : Do sous le 3');
});

test('réponses des questions de gammes conformes à la table de doigtés sourcée', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  const l = FINGERING_COURSE.find((x) => x.id === 'doig-04');
  for (const seed of [1, 5, 9, 13]) {
    for (const st of lessonSteps(l, seed).filter((s) => /Gamme de Do majeur, main droite, en montant : quel doigt joue (\S+)/.test(s.prompt || ''))) {
      const name = st.prompt.match(/joue (\S+) \?/)[1];
      const expected = { Do: '1', Ré: '2', Mi: '3', Fa: '1', Sol: '2', La: '3', Si: '4' }[name];
      assert.equal(st.answer, expected, st.prompt);
    }
  }
});

test('Lettre à Élise : chaque note des deux mains porte un doigt, doigté recommandé du motif 5-4-5-4-5-2-4-3', () => {
  const piece = DEMO_PIECES.find((p) => p.id === 'demo-lettre-a-elise');
  const notes = piece.build();
  assert.ok(notes.every((n) => n.finger >= 1 && n.finger <= 5), 'aucune note sans doigté');
  const rh = notes.filter((n) => n.hand === 'R').sort((a, b) => a.beat - b.beat);
  assert.deepEqual(rh.slice(0, 9).map((n) => n.finger), [...ELISE_FINGERING.motif, 1]);
  assert.deepEqual(rh.slice(0, 9).map((n) => n.pitch), [76, 75, 76, 75, 76, 71, 74, 72, 69], 'notes du motif inchangées');
  assert.ok(Object.keys(demoFingerings(piece)).length >= notes.length - 2, 'doigtés transmis au lecteur');
  // pas de même doigt sur deux notes différentes enchaînées sans temps pour replacer la main (le replacement La (1) →
  // Do (1) se fait pendant le silence de la main droite, quand la main gauche joue son arpège : il est expliqué)
  for (let i = 1; i < rh.length; i++) {
    const legato = rh[i].beat - rh[i - 1].beat < 0.75;
    if (rh[i].pitch !== rh[i - 1].pitch && legato) assert.notEqual(rh[i].finger, rh[i - 1].finger, `notes ${i - 1}-${i}`);
  }
});

test('après une erreur, une nouvelle question est disponible pour la plupart des questions du parcours', () => {
  let total = 0;
  let withVariant = 0;
  for (const l of FINGERING_COURSE) {
    const steps = lessonSteps(l, 7);
    steps.forEach((st, i) => {
      if (!isKnowledgeStep(st)) return;
      total++;
      if (variantStep(l, 7, i, 1, st, steps)) withVariant++;
    });
  }
  assert.ok(withVariant / total >= 0.9, `${withVariant} / ${total}`);
});
