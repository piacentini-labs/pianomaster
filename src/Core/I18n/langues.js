// PianoMaster — Langues de l'interface et choix de la langue (fonctions pures, sans dépendance : ce module est lu au
// tout début du démarrage, avant les textes). Le français est la langue de référence et le repli.
// `available` : proposée dans une version publiée — catalogue complet ET relu par une personne compétente.
// `trial`     : catalogue complet mais pas encore relu — proposée seulement dans une version de travail (« -dev »),
//               signalée comme essai, et jamais choisie automatiquement d'après la langue du système.
export const REFERENCE = 'fr';
export const LANGUAGES = Object.freeze({
  fr: { name: 'Français', locale: 'fr-FR', available: true },
  en: { name: 'English', locale: 'en-US', available: false, trial: true },
  nl: { name: 'Nederlands', locale: 'nl-BE', available: false },
  de: { name: 'Deutsch', locale: 'de-DE', available: false },
  es: { name: 'Español', locale: 'es-ES', available: false },
  it: { name: 'Italiano', locale: 'it-IT', available: false },
  pt: { name: 'Português', locale: 'pt-PT', available: false },
});
export const availableLanguages = () => Object.keys(LANGUAGES).filter((c) => LANGUAGES[c].available);
/** Langues que l'on peut choisir dans cette version : disponibles, plus celles à l'essai dans une version de travail. */
export const selectableLanguages = (version = '') => Object.keys(LANGUAGES).filter((c) => LANGUAGES[c].available || (LANGUAGES[c].trial && /-dev\b/.test(version)));

/** Langue à employer : réglage (`auto` = langue du système, si elle est disponible), sinon la langue de référence. */
export function resolveLanguage(setting, system = '', available = availableLanguages(), selectable = available) {
  if (setting && setting !== 'auto') return selectable.includes(setting) ? setting : REFERENCE;
  const wanted = String(system).slice(0, 2).toLowerCase();
  return available.includes(wanted) ? wanted : REFERENCE;
}
