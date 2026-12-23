// PianoMaster — Compétences : carte des compétences du programme par domaine (une capacité chacune : comprendre,
// lire, jouer, entendre, reproduire d'oreille), état calculé sur les réponses réellement enregistrées, et
// propositions expliquées (révision, préparation, nouvelle compétence, morceau). Règles : competencies.js,
// recommend.js ; documentation : docs/competences-et-recommandations.md.

import { tx, PERCENT, COLON } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc, toast } from '../../Components/ui.js';
import { DOMAINS, CAPACITIES, COMPETENCY_STATES, competencyLessons, SOURCE_LABELS } from '../../../Learning/Progression/competencies.js';
import { stateCounts } from '../../../Learning/Progression/recommend.js';
import { gamesFor } from '../../../Learning/Progression/evidence.js';
import { gameTitle } from '../../../Learning/Games/games.js';
import { pageOf } from '../../../Learning/Course/registry.js';

const CHIP = { undiscovered: '', learning: 'warn', practiced: 'warn', succeeded: 'on', consolidated: 'on', review: 'bad' };
const KIND = { start: [tx('Pour commencer'), 'play'], review: [tx('Réviser'), 'refresh'], prepare: [tx('Préparer'), 'book'], easier: [tx('Plus simple'), 'chevronLeft'], confirm: [tx('Confirmer'), 'clock'], new: [tx('Nouvelle compétence'), 'sparkles'], piece: [tx('Répertoire'), 'library'], game: [tx('Révision ciblée'), 'sparkles'] };
const FILTER_KEY = 'pm-competences-filter';
const loadFilter = () => { try { return localStorage.getItem(FILTER_KEY) || 'all'; } catch { return 'all'; } };
const saveFilter = (v) => { try { localStorage.setItem(FILTER_KEY, v); } catch { /* préférence non conservée */ } };

export default {
  title: tx('Compétences'),
  async mount(view, ctx) {
    const data = await ctx.api('competencies:map');
    const { map, recommendations: rec } = data;
    const counts = stateCounts(map);
    let filter = loadFilter();
    const pct = (x) => (x == null ? '—' : `${Math.round(x * 100)}${PERCENT}`);
    const stateChip = (st) => `<span class="chip ${CHIP[st]}" title="${esc(COMPETENCY_STATES[st].text)}"><span aria-hidden="true">${COMPETENCY_STATES[st].mark}</span> ${esc(COMPETENCY_STATES[st].label)}</span>`;

    const row = (c) => {
      const first = competencyLessons(c)[0];
      return `<div class="competency-row" data-state="${c.state}">
        <div class="row wrap" style="gap:6px;align-items:center">${stateChip(c.state)}<span class="chip" title="${esc(CAPACITIES[c.capacity].text)}">${esc(CAPACITIES[c.capacity].label)}</span><span class="faint" style="font-size:.85em">${tx`Niveau ${c.level}`}</span><span class="spacer"></span>
          ${first ? `<button class="btn sm" data-lesson="${esc(first.course)}|${esc(first.lesson.id)}" title="${tx`Ouvrir la leçon la plus simple qui exerce cette compétence`}">${icon('play', 13)}${tx`Travailler`}</button>` : ''}</div>
        <div style="font-weight:600;margin:4px 0 2px">${esc(c.title)}</div>
        <div class="muted" style="font-size:.88em">${c.attempts ? tx`${c.attempts} réponse${c.attempts > 1 ? 's' : ''} · ${c.immediate} du premier coup sur ${c.days} jour${c.days > 1 ? 's' : ''} · ${c.aided} avec aide · ${c.failed} non réussie${c.failed > 1 ? 's' : ''} · résultat récent ${pct(c.recent)}` : tx('Pas encore travaillée.')}</div>
        ${c.attempts ? `<div class="faint" style="font-size:.85em">${esc(c.reason)}${c.estimated ? tx(' (en partie estimé : réponses enregistrées avant la version 1.4)') : ''}</div>` : ''}
        ${c.note ? `<div class="faint" style="font-size:.85em">${icon('info', 12)} ${esc(c.note)}</div>` : ''}
        <div class="faint" style="font-size:.8em">${tx`Exercée dans : ${competencyLessons(c).map((x) => esc(x.lesson.title)).join(' · ')}${gamesFor(c.id).length ? ` ${tx`· jeux : ${gamesFor(c.id).map((g) => esc(gameTitle(g.game))).join(', ')}`}` : ''}`}</div>
        ${c.attempts && c.sources ? `<div class="faint" style="font-size:.8em" data-sources>${tx`Preuves : ${Object.entries(c.sources).map(([k, n]) => `${n} en ${esc(SOURCE_LABELS[k] || k)}`).join(' · ')}`}</div>` : ''}
      </div>`;
    };

    const render = () => {
      const shown = (c) => filter === 'all' || (filter === 'started' ? c.state !== 'undiscovered' : c.state === filter);
      view.innerHTML = `<div class="page">
        <section class="hero"><div style="flex:1;position:relative;z-index:1">
          <h2>${icon('target', 24)} ${tx`Compétences`}</h2>
          <p>${tx`Chaque compétence correspond à une capacité précise : <strong>comprendre</strong>, <strong>lire</strong> sur la partition, <strong>jouer</strong> au clavier, <strong>entendre</strong> ou <strong>reproduire d'oreille</strong>. Reconnaître une note sur la portée ne prouve pas qu'on sait la trouver au clavier : ce sont deux compétences. L'état est calculé uniquement à partir de vos réponses réelles — leçons, manches des jeux, exercices joués en entier, défis et examens ; lire une explication ne suffit pas.`}</p>
          <div class="row wrap">${Object.keys(COMPETENCY_STATES).sort((a, b) => COMPETENCY_STATES[a].order - COMPETENCY_STATES[b].order).map((st) => `<span class="chip ${CHIP[st]}"><span aria-hidden="true">${COMPETENCY_STATES[st].mark}</span> ${esc(COMPETENCY_STATES[st].label)}${COLON}${counts[st] || 0}</span>`).join('')}</div>
        </div></section>
        <div class="card" style="margin-bottom:18px" data-recommend>
          <h2>${icon('sparkles', 20)}${tx`Ce que PianoMaster vous propose`}</h2>
          ${rec.enoughData ? '' : `<p class="muted" style="margin-top:0">${tx`Pas encore assez de réponses pour personnaliser : aucune conclusion n'est tirée sur vos capacités.`}</p>`}
          <div class="col" style="gap:8px">${rec.items.map((it, i) => `<div class="track-row" style="align-items:center"><span class="name" style="white-space:normal"><span class="chip" style="font-size:.78em">${icon(KIND[it.kind]?.[1] || 'info', 12)}${esc(KIND[it.kind]?.[0] || '')}</span> <strong>${esc(it.title)}</strong><br><span class="faint" style="font-size:.88em">${esc(it.reason)}</span></span>
            <span class="row wrap" style="gap:6px;justify-content:flex-end">${it.lesson || it.piece ? `<button class="btn sm ${i === 0 ? 'primary' : ''}" data-rec="${i}">${icon(it.piece ? 'library' : 'play', 14)}${it.piece ? tx('Ouvrir le morceau') : tx('Ouvrir la leçon')}</button>` : ''}${it.game ? `<button class="btn sm ${!it.lesson && !it.piece && i === 0 ? 'primary' : 'ghost'}" data-recgame="${i}" title="${tx`${esc(gameTitle(it.game.id))}, niveau ${it.game.level}`}">${icon('sparkles', 14)}${it.kind === 'game' ? tx('Révision ciblée') : tx('S\'entraîner avec un jeu')}</button>` : ''}</span></div>`).join('') || `<p class="muted">${tx`Aucune proposition pour le moment.`}</p>`}</div>
        </div>
        <div class="row wrap" style="margin-bottom:12px;gap:8px"><label class="field" style="min-width:240px">${tx`Afficher`}<select class="select" data-filter>
          ${[['all', tx('Toutes les compétences')], ['started', tx('Déjà travaillées')], ...Object.entries(COMPETENCY_STATES).map(([k, v]) => [k, v.label])].map(([k, l]) => `<option value="${k}" ${filter === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
        <div class="grid g-2">${DOMAINS.map((d) => {
          const list = map.filter((c) => c.domain === d.id);
          const visible = list.filter(shown);
          if (!visible.length) return '';
          const done = list.filter((c) => ['succeeded', 'consolidated'].includes(c.state)).length;
          return `<details class="card" ${list.some((c) => c.state !== 'undiscovered') || filter !== 'all' ? 'open' : ''}><summary style="cursor:pointer"><strong>${icon(d.icon, 17)} ${esc(d.title)}</strong> <span class="faint">${tx`· ${done} / ${list.length} réussies ou consolidées`}</span></summary>
            <div class="col" style="gap:12px;margin-top:10px">${visible.map(row).join('')}</div></details>`;
        }).join('') || `<p class="muted">${tx`Aucune compétence dans cet état.`}</p>`}</div>
        <details class="card" style="margin-top:18px"><summary style="cursor:pointer">${tx`<strong>${icon('info', 16)} Comment les états sont calculés</strong>`}</summary>
          <ul>${Object.entries(COMPETENCY_STATES).map(([, v]) => `<li><strong>${v.mark} ${esc(v.label)}</strong> : ${esc(v.text)}</li>`).join('')}</ul>
          <p class="muted">${tx`Une erreur isolée ne fait jamais changer d'état : il faut deux erreurs de suite après des réussites pour qu'une compétence passe « à réviser ». Les intervalles de révision s'allongent avec le nombre de jours réussis (2, 4, 7, 14 puis 30 jours). Depuis la version 1.5, les manches des jeux (première réponse, nouvelles tentatives, réécoutes), les exercices du lecteur joués en entier (y compris ceux des défis) et les épreuves d'examen comptent aussi : une réussite après réécoute ou après un nouvel essai compte moins qu'une réussite du premier coup. Les morceaux du répertoire ne sont reliés à aucune compétence précise. Les résultats de jeux enregistrés avant la 1.5 (un total par partie) ne sont pas détaillés après coup.`}</p>
        </details>
      </div>`;
    };
    render();

    const openLesson = (course, lesson) => ctx.navigate(pageOf(course), { course, lesson });
    async function openPiece(p, b) {
      const source = p.demo ? `demo:${p.id}` : `catalogue:${p.id}`;
      let piece = (ctx.pieces || []).find((x) => x.source === source);
      if (!piece) {
        b.disabled = true;
        const r = p.demo ? await ctx.api('library:seedDemo') : await ctx.api('library:seedCatalog', [p.id]);
        await ctx.refreshLibrary();
        piece = (ctx.pieces || []).find((x) => x.source === source);
        b.disabled = false;
        if (!piece) return toast(r?.corrupted?.[0]?.reason ? tx`Morceau indisponible : ${r.corrupted[0].reason}.` : tx('Morceau indisponible.'), { kind: 'warning' });
      }
      return ctx.navigate('player', { pieceId: piece.id });
    }
    view.onclick = (e) => {
      const l = e.target.closest('[data-lesson]');
      if (l) { const [course, lesson] = l.dataset.lesson.split('|'); return openLesson(course, lesson); }
      const g = e.target.closest('[data-recgame]');
      if (g) {
        const it = rec.items[Number(g.dataset.recgame)];
        return ctx.navigate('games', { game: it.game.id, level: it.game.level, ...(it.game.focus ? { focus: it.game.focus } : {}), ...(it.game.clef ? { clef: it.game.clef } : {}) });
      }
      const b = e.target.closest('[data-rec]');
      if (b) {
        const it = rec.items[Number(b.dataset.rec)];
        if (it.piece) return openPiece(it.piece, b).catch((err) => { b.disabled = false; ctx.error(err); });
        return openLesson(it.lesson.course, it.lesson.lesson);
      }
    };
    view.onchange = (e) => {
      if (!e.target.matches('[data-filter]')) return;
      filter = e.target.value;
      saveFilter(filter);
      render();
    };
  },
};
