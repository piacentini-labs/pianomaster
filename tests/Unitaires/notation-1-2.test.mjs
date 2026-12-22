// PianoMaster 1.2 — Notation des notes et des octaves (registre PM-003, PM-004, PM-005)
// Lancement : node --test "tests/**/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { noteName, pitchClassName, octaveNumber, namesShown, frequency, NOTATIONS, OCTAVE_STYLES } from '../../src/Piano/Notes/notes.js';
import { describeMidiMessage, computerKeyToPitch } from '../../src/MIDI/Devices/devices.js';
import { COURSE, lessonSteps, explainNote, checkChord, setNotation } from '../../src/Learning/Course/course.js';
import { chordName } from '../../src/Piano/Chords/chords.js';
import { keyName } from '../../src/Piano/Scales/scales.js';
import { validateSettings, DEFAULT_SETTINGS } from '../../src/Core/Configuration/defaults.js';

test('notation : le nom affiché correspond à la hauteur réelle (MIDI 60 = Do central = C4)', () => {
  assert.equal(noteName(60, { lang: 'en' }), 'C4');
  assert.equal(noteName(60, { lang: 'fr' }), 'Do4');
  assert.equal(noteName(60, { lang: 'fr', octaveStyle: 'fr' }), 'Do3');
  assert.equal(noteName(69, { lang: 'en' }), 'A4');
  assert.equal(frequency(69), 440, 'La4 = 440 Hz');
  assert.equal(noteName(21, { lang: 'en' }), 'A0', 'touche la plus grave du piano');
  assert.equal(noteName(108, { lang: 'en' }), 'C8', 'touche la plus aiguë du piano');
  assert.equal(noteName(59, { lang: 'en' }), 'B3', 'Si juste sous le Do central : octave inférieure');
  assert.equal(octaveNumber(60), 4);
  assert.equal(octaveNumber(60, 'fr'), 3);
  assert.equal(octaveNumber(0), -1);
});

test('notation : quatre systèmes (international, solfège, combiné, aucun)', () => {
  assert.deepEqual(NOTATIONS.map((n) => n[0]), ['en', 'fr', 'both', 'none']);
  assert.deepEqual(OCTAVE_STYLES.map((n) => n[0]), ['intl', 'fr']);
  assert.equal(pitchClassName(61, { lang: 'en' }), 'C♯');
  assert.equal(pitchClassName(61, { lang: 'fr' }), 'Do♯');
  assert.equal(pitchClassName(61, { lang: 'both' }), 'C♯/Do♯');
  assert.equal(pitchClassName(70, { lang: 'both', flats: true }), 'B♭/Si♭');
  assert.equal(noteName(64, { lang: 'both' }), 'E/Mi4');
  // « aucun » : rien sur les éléments visuels, mais les textes qui doivent nommer une note restent lisibles (solfège)
  assert.equal(namesShown('none'), false);
  assert.equal(namesShown('fr'), true);
  assert.equal(noteName(60, { lang: 'none' }), 'Do4');
  assert.equal(chordName(0, 'maj', 0, 'both'), 'C/Do majeur');
  assert.equal(chordName(9, 'min', 9, 'en'), 'Am');
  assert.equal(keyName(3, false, 'both'), 'E♭/Mi♭ majeur');
});

test('notation : réglages validés (choix inconnus refusés, défaut international)', () => {
  assert.equal(DEFAULT_SETTINGS.general.octaveStyle, 'intl');
  assert.equal(validateSettings({ general: { noteNames: 'both' } }).general.noteNames, 'both');
  assert.equal(validateSettings({ general: { noteNames: 'none' } }).general.noteNames, 'none');
  assert.equal(validateSettings({ general: { noteNames: 'klingon' } }).general.noteNames, 'fr');
  assert.equal(validateSettings({ general: { octaveStyle: 'fr' } }).general.octaveStyle, 'fr', 'un choix existant est conservé');
  assert.equal(validateSettings({}).display.exerciseNoteNames, true);
});

test('notation : journal MIDI dans la notation choisie', () => {
  assert.match(describeMidiMessage([0x90, 60, 80], { lang: 'en' }).text, /C4 \(n° 60\)/);
  assert.match(describeMidiMessage([0x90, 60, 80], { lang: 'fr', octaveStyle: 'fr' }).text, /Do3 \(n° 60\)/);
  assert.match(describeMidiMessage([0x80, 61, 0], { lang: 'both' }).text, /C♯\/Do♯4/);
});

test('notation : clavier d\'ordinateur — octave 4 = Do central', () => {
  assert.equal(computerKeyToPitch('KeyA', 4), 60);
  assert.equal(noteName(computerKeyToPitch('KeyA', 4), { lang: 'en' }), 'C4');
});

test('notation : les consignes et corrections du cours suivent la numérotation choisie', () => {
  try {
    setNotation({ lang: 'fr', octaveStyle: 'intl' });
    assert.match(explainNote(60, 72, { exact: true }), /Il fallait jouer Do4/);
    const octaves = COURSE.find((l) => l.id === 'cours-03');
    const prompt = lessonSteps(octaves, 7).find((s) => s.pitch === 48)?.prompt;
    assert.match(prompt, /Jouez Do3 \(une octave sous le Do central\)/, 'MIDI 48 = Do3 en numérotation internationale');
    const hands = COURSE.find((l) => l.id === 'cours-12');
    assert.match(lessonSteps(hands, 1).find((s) => s.type === 'chord').prompt, /Do3 .*Do4/);
    assert.match(checkChord({ notes: [60, 64], anyOctave: false }, new Set([60])).message, /Il manque : Mi4/);

    setNotation({ lang: 'fr', octaveStyle: 'fr' });
    assert.match(explainNote(60, 72, { exact: true }), /Il fallait jouer Do3/);
    assert.match(lessonSteps(octaves, 7).find((s) => s.pitch === 48).prompt, /Jouez Do2/);

    setNotation({ lang: 'en', octaveStyle: 'intl' });
    assert.match(explainNote(62, 64), /Vous avez joué E au lieu de D/);
  } finally {
    setNotation({ lang: 'fr', octaveStyle: 'intl' });
  }
});
