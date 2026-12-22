// Refonte R12 : registre des instruments (le rendu audio de chacun est vérifié dans Chromium, voir SUIVI).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INSTRUMENTS, FAMILIES, registerInstrument, availableInstruments, instrumentRecipe } from '../../src/MIDI/Player/instruments.js';
import { CHOICES as ENUMS, validateSettings, DEFAULT_SETTINGS } from '../../src/Core/Configuration/defaults.js';

test('instruments : identifiants uniques, famille connue, description, réglage accepté', () => {
  const fams = new Set(FAMILIES.map(([id]) => id));
  assert.equal(new Set(INSTRUMENTS.map((i) => i.id)).size, INSTRUMENTS.length);
  for (const i of INSTRUMENTS) {
    assert.ok(fams.has(i.family), `${i.id} : famille`);
    assert.ok(i.label && i.desc, `${i.id} : nom et description`);
    assert.equal(typeof instrumentRecipe(i.id), 'function');
  }
  assert.deepEqual([...ENUMS['audio.instrument']].sort(), INSTRUMENTS.map((i) => i.id).sort(), 'chaque instrument est un réglage valide');
  for (const id of ['piano', 'epiano', 'harpsichord', 'organ', 'pad']) assert.ok(INSTRUMENTS.some((i) => i.id === id), `timbre d'avant la 2.2 conservé : ${id}`);
  const v = validateSettings({ ...DEFAULT_SETTINGS, audio: { ...DEFAULT_SETTINGS.audio, instrument: 'vibraphone' } });
  assert.equal(v.audio.instrument, 'vibraphone');
});

test('instrument dont la ressource manque : jamais proposé', () => {
  registerInstrument({ id: 'essai-echantillons', label: 'Essai', family: 'pianos', build: () => {}, available: () => false });
  assert.ok(INSTRUMENTS.some((i) => i.id === 'essai-echantillons'));
  assert.ok(!availableInstruments().some((i) => i.id === 'essai-echantillons'));
  assert.equal(instrumentRecipe('inconnu'), instrumentRecipe('piano'), 'identifiant inconnu : piano');
});
