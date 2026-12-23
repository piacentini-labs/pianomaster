// PianoMaster — Piano › Visualisation › Plage de notes affichée
// Calcul pur (testable) de l'étendue visible du piano roll et du clavier situé dessous : les deux utilisent toujours
// exactement la même plage. Changer la plage ne modifie jamais le contenu musical : seules les notes visibles changent.

import { tx } from '../../Core/I18n/i18n.js';
import { isBlack, PIANO_LOW, PIANO_HIGH } from '../Notes/notes.js';

export const MIDI_LOW = 0;
export const MIDI_HIGH = 127;

/** Choix proposés à l'utilisateur (valeur du paramètre display.keyboardRange). */
export const RANGE_MODES = [
  ['auto', tx('Automatique (selon le morceau, 3 octaves minimum)')],
  ['fit', tx('Ajustée aux notes du morceau (notes agrandies)')],
  ['oct1', tx('1 octave')],
  ['oct2', tx('2 octaves')],
  ['oct3', tx('3 octaves')],
  ['oct4', tx('4 octaves')],
  ['oct5', tx('5 octaves')],
  ['49', tx('49 touches')],
  ['61', tx('61 touches')],
  ['76', tx('76 touches')],
  ['88', tx('88 touches (piano complet)')],
  ['midi', tx('Toute la plage MIDI (128 notes)')],
  ['custom', tx('Personnalisée (note minimale et maximale)')],
];

const FIXED = { 88: [21, 108], 76: [28, 103], 61: [36, 96], 49: [36, 84], midi: [MIDI_LOW, MIDI_HIGH] };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Élargit une plage pour qu'elle commence et finisse sur une touche blanche (bords du clavier nets). */
export function snapWhite(lo, hi) {
  let a = clamp(Math.round(lo), MIDI_LOW, MIDI_HIGH);
  let b = clamp(Math.round(hi), MIDI_LOW, MIDI_HIGH);
  if (b < a) [a, b] = [b, a];
  while (isBlack(a) && a > MIDI_LOW) a--;
  while (isBlack(b) && b < MIDI_HIGH) b++;
  return [a, b];
}

/** Étendue des notes jouables d'un morceau (pistes muettes exclues). */
export function songSpan(song) {
  const notes = song?.notes?.filter((n) => n.hand !== 'M') || [];
  if (!notes.length) return null;
  let lo = 127;
  let hi = 0;
  const sorted = [];
  for (const n of notes) {
    lo = Math.min(lo, n.pitch);
    hi = Math.max(hi, n.pitch);
    sorted.push(n.pitch);
  }
  sorted.sort((a, b) => a - b);
  return { lo, hi, median: sorted[Math.floor(sorted.length / 2)] };
}

/** Nombre d'octaves d'un mode « octN », sinon null. */
export function octavesOf(mode) {
  const m = /^oct(\d)$/.exec(mode);
  return m ? Number(m[1]) : null;
}

/**
 * Plage de N octaves (de Do à Do). Si les notes [low, high] tiennent dans la fenêtre qui commence au Do situé sous la
 * note la plus grave, elle est retenue ; sinon la fenêtre est centrée sur `center`.
 */
export function octaveWindow(center, octaves, low = null, high = null) {
  const span = 12 * octaves;
  let lo;
  if (low != null && high != null && high <= Math.floor(low / 12) * 12 + span) lo = Math.floor(low / 12) * 12;
  else {
    lo = Math.round(center - span / 2);
    lo -= ((lo % 12) + 12) % 12; // départ sur un Do
  }
  lo = clamp(lo, MIDI_LOW, MIDI_HIGH - span);
  return [lo, lo + span];
}

/**
 * Plage visible. `o` : { keyboardRange, rangeLow, rangeHigh, rangeShift } (paramètres d'affichage).
 * Le décalage (rangeShift, en demi-tons) déplace la plage vers le grave (négatif) ou l'aigu (positif).
 */
export function computeViewRange(o, song) {
  const mode = o.keyboardRange || 'auto';
  const shift = Math.round(o.rangeShift || 0);
  const span = songSpan(song);
  let lo;
  let hi;
  if (FIXED[mode]) [lo, hi] = FIXED[mode];
  else if (mode === 'custom') [lo, hi] = [o.rangeLow ?? 48, o.rangeHigh ?? 84];
  else if (octavesOf(mode)) [lo, hi] = octaveWindow(span ? (span.lo + span.hi) / 2 : 60, octavesOf(mode), span?.lo, span?.hi);
  else if (mode === 'fit') {
    if (!span) [lo, hi] = [48, 72];
    else {
      [lo, hi] = [span.lo - 1, span.hi + 1];
      if (hi - lo < 7) { const c = (lo + hi) / 2; lo = Math.floor(c - 4); hi = Math.ceil(c + 4); }
    }
  } else {
    // automatique : octaves complètes autour du morceau, au moins 3 octaves (comportement historique)
    if (!span) return snapWhite(36 + shift, 95 + shift);
    lo = Math.max(PIANO_LOW, Math.floor(span.lo / 12) * 12);
    hi = Math.min(PIANO_HIGH, Math.ceil((span.hi + 2) / 12) * 12 - 1);
    let down = true;
    while (hi - lo < 35) {
      if (down && lo - 12 >= PIANO_LOW) lo -= 12;
      else if (hi + 12 <= PIANO_HIGH) hi += 12;
      else if (lo - 12 >= PIANO_LOW) lo -= 12;
      else break;
      down = !down;
    }
  }
  if (shift && mode !== 'midi') {
    const width = hi - lo;
    lo = clamp(lo + shift, MIDI_LOW, MIDI_HIGH - width);
    hi = lo + width;
  }
  return snapWhite(lo, hi);
}

/**
 * Recentrage automatique : si des notes sur le point d'être jouées sortent de la plage, la plage (même largeur) se
 * déplace pour les contenir. Hystérésis : tant que les notes restent visibles, la plage ne bouge pas.
 */
export function followRange(current, pitches) {
  if (!pitches.length) return current;
  const [lo, hi] = current;
  const pmin = Math.min(...pitches);
  const pmax = Math.max(...pitches);
  if (pmin >= lo && pmax <= hi) return current;
  const width = hi - lo;
  let nlo = Math.round((pmin + pmax) / 2 - width / 2);
  if (pmax - pmin > width) nlo = pmin; // trop large : priorité aux notes graves de la fenêtre
  // largeur conservée : on cherche le départ le plus proche dont les deux extrémités sont des touches blanches
  let fallback = null;
  for (const d of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6]) {
    const a = clamp(nlo + d, MIDI_LOW, MIDI_HIGH - width);
    if (isBlack(a) || isBlack(a + width)) continue;
    if (a <= pmin && a + width >= pmax) return [a, a + width];
    if (fallback == null) fallback = a;
  }
  if (fallback != null) return [fallback, fallback + width];
  const a = clamp(nlo, MIDI_LOW, MIDI_HIGH - width);
  return snapWhite(a, a + width);
}

/** Notes visibles hors plage : { below, above } (comptées pour les indicateurs latéraux). */
export function outOfRange(notes, [lo, hi]) {
  let below = 0;
  let above = 0;
  for (const n of notes) {
    if (n.pitch < lo) below++;
    else if (n.pitch > hi) above++;
  }
  return { below, above };
}
