// PianoMaster 2.2 — Dossier d'installation trop profond pour Windows : détecté avant d'ouvrir une fenêtre vide.
// Mesuré sous Windows 11 : au-delà de 259 caractères, Chromium ne charge plus les modules de l'interface.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { windowsPathTooLong, WINDOWS_MAX_PATH } from '../../src/Core/Application/guards.js';

const source = fileURLToPath(new URL('../../src/', import.meta.url));
const files = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? files(dir, path.join(rel, e.name)) : [path.join(rel, e.name)]));

test('dossier court : aucun chemin trop long', () => {
  assert.equal(windowsPathTooLong('C:\\Programmes\\PianoMaster\\resources\\app', ['UI/MainWindow/app.js', 'Learning/Progression/placement-theory.js']), null);
});

test('limite exacte : 259 caractères acceptés, 260 refusés', () => {
  const rel = 'UI\\x.js';
  const rootFor = (total) => `C:\\${'d'.repeat(total - rel.length - 4)}`;
  assert.equal(windowsPathTooLong(rootFor(WINDOWS_MAX_PATH), [rel]), null);
  const worst = windowsPathTooLong(rootFor(WINDOWS_MAX_PATH + 1), [rel]);
  assert.equal(worst.length, WINDOWS_MAX_PATH + 1);
});

test('chemin le plus long retourné, séparateurs normalisés ; fichiers du catalogue (lus par Node) ignorés', () => {
  const root = `C:/${'p'.repeat(215)}/resources/app/`;
  const worst = windowsPathTooLong(root, ['UI/a.js', 'Learning/Progression/placement-theory.js', 'Resources/Catalogue/Mutopia/tres-long-nom-de-fichier-midi-qui-ne-compte-pas.mid']);
  assert.match(worst, /\\resources\\app\\Learning\\Progression\\placement-theory\.js$/);
  assert.doesNotMatch(worst, /\//);
});

test('sources actuelles : un dossier d\'installation de 160 caractères (OneDrive, double dossier d\'extraction) suffit', () => {
  const rels = files(source);
  const root = `C:\\Users\\${'u'.repeat(160 - 'C:\\Users\\'.length - '\\resources\\app'.length)}\\resources\\app`;
  assert.equal(root.length, 160);
  assert.equal(windowsPathTooLong(root, rels), null, 'un fichier de l\'interface a un chemin relatif trop long : le raccourcir');
});
