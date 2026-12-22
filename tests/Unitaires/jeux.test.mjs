// Jeux musicaux : 20 jeux, manches valides à tous les niveaux, Simon cumulatif, points, déblocage des niveaux.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, gameRounds, roundPoints, unlockedLevel, bestResults, gameById } from '../../src/Learning/Games/games.js';
import { setNotation, ACCEPT, rhythmOnsets } from '../../src/Learning/Course/course.js';

test('vingt jeux, identifiants uniques, règles et compétence annoncées', () => {
  assert.equal(GAMES.length, 20);
  assert.equal(new Set(GAMES.map((g) => g.id)).size, 20);
  for (const g of GAMES) assert.ok(g.title && g.text && g.rules && g.skill && g.range, g.id);
});

test('toutes les manches sont jouables et vérifiables, aux cinq niveaux, dans les trois notations', () => {
  for (const lang of ['fr', 'en', 'both']) {
    setNotation({ lang, octaveStyle: 'intl' });
    for (const g of GAMES) {
      for (let level = 1; level <= 5; level++) {
        for (const seed of [1, 99, 4242]) {
          const rounds = gameRounds(g, level, seed);
          assert.ok(rounds.length > 0, `${g.id} ${level}`);
          for (const st of rounds) {
            assert.ok(st.prompt, `${g.id} : consigne`);
            const [lo, hi] = g.range;
            if (st.type === 'choice') {
              assert.ok(st.choices.includes(st.answer), `${g.id} niv ${level} : « ${st.prompt} » ${st.answer} ∉ ${st.choices}`);
              assert.equal(new Set(st.choices).size, st.choices.length, `${g.id} : choix en double ${st.choices}`);
            }
            if (st.type === 'note' && st.pitch != null) assert.ok(st.pitch >= lo && st.pitch <= hi, `${g.id} : ${st.pitch} hors clavier`);
            if (st.type === 'seq' && !st.anyOctave) for (const p of st.notes) assert.ok(p >= lo && p <= hi, `${g.id} : ${p} hors clavier`);
            if (st.type === 'chord') assert.ok(st.notes.length === 3);
            if (st.type === 'rhythm') assert.ok(rhythmOnsets(st.pattern).onsets.length > 0 && st.bpm > 0);
            if (st.type === 'free') { assert.ok(ACCEPT[st.accept.kind]); assert.ok(st.show.every((p) => p >= lo && p <= hi)); }
            for (const p of st.show || []) assert.ok(p >= lo && p <= hi, `${g.id} : touche marquée ${p} hors clavier`);
            if (st.listen) assert.ok(st.listen.every((p) => p >= 21 && p <= 108));
          }
        }
      }
    }
  }
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
});

test('Simon : chaque séquence reprend la précédente et ajoute une note', () => {
  const rounds = gameRounds(gameById('simon'), 2, 7);
  for (let k = 1; k < rounds.length; k++) {
    assert.equal(rounds[k].notes.length, rounds[k - 1].notes.length + 1);
    assert.deepEqual(rounds[k].notes.slice(0, -1), rounds[k - 1].notes);
  }
});

test('chasse aux erreurs : exactement une note diffère, celle annoncée', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    for (const st of gameRounds(gameById('erreurs'), 3, seed)) {
      const n = st.listenGap;
      const a = st.listen.slice(0, n);
      const b = st.listen.slice(n);
      const diff = a.map((p, i) => (p !== b[i] ? i : -1)).filter((i) => i >= 0);
      assert.equal(diff.length, 1);
      assert.equal(st.answer, `${['1re', '2e', '3e', '4e', '5e', '6e'][diff[0]]} note`);
    }
  }
});

test('points, bonus de rapidité facultatif, déblocage à 80 %, meilleurs résultats', () => {
  assert.equal(roundPoints(2), 20);
  assert.equal(roundPoints(2, { timed: true, seconds: 0, par: 6 }), 30, 'bonus plafonné à +50 %');
  assert.equal(roundPoints(2, { timed: true, seconds: 10, par: 6 }), 20, 'pas de pénalité de lenteur');
  const res = [{ game: 'puzzle', level: 1, score: 7, total: 10 }, { game: 'puzzle', level: 1, score: 8, total: 10 }, { game: 'puzzle', level: 2, score: 5, total: 10 }];
  assert.equal(unlockedLevel(res, 'puzzle'), 2);
  assert.equal(unlockedLevel([], 'puzzle'), 1);
  assert.equal(unlockedLevel([{ game: 'simon', level: 1, score: 7, total: 7 }], 'simon'), 2);
  assert.equal(bestResults(res)['puzzle:1'].score, 8);
});
