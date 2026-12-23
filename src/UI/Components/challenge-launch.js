// PianoMaster — Lancement d'un défi (du jour ou étape de la semaine) : exercice du lecteur, morceau (main imposée
// éventuelle), partie de jeu reconnue comme partie de défi (étiquette), ou leçon de découverte. Partagé par l'accueil et
// la page Défis.
// 2.0 : une nouvelle tentative après un échec ne répète pas exactement les mêmes questions : nouvelle variante de la
// même notion (autre série, autre ordre ou autre motif ; mêmes notes possibles, même main, même tonalité), qui compte
// pour le défi. Une étape de la semaine choisit sa variante d'après l'historique réel (variantes récentes évitées).

import { tx } from '../../Core/I18n/i18n.js';
import { challengeVariant, seedOf } from '../../Learning/Progression/challenges.js';
import { findLesson, pageOf } from '../../Learning/Course/registry.js';
import { toast } from './ui.js';

export async function launchChallenge(ctx, ch, { weekly = false } = {}) {
  if (!ch) return null;
  if ((ch.kind === 'lesson' || ch.mode === 'lesson') && ch.lesson) {
    const f = findLesson(ch.lesson.id);
    const course = f?.course || ch.lesson.course;
    return ctx.navigate(pageOf(course), { course, lesson: ch.lesson.id });
  }
  const attempts = ch.completed ? 0 : (ch.attempts || 0);
  if (ch.game) {
    // nouvelles questions à chaque tentative (graine reproductible : étiquette du défi + numéro de l'essai)
    return ctx.navigate('games', { game: ch.game.id, level: ch.game.level, rounds: ch.game.rounds, challengeTag: ch.game.challengeTag, returnTo: 'challenges', seed: seedOf(`${ch.game.challengeTag}#${attempts}`) });
  }
  if (ch.kind === 'improve' || ch.kind === 'piece') return ctx.navigate('player', { pieceId: ch.pieceId, mode: ch.mode, ...(ch.hands && ch.hands !== 'both' ? { hands: ch.hands } : {}) });
  let spec = ch.spec;
  if (weekly) {
    // étape de la semaine : variante choisie d'après les séances réelles (jamais la variante qui vient d'être jouée)
    const v = await ctx.api('exercises:variant', ch.spec, {}).catch(() => null);
    if (v?.spec) { spec = { ...v.spec, title: ch.spec.title, challengeTag: ch.spec.challengeTag }; if (v.notice) toast(v.notice, { timeout: 5000 }); }
  } else if (attempts > 0) {
    const v = challengeVariant(ch, attempts);
    spec = v.spec;
    toast(tx`Nouvelle tentative : ${v.variantLabel ? tx`variante « ${v.variantLabel} »` : tx('nouvelle série')} — même notion, autres notes.${v.variantNotice ? ` ${v.variantNotice}` : ''}`, { timeout: 4500 });
  }
  return ctx.navigate('player', { exercise: spec, mode: ch.mode, returnTo: 'challenges' });
}
