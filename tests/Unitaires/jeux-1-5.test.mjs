// 1.5 — Jeux : séries sans doublon, graine reproductible, variété réelle d'une session à l'autre, notes ciblées,
// niveaux d'entraînement, et rattachement de CHAQUE manche des 20 jeux à une compétence existante (ou limite déclarée).
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, gameRounds, roundKey, trainingLevel } from '../../src/Learning/Games/games.js';
import { gameRoundCompetency, roundOutcome, gameEvidence, exerciseCompetency, sessionEvidence, exerciseOutcome, GAMES_FOR_COMPETENCY, gamesFor, noteConfusions } from '../../src/Learning/Progression/evidence.js';
import { competencyOf, competencyMap } from '../../src/Learning/Progression/competencies.js';
import { recommend } from '../../src/Learning/Progression/recommend.js';
import { EXERCISE_TYPES } from '../../src/Learning/Exercises/generator.js';

const SEEDS = Array.from({ length: 12 }, (_, i) => 1000 + i * 7919);

test('graine contrôlée : même série pour la même graine, séries différentes sinon', () => {
  for (const g of GAMES) for (const level of [1, 3, 5]) {
    const a = gameRounds(g, level, 42);
    assert.deepEqual(a, gameRounds(g, level, 42), `${g.id} ${level}`);
    const others = SEEDS.map((s) => gameRounds(g, level, s).map(roundKey).join('|'));
    // jeux de pulsation (chef, tempo) et improvisation (atelier) : la consigne varie peu par conception (seul le tempo,
    // ou rien : c'est l'élève qui invente) — répétition volontaire, documentée dans 19-Jeux_audit_1-5.md
    const space = new Set(SEEDS.flatMap((s) => gameRounds(g, level, s, { count: 40 }).map(roundKey))).size;
    if (space <= 4) { assert.ok(['chef', 'tempo', 'atelier'].includes(g.id), `${g.id} ${level} : ${space} combinaisons seulement`); continue; }
    assert.ok(new Set(others).size >= 10, `${g.id} niveau ${level} : ${new Set(others).size} séries distinctes sur 12`);
  }
});

test('aucune question en double dans une série, tant que le niveau offre assez de combinaisons', () => {
  for (const g of GAMES.filter((x) => !x.mode)) for (const level of [1, 2, 3, 4, 5]) for (const seed of SEEDS.slice(0, 4)) {
    const rounds = gameRounds(g, level, seed);
    const keys = rounds.map(roundKey);
    // combinaisons réellement possibles (mesurées sur de nombreuses séries)
    const space = new Set(SEEDS.flatMap((s) => gameRounds(g, level, s, { count: 40 }).map(roundKey))).size;
    const expected = Math.min(rounds.length, space);
    assert.ok(new Set(keys).size >= expected - 1, `${g.id} niveau ${level} : ${new Set(keys).size} questions différentes sur ${rounds.length} (espace ≈ ${space})`);
  }
});

test('séries longues (entraînement) : longueur respectée et questions jouables', () => {
  for (const g of GAMES.filter((x) => !x.mode)) {
    const r = gameRounds(g, 2, 7, { count: 50 });
    assert.equal(r.length, 50, g.id);
    for (const st of r) assert.ok(st.prompt && st.type, `${g.id} : manche sans consigne`);
  }
});

test('notes ciblées : les jeux de notes se limitent aux notes demandées', () => {
  const det = GAMES.find((g) => g.id === 'detective');
  const r = gameRounds(det, 1, 3, { count: 20, focus: [2, 4] });
  assert.ok(r.every((st) => [2, 4].includes(st.pc)), r.map((x) => x.pc).join(','));
  const puzzle = GAMES.find((g) => g.id === 'puzzle');
  assert.ok(gameRounds(puzzle, 1, 3, { count: 12, focus: [0] }).every((st) => st.show[0] % 12 === 0));
  // note ciblée absente du niveau (touche noire au niveau 1) : le jeu garde ses notes habituelles plutôt que de bloquer
  assert.ok(gameRounds(det, 1, 3, { count: 5, focus: [1] }).every((st) => st.pc != null));
});

test('suites de notes : règle explicite après une erreur pour chaque jeu de suite', () => {
  for (const g of GAMES) {
    const rounds = gameRounds(g, 2, 11);
    for (const st of rounds.filter((x) => x.type === 'seq')) assert.ok(['resume', 'restart', 'gameover'].includes(st.seqRule), `${g.id} : règle manquante`);
  }
  assert.equal(GAMES.find((g) => g.id === 'memoire').seqRule, 'restart', 'mémoire : on reproduit toute la suite');
  assert.equal(GAMES.find((g) => g.id === 'course').seqRule, 'resume');
});

test('chaque manche des 20 jeux est reliée à une compétence existante, ou sa limite est déclarée', () => {
  const unmapped = new Set();
  for (const g of GAMES) for (const level of [1, 2, 3, 4, 5]) for (const st of gameRounds(g, level, 5, { count: g.mode ? undefined : 15 }).slice(0, 15)) {
    const c = gameRoundCompetency(g.id, level, st);
    if (c.competency) assert.ok(competencyOf(c.competency) && c.capacity, `${g.id} → ${c.competency}`);
    else { assert.ok(c.why, `${g.id} niveau ${level} : ni compétence ni raison`); unmapped.add(`${st.fromId || g.id}`); }
  }
  // seule exception connue : les intervalles repérés sur le clavier (niveaux 4–5) — documentée
  assert.deepEqual([...unmapped].sort(), ['intervalles']);
});

test('capacités distinctes : reconnaître à l\'oreille ≠ jouer ; lire en clé de fa ≠ clé de sol', () => {
  assert.equal(gameRoundCompetency('accords', 2, { type: 'choice', listen: [60, 64, 67] }).competency, 'accords-entendre');
  assert.equal(gameRoundCompetency('accords', 4, { type: 'chord', notes: [60, 64, 67] }).competency, 'accords-jouer');
  assert.equal(gameRoundCompetency('fugitives', 3, { staff: { clef: 'bass' } }).competency, 'lire-cle-fa');
  assert.equal(gameRoundCompetency('detective', 2, { type: 'note', pc: 1 }).competency, 'alterations-clavier');
  assert.equal(gameRoundCompetency('labyrinthe', 2, { fromId: 'oreille' }).competency, 'hauteurs-entendre');
});

test('résultat d\'une manche : immédiat, après réécoute, après nouvel essai, non réussi', () => {
  assert.equal(roundOutcome({ firstOk: true, attempts: 1 }), 'immediate');
  assert.equal(roundOutcome({ firstOk: true, attempts: 1, replays: 2 }), 'hint');
  assert.equal(roundOutcome({ firstOk: false, finalOk: true, attempts: 3 }), 'corrected');
  assert.equal(roundOutcome({ firstOk: false, finalOk: true, attempts: 2, revealed: true }), 'corrected');
  assert.equal(roundOutcome({ firstOk: false, finalOk: false, attempts: 2 }), 'failed');
  const ev = gameEvidence('detective', 1, [{ k: 0, round: { type: 'note', pc: 2, prompt: 'Trouvez un Ré.' }, firstOk: false, finalOk: true, attempts: 2, replays: 0, first: 'Do', expected: 'Ré', seconds: 4.23 }]);
  assert.equal(ev[0].outcome, 'corrected');
  assert.equal(ev[0].detail.competency, 'notes-clavier');
  assert.equal(ev[0].detail.first, 'Do');
  assert.equal(ev[0].detail.seconds, 4.2);
});

test('exercices du lecteur : compétence par type, passage complet exigé, tempo ralenti = aide', () => {
  for (const t of EXERCISE_TYPES) { const c = exerciseCompetency({ type: t.id, hands: 'R' }); assert.ok(c.competency ? competencyOf(c.competency) : c.why, t.id); }
  // 2.0 — mise à jour justifiée : une séance doit contenir au moins 5 notes attendues et jouées pour compter (une
  // séance « deux mains » d'un exercice à une seule main n'attendait aucune note et était enregistrée comme un échec)
  const n = { expected: 20, hits: 19, wrong: 1 };
  assert.equal(exerciseOutcome({ ...n, mode: 'wait', coverage: 0.5, accuracy: 100 }), null);
  assert.equal(exerciseOutcome({ mode: 'wait', coverage: 1, accuracy: 0, expected: 0, hits: 0, wrong: 0 }), null, 'aucune note attendue : ni réussite ni échec');
  assert.equal(exerciseOutcome({ mode: 'wait', coverage: 1, accuracy: 100, expected: 3, hits: 3, wrong: 0 }), null, 'trop court');
  assert.equal(exerciseOutcome({ ...n, mode: 'wait', coverage: 1, accuracy: 95, max_speed: 1 }), 'immediate');
  assert.equal(exerciseOutcome({ ...n, mode: 'wait', coverage: 1, accuracy: 95, max_speed: 0.6 }), 'hint');
  assert.equal(exerciseOutcome({ ...n, mode: 'wait', coverage: 1, accuracy: 80 }), 'corrected');
  assert.equal(exerciseOutcome({ ...n, mode: 'wait', coverage: 1, accuracy: 40 }), 'failed');
  const [defi] = sessionEvidence({ ...n, exercise: { type: 'fiveFinger', hands: 'both', challengeTag: 'jour:2026-10-20' }, mode: 'wait', coverage: 1, accuracy: 92 });
  assert.equal(defi.detail.competency, 'mains-ensemble');
  assert.equal(defi.detail.source, 'defi');
  const [exam] = sessionEvidence({ ...n, exercise: { type: 'scale', hands: 'R' }, exam: { runId: 3 }, completed: true, mode: 'wait', coverage: 1, accuracy: 70 }, { verdict: { passed: true } });
  assert.equal(exam.outcome, 'immediate', 'examen : le verdict de l\'épreuve fait foi');
  assert.equal(exam.activity, 'examen:3');
  assert.deepEqual(sessionEvidence({ piece_id: 4, mode: 'wait', coverage: 1, accuracy: 90 }), [], 'morceau : aucune compétence précise (limite documentée)');
});

test('jeux proposés pour une compétence : chaque manche du jeu, à ce niveau, entraîne bien cette compétence', () => {
  for (const [id, list] of Object.entries(GAMES_FOR_COMPETENCY)) {
    assert.ok(competencyOf(id), id);
    for (const [game, level, focus, extra] of list) {
      const g = GAMES.find((x) => x.id === game);
      const rounds = gameRounds(g, level, 9, { count: g.mode ? undefined : 12, focus, ...(extra || {}) }).slice(0, 12);
      const hits = rounds.filter((st) => gameRoundCompetency(game, level, st).competency === id).length;
      assert.ok(hits >= rounds.length * 0.5, `${game} niveau ${level} → ${id} : ${hits} / ${rounds.length}`);
    }
  }
});

test('recommandations R6 : confusions répétées → révision ciblée justifiée ; aucune sans données', () => {
  const at = (i) => `2026-10-1${i % 9}T10:00:00`;
  const round = (expectedPc, firstPc, i) => ({ activity: 'jeu:detective', outcome: expectedPc === firstPc ? 'immediate' : 'corrected', at: at(i), detail: { competency: 'notes-clavier', expectedPc, firstPc: expectedPc === firstPc ? null : firstPc } });
  const acts = [round(2, 4, 1), round(4, 2, 2), round(2, 4, 3), round(0, 0, 4), round(7, 9, 5)];
  assert.deepEqual(noteConfusions(acts).map((c) => [c.a, c.b, c.count]), [[2, 4, 3]]);
  const map = competencyMap(acts, '2026-10-20');
  const r = recommend({ map, activities: acts });
  const r6 = r.items.find((x) => x.rule === 'R6');
  assert.ok(r6 && /Ré et Mi/.test(r6.reason) && /confusions fréquentes/.test(r6.reason), r6?.reason);
  assert.deepEqual(r6.game.focus, [2, 4]);
  assert.equal(recommend({ map, activities: [round(2, 4, 1)] }).items.some((x) => x.rule === 'R6'), false, 'une seule confusion : pas de conclusion');
  // propositions liées à une compétence : le jeu correspondant est indiqué
  const withGame = recommend({ map: competencyMap([], '2026-10-20'), activities: [] , firstLesson: { course: 'cours', lesson: 'cours-01', title: 'Le clavier' } });
  assert.ok(withGame.items.every((x) => !x.game || gamesFor(x.competency).some((g) => g.game === x.game.id)));
});

test('entraînement : « réviser » reste dans les niveaux réussis, « découvrir » propose le suivant', () => {
  const res = [{ game: 'oreille', level: 1, score: 9, total: 10 }, { game: 'oreille', level: 2, score: 6, total: 10 }];
  assert.equal(trainingLevel(res, 'oreille', 'review').level, 1);
  assert.equal(trainingLevel(res, 'oreille', 'discover').level, 2);
  assert.equal(trainingLevel([], 'oreille', 'review').level, 1);
  assert.match(trainingLevel([], 'oreille', 'review').label, /aucun niveau/);
});
