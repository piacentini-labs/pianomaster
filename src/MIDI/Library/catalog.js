// PianoMaster — Catalogue musical libre de droits
// Uniquement des œuvres du DOMAINE PUBLIC (airs traditionnels, compositeurs décédés depuis plus de 70 ans) : soit des
// arrangements pédagogiques simplifiés écrits note à note pour PianoMaster (ce fichier), soit des fichiers MIDI tiers
// dont la licence du FICHIER a été vérifiée (sourced-catalog.js, registre de provenance).
// Chaque morceau porte ses métadonnées : titre, compositeur, difficulté, compétences, mains, provenance, licence
// (la durée est calculée). Les chansons protégées (films, variété récente…) ne sont pas distribuées : l'utilisateur peut
// importer ses propres fichiers, qui restent soumis aux droits de leurs auteurs.

import { writeMidi } from './midi-writer.js';
import { DEMO_PIECES } from './demo-pieces.js';
import { SOURCED } from './sourced-catalog.js';
import { BEGINNER_PIECES } from './beginner-pieces.js';

export const PROVENANCE = 'Arrangement simplifié écrit note à note pour PianoMaster (Jessy Piacentini, 2026) ; fichier MIDI généré par le logiciel, sous licence GPL-3.0-only.';
const PD = 'Œuvre du domaine public. Arrangement PianoMaster.';

/** Suite de notes [hauteur | null (silence), durée en temps] à partir d'un temps donné. */
function line(start, hand, items) {
  const out = [];
  let beat = start;
  for (const [pitch, beats] of items) {
    if (pitch != null) out.push({ pitch, beat, beats: beats * 0.95, hand, velocity: hand === 'L' ? 60 : 82 });
    beat += beats;
  }
  return out;
}

/** Main gauche : une note (ou un accord) par mesure, tenue toute la mesure. */
function basses(start, list, beatsPerBar) {
  return list.flatMap((x, i) => (Array.isArray(x) ? x : [x]).map((pitch) => ({ pitch, beat: start + i * beatsPerBar, beats: beatsPerBar * 0.95, hand: 'L', velocity: 58 })));
}

// Hauteurs utiles (numérotation internationale : Do4 = 60)
const D2 = 38; const E2 = 40; const F2 = 41; const FS2 = 42; const G2 = 43; const A2 = 45; const B2 = 47;
const C3 = 48; const D3 = 50;

function marie() {
  const rh = [[64, 1], [62, 1], [60, 1], [62, 1], [64, 1], [64, 1], [64, 2], [62, 1], [62, 1], [62, 2], [64, 1], [67, 1], [67, 2],
    [64, 1], [62, 1], [60, 1], [62, 1], [64, 1], [64, 1], [64, 1], [64, 1], [62, 1], [62, 1], [64, 1], [62, 1], [60, 4]];
  return [...line(0, 'R', rh), ...basses(0, [C3, C3, G2, C3, C3, C3, G2, C3], 4)];
}

function jingleBells() {
  const a = [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 4]];
  const b1 = [[65, 1], [65, 1], [65, 1.5], [65, 0.5], [65, 1], [64, 1], [64, 1], [64, 0.5], [64, 0.5], [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2]];
  const b2 = [[65, 1], [65, 1], [65, 1.5], [65, 0.5], [65, 1], [64, 1], [64, 1], [64, 0.5], [64, 0.5], [67, 1], [67, 1], [65, 1], [62, 1], [60, 4]];
  return [...line(0, 'R', [...a, ...b1, ...a, ...b2]), ...basses(0, [C3, C3, C3, C3, F2, C3, D3, G2, C3, C3, C3, C3, F2, C3, G2, C3], 4)];
}

function joyeuxAnniversaire() {
  // levée de 1 temps (sol – sol), mesures à 3 temps
  const rh = [[67, 0.75], [67, 0.25], [69, 1], [67, 1], [72, 1], [71, 2], [67, 0.75], [67, 0.25], [69, 1], [67, 1], [74, 1], [72, 2],
    [67, 0.75], [67, 0.25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 1], [77, 0.75], [77, 0.25], [76, 1], [72, 1], [74, 1], [72, 3]];
  return [...line(0, 'R', rh), ...basses(1, [C3, G2, G2, C3, C3, F2, [C3, G2], C3], 3)];
}

function douceNuit() {
  // 6/8 (exprimé en noires : 3 noires par mesure)
  const p = [[67, 0.75], [69, 0.25], [67, 0.5], [64, 1.5]];
  const q = [[69, 1], [69, 0.5], [72, 0.75], [71, 0.25], [69, 0.5]];
  const rh = [...p, ...p, [74, 1], [74, 0.5], [71, 1.5], [72, 1], [72, 0.5], [67, 1.5], ...q, ...p, ...q, ...p,
    [74, 1], [74, 0.5], [77, 0.75], [74, 0.25], [71, 0.5], [72, 1.5], [76, 1.5], [72, 0.5], [67, 0.5], [64, 0.5], [67, 0.75], [65, 0.25], [62, 0.5], [60, 3]];
  return [...line(0, 'R', rh), ...basses(0, [C3, C3, G2, C3, F2, C3, F2, C3, G2, C3, [C3, G2], C3], 3)];
}

function greensleeves() {
  const rh = [[69, 1], [72, 2], [74, 1], [76, 1.5], [77, 0.5], [76, 1], [74, 2], [71, 1], [67, 1.5], [69, 0.5], [71, 1], [72, 2], [69, 1],
    [69, 1.5], [68, 0.5], [69, 1], [71, 2], [68, 1], [64, 2], [69, 1], [72, 2], [74, 1], [76, 1.5], [77, 0.5], [76, 1], [74, 2], [71, 1],
    [67, 1.5], [69, 0.5], [71, 1], [72, 1.5], [71, 0.5], [69, 1], [68, 1.5], [66, 0.5], [68, 1], [69, 3]];
  return [...line(0, 'R', rh), ...basses(1, [A2, C3, G2, E2, A2, F2, E2, E2, A2, C3, G2, E2, F2, E2, A2], 3)];
}

function quandLesSaints() {
  const pickup = [[null, 1], [60, 1], [64, 1], [65, 1]];
  const rh = [...pickup, [67, 4], ...pickup, [67, 4], ...pickup, [67, 2], [64, 2], [60, 2], [64, 2], [62, 4],
    [null, 1], [64, 1], [64, 1], [62, 1], [60, 3], [60, 1], [64, 2], [67, 2], [67, 1], [65, 3], [null, 2], [64, 1], [65, 1], [67, 2], [64, 2], [60, 2], [62, 2], [60, 4]];
  return [...line(0, 'R', rh), ...basses(0, [C3, C3, C3, C3, C3, C3, C3, G2, C3, C3, C3, F2, C3, C3, G2, C3], 4)];
}

function londonBridge() {
  const a = [[67, 1.5], [69, 0.5], [67, 1], [65, 1], [64, 1], [65, 1], [67, 2], [62, 1], [64, 1], [65, 2], [64, 1], [65, 1], [67, 2]];
  const end = [[67, 1.5], [69, 0.5], [67, 1], [65, 1], [64, 1], [65, 1], [67, 2], [62, 2], [67, 2], [64, 1], [60, 3]];
  return [...line(0, 'R', [...a, ...end]), ...basses(0, [C3, C3, G2, C3, C3, C3, G2, C3], 4)];
}

function ramezRamez() {
  // « Row, Row, Row Your Boat », 6/8 (3 noires par mesure)
  const rh = [[60, 1.5], [60, 1.5], [60, 1], [62, 0.5], [64, 1.5], [64, 1], [62, 0.5], [64, 1], [65, 0.5], [67, 3],
    [72, 0.5], [72, 0.5], [72, 0.5], [67, 0.5], [67, 0.5], [67, 0.5], [64, 0.5], [64, 0.5], [64, 0.5], [60, 0.5], [60, 0.5], [60, 0.5],
    [67, 1], [65, 0.5], [64, 1], [62, 0.5], [60, 3]];
  return [...line(0, 'R', rh), ...basses(0, [C3, C3, C3, C3, C3, C3, G2, C3], 3)];
}

function menuetEnSol() {
  const a = [[74, 1], [67, 0.5], [69, 0.5], [71, 0.5], [72, 0.5], [74, 1], [67, 1], [67, 1], [76, 1], [72, 0.5], [74, 0.5], [76, 0.5], [78, 0.5], [79, 1], [67, 1], [67, 1],
    [72, 1], [74, 0.5], [72, 0.5], [71, 0.5], [69, 0.5], [71, 1], [72, 0.5], [71, 0.5], [69, 0.5], [67, 0.5]];
  const end1 = [[66, 1], [67, 0.5], [69, 0.5], [71, 0.5], [67, 0.5], [69, 3]];
  const end2 = [[69, 1], [71, 0.5], [69, 0.5], [67, 0.5], [66, 0.5], [67, 3]];
  return [...line(0, 'R', [...a, ...end1, ...a, ...end2]), ...basses(0, [G2, B2, C3, B2, A2, G2, D3, D2, G2, B2, C3, B2, A2, G2, D3, G2], 3)];
}

function roiDeLaMontagne() {
  const a = [[59, 0.5], [61, 0.5], [62, 0.5], [64, 0.5], [66, 0.5], [62, 0.5], [66, 1], [65, 0.5], [61, 0.5], [65, 1], [64, 0.5], [60, 0.5], [64, 1],
    [59, 0.5], [61, 0.5], [62, 0.5], [64, 0.5], [66, 0.5], [62, 0.5], [66, 0.5], [71, 0.5], [69, 0.5], [66, 0.5], [62, 0.5], [66, 0.5], [69, 2]];
  return [...line(0, 'R', [...a, ...a]), ...basses(0, [B2, FS2, B2, FS2, B2, FS2, B2, FS2], 4)];
}

function largoNouveauMonde() {
  const rh = [[64, 1.5], [67, 0.5], [67, 2], [64, 1.5], [62, 0.5], [60, 2], [62, 1], [64, 1], [67, 1], [64, 1], [62, 4],
    [64, 1.5], [67, 0.5], [67, 2], [64, 1.5], [62, 0.5], [60, 2], [62, 1], [64, 1], [62, 1.5], [60, 0.5], [60, 4]];
  return [...line(0, 'R', rh), ...basses(0, [C3, [F2, C3], G2, G2, C3, [F2, C3], G2, C3], 4)];
}

function canonPachelbel() {
  // basse obstinée (blanches) et première voix descendante (en Ré majeur)
  const rh = [[78, 2], [76, 2], [74, 2], [73, 2], [71, 2], [69, 2], [71, 2], [73, 2]];
  const bass = [D3, A2, B2, FS2, G2, D2, G2, A2];
  const out = [];
  for (let rep = 0; rep < 2; rep++) {
    out.push(...line(rep * 16, 'R', rh));
    bass.forEach((p, i) => out.push({ pitch: p, beat: rep * 16 + i * 2, beats: 1.9, hand: 'L', velocity: 58 }));
  }
  out.push({ pitch: 74, beat: 32, beats: 4, hand: 'R', velocity: 70 }, { pitch: D2, beat: 32, beats: 4, hand: 'L', velocity: 58 });
  return out;
}

const piece = (id, title, composer, genre, level, skills, bpm, timeSignature, build, extra = {}) => ({
  id, title, composer, genre, level, skills, hands: 'both', handsInfo: 'Deux mains (main gauche simple : basses ou accords tenus)', bpm, timeSignature,
  provenance: PROVENANCE, license: PD, build, ...extra,
});

export const CATALOG = [
  piece('cat-marie', 'Marie avait un petit agneau', 'Traditionnel', 'Comptines', 0, ['Position de Do', 'Notes conjointes'], 100, [4, 4], marie),
  piece('cat-london', 'Le pont de Londres (London Bridge)', 'Traditionnel', 'Comptines', 0, ['Position de Do', 'Rythme pointé'], 104, [4, 4], londonBridge),
  piece('cat-rame', 'Rame, rame, rame (Row, Row, Row Your Boat)', 'Traditionnel', 'Comptines', 1, ['Mesure à 6/8', 'Croches'], 92, [6, 8], ramezRamez),
  piece('cat-jingle', 'Jingle Bells (refrain)', 'James Lord Pierpont (1822-1893)', 'Fêtes', 1, ['Notes répétées', 'Rythme pointé', 'Basse à la main gauche'], 112, [4, 4], jingleBells),
  piece('cat-anniversaire', 'Joyeux anniversaire', 'Mildred J. Hill (1859-1916) et Patty Hill (1868-1946)', 'Fêtes', 1, ['Mesure à 3/4', 'Levée', 'Sauts d\'octave'], 100, [3, 4], joyeuxAnniversaire, {
    license: 'Domaine public dans l\'Union européenne depuis 2017 (Patty Hill est décédée en 1946). Arrangement PianoMaster.',
  }),
  piece('cat-saints', 'Quand les saints (When the Saints Go Marching In)', 'Traditionnel (gospel américain)', 'Traditionnel', 1, ['Silences', 'Notes tenues', 'Accords I – IV – V'], 116, [4, 4], quandLesSaints),
  piece('cat-douce-nuit', 'Douce nuit (Stille Nacht)', 'Franz Xaver Gruber (1787-1863)', 'Fêtes', 1, ['Mesure à 6/8', 'Rythme pointé'], 72, [6, 8], douceNuit),
  piece('cat-largo', 'Symphonie du Nouveau Monde — Largo (thème)', 'Antonín Dvořák (1841-1904)', 'Classique', 1, ['Notes longues', 'Rythme pointé', 'Legato'], 60, [4, 4], largoNouveauMonde),
  piece('cat-canon', 'Canon en ré (basse et première voix)', 'Johann Pachelbel (1653-1706)', 'Classique', 1, ['Basse obstinée', 'Tonalité de Ré majeur', 'Coordination'], 60, [4, 4], canonPachelbel, { keySignature: { sf: 2, minor: false } }),
  piece('cat-greensleeves', 'Greensleeves', 'Traditionnel anglais (XVIe siècle)', 'Traditionnel', 2, ['Mode mineur', 'Altérations (sol♯)', 'Mesure à 3/4'], 96, [3, 4], greensleeves, { keySignature: { sf: 0, minor: true } }),
  piece('cat-menuet', 'Menuet en sol majeur (BWV Anh. 114)', 'Christian Petzold (1677-1733), autrefois attribué à J.-S. Bach', 'Classique', 2, ['Tonalité de Sol', 'Croches', 'Indépendance des mains'], 104, [3, 4], menuetEnSol, { keySignature: { sf: 1, minor: false } }),
  piece('cat-grieg', 'Dans l\'antre du roi de la montagne (thème)', 'Edvard Grieg (1843-1907)', 'Classique', 2, ['Croches', 'Altérations', 'Mode mineur'], 120, [4, 4], roiDeLaMontagne, { keySignature: { sf: 2, minor: true } }),
  // 1.4 : pièces pour débutants absolus (originales PianoMaster et airs traditionnels), doigtés écrits
  ...BEGINNER_PIECES,
];

/** Métadonnées des six morceaux de démonstration historiques (même statut : domaine public, arrangements PianoMaster). */
export const DEMO_META = {
  'demo-au-clair-de-la-lune': { level: 0, skills: ['Position de Do', 'Notes conjointes'] },
  'demo-frere-jacques': { level: 0, skills: ['Position de Do', 'Croches'] },
  'demo-ah-vous-dirai-je': { level: 0, skills: ['Position de Do', 'Sauts de quinte'] },
  'demo-ode-a-la-joie': { level: 1, skills: ['Notes conjointes', 'Rythme pointé'] },
  'demo-lettre-a-elise': { level: 2, skills: ['Mesure à 3/8', 'Altérations', 'Arpèges main gauche'] },
  'demo-prelude-en-do': { level: 3, skills: ['Arpèges', 'Régularité', 'Deux mains'] },
};

/** Durée (secondes) d'un morceau du catalogue. */
export function catalogDuration(p) {
  const notes = p.build();
  const end = Math.max(...notes.map((n) => n.beat + n.beats / 0.95));
  return Math.round((end * 60) / p.bpm);
}

/** Fichier MIDI d'un morceau du catalogue (deux pistes : main droite, main gauche). */
export function catalogMidi(p) {
  const notes = p.build();
  const track = (hand, name, channel) => ({ name, channel, program: 0, notes: notes.filter((n) => n.hand === hand) });
  // une pièce pour une seule main n'a qu'une piste (pas de piste vide)
  const tracks = [track('R', 'Main droite', 0), track('L', 'Main gauche', 1)].filter((t) => t.notes.length);
  return writeMidi({ title: p.title, bpm: p.bpm, timeSignature: p.timeSignature, keySignature: p.keySignature || { sf: 0, minor: false }, tracks });
}

/**
 * Doigtés écrits d'un morceau généré par PianoMaster (démonstration ou arrangement du catalogue), d'après la source
 * enregistrée dans la bibliothèque (`demo:<id>` ou `catalogue:<id>`). Clé : `${tick}:${hauteur}`. Vide sinon.
 */
export function fingeringsFor(source, ppq = 480) {
  const [kind, id] = String(source || '').split(':');
  const p = kind === 'demo' ? DEMO_PIECES.find((d) => d.id === id) : kind === 'catalogue' ? CATALOG.find((c) => c.id === id) : null;
  if (!p) return {};
  const map = {};
  for (const n of p.build()) if (n.finger) map[`${Math.round(n.beat * ppq)}:${n.pitch}`] = n.finger;
  return map;
}

/**
 * Catalogue complet affiché dans la bibliothèque : démonstrations, arrangements PianoMaster (fichier généré) et
 * morceaux sourcés (fichier tiers vérifié, `sourced: true`, durée mesurée). Chaque entrée porte sa propre provenance.
 */
export function fullCatalog() {
  const demos = DEMO_PIECES.map((d) => ({ ...d, ...DEMO_META[d.id], hands: 'both', handsInfo: 'Deux mains', provenance: PROVENANCE, license: PD, demo: true }));
  return [
    ...[...demos, ...CATALOG].map((p) => ({ ...p, duration: catalogDuration(p) })),
    ...SOURCED.map((p) => ({ ...p, sourced: true })),
  ];
}
