// PianoMaster — Langue de l'interface (fonctions pures, testées ; utilisées par l'application et par l'interface)
// Le français est la langue de référence et le repli : un texte absent d'une autre langue s'affiche en français.
// La langue de l'interface est indépendante du nom des notes (general.noteNames).
// Deux catalogues par langue (Resources/Langues/<code>/) :
//   interface.json — clés nommées, lues par t(clé) ;
//   textes.json    — le texte français sert de clé, lu par tx`Étape ${n} sur ${total}` (clé « Étape {0} sur {1} »).
// La langue est fixée au démarrage (les cours sont construits au chargement) : en changer redémarre PianoMaster.
import fr from '../../Resources/Langues/fr/interface.json' with { type: 'json' };

import { REFERENCE, LANGUAGES } from './langues.js';
export { REFERENCE, LANGUAGES, availableLanguages, selectableLanguages, resolveLanguage } from './langues.js';

const lookup = (catalog, key) => key.split('.').reduce((o, k) => (o != null && Object.hasOwn(Object(o), k) ? o[k] : undefined), catalog);

/** Traducteur indépendant (les tests en créent un par langue). */
export function createI18n(catalogs = { [REFERENCE]: fr }) {
  let language = REFERENCE;
  const locale = () => LANGUAGES[language]?.locale || language;
  /** Texte d'une clé. `vars.count` choisit la forme (one, other…) quand le texte en a plusieurs. */
  const t = (key, vars = {}) => {
    let from = language;
    let value = lookup(catalogs[language], key);
    if (value === undefined || value === '') { from = REFERENCE; value = lookup(catalogs[REFERENCE], key); }
    if (value && typeof value === 'object') value = value[new Intl.PluralRules(LANGUAGES[from]?.locale || from).select(Number(vars.count) || 0)] ?? value.other;
    if (typeof value !== 'string') return key;
    return value.replace(/\{(\w+)\}/g, (all, name) => (Object.hasOwn(vars, name) ? String(vars[name]) : all));
  };
  return {
    t,
    get language() { return language; },
    get locale() { return locale(); },
    setLanguage(code) { language = catalogs[code] ? code : REFERENCE; return language; },
    addCatalog(code, catalog) { catalogs[code] = catalog; },
    date: (value, options) => new Date(value).toLocaleDateString(locale(), options),
    dateTime: (value, options) => new Date(value).toLocaleString(locale(), options),
  };
}

/** Clés d'un catalogue, à plat, avec les variables de chaque texte (contrôle des traductions). */
export function catalogEntries(catalog, prefix = '') {
  return Object.entries(catalog).flatMap(([k, v]) => {
    if (typeof v === 'string') return [[prefix + k, v]];
    if ('other' in v) return [[prefix + k, v.other]];
    return catalogEntries(v, `${prefix}${k}.`);
  });
}

/** Écarts d'une traduction avec la référence : clés manquantes ou en trop, textes vides, variables différentes. */
export function compareCatalogs(reference, other) {
  const a = new Map(catalogEntries(reference));
  const b = new Map(catalogEntries(other));
  const names = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
  return {
    missing: [...a.keys()].filter((k) => !b.has(k)),
    extra: [...b.keys()].filter((k) => !a.has(k)),
    empty: [...b].filter(([, v]) => !v.trim()).map(([k]) => k),
    variables: [...a].filter(([k, v]) => b.has(k) && names(v) !== names(b.get(k))).map(([k]) => k),
  };
}

// ——— Langue de cette exécution : fixée avant le chargement des autres modules ———
// fenêtre : paramètre `lang` de l'adresse ; programme principal : demarrage.js ; essais : PIANOMASTER_LANG
function startLanguage() {
  if (typeof location !== 'undefined' && location.search) return new URLSearchParams(location.search).get('lang');
  return globalThis.PIANOMASTER_LANGUE || globalThis.process?.env?.PIANOMASTER_LANG;
}
const wanted = startLanguage();
const code = wanted && wanted !== REFERENCE && Object.hasOwn(LANGUAGES, wanted) ? wanted : REFERENCE;

export const i18n = createI18n();
export const t = i18n.t;
let texts = null; // catalogue de textes de la langue choisie ; null en français
if (code !== REFERENCE) {
  try {
    const [a, b] = await Promise.all(['interface', 'textes'].map((f) => import(`../../Resources/Langues/${code}/${f}.json`, { with: { type: 'json' } })));
    i18n.addCatalog(code, a.default);
    i18n.setLanguage(code);
    texts = b.default;
  } catch (error) { console.warn(`Langue ${code} illisible : interface en français.`, error); }
}

// ——— Typographie et ordinaux propres à chaque langue (textes assemblés dans le code) ———
const french = code === REFERENCE;
export const COLON = french ? ' : ' : ': ';
export const SEMICOLON = french ? ' ; ' : '; ';
/** Signe « pour cent » tel qu'il suit un nombre. */
export const PERCENT = ['fr', 'de', 'es'].includes(code) ? ' %' : '%';
const QUOTES = { fr: ['« ', ' »'], de: ['„', '“'], es: ['«', '»'], it: ['«', '»'], pt: ['«', '»'] }[code] || ['“', '”'];
export const quoted = (s) => QUOTES[0] + s + QUOTES[1];
/** Rang : « 1re », « 1er », « 2e » ; en anglais « 1st », « 2nd », « 3rd », « 4th »… */
export function ordinal(n, { feminine = false, language = code } = {}) {
  if (language === 'fr') return n === 1 ? (feminine ? '1re' : '1er') : `${n}e`;
  if (language === 'en') return `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
  if (language === 'nl') return `${n}e`;
  if (language === 'de') return `${n}.`;
  if (language === 'es' && !feminine && [1, 3].includes(n % 10) && ![11, 13].includes(n % 100)) return `${n}.er`; // devant un nom : « 3.er espacio »
  return `${n}${language === 'it' ? '' : '.'}${feminine ? 'ª' : 'º'}`;
}
/**
 * Libellé repris au milieu d'une phrase : minuscules partout, sauf en allemand où les noms gardent leur majuscule
 * (« Gamme Majeure » → « gamme majeure », mais « Viertelnote » reste « Viertelnote »). Seuls y sont mis en minuscule
 * l'article ou l'adjectif placé en tête.
 */
const GERMAN_LOWER = new Set(['Aufsteigende', 'Absteigende', 'Steigt', 'Fällt', 'Große', 'Großer', 'Kleine', 'Kleiner', 'Reine', 'Nicht', 'Bestanden', 'Geschafft', 'Läuft', 'Erneut', 'Noch', 'Zuletzt', 'Übersprungen', 'Hinzugefügt', 'Ganze', 'Halbe', 'Punktierte', 'Natürliches', 'Harmonisches', 'Melodisches', 'Vermindert', 'Übermäßig', 'Chromatisch', 'Linke', 'Rechte', 'Beide', 'Die', 'Der', 'Das', 'Den', 'Eine', 'Ein', 'Nach', 'Mit', 'Auf', 'In', 'Zu']);
export const lower = (s, language = code) => (language !== 'de' ? String(s).toLowerCase() : String(s).replace(/^\p{L}+/u, (w) => (GERMAN_LOWER.has(w) ? w.toLowerCase() : w)));
/** Texte sans mot (« {0} : {1} », « 1-2-3 ») : rien à traduire, seulement la ponctuation à adapter. */
const punctuation = (s) => s.replace(/ ([:;!?])(?= |$|<)/g, '$1').replace(/ %/g, PERCENT).replace(/« ?([^«»]*?) ?»/g, (all, x) => quoted(x));

/** Texte français d'origine → clé de catalogue : espaces et retours à la ligne réduits. */
export const textKey = (s) => String(s).replace(/[ \t\r\n]+/g, ' ').trim();

/** Valeurs d'une traduction : {0} ; {0#un|plusieurs} selon le nombre ; {0?oui|non} selon que la valeur est vide ou non. */
export function fillText(text, values) {
  return text.replace(/\{(\d+)(?:([#?])([^{}|]*)\|([^{}|]*))?\}/g, (all, i, kind, a, b) => {
    const v = values[Number(i)];
    if (kind === '#') return Number(String(v).replace(/<[^>]*>/g, '').replace(',', '.')) === 1 ? a : b;
    if (kind === '?') return v ? a : b;
    return String(v);
  });
}

/** Italien : l'article s'élide devant un nombre qui se lit avec une voyelle (« l'8% », « all'11% », « dell'1% »), pas devant « 1/3 » (primo). */
export const elide = (text, values) => text.replace(/(?<!\p{L})(il|al|del|dal|nel|sul) ((?:<[^>]+>)?\{(\d+)\})(?![ºª])/giu, (all, article, rest, i) => {
  if (!/^(?:8\d{0,2}(?!\d)|11(?!\d)|1(?:%|$))/.test(String(values[Number(i)]))) return all;
  return `${/^il$/i.test(article) ? (article[0] === 'I' ? "L'" : "l'") : `${article}l'`}${rest}`;
});

/**
 * Portugais : la préposition se contracte avec l'article ou le démonstratif qui ouvre la valeur insérée
 * (« de {0} » + « o acorde de Sol » → « do acorde de Sol » ; « em » → « no », « a » → « ao, à », « por » → « pelo »).
 */
const CONTRACTED = { de: ['do', 'da', 'dos', 'das'], em: ['no', 'na', 'nos', 'nas'], a: ['ao', 'à', 'aos', 'às'], por: ['pelo', 'pela', 'pelos', 'pelas'] };
export const contract = (text, values) => {
  const out = [...values];
  const result = text.replace(/(?<!\p{L})(de|em|a|por) ((?:<[^>]+>)?\{(\d+)\})/giu, (all, word, rest, i) => {
    const value = String(values[Number(i)]);
    const kind = word.toLowerCase();
    const article = /^(o|os|as|a(?! (?:um|uma|dois|duas|três|quatro|seis)(?!\p{L}))) /u.exec(value);
    const demonstrative = /^est[ea]s? /.test(value) && { de: 'd', em: 'n' }[kind];
    // la même valeur reprise ailleurs dans la phrase garde son article : pas de contraction
    if ((!article && !demonstrative) || text.split(`{${i}}`).length > 2) return all;
    out[Number(i)] = article ? value.slice(article[0].length) : value;
    const form = article ? CONTRACTED[kind][['o', 'a', 'os', 'as'].indexOf(article[1])] : demonstrative;
    return `${word[0] === word[0].toLowerCase() ? form : form[0].toUpperCase() + form.slice(1)}${article ? ' ' : ''}${rest}`;
  });
  return [result, out];
};

// l'espace qui précède « : » ou « ; » en français n'existe pas dans les autres langues
const around = (source, text) => (/^[:;!?]/.test(text) ? '' : /^\s*/.exec(source)[0]) + text + (source.trim() ? /\s*$/.exec(source)[0] : '');
const LETTERS = /\p{L}/u;
const keys = new WeakMap(); // gabarit → clé (calculée une seule fois)

/**
 * Texte affiché, écrit en français dans le code : tx('Leçon validée') ou tx`Étape ${n} sur ${total}`.
 * En français, rend exactement le texte écrit ; dans une autre langue, sa traduction, sinon le français.
 */
export function tx(source, ...values) {
  if (typeof source === 'string') {
    const found = texts?.[textKey(source)];
    return found ? around(source, found) : !texts || LETTERS.test(source) ? source : punctuation(source);
  }
  if (!texts) return String.raw({ raw: source }, ...values);
  let key = keys.get(source);
  if (key === undefined) { key = source.reduce((a, s, i) => a + (i ? `{${i - 1}}` : '') + s, ''); keys.set(source, key); }
  const found = texts[textKey(key)];
  return found ? around(key, code === 'pt' ? fillText(...contract(found, values)) : fillText(code === 'it' ? elide(found, values) : found, values)) : String.raw({ raw: LETTERS.test(key) ? source : source.map(punctuation) }, ...values);
}
/** Mot à plusieurs sens (« majeur » : doigt ou mode) : le sens fait partie de la clé, jamais du texte affiché. */
export const txc = (sense, source) => texts?.[`${sense}::${textKey(source)}`] || source;
