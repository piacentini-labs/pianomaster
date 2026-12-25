// PianoMaster — Piano › Notation › Position des notes sur la portée (calcul pur, testé)
// Position : 0 = première ligne (en bas), 1 = premier interligne, 2 = deuxième ligne… 8 = cinquième ligne.
// Négatif ou supérieur à 8 : lignes supplémentaires. Clé de sol : 1re ligne = Mi4 ; clé de fa : 1re ligne = Sol2.
// (numérotation internationale : Do4 = Do central = MIDI 60)

import { tx, ordinal, i18n } from '../../Core/I18n/i18n.js';

const LETTER_PC = [0, 2, 4, 5, 7, 9, 11]; // Do Ré Mi Fa Sol La Si
// Mi4, Sol2 (lettre + 7 × octave). `none` (2.0) : portée sans clé de la leçon « lignes et interlignes » ; mêmes
// positions que la clé de sol, mais aucune note n'y est nommée (sans clé, une position n'a pas de nom)
const REF = { treble: 2 + 7 * 4, bass: 4 + 7 * 2, none: 2 + 7 * 4 };

/** Orthographe d'une hauteur : lettre (0 = Do … 6 = Si), octave, altération (-1 bémol, 0, +1 dièse). */
export function spell(pitch, acc = 'sharp') {
  const pc = ((pitch % 12) + 12) % 12;
  let letter = LETTER_PC.indexOf(pc);
  let alter = 0;
  if (letter < 0) {
    if (acc === 'flat') { letter = LETTER_PC.indexOf(pc + 1); alter = -1; } else { letter = LETTER_PC.indexOf(pc - 1); alter = 1; }
  }
  const octave = Math.floor((pitch - alter) / 12) - 1;
  return { letter, octave, alter };
}

/** Position verticale d'une note sur la portée de la clé donnée. */
export function staffPosition(pitch, clef = 'treble', acc = 'sharp') {
  const { letter, octave } = spell(pitch, acc);
  return letter + 7 * octave - REF[clef];
}

/** Clé la plus naturelle pour une note (Do central et au-dessus : clé de sol). */
export function clefFor(pitch) {
  return pitch >= 60 ? 'treble' : 'bass';
}

/** La note est-elle sur une ligne (position paire) ou dans un interligne (impaire) ? */
export function onLine(position) {
  return position % 2 === 0;
}

/**
 * Emplacement d'une position, en toutes lettres (2.0, solfège) : « 2e ligne », « 1er interligne », « sous la portée »,
 * « 1re ligne supplémentaire au-dessous », « au-dessus de la 1re ligne supplémentaire »… Lignes et interlignes sont
 * comptés de bas en haut ; les lignes supplémentaires en s'éloignant de la portée.
 */
export function positionName(position) {
  if (position >= 0 && position <= 8) {
    const n = Math.floor(position / 2) + 1;
    return position % 2 === 0 ? tx`${ordinal(n, { feminine: true })} ligne` : tx`${ordinal(n)} interligne`;
  }
  if (position === -1) return tx('sous la portée');
  if (position === 9) return tx('au-dessus de la portée');
  const below = position < 0;
  const k = below ? Math.floor(-position / 2) : Math.floor((position - 8) / 2); // rang de la ligne supplémentaire
  const ord = ordinal(k, { feminine: i18n.language !== 'it' }); // « taglio addizionale » est masculin en italien
  if (Math.abs(position) % 2 === 0) return tx`${ord} ligne supplémentaire ${below ? tx('au-dessous') : tx('au-dessus')}`;
  return below ? tx`sous la ${ord} ligne supplémentaire` : tx`au-dessus de la ${ord} ligne supplémentaire`;
}

/** Lignes supplémentaires nécessaires (positions des petites lignes, au-dessous ou au-dessus de la portée). */
export function ledgerLines(position) {
  const out = [];
  for (let p = -2; p >= position; p -= 2) out.push(p);
  for (let p = 10; p <= position; p += 2) out.push(p);
  return out;
}

// Armures : positions des dièses / bémols, dans l'ordre (Fa Do Sol Ré La Mi Si / Si Mi La Ré Sol Do Fa)
const SHARPS = { treble: [8, 5, 9, 6, 3, 7, 4], bass: [6, 3, 7, 4, 1, 5, 2] };
const FLATS = { treble: [4, 7, 3, 6, 2, 5, 1], bass: [2, 5, 1, 4, 0, 3, -1] };

/** Positions des altérations d'une armure (sf > 0 : dièses, sf < 0 : bémols). */
export function keySignaturePositions(sf, clef = 'treble') {
  if (!sf) return [];
  const list = sf > 0 ? SHARPS[clef] : FLATS[clef];
  return list.slice(0, Math.abs(sf)).map((position) => ({ position, sign: sf > 0 ? 'sharp' : 'flat' }));
}

/** Durées en temps (noire = 1) des figures. */
export const DURATIONS = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25, hd: 3, qd: 1.5 };
