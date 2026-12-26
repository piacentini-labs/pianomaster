// 2.3 — écriture exacte des accords : Do mineur = Do – Mi♭ – Sol (et non Ré♯), dans toutes les notations et toutes les langues
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chordSpelling } from '../../src/Piano/Chords/explorer.js';
import { checkChord, chordNoteNames, rng, setNotation } from '../../src/Learning/Course/course.js';
import { EAR_COURSE } from '../../src/Learning/Course/ear-course.js';
import { GAMES } from '../../src/Learning/Games/games.js';

const LETTERS = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
/** Trois notes en tierces : une lettre sur deux (Do Mi Sol, Ré Fa La…), quelles que soient les altérations. */
const inThirds = (text) => {
  const l = text.match(/(?:Do|Ré|Mi|Fa|Sol|La|Si)/g).map((x) => LETTERS.indexOf(x));
  return l.length === 3 && (l[1] - l[0] + 7) % 7 === 2 && (l[2] - l[1] + 7) % 7 === 2;
};

test('mineurs, diminués, augmentés et renversements : une lettre sur deux', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  assert.equal(chordNoteNames([60, 63, 67]), 'Do – Mi♭ – Sol');
  assert.equal(chordNoteNames([65, 68, 72]), 'Fa – La♭ – Do');
  assert.equal(chordNoteNames([67, 70, 74]), 'Sol – Si♭ – Ré');
  assert.equal(chordNoteNames([60, 63, 66]), 'Do – Mi♭ – Sol♭');
  assert.equal(chordNoteNames([62, 65, 68]), 'Ré – Fa – La♭');
  assert.equal(chordNoteNames([60, 64, 68]), 'Do – Mi – Sol♯');
  assert.equal(chordNoteNames([57, 61, 65]), 'La – Do♯ – Mi♯');
  assert.equal(chordNoteNames([63, 67, 72]), 'Mi♭ – Sol – Do', 'premier renversement de Do mineur');
  assert.equal(chordNoteNames([62, 66, 69]), 'Ré – Fa♯ – La', 'les accords majeurs gardent leurs dièses');
  assert.equal(chordSpelling([60, 61, 62]), null, 'notes qui ne forment pas un accord connu');
  assert.equal(chordNoteNames([48, 63]), 'Do – Ré♯', 'noms habituels hors d\'un accord');
});

test('autres notations et numéros d\'octave ; message après un accord incomplet', () => {
  setNotation({ lang: 'en', octaveStyle: 'intl' });
  assert.equal(chordNoteNames([60, 63, 67]), 'C – E♭ – G');
  setNotation({ lang: 'both', octaveStyle: 'intl' });
  assert.equal(chordNoteNames([60, 63, 67]), 'C/Do – E♭/Mi♭ – G/Sol');
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  assert.match(checkChord({ notes: [60, 63, 67], anyOctave: true }, new Set([60, 67])).message, /Mi♭\./);
  assert.match(checkChord({ notes: [60, 63, 67] }, new Set([60, 67])).message, /Mi♭4\./);
  // Do♭ s'écrit avec l'octave de sa lettre : Fa diminué = Fa4 – La♭4 – Do♭5, touche Si4
  assert.match(checkChord({ notes: [65, 68, 71] }, new Set([65, 68])).message, /Do♭5\./);
});

test('leçons d\'écoute et défi des accords : tous les accords expliqués sont écrits en tierces', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  let n = 0;
  const check = (text, where) => { for (const m of text.match(/(?:Do|Ré|Mi|Fa|Sol|La|Si)[♯♭𝄪]* – [^ ]+ – (?:Do|Ré|Mi|Fa|Sol|La|Si)[♯♭𝄪]*/gu) || []) { n++; assert.ok(inThirds(m), `${where} : ${m}`); } };
  const game = GAMES.find((g) => g.id === 'accords');
  for (let seed = 1; seed <= 60; seed++) {
    for (const id of ['or-07', 'or-08']) for (const st of EAR_COURSE.find((l) => l.id === id).steps(rng(seed))) check(st.explain || '', id);
    for (let level = 1; level <= 5; level++) check(game.round(level, rng(seed)).explain, `jeu, niveau ${level}`);
  }
  assert.ok(n > 900, String(n));
});

test('allemand et portugais : C – Es – G, Dó – Mi♭ – Sol', () => {
  const run = (lang) => execFileSync(process.execPath, ['--input-type=module', '-e', "import { chordNoteNames } from './src/Learning/Course/course.js'; console.log([[60, 63, 67], [55, 58, 62], [65, 68, 72]].map((c) => chordNoteNames(c)).join(' | '))"], { env: { ...process.env, PIANOMASTER_LANG: lang, NODE_OPTIONS: '' }, encoding: 'utf8' }).trim();
  assert.equal(run('de'), 'C – Es – G | G – B – D | F – As – C');
  assert.equal(run('pt'), 'Dó – Mi♭ – Sol | Sol – Si♭ – Ré | Fá – Lá♭ – Dó');
  assert.equal(run('en'), 'C – E♭ – G | G – B♭ – D | F – A♭ – C');
});
