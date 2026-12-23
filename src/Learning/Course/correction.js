// PianoMaster — Moteur pédagogique › Correction intelligente (fonctions pures, testées)
// Après une réponse fausse à une question de connaissance (choix, « trouvez la note ») :
//   1. on montre la réponse donnée ET la réponse attendue, avec l'explication de la différence (et la touche correcte
//      sur le clavier) ;
//   2. la question est close : on ne la repose JAMAIS telle quelle avec la réponse déjà révélée ;
//   3. une NOUVELLE question sur la même notion est proposée : même modèle avec d'autres notes (variante), ou, si la
//      leçon n'en génère pas d'autre, une identification guidée (choix parmi quelques touches marquées, réponses
//      mélangées) ; au second échec, la variante est guidée.
// Un indice peut être demandé avant de répondre. Chaque étape reçoit un résultat distinct :
//   réussite immédiate · avec indice · après correction · après rattrapage · non réussie · passée.

import { tx } from '../../Core/I18n/i18n.js';
import { lessonSteps, LANDMARKS, rng } from './course.js';
import { isBlack } from '../../Piano/Notes/notes.js';
import { RESERVES } from './reserves.js';

const pcOf = (p) => ((p % 12) + 12) % 12;

export const OUTCOMES = {
  immediate: { label: tx('Réussi du premier coup'), short: tx('du premier coup') },
  hint: { label: tx('Réussi avec un indice'), short: tx('avec indice') },
  corrected: { label: tx('Réussi après correction'), short: tx('après correction') },
  remediated: { label: tx('Réussi après rattrapage'), short: tx('après rattrapage') },
  failed: { label: tx('Non réussi'), short: tx('non réussi') },
  skipped: { label: tx('Passé'), short: tx('passé') },
};

/** Étapes de connaissance : une fois la correction montrée, la question est close et remplacée par une variante. */
export const isKnowledgeStep = (st) => st && (st.type === 'choice' || st.type === 'note');

/** Deux étapes posent-elles exactement la même question ? */
export function sameQuestion(a, b) {
  if (!a || !b || a.type !== b.type) return false;
  return a.prompt === b.prompt && a.answer === b.answer && a.pitch === b.pitch && a.pc === b.pc
    && JSON.stringify(a.staff || null) === JSON.stringify(b.staff || null) && JSON.stringify(a.listen || null) === JSON.stringify(b.listen || null)
    && JSON.stringify(a.accept || null) === JSON.stringify(b.accept || null);
}

/**
 * Indice adapté (avant de répondre). Choix : deux réponses fausses retirées (si possible). Note : repère sur le
 * clavier (groupes de touches noires) et, pour une hauteur exacte, l'octave à viser autour du Do central.
 */
export function hintFor(step) {
  if (!step) return null;
  if (step.type === 'choice') {
    const wrong = step.choices.filter((c) => c !== step.answer);
    if (wrong.length < 2) return step.explainHint ? { text: step.explainHint } : null;
    return { text: tx('Deux réponses fausses ont été retirées.'), remove: wrong.slice(-2) };
  }
  if (step.type === 'note') {
    if (step.accept) return step.accept.hint ? { text: step.accept.hint } : null;
    const pc = step.pitch != null ? pcOf(step.pitch) : step.pc;
    let text = LANDMARKS[pc];
    if (step.pitch != null) {
      const d = Math.floor(step.pitch / 12) - 5; // octave du Do central = 0
      text += d === 0 ? tx(' Cherchez-la dans l\'octave du Do central (au milieu du clavier).') : ` ${tx`Cherchez-la ${Math.abs(d)} octave${Math.abs(d) > 1 ? 's' : ''} ${d > 0 ? tx('au-dessus') : tx('au-dessous')} du Do central.`}`;
    }
    return { text };
  }
  if (step.type === 'seq') return { text: tx`Première note : ${LANDMARKS[pcOf(step.notes[0])]}`, show: [step.notes[0]] };
  if (step.type === 'chord') return { text: tx`Commencez par la note la plus grave : ${LANDMARKS[pcOf(Math.min(...step.notes))]}`, show: [Math.min(...step.notes)] };
  return null;
}

/** Variante guidée d'une étape (même notion, autre présentation). */
export function guidedVariant(step, r = rng(7)) {
  if (step.type === 'choice') {
    const choices = [...step.choices];
    for (let i = choices.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [choices[i], choices[j]] = [choices[j], choices[i]]; }
    return { ...step, choices, guided: true, prompt: step.prompt };
  }
  if (step.type === 'note' && !step.accept) {
    // identification guidée : la bonne touche est l'une de trois touches marquées (voisines de même couleur)
    const target = step.pitch != null ? step.pitch : 60 + step.pc;
    const same = (p) => isBlack(p) === isBlack(target);
    const around = [];
    for (let d = 1; around.length < 2 && d < 8; d++) {
      if (same(target - d) && around.length < 2) around.push(target - d);
      if (same(target + d) && around.length < 2) around.push(target + d);
    }
    const show = [target, ...around].sort((a, b) => a - b);
    return { ...step, show, guided: true, prompt: tx`${step.prompt} Indice : c'est l'une des trois touches marquées.` };
  }
  return { ...step, guided: true };
}

/**
 * Nouvelle question sur la même notion après une erreur à l'étape `index` (tentative `attempt` = 1, 2…).
 * D'abord une variante générée par la leçon (autre graine, même rang) si elle pose une question différente du même
 * type ; sinon, ou au second échec, une variante guidée. Ne renvoie jamais la même question à l'identique.
 */
export function variantStep(lesson, seed, index, attempt = 1, original = null, asked = []) {
  const base = original || lessonSteps(lesson, seed)[index];
  if (!base) return null;
  const fresh = (st) => st && st.type === base.type && !sameQuestion(st, base) && !asked.some((a) => sameQuestion(a, st));
  // 1. même modèle, autres notes (la leçon génère ses questions à partir d'une graine)
  if (attempt < 2) {
    for (let k = 1; k <= 6; k++) {
      const alt = lessonSteps(lesson, seed + 7919 * k + 104729 * attempt)[index];
      if (fresh(alt)) return { ...alt, variant: true, attempt };
    }
  }
  // 2. note : identification guidée (choisir parmi trois touches marquées) — autre présentation de la même notion
  if (base.type === 'note' && !base.accept) return { ...guidedVariant(base, rng(seed + attempt)), variant: true, attempt };
  // 3. question fixe dont la réponse vient d'être montrée : question de réserve de la leçon (vérification), puis autre
  //    question de la même leçon jamais posée (transfert)
  if (base.type === 'choice' && RESERVES[lesson.id]) {
    const reserve = RESERVES[lesson.id].filter(fresh);
    if (reserve.length) return { ...reserve[(seed + attempt) % reserve.length], variant: true, transfer: true, attempt };
  }
  for (let k = 0; k <= 6; k++) {
    const pool = lessonSteps(lesson, seed + 31337 * k + attempt);
    const other = pool.find((st, i) => i !== index && fresh(st));
    if (other) return { ...other, variant: true, transfer: true, attempt };
  }
  // 4. aucune question nouvelle disponible : on ne repose pas la même (la question reste « à revoir » et reviendra
  //    à la prochaine séance, après un intervalle) — le contenu de la leçon est à enrichir (questions de réserve)
  return null;
}

/** Questions de réserve d'une leçon : étapes de connaissance distinctes produites par plusieurs graines. */
export function knowledgeBank(lesson, seeds = [1, 2, 3, 4, 5, 6, 7, 8]) {
  const bank = [];
  for (const seed of seeds) for (const st of lessonSteps(lesson, seed)) if (isKnowledgeStep(st) && !bank.some((b) => sameQuestion(b, st))) bank.push(st);
  return bank;
}

/** Résultat d'une étape à partir de son suivi. */
export function outcomeOf(r) {
  if (!r) return null;
  if (r.skipped) return 'skipped';
  if (r.failed) return 'failed';
  if (r.corrected) return 'corrected';
  if (r.hinted) return 'hint';
  return r.firstTry ? 'immediate' : 'corrected';
}

/** Bilan d'une série d'étapes (variantes exclues : elles servent à corriger, pas à gonfler le score). */
export function summarizeOutcomes(results) {
  const out = { immediate: 0, hint: 0, corrected: 0, remediated: 0, failed: 0, skipped: 0 };
  for (const r of results) {
    if (!r || r.variant) continue;
    const o = outcomeOf(r);
    if (o) out[o]++;
  }
  return out;
}
