// PianoMaster — Piano › Théorie des gammes
// Orthographe exacte des gammes (chaque lettre une seule fois : Fa♯ majeur contient Mi♯, pas Fa), armures,
// accords sur les degrés, renversements, noms latins et anglo-saxons.

import { scaleFingering, arpeggioFingering, FINGERING_SOURCE } from './scales.js';

const LETTERS_FR = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const LETTERS_EN = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };

/** Tonalités proposées : lettre (0 = Do… 6 = Si) et altération (-1 bémol, +1 dièse). */
export const MAJOR_KEYS = [
  [0, 0], [4, 0], [1, 0], [5, 0], [2, 0], [6, 0], [3, 1], [1, -1], [5, -1], [2, -1], [6, -1], [3, 0],
];
export const MINOR_KEYS = [
  [5, 0], [2, 0], [6, 0], [3, 1], [0, 1], [4, 1], [1, 0], [4, 0], [0, 0], [3, 0], [6, -1], [2, -1],
];

export const SCALE_TYPES = {
  major: { label: 'Majeure', steps: [0, 2, 4, 5, 7, 9, 11] },
  minor: { label: 'Mineure naturelle', steps: [0, 2, 3, 5, 7, 8, 10] },
  harmonic: { label: 'Mineure harmonique', steps: [0, 2, 3, 5, 7, 8, 11] },
  melodic: { label: 'Mineure mélodique (ascendante)', steps: [0, 2, 3, 5, 7, 9, 11] },
};

export function spell(letter, acc, lang = 'fr') {
  return `${(lang === 'en' ? LETTERS_EN : LETTERS_FR)[letter]}${ACC[acc] ?? ''}`;
}

/** Notes orthographiées d'une gamme heptatonique : [{ letter, acc, pc, fr, en }]. */
export function spelledScale(letter, acc, type = 'major') {
  const tonicPc = (LETTER_PC[letter] + acc + 12) % 12;
  return SCALE_TYPES[type].steps.map((st, i) => {
    const l = (letter + i) % 7;
    const pc = (tonicPc + st) % 12;
    let a = pc - LETTER_PC[l];
    if (a > 6) a -= 12;
    if (a < -6) a += 12;
    return { letter: l, acc: a, pc, fr: spell(l, a, 'fr'), en: spell(l, a, 'en') };
  });
}

/** Armure (altérations à la clé) d'une tonalité, lue sur sa gamme naturelle. */
export function keySignature(letter, acc, minor = false) {
  const notes = spelledScale(letter, acc, minor ? 'minor' : 'major');
  const sharps = notes.filter((n) => n.acc > 0);
  const flats = notes.filter((n) => n.acc < 0);
  const order = sharps.length ? ['Fa', 'Do', 'Sol', 'Ré', 'La', 'Mi', 'Si'] : ['Si', 'Mi', 'La', 'Ré', 'Sol', 'Do', 'Fa'];
  const list = (sharps.length ? sharps : flats).map((n) => n.fr).sort((a, b) => order.indexOf(a.replace(/[♯♭]/g, '')) - order.indexOf(b.replace(/[♯♭]/g, '')));
  const count = sharps.length || flats.length;
  return { count, kind: sharps.length ? 'dièse' : flats.length ? 'bémol' : null, list, text: count ? `${count} ${sharps.length ? 'dièse' : 'bémol'}${count > 1 ? 's' : ''} : ${list.join(', ')}` : 'aucune altération' };
}

const QUALITY = (third, fifth) => (third === 4 && fifth === 7 ? 'maj' : third === 3 && fifth === 7 ? 'min' : third === 3 && fifth === 6 ? 'dim' : third === 4 && fifth === 8 ? 'aug' : '?');
const QUALITY_FR = { maj: 'majeur', min: 'mineur', dim: 'diminué', aug: 'augmenté', '?': '?' };
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** Accords de trois sons construits sur chaque degré de la gamme. */
export function degreeChords(letter, acc, type = 'major') {
  const n = spelledScale(letter, acc, type);
  return n.map((root, i) => {
    const third = n[(i + 2) % 7];
    const fifth = n[(i + 4) % 7];
    const q = QUALITY((third.pc - root.pc + 12) % 12, (fifth.pc - root.pc + 12) % 12);
    let roman = ROMAN[i];
    if (q === 'min' || q === 'dim') roman = roman.toLowerCase();
    if (q === 'dim') roman += '°';
    if (q === 'aug') roman += '+';
    return { degree: i + 1, roman, quality: q, notes: [root, third, fifth], fr: `${root.fr} ${QUALITY_FR[q]}`, en: `${root.en}${q === 'min' ? 'm' : q === 'dim' ? 'dim' : q === 'aug' ? 'aug' : ''}` };
  });
}

/** Renversements d'un accord de trois sons (noms). */
export function inversions(chord) {
  const [a, b, c] = chord.notes;
  return [
    { label: 'État fondamental', notes: [a, b, c] },
    { label: '1er renversement', notes: [b, c, a] },
    { label: '2e renversement', notes: [c, a, b] },
  ];
}

/** Hauteurs MIDI ascendantes d'une gamme orthographiée à partir d'une octave de départ. */
export function scaleMidi(letter, acc, type = 'major', startPitch = null, octaves = 1) {
  const tonicPc = (LETTER_PC[letter] + acc + 12) % 12;
  const base = startPitch ?? (60 + tonicPc - (tonicPc > 7 ? 12 : 0));
  const out = [];
  for (let o = 0; o < octaves; o++) for (const st of SCALE_TYPES[type].steps) out.push(base + 12 * o + st);
  out.push(base + 12 * octaves);
  return out;
}

/** Fiche complète d'une gamme : notes, armure, doigtés (avec source ou absence explicite), accords. */
export function scaleSheet(letter, acc, type = 'major') {
  const minor = type !== 'major';
  const tonicPc = (LETTER_PC[letter] + acc + 12) % 12;
  const notes = spelledScale(letter, acc, type);
  const fR = scaleFingering(tonicPc, type, 'R', 1);
  const fL = scaleFingering(tonicPc, type, 'L', 1);
  const descending = type === 'melodic' ? spelledScale(letter, acc, 'minor').slice().reverse() : null;
  return {
    id: `${letter}${acc}-${type}`,
    tonicPc,
    name: `${spell(letter, acc, 'fr')} ${minor ? 'mineur' : 'majeur'}`,
    nameEn: `${spell(letter, acc, 'en')} ${minor ? 'minor' : 'major'}`,
    type,
    typeLabel: SCALE_TYPES[type].label,
    notes,
    descending,
    signature: keySignature(letter, acc, minor),
    fingering: fR && fL ? { R: fR, L: fL, source: FINGERING_SOURCE } : null,
    arpeggio: { R: arpeggioFingering(tonicPc, 'R'), L: arpeggioFingering(tonicPc, 'L') },
    chords: degreeChords(letter, acc, type === 'major' ? 'major' : 'harmonic'),
    relative: minor ? spelledScale(letter, acc, 'minor')[2] : spelledScale(letter, acc, 'major')[5],
  };
}

/** Liste de toutes les fiches proposées (12 majeures, 12 mineures × 3 formes). */
export function allScales() {
  const out = MAJOR_KEYS.map(([l, a]) => scaleSheet(l, a, 'major'));
  for (const type of ['minor', 'harmonic', 'melodic']) out.push(...MINOR_KEYS.map(([l, a]) => scaleSheet(l, a, type)));
  return out;
}

/**
 * Part des notes d'un morceau (pondérées par leur durée) qui appartiennent à une gamme.
 * Sert à dire honnêtement « 92 % des notes appartiennent à la gamme » au lieu de prétendre que tout y est.
 */
export function scaleCoverage(histogram, tonicPc, type = 'major') {
  const set = new Set(SCALE_TYPES[type].steps.map((s) => (tonicPc + s) % 12));
  const total = histogram.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const inside = histogram.reduce((a, v, pc) => a + (set.has(pc) ? v : 0), 0);
  return inside / total;
}
