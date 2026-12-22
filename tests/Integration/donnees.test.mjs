// Tests d'intégration — Base SQLite, bibliothèque (import réel de fichiers), sauvegardes, configuration
// Tout est fait dans un dossier temporaire : aucune donnée réelle n'est touchée.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PianoDatabase, checkDatabaseFile } from '../../src/Database/SQLite/database.js';
import { LibraryService } from '../../src/Core/Services/library-service.js';
import { BackupService } from '../../src/Database/Backup/backup.js';
import { SettingsStore } from '../../src/Core/Configuration/settings-store.js';
import { validateSettings, applyPatch, DEFAULT_SETTINGS } from '../../src/Core/Configuration/defaults.js';
import { DEMO_PIECES, demoMidi } from '../../src/MIDI/Library/demo-pieces.js';
import { KnowledgeBaseService, isKnowledgeBase } from '../../src/Core/Services/kb-service.js';

process.removeAllListeners('warning');
const logger = { info() {}, warn() {}, error() {}, debug() {}, write() {} };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pianomaster-test-'));

test('configuration : valeurs invalides refusées, bornes, modifications partielles', () => {
  const s = validateSettings({ audio: { volume: 5, instrument: 'kazoo' }, display: { fallSeconds: 'vite' }, interface: { customColors: { '--accent': '#ff0000', 'bad': 'x', '--danger': 'javascript:1' } } });
  assert.equal(s.audio.volume, 1);
  assert.equal(s.audio.instrument, DEFAULT_SETTINGS.audio.instrument);
  assert.equal(s.display.fallSeconds, DEFAULT_SETTINGS.display.fallSeconds);
  assert.deepEqual(s.interface.customColors, { '--accent': '#ff0000' });
  const p = applyPatch(s, { 'learning.mode': 'play', interface: { theme: 'ocean' } });
  assert.equal(p.learning.mode, 'play');
  assert.equal(p.interface.theme, 'ocean');
  assert.equal(p.interface.customColors['--accent'], '#ff0000');
});

test('configuration : fichier corrompu mis de côté, démarrage avec les valeurs par défaut', () => {
  const dir = tmp();
  const file = path.join(dir, 'settings.json');
  fs.writeFileSync(file, '{ ceci n\'est pas du JSON');
  const store = new SettingsStore(file, logger);
  assert.ok(store.recovered);
  assert.equal(store.get().interface.theme, 'nuit');
  store.patch({ 'audio.volume': 0.3 });
  assert.equal(new SettingsStore(file, logger).get().audio.volume, 0.3);
});

test('bibliothèque : import réel (fichiers, doublons, fichier corrompu), progression, statistiques, sauvegarde', async () => {
  const dir = tmp();
  const midiDir = path.join(dir, 'midi', 'sous-dossier');
  fs.mkdirSync(midiDir, { recursive: true });
  DEMO_PIECES.slice(0, 3).forEach((p, i) => fs.writeFileSync(path.join(midiDir, `piece${i}.mid`), demoMidi(p)));
  fs.writeFileSync(path.join(midiDir, 'copie.mid'), demoMidi(DEMO_PIECES[0]));
  fs.writeFileSync(path.join(midiDir, 'faux.mid'), 'pas du midi');
  fs.writeFileSync(path.join(midiDir, 'notes.txt'), 'ignoré');
  const db = new PianoDatabase(path.join(dir, 'pm.db'));
  const settings = validateSettings({});
  const lib = new LibraryService({ db, logger, dataDir: dir, getSettings: () => settings });
  const report = await lib.importPaths([path.join(dir, 'midi')]);
  assert.equal(report.total, 5);
  assert.equal(report.added.length, 3);
  assert.equal(report.duplicates.length, 1);
  assert.equal(report.corrupted.length, 1);

  const profile = db.listProfiles()[0].id;
  const pieces = db.listPieces(profile);
  assert.equal(pieces.length, 3);
  const id = pieces[0].id;
  db.updatePiece(id, { title: 'Nouveau titre', favorite: true, level_manual: 4 });
  assert.equal(db.getPiece(id).title, 'Nouveau titre');
  assert.equal(db.getPiece(id).level, 4);

  const col = db.createCollection('À apprendre');
  db.addToCollection(col, [id]);
  assert.equal(db.listCollections()[0].count, 1);

  db.saveSession({ profile_id: profile, piece_id: id, mode: 'wait', hands: 'both', speed: 1, max_speed: 1, started_at: '2026-10-10T10:00:00', duration: 120, expected: 50, hits: 45, wrong: 5, accuracy: 90, coverage: 1, completed: true, errors_by_measure: { 3: 4 }, error_pitches: { 64: 4 }, hard_measures: [3] });
  db.saveSession({ profile_id: profile, lesson_id: 'dec-1', lesson_goal: 90, mode: 'wait', hands: 'R', started_at: '2026-10-10T11:00:00', duration: 60, expected: 9, hits: 9, accuracy: 100, coverage: 1 });
  const prog = db.getProgress(profile)[id];
  assert.ok(prog.progress > 85 && prog.progress <= 100);
  assert.deepEqual(prog.hard_measures, [3]);
  assert.equal(db.getLessonProgress(profile)['dec-1'].completed, true);
  const sum = db.summary(profile);
  assert.equal(sum.sessionCount, 2);
  assert.equal(sum.days[0].day, '2026-10-10');

  db.softDelete([id]);
  assert.equal(db.listPieces(profile).length, 2);
  db.undelete([id]);
  assert.equal(db.listPieces(profile).length, 3);

  const backups = new BackupService({ db, settingsFile: path.join(dir, 'settings.json'), dataDir: dir, logger, getSettings: () => settings });
  const b = await backups.create('test');
  assert.equal(b.verified, true);
  assert.equal(checkDatabaseFile(path.join(b.path, 'pianomaster.db')), 'ok');
  assert.equal((await backups.list()).length, 1);

  fs.unlinkSync(path.join(midiDir, 'piece1.mid'));
  assert.equal(await lib.checkMissing(), 1);
  db.close();
});

test('base corrompue : le fichier est libéré (pas de verrou Windows) et peut être mis de côté', () => {
  const dir = tmp();
  const file = path.join(dir, 'pm.db');
  fs.writeFileSync(file, 'pas une base SQLite '.repeat(100));
  assert.throws(() => new PianoDatabase(file));
  fs.renameSync(file, `${file}.endommagee`);
  const db = new PianoDatabase(file);
  assert.equal(db.listProfiles().length, 1);
  db.close();
});

test('bibliothèque : démonstration, renommage intelligent, doublons musicaux', async () => {
  const dir = tmp();
  const db = new PianoDatabase(path.join(dir, 'pm.db'));
  const settings = validateSettings({});
  const lib = new LibraryService({ db, logger, dataDir: dir, getSettings: () => settings });
  const r = await lib.seedDemo();
  assert.equal(r.added.length, DEMO_PIECES.length);
  const pieces = db.listPieces(1);
  assert.ok(pieces.every((p) => p.source.startsWith('demo:')));
  const elise = pieces.find((p) => p.title.startsWith('Lettre'));
  assert.equal(elise.composer, 'Beethoven');
  const renamed = await lib.smartRename(elise.id);
  assert.equal(renamed.file_name, 'Beethoven - Lettre à Élise (début).mid');
  assert.ok(fs.existsSync(renamed.path));
  assert.equal(db.duplicateGroups().length, 0);
  db.close();
});

test('Knowledge Base : détection et lecture des fiches œuvres', async () => {
  const dir = tmp();
  const kbRoot = path.join(dir, 'MIDIKnowledgeBase');
  for (const d of ['01-Oeuvres/Oeuvres', '04-Ressources/MIDI/OEU-1', '09-Import/MIDI']) fs.mkdirSync(path.join(kbRoot, d), { recursive: true });
  fs.writeFileSync(path.join(kbRoot, '04-Ressources/MIDI/OEU-1/ode.mid'), demoMidi(DEMO_PIECES[3]));
  fs.writeFileSync(path.join(kbRoot, '01-Oeuvres/Oeuvres/OEU-1.json'), JSON.stringify({ id: 'OEU-1', titre: 'Hymne à la joie', compositeur: 'Ludwig van Beethoven', genre: 'Classique', niveau: 2, ressources: [{ type: 'MIDI', chemin: '04-Ressources/MIDI/OEU-1/ode.mid' }] }));
  assert.ok(isKnowledgeBase(kbRoot));
  const settings = validateSettings({ kb: { path: kbRoot } });
  const kb = new KnowledgeBaseService({ logger, appRoot: dir, getSettings: () => settings });
  const st = await kb.status();
  assert.equal(st.found, true);
  assert.equal(st.works, 1);
  assert.equal(st.midi, 1);
  const db = new PianoDatabase(path.join(dir, 'pm.db'));
  const lib = new LibraryService({ db, logger, dataDir: dir, getSettings: () => settings });
  const r = await kb.importAll(lib);
  assert.equal(r.added.length, 1);
  const p = db.getPiece(r.added[0]);
  assert.equal(p.title, 'Hymne à la joie');
  assert.equal(p.level, 2);
  const target = await kb.sendToInbox(p);
  assert.ok(fs.existsSync(target) && fs.existsSync(`${target}.pianomaster.json`));
  db.close();
});
