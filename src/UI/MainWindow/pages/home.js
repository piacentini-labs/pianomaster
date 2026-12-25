// PianoMaster — Accueil : reprise, objectifs du jour, coach, récents et favoris

import { i18n, tx, txc, PERCENT, lower } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc, ring, levelBadge, coverStyle, initials, barChart } from '../../Components/ui.js';
import { recommendations } from '../../../AI/coach.js';
import { lastDays } from '../../../Learning/Statistics/stats.js';
import { formatDuration } from '../../../Piano/Notes/notes.js';
import { allLessons } from '../../../Learning/Progression/path.js';
import { pageOf, courseOf, findLesson, MODULES } from '../../../Learning/Course/registry.js';
import { readLessonPositions } from '../../Components/lesson-stage.js';
import { MASCOT } from './missions.js';
import { missionStars, nextMission, totalStars, MISSIONS } from '../../../Learning/Child/missions.js';
import { launchChallenge } from '../../Components/challenge-launch.js';
import { diagnosticDialog } from '../../Components/progress-diagnostic.js';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? tx('Bonne nuit') : h < 12 ? tx('Bonjour') : h < 18 ? tx('Bon après-midi') : tx('Bonsoir');
}

export function pieceRow(p, extra = '') {
  return `<div class="piece-mini" data-piece="${p.id}"><div class="cover" style="${coverStyle(p.title)}">${esc(initials(p.title))}</div>
    <div class="grow"><div class="t">${esc(p.title)}</div><div class="s">${esc(p.composer || p.genre || '—')} · ${formatDuration(p.duration)}</div></div>${extra}${levelBadge(p.level)}</div>`;
}

const KIND_ICON = { resume: 'play', lesson: 'path', exercise: 'dumbbell', discover: 'sparkles', tip: 'info' };

export default {
  title: tx('Accueil'),
  async mount(view, ctx) {
    const [bundle, sessions, levelsData, challenge, week, program, notions] = await Promise.all([
      ctx.api('stats:bundle'), ctx.api('sessions:list', { limit: 60 }), ctx.api('levels:status').catch(() => null), ctx.challengeToday().catch(() => null), ctx.api('challenge:week').catch(() => null),
      ctx.api('competencies:map').catch(() => null), ctx.api('notions:summary').catch(() => null),
    ]);
    // propositions du programme fondées sur la carte des compétences (raison affichée pour chacune)
    const programItems = (program?.recommendations.items || []).slice(0, 3);
    const weekDone = week ? week.steps.filter((x) => week.done[x.id]).length : 0;
    // expérience = ENGAGEMENT (masquée si les éléments ludiques sont désactivés) ; jamais un niveau de jeu (2.0)
    const xp = ctx.settings.stats.gamification ? await ctx.api('progress:experience').catch(() => null) : null;
    const announced = levelsData?.announced || null;
    const currentLevel = announced?.current ? levelsData.levels.find((l) => l.id === announced.current.id) : null;
    const currentStatus = announced?.current ? levelsData.status.levels.find((l) => l.id === announced.current.id) : null;
    const { summary, progress, lessonProgress } = bundle;
    const s = ctx.settings;
    const pieces = ctx.pieces;
    const coach = recommendations({ pieces, progress, lessonProgress, sessions, summary, settings: { lang: s.general.noteNames, octaveStyle: s.general.octaveStyle }, hands: notions?.hands || null });
    const goal = s.stats.dailyGoalMinutes;
    const todayMin = summary.todaySeconds / 60;
    const recent = pieces.filter((p) => p.last_opened_at).sort((a, b) => b.last_opened_at.localeCompare(a.last_opened_at)).slice(0, 5);
    const favorites = pieces.filter((p) => p.favorite).slice(0, 5);
    const resume = recent[0];
    const days = lastDays(summary.days, 14);
    const dayLabel = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(i18n.locale, { weekday: 'narrow' });
    const name = ctx.profile?.name && ctx.profile.name !== tx('Moi') ? `, ${ctx.profile.name}` : '';
    const doneLessons = Object.values(lessonProgress).filter((l) => l.completed).length;
    // mode enfant : la prochaine mission en tête de l'accueil (consigne courte, mascotte, étoiles gagnées)
    const child = Boolean(s.interface.childMode);
    const mStars = child ? missionStars(await ctx.api('activity:list', { limit: 5000 }).catch(() => [])) : null;
    const mNext = child ? nextMission(mStars) : null;
    // « Par où commencer ? » : la leçon en cours (position mémorisée par le cours guidé), sinon la première non validée
    const last = readLessonPositions()[ctx.profile?.id ?? 0]?.last;
    const lastFound = last && findLesson(last.lesson) && !lessonProgress[last.lesson]?.completed ? last : null;
    // sans leçon en cours : la première leçon non validée dans l'ordre du programme (modules A à N) — un débutant suit
    // le fil du cours ; les propositions personnalisées restent dans la carte « Votre programme »
    const nextInProgram = MODULES.flatMap((m) => m.items).find(([, id]) => !lessonProgress[id]?.completed);
    const progLesson = nextInProgram ? { course: nextInProgram[0], lesson: nextInProgram[1] } : null;
    const progFound = progLesson ? findLesson(progLesson.lesson) : null;
    const firstOpen = courseOf('lessons').list.find((l) => !lessonProgress[l.id]?.completed);
    const nextLesson = lastFound
      ? { course: lastFound.course, id: lastFound.lesson, title: lastFound.title, sub: tx`Étape ${lastFound.slide + 1} sur ${lastFound.total} · reprenez où vous en étiez` }
      : progFound ? { course: progLesson.course, id: progLesson.lesson, title: progFound.lesson.title, sub: tx`${courseOf(progLesson.course).title} · ≈ ${progFound.lesson.minutes} min, en étapes guidées` }
      : firstOpen ? { course: 'lessons', id: firstOpen.id, title: firstOpen.title, sub: tx`Leçon ${courseOf('lessons').list.indexOf(firstOpen) + 1} du cours · ≈ ${firstOpen.minutes} min, en étapes guidées` } : null;
    const startTiles = [
      nextLesson ? ['book', lastFound ? tx('Reprendre ma leçon') : tx('Ma prochaine leçon'), nextLesson.title, nextLesson.sub, 'lesson'] : ['book', tx('Le programme'), tx('Toutes les leçons'), tx('Tout le cours est validé : révisez ou explorez les autres parcours.'), 'modules'],
      ['scale', tx('M\'entraîner'), tx('Gammes et accords pas à pas'), tx('La touche à jouer s\'allume ; chaque erreur est expliquée.'), 'scales'],
      ['library', tx('Jouer un morceau'), tx('La bibliothèque'), tx('Écouter, ralentir, jouer main par main, avec les notes qui tombent.'), 'library'],
      ['chart', tx('Ma progression'), tx`${doneLessons} leçon${doneLessons > 1 ? 's' : ''} validée${doneLessons > 1 ? 's' : ''}`, tx('Compétences acquises, notions à revoir, statistiques.'), 'competences'],
    ];

    view.innerHTML = `<div class="page">
      <section class="hero">
        <div style="flex:1;min-width:0;position:relative;z-index:1">
          <h2>${greeting()}${esc(name)} 👋</h2>
          <p>${child ? tx('Prêt à jouer ? Noti t\'a préparé une mission : quelques touches, des étoiles à gagner.') : summary.sessionCount ? tx`${announced?.current ? `${tx`Niveau :`} <strong data-level>${tx`${esc(announced.current.title)}</strong> — ${announced.current.partsPassed} épreuve${announced.current.partsPassed > 1 ? 's' : ''} réussie${announced.current.partsPassed > 1 ? 's' : ''} sur ${announced.current.partsTotal}${announced.current.placed ? tx(' (positionné par l\'évaluation de départ)') : ''}.`} ` : ''}${summary.streak >= 2 ? `${tx`Série en cours : <strong>${summary.streak} jours</strong> 🔥.`} ` : ''}Votre coach a préparé la séance du jour.` : tx('Bienvenue ! Commencez par la première leçon : elle vous fait découvrir le clavier pas à pas, avec des illustrations et, si vous le souhaitez, la voix du professeur.')}</p>
          <div class="row wrap adult-only">
            ${resume ? `<button class="btn primary lg" data-play="${resume.id}">${icon('play', 18)}${tx`Reprendre « ${esc(resume.title.length > 28 ? `${resume.title.slice(0, 27)}…` : resume.title)} »`}</button>` : (nextLesson ? `<button class="btn primary lg" data-start-go="lesson">${icon('book', 18)}${tx`Commencer la leçon`}</button>` : `<button class="btn primary lg" data-go="path">${icon('path', 18)}${tx`Commencer le parcours`}</button>`)}
            <button class="btn lg" data-go="library">${icon('library', 18)}${tx`Bibliothèque`}</button>
            <button class="btn lg ghost" data-go="exercises">${icon('dumbbell', 18)}${tx`Exercices`}</button>
          </div>
          ${xp ? `<div class="xp-bar" data-xp title="${esc(tx`Expérience : elle mesure votre ENGAGEMENT (temps, leçons, défis, régularité), pas votre niveau de jeu. ${xp.before ? `${tx`${xp.before} XP gagnés avant la version 2.0 sont conservés.`} ` : ''}Détail : ${Object.entries(xp.parts).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(' · ')}`)}"><span class="chip on">${icon('star', 13)}${tx`Engagement : ${esc(xp.rank.title)}`}</span><div class="progress-line" style="flex:1;margin:0"><div style="width:${xp.next ? Math.round(((xp.total - xp.rank.from) / (xp.next.at - xp.rank.from)) * 100) : 100}%"></div></div><span class="muted">${tx`${xp.total} XP${xp.next ? ` ${tx`· palier « ${esc(xp.next.title)} » dans ${xp.next.remaining} XP`}` : ''}`}</span><button class="btn sm ghost" data-diagnostic title="${tx`Pourquoi mes XP, mon niveau et mes compétences diffèrent`}">${icon('info', 13)}${tx`Comprendre`}</button></div>` : ''}
        </div>
        ${ring(goal ? todayMin / goal : 0, { label: `${Math.round(todayMin)} / ${goal}`, sub: tx('minutes aujourd\'hui') })}
        <svg class="keys-deco" width="420" height="160" viewBox="0 0 420 160">${Array.from({ length: 14 }, (_, i) => `<rect x="${i * 30}" y="0" width="28" height="160" rx="4" fill="currentColor"/>`).join('')}</svg>
      </section>

      ${child ? `<section class="m-hero home-mission">${MASCOT}<div class="m-bubble">${tx`<strong>${esc(mNext.emoji)} Ta prochaine mission : ${esc(mNext.title)}</strong>`}<span>${esc(mNext.say)}</span>
          <div class="row wrap" style="margin-top:10px"><button class="btn primary lg" data-mission-go="${esc(mNext.id)}">${icon('play', 18)}${tx`C'est parti !`}</button><button class="btn lg" data-go="missions">${icon('star', 18)}${tx`Toutes les missions`}</button></div></div>
        <div class="m-total">${icon('starFill', 22)}<b>${totalStars(mStars)}</b><span>/ ${MISSIONS.length * 3}</span></div></section>` : ''}
      <section class="start-grid adult-only" data-start aria-label="${tx`Par où commencer ?`}">
        ${startTiles.map(([ic, kicker, title, sub, go], i) => `<button class="start-tile ${i === 0 ? 'primary' : ''}" data-start-go="${go}"><span class="stat-ic">${icon(ic, 22)}</span><span class="st-text"><span class="st-kicker">${esc(kicker)}</span><strong>${esc(title)}</strong><span class="st-sub">${esc(sub)}</span></span></button>`).join('')}
      </section>

      ${challenge || week ? `<div class="grid g-2 challenge-strip" style="margin-bottom:20px">
        ${challenge ? `<div class="card challenge-card ${challenge.completed ? 'done' : ''}">
          <div class="card-head"><h2>${icon('target', 20)}${challenge.special ? tx('Défi spécial') : tx('Défi du jour')}</h2><span class="spacer"></span>${challenge.completed ? `<span class="chip on">${tx`✓ Réussi aujourd'hui`}</span>` : challenge.attempts ? `<span class="chip warn">${tx`${challenge.attempts} essai${challenge.attempts > 1 ? 's' : ''} · meilleur ${Math.round(challenge.best ?? 0)} %`}</span>` : `<span class="chip warn">${tx`À relever`}</span>`}</div>
          <p style="margin:0 0 4px"><strong>${esc(challenge.title)}</strong>${challenge.minutes ? ` <span class="faint">${tx`· ≈ ${challenge.minutes} min`}</span>` : ''}${challenge.categoryLabel ? ` <span class="chip" style="font-size:.78em">${esc(challenge.categoryLabel)}</span>` : ''}</p><p class="muted" style="margin:0 0 6px">${esc(challenge.description || '')}</p>
          ${challenge.why ? `<p class="faint" style="margin:0 0 10px;font-size:.9em" data-challenge-why>${icon('info', 13)} ${tx`Pourquoi ce défi : ${esc(challenge.why)}`}</p>` : ''}
          <div class="row wrap"><button class="btn ${challenge.completed ? '' : 'primary'}" data-challenge>${icon('play', 16)}${challenge.completed ? txc('défi', 'Rejouer') : challenge.attempts ? tx('Réessayer') : tx('Relever le défi')}</button><button class="btn ghost" data-go="challenges">${icon('target', 15)}${tx`Tous les défis${!challenge.completed && challenge.attempts ? tx(' et rattrapage') : ''}`}</button></div>
        </div>` : ''}
        ${week ? `<div class="card challenge-card ${week.completed ? 'done' : ''}">
          <div class="card-head"><h2>${icon('layers', 20)}${tx`Défi de la semaine`}</h2><span class="spacer"></span><span class="chip ${week.completed ? 'on' : ''}">${tx`${weekDone} / ${week.steps.length} étapes`}</span></div>
          <div class="progress-line" style="margin:2px 0 10px"><div style="width:${(weekDone / week.steps.length) * 100}%"></div></div>
          <p class="muted" style="margin:0 0 10px">${week.completed ? tx('Semaine accomplie : bravo ! Un nouveau parcours arrive lundi.') : esc(week.description)}</p>
          <button class="btn" data-go="challenges">${icon('play', 16)}${week.completed ? tx('Voir les défis') : tx('Continuer le défi de la semaine')}</button>
        </div>` : ''}
      </div>` : ''}

      ${announced ? `<div class="card" style="margin-bottom:20px" data-journey>
        <div class="card-head"><h2>${icon('path', 20)}${tx`Mon parcours`}</h2><span class="spacer"></span><button class="btn sm ghost" data-go="levels">${tx`Niveaux et examens`}</button></div>
        <div class="journey">
          <div class="j-cell"><h4>${tx`Étape actuelle`}</h4><p><strong>${esc(announced.current?.title || tx('Tous les niveaux validés'))}</strong>${currentLevel ? ` <span class="faint">— ${esc(currentLevel.goal)}</span>` : ''}</p>
            ${currentStatus ? `<div class="part-states">${currentStatus.parts.map((p) => `<span class="chip state-${p.state}" title="${esc(p.title)}">${esc(tx`Épreuve ${p.index + 1} : ${lower(p.label)}`)}</span>`).join('')}</div>` : ''}</div>
          <div class="j-cell"><h4>${tx`Déjà validé`}</h4><p>${tx`${doneLessons} leçon${doneLessons > 1 ? 's' : ''} · ${levelsData.status.validatedCount} niveau${levelsData.status.validatedCount > 1 ? 'x' : ''}${notions ? ` ${tx`· ${(notions.introduced || []).length} notion${(notions.introduced || []).length > 1 ? 's' : ''} apprise${(notions.introduced || []).length > 1 ? 's' : ''}`}` : ''}`}</p>
            ${notions ? `<p class="faint" style="font-size:.86em;margin-top:4px">${tx`Mains : droite ${notions.hands.R ? '✓' : '—'} · gauche ${notions.hands.L ? '✓' : '—'} · deux mains ${notions.hands.both ? '✓' : tx('pas encore apprises')}`}</p>` : ''}</div>
          <div class="j-cell"><h4>${tx`Prochaine étape`}</h4><p>${programItems[0] ? `<a href="#" data-journey-next>${esc(programItems[0].title)}</a>` : currentStatus && currentStatus.nextPart != null ? esc(tx`Épreuve ${currentStatus.nextPart + 1} : ${currentStatus.parts[currentStatus.nextPart].skill}`) : '—'}</p>
            ${programItems[0] ? `<p class="faint" style="font-size:.86em;margin-top:4px">${esc(programItems[0].reason)}</p>` : ''}</div>
          <div class="j-cell"><h4>${tx`Pour valider ${esc(announced.current?.title || '')}`}</h4><p>${currentStatus ? (currentStatus.parts.filter((p) => p.state !== 'passed').map((p) => esc(p.skill)).join(' · ') || tx('toutes les épreuves sont réussies')) : '—'}</p></div>
        </div></div>` : ''}

      <div class="grid g-4 adult-only" style="margin-bottom:20px">
        ${[
          ['clock', formatDuration(summary.todaySeconds), tx('Temps aujourd\'hui')],
          ['flame', tx`${summary.streak} j`, tx`Série (record ${summary.bestStreak} j)`],
          ['target', summary.performance?.recent != null ? `${Math.round(summary.performance.recent)}${PERCENT}` : '—', tx('Précision récente (10 dernières séances)')],
          ['trophy', `${summary.masteredPieces}`, tx`Morceaux maîtrisés · ${doneLessons} leçon${doneLessons > 1 ? 's' : ''}`],
        ].map(([ic, v, l]) => `<div class="card stat-card"><span class="stat-ic">${icon(ic, 22)}</span><div class="stat"><span class="v">${v}</span><span class="l">${l}</span></div></div>`).join('')}
      </div>

      <div class="grid g-2">
        <div class="col" style="gap:18px">
        ${programItems.length ? `<div class="card" data-program>
          <div class="card-head"><h2>${icon('target', 20)}${tx`Votre programme`}</h2><span class="spacer"></span><button class="btn sm ghost" data-go="competences">${tx`Compétences`}</button></div>
          <div class="col">${programItems.map((it, i) => `<div class="coach-card" data-prog="${i}"><span class="stat-ic">${icon(it.piece ? 'library' : it.kind === 'game' ? 'sparkles' : it.kind === 'review' ? 'refresh' : 'book', 19)}</span><div><h4>${esc(it.title)}</h4><p>${esc(it.reason)}</p></div></div>`).join('')}</div>
        </div>` : ''}
        <div class="card">
          <h2>${icon('sparkles', 20)}${tx`Le coach vous propose`}</h2>
          <div class="col" data-coach>${coach.cards.slice(0, 5).map((c, i) => `<div class="coach-card" data-card="${i}"><span class="stat-ic">${icon(KIND_ICON[c.kind] || 'info', 19)}</span><div><h4>${esc(c.title)}</h4><p>${esc(c.text)}</p></div></div>`).join('')}</div>
        </div>
        </div>
        <div class="col" style="gap:18px">
          <div class="card">
            <div class="card-head"><h2>${icon('clock', 20)}${tx`Récemment joués`}</h2><span class="spacer"></span><button class="btn sm ghost" data-go="library">${tx`Tout voir`}</button></div>
            ${recent.length ? recent.map((p) => pieceRow(p)).join('') : `<p class="muted">${tx`Aucun morceau ouvert pour l'instant.`}</p>`}
          </div>
          <div class="card">
            <div class="card-head"><h2>${icon('star', 20)}${tx`Favoris`}</h2></div>
            ${favorites.length ? favorites.map((p) => pieceRow(p)).join('') : `<p class="muted">${tx`Marquez vos morceaux préférés d'une étoile dans la bibliothèque.`}</p>`}
          </div>
        </div>
      </div>

      <div class="card adult-only" style="margin-top:18px">
        <div class="card-head"><h2>${icon('chart', 20)}${tx`Les 14 derniers jours`}</h2><span class="spacer"></span><span class="muted">${tx`${summary.weekSessions} séance${summary.weekSessions > 1 ? 's' : ''} cette semaine · objectif ${s.stats.weeklyGoalSessions}`}</span></div>
        ${barChart(days.map((d) => ({ label: dayLabel(d.day), value: Math.round(d.seconds / 60), title: tx`${d.day} : ${Math.round(d.seconds / 60)} min, ${d.sessions} séance(s)` })), { format: (v) => `${Math.round(v)}`, goal, width: 1150, height: 180 })}
      </div>
    </div>`;

    view.onclick = (e) => {
      if (e.target.closest('[data-challenge]') && challenge) {
        return launchChallenge(ctx, challenge);
      }
      if (e.target.closest('[data-diagnostic]')) return diagnosticDialog(ctx);
      const mission = e.target.closest('[data-mission-go]');
      if (mission) return ctx.navigate('missions', { mission: mission.dataset.missionGo });
      const start = e.target.closest('[data-start-go]');
      if (start) {
        if (start.dataset.startGo === 'lesson' && nextLesson) return ctx.navigate(pageOf(nextLesson.course), { course: nextLesson.course === 'lessons' ? undefined : nextLesson.course, lesson: nextLesson.id });
        return ctx.navigate(start.dataset.startGo);
      }
      // « Prochaine étape » de « Mon parcours » = première proposition du programme
      const prog = e.target.closest('[data-prog], [data-journey-next]');
      if (prog) {
        e.preventDefault();
        const it = programItems[Number(prog.dataset.prog || 0)];
        // un morceau proposé s'ouvre depuis la page Compétences (ajout au besoin, refus éventuel expliqué)
        if (it.piece) return ctx.navigate('competences');
        // révision ciblée (R6, 1.5) : jeu limité aux notes confondues
        if (!it.lesson && it.game) return ctx.navigate('games', { game: it.game.id, level: it.game.level, ...(it.game.focus ? { focus: it.game.focus } : {}) });
        return ctx.navigate(pageOf(it.lesson.course), { course: it.lesson.course, lesson: it.lesson.lesson });
      }
      const go = e.target.closest('[data-go]');
      if (go) return ctx.navigate(go.dataset.go);
      const play = e.target.closest('[data-play]');
      if (play) return ctx.navigate('player', { pieceId: Number(play.dataset.play) });
      const piece = e.target.closest('[data-piece]');
      if (piece) return ctx.navigate('player', { pieceId: Number(piece.dataset.piece) });
      const card = e.target.closest('[data-card]');
      if (card) {
        const c = coach.cards[Number(card.dataset.card)];
        if (c.kind === 'resume') {
          // 2.0 : suite pédagogique (mode, main, tempo) ou leçon préalable ; boucle seulement sur une difficulté confirmée
          if (c.next?.lesson) return ctx.navigate(pageOf(c.next.lesson.course), { course: c.next.lesson.course, lesson: c.next.lesson.lesson });
          const m = c.hardMeasures?.[0];
          ctx.navigate('player', { pieceId: c.pieceId, ...(c.next?.params || {}), ...(m ? { loopMeasures: [Math.max(1, m - 1), m + 1], speed: 0.7 } : {}) });
        } else if (c.kind === 'discover') ctx.navigate('player', { pieceId: c.pieceId });
        else if (c.kind === 'lesson') {
          const l = allLessons().find((x) => x.id === c.lessonId);
          ctx.navigate('path', { start: l?.id });
        } else if (c.kind === 'exercise') ctx.navigate('player', { exercise: c.spec });
        else if (c.kind === 'tip') ctx.navigate('stats');
      }
    };
  },
};
