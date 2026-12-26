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

test('allemand : H et B, Dur et Moll, base inchangée', () => {
  const code = `import { shownPiece } from './src/Core/Services/shown-piece.js'; import { storedKeyName, keyName } from './src/Piano/Scales/scales.js'; import { pitchClassName, noteName } from './src/Piano/Notes/notes.js'; import { termsIn } from './src/Learning/Glossary/glossary.js'; import { sentences } from './src/Learning/Course/slides.js';
    const s = shownPiece({ title: 'Mein Walzer', genre: 'Classique', key_name: 'Si♭ majeur', source: 'import' });
    console.log(JSON.stringify([[s.title, s.genre, s.genre_id, s.key_name], [storedKeyName(9, true), keyName(9, true), keyName(10, false)], [11, 10, 1].map((n) => pitchClassName(n)), [10, 1, 3, 8].map((n) => pitchClassName(n, { flats: true })), noteName(71), termsIn('Das Kreuz erhöht eine Note um einen Halbton.'), sentences('Die 7. Note ist erhöht. Sie heißt Leitton.')]));`;
  const [piece, keys, sharps, flats, h4, terms, two] = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, PIANOMASTER_LANG: 'de', NODE_OPTIONS: '' }, encoding: 'utf8' }));
  assert.deepEqual(piece, ['Mein Walzer', 'Klassik', 'Classique', 'B-Dur']);
  assert.deepEqual(keys, ['La mineur', 'a-Moll', 'B-Dur']);
  assert.deepEqual(sharps, ['H', 'Ais', 'Cis']);
  assert.deepEqual(flats, ['B', 'Des', 'Es', 'As']);
  assert.equal(h4, 'H4');
  assert.deepEqual(terms, ['diese', 'demi-ton']);
  assert.deepEqual(two, ['Die 7. Note ist erhöht.', 'Sie heißt Leitton.']);
});

test('espagnol : Do Re Mi, tonalités, lexique, phrases commençant par « ¿ », base inchangée', () => {
  const code = `import { shownPiece } from './src/Core/Services/shown-piece.js'; import { storedKeyName, keyName } from './src/Piano/Scales/scales.js'; import { noteName, TEXT_NOTATION } from './src/Piano/Notes/notes.js'; import { termsIn } from './src/Learning/Glossary/glossary.js'; import { sentences } from './src/Learning/Course/slides.js'; import { positionName } from './src/Piano/Notation/staff.js';
    const s = shownPiece({ title: 'Mi vals', genre: 'Classique', key_name: 'Si♭ majeur', source: 'import' });
    console.log(JSON.stringify([[s.title, s.genre, s.genre_id, s.key_name], [storedKeyName(2, true), keyName(2, true)], TEXT_NOTATION, noteName(62, { octave: false }), termsIn('El sostenido sube la nota un semitono.'), sentences('La 7.ª nota sube. ¿Por qué? ¡Escucha! Es de J. S. Bach.'), [1, 3, 5, 4].map(positionName)]));`;
  const [piece, keys, notation, re, terms, parts, places] = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, PIANOMASTER_LANG: 'es', NODE_OPTIONS: '' }, encoding: 'utf8' }));
  assert.deepEqual(piece, ['Mi vals', 'Clásica', 'Classique', 'Si♭ mayor']);
  assert.deepEqual(keys, ['Ré mineur', 'Re menor']);
  assert.deepEqual([notation, re], ['fr', 'Re']);
  assert.deepEqual(terms, ['diese', 'demi-ton']);
  assert.deepEqual(parts, ['La 7.ª nota sube.', '¿Por qué?', '¡Escucha!', 'Es de J. S. Bach.']);
  assert.deepEqual(places, ['1.er espacio', '2.º espacio', '3.er espacio', '3.ª línea']);
});

test('italien : Do Re Mi, tonalités, lexique, abréviations, « taglio addizionale » masculin, base inchangée', () => {
  const code = `import { shownPiece } from './src/Core/Services/shown-piece.js'; import { storedKeyName, keyName } from './src/Piano/Scales/scales.js'; import { noteName, TEXT_NOTATION } from './src/Piano/Notes/notes.js'; import { termsIn } from './src/Learning/Glossary/glossary.js'; import { sentences } from './src/Learning/Course/slides.js'; import { positionName } from './src/Piano/Notation/staff.js';
    const s = shownPiece({ title: 'Il mio valzer', genre: 'Classique', key_name: 'Si♭ majeur', source: 'import' });
    console.log(JSON.stringify([[s.title, s.genre, s.genre_id, s.key_name], [storedKeyName(2, true), keyName(2, true)], TEXT_NOTATION, noteName(62, { octave: false }), termsIn('Il diesis alza la nota di un semitono.'), sentences('La 7ª nota sale. Perché? Ascolta! È di J. S. Bach. Vedi op. 100 n. 2.'), [1, 3, 5, 4, -2].map(positionName)]));`;
  const [piece, keys, notation, re, terms, parts, places] = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, PIANOMASTER_LANG: 'it', NODE_OPTIONS: '' }, encoding: 'utf8' }));
  assert.deepEqual(piece, ['Il mio valzer', 'Classica', 'Classique', 'Si♭ maggiore']);
  assert.deepEqual(keys, ['Ré mineur', 'Re minore']);
  assert.deepEqual([notation, re], ['fr', 'Re']);
  assert.deepEqual(terms, ['diese', 'demi-ton']);
  assert.deepEqual(parts, ['La 7ª nota sale.', 'Perché?', 'Ascolta!', 'È di J. S. Bach.', 'Vedi op. 100 n. 2.']);
  assert.deepEqual(places, ['1º spazio', '2º spazio', '3º spazio', '3ª linea', '1º taglio addizionale sotto']);
});

test('portugais : Dó Ré Mi Fá Sol Lá Si, tonalités, lexique, abréviations, base inchangée', () => {
  const code = `import { shownPiece } from './src/Core/Services/shown-piece.js'; import { storedKeyName, keyName } from './src/Piano/Scales/scales.js'; import { noteName, TEXT_NOTATION } from './src/Piano/Notes/notes.js'; import { FR } from './src/Learning/Course/course.js'; import { termsIn } from './src/Learning/Glossary/glossary.js'; import { sentences } from './src/Learning/Course/slides.js'; import { positionName } from './src/Piano/Notation/staff.js';
    const s = shownPiece({ title: 'A minha valsa', genre: 'Classique', key_name: 'La♭ majeur', source: 'import' });
    console.log(JSON.stringify([[s.title, s.genre, s.genre_id, s.key_name], [storedKeyName(9, true), keyName(9, true)], TEXT_NOTATION, [60, 62, 65, 66, 69].map((p) => noteName(p, { octave: false })), FR, noteName(60, { lang: 'both' }), termsIn('O sustenido sobe a nota meio-tom.'), sentences('A 7.ª nota sobe. Porquê? Ouve! É de J. S. Bach. Vê op. 100 n.º 2.'), [1, 3, 5, 4, -2].map(positionName)]));`;
  const [piece, keys, notation, names, seven, both, terms, parts, places] = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, PIANOMASTER_LANG: 'pt', NODE_OPTIONS: '' }, encoding: 'utf8' }));
  assert.deepEqual(piece, ['A minha valsa', 'Clássica', 'Classique', 'Lá♭ maior']);
  assert.deepEqual(keys, ['La mineur', 'Lá menor']);
  assert.equal(notation, 'fr');
  assert.deepEqual(names, ['Dó', 'Ré', 'Fá', 'Fá♯', 'Lá']);
  assert.deepEqual(seven, ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si']);
  assert.equal(both, 'C/Dó4');
  assert.deepEqual(terms, ['diese', 'demi-ton']);
  assert.deepEqual(parts, ['A 7.ª nota sobe.', 'Porquê?', 'Ouve!', 'É de J. S. Bach.', 'Vê op. 100 n.º 2.']);
  assert.deepEqual(places, ['1.º espaço', '2.º espaço', '3.º espaço', '3.ª linha', '1.ª linha suplementar abaixo']);
});
