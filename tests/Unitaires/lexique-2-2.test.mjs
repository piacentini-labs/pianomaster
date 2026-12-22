// Lexique musical central : une définition par terme, reliée aux leçons ; repérage des termes dans les cours guidés.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GLOSSARY, DOMAINS, termById, termsIn, linkTerms, termReminder } from '../../src/Learning/Glossary/glossary.js';
import { findLesson, COURSES } from '../../src/Learning/Course/registry.js';
import { lessonSlides } from '../../src/Learning/Course/slides.js';

test('chaque terme : définition courte, explication, exemple, domaine, leçon existante', () => {
  assert.equal(new Set(GLOSSARY.map((t) => t.id)).size, GLOSSARY.length, 'identifiants uniques');
  assert.equal(new Set(GLOSSARY.map((t) => t.term.toLowerCase())).size, GLOSSARY.length, 'une seule définition par terme');
  for (const t of GLOSSARY) {
    assert.ok(t.short && t.long && t.example, t.id);
    assert.ok(t.short.length <= 160, `${t.id} : définition courte (${t.short.length})`);
    assert.ok(DOMAINS[t.domain], `${t.id} : domaine`);
    assert.ok(findLesson(t.lesson), `${t.id} : leçon ${t.lesson}`);
    if (t.check) assert.ok(t.check.choices.includes(t.check.answer), `${t.id} : réponse parmi les choix`);
    if (t.demo) assert.ok(t.demo.notes.every(([p, at, d]) => p >= 21 && p <= 108 && at >= 0 && d > 0), `${t.id} : écoute valide`);
    if (t.illustration?.type === 'keyboard') {
      const keys = [...Object.keys(t.illustration.marks || {}), ...Object.keys(t.illustration.texts || {})].map(Number);
      assert.ok(keys.every((p) => p >= t.illustration.low && p <= t.illustration.high), `${t.id} : touches visibles`);
    }
  }
  assert.ok(GLOSSARY.length >= 50, `${GLOSSARY.length} termes`);
});

test('repérage : terme complet le plus long, mots ambigus non repérés, pas de faux positif dans un mot', () => {
  assert.deepEqual(termsIn('En clé de sol, la quinte du Do central.'), ['cle-sol', 'quinte', 'do-central']);
  assert.deepEqual(termsIn('Un demi-ton, puis un ton.'), ['demi-ton', 'ton']);
  assert.deepEqual(termsIn('en même temps, au fur et à mesure, une touche noire'), [], 'mots courants ignorés');
  assert.deepEqual(termsIn('accordéon, tonalités'), ['tonalite'], 'pas de terme à l\'intérieur d\'un autre mot');
});

test('liens : première occurrence seulement, balises et boutons intacts, définition retrouvée', () => {
  const html = linkTerms('<p>Un <strong>accord</strong> : la <em>fondamentale</em> et un autre accord.</p><button>accord</button>');
  assert.equal((html.match(/data-term="accord"/g) || []).length, 1);
  assert.match(html, /<strong><button type="button" class="term" data-term="accord"[^>]*>accord<\/button><\/strong>/);
  assert.match(html, /data-term="fondamentale"/);
  assert.match(html, /<button>accord<\/button>$/, 'texte d\'un bouton existant non modifié');
  assert.equal(linkTerms('<p>Gamme</p>', { skip: ['gamme'] }), '<p>Gamme</p>');
  assert.match(termReminder('demi-ton'), /^Demi-ton : Le plus petit écart/);
  assert.equal(termById('inconnu'), null);
});

test('tous les cours guidés : chaque terme repéré ouvre une définition, le HTML reste bien formé', () => {
  let linked = 0;
  for (const c of Object.values(COURSES)) for (const l of c.list) for (const sl of lessonSlides(l)) {
    const html = linkTerms(sl.html);
    for (const m of html.matchAll(/data-term="([^"]+)"/g)) { assert.ok(termById(m[1]), m[1]); linked++; }
    assert.equal((html.match(/<button/g) || []).length, (html.match(/<\/button>/g) || []).length, `${l.id}/${sl.id}`);
  }
  assert.ok(linked > 300, `${linked} termes reliés dans les cours`);
});

test('vérification : chaque terme a une question dont la réponse figure parmi les choix, sans doublon', async () => {
  const { termCheck } = await import('../../src/Learning/Glossary/glossary.js');
  for (const t of GLOSSARY) {
    for (const seed of [1, 7, 42]) {
      const c = termCheck(t.id, seed);
      assert.ok(c.choices.includes(c.answer), t.id);
      assert.equal(new Set(c.choices).size, c.choices.length, `${t.id} : choix distincts`);
      assert.ok(c.choices.length >= 2, t.id);
    }
  }
});
