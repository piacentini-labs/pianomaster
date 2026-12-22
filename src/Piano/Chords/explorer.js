// PianoMaster — Piano › Explorateur d'accords (fonctions pures, testées)
// Pour un débutant : choisir une note de base et une couleur d'accord, voir les touches, entendre, comprendre comment
// l'accord se construit (en demi-tons, avec le nom de chaque intervalle) et ses renversements.
// Orthographe exacte : chaque note de l'accord prend la lettre de son degré (Do majeur 7 = Do – Mi – Sol – Si♭, jamais La♯).

import { spell } from '../Scales/theory.js';

const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];

/** Notes de base proposées : lettre (0 = Do … 6 = Si) et altération. */
export const EXPLORER_ROOTS = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];

/** Couleurs d'accords, de la plus simple à la plus riche (intervalles en demi-tons, degré écrit de chaque note). */
export const EXPLORER_TYPES = [
  { id: 'maj', label: 'Majeur', symbol: '', intervals: [0, 4, 7], degrees: [1, 3, 5], level: 1, mood: 'clair et stable : c\'est l\'accord le plus courant.' },
  { id: 'min', label: 'Mineur', symbol: 'm', intervals: [0, 3, 7], degrees: [1, 3, 5], level: 1, mood: 'plus sombre, plus doux ou mélancolique.' },
  { id: 'sus4', label: 'Suspendu 4', symbol: 'sus4', intervals: [0, 5, 7], degrees: [1, 4, 5], level: 2, mood: 'en suspens : il donne envie de revenir à l\'accord majeur.' },
  { id: 'sus2', label: 'Suspendu 2', symbol: 'sus2', intervals: [0, 2, 7], degrees: [1, 2, 5], level: 2, mood: 'ouvert et aérien, ni majeur ni mineur.' },
  { id: 'dim', label: 'Diminué', symbol: 'dim', intervals: [0, 3, 6], degrees: [1, 3, 5], level: 3, mood: 'tendu et instable : il appelle une suite.' },
  { id: 'aug', label: 'Augmenté', symbol: 'aug', intervals: [0, 4, 8], degrees: [1, 3, 5], level: 3, mood: 'étrange, comme une question sans réponse.' },
  { id: '7', label: 'Septième', symbol: '7', intervals: [0, 4, 7, 10], degrees: [1, 3, 5, 7], level: 3, mood: 'un accord majeur avec une note de plus qui crée une tension (très utilisé en blues et en jazz).' },
  { id: 'maj7', label: 'Majeur 7', symbol: 'maj7', intervals: [0, 4, 7, 11], degrees: [1, 3, 5, 7], level: 4, mood: 'doux et rêveur.' },
  { id: 'm7', label: 'Mineur 7', symbol: 'm7', intervals: [0, 3, 7, 10], degrees: [1, 3, 5, 7], level: 4, mood: 'mineur, détendu et chaleureux.' },
];

const INTERVAL_NAMES = {
  2: 'une seconde', 3: 'une tierce mineure', 4: 'une tierce majeure', 5: 'une quarte', 6: 'une quinte diminuée',
  7: 'une quinte', 8: 'une quinte augmentée', 10: 'une septième mineure', 11: 'une septième majeure',
};
const DEGREE_ROLE = { 1: 'la fondamentale', 2: 'la seconde', 3: 'la tierce', 4: 'la quarte', 5: 'la quinte', 7: 'la septième' };

export const INVERSION_LABELS = ['État fondamental', '1er renversement', '2e renversement', '3e renversement'];

const typeOf = (id) => EXPLORER_TYPES.find((t) => t.id === id) || EXPLORER_TYPES[0];

/** Notes orthographiées d'un accord : [{ pc, letter, acc, fr, en, interval, degree }]. */
export function chordTones(rootIdx, typeId) {
  const [letter, acc] = EXPLORER_ROOTS[rootIdx] || EXPLORER_ROOTS[0];
  const rootPc = (LETTER_PC[letter] + acc + 12) % 12;
  const t = typeOf(typeId);
  return t.intervals.map((iv, i) => {
    const l = (letter + t.degrees[i] - 1) % 7;
    const pc = (rootPc + iv) % 12;
    const a = ((pc - LETTER_PC[l] + 18) % 12) - 6;
    return { pc, letter: l, acc: a, fr: spell(l, a, 'fr'), en: spell(l, a, 'en'), interval: iv, degree: t.degrees[i] };
  });
}

/** Nom de l'accord (« Do majeur », « Ré♭ m7 ») et symbole anglo-saxon (« C », « D♭m7 »). */
export function chordLabel(rootIdx, typeId) {
  const [letter, acc] = EXPLORER_ROOTS[rootIdx] || EXPLORER_ROOTS[0];
  const t = typeOf(typeId);
  return { fr: `${spell(letter, acc, 'fr')} ${t.label.toLowerCase()}`, symbol: `${spell(letter, acc, 'en')}${t.symbol}` };
}

/**
 * Hauteurs MIDI ascendantes d'un accord, renversé `inversion` fois, autour du Do central.
 * Renverser = passer la note la plus grave à l'octave supérieure : mêmes notes, autre ordre, autre note à la basse.
 */
export function chordVoicing(rootIdx, typeId, inversion = 0, base = 60) {
  const tones = chordTones(rootIdx, typeId);
  const rootPc = tones[0].pc;
  const start = base + rootPc - (rootPc > 7 ? 12 : 0);
  let pitches = tones.map((t) => start + t.interval);
  const n = Math.max(0, Math.min(inversion, tones.length - 1));
  for (let i = 0; i < n; i++) pitches = [...pitches.slice(1), pitches[0] + 12];
  return pitches;
}

/** Nombre de renversements possibles (3 notes : 2 ; 4 notes : 3). */
export const inversionCount = (typeId) => typeOf(typeId).intervals.length - 1;

/** Explication en mots simples : comment construire l'accord, demi-ton par demi-ton. */
export function chordRecipe(rootIdx, typeId) {
  const tones = chordTones(rootIdx, typeId);
  const t = typeOf(typeId);
  const steps = [`Partez de ${tones[0].fr} : c'est ${DEGREE_ROLE[1]}, la note qui donne son nom à l'accord.`];
  for (let i = 1; i < tones.length; i++) {
    const gap = tones[i].interval - tones[i - 1].interval;
    steps.push(`Comptez ${gap} demi-ton${gap > 1 ? 's' : ''} de plus vers la droite : ${tones[i].fr}, ${DEGREE_ROLE[tones[i].degree]} (${INTERVAL_NAMES[tones[i].interval]} au-dessus de ${tones[0].fr}).`);
  }
  return { steps, mood: `Un accord ${t.label.toLowerCase()} sonne ${t.mood}` };
}

/** Explication d'un renversement : quelle note est à la basse, pourquoi le son change un peu. */
export function inversionText(rootIdx, typeId, inversion) {
  const tones = chordTones(rootIdx, typeId);
  if (!inversion) return `Ordre de base : ${tones.map((x) => x.fr).join(' – ')}. La fondamentale ${tones[0].fr} est la note la plus grave.`;
  const order = [...tones.slice(inversion), ...tones.slice(0, inversion)];
  return `Mêmes notes, autre ordre : ${order.map((x) => x.fr).join(' – ')}. La note la plus grave est maintenant ${order[0].fr} (${DEGREE_ROLE[order[0].degree]}). Les renversements servent à passer d'un accord à l'autre en bougeant peu la main.`;
}
