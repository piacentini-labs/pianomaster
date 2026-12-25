// 2.2 — morceaux et anciennes données : la base reste en français, seul l'affichage est traduit (processus en anglais)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const english = (code) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, PIANOMASTER_LANG: 'en', NODE_OPTIONS: '' }, encoding: 'utf8' }));

test('fiche d\'un morceau : affichée en anglais, enregistrée en français ; titre de l\'utilisateur intact', () => {
  const r = english(`import { shownPiece, storedFields } from './src/Core/Services/shown-piece.js';
    const p = { title: 'Ma valse', genre: 'Classique', key_name: 'Ré majeur', source: 'import' };
    const s = shownPiece(p);
    console.log(JSON.stringify([s, storedFields(s, p), storedFields({ ...s, genre: 'Film music' }, p), storedFields({ genre: 'Jazz manouche' }, p)]));`);
  assert.deepEqual([r[0].title, r[0].genre, r[0].genre_id, r[0].key_name], ['Ma valse', 'Classical', 'Classique', 'D major']);
  assert.equal(r[1].genre, 'Classique');
  assert.equal(r[2].genre, 'Musique de film');
  assert.equal(r[3].genre, 'Jazz manouche');
});

test('défi enregistré en français par une version antérieure : activité retrouvée en anglais', () => {
  const fr = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', "import { ACTIVITIES } from './src/Learning/Progression/daily-adaptive.js'; console.log(JSON.stringify(ACTIVITIES.map((a) => [a.id, a.title])))"], { env: { ...process.env, PIANOMASTER_LANG: 'fr', NODE_OPTIONS: '' }, encoding: 'utf8' }));
  const r = english(`import { stepActivity, ACTIVITIES } from './src/Learning/Progression/daily-adaptive.js';
    console.log(JSON.stringify(${JSON.stringify(fr)}.filter(([id, title]) => stepActivity({ title: '2. ' + title })?.title !== ACTIVITIES.find((a) => a.id === id).title)));`);
  assert.deepEqual(r, []);
});

test('tonalité enregistrée : même nom dans la base en anglais et en français ; « Re » seulement à l\'affichage', () => {
  const code = `import { storedKeyName } from './src/Piano/Scales/scales.js'; import { noteName } from './src/Piano/Notes/notes.js';
    console.log(JSON.stringify([[...Array(24).keys()].map((i) => storedKeyName(i % 12, i > 11)), noteName(62, { lang: 'fr', octave: false })]));`;
  const en = english(code);
  const fr = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, PIANOMASTER_LANG: 'fr', NODE_OPTIONS: '' }, encoding: 'utf8' }));
  assert.deepEqual(en[0], fr[0]);
  assert.equal(fr[0][2], 'Ré majeur');
  assert.deepEqual([en[1], fr[1]], ['Re', 'Ré']);
});

test('néerlandais : fiche et tonalité affichées dans la langue, base inchangée', () => {
  const code = `import { shownPiece } from './src/Core/Services/shown-piece.js'; import { storedKeyName, keyName } from './src/Piano/Scales/scales.js'; import { modeName } from './src/Piano/Notes/notes.js';
    const s = shownPiece({ title: 'Ma valse', genre: 'Classique', key_name: 'Ré majeur', source: 'import' });
    console.log(JSON.stringify([s.title, s.genre, s.genre_id, s.key_name, storedKeyName(9, true), keyName(9, true, 'fr'), modeName(true, 'en')]));`;
  const inLang = (lang) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, PIANOMASTER_LANG: lang, NODE_OPTIONS: '' }, encoding: 'utf8' }));
  assert.deepEqual(inLang('nl'), ['Ma valse', 'Klassiek', 'Classique', 'D majeur', 'La mineur', 'La mineur', 'mineur']);
  assert.deepEqual(inLang('fr').slice(3), ['Ré majeur', 'La mineur', 'La mineur', 'minor'], 'français inchangé');
});
