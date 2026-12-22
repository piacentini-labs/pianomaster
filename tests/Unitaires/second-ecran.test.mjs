// Second écran interactif : filtrage des messages de la fenêtre élève et choix de l'écran.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeMirrorInput, pickStudentDisplay, MIRROR_ACTIONS } from '../../src/Core/Application/mirror-input.js';

test('messages valides : note, touche, commande, position, vitesse, volume', () => {
  assert.deepEqual(sanitizeMirrorInput({ type: 'note', on: 1, pitch: '64' }), { type: 'note', on: true, pitch: 64 });
  assert.equal(sanitizeMirrorInput({ type: 'key', phase: 'down', code: 'Space', key: ' ' }).code, 'Space');
  assert.equal(sanitizeMirrorInput({ type: 'key', phase: 'zzz', code: 'KeyS' }).phase, 'down');
  for (const a of MIRROR_ACTIONS) assert.deepEqual(sanitizeMirrorInput({ type: 'action', a }), { type: 'action', a });
  assert.deepEqual(sanitizeMirrorInput({ type: 'seek', ratio: 1.7 }), { type: 'seek', ratio: 1 });
  assert.deepEqual(sanitizeMirrorInput({ type: 'speed', pct: 250 }), { type: 'speed', pct: 200 });
  assert.deepEqual(sanitizeMirrorInput({ type: 'volume', value: -1 }), { type: 'volume', value: 0 });
});

test('messages ignorés : inconnus, mal formés ou hors limites', () => {
  for (const m of [null, 'play', {}, { type: 'eval', code: 'x' }, { type: 'note', pitch: 128 }, { type: 'note', pitch: 60.5 },
    { type: 'key', code: 'Key<script>' }, { type: 'key', code: 42 }, { type: 'action', a: 'back' }, { type: 'action', a: 'savelib' },
    { type: 'seek', ratio: 'milieu' }, { type: 'speed', pct: NaN }, { type: 'volume' }]) {
    assert.equal(sanitizeMirrorInput(m), null, JSON.stringify(m));
  }
});

test('écran de l\'affichage élève : l\'autre écran que celui de la fenêtre principale', () => {
  const d1 = { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 } };
  const d2 = { id: 2, workArea: { x: 1920, y: 0, width: 2560, height: 1400 } };
  assert.deepEqual(pickStudentDisplay([d1, d2], 1), { display: d2, secondary: true });
  // fenêtre principale déplacée sur le second écran : l'élève s'ouvre sur le premier (et ne la recouvre plus)
  assert.deepEqual(pickStudentDisplay([d1, d2], 2), { display: d1, secondary: true });
  assert.deepEqual(pickStudentDisplay([d1], 1), { display: d1, secondary: false });
});
