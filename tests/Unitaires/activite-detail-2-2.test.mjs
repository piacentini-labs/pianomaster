// PianoMaster 2.2 — Résultats d'activité : détail borné sans exception, identifiants de longueur raisonnable.
// Les détails réels (leçon, performance, preuve de jeu) sont conservés à l'identique. Base TEMPORAIRE uniquement.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { boundDetail, ACTIVITY_ID_MAX, DETAIL_MAX_BYTES } from '../../src/Database/SQLite/sanitize.js';
import { PianoDatabase } from '../../src/Database/SQLite/database.js';
import { gameEvidence } from '../../src/Learning/Progression/evidence.js';

process.removeAllListeners('warning');

const withDb = (fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-activite-'));
  const db = new PianoDatabase(path.join(dir, 'pianomaster.db'));
  try {
    return fn(db, db.listProfiles()[0].id);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

// manche telle que l'interface l'envoie à games:round (pages/games.js)
const round = (extra = {}) => ({ k: 0, round: { prompt: 'Trouvez le sol', fromId: 'detective' }, expected: 'sol', first: 'la', expectedPc: 7, firstPc: 9, attempts: 2, replays: 0, seconds: 3.4, ...extra });

test('détails réels conservés à l\'identique (même objet) : leçon, performance, preuve de jeu', () => {
  const lesson = { prompt: 'Jouez le do central avec le pouce droit', errors: 1, capacity: 'lire' };
  const performance = { accuracy: 92, pieceId: 12, hand: 'both', bpm: 80 };
  const [evidence] = gameEvidence('detective', 2, [round()], { mode: 'partie', seed: 42 });
  for (const d of [lesson, performance, evidence.detail, null]) assert.equal(boundDetail(d), d);
});

test('champ démesuré écarté, champs courts conservés, marqueur « truncated »', () => {
  const d = boundDetail({ competency: 'notes:sol', capacity: 'lire', expected: 'x'.repeat(100000), level: 2 });
  assert.deepEqual(d, { competency: 'notes:sol', capacity: 'lire', level: 2, truncated: true });
});

test('détail global démesuré (milliers de petits champs), tableau énorme ou cycle : réduit à { truncated: true }', () => {
  const many = Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [`k${i}`, 'valeur']));
  assert.deepEqual(boundDetail(many), { truncated: true });
  assert.deepEqual(boundDetail(Array.from({ length: 10000 }, () => 'x')), { truncated: true });
  const cyclic = { a: 1 };
  cyclic.self = cyclic;
  assert.deepEqual(boundDetail(cyclic), { truncated: true });
});

test('base : activity:add avec un détail démesuré enregistré élagué, sans exception', () => {
  withDb((db, pid) => {
    db.addActivityResult(pid, { skill: 'cours-01:lire', activity: 'lecon:cours-01', outcome: 'immediate', correct: true, detail: { prompt: 'p', blob: 'x'.repeat(200000) } });
    const [row] = db.listActivityResults(pid);
    assert.deepEqual(row.detail, { prompt: 'p', truncated: true });
    const stored = db.db.prepare('SELECT length(detail) AS n FROM activity_results').get().n;
    assert.ok(stored <= DETAIL_MAX_BYTES, `détail stocké : ${stored} octets`);
  });
});

test('base : preuve d\'une manche piégée (games:round, « expected » énorme) enregistrée sans exception, compétence conservée', () => {
  withDb((db, pid) => {
    const [ev] = gameEvidence('detective', 2, [round({ expected: 'x'.repeat(100000) })], { mode: 'partie', seed: 1 });
    db.addActivityResult(pid, ev);
    const [row] = db.listActivityResults(pid);
    assert.equal(row.detail.truncated, true);
    assert.equal(row.detail.expected, undefined);
    assert.equal(row.detail.competency, ev.detail.competency);
    assert.equal(row.detail.game, 'detective');
  });
});

test('base : identifiant de compétence, d\'activité ou d\'issue au-delà de 200 caractères refusé ; 200 accepté', () => {
  withDb((db, pid) => {
    const long = 'x'.repeat(ACTIVITY_ID_MAX + 1);
    for (const bad of [{ skill: long, activity: 'a', outcome: 'failed' }, { skill: 's', activity: long, outcome: 'failed' }, { skill: 's', activity: 'a', outcome: long }]) {
      assert.throws(() => db.addActivityResult(pid, bad), /identifiant trop long/);
    }
    db.addActivityResult(pid, { skill: 'x'.repeat(ACTIVITY_ID_MAX), activity: 'a', outcome: 'failed' });
    assert.equal(db.listActivityResults(pid).length, 1);
  });
});
