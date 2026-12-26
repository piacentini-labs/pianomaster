// 2.2, 2.3 — anglais, néerlandais, allemand, espagnol, italien et portugais (à l'essai) : catalogue complet, et mêmes leçons, jeux, exercices, lexique et répertoire qu'en français.
// La langue est fixée au chargement : le relevé de chaque langue est fait dans son propre processus.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fillText, elide, contract, lower, ordinal, LANGUAGES, REFERENCE, selectableLanguages } from '../../src/Core/I18n/i18n.js';

const TRIAL = selectableLanguages().filter((c) => c !== REFERENCE);
const run = promisify(execFile);
const got = {};
const releve = async (lang) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-langue-'));
  try {
    const { stderr } = await run(process.execPath, ['tests/Unitaires/langue/releve.mjs', path.join(dir, 'r.json')], { env: { ...process.env, PIANOMASTER_LANG: lang, NODE_OPTIONS: '' } });
    assert.doesNotMatch(stderr, /illisible|Error/);
    got[lang] = JSON.parse(fs.readFileSync(path.join(dir, 'r.json'), 'utf8'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};
before(() => Promise.all([REFERENCE, ...TRIAL].map(releve)));

test('questions en français : bonne réponse présente, aucun choix en double', () => assert.deepEqual(got.fr.errors, []));

for (const lang of TRIAL) test(`${LANGUAGES[lang].name} : mêmes contenus qu\'en français : étapes, notes, nombre de choix, place de la bonne réponse, morceaux proposés`, () => {
  const [a, b] = [got.fr.structure, got[lang].structure];
  assert.ok(Object.keys(a).length > 10000);
  assert.deepEqual(Object.keys(b), Object.keys(a));
  assert.deepEqual(Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])), []);
});

for (const lang of TRIAL) test(`${LANGUAGES[lang].name} : bonne réponse toujours présente, aucun choix en double après traduction`, () => assert.deepEqual(got[lang].errors, []));

test('textes anglais : plus de ponctuation ni de lettres françaises (hors titres d\'œuvres et noms Do-Ré-Mi)', () => {
  const names = /solfège|Frère|François|Fauré|Étude|Élise|Für|Götter|Ré♭?\d?|appoggiature|Czerny|Schwätzer/g;
  const left = Object.entries(got.en.texts).filter(([, v]) => /[éèêàùçœôîû«»]| [:;](?= )|\d %/i.test(v.replace(names, '')));
  assert.deepEqual(left.slice(0, 5), []);
});

for (const lang of TRIAL) test(`${LANGUAGES[lang].name} : un texte pour chaque texte français, mêmes balises, variables connues`, () => {
  const catalog = JSON.parse(fs.readFileSync(`src/Resources/Langues/${lang}/textes.json`, 'utf8'));
  const ref = JSON.parse(fs.readFileSync('traductions/reference-fr.json', 'utf8'));
  assert.deepEqual(Object.keys(catalog).sort(), Object.keys(ref).sort());
  const tags = (s) => (s.match(/<\/?[a-z][^>]*>/g) || []).map((x) => x.replace(/"[^"]*"/g, '""')).sort().join();
  for (const [k, v] of Object.entries(catalog)) {
    assert.ok(v.trim(), k);
    assert.equal(tags(v), tags(k), k);
    const known = new Set([...k.matchAll(/\{(\d+)\}/g)].map((m) => m[1]));
    for (const m of v.matchAll(/\{(\d+)/g)) assert.ok(known.has(m[1]), `${k} : variable ${m[1]} inconnue`);
  }
});

test('textes néerlandais : plus de ponctuation ni de mots français, aucun mode en anglais', () => {
  // lettres accentuées de l'orthographe néerlandaise (één, vóór, geïmporteerd…) et titres d'œuvres
  const known = /(?<!\p{L})[eé]én\p{L}*|\p{L}*[ëïöü]\p{L}*|(?<!\p{L})(?:vóór|dé|hé)(?!\p{L})|\d à (?=\d)|Ah! vous dirai-je, maman|Hézaine/giu;
  const left = Object.entries(got.nl.texts).filter(([, v]) => /[éèêàùçœôîû«»]| [:;](?= )|\d %|\b(?:major|minor|une|est|avec|pour|dans|sur|vous|votre)\b/i.test(v.replace(known, 'x')));
  assert.deepEqual(left.slice(0, 5), []);
});

test('textes allemands : plus de ponctuation ni de mots français, tonalités et altérations à l\'allemande', () => {
  const known = /Ah! vous dirai-je, maman|Hézaine|„Solfège“|Major-7|When the Saints|Frère Jacques|Fauré|Études?|Élise|à la|crème/giu;
  const values = Object.entries(got.de.texts).map(([k, v]) => [k, v.replace(known, 'x')]);
  assert.deepEqual(values.filter(([, v]) => /[éèêàùçœôîû«»]| [:;](?= )|\d%|(?<!\p{L})(?:une|est|avec|pour|dans|sur|vous|votre|major|minor|the|and)(?!\p{L})/iu.test(v)).slice(0, 5), []);
  // jamais « H♭ », « Cis♯ » : l'altération est dans le nom (B, Cis, Des)
  assert.deepEqual(values.filter(([, v]) => /(?<!\p{L})(?:H♭|[A-H](?:is|es|s)[♯♭])/u.test(v)).slice(0, 5), []);
  assert.deepEqual(values.filter(([, v]) => /(?<![\p{L}\d])1 (?:Schläge|Halbtöne|Kreuze|Bes|Noten)(?!\p{L})/u.test(v)).slice(0, 5), []);
  assert.ok(values.some(([, v]) => v.includes('T T ½ T T T ½')) === false, 'formule des gammes : GT');
});

test('textes espagnols : ponctuation espagnole, ni mots français ni usted, réponses au bon genre et au bon nombre', () => {
  const known = /Ah! vous dirai-je, maman|Hézaine|When the Saints|Frère Jacques|Fauré|À la claire fontaine/giu;
  const values = Object.entries(got.es.texts).map(([k, v]) => [k, v.replace(known, 'x')]);
  assert.deepEqual(values.filter(([, v]) => /[èêàùçœôîû]| [:;](?= |$)|\p{L} [!?](?= |$)|\d%|« | »|(?<!\p{L})(?:est|avec|pour|dans|sur|vous|votre|quinte|tierce|Ré|major|minor|the|and|usted|ustedes)(?!\p{L})/iu.test(v)).slice(0, 5), []);
  assert.deepEqual(values.filter(([, v]) => /\p{L}\?(?!\p{L})/u.test(v) && !v.includes('¿')).slice(0, 5), [], 'question sans « ¿ »');
  assert.deepEqual(values.filter(([, v]) => /(?<![\p{L}\d.,/])1 (?:tiempos|semitonos|sostenidos|bemoles|notas)(?!\p{L})/u.test(v)).slice(0, 5), []);
  assert.deepEqual(values.filter(([, v]) => /\d\.º (?:línea|nota|inversión)|\d\.ª (?:espacio|dedo|tiempo)|[13]\.º (?:espacio|dedo|tiempo)/u.test(v)).slice(0, 5), [], 'rangs accordés');
});

test('textes italiens : ponctuation italienne, ni mots français, articles et élisions justes, réponses au bon genre et au bon nombre', () => {
  const known = /Ah! vous dirai-je, maman|Hézaine|When the Saints|Frère Jacques|Fauré|À la claire fontaine/giu;
  const values = Object.entries(got.it.texts).map(([k, v]) => [k, v.replace(known, 'x').replace(/<[^>]+>/g, '')]);
  const none = (re, why) => assert.deepEqual(values.filter(([, v]) => re.test(v)).slice(0, 5), [], why);
  none(/[çœôîûâêë]| [:;](?= |$)|\p{L} [!?](?= |$)|\d %|« | »|(?<!\p{L})(?:est|avec|pour|dans|sur|vous|votre|quinte (?:juste|au)|tierce|Ré|major|minor|the|and)(?!\p{L})/iu, 'français ou ponctuation');
  none(/(?<!\p{L})(?:perchè|poichè|finchè|nè|qual'è|pò)(?!\p{L})/iu, 'accents');
  none(/(?<!\p{L})(?:il|al|del|dal|nel|sul) (?:8|11)(?!\d|\/)/iu, 'élision devant 8 et 11');
  none(/(?<!\p{L})(?:un|il) (?:altra|ottava|armatura|abilità|spartito|strumento|studio|schermo|accordo(?<=il accordo)|esercizio(?<=il esercizio))(?!\p{L})/iu, 'articles');
  none(/(?<![\p{L}\d.,/–-])1 (?:tempi|semitoni|bemolli|note|battute|lezioni)(?!\p{L})/u, 'singulier');
  none(/\dº (?:linea|nota|volta|battuta)|\dª (?:spazio|dito|tempo|rivolto|taglio)|(?<!\p{L})(?:la|una|alla|della|sulla|nella) \dº/u, 'rangs accordés');
});

test('textes portugais : orthographe du Portugal, ni mots français, contractions et accords justes, tutoiement', () => {
  const known = /Ah! vous dirai-je, maman|Hézaine|When the Saints|Frère Jacques|Fauré|À la claire fontaine|La Candeur|L'Arabesque|La Petite Réunion|Progrès|Tendre fleur|Parabéns a você/giu;
  const values = Object.entries(got.pt.texts).map(([k, v]) => [k, v.replace(known, 'x').replace(/<[^>]+>/g, '')]);
  const none = (re, why) => assert.deepEqual(values.filter(([, v]) => re.test(v)).slice(0, 5), [], why);
  none(/[œîûë]| [:;](?= |$)|\p{L} [!?](?= |$)|\d %|« | »|(?<!\p{L})(?:est|avec|pour|dans|sur|vous|votre|quinte|tierce|major|minor|the|and)(?!\p{L})/iu, 'français ou ponctuation');
  none(/(?<!\p{L})(?:você|vocês|tela|mouse|salvar|usuário|semitom|semitons|metrônomo|tônica|harmônic[ao]s?|gênero)(?!\p{L})/iu, 'formes du Brésil');
  none(/(?<!\p{L})(?:Do|Fa|La)[♯♭]|(?<!\p{L})(?:Do|Fa|La)(?= –|,)/u, 'Dó, Fá, Lá');
  none(/(?<!\p{L})(?:em (?:o|a|os|as|este|esta)|de (?:este|esta|estes|estas)|por (?:o|a|os|as)|a (?:o|os|as)) /u, 'contractions');
  none(/(?<![\p{L}\d.,/–-]|(?:,| e) )1 (?:tempos|meios-tons|bemóis|sustenidos|notas|compassos|lições)(?!\p{L})/u, 'singulier');
  none(/\d\.º (?:linha|nota|vez|oitava|inversão)|\d\.ª (?:espaço|dedo|tempo|compasso|grau)/u, 'rangs accordés');
});

test('valeurs d\'une traduction et rangs', () => {
  assert.equal(fillText('{0} chord{0# has|s have}', [1]), '1 chord has');
  assert.equal(fillText('{0} chord{0# has|s have}', [3]), '3 chords have');
  assert.equal(fillText('A{0? B|}', ['']), 'A');
  assert.deepEqual([1, 2, 3, 4, 11, 21].map((n) => ordinal(n, { language: 'en' })), ['1st', '2nd', '3rd', '4th', '11th', '21st']);
  assert.deepEqual([ordinal(1), ordinal(1, { feminine: true }), ordinal(2)], ['1er', '1re', '2e']);
  assert.deepEqual([1, 2].map((n) => ordinal(n, { language: 'nl' })), ['1e', '2e']);
  assert.deepEqual([1, 2].map((n) => ordinal(n, { language: 'de' })), ['1.', '2.']);
  assert.deepEqual([1, 2, 3, 4, 11, 13].map((n) => ordinal(n, { language: 'es' })), ['1.er', '2.º', '3.er', '4.º', '11.º', '13.º']);
  assert.equal(ordinal(3, { feminine: true, language: 'es' }), '3.ª');
  assert.deepEqual([ordinal(1, { language: 'pt' }), ordinal(3, { feminine: true, language: 'pt' })], ['1.º', '3.ª']);
  const pt = (text, ...v) => fillText(...contract(text, v));
  assert.deepEqual([pt('a nota de {0}', 'o acorde de Sol'), pt('Em {0}, para', 'a pauta de baixo'), pt('volta a {0}', 'a primeira nota'), pt('por <b>{0}</b>', 'os polegares'), pt('em {0}', 'este compasso'), pt('em {0}', 'as duas mãos'), pt('de {0} a {1}', 'Dó', 'Fá'), pt('de {0}', 'a duas mãos'), pt('de {0}: {0}', 'o Dó'), pt('{0} de {1}', 3, 8)],
    ['a nota do acorde de Sol', 'Na pauta de baixo, para', 'volta à primeira nota', 'pelos <b>polegares</b>', 'neste compasso', 'nas duas mãos', 'de Dó a Fá', 'de a duas mãos', 'de o Dó: o Dó', '3 de 8']);
  assert.deepEqual([ordinal(1, { language: 'it' }), ordinal(1, { feminine: true, language: 'it' })], ['1º', '1ª']);
  const it = (text, ...v) => fillText(elide(text, v), v);
  assert.deepEqual([it('al {0}%', 80), it('al {0}%', 90), it('sul {0} del brano', '8%'), it('Il {0}%', 11), it('con il {0}%', 1), it('il {0}', '1/3/2026'), it('il {0}', '8/12/2026'), it('il {0}º tempo', 1), it('{0} brani', 8)],
    ["all'80%", 'al 90%', "sull'8% del brano", "L'11%", "con l'1%", 'il 1/3/2026', "l'8/12/2026", 'il 1º tempo', '8 brani']);
  assert.deepEqual(['Halbe Note', 'Große Terz', 'Moll', 'Achtelnote', 'Die 1. Note'].map((s) => lower(s, 'de')), ['halbe Note', 'große Terz', 'Moll', 'Achtelnote', 'die 1. Note'], 'un nom allemand garde sa majuscule');
});

test('formes et clés : aucun mot français assemblé dans le code, « G » reste en majuscule', () => {
  for (const lang of TRIAL) assert.deepEqual(Object.entries(got[lang].texts).filter(([, v]) => /(?<!\p{L})(?:puis|g-sleutel|f-sleutel)(?!\p{L})/u.test(v)).slice(0, 3), [], lang);
  assert.ok(Object.values(got.fr.texts).some((v) => /Forme AB : A puis B/.test(v)));
});
