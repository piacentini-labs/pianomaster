// PianoMaster 2.2 — Découpage des durées en valeurs écrivables (decompose) : entrées invalides et invariant de somme.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decompose } from '../../src/MIDI/Score/score-model.js';

test('position ou durée non finie : aucune valeur produite (ni triolets fantômes, ni boucle)', () => {
  assert.deepEqual(decompose(NaN, 480, 480), []);
  assert.deepEqual(decompose(0, NaN, 480), []);
  assert.deepEqual(decompose(0, Infinity, 480), []);
  assert.deepEqual(decompose(0, 0, 480), []);
  assert.deepEqual(decompose(0, -480, 480), []);
});

test('durée connue : une noire, une noire pointée', () => {
  assert.deepEqual(decompose(0, 480, 480).map((v) => v.type), ['q']);
  const dotted = decompose(0, 720, 480);
  assert.deepEqual(dotted.map((v) => [v.type, v.dots]), [['q', 1]]);
});

test('invariant : la somme des valeurs écrites égale la durée demandée', () => {
  for (const len of [480, 720, 960, 1440, 1920, 2400, 2880]) {
    const total = decompose(0, len, 480).reduce((sum, v) => sum + v.ticks, 0);
    assert.equal(total, len, `durée ${len}`);
  }
});
