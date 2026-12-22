// Doigtés adaptés aux doigts utilisables : correspondance ordonnée, signalement des déplacements, versions simplifiées,
// réglage validé, aucune modification quand les cinq doigts sont disponibles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFingers, fingerMap, adaptFingering, adaptationMessage, simplifiedSpec } from '../../src/Learning/Exercises/finger-adapt.js';
import { generateExercise } from '../../src/Learning/Exercises/generator.js';
import { validateSettings } from '../../src/Core/Configuration/defaults.js';

test('lecture du réglage et correspondance vers le doigt disponible le plus proche (ordre conservé)', () => {
  assert.deepEqual(parseFingers('531'), [1, 3, 5]);
  assert.deepEqual(parseFingers(''), [1, 2, 3, 4, 5]);
  assert.deepEqual(fingerMap([1, 2, 3]), { 1: 1, 2: 2, 3: 3, 4: 3, 5: 3 });
  assert.deepEqual(fingerMap([1, 3, 5]), { 1: 1, 2: 3, 3: 3, 4: 3, 5: 5 }, 'à égalité : vers le centre de la main');
  assert.deepEqual(fingerMap([2, 3, 4, 5]), { 1: 2, 2: 2, 3: 3, 4: 4, 5: 5 });
  const m = fingerMap([1, 4]);
  for (let f = 1; f < 5; f++) assert.ok(m[f] <= m[f + 1], 'correspondance monotone');
});

test('cinq doigts disponibles : rien n\'est modifié', () => {
  const ex = generateExercise({ type: 'scale', key: 0, hands: 'both' });
  const r = adaptFingering(ex.notes, { R: '12345', L: '12345' });
  assert.equal(r.adapted, false);
  assert.equal(r.notes, ex.notes);
  assert.equal(adaptationMessage(r, {}), null);
});

test('gamme de Do main droite sans annulaire ni auriculaire : doigts remplacés, déplacements signalés, message honnête', () => {
  const ex = generateExercise({ type: 'scale', key: 0, hands: 'R' });
  const r = adaptFingering(ex.notes, { R: '123' });
  assert.ok(r.adapted && r.changed > 0);
  assert.ok(r.notes.every((n) => !n.finger || [1, 2, 3].includes(n.finger)));
  assert.ok(r.notes.filter((n) => n.adapted).every((n) => n.originalFinger > 3));
  assert.ok(r.shifts > 0, 'les notes 4 et 5 deviennent 3 : la main doit se déplacer');
  assert.deepEqual(r.notes.map((n) => n.pitch), ex.notes.map((n) => n.pitch), 'les notes ne changent pas');
  const msg = adaptationMessage(r, { R: '123' });
  assert.match(msg, /adaptation pédagogique, pas le doigté original/);
  assert.match(msg, /déplacer la main/);
  assert.match(msg, /main droite : 1, 2, 3/);
});

test('accords de plus de notes que de doigts : signalés', () => {
  const ex = generateExercise({ type: 'chords', key: 0, hands: 'R' });
  const r = adaptFingering(ex.notes, { R: '12' });
  assert.ok(r.chordsTooBig > 0);
  assert.match(adaptationMessage(r, { R: '12' }), /arpégés/);
});

test('version simplifiée de la position de cinq doigts : autant de notes que de doigts disponibles', () => {
  const s = simplifiedSpec({ type: 'fiveFinger', key: 0, hands: 'R' }, { R: '135' });
  assert.equal(s.span, 3);
  const notes = generateExercise(s).notes;
  assert.deepEqual([...new Set(notes.map((n) => n.pitch))].sort((a, b) => a - b), [60, 62, 64]);
  assert.deepEqual([...new Set(notes.map((n) => n.finger))].sort(), [1, 3, 5]);
  assert.equal(notes.find((n) => n.pitch === 60).finger, 1);
  const left = generateExercise(simplifiedSpec({ type: 'fiveFinger', key: 0, hands: 'L' }, { L: '35' })).notes;
  assert.equal(left.find((n) => n.pitch === Math.min(...left.map((x) => x.pitch))).finger, 5, 'main gauche : le doigt le plus haut sur la note grave');
  assert.equal(simplifiedSpec({ type: 'scale', key: 0, hands: 'R' }, { R: '123' }), null, 'les gammes ne sont pas réécrites');
  assert.equal(simplifiedSpec({ type: 'fiveFinger', key: 0, hands: 'R' }, { R: '12345' }), null);
});

test('réglage : valeurs valides conservées, valeurs invalides refusées', () => {
  assert.equal(validateSettings({ learning: { fingersR: '1245' } }).learning.fingersR, '1245');
  assert.equal(validateSettings({ learning: { fingersR: '16' } }).learning.fingersR, '12345');
  assert.equal(validateSettings({ learning: { fingersL: '' } }).learning.fingersL, '12345');
  assert.equal(validateSettings({ learning: { fingersL: '321' } }).learning.fingersL, '12345', 'ordre croissant exigé');
});
