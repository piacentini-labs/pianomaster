// PianoMaster 2.2 — Garde-fous de sécurité : ouverture de dossiers (IPC app:openPath), débogage distant,
// garde du dossier personnel sous un chemin de style Windows. Fonctions pures : aucun accès réel au disque.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { resolveOpenTarget, remoteDebugPort } from '../../src/Core/Application/guards.js';
import { resolveDataDir } from '../../src/Core/Application/data-dir.js';

const roots = {
  data: path.resolve('/pm/data'),
  logs: path.resolve('/pm/data/Journaux'),
  backups: path.resolve('/pm/data/Sauvegardes'),
  recordings: path.resolve('/pm/Musique/PianoMaster'),
};
const dirs = new Set(Object.values(roots));
const isDir = (p) => dirs.has(path.resolve(p));
const isFile = () => false;

test('ouverture : les mots-clés ouvrent les dossiers de l\'application', () => {
  assert.equal(resolveOpenTarget('data', roots, isDir), roots.data);
  assert.equal(resolveOpenTarget('logs', roots, isDir), roots.logs);
  assert.equal(resolveOpenTarget('backups', roots, isDir), roots.backups);
});

test('ouverture : un mot-clé sans dossier correspondant ou inconnu est refusé', () => {
  assert.equal(resolveOpenTarget('logs', { data: roots.data }, isDir), null);
  assert.equal(resolveOpenTarget('exe', roots, isDir), null);
  assert.equal(resolveOpenTarget('', roots, isDir), null);
  assert.equal(resolveOpenTarget(undefined, roots, isDir), null);
  assert.equal(resolveOpenTarget({ path: roots.data }, roots, isDir), null);
});

test('ouverture : un dossier de sauvegarde ou d\'enregistrement est accepté', () => {
  const backup = path.join(roots.backups, 'sauvegarde-2026-10-30');
  dirs.add(path.resolve(backup));
  assert.equal(resolveOpenTarget(backup, roots, isDir), path.resolve(backup));
  assert.equal(resolveOpenTarget(roots.recordings, roots, isDir), roots.recordings);
  dirs.delete(path.resolve(backup));
});

test('ouverture : un chemin hors des dossiers de l\'application est refusé, même s\'il est un dossier', () => {
  const outside = path.resolve('/etc');
  dirs.add(outside);
  assert.equal(resolveOpenTarget(outside, roots, isDir), null);
  dirs.delete(outside);
});

test('ouverture : parcours de répertoires et préfixe trompeur refusés', () => {
  assert.equal(resolveOpenTarget(path.join(roots.data, '..', '..', 'etc'), roots, isDir), null);
  const sibling = roots.data + '-autre';
  dirs.add(path.resolve(sibling));
  assert.equal(resolveOpenTarget(sibling, roots, isDir), null);
  dirs.delete(path.resolve(sibling));
});

test('ouverture : un fichier (exécutable compris) n\'est jamais ouvert, même dans un dossier autorisé', () => {
  const exe = path.join(roots.recordings, 'lancer.exe');
  assert.equal(resolveOpenTarget(exe, roots, isFile), null);
  assert.equal(resolveOpenTarget(roots.data, roots, isFile), null);
});

test('ouverture : un chemin relatif est refusé', () => {
  assert.equal(resolveOpenTarget('Journaux', roots, isDir), null);
  assert.equal(resolveOpenTarget('./data', roots, isDir), null);
});

test('débogage distant : fermé sans le drapeau explicite, même avec un port', () => {
  assert.equal(remoteDebugPort({ PIANOMASTER_CDP_PORT: '9444' }), null);
  assert.equal(remoteDebugPort({ PIANOMASTER_CDP_PORT: '9444', PIANOMASTER_ALLOW_REMOTE_DEBUG: '0' }), null);
  assert.equal(remoteDebugPort({}), null);
});

test('débogage distant : ouvert uniquement avec le drapeau et un port valide', () => {
  assert.equal(remoteDebugPort({ PIANOMASTER_ALLOW_REMOTE_DEBUG: '1', PIANOMASTER_CDP_PORT: '9444' }), 9444);
  assert.equal(remoteDebugPort({ PIANOMASTER_ALLOW_REMOTE_DEBUG: '1', PIANOMASTER_CDP_PORT: 'abc' }), null);
  assert.equal(remoteDebugPort({ PIANOMASTER_ALLOW_REMOTE_DEBUG: '1', PIANOMASTER_CDP_PORT: '80' }), null);
  assert.equal(remoteDebugPort({ PIANOMASTER_ALLOW_REMOTE_DEBUG: '1', PIANOMASTER_CDP_PORT: '70000' }), null);
  assert.equal(remoteDebugPort({ PIANOMASTER_ALLOW_REMOTE_DEBUG: '1', PIANOMASTER_CDP_PORT: '' }), null);
});

test('garde du dossier personnel : un chemin au style Windows est refusé pour la version candidate', () => {
  const candidate = { version: '2.2.0-beta.1', pianomaster: { channel: 'candidate', dataDirName: 'PianoMaster-Candidate-2.2' } };
  const appData = 'C:\\Users\\Essai\\AppData\\Roaming';
  for (const home of [`${appData}\\PianoMaster`, `${appData.toUpperCase()}\\PIANOMASTER\\`, `${appData}/pianomaster`]) {
    assert.equal(resolveDataDir({ env: { PIANOMASTER_HOME: home }, appData, pkg: candidate }).refused, true, home);
  }
});
