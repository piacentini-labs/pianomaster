// PianoMaster — Bibliothèque › Tri (fonctions pures, testées)
// Chaque critère se trie dans les deux sens. Les valeurs manquantes (compositeur inconnu, morceau jamais ouvert,
// nombre de mains inconnu…) sont TOUJOURS placées à la fin, quel que soit le sens : elles ne se mêlent jamais aux
// premières lignes. À égalité, l'ordre alphabétique du titre départage (ordre stable et prévisible).

/** Valeur enregistrée pour un style inconnu : donnée interne, à ne jamais traduire (seul son libellé l'est). */
export const UNSORTED = 'À trier';

const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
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
  title: { label: 'Titre', type: 'text', value: (p) => text(p.title), dirs: ['A → Z', 'Z → A'], defaultDir: 'asc' },
  composer: { label: 'Compositeur', type: 'text', value: (p) => text(p.composer) ?? text(p.artist), dirs: ['A → Z', 'Z → A'], defaultDir: 'asc' },
  level: { label: 'Niveau', type: 'num', value: (p) => (num(p.level) == null ? null : num(p.level) * 100 + (num(p.difficulty) ?? 0)), dirs: ['du plus facile au plus difficile', 'du plus difficile au plus facile'], defaultDir: 'asc' },
  duration: { label: 'Durée', type: 'num', value: (p) => num(p.duration), dirs: ['courte → longue', 'longue → courte'], defaultDir: 'asc' },
  tempo: { label: 'Tempo', type: 'num', value: (p) => num(p.tempo), dirs: ['lent → rapide', 'rapide → lent'], defaultDir: 'asc' },
  genre: { label: 'Style', type: 'text', value: (p) => (text(p.genre) === UNSORTED ? null : text(p.genre)), dirs: ['A → Z', 'Z → A'], defaultDir: 'asc' },
  hands: { label: 'Nombre de mains', type: 'num', value: handsOf, dirs: ['une main d\'abord', 'deux mains d\'abord'], defaultDir: 'asc' },
  imported: { label: 'Date d\'ajout', type: 'text', value: (p) => text(p.imported_at), dirs: ['plus ancien d\'abord', 'plus récent d\'abord'], defaultDir: 'desc' },
  opened: { label: 'Dernière ouverture', type: 'text', value: (p) => text(p.last_opened_at), dirs: ['plus ancienne d\'abord', 'plus récente d\'abord'], defaultDir: 'desc' },
  progress: { label: 'Progression', type: 'num', value: (p) => (num(p.progress) > 0 ? num(p.progress) : null), dirs: ['la moins avancée d\'abord', 'la plus avancée d\'abord'], defaultDir: 'desc' },
};

/** Libellé du sens de tri (ex. « Durée : courte → longue »). */
export function sortLabel(key, dir) {
  const s = SORTS[key] || SORTS.title;
  return `${s.label} : ${s.dirs[dir === 'desc' ? 1 : 0]}`;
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
