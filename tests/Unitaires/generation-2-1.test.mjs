// PianoMaster 2.1 — Génération : moteur 1 conservé à l'identique (empreintes), règles musicales indépendantes,
// lecture à vue du moteur 2 (défaut F1 corrigé), variété mesurée, compatibilité avec la carte des compétences.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { generateExercise, EXERCISE_TYPES, sightViolations, sightRulesFor } from '../../src/Learning/Exercises/generator.js';
import { melodyViolations, barViolations, largestLeap, SIGHT_RULES } from '../../src/Learning/Exercises/music-rules.js';
import { chooseVariant, familyOf } from '../../src/Learning/Exercises/variants.js';
import { GAMES, gameRounds } from '../../src/Learning/Games/games.js';
import { setNotation, chordNoteNames, pitchLabel } from '../../src/Learning/Course/course.js';
import { exerciseCompetency } from '../../src/Learning/Progression/evidence.js';
import { LEVELS } from '../../src/Learning/Progression/levels.js';

setNotation({ lang: 'fr', octaveStyle: 'intl' });

test('moteur 1 et jeux : sorties IDENTIQUES à la 2.0.1 (empreintes figées avant toute modification)', () => {
  const h = createHash('sha256');
  for (const t of EXERCISE_TYPES) for (const key of [0, 7, 5, 2, 9]) for (const hands of ['R', 'L', 'both']) for (let level = 0; level <= 5; level++) for (let seed = 1; seed <= 6; seed++) {
    const ex = generateExercise({ type: t.id, key, hands, level, seed });
    h.update(JSON.stringify([t.id, key, hands, level, seed, ex.notes, ex.bpm, ex.keySignature, ex.mode]));
  }
  assert.equal(h.digest('hex'), '32b2c0e4ace103a03b76eb6d3cf5df13a14c439782e3c08c2dbf41fdadcf215b', 'exercices du moteur 1');
  // 2.3 : seule différence voulue, l'écriture des accords expliqués (Do – Mi♭ – Sol au lieu de Do – Ré♯ – Sol). On remet
  // ici l'ancienne écriture sur ces explications, et sur elles seules : tout le reste doit donner l'empreinte d'origine.
  let respelled = 0;
  const asBefore = (round) => {
    const notes = round.type === 'chord' ? round.notes : round.listen;
    if (!round.explain || !notes || round.explain !== chordNoteNames(notes)) return round;
    const explain = notes.map((p) => pitchLabel(p % 12)).join(' – ');
    if (explain !== round.explain) respelled++;
    return { ...round, explain };
  };
  const g = createHash('sha256');
  for (const game of GAMES) for (let level = 1; level <= 5; level++) for (let seed = 1; seed <= 8; seed++) g.update(JSON.stringify([game.id, level, seed, gameRounds(game, level, seed).map(asBefore)]));
  assert.equal(g.digest('hex'), '357f95e4079a121f4d69f90b31a3e2535b58c2573c02d26f57e3def76b1e69c7', 'manches des 20 jeux');
  assert.ok(respelled > 0, 'accords réécrits');
});

test('règles musicales : chaque violation est détectée et expliquée', () => {
  const n = (pitches, beats = 1) => pitches.map((p, i) => ({ pitch: p, beat: i * beats, beats: beats * 0.92, hand: 'R' }));
  assert.deepEqual(melodyViolations(n([60, 62, 64, 62, 60]), { key: 0 }), []);
  assert.match(melodyViolations(n([60, 62, 64, 72, 60]), { key: 0, maxLeapSemis: 4 }).join(), /saut de 8/);
  assert.match(melodyViolations(n([60, 66, 67, 65, 64, 62, 60]), { key: 0 }).join(), /hors de la tonalité/);
  assert.match(melodyViolations(n([65, 71, 72, 71, 72, 74, 72]), { key: 0, forbidden: [6] }).join(), /intervalle interdit/);
  assert.match(melodyViolations(n([60, 60, 60, 62, 60]), { key: 0 }).join(), /identiques/);
  assert.match(melodyViolations(n([60, 62, 64, 65, 67]), { key: 0 }).join(), /tonique/);
  assert.match(melodyViolations(n([60, 62, 64, 67, 72]), { key: 0 }).join(), /fin par un saut/);
  assert.match(barViolations(n([60, 62, 64])).join(), /incomplète/);
  assert.deepEqual(barViolations(n([60, 62, 64, 65])), []);
});

test('défaut F1 mesuré sur le moteur 1, absent du moteur 2 (2 000 graines par niveau, trois tonalités)', () => {
  let v1Bad = 0;
  for (let level = 0; level <= 3; level++) {
    const r = SIGHT_RULES[level];
    for (let seed = 1; seed <= 2000; seed++) {
      for (const key of seed % 3 === 0 ? [0, 7, 5] : [0]) {
        const spec = { type: 'sight', key, hands: 'R', level, seed, engine: 2 };
        const notes = generateExercise(spec).notes;
        assert.deepEqual(sightViolations(notes, spec), [], `niveau ${level}, graine ${seed}, tonalité ${key}`);
        assert.ok(largestLeap(notes) <= r.maxLeapSemis);
        assert.ok(Math.abs(notes[notes.length - 1].pitch - notes[notes.length - 2].pitch) <= 2, 'fin par degré conjoint');
      }
      const old = generateExercise({ type: 'sight', key: 0, hands: 'R', level, seed }).notes;
      if (sightViolations(old, { key: 0, level }).length) v1Bad++;
    }
  }
  assert.ok(v1Bad > 1000, `le moteur 1 viole les règles (${v1Bad} mélodies sur 8 000) : il n'est conservé que pour l'historique`);
});

test('moteur 2 : reproductible, varié, mineur pris en charge, compétence inchangée', () => {
  const a = generateExercise({ type: 'sight', key: 7, hands: 'R', level: 2, seed: 42, engine: 2 }).notes;
  const b = generateExercise({ type: 'sight', key: 7, hands: 'R', level: 2, seed: 42, engine: 2 }).notes;
  assert.deepEqual(a, b, 'même graine, même mélodie');
  for (let level = 0; level <= 3; level++) {
    const distinct = new Set();
    for (let seed = 1; seed <= 300; seed++) distinct.add(JSON.stringify(generateExercise({ type: 'sight', key: 0, hands: 'R', level, seed, engine: 2 }).notes.map((n) => [n.pitch, n.beat])));
    assert.ok(distinct.size >= 250, `niveau ${level} : ${distinct.size} mélodies différentes sur 300`);
  }
  const minor = { type: 'sight', key: 9, minor: true, hands: 'R', level: 1, seed: 3, engine: 2 };
  assert.deepEqual(sightViolations(generateExercise(minor).notes, minor), []);
  // la famille (historique des variantes) et la compétence ne dépendent pas du moteur
  assert.equal(familyOf({ type: 'sight', key: 0, level: 1, engine: 2 }), familyOf({ type: 'sight', key: 0, level: 1 }));
  assert.equal(exerciseCompetency({ type: 'sight', engine: 2 }).competency, 'dechiffrer-phrase');
  const v = chooseVariant({ type: 'sight', key: 0, hands: 'R', level: 1, engine: 2 }, [], { seed: 5 });
  assert.equal(v.spec.engine, 2, 'une nouvelle variante garde le moteur 2');
  assert.equal(sightRulesFor({ level: 9 }).lvl, 3);
});

test('épreuve d\'examen de lecture à vue : figée sur le moteur 1 (résultats passés comparables)', () => {
  const part = LEVELS.flatMap((l) => l.exam).find((p) => p.spec.type === 'sight');
  assert.ok(part, 'épreuve trouvée');
  assert.equal(part.spec.engine, undefined);
});
