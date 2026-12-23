// PianoMaster — Textes à traduire : relevé dans le code, contrôle et préparation des catalogues
//   node --expose-internals scripts/Langues/textes.mjs            → bilan de chaque langue
//   node --expose-internals scripts/Langues/textes.mjs --ecrire   → met à jour traductions/ (textes manquants, vides)
// Le français reste dans le code (tx`…`) : il sert de clé. L'analyseur est celui fourni avec Node.js (aucune dépendance).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const src = path.join(root, 'src');
const { textKey, fillText, LANGUAGES, REFERENCE } = await import(pathToFileURL(path.join(src, 'Core/I18n/i18n.js')).href);

/** Tous les textes du code : Map clé → { files, attribute }. */
export async function collect() {
  const acorn = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn');
  const found = new Map();
  const add = (key, file) => { const k = key.includes('::') ? key : textKey(key); if (!/\p{L}/u.test(k)) return; if (!found.has(k)) found.set(k, new Set()); found.get(k).add(file); };
  for (const f of fs.readdirSync(src, { recursive: true }).map((x) => x.replace(/\\/g, '/')).filter((x) => x.endsWith('.js') && !x.startsWith('Core/I18n/')).sort()) {
    const code = fs.readFileSync(path.join(src, f), 'utf8');
    if (!/\btxc?[(`]/.test(code)) continue;
    const visit = (n) => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) { n.forEach(visit); return; }
      if (n.type === 'TaggedTemplateExpression' && n.tag.name === 'tx') add(n.quasi.quasis.reduce((a, q, i) => a + (i ? `{${i - 1}}` : '') + q.value.cooked, ''), f);
      if (n.type === 'CallExpression' && n.callee.name === 'tx' && typeof n.arguments[0]?.value === 'string') add(n.arguments[0].value, f);
      if (n.type === 'CallExpression' && n.callee.name === 'txc') add(`${n.arguments[0].value}::${textKey(n.arguments[1].value)}`, f);
      for (const [k, v] of Object.entries(n)) if (k !== 'type' && v && typeof v === 'object') visit(v);
    };
    visit(acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' }).body);
  }
  // valeurs enregistrées en français et traduites à l'affichage (Core/Services/shown-piece.js)
  const { fullCatalog } = await import(pathToFileURL(path.join(src, 'MIDI/Library/catalog.js')).href);
  const { GENRE_NAMES } = await import(pathToFileURL(path.join(src, 'MIDI/Library/analysis.js')).href);
  for (const p of fullCatalog()) for (const v of [p.title, p.composer, p.genre, p.provenance, p.license, p.handsInfo, ...(p.skills || [])]) if (v) add(v, 'MIDI/Library/catalog.js');
  for (const g of GENRE_NAMES) add(g, 'MIDI/Library/analysis.js');
  return found;
}

const names = (s) => [...new Set([...s.matchAll(/\{(\d+)/g)].map((m) => m[1]))].sort().join();
const tags = (s) => (s.match(/<\/?[a-z][^>]*>/gi) || []).map((x) => x.replace(/\{\d+[^}]*\}/g, '{}').replace(/"[^"]*"/g, '""')).sort().join('');

/** Défauts d'un catalogue : textes absents, en trop, variables inconnues, balises différentes, guillemet droit ajouté. */
export function check(found, catalog) {
  const out = { missing: [], extra: Object.keys(catalog).filter((k) => !found.has(k)), variables: [], tags: [], quotes: [] };
  for (const key of found.keys()) {
    const v = catalog[key];
    if (!v) { out.missing.push(key); continue; }
    const allowed = names(key).split(',');
    if (names(v).split(',').some((n) => n && !allowed.includes(n)) || /\{\d+[#?][^}|]*\}/.test(v)) out.variables.push(key);
    if (tags(fillText(v.replace(/\{(\d+)\}/g, '\u0001$1\u0002'), [])) !== tags(key)) out.tags.push(key);
    // un texte peut se trouver dans un attribut title="…" : un guillemet droit l'interromprait
    if (/"/.test(v.replace(/<[^>]*>/g, '')) && !/"/.test(key.replace(/<[^>]*>/g, ''))) out.quotes.push(key);
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const found = await collect();
  const words = (list) => list.reduce((n, k) => n + k.replace(/^.*::/, '').replace(/<[^>]*>|\{\d+\}/g, ' ').split(/\s+/).filter((w) => /\p{L}/u.test(w)).length, 0);
  console.log(`Français (référence) : ${found.size} textes, ${words([...found.keys()])} mots.`);
  const write = process.argv.includes('--ecrire');
  const dir = path.join(root, 'traductions');
  for (const code of Object.keys(LANGUAGES).filter((c) => c !== REFERENCE)) {
    const shipped = path.join(src, 'Resources/Langues', code, 'textes.json');
    const draft = path.join(dir, `${code}.json`);
    const file = fs.existsSync(shipped) ? shipped : draft;
    const now = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    const r = check(found, now);
    console.log(`${LANGUAGES[code].name} (${code}) : ${found.size - r.missing.length} traduits, ${r.missing.length} à traduire, ${r.extra.length} en trop, ${r.variables.length + r.tags.length + r.quotes.length} à corriger.`);
    if (process.argv.includes('--details')) for (const k of ['extra', 'variables', 'tags', 'quotes']) for (const x of r[k]) console.log(`  ${k} : ${x.slice(0, 160)}  ⇒  ${(now[x] || '').slice(0, 160)}`);
    if (write && file === draft) fs.writeFileSync(draft, `${JSON.stringify(Object.fromEntries([...found.keys()].map((k) => [k, now[k] || ''])), null, 1)}\n`);
  }
  if (write) fs.writeFileSync(path.join(dir, 'reference-fr.json'), `${JSON.stringify(Object.fromEntries([...found].map(([k, f]) => [k, [...f].map((x) => path.basename(x, '.js')).join(', ')])), null, 1)}\n`);
  process.exit(0);
}
