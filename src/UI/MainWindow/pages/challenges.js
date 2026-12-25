// PianoMaster — Défis : défi du jour, défi de la semaine, rattrapage après un échec et historique.
// Chaque défi affiche son objectif, sa durée estimée, les compétences mobilisées, le niveau, la leçon qui l'enseigne,
// les tentatives et le meilleur résultat. Les résultats viennent des séances réellement enregistrées.

import { i18n, tx, txc, PERCENT } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc } from '../../Components/ui.js';
import { allLessons } from '../../../Learning/Progression/path.js';
import { findLesson, pageOf } from '../../../Learning/Course/registry.js';
import { gameTitle } from '../../../Learning/Games/games.js';
import { launchChallenge } from '../../Components/challenge-launch.js';

const MODE_LABEL = { wait: tx('mode Attente'), play: tx('mode Jeu (en mesure)'), listen: tx('écoute'), game: tx('jeu') };
// leçon qui enseigne la notion : parcours (path.js) ou programme (registry.js, 1.5)
const lessonTitle = (id) => allLessons().find((l) => l.id === id)?.title || findLesson(id)?.lesson.title || null;
const goalText = (c) => (c.game ? tx`${c.game.goalCount} / ${c.game.rounds} du premier coup · ${esc(gameTitle(c.game.id))}, niveau ${c.game.level}` : `${c.goal}${PERCENT}${c.mode ? `, ${MODE_LABEL[c.mode] || c.mode}` : ''}${c.hands === 'R' ? tx(', main droite') : ''}`);

function meta(c, lessonProgress) {
  const learned = c.learn ? (c.learnDone ?? lessonProgress[c.learn]?.completed) : true;
  const lt = c.learn ? lessonTitle(c.learn) : null;
  // 2.0 : défi de découverte (leçon) : annoncé comme tel ; un défi d'entraînement porte toujours sur une notion apprise
  if (c.kind === 'lesson') {
    return `<div class="row wrap" style="gap:6px;margin:6px 0 10px"><span class="chip on">${icon('book', 13)}${tx`Découverte`}</span>${c.minutes ? `<span class="chip">${icon('clock', 13)}${tx`≈ ${c.minutes} min`}</span>` : ''}</div>
      ${c.why ? `<p class="muted" style="margin:0 0 6px" data-why>${tx`<strong>Pourquoi ce défi :</strong> ${esc(c.why)}`}</p>` : ''}
      ${c.measure ? `<details style="margin:0 0 10px" data-measure><summary class="faint" style="cursor:pointer">${tx`Ce qui est mesuré`}</summary><p class="faint" style="margin:6px 0 0">${esc(c.measure)}</p></details>` : ''}`;
  }
  return `<div class="row wrap" style="gap:6px;margin:6px 0 10px">
      <span class="chip">${icon('target', 13)}${tx`Objectif ${goalText(c)}`}</span>
      ${c.minutes ? `<span class="chip">${icon('clock', 13)}${tx`≈ ${c.minutes} min`}</span>` : ''}
      ${c.level ? `<span class="chip">${icon('stairs', 13)}${esc(c.level)}</span>` : ''}
      ${c.categoryLabel ? `<span class="chip on">${esc(c.categoryLabel)}</span>` : ''}
      ${(c.skills || []).map((s) => `<span class="chip">${esc(s)}</span>`).join('')}
    </div>
    ${c.why ? `<p class="muted" style="margin:0 0 6px" data-why>${tx`<strong>Pourquoi ce défi :</strong> ${esc(c.why)}`}</p>` : ''}
    ${c.measure ? `<details style="margin:0 0 10px" data-measure><summary class="faint" style="cursor:pointer">${tx`Ce qui est mesuré`}</summary><p class="faint" style="margin:6px 0 0">${esc(c.measure)}</p></details>` : ''}
    ${lt ? `<p class="faint" style="margin:0 0 10px" data-learned="${learned ? 'oui' : 'non'}">${learned ? tx`Notion apprise dans la leçon « ${esc(lt)} » (validée) : vous pouvez la revoir si besoin.` : tx`Leçon de référence : « ${esc(lt)} ».`}
      <button class="btn sm ghost" data-learn="${esc(c.learn)}">${icon('book', 13)}${learned ? tx('Revoir la leçon') : tx('Voir la leçon')}</button></p>` : ''}`;
}

export default {
  title: tx('Défis'),
  async mount(view, ctx) {
    const [day, week, history, weekHistory, bundle] = await Promise.all([
      ctx.challengeToday(), ctx.api('challenge:week'), ctx.api('challenge:history'), ctx.api('challenge:weekHistory'), ctx.api('stats:bundle'),
    ]);
    const lessonProgress = bundle.lessonProgress || {};
    const remediation = !day.completed && day.attempts > 0 ? await ctx.api('challenge:remediation').catch(() => []) : [];
    const doneSteps = week.steps.filter((s) => week.done[s.id]).length;
    const daysLeft = 7 - ((new Date().getDay() + 6) % 7);
    const past = history.filter((c) => c.day !== day.day).slice(0, 14);

    view.innerHTML = `<div class="page">
      <section class="hero"><div style="flex:1;position:relative;z-index:1">
        <h2>${icon('target', 24)} ${tx`Défis`}</h2>
        <p>${tx`Un défi par jour et un parcours de quatre étapes par semaine, choisis d'après ce que vous avez réellement réussi (leçons, exercices, jeux, morceaux) : révision, consolidation, difficulté à retravailler ou nouveauté dont les prérequis sont acquis. Un échec ne retire rien : un rattrapage vous est proposé, puis une nouvelle variante.`}</p>
      </div></section>
      <div class="grid g-2">
        <div class="card challenge-card ${day.completed ? 'done' : ''}" data-day>
          <div class="card-head"><h2>${icon('target', 20)}${day.special ? tx('Défi spécial du dimanche') : tx('Défi du jour')}</h2><span class="spacer"></span>
            ${day.completed ? `<span class="chip on">${tx`✓ Réussi`}</span>` : day.attempts ? `<span class="chip warn">${tx`${day.attempts} essai${day.attempts > 1 ? 's' : ''} · meilleur ${Math.round(day.best ?? 0)} %`}</span>` : `<span class="chip warn">${tx`À relever`}</span>`}</div>
          <p style="margin:0 0 4px"><strong>${esc(day.title)}</strong></p>
          <p class="muted" style="margin:0">${esc(day.description || '')}</p>
          ${day.replaced ? `<p class="faint" style="margin:6px 0 0" data-replaced>${icon('refresh', 13)} ${tx`Le défi prévu par une version précédente (« ${esc(day.replaced.title)} ») a été remplacé : ${esc(day.replaced.reason)}.`}</p>` : ''}
          ${meta(day, lessonProgress)}
          ${day.completed ? `<p class="faint" style="margin:0 0 10px">${tx`Réussi${day.result != null ? ` ${tx`avec ${Math.round(day.result)} %`}` : ''}. Un nouveau défi vous attend demain ; vous pouvez rejouer celui-ci (la récompense n'est accordée qu'une fois).`}</p>` : ''}
          <button class="btn ${day.completed ? '' : 'primary'}" data-play-day>${icon('play', 16)}${day.completed ? txc('défi', 'Rejouer') : day.attempts ? tx('Réessayer') : tx('Relever le défi')}</button>
          ${remediation.length ? `<div class="remed"><h4>${icon('refresh', 15)}${tx`Rattrapage proposé`}</h4>
            ${remediation.map((r, i) => `<div class="remed-step"><span class="remed-n">${i + 1}</span><div class="grow"><strong>${esc(r.title)}</strong><br><small class="muted">${esc(r.why)}</small></div><button class="btn sm ${r.counts ? 'primary' : ''}" data-remed="${i}">${icon(r.counts ? 'target' : 'play', 14)}${r.counts ? tx('Tenter') : tx('Commencer')}</button></div>`).join('')}</div>` : ''}
        </div>
        <div class="card challenge-card ${week.completed ? 'done' : ''}" data-week>
          <div class="card-head"><h2>${icon('layers', 20)}${tx`Défi de la semaine`}</h2><span class="spacer"></span>
            ${week.completed ? `<span class="chip on">${tx`✓ Semaine accomplie`}</span>` : `<span class="chip">${tx`${doneSteps} / ${week.steps.length} · encore ${daysLeft} jour${daysLeft > 1 ? 's' : ''}`}</span>`}</div>
          <p class="muted" style="margin:0 0 6px">${esc(week.description)}</p>
          <div class="row wrap" style="gap:6px;margin:0 0 10px"><span class="chip">${icon('clock', 13)}${tx`≈ ${week.minutes} min au total`}</span><span class="chip">${icon('stairs', 13)}${esc(week.level)}</span></div>
          <div class="progress-line"><div style="width:${(doneSteps / week.steps.length) * 100}%"></div></div>
          ${week.steps.map((s, i) => {
            const d = week.done[s.id];
            const lt = s.learn ? lessonTitle(s.learn) : null;
            // 2.0 : étape de découverte (leçon) annoncée comme telle ; étape remplacée (notion pas encore enseignée) signalée
            const objective = s.kind === 'lesson' ? tx('valider la leçon (découverte)') : tx`Objectif ${goalText(s)}`;
            return `<div class="remed-step ${d ? 'ok' : ''}" data-week-step="${esc(s.id)}"><span class="remed-n">${d ? '✓' : i + 1}</span><div class="grow"><strong>${esc(s.title.replace(/^\d+\. /, ''))}</strong>${s.kind === 'lesson' ? ` <span class="chip on" style="font-size:.75em">${tx`Découverte`}</span>` : ''}<br>
              <small class="muted">${tx`${objective} · ≈ ${s.minutes} min · ${esc((s.skills || []).join(', '))}${d ? ` ${tx`· réussi avec ${Math.round(d.accuracy)} %`}` : ''}${s.kind !== 'lesson' && lt && lessonProgress[s.learn]?.completed ? ` ${tx`· notion apprise dans « ${esc(lt)} »`}` : ''}</small>${s.why ? `<br><small class="faint">${esc(s.why)}</small>` : ''}`}
              ${s.replaced ? `<br><small class="faint replaced-note" data-replaced-step>${icon('refresh', 12)} ${tx`Remplace « ${esc(s.replaced.title)} » : ${esc(s.replaced.reason)}.</small>`}` : ''}</div>
              <button class="btn sm ${d ? '' : 'primary'}" data-step="${i}">${icon('play', 14)}${d ? txc('défi', 'Rejouer') : txc('défi', 'Jouer')}</button></div>`;
          }).join('')}
        </div>
      </div>
      <div class="grid g-2" style="margin-top:18px">
        <div class="card"><h2>${icon('clock', 20)}${tx`Défis des jours précédents`}</h2>
          ${past.length ? `<table class="table-mini"><thead><tr><th>${tx`Jour`}</th><th>${tx`Défi`}</th><th>${tx`Essais`}</th><th>${tx`Meilleur`}</th><th>${tx`Résultat`}</th></tr></thead><tbody>
            ${past.map((c) => `<tr><td>${esc(new Date(`${c.day}T12:00:00`).toLocaleDateString(i18n.locale, { weekday: 'short', day: 'numeric', month: 'short' }))}</td><td>${esc(c.title)}</td><td>${c.attempts ?? '—'}</td><td>${c.best != null ? `${Math.round(c.best)}${PERCENT}` : '—'}</td><td>${c.completed ? `<span class="chip on">${tx`✓ réussi`}</span>` : `<span class="chip">${tx`non réussi`}</span>`}</td></tr>`).join('')}
            </tbody></table>` : `<p class="muted">${tx`Aucun défi précédent pour l'instant.`}</p>`}
        </div>
        <div class="card"><h2>${icon('layers', 20)}${tx`Semaines précédentes`}</h2>
          ${weekHistory.filter((w) => w.week !== week.week).length ? weekHistory.filter((w) => w.week !== week.week).slice(0, 8).map((w) => `<div class="track-row"><span class="name">${tx`Semaine ${esc(w.week.split('-S')[1])} (${esc(w.week.slice(0, 4))})`}</span><span>${tx`${w.steps.filter((s) => w.done[s.id]).length} / ${w.steps.length} étapes`} ${w.completed ? '<span class="chip on">✓</span>' : ''}</span></div>`).join('')
            : `<p class="muted">${tx`Aucune semaine précédente pour l'instant.`}</p>`}
          <p class="faint" style="margin:10px 0 0">${tx`Les défis réussis comptent pour les récompenses « Défis » (Parcours › Récompenses).`}</p>
        </div>
      </div>
    </div>`;

    view.onclick = (e) => {
      const learn = e.target.closest('[data-learn]');
      if (learn) {
        const found = findLesson(learn.dataset.learn);
        if (found && !allLessons().some((l) => l.id === learn.dataset.learn)) return ctx.navigate(pageOf(found.course), { course: found.course, lesson: found.lesson.id });
        return ctx.navigate('path', { start: learn.dataset.learn });
      }
      if (e.target.closest('[data-play-day]')) return launchChallenge(ctx, day);
      const rm = e.target.closest('[data-remed]');
      if (rm) {
        const r = remediation[Number(rm.dataset.remed)];
        // leçon (programme ou parcours) : ouverte dans sa page ; sinon la destination du rattrapage
        if (r.target.route === 'lesson' || r.target.route === 'path') {
          const id = r.target.params.lesson || r.target.params.start;
          const found = findLesson(id);
          if (found && !allLessons().some((l) => l.id === id)) return ctx.navigate(pageOf(found.course), { course: found.course, lesson: found.lesson.id });
          return ctx.navigate('path', { start: id });
        }
        return ctx.navigate(r.target.route, r.target.params);
      }
      const st = e.target.closest('[data-step]');
      if (st) {
        return launchChallenge(ctx, week.steps[Number(st.dataset.step)], { weekly: true });
      }
    };
  },
};
