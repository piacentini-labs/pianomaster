// PianoMaster 1.2 — Maîtrise actuelle distincte de l'historique (registre PM-012, PM-039)
// Lancement : node --test "tests/**/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { itemMastery, pitchMastery, measureMastery, currentHardMeasures, handMastery, recentPerformance, MASTERY_RULES } from '../../src/Learning/Statistics/mastery.js';
import { PianoDatabase, MIGRATIONS, SCHEMA_VERSION } from '../../src/Database/SQLite/database.js';
import { Evaluator } from '../../src/Learning/Evaluation/evaluator.js';
import { songFromBeats } from '../../src/MIDI/Library/midi-writer.js';
import { analyzeErrors } from '../../src/AI/coach.js';

const day = (n) => `2026-10-${String(n).padStart(2, '0')}T10:00:00`;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pianomaster-12-'));

test('maîtrise : une seule réussite (même parfaite) ne suffit pas pour « acquis »', () => {
  const m = itemMastery([{ at: day(1), hits: 10, errors: 0 }]);
  assert.equal(m.status, 'new');
  assert.notEqual(m.status, 'mastered');
});

test('maîtrise : plusieurs réussites confirmées → « acquis », malgré des erreurs anciennes nombreuses', () => {
  const attempts = [
    { at: day(1), hits: 2, errors: 8 }, { at: day(2), hits: 3, errors: 7 }, { at: day(3), hits: 5, errors: 5 },
    { at: day(4), hits: 9, errors: 1 }, { at: day(5), hits: 10, errors: 0 }, { at: day(6), hits: 10, errors: 0 },
  ];
  const m = itemMastery(attempts);
  assert.equal(m.status, 'mastered', JSON.stringify(m));
  assert.equal(m.overcame, true, 'difficulté surmontée détectée');
  // l'historique est intact : les erreurs passées restent comptées
  assert.equal(m.lifetime.errors, 21);
  assert.ok(m.lifetime.accuracy < 0.7, 'précision historique faible, mais la maîtrise actuelle n\'en est pas pénalisée');
});

test('maîtrise : une erreur récente fait redescendre le statut (pas de hausse artificielle)', () => {
  const ok = [{ at: day(1), hits: 10, errors: 0 }, { at: day(2), hits: 10, errors: 0 }, { at: day(3), hits: 10, errors: 0 }];
  assert.equal(itemMastery(ok).status, 'mastered');
  const m = itemMastery([...ok, { at: day(4), hits: 3, errors: 7 }]);
  assert.notEqual(m.status, 'mastered', 'la dernière tentative est un échec');
  assert.ok(m.trend < 0);
});

test('maîtrise : note peu fréquente — conclusion seulement avec assez de notes jouées sur plusieurs séances', () => {
  const two = (d) => ({ at: day(d), hits: 2, errors: 0 });
  assert.notEqual(itemMastery([two(1), two(2)]).status, 'mastered', '4 notes seulement : pas de conclusion');
  assert.equal(itemMastery([two(1), two(2), two(3)]).status, 'mastered', '3 séances réussies, 6 notes : acquis');
});

test('maîtrise : difficulté persistante → « à travailler »', () => {
  const m = itemMastery([{ at: day(1), hits: 2, errors: 6 }, { at: day(2), hits: 3, errors: 6 }, { at: day(3), hits: 3, errors: 5 }]);
  assert.equal(m.status, 'struggling');
  assert.equal(MASTERY_RULES.confirmations, 2);
});

test('maîtrise par note : séances anciennes (sans réussites par note) = historique seulement', () => {
  const sessions = [
    { started_at: day(1), error_pitches: { 64: 9 } }, // version 1.1 : erreurs seulement
    { started_at: day(5), error_pitches: {}, hit_pitches: { 64: 8 } },
    { started_at: day(6), error_pitches: {}, hit_pitches: { 64: 8 } },
  ];
  const mi = pitchMastery(sessions).find((x) => x.pitch === 64);
  assert.equal(mi.historyErrors, 9, 'les erreurs anciennes restent dans l\'historique');
  assert.equal(mi.status, 'mastered', 'mais la note est acquise aujourd\'hui');
  assert.equal(analyzeErrors(sessions).top.length, 0, 'le coach ne la signale plus');
  const legacyOnly = pitchMastery([{ started_at: day(1), error_pitches: { 62: 4 } }]).find((x) => x.pitch === 62);
  assert.equal(legacyOnly.status, 'none', 'aucune maîtrise inventée sans données de réussite');
  assert.equal(analyzeErrors([{ started_at: day(1), error_pitches: { 62: 4 } }]).top[0].pitch, 62);
});

test('maîtrise par mesure et mesures difficiles actuelles (le défaut « jamais effacées » est corrigé)', () => {
  const s = (d, stats) => ({ started_at: day(d), measure_stats: stats });
  const sessions = [
    s(1, { 3: { hits: 1, errors: 6 }, 4: { hits: 8, errors: 0 } }),
    s(2, { 3: { hits: 2, errors: 5 }, 4: { hits: 8, errors: 0 } }),
  ];
  assert.deepEqual(currentHardMeasures(sessions), [3]);
  sessions.push(s(3, { 3: { hits: 8, errors: 0 } }), s(4, { 3: { hits: 8, errors: 0 } }), s(5, { 3: { hits: 9, errors: 0 } }));
  assert.deepEqual(currentHardMeasures(sessions), [], 'mesure 3 réussie plusieurs fois : elle n\'est plus difficile');
  const m3 = measureMastery(sessions).find((x) => x.measure === 3);
  assert.equal(m3.status, 'mastered');
  assert.equal(m3.overcame, true);
  // séances 1.1 : mesures jouées + erreurs par mesure
  const legacy = [{ started_at: day(1), played_measures: [1, 2], errors_by_measure: { 2: 3 } }, { started_at: day(2), played_measures: [1, 2], errors_by_measure: { 2: 2 } }];
  assert.deepEqual(currentHardMeasures(legacy), [2]);
});

test('évaluateur : réussites par note, par main et par mesure enregistrées', () => {
  const song = songFromBeats({ bpm: 60, notes: [{ pitch: 60, beat: 0, beats: 1, hand: 'R' }, { pitch: 48, beat: 0, beats: 1, hand: 'L' }, { pitch: 62, beat: 1, beats: 1, hand: 'R' }] });
  const ev = new Evaluator(song, { mode: 'wait', hands: ['R', 'L'] });
  const t0 = song.notes[0].time;
  ev.noteOn(60, t0);
  ev.noteOn(48, t0);
  ev.noteOn(65, song.notes.find((n) => n.pitch === 62).time); // fausse note
  ev.noteOn(62, song.notes.find((n) => n.pitch === 62).time);
  const sum = ev.summary();
  assert.deepEqual(sum.hit_pitches, { 48: 1, 60: 1, 62: 1 });
  assert.deepEqual(sum.hand_stats, { R: { hits: 2, errors: 1 }, L: { hits: 1, errors: 0 } });
  assert.equal(sum.error_pitches[62], 1, 'l\'erreur est rattachée à la note attendue');
  const m1 = Object.values(sum.measure_stats)[0];
  assert.deepEqual(m1, { hits: 3, errors: 1 });
});

test('maîtrise par main et performance récente / historique', () => {
  const sessions = [1, 2, 3].map((d) => ({ started_at: day(d), mode: 'wait', expected: 20, accuracy: 50 + d * 10, hand_stats: { R: { hits: 9, errors: 1 }, L: { hits: 3, errors: 7 } } }));
  const h = handMastery(sessions);
  assert.equal(h.R.status, 'mastered');
  assert.equal(h.L.status, 'struggling');
  const p = recentPerformance(sessions, 2);
  assert.equal(p.recent, 75);
  assert.equal(p.lifetime, 70);
});

test('migration v2 → version courante : copie de sauvegarde, séances conservées, nouvelles colonnes utilisables', () => {
  const dir = tmp();
  const file = path.join(dir, 'pianomaster.db');
  const raw = new DatabaseSync(file);
  raw.exec(MIGRATIONS[0]);
  raw.exec(MIGRATIONS[1]);
  raw.exec('PRAGMA user_version = 2');
  raw.prepare("INSERT INTO profiles (name, created_at) VALUES ('Élève', '2026-10-01')").run();
  raw.prepare("INSERT INTO sessions (profile_id, title, started_at, hits, error_pitches) VALUES (1, 'Ancienne séance', '2026-10-01T10:00:00', 12, '{\"64\":3}')").run();
  raw.close();
  const db = new PianoDatabase(file);
  try {
    // v3 (1.2) puis v4 (1.3, défis et résultats détaillés) appliquées l'une après l'autre
    assert.ok(SCHEMA_VERSION >= 4);
    assert.equal(db.db.prepare('PRAGMA user_version').get().user_version, SCHEMA_VERSION);
    assert.ok(db.migrationBackup && fs.existsSync(db.migrationBackup), 'copie avant migration');
    const old = db.listSessions(1);
    assert.equal(old.length, 1);
    assert.equal(old[0].title, 'Ancienne séance');
    assert.equal(old[0].hits, 12);
    assert.equal(old[0].hit_pitches, null, 'aucune donnée inventée pour l\'ancienne séance');
    db.saveSession({ profile_id: 1, title: 'Nouvelle', mode: 'wait', hits: 5, hit_pitches: { 64: 5 }, measure_stats: { 1: { hits: 5, errors: 0 } }, hand_stats: { R: { hits: 5, errors: 0 } } });
    const fresh = db.listSessions(1)[0];
    assert.deepEqual(fresh.hit_pitches, { 64: 5 });
    assert.deepEqual(fresh.measure_stats, { 1: { hits: 5, errors: 0 } });
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('progression d\'un morceau : une mesure rejouée sans difficulté quitte la liste des mesures difficiles', () => {
  const db = new PianoDatabase(':memory:');
  try {
    const pid = db.listProfiles()[0].id;
    const piece = db.insertPiece({ path: 'x.mid', file_name: 'x.mid', checksum: 'c1', title: 'Essai' });
    db.saveSession({ profile_id: pid, piece_id: piece, mode: 'wait', accuracy: 60, coverage: 1, hard_measures: [3, 5], played_measures: [1, 2, 3, 4, 5] });
    assert.deepEqual(db.getProgress(pid)[piece].hard_measures, [3, 5]);
    db.saveSession({ profile_id: pid, piece_id: piece, mode: 'wait', accuracy: 90, coverage: 0.5, hard_measures: [], played_measures: [1, 2, 3] });
    assert.deepEqual(db.getProgress(pid)[piece].hard_measures, [5], 'la mesure 3 rejouée sans difficulté sort ; la 5, non rejouée, reste');
  } finally {
    db.close();
  }
});
