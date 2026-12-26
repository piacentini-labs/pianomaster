// PianoMaster — Piano › Accords
// Reconnaissance d'accords à partir d'un ensemble de hauteurs (gabarits d'intervalles).

import { tx } from '../../Core/I18n/i18n.js';
import { pitchClassName, noteName, octaveNumber, spelledName, TEXT_NOTATION, LETTER_NOTATION, modalName } from '../Notes/notes.js';
import { spell } from '../Scales/theory.js';

export const CHORD_TYPES = [
  { id: 'maj', intervals: [0, 4, 7], fr: tx('majeur'), en: '' },
  { id: 'min', intervals: [0, 3, 7], fr: tx('mineur'), en: 'm' },
  { id: 'dim', intervals: [0, 3, 6], fr: tx('diminué'), en: 'dim' },
  { id: 'aug', intervals: [0, 4, 8], fr: tx('augmenté'), en: 'aug' },
  { id: 'sus2', intervals: [0, 2, 7], fr: 'sus2', en: 'sus2' },
  { id: 'sus4', intervals: [0, 5, 7], fr: 'sus4', en: 'sus4' },
  { id: '7', intervals: [0, 4, 7, 10], fr: '7', en: '7' },
  { id: 'maj7', intervals: [0, 4, 7, 11], fr: 'maj7', en: 'maj7' },
  { id: 'm7', intervals: [0, 3, 7, 10], fr: 'm7', en: 'm7' },
  { id: 'm7b5', intervals: [0, 3, 6, 10], fr: 'm7♭5', en: 'm7♭5' },
  { id: 'dim7', intervals: [0, 3, 6, 9], fr: 'dim7', en: 'dim7' },
  { id: '6', intervals: [0, 4, 7, 9], fr: '6', en: '6' },
  { id: 'm6', intervals: [0, 3, 7, 9], fr: 'm6', en: 'm6' },
  { id: 'add9', intervals: [0, 2, 4, 7], fr: 'add9', en: 'add9' },
  { id: '5', intervals: [0, 7], fr: tx('(quinte)'), en: '5' },
];

const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
/** Degré écrit de chaque intervalle : la tierce prend la 3e lettre, la quinte la 5e… (10 et 11 : septièmes). */
const DEGREE = [1, 2, 2, 3, 3, 4, 5, 5, 5, 6, 7, 7];
/** Écriture usuelle d'une fondamentale : [lettre, altération]. Celle qui donne le moins d'altérations dans l'accord. */
const WHITE_ROOTS = { 0: [0, 0], 2: [1, 0], 4: [2, 0], 5: [3, 0], 7: [4, 0], 9: [5, 0], 11: [6, 0] };
const MAJOR_ROOTS = { ...WHITE_ROOTS, 1: [1, -1], 3: [2, -1], 6: [3, 1], 8: [5, -1], 10: [6, -1] };
const MINOR_ROOTS = { ...WHITE_ROOTS, 1: [0, 1], 3: [2, -1], 6: [3, 1], 8: [4, 1], 10: [6, -1] };
const DIM_ROOTS = { ...WHITE_ROOTS, 1: [0, 1], 3: [1, 1], 6: [3, 1], 8: [4, 1], 10: [5, 1] };
const AUG_ROOTS = { ...MAJOR_ROOTS, 6: [4, -1] };
const ROOTS = { min: MINOR_ROOTS, m7: MINOR_ROOTS, m6: MINOR_ROOTS, dim: DIM_ROOTS, dim7: DIM_ROOTS, m7b5: DIM_ROOTS, aug: AUG_ROOTS };

const spelled = (letter, acc) => ({ letter, acc, pc: (LETTER_PC[letter] + acc + 12) % 12, fr: spell(letter, acc, 'fr'), en: spell(letter, acc, 'en'), de: spell(letter, acc, 'de') });

/** Notes de la gamme d'une armure (sf : dièses > 0, bémols < 0), écrites selon cette armure : classe de hauteur → note. */
function keyNotes(sf) {
  // cycle des quintes : Fa Do Sol Ré La Mi Si, puis les mêmes lettres avec un dièse de plus
  return new Map(Array.from({ length: 7 }, (_, i) => {
    const fifth = sf + i;
    const n = spelled([3, 0, 4, 1, 5, 2, 6][((fifth % 7) + 7) % 7], Math.floor(fifth / 7));
    return [n.pc, n];
  }));
}

/**
 * Notes d'un accord avec leur orthographe exacte : classe de hauteur → note (Si♭ majeur : Si♭ – Ré – Fa).
 * `sf` : armure du morceau ; une fondamentale qui appartient à la tonalité garde alors l'écriture de celle-ci.
 */
export function chordSpelledNotes(root, type, sf = 0) {
  const t = typeof type === 'string' ? CHORD_TYPES.find((c) => c.id === type) : type;
  const inKey = sf ? keyNotes(sf).get(root) : null;
  const [letter, acc] = inKey ? [inKey.letter, inKey.acc] : (ROOTS[t.id] || MAJOR_ROOTS)[root];
  return new Map(t.intervals.map((iv) => {
    const l = (letter + (t.id === 'dim7' && iv === 9 ? 7 : DEGREE[iv]) - 1) % 7;
    const pc = (root + iv) % 12;
    return [pc, spelled(l, iv ? ((pc - LETTER_PC[l] + 18) % 12) - 6 : acc)];
  }));
}

/** Notes jouées (« Si♭4 », « Ré5 »), écrites comme dans l'accord reconnu ; les notes étrangères gardent leur nom habituel. */
export function chordPitchNames(chord, pitches, { lang = TEXT_NOTATION, octaveStyle = 'intl', octave = true } = {}) {
  return pitches.map((p) => {
    const n = chord?.notes.get(p % 12);
    return n ? `${spelledName(n, lang)}${octave ? octaveNumber(p - n.acc, octaveStyle) : ''}` : noteName(p, { lang, octaveStyle, octave });
  });
}

/**
 * Détecte l'accord joué. Retourne null si moins de deux classes de hauteurs distinctes.
 * @param {number[]} pitches hauteurs MIDI
 * @param {{ lang?: string, sf?: number }} [options] notation ; armure du morceau s'il y en a un
 */
export function detectChord(pitches, { lang = TEXT_NOTATION, sf = 0 } = {}) {
  const unique = [...new Set(pitches)].sort((a, b) => a - b);
  const pcs = new Set(unique.map((p) => p % 12));
  if (pcs.size < 2) return null;
  const bass = unique[0] % 12;
  let best = null;
  for (const root of pcs) {
    for (const type of CHORD_TYPES) {
      if (type.id === '5' && pcs.size !== 2) continue;
      const tpl = new Set(type.intervals.map((i) => (root + i) % 12));
      let inter = 0;
      for (const pc of pcs) if (tpl.has(pc)) inter++;
      const missingPcs = [...tpl].filter((pc) => !pcs.has(pc));
      const missing = missingPcs.length;
      const extra = pcs.size - inter;
      // seule la quinte d'un accord de quatre sons peut être omise
      if (missing && !(tpl.size >= 4 && missing === 1 && missingPcs[0] === (root + 7) % 12)) continue;
      const score = inter * 2 - missing * 1.5 - extra * 1.2 + (root === bass ? 0.4 : 0) + (type.intervals.length === 3 ? 0.2 : 0);
      if (!best || score > best.score) best = { root, type, score };
    }
  }
  if (!best) return null;
  return {
    root: best.root,
    bass,
    type: best.type.id,
    notes: chordSpelledNotes(best.root, best.type, sf),
    name: chordName(best.root, best.type, bass, lang, sf),
    symbol: chordName(best.root, best.type, bass, LETTER_NOTATION, sf),
  };
}

export function chordName(root, type, bass = root, lang = TEXT_NOTATION, sf = 0) {
  const t = typeof type === 'string' ? CHORD_TYPES.find((c) => c.id === type) : type;
  const notes = chordSpelledNotes(root, t, sf);
  const rootName = spelledName(notes.get(root), lang);
  const letters = lang === 'en' || lang === 'de';
  const suffix = letters ? t.en : t.fr;
  const base = letters ? `${rootName}${suffix}` : ['maj', 'min'].includes(t.id) ? modalName(rootName, t.id === 'min') : `${rootName}${suffix ? ` ${suffix}` : ''}`;
  if (bass === root) return base;
  const low = notes.get(bass);
  return `${base} / ${low ? spelledName(low, lang) : pitchClassName(bass, { lang, flats: notes.get(root).acc < 0 || sf < 0 })}`;
}
