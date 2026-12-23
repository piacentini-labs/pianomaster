// PianoMaster — Langue de l'interface (fonctions pures, testées ; utilisées par l'application et par l'interface)
// Le français est la langue de référence et le repli : un texte absent d'une autre langue s'affiche en français.
// La langue de l'interface est indépendante du nom des notes (general.noteNames).
// Une langue n'est proposée à l'utilisateur que si `available` vaut true : catalogue complet ET relu.
import fr from '../../Resources/Langues/fr/interface.json' with { type: 'json' };

export const REFERENCE = 'fr';
export const LANGUAGES = Object.freeze({
  fr: { name: 'Français', locale: 'fr-FR', available: true },
  en: { name: 'English', locale: 'en-GB', available: false },
  nl: { name: 'Nederlands', locale: 'nl-BE', available: false },
  de: { name: 'Deutsch', locale: 'de-DE', available: false },
  es: { name: 'Español', locale: 'es-ES', available: false },
  it: { name: 'Italiano', locale: 'it-IT', available: false },
  pt: { name: 'Português', locale: 'pt-PT', available: false },
});
export const availableLanguages = () => Object.keys(LANGUAGES).filter((c) => LANGUAGES[c].available);

/** Langue à employer : réglage (`auto` = langue du système), sinon la langue de référence. */
export function resolveLanguage(setting, system = '', available = availableLanguages()) {
  const wanted = !setting || setting === 'auto' ? String(system).slice(0, 2).toLowerCase() : setting;
  return available.includes(wanted) ? wanted : REFERENCE;
}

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

export const i18n = createI18n();
export const t = i18n.t;
