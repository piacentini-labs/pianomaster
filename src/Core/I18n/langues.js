// PianoMaster — Langues de l'interface et choix de la langue (fonctions pures, sans dépendance : ce module est lu au
// tout début du démarrage, avant les textes). Le français est la langue de référence et le repli.
// `available` : proposée dans une version publiée — catalogue complet ET relu par une personne compétente.
// `trial`     : catalogue complet et revu, mais pas par une personne qui enseigne le piano dans cette langue — peut être
//               choisie dans les Paramètres, signalée comme essai, et jamais choisie d'après la langue du système.
export const REFERENCE = 'fr';
export const LANGUAGES = Object.freeze({
  fr: { name: 'Français', locale: 'fr-FR', available: true },
  en: { name: 'English', locale: 'en-US', available: false, trial: true },
  nl: { name: 'Nederlands', locale: 'nl-BE', available: false, trial: true },
  de: { name: 'Deutsch', locale: 'de-DE', available: false, trial: true },
  es: { name: 'Español', locale: 'es-ES', available: false, trial: true },
  it: { name: 'Italiano', locale: 'it-IT', available: false, trial: true },
  pt: { name: 'Português', locale: 'pt-PT', available: false, trial: true },
});
export const availableLanguages = () => Object.keys(LANGUAGES).filter((c) => LANGUAGES[c].available);
/** Langues que l'on peut choisir : disponibles, plus celles à l'essai. */
export const selectableLanguages = () => Object.keys(LANGUAGES).filter((c) => LANGUAGES[c].available || LANGUAGES[c].trial);

/** Langue à employer : réglage (`auto` = langue du système, si elle est disponible), sinon la langue de référence. */
export function resolveLanguage(setting, system = '', available = availableLanguages(), selectable = available) {
  if (setting && setting !== 'auto') return selectable.includes(setting) ? setting : REFERENCE;
  const wanted = String(system).slice(0, 2).toLowerCase();
  return available.includes(wanted) ? wanted : REFERENCE;
}
