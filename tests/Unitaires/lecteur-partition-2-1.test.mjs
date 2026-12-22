// PianoMaster 2.1 — Lecteur de partition défilante : mise en page horizontale (temps → position), arrêt puis reprise
// (évaluateur, mode Jeu), réglages. Tests du CALCUL seulement : le dessin et l'entrée MIDI physique ne sont pas
// testés ici (voir le bilan de version : à vérifier dans l'application et sur un vrai clavier).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScore } from '../../src/MIDI/Score/score-model.js';
import { layoutSheet, xAtTime, staffStep } from '../../src/MIDI/Score/sheet-layout.js';
import { songFromBeats } from '../../src/MIDI/Library/midi-writer.js';
import { generateExercise } from '../../src/Learning/Exercises/generator.js';
import { Evaluator } from '../../src/Learning/Evaluation/evaluator.js';
import { Player } from '../../src/MIDI/Player/player.js';
import { DEFAULT_SETTINGS, validateSettings } from '../../src/Core/Configuration/defaults.js';

const exSong = (spec) => { const ex = generateExercise(spec); return songFromBeats({ ...ex, notes: ex.notes }); };

test('positions sur la portée : Mi4 = 1re ligne (sol), Sol2 = 1re ligne (fa), Do4 = 1re ligne supplémentaire', () => {
  assert.equal(staffStep(2, 4, 'treble'), 0);
  assert.equal(staffStep(4, 2, 'bass'), 0);
  assert.equal(staffStep(0, 4, 'treble'), -2);
  assert.equal(staffStep(0, 4, 'bass'), 10);
});

test('mise en page horizontale : abscisses croissantes, temps → position monotone, attaque = sa colonne', () => {
  const song = exSong({ type: 'accompanied', key: 0, level: 2, seed: 4, bpm: 72 });
  const doc = buildScore(song);
  const lay = layoutSheet(doc);
  assert.equal(lay.measures.length, doc.measures.length);
  for (let i = 1; i < lay.measures.length; i++) assert.ok(Math.abs(lay.measures[i].x - (lay.measures[i - 1].x + lay.measures[i - 1].w)) < 1e-6, 'mesures jointives');
  let prev = -Infinity;
  for (let t = -1; t < song.duration + 1; t += 0.05) { const x = xAtTime(lay, t); assert.ok(x >= prev - 1e-9, `recul à ${t}`); prev = x; }
  // au moment exact d'une attaque, le point de lecture est sur la colonne de cette note
  for (const e of doc.events.filter((x) => x.attack).slice(0, 40)) assert.ok(Math.abs(xAtTime(lay, e.time) - lay.eventX.get(e.id)) < 0.5, `attaque ${e.id}`);
});

test('mode Attente : la lecture s\'arrête sur l\'accord attendu ; la partition désigne cet accord', () => {
  const song = exSong({ type: 'chords', key: 0, hands: 'R', level: 1 });
  const doc = buildScore(song);
  const ev = new Evaluator(song, { mode: 'wait', hands: ['R'] });
  const step = ev.awaitedStep();
  assert.ok(step && step.pitches.size === 3);
  // le lecteur est retenu à l'instant de l'accord
  assert.equal(ev.gate(step.time - 0.5, step.time + 0.5), step.time);
  const lay = layoutSheet(doc);
  const written = [...step.notes].map((n) => doc.eventOfNote.get(n.id));
  assert.equal(new Set(written).size, 1, 'les trois notes forment un seul accord écrit');
  assert.ok(Math.abs(xAtTime(lay, step.time) - lay.eventX.get(written[0])) < 0.5, 'curseur sur l\'accord');
});

test('mode Jeu, « arrêt puis reprise » : note manquée → lecture retenue ; fausse note refusée ; bonne note → reprise', () => {
  const notes = [0, 1, 2, 3].map((b, i) => ({ pitch: 60 + i * 2, beat: b, beats: 0.9, hand: 'R' }));
  const song = songFromBeats({ title: 't', bpm: 60, timeSignature: [4, 4], notes });
  const ev = new Evaluator(song, { mode: 'play', hands: ['R'], errorBehavior: 'retry', tolerance: { early: 0.15, late: 0.2 } });
  const t0 = song.notes[0].time;
  const events = [];
  ev.on('hold', () => events.push('hold'));
  ev.on('resume', () => events.push('resume'));
  ev.update(t0 + 0.3); // la première note n'a pas été jouée
  assert.deepEqual(events, ['hold']);
  assert.equal(ev.gate(t0 + 0.3, t0 + 0.5), song.notes[0].time, 'lecture retenue sur la note manquée');
  assert.equal(ev.noteOn(65, t0 + 0.3), 'wrong', 'une autre note ne fait pas repartir');
  assert.equal(ev.noteOn(60, t0 + 0.3), 'hit');
  assert.deepEqual(events, ['hold', 'resume']);
  assert.equal(ev.gate(t0 + 0.3, t0 + 0.5), null, 'reprise');
  const s = ev.summary();
  assert.equal(s.misses, 1, 'la note reste comptée manquée (aucun résultat embelli)');
  assert.equal(s.recovered, 1);
  // avec un vrai lecteur : le temps ne dépasse pas la note manquée pendant l'attente
  const sound = { noteOn() {}, noteOff() {}, allOff() {}, setSustain() {} };
  const synth = { ensure() {}, click() {} };
  let now = 0;
  const pl = new Player(sound, synth, { now: () => now });
  pl.load(song);
  const ev2 = new Evaluator(song, { mode: 'play', hands: ['R'], errorBehavior: 'retry' });
  pl.gate = ev2.gate;
  pl.play();
  for (let k = 0; k < 120; k++) { now += 25; pl.update(now); ev2.update(pl.time); }
  assert.ok(ev2.holdStep, 'en attente');
  assert.ok(pl.time < song.notes[1].time, `lecture arrêtée avant la note suivante (${pl.time})`);
  ev2.noteOn(60, pl.time);
  for (let k = 0; k < 80; k++) { now += 25; pl.update(now); }
  assert.ok(pl.time > song.notes[1].time, 'la lecture a repris');
});

test('réglages : mode de lecture et « arrêt puis reprise » acceptés, valeur inconnue refusée', () => {
  assert.equal(DEFAULT_SETTINGS.display.readerView, 'roll', 'les notes qui tombent restent le mode par défaut');
  const ok = validateSettings({ ...DEFAULT_SETTINGS, display: { ...DEFAULT_SETTINGS.display, readerView: 'sheet' }, learning: { ...DEFAULT_SETTINGS.learning, errorBehavior: 'retry' } });
  assert.equal(ok.display.readerView, 'sheet');
  assert.equal(ok.learning.errorBehavior, 'retry');
  const bad = validateSettings({ ...DEFAULT_SETTINGS, display: { ...DEFAULT_SETTINGS.display, readerView: 'autre' } });
  assert.equal(bad.display.readerView, 'roll');
});
