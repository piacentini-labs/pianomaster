// PianoMaster 2.2 — Schéma plus récent que l'application : refus sans modification des données.
// Base TEMPORAIRE créée pour le test (jamais la base de l'utilisateur).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PianoDatabase, MIGRATIONS } from '../../src/Database/SQLite/database.js';

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pm-schema-'));

test('base créée par une version plus récente : refusée, données et version intactes', () => {
  const dir = tempDir();
  try {
    const file = path.join(dir, 'pianomaster.db');
    const future = MIGRATIONS.length + 1;
    const setup = new DatabaseSync(file);
    setup.exec(`CREATE TABLE marqueur (x INTEGER); INSERT INTO marqueur VALUES (42); PRAGMA user_version = ${future};`);
    setup.close();

    let caught = null;
    try { new PianoDatabase(file); } catch (error) { caught = error; }
    assert.ok(caught, 'l\'ouverture doit échouer');
    assert.equal(caught.code, 'SCHEMA_TOO_NEW');

    const check = new DatabaseSync(file);
    assert.equal(check.prepare('PRAGMA user_version').get().user_version, future, 'version inchangée');
    assert.equal(check.prepare('SELECT x FROM marqueur').get().x, 42, 'donnée inchangée');
    assert.equal(check.prepare("SELECT name FROM sqlite_master WHERE name = 'profiles'").get(), undefined, 'aucune migration appliquée');
    check.close();
    assert.deepEqual(fs.readdirSync(dir).filter((f) => f.includes('avant-migration')), [], 'aucune copie de migration créée');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('base créée par une version plus récente : fichier identique octet pour octet (aucune écriture, même d\'en-tête)', () => {
  const dir = tempDir();
  try {
    const file = path.join(dir, 'pianomaster.db');
    const setup = new DatabaseSync(file);
    // mode de journal par défaut (pas WAL) : passer en WAL réécrirait l'en-tête du fichier
    setup.exec(`CREATE TABLE marqueur (x INTEGER); INSERT INTO marqueur VALUES (42); PRAGMA user_version = ${MIGRATIONS.length + 1};`);
    setup.close();
    const sha = () => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    const before = sha();
    assert.throws(() => new PianoDatabase(file), (e) => e.code === 'SCHEMA_TOO_NEW');
    assert.equal(sha(), before);
    assert.deepEqual(fs.readdirSync(dir), ['pianomaster.db'], 'aucun fichier créé à côté');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('base du schéma courant : ouverte normalement (non-régression)', () => {
  const dir = tempDir();
  try {
    const db = new PianoDatabase(path.join(dir, 'pianomaster.db'));
    assert.equal(db.db.prepare('PRAGMA user_version').get().user_version, MIGRATIONS.length);
    db.close();
    const reopened = new PianoDatabase(path.join(dir, 'pianomaster.db'));
    assert.equal(reopened.db.prepare('PRAGMA user_version').get().user_version, MIGRATIONS.length);
    reopened.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
