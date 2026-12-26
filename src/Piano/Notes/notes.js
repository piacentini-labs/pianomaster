// PianoMaster — Piano › Notes
// Noms de notes, octaves, touches noires. Référence unique de la notation dans tout le logiciel :
// numéro MIDI 60 = Do central = C4 en notation internationale (Do3 dans l'usage français traditionnel).

import { tx, txc, i18n, lower } from '../../Core/I18n/i18n.js';

const STORED_SHARP = ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const STORED_FLAT = ['Do', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
/** Nom affiché : « Re » en anglais, en espagnol, en italien…, « Dó, Fá, Lá » en portugais ; les noms enregistrés restent ceux du français. */
export const solfege = (name) => (i18n.language === 'pt' ? name.replace(/^(?:Do|Fa|La)/, (n) => ({ Do: 'Dó', Fa: 'Fá', La: 'Lá' })[n]) : name.replace('Ré', txc('solfège', 'Ré')));
const SHARP_FR = STORED_SHARP.map(solfege);
const FLAT_FR = STORED_FLAT.map(solfege);
const SHARP_EN = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT_EN = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
// allemand : H pour Si, B pour Si bémol ; Cis, Dis… Des, Es, As
const SHARP_DE = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'Ais', 'H'];
const FLAT_DE = ['C', 'Des', 'D', 'Es', 'E', 'F', 'Ges', 'G', 'As', 'A', 'B', 'H'];
const BLACK = new Set([1, 3, 6, 8, 10]);

export const PIANO_LOW = 21;
export const PIANO_HIGH = 108;
export const MIDDLE_C = 60;

/**
 * Systèmes de notation proposés (Paramètres › Affichage du piano).
 * « none » masque les noms sur le clavier, les notes qui tombent et les consignes de jeu ; les textes qui doivent
 * désigner une note (leçons, statistiques, diagnostic) emploient alors le solfège.
 */
export const NOTATIONS = [
  ...(i18n.language === 'de' ? [['de', tx('Allemande : C, D, E… A, H')]] : []),
  ['en', tx('Internationale : C, D, E…')],
  ['fr', tx('Solfège : Do, Ré, Mi…')],
  ['both', tx('Combinée : C/Do, D/Ré…')],
  ['none', tx('Aucun nom de note')],
];

/** Numérotation des octaves : internationale (scientifique, C4 = Do central) ou usage français (Do3 = Do central). */
export const OCTAVE_STYLES = [
  ['intl', tx('Internationale : C4 / Do4 = Do central')],
  ['fr', tx('Française : Do3 = Do central')],
];

/**
 * Notation employée par les TEXTES quand aucune n'est choisie ou qu'elle est masquée : solfège en français, en espagnol,
 * en italien et en portugais ; lettres (C, D, E) dans les langues où l'on nomme les notes ainsi. « de » : lettres
 * allemandes (B = Si bémol, H = Si), proposées dans l'interface en allemand seulement.
 */
export const defaultNotation = (language) => (language === 'de' ? 'de' : ['en', 'nl'].includes(language) ? 'en' : 'fr');
export const TEXT_NOTATION = defaultNotation(i18n.language);
/** Lettres employées à côté du solfège (notation combinée, leçons sur les deux notations, symboles d'accords). */
export const LETTER_NOTATION = TEXT_NOTATION === 'de' ? 'de' : 'en';
/** Nom d'une note orthographiée ({ fr, en, de }) dans la notation demandée. */
export const spelledName = (n, lang) => (lang === 'both' ? `${n[LETTER_NOTATION]}/${n.fr}` : n[lang] ?? n[TEXT_NOTATION]);
/** « majeur » ou « mineur » à côté d'une note : mot anglais si l'on a choisi les lettres dans une langue qui emploie Do Ré Mi. */
export const modeName = (minor, lang = TEXT_NOTATION) => (lang === 'en' && TEXT_NOTATION !== 'en' ? (minor ? 'minor' : 'major') : minor ? tx('mineur') : tx('majeur'));
/** Tonalité ou accord : « La mineur », « A minor » ; en allemand « C-Dur », « a-Moll » (minuscule en mineur). */
export function modalName(name, minor, lang = TEXT_NOTATION) {
  if (TEXT_NOTATION !== 'de' || lang === 'en') return `${name} ${modeName(minor, lang)}`;
  return `${minor ? name.toLowerCase() : name}-${modeName(minor, lang)}`;
}
/** Accord nommé par sa couleur : « Do majeur », « Do diminué » ; `quality` est un libellé traduit. */
export function chordTitle(name, quality) {
  if (TEXT_NOTATION === 'de' && [tx('Majeur'), tx('Mineur')].includes(quality)) return modalName(name, quality === tx('Mineur'));
  return `${name} ${lower(quality)}`;
}
/** Notation d'un texte d'après le réglage « Nom des notes ». */
export const textNotation = (setting) => (!setting || setting === 'none' ? TEXT_NOTATION : setting);

const mod12 = (n) => ((n % 12) + 12) % 12;

export function isBlack(pitch) {
  return BLACK.has(mod12(pitch));
}

/**
 * Notation des TOUCHES d'un clavier affiché (grand clavier du lecteur et petits claviers des leçons, jeux, gammes,
 * mode libre, diagnostic) : réglage « Notation sur les touches » s'il est choisi, sinon la notation générale.
 * Un seul réglage, appliqué partout (1.4 : les petits claviers l'ignoraient).
 */
export function keyboardNotation(settings = {}) {
  const k = settings.display?.keyNoteNames;
  return k && k !== 'same' ? k : settings.general?.noteNames || TEXT_NOTATION;
}

/** Les noms doivent-ils apparaître sur les éléments visuels (clavier, notes qui tombent, consignes de jeu) ? */
export function namesShown(lang) {
  return lang !== 'none';
}

/** Nom enregistré dans la base (tonalité d'un morceau) : identique quelle que soit la langue de l'interface. */
export const storedPitchName = (pc, flats = false) => (flats ? STORED_FLAT : STORED_SHARP)[mod12(pc)];

export function pitchClassName(pc, { lang = TEXT_NOTATION, flats = false } = {}) {
  const i = mod12(pc);
  if (lang === 'none') return pitchClassName(pc, { lang: TEXT_NOTATION, flats });
  if (lang === 'de') return (flats ? FLAT_DE : SHARP_DE)[i];
  if (lang === 'en') return (flats ? FLAT_EN : SHARP_EN)[i];
  if (lang === 'both') return `${pitchClassName(pc, { lang: LETTER_NOTATION, flats })}/${(flats ? FLAT_FR : SHARP_FR)[i]}`;
  return (flats ? FLAT_FR : SHARP_FR)[i];
}

/** Numéro d'octave d'une note MIDI : 'intl' → 60 = 4 ; 'fr' → 60 = 3. */
export function octaveNumber(pitch, octaveStyle = 'intl') {
  return Math.floor(pitch / 12) - (octaveStyle === 'fr' ? 2 : 1);
}

/**
 * Nom complet d'une note MIDI (ex. 60 → « Do4 », « C4 », « C/Do4 » en numérotation internationale).
 * octaveStyle 'intl' : C4 / Do4 = Do central ; 'fr' : Do3 = Do central (usage français).
 */
export function noteName(pitch, { lang = TEXT_NOTATION, octave = true, octaveStyle = 'intl', flats = false } = {}) {
  const name = pitchClassName(pitch, { lang, flats });
  if (!octave) return name;
  return `${name}${octaveNumber(pitch, octaveStyle)}`;
}

export function frequency(pitch) {
  return 440 * 2 ** ((pitch - 69) / 12);
}

/** Nombre de touches blanches entre deux hauteurs incluses. */
export function whiteKeyCount(low, high) {
  let n = 0;
  for (let p = low; p <= high; p++) if (!isBlack(p)) n++;
  return n;
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  if (h) return `${h} h ${String(m % 60).padStart(2, '0')}`;
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
