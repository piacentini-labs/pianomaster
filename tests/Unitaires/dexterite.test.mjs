// PianoMaster 1.2 — Dextérité et coordination : régularité, synchronisation des mains, programme (PM-022)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Evaluator } from '../../src/Learning/Evaluation/evaluator.js';
import { songFromBeats } from '../../src/MIDI/Library/midi-writer.js';
import { DEXTERITY, HEALTH_NOTE, dexterityResults } from '../../src/Learning/Exercises/dexterity.js';
import { generateExercise } from '../../src/Learning/Exercises/generator.js';
import { adviceAfterSession } from '../../src/AI/coach.js';

test('régularité et synchronisation des mains mesurées en mode Jeu', () => {
  const notes = [];
  for (let b = 0; b < 8; b++) notes.push({ pitch: 60 + (b % 5), beat: b, beats: 1, hand: 'R' }, { pitch: 48 + (b % 5), beat: b, beats: 1, hand: 'L' });
  const song = songFromBeats({ bpm: 60, notes });
  const ev = new Evaluator(song, { mode: 'play', hands: ['R', 'L'], tolerance: { early: 0.15, late: 0.2 } });
  const byTime = new Map();
  for (const n of song.notes) (byTime.get(n.time) || byTime.set(n.time, []).get(n.time)).push(n);
  let i = 0;
  for (const [t, group] of [...byTime.entries()].sort((a, b) => a[0] - b[0])) {
    const jitter = i++ % 2 ? 0.06 : -0.06; // irrégularité volontaire de ± 60 ms
    for (const n of group) ev.noteOn(n.pitch, t + jitter + (n.hand === 'L' ? 0.05 : 0)); // main gauche 50 ms en retard
  }
  const sum = ev.summary();
  assert.equal(sum.hits, 16);
  assert.ok(Math.abs(sum.hands_sync_ms - 50) < 2, `synchronisation ${sum.hands_sync_ms}`);
  assert.ok(sum.timing_sd_ms > 50 && sum.timing_sd_ms < 70, `régularité ${sum.timing_sd_ms}`);
  const advice = adviceAfterSession({ mode: 'play', hits: 16, wrong: 0, misses: 0, accuracy: 100, hands: 'both', hands_sync_ms: 90, timing_sd_ms: 120, error_types: {} });
  assert.ok(advice.some((a) => a.id === 'sync') && advice.some((a) => a.id === 'regularity'));
});

test('programme de dextérité : progressif, jouable, avec mise en garde sur la douleur', () => {
  assert.equal(DEXTERITY.length, 12);
  for (const d of DEXTERITY) assert.ok(generateExercise(d.spec).notes.length >= 6, d.id); // arpège d'une octave : 7 notes
  assert.match(HEALTH_NOTE, /douleur n'est jamais une étape normale/);
  const r = dexterityResults([{ exercise: { title: DEXTERITY[1].spec.title }, mode: 'play', accuracy: 92, coverage: 1, timing_sd_ms: 40 }]);
  assert.deepEqual(Object.keys(r), ['dx-02']);
  assert.equal(r['dx-02'].passed, true);
  assert.equal(r['dx-02'].regularity, 40);
});
