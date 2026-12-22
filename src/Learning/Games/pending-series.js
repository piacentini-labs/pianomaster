// PianoMaster — Parties de jeu interrompues (2.1, fonctions pures, testées)
//
// Avant la 2.1, les manches d'une partie n'étaient enregistrées qu'à la fin : fermer la fenêtre ou changer de page
// en cours de partie perdait toutes les réponses. Désormais chaque manche est enregistrée dès sa réponse (preuve de
// compétence) et l'état de la série est gardé (table `meta`, clé `serie-en-cours:<profil>:<jeu>`, aucune migration) :
// la partie peut être REPRISE à la manche suivante, avec exactement les mêmes questions (même graine, même nombre de
// manches). Ne se reprennent pas : une série « questions à revoir » (manches imposées), Simon (séquence qui s'allonge) et
// une partie de DÉFI (son résultat porte sur toute la partie : une reprise le fausserait) — leurs manches restent
// néanmoins enregistrées une à une.

import { gameById, gameRounds } from './games.js';

export const PENDING_PREFIX = 'serie-en-cours';
export const pendingKey = (profileId, gameId) => `${PENDING_PREFIX}:${profileId}:${gameId}`;

const int = (v, d = 0) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : d);
// classes de hauteur : une valeur invalide est écartée (jamais transformée en Do)
const pcs = (list) => (Array.isArray(list) ? list.filter((x) => Number.isInteger(Number(x)) && x !== '' && x !== null).map(Number).filter((x) => x >= 0 && x < 12) : null);

/** État de série enregistrable (valeurs bornées : rien d'autre n'est conservé). Null si la série ne se reprend pas. */
export function pendingFromProgress(p = {}, at = new Date().toISOString()) {
  const game = gameById(String(p.game || ''));
  if (!game || game.mode === 'simon' || p.replay || p.challengeTag) return null;
  const n = Math.max(1, Math.min(200, int(p.n, 1)));
  return {
    game: game.id, level: Math.max(1, Math.min(5, int(p.level, 1))), seed: int(p.seed, 1), n, k: Math.max(0, Math.min(n, int(p.k))),
    correct: Math.max(0, int(p.correct)), corrected: Math.max(0, int(p.corrected)), failed: Math.max(0, int(p.failed)), points: Math.max(0, int(p.points)), maze: Math.max(0, int(p.maze)),
    training: typeof p.training === 'string' ? p.training.slice(0, 20) : null, focus: pcs(p.focus), clef: ['treble', 'bass'].includes(p.clef) ? p.clef : null,
    challengeTag: typeof p.challengeTag === 'string' ? p.challengeTag.slice(0, 80) : null, timed: Boolean(p.timed), at,
  };
}

/** Une série enregistrée peut-elle être reprise ? (jeu connu, au moins une manche jouée, au moins une restante) */
export function isResumable(pending) {
  const game = pending && gameById(pending.game);
  return Boolean(game && game.mode !== 'simon' && pending.k > 0 && pending.k < pending.n);
}

/** Manches de la série reprise : exactement celles de la série d'origine (même graine, même longueur). */
export function resumedRounds(pending) {
  const game = gameById(pending.game);
  return gameRounds(game, pending.level, pending.seed, { count: pending.n, focus: pending.focus, clef: pending.clef });
}
