// PianoMaster 2.2 — Propriétés de la partition sur des morceaux aléatoires (graine fixe : reproductible).
// Chiffrages variés, grilles mixtes (triolets, sextolets), notes hors grille, accords de durées différentes.
// 1. buildScore produit une partition valide (validateScore : figures, mesures pleines, liaisons, une attaque par note).
// 2. La mise en page donne un défilement fini et monotone (xAtTime), quel que soit le zoom.
// Mesuré le 2026-10-30 : 400 + 200 morceaux, aucun défaut ; le test en rejoue une partie à chaque exécution.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScore, validateScore } from '../../src/MIDI/Score/score-model.js';
import { layoutSheet, xAtTime } from '../../src/MIDI/Score/sheet-layout.js';
import { songFromBeats } from '../../src/MIDI/Library/midi-writer.js';

const rng = (seed) => () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
const METERS = [[4, 4], [3, 4], [2, 4], [6, 8], [5, 4], [7, 8], [2, 2], [12, 8], [3, 8], [9, 8]];
const GRIDS = [1, 0.5, 0.25, 1 / 3, 0.125, 1 / 6, 0.75, 1.5];

function randomSong(rnd, k) {
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const mode = k % 4; // 0 grille, 1 grille mixte, 2 hors grille, 3 accords
  const notes = [];
  for (let i = 0, n = 1 + Math.floor(rnd() * 30); i < n; i++) {
    const hand = rnd() < 0.5 ? 'R' : 'L';
    const g = pick(GRIDS);
    const beat = mode === 2 ? Math.round(rnd() * 32000) / 1000 : Math.floor((rnd() * 32) / g) * g;
    const beats = mode === 2 ? Math.max(0.05, Math.round(rnd() * 6000) / 1000) : Math.max(g, Math.floor(rnd() * 8) * g);
    const pitch = hand === 'R' ? 60 + Math.floor(rnd() * 25) : 36 + Math.floor(rnd() * 24);
    notes.push({ pitch, beat, beats, velocity: 80, hand });
    if (mode === 3 && rnd() < 0.5) notes.push({ pitch: pitch + 4, beat, beats: beats * pick([0.5, 1, 2]), velocity: 80, hand });
  }
  return songFromBeats({ title: `aléatoire ${k}`, bpm: 60 + Math.floor(rnd() * 120), timeSignature: pick(METERS), notes });
}

test('partition valide pour 160 morceaux aléatoires (validateScore)', () => {
  const rnd = rng(12345);
  for (let k = 0; k < 160; k++) {
    const song = randomSong(rnd, k);
    const v = validateScore(buildScore(song), song);
    assert.ok(v.ok, `morceau ${k} : ${v.errors.slice(0, 3).join(' ; ')}`);
  }
});

test('défilement fini et monotone pour 80 morceaux aléatoires et trois niveaux de zoom (xAtTime)', () => {
  const rnd = rng(777);
  for (let k = 0; k < 80; k++) {
    const song = randomSong(rnd, k);
    const doc = buildScore(song);
    for (const zoom of [0.5, 1, 1.5]) {
      const layout = layoutSheet(doc, { zoom });
      const end = Math.max(...song.notes.map((n) => n.time + n.duration), 1);
      let prev = -Infinity;
      for (let t = -0.5; t <= end + 0.5; t += end / 61) {
        const x = xAtTime(layout, t);
        assert.ok(Number.isFinite(x), `morceau ${k}, zoom ${zoom}, t=${t} : x non fini`);
        assert.ok(x >= prev - 1e-6, `morceau ${k}, zoom ${zoom}, t=${t} : retour en arrière (${x} < ${prev})`);
        prev = x;
      }
    }
  }
});
