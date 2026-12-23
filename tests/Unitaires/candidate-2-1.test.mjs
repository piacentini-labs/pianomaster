// PianoMaster 2.1 — Protection des données personnelles par une version candidate (Core/Application/data-dir.js)
// et cohérence du package.json de la candidate.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveDataDir } from '../../src/Core/Application/data-dir.js';

const APPDATA = 'C:\\Users\\Essai\\AppData\\Roaming';
const CANDIDATE = { version: '2.1.0-beta.1', pianomaster: { channel: 'candidate', dataDirName: 'PianoMaster-Candidate-2.1' } };
const STABLE = { version: '1.5.1' };

test('version stable : dossier personnel par défaut, PIANOMASTER_HOME respecté', () => {
  assert.equal(resolveDataDir({ env: {}, appData: APPDATA, pkg: STABLE }).dataDir, path.join(APPDATA, 'PianoMaster'));
  const r = resolveDataDir({ env: { PIANOMASTER_HOME: 'D:\\essai' }, appData: APPDATA, pkg: STABLE });
  assert.equal(r.dataDir, path.resolve('D:\\essai'));
  assert.equal(r.refused, false);
});

test('version candidate : jamais le dossier personnel', () => {
  const r = resolveDataDir({ env: {}, appData: APPDATA, pkg: CANDIDATE });
  assert.equal(r.dataDir, path.join(APPDATA, 'PianoMaster-Candidate-2.1'));
  assert.equal(r.personal, false);
  assert.equal(r.refused, false);
  // dossier d'essai explicite : accepté
  assert.equal(resolveDataDir({ env: { PIANOMASTER_HOME: 'D:\\essai' }, appData: APPDATA, pkg: CANDIDATE }).refused, false);
  // dossier personnel désigné (même avec une autre casse ou une barre finale) : démarrage refusé
  for (const home of [path.join(APPDATA, 'PianoMaster'), `${APPDATA.toUpperCase()}\\PIANOMASTER\\`]) {
    const x = resolveDataDir({ env: { PIANOMASTER_HOME: home }, appData: APPDATA, pkg: CANDIDATE });
    assert.equal(x.refused, true, home);
  }
  // candidate sans nom de dossier : un dossier propre à la version, jamais le dossier personnel
  assert.match(resolveDataDir({ env: {}, appData: APPDATA, pkg: { version: '9.9.9', pianomaster: { channel: 'candidate' } } }).dataDir, /PianoMaster-Candidate-9\.9\.9$/);
});

test('version en développement (-dev) : son propre dossier, dossier personnel refusé', () => {
  const DEV = { version: '2.2.0-dev' };
  const r = resolveDataDir({ env: {}, appData: APPDATA, pkg: DEV });
  assert.equal(r.dataDir, path.join(APPDATA, 'PianoMaster-dev'));
  assert.deepEqual([r.personal, r.refused, r.candidate], [false, false, false]);
  assert.equal(resolveDataDir({ env: { PIANOMASTER_HOME: path.join(APPDATA, 'PianoMaster') }, appData: APPDATA, pkg: DEV }).refused, true);
  assert.equal(resolveDataDir({ env: {}, appData: APPDATA, pkg: { version: '2.2.0' } }).personal, true);
});

test('package.json des sources : candidate déclarée, version de pré-publication, dossier d\'essai séparé', () => {
  const pkg = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../../src/package.json', import.meta.url)), 'utf8'));
  // tant que les sources sont une candidate, elles ne peuvent pas ouvrir les données personnelles
  if (pkg.pianomaster?.channel === 'candidate') {
    assert.match(pkg.version, /-/, 'une candidate porte un numéro de pré-publication (ex. 2.1.0-beta.1)');
    assert.notEqual(pkg.pianomaster.dataDirName, 'PianoMaster');
  }
  assert.equal(pkg.main, 'Core/Application/main.js');
  assert.ok(fs.existsSync(fileURLToPath(new URL(`../../src/${pkg.main}`, import.meta.url))));
});
