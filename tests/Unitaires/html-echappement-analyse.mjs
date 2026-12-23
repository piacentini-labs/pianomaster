// PianoMaster 2.2 — Analyse statique de l'échappement HTML de l'interface (utilisée par html-echappement-2-2.test.mjs).
// Module sans test : le motif *.test.mjs ne l'exécute pas.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../src/', import.meta.url));

const DATA = /\.(title|name|composer|artist|arranger|label|comment|text|message|path|file_name|fileName|tags|genre|subgenre|description|prompt|reason|error|note|detail|source|version_label|original_title)\b/;
const SAFE = /^(esc|escAttr|icon|Number|Math\.|String\(Math|fmt|format|formatDuration|levelBadge|switchHtml|ring|barChart|lineChart|pct|nn|noteName|initials|coverStyle|plural|t\(|tip)/;

/** Même expression sans les balises de traduction : la revue reste comparable d'une version à l'autre. */
function flat(text) {
  let out = text;
  for (let before = ''; before !== out;) { before = out; out = out.replace(/\$\{tx`((?:[^`$\\]|\\.|\$(?!\{)|\$\{[^{}`]*\})*)`\}/g, '$1').replace(/\btx\(('(?:[^'\\]|\\.)*')\)/g, '$1'); }
  return out.replace(/\btx`/g, '`');
}

/** Expressions ${…} des gabarits HTML (imbrication gérée) qui lisent un champ de donnée hors esc(). */
export function unescapedDataExpressions(src) {
  const exprs = [];
  const tpls = [];
  const skipString = (i) => { const q = src[i]; i++; while (i < src.length && src[i] !== q) { if (src[i] === '\\') i++; i++; } return i + 1; };
  function template(start) {
    let j = start + 1;
    let raw = '';
    while (j < src.length) {
      const c = src[j];
      if (c === '\\') { raw += src.slice(j, j + 2); j += 2; continue; }
      if (c === '`') break;
      // 2.2 — texte balisé pour la traduction (${tx`…`}) : ses expressions appartiennent au gabarit HTML qui le contient
      const inlineText = c === '$' && /^\$\{tx`/.test(src.slice(j, j + 5));
      if (inlineText) {
        const before = exprs.length;
        const end = template(j + 4);
        for (let k = before; k < exprs.length; k++) if (exprs[k].tpl === j + 4) exprs[k].tpl = start;
        raw += tpls.at(-1).raw;
        j = end + 2;
        continue;
      }
      if (c === '$' && src[j + 1] === '{') {
        const e = expr(j + 2);
        exprs.push({ text: e.text.trim(), tpl: start });
        raw += '${…}';
        j = e.end + 1;
        continue;
      }
      raw += c;
      j++;
    }
    tpls.push({ start, raw });
    return j;
  }
  function expr(start) {
    let depth = 1;
    let j = start;
    while (j < src.length) {
      const c = src[j];
      if (c === '`') { j = template(j) + 1; continue; }
      if (c === "'" || c === '"') { j = skipString(j); continue; }
      if (c === '/' && src[j + 1] === '/') { while (j < src.length && src[j] !== '\n') j++; continue; }
      if (c === '{') depth++;
      if (c === '}' && !--depth) return { end: j, text: src.slice(start, j) };
      j++;
    }
    return { end: j, text: src.slice(start, j) };
  }
  for (let i = 0; i < src.length;) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; continue; }
    if (c === "'" || c === '"') { i = skipString(i); continue; }
    if (c === '`') { i = template(i) + 1; continue; }
    i++;
  }
  const html = new Map(tpls.map((t) => [t.start, /<[a-z]/i.test(t.raw)]));
  return exprs
    .filter((e) => html.get(e.tpl) && DATA.test(e.text) && !SAFE.test(e.text))
    .filter((e) => DATA.test(e.text.replace(/esc\((?:[^()]|\([^()]*\))*\)/g, 'E')))
    .map((e) => flat(e.text).replace(/\s+/g, ' ').slice(0, 150));
}

export const uiFiles = () => {
  const out = [];
  const walk = (d) => { for (const x of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, x.name); if (x.isDirectory()) walk(p); else if (p.endsWith('.js')) out.push(p); } };
  walk(path.join(root, 'UI'));
  return out;
};

export const currentEntries = () => uiFiles().flatMap((f) => unescapedDataExpressions(fs.readFileSync(f, 'utf8')).map((e) => `${path.relative(root, f).split(path.sep).join('/')} | ${e}`));
