// PianoMaster 2.2 — Validation des données reçues de l'interface avant écriture en base (sanitize.js).
// Règle vérifiée ici : les valeurs que l'application produit réellement sont conservées À L'IDENTIQUE ; seules les
// valeurs invalides ou malveillantes sont refusées ou ramenées à la valeur par défaut existante.
// Base TEMPORAIRE uniquement.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  toNumber, normalizeGameResult, normalizeComposition, normalizeAnnotationPosition, normalizeColor, normalizeAvatar,
} from '../../src/Database/SQLite/sanitize.js';
import { PianoDatabase } from '../../src/Database/SQLite/database.js';
import { unlockedLevel } from '../../src/Learning/Games/games.js';

const withDb = (fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-validation-'));
  const db = new PianoDatabase(path.join(dir, 'pianomaster.db'));
  try {
    return fn(db, db.listProfiles()[0].id);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
};
const invalidData = (e) => e?.code === 'INVALID_DATA';

// ——— Nombres ———
test('toNumber : nombres et chaînes numériques acceptés ; booléens, objets, tableaux, NaN, ±∞ refusés', () => {
  assert.equal(toNumber(3), 3);
  assert.equal(toNumber(' 12.5 '), 12.5);
  assert.equal(toNumber('-4'), -4);
  for (const v of [true, false, null, undefined, {}, [], [5], NaN, Infinity, -Infinity, '', '12abc', 'abc']) assert.equal(toNumber(v), null, String(v));
});

// ——— Jeux ———
test('résultat de jeu légitime (niveaux 1 à 5, précision 0 à 100 ou null) : conservé à l\'identique', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    const r = { game: 'notes', level, score: 9, total: 10, accuracy: 90, seconds: 42, detail: { points: 120, rounds: 10, corrected: 1, failed: 0, focus: [0, 4, 7], training: null, mode: 'partie' } };
    assert.deepEqual(normalizeGameResult(r), r);
  }
  assert.equal(normalizeGameResult({ game: 'simon', level: 1, score: 7, total: 7, accuracy: null, seconds: 30 }).accuracy, null);
});

test('résultat de jeu : jeu, niveau, score ou total invalides refusés (INVALID_DATA)', () => {
  const base = { game: 'notes', level: 2, score: 5, total: 5 };
  for (const bad of [{ game: '' }, { game: 42 }, { game: 'x'.repeat(65) }, { level: 'abc' }, { level: 2.5 }, { level: -1 }, { level: 100 }, { level: {} },
    { score: 'abc' }, { score: -1 }, { score: NaN }, { total: Infinity }, { total: -2 }]) {
    assert.throws(() => normalizeGameResult({ ...base, ...bad }), invalidData, JSON.stringify(bad));
  }
});

test('résultat de jeu : précision bornée à [0, 100], durée négative ou non numérique → null, compteurs du détail nettoyés', () => {
  assert.equal(normalizeGameResult({ game: 'g', accuracy: NaN }).accuracy, null);
  assert.equal(normalizeGameResult({ game: 'g', accuracy: 150 }).accuracy, 100);
  assert.equal(normalizeGameResult({ game: 'g', accuracy: -5 }).accuracy, 0);
  assert.equal(normalizeGameResult({ game: 'g', seconds: -1 }).seconds, null);
  const d = normalizeGameResult({ game: 'g', detail: { points: 'abc', rounds: '12', corrected: -3, mode: 'defi' } }).detail;
  assert.deepEqual(d, { rounds: 12, mode: 'defi' });
  assert.throws(() => normalizeGameResult({ game: 'g', detail: { blob: 'x'.repeat(20000) } }), invalidData, 'détail trop volumineux');
  assert.throws(() => normalizeGameResult({ game: 'g', detail: [1, 2] }), invalidData);
});

// ——— Compositions ———
const legitComposition = () => ({
  bpm: 96, timeSignature: [3, 4], split: 55,
  notes: [
    { id: 'nk2x1a', pitch: 60, beat: 0, beats: 1, velocity: 80, hand: 'R' },
    { id: 'nk2x1b', pitch: 48, beat: 1.5, beats: 0.05, velocity: 1, hand: 'L' },
    { id: 'nk2x1c', pitch: 72, beat: 3.25, beats: 2, velocity: 127, hand: 'R' },
  ],
});

test('composition légitime (tempo 30 à 240, chiffrages du sélecteur, partage 48 à 72) : conservée à l\'identique', () => {
  const c = legitComposition();
  assert.deepEqual(normalizeComposition(c), { bpm: 96, timeSignature: [3, 4], split: 55, notes: c.notes });
  for (const bpm of [30, 90, 240]) assert.equal(normalizeComposition({ bpm }).bpm, bpm);
  for (const ts of [[4, 4], [3, 4], [2, 4], [6, 8]]) assert.deepEqual(normalizeComposition({ timeSignature: ts }).timeSignature, ts);
  for (let split = 48; split <= 72; split++) assert.equal(normalizeComposition({ split }).split, split);
});

test('composition : tempos et chiffrages d\'import (au-delà de la saisie) conservés ; nombres en texte acceptés', () => {
  // compositionFromMidi / compositionFromMusicXml reprennent le tempo et le chiffrage du fichier (règle du commit 92c7d10)
  for (const bpm of [20, 300, 1000]) assert.equal(normalizeComposition({ bpm }).bpm, bpm);
  assert.equal(normalizeComposition({ bpm: '120' }).bpm, 120);
  for (const ts of [[5, 4], [7, 8], [12, 8], [4, 3]]) assert.deepEqual(normalizeComposition({ timeSignature: ts }).timeSignature, ts);
  assert.deepEqual(normalizeComposition({ timeSignature: ['6', 8] }).timeSignature, [6, 8]);
  for (const split of [-1, 128, 60.5, '55']) assert.equal(normalizeComposition({ split }).split, Number(split));
});

test('composition : tempo, chiffrage et partage non numériques ramenés aux valeurs par défaut existantes', () => {
  for (const bpm of [0, -10, 'abc', 'vite', NaN, Infinity, undefined, null]) assert.equal(normalizeComposition({ bpm }).bpm, 90, String(bpm));
  for (const ts of [['x', 0], [0, 4], [4.5, 4], 'x', null]) assert.deepEqual(normalizeComposition({ timeSignature: ts }).timeSignature, [4, 4], JSON.stringify(ts));
  assert.deepEqual(normalizeComposition({ timeSignature: [3, 'x'] }).timeSignature, [3, 4], 'chaque terme a son défaut');
  for (const split of ['zz', 'milieu', NaN, {}]) assert.equal(normalizeComposition({ split }).split, 60, String(split));
});

test('composition : notes injouables écartées, vélocité bornée, main recalculée, identifiant conservé', () => {
  const { notes } = normalizeComposition({ split: 60, notes: [
    { id: 'a', pitch: 'x', beat: 0, beats: 1 }, { id: 'b', pitch: 200, beat: 0, beats: 1 }, { id: 'c', pitch: 60, beat: -1, beats: 1 },
    { id: 'd', pitch: 60, beat: 0, beats: 0 }, null, 'note',
    { id: 'e', pitch: 64, beat: 2, beats: 1, velocity: 999, hand: 'X' },
    { id: 'f', pitch: 50, beat: 2, beats: 1 },
    { pitch: 62, beat: 4, beats: 1, velocity: 70, hand: 'R' },
  ] });
  // « d » (durée arrondie à 0 par un import haute résolution) est conservée ; a, b, c, null et « note » sont injouables
  assert.deepEqual(notes.map((n) => n.id), ['d', 'e', 'f', 'r8']);
  notes.shift();
  assert.deepEqual(notes[0], { id: 'e', pitch: 64, beat: 2, beats: 1, velocity: 127, hand: 'R' });
  assert.deepEqual(notes[1], { id: 'f', pitch: 50, beat: 2, beats: 1, velocity: 80, hand: 'L' });
});

// ——— Annotations ———
test('annotation : mesure entière ≥ 1 ou absente ; temps ≥ 0 (0 pendant le décompte)', () => {
  assert.deepEqual(normalizeAnnotationPosition({ measure: 3, time: 12.5 }), { measure: 3, time: 12.5 });
  assert.deepEqual(normalizeAnnotationPosition({}), { measure: null, time: null });
  assert.equal(normalizeAnnotationPosition({ measure: '2.7' }).measure, 2);
  for (const m of [0, -3, 'abc', NaN, 1e9]) assert.equal(normalizeAnnotationPosition({ measure: m }).measure, null, String(m));
  assert.equal(normalizeAnnotationPosition({ time: -2 }).time, 0);
  assert.equal(normalizeAnnotationPosition({ time: NaN }).time, null);
  assert.equal(normalizeAnnotationPosition({ time: 1e9 }).time, 86400);
});

// ——— Profils ———
test('couleur : toutes les syntaxes CSS sûres acceptées (pas seulement #rrggbb) ; injection refusée', () => {
  for (const c of ['#8b5cf6', '#abc', '#abcd', '#8b5cf6cc', 'rgb(10, 20, 30)', 'rgba(10,20,30,0.5)', 'hsl(200deg 50% 40%)', 'hwb(120 10% 20%)', 'rebeccapurple', 'transparent']) {
    assert.equal(normalizeColor(c, 'FALLBACK'), c, c);
  }
  assert.equal(normalizeColor('  #8b5cf6 ', 'F'), '#8b5cf6', 'valeur getPropertyValue avec espaces');
  for (const c of ['"><img src=x>', 'red;background:url(x)', 'url(javascript:x)', '#12', '#12345', 'x'.repeat(65), 42, null, {}]) {
    assert.equal(normalizeColor(c, 'FALLBACK'), 'FALLBACK', String(c));
  }
});

test('avatar : émojis de la liste (simples ou composés) acceptés ; vide, trop long ou caractère de contrôle refusés', () => {
  for (const a of ['🎹', '🎵', '🦊', '👩‍🎓', '👨‍🎓', '👨‍👩‍👧‍👦']) assert.equal(normalizeAvatar(a, 'F'), a, a);
  for (const a of ['', '   ', 'x'.repeat(5000), 'a\u0000b', 42, null]) assert.equal(normalizeAvatar(a, 'F'), 'F', String(a).slice(0, 20));
});

// ——— Base (écritures réelles sur base temporaire) ———
test('base : résultat de jeu légitime relu à l\'identique ; niveau invalide refusé sans ligne ajoutée', () => {
  withDb((db, pid) => {
    db.addGameResult(pid, { game: 'notes', level: 3, score: 8, total: 10, accuracy: 80, seconds: 61, detail: { points: 50 } });
    assert.throws(() => db.addGameResult(pid, { game: 'notes', level: 'abc', score: 5, total: 5 }), invalidData);
    const rows = db.listGameResults(pid, { game: 'notes' });
    assert.equal(rows.length, 1);
    const { level, score, total, accuracy, seconds, detail } = rows[0];
    assert.deepEqual({ level, score, total, accuracy, seconds, detail }, { level: 3, score: 8, total: 10, accuracy: 80, seconds: 61, detail: { points: 50 } });
  });
});

test('déverrouillage : une ligne ancienne au niveau non numérique n\'empoisonne plus le calcul (était NaN)', () => {
  withDb((db, pid) => {
    db.addGameResult(pid, { game: 'notes', level: 2, score: 9, total: 10 });
    // ligne mal formée écrite directement (données antérieures à la validation)
    db.db.prepare('INSERT INTO game_results (profile_id, game, level, score, total, at) VALUES (?, ?, ?, ?, ?, ?)').run(pid, 'notes', 'abc', 5, 5, new Date().toISOString());
    assert.equal(unlockedLevel(db.listGameResults(pid, { game: 'notes' }), 'notes'), 3);
  });
});

test('base : composition légitime relue à l\'identique ; tempo invalide ramené à 90', () => {
  withDb((db, pid) => {
    const c = legitComposition();
    const id = db.saveComposition(pid, { title: 'Valse', ...c });
    const read = db.getComposition(id, pid);
    assert.deepEqual({ bpm: read.bpm, timeSignature: read.timeSignature, split: read.split, notes: read.notes }, c);
    const bad = db.saveComposition(pid, { title: 'Erreur', bpm: -10, notes: [] });
    assert.equal(db.getComposition(bad, pid).bpm, 90);
  });
});

test('base : annotation à mesure invalide enregistrée sans mesure ; profil à couleur piégée garde sa couleur', () => {
  withDb((db, pid) => {
    const piece = db.insertPiece({ path: 'x.mid', file_name: 'x.mid', checksum: 'c-validation', title: 'Essai' });
    const pieceId = typeof piece === 'object' ? piece.id : piece;
    db.addAnnotation(pieceId, pid, { measure: 'abc', time: -1, text: 'Pouce sous' });
    db.addAnnotation(pieceId, pid, { measure: 4, time: 9.5, text: 'Nuance' });
    const notes = db.listAnnotations(pieceId, pid).map(({ measure, time, text }) => ({ measure, time, text }));
    assert.deepEqual(notes.sort((a, b) => a.text.localeCompare(b.text)), [{ measure: 4, time: 9.5, text: 'Nuance' }, { measure: null, time: 0, text: 'Pouce sous' }]);

    db.updateProfile(pid, { color: '#22c55e', avatar: '🦊' });
    db.updateProfile(pid, { color: '"><img src=x>', avatar: 'x'.repeat(5000) });
    const p = db.listProfiles().find((x) => x.id === pid);
    assert.equal(p.color, '#22c55e');
    assert.equal(p.avatar, '🦊');
    db.updateProfile(pid, { color: 'rgb(1, 2, 3)' });
    assert.equal(db.listProfiles().find((x) => x.id === pid).color, 'rgb(1, 2, 3)');
  });
});

test('composition : hauteur non entière d\'un import MusicXML (altération microtonale) conservée', () => {
  const { notes } = normalizeComposition({ notes: [{ id: 'm', pitch: 60.5, beat: 0, beats: 1, velocity: 80, hand: 'R' }] });
  assert.deepEqual(notes, [{ id: 'm', pitch: 60.5, beat: 0, beats: 1, velocity: 80, hand: 'R' }]);
});
