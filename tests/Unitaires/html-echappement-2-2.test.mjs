// PianoMaster 2.2 — Échappement HTML de l'interface (revue O-05, gabarits sur une ou plusieurs lignes).
// Analyse statique des gabarits littéraux contenant du HTML : toute expression ${…} qui lit un champ de donnée
// (titre, compositeur, nom, texte…) sans passer par esc() doit figurer dans la revue (html-echappement-revue.json),
// où chaque entrée a été examinée le 2026-10-30 : constante de l'application, valeur échappée plus loin, nombre ou
// valeur calculée. Une NOUVELLE expression fait échouer le test : l'examiner, puis l'échapper ou l'ajouter à la revue.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { unescapedDataExpressions, currentEntries } from './html-echappement-analyse.mjs';

const reviewed = new Set(JSON.parse(fs.readFileSync(fileURLToPath(new URL('./html-echappement-revue.json', import.meta.url)), 'utf8')).entries);

test('interface : aucune nouvelle interpolation de donnée non échappée dans un gabarit HTML', () => {
  const unknown = [...new Set(currentEntries())].filter((e) => !reviewed.has(e));
  assert.deepEqual(unknown, [], 'à examiner : échapper avec esc(), ou ajouter à html-echappement-revue.json après vérification');
});

test('analyseur : détecte une donnée non échappée, y compris dans un gabarit sur plusieurs lignes, et ignore esc()', () => {
  const bad = 'el.innerHTML = `<div>\n  <h3>${piece.title}</h3>\n</div>`;';
  const nested = 'x.innerHTML = `<ul>${list.map((p) => `<li>${p.composer}</li>`).join("")}</ul>`;';
  const good = 'el.innerHTML = `<h3>${esc(piece.title)}</h3><p>${esc(p.composer)}</p>`;';
  const notHtml = 'const s = `${piece.title} (${piece.composer})`;';
  assert.deepEqual(unescapedDataExpressions(bad), ['piece.title']);
  assert.ok(unescapedDataExpressions(nested).includes('p.composer'));
  assert.deepEqual(unescapedDataExpressions(good), []);
  assert.deepEqual(unescapedDataExpressions(notHtml), []);
});
