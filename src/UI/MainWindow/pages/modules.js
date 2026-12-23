// PianoMaster — Programme complet : les modules A à N, leurs leçons (tous parcours), la progression de chacun et la
// prochaine leçon conseillée. Les modules d'entraînement avancé et de révision renvoient vers les outils dédiés.

import { tx } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc } from '../../Components/ui.js';
import { MODULES, findLesson, pageOf, allCourseLessons } from '../../../Learning/Course/registry.js';

export default {
  title: tx('Programme'),
  async mount(view, ctx, params) {
    const progress = await ctx.api('lessons:progress').catch(() => ({}));
    const done = (id) => Boolean(progress[id]?.completed);
    const total = allCourseLessons().length;
    const completed = allCourseLessons().filter((x) => done(x.lesson.id)).length;
    let open = params.module || null;

    const card = (m) => {
      const items = m.items.map(([course, id]) => ({ course, lesson: findLesson(id)?.lesson })).filter((x) => x.lesson);
      const n = items.filter((x) => done(x.lesson.id)).length;
      const next = items.find((x) => !done(x.lesson.id));
      const minutes = items.reduce((s, x) => s + (x.lesson.minutes || 0), 0);
      return `<div class="card module-card ${open === m.id ? 'open' : ''}" data-module="${m.id}">
        <div class="card-head"><span class="module-letter">${m.id}</span><h2 style="margin:0">${icon(m.icon, 18)}${esc(m.title)}</h2><span class="spacer"></span>
          ${items.length ? `<span class="chip ${n === items.length ? 'on' : ''}">${n} / ${items.length}</span>` : ''}</div>
        <p class="muted" style="margin:4px 0 8px">${esc(m.text)}</p>
        ${items.length ? `<div class="progress-line"><div style="width:${(n / items.length) * 100}%"></div></div>
          <div class="row wrap"><button class="btn sm ${next ? 'primary' : ''}" data-go="${next ? `${next.course}|${next.lesson.id}` : `${items[0].course}|${items[0].lesson.id}`}">${icon('play', 14)}${next ? (n ? tx('Continuer') : tx('Commencer')) : tx('Revoir')}</button>
          <button class="btn sm ghost" data-toggle="${m.id}">${icon(open === m.id ? 'chevronDown' : 'chevronRight', 14)}${tx`${items.length} leçon${items.length > 1 ? 's' : ''} · ≈ ${minutes} min`}</button></div>
          ${open === m.id ? `<div class="col" style="gap:2px;margin-top:8px">${items.map((x) => `<div class="lesson ${done(x.lesson.id) ? 'done' : ''}" data-go="${x.course}|${x.lesson.id}"><span class="num">${done(x.lesson.id) ? '✓' : ''}</span><div class="grow"><div style="font-weight:600;font-size:.94em">${esc(x.lesson.title)}</div><div class="faint" style="font-size:.8em">${tx`Niveau ${x.lesson.level} · ${x.lesson.minutes} min${progress[x.lesson.id] ? ` ${tx`· meilleur ${Math.round(progress[x.lesson.id].best_accuracy)} %`}` : ''}`}</div></div></div>`).join('')}</div>` : ''}`
          : ''}
        ${m.links?.length ? `<div class="col" style="gap:6px;${items.length ? 'margin-top:8px' : ''}">${m.links.map(([route, label]) => `<button class="btn sm ${items.length ? 'ghost' : ''}" data-route-go="${route}" style="justify-content:flex-start">${icon('chevronRight', 14)}${esc(label)}</button>`).join('')}</div>` : ''}
      </div>`;
    };

    const render = () => {
      view.innerHTML = `<div class="page">
        <section class="hero"><div style="flex:1;position:relative;z-index:1">
          <h2>${icon('path', 24)} ${tx`Programme complet`}</h2>
          <p>${tx`Quatorze modules, du débutant absolu au niveau avancé : chaque leçon combine explications, exemples, exercices corrigés et bilan. Suivez l'ordre proposé ou choisissez un module.`}</p>
          <div class="row wrap"><span class="chip on">${tx`${completed} / ${total} leçons validées`}</span></div>
        </div></section>
        <div class="grid g-2">${MODULES.map(card).join('')}</div>
      </div>`;
    };
    render();

    view.onclick = (e) => {
      const t = e.target.closest('[data-toggle]');
      if (t) { open = open === t.dataset.toggle ? null : t.dataset.toggle; return render(); }
      const g = e.target.closest('[data-go]');
      if (g) {
        const [course, lesson] = g.dataset.go.split('|');
        return ctx.navigate(pageOf(course), { course, lesson });
      }
      const r = e.target.closest('[data-route-go]');
      if (r) return ctx.navigate(r.dataset.routeGo);
    };
  },
};
