// PianoMaster 2.2 — Ouverture de la base : seule une corruption justifie de mettre le fichier de côté.
// Fichiers TEMPORAIRES uniquement (jamais la base de l'utilisateur).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PianoDatabase, isCorruptionError } from '../../src/Database/SQLite/database.js';

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pm-ouverture-'));
const digest = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

test('fichier qui n\'est pas une base : reconnu comme corruption, contenu intact', () => {
  const dir = tempDir();
  try {
    const file = path.join(dir, 'pianomaster.db');
    fs.writeFileSync(file, 'ceci n\'est pas une base de données SQLite '.repeat(40));
    const before = digest(file);
    let caught = null;
    try { new PianoDatabase(file); } catch (error) { caught = error; }
    assert.ok(caught, 'l\'ouverture doit échouer');
    assert.equal(isCorruptionError(caught), true);
    assert.equal(digest(file), before, 'le fichier n\'a pas été modifié');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('accès impossible (chemin occupé par un dossier) : PAS une corruption, donc pas de mise de côté', () => {
  const dir = tempDir();
  try {
    const file = path.join(dir, 'pianomaster.db');
    fs.mkdirSync(file);
    let caught = null;
    try { new PianoDatabase(file); } catch (error) { caught = error; }
    assert.ok(caught, 'l\'ouverture doit échouer');
    assert.equal(isCorruptionError(caught), false);
    assert.ok(fs.statSync(file).isDirectory(), 'rien n\'a été déplacé ni supprimé');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('isCorruptionError : codes SQLite et messages', () => {
  assert.equal(isCorruptionError({ errcode: 11 }), true);
  assert.equal(isCorruptionError({ errcode: 26 }), true);
  assert.equal(isCorruptionError({ message: 'database disk image is malformed' }), true);
  assert.equal(isCorruptionError({ errcode: 14, message: 'unable to open database file' }), false);
  assert.equal(isCorruptionError({ errcode: 5, message: 'database is locked' }), false);
  assert.equal(isCorruptionError(null), false);
  assert.equal(isCorruptionError(undefined), false);
});
