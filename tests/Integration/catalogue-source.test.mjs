// PianoMaster 1.3.3 — Morceaux SOURCÉS du catalogue (Mutopia, Burgmüller op. 100 n° 1 à 10) : fichier présent et
// identique à l'original vérifié (SHA-256), contrôle qualité MIDI sans erreur, métadonnées recalculées depuis le
// fichier (aucune valeur inventée), niveau conforme à la règle documentée, provenance consignée au registre, aucun
// doublon, ajout réel à une bibliothèque isolée et rejet propre d'un fichier altéré ou absent.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { SOURCED, SOURCED_LEVEL_RULE } from '../../src/MIDI/Library/sourced-catalog.js';
import { CATALOG, fullCatalog, catalogMidi } from '../../src/MIDI/Library/catalog.js';
import { parseMidi } from '../../src/MIDI/Parser/midi-parser.js';
import { applyHands, musicalFingerprint } from '../../src/MIDI/Library/analysis.js';
import { midiQualityReport } from '../../src/MIDI/Library/midi-quality.js';
import { difficultyProfile, profileSummary, skillsFromProfile } from '../../src/MIDI/Library/difficulty-profile.js';
import { PianoDatabase } from '../../src/Database/SQLite/database.js';
import { LibraryService } from '../../src/Core/Services/library-service.js';
import { validateSettings } from '../../src/Core/Configuration/defaults.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const fileOf = (p) => path.join(ROOT, 'src', 'Resources', 'Catalogue', p.file);
const logger = { info() {}, warn() {}, error() {}, debug() {}, write() {} };

test('fichiers sourcés : présents, identiques à l\'original vérifié, aucune erreur, avertissements = limites documentées', () => {
  // 1.3.3 : 19 pièces ; 1.4 : lot n° 3 (14 pièces faciles : Petit livre d'Anna Magdalena Bach, Mozart K. 2, Schumann)
  assert.equal(SOURCED.length, 33);
  for (const p of SOURCED) {
    const buf = fs.readFileSync(fileOf(p));
    assert.equal(crypto.createHash('sha256').update(buf).digest('hex'), p.sha256, `${p.id} : empreinte`);
    const q = midiQualityReport(buf);
    assert.ok(q.ok, `${p.id} : ${q.errors.join(' ; ')}`);
    assert.deepEqual(q.warnings, p.knownWarnings, `${p.id} : avertissements non documentés : ${q.warnings.join(' ; ')}`);
    assert.ok(q.facts.tracksWithNotes >= 2, `${p.id} : deux portées au moins`);
    assert.ok(q.facts.handNotes.R > 0 && q.facts.handNotes.L > 0, `${p.id} : deux mains`);
    for (const k of ['provenance', 'license', 'limits', 'status', 'checked']) assert.ok(p[k], `${p.id} : ${k}`);
    assert.match(p.license, /domaine public|CC BY-SA/i);
    if (/CC BY-SA/.test(p.license)) assert.match(p.license, new RegExp(p.source.maintainer), `${p.id} : attribution du graveur`);
  }
});

test('métadonnées : recalculées depuis chaque fichier (durée, tempo, mesure, tonalité, notes, étendue, compétences, niveau)', () => {
  for (const p of SOURCED) {
    const buf = fs.readFileSync(fileOf(p));
    const f = midiQualityReport(buf).facts;
    assert.equal(p.duration, f.duration, `${p.id} : durée`);
    assert.equal(p.bpm, f.tempo, `${p.id} : tempo`);
    assert.equal(p.timeSignature.join('/'), f.timeSignature, `${p.id} : mesure`);
    assert.equal(p.key, f.keyEstimated, `${p.id} : tonalité`);
    assert.equal(p.notes, f.notes, `${p.id} : notes`);
    assert.deepEqual(p.range, [f.low, f.high], `${p.id} : étendue`);
    const song = parseMidi(buf);
    applyHands(song);
    const prof = difficultyProfile(song);
    // compétences publiées = compétences mesurées, moins les exclusions documentées (ex. mesure technique sans barres)
    const measured = skillsFromProfile(prof, { key: f.keyEstimated, timeSignature: f.timeSignature });
    for (const x of p.exclude) assert.ok(measured.includes(x) && p.excludeReason, `${p.id} : exclusion « ${x} » non justifiée`);
    assert.deepEqual(p.skills, measured.filter((s) => !p.exclude.includes(s)), `${p.id} : compétences`);
    // 1.4 : la règle tient compte de la polyphonie (paliers « Découverte » et « Débutant » réservés aux pièces à peu de voix)
    assert.equal(p.level, SOURCED_LEVEL_RULE(profileSummary(prof), prof.raw.poly), `${p.id} : niveau (règle documentée)`);
  }
});

test('armure écrite cohérente avec la tonalité annoncée ; identifiants Mutopia attendus (Burgmüller : 202 à 221, non consécutifs)', () => {
  // nombre d'altérations de l'armure (une tonalité et sa relative partagent la même armure)
  const SF = { 'Do majeur': 0, 'La mineur': 0, 'Sol majeur': 1, 'Fa majeur': -1, 'Ré majeur': 2, 'Do mineur': -3, 'Fa mineur': -4, 'Sol mineur': -2, 'Si♭ majeur': -2, 'Mi mineur': 1 };
  for (const p of SOURCED) {
    const ks = midiQualityReport(fs.readFileSync(fileOf(p))).facts.keySignatureWritten;
    // un fichier sans armure écrite n'est admis que si c'est documenté dans sa fiche (et que la tonalité n'en a pas)
    if (!ks) { assert.ok(/pas d'armure/.test(p.limits) && SF[p.key] === 0, `${p.id} : armure absente non documentée`); continue; }
    assert.equal(ks.sf, SF[p.key], `${p.id} : armure du fichier (${ks.sf}) ≠ ${p.key}`);
    assert.match(p.source.url, new RegExp(`id=${p.source.id.split('-').pop()}$`), `${p.id} : page ↔ identifiant`);
  }
  const IDS = [202, 203, 218, 219, 214, 215, 216, 217, 220, 221];
  SOURCED.filter((p) => p.id.startsWith('mut-burgmuller')).forEach((p, i) => {
    assert.equal(p.source.id, `Mutopia-2013/01/12-${IDS[i]}`, p.id);
    assert.match(p.file, new RegExp(`25EF-${String(i + 1).padStart(2, '0')}\\.mid$`));
  });
});

test('lot n° 3 : licences et attributions conformes aux pages vérifiées ; compositeurs du Petit livre non attribués à tort', () => {
  const lot3 = SOURCED.filter((p) => /notebook|mozart-k2|schumann-68-(03|04|06|10|16)/.test(p.id));
  assert.equal(lot3.length, 14);
  for (const p of lot3) {
    if (p.id.includes('schumann')) assert.match(p.license, p.id.endsWith('-03') ? /CC BY-SA 3\.0.*Philippe Hézaine/ : /CC BY-SA 2\.5.*Philippe Hézaine/);
    else assert.match(p.license, /Public Domain/);
    if (p.id.includes('notebook')) assert.match(p.composer, /Anonyme|Petzold/, 'pièces anonymes : jamais présentées comme de Bach');
  }
  // Menuet K. 2 : seule pièce sourcée « Débutant » (biais de la règle 1.3.3 corrigé) ; le choral à 4 voix reste « Facile »
  assert.equal(SOURCED.find((p) => p.id === 'mut-mozart-k2').level, 1);
  assert.equal(SOURCED.find((p) => p.id === 'mut-schumann-68-04').level, 2);
});

test('arrangements et pièces pour débutants : niveau décidé cohérent avec le profil calculé (un niveau d\'écart au plus)', () => {
  for (const p of CATALOG) {
    const song = parseMidi(catalogMidi(p));
    applyHands(song);
    const prof = difficultyProfile(song);
    const computed = SOURCED_LEVEL_RULE(profileSummary(prof), prof.raw.poly);
    assert.ok(Math.abs(p.level - computed) <= 1, `${p.id} : niveau ${p.level}, profil ${computed} (synthèse ${profileSummary(prof)})`);
    const q = midiQualityReport(Buffer.from(catalogMidi(p)));
    assert.ok(q.ok, `${p.id} : ${q.errors.join(' ; ')}`);
  }
});

test('registre de provenance : chaque morceau y figure (identifiant Mutopia, fichier, licence)', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs', 'provenance-catalogue.md'), 'utf8');
  for (const p of SOURCED) {
    assert.ok(doc.includes(p.source.id), `${p.id} : ${p.source.id} absent du registre`);
    assert.ok(doc.includes(p.sha256.slice(0, 16)), `${p.id} : empreinte absente du registre`);
  }
  assert.match(doc, /Public Domain/);
});

test('aucun doublon : identifiants, titres et contenu musical distincts du reste du catalogue', () => {
  const all = fullCatalog();
  assert.equal(new Set(all.map((p) => p.id)).size, all.length);
  assert.equal(new Set(all.map((p) => p.title.toLowerCase())).size, all.length);
  const prints = new Set(CATALOG.map((p) => musicalFingerprint(parseMidi(catalogMidi(p)))));
  for (const p of SOURCED) {
    const fp = musicalFingerprint(parseMidi(fs.readFileSync(fileOf(p))));
    assert.ok(!prints.has(fp), `${p.id} : même musique qu'un autre morceau`);
    prints.add(fp);
  }
});

test('ajout à une bibliothèque isolée : métadonnées, niveau ; fichier altéré ou absent refusé proprement', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianomaster-src-'));
  const db = new PianoDatabase(path.join(dir, 'pm.db'));
  try {
    const lib = new LibraryService({ db, logger, dataDir: dir, getSettings: () => validateSettings({}) });
    const r = await lib.seedCatalog(['mut-burgmuller-100-01', 'mut-burgmuller-100-02']);
    assert.equal(r.added.length, 2);
    assert.equal(r.corrupted.length, 0);
    const candeur = db.getPiece(r.added.find((id) => db.getPiece(id).source === 'catalogue:mut-burgmuller-100-01'));
    assert.match(candeur.composer, /Burgmüller/);
    assert.match(candeur.provenance, /Mutopia-2013\/01\/12-202/);
    assert.match(candeur.license, /Public Domain/);
    assert.equal(candeur.level, 2);
    assert.match(candeur.skills, /Tonalité de Do majeur/);
    // copie dans les données : identique à l'original
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(candeur.path)).digest('hex'), SOURCED[0].sha256);
    // un morceau sous CC BY-SA : licence et attribution conservées dans la fiche
    const rs = await lib.seedCatalog(['mut-schumann-68-01']);
    const melodie = db.getPiece(rs.added[0]);
    assert.match(melodie.license, /CC BY-SA 2\.5/);
    assert.match(melodie.license, /Philippe Hézaine/);
    assert.equal(melodie.level, 2);
    // second ajout : doublon ignoré
    const r2 = await lib.seedCatalog(['mut-burgmuller-100-01']);
    assert.equal(r2.added.length, 0);
    assert.equal(r2.duplicates.length, 1);
    // fichier altéré (empreinte attendue différente) puis fichier absent : refusés avec un motif, rien n'est ajouté
    const p = SOURCED[2];
    const saved = { sha256: p.sha256, file: p.file };
    try {
      p.sha256 = '0'.repeat(64);
      const r3 = await lib.seedCatalog([p.id]);
      assert.equal(r3.added.length, 0);
      assert.match(r3.corrupted[0].reason, /empreinte différente/);
      Object.assign(p, saved, { file: 'Mutopia/absent.mid' });
      const r4 = await lib.seedCatalog([p.id]);
      assert.equal(r4.added.length, 0);
      assert.match(r4.corrupted[0].reason, /absent/);
    } finally { Object.assign(p, saved); }
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('contrôle qualité : fichier non MIDI et fichier tronqué refusés proprement, avec un motif lisible', () => {
  const notMidi = midiQualityReport(Buffer.from('ceci n\'est pas un fichier MIDI'));
  assert.equal(notMidi.ok, false);
  assert.match(notMidi.errors[0], /MIDI/);
  const full = fs.readFileSync(fileOf(SOURCED[0]));
  const cut = midiQualityReport(full.subarray(0, Math.floor(full.length / 2)));
  assert.equal(cut.ok, false);
  assert.ok(cut.errors.some((e) => /tronquée|jamais relâchée/.test(e)), cut.errors.join(' ; '));
  assert.equal(midiQualityReport(Buffer.alloc(0)).ok, false);
});
