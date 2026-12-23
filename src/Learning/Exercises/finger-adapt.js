// PianoMaster — Doigtés adaptés aux doigts utilisables (fonctions pures, testées)
// Réglage facultatif (Paramètres › Apprentissage) : les doigts que la personne peut utiliser, pour chaque main. Aucune
// justification n'est demandée. Le logiciel :
//   - remplace chaque doigt indisponible par le doigt disponible le plus proche (correspondance qui conserve l'ordre
//     des doigts : un passage montant reste joué avec des doigts « montants ») ;
//   - signale les endroits où deux notes différentes consécutives tombent sur le même doigt : la main doit alors se
//     déplacer (jeu détaché, plus lent) — l'adaptation change la difficulté, et cela est dit ;
//   - propose des versions simplifiées (position réduite au nombre de doigts disponibles) ;
//   - présente toujours le résultat comme une ADAPTATION pédagogique, jamais comme le doigté original ;
//   - ne pénalise jamais : l'évaluation porte sur les notes et le rythme, pas sur le doigt utilisé.
// Limites : l'adaptation est calculée note à note ; elle ne réécrit pas la musique (accords de plus de notes que de
// doigts disponibles : signalés, à jouer arpégés ou simplifiés).

import { tx, txc, COLON, SEMICOLON } from '../../Core/I18n/i18n.js';

export const ALL_FINGERS = [1, 2, 3, 4, 5];
const FINGER_NAMES = { 1: txc('doigt', 'pouce'), 2: txc('doigt', 'index'), 3: txc('doigt', 'majeur'), 4: txc('doigt', 'annulaire'), 5: txc('doigt', 'auriculaire') };
export const fingerName = (f) => FINGER_NAMES[f] || String(f);

/** « 1245 » → [1, 2, 4, 5] (valeur invalide ou vide → les cinq doigts). */
export function parseFingers(text) {
  const list = [...new Set(String(text ?? '').split('').map(Number).filter((f) => f >= 1 && f <= 5))].sort((a, b) => a - b);
  return list.length ? list : [...ALL_FINGERS];
}

/** Correspondance doigt d'origine → doigt disponible le plus proche (à égalité : vers le centre de la main). */
export function fingerMap(available) {
  const a = parseFingers(available.join ? available.join('') : available);
  const map = {};
  for (const f of ALL_FINGERS) {
    let best = a[0];
    for (const x of a) {
      const d = Math.abs(x - f) - Math.abs(best - f);
      if (d < 0 || (d === 0 && Math.abs(x - 3) < Math.abs(best - 3))) best = x;
    }
    map[f] = best;
  }
  return map;
}

/**
 * Adapte les doigtés d'une liste de notes ({ pitch, beat|time, hand, finger }) aux doigts disponibles
 * { R: '12345', L: '123' }. Retourne une copie des notes et un rapport.
 */
export function adaptFingering(notes, available = {}) {
  const avail = { R: parseFingers(available.R), L: parseFingers(available.L) };
  const full = { R: avail.R.length === 5, L: avail.L.length === 5 };
  if (full.R && full.L) return { notes, adapted: false, changed: 0, shifts: 0, chordsTooBig: 0, hands: [] };
  const maps = { R: fingerMap(avail.R), L: fingerMap(avail.L) };
  const at = (n) => n.beat ?? n.time ?? 0;
  const out = notes.map((n) => {
    if (!n.finger || !maps[n.hand] || full[n.hand]) return n;
    const f = maps[n.hand][n.finger];
    return f === n.finger ? n : { ...n, finger: f, originalFinger: n.finger, adapted: true };
  });
  const changed = out.filter((n) => n.adapted).length;
  // déplacements de main : deux attaques successives (même main) de hauteurs différentes sur le même doigt, alors que
  // le doigté d'origine utilisait deux doigts différents
  let shifts = 0;
  let chordsTooBig = 0;
  for (const hand of ['R', 'L']) {
    if (full[hand]) continue;
    const seq = out.filter((n) => n.hand === hand && n.finger).sort((x, y) => at(x) - at(y));
    const groups = [];
    for (const n of seq) {
      const g = groups[groups.length - 1];
      if (g && Math.abs(at(g[0]) - at(n)) < 1e-6) g.push(n); else groups.push([n]);
    }
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      if (g.length > avail[hand].length) chordsTooBig++;
      if (i === 0 || g.length > 1 || groups[i - 1].length > 1) continue;
      const a = groups[i - 1][0];
      const b = g[0];
      if (a.pitch !== b.pitch && a.finger === b.finger && (a.originalFinger ?? a.finger) !== (b.originalFinger ?? b.finger)) shifts++;
    }
  }
  return { notes: out, adapted: changed > 0, changed, shifts, chordsTooBig, hands: ['R', 'L'].filter((h) => !full[h]) };
}

/** Message affiché avec un exercice adapté (null si rien n'a changé). */
export function adaptationMessage(report, available = {}) {
  if (!report?.adapted && !report?.chordsTooBig) return null;
  const parts = [];
  for (const h of report.hands) {
    const list = parseFingers(available[h]);
    parts.push(`${h === 'R' ? tx('main droite') : tx('main gauche')}${COLON}${list.join(', ')}`);
  }
  let text = tx`Doigté adapté à vos doigts disponibles (${parts.join(SEMICOLON)}) : ${report.changed} note${report.changed > 1 ? 's' : ''} avec un autre doigt que le doigté habituel. C'est une adaptation pédagogique, pas le doigté original.`;
  if (report.shifts) text += ` ${tx`${report.shifts} passage${report.shifts > 1 ? 's' : ''} demande${report.shifts > 1 ? 'nt' : ''} de déplacer la main : jouez plus lentement, détaché si nécessaire.`}`;
  if (report.chordsTooBig) text += ` ${tx`${report.chordsTooBig} accord${report.chordsTooBig > 1 ? tx('s comptent') : tx(' compte')} plus de notes que de doigts disponibles : jouez-les arpégés, ou utilisez la version simplifiée.`}`;
  return text;
}

/**
 * Version simplifiée d'un exercice de position de cinq doigts : la position est réduite au nombre de doigts
 * disponibles (3 doigts → 3 notes voisines), chaque note gardant un doigt disponible. Les autres types d'exercices
 * ne sont pas réécrits (signalé par null).
 */
export function simplifiedSpec(spec, available = {}) {
  const hand = spec.hands === 'L' ? 'L' : 'R';
  const n = parseFingers(available[hand]).length;
  if (spec.type !== 'fiveFinger' || n >= 5 || spec.hands === 'both') return null;
  return { ...spec, span: Math.max(2, n), fingerSet: parseFingers(available[hand]).join(''), title: tx`${spec.title || tx('Position de cinq doigts')} — version simplifiée (${Math.max(2, n)} notes)`, simplified: true };
}
