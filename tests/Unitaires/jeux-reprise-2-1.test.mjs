// PianoMaster 2.1 — Parties interrompues : état de série borné, reprise avec exactement les mêmes questions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pendingFromProgress, isResumable, resumedRounds, pendingKey } from '../../src/Learning/Games/pending-series.js';
import { GAMES, gameById, gameRounds, roundKey } from '../../src/Learning/Games/games.js';
import { setNotation } from '../../src/Learning/Course/course.js';

setNotation({ lang: 'fr', octaveStyle: 'intl' });

test('reprise : les manches restantes sont exactement celles de la série d\'origine (tous les jeux reprenables)', () => {
  for (const g of GAMES.filter((x) => x.mode !== 'simon')) {
    for (const level of [1, 3, 5]) {
      const original = gameRounds(g, level, 4242, { count: 8 });
      const p = pendingFromProgress({ game: g.id, level, seed: 4242, n: 8, k: 3, correct: 2, failed: 1 });
      assert.ok(isResumable(p), g.id);
      const again = resumedRounds(p);
      assert.deepEqual(again.map(roundKey), original.map(roundKey), `${g.id} niveau ${level}`);
    }
  }
});

test('jeux à notes ciblées et clé imposée : ciblage conservé à la reprise', () => {
  const g = gameById('fugitives');
  const original = gameRounds(g, 3, 77, { count: 10, focus: [5, 7], clef: 'bass' });
  const p = pendingFromProgress({ game: 'fugitives', level: 3, seed: 77, n: 10, k: 4, focus: [5, 7], clef: 'bass' });
  assert.deepEqual(resumedRounds(p).map(roundKey), original.map(roundKey));
});

test('état enregistré : valeurs bornées, rien d\'autre n\'est conservé', () => {
  const p = pendingFromProgress({ game: 'detective', level: 9, seed: '12', n: 999, k: -4, correct: 'x', focus: [1, 99, 'a', 4], clef: 'autre', extra: 'ignoré', training: 'revision' }, '2026-10-28T00:00:00Z');
  assert.deepEqual(Object.keys(p).sort(), ['at', 'challengeTag', 'clef', 'corrected', 'correct', 'failed', 'focus', 'game', 'k', 'level', 'maze', 'n', 'points', 'seed', 'timed', 'training'].sort());
  assert.equal(p.level, 5);
  assert.equal(p.n, 200);
  assert.equal(p.k, 0);
  assert.equal(p.correct, 0);
  assert.deepEqual(p.focus, [1, 4], 'valeurs hors 0–11 et non numériques écartées');
  assert.equal(p.clef, null);
  assert.equal(pendingKey(3, 'detective'), 'serie-en-cours:3:detective');
});

test('ne se reprennent pas : Simon, « questions à revoir », partie de défi, série terminée ou pas commencée, jeu inconnu', () => {
  assert.equal(pendingFromProgress({ game: 'simon', n: 30, k: 4 }), null);
  assert.equal(pendingFromProgress({ game: 'detective', n: 10, k: 4, replay: true }), null);
  assert.equal(pendingFromProgress({ game: 'detective', n: 10, k: 4, challengeTag: 'defi:2026-10-28' }), null);
  assert.equal(pendingFromProgress({ game: 'inconnu', n: 10, k: 4 }), null);
  assert.equal(isResumable(pendingFromProgress({ game: 'detective', n: 10, k: 10 })), false, 'terminée');
  assert.equal(isResumable(pendingFromProgress({ game: 'detective', n: 10, k: 0 })), false, 'aucune manche jouée');
  assert.equal(isResumable(null), false);
});
