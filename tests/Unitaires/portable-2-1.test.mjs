// PianoMaster 2.1.0-beta.3 — mode portable : données à côté du programme (data-dir.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { resolveDataDir } from '../../src/Core/Application/data-dir.js';

const APPDATA = 'C:\\Users\\Test\\AppData\\Roaming';
const CANDIDATE = { version: '2.1.0-beta.3', pianomaster: { channel: 'candidate', dataDirName: 'PianoMaster-Candidate-2.1' } };

test('portable : les données vont dans le dossier voisin du programme, jamais dans %APPDATA%', () => {
  const r = resolveDataDir({ env: {}, appData: APPDATA, pkg: CANDIDATE, portableDir: 'E:\\PM\\Donnees' });
  assert.equal(r.dataDir, path.resolve('E:\\PM\\Donnees'));
  assert.equal(r.portable, true);
  assert.equal(r.personal, false);
  assert.equal(r.refused, false);
});
test('sans portableDir : comportement inchangé', () => {
  const r = resolveDataDir({ env: {}, appData: APPDATA, pkg: CANDIDATE });
  assert.equal(r.dataDir, path.join(APPDATA, 'PianoMaster-Candidate-2.1'));
  assert.equal(r.portable, false);
});
test('PIANOMASTER_HOME garde la priorité (essais automatisés)', () => {
  const r = resolveDataDir({ env: { PIANOMASTER_HOME: 'D:\\essai' }, appData: APPDATA, pkg: CANDIDATE, portableDir: 'E:\\PM\\Donnees' });
  assert.equal(r.dataDir, path.resolve('D:\\essai'));
  assert.equal(r.portable, false);
});
test('portable : un dossier de données désignant le dossier personnel reste refusé pour une candidate', () => {
  const r = resolveDataDir({ env: {}, appData: APPDATA, pkg: CANDIDATE, portableDir: path.join(APPDATA, 'PianoMaster') });
  assert.equal(r.refused, true);
});
