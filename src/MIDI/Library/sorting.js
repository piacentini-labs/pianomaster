// PianoMaster — Bibliothèque › Tri (fonctions pures, testées)
// Chaque critère se trie dans les deux sens. Les valeurs manquantes (compositeur inconnu, morceau jamais ouvert,
// nombre de mains inconnu…) sont TOUJOURS placées à la fin, quel que soit le sens : elles ne se mêlent jamais aux
// premières lignes. À égalité, l'ordre alphabétique du titre départage (ordre stable et prévisible).

import { tx, COLON, i18n } from '../../Core/I18n/i18n.js';

/** Valeur enregistrée pour un style inconnu : donnée interne, à ne jamais traduire (seul son libellé l'est). */
/** Genre inconnu : valeur enregistrée dans la base, en français quelle que soit la langue (traduite à l'affichage). */
export const UNSORTED = 'À trier';

const collator = new Intl.Collator(i18n.language, { sensitivity: 'base', numeric: true });
const text = (v) => (v == null || String(v).trim() === '' ? null : String(v).trim());
const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** Nombre de mains d'un morceau : 1, 2 ou null si inconnu (renseigné par le catalogue ou l'utilisateur). */
export function handsOf(p) {
  const h = String(p.hands_info || '').toLowerCase();
  if (!h) return null;
  if (/deux|2|both/.test(h)) return 2;
  if (/droite|gauche|une main|1|right|left/.test(h)) return 1;
  return null;
}

/**
 * Critères de tri. `type` : texte (ordre alphabétique français, accents ignorés) ou nombre ;
 * `dirs` : libellés des deux sens [croissant, décroissant] ; `defaultDir` : sens proposé au premier choix.
 */
export const SORTS = {
  title: { label: tx('Titre'), type: 'text', value: (p) => text(p.title), dirs: ['A → Z', 'Z → A'], defaultDir: 'asc' },
  composer: { label: tx('Compositeur'), type: 'text', value: (p) => text(p.composer) ?? text(p.artist), dirs: ['A → Z', 'Z → A'], defaultDir: 'asc' },
  level: { label: tx('Niveau'), type: 'num', value: (p) => (num(p.level) == null ? null : num(p.level) * 100 + (num(p.difficulty) ?? 0)), dirs: [tx('du plus facile au plus difficile'), tx('du plus difficile au plus facile')], defaultDir: 'asc' },
  duration: { label: tx('Durée'), type: 'num', value: (p) => num(p.duration), dirs: [tx('courte → longue'), tx('longue → courte')], defaultDir: 'asc' },
  tempo: { label: tx('Tempo'), type: 'num', value: (p) => num(p.tempo), dirs: [tx('lent → rapide'), tx('rapide → lent')], defaultDir: 'asc' },
  genre: { label: tx('Style'), type: 'text', value: (p) => (text(p.genre_id ?? p.genre) === UNSORTED ? null : text(p.genre)), dirs: ['A → Z', 'Z → A'], defaultDir: 'asc' },
  hands: { label: tx('Nombre de mains'), type: 'num', value: handsOf, dirs: [tx('une main d\'abord'), tx('deux mains d\'abord')], defaultDir: 'asc' },
  imported: { label: tx('Date d\'ajout'), type: 'text', value: (p) => text(p.imported_at), dirs: [tx('plus ancien d\'abord'), tx('plus récent d\'abord')], defaultDir: 'desc' },
  opened: { label: tx('Dernière ouverture'), type: 'text', value: (p) => text(p.last_opened_at), dirs: [tx('plus ancienne d\'abord'), tx('plus récente d\'abord')], defaultDir: 'desc' },
  progress: { label: tx('Progression'), type: 'num', value: (p) => (num(p.progress) > 0 ? num(p.progress) : null), dirs: [tx('la moins avancée d\'abord'), tx('la plus avancée d\'abord')], defaultDir: 'desc' },
};

/** Libellé du sens de tri (ex. « Durée : courte → longue »). */
export function sortLabel(key, dir) {
  const s = SORTS[key] || SORTS.title;
  return `${s.label}${COLON}${s.dirs[dir === 'desc' ? 1 : 0]}`;
}

/** Comparateur complet (valeurs manquantes à la fin, titre en départage). */
export function comparator(key, dir = SORTS[key]?.defaultDir || 'asc') {
  const s = SORTS[key] || SORTS.title;
  const sign = dir === 'desc' ? -1 : 1;
  const tie = (a, b) => collator.compare(a.title || '', b.title || '') || (a.id ?? 0) - (b.id ?? 0);
  return (a, b) => {
    const va = s.value(a);
    const vb = s.value(b);
    if (va == null || vb == null) return va == null && vb == null ? tie(a, b) : va == null ? 1 : -1;
    const c = s.type === 'text' ? collator.compare(va, vb) : va - vb;
    return c ? sign * c : tie(a, b);
  };
}

/** Trie une COPIE de la liste entière (jamais seulement les éléments visibles). */
export function sortPieces(list, key, dir) {
  return [...list].sort(comparator(key, dir));
}

/** Clic sur un en-tête : même critère → sens inversé ; autre critère → sens par défaut de ce critère. */
export function nextSort(current, key) {
  if (current.key === key) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  return { key, dir: SORTS[key]?.defaultDir || 'asc' };
}
