// PianoMaster — Piano › Gammes et tonalités
// Gammes, tonalités, armures et doigtés standards (uniquement lorsqu'ils sont pédagogiquement établis).

import { tx, lower } from '../../Core/I18n/i18n.js';
import { pitchClassName, storedPitchName, TEXT_NOTATION, modalName } from '../Notes/notes.js';

export const SCALES = {
  major: { label: tx('Majeure'), intervals: [0, 2, 4, 5, 7, 9, 11] },
  minor: { label: tx('Mineure naturelle'), intervals: [0, 2, 3, 5, 7, 8, 10] },
  harmonic: { label: tx('Mineure harmonique'), intervals: [0, 2, 3, 5, 7, 8, 11] },
  melodic: { label: tx('Mineure mélodique'), intervals: [0, 2, 3, 5, 7, 9, 11] },
  pentaMajor: { label: tx('Pentatonique majeure'), intervals: [0, 2, 4, 7, 9] },
  pentaMinor: { label: tx('Pentatonique mineure'), intervals: [0, 3, 5, 7, 10] },
  blues: { label: tx('Blues'), intervals: [0, 3, 5, 6, 7, 10] },
  dorian: { label: tx('Mode dorien'), intervals: [0, 2, 3, 5, 7, 9, 10] },
  chromatic: { label: tx('Chromatique'), intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
};

/** Tonalités usuelles : tonique (classe de hauteur) et armure (sf : dièses > 0, bémols < 0). */
export const KEYS = [
  { pc: 0, sf: 0, minorPc: 9 },
  { pc: 7, sf: 1, minorPc: 4 },
  { pc: 2, sf: 2, minorPc: 11 },
  { pc: 9, sf: 3, minorPc: 6 },
  { pc: 4, sf: 4, minorPc: 1 },
  { pc: 11, sf: 5, minorPc: 8 },
  { pc: 5, sf: -1, minorPc: 2 },
  { pc: 10, sf: -2, minorPc: 7 },
  { pc: 3, sf: -3, minorPc: 0 },
  { pc: 8, sf: -4, minorPc: 5 },
  { pc: 1, sf: -5, minorPc: 10 },
  { pc: 6, sf: 6, minorPc: 3 },
];

export function usesFlats(pc, minor = false) {
  const key = minor ? KEYS.find((k) => k.minorPc === pc) : KEYS.find((k) => k.pc === pc);
  return key ? key.sf < 0 : false;
}

export function keyName(pc, minor = false, lang = TEXT_NOTATION) {
  const flats = usesFlats(pc, minor);
  const name = pitchClassName(pc, { lang, flats });
  return modalName(name, minor, lang);
}

/** Gamme nommée dans un titre d'exercice : « La mineure harmonique » ; en allemand « a-Moll harmonisch ». */
export function scaleName(pc, scale) {
  if (TEXT_NOTATION === 'de' && ['major', 'minor', 'harmonic', 'melodic'].includes(scale)) {
    return `${keyName(pc, scale !== 'major')}${{ harmonic: ` ${tx('harmonique')}`, melodic: ` ${tx('mélodique')}` }[scale] || ''}`;
  }
  return `${pitchClassName(pc)} ${lower(SCALES[scale].label)}`;
}

/** Nom de tonalité enregistré dans la base : toujours en solfège français (traduit à l'affichage, shown-piece.js). */
export const storedKeyName = (pc, minor = false) => `${storedPitchName(pc, usesFlats(pc, minor))} ${minor ? 'mineur' : 'majeur'}`;

export function keySignatureFor(pc, minor = false) {
  const key = minor ? KEYS.find((k) => k.minorPc === pc) : KEYS.find((k) => k.pc === pc);
  return { sf: key ? key.sf : 0, minor };
}

/** Hauteurs MIDI d'une gamme sur n octaves, ascendante (tonique finale incluse). */
export function scalePitches(rootPitch, scaleId = 'major', octaves = 1) {
  const intervals = SCALES[scaleId].intervals;
  const out = [];
  for (let o = 0; o < octaves; o++) for (const i of intervals) out.push(rootPitch + 12 * o + i);
  out.push(rootPitch + 12 * octaves);
  return out;
}

// Doigtés usuels d'une octave (ascendant) — main droite / main gauche. Source : doigtés d'usage des méthodes et examens
// de piano (tables de gammes de l'ABRSM, Hanon « Le Pianiste virtuose », 3e partie). Les tonalités absentes (gammes
// mineures sur touche noire) ne sont volontairement pas fournies : mieux vaut ne rien afficher qu'un doigté faux.
export const FINGERING_SOURCE = tx('Doigtés d\'usage (tables de gammes ABRSM ; Hanon, Le Pianiste virtuose, 3e partie). Référence pédagogique courante : d\'autres doigtés existent, suivez ceux de votre professeur s\'ils diffèrent.');
const WHITE = { R: [1, 2, 3, 1, 2, 3, 4, 5], L: [5, 4, 3, 2, 1, 3, 2, 1] };
const FINGERING_MAJOR = {
  0: WHITE, 7: WHITE, 2: WHITE, 9: WHITE, 4: WHITE,
  11: { R: [1, 2, 3, 1, 2, 3, 4, 5], L: [4, 3, 2, 1, 4, 3, 2, 1] },
  5: { R: [1, 2, 3, 4, 1, 2, 3, 4], L: [5, 4, 3, 2, 1, 3, 2, 1] },
  6: { R: [2, 3, 4, 1, 2, 3, 1, 2], L: [4, 3, 2, 1, 3, 2, 1, 4] },
  1: { R: [2, 3, 1, 2, 3, 4, 1, 2], L: [3, 2, 1, 4, 3, 2, 1, 3] },
  8: { R: [3, 4, 1, 2, 3, 1, 2, 3], L: [3, 2, 1, 4, 3, 2, 1, 3] },
  3: { R: [3, 1, 2, 3, 4, 1, 2, 3], L: [3, 2, 1, 4, 3, 2, 1, 3] },
  10: { R: [4, 1, 2, 3, 1, 2, 3, 4], L: [3, 2, 1, 4, 3, 2, 1, 3] },
};
const FINGERING_MINOR = {
  9: WHITE, 4: WHITE, 2: WHITE, 7: WHITE, 0: WHITE,
  11: { R: [1, 2, 3, 1, 2, 3, 4, 5], L: [4, 3, 2, 1, 4, 3, 2, 1] },
  5: { R: [1, 2, 3, 4, 1, 2, 3, 4], L: [5, 4, 3, 2, 1, 3, 2, 1] },
};

/**
 * Doigté d'une gamme heptatonique sur n octaves (ascendant). Retourne null si aucun doigté standard n'est connu :
 * mieux vaut ne rien afficher qu'afficher un doigté faux.
 */
export function scaleFingering(pc, scaleId, hand, octaves = 1) {
  const table = scaleId === 'major' ? FINGERING_MAJOR : ['minor', 'harmonic', 'melodic'].includes(scaleId) ? FINGERING_MINOR : null;
  const one = table?.[pc]?.[hand];
  if (!one) return null;
  if (octaves === 1) return [...one];
  const out = [];
  for (let o = 0; o < octaves; o++) {
    const part = one.slice(0, 7);
    // main gauche : la tonique d'une nouvelle octave prend le doigt qui termine l'octave (pouce pour Do, 4 pour Fa♯…) ;
    // main droite : le doigt de départ se répète (pouce pour Do, 4 pour Si♭…)
    if (hand === 'L' && o > 0) part[0] = one[7];
    out.push(...part);
  }
  out.push(one[7]);
  return out;
}

/** Arpège de l'accord parfait (3 sons) sur n octaves, ascendant. */
export function triadPitches(rootPitch, minor = false, octaves = 1) {
  const out = [];
  for (let o = 0; o < octaves; o++) out.push(rootPitch + 12 * o, rootPitch + 12 * o + (minor ? 3 : 4), rootPitch + 12 * o + 7);
  out.push(rootPitch + 12 * octaves);
  return out;
}

const WHITE_TRIAD_ROOTS = new Set([0, 5, 7, 9, 2, 4]);
export function arpeggioFingering(pc, hand, octaves = 1) {
  if (!WHITE_TRIAD_ROOTS.has(pc)) return null;
  const one = hand === 'R' ? [1, 2, 3] : [5, 4, 2];
  const out = [];
  for (let o = 0; o < octaves; o++) out.push(...(o === 0 || hand === 'R' ? one : [1, 4, 2]));
  out.push(hand === 'R' ? 5 : 1);
  return out;
}

/**
 * Estimation de la tonalité (algorithme de Krumhansl-Schmuckler) à partir d'un histogramme
 * de durées par classe de hauteur (12 valeurs).
 */
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function correlation(a, b) {
  const n = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / n;
  const mb = b.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

export function estimateKey(histogram, signature = null) {
  if (!histogram.some((v) => v > 0)) return null;
  // Avec une armure connue, seules la tonalité majeure et sa relative mineure sont candidates.
  const sigKey = signature ? KEYS.find((k) => k.sf === signature.sf) : null;
  const candidates = sigKey ? [[sigKey.pc, false], [sigKey.minorPc, true]] : null;
  let best = null;
  for (let pc = 0; pc < 12; pc++) {
    const rotated = histogram.map((_, i) => histogram[(i + pc) % 12]);
    for (const [minor, profile] of [[false, MAJOR_PROFILE], [true, MINOR_PROFILE]]) {
      if (candidates && !candidates.some(([cpc, cm]) => cpc === pc && cm === minor)) continue;
      const r = correlation(rotated, profile);
      if (!best || r > best.r) best = { pc, minor, r };
    }
  }
  return { pc: best.pc, minor: best.minor, confidence: Math.max(0, best.r), name: keyName(best.pc, best.minor) };
}
