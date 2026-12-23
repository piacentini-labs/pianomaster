// PianoMaster — Parcours d'apprentissage et récompenses
// Les étapes sont regroupées en niveaux (Learning/Progression/levels.js) : le parcours conseille de valider le niveau
// précédent (examen ou évaluation de départ) ; une leçon plus avancée reste ouvrable, avec la justification du conseil.

import { tx } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc, ring, modal, toast } from '../../Components/ui.js';
import { PATH, allLessons, nextLesson, BADGES } from '../../../Learning/Progression/path.js';
import { levelOfStage } from '../../../Learning/Progression/levels.js';
import { CATEGORIES, TIERS } from '../../../Learning/Progression/rewards.js';

export default {
  title: tx('Parcours'),
  async mount(view, ctx, params) {
    const [bundle, levelsData, plan] = await Promise.all([ctx.api('stats:bundle'), ctx.api('levels:status'), ctx.api('remediation:plan').catch(() => [])]);
    const lp = bundle.lessonProgress;
    const levelState = Object.fromEntries(levelsData.status.levels.map((l) => [l.id, l]));
    const open = (stageId) => levelState[levelOfStage(stageId)?.id]?.unlocked !== false;
    const lessons = allLessons();
    const next = nextLesson(Object.fromEntries(Object.entries(lp).concat(lessons.filter((l) => !open(l.stageId)).map((l) => [l.id, { completed: true }]))));
    const done = lessons.filter((l) => lp[l.id]?.completed).length;
    const earned = new Set(bundle.badges.map((b) => b.badge_id));
    const gamification = ctx.settings.stats.gamification;
    const byCategory = Object.entries(CATEGORIES).map(([id, label]) => [label, BADGES.filter((b) => b.category === id)]).filter(([, list]) => list.length);

    view.innerHTML = `<div class="page">
      <section class="hero">
        <div style="flex:1">
          <h2>${tx`Votre parcours de pianiste`}</h2>
          <p>${tx`Neuf étapes regroupées en six niveaux, de la découverte du clavier jusqu'au niveau virtuose. Chaque leçon est validée lorsque vous atteignez l'objectif de précision sur l'ensemble de l'exercice. Le parcours conseille de valider un niveau (examen ou évaluation de départ) avant d'aborder le suivant ; une leçon plus avancée peut toujours être ouverte, avec un avertissement.`}</p>
          <div class="row wrap">${next ? `<button class="btn primary lg" data-lesson="${next.id}">${icon('play', 18)}${tx`Continuer : ${esc(next.title)}`}</button>` : `<span class="chip on">${tx`🎓 Toutes les leçons ouvertes sont validées`}</span>`}
            <button class="btn lg" data-go="levels">${icon('stairs', 18)}${tx`Niveaux et examens`}</button>
            ${plan.length ? `<button class="btn lg ghost" data-go="exercises">${icon('sparkles', 18)}${tx`Rattrapage : ${plan.length} exercice${plan.length > 1 ? 's' : ''} conseillé${plan.length > 1 ? 's' : ''}`}</button>` : ''}</div>
        </div>
        ${ring(done / lessons.length, { label: `${done}/${lessons.length}`, sub: tx('leçons validées') })}
      </section>
      <div class="grid g-2">
        ${PATH.map((stage, si) => {
          const sd = stage.lessons.filter((l) => lp[l.id]?.completed).length;
          const level = levelOfStage(stage.id);
          const unlocked = open(stage.id);
          return `<div class="stage-card" style="--stage-color:${stage.color};opacity:${unlocked ? 1 : 0.62}" id="stage-${stage.id}">
            <div class="row" style="margin-bottom:6px"><span class="chip" style="color:${stage.color}">${tx`Étape ${si + 1}`}</span><h2 style="margin:0;font-family:var(--font-display);font-size:1.15em">${esc(stage.title)}</h2><span class="spacer"></span>${level ? `<span class="chip ${levelState[level.id]?.validated ? 'on' : ''}" title="${tx`Niveau`}">${esc(level.title)}</span>` : ''}<span class="muted">${sd}/${stage.lessons.length}</span></div>
            <p class="muted" style="margin:0 0 10px">${esc(stage.description)}${unlocked ? '' : ` <span class="faint">${icon('lock', 12)} ${tx`Conseillé après validation du niveau précédent (ouvrable quand même).`}</span>`}</p>
            <div class="progress" style="margin-bottom:10px"><i style="width:${(sd / stage.lessons.length) * 100}%;background:${stage.color}"></i></div>
            ${stage.lessons.map((l, i) => {
              const p = lp[l.id];
              const locked = !unlocked && !p?.completed;
              const cls = p?.completed ? 'done' : next?.id === l.id ? 'next' : '';
              return `<div class="lesson ${cls}" data-lesson="${l.id}" ${locked ? 'data-locked' : ''} ${params.start === l.id ? 'style="outline:2px solid var(--accent)"' : ''}><span class="num">${p?.completed ? '✓' : locked ? icon('lock', 13) : i + 1}</span>
                <div class="grow"><div style="font-weight:600">${esc(l.title)}</div><div class="muted" style="font-size:.86em">${tx`${l.kind === 'piece' ? tx('Morceau') : tx('Exercice')} · objectif ${l.goal} %${p ? ` ${tx`· meilleur ${Math.round(p.best_accuracy)} % (${p.attempts} essai${p.attempts > 1 ? 's' : ''})`}` : ''}`}</div></div>
                ${icon('chevronRight', 18)}</div>`;
            }).join('')}
          </div>`;
        }).join('')}
      </div>
      ${gamification ? `<div class="card" style="margin-top:20px"><h2>${icon('trophy', 20)}${tx`Récompenses`} <span class="muted" style="font-weight:400;font-size:.85em">${BADGES.filter((b) => earned.has(b.id)).length}/${BADGES.length}</span></h2>
        <p class="faint" style="margin-top:0">${tx`Chaque récompense correspond à une condition précise et vérifiable ; une récompense obtenue est conservée.`}</p>
        ${byCategory.map(([label, list]) => `<h3 style="margin:14px 0 8px;font-size:.92em;color:var(--text-muted)">${esc(label)}</h3>
          <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(160px,1fr))">${list.map((b) => `<div class="badge-tile ${earned.has(b.id) ? 'got' : ''}" title="${esc(b.description)}"><span class="emo">${b.icon}</span><strong>${esc(b.title)}</strong><span>${esc(b.description)}</span><span class="chip" style="font-size:.72em">${esc(TIERS[b.tier]?.label || '')}</span></div>`).join('')}</div>`).join('')}</div>` : ''}
    </div>`;

    view.addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]');
      if (go) return ctx.navigate(go.dataset.go);
      const l = e.target.closest('[data-lesson]');
      if (!l) return;
      const lesson = lessons.find((x) => x.id === l.dataset.lesson);
      // 2.0 : chaque passage d'un exercice du parcours prend une autre variante de la même notion (avant : graine fixe,
      // « Do, Ré, Mi » donnait toujours exactement la même série) ; les variantes récentes sont évitées
      const openLesson = async () => {
        let item = lesson;
        if (lesson.kind === 'exercise' && lesson.spec) {
          const v = await ctx.api('exercises:variant', lesson.spec, {}).catch(() => null);
          if (v?.spec) { item = { ...lesson, spec: v.spec }; if (v.notice) toast(v.notice, { timeout: 5000 }); }
        }
        return ctx.navigate('player', { lesson: item, mode: lesson.kind === 'piece' ? 'wait' : undefined });
      };
      // leçon d'un niveau supérieur : conseil justifié, jamais un blocage (rien n'est validé à la place de l'élève)
      if (l.hasAttribute('data-locked')) {
        const level = levelOfStage(lesson.stageId);
        return modal({
          title: tx('Leçon d\'un niveau supérieur'), icon: 'info',
          body: `<p>${tx`Cette leçon appartient au niveau <strong>${esc(level?.title || '')}</strong>. Elle s'appuie sur les acquis du niveau précédent (${esc(level?.goal || tx('notions des leçons précédentes'))}) : c'est pourquoi le parcours conseille de valider d'abord ce niveau.`}</p>
            <p class="muted">${tx`Vous pouvez l'ouvrir quand même : rien n'est validé à votre place, et votre progression n'est pas modifiée. Si vous avez déjà ces bases, l'évaluation de départ peut ouvrir directement le niveau.`}</p>`,
          actions: [{ label: tx('Évaluation de départ'), kind: 'ghost', icon: 'target', run: () => { ctx.navigate('levels', { placement: true }); } }, { label: tx('Ouvrir quand même'), kind: 'primary', icon: 'play', run: () => { openLesson(); } }],
        });
      }
      openLesson();
    });
    if (params.start) setTimeout(() => view.querySelector(`[data-lesson="${params.start}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
    // arrivée depuis le bilan de l'évaluation de départ : première étape du niveau choisi
    else if (params.level) {
      const stage = PATH.find((x) => levelOfStage(x.id)?.id === params.level);
      if (stage) setTimeout(() => document.getElementById(`stage-${stage.id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50);
    }
  },
};
