// PianoMaster 1.2 — Mode libre et composition, import / export MIDI réel (PM-024, PM-025)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  notesFromEvents, quantize, insertRest, insertChord, addNote, updateNote, deleteNote, resplit, totalBeats,
  compositionToMidi, compositionFromMidi, emptyComposition,
} from '../../src/MIDI/Composition/composition.js';
import { parseMidi } from '../../src/MIDI/Parser/midi-parser.js';
import { PianoDatabase, MIGRATIONS } from '../../src/Database/SQLite/database.js';

test('enregistrement : événements du clavier → notes (temps en noires), quantification, mains', () => {
  // 120 bpm : une noire = 500 ms ; Do (main droite) pendant une noire, puis Do grave (main gauche) une croche, un peu en retard
  const ev = [
    { type: 'on', pitch: 60, velocity: 90, t: 0 }, { type: 'off', pitch: 60, t: 480 },
    { type: 'on', pitch: 48, velocity: 70, t: 530 }, { type: 'off', pitch: 48, t: 760 },
  ];
  const raw = notesFromEvents(ev, { bpm: 120 });
  assert.equal(raw.length, 2);
  assert.equal(raw[0].hand, 'R');
  assert.equal(raw[1].hand, 'L');
  assert.ok(Math.abs(raw[1].beat - 1.06) < 0.01, 'début non quantifié');
  const q = notesFromEvents(ev, { bpm: 120, grid: 0.5, startBeat: 4 });
  assert.deepEqual(q.map((n) => [n.pitch, n.beat, n.beats]), [[60, 4, 1], [48, 5, 0.5]]);
  const held = notesFromEvents([{ type: 'on', pitch: 64, velocity: 80, t: 0 }, { type: 'on', pitch: 67, velocity: 80, t: 1000 }], { bpm: 60 });
  assert.equal(held.length, 2, 'notes encore tenues à la fin : refermées');
});

test('édition : silence, accord, note, hauteur, durée, main, suppression, quantification', () => {
  let notes = addNote([], { pitch: 64, beat: 0, beats: 1 });
  notes = addNote(notes, { pitch: 67, beat: 1, beats: 1 });
  notes = insertRest(notes, 1, 1);
  assert.deepEqual(notes.map((n) => n.beat), [0, 2], 'silence : la note suivante est décalée');
  notes = insertChord(notes, { beat: 3, root: 48, type: 'min', beats: 4 });
  assert.deepEqual(notes.filter((n) => n.beat === 3).map((n) => n.pitch), [48, 51, 55]);
  assert.ok(notes.filter((n) => n.beat === 3).every((n) => n.hand === 'L'));
  const id = notes[0].id;
  notes = updateNote(notes, id, { pitch: 65, beats: 0.01 });
  assert.equal(notes.find((n) => n.id === id).pitch, 65);
  assert.equal(notes.find((n) => n.id === id).beats, 0.125, 'durée minimale');
  notes = resplit(notes, 50);
  assert.equal(notes.find((n) => n.pitch === 51).hand, 'R');
  notes = deleteNote(notes, id);
  assert.equal(notes.length, 4);
  assert.deepEqual(quantize([{ id: 'a', pitch: 60, beat: 0.23, beats: 0.4 }], 0.5).map((n) => [n.beat, n.beats]), [[0, 0.5]]);
  assert.equal(totalBeats({ notes }), 7);
});

test('export MIDI : véritable fichier (en-tête MThd, pistes, tempo, chiffrage) relu à l\'identique', () => {
  const c = { ...emptyComposition('Essai'), bpm: 100, timeSignature: [3, 4] };
  c.notes = insertChord(addNote(addNote([], { pitch: 72, beat: 0, beats: 1 }), { pitch: 74, beat: 1, beats: 0.5 }), { beat: 0, root: 48, type: 'maj', beats: 3 });
  const bytes = compositionToMidi(c);
  assert.equal(String.fromCharCode(...bytes.slice(0, 4)), 'MThd');
  const song = parseMidi(bytes);
  assert.equal(Math.round(song.tempos[0].bpm), 100);
  assert.equal(song.timeSignatures[0].numerator, 3);
  assert.deepEqual(song.tracks.filter((t) => t.noteCount).map((t) => t.name), ['Main droite', 'Main gauche']);
  const back = compositionFromMidi(bytes);
  assert.equal(back.bpm, 100);
  assert.deepEqual(back.timeSignature, [3, 4]);
  const key = (n) => `${n.pitch}@${n.beat}/${n.beats}/${n.hand}`;
  assert.deepEqual(back.notes.map(key).sort(), c.notes.map(key).sort(), 'notes, durées et mains conservées');
});

test('compositions en base : par profil, préservées par la migration, mise à jour sans doublon', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianomaster-comp-'));
  const file = path.join(dir, 'pm.db');
  const raw = new DatabaseSync(file);
  raw.exec(MIGRATIONS[0]);
  raw.exec(MIGRATIONS[1]);
  raw.exec('PRAGMA user_version = 2');
  raw.close();
  const db = new PianoDatabase(file);
  try {
    const p1 = db.listProfiles()[0].id;
    const p2 = db.createProfile({ name: 'Élève 2' });
    const c = { ...emptyComposition('Ma valse'), timeSignature: [3, 4], notes: addNote([], { pitch: 60, beat: 0, beats: 3 }) };
    const id = db.saveComposition(p1, c);
    assert.equal(db.saveComposition(p1, { ...c, id, title: 'Ma valse (v2)' }), id, 'mise à jour, pas de doublon');
    assert.equal(db.listCompositions(p1).length, 1);
    assert.equal(db.listCompositions(p2).length, 0, 'aucune donnée partagée entre profils');
    assert.equal(db.getComposition(id, p2), null);
    const got = db.getComposition(id, p1);
    assert.equal(got.title, 'Ma valse (v2)');
    assert.deepEqual(got.timeSignature, [3, 4]);
    assert.equal(got.notes[0].pitch, 60);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
