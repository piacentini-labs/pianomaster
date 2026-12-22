// PianoMaster 1.2 — Parcours des accords, enchaînements et mélodies accompagnées (PM-021)
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHORDS_COURSE } from '../../src/Learning/Course/chords-course.js';
import { lessonSteps, checkChord, setNotation } from '../../src/Learning/Course/course.js';
import { generateExercise, PROGRESSIONS, EXERCISE_TYPES } from '../../src/Learning/Exercises/generator.js';
import { detectChord } from '../../src/Piano/Chords/chords.js';

const SHAPES = { maj: [0, 4, 7], min: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10] };
const groups = (notes, hand) => {
  const m = new Map();
  for (const n of notes.filter((x) => x.hand === hand)) (m.get(n.beat) || m.set(n.beat, []).get(n.beat)).push(n);
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
};

test('accords : 10 leçons progressives, étapes valides, exercices pratiques jouables', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  assert.equal(CHORDS_COURSE.length, 10);
  const levels = CHORDS_COURSE.map((l) => l.level);
  assert.deepEqual([...levels].sort((a, b) => a - b), levels, 'difficulté croissante');
  for (const l of CHORDS_COURSE) {
    const steps = lessonSteps(l, 3);
    assert.ok(steps.length >= 4, l.id);
    for (const st of steps) {
      if (st.type === 'choice') assert.ok(st.choices.includes(st.answer), `${l.id} : ${st.prompt}`);
      if (st.type === 'chord') assert.equal(checkChord(st, new Set(st.notes)).ok, true);
    }
    for (const p of l.practice) assert.ok(generateExercise(p.spec).notes.length >= 8, `${l.id} pratique`);
  }
  assert.ok(EXERCISE_TYPES.some((t) => t.id === 'progression') && EXERCISE_TYPES.some((t) => t.id === 'accompanied'));
});

test('enchaînements : chaque accord est juste et les renversements restent proches', () => {
  for (const [prog, def] of Object.entries(PROGRESSIONS)) {
    const ex = generateExercise({ type: 'progression', key: 0, prog, hands: 'R' });
    const chords = groups(ex.notes, 'R');
    chords.slice(0, def.chords.length).forEach((g, i) => {
      const [deg, type] = def.chords[i];
      // mêmes classes de hauteur que l'accord attendu (un renversement de Rém7 a les mêmes notes que Fa6 : on compare les notes)
      const expected = SHAPES[type].map((x) => (deg + x) % 12).sort((a, b) => a - b);
      assert.deepEqual([...new Set(g.map((n) => n.pitch % 12))].sort((a, b) => a - b), expected, `${prog} accord ${i + 1}`);
      if (g.length === 3) assert.equal(detectChord(g.map((n) => n.pitch)).root, deg % 12, `${prog} accord ${i + 1} : fondamentale`);
      assert.ok(g.every((n) => n.finger >= 1 && n.finger <= 5), 'doigté usuel des accords serrés');
    });
    for (let i = 1; i < chords.length; i++) {
      const move = Math.max(...chords[i].map((n, j) => Math.abs(n.pitch - (chords[i - 1][j]?.pitch ?? n.pitch))));
      assert.ok(move <= 5, `${prog} : déplacement maximal ${move} demi-tons`);
    }
  }
});

test('mélodie accompagnée : mélodie sur les notes de l\'accord aux temps forts, sans doigté inventé', () => {
  for (const level of [0, 1, 2, 3]) {
    const ex = generateExercise({ type: 'accompanied', key: 0, prog: 'cadence', level, seed: 9 });
    const rh = ex.notes.filter((n) => n.hand === 'R');
    const lh = ex.notes.filter((n) => n.hand === 'L');
    assert.ok(rh.length >= 10 && lh.length >= 4, `niveau ${level}`);
    assert.ok(rh.every((n) => n.finger === undefined), 'aucun doigté inventé pour la mélodie');
    const chords = PROGRESSIONS.cadence.chords;
    for (const n of rh.filter((x) => x.beat % 2 === 0)) {
      const [deg, type] = chords[Math.min(chords.length - 1, Math.floor(n.beat / 4))];
      const pcs = { maj: [0, 4, 7], min: [0, 3, 7] }[type].map((i) => (deg + i) % 12);
      assert.ok(pcs.includes(n.pitch % 12), `temps fort ${n.beat} : note de l'accord`);
    }
  }
});
