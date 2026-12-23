// PianoMaster — Lexique musical : tous les termes, consultables à tout moment (mêmes fiches que dans les cours guidés).

import { tx } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc } from '../../Components/ui.js';
import { GLOSSARY, DOMAINS } from '../../../Learning/Glossary/glossary.js';
import { pageOf } from '../../../Learning/Course/registry.js';
import { showTermCard, recordTermCheck } from '../../Components/term-card.js';

const norm = (s) => String(s).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export default {
  title: tx('Lexique'),
  mount(view, ctx, params) {
    let current = GLOSSARY.some((t) => t.id === params.term) ? params.term : GLOSSARY[0].id;
    let card = null;
    view.innerHTML = `<div class="page"><div class="lexique">
      <aside class="lx-list"><input class="input" type="search" placeholder="${tx`Chercher un terme…`}" aria-label="${tx`Chercher un terme`}" data-q><div data-terms></div></aside>
      <section class="card" data-card></section></div></div>`;
    const $ = (q) => view.querySelector(q);
    const renderList = () => {
      const q = norm($('[data-q]').value.trim());
      const hit = (t) => !q || norm(`${t.term} ${t.short}`).includes(q);
      $('[data-terms]').innerHTML = Object.entries(DOMAINS).map(([d, label]) => {
        const list = GLOSSARY.filter((t) => t.domain === d && hit(t));
        return list.length ? `<h4>${esc(label)}</h4>${list.map((t) => `<button class="lx-item ${t.id === current ? 'on' : ''}" data-t="${t.id}">${esc(t.term)}</button>`).join('')}` : '';
      }).join('') || `<p class="muted">${tx`Aucun terme ne correspond.`}</p>`;
    };
    const renderCard = () => {
      card?.destroy();
      card = showTermCard($('[data-card]'), ctx, current, {
        onLesson: (course, lesson) => ctx.navigate(pageOf(course), { course: course === 'lessons' ? undefined : course, lesson }),
        onRecord: recordTermCheck(ctx),
      });
    };
    $('[data-q]').addEventListener('input', renderList);
    $('[data-terms]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-t]');
      if (!b) return;
      current = b.dataset.t;
      renderList();
      renderCard();
    });
    this.cleanup = () => card?.destroy();
    renderList();
    renderCard();
  },
  unmount() { this.cleanup?.(); this.cleanup = null; },
};
