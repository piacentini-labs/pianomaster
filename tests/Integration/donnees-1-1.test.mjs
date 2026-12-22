// Tests d'intégration — version 1.1 : migration contrôlée du schéma (copie préalable), œuvres / versions / ressources /
// annotations / marqueurs, export et restauration de la bibliothèque, fichiers déplacés retrouvés par contenu,
// sauvegardes contrôlées et restauration avec retour arrière. Tout se passe dans un dossier temporaire.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PianoDatabase, MIGRATIONS, SCHEMA_VERSION, resourceKind } from '../../src/Database/SQLite/database.js';
import { LibraryService } from '../../src/Core/Services/library-service.js';
import { BackupService, applyPendingRestore, validateBackup } from '../../src/Database/Backup/backup.js';
import { validateSettings } from '../../src/Core/Configuration/defaults.js';
import { DEMO_PIECES, demoMidi } from '../../src/MIDI/Library/demo-pieces.js';

process.removeAllListeners('warning');
const logger = { info() {}, warn() {}, error() {}, debug() {}, write() {}, critical() {} };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pianomaster-11-'));

test('migration v1 → v2 : copie de l\'ancienne base conservée, données intactes, schéma à jour', () => {
  const dir = tmp();
  const file = path.join(dir, 'pm.db');
  const raw = new DatabaseSync(file);
  raw.exec(MIGRATIONS[0]);
  raw.exec('PRAGMA user_version = 1');
  raw.prepare("INSERT INTO profiles (name, created_at) VALUES ('Élève', '2026-01-01')").run();
  raw.prepare(`INSERT INTO pieces (path, file_name, checksum, title, imported_at, updated_at) VALUES ('C:/x.mid', 'x.mid', 'abc', 'Ancien morceau', '2026-01-01', '2026-01-01')`).run();
  raw.prepare("INSERT INTO sessions (profile_id, started_at, accuracy) VALUES (1, '2026-01-02', 88)").run();
  raw.close();
  const db = new PianoDatabase(file);
  assert.equal(db.db.prepare('PRAGMA user_version').get().user_version, SCHEMA_VERSION);
  assert.ok(db.migrationBackup && fs.existsSync(db.migrationBackup), 'copie avant migration');
  const old = new DatabaseSync(db.migrationBackup, { readOnly: true });
  assert.equal(old.prepare('PRAGMA user_version').get().user_version, 1);
  old.close();
  assert.equal(db.listPieces(1)[0].title, 'Ancien morceau');
  assert.equal(db.listSessions(1)[0].accuracy, 88);
  // les nouvelles colonnes sont utilisables
  db.saveSession({ profile_id: 1, started_at: '2026-01-03', error_types: { pitch: 2 }, played_measures: [1, 2] });
  assert.deepEqual(db.listSessions(1)[0].error_types, { pitch: 2 });
  db.close();
  // réouverture : pas de nouvelle copie (schéma déjà à jour)
  const again = new PianoDatabase(file);
  assert.equal(again.migrationBackup, undefined);
  again.close();
});

test('base v2 relue comme le ferait la version précédente (1.0.1) : compatible (migrations additives)', () => {
  const dir = tmp();
  const db = new PianoDatabase(path.join(dir, 'pm.db'));
  db.close();
  const raw = new DatabaseSync(path.join(dir, 'pm.db'));
  // requêtes de la version 1.0.1 (colonnes explicites) : toujours valides
  raw.prepare(`INSERT INTO sessions (profile_id, piece_id, lesson_id, exercise, title, mode, hands, speed, max_speed, started_at, duration,
    expected, hits, wrong, misses, accuracy, timing_ms, reaction_ms, completed, coverage, errors_by_measure, error_pitches)
    VALUES (1, NULL, NULL, NULL, 't', 'wait', 'R', 1, 1, '2026-01-01', 10, 5, 5, 0, 0, 100, NULL, NULL, 1, 1, '{}', '{}')`).run();
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 1);
  raw.close();
});

test('œuvres, versions, ressources, annotations, marqueurs ; export puis restauration de la bibliothèque', async () => {
  const dir = tmp();
  const midi = path.join(dir, 'midi');
  fs.mkdirSync(midi);
  fs.writeFileSync(path.join(midi, 'a.mid'), demoMidi(DEMO_PIECES[0]));
  fs.writeFileSync(path.join(midi, 'b.mid'), demoMidi(DEMO_PIECES[1]));
  fs.writeFileSync(path.join(dir, 'partition.pdf'), '%PDF-1.4 essai');
  const settings = validateSettings({});
  const db = new PianoDatabase(path.join(dir, 'pm.db'));
  const lib = new LibraryService({ db, logger, dataDir: dir, getSettings: () => settings });
  const rep = await lib.importPaths([midi]);
  const [a, b] = rep.added;
  db.setWork(a, { title: 'Œuvre', composer: 'X', versionLabel: 'original' });
  db.setWork(b, { title: 'œuvre', composer: 'x', versionLabel: 'facile' });
  const w = db.getWork(a);
  assert.equal(w.versions.length, 2, 'même œuvre (casse ignorée)');
  assert.equal(resourceKind('x.MXL'), 'musicxml');
  const rid = await lib.addResource(a, path.join(dir, 'partition.pdf'), 'pdf');
  assert.equal(db.listResources(a)[0].kind, 'pdf');
  assert.ok(db.listResources(a)[0].checksum);
  db.addAnnotation(a, 1, { measure: 3, text: 'pouce sous le 3' });
  db.addMarker(a, { name: 'Refrain', start: 2, end: 6 });
  const cid = db.createCollection('Concert');
  db.addToCollection(cid, [a]);
  db.updatePiece(a, { composer: 'Compositeur exporté', favorite: true });
  const exported = db.exportLibrary();
  assert.equal(exported.format, 'pianomaster-bibliotheque');
  // nouvelle installation : base vide, même fichiers
  const db2 = new PianoDatabase(path.join(dir, 'pm2.db'));
  const lib2 = new LibraryService({ db: db2, logger, dataDir: dir, getSettings: () => settings });
  const r = await lib2.importLibrary(JSON.parse(JSON.stringify(exported)));
  assert.equal(r.imported, 2);
  assert.equal(r.missing.length, 0);
  const pieces = db2.listPieces(1);
  const pa = pieces.find((p) => p.composer === 'Compositeur exporté');
  assert.ok(pa && pa.favorite);
  assert.equal(db2.listResources(pa.id).length, 1);
  assert.equal(db2.listAnnotations(pa.id, 1)[0].text, 'pouce sous le 3');
  assert.equal(db2.listMarkers(pa.id)[0].name, 'Refrain');
  assert.equal(db2.listCollections()[0].name, 'Concert');
  assert.equal(db2.getWork(pa.id).versions.length, 2);
  // deuxième import : aucun doublon d'annotation ni de marqueur
  const again = await lib2.importLibrary(JSON.parse(JSON.stringify(exported)));
  assert.equal(again.annotations + again.markers + again.resources, 0);
  assert.throws(() => db.addAnnotation(a, 1, { text: '  ' }), /vide/);
  db.removeResource(rid);
  assert.ok(fs.existsSync(path.join(dir, 'partition.pdf')), 'retirer une ressource ne supprime jamais le fichier');
  db.close();
  db2.close();
});

test('fichiers déplacés : retrouvés par contenu identique, rien n\'est déplacé ni supprimé', async () => {
  const dir = tmp();
  const src = path.join(dir, 'ancien');
  fs.mkdirSync(src);
  const f = path.join(src, 'morceau.mid');
  fs.writeFileSync(f, demoMidi(DEMO_PIECES[2]));
  const settings = validateSettings({});
  const db = new PianoDatabase(path.join(dir, 'pm.db'));
  const lib = new LibraryService({ db, logger, dataDir: dir, getSettings: () => settings });
  const [id] = (await lib.importPaths([f])).added;
  const moved = path.join(dir, 'rangement', 'piano', 'renommé.mid');
  fs.mkdirSync(path.dirname(moved), { recursive: true });
  fs.renameSync(f, moved);
  fs.writeFileSync(path.join(dir, 'rangement', 'autre.mid'), demoMidi(DEMO_PIECES[3]));
  const r = await lib.locateMissing([path.join(dir, 'rangement')]);
  assert.equal(r.found.length, 1);
  assert.equal(db.getPiece(id).path, moved);
  assert.equal(db.getPiece(id).missing, false);
  assert.ok(fs.existsSync(moved) && fs.existsSync(path.join(dir, 'rangement', 'autre.mid')));
  db.close();
});

test('sauvegardes : contrôle de validité, restauration, retour arrière si la sauvegarde est invalide', async () => {
  const dir = tmp();
  const settingsFile = path.join(dir, 'settings.json');
  fs.writeFileSync(settingsFile, JSON.stringify({ version: 1, profiles: {} }));
  const dbFile = path.join(dir, 'pianomaster.db');
  const db = new PianoDatabase(dbFile);
  db.createCollection('Avant');
  const settings = validateSettings({});
  const backups = new BackupService({ db, settingsFile, dataDir: dir, logger, getSettings: () => settings, appVersion: '1.1.0', schemaVersion: SCHEMA_VERSION });
  const b = await backups.create('test');
  assert.equal(b.verified, true);
  assert.equal(b.app_version, '1.1.0');
  assert.ok(validateBackup(b.path).ok);
  // sauvegarde invalide détectée
  const bad = path.join(dir, 'Sauvegardes', 'sauvegarde-invalide');
  fs.mkdirSync(bad, { recursive: true });
  fs.writeFileSync(path.join(bad, 'pianomaster.db'), 'pas une base');
  assert.equal(validateBackup(bad).ok, false);
  await assert.rejects(() => backups.scheduleRestore(bad), /invalide/);
  // sauvegarde d'une version plus récente refusée
  const newer = path.join(dir, 'Sauvegardes', 'sauvegarde-future');
  fs.cpSync(b.path, newer, { recursive: true });
  fs.writeFileSync(path.join(newer, 'sauvegarde.json'), JSON.stringify({ schema: SCHEMA_VERSION + 5, app_version: '9.0' }));
  await assert.rejects(() => backups.scheduleRestore(newer), /plus récente/);
  // restauration réelle
  db.createCollection('Après');
  await backups.scheduleRestore(b.path);
  db.close();
  assert.equal(applyPendingRestore(dir, dbFile, settingsFile, logger), true);
  const restored = new PianoDatabase(dbFile);
  assert.deepEqual(restored.listCollections().map((c) => c.name), ['Avant']);
  restored.close();
  assert.ok(fs.readdirSync(dir).some((n) => n.startsWith('pianomaster.db.avant-restauration-')), 'ancienne base mise de côté, pas supprimée');
  // restauration programmée vers une sauvegarde devenue invalide : la base actuelle reste en place
  fs.writeFileSync(path.join(dir, 'restauration-en-attente.json'), JSON.stringify({ from: bad }));
  assert.equal(applyPendingRestore(dir, dbFile, settingsFile, logger), false);
  const still = new PianoDatabase(dbFile);
  assert.deepEqual(still.listCollections().map((c) => c.name), ['Avant']);
  still.close();
});
