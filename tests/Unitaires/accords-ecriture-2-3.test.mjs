// 2.3 — écriture exacte des accords : Do mineur = Do – Mi♭ – Sol (et non Ré♯), dans toutes les notations et toutes les langues
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chordSpelling } from '../../src/Piano/Chords/explorer.js';
import { detectChord, chordName, chordPitchNames, CHORD_TYPES } from '../../src/Piano/Chords/chords.js';
import { noteName } from '../../src/Piano/Notes/notes.js';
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

test('accord reconnu pendant le jeu : écriture usuelle de la fondamentale et de la basse', () => {
  const name = (pitches, o) => detectChord(pitches, { lang: 'fr', ...o }).name;
  assert.equal(name([58, 62, 65]), 'Si♭ majeur');
  assert.equal(name([63, 67, 70]), 'Mi♭ majeur');
  assert.equal(name([56, 60, 63]), 'La♭ majeur');
  assert.equal(name([61, 65, 68]), 'Ré♭ majeur');
  assert.equal(name([54, 58, 61]), 'Fa♯ majeur');
  assert.equal(name([61, 64, 68]), 'Do♯ mineur');
  assert.equal(name([56, 59, 63]), 'Sol♯ mineur');
  assert.equal(name([58, 61, 65]), 'Si♭ mineur');
  assert.equal(name([56, 59, 62]), 'Sol♯ diminué');
  assert.equal(name([58, 62, 65, 68]), 'Si♭ 7');
  assert.equal(name([63, 67, 72]), 'Do mineur / Mi♭');
  assert.equal(name([66, 69, 74]), 'Ré majeur / Fa♯');
  assert.equal(name([58, 62, 65], { lang: 'en' }), 'B♭');
  assert.equal(name([58, 62, 65], { lang: 'both' }), 'B♭/Si♭ majeur');
  assert.equal(detectChord([58, 61, 65]).symbol, 'B♭m');
});

test('accord reconnu : l\'armure du morceau l\'emporte pour les accords de la tonalité', () => {
  const name = (pitches, sf) => detectChord(pitches, { lang: 'fr', sf }).name;
  assert.equal(name([56, 60, 63], 4), 'Sol♯ majeur', 'en Mi majeur : dominante de Do♯ mineur');
  assert.equal(name([56, 60, 63], -3), 'La♭ majeur');
  assert.equal(name([54, 58, 61], -6), 'Sol♭ majeur');
  assert.equal(name([54, 58, 61], 6), 'Fa♯ majeur');
  assert.equal(name([63, 66, 70], 6), 'Ré♯ mineur');
  assert.equal(name([63, 66, 70], -6), 'Mi♭ mineur');
  assert.equal(name([58, 62, 65], 2), 'Si♭ majeur', 'accord étranger à la tonalité : écriture usuelle');
  assert.equal(name([59, 63, 66], -7), 'Do♭ majeur');
});

test('notes affichées à côté du nom : écrites comme l\'accord, bonne octave, aucune touche changée', () => {
  const chord = detectChord([58, 62, 65]);
  assert.deepEqual(chordPitchNames(chord, [58, 62, 65], { lang: 'fr' }), ['Si♭3', 'Ré4', 'Fa4']);
  assert.deepEqual(chordPitchNames(detectChord([59, 63, 66], { sf: -7 }), [59, 63, 66], { lang: 'fr' }), ['Do♭4', 'Mi♭4', 'Sol♭4']);
  assert.deepEqual(chordPitchNames(null, [61], { lang: 'fr' }), [noteName(61, { lang: 'fr' })]);
  // toutes les fondamentales, tous les types, toutes les armures : même touche, trois sons en tierces, jamais plus de deux altérations
  for (let sf = -7; sf <= 7; sf++) for (let root = 0; root < 12; root++) for (const t of CHORD_TYPES) {
    const c = detectChord(t.intervals.map((i) => 48 + root + i), { sf });
    for (const [pc, n] of c.notes) { assert.equal(n.pc, pc); assert.ok(Math.abs(n.acc) <= (sf ? 3 : 2), `${sf} ${c.name}`); }
    if (['maj', 'min', 'dim', 'aug'].includes(c.type)) {
      const l = [...c.notes.values()].map((n) => n.letter);
      assert.ok((l[1] - l[0] + 7) % 7 === 2 && (l[2] - l[1] + 7) % 7 === 2, c.name);
    }
    assert.doesNotMatch(c.name + c.symbol, /undefined/);
  }
  // sans armure, les accords simples n'ont ni double dièse ni double bémol
  for (let root = 0; root < 12; root++) for (const id of ['maj', 'min', 'dim']) assert.ok([...detectChord(CHORD_TYPES.find((t) => t.id === id).intervals.map((i) => 48 + root + i)).notes.values()].every((n) => Math.abs(n.acc) <= 1), chordName(root, id));
});

test('accord reconnu en allemand et en portugais', () => {
  const run = (lang) => execFileSync(process.execPath, ['--input-type=module', '-e', "import { detectChord } from './src/Piano/Chords/chords.js'; console.log([[58, 62, 65], [63, 66, 70], [56, 60, 63]].map((c) => detectChord(c).name).join(' | '))"], { env: { ...process.env, PIANOMASTER_LANG: lang, NODE_OPTIONS: '' }, encoding: 'utf8' }).trim();
  assert.equal(run('de'), 'B | Esm | As');
  assert.equal(run('pt'), 'Si♭ maior | Mi♭ menor | Lá♭ maior');
});
