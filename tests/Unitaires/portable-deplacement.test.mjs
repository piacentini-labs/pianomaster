// PianoMaster 2.1.0 — version portable déplacée : chemins recalculés (Core/Services/portable-paths.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { rebasePath, followPortableMove } from '../../src/Core/Services/portable-paths.js';

function base() {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT); CREATE TABLE pieces (id INTEGER PRIMARY KEY, path TEXT, missing INTEGER DEFAULT 0); CREATE TABLE resources (id INTEGER PRIMARY KEY, path TEXT, missing INTEGER DEFAULT 0);');
  return db;
}

test('chemins : seuls les fichiers du dossier de données suivent le déplacement', () => {
  assert.equal(rebasePath('D:\\PM\\Donnees\\Demo\\a.mid', 'D:\\PM\\Donnees', '/media/cle/PM/Donnees'), path.join('/media/cle/PM/Donnees', 'Demo', 'a.mid'));
  assert.equal(rebasePath('d:\\pm\\donnees\\Demo\\a.mid', 'D:\\PM\\Donnees', '/x'), path.join('/x', 'Demo', 'a.mid'), 'Windows : casse ignorée');
  assert.equal(rebasePath('/home/a/PM/Donnees/Demo/a.mid', '/home/a/PM/Donnees/', '/srv/PM/Donnees'), path.join('/srv/PM/Donnees', 'Demo', 'a.mid'));
  assert.equal(rebasePath('/home/a/PM/Donnees-2/a.mid', '/home/a/PM/Donnees', '/x'), null, 'dossier voisin au nom proche');
  assert.equal(rebasePath('/home/a/Musique/a.mid', '/home/a/PM/Donnees', '/x'), null);
  assert.equal(rebasePath('/home/a/PM/Donnees/../secret', '/home/a/PM/Donnees', '/x'), null);
  assert.equal(rebasePath('', '/a', '/b'), null);
});

test('déplacement : base et réglages mis à jour, fichiers extérieurs et absents inchangés', () => {
  const db = base();
  const settings = { saved: 0, save() { this.saved++; }, data: { profiles: { 1: { library: { libraryFolder: '/a/Donnees/Bibliotheque' }, recording: { folder: '/musique' }, backup: { folder: '' } } } } };
  assert.deepEqual(followPortableMove({ sqlite: db, settings, dataDir: '/a/Donnees' }), { moved: false, pieces: 0, resources: 0, settings: 0 }, 'premier démarrage : emplacement mémorisé');
  const add = db.prepare('INSERT INTO pieces (path, missing) VALUES (?, 1)');
  for (const p of ['/a/Donnees/Demo/un.mid', '/a/Donnees/Demo/absent.mid', '/musique/deux.mid']) add.run(p);
  db.prepare('INSERT INTO resources (path) VALUES (?)').run('/a/Donnees/Demo/un.pdf');
  const exists = (p) => !p.includes('absent');
  assert.deepEqual(followPortableMove({ sqlite: db, settings, dataDir: '/b/Donnees', exists }), { moved: true, pieces: 1, resources: 1, settings: 1 });
  assert.deepEqual(db.prepare('SELECT path, missing FROM pieces ORDER BY id').all().map((r) => [r.path, r.missing]), [[path.join('/b/Donnees', 'Demo', 'un.mid'), 0], ['/a/Donnees/Demo/absent.mid', 1], ['/musique/deux.mid', 1]]);
  assert.equal(settings.data.profiles[1].library.libraryFolder, path.join('/b/Donnees', 'Bibliotheque'));
  assert.equal(settings.data.profiles[1].recording.folder, '/musique');
  assert.equal(settings.saved, 1);
  assert.equal(followPortableMove({ sqlite: db, settings, dataDir: '/b/Donnees', exists }).moved, false, 'emplacement inchangé : rien à faire');
});
