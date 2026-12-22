// PianoMaster 2.2 — Enregistrement WAV : limite de 4 Go de l'en-tête RIFF (tailles sur 32 bits).
// La limite est réduite par injection pour le test (aucun fichier de 4 Go n'est écrit). Dossier TEMPORAIRE uniquement.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RecordingFile, readWavInfo, wavHeader, WAV_MAX_DATA_BYTES, WAV_LIMIT_MESSAGE } from '../../src/Recording/wav-file.js';

const withDir = (fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-wav-'));
  try { return fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};

test('limite atteinte : écriture jusqu\'à la limite exacte, message clair, en-tête juste, rien au-delà', () => {
  withDir((dir) => {
    const file = path.join(dir, 'seance.wav');
    const rec = new RecordingFile(file, { channels: 2, maxDataBytes: 100 });
    assert.equal(rec.append(Buffer.alloc(60, 1)), 60);
    assert.throws(() => rec.append(Buffer.alloc(60, 2)), (e) => e.message === WAV_LIMIT_MESSAGE);
    assert.equal(readWavInfo(file).dataBytes, 100);
    assert.equal(fs.statSync(file).size, 44 + 100);
    assert.throws(() => rec.append(Buffer.alloc(8, 3)), (e) => e.message === WAV_LIMIT_MESSAGE, 'les blocs suivants sont refusés');
    assert.equal(fs.statSync(file).size, 144, 'aucune donnée écrite au-delà de la taille déclarée');
    const closed = rec.close();
    assert.equal(closed.bytes, 100);
    assert.equal(closed.empty, false);
  });
});

test('limite alignée sur un échantillon complet (4 octets en stéréo 16 bits)', () => {
  withDir((dir) => {
    const rec = new RecordingFile(path.join(dir, 'a.wav'), { channels: 2, maxDataBytes: 103 });
    assert.equal(rec.maxDataBytes, 100);
    rec.close();
  });
});

test('limite par défaut : compatible avec un en-tête 32 bits (aucun débordement à la taille maximale)', () => {
  withDir((dir) => {
    const rec = new RecordingFile(path.join(dir, 'b.wav'), { channels: 2 });
    assert.ok(rec.maxDataBytes <= WAV_MAX_DATA_BYTES && rec.maxDataBytes % 4 === 0);
    assert.ok(36 + rec.maxDataBytes <= 0xffffffff);
    assert.doesNotThrow(() => wavHeader({ dataBytes: rec.maxDataBytes }));
    rec.bytes = rec.maxDataBytes; // en-tête écrit à la taille maximale : plus de RangeError
    assert.doesNotThrow(() => rec.patchHeader());
    rec.bytes = 0;
    rec.close();
  });
});

test('flux déjà encodé (WebM, MP4) : non concerné par la limite WAV', () => {
  withDir((dir) => {
    const rec = new RecordingFile(path.join(dir, 'c.webm'), { kind: 'raw', maxDataBytes: 10 });
    assert.equal(rec.append(Buffer.alloc(50, 1)), 50);
    rec.close();
  });
});
