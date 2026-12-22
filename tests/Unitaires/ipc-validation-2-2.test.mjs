// PianoMaster 2.2 — Objets reçus de l'interface par les canaux qui écrivent (settings:patch, activity:add,
// profiles:update) : une valeur invalide ne doit ni polluer le processus principal ni enregistrer de donnée absurde.
// Fonctions appelées directement (le canal IPC les relaie sans transformation) ; base TEMPORAIRE.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyPatch, validateSettings, DEFAULT_SETTINGS } from '../../src/Core/Configuration/defaults.js';
import { PianoDatabase } from '../../src/Database/SQLite/database.js';

process.removeAllListeners('warning');

const tempDb = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-ipc-'));
  const db = new PianoDatabase(path.join(dir, 'pianomaster.db'));
  return { db, done: () => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
};

test('settings:patch : une clé « __proto__ » ne modifie pas le prototype des objets du processus principal', () => {
  const s = validateSettings({});
  try {
    applyPatch(s, { '__proto__.pmPollue': 'oui' });
    applyPatch(s, JSON.parse('{"__proto__": {"pmPollue": "oui"}}'));
    applyPatch(s, { 'constructor.prototype.pmPollue': 'oui' });
    assert.equal({}.pmPollue, undefined);
  } finally {
    delete Object.prototype.pmPollue; // ne pas contaminer les autres tests si l'ancien comportement revient
  }
});

test('settings:patch : une catégorie entière remplacée par une valeur simple est ignorée (réglages conservés)', () => {
  const s = applyPatch(validateSettings({}), { 'audio.volume': 0.3, 'interface.theme': 'ocean' });
  const p = applyPatch(s, { audio: 5, interface: 'x' });
  assert.equal(p.audio.volume, 0.3);
  assert.equal(p.interface.theme, 'ocean');
});

test('settings:patch : les modifications valides restent appliquées (clé plate, objet imbriqué, couleurs)', () => {
  const p = applyPatch(validateSettings({}), { 'learning.mode': 'play', interface: { theme: 'ocean', customColors: { '--accent': '#ff0000' } } });
  assert.equal(p.learning.mode, 'play');
  assert.equal(p.interface.theme, 'ocean');
  assert.deepEqual(p.interface.customColors, { '--accent': '#ff0000' });
  assert.deepEqual(Object.keys(p).sort(), Object.keys(DEFAULT_SETTINGS).sort());
});

test('activity:add : un résultat sans compétence, activité ou issue est refusé, rien n\'est enregistré', () => {
  const { db, done } = tempDb();
  try {
    const profile = db.listProfiles()[0].id;
    for (const bad of [{}, { skill: 'cours-01:lire', activity: 'lecon:cours-01' }, { skill: '', activity: 'a', outcome: 'failed' }, { skill: { x: 1 }, activity: 'a', outcome: 'failed' }]) {
      assert.throws(() => db.addActivityResult(profile, bad), /Résultat d'activité invalide/);
    }
    assert.equal(db.listActivityResults(profile).length, 0);
    db.addActivityResult(profile, { skill: 'cours-01:lire', activity: 'lecon:cours-01', outcome: 'immediate', correct: true });
    assert.equal(db.listActivityResults(profile).length, 1);
  } finally { done(); }
});

test('compositions:save : tempo, mesure et séparation non numériques ramenés aux défauts ; valeurs valides conservées', () => {
  const { db, done } = tempDb();
  try {
    const profile = db.listProfiles()[0].id;
    const bad = db.getComposition(db.saveComposition(profile, { title: 'X', bpm: 'vite', timeSignature: ['trois', 4], split: 'milieu', notes: [] }), profile);
    assert.equal(bad.bpm, 90);
    assert.deepEqual(bad.timeSignature, [4, 4]);
    assert.equal(bad.split, 60);
    // import MIDI : tempo au-delà de la borne de saisie (240) conservé ; nombre écrit en texte accepté comme avant
    const ok = db.getComposition(db.saveComposition(profile, { title: 'Y', bpm: 300, timeSignature: ['6', 8], split: '55', notes: [] }), profile);
    assert.equal(ok.bpm, 300);
    assert.deepEqual(ok.timeSignature, [6, 8]);
    assert.equal(ok.split, 55);
  } finally { done(); }
});

test('profiles:update : un nom vide ou blanc conserve le nom précédent (comme à la création)', () => {
  const { db, done } = tempDb();
  try {
    const id = db.listProfiles()[0].id;
    db.updateProfile(id, { name: 'Léa' });
    db.updateProfile(id, { name: '   ' });
    assert.equal(db.listProfiles()[0].name, 'Léa');
    db.updateProfile(id, { name: '' });
    assert.equal(db.listProfiles()[0].name, 'Léa');
    db.updateProfile(id, { avatar: '🎻' });
    assert.equal(db.listProfiles()[0].name, 'Léa');
  } finally { done(); }
});
