// PianoMaster — Moteur pédagogique › Exercices
// Génération automatique d'exercices (gammes, arpèges, accords, position de cinq doigts, lecture, rythme, agilité).
// Chaque exercice est décrit par une « spécification » sérialisable : il peut être régénéré à l'identique.

import { tx } from '../../Core/I18n/i18n.js';
import { scalePitches, scaleFingering, triadPitches, arpeggioFingering, keyName, keySignatureFor, SCALES } from '../../Piano/Scales/scales.js';
import { pitchClassName } from '../../Piano/Notes/notes.js';
import { SIGHT_RULES, barViolations, melodyViolations, rhythmCells, rhythmViolations } from './music-rules.js';

export const EXERCISE_TYPES = [
  { id: 'scale', label: tx('Gamme'), icon: 'scale', description: tx('Montée et descente de la gamme, avec doigtés.'), mode: 'wait' },
  { id: 'arpeggio', label: tx('Arpège'), icon: 'wave', description: tx('Accord parfait égrené sur une ou deux octaves.'), mode: 'wait' },
  { id: 'fiveFinger', label: tx('Position de 5 doigts'), icon: 'hand', description: tx('Indépendance et régularité des cinq doigts.'), mode: 'wait' },
  { id: 'chords', label: tx('Cadence I–IV–V–I'), icon: 'chord', description: tx('Enchaînement des accords principaux de la tonalité.'), mode: 'wait' },
  { id: 'inversions', label: tx('Renversements'), icon: 'stairs', description: tx('Accord parfait et ses renversements.'), mode: 'wait' },
  { id: 'diatonic', label: tx('Accords de la gamme'), icon: 'grid', description: tx('Les sept accords construits sur la gamme.'), mode: 'wait' },
  { id: 'reading', label: tx('Lecture de notes'), icon: 'eye', description: tx('Notes aléatoires à trouver sur le clavier.'), mode: 'wait' },
  { id: 'rhythm', label: tx('Rythme'), icon: 'metronome', description: tx('Figures rythmiques à jouer en mesure.'), mode: 'play' },
  { id: 'hanon', label: tx('Agilité (Hanon n°1)'), icon: 'bolt', description: tx('Motif progressif pour la vélocité.'), mode: 'play' },
  { id: 'sight', label: tx('Lecture à vue'), icon: 'eye', description: tx('Mélodie inconnue (mouvements conjoints, rythmes simples) à déchiffrer sans s\'arrêter.'), mode: 'play' },
  { id: 'intervals', label: tx('Intervalles'), icon: 'stairs', description: tx('Seconde, tierce, quarte… depuis la tonique : repérer les distances.'), mode: 'wait' },
  { id: 'contrary', label: tx('Coordination des mains'), icon: 'hand', description: tx('Mouvements parallèle puis contraire des deux mains.'), mode: 'wait' },
  { id: 'progression', label: tx('Enchaînement d\'accords'), icon: 'chord', description: tx('Suites d\'accords courantes (variété, jazz…) jouées avec des renversements proches.'), mode: 'wait' },
  { id: 'accompanied', label: tx('Mélodie accompagnée'), icon: 'music', description: tx('Une petite mélodie à la main droite, des accords à la main gauche.'), mode: 'wait' },
];

function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rootFor(pc, hand) {
  const r = 60 + pc - (pc > 7 ? 12 : 0);
  return hand === 'L' ? r - 12 : r;
}

function handsOf(spec) {
  return spec.hands === 'both' ? ['R', 'L'] : [spec.hands === 'L' ? 'L' : 'R'];
}

function push(out, hand, pitch, beat, beats, finger) {
  out.push({ pitch, beat, beats: beats * 0.92, hand, velocity: hand === 'L' ? 68 : 80, finger: finger || undefined });
}

function upDown(pitches, fingers) {
  const up = pitches.map((p, i) => ({ p, f: fingers?.[i] }));
  const down = up.slice(0, -1).reverse();
  return [...up, ...down];
}

/**
 * Formes d'une gamme ou d'un arpège (2.0, variantes de même notion : mêmes notes, mêmes doigtés) : montée puis
 * descente (forme d'origine), descente puis montée, notes doublées, groupes de trois notes (gammes, une octave).
 */
export const SCALE_SHAPES = {
  'montee-descente': tx('montée puis descente'),
  'descente-montee': tx('descente puis montée'),
  'notes-doublees': tx('chaque note jouée deux fois'),
  'groupes-de-trois': tx('par groupes de trois notes'),
};
export const ARPEGGIO_SHAPES = { 'montee-descente': tx('montée puis descente'), 'descente-montee': tx('descente puis montée') };

function shaped(pitches, fingers, shape) {
  const notes = pitches.map((p, i) => ({ p, f: fingers?.[i] }));
  if (shape === 'descente-montee') { const down = [...notes].reverse(); return [...down, ...notes.slice(1)]; }
  if (shape === 'notes-doublees') return upDown(pitches, fingers).flatMap((n) => [n, { ...n }]);
  if (shape === 'groupes-de-trois' && notes.length >= 4) {
    const out = [];
    for (let i = 0; i + 2 < notes.length; i++) out.push(notes[i], notes[i + 1], notes[i + 2]);
    out.push(notes[notes.length - 1]);
    return out;
  }
  return upDown(pitches, fingers);
}

function scaleExercise(spec) {
  const out = [];
  const octaves = spec.octaves || 1;
  const step = spec.level >= 3 ? 0.5 : 1;
  for (const hand of handsOf(spec)) {
    const root = rootFor(spec.key, hand) - (hand === 'L' && octaves > 1 ? 12 : 0);
    const seq = shaped(scalePitches(root, spec.scale, octaves), scaleFingering(spec.key, spec.scale, hand, octaves), SCALE_SHAPES[spec.shape] ? spec.shape : 'montee-descente');
    seq.forEach((n, i) => push(out, hand, n.p, i * step, step, n.f));
  }
  return out;
}

function arpeggioExercise(spec) {
  const out = [];
  const octaves = spec.octaves || 1;
  const step = spec.level >= 3 ? 0.5 : 1;
  for (const hand of handsOf(spec)) {
    const root = rootFor(spec.key, hand) - (hand === 'L' && octaves > 1 ? 12 : 0);
    const seq = shaped(triadPitches(root, spec.minor, octaves), arpeggioFingering(spec.key, hand, octaves), ARPEGGIO_SHAPES[spec.shape] ? spec.shape : 'montee-descente');
    seq.forEach((n, i) => push(out, hand, n.p, i * step, step, n.f));
  }
  return out;
}

/**
 * Motifs de la position de cinq doigts (2.0) : indices 0 à 4 de la position (pouce → auriculaire à droite). Tous restent
 * dans les cinq notes de la position : aucune note nouvelle, mêmes doigts, seul l'ordre change.
 */
export const FIVE_PATTERNS = {
  'monte-descend': { label: tx('montée, descente, puis tierces'), idx: [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 1, 3, 2, 4, 3, 1, 0] },
  'descend-monte': { label: tx('descente puis montée'), idx: [4, 3, 2, 1, 0, 1, 2, 3, 4, 2, 3, 1, 2, 0, 1, 3, 4] },
  tierces: { label: tx('par tierces'), idx: [0, 2, 1, 3, 2, 4, 3, 1, 2, 0] },
  broderies: { label: tx('broderies (note voisine et retour)'), idx: [0, 1, 0, 1, 2, 1, 2, 3, 2, 3, 4, 3, 2, 1, 0] },
  echos: { label: tx('échos (aller-retour de trois notes)'), idx: [0, 1, 2, 1, 0, 2, 3, 4, 3, 2, 0] },
  'notes-repetees': { label: tx('chaque note répétée'), idx: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 3, 2, 1, 0] },
  'pouce-auriculaire': { label: tx('du pouce vers chaque doigt'), idx: [0, 1, 0, 2, 0, 3, 0, 4, 3, 2, 1, 0] },
  'grands-ecarts': { label: tx('écarts de la position'), idx: [0, 4, 1, 3, 2, 3, 1, 4, 0] },
};

function fiveFingerExercise(spec) {
  const out = [];
  const third = spec.minor ? 3 : 4;
  const offsets = [0, 2, third, 5, 7];
  // version simplifiée (doigts disponibles, finger-adapt.js) : position réduite à `span` notes voisines, jouées par
  // les doigts déclarés (`fingerSet`, ex. « 135 »), du grave à l'aigu
  const span = Math.max(2, Math.min(5, spec.span || 5));
  const full = (FIVE_PATTERNS[spec.pattern] || FIVE_PATTERNS['monte-descend']).idx;
  const pattern = span === 5 ? full : [...Array.from({ length: span }, (_, i) => i), ...Array.from({ length: span - 1 }, (_, i) => span - 2 - i), ...(span >= 3 ? [0, 2, 1, span - 1, 0] : [1, 0])];
  const set = spec.fingerSet ? String(spec.fingerSet).split('').map(Number).filter((f) => f >= 1 && f <= 5).sort((a, b) => a - b) : null;
  const step = spec.level >= 2 ? 0.5 : 1;
  for (const hand of handsOf(spec)) {
    const root = rootFor(spec.key, hand);
    const fingerFor = (idx) => {
      if (set && set.length >= span) return hand === 'R' ? set[idx] : set[set.length - 1 - idx];
      return hand === 'R' ? idx + 1 : 5 - idx;
    };
    pattern.forEach((idx, i) => push(out, hand, root + offsets[idx], i * step, i === pattern.length - 1 ? 2 : step, fingerFor(idx)));
  }
  return out;
}

function cadenceExercise(spec) {
  const out = [];
  const r = rootFor(spec.key, 'R');
  const m = spec.minor ? 3 : 4;
  const chords = [
    { notes: [r, r + m, r + 7], f: [1, 3, 5], bass: 0 },
    { notes: [r, r + 5, r + (spec.minor ? 8 : 9)], f: [1, 3, 5], bass: 5 },
    { notes: [r - 1, r + 2, r + 7], f: [1, 2, 5], bass: 7 },
    { notes: [r, r + m, r + 7], f: [1, 3, 5], bass: 0 },
  ];
  const lhFingers = { 0: 5, 5: 2, 7: 1 };
  const hands = handsOf(spec);
  for (let rep = 0; rep < 2; rep++) {
    chords.forEach((c, i) => {
      const beat = (rep * 4 + i) * 2;
      if (hands.includes('R')) c.notes.forEach((p, j) => push(out, 'R', p, beat, 2, c.f[j]));
      if (hands.includes('L')) push(out, 'L', rootFor(spec.key, 'L') - 12 + c.bass, beat, 2, lhFingers[c.bass]);
    });
  }
  return out;
}

function inversionsExercise(spec) {
  const out = [];
  const hand = handsOf(spec)[0];
  const r = rootFor(spec.key, hand);
  const m = spec.minor ? 3 : 4;
  const shapes = [
    { notes: [r, r + m, r + 7], f: hand === 'R' ? [1, 3, 5] : [5, 3, 1] },
    { notes: [r + m, r + 7, r + 12], f: hand === 'R' ? [1, 2, 5] : [5, 3, 1] },
    { notes: [r + 7, r + 12, r + 12 + m], f: hand === 'R' ? [1, 3, 5] : [5, 2, 1] },
    { notes: [r + 12, r + 12 + m, r + 19], f: hand === 'R' ? [1, 3, 5] : [5, 3, 1] },
  ];
  const order = [0, 1, 2, 3, 2, 1, 0];
  order.forEach((s, i) => shapes[s].notes.forEach((p, j) => push(out, hand, p, i * 2, 2, shapes[s].f[j])));
  return out;
}

function diatonicExercise(spec) {
  const out = [];
  const hand = handsOf(spec)[0];
  const scale = scalePitches(rootFor(spec.key, hand), spec.minor ? 'harmonic' : 'major', 2);
  for (let d = 0; d < 8; d++) {
    const notes = [scale[d], scale[d + 2], scale[d + 4]];
    notes.forEach((p, j) => push(out, hand, p, d * 2, 2, hand === 'R' ? [1, 3, 5][j] : [5, 3, 1][j]));
  }
  return out;
}

/** Notes d'un exercice de lecture : `pool` explicite, sinon les premiers degrés de la gamme selon le niveau. */
export function readingPool(spec) {
  if (spec.pool) return [...spec.pool];
  const hand = handsOf(spec)[0];
  const scale = scalePitches(rootFor(spec.key, hand), spec.minor ? 'minor' : 'major', 2);
  const size = [3, 5, 8, 11, 15, 15][Math.max(0, Math.min(5, spec.level || 0))];
  return scale.slice(0, size);
}

/**
 * Cellules mélodiques (2.0) pour la lecture « par motifs » : indices dans les notes connues, triées du grave à l'aigu.
 * Toutes musicalement simples (pas, broderie, petit saut) ; chaque cellule ne fait que réordonner des notes connues.
 */
const READING_CELLS = [[0, 1, 2], [2, 1, 0], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [0, 1, 0], [1, 2, 1], [2, 1, 2], [0, 2, 0], [1, 0, 1]];

function readingExercise(spec) {
  const out = [];
  const rand = rng(spec.seed || 1);
  const hand = handsOf(spec)[0];
  const pool = readingPool(spec);
  const count = spec.length || 16;
  let last = null;
  const sorted = [...new Set(pool)].sort((a, b) => a - b);
  if (spec.motifs && sorted.length >= 3) {
    // lecture par motifs : cellules de trois notes voisines dans les notes connues, sans note répétée à la jonction
    const seq = [];
    while (seq.length < count) {
      const base = Math.floor(rand() * (sorted.length - 2));
      const cell = READING_CELLS[Math.floor(rand() * READING_CELLS.length)].map((k) => sorted[base + k]);
      if (cell[0] === seq[seq.length - 1]) continue;
      seq.push(...cell);
    }
    seq.slice(0, count).forEach((p, i) => push(out, hand, p, i * 2, 2));
    return out;
  }
  for (let i = 0; i < count; i++) {
    let p;
    do p = pool[Math.floor(rand() * pool.length)]; while (pool.length > 1 && p === last);
    last = p;
    push(out, hand, p, i * 2, 2);
  }
  return out;
}

const RHYTHMS = [
  [[1, 1, 1, 1], [2, 2], [2, 1, 1], [1, 1, 2], [4], [1, 1, 1, -1], [3, 1]],
  [[1, 1, 1, 1], [2, 2], [2, 1, 1], [1, 1, 2], [4], [1, -1, 1, 1], [3, 1]],
  [[0.5, 0.5, 1, 1, 1], [1, 0.5, 0.5, 1, 1], [0.5, 0.5, 0.5, 0.5, 2], [1.5, 0.5, 2], [1, 1, 0.5, 0.5, 1]],
  [[1.5, 0.5, 1.5, 0.5], [0.5, 1, 0.5, 2], [0.75, 0.25, 1, 2], [0.5, 1, 1, 1, 0.5], [1, -0.5, 0.5, 1, 1]],
  [[0.25, 0.25, 0.5, 1, 2], [0.75, 0.25, 0.75, 0.25, 2], [0.5, 1, 0.5, 0.5, 1, 0.5], [-0.5, 0.5, 1, -0.5, 0.5, 1]],
  [[0.25, 0.25, 0.25, 0.25, 0.5, 0.5, 2], [1 / 3, 1 / 3, 1 / 3, 1, 2], [0.75, 0.25, 0.5, 0.5, 0.5, 1.5]],
];

function rhythmExercise(spec) {
  const out = [];
  const rand = rng(spec.seed || 7);
  const hand = handsOf(spec)[0];
  const pitch = rootFor(spec.key, hand);
  const lvl = Math.max(0, Math.min(5, spec.level ?? 1));
  const bars = spec.length || 4;
  let beat = 0;
  for (let b = 0; b < bars; b++) {
    const options = [...RHYTHMS[lvl], ...(lvl > 0 ? RHYTHMS[lvl - 1] : [])];
    const pattern = options[Math.floor(rand() * options.length)];
    for (const d of pattern) {
      if (d > 0) push(out, hand, pitch, beat, d, hand === 'R' ? 1 : 5);
      beat += Math.abs(d);
    }
  }
  push(out, hand, pitch, beat, 4, hand === 'R' ? 1 : 5);
  return out;
}

/**
 * Rythme, moteur 2 (2.1) : chaque mesure est construite temps par temps à partir des cellules permises au niveau
 * (music-rules.js › RHYTHM_CELLS : une cellule de deux temps ne commence que sur le 1er ou le 3e temps), jamais trois
 * fois la même cellule de suite, premier son sur le premier temps, dernière mesure terminée par une blanche. Chaque motif
 * est VALIDÉ (rhythmViolations) avant d'être proposé ; refusé, il est régénéré (20 essais), sinon motif sûr.
 */
export function rhythmPatternV2(level, bars, seed) {
  const cells = rhythmCells(level);
  const draft = (rand) => {
    const out = [];
    for (let b = 0; b < bars; b++) {
      const last = b === bars - 1;
      let beat = 0;
      let prev = null;
      let same = 0;
      while (beat < 4) {
        if (last && beat === 2) { out.push(2); beat = 4; break; }
        const opts = [...cells[1].map((c) => [c, 1])];
        if (beat === 0 || beat === 2) opts.push(...cells[2].map((c) => [c, 2]));
        if (beat === 0 && !last) opts.push(...cells[4].map((c) => [c, 4]));
        const usable = opts.filter(([c]) => !(out.length === 0 && c[0] < 0));
        let pick = usable[Math.floor(rand() * usable.length)];
        for (let t = 0; t < 5 && same >= 2 && JSON.stringify(pick[0]) === prev; t++) pick = usable[Math.floor(rand() * usable.length)];
        const key = JSON.stringify(pick[0]);
        same = key === prev ? same + 1 : 1;
        prev = key;
        out.push(...pick[0]);
        beat += pick[1];
      }
    }
    return out;
  };
  for (let attempt = 0; attempt < 20; attempt++) {
    const p = draft(rng(((seed || 7) + attempt * 7919) >>> 0));
    if (!rhythmViolations(p, level).length) return p;
  }
  return [...Array.from({ length: (bars - 1) * 4 }, () => 1), 1, 1, 2];
}

function rhythmExerciseV2(spec) {
  const out = [];
  const hand = handsOf(spec)[0];
  const pitch = rootFor(spec.key, hand);
  const lvl = Math.max(0, Math.min(5, spec.level ?? 1));
  let beat = 0;
  for (const d of rhythmPatternV2(lvl, Math.max(1, spec.length || 4), spec.seed || 7)) {
    if (d > 0) push(out, hand, pitch, beat, d, hand === 'R' ? 1 : 5);
    beat += Math.abs(d);
  }
  return out;
}

function hanonExercise(spec) {
  const out = [];
  const pattern = [0, 2, 3, 4, 5, 4, 3, 2];
  const fingersR = [1, 2, 3, 4, 5, 4, 3, 2];
  const fingersL = [5, 4, 3, 2, 1, 2, 3, 4];
  const steps = spec.length || 8;
  for (const hand of handsOf(spec)) {
    const scale = scalePitches(rootFor(spec.key, hand) - (hand === 'L' ? 12 : 0), 'major', 3);
    let beat = 0;
    for (let s = 0; s < steps; s++) {
      pattern.forEach((deg, i) => push(out, hand, scale[s + deg], beat + i * 0.25, 0.25, hand === 'R' ? fingersR[i] : fingersL[i]));
      beat += 2;
    }
    push(out, hand, scale[steps], beat, 2, hand === 'R' ? 1 : 5);
  }
  return out;
}

/** Rythmes d'une mesure à 4 temps de la lecture à vue, par niveau (communs aux moteurs 1 et 2). */
const SIGHT_RHYTHMS = [[[1, 1, 1, 1], [2, 1, 1], [1, 1, 2]], [[1, 1, 1, 1], [2, 2], [1, 1, 2], [2, 1, 1]], [[1, 1, 0.5, 0.5, 1], [0.5, 0.5, 1, 2], [1, 0.5, 0.5, 1, 1], [2, 1, 1]], [[1.5, 0.5, 1, 1], [0.5, 0.5, 0.5, 0.5, 2], [1, 0.5, 0.5, 1.5, 0.5]]];

/**
 * Lecture à vue, moteur 1 (2.0.1, conservé À L'IDENTIQUE pour les séances et épreuves enregistrées) : mélodie dans la
 * tonalité, finissant sur la tonique la plus grave — d'où parfois un grand saut final (document 21, F1). Les nouveaux
 * contenus utilisent le moteur 2 (`engine: 2`, `sightExerciseV2`).
 */
function sightExercise(spec) {
  const out = [];
  const rand = rng(spec.seed || 5);
  const hand = handsOf(spec)[0];
  const lvl = Math.max(0, Math.min(3, spec.level ?? 1));
  const scale = scalePitches(rootFor(spec.key, hand), spec.minor ? 'minor' : 'major', 2);
  const span = [5, 8, 10, 13][lvl];
  const moves = [[-1, 1, -1, 1, 0], [-1, 1, -2, 2, -1, 1], [-1, 1, -2, 2, -3, 3, 1, -1], [-1, 1, -2, 2, -3, 3, -4, 4]][lvl];
  const rhythms = SIGHT_RHYTHMS[lvl];
  const bars = spec.length || 8;
  let idx = Math.floor(rand() * 3);
  let beat = 0;
  for (let b = 0; b < bars - 1; b++) {
    for (const d of rhythms[Math.floor(rand() * rhythms.length)]) {
      push(out, hand, scale[idx], beat, d);
      idx = Math.max(0, Math.min(span - 1, idx + moves[Math.floor(rand() * moves.length)]));
      beat += d;
    }
  }
  push(out, hand, scale[0], beat, 4);
  return out;
}

/**
 * Lecture à vue, moteur 2 (2.1) : marche par degrés à paramètres EXPLICITES (`SIGHT_RULES` : étendue, saut maximal,
 * fréquence des sauts, intervalles interdits), retour par degré conjoint après un saut d'une quarte ou plus, fin sur
 * la tonique la PLUS PROCHE approchée par degré conjoint. Chaque mélodie est vérifiée par des règles indépendantes
 * (music-rules.js) avant d'être proposée ; refusée, elle est régénérée (sous-graine suivante, 20 essais au plus) ; en
 * dernier recours, une mélodie conjointe sûre. Même graine = même mélodie (reproductible).
 */
export function sightRulesFor(spec) {
  const lvl = Math.max(0, Math.min(3, spec.level ?? 1));
  return { lvl, ...SIGHT_RULES[lvl] };
}

function sightDraftV2(spec, r, scale, hand, bars, rand) {
  const out = [];
  const tonics = [0, 7, 14].filter((i) => i < r.span);
  let idx = [0, 2, 4][Math.floor(rand() * 3)];
  let last = idx;
  let dir = rand() < 0.5 ? -1 : 1;
  let pending = 0;
  let beat = 0;
  for (let b = 0; b < bars - 1; b++) {
    for (const d of SIGHT_RHYTHMS[r.lvl][Math.floor(rand() * SIGHT_RHYTHMS[r.lvl].length)]) {
      push(out, hand, scale[idx], beat, d);
      last = idx;
      beat += d;
      let move;
      if (pending) { move = pending; pending = 0; } else if (r.maxStep > 1 && rand() < r.leapChance) {
        const size = 2 + Math.floor(rand() * (r.maxStep - 1));
        move = dir * size;
        if (size >= 3) pending = -dir; // compensation : retour par degré conjoint après une quarte ou plus
      } else {
        if (rand() < 0.3) dir = -dir;
        move = dir;
      }
      if (idx + move < 0 || idx + move > r.span - 1) { move = -move; dir = -dir; pending = 0; }
      idx = Math.max(0, Math.min(r.span - 1, idx + move));
    }
  }
  // dernière mesure : approche conjointe de la tonique la plus proche (au plus trois notes), puis tonique tenue
  const target = tonics.reduce((a, t) => (Math.abs(t - last) < Math.abs(a - last) ? t : a), tonics[0]);
  const path = [];
  for (let i = last + Math.sign(target - last); target !== last && i !== target; i += Math.sign(target - last)) path.push(i);
  path.slice(-3).forEach((i) => { push(out, hand, scale[i], beat, 1); beat += 1; });
  push(out, hand, scale[target], beat, 4 - Math.min(3, path.length));
  return out;
}

/** Dernier recours : noires par degrés conjoints (aller-retour dans la position), puis tonique approchée par le 2e degré. */
function sightSafeV2(r, scale, hand, bars) {
  const out = [];
  const top = Math.max(1, Math.min(r.span - 1, 4));
  const seq = [];
  for (let p = 1, d = 1; seq.length < (bars - 1) * 4;) {
    seq.push(p);
    p += d;
    if (p > top) { p = top - 1; d = -1; }
    if (p < 0) { p = 1; d = 1; }
  }
  seq.reverse().forEach((i, k) => push(out, hand, scale[i], k, 1));
  push(out, hand, scale[0], seq.length, 4);
  return out;
}

/** Violations des règles musicales d'une mélodie de lecture à vue (moteur 2) : vide = mélodie valide. */
export function sightViolations(notes, spec) {
  const r = sightRulesFor(spec);
  return [...barViolations(notes), ...melodyViolations(notes, { key: spec.key, scale: spec.minor ? 'minor' : 'major', maxLeapSemis: r.maxLeapSemis, forbidden: r.forbidden })];
}

function sightExerciseV2(spec) {
  const r = sightRulesFor(spec);
  const hand = handsOf(spec)[0];
  const scale = scalePitches(rootFor(spec.key, hand), spec.minor ? 'minor' : 'major', 2);
  const bars = Math.max(2, spec.length || 8);
  for (let attempt = 0; attempt < 20; attempt++) {
    const notes = sightDraftV2(spec, r, scale, hand, bars, rng(((spec.seed || 5) + attempt * 7919) >>> 0));
    if (!sightViolations(notes, spec).length) return notes;
  }
  return sightSafeV2(r, scale, hand, bars);
}

const INTERVAL_SETS = [[2, 4], [2, 4, 5, 7], [2, 3, 4, 5, 7, 9], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]];
/** Intervalles mélodiques depuis la tonique (demi-tons ; choisis selon le niveau). */
function intervalsExercise(spec) {
  const out = [];
  const rand = rng(spec.seed || 3);
  const hand = handsOf(spec)[0];
  const root = rootFor(spec.key, hand);
  const set = INTERVAL_SETS[Math.max(0, Math.min(3, spec.level ?? 1))];
  const count = spec.length || 8;
  for (let i = 0; i < count; i++) {
    const iv = set[Math.floor(rand() * set.length)];
    push(out, hand, root, i * 3, 1, hand === 'R' ? 1 : 5);
    push(out, hand, root + iv, i * 3 + 1, 1.5);
  }
  return out;
}

/** Coordination : mouvement parallèle (mêmes notes, deux octaves) puis contraire (en miroir depuis la tonique). */
function contraryExercise(spec) {
  const out = [];
  const r = rootFor(spec.key, 'R');
  const up = scalePitches(r, spec.minor ? 'minor' : 'major', 1).slice(0, 5);
  const down = scalePitches(r - 12, spec.minor ? 'minor' : 'major', 1).slice(0, 5);
  const step = spec.level >= 2 ? 0.5 : 1;
  let beat = 0;
  for (let i = 0; i < 5; i++, beat += step) { push(out, 'R', up[i], beat, step, i + 1); push(out, 'L', down[i], beat, step, 5 - i); }
  for (let i = 3; i >= 0; i--, beat += step) { push(out, 'R', up[i], beat, step, i + 1); push(out, 'L', down[i], beat, step, 5 - i); }
  beat += step;
  // contraire : la main gauche descend depuis la tonique pendant que la droite monte
  const low = scalePitches(r - 24, spec.minor ? 'minor' : 'major', 1); // de la tonique grave à la tonique (r - 12)
  const lDown = [7, 6, 5, 4, 3].map((i) => low[i]);
  for (let i = 0; i < 5; i++, beat += step) { push(out, 'R', up[i], beat, step, i + 1); push(out, 'L', lDown[i], beat, step, i + 1); }
  for (let i = 3; i >= 0; i--, beat += step) { push(out, 'R', up[i], beat, step, i + 1); push(out, 'L', lDown[i], beat, step, i + 1); }
  return out;
}

// ——— Enchaînements d'accords et mélodies accompagnées (1.2) ———
// Degrés exprimés en demi-tons depuis la tonique, avec le type d'accord.
export const PROGRESSIONS = {
  cadence: { label: tx('I – IV – V – I (cadence)'), chords: [[0, 'maj'], [5, 'maj'], [7, 'maj'], [0, 'maj']] },
  pop: { label: tx('I – V – vi – IV (variété)'), chords: [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']] },
  doowop: { label: tx('I – vi – IV – V (années 50)'), chords: [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj']] },
  minor: { label: tx('i – iv – V – i (mineur)'), chords: [[0, 'min'], [5, 'min'], [7, 'maj'], [0, 'min']] },
  jazz: { label: tx('ii7 – V7 – Imaj7 (jazz)'), chords: [[2, 'm7'], [7, '7'], [0, 'maj7'], [0, 'maj7']] },
};
const CHORD_SHAPES = { maj: [0, 4, 7], min: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], dim: [0, 3, 6], aug: [0, 4, 8], sus4: [0, 5, 7] };

/** Renversement le plus proche de l'accord précédent (conduite des voix), autour de `center`. */
function voiceLead(prev, pcs, center) {
  let best = null;
  for (let base = center - 9; base <= center + 9; base++) {
    if (!pcs.includes(((base % 12) + 12) % 12)) continue;
    const notes = [];
    let p = base;
    for (const pc of [...pcs.slice(pcs.indexOf(((base % 12) + 12) % 12)), ...pcs.slice(0, pcs.indexOf(((base % 12) + 12) % 12))]) {
      while (((p % 12) + 12) % 12 !== pc) p++;
      notes.push(p);
    }
    const cost = prev ? notes.reduce((s, n, i) => s + Math.abs(n - (prev[i] ?? prev[prev.length - 1])), 0) : Math.abs(notes[0] - center);
    if (!best || cost < best.cost) best = { notes, cost };
  }
  return best.notes;
}

/** Doigté usuel d'un accord serré selon son renversement (main droite / main gauche). */
function chordFingers(notes, rootPc, hand) {
  if (notes.length === 4) return hand === 'R' ? [1, 2, 3, 5] : [5, 3, 2, 1];
  const inv = notes.findIndex((n) => ((n % 12) + 12) % 12 === rootPc);
  if (hand === 'R') return inv === 0 ? [1, 3, 5] : inv === 2 ? [1, 2, 5] : [1, 3, 5];
  return inv === 0 ? [5, 3, 1] : inv === 2 ? [5, 3, 1] : [5, 2, 1];
}

function progressionChords(spec) {
  const prog = PROGRESSIONS[spec.prog] || PROGRESSIONS.cadence;
  return prog.chords.map(([deg, type]) => {
    const rootPc = (spec.key + deg) % 12;
    return { rootPc, type, pcs: CHORD_SHAPES[type].map((i) => (rootPc + i) % 12) };
  });
}

function progressionExercise(spec) {
  const out = [];
  const chords = progressionChords(spec);
  const beats = spec.level >= 2 ? 2 : 4;
  const hands = handsOf(spec);
  let prev = null;
  for (let rep = 0; rep < 2; rep++) {
    chords.forEach((c, i) => {
      const beat = (rep * chords.length + i) * beats;
      if (hands.includes('R')) {
        prev = voiceLead(prev, c.pcs, 64);
        const f = chordFingers(prev, c.rootPc, 'R');
        prev.forEach((p, j) => push(out, 'R', p, beat, beats, f[j]));
      }
      if (hands.includes('L')) {
        const root = 36 + c.rootPc + (c.rootPc > 7 ? 0 : 12);
        if (hands.includes('R')) push(out, 'L', root, beat, beats, undefined); // basse : fondamentale (doigté libre)
        else {
          const notes = voiceLead(null, c.pcs, root);
          const f = chordFingers(notes, c.rootPc, 'L');
          notes.forEach((p, j) => push(out, 'L', p, beat, beats, f[j]));
        }
      }
    });
  }
  return out;
}

/**
 * Mélodie simple (main droite, notes de l'accord et notes de passage) accompagnée par la main gauche ; difficulté :
 * 0 basse tenue, 1 accords plaqués, 2 basse puis accord, 3 accords brisés en croches. La mélodie n'a pas de doigté
 * (aucun doigté inventé) ; seuls les accords plaqués de la main gauche portent leur doigté usuel.
 */
function accompaniedExercise(spec) {
  const out = [];
  const rand = rng(spec.seed || 1);
  const chords = progressionChords(spec);
  const scale = scalePitches(rootFor(spec.key, 'R'), spec.prog === 'minor' ? 'minor' : 'major', 2);
  let mel = scale.find((p) => p >= 64) ?? scale[2];
  const level = Math.max(0, Math.min(3, spec.level ?? 1));
  chords.forEach((c, bar) => {
    const b0 = bar * 4;
    // main droite : temps 1 et 3 sur une note de l'accord proche, temps 2 et 4 en notes de passage (gamme)
    for (let beat = 0; beat < 4; beat++) {
      if (beat % 2 === 0) {
        const tones = scale.filter((p) => c.pcs.includes(p % 12) && Math.abs(p - mel) <= 5);
        mel = tones.length ? tones[Math.floor(rand() * tones.length)] : mel;
      } else {
        const i = scale.indexOf(mel);
        const dir = rand() < 0.5 ? -1 : 1;
        mel = scale[Math.max(0, Math.min(scale.length - 1, (i < 0 ? 2 : i) + dir))];
      }
      if (bar === chords.length - 1 && beat >= 2) {
        if (beat === 2) push(out, 'R', scale.find((p) => p >= 60 && p % 12 === c.rootPc) ?? mel, b0 + 2, 2);
        continue;
      }
      push(out, 'R', mel, b0 + beat, 1);
    }
    const root = 36 + c.rootPc + (c.rootPc > 7 ? 0 : 12);
    const block = voiceLead(null, c.pcs.slice(0, 3), root + 4);
    if (level === 0) push(out, 'L', root, b0, 4);
    else if (level === 1) { const f = chordFingers(block, c.rootPc, 'L'); block.forEach((p, j) => push(out, 'L', p, b0, 4, f[j])); }
    else if (level === 2) { push(out, 'L', root, b0, 2); block.forEach((p) => push(out, 'L', p, b0 + 2, 2)); }
    else {
      const third = block.find((p) => p % 12 === c.pcs[1]) ?? block[1];
      const fifth = block.find((p) => p % 12 === c.pcs[2]) ?? block[2];
      [root, fifth, third, fifth, root, fifth, third, fifth].forEach((p, k) => push(out, 'L', p, b0 + k * 0.5, 0.5));
    }
  });
  return out;
}

const BUILDERS = {
  progression: progressionExercise,
  accompanied: accompaniedExercise,
  sight: (s) => (s.engine === 2 ? sightExerciseV2(s) : sightExercise(s)),
  intervals: intervalsExercise,
  contrary: contraryExercise,
  scale: scaleExercise,
  arpeggio: arpeggioExercise,
  fiveFinger: fiveFingerExercise,
  chords: cadenceExercise,
  inversions: inversionsExercise,
  diatonic: diatonicExercise,
  reading: readingExercise,
  rhythm: (s) => (s.engine === 2 ? rhythmExerciseV2(s) : rhythmExercise(s)),
  hanon: hanonExercise,
};

export function normalizeSpec(spec) {
  const s = { type: 'scale', key: 0, minor: false, scale: 'major', hands: 'R', octaves: 1, bpm: 72, level: 1, seed: 1, ...spec };
  if (s.type === 'scale' && !SCALES[s.scale]) s.scale = 'major';
  if (s.type === 'scale') s.minor = ['minor', 'harmonic', 'melodic', 'pentaMinor', 'blues', 'dorian'].includes(s.scale);
  if (s.type === 'progression' || s.type === 'accompanied') {
    if (!PROGRESSIONS[s.prog]) s.prog = s.type === 'accompanied' ? 'cadence' : 'pop';
    s.minor = s.prog === 'minor';
  }
  if (s.type === 'accompanied') s.hands = 'both';
  return s;
}

export function exerciseTitle(spec) {
  const s = normalizeSpec(spec);
  if (s.title) return s.title;
  const type = EXERCISE_TYPES.find((t) => t.id === s.type)?.label || tx('Exercice');
  const hands = { R: tx('main droite'), L: tx('main gauche'), both: tx('deux mains') }[s.hands];
  const key = s.type === 'scale' ? `${pitchClassName(s.key)} ${SCALES[s.scale].label.toLowerCase()}` : keyName(s.key, s.minor);
  const prog = ['progression', 'accompanied'].includes(s.type) ? ` ${PROGRESSIONS[s.prog].label}` : '';
  return `${type}${prog} — ${key}${s.octaves > 1 && ['scale', 'arpeggio'].includes(s.type) ? ` ${tx`(${s.octaves} octaves)`}` : ''}, ${hands}`;
}

/** Génère les notes (en temps) d'un exercice. */
export function generateExercise(spec) {
  const s = normalizeSpec(spec);
  const notes = (BUILDERS[s.type] || scaleExercise)(s);
  return {
    spec: s,
    title: exerciseTitle(s),
    bpm: s.bpm,
    timeSignature: [4, 4],
    keySignature: keySignatureFor(s.key, s.minor),
    notes,
    mode: EXERCISE_TYPES.find((t) => t.id === s.type)?.mode || 'wait',
  };
}
