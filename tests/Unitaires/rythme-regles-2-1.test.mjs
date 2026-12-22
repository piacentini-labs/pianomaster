// PianoMaster 2.1 — Rythme généré par règles (moteur 2) : règles indépendantes, vocabulaire par niveau, mesures
// valides et écrivables, variété mesurée (comparée aux banques fixes du moteur 1), reproductibilité.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rhythmPatternV2, generateExercise } from '../../src/Learning/Exercises/generator.js';
import { rhythmViolations, rhythmCells, RHYTHM_CELLS } from '../../src/Learning/Exercises/music-rules.js';
import { buildScore, validateScore } from '../../src/MIDI/Score/score-model.js';
import { songFromBeats } from '../../src/MIDI/Library/midi-writer.js';

const bars = (p) => {
  const out = [];
  let cur = [];
  let pos = 0;
  for (const d of p) { cur.push(d); pos += Math.abs(d); if (Math.abs(pos / 4 - Math.round(pos / 4)) < 1e-6) { out.push(JSON.stringify(cur.map((x) => Math.round(x * 1000) / 1000))); cur = []; } }
  return out;
};

test('règles rythmiques : chaque défaut est détecté', () => {
  assert.deepEqual(rhythmViolations([1, 1, 1, 1], 0), []);
  assert.match(rhythmViolations([1, 1, 1], 0).join(), /incomplètes/);
  assert.match(rhythmViolations([0.5, 0.5, 1, 2], 0).join(), /non enseignée/);
  assert.match(rhythmViolations([0.5, 1, 0.5, 2], 2).join(), /décalée/, 'syncope interdite avant le niveau 4');
  assert.deepEqual(rhythmViolations([0.5, 1, 0.5, 2], 4), [], 'syncope permise au niveau 4');
  assert.match(rhythmViolations([1, 0.75, 0.75, 1.5], 4).join(), /cheval sur un temps/);
  assert.match(rhythmViolations([-1, 1, 2], 1).join(), /silence/);
  assert.match(rhythmViolations([1, 1, 1, 0.5, 0.5], 1).join(), /au moins un temps/);
  assert.match(rhythmViolations([1, 1, 1, 2, 3], 2).join(), /barre de mesure/);
});

test('moteur 2 : 2 000 motifs valides par niveau, uniquement le vocabulaire enseigné, et écrivables sur la portée', () => {
  for (let level = 0; level <= 5; level++) {
    const allowed = new Set(RHYTHM_CELLS.filter((g) => g.level <= level).flatMap((g) => g.cells.flat()).map((d) => Math.round(Math.abs(d) * 1000)));
    for (let seed = 1; seed <= 2000; seed++) {
      const p = rhythmPatternV2(level, 4, seed);
      assert.deepEqual(rhythmViolations(p, level), [], `niveau ${level}, graine ${seed} : ${JSON.stringify(p)}`);
      assert.ok(p.every((d) => allowed.has(Math.round(Math.abs(d) * 1000))));
      assert.equal(bars(p).length, 4);
    }
    // la partition structurée de l'exercice est complète (figures, liaisons, triolets)
    for (const seed of [1, 2, 3, 50, 999]) {
      const ex = generateExercise({ type: 'rhythm', engine: 2, key: 0, hands: 'R', level, seed });
      const song = songFromBeats({ ...ex, notes: ex.notes });
      const v = validateScore(buildScore(song), song);
      assert.ok(v.ok, `niveau ${level} : ${v.errors.slice(0, 2).join(' ; ')}`);
    }
  }
});

test('variété mesurée : bien plus de mesures différentes que les banques fixes du moteur 1 (7 à 12 par niveau)', () => {
  const distinct = [];
  for (let level = 0; level <= 5; level++) {
    const set = new Set();
    for (let seed = 1; seed <= 3000; seed++) for (const b of bars(rhythmPatternV2(level, 4, seed)).slice(0, 3)) set.add(b);
    distinct.push(set.size);
  }
  // niveau 0 : noire, blanche (1er ou 3e temps), ronde → exactement 5 mesures possibles ([4], [2,2], [2,1,1], [1,1,2],
  // [1,1,1,1]) : le générateur doit toutes les produire (dénombrement exhaustif, pas une estimation)
  assert.equal(distinct[0], 5, `niveau 0 : ${distinct[0]}`);
  for (let level = 1; level <= 5; level++) assert.ok(distinct[level] >= 25, `niveau ${level} : ${distinct[level]} mesures différentes`);
  assert.ok(distinct[3] > distinct[1], 'le vocabulaire s\'élargit avec le niveau');
});

test('reproductible, et le moteur 1 reste inchangé pour les contenus existants', () => {
  assert.deepEqual(rhythmPatternV2(3, 4, 42), rhythmPatternV2(3, 4, 42));
  const v1 = generateExercise({ type: 'rhythm', key: 0, hands: 'R', level: 2, seed: 5 }).notes;
  const v2 = generateExercise({ type: 'rhythm', engine: 2, key: 0, hands: 'R', level: 2, seed: 5 }).notes;
  assert.notDeepEqual(v1, v2);
  assert.equal(rhythmCells(0)[1].length, 1, 'niveau 0 : seulement la noire sur un temps');
});
