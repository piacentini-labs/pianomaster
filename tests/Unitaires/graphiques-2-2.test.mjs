// PianoMaster 2.2 — Graphiques : graduations rondes et entières (0, 6, 12 et non 0, 6, 11 ; jamais de décimales en minutes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { niceAxisMax, barChart } from '../../src/UI/Components/ui.js';

test('niceAxisMax : maximum rond, pair et entier, au-dessus de la valeur', () => {
  for (const [raw, expected] of [[11, 12], [1.1, 2], [0, 2], [49.5, 50], [66, 80], [110, 120], [3.3, 4], [NaN, 2]]) {
    assert.equal(niceAxisMax(raw), expected, String(raw));
  }
  for (let raw = 0.5; raw < 5000; raw *= 1.37) {
    const max = niceAxisMax(raw);
    assert.ok(max >= raw && Number.isInteger(max / 2), `${raw} → ${max}`);
  }
});

test('graphique de temps de pratique vide avec objectif de 10 min : graduations 0, 6, 12', () => {
  const svg = barChart([{ label: '01', value: 0 }, { label: '02', value: 0 }], { goal: 10 });
  const labels = [...svg.matchAll(/text-anchor="end">([^<]*)</g)].map((m) => m[1]);
  assert.deepEqual(labels.slice(0, 3), ['0', '6', '12']);
});
