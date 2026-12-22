// Leçons ↔ catalogue : chaque proposition est justifiée (compétence commune réellement présente dans les étiquettes du
// morceau, niveau proche ; lecture à vue : pièces plus faciles), au plus trois, ordre stable ; sans catalogue ou sans
// correspondance, aucune proposition et aucune erreur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSON_TAGS, SIGHT_READING, repertoireFor } from '../../src/Learning/Course/repertoire.js';
import { fullCatalog } from '../../src/MIDI/Library/catalog.js';
import { findLesson } from '../../src/Learning/Course/registry.js';

const CAT = fullCatalog();

test('étiquettes des leçons : toutes présentes dans le catalogue ; leçons existantes', () => {
  const tags = new Set(CAT.flatMap((p) => p.skills));
  for (const [id, list] of Object.entries(LESSON_TAGS)) {
    assert.ok(findLesson(id), `${id} : leçon inconnue`);
    for (const t of list) assert.ok(tags.has(t), `${id} : étiquette « ${t} » absente du catalogue`);
  }
});

test('propositions justifiées : compétence commune, niveau dans la fenêtre, raison affichée, au plus trois', () => {
  let withSuggestions = 0;
  for (const id of Object.keys(LESSON_TAGS)) {
    const lesson = findLesson(id).lesson;
    const list = repertoireFor(lesson, CAT);
    if (list.length) withSuggestions++;
    assert.ok(list.length <= 3);
    assert.deepEqual(list.map((x) => x.piece.id), repertoireFor(lesson, CAT).map((x) => x.piece.id), `${id} : ordre stable`);
    for (const { piece, tags, reason } of list) {
      assert.ok(tags.length && tags.every((t) => piece.skills.includes(t) && LESSON_TAGS[id].includes(t)), `${id} → ${piece.id}`);
      if (SIGHT_READING.has(id)) assert.ok(piece.level <= lesson.level, `${id} : lecture à vue sur pièce plus facile`);
      else assert.ok(Math.abs(piece.level - lesson.level) <= 1, `${id} → ${piece.id} : niveau ${piece.level}`);
      for (const t of tags) assert.ok(reason.includes(t));
    }
  }
  assert.ok(withSuggestions >= 45, `${withSuggestions} leçons avec propositions`);
});

test('robustesse : catalogue vide ou absent, leçon sans compétence déclarée → aucune proposition, aucune erreur', () => {
  const l = findLesson('cours-10').lesson;
  assert.deepEqual(repertoireFor(l, []), []);
  assert.deepEqual(repertoireFor(l, undefined), []);
  assert.deepEqual(repertoireFor(findLesson('ba-01').lesson, CAT), []);
  assert.deepEqual(repertoireFor(null, CAT), []);
});
