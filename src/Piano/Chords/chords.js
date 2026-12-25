// PianoMaster — Piano › Accords
// Reconnaissance d'accords à partir d'un ensemble de hauteurs (gabarits d'intervalles).

import { tx } from '../../Core/I18n/i18n.js';
import { pitchClassName, TEXT_NOTATION, LETTER_NOTATION, modalName } from '../Notes/notes.js';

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

/**
 * Détecte l'accord joué. Retourne null si moins de deux classes de hauteurs distinctes.
 * @param {number[]} pitches hauteurs MIDI
 */
export function detectChord(pitches, { lang = TEXT_NOTATION } = {}) {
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
    name: chordName(best.root, best.type, bass, lang),
    symbol: chordName(best.root, best.type, bass, LETTER_NOTATION),
  };
}

export function chordName(root, type, bass = root, lang = TEXT_NOTATION) {
  const t = typeof type === 'string' ? CHORD_TYPES.find((c) => c.id === type) : type;
  const rootName = pitchClassName(root, { lang });
  const letters = lang === 'en' || lang === 'de';
  const suffix = letters ? t.en : t.fr;
  const base = letters ? `${rootName}${suffix}` : ['maj', 'min'].includes(t.id) ? modalName(rootName, t.id === 'min') : `${rootName}${suffix ? ` ${suffix}` : ''}`;
  return bass !== root ? `${base} / ${pitchClassName(bass, { lang })}` : base;
}
