// 2.2 — anglais (à l'essai) : catalogue complet, et mêmes leçons, jeux, exercices, lexique et répertoire qu'en français.
// La langue est fixée au chargement : le relevé de chaque langue est fait dans son propre processus.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fillText, ordinal } from '../../src/Core/I18n/i18n.js';

const run = promisify(execFile);
const got = {};
const releve = async (lang) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-langue-'));
  try {
    const { stderr } = await run(process.execPath, ['tests/Unitaires/langue/releve.mjs', path.join(dir, 'r.json')], { env: { ...process.env, PIANOMASTER_LANG: lang, NODE_OPTIONS: '' } });
    assert.doesNotMatch(stderr, /illisible|Error/);
    got[lang] = JSON.parse(fs.readFileSync(path.join(dir, 'r.json'), 'utf8'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};
before(() => Promise.all(['fr', 'en'].map(releve)));

test('mêmes contenus dans les deux langues : étapes, notes, nombre de choix, place de la bonne réponse, morceaux proposés', () => {
  const [a, b] = [got.fr.structure, got.en.structure];
  assert.ok(Object.keys(a).length > 10000);
  assert.deepEqual(Object.keys(b), Object.keys(a));
  assert.deepEqual(Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])), []);
});

test('questions : bonne réponse toujours présente, aucun choix en double après traduction', () => {
  assert.deepEqual(got.fr.errors, []);
  assert.deepEqual(got.en.errors, []);
});

test('textes anglais : plus de ponctuation ni de lettres françaises (hors titres d\'œuvres et noms Do-Ré-Mi)', () => {
  const names = /solfège|Frère|François|Fauré|Étude|Élise|Für|Götter|Ré♭?\d?|appoggiature|Czerny|Schwätzer/g;
  const left = Object.entries(got.en.texts).filter(([, v]) => /[éèêàùçœôîû«»]| [:;](?= )|\d %/i.test(v.replace(names, '')));
  assert.deepEqual(left.slice(0, 5), []);
});

test('catalogue anglais : un texte pour chaque texte français, mêmes balises, variables connues', () => {
  const en = JSON.parse(fs.readFileSync('src/Resources/Langues/en/textes.json', 'utf8'));
  const ref = JSON.parse(fs.readFileSync('traductions/reference-fr.json', 'utf8'));
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ref).sort());
  const tags = (s) => (s.match(/<\/?[a-z][^>]*>/g) || []).map((x) => x.replace(/"[^"]*"/g, '""')).sort().join();
  for (const [k, v] of Object.entries(en)) {
    assert.ok(v.trim(), k);
    assert.equal(tags(v), tags(k), k);
    const known = new Set([...k.matchAll(/\{(\d+)\}/g)].map((m) => m[1]));
    for (const m of v.matchAll(/\{(\d+)/g)) assert.ok(known.has(m[1]), `${k} : variable ${m[1]} inconnue`);
  }
});

test('valeurs d\'une traduction et rangs', () => {
  assert.equal(fillText('{0} chord{0# has|s have}', [1]), '1 chord has');
  assert.equal(fillText('{0} chord{0# has|s have}', [3]), '3 chords have');
  assert.equal(fillText('A{0? B|}', ['']), 'A');
  assert.deepEqual([1, 2, 3, 4, 11, 21].map((n) => ordinal(n, { language: 'en' })), ['1st', '2nd', '3rd', '4th', '11th', '21st']);
  assert.deepEqual([ordinal(1), ordinal(1, { feminine: true }), ordinal(2)], ['1er', '1re', '2e']);
});
