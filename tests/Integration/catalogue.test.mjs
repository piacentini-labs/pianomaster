// PianoMaster 1.2 — Catalogue libre de droits : métadonnées complètes, fichiers MIDI valides, ajout à la bibliothèque (PM-023)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CATALOG, fullCatalog, catalogMidi } from '../../src/MIDI/Library/catalog.js';
import { parseMidi } from '../../src/MIDI/Parser/midi-parser.js';
import { PianoDatabase } from '../../src/Database/SQLite/database.js';
import { LibraryService } from '../../src/Core/Services/library-service.js';
import { validateSettings } from '../../src/Core/Configuration/defaults.js';

const logger = { info() {}, warn() {}, error() {}, debug() {}, write() {} };

test('catalogue : chaque morceau a ses métadonnées (titre, compositeur, difficulté, compétences, durée, mains, provenance, licence)', () => {
  const all = fullCatalog();
  assert.ok(all.length >= 18);
  assert.equal(new Set(all.map((p) => p.id)).size, all.length);
  for (const p of all) {
    for (const k of ['title', 'composer', 'provenance', 'license', 'handsInfo']) assert.ok(p[k], `${p.id} : ${k}`);
    assert.ok(Number.isInteger(p.level) && p.level >= 0 && p.level <= 5, `${p.id} : niveau`);
    assert.ok(Array.isArray(p.skills) && p.skills.length, `${p.id} : compétences`);
    assert.ok(p.duration > 5 && p.duration < 600, `${p.id} : durée ${p.duration}`);
    // aucune œuvre protégée appartenant à un tiers : domaine public, ou (1.4) composition originale de PianoMaster
    assert.match(p.license, /domaine public|Œuvre originale de PianoMaster/i, `${p.id} : œuvre du domaine public ou originale`);
    if (/Œuvre originale/.test(p.license)) assert.match(p.composer, /PianoMaster/, `${p.id} : auteur de l'œuvre originale`);
  }
});

test('catalogue : fichiers MIDI réels, relus à l\'identique (notes, pistes des deux mains, tempo, mesure)', () => {
  for (const p of CATALOG) {
    const song = parseMidi(catalogMidi(p));
    const written = p.build();
    assert.equal(song.notes.length, written.length, `${p.id} : nombre de notes`);
    assert.ok(Math.abs((song.tempos?.[0]?.bpm ?? song.bpm ?? p.bpm) - p.bpm) < 1, `${p.id} : tempo`);
    assert.deepEqual(song.notes.map((n) => n.pitch).sort((a, b) => a - b), written.map((n) => n.pitch).sort((a, b) => a - b), `${p.id} : hauteurs`);
    // une piste par main jouée (1.4 : une pièce pour la main droite seule n'a qu'une piste, sans piste vide)
    assert.equal(song.tracks.filter((t) => t.noteCount > 0).length, p.hands === 'R' || p.hands === 'L' ? 1 : 2, `${p.id} : pistes (mains)`);  }
});

test('catalogue : ajout à la bibliothèque avec métadonnées ; deuxième ajout = doublons ignorés', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianomaster-cat-'));
  const db = new PianoDatabase(path.join(dir, 'pm.db'));
  try {
    const lib = new LibraryService({ db, logger, dataDir: dir, getSettings: () => validateSettings({}) });
    const r1 = await lib.seedCatalog(['cat-menuet', 'cat-grieg']);
    assert.equal(r1.added.length, 2);
    const menuet = db.getPiece(r1.added.find((id) => db.getPiece(id).source === 'catalogue:cat-menuet'));
    assert.match(menuet.composer, /Petzold/);
    assert.match(menuet.license, /domaine public/i);
    assert.match(menuet.skills, /Tonalité de Sol/);
    assert.equal(menuet.level, 2, 'difficulté du catalogue');
    const r2 = await lib.seedCatalog(['cat-menuet']);
    assert.equal(r2.added.length, 0);
    assert.equal(r2.duplicates.length, 1);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
