// PianoMaster — Relecture humaine d'une traduction : tableaux CSV à remplir, puis reprise des corrections
//   node --expose-internals scripts/Langues/relecture.mjs en --exporter <dossier>
//   node --expose-internals scripts/Langues/relecture.mjs en --reprendre <fichier.csv>              → contrôle seulement
//   node --expose-internals scripts/Langues/relecture.mjs en --reprendre <fichier.csv> --ecrire     → applique
// Les CSV s'ouvrent dans un tableur (UTF-8, séparateur « ; »). Le relecteur ne remplit que « Correction » et « Remarque ».
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { collect, check } from './textes.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const HEADER = ['Identifiant', 'Emplacement', 'Français', 'Traduction', 'Correction', 'Remarque'];
/** Ordre de relecture : ce que tout le monde voit d'abord. */
const PARTS = [['1-interface', /^(UI|Core)\//], ['2-lecons', /^Learning\/Course\//], ['3-lexique', /^Learning\/Glossary\//], ['4-progression-et-catalogue', /./]];

/** Un tableur prend « + noire pointée » pour une formule : une apostrophe est ajoutée devant, et retirée à la reprise. */
const shield = (s) => (/^'*[=+@-]/.test(s) ? `'${s}` : s);
const unshield = (s) => (/^'+[=+@-]/.test(s) ? s.slice(1) : s);

export const toCsv = (rows) => `\uFEFF${rows.map((r) => r.map((c) => `"${shield(String(c ?? '')).replace(/"/g, '""')}"`).join(';')).join('\r\n')}\r\n`;

/** Lit un CSV (guillemets doublés, retours à la ligne dans une cellule, séparateur « ; » ou « , »). */
export function fromCsv(text) {
  const s = text.replace(/^\uFEFF/, '');
  const sep = /^[^\r\n]*?;/.test(s) ? ';' : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map(unshield));
}

/** Répartit les textes par partie : [[nom, lignes]…]. Un texte partagé n'apparaît qu'une fois. */
export function reviewTables(found, catalog) {
  const tables = PARTS.map(([name]) => [name, [HEADER]]);
  for (const [key, files] of found) {
    const list = [...files];
    const i = PARTS.findIndex(([, re]) => list.some((f) => re.test(f)));
    tables[i][1].push([key, [...new Set(list.map((f) => path.basename(f, '.js')))].slice(0, 3).join(', '), key.replace(/^[^:\s]+::/, ''), catalog[key] ?? '', '', '']);
  }
  return tables;
}

/** Corrections d'un tableau relu : { changes, refused } ; une correction qui casse une variable ou une balise est refusée. */
export function corrections(rows, found, catalog) {
  const col = Object.fromEntries(HEADER.map((h) => [h, rows[0].indexOf(h)]));
  if (col.Identifiant < 0 || col.Correction < 0) throw new Error('Colonnes « Identifiant » et « Correction » introuvables.');
  const changes = {};
  const refused = [];
  for (const r of rows.slice(1)) {
    const key = r[col.Identifiant];
    const value = (r[col.Correction] || '').trim();
    if (!value || value === catalog[key]) continue;
    if (!found.has(key)) { refused.push([key, 'texte inconnu']); continue; }
    const c = check(new Map([[key, found.get(key)]]), { [key]: value });
    const why = [c.variables.length && 'variables', c.tags.length && 'balises', c.quotes.length && 'guillemet droit'].filter(Boolean);
    if (why.length) refused.push([key, why.join(', ')]); else changes[key] = value;
  }
  return { changes, refused };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [lang, action, target] = process.argv.slice(2);
  const file = path.join(root, 'src/Resources/Langues', lang || '', 'textes.json');
  if (!target || !['--exporter', '--reprendre'].includes(action) || !fs.existsSync(file)) { console.error('Usage : voir l\'en-tête du script.'); process.exit(2); }
  const catalog = JSON.parse(fs.readFileSync(file, 'utf8'));
  const found = await collect();
  if (action === '--exporter') {
    fs.mkdirSync(target, { recursive: true });
    for (const [name, rows] of reviewTables(found, catalog)) {
      const out = path.join(target, `${lang}-${name}.csv`);
      if (fs.existsSync(out)) { console.error(`${out} existe déjà : non remplacé (il peut contenir une relecture).`); process.exitCode = 1; continue; }
      fs.writeFileSync(out, toCsv(rows));
      console.log(`${out} : ${rows.length - 1} textes`);
    }
  } else {
    const { changes, refused } = corrections(fromCsv(fs.readFileSync(target, 'utf8')), found, catalog);
    for (const [k, v] of Object.entries(changes)) console.log(`- ${catalog[k]}\n+ ${v}`);
    for (const [k, why] of refused) console.log(`REFUSÉ (${why}) : ${k}`);
    console.log(`${Object.keys(changes).length} correction(s) valable(s), ${refused.length} refusée(s).`);
    if (process.argv.includes('--ecrire') && Object.keys(changes).length) {
      const before = fs.readFileSync(file, 'utf8');
      fs.writeFileSync(file, JSON.stringify({ ...catalog, ...changes }, null, before.match(/\n( +)"/)?.[1] || 1) + (before.endsWith('\n') ? '\n' : ''));
      console.log('Catalogue mis à jour.');
    }
  }
}
