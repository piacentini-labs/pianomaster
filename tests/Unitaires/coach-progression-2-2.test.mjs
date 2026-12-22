// PianoMaster 2.2 — Coach : après une séance réussie en mode Attente sur un morceau libre, proposer le jeu en mesure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { adviceAfterSession, sessionFeedback } from '../../src/AI/coach.js';

const rec = (extra = {}) => ({ mode: 'wait', hits: 62, wrong: 2, misses: 0, accuracy: 96, expected: 62, hands: 'both', error_types: { pitch: 2 }, ...extra });

test('morceau libre réussi en mode Attente : « Passer en mode Jeu » est le premier conseil (bouton principal du bilan)', () => {
  const advice = adviceAfterSession(rec(), { freePiece: true });
  assert.equal(advice[0].id, 'play');
  assert.equal(advice[0].action, 'play');
});

test('pas de « mode Jeu » dans une leçon, en mode Jeu ou sous 90 % de précision', () => {
  assert.ok(!adviceAfterSession(rec(), { freePiece: false }).some((a) => a.id === 'play'), 'leçon ou exercice');
  assert.ok(!adviceAfterSession(rec({ mode: 'play' }), { freePiece: true }).some((a) => a.id === 'play'), 'déjà en mode Jeu');
  assert.ok(!adviceAfterSession(rec({ accuracy: 80, wrong: 12 }), { freePiece: true }).some((a) => a.id === 'play'), 'précision insuffisante');
});

test('passages difficiles : la boucle reste prioritaire, le mode Jeu vient ensuite', () => {
  const advice = adviceAfterSession(rec(), { freePiece: true, hard: [5, 6] });
  assert.deepEqual(advice.slice(0, 2).map((a) => a.id), ['loop', 'play']);
});

test('message de fin cohérent avec le mode', () => {
  assert.match(sessionFeedback({ mode: 'wait', accuracy: 100, expected: 62 }), /jeu en mesure/);
  assert.match(sessionFeedback({ mode: 'play', accuracy: 100, expected: 62 }), /augmenter la vitesse/);
});
