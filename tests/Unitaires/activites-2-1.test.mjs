// PianoMaster 2.1 — Registre commun des activités et plan des compétences avancées.
import test from 'node:test';
import assert from 'node:assert/strict';
import { activities, coverage, DOMAINS, CORE_DOMAINS, GENERATION } from '../../src/Learning/Activities/registry.js';
import { PLANNED_COMPETENCIES } from '../../src/Learning/Progression/advanced-plan.js';
import { GAMES } from '../../src/Learning/Games/games.js';
import { EXERCISE_TYPES } from '../../src/Learning/Exercises/generator.js';
import { COMPETENCIES, competencyOf } from '../../src/Learning/Progression/competencies.js';

test('registre : chaque jeu et chaque type d\'exercice est déclaré une fois, avec un domaine et un mode de génération connus', () => {
  const list = activities();
  assert.equal(list.length, GAMES.length + EXERCISE_TYPES.length);
  assert.equal(new Set(list.map((a) => a.id)).size, list.length);
  for (const a of list) {
    assert.ok(DOMAINS[a.domain], `${a.id} : domaine ${a.domain}`);
    assert.ok(GENERATION[a.generation], `${a.id} : génération ${a.generation}`);
    for (const c of a.competencies) assert.ok(competencyOf(c.id), `${a.id} : compétence inconnue ${c.id}`);
  }
  // compétences reprises des règles existantes (aucune recopie divergente)
  assert.deepEqual(list.find((a) => a.id === 'jeu:fugitives').competencies.map((c) => c.id).sort(), ['lire-cle-fa', 'lire-cle-sol']);
  assert.equal(list.find((a) => a.id === 'exercice:sight').generation, 'regles', 'la lecture à vue du moteur 2 est générée par règles et validée');
});

test('couverture mesurée : chaque domaine a des activités débutant ; les trous avancés sont visibles, pas masqués', () => {
  const cov = coverage();
  assert.deepEqual(Object.keys(cov), CORE_DOMAINS);
  for (const d of CORE_DOMAINS) assert.ok(cov[d].debutant + cov[d].intermediaire + cov[d].avance > 0, `${d} vide`);
  const holes = CORE_DOMAINS.filter((d) => cov[d].avance === 0);
  assert.ok(holes.length >= 3, `trous au niveau avancé : ${holes.join(', ')}`);
});

test('compétences avancées : prévues, jamais déclarées disponibles, prérequis existants, manque décrit', () => {
  const ids = new Set(COMPETENCIES.map((c) => c.id));
  for (const p of PLANNED_COMPETENCIES) {
    assert.equal(p.status, 'prevue');
    assert.ok(!ids.has(p.id), `${p.id} ne doit pas être dans la carte tant que son contenu n'existe pas`);
    assert.ok(p.prerequisites.length && p.prerequisites.every((id) => ids.has(id)), `${p.id} : prérequis`);
    assert.ok(p.missing.length > 20, `${p.id} : ce qui manque`);
  }
  assert.ok(PLANNED_COMPETENCIES.filter((p) => p.level >= 4).length >= 6, 'niveaux avancés préparés');
});
