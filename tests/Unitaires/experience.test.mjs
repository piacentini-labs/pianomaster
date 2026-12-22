// Expérience pédagogique : calculée sur les faits, valorise régularité, autonomie et persévérance, ne retire rien.
// 2.0 — mise à jour justifiée : ces tests portent sur le calcul des versions 1.0 à 1.5 (`experience`, conservé pour
// l'instantané des XP déjà gagnés), dont les règles s'appellent désormais XP_RULES_LEGACY ; les paliers d'XP portent des
// noms d'ENGAGEMENT (« Curieux »…) au lieu de noms de niveau (« Apprenti », « Pianiste confirmé »…). Les règles 2.0 sont
// vérifiées dans progression-2-0.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { experience, XP_RULES_LEGACY as XP_RULES, RANKS } from '../../src/Learning/Progression/experience.js';

test('profil vide : rang initial, aucun point', () => {
  const x = experience({});
  assert.equal(x.total, 0);
  assert.equal(x.rank.title, RANKS[0][1]);
  assert.equal(x.next.remaining, RANKS[1][0]);
});

test('la régularité vaut mieux que l\'excès : minutes plafonnées par jour', () => {
  const marathon = experience({ minutesByDay: { '2026-10-01': 300 } }).parts.pratique;
  const regular = experience({ minutesByDay: { '2026-10-01': 30, '2026-10-02': 30, '2026-10-03': 30, '2026-10-04': 30, '2026-10-05': 30 } }).parts.pratique;
  assert.equal(marathon, XP_RULES.dayCap * XP_RULES.minute);
  assert.ok(regular > marathon);
});

test('autonomie et persévérance comptent ; un échec ne retire rien', () => {
  const x = experience({ activities: [{ outcome: 'immediate' }, { outcome: 'corrected' }, { outcome: 'failed' }, { outcome: 'hint' }] });
  assert.equal(x.parts.autonomie, XP_RULES.autonomousStep);
  assert.equal(x.parts.persévérance, XP_RULES.correctedStep);
  assert.ok(Object.values(x.parts).every((v) => v >= 0));
});

test('rangs croissants et progression vers le suivant', () => {
  const x = experience({ lessonsValidated: 10, challenges: 3, streak: 4 });
  assert.equal(x.total, 10 * XP_RULES.lessonValidated + 3 * XP_RULES.challenge + 4 * XP_RULES.streakDay);
  assert.equal(x.rank.title, RANKS[1][1]);
  assert.ok(!RANKS.some(([, t]) => /pianiste|virtuose|maître|interprète|confirmé/i.test(t)), 'aucun palier d\'XP ne porte un nom de niveau de jeu');
  for (let i = 1; i < RANKS.length; i++) assert.ok(RANKS[i][0] > RANKS[i - 1][0]);
  assert.equal(experience({ exams: 200 }).next, null, 'dernier rang');
});
