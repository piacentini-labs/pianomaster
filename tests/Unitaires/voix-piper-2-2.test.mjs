// Voix neuronale locale (Piper) : lancement, délai, erreurs. Un faux programme « piper » écrit un vrai fichier WAV
// (son synthétique, pas une voix) : ce test vérifie la mécanique, pas la qualité de la voix.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { piperStatus, piperSynthesize, PIPER_TEXT_MAX } from '../../src/Core/Services/piper-voice.js';

const FAKE = `#!/usr/bin/env node
const a = process.argv; const out = a[a.indexOf('--output_file') + 1]; const ls = Number(a[a.indexOf('--length_scale') + 1]);
let text = ''; process.stdin.on('data', (d) => { text += d; }); process.stdin.on('end', () => {
  if (text.includes('ECHEC')) { console.error('modèle illisible'); process.exit(3); }
  if (text.includes('LENT')) return setTimeout(() => {}, 5000);
  const sr = 22050, n = Math.round(sr * 0.05 * text.length * ls), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin(i / 10)), 44 + i * 2);
  require('fs').writeFileSync(out, b);
});
`;

export function installFakePiper(dataDir) {
  const dir = path.join(dataDir, 'voix', 'piper');
  fs.mkdirSync(dir, { recursive: true });
  const exe = path.join(dir, 'piper');
  fs.writeFileSync(exe, FAKE, { mode: 0o755 });
  fs.writeFileSync(path.join(dataDir, 'voix', 'fr_FR-essai-medium.onnx'), 'x');
  fs.writeFileSync(path.join(dataDir, 'voix', 'fr_FR-essai-medium.onnx.json'), '{}');
}

const unix = process.platform !== 'win32';

test('Piper absent : signalé, aucune synthèse', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-piper-'));
  try {
    assert.equal(piperStatus(d).available, false);
    await assert.rejects(piperSynthesize(d, 'Bonjour.'), /absent/);
    fs.mkdirSync(path.join(d, 'voix', 'piper'), { recursive: true });
    fs.writeFileSync(path.join(d, 'voix', 'piper', process.platform === 'win32' ? 'piper.exe' : 'piper'), '');
    assert.match(piperStatus(d).reason, /Aucune voix/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('Piper installé : WAV produit, débit transmis, erreurs et délai gérés', { skip: !unix && 'programme d\'essai Unix' }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-piper-'));
  try {
    installFakePiper(d);
    assert.deepEqual(piperStatus(d).voice, 'fr_FR-essai-medium');
    const normal = await piperSynthesize(d, 'Bonjour, je suis votre professeur.');
    const rapide = await piperSynthesize(d, 'Bonjour, je suis votre professeur.', { rate: 1.5 });
    assert.equal(normal.toString('ascii', 0, 4), 'RIFF');
    assert.ok(rapide.length < normal.length, 'débit plus rapide : son plus court');
    await assert.rejects(piperSynthesize(d, 'ECHEC'), /code 3.*modèle illisible/);
    await assert.rejects(piperSynthesize(d, 'LENT', { timeoutMs: 300 }), /délai/);
    await assert.rejects(piperSynthesize(d, '   '), /vide/);
    const long = await piperSynthesize(d, 'a'.repeat(PIPER_TEXT_MAX * 3));
    assert.ok(long.length <= 44 + 2 * Math.round(22050 * 0.05 * PIPER_TEXT_MAX) + 4, 'texte borné');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
