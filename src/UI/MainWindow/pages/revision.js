// PianoMaster — Séance de révision personnalisée : composée à partir des résultats réels (compétences fragiles,
// notions récentes, notions anciennes à consolider par répétition espacée), avec choix de la durée, du thème, de la
// main et de la difficulté. « Autre séance » propose une composition différente.

import { tx } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc } from '../../Components/ui.js';
import { DURATIONS } from '../../../Learning/Progression/revision.js';
import { COURSES } from '../../../Learning/Course/registry.js';

const KIND = {
  warmup: [tx('Pour commencer'), 'play'], fragile: [tx('Compétence fragile'), 'alert'], recent: [tx('Notion récente'), 'sparkles'],
  old: [tx('À consolider'), 'refresh'], challenge: [tx('Plus exigeant'), 'bolt'], review: [tx('Révision espacée'), 'clock'],
  practice: [tx('Pratique'), 'dumbbell'], synthesis: [tx('Synthèse'), 'target'],
};
const OPT_KEY = 'pm-revision-options';
const load = () => { try { return JSON.parse(localStorage.getItem(OPT_KEY) || '{}'); } catch { return {}; } };
const save = (o) => { try { localStorage.setItem(OPT_KEY, JSON.stringify(o)); } catch { /* préférence non conservée */ } };

export default {
  title: tx('Révision'),
  async mount(view, ctx) {
    const opts = { duration: 'medium', course: '', hand: ctx.settings.learning.hands === 'L' ? 'L' : 'R', difficulty: 0, seed: 1, ...load() };
    const render = async () => {
      const plan = await ctx.api('revision:plan', { ...opts, course: opts.course || null });
      view.innerHTML = `<div class="page">
        <section class="hero"><div style="flex:1;position:relative;z-index:1">
          <h2>${icon('refresh', 24)} ${tx`Séance de révision`}</h2>
          <p>${tx`Composée à partir de vos résultats : une mise en route facile, vos compétences fragiles, une notion récente, une notion ancienne à consolider au bon moment (répétition espacée), un exercice plus exigeant et une synthèse. Seules des notions déjà abordées sont proposées.`}</p>
        </div></section>
        <div class="card" style="margin-bottom:18px"><div class="row wrap" style="gap:12px;align-items:flex-end">
          <label class="field">${tx`Durée`}<select class="select" data-o="duration">${Object.entries(DURATIONS).map(([k, d]) => `<option value="${k}" ${opts.duration === k ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}</select></label>
          <label class="field">${tx`Thème`}<select class="select" data-o="course"><option value="">${tx`Tous les thèmes`}</option>${Object.entries(COURSES).map(([k, c]) => `<option value="${k}" ${opts.course === k ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select></label>
          <label class="field">${tx`Main (exercices)`}<select class="select" data-o="hand"><option value="R" ${opts.hand === 'R' ? 'selected' : ''}>${tx`Main droite`}</option><option value="L" ${opts.hand === 'L' ? 'selected' : ''}>${tx`Main gauche`}</option></select></label>
          <label class="field">${tx`Difficulté`}<select class="select" data-o="difficulty"><option value="-1" ${opts.difficulty === -1 ? 'selected' : ''}>${tx`Plus facile`}</option><option value="0" ${opts.difficulty === 0 ? 'selected' : ''}>${tx`Mon niveau`}</option><option value="1" ${opts.difficulty === 1 ? 'selected' : ''}>${tx`Plus difficile`}</option></select></label>
          <span class="spacer"></span><button class="btn" data-a="other">${icon('refresh', 15)}${tx`Autre séance`}</button>
        </div></div>
        <div class="col" style="gap:10px">${plan.map((it, i) => `<div class="card revision-item"><div class="row" style="gap:14px">
          <span class="remed-n">${i + 1}</span><div class="grow"><div class="row wrap" style="gap:6px"><span class="chip">${icon(KIND[it.kind]?.[1] || 'info', 13)}${esc(KIND[it.kind]?.[0] || '')}</span>${(it.skills || []).map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div>
          <h3 style="margin:6px 0 2px">${esc(it.title)}</h3><p class="muted" style="margin:0">${esc(it.why)}</p></div>
          <button class="btn ${i === 0 ? 'primary' : ''}" data-go="${i}">${icon('play', 15)}${tx`Commencer`}</button></div></div>`).join('')}</div>
        <p class="faint" style="margin-top:14px">${tx`Les intervalles de révision s'allongent à chaque réussite (1, 2, 4, 7, 14, 30 jours) et repartent après une séance difficile. Rien n'est effacé : vos résultats passés restent dans les statistiques.`}</p>
      </div>`;
      view.onclick = (e) => {
        const g = e.target.closest('[data-go]');
        if (g) { const it = plan[Number(g.dataset.go)]; return ctx.navigate(it.target.route, it.target.params); }
        if (e.target.closest('[data-a="other"]')) { opts.seed = (opts.seed || 1) + 1; save(opts); render(); }
      };
      view.onchange = (e) => {
        const k = e.target.dataset.o;
        if (!k) return;
        opts[k] = k === 'difficulty' ? Number(e.target.value) : e.target.value;
        save(opts);
        render();
      };
    };
    await render();
  },
};
