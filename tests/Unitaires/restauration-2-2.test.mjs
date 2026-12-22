// PianoMaster 2.2 — Restauration programmée (applyPendingRestore) sur fichiers TEMPORAIRES.
// Succès : la base est remplacée, l'ancienne est mise de côté (jamais supprimée).
// Échec : une sauvegarde invalide ne modifie ni la base ni les données.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { applyPendingRestore } from '../../src/Database/Backup/backup.js';

const logger = { info() {}, warn() {}, error() {}, critical() {}, debug() {} };

const makeDb = (file, value) => {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE marqueur (v TEXT); INSERT INTO marqueur VALUES ('${value}');`);
  db.close();
};
const readMarker = (file) => {
  const db = new DatabaseSync(file);
  const v = db.prepare('SELECT v FROM marqueur').get().v;
  db.close();
  return v;
};

const setup = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-restore-'));
  const dataDir = path.join(dir, 'data');
  const backupDir = path.join(dir, 'sauvegarde-test');
  fs.mkdirSync(dataDir);
  fs.mkdirSync(backupDir);
  const dbFile = path.join(dataDir, 'pianomaster.db');
  const settingsFile = path.join(dataDir, 'settings.json');
  makeDb(dbFile, 'ancienne');
  fs.writeFileSync(settingsFile, '{"ancien":true}');
  return { dir, dataDir, backupDir, dbFile, settingsFile, marker: path.join(dataDir, 'restauration-en-attente.json') };
};

test('restauration réussie : base remplacée, ancienne base mise de côté, marqueur retiré', () => {
  const s = setup();
  try {
    makeDb(path.join(s.backupDir, 'pianomaster.db'), 'sauvegarde');
    fs.writeFileSync(path.join(s.backupDir, 'settings.json'), '{"ancien":false}');
    fs.writeFileSync(s.marker, JSON.stringify({ from: s.backupDir }));

    assert.equal(applyPendingRestore(s.dataDir, s.dbFile, s.settingsFile, logger), true);
    assert.equal(readMarker(s.dbFile), 'sauvegarde');
    assert.equal(JSON.parse(fs.readFileSync(s.settingsFile, 'utf8')).ancien, false);
    const aside = fs.readdirSync(s.dataDir).filter((f) => f.includes('avant-restauration'));
    assert.equal(aside.length, 1, 'l\'ancienne base est conservée');
    assert.equal(readMarker(path.join(s.dataDir, aside[0])), 'ancienne');
    assert.equal(fs.existsSync(s.marker), false);
  } finally {
    fs.rmSync(s.dir, { recursive: true, force: true });
  }
});

test('sauvegarde invalide : rien n\'est modifié, la base d\'origine reste en place', () => {
  const s = setup();
  try {
    fs.writeFileSync(path.join(s.backupDir, 'pianomaster.db'), 'pas une base '.repeat(50));
    fs.writeFileSync(s.marker, JSON.stringify({ from: s.backupDir }));

    assert.equal(applyPendingRestore(s.dataDir, s.dbFile, s.settingsFile, logger), false);
    assert.equal(readMarker(s.dbFile), 'ancienne', 'la base d\'origine est intacte');
    assert.equal(JSON.parse(fs.readFileSync(s.settingsFile, 'utf8')).ancien, true, 'les paramètres sont intacts');
    assert.equal(fs.readdirSync(s.dataDir).filter((f) => f.includes('avant-restauration')).length, 0, 'aucune mise de côté');
  } finally {
    fs.rmSync(s.dir, { recursive: true, force: true });
  }
});
