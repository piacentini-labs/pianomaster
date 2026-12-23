// PianoMaster — Morceaux : valeurs enregistrées ↔ valeurs affichées (fonctions pures, testées)
// La base et les fichiers MIDI fournis ne dépendent PAS de la langue : titres du catalogue, genres reconnus et tonalités y
// sont en français, sinon changer de langue créerait des doublons. Ils sont traduits ici, au moment de l'affichage.
// Un titre donné par l'utilisateur n'est jamais traduit.
import { tx, i18n, REFERENCE } from '../I18n/i18n.js';
import { KEYS, keyName, storedKeyName } from '../../Piano/Scales/scales.js';

const KEY_NAMES = new Map(KEYS.flatMap((k) => [[k.pc, false], [k.minorPc, true]]).map(([pc, minor]) => [storedKeyName(pc, minor), keyName(pc, minor)]));
const shown = (v) => (typeof v === 'string' && v ? tx(v) : v);
const provided = (p) => /^(demo|catalogue)\b/.test(String(p?.source || ''));

/** Morceau tel qu'il s'affiche ; `genre_id` garde le genre enregistré, pour les comparaisons. */
export function shownPiece(p) {
  if (!p) return p;
  const out = { ...p, genre_id: p.genre };
  if (i18n.language === REFERENCE) return out;
  out.genre = shown(p.genre);
  if (p.key_name) out.key_name = KEY_NAMES.get(p.key_name) || p.key_name;
  if (provided(p)) {
    for (const f of ['title', 'composer', 'provenance', 'license', 'hands_info']) if (f in p) out[f] = shown(p[f]);
    if (typeof p.skills === 'string') out.skills = p.skills.split(', ').map(shown).join(', ');
  }
  return out;
}

/** Fiche du catalogue (avant ajout à la bibliothèque) telle qu'elle s'affiche. */
export const shownCatalogEntry = (p) => ({ ...p, title: shown(p.title), composer: shown(p.composer), genre: shown(p.genre), provenance: shown(p.provenance), license: shown(p.license), handsInfo: shown(p.handsInfo), skills: (p.skills || []).map(shown), skillIds: p.skills || [] });

/** Genres proposés, tels qu'ils sont enregistrés : choisir leur nom traduit enregistre le nom d'origine. */
const GENRES = ['Classique', 'Jazz', 'Blues', 'Rock', 'Pop', 'Noël', 'Disney', 'Musique de film', 'Jeux vidéo', 'Variété française', 'Musiques du monde', 'Exercices', 'Gammes', 'Accords', 'Improvisation', 'Personnel', 'À trier'];
const storedGenre = (v) => GENRES.find((g) => tx(g) === v) || v;

/** Modifications à enregistrer : un champ laissé tel qu'il était affiché n'est pas réécrit dans la langue courante. */
export function storedFields(fields, piece) {
  const now = shownPiece(piece);
  return Object.fromEntries(Object.entries(fields || {}).map(([k, v]) => [k, now && v === now[k] && k in (piece || {}) ? piece[k] : k === 'genre' ? storedGenre(v) : v]));
}
