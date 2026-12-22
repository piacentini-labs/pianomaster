// Notation sur les touches : choix propre au clavier, touches noires nommées (dièse et bémol).
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSettings, DEFAULT_SETTINGS } from '../../src/Core/Configuration/defaults.js';
import { KeyboardView } from '../../src/UI/Components/keyboard.js';

const label = (o, p) => KeyboardView.prototype.label.call({ texts: new Map(), o: { octaveStyle: 'intl', ...o } }, p);

test('réglages : « toutes les touches » et notation propre au clavier acceptés, valeur inconnue refusée', () => {
  assert.equal(DEFAULT_SETTINGS.display.keyNoteNames, 'same');
  const s = validateSettings({ display: { keyLabels: 'every', keyNoteNames: 'en' } });
  assert.equal(s.display.keyLabels, 'every');
  assert.equal(s.display.keyNoteNames, 'en');
  assert.equal(validateSettings({ display: { keyNoteNames: 'grec' } }).display.keyNoteNames, 'same');
});

test('clavier des leçons : touches blanches et noires nommées dans la notation choisie', () => {
  assert.equal(label({ labels: 'every', lang: 'en' }, 61), 'C♯');
  assert.equal(label({ labels: 'every', lang: 'fr' }, 70), 'La♯');
  assert.equal(label({ labels: 'every', lang: 'both' }, 66), 'F♯/Fa♯');
  assert.equal(label({ labels: 'every', lang: 'en' }, 60), 'C4');
  assert.equal(label({ labels: 'every', lang: 'en' }, 62), 'D');
  assert.equal(label({ labels: 'all', lang: 'en' }, 61), '', 'touches blanches seulement');
  assert.equal(label({ labels: 'every', lang: 'none' }, 61), '');
  assert.equal(label({ labels: 'every', lang: 'none' }, 60), '•');
});
