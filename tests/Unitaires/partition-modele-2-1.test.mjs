// PianoMaster 2.1 — Modèle de partition structuré (MIDI/Score/score-model.js) et lien écrit ↔ attendu.
// Vérifie : figures écrivables, silences, liaisons sur la barre de mesure, triolets, voix, orthographe MusicXML,
// et, sur TOUT le catalogue (pièces PianoMaster et fichiers Mutopia), que chaque note jouable a exactement une attaque
// écrite et que chaque voix remplit exactement chaque mesure.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildScore, validateScore, decompose, eventsForNotes, valueTicks, beatTicks } from '../../src/MIDI/Score/score-model.js';
import { songFromBeats } from '../../src/MIDI/Library/midi-writer.js';
import { parseMidi } from '../../src/MIDI/Parser/midi-parser.js';
import { parseMusicXml } from '../../src/MIDI/Parser/musicxml.js';
import { applyHands } from '../../src/MIDI/Library/analysis.js';
import { CATALOG, catalogMidi } from '../../src/MIDI/Library/catalog.js';
import { DEMO_PIECES, demoMidi } from '../../src/MIDI/Library/demo-pieces.js';
import { SOURCED } from '../../src/MIDI/Library/sourced-catalog.js';
import { generateExercise, EXERCISE_TYPES } from '../../src/Learning/Exercises/generator.js';
import { Evaluator } from '../../src/Learning/Evaluation/evaluator.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const exSong = (spec) => { const ex = generateExercise(spec); return songFromBeats({ ...ex, notes: ex.notes }); };

test('découpe en figures : alignement sur les temps, points, triolets', () => {
  assert.deepEqual(decompose(0, 1920).map((p) => p.type), ['w']);
  assert.deepEqual(decompose(0, 720).map((p) => [p.type, p.dots]), [['q', 1]]);
  // une blanche commencée sur un demi-temps est découpée (croche liée à une noire pointée), jamais écrite d'un bloc,
  // et aucune valeur plus courte qu'un temps ne franchit la limite d'un temps
  assert.deepEqual(decompose(240, 960).map((p) => p.ticks), [240, 720]);
  assert.deepEqual(decompose(240, 360).map((p) => p.ticks), [240, 120]);
  assert.deepEqual(decompose(0, 480, 480).map((p) => p.type), ['q']);
  assert.ok(decompose(160, 320).every((p) => p.tuplet === 3), 'reste d\'un temps en triolet');
  for (const [type, dots, tuplet, ticks] of [['q', 1, null, 720], ['e', 0, 3, 160], ['h', 1, null, 1440]]) assert.equal(valueTicks(type, dots, tuplet), ticks);
  assert.equal(beatTicks(6, 8), 720);
  assert.equal(beatTicks(3, 4), 480);
});

test('exercices générés (14 types, une et deux mains) : partition complète et liée aux notes attendues', () => {
  for (const t of EXERCISE_TYPES) {
    for (const hands of ['R', 'L', 'both']) {
      for (const level of [0, 2, 5]) {
        const song = exSong({ type: t.id, key: 7, hands, level, seed: 3 });
        const doc = buildScore(song);
        const v = validateScore(doc, song);
        assert.ok(v.ok, `${t.id} ${hands} niveau ${level} : ${v.errors.slice(0, 3).join(' ; ')}`);
        // chaque étape de l'évaluateur (mode Attente) désigne des notes écrites, au même instant
        const ev = new Evaluator(song, { mode: 'wait', hands: ['R', 'L'] });
        for (const step of ev.steps) {
          const written = eventsForNotes(doc, step.notes);
          assert.ok(written.length >= 1, `${t.id} : étape sans note écrite`);
          for (const w of written) assert.ok(Math.abs(w.time - step.time) < 0.07, `${t.id} : décalage ${w.time} / ${step.time}`);
        }
      }
    }
  }
});

test('silences, liaison sur la barre de mesure et voix', () => {
  // mesure 1 : noire, soupir, blanche ; mesure 2 : blanche pointée commencée sur le temps 3 de la mesure 1 ? non :
  // ronde à cheval (temps 3 de la mesure 2 → mesure 3) → liée sur la barre
  const notes = [
    { pitch: 60, beat: 0, beats: 1, hand: 'R' }, { pitch: 64, beat: 2, beats: 2, hand: 'R' },
    { pitch: 67, beat: 6, beats: 4, hand: 'R' }, { pitch: 72, beat: 10, beats: 2, hand: 'R' },
    // main gauche : une blanche tenue sous deux noires de la main gauche → deux voix sur la portée de fa
    { pitch: 48, beat: 0, beats: 2, hand: 'L' }, { pitch: 55, beat: 0, beats: 1, hand: 'L' }, { pitch: 53, beat: 1, beats: 1, hand: 'L' },
  ];
  const song = songFromBeats({ title: 't', bpm: 60, timeSignature: [4, 4], notes });
  const doc = buildScore(song);
  const v = validateScore(doc, song);
  assert.ok(v.ok, v.errors.join(' ; '));
  const m1 = doc.events.filter((e) => e.measure === 0 && e.staff === 0);
  assert.ok(m1.some((e) => e.rest && e.type === 'q'), 'soupir écrit');
  const tied = doc.events.filter((e) => e.notes.some((n) => n.pitch === 67));
  assert.ok(tied.length >= 2 && tied[0].notes[0].tieStart && tied[tied.length - 1].notes[0].tieStop, 'ronde liée sur la barre');
  assert.equal(tied.filter((e) => e.attack).length, 1, 'une seule attaque pour la note liée');
  const bass = doc.events.filter((e) => e.staff === 1 && e.measure === 0 && !e.rest);
  assert.ok(bass.some((e) => e.voice === 2 && e.type === 'h' && e.notes[0].pitch === 48), 'blanche tenue en seconde voix');
  assert.deepEqual(doc.staves.map((s) => s.clef), ['treble', 'bass']);
});

test('triolets et ligatures (rythme niveau 5, croches)', () => {
  const notes = [1 / 3, 1 / 3, 1 / 3, 1, 0.5, 0.5, 1].reduce((acc, d) => { const b = acc.length ? acc[acc.length - 1].beat + acc[acc.length - 1].d : 0; acc.push({ pitch: 67, beat: b, beats: d * 0.92, d, hand: 'R' }); return acc; }, []);
  const song = songFromBeats({ title: 't', bpm: 60, timeSignature: [4, 4], notes });
  const doc = buildScore(song);
  assert.ok(validateScore(doc, song).ok, validateScore(doc, song).errors.join(' ; '));
  const ev = doc.events.filter((e) => !e.rest);
  assert.equal(ev.filter((e) => e.tuplet === 3).length, 3, 'trois croches de triolet');
  assert.ok(ev[0].beam && ev[0].beam === ev[2].beam, 'triolet ligaturé');
  assert.ok(ev[4].beam && ev[4].beam === ev[5].beam && ev[4].beam !== ev[0].beam, 'deux croches ligaturées');
});

test('MusicXML : orthographe du fichier conservée (Sol♭ ≠ Fa♯)', () => {
  const xml = `<?xml version="1.0"?><score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>-2</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
  <note><pitch><step>G</step><alter>-1</alter><octave>4</octave></pitch><duration>2</duration><type>half</type></note>
  <note><rest/><duration>2</duration><type>half</type></note></measure></part></score-partwise>`;
  const song = parseMusicXml(xml);
  song.notes.forEach((n) => { n.hand = 'R'; });
  const doc = buildScore(song);
  assert.ok(validateScore(doc, song).ok);
  const note = doc.events.find((e) => !e.rest);
  assert.deepEqual([note.notes[0].letter, note.notes[0].alter], [4, -1], 'Sol bémol');
  assert.ok(doc.events.some((e) => e.rest && e.type === 'h'), 'demi-pause recomposée');
  assert.equal(doc.source, 'musicxml');
});

test('tout le catalogue : partitions complètes, une attaque écrite par note jouable', () => {
  const songs = [];
  for (const p of CATALOG) songs.push([`catalogue ${p.id}`, parseMidi(catalogMidi(p))]);
  for (const p of DEMO_PIECES) songs.push([`démo ${p.id}`, parseMidi(demoMidi(p))]);
  for (const p of SOURCED) songs.push([`Mutopia ${p.file}`, parseMidi(fs.readFileSync(path.join(ROOT, 'src', 'Resources', 'Catalogue', p.file)))]);
  let approximate = 0;
  for (const [label, song] of songs) {
    applyHands(song);
    const doc = buildScore(song);
    const v = validateScore(doc, song);
    assert.ok(v.ok, `${label} : ${v.errors.slice(0, 3).join(' ; ')}`);
    if (doc.approxReasons.length) approximate++;
  }
  assert.ok(songs.length >= 55, `${songs.length} morceaux contrôlés`);
  // depuis un MIDI, la partition est toujours signalée comme reconstituée (jamais présentée comme exacte)
  assert.ok(songs.every(([, s]) => buildScore(s).approximate));
  void approximate;
});
