// PianoMaster — Catalogue › Pièces pour débutants absolus (1.4)
// Deux sources, sans aucun fichier tiers :
//   — des PIÈCES ORIGINALES écrites pour PianoMaster (2026), chacune construite autour d'UN objectif (une main dans la
//     position de Do, alterner les mains, valse à trois temps, mains à l'unisson, touches noires, position de Sol,
//     La mineur) : notes d'une seule position de cinq doigts, valeurs simples, fin sur la tonique, doigtés écrits ;
//   — deux airs TRADITIONNELS (domaine public) arrangés note à note.
// Mêmes conventions que catalog.js : [hauteur | null (silence), durée en temps] ; Do4 = 60. Les doigtés (`finger`)
// sont ceux de la position indiquée (main droite : pouce = 1 sur la note la plus grave de la position ; main gauche :
// auriculaire = 5 sur la plus grave).

/** Suite de notes avec doigtés d'après une position (table hauteur → doigt). */
function line(start, hand, items, fingers = {}) {
  const out = [];
  let beat = start;
  for (const [pitch, beats] of items) {
    if (pitch != null) out.push({ pitch, beat, beats: beats * 0.95, hand, velocity: hand === 'L' ? 60 : 82, finger: fingers[pitch] });
    beat += beats;
  }
  return out;
}
/** Main gauche : une note tenue par mesure. */
const held = (start, list, perBar, fingers = {}) => list.map((p, i) => (p == null ? null : { pitch: p, beat: start + i * perBar, beats: perBar * 0.95, hand: 'L', velocity: 58, finger: fingers[p] })).filter(Boolean);

const RH_C = { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 };
const LH_C = { 48: 5, 50: 4, 52: 3, 53: 2, 55: 1 };
const RH_G = { 67: 1, 69: 2, 71: 3, 72: 4, 74: 5 };
const LH_G = { 43: 5, 45: 4, 47: 3, 48: 2, 50: 1 };
const RH_A = { 69: 1, 71: 2, 72: 3, 74: 4, 76: 5 };
const LH_A = { 45: 5, 47: 4, 48: 3, 50: 2, 52: 1 };
const RH_BLACK = { 66: 1, 68: 2, 70: 3, 73: 4, 75: 5 }; // position de cinq doigts sur les touches noires (Fa♯ à Ré♯)

/** Premiers pas : main droite seule, Do Ré Mi, noires et blanches. */
function premiersPas() {
  return line(0, 'R', [[60, 1], [62, 1], [64, 2], [64, 1], [62, 1], [60, 2], [60, 1], [62, 1], [64, 1], [62, 1], [60, 4],
    [64, 1], [64, 1], [62, 2], [62, 1], [62, 1], [60, 2], [62, 1], [64, 1], [62, 1], [62, 1], [60, 4]], RH_C);
}

/** Le jeu de l'écho : la main droite propose, la main gauche répète une octave plus bas (mains alternées). */
function echo() {
  const phrases = [[[60, 1], [62, 1], [64, 2]], [[64, 1], [62, 1], [60, 2]], [[60, 1], [64, 1], [67, 2]], [[67, 1], [64, 1], [60, 2]]];
  const out = [];
  phrases.forEach((ph, i) => {
    out.push(...line(i * 8, 'R', ph, RH_C));
    out.push(...line(i * 8 + 4, 'L', ph.map(([p, d]) => [p - 12, d]), LH_C));
  });
  return out;
}

/** Petite valse en Do : mesure à trois temps, basse tenue (Do ou Sol) à la main gauche. */
function petiteValse() {
  const rh = [[64, 2], [67, 1], [64, 2], [60, 1], [62, 1], [64, 1], [65, 1], [62, 3], [64, 2], [67, 1], [67, 1], [65, 1], [64, 1], [65, 1], [64, 1], [62, 1], [60, 3]];
  return [...line(0, 'R', rh, RH_C), ...held(0, [48, 48, 55, 55, 48, 48, 55, 48], 3, LH_C)];
}

/** Marche à l'unisson : les deux mains jouent la même mélodie, à une octave d'écart (mouvement parallèle). */
function unisson() {
  const mel = [[60, 1], [62, 1], [64, 1], [65, 1], [67, 4], [67, 1], [65, 1], [64, 1], [62, 1], [60, 4],
    [64, 1], [65, 1], [67, 1], [64, 1], [62, 4], [64, 1], [62, 1], [60, 1], [62, 1], [60, 4]];
  return [...line(0, 'R', mel, RH_C), ...line(0, 'L', mel.map(([p, d]) => [p - 12, d]), LH_C)];
}

/** Sur les touches noires : mélodie pentatonique (groupes de trois puis de deux), quinte tenue à la main gauche. */
function touchesNoires() {
  const rh = [[66, 1], [68, 1], [70, 2], [70, 1], [73, 1], [70, 2], [68, 1], [70, 1], [68, 1], [66, 1], [68, 4],
    [66, 1], [68, 1], [70, 2], [73, 1], [75, 1], [73, 1], [70, 1], [70, 1], [68, 1], [66, 1], [68, 1], [66, 4]];
  const lh = [];
  for (let bar = 0; bar < 8; bar += 2) for (const p of [42, 49]) lh.push({ pitch: p, beat: bar * 4, beats: 8 * 0.95, hand: 'L', velocity: 56, finger: p === 42 ? 5 : 1 });
  return [...line(0, 'R', rh, RH_BLACK), ...lh];
}

/** Promenade en Sol : position de Sol aux deux mains, basse Sol – Do – Ré. */
function promenadeSol() {
  const rh = [[67, 1], [69, 1], [71, 1], [67, 1], [69, 1], [71, 1], [72, 2], [71, 1], [72, 1], [74, 1], [71, 1], [69, 4],
    [67, 1], [69, 1], [71, 1], [72, 1], [74, 1], [72, 1], [71, 1], [69, 1], [67, 1], [69, 1], [71, 1], [69, 1], [67, 4]];
  return [...line(0, 'R', rh, RH_G), ...held(0, [43, 48, 43, 50, 43, 50, 50, 43], 4, LH_G)];
}

/** Berceuse en La mineur : position de La, trois temps, basse La et Mi (tonique et dominante). */
function berceuseLaMineur() {
  const rh = [[76, 2], [74, 1], [72, 2], [71, 1], [69, 2], [71, 1], [72, 3], [74, 2], [72, 1], [71, 2], [69, 1], [71, 3], [69, 3]];
  return [...line(0, 'R', rh, RH_A), ...held(0, [45, 45, 45, 45, 52, 52, 52, 45], 3, LH_A)];
}

/** Petits pains chauds (Hot Cross Buns), air traditionnel anglais : trois notes, Mi Ré Do. */
function petitsPains() {
  const a = [[64, 1], [62, 1], [60, 2]];
  const rh = [...a, ...a, [60, 0.5], [60, 0.5], [60, 0.5], [60, 0.5], [62, 0.5], [62, 0.5], [62, 0.5], [62, 0.5], ...a];
  return [...line(0, 'R', rh, RH_C), ...held(0, [48, 48, [55], 48].flat(), 4, LH_C)];
}

/** Yankee Doodle, air traditionnel américain (XVIIIe siècle). */
function yankeeDoodle() {
  const up = [[60, 1], [60, 1], [62, 1], [64, 1]];
  const rh = [...up, [60, 1], [64, 1], [62, 1], [55, 1], ...up, [60, 2], [59, 2], ...up, [65, 1], [64, 1], [62, 1], [60, 1], [59, 1], [55, 1], [57, 1], [59, 1], [60, 2], [60, 2]];
  return [...line(0, 'R', rh), ...held(0, [48, 43, 48, 43, 48, 41, 43, 48], 4)];
}

const ORIGINAL = 'Composition originale écrite pour PianoMaster (2026) ; fichier MIDI généré par le logiciel, sous licence GPL-3.0-only.';
const ORIGINAL_LICENSE = 'Œuvre originale de PianoMaster (Jessy Piacentini, 2026), distribuée avec le logiciel sous licence GPL-3.0-only.';
const TRAD = 'Arrangement simplifié écrit note à note pour PianoMaster (Jessy Piacentini, 2026) ; fichier MIDI généré par le logiciel, sous licence GPL-3.0-only.';
const TRAD_LICENSE = 'Air traditionnel du domaine public. Arrangement PianoMaster.';

/**
 * Pièces pour débutants : métadonnées au même format que CATALOG (catalog.js), plus `goal` (objectif pédagogique) et
 * des doigtés dans les notes. Le niveau est une décision documentée, contrôlée par le test de cohérence avec le
 * profil de difficulté calculé (écart d'un niveau au plus).
 */
export const BEGINNER_PIECES = [
  { id: 'deb-premiers-pas', title: 'Premiers pas (Do, Ré, Mi)', composer: 'PianoMaster — pièce originale', genre: 'Pièces pour débutants', level: 0, skills: ['Position de Do', 'Notes conjointes', 'Main droite seule'], bpm: 80, timeSignature: [4, 4], build: premiersPas,
    hands: 'R', handsInfo: 'Main droite seule (position de Do, pouce sur Do central)', goal: 'Jouer trois notes voisines avec les doigts 1, 2, 3, en comptant noires et blanches.', provenance: ORIGINAL, license: ORIGINAL_LICENSE },
  { id: 'deb-echo', title: 'Le jeu de l\'écho', composer: 'PianoMaster — pièce originale', genre: 'Pièces pour débutants', level: 0, skills: ['Position de Do', 'Deux mains', 'Notes conjointes'], bpm: 84, timeSignature: [4, 4], build: echo,
    hands: 'both', handsInfo: 'Mains alternées : la main droite propose, la main gauche répète une octave plus bas', goal: 'Alterner les mains sans perdre la pulsation, avec les mêmes notes aux deux mains.', provenance: ORIGINAL, license: ORIGINAL_LICENSE },
  { id: 'deb-valse-do', title: 'Petite valse en Do', composer: 'PianoMaster — pièce originale', genre: 'Pièces pour débutants', level: 1, skills: ['Mesure à 3/4', 'Position de Do', 'Basse à la main gauche'], bpm: 96, timeSignature: [3, 4], build: petiteValse,
    hands: 'both', handsInfo: 'Main droite : mélodie ; main gauche : une basse tenue par mesure (Do ou Sol)', goal: 'Sentir la mesure à trois temps et tenir la basse pendant que la mélodie avance.', provenance: ORIGINAL, license: ORIGINAL_LICENSE },
  { id: 'deb-unisson', title: 'Marche à l\'unisson', composer: 'PianoMaster — pièce originale', genre: 'Pièces pour débutants', level: 1, skills: ['Position de Do', 'Deux mains', 'Coordination'], bpm: 80, timeSignature: [4, 4], build: unisson,
    hands: 'both', handsInfo: 'Les deux mains jouent la même mélodie, à une octave d\'écart', goal: 'Jouer exactement ensemble aux deux mains (mouvement parallèle, doigts différents).', provenance: ORIGINAL, license: ORIGINAL_LICENSE },
  { id: 'deb-touches-noires', title: 'Sur les touches noires', composer: 'PianoMaster — pièce originale', genre: 'Pièces pour débutants', level: 0, skills: ['Touches noires fréquentes', 'Gamme pentatonique', 'Notes tenues'], bpm: 88, timeSignature: [4, 4], build: touchesNoires,
    hands: 'both', handsInfo: 'Main droite sur les touches noires ; main gauche : une quinte tenue (Fa♯ – Do♯)', goal: 'Se repérer sur les groupes de deux et de trois touches noires.', provenance: ORIGINAL, license: ORIGINAL_LICENSE, keySignature: { sf: 6, minor: false } },
  { id: 'deb-promenade-sol', title: 'Promenade en Sol', composer: 'PianoMaster — pièce originale', genre: 'Pièces pour débutants', level: 1, skills: ['Position de Sol', 'Tonalité de Sol', 'Basse à la main gauche'], bpm: 88, timeSignature: [4, 4], build: promenadeSol,
    hands: 'both', handsInfo: 'Position de Sol aux deux mains ; main gauche : une basse tenue par mesure', goal: 'Changer de position de cinq doigts (Sol) et lire Si et Ré dans cette position.', provenance: ORIGINAL, license: ORIGINAL_LICENSE, keySignature: { sf: 1, minor: false } },
  { id: 'deb-berceuse-la', title: 'Berceuse en La mineur', composer: 'PianoMaster — pièce originale', genre: 'Pièces pour débutants', level: 1, skills: ['Mode mineur', 'Tonalité de La mineur', 'Mesure à 3/4', 'Legato'], bpm: 72, timeSignature: [3, 4], build: berceuseLaMineur,
    hands: 'both', handsInfo: 'Position de La aux deux mains ; main gauche : La et Mi tenus', goal: 'Entendre le mode mineur et jouer lié, doucement, dans une nouvelle position.', provenance: ORIGINAL, license: ORIGINAL_LICENSE, keySignature: { sf: 0, minor: true } },
  { id: 'deb-petits-pains', title: 'Petits pains chauds (Hot Cross Buns)', composer: 'Traditionnel anglais', genre: 'Comptines', level: 0, skills: ['Position de Do', 'Notes conjointes', 'Croches'], bpm: 92, timeSignature: [4, 4], build: petitsPains,
    hands: 'both', handsInfo: 'Main droite : trois notes (Mi Ré Do) ; main gauche : une basse tenue par mesure', goal: 'Trois notes, noires, blanches et croches : le premier morceau complet.', provenance: TRAD, license: TRAD_LICENSE },
  { id: 'deb-yankee', title: 'Yankee Doodle', composer: 'Traditionnel américain (XVIIIe siècle)', genre: 'Traditionnel', level: 1, skills: ['Notes conjointes', 'Extension de la main', 'Basse à la main gauche'], bpm: 108, timeSignature: [4, 4], build: yankeeDoodle,
    hands: 'both', handsInfo: 'Main droite : mélodie de Sol à Fa (pouce sur Do, le pouce descend vers Si et Sol) ; main gauche : basse tenue', goal: 'Déplacer légèrement la main sous la position de Do (Si, La, Sol) et revenir.', provenance: TRAD, license: TRAD_LICENSE },
];
