// PianoMaster 2.2 — Noms de fichiers d'enregistrement : sûrs sous Windows, jamais d'écrasement.
// Dossier TEMPORAIRE uniquement.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { uniqueFile } from '../../src/Recording/wav-file.js';

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pm-noms-'));

test('nom réservé Windows : préfixé, jamais « CON.wav »', () => {
  const dir = tempDir();
  try {
    // COM¹ à LPT³ (chiffres en exposant) : réservés aussi ; mesuré sur Windows 11 (fichier créé par Node, illisible par PowerShell)
    for (const name of ['CON', 'nul', 'COM1', 'lpt9', 'COM¹', 'com²', 'COM³', 'LPT¹', 'LPT²', 'lpt³']) {
      assert.equal(path.basename(uniqueFile(dir, name, '.wav')).toLowerCase(), `_${name}.wav`.toLowerCase(), name);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('points et espaces finaux retirés ; caractères interdits remplacés', () => {
  const dir = tempDir();
  try {
    assert.equal(path.basename(uniqueFile(dir, 'Gnossienne. ', '.wav')), 'Gnossienne.wav');
    assert.equal(path.basename(uniqueFile(dir, 'a/b:c*d', '.wav')), 'a b c d.wav');
    assert.equal(path.basename(uniqueFile(dir, '...', '.wav')), 'Enregistrement.wav');
    assert.equal(path.basename(uniqueFile(dir, '', '.wav')), 'Enregistrement.wav');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('un fichier existant n\'est jamais écrasé : suffixe numéroté', () => {
  const dir = tempDir();
  try {
    fs.writeFileSync(path.join(dir, 'Séance.wav'), 'existant');
    assert.equal(path.basename(uniqueFile(dir, 'Séance', '.wav')), 'Séance (2).wav');
    assert.equal(fs.readFileSync(path.join(dir, 'Séance.wav'), 'utf8'), 'existant');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
