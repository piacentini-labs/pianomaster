// PianoMaster 2.1.0 — identité : chaque champ PRODUCT.x utilisé dans l'interface existe (sinon « undefined » à l'écran)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PRODUCT, copyright } from '../../src/Core/Configuration/product.js';
import { PROVENANCE } from '../../src/MIDI/Library/catalog.js';
import { SOURCED } from '../../src/MIDI/Library/sourced-catalog.js';

const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : /\.(js|cjs|mjs)$/.test(e.name) ? [path.join(d, e.name)] : []));

test('identité : tous les champs PRODUCT utilisés dans src sont définis', () => {
  const missing = files('src').flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/\bPRODUCT\.([a-zA-Z]+)/g)].filter((m) => PRODUCT[m[1]] === undefined).map((m) => `${f} : ${m[1]}`));
  assert.deepEqual(missing, []);
});

test('identité : créateur et éditeur coexistent, y compris dans les crédits des pièces du logiciel', () => {
  assert.equal(PRODUCT.creator, 'Jessy Piacentini');
  assert.match(PRODUCT.signature, /Créé par Jessy Piacentini · Édité par Piacentini Labs/);
  assert.match(fs.readFileSync('src/UI/MainWindow/index.html', 'utf8'), /id="brand-by">Créé par Jessy Piacentini</);
  assert.match(PROVENANCE, /Jessy Piacentini, 2026/);
  // les morceaux du projet Mutopia gardent leurs auteurs, graveurs et licences
  for (const p of SOURCED) assert.doesNotMatch(JSON.stringify(p), /Piacentini/);
});

test('identité : éditeur, licence et copyright publics', () => {
  assert.equal(PRODUCT.publisher, 'Piacentini Labs');
  assert.equal(PRODUCT.license, 'GPL-3.0-only');
  assert.match(copyright(new Date('2027-01-02')), /^© 2026–2027 Piacentini Labs\./);
});
