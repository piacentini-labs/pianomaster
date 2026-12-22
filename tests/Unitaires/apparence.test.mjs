// Apparence : couleurs par note (même code notes / touches), thèmes, thème automatique, mode enfant (activation,
// restauration des réglages), réglages d'animation validés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pitchColor, NOTE_PALETTES } from '../../src/Piano/Visualisation/stage.js';
import { THEMES, TOKENS, resolveTheme } from '../../src/UI/Themes/themes.js';
import { CHILD_PRESET, CHILD_NAV, childModePatch, childRounds } from '../../src/Core/Configuration/child-mode.js';
import { validateSettings, applyPatch, DEFAULT_SETTINGS } from '../../src/Core/Configuration/defaults.js';

test('couleurs par note : une couleur distincte par note blanche, touches noires intermédiaires, octaves identiques', () => {
  for (const pal of Object.keys(NOTE_PALETTES)) {
    const whites = [0, 2, 4, 5, 7, 9, 11].map((pc) => pitchColor(60 + pc, pal).join(','));
    assert.equal(new Set(whites).size, 7, pal);
    assert.deepEqual(pitchColor(60, pal), pitchColor(72, pal), 'même couleur à chaque octave');
    const cs = pitchColor(61, pal);
    const c = pitchColor(60, pal);
    const d = pitchColor(62, pal);
    for (let i = 0; i < 3; i++) assert.ok(cs[i] >= Math.min(c[i], d[i]) && cs[i] <= Math.max(c[i], d[i]));
  }
});

test('thèmes demandés présents, complets, et thème automatique', () => {
  for (const id of ['classique', 'piano-noir', 'piano-blanc', 'nuit', 'ocean', 'foret', 'pastel', 'contraste', 'enfant']) {
    assert.ok(THEMES[id], id);
    for (const t of TOKENS.filter((x) => x.id !== '--played')) assert.ok(THEMES[id].tokens[t.id], `${id} : ${t.id}`);
  }
  const base = validateSettings({});
  const r = resolveTheme({ ...base, interface: { ...base.interface, theme: 'auto' } });
  assert.ok(['nuit', 'papier'].includes(r.id));
  assert.equal(resolveTheme({ ...base, interface: { ...base.interface, theme: 'piano-noir' } }).tokens['--played'], THEMES['piano-noir'].tokens['--accent'], 'notes jouées : accent par défaut');
});

test('mode enfant : réglages adaptés appliqués puis restaurés exactement', () => {
  const before = applyPatch(DEFAULT_SETTINGS, { 'interface.theme': 'ocean', 'display.noteColors': 'hands', 'interface.fontScale': 1.05, 'learning.tolerance': 'strict' });
  const on = applyPatch(before, childModePatch(before, true));
  assert.equal(on.interface.childMode, true);
  for (const [k, v] of Object.entries(CHILD_PRESET)) assert.equal(k.split('.').reduce((o, x) => o[x], on), v, k);
  assert.deepEqual(childModePatch(on, true), {}, 'déjà actif : rien ne change');
  const off = applyPatch(on, childModePatch(on, false));
  assert.equal(off.interface.childMode, false);
  assert.equal(off.interface.theme, 'ocean');
  assert.equal(off.display.noteColors, 'hands');
  assert.equal(off.interface.fontScale, 1.05);
  assert.equal(off.learning.tolerance, 'strict');
  assert.ok(CHILD_NAV.includes('games') && !CHILD_NAV.includes('kb'));
  assert.equal(childRounds(10, true), 6);
  assert.equal(childRounds(10, false), 10);
});

test('réglages d\'apparence validés', () => {
  const s = validateSettings({ display: { noteColors: 'pitch', notePalette: 'douce', holdEffect: 'glow', hitEffect: 'halo' } });
  assert.deepEqual([s.display.noteColors, s.display.notePalette, s.display.holdEffect, s.display.hitEffect], ['pitch', 'douce', 'glow', 'halo']);
  const bad = validateSettings({ display: { noteColors: 'arc', holdEffect: 'feu' } });
  assert.deepEqual([bad.display.noteColors, bad.display.holdEffect], ['hands', 'flame']);
});
