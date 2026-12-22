// Tests unitaires — Moteur pédagogique (évaluation, exercices, parcours, coach, statistiques) et lecteur

import test from 'node:test';
import assert from 'node:assert/strict';
import { songFromBeats } from '../../src/MIDI/Library/midi-writer.js';
import { Evaluator } from '../../src/Learning/Evaluation/evaluator.js';
import { EXERCISE_TYPES, generateExercise } from '../../src/Learning/Exercises/generator.js';
import { PATH, allLessons, nextLesson, earnedBadges } from '../../src/Learning/Progression/path.js';
import { streaks, lastDays } from '../../src/Learning/Statistics/stats.js';
import { recommendations, hardMeasures } from '../../src/AI/coach.js';
import { Player } from '../../src/MIDI/Player/player.js';
import { DEMO_PIECES } from '../../src/MIDI/Library/demo-pieces.js';

const simple = () => songFromBeats({ title: 't', bpm: 60, notes: [
  { pitch: 60, beat: 1, beats: 1, hand: 'R' },
  { pitch: 64, beat: 2, beats: 1, hand: 'R' }, { pitch: 67, beat: 2, beats: 1, hand: 'R' },
  { pitch: 48, beat: 3, beats: 1, hand: 'L' },
] });

test('mode attente : le temps est retenu jusqu\'à la bonne note, accords complets exigés', () => {
  const song = simple();
  const ev = new Evaluator(song, { mode: 'wait', hands: ['R'] });
  ev.reset(0);
  assert.equal(ev.gate(0.5, 1.2), 1);
  assert.equal(ev.noteOn(62, 1), 'wrong');
  assert.equal(ev.noteOn(60, 1), 'hit');
  assert.equal(ev.gate(1, 2.5), 2);
  assert.equal(ev.noteOn(64, 2), 'hit');
  assert.equal(ev.gate(2, 2.5), 2, 'accord incomplet : toujours en attente');
  ev.noteOn(67, 2);
  assert.equal(ev.gate(2, 2.5), null);
  const s = ev.summary();
  assert.equal(s.hits, 3);
  assert.equal(s.wrong, 1);
  assert.equal(Math.round(s.accuracy), 75);
  assert.equal(s.errors_by_measure[1], 1);
});

test('mode jeu : notes justes, manquées, fausses et tolérance', () => {
  const song = simple();
  const ev = new Evaluator(song, { mode: 'play', hands: ['R', 'L'], tolerance: { early: 0.15, late: 0.2 } });
  ev.reset(0);
  assert.equal(ev.noteOn(60, 1.1), 'hit');
  assert.equal(ev.noteOn(64, 2.5), 'wrong', 'trop tard');
  ev.update(3.1);
  const s = ev.summary();
  assert.equal(s.hits, 1);
  assert.equal(s.misses, 2, 'Mi et Sol manqués');
  ev.update(4.5);
  assert.equal(ev.summary().misses, 3);
});

test('retour intelligent : événement « stuck » après N erreurs', () => {
  const ev = new Evaluator(simple(), { mode: 'wait', hands: ['R'], errorBehavior: 'rewind', rewindAfter: 2 });
  ev.reset(0);
  let stuck = 0;
  ev.on('stuck', () => stuck++);
  ev.noteOn(70, 1);
  ev.noteOn(71, 1);
  assert.equal(stuck, 1);
});

test('exercices : chaque type produit des notes jouables, de façon reproductible', () => {
  for (const t of EXERCISE_TYPES) {
    for (const hands of ['R', 'L', 'both']) {
      const ex = generateExercise({ type: t.id, key: 7, hands, seed: 5, level: 2 });
      assert.ok(ex.notes.length >= 5, `${t.id}/${hands}`);
      assert.ok(ex.notes.every((n) => n.pitch >= 21 && n.pitch <= 108), `${t.id} dans l'étendue du piano`);
      const song = songFromBeats(ex);
      assert.equal(song.notes.length, ex.notes.length, `${t.id} : aucune note perdue`);
    }
  }
  const a = generateExercise({ type: 'reading', seed: 42 });
  const b = generateExercise({ type: 'reading', seed: 42 });
  assert.deepEqual(a.notes.map((n) => n.pitch), b.notes.map((n) => n.pitch));
  const scale = generateExercise({ type: 'scale', key: 0, scale: 'major', hands: 'R' });
  assert.deepEqual(scale.notes.map((n) => n.finger), [1, 2, 3, 1, 2, 3, 4, 5, 4, 3, 2, 1, 3, 2, 1]);
});

test('parcours : leçons uniques, morceaux existants, prochaine leçon', () => {
  const lessons = allLessons();
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length);
  for (const l of lessons.filter((x) => x.kind === 'piece')) assert.ok(DEMO_PIECES.some((d) => d.id === l.demoId), l.id);
  assert.equal(nextLesson({}).id, PATH[0].lessons[0].id);
  assert.equal(nextLesson({ 'dec-1': { completed: true } }).id, 'dec-2');
  const badges = earnedBadges({ sessionCount: 3, bestStreak: 7, perfectSession: true, maxDayMinutes: 61, masteredPieces: 1, stagesCompleted: 0, fullSpeedHard: false });
  assert.ok(badges.has('serie-7') && badges.has('marathon') && !badges.has('serie-30'));
});

test('statistiques : séries de jours', () => {
  assert.deepEqual(streaks(['2026-10-08', '2026-10-09', '2026-10-10'], '2026-10-10'), { current: 3, best: 3 });
  assert.deepEqual(streaks(['2026-10-01', '2026-10-02', '2026-10-09'], '2026-10-10'), { current: 1, best: 2 });
  assert.equal(streaks([], '2026-10-10').current, 0);
  const days = lastDays([{ day: '2026-10-10', seconds: 600, sessions: 2 }], 7, '2026-10-10');
  assert.equal(days.length, 7);
  assert.equal(days[6].seconds, 600);
});

test('coach : recommandations et passages difficiles', () => {
  const pieces = [{ id: 1, title: 'A', level: 1 }, { id: 2, title: 'B', level: 2 }];
  const progress = { 1: { progress: 40, hard_measures: [3, 4], last_session_at: '2026-10-10T10:00:00' } };
  const sessions = [{ accuracy: 60, speed: 1, expected: 40, error_pitches: { 61: 5, 63: 4, 66: 3 } }];
  const r = recommendations({ pieces, progress, lessonProgress: {}, sessions, summary: { streak: 3 } });
  assert.equal(r.cards[0].kind, 'resume');
  assert.ok(r.cards.some((c) => c.kind === 'lesson'));
  assert.ok(r.cards.some((c) => c.title.includes('touches noires')));
  assert.deepEqual(hardMeasures({ 1: 1, 3: 4, 7: 2 }), [3, 7]);
});

test('lecteur : une seconde d\'amorce avant la première note, même si elle est à 0 s', () => {
  const sound = { noteOn() {}, noteOff() {}, allOff() {}, setSustain() {} };
  const player = new Player(sound, { ensure() {}, click() {} });
  const song = songFromBeats({ title: 't', bpm: 60, notes: [{ pitch: 60, beat: 0, beats: 1, hand: 'R' }] });
  player.load(song);
  assert.equal(player.time, -1);
  const ev = new Evaluator(song, { mode: 'play', hands: ['R'] });
  ev.reset(player.time);
  ev.update(-0.5);
  assert.equal(ev.summary().misses, 0, 'aucune note manquée pendant l\'amorce');
  assert.equal(ev.noteOn(60, 0.05), 'hit');
});

test('lecteur : avance, déclenche les notes, respecte la limite du mode attente et la boucle', () => {
  const played = [];
  const sound = { noteOn: (p) => played.push(p), noteOff() {}, allOff() {}, setSustain() {} };
  const synth = { ensure() {}, click() {} };
  const player = new Player(sound, synth);
  const song = simple();
  player.load(song);
  player.seek(0);
  player.play();
  let now = player.last;
  const step = (sec) => { now += sec * 1000; player.update(now); };
  for (let i = 0; i < 15; i++) step(0.1);
  assert.deepEqual(played, [60]);
  const ev = new Evaluator(song, { mode: 'wait', hands: ['R'] });
  ev.reset(player.time);
  player.gate = ev.gate;
  for (let i = 0; i < 10; i++) step(0.1);
  assert.ok(Math.abs(player.time - 2) < 1e-9, 'retenu sur l\'accord');
  player.gate = null;
  player.setLoop(0.5, 2.6);
  let loops = 0;
  player.on('loop', () => loops++);
  for (let i = 0; i < 10; i++) step(0.1);
  assert.equal(loops, 1);
  assert.ok(player.time < 2.6);
});
