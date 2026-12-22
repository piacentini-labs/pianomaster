// Tests unitaires — Moteur MIDI (lecture, écriture, analyse, accords, gammes)
// Lancement : node --test tests/

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMidi, MidiParseError, measureIndexAt } from '../../src/MIDI/Parser/midi-parser.js';
import { writeMidi, songFromBeats } from '../../src/MIDI/Library/midi-writer.js';
import { analyzeSong, applyHands, defaultTrackRoles, musicalFingerprint, titleFromFileName, suggestMetadata, smartFileName } from '../../src/MIDI/Library/analysis.js';
import { DEMO_PIECES, demoMidi } from '../../src/MIDI/Library/demo-pieces.js';
import { detectChord } from '../../src/Piano/Chords/chords.js';
import { scalePitches, scaleFingering, estimateKey, keyName } from '../../src/Piano/Scales/scales.js';
import { noteName, isBlack } from '../../src/Piano/Notes/notes.js';

test('écriture puis lecture MIDI : notes, tempo, mesure', () => {
  const bytes = writeMidi({ title: 'Test', bpm: 90, timeSignature: [3, 4], tracks: [{ name: 'MD', channel: 0, notes: [
    { pitch: 60, beat: 0, beats: 1 }, { pitch: 64, beat: 1, beats: 1 }, { pitch: 67, beat: 2, beats: 1 }, { pitch: 72, beat: 3, beats: 3 },
  ] }] });
  const song = parseMidi(bytes);
  assert.equal(song.notes.length, 4);
  assert.equal(Math.round(song.tempos[0].bpm), 90);
  assert.equal(song.timeSignatures[0].numerator, 3);
  assert.ok(Math.abs(song.notes[1].time - 60 / 90) < 1e-4);
  assert.ok(Math.abs(song.duration - 6 * 60 / 90) < 0.01);
  assert.equal(song.measures[1].number, 2);
  assert.ok(Math.abs(song.measures[1].time - 3 * 60 / 90) < 1e-4);
  assert.equal(measureIndexAt(song.measures, song.measures[1].time + 0.1), 1);
});

test('statut implicite (running status) et note-on de vélocité nulle', () => {
  const header = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96];
  const ev = [0x00, 0x90, 60, 100, 0x60, 60, 0, 0x00, 62, 90, 0x60, 62, 0, 0x00, 0xff, 0x2f, 0x00];
  const trk = [0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, ev.length, ...ev];
  const song = parseMidi(new Uint8Array([...header, ...trk]));
  assert.equal(song.notes.length, 2);
  assert.deepEqual(song.notes.map((n) => n.pitch), [60, 62]);
  assert.ok(Math.abs(song.notes[0].duration - 0.5) < 1e-6);
});

test('fichier tronqué : lecture partielle sans plantage ; fichier non MIDI : erreur claire', () => {
  const full = demoMidi(DEMO_PIECES[0]);
  const song = parseMidi(full.slice(0, Math.floor(full.length * 0.7)));
  assert.ok(song.notes.length > 0);
  assert.throws(() => parseMidi(new TextEncoder().encode('Ceci n\'est pas un fichier MIDI')), MidiParseError);
});

test('morceaux de démonstration : analyse cohérente', () => {
  for (const piece of DEMO_PIECES) {
    const song = parseMidi(demoMidi(piece));
    applyHands(song);
    const a = analyzeSong(song);
    assert.ok(a.noteCount > 20, piece.id);
    assert.ok(a.level >= 0 && a.level <= 5, piece.id);
    assert.ok(song.notes.some((n) => n.hand === 'R') && song.notes.some((n) => n.hand === 'L'), `${piece.id} : deux mains`);
  }
  const clair = analyzeSong(applyHands(parseMidi(demoMidi(DEMO_PIECES[0]))));
  const prelude = analyzeSong(applyHands(parseMidi(demoMidi(DEMO_PIECES[5]))));
  assert.ok(clair.difficulty < prelude.difficulty, 'Au clair de la lune plus facile que le Prélude');
  assert.equal(clair.keyName, 'Do majeur');
  assert.equal(parseMidi(demoMidi(DEMO_PIECES[4])).timeSignatures[0].denominator, 8);
});

test('répartition des mains : noms de pistes et partage automatique', () => {
  const two = parseMidi(writeMidi({ bpm: 120, tracks: [
    { name: 'Left hand', channel: 1, notes: [{ pitch: 72, beat: 0, beats: 1 }] },
    { name: 'Right hand', channel: 0, notes: [{ pitch: 48, beat: 0, beats: 1 }] },
  ] }));
  const roles = defaultTrackRoles(two);
  const left = two.tracks.find((t) => t.name === 'Left hand');
  assert.equal(roles[left.index], 'L');
  const one = parseMidi(writeMidi({ bpm: 120, tracks: [{ name: 'Piano', channel: 0, notes: [{ pitch: 48, beat: 0, beats: 1 }, { pitch: 72, beat: 0, beats: 1 }] }] }));
  applyHands(one);
  assert.deepEqual(one.notes.map((n) => n.hand), ['L', 'R']);
});

test('empreinte musicale identique pour la même musique', () => {
  const a = parseMidi(demoMidi(DEMO_PIECES[1]));
  const b = parseMidi(demoMidi(DEMO_PIECES[1]));
  const c = parseMidi(demoMidi(DEMO_PIECES[2]));
  assert.equal(musicalFingerprint(a), musicalFingerprint(b));
  assert.notEqual(musicalFingerprint(a), musicalFingerprint(c));
});

test('renommage et classement automatiques', () => {
  assert.equal(titleFromFileName('MoonlightSonata.mid'), 'Moonlight Sonata');
  assert.equal(titleFromFileName('fur_elise.mid'), 'Fur Elise');
  const m = suggestMetadata('Beethoven - Moonlight Sonata.mid', null);
  assert.equal(m.composer, 'Beethoven');
  assert.equal(m.title, 'Moonlight Sonata');
  assert.equal(m.genre, 'Classique');
  assert.equal(suggestMetadata('jingle_bells.mid', null).genre, 'Noël');
  assert.equal(smartFileName({ title: 'Sonate au clair de lune', composer: 'Beethoven' }), 'Beethoven - Sonate au clair de lune.mid');
});

test('reconnaissance des accords', () => {
  assert.equal(detectChord([60, 64, 67]).name, 'Do majeur');
  assert.equal(detectChord([57, 60, 64]).name, 'La mineur');
  assert.equal(detectChord([55, 59, 62, 65]).name, 'Sol 7');
  assert.equal(detectChord([64, 67, 72]).name, 'Do majeur / Mi');
  assert.equal(detectChord([60, 64, 67], { lang: 'en' }).name, 'C');
  assert.equal(detectChord([60]), null);
});

test('gammes, doigtés, tonalité, noms de notes', () => {
  assert.deepEqual(scalePitches(60, 'major', 1), [60, 62, 64, 65, 67, 69, 71, 72]);
  assert.deepEqual(scaleFingering(0, 'major', 'R', 2), [1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 5]);
  assert.deepEqual(scaleFingering(0, 'major', 'L', 2), [5, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1]);
  // gammes mineures sur touche noire : aucun doigté fourni plutôt qu'un doigté douteux
  assert.equal(scaleFingering(1, 'minor', 'R', 1), null);
  // Si♭ majeur, deux octaves, main droite : le 4e doigt sur chaque Si♭ ; Fa♯ majeur main gauche : le 4 revient sur Fa♯
  assert.deepEqual(scaleFingering(10, 'major', 'R', 2), [4, 1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4]);
  assert.deepEqual(scaleFingering(6, 'major', 'L', 2), [4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1, 4]);
  assert.deepEqual(scaleFingering(11, 'major', 'L', 2), [4, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1]);
  const hist = new Array(12).fill(0);
  for (const pc of [0, 2, 4, 5, 7, 9, 11, 0, 4, 7, 0]) hist[pc] += 1;
  assert.equal(estimateKey(hist).name, 'Do majeur');
  assert.equal(keyName(3, false), 'Mi♭ majeur');
  // depuis la 1.2, la numérotation par défaut est internationale (Do central = Do4 = C4) ; l'usage français reste disponible
  assert.equal(noteName(60), 'Do4');
  assert.equal(noteName(60, { octaveStyle: 'fr' }), 'Do3');
  assert.equal(noteName(60, { octaveStyle: 'intl' }), 'Do4');
  assert.equal(noteName(61, { lang: 'en', octave: false }), 'C♯');
  assert.ok(isBlack(61) && !isBlack(60));
});

test('morceau construit depuis des temps : mains et doigtés conservés', () => {
  const song = songFromBeats({ title: 'x', bpm: 60, notes: [{ pitch: 60, beat: 0, beats: 1, hand: 'R', finger: 1 }, { pitch: 48, beat: 0, beats: 1, hand: 'L', finger: 5 }] });
  const r = song.notes.find((n) => n.pitch === 60);
  const l = song.notes.find((n) => n.pitch === 48);
  assert.equal(r.hand, 'R');
  assert.equal(r.finger, 1);
  assert.equal(l.hand, 'L');
  assert.equal(l.finger, 5);
  assert.ok(song.bytes instanceof Uint8Array);
});
