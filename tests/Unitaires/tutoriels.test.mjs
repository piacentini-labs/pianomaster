// PianoMaster 1.2 — Tutoriels hors ligne (PM-031)
import test from 'node:test';
import assert from 'node:assert/strict';
import { TUTORIALS, THEMES, LEVELS } from '../../src/Learning/Tutorials/tutorials.js';

const ROUTES = ['home', 'library', 'player', 'compose', 'lessons', 'solfege', 'accords', 'path', 'levels', 'exercises', 'scales', 'stats', 'kb', 'devices', 'settings', 'help'];

test('tutoriels : sujets demandés couverts, classés par thème et niveau, liens valides', () => {
  assert.equal(new Set(TUTORIALS.map((x) => x.id)).size, TUTORIALS.length);
  for (const x of TUTORIALS) {
    assert.ok(THEMES.includes(x.theme) && LEVELS.includes(x.level), x.id);
    assert.ok(x.steps.length >= 2 && x.minutes > 0, x.id);
    if (x.action) assert.ok(ROUTES.includes(x.action.route), `${x.id} → ${x.action.route}`);
  }
  const text = TUTORIALS.map((x) => `${x.title} ${x.steps.join(' ')}`).join(' ').toLowerCase();
  for (const subject of ['clavier midi', 'son', 'notation', 'plein écran', 'notes', 'accords', 'deux mains', 'rattrapage', 'compos', 'importer', 'exporter']) assert.ok(text.includes(subject), subject);
});
