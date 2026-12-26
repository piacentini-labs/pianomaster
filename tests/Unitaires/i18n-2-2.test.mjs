// 2.2 — socle multilingue : repli sur le français, pluriels, contrôle des catalogues, clés employées, notation séparée
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { LANGUAGES, REFERENCE, availableLanguages, selectableLanguages, resolveLanguage, createI18n, catalogEntries, compareCatalogs } from '../../src/Core/I18n/i18n.js';
import { DEFAULT_SETTINGS, CHOICES, validateSettings } from '../../src/Core/Configuration/defaults.js';
import { DEXTERITY, dexterityResults } from '../../src/Learning/Exercises/dexterity.js';
import { degreeChords } from '../../src/Piano/Scales/theory.js';

const DIR = 'src/Resources/Langues';
const read = (code) => JSON.parse(fs.readFileSync(path.join(DIR, code, 'interface.json'), 'utf8'));
const fr = read('fr');

test('langues : disponibles et à l\'essai ; aucune langue à l\'essai n\'est annoncée comme disponible', () => {
  assert.deepEqual(availableLanguages(), ['fr']);
  assert.deepEqual(Object.keys(LANGUAGES), ['fr', 'en', 'nl', 'de', 'es', 'it', 'pt']);
  assert.deepEqual(CHOICES['general.language'], ['auto', 'fr', 'en', 'nl', 'de', 'es', 'it', 'pt']);
  assert.deepEqual(selectableLanguages(), ['fr', 'en', 'nl', 'de', 'es', 'it', 'pt']);
  for (const code of selectableLanguages()) assert.ok(fs.existsSync(path.join(DIR, code, 'interface.json')), code);
});

test('langues proposées : nom seul dans l\'interface ; l\'état des traductions figure dans TRANSLATIONS.md, en français et en anglais', () => {
  const doc = fs.readFileSync('TRANSLATIONS.md', 'utf8');
  for (const words of ['validation humaine complète', 'complete human validation']) assert.ok(doc.includes(words), words);
  for (const code of selectableLanguages()) assert.ok(doc.includes(`| \`${code}\` |`), code);
  const reference = Object.keys(JSON.parse(fs.readFileSync('traductions/reference-fr.json', 'utf8')).textes ?? JSON.parse(fs.readFileSync('traductions/reference-fr.json', 'utf8')));
  assert.ok(reference.length > 100);
  assert.deepEqual(reference.filter((t) => /validation humaine|traduction (?:à relire|automatique|non)|outils? (?:logiciels? )?de traduction/i.test(t)), []);
});

test('langue employée : réglage, puis système, puis français', () => {
  const two = ['fr', 'en'];
  assert.equal(resolveLanguage('auto', 'en-US', two), 'en');
  assert.equal(resolveLanguage('auto', 'ja-JP', two), REFERENCE);
  assert.equal(resolveLanguage('fr', 'en-US', two), 'fr');
  assert.equal(resolveLanguage('auto', 'en-US'), 'fr', 'langue non proposée : français');
});

test('réglage de langue : ancien fichier accepté, valeur inconnue refusée, notation inchangée', () => {
  assert.equal(DEFAULT_SETTINGS.general.language, 'auto');
  const old = validateSettings({ general: { noteNames: 'en' } });
  assert.deepEqual([old.general.noteNames, old.general.language], ['en', 'auto']);
  assert.equal(validateSettings({ general: { language: 'ja' } }).general.language, 'auto');
  assert.equal(resolveLanguage('auto', 'en-US', ['fr'], selectableLanguages()), 'fr', 'jamais choisi automatiquement');
  assert.equal(resolveLanguage('auto', 'nl-BE', ['fr'], selectableLanguages()), 'fr', 'jamais choisi automatiquement');
  assert.equal(resolveLanguage('auto', 'de-AT', ['fr'], selectableLanguages()), 'fr', 'jamais choisi automatiquement');
  assert.equal(resolveLanguage('auto', 'es-MX', ['fr'], selectableLanguages()), 'fr', 'jamais choisi automatiquement');
  assert.equal(resolveLanguage('auto', 'it-IT', ['fr'], selectableLanguages()), 'fr', 'jamais choisi automatiquement');
  assert.equal(resolveLanguage('auto', 'pt-PT', ['fr'], selectableLanguages()), 'fr', 'jamais choisi automatiquement');
  for (const code of ['en', 'nl', 'de', 'es', 'it', 'pt']) assert.equal(resolveLanguage(code, 'fr-FR', ['fr'], selectableLanguages()), code);
});

test('traduction : variables, pluriels et repli sur le français', () => {
  const i = createI18n({ fr: { a: 'Bonjour {name}', n: { one: '{count} leçon', other: '{count} leçons' }, only: 'français' }, en: { a: 'Hello {name}', n: { one: '{count} lesson', other: '{count} lessons' } } });
  assert.equal(i.t('n', { count: 0 }), '0 leçon');
  i.setLanguage('en');
  assert.equal(i.t('a', { name: '$&' }), 'Hello $&');
  assert.equal(i.t('n', { count: 0 }), '0 lessons');
  assert.equal(i.t('only'), 'français');
  assert.equal(i.t('absente.partout'), 'absente.partout');
  assert.equal(i.t('constructor'), 'constructor');
  assert.equal(i.setLanguage('xx'), 'fr');
});

test('catalogues : mêmes clés et mêmes variables que le français, aucun texte vide', () => {
  for (const code of fs.readdirSync(DIR)) assert.deepEqual(compareCatalogs(fr, read(code)), { missing: [], extra: [], empty: [], variables: [] }, code);
  assert.deepEqual(compareCatalogs({ a: '{x}', b: 'b' }, { a: '{y}', c: ' ' }), { missing: ['b'], extra: ['c'], empty: ['c'], variables: ['a'] });
});

test('clés employées dans le code : toutes présentes dans le catalogue français', () => {
  const keys = new Set(catalogEntries(fr).map(([k]) => k));
  const files = fs.readdirSync('src', { recursive: true }).filter((f) => /\.(js|html)$/.test(f));
  let used = 0;
  for (const f of files) {
    const text = fs.readFileSync(path.join('src', f), 'utf8');
    const found = [...text.matchAll(/(?<![\w.])t\('([\w-]+(?:\.[\w-]+)+)'/g), ...text.matchAll(/data-i18n(?:-[a-z-]+)?="([\w.-]+)"/g)];
    for (const [, k] of found) { used++; assert.ok(keys.has(k), `${f} : ${k}`); }
  }
  assert.ok(used > 40, String(used));
  const app = fs.readFileSync('src/UI/MainWindow/app.js', 'utf8');
  const nav = app.slice(app.indexOf('const NAV = ['), app.indexOf('];', app.indexOf('const NAV = [')));
  for (const [, id] of nav.matchAll(/id: '(\w+)'/g)) assert.ok(fr.nav.pages[id], id);
  for (const [, id] of nav.matchAll(/section: '(\w+)'/g)) assert.ok(fr.nav.sections[id] && (id === 'application' || fr.nav.hints[id]), id);
});

test('dextérité : étape reconnue par son identifiant ; anciennes séances toujours reconnues par leur titre', () => {
  const s = { mode: 'play', accuracy: 92, coverage: 1 };
  assert.ok(dexterityResults([{ ...s, exercise: { dexterityId: 'dx-02', title: 'Dexterity — translated' } }])['dx-02'].passed);
  assert.ok(dexterityResults([{ ...s, exercise: { title: DEXTERITY[1].spec.title } }])['dx-02'].passed);
});

test('accords des degrés : qualité codée, noms français inchangés', () => {
  const c = degreeChords(0, 0);
  assert.deepEqual(c.map((x) => x.quality), ['maj', 'min', 'min', 'maj', 'maj', 'min', 'dim']);
  assert.deepEqual([c[1].fr, c[1].en, c[6].fr, c[6].roman], ['Ré mineur', 'Dm', 'Si diminué', 'vii°']);
});
