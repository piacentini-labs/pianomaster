// PianoMaster — Bibliothèque de démonstration
// Morceaux du domaine public, arrangés pour l'apprentissage. Générés en MIDI au premier lancement.

import { writeMidi } from './midi-writer.js';

const C_POSITION = { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 };

/** Enchaîne des notes [hauteur, durée] à partir d'un temps donné. */
function line(start, hand, items, fingers = null) {
  const out = [];
  let beat = start;
  for (const [pitch, beats] of items) {
    if (pitch != null) out.push({ pitch, beat, beats: beats * 0.95, hand, velocity: hand === 'L' ? 62 : 82, finger: fingers?.[pitch] });
    beat += beats;
  }
  return out;
}

function bars(start, hand, list, beatsPerBar = 4) {
  return list.flatMap((pitches, i) => (Array.isArray(pitches) ? pitches : [pitches]).flatMap((p, j, arr) => line(start + i * beatsPerBar + j * (beatsPerBar / arr.length), hand, [[p, beatsPerBar / arr.length]])));
}

const C3 = 48;
const G2 = 43;
const F2 = 41;
const F3 = 53;

function auClairDeLaLune() {
  const A = [[60, 1], [60, 1], [60, 1], [62, 1], [64, 2], [62, 2], [60, 1], [64, 1], [62, 1], [62, 1], [60, 4]];
  const B = [[62, 1], [62, 1], [62, 1], [62, 1], [57, 2], [57, 2], [62, 1], [60, 1], [59, 1], [57, 1], [55, 4]];
  return [
    ...line(0, 'R', [...A, ...A, ...B, ...A], C_POSITION),
    ...bars(0, 'L', [C3, [C3, G2], [C3, G2], C3, C3, [C3, G2], [C3, G2], C3, G2, F2, G2, G2, C3, [C3, G2], [C3, G2], C3]),
  ];
}

function frereJacques() {
  const p1 = [[60, 1], [62, 1], [64, 1], [60, 1]];
  const p2 = [[64, 1], [65, 1], [67, 2]];
  const p3 = [[67, 0.5], [69, 0.5], [67, 0.5], [65, 0.5], [64, 1], [60, 1]];
  const p4 = [[60, 1], [55, 1], [60, 2]];
  return [
    ...line(0, 'R', [...p1, ...p1, ...p2, ...p2, ...p3, ...p3, ...p4, ...p4], C_POSITION),
    ...bars(0, 'L', Array.from({ length: 8 }, () => [C3, G2])),
  ];
}

function ahVousDiraisJe() {
  const a = [[60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2], [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2]];
  const b = [[67, 1], [67, 1], [65, 1], [65, 1], [64, 1], [64, 1], [62, 2]];
  const lhA = [C3, [F3, C3], [F3, C3], [G2, C3]];
  const lhB = [[C3, G2], [C3, G2]];
  return [
    ...line(0, 'R', [...a, ...b, ...b, ...a], C_POSITION),
    ...bars(0, 'L', [...lhA, ...lhB, ...lhB, ...lhA]),
  ];
}

function odeALaJoie() {
  const a1 = [[64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1]];
  const end1 = [[64, 1.5], [62, 0.5], [62, 2]];
  const end2 = [[62, 1.5], [60, 0.5], [60, 2]];
  const mid = [[62, 1], [62, 1], [64, 1], [60, 1], [62, 1], [64, 0.5], [65, 0.5], [64, 1], [60, 1], [62, 1], [64, 0.5], [65, 0.5], [64, 1], [62, 1], [60, 1], [62, 1], [55, 2]];
  return [
    ...line(0, 'R', [...a1, ...end1, ...a1, ...end2, ...mid, ...a1, ...end2], C_POSITION),
    ...bars(0, 'L', [C3, G2, C3, G2, C3, G2, C3, [G2, C3], G2, C3, G2, [C3, G2], C3, G2, C3, [G2, C3]]),
  ];
}

/**
 * Lettre à Élise (Beethoven, WoO 59), début : mélodie et arpèges de la main gauche (domaine public).
 * Doigté de la main droite : doigté RECOMMANDÉ pour l'apprentissage (un parmi d'autres, voir
 * Learning/Course/fingering-course.js qui en explique la logique et les alternatives) ; ce n'est pas un doigté
 * d'édition « officiel ». Main gauche : arpèges 5-2-1 (doigté usuel d'un arpège à l'octave).
 */
export const ELISE_FINGERING = {
  motif: [5, 4, 5, 4, 5, 2, 4, 3], // Mi Ré♯ Mi Ré♯ Mi Si Ré Do (puis La avec le pouce)
  arpA: [1, 2, 3], // Do Mi La (après le La au pouce : la main se replace)
  arpE: [1, 3, 4], // Mi Sol♯ Si
  endingFirst: [1, 5, 4], // Mi, Mi (octave), Ré♯ : retour au motif
  endingSecond: [1, 4, 3], // Mi, Do, Si → La (2)
};

function lettreAElise() {
  const s = 0.25;
  const out = [];
  const F = ELISE_FINGERING;
  const r = (beat, pitch, beats = s, finger) => out.push({ pitch, beat, beats: beats * 0.95, hand: 'R', velocity: 78, finger });
  const l = (beat, pitch, beats, finger) => out.push({ pitch, beat, beats, hand: 'L', velocity: 58, finger });
  const turn = (b) => [76, 75, 76, 71, 74, 72].forEach((p, i) => r(b + i * s, p, s, F.motif[i + 2]));
  const lhA = (b) => { l(b, 45, 1.45, 5); l(b + s, 52, 1.2, 2); l(b + 2 * s, 57, 0.95, 1); };
  const lhE = (b) => { l(b, 40, 1.45, 5); l(b + s, 52, 1.2, 2); l(b + 2 * s, 56, 0.95, 1); };
  r(1.0, 76, s, F.motif[0]); r(1.25, 75, s, F.motif[1]);
  let b = 1.5;
  turn(b); b += 1.5;
  r(b, 69, 0.5, 1); r(b + 0.75, 60, s, F.arpA[0]); r(b + 1.0, 64, s, F.arpA[1]); r(b + 1.25, 69, s, F.arpA[2]); lhA(b); b += 1.5;
  r(b, 71, 0.5, 4); r(b + 0.75, 64, s, F.arpE[0]); r(b + 1.0, 68, s, F.arpE[1]); r(b + 1.25, 71, s, F.arpE[2]); lhE(b); b += 1.5;
  r(b, 72, 0.5, 5); r(b + 0.75, 64, s, F.endingFirst[0]); r(b + 1.0, 76, s, F.endingFirst[1]); r(b + 1.25, 75, s, F.endingFirst[2]); lhA(b); b += 1.5;
  turn(b); b += 1.5;
  r(b, 69, 0.5, 1); r(b + 0.75, 60, s, F.arpA[0]); r(b + 1.0, 64, s, F.arpA[1]); r(b + 1.25, 69, s, F.arpA[2]); lhA(b); b += 1.5;
  r(b, 71, 0.5, 4); r(b + 0.75, 64, s, F.endingSecond[0]); r(b + 1.0, 72, s, F.endingSecond[1]); r(b + 1.25, 71, s, F.endingSecond[2]); lhE(b); b += 1.5;
  r(b, 69, 1.5, 2); lhA(b);
  return out;
}

function preludeEnDo() {
  const chords = [
    [60, 64, 67, 72, 76], [60, 62, 69, 74, 77], [59, 62, 67, 74, 77], [60, 64, 67, 72, 76],
    [60, 64, 69, 76, 81], [60, 62, 66, 69, 74], [59, 62, 67, 74, 79], [59, 60, 64, 67, 72],
    [57, 60, 64, 67, 72], [50, 57, 62, 66, 72], [55, 59, 62, 67, 71],
  ];
  const out = [];
  chords.forEach((c, bar) => {
    for (let half = 0; half < 2; half++) {
      const b = bar * 4 + half * 2;
      out.push({ pitch: c[0], beat: b, beats: 1.95, hand: 'L', velocity: 60 });
      out.push({ pitch: c[1], beat: b + 0.25, beats: 1.7, hand: 'L', velocity: 58 });
      [c[2], c[3], c[4], c[2], c[3], c[4]].forEach((p, i) => out.push({ pitch: p, beat: b + 0.5 + i * 0.25, beats: 0.24, hand: 'R', velocity: 70 }));
    }
  });
  const end = chords.length * 4;
  for (const p of [36, 48]) out.push({ pitch: p, beat: end, beats: 4, hand: 'L', velocity: 60 });
  for (const p of [64, 67, 72]) out.push({ pitch: p, beat: end, beats: 4, hand: 'R', velocity: 64 });
  return out;
}

export const DEMO_PIECES = [
  { id: 'demo-au-clair-de-la-lune', title: 'Au clair de la lune', composer: 'Traditionnel', genre: 'Comptines', bpm: 92, timeSignature: [4, 4], build: auClairDeLaLune },
  { id: 'demo-frere-jacques', title: 'Frère Jacques', composer: 'Traditionnel', genre: 'Comptines', bpm: 100, timeSignature: [4, 4], build: frereJacques },
  { id: 'demo-ah-vous-dirai-je', title: 'Ah ! vous dirai-je, maman', composer: 'Traditionnel', genre: 'Comptines', bpm: 96, timeSignature: [4, 4], build: ahVousDiraisJe },
  { id: 'demo-ode-a-la-joie', title: 'Ode à la joie', composer: 'Beethoven', genre: 'Classique', bpm: 104, timeSignature: [4, 4], build: odeALaJoie },
  { id: 'demo-lettre-a-elise', title: 'Lettre à Élise (début)', composer: 'Beethoven', genre: 'Classique', bpm: 76, timeSignature: [3, 8], keySignature: { sf: 0, minor: true }, build: lettreAElise },
  { id: 'demo-prelude-en-do', title: 'Prélude en Do majeur BWV 846 (mesures 1 à 11)', composer: 'Bach', genre: 'Classique', bpm: 66, timeSignature: [4, 4], build: preludeEnDo },
];

/** Produit le fichier MIDI d'un morceau de démonstration. */
export function demoMidi(piece) {
  const notes = piece.build();
  const track = (hand, name, channel) => ({ name, channel, program: 0, notes: notes.filter((n) => n.hand === hand) });
  return writeMidi({
    title: piece.title,
    bpm: piece.bpm,
    timeSignature: piece.timeSignature,
    keySignature: piece.keySignature || { sf: 0, minor: false },
    tracks: [track('R', 'Main droite', 0), track('L', 'Main gauche', 1)],
  });
}

/** Doigtés connus des morceaux de démonstration (clé : `${tempsEnTicks}:${hauteur}`). */
export function demoFingerings(piece, ppq = 480) {
  const map = {};
  for (const n of piece.build()) if (n.finger) map[`${Math.round(n.beat * ppq)}:${n.pitch}`] = n.finger;
  return map;
}
