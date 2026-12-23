// Tests unitaires — Tableaux de relecture d'une traduction (2.2.0)
import test from 'node:test';
import assert from 'node:assert/strict';
import { HEADER, toCsv, fromCsv, reviewTables, corrections } from '../../scripts/Langues/relecture.mjs';

const found = new Map([
  ['Étape {0} sur {1}', new Set(['UI/a.js', 'Learning/Course/b.js'])],
  ['Une <strong>noire</strong>', new Set(['Learning/Course/b.js'])],
  ['silence::Pause', new Set(['Learning/Glossary/c.js'])],
]);
const catalog = { 'Étape {0} sur {1}': 'Step {0} of {1}', 'Une <strong>noire</strong>': 'A <strong>quarter</strong>', 'silence::Pause': 'Whole rest' };

test('CSV : guillemets, séparateurs et retours à la ligne conservés', () => {
  const rows = [HEADER, ['a;b', 'c"d', 'e\nf', '', 'é', '1']];
  assert.deepEqual(fromCsv(toCsv(rows)), rows);
  assert.deepEqual(fromCsv('Identifiant,Correction\r\nx,"y, z"'), [['Identifiant', 'Correction'], ['x', 'y, z']]);
});

test('CSV : un texte commençant par « + » n\'est pas une formule', () => {
  const rows = [HEADER, ['+ noire', "'+ x", '-3', '=A1', "l'été", '']];
  assert.doesNotMatch(toCsv(rows), /(^|;)"[=+@-]/);
  assert.deepEqual(fromCsv(toCsv(rows)), rows);
});

test('chaque texte figure une seule fois, dans la première partie concernée', () => {
  const t = Object.fromEntries(reviewTables(found, catalog));
  assert.deepEqual(Object.values(t).map((r) => r.length - 1), [1, 1, 1, 0]);
  assert.equal(t['3-lexique'][1][2], 'Pause', 'le sens interne n\'est pas montré comme du français');
});

test('corrections : appliquées si valables, refusées si une variable ou une balise disparaît', () => {
  const line = (key, fix) => [key, '', '', '', fix, ''];
  const { changes, refused } = corrections([HEADER, line('Étape {0} sur {1}', 'Step {0} / {1}'), line('Une <strong>noire</strong>', 'A quarter note'), line('silence::Pause', 'Whole rest'), line('absent', 'x')], found, catalog);
  assert.deepEqual(changes, { 'Étape {0} sur {1}': 'Step {0} / {1}' });
  assert.deepEqual(refused.map((r) => r[1]), ['balises', 'texte inconnu']);
  assert.throws(() => corrections([['x']], found, catalog), /introuvables/);
});
