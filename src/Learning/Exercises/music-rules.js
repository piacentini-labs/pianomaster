// PianoMaster — Règles musicales des exercices générés (2.1, fonctions pures, testées)
//
// Validateurs INDÉPENDANTS des générateurs : un contenu généré n'est proposé que s'il respecte ces règles (mesures
// complètes, tessiture, notes de la tonalité, sauts maximaux, intervalles interdits selon le niveau, notes répétées,
// fin sur la tonique approchée par degré conjoint). Chaque violation est décrite en clair : un test, un audit ou le
// générateur lui-même peut dire POURQUOI un contenu est refusé. Le moteur 1 (2.0.1) n'est jamais modifié : ces règles
// servent au moteur 2 (spécification `engine: 2`) et à l'audit des contenus existants.

import { tx } from '../../Core/I18n/i18n.js';
import { scalePitches } from '../../Piano/Scales/scales.js';

/** Paramètres de la lecture à vue du moteur 2, par niveau (0 à 3). Sauts en degrés de la gamme. */
export const SIGHT_RULES = Object.freeze([
  Object.freeze({ span: 5, maxStep: 1, leapChance: 0, maxLeapSemis: 2, forbidden: [6, 10, 11], label: tx('mouvements conjoints, cinq notes') }),
  Object.freeze({ span: 8, maxStep: 2, leapChance: 0.2, maxLeapSemis: 4, forbidden: [6, 10, 11], label: tx('mouvements conjoints et tierces, une octave') }),
  Object.freeze({ span: 10, maxStep: 3, leapChance: 0.3, maxLeapSemis: 5, forbidden: [6, 10, 11], label: tx('jusqu\'à la quarte') }),
  Object.freeze({ span: 13, maxStep: 4, leapChance: 0.35, maxLeapSemis: 7, forbidden: [10, 11], label: tx('jusqu\'à la quinte') }),
]);
export const MAX_REPEATS = 2; // au plus deux fois la même note de suite

const pcOf = (p) => ((p % 12) + 12) % 12;

/** Mesures complètes : chaque main se termine sur une barre de mesure (`barBeats` temps par mesure). */
export function barViolations(notes, { barBeats = 4, articulation = 0.92 } = {}) {
  const out = [];
  for (const hand of ['R', 'L']) {
    const list = notes.filter((n) => (n.hand || 'R') === hand);
    if (!list.length) continue;
    const end = Math.max(...list.map((n) => n.beat + n.beats / articulation));
    const rem = Math.abs(end / barBeats - Math.round(end / barBeats));
    if (rem > 1e-6) out.push(tx`main ${hand === 'R' ? tx('droite') : tx('gauche')} : dernière mesure incomplète (fin au temps ${Math.round(end * 100) / 100})`);
  }
  return out;
}

/**
 * Règles mélodiques d'une ligne (une main) : `key` (classe de hauteur de la tonique), `scale` (type de gamme),
 * `maxLeapSemis`, `forbidden` (intervalles en demi-tons interdits), `range` [bas, haut], `endOnTonic`, `endByStep`.
 * Retourne la liste des violations (vide = valide).
 */
export function melodyViolations(notes, { key = 0, scale = 'major', maxLeapSemis = 12, forbidden = [], range = [21, 108], endOnTonic = true, endByStep = true } = {}) {
  const out = [];
  const line = [...notes].sort((a, b) => a.beat - b.beat);
  if (!line.length) return [tx('aucune note')];
  const inScale = new Set(scalePitches(60 + key, scale, 1).map(pcOf));
  let repeats = 1;
  line.forEach((n, i) => {
    if (n.pitch < range[0] || n.pitch > range[1]) out.push(tx`note ${i + 1} hors tessiture (${n.pitch})`);
    if (!inScale.has(pcOf(n.pitch))) out.push(tx`note ${i + 1} hors de la tonalité (${n.pitch})`);
    if (!i) return;
    const iv = Math.abs(n.pitch - line[i - 1].pitch);
    if (iv > maxLeapSemis) out.push(tx`saut de ${iv} demi-tons entre les notes ${i} et ${i + 1} (maximum ${maxLeapSemis})`);
    if (forbidden.includes(iv)) out.push(tx`intervalle interdit à ce niveau (${iv} demi-tons) entre les notes ${i} et ${i + 1}`);
    repeats = iv === 0 ? repeats + 1 : 1;
    if (repeats > MAX_REPEATS) out.push(tx`plus de ${MAX_REPEATS} notes identiques de suite (note ${i + 1})`);
  });
  const last = line[line.length - 1];
  if (endOnTonic && pcOf(last.pitch) !== pcOf(key)) out.push(tx('ne se termine pas sur la tonique'));
  if (endByStep && line.length > 1 && Math.abs(last.pitch - line[line.length - 2].pitch) > 2) out.push(tx`fin par un saut de ${Math.abs(last.pitch - line[line.length - 2].pitch)} demi-tons (attendu : degré conjoint)`);
  return out;
}

// ——— Rythme par règles (moteur 2) ———
// Une mesure à 4 temps se construit temps par temps à partir de CELLULES (durées en temps ; négatif = silence). Les
// cellules d'un temps tiennent dans le temps ; les cellules de deux temps ne commencent que sur le 1er ou le 3e temps ;
// la ronde seulement en début de mesure. Chaque niveau AJOUTE des cellules à celles des niveaux précédents.
const T3 = 1 / 3;
export const RHYTHM_CELLS = Object.freeze([
  { level: 0, beats: 1, cells: [[1]] },
  { level: 0, beats: 2, cells: [[2]] },
  { level: 0, beats: 4, cells: [[4]] },
  { level: 1, beats: 1, cells: [[0.5, 0.5], [-1]] },
  { level: 1, beats: 2, cells: [[-2]] },
  { level: 2, beats: 2, cells: [[1.5, 0.5]] },
  { level: 2, beats: 4, cells: [[3, 1]] },
  { level: 3, beats: 1, cells: [[0.25, 0.25, 0.25, 0.25], [0.5, 0.25, 0.25], [0.25, 0.25, 0.5], [-0.5, 0.5]] },
  { level: 4, beats: 1, cells: [[0.75, 0.25], [T3, T3, T3]] },
  { level: 4, beats: 2, cells: [[0.5, 1, 0.5]] }, // syncope
  { level: 5, beats: 1, cells: [[-0.25, 0.25, 0.25, 0.25], [0.25, 0.5, 0.25]] },
]);
export const RHYTHM_LABELS = [tx('noires, blanches, rondes'), tx('+ croches et soupirs'), tx('+ noire pointée'), tx('+ doubles croches, contretemps'), tx('+ croche pointée, triolets, syncope'), tx('+ doubles croches décalées')];

/** Cellules autorisées à un niveau, par longueur (temps). */
export function rhythmCells(level) {
  const lv = Math.max(0, Math.min(5, level));
  const out = { 1: [], 2: [], 4: [] };
  for (const g of RHYTHM_CELLS) if (g.level <= lv) out[g.beats].push(...g.cells);
  return out;
}

const near = (a, b) => Math.abs(a - b) < 1e-6;
/**
 * Violations des règles rythmiques d'un motif (suite de durées, une ou plusieurs mesures de 4 temps) au niveau donné :
 * mesures complètes, durées du vocabulaire du niveau, aucune valeur courte franchissant un temps (sauf syncope permise),
 * premier son sur le premier temps, fin sur une valeur d'au moins un temps.
 */
export function rhythmViolations(pattern, level) {
  const out = [];
  const lv = Math.max(0, Math.min(5, level));
  const allowed = new Set(RHYTHM_CELLS.filter((g) => g.level <= lv).flatMap((g) => g.cells.flat()).map((d) => Math.round(Math.abs(d) * 1000)));
  let pos = 0;
  pattern.forEach((d, i) => {
    const len = Math.abs(d);
    if (!allowed.has(Math.round(len * 1000))) out.push(tx`valeur ${len} non enseignée au niveau ${lv}`);
    const beatStart = Math.floor(pos + 1e-6);
    const end = pos + len;
    // une valeur plus courte qu'un temps reste dans son temps (la syncope « croche-noire-croche » est la seule exception)
    if (len < 1 - 1e-6 && end > beatStart + 1 + 1e-6) out.push(tx`note ${i + 1} à cheval sur un temps`);
    if (len >= 1 - 1e-6 && !near(pos, Math.round(pos)) && !(lv >= 4 && near(len, 1))) out.push(tx`valeur longue décalée (note ${i + 1})`);
    if (Math.floor(pos / 4 + 1e-9) !== Math.floor((end - 1e-9) / 4)) out.push(tx`note ${i + 1} à cheval sur la barre de mesure`);
    pos = end;
  });
  if (!near(pos / 4, Math.round(pos / 4)) || pos < 4 - 1e-6) out.push(tx`mesures incomplètes (${Math.round(pos * 1000) / 1000} temps)`);
  if (pattern.length && pattern[0] < 0) out.push(tx('commence par un silence'));
  const last = pattern[pattern.length - 1];
  if (last != null && (last < 0 || last < 1 - 1e-6)) out.push(tx('ne se termine pas sur une valeur d\'au moins un temps'));
  return out;
}

/** Plus grand saut d'une ligne mélodique (demi-tons) : sert aux audits et aux tests. */
export function largestLeap(notes) {
  const line = [...notes].sort((a, b) => a.beat - b.beat);
  let max = 0;
  for (let i = 1; i < line.length; i++) max = Math.max(max, Math.abs(line[i].pitch - line[i - 1].pitch));
  return max;
}
